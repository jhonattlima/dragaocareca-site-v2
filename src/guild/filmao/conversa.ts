// Browser side of a film's room: the verdicts, the reel (how far you have watched) and the conversation.
//
// The conversation is a chat that also works asynchronously. Every message is pinned to a point of the film,
// and the member's bookmark decides what they can read: anything past it stays covered until they get there
// (or choose to peek). Two ways to read the same messages:
//   "Pela cena": grouped by moment of the film, replies threaded under what they answer;
//   "Ao vivo":   in the order they were sent, like a group chat, with the answered message quoted.
// The page asks PocketBase for news every few seconds while it is visible.
import type { Message, Person, Phase, Room, Verdict } from '../filmao';
import { emblemOf } from '../../lib/sheet';

type View = 'cena' | 'ao-vivo';
type Pin = { phase: Phase; moment: number };

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const RANK: Record<Phase, number> = { antes: 0, durante: 1, depois: 2 };
const BUCKET = 10; // minutes of film per group in "Pela cena"
const POLL_MS = 7000;
const REACTION_NAMES: Record<string, string> = { '🍿': 'Pipoca', '😂': 'Risada', '😭': 'Choro', '🤯': 'Cabeça explodiu', '🐉': 'Épico' };
const TIAMAT = '/site/tiamat-chibi.webp';

const clock = (minute: number) => `${Math.floor(minute / 60)}h${String(minute % 60).padStart(2, '0')}`;
const stamp = (value: string) => Date.parse(value.replace(' ', 'T'));
const pinLabel = (pin: Pin) => (pin.phase === 'antes' ? '🎟 Sem spoiler' : pin.phase === 'depois' ? '🏁 Final' : `⏱ ${clock(pin.moment)}`);
const pinOf = (m: Pin) => ({ phase: m.phase, moment: m.phase === 'durante' ? m.moment : 0 });
const groupKey = (m: Pin) => (m.phase === 'durante' ? `g${Math.floor(m.moment / BUCKET)}` : `g-${m.phase}`);

function ago(value: string) {
  const at = stamp(value);
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 60 * 12) return `há ${Math.round(minutes / 60)} h`;
  const date = new Date(at);
  const hour = `${date.getHours()}h${String(date.getMinutes()).padStart(2, '0')}`;
  const day = new Date(); day.setHours(0, 0, 0, 0);
  if (at >= day.getTime()) return `hoje, ${hour}`;
  if (at >= day.getTime() - 86400000) return `ontem, ${hour}`;
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}, ${hour}`;
}
function dayTitle(value: string) {
  const date = new Date(stamp(value));
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const start = new Date(date); start.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - start.getTime()) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Five Tiamat heads, filled up to the rating (half heads included).
function heads(value: number, size = 'md') {
  return `<span class="fm-heads is-${size}" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => {
    const fill = Math.max(0, Math.min(1, value - i)) * 100;
    return `<span class="fm-head"><img src="${TIAMAT}" alt="" /><span style="width:${fill}%"><img src="${TIAMAT}" alt="" /></span></span>`;
  }).join('')}</span>`;
}

export function mountRoom(root: HTMLElement) {
  let room = JSON.parse(root.dataset.room!) as Room;
  const slug = root.dataset.filmao!;
  const lastVisit = room.me.seen; // what came after this is "new" for this visit
  const peeked = new Set<string>();
  const expanded = new Set<string>();
  let tray = '';
  let view: View = 'cena';
  try { if (localStorage.getItem('dc:filmao:view') === 'ao-vivo') view = 'ao-vivo'; } catch { /* private mode */ }
  let replyTo = '';
  let pin: Pin = startPin();
  let pinTouched = false;
  let busy = false;
  let dragging = false;
  let fresh = 0;
  let timer = 0;

  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const runtime = () => room.film.runtime || 150;
  const person = (id: string): Person => room.film.people[id] ?? { name: 'Alguém da taverna', character: '', avatar: '', emblem: '', role: '' };
  const nameOf = (id: string) => { const p = person(id); return p.character || p.name; };
  const byId = () => new Map(room.messages.map(m => [m.id, m]));
  const live = () => room.messages.filter(m => !m.removed);

  // What the member has watched so far decides what is uncovered.
  const reached = (m: Pin & { by?: string }) => m.by === room.me.id || m.phase === 'antes' || room.me.finished || (m.phase === 'durante' && m.moment <= room.me.minute);
  const shown = (m: Message) => reached(m) || peeked.has(m.id) || peeked.has(groupKey(m));

  function startPin(): Pin {
    if (!room.open.durante) return { phase: 'antes', moment: 0 };
    if (room.me.finished) return { phase: 'depois', moment: 0 };
    if (room.me.minute > 0) return { phase: 'durante', moment: room.me.minute };
    return { phase: 'antes', moment: 0 };
  }
  // A reply sits at least as far into the film as the message it answers (the server enforces the same).
  function effectivePin(): Pin {
    const parent = replyTo ? byId().get(replyTo) : null;
    if (!parent) return pin;
    if (RANK[parent.phase] > RANK[pin.phase]) return pinOf(parent);
    if (pin.phase === 'durante' && parent.phase === 'durante') return { phase: 'durante', moment: Math.max(pin.moment, parent.moment) };
    return pin;
  }

  async function call(method: 'GET' | 'POST', body?: unknown, version = ''): Promise<Room | { same: true; version: string }> {
    let response: Response;
    try {
      response = await fetch(`/api/filmao/${encodeURIComponent(slug)}${method === 'GET' ? `?v=${encodeURIComponent(version)}` : ''}`, method === 'POST'
        ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : { method, cache: 'no-store' });
    } catch {
      throw new Error('Sem conexão com a taverna. Confira a internet e tente de novo.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? 'A taverna não respondeu agora. Tente de novo.');
    return data;
  }
  const say = (text: string, error = false) => { const status = $('status'); status.textContent = text; status.classList.toggle('is-error', error); };

  // ——— Faces and messages ——————————————————————————————————————————————————————————————————————————————————

  function face(id: string, size = 40) {
    const p = person(id);
    const emblem = emblemOf(p.emblem);
    return `<span class="fm-face" style="--tint:${emblem.tint}" aria-hidden="true">${p.avatar
      ? `<img src="${esc(p.avatar)}" alt="" width="${size}" height="${size}" loading="lazy" />`
      : `<svg viewBox="0 0 100 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${emblem.path}</svg>`}</span>`;
  }
  function badges(m: Message) {
    const list = [];
    if (m.by === room.film.pickedBy) list.push('<span class="fm-badge is-picker">Indicou</span>');
    if (m.guilder) list.push('<span class="fm-badge is-guilder">Guilder</span>');
    else if (person(m.by).role === 'teleouvinte') list.push('<span class="fm-badge">Teleouvinte</span>');
    return list.join('');
  }
  function body(text: string) { return esc(text).replace(/\n/g, '<br>'); }
  function quote(m: Message) {
    const parent = byId().get(m.reply);
    if (!parent) return '';
    const text = parent.removed ? '<em>mensagem apagada</em>' : shown(parent) ? esc(parent.body.length > 90 ? `${parent.body.slice(0, 90)}…` : parent.body) : `<em>coberta: ${esc(pinLabel(pinOf(parent)))}</em>`;
    return `<button type="button" class="fm-quote" data-goto="${parent.id}"><b>${esc(nameOf(parent.by))}</b>${text}</button>`;
  }
  function message(m: Message, withQuote: boolean) {
    const mine = m.by === room.me.id;
    const isNew = !mine && !!lastVisit && m.at > lastVisit;
    if (m.removed) return `<article class="fm-msg is-removed" id="m-${m.id}"><p class="fm-gone">Mensagem apagada</p></article>`;
    const covered = !shown(m);
    const reactions = Object.entries(m.reactions);
    const canAct = room.me.canTalk;
    const actions = [
      canAct ? `<button type="button" class="fm-act" data-reply="${m.id}">Responder</button>` : '',
      canAct ? `<button type="button" class="fm-act" data-tray="${m.id}" aria-expanded="${tray === m.id}" aria-label="Reagir">☺︎+</button>` : '',
      mine || room.me.isAdmin ? `<button type="button" class="fm-act is-quiet" data-remove="${m.id}">Apagar</button>` : '',
    ].join('');
    return `<article class="fm-msg${mine ? ' is-mine' : ''}${isNew ? ' is-new' : ''}${covered ? ' is-covered' : ''}" id="m-${m.id}">
      ${face(m.by)}
      <div class="fm-bubble">
        <header class="fm-msg-head">
          <strong>${esc(nameOf(m.by))}</strong>${badges(m)}
          <span class="fm-chip is-${m.phase}">${esc(pinLabel(pinOf(m)))}</span>
          <time datetime="${esc(m.at.replace(' ', 'T'))}">${esc(ago(m.at))}</time>
        </header>
        ${withQuote && m.reply ? quote(m) : ''}
        ${covered
          ? `<button type="button" class="fm-cover" data-peek="${m.id}"><span>${esc(m.phase === 'depois' ? 'Fala do final do filme' : `Fala de ${clock(m.moment)} do filme`)}</span><small>Você ainda não chegou aqui. Toque para espiar.</small></button>`
          : `<p class="fm-body">${body(m.body)}</p>`}
        ${reactions.length || tray === m.id ? `<div class="fm-reactions">${reactions.map(([emoji, count]) => `<button type="button" class="fm-react${m.picked.includes(emoji) ? ' is-on' : ''}" data-react="${emoji}" data-id="${m.id}" aria-pressed="${m.picked.includes(emoji)}" aria-label="${esc(REACTION_NAMES[emoji] ?? emoji)}: ${count}" ${canAct ? '' : 'disabled'}>${emoji} <b>${count}</b></button>`).join('')}${tray === m.id ? room.reactions.filter(emoji => !m.reactions[emoji]).map(emoji => `<button type="button" class="fm-react is-add" data-react="${emoji}" data-id="${m.id}" aria-label="${esc(REACTION_NAMES[emoji] ?? emoji)}">${emoji}</button>`).join('') : ''}</div>` : ''}
        ${actions ? `<footer class="fm-msg-foot">${actions}</footer>` : ''}
      </div>
    </article>`;
  }

  // ——— "Pela cena": by moment of the film, with threads ————————————————————————————————————————————————————

  function drawScene() {
    const all = room.messages;
    const ids = byId();
    const replies = new Map<string, Message[]>();
    const tops: Message[] = [];
    all.forEach(m => { if (m.reply && ids.has(m.reply)) { const list = replies.get(m.reply) ?? []; list.push(m); replies.set(m.reply, list); } else tops.push(m); });
    const groups = new Map<string, { title: string; hint: string; start: number; order: number; items: Message[] }>();
    tops.forEach(m => {
      const key = groupKey(m);
      if (!groups.has(key)) {
        const start = m.phase === 'durante' ? Math.floor(m.moment / BUCKET) * BUCKET : 0;
        groups.set(key, m.phase === 'antes' ? { title: '🎟 Antes de assistir', hint: 'Expectativas, sem spoiler', start: -1, order: -1, items: [] }
          : m.phase === 'depois' ? { title: '🏁 Depois dos créditos', hint: 'O final, sem freio', start: Infinity, order: 1e6, items: [] }
          : { title: `⏱ ${clock(start)} – ${clock(start + BUCKET)}`, hint: '', start, order: start, items: [] });
      }
      groups.get(key)!.items.push(m);
    });
    // Groups the member has not reached and has not peeked at fold into one card, however many there are.
    const parts: string[] = [];
    let vault: { keys: string[]; count: number; authors: Set<string>; start: number } | null = null;
    const closeVault = () => {
      if (!vault) return;
      const { keys, count, authors, start } = vault;
      parts.push(`<section class="fm-group is-ahead">
        <h3 class="fm-group-title">${esc(start === Infinity ? '🏁 Depois dos créditos' : `⏱ De ${clock(start)} em diante`)}</h3>
        <button type="button" class="fm-vault" data-peek="${keys.join(' ')}">
          <img src="${TIAMAT}" alt="" width="44" height="44" />
          <span><b>${count} ${count === 1 ? 'mensagem guardada' : 'mensagens guardadas'}</b><small>O Tiamat segura até você chegar ${start === Infinity ? 'ao fim do filme' : `em ${clock(start)}`}. Toque para espiar mesmo assim.</small></span>
          <span class="fm-vault-faces">${[...authors].slice(0, 5).map(id => face(id, 28)).join('')}</span>
        </button>
      </section>`);
      vault = null;
    };
    [...groups.entries()].sort((a, b) => a[1].order - b[1].order).forEach(([key, group]) => {
      group.items.sort((a, b) => (a.phase === 'durante' ? a.moment - b.moment : 0) || a.at.localeCompare(b.at));
      const ahead = !room.me.finished && (group.start === Infinity || group.start > room.me.minute);
      const visible = group.items.some(m => shown(m) && !m.removed);
      if (ahead && !visible && !peeked.has(key)) {
        vault = vault ?? { keys: [], count: 0, authors: new Set(), start: group.start };
        vault.keys.push(key);
        vault.count += group.items.length + group.items.reduce((sum, m) => sum + (replies.get(m.id)?.length ?? 0), 0);
        group.items.forEach(m => vault!.authors.add(m.by));
        return;
      }
      closeVault();
      parts.push(`<section class="fm-group">
        <h3 class="fm-group-title">${esc(group.title)}${group.hint ? `<small>${esc(group.hint)}</small>` : ''}</h3>
        ${group.items.map(m => {
          const thread = (replies.get(m.id) ?? []).sort((a, b) => a.at.localeCompare(b.at));
          const open = expanded.has(m.id) || thread.length <= 3;
          const list = open ? thread : thread.slice(-2);
          return `<div class="fm-thread-wrap">${message(m, false)}${thread.length ? `<div class="fm-thread">${!open ? `<button type="button" class="fm-more" data-expand="${m.id}">Ver as outras ${thread.length - 2} respostas</button>` : ''}${list.map(reply => message(reply, false)).join('')}</div>` : ''}</div>`;
        }).join('')}
      </section>`);
    });
    closeVault();
    const html = parts.join('');
    return html || empty();
  }

  // ——— "Ao vivo": in the order things were said ——————————————————————————————————————————————————————————————

  function drawLive() {
    const list = [...room.messages].sort((a, b) => a.at.localeCompare(b.at));
    let day = '';
    let marked = false;
    const html = list.map(m => {
      let head = '';
      const title = dayTitle(m.at);
      if (title !== day) { day = title; head += `<p class="fm-day"><span>${esc(title)}</span></p>`; }
      if (!marked && lastVisit && m.at > lastVisit && m.by !== room.me.id) { marked = true; head += '<p class="fm-since" id="fm-since"><span>Novidades desde a sua última visita</span></p>'; }
      return head + message(m, true);
    }).join('');
    return html ? `<div class="fm-chat">${html}</div>` : empty();
  }

  function empty() {
    return `<div class="fm-empty"><img src="${TIAMAT}" alt="" width="72" height="72" /><p><b>A mesa ainda está em silêncio.</b> ${room.open.durante ? 'Puxe o assunto: qual cena ficou com você?' : 'A sessão ainda não abriu. Que tal contar o que você espera do filme?'}</p></div>`;
  }

  function drawFeed() {
    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button => button.setAttribute('aria-selected', String(button.dataset.view === view)));
    $('view-hint').textContent = view === 'cena' ? 'Organizada pelos momentos do filme, com as respostas logo abaixo de cada mensagem.' : 'Na ordem em que tudo foi dito, como um grupo de conversa.';
    $('feed').innerHTML = view === 'cena' ? drawScene() : drawLive();
  }

  // ——— The reel: how far the member has watched ———————————————————————————————————————————————————————————

  const reelValue = () => (room.me.finished ? runtime() + 1 : Math.min(room.me.minute, runtime()));
  function reelText(value: number) {
    const r = runtime();
    const sim = { minute: value > r ? r : value, finished: value > r };
    const ahead = live().filter(m => !(m.by === room.me.id || m.phase === 'antes' || sim.finished || (m.phase === 'durante' && m.moment <= sim.minute))).length;
    const where = value === 0 ? 'Você ainda não começou o filme.' : value > r ? 'Você terminou o filme. A conversa inteira está aberta.' : `Você está em <b>${clock(value)}</b> de ${clock(r)}${room.film.runtime ? '' : ' (duração estimada)'}.`;
    return `${where}${ahead ? ` <span>${ahead} ${ahead === 1 ? 'mensagem à frente está coberta' : 'mensagens à frente estão cobertas'}.</span>` : ''}`;
  }
  function drawReel() {
    if (dragging) return;
    const r = runtime();
    const max = r + 1;
    const value = reelValue();
    const counts = new Array(36).fill(0);
    live().filter(m => m.phase === 'durante').forEach(m => { counts[Math.min(35, Math.floor((m.moment / r) * 36))]++; });
    const peak = Math.max(1, ...counts);
    const before = live().filter(m => m.phase === 'antes').length;
    const after = live().filter(m => m.phase === 'depois').length;
    const pct = (value / max) * 100;
    $('reel').innerHTML = `
      <div class="fm-reel-strip">
        <span class="fm-reel-cap"><b>${before}</b><small>Antes</small></span>
        <div class="fm-reel-film" style="--at:${pct}%">
          <div class="fm-reel-heat" aria-hidden="true">${counts.map(count => `<i style="--h:${count / peak}"></i>`).join('')}</div>
          <div class="fm-reel-done" aria-hidden="true"></div>
          <span class="fm-reel-mark" aria-hidden="true"><img src="${TIAMAT}" alt="" width="34" height="34" /></span>
          <input type="range" min="0" max="${max}" step="1" value="${value}" data-reel-input aria-label="Até onde você assistiu" aria-valuetext="${value === 0 ? 'Ainda não comecei' : value > r ? 'Terminei' : clock(value)}" />
        </div>
        <span class="fm-reel-cap is-end"><b>${after}</b><small>Final</small></span>
      </div>
      <p class="fm-reel-text" data-reel-text>${reelText(value)}</p>
      <div class="fm-reel-actions">
        <button type="button" class="fm-pill" data-progress="start" ${value === 0 ? 'aria-pressed="true"' : ''}>Ainda não vi</button>
        <button type="button" class="fm-pill" data-progress="here" ${value > 0 && value <= r ? 'aria-pressed="true"' : ''}>Estou no meio</button>
        <button type="button" class="fm-pill is-gold" data-progress="end" ${value > r ? 'aria-pressed="true"' : ''}>Terminei o filme 🏁</button>
      </div>`;
  }
  async function saveProgress(value: number) {
    const r = runtime();
    const was = live().filter(m => shown(m)).length;
    room.me.minute = value > r ? room.me.minute : value;
    room.me.finished = value > r;
    drawReel(); drawFeed();
    try {
      apply(await call('POST', { action: 'progress', minute: Math.min(value, r), finished: value > r }) as Room);
      const now = live().filter(m => shown(m)).length;
      if (now > was) say(`🔓 ${now - was} ${now - was === 1 ? 'mensagem liberada' : 'mensagens liberadas'}.`);
      else say('');
    } catch (error) { say(error instanceof Error ? error.message : 'Não foi possível guardar onde você parou.', true); }
  }

  // ——— The verdicts ————————————————————————————————————————————————————————————————————————————————————————

  function drawVerdicts() {
    const mine = room.verdicts.find(v => v.by === room.me.id);
    const others = room.verdicts.filter(v => v.by !== room.me.id);
    const value = mine ? mine.rating : 3;
    const form = room.me.canRate ? `
      <form class="fm-ticket is-mine" data-rate>
        <small class="fm-ticket-kicker">${mine ? 'Seu veredito' : 'Dê o seu veredito'}</small>
        <div class="fm-rate-heads" data-rate-heads>${heads(value, 'lg')}</div>
        <label class="fm-rate"><span class="sr-only">Nota de 0 a 5</span><input type="range" name="rating" min="0" max="5" step="0.5" value="${value}" data-rate-input /><output data-rate-out>${value.toFixed(1).replace('.', ',')}</output></label>
        <label class="sr-only" for="fm-verdict">Seu comentário</label>
        <textarea id="fm-verdict" name="comment" maxlength="2000" rows="2" placeholder="Em poucas palavras (opcional)">${esc(mine?.comment ?? '')}</textarea>
        <button type="submit" class="fm-pill is-gold">${mine ? 'Atualizar nota' : 'Cravar a nota'}</button>
        <p class="fm-status" data-rate-status role="status" aria-live="polite"></p>
      </form>` : '';
    const reason = room.me.canRate ? '' : `<p class="fm-muted fm-rate-why">${person(room.me.id).role === 'teleouvinte' ? 'Como Teleouvinte, você acompanha as notas e entra na conversa. As notas são dos Guilders.' : person(room.me.id).role === 'pending' ? 'Seu cadastro está aguardando aprovação.' : room.film.status === 'proximo' ? 'As notas abrem quando a sessão começar.' : 'As notas desta sessão estão fechadas.'}</p>`;
    const ticket = (v: Verdict) => {
      const open = room.me.finished || v.by === room.me.id || peeked.has(`v-${v.by}`);
      return `<article class="fm-ticket">
        <header>${face(v.by, 36)}<span><strong>${esc(nameOf(v.by))}</strong>${v.by === room.film.pickedBy ? '<span class="fm-badge is-picker">Indicou</span>' : ''}</span></header>
        <p class="fm-ticket-score">${heads(v.rating, 'sm')}<b>${v.rating.toFixed(1).replace('.', ',')}</b></p>
        ${v.comment ? open ? `<p class="fm-ticket-text">${body(v.comment)}</p>` : `<button type="button" class="fm-cover is-small" data-peek-verdict="${v.by}"><span>Comentário coberto</span><small>Termine o filme ou toque para ler.</small></button>` : ''}
      </article>`;
    };
    const list = (mine && !room.me.canRate ? [mine, ...others] : others);
    $('verdicts').innerHTML = `${form}${list.map(ticket).join('')}${!form && !list.length ? '<p class="fm-muted">Ninguém deu nota ainda.</p>' : ''}${reason}`;
  }

  // ——— The composer ————————————————————————————————————————————————————————————————————————————————————————

  function drawComposer() {
    const form = $<HTMLFormElement>('compose');
    if (!room.me.canTalk) {
      form.hidden = true;
      if (!root.querySelector('.fm-locked')) form.insertAdjacentHTML('afterend', '<p class="fm-muted fm-locked">Sua conta está aguardando aprovação para entrar na conversa.</p>');
      return;
    }
    const parent = replyTo ? byId().get(replyTo) : null;
    if (replyTo && (!parent || parent.removed)) replyTo = '';
    const bar = $('replybar');
    bar.hidden = !parent;
    bar.innerHTML = parent ? `<span>Respondendo a <b>${esc(nameOf(parent.by))}</b></span><button type="button" data-cancel-reply aria-label="Cancelar resposta">✕</button>` : '';
    const effective = effectivePin();
    const button = $('pin');
    button.textContent = pinLabel(effective);
    button.className = `fm-pin is-${effective.phase}`;
  }
  function drawPinMenu() {
    const menu = $('pinmenu');
    const r = runtime();
    const lock = !room.open.durante;
    const moment = pin.phase === 'durante' ? pin.moment : Math.max(1, Math.min(room.me.minute || 1, r));
    menu.innerHTML = `
      <p class="fm-pinmenu-title">Em que ponto do filme fica essa mensagem?</p>
      <button type="button" class="fm-pinopt${pin.phase === 'antes' ? ' is-on' : ''}" data-set-phase="antes">🎟 Antes de assistir<small>Expectativas, sem spoiler. Todo mundo lê.</small></button>
      <button type="button" class="fm-pinopt${pin.phase === 'durante' ? ' is-on' : ''}" data-set-phase="durante" ${lock ? 'disabled' : ''}>⏱ Num momento do filme<small>Só aparece para quem já passou desse ponto.</small></button>
      <div class="fm-minute"${pin.phase === 'durante' ? '' : ' hidden'}>
        <button type="button" data-nudge="-1" aria-label="Um minuto antes">−</button>
        <input type="range" min="0" max="${r}" step="1" value="${moment}" data-minute aria-label="Minuto do filme" />
        <button type="button" data-nudge="1" aria-label="Um minuto depois">+</button>
        <output data-minute-out>${clock(moment)}</output>
      </div>
      <button type="button" class="fm-pinopt${pin.phase === 'depois' ? ' is-on' : ''}" data-set-phase="depois" ${lock ? 'disabled' : ''}>🏁 Depois dos créditos<small>O final. Só para quem terminou.</small></button>
      ${lock ? '<p class="fm-muted">A sessão ainda não abriu: por enquanto, só expectativas.</p>' : ''}`;
  }
  function togglePinMenu(open?: boolean) {
    const menu = $('pinmenu');
    const show = open ?? menu.hidden;
    if (show) drawPinMenu();
    menu.hidden = !show;
    $('pin').setAttribute('aria-expanded', String(show));
  }

  // ——— Updates ———————————————————————————————————————————————————————————————————————————————————————————————

  function apply(next: Room) {
    room = next;
    if (!pinTouched) pin = startPin();
    drawVerdicts(); drawReel(); drawFeed(); drawComposer();
    // The score in the page's header follows new ratings too.
    const score = document.querySelector('[data-score]');
    if (score) {
      score.querySelector('b')!.textContent = room.film.average === null ? '—' : room.film.average.toFixed(1).replace('.', ',');
      score.querySelector('small')!.textContent = room.film.ratings ? `de 5 Dragões Carecas · ${room.film.ratings} ${room.film.ratings === 1 ? 'nota' : 'notas'} da Guilda` : 'Ainda sem notas da Guilda';
    }
  }
  function showNews(count: number) {
    fresh += count;
    const pill = $<HTMLButtonElement>('news');
    pill.hidden = fresh === 0;
    pill.textContent = `↓ ${fresh} ${fresh === 1 ? 'mensagem nova' : 'mensagens novas'}`;
  }
  async function poll() {
    window.clearTimeout(timer);
    if (!root.isConnected) return;
    if (document.visibilityState === 'visible' && !busy && !dragging) {
      try {
        const data = await call('GET', undefined, room.version);
        if (!('same' in data && data.same)) {
          const known = new Set(room.messages.map(m => m.id));
          const next = data as Room;
          const arrived = next.messages.filter(m => !known.has(m.id) && m.by !== room.me.id);
          apply(next);
          // Only what landed out of sight needs the "new messages" pill.
          const unseen = arrived.filter(m => { const box = document.getElementById(`m-${m.id}`)?.getBoundingClientRect(); return !box || box.top > innerHeight - 160 || box.bottom < 0; }).length;
          if (unseen) showNews(unseen);
        }
        $('live').classList.remove('is-off');
      } catch { $('live').classList.add('is-off'); }
    }
    timer = window.setTimeout(poll, POLL_MS);
  }

  async function send() {
    const text = $<HTMLTextAreaElement>('text');
    const value = text.value.trim();
    if (!value || busy) { if (!value) say('Escreva alguma coisa antes de enviar.', true); return; }
    busy = true;
    const target = effectivePin();
    say('Enviando…');
    try {
      const next = await call('POST', { action: 'say', body: value, phase: target.phase, moment: target.moment, reply_to: replyTo || null }) as Room;
      text.value = ''; text.style.height = '';
      replyTo = '';
      pinTouched = false;
      apply(next);
      say('');
      const mine = [...room.messages].filter(m => m.by === room.me.id).sort((a, b) => b.at.localeCompare(a.at))[0];
      if (mine) document.getElementById(`m-${mine.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) {
      say(error instanceof Error ? error.message : 'Não foi possível enviar.', true);
    }
    busy = false;
  }

  // ——— Events ———————————————————————————————————————————————————————————————————————————————————————————————

  root.addEventListener('click', async event => {
    const target = event.target as Element;
    const hit = <T extends HTMLElement = HTMLElement>(selector: string) => target.closest<T>(selector);
    let el: HTMLElement | null;
    if ((el = hit('[data-view]'))) {
      view = el.dataset.view as View;
      try { localStorage.setItem('dc:filmao:view', view); } catch { /* private mode */ }
      drawFeed();
    } else if ((el = hit('[data-peek]'))) {
      el.dataset.peek!.split(' ').forEach(key => peeked.add(key)); drawFeed();
    } else if ((el = hit('[data-peek-verdict]'))) {
      peeked.add(`v-${el.dataset.peekVerdict}`); drawVerdicts();
    } else if ((el = hit('[data-expand]'))) {
      expanded.add(el.dataset.expand!); drawFeed();
    } else if ((el = hit('[data-goto]'))) {
      const node = document.getElementById(`m-${el.dataset.goto}`);
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      node?.classList.add('is-flash'); setTimeout(() => node?.classList.remove('is-flash'), 1400);
    } else if ((el = hit('[data-tray]'))) {
      tray = tray === el.dataset.tray ? '' : el.dataset.tray!; drawFeed();
    } else if ((el = hit('[data-react]'))) {
      if (busy) return;
      busy = true; tray = '';
      try { apply(await call('POST', { action: 'react', id: el.dataset.id, emoji: el.dataset.react }) as Room); }
      catch (error) { say(error instanceof Error ? error.message : 'Não deu para reagir.', true); }
      busy = false;
    } else if ((el = hit('[data-reply]'))) {
      replyTo = el.dataset.reply!;
      // A reply stays at the scene it answers unless the member picks another point.
      const parent = byId().get(replyTo);
      if (parent && !pinTouched) pin = pinOf(parent);
      drawComposer();
      const text = $<HTMLTextAreaElement>('text');
      $('compose').scrollIntoView({ behavior: 'smooth', block: 'end' });
      text.focus({ preventScroll: true });
    } else if (hit('[data-cancel-reply]')) {
      replyTo = '';
      if (!pinTouched) pin = startPin();
      drawComposer();
    } else if ((el = hit('[data-remove]'))) {
      if (busy || !confirm('Apagar esta mensagem?')) return;
      busy = true;
      try { apply(await call('POST', { action: 'remove', id: el.dataset.remove }) as Room); }
      catch (error) { say(error instanceof Error ? error.message : 'Não deu para apagar.', true); }
      busy = false;
    } else if (hit('[data-pin]')) {
      togglePinMenu();
    } else if ((el = hit('[data-set-phase]'))) {
      const phase = el.dataset.setPhase as Phase;
      pin = { phase, moment: phase === 'durante' ? Math.max(1, Math.min(room.me.minute || 1, runtime())) : 0 };
      pinTouched = true;
      drawComposer();
      if (phase === 'durante') drawPinMenu(); else togglePinMenu(false);
    } else if ((el = hit('[data-nudge]'))) {
      pin = { phase: 'durante', moment: Math.max(0, Math.min(runtime(), pin.moment + Number(el.dataset.nudge))) };
      pinTouched = true;
      drawComposer(); drawPinMenu();
    } else if ((el = hit('[data-progress]'))) {
      const r = runtime();
      const kind = el.dataset.progress;
      await saveProgress(kind === 'start' ? 0 : kind === 'end' ? r + 1 : Math.max(1, Math.min(room.me.minute || Math.round(r / 2), r)));
    } else if (hit('[data-news]')) {
      fresh = 0; showNews(0);
      const first = document.getElementById('fm-since') ?? root.querySelector('.fm-msg.is-new');
      (first ?? $('feed')).scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (!hit('[data-pinmenu]') && !$('pinmenu').hidden) {
      togglePinMenu(false);
    }
  });

  root.addEventListener('input', event => {
    const target = event.target as HTMLElement;
    if (target.matches('[data-reel-input]')) {
      dragging = true;
      const input = target as HTMLInputElement;
      const value = Number(input.value);
      const film = input.closest<HTMLElement>('.fm-reel-film')!;
      film.style.setProperty('--at', `${(value / Number(input.max)) * 100}%`);
      input.setAttribute('aria-valuetext', value === 0 ? 'Ainda não comecei' : value > runtime() ? 'Terminei' : clock(value));
      $('reel-text').innerHTML = reelText(value);
    } else if (target.matches('[data-rate-input]')) {
      const value = Number((target as HTMLInputElement).value);
      $('rate-heads').innerHTML = heads(value, 'lg');
      $('rate-out').textContent = value.toFixed(1).replace('.', ',');
    } else if (target.matches('[data-minute]')) {
      pin = { phase: 'durante', moment: Number((target as HTMLInputElement).value) };
      pinTouched = true;
      $('minute-out').textContent = clock(pin.moment);
      drawComposer();
    } else if (target.matches('[data-text]')) {
      const text = target as HTMLTextAreaElement;
      text.style.height = 'auto';
      text.style.height = `${Math.min(text.scrollHeight, 160)}px`;
    }
  });
  root.addEventListener('change', event => {
    const target = event.target as HTMLElement;
    if (target.matches('[data-reel-input]')) {
      dragging = false;
      saveProgress(Number((target as HTMLInputElement).value));
    }
  });
  root.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (target.matches('[data-text]') && event.key === 'Enter' && !event.shiftKey && matchMedia('(pointer: fine)').matches) { event.preventDefault(); send(); }
    if (event.key === 'Escape' && !$('pinmenu').hidden) togglePinMenu(false);
  });
  root.addEventListener('submit', async event => {
    const form = event.target as HTMLFormElement;
    event.preventDefault();
    if (form.matches('[data-compose]')) { send(); return; }
    if (!form.matches('[data-rate]') || busy) return;
    busy = true;
    const status = form.querySelector<HTMLElement>('[data-rate-status]')!;
    status.textContent = 'Cravando…';
    try {
      const data = new FormData(form);
      data.set('film_id', room.film.id);
      const response = await fetch('/api/portal/review', { method: 'POST', body: data });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível salvar a nota.');
      apply(await call('GET') as Room);
      root.querySelector<HTMLElement>('[data-rate-status]')!.textContent = 'Nota guardada. A média já mudou.';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Não foi possível salvar a nota.';
    }
    busy = false;
  });

  const wake = () => { if (document.visibilityState === 'visible') poll(); };
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('astro:before-swap', () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', wake); }, { once: true });

  drawVerdicts(); drawReel(); drawFeed(); drawComposer();
  // The visit counts once the page is on screen; until then the "new" marks stay for next time.
  call('POST', { action: 'seen' }).then(next => apply(next as Room)).catch(() => {});
  timer = window.setTimeout(poll, POLL_MS);
}

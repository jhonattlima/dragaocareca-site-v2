import { activatePush, pushErrorMessage, pushUnavailableReason, reminderRequest, type ReminderData, type ReminderNotice } from './push-client';
let cleanup: () => void = () => {};
let pageShowBound = false;
const stored = (key: string, fallback: unknown) => { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } };
const persist = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* privacy mode */ } };

export function mountNotifications() {
  if (!pageShowBound) {
    window.addEventListener('pageshow', event => { if (event.persisted) mountNotifications(); });
    pageShowBound = true;
  }
  cleanup();
  const root = document.querySelector<HTMLElement>('[data-guild-notifications]');
  if (!root || window.self !== window.top) return;
  const member = root.dataset.member!, base = root.dataset.base || '';
  const seenKey = 'guilda-notices:' + member, inviteKey = 'guilda-push-invite:' + member;
  const history = stored(seenKey, []), seen = new Set<string>(Array.isArray(history) ? history : []);
  const host = root.querySelector<HTMLElement>('.guild-toasts')!, dialog = root.querySelector<HTMLDialogElement>('dialog')!;
  const status = root.querySelector<HTMLElement>('[data-invite-status]')!, enable = root.querySelector<HTMLButtonElement>('[data-notification-enable]')!;
  const lifecycle = new AbortController(), timers = new Set<ReturnType<typeof setTimeout>>();
  let stopped = false, reading = false, asking = false, activating = false;
  let data: ReminderData | undefined, inviteTimer: ReturnType<typeof setTimeout> | undefined;
  host.replaceChildren();
  const toast = (notice: ReminderNotice) => {
    if (stopped || [...host.children].some(node => (node as HTMLElement).dataset.noticeId === notice.id)) return;
    const article = document.createElement('article'), title = document.createElement('strong');
    const body = document.createElement('p'), link = document.createElement('a'), close = document.createElement('button');
    article.dataset.noticeId = notice.id; title.textContent = notice.title; body.textContent = notice.body;
    link.href = base + (['/taverna', '/aniversarios', '/quests'].includes(notice.path) ? notice.path : '/quests');
    link.textContent = notice.path === '/taverna' ? 'Entrar na Taverna →' : notice.path === '/aniversarios' ? 'Dar os parabéns →' : 'Ver missões →';
    close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Dispensar notificação');
    close.addEventListener('click', () => article.remove(), { signal: lifecycle.signal });
    article.append(title, body, link, close); host.append(article);
    while (host.children.length > 3) host.firstElementChild?.remove();
    const timer = setTimeout(() => { article.remove(); timers.delete(timer); }, 15000); timers.add(timer);
  };
  const read = async () => {
    if (stopped || reading || document.visibilityState === 'hidden') return;
    reading = true;
    try {
      data = await reminderRequest(undefined, lifecycle.signal);
      if (stopped || !Array.isArray(data.notifications)) return;
      for (const notice of [...data.notifications].reverse()) {
        if (!seen.has(notice.id) && !notice.read && Number.isFinite(notice.at) && Date.now() - notice.at >= 0 && Date.now() - notice.at < 600000) toast(notice);
        seen.add(notice.id);
      }
      persist(seenKey, [...seen].slice(-150));
      if (data.enabled && data.pushReady && !pushUnavailableReason() && Notification.permission === 'default'
        && Date.now() - Number(stored(inviteKey, 0)) > 7 * 86400000 && !asking && !inviteTimer) {
        inviteTimer = setTimeout(() => {
          inviteTimer = undefined;
          if (!stopped && !document.querySelector('dialog[open],.taverna-dialog')) { asking = true; dialog.showModal(); }
        }, 5000);
      }
    } catch { /* Guild remains available offline. */ } finally { reading = false; }
  };
  const later = () => {
    if (stopped || activating || (!asking && !dialog.open)) return;
    persist(inviteKey, Date.now()); asking = false; dialog.close();
    toast({ id: 'tiamat-later', title: 'O Tiamat fez uma carinha triste…', body: 'Tudo bem! Seus avisos continuam na aba Notificações. Ative neste aparelho quando quiser.', path: '/quests', at: Date.now(), read: false });
  };
  const activate = async () => {
    if (!data?.pushReady || stopped || activating) return;
    activating = true; enable.disabled = true; status.textContent = 'Confirme a permissão do navegador…';
    try {
      await activatePush(data.publicKey);
      if (stopped) return;
      persist(inviteKey, Date.now()); asking = false; dialog.close();
      toast({ id: 'tiamat-enabled', title: 'O Tiamat já pode chamar você!', body: 'Este aparelho receberá os avisos da Guilda. As preferências ficam em Notificações.', path: '/quests', at: Date.now(), read: false });
    } catch (error) { if (!stopped) status.textContent = pushErrorMessage(error); }
    finally { activating = false; if (!stopped) enable.disabled = false; }
  };
  root.querySelectorAll('[data-notification-later]').forEach(button => button.addEventListener('click', later, { signal: lifecycle.signal }));
  dialog.addEventListener('cancel', event => { event.preventDefault(); later(); }, { signal: lifecycle.signal });
  enable.addEventListener('click', activate, { signal: lifecycle.signal });
  const interval = setInterval(() => { void read(); }, 60000);
  document.addEventListener('visibilitychange', read, { signal: lifecycle.signal });
  cleanup = () => {
    stopped = true; lifecycle.abort(); clearInterval(interval);
    if (inviteTimer) clearTimeout(inviteTimer);
    for (const timer of timers) clearTimeout(timer);
    if (dialog.open) dialog.close();
  };
  document.addEventListener('astro:before-swap', cleanup, { signal: lifecycle.signal, once: true });
  window.addEventListener('pagehide', cleanup, { signal: lifecycle.signal, once: true });
  void read();
}

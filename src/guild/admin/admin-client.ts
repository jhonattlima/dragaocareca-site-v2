import { navigate } from 'astro:transitions/client';

// The admin pages' behavior: forms that save through /api/portal and come back to a fresh page with a note,
// lists filtered as you type, image previews and the level stepper. Listeners are delegated and registered
// once, so they survive the app's client-side navigation.
const FLASH = 'dc:admin:flash';
let wired = false;

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function toast(text: string, error = false) {
  const box = document.querySelector<HTMLElement>('[data-ad-toast]');
  if (!box) return;
  box.textContent = text;
  box.classList.toggle('is-error', error);
  box.hidden = false;
  clearTimeout(Number(box.dataset.timer));
  box.dataset.timer = String(window.setTimeout(() => { box.hidden = true; }, error ? 6000 : 3200));
}

function filter(list: HTMLElement) {
  const search = list.querySelector<HTMLInputElement>('[data-ad-search]');
  const needle = plain(search?.value.trim() ?? '');
  const chip = list.querySelector<HTMLElement>('[data-ad-chip][aria-pressed="true"]')?.dataset.adChip ?? 'all';
  let shown = 0;
  list.querySelectorAll<HTMLElement>('[data-ad-item]').forEach(item => {
    const tags = (item.dataset.tags ?? '').split(' ');
    const hit = (!needle || plain(item.dataset.search ?? item.textContent ?? '').includes(needle)) && (chip === 'all' || tags.includes(chip));
    item.hidden = !hit;
    if (hit) shown++;
  });
  const none = list.querySelector<HTMLElement>('[data-ad-none]');
  if (none) none.hidden = shown > 0;
}

async function submit(form: HTMLFormElement, submitter: HTMLButtonElement | null) {
  if (form.dataset.confirm && !window.confirm(form.dataset.confirm)) return;
  const status = form.querySelector<HTMLElement>('[data-ad-status]');
  const button = submitter ?? form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (button) button.disabled = true;
  if (status) { status.textContent = 'Salvando…'; status.classList.remove('is-error'); }
  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
    const data = await response.json().catch(() => ({})) as { error?: string; id?: string };
    if (!response.ok) throw new Error(data.error || 'Não foi possível salvar. Tente de novo.');
    const go = form.dataset.go ? form.dataset.go.replace(':id', data.id ?? '') : `${location.pathname}${location.search}`;
    const same = go === `${location.pathname}${location.search}`;
    try { sessionStorage.setItem(FLASH, JSON.stringify({ text: form.dataset.done || 'Salvo.', y: same ? window.scrollY : 0, path: go })); } catch {}
    await navigate(go, { history: same ? 'replace' : 'push' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível salvar.';
    if (status) { status.textContent = message; status.classList.add('is-error'); }
    toast(message, true);
  } finally {
    if (button) button.disabled = false;
  }
}

function wire() {
  document.addEventListener('submit', event => {
    const form = (event.target as Element).closest<HTMLFormElement>('form[data-ad-form]');
    if (!form) return;
    event.preventDefault();
    void submit(form, (event as SubmitEvent).submitter as HTMLButtonElement | null);
  });
  document.addEventListener('input', event => {
    const target = event.target as HTMLElement;
    if (target.matches('[data-ad-search]')) { const list = target.closest<HTMLElement>('[data-ad-list]'); if (list) filter(list); }
  });
  document.addEventListener('click', event => {
    const target = event.target as Element;
    const chip = target.closest<HTMLElement>('[data-ad-chip]');
    if (chip) {
      const list = chip.closest<HTMLElement>('[data-ad-list]');
      list?.querySelectorAll('[data-ad-chip]').forEach(other => other.setAttribute('aria-pressed', String(other === chip)));
      if (list) filter(list);
      return;
    }
    const step = target.closest<HTMLButtonElement>('[data-ad-step]');
    if (step) {
      const input = step.parentElement?.querySelector<HTMLInputElement>('input[type="number"]');
      if (!input) return;
      const next = Math.min(Number(input.max || 99), Math.max(Number(input.min || 0), (Number(input.value) || 0) + Number(step.dataset.adStep)));
      input.value = String(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  document.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (!input.matches('input[type="file"][data-ad-preview]')) return;
    const image = document.querySelector<HTMLImageElement>(`[data-ad-preview-img="${input.dataset.adPreview}"]`);
    const file = input.files?.[0];
    if (image && file) { image.src = URL.createObjectURL(file); image.hidden = false; image.closest('[data-ad-art]')?.classList.add('has-image'); }
  });
}

export function mountAdmin() {
  if (!wired) { wire(); wired = true; }
  const show = () => {
    let flash: { text: string; y: number; path: string } | null = null;
    try { flash = JSON.parse(sessionStorage.getItem(FLASH) ?? 'null'); sessionStorage.removeItem(FLASH); } catch {}
    if (flash && flash.path === `${location.pathname}${location.search}`) {
      if (flash.y) window.scrollTo({ top: flash.y, behavior: 'instant' as ScrollBehavior });
      toast(flash.text);
    }
    document.querySelectorAll<HTMLElement>('[data-ad-list]').forEach(filter);
  };
  document.addEventListener('astro:page-load', show);
}

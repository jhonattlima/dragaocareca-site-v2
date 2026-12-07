type Entry<T> = { id: string; value: T };
type Batch<T> = { entries: Entry<T>[]; next: string | null };

/** Serializes loading and only advances after a batch was successfully appended. */
export function createEpisodePager<T>(initial: string[], next: string | null,
  load: (url: string) => Promise<Batch<T>>, append: (entries: Entry<T>[]) => void) {
  const seen = new Set(initial);
  let busy = false;
  return {
    get next() { return next; }, get busy() { return busy; },
    async more() {
      if (busy || !next) return { added: 0, skipped: true };
      busy = true;
      try {
        const batch = await load(next), incoming = new Set<string>();
        const entries: Entry<T>[] = [];
        for (const entry of batch.entries) if (!seen.has(entry.id) && !incoming.has(entry.id)) { incoming.add(entry.id); entries.push(entry); }
        append(entries);
        for (const entry of entries) seen.add(entry.id);
        next = batch.next;
        return { added: entries.length, skipped: false };
      } finally { busy = false; }
    },
  };
}

export function episodePageUrl(value: string, current: URL, page: number, filters: string): string {
  const url = new URL(value, current);
  const expected = JSON.parse(filters) as [string, string];
  if (url.origin !== current.origin || url.username || url.password || url.pathname.replace(/\/$/, '') !== '/podcast'
    || Number(url.searchParams.get('pagina') || '1') !== page
    || (url.searchParams.get('q') || '') !== expected[0] || (url.searchParams.get('quadro') || '') !== expected[1])
    throw new Error('episode_page_mismatch');
  url.hash = '';
  return url.href;
}

type Saved = { version: 1; at: number; html: string; page: number; next: string | null; scroll: number; filters: string };
let activeRoot: HTMLElement | null = null, cleanup = () => {};
const memory = new Map<string, Saved>();

export function mountEpisodeBrowser() {
  const root = document.querySelector<HTMLElement>('[data-episode-browser]');
  if (root && root === activeRoot) return;
  cleanup(); activeRoot = root;
  if (!root) return;
  const grid = root.querySelector<HTMLElement>('[data-episode-grid]');
  const controls = root.querySelector<HTMLElement>('[data-episode-controls]');
  const button = root.querySelector<HTMLButtonElement>('[data-episode-more]');
  const status = root.querySelector<HTMLElement>('[data-episode-status]');
  const sentinel = root.querySelector<HTMLElement>('[data-episode-sentinel]');
  const fallback = root.querySelector<HTMLElement>('[data-episode-pager]');
  if (!grid || !controls || !button || !status || !sentinel) return;
  const lifecycle = new AbortController(), address = new URL(location.href);
  const filters = root.dataset.episodeFilters!, initialPage = Number(root.dataset.episodePage);
  let page = initialPage, stopped = false, observer: IntersectionObserver | undefined;
  let next = root.dataset.episodeNext || null;
  const previous = history.state?.dcEpisodes;
  const token = previous?.address === address.href ? String(previous.token) : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const cacheKey = `dc-episode-list:${token}`;
  history.replaceState({ ...history.state, dcEpisodes: { address: address.href, token } }, '');
  let restore: Saved | undefined = memory.get(cacheKey);
  try { restore ||= JSON.parse(sessionStorage.getItem(cacheKey) || 'null') || undefined; } catch { /* storage disabled */ }
  const parseEntries = (container: ParentNode) => [...container.querySelectorAll<HTMLElement>('article[data-episode-id]')]
    .filter(item => /^[1-9]\d*$/.test(item.dataset.episodeId || ''))
    .map(item => ({ id: item.dataset.episodeId!, value: item }));
  if (restore?.version === 1 && restore.filters === filters && restore.page >= initialPage && Date.now() - restore.at < 30 * 60000 && restore.html.length < 2_000_000) {
    try {
      if (restore.next) episodePageUrl(restore.next, address, restore.page + 1, filters);
      const saved = new DOMParser().parseFromString(restore.html, 'text/html');
      const entries = parseEntries(saved);
      if (entries.length) { grid.replaceChildren(...entries.map(entry => document.importNode(entry.value, true))); page = restore.page; next = restore.next; }
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!stopped) window.scrollTo({ top: restore!.scroll, behavior: 'instant' }); }));
    } catch { restore = undefined; }
  }
  const initialIds = parseEntries(grid).map(entry => entry.id);
  if (root.dataset.episodeFeatured) initialIds.push(root.dataset.episodeFeatured);
  const pager = createEpisodePager<HTMLElement>(initialIds, next, async value => {
    const expectedPage = page + 1;
    const href = episodePageUrl(value, address, expectedPage, filters);
    const response = await fetch(href, { signal: AbortSignal.any([lifecycle.signal, AbortSignal.timeout(15000)]), headers: { Accept: 'text/html' } });
    if (!response.ok) throw new Error('episode_page_unavailable');
    const content = new DOMParser().parseFromString(await response.text(), 'text/html');
    const batch = content.querySelector<HTMLElement>('[data-episode-browser]');
    if (!batch || batch.dataset.episodeFilters !== filters || Number(batch.dataset.episodePage) !== expectedPage) throw new Error('episode_page_mismatch');
    const entries = parseEntries(batch);
    if (!entries.length) throw new Error('episode_page_empty');
    const more = batch.dataset.episodeNext || null;
    if (more) episodePageUrl(more, address, expectedPage + 1, filters);
    return { entries, next: more };
  }, entries => { if (!stopped) { grid.append(...entries.map(entry => document.importNode(entry.value, true))); page += 1; } });
  const save = () => {
    const saved: Saved = { version: 1, at: Date.now(), html: grid.innerHTML, page, next: pager.next, scroll: window.scrollY, filters };
    if (saved.html.length >= 2_000_000) return;
    memory.set(cacheKey, saved);
    while (memory.size > 6) memory.delete(memory.keys().next().value!);
    try { sessionStorage.setItem(cacheKey, JSON.stringify(saved)); } catch { /* In-memory/browser back still work. */ }
  };
  const update = () => {
    button.disabled = pager.busy;
    button.hidden = !pager.next;
    grid.setAttribute('aria-busy', String(pager.busy));
    if (!pager.next) { status.textContent = 'Você chegou ao fim dos episódios.'; observer?.disconnect(); }
  };
  const load = async () => {
    if (stopped || pager.busy || !pager.next) return;
    observer?.unobserve(sentinel);
    status.textContent = 'Carregando mais episódios…'; button.textContent = 'Carregando…';
    const operation = pager.more(); update();
    try {
      const result = await operation;
      if (stopped) return;
      status.textContent = `${result.added} ${result.added === 1 ? 'episódio carregado' : 'episódios carregados'}.`;
      button.textContent = 'Carregar mais episódios'; save();
      if (observer && pager.next) observer.observe(sentinel);
    } catch {
      if (stopped) return;
      observer?.unobserve(sentinel);
      status.textContent = 'Não conseguimos carregar os próximos episódios. Sua lista continua aqui.';
      button.textContent = 'Tentar novamente';
    } finally { if (!stopped) update(); }
  };
  controls.hidden = false;
  if (fallback) fallback.hidden = true;
  button.addEventListener('click', load, { signal: lifecycle.signal });
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void load(); }, { rootMargin: '220px 0px' });
    if (pager.next) observer.observe(sentinel);
  }
  update();
  cleanup = () => { if (stopped) return; save(); stopped = true; lifecycle.abort(); observer?.disconnect(); activeRoot = null; };
  document.addEventListener('astro:before-swap', cleanup, { once: true, signal: lifecycle.signal });
  window.addEventListener('pagehide', save, { signal: lifecycle.signal });
}

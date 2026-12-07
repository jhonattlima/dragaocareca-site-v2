import { activatePush, pushErrorMessage, pushUnavailableReason, reminderRequest } from './push-client';
let cleanup = () => {};
export function mountNotificationSettings() {
  cleanup();
  const root = document.querySelector<HTMLElement>('[data-reminders-list]');
  const enabled = document.querySelector<HTMLInputElement>('[data-reminders-enabled]');
  const push = document.querySelector<HTMLButtonElement>('[data-reminders-push]');
  const status = document.querySelector<HTMLElement>('[data-reminders-status]');
  if (!root || !enabled || !push || !status) return;
  const lifecycle = new AbortController();
  let stopped = false, busy = false, publicKey = '', pushReady = false;
  const say = (message: string) => { if (!stopped) status.textContent = message; };
  const updateButton = () => { push.disabled = busy || !pushReady || !enabled.checked || Boolean(pushUnavailableReason()); };
  const refresh = async () => {
    const data = await reminderRequest(undefined, lifecycle.signal);
    if (stopped) return;
    enabled.checked = data.enabled; publicKey = data.publicKey; pushReady = data.pushReady; updateButton();
    root.replaceChildren();
    if (!data.notifications.length) root.textContent = 'Nenhum lembrete por enquanto. O quadro de missões está sempre à sua espera.';
    for (const notice of data.notifications) {
      const article = document.createElement('article'), title = document.createElement('h3');
      const body = document.createElement('p'), link = document.createElement('a');
      article.classList.toggle('is-unread', !notice.read); title.textContent = notice.title; body.textContent = notice.body;
      link.textContent = notice.path === '/aniversarios' ? 'Dar os parabéns →' : notice.path === '/taverna' ? 'Entrar na Taverna →' : 'Ver missões →';
      link.href = (root.dataset.base || '') + (['/aniversarios', '/taverna'].includes(notice.path) ? notice.path : '/quests');
      article.append(title, body, link); root.append(article);
    }
    say(!pushReady ? 'Lembretes do site disponíveis. O envio para aparelhos aguarda a configuração Web Push do servidor.'
      : pushUnavailableReason() || (!data.enabled ? 'Ative os lembretes de missões para receber também neste aparelho.' : 'Você escolhe como quer receber.'));
  };
  enabled.addEventListener('change', async () => {
    if (busy) return; busy = true; enabled.disabled = true; updateButton();
    try { await reminderRequest({ enabled: enabled.checked }, lifecycle.signal); await refresh(); }
    catch (error) { say(pushErrorMessage(error)); }
    finally { busy = false; if (!stopped) { enabled.disabled = false; updateButton(); } }
  }, { signal: lifecycle.signal });
  push.addEventListener('click', async () => {
    if (busy) return; busy = true; updateButton(); say('Confirme a permissão do navegador…');
    try { await activatePush(publicKey); say('Pronto! Este aparelho receberá os lembretes da sua conta.'); }
    catch (error) { say(pushErrorMessage(error)); }
    finally { busy = false; if (!stopped) updateButton(); }
  }, { signal: lifecycle.signal });
  document.querySelector('[data-reminders-off]')?.addEventListener('click', async () => {
    if (busy) return; busy = true; updateButton();
    try {
      const registration = await navigator.serviceWorker?.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) { await reminderRequest({ unsubscribe: subscription.endpoint }, lifecycle.signal); await subscription.unsubscribe(); }
      say('Notificações desativadas neste aparelho.');
    } catch (error) { say(pushErrorMessage(error)); } finally { busy = false; if (!stopped) updateButton(); }
  }, { signal: lifecycle.signal });
  document.querySelector('[data-reminders-read]')?.addEventListener('click', async () => {
    try { await reminderRequest({ read: true }, lifecycle.signal); await refresh(); } catch (error) { say(pushErrorMessage(error)); }
  }, { signal: lifecycle.signal });
  const refreshOnReturn = () => {
    if (!stopped && !busy && document.visibilityState === 'visible') void refresh().catch(error => say(pushErrorMessage(error)));
  };
  // Android/browser settings can change permission while this page stays mounted.
  window.addEventListener('focus', refreshOnReturn, { signal: lifecycle.signal });
  document.addEventListener('visibilitychange', refreshOnReturn, { signal: lifecycle.signal });
  cleanup = () => { stopped = true; lifecycle.abort(); };
  document.addEventListener('astro:before-swap', cleanup, { once: true, signal: lifecycle.signal });
  void refresh().catch(error => say(pushErrorMessage(error)));
}

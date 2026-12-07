/** Shared browser activation for the invitation and notification settings. */
export class PushActivationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}
export type ReminderNotice = { id: string; title: string; body: string; path: string; at: number; read: boolean };
export type ReminderData = { enabled: boolean; pushReady: boolean; publicKey: string; notifications: ReminderNotice[] };

export function pushUnavailableReason(): string {
  if (!globalThis.isSecureContext) return 'Abra a Guilda por HTTPS para ativar as notificações neste aparelho.';
  if (!('Notification' in globalThis) || !('PushManager' in globalThis) || !('serviceWorker' in navigator))
    return 'Este navegador não oferece notificações. No Android, abra no Chrome; no iPhone, use o app adicionado à Tela de Início.';
  if (Notification.permission === 'denied')
    return 'As notificações estão bloqueadas. Nas permissões deste site, permita Notificações e tente novamente.';
  return '';
}
export function decodePushKey(value: string): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+={0,2}$/.test(value))
    throw new PushActivationError('push_configuration', 'A configuração de notificações do servidor precisa ser revisada.');
  const raw = value.replace(/=+$/, '');
  let decoded: string;
  try { decoded = atob((raw + '='.repeat((4 - raw.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); }
  catch { throw new PushActivationError('push_configuration', 'A configuração de notificações do servidor precisa ser revisada.'); }
  const key = Uint8Array.from(decoded, char => char.charCodeAt(0));
  if (key.length !== 65 || key[0] !== 4)
    throw new PushActivationError('push_configuration', 'A configuração de notificações do servidor precisa ser revisada.');
  return key;
}
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const invalidResponse = () => new PushActivationError('notification_response_invalid', 'Não recebemos uma confirmação válida das notificações. Atualize a página e tente novamente.');
function readReminderData(value: unknown): ReminderData {
  if (!isRecord(value) || 'error' in value || typeof value.enabled !== 'boolean' || typeof value.pushReady !== 'boolean'
    || typeof value.publicKey !== 'string' || !Array.isArray(value.notifications) || value.notifications.length > 1000) throw invalidResponse();
  const notices: ReminderNotice[] = value.notifications.map(row => {
    if (!isRecord(row) || typeof row.id !== 'string' || !row.id || row.id.length > 256 || !('at' in row)
      || !('read' in row) || !(typeof row.read === 'boolean' || row.read === 0 || row.read === 1 || row.read === null)) throw invalidResponse();
    const optionalText = (field: string, fallback: string, max: number) => {
      const input = row[field];
      if (input === undefined || input === null) return fallback;
      if (typeof input !== 'string' || input.length > max) throw invalidResponse();
      return input;
    };
    let at = row.at === null ? 0 : row.at;
    if (typeof at === 'string' && /^\d{4}-\d{2}-\d{2}[T ]/.test(at)) at = Date.parse(at.replace(' ', 'T'));
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) throw invalidResponse();
    return { id: row.id, title: optionalText('title', 'Lembrete da Guilda', 500), body: optionalText('body', '', 5000),
      path: optionalText('path', '/quests', 2048), read: row.read === true || row.read === 1, at };
  });
  return { enabled: value.enabled, pushReady: value.pushReady, publicKey: value.publicKey, notifications: notices };
}
export function reminderRequest(body?: undefined, signal?: AbortSignal): Promise<ReminderData>;
export function reminderRequest(body: unknown, signal?: AbortSignal): Promise<{ ok: true }>;
export async function reminderRequest(body?: unknown, signal?: AbortSignal): Promise<ReminderData | { ok: true }> {
  const boundedSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000);
  const response = await fetch('/api/reminders', body === undefined ? { cache: 'no-store', signal: boundedSignal }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: boundedSignal });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new PushActivationError(String(data?.code || 'notification_save_failed'),
    typeof data?.error === 'string' ? data.error : 'Não foi possível salvar as notificações. Tente novamente.');
  if (body === undefined) return readReminderData(data);
  if (!isRecord(data) || data.ok !== true || 'error' in data) throw invalidResponse();
  return { ok: true };
}
export async function withPushDeadline<T>(operation: Promise<T>, milliseconds = 12000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new PushActivationError('push_timeout', 'O navegador demorou para ativar as notificações. Confira sua conexão e tente novamente.')), milliseconds);
    })]);
  } finally { clearTimeout(timer!); }
}
let activation: Promise<void> | undefined;
export function activatePush(publicKey: string): Promise<void> {
  if (activation) return activation;
  const operation = async () => {
    const reason = pushUnavailableReason();
    if (reason) throw new PushActivationError('push_unavailable', reason);
    const key = decodePushKey(publicKey);
    // No asynchronous work precedes this call: the click's user gesture remains valid.
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new PushActivationError(permission === 'denied' ? 'push_denied' : 'push_dismissed',
      permission === 'denied' ? 'As notificações foram bloqueadas. Você pode permitir nas configurações deste site e tentar novamente.'
        : 'Você ainda não confirmou a permissão. Toque em ativar para tentar novamente.');
    await withPushDeadline(navigator.serviceWorker.register('/sw.js', { scope: '/' }));
    const registration = await withPushDeadline(navigator.serviceWorker.ready);
    let subscription = await withPushDeadline(registration.pushManager.getSubscription());
    const previous = subscription?.options?.applicationServerKey;
    if (subscription && previous) {
      const bytes = new Uint8Array(previous);
      if (bytes.length !== key.length || bytes.some((value, index) => value !== key[index])) {
        await withPushDeadline(subscription.unsubscribe()); subscription = null;
      }
    }
    subscription ||= await withPushDeadline(registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    await withPushDeadline(reminderRequest({ subscription: subscription.toJSON() }, AbortSignal.timeout(12000)));
  };
  activation = operation().finally(() => { activation = undefined; });
  return activation;
}
export function pushErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'NotAllowedError')
    return 'O navegador ou o Android bloqueou as notificações. Permita os avisos nas configurações deste site e do aplicativo Chrome, depois tente novamente.';
  if (error instanceof Error && ['InvalidAccessError', 'InvalidStateError'].includes(error.name))
    return 'A inscrição deste aparelho não combina com a configuração de notificações. Avise a equipe para revisar o Web Push.';
  return error instanceof PushActivationError ? error.message : 'Não foi possível ativar agora. Confira sua conexão e tente novamente.';
}

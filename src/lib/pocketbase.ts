import PocketBase, { BaseAuthStore, ClientResponseError, type RecordModel } from 'pocketbase';

export const AUTH_COLLECTION = 'dc_profiles';
export const AUTH_COOKIE = 'dc_auth';

export function backendConfig() {
  const url = process.env.POCKETBASE_URL?.trim().replace(/\/$/, '') ?? '';
  return { url, configured: Boolean(url) };
}

// A fresh store per request prevents one member's token leaking into another request.
export function backendClient() {
  const { url } = backendConfig();
  if (!url) return null;
  const client = new PocketBase(url, new BaseAuthStore());
  client.autoCancellation(false);
  client.beforeSend = (url, options) => ({ url, options: { ...options, signal: options.signal ?? AbortSignal.timeout(5000) } });
  return client;
}

export function mediaPath(collection: string, record: string, filename: string) {
  return `/api/media/${encodeURIComponent(collection)}/${encodeURIComponent(record)}/${encodeURIComponent(filename)}`;
}

export function normalizeRecord(row: RecordModel, source = row.collectionName) {
  const value: RecordModel = { ...row, created_at: row.created_at || row.created, updated_at: row.updated_at || row.updated };
  if (row.avatar) value.avatar_url = mediaPath('dc_profiles', row.id, row.avatar);
  if (row.image) value.image_url = mediaPath('dc_achievements', source === 'dc_member_achievements_public' ? row.achievement_id : row.id, row.image);
  if (row.badge_image_url && ['dc_achievements','dc_achievements_public','dc_member_achievements_public'].includes(source)) value.image_url = row.badge_image_url;
  if (row.poster) value.poster_url = mediaPath('dc_films', row.id, row.poster);
  return value;
}

export function backendError(error: unknown) {
  // Field names and rule codes only (never values), so a failed save can be traced in the server log.
  if (error instanceof ClientResponseError) console.warn('[pocketbase] recusou a operação', error.status, error.url.replace(/\?.*$/, ''), JSON.stringify(Object.fromEntries(Object.entries(error.response?.data ?? {}).map(([field, detail]: [string, any]) => [field, detail?.code ?? '']))));
  else console.warn('[pocketbase] falhou', error instanceof Error ? error.message : String(error));
  const duplicate = error instanceof ClientResponseError && Object.values(error.response?.data ?? {}).some((field: any) => field?.code === 'validation_not_unique');
  return { message: duplicate ? 'Esse cadastro já existe. Edite o registro existente.' : 'Não foi possível salvar. Confira os dados e suas permissões.', code: duplicate ? '23505' : '', status: error instanceof ClientResponseError ? error.status : 503 };
}

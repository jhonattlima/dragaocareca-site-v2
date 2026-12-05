// Legacy presentation entry point retained for upstream imports; no PocketBase SDK/runtime is used.
import { GuildApiClient, GuildApiError, guildBackendConfig, normalizeGuildRecord, type GuildRecord } from './guild-api.ts';
export type RecordModel=GuildRecord;
export const AUTH_COLLECTION='dc_profiles';
export const AUTH_COOKIE='dc_guild_session';
export const backendConfig=guildBackendConfig;
export function backendClient(){return guildBackendConfig().configured?new GuildApiClient():null;}
export function mediaPath(collection:string,record:string,filename:string){return `/api/media/${encodeURIComponent(collection)}/${encodeURIComponent(record)}/${encodeURIComponent(filename)}`;}
export function normalizeRecord(row:GuildRecord,source?:string){
 const normalized=normalizeGuildRecord(row);
 // Legacy PocketBase achievement views expose both the original artwork and the
 // presentation badge. Keep their historical contract while the current API
 // callers continue to consume the explicit badge_image_url field.
 if(source==='dc_member_achievements_public'&&normalized.badge_image_url)normalized.image_url=normalized.badge_image_url;
 return normalized;
}
export function backendError(error:unknown){
  const duplicate=error instanceof GuildApiError&&['duplicate','conflict','23505'].includes(String(error.response.code));
  if(error instanceof GuildApiError)console.warn('[guild-api] operation refused',error.status,String(error.response.code??''));
  return {message:duplicate?'Esse cadastro já existe. Edite o registro existente.':error instanceof GuildApiError?error.message:'Não foi possível salvar. Confira os dados e suas permissões.',code:duplicate?'23505':'',status:error instanceof GuildApiError?error.status:503};
}

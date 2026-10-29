import type { Profile } from './domain';
// Fail closed until the owner explicitly configures their immutable member id.
export function isTavernMaster(profile: Pick<Profile,'id'|'role'|'status'>, owner=process.env.TAVERNA_MASTER_ID) {
  return !!owner?.trim() && profile.id===owner.trim() && profile.role==='admin' && profile.status==='active';
}

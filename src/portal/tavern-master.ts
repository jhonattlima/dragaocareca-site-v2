import type { Profile } from './domain';
// Stored permission belongs to the account, never to a mutable character or display name.
// The previous explicit-id operator override remains compatible with existing deployments.
export function isTavernMaster(profile: Pick<Profile,'id'|'role'|'status'|'tavern_master'>, owner=process.env.TAVERNA_MASTER_ID) {
  return profile.role==='admin' && profile.status==='active' && (profile.tavern_master===true || (!!owner?.trim() && profile.id===owner.trim()));
}

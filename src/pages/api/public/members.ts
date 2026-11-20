import type { APIRoute } from 'astro';
import { backendClient } from '../../../lib/pocketbase';
import { PortalRepository } from '../../../portal/repository';
import { roleNames, safeImage, type Profile } from '../../../portal/domain';

// The roster on the public site's Guild page. The site is a separate deploy without access to PocketBase,
// so it reads the roster here. Only what that page shows leaves this route. Avatars are paths on this host
// (or https addresses), which the site resolves against the Guild's address.
export const GET: APIRoute = async () => {
  const client = backendClient();
  const failed = () => Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } });
  if (!client) return failed();
  const { data, error } = await new PortalRepository(client).list<Profile>('dc_members_public', { sort: '-support_months,display_name', limit: 24 });
  if (error) return failed();
  const roster = data.map(person => ({
    display_name: person.display_name,
    character_name: person.character_name || '',
    role_name: roleNames[person.role] ?? '',
    support_months: person.support_months ?? 0,
    is_host: Boolean(person.is_host),
    avatar_url: safeImage(person.avatar_url),
  }));
  return Response.json(roster, { headers: { 'Cache-Control': 'public, max-age=60' } });
};

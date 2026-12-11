// Safe release metadata shared by the two stateless images. No configuration dump.
const startedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();
export function releaseMetadata(role: 'site-v2' | 'guild-v2') {
  const sha = process.env.RELEASE_SHA || '';
  const slot = process.env.DEPLOYMENT_SLOT || '';
  return {
    commit: /^[a-f0-9]{40}$/.test(sha) ? sha : 'unknown',
    role,
    startedAt,
    slot: ['blue', 'green'].includes(slot) ? slot : 'unassigned',
  };
}

export function releaseHealth(role: 'site-v2' | 'guild-v2') {
  const release = releaseMetadata(role);
  return new Response('ok', { headers: {
    'Content-Type': 'text/plain', 'Cache-Control': 'no-store',
    'X-Release-SHA': release.commit, 'X-Runtime-Role': release.role,
    'X-Started-At': release.startedAt, 'X-Deployment-Slot': release.slot,
  }});
}

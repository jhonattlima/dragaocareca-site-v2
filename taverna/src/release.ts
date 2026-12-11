// Kept in this standalone build context; same public contract as compartilhado/release.ts.
const startedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();
export function releaseMetadata() {
  const sha = process.env.RELEASE_SHA || '', slot = process.env.DEPLOYMENT_SLOT || '';
  return {
    commit: /^[a-f0-9]{40}$/.test(sha) ? sha : 'unknown',
    role: 'guild-tavern' as const,
    startedAt,
    slot: ['blue', 'green'].includes(slot) ? slot : 'unassigned',
  };
}
export function drainMilliseconds() {
  const value = Number(process.env.TAVERNA_DRAIN_MS ?? 1500);
  return Number.isFinite(value) && value >= 0 && value <= 30000 ? value : 1500;
}

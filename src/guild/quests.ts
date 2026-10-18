import type { Profile } from '../portal/domain';
import type { PortalRepository } from '../portal/repository';
// CommonJS shared with PocketBase hooks, read through the default export like portal/domain does.
import quests from '@guilda/rules/quests.js';
export type { PublicQuest, Quest } from '@guilda/rules/quests.js';
export const { QUESTS, findQuest, playable, publicQuest, answerKey }: typeof import('@guilda/rules/quests.js') = quests;

export type QuestLog = { id: string; quest: string; xp: number; score: number; total: number; answers: number[] };
// done: XP paid · ready: a task already fulfilled, waiting to be handed in · open: to do · soon: teaser.
export type QuestState = 'done' | 'ready' | 'open' | 'soon';

export async function questLogs(db: PortalRepository | null, profile: Profile) {
  if (!db) return [] as QuestLog[];
  const { data } = await db.list<QuestLog>('dc_quest_log', { where: { profile_id: profile.id } });
  return data ?? [];
}

// What the hook checks before paying a task, mirrored here only to show "ready" on the board.
export async function taskProgress(db: PortalRepository | null, profile: Profile) {
  const sheet = Boolean(profile.character_name?.trim() && profile.species?.trim() && profile.class_name?.trim());
  const top5 = db ? Boolean((await db.list('dc_entries', { where: { owner: profile.id }, limit: 1 })).data?.length) : false;
  return { sheet, top5 };
}

export function questState(quest: import('@guilda/rules/quests.js').Quest, logs: QuestLog[], tasks: { sheet: boolean; top5: boolean }): QuestState {
  if (!playable(quest)) return 'soon';
  if (logs.some(log => log.quest === quest.key)) return 'done';
  if (quest.kind === 'task' && quest.task && tasks[quest.task]) return 'ready';
  return 'open';
}

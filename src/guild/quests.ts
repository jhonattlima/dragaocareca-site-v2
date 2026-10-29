import type { Profile } from '../portal/domain';
import type { PortalRepository } from '../portal/repository';
// CommonJS shared with PocketBase hooks, read through the default export like portal/domain does.
import quests from '@guilda/rules/quests.js';
import blood from '@guilda/rules/blood.js';
export const nextBloodDay:typeof import('@guilda/rules/blood.js').nextBloodDay=blood.nextBloodDay;
export type { PublicQuest, Quest } from '@guilda/rules/quests.js';
export const { QUESTS, findQuest, playable, publicQuest, answerKey }: typeof import('@guilda/rules/quests.js') = quests;

export type QuestLog = { id: string; quest: string; xp: number; score: number; total: number; answers: number[] };
// done: XP paid (today, for a daily game) · ready: a task already fulfilled, waiting to be handed in · open: to do · soon: teaser.
export type QuestState = 'done' | 'ready' | 'open' | 'soon' | 'waiting';

// The daily games' calendar, as the hooks keep it: days turn at midnight in Brasília.
export const gameDay = (now = Date.now()) => new Date(now - 3 * 3600000).toISOString().slice(0, 10);
// A daily game's entry in the log for a day ("palavra@2026-10-18").
export const dailyLog = (logs: QuestLog[], key: string, day = gameDay()) => logs.find(log => log.quest === `${key}@${day}`);
// Days in a row the game was played, counting today only once it is played.
export function dailyStreak(logs: QuestLog[], key: string, now = Date.now()) {
  const played = new Set(logs.filter(log => log.quest.startsWith(`${key}@`)).map(log => log.quest.slice(key.length + 1)));
  let at = played.has(gameDay(now)) ? now : now - 86400000;
  let streak = 0;
  while (played.has(gameDay(at))) { streak++; at -= 86400000; }
  return streak;
}

export async function questLogs(db: PortalRepository | null, profile: Profile) {
  if (!db) return [] as QuestLog[];
  const { data } = await db.list<QuestLog>('dc_quest_log', { where: { profile_id: profile.id } });
  return data ?? [];
}

// What the hook checks before paying a task, mirrored here only to show "ready" on the board.
export async function taskProgress(db: PortalRepository | null, profile: Profile) {
  const sheet = Boolean(profile.character_name?.trim() && profile.species?.trim() && profile.class_name?.trim());
  const entries = db ? await db.list('dc_entries', { where: { owner: profile.id }, limit: 1 }) : null;
  const top5 = Boolean(entries?.data?.length);
  return { sheet, top5, error: Boolean(entries?.error) };
}

export const bloodNext=(logs:QuestLog[])=>{const day=logs.filter(l=>l.quest.startsWith('sangue@')).map(l=>l.quest.slice(7)).sort().at(-1);return day?nextBloodDay(day):'';};

export function questState(quest: import('@guilda/rules/quests.js').Quest, logs: QuestLog[], tasks: { sheet: boolean; top5: boolean }): QuestState {
  if (!playable(quest)) return 'soon';
  if (quest.key==='sangue')return bloodNext(logs)>gameDay()?'waiting':'open';
  if (quest.daily || quest.kind === 'game') return dailyLog(logs, quest.key) ? 'done' : 'open';
  if (logs.some(log => log.quest === quest.key)) return 'done';
  if (quest.kind === 'task' && quest.task && tasks[quest.task]) return 'ready';
  return 'open';
}

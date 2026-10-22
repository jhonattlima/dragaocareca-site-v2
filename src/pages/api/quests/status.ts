import type { APIRoute } from 'astro';
import { contextSession, privateHeaders } from '../../../portal/server';
import { QUESTS, questState, taskProgress, type QuestLog } from '../../../guild/quests';

export const GET: APIRoute = async context => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  privateHeaders(headers);
  const session = await contextSession(context);
  if (!session.profile || !session.db) return new Response(JSON.stringify({ state: 'error', pending: 0 }), { status: 401, headers });
  if (session.profile.role === 'pending') return new Response(JSON.stringify({ state: 'locked', pending: 0 }), { headers });
  const logs = await session.db.list<QuestLog>('dc_quest_log', { where: { profile_id: session.profile.id } });
  if (logs.error) return new Response(JSON.stringify({ state: 'error', pending: 0 }), { status: 503, headers });
  const tasks = await taskProgress(session.db, session.profile);
  if (tasks.error) return new Response(JSON.stringify({ state: 'error', pending: 0 }), { status: 503, headers });
  const pending = QUESTS.filter(quest => ['open', 'ready'].includes(questState(quest, logs.data, tasks))).length;
  return new Response(JSON.stringify({ state: pending ? 'pending' : 'done', pending }), { headers });
};

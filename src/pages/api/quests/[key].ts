import type { APIRoute } from 'astro';
import { portalClient, contextSession } from '../../../portal/server';
import { sameOrigin } from '../../../portal/domain';
import { findQuest, playable } from '../../../guild/quests';

// Hands a quest in: forwards the member's answers to PocketBase, which grades and pays the XP.
export const POST: APIRoute = async context => {
  const key = context.params.key ?? '';
  const base = context.locals.guild?.guildBase ?? '/membros';
  const quest = findQuest(key);
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  if (!quest || !playable(quest)) return context.redirect(`${base}/quests`, 303);
  const back = quest.kind === 'quiz' ? `${base}/quests/${quest.key}` : `${base}/quests`;
  const { profile } = await contextSession(context);
  const client = portalClient(context.request);
  if (!profile || !client) return context.redirect(`/login?next=${encodeURIComponent(back)}`, 303);
  let form: FormData;
  try { form = await context.request.formData(); } catch { return context.redirect(`${back}?erro=1`, 303); }
  const answers = (quest.questions ?? []).map((_, i) => { const value = Number(form.get(`q${i}`)); return Number.isInteger(value) ? value : -1; });
  try {
    const result = await client.send<{ xp: number }>(`/api/dc/quests/${encodeURIComponent(quest.key)}`, { method: 'POST', body: { answers } });
    return context.redirect(quest.kind === 'quiz' ? back : `${back}?entregue=${quest.key}&xp=${result.xp}`, 303);
  } catch {
    return context.redirect(`${back}?erro=1`, 303);
  }
};

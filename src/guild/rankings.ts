import { currentMedalStep, medalName, type Profile } from '../portal/domain.ts';

// The Guild's rankings page. Each board is one entry in RANKINGS: a new ranking is a new item here, scored
// from the members, their feats or the Top 5 lists the page already reads (or from one more query there).
export type RankingData = { scores?: Record<string, number>; feats: Map<string, { count: number; rarest: string; rarity: string }> };
type BoardInfo = {
  key: string;
  title: string;
  eyebrow: string;
  description: string;
  link: { path: string; label: string };
  empty: string;
};
export type GameRanking = BoardInfo & { kind: 'games' | 'films' };
export type MemberRanking = BoardInfo & {
  kind: 'members';
  art: string;
  score: (member: Profile, data: RankingData) => number;
  value: (score: number) => string;
  detail?: (member: Profile, data: RankingData) => string;
  include?: (member: Profile) => boolean;
};
export type RankRow = { member: Profile; score: number; position: number; detail: string };
export type Board = { ranking: MemberRanking; top: RankRow[]; me: RankRow | null; eligible: boolean };

const RARITY = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário'];
const count = (value: number, one: string, many: string) => `${value.toLocaleString('pt-BR')} ${value === 1 ? one : many}`;

export const RANKINGS: (MemberRanking | GameRanking)[] = [
  {
    kind: 'members', key: 'xp', title: 'Experiência', eyebrow: 'Quem mais cumpriu quests', art: '/guild/xp-dado.webp',
    description: 'XP dos membros da Guilda. A bancada não participa deste ranking.',
    include: member => !member.is_host,
    link: { path: '/quests', label: 'Ver o quadro de quests' },
    empty: 'Ninguém entregou uma quest ainda. O primeiro lugar está vago.',
    score: member => member.xp ?? 0,
    value: score => `${score.toLocaleString('pt-BR')} XP`,
    detail: member => `Nível ${member.level ?? 0}`,
  },
  {
    kind: 'members', key: 'feitos', title: 'Feitos', eyebrow: 'Quem mais fez história', art: '/guild/feitos-pergaminho.webp',
    description: 'Conquistas concedidas pela equipe.',
    link: { path: '/feitos', label: 'Ver todos os feitos' },
    empty: 'Nenhum feito foi concedido ainda.',
    score: (member, data) => data.feats.get(member.id)?.count ?? 0,
    value: score => count(score, 'feito', 'feitos'),
    detail: (member, data) => { const feat = data.feats.get(member.id); return feat ? `O mais raro: ${feat.rarest}` : ''; },
  },
  {
    kind: 'games', key: 'jogos', title: 'Top 5 de jogos', eyebrow: 'Os jogos mais lembrados',
    description: 'Os jogos que mais aparecem nas listas de Top 5 dos membros.',
    link: { path: '/top5', label: 'Ver o Hall da Fama completo' },
    empty: 'Ainda não há listas de Top 5 publicadas.',
  },
  {
    kind: 'films', key: 'filmes', title: 'Filmes do Filmão Careca', eyebrow: 'Os favoritos da Guilda',
    description: 'Ranking geral por média das notas, com pelo menos três avaliações. Desempate pelo número de notas.',
    link: { path: '/filmao', label: 'Ver o Filmão Careca' },
    empty: 'Nenhum filme tem três avaliações ainda.',
  },
  {
    kind: 'members', key: 'apoio', title: 'Tempo de apoio', eyebrow: 'Quem apoia a Guilda há mais tempo', art: '/guild/medalha-ovo.webp',
    description: 'Tempo total de apoio acumulado, incluindo créditos anteriores. A bancada não entra.',
    link: { path: '/medalhas', label: 'Ver a trilha de medalhas' },
    empty: 'Nenhum período de apoio registrado ainda.',
    score: member => member.support_months ?? 0,
    value: score => count(score, 'mês', 'meses'),
    detail: member => { const step = currentMedalStep(member.support_months ?? 0); return step ? medalName(step) : ''; },
    include: member => !member.is_host,
  },
];

// Ties share a place (1, 1, 3); among them the list follows the name.
export function rankMembers(ranking: MemberRanking, members: Profile[], data: RankingData, viewerId: string, size = 5): Board {
  const rows = members
    .filter(member => ranking.include?.(member) ?? true)
    .map(member => ({ member, score: data.scores ? (data.scores[member.id] ?? 0) : ranking.score(member, data) }))
    .filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score || displayName(a.member).localeCompare(displayName(b.member), 'pt-BR'));
  let position = 0;
  const ranked = rows.map((row, index) => {
    if (index === 0 || row.score !== rows[index - 1].score) position = index + 1;
    return { ...row, position, detail: ranking.detail?.(row.member, data) ?? '' };
  });
  const top = ranked.slice(0, size);
  const me = top.some(row => row.member.id === viewerId) ? null : ranked.find(row => row.member.id === viewerId) ?? null;
  const viewer = members.find(member => member.id === viewerId);
  return { ranking, top, me, eligible: !viewer || (ranking.include?.(viewer) ?? true) };
}

export const displayName = (member: Pick<Profile, 'character_name' | 'display_name'>) => member.character_name || member.display_name;

export function featsByMember(rows: { profile_id: string; name: string; rarity: string }[]) {
  const feats: RankingData['feats'] = new Map();
  for (const row of rows) {
    const current = feats.get(row.profile_id);
    if (!current) { feats.set(row.profile_id, { count: 1, rarest: row.name, rarity: row.rarity }); continue; }
    current.count += 1;
    if (RARITY.indexOf(row.rarity) > RARITY.indexOf(current.rarity)) { current.rarest = row.name; current.rarity = row.rarity; }
  }
  return feats;
}

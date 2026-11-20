import type { Episode } from '@compartilhado/episodes';

// The RPG specials, curated by hand: the API has no notion of campaigns.
export type Campaign = { slug: string; name: string; kicker: string; blurb: string; chapters: { id: number; label: string }[] };

export const CAMPAIGNS: Campaign[] = [
  {
    slug: 'silencio',
    name: 'O Silêncio dos Indecentes',
    kicker: 'Terceira trilogia',
    blurb: 'Um luar malicioso, um oráculo misterioso e um barão com segredos. A campanha mais sombria da guilda.',
    chapters: [{ id: 228, label: 'Um luar malicioso' }, { id: 279, label: 'Agora é um pesadelo' }, { id: 337, label: 'Jogos morais' }],
  },
  {
    slug: 'sete-inuteis',
    name: 'Sete Inúteis e um Sumiço',
    kicker: 'Segunda trilogia',
    blurb: 'Faroeste, itens musicais mágicos e a busca por Troah, que só atrasou 37 anos.',
    chapters: [{ id: 82, label: 'Dança com bobos' }, { id: 125, label: 'Onde os fracos vão talvez' }, { id: 175, label: 'Erra uma vez no Oeste' }],
  },
  {
    slug: 'hidromel',
    name: 'A Sociedade do Hidromel',
    kicker: 'Primeira trilogia',
    blurb: 'A chegada à Cidade Mais Próxima e o resgate de um companheiro. Onde tudo começou.',
    chapters: [{ id: 39, label: 'A sociedade do hidromel' }, { id: 40, label: 'As duas dores' }, { id: 42, label: 'O retorno de não sei quem' }],
  },
  {
    slug: 'se-perder',
    name: 'Se Perder Não Vale',
    kicker: 'Aventura avulsa',
    blurb: 'Um universo paralelo, uma festa de aniversário lendária e uma noite que sai do controle.',
    chapters: [{ id: 145, label: 'Se perder não vale' }],
  },
];

export type CampaignWithEpisodes = Campaign & { episodes: (Episode & { label: string })[]; years: string };

export function campaignsFrom(episodes: Episode[]): CampaignWithEpisodes[] {
  const byId = new Map(episodes.map(episode => [episode.id, episode]));
  return CAMPAIGNS.map(campaign => {
    const list = campaign.chapters.flatMap(chapter => {
      const episode = byId.get(chapter.id);
      return episode ? [{ ...episode, label: chapter.label }] : [];
    });
    const years = [...new Set(list.map(episode => new Date(episode.date).getFullYear()))];
    return { ...campaign, episodes: list, years: years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? '') };
  }).filter(campaign => campaign.episodes.length > 0);
}

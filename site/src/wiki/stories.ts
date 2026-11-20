// Contos efetivamente publicados no histórico fornecido pela Guilda.
// O vínculo é pelo slug do local; nenhuma página de mapa precisa duplicar URLs.
export type WikiStory = {
  slug: string;
  title: string;
  author: string;
  date: string;
  placeSlug: string;
  paragraphs: string[];
};

export const wikiStories: WikiStory[] = [
  {
    slug: 'uma-noite-na-guilda',
    title: 'Uma noite na guilda',
    author: 'Jhonnat Tiamat',
    date: '2021-02-10',
    placeSlug: 'guilda-do-dragao-careca',
    paragraphs: [
      'Mais uma noite na guilda. Alguns membros chegando de viagem, outros preparando-se para partir cedo no dia seguinte. Mais uma noite quente de verão acalenta os mosquitos que não param de zumbir e os grilos que não interrompem a cantoria cacofonica. Mas essa é uma noite especial. Diferente de todas as outras, uma lua vermelha nasce no leste. E, quando o primeiro membro a percebe, alguém bate na porta. O que vocês fazem?',
    ],
  },
  {
    slug: 'sala-de-artefatos-da-guilda',
    title: 'A sala de artefatos da guilda',
    author: 'Pedro Azevedo',
    date: '2022-04-17',
    placeSlug: 'guilda-do-dragao-careca',
    paragraphs: [
      'Acabei de conseguir sair da sala de artefatos da guilda. Vocês sabiam que nós temos uma sala só com artefatos conquistados em missões e andanças por aí? Uma loucura, eu abri um baú e de dentro dele saíram milhares de portas que se instalaram nas paredes do cômodo. E, eu não sabia como fazer pra sair daquela sala, foi um terror. Teve uma das portas que eu saí e encontrei vocês todos no refeitório, passei três dias conversando com vocês achando que eu tinha saído, mas aí eu acordei de novo dentro da sala. Foi terrível.',
    ],
  },
];

export const storyUrl = (slug: string) => `/wiki/contos/${slug}`;
export const storyForSlug = (slug: string | undefined) => wikiStories.find(story => story.slug === slug);
export const storiesForPlace = (slug: string) => wikiStories.filter(story => story.placeSlug === slug);

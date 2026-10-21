// Editorial preview. Only material actually present in the supplied RPG archive is represented here.
// Textos.docx introduces the setting and the roof-repair mission; CONTINENTES.docx identifies
// Podquest as a city and the Guilda as a place within it. Its lorem ipsum is intentionally omitted.
export type WikiStory = { title: string; kind: string; summary: string };
export type WikiPlace = {
  slug: string;
  name: string;
  category: 'Cidade' | 'Sede da Guilda';
  icon: 'city' | 'guild';
  x: number;
  y: number;
  lead: string;
  image: string;
  paragraphs: string[];
  parent?: string;
  stories: WikiStory[];
};

export const WIKI_BASE = '/rascunhos/universo';
export const placeUrl = (slug: string) => `${WIKI_BASE}/lugares/${slug}`;

export const wikiPlaces: WikiPlace[] = [
  {
    slug: 'podquest', name: 'Podquest', category: 'Cidade', icon: 'city', x: 53, y: 46,
    lead: 'A cidade onde se passa o Dragão Careca e onde fica a Guilda.',
    image: '/wiki/podquest.svg',
    paragraphs: [
      'Os textos recebidos situam a Guilda do Dragão Careca em Podquest. O universo mistura fantasia medieval, magia e tecnologia, com espaço para povos e aventureiros de muitas origens.',
      'O continente e a região que cercam Podquest ainda aparecem com nomes provisórios no material. Por isso, seus nomes e limites continuam encobertos no mapa de teste.',
    ],
    stories: [],
  },
  {
    slug: 'guilda-do-dragao-careca', name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', icon: 'guild', x: 60, y: 54,
    parent: 'podquest',
    lead: 'O refúgio dos aventureiros da Guilda, em Podquest.',
    image: '/wiki/guilda.svg',
    paragraphs: [
      'A introdução do RPG apresenta a Guilda como ponto de encontro de aventureiros vindos de diferentes lugares. A descrição detalhada da construção e da planta ainda será definida pela equipe.',
      'No plano da wiki, este local será a porta para a futura planta interativa da sede. O mapa de teste mostra apenas a ligação entre Podquest e a Guilda.',
    ],
    stories: [{
      title: 'A missão do telhado', kind: 'Premissa da aventura',
      summary: 'Depois que um vendaval destruiu o telhado da Guilda, os aventureiros aceitaram uma missão por moedas de prata para custear o conserto. A introdução recebida termina no começo dessa aventura; ainda não há um conto completo para publicar.',
    }],
  },
];

export const wikiPlace = (slug: string | undefined) => wikiPlaces.find(place => place.slug === slug);

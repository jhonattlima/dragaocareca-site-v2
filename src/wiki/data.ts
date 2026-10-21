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
export const PODQUEST_MAP = `${WIKI_BASE}/podquest`;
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
      'No plano da wiki, este local será a porta para a futura planta interativa da sede. No mapa provisório de Podquest, a Guilda é o único lugar com conteúdo baseado nos documentos recebidos.',
    ],
    stories: [{
      title: 'A missão do telhado', kind: 'Premissa da aventura',
      summary: 'Depois que um vendaval destruiu o telhado da Guilda, os aventureiros aceitaram uma missão por moedas de prata para custear o conserto. A introdução recebida termina no começo dessa aventura; ainda não há um conto completo para publicar.',
    }],
  },
];

export const wikiPlace = (slug: string | undefined) => wikiPlaces.find(place => place.slug === slug);

// Generic landmarks are only map placeholders, not established Dragão Careca lore.
export const podquestLandmarks = [
  { name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', x: 57, y: 56, symbol: 'DC', status: 'available', image: '/wiki/guilda.svg', href: placeUrl('guilda-do-dragao-careca') },
  { name: 'Praça central', category: 'Praça', x: 47, y: 42, symbol: '✦', status: 'soon' },
  { name: 'Mercado', category: 'Comércio', x: 34, y: 48, symbol: '⚖', status: 'soon' },
  { name: 'Castelo', category: 'Fortificação', x: 74, y: 29, symbol: '♜', status: 'soon' },
  { name: 'Templo', category: 'Religião', x: 46, y: 25, symbol: '✚', status: 'soon' },
  { name: 'Taverna', category: 'Hospedaria', x: 30, y: 65, symbol: '♜', status: 'soon' },
  { name: 'Ferreiro', category: 'Ofício', x: 69, y: 63, symbol: '⚒', status: 'soon' },
  { name: 'Biblioteca', category: 'Conhecimento', x: 60, y: 36, symbol: '✒', status: 'soon' },
  { name: 'Estábulos', category: 'Serviços', x: 22, y: 36, symbol: '♞', status: 'soon' },
  { name: 'Porto fluvial', category: 'Transporte', x: 79, y: 78, symbol: '⚓', status: 'soon' },
  { name: 'Alquimista', category: 'Ofício', x: 40, y: 77, symbol: '⚗', status: 'soon' },
  { name: 'Portão da cidade', category: 'Muralha', x: 15, y: 53, symbol: '⌂', status: 'soon' },
] as const;

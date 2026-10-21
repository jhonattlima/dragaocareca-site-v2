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
export const CONTINENT_MAP = `${WIKI_BASE}/continente`;
export const ICE_CONTINENT_MAP = `${WIKI_BASE}/continente-gelado`;
export const PODQUEST_MAP = `${WIKI_BASE}/podquest`;
export const placeUrl = (slug: string) => `${WIKI_BASE}/lugares/${slug}`;

// Nomes, geografia e pontos abaixo são propostas visuais; podem ser trocados sem alterar o lore documentado.
export type AtlasLandmark = { name: string; category: string; x: number; y: number; symbol: string; description: string; href?: string };
export const worldContinents = [
  { name: 'Verídia', category: 'Continente de Podquest', x: 53, y: 24, href: CONTINENT_MAP, tone: 'verdant' },
  { name: 'Nivária', category: 'Continente de gelo', x: 52, y: 73, href: ICE_CONTINENT_MAP, tone: 'ice' },
] as const;
export const verdianLandmarks: AtlasLandmark[] = [
  { name: 'Podquest', category: 'Cidade', x: 53, y: 46, symbol: '⌂', description: 'Cidade da Guilda do Dragão Careca.', href: PODQUEST_MAP },
  { name: 'Floresta dos Cedros', category: 'Floresta', x: 25, y: 31, symbol: '♣', description: 'Área de mata proposta para esta prévia; histórias em breve.' },
  { name: 'Picos do Vento', category: 'Montanhas', x: 49, y: 14, symbol: '△', description: 'Cordilheira proposta para explorar o relevo do continente.' },
  { name: 'Lago das Correntes', category: 'Lago', x: 40, y: 31, symbol: '≈', description: 'Lago e arredores ainda sem história definida.' },
  { name: 'Delta do Sul', category: 'Região costeira', x: 68, y: 62, symbol: '⌁', description: 'Encontro de rios e mar, ainda em elaboração.' },
];
export const nivarianLandmarks: AtlasLandmark[] = [
  { name: 'Floresta Invernal', category: 'Floresta', x: 22, y: 30, symbol: '♣', description: 'Pinheiros e caminhos nevados; proposta visual.' },
  { name: 'Lago de Vidro', category: 'Lago congelado', x: 38, y: 43, symbol: '❄', description: 'Espelho de gelo no vale ocidental; detalhes em breve.' },
  { name: 'Cordilheira Branca', category: 'Montanhas', x: 50, y: 13, symbol: '△', description: 'Picos glaciais no norte do continente.' },
  { name: 'Baía Turquesa', category: 'Costa', x: 83, y: 34, symbol: '⌁', description: 'Entrada de mar entre plataformas de gelo.' },
  { name: 'Ruínas sob a Neve', category: 'Ruínas', x: 16, y: 62, symbol: '⌂', description: 'Vestígios de uma construção antiga; nenhuma história definida.' },
  { name: 'Vila da Tundra', category: 'Povoado', x: 81, y: 20, symbol: '✦', description: 'Povoado de teste na borda da tundra.' },
];

export const wikiPlaces: WikiPlace[] = [
  {
    slug: 'podquest', name: 'Podquest', category: 'Cidade', icon: 'city', x: 53, y: 46,
    lead: 'A cidade onde se passa o Dragão Careca e onde fica a Guilda.',
    image: '/wiki/podquest-base-v2.webp',
    paragraphs: [
      'Os textos recebidos situam a Guilda do Dragão Careca em Podquest. O universo mistura fantasia medieval, magia e tecnologia, com espaço para povos e aventureiros de muitas origens.',
      'O nome Verídia e os limites mostrados no mapa são propostas visuais para teste. A equipe poderá alterá-los sem afetar as histórias já documentadas.',
    ],
    stories: [],
  },
  {
    slug: 'guilda-do-dragao-careca', name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', icon: 'guild', x: 60, y: 54,
    parent: 'podquest',
    lead: 'O refúgio dos aventureiros da Guilda, em Podquest.',
    image: '/wiki/landmarks/guilda.webp',
    paragraphs: [
      'A introdução do RPG apresenta a Guilda como ponto de encontro de aventureiros vindos de diferentes lugares. A descrição detalhada da construção e da planta ainda será definida pela equipe.',
      'No mapa de Podquest, a sede ocupa uma chácara ampla perto da periferia, afastada do centro, do castelo e da zona comercial. A posição e a aparência são propostas visuais para a equipe revisar. A Guilda é o único ponto da cidade com conteúdo baseado nos documentos recebidos.',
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
  { name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', x: 22.8, y: 69.3, symbol: 'DC', status: 'available', image: '/wiki/landmarks/guilda.webp', art: '/wiki/landmarks/guilda.webp', artWidth: 22.8, href: placeUrl('guilda-do-dragao-careca') },
  { name: 'Praça central', category: 'Praça', x: 50.8, y: 44.4, symbol: '✦', status: 'soon', art: '/wiki/landmarks/praca.webp', artWidth: 11.1 },
  { name: 'Mercado', category: 'Comércio', x: 43.0, y: 53.7, symbol: '⚖', status: 'soon', art: '/wiki/landmarks/mercado.webp', artWidth: 8.6 },
  { name: 'Castelo', category: 'Fortificação', x: 71.6, y: 15.6, symbol: '♜', status: 'soon', art: '/wiki/landmarks/castelo.webp', artWidth: 13.6 },
  { name: 'Templo', category: 'Religião', x: 48.2, y: 16.6, symbol: '✚', status: 'soon', art: '/wiki/landmarks/templo.webp', artWidth: 7.6 },
  { name: 'Taverna', category: 'Hospedaria', x: 63.8, y: 50.3, symbol: '♜', status: 'soon', art: '/wiki/landmarks/taverna.webp', artWidth: 8.0 },
  { name: 'Ferreiro', category: 'Ofício', x: 71.0, y: 69.8, symbol: '⚒', status: 'soon', art: '/wiki/landmarks/ferreiro.webp', artWidth: 8.9 },
  { name: 'Biblioteca', category: 'Conhecimento', x: 60.2, y: 34.6, symbol: '✒', status: 'soon', art: '/wiki/landmarks/biblioteca.webp', artWidth: 8.0 },
  { name: 'Estábulos', category: 'Serviços', x: 22.5, y: 16.1, symbol: '♞', status: 'soon', art: '/wiki/landmarks/estabulos.webp', artWidth: 9.3 },
  { name: 'Porto fluvial', category: 'Transporte', x: 87.9, y: 58.6, symbol: '⚓', status: 'soon', art: '/wiki/landmarks/porto.webp', artWidth: 12.4 },
  { name: 'Alquimista', category: 'Ofício', x: 42.3, y: 78.1, symbol: '⚗', status: 'soon', art: '/wiki/landmarks/alquimista.webp', artWidth: 6.6 },
  { name: 'Portão da cidade', category: 'Muralha', x: 45.2, y: 90.8, symbol: '⌂', status: 'soon', art: '/wiki/landmarks/portao.webp', artWidth: 9.8 },
] as const;

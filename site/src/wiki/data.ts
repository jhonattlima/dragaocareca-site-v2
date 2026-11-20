// Editorial preview. Only material actually present in the supplied RPG archive is represented here.
// Textos.docx introduces the setting and the roof-repair mission; CONTINENTES.docx identifies
// Podquest as a city and the Guilda as one of its places. Its lorem ipsum is intentionally omitted.
// Troah's correction (22/10/2026): the Guilda stands outside the walls, by the road into the city,
// with a forest behind it.
export type WikiPlace = {
  slug: string;
  name: string;
  category: string;
  icon: 'city' | 'guild' | 'swamp' | 'grave';
  x: number;
  y: number;
  lead: string;
  image: string;
  paragraphs: string[];
  parent?: string;
};

export const WIKI_BASE = '/wiki';
export const CONTINENT_MAP = `${WIKI_BASE}/continente`;
export const ICE_CONTINENT_MAP = `${WIKI_BASE}/continente-gelado`;
export const DOURAVIA_MAP = `${WIKI_BASE}/douravia`;
export const BRUMARIA_MAP = `${WIKI_BASE}/brumaria`;
export const PIRATE_MAP = `${WIKI_BASE}/arquipelago-pirata`;
export const PODQUEST_MAP = `${WIKI_BASE}/podquest`;
export const SWAMP_MAP = `${WIKI_BASE}/pantano-dos-sussurros`;
export const placeUrl = (slug: string) => slug === 'pantano-dos-sussurros' ? SWAMP_MAP : `${WIKI_BASE}/lugares/${slug}`;

// Nomes, geografia e pontos abaixo são propostas visuais; podem ser trocados sem alterar o lore documentado.
export type AtlasLandmark = { name: string; category: string; x: number; y: number; symbol: string; description: string; href?: string; tone?: 'haunted' };
// The world is a wide sea under mist. Positions are % of WORLD; each land here clears the mist around it,
// so adding a continent to the list is all it takes to reveal it.
export const WORLD = { width: 4000, height: 2600 };
export const worldContinents = [
  { name: 'Verídia', category: 'Continente de Podquest', x: 29, y: 38, width: 35, heightRatio: .67, rotation: -7, image: '/wiki/continents/veridia-pantano-r3.webp', href: CONTINENT_MAP, tone: 'verdant' },
  { name: 'Nivária', category: 'Continente de gelo', x: 48, y: 80, width: 51, heightRatio: .41, rotation: 3, image: '/wiki/continents/nivaria-v2.webp', href: ICE_CONTINENT_MAP, tone: 'ice' },
  { name: 'Dourávia', category: 'Continente das terras quentes', x: 73, y: 40, width: 24, heightRatio: .67, rotation: 28, image: '/wiki/continents/douravia-v2.webp', href: DOURAVIA_MAP, tone: 'sun' },
  { name: 'Brumária', category: 'Continente de florestas e pântanos', x: 60, y: 59, width: 16, heightRatio: .67, rotation: -14, image: '/wiki/continents/brumaria-v2.webp', href: BRUMARIA_MAP, tone: 'mist' },
] as const;
export const pirateArchipelago = { name: 'Arquipélago das Velas Negras', category: 'Arquipélago pirata', x: 53, y: 31, width: 12, heightRatio: .5, rotation: 31, image: '/wiki/continents/arquipelago-v2.webp', href: PIRATE_MAP, tone: 'pirate' } as const;
export const verdianLandmarks: AtlasLandmark[] = [
  { name: 'Pântano dos Sussurros', category: 'Pântano', tone:'haunted', x: 48.6, y: 37.4, symbol: '≋', description: 'Pântano a noroeste de Podquest. Abrir o mapa dos seus caminhos e do Cemitério dos Esquecidos.', href: SWAMP_MAP },
  { name: 'Podquest', category: 'Cidade', x: 53, y: 46, symbol: '⌂', description: 'Cidade da Guilda do Dragão Careca.', href: PODQUEST_MAP },
  { name: 'Floresta dos Cedros', category: 'Floresta', x: 25, y: 31, symbol: '♣', description: 'Área de mata proposta para esta prévia; histórias em breve.' },
  { name: 'Picos do Vento', category: 'Montanhas', x: 49, y: 14, symbol: '△', description: 'Cordilheira proposta para explorar o relevo do continente.' },
  { name: 'Lago das Correntes', category: 'Lago', x: 40, y: 31, symbol: '≈', description: 'Lago e arredores ainda sem história definida.' },
  { name: 'Delta do Sul', category: 'Região costeira', x: 61, y: 47, symbol: '⌁', description: 'Encontro de rios e mar, ainda em elaboração.' },
  { name: 'Porto das Marés', category: 'Porto marítimo', x: 85, y: 52, symbol: '⚓', description: 'Porto costeiro proposto para as histórias de Pramex e para a rota rumo ao arquipélago pirata. A posição exata ainda será definida.' },
  { name: 'Cidadela dos Estriges', category: 'Ruínas', x: 29, y: 70, symbol: '⌂', description: 'Lugar proposto para as narrativas das cidades perdidas e das estriges. O levantamento não fixa sua posição no continente.' },
  { name: 'Mosteiro da Rocha Errante', category: 'Mosteiro', x: 61, y: 25, symbol: '✦', description: 'Lugar proposto para a biblioteca guardada numa rocha voadora pelos monges. A posição no mapa é provisória.' },
];
export const nivarianLandmarks: AtlasLandmark[] = [
  { name: 'Floresta Invernal', category: 'Floresta', x: 22, y: 30, symbol: '♣', description: 'Pinheiros e caminhos nevados; proposta visual.' },
  { name: 'Lago de Vidro', category: 'Lago congelado', x: 38, y: 43, symbol: '❄', description: 'Espelho de gelo no vale ocidental; detalhes em breve.' },
  { name: 'Cordilheira Branca', category: 'Montanhas', x: 50, y: 13, symbol: '△', description: 'Picos glaciais no norte do continente.' },
  { name: 'Baía Turquesa', category: 'Costa', x: 83, y: 34, symbol: '⌁', description: 'Entrada de mar entre plataformas de gelo.' },
  { name: 'Ruínas sob a Neve', category: 'Ruínas', x: 16, y: 62, symbol: '⌂', description: 'Vestígios de uma construção antiga; nenhuma história definida.' },
  { name: 'Vila da Tundra', category: 'Povoado', x: 81, y: 20, symbol: '✦', description: 'Povoado de teste na borda da tundra.' },
  { name: 'Vale dos Ursos', category: 'Terras geladas', x: 63, y: 73, symbol: '♣', description: 'Região proposta para a tribo de Bron e para as lendas dos povos capazes de assumir a forma de urso.' },
];
export const douravianLandmarks: AtlasLandmark[] = [
  { name: 'Rio das Caravanas', category: 'Rota fluvial', x: 42, y: 47, symbol: '≈', description: 'Rota proposta para uma caravana e histórias de viajantes; localização ainda não definida no material histórico.' },
  { name: 'Planaltos Rubros', category: 'Terras altas', x: 58, y: 22, symbol: '△', description: 'Planaltos e cânions desta proposta de continente.' },
  { name: 'Oásis das Monções', category: 'Oásis', x: 72, y: 69, symbol: '✦', description: 'Espaço de teste para histórias de povos guiados por ventos e estrelas.' },
];
export const brumarianLandmarks: AtlasLandmark[] = [
  { name: 'Bosque da Faeria', category: 'Floresta encantada', x: 63, y: 27, symbol: '♣', description: 'Região proposta para as histórias da faeria, de Willa e da caravana; sua localização ainda não é canônica.' },
  { name: 'Pântanos da Névoa', category: 'Pântano', x: 45, y: 60, symbol: '⌁', description: 'Área úmida e nebulosa para futuras aventuras.' },
  { name: 'Serra dos Andarilhos', category: 'Montanhas', x: 25, y: 30, symbol: '△', description: 'Montanhas propostas para caminhos de monges e aventureiros.' },
];
// Positions are % of the whole archipelago art (1774 × 887), like every other atlas map.
export const pirateLandmarks: AtlasLandmark[] = [
  { name: 'Enseada dos Corsários', category: 'Porto pirata', x: 53.75, y: 48, symbol: '⚓', description: 'Ancoradouro provisório inspirado pela frota pirata que aparece na história de Pramex.' },
  { name: 'Recifes da Lua', category: 'Recifes', x: 36.5, y: 26, symbol: '✦', description: 'Recifes de teste para a navegação pelo arquipélago.' },
  { name: 'Ilhas das Velas Negras', category: 'Ilhas', x: 70.25, y: 68, symbol: '⌁', description: 'Cadeia de ilhas proposta; nomes e posição podem mudar.' },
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
  },
  {
    slug: 'guilda-do-dragao-careca', name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', icon: 'guild', x: 60, y: 54,
    parent: 'podquest',
    lead: 'O refúgio dos aventureiros, à beira da estrada que chega a Podquest.',
    image: '/wiki/landmarks/guilda-v2.webp',
    paragraphs: [
      'A introdução do RPG apresenta a Guilda como ponto de encontro de aventureiros vindos de diferentes lugares. A descrição detalhada da construção e da planta ainda será definida pela equipe.',
      'A sede fica fora das muralhas de Podquest, à beira da estrada que leva ao portão sul. Quem chega à cidade passa pela Guilda antes de entrar. Atrás dela começa uma floresta. A aparência da construção é uma proposta visual para a equipe revisar.',
      'A introdução da aventura também apresenta uma missão para custear o conserto do telhado, danificado por um vendaval. O texto recebido termina no começo dessa missão.',
    ],
  },
  { slug: 'pantano-dos-sussurros', name: 'Pântano dos Sussurros', category: 'Pântano', icon: 'swamp', x:48.6, y:37.4, lead:'Os alagados a noroeste de Podquest.', image:'/wiki/pantano/pantano-terror-r2.webp', paragraphs:['Siga os canais e as trilhas para conhecer os lugares do pântano. Os pergaminhos são revelados na Wiki à medida que forem encontrados na Guilda.'] },
  { slug: 'cemiterio-sombrio', name: 'Cemitério dos Esquecidos', category: 'Cemitério', icon: 'grave', x:67, y:45, parent:'pantano-dos-sussurros', lead:'Um dos lugares do Pântano dos Sussurros.', image:'/wiki/pantano/cemiterio-dos-esquecidos-r2.webp', paragraphs:['A história deste lugar será revelada quando seu pergaminho for encontrado na Guilda.'] },
  ...([
    ['arvore-mais-velha', 'Árvore Mais Velha', 'Árvore', 28, 22, 'Um salgueiro enorme se ergue acima dos canais.'],
    ['povoado-dos-pescadores', 'Povoado dos Pescadores', 'Povoado', 19, 43, 'Casinhas e velhos ancoradouros na margem ocidental.'],
    ['casa-da-vela-benta', 'Casa da Vela Benta', 'Casa', 26, 58, 'Uma casa isolada, mais abaixo do povoado.'],
    ['trilha-dos-sussurros', 'Trilha dos Sussurros', 'Trilha', 78, 80, 'Um desvio estreito entre os bancos de lama e as águas escuras.'],
    ['capela-muda', 'Capela Muda', 'Capela', 45, 22, 'Uma capela em ruínas que ainda conserva o campanário.'],
    ['charco-das-lagrimas', 'Charco das Lágrimas', 'Charco', 34, 74, 'Uma lagoa baixa cercada de raízes, ao sul do povoado.'],
    ['passarela-das-velas', 'Passarela das Velas', 'Passarela', 76, 59, 'O caminho de tábuas que liga o cemitério à trilha do sudeste.'],
  ] as const).map(([slug, name, category, x, y, lead]): WikiPlace => ({
    slug, name, category, x, y, lead,
    icon: 'swamp', parent: 'pantano-dos-sussurros', image: '/wiki/pantano/pantano-terror-r2.webp', paragraphs: [],
  })),
];

export const wikiPlace = (slug: string | undefined) => wikiPlaces.find(place => place.slug === slug);

// Generic landmarks are only map placeholders, not established Dragão Careca lore.
// Podquest and its southern outskirts: the city painting extended with the road, the Guilda and its forest.
export const PODQUEST_ART = { src: '/wiki/podquest-arredores-v3.webp', width: 1536, height: 1536 };
// Mist clears over what the stories describe: the walled city and the Guilda by the road (% of the art).
export const podquestFog = [
  { x: 49, y: 31, rx: 70, ry: 47 },
  { x: 37, y: 79, rx: 38, ry: 24 },
];

export const podquestLandmarks = [
  { name: 'Guilda do Dragão Careca', category: 'Sede da Guilda', x: 28.0, y: 82.4, symbol: 'DC', status: 'available', image: '/wiki/landmarks/guilda-v2.webp', art: '/wiki/landmarks/guilda-v2.webp', artWidth: 23.4, href: placeUrl('guilda-do-dragao-careca') },
  { name: 'Praça central', category: 'Praça', x: 50.8, y: 29.6, symbol: '✦', status: 'soon', art: '/wiki/landmarks/praca.webp', artWidth: 11.1 },
  { name: 'Mercado', category: 'Comércio', x: 43.0, y: 35.8, symbol: '⚖', status: 'soon', art: '/wiki/landmarks/mercado.webp', artWidth: 8.6 },
  { name: 'Castelo', category: 'Fortificação', x: 71.6, y: 10.4, symbol: '♜', status: 'soon', art: '/wiki/landmarks/castelo.webp', artWidth: 13.6 },
  { name: 'Templo', category: 'Religião', x: 48.2, y: 11.1, symbol: '✚', status: 'soon', art: '/wiki/landmarks/templo.webp', artWidth: 7.6 },
  { name: 'Taverna', category: 'Hospedaria', x: 63.8, y: 33.5, symbol: '♜', status: 'soon', art: '/wiki/landmarks/taverna.webp', artWidth: 8.0 },
  { name: 'Ferreiro', category: 'Ofício', x: 71.0, y: 46.5, symbol: '⚒', status: 'soon', art: '/wiki/landmarks/ferreiro.webp', artWidth: 8.9 },
  { name: 'Biblioteca', category: 'Conhecimento', x: 60.2, y: 23.1, symbol: '✒', status: 'soon', art: '/wiki/landmarks/biblioteca.webp', artWidth: 8.0 },
  { name: 'Estábulos', category: 'Serviços', x: 22.5, y: 10.7, symbol: '♞', status: 'soon', art: '/wiki/landmarks/estabulos.webp', artWidth: 9.3 },
  { name: 'Porto fluvial', category: 'Transporte', x: 87.9, y: 39.1, symbol: '⚓', status: 'soon', art: '/wiki/landmarks/porto.webp', artWidth: 12.4 },
  { name: 'Alquimista', category: 'Ofício', x: 42.3, y: 52.1, symbol: '⚗', status: 'soon', art: '/wiki/landmarks/alquimista.webp', artWidth: 6.6 },
  { name: 'Portão da cidade', category: 'Muralha', x: 45.2, y: 60.5, symbol: '⌂', status: 'soon', art: '/wiki/landmarks/portao.webp', artWidth: 9.8 },
] as const;

export const SWAMP_ART = { src:'/wiki/pantano/atlas-r4/visao-geral.webp', width:2508, height:2508, previewWidth:1254 };
const swampSymbols: Record<string, string> = {Cemitério:'♰', Árvore:'♣', Povoado:'⌂', Casa:'◈', Trilha:'↝', Capela:'✚', Charco:'≈', Passarela:'✦'};
export const swampLandmarks = wikiPlaces.filter(place => place.parent === 'pantano-dos-sussurros').map(place => ({
  ...place, href: placeUrl(place.slug), symbol: swampSymbols[place.category] ?? '✦',
}));
export const swampFog = [{x:50,y:49,rx:67,ry:65},{x:79,y:79,rx:34,ry:35}];

export const CEMETERY_ART={src:'/wiki/pantano/cemiterio-dos-esquecidos-r2.webp',width:1254,height:1254};

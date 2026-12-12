export const PODCAST_SITE = 'https://www.dragaocareca.com/';
export const PODCAST_SPOTIFY = 'https://open.spotify.com/show/4uTtWo6e9TIDnAy5r6UWIZ';
export const PODCAST_EMAIL = 'dragaocarecaoficial@gmail.com';
export const GUILD_JOIN_URL = 'https://drive.google.com/file/d/1sIKf4kZNdyoNBhFtOoM_4x2-sjsFSHwn/view';
export const CHARACTER_SHEETS = 'https://ficha.dragaocareca.com/#';

export type Platform = { key: string; name: string; url: string; listen?: boolean };

export const PLATFORMS: Platform[] = [
  { key: 'spotify', name: 'Spotify', url: PODCAST_SPOTIFY, listen: true },
  { key: 'apple', name: 'Apple Podcasts', url: 'https://podcasts.apple.com/br/podcast/drag%C3%A3o-careca/id1482299800', listen: true },
  { key: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/channel/UCq-TjauoYJrr3po121gA6iw?sub_confirmation=1', listen: true },
  { key: 'deezer', name: 'Deezer', url: 'https://www.deezer.com/br/show/615692', listen: true },
  { key: 'pocketcasts', name: 'Pocket Casts', url: 'https://pca.st/17w8yhs3', listen: true },
  { key: 'castbox', name: 'Castbox', url: 'https://castbox.fm/ch/2414107', listen: true },
  { key: 'rss', name: 'RSS', url: 'https://feed.dragaocareca.com', listen: true },
  { key: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/dragaocareca' },
  { key: 'x', name: 'X (Twitter)', url: 'https://twitter.com/Dragao_Careca' },
  { key: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/dragaocareca' },
];

export type Hero = { key: string; name: string; title: string; player: string; line: string };

// Keep the collection for future portraits; Galdrim and Aurin now have final art.
export const UPCOMING: Hero[] = [];

// The party as presented on the official site, left to right.
export const PARTY: Hero[] = [
  { key: 'bron', name: 'Bron', title: 'O Bárbaro', player: 'Eric Farias', line: 'Resolve primeiro, pergunta depois.' },
  { key: 'troah', name: 'Troah', title: 'O Bardo', player: 'Diego Broniszak', line: 'Toda história fica melhor com trilha sonora.' },
  { key: 'kavartu', name: 'Kavartu', title: 'O Desenhista', player: 'Vicente Raiol', line: 'Se não tem ilustração, não aconteceu.' },
  { key: 'tiamat', name: 'Tiamat', title: 'O Careca', player: 'Jhonatt Lima', line: 'O dragão que dá nome à guilda.' },
  { key: 'aldabonero', name: 'Aldabonero', title: 'O Colecionador', player: 'Eduardo Montenegro', line: 'Guarda tudo. Absolutamente tudo.' },
  { key: 'baldur', name: 'Baldur', title: 'O Paladino', player: 'Jader Brasil', line: 'Escudo erguido e opinião formada.' },
  { key: 'lusa', name: 'Lusa', title: 'A Druida', player: 'Luísa Zelmanowicz', line: 'Fala com a natureza e com o chat.' },
  { key: 'galdrim', name: 'Galdrim', title: 'O Elfo Mago de Gelo', player: 'Gabriel Moraes', line: 'Ficha em preparação.' },
  { key: 'aurin', name: 'Aurin', title: 'O Halfling Feiticeiro do Tempo', player: 'Diogo Truylio', line: 'Ficha em preparação.' },
];

// Episode credits use real names; this maps them back to the character.
export const CHARACTER_BY_PLAYER: Record<string, string> = {
  ...Object.fromEntries(PARTY.map(hero => [hero.player, hero.name])),
  'Diogo Truylio': 'Aurin',
  'Gabriel Moraes': 'Galdrim',
  'Walquiria Lima': 'Wal',
};

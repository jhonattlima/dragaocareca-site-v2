// The Guild's tables: groups that gather around something they like. The Filmão is the first one
// running; the others are on the board to show what's coming.
export type Mesa = {
  key: string;
  name: string;
  icon: string;
  art: string;
  rhythm: string;
  blurb: string;
  status: 'open' | 'forming';
  href?: string;
  action?: string;
};

export const MESAS: Mesa[] = [
  {
    key: 'filmao', name: 'Filmão Careca', icon: 'reel', art: '/guild/mesa-filmao.webp', status: 'open',
    rhythm: 'Um filme por semana',
    blurb: 'Assista, dê sua nota de 0 a 10 e participe da conversa.',
    href: '/filmao', action: 'Entrar no cineclube',
  },
  {
    key: 'quinta-de-jogos', name: 'Quinta de Jogos', icon: 'gamepad', art: '/guild/mesa-top5.webp', status: 'forming',
    rhythm: 'Toda quinta à noite',
    blurb: 'Uma mesa para jogar junto, do cooperativo ao tabuleiro.',
  },
  {
    key: 'clube-de-leitura', name: 'Clube de Leitura', icon: 'book', art: '/guild/mesa-party.webp', status: 'forming',
    rhythm: 'Um livro por mês',
    blurb: 'Um livro, capítulos combinados e uma boa conversa.',
  },
];

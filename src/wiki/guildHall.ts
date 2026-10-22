// Coordenadas sobre a arte guilda-v2.png (1536 × 1024).
export type GuildHallPoint = {
  id: string;
  name: string;
  x: number;
  y: number;
  description: string;
  path: '/quests' | '/filmao';
  symbol: string;
};

export const guildHallPoints: GuildHallPoint[] = [
  { id: 'mural-de-missoes', name: 'Mural de missões', x: 44, y: 45, description: 'Acesse as missões da sua conta.', path: '/quests', symbol: '?' },
  { id: 'sala-de-cinema', name: 'Cinema ao ar livre', x: 76, y: 34, description: 'Entre no Filmão Careca.', path: '/filmao', symbol: '▣' },
];

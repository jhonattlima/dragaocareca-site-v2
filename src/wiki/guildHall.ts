// Coordenadas sobre a arte guilda-v2.png (1536 × 1024).
export type GuildHallPoint = {
  id: string;
  name: string;
  x: number;
  y: number;
  description: string;
  path: '/quests' | '/filmao' | '/taverna';
  symbol: string;
};

export const guildHallPoints: GuildHallPoint[] = [
  // The front door: walks into the Taverna, arriving outside the building as on the map.
  { id: 'entrada-da-sede', name: 'Entrar na sede', x: 42.3, y: 65, description: 'Entre na Taverna da Guilda e encontre os outros membros.', path: '/taverna', symbol: '⌂' },
  { id: 'mural-de-missoes', name: 'Mural de missões', x: 44, y: 45, description: 'Acesse as missões da sua conta.', path: '/quests', symbol: '?' },
  { id: 'sala-de-cinema', name: 'Cinema ao ar livre', x: 76, y: 34, description: 'Entre no Filmão Careca.', path: '/filmao', symbol: '▣' },
];

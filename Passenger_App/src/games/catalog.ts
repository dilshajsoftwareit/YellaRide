export const games = [
  {
    id: 'game-2048',
    name: '2048 Merge Puzzle',
    description: 'Merge identical numbers until one remains',
    icon: 'grid-outline',
    enabled: true,
  },
  {
    id: 'yellaride-logo-puzzle-18',
    name: 'YellaRide 18-Piece Logo Puzzle',
    description: 'Arrange all 18 puzzle pieces and reveal the official YellaRide logo!',
    icon: 'extension-puzzle',
    enabled: true,
  },
  {
    id: 'mini-sudoku',
    name: 'Mini Sudoku',
    description: 'Solve the number puzzle and complete the grid!',
    icon: 'calculator',
    enabled: true,
  },
  {
    id: 'memory-match',
    name: 'Memory Match',
    description: 'Flip the cards, remember the pictures and find matching pairs!',
    icon: 'albums',
    enabled: true,
  },
  {
    id: 'quick-tap-challenge',
    name: 'Quick Tap Challenge',
    description: 'Tap 10 targets within 20 seconds!',
    icon: 'timer',
    enabled: true,
  },
] as const;

export type GameId = (typeof games)[number]['id'];
export const catalog = games.filter((game) => game.enabled);
export function chooseGame<T extends { id: string }>(pool: readonly T[], last?: string): T | undefined {
  const options = pool.length > 1 ? pool.filter((game) => game.id !== last) : pool;
  return options[Math.floor(Math.random() * options.length)];
}

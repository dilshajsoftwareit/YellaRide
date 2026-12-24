import { Numbers } from './Numbers';
import { Puzzle, Sudoku, Memory, QuickTap } from './Games';
import { catalog as definitions, type GameId } from './catalog';
export { chooseGame, type GameId } from './catalog';
const components = {
  'game-2048': Numbers,
  'yellaride-logo-puzzle-18': Puzzle,
  'mini-sudoku': Sudoku,
  'memory-match': Memory,
  'quick-tap-challenge': QuickTap,
} satisfies Record<GameId, unknown>;
export const catalog = definitions.map((game) => ({ ...game, component: components[game.id] }));

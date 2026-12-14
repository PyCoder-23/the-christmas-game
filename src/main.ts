import './styles.css';
import { Game } from './game/game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Could not find #game-canvas element');
}

const game = new Game(canvas);
(window as unknown as { __CHRISTMAS_GAME__: Game }).__CHRISTMAS_GAME__ = game;

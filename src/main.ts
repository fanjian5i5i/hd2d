import './styles.css';
import { Game } from './game/Game';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Missing #game-canvas element');
}

const game = new Game(canvas);

window.addEventListener('beforeunload', () => {
  game.dispose();
});

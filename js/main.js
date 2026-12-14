import { Game } from './game.js';
import { render } from './render.js';
import { attachInput } from './input.js';

const $ = (sel) => document.querySelector(sel);

let game = null;
let paused = false;

function els() {
  return { stats: $('#stats'), map: $('#map'), log: $('#log') };
}

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  $(id).classList.remove('hidden');
}

function refreshContinue() {
  $('#btn-continue').disabled = !Game.hasSave();
}

function showPause() {
  paused = true;
  $('#pause').classList.remove('hidden');
}

function hidePause() {
  paused = false;
  $('#pause').classList.add('hidden');
}

function startNew() {
  game = new Game();
  hidePause();
  render(game, els());
  show('#screen-game');
}

function continueGame() {
  const g = Game.load();
  if (!g) {
    startNew();
    return;
  }
  game = g;
  hidePause();
  render(game, els());
  show('#screen-game');
}

function afterAction() {
  if (!game) return;
  render(game, els());
  if (game.state === 'won' || game.state === 'dead') {
    $('#over-title').textContent = game.state === 'won' ? 'VICTOIRE !' : 'VOUS ÊTES MORT';
    $('#over-stats').textContent =
      `Niveau ${game.player.level} — ${game.kills} monstres tués — ${game.turn} tours`;
    game = null;
    show('#screen-over');
    refreshContinue();
  }
}

attachInput({
  onMove: (dx, dy) => {
    if (paused || !game || game.state !== 'playing') return;
    game.tryMove(dx, dy);
    afterAction();
  },
  onWait: () => {
    if (paused || !game || game.state !== 'playing') return;
    game.wait();
    afterAction();
  },
  onMenu: () => {
    if (!game || game.state !== 'playing') return;
    if (paused) hidePause();
    else showPause();
  },
});

$('#btn-new').addEventListener('click', startNew);
$('#btn-continue').addEventListener('click', continueGame);
$('#btn-help').addEventListener('click', () => show('#screen-help'));
$('#btn-help-back').addEventListener('click', () => {
  show('#screen-menu');
  refreshContinue();
});
$('#btn-resume').addEventListener('click', hidePause);
$('#btn-save').addEventListener('click', () => {
  if (!game) return;
  game.save();
  $('#save-note').textContent = 'Partie sauvegardée.';
  setTimeout(() => {
    $('#save-note').textContent = '';
  }, 2000);
});
$('#btn-new2').addEventListener('click', startNew);
$('#btn-quit').addEventListener('click', () => {
  show('#screen-menu');
  refreshContinue();
});
$('#btn-over-new').addEventListener('click', startNew);
$('#btn-over-menu').addEventListener('click', () => {
  show('#screen-menu');
  refreshContinue();
});

refreshContinue();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

import { Game } from './game.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { getPseudo, setPseudo, loadStats, recordSession, MAX_PSEUDO_LEN } from './storage.js';

const $ = (sel) => document.querySelector(sel);

let game = null;
let paused = false;
let throwMode = null; // null | 'pick-item' | { index } en attente de direction

function els() {
  return { stats: $('#stats'), map: $('#map'), inventory: $('#inventory'), log: $('#log') };
}

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  $(id).classList.remove('hidden');
}

function refreshContinue() {
  $('#btn-continue').disabled = !Game.hasSave();
}

function refreshMenu() {
  $('#menu-pseudo').textContent = `Joueur : ${getPseudo() || '—'}`;
  refreshContinue();
}

function fmtDuration(sec) {
  if (!sec || sec < 60) return `${sec || 0}s`;
  const m = Math.floor(sec / 60);
  return `${m}min ${sec % 60}s`;
}

function renderStats() {
  const stats = loadStats();
  const wins = stats.filter((s) => s.result === 'won').length;
  const best = stats.reduce((b, s) => Math.max(b, s.level || 0), 0);
  $('#stats-summary').textContent =
    stats.length === 0
      ? 'Aucune partie enregistrée.'
      : `${stats.length} partie(s) — ${wins} victoire(s) — meilleur niveau : ${best}`;
  const rows = [...stats]
    .reverse()
    .map((s) => {
      const d = new Date(s.date);
      const when = isNaN(d) ? s.date : d.toLocaleString('fr-FR');
      const res = s.result === 'won' ? 'VICTOIRE' : 'MORT';
      return `<div class="stat-row"><b>${res}</b> — ${s.pseudo} — niv ${s.level} — ${s.kills} tués — ${s.turns} tours — ${fmtDuration(s.durationSec)} — <span class="dim">${when}</span></div>`;
    })
    .join('');
  $('#stats-list').innerHTML = rows || '<div class="dim">—</div>';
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
  throwMode = null;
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
  throwMode = null;
  hidePause();
  render(game, els());
  show('#screen-game');
}

function enterThrowMode() {
  if (paused || !game || game.state !== 'playing') return;
  if (throwMode) {
    throwMode = null;
    game.log('Lancer annulé.');
    render(game, els());
    return;
  }
  if (game.player.inventory.length === 0) {
    game.log('Inventaire vide : rien à lancer.');
    render(game, els());
    return;
  }
  throwMode = 'pick-item';
  game.log('Lancer quel objet ? (touches 1-9 ou inventaire, Échap pour annuler)');
  render(game, els());
}

function afterAction() {
  if (!game) return;
  render(game, els());
  if (game.state === 'won' || game.state === 'dead') {
    recordSession({
      pseudo: getPseudo() || 'inconnu',
      date: new Date().toISOString(),
      result: game.state,
      level: game.player.level,
      kills: game.kills,
      turns: game.turn,
      durationSec: Math.round((Date.now() - (game.startedAt || Date.now())) / 1000),
    });
    $('#over-title').textContent = game.state === 'won' ? 'VICTOIRE !' : 'VOUS ÊTES MORT';
    $('#over-cause').textContent =
      game.state === 'dead' && game.deathCause
        ? `Tués par : ${game.deathCause.ch} ${game.deathCause.name} (${game.deathCause.dmg} dégâts au dernier coup)`
        : 'Vous avez atteint l’escalier « > ». GG !';
    $('#over-stats').textContent =
      `Niveau ${game.player.level} — ${game.kills} monstres tués — ${game.turn} tours`;
    $('#over-log').innerHTML = game.messages
      .slice(-8)
      .map((m) => `<div>${m}</div>`)
      .join('');
    game = null;
    show('#screen-over');
    refreshContinue();
  }
}

attachInput({
  onMove: (dx, dy) => {
    if (paused || !game || game.state !== 'playing') return;
    if (throwMode && typeof throwMode === 'object') {
      game.throwItem(throwMode.index, dx, dy);
      throwMode = null;
      afterAction();
      return;
    }
    if (throwMode) return;
    game.tryMove(dx, dy);
    afterAction();
  },
  onWait: () => {
    if (paused || !game || game.state !== 'playing' || throwMode) return;
    game.wait();
    afterAction();
  },
  onMenu: () => {
    if (!game || game.state !== 'playing') return;
    if (throwMode) {
      throwMode = null;
      game.log('Lancer annulé.');
      render(game, els());
      return;
    }
    if (paused) hidePause();
    else showPause();
  },
  onUse: (i) => {
    if (paused || !game || game.state !== 'playing') return;
    if (throwMode === 'pick-item') {
      if (i < game.player.inventory.length) {
        throwMode = { index: i };
        game.log('Dans quelle direction ? (flèches / pavé, Échap pour annuler)');
        render(game, els());
      }
      return;
    }
    if (throwMode) return;
    game.useItem(i);
    afterAction();
  },
  onThrow: enterThrowMode,
});

$('#inventory').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-idx]');
  if (!btn || paused || !game || game.state !== 'playing') return;
  const i = Number(btn.dataset.idx);
  if (throwMode === 'pick-item') {
    if (i < game.player.inventory.length) {
      throwMode = { index: i };
      game.log('Dans quelle direction ? (flèches / pavé)');
      render(game, els());
    }
    return;
  }
  if (throwMode) return;
  game.useItem(i);
  afterAction();
});

$('#pseudo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#pseudo-input').value.trim();
  if (!v) {
    $('#pseudo-error').textContent = 'Veuillez saisir un pseudo pour jouer.';
    return;
  }
  setPseudo(v);
  $('#pseudo-input').value = '';
  $('#pseudo-error').textContent = '';
  refreshMenu();
  show('#screen-menu');
});
$('#btn-change-pseudo').addEventListener('click', () => {
  $('#pseudo-input').value = getPseudo() || '';
  show('#screen-pseudo');
});
$('#btn-stats').addEventListener('click', () => {
  renderStats();
  show('#screen-stats');
});
$('#btn-stats-back').addEventListener('click', () => {
  show('#screen-menu');
  refreshMenu();
});
$('#btn-new').addEventListener('click', startNew);
$('#btn-continue').addEventListener('click', continueGame);
$('#btn-help').addEventListener('click', () => show('#screen-help'));
$('#btn-help-back').addEventListener('click', () => {
  show('#screen-menu');
  refreshMenu();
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
  refreshMenu();
});
$('#btn-over-new').addEventListener('click', startNew);
$('#btn-over-menu').addEventListener('click', () => {
  show('#screen-menu');
  refreshMenu();
});

refreshMenu();
if (!getPseudo()) {
  show('#screen-pseudo');
  $('#pseudo-input').focus();
} else {
  show('#screen-menu');
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

import { Game } from './game.js';
import { render, ZOOM_LEVELS } from './render.js';
import { attachInput } from './input.js';
import { getPseudo, setPseudo, loadStats, recordSession, journalToText } from './storage.js';

const $ = (sel) => document.querySelector(sel);
const MAX_ZOOM_INDEX = ZOOM_LEVELS.length - 1;

let game = null;
let paused = false;
let zoomIndex = null;
let throwMode = null; // null | 'pick-item' : le lancer part dans la direction courante du perso

function currentZoomIndex() {
  return zoomIndex ?? (window.matchMedia('(max-width: 720px)').matches ? MAX_ZOOM_INDEX : 0);
}

function els() {
  const index = currentZoomIndex();
  const level = String(ZOOM_LEVELS[index]).replace('.', ',');
  const label = `Zoom : ${level}×`;
  if ($('#zoom-level').textContent !== label) $('#zoom-level').textContent = label;
  $('[data-zoom="-1"]').disabled = index <= 0;
  $('[data-zoom="1"]').disabled = index >= MAX_ZOOM_INDEX;
  return { stats: $('#stats'), map: $('#map'), inventory: $('#inventory'), log: $('#log'), zoomIndex: index };
}

function changeZoom(increment) {
  if (!game) return;
  zoomIndex = Math.max(0, Math.min(MAX_ZOOM_INDEX, currentZoomIndex() + increment));
  render(game, els());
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
  show('#screen-game');
  render(game, els());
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
  show('#screen-game');
  render(game, els());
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
  game.log('Lancer quel objet ? (1-9 ou inventaire) — partira dans votre direction actuelle. Échap pour annuler.');
  render(game, els());
}

function logLevelLabel() {
  return game && game.logLevel === 'det' ? 'détaillé' : 'standard';
}

function refreshLogButtons() {
  document.querySelectorAll('[data-logtoggle]').forEach((b) => {
    b.textContent = `Journal : ${logLevelLabel()}`;
  });
}

function toggleLogLevel() {
  if (!game) return;
  game.logLevel = game.logLevel === 'det' ? 'std' : 'det';
  game.log(`niveau de journal basculé : ${logLevelLabel()} (${game.journal.length} entrées au total)`, 'std');
  refreshLogButtons();
  render(game, els());
}

function exportJournal() {
  if (!game) return;
  const text = journalToText(game, getPseudo());
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `journal-osd-seed${game.seed}-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  game.log('journal exporté en fichier texte', 'std');
  render(game, els());
}

function afterAction() {
  if (!game) return;
  refreshLogButtons();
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
    refreshContinue();
    if (game.state === 'dead') {
      const c = game.deathCause;
      game.log(
        `Partie terminée au tour ${game.turn} — tué par le ${c ? c.name : 'donjon'} (${c ? c.dmg : 0} dégâts au dernier coup). Niveau ${game.player.level} — ${game.kills} tués — journal : ${game.journal.length} entrées. Commandes bloquées : consultez le journal, exportez-le (⬇) ou passez par le menu (☰).`
      );
      render(game, els());
      return;
    }
    $('#end-title').textContent = 'VICTOIRE !';
    $('#end-cause').textContent = 'Vous avez atteint l’escalier « > ». GG !';
    $('#end-stats').textContent =
      `Niveau ${game.player.level} — ${game.kills} monstres tués — ${game.turn} tours — journal : ${game.journal.length} entrées`;
    $('#end-log').innerHTML = game
      .visibleEntries()
      .slice(-8)
      .map((e) => `<div class="${e.lvl}">[${e.t}] ${e.msg}</div>`)
      .join('');
    $('#end').classList.remove('hidden');
  }
}

attachInput({
  onMove: (dx, dy) => {
    if (paused || !game || game.state !== 'playing' || throwMode) return;
    game.tryMove(dx, dy);
    afterAction();
  },
  onWait: () => {
    if (paused || !game || game.state !== 'playing' || throwMode) return;
    game.wait();
    afterAction();
  },
  onMenu: () => {
    if (!game || game.state === 'won') return;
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
        game.throwItem(i);
        throwMode = null;
        afterAction();
      }
      return;
    }
    game.useItem(i);
    afterAction();
  },
  onThrow: enterThrowMode,
  onToggleLog: () => {
    if (!game) return;
    toggleLogLevel();
  },
  onExport: () => {
    if (!game) return;
    exportJournal();
  },
  onZoom: changeZoom,
});

$('#inventory').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-idx]');
  if (!btn || paused || !game || game.state !== 'playing') return;
  const i = Number(btn.dataset.idx);
  if (throwMode === 'pick-item') {
    if (i < game.player.inventory.length) {
      game.throwItem(i);
      throwMode = null;
      afterAction();
    }
    return;
  }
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
$('#btn-end-new').addEventListener('click', startNew);
$('#btn-end-export').addEventListener('click', exportJournal);
$('#btn-end-logtoggle').addEventListener('click', toggleLogLevel);
$('#btn-end-menu').addEventListener('click', () => {
  $('#end').classList.add('hidden');
  show('#screen-menu');
  refreshMenu();
});

window.addEventListener('resize', () => {
  if (game && !$('#screen-game').classList.contains('hidden')) {
    render(game, els());
  }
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

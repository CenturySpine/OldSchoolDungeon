const PSEUDO_KEY = 'old-school-dungeon-pseudo-v1';
const STATS_KEY = 'old-school-dungeon-stats-v1';
export const MAX_SESSIONS = 20;
export const MAX_PSEUDO_LEN = 16;

export function getPseudo() {
  try {
    const p = localStorage.getItem(PSEUDO_KEY);
    return p && p.trim() ? p.trim().slice(0, MAX_PSEUDO_LEN) : null;
  } catch {
    return null;
  }
}

export function setPseudo(p) {
  try {
    localStorage.setItem(PSEUDO_KEY, String(p).trim().slice(0, MAX_PSEUDO_LEN));
  } catch {
    /* stockage indisponible : on ignore */
  }
}

export function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function recordSession(entry) {
  try {
    const stats = loadStats();
    stats.push(entry);
    while (stats.length > MAX_SESSIONS) stats.shift();
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return stats;
  } catch {
    return loadStats();
  }
}

export function journalToText(game, pseudo) {
  const lines = [
    `Journal Old School Dungeon — seed ${game.seed} — exporté le ${new Date().toISOString()}`,
    `Pseudo: ${pseudo || '—'} — niveau affiché: ${game.logLevel === 'det' ? 'détaillé' : 'standard'} — état: ${game.state}`,
    `Joueur: PV ${game.player.hp}/${game.player.maxHp}, NV ${game.player.level}, XP ${game.player.xp}/${game.player.xpNext}, ATQ ${game.atk()}, DÉF ${game.def()}, tours ${game.turn}, tués ${game.kills}, danger ${game.danger}`,
    '',
  ];
  for (const e of game.journal) {
    lines.push(`[tour ${e.t}] ${e.lvl === 'det' ? '[DET] ' : ''}${e.msg}`);
  }
  return lines.join('\n');
}

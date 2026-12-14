import { MAP_W, MAP_H } from './dungeon.js';
import { MONSTERS, itemLabel } from './data.js';

const ITEM_CHARS = { potion: '!', scroll: '?', weapon: '/', armor: '[', bag: '%' };

export function render(game, els) {
  const p = game.player;
  const arrows = { '1,0': '→', '-1,0': '←', '0,1': '↓', '0,-1': '↑' };
  const cap = arrows[(p.facing ? p.facing.dx : 1) + ',' + (p.facing ? p.facing.dy : 0)] || '→';
  els.stats.textContent =
    `PV ${p.hp}/${p.maxHp}  NV ${p.level}  XP ${p.xp}/${p.xpNext}  ` +
    `ATQ ${game.atk()}  DÉF ${game.def()}  Cap ${cap}  ` +
    `Arme : ${p.weapon ? p.weapon.name : 'poings'}  ` +
    `Armure : ${p.armor ? p.armor.name : 'aucune'}  ` +
    `Danger ${game.danger}  Tour ${game.turn}`;

  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      let ch = ' ';
      let cls = 'unk';
      if (game.visible[y][x]) {
        cls = 'vis';
        if (x === p.x && y === p.y) {
          ch = '@';
        } else {
          const proj = game.projectiles.find((pr) => pr.x === x && pr.y === y);
          const m = game.monsterAt(x, y);
          if (proj) {
            ch = '*';
          } else if (m) {
            ch = MONSTERS[m.type].ch;
          } else {
            const it = game.itemAt(x, y);
            if (it) {
              ch = ITEM_CHARS[it.kind];
            } else if (x === game.stairs.x && y === game.stairs.y) {
              ch = '>';
            } else {
              ch = game.tiles[y][x] === 1 ? '.' : '#';
            }
          }
        }
      } else if (game.explored[y][x]) {
        cls = 'exp';
        ch = game.tiles[y][x] === 1 ? '.' : '#';
      }
      html += `<span class="${cls}">${ch}</span>`;
    }
    html += '\n';
  }
  els.map.innerHTML = html;
  const inv = p.inventory;
  els.inventory.innerHTML =
    `Inventaire ${inv.length}/${p.maxSlots} : ` +
    (inv.length > 0
      ? inv
          .map((it, i) => `<button class="inv-item" data-idx="${i}">${i + 1} ${itemLabel(it)}</button>`)
          .join(' ')
      : '<span class="dim">vide</span>');
  els.log.innerHTML = game
    .visibleEntries()
    .slice(-8)
    .map((e) => `<div class="${e.lvl}">[${e.t}] ${e.msg}</div>`)
    .join('');
}

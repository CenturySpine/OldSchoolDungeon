import { MAP_W, MAP_H } from './dungeon.js';
import { MONSTERS } from './data.js';

const ITEM_CHARS = { potion: '!', scroll: '?', weapon: '/', armor: '[' };

export function render(game, els) {
  const p = game.player;
  els.stats.textContent =
    `PV ${p.hp}/${p.maxHp}  NV ${p.level}  XP ${p.xp}/${p.xpNext}  ` +
    `ATQ ${game.atk()}  DÉF ${game.def()}  ` +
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
          const m = game.monsterAt(x, y);
          if (m) {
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
  els.log.innerHTML = game.messages
    .slice(-8)
    .map((m) => `<div>${m}</div>`)
    .join('');
}

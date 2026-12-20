import { MAP_W, MAP_H } from './dungeon.js';
import { itemLabel } from './data.js';
import { SPRITES, TILE_SIZE } from './sprites.js';

export const ZOOM_LEVELS = [1, 1.25, 1.5, 1.75, 2];

const ITEM_SPRITES = {
  potion: 'potion',
  scroll: 'scroll',
  weapon: 'weapon',
  armor: 'armor',
  bag: 'bag',
};

const COLORS = {
  visible: '#e6e6e6',
  secondary: '#5c5c5c',
  explored: '#5c5c5c',
  unknown: '#000000',
};

const SPRITE_CACHE = new Map();

function getSprite(name, explored = false) {
  const key = `${name}:${explored}`;
  if (SPRITE_CACHE.has(key)) return SPRITE_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const ctx = canvas.getContext('2d');
  const color = explored ? COLORS.explored : COLORS.visible;
  const sprite = SPRITES[name];
  for (let dy = 0; dy < TILE_SIZE; dy++) {
    for (let dx = 0; dx < TILE_SIZE; dx++) {
      const pixel = sprite[dy][dx];
      if (pixel === '.') continue;
      ctx.fillStyle = pixel === '+' && !explored ? COLORS.secondary : color;
      ctx.fillRect(dx, dy, 1, 1);
    }
  }
  SPRITE_CACHE.set(key, canvas);
  return canvas;
}

function renderMap(game, canvas, zoomIndex) {
  const p = game.player;
  const availableWidth = canvas.clientWidth || 320;
  const maxZoomTileSize = TILE_SIZE * ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
  const maxZoomColumns = Math.max(1, Math.min(MAP_W, Math.floor(availableWidth / maxZoomTileSize)));
  const maxScale = MAP_W / maxZoomColumns;
  const scale = Math.pow(maxScale, zoomIndex / (ZOOM_LEVELS.length - 1));
  const columns = Math.max(1, Math.min(MAP_W, Math.round(MAP_W / scale)));
  const rows = Math.max(1, Math.min(MAP_H, Math.round((columns * MAP_H) / MAP_W)));
  const tileSize = (MAP_W * TILE_SIZE) / columns;
  const startX = Math.max(0, Math.min(MAP_W - columns, p.x - Math.floor(columns / 2)));
  const startY = Math.max(0, Math.min(MAP_H - rows, p.y - Math.floor(rows / 2)));
  const width = MAP_W * TILE_SIZE;
  const height = Math.round(rows * tileSize);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = COLORS.unknown;
  ctx.fillRect(0, 0, width, height);

  for (let y = startY; y < startY + rows; y++) {
    for (let x = startX; x < startX + columns; x++) {
      const px = (x - startX) * tileSize;
      const py = (y - startY) * tileSize;
      if (game.visible[y][x]) {
        let sprite = game.tiles[y][x] === 1 ? 'floor' : 'wall';
        if (x === p.x && y === p.y) {
          sprite = 'player';
        } else {
          const projectile = game.projectiles.find((pr) => pr.x === x && pr.y === y);
          const monster = game.monsterAt(x, y);
          const item = game.itemAt(x, y);
          if (projectile) sprite = 'projectile';
          else if (monster) sprite = monster.type;
          else if (item) sprite = ITEM_SPRITES[item.kind];
          else if (x === game.stairs.x && y === game.stairs.y) sprite = 'stairs';
        }
        ctx.drawImage(getSprite(sprite), px, py, tileSize, tileSize);
      } else if (game.explored[y][x]) {
        const sprite = game.tiles[y][x] === 1 ? 'floor' : 'wall';
        ctx.drawImage(getSprite(sprite, true), px, py, tileSize, tileSize);
      }
    }
  }
}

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

  renderMap(game, els.map, els.zoomIndex);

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

import { MONSTERS, WEAPONS, ARMORS } from './data.js';
import { randInt } from './rng.js';

export const MAP_W = 64;
export const MAP_H = 36;

function carveRoom(tiles, room) {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      tiles[y][x] = 1;
    }
  }
}

function carveCorridor(tiles, x0, y0, x1, y1, rng) {
  let x = x0;
  let y = y0;
  const carveH = () => {
    while (x !== x1) {
      tiles[y][x] = 1;
      x += Math.sign(x1 - x);
    }
    tiles[y][x] = 1;
  };
  const carveV = () => {
    while (y !== y1) {
      tiles[y][x] = 1;
      y += Math.sign(y1 - y);
    }
    tiles[y][x] = 1;
  };
  if (rng() < 0.5) {
    carveH();
    carveV();
  } else {
    carveV();
    carveH();
  }
}

function overlaps(rooms, r) {
  return rooms.some(
    (o) =>
      r.x - 1 < o.x + o.w + 1 &&
      r.x + r.w + 1 > o.x - 1 &&
      r.y - 1 < o.y + o.h + 1 &&
      r.y + r.h + 1 > o.y - 1
  );
}

export function depthAt(x, y, start) {
  return Math.min(1, Math.hypot(x - start.x, y - start.y) / 55);
}

const MIN_SPAWN_DIST = 8;

function pickType(depth, rng) {
  const r = rng();
  if (depth < 0.2) return r < 0.65 ? 'rat' : 'bat';
  if (depth < 0.45) return r < 0.4 ? 'rat' : r < 0.7 ? 'bat' : 'goblin';
  if (depth < 0.7)
    return r < 0.25 ? 'rat' : r < 0.45 ? 'bat' : r < 0.65 ? 'goblin' : r < 0.85 ? 'skeleton' : 'orc';
  return r < 0.15 ? 'goblin' : r < 0.35 ? 'skeleton' : r < 0.6 ? 'orc' : r < 0.8 ? 'bat' : 'rat';
}

export function generateLevel(rng) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const tiles = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(0));
    const rooms = [];
    for (let i = 0; i < 300 && rooms.length < 14; i++) {
      const w = randInt(rng, 4, 10);
      const h = randInt(rng, 3, 7);
      const x = randInt(rng, 1, MAP_W - w - 2);
      const y = randInt(rng, 1, MAP_H - h - 2);
      const room = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) };
      if (!overlaps(rooms, room)) {
        rooms.push(room);
        carveRoom(tiles, room);
      }
    }
    if (rooms.length < 6) continue;
    for (let i = 1; i < rooms.length; i++) {
      carveCorridor(tiles, rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, rng);
    }

    const key = (x, y) => x + ',' + y;
    const occupied = new Set();
    const playerStart = { x: rooms[0].cx, y: rooms[0].cy };
    const stairs = { x: rooms[rooms.length - 1].cx, y: rooms[rooms.length - 1].cy };
    occupied.add(key(playerStart.x, playerStart.y));
    occupied.add(key(stairs.x, stairs.y));
    const start = rooms[0];
    const distToStart = (x, y) => Math.hypot(x - playerStart.x, y - playerStart.y);

    const freeFloor = () => {
      for (let t = 0; t < 500; t++) {
        const x = randInt(rng, 1, MAP_W - 2);
        const y = randInt(rng, 1, MAP_H - 2);
        if (tiles[y][x] !== 1 || occupied.has(key(x, y))) continue;
        if (distToStart(x, y) < MIN_SPAWN_DIST) continue;
        occupied.add(key(x, y));
        return { x, y };
      }
      return null;
    };

    const monsters = [];
    const nMonsters = 16 + randInt(rng, 0, 6);
    for (let i = 0; i < nMonsters; i++) {
      const p = freeFloor();
      if (!p) break;
      const type = pickType(depthAt(p.x, p.y, playerStart), rng);
      monsters.push({ type, x: p.x, y: p.y, hp: MONSTERS[type].hp });
    }
    let dragonSpot = null;
    let bestDist = -1;
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (tiles[y][x] !== 1 || occupied.has(key(x, y))) continue;
        const d = distToStart(x, y);
        if (d >= MIN_SPAWN_DIST && d > bestDist) {
          bestDist = d;
          dragonSpot = { x, y };
        }
      }
    }
    if (dragonSpot) {
      occupied.add(key(dragonSpot.x, dragonSpot.y));
      monsters.push({ type: 'dragon', x: dragonSpot.x, y: dragonSpot.y, hp: MONSTERS.dragon.hp });
    }

    const items = [];
    const nPotions = 3 + randInt(rng, 0, 2);
    const nScrolls = 2 + randInt(rng, 0, 1);
    const nBags = 1 + randInt(rng, 0, 1);
    const weapons = [...WEAPONS].sort(() => rng() - 0.5).slice(0, 3);
    const armors = [...ARMORS].sort(() => rng() - 0.5).slice(0, 2);
    const startRoomFloor = [];
    for (let y = start.y; y < start.y + start.h; y++) {
      for (let x = start.x; x < start.x + start.w; x++) {
        if (tiles[y][x] === 1 && !occupied.has(key(x, y))) startRoomFloor.push({ x, y });
      }
    }
    if (startRoomFloor.length > 0) {
      const p = startRoomFloor[randInt(rng, 0, startRoomFloor.length - 1)];
      occupied.add(key(p.x, p.y));
      items.push({ kind: 'potion', x: p.x, y: p.y });
    }
    for (let i = 0; i < nPotions; i++) {
      const p = freeFloor();
      if (p) items.push({ kind: 'potion', x: p.x, y: p.y });
    }
    for (let i = 0; i < nScrolls; i++) {
      const p = freeFloor();
      if (p) items.push({ kind: 'scroll', x: p.x, y: p.y });
    }
    for (let i = 0; i < nBags; i++) {
      const p = freeFloor();
      if (p) items.push({ kind: 'bag', x: p.x, y: p.y });
    }
    for (const w of weapons) {
      const p = freeFloor();
      if (p) items.push({ kind: 'weapon', ref: w, x: p.x, y: p.y });
    }
    for (const a of armors) {
      const p = freeFloor();
      if (p) items.push({ kind: 'armor', ref: a, x: p.x, y: p.y });
    }

    return { tiles, rooms, playerStart, stairs, monsters, items };
  }
  throw new Error('Impossible de générer un niveau');
}

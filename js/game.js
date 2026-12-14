import { MAP_W, MAP_H, generateLevel } from './dungeon.js';
import { MONSTERS, POTION, SCROLL, BAG, itemLabel, throwRange } from './data.js';
import { makeRng, randInt } from './rng.js';

export const SAVE_KEY = 'old-school-dungeon-save-v1';
const FOV_RADIUS = 8;

export class Game {
  constructor(seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    const level = generateLevel(this.rng);
    this.tiles = level.tiles;
    this.player = {
      x: level.playerStart.x,
      y: level.playerStart.y,
      hp: 20,
      maxHp: 20,
      level: 1,
      xp: 0,
      xpNext: 10,
      baseAtk: 2,
      weapon: null,
      armor: null,
      inventory: [],
      maxSlots: 8,
      facing: { dx: 1, dy: 0 },
    };
    this.monsters = level.monsters;
    this.items = level.items;
    this.stairs = level.stairs;
    this.explored = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(false));
    this.visible = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(false));
    this.turn = 0;
    this.kills = 0;
    this.danger = 1;
    this.startedAt = Date.now();
    this.deathCause = null;
    this.projectiles = [];
    this.journal = [];
    this.logLevel = 'std';
    this.state = 'playing';
    this.updateFov();
    this.log('Vous descendez dans le donjon. Trouvez l’escalier « > ».');
  }

  log(msg, lvl = 'std') {
    this.journal.push({ t: this.turn, lvl, msg });
    if (this.journal.length > 3000) this.journal.shift();
  }

  visibleEntries() {
    const showDet = this.logLevel === 'det';
    return this.journal.filter((e) => showDet || e.lvl !== 'det');
  }

  atk() {
    return this.player.baseAtk + (this.player.weapon ? this.player.weapon.power : 0);
  }

  def() {
    return this.player.armor ? this.player.armor.def : 0;
  }

  monsterAt(x, y) {
    return this.monsters.find((m) => m.x === x && m.y === y) || null;
  }

  itemAt(x, y) {
    return this.items.find((i) => i.x === x && i.y === y) || null;
  }

  hasLos(x0, y0, x1, y1) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    for (;;) {
      const isStart = x === x0 && y === y0;
      const isEnd = x === x1 && y === y1;
      if (!isStart && !isEnd && this.tiles[y][x] === 0) return false;
      if (isEnd) return true;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  updateFov() {
    for (let y = 0; y < MAP_H; y++) this.visible[y].fill(false);
    const p = this.player;
    let newVis = 0;
    for (let dy = -FOV_RADIUS; dy <= FOV_RADIUS; dy++) {
      for (let dx = -FOV_RADIUS; dx <= FOV_RADIUS; dx++) {
        if (dx * dx + dy * dy > FOV_RADIUS * FOV_RADIUS) continue;
        const x = p.x + dx;
        const y = p.y + dy;
        if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
        if (this.hasLos(p.x, p.y, x, y)) {
          this.visible[y][x] = true;
          this.explored[y][x] = true;
          newVis++;
        }
      }
    }
    let explored = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (this.explored[y][x]) explored++;
      }
    }
    this.log(`FOV: +${newVis} cases visibles, ${explored}/${MAP_W * MAP_H} cases explorées au total`, 'det');
  }

  tryMove(dx, dy) {
    if (this.state !== 'playing') return;
    if (dx !== 0 || dy !== 0) this.player.facing = { dx: Math.sign(dx), dy: Math.sign(dy) };
    this.log(`input: déplacement (${dx},${dy})`, 'det');
    const p = this.player;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || this.tiles[ny][nx] === 0) {
      this.log(`déplacement bloqué: mur en (${nx},${ny})`, 'det');
      return;
    }
    const m = this.monsterAt(nx, ny);
    if (m) {
      this.log(`input: attaque au corps à corps vers (${dx},${dy})`, 'det');
      this.playerAttack(m);
      this.endTurn();
      return;
    }
    p.x = nx;
    p.y = ny;
    this.log(`déplacement: le joueur va en (${nx},${ny})`, 'det');
    if (nx === this.stairs.x && ny === this.stairs.y) {
      this.state = 'won';
      this.log('Vous trouvez l’escalier. Victoire !');
      this.log('fin de partie: victoire sur l’escalier', 'det');
      this.save();
      return;
    }
    const item = this.itemAt(nx, ny);
    if (item) this.pickup(item);
    this.endTurn();
  }

  wait() {
    if (this.state !== 'playing') return;
    this.log('input: attendre un tour', 'det');
    this.endTurn();
  }

  playerAttack(m) {
    const spec = MONSTERS[m.type];
    const roll = randInt(this.rng, 0, 2);
    const dmg = Math.max(1, this.atk() - spec.def + roll);
    const hpBefore = m.hp;
    m.hp -= dmg;
    this.log(`Vous frappez le ${spec.name} (${dmg} dégâts).`);
    this.log(
      `combat: attaque ${spec.name} — ATQ ${this.atk()} - DEF ${spec.def} + aléa ${roll} = ${dmg} dégâts ; PV ${spec.name} ${hpBefore}→${Math.max(0, m.hp)}`,
      'det'
    );
    if (m.hp <= 0) {
      this.monsters.splice(this.monsters.indexOf(m), 1);
      this.kills++;
      this.log(`Le ${spec.name} tombe. +${spec.xp} XP.`);
      this.log(`combat: ${spec.name} tué (PV ${hpBefore}→0), +${spec.xp} XP`, 'det');
      this.gainXp(spec.xp);
    }
  }

  monsterAttack(m) {
    const spec = MONSTERS[m.type];
    const roll = randInt(this.rng, 0, 2);
    const atk = spec.atk + (this.danger - 1);
    const dmg = Math.max(1, atk - this.def() + roll);
    const hpBefore = this.player.hp;
    this.player.hp -= dmg;
    this.log(`Le ${spec.name} vous inflige ${dmg} dégâts.`);
    this.log(
      `combat: le ${spec.name} attaque — ATQ ${spec.atk}+danger ${this.danger - 1} - DÉF ${this.def()} + aléa ${roll} = ${dmg} dégâts ; PV joueur ${hpBefore}→${Math.max(0, this.player.hp)}`,
      'det'
    );
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state = 'dead';
      this.deathCause = { name: spec.name, dmg };
      this.log(`Mortellement frappé par le ${spec.name} (${dmg} dégâts). Le donjon vous engloutit...`);
      this.log(`fin de partie: mort, tué par le ${spec.name} (${dmg} dégâts au dernier coup)`, 'det');
    }
  }

  gainXp(n) {
    const p = this.player;
    const xpBefore = p.xp;
    p.xp += n;
    this.log(`XP: +${n} (${xpBefore}→${p.xp}/${p.xpNext})`, 'det');
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level++;
      p.xpNext = 10 * p.level;
      p.maxHp += 6;
      p.hp = p.maxHp;
      p.baseAtk += 1;
      this.log(`Niveau ${p.level} ! PV max +6, attaque +1, soins complets.`);
    }
  }

  pickup(item) {
    const p = this.player;
    if (p.inventory.length >= p.maxSlots) {
      this.log('Inventaire plein ! Trouvez un sac (%) pour plus de place.');
      this.log(`ramassage refusé: ${itemLabel(item)} — inventaire plein (${p.inventory.length}/${p.maxSlots})`, 'det');
      return;
    }
    this.items.splice(this.items.indexOf(item), 1);
    p.inventory.push(item);
    this.log(`Vous ramassez : ${itemLabel(item)}.`);
    this.log(`pick up: ${itemLabel(item)} en (${item.x},${item.y}) — inventaire ${p.inventory.length}/${p.maxSlots}`, 'det');
  }

  useItem(index) {
    if (this.state !== 'playing') return;
    const inv = this.player.inventory;
    if (index < 0 || index >= inv.length) return;
    const item = inv[index];
    this.log(`input: utiliser l’objet #${index + 1} (${item.kind})`, 'det');
    if (item.kind === 'potion') {
      const before = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + POTION.heal);
      this.log(`Vous buvez une potion de soin (+${this.player.hp - before} PV).`);
      inv.splice(index, 1);
      this.endTurn();
    } else if (item.kind === 'scroll') {
      this.castScroll();
      inv.splice(index, 1);
      this.endTurn();
    } else if (item.kind === 'bag') {
      this.player.maxSlots += BAG.slots;
      this.log(`Vous équipez un nouveau sac : inventaire +${BAG.slots} places (${this.player.maxSlots} max).`);
      inv.splice(index, 1);
      this.endTurn();
    } else if (item.kind === 'weapon') {
      const cur = this.player.weapon;
      if (!cur || item.ref.power > cur.power) {
        this.player.weapon = item.ref;
        inv.splice(index, 1);
        if (cur) this.stowOrDrop({ kind: 'weapon', ref: cur });
        this.log(`Vous équipez : ${item.ref.name} (attaque +${item.ref.power}).`);
        this.endTurn();
      } else {
        this.log(`${item.ref.name} est moins bonne que votre arme actuelle.`);
      }
    } else if (item.kind === 'armor') {
      const cur = this.player.armor;
      if (!cur || item.ref.def > cur.def) {
        this.player.armor = item.ref;
        inv.splice(index, 1);
        if (cur) this.stowOrDrop({ kind: 'armor', ref: cur });
        this.log(`Vous enfilez : ${item.ref.name} (défense +${item.ref.def}).`);
        this.endTurn();
      } else {
        this.log(`${item.ref.name} est moins bonne que votre armure actuelle.`);
      }
    }
  }

  stowOrDrop(item) {
    if (this.player.inventory.length < this.player.maxSlots) {
      this.player.inventory.push(item);
    } else {
      this.items.push({ ...item, x: this.player.x, y: this.player.y });
      this.log('Inventaire plein : l’ancien équipement reste au sol.');
    }
  }

  castScroll() {
    let hit = 0;
    const p = this.player;
    for (const m of [...this.monsters]) {
      if (!this.visible[m.y][m.x]) continue;
      if (Math.hypot(m.x - p.x, m.y - p.y) > SCROLL.range) continue;
      const spec = MONSTERS[m.type];
      const dmg = Math.max(1, SCROLL.damage - spec.def);
      m.hp -= dmg;
      hit++;
      if (m.hp <= 0) {
        this.monsters.splice(this.monsters.indexOf(m), 1);
        this.kills++;
        this.log(`Le ${spec.name} est consumé par les flammes. +${spec.xp} XP.`);
        this.gainXp(spec.xp);
      }
    }
    this.log(
      hit > 0
        ? 'Une boule de feu embrase le donjon !'
        : `Le parchemin crépite... aucun monstre à portée (${SCROLL.range} cases).`
    );
  }

  throwItem(index, dx, dy) {
    if (this.state !== 'playing') return;
    const inv = this.player.inventory;
    if (index < 0 || index >= inv.length) return;
    if (dx === undefined) dx = this.player.facing.dx;
    if (dy === undefined) dy = this.player.facing.dy;
    if (dx === 0 && dy === 0) {
      this.log('Direction invalide.');
      return;
    }
    const item = inv[index];
    this.log(`input: lancer l’objet #${index + 1} (${item.kind}) vers (${dx},${dy})`, 'det');
    inv.splice(index, 1);
    this.projectiles.push({
      item,
      x: this.player.x,
      y: this.player.y,
      dx,
      dy,
      range: throwRange(item),
      traveled: 0,
      done: false,
    });
    const dirNames = { '1,0': 'l’est', '-1,0': 'l’ouest', '0,1': 'le sud', '0,-1': 'le nord' };
    this.log(`Vous lancez : ${itemLabel(item)} vers ${dirNames[dx + ',' + dy] || '?'}.`);
    this.endTurn();
  }

  stepProjectiles() {
    for (const p of this.projectiles) {
      if (p.done) continue;
      p.traveled++;
      const nx = p.x + p.dx;
      const ny = p.y + p.dy;
      const blocked =
        nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || this.tiles[ny][nx] === 0;
      if (p.traveled > p.range || blocked) {
        p.done = true;
        this.items.push({ ...p.item, x: p.x, y: p.y });
        this.log(
          blocked
            ? `${itemLabel(p.item)} heurte un mur et retombe au sol.`
            : `${itemLabel(p.item)} retombe au sol (portée atteinte).`
        );
        continue;
      }
      const m = this.monsterAt(nx, ny);
      if (m) {
        p.done = true;
        this.projectileHit(p, m, nx, ny);
        continue;
      }
      p.x = nx;
      p.y = ny;
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }

  projectileHit(p, m, x, y) {
    const spec = MONSTERS[m.type];
    let dmg = 0;
    if (p.item.kind === 'weapon') {
      dmg = Math.max(1, p.item.ref.power + randInt(this.rng, 0, 2));
      this.log(`Votre ${p.item.ref.name} touche le ${spec.name} (${dmg} dégâts).`);
    } else if (p.item.kind === 'scroll') {
      dmg = Math.max(1, SCROLL.damage - spec.def);
      this.log(`La boule de feu lancée explose sur le ${spec.name} (${dmg} dégâts).`);
    } else if (p.item.kind === 'potion') {
      this.log(`La potion se brise sur le ${spec.name}... sans effet.`);
    } else {
      dmg = 1;
      this.log(`Le ${itemLabel(p.item)} heurte le ${spec.name} (1 dégât).`);
    }
    if (dmg > 0) {
      m.hp -= dmg;
      if (m.hp <= 0) {
        this.monsters.splice(this.monsters.indexOf(m), 1);
        this.kills++;
        this.log(`Le ${spec.name} tombe sous votre lancer. +${spec.xp} XP.`);
        this.gainXp(spec.xp);
      }
    }
    this.items.push({ ...p.item, x, y });
  }

  updateDanger() {
    let exploredCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (this.explored[y][x]) exploredCount++;
      }
    }
    const ratio = exploredCount / (MAP_W * MAP_H);
    const next = Math.min(6, 1 + Math.floor(this.turn / 60) + Math.floor(ratio * 5));
    if (next > this.danger) {
      this.danger = next;
      this.log(`L’atmosphère du donjon s’alourdit... (danger ${this.danger})`);
      this.log(`danger: ${next} = 1 + tours/60 (${Math.floor(this.turn / 60)}) + exploré×5 (${Math.floor(ratio * 5)}, ratio ${ratio.toFixed(2)})`, 'det');
    }
  }

  endTurn() {
    if (this.state !== 'playing') return;
    this.turn++;
    this.stepProjectiles();
    this.monstersAct();
    this.updateFov();
    this.updateDanger();
    this.save();
  }

  monstersAct() {
    const p = this.player;
    for (const m of [...this.monsters]) {
      const spec = MONSTERS[m.type];
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 1) {
        this.log(`IA: ${spec.name} en (${m.x},${m.y}) attaque le joueur`, 'det');
        this.monsterAttack(m);
        if (this.state !== 'playing') return;
        continue;
      }
      if (dist <= spec.sight && this.hasLos(m.x, m.y, p.x, p.y)) {
        this.log(`IA: ${spec.name} en (${m.x},${m.y}) poursuit le joueur (dist ${dist})`, 'det');
        const sx = Math.sign(dx);
        const sy = Math.sign(dy);
        const opts = [];
        if (sx && sy) opts.push([sx, sy]);
        if (sx) opts.push([sx, 0]);
        if (sy) opts.push([0, sy]);
        for (const [mx, my] of opts) {
          const nx = m.x + mx;
          const ny = m.y + my;
          if (this.freeForMonster(nx, ny)) {
            this.log(`IA: ${spec.name} se déplace (${m.x},${m.y}) → (${nx},${ny})`, 'det');
            m.x = nx;
            m.y = ny;
            break;
          }
        }
      } else if (this.rng() < 0.3) {
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const [mx, my] = dirs[randInt(this.rng, 0, 3)];
        const nx = m.x + mx;
        const ny = m.y + my;
        if (this.freeForMonster(nx, ny)) {
          this.log(`IA: ${spec.name} erre (${m.x},${m.y}) → (${nx},${ny})`, 'det');
          m.x = nx;
          m.y = ny;
        }
      }
    }
  }

  freeForMonster(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
    if (this.tiles[y][x] === 0) return false;
    if (this.monsterAt(x, y)) return false;
    if (this.player.x === x && this.player.y === y) return false;
    return true;
  }

  serialize() {
    return {
      version: 1,
      seed: this.seed,
      turn: this.turn,
      kills: this.kills,
      danger: this.danger,
      startedAt: this.startedAt,
      deathCause: this.deathCause,
      projectiles: this.projectiles,
      tiles: this.tiles,
      explored: this.explored,
      player: this.player,
      monsters: this.monsters,
      items: this.items,
      stairs: this.stairs,
      state: this.state,
      journal: this.journal,
      logLevel: this.logLevel,
    };
  }

  static deserialize(data) {
    const g = Object.create(Game.prototype);
    Object.assign(g, data);
    if (typeof g.danger !== 'number' || g.danger < 1) g.danger = 1;
    if (typeof g.startedAt !== 'number') g.startedAt = Date.now();
    if (!g.deathCause) g.deathCause = null;
    if (!Array.isArray(g.projectiles)) g.projectiles = [];
    if (!Array.isArray(g.journal)) {
      g.journal = Array.isArray(data.messages)
        ? data.messages.map((msg) => ({ t: g.turn, lvl: 'std', msg }))
        : [];
    }
    if (g.logLevel !== 'det') g.logLevel = 'std';
    if (!Array.isArray(g.player.inventory)) g.player.inventory = [];
    if (typeof g.player.maxSlots !== 'number' || g.player.maxSlots < 1) g.player.maxSlots = 8;
    if (!g.player.facing || typeof g.player.facing.dx !== 'number') g.player.facing = { dx: 1, dy: 0 };
    g.rng = makeRng((g.seed ^ 0x9e3779b9) + g.turn * 7919);
    return g;
  }

  save() {
    try {
      if (this.state !== 'playing') {
        localStorage.removeItem(SAVE_KEY);
      } else {
        this.log('sauvegarde automatique écrite dans le localStorage', 'det');
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize()));
      }
    } catch {
      /* stockage indisponible : on ignore */
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || data.state !== 'playing') return null;
      return Game.deserialize(data);
    } catch {
      return null;
    }
  }

  static hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  }
}

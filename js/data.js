export const MONSTERS = {
  rat:      { ch: 'r', name: 'rat',           hp: 4,  atk: 2, def: 0, xp: 2,  sight: 6 },
  bat:      { ch: 'b', name: 'chauve-souris', hp: 3,  atk: 3, def: 0, xp: 2,  sight: 9 },
  goblin:   { ch: 'g', name: 'gobelin',       hp: 8,  atk: 4, def: 1, xp: 5,  sight: 7 },
  skeleton: { ch: 's', name: 'squelette',     hp: 10, atk: 5, def: 1, xp: 8,  sight: 7 },
  orc:      { ch: 'o', name: 'orc',           hp: 14, atk: 6, def: 2, xp: 10, sight: 6 },
  dragon:   { ch: 'D', name: 'dragon',        hp: 34, atk: 9, def: 3, xp: 50, sight: 9 },
};

export const WEAPONS = [
  { name: 'Dague',        power: 2 },
  { name: 'Épée courte',  power: 4 },
  { name: 'Hache',        power: 6 },
  { name: 'Masse d’armes', power: 8 },
];

export const ARMORS = [
  { name: 'Cuir',             def: 1 },
  { name: 'Cotte de mailles', def: 3 },
];

export const POTION = { name: 'potion de soin', heal: 10, throwRange: 4 };
export const SCROLL = { name: 'parchemin de boule de feu', damage: 8, range: 6, throwRange: 8 };
export const BAG = { name: 'sac', slots: 4, throwRange: 3 };

export function throwRange(item) {
  if (item.kind === 'weapon') return Math.max(3, 8 - item.ref.power);
  if (item.kind === 'potion') return POTION.throwRange;
  if (item.kind === 'scroll') return SCROLL.throwRange;
  if (item.kind === 'bag') return BAG.throwRange;
  return 3;
}

export function itemLabel(item) {
  switch (item.kind) {
    case 'potion':
      return POTION.name;
    case 'scroll':
      return SCROLL.name;
    case 'bag':
      return `${BAG.name} (+${BAG.slots} places)`;
    case 'weapon':
      return item.ref.name;
    case 'armor':
      return item.ref.name;
    default:
      return item.kind;
  }
}

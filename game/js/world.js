// world.js — the mountain: nine connected regions, one quest per seed,
// a clue that is always true, gear that gates danger, and a return pass
// that has visibly changed by the time you walk it home.

import { makeRng } from './rng.js';

export const W = 30;
export const H = 15;

export const REGION_NAMES = [
  'Tollgate Fields', 'Pine Shallows', 'Stone Ford', 'Lantern Hollow',
  'Wind Stair', 'Salt Chapel', 'Wolf Terraces', 'Broken Bell', 'Mountain Heart',
];

// terrain: glyph, name, passable, danger flavour used by encounter pricing
export const TERRAIN = {
  '.': { name: 'road', open: true },
  ',': { name: 'grass', open: true },
  'T': { name: 'pinewood', open: true },
  '~': { name: 'ford water', open: true },
  '^': { name: 'scree', open: true },
  '%': { name: 'rubble', open: true },
  '#': { name: 'rock wall', open: false },
  '=': { name: 'floodwater', open: true },
};

export const GEAR = {
  rope:    { glyph: 'r', name: 'climbing rope',  use: 'retreats and gambles on scree cost less' },
  lantern: { glyph: 'l', name: 'storm lantern',  use: 'strikes in dark places cost less' },
  salt:    { glyph: 's', name: 'grave salt',     use: 'beasts and curses take it as full toll' },
  boots:   { glyph: 'b', name: 'iron boots',     use: 'flood and ford water cannot price you' },
  bell:    { glyph: '!', name: 'hand bell',      use: 'gambles ring truer (+15% odds)' },
  cloak:   { glyph: 'c', name: 'grey cloak',     use: 'storm weather cannot price you' },
};

const QUESTS = [
  {
    kind: 'relic',
    title: (t) => `Recover the ${t} Relic`,
    targetGlyph: '*',
    clue: (r, t) => `True clue: the ${t} Relic sleeps in ${r}, past water that bites. Salt pays its guardian in full.`,
    done: (t) => `The ${t} Relic is in your pack. Now walk it home — the pass will not be the pass you climbed.`,
  },
  {
    kind: 'curse',
    title: (t) => `Lift the ${t} Curse`,
    targetGlyph: '&',
    clue: (r, t) => `True clue: the ${t} Curse knots itself in ${r}. Grave salt unpicks it; bare hands pay in blood.`,
    done: () => `The curse comes unknotted like wet string. Home, then — if the mountain lets the road stay a road.`,
  },
  {
    kind: 'beast',
    title: (t) => `Slay the ${t} Beast`,
    targetGlyph: 'B',
    clue: (r, t) => `True clue: the ${t} Beast dens in ${r} and hates the smell of grave salt. Strike it salted, or not at all.`,
    done: (t) => `The ${t} Beast is down. The terraces go quiet — too quiet. Get home.`,
  },
];

const EPITHETS = ['Amber', 'Hollow', 'Ninth', 'Salt', 'Winter', 'Copper'];
export const WEATHERS = ['clear', 'rain', 'storm', 'snow'];

function blankGrid(fill) {
  return Array.from({ length: H }, () => Array(W).fill(fill));
}

function carveRegion(rng, index) {
  const grid = blankGrid('#');
  // A winding road from the west gate to the east gate; everything else
  // is seeded wilderness the player may shortcut through at a price.
  let y = rng.int(4, H - 5);
  const roadY = [];
  for (let x = 1; x < W - 1; x++) {
    grid[y][x] = '.';
    roadY.push(y);
    if (rng.chance(0.45)) y = Math.max(2, Math.min(H - 3, y + rng.pick([-1, 1])));
    grid[y][x] = '.';
  }
  const wild = index < 3 ? [',', ',', 'T', '~'] : index < 6 ? ['T', '^', ',', '~'] : ['^', '^', 'T', '%'];
  for (let yy = 1; yy < H - 1; yy++) {
    for (let x = 1; x < W - 1; x++) {
      if (grid[yy][x] === '.') continue;
      grid[yy][x] = rng.chance(0.16) ? '#' : rng.pick(wild);
    }
  }
  // A ford of water crossing most regions: boots matter here.
  if (index % 2 === 1) {
    const fx = rng.int(9, W - 10);
    for (let yy = 1; yy < H - 1; yy++) if (grid[yy][fx] !== '#') grid[yy][fx] = '~';
  }
  grid[roadY[0]][0] = '<';
  grid[roadY[roadY.length - 1]][W - 1] = '>';
  return { grid, westY: roadY[0], eastY: roadY[roadY.length - 1] };
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const questDef = QUESTS[rng.int(0, QUESTS.length - 1)];
  const epithet = rng.pick(EPITHETS);
  const questRegion = rng.int(6, 8); // 0-based: regions 7-9
  const regions = REGION_NAMES.map((name, i) => {
    const { grid, westY, eastY } = carveRegion(rng, i);
    return {
      index: i, name, grid, westY, eastY,
      weather: WEATHERS[(rng.int(0, 3) + i) % 4],
      enemies: [], items: [], changed: null,
    };
  });

  // Gear scattered early so choices exist before danger peaks; two
  // pieces are always reachable in regions 1-3.
  const gearKeys = rng.shuffle(Object.keys(GEAR));
  gearKeys.forEach((key, i) => {
    const region = regions[Math.min(5, i)];
    const spot = findOpen(rng, region);
    region.items.push({ key, x: spot.x, y: spot.y, taken: false });
    region.grid[spot.y][spot.x] = GEAR[key].glyph;
  });

  // Ordinary enemies guard the road in regions 2-9.
  const kinds = ['wolf', 'toll-wraith', 'brigand', 'stone hound', 'bell keeper'];
  for (let i = 1; i < 9; i++) {
    const region = regions[i];
    const count = i < 5 ? 1 : 2;
    for (let n = 0; n < count; n++) {
      const x = rng.int(6, W - 7);
      const y = roadRowAt(region, x);
      region.enemies.push({
        kind: kinds[(i + n) % kinds.length],
        glyph: kinds[(i + n) % kinds.length][0].toUpperCase(),
        x, y, power: 2 + Math.floor(i / 2) + rng.int(0, 1),
        hp: 3 + Math.floor(i / 3), alive: true, paid: false,
      });
    }
  }

  // The quest target, deep in its region.
  const qr = regions[questRegion];
  const tx = W - 4;
  const ty = roadRowAt(qr, tx);
  qr.grid[ty][tx] = questDef.targetGlyph;

  return {
    seed: String(seed),
    regions,
    quest: {
      kind: questDef.kind,
      title: questDef.title(epithet),
      clue: questDef.clue(REGION_NAMES[questRegion], epithet),
      doneText: questDef.done(epithet),
      region: questRegion, x: tx, y: ty, glyph: questDef.targetGlyph,
      complete: false,
    },
  };
}

function roadRowAt(region, x) {
  for (let y = 1; y < H - 1; y++) if (region.grid[y][x] === '.') return y;
  return Math.floor(H / 2);
}

function findOpen(rng, region) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.int(2, W - 3);
    const y = rng.int(2, H - 3);
    if (region.grid[y][x] === '.' || region.grid[y][x] === ',') return { x, y };
  }
  return { x: 3, y: region.westY };
}

// The changed return: once the quest is done, three regions the player
// already crossed are rewritten — flood, collapse, storm — and the
// journal records before/after so the change is legible, not rumoured.
export function changeThePass(world) {
  const notes = [];
  const flood = world.regions[2];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++)
      if (flood.grid[y][x] === '~' || flood.grid[y][x] === ',') flood.grid[y][x] = '=';
  flood.changed = 'FLOODED';
  notes.push({ region: flood.name, before: 'a ford you could wade', after: 'FLOODWATER (=) over the road — iron boots or blood' });

  const collapse = world.regions[4];
  for (let y = 1; y < H - 1; y++)
    for (let x = 12; x < 17; x++)
      if (collapse.grid[y][x] === '.') collapse.grid[y][x] = '%';
  collapse.changed = 'COLLAPSED';
  notes.push({ region: collapse.name, before: 'a stair cut clean in rock', after: 'COLLAPSED — rubble (%) chokes the stair; rope country now' });

  const storm = world.regions[5];
  storm.weather = 'storm';
  storm.changed = 'STORM';
  notes.push({ region: storm.name, before: 'bells audible, air still', after: 'STORM — every toll repriced upward unless cloaked' });
  return notes;
}

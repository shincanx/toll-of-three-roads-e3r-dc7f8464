// pricing.test.mjs — proves the encounter design: across a wide sweep of
// situations, every one of the four options is sometimes the cheapest
// (by HP-equivalent value) and none is cheapest most of the time.
// Also checks world invariants: 9 regions, quest in 7-9, clue names it,
// changed pass rewrites flood/collapse/storm.
import assert from 'node:assert';
import { priceEncounter } from '../game/js/encounters.js';
import { buildWorld, changeThePass } from '../game/js/world.js';

const kinds = ['wolf', 'toll-wraith', 'brigand', 'stone hound', 'bell keeper'];
const weathers = ['clear', 'rain', 'storm', 'snow'];
const terrains = ['road', 'pinewood', 'ford water', 'scree', 'rubble', 'floodwater'];
const gearSets = [[], ['rope'], ['lantern'], ['salt'], ['boots'], ['bell'], ['cloak'],
  ['rope', 'lantern'], ['salt', 'boots'], ['bell', 'cloak', 'rope'], ['lantern', 'salt', 'boots', 'bell']];

const wins = { strike: 0, pay: 0, gamble: 0, retreat: 0 };
let total = 0;
for (const kind of kinds)
  for (const weather of weathers)
    for (const terrain of terrains)
      for (const gear of gearSets)
        for (const power of [2, 3, 4, 5])
          for (const hp of [4, 12, 20]) {
            const priced = priceEncounter({ enemy: { kind, power, hp: 4 }, hp, maxHp: 20, weather, terrain, gear });
            assert.equal(priced.options.length, 4, 'four priced options');
            for (const o of priced.options) assert.ok(o.cost.length > 0, 'exact cost printed');
            const best = [...priced.options].sort((a, b) => a.value - b.value)[0];
            wins[best.id]++; total++;
          }

console.log('cheapest-option share over', total, 'situations:', wins);
for (const [id, n] of Object.entries(wins)) {
  assert.ok(n / total > 0.03, `${id} is sometimes cheapest (${(100 * n / total).toFixed(1)}%)`);
  assert.ok(n / total < 0.55, `${id} never dominates (${(100 * n / total).toFixed(1)}%)`);
}

// Repriced reasons must actually appear when context bites.
const stormy = priceEncounter({ enemy: { kind: 'wolf', power: 3, hp: 4 }, hp: 14, maxHp: 20, weather: 'storm', terrain: 'pinewood', gear: ['lantern', 'salt'] });
assert.ok(stormy.options.every((o) => o.reasons.length > 0), 'every option shows repricing reasons in a rich context');
assert.match(stormy.intent, /LUNGE/, 'intent telegraphed');

// World invariants over many seeds.
for (let s = 0; s < 60; s++) {
  const world = buildWorld('seed-' + s);
  assert.equal(world.regions.length, 9);
  assert.ok(world.quest.region >= 6 && world.quest.region <= 8, 'quest deep in regions 7-9');
  assert.ok(world.quest.clue.includes(world.regions[world.quest.region].name), 'clue truly names quest region');
  const gearCount = world.regions.reduce((n, r) => n + r.items.length, 0);
  assert.equal(gearCount, 6, 'six gear pieces placed');
  const notes = changeThePass(world);
  assert.equal(notes.length, 3);
  assert.equal(world.regions[2].changed, 'FLOODED');
  assert.equal(world.regions[4].changed, 'COLLAPSED');
  assert.equal(world.regions[5].changed, 'STORM');
}
console.log('PASS pricing/world');

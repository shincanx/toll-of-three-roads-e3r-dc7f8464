// main.js — game state and keyboard turns. One @, nine regions, one
// quest; death ends the run, finishing the quest changes the pass home.

import { buildWorld, changeThePass, GEAR, TERRAIN, W, H } from './world.js';
import { priceEncounter, resolveOption } from './encounters.js';
import { makeRng } from './rng.js';
import * as ui from './ui.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'toll-97';
const shot = params.get('shot');

const state = {
  world: buildWorld(seed),
  region: 0, x: 1, y: 7, hp: 20, maxHp: 20, turn: 0,
  gear: new Set(), journal: [], over: false,
  outcomeTitle: '', outcomeText: '', showMap: false,
  encounter: null, // { enemy, priced }
};
state.y = state.world.regions[0].westY;
const dice = makeRng(seed + ':dice');
state.journal.push(`Seed ${seed}. ${state.world.quest.title}. The clue is true; trust it over rumour.`);

const $ = (id) => document.getElementById(id);

function terrainHere() {
  const g = state.world.regions[state.region].grid[state.y][state.x];
  return TERRAIN[g]?.name ?? 'road';
}

function openEncounter(enemy) {
  const region = state.world.regions[state.region];
  state.encounter = {
    enemy,
    priced: priceEncounter({
      enemy, hp: state.hp, maxHp: state.maxHp,
      weather: region.weather, terrain: terrainHere(), gear: state.gear,
    }),
  };
}

function die(cause) {
  state.over = true;
  state.outcomeTitle = '☠ THE MOUNTAIN KEEPS THE TOLL';
  state.outcomeText = `${cause} Your run ends in ${state.world.regions[state.region].name} (region ${state.region + 1}/9). Death is final; the seed remembers.`;
}

function win() {
  state.over = true;
  state.outcomeTitle = '★ HOME — TOLL PAID IN FULL';
  state.outcomeText = `Quest complete and the changed pass crossed: flood, collapse and storm, all behind you. ${state.world.quest.title} — done, and you lived to tell it at the Tollgate.`;
}

function completeQuest() {
  const q = state.world.quest;
  q.complete = true;
  const region = state.world.regions[state.region];
  region.grid[q.y][q.x] = '.';
  state.journal.push(q.doneText);
  for (const note of changeThePass(state.world)) {
    state.journal.push(`CHANGED PASS — ${note.region}: before, ${note.before}; after, ${note.after}.`);
  }
}

function step(dx, dy) {
  if (state.over || state.encounter) return;
  const region = state.world.regions[state.region];
  const nx = state.x + dx, ny = state.y + dy;
  if (ny < 0 || ny >= H) return;
  if (nx < 0) { // west gate
    if (state.region === 0) {
      if (state.world.quest.complete) return win();
      state.journal.push('The Tollgate keeper shakes her head: quest first, home after.');
      return render();
    }
    state.region--; state.x = W - 2;
    state.y = state.world.regions[state.region].eastY;
    state.turn++;
    state.journal.push(`West into ${state.world.regions[state.region].name} (region ${state.region + 1}/9)${state.world.regions[state.region].changed ? ' — CHANGED: ' + state.world.regions[state.region].changed : ''}.`);
    return render();
  }
  if (nx >= W) { // east gate
    if (state.region === 8) { state.journal.push('The Mountain Heart has no east. Only back, or down.'); return render(); }
    state.region++; state.x = 1;
    state.y = state.world.regions[state.region].westY;
    state.turn++;
    state.journal.push(`East into ${state.world.regions[state.region].name} (region ${state.region + 1}/9), weather ${state.world.regions[state.region].weather}.`);
    return render();
  }
  const cell = region.grid[ny][nx];
  if (cell === '#') return;
  const enemy = region.enemies.find((e) => e.alive && !e.paid && e.x === nx && e.y === ny);
  state.x = nx; state.y = ny; state.turn++;
  if (enemy) { openEncounter(enemy); return render(); }
  const item = region.items.find((i) => !i.taken && i.x === nx && i.y === ny);
  if (item) {
    item.taken = true;
    state.gear.add(item.key);
    region.grid[ny][nx] = '.';
    state.journal.push(`Picked up ${GEAR[item.key].name} — ${GEAR[item.key].use}.`);
  }
  const q = state.world.quest;
  if (!q.complete && state.region === q.region && nx === q.x && ny === q.y) {
    if (q.kind !== 'relic' && !state.gear.has('salt')) {
      state.hp -= 4;
      state.journal.push('Bare hands on it: -4 HP. The clue said salt. It always said salt.');
      if (state.hp <= 0) return die('The quest itself collected.');
    }
    completeQuest();
  }
  if (cell === '=' && !state.gear.has('boots')) {
    state.hp -= 1;
    state.journal.push('Floodwater drags at you: -1 HP (iron boots would end this).');
    if (state.hp <= 0) return die('The flood took the toll.');
  }
  render();
}

function choose(n) {
  if (!state.encounter) return;
  const { enemy, priced } = state.encounter;
  const id = priced.options[n]?.id;
  if (!id) return;
  const text = resolveOption(state, enemy, priced, id, dice.next);
  state.journal.push(text);
  state.turn++;
  if (state.hp <= 0) { state.encounter = null; die('The toll was more than you had.'); return render(); }
  if (enemy.alive && !enemy.paid && id !== 'retreat') openEncounter(enemy); // reprice after a wound
  else state.encounter = null;
  render();
}

function render() {
  $('map').style.display = state.showMap ? 'none' : '';
  $('map').innerHTML = state.showMap ? '' : ui.renderMap(state);
  $('side').innerHTML = ui.renderPanel(state);
  $('below').innerHTML = state.over
    ? ui.renderOutcome(state)
    : state.showMap
      ? ui.renderOverview(state)
      : state.encounter
        ? ui.renderEncounter(state.encounter.priced)
        : ui.renderJournal(state);
  $('credits').textContent = ui.CREDITS;
}

// Deterministic demo states for screenshots, rendered by the real game.
function demo(kind) {
  if (kind === 'map') { state.showMap = true; state.gear = new Set(['rope', 'lantern']); }
  if (kind === 'cover') {
    state.region = 3; // Lantern Hollow
    const region = state.world.regions[3];
    region.weather = 'storm';
    state.gear = new Set(['rope', 'lantern', 'salt']);
    state.hp = 14; state.turn = 41;
    const enemy = region.enemies[0];
    enemy.kind = 'wolf'; enemy.glyph = 'W'; enemy.power = 3; enemy.hp = 4;
    state.x = Math.max(1, enemy.x - 1); state.y = enemy.y;
    region.grid[state.y][state.x] = 'T';
    state.journal.push('Pinewood, storm rising. Something with teeth owns the road.');
    openEncounter(enemy);
  }
  if (kind === 'return') {
    state.gear = new Set(['rope', 'boots', 'salt']);
    state.hp = 11; state.turn = 96;
    completeQuest();
    state.region = 2; // Stone Ford, now flooded
    const region = state.world.regions[2];
    state.x = 14; state.y = region.westY;
    state.journal.push('RETURN: Stone Ford is not the ford you crossed. Floodwater (=) over the road.');
  }
  if (kind === 'end') {
    state.gear = new Set(['rope', 'lantern']);
    state.hp = 6; state.turn = 128;
    state.world.quest.complete = true;
    win();
  }
}

addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'r') { location.search = `?seed=toll-${Math.floor(Math.random() * 100000)}`; return; }
  if (k === 'm') { state.showMap = !state.showMap; return render(); }
  if (state.encounter && ['1', '2', '3', '4'].includes(k)) return choose(Number(k) - 1);
  const moves = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (moves[k]) { ev.preventDefault(); step(...moves[k]); }
});

if (shot) demo(shot);
render();

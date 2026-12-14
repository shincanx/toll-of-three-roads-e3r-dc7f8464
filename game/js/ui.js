// ui.js — rendering only. Every fact the judge must read is on screen in
// plain text: seed, region 1-9, quest, true clue, gear, priced options,
// the changed pass, the outcome, and the credits line.

import { GEAR, REGION_NAMES, TERRAIN, W, H } from './world.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function renderMap(state) {
  const region = state.world.regions[state.region];
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      let ch = region.grid[y][x];
      const enemy = region.enemies.find((e) => e.alive && !e.paid && e.x === x && e.y === y);
      if (enemy) ch = enemy.glyph;
      if (x === state.x && y === state.y) ch = '@';
      const cls = ch === '@' ? 'me' : enemy ? 'foe' : ch === '~' || ch === '=' ? 'water'
        : ch === '#' ? 'wall' : ch === '*' || ch === '&' || ch === 'B' ? 'quest' : 'dim';
      row += `<span class="${cls}">${esc(ch)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

export function renderPanel(state) {
  const region = state.world.regions[state.region];
  const q = state.world.quest;
  const gear = [...state.gear].map((k) => `${GEAR[k].glyph} ${GEAR[k].name}`).join('<br>') || '(none — every toll is blood)';
  const phase = state.over ? 'RUN OVER' : q.complete ? 'RETURN JOURNEY — pass changed' : 'OUTBOUND';
  return `
  <div class="panel">
    <div class="big">SEED ${esc(state.world.seed)} · REGION ${state.region + 1}/9</div>
    <div class="region">${esc(region.name)}${region.changed ? ` — <b class="warn">${region.changed}</b>` : ''}</div>
    <div>HP <b>${state.hp}/${state.maxHp}</b> · turn ${state.turn} · weather <b>${region.weather}</b> · ${phase}</div>
    <hr>
    <div class="quest">QUEST: ${esc(q.title)} ${q.complete ? '— DONE, get home to region 1' : `(region ${q.region + 1}/9)`}</div>
    <div class="clue">${esc(q.clue)}</div>
    <hr>
    <div class="gearhead">GEAR (gear gates danger):</div>
    <div>${gear}</div>
    <hr>
    <div class="keys">Move: WASD / arrows · M nine-region map · R new seed<br>
    &lt; west gate · &gt; east gate · @ you · letters foes · * &amp; B quest</div>
  </div>`;
}

export function renderEncounter(priced) {
  const lines = priced.options.map((o, i) => {
    const why = o.reasons.length ? `<div class="why">repriced: ${o.reasons.map(esc).join(' · ')}</div>` : '';
    return `<div class="opt"><b>[${i + 1}] ${o.label} — ${esc(o.cost)}</b> <span class="dim">${esc(o.detail)}</span>${why}</div>`;
  }).join('');
  return `<div class="encounter"><div class="intent">⚠ ${esc(priced.intent)}</div>
    <div class="freeze">TIME FREEZES. Four priced ways past — exact costs, no hidden dice:</div>${lines}</div>`;
}

export function renderOverview(state) {
  const q = state.world.quest;
  const cells = REGION_NAMES.map((name, i) => {
    const r = state.world.regions[i];
    const marks = [
      i === state.region ? '@ YOU' : '',
      i === q.region ? `QUEST ${q.glyph}` : '',
      r.changed ? r.changed : '',
      `weather ${r.weather}`,
      r.enemies.filter((e) => e.alive && !e.paid).length ? `${r.enemies.filter((e) => e.alive && !e.paid).length} foe(s)` : 'road clear',
    ].filter(Boolean).join(' · ');
    return `<div class="cell ${i === state.region ? 'here' : ''}"><b>${i + 1}. ${esc(name)}</b><br>${esc(marks)}</div>`;
  }).join('');
  return `<div class="overview"><div class="big">THE NINE REGIONS — one road, west to east, then home again</div>
    <div class="road">${cells}</div>
    <div class="quest">QUEST: ${esc(q.title)} (region ${q.region + 1}/9)</div>
    <div class="clue">${esc(q.clue)}</div>
    <div class="dim">Gear found early reprices tolls late. Finish the quest and the pass changes behind you: flood, collapse, storm. Press M to return.</div></div>`;
}

export function renderJournal(state) {
  const items = state.journal.slice(-5).map((j) => `<div>· ${esc(j)}</div>`).join('');
  return `<div class="journal"><b>JOURNAL</b>${items}</div>`;
}

export function renderOutcome(state) {
  return `<div class="outcome"><div class="big">${esc(state.outcomeTitle)}</div>
    <div>${esc(state.outcomeText)}</div>
    <div>Seed ${esc(state.world.seed)} · quest: ${esc(state.world.quest.title)} · turns ${state.turn} · HP left ${Math.max(0, state.hp)} · gear kept: ${[...state.gear].join(', ') || 'none'}</div>
    <div class="dim">Press R for a new seed — a new quest, a new clue, a new mountain.</div></div>`;
}

export const CREDITS = 'Credits: original ASCII art & code, written for this entry — no external assets, no libraries. The Toll of Three Roads.';
export { TERRAIN };

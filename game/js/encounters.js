// encounters.js — the heart of the game. An ordinary encounter freezes
// time and prices FOUR ways past, in the open, before you commit:
//   1 STRIKE        pay HP, wound or kill it, road opens
//   2 PAY WITH GEAR lose one named piece, walk past untouched
//   3 GAMBLE        stated odds: free, or pay more than striking cost
//   4 RETREAT       pay HP and ground, it keeps the road
// Every price is repriced by HP, weather, gear and terrain, and every
// repricing reason is printed on the option itself. No option dominates:
// which is cheapest rotates with the situation (see tests/pricing.test.mjs).

export const INTENTS = {
  wolf:         { verb: 'LUNGE',        note: 'telegraphed: +1 toll if you retreat through pinewood' },
  'toll-wraith':{ verb: 'COLLECT',      note: 'telegraphed: it wants gear, not blood — paying is cheap' },
  brigand:      { verb: 'SHAKE DOWN',   note: 'telegraphed: greedy, easily gambled past' },
  'stone hound':{ verb: 'MAUL',         note: 'telegraphed: hide like slate — striking is dear' },
  'bell keeper':{ verb: 'TOLL THE BELL',note: 'telegraphed: hates a rival bell; gamble rings true' },
};

const GEAR_VALUE = 4; // HP-equivalent: gear is scarce (six pieces a run) and reprices future tolls
const KEY_GEAR = { salt: 6 }; // salt is quest-critical: paying with it hurts

export function priceEncounter(ctx) {
  // ctx: { enemy:{kind,power,hp}, hp, maxHp, weather, terrain, gear:Set|array }
  const gear = new Set(ctx.gear);
  const p = ctx.enemy.power;
  const reasons = {
    strike: [`base ${1 + p} vs power ${p}`],
    pay: [],
    gamble: ['base 45% nerve'],
    retreat: ['base 1 HP + ground'],
  };

  // --- STRIKE: base is enemy power; darkness, storm and slate hide raise
  // it; a lantern or grave salt (against beasts/wraiths) lower it.
  let strike = 1 + p;
  if (ctx.enemy.kind === 'stone hound') { strike += 2; reasons.strike.push('+2 slate hide'); }
  if (ctx.terrain === 'pinewood' || ctx.terrain === 'rubble') {
    if (gear.has('lantern')) { strike -= 2; reasons.strike.push('-2 storm lantern in the dark'); }
    else { strike += 1; reasons.strike.push('+1 fighting half-blind'); }
  }
  if (ctx.weather === 'storm' && !gear.has('cloak')) { strike += 1; reasons.strike.push('+1 storm in your eyes'); }
  if (gear.has('cloak') && ctx.weather === 'storm') reasons.strike.push('grey cloak: storm cannot price you');
  if (gear.has('salt') && (ctx.enemy.kind === 'wolf' || ctx.enemy.kind === 'toll-wraith')) {
    strike -= 2; reasons.strike.push('-2 grave salt on the blade');
  }
  if (ctx.hp <= 5) { strike -= 1; reasons.strike.push('-1 nothing left to lose'); }
  strike = Math.max(1, strike);

  // --- PAY WITH GEAR: cheapest piece you carry; wraiths discount, and
  // salt is always accepted at full value (but losing it may cost the quest).
  const carried = [...gear].sort((a, b) => (KEY_GEAR[a] ?? GEAR_VALUE) - (KEY_GEAR[b] ?? GEAR_VALUE));
  let payGear = carried[0] ?? null;
  let payValue = payGear ? (KEY_GEAR[payGear] ?? GEAR_VALUE) : 5;
  if (ctx.enemy.kind === 'toll-wraith' && payGear) { payValue = Math.max(1, payValue - 2); reasons.pay.push('wraith wants gear, not blood: toll discounted'); }
  if (payGear) reasons.pay.push(`cheapest piece you carry: ${payGear} (worth ~${payValue} HP of future tolls)`);
  if (!payGear) reasons.pay.push('no gear carried: it takes 5 HP instead');
  if (payGear === 'salt') reasons.pay.push('WARNING: salt is quest-critical');

  // --- GAMBLE: odds stated exactly; bell and rope help, storm and
  // floodwater hurt. Losing costs more than striking would have.
  let odds = 45 + (ctx.enemy.kind === 'brigand' ? 15 : 0) + (ctx.enemy.kind === 'bell keeper' ? 5 : 0);
  if (gear.has('bell')) { odds += 15; reasons.gamble.push('+15% hand bell rings true'); }
  if (gear.has('rope') && (ctx.terrain === 'scree' || ctx.terrain === 'rubble')) { odds += 10; reasons.gamble.push('+10% rope line past it'); }
  if (ctx.weather === 'storm' && !gear.has('cloak')) { odds -= 15; reasons.gamble.push('-15% storm'); }
  if ((ctx.terrain === 'floodwater' || ctx.terrain === 'ford water') && !gear.has('boots')) { odds -= 10; reasons.gamble.push('-10% footing in water'); }
  if (gear.has('boots') && ctx.terrain.includes('water')) reasons.gamble.push('iron boots: water cannot price you');
  odds = Math.max(15, Math.min(90, odds));
  const gambleLose = strike + 3;

  // --- RETREAT: cheap in open country, dear in water, mud and storm;
  // rope makes broken ground an exit instead of a trap.
  let retreat = 1;
  if (ctx.terrain === 'floodwater' || ctx.terrain === 'ford water') {
    if (gear.has('boots')) reasons.retreat.push('iron boots: flood cannot price you');
    else { retreat += 3; reasons.retreat.push('+3 wading away under its eyes'); }
  }
  if (ctx.terrain === 'pinewood' && ctx.enemy.kind === 'wolf') { retreat += 1; reasons.retreat.push('+1 wolf knows the pines'); }
  if ((ctx.terrain === 'scree' || ctx.terrain === 'rubble')) {
    if (gear.has('rope')) { retreat = Math.max(0, retreat - 1); reasons.retreat.push('-1 rope descent'); }
    else { retreat += 2; reasons.retreat.push('+2 scrambling on loose stone'); }
  }
  if (ctx.weather === 'storm' && !gear.has('cloak')) { retreat += 1; reasons.retreat.push('+1 storm at your back'); }
  if (ctx.hp <= 5) { retreat += 1; reasons.retreat.push('+1 wounded and slow'); }

  const intent = INTENTS[ctx.enemy.kind] ?? { verb: 'BLOCK THE ROAD', note: '' };
  return {
    intent: `${ctx.enemy.kind.toUpperCase()} intends to ${intent.verb} for ${p + 2} — ${intent.note}`,
    options: [
      { id: 'strike', label: 'STRIKE', cost: `${strike} HP`, hp: strike, value: strike,
        detail: `wound it (${ctx.enemy.hp} HP); kill opens the road`, reasons: reasons.strike },
      { id: 'pay', label: 'PAY WITH GEAR', cost: payGear ? `lose ${payGear}` : '5 HP', gear: payGear, hp: payGear ? 0 : 5, value: payValue,
        detail: 'walk past untouched, forever', reasons: reasons.pay },
      { id: 'gamble', label: 'GAMBLE', cost: `${odds}% free / ${100 - odds}% lose ${gambleLose} HP`, odds, hp: 0, loseHp: gambleLose,
        value: ((100 - odds) / 100) * gambleLose, detail: 'slip past on nerve and footing', reasons: reasons.gamble },
      { id: 'retreat', label: 'RETREAT', cost: `${retreat} HP + ground`, hp: retreat, value: retreat + 2,
        detail: 'give up the road; it stays, you rethink', reasons: reasons.retreat },
    ],
  };
}

// Apply a chosen option. rngNext: () => [0,1). Returns outcome text and
// mutates the plain state object the caller owns.
export function resolveOption(state, enemy, priced, choiceId, rngNext) {
  const opt = priced.options.find((o) => o.id === choiceId);
  if (!opt) return 'No such toll.';
  if (choiceId === 'strike') {
    state.hp -= opt.hp;
    enemy.hp -= 2;
    if (enemy.hp <= 0) { enemy.alive = false; return `You strike through its guard for ${opt.hp} HP. It falls. The road is yours.`; }
    return `You trade blows for ${opt.hp} HP. It reels (${enemy.hp} HP left) — strike again, or reprice.`;
  }
  if (choiceId === 'pay') {
    if (opt.gear) state.gear.delete(opt.gear); else state.hp -= opt.hp;
    enemy.paid = true;
    return opt.gear
      ? `It takes your ${opt.gear} with terrible courtesy. The road opens.`
      : `No gear to give: it takes ${opt.hp} HP of toll instead. The road opens.`;
  }
  if (choiceId === 'gamble') {
    if (rngNext() * 100 < opt.odds) { enemy.paid = true; return `Nerve holds (${opt.odds}%). You are past it, untouched, grinning.`; }
    state.hp -= opt.loseHp;
    return `The gamble fails (${100 - opt.odds}%). It mauls you for ${opt.loseHp} HP and keeps the road.`;
  }
  state.hp -= opt.hp;
  state.x = Math.max(1, state.x - 3);
  return `You retreat, paying ${opt.hp} HP and the ground. It watches you go.`;
}

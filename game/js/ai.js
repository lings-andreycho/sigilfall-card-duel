// The Warden's mind: readable, counterable choices. He values board presence,
// removes your biggest threat when he can, trades up, and goes for lethal.
// `smart` (from difficulty) is how often he takes his best line instead of a
// merely decent one — Apprentice blunders, the Archon does not.

import { attack, canPlay, creatureAtk, legalAttackTargets, playCard, DIFFICULTY } from './engine.js';

function creatureValue(c) {
  let v = creatureAtk(c) * 1.15 + c.curHp;
  if (c.keywords.includes('guard')) v += 1.2;
  if (c.keywords.includes('drain')) v += 1;
  if (c.keywords.includes('pierce')) v += 0.8;
  if (c.keywords.includes('swift')) v += 0.6;
  return v;
}

function cardValue(state, card) {
  const foe = state.player;
  if (card.kind === 'creature') {
    let v = card.atk * 1.15 + card.hp + card.keywords.length * 0.9;
    if (card.onPlay) v += 1.4;
    // Resonance: prefer continuing the suit he is already chaining.
    if (state.warden.resonanceSuit === card.suit) v += 1.6;
    return v - card.cost * 0.55;
  }
  switch (card.effect) {
    case 'damage': {
      const best = Math.max(0, ...foe.board.map(creatureValue));
      const kills = foe.board.some((c) => c.curHp <= card.amount);
      const lethal = foe.hp <= card.amount;
      return (lethal ? 99 : 0) + (kills ? best * 0.8 : 1.2) + card.amount * 0.4 - card.cost * 0.5;
    }
    case 'volley': return foe.board.length * 2.4 - card.cost * 0.4;
    case 'buffBoard': return state.warden.board.length * 2.2 - card.cost * 0.4;
    case 'rally': return state.warden.board.filter((c) => !c.canAttack).length * 2 - 0.5;
    case 'healDraw': return (state.warden.hp < 16 ? 3.4 : 1.4);
    case 'stunDamage': return 2.2;
    default: return 1;
  }
}

function bestSpellTarget(state, card) {
  const foe = state.player;
  if (foe.hp <= (card.amount ?? 0) && card.effect === 'damage') return { hero: foe };
  const killable = foe.board.filter((c) => c.curHp <= (card.amount ?? 0));
  if (killable.length) {
    const target = killable.sort((a, b) => creatureValue(b) - creatureValue(a))[0];
    return { creature: target, owner: foe };
  }
  if (card.effect === 'stunDamage' && foe.board.length) {
    const target = [...foe.board].sort((a, b) => creatureAtk(b) - creatureAtk(a))[0];
    return { creature: target, owner: foe };
  }
  if (card.effect === 'damage' && foe.board.length) {
    const target = [...foe.board].sort((a, b) => creatureValue(b) - creatureValue(a))[0];
    // Only chip a big creature; otherwise hold the burn for the hero later.
    if (creatureValue(target) >= 6) return { creature: target, owner: foe };
    return { hero: foe };
  }
  return { hero: foe };
}

function chooseAttack(state, attacker, smart) {
  const targets = legalAttackTargets(state, state.warden);
  const heroTarget = targets.find((t) => t.hero);
  const power = creatureAtk(attacker);
  // Lethal first, always.
  const totalFace = state.warden.board.filter((c) => c.canAttack)
    .reduce((sum, c) => sum + creatureAtk(c), 0);
  if (heroTarget && totalFace >= state.player.hp) return heroTarget;

  let best = null;
  let bestScore = -Infinity;
  for (const t of targets) {
    let score;
    if (t.hero) {
      score = power * 1.05; // face damage pressures the race
      if (state.player.board.length === 0) score += 1;
    } else {
      const d = t.creature;
      const kills = power >= d.curHp;
      const survives = attacker.curHp > creatureAtk(d);
      score = kills ? creatureValue(d) : power * 0.55;
      if (kills && survives) score += 2.2;          // clean trade up
      if (kills && !survives) score += creatureValue(d) - creatureValue(attacker);
      if (!kills && !survives) score -= 3;           // throwing the creature away
      if (d.keywords.includes('guard')) score += 0.8;
    }
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (state.rng() > smart && targets.length > 1) {
    // A blunder: pick a random legal target instead of the best line.
    return targets[Math.floor(state.rng() * targets.length)];
  }
  return best;
}

// Plays the Warden's whole turn as a list of steps the UI animates one by one.
export function planWardenTurn(state) {
  const smart = (DIFFICULTY[state.difficulty] ?? DIFFICULTY.warden).smart;
  const steps = [];
  // 1) Play cards while he can afford something worthwhile.
  for (let guard = 0; guard < 12; guard++) {
    const playable = state.warden.hand.filter((c) => canPlay(state, state.warden, c));
    if (!playable.length) break;
    const ranked = playable
      .map((c) => ({ c, v: cardValue(state, c) + (state.rng() > smart ? state.rng() * 2.5 : 0) }))
      .sort((a, b) => b.v - a.v);
    const pick = ranked[0];
    if (pick.v < 0.4 && state.warden.energy < 4) break;
    const target = pick.c.kind === 'spell' && pick.c.targeted ? bestSpellTarget(state, pick.c) : null;
    const before = state.warden.hand.length;
    const res = playCard(state, state.warden, pick.c.uid, target);
    if (!res.ok) break;
    steps.push({ kind: 'play', name: pick.c.name });
    if (state.winner) return steps;
    if (state.warden.hand.length === before) break;
  }
  // 2) Attack with everything ready, biggest first.
  const attackers = [...state.warden.board]
    .filter((c) => c.canAttack)
    .sort((a, b) => creatureAtk(b) - creatureAtk(a));
  for (const attacker of attackers) {
    if (state.winner) break;
    if (!state.warden.board.includes(attacker) || !attacker.canAttack) continue;
    const target = chooseAttack(state, attacker, smart);
    if (!target) continue;
    const res = attack(state, state.warden, attacker.uid, target);
    if (res.ok) steps.push({ kind: 'attack', name: attacker.name });
  }
  return steps;
}

// Sigilfall rules engine: pure state transitions, no DOM. The renderer and the
// Warden AI both speak to the game only through these functions, so a headless
// test can play whole duels without a browser.

import { buildDeck, mulberry32 } from './cards.js';

export const BOARD_MAX = 4;
export const HAND_MAX = 7;
export const ENERGY_MAX = 8;

export const DIFFICULTY = {
  apprentice: { label: 'Apprentice', wardenHp: 24, wardenHand: 4, smart: 0.35 },
  warden:     { label: 'Warden',     wardenHp: 30, wardenHand: 5, smart: 0.8 },
  archon:     { label: 'Archon',     wardenHp: 36, wardenHand: 5, smart: 1 },
};

function makeSide(flavour, hp, rng) {
  return {
    flavour,
    hp, maxHp: hp,
    energy: 0, energyMax: 0,
    deck: buildDeck(flavour, rng),
    hand: [], board: [],
    fatigue: 0,
    resonanceSuit: null, resonanceCount: 0,
  };
}

export function newGame({ seed = 1, difficulty = 'warden' } = {}) {
  const rng = mulberry32(seed);
  const diff = DIFFICULTY[difficulty] ?? DIFFICULTY.warden;
  const state = {
    seed, difficulty, rng,
    turn: 0, active: 'player', phase: 'title', winner: null,
    player: makeSide('player', 30, rng),
    warden: makeSide('warden', diff.wardenHp, rng),
    log: [], stats: { cardsPlayed: 0, damageDealt: 0, bestResonance: 0, turnsTaken: 0 },
    events: [],
  };
  for (let i = 0; i < 5; i++) drawCard(state, state.player, { silent: true });
  for (let i = 0; i < diff.wardenHand; i++) drawCard(state, state.warden, { silent: true });
  return state;
}

export function opponentOf(state, side) {
  return side === state.player ? state.warden : state.player;
}

export function logLine(state, text, tone = '') {
  state.log.push({ text, tone });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

function emit(state, event) { state.events.push(event); }
export function drainEvents(state) { const e = state.events; state.events = []; return e; }

export function drawCard(state, side, { silent = false } = {}) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(state, side, side.fatigue, 'fatigue');
    if (!silent) logLine(state, `${sideName(side)} has no cards left — fatigue bites for ${side.fatigue}.`, 'bad');
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length >= HAND_MAX) {
    if (!silent) logLine(state, `${sideName(side)}'s hand is full; ${card.name} burns away.`, 'bad');
    return null;
  }
  side.hand.push(card);
  return card;
}

export function sideName(side) { return side.flavour === 'player' ? 'You' : 'The Warden'; }
export function sideKey(state, side) { return side === state.player ? 'player' : 'warden'; }

export function beginTurn(state, side) {
  state.active = sideKey(state, side);
  state.turn += side === state.player ? 1 : 0;
  if (side === state.player) state.stats.turnsTaken += 1;
  side.energyMax = Math.min(ENERGY_MAX, side.energyMax + 1);
  side.energy = side.energyMax;
  side.resonanceSuit = null;
  side.resonanceCount = 0;
  for (const c of side.board) {
    c.canAttack = !c.stunned;
    c.stunned = false;
    c.tempAtk = 0;
  }
  drawCard(state, side);
  emit(state, { type: 'turn', side: sideKey(state, side) });
}

export function canPlay(state, side, card) {
  if (state.phase !== 'play' || state.winner) return false;
  if (card.cost > side.energy) return false;
  if (card.kind === 'creature' && side.board.length >= BOARD_MAX) return false;
  return true;
}

// Resonance: chaining one suit in a turn empowers each card after the first.
function resonanceBonus(state, side, card) {
  if (side.resonanceSuit === card.suit) side.resonanceCount += 1;
  else { side.resonanceSuit = card.suit; side.resonanceCount = 1; }
  if (side === state.player) {
    state.stats.bestResonance = Math.max(state.stats.bestResonance, side.resonanceCount);
  }
  return Math.max(0, side.resonanceCount - 1);
}

// target: { hero: side } | { creature: instance, owner: side } | null
export function playCard(state, side, cardUid, target = null) {
  const idx = side.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return { ok: false, why: 'not-in-hand' };
  const card = side.hand[idx];
  if (!canPlay(state, side, card)) return { ok: false, why: 'cannot-play' };
  if (card.kind === 'spell' && card.targeted && !target) return { ok: false, why: 'needs-target' };

  side.hand.splice(idx, 1);
  side.energy -= card.cost;
  const bonus = resonanceBonus(state, side, card);
  if (side === state.player) state.stats.cardsPlayed += 1;
  const foe = opponentOf(state, side);
  logLine(state, `${sideName(side)} play${side === state.player ? '' : 's'} ${card.name}${bonus ? ` (Resonance +${bonus})` : ''}.`,
    side === state.player ? 'good' : '');

  if (card.kind === 'creature') {
    const creature = {
      ...card, curHp: card.hp + bonus, atkNow: card.atk + bonus, tempAtk: 0,
      canAttack: card.keywords.includes('swift'), stunned: false, justPlayed: true,
      owner: sideKey(state, side),
    };
    side.board.push(creature);
    emit(state, { type: 'summon', side: sideKey(state, side), uid: creature.uid, bonus });
    if (card.onPlay === 'draw') drawCard(state, side);
    if (card.onPlay === 'energy') side.energy = Math.min(ENERGY_MAX + 2, side.energy + 1);
  } else {
    castSpell(state, side, foe, card, bonus, target);
    emit(state, { type: 'spell', side: sideKey(state, side), suit: card.suit });
  }
  checkWinner(state);
  return { ok: true, bonus };
}

function castSpell(state, side, foe, card, bonus, target) {
  const amount = (card.amount ?? 0) + bonus;
  switch (card.effect) {
    case 'damage':
      dealDamage(state, side, target, amount);
      break;
    case 'stunDamage':
      if (target?.creature) {
        dealDamage(state, side, target, amount);
        if (target.creature.curHp > 0) target.creature.stunned = true;
      } else if (target) dealDamage(state, side, target, amount);
      break;
    case 'healDraw':
      healHero(state, side, amount);
      drawCard(state, side);
      break;
    case 'buffBoard':
      for (const c of side.board) { c.atkNow += amount; c.curHp += amount; }
      emit(state, { type: 'buff', side: sideKey(state, side) });
      break;
    case 'volley':
      for (const c of [...foe.board]) dealDamage(state, side, { creature: c, owner: foe }, amount);
      break;
    case 'rally':
      for (const c of side.board) { c.tempAtk += amount; if (!c.stunned) c.canAttack = true; }
      emit(state, { type: 'buff', side: sideKey(state, side) });
      break;
    default:
      break;
  }
}

export function creatureAtk(c) { return c.atkNow + (c.tempAtk ?? 0); }

// Damage from `source` side onto a target; handles drain bookkeeping upstream.
export function dealDamage(state, source, target, amount) {
  if (!target || amount <= 0) return 0;
  if (target.hero) {
    damageHero(state, target.hero, amount, 'spell');
    if (source === state.player && target.hero === state.warden) state.stats.damageDealt += amount;
    return amount;
  }
  const c = target.creature;
  c.curHp -= amount;
  emit(state, { type: 'hit', uid: c.uid, amount, owner: target.owner.flavour });
  if (c.curHp <= 0) killCreature(state, target.owner, c);
  return amount;
}

function killCreature(state, owner, creature) {
  const i = owner.board.indexOf(creature);
  if (i !== -1) owner.board.splice(i, 1);
  logLine(state, `${creature.name} falls.`, owner.flavour === 'player' ? 'bad' : 'good');
  emit(state, { type: 'death', uid: creature.uid, owner: owner.flavour });
}

export function damageHero(state, side, amount, cause = 'attack') {
  side.hp -= amount;
  emit(state, { type: 'heroHit', side: sideKey(state, side), amount, cause });
}

export function healHero(state, side, amount) {
  const healed = Math.min(amount, side.maxHp - side.hp);
  side.hp += healed;
  if (healed > 0) emit(state, { type: 'heal', side: sideKey(state, side), amount: healed });
  return healed;
}

export function legalAttackTargets(state, attackerSide) {
  const foe = opponentOf(state, attackerSide);
  const guards = foe.board.filter((c) => c.keywords.includes('guard'));
  if (guards.length) return guards.map((c) => ({ creature: c, owner: foe }));
  return [...foe.board.map((c) => ({ creature: c, owner: foe })), { hero: foe }];
}

export function attack(state, side, attackerUid, target) {
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.canAttack || state.winner) return { ok: false, why: 'cannot-attack' };
  const legal = legalAttackTargets(state, side);
  const isLegal = legal.some((t) =>
    (t.hero && target.hero === t.hero) || (t.creature && target.creature === t.creature));
  if (!isLegal) return { ok: false, why: 'guard-blocks' };

  attacker.canAttack = false;
  const power = creatureAtk(attacker);
  let dealt = 0;
  if (target.hero) {
    damageHero(state, target.hero, power);
    dealt = power;
    logLine(state, `${attacker.name} strikes ${sideName(target.hero) === 'You' ? 'you' : 'the Warden'} for ${power}.`,
      side === state.player ? 'good' : 'bad');
    if (side === state.player) state.stats.damageDealt += power;
  } else {
    const defender = target.creature;
    const excess = Math.max(0, power - defender.curHp);
    dealt = Math.min(power, defender.curHp);
    logLine(state, `${attacker.name} attacks ${defender.name} (${power} vs ${creatureAtk(defender)}).`);
    defender.curHp -= power;
    attacker.curHp -= creatureAtk(defender);
    emit(state, { type: 'clash', a: attacker.uid, b: defender.uid, amount: power });
    if (defender.curHp <= 0) killCreature(state, target.owner, defender);
    if (attacker.curHp <= 0) killCreature(state, side, attacker);
    if (excess > 0 && attacker.keywords.includes('pierce')) {
      damageHero(state, target.owner, excess, 'pierce');
      dealt += excess;
      logLine(state, `Pierce: ${excess} spills through to ${sideName(target.owner) === 'You' ? 'you' : 'the Warden'}.`,
        side === state.player ? 'good' : 'bad');
      if (side === state.player) state.stats.damageDealt += excess;
    }
  }
  if (attacker.keywords.includes('drain') && dealt > 0 && attacker.curHp > 0) {
    healHero(state, side, dealt);
  }
  checkWinner(state);
  return { ok: true, dealt };
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.warden.hp <= 0 && state.player.hp <= 0) state.winner = 'draw';
  else if (state.warden.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'warden';
  if (state.winner) {
    state.phase = 'over';
    emit(state, { type: 'gameOver', winner: state.winner });
  }
  return state.winner;
}

export function startDuel(state) {
  state.phase = 'play';
  logLine(state, 'The duel begins. Chain one suit to build Resonance.', 'good');
  beginTurn(state, state.player);
  // Opening turn: the Tidecaller moves first into the Warden's home ground,
  // so she starts at 3 energy to establish a board before he answers.
  state.player.energyMax = 3;
  state.player.energy = 3;
  state.warden.energyMax = 1;
}

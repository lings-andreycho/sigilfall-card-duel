// Sigilfall wiring: input (mouse + keyboard), turn flow, the Warden's animated
// turn, end screens, and deterministic ?shot= states for screenshots.

import { CARD_POOL } from './cards.js';
import {
  newGame, startDuel, beginTurn, playCard, attack, canPlay, legalAttackTargets,
  drainEvents, logLine, DIFFICULTY,
} from './engine.js';
import { planWardenTurn } from './ai.js';
import { handCardEl, boardCardEl, cardBackEl, renderHud, renderLog, setMessage, floater, shake } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? Math.floor(Math.random() * 1e9));
const shot = params.get('shot');

let state = null;
let difficulty = 'warden';
let selectedHand = null;      // uid of a hand card awaiting a target / confirmation
let selectedAttacker = null;  // uid of a ready creature awaiting a target
let busy = false;             // true while the Warden animates

function freshGame() {
  state = newGame({ seed, difficulty });
  selectedHand = null;
  selectedAttacker = null;
  busy = false;
}

function findCardEl(uid) {
  return document.querySelector(`[data-uid="${CSS.escape(uid)}"]`);
}

function heroEl(sideKey) { return $(sideKey === 'player' ? 'player-hero' : 'enemy-hero'); }

// ---- rendering -------------------------------------------------------------

function legalTargetUids() {
  if (selectedAttacker) {
    return legalAttackTargets(state, state.player)
      .map((t) => (t.creature ? t.creature.uid : 'enemy-hero'));
  }
  const card = state.player.hand.find((c) => c.uid === selectedHand);
  if (card && card.kind === 'spell' && card.targeted) {
    const uids = [...state.player.board, ...state.warden.board].map((c) => c.uid);
    uids.push('enemy-hero', 'player-hero');
    return uids;
  }
  return [];
}

function render() {
  renderHud(state);
  renderLog(state);
  const targets = legalTargetUids();
  const myTurn = state.phase === 'play' && state.active === 'player' && !busy && !state.winner;

  const enemyHand = $('enemy-hand');
  enemyHand.innerHTML = '';
  state.warden.hand.forEach((c) => enemyHand.appendChild(cardBackEl(c.suit)));
  const handLabel = document.createElement('div');
  handLabel.className = 'hand-count';
  handLabel.textContent = `Warden hand · ${state.warden.hand.length}`;
  enemyHand.appendChild(handLabel);

  const renderBoard = (el, side, mine) => {
    el.innerHTML = '';
    if (!side.board.length) {
      const empty = document.createElement('div');
      empty.className = 'board-empty';
      empty.textContent = mine ? 'Your creatures will stand here' : 'The Warden has no creatures out';
      el.appendChild(empty);
    }
    for (const c of side.board) {
      const ready = mine && myTurn && c.canAttack;
      const elCard = boardCardEl(c, {
        mine, ready,
        selected: selectedAttacker === c.uid,
        targetable: targets.includes(c.uid),
        stunned: c.stunned,
      });
      elCard.addEventListener('click', () => onBoardClick(c, mine));
      el.appendChild(elCard);
      c.justPlayed = false;
    }
  };
  renderBoard($('enemy-board'), state.warden, false);
  renderBoard($('player-board'), state.player, true);

  const hand = $('player-hand');
  hand.innerHTML = '';
  state.player.hand.forEach((card, i) => {
    const el = handCardEl(card, {
      playable: myTurn && canPlay(state, state.player, card),
      selected: selectedHand === card.uid,
      index: i,
    });
    el.addEventListener('click', () => onHandClick(card));
    hand.appendChild(el);
  });

  $('enemy-hero').classList.toggle('targetable', targets.includes('enemy-hero'));
  $('player-hero').classList.toggle('targetable', targets.includes('player-hero'));
  $('btn-end').disabled = !myTurn;
  $('btn-end').textContent = busy ? 'Warden is moving…' : 'End turn ⏎';
}

function playEvents() {
  for (const ev of drainEvents(state)) {
    if (ev.type === 'hit') { floater(findCardEl(ev.uid), `-${ev.amount}`); shake(findCardEl(ev.uid)); }
    if (ev.type === 'heroHit') { floater(heroEl(ev.side), `-${ev.amount}`); shake(heroEl(ev.side)); sfx.heroHit(); }
    if (ev.type === 'heal') { floater(heroEl(ev.side), `+${ev.amount}`, 'heal'); sfx.heal(); }
    if (ev.type === 'clash') { sfx.clash(); shake(findCardEl(ev.a)); shake(findCardEl(ev.b)); }
    if (ev.type === 'death') sfx.death();
    if (ev.type === 'summon' && ev.bonus > 0) floater(findCardEl(ev.uid), `Resonance +${ev.bonus}`, 'bonus');
  }
}

// ---- player actions --------------------------------------------------------

function clearSelection() { selectedHand = null; selectedAttacker = null; }

function onHandClick(card) {
  sfx.unlock();
  if (busy || state.active !== 'player' || state.winner) return;
  if (!canPlay(state, state.player, card)) {
    sfx.denied();
    setMessage(card.cost > state.player.energy
      ? `${card.name} costs ${card.cost} energy — you have ${state.player.energy}.`
      : 'Your board is full (4 creatures).');
    return;
  }
  if (card.kind === 'spell' && card.targeted) {
    selectedHand = selectedHand === card.uid ? null : card.uid;
    selectedAttacker = null;
    sfx.pick();
    setMessage(selectedHand ? `${card.name}: choose a target — any creature or hero.` : 'Choose a card, then choose its target.');
    render();
    return;
  }
  doPlay(card.uid, null);
}

function onBoardClick(creature, mine) {
  sfx.unlock();
  if (busy || state.active !== 'player' || state.winner) return;
  const owner = mine ? state.player : state.warden;
  // Aiming a spell?
  const spell = state.player.hand.find((c) => c.uid === selectedHand);
  if (spell && spell.kind === 'spell' && spell.targeted) {
    doPlay(spell.uid, { creature, owner });
    return;
  }
  // Aiming an attack?
  if (selectedAttacker && !mine) {
    doAttack(selectedAttacker, { creature, owner });
    return;
  }
  if (mine) {
    if (!creature.canAttack) {
      sfx.denied();
      setMessage(creature.stunned ? `${creature.name} is stunned and cannot attack.`
        : `${creature.name} just arrived — it attacks from next turn (Swift creatures attack at once).`);
      return;
    }
    selectedAttacker = selectedAttacker === creature.uid ? null : creature.uid;
    selectedHand = null;
    sfx.pick();
    const guards = state.warden.board.some((c) => c.keywords.includes('guard'));
    setMessage(selectedAttacker
      ? `${creature.name} ready — choose a target${guards ? ' (a Guard blocks the way!)' : ''}.`
      : 'Choose a card, then choose its target.');
    render();
  }
}

function onHeroClick(sideKey) {
  sfx.unlock();
  if (busy || state.active !== 'player' || state.winner) return;
  const hero = sideKey === 'player' ? state.player : state.warden;
  const spell = state.player.hand.find((c) => c.uid === selectedHand);
  if (spell && spell.kind === 'spell' && spell.targeted) { doPlay(spell.uid, { hero }); return; }
  if (selectedAttacker && sideKey === 'warden') doAttack(selectedAttacker, { hero });
}

function doPlay(uid, target) {
  const card = state.player.hand.find((c) => c.uid === uid);
  const res = playCard(state, state.player, uid, target);
  if (!res.ok) { sfx.denied(); return; }
  clearSelection();
  if (card.kind === 'spell') sfx.spell(card.suit); else sfx.play(card.suit);
  setMessage(res.bonus > 0
    ? `Resonance +${res.bonus}! Chain another ${card.suit} card to grow it.`
    : 'Choose a card, attack with a ready creature, or end your turn.');
  render();
  playEvents();
  maybeGameOver();
}

function doAttack(uid, target) {
  const res = attack(state, state.player, uid, target);
  if (!res.ok) {
    sfx.denied();
    setMessage(res.why === 'guard-blocks' ? 'A Guard creature blocks — you must attack it first.' : 'That attack is not possible.');
    return;
  }
  clearSelection();
  setMessage('Choose a card, attack with a ready creature, or end your turn.');
  render();
  playEvents();
  maybeGameOver();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endTurn() {
  if (busy || state.active !== 'player' || state.winner) return;
  clearSelection();
  busy = true;
  beginTurn(state, state.warden);
  setMessage('The Warden studies the table…');
  render();
  await sleep(650);
  // The AI plans and executes against live state; animate by re-rendering
  // between its steps. planWardenTurn runs whole, so snapshot the log length
  // and reveal its lines as the board updates.
  const steps = planWardenTurn(state);
  render();
  playEvents();
  for (const step of steps) {
    setMessage(step.kind === 'play' ? `The Warden plays ${step.name}.` : `${step.name} attacks!`);
    await sleep(420);
  }
  if (maybeGameOver()) { busy = false; return; }
  beginTurn(state, state.player);
  busy = false;
  sfx.turn();
  setMessage('Your turn. Chain one suit to build Resonance.');
  render();
  playEvents();
  maybeGameOver();
}

function maybeGameOver() {
  if (!state.winner) return false;
  render();
  const won = state.winner === 'player';
  const draw = state.winner === 'draw';
  $('end-sigil').textContent = won ? '✦' : draw ? '◐' : '♜';
  $('end-title').textContent = won ? 'Victory!' : draw ? 'A draw' : 'Defeat';
  $('end-text').textContent = won
    ? 'The drowned gate falls silent. The four tides sing your name.'
    : draw
      ? 'Both heroes fall together. The gate keeps its secret… this time.'
      : 'The Warden stands over the flooded steps. Shuffle up and try a new chain.';
  $('end-stats').innerHTML = `
    <div><b>${state.stats.turnsTaken}</b><span>rounds</span></div>
    <div><b>${state.stats.cardsPlayed}</b><span>cards played</span></div>
    <div><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
    <div><b>${state.stats.bestResonance}</b><span>best Resonance chain</span></div>
    <div><b>${Math.max(0, state.player.hp)}</b><span>your HP left</span></div>`;
  setTimeout(() => {
    $('end-screen').classList.remove('hidden');
    if (won) sfx.win(); else sfx.lose();
  }, shot ? 0 : 700);
  return true;
}

// ---- screens & controls ----------------------------------------------------

function startFromTitle() {
  sfx.unlock();
  freshGame();
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.add('hidden');
  startDuel(state);
  setMessage('Your turn. Play a card — chain one suit to build Resonance.');
  render();
  playEvents();
}

document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    difficulty = btn.dataset.diff;
    sfx.pick();
  });
});
$('btn-start').addEventListener('click', startFromTitle);
$('btn-again').addEventListener('click', startFromTitle);
$('btn-menu').addEventListener('click', () => {
  $('end-screen').classList.add('hidden');
  $('title-screen').classList.remove('hidden');
  freshGame(); render();
});
$('btn-restart').addEventListener('click', () => { if (state.phase !== 'title') startFromTitle(); });
$('btn-end').addEventListener('click', endTurn);
$('enemy-hero').addEventListener('click', () => onHeroClick('warden'));
$('player-hero').addEventListener('click', () => onHeroClick('player'));
$('btn-how').addEventListener('click', () => $('how-screen').classList.remove('hidden'));
$('btn-close-how').addEventListener('click', () => $('how-screen').classList.add('hidden'));
$('btn-mute').addEventListener('click', () => {
  setMuted(!isMuted());
  $('btn-mute').textContent = isMuted() ? 'Sound: off' : 'Sound: on';
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { $('btn-mute').click(); return; }
  if (!$('title-screen').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startFromTitle(); }
    return;
  }
  if (!$('end-screen').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') startFromTitle();
    return;
  }
  if (busy || state.active !== 'player' || state.winner) return;
  if (e.key >= '1' && e.key <= '7') {
    const card = state.player.hand[Number(e.key) - 1];
    if (card) onHandClick(card);
  } else if (e.key === 'Enter') {
    const card = state.player.hand.find((c) => c.uid === selectedHand);
    if (card && !(card.kind === 'spell' && card.targeted)) doPlay(card.uid, null);
    else if (selectedAttacker) doAttack(selectedAttacker, { hero: state.warden });
  } else if (e.key === ' ') {
    e.preventDefault();
    endTurn();
  } else if (e.key === 'Escape') {
    clearSelection();
    setMessage('Choose a card, then choose its target.');
    render();
  }
});

// ---- deterministic screenshot states ---------------------------------------
// ?shot=title|battle|win|lose&seed=N renders a real mid-duel position through
// the same code paths a player uses, so screenshots are the game itself.

function placeCreature(side, id, { hp, atkBonus = 0, canAttack = true } = {}) {
  const base = CARD_POOL.find((c) => c.id === id);
  const creature = {
    ...base, uid: `shot-${side.flavour}-${id}`, curHp: hp ?? base.hp,
    atkNow: base.atk + atkBonus, tempAtk: 0, canAttack, stunned: false,
    justPlayed: false, owner: side.flavour,
  };
  side.board.push(creature);
  return creature;
}

function giveHand(side, ids) {
  side.hand = ids.map((id, i) => ({ ...CARD_POOL.find((c) => c.id === id), uid: `shot-hand-${side.flavour}-${i}` }));
}

function setupShot(kind) {
  difficulty = 'warden';
  freshGame();
  if (kind === 'title') { render(); return; }
  $('title-screen').classList.add('hidden');
  startDuel(state);
  state.turn = 6;
  state.stats = { cardsPlayed: 11, damageDealt: 19, bestResonance: 3, turnsTaken: 6 };
  state.player.hp = 21; state.warden.hp = 17;
  state.player.energyMax = 6; state.player.energy = 4;
  state.warden.energyMax = 6; state.warden.energy = 1;
  state.player.resonanceSuit = 'ember'; state.player.resonanceCount = 2;
  placeCreature(state.warden, 'mossback', { hp: 3 });
  placeCreature(state.warden, 'ash-hound', { hp: 2 });
  placeCreature(state.warden, 'eclipse-knight', { hp: 5 });
  placeCreature(state.player, 'pyre-lancer', { hp: 3, atkBonus: 1 });
  placeCreature(state.player, 'undertow-eel', { hp: 4 });
  placeCreature(state.player, 'briar-squire', { hp: 2, canAttack: false });
  giveHand(state.player, ['falling-coal', 'comet-fox', 'second-breath', 'wild-growth', 'cinder-imp']);
  giveHand(state.warden, ['starfall', 'thorn-duelist', 'kindling-spark', 'magma-brute']);
  logLine(state, 'You play Pyre Lancer (Resonance +1).', 'good');
  logLine(state, 'Ash Hound attacks Briar Squire (3 vs 1).');
  logLine(state, 'The Warden plays Eclipse Knight.');
  logLine(state, 'Resonance is lit: one more Ember card gains +2.', 'good');
  setMessage('Resonance +1 lit — play another Ember card, or attack with a ready creature.');
  if (kind === 'win') { state.warden.hp = 0; state.winner = 'player'; state.phase = 'over'; }
  if (kind === 'lose') { state.player.hp = 0; state.winner = 'warden'; state.phase = 'over'; }
  render();
  if (kind === 'win' || kind === 'lose') maybeGameOver();
}

if (shot) setupShot(shot);
else { freshGame(); render(); }

// DOM renderer: turns engine state into the table you see. Cards are real DOM
// (crisp text at any size, readable in a thumbnail), animated with CSS classes.

import { SUITS, KEYWORD_LABEL } from './cards.js';
import { creatureAtk } from './engine.js';

const $ = (id) => document.getElementById(id);

export function suitStyle(suit) {
  const s = SUITS[suit];
  return `--suit:${s.color};--suit-deep:${s.deep}`;
}

function keywordChips(card) {
  return (card.keywords ?? [])
    .map((k) => `<span class="chip chip-${k}">${KEYWORD_LABEL[k]}</span>`)
    .join('');
}

export function handCardEl(card, { playable, selected, index }) {
  const suit = SUITS[card.suit];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `card hand-card suit-${card.suit}${playable ? ' playable' : ' unplayable'}${selected ? ' selected' : ''}`;
  el.style.cssText = suitStyle(card.suit);
  el.dataset.uid = card.uid;
  el.title = `${card.name} — ${suit.name} ${card.kind}, cost ${card.cost}. ${card.text}`;
  const stats = card.kind === 'creature'
    ? `<span class="stat-badge atk" title="Attack">${card.atk}</span><span class="stat-badge hp" title="Health">${card.hp}</span>`
    : `<span class="spell-badge">${card.effect === 'damage' || card.effect === 'volley' ? `✸ ${card.amount}` : '✦'}</span>`;
  el.innerHTML = `
    <span class="card-top"><span class="cost-gem">${card.cost}</span><span class="card-name">${card.name}</span></span>
    <span class="card-art"><span class="art-glyph">${suit.glyph}</span><span class="art-suit">${suit.name}</span></span>
    <span class="card-kind">${card.kind === 'creature' ? 'Creature' : 'Spell'} · ${suit.name}</span>
    <span class="card-text">${card.text}</span>
    <span class="card-chips">${keywordChips(card)}</span>
    <span class="card-stats">${stats}</span>
    <span class="card-key">${index + 1}</span>`;
  return el;
}

export function boardCardEl(creature, { mine, ready, selected, targetable, stunned }) {
  const suit = SUITS[creature.suit];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `card board-card suit-${creature.suit}${mine ? ' mine' : ' theirs'}`
    + `${ready ? ' ready' : ''}${selected ? ' selected' : ''}${targetable ? ' targetable' : ''}`
    + `${stunned ? ' stunned' : ''}${creature.justPlayed ? ' just-played' : ''}`;
  el.style.cssText = suitStyle(creature.suit);
  el.dataset.uid = creature.uid;
  const hurt = creature.curHp < creature.hp;
  el.title = `${creature.name} — ${creatureAtk(creature)} attack, ${creature.curHp} health. ${creature.text}`;
  el.innerHTML = `
    <span class="card-top"><span class="cost-gem small">${creature.cost}</span><span class="card-name">${creature.name}</span></span>
    <span class="card-art compact"><span class="art-glyph">${suit.glyph}</span></span>
    <span class="card-chips">${keywordChips(creature)}${stunned ? '<span class="chip chip-stun">Stunned</span>' : ''}</span>
    <span class="card-stats">
      <span class="stat-badge atk" title="Attack">${creatureAtk(creature)}</span>
      <span class="stat-badge hp${hurt ? ' hurt' : ''}" title="Health">${creature.curHp}</span>
    </span>
    ${ready ? '<span class="ready-tag">ready</span>' : ''}`;
  return el;
}

export function cardBackEl(suitHint) {
  const el = document.createElement('div');
  el.className = 'card card-back';
  el.innerHTML = `<span class="back-sigil">✦</span><span class="back-ring"></span>`;
  if (suitHint) el.style.cssText = suitStyle(suitHint);
  return el;
}

function pips(el, energy, energyMax) {
  el.innerHTML = '';
  for (let i = 0; i < Math.max(energyMax, 1); i++) {
    const pip = document.createElement('span');
    pip.className = `pip${i < energy ? ' lit' : ''}`;
    el.appendChild(pip);
  }
  const label = document.createElement('span');
  label.className = 'pip-label';
  label.textContent = `${energy}/${energyMax}`;
  el.appendChild(label);
}

function heroBar(fillId, textId, side) {
  const pct = Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100));
  $(fillId).style.width = `${pct}%`;
  $(fillId).classList.toggle('low', side.hp <= 8);
  $(textId).textContent = `${Math.max(0, side.hp)} / ${side.maxHp} HP`;
}

export function renderHud(state) {
  heroBar('player-hp-fill', 'player-hp-text', state.player);
  heroBar('enemy-hp-fill', 'enemy-hp-text', state.warden);
  pips($('player-energy'), state.player.energy, state.player.energyMax);
  pips($('enemy-energy'), state.warden.energy, state.warden.energyMax);
  $('player-deck').textContent = state.player.deck.length;
  $('enemy-deck').textContent = state.warden.deck.length;
  const banner = $('turn-banner');
  if (state.winner) banner.textContent = state.winner === 'player' ? 'Victory!' : state.winner === 'warden' ? 'Defeat' : 'A draw';
  else banner.textContent = state.active === 'player' ? `Your turn · round ${state.turn}` : 'The Warden moves…';
  banner.classList.toggle('enemy-turn', state.active !== 'player' && !state.winner);

  const side = state.active === 'player' ? state.player : state.warden;
  const suitEl = $('combo-suit');
  if (side.resonanceSuit && side.resonanceCount > 0) {
    const suit = SUITS[side.resonanceSuit];
    suitEl.textContent = `${suit.glyph} ${suit.name}`;
    suitEl.style.color = suit.color;
    $('combo-pips').textContent = '◆'.repeat(Math.min(5, side.resonanceCount));
    $('combo-note').textContent = side.resonanceCount > 1
      ? `Resonance +${side.resonanceCount - 1} on the last card`
      : 'one more of this suit = +1 power';
  } else {
    suitEl.textContent = '—';
    suitEl.style.color = '';
    $('combo-pips').textContent = '';
    $('combo-note').textContent = 'chain one suit for bonus power';
  }
}

export function renderLog(state) {
  const log = $('log');
  log.innerHTML = '';
  for (const entry of state.log.slice(-14)) {
    const li = document.createElement('li');
    li.textContent = entry.text;
    if (entry.tone) li.className = `log-${entry.tone}`;
    log.appendChild(li);
  }
  log.scrollTop = log.scrollHeight;
}

export function setMessage(text) { $('message').textContent = text; }

// Floating combat numbers over a card or hero element.
export function floater(anchorEl, text, kind = 'damage') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater floater-${kind}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height * 0.3}px`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation
  el.classList.add('shake');
}

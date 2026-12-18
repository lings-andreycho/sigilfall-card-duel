// Sigilfall card pool: four suits, each with a colour, a shape and a temperament.
// Ember ▲ burns, Tide ● heals and draws, Thorn ◆ guards, Star ★ bends rules.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff7a3c', deep: '#8a2c07', word: 'burns bright and fast' },
  tide:  { name: 'Tide',  glyph: '●', color: '#2fc4d8', deep: '#075a6b', word: 'heals and draws' },
  thorn: { name: 'Thorn', glyph: '◆', color: '#5fce62', deep: '#1d5c22', word: 'guards and endures' },
  star:  { name: 'Star',  glyph: '★', color: '#b78bff', deep: '#45207e', word: 'bends the rules' },
};

// kind: 'creature' | 'spell'
// keywords: guard | swift | drain | pierce
// spell effects: damage | healDraw | buffBoard | volley | stunDamage | rally
export const CARD_POOL = [
  // ---- Ember: aggression, burn, pierce ----
  { id: 'cinder-imp',     name: 'Cinder Imp',      suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, keywords: ['swift'],  text: 'Swift. It arrives already laughing.' },
  { id: 'ash-hound',      name: 'Ash Hound',       suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, keywords: [],         text: 'It hunts by the smell of old fires.' },
  { id: 'pyre-lancer',    name: 'Pyre Lancer',     suit: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 3, keywords: ['pierce'], text: 'Pierce. Excess damage strikes the hero.' },
  { id: 'magma-brute',    name: 'Magma Brute',     suit: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, keywords: [],         text: 'The mountain, walking downhill.' },
  { id: 'kindling-spark', name: 'Kindling Spark',  suit: 'ember', kind: 'spell',    cost: 1, effect: 'damage', amount: 2, targeted: true,  text: 'Deal 2 damage to any creature or hero.' },
  { id: 'falling-coal',   name: 'Falling Coal',    suit: 'ember', kind: 'spell',    cost: 3, effect: 'damage', amount: 4, targeted: true,  text: 'Deal 4 damage to any creature or hero.' },
  { id: 'ember-volley',   name: 'Ember Volley',    suit: 'ember', kind: 'spell',    cost: 4, effect: 'volley', amount: 2, targeted: false, text: 'Deal 2 damage to every enemy creature.' },

  // ---- Tide: healing, draw, drain ----
  { id: 'foam-sprite',    name: 'Foam Sprite',     suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2, keywords: ['drain'],  text: 'Drain. Its damage heals your hero.' },
  { id: 'reef-singer',    name: 'Reef Singer',     suit: 'tide', kind: 'creature', cost: 2, atk: 2, hp: 3, keywords: [],         text: 'On play: draw a card.', onPlay: 'draw' },
  { id: 'undertow-eel',   name: 'Undertow Eel',    suit: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 4, keywords: ['drain'],  text: 'Drain. The current takes, the current gives.' },
  { id: 'leviathan-calf', name: 'Leviathan Calf',  suit: 'tide', kind: 'creature', cost: 6, atk: 5, hp: 8, keywords: ['guard'],  text: 'Guard. Still small, by leviathan measure.' },
  { id: 'second-breath',  name: 'Second Breath',   suit: 'tide', kind: 'spell',    cost: 2, effect: 'healDraw', amount: 4, targeted: false, text: 'Heal your hero 4 and draw a card.' },
  { id: 'riptide',        name: 'Riptide',         suit: 'tide', kind: 'spell',    cost: 2, effect: 'damage', amount: 3, targeted: true,  text: 'Deal 3 damage to any creature or hero.' },

  // ---- Thorn: guard walls, buffs ----
  { id: 'briar-squire',   name: 'Briar Squire',    suit: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 3, keywords: ['guard'],  text: 'Guard. A shield of woven thorns.' },
  { id: 'mossback',       name: 'Mossback',        suit: 'thorn', kind: 'creature', cost: 2, atk: 2, hp: 4, keywords: ['guard'],  text: 'Guard. Older than the gate it watches.' },
  { id: 'thorn-duelist',  name: 'Thorn Duelist',   suit: 'thorn', kind: 'creature', cost: 3, atk: 4, hp: 3, keywords: [],         text: 'Every scar is a signature.' },
  { id: 'elder-oakheart', name: 'Elder Oakheart',  suit: 'thorn', kind: 'creature', cost: 6, atk: 4, hp: 9, keywords: ['guard'],  text: 'Guard. The forest stands its ground.' },
  { id: 'wild-growth',    name: 'Wild Growth',     suit: 'thorn', kind: 'spell',    cost: 3, effect: 'buffBoard', amount: 2, targeted: false, text: 'Give your creatures +2/+2.' },
  { id: 'rootbind',       name: 'Rootbind',        suit: 'thorn', kind: 'spell',    cost: 2, effect: 'stunDamage', amount: 1, targeted: true, text: 'Deal 1 damage to a creature and stun it (it skips its next attack).' },

  // ---- Star: tricks, rally, burst ----
  { id: 'comet-fox',      name: 'Comet Fox',       suit: 'star', kind: 'creature', cost: 2, atk: 3, hp: 2, keywords: ['swift'],  text: 'Swift. You saw it a second too late.' },
  { id: 'void-acolyte',   name: 'Void Acolyte',    suit: 'star', kind: 'creature', cost: 3, atk: 2, hp: 4, keywords: [],         text: 'On play: gain 1 energy this turn.', onPlay: 'energy' },
  { id: 'eclipse-knight', name: 'Eclipse Knight',  suit: 'star', kind: 'creature', cost: 5, atk: 5, hp: 6, keywords: ['drain'],  text: 'Drain. He fights in borrowed darkness.' },
  { id: 'starfall',       name: 'Starfall',        suit: 'star', kind: 'spell',    cost: 4, effect: 'damage', amount: 5, targeted: true,  text: 'Deal 5 damage to any creature or hero.' },
  { id: 'rallying-light', name: 'Rallying Light',  suit: 'star', kind: 'spell',    cost: 2, effect: 'rally', amount: 2, targeted: false, text: 'Your creatures gain +2 attack this turn and may attack again.' },
];

// A 26-card deck: two copies of the commons, one of the finishers, bent toward
// each duelist's temperament (the Warden leans Thorn/Ember, you lean Tide/Star).
export function buildDeck(flavour, rng) {
  const copies = {
    player: { 'cinder-imp': 2, 'ash-hound': 2, 'pyre-lancer': 2, 'magma-brute': 1, 'kindling-spark': 2, 'falling-coal': 1,
      'foam-sprite': 2, 'reef-singer': 2, 'undertow-eel': 2, 'leviathan-calf': 1, 'second-breath': 1, 'riptide': 1,
      'briar-squire': 2, 'mossback': 1, 'thorn-duelist': 1, 'wild-growth': 1,
      'comet-fox': 2, 'void-acolyte': 1, 'eclipse-knight': 1, 'starfall': 1 },
    warden: { 'cinder-imp': 2, 'ash-hound': 2, 'pyre-lancer': 2, 'magma-brute': 1, 'kindling-spark': 2,
      'falling-coal': 1, 'ember-volley': 1, 'foam-sprite': 1, 'undertow-eel': 1,
      'briar-squire': 2, 'mossback': 2, 'thorn-duelist': 2, 'elder-oakheart': 1, 'rootbind': 1,
      'comet-fox': 1, 'eclipse-knight': 1, 'starfall': 1 },
  }[flavour];
  const byId = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));
  const deck = [];
  for (const [id, n] of Object.entries(copies)) {
    for (let i = 0; i < n; i++) deck.push({ ...byId[id], uid: `${flavour}-${id}-${i}` });
  }
  shuffle(deck, rng);
  return deck;
}

export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Small deterministic RNG so ?seed= screenshots and tests replay exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const KEYWORD_LABEL = { guard: 'Guard', swift: 'Swift', drain: 'Drain', pierce: 'Pierce' };

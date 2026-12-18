# sigilfall-card-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lings-andreycho/sigilfall-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lings-andreycho/sigilfall-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Sigilfall — Duel of the Four Tides: an original offline card game where you chain Ember, Tide, Thorn and Star sigil-cards to build Resonance, command creatures with Guard, Swift, Drain and Pierce, and outplay the AI Warden before your hero falls. Three difficulties, synthesized sound, mouse and keyboard play, zero network requests.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / rebuild the dossier (Node 22.18+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it plays

- Spend energy (it grows by 1 each turn, max 8) to play creatures and spells from your hand onto a 4-wide board.
- Creatures attack from the next turn unless they are **Swift**; **Guard** creatures must be attacked first, **Drain** heals your hero, **Pierce** spills excess damage through.
- **Resonance:** the 2nd, 3rd… card of the same suit played in one turn gains +1/+1 or +1 effect, so every hand is a sequencing puzzle.
- The Warden AI values board presence, removes your biggest threat, trades up, and takes lethal when it sees it — Apprentice blunders, Archon does not.
- Keys: `1–7` pick a card, `Enter` play, `Space` end turn, `Esc` cancel, `M` mute.

## Layout

- `game/index.html` + `game/css/table.css` — the table, cards and overlays
- `game/js/cards.js` — the four suits and the card pool
- `game/js/engine.js` — pure rules engine (no DOM), testable headlessly
- `game/js/ai.js` — the Warden's decision-making
- `game/js/render.js` — DOM rendering, HUD, battle log, combat floaters
- `game/js/audio.js` — synthesized WebAudio sound, no audio files
- `game/js/main.js` — input, turn flow, screenshot states (`?shot=battle&seed=7`)
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
- `screenshots/` — battle, title, victory and defeat, rendered by the game itself

Built for the [make.fun best card game bounty](https://make.fun/bounty/best-card-game-20261218-0000). MIT licensed.

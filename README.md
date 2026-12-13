# LANTERN LINE — Hold the Last Bridge at Floodrise

[![make.fun bounty](https://img.shields.io/badge/make.fun-best--turn--based--tactics--game--20261213--1600-ffd97a)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://img.shields.io/badge/rank-pending-7fd4c1)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://img.shields.io/badge/reward-%24100%20pot%20%C2%B7%2050%20places-e8b34b)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![owner](https://img.shields.io/badge/owner-Siksuk72-2c4e56)](https://github.com/Siksuk72/lantern-line-tactics)

**6 named wardens, 14 raiders, 3 bridges, 1 rising river.**

Captain Rook Harrow is rowing her boat-raiders at the West Gate of Lantern
Quay while the canal climbs the stones. You command the six lantern
wardens who hold the last bridge: fight from lantern light, brace the
choke points, and let the flood close the roads behind the raiders.

## What is in the game

- **3 campaign missions** — The Last Bridge, Market of Bells, Floodgate
  Dawn — each a 13×9 canal map with a river, 3 bridges (two broken),
  lantern towers, market stalls, high steps, boat decks and a West Gate.
- **6 named wardens, 6 classes** — Mara Voss (Warden, Shieldwall),
  Ilo Fen (Lanterner, Raise Light), Sella Quay (Crossbow, Aimed Bolt),
  Bram Holt (Pikeman, Brace), Odette Rue (Apothecary, Mend) and
  Nix Marlow (Runner, Dash).
- **14 named raiders, 6 kinds** — boat raiders, slingers, hookmen,
  torchbearers, hull brutes and Captain Rook Harrow herself, each with
  a greedy pathfinding brain that hunts wardens and the West Gate.
- **A river that fights** — flood level rises every 2 rounds: low quays
  drown at level 2, lower streets at 3, market stalls at 4. Units
  caught by the rise take damage and turn WET; flooded shallows cost
  double movement (free for the Runner).
- **Lantern light as a weapon** — towers, bridge lanterns and Ilo Fen
  project light: attacking from light is +15 HIT, a target in darkness
  is −15. Raise Light dazzles raiders into STUN.
- **Honest forecasts** — every attack previews hit %, damage, every
  named modifier, lethality and the counterattack before you commit,
  and the battle log explains every miss.
- **Full tactics loop** — blue move ranges with terrain costs and path
  arrows, red weapon-range dashes, a speed-ordered turn strip with all
  20 combatants, HP bars, WET/LIT/STUN/GUARD status pips, undo-move,
  wait, abilities, enemy phase animation, win/lose overlays with
  campaign progress, and procedural WebAudio bells. No network requests,
  no libraries, no build step.

## How to play

Click a warden, then a blue tile to move. Click a red-ringed raider
once for the damage forecast, again (or ATTACK) to strike. Fell Captain
Rook, then rout her crew — and never let a raider reach the West Gate.

Keys: `Tab` next warden · arrows + `Enter` cursor · `1` ability ·
`W` wait · `E` end turn · `Esc` cancel · `?` help.

## Run it

```sh
# hand in / build the dossier (Node 22+)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

# play: serve the static game folder any way you like, e.g.
npx serve game        # then open the printed address
# or simply open game/index.html in desktop Chrome
```

Screenshots in `screenshots/` are real renders of the game code,
captured headlessly at 1280×720 from the deterministic `?shot=1..4`
battle states (mid-battle states a player can reach).

## Layout

- `game/index.html` + `game/style.css` — page and night-canal HUD
- `game/data-missions.js` — wardens, raiders, classes, 3 mission maps
- `game/engine-rules.js` — flood, light, ranges, forecasts, raider AI
- `game/render-board.js` — procedural tiles, figures, overlays
- `game/audio-bells.js` — generated WebAudio cues
- `game/main.js` — battle controller, panels, overlays, shot states
- `main.ts` — copies `game/` + `screenshots/` out, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. An original game: every name, map, figure and sound was
made for this entry.

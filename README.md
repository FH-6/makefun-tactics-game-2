# Emberfall Tactics

[![Competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/FH-6/makefun-tactics-game-2/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/FH-6/makefun-tactics-game-2/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

![Emberfall Tactics battlefield](screenshots/1-cover.png)

**Emberfall Tactics** is an original, offline turn-based tactics game about five lantern-bearers defending a mountain shrine from a coordinated shadow vanguard. Read the field, use cover, protect the shrine, and break the elite captain before the valley goes dark.

## How to play

- **Objective:** defeat every raider. Map 1 unlocks **The Hollow Crown**, a second scenario with a larger dusk tide.
- **Select:** click or tap a unit. Blue tiles are movement; red tiles are attack targets. Hover a tile to read its terrain.
- **Move and act:** click a reachable tile, then click an enemy, or press the ability card to use a class ability. A unit may move once and act once per round.
- **Turn:** press **Space** or click **END TURN**. Enemy units pathfind around terrain, choose vulnerable targets, and counterattack when in range.
- **Keyboard:** `WASD` / arrows move the cursor, `Enter` confirms, `Tab` cycles units, `Esc` cancels, `H` opens help, and `M` toggles synthesized sound.

### Squad

- **Blade / Iria:** close-range duelist with Riposte.
- **Archer / Sol:** range 3 marksman with Piercing Shot that ignores forest cover.
- **Lancer / Venn:** six-move shock troop with a three-tile Vault.
- **Acolyte / Mira:** lantern bearer who restores 10 HP with Mend.
- **Warden / Orin:** tank whose Bulwark reduces incoming damage.

### Terrain

Pine thickets cost more movement and provide cover. Lantern ridges grant range and a small defensive bonus. The Cinder Shrine heals nearby defenders at the start of each round. Old paths are fast; blackwater and sheer cliffs are impassable.

## Run locally

Serve the `game/` directory with any static server:

```sh
python3 -m http.server 4173 --directory game
```

Open `http://127.0.0.1:4173/` in desktop Chrome. There is no build step, network request, external asset, font, or library. Reproducible screenshot scenes are available at `?shot=cover`, `?shot=move`, `?shot=combat`, and `?shot=enemy`; add `?seed=42` for a stable seed. `?auto=1` runs a deterministic AI-vs-AI smoke battle, and `window.__game` exposes a compact debug snapshot.

## Tech notes

The game is plain HTML, CSS, and ES modules. `config.js` supplies the seeded Mulberry32 RNG and shared palette; `maps.js`, `units.js`, `pathfinding.js`, `combat.js`, and `ai.js` own the rules; `state.js` owns the turn lifecycle; `renderTerrain.js`, `renderUnits.js`, `render.js`, and `ui.js` draw the responsive canvas; `input.js`, `audio.js`, and `effects.js` provide interaction and juice. All art is generated with Canvas 2D, and all sound is synthesized with Web Audio after the first interaction.

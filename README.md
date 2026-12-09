# Thinkville 3D

A tiny 3D village life-sim built with **three.js** — a remake of the 2D
"Thinkyville" prototype, rebuilt with proper modular architecture, a
deterministic simulation, and automated testing.

Ten villagers live, work, gossip, nap and think in a stylized low-poly
town. You are the invisible, benevolent mayor: orbit the camera, inspect
villagers, say hi, throw parties, and complete town projects for gold.

## Gallery

![Orbit the camera around the village](assets/gifs/orbit.gif)

A full day passes — dawn, noon, sunset, stars and lit windows:

![Day/night cycle](assets/gifs/daynight.gif)

Villagers walk, work, nap and gossip on their own:

![Villager life at 4x speed](assets/gifs/life.gif)

Throw a party (−10 gold) for confetti and a mood boost:

![Party confetti](assets/gifs/party.gif)

### Screenshots

| Day | Night |
|---|---|
| ![Hero day](assets/screenshots/01-hero-day.png) | ![Hero night](assets/screenshots/02-hero-night.png) |

| Inspector: needs, thoughts, plan, memories | Say hi: mood + thought bubble |
|---|---|
| ![Inspector](assets/screenshots/03-inspector.png) | ![Greet bubble](assets/screenshots/04-greet-bubble.png) |

| Town projects for gold | Living rumor feed |
|---|---|
| ![Quests](assets/screenshots/05-quests.png) | ![Rumors](assets/screenshots/06-rumors.png) |

| Close-up | Party time | Help |
|---|---|---|
| ![Closeup](assets/screenshots/08-closeup.png) | ![Party](assets/screenshots/09-party.png) | ![Help](assets/screenshots/07-help.png) |

## Run it

Open `index.html` in any modern browser — the bundle in `dist/` is
committed, so it runs straight from `file://` with no server or build step.

Or serve it (recommended for development):

```bash
npm run serve        # http://127.0.0.1:8080
```

## Development

```bash
npm install          # three + esbuild
npm run build        # bundle src/ -> dist/game.js (IIFE, minified + sourcemap)
npm run build:watch  # rebuild on change
npm test             # 55-case Node unit suite (node:test, zero deps)
```

Browser E2E lives in `tests/browser/` — see its README for how the bot
suite is driven against the deterministic `window.__TV` surface.

## Architecture

Strict layering: **pure logic never imports three.js**, so the entire
simulation runs headlessly in Node tests.

```
src/
  config.js            all tuning constants (frozen)
  core/                rng (seeded mulberry32), event bus, pure clock
  world/
    layout.js          pure POI/path/roster data (shared by sim + renderer)
    terrain.js         grass, plaza, paths, far-ground skirt
    buildings.js       houses, café, shop, windmill, garden, fountain, lamps
    nature.js          instanced trees/flowers/rocks, shader pond, particles
    world.js           assembler + per-frame animation
  agents/
    needs.js           pure needs decay/restore/urgency
    thoughts.js        thought content + picker
    ai.js              pure planner (decideAction) — no side effects
    villager.js        villager entity + state machine (pure data)
    villagerMesh.js    character meshes + walk animation (renderer)
  game/
    economy.js         pure gold logic
    quests.js          pure quest state machine
    rumors.js          pure rumor templates
    simulation.js      headless orchestrator (clock + agents + systems)
  engine/
    daynight.js        pure day/night palette sampler
    stage.js           renderer, camera rig, sky, stars, sun/moon, clouds
  ui/                  DOM HUD, inspector, rumors, quests, bubbles, confetti
  main.js              wiring, input, render loop, window.__TV test surface
```

### Determinism

The simulation is driven by a seeded RNG and fixed `step(gameMinutes)`
calls — the same seed always produces the same town. `window.__TV`
exposes `reset(seed)`, `step(minutes)`, `stats()` and more so bot tests
can verify reproducibility and drive the game without relying on
requestAnimationFrame (which throttles in hidden tabs).

### Event flow

`simulation.js` emits everything on an `EventBus` (`arrive`, `ate`,
`worked`, `chatted`, `party`, `quest`, `rumor`, `day`, `toast`, …).
Quests, wages, rumors and the UI all subscribe — no system calls another
directly.

## Testing

- **Unit (55 cases):** `npm test` — rng, clock, daynight palette, needs,
  thoughts, AI planner, economy, quests, rumors, and full simulation
  integration (3-day runs, determinism, pause/speed, quest chaining).
- **E2E (39 checks):** `tests/browser/e2e-suite.js` — runs in a real
  browser against `__TV`: rendering, stepping, determinism, DOM panels
  via computed styles, party economy, day/night, 3-day stability.
- **Visual QA:** screenshots at day/night/close-up inspected with vision
  analysis; the fixes it drove (z-fighting, water shader, overlay CSS,
  lamp placement, limb readability) are all in the git history.

## Controls

| Input | Action |
|---|---|
| Drag / scroll / right-drag | Orbit / zoom / pan |
| Click villager | Inspect (needs, thoughts, memories) |
| 👋 Say hi | Cheer a villager up |
| 🎉 Party (10g) | Confetti + mood boost + quest progress |
| Space | Pause |
| 1 / 2 / 3 | Speed 1× / 2× / 4× |
| Esc | Close panels |

MIT license. A remake of the original 2D Thinkyville prototype.
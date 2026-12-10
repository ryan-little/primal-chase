# Primal Chase: Arcade

A real-time rebuild of Primal Chase. You are the big cat. The band behind you are persistence hunters: slower than you, but they never tire and they never stop following your tracks.

- **Heat is the leash.** Trotting outpaces them; sprinting leaves them behind. Both build heat, and an overheated cat can barely walk. Cool off in shade, lying down, in water, at night or in rain, while they keep walking.
- **Your trail is the game.** Every step leaves prints they follow. Rock and water leave none, rain washes them out, a stampede tramples them flat. Break the trail and they have to stop and search.
- **Drink, hunt, eat.** Stand still at water to drink. Stalk gazelles and hares (tall grass hides you), pounce, and stand over the kill to eat before the hyenas come.
- **When they see you,** they run and throw spears. Every throw is telegraphed with a red line. Sidestep, or pounce through it; a pounce can also knock a hunter flat.
- **It escalates, slowly.** The band starts well under your trot and learns you a little more each dawn. A dog joins on day 2 and another every second day. Day 4: another hunter (more on days 6 to 9), and broken trails buy less time. Day 5: torches, so no slowing down at night. Day 6: they walk faster than you trot. Day 7: fire drives, where they light the grass beyond you and let the wind push you back to them. Lone runners cut across to intercept you throughout. Stampedes and lion prides only appear from day 2, and never arrive together.
- **You don't know where they are.** Out of sight and earshot, the tracker only says they're somewhere behind you. The Hunters' Camp secret shows you where they are for the rest of the day.
- **Water is a rental.** It cools you and hides your prints, but swimming drains stamina, crocodiles come to anyone who lingers (in the shallows too, and faster the longer you stay), and a cat still in the water gets found.
- **Don't run a straight line.** Hold one heading too long and the band reads your line: they speed up, then send interceptors ahead, then set ambushes.
- **A whole continent.** Seven biomes (savanna, mopane woodland, wetlands, red desert, terraced highlands where you can leap down ledges that men must climb around, ashlands, and the coast that ends the world), each with its own ground, plants, animals and music.
- **Secrets and instincts.** Ten kinds of secret place (painted caves, a hidden spring, the old baobab, a hunters' camp with one of them left to keep the fire...) with lore and rewards, a journal across runs, and a perk choice every dawn.
- **Weather.** Dawn fog, heatwaves, dust storms, thunderstorms with telegraphed lightning, and grass fires that spread downwind, burn your trail and stop the band.
- **Score** comes from distance, days survived, prey, dodges, broken trails, escapes and takedowns, all scaled by a wild multiplier that grows when you survive danger and loses half its bonus when you get hurt (x4 drops to x2.5). There are 29 feats and a daily seeded hunt.

## Running it

No build step and no dependencies. Every sprite, sound and music cue is generated in code at load time. The only shipped media are the title and opening clips in `assets/clips` (recorded from the game with `tools/clips.mjs`, plus a poster still), the opening's narration in `assets/voice` (read by the open-source Kokoro voice `bm_lewis`, generated locally with `tools/voicegen.py`), and the web fonts in `assets/fonts` (licenses in `assets/fonts/LICENSE.md`).

```sh
node tools/serve.mjs 8791   # then open http://127.0.0.1:8791 (python -m http.server 8791 works too)
```

Controls: WASD to move, Shift sprint, Q stalk, Space pounce, Tab map, Esc pause, M mute. Gamepad and touch (drag to move, push to the rim to sprint, STALK toggle, POUNCE button) are supported.

## Layout

| File | What it does |
|---|---|
| `js/game.js` | The rules: player vitals, the band's trail following and search, scout, dogs, prey, spears, crocs, hyenas, stampedes, weather, scoring |
| `js/terrain.js` | Pure terrain math: biomes, terraces, coast; runs on the main thread and in `terrain-worker.js`, which paints chunks off-thread |
| `js/world.js` | Chunks, props, landmarks, and the movement rules for cliffs, water, fire and the sea |
| `js/weather.js`, `perks.js`, `secrets.js`, `fauna.js`, `minimap.js` | Weather and fire, instincts, secret places, species, remembered map |
| `js/bot.js` | The scripted player the dev tools use for balance runs, tours and profiling; the game itself never loads it (the title plays recorded clips) |
| `js/art2/` | Procedural pixel art, drawn in code at load: a supersampled pixel surface (`pix.js`), a skeletal quadruped rig with planted feet (`quad.js`), the cat, hunters, predators, prey and birds, trees and plants as 8-frame wind loops (`flora.js`), rocks, landmarks, icons. `build.js` assembles it for the game |
| `js/atlas.js` | Canvas helper and the texture-atlas packer the art is drawn into |
| `js/art.js`, `js/art-*.js` | The original art, kept only for the before/after page (`tools/spritepack.html`); the game never loads it |
| `js/audio.js` | WebAudio: pre-rendered kora/marimba/mbira/drum samples, a theme per biome, title and chase music, footsteps per ground, ambience |
| `js/render.js` | Pixel-art renderer at art resolution (smooth sub-pixel camera), light map, weather and fire, particles, instinct arrows |
| `js/present.js` | Scales the art-resolution frame up to the screen with the sub-pixel camera offset |
| `js/main.js` | Screens, HUD, hints, feats, persistence, the frame loop |
| `tools/` | Dev-only: sim harness, screenshot tours, offline audio level checks, `fingerprint.mjs` (hashes every generated sprite, sound, terrain chunk and a fixed-seed sim, so a refactor can be checked for identical output) and `smoke.mjs` (loads the real page and plays two runs). Needs Playwright + Edge |

## Branches

| Branch | What it is |
|---|---|
| `main` | This game. GitHub Pages serves it from the repo root at primalchase.com |
| `retired/v1-text` | The original text game (V1.9), formerly `main`. Not hosted |
| `retired/v1-dev` | The text game's development line. Not hosted |
| `retired/v2-3d-hex` | An abandoned 3D hex-map rebuild. Not hosted |
| `retired/v2-3d-terrain` | An abandoned 3D continuous-terrain rebuild. Not hosted |

Deploys are not atomic. Pages sends `max-age=600`, so for about ten minutes after a push a browser can run the new `index.html` against cached JS or CSS, and a tab left open across a deploy can start the terrain and sound workers on newer code than its main thread.

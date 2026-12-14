# Amberline Lagoon

*Cast, read the water, land the legend.*

A complete browser fishing game in real-time 3D (Three.js, vendored locally
under `game/vendor/three.min.js`) — no images, no audio files, no network.
The lagoon is a stylised-realistic 3D world, every surface painted
procedurally at load (wood grain, bark, rock, sand, leaves, cloth, fish
scales): a custom water shader with deep saturated colour, fresnel sky
reflection, sun glitter and foam; displaced snow-capped mountains;
leaf-cluster pines and drooping palms; a plank dock with nails, wet posts
and a lit lantern; a fully human angler — sculpted face with blinking
eyes that track the bobber, strand-textured hair and beard, jointed
fingers wrapped around the grip, layered outdoor clothing, IK arms that
crank the reel in sync; and wet-sheened scale-textured fish with
fluttering fins that leap during the fight. Caustics in the shallows,
contact foam at the dock and boat, drifting cloud shadows, dragonflies
over the reeds and a cinematic vignette grade. Soft
shadows, ACES tone mapping, fog, rain, fireflies and a cinematic camera,
with the HUD and meters on a crisp 2D overlay. Four spots (Amberline Dock, Cinder River, Paintbox Reef,
Moonlit Lagoon), 25 original species from Pale Minnow to the Amber Leviathan,
a living clock (dawn / day / dusk / night) and weather (clear / wind / rain)
that decide who bites, and a reel fight you win by feel: hold to gain line,
release when the fish surges, keep the tension needle out of the red.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

| Input | Action |
|---|---|
| Mouse | Aim at a fish shadow (shallows = easy fish, deep = rare fish) |
| Hold Space / click / CAST button | Charge the cast, release in the green zone |
| Space / click on **BITE!** | Strike — instant strikes are perfect hooks |
| Hold / release while reeling | Reel in / ease tension; release on **SURGE!** |
| ← → | Nudge aim |
| 1–4 | Travel between unlocked spots |
| B | Cycle bait |
| J | Catch journal |
| P / Esc | Pause |
| M | Mute |

## What's inside

- **25 species**, each with its own body plan, palette, habitat, favourite
  time and weather, size/weight roll, price and fight strength. Rarity runs
  common → uncommon → rare → epic → legendary, with trophy rolls.
- **Progression**: coins, XP and levels with titles, a tackle shop (rod, reel,
  line, lure — four tiers each, all changing the fight), four baits with
  rare-fish luck, spot unlocks, six quests, eight achievements, combo bonuses
  and a catch journal with best-weight records per species.
- **Modes**: Free Fish, and a 90-second Timed Tournament with score and bonus
  coins. Progress saves to `localStorage`.
- **Feel**: animated sky and water with sun/moon glitter, rain rings, reef
  light shafts, lagoon glow-motes, a bending rod, splashes, ripples, nibble
  fake-outs, surge telegraphs, and fully procedural WebAudio (cast whoosh,
  splash, bite alarm, reel clicks, line strain, catch jingles, water ambience).
- **Structure**: `game/src/data.js` (species/spots/gear/quests),
  `scene3d.js` (Three.js lagoon: water, dock, angler, fish models, weather,
  camera), `fish-art.js` (per-species
  illustration), `ui.js` (shop/journal/spots/modes/help panels),
  `audio.js` (synth sound), `main.js` (state, casting, bite, reel fight,
  progression, screenshot staging via `?shot=cover|reel|journal|night`).

## Handing in (make.fun)

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored kit library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the running game
(1280×720), staged with `?shot=` scenes. MIT licensed; all names, art and
sound are original.

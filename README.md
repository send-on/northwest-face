# Breakfast, Lunch and Dinner

A free solo climbing game on the real Northwest Face of Half Dome, Yosemite. Pick Judy, Sophia, Oliver or David, sweep in from the whole dome to one climber on the rock, and climb nine stretches of the route to the summit: hand jams, finger locks, laybacks, bridging, flagging, drop knees, chimneys, a fist crack, Thank God Ledge and the last friction slab.

**This is a game, not training.** Real free soloing kills people. Climb with a rope, a partner and proper instruction.

## Controls

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Reach | Space, or click a hold. Let go in the gold | Move, or tap a hold. Let go in the gold |
| Aim and lean | W A S D | Drag on the left |
| Flag, drop knee, rest | F, C, R | Buttons |
| Move a foot | Shift + Space | Tap a foothold in a chimney |
| Look around | Drag, or V | Drag on the right |

## Two ways up

In simple play two holds glow at a time, and you tap one. A blue ring is a small step: slow and safe. Arrows in a hot ring are a big reach: it saves a move and takes strength, a little when the ring is gold, a lot when it is red. The striped part of the strength bar shows how much before you tap. `Space` takes the small step, `W` or the up arrow the big reach.

- `Climb.lines()` in `src/game/climb.js` picks the two, and `Climb.cost()` prices them: how far, what you pull on, what you land on, how steep it is, and the weather. Big reaches are cheap on good holds and dear on poor ones, so neither is always the better one. With the ledge in sight, whatever strength is left may as well go.
- The marks lean apart when their holds are closer than a thumb (`Game.spots()`).
- A part always has the same holds, prices, loose rocks and wind, and every hand move goes through `Climb.go()`, so a run can be repeated and written down.
- The clock at the ledge keeps your best time for each part, in the browser (`nf.best`).

## Friends' ghosts

In simple play your best run of each part climbs beside you as a faint body of light, and so do your friends'. There are no accounts: Friends on the title makes a link, and whoever opens it types a nickname and is in. The first line under the clock says who is how far ahead.

- `src/game/ghost.js` writes a run down: which hold each hand and foot went to and when, and where the hips were five times a second. About two kilobytes a part. It follows whichever line was climbed, rests and falls included.
- `src/climber/ghost.js` shows it with the lighter body model, without a face, colours or a shadow, and clear wherever it would cover you. Phones move them on every other frame.
- `src/game/pals.js` decides who comes along: the next one to beat, the leader, then your own best. `src/net/friends.js` talks to the small server; the game plays on without it, and nothing is sent before a nickname is typed.
- Your own runs stay in the browser (`nf.gh.*`). Settings turns ghosts off. Expert play and auto play have none.

## Two climbs

The switch on the title picks Half Dome or Taipei 101 (`?climb=taipei` in a link). Each keeps its own save. The tower has nine stretches from the street to the tip of the spire, from morning to night, with fireworks at the top on any day of the year.

- `src/world/sections.js` holds both routes (`DOME`, `TOWER`); `src/world/tower.js` is the tower's shape, its holds and its mesh, in the real building's heights.
- `src/world/city.js` builds the streets, some twenty thousand buildings, trees and traffic. The street plan is made up; only the hills are real, from `tools/taipei.py` (Terrain Tiles on AWS), packed into `public/world/taipei.bin`.
- `src/gfx/tower.js` is the glass and metal, by day and lit from below in the colour of the weekday. Taipei is built the first time somebody goes there, so it costs Half Dome nothing.

## Auto play

The button on the title and under the pause button hands the climb to the game (`src/game/auto.js`): it takes the same holds you would be shown, at a climber's pace, and films itself. A tap, the button or any climbing key gives it back on the spot. What it climbs is never saved and never counts as yours.

## Run it

```sh
npm install
npm run dev
```

`?q=ultra|high|performance|light` forces a picture setting, `?safe=1..3` forces a simpler picture, `?break=shade|mirror|eye|air|scene|half` fakes a failed step. `?debug` puts the game on `window.G`.

## Picture settings

One object, `GraphicsSettings` in `src/gfx/quality.js`, holds every number. Settings changes passes, resolution and shadows while the game runs; the detail of rock and forest is built at load.

| | Ultra | High | Performance |
| --- | --- | --- | --- |
| Sun shadows | 4096, plus contact shadows | 3072, plus contact shadows | 2048 |
| Sunbeams near the climber, valley air | 16 and 28 steps | 10 and 18 | 6 and 12 |
| Ambient occlusion | GTAO, 3 slices | GTAO, 2 slices | short spiral |
| Reflections | sky capture and SSR, 40 steps | sky capture and SSR, 24 steps | sky capture |
| Rock relief | parallax, 10 steps | parallax, 6 steps | normal maps |
| Background blur | 22 samples | 14 | 6 |
| Dust | 2,600 | 1,500 | 500 |

Phones start on Performance, and the weaker ones on a lighter form of it (`light`: 1024 shadows, no occlusion or blur). When frames drop under 54 a second the game lowers the resolution, then gives up blur, reflections and contact shade in turn. The speed readout in Settings shows what it is doing.

## Two looks

Realistic, or Hand-painted: gouache mountains, big cumulus and the same climbers drawn with bright eyes and pointed hair. The switch is on the title, climber, pause and settings screens, works in the middle of a move, and is remembered. `?look=painted` opens in it. `src/gfx/paint.js` holds a second set of materials for the same world and `src/climber/toon.js` the drawn heads; the game underneath is untouched.

## How it is built

- `src/world` the survey terrain, the face, and nine close-up stretches sculpted as a function in a worker
- `src/climber` four bodies resculpted from the MakeHuman base mesh and dressed by a small cloth simulation (`tools/people`), posed by hand-written inverse kinematics
- `src/game/climb.js` the climbing: reach, balance, barn-door swing, grip, pump and nerve, with no graphics in it
- `src/gfx` sky, clouds, sunlight for 21 June, rock, and the picture itself: GTAO, contact shadows, volumetric light, SSR, bloom, depth of field, auto-exposure, ACES
- `tools` how the survey data was packed

## Credits

- Terrain: USGS 3DEP lidar, CA_YosemiteNP_2019_D19, 1 m, and Terrain Tiles on AWS (USGS). Public domain.
- Ground colour contains modified Copernicus Sentinel data 2025.
- [three.js](https://threejs.org) (MIT). Archivo (SIL OFL 1.1).
- The climbers' bodies start from the [MakeHuman](http://www.makehumancommunity.org) base mesh and targets (CC0). The faces are invented.
- Everything else, including their clothes and hair, the rock, the sky and every sound, is generated by the code here. The holds are invented; the line and its history follow the Regular Northwest Face.

## Two editions

The same code builds two sites. By default you pick one of the four friends. With `VITE_EDITION=open` nobody is built in: you type a name, choose an outfit, height, hair and colors, and climb as yourself. The name stays in the browser.

# How CarTune is built

Plain JavaScript modules, three.js (`three/webgpu`, falls back to WebGL2 by itself), Vite. No framework, no server.

| Folder | What it does |
| --- | --- |
| `src/data` | cars, parts, stages, looks of the landscape, season |
| `src/sim` | physics, track, world, computer drivers, race rules, drift points. No three.js, runs in Node. |
| `src/car` | builds a car mesh from a look (`front`, `body`, `rear`, parts); scanned toys are looks as well |
| `src/render` | landscape, road, plants, effects, camera, garage |
| `src/scan` | the toy scanner. No three.js, runs in workers and in Node. |
| `src/import` | brings in cars from 3D programs (`.glb`, `.fbx`) |
| `src/ui` | screens, race display, scan camera |
| `src/input`, `src/audio` | keyboard, gamepad, touch, tilt; sound made while playing |
| `tools/dev` | helpers for development, `tools/capture` an older stand-alone photo app, `tools/assets` packing of scans and sticker pictures |

## Physics

240 steps per second, always the same result for the same input. A body with six degrees of freedom on four sprung wheels; tyre force from combined slip, so throttle, brake and steering share the grip. Axes: x left, y up, z forward, metres. `s` is the way along the track, `d` the distance to the right of its middle. In the simulation, driving aids only change the steering and the pedals, never the forces.

`arcade.js` is the arcade driving of the player's car. It uses the same body, springs, ground and collisions, but replaces the tyre forces: two axles hold or let go depending on steering, gas, brake and a lifted foot, a slide is the angle at which they balance (`Glide` remembers its charge), and `arcadeSpec` gives every car in the race more power and hold. Rivals keep simulated tyres with these numbers, except in drift events, where they use the arcade driving too and slide for show (`Bot._slide`).

With both feet off the pedals the front tyres hold much more (`ARC.bite`), full steering slows a car that is too fast for its bend (`ARC.scrub`), and the car finds a little of what a bend still asks for (`ARC.reach`). None of this works with the gas on or in a slide, so drifting stays as it is. The scripted person `lift` in `tools/dev/pilot.js` never brakes and shows whether it is enough.

## Rivals

Nobody drives alone. `others()` in `src/data/field.js` says who comes along: seven in a race or a rally special (all on the road together), one in a duel, three in a drift event and against the clock, where they stand for the three stars, and as many as the player likes in free drive. `Race._pack` gives each a place it likes to be, in metres in front of the player: the best one far ahead, the weakest a little behind. `Race._chase` makes them ease off when they get further away than that and find more hold and power when they fall behind, less of it for tall cars, which would tip over. A rival with a lap time (`goal`) also keeps to it by the clock. `season.mjs` prints how much of the time a driver has company; look at it after changing any of this, also for a slow and a clumsy driver.

Steering against a slide holds it (`A.held` in `glide()`): the lock sets the angle, the gas keeps it up, and only the full lock for a moment lets the car swing over. Tricks are half turns: `spin(car, n, dir)` starts one, `whirl()` gives the turning speed and `tricked()` the forces, so the car keeps its way along the road while the body turns. A hard knock ends a trick without a reward. `src/input/twirl.js` finds circles and half circles in the movement of a stick or a thumb; it needs height as well as width, so that quick steering is never taken for one. `tests/tricks.test.mjs` covers all of this.

## Walls and things beside the road

Barriers are not objects: the track knows for every metre and side whether one stands there and how high (`Track.edge`, `Track.room`), and `Car._rails` keeps the corners of the car on its side. Height is measured from the ground at the barrier, not from the middle of the road, because a banked bend is higher on its outside. A car that does get behind one (over the top, or round an open end) is held off from that side too, and `Race._follow` brings it back.

Everything else that must stop a car is a disc in `World.solids`; `row()` and `square()` lay discs along boards, stands and bales. Light things (cones, signs, flags, tape) are items in `src/render/loose.js` and fly off. Whoever adds scenery near the road decides for one of the two; only bushes and grass are driven through. `tests/walls.test.mjs` throws a car at the barriers of every stage.

`tools/dev/par.mjs` measures the target times of the season (`src/data/par.js`) for both ways of driving; run it again after changing physics or stages. `tools/dev/pilot.js` is a scripted person with slow hands: `arcade.mjs` lets it drive single stages, `season.mjs` every event of the season against the real rivals. `tools/dev/slide.mjs` lets a driver slide round a stage and prints the drift points.

## Damage

`src/sim/damage.js` keeps seven numbers per car, from 0 (whole) to 1 (wrecked): four corners, two sides and the roof. Every knock from `Car._bang` adds to the zone it lands on, and one crash counts once. From these numbers come a little less power and grip, more drag and a pull to the bent side; a car at 0 drives exactly as if there were no damage. The setting *Damage* is `off`, `look` (only seen) or `full`. Rivals take 60 per cent.

The picture follows in `src/car/wreck.js`. The body stays one mesh whose triangles are ordered part by part (`geometry.userData.parts`), so a whole car costs no extra draw calls. A hit moves the vertices near it, and how scratched a place is is stored in the fraction of the attribute `kind`. When a zone passes the limit of a part in `RULES`, its triangles are cut out into a mesh of their own, which hangs from its hinge and later flies off (`src/render/debris.js`). `src/car/refine.js` splits long triangles first, because a flat panel with four corners cannot be dented. `tests/damage.test.mjs` checks all of this without a browser.

## Parts and upgrades

`src/data/parts.js` lists the parts by place (`PARTS`); a place belongs to a group (`GROUPS`), and a look holds one part per place. `src/car/parts.js` builds them and moves them out of each other's way. Upgrades are in `src/sim/setup.js` (`UPGRADE`, `STEPS`). Both files know how to convert saves of the first version.

## Looks

Everything about how a car looks is in its `look`, a flat record with a few groups (`tone`, `toneFin`, `trim`, `own`, `stickers`). `src/data/custom.js` lists what there is and what it costs (`extras` turns a look into a bill), `src/save.js` compares it with what was paid (`car.got`) and with how the car came (`origin`), which is always free. The pages are in `src/ui/looks.js`.

- One material paints the whole car (`src/car/paint.js`). The vertex attribute `kind` is the material number plus 32 times the number of the panel or wheel (`ZONES` in `custom.js`), plus a fraction for wear. Colours are uniforms, so painting never rebuilds a mesh: only looks outside `SKIN` do.
- `src/car/patterns.js` has the patterns, blends and rim patterns. They are computed from the place on the car, with edges that stay sharp at every distance.
- Stickers are drawn onto one picture per car (`src/car/decals.js`) by `src/car/art.js` and projected from the side, from above, from the front or the rear. Cars without stickers have no such picture. The catalogue is `src/data/stickers.js`; `tools/assets/stickers.mjs` makes the pictures.
- Rivals get patterns, blends and rim colours from their own dice (`dress` in `src/data/field.js`), so their cars and their skill do not depend on it.

## Scanner

0. `src/ui/camera.js` is the camera screen, `lens.js` handles lens, zoom, focus and photos, `shape.js` draws the see-through car. `stack.js` puts photos with different focus together. `tools/dev/camera.mjs` tries it all with a pretend phone.
1. `media.js` reads photos or picks the sharpest pictures of a film.
2. With the mat: `markers.js` finds the printed squares, `camera.js` works out lens and camera places. Without: `free.js` and `solve.js` look for the camera places at which all outlines fit one body; the phone's sensors help if there are any.
3. `net.js` and `mask.js` cut the car out of every picture (outline network, colour of the paper, colours of the car).
4. `hull.js` carves a rough body, `scan.js` finds its axes, `wheels.js` looks for the wheels in a photo straightened onto the side of the car. `finish.js` shows this first look so that the wheels can be checked. The carved body is thrown away afterwards.
5. `fit.js` measures: it changes the numbers of a car as in `src/data/cars.js` (and the places of the cameras) until its outline agrees with the outlines in all pictures. A bonnet scoop is solved together with the rest. The outline of a picture from above hardly shows a tilt, so `above.js` places those pictures by comparing their colours with the other pictures and the left half with the right.
6. `flat.js` lays the measured car out as five flat sheets (sides, top, front, rear), `redraw.js` collects the colour of every place from all pictures, takes away light, shade and shine, and sorts it into a few flat colours: paint, dark, chrome and whatever is printed. For this step `chief.js` cuts the pictures again from the stored photos, sharper than the ones used for measuring. A lighter patch is print only if it ends at a sharp edge. `panes.js` turns the dark patches of the cabin into windows (a pale stripe over the roof is no window), `extras.js` picks rims, scoops, motors and spoilers from the parts of the game.
7. `toy.js` leads steps 5 and 6 and returns the toy: measurements for front, body and rear, a print (the five sheets, packed by `src/car/runs.js`) and a look. `file.js` and `adopt.js` store it, or write a `.toycar` file.

`src/data/toys.js` adds toys to the list of cars, so shapes can be mixed. `src/car/print.js` puts the print on the body, whatever its length. Measurements and look are in the save, prints in IndexedDB under the id of the toy; a car without its print is plain in its paint. Files of the first version, with a photographed skin, can still be opened.

`tests/toy.test.mjs` draws cars with known measurements and checks that they are found again.

`run.js` leads this from the page: one worker (`chief.js`) and a few helpers. Axes here: X forward, Y left, Z up, millimetres.

## Imported models

1. `read.js` tells a file by its first bytes and reads it with the loaders of three.js. It returns plain triangles and materials, and asks nothing from the network.
2. `sort.js` finds out what is what. Wheels: by name, otherwise round pieces low down in the four corners, also when all wheels are one piece. They are cut out, put straight if they were steered, and kept once per axle. The front comes from the names of the pieces. The largest surface called body or paint is the paint. Then `meshoptimizer` thins everything out to about 58,000 triangles, and the measures the game needs are taken (wheelbase, wheel sizes, roof, lamps, exhausts). No three.js scene is needed, so it runs in Node.
3. `model.js` draws the result with the same interface as `src/car/build.js`. Paint is painted by the same material as all cars; every other colour comes from a small table of the model (`M.own` in `src/car/soup.js`). Pictures on a model are shown as they are, or tinted.
4. `colors.js` works out, also for cars imported long ago, which colours a model has, where they are, and which panel every corner belongs to. The record in IndexedDB is never changed by painting, so the original colours are always at hand. The same goes for glass: every corner of it knows its material and whether it belongs to a window or to the cover of a lamp (`panes`). Windows show the colour of the file until `look.glassColor` says otherwise, covers follow `look.own` (`setPanes` in `paint.js`).

An imported car has version 3 in the scan store and drives like the car chosen for it. Which one that is can be changed later (`swapUnder` in `src/save.js`): for a model it is `look.front`, `look.body` and `look.rear`, for a scanned toy `drive` in its entry of `save.toys`. `load` in `model.js` also opens photographed scans of the first version. What a model should look like is in [MODELS.md](MODELS.md); `tests/import.test.mjs` builds small models and checks what is found.

## Saves

`localStorage` holds the game (`src/save.js`), IndexedDB the scans (`src/store.js`). `public/sw.js` keeps what has been loaded, so the installed game starts offline.

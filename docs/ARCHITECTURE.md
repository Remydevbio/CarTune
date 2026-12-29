# How CarTune is built

Plain JavaScript modules, three.js (`three/webgpu`, falls back to WebGL2 by itself), Vite. No framework, no server.

| Folder | What it does |
| --- | --- |
| `src/data` | cars, parts, stages, looks of the landscape, season |
| `src/sim` | physics, track, world, computer drivers, race rules, drift points. No three.js, runs in Node. |
| `src/car` | builds a car mesh from a look (`front`, `body`, `rear`, parts) or from a scan |
| `src/render` | landscape, road, plants, effects, camera, garage |
| `src/scan` | the toy scanner. No three.js, runs in workers and in Node. |
| `src/ui` | screens, race display, scan camera |
| `src/input`, `src/audio` | keyboard, gamepad, touch, tilt; sound made while playing |
| `tools/dev` | helpers for development, `tools/capture` an older stand-alone photo app, `tools/assets` packing of scans |

## Physics

240 steps per second, always the same result for the same input. A body with six degrees of freedom on four sprung wheels; tyre force from combined slip, so throttle, brake and steering share the grip. Axes: x left, y up, z forward, metres. `s` is the way along the track, `d` the distance to the right of its middle. Driving aids only change the steering and the pedals, never the forces.

`tools/dev/laps.mjs` measures the lap times that the season uses (`src/data/par.js`). Run it again after changing physics or stages. `tools/dev/slide.mjs` lets a driver slide round a stage and prints the drift points.

## Scanner

1. `media.js` reads photos or picks the sharpest pictures of a film.
2. With the mat: `markers.js` finds the printed squares, `camera.js` works out lens and camera places. Without: `free.js` and `solve.js` look for the camera places at which all outlines fit one body; the phone's sensors help if there are any.
3. `net.js` and `mask.js` cut the car out of every picture (outline network, colour of the paper, colours of the car).
4. `hull.js` carves the body, `scan.js` finds its axes and makes both sides alike.
5. `bake.js` and `finish.js` simplify it, unfold it and paint it from the pictures. `wheels.js` cuts the wheel arches.
6. `file.js` and `adopt.js` store it (IndexedDB, or a `.toycar` file).

`run.js` leads this from the page: one worker (`chief.js`) and a few helpers. Axes here: X forward, Y left, Z up, millimetres.

## Saves

`localStorage` holds the game (`src/save.js`), IndexedDB the scans (`src/store.js`). `public/sw.js` keeps what has been loaded, so the installed game starts offline.

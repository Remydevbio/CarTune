# CarTune

A car game for the browser: a driving simulation that likes to go sideways. Build your own car from the shapes of 32 others, tune it, or scan a toy car with your phone and drive it.

It runs on PC, Android and iOS from any static web host, can be installed, and is played with keyboard, gamepad or touch screen.

## What is in it

- **32 cars** in five classes. Front, body and rear can be swapped between all of them. Rims, tyres, wings, bumpers, skirts, wide bodies, exhausts, paint, liveries, underglow, and motors that stick out of the bonnet. Parts change how the car drives.
- **15 stages**: ten circuits with laps of about a minute (race track, harbour, airfield, lake road, touge, neon city, canyon, ice, rallycross, coast) and five rally specials of two to three minutes (forest, mountain pass at night, snow, savannah, ash highlands).
- **A season of five years** with races, duels, drift events, laps against the clock and rally specials, plus every stage on its own.
- **Four driving aids**, from "Relaxed", which catches slides for you, to "Bare", which does nothing.
- **The toy scanner**: see below.

## Scanning a toy car

Open *Scan a toy car* in the game. Everything happens on the device; no picture is sent anywhere.

| Way | What you do | Result |
| --- | --- | --- |
| Round the car, with the mat | Print the mat (A4), put the car on it, walk round it. The game takes the pictures by itself. | best |
| Round the car, without the mat | The same on a plain background. | good |
| Nine photos | Front, rear, both sides, top, four corners. | good, less detail |
| Files | Choose a video or photos, for example on a PC. | as above |

Soft, even light and a background in another colour than the car help most. Shiny, chromed or see-through toys are difficult. Afterwards you check where the wheels are, choose a name, the length of the real car and which car's motor and chassis it gets. Scanned cars can be saved as `.toycar` files and moved to another device.

The camera needs a secure page (`https://`), which GitHub Pages is. The first scan downloads about 20 MB.

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Gas, brake | arrows or W, S | triggers |
| Steer | arrows or A, D | left stick |
| Hand brake | space | A |
| Gears by hand | Q, E | X, B |
| Camera | C | Y |
| Back on the road | R | |
| Pause | Esc | Start |

On touch screens: thumb stick, two buttons or tilting, chosen in the settings.

## Running it

Needs Node.js 22 or newer.

```sh
npm install
npm run dev         # http://localhost:5377
npm run dev:phone   # over https on the local network, for trying the camera on a phone
npm test
npm run build       # writes dist/
```

`dist/` works from any folder of any static host. For GitHub Pages, set *Settings > Pages > Source* to *GitHub Actions* once; `.github/workflows/pages.yml` then tests, builds and publishes every push to `main`.

How the code is arranged is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The work of others used here is listed in [public/licences.txt](public/licences.txt).

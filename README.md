# CarTune

A car game for the browser: arcade racing that likes to go sideways, with a full simulation underneath for those who want it. Build your own car from the shapes of 32 others, tune it, scan a toy car with your phone, or bring your own 3D model, and drive it.

It runs on PC, Android and iOS from any static web host, can be installed, and is played with keyboard, gamepad or touch screen.

## Drifting

There is no drift button. Turn in and dab the brake, lift the foot, or floor it in the bend: the tail comes round, and it does not spin. Steering in and more gas give more angle, less of both brings the car back, and the full lock against the slide swings it over to the other side (a *flick*). **Countersteering** holds a slide: steer a little against it with the gas on and the car keeps its angle, more lock makes the angle smaller. The hand brake is there for hairpins, but nothing needs it. Too fast for a bend? Take the foot off and steer: without gas the car turns in hard and slows down by itself.

A slide charges up in three steps: blue, orange, pink. Straighten up and the charge kicks you out of the bend. Sliding, clipping the inside of a bend and brushing walls fill the boost. Chains of slides multiply in drift events; a knock costs the multiplier.

## Tricks

- **360**: draw a full circle with the left stick or the steering thumb. The car spins once round and drives on.
- **180**: half a circle, from top to bottom or back. The car goes on backwards; ask again, or wait a moment, and it comes round. With the brake on it stays turned, which is also the quick way to turn about.

Keys and touch buttons do the same. Tricks give points, coins and some boost, twice as much in the air and less each time the same one is repeated. They belong to the arcade driving.

## What is in it

- **32 cars** in five classes. Front, body and rear can be swapped between all of them. Motors stick out of the bonnet if you like.
- **Paint in many colours**: 31 patterns with outlines, blends from one colour to the next (chameleon, marble, galaxy, oil film), separate colours and finishes for bonnet, roof, doors, wings, bumpers, mirrors and trim, tinted windows and a number plate with your own text.
- **Rims to play with**: 28 designs, others at the back if you want, with coloured borders, lines, inner rings, caps, nuts and patterns; writing and lines on the tyres; neon under the car and in the wheels; coloured tyre smoke.
- **339 stickers**: start numbers, your own words, flames, stripes, beasts, skulls, flags. Tap the car to put one there, drag it, turn it, colour it.
- **More than 120 bolt-on parts in 27 places.** Every place takes its own part, so a splitter, canards, a bull bar and rally lamps go on the same nose. Parts change how the car drives.
- **Ten kinds of upgrades with five steps each**, five for power (engine, turbo, intake and exhaust, electronics, nitro) and five for the car (weight, suspension, brakes, gearbox, tyre rubber).
- **15 stages**: ten circuits with laps of about a minute (race track, harbour, airfield, lake road, touge, neon city, canyon, ice, rallycross, coast) and five rally specials of two to three minutes (forest, mountain pass at night, snow, savannah, ash highlands).
- **Coins** from races and from driving well (slides, flicks, clipped bends, overtaking) buy cars, parts, upgrades and looks. What is bought for a car stays with it, and its original colours are always free.
- **Seven views**, five of them from outside: behind, high, drone, drift, low, bonnet and bumper. Change them while driving with the camera button, a key or the pause menu. A **mirror button** shows the car from the front for as long as it is held.
- **Damage**: dents, scratches, cracked glass, doors and bumpers that hang loose and fall off. A battered car is a little slower and pulls to its bent side, and is repaired after every event. It can be switched off, or set to be only seen.
- **A season of five years** with races, duels, drift events, laps against the clock and rally specials, plus every stage on its own.
- **Rivals in every event**: eight cars in races and rallies, three to beat in drift events and against the clock, one for each star, and others on the road in free drive. They stay around you: they wait when you fall behind and push when you lead.
- **Arcade driving, or a simulation** with full help, a drift aid or none. Times and points are kept apart.
- **The toy scanner and your own 3D models**: see below.

## Scanning a toy car

Open *Scan or import a car* in the game. Everything happens on the device; no picture is sent anywhere.

The game does not paste the photos onto the car. It measures the toy, builds it anew from the same kind of body the other cars have, and draws its paint, stripes, lettering, windows, chrome and wheels in a few clean colours. So a scanned car is a car like any other: it can be painted, tuned, fitted with parts, and its front, body and rear mixed with those of other cars. Small details are left out on purpose.

| Way | What you do | Result |
| --- | --- | --- |
| Round the car, with the mat | Print the mat (A4), put the car on it, walk round it. The game takes the pictures by itself. | best |
| Round the car, without the mat | The same on a plain background. | good |
| Nine photos | Front, rear, both sides, top, four corners. Leave the car where it is and walk round it. | good |
| Files | Choose a video or photos, for example on a PC. | as above |

The camera shows a see-through car at the place and size your toy should have, seen from the right side, and says when to go higher or lower. It keeps you about 30 cm away: closer than that most phones cannot focus, and front and tail are never sharp together. Where the browser allows it (Chrome on Android), the game focuses on the car by itself, there is a focus wheel, and every photo is put together from three with different focus, so that the whole car is sharp. Tapping the picture focuses there. With several lenses on the back of the phone, a button changes between them.

Soft, even light and a background in another colour than the car help most. Shiny, chromed or see-through toys are difficult. Afterwards you check where the wheels are, choose a name, the length of the real car and which car's motor and chassis it gets. Scanned cars can be saved as `.toycar` files and moved to another device.

The camera needs a secure page (`https://`), which GitHub Pages is. The first scan downloads about 20 MB.

## Importing a 3D model

Open *Scan or import a car*, choose *3D model* and open the file, or drop it onto the window on a PC. **`.glb` is the best format**, `.fbx` works too. The file stays on the device.

The game finds the wheels, the paint, the glass and the lamps, thins the model out so that it runs on a phone, and puts it into the garage. Paint, patterns, stickers, windows, every colour of the model, wheels, tyres, ride height, lights, underglow and all upgrades can be changed, and *Original* brings back the colours of the file at any time. Shapes and bolt-on parts of other cars do not fit an imported car.

Motor, weight and grip come from one of the cars of the game, chosen when importing. **It can be changed later** in the workshop under *Motor*, for example when there are more coins: everything else on the car stays, and only the difference to what was paid before is charged. The same goes for scanned toys.

The model needs four wheels that are separate from the body. Names are optional, but `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` and materials called `Body`, `Glass`, `Headlight`, `Taillight` leave nothing to guesswork. [docs/MODELS.md](docs/MODELS.md) has the details and the settings for Blender.

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Gas, brake | arrows or W, S | triggers |
| Steer | arrows or A, D | left stick |
| Hand brake (not needed for drifting) | space | A |
| Boost | shift, N | X, B |
| 360 | F | full circle with the left stick |
| 180 | V | half a circle with the left stick |
| Gears by hand | Q, E | shoulder buttons |
| Next view | C | Y |
| One of the seven views | 1 to 7 | |
| Mirror view, while held | B | LB, or the right stick with gears by hand |
| Back on the road | R | |
| Pause | Esc | Start |

On touch screens: thumb stick, two buttons or tilting, chosen in the settings, and buttons for *Mirror*, *180* and *360* above the pedals.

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

How the code is arranged is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Licence

[MIT](LICENSE). The work of others that comes with the game (typeface, landscape scans, sticker pictures by the artists of [game-icons.net](https://game-icons.net), libraries, the outline network) keeps its own licence, listed in [public/licences.txt](public/licences.txt).

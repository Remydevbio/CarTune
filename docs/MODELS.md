# Making a car model for CarTune

The game reads **`.glb`** (best) and **`.fbx`**. A `.glb` file holds everything in one file: shape, names, metal, gloss and see-through glass. It cannot read `.blend` files, and it does not take `.obj`, which loses most of the materials.

## What the model needs

- **Four wheels, separate from the body**, standing at the corners. Each may have any number of parts (tyre, rim, spokes, hub). They can also be one single piece, as long as the four do not touch.
- **Just the car.** No studio floor, lights or background. A floor is left out if it is wider than the car, but it is better not to export it.

Size and direction do not matter much: a model that is not between 2.4 and 7.5 m long is brought to 4.4 m, and the length can be changed when importing.

## Names that help

Everything works without names too, but then the game has to guess. Capitals, underscores and numbers such as `.001` do not matter.

| What | Name of the object |
| --- | --- |
| Wheels | `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` (as an empty with the parts below it, or as one object) |
| Tyre | contains `Tire` or `Tyre`: its colour is kept when other rims are fitted |
| Brake calipers | contains `Caliper`: they do not turn with the wheel |
| Ends of the exhaust | contains `Exhaust` and `Tip`: smoke and flames come out there |
| Front and rear | words such as `Hood`, `Headlight`, `Front`, `Trunk`, `Taillight`, `Rear` tell where the nose is |

| What | Name of the material |
| --- | --- |
| Paint that can be changed in the workshop | contains `Body` or `Paint` |
| Windows | contains `Glass`, or has an alpha below 0.93. The colour of the glass is kept, clear or coloured |
| Clear covers of lamps | see-through too, on an object or with a material called `Headlight`, `Taillight`, `Lamp` or `Light`. They stay clear when the windows get another colour |
| Lamps | contains `Headlight` or `Taillight`: they light up. Without them the game puts a light at each corner |
| All others | any name. Colour, metal, roughness and clear coat are kept |

Use **one plain colour for the paint**, not a picture. A body with a picture on it is shown as it is and can only be tinted. Every other colour of the model can be changed in the workshop too, under the name of its material, and *Original* always brings the colour of the file back. Panels that are separate objects (see below) can get a colour of their own.

## Parts that come off in a crash

Every imported car gets dents, scratches and cracked glass. Parts that are **separate objects** with one of these names can also hang loose and fall off. Which side a part is on is read from its place, so `Door` for both doors in one object works too.

| Part | The name contains |
| --- | --- |
| Bonnet, boot lid | `Hood` or `Bonnet`; `Trunk`, `Boot`, `Tailgate` or `Hatch` |
| Doors | `Door` (two or four) |
| Bumpers | `Bumper` or `Fascia` |
| Front and rear wings of the body | `Fender` or `Quarterpanel` |
| Mirrors, lamps | `Mirror`; `Headlight`, `Taillight` |
| Aero parts | `Splitter` or `Lip`, `Skirt`, `Diffuser`, `Spoiler` or `Wing` |
| Others | `Scoop`, `Exhaust`, `Bullbar`, `Roofrack` |

Something that should be seen when a panel is gone gets `Under`, `Inner` or `Behind` in its name (`Under_Hood_Engine`). Without it the game puts a dark surface there. Things called `Interior`, `Seat`, `Dash`, `Liner`, `Well` or `Axle` always stay on the car.

Two scripts help with this:

- [`tools/blender/damage_parts.py`](../tools/blender/damage_parts.py) works in Blender. It cuts a body in one piece into bonnet, boot lid, doors, bumpers and wings from a few measures, makes lamps out of the skin of the body, and puts a beam and a radiator behind the bumpers.
- [`tools/blender/check_damage_parts.py`](../tools/blender/check_damage_parts.py) needs only Python: `python3 check_damage_parts.py car.glb` lists the parts the game will find and what is missing.

Cars that were imported before version 0.5 get dents and scratches. Import the file again to get its parts. Clear lamp covers of cars imported before version 0.7.2 take the colour of the windows until the file is imported again.

## Export from Blender

*File > Export > glTF 2.0*

- Format: **glTF Binary (.glb)**
- Transform: **+Y Up** on
- Data > Mesh: **Apply Modifiers** on, **Normals** on
- Data > Compression (Draco): **off**
- Lights and cameras off. With *Selected Objects* only the car is exported.

For `.fbx`, the settings Blender starts with are fine.

## Triangles

The game draws a car with up to about 58,000 triangles (44,000 for the body, 3,600 per wheel) and thins out anything finer by itself. A model below that is used as it is. Models with several hundred thousand triangles take longer to import and can be too much for a phone; export a lighter version then.

## In the game

*Scan or import a car > 3D model > Open a 3D model*. Check the car, turn it round with *The nose is at the other end* if needed, choose name, length and the car whose motor and chassis it gets. In the garage it can be saved as a `.toycar` file for another device.

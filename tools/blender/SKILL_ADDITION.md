# What to add to the Blender car skill

With this, every new model comes with doors, bonnet, boot lid and bumpers that CarTune can bend, hang loose and lose in a crash.

1. Copy `cut_panels.py` from this folder into the `scripts` folder of the skill.
2. Paste the block below into `SKILL.md`, at the end of step 3 (after "Export BEFORE adding studio lighting").

---

- **Breakable panels for CarTune:** The game bends, opens and tears off parts that are **separate objects with known names**. Do not model the panels one by one. Finish `Body_Shell` as one piece, then cut it with [cut_panels.py](./scripts/cut_panels.py), so that the panels keep the exact curve of the body.
  - **When:** after mirror, subsurf, all boolean cut-outs and the applied edge split, and **before** `export_clean_assets`. Never subdivide or boolean the body afterwards.
  - **How** (all in metres, +Y forward, read off the finished car):
    ```python
    from cut_panels import cut_all_panels
    panels = cut_all_panels(
        body,                                   # the finished Body_Shell
        front_axle=1.455, rear_axle=-1.33,      # Y of the axles
        wheel_front=0.38, wheel_rear=0.42,      # tyre radii
        cowl=0.70,                              # Y of the foot of the windscreen
        deck=-1.30,                             # Y where the boot lid begins behind the rear window (None: no boot lid)
        waist=0.86, sill=0.36,                  # upper edge of the door (below the side window) and lower edge
        nose_line=0.66, tail_line=0.72)         # upper edges of the bumpers (below the lamps)
    ```
    It creates `Hood`, `Trunk`, `Door_L`, `Door_R`, `Bumper_Front` and `Bumper_Rear` with a 4 mm shut line, in the material and collection of the body. For a car with other doors pass `door=(y_rear, y_front)`, or call `cut_panel` yourself.
  - **Name everything else that can break off as its own object**, one per side: `Mirror_L`, `Mirror_R`, `Splitter_Front`, `Skirt_L`, `Skirt_R`, `Diffuser`, `Spoiler`, `Hood_Scoop`, `Exhaust_L`, `Exhaust_R`, `Headlight_L`, `Headlight_R`, `Taillight_L`, `Taillight_R`, and if they are separate, `Fender_FL`, `Fender_FR`, `Fender_RL`, `Fender_RR`. Four-door cars: `Door_FL`, `Door_FR`, `Door_RL`, `Door_RR`.
  - **What lies behind a panel** and is to be seen when it is gone gets `Under_`, `Inner_` or `Behind_` in front: `Under_Hood_Engine`, `Inner_Door_L`. Without it the game puts a dark surface there.
  - **Do not join** these objects with the body or with each other. Words such as `Interior`, `Seat`, `Dash`, `Liner`, `Well` and `Axle` mean "stays on the car".
  - Panels need no thickness, no hinges and no extra triangles. The game bends the metal itself.

---

3. Paste this line into the list of step 5 (visual inspection):

---

5. **Panels:** `Hood`, `Trunk`, `Door_L`, `Door_R`, `Bumper_Front` and `Bumper_Rear` exist, none is empty, left and right match, the shut lines run cleanly round each panel, and no panel cuts into a lamp, a window or a wheel arch. If one does, change the measures and cut again from the uncut body.

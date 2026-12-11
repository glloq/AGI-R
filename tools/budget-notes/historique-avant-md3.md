# Historique du plafond avant MD-3 (docs/80)

Commentaire de `tools/bundle-budget.mjs` jusqu'au 2026-12-11, gardé tel quel. Depuis MD-3, le plafond est un palier fixé par greg et chaque écart de plus de 1,5 ko a sa note dans ce dossier.

Ceilings of the game page, in kB gzip. `target` is the DP8 goal (350 kB of initial JS); `ceiling`
is the measure of the last lot, so that no change makes the game heavier without saying so:
lower it when a lot makes the game lighter, never raise it without an ADR.
394 → 401: ADR 0127 (gestures and moods of R-01 merged into the game).
401 → 404: ADR 0128 (comic mode: outline and flat tones, in every room).
404 → 405: ADR 0130 (schema and wiring of the floor lines, +1 kB, merged after the comic mode).
405 → 411: ADR 0133 (movement physics of ADR 0132: materials, balance at edges, block dynamics, hull reactions).
411 → 412: ADR 0139 (ventilation ducts of the floor plan, PL-10: schema v63, robot view held in a duct).
411.7 measured with the pipe tees of lot C4 (ADR 0140) and PL-11, ceiling unchanged.
412 → 405: lot OP-1 (docs/61), the terminals' engine loaded only for a visit that has programs (404.1 measured).
405 → 416: ADR 0148 (workshop capsule of R-01: schema v74, start, recharge; its drawing loads on demand), merged before OP-1.
416 → 408: OP-1 and the capsule together (407.6 measured).
FP-1 (parametric forms, schema v76) measured with them.
408 → 409: lot GR-4 (docs/61), ink at the foot of walls and objects, outline thinner with the distance (+0.8).
409 → 410: lots GR-5a to GR-5d (docs/61), black dark rooms, LEDs of R-01, light through openings (410.0 measured with FP-1).
410 → 411: main at 410.1 after PR 40; lot OP-5 (docs/61), each view built in its profile, the editor's reflections
  after its first frame (410.3), GR-7 (ink in the corners of the rooms and under the ceiling) measured with it (410.6).
411 → 412: ADR 0150 (folded head of the compact tank, robot view out of a front-opening start capsule; 411.2 measured).
Lot EX-5 (docs/63), shared poster atlas and fixed posters merged in one draw call, measured with it (412.0), ceiling unchanged.
412 → 414: lots VR-1 and VR-2 (docs/69), head dial, vertical zoom, controls shown by the level's
  capabilities (+1.1; the PC keys of the robot view load on demand, 0.5 ko out of the start); 413.1 measured
  with EX-5.
414 → 411: the robot view controls (photo column, head dial) load at the first robot view (411.0 measured).
411 → 412: lot EX-6 (docs/63), pictures of the library and imported ones in the poster atlas, reduced to
  their size in the world, on pages of 16 (411.1 measured).
412 → 410: ADR 0151 (pushed blocks that pivot, docs/70); the blocks and weight plates become a family
  loaded only for a visit that has them (409.3 measured).
410 → 403: lot OP-6 (docs/61), the engine of animations and reactions is a family loaded on demand
  (401.9 measured).
403 → 392: lot OP-7 (docs/61), 70 decor objects of the kit never used by the campaign go to three
  decor lots loaded on demand (390.5 measured).
392 → 393: lot GR-11 (docs/61 § 10), dark ducts lit at their mouths, read from the room's
  entities rather than the duct module (392.2 measured).
393 → 394: GR-11 with TF-2 (animated terminal face) on main (393.3 measured).
394 → 395: lot GR-12 (docs/61 § 11), the light kept on its storey and the storey above cut away
  (394.1 measured; the editor's storey module is not loaded).
395 → 396: lot Z-2 (docs/72), the face of ZIA on the screens of the kit (395.3 measured; greg
  2026-12-10: the game may grow towards 1 MB while his old PC keeps up).
396 → 397: lot Z-3 (docs/72), the reach of ZIA read every frame; her box itself loads on demand
  (395.9 measured).
397 → 398: lots ES-1, ES-2 (docs/74), the stairs drawn as one skin, human steps and open
  undersides in the terrain (396.9 measured).
398 → 400: atelier Sons (docs/76, SO-1; greg 2026-12-10, answer 152: raise the ceiling), the
  bounded audio player, reach and walls, sound settings in the schema (398.1 measured).
400 → 401: lot P-2 (docs/73), moving platforms through several points (routes played as clips,
  their schema and their save; 400.2 measured).
401 → 402: lot AF-3 (docs/77), paper and poster layouts painted in the shared atlas, two more
  system fonts (401.3 measured; greg 2026-12-10: the game may grow while his old PC keeps up).
402 → 403: lot P-2b (docs/73, greg answers 210–212), speed and wait at each point, objects
  carried by a moving platform, on top of the posters' common atlas of main (402.5 measured after AF-3 and AF-4).
403 → 404: lot P-3 (docs/73, greg answers 131, 133), traps that fall and come back, holes into
  the dark drawn black, the fall back to the last safe place (403.7 measured).
404 → 407: lots HJ-1 to HJ-4 (docs/79), the lamp's boost and its heat, the player's corner
  (battery, gear, charge and low battery in the view), the keys of greg's new controls; the
  gear's panel, the help and the battery detail load on the first click (406.5 measured).

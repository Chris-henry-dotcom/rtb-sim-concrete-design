# _v3/world: the shared realism library (V3W)

Files: `v3world.js` (the library, plain script), `v3loaders.js` (GLTFLoader of three r160, bound to the page's THREE,
loaded by v3world.js in the background on the first model request), `v3world.esm.js` (standalone ES build of both).
Assets: `../models/*.glb` (people, furniture; licences in ../models/LICENSES.md), `../tex/*.jpg` (CC0 photo textures;
../tex/LICENSES.md). Build tools (not shipped): `fix/v3/world/` (build.sh, textures.sh, convert.mjs).
Checks: `node fix/qa/v3w-models.mjs` (scale, same THREE, shots), `node fix/qa/v3w-footing.mjs` (footing lab shots).

## Loading
- In a lab (lab.js exports `window.__eng`): add ONE line after design.js: `<script src="../_v3/world/v3world.js"></script>`.
  It makes `window.V3W` from `window.__eng.R` (checked: REVISION 160, 416 exports, `lab.sc instanceof R.Scene`).
  A second copy of three breaks materials, so the library never imports three itself.
- A page with its own three as a global: `window.__V3_THREE = THREE` before the script tag, or afterwards
  `const V3W = window.V3WorldFor(THREE, { dirty: () => renderOnce() })`.
- An ES module page (the HOME intro): `import createV3W from '../_v3/world/v3world.esm.js'; const V3W = createV3W(THREE, { dirty })`.
  No bare imports inside: THREE is a parameter. `base` (URL of _v3/) is taken from the module URL; pass `{ base }` to override.
- `dirty` is called whenever a texture or a model arrives, so a page that renders on demand can draw a frame. In the labs
  it sets `__eng.lab.dirty = true` by itself.
- Nothing heavy loads with the script: textures load when a material is first made, models when first asked for.
  Call `V3W.preload()` after `lab.start()` to warm people, furniture and the loader in idle time.

## People and furniture (true scale, metres, feet on y = 0)
| call | gives |
|---|---|
| `V3W.person(kind, pose)` → Promise of a Group | kind: `woman_suit`, `man_suit`, `man_casual`, `woman_casual`, `builder` (hard hat, tool belt); pose `'stand'` (default) or `'sit'` (thighs level, feet on the floor, pelvis at 0.52 m: made for a seat about 0.45 m high, not measured on a chair). Faces +Z, origin on the floor under the pelvis. `userData.height`. Static baked meshes: clone and place freely. 7 to 10 k triangles each. |
| `V3W.furniture(kind)` → Promise of a Group | `table` (1.13 x 0.80 x 0.71), `desk` (school desk), `chair` (school chair), `plastic_chair`, `shelf` (1.10 x 2.14 x 0.50), `sofa` (1.81 long). Centred, standing on y = 0. `userData.size` [x, y, z]. |
| `V3W.liveLoad(group, rect, density, opts)` → Promise of the new Group | rect `{ x0, x1, z0, z1, y }` (the floor's top), density 0 to 1 (0.5 a normal room). Seeded (`opts.seed`), no overlaps, `opts.avoid` rects (columns), `opts.sets` / `opts.standing` exact counts, `opts.people` kinds. Tables or desks with chairs and seated people, standing people, a shelf at the back edge, a sofa when crowded. `group.userData.live = { people, furniture }`. |
| `V3W.preload({ models, textures })` | background warm up |
Every object carries `userData.v2 = true` (the footing lab's prop hider skips those) and casts shadows: the floor they stand on needs `receiveShadow = true`, or their shadows land on the floor below.
`woman_suit` is Rocketbox f014, the same avatar as the sign language interpreter, so liveLoad's default mix leaves her out (man_suit, woman_casual, man_casual); with three kinds the same figure repeats in a crowd.
The loader reads 66 names of THREE (fix/v3/world/three-names.txt): checked against the labs' r160 (`node fix/qa/v3w-models.mjs`); check them against any other three before use.

## Materials (MeshStandardMaterial with world space photo textures, no UVs needed)
| call | look |
|---|---|
| `V3W.mat.concrete({ marks, tone })` | cast concrete: pores, tonal patches; side faces with `'pour'` lines and runs (default), `'boards'` (formwork board marks) or `'none'`. `userData.u.uOff` (Vector3): set it to the member's movement so the texture travels with it. |
| `V3W.mat.soil(kind)` | `'site'` grey brown site soil, `'gravel'`, `'fill'` loose backfill, `'blinding'` lean concrete |
| `V3W.mat.strata({ top, d1, d2 })` | soil cross section by depth: topsoil to d1 (0.32 m), clay with thin bedding lines to d2 (1.95 m), gravelly layer below. For cut faces and excavation walls. Uniforms in `userData.u`: `uPad` (x centre, half width, settlement, base y): the layers dip under a footing that settles and a darker compressed bulb grows; `uCut` (z of the section plane, extra half width, depth below the base, height above the base): the section stays open where the footing stands in it. |
| `V3W.mat.steel()` | rusty ribbed steel (object space, so bars can move) |
| `V3W.mat.rubble()` | broken concrete with aggregate (object space) |
| `V3W.mat.wire()` | tie wire |
| `V3W.tex(name)` | a texture of ../tex/ (repeat wrapping, sRGB) |

## Geometry
| call | gives |
|---|---|
| `V3W.castBlock(x0, x1, y0, y1, z0, z1, { cell, amp, round, seed })` | BufferGeometry in world coordinates: faces a few mm uneven, wobbly chipped arrises. Deterministic for a seed. |
| `V3W.pit({ x0, x1, z0, z1, y0, y1, sides: 'lrbf', batter, rough, seed, material })` | Group: rough battered soil walls (rims pinned to the rectangle so they meet the ground hole) and an uneven floor |
| `V3W.patch(x0, x1, z0, z1, y, { amp, cell, seed })` | uneven horizontal surface (blinding top, pit floor) |
| `V3W.heap({ x0, x1, z0, z1, y0, h, slope: 'back' or 'heap', seed })` | lumpy loose soil: backfill against a wall, or a spoil heap |
| `V3W.rebar(a, b, dia, { draw })`, `V3W.barGeometry(dia, L, draw)` | ribbed bar from a to b (Vector3), dia in mm; `draw` = drawn diameter factor (the labs draw bars at 2 x) |
| `V3W.link(w, d, dia, { draw })` | closed link in the XZ plane with 135 degree hooks |
| `V3W.ties(points, r)` | tie wire at bar crossings (one InstancedMesh) |

## Failure library (target: owner image 17, a tested beam)
`plane = { o, u, v, n }`: a point on the face, two unit vectors in it, the outward normal.
| call | gives |
|---|---|
| `V3W.crack({ plane, from: [u, v], angle, length, width, branches, wander, seed })` | Mesh: a wandering crack, widest near its start, tapering to nothing, with thinner branches. `mesh.userData.grow(t)` shows the first t (0 to 1) so it can grow with the event. Dark core, lighter chipped edge. Put it only on a visible concrete face. |
| `V3W.spall({ plane, center: [u, v], size: [w, h], seed })` | Mesh: jagged patch of broken aggregate where the cover came off, shadowed under its upper lip; draw the real bars and links over it |
| `V3W.rubble({ n, size: [min, max], spread, seed })` | Group of broken pieces lying on y = 0 |

## Split section (owner ref 18, the intro's cut beam; used by the column, beam and slab failure events)
| call | gives |
|---|---|
| `V3W.split(src, o)` → handle | the member opens in two along a plane: the front half slides away (and fades), the back half shows a rough cut face with aggregate, the cage stays where it is. `src`: a `Box3` in the frame of `o.parent`, or an Object3D (its world box, parent = the scene). `o`: `axis` 'x' 'y' 'z' (normal of the cut, default 'z'), `at` (cut coordinate, default the centre), `dir` (+1: the half on the + side moves along +axis), `gap` (slide, m), `parent`, `concrete` (options of `V3W.mat.concrete`, so the halves match the member: same `key` = the same material), `material` (a ready material instead), `cut` / `cutSize` (cut face material or its stone size, m), `hide` ([objects] hidden while open: the member's own concrete, its crack group), `fade` (default true), `rough` (cut face relief, m), `seed`. |
| `handle.open(u)` | halves at slide fraction u (0 to 1, eased); hides the `hide` objects by camera layers (their `visible` flags stay the lab's) |
| `handle.deform(fn)` | bends both halves from their rest shape: `fn(x, y, z)` → `[dx, dy, dz]` (the beam's sag, the slab's fold, the column's shortening); call it inside the animation only |
| `handle.update()` | hides children added to the `hide` objects since (flakes, cracks made during the event) |
| `handle.plane(lift)` | the back half's cut face as a `plane` for `V3W.crack` / `V3W.spall` |
| `handle.close()`, `handle.dispose()` | the member comes back; dispose also removes the halves (the labs call it on the next rebuild, Replay, Reset, or See inside) |
Nothing runs per frame at rest: the halves are static meshes once the event ends.
`V3W.mat.cut({ key, size })`: the cut face (world space): coarse crushed aggregate (grey, brown, white, dark stones) and finer stones in a sandy mortar with air voids; far away it blends to an even grey (no shimmer).

## Adopting it in another lab (what the footing lab 5XdSmlVsMxi does)
- index.html: one line after design.js: `<script src="../_v3/world/v3world.js"></script>`. Every use is behind `var W = window.V3W || null`, so the lab still runs without it.
- v2scene.js: context storeys use `V3W.mat.concrete` (opaque, no edge lines); the member's unit boxes are replaced by `V3W.castBlock` geometry (same position and scale, see `roughen()`); the pit is `V3W.pit` + `V3W.heap`; the engine's soil blocks (`userData.part === 'soil'`) get `V3W.mat.strata()` (`restyleGround()`); `syncSoil()` (run after the engine's place()) feeds the settlement to the soil shader and makes the concrete texture travel with the pad.
- v2look.js: the concrete materials come from `V3W.mat.concrete`, See inside is the same concrete at 0.32 opacity, the steel shader reads `steel_rust`, the cage gets `V3W.ties` and `V3W.link`.
- Give every group you add `userData.v2 = true`. Set `lab.dirty = true` after anything asynchronous (the library does it for its own loads).
- Bars are still drawn at 2 x their diameter in the labs (an earlier owner rule, `DRAW` in v2look.js): pass `{ draw: 2 }`.

## Site ground in the labs
The engine's site ground uses `tex/ground.jpg` + `tex/groundB.jpg` (bump) and the soil blocks use `tex/strata.jpg`: all three
are swapped in every lab for the new grey brown soil (copies of ../tex/soil_site.jpg, soil_site_h.jpg, soil_strata.jpg).

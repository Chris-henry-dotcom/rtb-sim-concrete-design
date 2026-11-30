# v3 UI kit (BDCBD501, every lab page and HOME)

The shared shell of fix/v3/SPEC-v3.md sections 1, 2, 3 and 5, with the owner's slim rail (steer 23 Nov 04:34Z).
Files: `v3kit.css`, `v3kit.js` (this folder). Tests of the pure part: `node --test fix/v3/v3kit.test.mjs`.
Reference adoption: the column lab, `6GIjRVXDcNR/v3.js` (copy it).

## Layout (1600 x 900 #stage; HOME draws the same shell scaled 1.2 on its 1920 x 1080 #ui)
| part | where |
|---|---|
| rail `#v3rail` | x 0..210, full height, rows 30 px, 13 px text; the current lab is open (its tasks and every task's steps); every other lab and Course intro (Unit 1 to 4) open with their chevron |
| signer `#sign` | docked at the rail bottom, 210 x 190 (the engine's 4:3 render fitted with object-fit) |
| title bar | the engine's `#bar` restyled: x 210..1600, h 52, lab name + CC, sound, sign |
| safe area | `lab.safe()` = {x0 226, y0 64, x1 1230, y1 820}: the cameras frame into it, lab.js centres the view on it |
| Back / Next `#v3nav` | x 226, y 836, h 44 |
| card `#v3card` | x 1250..1584, y 68, navy: "Step n of m", one sentence, the current step's controls, green Test, result line + Why, tool icons |
| drawers | right 366 (x ..1234), y 68: formulas (`#fx`), capacity (`#read`), section (`#v3sec`), why card (`#why`) |
| captions `#cap` | bottom centre of the view, top 772 |

Hidden by the kit (kept in the DOM, handlers intact): `#bHome #pills #bBack #bNext #prompt #rail` (tool column; See inside and
Start again are clicked through it) `#banner #ulg #dl #flash`, the V2Kit practice intro card (`.v2k-ovl`), and inside the card
the V2Kit panel's task head, given line, check list, other steps and footer. Dimension lines (`#v2ui .v2k-dims`) and level
markers (`[data-v2kind=level]`) show only for 2.5 s after a change.

## Include (after the lab's own scripts, last)
```html
<link rel="stylesheet" href="../_v3/kit/v3kit.css">          <!-- after v2kit/v2kit.css -->
<script src="../_v3/kit/v3kit.js"></script><script src="v3.js"></script>   <!-- after v2qa.js -->
```

## API
`V3.lab(cfg)` once per lab page (returns `{tick, target, rail, card, nav, model, toggle, live, goLab}`, also `V3.cur`):
| cfg | default | use |
|---|---|---|
| `slot` | `lab.cfg.id` | 'S4'; the hook bus is `window['__' + slot]` |
| `tasks` | `lab.steps[i].t` | short rail names of the engine steps (tasks), 2 to 4 words |
| `steps` | none | `(taskIndex, sub) => {name, doing, target, inside}`; or an array by task index; or an object by sub step id. `sub` = {id, index, n} (V2Kit step); `name` for the rail, `doing` = ONE sentence, verb first; `target` = `() => Object3D | Box3 | [Object3D] | {src, kind, at, r, grow, opacity, xray, each, rim}`; `inside` = See inside on (true) or off (false) when the step opens |
| `panel` | `S.v2ui.panel()` or `S.v2.panel.panel()` | the V2Kit panel api; its element is moved into the card |
| `controls` | none | `(el, taskIndex) => ...` own controls for a lab without a V2Kit panel (beam today) |
| `test` | `S.test()` | the green Test |
| `result` | the last banner's name | `() => {ok, text} or null`: the line after Test. Give the lab's R1 source (S4: `S.v2ui.result()` from `testCheck()`) |
| `compare`, `compareOn` | the panel's Compare link | the compare icon |
| `section` | the first `.v2sec` | element shown in the section drawer |
| `busy` | `lab.busy / lab.locked / S.ui.busy` | extra busy test (Test disabled, target hidden) |

- `V3.target(src, opts)` / `V3.target(null)`: the static green target (#2f9e44, opacity 0.35, dark dotted rim). `kind: 'box'`
  (skin on the part) or `'disc'` (flat disc, `at: 'top' | 'floor'`); `xray: true` draws it through the concrete (bars, links);
  `each: true` with an array = one skin per object (each bar). Usually you give `steps().target` and the kit keeps it in
  step (rebuilds only when the box changes, hides it while busy, `S.ui.failed` or finished).
- Next: the panel's next step, else the engine's `#bNext` (next task, or Finish through design.js's Done gate), and after
  Finish `lab.nextAct()`. Back: the panel's previous step, else `#bBack`. Rail: a task row = `lab.goStep(i)`, a step row =
  `panel.goToStep(i, true)` (another task's step: goStep, then the step), a lab row = `V3.cur.goLab(key)`: `sessionStorage
  bd5_v3_go` on the top window (+ `bd5_v3_at` {task, step} for a row of another lab) + `lab.home()`; HOME takes the key on
  load and opens that lab's door (`BB_Home_GoT<n>P`; standalone: the lab's WebObject folder), the lab takes the task and
  step. Course intro rows (`INTRO_PLAN`, Unit 1 to 4) open HOME's intro at that unit (`cfg.introUnit(n)`, V3Intro.unit).
  Verified 23 Nov under fix/qa/lms.html: column to slab task 2 step 2, column to building task 2 step 3
  (fix/qa/cloud-kit-rail.mjs).
- `lab.banner` is wrapped (the banner is hidden; its name feeds the default result line); `lab.why` is wrapped (the why card
  opens from the result line's Why button, Escape closes).
- `V3.home({host, title, go(n), intro(), introOpen(), introNext(), introBack(), introUnit(n), introUnitNow(), nextLab()})`:
  HOME shell (see HOME's `v3kit` blocks). Its title bar pause and the intro's own pause are kept as one (HOME glue,
  event `v3intro:pause`).
- `V3.introDue()` / `V3.introDone()`: the course intro once per launch (`sessionStorage bd5_v3_intro` on the top window).
- `V3.util`: LABS (HOME order, rail names), safe(), nextMove, backMove, nextLabel, railRows, setJump, takeJump (pure, tested).
- Loading board (`v3load.js`, first in the head): puts the six lab board up at once and fades it when the lab is ready
  and quiet (no three loads in flight, 1.2 s with no new asset). The slab and the building (`live` in its LABS) also wait
  for their people and furniture: V3W.liveLoad / person / furniture are counted while in flight; `V3Load.wait(promise)`
  for anything else. Gives up 12 s after V3.lab (20 s while people are coming, 40 s from the page start). It also lists
  every audio that plays (`window.__v3media`) so the pause holds a clip a lab starts before the kit loads.

## Adopting a lab (about 30 minutes; the column did exactly this)
1. index.html: the two includes above; fix the old start card title if it is stale.
2. `<id>/v3.js`: `V3.lab({tasks, steps, result})` with one sentence per step and a target per step (S4 targets: the slab
   above for the load, each bar, one link, the whole column).
3. v2scene.js: replace the `1180` panel edge with `sf.x1` (frame and the level markers) and lift the camera presets so the
   member's foot stays above y 760 (the caption is at 772, Back/Next at 836).
4. v2ui.js: no practice intro card when the kit is on (`if (!window.V3 && ...) openIntro()`), `fit()` returns when
   `window.V3` (no phone layout in the card), and export `S.v2ui.result()` from the lab's `testCheck()` (R1).
5. design.js: `CUES.avoid([..., '#v3card', '#v3rail'])` where the lab uses cues.js.
6. Check: node --check, `node --test fix/v3/v3kit.test.mjs`, check-style 0 hits, screenshots at rest / step 2 / failed /
   See inside.

Per slot today: S1 `6AeBzkHLeBG` 3 tasks with one panel step each (the rail lists the tasks, the card says the task
name); S5 `5XdSmlVsMxi` 2 tasks, 3 steps (size, thickness, bars); S2 `633lajFJhkG` 2 tasks, 2 steps; S6 `65NZSCWwIcn`
3 tasks, 5 steps (slab, beams, columns, footings, test); S3 `6hxzl3Sm0FS` (beam) has no V2Kit panel: use `controls(el)`
and `test`. S5's v2scene.js has the same two `1180` literals as S4 had.

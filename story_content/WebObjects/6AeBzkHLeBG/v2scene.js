/* BDCBD501 S1 loads and reactions lab v2: the beam inside its building (V2-09). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Uses only window.__S1. OUR beam is a first floor beam of the classroom block (Task 32 context) spanning between two
   ground floor columns: A pin, B roller as drawn in the lesson. Context ghosted (light, low contrast, no labels): the
   columns continue to the floor above, cross beams run back from each column head with break ends, the floor slab
   behind our beam, the floor above (+7.000) with its beam and slab, footings under the ground. Level markers beside
   the right column: +0.000, +3.500, +7.000 (storey height 3.5 m, to confirm). Camera framed from the footings to the
   floor above; reframes when the span changes (design.js ui.reframe). */
(function () {
  'use strict';
  var S = window.__S1; if (!S) { console.error('v2scene.js: design.js missing'); return; }
  var R = S.R, U = S.U, E = S.E, I = S.I, G = S.geo, X = S.X0, st = S.st, ui = S.ui;
  S.v2 = S.v2 || {};
  S.X.quiet = true; // V2-01 / V2-03: no cues, no permanent pills, no load path at rest (design.js reads this flag)
  var STOREY = 3.5, COL = 0.3, SLAB = 0.15, XB = window.V3W ? 3.6 : 2.4; // m; XB = how far the cross beams and the slab run back (−z)
  var gCtx = new R.Group(); gCtx.name = 'v2ctx'; S.groups.root.add(gCtx);
  var W = window.V3W || null, REAL = !!W; // v3: a real concrete frame under construction, not glass ghosts (owner 23 Nov)
  var ghost = new R.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.9, transparent: true, opacity: 0.3, depthWrite: false });
  if (REAL) ghost = W.mat.concrete({ marks: 'boards', tone: 1.42, key: 's1ctx' });
  var own = [];
  function cast(x0, x1, y0, y1, z0, z1, seed) { // imperfect cast concrete block in world coordinates
    var g = W.castBlock(x0, x1, y0, y1, z0, z1, { cell: 0.12, amp: 0.004, round: 0.012, seed: seed }); own.push(g);
    var m = new R.Mesh(g, ghost); m.castShadow = m.receiveShadow = true; gCtx.add(m); return m;
  }
  var ghostLine = 0x9aa5b1;
  function box(w, h, d, x, y, z) { var m = new R.Mesh(new R.BoxGeometry(w, h, d), ghost); m.position.set(x, y, z); m.renderOrder = 1; gCtx.add(m); return m; }
  function zig(a, b, n, amp, axis) { // break line: zigzag from a to b (Vector3), across the cut face
    var pts = [], i;
    for (i = 0; i <= n; i++) {
      var t = i / n, p = a.clone().lerp(b, t);
      if (i > 0 && i < n) p[axis] += (i % 2 ? 1 : -1) * amp;
      pts.push(p);
    }
    U.into(gCtx, function () { E.cn(pts, ghostLine); });
  }
  function buildReal() {
    // the first floor of a building under construction: the ground floor columns go on up as short stubs with their
    // starter bars out of the top (image 09), cross beams run back from each column head; the floor slab behind our
    // beam and everything on it ride the beam (v3loads.js). No floor above: the camera looks down onto the floor.
    gCtx.children.slice().forEach(function (o) { gCtx.remove(o); }); own.forEach(function (g) { g.dispose(); }); own = [];
    var L = st.L, top = G.TOP, h = COL / 2, stub = 0.9, steel = S.v2.look && S.v2.look.MAT ? S.v2.look.MAT.steel : W.mat.steel();
    [X(0), X(L)].forEach(function (x, i) {
      cast(x - h, x + h, top, top + stub, -h, h, 11 + i);                                  // column stub above the floor
      cast(x - 0.125, x + 0.125, top - G.H, top - 0.002, -B2() - XB, -B2(), 21 + i);        // cross beam running back
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (q, k) {                     // starter bars Y16 (drawn 2 x)
        var bx = x + q[0] * (h - 0.06), bz = q[1] * (h - 0.06);
        var b = W.rebar(I(bx, top + stub - 0.05, bz), I(bx + q[0] * 0.01, top + stub + 0.75 + 0.04 * k, bz + q[1] * 0.01), 16, { draw: 2, material: steel });
        b.userData.v2 = true; gCtx.add(b);
      });
    });
    U.dirty = true;
  }
  function build() {
    if (REAL) { buildReal(); return; }
    U.clear(gCtx);
    var L = st.L, xa = X(0), xb = X(L), top = G.TOP, y2 = top + STOREY;
    [xa, xb].forEach(function (x) {
      box(COL, STOREY - G.H, COL, x, top + (STOREY - G.H) / 2, 0);                   // column above, to the floor beam above
      box(1.2, 0.4, 1.2, x, -0.45, 0);                                                // footing under the ground
      box(COL, 0.35, COL, x, -0.08, 0);                                               // column stub into the footing
      box(0.25, G.H, XB, x, top - G.H / 2, -B2() - XB / 2);                           // cross beam running back
      zig(I(x - 0.125, top + 0.02, -B2() - XB), I(x + 0.125, top - G.H - 0.02, -B2() - XB), 6, 0.05, 'z');
      box(0.25, G.H, XB, x, y2 - G.H / 2, -B2() - XB / 2);                            // cross beam above
    });
    // floor slab behind our beam (top flush with the beam top) and the floor above with its beam
    box(L + 0.6, SLAB, XB, X(L / 2), top - SLAB / 2, -B2() - XB / 2);
    box(L + 0.4, G.H, G.B, X(L / 2), y2 - G.H / 2, 0);
    box(L + 0.6, SLAB, XB + G.B, X(L / 2), y2 - SLAB / 2, -XB / 2);
    zig(I(X(0) - 0.3, top + 0.01, -B2() - XB), I(X(L) + 0.3, top + 0.01, -B2() - XB), Math.max(8, Math.round(L * 2)), 0.06, 'z');
    // ground slab line +0.000 (the site ground is the real ground)
    U.dirty = true;
  }
  function B2() { return G.B / 2; }

  // level markers: DOM triangles + level beside the right column (data-v2kind="level", permanent)
  var host = document.createElement('div'); host.id = 'v2lv'; host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6';
  (document.getElementById('stage') || document.body).appendChild(host);
  var LV = REAL ? [[0, '+0.000'], [STOREY, '+3.500']] : [[0, '+0.000'], [STOREY, '+3.500'], [2 * STOREY, '+7.000']];
  var marks = LV.map(function (l) {
    var d = document.createElement('div'); d.className = 'v2lvl'; d.setAttribute('data-v2kind', 'level'); d.setAttribute('data-v2perm', '1');
    d.innerHTML = '<svg width="14" height="10" viewBox="0 0 14 10"><path d="M1 1h12L7 9z" fill="none" stroke="#2b3440" stroke-width="1.4"/></svg><span>' + l[1] + '</span>';
    d.style.cssText = 'position:absolute;display:none;align-items:center;gap:4px;font:700 12px Inter,"Segoe UI",sans-serif;color:#2b3440;transform:translate(0,-100%);white-space:nowrap';
    host.appendChild(d); return d;
  });
  function placeLevels() {
    var sf = U.safe(), L = st.L, xw = X(L) + 1.0, mb = beamRect();
    LV.forEach(function (l, i) {
      var p = U.proj([xw, l[0], 0]), d = marks[i];
      if (!p || p[2] > 1 || p[0] < sf.x0 || p[0] > sf.x1 - 60 || p[1] < sf.y0 + 10 || p[1] > sf.y1) { d.style.display = 'none'; return; }
      // review M4: a level marker never sits on the member (marker about 70 x 16 px, drawn up and right of its anchor)
      if (mb && p[0] < mb.x1 + 6 && p[0] + 70 > mb.x0 - 6 && p[1] > mb.y0 - 6 && p[1] - 16 < mb.y1 + 6) { d.style.display = 'none'; return; }
      d.style.display = 'flex'; d.style.left = Math.round(p[0]) + 'px'; d.style.top = Math.round(p[1]) + 'px';
    });
  }
  function beamRect() { // screen rect of our beam (all 8 corners projected)
    var L = st.L, x0 = X(0) - 0.2, x1 = X(L) + 0.2, r = null;
    [x0, x1].forEach(function (x) { [G.SOF, G.TOP].forEach(function (y) { [-G.B / 2, G.B / 2].forEach(function (z) {
      var p = U.proj([x, y, z]); if (!p) return;
      r = r ? { x0: Math.min(r.x0, p[0]), x1: Math.max(r.x1, p[0]), y0: Math.min(r.y0, p[1]), y1: Math.max(r.y1, p[1]) } : { x0: p[0], x1: p[0], y0: p[1], y1: p[1] };
    }); }); });
    return r;
  }
  S.v2.scene = { build: build, placeLevels: placeLevels, marks: marks, STOREY: STOREY, group: gCtx };

  // camera: footings to the floor above, the span and the context beside it
  S.X.shot = function () {
    var L = st.L;
    // review M5: footings to the floor above (+7.000 slab near the top edge), the context columns beside; the beam stays the focus
    // v3: from above the floor (about 22 degrees down) so the loads standing on the floor read, the piers to their feet
    if (REAL) return { box: new R.Box3(I(X(0) - 0.9, -0.1, -B2() - XB), I(X(L) + 0.9, G.TOP + 1.9, G.ZF + 0.2)), dir: [0.1, 0.38, 0.92], fov: 30, focus: [S.groups.root] };
    return { box: new R.Box3(I(X(0) - 1.2, -0.5, -0.4), I(X(L) + 1.2, G.TOP + STOREY + 0.15, G.ZF + 0.2)), dir: [0.08, 0.05, 0.99], fov: 30, focus: [S.groups.root] };
  };
  S.X.afterScene = function () {
    var ax = S.axis(); if (ax) ax.visible = false; // the neutral axis line is a drawing aid, not part of the beam
  };
  S.on('rebuild', function () { build(); });
  build();
  // keep DOM markers on their anchors while the camera moves (no extra renders: only reads the camera)
  var last = '';
  (function loop() {
    var c = U.cam; if (c) { var k = c.matrixWorld.elements.join(',') + c.projectionMatrix.elements.join(',') + st.L + U.safe().x1; /* review M4: fx shifts the view offset (projection) */ if (k !== last) { last = k; placeLevels(); if (S.v2.ui && S.v2.ui.place) S.v2.ui.place(); } }
    requestAnimationFrame(loop);
  })();
  // "Re-centre the view" is live only after the trainee moved the camera (V2-PATTERN 9: a control that cannot act is
  // disabled, never dead): disabled at the lab's own framing, enabled by a drag, wheel or key on the 3D view
  var moved = false;
  function ctr() { var b = document.querySelector('#rail button[data-k="center"]'); if (b && b.disabled !== !moved) { b.disabled = !moved; b.title = moved ? 'Re-centre the view' : 'The view is centred'; } }
  var ov = document.getElementById('ov'), down = null;
  if (ov) {
    ov.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    ov.addEventListener('pointermove', function (e) { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 3) { moved = true; ctr(); } });
    window.addEventListener('pointerup', function () { down = null; });
    ov.addEventListener('wheel', function () { moved = true; ctr(); }, { passive: true });
    ov.addEventListener('keydown', function (e) { if (/^Arrow|^[+\-]$/.test(e.key)) { moved = true; ctr(); } });
  }
  var rail = document.getElementById('rail');
  if (rail) {
    rail.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-k="center"]'); if (b) setTimeout(function () { moved = false; ctr(); }, 0); }, true);
    new MutationObserver(ctr).observe(rail, { childList: true });
  }
  ctr();
  // review S4 M2: See inside dollies in (about 2x) so the bars, links and cover read; off returns to the lab's framing.
  // During a failure event or picture the camera already frames the failing zone: it stays.
  U.on(function (ev) {
    if (ev !== 'eye' || ui.busy || (S.v2.fail && S.v2.fail.running())) return;
    var L = st.L, xa = X(0), xm = X(L / 2);
    // walk V1: See inside dollies in a little but keeps the whole span, both supports and the load arrows in frame
    if (ui.eye) { U.shot({ box: new R.Box3(I(xa - 0.5, G.SOF - 0.7, -0.2), I(X(L) + 0.5, G.TOP + 1.3, G.ZF)), dir: [0.12, 0.1, 0.99], fov: 30 }, 700); moved = true; }
    else { U.shot(S.X.shot(), 700); moved = false; }
    ctr();
  });
  S.ui.reframe = true; S.req();
})();

/* BDCBD501 S4 column lab v2: building, storeys, footing, camera (V2-09). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Loaded after design.js; uses only window.__S4 (design.js internals and the v2 hook bus).
   Our ground floor column (design.js) sits inside a quiet, ghosted building: the column continuing up through every
   floor, floor slabs at each level, beams to neighbouring columns on a 4.5 m grid with break lines, a roof slab, the
   ground slab at +0.000 and the footing below the ground drawn through a translucent soil cut. Level markers (DOM) on
   the right of the column. The camera keeps our column large: footing, our storey and the storey above. */
(function () {
  'use strict';
  var S = window.__S4; if (!S) { console.error('v2scene.js: design.js missing'); return; }
  S.v2 = S.v2 || {};
  var U = S.U, R = S.R, st = S.st, ui = S.ui, FT = S.FT;
  var GRID = 4.5, OUT = 1.3, FRONT = 1.7, SL = 0.15; // grid (m), beam run past the outer columns, front run, slab
  var W = window.V3W || null, REAL = !!W; // v3: the shared realism library (_v3/world/v3world.js); without it the v2 ghost look stays
  var root = new R.Group(); root.name = 'v2scene'; S.W.add(root);
  var pulseG = new R.Group(); S.W.add(pulseG);

  // ---- shared materials and unit geometry (reused across rebuilds; only scaled meshes are made per rebuild)
  function ghostMat(col, op) {
    var m = S.MAT && S.MAT.conc ? S.MAT.conc(col, op) : S.E.de(col, { op: op });
    m.transparent = true; m.opacity = op; m.depthWrite = false;
    return m;
  }
  var MG = {
    col: ghostMat(0xe3e7ec, 0.34), // columns above and neighbours
    // S4P LOW-4 (owner V2-09 "those columns that are on top"): the column above ours stands against the sky, where
    // a blended ghost vanished (the lab's sky and depth-of-field passes paint over blended pixels there). It is drawn
    // in the opaque pass in the ghost's pale colour with its edges; the load arrow inside it is drawn over it (arrowsOver)
    colUp: new R.MeshStandardMaterial({ color: 0xe6eaee, roughness: 1, metalness: 0, emissive: 0x6b7078 }), // pale, flat, like the ghosts
    beam: ghostMat(0xe3e7ec, 0.32),
    slab: ghostMat(0xe9ecf0, 0.28),
    gnd: ghostMat(0xd6d9dc, 0.3),
    under: new R.MeshBasicMaterial({ color: 0x8c949c, transparent: true, opacity: 0.34, depthTest: false, depthWrite: false }),
    soil: new R.MeshBasicMaterial({ color: 0x6b4a2e, transparent: true, opacity: 0.22, depthWrite: false, side: R.DoubleSide }),
    edge: new R.LineBasicMaterial({ color: 0xa7afb8, transparent: true, opacity: 0.3, depthWrite: false }),
    edgeUp: new R.LineBasicMaterial({ color: 0x9aa3ad }),
    edgeU: new R.LineBasicMaterial({ color: 0x5b6470, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false }),
    brk: new R.LineBasicMaterial({ color: 0x7d8792, transparent: true, opacity: 0.8, depthWrite: false }),
    pulse: new R.MeshBasicMaterial({ color: 0xF59E0B, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false })
  };
  // v3 (owner 23 Nov: no glassy ghost storeys): the frame above is real cast concrete, opaque, no edge lines
  if (REAL) { MG.col = MG.beam = MG.colUp = W.mat.concrete({ marks: 'boards', tone: 1.42, key: 's4ctx' }); MG.slab = MG.gnd = W.mat.concrete({ marks: 'none', tone: 1.42, key: 's4ctxslab' }); MG.brk.opacity = 0.4; }
  var BOX = new R.BoxGeometry(1, 1, 1), EDG = new R.EdgesGeometry(BOX);
  var CONE = new R.ConeGeometry(0.11, 0.22, 16); CONE.rotateX(Math.PI); // points down
  var SHAFT = new R.CylinderGeometry(0.035, 0.035, 0.3, 10); SHAFT.translate(0, 0.26, 0);
  var own = []; // geometries made per rebuild (break lines): disposed on rebuild

  function box(m, x0, x1, y0, y1, z0, z1, ro, edges) {
    var o = new R.Mesh(BOX, m);
    o.scale.set(Math.max(1e-3, x1 - x0), Math.max(1e-3, y1 - y0), Math.max(1e-3, z1 - z0));
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    o.renderOrder = ro || 1; o.castShadow = o.receiveShadow = false; root.add(o); // (shadows on the scaled frame boxes gave acne bands)
    if (edges && !REAL) { var e = new R.LineSegments(EDG, edges); e.scale.copy(o.scale); e.position.copy(o.position); e.renderOrder = o.renderOrder + 1; root.add(e); }
    return o;
  }
  function zig(pts) { // break line through points (world), a polyline
    var g = new R.BufferGeometry().setFromPoints(pts); own.push(g);
    var l = new R.Line(g, MG.brk); l.renderOrder = 4; root.add(l); return l;
  }
  // zigzag break line across a cut face: centre c, the cut runs along `u` (half length a) on the vertical (half height hh)
  function breakAt(cx, cy, cz, ux, uz, a, hh) {
    var P = [], n = 7;
    for (var i = 0; i <= n; i++) {
      var t = i / n, y = cy - hh * 1.15 + 2.3 * hh * t, s = (i === 3 ? 1 : i === 4 ? -1 : 0) * 0.09;
      P.push(new R.Vector3(cx + ux * (s), y, cz + uz * (s)));
    }
    zig(P);
    if (a) zig([new R.Vector3(cx - ux * a, cy + hh, cz - uz * a), new R.Vector3(cx + ux * a, cy + hh, cz + uz * a)]);
  }

  // ---- geometry of this design
  var G = null; // { sh, bh, H, levels[], xs[] }
  function info(A) {
    var bh = A.slabY - A.top, sh = A.slabY - FT, n = Math.max(1, st.n), lv = [];
    for (var k = 0; k <= n; k++) lv.push(k * sh);
    var xs = [A.g.position.x], B = S.cmp && S.cmp(); if (B) xs.push(B.g.position.x);
    return { sh: sh, bh: bh, H: A.H, n: n, levels: lv, xs: xs, b: A.b, h: A.h, bw: Math.min(A.b, 0.3) };
  }
  function clearRoot() {
    for (var i = root.children.length - 1; i >= 0; i--) root.remove(root.children[i]);
    own.forEach(function (g) { g.dispose(); }); own = [];
  }

  function build(A) {
    clearRoot(); if (!A) { G = null; return; }
    var g = G = info(A), n = g.n, b = g.b, h = g.h, bw = g.bw, bh = g.bh;
    var X0 = -GRID - OUT, X1 = GRID + OUT, Z0 = -GRID - OUT, Z1 = FRONT;
    var gx = [-GRID, 0, GRID], gz = [-GRID, 0]; // 3 x 2 columns: none between the camera and our column
    // ground slab at +0.000 (top = FT), the soil cut in front of the footing, the footing seen through the ground
    var fw = Math.max(1.2, 3.4 * Math.max(b, h)), fy0 = FT - 0.45;
    if (REAL) buildPit(g, fw); // v3 (image 10): no ground slab yet; our footing stands in a real excavation
    else {
      box(MG.gnd, X0, X1, FT - 0.1, FT, Z0, Z1, 1);
      g.xs.forEach(function (x) {
        box(MG.under, x - fw / 2, x + fw / 2, fy0, 0, -fw / 2, fw / 2, 3, MG.edgeU); // the footing below the site ground
      });
    }
    var E4 = REAL ? 0.004 : 0; // v3: the frame sits 4 mm inside our own slab and beams (design.js), so the faces never fight
    // floors, beams, columns
    for (var k = 1; k <= n; k++) {
      var y = FT + g.levels[k];
      box(MG.slab, X0, X1, y - SL + E4, y - E4, Z0, Z1, 1, MG.edge);
      // beams along x (left and right) and z (back, and toward us up to the break), on each grid line
      gz.forEach(function (z) { box(MG.beam, X0, X1, y - bh + E4, y - SL, z - bw / 2 + E4, z + bw / 2 - E4, 2, MG.edge); breakAt(X0, y - bh / 2, z, 0, 1, 0, bh / 2); breakAt(X1, y - bh / 2, z, 0, 1, 0, bh / 2); });
      gx.forEach(function (x) { box(MG.beam, x - bw / 2 + E4, x + bw / 2 - E4, y - bh + E4, y - SL, Z0, Z1, 2, MG.edge); breakAt(x, y - bh / 2, Z1, 1, 0, 0, bh / 2); breakAt(x, y - bh / 2, Z0, 1, 0, 0, bh / 2); });
      // slab edge break lines on the left and right cuts
      [X0, X1].forEach(function (x) { breakAt(x, y - SL / 2, (Z0 + Z1) / 2, 0, 1, 0, SL / 2); });
    }
    gx.forEach(function (x) {
      gz.forEach(function (z) {
        var ours = Math.abs(x) < 1e-6 && Math.abs(z) < 1e-6;
        for (var k = 0; k < n; k++) {
          if (ours && k === 0) continue; // design.js draws our ground floor column
          var y0 = FT + g.levels[k], y1 = FT + g.levels[k + 1] - bh;
          if (ours) g.xs.forEach(function (cx) { box(MG.colUp, cx - b / 2, cx + b / 2, y0, y1, -h / 2, h / 2, 2, MG.edgeUp); }); // drawn before the load arrow, which shows through
          else { box(MG.col, x - b / 2, x + b / 2, y0, y1, z - h / 2, z + h / 2, 2, MG.edge);
            if (REAL && k === 0) padAt(x, z, b, h, 11 + Math.round(x + 3 * z)); } // its pad footing, flush with ours
        }
      });
    });
    U.dirty = true;
  }

  // ---- v3 (image 10): our footing in a real excavation. The engine's site ground (S4 has no cfg.hole) gets a rectangular
  // hole by four clipping planes; rough battered soil walls with the soil section, an uneven floor, the lean concrete
  // blinding under the pad and a spoil heap behind. The pit is 75 mm below the pad's underside (FT - 0.45, design.js).
  var GROUND = null, PL = null;
  function holeGround(x0, x1, z0, z1) {
    if (!GROUND) {
      GROUND = []; var bb = new R.Box3(), sz = new R.Vector3();
      U.sc.traverse(function (o) { if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.map || root === o.parent) return; bb.setFromObject(o).getSize(sz); if (sz.x > 60 && sz.z > 60 && sz.y < 2) GROUND.push(o); });
      PL = [new R.Plane(new R.Vector3(-1, 0, 0), 0), new R.Plane(new R.Vector3(1, 0, 0), 0), new R.Plane(new R.Vector3(0, 0, -1), 0), new R.Plane(new R.Vector3(0, 0, 1), 0)];
      // lab.js keeps its renderer to itself: the ground hands it over on its first draw, and local clipping goes on from the next frame
      GROUND.forEach(function (o) { o.material.clippingPlanes = PL; o.material.clipIntersection = true; o.material.needsUpdate = true;
        o.onBeforeRender = function (rd) { U.v3rd = rd; if (!rd.localClippingEnabled) { rd.localClippingEnabled = true; U.dirty = true; } }; });
    }
    PL[0].constant = x0; PL[1].constant = -x1; PL[2].constant = z0; PL[3].constant = -z1;
    return GROUND.length > 0;
  }
  function padAt(x, z, b, h, seed) { // a neighbour's pad footing top at the ground (its column stands on it)
    var w = Math.max(0.9, 3 * Math.max(b, h)) / 2, g = W.castBlock(x - w, x + w, -0.08, FT, z - w, z + w, { cell: 0.15, amp: 0.004, round: 0.012, seed: seed });
    own.push(g); var m = new R.Mesh(g, W.mat.concrete({ marks: 'pour', tone: 1.42, key: 's4ctxpad' })); m.receiveShadow = true; root.add(m);
  }
  function buildPit(g, fw) {
    var M = 0.55, x0 = Math.min.apply(0, g.xs) - fw / 2 - M, x1 = Math.max.apply(0, g.xs) + fw / 2 + M, z0 = -fw / 2 - M, z1 = fw / 2 + M, yb = FT - 0.45 - 0.075;
    if (!holeGround(x0, x1, z0, z1)) return; // no ground found: leave the site as it is
    var pit = W.pit({ x0: x0, x1: x1, z0: z0, z1: z1, y0: yb, y1: 0, sides: 'lrbf', batter: 0.16, rough: 0.05, seed: 7, material: W.mat.strata({ key: 's4pit' }), floorMaterial: W.mat.soil('fill') });
    pit.traverse(function (o) { if (o.geometry) own.push(o.geometry); });
    root.add(pit);
    g.xs.forEach(function (x, i) {
      var bg = W.castBlock(x - fw / 2 - 0.06, x + fw / 2 + 0.06, yb, FT - 0.45, -fw / 2 - 0.06, fw / 2 + 0.06, { cell: 0.2, amp: 0.004, round: 0.008, seed: 5 + i });
      own.push(bg); var bl = new R.Mesh(bg, W.mat.soil('blinding')); bl.receiveShadow = true; root.add(bl);
    });
    var hg = W.heap({ x0: x0 - 0.2, x1: x0 + 1.9, z0: z0 - 2.0, z1: z0 - 0.4, y0: 0, h: 0.5, slope: 'heap', seed: 11 });
    own.push(hg); var hp = new R.Mesh(hg, W.mat.soil('fill')); hp.castShadow = hp.receiveShadow = true; root.add(hp);
  }

  // ---- load path pulse: when a storey is added, amber arrows run down beside the column above (one per storey over
  // ours, up to 4) from the top of the view into our column, so the extra load path reads; design.js's red arrow stays
  var pulseId = 0;
  function pulse(at) { // at: QA only, freeze the pulse at this time (ms)
    if (!G) return;
    var id = ++pulseId, n = G.n, yTop = FT + G.levels[1] + 0.45 * G.sh, yEnd = FT + G.levels[1] - G.bh - 0.1;
    while (pulseG.children.length) pulseG.remove(pulseG.children[0]);
    var arrows = [], k = Math.max(1, Math.min(4, n - 1)), T = 1300, GAP = 380, x = G.xs[0];
    for (var i = 0; i < k; i++) [-1, 1].forEach(function (sd) {
      var a = new R.Group(), c = new R.Mesh(CONE, MG.pulse), sh = new R.Mesh(SHAFT, MG.pulse);
      c.renderOrder = sh.renderOrder = 9; a.add(c, sh); a.scale.setScalar(0.9);
      a.position.set(x + sd * (G.b / 2 + 0.16), yTop, G.h / 2 + 0.02); a.visible = false; a.userData.i = i;
      pulseG.add(a); arrows.push(a);
    });
    var t0 = performance.now(), end = T + GAP * (k - 1);
    (function step() {
      if (id !== pulseId) return;
      var ms = at != null ? at : performance.now() - t0;
      arrows.forEach(function (a) {
        var f = (ms - GAP * a.userData.i) / T; a.visible = f > 0 && f < 1;
        if (a.visible) { var e = f * f * (3 - 2 * f); a.position.y = yTop + (yEnd - yTop) * e; a.scale.setScalar(0.9 * Math.max(0.25, Math.min(1, f / 0.1, (1 - f) / 0.15))); }
      });
      U.dirty = true;
      if (at != null) return;
      if (ms < end) requestAnimationFrame(step); else { while (pulseG.children.length) pulseG.remove(pulseG.children[0]); U.dirty = true; }
    })();
  }

  // ---- level markers (DOM, our own overlay)
  var stage = document.getElementById('stage') || document.body;
  var lay = document.createElement('div'); lay.id = 'v2scene-lv';
  lay.style.cssText = 'position:absolute;left:0;top:0;width:1600px;height:900px;pointer-events:none;z-index:7;overflow:hidden';
  stage.appendChild(lay);
  var css = document.createElement('style');
  css.textContent = '#v2scene-lv .lv{position:absolute;display:flex;align-items:center;gap:5px;font:700 12px/1 Inter,system-ui,sans-serif;' +
    'color:#0F2E5A;white-space:nowrap;transform:translate(0,-100%);padding:0 0 3px;opacity:.88;' +
    'text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff}' +
    '#v2scene-lv .lv svg{display:block;filter:drop-shadow(0 0 1.5px #fff)}' +
    '#v2scene-lv .lv i{position:absolute;left:0;bottom:0;width:58px;border-top:1.5px solid #0F2E5A;opacity:.55}';
  document.head.appendChild(css);
  var marks = [];
  function fmtLv(m) { return (m < 0 ? '−' : '+') + Math.abs(m).toFixed(3); }
  function makeMarks() {
    var lv = G ? G.levels : [];
    while (marks.length > lv.length) lay.removeChild(marks.pop().el);
    while (marks.length < lv.length) {
      var el = document.createElement('div'); el.className = 'lv'; el.dataset.v2kind = 'level'; el.dataset.v2perm = '1';
      el.innerHTML = '<svg width="11" height="9" viewBox="0 0 11 9"><path d="M0.5 0.5h10L5.5 8.5z" fill="#0F2E5A"/></svg><span></span><i></i>';
      lay.appendChild(el); marks.push({ el: el });
    }
    marks.forEach(function (m, k) { m.y = lv[k]; m.el.querySelector('span').textContent = fmtLv(lv[k]); });
    camKey = '';
  }
  var V3 = new R.Vector3(), camKey = '';
  function scale() { return stage.getBoundingClientRect().width / 1600 || 1; }
  function toStage(x, y, z) { // world -> stage px (1600 x 900)
    var cv = U.renderer && U.renderer.domElement || document.getElementById('cv'), r = cv.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = scale();
    V3.set(x, y, z).project(U.cam);
    return { x: ((V3.x + 1) / 2 * r.width + r.left - s.left) / k, y: ((1 - V3.y) / 2 * r.height + r.top - s.top) / k, z: V3.z };
  }
  function place() {
    if (!G || !U.cam) return;
    var e = U.cam.matrixWorld.elements, key = e.join(',') + '|' + U.cam.fov + '|' + marks.length + '|' + G.sh + '|' + ui.eye;
    if (key === camKey) return; camKey = key;
    var sf = U.safe ? U.safe() : { x0: 0, y0: 0, x1: 1180, y1: 712 };
    var xr = Math.max.apply(0, G.xs) + G.b / 2;
    marks.forEach(function (m, k) {
      var y = FT + m.y, p = toStage(xr, y, G.h / 2), q = toStage(xr + 0.95, y, G.h / 2);
      var x = Math.max(p.x + 26, q.x), ok = p.z < 1 && x > sf.x0 && x + 70 < sf.x1 && p.y > (x > 600 ? 74 : sf.y0 + 14) && p.y < Math.max(sf.y1, 860); // S4R: the 2nd floor marker sits just under the top bar
      m.el.style.display = ok ? '' : 'none';
      if (ok) { m.el.style.left = x.toFixed(1) + 'px'; m.el.style.top = p.y.toFixed(1) + 'px'; }
    });
  }
  (function loop() { try { place(); if (G && G.n > 1) arrowsOver(S.col()); } catch (e) { /* keep looping */ } requestAnimationFrame(loop); })(); // S4P: the Test redraws the arrow

  // ---- camera: our column large in the free area: footing, our storey and the storey above
  // S4R (R4 + review M2): one storey: a slight downward look, our column (footing top to the slab above) about 57 % of
  // the view height, the footing pad in view. Two or more storeys: the camera stands lower and pitches UP so the slab
  // at the 2nd floor level (+6.900 for 3.45 m storeys) and its level marker sit just under the top bar, the columns
  // above rising into the top of the view; our column stays the biggest object (about 46 % of the view height: with the
  // 2nd floor slab in view a pinhole camera above the ground cannot give more, see fix/qa notes). Taller buildings run
  // out of the top past the 2nd floor. Exact pinhole solve in the camera's vertical plane: a point at height y seen at
  // elevation angle a from the camera lands at stage y = 450 - 450 tan(a - pitch) / tan(fov / 2).
  // Stage y below is on the 1600 x 900 stage; lab.js shifts the view (setViewOffset) to centre the free area U.safe(),
  // so the solve adds that shift back. colX: our column's offset from the free area's centre, x the free width.
  var CAM = { yaw: [0.36, 0.92], colX: -0.06, // a little left of centre (v3: the section drawing is a drawer)
    one: { fov: 30, pitch: -4, yb: 735, frac: 0.55 }, // 1 storey: footing top at y 735 (v3: clear of the caption at 772), slab 0.55 x 900 higher
    up: { fov: 40, hc: 0.45, yb: 760, y2: 92 }, // 2+ storeys: eye at 0.45 of the storey, footing top y 832, 2nd floor slab y 86
    // S4L LOW-N1: 3+ storeys rise one step more: the 2nd floor slab drops to y 170, so the 3rd storey's column above
    // and its floor show over it; our column stays about 0.39 of the view height (the whole roof in view would leave 0.33)
    up3: { fov: 46, hc: 0.45, yb: 760, y2: 170 },
    eye: { fov: 30, pitch: -2, yb: 760, frac: 0.7 } }; // See inside: dolly in, the column fills the free height
  function camSolve(lv1, lv2, hcRel, c, oy) { // returns { D, hc, phi } in the vertical plane of our column
    var T = Math.tan(c.fov * Math.PI / 360), be = function (y) { return Math.atan((450 - y - oy) / 450 * T); }, ab, D, hc, phi;
    if (c.pitch != null) { // pitch given: footing top at yb, the slab above at yb - frac x 900
      phi = c.pitch * Math.PI / 180; ab = phi + be(c.yb);
      D = (lv1 - FT) / (Math.tan(phi + be(c.yb - c.frac * 900)) - Math.tan(ab)); hc = FT - D * Math.tan(ab);
      return { D: D, hc: hc, phi: phi };
    }
    hc = FT + hcRel * (lv1 - FT); // eye height given: footing top at yb, the 2nd floor slab top at y2 (bisection on pitch)
    var g = function (p) { var q = p + be(c.yb); if (q >= -1e-4) return { e: -1, D: 1e9 }; D = (FT - hc) / Math.tan(q); return { e: Math.atan((lv2 - hc) / D) - (p + be(c.y2)), D: D }; };
    var lo = -0.3, hi = 1.2, glo = g(lo);
    for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2, gm = g(m); if ((glo.e <= 0) === (gm.e <= 0)) { lo = m; glo = gm; } else hi = m; }
    return { D: g(lo).D, hc: hc, phi: lo };
  }
  function frame(ms) {
    // from the state, not the last build: design.js calls frame on a change before the rebuild runs
    var t = S.tasks[st.task] || {}, bh = (t.beamH || 450) / 1000, stH = st.lo / 1000 + bh, b = st.b / 1000;
    var xs = ui.cmp ? [-1.2, 1.2] : [0], cmp = xs.length > 1, x0 = xs[0] - b / 2 - 1.1, x1 = xs[xs.length - 1] + b / 2 + 1.1;
    var inside = ui.eye && !ui.busy && !ui.failed && !cmp; // See inside: dolly in so bars and links read
    var sf = U.safe ? U.safe() : { x0: 86, y0: 120, x1: 1180, y1: 712 }, sw = sf.x1 - sf.x0, sh = sf.y1 - sf.y0; // v3: the kit's safe area (x 226..1230), no fixed panel edge
    var asp = U.cam.aspect || 16 / 9, VH = 900, VW = VH * asp; // stage px of the view
    if (cmp) { // Compare: both columns side by side, the old fit (footing to the slab above, both in the free area)
      var top = FT + stH + 0.3, y0 = -0.6, fov = 30, t2 = Math.tan(fov * Math.PI / 360);
      var dist = Math.max((top - y0) / 2 / t2 * VH / (sh * 0.72), (x1 - x0) / 2 / (t2 * asp) * VW / (sw * 0.9));
      var d0 = new R.Vector3(0.36, 0.14, 0.92).normalize(), tg = new R.Vector3((x0 + x1) / 2, (y0 + top) / 2, 0);
      return U.fly(tg.clone().addScaledVector(d0, dist).toArray(), tg.toArray(), ms || 900, fov);
    }
    var c = inside ? CAM.eye : st.n >= 3 ? CAM.up3 : st.n >= 2 ? CAM.up : CAM.one, lv1 = FT + stH, oy = 450 - (sf.y0 + sf.y1) / 2;
    if (inside) { // S4L LOW-6: See inside fits the load arrow over the slab (design.js drawLoads) under the top bar
      var N = 0; try { N = S.compute().N || 0; } catch (e) { /* keep the slab fit */ }
      var aTop = lv1 + 0.08 + 0.3 + 1.1 * Math.min(1.6, N / 2500) + 0.12;
      c = { fov: c.fov, pitch: c.pitch, yb: c.yb, frac: Math.min(c.frac * (aTop - FT) / (lv1 - FT), (c.yb - 96) / 900) * (lv1 - FT) / (aTop - FT) };
    }
    var s = camSolve(lv1, FT + 2 * stH, c.hc, c, oy);
    var T = Math.tan(c.fov * Math.PI / 360), hz = new R.Vector3(CAM.yaw[0], 0, CAM.yaw[1]).normalize(); // camera side
    var look = hz.clone().multiplyScalar(-Math.cos(s.phi)).setY(Math.sin(s.phi)); // unit view direction
    var right = new R.Vector3().crossVectors(look, new R.Vector3(0, 1, 0)).normalize();
    var pos = new R.Vector3(xs[0], s.hc, 0).addScaledVector(hz, s.D);
    // shift along the view's right axis (depth and height unchanged): our column lands at stage x CAM.colX
    var zc = s.D * Math.cos(s.phi) + ((FT + lv1) / 2 - s.hc) * Math.sin(s.phi), ndx = CAM.colX * sw / (VW / 2);
    pos.addScaledVector(right, -ndx * zc * T * asp);
    var tgt = pos.clone().addScaledVector(look, s.D);
    return U.fly(pos.toArray(), tgt.toArray(), ms || 900, c.fov);
  }
  S.X.frame = frame;
  // review M2: See inside dollies in (and back out) when the trainee toggles it; never during a Test or failure event
  var toolOn0 = U.toolOn;
  U.toolOn = function (name, on) {
    var r = toolOn0 ? toolOn0.apply(this, arguments) : undefined;
    if (name === 'eye' && !ui.busy && !ui.failed) { try { frame(600); } catch (e) { /* keep the page */ } }
    return r;
  };

  // ---- hooks
  var lastN = st.n;
  function arrowsOver(A) { // S4P LOW-4: the load arrow above our column shows through the column above
    if (!A || !S.groups.arrows) return;
    S.groups.arrows.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var p = new R.Vector3(); o.getWorldPosition(p); if (p.y < A.slabY - 0.05) return; // the footing arrow stays as it is
      if (!o.userData.s4pOver) { o.material = o.material.clone(); o.material.depthTest = false; o.userData.s4pOver = true; }
      o.renderOrder = 20;
    });
  }
  S.on('rebuild', function (A) {
    clearGhosts(); build(A); makeMarks(); arrowsOver(A);
    if (st.n !== lastN) { var up = st.n > lastN; lastN = st.n; if (up) pulse(); }
  });

  S.v2.scene = {
    ready: true,
    info: function () { return G; },
    pulse: pulse,
    overlays: function () {
      var cv = (U.renderer && U.renderer.domElement) || document.getElementById('cv'), c = cv.getBoundingClientRect(), out = [];
      marks.forEach(function (m) {
        if (m.el.style.display === 'none') return;
        var r = m.el.getBoundingClientRect();
        out.push({ text: m.el.textContent.trim(), rect: { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }, kind: 'level', permanent: true });
      });
      return out;
    },
    view: function (name) { return Promise.resolve(false); }
  };
  function clearGhosts() { S.groups.ghosts.children.slice().forEach(function (m) { S.groups.ghosts.remove(m); if (m.geometry) m.geometry.dispose(); }); }
  // design.js may already have drawn and framed (its first step can run before this file loads): take over now
  if (S.col()) { clearGhosts(); build(S.col()); makeMarks(); frame(700); }
})();

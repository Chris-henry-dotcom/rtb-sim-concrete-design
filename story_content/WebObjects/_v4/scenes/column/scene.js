/* BDCBD501 v4, Unit 4, scene "Column" (manual Topic 4.7, T L4360-L4655; storyboard fix/v4/STORYBOARD.md, scene 15).
   The inner ground storey column of a frame on site (image132): 350 square, fcu 40, fy 460, storeys 3.0 m, beams 300 x 600,
   slabs 150, its pad 1500 x 1500 x 450 in an open pit (layered soil). 6 steps (texts in ../../course.js):
   1 watch: each floor's load drops down the column; the squeeze in it deepens storey by storey
   2 practice: storeys 1 to 4 with Gk and Qk per floor; Pu = 1.4 sum Gk + 1.6 sum Qk. Test: too many storeys crush it
   3 practice: bars 4, 6, 8 of 16, 20, 32 (x ray). Test: concrete and steel share Pu, too little steel crushes it
   4 watch: the round column of image122 (400 across, 6 T25, T8 stirrups) overloaded: cracks, cover spalls, bars bow, core crushes
   5 practice: stirrup spacing in the middle and at the ends, hook 90 or 135. Test at 2600 kN: what is wrong fails there
   6 practice: height and size; Test: a slender column bows sideways, a short one crushes straight
   Numbers: rules.js on calc.js (fix/designlab/calc.mjs), tested by fix/v4/column.test.mjs. Frame: lib/bldg.js (L.bldg).
   Every watch step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'column', V4 = window.V4, X = null;
  var L, R, W, S, ctx, G = [], cues = {}, SITE = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'Every floor above rests on this column. Each one adds to the squeeze.',
    s2: 'Add storeys. Dead load times 1.4 plus live load times 1.6 gives Pu, the load on the column.',
    s3: 'Concrete and steel share the load. Add steel until the column carries Pu.',
    s4: 'Too much load. The cover splits, the bars bow out between the stirrups and the core crushes.',
    s5: 'Space the stirrups: closer at the top and bottom. Hooks bent to 135 degrees stay closed.',
    s6: 'Tall and thin, a column bows sideways before the concrete crushes. Make this one slender.'
  };
  var MM = 0.001, G0 = 0.1, ST = 3.0, BD = 0.6, TS = 0.15, LV = [3.1, 6.1, 9.1, 12.1];
  var PAD = { h: 0.75, y0: -1.2, y1: -0.75 }, PIT = 1.3, COLTOP = LV[0] - TS; /* the ground storey column runs from the pad up to the slab */

  /* ---------- small helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0] + 0.1; return dflt; }
  /* the green target, quiet: its outline and a faint skin */
  function qt(w, h, d) { var t = L.view.target(w, h, d); t.children[0].material.opacity = 0.06; t.children[1].material.opacity = 0.7; return t; }
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function kn(v) { return Math.round(v).toLocaleString('en-GB').replace(/,/g, '\u202f') + '\u00a0kN'; }

  /* =====================================================================================================
     THE SITE: grey brown ground with a hole for the building, the ground floor slab round an open pit, the pit's layered
     soil walls, the pad on its blinding, two stacks of material far back. Made once, shared by every step.
     ===================================================================================================== */
  function buildSite() {
    var g = new R.Group(), Bd = L.bldg, E = 4.425;
    /* the site round it: the horizon photo, the hoarding, two heaps, the far ground into a haze (lib/site.js) */
    g.ctx = L.site.context(S, { r: 36 });
    /* ground round the building (four patches, the slab covers the middle), out to the far distance */
    [[-36, 36, -36, -E], [-36, 36, E, 36], [-36, -E, -E, E], [E, 36, -E, E]].forEach(function (r, i) {
      g.add(Bd.ground({ x0: r[0], x1: r[1], z0: r[2], z1: r[3], y: 0, cell: 0.7, seed: 3 + i })); });
    /* ground floor slab, power floated, with the hole of the pit */
    var gm = L.mat.concrete({ key: 'cgslab', face: 'smooth', seed: 2.2, tone: 1.02 }), k = PIT;
    [[-E, E, -E, -k], [-E, E, k, E], [-E, -k, -k, k], [k, E, -k, k]].forEach(function (r, i) {
      g.add(L.mesh(L.geo.block(r[0], r[1], -0.05, G0, r[2], r[3], { seed: 60 + i, cell: 0.4, chips: 0.6 }), gm, true)); });
    /* the open pit: battered soil walls cut through the layers, its floor */
    var sm2 = W.mat.strata({ key: 'cpit', top: -0.05 });
    g.add(W.pit({ x0: -k + 0.02, x1: k - 0.02, z0: -k + 0.02, z1: k - 0.02, y0: PAD.y0 - 0.1, y1: -0.05, sides: 'lrbf', batter: 0.09, rough: 0.05, seed: 7, material: sm2, floorMaterial: W.mat.soil('site') }));
    /* blinding and the pad (cast concrete, board marks) */
    g.add(new R.Mesh(L.geo.block(-PAD.h - 0.08, PAD.h + 0.08, PAD.y0 - 0.1, PAD.y0, -PAD.h - 0.08, PAD.h + 0.08, { seed: 31, cell: 0.2, chips: 0.3 }), W.mat.soil('blinding')));
    var pm = L.mat.concrete({ key: 'cpad', seed: 4.4 }); g.add(L.mesh(L.geo.block(-PAD.h, PAD.h, PAD.y0, PAD.y1, -PAD.h, PAD.h, { seed: 33, cell: 0.12 }), pm));
    /* material waiting on site, far back: a pallet of cement bags, the real models (lib/props.js: Poly Haven cement bag, scanned
       EUR pallet; lead 13:47Z). The brick stack was taken out (props realism rule, 28 Nov: zoomed in it read as a textured box) */
    var bags = L.props.dress(Object.create(Bd)).bags({ n: 10 }); bags.position.set(-9.5, 0, -7.5); bags.rotation.y = 0.3; g.add(bags);
    /* the pit backfilled and the slab cast over it (every step after the first) */
    g.fill = L.mesh(L.geo.block(-k - 0.002, k + 0.002, -0.05, G0, -k - 0.002, k + 0.002, { seed: 64, cell: 0.4, chips: 0.2 }), gm, true); g.fill.visible = false; g.add(g.fill);
    S.scene.add(g); return g;
  }

  /* the frame round the column: 2 x 2 bays of 4 m, 4 floors (shown storey by storey); the inner ground storey column is the
     scene's own (see makeCol), so the frame's is hidden. Joints between beam soffit and slab are filled. */
  function buildFrame(levels, tag, zs) {
    var F = L.bldg.frame({ xs: [-4, 0, 4], zs: zs || [-4, 0, 4], levels: levels, ground: G0, col: 0.35, beam: [0.3, BD], slab: TS, key: 'cframe' + tag });
    F.recs.slice().forEach(function (r) { if (r.kind === 'ground') { F.group.remove(r.mesh); r.mesh.geometry.dispose(); } });
    F.cols.forEach(function (c, i) {
      var top = levels[c.storey] - TS, h = 0.175; c.joint = L.mesh(L.geo.block(c.x - h, c.x + h, c.y1, top, c.z - h, c.z + h, { seed: 90 + i, cell: 0.2 }), F.mat); F.group.add(c.joint);
      if (c.x === 0 && c.z === 0 && c.storey === 0) { c.mesh.visible = false; c.own = true; }
      if (c.x === 0 && c.z === 0) c.inner = true;
    });
    F.levels = levels;
    /* show the first n storeys */
    F.show = function (n) {
      F.n = n;
      F.recs.forEach(function (r) { var lv = r.kind === 'col' ? r.storey : levels.indexOf(r.level); if (r.mesh) r.mesh.visible = !r.own && lv < n; });
      F.cols.forEach(function (c) { c.joint.visible = c.storey < n && !c.own; });
      L.moved();
    };
    /* the inner column above the ground storey: its squeeze tone, from the top floor down to y (a pulse front) */
    F.innerField = function (fn) { F.cols.forEach(function (c) { if (c.inner && !c.own) { L.force.field(c.mesh, fn); L.force.field(c.joint, fn); } }); };
    F.slab = function (s) { return F.slabs[levels[s]]; };
    S.scene.add(F.group); return F;
  }

  /* =====================================================================================================
     THE COLUMN MAKER: a cast column (square b x b or round, diameter b) from y0 to y1 with its cage, built so it can fail:
     a band (ya to yb) whose cover is loose pieces over a core, the parts above and below with their cracks.
       o: { shape 'sq' | 'rd', b, x, z, y0, y1, band: [ya, yb], bars: [n, dia], link: dia, ys: [stirrup heights], hook: 135 | 90,
            key, open (index of the stirrup whose hook can open), whole (no band: one piece, for the slender bow) }
       K.set({ field, crack, spall (s since the cover let go), bow (0..1), crush (0..1), open (0..1), sway (m sideways at mid height) })
     ===================================================================================================== */
  var COVER = 0.04;
  function ringSeg(R0, R1, ya, yb, a0, a1, seed) {
    /* a piece of round cover: outer radius R0, inner R1, from angle a0 to a1; the broken edges a little ragged */
    var na = Math.max(3, Math.round((a1 - a0) / 0.08)), nv = Math.max(2, Math.round((yb - ya) / 0.05)), pos = [], idx = [], rr = rnd(seed);
    function grid(f) { var b = pos.length / 3; for (var j = 0; j <= nv; j++) for (var i = 0; i <= na; i++) { var p = f(i / na, j / nv); pos.push(p[0], p[1], p[2]); } return b; }
    function quads(b, flip) { for (var j = 0; j < nv; j++) for (var i = 0; i < na; i++) { var q = b + j * (na + 1) + i, r2 = q + 1, t = q + na + 1, w = t + 1; if (flip) idx.push(q, t, r2, r2, t, w); else idx.push(q, r2, t, r2, w, t); } }
    var jit = []; for (var j = 0; j <= nv; j++) jit.push([(rr() - 0.5) * 0.03, (rr() - 0.5) * 0.03]);
    function edgeA(u, v, j) { return a0 + (a1 - a0) * u + (u === 0 ? jit[j][0] / R0 : u === 1 ? jit[j][1] / R0 : 0); }
    function yy(v, u) { var y = ya + (yb - ya) * v; if (v === 0 || v === 1) y += (Math.sin(u * 17 + seed) * 0.008); return y; }
    var o = grid(function (u, v) { var j = Math.round(v * nv), a = edgeA(u, v, j), r = R0; return [r * Math.cos(a), yy(v, u), r * Math.sin(a)]; }); quads(o, true);
    var n = grid(function (u, v) { var j = Math.round(v * nv), a = edgeA(u, v, j), r = R1; return [r * Math.cos(a), yy(v, u), r * Math.sin(a)]; }); quads(n, false);
    /* the four broken faces: top, bottom, the two ends */
    var e = pos.length / 3; function P(i, j, outer) { return (outer ? o : n) + j * (na + 1) + i; }
    for (var i = 0; i < na; i++) { idx.push(P(i, 0, true), P(i + 1, 0, true), P(i, 0, false), P(i + 1, 0, true), P(i + 1, 0, false), P(i, 0, false));
      idx.push(P(i, nv, true), P(i, nv, false), P(i + 1, nv, true), P(i + 1, nv, true), P(i, nv, false), P(i + 1, nv, false)); }
    for (var jj = 0; jj < nv; jj++) { idx.push(P(0, jj, true), P(0, jj, false), P(0, jj + 1, true), P(0, jj + 1, true), P(0, jj, false), P(0, jj + 1, false));
      idx.push(P(na, jj, true), P(na, jj + 1, true), P(na, jj, false), P(na, jj + 1, true), P(na, jj + 1, false), P(na, jj, false)); }
    void e;
    var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return L.geo.keepRest(g);
  }
  function roundBody(R0, ya, yb, seed) {
    /* a cast round column piece: the face wanders by about a millimetre; steel form, no board marks */
    var nv = Math.max(2, Math.round((yb - ya) / 0.08)), g = new R.CylinderGeometry(R0, R0, yb - ya, [32, 56, 72][L.quality.detail], nv, false);
    g.translate(0, (ya + yb) / 2, 0); var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < R0 * 0.5) continue; var f = 1 + (Math.sin(y * 31 + Math.atan2(z, x) * 7 + seed) * 0.5 + Math.sin(y * 9.1 + seed * 3)) * 0.0022; p.setX(i, x * f); p.setZ(i, z * f); }
    g.computeVertexNormals(); return L.geo.keepRest(g);
  }
  /* a round stirrup (hoop) in the XZ plane at y, radius rc (to the bar centre line), the two ends overlapping with hooks bent
     into the core: 135 degrees (closed) or 90 degrees; open 0..1: the 90 degree end unwraps outward */
  function hoopGeo(rc, dia, hook, open, seed) {
    var d = dia * MM, pts = [], a0 = seed || 0.4, ov = 0.5, tail = Math.max(10 * d, 0.07), N = 72;
    function at(a, r, y) { return V(r * Math.cos(a), y, r * Math.sin(a)); }
    /* start hook: a tail inside the core, bent round into the hoop */
    var hk = hook === 135 ? 0.75 * Math.PI : 0.5 * Math.PI, s0 = at(a0, rc, d * 0.6), tg0 = V(-Math.sin(a0), 0, Math.cos(a0)), in0 = V(-Math.cos(a0), 0, -Math.sin(a0));
    var dir0 = tg0.clone().multiplyScalar(-Math.cos(Math.PI - hk)).addScaledVector(in0, Math.sin(Math.PI - hk)).normalize();
    pts.push(s0.clone().addScaledVector(dir0, tail)); pts.push(s0.clone().addScaledVector(dir0, d * 2.5));
    var span = Math.PI * 2 + ov;
    for (var i = 0; i <= N; i++) { var u = i / N, a = a0 + span * u, y = d * 0.6 - d * 1.2 * u, op = open * sm(u, 0.62, 1), r = rc + op * 0.11; pts.push(at(a, r, y)); }
    var a1 = a0 + span, r1 = rc + open * 0.11, e1 = at(a1, r1, -d * 0.6), tg1 = V(-Math.sin(a1), 0, Math.cos(a1)), in1 = V(-Math.cos(a1), 0, -Math.sin(a1));
    /* the end hook turns inward; opening, it swings out and straightens */
    var hk1 = hk * (1 - open * 0.85), dir1 = tg1.clone().multiplyScalar(Math.cos(Math.PI - hk1) * -1).addScaledVector(in1, Math.sin(Math.PI - hk1) * (1 - open * 1.4)).normalize();
    pts.push(e1.clone().addScaledVector(tg1, d * 1.5).addScaledVector(dir1, d * 1.0)); pts.push(e1.clone().addScaledVector(dir1, tail));
    var curve = new R.CatmullRomCurve3(pts, false, 'centripetal');
    var g = new R.TubeGeometry(curve, [70, 130, 180][L.quality.detail], d / 2, [5, 7, 8][L.quality.detail], false); return L.geo.keepRest(g);
  }
  function makeCol(o) {
    var K = { o: o, group: new R.Group(), lower: new R.Group(), upper: new R.Group(), band: new R.Group(), cage: new R.Group(), conc: [], chunks: [], bars: [], links: [], cracks: [], s: {} };
    var b = o.b, hb = b / 2, rd = o.shape === 'rd', ya = o.band ? o.band[0] : o.y1, yb = o.band ? o.band[1] : o.y1, key = o.key, seed = o.seed || 7, rr = rnd(seed * 31 + 7);
    K.group.position.set(o.x || 0, 0, o.z || 0); K.group.add(K.lower, K.upper, K.band, K.cage);
    K.mat = L.mat.concrete({ key: key, seed: seed * 0.37, boards: rd ? false : 'y' });
    function piece(geo, grp) { var m = L.mesh(geo, K.mat); grp.add(m); K.conc.push(m); return m; }
    /* at rest the column is ONE cast piece (no seams); the band's pieces take over only when it starts to fail */
    K.body = piece(rd ? roundBody(hb, o.y0, o.y1, seed) : L.geo.block(-hb, hb, o.y0, o.y1, -hb, hb, { seed: seed, cell: 0.06 }), K.lower);
    if (!o.whole && o.band) {
      K.low = piece(rd ? roundBody(hb, o.y0, ya, seed) : L.geo.block(-hb, hb, o.y0, ya, -hb, hb, { seed: seed, cell: 0.06 }), K.lower);
      K.up = piece(rd ? roundBody(hb, yb, o.y1, seed + 1) : L.geo.block(-hb, hb, yb, o.y1, -hb, hb, { seed: seed + 1, cell: 0.06 }), K.upper);
      /* the band: a core and the cover in loose pieces (two rows) */
      var ci = hb - COVER - 0.004;
      K.core = new R.Mesh(rd ? new R.CylinderGeometry(ci, ci, yb - ya, 40, 14).translate(0, (ya + yb) / 2, 0) : new R.BoxGeometry(2 * ci, yb - ya, 2 * ci, 8, 14, 8).translate(0, (ya + yb) / 2, 0), new R.MeshStandardMaterial({ map: L.tex('conc_d'), normalMap: L.tex('conc_n', true), color: 0xb9b7b2, roughness: 0.97, metalness: 0 })); /* crushed concrete stays grey: the cast concrete photo, no force tint (the rubble photo has red brick bits) */
      K.core.castShadow = true; K.core.receiveShadow = true; K.core.visible = false; K.core.userData.rest0 = Float32Array.from(K.core.geometry.attributes.position.array); K.band.add(K.core);
      /* the crushed core is broken and lumpy: a fixed noise per vertex, scaled by the crush */
      K.core.userData.nz = (function () { var r0 = K.core.userData.rest0, a = new Float32Array(r0.length / 3); for (var i = 0; i < a.length; i++) { var x = r0[3 * i], y = r0[3 * i + 1], z = r0[3 * i + 2]; a[i] = Math.sin(x * 61 + y * 37) * 0.5 + Math.sin(z * 53 - y * 71) * 0.35 + Math.sin(x * 23 + z * 29 + y * 19) * 0.4; } return a; })();
      var y1r = ya + (yb - ya) * (0.3 + rr() * 0.08), y2r = ya + (yb - ya) * (0.64 + rr() * 0.08), rows = rd ? [[ya, (y1r + y2r) / 2], [(y1r + y2r) / 2, yb]] : [[ya, y1r], [y1r, y2r], [y2r, yb]];
      rows.forEach(function (row, ri) {
        if (rd) { var n = 7, off = rr() * 0.5; for (var i = 0; i < n; i++) { var a0 = off + i / n * Math.PI * 2, a1 = off + (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
          var m = piece(ringSeg(hb, ci, row[0], row[1], a0, a1, seed * 10 + i + ri * 7), K.band); K.chunks.push({ m: m, nx: Math.cos(am), nz: Math.sin(am), y: (row[0] + row[1]) / 2, d: rr(), stay: rr() < 0.15, i: i + ri * n }); } }
        else {
          /* four sides, each in two or three pieces; the front and back run to the corners */
          var cuts = [-hb, -hb + b * (0.2 + rr() * 0.1), -b * 0.05 + rr() * b * 0.1, hb - b * (0.2 + rr() * 0.1), hb];
          [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(function (sd, si) {
            for (var p = 0; p + 1 < cuts.length; p++) {
              var u0 = cuts[p], u1 = cuts[p + 1], geo;
              if (sd[0] === 0) { u0 = Math.max(u0, -ci); u1 = Math.min(u1, ci); if (u1 - u0 < 0.02) continue; geo = sd[1] > 0 ? L.geo.block(u0, u1, row[0], row[1], ci, hb, { seed: seed * 5 + si * 3 + p, cell: 0.05, chips: 1 }) : L.geo.block(u0, u1, row[0], row[1], -hb, -ci, { seed: seed * 5 + si * 3 + p, cell: 0.05 }); }
              else geo = sd[1] > 0 ? L.geo.block(ci, hb, row[0], row[1], u0, u1, { seed: seed * 7 + si * 3 + p, cell: 0.05 }) : L.geo.block(-hb, -ci, row[0], row[1], u0, u1, { seed: seed * 7 + si * 3 + p, cell: 0.05 });
              var m = piece(geo, K.band), um = (u0 + u1) / 2;
              K.chunks.push({ m: m, nx: sd[0] === 1 ? sd[1] : um / hb * 0.3, nz: sd[0] === 0 ? sd[1] : um / hb * 0.3, y: (row[0] + row[1]) / 2, d: rr(), stay: false, i: K.chunks.length });
            }
          });
        }
      });
      K.chunks.forEach(function (c) { var a = Math.atan2(c.nz, c.nx) + (rr() - 0.5) * 1.1; c.nx = Math.cos(a); c.nz = Math.sin(a); });
    }
    /* cracks: upright, fine at first, on every face (the round column: on lines round it); in the parts above and below the band */
    var faces = [];
    if (rd) for (var f = 0; f < 10; f++) { var a = f / 10 * Math.PI * 2 + 0.2; faces.push({ o: V(hb * Math.cos(a), 0, hb * Math.sin(a)), u: V(-Math.sin(a), 0, Math.cos(a)), v: V(0, 1, 0), n: V(Math.cos(a), 0, Math.sin(a)), w: 0 }); }
    else [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (n) { faces.push({ o: n[0] ? V(n[0] * hb, 0, n[0] * hb) : V(-hb, 0, n[1] * hb), u: n[0] ? V(0, 0, -n[0]) : V(1, 0, 0), v: V(0, 1, 0), n: V(n[0], 0, n[1]), w: b }); });
    if (!o.whole && o.band) faces.forEach(function (P, fi) {
      var ns = 2;
      for (var c = 0; c < ns; c++) { var uu = rd ? (c - 0.5) * 0.06 : b * (0.25 + 0.5 * c) + (rr() - 0.5) * b * 0.12;
        var dn = L.force.crack({ plane: P, from: [uu, ya + 0.01], angle: -Math.PI / 2, length: 0.35 + rr() * 0.4, width: 0.0042, branches: 0.5, wander: 0.5, seed: seed * 100 + fi * 7 + c }); dn.userData.t0 = rr() * 0.35; K.lower.add(dn); K.cracks.push(dn);
        var up = L.force.crack({ plane: P, from: [uu + (rr() - 0.5) * 0.02, yb - 0.01], angle: Math.PI / 2, length: 0.3 + rr() * 0.35, width: 0.0042, branches: 0.5, wander: 0.5, seed: seed * 100 + fi * 7 + c + 50 }); up.userData.t0 = rr() * 0.35; K.upper.add(up); K.cracks.push(up);
        /* across the band too (on the cover pieces it is hidden when they go) */
        var bd = L.force.crack({ plane: P, from: [uu, ya + 0.02], angle: Math.PI / 2, length: yb - ya - 0.03, width: 0.0035, branches: 0.6, wander: 0.6, seed: seed * 100 + fi * 7 + c + 90 }); bd.userData.t0 = 0.1 + rr() * 0.2; bd.userData.band = true; K.band.add(bd); K.cracks.push(bd);
      }
    });
    K.faces = faces;
    /* the cage */
    K.setCage = function (n, dia, ys, hook) {
      K.cage.children.slice().forEach(function (m) { K.cage.remove(m); if (m.geometry && !m.userData.cached) m.geometry.dispose(); });
      K.bars = []; K.links = []; var ld = (o.link || 8) * MM, pts = [], r = dia * MM / 2, mb = L.mat.rust({ key: key + 'b' }), ml = L.mat.rust({ key: key + 'l', seed: 5 }); K.mb = mb; K.ml = ml;
      var xy = [];
      if (rd) { var rb = hb - COVER - ld - r; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; xy.push([rb * Math.cos(a), rb * Math.sin(a)]); } }
      else { var q = hb - COVER - ld - r; xy = [[-q, -q], [q, -q], [q, q], [-q, q]]; if (n >= 6) xy.push([0, -q], [0, q]); if (n >= 8) xy.push([-q, 0], [q, 0]); }
      xy.forEach(function (p) {
        var m = L.geo.rebar(V(p[0], o.y0 - 0.3, p[1]), V(p[0], o.y1 + 0.1, p[1]), dia, { material: mb }); m.geometry = m.geometry.clone(); L.geo.keepRest(m.geometry);
        m.userData.rest0 = Float32Array.from(m.geometry.attributes.position.array); K.cage.add(m); K.bars.push({ m: m, x: p[0], z: p[1], y0: o.y0 - 0.3 });
      });
      K.ys = ys; K.hook = hook || 135;
      ys.forEach(function (y, i) {
        var l;
        if (rd) { var rc = hb - COVER - ld / 2; l = new R.Mesh(hoopGeo(rc, o.link || 8, K.hook, 0, 0.4 + i * 1.7), ml); l.castShadow = l.receiveShadow = true; l.userData.rc = rc; }
        else { l = L.geo.stirrup(b - 2 * COVER - ld, b - 2 * COVER - ld, o.link || 8, { material: ml }); l.rotation.x = -Math.PI / 2; l.rotation.z = (i % 4) * Math.PI / 2; }
        l.position.y = y; l.userData.y = y; l.userData.i = i; K.cage.add(l); K.links.push(l);
        xy.forEach(function (p) { pts.push(V(p[0] * 1.0, y, p[1] * 1.0)); });
      });
      if (pts.length) { K.ties = L.geo.ties(pts, r); K.cage.add(K.ties); }
      K.bars.forEach(function (bb) { L.force.field(bb.m, function () { return -1; }); });
      K._s = null; K._gk = null; L.moved();
    };
    K.setCage(o.bars[0], o.bars[1], o.ys, o.hook);
    K.fieldAll = function (fn) { K.conc.forEach(function (m) { L.force.field(m, fn); }); };
    K.fieldAll(function () { return -1; });
    /* rubble at the foot */
    K.rub = W.rubble({ n: rd ? 16 : 14, size: [0.015, 0.06], spread: hb + 0.35, seed: seed + 3 }); K.rub.position.y = o.foot == null ? G0 : o.foot; K.rub.visible = false; K.group.add(K.rub);
    K.rub.children.forEach(function (m) { m.userData.s0 = m.scale.x; });
    K.set = function (s) {
      var k = JSON.stringify(s); if (k === K._s) return; K._s = k;
      var dy = 0, sp = s.spall || 0, bow = s.bow || 0, sw = s.sway || 0;
      L.force.show(K.mat, (s.fk || 0.36) * (s.field || 0)); L.force.show(K.mb, 0.6 * (s.steel || 0)); /* a muted tone: concrete still reads as concrete */
      /* one cast piece at rest; the pieces only once it starts to fail */
      var failing = !o.whole && o.band && (sp > 0 || (s.crush || 0) > 0 || (s.open || 0) > 0.05);
      K.body.visible = !failing; if (K.low) { K.low.visible = K.up.visible = !!failing; K.chunks.forEach(function (c) { c.m.visible = !!failing; }); }
      K.upper.position.y = -dy;
      K.cracks.forEach(function (c) { var t = cl(((s.crack || 0) - c.userData.t0) / (1 - c.userData.t0)); c.grow(c.userData.band && sp > 0.05 ? 0 : t); });
      /* cover pieces: most let go after their own delay, fall and come to rest on the floor, turned over; a few stay, pushed out */
      var foot = o.foot == null ? G0 : o.foot, E = new R.Euler(), pc = V(0, 0, 0), q = V(0, 0, 0);
      K.chunks.forEach(function (c) {
        var t = sp - c.d * 0.8; if (t <= 0 || !failing) { c.m.position.set(0, 0, 0); c.m.rotation.set(0, 0, 0); return; }
        pc.set(c.nx * hb * 0.9, c.y, c.nz * hb * 0.9);
        if (c.stay) { var a = 0.28 * cl(t * 3); E.set(c.nz * a, 0, -c.nx * a); c.m.rotation.copy(E); q.copy(pc).applyEuler(E); c.m.position.set(pc.x - q.x + c.nx * 0.012 * cl(t * 3), pc.y - q.y - dy * 0.5, pc.z - q.z + c.nz * 0.012 * cl(t * 3)); return; }
        var drop = c.y - foot - 0.035, tf = Math.sqrt(2 * drop / 9.8), u = Math.min(t, tf), f = Math.min(1, t / tf), out = 0.06 + 0.22 * c.d;
        var rot = (1.3 + 0.9 * c.d) * f * f; E.set(c.nz * rot, c.d * 2 * f, -c.nx * rot); c.m.rotation.copy(E); q.copy(pc).applyEuler(E);
        /* the piece's middle goes from pc to its landing place; the rotation is about the middle */
        c.m.position.set(pc.x - q.x + c.nx * out * f, pc.y - q.y + Math.max(-4.9 * u * u, -drop), pc.z - q.z + c.nz * out * f);
      });
      var ck = (s.crush || 0).toFixed(3); if (K.core) K.core.visible = !!failing && sp > 0.02;
      if (K.core && K._ck !== ck) { K._ck = ck; var cg = K.core.geometry.attributes.position, r0 = K.core.userData.rest0, nzA = K.core.userData.nz, yc = (ya + yb) / 2, hh = (yb - ya) / 2, cr = s.crush || 0;
        for (var i = 0; i < cg.count; i++) { var x = r0[3 * i], y = r0[3 * i + 1], z = r0[3 * i + 2], v = (y - yc) / hh, bul = 1 + cr * 0.16 * (1 - v * v) + (0.05 + 0.14 * cr) * nzA[i] * (1 - 0.6 * v * v);
          cg.setXYZ(i, x * bul, y - dy * (v + 1) / 2 + 0.01 * nzA[i] * cr, z * bul); } cg.needsUpdate = true; K.core.geometry.computeVertexNormals(); }
      K.rub.visible = sp > 0.3; K.rub.children.forEach(function (m, i) { m.scale.setScalar(m.userData.s0 * cl((sp - 0.3 - i * 0.02) * 3)); });
      /* bars: bow out between the stirrups round the band; above it they come down with the crush; a slender column sways */
      var gk = bow.toFixed(3) + ':' + sw.toFixed(4) + ':' + (s.open || 0).toFixed(3); if (K._gk === gk) { L.moved(); return; } K._gk = gk;
      var lo = -1e9, hi = 1e9; (K.ys || []).forEach(function (y) { if (y <= ya + 0.02 && y > lo) lo = y; if (y >= yb - 0.02 && y < hi) hi = y; });
      if (lo < -1e8) lo = ya; if (hi > 1e8) hi = yb; K.bowSpan = [lo, hi];
      K.bars.forEach(function (bb, bi) {
        var p = bb.m.geometry.attributes.position, r0 = bb.m.userData.rest0, rl = Math.hypot(bb.x, bb.z) || 1, nx = bb.x / rl, nz = bb.z / rl, amp = bow * (0.045 + 0.012 * Math.sin(bi * 2.3));
        for (var i = 0; i < p.count; i++) { var x = r0[3 * i], y = r0[3 * i + 1], z = r0[3 * i + 2], wy = y + bb.y0, out = 0, dd = 0;
          if (wy > lo && wy < hi) { var v = (wy - lo) / (hi - lo); out = amp * Math.sin(Math.PI * v); dd = dy * v; } else if (wy >= hi) dd = dy;
          var sx = sw * Math.sin(Math.PI * cl((wy - o.y0) / (o.y1 - o.y0)));
          p.setXYZ(i, x + nx * out + sx, y - dd, z + nz * out); }
        p.needsUpdate = true; bb.m.geometry.computeVertexNormals(); bb.m.geometry.computeBoundingSphere();
      });
      if (K.ties) K.ties.visible = Math.abs(sw) < 0.004 && bow < 0.01;
      /* stirrups above the band come down with it; the one that opens unwraps */
      K.links.forEach(function (l) { var y = l.userData.y; l.position.y = y - (y >= hi - 0.001 ? dy : 0); l.position.x = sw * Math.sin(Math.PI * cl((y - o.y0) / (o.y1 - o.y0))); });
      if (o.openAt != null && K.links[o.openAt] && rd) { var lk = K.links[o.openAt], ou = s.open || 0; if (lk.userData.ou !== ou) { lk.userData.ou = ou; lk.geometry.dispose(); lk.geometry = hoopGeo(lk.userData.rc, o.link || 8, K.hook, ou, 0.4 + o.openAt * 1.7); } }
      /* a slender column: the whole body bends sideways (x), its field squeezes the inner side and pulls the outer */
      if (o.whole) { var bp = K.body.geometry.attributes.position, br = K.body.geometry.attributes.rest;
        for (var j = 0; j < bp.count; j++) { var yy = br.getY(j); bp.setX(j, br.getX(j) + sw * Math.sin(Math.PI * cl((yy - o.y0) / (o.y1 - o.y0)))); }
        bp.needsUpdate = true; K.body.geometry.computeVertexNormals(); K.body.geometry.computeBoundingSphere(); }
      L.moved();
    };
    K.xray = function (a) { L.view.xray(K.conc, a); K.cracks.forEach(function (c) { c.material.opacity = 1; }); };
    K.dispose = function () { if (K.group.parent) K.group.parent.remove(K.group); };
    return K;
  }
  function stirrupYs(y0, y1, mid, ends) {
    /* stirrups from y0 to y1: at `ends` for 400 mm next to each end, `mid` between */
    var ys = [], y = y0 + 0.05;
    while (y < y0 + 0.4 - 1e-6 && y < y1 - 0.05) { ys.push(y); y += ends; }
    var y2 = Math.max(y, y0 + 0.4); while (y2 < y1 - 0.4 - 1e-6) { ys.push(y2); y2 += mid; }
    var top = []; y = y1 - 0.05; while (y > y1 - 0.4 + 1e-6 && y > ys[ys.length - 1] + 0.05) { top.push(y); y -= ends; }
    return ys.concat(top.reverse());
  }

  /* =====================================================================================================
     STEP 1: floor by floor from the top, each storey's load drops as a pulse; the squeeze in the column deepens with each
     ===================================================================================================== */
  function sqCol(tag, n, dia, band) {
    var ys = []; for (var y = PAD.y1 + 0.1; y < COLTOP - 0.05; y += 0.2) ys.push(+y.toFixed(3));
    return makeCol({ shape: 'sq', b: 0.35, y0: PAD.y1, y1: COLTOP, band: band || [1.25, 1.85], bars: [n, dia], link: 10, ys: ys, key: 'csq' + tag, seed: 7 });
  }
  function build1(g) {
    var o = {}; o.K = sqCol('1', 6, 32); g.add(o.K.group);
    o.arrow = L.force.arrow({ r: 0.014 }); g.add(o.arrow);
    o.T = Math.max(11.5, dur('s1') + 4);
    return o;
  }
  function apply1(t, o) {
    var F = SITE.F, T = o.T, t1 = 5.0, t2 = 7.6;
    if (F.n !== 2) F.show(2);
    /* camera (lead review 13:40Z): first the column WITH its two floors above, three quarter from outside the frame, while
       the push comes down from the roof and the floor; then down and in to the column's foot and its pit */
    S.path([{ t: 0, p: [13.6, 5.4, 9.2], q: [0, 3.0, 0] }, { t: t2 + 0.8, p: [12.2, 4.9, 8.3], q: [0, 2.6, 0], mv: t2 + 0.8 }, { t: T, p: [3.6, 2.4, 1.8], q: [0, 0.2, 0], mv: Math.min(3.2, T - t2 - 0.8) }], t);
    /* two pulses, roof first: the front runs from the floor down to the pad */
    var f1 = t < t1 ? -9 : LV[1] - (LV[1] - PAD.y1) * sm(t, t1, t1 + 1.6), f2 = t < t2 ? -9 : LV[0] - (LV[0] - PAD.y1) * sm(t, t2, t2 + 1.3);
    var front = t >= t2 ? f2 : f1, active = (t >= t1 && t < t1 + 1.7) || (t >= t2 && t < t2 + 1.4);
    if (o._front !== Math.round(front * 50) || o._act !== active) { o._front = Math.round(front * 50); o._act = active;
      SITE.F.innerField(function (x, y) { var u = y - front; return -(t >= t1 + 1.6 ? 0.5 : (y < front ? 0.5 : 0)) - (active ? 0.5 * Math.exp(-u * u / 0.15) : 0); }); }
    L.force.show(SITE.F.mat, t >= t1 ? 0.45 : 0);
    /* the ground storey column: one half of the full squeeze after the roof, all of it after the first floor */
    var a = 0.5 * sm(t, t1 + 1.2, t1 + 1.7) + 0.5 * sm(t, t2 + 0.9, t2 + 1.4);
    o.K.set({ field: a, fk: 0.45 });
    /* the arrow on the floor whose load is dropping */
    var lvA = t >= t2 ? LV[0] : LV[1], ta = t >= t2 ? t2 : t1, aa = sm(t, ta - 0.4, ta) * (1 - sm(t, ta + 0.9, ta + 1.4));
    o.arrow.fade(aa); o.arrow.set(V(0.75, lvA + 1.05, 0.75), V(0, -1, 0), 1.0);
  }

  /* =====================================================================================================
     STEP 2: storeys and their loads (practice)
     ===================================================================================================== */
  var P2 = { n: 1, sel: 0, fl: [{ Gk: 500, Qk: 500 }, { Gk: 500, Qk: 500 }, { Gk: 500, Qk: 500 }, { Gk: 500, Qk: 500 }], run: -1, res: null, grow: 9, since: 9 };
  var RUN2 = 6.2;
  function build2(g) {
    var o = {}; o.K = sqCol('2', 6, 32); g.add(o.K.group);
    o.tgt = qt(8.9, 0.16, 8.9); g.add(o.tgt);
    o.lab = S.label('', ''); o.lab.g = g; o.arrow = L.force.arrow({ r: 0.014 }); g.add(o.arrow);
    return o;
  }
  function list2() { return P2.fl.slice(0, P2.n); }
  function refresh2(o) {
    var F = SITE.F, r = X.storeyCheck(list2()), a = P2.run < 0 ? -1 : P2.run;
    var top2 = LV[Math.max(1, P2.n - 1)], ty = (top2 + 0.1) / 2 + 0.3, dd = (top2 + 1.6) / 0.536 * 1.12, far = { t: 0, p: [ty * 0 + dd * 0.888, ty + dd * 0.055, dd * 0.444], q: [0, ty, 0] };
    /* far and low: the line to the column passes under the first floor; on a crush the camera comes in to the column */
    if (!St.cam) S.path(P2.res && P2.res.why === 'crush' && a >= 0 ? [far, { t: 3.6, p: [3.3, 2.2, 1.65], q: [0, 1.25, 0], mv: 1.4 }] : [far], a < 0 ? 0 : a);
    F.show(P2.n);
    /* a storey just added rises: its columns grow from the floor below */
    var gr = cl(P2.grow / 0.8);
    F.cols.forEach(function (c) { var top = c.storey === P2.n - 1 && P2.grow < 0.8, s = top ? Math.max(0.02, gr) : 1; c.mesh.scale.y = s; c.mesh.position.y = c.y0 * (1 - s); c.joint.visible = c.storey < P2.n && (!top || gr > 0.98); });
    var lvTop = LV[P2.n - 1]; F.slab(P2.n - 1).forEach(function (m) { m.visible = gr > 0.98; });
    F.beams.forEach(function (b) { if (b.level === lvTop) b.mesh.visible = gr > 0.98; });
    o.tgt.position.set(0, lvTop - 0.075, 0); o.tgt.visible = P2.run < 0 && gr > 0.98;
    /* the load: the squeeze in the column follows Pu / N while nothing runs; on Test the floors' loads drop one by one */
    var ratio = Math.min(1, r.Pu / r.N), field = ratio, crush = 0, crack = 0, spall = 0, bow = 0;
    var front = -9;
    if (a >= 0) {
      var per = 2.0 / P2.n, k = Math.min(P2.n - 1, Math.floor(a / per)), u = (a - k * per) / per, lv = LV[P2.n - 1 - k];
      front = a < 2.0 ? lv - (lv - PAD.y1) * sm(u, 0, 0.9) : -9;
      field = Math.min(1, ratio * Math.min(1, 0.3 + a / 2.0));
      o.arrow.fade(a < 2.0 ? 1 - sm(u, 0.5, 0.9) : 0); o.arrow.set(V(0.75, lv + 1.05, 0.75), V(0, -1, 0), 1.0);
      if (r.why === 'crush') { var c = a - 2.2; crack = sm(c, 0, 1.0); spall = c > 1.0 ? (c - 1.0) : 0; bow = sm(c, 1.3, 2.4); crush = sm(c, 1.8, 3.0); }
    } else o.arrow.fade(0);
    F.innerField(function (x, y) { var u = y - front; return -0.5 * ratio - (front > -5 ? 0.5 * Math.exp(-u * u / 0.15) : 0); });
    L.force.show(F.mat, 0.3);
    o.K.set({ field: field, crack: crack, spall: spall, bow: bow, crush: crush, steel: 0 });
    var moving = P2.since < 1.6; o.lab.text('P<sub>u</sub> = ' + kn(r.Pu)).at(0.5, 2.25, 0.5).show(moving || a >= 0 ? 1 : 0);
    var out = document.getElementById('c2out'); if (out) out.innerHTML = 'P<sub>u</sub> = 1.4 × ' + r.Gk + ' + 1.6 × ' + r.Qk + ' = <b>' + kn(r.Pu) + '</b><br><small style="margin:0">The column carries ' + kn(r.N) + '</small>';
    L.moved();
  }
  function controls2(el) {
    var f = P2.fl[P2.sel];
    el.innerHTML = '<div class="sc-row"><span>Storeys</span><span class="sc-step"><button data-n="-1" aria-label="One storey less">−</button><output id="c2n">' + P2.n + '</output><button data-n="1" aria-label="One storey more">+</button></span></div>' +
      '<div class="sc-tabs">' + list2().map(function (s, i) { return '<button data-f="' + i + '"' + (i === P2.sel ? ' class="on"' : '') + '>Floor ' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<div class="sc-row"><span>G<sub>k</sub></span><span class="sc-step"><button data-g="-100" aria-label="Less dead load">−</button><output>' + f.Gk + ' kN</output><button data-g="100" aria-label="More dead load">+</button></span></div>' +
      '<div class="sc-row"><span>Q<sub>k</sub></span><span class="sc-step"><button data-q="-100" aria-label="Less imposed load">−</button><output>' + f.Qk + ' kN</output><button data-q="100" aria-label="More imposed load">+</button></span></div>' +
      '<div id="c2out" class="sc-out"></div>';
    function changed() { P2.run = -1; P2.res = null; P2.since = 0; ctx.result(null); ctx.busy(false); controls2(el); }
    el.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { var n = Math.max(1, Math.min(4, P2.n + (+b.dataset.n))); if (n > P2.n) P2.grow = 0; P2.n = n; P2.sel = Math.min(P2.sel, n - 1); if (+b.dataset.n > 0) P2.sel = n - 1; changed(); }); });
    el.querySelectorAll('[data-f]').forEach(function (b) { b.addEventListener('click', function () { P2.sel = +b.dataset.f; controls2(el); }); });
    el.querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { var s = P2.fl[P2.sel]; s.Gk = Math.max(300, Math.min(700, s.Gk + (+b.dataset.g))); changed(); }); });
    el.querySelectorAll('[data-q]').forEach(function (b) { b.addEventListener('click', function () { var s = P2.fl[P2.sel]; s.Qk = Math.max(300, Math.min(700, s.Qk + (+b.dataset.q))); changed(); }); });
    if (G[1]) refresh2(G[1].o);
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = X.storeyCheck(list2()); P2.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    var busy = false; if (P2.since < 1.6) { P2.since += dt; busy = true; } if (P2.grow < 0.8) { P2.grow += dt; busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); var r = P2.res;
        if (r.ok) { ctx.result(true, r.Pu === r.next ? 'It holds.' : 'It holds. One more storey would crush it.'); ctx.done(1); }
        else if (r.why === 'room') ctx.result(false, 'It holds, and one more storey still fits.');
        else ctx.result(false, 'Pu ' + kn(r.Pu) + ' is more than the ' + kn(r.N) + ' it carries. It crushes.'); }
    }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.n = 1; P2.sel = 0; P2.fl.forEach(function (s) { s.Gk = 500; s.Qk = 500; }); P2.run = -1; P2.res = null; P2.since = 9; P2.grow = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  /* =====================================================================================================
     STEP 3: the bars (practice, x ray). Pu = 3000 from two storeys
     ===================================================================================================== */
  var P3 = { n: 4, dia: 20, run: -1, res: null, since: 9 }, RUN3 = 5.0;
  function build3(g) {
    var o = {}; o.K = sqCol('3', P3.n, P3.dia); g.add(o.K.group);
    o.tgt = qt(0.36, COLTOP - G0, 0.36); o.tgt.position.set(0, (COLTOP + G0) / 2, 0); g.add(o.tgt);
    o.arrow = L.force.arrow({ r: 0.012 }); g.add(o.arrow);
    return o;
  }
  function refresh3(o) {
    var F = SITE.F; F.show(2); F.cols.forEach(function (c) { c.mesh.scale.y = 1; c.mesh.position.y = 0; });
    if (!St.cam) S.path([{ t: 0, p: [3.3, 2.2, 1.65], q: [0, 1.25, 0] }], 0);
    var k = P3.n + ':' + P3.dia; if (o._k !== k) { o._k = k; o.K.setCage(P3.n, P3.dia, o.K.ys, 135); }
    var r = X.barsCheck(P3.n, P3.dia), a = P3.run < 0 ? -1 : P3.run, crack = 0, spall = 0, bow = 0, crush = 0, fc = 0, fs = 0;
    o.tgt.visible = P3.run < 0;
    if (a >= 0) { fc = sm(a, 0.2, 1.2); fs = fc * (r.steel / (r.concrete + r.steel)) * 1.6;
      if (!r.ok) { var c = a - 1.6; crack = sm(c, 0, 0.8); spall = c > 0.8 ? c - 0.8 : 0; bow = sm(c, 1.0, 2.0); crush = sm(c, 1.5, 2.6); } }
        o.K.xray(a > 1.6 && !r.ok ? 0.55 * (1 - sm(a, 1.6, 2.2)) + 0.25 : 0.72);
    o.K.set({ field: fc, steel: Math.min(1, fs), crack: crack, spall: spall, bow: bow, crush: crush });
    var out = document.getElementById('c3out'); if (out) out.innerHTML = 'N = ' + kn(r.N) + '<small>concrete ' + kn(r.concrete) + ', steel ' + kn(r.steel) + '</small><br>P<sub>u</sub> = ' + kn(r.Pu);
    L.moved();
  }
  function controls3(el) {
    el.innerHTML = '<div class="sc-row"><span>Bars</span><span class="sc-chips">' + [4, 6, 8].map(function (n) { return '<button data-n="' + n + '"' + (n === P3.n ? ' class="on"' : '') + '>' + n + '</button>'; }).join('') + '</span></div>' +
      '<div class="sc-row"><span>Size</span><span class="sc-chips">' + [16, 20, 32].map(function (d) { return '<button data-d="' + d + '"' + (d === P3.dia ? ' class="on"' : '') + '>T' + d + '</button>'; }).join('') + '</span></div>' +
      '<div id="c3out" class="sc-out"></div>';
    function changed() { P3.run = -1; P3.res = null; P3.since = 0; ctx.result(null); ctx.busy(false); controls3(el); }
    el.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { P3.n = +b.dataset.n; changed(); }); });
    el.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { P3.dia = +b.dataset.d; changed(); }); });
    if (G[2]) refresh3(G[2].o);
  }
  function test3() { if (P3.run >= 0 && P3.run < RUN3) return; P3.res = X.barsCheck(P3.n, P3.dia); P3.run = 0; ctx.busy(true); ctx.result(null); }
  function tick3(dt, o) {
    var busy = false; if (P3.since < 1.6) { P3.since += dt; busy = true; }
    if (P3.run >= 0 && P3.run < RUN3) {
      P3.run = Math.min(RUN3, P3.run + dt); busy = true;
      if (P3.run >= RUN3) { ctx.busy(false); var r = P3.res;
        if (r.ok) { ctx.result(true, 'It carries Pu. Concrete ' + kn(r.concrete) + ', steel ' + kn(r.steel) + '.'); ctx.done(2); }
        else ctx.result(false, 'N is ' + kn(r.N) + ', less than Pu. It crushes.'); }
    }
    if (busy) refresh3(o); return busy;
  }
  function reset3() { P3.n = 4; P3.dia = 20; P3.run = -1; P3.res = null; P3.since = 9; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); }

  /* =====================================================================================================
     STEP 4: the round column of image122 overloaded (watch). Stirrups at 400: the bars bow between two of them
     ===================================================================================================== */
  function rdCol(tag, mid, ends, hook, band, openAt) {
    return makeCol({ shape: 'rd', b: 0.4, y0: PAD.y1, y1: COLTOP, band: band, bars: [6, 25], link: 8, ys: stirrupYs(G0, COLTOP - 0.45, mid, ends).concat([PAD.y1 + 0.1, PAD.y1 + 0.45]).sort(function (a, b) { return a - b; }), hook: hook, key: 'crd' + tag, seed: 11, openAt: openAt });
  }
  function build4(g) {
    var o = {}; o.K = rdCol('4', 0.4, 0.4, 135, [1.05, 1.62]); g.add(o.K.group);
    o.arrow = L.force.arrow({ r: 0.014 }); g.add(o.arrow);
    o.T = Math.max(12.5, dur('s4') + 5); o.tC = wt('s4', 'cover', 1.6); o.tB = wt('s4', 'bars', 3.0); o.tK = wt('s4', 'core', 4.6);
    return o;
  }
  function apply4(t, o) {
    var F = SITE.F; if (F.n !== 2) F.show(2);
    var t0 = Math.max(1.4, o.tC - 0.6), T = o.T;
    S.path([{ t: 0, p: [3.9, 2.3, 1.95], q: [0, 1.25, 0] }, { t: t0 + 1.6, p: [2.75, 1.85, 1.4], q: [0, 1.3, 0], mv: 2.2 }, { t: T - 0.5, p: [2.35, 1.6, 1.25], q: [0, 1.15, 0], mv: T - t0 - 2.6 }], t);
    var fl = sm(t, 0.2, t0), crack = sm(t, t0, t0 + 0.9), spall = t > t0 + 0.8 ? t - t0 - 0.8 : 0, bow = sm(t, t0 + 1.2, t0 + 2.0), crush = sm(t, t0 + 1.7, t0 + 2.5);
    o.K.set({ field: fl, crack: crack, spall: spall, bow: bow, crush: crush, steel: bow * 0.8 });
    /* x ray once the core is open, so the whole cage round the crushed band shows */
    var xa = 0.7 * sm(t, t0 + 2.6, t0 + 3.4); if (o._xa !== xa) { o._xa = xa; o.K.xray(xa); }
    if (!SITE.F._ff) { SITE.F._ff = true; SITE.F.innerField(function () { return -0.9; }); } L.force.show(SITE.F.mat, 0.3 * fl);
  }

  /* =====================================================================================================
     STEP 5: stirrups (practice, x ray): middle spacing, ends spacing, hook. Test at 2600 kN
     ===================================================================================================== */
  var P5 = { mid: 450, ends: 360, hook: 90, run: -1, res: null, since: 9 }, RUN5 = 5.0;
  function build5(g) { var o = { g: g }; o.dm = L.view.dim(S, { parent: g }); o.de = L.view.dim(S, { parent: g }); o.tgt = qt(0.42, COLTOP - G0, 0.42); o.tgt.position.set(0, (COLTOP + G0) / 2, 0); g.add(o.tgt); o.arrow = L.force.arrow({ r: 0.012 }); g.add(o.arrow); return o; }
  function col5(o) {
    var r = P5.res, why = r && P5.run >= 0 ? r.why : null, k = P5.mid + ':' + P5.ends + ':' + P5.hook + ':' + why;
    if (o._k === k) return o.K; o._k = k; if (o.K) { o.K.dispose(); }
    var ys = stirrupYs(G0, COLTOP - 0.45, P5.mid * MM, P5.ends * MM);
    /* where it fails: ends too wide, just under the beam; middle too wide, at mid height; a 90 degree hook, where that stirrup is */
    var band = [1.0, 1.55], openAt = null;
    if (why === 'ends') { band = [COLTOP - 0.45 - 0.42, COLTOP - 0.47]; }
    else if (why === 'mid') { var mids = ys.filter(function (y) { return y > G0 + 0.4 && y < COLTOP - 0.85; }); var j = Math.max(0, Math.floor(mids.length / 2) - 1); band = [mids[j] + 0.03, (mids[j + 1] || mids[j] + P5.mid * MM) - 0.03]; }
    else if (why === 'hook') { var hy = ys.filter(function (y) { return y > 0.9 && y < 1.8; })[0] || 1.2; band = [hy - 0.22, hy + 0.22]; }
    var all = ys.concat([PAD.y1 + 0.1, PAD.y1 + 0.45]).sort(function (a, b) { return a - b; });
    if (why === 'hook') openAt = all.indexOf(ys.filter(function (y) { return y > 0.9 && y < 1.8; })[0]);
    o.K = makeCol({ shape: 'rd', b: 0.4, y0: PAD.y1, y1: COLTOP, band: band, bars: [6, 25], link: 8, ys: all, hook: P5.hook, key: 'crd5', seed: 13, openAt: openAt });
    o.g.add(o.K.group); o.ys = ys; return o.K;
  }
  function refresh5(o) {
    var F = SITE.F; F.show(2);
    if (!St.cam) S.path([{ t: 0, p: [3.3, 2.15, 1.7], q: [0, 1.25, 0] }], 0);
    var K = col5(o), r = P5.res, a = P5.run < 0 ? -1 : P5.run, why = r ? r.why : null, crack = 0, spall = 0, bow = 0, crush = 0, open = 0, fl = 0;
    o.tgt.visible = P5.run < 0;
    if (a >= 0) { fl = sm(a, 0.2, 1.2);
      if (!r.ok) { var c = a - 1.4;
        if (why === 'hook') { open = sm(c, 0, 0.8); crack = sm(c, 0.3, 1.0); spall = c > 0.9 ? c - 0.9 : 0; bow = sm(c, 1.1, 1.9); crush = sm(c, 1.6, 2.4); }
        else { crack = sm(c, 0, 0.8); spall = c > 0.7 ? c - 0.7 : 0; bow = sm(c, 0.9, 1.7); crush = sm(c, 1.4, 2.3); } } }
    K.xray(a > 1.4 && r && !r.ok ? 0.75 - 0.35 * sm(a, 1.4, 2.0) : 0.75);
    K.set({ field: fl, crack: crack, spall: spall, bow: bow, crush: crush, open: open, steel: bow * 0.8 });
        /* dimension lines beside the column: the spacing in the middle and at the top end */
    var ys = o.ys, xm = 0.2 + 0.07, mids = ys.filter(function (y) { return y > G0 + 0.45 && y < COLTOP - 0.9; }), m0 = mids[Math.floor(mids.length / 2) - 1] || mids[0], m1 = mids[Math.floor(mids.length / 2)] || m0 + P5.mid * MM;
    o.dm.set(V(0.09, m0, -0.179), V(0.09, m1, -0.179), V(0.054, 0, -0.107)).text(P5.mid + ' mm').show(1);
    var tops = ys.filter(function (y) { return y > COLTOP - 0.9; }); var e0 = tops[tops.length - 2], e1 = tops[tops.length - 1];
    if (e0 != null) o.de.set(V(0.09, e0, -0.179), V(0.09, e1, -0.179), V(0.054, 0, -0.107)).text(P5.ends + ' mm').show(1); else o.de.show(0);
    void xm; L.moved();
  }
  function controls5(el) {
    function chips(key, vals, cur, fmt) { return '<span class="sc-chips">' + vals.map(function (v) { return '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + fmt(v) + '</button>'; }).join('') + '</span>'; }
    el.innerHTML = '<div class="sc-row"><span>Middle</span>' + chips('m', [300, 450], P5.mid, function (v) { return v; }) + '</div>' +
      '<div class="sc-row"><span>Ends</span>' + chips('e', [120, 240, 360], P5.ends, function (v) { return v; }) + '</div>' +
      '<div class="sc-row"><span>Hook</span>' + chips('h', [90, 135], P5.hook, function (v) { return v + '°'; }) + '</div>';
    function changed() { P5.run = -1; P5.res = null; P5.since = 0; ctx.result(null); ctx.busy(false); controls5(el); }
    el.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { P5.mid = +b.dataset.m; changed(); }); });
    el.querySelectorAll('[data-e]').forEach(function (b) { b.addEventListener('click', function () { P5.ends = +b.dataset.e; changed(); }); });
    el.querySelectorAll('[data-h]').forEach(function (b) { b.addEventListener('click', function () { P5.hook = +b.dataset.h; changed(); }); });
    if (G[4]) refresh5(G[4].o);
  }
  function test5() { if (P5.run >= 0 && P5.run < RUN5) return; P5.res = X.stirrupCheck(P5.mid, P5.ends, P5.hook); P5.run = 0; ctx.busy(true); ctx.result(null); if (G[4]) { G[4].o._k = null; } }
  function tick5(dt, o) {
    var busy = false; if (P5.since < 1.6) { P5.since += dt; busy = true; }
    if (P5.run >= 0 && P5.run < RUN5) {
      P5.run = Math.min(RUN5, P5.run + dt); busy = true;
      if (P5.run >= RUN5) { ctx.busy(false); var r = P5.res;
        if (r.ok) { ctx.result(true, 'It carries 2600 kN. The stirrups hold the bars in.'); ctx.done(4); }
        else if (r.why === 'hook') ctx.result(false, 'A 90 degree hook opened. The stirrup let go and the bars pushed out.');
        else if (r.why === 'ends') ctx.result(false, P5.ends >= P5.mid ? 'The ends need closer stirrups than the middle. It crushed under the beam.' : 'Too far apart at the ends. It crushed under the beam.');
        else ctx.result(false, 'Too far apart in the middle. The bars bowed out between them.'); }
    }
    if (busy) refresh5(o); return busy;
  }
  function reset5() { P5.mid = 450; P5.ends = 360; P5.hook = 90; P5.run = -1; P5.res = null; P5.since = 9; ctx.result(null); ctx.busy(false); controls5(ctx.controls()); }

  /* =====================================================================================================
     STEP 6: slender or short (practice). The column alone in its storey: height and size change live
     ===================================================================================================== */
  var P6 = { H: 3.0, b: 350, run: -1, res: null, since: 9 }, RUN6 = 4.6, F6 = {};
  function build6(g) { var o = { g: g }; o.dH = L.view.dim(S, { parent: g }); o.dB = L.view.dim(S, { parent: g }); o.arrow = L.force.arrow({ r: 0.014 }); g.add(o.arrow); o.tgt = qt(0.4, 1, 0.4); g.add(o.tgt); return o; }
  function frame6(H) {
    var k = H.toFixed(1); if (F6[k]) return F6[k];
    var top = G0 + H + TS, F = buildFrame([top, top + ST], '6' + k.replace('.', ''), [-4, 0]); F.show(2); F.group.visible = false; return (F6[k] = F);
  }
  function col6(o) {
    var r = P6.res, why = r && P6.run >= 0 ? (r.ok ? 'bow' : 'crush') : null, k = P6.H + ':' + P6.b + ':' + why;
    if (o._k === k) return o.K; o._k = k; if (o.K) o.K.dispose();
    var b = P6.b * MM, y1 = G0 + P6.H, ys = []; for (var y = PAD.y1 + 0.1; y < y1 - 0.05; y += 0.3) ys.push(y);
    var mid = (G0 + y1) / 2;
    o.K = makeCol({ shape: 'sq', b: b, y0: PAD.y1, y1: y1, whole: why !== 'crush', band: why === 'crush' ? [mid - 0.28, mid + 0.28] : null, bars: [6, 32], link: 10, ys: ys, key: 'csq6', seed: 17 });
    /* the bow: tension cracks open across the outer face (+x), at mid height */
    if (why === 'bow') {
      var P = { o: V(-b / 2 - 0.0015, 0, -b / 2), u: V(0, 0, 1), v: V(0, 1, 0), n: V(-1, 0, 0) }; o.bc = [];
      for (var i = 0; i < 7; i++) { var cy = mid + (i - 3) * 0.26 + Math.sin(i * 3.1) * 0.04, c = L.force.crack({ plane: P, from: [0.0, cy], angle: Math.sin(i * 1.7) * 0.15, length: b * (0.62 + 0.14 * Math.sin(i)), width: 0.0065, branches: 0.4, wander: 0.4, seed: 300 + i }); c.userData.cy = cy; o.K.lower.add(c); o.bc.push(c); }
      o.K.fieldAll(function (x, y) { var s = Math.sin(Math.PI * cl((y - G0) / (y1 - G0))); return -0.35 + 0.95 * (-x / (b / 2)) * s; });
    } else o.bc = null;
    o.g.add(o.K.group); return o.K;
  }
  function refresh6(o) {
    SITE.F.group.visible = false; Object.keys(F6).forEach(function (kk) { F6[kk].group.visible = false; }); var F = frame6(P6.H); F.group.visible = true;
    var b = P6.b * MM, y1 = G0 + P6.H, mid = (G0 + y1) / 2;
    if (!St.cam) S.path([{ t: 0, p: [-1.7, 0.9 + P6.H * 0.6, 4.9 + P6.H * 1.15], q: [-0.25, 0.35 + P6.H * 0.5, 0] }], 0); /* the foot and its size label clear of the caption */
    var K = col6(o), r = P6.res, a = P6.run < 0 ? -1 : P6.run, fl = 0, sway = 0, crack = 0, spall = 0, bow = 0, crush = 0;
    o.tgt.visible = P6.run < 0; o.tgt.scale.set(b / 0.4 * 1.05, (y1 - G0) / 1, b / 0.4 * 1.05); o.tgt.position.set(0, (y1 + G0) / 2, 0);
    if (a >= 0) { fl = sm(a, 0.2, 1.4);
      if (r.ok) { sway = -0.3 * sm(a, 1.0, 3.2); if (o.bc) o.bc.forEach(function (c, i) { c.grow(sm(a, 1.6 + i * 0.12, 2.6 + i * 0.12)); c.position.x = sway * Math.sin(Math.PI * cl((c.userData.cy - PAD.y1) / (y1 - PAD.y1))); }); }
      else { var c2 = a - 1.4; crack = sm(c2, 0, 0.8); spall = c2 > 0.7 ? c2 - 0.7 : 0; bow = sm(c2, 0.9, 1.7); crush = sm(c2, 1.3, 2.2); } }
    else if (o.bc) o.bc.forEach(function (c) { c.grow(0); });
    K.set({ field: fl, fk: 0.45, sway: sway, crack: crack, spall: spall, bow: bow, crush: crush, steel: 0 });
    if (Math.abs(sway) > 0.002) S.note('Shown larger'); else S.note('');
    o.arrow.fade(a >= 0 ? sm(a, 0, 0.3) * (1 - sm(a, 4.0, 4.5)) : 0); o.arrow.set(V(0, y1 + TS + 0.95, b / 2 + 0.05), V(0, -1, 0), 0.85);
    /* height beside the column, size at its foot */
    var moving = P6.since < 1.6 || a >= 0;
    o.dH.set(V(b / 2, G0, b / 2), V(b / 2, y1, b / 2), V(0.24, 0, 0)).text('<i>L</i> = ' + P6.H.toFixed(1) + ' m').show(1);
    o.dB.set(V(-b / 2, G0 + 0.02, b / 2), V(b / 2, G0 + 0.02, b / 2), V(0, 0, 0.25)).text('<i>b</i> = ' + P6.b + ' mm').show(1);
    var out = document.getElementById('c6out'); var sl = X.slender(P6.H * 1000, P6.b); if (out) out.innerHTML = '<i>L</i> / <i>b</i> = ' + (Math.round(sl.ratio * 10) / 10) + '<small>' + (sl.short ? 'short: 12 or less' : 'slender: more than 12') + '</small>';
    void moving; void mid; L.moved();
  }
  function controls6(el) {
    el.innerHTML = '<label class="sc-row"><span>Height</span><input id="c6h" type="range" min="3" max="6" step="0.5" value="' + P6.H + '" aria-label="Height"><output id="c6ho">' + P6.H.toFixed(1) + ' m</output></label>' +
      '<label class="sc-row"><span>Size</span><input id="c6b" type="range" min="300" max="450" step="50" value="' + P6.b + '" aria-label="Size"><output id="c6bo">' + P6.b + ' mm</output></label><div id="c6out" class="sc-out"></div>';
    function changed() { P6.run = -1; P6.res = null; P6.since = 0; ctx.result(null); ctx.busy(false); el.querySelector('#c6ho').textContent = P6.H.toFixed(1) + ' m'; el.querySelector('#c6bo').textContent = P6.b + ' mm'; if (G[5]) refresh6(G[5].o); }
    el.querySelector('#c6h').addEventListener('input', function () { P6.H = +this.value; changed(); });
    el.querySelector('#c6b').addEventListener('input', function () { P6.b = +this.value; changed(); });
    if (G[5]) refresh6(G[5].o);
  }
  function test6() { if (P6.run >= 0 && P6.run < RUN6) return; P6.res = X.slender(P6.H * 1000, P6.b); P6.run = 0; ctx.busy(true); ctx.result(null); }
  function tick6(dt, o) {
    var busy = false; if (P6.since < 1.6) { P6.since += dt; busy = true; }
    if (P6.run >= 0 && P6.run < RUN6) {
      P6.run = Math.min(RUN6, P6.run + dt); busy = true;
      if (P6.run >= RUN6) { ctx.busy(false); var r = P6.res;
        if (r.ok) { ctx.result(true, 'Slender: it bowed sideways before the concrete crushed.'); ctx.done(5); }
        else ctx.result(false, 'Still short: L / b is ' + (Math.round(r.ratio * 10) / 10) + '. It crushed straight.'); }
    }
    if (busy) refresh6(o); return busy;
  }
  function reset6() { P6.H = 3.0; P6.b = 350; P6.run = -1; P6.res = null; P6.since = 9; ctx.result(null); ctx.busy(false); controls6(ctx.controls()); }

  var FX = {
    pu: '<p class="fx">P<sub>u</sub> = 1.4 ΣG<sub>k</sub> + 1.6 ΣQ<sub>k</sub></p><p class="note">2 storeys of 500 and 500: 1.4 × 1000 + 1.6 × 1000 = 3000 kN</p>',
    n: '<p class="fx">N = 0.35 f<sub>cu</sub> A<sub>c</sub> + 0.7 f<sub>y</sub> A<sub>sc</sub></p><p class="note">350 × 350, f<sub>cu</sub> 40, f<sub>y</sub> 460. 6 T32: 1647 + 1554 = 3201 kN</p>',
    st: '<p class="fx">stirrups ≤ 400 mm</p><p class="note">240 mm for 400 mm next to a beam or slab. Hooks bent to 135°.</p><p class="note">Round column 400, 6 T25, T8 stirrups.</p>',
    sl: '<p class="fx"><i>L</i><sub>e</sub> / <i>b</i> > 12: slender</p><p class="note">Pinned top and bottom: <i>L</i><sub>e</sub> = <i>L</i>.</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-row input[type=range]{width:150px;accent-color:#2f9e44}.sc-row output{min-width:52px;text-align:right;font-variant-numeric:tabular-nums}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step button:hover{background:rgba(255,255,255,.12)}.sc-step output{min-width:52px;text-align:center}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-tabs{display:flex;gap:2px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0 2px}.sc-tabs button{flex:1;border:0;border-bottom:2px solid transparent;padding:4px 2px;font-size:12px;color:rgba(255,255,255,.7)}.sc-tabs button.on{color:#fff;border-bottom-color:#2f9e44}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX.pu } },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX.pu } },
    { build: build3, practice: true, enter: refresh3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.n } },
    { build: build4, apply: apply4, wide: true, tools: { fx: FX.st } },
    { build: build5, practice: true, enter: refresh5, tick: tick5, controls: controls5, test: test5, reset: reset5, tools: { fx: FX.st } },
    { build: build6, practice: true, enter: refresh6, tick: tick6, controls: controls6, test: test6, reset: reset6, tools: { fx: FX.sl } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }
  /* the shared frame: reset what the steps change (storeys, growth, tones) */
  function calmFrame(k) {
    var F = SITE.F; F.group.visible = k !== 5; SITE.g.fill.visible = k !== 0; Object.keys(F6).forEach(function (kk) { F6[kk].group.visible = false; });
    F.cols.forEach(function (c) { c.mesh.scale.y = 1; c.mesh.position.y = 0; }); F.recs.forEach(function (r) { if (r.mesh && r.kind !== 'col') r.mesh.visible = true; });
    F.innerField(function () { return 0; }); F._ff = false; L.force.show(F.mat, 0); F.show(k === 1 ? P2.n : 2);
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return Promise.all([ctx.script('lib/bldg.js'), ctx.script('lib/site.js')]).then(function () { window.V4Lib.bldg(Lb); window.V4Lib.site(Lb); return Lb; }); }),
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script('lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet']); }); })); /* real props (lib/props.js, u4a) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Column;
        var st = document.createElement('style'); st.id = 'colcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 10 }); S.tick = tick;
        /* a lower sun, still from the front left: the light reaches under the floors to the column */
        S.sun.position.set(-0.55, 0.42, 0.72).normalize().multiplyScalar(24);
        SITE = { g: buildSite() }; SITE.F = buildFrame(LV, ''); SITE.F.show(2);
        S.onTap(function (hit) { if (St.k !== 1 || !hit) return; var lv = -1; SITE.F.recs.forEach(function (r) { if (r.mesh === hit && r.level != null) lv = LV.indexOf(r.level); }); if (lv >= 0 && lv < P2.n) { P2.sel = lv; controls2(ctx.controls()); } }, function () { return SITE.F.group.children; });
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { n: P2.n, run: P2.run }, p3: { n: P3.n, dia: P3.dia, run: P3.run }, p5: { mid: P5.mid, ends: P5.ends, hook: P5.hook, run: P5.run }, p6: { H: P6.H, b: P6.b, run: P6.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (n, G2, Q2) { St.cam = false; P2.n = n; P2.fl.forEach(function (s) { if (G2) s.Gk = G2; if (Q2) s.Qk = Q2; }); P2.run = -1; P2.res = null; P2.since = 0; P2.grow = 9; controls2(ctx.controls()); },
          set3: function (n, d) { St.cam = false; P3.n = n; P3.dia = d; P3.run = -1; P3.res = null; P3.since = 0; controls3(ctx.controls()); },
          set5: function (m, e, h) { St.cam = false; P5.mid = m; P5.ends = e; P5.hook = h; P5.run = -1; P5.res = null; P5.since = 0; controls5(ctx.controls()); },
          set6: function (H, b) { St.cam = false; P6.H = H; P6.b = b; P6.run = -1; P6.res = null; P6.since = 0; controls6(ctx.controls()); },
          run: function (k, t) { var P = [null, P2, P3, null, P5, P6][k]; if (P && P.run >= 0) { P.run = t; var st = STEPS[k]; var o = G[k].o; [null, refresh2, refresh3, null, refresh5, refresh6][k](o); S.draw(); } }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      calmFrame(k);
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      /* a practice entered again starts calm */
      if (k === 1) { P2.run = -1; P2.res = null; P2.grow = 9; } if (k === 2) { P3.run = -1; P3.res = null; } if (k === 4) { P5.run = -1; P5.res = null; } if (k === 5) { P6.run = -1; P6.res = null; }
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('s' + (k + 1), LINES['s' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('colcss'); if (s) s.remove();
      enterId++; G = []; F6 = {}; SITE = null; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

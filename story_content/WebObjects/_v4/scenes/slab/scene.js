/* BDCBD501 v4, Unit 4, scene "Slab" (manual Topic 4.5, T L3917-L4175; task T L4223-L4224, image118; storyboard scene 13).
   A long panel carries its load one way to its two long beams, a squarer panel both ways; the main bars lie along the way it
   spans (T L3938-L3951). The panel: 4.5 m clear across (z) by 10 m (x) on 230 x 450 beams and four columns, top at 3.00 m;
   dead 1 + own weight, live 3 kN/m2, fcu 30, fy 460, T10 main bars, cover 20 (numbers: rules.js, calc.js). 4 steps:
   1 watch: people and desks on the long panel. The squeeze shows in strips across the short way; the load runs to the two long
     beams (two rectangles). Two beams slide in under it until the middle panel is nearly square: it dishes both ways and the
     load runs to all four beams (two triangles, two trapezoids, T L2713). X ray: one layer of main bars, then two.
   2 practice: the slab cut across near its end (the concrete beyond slides away, the bars stay): type, thickness 150 to 200,
     T10 at 100 to 200. Pass: one way, 200, at 100 or 125 (rules.js). Fail: type (the one way strips and the arrows to the long
     beams), steel (cracks climb from the soffit at mid span, the bars glow, the sag grows), sag (it holds but sags, dotted line).
   3 practice: same panel in x ray, main bars T10 at 125: the T8 distribution bars across them, 150 to 550. Pass: <= 450.
     Fail: fine shrinkage cracks open in the top face between the main bars.
   4 watch: far too little steel (T10 at 300) under people and desks, seen from below and to the side: cracks along the middle
     of the soffit, the cut opens, the bars stretch and neck at mid span, the slab folds on that line and stops on its beams;
     people and desks ride down with it.
   QA: window.__v4scene.at(step, seconds), set2(kind, t, s), set3(ds). Voice: narr/lines.txt (captions: the same text). */
(function () {
  'use strict';
  var ID = 'slab', V4 = window.V4, X = null;
  var L, R, W, S, P, Bd, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'A long panel carries its load one way, to its two long beams. A squarer panel, both ways.',
    s2: 'This panel is long. Pick how it spans, its thickness and the main bars.',
    s3: 'Distribution bars run across the main bars. They hold them in place and stop shrinkage cracks.',
    s4: 'Too little steel. The bars stretch at mid span, the underside cracks and the slab folds.'
  };
  /* the panel: clear 10 (x) by 4.5 (z); beams 230 wide, 450 deep, centred 115 outside the clear edges; slab to the beams' outer faces */
  var TOP = 3.0, MM = 0.001, HX = 5.0, HZ = 2.25, BW = 0.23, BD = 0.45, ZB = HZ + BW / 2, XB = HX + BW / 2, EX = HX + BW - 0.01, EZ = HZ + BW - 0.01, CUT = 3.2, XM = 2.45;
  var M4 = null, ONE = null, QZ = null, QX = null;

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function sagZ(z) { return L.force.sag(z, ZB); }
  function low() { return L.quality.detail === 0; }

  /* =====================================================================================================
     THE FRAME (shared by every step): two long beams, two end beams, four columns with the next storey's starters
     ===================================================================================================== */
  function frame(g) {
    var bm = L.mat.concrete({ key: 'sl-beam', seed: 3.1, boards: 'x' }), bz = L.mat.concrete({ key: 'sl-beamz', seed: 3.4, boards: 'z' }), cm = L.mat.concrete({ key: 'sl-col', seed: 4.2 });
    var yb = TOP - BD, yt = TOP - 0.15, o = { ends: [] };
    [-1, 1].forEach(function (s, i) { g.add(L.mesh(L.geo.block(-XB - BW / 2, XB + BW / 2, yb, yt, s * ZB - BW / 2, s * ZB + BW / 2, { seed: 50 + i, cell: 0.12 }), bm)); });
    [-1, 1].forEach(function (s, i) { var m = L.mesh(L.geo.block(-BW / 2, BW / 2, yb, yt, -HZ, HZ, { seed: 54 + i, cell: 0.12 }), bz); m.position.x = s * XB; g.add(m); o.ends.push(m); });
    var st = L.mat.rust({ key: 'sl-start' });
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz, j) {
      var x = sx * XB, z = sz * ZB;
      g.add(L.mesh(L.geo.block(x - 0.15, x + 0.15, 0, yb, z - 0.15, z + 0.15, { seed: 60 + j + (sx > 0 ? 2 : 0), cell: 0.12 }), cm));
      /* the next storey starts here: a kicker and four T16 starter bars, so the frame reads as going on up */
      g.add(L.mesh(L.geo.block(x - 0.15, x + 0.15, TOP, TOP + 0.075, z - 0.15, z + 0.15, { seed: 70 + j, cell: 0.05 }), cm));
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { g.add(L.geo.rebar(V(x + c[0] * 0.095, TOP + 0.075, z + c[1] * 0.095), V(x + c[0] * 0.095, TOP + 0.95, z + c[1] * 0.095), 16, { material: st })); });
    }); });
    return o;
  }

  /* =====================================================================================================
     PEOPLE AND DESKS (real models, true scale; they ride on the slab: y follows the drop, tilt follows the fold)
     ===================================================================================================== */
  /* spots: [kind, x, z, ry] with kind 'desk' (a desk, its chair and someone sitting) or a person kind (standing) */
  function people(o, spots) {
    o.ppl = []; var jobs = [];
    function put(pr, x, z, ry) { jobs.push(pr.then(function (m) { if (!S) return; m.rotation.y = ry; m.userData.x = x; m.userData.z = z; m.position.set(x, TOP, z); o.g.add(m); o.ppl.push(m); }).catch(function () {})); }
    spots.forEach(function (s, i) {
      if (low() && i % 2) return; /* a slow PC: half the people */
      var k = s[0], x = s[1], z = s[2], ry = s[3] || 0;
      if (k === 'desk') { var dz = Math.cos(ry) * -0.55, dx = Math.sin(ry) * -0.55;
        put(Bd.furniture('desk'), x, z, ry); put(Bd.furniture('chair'), x + dx, z + dz, ry); put(Bd.person(i % 3 ? 'woman_casual' : 'man_casual', 'sit'), x + dx, z + dz, ry); }
      else put(Bd.person(k, 'stand'), x, z, ry);
    });
    return Promise.all(jobs).then(function () { if (!S) return; o._k = null; if (o.place) o.place(); S.moved(); });
  }
  function fadePpl(o, a) { if (o.ppl) o.ppl.forEach(function (m) { Bd.fade(m, a); }); }

  /* =====================================================================================================
     STEP 1: one way, then two ways
     ===================================================================================================== */
  function rodsMesh(dia, len, pts, q, key) {
    var gm = new R.CylinderGeometry(dia * MM / 2, dia * MM / 2, len, 6, 1); gm.translate(0, len / 2, 0);
    var m = new R.InstancedMesh(gm, L.mat.rust({ key: key }), pts.length);
    pts.forEach(function (p, i) { M4.compose(p, q, ONE); m.setMatrixAt(i, M4); }); m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.visible = false; return m;
  }
  function flatShape(pts, y, mat) { var sh = new R.Shape(); pts.forEach(function (p, i) { if (i) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); }); var g = new R.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); var m = new R.Mesh(g, mat); m.position.y = y; m.renderOrder = 4; return m; }
  function outline(pts, y) { var a = []; for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a.push([p[0], y, p[1]], [q[0], y, q[1]]); } return P.dashed(a, { dash: 0.09, gap: 0.06, op: 0.85 }); }
  function build1(g) {
    var o = { g: g, sag: 0, fold: 0 };
    o.mat = L.mat.concrete({ key: 'sl1', seed: 2.2, boards: 'x' }); Bd.strong(o.mat, 1, 0.45); /* lead 09:50Z: grey concrete first, tint capped */
    o.slab = L.mesh(L.geo.block(-EX, EX, TOP - 0.2, TOP, -EZ, EZ, { seed: 3, cell: low() ? 0.25 : 0.12 }), o.mat); g.add(o.slab);
    /* the squeeze in the top: across the short way (one way), or a dish in the middle panel (two way) */
    o.one = function () { L.force.field(o.slab, function (x, y, z) { return -sagZ(z) * (y > TOP - 0.1 ? 1 : -1); }); };
    o.two = function () { L.force.field(o.slab, function (x, y, z) { var ix = Math.abs(x) < XM ? L.force.sag(x, XM) : 0.25 * L.force.sag(Math.abs(x) - (XM + XB) / 2, (XB - XM) / 2); return -sagZ(z) * ix * (y > TOP - 0.1 ? 1 : -1); }); };
    o.one();
    /* two cross beams that slide in under the slab from the end beams to x = +-2.45 (secondary beams: no columns) */
    var bz = L.mat.concrete({ key: 'sl-beamz', seed: 3.4, boards: 'z' }); o.cross = [];
    [-1, 1].forEach(function (s, i) { var m = L.mesh(L.geo.block(-BW / 2, BW / 2, TOP - BD, TOP - 0.2 - 0.002, -HZ, HZ, { seed: 80 + i, cell: 0.12 }), bz); m.userData.s = s; m.position.x = s * XB; m.visible = false; g.add(m); o.cross.push(m); });
    /* the load areas: quiet light fills with dashed outlines on the top face */
    var fill = new R.MeshBasicMaterial({ color: 0xf2efe8, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); o.fill = fill;
    var y = TOP + 0.004, a1 = [], a2 = [];
    /* one way: the two halves of the long panel, each to its long beam */
    [[[-HX, 0.05], [HX, 0.05], [HX, HZ], [-HX, HZ]], [[-HX, -0.05], [HX, -0.05], [HX, -HZ], [-HX, -HZ]]].forEach(function (p) { var m = flatShape(p, y, fill); g.add(m); a1.push(m); var l = outline(p, y + 0.002); g.add(l); a1.push(l); });
    /* two way: the middle panel x = +-2.335 (clear between the cross beams), z = +-2.25: triangles to the cross beams, trapezoids to the long beams */
    var hx = XM - BW / 2, hz = HZ, r = hx - hz, gp = 0.05;
    [[[-hx, hz], [hx, hz], [r, gp], [-r, gp]], [[-hx, -hz], [hx, -hz], [r, -gp], [-r, -gp]], [[hx, hz - gp], [hx, -hz + gp], [r + gp, 0]], [[-hx, hz - gp], [-hx, -hz + gp], [-r - gp, 0]]].forEach(function (p) { var m = flatShape(p, y, fill); g.add(m); a2.push(m); var l = outline(p, y + 0.002); g.add(l); a2.push(l); });
    o.areas = [a1, a2];
    /* arrows: from inside each area to its beam */
    o.arr = []; var A = function (tail, dir, len, set) { var a = Bd.arrow({ r: 0.014 }); a.userData.k = [tail, dir, len, set]; g.add(a); o.arr.push(a); };
    [-3.6, 0, 3.6].forEach(function (x) { A(V(x, TOP + 0.06, 0.45), V(0, 0, 1), 1.45, 0); A(V(x, TOP + 0.06, -0.45), V(0, 0, -1), 1.45, 0); });
    [-0.9, 0.9].forEach(function (x) { A(V(x, TOP + 0.06, 0.45), V(0, 0, 1), 1.45, 1); A(V(x, TOP + 0.06, -0.45), V(0, 0, -1), 1.45, 1); });
    A(V(0.55, TOP + 0.06, 0), V(1, 0, 0), 1.45, 1); A(V(-0.55, TOP + 0.06, 0), V(-1, 0, 0), 1.45, 1);
    /* the bars in x ray: one layer of main bars across the short way (T10 at 200), then the second layer along x */
    var pz = [], px = []; for (var x = -HX + 0.1; x <= HX - 0.05; x += 0.2) pz.push(V(x, TOP - 0.2 + 0.025, -HZ - 0.15));
    for (var z = -HZ + 0.125; z <= HZ - 0.1; z += 0.2) px.push(V(-HX - 0.15, TOP - 0.2 + 0.035, z));
    o.barsZ = rodsMesh(10, 2 * HZ + 0.3, pz, QZ, 'sl1-bz'); o.barsX = rodsMesh(10, 2 * HX + 0.3, px, QX, 'sl1-bx'); g.add(o.barsZ, o.barsX);
    /* people and desks in the middle panel only (so the two way story reads under them) */
    people(o, [['desk', -1.3, -0.95, 0], ['desk', 1.2, 0.85, Math.PI], ['woman_suit', 0.5, -1.45, 0.6], ['man_suit', -0.4, 1.35, 2.6], ['man_casual', 1.85, -0.6, -1.1]]);
    o.T = Math.max(19, dur('s1') + 9);
    return o;
  }
  function apply1(t, o) {
    var T = o.T;
    S.path([{ t: 0, p: [6.2, 9.6, 10.4], q: [0, 2.6, 0] }, { t: 6.0, p: [5.0, 8.8, 9.0], q: [0, 2.7, 0], mv: 5.0 }, { t: 12.0, p: [4.8, 8.0, 7.9], q: [0.3, 2.8, 0], mv: 4.0 }, { t: T - 0.5, p: [4.6, 7.6, 7.4], q: [0.4, 2.8, 0], mv: 4.5 }], t);
    var pplA = sm(t, 0.2, 1.4) * (1 - sm(t, 11.6, 12.4));
    fadePpl(o, pplA);
    /* beams: in at 6.3 to 8.3; out again at 12.4 to 13.4 (one way bars); in again at 15 to 16 (the second layer) */
    var bin = sm(t, 6.3, 8.3) * (1 - sm(t, 12.4, 13.4)) + sm(t, 15.0, 16.0);
    o.cross.forEach(function (m) { m.visible = bin > 0.001; m.position.x = m.userData.s * (XB + (XM - XB) * bin); });
    /* field: one way 1.6 to 5.4; two way 8.4 to 11.4 */
    var f1 = sm(t, 1.6, 2.8) * (1 - sm(t, 5.0, 5.8)), f2 = sm(t, 8.4, 9.4) * (1 - sm(t, 11.0, 11.8)), mode = t < 7 ? 1 : 2;
    if (o.mode !== mode) { o.mode = mode; if (mode === 1) o.one(); else o.two(); }
    L.force.show(o.mat, mode === 1 ? f1 : f2);
    var aA = [sm(t, 2.4, 3.2) * (1 - sm(t, 5.0, 5.8)), sm(t, 9.0, 9.8) * (1 - sm(t, 11.0, 11.8))];
    o.areas.forEach(function (set, i) { set.forEach(function (m) { if (m.fade) m.fade(aA[i]); else m.visible = aA[i] > 0.01; }); });
    o.fill.opacity = 0.34 * Math.max(aA[0], aA[1]);
    o.arr.forEach(function (a) { var k = a.userData.k, s = aA[k[3]], grow = sm(s, 0, 1); a.fade(s); a.set(k[0], k[1], k[2] * (0.4 + 0.6 * grow)); });
    /* x ray from 11.8: main bars across the short way at 13.2, the second layer at 16 */
    var xr = sm(t, 11.6, 12.6); L.view.xray([o.slab], 0.72 * xr);
    o.barsZ.visible = t > 12.9; o.barsX.visible = t > 15.9;
    S.note('');
  }

  /* =====================================================================================================
     THE RIG of steps 2 to 4: the slab cut across at x = CUT (the piece beyond slides away), the bars stay
     ===================================================================================================== */
  function rig(g, key, c) {
    var o = { g: g, key: key, t: c.t, s: c.s, kind: c.kind || 'one', ds: c.ds || 0.25, all: !!c.all, sag: 0, fold: 0, neck: 0, u: 1, disp: [] };
    o.cg = new R.Group(); g.add(o.cg);
    o.rest = P.dashed([[CUT + 0.012, 0, -ZB + 0.1], [CUT + 0.012, 0, ZB - 0.1]], { dash: 0.05, gap: 0.035 }); g.add(o.rest);
    o.glowMat = new R.MeshBasicMaterial({ color: 0xb0602a, transparent: true, opacity: 0, depthWrite: false, blending: R.AdditiveBlending });
    o.place = function () { place(o, true); };
    slabAndMain(o); dist(o); return o;
  }
  function clearList(o) { o.disp.forEach(function (m) { if (m.parent) m.parent.remove(m); if (m.userData.own) m.geometry.dispose(); }); o.disp = []; }
  function slabAndMain(o) {
    if (o.sp) o.sp.dispose(); clearList(o);
    var t = o.t, y0 = TOP - t; o.y0 = y0;
    o.sp = L.view.split(new R.Box3(V(-EX, y0, -EZ), V(EX, TOP, EZ)), { parent: o.g, axis: 'x', dir: 1, at: CUT, gap: 1.7, key: o.key, seed: 3, cell: low() ? 0.2 : 0.1 });
    o.sp.open(o.u);
    Bd.strong(o.sp.mats[0], 1); Bd.strong(o.sp.mats[1], 1); Bd.strong(o.sp.mats[2], 1, 0.5); /* the sawn face is the subject: a little stronger */
    o.sp.field(function (x, y, z) { return -sagZ(z) * (y - (y0 + t / 2)) / (t / 2); });
    /* main bars across the short way, T10 at o.s, one of them in the cut (half in the face) */
    var yM = y0 + 0.020 + 0.005, xs = [], x; o.yM = yM;
    for (x = CUT; x > (o.all ? -HX + 0.04 : CUT - 0.01); x -= o.s) xs.push(x);
    for (x = CUT + o.s; x < HX - 0.03; x += o.s) xs.push(x);
    var len = 2 * HZ + 0.3, gm = L.geo.bar(10, len).clone(); o.mainLen = len; o.xs = xs;
    o.mainMat = o.mainMat || L.mat.rust({ key: o.key + '-m' });
    var mm = new R.InstancedMesh(gm, o.mainMat, xs.length); mm.userData.own = true; mm.castShadow = true; mm.receiveShadow = true;
    xs.forEach(function (x, i) { M4.compose(V(x, yM, -len / 2), QZ, ONE); mm.setMatrixAt(i, M4); }); mm.instanceMatrix.needsUpdate = true;
    L.force.field(mm, function (xl, yl) { var z = -len / 2 + yl; return Math.exp(-Math.pow(z / 0.9, 2)); });
    o.main = mm; o.cg.add(mm); o.disp.push(mm);
    /* the stretch that yields: a dull orange glow round each bar at mid span, only while it stretches */
    var gg = new R.CylinderGeometry(0.0085, 0.0085, 1.3, 10, 1, true); gg.rotateX(Math.PI / 2);
    var gl = new R.InstancedMesh(gg, o.glowMat, xs.length); gl.userData.own = true; gl.renderOrder = 7; gl.visible = false;
    xs.forEach(function (x, i) { M4.compose(V(x, yM, 0), new R.Quaternion(), ONE); gl.setMatrixAt(i, M4); }); o.glow = gl; o.cg.add(gl); o.disp.push(gl);
    cracks(o); o._k = null;
  }
  /* the layer on top of the main bars: T8 distribution bars at o.ds (one way), or a second main layer T10 at o.s (two way) */
  function dist(o) {
    if (o.dm) { o.cg.remove(o.dm); o.dm.geometry.dispose(); } if (o.ties) { o.cg.remove(o.ties); }
    var two = o.kind === 'two', dd = two ? 10 : 8, sp = two ? o.s : o.ds, yD = o.yM + 0.005 + dd * MM / 2, zs = [];
    var n = Math.floor((2 * HZ - 0.12) / sp); for (var j = 0; j <= n; j++) zs.push(-n * sp / 2 + j * sp);
    var len = 2 * HX + 0.3, dm = new R.InstancedMesh(L.geo.bar(dd, len).clone(), o.distMat || (o.distMat = L.mat.rust({ key: o.key + '-d' })), zs.length);
    dm.castShadow = true; dm.receiveShadow = true; o.dm = dm; o.zs = zs; o.yD = yD; o.cg.add(dm);
    /* tie wire at every other crossing where the bars are seen */
    var tp = []; o.xs.forEach(function (x, i) { if (!o.all && x < CUT - 0.01) return; zs.forEach(function (z, k) { if ((i + k) % 2 === 0) tp.push(V(x, o.yM + 0.005, z)); }); });
    o.tieP = tp; o.ties = tp.length ? L.geo.ties(tp, 0.006) : null; if (o.ties) o.cg.add(o.ties);
    /* the ties only move down with the slab: keep each one's rest height and z, and write the height straight into its matrix */
    if (o.ties) { var ta = o.ties.instanceMatrix.array, nt = o.ties.count; o.tieY = new Float32Array(nt); o.tieZ = new Float32Array(nt); for (var i = 0; i < nt; i++) { o.tieY[i] = ta[16 * i + 13]; o.tieZ[i] = ta[16 * i + 14]; } }
    /* the distribution bars likewise: set their matrices once, then only their heights change */
    zs.forEach(function (z, i) { M4.compose(V(-(2 * HX + 0.3) / 2, yD, z), QX, ONE); dm.setMatrixAt(i, M4); });
    o._k = null; place(o, true);
  }
  /* cracks on the cut face, rising from the soffit at mid span; cracks along the middle of the soffit; spall marks none */
  function cracks(o) {
    if (o.cr) o.cr.forEach(function (h) { o.g.remove(h); h.children[0].geometry.dispose(); }); o.cr = [];
    var pl = o.sp.plane(0.0035);
    for (var i = 0; i < 5; i++) { var u = (i - 2) / 2, z = u * 0.75 + Math.sin(i * 5.3) * 0.08, h = new R.Group(); h.userData.z = z; h.userData.t0 = Math.abs(u) * 0.35;
      h.add(L.force.crack({ plane: pl, from: [z + EZ, 0.001], angle: Math.PI / 2 - u * 0.2, length: o.t * (i === 2 ? 0.72 : 0.55 - 0.2 * Math.abs(u)), width: i === 2 ? 0.006 : 0.003, branches: 1, wander: 0.7, seed: 30 + i })); o.g.add(h); o.cr.push(h); }
    /* along the soffit, toward the far end (seen from below in step 4) */
    var sp = { o: V(0, o.y0 - 0.0035, 0), u: V(1, 0, 0), v: V(0, 0, 1), n: V(0, -1, 0) };
    for (var j = 0; j < 5; j++) { var zz = (j - 2) * 0.22 + Math.sin(j * 3.7) * 0.05, hh = new R.Group(); hh.userData.z = zz; hh.userData.t0 = Math.abs(j - 2) * 0.18; hh.userData.soffit = true;
      hh.add(L.force.crack({ plane: sp, from: [CUT - 0.01 - Math.abs(Math.sin(j * 2.1)) * 0.3, zz], angle: Math.PI + Math.sin(j * 1.7) * 0.05, length: j === 2 ? 6.5 : 2.2 + 1.6 * Math.abs(Math.sin(j * 4.4)), width: j === 2 ? 0.008 : 0.0035, branches: 1, wander: 0.5, seed: 40 + j })); o.g.add(hh); o.cr.push(hh); }
  }
  function dropZ(o, z) { var a = Math.abs(z); return o.sag * sagZ(z) + (o.fold > 0 && a < ZB ? o.fold * (1 - a / ZB) : 0); }
  /* put everything where the drop says: slab halves, bars, ties, cracks, people (tilted with the fold) */
  function place(o, force) {
    if (low()) { o.sag = Math.round(o.sag * 100) / 100; o.fold = Math.round(o.fold * 100) / 100; o.neck = Math.round(o.neck * 4) / 4; } /* a slow PC: re-bend in 1 cm steps, not every frame */
    var k = o.sag.toFixed(4) + ':' + o.fold.toFixed(4) + ':' + o.neck.toFixed(3);
    if (!force && o._k === k) {
      /* a slow PC skips the normals while the slab moves; once it is still, they are made once */
      if (o.normDirty) { o.normDirty = false; [o.sp.back, o.sp.front].forEach(function (m) { m.geometry.computeVertexNormals(); }); L.moved(); }
      return;
    }
    o._k = k;
    var still = o.sag <= 0 && o.fold <= 0, len = o.mainLen, nk = o.neck, fast = low() && !force && !still;
    /* the split slab's three pieces (back, front, cut face), each from its rest shape; normals skipped while moving on a slow PC */
    var dfn = still ? null : function (x, y, z) { return [0, -dropZ(o, z), 0]; };
    P.bend(o.sp.back, dfn, fast); P.bend(o.sp.front, dfn, fast); P.bend(o.sp.face, dfn, true); o.normDirty = fast;
    /* the main bars share one geometry: bend it (its local y runs along z from -len / 2; local z is world down) */
    P.bend(o.main, still && nk <= 0 ? null : function (xl, yl, zl) { var z = -len / 2 + yl, f = 1 - 0.45 * nk * Math.exp(-Math.pow(z / 0.06, 2)); return [xl * (f - 1), 0, dropZ(o, z) + zl * (f - 1)]; }, true);
    var da = o.dm.instanceMatrix.array; for (var i = 0; i < o.zs.length; i++) da[16 * i + 13] = o.yD - dropZ(o, o.zs[i]); o.dm.instanceMatrix.needsUpdate = true;
    if (o.ties) { var ta = o.ties.instanceMatrix.array; for (var j = 0; j < o.tieY.length; j++) ta[16 * j + 13] = o.tieY[j] - dropZ(o, o.tieZ[j]); o.ties.instanceMatrix.needsUpdate = true; }
    var d0 = dropZ(o, 0); o.glow.position.y = -d0;
    o.cr.forEach(function (h) { h.position.y = -dropZ(o, h.userData.z); });
    if (o.ppl) o.ppl.forEach(function (m) { var z = m.userData.z, sl = o.fold / ZB; m.position.y = TOP - dropZ(o, z); m.rotation.order = 'XYZ'; m.rotation.x = o.fold > 0 ? (z > 0 ? -1 : 1) * Math.atan(sl) : 0; });
    o.rest.position.y = o.y0;
    L.moved();
  }
  function growCracks(o, a, which) { o.cr.forEach(function (h) { var on = which === 'all' || (which === 'face' ? !h.userData.soffit : h.userData.soffit); h.children[0].grow(on ? cl((a * 1.3 - h.userData.t0) / 0.8) : 0); }); }

  /* =====================================================================================================
     STEP 2: type, thickness, main bars
     ===================================================================================================== */
  var TH = [150, 175, 200], SPM = [100, 125, 150, 200], P2 = { kind: 'two', t: 150, s: 200, run: -1, res: null, dim: 0, dimK: '' }, RUN2 = 6.2;
  function build2(g) {
    var o = rig(g, 'sl2', { t: P2.t * MM, s: P2.s * MM, kind: P2.kind });
    o.tgt = L.view.target(1, 1, 1); g.add(o.tgt);
    o.dimT = L.view.dim(S, { parent: g }); o.dimS = L.view.dim(S, { parent: g });
    /* the one way arrows for a wrong type: from the middle of the top face to the two long beams */
    o.arr = []; [0.4, 1.6, 2.7].forEach(function (x) { [-1, 1].forEach(function (s) { var a = Bd.arrow({ r: 0.014 }); a.userData.k = [V(x, TOP + 0.05, s * 0.35), V(0, 0, s)]; g.add(a); o.arr.push(a); }); });
    people(o, [['desk', 0.6, -1.0, 0], ['woman_casual', 2.3, 1.05, 2.4], ['man_suit', 1.1, 1.4, -2.2]]);
    return o;
  }
  function show2(o) {
    var t = P2.t * MM, s = P2.s * MM;
    if (Math.abs(o.t - t) > 1e-6 || Math.abs(o.s - s) > 1e-6) { o.t = t; o.s = s; o.kind = P2.kind; slabAndMain(o); dist(o); }
    else if (o.kind !== P2.kind) { o.kind = P2.kind; dist(o); }
    if (!St.cam) S.path([{ t: 0, p: [8.2, 4.25, 1.4], q: [2.8, 2.78, -0.1] }], 0); /* into the cut face, the open cage in front of it */
    var r = P2.res, a = P2.run < 0 ? 0 : P2.run, why = r ? r.why : null, load = r ? sm(a, 0, 1.2) : 0;
    var g2 = why === 'steel' ? sm(a, 0.6, 5.4) : 0;
    o.sag = r ? (why === 'sag' ? 0.12 * sm(a, 0.4, 3.6) : why === 'steel' ? 0.03 * load + 0.1 * g2 * g2 : 0.025 * load) : 0;
    o.neck = why === 'steel' ? sm(a, 3.0, 5.6) : 0; place(o);
    L.force.show(o.sp.mats, (why === 'type' ? 0 : 0.85) * load);
    L.force.show(o.mainMat, why === 'steel' ? 0.6 + 0.4 * sm(a, 0.8, 2.6) : 0.5 * load);
    growCracks(o, why === 'steel' ? g2 : why === 'sag' ? 0.3 * sm(a, 2.0, 3.6) : 0, 'face');
    o.glowMat.opacity = why === 'steel' ? 0.42 * sm(a, 1.0, 2.6) * (0.85 + 0.15 * Math.sin(a * 6)) : 0; o.glow.visible = o.glowMat.opacity > 0.01;
    o.rest.fade(r && why !== 'type' ? sm(a, 0.2, 0.8) : 0); S.note(o.sag > 0.004 ? 'Shown larger' : '');
    var ar = why === 'type' ? sm(a, 0.4, 1.4) : 0; o.arr.forEach(function (w) { w.fade(ar); w.set(w.userData.k[0], w.userData.k[1], 1.5 * (0.3 + 0.7 * ar)); });
    /* the green target: the bars and the cut where the choices show */
    o.tgt.scale.set(HX - CUT + 0.02, t + 0.02, 2 * HZ); o.tgt.position.set((HX + CUT) / 2, TOP - t / 2, 0); o.tgt.visible = P2.run < 0;
    /* the dimension that changed: thickness beside the cut edge, or the bar spacing above the bars */
    o.dimT.set(V(CUT, TOP - t, EZ), V(CUT, TOP, EZ), V(0.02, 0, 0.16)).text(Math.round(t / MM) + '');
    o.dimS.set(V(o.xs[0], TOP, 0.6), V(o.xs[0] + s, TOP, 0.6), V(0, 0.08, 0)).text(Math.round(s / MM) + '');
    o.dimT.show(P2.dimK === 't' ? cl(P2.dim) : 0); o.dimS.show(P2.dimK === 's' ? cl(P2.dim) : 0);
    var out = document.getElementById('sl2as'); if (out) { var c = X.check(P2.kind, P2.t, P2.s); out.innerHTML = 'A<sub>s</sub> = ' + Math.round(c.prov) + ' mm² a metre<small> needs ' + Math.round(c.need) + '</small>'; }
    L.moved();
  }
  function chips(name, vals, cur, lab, key) { return '<div class="sc-row"><span>' + name + '</span><span class="sc-chips">' + vals.map(function (v, i) { return '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + lab[i] + '</button>'; }).join('') + '</span></div>'; }
  function controls2(el) {
    el.innerHTML = chips('Slab type', ['one', 'two'], P2.kind, ['One way', 'Two way'], 'k') + chips('Thickness', TH, P2.t, TH, 't') + chips('Main bars T10 at', SPM, P2.s, SPM, 's') + '<div id="sl2as" class="sc-out"></div>';
    function mark() { el.querySelectorAll('[data-k]').forEach(function (b) { b.className = b.dataset.k === P2.kind ? 'on' : ''; }); el.querySelectorAll('[data-t]').forEach(function (b) { b.className = +b.dataset.t === P2.t ? 'on' : ''; }); el.querySelectorAll('[data-s]').forEach(function (b) { b.className = +b.dataset.s === P2.s ? 'on' : ''; }); }
    function ch(k) { P2.run = -1; P2.res = null; ctx.result(null); ctx.busy(false); if (k) { P2.dimK = k; P2.dim = 3; } mark(); if (G[1]) show2(G[1].o); }
    el.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { P2.kind = b.dataset.k; ch(''); }); });
    el.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { P2.t = +b.dataset.t; ch('t'); }); });
    el.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { P2.s = +b.dataset.s; ch('s'); }); });
    if (G[1]) show2(G[1].o);
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = X.check(P2.kind, P2.t, P2.s); P2.run = 0; P2.dim = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    var ch = false;
    if (P2.dim > 0 && P2.run < 0) { P2.dim = Math.max(0, P2.dim - dt); ch = true; }
    if (P2.run >= 0 && P2.run < RUN2) { var r = P2.res, end = r.ok ? 2.4 : r.why === 'type' ? 2.6 : r.why === 'sag' ? 4.2 : RUN2;
      P2.run = Math.min(end, P2.run + dt); ch = true;
      if (P2.run >= end) { P2.run = RUN2; ctx.busy(false);
        if (r.ok) { ctx.result(true, 'It holds: ' + Math.round(r.prov) + ' mm² of steel a metre, ' + Math.round(r.need) + ' needed.'); ctx.done(1); }
        else if (r.why === 'type') ctx.result(false, 'Over twice as long as it is wide: it spans one way, to the long beams.');
        else if (r.why === 'steel') ctx.result(false, Math.round(r.prov) + ' mm² a metre is less than ' + Math.round(r.need) + '. The bars stretch and the slab cracks.');
        else ctx.result(false, 'Strong enough, but too thin: it sags too much.'); } }
    if (ch) { show2(o); if (P2.run >= RUN2) place(o); } /* the run is over: a slow PC makes the normals it skipped */ return ch;
  }
  function reset2() { P2.kind = 'two'; P2.t = 150; P2.s = 200; P2.run = -1; P2.res = null; P2.dim = 0; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  /* =====================================================================================================
     STEP 3: the distribution bars (x ray)
     ===================================================================================================== */
  var SPD = [150, 250, 350, 450, 550], P3 = { ds: 550, run: -1, res: null, dim: 0 }, RUN3 = 4.2;
  function build3(g) {
    var o = rig(g, 'sl3', { t: 0.2, s: 0.125, kind: 'one', ds: P3.ds * MM, all: true });
    o.tgt = L.view.target(1, 1, 1); g.add(o.tgt); o.dimD = L.view.dim(S, { parent: g });
    /* shrinkage cracks in the top face, along the main bars (across x), between them */
    o.shr = []; [-1.6, -0.75, 0.15, 1.05, 1.95, 2.8].forEach(function (x0, i) { var x = CUT - Math.round((CUT - x0) / 0.125) * 0.125 + 0.0625;
      var c = L.force.crack({ plane: { o: V(x, TOP + 0.0025, -HZ), u: V(0, 0, 1), v: V(1, 0, 0), n: V(0, 1, 0) }, from: [0.15 + 0.4 * Math.abs(Math.sin(i * 2.3)), 0], angle: Math.sin(i * 1.3) * 0.04, length: 2.6 + 1.3 * Math.abs(Math.sin(i * 3.1)), width: 0.0042, branches: 0.6, wander: 0.45, seed: 90 + i });
      c.userData.t0 = (i % 3) * 0.2; g.add(c); o.shr.push(c); });
    return o;
  }
  function show3(o) {
    var ds = P3.ds * MM; if (Math.abs(o.ds - ds) > 1e-6) { o.ds = ds; dist(o); }
    if (!St.cam) S.path([{ t: 0, p: [6.2, 6.4, 4.6], q: [1.6, 2.7, 0] }], 0);
    var r = P3.res, a = P3.run < 0 ? 0 : P3.run, fail = r && !r.ok;
    L.view.xray([o.sp.back, o.sp.face], fail ? 0.72 - 0.42 * sm(a, 0.2, 1.2) : 0.72);
    o.shr.forEach(function (c) { c.grow(fail ? cl((sm(a, 0.8, 3.6) * 1.3 - c.userData.t0) / 0.8) : 0); });
    /* the target: the layer of distribution bars where it is seen */
    o.tgt.scale.set(HX - CUT + 1.2, 0.03, 2 * HZ - 0.1); o.tgt.position.set((HX + CUT - 1.2) / 2, o.yD, 0); o.tgt.visible = P3.run < 0;
    var z0 = o.zs[Math.floor(o.zs.length / 2) - 1] || o.zs[0]; o.dimD.set(V(HX - 0.3, TOP, z0), V(HX - 0.3, TOP, z0 + ds), V(0, 0.08, 0)).text(Math.round(ds / MM) + ''); o.dimD.show(cl(P3.dim));
    L.moved();
  }
  function controls3(el) {
    el.innerHTML = chips('Spacing', SPD, P3.ds, SPD, 'v');
    el.querySelectorAll('[data-v]').forEach(function (b) { b.addEventListener('click', function () { P3.ds = +b.dataset.v; P3.run = -1; P3.res = null; P3.dim = 3; ctx.result(null); ctx.busy(false);
      el.querySelectorAll('[data-v]').forEach(function (q) { q.className = +q.dataset.v === P3.ds ? 'on' : ''; }); if (G[2]) show3(G[2].o); }); });
    if (G[2]) show3(G[2].o);
  }
  function test3() { if (P3.run >= 0 && P3.run < RUN3) return; P3.res = X.distCheck(P3.ds); P3.run = 0; P3.dim = 0; ctx.busy(true); ctx.result(null); }
  function tick3(dt, o) {
    var ch = false; if (P3.dim > 0 && P3.run < 0) { P3.dim = Math.max(0, P3.dim - dt); ch = true; }
    if (P3.run >= 0 && P3.run < RUN3) { var r = P3.res, end = r.ok ? 1.6 : RUN3; P3.run = Math.min(end, P3.run + dt); ch = true;
      if (P3.run >= end) { P3.run = RUN3; ctx.busy(false);
        if (r.ok) { ctx.result(true, 'Close enough: the bars hold the shrinkage.'); ctx.done(2); }
        else ctx.result(false, 'Over ' + r.max + ' apart: shrinkage cracks open between them.'); } }
    if (ch) show3(o); return ch;
  }
  function reset3() { P3.ds = 550; P3.run = -1; P3.res = null; P3.dim = 0; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); }

  /* =====================================================================================================
     STEP 4: too little steel: the slab folds
     ===================================================================================================== */
  function build4(g) {
    var o = rig(g, 'sl4', { t: 0.2, s: 0.3, kind: 'one', ds: 0.25 }); o.u = 0; o.sp.open(0);
    people(o, [['desk', 0.9, -1.0, 0], ['desk', 2.2, 0.95, Math.PI], ['woman_suit', 1.6, -0.2, 1.2], ['man_casual', 0.2, 1.2, -2.4], ['man_suit', 2.6, -1.5, 0.4]]);
    o.T = Math.max(14, dur('s4') + 7.5);
    return o;
  }
  function apply4(t, o) {
    var T = o.T;
    S.path([{ t: 0, p: [7.4, 1.25, 6.4], q: [2.0, 2.95, 0.2] }, { t: 7.5, p: [7.6, 1.6, 5.8], q: [2.4, 2.9, 0], mv: 6.5 }, { t: T - 0.3, p: [9.6, 3.95, 1.1], q: [2.4, 2.75, 0], mv: T - 9.5 }], t);
    fadePpl(o, sm(t, 0.1, 1.3));
    var u = sm(t, 4.4, 6.6); if (o.u !== u) { o.u = u; o.sp.open(u); }
    var ld = sm(t, 0.4, 1.8); o.sag = 0.03 * ld + 0.05 * sm(t, 5.5, 8.5); o.fold = 0.3 * Math.pow(sm(t, 8.6, 11.2), 1.6); o.neck = sm(t, 6.4, 9.2); place(o);
    o.cr.forEach(function (h) { var a = h.userData.soffit ? sm(t, 2.0, 5.0) : sm(t, 5.6, 8.0); h.children[0].grow(cl((a * 1.3 - h.userData.t0) / 0.8)); });
    L.force.show(o.sp.mats, 0.85 * ld * (1 - sm(t, 9.5, 11))); L.force.show(o.mainMat, 0.5 * ld + 0.5 * sm(t, 6.0, 7.5));
    o.glowMat.opacity = 0.42 * sm(t, 6.4, 7.6) * (0.85 + 0.15 * Math.sin(t * 6)); o.glow.visible = o.glowMat.opacity > 0.01;
    o.rest.fade(sm(t, 5.0, 5.6)); S.note(o.sag > 0.004 && o.fold < 0.01 ? 'Shown larger' : '');
  }

  var FX = {
    one: '<p class="fx">long ÷ short = 10 ÷ 4.5 = 2.2</p><p class="note">over 2: one way; up to 2: two way</p>',
    main: '<p class="fx"><i>w</i> = 1.5 (<i>D</i> + <i>L</i>)</p><p class="fx"><i>M</i> = <i>wL</i>² / 8</p><p class="fx"><i>A</i><sub>s</sub> = <i>M</i> / (0.87 <i>f</i><sub>y</sub> <i>z</i>)</p><p class="note">200 thick, d 175: M 36.1 kNm a metre, 542 mm² a metre</p><p class="note">sag: span ÷ d within the allowed ratio (BS 8110, to confirm)</p>',
    dist: '<p class="fx">spacing ≤ 5<i>d</i> or 450 mm</p><p class="note">d 175: 5d = 875, so 450</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 7px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX.one } },
    { build: build2, practice: true, enter: show2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX.one + FX.main } },
    { build: build3, practice: true, enter: show3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.dist } },
    { build: build4, apply: apply4, wide: true, tools: { fx: FX.main } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; ctx.done(St.k); } applyNow(); if (!St.playing) applyNow(); /* the end: normals a slow PC skipped */ S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return ctx.script('lib/bldg.js').then(function () { window.V4Lib.bldg(Lb); return Lb; }); }),
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); }), ctx.script(ctx.base + '../../lib/parts.js')];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; Bd = L.bldg; X = window.V4Slab;
        M4 = new R.Matrix4(); ONE = V(1, 1, 1); QZ = new R.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0, 1)); QX = new R.Quaternion().setFromUnitVectors(V(0, 1, 0), V(1, 0, 0));
        var st = document.createElement('style'); st.id = 'slcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 9 }); S.tick = tick; P = window.V4Parts(L, S);
        Bd.site(S.scene, { x0: -26, x1: 26, z0: -24, z1: 16 });
        S.scene.add(Bd.ground({ x0: -9, x1: 9, z0: -6, z1: 6, y: 0 }));
        frame(S.scene);
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); applyNow(); /* the second pass makes the normals a slow PC skipped */ S.draw(); ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          frame: function (t) { St.t = Math.min(t, St.T); applyNow(); }, /* QA: one frame's work at time t (as tick does it), no draw */
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { kind: P2.kind, t: P2.t, s: P2.s, run: P2.run }, p3: { ds: P3.ds, run: P3.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (k, t, s) { St.cam = false; P2.kind = k; P2.t = t; P2.s = s; P2.run = -1; P2.res = null; controls2(ctx.controls()); },
          set3: function (ds) { St.cam = false; P3.ds = ds; P3.run = -1; P3.res = null; controls3(ctx.controls()); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      if (k === 1) { P2.run = -1; P2.res = null; P2.dim = 0; } if (k === 2) { P3.run = -1; P3.res = null; P3.dim = 0; }
      if (st.practice) { ctx.result(null); ctx.busy(false); } /* a step entered again starts calm */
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
      var s = document.getElementById('slcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
  void W;
})();

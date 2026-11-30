/* BDCBD501 v4, Unit 2, scene "Interconnections" (manual Topic 2.1, T L1908-L1972, T L2049; image34, image71, image69;
   storyboard fix/v4/STORYBOARD.md, scene 3). Made visible: the steel crossing inside each joint. One bay of the frame of image39
   (columns 300 x 300 at 4.0 m, beams 300 x 500, slab 150, pads 1500 x 1500 x 450 at 1.20 m on 100 mm blinding) on the site,
   cast up to the first floor; the column bars of the next storey stand out above the slab. The front left pad is still in its
   open pit, so the footing joint can be seen. Every bar at true diameter (C7), inside its concrete with the cover all round.
   2 steps (texts in ../../course.js):
   1 watch: the camera goes wide, then visits three joints from the ground up, each going x ray: the footing (starter bars with
     bent feet on the mat, the column bars lapped beside them), the beam to column joint (beam bars run into the column and hook,
     the column stirrups go on through), the slab over the beam (slab bars pass over the beam cage); then all three at once
   2 practice: the whole frame, solid; hover outlines a joint; tap one and it goes x ray at once (owner 29 Nov: the same view as
     the watch step), its bars show while it stays chosen; tapping beside the frame or Reset brings the concrete back. Check
     flies the camera to it. Pass: any beam to column joint. A wrong joint is named in one short line.
   Steel (not given in the manual for this frame, logged in fix/qa/manual-errata.md I-01 to I-04): column 4 T16, stirrups T8 at
   200 (B14: 4T16 for a 300 column); pad mat T16 at 200 both ways, cover 50 (img41); starters 4 T16 with 300 mm feet, lapped 40d
   = 640 mm (S-04); beam 3 T16 bottom, 2 T12 top, T8 at 200, bars hooked 250 mm at the far face of the column; slab T10 at 200
   both ways, top bars T10 at 200 over the beams, 900 mm in.
   Every watch step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'interconnections', V4 = window.V4;
  var L, R, W, S, ctx, G = [], cues = {}, FR = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'Footing, column, beam and slab are cast as one. Their bars cross inside every joint.',
    s2: 'Tap the joint where the beam meets the column.'
  };
  /* the bay (m): columns on x = +-2, z = +-2; ground 0; pad underside -1.2 on blinding -1.3; first floor slab top 3.0 */
  var XS = [-2, 2], ZS = [-2, 2], CW = 0.3, PAD = { b: 1.5, t: 0.45, base: -1.2, blind: 0.1 }, PT = -0.75, SLAB = { top: 3.0, t: 0.15 }, BM = { b: 0.3, h: 0.5 };
  var COV = 0.025, LK = 0.008, D16 = 0.016, LAP = 0.64, FX = -2, FZ = 2; /* the front left column: its pad is in the open pit */
  var PIT = { x0: -3.35, x1: -0.65, z0: 0.65, z1: 3.35, floor: -1.3, top: -0.03 };

  /* ---------- helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0]; return dflt; }
  /* a placement matrix: local +X (the bar's heading) along dir, local +Y along up, at p */
  var M4 = null;
  function place(p, dir, up) {
    var x = dir.clone().normalize(), y = up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize(), z = new R.Vector3().crossVectors(x, y);
    return new R.Matrix4().makeBasis(x, y, z).setPosition(p);
  }
  /* many bars of one shape as one InstancedMesh: mats = [Matrix4] */
  function many(dia, shape, mats, mat, perM, anchor) {
    var geo = L.bend.geometry(dia, shape, { perM: perM || [8, 16, 30], anchor: anchor });
    var m = new R.InstancedMesh(geo, mat, mats.length); mats.forEach(function (x, i) { m.setMatrixAt(i, x); }); m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); return m;
  }

  /* =====================================================================================================
     THE FRAME: concrete members (each its own material key, so one joint can go x ray), the steel inside each, the site
     ===================================================================================================== */
  function frame(g) {
    var F = { members: {}, steel: {}, all: [] };
    function member(name, x0, x1, y0, y1, z0, z1, seed, boards) {
      var m = L.mesh(L.geo.block(x0, x1, y0, y1, z0, z1, { seed: seed, cell: 0.09 }), L.mat.concrete({ key: 'j-' + name, seed: seed * 0.37, boards: boards }));
      g.add(m); F.members[name] = m; F.all.push(m); m.userData.name = name; return m;
    }
    /* site: ground to the horizon with the pit cut out, hoarding, neighbours (L.bldg.site); the pit's layered soil walls */
    F.site = L.bldg.site(S.scene, { hole: [PIT.x0, PIT.x1, PIT.z0, PIT.z1], y: 0, z1: 16, x0: -22, x1: 22, z0: -20, patches: [[-12, 9], [10, 7], [-9, -13], [13, -11]], heaps: [[-16, -12], [17, -14]] });
    var pit = W.pit({ x0: PIT.x0, x1: PIT.x1, z0: PIT.z0, z1: PIT.z1, y0: PIT.floor, y1: PIT.top, sides: 'lrbf', batter: 0.16, seed: 9, material: W.mat.strata({ key: 'jpit', top: PIT.top }) }); g.add(pit);
    var flo = L.mesh(W.patch(PIT.x0 + 0.2, PIT.x1 - 0.2, PIT.z0 + 0.2, PIT.z1 - 0.2, PIT.floor + 0.004, { cell: 0.3, amp: 0.012, seed: 4 }), W.mat.soil('fill'), true); flo.receiveShadow = true; g.add(flo);
    /* pads on blinding; only the front left one is seen (in its pit), the others lie under the ground */
    XS.forEach(function (x, i) { ZS.forEach(function (z, j) {
      var open = x === FX && z === FZ, n = 'pad' + i + j, h = PAD.b / 2;
      var pm = member(n, x - h, x + h, PAD.base, PAD.base + PAD.t, z - h, z + h, 11 + i * 2 + j, false); pm.visible = open;
      if (open) { var bl = L.mesh(L.geo.block(x - h - 0.06, x + h + 0.06, PAD.base - PAD.blind, PAD.base, z - h - 0.06, z + h + 0.06, { seed: 5, cell: 0.2, chips: 0 }), W.mat.soil('blinding')); g.add(bl); }
      member('col' + i + j, x - CW / 2, x + CW / 2, PT, SLAB.top - SLAB.t, z - CW / 2, z + CW / 2, 21 + i * 2 + j);
    }); });
    /* beams between the column faces (soffit 2.5, up to the slab underside), slab over the whole bay */
    var bs = SLAB.top - BM.h, bt = SLAB.top - SLAB.t, e = CW / 2;
    ZS.forEach(function (z, j) { member('bx' + j, XS[0] + e, XS[1] - e, bs, bt, z - BM.b / 2, z + BM.b / 2, 31 + j, 'x'); });
    XS.forEach(function (x, i) { member('bz' + i, x - BM.b / 2, x + BM.b / 2, bs, bt, ZS[0] + e, ZS[1] - e, 35 + i, 'z'); });
    member('slab', XS[0] - e, XS[1] + e, bt, SLAB.top, ZS[0] - e, ZS[1] + e, 41, 'x');
    steel(g, F);
    return F;
  }

  /* the steel, in groups that show only while their concrete is x ray */
  function steel(g, F) {
    var mr = L.mat.rust({ key: 'j-st', seed: 2, rest: false }), ml = L.mat.rust({ key: 'j-lk', seed: 5, rest: false }), rc16 = L.bend.rc(16), rc12 = L.bend.rc(12);
    var X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), NX = V(-1, 0, 0), NY = V(0, -1, 0), NZ = V(0, 0, -1);
    function grp(name) { var s = new R.Group(); s.visible = false; g.add(s); F.steel[name] = s; return s; }
    var cb = CW / 2 - COV - LK - D16 / 2; /* column corner bar offset from the column axis */
    /* --- the front left pad: its mat (T16 at 200 each way, cover 50), the four starters (300 mm feet on the mat, up 640 mm
       above the pad), the column bars lapped beside them --- */
    var sp = grp('pad'), n = 8, len = PAD.b - 0.1, y1 = PAD.base + 0.05 + 0.008, y2 = y1 + D16, mats = [];
    for (var i = 0; i < n; i++) { var o = -0.7 + i * 0.2; mats.push(place(V(FX, y1, FZ + o), X, Y)); }
    sp.add(many(16, [len], mats, mr, [8, 16, 30])); mats = [];
    for (i = 0; i < n; i++) { o = -0.7 + i * 0.2; mats.push(place(V(FX + o, y2, FZ), Z, Y)); }
    sp.add(many(16, [len], mats, mr, [8, 16, 30]));
    /* starters: L shape, foot along x outward, then up; anchor at the foot tip */
    var foot = 0.3, sb = cb - D16, up = PT + LAP - (y2 + D16) , sh = [foot - Math.PI / 4 * rc16, { a: Math.PI / 2, r: rc16 }, up - Math.PI / 4 * rc16], st = []; void sh;
    var shp = [foot - rc16, { a: Math.PI / 2, r: rc16 }, up - rc16], ys = y2 + D16;
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
      /* heading +X of the foot points inward (toward the column), then turns up: the tip lies outward */
      var tip = V(FX + sx * (sb + foot), ys, FZ + sz * sb);
      st.push(place(tip, V(-sx, 0, 0), V(0, 1, 0)));
    }); });
    /* the bend turns left (+a) in the bar's plane: with heading -sx and up +Y the turn goes up */
    sp.add(many(16, shp, st, mr, [8, 16, 30], 0));
    /* --- every column: 4 T16 from the pad top to 640 mm above the slab (the next storey laps there), T8 stirrups at 200 from
       the pad to the slab top, going on through the joint --- */
    var colLen = SLAB.top + LAP - (PT + 0.04), lk = L.bend.shapes.link(8, CW - 2 * COV, CW - 2 * COV, 0), cut = 2 * (CW - 2 * COV) * 2 + 0.144 - 0.048 - 0.048;
    lk = L.bend.shapes.link(8, CW - 2 * COV, CW - 2 * COV, cut);
    var lgeo = L.bend.geometry(8, lk, { anchor: lk.bottom, perM: [6, 12, 20] });
    XS.forEach(function (x, i) { ZS.forEach(function (z, j) {
      var s = grp('col' + i + j), cm = [], tp = [];
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { cm.push(place(V(x + sx * cb, PT + 0.04 + colLen / 2, z + sz * cb), Y, X)); }); });
      g.add(many(16, [colLen], cm, mr, [6, 12, 24])); /* always shown: the bars stand out above the slab for the next storey */
      var nl = Math.floor((SLAB.top - 0.05 - (PT + 0.05)) / 0.2) + 1, inst = new R.InstancedMesh(lgeo, ml, nl);
      for (var k = 0; k < nl; k++) {
        var y = PT + 0.05 + k * 0.2;
        /* the loop lies flat: its bottom leg (the anchor, heading +X) along x at the +z face; a stirrup loop lies on the local -Y side
           of its bottom leg (its bends turn right), so local +Y = world +z puts the loop toward -z */
        inst.setMatrixAt(k, place(V(x, y, z + (CW / 2 - COV - LK / 2)), X, Z));
        [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { tp.push(V(x + sx * cb, y + 0.012, z + sz * cb)); }); });
      }
      inst.castShadow = true; inst.receiveShadow = true; inst.computeBoundingSphere(); s.add(inst);
      s.add(L.geo.ties(tp, 0.0065));
    }); });
    /* --- beams: 3 T16 bottom (legs up 250 at the far faces of the columns), 2 T12 top (legs down), T8 stirrups at 200; the
       beams along z sit one bar higher at the bottom and one bar lower at the top, so the bars cross in the joint --- */
    var run = XS[1] - XS[0] + CW - 2 * 0.06, leg = 0.25, bsof = SLAB.top - BM.h, wb = BM.b - 2 * COV, hb = BM.h - 2 * COV;
    var bcut = 2 * (wb + hb) + 0.144 - 0.096, blk = L.bend.shapes.link(8, wb, hb, bcut), bgeo = L.bend.geometry(8, blk, { anchor: blk.bottom, perM: [6, 12, 20] });
    var botS = L.bend.shapes.legs(16, run, run + 2 * leg), topS = L.bend.shapes.legs(12, run, run + 2 * leg);
    function beam(name, axis, at, lift) {
      var s = grp(name), dir = axis === 'x' ? X : Z, side = axis === 'x' ? Z : X, c = function (u, y, w) { return axis === 'x' ? V(u, y, at + w) : V(at + w, y, u); };
      var yb = bsof + COV + LK + D16 / 2 + lift, yt = SLAB.top - COV - LK - 0.006 - lift, mb = [], mt = [];
      [-0.085, 0, 0.085].forEach(function (w) { mb.push(place(c(0, yb, w), dir, Y)); });
      [-0.085, 0.085].forEach(function (w) { mt.push(place(c(0, yt, w), dir, NY)); });
      s.add(many(16, botS, mb, mr, [6, 12, 24])); s.add(many(12, topS, mt, mr, [6, 12, 24]));
      var nl = Math.floor((XS[1] - XS[0] - CW - 0.1) / 0.2) + 1, inst = new R.InstancedMesh(bgeo, ml, nl), tp = [];
      for (var k = 0; k < nl; k++) {
        var u = XS[0] + CW / 2 + 0.05 + k * (XS[1] - XS[0] - CW - 0.1) / (nl - 1);
        /* the loop stands upright across the beam: bottom leg along the side axis at the soffit, the loop going up */
        inst.setMatrixAt(k, place(c(u, bsof + COV + LK / 2, 0), axis === 'x' ? NZ : X, NY));
        tp.push(c(u, yb, -0.085), c(u, yb, 0.085), c(u, yt, -0.085), c(u, yt, 0.085));
      }
      void side; inst.castShadow = true; inst.receiveShadow = true; inst.computeBoundingSphere(); s.add(inst); s.add(L.geo.ties(tp, 0.0065));
    }
    ZS.forEach(function (z, j) { beam('bx' + j, 'x', z, 0); });
    XS.forEach(function (x, i) { beam('bz' + i, 'z', x, D16 + 0.001); });
    /* --- slab: T10 at 200 both ways at the bottom (they pass through the beam cages), T10 top bars over every beam, 900 mm in
       from the edge, lying over the beam's top bars --- */
    var ss = grp('slab'), yb1 = SLAB.top - SLAB.t + 0.02 + 0.005, yb2 = yb1 + 0.01, slen = XS[1] - XS[0] + CW - 0.1, mx = [], mz = [];
    for (i = 0; i <= 20; i++) { o = -2.0 + i * 0.2; mx.push(place(V(0, yb1, o), X, Y)); mz.push(place(V(o, yb2, 0), Z, Y)); }
    ss.add(many(10, [slen], mx, mr, [4, 8, 16])); ss.add(many(10, [slen], mz, mr, [4, 8, 16]));
    var ytop = SLAB.top - 0.02 - 0.005, tl = 0.9, edge = XS[1] + CW / 2 - 0.05, tm = [];
    for (i = 0; i <= 20; i++) { o = -2.0 + i * 0.2;
      tm.push(place(V(o, ytop, edge - tl / 2), Z, Y), place(V(o, ytop, -edge + tl / 2), Z, Y), place(V(edge - tl / 2, ytop - 0.01, o), X, Y), place(V(-edge + tl / 2, ytop - 0.01, o), X, Y)); }
    ss.add(many(10, [tl], tm, mr, [6, 12, 24]));
    void st; void NX; void M4; void rc12;
  }

  /* the joints: which members go x ray, the steel that shows, where the camera looks */
  var JOINTS = {
    pad: { members: ['pad00' + '', 'col01'], steel: ['pad', 'col01'] },
    bc: { members: ['col01', 'bx1', 'bz0'], steel: ['col01', 'bx1', 'bz0', 'slab'] },
    sb: { members: ['slab', 'bx1'], steel: ['slab', 'bx1'] }
  };
  /* member names: i = 0 for x = -2, j = 1 for z = +2 (the front left column is col01, its pad pad01) */
  JOINTS.pad.members = ['pad01', 'col01'];
  function ghost(F, ga) {
    /* ga: { member name: 0..1 }; steel groups show where their member is see through */
    F.all.forEach(function (m) { var a = ga[m.userData.name] || 0; L.view.xray(m, a); });
    Object.keys(F.steel).forEach(function (k) { var a = ga[k === 'pad' ? 'pad01' : k] || 0; if (k === 'slab') a = Math.max(a, ga.slab || 0); F.steel[k].visible = a > 0.02; });
  }

  /* =====================================================================================================
     STEP 1: wide, then the three joints from the ground up, each x ray; then all three; then solid
     ===================================================================================================== */
  function build1(g) {
    var o = {}; o.F = FR = FR || frame(g);
    o.T = Math.max(23, (cues.s1 && cues.s1.dur || 6.4) + 15);
    o.t1 = Math.max(2.6, wt('s1', 'footing', 0) + 2.4); o.t2 = o.t1 + 5.4; o.t3 = o.t2 + 5.4; o.t4 = o.t3 + 5.0; o.t5 = o.t4 + 2.6;
    return o;
  }
  var CAMW = { p: [5.6, 4.5, 8.6], q: [-0.2, 1.0, 0.2] }, CAMF = { p: [-0.85, 1.75, 4.35], q: [-2.0, -0.8, 1.95] }, CAMB = { p: [0.1, 1.45, 4.9], q: [-1.95, 2.72, 1.85] }, CAMS = { p: [2.3, 5.5, 5.8], q: [-0.2, 2.85, 1.3] };
  function apply1(t, o) {
    var F = o.F;
    S.path([{ t: 0, p: CAMW.p, q: CAMW.q }, { t: o.t1, p: CAMF.p, q: CAMF.q, mv: 2.4 }, { t: o.t2 - 0.6, p: CAMF.p, q: CAMF.q, mv: 0.2 }, { t: o.t2 + 0.6, p: CAMB.p, q: CAMB.q, mv: 2.0 },
      { t: o.t3 - 0.6, p: CAMB.p, q: CAMB.q, mv: 0.2 }, { t: o.t3 + 0.6, p: CAMS.p, q: CAMS.q, mv: 2.0 }, { t: o.t4 - 0.4, p: CAMS.p, q: CAMS.q, mv: 0.2 }, { t: o.t4 + 1.2, p: CAMW.p, q: CAMW.q, mv: 2.2 }], t);
    var a1 = sm(t, o.t1 - 0.2, o.t1 + 0.8) * (1 - sm(t, o.t2 - 0.6, o.t2)), a2 = sm(t, o.t2 + 0.4, o.t2 + 1.4) * (1 - sm(t, o.t3 - 0.6, o.t3)), a3 = sm(t, o.t3 + 0.4, o.t3 + 1.4) * (1 - sm(t, o.t4 - 0.4, o.t4 + 0.1));
    var all = sm(t, o.t4 + 1.0, o.t4 + 1.6) * (1 - sm(t, o.t5 + 0.6, o.t5 + 1.6)), ga = {};
    function set(list, a) { list.forEach(function (n) { ga[n] = Math.max(ga[n] || 0, a); }); }
    set(JOINTS.pad.members, Math.max(a1, all)); set(JOINTS.bc.members, Math.max(a2, all)); set(JOINTS.sb.members, Math.max(a3, all)); set(['slab'], 0.6 * a2);
    /* the slab stays solid over the beam to column joint (seen from below); its bars show there through the ghost beam */
    ghost(F, ga); if (a2 > 0.02 || all > 0.02) F.steel.slab.visible = true;
  }

  /* =====================================================================================================
     STEP 2: tap the joint where the beam meets the column
     ===================================================================================================== */
  var P2 = { hover: null, sel: null, run: -1, res: null, xa: 0, xr: 0 }; /* xa: the chosen joint's x ray, fading in (0..1); xr: what shows */
  var RUN2 = 3.2, CAM2 = { p: [4.7, 3.9, 7.0], q: [-0.3, 1.25, 0.3] };
  function build2(g) {
    var o = { F: FR = FR || frame(g), picks: [] };
    /* invisible pick boxes over the joints (rays still hit them) and one quiet green outline that follows the hover */
    function pick(kind, x, y, z, w, h, d, ms) { var m = new R.Mesh(new R.BoxGeometry(w, h, d), new R.MeshBasicMaterial()); m.position.set(x, y, z); m.visible = false; m.userData = { kind: kind, ms: ms, box: [x, y, z, w, h, d] }; g.add(m); o.picks.push(m); return m; }
    var bc = SLAB.top - BM.h / 2;
    XS.forEach(function (x, i) { ZS.forEach(function (z, j) {
      pick('bc', x, bc, z, 0.44, BM.h + 0.1, 0.44, ['col' + i + j, 'bx' + j, 'bz' + i]);
      pick('col', x, 1.2, z, 0.42, 2.2, 0.42, ['col' + i + j]);
    }); });
    ZS.forEach(function (z, j) { pick('sb', 0, SLAB.top - 0.2, z, XS[1] - XS[0] - 0.9, 0.42, 0.44, ['slab', 'bx' + j]); });
    XS.forEach(function (x, i) { pick('sb', x, SLAB.top - 0.2, 0, 0.44, 0.42, ZS[1] - ZS[0] - 0.9, ['slab', 'bz' + i]); });
    pick('pad', FX, PT - 0.1, FZ, 1.6, 0.7, 1.6, ['pad01', 'col01']);
    o.hov = L.view.target(1, 1, 1); o.hov.visible = false; g.add(o.hov);
    return o;
  }
  /* where the camera looks at a tapped joint: always from the front or the side, never from behind the building */
  function camFor(m) {
    var b = m.userData.box, x = b[0], y = b[1], z = b[2], k = m.userData.kind, front = z > 0;
    if (k === 'pad') return CAMF;
    if (k === 'bc') return front ? { p: [x + (x < 0 ? 2.1 : -2.1), 1.45, z + 2.9], q: [x, y, z] } : { p: [x + (x < 0 ? -2.6 : 2.6), 2.0, z + 2.2], q: [x, y, z] }; /* a back joint: from its own side, outside the bay */
    if (k === 'col') return front ? { p: [x + (x < 0 ? 2.2 : -2.2), 1.6, z + 3.2], q: [x, 1.2, z] } : { p: [x + (x < 0 ? -2.8 : 2.8), 1.7, z + 2.4], q: [x, 1.3, z] };
    if (b[5] > 1) return { p: [x + (x < 0 ? -2.6 : 2.6), 4.9, 2.4], q: [x, 2.9, 0] };   /* a beam along z: from its own side */
    return front ? CAMS : { p: [1.4, 5.4, 3.2], q: [0, 2.9, -1.8] };
  }
  function outline(o, m) {
    if (!m) { o.hov.visible = false; return; }
    var b = m.userData.box; o.hov.visible = true; o.hov.position.set(b[0], b[1], b[2]); o.hov.scale.set(b[3], b[4], b[5]);
  }
  function refresh2(o) {
    var r = P2.res, a = P2.run < 0 ? 0 : P2.run;
    if (!St.cam) {
      var key = null;
      if (r && P2.sel) key = camFor(P2.sel);
      S.path(key ? [CAM2, { t: 1.4, p: key.p, q: key.q, mv: 1.4 }] : [CAM2], key ? a : 0);
    }
    /* the chosen joint goes x ray as soon as it is tapped (the watch step's view) and stays so; Check only moves the camera */
    var ga = {}, x = P2.sel ? Math.max(sm(P2.xa, 0, 1), r ? sm(a, 1.2, 2.0) : 0) : 0, k = P2.sel && P2.sel.userData.kind;
    if (P2.sel) P2.sel.userData.ms.forEach(function (n) { ga[n] = x; });
    if (k === 'bc') ga.slab = 0.6 * x;
    ghost(o.F, ga); P2.xr = x;
    if (k === 'bc' && x > 0.02) o.F.steel.slab.visible = true;
    outline(o, P2.run >= 0 ? (a < 1.2 ? P2.sel : null) : (P2.hover || P2.sel));
    L.moved();
  }
  var TEXT = { bc: 'Right. The beam bars run into the column and turn; the column bars run on up.', pad: 'That is where the column meets the footing.', sb: 'That is where the slab sits on the beam.', col: 'That is the column itself. Find where a beam meets it.' };
  function controls2(el) { el.innerHTML = ''; }
  function test2() {
    if (P2.run >= 0 && P2.run < RUN2) return;
    if (!P2.sel) { ctx.result(false, 'Tap a joint first.'); return; }
    P2.res = { kind: P2.sel.userData.kind, ok: P2.sel.userData.kind === 'bc' }; P2.run = 0; ctx.busy(true); ctx.result(null);
  }
  function tick2(dt, o) {
    var busy = false;
    if (P2.sel && P2.xa < 1) { P2.xa = Math.min(1, P2.xa + dt / 0.45); busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); ctx.result(P2.res.ok, TEXT[P2.res.kind]); if (P2.res.ok) ctx.done(1); }
    }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.sel = null; P2.xa = 0; P2.hover = null; P2.run = -1; P2.res = null; ctx.result(null); ctx.busy(false); if (G[1]) refresh2(G[1].o); }
  function pickAt(cx, cy) {
    var o = G[1] && G[1].o; if (!o) return null; var cv = ctx.renderer().domElement, r = cv.getBoundingClientRect();
    var nd = new R.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), ray = new R.Raycaster(); S.cam.updateMatrixWorld(); ray.setFromCamera(nd, S.cam);
    var hits = ray.intersectObjects(o.picks, false); if (!hits.length) return null;
    /* a joint wins over the column shaft behind it; nearest otherwise */
    var best = hits[0]; for (var i = 0; i < hits.length; i++) if (hits[i].object.userData.kind === 'bc' && hits[i].distance < best.distance + 0.6) { best = hits[i]; break; }
    return best.object;
  }
  function onMove(e) {
    if (St.k !== 1 || e.buttons) return; var m = pickAt(e.clientX, e.clientY);
    if (m !== P2.hover) { P2.hover = m; ctx.renderer().domElement.style.cursor = m ? 'pointer' : ''; if (G[1]) refresh2(G[1].o); }
  }
  function onTap(hit, e) {
    if (St.k !== 1 || (P2.run >= 0 && P2.run < RUN2)) return; var m = pickAt(e.clientX, e.clientY);
    if (m !== P2.sel) P2.xa = 0; P2.sel = m; P2.run = -1; P2.res = null; ctx.result(null); if (G[1]) refresh2(G[1].o);
  }

  var FXT = '<p class="note">Slab, beam, column and footing are cast as one; the bars of each run into the next.</p>';
  var STEPS = [
    { build: build1, apply: apply1, wide: true },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2 }
  ];
  void FXT;

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (L0) { return ctx.script(ctx.base + '../../lib/bldg.js').then(function () { window.V4Lib.bldg(L0); return L0; }); })];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; FR = null;
        S = L.stage(ctx, { backdrop: 'none', shadow: 6 }); S.tick = tick;
        S.onTap(onTap, []); ctx.renderer().domElement.addEventListener('pointermove', onMove);
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { sel: P2.sel && P2.sel.userData.kind, run: P2.run, xray: +P2.xr.toFixed(2) } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          /* screen point (client px of this page) of a joint, for real clicks: kind 'bc' | 'pad' | 'sb' | 'col', n = which */
          point: function (kind, n) { var o = G[1] && G[1].o; if (!o) return null; var ms = o.picks.filter(function (m) { return m.userData.kind === kind; }), m = ms[n || 0]; if (!m) return null; var b = m.userData.box; return S.project(V(b[0], b[1], b[2])); },
          tapAt: function (kind, n) { var p = this.point(kind, n); if (!p) return null; var cv = ctx.renderer().domElement, o = { clientX: p.x, clientY: p.y, bubbles: true, pointerId: 1, buttons: 0 };
            cv.dispatchEvent(new PointerEvent('pointermove', o)); cv.dispatchEvent(new PointerEvent('pointerdown', o)); cv.dispatchEvent(new PointerEvent('pointerup', o)); return p; },
          set2: function (kind, n) { /* kind 'none' clears the choice */ St.cam = false; P2.run = -1; P2.res = null; var o = G[1] && G[1].o; P2.sel = o ? o.picks.filter(function (m) { return m.userData.kind === kind; })[n || 0] || null : null; P2.xa = 1; P2.hover = null; ctx.result(null); if (o) refresh2(o); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k];
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      /* both steps share one frame (built once, in the first group made) */
      if (!G[k]) { var g = (G[0] || G[1] || {}).grp || new R.Group(); if (!g.parent) S.scene.add(g); G[k] = { o: null, grp: g }; G[k].o = st.build(g) || {}; }
      G[k].grp.visible = true; St.T = st.practice ? 0 : G[k].o.T;
      if (k === 1) { P2.run = -1; P2.res = null; P2.hover = null; P2.sel = null; P2.xa = 0; } /* the frame comes back solid */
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
      enterId++; try { ctx.renderer().domElement.removeEventListener('pointermove', onMove); ctx.renderer().domElement.style.cursor = ''; } catch (e) {}
      G = []; FR = null; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

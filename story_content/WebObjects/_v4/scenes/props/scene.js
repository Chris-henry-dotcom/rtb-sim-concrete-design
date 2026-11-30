/* BDCBD501 v4, Unit 1, scene "Properties of concrete" (manual Topic 1.1). Story: fix/v4/story/props.md.
   8 steps (texts in ../../course.js): 1 squeeze, pull, shear (figures 1 to 3) | 2 a beam without and with steel (split section) |
   3 a steel bar pulled in a testing machine, the curve of figure 4 draws itself | 4 practice: the elastic limit |
   5 one cubic metre of four materials on scales (densities) | 6 practice: lightest to heaviest |
   7 the same beam flat and on edge (centre of gravity, moment of inertia) | 8 practice: a section stiff enough (Task 4 beam).
   Built on the shared library (../../lib): stage, materials, force language, views. Numbers: calc.js (fix/v4/props.test.mjs).
   Every step is a pure function of its own time (apply(t)), driven by the shell's clock, so pause holds it and QA can seek:
   window.__v4scene.at(step, seconds). Spoken lines: narr/lines.txt (Imani), one short clip per beat; captions are the same text. */
(function () {
  'use strict';
  var ID = 'properties-of-concrete', V4 = window.V4, C = null;
  var L, R, W, S, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0, said: -1 }, enterId = 0;
  var LINES = {
    p1a: 'Squeezed, concrete holds.', p1b: 'Pulled, it cracks at once.', p1c: 'Pushed sideways, it shears.',
    p2a: 'Without steel, the beam snaps.', p2b: 'With bars in the bottom, the steel takes the pull.',
    p3a: 'Pull a steel bar. It stretches and springs back.', p3b: 'Past yield it stays stretched, necks and breaks.',
    p4: 'Find the biggest pull the bar still springs back from.',
    p5a: 'One cubic metre of each.', p5b: 'Reinforced concrete weighs 2500 kilograms. Steel, about three times that.',
    p6: 'Tap the cubes from the lightest to the heaviest.',
    p7a: 'Two beams cast alike. The flat one sags.', p7b: 'The one on edge sags much less.',
    p8: 'Change the width and the depth until the beam is stiff enough.'
  };
  var NOTE = 'Shown larger';

  /* ---------- small helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : Math.max(1.8, LINES[key].length * 0.062); }
  /* beats: clips said one after the other, each beat lasting at least its action. -> { keys, at: [start times], T: total } */
  function beats(keys, acts, tail) {
    var at = [], t = 0.35; keys.forEach(function (k, i) { at.push(t); t += Math.max(acts[i], dur(k) + 0.45); });
    return { keys: keys, at: at, T: t + (tail || 0.4) };
  }
  function box(w, h, d, mat, x, y, z, r) { var m = L.mesh(r === 0 ? new R.BoxGeometry(w, h, d) : L.geo.rounded(w, h, d, r == null ? Math.min(w, h, d) * 0.12 : r), mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function cyl(r, len, mat, axis, seg) { var g = new R.CylinderGeometry(r, r, len, seg || 24); if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); return L.mesh(g, mat); }
  function bolt(par, x, y, z, axis, s) { s = s || 0.011; var h = cyl(s, s * 0.9, L.mat.dark(), axis, 6), w = cyl(s * 1.45, s * 0.22, L.mat.bright({ rough: 0.4 }), axis, 16); h.position.set(x, y, z); w.position.set(x, y, z); var k = axis === 'x' ? 'x' : axis === 'z' ? 'z' : 'y'; h.position[k] += s * 0.5; par.add(h, w); }
  /* the first shape, dashed, as in the manual's strain figures: shown only while the shape changes */
  function ghostBox(w, h, d) {
    var m = new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.018, gapSize: 0.014, transparent: true, opacity: 0 });
    var l = new R.LineSegments(new R.EdgesGeometry(new R.BoxGeometry(w, h, d)), m); l.computeLineDistances(); l.visible = false;
    l.fade = function (a) { m.opacity = 0.75 * cl(a); l.visible = a > 0.02; }; return l;
  }
  /* a rough broken face (plane w x h, facing +x), for the two sides of a break */
  function brokenFace(w, h, seed) {
    var g = new R.PlaneGeometry(w, h, 28, 28), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), e = Math.min(w / 2 - Math.abs(x), h / 2 - Math.abs(y)) > 1e-4 ? 1 : 0; p.setZ(i, e * (Math.sin(x * 61 + seed) * Math.cos(y * 47 + seed * 2) * 0.012 + Math.sin(x * 23 + y * 31 + seed) * 0.009 + Math.sin(x * 140 + y * 90 + seed) * 0.005 + Math.sin(x * 310 + seed) * Math.sin(y * 270) * 0.003)); }
    g.computeVertexNormals(); g.rotateY(Math.PI / 2); return L.mesh(g, L.mat.concrete({ key: 'brk', face: 'smooth', tone: 0.78, scale: 0.5 })); /* a fracture: rough, darker, not a sawn face */
  }
  function frameMat() { return L.mat.enamel(null, { key: 'frame' }); } /* the photographed machine paint, chips and rust runs where the photo has them */
  /* a hydraulic jack lying along +x: painted body, gland nut, bright ram with a round saddle. g.ext(e) pushes the ram out by e */
  function jack(bodyLen) {
    var g = new R.Group(), paint = L.mat.enamel(0x24476b, { key: 'jack', rough: 0.36, scale: 0.35 }) /* industrial blue enamel */, b = cyl(0.058, bodyLen, paint, 'x', 32); b.position.x = bodyLen / 2; g.add(b);
    var base = cyl(0.064, 0.025, L.mat.dark(), 'x', 32); base.position.x = 0.0125; g.add(base);
    var gl = cyl(0.05, 0.03, L.mat.dark(), 'x', 32); gl.position.x = bodyLen + 0.015; g.add(gl);
    var ram = new R.Group(), rod = cyl(0.032, bodyLen, L.mat.bright(), 'x', 28); rod.position.x = bodyLen * 0.5 + 0.03; ram.add(rod);
    var sad = cyl(0.045, 0.022, L.mat.dark(), 'x', 28); sad.position.x = bodyLen + 0.041; ram.add(sad); g.add(ram);
    var nip = cyl(0.012, 0.05, L.mat.bright({ rough: 0.4 }), 'y', 12); nip.position.set(0.06, 0.07, 0); g.add(nip);
    /* the hose: up from the coupler, over and down behind the bed */
    var hc = new R.CatmullRomCurve3([V(0.06, 0.09, 0), V(0.05, 0.16, -0.05), V(0.0, 0.14, -0.2), V(-0.02, -0.02, -0.33), V(-0.02, -0.4, -0.36)]);
    g.add(L.mesh(new R.TubeGeometry(hc, 24, 0.0085, 8, false), L.mat.plain(0x17181a, 0.75)));
    g.ext = function (e) { ram.position.x = e; }; g.tip = bodyLen + 0.052; return g;
  }
  /* a reaction bracket bolted to the bed: upright plate with its working face at x = 0 looking toward +x, gussets behind */
  function bracket(h, wz) {
    var g = new R.Group(), pm = frameMat(); h = h || 0.26; wz = wz || 0.3;
    g.add(box(0.03, h, wz, pm, -0.015, h / 2, 0, 0.004)); g.add(box(0.24, 0.022, wz, pm, -0.12, 0.011, 0, 0.004));
    var s = new R.Shape(); s.moveTo(0, 0); s.lineTo(-0.2, 0); s.lineTo(0, h * 0.86); s.lineTo(0, 0);
    [-wz / 2 + 0.012, wz / 2 - 0.024].forEach(function (z) { var gs = L.mesh(new R.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), pm); gs.position.set(-0.03, 0.02, z); g.add(gs); });
    [-0.19, -0.08].forEach(function (x) { [-wz / 2 + 0.06, wz / 2 - 0.06].forEach(function (z) { bolt(g, x, 0.022, z, 'y'); }); });
    return g;
  }

  /* =====================================================================================================
     STEP 1: squeeze, pull, shear (manual figures 1, 2, 3) on a steel test bed
     ===================================================================================================== */
  var BED = 0.8;
  /* a heavy steel test bed: a slotted bed plate bolted on two deep welded I girders with stiffeners, on base plates
     anchored to the floor slab; painted steel worn at the edges */
  function testBed(g, x0, x1) {
    var pm = frameMat(), dk = L.mat.dark(), len = x1 - x0, xm = (x0 + x1) / 2, gd = 0.62, gy = 0.07 + gd / 2, zg = [-0.22, 0.22];
    g.add(box(len, 0.05, 0.66, pm, xm, BED - 0.025, 0, 0.004));
    [-0.2, 0, 0.2].forEach(function (z) { var sl = L.mesh(new R.BoxGeometry(len - 0.02, 0.004, 0.02), L.mat.plain(0x15171a, 0.8), true); sl.position.set(xm, BED - 0.0015, z); g.add(sl); });
    zg.forEach(function (z) {
      var gi = L.mesh(L.geo.ibeam(gd, 0.24, 0.022, 0.014, len - 0.1), pm); gi.rotation.y = Math.PI / 2; gi.position.set(x0 + 0.05, gy, z); g.add(gi);
      var bp = box(len - 0.02, 0.03, 0.34, pm, xm, 0.055, z, 0.003); g.add(bp);
      for (var x = x0 + 0.25; x < x1 - 0.1; x += 0.5) {
        bolt(g, x, 0.07, z + 0.14, 'y', 0.012); bolt(g, x, 0.07, z - 0.14, 'y', 0.012);     /* anchors into the floor */
        bolt(g, x + 0.25, BED, z + 0.1, 'y', 0.01);                                          /* bed plate to girder */
      }
      /* stiffeners every 0.75 m, welded to the web and both flanges (beads on the outer face) */
      var side = z > 0 ? 1 : -1;
      for (var xs = x0 + 0.4; xs < x1 - 0.2; xs += 0.75) {
        var st = box(0.014, gd - 0.044, 0.105, pm, xs, gy, z + side * 0.06, 0); g.add(st);
        var zf = z + side * 0.008, yb = gy - gd / 2 + 0.022, yt = gy + gd / 2 - 0.022;
        [[[xs - 0.008, yb, zf], [xs - 0.008, yt, zf]], [[xs + 0.008, yb, zf], [xs + 0.008, yt, zf]], [[xs - 0.008, yt, zf], [xs - 0.008, yt, z + side * 0.112]], [[xs - 0.008, yb, zf], [xs - 0.008, yb, z + side * 0.112]]].forEach(function (w) {
          g.add(L.mesh(L.geo.weld([V(w[0][0], w[0][1], w[0][2]), V(w[1][0], w[1][1], w[1][2])], 0.004), dk, true)); });
      }
    });
    /* end cross girders */
    [x0 + 0.08, x1 - 0.08].forEach(function (x) { var cg = L.mesh(L.geo.ibeam(gd - 0.1, 0.16, 0.016, 0.01, 0.3), pm); cg.position.set(x, gy, -0.15); g.add(cg); });
  }
  function build1(g) {
    var o = {}, y = BED + 0.035 + 0.075, wood = L.mat.wood(), dark = L.mat.dark();
    testBed(g, -3.05, 3.0);
    function packers(x) { [-0.16, 0.16].forEach(function (dx) { g.add(box(0.07, 0.035, 0.2, wood, x + dx, BED + 0.0175, 0, 0.003)); }); }
    function saddle(x, top) { g.add(box(0.03, top - BED, 0.12, frameMat(), x, BED + (top - BED) / 2, 0, 0.004)); }
    /* a) squeeze: the prism bears on a bracket, the jack pushes its other end (figure 2) */
    var xa = -2.0; o.xa = xa; o.y = y; packers(xa);
    var br = bracket(); br.position.set(xa - 0.27, BED, 0); g.add(br);
    g.add(box(0.02, 0.17, 0.17, dark, xa - 0.26, y, 0, 0.003));
    o.sqM = L.mat.concrete({ key: 'p1sq', seed: 1.3 }); o.sq = L.mesh(L.geo.block(0, 0.5, -0.075, 0.075, -0.075, 0.075, { seed: 11, cell: 0.025, amp: 0.0016, round: 0.004 }), o.sqM); o.sq.position.set(xa - 0.25, y, 0); g.add(o.sq);
    L.force.field(o.sq, function () { return -0.6; });
    o.sqPl = box(0.02, 0.17, 0.17, dark, 0, y, 0, 0.003); g.add(o.sqPl);
    o.sqJ = jack(0.3); o.sqJ.rotation.y = Math.PI; o.sqJ.position.set(xa + 0.622, y, 0); g.add(o.sqJ);
    var bj = bracket(); bj.rotation.y = Math.PI; bj.position.set(xa + 0.622, BED, 0); g.add(bj);
    saddle(xa + 0.39, y - 0.05); saddle(xa + 0.55, y - 0.05);
    o.sqG = ghostBox(0.5, 0.15, 0.15); o.sqG.position.set(xa, y, 0); g.add(o.sqG);
    o.sqD = L.view.dim(S, { text: '<i>dl</i>', parent: g });
    /* b) pull: steel caps on both ends, a rod to the bracket on the left, a rod through the right bracket and a jack (figure 1) */
    var xb = -0.1; o.xb = xb; packers(xb);
    o.plM = L.mat.concrete({ key: 'p1pl', seed: 4.1 }); o.plW = L.mesh(L.geo.block(-0.25, 0.25, -0.075, 0.075, -0.075, 0.075, { seed: 12, cell: 0.025, amp: 0.0016, round: 0.004 }), o.plM); o.plW.position.set(xb, y, 0); g.add(o.plW);
    L.force.field(o.plW, function () { return 0.5; });
    o.pl = new R.Group(); o.pr = new R.Group(); o.pl.position.set(xb, y, 0); o.pr.position.set(xb, y, 0); g.add(o.pl, o.pr);
    /* broken, not sawn (29 Nov): both halves end on the same rough relief, and the broken faces sit on it */
    var FR1 = { axis: 0, amp: 0.012, band: 0.03, seed: 21 };
    var hL = L.mesh(L.force.fracture(L.geo.block(-0.25, 0.006, -0.075, 0.075, -0.075, 0.075, { seed: 12, cell: 0.008, amp: 0.0016, round: 0.004 }), Object.assign({ at: 0.006 }, FR1)), o.plM), hR = L.mesh(L.force.fracture(L.geo.block(-0.006, 0.25, -0.075, 0.075, -0.075, 0.075, { seed: 12, cell: 0.008, amp: 0.0016, round: 0.004 }), Object.assign({ at: -0.006 }, FR1)), o.plM);
    L.force.field(hL, function () { return 0.5; }); L.force.field(hR, function () { return 0.5; }); o.pl.add(hL); o.pr.add(hR);
    var BFm = L.mat.cutface({ key: 'p1brk' }), f1 = new R.Mesh(L.force.fractureFace(Object.assign({ at: 0.006, u0: -0.073, u1: 0.073, v0: -0.073, v1: 0.073, n: 1, off: 0.0008, cells: 36 }, FR1)), BFm); o.pl.add(f1);
    var f2 = new R.Mesh(L.force.fractureFace(Object.assign({ at: -0.006, u0: -0.073, u1: 0.073, v0: -0.073, v1: 0.073, n: -1, off: 0.0008, cells: 36 }, FR1)), BFm); o.pr.add(f2);
    function cap(par, sx) { par.add(box(0.022, 0.17, 0.17, dark, sx * 0.261, 0, 0, 0.003)); var rd = cyl(0.011, 0.5, L.mat.bright({ rough: 0.35 }), 'x', 14); rd.position.x = sx * 0.52; par.add(rd); var nt = cyl(0.022, 0.02, dark, 'x', 6); nt.position.x = sx * 0.282; par.add(nt); }
    o.capL = new R.Group(); o.capR = new R.Group(); o.capL.position.set(xb, y, 0); o.capR.position.set(xb, y, 0); cap(o.capL, -1); cap(o.capR, 1); g.add(o.capL, o.capR);
    var bl = bracket(); bl.position.set(xb - 0.5, BED, 0.0); g.add(bl); var nl = cyl(0.024, 0.022, dark, 'x', 6); nl.position.set(xb - 0.545, y, 0); g.add(nl);
    var brr = bracket(); brr.rotation.y = Math.PI; brr.position.set(xb + 0.5, BED, 0); g.add(brr);
    o.plJ = jack(0.16); o.plJ.position.set(xb + 0.53, y, 0); g.add(o.plJ); o.plN = cyl(0.03, 0.026, dark, 'x', 6); g.add(o.plN);
    saddle(xb + 0.62, y - 0.05);
    o.crack = L.force.crack({ plane: { o: V(xb, y - 0.075, 0.0765), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0], angle: Math.PI / 2, length: 0.152, width: 0.004, branches: 0.12, wander: 0.55, seed: 4 }); g.add(o.crack);
    o.crackT = L.force.crack({ plane: { o: V(xb, y + 0.0765, 0.075), u: V(1, 0, 0), v: V(0, 0, -1), n: V(0, 1, 0) }, from: [0.004, 0], angle: Math.PI / 2, length: 0.152, width: 0.004, branches: 0.1, wander: 0.5, seed: 7 }); g.add(o.crackT);
    o.crumbs = W.rubble({ n: 7, size: [0.004, 0.014], spread: 0.05, seed: 6 }); o.crumbs.position.set(xb, BED, 0.03); g.add(o.crumbs);
    o.plG = ghostBox(0.5, 0.15, 0.15); o.plG.position.set(xb, y, 0); g.add(o.plG);
    o.plD = L.view.dim(S, { text: '<i>dl</i>', parent: g });
    /* c) shear: the foot of the block is held in a steel shoe, the jack pushes its top sideways (figure 3) */
    var xc = 1.75, bh = 0.34, bw = 0.42; o.xc = xc; o.bh = bh; o.bw = bw;
    g.add(box(bw + 0.14, 0.02, 0.26, dark, xc, BED + 0.01, 0, 0.003)); g.add(box(0.03, 0.07, 0.2, dark, xc + bw / 2 + 0.016, BED + 0.055, 0, 0.004)); g.add(box(0.03, 0.07, 0.2, dark, xc - bw / 2 - 0.016, BED + 0.055, 0, 0.004));
    [-1, 1].forEach(function (s) { bolt(g, xc + s * (bw / 2 + 0.05), BED + 0.02, 0.09, 'y', 0.009); bolt(g, xc + s * (bw / 2 + 0.05), BED + 0.02, -0.09, 'y', 0.009); });
    o.shM = L.mat.concrete({ key: 'p1sh', seed: 7.7 }); o.sh = L.mesh(L.geo.block(-bw / 2, bw / 2, 0, bh, -0.075, 0.075, { seed: 14, cell: 0.025, amp: 0.0016, round: 0.004 }), o.shM); o.sh.position.set(xc, BED + 0.02, 0); g.add(o.sh);
    o.shRest = Float32Array.from(o.sh.geometry.attributes.position.array);
    /* diagonal tension: warm along the band where the block will crack */
    L.force.field(o.sh, function (x, yy) { var dgn = (x / bw + (yy / bh - 0.5)); return 0.2 + 0.55 * Math.exp(-dgn * dgn * 30); });
    o.shCap = new R.Group(); o.shCap.add(box(bw + 0.03, 0.02, 0.19, dark, 0, 0.012, 0, 0.003)); o.shCap.add(box(0.025, 0.07, 0.19, dark, -bw / 2 - 0.0135, -0.02, 0, 0.004)); g.add(o.shCap);
    var jy = BED + 0.02 + bh - 0.03, jx = xc - bw / 2 - 0.5;
    var tb = bracket(bh + 0.12); tb.position.set(jx, BED, 0); g.add(tb);
    o.shJ = jack(0.42); o.shJ.position.set(jx + 0.002, jy, 0); g.add(o.shJ); saddle(jx + 0.12, jy - 0.05); saddle(jx + 0.32, jy - 0.05);
    o.shG = ghostBox(bw, bh, 0.15); o.shG.position.set(xc, BED + 0.02 + bh / 2, 0); g.add(o.shG);
    o.shCr = L.force.crack({ plane: { o: V(xc - bw / 2, BED + 0.02, 0.0765), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [bw * 0.86, bh * 0.1], angle: Math.PI - Math.atan2(bh * 0.8, bw * 0.72), length: Math.hypot(bw * 0.72, bh * 0.8), width: 0.0035, branches: 0.18, wander: 0.5, seed: 21 }); g.add(o.shCr);
    o.bt = beats(['p1a', 'p1b', 'p1c'], [5.2, 5.6, 5.4], 1.2);
    return o;
  }
  function apply1(t, o) {
    var B = o.bt.at, tP = B[1], tS = B[2], end = o.bt.T, y = o.y;
    /* a little higher and further (small visual points, 28 Nov): the specimen in the middle of the frame, the rig's top seen, its flat front no longer half the view */
    S.path([{ t: 0, p: [o.xa - 0.55, 1.72, 2.25], q: [o.xa + 0.16, 1.0, 0] }, { t: tP + 0.9, p: [o.xb - 0.65, 1.72, 2.3], q: [o.xb + 0.06, 1.0, 0] },
      { t: tS + 0.9, p: [o.xc - 0.9, 1.75, 2.25], q: [o.xc - 0.2, 1.02, 0] }], t, 2.4);
    /* squeeze: 5 % shorter (shown larger), holds */
    var e = sm(t, 1.0, 3.2) * (1 - sm(t, tP + 0.2, tP + 1.2)), s = 1 - 0.05 * e, xr = o.xa - 0.25 + 0.5 * s;
    o.sq.scale.x = s; o.sqPl.position.x = xr + 0.01; o.sqJ.ext(0.5 - 0.5 * s);
    L.force.show(o.sqM, sm(t, 1.2, 3.0) * (1 - sm(t, tP - 0.2, tP + 0.8)));
    var ga = sm(t, 1.2, 2.2) * (1 - sm(t, tP - 0.4, tP + 0.4)); o.sqG.fade(ga);
    o.sqD.set(V(xr, y + 0.075, 0.075), V(o.xa + 0.25, y + 0.075, 0.075), V(0, 0.09, 0)).show(e > 0.35 ? ga : 0);
    /* pull: stretches a hair, cracks across at once, parts */
    var tc = tP + 2.3, pe = sm(t, tP + 0.8, tc), brk = sm(t, tc, tc + 0.35), whole = t < tc, sep = 0.028 * brk + 0.004 * sm(t, tc, tc + 2), st = 1 + 0.012 * pe;
    o.plW.visible = whole; o.pl.visible = o.pr.visible = !whole; o.plW.scale.x = st; if (L.sfx) L.sfx.edge('p1-pull', !whole, 'crack', 0.9);
    o.pr.position.x = o.xb + sep; o.pr.rotation.z = 0.012 * brk; o.pl.rotation.z = -0.006 * brk;
    var capx = whole ? 0.25 * (st - 1) : sep; o.capR.position.x = o.xb + capx; o.capR.rotation.z = whole ? 0 : 0.012 * brk;
    o.plJ.ext(capx * 0.9); o.plN.position.set(o.xb + 0.53 + o.plJ.tip + capx * 0.9 + 0.014, y, 0);
    o.crack.grow(whole ? sm(t, tc - 0.22, tc - 0.02) : 0); o.crackT.grow(whole ? sm(t, tc - 0.16, tc) : 0);
    o.crumbs.visible = brk > 0.6;
    L.force.show(o.plM, sm(t, tP + 0.8, tP + 1.9) * (1 - sm(t, tc + 0.1, tc + 0.9)));
    var gb = sm(t, tP + 0.9, tP + 1.6) * (1 - sm(t, tc + 1.6, tc + 2.4)); o.plG.fade(gb);
    o.plD.set(V(o.xb + 0.25, y + 0.075, 0.075), V(o.xb + 0.25 + capx, y + 0.075, 0.075), V(0, 0.09, 0)).show(capx > 0.004 ? gb : 0);
    /* shear: the top slides over the held foot, a diagonal crack opens */
    var gm = 0.085 * sm(t, tS + 1.3, tS + 3.4), p = o.sh.geometry.attributes.position, r = o.shRest, y0 = 0.055;
    if (o._gm !== gm) { o._gm = gm; for (var i = 0; i < p.count; i++) p.setX(i, r[3 * i] + gm * Math.max(0, r[3 * i + 1] - y0)); p.needsUpdate = true; o.sh.geometry.computeVertexNormals(); }
    var top = gm * (o.bh - y0); o.shCap.position.set(o.xc + top, BED + 0.02 + o.bh, 0); o.shJ.ext(top);
    L.force.show(o.shM, sm(t, tS + 1.4, tS + 2.8) * (1 - sm(t, end - 1.3, end - 0.5)));
    o.shG.fade(sm(t, tS + 1.3, tS + 2.0) * (1 - sm(t, end - 1.3, end - 0.5)));
    o.shCr.grow(sm(t, tS + 3.0, tS + 4.1)); o.shCr.position.x = top * 0.5;
    S.note((e > 0.3 && t < tP) || (gm > 0.03 && t < end - 0.6) ? NOTE : '');
  }

  /* =====================================================================================================
     STEP 2: a beam bends. Without steel it snaps; with bars in the bottom the steel takes the pull (split section)
     ===================================================================================================== */
  var B2 = { x0: -2.2, x1: 2.2, y0: 0.62, h: 0.45, z0: -0.15, z1: 0.15, sup: 1.9 };
  function beamField(x, yy) { return -((yy - B2.h / 2) / (B2.h / 2)) * (0.25 + 0.75 * L.force.sag(x, B2.sup)); }
  function build2(g) {
    var o = {}, y0 = B2.y0, y1, pier = L.mat.concrete({ key: 'pier', face: 'smooth', tone: 0.95 }), dark = L.mat.dark();
    [-1, 1].forEach(function (sx) { g.add(L.mesh(L.geo.block(sx * B2.sup - 0.26, sx * B2.sup + 0.26, 0, y0 - 0.03, -0.3, 0.3, { seed: 20 + sx, cell: 0.08 }), pier)); var rl = cyl(0.03, 0.4, L.mat.mill({ key: 'roller', scale: 0.2 }), 'z', 20); rl.position.set(sx * B2.sup, y0, 0); g.add(rl); g.add(box(0.2, 0.012, 0.42, dark, sx * B2.sup, y0 - 0.024, 0, 0.002)); });
    y0 += 0.03; y1 = y0 + B2.h; o.y0 = y0; o.y1 = y1;
    /* A: the beam without steel. Whole until it snaps, then two halves that hinge on their bearings */
    o.A = new R.Group(); g.add(o.A); o.mA = L.mat.concrete({ key: 'p2a', seed: 2.2 });
    o.whole = L.mesh(L.geo.block(B2.x0, B2.x1, 0, B2.h, B2.z0, B2.z1, { seed: 31, cell: 0.05 }), o.mA); o.whole.position.y = y0; o.A.add(o.whole);
    o.wRest = Float32Array.from(o.whole.geometry.attributes.position.array); L.force.field(o.whole, beamField);
    o.hl = new R.Group(); o.hr = new R.Group(); o.hl.position.set(-B2.sup, y0, 0); o.hr.position.set(B2.sup, y0, 0); o.A.add(o.hl, o.hr);
    var FR2 = { axis: 0, amp: 0.018, band: 0.045, seed: 23 };
    var ml = L.mesh(L.force.fracture(L.geo.block(B2.x0 + B2.sup, B2.sup + 0.004, 0, B2.h, B2.z0, B2.z1, { seed: 31, cell: 0.015 }), Object.assign({ at: B2.sup + 0.004 }, FR2)), o.mA), mr = L.mesh(L.force.fracture(L.geo.block(-B2.sup - 0.004, B2.x1 - B2.sup, 0, B2.h, B2.z0, B2.z1, { seed: 32, cell: 0.015 }), Object.assign({ at: -B2.sup - 0.004 }, FR2)), o.mA);
    o.hl.add(ml); o.hr.add(mr);
    var BF2 = L.mat.cutface({ key: 'p2brk' }), fa = new R.Mesh(L.force.fractureFace(Object.assign({ at: B2.sup + 0.004, u0: 0.003, u1: B2.h - 0.003, v0: B2.z0 + 0.003, v1: B2.z1 - 0.003, n: 1, off: 0.0009, cells: 44 }, FR2)), BF2); o.hl.add(fa);
    var fb = new R.Mesh(L.force.fractureFace(Object.assign({ at: -B2.sup - 0.004, u0: 0.003, u1: B2.h - 0.003, v0: B2.z0 + 0.003, v1: B2.z1 - 0.003, n: -1, off: 0.0009, cells: 44 }, FR2)), BF2); o.hr.add(fb);
    o.crA = L.force.crack({ plane: { o: V(0, y0, B2.z1 + 0.002), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0], angle: Math.PI / 2, length: B2.h * 0.98, width: 0.007, branches: 0.22, wander: 0.6, seed: 9 }); o.A.add(o.crA);
    o.rub = W.rubble({ n: 12, size: [0.01, 0.04], spread: 0.2, seed: 3 }); o.rub.position.set(0, 0, 0.05); o.A.add(o.rub);
    /* B: the reinforced beam, opened in two along its length: the front half slides away, the cage stays */
    o.B = new R.Group(); g.add(o.B);
    o.split = L.view.split(new R.Box3(V(B2.x0, y0, B2.z0), V(B2.x1, y1, B2.z1)), { parent: o.B, axis: 'z', dir: 1, at: 0.104, gap: 0.75, key: 'p2b', seed: 7, cell: 0.05 });
    o.split.field(function (x, yy) { return beamField(x, yy - y0); });
    o.cage = new R.Group(); o.B.add(o.cage); o.bars = []; o.links = []; var tp = [], cov = 0.03, DR = L.barScale, sd = 0.008 * DR; /* 3 bars of 16 bottom, 2 of 12 top, stirrups of 8 at 200, cover 30: true sizes */
    var yb = y0 + cov + sd + 0.008 * DR, yt = y1 - cov - sd - 0.006 * DR, zb = [-0.104, 0, 0.104], zt = [-0.106, 0.106]; /* bars tight inside the stirrup corners */
    o.mBar = L.mat.rust({ key: 'p2bot' }); o.mTop = L.mat.rust({ key: 'p2top', seed: 3 });
    function bar(z, yy, dia, mat, bottom) {
      var b = L.geo.rebar(V(B2.x0 + 0.03, yy, z), V(B2.x1 - 0.03, yy, z), dia, { material: mat }); o.cage.add(b);
      b.geometry = b.geometry.clone(); b.userData.rest0 = Float32Array.from(b.geometry.attributes.position.array); b.userData.x0 = B2.x0 + 0.03; o.bars.push(b);
      if (bottom) L.force.field(b, function (x, along) { return L.force.sag(B2.x0 + 0.03 + along, B2.sup); });
    }
    zb.forEach(function (z) { bar(z, yb, 16, o.mBar, true); }); zt.forEach(function (z) { bar(z, yt, 12, o.mTop, false); });
    var lm = L.mat.rust({ key: 'p2link', seed: 5 });
    for (var x = B2.x0 + 0.1; x < B2.x1 - 0.05; x += 0.2) {
      var l = L.geo.stirrup(0.3 - 2 * cov - sd, B2.h - 2 * cov - sd, 8, { material: lm }); l.rotation.y = Math.PI / 2; l.position.set(x, (y0 + y1) / 2, 0); l.userData.x = x; o.cage.add(l); o.links.push(l);
      tp.push(V(x, yb, zb[0]), V(x, yb, zb[2]), V(x, yt, zt[0]), V(x, yt, zt[1]));
    }
    o.ties = L.geo.ties(tp, 0.008 * DR); o.cage.add(o.ties); o.tieRest = tp;
    /* hairline cracks in the pulled zone of the cut face: they open a little and stay fine, because the bars hold */
    o.hair = []; var pl = o.split.plane(0.004);
    [[1.45, 0.15, 2], [1.78, 0.2, 5], [2.06, 0.235, 8], [2.33, 0.24, 11], [2.62, 0.2, 14], [2.94, 0.15, 17]].forEach(function (c) {
      var m = L.force.crack({ plane: pl, from: [c[0], 0], angle: Math.PI / 2, length: c[1], width: 0.0026, branches: 0.08, wander: 0.5, seed: c[2] }); m.userData.x = B2.x0 + c[0]; o.B.add(m); o.hair.push(m);
    });
    o.ld = [L.force.arrow({ r: 0.014 }), L.force.arrow({ r: 0.014 })]; o.ld.forEach(function (a) { g.add(a); });
    o.bt = beats(['p2a', 'p2b'], [6.4, 10.5], 1.0);
    return o;
  }
  function apply2(t, o) {
    var tB = o.bt.at[1], T = o.bt.T, DN = V(0, -1, 0), y0 = o.y0, y1 = o.y1, inB = t >= tB - 0.02;
    o.A.visible = !inB; o.B.visible = inB;
    S.path([{ t: 0, p: [-1.6, 2.55, 6.0], q: [0, 0.7, 0] }, { t: tB + 3.4, p: [1.7, 2.4, 4.3], q: [-0.1, 0.75, 0.1], mv: 3.2 }], t, 2.4); /* from above: the top face and the kept half's thickness show (lead review 28 Nov) */
    if (!inB) {
      var ld = sm(t, 0.9, 2.6), tc = 3.4, cr = sm(t, tc, tc + 0.55), snapT = tc + 0.55, snap = sm(t, snapT, snapT + 0.55), sg = 0.012 * ld, whole = t < snapT; if (L.sfx) L.sfx.edge('p2-snap', !whole, 'break', 0.6);
      o.whole.visible = whole; o.hl.visible = o.hr.visible = !whole;
      if (whole && o._sgA !== sg) { o._sgA = sg; var p = o.whole.geometry.attributes.position, r = o.wRest; for (var i = 0; i < p.count; i++) p.setY(i, r[3 * i + 1] - sg * L.force.sag(r[3 * i], B2.sup)); p.needsUpdate = true; o.whole.geometry.computeVertexNormals(); }
      var th = 0.012 + 0.335 * snap * snap; o.hl.rotation.z = -th; o.hr.rotation.z = th; /* the broken ends come to rest on the floor */
      o.crA.grow(whole ? cr : 0); o.crA.position.y = -sg;
      o.rub.visible = snap > 0.7;
      L.force.show(o.mA, sm(t, 1.0, 2.4) * (1 - sm(t, snapT, snapT + 0.5)));
      var drop = whole ? sg : B2.sup * 0.68 * Math.tan(th), la = sm(t, 0.6, 1.4) * (1 - sm(t, snapT + 0.1, snapT + 0.6));
      o.ld.forEach(function (a, i) { var x = i ? 0.62 : -0.62, len = 0.55; a.fade(la); a.set(V(x, y1 + 0.05 + len - drop * 0.9, 0), DN, len); });
      S.note(ld > 0.4 && whole ? NOTE : '');
      return;
    }
    var u = t - tB, open = sm(u, 0.8, 3.4), load = sm(u, 4.0, 6.2), sgB = 0.022 * load, out = 1 - sm(t, T - 1.0, T - 0.3);
    if (o._open !== open) { o._open = open; o.split.open(open); }
    if (o._sg !== sgB) { o._sg = sgB;
      var fn = sgB > 0 ? function (x) { return [0, -sgB * L.force.sag(x, B2.sup), 0]; } : null; o.split.deform(fn);
      o.bars.forEach(function (b) { var p2 = b.geometry.attributes.position, r2 = b.userData.rest0; for (var j = 0; j < p2.count; j++) p2.setX(j, r2[3 * j] + sgB * L.force.sag(b.userData.x0 + r2[3 * j + 1], B2.sup)); p2.needsUpdate = true; });
      o.links.forEach(function (l) { l.position.y = (y0 + y1) / 2 - sgB * L.force.sag(l.userData.x, B2.sup); });
      var M = new R.Matrix4(), qq = new R.Quaternion(), s1 = V(1, 1, 1), pp = V(0, 0, 0), m0 = new R.Matrix4(), p0 = V(0, 0, 0);
      for (var k = 0; k < o.tieRest.length * 2; k++) { o.ties.getMatrixAt(k, m0); m0.decompose(p0, qq, s1); var rr = o.tieRest[k >> 1]; pp.set(rr.x, rr.y - sgB * L.force.sag(rr.x, B2.sup), rr.z); M.compose(pp, qq, s1); o.ties.setMatrixAt(k, M); }
      o.ties.instanceMatrix.needsUpdate = true; }
    o.hair.forEach(function (m, i) { m.grow(load > 0.3 ? sm(load, 0.3 + i * 0.03, 0.95) : 0); m.position.y = -sgB * L.force.sag(m.userData.x, B2.sup); });
    var la2 = sm(u, 3.6, 4.4) * out;
    o.ld.forEach(function (a, i) { var x = i ? 0.62 : -0.62, len = 0.55; a.fade(la2); a.set(V(x, y1 + 0.05 + len - sgB * L.force.sag(x, B2.sup), 0), DN, len); });
    L.force.show(o.split.mats, sm(u, 4.6, 6.4) * out); /* the bars hold at working load: no strain tone on them (P-08, only where steel yields) */
    S.note(load > 0.3 && t < T - 0.4 ? NOTE : '');
  }

  /* =====================================================================================================
     STEPS 3 and 4: a steel bar in a universal testing machine. 3: pulled until it breaks, the curve of figure 4 draws itself.
     4 (practice): set the pull, Test lets go: up to the elastic limit B the bar springs back, past it it stays stretched.
     ===================================================================================================== */
  var PT = { A: 'Proportional limit', B: 'Elastic limit', C: 'Yield point', D: 'Lower yield point', E: 'Ultimate strength', F: 'Fracture' };
  var RIG = { y0: 0.95, len: 0.56, K: 0.2 }; /* gauge from y0, its length; K: drawn stretch per unit of curve strain (shown larger) */
  function own(el, k) { el.dataset.k = k; el.style.display = 'none'; S.overlay.appendChild(el); return el; }
  function chart(k) {
    var w = 300, h = 196, m = { l: 30, r: 10, t: 10, b: 36 }, ns = 'http://www.w3.org/2000/svg';
    var X = function (e) { return m.l + e / 0.9 * (w - m.l - m.r); }, Y = function (s) { return h - m.b - s * (h - m.t - m.b); };
    var el = own(document.createElement('div'), k); el.className = 'pchart';
    var pts = '', N = 220, P = []; for (var i = 0; i <= N; i++) P.push(C.curve(i / N));
    var marks = C.CURVE.slice(1).map(function (c) { return '<g class="mk" data-n="' + c[0] + '" style="display:none"><circle cx="' + X(c[1]) + '" cy="' + Y(c[2]) + '" r="3.2"/><text x="' + (X(c[1]) + (c[0] === 'D' ? 4 : -5)) + '" y="' + (Y(c[2]) + (c[0] === 'D' ? 15 : -8)) + '" text-anchor="' + (c[0] === 'D' ? 'start' : 'end') + '">' + c[0] + '</text></g>'; }).join('');
    el.innerHTML = '<svg xmlns="' + ns + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="Stress and strain graph">' +
      '<path class="ax" d="M' + m.l + ' ' + (m.t - 4) + 'V' + (h - m.b) + 'H' + (w - m.r + 6) + '"/>' +
      '<text class="al" x="' + (w - m.r) + '" y="' + (h - m.b + 14) + '" text-anchor="end">Strain</text><text class="al" transform="translate(12 ' + (m.t + 30) + ') rotate(-90)" text-anchor="end">Stress</text><text class="al" x="' + (m.l - 5) + '" y="' + (h - m.b + 12) + '" text-anchor="end">O</text>' +
      '<path class="un" d=""/><path class="cv" d=""/>' + marks + '<circle class="dot" r="4.6" cx="' + X(0) + '" cy="' + Y(0) + '"/>' +
      '<text class="nt" x="' + (m.l + 2) + '" y="' + (h - 7) + '"></text></svg>';
    var cv = el.querySelector('.cv'), un = el.querySelector('.un'), dot = el.querySelector('.dot'), nt = el.querySelector('.nt'), last = {};
    return { el: el, set: function (o) {
      var n = Math.round(cl(o.max) * N); if (n !== last.n) { last.n = n; pts = ''; for (var i = 0; i <= n; i++) pts += (i ? 'L' : 'M') + X(P[i].e).toFixed(1) + ' ' + Y(P[i].s).toFixed(1); cv.setAttribute('d', pts); }
      dot.setAttribute('cx', X(o.e).toFixed(1)); dot.setAttribute('cy', Y(o.s).toFixed(1));
      un.setAttribute('d', o.line ? 'M' + X(o.line[0]) + ' ' + Y(o.line[1]) + 'L' + X(o.line[2]) + ' ' + Y(o.line[3]) : '');
      var show = o.show || ''; if (show !== last.show) { last.show = show; el.querySelectorAll('.mk').forEach(function (g) { g.style.display = show.indexOf(g.dataset.n) >= 0 ? '' : 'none'; }); }
      if (o.note !== last.note) { last.note = o.note; nt.textContent = o.note || ''; }
    } };
  }
  /* a wedge grip: dark body open to the front, two bright serrated wedges closing on the bar, a release lever */
  function grip(up) {
    var g = new R.Group(), dk = L.mat.dark(), s = up ? -1 : 1;
    g.add(box(0.2, 0.15, 0.05, dk, 0, 0, -0.055, 0.006)); g.add(box(0.06, 0.15, 0.11, dk, -0.07, 0, 0.0, 0.006)); g.add(box(0.06, 0.15, 0.11, dk, 0.07, 0, 0.0, 0.006));
    [-1, 1].forEach(function (sx) { var wdg = box(0.026, 0.1, 0.07, L.mat.bright({ rough: 0.5 }), sx * 0.029, s * 0.012, 0.015, 0.002); wdg.rotation.z = sx * s * 0.1; g.add(wdg); });
    var neck = cyl(0.045, 0.07, dk, 'y', 24); neck.position.y = -s * 0.108; g.add(neck);
    var lv = cyl(0.008, 0.13, L.mat.bright({ rough: 0.4 }), 'x', 10); lv.position.set(0.16, 0, -0.02); g.add(lv); var kn = L.mesh(new R.SphereGeometry(0.017, 14, 10), L.mat.plain(0x15171a, 0.5)); kn.position.set(0.225, 0, -0.02); g.add(kn);
    return g;
  }
  function dialTex() {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'); x.fillStyle = '#f1eee4'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
    x.strokeStyle = '#1b1d20'; x.translate(128, 128);
    for (var i = 0; i <= 50; i++) { var a = (-225 + i * 5.4) * Math.PI / 180, r0 = i % 5 ? 100 : 90; x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); x.stroke(); }
    x.fillStyle = '#1b1d20'; x.font = '600 20px Arial'; x.textAlign = 'center'; x.fillText('kN', 0, 62);
    var t = new R.CanvasTexture(c); t.colorSpace = R.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function buildRig(g, k) {
    var o = {}, pm = frameMat(), dk = L.mat.dark(), br = L.mat.bright(), y0 = RIG.y0, y1 = y0 + RIG.len;
    /* frame: base, table, two bright columns, two screws behind them, fixed top crosshead, moving crosshead */
    g.add(box(0.94, 0.62, 0.6, pm, 0, 0.31, 0, 0.02)); g.add(box(1.0, 0.05, 0.66, dk, 0, 0.645, 0, 0.008));
    [-0.4, 0.4].forEach(function (x) { [-0.24, 0.24].forEach(function (z) { g.add(box(0.12, 0.03, 0.12, dk, x, 0.015, z, 0.004)); }); });
    [-0.33, 0.33].forEach(function (x) {
      var c1 = cyl(0.034, 1.66, br, 'y', 28); c1.position.set(x, 0.67 + 0.83, 0.06); g.add(c1);
      var sc = cyl(0.024, 1.66, L.mat.plain(0x2a2c30, 0.45, 0.8), 'y', 16); sc.position.set(x, 0.67 + 0.83, -0.12); g.add(sc);
      var cl1 = cyl(0.05, 0.05, dk, 'y', 24); cl1.position.set(x, 0.695, 0.06); g.add(cl1);
    });
    g.add(box(0.9, 0.17, 0.4, pm, 0, 2.4, -0.02, 0.016));
    o.head = new R.Group(); o.head.add(box(0.86, 0.15, 0.36, pm, 0, 0.26, -0.02, 0.014));
    [-0.33, 0.33].forEach(function (x) { var bs = cyl(0.052, 0.19, dk, 'y', 24); bs.position.set(x, 0.26, 0.06); o.head.add(bs); });
    var lc = cyl(0.06, 0.07, br, 'y', 28); lc.position.y = 0.15; o.head.add(lc);                /* load cell */
    o.gU = grip(true); o.gU.position.y = 0.0; o.head.add(o.gU); g.add(o.head);
    o.gL = grip(false); o.gL.position.set(0, y0 - 0.075, 0); g.add(o.gL); var ped = cyl(0.07, y0 - 0.15 - 0.67 - 0.035, dk, 'y', 28); ped.position.set(0, (y0 - 0.185 + 0.67) / 2, 0); g.add(ped);
    /* the console: cabinet, a dial that shows the pull, a hand wheel */
    var cx = 0.98; g.add(box(0.42, 1.22, 0.42, pm, cx, 0.61, 0, 0.02)); g.add(box(0.46, 0.04, 0.46, dk, cx, 1.24, 0, 0.008));
    var dialB = cyl(0.165, 0.07, dk, 'z', 40); dialB.position.set(cx, 1.5, 0.05); g.add(dialB); var post = cyl(0.03, 0.14, dk, 'y', 16); post.position.set(cx, 1.3, 0.05); g.add(post);
    var face = L.mesh(new R.CircleGeometry(0.15, 48), new R.MeshStandardMaterial({ map: dialTex(), roughness: 0.6 }), true); face.position.set(cx, 1.5, 0.0865); g.add(face);
    var rim = L.mesh(new R.TorusGeometry(0.157, 0.011, 10, 48), br, true); rim.position.set(cx, 1.5, 0.088); g.add(rim);
    o.needle = L.mesh(new R.BoxGeometry(0.008, 0.125, 0.003).translate(0, 0.05, 0), L.mat.plain(0xa52222, 0.5), true); o.needle.position.set(cx, 1.5, 0.09); g.add(o.needle);
    var hub = cyl(0.014, 0.008, dk, 'z', 16); hub.position.set(cx, 1.5, 0.094); g.add(hub);
    var wh = L.mesh(new R.TorusGeometry(0.1, 0.012, 10, 36), dk); wh.position.set(cx, 0.88, 0.235); g.add(wh); var ws = cyl(0.014, 0.2, br, 'x', 10); ws.position.set(cx, 0.88, 0.235); g.add(ws); var ws2 = cyl(0.014, 0.2, br, 'y', 10); ws2.position.set(cx, 0.88, 0.235); g.add(ws2);
    var hz = new R.CatmullRomCurve3([V(cx - 0.21, 0.3, -0.1), V(cx - 0.3, 0.12, -0.16), V(0.6, 0.1, -0.2), V(0.47, 0.2, -0.12)]); g.add(L.mesh(new R.TubeGeometry(hz, 20, 0.014, 8, false), L.mat.plain(0x17181a, 0.75)));
    /* the bar: two halves that meet in the gauge length, so it can neck and part */
    o.mBar = L.mat.rust({ key: 'p3bar' + k, seed: k }); var ym = y0 + RIG.len * 0.55; o.ym = ym; /* a 32 mm bar at its true size */
    o.b1 = L.geo.rebar(V(0, y0 - 0.15, 0.015), V(0, ym, 0.015), 32, { material: o.mBar }); o.b2 = L.geo.rebar(V(0, ym, 0.015), V(0, y1 + 0.15, 0.015), 32, { material: o.mBar });
    [o.b1, o.b2].forEach(function (b, i) { b.geometry = b.geometry.clone(); b.userData.r0 = Float32Array.from(b.geometry.attributes.position.array); b.userData.yb = i ? ym : y0 - 0.15; g.add(b);
      L.force.field(b, function (x, yy) { var Y = b.userData.yb + yy; return Y < y0 || Y > y1 ? 0 : 0.5 + 0.5 * Math.exp(-Math.pow((Y - ym) / 0.06, 2)); }); });
    o.first = new R.LineSegments(new R.BufferGeometry().setFromPoints([V(-0.2, y1, 0.14), V(0.2, y1, 0.14)]), new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.018, gapSize: 0.014, transparent: true, opacity: 0.75 })); o.first.computeLineDistances(); g.add(o.first);
    o.dim = L.view.dim(S, { text: '<i>dl</i>', parent: g });
    o.chart = chart(k);
    /* strain e (curve units), neck 0..1, broken 0..1 */
    o.pose = function (e, neck, brk) {
      var d = RIG.K * RIG.len * e, gap = 0.05 * brk, n = 0.42 * neck;
      [o.b1, o.b2].forEach(function (b, i) {
        var p = b.geometry.attributes.position, r = b.userData.r0, yb = b.userData.yb;
        for (var j = 0; j < p.count; j++) { var Y = yb + r[3 * j + 1], u = cl((Y - y0) / RIG.len), q = 1 - n * Math.exp(-Math.pow((Y - ym) / 0.032, 2)) - 0.04 * e * (u > 0 && u < 1 ? 1 : 0);
          p.setXYZ(j, r[3 * j] * q, r[3 * j + 1] + d * u + (i ? gap : 0), r[3 * j + 2] * q); }
        p.needsUpdate = true; b.geometry.computeVertexNormals();
      });
      o.head.position.y = y1 + 0.075 + d + gap; o.d = d + gap;
      o.first.visible = o.d > 0.006; o.dim.set(V(0.2, y1, 0.14), V(0.2, y1 + o.d, 0.14), V(0.07, 0, 0)).show(o.d > 0.006 ? 1 : 0);
      /* the steel shows its strain only where it yields (P-08): from the yield point C on, strongest at the neck */
      var eY = C.curve(C.uOf('C')).e, eE = C.curve(C.uOf('E')).e; L.force.show(o.mBar, cl((e - eY) / (eE - eY) * 1.2) * (1 - brk));
    };
    return o;
  }
  var CAM3 = [{ t: 0, p: [-0.62, 1.48, 3.15], q: [-0.16, 1.27, 0] }];
  function build3(g) { var o = buildRig(g, 2); o.bt = beats(['p3a', 'p3b'], [6.4, 9.0], 1.4); return o; }
  function apply3(t, o) {
    var uB = C.uOf('B'), uC = C.uOf('C'), uE = C.uOf('E'), tB = o.bt.at[1], tN = tB + 5.2, tF = tN + 1.7;
    S.path(CAM3, t);
    var keys = [[0.9, 0], [2.7, uB * 0.85], [4.3, 0], [tB - 1.4, 0], [tB + 0.2, uB], [tB + 1.6, uC + 0.03], [tN, uE], [tF, 1]], u = 0, i;
    for (i = 0; i + 1 < keys.length; i++) if (t >= keys[i][0]) u = lerp(keys[i][1], keys[i + 1][1], i >= 6 ? cl((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])) : sm(t, keys[i][0], keys[i + 1][0]));
    if (t >= tF) u = 1;
    var first = t < 4.3, max = first ? Math.max(u, t > 2.7 ? uB * 0.85 : 0) : Math.max(u, uB * 0.85), p = C.curve(u), brk = sm(t, tF, tF + 0.22), neck = sm(u, uE, 1);
    o.pose(p.e, neck, brk); o.chart.el.style.opacity = sm(t, 0.5, 1.3); /* the graph comes in with the pull */
    var show = ''; 'ABCDEF'.split('').forEach(function (n) { if (max >= C.uOf(n) - 1e-6 && t > 4.3) show += n; });
    var lastN = show.slice(-1);
    o.needle.rotation.z = 2.2 - 4.4 * p.s * (1 - brk);
    o.chart.set({ max: max, e: p.e, s: brk > 0 ? p.s * (1 - brk) : p.s, show: show, note: brk > 0.5 ? 'F  ' + PT.F : lastN ? lastN + '  ' + PT[lastN] : '' });
    S.note(o.d > 0.01 && t < o.bt.T - 0.3 ? NOTE : '');
  }
  /* --- step 4 --- */
  var P4 = { u: 0.04, rel: -1, res: null };
  function build4(g) { var o = buildRig(g, 3); o.tg = L.view.target(0.24, 0.19, 0.16); o.head.add(o.tg); o.tg.position.set(0, 0, -0.005); return o; }
  function refresh4(o) {
    var uMax = C.uOf('E'), u = P4.u * uMax, p = C.curve(u), r = P4.res, a = P4.rel < 0 ? 0 : sm(P4.rel, 0, 1.3), slope = C.CURVE[1][2] / C.CURVE[1][1];
    var e = p.e, s = p.s, line = null;
    if (P4.rel >= 0 && r) { var e1 = r.set; e = lerp(p.e, e1, a); s = Math.max(0, r.set ? (e - e1) * slope : lerp(p.s, 0, a)); if (r.set) line = [p.e, p.s, e, s]; }
    o.pose(e, 0, 0); o.needle.rotation.z = 2.2 - 4.4 * s;
    o.chart.set({ max: u, e: e, s: s, line: line, show: r && r.pass && a >= 1 ? 'B' : '', note: r && a >= 1 ? (r.pass ? 'B  ' + PT.B : '') : '' });
    o.tg.visible = P4.rel < 0; S.path(CAM3, 0); S.note(o.d > 0.01 ? NOTE : ''); S.moved();
  }
  function test4() { if (P4.rel >= 0 && P4.rel < 1.3) return; P4.res = C.release(P4.u * C.uOf('E')); P4.rel = 0; ctx.busy(true); ctx.result(null); }
  function tick4(dt, o) {
    if (P4.rel < 0 || P4.rel >= 1.3) return false;
    P4.rel = Math.min(1.3, P4.rel + dt); refresh4(o);
    if (P4.rel >= 1.3) { var r = P4.res; ctx.busy(false);
      if (r.pass) { ctx.result(true, 'It springs back fully. This is the elastic limit.'); ctx.done(3); }
      else if (r.low) ctx.result(false, 'It springs back. It can take more pull.');
      else ctx.result(false, 'It stays stretched. That is past the elastic limit.'); }
    return true;
  }
  function controls4(el) {
    el.innerHTML = '<label class="pc-row"><span>Pull</span><input id="p4s" type="range" min="0" max="1000" step="5" value="' + Math.round(P4.u * 1000) + '" aria-label="Pull"></label>';
    el.querySelector('#p4s').addEventListener('input', function () { P4.u = +this.value / 1000; P4.rel = -1; P4.res = null; ctx.result(null); ctx.busy(false); if (G[3]) refresh4(G[3].o); });
  }

  /* =====================================================================================================
     STEPS 5 and 6: one cubic metre of four materials, each on a platform scale (the manual's densities). 6: lightest to heaviest.
     Each cube has a label above it (owner 29 Nov: well labelled): its name, and its density in kg per cubic metre once its
     scale has read it (calc.js C.cubeLabel). Step 5 stands them lightest to heaviest from left to right.
     ===================================================================================================== */
  function lcd() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 96; var x = c.getContext('2d'), t = new R.CanvasTexture(c); t.colorSpace = R.SRGBColorSpace; t.anisotropy = 8;
    t.userData.set = function (s) { if (t.userData.s === s) return; t.userData.s = s; x.fillStyle = '#10140f'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#b9d7a8'; x.font = '700 58px "Segoe UI",Arial,sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(s, 244, 51); t.needsUpdate = true; };
    t.userData.set(''); return t;
  }
  function buildCubes(g, order, k) {
    var o = { cubes: {}, x: {}, lcd: {}, hit: [], lab: {} }, dk = L.mat.dark(), pm = frameMat();
    order.forEach(function (id, i) {
      var x = -2.25 + i * 1.5, grp = new R.Group(), c;
      g.add(box(1.24, 0.09, 1.24, pm, x, 0.07, 0, 0.012)); g.add(box(1.2, 0.02, 1.2, dk, x, 0.125, 0, 0.004));
      [-0.5, 0.5].forEach(function (dx) { [-0.5, 0.5].forEach(function (dz) { var f = cyl(0.05, 0.03, dk, 'y', 16); f.position.set(x + dx, 0.015, dz); g.add(f); }); });
      /* the scale's own display, on a short post at its front corner */
      var post = cyl(0.022, 0.4, L.mat.bright({ rough: 0.4 }), 'y', 14); post.position.set(x + 0.52, 0.29, 0.78); g.add(post); g.add(box(0.2, 0.02, 0.2, dk, x + 0.52, 0.1, 0.78, 0.004));
      var head = box(0.5, 0.26, 0.07, L.mat.plain(0x25282c, 0.55), x + 0.52, 0.56, 0.78, 0.012); head.rotation.x = -0.5; g.add(head);
      o.lcd[id] = lcd(); var scr = L.mesh(new R.PlaneGeometry(0.42, 0.158), new R.MeshBasicMaterial({ map: o.lcd[id], toneMapped: false }), true); scr.position.set(0, 0.005, 0.0365); head.add(scr);
      if (id === 'timber') { var wm = [L.mat.wood({ key: 'pk1', seed: 1, scale: 0.6 }), L.mat.wood({ key: 'pk2', seed: 5, scale: 0.6, tint: 0xcdb892 })];
        for (var r = 0; r < 8; r++) for (var q = 0; q < 5; q++) { var pk = box(0.996, 0.098, 0.196, wm[(r + q) % 2], (((r * 7 + q * 3) % 5) - 2) * 0.004, 0.05 + r * 0.125, -0.4 + q * 0.2, 0.004); grp.add(pk); }
        for (var r2 = 0; r2 < 7; r2++) [-0.36, 0.36].forEach(function (sx) { grp.add(box(0.045, 0.024, 0.99, wm[1], sx, 0.112 + r2 * 0.125, 0, 0.002)); }); }
      else if (id === 'steel') { var sp = L.mat.mill({ key: 'plate', seed: 9 });
        for (var pz = 0; pz < 10; pz++) { var plt = box(1 - (pz % 3) * 0.012, 0.092, 1 - ((pz + 1) % 3) * 0.012, sp, ((pz * 5) % 3 - 1) * 0.012, 0.05 + pz * 0.1, ((pz * 7) % 3 - 1) * 0.01, 0.004); grp.add(plt); } }
      else { o['m_' + id] = L.mat.concrete({ key: 'cube-' + id + k, seed: id === 'plain' ? 3 : 8 }); c = L.mesh(L.geo.block(-0.5, 0.5, 0, 1, -0.5, 0.5, { seed: id === 'plain' ? 41 : 44, cell: 0.08 }), o['m_' + id]); grp.add(c); o['c_' + id] = c;
        if (id === 'reinforced') { /* the cage inside, with starter bars standing out of the top */
          var cg = new R.Group(), bm = L.mat.rust({ key: 'cubebar' }); [-0.36, 0.36].forEach(function (bx) { [-0.36, 0, 0.36].forEach(function (bz) { cg.add(L.geo.rebar(V(bx, 0.05, bz), V(bx, 1.16, bz), 25, { material: bm })); }); });
          [-0.36, 0.36].forEach(function (bz) { cg.add(L.geo.rebar(V(0, 0.05, bz), V(0, 1.16, bz), 25, { material: bm })); });
          for (var ly = 0.12; ly < 1; ly += 0.19) { var lk = L.geo.stirrup(0.77, 0.77, 10, { material: bm }); lk.rotation.x = Math.PI / 2; lk.position.y = ly; cg.add(lk); }
          grp.add(cg); o.cage = cg; } }
      grp.position.set(x, 0.135, 0); grp.userData.id = id; grp.traverse(function (m) { m.userData.id = id; }); g.add(grp); o.cubes[id] = grp; o.x[id] = x; o.hit.push(grp);
      o.lab[id] = S.label('', 'pcube').at(x, 1.56, 0); o.lab[id].g = g; /* above the cube and the reinforced cube's starter bars */
    });
    return o;
  }
  /* a cube's label: a = opacity; full: its name and density, else the name only */
  function cubeLab(o, id, a, full) {
    var c = C.cubeLabel(id);
    o.lab[id].text('<b>' + c.name + '</b>' + (full ? '<small>' + c.value + '</small>' : '')).show(a);
  }
  var CAM5 = [{ t: 0, p: [-0.9, 1.65, 8.7], q: [-0.2, 0.55, 0] }, { t: 12, p: [0.5, 1.6, 8.6], q: [-0.2, 0.55, 0], mv: 11 }], CAM6 = { p: [0.6, 1.65, 7.6], q: [-0.05, 0.6, 0] };
  function build5(g) {
    var o = buildCubes(g, ['timber', 'plain', 'reinforced', 'steel'], 4);
    W.person('man_casual').then(function (p) { if (!S) return; p.position.set(-3.25, 0, 0.1); p.rotation.y = 0.9; g.add(p); S.moved(); }).catch(function () {});
    o.bt = beats(['p5a', 'p5b'], [5.6, 7.4], 1.2); return o;
  }
  function apply5(t, o) {
    S.path(CAM5, t);
    C.CUBES.forEach(function (m, i) { var id = m[0], t0 = 0.9 + i * 1.05, cnt = sm(t, t0, t0 + 0.9), kg = Math.round(C.DENSITY[id] * cnt / 10) * 10; o.lcd[id].userData.set(cnt <= 0 ? '' : (cnt >= 1 ? C.DENSITY[id] : kg) + ' kg');
      cubeLab(o, id, sm(t, t0 + 0.7, t0 + 1.1), true); }); /* each label comes in as its scale finishes reading */
    var tX = o.bt.at[1] + 0.4, xr = sm(t, tX, tX + 1.2) * (1 - sm(t, tX + 3.6, tX + 4.8));
    if (o._xr !== xr) { o._xr = xr; L.view.xray(o.c_reinforced, xr * 0.9); }
  }
  /* --- step 6 --- */
  var P6 = { next: 0, order: ['reinforced', 'timber', 'steel', 'plain'], right: ['timber', 'plain', 'reinforced', 'steel'], bad: null };
  function build6(g) { var o = buildCubes(g, P6.order, 5); S.onTap(function (hit) { if (St.k === 5 && hit && hit.userData.id) pick6(hit.userData.id); }, function () { return St.k === 5 ? o.hit : []; }); return o; }
  function refresh6(o) {
    S.look(CAM6.p, CAM6.q);
    P6.order.forEach(function (id) { var done = P6.right.indexOf(id) < P6.next; o.lcd[id].userData.set(done ? C.DENSITY[id] + ' kg' : '- - - -'); cubeLab(o, id, 1, done); });
    var el = ctx.controls(); if (el) el.querySelectorAll('button[data-id]').forEach(function (b) { var done = P6.right.indexOf(b.dataset.id) < P6.next; b.disabled = done; b.classList.toggle('ok', done); });
    S.moved();
  }
  function pick6(id) {
    if (P6.next >= 4 || P6.right.indexOf(id) < P6.next) return;
    if (id === P6.right[P6.next]) { P6.next++; if (P6.next >= 4) { ctx.result(true, 'Right. Timber, plain concrete, reinforced concrete, steel.'); ctx.done(5); } else ctx.result(null); }
    else ctx.result(false, P6.next === 0 ? 'Not the lightest. Try another.' : 'Something lighter is still left.');
    if (G[5]) refresh6(G[5].o);
  }
  function controls6(el) {
    el.innerHTML = '<div class="pc-chips">' + C.CUBES.map(function (m) { return '<button type="button" data-id="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>';
    el.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { pick6(b.dataset.id); }); });
  }

  /* =====================================================================================================
     STEPS 7 and 8: the Task 4 beam (250 x 400, 5 m, 20 kN at mid span). 7: lying flat it sags, on edge it is far stiffer
     (centre of gravity G where the diagonals meet, Ixx = b d3 / 12). 8 (practice): width and depth until Ixx is enough.
     The sag is shown larger and only relative (it scales with 1 / Ixx); no deflection value is shown.
     ===================================================================================================== */
  var BM = { L: 5, sup: 2.3, y0: 0.6, sagFlat: 0.03 }; /* a concrete beam sags a little, not like rubber (owner 29 Nov); fine cracks show it is working */
  function fmtI(v) { return Math.round(v / 1e6) + ' × 10<sup>6</sup> mm<sup>4</sup>'; }
  /* one beam of the Task 4 size on two piers, its axis along x at z = zo; the section is read at its near (left) end */
  function buildBeam(g, k, zo) {
    var o = {}, pier = L.mat.concrete({ key: 'pier', face: 'smooth', tone: 0.95 }); zo = zo || 0;
    [-1, 1].forEach(function (sx) { g.add(L.mesh(L.geo.block(sx * BM.sup - 0.22, sx * BM.sup + 0.22, 0, BM.y0, zo - 0.3, zo + 0.3, { seed: 50 + sx + k, cell: 0.08 }), pier)); });
    o.mat = L.mat.concrete({ key: 'p7bm' + k, seed: 6 + k }); o.turn = new R.Group(); g.add(o.turn); o.beam = null;
    o.diag = new R.LineSegments(new R.BufferGeometry(), new R.LineBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0, depthTest: false })); o.diag.geometry.setAttribute('position', new R.Float32BufferAttribute(new Float32Array(12), 3)); o.diag.frustumCulled = false; o.diag.renderOrder = 8; g.add(o.diag);
    o.dB = L.view.dim(S, { parent: g }); o.dD = L.view.dim(S, { parent: g });
    o.lG = S.label('G', 'dim'); o.lG.g = g;
    o.ld = L.force.arrow({ r: 0.016 }); g.add(o.ld);
    /* make(b, d): the beam's block at this section (mm), lying along x, centred on its own axis */
    o.make = function (b, d) {
      if (o.bd === b + 'x' + d) return; o.bd = b + 'x' + d; if (o.beam) { o.turn.remove(o.beam); o.beam.geometry.dispose(); }
      var bw = b / 1000, dp = d / 1000; o.beam = L.mesh(L.geo.block(-BM.L / 2, BM.L / 2, -dp / 2, dp / 2, -bw / 2, bw / 2, { seed: 61 + k, cell: 0.06 }), o.mat); o.turn.add(o.beam);
      o.rest = Float32Array.from(o.beam.geometry.attributes.position.array); o.sk = null;
      L.force.field(o.beam, function (x, y) { return -(y / (dp / 2)) * (0.25 + 0.75 * L.force.sag(x, BM.sup)); });
    };
    /* pose: section b wide, d deep (mm), sag s at mid span (m), dims 0..1, G 0..1 */
    o.pose = function (b, d, s, dims, gA) {
      o.make(b, d); var hw = b / 2000, hh = d / 2000, yc = BM.y0 + hh; o.turn.position.set(0, yc, zo);
      var sk = s.toFixed(4);
      if (o.sk !== sk) { o.sk = sk; var p = o.beam.geometry.attributes.position, r = o.rest; for (var i = 0; i < p.count; i++) p.setY(i, r[3 * i + 1] - s * L.force.sag(r[3 * i], BM.sup)); p.needsUpdate = true; o.beam.geometry.computeVertexNormals(); }
      var xe = -BM.L / 2 - 0.004, y0 = yc - hh, y1 = yc + hh, sp = o.diag.geometry.attributes.position;
      [[-hw, y0, hw, y1], [-hw, y1, hw, y0]].forEach(function (q, i) { sp.setXYZ(2 * i, xe, q[1], zo + q[0]); sp.setXYZ(2 * i + 1, xe, q[3], zo + q[2]); }); sp.needsUpdate = true;
      o.diag.material.opacity = 0.7 * (gA || 0); o.diag.visible = gA > 0.02; o.lG.at(xe, yc + 0.045, zo + 0.03).show(gA || 0);
      o.dB.set(V(xe, y1, zo - hw), V(xe, y1, zo + hw), V(0, 0.1, 0)).show(dims || 0).text('<i>b</i> = ' + b + ' mm');
      o.dD.set(V(xe, y0, zo + hw), V(xe, y1, zo + hw), V(0, 0, 0.12)).show(dims || 0).text('<i>d</i> = ' + d + ' mm');
      o.mid = yc + hh - s; o.yc = yc; o.hh = hh; o.s = s; (o.cr || []).forEach(function (c) { c.position.y = -s * L.force.sag(c.userData.x || 0, BM.sup); });
    };
    /* hairline cracks up from the soffit near mid span, on the side toward the camera; they grow with the sag (rebuilt per section) */
    o.cracks = function (b, d, k) {
      if (o.ck !== b + 'x' + d) { o.ck = b + 'x' + d; (o.cr || []).forEach(function (c) { o.turn.remove(c); c.geometry.dispose(); }); o.cr = [];
        var hw = b / 2000, hh = d / 2000, pl = { o: V(0, -hh, hw + 0.0015), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) };
        [-0.55, -0.28, 0, 0.3, 0.58].forEach(function (x, i) { var c = L.force.crack({ plane: pl, from: [x + (i % 2 ? 0.03 : -0.02), 0.002], angle: Math.PI / 2 - x * 0.25, length: d / 1000 * (i === 2 ? 0.55 : 0.4 - 0.12 * Math.abs(x)), width: i === 2 ? 0.0028 : 0.002, branches: 0.3, wander: 0.7, seed: 70 + i + k });
          c.userData.t0 = Math.abs(x) * 0.6; c.userData.x = x; c.position.y = -(o.s || 0) * L.force.sag(x, BM.sup); o.turn.add(c); o.cr.push(c); }); }
      o.cr.forEach(function (c) { c.grow(Math.max(0, Math.min(1, (k - c.userData.t0) / 0.6))); });
    };
    o.load = function (f, a) { o.ld.fade(a == null ? f : a); o.ld.set(V(0, o.mid + 0.04 + 0.6, zo), V(0, -1, 0), 0.6); L.force.show(o.mat, f); };
    return o;
  }
  var CAM7 = [{ t: 0, p: [-5.5, 1.65, 3.3], q: [-1.25, 0.72, 0.1] }], CAM8 = [{ t: 0, p: [-5.2, 1.55, 3.9], q: [-1.0, 0.74, 0] }];
  /* two beams cast alike: the near one lies flat (400 wide, 250 deep), the far one stands on edge (250 wide, 400 deep) */
  function build7(g) { var o = { A: buildBeam(g, 6, 0.85), B: buildBeam(g, 16, -0.85) }; o.bt = beats(['p7a', 'p7b'], [6.0, 7.0], 1.2); return o; }
  function apply7(t, o) {
    var tB = o.bt.at[1], T = o.bt.T, sE = BM.sagFlat * C.iyy(250, 400) / C.ixx(250, 400), out = 1 - sm(t, T - 1.1, T - 0.4);
    S.path(CAM7, t);
    var f1 = sm(t, 1.6, 3.2) * out, f2 = sm(t, tB + 0.8, tB + 2.4) * out, dm = sm(t, 0.5, 1.2) * out, gA = sm(t, tB + 3.2, tB + 3.9) * out;
    o.A.pose(400, 250, BM.sagFlat * f1, dm, gA); o.A.load(f1, Math.min(1, f1 * 3)); o.A.cracks(400, 250, sm(f1, 0.35, 1) * 1.3);
    o.B.pose(250, 400, sE * f2, dm, gA); o.B.load(f2, Math.min(1, f2 * 3));
    S.note(f1 > 0.2 ? NOTE : '');
  }
  /* --- step 8 --- */
  var P8 = { b: 400, d: 250, run: -1, ok: null };
  function build8(g) { var o = buildBeam(g, 7, 0); o.tg = L.view.target(0.03, 1, 1); g.add(o.tg); return o; }
  function refresh8(o) {
    var I = C.ixx(P8.b, P8.d), s = Math.min(0.06, BM.sagFlat * C.iyy(250, 400) / I), f = P8.run < 0 ? 0 : sm(P8.run, 0, 1.4);
    S.path(CAM8, 0); o.pose(P8.b, P8.d, s * f, 1, 0); o.cracks(P8.b, P8.d, f * Math.min(1.3, s / 0.03 * 1.1)); o.load(f, f > 0 ? Math.min(1, f * 3) : 0);
    o.tg.visible = P8.run < 0; o.tg.scale.set(1, P8.d / 1000 + 0.02, P8.b / 1000 + 0.02); o.tg.position.set(-BM.L / 2 - 0.012, o.yc, 0);
    var out = document.getElementById('p8I'); if (out) { out.innerHTML = 'I<sub>xx</sub> = ' + fmtI(I) + '<small> needs ' + Math.round(C.NEED_IXX / 1e6) + '</small>'; out.className = P8.ok == null || f < 1 ? '' : P8.ok ? 'ok' : 'bad'; }
    var cap = document.getElementById('p8cap'); if (cap) cap.innerHTML = cap8();
    S.note(s * f > 0.02 ? NOTE : ''); S.moved();
  }
  function cap8() {
    var I = C.ixx(P8.b, P8.d), pct = Math.min(100, I / (C.NEED_IXX * 1.6) * 100), need100 = 100 / 1.6;
    return '<div class="pc-bar"><i style="width:' + pct.toFixed(1) + '%;background:' + (I >= C.NEED_IXX - 1 ? '#2f9e44' : '#e03131') + '"></i><b style="left:' + need100 + '%"></b></div>' +
      '<p>I<sub>xx</sub> = ' + fmtI(I) + '</p><p class="note">Needed: ' + fmtI(C.NEED_IXX) + ' (the 250 by 400 section)</p>' +
      '<p>Area = ' + (P8.b * P8.d / 1e6).toFixed(3) + ' m²</p><p>Z<sub>xx</sub> = ' + Math.round(C.zxx(P8.b, P8.d) / 1e3) + ' × 10<sup>3</sup> mm³</p><p>k<sub>xx</sub> = ' + C.k(I, P8.b * P8.d).toFixed(1) + ' mm</p>';
  }
  function controls8(el) {
    function row(id, name, sym) { return '<div class="pc-row"><span>' + name + ' <i>' + sym + '</i></span><span class="pc-step"><button type="button" data-k="' + id + '" data-s="-50" aria-label="' + name + ' down">−</button><output id="p8' + id + '">' + P8[id] + ' mm</output><button type="button" data-k="' + id + '" data-s="50" aria-label="' + name + ' up">+</button></span></div>'; }
    el.innerHTML = row('b', 'Width', 'b') + row('d', 'Depth', 'd') + '<output id="p8I" aria-live="polite"></output>';
    var lim = { b: [150, 400], d: [200, 500] };
    el.querySelectorAll('button').forEach(function (bt) { bt.addEventListener('click', function () {
      var k = bt.dataset.k, v = Math.max(lim[k][0], Math.min(lim[k][1], P8[k] + (+bt.dataset.s))); P8[k] = v; P8.run = -1; P8.ok = null; ctx.result(null); ctx.busy(false);
      el.querySelector('#p8' + k).textContent = v + ' mm'; if (G[7]) refresh8(G[7].o); }); });
  }
  function test8() { if (P8.run >= 0 && P8.run < 1.4) return; P8.run = 0; P8.ok = C.ixx(P8.b, P8.d) >= C.NEED_IXX - 1; ctx.busy(true); ctx.result(null); }
  function tick8(dt, o) {
    if (P8.run < 0 || P8.run >= 1.4) return false;
    P8.run = Math.min(1.4, P8.run + dt); refresh8(o);
    if (P8.run >= 1.4) { ctx.busy(false);
      if (P8.ok) { ctx.result(true, 'Stiff enough.'); ctx.done(7); }
      else ctx.result(false, 'It sags too much. Depth counts most.'); }
    return true;
  }
  function reset4() { P4.u = 0.04; P4.rel = -1; P4.res = null; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); if (G[3]) refresh4(G[3].o); }
  function reset6() { P6.next = 0; ctx.result(null); controls6(ctx.controls()); if (G[5]) refresh6(G[5].o); }
  function reset8() { P8.b = 400; P8.d = 250; P8.run = -1; P8.ok = null; ctx.result(null); ctx.busy(false); controls8(ctx.controls()); if (G[7]) refresh8(G[7].o); }

  var FX = {
    mech: '<p class="fx">σ = F / A</p><p class="note">Stress: force over area, in N/mm²</p><p class="fx">ε = ΔL / L<sub>0</sub></p><p class="note">Strain: change in length over the original length</p><p class="fx">E = σ / ε</p><p class="note">Hooke\'s law, up to the proportional limit</p>',
    phys: '<p class="fx">ρ = m / V</p><p class="note">Density: mass over volume, in kg/m³</p><p class="fx">γ = W / V</p><p class="note">Unit weight: weight over volume, in kN/m³</p>',
    geo: '<p class="fx">I<sub>xx</sub> = b d³ / 12</p><p class="fx">I<sub>yy</sub> = d b³ / 12</p><p class="fx">I<sub>zz</sub> = I<sub>xx</sub> + I<sub>yy</sub></p><p class="fx">Z = I / y</p><p class="fx">k = √(I / A)</p><p class="note">The centre of gravity G of a rectangle is where its diagonals meet.</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.pchart{position:absolute;left:14px;top:12px;background:rgba(18,53,91,.88);border-radius:6px;padding:6px 6px 0}.pchart .ax{fill:none;stroke:#dfe6ee;stroke-width:1.4}.pchart .al{fill:#c3d0de;font:11.5px Inter,"Segoe UI",Arial,sans-serif}' +
    '.pchart .cv{fill:none;stroke:#fff;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}.pchart .un{stroke:#cfe0f2;stroke-width:1.6;stroke-dasharray:5 4}.pchart .dot{fill:#2f9e44;stroke:#fff;stroke-width:1.5}' +
    '.pchart .mk circle{fill:#fff}.pchart .mk text{fill:#fff;font:700 12.5px Inter,"Segoe UI",Arial,sans-serif}.pchart .nt{fill:#fff;font:600 12.5px Inter,"Segoe UI",Arial,sans-serif}' +
    '.pc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}.pc-row i{font-family:Georgia,serif}' +
    '.pc-row input[type=range]{width:210px;accent-color:#2f9e44}' +
    '.pc-step{display:flex;align-items:center;gap:6px}.pc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1}.pc-step button:hover{background:rgba(255,255,255,.12)}.pc-step output{min-width:70px;text-align:center;font-variant-numeric:tabular-nums}' +
    '#p8I small{opacity:.75;margin-left:6px}#p8I{display:block;border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}#p8I.ok{color:#8fe3a2}#p8I.bad{color:#ffa8a8}' +
    '.pc-chips{display:grid;grid-template-columns:1fr 1fr;gap:6px;border-top:1px solid rgba(255,255,255,.14);padding-top:8px}.pc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:6px 4px;font-size:12.5px;color:#fff}.pc-chips button:hover{background:rgba(255,255,255,.12)}.pc-chips button.ok{border-color:#2f9e44;color:#8fe3a2}' +
    '.l4l.pcube{font:600 14px/1.25 Inter,"Segoe UI",Roboto,Arial,sans-serif;text-align:center;padding:4px 10px 5px;border-radius:4px;background:rgba(255,255,255,.88);box-shadow:0 1px 4px rgba(0,0,0,.25)}.l4l.pcube b{display:block;font-weight:700}.l4l.pcube small{display:block;font-size:13px;font-weight:500;color:#2b3038}' +
    '.pc-bar{position:relative;height:10px;background:rgba(255,255,255,.18);border-radius:5px;margin:6px 0 10px}.pc-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}.pc-bar b{position:absolute;top:-4px;bottom:-4px;width:2px;background:#fff}';
  var STEPS = [
    { build: build1, apply: apply1, tools: { fx: FX.mech } },
    { build: build2, apply: apply2, wide: true, tools: { fx: FX.mech } },
    { build: build3, apply: apply3, tools: { fx: FX.mech } },
    { build: build4, key: 'p4', practice: true, enter: refresh4, tick: tick4, controls: controls4, test: test4, reset: reset4, tools: { fx: FX.mech } },
    { build: build5, apply: apply5, still: true, wide: true, tools: { fx: FX.phys } }, /* still: only the camera and the displays change, so the shadows are not redrawn each frame */
    { build: build6, key: 'p6', practice: true, enter: refresh6, controls: controls6, reset: reset6, tools: { fx: FX.phys } },
    { build: build7, apply: apply7, wide: true, tools: { fx: FX.geo } },
    { build: build8, key: 'p8', practice: true, enter: refresh8, tick: tick8, controls: controls8, test: test8, reset: reset8, tools: { fx: FX.geo, capacity: function (el) { el.innerHTML = '<div id="p8cap">' + cap8() + '</div>'; } } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing) {
      var B = G[St.k].o.bt;
      if (B) for (var i = St.said + 1; i < B.keys.length; i++) if (St.t >= B.at[i] - 0.001) { St.said = i; ctx.say(B.keys[i], LINES[B.keys[i]]); }
      if (dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); if (st.still) S.dirty(); else S.moved(); }
    }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib(), ctx.script(ctx.base + 'calc.js')];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; C = window.V4Props;
        var st = document.createElement('style'); st.id = 'pcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'workshop', shadow: 6.5 }); S.tick = tick;
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); var B = G[St.k] && G[St.k].o.bt; if (B) { var bi = 0; B.at.forEach(function (a, i) { if (St.t >= a) bi = i; }); ctx.caption(LINES[B.keys[bi]]); } return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio }; },
          cam: function (p, q) { S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.said = -1; St.T = 0;
      if (!st) { S.hold(false); S.draw(); return; }
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      S.overlay.querySelectorAll('[data-k]').forEach(function (e) { e.style.display = +e.dataset.k === k ? '' : 'none'; });
      G[k].visible = true; var B = G[k].o.bt; St.T = st.practice || !B ? 0 : B.T;
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        if (st.practice) ctx.say(st.key, LINES[st.key]); else if (B) { St.said = 0; ctx.say(B.keys[0], LINES[B.keys[0]]); }
      });
    },
    leave: function (k) { enterId++; var st = STEPS[k]; if (st && st.leave && G[k]) st.leave(G[k].o); if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('pcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
  void lerp; void C;
})();

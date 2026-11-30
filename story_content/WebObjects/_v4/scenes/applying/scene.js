/* BDCBD501 v4, Unit 3, scene "Applying loads" (manual Topic 3.1 end, T L2627-L2662; Topic 3.2, T L2685-L2785; storyboard
   fix/v4/STORYBOARD.md, scene 7). Numbers: rules.js on calc.js (fix/v4/applying.test.mjs). 4 steps (texts in ../../course.js):
   1 watch (image95, Table 3.1): a 7 m floor beam of the frame with its strip of floor, tiles, a wall, desks and people, side on.
     The dead things outline once and their load gathers as a row of arrows on the beam (Gk 12 kN/m), the live things on top
     (Qk 8); a lighter ghost grows each part by its factor (x 1.4, x 1.6); the two merge into one design load, 29.6 kN/m.
   2 practice: the same beam. Gk (screed thickness) and Qk (people) change the floor; the three combinations of Table 3.1 can
     be picked; the ghost growth and the total show while they change. Test: only 1.4 Gk + 1.6 Qk fits a floor with no wind
     (1.0 Gk + 1.4 Wk leaves the people out; 1.2 for all three falls short without wind).
   3 watch (ref 15 / image100, image98, image99, image39): the image39 frame, 3 storeys on 4 m bays, cut in section through
     its middle row with the ground: the roof panels light in their four triangles (square bays: b = Ly - Lx = 0, no trapezoid),
     the beams carry it to the columns, the columns fill storey by storey, then the pads, then the pressure bulbs in the soil.
     The middle column (half of four beams) and its soil carry most.
   4 practice: storeys 1 to 4 and the floor load; each storey is built on top; Pu of the middle column and the pressure under
     its pad (2.25 m2, soil 200 kN/m2) show while they change. Test: too many storeys and the middle pad sinks, the soil heaves
     beside it and the beams crack above it; too few and the next storey is outlined: the soil can take it.
   Every step is a pure function of its own time or its state (QA: window.__v4scene). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'applying-loads', V4 = window.V4;
  var L, R, W, S, ctx, Bd, A, cues = {}, K = null, K0site = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    a1: 'Design for more than you expect. Dead load times 1.4, live load times 1.6, then add them.',
    a2: 'Only dead and live load act here. Pick the combination and read the design load.',
    a3: 'Load flows down: slab to beams, beams to columns, columns to footings, footings to the soil.',
    a4: 'Each storey adds load to every column. Add storeys until the soil can take no more.'
  };
  /* the beam strip (steps 1, 2): a 7 m beam between two columns, the floor at 3.00 */
  var FL = 3.0, SPAN = 7.0, HS = SPAN / 2, SC0 = 0.04, TT = 0.012, KS = 0.045; /* arrow metres per kN/m */
  var AX = []; for (var ai = 0; ai < 13; ai++) AX.push(-3.3 + ai * 0.55);
  /* the frame (steps 3, 4): image39 sizes, square 4 m bays, cut through the middle row (z = 0) with the ground */
  var XS = [-4, 0, 4], ZS = [-4, 0], LV = [3, 6, 9, 12], FLOORS = [0.1, 3, 6, 9];

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase().replace(/[^a-z0-9.]/g, '') === tok) return c.times[i][0] + 0.1; return dflt; }
  function f1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''); }
  var V = function (x, y, z) { return new R.Vector3(x, y, z); };

  /* =====================================================================================================
     The arrow stack: one row of arrows, each a dead part (solid), its factor growth (ghost), a small gap, the live part
     (solid), its growth (ghost); one head at the floor. Three instanced meshes.
     ===================================================================================================== */
  function stack(g, xs, z) {
    var n = xs.length, r = 0.012, hl = 0.11, AM = Bd.arrowMats();
    var cyl = new R.CylinderGeometry(r, r, 1, 8).translate(0, 0.5, 0), cylE = new R.CylinderGeometry(r * 1.7, r * 1.7, 1, 8).translate(0, 0.5, 0);
    var cone = new R.ConeGeometry(r * 2.8, hl, 12).rotateX(Math.PI).translate(0, hl / 2, 0), coneE = new R.ConeGeometry(r * 3.5, hl + r * 1.4, 12) /* the calm arrow's proportions (lib/force.js) */.rotateX(Math.PI).translate(0, hl / 2 - r * 0.5, 0);
    /* light core with a dark edge (lead review 28 Nov: arrows keep their contrast in any light); the factor's growth is the same arrow, fainter */
    var mS = AM.core.clone(), eS = AM.edge.clone(), mG = AM.core.clone(), eG = AM.edge.clone();
    var parts = [[cyl, mS, n * 2], [cylE, eS, n * 2], [cyl, mG, n * 2], [cylE, eG, n * 2], [cone, mS, n], [coneE, eS, n]].map(function (p) { var m = new R.InstancedMesh(p[0], p[1], p[2]); m.frustumCulled = false; m.castShadow = false; m.renderOrder = p[1] === eS || p[1] === eG ? 6 : 7; g.add(m); return m; });
    var sS = [parts[0], parts[1]], sG = [parts[2], parts[3]], hd = [parts[4], parts[5]];
    var M = new R.Matrix4(), Q = new R.Quaternion(), P = V(0, 0, 0), Sx = V(1, 1, 1);
    function put(ims, i, x, y, len) { P.set(x, y, z); Sx.set(1, Math.max(1e-4, len), 1); if (len <= 1e-3) Sx.set(0, 0, 0); M.compose(P, Q, Sx); ims.forEach(function (im) { im.setMatrixAt(i, M); }); }
    var o = {};
    /* y0(x): the floor top under each arrow; seg = [dead, deadExtra, live, liveExtra] lengths in m; a: how strongly it shows */
    o.set = function (y0, seg, a, ga) {
      var vis = a > 0.01; parts.forEach(function (m) { m.visible = vis; }); if (!vis) return o;
      mS.opacity = eS.opacity = a; var gg = a * Math.min(1, (ga == null ? 0.3 : ga) * 2.6); mG.opacity = 0; eG.opacity = gg; sG[0].visible = false; sG[1].visible = gg > 0.01; /* the growth: dark, without the light core */
      var gap = seg[2] > 0.005 && seg[0] + seg[1] > 0.005 ? 0.03 : 0;
      xs.forEach(function (x, i) {
        var y = y0(x), b = y + hl, d0 = Math.max(0, seg[0] - hl), d1 = seg[1], l0 = seg[2], l1 = seg[3], tot = seg[0] + seg[1] + seg[2] + seg[3];
        P.set(x, y, z); Sx.set(1, 1, 1); if (tot < hl * 0.6) Sx.set(0, 0, 0); M.compose(P, Q, Sx); hd.forEach(function (im) { im.setMatrixAt(i, M); });
        put(sS, 2 * i, x, b, d0); put(sG, 2 * i, x, b + d0, d1); put(sS, 2 * i + 1, x, b + d0 + d1 + gap, l0); put(sG, 2 * i + 1, x, b + d0 + d1 + gap + l0, l1);
      });
      parts.forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); return o;
    };
    o.set(function () { return 0; }, [0, 0, 0, 0], 0);
    return o;
  }

  /* =====================================================================================================
     Set A: the 7 m beam with its strip of floor (steps 1 and 2)
     ===================================================================================================== */
  var SEATS = [-2.4, -0.8, 0.8, 2.4];
  var STANDA = [[-2.95, -0.55, 0.9], [-1.55, -0.7, 0.2], [0.05, -0.75, -0.25], [1.6, -0.6, 2.6], [3.0, -0.5, -0.9]]; /* standing along the wall, clear of the desks */
  function buildA(g) {
    var o = { g: g };
    o.ground = Bd.ground({ x0: -26, x1: 26, z0: -16, z1: 22, y: 0 }); g.add(o.ground);
    o.mat = Bd.strong(L.mat.concrete({ key: 'al-a', seed: 1.3 }), 1.3); o.matQ = L.mat.concrete({ key: 'al-a2', seed: 2.2 });
    var k = L.quality.detail === 0 ? 2 : 1, seed = 3;
    function blk(x0, x1, y0, y1, z0, z1, m, cell) { var me = L.mesh(L.geo.block(x0, x1, y0, y1, z0, z1, { seed: seed++, cell: (cell || 0.1) * k }), m); g.add(me); return me; }
    o.beam = blk(-HS + 0.15, HS - 0.15, FL - 0.5, FL - 0.15, -0.15, 0.15, o.mat, 0.08);
    o.slab = blk(-HS - 0.15, HS + 0.15, FL - 0.15, FL, -1.5, 1.5, o.matQ, 0.2);
    o.cols = [blk(-HS - 0.15, -HS + 0.15, 0.1, FL - 0.5, -0.15, 0.15, o.mat), blk(HS - 0.15, HS + 0.15, 0.1, FL - 0.5, -0.15, 0.15, o.mat)];
    /* the storey above: columns, its beam and floor strip */
    [-HS, HS].forEach(function (x) {
      blk(x - 0.15, x + 0.15, FL, 2 * FL - 0.5, -0.15, 0.15, o.matQ);
      blk(x - 0.15, x + 0.15, FL - 0.5, FL - 0.15, -1.5, -0.15, o.matQ, 0.12); blk(x - 0.15, x + 0.15, FL - 0.5, FL - 0.15, 0.15, 1.5, o.matQ, 0.12);
      blk(x - 0.15, x + 0.15, 2 * FL - 0.5, 2 * FL - 0.15, -1.5, -0.15, o.matQ, 0.12); blk(x - 0.15, x + 0.15, 2 * FL - 0.5, 2 * FL - 0.15, 0.15, 1.5, o.matQ, 0.12);
    });
    blk(-HS + 0.15, HS - 0.15, 2 * FL - 0.5, 2 * FL - 0.15, -0.15, 0.15, o.matQ, 0.12); blk(-HS - 0.15, HS + 0.15, 2 * FL - 0.15, 2 * FL, -1.5, 1.5, o.matQ, 0.25);
    blk(-HS - 0.6, HS + 0.6, -0.05, 0.1, -2.0, 2.0, o.matQ, 0.25);
    /* the beam bends (top squeezed, bottom pulled), the columns under it are squeezed */
    L.force.field(o.beam, function (x, y) { var s = Math.sqrt(L.force.sag(x, HS)); return -s * Math.max(-1, Math.min(1, (y - (FL - 0.325)) / 0.11)); });
    o.cols.forEach(function (c) { L.force.field(c, function () { return -0.6; }); });
    /* finishes and a brick wall at the back of the strip */
    o.fin = Bd.finishes({ x0: -HS - 0.15, x1: HS + 0.15, z0: -1.085, z1: 1.5, y: FL, screed: SC0, tile: TT }); g.add(o.fin.group); o.fin.lay(1);
    o.wall = Bd.wall({ x0: -HS + 0.15, x1: HS - 0.15, z: -1.2, t: 0.23, y0: FL, h: 2.85 }); g.add(o.wall.mesh); o.wall.build(1);
    o.st = stack(g, AX, 1.6);
    o.lab = { d: S.label('', 'dim'), l: S.label('', 'dim'), t: S.label('', 'dim') };
    /* the outlines of step 1 (dead: floor, wall, beam; live: desks and people) */
    var B3 = function (x0, y0, z0, x1, y1, z1) { return new R.Box3(V(x0, y0, z0), V(x1, y1, z1)); };
    o.mk = { dead: [Bd.mark(B3(-HS - 0.15, FL - 0.5, -1.5, HS + 0.15, FL + 0.06, 1.5), 0.02), Bd.mark(B3(-HS + 0.15, FL, -1.315, HS - 0.15, FL + 2.85, -1.085), 0.02)],
      live: [Bd.mark(B3(-3.3, FL + 0.05, -0.2, 3.3, FL + 1.75, 1.45), 0.02)], gone: Bd.mark(B3(-3.3, FL + 0.05, -0.2, 3.3, FL + 1.75, 1.45), 0.02) };
    o.mk.dead.concat(o.mk.live, [o.mk.gone]).forEach(function (m) { g.add(m); });
    /* the level the arrows should reach (a failed Test of the third combination) */
    var lg = new R.BufferGeometry().setFromPoints([V(AX[0] - 0.2, 0, 1.6), V(AX[AX.length - 1] + 0.2, 0, 1.6)]);
    o.need = new R.Line(lg, new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.07, gapSize: 0.05, transparent: true, opacity: 0, depthTest: false })); o.need.computeLineDistances(); o.need.visible = false; o.need.renderOrder = 9; g.add(o.need);
    o.target = L.view.target(7.5, 0.04, 2.9); o.target.position.set(0, FL + SC0 + TT + 0.02, 0.05); o.target.visible = false; g.add(o.target);
    return o;
  }
  function moversA(g, o) {
    var jobs = []; o.desks = []; o.chairs = []; o.sit = []; o.stand = [];
    SEATS.forEach(function (x, i) {
      jobs.push(Bd.furniture('desk').then(function (d) { d.rotation.y = Math.PI; g.add(d); o.desks[i] = { obj: d, x: x, z: 0.25 }; }));
      jobs.push(Bd.furniture('chair').then(function (c) { c.rotation.y = Math.PI; g.add(c); o.chairs[i] = { obj: c, x: x, z: 0.8 }; }));
      jobs.push(Bd.person(['man_casual', 'woman_casual', 'man_casual', 'woman_casual'][i], 'sit').then(function (p) { p.rotation.y = Math.PI; g.add(p); o.sit[i] = { obj: p, x: x, z: 0.8 }; }));
    });
    STANDA.forEach(function (s, j) { if (L.quality.detail === 0 && j % 2) return; jobs.push(Bd.person(['woman_suit', 'man_suit', 'woman_casual', 'man_casual', 'man_suit'][j], 'stand').then(function (p) { p.rotation.y = s[2]; g.add(p); o.stand[j] = { obj: p, x: s[0], z: s[1] }; })); });
    return Promise.all(jobs);
  }
  /* the floor of set A: screed thickness sc (m), n people (0 to 9: the four seated first, then those standing), people fade pa */
  function floorA(o, sc, n, pa) {
    var s = o.fin.screed; s.scale.y = sc / SC0; s.position.y = FL * (1 - sc / SC0); o.fin.tiles.position.y = sc - SC0;
    var y = FL + sc + TT;
    o.desks.concat(o.chairs).forEach(function (m) { m.obj.position.set(m.x, y, m.z); });
    o.sit.forEach(function (m, i) { m.obj.position.set(m.x, y, m.z); Bd.fade(m.obj, pa * cl(n - i)); });
    o.stand.forEach(function (m, j) { if (!m) return; m.obj.position.set(m.x, y, m.z); Bd.fade(m.obj, pa * cl(n - 4 - j)); });
    return y;
  }
  function labels(o, a, rows) {
    /* rows: [[label key, text, y]]; each beside the right end of the row */
    ['d', 'l', 't'].forEach(function (k) { var r = rows && rows.filter(function (x) { return x[0] === k; })[0]; if (!r || a < 0.01) { o.lab[k].show(0); return; } o.lab[k].text(r[1]); o.lab[k].at(AX[AX.length - 1] + 0.28, r[2], 1.6); o.lab[k].show(a); });
  }

  /* =====================================================================================================
     Set B: the frame in section with its footings and the cut ground (steps 3 and 4)
     ===================================================================================================== */
  var AREA = function (x, z) { return (x === 0 ? 2 : 1) * (z === 0 ? 2 : 1) * 4; }; /* tributary floor of each column (16 inner, 8 edge, 4 corner) */
  function buildB(g) {
    var o = { g: g }, coarse = 1.5;
    o.F = Bd.frame({ xs: XS, zs: ZS, levels: LV, ground: 0.1, key: 'al-b', cut: 0, coarse: coarse });
    g.add(o.F.group);
    /* one material per load stage, so the load can travel: slabs and beams of each level, columns of each storey, pads */
    function mats(key) { return { m: Bd.strong(L.mat.concrete({ key: key, seed: 1.3 }), 1.6), c: Bd.strong(L.mat.cutface({ key: key + '-c', seed: 2.1 }), 1.6) }; /* capped tone (lead review 09:50Z) */ }
    o.mS = LV.map(function (y, i) { return mats('al-s' + i); }); o.mB = LV.map(function (y, i) { return mats('al-b' + i); }); o.mC = LV.map(function (y, i) { return mats('al-c' + i); }); o.mP = mats('al-p');
    o.st = LV.map(function () { return []; }); /* the members of each storey: its columns, the beams and the slab on top */
    o.F.recs.forEach(function (r) {
      var M = null, s = -1;
      if (r.kind === 'slab') { s = LV.indexOf(r.level); M = o.mS[s]; L.force.field(r.mesh, function (x, y, z) { var c = Math.sqrt(0.5 * (L.force.sag(x - (r.x0 + 2), 2) + L.force.sag(z + 2, 2))); return -c * Math.max(-1, Math.min(1, (y - (r.level - 0.075)) / 0.03)); }); }
      else if (r.kind === 'beam') { s = LV.indexOf(r.level); M = o.mB[s]; L.force.field(r.mesh, function (x, y, z) { var u = r.axis === 'x' ? x - (r.a0 + r.a1) / 2 : z - (r.a0 + r.a1) / 2, c = Math.sqrt(L.force.sag(u, 2)); return -c * Math.max(-1, Math.min(1, (y - (r.level - 0.325)) / 0.09)); }); }
      else if (r.kind === 'col') { s = r.storey; M = o.mC[s]; var a = AREA(r.x, r.z) / 16; L.force.field(r.mesh, function () { return -a; }); }
      else { L.force.field(r.mesh, null); }
      if (r.cut && M) cutField(r);
      if (M) { r.mesh.material = M.m; if (r.cut) r.cut.material = M.c; }
      if (s >= 0) { o.st[s].push(r); r.base = FLOORS[s]; }
    });
    /* the cut face takes the pattern of its member, read in the plane */
    function cutField(r) { var m = { geometry: r.cut.geometry }, fnr = null;
      if (r.kind === 'col') { var a = AREA(r.x, r.z) / 16; fnr = function () { return -a; }; }
      else if (r.kind === 'beam') fnr = function (x, y) { var c = Math.sqrt(L.force.sag(x - (r.a0 + r.a1) / 2, 2)); return -c * Math.max(-1, Math.min(1, (y - (r.level - 0.325)) / 0.09)); };
      else if (r.kind === 'slab') fnr = function (x, y) { var c = Math.sqrt(0.5 * L.force.sag(x - (r.x0 + 2), 2)); return -c * Math.max(-1, Math.min(1, (y - (r.level - 0.075)) / 0.03)); };
      L.force.field(m, fnr); return r.cut.geometry.attributes.aS; }
    /* footings: one under every column; the middle row's stand in the cut plane */
    o.foot = []; var rects = [];
    XS.forEach(function (x) { ZS.forEach(function (z) {
      var Ft = Bd.footing({ x: x, z: z, b: 1.5, t: 0.45, base: -1.3, blind: 0.1, col: 0.3, top: -0.05, cut: 0, mat: o.mP.m, cutMat: o.mP.c, coarse: coarse });
      var a = AREA(x, z) / 16; [Ft.pad, Ft.neck].forEach(function (p) { L.force.field(p.mesh, function () { return -a; }); if (p.cut) L.force.field({ geometry: p.cut.geometry }, function () { return -a; }); });
      Ft.x = x; Ft.z = z; g.add(Ft.group); o.foot.push(Ft); if (z === 0) rects.push(Ft.rect);
    }); });
    o.inner = o.foot.filter(function (f) { return f.x === 0 && f.z === 0; })[0];
    o.soil = Bd.soilCut({ x0: -15, x1: 15, z0: -20, cut: 0, y: 0, depth: 3.4, pads: rects, padZ: 0, key: 'al' }); g.add(o.soil.group);
    o.pit = W.pit({ x0: -15, x1: 15, z0: 0, z1: 9, y0: -3.4, y1: 0, sides: 'lr', batter: 0.25, rough: 0.08, cell: 0.35, seed: 9, material: o.soil.mat, floorMaterial: W.mat.soil('site') }); g.add(o.pit);
    /* the load made visible on its way down: an arrow in front of each cut column, one per storey, and the soil's push
       under each pad (ref 15); light core, dark edge; they show while the load moves */
    o.colAr = XS.map(function (x) { return LV.map(function () { var a = Bd.arrow({ r: 0.02 }); g.add(a); return a; }); });
    o.soilAr = XS.map(function (x) { return [-0.5, -0.25, 0, 0.25, 0.5].map(function () { var a = Bd.arrow({ r: 0.014 }); g.add(a); return a; }); });
    o.bulbs = XS.map(function (x) { var b = Bd.bulb({ x: x, y: -1.2, b: 1.5, z: 0 }); b.userData.a = AREA(x, 0) / 16; g.add(b); return b; });
    /* the four triangles of each roof panel (image98, square bays) and an arrow from each toward its beam */
    o.tri = []; o.triA = [];
    [-4, 0].forEach(function (x0) {
      var cx = x0 + 2, cz = -2, P4 = [[x0, -4], [x0 + 4, -4], [x0 + 4, 0], [x0, 0]];
      for (var i = 0; i < 4; i++) {
        var a = P4[i], b = P4[(i + 1) % 4], gx = (a[0] + b[0] + cx) / 3, gz = (a[1] + b[1] + cz) / 3, sh = function (p) { return [gx + (p[0] - gx) * 0.9, gz + (p[1] - gz) * 0.9]; };
        var A2 = sh(a), B2 = sh(b), C2 = sh([cx, cz]), geo = new R.BufferGeometry();
        geo.setAttribute('position', new R.Float32BufferAttribute([A2[0], 0, A2[1], C2[0], 0, C2[1], B2[0], 0, B2[1]], 3)); geo.computeVertexNormals();
        var m = new R.Mesh(geo, new R.MeshBasicMaterial({ color: L.TONE.squeeze, transparent: true, opacity: 0, depthWrite: false, side: R.DoubleSide, toneMapped: false })); m.renderOrder = 5; m.visible = false; g.add(m); o.tri.push(m);
        var ar = Bd.arrow({ r: 0.022 }), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = V(mid[0] - gx, 0, mid[1] - gz), len = d.length() * 0.62; d.normalize();
        ar.userData = { from: V(gx - d.x * len * 0.1, 0, gz - d.z * len * 0.1), d: d, len: len }; g.add(ar); o.triA.push(ar);
      }
    });
    /* the cracks above a sinking middle pad: from the bottom of the first floor beams beside the middle column, in the cut face */
    o.cracks = [];
    [[0.32, 1], [-0.32, -1], [0.75, 1], [-0.8, -1]].forEach(function (c, i) { [3, 6].forEach(function (lv, j) {
      if (j && i > 1) return;
      var cr = L.force.crack({ plane: { o: V(c[0], lv - 0.5, 0.002), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0], angle: Math.PI / 2 + c[1] * 0.12, length: j ? 0.26 : 0.36 - i * 0.04, width: j ? 0.005 : 0.008, branches: 0.25, wander: 0.6, seed: 11 + i * 5 + j });
      cr.userData.x = c[0]; cr.userData.at = i * 0.12 + j * 0.25; g.add(cr); o.cracks.push(cr);
    }); });
    o.target = L.view.target(8.6, 0.5, 4.6); o.target.visible = false; g.add(o.target);
    /* the storey the soil could still take (a failed Test with too few storeys), one outline for each count */
    o.ghosts = [1, 2, 3].map(function (nn) { var m = Bd.mark(new R.Box3(V(-4.15, FLOORS[nn], -4.15), V(4.15, LV[nn], 0)), 0.02); g.add(m); return m; });
    return o;
  }
  /* people on each floor of set B (three on each, in the back bays), loaded in mount */
  var PB = [[-2.7, -2.4, 0.4], [1.3, -1.2, -0.5], [2.9, -3.1, 0.9]];
  function moversB(g, o) {
    var jobs = []; o.ppl = LV.map(function () { return []; });
    var low = L.quality.detail === 0; /* a slow PC: one person on each floor */
    LV.forEach(function (y, s) { PB.forEach(function (p, j) { if (low && j !== 1) return;
      jobs.push(Bd.person(['man_casual', 'woman_casual', 'man_suit', 'woman_suit'][(s + j) % 4], 'stand').then(function (m) { m.position.set(p[0] + (s % 2) * 0.4, y, p[1]); m.rotation.y = p[2] + s; g.add(m); o.ppl[s].push(m); }));
    }); });
    return Promise.all(jobs);
  }
  /* storey s built to e (0 to 1): its members grow up from the floor below; d: how far the middle column line has sunk */
  function storeyB(o, s, e, d) {
    var base = FLOORS[s], vis = e > 0.004;
    o.st[s].forEach(function (r) {
      var mid = r.kind === 'col' && r.x === 0 && r.z === 0;
      [r.mesh, r.cut].forEach(function (m) { if (!m) return; m.visible = vis; m.scale.y = Math.max(0.004, e); m.position.y = base * (1 - Math.max(0.004, e)) - (mid ? d : 0); });
    });
    o.ppl[s].forEach(function (p) { Bd.fade(p, sm(e, 0.85, 1)); p.position.y = LV[s] - dB(d)(p.position.x, p.position.z); });
  }
  /* the sag of floors over a sinking middle pad (x 0, z 0): d at the middle column, none at the next column lines */
  function dB(d) { return function (x, z) { return d > 0 ? d * Math.max(0, 1 - Math.abs(x) / 4) * Math.max(0, 1 - Math.abs(z) / 4) : 0; }; }
  function sinkB(o, d) {
    var key = d.toFixed(4); if (o._sk === key) return; o._sk = key; var fn = d > 0 ? dB(d) : null;
    o.F.recs.forEach(function (r) { if (r.kind === 'slab' || r.kind === 'beam') { Bd.bendMesh(r.mesh, fn); if (r.cut) Bd.bendMesh(r.cut, fn); } });
    o.inner.sink(d);
    var u = o.soil.mat.userData.u; if (u && u.uPad) u.uPad.value.set(0, 0.75, d * 0.7, -1.3);
    o.soil.heave(0, 0.85, d * 0.45);
    o.cracks.forEach(function (c) { c.position.y = -dB(d)(c.userData.x, 0); });
    L.moved();
  }

  /* =====================================================================================================
     STEP 1 (watch): dead, live, the factors, one design load
     ===================================================================================================== */
  function T1() {
    var c = {}; c.D = Math.max(1.0, wt('a1', 'dead', 2.6) - 0.4); c.Lv = Math.max(c.D + 2.2, wt('a1', 'live', 4.4) - 0.3); c.G = c.Lv + 2.3; c.M = Math.max(c.G + 2.6, wt('a1', 'add', 6.6));
    c.E = c.M + 2.4; c.T = Math.max(dur('a1') + 1.5, c.E + 2.4); return c;
  }
  function seg1(t, c) {
    var d = sm(t, c.D + 0.6, c.D + 1.8), l = sm(t, c.Lv + 0.6, c.Lv + 1.8), g = sm(t, c.G, c.G + 1.6), m = sm(t, c.M, c.M + 1.4);
    var G = A.G1 * KS * d, Q = A.Q1 * KS * l;
    return { seg: [G, G * 0.4 * g * (1 - m), Q, Q * 0.6 * g * (1 - m)], tot: (A.G1 * 1.4 + A.Q1 * 1.6) * KS * m, d: d, l: l, g: g, m: m };
  }
  function apply1(t, o) {
    var c = o.c, T = c.T, s = seg1(t, c), y = floorA(o, SC0, 9, 1), yF = function () { return y; };
    S.path([{ t: 0, p: [0.9, 4.6, 11.6], q: [0, 3.35, 0.3] }, { t: T, p: [1.5, 4.8, 11.0], q: [0.1, 3.4, 0.3], mv: T }], t);
    /* the dead things outline once, then the live things */
    var od = sm(t, c.D - 0.2, c.D + 0.4) * (1 - sm(t, c.D + 1.6, c.D + 2.2)), ol = sm(t, c.Lv - 0.2, c.Lv + 0.4) * (1 - sm(t, c.Lv + 1.6, c.Lv + 2.2));
    o.mk.dead.forEach(function (m) { m.pulse(od * 0.8); }); o.mk.live.forEach(function (m) { m.pulse(ol * 0.8); }); o.mk.gone.pulse(0);
    var end = 1 - sm(t, c.E, c.E + 1.6), a = end * Math.max(s.d, s.m);
    if (s.m > 0) o.st.set(yF, [s.seg[0] * (1 - s.m) + s.tot * s.m, s.seg[1], s.seg[2] * (1 - s.m), s.seg[3]], a, 0.3 * (1 - s.m));
    else o.st.set(yF, s.seg, a, 0.32);
    var gD = 1 + 0.4 * s.g, gL = 1 + 0.6 * s.g, yd = y + 0.11 + (s.seg[0] + s.seg[1]) / 2, yl = y + s.seg[0] + s.seg[1] + 0.03 + (s.seg[2] + s.seg[3]) / 2;
    var rows = s.m > 0.5 ? [['t', f1(A.G1 * 1.4 + A.Q1 * 1.6) + ' kN/m', y + s.tot / 2 + 0.05]] :
      [['d', s.g > 0.05 ? f1(A.G1) + ' × 1.4' + (s.g > 0.97 ? ' = ' + f1(A.G1 * 1.4) : '') : 'Gk ' + f1(A.G1 * s.d) + ' kN/m', yd], ['l', s.g > 0.05 ? f1(A.Q1) + ' × 1.6' + (s.g > 0.97 ? ' = ' + f1(A.Q1 * 1.6) : '') : s.l > 0.01 ? 'Qk ' + f1(A.Q1 * s.l) : '', yl]];
    labels(o, end * (s.m > 0.5 ? sm(s.m, 0.5, 0.9) : Math.max(s.d, s.l) * (1 - sm(s.m, 0.1, 0.5))), rows);
    /* the beam carries what is on it: its field follows the load, the design load deepens it */
    var load = A.G1 * s.d + A.Q1 * s.l + (A.G1 * 0.4 + A.Q1 * 0.6) * s.g;
    L.force.show([o.mat], 0.15 + 0.6 * load / 30 * (1 - 0.6 * sm(t, c.E + 0.6, c.E + 2.2)));
    o.need.visible = false; o.target.visible = false;
  }

  /* =====================================================================================================
     STEP 2 (practice): Gk, Qk and a combination; Test
     ===================================================================================================== */
  var P2 = { G: 8, Q: 5, c: -1, f: [1, 1, 0], since: 9, still: 9, run: -1, res: null, sc: 0, n: 5 };
  var RUN2 = 3.2, COMBOS_T = ['1.4 Gk + 1.6 Qk', '1.0 Gk + 1.4 Wk', '1.2 Gk + 1.2 Qk + 1.2 Wk'];
  function apply2(o) {
    if (!St.cam) S.path([{ t: 0, p: [4.6, 5.4, 9.8], q: [0.2, 3.35, 0.2] }], 0);
    var y = floorA(o, P2.sc, P2.n, 1), yF = function () { return y; }, f = P2.f;
    var G = P2.G * KS, Q = P2.Q * KS, r = P2.res, a = P2.run < 0 ? 0 : P2.run;
    /* the stack: Gk then its growth, Qk then its growth (the live part drops out of a combination without it) */
    var seg = [G, G * Math.max(0, f[0] - 1), Q * Math.min(1, f[1]), Q * Math.max(0, f[1] - 1)];
    var show = 1 - sm(P2.still, 1.0, 1.8), merge = r ? sm(a, 0.4, 1.4) : 0;
    if (r) show = 1;
    var tot = (P2.G * f[0] + P2.Q * f[1]) * KS;
    var short = r && r.why === 'short' ? sm(a, 1.5, 2.1) : 0;
    o.st.set(yF, merge > 0 ? [seg[0] * (1 - merge) + tot * merge, seg[1] * (1 - merge) + (r_need(r) * KS - tot) * short, seg[2] * (1 - merge), seg[3] * (1 - merge)] : seg, show, short > 0 ? 0.3 + 0.15 * Math.cos(a * 5) : 0.3);
    var yd = y + 0.11 + (seg[0] + seg[1]) / 2, yl = y + seg[0] + seg[1] + 0.03 + (seg[2] + seg[3]) / 2;
    var lab = P2.since < 1.8 || r ? 1 : show;
    if (merge > 0.5) labels(o, lab, [['t', f1(P2.G * f[0] + P2.Q * f[1]) + (short > 0.5 ? ' of ' + f1(r.right) : '') + ' kN/m', y + tot / 2 + 0.05]]);
    else if (P2.c >= 0) labels(o, lab, [['d', f1(P2.G) + ' × ' + A.COMBOS[P2.c].g.toFixed(1), yd], ['l', f[1] > 0.02 ? f1(P2.Q) + ' × ' + (A.COMBOS[P2.c].q || 0).toFixed(1) : '', yl]]);
    else labels(o, lab, [['d', 'Gk ' + f1(P2.G), yd], ['l', 'Qk ' + f1(P2.Q), yl]]);
    /* a failed Test shows why: the people left out (no wind acts here), or the level the load should reach */
    var mk = r && !r.ok ? sm(a, 1.5, 2.1) : 0;
    o.mk.gone.pulse(r && r.why === 'wind' ? mk * 0.9 : 0); o.mk.dead.forEach(function (m) { m.pulse(0); }); o.mk.live.forEach(function (m) { m.pulse(0); });
    o.need.visible = false; o.need.position.y = y + r_need(r) * KS; o.need.material.opacity = 0.85 * mk;
    L.force.show([o.mat], 0.15 + 0.6 * (P2.G * f[0] + P2.Q * f[1]) / 30);
    o.target.visible = P2.run < 0 && !r;
  }
  function r_need(r) { return r ? r.right : 0; }
  function controls2(el) {
    el.innerHTML = '<div class="sc-row"><span>Gk</span><span class="sc-step"><button data-g="-1" aria-label="Less dead load">−</button><output id="a2g">' + P2.G + '</output><button data-g="1" aria-label="More dead load">+</button></span></div>' +
      '<div class="sc-row"><span>Qk</span><span class="sc-step"><button data-q="-1" aria-label="Less live load">−</button><output id="a2q">' + P2.Q + '</output><button data-q="1" aria-label="More live load">+</button></span></div>' +
      '<div class="al-combo">' + COMBOS_T.map(function (s, i) { return '<button data-c="' + i + '"' + (P2.c === i ? ' class="on"' : '') + '>' + s + '</button>'; }).join('') + '</div><small class="al-u">kN/m</small>';
    el.querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { set2('G', Math.max(6, Math.min(12, P2.G + +b.dataset.g))); }); });
    el.querySelectorAll('[data-q]').forEach(function (b) { b.addEventListener('click', function () { set2('Q', Math.max(3, Math.min(8, P2.Q + +b.dataset.q))); }); });
    el.querySelectorAll('[data-c]').forEach(function (b) { b.addEventListener('click', function () { set2('c', +b.dataset.c); }); });
    if (K) apply2(K.A);
  }
  function set2(k, v) {
    P2[k] = v; P2.since = 0; P2.still = 0; P2.run = -1; P2.res = null; ctx.result(null); ctx.busy(false);
    var el = ctx.controls(); if (el) { var g = el.querySelector('#a2g'), q = el.querySelector('#a2q'); if (g) g.textContent = P2.G; if (q) q.textContent = P2.Q; el.querySelectorAll('[data-c]').forEach(function (b) { b.className = +b.dataset.c === P2.c ? 'on' : ''; }); }
    if (K) apply2(K.A);
  }
  function test2() {
    if (P2.run >= 0 && P2.run < RUN2) return;
    if (P2.c < 0) { ctx.result(false, 'Pick a combination first.'); return; }
    P2.res = A.comboCheck(P2.c, P2.G, P2.Q); P2.run = 0; ctx.busy(true); ctx.result(null);
  }
  function goal2() { var c = A.COMBOS[P2.c] || { g: 1, q: 1 }; return [c.g, c.q]; }
  function tick2(dt, o) {
    var busy = false, gl = goal2(), scG = 0.02 + (P2.G - 6) * 0.012, nG = P2.Q + 1; /* screed 20 mm at Gk 6 to 92 at 12; people: one more than Qk */
    for (var i = 0; i < 2; i++) if (P2.f[i] !== gl[i]) { var d = gl[i] - P2.f[i], st = dt * 0.45; P2.f[i] = Math.abs(d) <= st ? gl[i] : P2.f[i] + Math.sign(d) * st; busy = true; P2.since = 0; P2.still = 0; }
    if (Math.abs(P2.sc - scG) > 1e-4) { P2.sc += Math.sign(scG - P2.sc) * Math.min(Math.abs(scG - P2.sc), dt * 0.05); busy = true; P2.still = 0; }
    if (Math.abs(P2.n - nG) > 1e-3) { P2.n += Math.sign(nG - P2.n) * Math.min(Math.abs(nG - P2.n), dt * 3); busy = true; P2.still = 0; }
    if (P2.since < 1.8) { P2.since += dt; busy = true; }
    if (P2.still < 1.8) { P2.still += dt; busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); var r = P2.res;
        if (r.ok) { ctx.result(true, 'Right. 1.4 × ' + P2.G + ' + 1.6 × ' + P2.Q + ' = ' + f1(r.w) + ' kN/m.'); ctx.done(1); }
        else ctx.result(false, r.why === 'wind' ? 'No wind reaches this beam, and the people are left out.' : 'Short of ' + f1(r.right) + ' kN/m. The 1.2 factors are for wind as well.'); }
    }
    if (busy) apply2(o); return busy;
  }
  function reset2() { P2.G = 8; P2.Q = 5; P2.c = -1; P2.f = [1, 1]; P2.run = -1; P2.res = null; P2.since = 9; P2.still = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  /* =====================================================================================================
     STEP 3 (watch): the load travels down the frame
     ===================================================================================================== */
  function T3() {
    var c = {}; c.s = Math.max(0.9, wt('a3', 'slab', 1.6) - 0.3); c.b = Math.max(c.s + 1.5, wt('a3', 'beams', 2.6)); c.c = Math.max(c.b + 1.4, wt('a3', 'columns', 4.4));
    c.f = Math.max(c.c + 2.9, wt('a3', 'footings', 6.4)); c.o = Math.max(c.f + 1.2, wt('a3', 'soil', 8.2)); c.T = Math.max(dur('a3') + 2, c.o + 4.2); return c;
  }
  /* the load state of the frame: lit[i] how far the load of floor i has arrived (slab and beams), col[s], pad, soil, n storeys */
  function showB(o, st) {
    var n = st.n;
    for (var i = 0; i < LV.length; i++) {
      var on = i < n;
      L.force.show([o.mS[i].m, o.mS[i].c], on ? st.slab[i] : 0); L.force.show([o.mB[i].m, o.mB[i].c], on ? st.beam[i] : 0); L.force.show([o.mC[i].m, o.mC[i].c], on ? st.col[i] : 0);
    }
    L.force.show([o.mP.m, o.mP.c], st.pad);
    o.bulbs.forEach(function (b) { b.set(st.soil * b.userData.a, st.deep * (0.6 + 0.4 * b.userData.a)); });
    /* arrows: storey s of each front column carries the floors above it (its share of them); length 0.11 m per 10 kN/m2 of floor */
    var DN = V(0, -1, 0), d = st.sink || 0;
    XS.forEach(function (x, ci) {
      var share = AREA(x, 0) / 16;
      LV.forEach(function (y, s) {
        var ar = o.colAr[ci][s], sum = 0; for (var j = s; j < n; j++) sum += st.flo ? st.flo[j] : 1;
        var len = Math.max(0.05, 0.42 * share * sum * (st.w || 8.5) / 8.5), mid = (FLOORS[s] + LV[s] - 0.5) / 2 - (x === 0 ? d : 0);
        ar.fade(s < n ? st.colA[s] * (st.arA == null ? 1 : st.arA) : 0); ar.set(V(x, mid + len / 2, 0.32), DN, len);
      });
      var pa = st.soil * (st.arA == null ? 1 : st.arA) * share, pl = 0.16 + 0.5 * share * (st.p || 181) / 200;
      o.soilAr[ci].forEach(function (ar, i) { ar.fade(pa); ar.set(V(x + [-0.5, -0.25, 0, 0.25, 0.5][i], -1.32 - (x === 0 ? d : 0), 0.06), DN, pl); });
    });
  }
  function apply3(t, o) {
    var c = o.c, T = c.T, n = 3;
    S.path([{ t: 0, p: [5.0, 15.5, 17.5], q: [0, 7.2, -2.0] }, { t: c.b + 0.8, p: [5.0, 15.5, 17.5], q: [0, 7.2, -2.0] }, { t: c.f, p: [4.6, 5.0, 21.5], q: [0, 2.8, -1.2], mv: c.f - c.b - 0.8 }, { t: T, p: [3.6, 4.2, 20.6], q: [0, 2.6, -1.2], mv: T - c.f }], t);
    for (var s = 0; s < LV.length; s++) storeyB(o, s, s < n ? 1 : 0, 0);
    sinkB(o, 0);
    /* the roof panels light in their triangles, then their arrows run to the beams */
    var top = LV[n - 1], sl = sm(t, c.s, c.s + 1.2), bm = sm(t, c.b, c.b + 1.2), tri = sl * (1 - 0.65 * sm(t, c.c + 0.5, c.c + 2.0));
    o.tri.forEach(function (m) { m.position.y = top + 0.008; m.material.opacity = 0.42 * tri; m.visible = tri > 0.01; });
    var ta = sm(t, c.b - 0.3, c.b + 0.4) * (1 - sm(t, c.c + 0.2, c.c + 1.0)), tp = sm(t, c.b - 0.3, c.b + 1.0);
    o.triA.forEach(function (ar) { var u = ar.userData, p = u.from.clone().addScaledVector(u.d, u.len * 0.35 * tp); p.y = top + 0.03; ar.fade(ta); ar.set(p, u.d, u.len * 0.65); });
    /* every floor gives its load to its beams as the load passes it on the way down (roof first); columns fill storey by storey */
    var slab = [], beam = [], col = [], lit = [];
    for (var i = 0; i < LV.length; i++) {
      var t0 = i === n - 1 ? c.s : c.c + (n - 1 - i) * 0.85 - 0.35;
      lit[i] = i < n ? sm(t, t0, t0 + 0.9) : 0;
      slab[i] = 0.75 * (i === n - 1 ? sl : lit[i]); beam[i] = 0.85 * (i === n - 1 ? bm : lit[i]);
    }
    for (var s2 = 0; s2 < LV.length; s2++) {
      var go = sm(t, c.c + (n - 1 - s2) * 0.85, c.c + (n - 1 - s2) * 0.85 + 0.9), sum = 0;
      for (var j = s2; j < n; j++) sum += lit[j] * (j === n - 1 ? bm : 1);
      col[s2] = s2 < n ? go * Math.min(1, 0.25 + 0.75 * sum / n) : 0;
    }
    var pad = sm(t, c.f, c.f + 1.0), soil = sm(t, c.o, c.o + 1.8), colA = [];
    for (var s3 = 0; s3 < LV.length; s3++) colA[s3] = sm(t, c.c + (n - 1 - s3) * 0.85, c.c + (n - 1 - s3) * 0.85 + 0.6);
    var arA = 1 - sm(t, T - 1.6, T - 0.2);
    showB(o, { n: n, slab: slab, beam: beam, col: col, pad: pad, soil: soil, deep: 0.7 + 0.35 * soil, colA: colA, arA: arA, flo: lit, w: 8.5, p: A.pressure(3, 8.5) });
    o.target.visible = false; o.ghosts.forEach(function (m) { m.pulse(0); });
    o.cracks.forEach(function (cr) { cr.grow(0); });
  }

  /* =====================================================================================================
     STEP 4 (practice): storeys and floor load; Test
     ===================================================================================================== */
  var P4 = { n: 1, w: 8.5, u: [1, 0, 0, 0], since: 9, run: -1, res: null, d: 0 };
  var RUN4 = 4.6;
  function apply4(o) {
    var r = P4.res, a = P4.run < 0 ? 0 : P4.run, d = r && r.why === 'over' ? 0.14 * sm(a, 0.4, 2.4) : 0;
    /* a sinking pad: the camera comes down to it */
    var zm = r && r.why === 'over' ? sm(a, 0.2, 1.8) : 0, P0 = [5.4, 5.6, 25.0], Q0 = [0, 3.9, -1.2], P1 = [2.6, 2.4, 9.0], Q1 = [0, 0.6, -0.5];
    if (!St.cam) S.look(P0.map(function (v, i) { return v + (P1[i] - v) * zm; }), Q0.map(function (v, i) { return v + (Q1[i] - v) * zm; }));
    sinkB(o, d);
    var built = 0; for (var s = 0; s < LV.length; s++) { storeyB(o, s, sm(P4.u[s], 0, 1), d); built += P4.u[s]; }
    o.tri.forEach(function (m) { m.visible = false; }); o.triA.forEach(function (ar) { ar.fade(0); });
    /* loads: each built floor adds its load (w per m2) to every column below it */
    var wk = P4.w / 12, slab = [], beam = [], col = [];
    for (var i = 0; i < LV.length; i++) { slab[i] = 0.7 * P4.u[i] * wk; beam[i] = 0.8 * P4.u[i] * wk; var sum = 0; for (var j = i; j < LV.length; j++) sum += P4.u[j]; col[i] = P4.u[i] > 0 ? Math.min(1, 0.2 + sum * P4.w / 34) : 0; }
    var p = A.pressure(built, P4.w);
    var arA = P4.since < 1.8 || P4.run >= 0 ? 1 : 1 - sm(P4.since, 1.8, 2.6);
    showB(o, { n: 4, slab: slab, beam: beam, col: col, pad: Math.min(1, built * P4.w / 34), soil: Math.min(1, 0.25 + 0.75 * p / A.SOIL) * (built > 0.05 ? 1 : 0), deep: 0.45 + 0.75 * p / A.SOIL,
      colA: P4.u, arA: arA, flo: P4.u, w: P4.w, p: p, sink: d });
    o.cracks.forEach(function (cr) { cr.grow(r && r.why === 'over' ? sm(a, 1.6 + cr.userData.at, 3.2 + cr.userData.at) : 0); });
    /* too few: the storey the soil could still take, outlined */
    o.ghosts.forEach(function (m, i) { m.pulse(r && r.why === 'under' && P4.n === i + 1 ? sm(a, 0.6, 1.3) * (0.75 + 0.25 * Math.cos(a * 4)) : 0); });
    var nt = Math.max(1, Math.round(built)); o.target.position.set(0, LV[nt - 1] - 0.15, -2.0); o.target.visible = P4.run < 0 && !r;
    S.note(d > 0.002 ? 'Shown larger' : '');
    bars4(built, p);
  }
  function bars4(built, p) {
    var el = document.getElementById('albars'); if (!el) return;
    var Pu = A.Pu(built, P4.w), sh = P4.since < 1.8 || (P4.res && P4.run >= 0);
    el.querySelector('[data-b="pu"] i').style.width = Math.min(100, Pu / 8).toFixed(1) + '%';
    el.querySelector('[data-b="so"] i').style.width = Math.min(100, p / 3.6).toFixed(1) + '%';
    el.querySelector('[data-b="pu"] b').textContent = sh ? Math.round(Pu) + ' kN' : '';
    el.querySelector('[data-b="so"] b').textContent = sh ? Math.round(p) + ' kN/m²' : '';
    el.querySelector('[data-b="so"] i').className = p > A.SOIL + 1e-9 ? 'over' : '';
  }
  function controls4(el) {
    el.innerHTML = '<div class="sc-row"><span>Storeys</span><span class="sc-step"><button data-n="-1" aria-label="One storey less">−</button><output id="a4n">' + P4.n + '</output><button data-n="1" aria-label="One storey more">+</button></span></div>' +
      '<div class="sc-row"><span>Floor load</span><span class="sc-step"><button data-w="-0.5" aria-label="Less floor load">−</button><output id="a4w">' + P4.w.toFixed(1) + '</output><button data-w="0.5" aria-label="More floor load">+</button></span></div>' +
      '<div id="albars">' + [['pu', 'Pu', ''], ['so', 'Soil', '<em style="left:' + (200 / 3.6).toFixed(1) + '%"></em>']].map(function (r) { return '<div class="al-row" data-b="' + r[0] + '"><span>' + r[1] + '</span><span class="al-bar"><i></i>' + r[2] + '<b></b></span></div>'; }).join('') + '<small>floor load kN/m², soil takes 200 kN/m²</small></div>';
    el.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { set4('n', Math.max(1, Math.min(4, P4.n + +b.dataset.n))); }); });
    el.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { set4('w', Math.max(6, Math.min(12, P4.w + +b.dataset.w))); }); });
    if (K) apply4(K.B);
  }
  function set4(k, v) {
    P4[k] = v; P4.since = 0; P4.run = -1; P4.res = null; ctx.result(null); ctx.busy(false);
    var el = ctx.controls(); if (el) { var n = el.querySelector('#a4n'), w = el.querySelector('#a4w'); if (n) n.textContent = P4.n; if (w) w.textContent = P4.w.toFixed(1); }
    if (K) apply4(K.B);
  }
  function test4() { if (P4.run >= 0 && P4.run < RUN4) return; if (P4.u.some(function (u, s) { return u !== (s < P4.n ? 1 : 0); })) return; P4.res = A.storeysCheck(P4.n, P4.w); P4.run = 0; ctx.busy(true); ctx.result(null); }
  function tick4(dt, o) {
    var busy = false;
    /* storeys are built one after the other from the bottom and taken down from the top */
    for (var s = 0; s < LV.length; s++) {
      var goal = s < P4.n ? 1 : 0;
      if (goal === 1 && P4.u[s] < 1 && (s === 0 || P4.u[s - 1] >= 1)) { P4.u[s] = Math.min(1, P4.u[s] + dt / 1.1); busy = true; P4.since = 0; break; }
      if (goal === 0 && P4.u[s] > 0 && (s === LV.length - 1 || P4.u[s + 1] <= 0)) { P4.u[s] = Math.max(0, P4.u[s] - dt / 0.7); busy = true; P4.since = 0; break; }
    }
    for (var s2 = LV.length - 1; s2 >= 0; s2--) { if (s2 >= P4.n && P4.u[s2] > 0 && (s2 === LV.length - 1 || P4.u[s2 + 1] <= 0)) { P4.u[s2] = Math.max(0, P4.u[s2] - dt / 0.7); busy = true; P4.since = 0; break; } }
    if (P4.since < 2.6) { P4.since += dt; busy = true; }
    if (P4.run >= 0 && P4.run < RUN4) {
      P4.run = Math.min(RUN4, P4.run + dt); busy = true;
      if (P4.run >= RUN4) { ctx.busy(false); var r = P4.res;
        if (r.ok) { ctx.result(true, 'Right. ' + P4.n + (P4.n === 1 ? ' storey puts ' : ' storeys put ') + Math.round(r.p) + ' kN/m² on the soil' + (P4.n < 4 ? '; one more would pass 200.' : '.')); ctx.done(3); }
        else if (r.why === 'over') ctx.result(false, 'Too much. ' + Math.round(r.p) + ' kN/m² under the middle pad; the soil takes 200.');
        else ctx.result(false, 'The soil can take more. One more storey fits.'); }
    }
    if (busy) apply4(o); return busy;
  }
  function reset4() { P4.n = 1; P4.w = 8.5; P4.run = -1; P4.res = null; P4.since = 9; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); }

  var FXA = '<p class="fx">1.4 Gk + 1.6 Qk</p><p class="note">dead and live load, no wind</p>';
  var FXB = '<p class="fx">Pu = storeys × 16 m² × floor load</p><p class="fx">soil = Pu ÷ 2.25 m²</p><p class="note">Middle column: half of four beams. Pad 1.5 × 1.5 m</p>';
  var CSS = '#dB .fx{font:italic 600 16px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step button:hover{background:rgba(255,255,255,.12)}.sc-step output{min-width:34px;text-align:center;font-variant-numeric:tabular-nums}' +
    '.al-combo{display:flex;flex-direction:column;gap:4px;border-top:1px solid rgba(255,255,255,.14);padding:8px 0 2px}.al-combo button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff;text-align:left;font-variant-numeric:tabular-nums}.al-combo button:hover{background:rgba(255,255,255,.12)}.al-combo button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.al-u{display:block;text-align:right;opacity:.6;font-size:11px}' +
    '#albars{border-top:1px solid rgba(255,255,255,.14);padding:8px 0 2px;font-size:12.5px}#albars small{display:block;text-align:right;opacity:.6;font-size:11px;margin-top:2px}' +
    '.al-row{display:flex;align-items:center;gap:8px;margin:12px 0 5px}.al-row>span:first-child{width:34px;opacity:.85}' +
    '.al-bar{position:relative;flex:1;height:10px;border-radius:2px;background:rgba(255,255,255,.08)}.al-bar i{position:absolute;left:0;top:0;bottom:0;background:#b4b0a8;border-radius:2px}.al-bar i.over{background:#c9b48a}' +
    '.al-bar em{position:absolute;top:-3px;bottom:-3px;width:0;border-left:1.5px dashed rgba(255,255,255,.8)}' +
    '.al-bar b{position:absolute;right:0;bottom:12px;font-weight:600;font-size:12px;font-variant-numeric:tabular-nums}';
  var STEPS = [
    { apply: function (t) { apply1(t, K.A); }, set: 'A', tools: { fx: FXA } },
    { practice: true, set: 'A', tick: function (dt) { return tick2(dt, K.A); }, controls: controls2, test: test2, reset: reset2, tools: { fx: FXA } },
    { apply: function (t) { apply3(t, K.B); }, set: 'B', wide: true, tools: { fx: FXB } },
    { practice: true, set: 'B', tick: function (dt) { return tick4(dt, K.B); }, controls: controls4, test: test4, reset: reset4, tools: { fx: FXB } }
  ];

  function applyNow() { if (!K) return; var st = STEPS[St.k]; if (!st) return; if (st.apply) st.apply(St.t); else if (St.k === 1) apply2(K.A); else apply4(K.B); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !K) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt)) S.moved();
  }
  function useSet(k) {
    var a = STEPS[k] && STEPS[k].set === 'A'; K.A.g.visible = a; K.B.g.visible = !a;
    if (!a) labels(K.A, 0); else K.A.st.set(function () { return 0; }, [0, 0, 0, 0], 0);
  }
  /* compile every material once with everything shown, so nothing compiles in the middle of a step on a slow PC */
  function warm(g) {
    var hid = [], ren = ctx.renderer();
    g.traverse(function (o) { if (!o.visible) { hid.push(o); o.visible = true; } });
    try { ren.compile(S.scene, S.cam); } catch (e) { console.error(e); }
    hid.forEach(function (o) { o.visible = false; });
  }
  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return ctx.script('lib/bldg.js').then(function () { window.V4Lib.bldg(Lb); return Lb; }); }),
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; Bd = L.bldg; A = window.V4Applying;
        var st = document.createElement('style'); st.id = 'alcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 13 }); S.tick = tick;
        K0site = Bd.site(S.scene, { x0: -26, x1: 26, z0: -24, z1: 16, hole: [-15, 15, 0, 9] }); /* lead review 28 Nov: a real site, quiet and far */
        var gA = new R.Group(), gB = new R.Group(); S.scene.add(gA, gB);
        K = { A: buildA(gA), B: buildB(gB) }; K.A.c = T1(); K.B.c = T3();
        var hook = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['a' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { G: P2.G, Q: P2.Q, c: P2.c, run: P2.run }, p4: { n: P4.n, w: P4.w, u: P4.u, run: P4.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, S: S, K: K, lines: LINES, cues: cues,
          /* QA: set a practice at once (step 2: Gk, Qk, combination; step 4: storeys, floor load), arrived and still */
          set2: function (G, Q, cc) { P2.G = G; P2.Q = Q; P2.c = cc; P2.f = cc >= 0 ? [A.COMBOS[cc].g, A.COMBOS[cc].q] : [1, 1]; P2.sc = 0.02 + (G - 6) * 0.012; P2.n = Q + 1; P2.run = -1; P2.res = null; P2.since = 0; P2.still = 0; St.cam = false; controls2(ctx.controls()); apply2(K.A); S.draw(); },
          set4: function (n, w) { P4.n = n; P4.w = w; P4.u = LV.map(function (y, s) { return s < n ? 1 : 0; }); P4.run = -1; P4.res = null; P4.since = 0; St.cam = false; controls4(ctx.controls()); apply4(K.B); S.draw(); }
        };
        return Promise.all([moversA(gA, K.A), moversB(gB, K.B)]).then(function () { return S.ready; }).then(function () {
          gA.visible = gB.visible = true; warm(S.scene); useSet(0); window.__v4scene = hook;
        });
      });
    },
    enter: function (k) {
      var st = STEPS[k];
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      useSet(k);
      if (k === 0) { K.A.c = T1(); St.T = K.A.c.T; }
      if (k === 2) { K.B.c = T3(); St.T = K.B.c.T; }
      /* a practice starts calm every time it is entered */
      if (k === 1) { P2.G = 8; P2.Q = 5; P2.c = -1; P2.f = [1, 1]; P2.sc = 0.044; P2.n = 6; P2.run = -1; P2.res = null; P2.since = 9; P2.still = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }
      if (k === 3) { P4.n = 1; P4.w = 8.5; P4.u = [1, 0, 0, 0]; P4.run = -1; P4.res = null; P4.since = 9; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); }
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('a' + (k + 1), LINES['a' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) { S.note(''); if (K) labels(K.A, 0); } },
    unmount: function () {
      var s = document.getElementById('alcss'); if (s) s.remove();
      enterId++; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; } K = null;
    }
  });
})();

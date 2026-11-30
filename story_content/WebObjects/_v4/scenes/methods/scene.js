/* BDCBD501 v4, Unit 4, scene "Design methods" (manual Topic 4.2, T L3260-L3313; storyboard fix/v4/STORYBOARD.md, scene 10).
   The limit state method checks two things: the member must not break (ultimate) and must stay fit to use (serviceability)
   (T L3294-L3297, L3309-L3313). A bay: a plastered block wall with a doorway, a cast beam 230 x 350 over it bearing 400 on the
   wall each side, a steel double door under it, two pallets of cement bags on the beam. 2 steps (texts in ../../course.js):
   1 watch: two bays. Left: the load grows past the design load; cracks climb from the soffit, the concrete thins (x ray) and
     the bottom bars stretch, glow and snap, the beam folds and drops onto the door frame. Right: normal load; the beam holds but
     sags (shown larger), fine cracks open under it and the door sticks when a man tries it.
   2 practice: one bay, four cases one after another, each stops on its last frame: (a) bottom bars snap at mid span, (b) a
     slanting break at the support, (c) a sag that jams the door, (d) wide cracks with rust stains. Two buttons. Pass: a and b
     ultimate, c and d serviceability. A wrong answer replays the case once, the camera closer.
   Rules: rules.js. Every step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'design-methods', V4 = window.V4, X = null;
  var L, R, W, S, P, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0, said: -1 }, enterId = 0;
  var LINES = {
    s1a: 'Two limits. Ultimate: it must not break.',
    s1b: 'Serviceability: it must not sag, crack or shake too much.',
    s2: 'Four beams in trouble. For each one, say which limit it has passed.'
  };
  var BY = { y0: 2.4, h: 0.35, b: 0.23, half: 1.6, open: 1.2, wall: 2.1 }; BY.y1 = BY.y0 + BY.h; /* the beam over the doorway */

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : Math.max(1.8, LINES[key].length * 0.062); }
  function beats(keys, acts, tail) { var at = [], t = 0.35; keys.forEach(function (k, i) { at.push(t); t += Math.max(acts[i], dur(k) + 0.45); }); return { keys: keys, at: at, T: t + (tail || 0.4) }; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* a rust stain picture: brown, soft, streaked downward from the top middle (made once) */
  var RUSTT = null;
  function rustTex() {
    /* a soft brown stain, every pixel's alpha computed: widest and strongest at the foot (the soffit), fading upward and sideways */
    if (RUSTT) return RUSTT; var W2 = 32, H2 = 64, c = document.createElement('canvas'); c.width = W2; c.height = H2; var x = c.getContext('2d'), im = x.createImageData(W2, H2), r = rng(7);
    var wob = []; for (var j = 0; j < H2; j++) wob.push(0.8 + 0.4 * r());
    for (var y = 0; y < H2; y++) for (var i = 0; i < W2; i++) {
      var v = y / (H2 - 1), u = (i + 0.5) / W2 - 0.5, sx = (0.12 + 0.22 * v) * wob[y], a = Math.exp(-Math.pow(u / sx, 2)) * Math.pow(v, 0.7), k = 4 * (y * W2 + i);
      im.data[k] = 96; im.data[k + 1] = 62; im.data[k + 2] = 36; im.data[k + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
    }
    x.putImageData(im, 0, 0); RUSTT = new R.CanvasTexture(c); RUSTT.colorSpace = R.SRGBColorSpace; return RUSTT;
  }

  /* =====================================================================================================
     THE BAY: wall, door, beam (whole at rest; two halves on pivots for the bending collapse), cage, pallets, cracks
     ===================================================================================================== */
  function bay(g, xc, key, layersMax) {
    var o = { xc: xc, key: key }, x0 = xc - BY.half, x1 = xc + BY.half, zf = BY.b / 2;
    g.add(P.wall({ x0: xc - BY.wall, x1: xc + BY.wall, ox0: xc - BY.open, ox1: xc + BY.open, h: BY.y0, t: BY.b, mat: L.mat.block() })); /* painted block wall */
    o.door = P.door({ x: xc, w: 2.3, h: 2.28, z: 0, t: BY.b, leaves: 2 }); g.add(o.door.group);
    o.mat = L.mat.concrete({ key: key + '-beam', seed: 1.9, boards: 'x' });
    o.beam = L.mesh(L.geo.block(x0, x1, BY.y0, BY.y1, -zf, zf, { seed: 11, cell: 0.06 }), o.mat); g.add(o.beam);
    /* the two halves for the bending collapse: each on a pivot at its bearing's inner edge, so the middle can drop */
    o.pv = [new R.Group(), new R.Group()]; o.pv[0].position.set(x0 + 0.2, BY.y0, 0); o.pv[1].position.set(x1 - 0.2, BY.y0, 0); g.add(o.pv[0], o.pv[1]);
    /* broken, not sawn: both halves end on the same rough relief (29 Nov) */
    var FR = { axis: 0, at: xc, amp: 0.02, seed: 7 + Math.round(xc * 3) };
    o.halves = [L.mesh(L.force.fracture(L.geo.block(x0, xc, BY.y0, BY.y1, -zf, zf, { seed: 11, cell: 0.02 }), FR), o.mat), L.mesh(L.force.fracture(L.geo.block(xc, x1, BY.y0, BY.y1, -zf, zf, { seed: 11, cell: 0.02 }), FR), o.mat)];
    o.halves.forEach(function (m, i) { m.position.set(-o.pv[i].position.x, -BY.y0, 0); o.pv[i].add(m); m.visible = false; });
    /* the broken faces at mid span: rough dark concrete, seen in the opening V */
    o.bf = [0, 1].map(function (i) { var f = new R.Mesh(L.force.fractureFace(Object.assign({ u0: BY.y0 + 0.003, u1: BY.y1 - 0.003, v0: -zf + 0.003, v1: zf - 0.003, n: i ? -1 : 1, off: 0.0009, cells: 40 }, FR)), L.mat.cutface({ key: 'brk' })); f.position.copy(o.halves[i].position); f.visible = false; o.pv[i].add(f); return f; });
    /* the cage inside (2 T12 bottom, 2 T10 top, T8 stirrups at 200), cut at mid span so each half carries its own steel */
    o.cage = L.geo.cage({ x0: x0, x1: x1, y0: BY.y0, zc: 0, b: BY.b, h: BY.h, cover: 0.025, bot: [2, 12], top: [2, 10], link: 8, s: 0.2, first: x0 + 0.1, cut: xc, key: key + 'c' });
    o.cage.back.position.copy(o.halves[0].position); o.pv[0].add(o.cage.back); o.cage.front.position.copy(o.halves[1].position); o.pv[1].add(o.cage.front);
    o.cage.group.visible = false; g.add(o.cage.group); o.cage.back.visible = o.cage.front.visible = false;
    o.cage.ends.forEach(function (e) { e.visible = false; });
    /* the bottom bars show their strain only near mid span, where they yield */
    o.cage.bars.forEach(function (b) { if (!b.bottom) return; b.mesh.geometry = b.mesh.geometry.clone(); var bx = b.mesh.position.x; L.force.field(b.mesh, function (x, yl) { return Math.exp(-Math.pow((bx + yl - xc) / 0.45, 2)); }); });
    /* the stretched length of each bottom bar across the opening crack: necks, glows, then snaps */
    o.neck = o.cage.zb.map(function (z) {
      var m = new R.Mesh(L.geo.bar(12, 1), L.mat.rust({ key: key + '-neck' })); m.rotation.z = -Math.PI / 2; m.visible = false; g.add(m);
      L.force.field(m, function () { return 1; }); return { m: m, z: z };
    });
    o.neckMat = o.neck[0].m.material;
    /* the yielding length of each bottom bar glows dull orange while it stretches (the left half carries it) */
    o.glowMat = new R.MeshBasicMaterial({ color: 0xc8742c, transparent: true, opacity: 0, depthWrite: false, blending: R.AdditiveBlending });
    o.glow = o.cage.zb.map(function (z) { var m = new R.Mesh(new R.CylinderGeometry(0.011, 0.011, 0.8, 12, 1, true).rotateZ(Math.PI / 2), o.glowMat); m.position.set(xc - o.pv[0].position.x - 0.4, o.cage.yb - BY.y0, z); m.renderOrder = 7; m.visible = false; o.pv[0].add(m);
      var m2 = m.clone(); m2.position.x = xc - o.pv[1].position.x + 0.4; o.pv[1].add(m2); return [m, m2]; });
    /* cracks on the front face: hairlines that climb from the soffit, each half carries its own */
    o.cr = []; var r = rng(31 + Math.round(xc * 10));
    for (var i = 0; i < 7; i++) {
      var u = (i - 3) / 3, x = xc + u * 0.75 + (r() - 0.5) * 0.12, side = x < xc ? 0 : 1, ht = BY.h * (i === 3 ? 0.78 : (0.62 - 0.3 * Math.abs(u)) * (0.7 + 0.4 * r()));
      var pl = { o: V(x0, BY.y0, zf + 0.0015), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) };
      var c = L.force.crack({ plane: pl, from: [x - x0, 0.002], angle: Math.PI / 2 - Math.sign(u) * 0.2 * Math.abs(u), length: ht, width: i === 3 ? 0.004 : 0.0022, branches: ht > 0.12 ? 1 : 0, wander: 0.7, seed: 50 + i });
      c.userData.t0 = i === 3 ? 0 : 0.15 + 0.5 * Math.abs(u) + 0.1 * r(); c.userData.side = side;
      c.position.copy(o.halves[side].position); o.pv[side].add(c); o.cr.push(c);
    }
    /* the same hairlines for the sag case, on the whole beam */
    o.hair = []; for (var j = 0; j < 4; j++) { var hx = xc + (j - 1.5) * 0.42 + (r() - 0.5) * 0.08;
      var hc = L.force.crack({ plane: { o: V(x0, BY.y0, zf + 0.0015), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [hx - x0, 0.002], angle: Math.PI / 2, length: BY.h * (0.28 + 0.12 * r()), width: 0.0012, branches: 0, wander: 0.8, seed: 80 + j });
      g.add(hc); o.hair.push(hc); }
    /* wide cracks with rust bleeding from them (durability) */
    o.wide = []; o.rust = [];
    var rm = new R.MeshStandardMaterial({ map: rustTex(), color: 0xb89c84, transparent: true, depthWrite: false, roughness: 0.9, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 });
    o.rustMat = rm;
    for (var k = 0; k < 4; k++) { var wx = xc + (k - 1.5) * 0.5 + (r() - 0.5) * 0.1;
      var wc = L.force.crack({ plane: { o: V(x0, BY.y0, zf + 0.0016), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [wx - x0, 0.002], angle: Math.PI / 2 + (r() - 0.5) * 0.2, length: BY.h * (0.45 + 0.2 * r()), width: 0.0042, branches: 1, wander: 0.8, seed: 90 + k });
      g.add(wc); o.wide.push(wc);
      /* the stain sits on the crack itself: centred on its drawn line, from the soffit to half its height */
      wc.geometry.computeBoundingBox(); var cb = wc.geometry.boundingBox, cx = (cb.min.x + cb.max.x) / 2, chh = Math.max(0.08, cb.max.y - BY.y0);
      var st = new R.Mesh(new R.PlaneGeometry(0.07, chh * 0.7), rm); st.position.set(wx * 0.7 + cx * 0.3, BY.y0 + chh * 0.35, zf + 0.0012); /* on the crack's foot */ st.renderOrder = 3; g.add(st); o.rust.push(st);
      /* the soffit: the stain spreads under the crack too */
      var s2 = new R.Mesh(new R.PlaneGeometry(0.07, 0.1), rm); s2.rotation.x = Math.PI / 2; s2.position.set(wx, BY.y0 - 0.0012, 0.02); s2.renderOrder = 3; g.add(s2); o.rust.push(s2); }
    /* the shear break near the left bearing: one slanting crack from the soffit up toward the load */
    var xs = x0 + 0.4 + 0.25;
    o.shx = xs; o.shc = L.force.crack({ plane: { o: V(x0, BY.y0, zf + 0.0016), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [xs - x0, 0.003], angle: 0.68, length: 0.52, width: 0.009, branches: 1, wander: 0.35, seed: 12 });
    g.add(o.shc);
    /* and the splitting crack along the bottom bars, from its foot toward the support */
    o.shs = L.force.crack({ plane: { o: V(x0, BY.y0, zf + 0.0016), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [xs - x0, 0.042], angle: Math.PI + 0.03, length: 0.42, width: 0.005, branches: 0, wander: 0.25, seed: 13 }); g.add(o.shs);
    /* the load: two pallets of cement on the beam */
    o.pal = [P.pallet({ seed: 2, layers: layersMax || 10 }), P.pallet({ seed: 5, layers: layersMax || 10 })];
    o.pal.forEach(function (p, i) { p.position.set(xc + (i ? 0.66 : -0.66), BY.y1, 0); p.userData.x = p.position.x; p.stack(10); g.add(p); });
    /* the rest line of the soffit, dotted, for the sag (shown larger) */
    o.rest = P.dashed([[x0 + 0.4, BY.y0, zf + 0.02], [x1 - 0.4, BY.y0, zf + 0.02]], { dash: 0.04, gap: 0.03 }); g.add(o.rest);
    o.zf = zf; o.x0 = x0; o.x1 = x1;
    return o;
  }
  function person(o, g, x) { W.person('man_casual').then(function (p) { if (!S) return; p.position.set(x, 0, 0.62); p.rotation.y = Math.PI; o.man = p; g.add(p); S.moved(); }).catch(function () {}); }

  /* back to rest */
  function rest(o) {
    o.beam.visible = true; P.bend(o.beam, null); o.halves.forEach(function (m) { m.visible = false; }); o.bf.forEach(function (f) { f.visible = false; }); o.pv.forEach(function (p) { p.rotation.z = 0; }); o.pv[0].position.x = o.x0 + 0.2; o.pv[1].position.x = o.x1 - 0.2; o.cage.ends.forEach(function (e) { e.visible = false; });
    o.cage.back.visible = o.cage.front.visible = false; o.neck.forEach(function (n) { n.m.visible = false; });
    L.view.xray([o.beam].concat(o.halves), 0);
    o.cr.concat(o.hair, o.wide, [o.shc, o.shs]).forEach(function (c) { c.grow(0); });
    o.rustMat.opacity = 0; o.rest.fade(0); o.glowMat.opacity = 0; o.glow.forEach(function (p) { p[0].visible = p[1].visible = false; }); o.door.head.position.y = 2.28 + 0.025; o.door.head.scale.y = 1; o.door.leaves.forEach(function (l) { l.rotation.y = 0; });
    o.pal.forEach(function (p) { p.position.set(p.userData.x, BY.y1, 0); p.rotation.z = 0; p.stack(10); });
  }
  /* the height of the soffit drop at x for a mid span sag s (m) */
  function sagAt(o, x, s) { return s * L.force.sag(x - o.xc, BY.half - 0.2); }

  /* ---------- the four events, each a function of its own time u (s) ---------- */
  /* (a) bending collapse: load grows (left bay of step 1 only), hairlines climb, x ray, bars stretch and glow, snap, the beam folds onto the door head */
  function evBend(o, u, grow) {
    var t0 = grow ? 2.6 : 0.2; /* with a growing load: 10 to 16 layers first */
    if (grow) o.pal.forEach(function (p) { p.stack(10 + 6 * sm(u, 0.2, 2.6)); });
    var cr = sm(u, t0, t0 + 1.4), xr = 0.6 * sm(u, t0 + 0.9, t0 + 1.4) * (1 - sm(u, t0 + 3.4, t0 + 4.0));
    var th = 0.05 * sm(u, t0 + 1.4, t0 + 2.6) + 0.035 * sm(u, t0 + 2.5, t0 + 2.9) * (1 - 0.0);   /* fold angle: slow while the bars yield, then a drop when they snap */
    var broken = u > t0 + 0.5;
    o.beam.visible = !broken; o.halves.forEach(function (m) { m.visible = broken; }); if (L.sfx) L.sfx.edge(o.key + '-break', broken, 'break', 0.8); o.bf.forEach(function (f) { f.visible = broken && xr < 0.2; });
    o.cage.back.visible = o.cage.front.visible = broken && xr > 0.01;
    L.view.xray(o.halves, xr);
    o.pv[0].rotation.z = -th; o.pv[1].rotation.z = th;
    /* each half also slides out on its bearing by th * h, so the top stays closed and the V opens at the bottom */
    o.pv[0].position.x = o.x0 + 0.2 - th * BY.h; o.pv[1].position.x = o.x1 - 0.2 + th * BY.h;
    o.cage.ends.forEach(function (e) { e.visible = broken && xr > 0.01 && u > t0 + 2.45; }); /* the parted bar ends */
    o.cr.forEach(function (c) { c.grow(cl((cr - c.userData.t0) / Math.max(0.05, 1 - c.userData.t0))); });
    /* the bars across the crack: from the end of the left bar to the end of the right bar */
    var snap = u > t0 + 2.45, y = o.cage.yb;
    o.neck.forEach(function (n) {
      var pa = pt(o, 0, o.xc, y, n.z), pb = pt(o, 1, o.xc, y, n.z), d = pa.distanceTo(pb);
      n.m.visible = broken && xr > 0.01 && !snap && d > 0.002;
      if (n.m.visible) { n.m.position.copy(pa); n.m.scale.set(1 - 0.45 * sm(u, t0 + 1.8, t0 + 2.4), d, 1 - 0.45 * sm(u, t0 + 1.8, t0 + 2.4)); }
    });
    L.force.show(o.neckMat, sm(u, t0 + 1.2, t0 + 1.8));
    var gl = broken && xr > 0.01 ? 0.6 * sm(u, t0 + 1.2, t0 + 1.8) * (snap ? 1 - sm(u, t0 + 2.45, t0 + 3.2) : 1) : 0; o.glowMat.opacity = gl; o.glow.forEach(function (p) { p[0].visible = p[1].visible = gl > 0.01; });
    L.force.show([o.cage.mats.bot], 0.8 * sm(u, t0 + 1.2, t0 + 1.8) * (snap ? 0.6 : 1));
    /* the door frame head takes the beam when it drops */
    var drop = th * (BY.half - 0.2), lift = Math.max(0, drop - 0.072); o.door.head.position.y = 2.28 + 0.025 - lift;
    o.pal.forEach(function (p, i) { var px = p.userData.x, arm = Math.abs(px - (i ? o.x1 - 0.2 : o.x0 + 0.2)); p.position.y = BY.y1 - th * arm; p.rotation.z = i ? th : -th; });
    return { xr: xr };
  }
  function pt(o, side, x, y, z) { var p = V(x - o.pv[side].position.x, y - BY.y0, z), c = Math.cos(o.pv[side].rotation.z), s = Math.sin(o.pv[side].rotation.z); return V(o.pv[side].position.x + p.x * c - p.y * s, BY.y0 + p.x * s + p.y * c, z); }
  /* (b) shear: hairlines near the support, then one slanting crack shoots up, the span beyond it drops at that end */
  function evShear(o, u) {
    var c = sm(u, 0.4, 0.9), dr = 0.075 * sm(u, 0.9, 1.25);
    o.shc.grow(c); o.shs.grow(sm(u, 0.95, 1.3));
    var xs = o.shx, xr = o.x1 - 0.2, k = Math.tan(0.68);
    P.bend(o.beam, dr > 0 ? function (x, y) { var xl = xs + (y - BY.y0) / k; return [0, x > xl ? -dr * cl((xr - x) / (xr - xl)) : 0, 0]; } : null);
    var p0 = o.pal[0], p1 = o.pal[1];
    p0.position.y = BY.y1 - dr * cl((xr - p0.userData.x) / (xr - xs - 0.25)); p1.position.y = BY.y1 - dr * cl((xr - p1.userData.x) / (xr - xs - 0.25));
  }
  /* (c) sag: the beam sags (shown larger), the door head with it, fine cracks under mid span, the man tries the door: it sticks */
  function evSag(o, u, man) {
    var s = 0.065 * sm(u, 0.2, 1.8);
    P.bend(o.beam, s > 0 ? function (x) { return [0, -sagAt(o, x, s), 0]; } : null);
    o.rest.fade(sm(u, 0.2, 0.6)); o.hair.forEach(function (c, i) { c.grow(sm(u, 1.2 + 0.12 * i, 2.0 + 0.12 * i)); });
    o.door.head.position.y = 2.28 + 0.025 - Math.max(0, s - 0.03); o.pal.forEach(function (p) { p.position.y = BY.y1 - sagAt(o, p.userData.x, s); });
    /* he pushes: the leaf moves a hair, catches at the head, judders back */
    var tp = man || 2.3, push = sm(u, tp, tp + 0.35) * (1 - sm(u, tp + 0.9, tp + 1.3)), jud = u > tp + 0.35 && u < tp + 0.9 ? 0.4 * Math.sin((u - tp) * 60) * (1 - (u - tp - 0.35) / 0.55) : 0;
    o.door.leaves[1].rotation.y = -0.035 * push + 0.004 * jud;
    return s;
  }
  /* (d) wide cracks with rust stains bleeding from them */
  function evRust(o, u) { o.wide.forEach(function (c, i) { c.grow(sm(u, 0.2 + 0.15 * i, 1.1 + 0.15 * i)); }); o.rustMat.opacity = 0.85 * sm(u, 1.2, 2.6); }

  /* =====================================================================================================
     STEP 1: two bays
     ===================================================================================================== */
  function build1(g) {
    var o = { A: bay(g, -2.45, 'm1a', 16), B: bay(g, 2.45, 'm1b') }; person(o.B, g, 2.45 + 0.55);
    o.bt = beats(['s1a', 's1b'], [7.6, 6.6], 1.0); return o;
  }
  function apply1(t, o) {
    var tb = o.bt.at[1];
    S.path([{ t: 0, p: [0.9, 3.0, 11.6], q: [0, 2.2, 0] }, { t: o.bt.at[0] + 5.5, p: [-1.7, 3.75, 7.9], q: [-2.4, 2.85, 0], mv: 4.5 } /* closer and a little above while the beam breaks: the beam in the middle of the frame, not the door (small visual points, 28 Nov) */, { t: tb + 2.2, p: [3.0, 2.5, 8.2], q: [2.3, 2.1, 0], mv: 2.4 }, { t: o.bt.T - 0.2, p: [0.9, 3.0, 11.6], q: [0, 2.2, 0], mv: 2.2 }], t);
    rest(o.A); rest(o.B);
    evBend(o.A, t - 0.2, true);
    var s = evSag(o.B, t - tb, 3.4); S.note(s > 0.005 ? 'Shown larger' : '');
  }

  /* =====================================================================================================
     STEP 2: one bay, four cases
     ===================================================================================================== */
  var CASES = ['bend', 'shear', 'sag', 'rust'], P2 = { i: 0, u: 0, phase: 'play', close: false, ok: [], msg: '' }, PLAY = [4.6, 2.2, 4.3, 3.0];
  function build2(g) { var o = bay(g, 0, 'm2'); person(o, g, 0.55); o.tgt = L.view.target(3.26, BY.h + 0.04, BY.b + 0.04); o.tgt.position.set(0, BY.y0 + BY.h / 2 - 0.02, 0); g.add(o.tgt); return o; } /* the green target: the beam in question, while the answer is asked */
  function show2(o) {
    rest(o); var c = CASES[P2.i], u = P2.u;
    if (c === 'bend') evBend(o, u, false); else if (c === 'shear') evShear(o, u); else if (c === 'sag') { var s = evSag(o, u, 2.5); S.note(s > 0.005 ? 'Shown larger' : ''); } else evRust(o, u);
    if (c !== 'sag') S.note('');
    if (o.man) o.man.visible = c === 'sag';
    if (o.tgt) o.tgt.visible = P2.phase === 'ask';
    var far = { bend: [[0.5, 2.35, 5.4], [0, 2.5, 0]], shear: [[0.0, 2.3, 4.4], [-0.45, 2.5, 0]], sag: [[0.6, 2.3, 6.0], [0.1, 1.95, 0]], rust: [[0.3, 2.3, 3.6], [0, 2.5, 0]] }, near = { bend: [0.4, 2.75, 3.2], shear: [-0.6, 2.7, 2.3], sag: [0.5, 2.2, 4.2], rust: [0.3, 2.45, 2.2] }, nq = { bend: [0, 2.5, 0], shear: [-0.95, 2.55, 0], sag: [0.1, 1.9, 0], rust: [0, 2.45, 0] };
    if (!St.cam) S.path(P2.close ? [{ t: 0, p: near[c], q: nq[c] }] : [{ t: 0, p: far[c][0], q: far[c][1] }], 0);
    var el = document.getElementById('m2n'); if (el) el.textContent = (P2.i + 1) + ' of 4';
    var b = document.querySelectorAll('#m2b button'); b.forEach(function (x) { x.disabled = P2.phase !== 'ask'; });
    L.moved();
  }
  function controls2(el) {
    var bt = [['ult', 'Ultimate'], ['ser', 'Serviceability']].map(function (b) { return '<button data-a="' + b[0] + '">' + b[1] + '</button>'; }).join('');
    el.innerHTML = '<div class="sc-row"><span id="m2n">' + (P2.i + 1) + ' of 4</span><span class="sc-chips" id="m2b">' + bt + '</span></div>';
    el.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () { answer(b.dataset.a); }); });
    if (G[1]) show2(G[1].o);
  }
  function answer(a) {
    if (P2.phase !== 'ask') return; var r = X.check(CASES[P2.i], a);
    if (r.ok) {
      P2.ok[P2.i] = true; P2.close = false;
      if (P2.i === 3) { P2.phase = 'done'; ctx.result(true, 'All four sorted. ' + r.why); ctx.done(1); }
      else { ctx.result(true, r.why); P2.phase = 'next'; P2.wait = 1.6; }
    } else { ctx.result(false, r.why + ' Look again.'); P2.phase = 'play'; P2.u = 0; P2.close = true; }
    if (G[1]) show2(G[1].o);
  }
  function tick2(dt, o) {
    if (P2.phase === 'play') { P2.u += dt; if (P2.u >= PLAY[P2.i]) { P2.u = PLAY[P2.i]; P2.phase = 'ask'; } show2(o); return true; }
    if (P2.phase === 'next') { P2.wait -= dt; if (P2.wait <= 0) { P2.i++; P2.u = 0; P2.phase = 'play'; ctx.result(null); } show2(o); return true; }
    return false;
  }
  function reset2() { P2.i = 0; P2.u = 0; P2.phase = 'play'; P2.close = false; P2.ok = []; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  var FX = '<p class="note">Ultimate: strength. Bending, shear.</p><p class="note">Serviceability: use. Sag, cracks, vibration.</p><p class="fx">1.4 <i>G</i><sub>k</sub> + 1.6 <i>Q</i><sub>k</sub></p><p class="note">the ultimate load; serviceability checks use the load as it is</p>';
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:6px 9px;font-size:13px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button:disabled{opacity:.4;cursor:default}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX } },
    { build: build2, key: 's2', practice: true, enter: show2, tick: tick2, controls: controls2, reset: reset2, tools: { fx: FX } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing) {
      var B = G[St.k].o.bt;
      if (B) for (var i = St.said + 1; i < B.keys.length; i++) if (St.t >= B.at[i] - 0.001) { St.said = i; ctx.say(B.keys[i], LINES[B.keys[i]]); }
      if (dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; ctx.done(St.k); } applyNow(); S.moved(); }
    }
    if (st.tick && St.go && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib(), ctx.script(ctx.base + 'rules.js'), ctx.script(ctx.base + '../../lib/parts.js')];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Methods;
        var st = document.createElement('style'); st.id = 'mcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 7 }); S.tick = tick; P = L.props.dress(window.V4Parts(L, S)); S.scene.add(P.hall(-3.0));
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); var B = G[St.k] && G[St.k].o.bt; if (B) { var bi = 0; B.at.forEach(function (a, i) { if (St.t >= a) bi = i; }); ctx.caption(LINES[B.keys[bi]]); } return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { i: P2.i, phase: P2.phase, u: +P2.u.toFixed(2) } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          /* QA: show case i (0 to 3) at its time u, phase 'ask' so the answer buttons work */
          set2: function (i, u, close) { St.cam = false; P2.i = i; P2.u = u == null ? PLAY[i] : u; P2.phase = 'ask'; P2.close = !!close; controls2(ctx.controls()); if (G[1]) show2(G[1].o); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.said = -1; St.T = 0; St.cam = false; St.go = false;
      if (!st) { S.hold(false); S.draw(); return; }
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; var B = G[k].o.bt; St.T = st.practice || !B ? 0 : B.T;
      if (k === 1) { P2.i = 0; P2.u = 0; P2.phase = 'play'; P2.close = false; P2.ok = []; }
      if (st.practice) { ctx.result(null); ctx.busy(false); } /* a step entered again starts calm */
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; St.go = true; applyNow(); S.draw();
        if (st.practice) ctx.say(st.key, LINES[st.key]); else if (B) { St.said = 0; ctx.say(B.keys[0], LINES[B.keys[0]]); }
      });
    },
    leave: function () { enterId++; if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('mcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (RUSTT) { RUSTT.dispose(); RUSTT = null; }
      if (S) { S.dispose(); S = null; }
    }
  });
})();

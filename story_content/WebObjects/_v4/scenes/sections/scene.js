/* BDCBD501 v4, Unit 1, scene "Member sections" (manual Topic 1.2, T L785-L1043; storyboard fix/v4/STORYBOARD.md, scene 1).
   The beam of Figure 12 (image29): 230 wide, 550 deep, 2 T25 bottom, 2 T12 top, T8 stirrups at 150, cover 25, resting on two
   column heads in the workshop. 4 steps (texts in ../../course.js):
   1 watch: cut along its length, the front slides away, the cage inside shows (ref 16, ref 18)
   2 watch: cut across on a stirrup, the face turns square on, b, h, d and the cover draw beside it (image29)
   3 practice: set the cover; d follows live. Test: thin lets rust reach the steel and the corner spalls; thick loses depth
   4 practice: pick the bottom bars. Test: too wide and the stones jam above the bars (honeycomb); too little steel shows in the bars
   Numbers: rules.js on calc.js (fix/designlab/calc.mjs), tested by fix/v4/sections.test.mjs.
   Every step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'member-sections', V4 = window.V4, X = null;
  var L, R, W, S, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'Cut the beam along its length. Inside is a cage: bars along it, stirrups around them.',
    s2: 'Cut across. Width b, depth h, and d: from the top down to the middle of the bottom bars.',
    s3: 'Cover protects the steel from rust and fire. More cover means less depth d.',
    s4: 'Bars need a gap so the stones can pass. Pick bars that fit the width.'
  };
  var MM = 0.001, B = { x0: -1.75, x1: 1.75, y0: 1.0, b: 0.23, h: 0.55, lk: 0.008 }; B.y1 = B.y0 + B.h; B.yc = B.y0 + B.h / 2;
  var FIRST = -0.15 * 11; /* stirrups at 150 from x = -1.65, so one lands exactly on the cross cut at x = 0 */

  /* ---------- small helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  /* the time a word is spoken in a clip (the clip starts with the step) */
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0] + 0.1; return dflt; }
  function fmt(v) { return (Math.round(v * 10) / 10).toString(); }
  function cyl(r, len, mat, seg) { return L.mesh(new R.CylinderGeometry(r, r, len, seg || 20), mat); }
  function lines(pts, dashed) {
    var g = new R.BufferGeometry().setFromPoints(pts.map(function (p) { return V(p[0], p[1], p[2]); }));
    var m = dashed ? new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.012, gapSize: 0.009, transparent: true, opacity: 0 }) : new R.LineBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0 });
    var l = new R.LineSegments(g, m); if (dashed) l.computeLineDistances(); l.visible = false; l.renderOrder = 8;
    l.fade = function (a) { m.opacity = 0.85 * cl(a); l.visible = a > 0.01; return l; }; return l;
  }
  /* steps 2 to 4 are built with the cut face toward +x and then mirrored, so the face looks toward the sun (front left) */
  function mirror(g) { g.scale.x = -1; }
  function beamBox() { return new R.Box3(V(B.x0, B.y0, -B.b / 2), V(B.x1, B.y1, B.b / 2)); }

  /* two column heads, 300 x 300, the beam bears on them */
  function columns(g, which) {
    var cm = L.mat.concrete({ key: 'col', seed: 2.4 });
    [-1, 1].forEach(function (sx) { if (which === 'left' && sx > 0) return; g.add(L.mesh(L.geo.block(sx * 1.6 - 0.15, sx * 1.6 + 0.15, 0, B.y0, -0.15, 0.15, { seed: 40 + sx, cell: 0.08 }), cm)); });
  }
  /* a steel prop under the beam near the cut, so the cut piece never floats: base plate, outer tube, collar, pin, inner tube, head */
  function prop(g, x) {
    /* galvanised outer tube (dull, mottled zinc), a thinner inner tube, the threaded collar with its handle, the pin through the
       inner tube's holes, square base and head plates with bolt holes: a builder's steel site prop */
    var gal = L.mat.paint(0x9a9e9f, { key: 'galv', rough: 0.58, scale: 0.6 }), inner = L.mat.paint(0x8c9193, { key: 'galvi', rough: 0.5, scale: 0.5 }), dk = L.mat.dark(), top = B.y0, ho = 0.62;
    var o1 = cyl(0.03, ho, gal, 18); o1.position.set(x, 0.01 + ho / 2, 0); g.add(o1);
    var ih = top - ho - 0.012; var i1 = cyl(0.024, ih, inner, 16); i1.position.set(x, ho + ih / 2, 0); g.add(i1);
    /* the threaded sleeve at the top of the outer tube and the collar nut with two lugs and a handle */
    var th = cyl(0.033, 0.12, L.mat.mill({ key: 'pthr', scale: 0.15 }), 18); th.position.set(x, ho - 0.06, 0); g.add(th);
    var c1 = cyl(0.045, 0.05, gal, 10); c1.position.set(x, ho + 0.005, 0); g.add(c1);
    var hd = cyl(0.008, 0.16, gal, 8); hd.rotation.z = Math.PI / 2; hd.position.set(x + 0.1, ho + 0.005, 0); g.add(hd);
    var pin = cyl(0.007, 0.15, dk, 8); pin.rotation.x = Math.PI / 2; pin.position.set(x, ho + 0.06, 0); g.add(pin);
    [ho + 0.2, ho + 0.32].forEach(function (y) { var hole = cyl(0.0075, 0.05, dk, 8); hole.rotation.x = Math.PI / 2; hole.position.set(x, y, 0); g.add(hole); });
    [0.005, top - 0.005].forEach(function (y) { var p = L.mesh(new R.BoxGeometry(0.15, 0.01, 0.15), gal); p.position.set(x, y, 0); g.add(p); });
  }

  /* =====================================================================================================
     STEP 1: cut along the length (ref 16, ref 18). The cut runs through the bottom bars' centres, so the kept piece has the
     beam's whole outline and the cage sits inside it with the cover all round; the stirrup legs stand just in front of the face.
     ===================================================================================================== */
  function build1(g) {
    var o = {}, zc = B.b / 2 - 0.025 - B.lk - 0.0125; columns(g);
    o.split = L.view.split(beamBox(), { parent: g, axis: 'z', dir: 1, at: zc, gap: 0.6, key: 's1', seed: 3, cell: 0.07 });
    o.cage = L.geo.cage({ x0: B.x0, x1: B.x1, y0: B.y0, zc: 0, b: B.b, h: B.h, cover: 0.025, bot: [2, 25], top: [2, 12], link: 8, s: 0.15, first: FIRST, key: 's1c' }); g.add(o.cage.group);
    o.saw = lines([[B.x0, B.y1 + 0.001, zc], [B.x1, B.y1 + 0.001, zc], [B.x1 + 0.001, B.y1, zc], [B.x1 + 0.001, B.y0, zc]]); g.add(o.saw);
    o.T = Math.max(13, dur('s1') + 3.5); o.tIn = wt('s1', 'inside', 2.4);
    return o;
  }
  function apply1(t, o) {
    var tO = 1.2, T = o.T, tP = Math.max(tO + 3.4, o.tIn + 1.2);
    S.path([{ t: 0, p: [2.5, 2.95, 3.9], q: [0.2, 1.1, 0] }, { t: tP, p: [2.2, 2.3, 2.3], q: [0.55, 1.2, 0], mv: tP - tO }, { t: T - 0.2, p: [-0.3, 2.15, 1.45], q: [-1.15, 1.2, 0], mv: T - 0.2 - tP }], t); /* from above: the top face and the kept half's thickness are seen (lead review 28 Nov) */
    var u = sm(t, tO, tO + 2.6); if (o._u !== u) { o._u = u; o.split.open(u); }
    o.saw.fade(sm(t, 0.25, 0.7) * (1 - sm(t, tO + 0.2, tO + 0.7)));
    /* during the pass the kept half thins for a moment (x ray), so the whole cage shows: both rows of bars, every stirrup round them */
    var xa = 0.8 * sm(t, tP + 0.6, tP + 1.8) * (1 - sm(t, T - 3.2, T - 1.8)); if (o._xa !== xa) { o._xa = xa; L.view.xray([o.split.back, o.split.face], xa); }
  }

  /* =====================================================================================================
     STEP 2: cut across on a stirrup (image29). The near piece slides away along the axis and goes; the camera turns to face the
     cut square on; b, h, d (to the bar centres) and the cover draw beside the face, each on its word.
     ===================================================================================================== */
  function dims(g) { return { B: L.view.dim(S, { parent: g }), H: L.view.dim(S, { parent: g }), D: L.view.dim(S, { parent: g }), C: L.view.dim(S, { parent: g }) }; }
  function build2(g) {
    var o = {}; mirror(g); columns(g); prop(g, -0.32);
    o.split = L.view.split(beamBox(), { parent: g, axis: 'x', dir: 1, at: 0, gap: 0.45, key: 's2', seed: 4, cell: 0.07 });
    o.cage = L.geo.cage({ x0: B.x0, x1: B.x1, y0: B.y0, zc: 0, b: B.b, h: B.h, cover: 0.025, bot: [2, 25], top: [2, 12], link: 8, s: 0.15, first: FIRST, cut: 0, key: 's2c' }); g.add(o.cage.group);
    o.saw = lines([[0, B.y1 + 0.001, -B.b / 2], [0, B.y1 + 0.001, B.b / 2], [0, B.y1, B.b / 2 + 0.001], [0, B.y0, B.b / 2 + 0.001]]); g.add(o.saw);
    o.d = dims(g); o.T = Math.max(11, dur('s2') + 4.0);
    o.tb = wt('s2', 'b', 2.2); o.th = wt('s2', 'h', 2.9); o.td = wt('s2', 'd', 3.6); o.tbar = wt('s2', 'bars', 6.0);
    return o;
  }
  var PX = 0.004; /* dimension lines a hair in front of the face */
  function apply2(t, o) {
    var tO = 0.9, T = o.T, yb = o.cage.yb, dd = X.d(25);
    S.path([{ t: 0, p: [-2.05, 2.1, 2.45], q: [0.0, 1.2, 0] }, { t: tO + 2.4, p: [-1.45, 1.62, 0.62], q: [0.14, 1.22, -0.05], mv: 1.7 }], t); /* the face a little from the side and above: the beam recedes behind it */
    var u = sm(t, tO, tO + 1.3), e2 = u * u * (3 - 2 * u), f = 1 - Math.max(0, (e2 - 0.8) / 0.2);
    if (o._u !== u) { o._u = u; o.split.open(u); o.cage.front.position.x = 0.45 * e2; o.cage.fadeFront(f); }
    o.saw.fade(sm(t, 0.2, 0.55) * (1 - sm(t, tO + 0.05, tO + 0.4)));
    var aB = sm(t, o.tb, o.tb + 0.4), aH = sm(t, o.th, o.th + 0.4), gD = sm(t, o.td, o.tbar + 0.2), aC = sm(t, o.tbar + 1.0, o.tbar + 1.4);
    o.d.B.set(V(PX, B.y1, B.b / 2), V(PX, B.y1, -B.b / 2), V(0, 0.06, 0)).text('<i>b</i> = 230 mm').show(aB);
    o.d.H.set(V(PX, B.y0, B.b / 2), V(PX, B.y1, B.b / 2), V(0, 0, 0.075)).text('<i>h</i> = 550 mm').show(aH);
    o.d.D.set(V(PX, B.y1, -B.b / 2), V(PX, B.y1 - (B.y1 - yb) * Math.max(0.02, gD), -B.b / 2), V(0, 0, -0.075)).text(gD > 0.98 ? '<i>d</i> = ' + fmt(dd) + ' mm' : '<i>d</i>').show(sm(t, o.td, o.td + 0.3));
    o.d.C.set(V(PX, B.y0, -B.b / 2), V(PX, B.y0, -B.b / 2 + 0.025), V(0, -0.045, 0)).text('cover 25 mm').show(aC);
  }

  /* =====================================================================================================
     STEPS 3 and 4: the cut face square on (the piece left of the cut on its column and a prop). The cage at the face is
     rebuilt from the learner's numbers: bar ends sawn bright, the stirrup on the cut half in the face.
     ===================================================================================================== */
  function buildFace(g, key) {
    var o = { key: key, grp: g }; mirror(g); columns(g, 'left'); prop(g, -0.32);
    o.split = L.view.split(beamBox(), { parent: g, axis: 'x', dir: 1, at: 0, gap: 0.45, key: key, seed: 4, cell: 0.07 }); o.split.open(1);
    o.fu = o.split.face.material.userData.u; o.cg = new R.Group(); g.add(o.cg);
    o.mb = L.mat.rust({ key: key + 'b' }); o.mt = L.mat.rust({ key: key + 't', seed: 3 }); o.ml = L.mat.rust({ key: key + 'l', seed: 5 });
    o.dD = L.view.dim(S, { parent: g });
    o.endM = new R.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.48, metalness: 0.7, envMapIntensity: 0.7, vertexColors: true }); o.endC = o.endM.color.clone();
    return o;
  }
  function faceCage(o, cover, n, dia) {
    var k = cover + ':' + n + ':' + dia; if (o.ck === k) return false; o.ck = k;
    o.cg.children.slice().forEach(function (m) { o.cg.remove(m); if (m.geometry && !m.userData.cached) m.geometry.dispose(); });
    var cv = cover * MM, rb = dia * MM / 2, yb = B.y0 + cv + B.lk + rb, half = B.b / 2 - cv - B.lk - rb, yt = B.y1 - cv - B.lk - 0.006, ht = B.b / 2 - cv - B.lk - 0.006, zs = [], br = L.mat.sawn();
    for (var i = 0; i < n; i++) zs.push(n === 1 ? 0 : -half + 2 * half * i / (n - 1));
    o.bars = [];
    function stub(y, z, d, m, bottom) {
      var b = L.geo.rebar(V(-0.45, y, z), V(0, y, z), d, { material: m });
      if (bottom) { b.geometry = b.geometry.clone(); L.force.field(b, function () { return 1; }); o.bars.push(b); } else b.userData.cached = true;
      o.cg.add(b); var e = new R.Mesh(L.geo.barEnd(d), bottom ? o.endM : br); e.userData.cached = true; e.rotation.y = Math.PI / 2; e.position.set(0.0004, y, z); o.cg.add(e);
    }
    zs.forEach(function (z) { stub(yb, z, dia, o.mb, true); }); [-ht, ht].forEach(function (z) { stub(yt, z, 12, o.mt, false); });
    var l = L.geo.stirrup(B.b - 2 * cv - B.lk, B.h - 2 * cv - B.lk, 8, { material: o.ml }); l.rotation.y = Math.PI / 2; l.position.set(0.009, B.yc, 0); o.cg.add(l); /* whole, just in front of the face */
    o.yb = yb; o.zs = zs; o.rb = rb; o.cv = cv; L.moved(); return true;
  }
  function setRing(o, w, h, t, y) {
    if (o.ring) { o.ring.parent.remove(o.ring); o.ring.children.forEach(function (m) { m.geometry.dispose(); }); }
    o.ring = L.view.ring(w, h, t); o.ring.rotation.y = Math.PI / 2; o.ring.position.set(0.003, y, 0); o.grp.add(o.ring);
  }
  var CAMF = [{ t: 0, p: [-0.95, 1.5, 0.42], q: [0.06, 1.25, -0.03] }];

  /* ---------- step 3: the cover ---------- */
  var P3 = { c: 45, run: -1, res: null, since: 9 };
  function build3(g) {
    var o = buildFace(g, 's3');
    o.chunk = L.mesh(L.geo.block(-0.075, 0, B.y0, B.y0 + 0.028, -B.b / 2, -B.b / 2 + 0.042, { seed: 9, cell: 0.02, chips: 0 }), L.mat.concrete({ key: 's3-b' })); o.chunk.visible = false; g.add(o.chunk);
    o.ref = lines([[PX, 0, -B.b / 2 - 0.02], [PX, 0, B.b / 2 + 0.02]], true); g.add(o.ref);
    return o;
  }
  function refresh3(o) {
    if (!St.cam) S.path(CAMF, 0); faceCage(o, P3.c, 2, 25);
    if (o._rc !== P3.c) { o._rc = P3.c; setRing(o, B.b, B.h, P3.c * MM, B.yc); }
    var r = P3.res, a = P3.run < 0 ? 0 : P3.run, moving = P3.since < 1.6;
    o.ring.visible = P3.run < 0;
    var blink = r && r.kind === 'thick' && a > 0 && a < 2.2 ? 0.35 + 0.65 * Math.abs(Math.cos(a * 4.5)) : 1;
    o.dD.set(V(PX, B.y1, -B.b / 2), V(PX, o.yb, -B.b / 2), V(0, 0, -0.075)).text(moving || (r && a > 0) ? '<i>d</i> = ' + fmt(X.d(P3.c)) + ' mm' : '<i>d</i>').show(blink);
    /* thick: where the bars sat with 25 of cover, dashed, so the lost depth shows */
    var y25 = B.y0 + 0.025 + B.lk + 0.0125; o.ref.position.y = y25; o.ref.fade(r && r.kind === 'thick' ? sm(a, 0.3, 0.8) : 0);
    /* thin: rust creeps from the corner to the bar, then the corner spalls */
    var thin = r && r.kind === 'thin';
    o.fu.uRust.value.set(-B.b / 2 + 0.003, B.y0 + 0.003, o.zs[0], o.yb); o.fu.uRustA.value = thin ? sm(a, 0.2, 1.7) : 0;
    var sp = thin ? cl((a - 1.8) / 0.9) : 0; o.chunk.visible = sp > 0 && sp < 1;
    if (o.chunk.visible) { o.chunk.position.set(0.03 * sp, -0.9 * sp * sp, 0.05 * sp); o.chunk.rotation.set(0, 0, -1.4 * sp); }
    o.fu.uSpall.value.set(-B.b / 2 + 0.006, B.y0 + 0.004, 0.046, 0); o.fu.uSpallA.value = sm(sp, 0, 0.25);
    L.moved();
  }
  function controls3(el) {
    el.innerHTML = '<label class="sc-row"><span>Cover</span><input id="s3c" type="range" min="20" max="50" step="5" value="' + P3.c + '" aria-label="Cover"><output id="s3o">' + P3.c + ' mm</output></label>';
    el.querySelector('#s3c').addEventListener('input', function () { P3.c = +this.value; P3.run = -1; P3.res = null; P3.since = 0; el.querySelector('#s3o').textContent = P3.c + ' mm'; ctx.result(null); ctx.busy(false); if (G[2]) refresh3(G[2].o); });
  }
  function test3() { if (P3.run >= 0 && P3.run < 2.8) return; P3.res = X.coverCheck(P3.c); P3.run = 0; ctx.busy(true); ctx.result(null); }
  function tick3(dt, o) {
    var busy = false; if (P3.since < 1.6) { P3.since += dt; busy = true; }
    if (P3.run >= 0 && P3.run < 2.8) {
      P3.run = Math.min(2.8, P3.run + dt); busy = true;
      if (P3.run >= 2.8) { ctx.busy(false); var r = P3.res;
        if (r.ok) { ctx.result(true, 'Right for a beam indoors.'); ctx.done(2); }
        else if (r.kind === 'thin') ctx.result(false, 'Too thin. Rust reaches the steel and the corner spalls.');
        else ctx.result(false, 'Too thick. d is ' + (P3.c - 25) + ' mm less, so the beam is weaker.'); }
    }
    if (busy) refresh3(o); return busy;
  }
  function reset3() { P3.c = 45; P3.run = -1; P3.res = null; P3.since = 9; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); if (G[2]) refresh3(G[2].o); }

  /* ---------- step 4: the bottom bars ---------- */
  var SIZES = [12, 16, 20, 25], P4 = { n: 4, dia: 16, run: -1, res: null, since: 9, pour: null };
  var RUN4 = 4.6;
  function stoneGeo() { var g = new R.IcosahedronGeometry(1, 1), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + y * 3.7 + z * 2.3)); p.setXYZ(i, x * f, y * f * 0.8, z * f); } g.computeVertexNormals(); return L.geo.keepRest(g); }
  function build4(g) {
    var o = buildFace(g, 's4'); o.dG = L.view.dim(S, { parent: g });
    o.stoneM = L.mat.concrete({ key: 'stone', face: 'smooth', tone: 0.82, tint: 0xd9cdbd, scale: 0.3 }); o.sg = stoneGeo();
    /* 20 mm stones beside the face, for scale */
    [[-0.05, -0.055, 0.0105], [-0.08, -0.02, 0.009], [-0.04, 0.03, 0.01], [-0.1, 0.07, 0.0085]].forEach(function (s, i) { var m = L.mesh(o.sg, o.stoneM); m.scale.setScalar(s[2]); m.position.set(s[0], B.y1 + s[2] * 0.75, s[1]); m.rotation.set(i, i * 2.1, 0); g.add(m); });
    o.pour = new R.InstancedMesh(o.sg, o.stoneM, 90); o.pour.count = 0; o.pour.frustumCulled = false; g.add(o.pour);
    return o;
  }
  /* the pour, in the plane of the face: each stone falls in its lane; a lane passes only where the stone clears the bars */
  function pourPlan(o) {
    var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(7 + P4.n * 31 + P4.dia), N = 90, bins = 58, bw = B.b / bins;
    var lo = [], hi = [], st = []; for (var i = 0; i < bins; i++) { lo.push(B.y0); hi.push(0); }
    function span(z, r) { return [Math.max(0, Math.floor((z - r + B.b / 2) / bw)), Math.min(bins - 1, Math.floor((z + r + B.b / 2) / bw))]; }
    for (var k = 0; k < N; k++) {
      /* 17 to 20 mm stones; a stone passes only with 2.5 mm to spare on each side (the rule: gap >= stone + 5) */
      var ds = (17 + 3 * rnd()) * MM, r = ds / 2, z = (rnd() * 2 - 1) * (B.b / 2 - r - 0.002), blocked = false;
      o.zs.forEach(function (zb) { if (Math.abs(z - zb) < o.rb + r + 0.0025) blocked = true; });
      var s = span(z, r), y = 0, j;
      if (!blocked) { for (j = s[0]; j <= s[1]; j++) y = Math.max(y, lo[j]); y += r; if (y > o.yb) blocked = true; else for (j = s[0]; j <= s[1]; j++) lo[j] = y + r * 0.9; }
      if (blocked) { y = o.yb + o.rb * 0.6; for (j = s[0]; j <= s[1]; j++) y = Math.max(y, hi[j]); y += r; for (j = s[0]; j <= s[1]; j++) hi[j] = y + r * 0.9; }
      st.push({ z: z, r: r, y: y, x: -0.012 - 0.03 * rnd(), t0: 0.7 + k * 0.026, rot: rnd() * 6, low: !blocked });
    }
    return st;
  }
  var M4 = null;
  function refresh4(o) {
    if (!St.cam) S.path(CAMF, 0); faceCage(o, 25, P4.n, P4.dia);
    var rr = X.barsCheck(P4.n, P4.dia), a = P4.run < 0 ? 0 : P4.run, r = P4.res;
    if (o._rk !== P4.n + ':' + P4.dia) { o._rk = P4.n + ':' + P4.dia; setRing(o, X.inner() * MM + 0.012, P4.dia * MM + 0.014, 0.0045, o.yb); }
    o.ring.visible = P4.run < 0;
    /* the clear gap between the first two bars, beside them, while it changes and after a test */
    var g0 = o.zs[0] + o.rb, g1 = o.zs[1] - o.rb, showG = P4.n > 1 && (P4.since < 1.6 || (r && a > 0));
    o.dG.set(V(PX, o.yb, Math.min(g0, g1)), V(PX, o.yb, Math.max(g0, g1)), V(0, -(o.rb + 0.016), 0)).text(rr.gap > 0.5 ? 'gap ' + Math.round(rr.gap) + ' mm' : 'no gap').show(showG ? 1 : 0);
    /* test: concrete thins to show the empty form, the stones drop, the concrete comes back (with a honeycomb if they jammed) */
    var ghost = r && r.why !== 'steel' ? 0.85 * sm(a, 0.1, 0.6) * (1 - sm(a, 3.5, 4.2)) : 0;
    L.view.xray([o.split.back, o.split.face], ghost);
    var pl = r && r.why !== 'steel' ? P4.pour : null; o.pour.count = pl ? pl.length : 0;
    if (pl) { M4 = M4 || new R.Matrix4(); var q = new R.Quaternion(), e = new R.Euler(), sc = V(1, 1, 1), p = V(0, 0, 0);
      pl.forEach(function (s, i) { var tt = a - s.t0, top = B.y1 + 0.12, fall = tt < 0 ? 0 : cl(tt * tt * 2.2 / Math.max(0.02, top - s.y)), y = tt < 0 ? 9 : top - (top - s.y) * fall;
        e.set(s.rot, s.rot * 0.7, 0); q.setFromEuler(e); sc.setScalar(s.r); p.set(s.x, y, s.z); M4.compose(p, q, sc); o.pour.setMatrixAt(i, M4); });
      o.pour.instanceMatrix.needsUpdate = true; o.pour.visible = a < 4.2; }
    else o.pour.visible = false;
    var hon = r && r.why === 'fit' ? sm(a, 3.6, 4.3) : 0, zl = o.zs[0] - o.rb, zr = o.zs[o.zs.length - 1] + o.rb;
    o.fu.uHoney.value.set((zl + zr) / 2, (B.y0 + 0.006 + o.yb) / 2, Math.max(0.02, (zr - zl) / 2 + 0.006), (o.yb - B.y0 - 0.006) / 2); o.fu.uHoneyA.value = hon;
    /* too little steel: the bottom bars take a strain tone and pulse, the rest of the section is calm */
    var pulse = r && r.why === 'steel' ? sm(a, 0.2, 0.6) * (0.6 + 0.4 * Math.cos((a - 0.6) * 5.5)) : 0; L.force.show(o.mb, pulse);
    /* the sawn ends are what shows of the bottom bars here: they take the same dull warm strain tone */
    o.endM.color.copy(o.endC).lerp(L.TONE.pull, 0.75 * pulse); o.endM.emissive.copy(L.TONE.pull).multiplyScalar(0.12 * pulse);
    var out = document.getElementById('s4as'); if (out) { out.innerHTML = 'A<sub>s</sub> = ' + Math.round(rr.as) + ' mm²<small> needs ' + X.needAs + '</small>'; }
    L.moved();
  }
  function controls4(el) {
    el.innerHTML = '<div class="sc-row"><span>Bars</span><span class="sc-step"><button data-s="-1" aria-label="Fewer bars">−</button><output id="s4n">' + P4.n + '</output><button data-s="1" aria-label="More bars">+</button></span></div>' +
      '<div class="sc-row"><span>Size</span><span class="sc-chips">' + SIZES.map(function (d) { return '<button data-d="' + d + '"' + (d === P4.dia ? ' class="on"' : '') + '>T' + d + '</button>'; }).join('') + '</span></div>' +
      '<div id="s4as" class="sc-out"></div>';
    function changed() { P4.run = -1; P4.res = null; P4.since = 0; ctx.result(null); ctx.busy(false); el.querySelector('#s4n').textContent = P4.n; el.querySelectorAll('[data-d]').forEach(function (b) { b.className = +b.dataset.d === P4.dia ? 'on' : ''; }); if (G[3]) refresh4(G[3].o); }
    el.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { P4.n = Math.max(2, Math.min(6, P4.n + (+b.dataset.s))); changed(); }); });
    el.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { P4.dia = +b.dataset.d; changed(); }); });
    if (G[3]) refresh4(G[3].o);
  }
  function test4() { if (P4.run >= 0 && P4.run < RUN4) return; P4.res = X.barsCheck(P4.n, P4.dia); P4.pour = G[3] ? pourPlan(G[3].o) : null; P4.run = 0; ctx.busy(true); ctx.result(null); }
  function tick4(dt, o) {
    var busy = false; if (P4.since < 1.6) { P4.since += dt; busy = true; }
    if (P4.run >= 0 && P4.run < RUN4) {
      P4.run = Math.min(RUN4, P4.run + dt); busy = true;
      if (P4.run >= RUN4) { ctx.busy(false); var r = P4.res;
        if (r.ok) { ctx.result(true, 'They fit, and the steel is enough.'); ctx.done(3); }
        else if (r.why === 'fit') ctx.result(false, 'Too tight. The gap is ' + Math.max(0, Math.round(r.gap)) + ' mm, stones need ' + r.need + '. A void is left under the bars.');
        else ctx.result(false, 'They fit, but ' + Math.round(r.as) + ' mm² is less than ' + X.needAs + ' mm².'); }
    }
    if (busy) refresh4(o); return busy;
  }
  function reset4() { P4.n = 4; P4.dia = 16; P4.run = -1; P4.res = null; P4.since = 9; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); }

  var FX = {
    sec: '<p class="fx"><i>d</i> = <i>h</i> − cover − stirrup − bar / 2</p><p class="note">550 − 25 − 8 − 12.5 = 504.5 mm</p>',
    bars: '<p class="fx">A<sub>s</sub> = <i>n</i> π φ² / 4</p><p class="note">2 T25: 982 mm²</p><p class="fx">gap ≥ φ and ≥ stone + 5 mm</p><p class="note">Room for the bars: 230 − 2 × 25 − 2 × 8 = 164 mm</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-row input[type=range]{width:170px;accent-color:#2f9e44}.sc-row output{min-width:52px;text-align:right;font-variant-numeric:tabular-nums}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step button:hover{background:rgba(255,255,255,.12)}.sc-step output{min-width:28px;text-align:center}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 7px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX.sec } },
    { build: build2, apply: apply2, wide: true, tools: { fx: FX.sec } },
    { build: build3, key: 's3', practice: true, enter: refresh3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.sec } },
    { build: build4, key: 's4', practice: true, enter: refresh4, tick: tick4, controls: controls4, test: test4, reset: reset4, tools: { fx: FX.bars } }
  ];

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
      var jobs = [ctx.lib(), ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Sections;
        var st = document.createElement('style'); st.id = 'scss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'workshop', shadow: 6.5 }); S.tick = tick;
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p3: { c: P3.c, run: P3.run }, p4: { n: P4.n, dia: P4.dia, run: P4.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, /* QA zoom: practice steps keep it until the step is entered again */ G: G, S: S, lines: LINES, cues: cues,
          set3: function (c) { St.cam = false; P3.c = c; P3.run = -1; P3.res = null; P3.since = 0; controls3(ctx.controls()); if (G[2]) refresh3(G[2].o); },
          set4: function (n, d) { St.cam = false; P4.n = n; P4.dia = d; P4.run = -1; P4.res = null; P4.since = 0; controls4(ctx.controls()); }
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
      /* a practice entered again starts calm: no rust, pour or tone left from an earlier Test */
      if (k === 2) { P3.run = -1; P3.res = null; } if (k === 3) { P4.run = -1; P4.res = null; }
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
      var s = document.getElementById('scss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

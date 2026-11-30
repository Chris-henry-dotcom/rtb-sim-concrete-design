/* BDCBD501 S6 whole building lab v2: failure events, cracks, the pass beat, replay (V2-02, plan E6). Seam file, S4
   pattern (origin/v2/cdlab-wip-s4 6GIjRVXDcNR/v2fail.js). Loaded after design.js and v2look.js; uses only window.__S6.
   S.X.fail(cause, res, ctx) plays one event per cause, the cause chain as a pill that changes per beat, then marks only
   the part that failed (research beats: fix/research/v2-failure-modes.md):
   soil     PROGRESSIVE  4.3: all footings settle a little, then a time lapse: the overloaded footing keeps sinking into
                         the ground (an earth section under it dishes, heaves beside it, slip cracks run out and up),
                         the beams over it tilt against a dashed line at the old level and crack (no infill walls)
   punch    SUDDEN       4.1: a square ring crack at 1.5d round the column on the top face, then the column drops with
                         the cone; See inside shows the cone and the bars running under it
   fbend    PROGRESSIVE  4.5: cracks rise from the underside at the column faces, the pad edges curl up, the bottom bars
                         glow at the column faces
   shear1   SUDDEN       one slanted crack through the pad at about d from the column face
   crush    SUDDEN       C1: vertical hairlines, then the cover spalls in a band, a dark broken core, the bars bow out
                         between two links (real steel, a soft warm rim glow round the buckled lengths)
   slender  PROGRESSIVE  C3: the ground storey bows, tension cracks on the outer face, flakes off the inner face
   bbend    SUDDEN       2.2: the top concrete splits and crushes at mid span, the beam drops
   bsag     PROGRESSIVE  2.4: the beam sags against a dashed straight line, hairline cracks underneath
   bshear   SUDDEN       2.3: ONE diagonal crack from the support towards the load, then a split along the bottom bars
   slab     PROGRESSIVE  3.1/3.2: the two way envelope under the panel (corner diagonals joined by a line along the
                         long way), seen from below; the panel sags into a shallow tent
   S.X.pass(res): 5.4, the load path read: a green stroke travels slab, beam, column, footing, soil (0.5 s each).
   Cracks are dark ribbons (irregular polylines with branches and varying width, never under about 2 px on screen) laid
   on the member faces; they grow over the event and follow the deformation. They, the broken core, the rim-lit bar
   lengths and the dashed reference lines are the marks (S.v2.fail.marks, hidden by marksOn(false)): no red glow, no
   boxes. Stages run on the wall clock; after the event nothing animates. Deformations are drawn exaggerated.
   S.v2.fail.last(), S.v2.fail.replay(), S.v2.fail.phase / tau (QA), S.v2.fail.marks (the marks group). */
(function () {
  'use strict';
  var S = window.__S6; if (!S) return;
  var U = S.U, R = S.R, V = S.V, ui = S.ui, st = S.st, M = S.M, CUES = S.CUES || window.CUES;
  var gx = S.gx, gz = S.gz, lvY = S.lvY, FD = S.FD;
  S.v2 = S.v2 || {};

  var OFF = 0.003;             // cracks sit just outside the face (m)
  var CRACK = 0x2e2b28;        // dark grey, not black (review r6 M1, pattern §5): an open crack reads as a shadow
  var GREEN = 0x16A34A, NAVY = 0x0F2E5A; // marks: dark cracks and core, navy reference lines, rim-lit buckled bars (no red glow)
  var rec = null;              // the last failure { failed, part, cause, sentence, chain, pill, kind }
  var G = null, MK = null;     // event group (cracks, flakes, extra meshes) and marks group (what failed), in U.G

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function rng(seed) { // mulberry32: the same design gives the same cracks (replay shows the same event)
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---- surfaces: a plane on a member face. map(u, v) = o + u eu + v ev + OFF n, then def(out) adds the deformation
  function surf(o, eu, ev, n, def) {
    return function (u, v, out) {
      out.set(o.x + eu.x * u + ev.x * v + n.x * OFF, o.y + eu.y * u + ev.y * v + n.y * OFF, o.z + eu.z * u + ev.z * v + n.z * OFF);
      if (def) def(out);
      return out;
    };
  }

  // ---- cracks: a random walk with a preferred direction, widest in the middle, tapering to the tips, with branches
  function walk(r, u0, v0, ang, len, step, wig) {
    var pts = [[u0, v0]], a = ang, u = u0, v = v0, n = Math.max(3, Math.ceil(len / step));
    for (var i = 0; i < n; i++) {
      a += (r() - 0.5) * wig; a = a * 0.75 + ang * 0.25;
      var s = step * (0.6 + 0.8 * r());
      u += Math.cos(a) * s; v += Math.sin(a) * s;
      pts.push([u, v]);
    }
    return pts;
  }
  function jitterPath(r, way, step, amp) { // a crack along given waypoints, with a little wander
    var pts = [];
    for (var k = 0; k < way.length - 1; k++) {
      var a = way[k], b = way[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / step));
      var nu = -(b[1] - a[1]) / (L || 1), nv = (b[0] - a[0]) / (L || 1);
      for (var i = 0; i < n; i++) { var f = i / n, j = (r() - 0.5) * amp; pts.push([a[0] + (b[0] - a[0]) * f + nu * j, a[1] + (b[1] - a[1]) * f + nv * j]); }
    }
    pts.push(way[way.length - 1].slice());
    return pts;
  }
  // one crack (and its branches) -> list of ribbons { surf, pts, w[], t0, t1, core }
  function crack(r, o) {
    var out = [], pts = o.pts || walk(r, o.u, o.v, o.ang, o.len, o.step || 0.012, o.wig == null ? 0.9 : o.wig);
    var n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(o.w * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * clamp(k * 0.92 + 0.04, 0, 1)), 0.6)) * (0.7 + 0.6 * r())); }
    out.push({ surf: o.surf, pts: pts, w: w, t0: o.t0, t1: o.t1, core: !!o.core, depth: o.depth || 0 });
    var nb = o.branches == null ? (r() < 0.75 ? 1 + (r() < 0.35 ? 1 : 0) : 0) : o.branches;
    for (var b = 0; b < nb && (o.depth || 0) < 2; b++) {
      var at = Math.floor(n * (0.25 + 0.5 * r())), p = pts[at], q = pts[Math.min(n - 1, at + 1)];
      var la = Math.atan2(q[1] - p[1], q[0] - p[0]), ba = la + (r() < 0.5 ? -1 : 1) * (0.35 + 0.55 * r());
      var bt0 = o.t0 + (o.t1 - o.t0) * at / (n - 1), blen = (o.len || 0.2) * (0.2 + 0.3 * r());
      out = out.concat(crack(r, { surf: o.surf, u: p[0], v: p[1], ang: ba, len: blen, w: o.w * 0.55, step: o.step,
        wig: (o.wig == null ? 0.9 : o.wig) * 1.2, t0: bt0, t1: bt0 + (o.t1 - o.t0) * 0.55, depth: (o.depth || 0) + 1, core: o.core,
        branches: o.depth ? 0 : (r() < 0.3 ? 1 : 0) }));
    }
    return out;
  }
  var MAT_CRACK = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
  var MAT_FAINT = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false });
  function ribbons(list, into) { // into: the event group for cracks that are a consequence, not the failed part
    list.forEach(function (c) {
      var n = c.pts.length, g = new R.BufferGeometry(), idx = [];
      g.setAttribute('position', new R.BufferAttribute(new Float32Array(n * 2 * 3), 3));
      for (var i = 0; i < n - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      var m = new R.Mesh(g, MAT_CRACK); m.frustumCulled = false; m.renderOrder = 3; m.visible = false;
      c.mesh = m; c.wMax = Math.max.apply(null, c.w); (into || MK).add(m); // the cracks are the failure marks (gate 7: marks(false) hides them)
    });
    G.userData.cracks = (G.userData.cracks || []).concat(list);
  }
  var P = new R.Vector3(), PW = new R.Vector3();
  // world size of one screen pixel at p: a crack is never thinner than about 2 px on screen, or it greys out to nothing
  function pxAt(p) {
    var cv = document.getElementById('cv'), hpx = (cv && cv.clientHeight) || window.innerHeight || 800, cam = U.cam;
    PW.copy(p); if (U.G) U.G.localToWorld(PW);
    return PW.distanceTo(cam.position) * 2 * Math.tan((cam.fov || 30) * Math.PI / 360) / hpx;
  }
  var CRACK_PX = 3.2;
  // grow each ribbon to tau (0..1 of the event), widen with `open`; band [v0, v1]: the cover there has gone (no crack on
  // it; the core cracks show)
  function grow(list, tau, open, band) {
    list.forEach(function (c) {
      var g = c.mesh.geometry, pa = g.attributes.position, n = c.pts.length;
      var fr = seg(tau, c.t0, c.t1), tip = fr * (n - 1);
      var k0 = Math.max(1, CRACK_PX * (c.depth ? 0.8 : 1) * pxAt(c.surf(c.pts[0][0], c.pts[0][1], P)) / (c.wMax || 0.004));
      for (var i = 0; i < n; i++) {
        var j = Math.min(i, tip), j0 = Math.floor(j), jt = j - j0, p0 = c.pts[j0], p1 = c.pts[Math.min(n - 1, j0 + 1)];
        var u = p0[0] + (p1[0] - p0[0]) * jt, v = p0[1] + (p1[1] - p0[1]) * jt;
        var a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
        var taper = fr <= 0 ? 0 : clamp((tip - i) / 3 + 0.25, 0, 1), w = c.w[i] * k0 * Math.min(open, 1.25) * taper;
        if (band && !c.core && v > band[0] && v < band[1]) w = 0;
        if (c.core && !band) w = 0;
        if (i > tip) w = 0;
        var nu = -dv / l * w / 2, nv = du / l * w / 2;
        c.surf(u + nu, v + nv, P); pa.setXYZ(2 * i, P.x, P.y, P.z);
        c.surf(u - nu, v - nv, P); pa.setXYZ(2 * i + 1, P.x, P.y, P.z);
      }
      pa.needsUpdate = true; g.computeBoundingSphere();
      c.mesh.visible = fr > 0;
    });
    U.dirty = true;
  }

  // ---- spalled concrete: irregular flat flakes leave a face and fall to the floor
  function flakes(n, r, spawn, floorY) {
    var list = [];
    for (var i = 0; i < n; i++) {
      var g = new R.CylinderGeometry(1, 1, 1, 5 + Math.floor(3 * r()), 1), p = g.attributes.position, jit = [];
      for (var k0 = 0; k0 < 9; k0++) jit.push(0.6 + 0.6 * r());
      for (var k = 0; k < p.count; k++) { var a = Math.atan2(p.getZ(k), p.getX(k)), j = jit[Math.floor(((a + Math.PI) / (2 * Math.PI)) * 8.999)]; if (Math.hypot(p.getX(k), p.getZ(k)) > 0.01) p.setXYZ(k, p.getX(k) * j, p.getY(k), p.getZ(k) * j); }
      g.rotateX(Math.PI / 2); g.computeVertexNormals();
      var s = 0.014 + 0.026 * r(), m = new R.Mesh(g, window.V3W ? window.V3W.mat.rubble() : M.conc), sp = spawn(i, r); // v3: broken concrete with aggregate
      m.scale.set(s * (0.8 + 0.6 * r()), s * (0.8 + 0.6 * r()), 0.008 + 0.012 * r());
      m.position.copy(sp.p); if (sp.nx) m.rotation.y = Math.PI / 2;
      m.userData = { p0: sp.p.clone(), vel: V(sp.nx * (0.5 + 0.7 * r()) + (r() - 0.5) * 0.3, sp.up == null ? 0.3 + 0.6 * r() : sp.up, sp.nz * (0.5 + 0.7 * r()) + (r() - 0.5) * 0.3),
        spin: V((r() - 0.5) * 14, (r() - 0.5) * 10, (r() - 0.5) * 14), r0: m.rotation.clone(), s: s, floor: floorY };
      m.castShadow = true; m.visible = false; G.add(m); list.push(m);
    }
    return list;
  }
  function fall(list, t) { // t in s since the concrete let go
    list.forEach(function (m) {
      var d = m.userData; m.visible = t > 0; if (t <= 0) return;
      var x = d.p0.x + d.vel.x * t, z = d.p0.z + d.vel.z * t, y = d.p0.y + d.vel.y * t - 4.9 * t * t, fl = d.floor + d.s * 0.3, landed = y <= fl;
      if (landed) { if (!d.land) d.land = { x: x, z: z, t: t }; x = d.land.x; z = d.land.z; y = fl; }
      m.position.set(x, y, z);
      var tt = landed ? d.land.t : t;
      m.rotation.set(d.r0.x + d.spin.x * tt, d.r0.y + d.spin.y * tt, d.r0.z + d.spin.z * tt);
    });
  }

  // ---- marks: only on the part that failed, after (or while) it fails
  function dashed(sf, u0, u1, v, col, into) { // a dashed straight reference line (the old level, the straight soffit)
    var L = u1 - u0, n = Math.max(3, Math.round(L / 0.22));
    for (var i = 0; i < n; i++) {
      var a = u0 + L * i / n, b = a + L / n * 0.55;
      CUES.line(into || MK, [sf(a, v, new R.Vector3()), sf(b, v, new R.Vector3())], col || NAVY, { w: 3, noHalo: true, op: 0.95 });
    }
  }
  // bounce light from the ground for views from below (slab soffit, beam sides under the floor): the sky light's ground
  // colour goes a little lighter while the event shows, put back on reset (no light added: no shader recompile)
  var HEMI = null, hemi0 = null;
  function bounce(on) {
    if (!HEMI) { var root = U.G; while (root && root.parent) root = root.parent; if (root) root.traverse(function (o) { if (!HEMI && o.isHemisphereLight) HEMI = o; }); }
    if (!HEMI) return;
    if (on) { if (!hemi0) hemi0 = { i: HEMI.intensity, g: HEMI.groundColor.getHex() }; HEMI.groundColor.setHex(0xcfcbc4); HEMI.intensity = Math.max(hemi0.i, 1.9); }
    else if (hemi0) { HEMI.intensity = hemi0.i; HEMI.groundColor.setHex(hemi0.g); hemi0 = null; }
    U.dirty = true;
  }
  // the pit round the footings (design.js: translucent soil boxes, no floor: the sky showed through it, white)
  function pitBox() {
    var bx = null, root = U.G; while (root && root.parent) root = root.parent;
    if (root) root.traverse(function (o) { var q = o.isMesh && o.geometry && o.geometry.parameters; if (q && q.width > 8 && (q.height || 0) > 0.5 && q.depth > 4 && o.material && o.material.transparent) { var b = new R.Box3().setFromObject(o); bx = bx ? bx.union(b) : b; } });
    return bx;
  }
  var pillAt = null, pillTxt = ''; // design.js labels() clears /^l6/ pills on the See inside switch: watch() puts it back
  function label(at, text) { pillAt = at; pillTxt = text; U.label('l6x', at, text, 'bad', 8); }

  // ---- event bookkeeping
  function dispose(o) { o.traverse(function (k) { if (k.geometry && !k.geometry.userData.keep) k.geometry.dispose(); }); }
  function reset() {
    if (G) { U.G.remove(G); dispose(G); G = null; }
    if (MK) { U.G.remove(MK); dispose(MK); MK = null; }
    S.v2.fail.marks = null;
    U.unlabel('l6x'); pillAt = null;
    S.groups.bld.position.y = 0; S.groups.ins.position.y = 0;
    if (S.v2.look) S.v2.look.zone = null;
    bounce(false);
    S.groups.cue.visible = true;
    if (rec) rec.showing = false;
    S.v2.fail.phase = null;
    U.dirty = true;
  }
  function begin(cause) {
    reset();
    G = new R.Group(); G.name = 'v2fail'; U.G.add(G);
    MK = new R.Group(); MK.name = 'v2marks'; U.G.add(MK); S.v2.fail.marks = MK;
    if (st.eye) S.eye(); // the event starts on the solid building: cracks and spalling read on the concrete
    ui.close = true; ui.pulse = false;
    S.groups.cue.visible = false; // design.js failure cues stay hidden: this file marks only what fails
    rec = { failed: true, cause: cause, part: '', sentence: '', chain: [], pill: '', kind: '', running: true, showing: true };
    S.v2.fail.phase = 'camera'; S.v2.fail.tau = 0;
  }
  function beat(i, p, at) { // one step of the cause chain: the pill says what happens now
    var txt = p.chain[i]; if (!txt) return;
    label(at, txt); S.v2.fail.beat = i;
  }
  // one timed stage. QA: S.v2.fail.hold = 0.6 freezes the main stage (1.5 s or longer) at that fraction until cleared
  function play(ms, fn) {
    S.v2.fail.phase = 'event'; S.v2.fail.t0 = performance.now();
    return new Promise(function (done) {
      var el = 0, last = performance.now();
      function f() {
        var now = performance.now(), dt = Math.min(1000, now - last); last = now; // wall clock (a slow GPU skips frames, not time)
        var h = S.v2.fail.hold, held = ms >= 1500 && h != null && el / ms >= h;
        if (!held) el += dt;
        var t = Math.min(1, el / ms); S.v2.fail.tau = t; S.v2.fail.held = held;
        try { fn(t); } catch (e) { console.error('v2fail stage', e); t = 1; }
        U.dirty = true;
        if (t < 1) requestAnimationFrame(f); else done();
      }
      requestAnimationFrame(f);
    });
  }
  function finish(p, at) {
    S.v2.fail.phase = 'after'; S.v2.fail.tau = 1;
    label(at, p.pill);
    rec.part = p.part; rec.sentence = p.sentence; rec.chain = p.chain.slice(); rec.pill = p.pill; rec.kind = p.kind; rec.running = false;
    restyle();
    U.dirty = true;
  }
  function restyle() { // cracks go faint in See inside
    var list = G && G.userData.cracks; if (!list) return;
    list.forEach(function (c) { c.mesh.material = st.eye ? MAT_FAINT : MAT_CRACK; });
    U.dirty = true;
  }
  function seed(cause) { return 1000 * st.c + st.D * 7 + st.t * 13 + Math.round(st.B * 100) * 31 + st.h * 17 + st.n * 101 + cause.length * 977; }
  function shot(box, dir, fov, ms) { return U.shot({ box: box, dir: dir, fov: fov || 30 }, ms || 700); }
  // a near camera on the failing zone, as a shot (U.fly alone puts back the orbit limits of the last shot: the controls
  // then push the camera out again, or up above the slab soffit)
  function near(tg, dir, dist, fov, ms, ex) {
    return U.shot(Object.assign({ box: B3(tg[0] - 0.3, tg[1] - 0.3, tg[2] - 0.3, tg[0] + 0.3, tg[1] + 0.3, tg[2] + 0.3), target: tg, dir: dir, dist: dist, fov: fov || 30, minK: 0.3, maxK: 2.3 }, ex || {}), ms || 800);
  }
  function B3(x0, y0, z0, x1, y1, z1) { return new R.Box3(V(x0, y0, z0), V(x1, y1, z1)); }

  // =========================================================================================== the scenes
  // the ground under the settling footing, in section: an earth block cut on the footing's front face (laterite,
  // sandy, a few layers and stones). It dishes under the footing and heaves beside it as the footing sinks.
  var EARTH = null;
  function earthTex() {
    if (EARTH) return EARTH;
    var n = 256, c = document.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, r = rng(77);
    var nz = []; for (var k = 0; k < 64; k++) nz.push(r());
    function vn(u, v, p) { var xi = Math.floor(u * p), yi = Math.floor(v * p), fx = u * p - xi, fy = v * p - yi, a = nz[(xi % p + yi * 7) % 64], b = nz[((xi + 1) % p + yi * 7) % 64], cc = nz[(xi % p + ((yi + 1) % p) * 7) % 64], dd = nz[((xi + 1) % p + ((yi + 1) % p) * 7) % 64];
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + dd) * fx * fy; }
    for (var yy = 0; yy < n; yy++) for (var xx = 0; xx < n; xx++) {
      var u = xx / n, v = yy / n, i = (yy * n + xx) * 4;
      var band = 0.5 + 0.5 * Math.sin((v + 0.04 * vn(u, v, 4)) * Math.PI * 6), g = 0.86 + 0.1 * vn(u, v, 8) + 0.06 * band + (r() - 0.5) * 0.12;
      d[i] = 184 * g; d[i + 1] = 132 * g; d[i + 2] = 90 * g; d[i + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    for (var s = 0; s < 260; s++) { // stones and dark grains
      var px = r() * n, py = r() * n, rr = 0.6 + Math.pow(r(), 3) * 3.2, sh = 70 + r() * 60;
      x.fillStyle = 'rgba(' + Math.round(sh * 1.15) + ',' + Math.round(sh * 0.95) + ',' + Math.round(sh * 0.8) + ',0.85)';
      x.beginPath(); x.ellipse(px, py, rr * (1 + r() * 0.6), rr, r() * 3, 0, 7); x.fill();
    }
    EARTH = new R.CanvasTexture(c); EARTH.wrapS = EARTH.wrapT = R.RepeatWrapping; EARTH.colorSpace = R.SRGBColorSpace; EARTH.anisotropy = 4;
    return EARTH;
  }
  // ---- soil: the footing settles (progressive, time lapse)
  async function soil(res, ctx) {
    var fc = ctx.fc, x = ctx.x, z = ctx.z, B = st.B, h = st.h / 1000, a = st.a, Db = st.D / 1000, bw = S.BW / 1000;
    var s1 = Math.min(0.32, ctx.settle * 0.75), s0 = 0.025, bld = S.groups.bld, r = rng(seed('soil'));
    var p = { kind: 'progressive', part: 'footing ' + fc.name + ' and the soil under it',
      chain: ['Soil under ' + fc.name + ' is overloaded', 'Footing ' + fc.name + ' keeps sinking, the others stop', 'Beams over ' + fc.name + ' tilt and crack'],
      pill: 'Footing ' + fc.name + ' settles (drawn exaggerated)',
      sentence: 'The soil under footing ' + fc.name + ' carries more than it safely can, so this footing sinks more than its neighbours and the beams over it tilt and crack.' };
    var i0 = Math.max(0, fc.i - 1), i1 = Math.min(3, fc.i + 1), y1 = lvY(1), zf = gz(fc.j) - bw / 2;
    // the ground below the bearing level, cut on the front face of footing row fc.j (yE: bearing level, under the
    // blinding); in front of the cut a lower earth floor closes the pit
    var pit = pitBox() || B3(gx(0) - 1.8, -FD - 2.4, gz(0) - 3.6, gx(3) + 1.8, 0, gz(2) + 3.6);
    var yE = -FD - 0.075, hE = 1.5, zE = z - B / 2 - 0.12, px0 = pit.min.x + 0.01, px1 = pit.max.x - 0.01, yb0 = pit.min.y + 0.01;
    var wE = px1 - px0, hA = yE - yb0, dE = pit.max.z - 0.01 - zE;
    await near([x - 0.3, 0.9, z], [-0.3, 0.1, -0.95], 11, 36, 800, { minK: 0.5, maxK: 1.8 }); // under level 1: the beams over the footing and the pit
    var cur = { s: 0 };
    function hat(wx, wz) { return Math.max(0, 1 - Math.abs(wx - x) / a) * Math.max(0, 1 - Math.abs(wz - z) / st.b); }
    // the ground moves with the footing: a dish under it fading with depth, a heave of the soil pushed out beside it
    function soilDy(wx, wy) {
      var dz = Math.max(0, yE - wy), ru = Math.abs(wx - x), under = 1 - smooth(seg(ru, B / 2 - 0.1, B / 2 + 0.45));
      var heave = Math.exp(-Math.pow((ru - B / 2 - 0.45) / 0.32, 2)) * Math.exp(-dz / 0.3);
      return -cur.s * under * Math.exp(-dz / (0.9 * B)) + 0.32 * cur.s * heave;
    }
    var eg = new R.BoxGeometry(wE, hA, dE, Math.ceil(wE / 0.16), Math.ceil(hA / 0.12), Math.max(1, Math.ceil(dE / 0.2))); eg.translate((px0 + px1) / 2, yE - hA / 2, zE + dE / 2);
    var fg = new R.BoxGeometry(wE, hA - hE, zE - pit.min.z - 0.01, 1, 1, 1); fg.translate((px0 + px1) / 2, yb0 + (hA - hE) / 2, (pit.min.z + 0.01 + zE) / 2);
    var e0 = Float32Array.from(eg.attributes.position.array), tex = earthTex();
    if (!EARTH.mat && window.V3W) { // v3: the real soil section of the world library (clay, then the gravelly layer), grey brown, never red
      EARTH.mat = window.V3W.mat.strata({ key: 's6earth' }); if (EARTH.mat.emissive) EARTH.mat.emissive.setHex(0x2e271f); }
    if (!EARTH.mat) EARTH.mat = new R.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, color: 0xffffff, emissive: 0x6a5a4a, emissiveMap: tex }); // the cut face is in shade: lit by the open pit
    var padU = EARTH.mat.userData && EARTH.mat.userData.u && EARTH.mat.userData.u.uPad; // v3: the layers dip under the settling footing
    if (padU) padU.value.set(x, B / 2, 0, yE);
    tex.repeat.set(wE / 1.6, hA / 1.6);
    var earth = new R.Mesh(eg, EARTH.mat), floor = new R.Mesh(fg, EARTH.mat);
    earth.receiveShadow = floor.receiveShadow = true; G.add(earth); G.add(floor);
    function earthAt() {
      var pa = eg.attributes.position;
      // the dish and the heave stay round the footing in depth too (behind it the ground is flat): a dish running the whole
      // length of the pit was an open trench, and the sky showed white at its far end beside the footing
      for (var v = 0; v < pa.count; v++) pa.setY(v, e0[3 * v + 1] + soilDy(e0[3 * v], e0[3 * v + 1]) * (1 - smooth(seg(e0[3 * v + 2], z + B / 2, z + B / 2 + 0.7))));
      pa.needsUpdate = true; eg.computeVertexNormals(); eg.computeBoundingSphere();
    }
    // beam front face on the footing's line at level 1: cracks follow the settlement (the beams tilt)
    var beamF = surf(V(0, 0, zf), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.y += bld.position.y - cur.s * hat(o.x, o.z); });
    var earthF = surf(V(x, yE, zE), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.y += soilDy(o.x, o.y); });
    var list = [], add = function (o) { list = list.concat(crack(r, o)); }, ys = y1 - Db, cHalf = st.c / 2000;
    [-1, 1].forEach(function (sd) {
      var xi = x + sd * a; if (xi < gx(0) - 0.01 || xi > gx(3) + 0.01) return;
      var mid = x + sd * a / 2; // sagging: bottom cracks at mid span of the bays next to it
      for (var q = 0; q < 2; q++) { var t0 = 0.22 + 0.08 * q + 0.04 * r(); add({ surf: beamF, u: mid + (q - 0.5) * 0.35 + (r() - 0.5) * 0.1, v: ys, ang: Math.PI / 2 + (r() - 0.5) * 0.2, len: Db * (0.35 + 0.15 * r()), w: 0.004, wig: 0.6, step: 0.02, t0: t0, t1: t0 + 0.3, branches: 0 }); }
      var t2 = 0.3 + 0.05 * r(); // hogging: a top crack at the face of the neighbouring column
      add({ surf: beamF, u: xi - sd * (cHalf + 0.08), v: y1 - 0.005, ang: -Math.PI / 2 + (r() - 0.5) * 0.2, len: Db * 0.4, w: 0.004, wig: 0.6, step: 0.02, t0: t2, t1: t2 + 0.3, branches: 0 });
    });
    var bList = list; list = []; ribbons(bList, G); // the beams crack as a consequence: not the marks of the failed part
    // the soil gives way in shear under the footing: a wedge under it, slip surfaces curving out and up to the ground
    // beside it, tension cracks in the heave (local coordinates u = x - footing centre, v = y - bearing level)
    [-1, 1].forEach(function (sd) {
      var hb = B / 2, ap = [0.04 * sd, -0.55 * hb * 1.1];
      add({ surf: earthF, pts: jitterPath(r, [[sd * (hb - 0.02), -0.01], [sd * hb * 0.5, -0.3 * hb], ap], 0.03, 0.02), w: 0.01, t0: 0.5, t1: 0.7, branches: 0, len: hb });
      add({ surf: earthF, pts: jitterPath(r, [ap, [sd * 0.55 * B, -0.78 * hb * 1.1], [sd * 1.05 * B, -0.55 * hb], [sd * 1.38 * B, -0.03]], 0.035, 0.025), w: 0.012, t0: 0.6, t1: 0.92, branches: 1, len: 1.5 * B });
      for (var q = 0; q < 2; q++) { var t3 = 0.74 + 0.08 * q + 0.04 * r(), u3 = sd * (hb + 0.25 + 0.22 * q + 0.05 * r());
        add({ surf: earthF, u: u3, v: -0.005, ang: -Math.PI / 2 + (r() - 0.5) * 0.4, len: 0.18 + 0.1 * r(), w: 0.008, wig: 0.7, step: 0.02, t0: t3, t1: t3 + 0.25, branches: 0 }); }
    });
    ribbons(list);
    list = list.concat(bList);
    earthAt();
    var at = [x - B / 2 - 0.25, -FD + h + 0.25, z - B / 2];
    beat(0, p, at);
    U.sfx('creak');
    await play(500, function (t) { bld.position.y = -s0 * smooth(t); U.dirty = true; }); // all footings settle a little
    beat(1, p, at);
    dashed(surf(V(0, ys, zf), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.y -= s0; }), gx(i0), gx(i1), 0, null, G); // the old soffit level
    function stage(t) { // t over the whole time lapse (0..1)
      var e = 1 - Math.exp(-3.2 * t); e /= 1 - Math.exp(-3.2); // consolidation: fast at first, then slower
      cur.s = s1 * e;
      if (padU) padU.value.set(x, B / 2, cur.s, yE);
      ctx.setDef({ type: 'settle', i: fc.i, j: fc.j, s: cur.s });
      earthAt();
      grow(list, t, 0.6 + 0.6 * e);
    }
    await play(1800, function (t) { // seen from under level 1: the footing goes down, the beams over it tilt and crack
      stage(0.6 * t);
      if (t > 0.6 && S.v2.fail.beat !== 2) beat(2, p, [x - B / 2 - 0.25, ys - cur.s * 0.5, zf]);
    });
    bounce(true);
    // then down to the ground under the footing, in section (the soil in front is see-through): it gives way in shear
    await near([x, yE - 0.4, zE], [-0.35, 0.2, -0.92], 3.4, 50, 900, { minK: 0.5, maxK: 1.6 }); // under the soil layers (no veil), beside the front footing
    await play(1200, function (t) { stage(0.6 + 0.4 * t); });
    finish(p, [x + B / 2 + 0.35, yE + 0.25, zE]);
  }

  // ---- footing: punching, bending, one way shear
  async function footing(cause, res, ctx) {
    var ff = ctx.ff, x = ctx.x, z = ctx.z, h = ctx.h, c2 = ctx.halfC, B = st.B, top = -FD + h, d = (ff.f && ff.f.d_mm ? ff.f.d_mm : st.h - 70) / 1000;
    var r = rng(seed(cause)), list = [], add = function (o) { list = list.concat(crack(r, o)); };
    var topF = surf(V(x, top, z), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0));
    var p;
    if (cause === 'punch') {
      p = { kind: 'sudden', part: 'footing ' + ff.name + ' round the column',
        chain: ['Footing ' + ff.name + ' is too thin round the column', 'A ring crack opens round the column', 'The column punches a cone down'],
        pill: 'Column punches a cone through the footing',
        sentence: 'The footing is too thin, so the column punched a cone of concrete through it.' };
      await shot(B3(x - B / 2 - 0.2, top - 0.2, z - B / 2 - 0.2, x + B / 2 + 0.2, top + 0.9, z + B / 2 + 0.2), [-0.3, 0.8, -0.52], 30, 800);
      var rr = Math.min(c2 + 1.5 * d, B / 2 - 0.05);
      [[-rr, -rr, 0], [rr, -rr, Math.PI / 2], [rr, rr, Math.PI], [-rr, rr, -Math.PI / 2]].forEach(function (s, k) {
        var t0 = 0.02 + 0.06 * k + 0.04 * r();
        add({ surf: topF, u: s[0] + (r() - 0.5) * 0.03, v: s[1] + (r() - 0.5) * 0.03, ang: s[2], len: 2 * rr * (0.9 + 0.12 * r()), w: 0.005 + 0.002 * r(), wig: 0.55, step: 0.02, t0: t0, t1: t0 + 0.3, branches: 1 });
      });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { // short radial cracks from the column corners, later
        var t0 = 0.3 + 0.1 * r();
        add({ surf: topF, u: s[0] * (c2 + 0.01), v: s[1] * (c2 + 0.01), ang: Math.atan2(s[1], s[0]), len: (rr - c2) * 1.2, w: 0.004, wig: 0.7, step: 0.02, t0: t0, t1: t0 + 0.25, branches: 0 });
      });
      ribbons(list);
      var at = [x - B / 2 - 0.1, top + 0.3, z - B / 2];
      beat(0, p, at); await U.wait(500);
      beat(1, p, at); U.sfx('crack');
      var hit = false, drop = 0.05;
      await play(1800, function (t) {
        grow(list, t, 0.5 + 1.2 * smooth(seg(t, 0.35, 0.8)));
        if (t > 0.42 && !hit) { hit = true; beat(2, p, at); U.impact([x, top, z], { sfx: 'fail', size: 0.6, shake: 0.02 }); }
        ctx.setDef({ type: 'punch', i: ff.i, j: ff.j, s: drop * smooth(seg(t, 0.42, 0.7)) });
      });
      // See inside: the cone that sheared out, under the column, and the bars running under it
      ctx.setEye('footI'); restyle();
      var rb = c2 + 1.5 * d, cone = new R.Mesh(new R.CylinderGeometry(c2 * Math.SQRT2, rb * Math.SQRT2, d, 4, 1, false), M.foot);
      cone.geometry.rotateY(Math.PI / 4); cone.position.set(x, top - d / 2 - drop, z); G.add(cone);
      var e = new R.LineSegments(new R.EdgesGeometry(cone.geometry), new R.LineBasicMaterial({ color: CRACK, transparent: true, opacity: 0.95, depthTest: false }));
      e.position.copy(cone.position); e.renderOrder = 14; MK.add(e);
      finish(p, [x - rr, top + 0.05, z - rr]);
      return;
    }
    // bending and one way shear: seen from the front, the pad's front face
    var front = surf(V(x, 0, z - B / 2), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), null), curl = { k: 0 };
    var footM = ctx.foot;
    if (cause === 'fbend' && footM) { // a finer box so the pad edges can curl up (design.js rebuilds it on the next draw)
      var gg = new R.BoxGeometry(B, h, B, 16, 1, 16); footM.geometry.dispose(); footM.geometry = gg;
      footM.userData.b0 = Float32Array.from(gg.attributes.position.array);
    }
    function curlAt(lx) { var q = Math.max(0, (Math.abs(lx) - c2) / (B / 2 - c2)); return curl.k * q * q; }
    front = surf(V(x, 0, z - B / 2), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.y += curlAt(o.x - x); });
    await shot(B3(x - B / 2 - 0.25, -FD - 0.3, z - B / 2 - 0.2, x + B / 2 + 0.25, top + 0.5, z + B / 2), [-0.22, 0.12, -0.97], 30, 800);
    var at2 = [x - B / 2 - 0.1, top + 0.15, z - B / 2];
    if (cause === 'fbend') {
      p = { kind: 'progressive', part: 'footing ' + ff.name + ' under the column',
        chain: ['The soil pushes the pad up on both sides', 'Cracks open under the column', 'The bottom bars yield, the edges lift'],
        pill: 'Footing bends and cracks under the column (drawn exaggerated)',
        sentence: 'The soil pushed the footing up on both sides, so it bent and cracked under the column.' };
      [-1, 1].forEach(function (sd) {
        for (var q = 0; q < 3; q++) {
          var t0 = 0.12 + 0.15 * q + 0.05 * r();
          add({ surf: front, u: x + sd * (c2 * (0.2 + 0.4 * q) + 0.02 * r()), v: -FD + 0.002, ang: Math.PI / 2 + sd * 0.08 * q + (r() - 0.5) * 0.15, len: h * (0.65 - 0.15 * q), w: 0.006 - 0.0012 * q, wig: 0.6, step: 0.02, t0: t0, t1: t0 + 0.35, branches: q ? 0 : 1 });
        }
      });
      ribbons(list);
      beat(0, p, at2); await U.wait(400);
      U.sfx('creak');
      await play(2600, function (t) {
        if (t > 0.15 && S.v2.fail.beat === 0) beat(1, p, at2);
        if (t > 0.6 && S.v2.fail.beat === 1) beat(2, p, at2);
        curl.k = 0.07 * smooth(seg(t, 0.35, 1));
        if (footM) { // pad edges curl up (drawn about x10)
          var pa = footM.geometry.attributes.position, b0 = footM.userData.b0;
          for (var v = 0; v < pa.count; v++) { var lx = b0[3 * v], lz = b0[3 * v + 2]; pa.setY(v, b0[3 * v + 1] + Math.max(curlAt(lx), curlAt(lz))); }
          pa.needsUpdate = true; footM.geometry.computeVertexNormals(); footM.geometry.computeBoundingSphere();
        }
        grow(list, t, 0.5 + 0.9 * smooth(seg(t, 0.3, 1)));
      });
      ctx.setEye('footI'); restyle();
      S.v2.look.zone = [x - c2 - d, -FD - 0.02, z - B / 2, x + c2 + d, -FD + 0.14, z + B / 2]; // the bottom bars at the column faces glow
      finish(p, at2);
    } else { // shear1
      p = { kind: 'sudden', part: 'footing ' + ff.name + ' near the column face',
        chain: ['Shear near the column face is too high', 'A slanted crack runs through the pad'],
        pill: 'Footing cracks on a slant near the column',
        sentence: 'The footing is too thin for the shear near the column, so one slanted crack ran through it.' };
      var u0 = x + Math.min(B / 2 - 0.05, c2 + d * 1.6), u1 = x + c2 + 0.03;
      add({ surf: front, pts: jitterPath(r, [[u0, -FD + 0.01], [u0 - 0.25 * (u0 - u1), -FD + h * 0.3], [u1 + 0.15 * (u0 - u1), -FD + h * 0.8], [u1, top - 0.005]], 0.02, 0.012), w: 0.007, t0: 0.05, t1: 0.45, branches: 1, len: h });
      ribbons(list);
      beat(0, p, at2); await U.wait(500);
      beat(1, p, at2); U.sfx('crack');
      var hit2 = false;
      await play(1600, function (t) {
        grow(list, t, 0.5 + 1.0 * smooth(seg(t, 0.4, 0.8)));
        if (t > 0.45 && !hit2) { hit2 = true; U.impact([u0, -FD + h / 2, z - B / 2], { sfx: 'fail', size: 0.45, shake: 0.015 }); }
      });
      ctx.setEye('footI'); restyle();
      finish(p, at2);
    }
  }

  // ---- column: crushing (sudden) and slender bow (progressive), ground storey
  async function column(cause, res, ctx) {
    var cl = ctx.cl, col = ctx.col, x = ctx.x, z = ctx.z, c2 = ctx.halfC, fTop = ctx.fTop, yTop = lvY(1);
    var ym = (yTop + fTop) / 2, y0l = fTop + 0.075, zA = y0l + Math.round((ym - y0l) / 0.15) * 0.15;
    var r = rng(seed(cause)), list = [], add = function (o) { list = list.concat(crack(r, o)); };
    var cov = (S.COV.col + S.BAR.link) / 1000, cvc = (S.COV.col + S.BAR.link + S.BAR.col / 2) / 1000;
    if (cause === 'crush') {
      var band = [zA - 0.2, zA + 0.35], zc = (band[0] + band[1]) / 2, zh = band[1] - band[0];
      var p = { kind: 'sudden', part: 'column ' + cl.name + ', ground storey',
        chain: ['Column ' + cl.name + ' carries more than it can hold', 'Hairline cracks run up the faces', 'The cover spalls, the bars buckle out'],
        pill: 'Concrete crushes, bars buckle between stirrups',
        sentence: 'The column carries more load than its concrete and steel can hold together, so the concrete crushed and the bars buckled between two stirrups.' };
      bounce(true); // the two faces seen are in shade: the light off the ground lets the cracks read
      await near([x, (band[0] + band[1]) / 2, z], [-0.55, 0.12, -0.83], 3.0, 30);
      var F = surf(V(x, 0, z - c2), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1)), L = surf(V(x - c2, 0, z), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0));
      var Fc = surf(V(x, 0, z - c2 + cov + 0.0035), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1)), Lc = surf(V(x - c2 + cov + 0.0035, 0, z), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)); // on the rough core
      [F, L].forEach(function (sf) {
        for (var i = 0; i < 4; i++) {
          var u = (-0.8 + 1.6 * (i + 0.2 + 0.6 * r()) / 4) * c2, len = zh * (0.5 + 0.6 * r()), v = zc + (r() - 0.5) * zh * 0.8, t0 = 0.02 + 0.22 * r();
          add({ surf: sf, u: u, v: v - len / 2, ang: Math.PI / 2 + (r() - 0.5) * 0.25, len: len, w: 0.003 + 0.0016 * r(), wig: 0.7, t0: t0, t1: t0 + 0.25 });
        }
        for (var k = 0; k < 3; k++) {
          var len2 = zh * (1.1 + 0.5 * r()), t2 = 0.15 + 0.2 * r();
          add({ surf: sf, u: (r() - 0.5) * 1.5 * c2, v: zc - len2 / 2, ang: Math.PI / 2 + (r() - 0.5) * 0.2, len: len2, w: 0.0038 + 0.0016 * r(), wig: 0.6, t0: t2, t1: t2 + 0.3 });
        }
      });
      (function () { // the core crushes on one inclined plane at about 60 degrees, seen once the cover has gone: it rises
        // across the front face (the wedge above slid out, see roughCore) and meets the side face low down
        var hf = c2 - cov, y0 = zc - Math.tan(Math.PI / 3) * hf * 0.5, u1 = Math.min(hf * 0.95, -hf + (zc + 0.12 - y0) / Math.tan(Math.PI / 3));
        add({ surf: Fc, core: true, pts: jitterPath(r, [[-hf * 0.98, y0], [(u1 - hf) / 2, y0 + Math.tan(Math.PI / 3) * ((u1 - hf) / 2 + hf)], [u1, y0 + Math.tan(Math.PI / 3) * (u1 + hf)]], 0.012, 0.006), w: 0.0075, t0: 0.66, t1: 0.84, branches: 1, len: 2 * hf });
        add({ surf: Lc, core: true, pts: jitterPath(r, [[-hf * 0.98, y0 + 0.004], [0, y0 - 0.003], [hf * 0.98, y0]], 0.012, 0.006), w: 0.006, t0: 0.6, t1: 0.78, branches: 1, len: 2 * hf });
      })();
      ribbons(list);
      var at = [x - c2, zc, z - c2];
      beat(0, p, at); await U.wait(500);
      beat(1, p, at); U.sfx('crack');
      // after the cover goes: a rough broken core in the column's own concrete, torn cover lips round the band, the
      // four bars bowing out between two links (real dark ribbed steel, drawn exaggerated; v2look.js puts a soft warm
      // rim light on the buckled lengths only: S.v2.look.zone)
      var BOW = 0.022, HB = 0.135, rb = S.BAR.col / 2000, hf = c2 - cov; // bow (drawn about x2), half the buckled length
      var core = null, bars = [], ch = null, tGo = 0, mat0 = col ? col.material : null, cut = null;
      var RM = window.V3W ? window.V3W.mat.rubble() : S.v2.look && S.v2.look.roughConc ? S.v2.look.roughConc() : M.conc; // v3: broken concrete with its aggregate (image 17)
      function nz(px, py, pz, k) { // smooth position noise: shared edge vertices move together (no holes)
        return 0.5 + 0.25 * Math.sin(px * 173.1 + py * 61.7 + k) * Math.cos(pz * 141.3 - py * 37.9 + 2 * k) + 0.25 * Math.sin((px - pz) * 311.7 + py * 211.3 + 3 * k);
      }
      function slipF(lx, ly) { return ly - (-Math.tan(Math.PI / 3) * hf * 0.5 + Math.tan(Math.PI / 3) * (lx + hf)); } // > 0 above the crush plane
      function roughCore() { // crushed, broken up: rough faces a few mm in, the part above the inclined plane slid a little
        var cw = 2 * hf, g = new R.BoxGeometry(cw, 2 * HB, cw, 10, 14, 10), pa = g.attributes.position;
        for (var v = 0; v < pa.count; v++) {
          var px = pa.getX(v), py = pa.getY(v), pz = pa.getZ(v), side = Math.abs(Math.abs(py) - HB) > 0.002;
          if (side) {
            var dIn = 0.001 + 0.006 * nz(px, py, pz, 1), ex = Math.abs(px) >= hf - 1e-4, ez = Math.abs(pz) >= hf - 1e-4;
            if (ex) px -= Math.sign(px) * dIn; if (ez) pz -= Math.sign(pz) * dIn;
            py += (nz(px, py, pz, 4) - 0.5) * 0.008;
          }
          if (slipF(px, py) > 0) { px += 0.004; py -= 0.003; } // the wedge above the plane slid down and out
          pa.setXYZ(v, px, py, pz);
        }
        g.computeVertexNormals();
        var m = new R.Mesh(g, RM); m.position.set(x, zc, z); m.castShadow = true; m.receiveShadow = true; return m;
      }
      function lips() { // the torn cover left at the top and bottom of the band on each face: thick at the sound
        // concrete, broken back an irregular depth towards the middle of the band
        var out = [];
        [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (fn, fi) {
          [-1, 1].forEach(function (ud) {
            var g = new R.BoxGeometry(1, 1, 1, 12, 4, 1), pa = g.attributes.position;
            for (var v = 0; v < pa.count; v++) {
              var su = pa.getX(v) + 0.5, sv = pa.getY(v) + 0.5, outr = pa.getZ(v) > 0; // su along the face, sv 0 torn edge .. 1 band edge
              var u = (su - 0.5) * 2 * c2, dep = 0.025 + 0.06 * nz(u, ud, fi, 7) + (Math.abs(u) > c2 - 0.03 ? 0.03 : 0);
              var yy = zc + ud * (HB - (1 - sv) * dep), th = outr ? Math.max(0.0015, cov * Math.pow(sv, 0.6) * (0.75 + 0.25 * nz(u, yy, fi, 9))) : 0.0005;
              var off = c2 - cov + th;
              pa.setXYZ(v, x + (fn[0] ? fn[0] * off : u), yy, z + (fn[1] ? fn[1] * off : u));
            }
            g.computeVertexNormals();
            var m = new R.Mesh(g, RM); m.castShadow = true; m.receiveShadow = true; G.add(m); out.push(m);
          });
        });
        return out;
      }
      function letGo(t) {
        if (core) return;
        beat(2, p, at);
        if (col && S.v2.look) { cut = S.v2.look.cutConc(); cut.userData.u.uCut.value.set(zc - HB + 0.005, zc + HB - 0.005, x, z); cut.userData.u.uCutH.value.set(c2, 1); col.material = cut; }
        core = roughCore(); G.add(core); lips();
        [-1, 1].forEach(function (ud) { // the two links the bars buckle between (real steel), just inside the torn edges
          var yl = zc + ud * (HB - 0.03), e = c2 - cov + S.BAR.link / 2000, lr = S.BAR.link / 2000;
          [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (fn) {
            var lk = new R.Mesh(new R.BoxGeometry(fn[0] ? 2 * lr : 2 * e + 2 * lr, 2 * lr, fn[1] ? 2 * lr : 2 * e + 2 * lr), M.link);
            lk.position.set(x + fn[0] * e, yl, z + fn[1] * e); G.add(lk);
          });
        });
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (o) {
          var bx = x + o[0] * (c2 - cvc), bz = z + o[1] * (c2 - cvc), m = new R.Mesh(new R.CylinderGeometry(rb, rb, 2 * HB, 10, 14), M.steel);
          m.position.set(bx, zc, bz); m.userData.o = o; m.userData.b0 = Float32Array.from(m.geometry.attributes.position.array); G.add(m); bars.push(m);
        });
        ch = flakes(16, r, function (i, rr) {
          var onF = i % 2 === 0, u = (rr() - 0.5) * 1.6 * c2, v = zc + (rr() - 0.5) * 0.22;
          return onF ? { p: V(x + u, v, z - c2 - 0.01), nx: 0, nz: -1 } : { p: V(x - c2 - 0.01, v, z + u), nx: -1, nz: 0 };
        }, 0.02);
        tGo = t;
        if (window.V3W && window.V3W.rubble) { var rbl = window.V3W.rubble({ n: 16, size: [0.012, 0.045], spread: 0.42, seed: 23 }); rbl.position.set(x - 0.12, fTop + 0.002, z - 0.12); G.add(rbl); } // v3: broken cover on the footing at the foot of the column
        U.impact([x, zc, z - c2], { sfx: 'fail', size: 0.45, shake: 0.03 });
      }
      await play(2800, function (t) {
        if (t > 0.42) letGo(t);
        var b = BOW * smooth(seg(t, 0.45, 0.9));
        bars.forEach(function (m) { // bow outwards between the two links (fixed at the links, widest half way)
          var pa = m.geometry.attributes.position, b0 = m.userData.b0, o = m.userData.o, hl = HB - 0.03;
          for (var v = 0; v < pa.count; v++) { var yy = b0[3 * v + 1], w = Math.abs(yy) < hl ? Math.cos(Math.PI * yy / (2 * hl)) * b : 0; pa.setXYZ(v, b0[3 * v] + o[0] * w * 0.707, yy, b0[3 * v + 2] + o[1] * w * 0.707); }
          pa.needsUpdate = true; m.geometry.computeVertexNormals();
        });
        grow(list, t, 0.55 + 0.45 * smooth(seg(t, 0, 0.6)) + 0.5 * smooth(seg(t, 0.42, 1)), core ? [zc - HB, zc + HB] : null);
        if (ch) fall(ch, (t - tGo) * 2.8);
      });
      if (ch) await U.anim(500, function (t) { fall(ch, (1 - tGo) * 2.8 + 0.5 * t); });
      // the one highlight: a soft warm rim light on the buckled bar lengths (v2look.js), nothing painted on them
      if (S.v2.look) S.v2.look.zone = [x - c2 - 0.04, zc - HB + 0.04, z - c2 - 0.04, x + c2 + 0.04, zc + HB - 0.04, z + c2 + 0.04];
      finish(p, at);
      rec.restore = function () { if (col && mat0 && col.material === cut) col.material = mat0; };
      return;
    }
    // slender: the ground storey bows sideways (+x), tension cracks on the outer face, the inner face crushes
    var ph = yTop - fTop, pc = { s: 0 };
    function bow(y) { return pc.s * Math.cos(Math.PI * (y - ym) / ph); }
    var p2 = { kind: 'progressive', part: 'column ' + cl.name + ' at mid height',
      chain: ['Column ' + cl.name + ' is too slender', 'It bows sideways at mid height', 'The outer face cracks, the inner face crushes'],
      pill: 'Slender column bows at mid height (drawn exaggerated)',
      sentence: 'The column is too slender, so it bowed sideways at mid height: the outer face cracked open and the inner face crushed.' };
    bounce(true);
    await shot(B3(x - 1.2, fTop, z - 1.2, x + 1.2, yTop + 0.3, z + 1.2), [0.5, 0.15, -0.85], 32, 800);
    var Rf = surf(V(x + c2, 0, z), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), function (o) { o.x += bow(o.y); });
    var Ff = surf(V(x, 0, z - c2), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.x += bow(o.y); });
    for (var i2 = 0; i2 < 7; i2++) {
      var k2 = i2 - 3, v2 = ym + k2 * 0.22 + (r() - 0.5) * 0.06, t3 = 0.15 + 0.45 * Math.abs(k2) / 3 + 0.05 * r();
      add({ surf: Rf, u: c2 * (0.95 - 0.1 * r()), v: v2, ang: Math.PI + (r() - 0.5) * 0.15, len: 2 * c2 * (0.9 + 0.2 * r()), w: 0.005 + 0.002 * r(), wig: 0.5, t0: t3, t1: t3 + 0.28, branches: 0 });
      add({ surf: Ff, u: c2, v: v2 + (r() - 0.5) * 0.01, ang: Math.PI + (r() - 0.5) * 0.2, len: c2 * (0.5 + 0.4 * r()), w: 0.005, wig: 0.6, t0: t3 + 0.04, t1: t3 + 0.4, branches: 0 });
    }
    ribbons(list);
    var at2 = [x + c2, ym, z - c2];
    beat(0, p2, at2); await U.wait(500);
    beat(1, p2, at2); U.sfx('creak');
    var cr = null, tc = 0;
    await play(3600, function (t) {
      var e = Math.pow(t, 1.6); pc.s = 0.02 + 0.16 * e;
      ctx.setDef({ type: 'bow', m: col, s: pc.s });
      grow(list, t, 0.4 + 1.1 * e);
      if (t > 0.75 && !cr) {
        beat(2, p2, at2);
        cr = flakes(8, r, function (i, rr) { return { p: V(x - c2 - 0.01 + pc.s, ym + (rr() - 0.5) * 0.3, z + (rr() - 0.5) * 1.4 * c2), nx: -1, nz: 0 }; }, 0.02); tc = t;
        U.impact([x - c2 + pc.s, ym, z], { sfx: 'fail', size: 0.35, shake: 0.02 });
      }
      if (cr) fall(cr, (t - tc) * 3.6);
    });
    finish(p2, at2);
  }

  // ---- beams: bending crush (sudden), sag (progressive), diagonal shear (sudden)
  async function beam(cause, res, ctx) {
    var wb = ctx.wb, bm = ctx.beam, pos = bm.position, Lb = ctx.span, Db = ctx.D, ax = ctx.alongX, bw = S.BW / 1000;
    var yb = pos.y - Db / 2, yt = pos.y + Db / 2, r = rng(seed(cause)), list = [], add = function (o) { list = list.concat(crack(r, o)); };
    var sg = { s: 0 };
    function sagAt(u) { return sg.s * Math.sin(Math.PI * clamp(u / Lb + 0.5, 0, 1)); }
    var fz = ax ? pos.z - bw / 2 : pos.x - bw / 2; // the front face (towards the camera)
    var F = ax ? surf(V(pos.x, 0, fz), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1), function (o) { o.y -= sagAt(o.x - pos.x); })
      : surf(V(fz, 0, pos.z), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0), function (o) { o.y -= sagAt(o.z - pos.z); });
    function W(u, y) { return F(u, y, new R.Vector3()); }
    bounce(true); // from under the floor, in the bay in front of the beam: its side face and soffit read
    if (cause === 'bsag') { // review r6 H6: the whole span from the side, in the bay in front, just below the soffit, so
      // the sag reads as a curve against the dashed straight line (further out the edge beam would hide it)
      // the target sits right of the beam centre: the span shows whole between the tool rail and the panel
      var fH = 60, bay = ax ? st.b : st.a, dS = Math.min(bay - 0.35, 3.7), sh = 0.14 * Lb;
      await near([pos.x + (ax ? sh : 0), yb + 0.02, pos.z - (ax ? 0 : sh)], ax ? [0, -0.1, -0.995] : [-0.995, -0.1, 0], dS, fH, 900, { minK: 0.5, maxK: 1.6, minPolar: 0.3, maxPolar: Math.PI - 0.15 });
    } else await near([pos.x, yb, pos.z], ax ? [-0.25, -0.3, -0.92] : [-0.92, -0.3, -0.25], Math.min(4.2, 0.9 * Lb), 44, 900, { minK: 0.5, maxK: 1.6, minPolar: 0.3, maxPolar: Math.PI - 0.15 });
    var name = (wb.np === 2 ? 'inner' : 'edge') + ' beam', at = W(-Lb * 0.12, yb - 0.25).toArray(), p;
    var look = wb.np === 2 ? 'beamI' : 'beamE';
    if (cause === 'bsag') {
      p = { kind: 'progressive', part: name + ' at mid span',
        chain: ['The ' + name + ' is too shallow for its span', 'It sags, hairline cracks open underneath', 'It sags past the limit'],
        pill: 'Beam sags too far (drawn exaggerated)',
        sentence: 'The beam is strong enough but too shallow for its span, so it sagged too far.' };
      // hairline flexural cracks in the middle third only, uneven spacing (about +-40 %), uneven heights and widths,
      // the middle ones first and longest (review r6 H6: never an even comb)
      var dn = Math.max(0.08, Db - st.t / 1000), half = 0.2 * Lb, uc = -half + (r() - 0.5) * 0.05, cs = [];
      while (uc < half) { cs.push(uc); uc += (2 * half / 6) * (0.6 + 0.8 * r()); }
      cs.forEach(function (u) {
        var m = 1 - Math.abs(u) / (half * 1.25), t0 = 0.12 + 0.45 * (1 - m) + 0.08 * r();
        add({ surf: F, u: u, v: yb + 0.003, ang: Math.PI / 2 + (r() - 0.5) * 0.35, len: dn * (0.3 + 0.55 * m) * (0.7 + 0.5 * r()), w: 0.0022 + 0.0035 * m * (0.5 + r()),
          wig: 0.9, step: 0.012, t0: t0, t1: t0 + 0.25 + 0.15 * r(), branches: r() < 0.35 * m ? 1 : 0 });
      });
      ribbons(list);
      function atS() { return W(0, yb - 0.03).toArray(); } // the label sits at the deepest point of the sag
      at = atS();
      beat(0, p, at); await U.wait(500);
      dashed(surf(ax ? V(pos.x, yb, fz) : V(fz, yb, pos.z), ax ? V(1, 0, 0) : V(0, 0, 1), V(0, 1, 0), ax ? V(0, 0, -1) : V(-1, 0, 0)), -Lb / 2 - 0.15, Lb / 2 + 0.15, -0.004);
      beat(1, p, at); U.sfx('creak');
      await play(3000, function (t) {
        sg.s = 0.2 * smooth(t); ctx.setDef({ type: 'sag', m: bm, s: sg.s }); // drawn about x10
        if (t > 0.7 && S.v2.fail.beat === 1) { at = atS(); beat(2, p, at); }
        grow(list, t, 0.5 + 0.8 * smooth(t));
      });
      at = atS();
      finish(p, at);
      return;
    }
    if (cause === 'bbend') {
      p = { kind: 'sudden', part: name + ', top concrete at mid span',
        chain: ['The ' + name + ' is too shallow for its moment', 'The top concrete splits and crushes', 'The beam drops'],
        pill: 'Top concrete crushes at mid span',
        sentence: 'The section is too shallow, so the top concrete crushed at mid span and the beam broke suddenly.' };
      for (var i2 = 0; i2 < 5; i2++) { var t1 = 0.02 + 0.1 * r(); add({ surf: F, u: (i2 - 2) * Lb / 12, v: yb + 0.003, ang: Math.PI / 2, len: Db * 0.3, w: 0.003, wig: 0.5, step: 0.02, t0: t1, t1: t1 + 0.3, branches: 0 }); }
      var wl = Math.min(Lb * 0.3, 1.2 * Db);
      for (var j = 0; j < 6; j++) { // short horizontal splitting cracks in the top, then the wedge
        var t2 = 0.3 + 0.15 * r(), sd = j % 2 ? 1 : -1;
        add({ surf: F, u: sd * wl * (0.1 + 0.35 * r()), v: yt - 0.03 - 0.05 * r(), ang: (sd > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.3, len: wl * (0.3 + 0.3 * r()), w: 0.005, wig: 0.8, step: 0.015, t0: t2, t1: t2 + 0.2 });
      }
      [-1, 1].forEach(function (sd) { add({ surf: F, u: sd * wl / 2, v: yt - 0.003, ang: -Math.PI / 2 - sd * 0.6, len: Db * 0.28, w: 0.006, wig: 0.5, step: 0.015, t0: 0.42, t1: 0.6, branches: 0 }); });
      ribbons(list);
      beat(0, p, at); await U.wait(500);
      beat(1, p, at); U.sfx('crack');
      var ch = null, tg = 0;
      await play(1900, function (t) {
        if (t > 0.55 && !ch) {
          beat(2, p, at);
          ch = flakes(12, r, function (i3, rr) { var u3 = (rr() - 0.5) * wl, w3 = W(u3, yt - 0.04 - 0.06 * rr()); return ax ? { p: w3, nx: 0, nz: -1, up: 0.8 } : { p: w3, nx: -1, nz: 0, up: 0.8 }; }, 0.02);
          tg = t; U.impact(W(0, yt - 0.05).toArray(), { sfx: 'fail', size: 0.5, shake: 0.03 });
        }
        sg.s = 0.01 * smooth(seg(t, 0, 0.5)) + 0.06 * smooth(seg(t, 0.6, 0.85)); ctx.setDef({ type: 'sag', m: bm, s: sg.s });
        grow(list, t, 0.5 + 0.8 * smooth(seg(t, 0.4, 0.9)));
        if (ch) fall(ch, (t - tg) * 1.9);
      });
      finish(p, at);
      return;
    }
    // bshear: ONE diagonal crack near the support (the end nearer the camera's left)
    p = { kind: 'sudden', part: name + ' near the support',
      chain: ['Shear near the support is too high', 'One diagonal crack runs up towards the load', 'It opens along the bottom bars'],
      pill: 'One diagonal crack opens near the support',
      sentence: 'The stirrups are too far apart for the shear near the support, so one diagonal crack opened at once and the beam gave no warning.' };
    var dd = Db - 0.05, us = -Lb / 2, u0 = us + 0.75 * dd, ybar = yb + 0.05;
    var way = [[u0, yb + 0.003], [u0 + 0.06 * dd, yb + 0.2 * Db], [u0 + 0.6 * dd, yb + 0.7 * Db], [u0 + 1.25 * dd, yt - 0.05]];
    add({ surf: F, pts: jitterPath(r, way, 0.02, 0.012), w: 0.008, t0: 0.05, t1: 0.4, branches: 1, len: Db });
    add({ surf: F, pts: jitterPath(r, [[u0 + 0.02, ybar], [us + 0.02, ybar - 0.005]], 0.02, 0.008), w: 0.006, t0: 0.55, t1: 0.8, branches: 0, len: 0.75 * dd });
    ribbons(list);
    var at3 = W(u0 + 0.6 * dd, yb - 0.25).toArray();
    beat(0, p, at3); await U.wait(500);
    beat(1, p, at3); U.sfx('crack');
    var hit = false;
    await play(1800, function (t) {
      grow(list, t, 0.5 + 1.2 * smooth(seg(t, 0.35, 0.8)));
      if (t > 0.55 && !hit) { hit = true; beat(2, p, at3); U.impact(W(u0 + 0.5 * dd, pos.y).toArray(), { sfx: 'fail', size: 0.5, shake: 0.02 }); }
    });
    ctx.setEye(look); restyle();
    var a3 = W(us, yb - 0.02), b3 = W(u0 + 1.3 * dd, yt + 0.02); // the links over the crack glow
    S.v2.look.zone = [Math.min(a3.x, b3.x) - (ax ? 0 : 0.2), a3.y, Math.min(a3.z, b3.z) - (ax ? 0.2 : 0), Math.max(a3.x, b3.x) + (ax ? 0 : 0.2), b3.y, Math.max(a3.z, b3.z) + (ax ? 0.2 : 0)];
    finish(p, at3);
  }

  // ---- slab: the two way envelope underneath, the panel sags (progressive)
  async function slab(res, ctx) {
    var sm = ctx.slab, gp = sm.geometry.parameters, sx = sm.position.x, sz = sm.position.z, a = st.a, b = st.b, t = ctx.t, y = ctx.y;
    var r = rng(seed('slab')), list = [], add = function (o) { list = list.concat(crack(r, o)); }, sg = { s: 0 };
    var p = { kind: 'progressive', part: 'slab panel, underside at mid panel',
      chain: ['The slab is too thin for its span', 'Cracks open underneath from the corners', 'The panel sags (drawn exaggerated)'],
      pill: 'Slab sags and cracks underneath',
      sentence: ctx.mode === 'crush' ? 'The slab is too thin for its moment, so cracks opened underneath from the corners and it sagged.' : 'The slab is too thin for its span, so it sagged too far and cracked underneath.' };
    bounce(true);
    await near([sx, y - t - 0.1, sz], [-0.42, -0.62, -0.66], 3.3, 52, 900, { minK: 0.5, maxK: 1.6, minPolar: 0.3, maxPolar: Math.PI - 0.15 }); // from under the panel, looking up
    var under = surf(V(sx, y - t, sz), V(1, 0, 0), V(0, 0, 1), V(0, -1, 0), function (o) { o.y -= sg.s * Math.cos(Math.PI * (o.x - sx) / gp.width) * Math.cos(Math.PI * (o.z - sz) / gp.depth); });
    var ha = a / 2 - 0.15, hb = b / 2 - 0.15, longX = a >= b, e = Math.abs(ha - hb);
    var n1 = longX ? [-e, 0] : [0, -e], n2 = longX ? [e, 0] : [0, e];
    if (e > 0.05) add({ surf: under, pts: jitterPath(r, [n1, n2], 0.04, 0.03), w: 0.012, t0: 0.05, t1: 0.35, branches: 2, len: 2 * e });
    [[-ha, -hb], [ha, -hb], [ha, hb], [-ha, hb]].forEach(function (c, k) {
      var n = longX ? (c[0] < 0 ? n1 : n2) : (c[1] < 0 ? n1 : n2), t0 = 0.25 + 0.06 * k + 0.04 * r();
      add({ surf: under, pts: jitterPath(r, [n, [n[0] + (c[0] - n[0]) * 0.5 + (r() - 0.5) * 0.08, n[1] + (c[1] - n[1]) * 0.5 + (r() - 0.5) * 0.08], [c[0] * 0.92, c[1] * 0.92]], 0.04, 0.03), w: 0.01, t0: t0, t1: t0 + 0.35, branches: 2, len: Math.hypot(c[0] - n[0], c[1] - n[1]) });
    });
    for (var i = 0; i < 4; i++) { // fine cracks beside the middle line
      var t1 = 0.4 + 0.1 * r(), off = (i % 2 ? 1 : -1) * (0.18 + 0.12 * r());
      add({ surf: under, u: longX ? (r() - 0.5) * e : off, v: longX ? off : (r() - 0.5) * e, ang: longX ? 0 : Math.PI / 2, len: Math.max(0.4, e * 0.8), w: 0.006, wig: 0.5, step: 0.04, t0: t1, t1: t1 + 0.3, branches: 0 });
    }
    ribbons(list);
    var at = [sx - a * 0.2, y - t - 0.35, sz - b * 0.2];
    beat(0, p, at); await U.wait(500);
    beat(1, p, at); U.sfx('creak');
    await play(3000, function (tt) {
      sg.s = 0.16 * smooth(seg(tt, 0.1, 1)); ctx.setDef({ type: 'sagSlab', m: sm, s: sg.s });
      if (tt > 0.6 && S.v2.fail.beat === 1) beat(2, p, at);
      grow(list, tt, 0.5 + 0.8 * smooth(tt));
    });
    S.v2.look.zone = [sx - 0.55, y - t - sg.s - 0.05, sz - 0.55, sx + 0.55, y - t + 0.08, sz + 0.55]; // in See inside the mid panel bars glow
    finish(p, at);
  }

  // ---- the failure entry point (design.js test(): await X.fail(cause, res, ctx))
  async function fail(cause, res, ctx) {
    begin(cause);
    try {
      if (cause === 'soil') await soil(res, ctx);
      else if (cause === 'punch' || cause === 'fbend' || cause === 'shear1') await footing(cause, res, ctx);
      else if (cause === 'crush' || cause === 'slender') await column(cause, res, ctx);
      else if (cause === 'bbend' || cause === 'bsag' || cause === 'bshear') await beam(cause, res, ctx);
      else await slab(res, ctx);
    } catch (e) { console.error('v2fail ' + cause, e); if (rec) rec.running = false; }
    S.v2.fail.phase = 'after';
  }

  // ---- the pass beat (5.4): the load path read, slab -> beam -> column -> footing -> soil, 0.5 s each, all green
  async function pass(res) {
    reset();
    G = new R.Group(); G.name = 'v2pass'; U.G.add(G);
    var c = res.focus || res.cols[5], i = c.i, j = c.j, x = gx(i), z = gz(j), n = st.n, yR = lvY(n), cs = st.c / 2000, B = st.B;
    var i0 = Math.min(i, 2), j0 = Math.min(j, 1), px = gx(i0) + st.a / 2, pz = gz(j0) + st.b / 2, fTop = -FD + st.h / 1000;
    var pts = [V(px, yR + 0.03, pz), V(px, yR + 0.03, z), V(x, yR + 0.03, z), V(x - cs - 0.03, yR - 0.1, z - cs - 0.03), V(x - cs - 0.03, fTop + 0.02, z - cs - 0.03),
      V(x - B / 2 + 0.05, fTop + 0.02, z - B / 2 - 0.02), V(x - B / 2 + 0.05, -FD - 0.05, z - B / 2 - 0.02), V(x, -FD - 0.6, z - B / 2 - 0.02)];
    var legs = [[0, 1], [1, 3], [3, 4], [4, 6], [6, 7]]; // slab, beam, column, footing, soil
    ui.beat = true; S.v2.fail.phase = 'pass';
    var head = CUES.glow(G, pts[0].clone(), GREEN, { px: 70, pulse: 0 });
    try {
      for (var k = 0; k < legs.length; k++) {
        var a = legs[k][0], b = legs[k][1], ln = null;
        await U.anim(500, function (t) {
          var sub = pts.slice(a, b + 1), tot = 0, lens = [];
          for (var q = 1; q < sub.length; q++) { var l = sub[q].distanceTo(sub[q - 1]); lens.push(l); tot += l; }
          var want = tot * smooth(t), acc = 0, out = [sub[0].clone()];
          for (var q2 = 1; q2 < sub.length; q2++) {
            if (acc + lens[q2 - 1] >= want) { out.push(sub[q2 - 1].clone().lerp(sub[q2], (want - acc) / (lens[q2 - 1] || 1))); break; }
            acc += lens[q2 - 1]; out.push(sub[q2].clone());
          }
          if (ln) { G.remove(ln); ln.children.forEach(function (m) { m.geometry.dispose(); }); }
          ln = out.length > 1 && out[0].distanceTo(out[out.length - 1]) > 0.01 ? CUES.line(G, out, GREEN, { w: 5, halo: 1.5 }) : null;
          if (head) head.position.copy(out[out.length - 1]);
        });
      }
      await U.wait(600);
    } finally {
      ui.beat = false;
      if (G) { U.G.remove(G); dispose(G); G = null; }
      S.v2.fail.phase = null; U.dirty = true;
    }
  }

  // ---- state, replay
  function last() {
    return rec ? { failed: rec.failed, part: rec.part, cause: rec.cause, sentence: rec.sentence, chain: rec.chain.slice(), pill: rec.pill, kind: rec.kind, showing: !!rec.showing }
      : { failed: false, part: null, cause: null, sentence: '', chain: [], pill: '', kind: '', showing: false };
  }
  async function replay() { // the same design, intact again, then the same event (the trainee's inputs are unchanged)
    if (!rec) return last();
    for (var i = 0; i < 400 && ui.busy; i++) await U.wait(50);
    S.draw(); // rebuild the intact building (test() redraws only when a change is pending)
    await S.test();
    return last();
  }

  S.on('draw', function () { if (rec && rec.restore) { rec.restore(); rec.restore = null; } reset(); });
  S.on('test0', function () { reset(); });
  var eyeWas = st.eye;
  (function watch() { // follow the See inside switch; keep the design.js failure cues hidden while this file's marks show
    requestAnimationFrame(watch);
    if (st.eye !== eyeWas) { eyeWas = st.eye; restyle(); if (pillAt && rec && rec.showing && !ui.busy) U.label('l6x', pillAt, pillTxt, 'bad', 8); }
    // review r6: never the design.js red glow (CUES.glow RED at the governing member) while a failure shows, whatever
    // the path (during a Test the load path cues show until the event starts)
    var hide = !!(ui.failed && ((rec && rec.showing) || !ui.busy));
    if (hide && S.groups.cue.visible) { S.groups.cue.visible = false; U.dirty = true; }
  })();

  // pattern section 5 (review r6 M10): the why card of a failing Test carries "Replay the failure" (S4 v2fail.js replayButton)
  function replayButton() {
    var why = document.getElementById('why'); if (!why) return;
    var old = document.getElementById('bReplay'); if (old) old.remove();
    var bs = why.querySelector('.bs');
    if (!bs) { bs = document.createElement('div'); bs.className = 'bs'; why.appendChild(bs); }
    var b = document.createElement('button'); b.className = 'btn'; b.id = 'bReplay'; b.type = 'button';
    b.textContent = 'Replay the failure';
    b.onclick = function () { replay(); };
    bs.appendChild(b);
  }
  if (U.why) {
    var why0 = U.why;
    U.why = function (P) { var r = why0.apply(this, arguments); if (P && ui.res && !ui.res.pass) replayButton(); return r; };
  }

  S.X.fail = fail;
  S.X.pass = pass;
  function marksOn(on) { if (MK) MK.visible = on !== false; U.dirty = true; return Promise.resolve(!!MK); }
  S.v2.fail = { ready: true, last: last, replay: replay, marksOn: marksOn, phase: null, t0: 0, tau: 0, beat: 0, marks: null };
})();

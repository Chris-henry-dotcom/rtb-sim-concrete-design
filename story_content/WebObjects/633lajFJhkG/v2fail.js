/* BDCBD501 S2 slab lab v2: failure events, cracks, replay (V2-02). Seam file (fix/V2-PATTERN.md section 5).
   Loaded after design.js and v2look.js; uses only window.__S2 (design.js internals and the v2 hook bus).
   S.X.fail(pn, res, mode, ctx) plays one event per cause (plan fix/research/v2-plan-S2.md section 5; failure research
   fix/research/v2-failure-modes.md section 3):
   bend    one-way, PROGRESSIVE: the load comes on in 3 steps of 0.6 s; hairline cracks open under the slab parallel to
           the beams, more at about the bar spacing with each step; the bars yield and a hinge opens at mid span (a
           shallow V); See inside: only the main bars in the cracked band glow; last beat a low side view of the fold.
   yield   two-way, PROGRESSIVE: cracks under the panel from the corners at 45 degrees, joined by a ridge along the
           long side; the panel folds into a shallow tent and the corners lift; last beat See inside.
   defl    the soffit sags against a straight dashed line; a sag dimension and the stated drawing factor.
   spacing no scene event: the banner sentence and the spoken line only.
   Cracks are dark ribbons (irregular polylines with branches and varying width) on the soffit, growing with the
   event time. Every beat is a function of the event fraction tau (S.v2.fail.at(tau) redraws any moment).
   S.v2.fail.last() = { failed, part, cause, sentence }; S.v2.fail.replay() restores the intact slab and replays. */
(function () {
  'use strict';
  var S = window.__S2; if (!S) { console.error('v2fail.js: design.js missing'); return; }
  var U = S.U, R = S.R, ui = S.ui;
  S.v2 = S.v2 || {};
  var HS = S.HS || 2.7, BW = S.BW || 0.23;
  var OFF = 0.003;                 // cracks sit just under the soffit (m)
  var WSCALE = 1.7;                // crack widths drawn wider so a hairline reads from under the slab (about 2 px)
  var CRACK = 0x16171a, REDC = 0x6A0C05, NAVY = 0x0F2E5A; // deep red: the sag line reads on the concrete face (gate 7)
  var rec = null, cur = null;      // last record; the current event { pn, p, frame, G }

  function fm(v, dp) { return v === null || v === undefined || isNaN(v) ? '·' : (+v).toFixed(dp); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function rng(seed) { // mulberry32: the same design gives the same cracks (Replay shows the same event)
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function W3(pn, x, y, z) { var p = pn.g.position; return [p.x + x, p.y + y, p.z + z]; }

  // ---- shapes of the slab (local x across the short span, z along the long side), drawn metres down, clear spans
  function shapes(pn) {
    var s = pn.res.s, hx = s.lx / 2, hz = s.ly / 2;
    function xi(x) { return clamp((x + hx) / s.lx, 0, 1); }
    return {
      bow: function (x, z) { var q = xi(x); return pn.res.two ? Math.sin(Math.PI * q) * Math.sin(Math.PI * clamp((z + hz) / s.ly, 0, 1)) : 3.2 * (q - 2 * q * q * q + q * q * q * q); },
      vee: function (x) { var q = xi(x); return 1 - Math.abs(2 * q - 1); }, // hinge at mid span: two straight halves
      tent: function (x, z) { var a = Math.min(hx, hz); return clamp(Math.min(hx - Math.abs(x), hz - Math.abs(z)) / a, 0, 1); },
      lift: function (x, z) { // the corners rise off the beams as the panel folds
        var a = 0.55 * Math.min(hx, hz), ex = smooth((Math.abs(x) - (hx - a)) / (a + BW)), ez = smooth((Math.abs(z) - (hz - a)) / (a + BW));
        return ex * ez;
      }
    };
  }
  function setShape(pn, f) { // f(x, z) metres down; both faces of the slab follow (as design.js deform)
    var m = pn.parts.slab; if (!m) return;
    var pos = m.geometry.attributes.position, o = m.userData.orig;
    if (!o) o = m.userData.orig = Float32Array.from(pos.array);
    for (var i = 0; i < pos.count; i++) pos.setY(i, o[3 * i + 1] - f(o[3 * i], o[3 * i + 2]));
    pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    U.dirty = true;
  }

  // ---- cracks: a random walk with a preferred direction, widest in the middle, tapering to the tips, with branches.
  // Points are (x, z) on the soffit plane.
  function walk(r, x0, z0, ang, len, step, wig, box) {
    var pts = [[x0, z0]], a = ang, x = x0, z = z0, n = Math.max(3, Math.ceil(len / step));
    for (var i = 0; i < n; i++) {
      a += (r() - 0.5) * wig; a = a * 0.72 + ang * 0.28;
      var s = step * (0.6 + 0.8 * r());
      x += Math.cos(a) * s; z += Math.sin(a) * s;
      if (box && (Math.abs(x) > box[0] || Math.abs(z) > box[1])) { x = clamp(x, -box[0], box[0]); z = clamp(z, -box[1], box[1]); pts.push([x, z]); break; }
      pts.push([x, z]);
    }
    return pts;
  }
  function crack(r, o) {
    var out = [], pts = walk(r, o.x, o.z, o.ang, o.len, o.step || 0.06, o.wig || 0.7, o.box), n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(o.w * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * clamp(k * 0.92 + 0.04, 0, 1)), 0.6)) * (0.65 + 0.7 * r())); }
    out.push({ pts: pts, w: w.map(function (x) { return x * WSCALE; }), t0: o.t0, t1: o.t1, open: o.open || 0, tag: o.tag || '' });
    var nb = o.branches == null ? (r() < 0.6 ? 1 + (r() < 0.3 ? 1 : 0) : 0) : o.branches;
    for (var b = 0; b < nb && (o.depth || 0) < 2; b++) {
      var at = Math.floor(n * (0.2 + 0.6 * r())), p = pts[at], q = pts[Math.min(n - 1, at + 1)];
      var la = Math.atan2(q[1] - p[1], q[0] - p[0]), ba = la + (r() < 0.5 ? -1 : 1) * (0.35 + 0.6 * r());
      var bt0 = o.t0 + (o.t1 - o.t0) * at / (n - 1);
      out = out.concat(crack(r, { x: p[0], z: p[1], ang: ba, len: o.len * (0.12 + 0.22 * r()), w: o.w * 0.5, step: (o.step || 0.06) * 0.7,
        wig: (o.wig || 0.7) * 1.3, box: o.box, t0: bt0, t1: bt0 + (o.t1 - o.t0) * 0.6, depth: (o.depth || 0) + 1, branches: o.depth ? 0 : (r() < 0.3 ? 1 : 0), tag: o.tag }));
    }
    return out;
  }
  var MAT_CRACK = null;
  function crackMat() {
    if (!MAT_CRACK) MAT_CRACK = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
    return MAT_CRACK;
  }
  var MAT_FAINT = null;
  function faint() { // in See inside the cracks stay but step back, so the bars read
    if (!MAT_FAINT) MAT_FAINT = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
    return MAT_FAINT;
  }
  function ribbonMesh(c, G) {
    var n = c.pts.length, g = new R.BufferGeometry(), idx = [];
    g.setAttribute('position', new R.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    for (var i = 0; i < n - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    var m = new R.Mesh(g, crackMat()); m.frustumCulled = false; m.renderOrder = 6; m.castShadow = m.receiveShadow = false;
    c.mesh = m; G.add(m); return m;
  }
  // grow each ribbon to tau, widen with `open` (c.open adds the hinge opening), follow the deflected soffit f(x, z)
  function updateCracks(list, tau, open, hinge, f) {
    list.forEach(function (c) {
      var g = c.mesh.geometry, pa = g.attributes.position, n = c.pts.length;
      var fr = seg(tau, c.t0, c.t1), tip = fr * (n - 1);
      for (var i = 0; i < n; i++) {
        var j = Math.min(i, tip), j0 = Math.floor(j), jt = j - j0, p0 = c.pts[j0], p1 = c.pts[Math.min(n - 1, j0 + 1)];
        var x = p0[0] + (p1[0] - p0[0]) * jt, z = p0[1] + (p1[1] - p0[1]) * jt;
        var a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        var taper = fr <= 0 ? 0 : clamp((tip - i) / 3 + 0.25, 0, 1), w = c.w[i] * (open + c.open * hinge) * taper;
        if (i > tip) w = 0;
        var nx = -dz / l * w / 2, nz = dx / l * w / 2;
        pa.setXYZ(2 * i, x + nx, HS - OFF - f(x + nx, z + nz), z + nz);
        pa.setXYZ(2 * i + 1, x - nx, HS - OFF - f(x - nx, z - nz), z - nz);
      }
      pa.needsUpdate = true; g.computeBoundingSphere();
      c.mesh.visible = fr > 0 && !ui.eye; c.mesh.material = crackMat(); // PATTERN §5: never free crack lines in See inside
    });
  }

  // crack patterns per cause; t0..t1 are fractions of the event
  function crackSet(pn, p, r) {
    var res = pn.res, s = res.s, hx = s.lx / 2, hz = s.ly / 2, box = [hx - 0.02, hz - 0.02], list = [];
    function add(o) { o.box = box; list = list.concat(crack(r, o)); }
    if (p.cause === 'bend') {
      // across the soffit at mid span, parallel to the beams (along z), at about the bar spacing, in the middle third;
      // the load steps (t 0..0.39) add cracks from the middle outwards; each crack is a few staggered pieces
      var sp = Math.max(0.1, s.s / 1000), half = Math.max(sp * 2, s.lx / 6), nC = Math.max(5, Math.round(2 * half / sp) + 1);
      var order = [];
      for (var i = 0; i < nC; i++) order.push(i - (nC - 1) / 2);
      order.sort(function (a, b) { return Math.abs(a) - Math.abs(b); });
      order.forEach(function (k, rank) {
        var x = k * sp + (r() - 0.5) * 0.45 * sp, frac = rank / Math.max(1, nC - 1);
        var step = frac < 0.25 ? 0 : frac < 0.6 ? 1 : 2, t0 = 0.02 + 0.13 * step + 0.06 * r(), reach = hz * (0.95 - 0.35 * Math.abs(k) / ((nC - 1) / 2 + 0.01));
        var z = -reach * (0.6 + 0.4 * r()), main = Math.abs(k) < 0.6 ? 1 : 0;
        while (z < reach) { // staggered pieces along the width, each one a little off the last
          var L = Math.min(reach - z, 0.7 + 1.6 * r());
          if (L < 0.25) break;
          add({ x: x + (r() - 0.5) * 0.05, z: z, ang: Math.PI / 2 + (r() - 0.5) * 0.2, len: L, w: (main ? 0.0055 : 0.0034) + 0.0016 * r(), step: 0.07, wig: 0.35,
            t0: t0 + 0.04 * r(), t1: t0 + 0.12 + 0.06 * r(), open: main ? 0.8 : 0.2, branches: r() < 0.3 ? 1 : 0 });
          z += L + 0.05 + 0.3 * r();
        }
      });
    } else if (p.cause === 'yield') {
      // envelope pattern: first short cracks round the centre, then lines from the corners at 45 degrees to the ridge
      // ends, then the ridge along the long side (ridge along z when ly >= lx)
      var alongZ = s.ly >= s.lx, a = Math.abs(hz - hx), m = Math.min(hx, hz);
      var ends = alongZ ? [[0, -a], [0, a]] : [[-a, 0], [a, 0]];
      for (var c0 = 0; c0 < 6; c0++) {
        var ang0 = (alongZ ? Math.PI / 2 : 0) + (r() - 0.5) * 0.5 + (c0 % 2) * Math.PI;
        add({ x: (r() - 0.5) * 0.3, z: (r() - 0.5) * 0.3, ang: ang0, len: m * (0.25 + 0.25 * r()), w: 0.0035 + 0.0015 * r(), step: 0.06, wig: 0.7, t0: 0.02 + 0.08 * r(), t1: 0.2 + 0.08 * r(), open: 0.8 });
      }
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (cn, i) {
        var e = alongZ ? ends[cn[1] < 0 ? 0 : 1] : ends[cn[0] < 0 ? 0 : 1], x0 = e[0], z0 = e[1], x1 = cn[0] * hx * 0.97, z1 = cn[1] * hz * 0.97;
        var L = Math.hypot(x1 - x0, z1 - z0), t0 = 0.12 + 0.06 * i * r() + 0.04 * r();
        add({ x: x0, z: z0, ang: Math.atan2(z1 - z0, x1 - x0), len: L, w: 0.0055 + 0.0015 * r(), step: 0.07, wig: 0.5, t0: t0, t1: t0 + 0.26, open: 1.0, branches: 2 });
        for (var k2 = 0; k2 < 3; k2++) { // short side cracks beside each yield line (the cracked band is a few cracks wide)
          var u = 0.2 + 0.6 * r(), xb = x0 + (x1 - x0) * u + (r() - 0.5) * 0.25, zb = z0 + (z1 - z0) * u + (r() - 0.5) * 0.25, t2 = t0 + 0.1 + 0.15 * r();
          add({ x: xb, z: zb, ang: Math.atan2(z1 - z0, x1 - x0) + (r() - 0.5) * 0.6, len: 0.3 + 0.5 * r(), w: 0.003 + 0.0012 * r(), step: 0.06, wig: 0.8, t0: t2, t1: t2 + 0.15, open: 0.3, branches: 0 });
        }
      });
      if (a > 0.05) {
        var tr = 0.2;
        add({ x: ends[0][0], z: ends[0][1], ang: alongZ ? Math.PI / 2 : 0, len: 2 * a + 0.05, w: 0.006, step: 0.07, wig: 0.45, t0: tr, t1: tr + 0.18, open: 1.1, branches: 2 });
      }
    }
    return list;
  }

  // ---- marks for the sag: the straight dashed line, the sagging soffit line and the sag dimension (thin tubes)
  function tube(G, pts, r, color, op) {
    var m = new R.Mesh(new R.TubeGeometry(new R.CatmullRomCurve3(pts), Math.max(2, pts.length * 2), r, 6, false),
      new R.MeshBasicMaterial({ color: color, transparent: op < 1, opacity: op, depthTest: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = 9; m.frustumCulled = false; G.add(m); return m;
  }
  function V3(x, y, z) { return new R.Vector3(x, y, z); }

  // ---- the plan per cause: part, sentence, label, camera
  function stepCause(res, mode) {
    if (mode === 'yield' || (mode === 'bend' && res.two)) return 'yield';
    if (mode === 'bend' || mode === 'crush') return 'bend';
    if (mode === 'defl') return 'defl';
    return 'spacing';
  }
  function plan(pn, res, mode) {
    var c = stepCause(res, mode), s = res.s, p = { cause: c };
    if (c === 'bend') {
      p.part = 'main bars at mid span'; p.dur = 4600; p.say = 's2d05';
      p.sentence = 'The slab had too little steel for the load, so the bars stretched and the cracks opened underneath.';
      p.title = 'Too little steel at mid span';
      p.eq = 'A<sub>s,prov</sub> ' + fm(res.AsProv, 0) + ' &lt; A<sub>s</sub> ' + fm(res.AsReq, 0) + ' mm²/m';
      p.label = 'Cracks under the slab at mid span';
    } else if (c === 'yield') {
      p.part = res.ok && res.ok.steel === false ? 'short span bars' : 'long span bars'; p.dur = 4600; p.say = 's2d07';
      p.sentence = 'The panel had too little steel for the load, so cracks opened from the corners to the middle.';
      p.title = 'Yield lines: too little steel in the panel';
      p.eq = res.ok && res.ok.steel === false ? 'short span A<sub>s,prov</sub> ' + fm(res.AsProv, 0) + ' &lt; ' + fm(res.AsReq, 0) + ' mm²/m'
        : 'long span A<sub>s,prov</sub> ' + fm(res.AsProv2, 0) + ' &lt; ' + fm(res.AsReq2, 0) + ' mm²/m';
      p.label = 'Yield lines under the panel';
    } else if (c === 'defl') {
      p.part = 'slab at mid span'; p.dur = 3000; p.say = 's2d06';
      p.sentence = 'The slab is too thin for its span, so it sags too much.';
      p.title = 'The slab sags too much';
      p.eq = 'L/d ' + fm(res.defl && res.defl.actual, 1) + ' &gt; ' + fm(res.defl && (res.defl.allowable || res.defl.allowed || res.defl.limit), 1);
      p.label = 'The slab sags at mid span';
    } else {
      p.part = res.two ? 'long span bars' : 'distribution bars'; p.dur = 1600; p.say = 's2v05';
      p.sentence = 'The ' + p.part + ' are too far apart, so there is too little steel across the slab.';
      p.title = 'Too little steel across the slab';
      p.eq = (res.two ? 'long span ' : 'distribution ') + fm(res.AsProv2, 0) + ' &lt; ' + fm(res.AsReq2, 0) + ' mm²/m';
      // B3: the label names the check that fails: the steel area, or a spacing limit
      p.label = res.ok && res.ok.steel2 === false ? 'Too little ' + (res.two ? 'long span' : 'distribution') + ' steel' : 'Bars too far apart';
    }
    p.s = s;
    return p;
  }

  // camera: under the soffit for cracks (OPEN 3: the orbit clamp is lifted for the event and kept until the trainee
  // changes the design, so the controls do not snap the camera back up); a low side view for the sag
  var dipped = false;
  function camFor(pn, p) {
    var s = pn.res.s, hx = s.lx / 2, hz = s.ly / 2, P = pn.g.position;
    if (p.cause === 'bend' || p.cause === 'spacing') { // low, just off the front edge, looking up along the cracks: the whole
      // soffit in view (spacing too: the bars read dark against the sky, the glowing ones light)
      return { p: [P.x + 0.9, 0.55, P.z + hz + 0.9], t: [P.x, HS + 0.2, P.z - hz * 0.3], fov: 58, under: true };
    }
    if (p.cause === 'yield') { // under the panel, from one corner, the whole soffit in view
      return { p: [P.x + hx * 0.55, 0.55, P.z + hz * 0.95], t: [P.x - 0.05, HS, P.z - hz * 0.12], fov: 56, under: true };
    }
    return frontCam(pn, 32, 0.25, 0.05); // sag: low side view at the front of the slab, square on to the span
  }
  // low and square on to the span, far enough that the slab and its beams fit the free part of the 1600 x 900 view
  // (between the tool rail and the panel: about 1050 px wide, centred near x 650), the target offset to that centre
  function frontCam(pn, fov, dy, dt) {
    var s = pn.res.s, hz = s.ly / 2, P = pn.g.position, t = HS - 0.1;
    var tanH = Math.tan(fov * Math.PI / 360) * 16 / 9, W = s.lx + 2 * BW + 0.6, D = Math.max(5.2, W * 1600 / (2 * tanH * 1050));
    var off = (800 - 650) * 2 * D * tanH / 1600;
    return { p: [P.x + off + 0.3, t - dy, P.z + hz + BW + D], t: [P.x + off, t - dt, P.z + hz], fov: fov, under: false };
  }
  function sideCam(pn) { return frontCam(pn, 30, 0.3, 0.1); } // the closing beat of the bend: the fold at mid span
  async function moveCam(c) {
    var ctl = U.ctl;
    await U.fly(c.p, c.t, 750, c.fov);
    if (ctl) { // keep the pose: the clamp the shot set would pull the camera up above the soffit
      ctl.minPolarAngle = 0.05; ctl.maxPolarAngle = c.under ? 2.75 : Math.max(ctl.maxPolarAngle, 1.62);
      ctl.minDistance = 0.5; ctl.maxDistance = Math.max(ctl.maxDistance, 30);
      dipped = true;
    }
  }
  function camBack() {
    if (!dipped) return; dipped = false;
    var sh = S.shot ? S.shot() : null; if (sh) U.shot(sh, 700);
  }
  if (S.on) S.on('change', function () { camBack(); clearMarks(); });

  // ---- v3 split section (owner ref 18, the intro's cut beam): when the main bars yield (one way slab), the slab opens
  // along a plane across the span (z = 0): its front half slides out towards the camera and fades, the back half shows its
  // rough cut face with the hinge crack in it, the bottom mesh stays, bends with the fold and the main bars neck at mid
  // span, lit like the lab marks failing steel (look.hot). Built by V3W.split; closed by a change, a rebuild or Replay.
  var VW = window.V3W || null, SPL = null, SPLX = null;
  function closeSplit() {
    if (!SPL) return;
    var pn = SPLX && SPLX.pn;
    SPL.dispose(); SPL = null; S.v2.fail.split = 0;
    if (SPLX && SPLX.crack) SPLX.crack.geometry.dispose();
    if (pn && pn.parts && pn.parts.v2bars && !ui.eye && S.v2.look && S.v2.look.eye) S.v2.look.eye(pn, false); // the cage goes with the split
    SPLX = null; U.dirty = true;
  }
  function openSplit(pn, p) {
    closeSplit();
    var look = S.v2.look, slab = pn.parts && pn.parts.slab, s = pn.res.s; if (!VW || !VW.split || !slab || !look || !look.addBars) return null;
    var t = s.t / 1000, W = s.lx + 2 * BW, D = s.ly + 2 * BW;
    var bars = look.addBars(pn); if (!bars) return null;
    SPL = VW.split(new R.Box3(new R.Vector3(-W / 2, HS, -D / 2), new R.Vector3(W / 2, HS + t, D / 2)), {
      parent: pn.g, axis: 'z', at: 0, gap: 1.3, material: look.materials && look.materials.conc && look.materials.conc.you ? look.materials.conc.you.slab : null, concrete: { marks: 'none', key: 's2slab' }, cutSize: 0.03, hide: [slab, cur && cur.G], rough: 0.004, seed: 5 + s.t });
    SPLX = { pn: pn, bars: [] };
    bars.children.forEach(function (im) { // the instanced bars, finer along their length so they bend with the fold
      var along = im.userData.v2bars, g0 = im.geometry, P = g0.parameters, n = Math.min(400, Math.round(P.height / 0.012));
      var g = new R.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, P.radialSegments, n, true); g.rotateZ(Math.PI / 2); if (along === 'z') g.rotateY(Math.PI / 2);
      g0.dispose(); im.geometry = g; var m0 = [];
      for (var i = 0; i < im.count; i++) { var mi = new R.Matrix4(); im.getMatrixAt(i, mi); m0.push(mi); }
      SPLX.bars.push({ im: im, along: along, top: !!im.userData.v2top, rest: Float32Array.from(g.attributes.position.array), m0: m0 });
    });
    // the hinge crack at mid span on the cut face, from the soffit up (it opens with the fold)
    var pl = SPL.plane(0.004);
    SPLX.crack = VW.crack({ plane: pl, from: [W / 2 + 0.01, 0.002], angle: Math.PI / 2, length: t * 0.85, width: 0.014, branches: 0.5, wander: 0.5, seed: 9 + s.t });
    SPLX.crack.material = SPLX.crack.material; SPL.group.add(SPLX.crack); SPLX.crack.userData.grow(0);
    return SPL;
  }
  function splitFrame(f, k) { // f(x, z): the fold (m down) as setShape draws it; k: 0..1 how far the bars have yielded
    if (!SPL) return;
    SPL.deform(function (x, y, z) { return [0, -f(x, z), 0]; });
    SPLX.bars.forEach(function (b) {
      var g = b.im.geometry, pa = g.attributes.position, r = b.rest;
      if (b.along === 'x') { // main bars: one shape for all of them (a one way fold depends on x only); they neck at mid span
        for (var i = 0; i < pa.count; i++) { var x = r[3 * i], d = x / 0.05, nk = b.top ? 1 : 1 - 0.5 * k * Math.exp(-d * d); pa.setXYZ(i, x, r[3 * i + 1] * nk - f(x, 0), r[3 * i + 2] * nk); }
        pa.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
      } else { // the bars across: each one drops with the fold where it lies
        var M = new R.Matrix4(), q = new R.Vector3();
        b.m0.forEach(function (mi, i) { q.setFromMatrixPosition(mi); M.copy(mi); M.setPosition(q.x, q.y - f(q.x, q.z), q.z); b.im.setMatrixAt(i, M); });
        b.im.instanceMatrix.needsUpdate = true;
      }
      b.im.frustumCulled = false;
    });
    if (SPLX.crack) { SPLX.crack.position.y = -f(0, 0); SPLX.crack.userData.grow(Math.min(1, 0.15 + k * 1.2)); SPLX.crack.scale.x = 1 + 1.6 * k; }
    SPL.update();
  }

  function clearMarks() {
    closeSplit();
    if (cur && cur.G && cur.G.parent) { cur.G.parent.remove(cur.G); cur.G.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    if (cur) cur.G = null;
    U.unlabel(/^l4[xe]$/);
    if (S.v2.look) S.v2.look.hot(null);
    U.dirty = true;
  }

  // ---- the event
  function seedOf(res) { var s = res.s; return 1000 * s.t + s.s * 7 + s.s2 * 13 + s.dia * 31 + s.dia2 * 57 + Math.round(s.lx * 100) + Math.round(s.ly * 10); }
  function build(pn, res, p) {
    var r = rng(seedOf(res) + p.cause.length * 977), sh = shapes(pn), s = res.s, hx = s.lx / 2, hz = s.ly / 2;
    if (cur && cur.G && cur.G.parent) cur.G.parent.remove(cur.G);
    var G = new R.Group(); G.name = 'v2fail'; G.userData.v2 = true; pn.g.add(G);
    var ev = { pn: pn, res: res, p: p, G: G, list: [], A0: pn.A || 0 };
    ev.list = crackSet(pn, p, r); ev.list.forEach(function (c) { ribbonMesh(c, G); });
    var look = S.v2.look, glassAt = p.cause === 'spacing' ? 0.05 : 0.76;
    ev.eyeAt = function (tau) { // See inside is the last beat of the crack scenes (no rebuild: the sag and cracks stay)
      // B5: bend and yield look inside only for a beat (the bars yield), then end on the solid soffit with the cracks
      var want = p.cause !== 'defl' && tau >= glassAt && (p.cause === 'spacing' || tau < 0.93);
      if (look && ev.eye !== want) { ev.eye = want; look.eye(pn, want); ui.eye = want; if (U.toolOn) U.toolOn('eye', want); }
    };
    if (p.cause === 'bend') {
      // the glow: main bars only, only across the cracked band (as crackSet), brightest at mid span
      var spz = Math.max(0.1, s.s / 1000), zoneX = Math.max(spz * 2, s.lx / 6) + 0.5 * spz;
      ev.zone = [pn.g.position.x - zoneX, pn.g.position.x + zoneX, pn.g.position.z - hz, pn.g.position.z + hz];
      ev.frame = function (tau) {
        // three load steps (0.6 s each at 4.6 s): the sag rises in steps; then the bars yield and the hinge opens
        var st3 = 0, k;
        for (k = 0; k < 3; k++) st3 += smooth(seg(tau, 0.13 * k, 0.13 * k + 0.05));
        var A = 0.012 * st3, h = smooth(seg(tau, 0.42, 0.74)), Ah = 0.2 * Math.pow(h, 1.4);
        var f = function (x, z) { return A * sh.bow(x, z) * (1 - h * 0.6) + Ah * sh.vee(x); };
        setShape(pn, f);
        updateCracks(ev.list, tau, 0.5 + 0.5 * smooth(seg(tau, 0, 0.42)), h, f);
        if (look) look.hot({ x: true, z: false, zone: ev.zone, soft: [0.5, 0.85], level: smooth(seg(tau, 0.26, 0.39)) * (tau >= glassAt ? 1 : 0.6) });
        ev.f = f;
      };
      ev.beats = [0, 0.13, 0.26, 0.42];
    } else if (p.cause === 'yield') {
      var fx = res.ok && res.ok.steel === false, fz = !fx || (res.ok && res.ok.steel2 === false);
      ev.zone = [pn.g.position.x - hx + 0.15, pn.g.position.x + hx - 0.15, pn.g.position.z - hz + 0.15, pn.g.position.z + hz - 0.15];
      // the glow only along the yield lines (as crackSet): corners to the ridge ends at 45 degrees, and the ridge
      var Px = pn.g.position.x, Pz = pn.g.position.z, alongZ = s.ly >= s.lx, ya = Math.abs(hz - hx);
      var ye = alongZ ? [[0, -ya], [0, ya]] : [[-ya, 0], [ya, 0]], ylines = [[Px + ye[0][0], Pz + ye[0][1], Px + ye[1][0], Pz + ye[1][1]]];
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (cn) {
        var e = alongZ ? ye[cn[1] < 0 ? 0 : 1] : ye[cn[0] < 0 ? 0 : 1];
        ylines.push([Px + e[0], Pz + e[1], Px + cn[0] * hx * 0.97, Pz + cn[1] * hz * 0.97]);
      });
      ev.frame = function (tau) {
        var st3 = 0, k;
        for (k = 0; k < 3; k++) st3 += smooth(seg(tau, 0.13 * k, 0.13 * k + 0.05));
        var A = 0.01 * st3, h = smooth(seg(tau, 0.42, 0.74)), At = 0.17 * Math.pow(h, 1.4), Lc = 0.035 * smooth(seg(tau, 0.5, 0.74));
        var f = function (x, z) { return A * sh.bow(x, z) * (1 - h * 0.6) + At * sh.tent(x, z) - Lc * sh.lift(x, z); };
        setShape(pn, f);
        updateCracks(ev.list, tau, 0.5 + 0.5 * smooth(seg(tau, 0, 0.42)), h, f);
        if (look) look.hot({ x: fx, z: fz, zone: ev.zone, lines: ylines, band: 0.55, level: smooth(seg(tau, 0.26, 0.39)) * (tau >= glassAt ? 1 : 0.6) });
        ev.f = f;
      };
      ev.beats = [0, 0.13, 0.26, 0.42];
    } else if (p.cause === 'defl') {
      // drawn sag at mid span (m) and the factor it is drawn at
      var Ad = Math.max(ev.A0, clamp(0.28 + 0.1 * Math.min(1, (res.uD || 100) / 100 - 1), 0.2, 0.4)), real = Math.max(0.1, res.delta || 0);
      p.k = Math.round(Ad * 1000 / real); p.real = real; p.Ad = Ad;
      var two = !!res.two, zf = two ? 0 : hz + BW, ext = two ? 0 : 0.004;
      var dashes = [], prof = null, dim = new R.Group(); G.add(dim);
      var y0 = HS;
      for (var i = 0, nD = 22; i < nD; i++) { // straight dashed line from support to support at the soffit level
        var xa = -hx + (2 * hx) * i / nD, xb = xa + (2 * hx) / nD * 0.55;
        dashes.push(tube(G, [V3(xa, y0, zf + ext), V3(xb, y0, zf + ext)], 0.013, NAVY, 1));
      }
      ev.frame = function (tau) {
        var e = smooth(seg(tau, 0, 0.55)), A = ev.A0 + (Ad - ev.A0) * e;
        var f = function (x, z) { return A * sh.bow(x, z); };
        setShape(pn, f);
        dashes.forEach(function (d, j) { d.visible = tau >= 0.08 + 0.12 * j / dashes.length; });
        if (prof) { G.remove(prof); prof.geometry.dispose(); prof = null; }
        if (tau > 0.45) { // the sagging soffit: the ONE highlight (red), along the edge (one-way) or mid width (two-way)
          var pts = []; for (var q = 0; q <= 40; q++) { var x = -hx - (two ? 0 : BW) + (2 * hx + (two ? 0 : 2 * BW)) * q / 40; pts.push(V3(x, HS - f(x, 0) - 0.004, zf + ext * 2)); }
          prof = tube(G, pts, 0.02, REDC, clamp((tau - 0.45) / 0.15, 0, 1)); prof.renderOrder = 10;
        }
        U.clear(dim);
        if (tau > 0.62) { // sag dimension at mid span, between the dashed line and the soffit
          var yb = HS - f(0, 0), xd = 0.16, tk = 0.07;
          tube(dim, [V3(xd, y0 - 0.01, zf + 0.01), V3(xd, yb + 0.01, zf + 0.01)], 0.009, NAVY, 1);
          tube(dim, [V3(xd - tk, y0, zf + 0.01), V3(xd + tk, y0, zf + 0.01)], 0.009, NAVY, 1);
          tube(dim, [V3(xd - tk, yb, zf + 0.01), V3(xd + tk, yb, zf + 0.01)], 0.009, NAVY, 1);
          tube(dim, [V3(0.02, yb, zf + 0.01), V3(xd - tk, yb, zf + 0.01)], 0.004, NAVY, 0.8);
        }
        ev.f = f;
      };
      ev.beats = [0, 0.45, 0.62];
    }
    if (p.cause === 'spacing') { // no crack event: See inside, the bars across the slab (z) glow over the whole panel
      ev.zone = [pn.g.position.x - hx, pn.g.position.x + hx, pn.g.position.z - hz, pn.g.position.z + hz];
      ev.frame = function (tau) {
        if (look) look.hot({ x: false, z: true, zone: ev.zone, level: smooth(seg(tau, 0.1, 0.6)) });
        ev.f = function () { return 0; };
      };
      ev.beats = [0];
    }
    G.userData.cracks = ev.list;
    return ev;
  }

  var RB = null;
  // R2: the Why card holds the numbers, the rule and the cause chain step by step; it repeats no spoken sentence
  function chainOf(p, res) {
    var o = res.ok || {}, two = res.two;
    if (p.cause === 'bend') return { eq: 'A<sub>s</sub> = M / (0.95 f<sub>y</sub> z) ≤ A<sub>s,prov</sub>', steps: [
      'The load bends the slab, so its bottom is pulled apart at mid span.',
      'The concrete there cracks, so only the main bars carry that pull.',
      'With too little steel, the bars stretch past their yield point.',
      'The cracks widen and the slab folds at mid span.'] };
    if (p.cause === 'yield') return { eq: 'm = β w l<sub>x</sub>², A<sub>s</sub> = m / (0.95 f<sub>y</sub> z)', steps: [
      'Beams on all four sides carry the panel, so it bends both ways.',
      'The ' + p.part + ' are too few for the moment they carry.',
      'They yield along lines from the corners to the middle.',
      'The panel folds along those yield lines.'] };
    if (p.cause === 'defl') return { eq: 'L / d ≤ basic ratio × modification factor', steps: [
      'A thin slab is not stiff enough for a long span.',
      'Its span over effective depth is above the limit for this slab.',
      'Under its everyday load it bends down more than the code allows.'] };
    if (o.steel2 !== false) return { eq: 's ≤ min(3d, 300) mm', limit: true, steps: [
      'Bars far apart leave wide strips of concrete with no steel.',
      'Cracks between the bars open wider than the code allows.'] };
    return { eq: two ? 'A<sub>s,y</sub> = max(A<sub>s</sub>, A<sub>s,min</sub>)' : 'A<sub>s,dist</sub> ≥ 0.13 % b h', steps: [
      'The ' + p.part + ' tie the main bars and spread the load across the slab.',
      'Spaced this far apart, they give less than the minimum steel.',
      'Cracks from shrinkage and temperature can open across the main bars.'] };
  }
  function spoken() { // every sentence of the slot's voice lines
    var out = []; Object.keys(S.LINES || {}).forEach(function (k) { String(S.LINES[k]).split(/(?<=\.)\s+/).forEach(function (x) { out.push(x.trim()); }); });
    return out;
  }
  function whyCard(p, res) {
    if (!U.why) return;
    var c = chainOf(p, res), said = spoken(), st2 = res.s || S.st;
    var num = p.eq;
    if (c.limit) num = 'Spacing ' + (res.ok.spacing === false ? st2.s + ' mm &gt; ' + fm(res.sp && res.sp.slabMainMax_mm, 0) : st2.s2 + ' mm &gt; ' + fm(res.s2max, 0)) + ' mm';
    var steps = c.steps.filter(function (x) { return said.indexOf(x) < 0; });
    U.why({ k: 'WHY IT HAPPENED', t: num, eq: c.eq, line: '<ol class="v2chain">' + steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' });
  }
  function banner(p, ctx, res) { // R2: the banner names the failure only (the numbers are in the Why card), and a Replay link in it
    U.banner({ t: p.title });
    if (res) whyCard(p, res);
    var b = document.getElementById('banner'); if (!b) return;
    var a = RB; // one Replay button for the life of the page, moved into each new banner (a control keeps its identity)
    if (!a) {
      a = RB = document.createElement('button'); a.id = 'bReplay'; a.type = 'button'; a.textContent = 'Replay';
      a.setAttribute('aria-label', 'Replay the failure');
      a.style.cssText = 'margin-left:6px;background:rgba(255,255,255,.18);color:#fff;border:1px solid rgba(255,255,255,.7);border-radius:999px;padding:3px 12px;font:700 13px Inter,sans-serif;cursor:pointer;pointer-events:auto';
      a.onclick = function () { S.v2.fail.replay(); };
    }
    var old = document.getElementById('bReplay'); if (old && old !== a) old.remove();
    b.appendChild(a);
  }
  function speak(key, ctx, text) {
    var has = S.LINES && S.LINES[key];
    if (ctx && ctx.say && has) return ctx.say(key);
    if (S.say && has) return S.say(key);
    if (U.say) { if (U.sign && U.sign.cache) U.sign.cache[''] = null; return U.say('', text); }
  }
  // the label sits beside the failure, inside the free part of the view: search soffit points for the one whose
  // screen position is nearest a spot right of (or above) the failure centre, clear of the rail, panel and banner
  function spot(ev, near, f) {
    var s = ev.res.s, hx = s.lx / 2, hz = s.ly / 2, best = null, bd = Infinity, v = new R.Vector3();
    var c = v.set.apply(v, W3(ev.pn, near[0], HS - f(near[0], near[1]), near[1])).project(U.cam), cx = (c.x + 1) * 800, cy = (1 - c.y) * 450;
    var tx = clamp(cx + 300, 330, 1060), ty = clamp(cy - 60, 250, 600);
    for (var i = 0; i <= 16; i++) for (var j = 0; j <= 16; j++) {
      var x = -hx + 2 * hx * i / 16, z = -hz + 2 * hz * j / 16, w = W3(ev.pn, x, HS - f(x, z) - 0.02, z);
      var p = v.set(w[0], w[1], w[2]).project(U.cam); if (p.z > 1) continue;
      var sx = (p.x + 1) * 800, sy = (1 - p.y) * 450, d = Math.hypot(sx - tx, sy - ty);
      if (d < bd) { bd = d; best = w; }
    }
    return best || W3(ev.pn, near[0], HS, near[1]);
  }
  // a crack label only while its cracks are on screen: See inside hides the cracks (PATTERN §5), and so do the QA marks(false)
  function cracksHidden(ev) { return (ev.p.cause === 'bend' || ev.p.cause === 'yield') && (!!ui.eye || !!(ev.G && !ev.G.visible)); }
  function labelFor(ev) { // one failure label beside the slab (and, for the sag, the stated drawing factor)
    var p = ev.p, s = ev.res.s, hx = s.lx / 2, hz = s.ly / 2, f = ev.f || function () { return 0; };
    U.unlabel(/^l4[xe]$/);
    if (cracksHidden(ev)) return;
    if (p.cause === 'bend') U.label('l4x', spot(ev, [0, 0.4], f), p.label, 'bad', 5);
    else if (p.cause === 'yield' || p.cause === 'spacing') U.label('l4x', spot(ev, [0, 0], f), p.label, 'bad', 5);
    else if (p.cause === 'defl') {
      var zf = ev.res.two ? 0 : hz + BW, yb = HS - f(0, 0);
      U.label('l4x', W3(ev.pn, -hx * 0.55, HS + s.t / 1000 + 0.1, zf), p.label, 'bad', 5);
      U.label('l4e', W3(ev.pn, hx * 0.3, yb - 0.32, zf), 'Sag drawn ×' + p.k + '. Real sag about ' + fm(p.real, 0) + ' mm.', 'b', 4); // under the soffit, clear of the panel; not 'm': index.html .lbl.m is the serif math face
    }
  }

  async function fail(pn, res, mode, ctx) {
    pn = pn && pn.g ? pn : S.P; res = res || pn.res; ctx = ctx || {};
    var p = plan(pn, res, mode);
    if (ctx.title) p.title = ctx.title; // the core's scene texts (SCENE) win; this file's are the fallback
    if (ctx.sentence) p.sentence = ctx.sentence;
    if (ctx.label) p.label = ctx.label;
    if (ctx.line) p.say = ctx.line;
    if (/\.\s+\S/.test(p.sentence)) { // V2-02: ONE plain sentence in the banner (the spoken line may keep two)
      p.sentence = p.say === 's2d09' ? 'The bars are too far apart for this slab, so bring them closer.'
        : 'The ' + p.part + ' are too far apart, so there is too little steel across the slab.';
      p.own = true;
    }
    var pw = p.part.split(' ').filter(function (w) { return w.length > 3; });
    if (p.cause === 'yield' && !pw.some(function (w) { return p.sentence.indexOf(w) >= 0; })) { // V2-02: name the failing bars
      p.sentence = 'The panel had too few ' + p.part + ' for the load, so cracks opened from the corners to the middle.'; p.own = true;
    }
    rec = { failed: true, part: p.part, cause: p.cause, sentence: p.sentence, running: true };
    S.v2.fail.phase = 'camera'; S.v2.fail.tau = 0;
    clearMarks();
    if (ui.eye && S.v2.look) { S.v2.look.eye(pn, false); ui.eye = false; } // start on solid concrete
    if (U.toolOn) U.toolOn('eye', !!ui.eye);
    var ev = cur = build(pn, res, p);
    ev.eye = false;
    ev.frame(0);
    U.sfx('thud', 0.5);
    if (ctx.dropArrows) await ctx.dropArrows(650); // the load comes on, seen from the usual view
    var fade = ctx.fadeArrows ? ctx.fadeArrows(400) : null;
    await moveCam(camFor(pn, p));
    if (fade) await fade;
    S.v2.fail.phase = 'event'; S.v2.fail.t0 = performance.now();
    U.sfx(p.cause === 'defl' ? 'creak' : p.cause === 'spacing' ? 'fail' : 'crack');
    var beat = 0, useSplit = p.cause === 'bend' && !res.two && VW && VW.split, TS = 0.36;
    var step = function (t) {
      S.v2.fail.tau = t;
      if (S.v2.fail.hold != null) t = S.v2.fail.hold; // QA: freeze one moment of the event
      while (beat < ev.beats.length && t >= ev.beats[beat]) { if (beat > 0) U.sfx(beat < 3 ? 'thud' : 'creak', 0.45); beat++; }
      ev.frame(t); if (SPL) splitFrame(ev.f, smooth(seg(t, 0.45, 0.85))); else ev.eyeAt(t);
    };
    if (useSplit) { // the load steps on the solid slab, then it opens and the main bars yield in the open section
      p.label = 'Main bars stretch at mid span (drawn exaggerated)';
      await runQ(p.dur * TS, function (u) { step(TS * u); }, 'solid');
      if (openSplit(pn, p)) {
        S.v2.fail.phase = 'split'; U.sfx('slide');
        await runQ(1000, function (u) { SPL.open(u); S.v2.fail.split = u; splitFrame(ev.f, 0); }, 'split');
        S.v2.fail.phase = 'event';
      }
      await runQ(p.dur * (1 - TS), function (u) { step(TS + (1 - TS) * u); }, 'event');
    } else await U.anim(p.dur, step);
    S.v2.fail.tau = 1; ev.frame(1); if (SPL) splitFrame(ev.f, 1); else ev.eyeAt(1);
    if (p.cause === 'bend' || p.cause === 'yield') U.impact(W3(pn, 0, HS - ev.f(0, 0), 0), { sfx: 'fail', size: 0.5, shake: 0.02 });
    // B5: the end frame stays under the soffit (cracks and fold in view); no closing side beat
    S.v2.fail.phase = 'after';
    pn.A = p.Ad || pn.A;
    labelFor(ev);
    banner(p, ctx, res);
    speak(p.say, ctx, p.sentence);
    rec.running = false;
    U.dirty = true;
  }
  // a timed beat that QA can hold (swiftshader draws about one frame a second): S.v2.fail.qa = { phase, stopAt } holds
  // that beat at that fraction; S.v2.fail.held = 'phase:fraction' while it waits
  function runQ(ms, f, phase) {
    return new Promise(function (done) {
      var t0 = performance.now(), base = 0, tc = 0;
      function fr(now) {
        var q = S.v2.fail.qa, hold = q && q.phase === phase && q.stopAt != null ? q.stopAt : null;
        if (hold !== null && tc >= hold - 1e-6 && base <= hold) { tc = hold; base = tc; t0 = now; S.v2.fail.held = phase + ':' + hold; requestAnimationFrame(fr); return; } // held: nothing redrawn
        S.v2.fail.held = null;
        tc = Math.min(1, base + (now - t0) / ms); if (hold !== null && tc > hold && base < hold) tc = hold;
        try { f(tc); } catch (e) { console.error('v2fail', e); }
        U.dirty = true;
        if (tc >= 1) done(); else requestAnimationFrame(fr);
      }
      requestAnimationFrame(fr);
    });
  }
  // redraw any moment of the last event (QA shots by event fraction; swiftshader runs at about 1 fps); the bend also
  // puts the camera where the trainee sees that moment (under the slab, then the side beat at the end): a Promise
  function at(tau) {
    if (!cur || !cur.frame) return false;
    tau = clamp(tau, 0, 1);
    S.v2.fail.tau = tau; cur.frame(tau); cur.eyeAt(tau);
    if (tau >= 1) labelFor(cur); else U.unlabel(/^l4[xe]$/);
    U.dirty = true;
    if (cur.p.cause !== 'bend') return true;
    var ev = cur;
    return moveCam(camFor(ev.pn, ev.p)).then(function () { if (tau >= 1) labelFor(ev); U.dirty = true; return true; });
  }

  function last() { return rec ? { failed: rec.failed, part: rec.part, cause: rec.cause, sentence: rec.sentence } : { failed: false, part: null, cause: null, sentence: '' }; }
  async function replay() { // the same design, intact again, then the same event (the trainee's inputs are unchanged)
    if (!rec) return last();
    for (var i = 0; i < 400 && ui.busy; i++) await U.wait(50);
    clearMarks();
    if (S.draw) S.draw();   // rebuilds the intact slab
    await S.test();
    return last();
  }
  function marks() { return cur && cur.G && cur.G.children.length ? cur.G : null; }
  function showMarks(on) { // QA (__v2.marks): hide or show ONLY the failure marks (cracks, sag lines, glow)
    if (cur && cur.G) cur.G.visible = !!on;
    if (S.v2.look && S.v2.look.mute) S.v2.look.mute(!on);
    if (cur && cur.frame && ui.failed && S.v2.fail.tau >= 1) labelFor(cur);
    U.dirty = true; return !!(cur && cur.G);
  }
  if (S.on) {
    // See inside toggled while a failure stands: design.js rebuilds the slab, so put the sag and the cracks back
    S.on('rebuild', function (pn) {
      if (pn === S.P && SPL && !(ui.busy && S.v2.fail.phase !== 'after')) closeSplit(); // a rebuild empties the panel group: the split view ends
      if (pn !== S.P || !cur || !cur.frame || !cur.G || !ui.failed || S.v2.fail.phase !== 'after') return;
      if (cur.G.parent !== pn.g) pn.g.add(cur.G);
      cur.eye = !!ui.eye; cur.frame(1); labelFor(cur);
    });
    S.on('draw', function () { if (!ui.busy && !ui.failed) { if (cur) cur.G = null; U.unlabel(/^l4[xe]$/); if (U.why) U.why(null); } });
    S.on('testStart', function () { if (U.why) U.why(null); }); // a redesign: the intact slab
  }

  if (S.X) S.X.fail = fail;
  S.v2.fail = { ready: true, last: last, replay: replay, at: at, marks: marks, showMarks: showMarks, phase: null, t0: 0, tau: 0, hold: null, cause: stepCause };
  S.fail = { replay: replay, last: last };
})();

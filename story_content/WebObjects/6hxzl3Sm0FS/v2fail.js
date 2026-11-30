/* BDCBD501 S3 beam lab v2: failure events, cracks, replay (V2-02; plan fix/research/v2-plan-S3.md 5.2 and E8; pattern
   fix/V2-PATTERN.md section 5, S4 v2fail.js). Loaded after design.js; uses only window.__S3 (and __S3.v2look when B's
   file is there). __S3.X.fail(res, modes, ctx) plays modes[0] only (R7, R8) and marks only the part that broke:
   Every event stays on the solid concrete (S4 review H1, H2; lead ruling 21:55Z): the bars show only when the
   trainee turns See inside on afterwards, and then the failing steel keeps its steel look with a warm rim light in
   the zone (R3); cracks and the torn top hide in See inside (nothing floats in the air).
   bend    PROGRESSIVE  hairline cracks under mid span, more cracks climb to about 0.7h, the widest one opens (the bars
                        stretch there), the sag grows, short crush flakes at the top
   crush   SUDDEN       short splitting cracks along the top, then the top concrete at mid span breaks: the beam's own
                        concrete is cut there (v2look cut) and a torn rough remnant fills it, slabs of concrete leave
                        the front arris and fall, a wedge crack under it, the beam drops
   shearW, shearS, shearM  SUDDEN  hairlines near the supports, then ONE dominant diagonal crack per side that widens
                        and splits along the bottom bars (spacing: the crack passes between two links)
   defl    PROGRESSIVE  the beam sags against a straight dashed line at the soffit level (drawn exaggerated)
   detail               no crack; See inside; the gap between two bottom bars at the end face, "gap g mm, needs m mm"
   Cracks are dark grey ribbons (irregular branching polylines, widest in the middle, tapering; hairlines about 1 px, the
   widest 2 to 3 px) on the front face; they grow
   with the event time and bend with the beam (sag shader). __S3.v2fail (also __S3.v2.fail) = {replay(), last(), highlights(),
   marks(on)}; last() = {failed, part, cause, sentence}. QA: __S3.v2.fail.qa = {stopAt: 0.5} holds the event at that fraction; set stopAt null to go on. */
(function () {
  'use strict';
  var S = window.__S3; if (!S || !S.X) { console.error('v2fail.js: design.js seam missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  S.v2 = S.v2 || {};

  var OFF = 0.003;               // cracks sit just outside the face (m)
  var CRACK = 0x3a3835;          // dark grey (S4 review H2: not black)
  var NAVY = 0x14243a, SOFFIT = 0x1c1410, PALE = 0xF3EEE4, INK = 0x101215; // gate 7 (pattern section 9): dark marks on a pale underlay read on concrete and soil; no red or orange painted shapes (R3)
  var rec = null;                // the last failure event
  var G = new R.Group(); G.name = 'v2fail'; U.G.add(G);
  var eyeByFail = false, zoomed = false, running = false, keep = null; // keep: what to put back after a redraw of the same design (See inside switch)

  function fm(v, dp) { return v === null || v === undefined || isNaN(v) ? '·' : (+v).toFixed(dp); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function rng(seed) { // mulberry32: the same design gives the same crack pattern (replay shows the same event)
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function V(x, y, z) { return new R.Vector3(x, y, z); }

  // ---- sag: our meshes bend with the beam through the same uniforms (design.js SAG). project_vertex is resolved
  // first (three.js hands onBeforeCompile unresolved #includes), so this works with or without v2look.js.
  function sagged(m, key) {
    var SAG = S.SAG;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uSag = SAG.uSag; sh.uniforms.uX0 = SAG.uX0; sh.uniforms.uL = SAG.uL;
      sh.vertexShader = 'uniform float uSag;\nuniform float uX0;\nuniform float uL;\n' + sh.vertexShader.replace('#include <project_vertex>',
        R.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
          'vec4 wq = modelMatrix * mvPosition; float sx = clamp((wq.x-uX0)/uL,0.0,1.0);\nwq.y-=uSag*3.2*(sx-2.0*sx*sx*sx+sx*sx*sx*sx);\nmvPosition = viewMatrix * wq;'));
    };
    m.customProgramCacheKey = function () { return 'v2failSag|' + key; };
    return m;
  }
  // without v2look.js the lab's own sag replace finds nothing (same three.js reason): fix the beam materials once
  function fixLabSag() {
    if (S.v2look) return;
    var M = S.mats || {};
    Object.keys(M).forEach(function (k) {
      var m = M[k]; if (!m || !m.onBeforeCompile || m.userData.v2failSag || String(m.onBeforeCompile).indexOf('uSag') < 0) return;
      var f = m.onBeforeCompile, kf = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh, r) { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', R.ShaderChunk.project_vertex); f.call(m, sh, r); };
      m.customProgramCacheKey = function () { return (kf ? kf.call(m) : '') + '|v2failFix'; };
      m.userData.v2failSag = true; m.needsUpdate = true;
    });
  }
  fixLabSag();
  function sagNow() { return S.SAG.uSag.value; }
  function sagAt(x, v) { // the drop at world x for a mid span sag v (design.js shader formula)
    var L = st.L, sx = clamp((x - (S.X0 - L / 2)) / L, 0, 1);
    return v * 3.2 * (sx - 2 * sx * sx * sx + sx * sx * sx * sx);
  }
  function setSag(v) { S.setSag(S.SAG, st.L, v); U.dirty = true; }

  var MAT = {};
  function mat(name) {
    if (MAT[name]) return MAT[name];
    var m;
    if (name === 'crack') m = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
    else if (name === 'traceUnder') m = new R.MeshBasicMaterial({ color: 0xE6DFD3, side: R.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }); // gate 7: the pale edge under the trace (pattern section 9, two tone), so it reads on glass, links and soil
    else if (name === 'trace') m = new R.MeshBasicMaterial({ color: INK, side: R.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false }); // review H3: the crack on the glass face in See inside
    else if (name === 'soffit') m = new R.MeshBasicMaterial({ color: SOFFIT, side: R.DoubleSide, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
    else if (name === 'soffitUnder') m = new R.MeshBasicMaterial({ color: PALE, side: R.DoubleSide, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
    if (m) sagged(m, name);
    else if (name === 'ref') m = new R.MeshBasicMaterial({ color: NAVY, side: R.DoubleSide, toneMapped: false });
    else if (name === 'refUnder') m = new R.MeshBasicMaterial({ color: PALE, side: R.DoubleSide, toneMapped: false });
    else if (name === 'gapUnder') m = new R.MeshBasicMaterial({ color: PALE, side: R.DoubleSide, depthTest: false, transparent: true, toneMapped: false });
    else if (name === 'gap') m = new R.MeshBasicMaterial({ color: INK, side: R.DoubleSide, depthTest: false, transparent: true, toneMapped: false });
    else if (name === 'bar') m = new R.MeshBasicMaterial({ color: 0x3b4a5c, side: R.DoubleSide, depthTest: false, transparent: true, toneMapped: false });
    else if (name === 'broken') m = S.v2look && S.v2look.brokenMat ? S.v2look.brokenMat() : sagged(new R.MeshStandardMaterial({ color: 0x77736c, roughness: 1, metalness: 0 }), 'broken');
    return (MAT[name] = m);
  }

  // ---- beam faces. F = front face (z+, toward the camera): u = x, v = y. T = top face: u = x, v = z.
  function geo() {
    var b = S.beam(), res = ui.res, s = st;
    return { L: b.L, b: b.b, h: b.h, d: b.d, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z: b.z, zf: b.z + b.b / 2 + OFF,
      ends: [b.x0 - 0.15, b.x1 + 0.15], faces: [b.x0 + 0.15, b.x1 - 0.15], // beam ends; inner faces of the bearings
      barY: S.YS + (s.cover + s.ld + s.dia / 2) / 1000, res: res };
  }
  function facePt(g, face, u, v, out) {
    if (face === 'T') return out.set(u, g.y1 + OFF, v);
    return out.set(u, v, g.zf);
  }

  // ---- cracks: a random walk with a preferred direction, widest in the middle, tapering, with branches (S4)
  function walk(r, o, box) {
    var pts = [[o.u, o.v]], a = o.ang, u = o.u, v = o.v, n = Math.max(3, Math.ceil(o.len / o.step));
    for (var i = 0; i < n; i++) {
      var ai = o.angAt ? o.angAt(i / n) : o.ang;
      a += (r() - 0.5) * o.wig; a = a * 0.7 + ai * 0.3;
      var s = o.step * (0.6 + 0.8 * r());
      u += Math.cos(a) * s; v += Math.sin(a) * s;
      if (box && (v < box[2] || v > box[3] || u < box[0] || u > box[1])) { pts.push([clamp(u, box[0], box[1]), clamp(v, box[2], box[3])]); break; }
      pts.push([u, v]);
    }
    return pts;
  }
  function crack(r, o, box) {
    o.step = o.step || 0.018; o.wig = o.wig == null ? 0.8 : o.wig;
    var out = [], pts = walk(r, o, box), n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(o.w * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * clamp(k * 0.85 + 0.12, 0, 1)), 0.6)) * (0.7 + 0.6 * r())); }
    out.push({ face: o.face || 'F', pts: pts, w: w, t0: o.t0, t1: o.t1, tag: o.tag || '', wide: !!o.wide });
    var nb = o.branches == null ? (r() < 0.6 ? 1 : 0) : o.branches;
    for (var b = 0; b < nb && !o.depth; b++) {
      var at = Math.floor(n * (0.35 + 0.45 * r())), p = pts[at], q = pts[Math.min(n - 1, at + 1)];
      var la = Math.atan2(q[1] - p[1], q[0] - p[0]), ba = la + (r() < 0.5 ? -1 : 1) * (0.4 + 0.5 * r());
      var bt0 = o.t0 + (o.t1 - o.t0) * at / Math.max(1, n - 1);
      out = out.concat(crack(r, { face: o.face, u: p[0], v: p[1], ang: ba, len: o.len * (0.15 + 0.25 * r()), w: o.w * 0.5,
        step: o.step, wig: o.wig * 1.2, t0: bt0, t1: bt0 + (o.t1 - o.t0) * 0.5, depth: 1, branches: 0, tag: o.tag }, box));
    }
    return out;
  }
  function ribbon(c, m) {
    var n = c.pts.length, g = new R.BufferGeometry(), idx = [];
    g.setAttribute('position', new R.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    for (var i = 0; i < n - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    var me = new R.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 4; me.visible = false;
    G.add(me); return me;
  }
  var P = new R.Vector3();
  function grow(g, list, tau, open) { // each ribbon to time tau, width times open (wide ones open more)
    list.forEach(function (c) {
      [c.mesh].forEach(function (mesh) {
        if (!mesh) return;
        var ge = mesh.geometry, pa = ge.attributes.position, n = c.pts.length;
        var fr = seg(tau, c.t0, c.t1), tip = fr * (n - 1);
        for (var i = 0; i < n; i++) {
          var j = Math.min(i, tip), j0 = Math.floor(j), jt = j - j0, p0 = c.pts[j0], p1 = c.pts[Math.min(n - 1, j0 + 1)];
          var u = p0[0] + (p1[0] - p0[0]) * jt, v = p0[1] + (p1[1] - p0[1]) * jt;
          var a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
          var taper = fr <= 0 ? 0 : clamp((tip - i) / 3 + 0.3, 0, 1), w = c.w[i] * (c.wide ? open.wide : open.all) * taper;
          if (i > tip) w = 0;
          var nu = -dv / l * w / 2, nv = du / l * w / 2;
          facePt(g, c.face, u + nu, v + nv, P); pa.setXYZ(2 * i, P.x, P.y, P.z);
          facePt(g, c.face, u - nu, v - nv, P); pa.setXYZ(2 * i + 1, P.x, P.y, P.z);
        }
        pa.needsUpdate = true; ge.computeBoundingSphere();
        mesh.visible = fr > 0 && !ui.eye; // review H2: cracks only on visible concrete, never floating in See inside
      });
    });
  }

  // ---- crack sets per cause (positions in m on the front face)
  function bendSet(g, r, deep, o2) { // o2: width scale for a far view (the whole span in view) // flexural cracks from the soffit in the middle part of the span, irregular spacing
    var list = [], box = [g.ends[0], g.ends[1], g.y0, g.y1 - 0.02], n = deep ? 9 : 5, half = g.L * (deep ? 0.3 : 0.22);
    var xs = [], wi = 0, sp = 2 * half / (n - 1);
    for (var i = 0; i < n; i++) { var xi = (i - (n - 1) / 2) / ((n - 1) / 2); xs.push(S.X0 + xi * half + (r() - 0.5) * (deep ? 0.75 : 0.45) * sp); }
    xs.forEach(function (x, i) { if (Math.abs(x - S.X0) < Math.abs(xs[wi] - S.X0)) wi = i; }); // the widest crack: the one nearest mid span
    xs.forEach(function (x, i) {
      var xi = (x - S.X0) / half, ax = Math.min(1, Math.abs(xi)), wide = deep && i === wi;
      // review M1: uneven heights, the middle ones up to about 0.7 h, short ones toward the ends; the widest the tallest
      var ht = g.h * (wide ? 0.68 + 0.04 * r() : deep ? Math.min(0.66, (0.66 - 0.42 * Math.pow(ax, 1.1)) * (0.6 + 0.5 * r())) : (0.4 - 0.15 * ax) * (0.85 + 0.3 * r()));
      var t0 = deep ? (ax < 0.3 ? 0.02 + 0.08 * r() : 0.14 + 0.22 * ax + 0.05 * r()) : 0.1 + 0.3 * ax + 0.05 * r();
      var c = crack(r, { u: x, v: g.y0, ang: Math.PI / 2 - Math.sign(xi) * 0.18 * ax, len: ht, w: (deep ? 0.0032 + 0.001 * r() : 0.0018 + 0.0006 * r()) * (o2 || 1),
        wig: 0.7, t0: t0, t1: t0 + (deep ? 0.32 : 0.35), branches: ht > 0.25 * g.h && r() < 0.7 ? 1 : 0 }, box);
      if (wide) c[0].wide = true; // the main crack only: its branch stays a hairline
      list = list.concat(c);
    });
    return { list: list, wx: xs[wi] };
  }
  // crush: the broken top at mid span (review H1). zl long, D deep from the top; cracks only on the sound concrete round it
  function crushZone(g) { return { zl: 1.25 * g.h, D: Math.min(0.12, Math.max(0.07, 0.2 * g.h)) }; }
  function crushSet(g, r, onlyTop) { // short splitting cracks along the top past the broken zone and under it, a wedge below
    var list = [], box = [g.ends[0], g.ends[1], g.y0 + 0.35 * g.h, g.y1], z = crushZone(g), zl = z.zl, D = z.D, yc = g.y1 - D;
    for (var i = 0; i < 7; i++) {
      var t0 = 0.12 + 0.14 * r(), sd = i % 2 ? 1 : -1, u, v;
      if (i < 4) { u = S.X0 + sd * (zl / 2 + 0.03 + 0.16 * r()); v = g.y1 - 0.012 - 0.05 * g.h * r(); } // along the top, just past the zone
      else { u = S.X0 + (r() - 0.5) * zl * 0.9; v = yc - 0.01 - 0.04 * g.h * r(); }                        // under the broken top
      if (onlyTop) { u = S.X0 + (r() - 0.5) * zl * 0.8; v = g.y1 - 0.012 - 0.04 * g.h * r(); }               // bend: the late crush starts
      list = list.concat(crack(r, { u: u, v: v, ang: (sd > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.3, len: 0.08 + 0.14 * r(), w: 0.0018 + 0.0008 * r(), wig: 0.6, t0: t0, t1: t0 + 0.14, branches: 1 }, box));
    }
    if (onlyTop) return list;
    [-1, 1].forEach(function (sd) { // the wedge under the broken top: two inclined cracks from its ends meeting below
      var t0 = 0.3 + 0.04 * r();
      list = list.concat(crack(r, { u: S.X0 + sd * zl * 0.4, v: yc - 0.004, ang: sd > 0 ? Math.PI + 0.6 : -0.6, len: 0.26 * g.h / Math.sin(0.6), w: 0.0026, wig: 0.4, t0: t0, t1: t0 + 0.14, branches: 0, wide: true }, box));
    });
    return list;
  }
  // the torn remnant that fills the cut: a subdivided block whose top and front are torn down an irregular depth,
  // deepest near mid span, back to the sound concrete at its ends (S4 remnants). k 0..1: how far the tear has gone
  function remnant(g, r) {
    var z = crushZone(g), zl = z.zl, D = z.D, b = g.b, ge = new R.BoxGeometry(zl, D, b, 56, 10, 10), pa = ge.attributes.position;
    var seed = r() * 100, hs = function (x, y, zz) { var h = Math.sin(x * 91.7 + y * 57.3 + zz * 33.1 + seed) * 43758.5453; return h - Math.floor(h); };
    var nz = function (x, zz) { return 0.5 + 0.24 * Math.sin(x * 23.1 + seed) * Math.cos(zz * 31.7 - seed) + 0.16 * Math.sin(x * 61.3 + zz * 17.9 + seed * 2) + 0.1 * Math.sin(x * 157.3 - zz * 121.1 + seed * 3); };
    var base = Float32Array.from(pa.array), torn = Float32Array.from(pa.array), dark = new Float32Array(pa.count);
    for (var i = 0; i < pa.count; i++) {
      var px = base[3 * i], py = base[3 * i + 1], pz = base[3 * i + 2];
      var ex = Math.abs(px) / (zl / 2), ez = (pz + b / 2) / b, ey = (py + D / 2) / D;
      var ew = ex * (1.12 + 0.3 * (nz(py * 4.1 + pz * 2.3, pz * 3.7) - 0.5)); // an irregular end, not a straight notch
      var a = ex > 0.985 ? 0 : Math.pow(Math.max(0, 1 - ew * ew), 0.9);
      var low = Math.min(0.92 * D, D * a * (0.42 + 0.5 * nz(px, pz)) * (0.7 + 0.3 * ez));  // the top goes down
      var ny = (py + D / 2) * (1 - low / D) - D / 2;
      var push = D * 0.55 * a * ey * smooth((ez - 0.55) / 0.45) * (0.5 + 0.5 * nz(pz, px)); // the front arris goes back
      var j = a * 0.006;
      torn[3 * i] = px + (hs(px, py, pz) - 0.5) * j; torn[3 * i + 1] = ny + (hs(py, pz, px) - 0.5) * j; torn[3 * i + 2] = pz - push + (hs(pz, px, py) - 0.5) * j;
      // fresh broken faces are darker than the cast surface (gate 7: the torn zone against the intact face); the edge
      // between them is sharp, as at a real spall, and the parts that did not move keep the beam's own tone
      var moved = Math.hypot(py - ny, push);
      dark[i] = clamp((moved - 0.004) / 0.007, 0, 1) * (0.7 + 0.12 * hs(px * 3, pz, py));
    }
    ge.setAttribute('color', new R.BufferAttribute(new Float32Array(pa.count * 3).fill(1), 3));
    var me = new R.Mesh(ge, mat('broken')); me.position.set(S.X0, g.y1 - D / 2, g.z); me.castShadow = false; me.receiveShadow = true;
    me.frustumCulled = false; me.visible = false; me.userData = { base: base, torn: torn, dark: dark, k: -1 }; G.add(me);
    return me;
  }
  function remnantAt(me, k) {
    var d = me.userData; if (d.k === k) return; d.k = k;
    var pa = me.geometry.attributes.position, A = pa.array;
    for (var i = 0; i < A.length; i++) A[i] = d.base[i] + (d.torn[i] - d.base[i]) * k;
    var ca = me.geometry.attributes.color;
    for (var q = 0; q < d.dark.length; q++) { var c = 1 - d.dark[q] * k; ca.setXYZ(q, c, c * 0.985, c * 0.97); }
    pa.needsUpdate = true; ca.needsUpdate = true; me.geometry.computeVertexNormals();
  }
  var cutOn = null; // the cut of the beam top while a crush shows: [x, half, depth]
  function setCut(c) { cutOn = c; applyCut(); }
  function applyCut() { var L = S.v2look; if (L && L.cut) { if (cutOn && G.visible && !ui.eye) L.cut(cutOn[0], cutOn[1], cutOn[2], true); else L.cut(0, 0, 0, false); } }
  // link positions (design.js buildBeam): from the left end at the trainee's spacing
  function linkXs(g) { var xs = [], sv = st.sv / 1000; for (var x = g.ends[0] + 0.05; x <= g.ends[1] - 0.05 + 1e-6; x += sv) xs.push(x); return xs; }
  function shearSet(g, r, cause) {
    var list = [], box = [g.ends[0], g.ends[1], g.y0, g.y1 - 0.01], d = g.d, h = g.h, lx = linkXs(g), zones = [];
    [-1, 1].forEach(function (sd) { // sd -1 left support, +1 right; the crack climbs toward mid span (direction -sd)
      var face = sd < 0 ? g.faces[0] : g.faces[1], dir = -sd, xs, xe, yTop = g.y1 - 0.14 * h;
      if (cause === 'shearS') { // between two links: start just past one link, end before the next
        var inZone = lx.filter(function (x) { return dir * (x - face) >= 0.35 * d; });
        inZone.sort(function (a, b) { return Math.abs(a - face) - Math.abs(b - face); });
        var la = inZone[0], lb = la + dir * st.sv / 1000, m = 0.045;
        xs = la + dir * m; xe = lb - dir * m; zones.push([Math.min(la, lb) - 0.03, Math.max(la, lb) + 0.03]);
      } else {
        xs = face + dir * (0.6 + 0.3 * r()) * d; xe = xs + dir * 1.15 * (yTop - g.y0);
        zones.push([Math.min(xs, xe) - 0.02, Math.max(xs, xe) + 0.02]);
      }
      var run = Math.abs(xe - xs), rise = yTop - g.y0 - 0.02, a0 = Math.atan2(rise, run);
      // steeper low down, flatter near the top (about 45 to 30 degrees for a normal run)
      var lo = Math.min(1.35, a0 + 0.22), hi = Math.max(0.35, a0 - 0.25);
      var angAt = function (k) { var a = lo + (hi - lo) * k; return dir > 0 ? a : Math.PI - a; };
      var t0 = 0.3 + 0.03 * r();
      var main = crack(r, { u: xs, v: g.y0 + 0.002, ang: angAt(0), angAt: angAt, len: Math.hypot(run, rise) * 1.08, w: 0.0028, wig: 0.45, step: 0.016, t0: t0, t1: t0 + 0.2, branches: 1, wide: true, tag: 'main' }, box);
      list = list.concat(main);
      // splitting crack along the bottom bars, from the foot of the diagonal toward the support
      var ts = 0.52 + 0.03 * r();
      list = list.concat(crack(r, { u: xs, v: g.barY + (r() - 0.5) * 0.01, ang: dir > 0 ? Math.PI : 0, len: Math.max(0.15, Math.abs(xs - face) + 0.05), w: 0.0022, wig: 0.25, step: 0.02, t0: ts, t1: ts + 0.2, branches: 0, wide: true, tag: 'split' }, box));
      for (var k = 0; k < 2; k++) { // hairline flexural cracks near the support before the failure
        var th = 0.02 + 0.08 * r(), hx = face + dir * (0.25 + 0.55 * r() + 0.4 * k) * d;
        list = list.concat(crack(r, { u: hx, v: g.y0, ang: Math.PI / 2 + dir * 0.1, len: 0.18 * h + 0.08 * h * r(), w: 0.0013, wig: 0.7, t0: th, t1: th + 0.2, branches: 0 }, box));
      }
    });
    return { list: list, zones: zones };
  }

  // ---- the parts that broke: a band on the soffit (defl), gap marks (detail); steel through v2look's rim glow
  function quad(pts, m) { // flat polygon strip from a list of [a, b] point pairs
    var g = new R.BufferGeometry(), pos = [], idx = [];
    pts.forEach(function (pr) { pos.push(pr[0].x, pr[0].y, pr[0].z, pr[1].x, pr[1].y, pr[1].z); });
    for (var i = 0; i < pts.length - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    var me = new R.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 6; G.add(me); return me;
  }
  function stripAlong(xa, xb, f, m) { var out = []; for (var i = 0; i <= 24; i++) { var x = xa + (xb - xa) * i / 24; out.push(f(x)); } return quad(out, m); }
  function look() { return S.v2look && S.v2look.steelGlow ? S.v2look : null; }
  function bottomBars() {
    var L = look(); if (L && L.bars) return L.bars().bottom;
    return S.groups.gIn.children.filter(function (m) { return m.isMesh && /bottom/.test((m.userData && m.userData.tip) || ''); });
  }
  function linksMesh() {
    var L = look(); if (L && L.bars) return L.bars().links;
    return S.groups.gIn.children.filter(function (m) { return m.isInstancedMesh; })[0] || null;
  }
  // R3 (owner 22:19Z): the failing steel keeps its steel look with a warm rim light in the zone (v2look); the bars
  // exist only in See inside, so this runs when the trainee turns it on (keep.reglow on the redraw)
  function glowBars(g, xa, xb) { var L = look(); if (L && ui.eye) L.steelGlow(bottomBars(), true, xa, xb); }
  function glowLinks(g, xa, xb) { var L = look(), lm = linksMesh(); if (L && lm && ui.eye) L.steelGlow([lm], true, xa, xb); }

  // ---- flakes of concrete: irregular flat slabs of the beam's own concrete leave the top front arris and fall (S4)
  function flakes(g, r, n, xa, xb, big) {
    var list = [];
    for (var i = 0; i < n; i++) {
      var ge = new R.CylinderGeometry(1, 1, 1, 5 + Math.floor(3 * r()), 1), p = ge.attributes.position, jit = [];
      for (var k0 = 0; k0 < 9; k0++) jit.push(0.6 + 0.6 * r());
      for (var k = 0; k < p.count; k++) { var an = Math.atan2(p.getZ(k), p.getX(k)), j = jit[Math.floor(((an + Math.PI) / (2 * Math.PI)) * 8.999)]; if (Math.hypot(p.getX(k), p.getZ(k)) > 0.01) p.setXYZ(k, p.getX(k) * j, p.getY(k), p.getZ(k) * j); }
      ge.rotateX(Math.PI / 2); ge.computeVertexNormals();
      var fc = 0.34 + 0.12 * r(); ge.setAttribute('color', new R.BufferAttribute(new Float32Array(p.count * 3).fill(fc), 3)); // broken faces: darker
      var s = (big ? 0.016 + 0.03 * r() : 0.01 + 0.016 * r()), m = new R.Mesh(ge, mat('broken'));
      m.scale.set(s * (0.8 + 0.6 * r()), s * (0.8 + 0.6 * r()), 0.006 + 0.008 * r());
      var x = xa + (xb - xa) * r(), top = r() < 0.6;
      m.position.set(x, g.y1 - 0.006 - (top ? 0 : 0.05 * r()), g.z + g.b / 2 - (top ? g.b * 0.25 * r() : 0));
      if (top) m.rotation.x = Math.PI / 2; // a piece of the top face, else a piece of the front face
      m.userData = { p0: m.position.clone(), r0: m.rotation.clone(), vel: V((r() - 0.5) * 0.5, 0.3 + 0.7 * r(), 0.5 + 0.9 * r()), spin: V((r() - 0.5) * 12, (r() - 0.5) * 9, (r() - 0.5) * 12) };
      m.castShadow = true; m.visible = false; G.add(m); list.push(m);
    }
    return list;
  }
  function flakesAt(list, t, drop) {
    list.forEach(function (m) {
      var d = m.userData; m.visible = t > 0; if (t <= 0) return;
      var y = d.p0.y - drop + d.vel.y * t - 4.9 * t * t, fl = 0.012;
      if (y < fl) { if (!d.land) d.land = t; y = fl; }
      var tt = d.land || t;
      m.position.set(d.p0.x + d.vel.x * tt, y, d.p0.z + d.vel.z * tt);
      m.rotation.set(d.r0.x + d.spin.x * tt, d.r0.y + d.spin.y * tt, d.r0.z + d.spin.z * tt);
      if (d.land) m.rotation.set(Math.PI / 2 + (d.spin.x > 0 ? 0 : Math.PI), d.spin.y * tt, 0); // lies flat on the ground
    });
  }

  // ---- what the scene says (part, cause, sentence, label) per cause
  function plan(res, cause) {
    var s = res.s, p = { cause: cause, dx: true };
    if (cause === 'bend') {
      p.part = 'bottom bars at mid span'; p.dur = 4200; p.prog = true;
      p.sentence = 'At mid span the bending needs more steel than the bottom bars give, so the bars yield, one crack opens wide and the beam sags.';
      p.label = 'bottom bars stretch at mid span (drawn exaggerated)';
    } else if (cause === 'crush') {
      p.part = 'top concrete at mid span'; p.dur = 1700;
      p.sentence = 'The top concrete at mid span is squeezed more than it can carry, so it breaks up suddenly, before the bottom bars stretch and with no warning.';
      p.label = 'top concrete crushes (drawn exaggerated)';
    } else if (cause === 'shearW' || cause === 'shearS' || cause === 'shearM') {
      p.part = cause === 'shearS' ? 'concrete between two stirrups near the support' : 'stirrups near the support'; p.dur = 2100;
      p.sentence = cause === 'shearW' ? 'Near the support the shear is more than the concrete and the stirrups can carry, so one diagonal crack opens there and runs along the bottom bars.'
        : cause === 'shearS' ? 'Near the support a diagonal crack runs through the concrete between two stirrups, so no stirrup crosses it to hold it shut.'
          : 'Near the support the diagonal crack has less stirrup steel across it than the minimum, so nothing holds it once it opens.';
      p.label = cause === 'shearS' ? 'crack passes between two stirrups' : cause === 'shearW' ? 'diagonal crack: stirrups too weak' : 'diagonal crack: too few stirrups';
    } else if (cause === 'defl') {
      p.part = 'whole span (sag at mid span)'; p.dur = 2800; p.prog = true;
      p.sentence = 'The beam carries its load, but its depth is small for its span, so the middle of the span sags further than allowed.';
      p.label = 'sags too far (drawn exaggerated)';
    } else { // detail
      p.dur = 1400;
      if (!res.ok.fit) {
        p.part = 'gap between two bottom bars';
        p.gap = { g: res.clear, m: res.spc.beamMinClear_mm };
        p.sentence = 'The bottom bars do not fit in one layer: the gap between two bars is ' + fm(res.clear, 0) + ' mm and needs ' + fm(res.spc.beamMinClear_mm, 0) + ' mm.';
        p.label = 'gap ' + fm(res.clear, 0) + ' mm, needs ' + fm(res.spc.beamMinClear_mm, 0) + ' mm';
      } else if (!res.ok.asmin) {
        p.part = 'bottom bars';
        p.sentence = 'The bottom bars are less than the minimum steel for this section, so the beam could crack suddenly.';
        p.label = 'less than the minimum steel';
      } else {
        p.part = 'bottom bars';
        p.sentence = 'The bottom bars are more than 4 % of the section, too crowded for the concrete to fill round them.';
        p.label = 'more than 4 % steel';
      }
    }
    return p;
  }

  // ---- event clock (QA can hold it at a fraction: S.v2.fail.qa = {stopAt})
  function play(D, f, phase) {
    phase = phase || 'event';
    return new Promise(function (done) {
      var start = performance.now(), base = 0, tc = 0, held = false;
      function fr(now) {
        var q = API.qa && (API.qa.phase || 'event') === phase ? API.qa : null;
        if (held) {
          if (!q || q.stopAt == null || q.stopAt > tc + 1e-6) { held = false; start = now; base = tc; API.held = null; }
          else { requestAnimationFrame(fr); return; }
        }
        tc = Math.min(1, base + (now - start) / D);
        if (q && q.stopAt != null && tc >= q.stopAt && base < q.stopAt) { tc = q.stopAt; held = true; }
        API.tau = tc;
        try { f(tc); } catch (e) { console.error('v2fail', e); }
        U.dirty = true;
        if (held) { API.held = phase === 'event' && !(API.qa && API.qa.phase) ? tc : phase + ':' + tc; requestAnimationFrame(fr); return; }
        if (tc >= 1) done(); else requestAnimationFrame(fr);
      }
      requestAnimationFrame(fr);
    });
  }

  // ---- v3 (owner image 17, SPEC 4): with the realism library (../_v3/world, V3W) the bend and shear events end on the SOLID
  // beam, like a tested beam: the cover spalls off along the bottom (at the widest flexural crack, or where the diagonal
  // crack meets the bottom bars), the rusty ribbed bottom bar and the links show in the hole, broken pieces lie below.
  var W3 = window.V3W || null, SAGM = {};
  function sagClone(base, key) { // a library material that bends with the beam (the sag chained after its own shader edit)
    if (SAGM[key]) return SAGM[key];
    var m = base.clone(), f = base.onBeforeCompile, SG = S.SAG;
    m.userData = { u: base.userData.u, look: base.userData.look };
    m.onBeforeCompile = function (sh, rr) {
      if (f) f.call(m, sh, rr);
      sh.uniforms.uSag = SG.uSag; sh.uniforms.uX0 = SG.uX0; sh.uniforms.uL = SG.uL;
      sh.vertexShader = 'uniform float uSag;\nuniform float uX0;\nuniform float uL;\n' + sh.vertexShader.replace('#include <project_vertex>',
        R.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
          'vec4 wq = modelMatrix * mvPosition; float sx = clamp((wq.x-uX0)/uL,0.0,1.0);\nwq.y-=uSag*3.2*(sx-2.0*sx*sx*sx+sx*sx*sx*sx);\nmvPosition = viewMatrix * wq;'));
    };
    m.customProgramCacheKey = function () { return 'v3sag|' + key; };
    return (SAGM[key] = m);
  }
  // ---- v3 split section (owner ref 18, the intro's cut beam): when steel fails (the bottom bars yield, the stirrups give
  // in shear) the beam opens along its mid plane: the front half slides towards the camera and fades, the back half shows
  // its rough cut face with the crack in it, the cage stays and fails in the open (bars neck where the widest crack opens,
  // stirrups stretch across the diagonal crack). V3W.split; closed by the next redraw (a change, See inside, Replay, Reset).
  var SPL = null, SPLX = null;
  function beamCon() { return S.groups.gB.children.filter(function (m) { return m.isMesh && /^Beam /.test((m.userData && m.userData.tip) || ''); })[0] || null; }
  function closeSplit() {
    if (!SPL) return;
    SPL.dispose(); SPL = null; API.split = 0;
    if (SPLX) SPLX.cut.forEach(function (c) { if (c.mesh) c.mesh.geometry.dispose(); });
    if (SPLX && SPLX.links) { var lm = SPLX.links; SPLX.m0.forEach(function (m, i) { lm.setMatrixAt(i, m); }); lm.instanceMatrix.needsUpdate = true; }
    SPLX = null; U.dirty = true;
  }
  function openSplit(g) {
    closeSplit();
    var con = beamCon(); if (!W3 || !W3.split || !con) return null;
    var hide = [con, G].concat(S.groups.gB.children.filter(function (o) { return o.userData && o.userData.v2look === 'outline'; }));
    SPL = W3.split(new R.Box3(V(g.ends[0], g.y0, g.z - g.b / 2), V(g.ends[1], g.y1, g.z + g.b / 2)), {
      parent: U.G, axis: 'z', at: g.z, gap: Math.max(0.55, 2.4 * g.b), concrete: { marks: 'boards', key: 's3beam' }, cutSize: 0.034, hide: hide, rough: 0.004, seed: 11 + st.b });
    SPLX = { cut: [], gc: Object.assign({}, g, { zf: g.z + 0.0085 }) }; // cracks on the back half's cut face
    return SPL;
  }
  function splitSag(extra) { // both halves follow the sag (the lab bends its own meshes in the shader: same formula)
    var v = sagNow(); SPL.deform(function (x, y) { var d = -sagAt(x, v); if (extra) d += extra(x, y); return [0, d, 0]; });
  }
  function cutCracks(list, k) { // copies of the front face cracks, on the cut face (they grow with the same clock)
    list.forEach(function (c) { var cc = { pts: c.pts, w: c.w.map(function (x) { return x * k; }), t0: c.t0, t1: c.t1, wide: c.wide, face: 'F', tag: c.tag }; cc.mesh = ribbon(cc, mat('crack')); G.remove(cc.mesh); SPL.group.add(cc.mesh); SPLX.cut.push(cc); });
  }
  function growCut(tau, open) { if (SPLX) { var e = ui.eye; ui.eye = false; grow(SPLX.gc, SPLX.cut, tau, open); ui.eye = e; } }
  function neckBars(x, w) { // the bottom bars, finer along their length, so they can neck where the widest crack opens
    var out = [];
    bottomBars().forEach(function (m) {
      var P = m.geometry.parameters || {}; if (!P.height) return;
      var g2 = new R.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, P.radialSegments || 14, Math.min(900, Math.round(P.height / 0.006)));
      m.geometry.dispose(); m.geometry = g2; m.updateMatrixWorld();
      var pa = g2.attributes.position, rest = Float32Array.from(pa.array), wx = new Float32Array(pa.count), q = new R.Vector3();
      for (var i = 0; i < pa.count; i++) { q.set(0, pa.getY(i), 0); m.localToWorld(q); wx[i] = q.x; }
      out.push({ m: m, rest: rest, wx: wx });
    });
    return function (k) { // k: 0 intact .. 1 necked to about half the diameter over a short length, a little longer there
      out.forEach(function (b) {
        var pa = b.m.geometry.attributes.position;
        for (var i = 0; i < pa.count; i++) { var d = (b.wx[i] - x) / w, f = 1 - 0.55 * k * Math.exp(-d * d); pa.setXYZ(i, b.rest[3 * i] * f, b.rest[3 * i + 1], b.rest[3 * i + 2] * f); }
        pa.needsUpdate = true; b.m.geometry.computeVertexNormals();
      });
    };
  }
  function stretchLinks(zones) { // the stirrups across the diagonal crack stretch and lean (drawn exaggerated)
    var lm = linksMesh(); if (!lm || !SPLX) return function () {};
    var M4 = new R.Matrix4(), p = new R.Vector3(), q = new R.Quaternion(), sc = new R.Vector3(), m0 = [];
    for (var i = 0; i < lm.count; i++) { var mi = new R.Matrix4(); lm.getMatrixAt(i, mi); m0.push(mi); }
    SPLX.links = lm; SPLX.m0 = m0;
    var hit = m0.map(function (mi) { p.setFromMatrixPosition(mi); return zones.some(function (z) { return p.x > z[0] - 0.02 && p.x < z[1] + 0.02; }); });
    return function (k) {
      m0.forEach(function (mi, i) {
        if (!hit[i]) return; mi.decompose(p, q, sc);
        var sh = new R.Matrix4().set(1, 0.22 * k, 0, 0, 0, 1 + 0.07 * k, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
        M4.compose(p, q, sc).multiply(sh); lm.setMatrixAt(i, M4);
      });
      lm.instanceMatrix.needsUpdate = true;
    };
  }

  // the spalled window on the front face from xa to xb (m), up to about the link corner; returns the meshes it added
  function expose(g, r, xa, xb, hf) { // hf: the hole's height as a part of h (bend: the cover falls off higher up)
    if (!W3) return [];
    var out = [], P = { o: V(0, 0, g.zf), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, cv = st.cover / 1000;
    var hh = Math.max(hf ? hf * g.h : 0, Math.min(0.45 * g.h, cv + (st.ld + st.dia) / 1000 + 0.1)), xc = (xa + xb) / 2, seed = Math.floor(r() * 1e6);
    var sp = W3.spall({ plane: P, center: [xc, g.y0 + hh / 2 - 0.012], size: [xb - xa, hh], seed: seed, lift: 0.004 });
    sp.material = sagClone(sp.material, 'spall'); out.push(sp);
    var steel = sagClone(W3.mat.steel(), 'steel'), zb = g.zf + 0.007;
    out.push(W3.rebar(V(xa + 0.03, g.barY, zb), V(xb - 0.03, g.barY, zb), st.dia, { draw: 2, material: steel })); // the front bottom bar
    linkXs(g).filter(function (x) { return x > xa + 0.04 && x < xb - 0.04; }).forEach(function (x) { // link legs crossing the hole
      out.push(W3.rebar(V(x, g.y0 + cv * 0.7, zb + 0.012), V(x, g.y0 + hh * 0.9, zb + 0.012), st.ld, { draw: 2, material: steel }));
    });
    // a few hairline cracks round the hole's rim (the cover is loose there)
    for (var k = 0; k < 3; k++) {
      var c = W3.crack({ plane: P, from: [xa + (xb - xa) * (0.15 + 0.35 * k), g.y0 + hh * (0.85 + 0.1 * r())], angle: Math.PI / 2 + (r() - 0.5) * 0.8, length: 0.08 + 0.12 * r(), width: 0.0025, seed: seed + k, branches: 0.5, lift: 0.0045 });
      c.material = sagClone(c.material, 'crack'); out.push(c);
    }
    var rb = W3.rubble({ n: 12, size: [0.012, 0.05], spread: Math.min(0.5, (xb - xa) / 2), seed: seed + 7 }); rb.position.set(xc, 0, g.zf + 0.08); out.push(rb);
    out.forEach(function (m) { m.userData.v2 = true; G.add(m); });
    U.dirty = true;
    return out;
  }
  function clearScene() {
    closeSplit();
    while (G.children.length) { var o = G.children.pop(); if (o.geometry) o.geometry.dispose(); }
    var L = look(); if (L) L.steelGlow(null, false);
    setCut(null);
    U.unlabel('bwF');
    keep = null; U.dirty = true;
  }
  function solid() { // the event starts on the solid beam (cracks read on the concrete)
    if (!ui.eye) return;
    if (S.v2look && S.v2look.setXray) S.v2look.setXray(false);
    else { ui.eye = false; U.toolOn && U.toolOn('eye', false); S.draw(); }
  }
  function cam(g, cause, p) { // a nearer view of the place that breaks
    zoomed = true; // gate 6d: the lab's own view comes back once the design changes
    var dir = [0.12, 0.16, 0.98], tx, ty = g.y0 + g.h / 2, dist;
    // the free 3D area sits left of the panel: the target moves right by about a tenth of the view width
    if (cause === 'bend') { dist = (g.L + 1.2) / 0.62; tx = S.X0 + 0.065 * dist; ty -= 0.15; } // review M1: the whole span and both supports, as for defl, left of the panel
    else if (cause === 'crush') { dist = 2.6 + 2.4 * g.h; tx = S.X0 + 0.09 * dist; ty = g.y1 - 0.25 * g.h; dir = [0.12, 0.34, 0.93]; } // from a little higher: the torn top reads
    else if (cause === 'defl') { dist = (g.L + 1.2) / 0.62; tx = S.X0 + 0.065 * dist; ty -= 0.15; } // the whole span and both piers in the free view (left of the panel)
    else if (cause === 'detail') { dist = 1.8 + 1.5 * g.h; tx = g.ends[0] + 0.3; ty -= 0.17; dir = [-0.62, 0.2, 0.76]; } // the end face above the why card
    else { dist = 2.6 + 2.4 * g.h; tx = g.faces[0] + 0.5 * g.d + 0.5 * g.h + 0.09 * dist - 0.25; ty -= 0.18; } // the support zone up and right, clear of the why card
    var tgt = [tx, ty, g.z], pos = [tx + dir[0] * dist, ty + dir[1] * dist, g.z + dir[2] * dist];
    relaxMin(dist);
    return U.fly ? U.fly(pos, tgt, 700, 30) : Promise.resolve();
  }

  // the lab's orbit limit (about 6 m) pulled the near failure views back out at the next control update: relax it for
  // the failure view, then give it back as soon as the trainee zooms out past it after the failure is cleared
  var minKeep = null;
  function relaxMin(dist) { var c = U.ctl; if (!c) return; if (minKeep === null) minKeep = c.minDistance; c.minDistance = Math.min(minKeep, dist * 0.95); }
  if (U.ctl && U.ctl.addEventListener) U.ctl.addEventListener('change', function () {
    var c = U.ctl; if (minKeep === null || running || keep) return;
    c.minDistance = Math.min(minKeep, Math.max(c.minDistance, U.cam.position.distanceTo(c.target)));
    if (c.minDistance >= minKeep) minKeep = null;
  });

  async function fail(res, modes, ctx) {
    var m0 = modes[0], cause = ctx.cause || (S.causeOf ? S.causeOf(m0, res) : m0);
    clearScene(); setSag(0);
    running = true;
    var p = plan(res, cause), sagEnd = ctx.sagEnd || 0.2, r = rng(st.b * 1000 + st.h * 7 + st.n * 131 + st.dia * 31 + st.sv * 13 + st.ld * 977 + st.task * 7919 + cause.length);
    rec = { failed: true, part: p.part, cause: cause, sentence: p.sentence, running: true, snap: JSON.stringify(st) };
    API.phase = 'camera'; API.tau = 0;
    var eye0 = ui.eye; // review r3 H2: See inside as the trainee had it, read before solid() turns it off
    solid();
    var g = geo();
    await cam(g, cause, p);
    API.phase = 'event'; rec.zones = preZones(g, cause);
    var list = [], at = null, sagFinal = 0, extra = {};
    function make(cs) { cs.forEach(function (c) { c.mesh = ribbon(c, mat('crack')); }); return cs; }
    function eye() { ctx.toEye(); g = geo(); }
    // review H1 and H2 (lead ruling 21:55Z): crush and defl stay on the solid concrete; bend and shear start solid and
    // turn See inside on once the cracks have grown (review H3); keep.reglow lights the failing steel in See inside
    if (cause === 'bend') {
      var bs = bendSet(g, r, true, W3 ? 2.8 : 2); list = make(bs.list); // the whole span is in view: cracks drawn about twice as wide (v3: wider still, image 17)
      var top = make(crushSet(g, r, true).filter(function (c, i) { return i < 4; }).map(function (c) { c.t0 = 0.84 + (c.t0 - 0.12) * 0.4; c.t1 = c.t0 + 0.1; c.wide = false; return c; }));
      list = list.concat(top);
      var zx = [bs.wx - 0.3, bs.wx + 0.3], fb = null;
      rec.zones = [[zx[0], zx[1], g.y0, g.y0 + 0.78 * g.h]]; // the widest crack, where the bars stretch
      U.sfx && U.sfx('creak');
      var useSplit = !!(W3 && W3.split), neck = null;
      var bendAt = function (t) {
        var sg = sagEnd * (0.18 * smooth(seg(t, 0, 0.45)) + 0.82 * Math.pow(seg(t, 0.5, 0.9), 1.5));
        setSag(sg);
        // whole span in view: hairlines about 1 px; the widest crack (the bars yield there) opens to about 4 times that
        grow(g, list, t, { all: 0.6 + 0.5 * smooth(seg(t, 0.1, 0.6)), wide: 0.8 + 0.6 * smooth(seg(t, 0.2, 0.5)) + 2.4 * smooth(seg(t, 0.5, 0.95)) });
        if (t >= 0.86 && !fb && !useSplit) fb = flakes(g, r, 6, S.X0 - 0.35 * g.h, S.X0 + 0.35 * g.h); // short crush flakes at the top, late
        if (fb) flakesAt(fb, (t - 0.86) * p.dur / 1000, sg);
        if (W3 && !useSplit && t >= 0.8 && !extra.sp) { extra.sp = expose(g, r, bs.wx - Math.min(0.9, 0.13 * g.L), bs.wx + Math.min(0.9, 0.13 * g.L), 0.4); U.sfx && U.sfx('crack'); } // v3: the cover falls off where the bars yield
        if (SPL) { splitSag(); growCut(t, { all: 1.1 + 0.5 * smooth(seg(t, 0.1, 0.6)), wide: 1.2 + 1.0 * smooth(seg(t, 0.2, 0.5)) + 3.2 * smooth(seg(t, 0.5, 0.95)) }); if (neck) neck(smooth(seg(t, 0.55, 0.95))); }
      };
      if (useSplit) { // solid until the cracks have grown, then the beam opens and the bars yield in the open section
        var TS = 0.45;
        await play(p.dur * TS, function (t) { bendAt(TS * t); }, 'solid');
        eyeByFail = !eye0; eye(); setSag(sagEnd * 0.18); // the cage (See inside builds it), hidden glass: the split shows it
        if (openSplit(g)) {
          cutCracks(bs.list, 1); neck = neckBars(bs.wx, 0.035); glowBars(g, zx[0], zx[1]);
          API.phase = 'split'; U.sfx && U.sfx('slide');
          var cd = 3.4 + 4 * g.h, cy = g.y0 + 0.45 * g.h - sagEnd * 0.6; relaxMin(cd); // nearer: the bars where the widest crack opens
          if (U.fly) U.fly([bs.wx + 0.1 * cd + 0.36 * cd, cy + 0.14 * cd, g.z + 0.92 * cd], [bs.wx + 0.1 * cd, cy, g.z], 900, 30);
          await play(1000, function (u) { SPL.open(u); API.split = u; splitSag(); growCut(TS, { all: 1.4, wide: 2 }); }, 'split');
          API.phase = 'event';
          await play(p.dur * (1 - TS), function (t) { bendAt(TS + (1 - TS) * t); SPL.update(); }, 'event');
        } else await play(p.dur * (1 - TS), function (t) { bendAt(TS + (1 - TS) * t); }, 'event');
      } else await play(p.dur, bendAt);
      if (W3 && !useSplit && !extra.sp) extra.sp = expose(g, r, bs.wx - Math.min(0.9, 0.13 * g.L), bs.wx + Math.min(0.9, 0.13 * g.L), 0.4);
      extra.reglow = function () { glowBars(g, zx[0], zx[1]); }; extra.trace = !W3; // v3: ends on the solid beam, the steel shows in the spalled hole
      if (extra.sp) extra.solidOnly = extra.sp;
      sagFinal = sagEnd; at = [bs.wx, g.y0 - sagAt(bs.wx, sagFinal) - 0.16, g.zf]; // review H3: under the soffit at the widest crack
      extra.wx = bs.wx;
    } else if (cause === 'crush') {
      list = make(crushSet(g, r));
      var cz = crushZone(g), zl = cz.zl, xa = S.X0 - zl / 2, xb = S.X0 + zl / 2, fl = null, hit = false, rm = remnant(g, r);
      rec.zones = [[xa, xb, g.y1 - 0.3 * g.h, g.y1]]; // the top concrete at mid span
      U.sfx && U.sfx('crack');
      await play(p.dur, function (t) {
        if (t >= 0.3 && !fl) { // the top lets go: the cut opens on the torn remnant, slabs leave the front arris
          setCut([S.X0, zl / 2, cz.D]); rm.visible = !ui.eye;
          fl = flakes(g, r, 16, xa + 0.05, xb - 0.05, true);
        }
        if (fl) remnantAt(rm, smooth(seg(t, 0.3, 0.5)));
        if (t >= 0.55 && !hit) { hit = true; U.impact && U.impact([S.X0, g.y1, g.zf], { sfx: 'fail', size: 0.5 }); }
        var sg = 0.04 * smooth(seg(t, 0, 0.25)) + (sagEnd * 0.75 - 0.04) * Math.pow(seg(t, 0.55, 0.85), 2); // the drop
        setSag(sg);
        if (fl) flakesAt(fl, (t - 0.3) * p.dur / 1000, 0);
        grow(g, list, t, { all: 0.7 + 0.5 * smooth(seg(t, 0.1, 0.5)), wide: 0.8 + 1.0 * smooth(seg(t, 0.3, 0.6)) });
      });
      if (!fl) { setCut([S.X0, zl / 2, cz.D]); remnantAt(rm, 1); rm.visible = !ui.eye; }
      sagFinal = sagEnd * 0.75; // ends on the solid beam (lead ruling): See inside shows the bottom bars straight and unlit
      at = [xb + 0.15, g.y1 - sagAt(xb, sagFinal) + 0.12, g.zf];
      extra.solidOnly = [rm];
      if (W3) { var rbc = W3.rubble({ n: 16, size: [0.015, 0.07], spread: 0.45, seed: Math.floor(r() * 1e6) }); rbc.position.set(S.X0, 0, g.zf + 0.15); rbc.userData.v2 = true; G.add(rbc); extra.solidOnly.push(rbc); } // v3: broken pieces on the ground
    } else if (cause.indexOf('shear') === 0) {
      var sh = shearSet(g, r, cause); list = make(sh.list);
      rec.zones = sh.zones.map(function (z) { return [z[0], z[1], g.y0, g.y1]; }); // the diagonal crack at each support
      var hit2 = false, useSplitS = !!(W3 && W3.split), stretch = null, slipAt = null;
      U.sfx && U.sfx('crack');
      var shearAt = function (t) {
        if (t >= 0.62 && !hit2) { hit2 = true; U.impact && U.impact([sh.zones[0][0] + 0.2, g.y0 + 0.05, g.zf], { sfx: 'fail', size: 0.45 }); }
        setSag(0.02 * smooth(seg(t, 0, 0.3)) + 0.03 * smooth(seg(t, 0.75, 0.95)));
        grow(g, list, t, { all: 0.7 + 0.4 * smooth(seg(t, 0, 0.3)), wide: 0.8 + 1.2 * smooth(seg(t, 0.5, 0.75)) });
        if (SPL) { var k = smooth(seg(t, 0.5, 0.9)); splitSag(slipAt ? function (x, y) { return slipAt(x, y, k); } : null); growCut(t, { all: 1.2, wide: 1.4 + 3 * k }); if (stretch) stretch(cause === 'shearS' ? 0 : k); }
      };
      if (useSplitS) {
        var TQ = 0.42;
        await play(p.dur * TQ, function (t) { shearAt(TQ * t); }, 'solid');
        eyeByFail = !eye0; eye(); setSag(0.02);
        if (openSplit(g)) {
          var mainC = list.filter(function (c) { return c.tag === 'main' && c.wide; });
          cutCracks(list.filter(function (c) { return c.tag === 'main' || c.tag === 'split'; }), 1);
          // across each diagonal crack the span side drops a little (the shear slip, drawn exaggerated)
          slipAt = function (x, y, k) {
            var d = 0; mainC.forEach(function (c) { var a = c.pts[0], b = c.pts[c.pts.length - 1], dir = a[0] < S.X0 ? 1 : -1, fy = clamp((y - a[1]) / Math.max(0.05, b[1] - a[1]), 0, 1), xc = a[0] + (b[0] - a[0]) * fy;
              d -= 0.035 * k * smooth(clamp(dir * (x - xc) / 0.06 + 0.5, 0, 1)); });
            return d;
          };
          stretch = stretchLinks(sh.zones); extra.reglow0 = true; sh.zones.forEach(function (z) { glowLinks(g, z[0], z[1]); });
          API.phase = 'split'; U.sfx && U.sfx('slide');
          await play(1000, function (u) { SPL.open(u); API.split = u; shearAt(TQ); }, 'split');
          API.phase = 'event';
          await play(p.dur * (1 - TQ) * 1.4, function (t) { shearAt(TQ + (1 - TQ) * t); SPL.update(); }, 'event');
        } else await play(p.dur * (1 - TQ), function (t) { shearAt(TQ + (1 - TQ) * t); }, 'event');
      } else await play(p.dur, shearAt);
      sagFinal = 0.05;
      extra.reglow = function () { sh.zones.forEach(function (z) { glowLinks(g, z[0], z[1]); }); }; extra.trace = !W3; // v3: ends solid, see expose()
      var mains = list.filter(function (c) { return c.tag === 'main' && c.t0 < 1 && c.pts[0][0] < S.X0; })[0];
      if (W3 && !SPL) { // the diagonal crack splits along the bottom bars: the cover there comes off, the bar and two links show
        extra.solidOnly = [];
        list.filter(function (c) { return c.tag === 'main' && c.wide && c.t0 < 1; }).forEach(function (c) { // the main crack, not its branches
          var x0 = c.pts[0][0], dir = x0 < S.X0 ? 1 : -1, xa = Math.max(g.faces[0] + 0.02, Math.min(x0, x0 + dir * 0.55)), xb = Math.min(g.faces[1] - 0.02, Math.max(x0, x0 + dir * 0.55));
          extra.solidOnly = extra.solidOnly.concat(expose(g, r, xa - 0.12, xb + 0.12));
        });
      }
      var mp = mains ? mains.pts[Math.floor(mains.pts.length * 0.6)] : [g.faces[0] + g.d, g.y0 + g.h / 2];
      at = [mp[0] + 0.2, g.y1 - sagAt(mp[0], sagFinal) + 0.16, g.zf]; // above the top over the crack: beside the member, not on it
      extra.zones = sh.zones;
    } else if (cause === 'defl') {
      list = make(bendSet(g, r, false, 2.6).list); // the whole span is in view: hairlines drawn wider (S4 p.ws 2.2; 2.6 here: gate 7 contrast was 2.98)
      // straight dashed reference at the soffit level (not bent), and the soffit edge that sags
      for (var x = g.ends[0]; x < g.ends[1] - 0.05; x += 0.16) {
        var xe2 = Math.min(x + 0.09, g.ends[1]);
        quad([[V(x - 0.005, g.y0 + 0.011, g.zf + 0.011), V(x - 0.005, g.y0 - 0.011, g.zf + 0.011)], [V(xe2 + 0.005, g.y0 + 0.011, g.zf + 0.011), V(xe2 + 0.005, g.y0 - 0.011, g.zf + 0.011)]], mat('refUnder')).renderOrder = 5;
        quad([[V(x, g.y0 + 0.006, g.zf + 0.012), V(x, g.y0 - 0.006, g.zf + 0.012)], [V(xe2, g.y0 + 0.006, g.zf + 0.012), V(xe2, g.y0 - 0.006, g.zf + 0.012)]], mat('ref'));
      }
      // gate 7: a dark soffit edge on a pale band (a little wider since r3c: 2.97 at the moved soffit edge) reads on the concrete and on the soil under it (two tone)
      stripAlong(g.ends[0], g.ends[1], function (x) { return [V(x, g.y0 + 0.026, g.zf + 0.003), V(x, g.y0 - 0.02, g.zf + 0.003)]; }, mat('soffitUnder')).renderOrder = 5;
      stripAlong(g.ends[0], g.ends[1], function (x) { return [V(x, g.y0 + 0.016, g.zf + 0.004), V(x, g.y0 - 0.006, g.zf + 0.004)]; }, mat('soffit'));
      U.sfx && U.sfx('creak');
      await play(p.dur, function (t) {
        setSag(sagEnd * smooth(seg(t, 0, 0.6)));
        grow(g, list, t, { all: 0.6 + 0.5 * smooth(seg(t, 0.3, 0.8)), wide: 1 });
      });
      sagFinal = sagEnd; rec.zones = [[S.X0 - g.L / 4, S.X0 + g.L / 4, g.y0 - 0.02, g.y1]]; // ends solid: the sag is the point
      at = [S.X0, g.y0 - sagFinal - 0.14, g.zf + 0.05]; // under the soffit at mid span, where the sag is largest
    } else { // detail
      eye();
      var bp = S.barPos ? S.barPos() : [], xe = g.ends[0] - 0.004;
      await play(p.dur, function (t) { if (t > 0.4 && !extra.done) { extra.done = true; detailMarks(g, p, bp, xe); } });
      if (!extra.done) detailMarks(g, p, bp, xe);
      at = [g.ends[0] + 0.45, g.y0 - 0.1, g.z + g.b / 2]; // review L2 + gate 2h: under the soffit just past the end face, near the gap and clear of the why card
      rec.zones = [[g.ends[0] - 0.01, g.ends[0] + 0.35, g.y0, g.y1]];
    }
    // review H3 (pattern section 5): bend and shear start solid, then See inside so the bars or links read, lit in the
    // zone, with the crack kept as a faint trace on the glass face (the crack and the links seen together)
    if (extra.trace) { halos(g, list, cause === 'bend' ? 3.2 : 2.6); await U.wait(350); eyeByFail = !eye0; eye(); }
    setSag(sagFinal);
    API.phase = 'after';
    keep = { sag: sagFinal, at: at, label: p.label, list: list, solidOnly: extra.solidOnly || [], trace: !!extra.trace, reglow: extra.reglow || (cause === 'detail' ? function () { detailGlow(g, p); } : null) };
    if (ui.eye) { if (keep.reglow && look()) keep.reglow(); restyle(); }
    ctx.callout(at, p.label);
    ctx.line = p.sentence + also(res, modes, cause);
    rec.running = false; running = false; rec.at = at;
    U.dirty = true;
    return { callout: true, dx: true };
  }
  function detailMarks(g, p, bp, xe) {
    if (p.gap && bp.length > 1) { // the gap between the middle pair of bottom bars, on the end face; bars as dots
      var k = Math.floor((bp.length - 1) / 2), a = bp[k], b = bp[k + 1], rr = st.dia / 2000;
      bp.forEach(function (q) { var c = new R.Mesh(new R.CircleGeometry(rr, 20), mat('bar')); c.rotation.y = -Math.PI / 2; c.position.set(xe - 0.001, q.y, q.z); c.renderOrder = 10; G.add(c); });
      var z0 = a.z + rr, z1 = b.z - rr, y = a.y;
      // gate 7 and R3: a dark gap bar and its end ticks on a pale outline, like a dimension line (no red painted shape)
      quad([[V(xe - 0.0015, y + 0.009, z0 - 0.004), V(xe - 0.0015, y - 0.009, z0 - 0.004)], [V(xe - 0.0015, y + 0.009, z1 + 0.004), V(xe - 0.0015, y - 0.009, z1 + 0.004)]], mat('gapUnder')).renderOrder = 9;
      [z0, z1].forEach(function (zz) { quad([[V(xe - 0.0015, y + 0.024, zz - 0.0055), V(xe - 0.0015, y - 0.024, zz - 0.0055)], [V(xe - 0.0015, y + 0.024, zz + 0.0055), V(xe - 0.0015, y - 0.024, zz + 0.0055)]], mat('gapUnder')).renderOrder = 9; });
      quad([[V(xe - 0.002, y + 0.005, z0), V(xe - 0.002, y - 0.005, z0)], [V(xe - 0.002, y + 0.005, z1), V(xe - 0.002, y - 0.005, z1)]], mat('gap')).renderOrder = 11;
      [z0, z1].forEach(function (zz) { quad([[V(xe - 0.002, y + 0.02, zz - 0.002), V(xe - 0.002, y - 0.02, zz - 0.002)], [V(xe - 0.002, y + 0.02, zz + 0.002), V(xe - 0.002, y - 0.02, zz + 0.002)]], mat('gap')).renderOrder = 11; });
      detailGlow(g, p);
      API.gap = p.gap;
    } else glowBars(g, g.ends[0], g.ends[1]);
  }
  function detailGlow(g, p) { // the two bars that clash, near this end only (or every bottom bar for min or max steel)
    var L = look(); if (!L || !ui.eye) return;
    var bars = bottomBars(), k = Math.floor((bars.length - 1) / 2);
    if (p.gap && bars[k] && bars[k + 1]) L.steelGlow([bars[k], bars[k + 1]], true, g.ends[0], g.ends[0] + 0.7);
    else if (!p.gap) L.steelGlow(bars, true, g.ends[0], g.ends[1]);
  }

  // a redraw of the same design (See inside switch) keeps the failure; any change of the design clears it
  S.on('draw', function () {
    if (running) return;
    if (SPL) { closeSplit(); if (keep) keep.split = false; }
    if (keep && rec && JSON.stringify(st) === rec.snap) {
      setSag(keep.sag);
      if (keep.reglow && look()) keep.reglow();
      restyle();
      if (S.lbl) S.lbl('call', keep.at, keep.label, 'bad');
      return;
    }
    if (G.children.length || keep) clearScene();
    if (zoomed) backView();
  });
  // gate 6d: after a failure view, the lab's own view comes back on the next change of design; while the lab is busy
  // (a test or a fly still running) it waits and tries again, so the near view never stays on a changed design
  function backView() {
    if (!zoomed || !S.frame) return;
    if (ui.busy || running) { setTimeout(backView, 300); return; }
    if (rec && JSON.stringify(st) === rec.snap) { zoomed = false; return; } // the failure is back on screen: keep its view
    zoomed = false;
    // See inside that the failure turned on goes off again with it, so the whole beam is framed (gate 6d, review M2)
    if (eyeByFail) { eyeByFail = false; if (ui.eye) { setTimeout(function () { if (ui.eye && !ui.busy) { ui.eye = false; U.toolOn && U.toolOn('eye', false); S.draw(); } S.frame(700); }, 0); return; } }
    S.frame(700);
  }
  // the pale edge under each crack trace (See inside only): a wider ribbon of the grown crack
  function halos(g, list, k) {
    var hl = list.map(function (c) { var h = { pts: c.pts, face: c.face, t0: c.t0, t1: c.t1, wide: c.wide, w: c.w.map(function (x) { return x * k; }) }; /* review r3 M1: narrower than r2 (3x) for shear; the bend traces are thin in the whole span view and need 3.2x (gate 7 mark area) */ h.mesh = ribbon(h, mat('traceUnder')); h.mesh.renderOrder = 3; c.halo = h.mesh; return h; });
    grow(g, hl, 1, { all: 1.1, wide: 2.4 });
    hl.forEach(function (h) { h.mesh.visible = false; });
  }
  // review H2 (S4 restyle): cracks and the torn remnant only on visible concrete; in See inside they hide (and the cut
  // closes, the glass beam is whole) so nothing floats in the air; back again when See inside goes off. Review H3: bend
  // and shear keep a faint trace of the crack on the glass face in See inside, so the crack reads with the bars or links
  function restyle() {
    if (!keep) return;
    var tr = keep.trace && ui.eye;
    keep.list.forEach(function (c) { if (c.mesh) { c.mesh.material = mat(tr ? 'trace' : 'crack'); c.mesh.visible = !ui.eye || tr; } if (c.halo) c.halo.visible = tr; });
    keep.solidOnly.forEach(function (m) { m.visible = !ui.eye; });
    applyCut(); U.dirty = true;
  }
  S.on('testStart', function () { if (!running) { clearScene(); rec = null; } }); // a new Test: last() and highlights() start empty
  S.on('testEnd', function (res, failed) {
    if (failed && rec && !rec.running) { replayButton(); }
  });
  // review M6: design.js hush() (lead) stops the narration on any input or preset change
  // review M5: the why card (step 3 of design.js chainOf is ctx.line) names the first other failing check of this step
  // in one short line, so two red rows never meet one named cause
  function also(res, modes, cause) {
    var m1 = (modes || []).filter(function (m) { return m !== modes[0]; })[0];
    if (!m1) return '';
    var c1 = S.causeOf ? S.causeOf(m1, res) : m1;
    // worded unlike the spoken lines s3d05 to s3d08, s3d10 and s3v04 to s3v06 (R2: no narration sentence repeated)
    var t = { crush: 'Also, the top concrete at mid span is overloaded.', bend: 'Also, the bottom bars give less steel than the bending needs.',
      shearW: 'Also, the stirrups cannot carry the shear near the supports.', shearS: 'Also, the stirrup spacing is more than the most allowed.',
      shearM: 'Also, the stirrup steel is less than the minimum.', defl: 'Also, the middle of the span sags further than allowed.',
      detail: 'Also, the bottom bars do not meet a detailing rule.' }[c1];
    return t ? ' ' + t : '';
  }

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
  function last() { return rec ? { failed: rec.failed, part: rec.part, cause: rec.cause === 'shearW' ? 'shear' : rec.cause, detail: rec.cause, sentence: rec.sentence } : { failed: false, part: null, cause: null, sentence: '' }; }
  // QA (pattern section 7): the part that fails, in #cv canvas px (the frame of v2qa memberRect), only while its event
  // shows: from the start of the event until the design changes or a new Test starts; [] at rest and on a pass
  function preZones(g, cause) {
    var zl = 1.25 * g.h;
    if (cause === 'bend') return [[S.X0 - 0.3 * g.L, S.X0 + 0.3 * g.L, g.y0, g.y0 + 0.78 * g.h]];
    if (cause === 'crush') return [[S.X0 - zl / 2, S.X0 + zl / 2, g.y1 - 0.3 * g.h, g.y1]];
    if (cause === 'defl') return [[S.X0 - g.L / 4, S.X0 + g.L / 4, g.y0 - 0.02, g.y1]];
    if (cause === 'detail') return [[g.ends[0] - 0.01, g.ends[0] + 0.35, g.y0, g.y1]];
    return [[g.faces[0], g.faces[0] + 2 * g.h, g.y0, g.y1], [g.faces[1] - 2 * g.h, g.faces[1], g.y0, g.y1]];
  }
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function rectOf(z, g) { // a zone [xa, xb, ya, yb] on the beam, sagged as drawn now, to a canvas rect
    var c = cvRect(), xs = [], ys = [], v = sagNow(), zz = [g.z - g.b / 2, g.zf];
    U.G.updateMatrixWorld(); U.cam.updateMatrixWorld();
    for (var i = 0; i <= 4; i++) {
      var x = z[0] + (z[1] - z[0]) * i / 4, dy = sagAt(x, v);
      [z[2] - dy, z[3] - dy].forEach(function (y) { zz.forEach(function (q) {
        var p = U.G.localToWorld(V(x, y, q)).project(U.cam); xs.push((p.x + 1) / 2 * c.width); ys.push((1 - p.y) / 2 * c.height); }); });
    }
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function highlights() {
    if (!rec || !rec.failed || !rec.zones || !(running ? API.phase === 'event' : keep)) return [];
    var g = geo();
    return rec.zones.map(function (z) { return { part: rec.part, rect: rectOf(z, g) }; });
  }
  function marks(on) { G.visible = on !== false; applyCut(); U.dirty = true; return G.visible; } // ONLY the failure marks (cracks, flakes, torn top and its cut, soffit edge, gap)
  async function replay() { // the intact beam first, then the same Test (the trainee's inputs are unchanged)
    if (!rec) return last();
    for (var i = 0; i < 400 && ui.busy; i++) await U.wait(50);
    keep = null; clearScene(); setSag(0);
    S.draw();
    await S.test();
    return last();
  }

  function showing() { return running || !!keep; }
  var API = { ready: true, last: last, replay: replay, highlights: highlights, marks: marks, showing: showing, phase: null, tau: 0, held: null, qa: null, gap: null };
  S.X.fail = fail;
  S.v2.fail = API; S.v2fail = API; // the name design.js and v2qa.js read (seam)
})();

/* BDCBD501 S4 column lab v2: failure events, cracks, replay (V2-02). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Loaded after design.js; uses only window.__S4 (design.js internals and the v2 hook bus).
   S.X.fail(A, res, m, ctx) plays one short event per cause, then marks only the part that broke:
   crush   SUDDEN  fine vertical splitting cracks in the cover, cover spalls (rough core left round the bars), shortens
   links   SUDDEN  chain: spacing (bars buckle between two links, cover spalls, crushing), hook (cover goes at the
                   corner, the 90° hook opens, bars buckle), thin (the link stretches, bars buckle, cover spalls)
   buckle  PROGRESSIVE  the slender column bows at mid height, tension cracks open on the convex face, crushing on
                   the concave face
   Cracks are dark ribbons (irregular polylines with branches and varying width) drawn on the cover faces; they grow
   over the event. S.v2.fail.last() and S.v2.fail.replay() give the QA and the trainee the same event again. */
(function () {
  'use strict';
  var S = window.__S4; if (!S) { console.error('v2fail.js: design.js missing'); return; }
  var U = S.U, R = S.R, V = S.V, ui = S.ui, st = S.st, CUES = window.CUES;
  var W = window.V3W || null; // v3: real crack, spall and rubble from _v3/world/v3world.js (image 17); the ribbons stay as the fallback
  S.v2 = S.v2 || {};

  var OFF = 0.0022;
  var WSCALE = 1.4;            // crack widths: hairline to a few mm (STEER 19:32Z b); cracks sit just outside the cover face (m)
  var CRACK = 0x3a3835;        // dark grey (review H2: not black)
  var REDC = 0xE02A12;
  var rec = null;              // the last failure event { failed, part, cause, sentence }

  function fm(v, dp) { return v === null || v === undefined || isNaN(v) ? '·' : (+v).toFixed(dp); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function rng(seed) { // mulberry32: the same inputs give the same crack pattern (replay shows the same event)
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---- geometry of the column faces (column local: A.g is the frame, y up from the site ground)
  // face F front z+, R right x+, L left x-, B back z-. u runs across the face, v is the height.
  function facePt(A, face, u, v, f, out, inset) { // inset: the core face, the cover depth in (the crush plane)
    var hb = A.b / 2 + OFF - (inset || 0), hh = A.h / 2 + OFF - (inset || 0), H = A.H, y0 = A.y0, t = (v - y0) / H;
    var bow = f && f.bow && t > 0 && t < 1 ? f.bow * Math.sin(Math.PI * t) : 0, sq = f ? f.sq || 0 : 0;
    var y = y0 + (v - y0) * (1 - sq);
    if (face === 'F') out.set(u + bow, y, hh);
    else if (face === 'B') out.set(u + bow, y, -hh);
    else if (face === 'R') out.set(hb + bow, y, u);
    else out.set(-hb + bow, y, u);
    return out;
  }
  function faceHalf(A, face) { return face === 'F' || face === 'B' ? A.b / 2 : A.h / 2; }

  // ---- cracks: a random walk with a preferred direction, widest in the middle, tapering to the tips, with branches
  function walk(r, u0, v0, ang, len, step, wig, lim) {
    var pts = [[u0, v0]], a = ang, u = u0, v = v0, n = Math.max(3, Math.ceil(len / step));
    for (var i = 0; i < n; i++) {
      a += (r() - 0.5) * wig; a = a * 0.75 + ang * 0.25;           // wander, pulled back to the main direction
      var s = step * (0.6 + 0.8 * r());
      u += Math.cos(a) * s; v += Math.sin(a) * s;
      if (lim && (u < -lim || u > lim)) { u = clamp(u, -lim, lim); pts.push([u, v]); break; } // a crack ends at the arris
      pts.push([u, v]);
    }
    return pts;
  }
  // one crack (and its branches) -> list of ribbons { face, pts, w[], t0, t1 }
  function crack(r, o) {
    var out = [], pts = walk(r, o.u, o.v, o.ang, o.len, o.step || 0.008, (o.wig || 0.9) * 1.25, o.lim);
    var n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(o.w * 0.55 * (0.2 + 0.8 * Math.pow(Math.sin(Math.PI * clamp(k * 0.92 + 0.04, 0, 1)), 0.6)) * (0.55 + 0.9 * r())); } // irregular width
    var me = { core: !!o.core, face: o.face, pts: pts, w: w.map(function (x) { return x * WSCALE; }), t0: o.t0, t1: o.t1, tag: o.tag || '' };
    out.push(me);
    var nb = o.branches == null ? (r() < 0.5 ? 1 : 0) : o.branches;
    for (var b = 0; b < nb && o.depth !== 2; b++) {
      var at = Math.floor(n * (0.25 + 0.5 * r())), p = pts[at], q = pts[Math.min(n - 1, at + 1)];
      var la = Math.atan2(q[1] - p[1], q[0] - p[0]), sd = r() < 0.5 ? -1 : 1, ba = la + sd * (0.35 + 0.55 * r());
      var bt0 = o.t0 + (o.t1 - o.t0) * at / (n - 1);
      out = out.concat(crack(r, { face: o.face, u: p[0], v: p[1], ang: ba, len: o.len * (0.2 + 0.3 * r()), w: o.w * 0.55,
        step: o.step, wig: (o.wig || 0.9) * 1.2, lim: o.lim, t0: bt0, t1: bt0 + (o.t1 - o.t0) * 0.55, depth: (o.depth || 0) + 1, core: o.core,
        branches: o.depth ? 0 : (r() < 0.3 ? 1 : 0), tag: o.tag }));
    }
    return out;
  }

  var MAT_CRACK = null;
  function crackMat() {
    if (!MAT_CRACK) MAT_CRACK = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
    return MAT_CRACK;
  }
  function ribbonMesh(c, G) {
    var n = c.pts.length, g = new R.BufferGeometry(), idx = [];
    g.setAttribute('position', new R.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    for (var i = 0; i < n - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    var m = new R.Mesh(g, crackMat()); m.frustumCulled = false; m.renderOrder = 3; m.castShadow = m.receiveShadow = false;
    c.mesh = m; G.add(m); return m;
  }
  var P = new R.Vector3();
  // v3: a real crack (dark core, lighter chipped edge, tapering, branching) on the face plane of the column, from the
  // same pattern; it stays inside the face (shortened at the arris) and follows the bow and the shortening each frame
  function libCrack(A, o, p, r) {
    var ins = o.core ? A.s.cover / 1000 * 0.12 : 0, hb = A.b / 2 + OFF - ins, hh = A.h / 2 + OFF - ins, PL;
    if (o.face === 'F') PL = { o: V(0, 0, hh), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) };
    else if (o.face === 'B') PL = { o: V(0, 0, -hh), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, -1) };
    else if (o.face === 'R') PL = { o: V(hb, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), n: V(1, 0, 0) };
    else PL = { o: V(-hb, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), n: V(-1, 0, 0) };
    var lim = o.lim || faceHalf(A, o.face), ca = Math.cos(o.ang), u = clamp(o.u, -lim * 0.97, lim * 0.97), len = o.len;
    if (Math.abs(ca) > 0.15) len = Math.min(len, (ca > 0 ? lim - u : u + lim) / Math.abs(ca) * 0.9);
    len = Math.max(0.03, len);
    var m = W.crack({ plane: PL, from: [u, o.v], angle: o.ang, length: len, width: o.w * WSCALE * p.ws * (p.m === 'crush' ? 2.3 : 1.6),
      branches: o.branches == null ? 0.4 : o.branches ? 0.75 : 0.03, wander: Math.min(0.9, (o.wig || 0.9) * 0.75), seed: 1 + Math.floor(r() * 1e6) });
    m.userData.base = Float32Array.from(m.geometry.attributes.position.array); m.frustumCulled = false; m.castShadow = m.receiveShadow = false;
    return { lib: true, mesh: m, core: !!o.core, t0: o.t0, t1: o.t1, tag: o.tag || '' };
  }
  function libUpdate(A, c, tau, f, band) {
    var fr = seg(tau, c.t0, c.t1), g = c.mesh.geometry, pa = g.attributes.position, b = c.mesh.userData.base, n = pa.count;
    var bow = f && f.bow || 0, sq = f ? f.sq || 0 : 0, y0 = A.y0, H = A.H;
    for (var q = 0; q < n; q += 6) { // one quad of W.crack = 6 vertices; a quad on cover that has spalled off goes
      var my = (b[3 * q + 1] + b[3 * Math.min(n - 1, q + 3) + 1]) / 2, cut = band && !c.core && my > band[0] && my < band[1];
      for (var k = q; k < q + 6 && k < n; k++) {
        var s = cut ? 3 * q : 3 * k, yy = b[s + 1], t = (yy - y0) / H;
        pa.setXYZ(k, b[s] + (bow && t > 0 && t < 1 ? bow * Math.sin(Math.PI * t) : 0), y0 + (yy - y0) * (1 - sq), b[s + 2]);
      }
    }
    pa.needsUpdate = true; g.computeBoundingSphere();
    c.mesh.userData.grow(fr);
    c.vis = fr > 0 && (!c.core || !!band); c.mesh.visible = c.vis;
  }
  // grow each ribbon to time tau (0..1 of the event), widen with `open`, follow the column (bow, shortening);
  // cover that has spalled off (band [y1, y2]) carries no crack
  function updateCracks(A, list, tau, open, f, band) {
    list.forEach(function (c) {
      if (c.lib) { libUpdate(A, c, tau, f, band); return; }
      var g = c.mesh.geometry, pa = g.attributes.position, n = c.pts.length;
      var fr = seg(tau, c.t0, c.t1), tip = fr * (n - 1), lastP = null;
      for (var i = 0; i < n; i++) {
        var j = Math.min(i, tip), j0 = Math.floor(j), jt = j - j0, p0 = c.pts[j0], p1 = c.pts[Math.min(n - 1, j0 + 1)];
        var u = p0[0] + (p1[0] - p0[0]) * jt, v = p0[1] + (p1[1] - p0[1]) * jt;
        var a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
        var taper = fr <= 0 ? 0 : clamp((tip - i) / 3 + 0.25, 0, 1), w = c.w[Math.min(i, n - 1)] * open * taper;
        if (band && !c.core && v > band[0] && v < band[1]) w = 0;
        if (c.core && !band) w = 0; // the core shows only once the cover in front of it has gone
        if (i > tip) w = 0;
        var nu = -dv / l * w / 2, nv = du / l * w / 2;
        var ins = c.core ? A.s.cover / 1000 * 0.12 : 0; // on the torn remnant, not behind it
        facePt(A, c.face, u + nu, v + nv, f, P, ins); pa.setXYZ(2 * i, P.x, P.y, P.z);
        facePt(A, c.face, u - nu, v - nv, f, P, ins); pa.setXYZ(2 * i + 1, P.x, P.y, P.z);
      }
      pa.needsUpdate = true; g.computeBoundingSphere();
      c.mesh.visible = fr > 0;
    });
  }

  // ---- spalled cover: irregular flat flakes leave the faces in the band and fall to the ground
  function flakes(A, G, band, n, r, faces, ur) { // ur: optional [u0, u1] across the face, fractions of the half width
    var src = A.shell[0] && A.shell[0][0], mat = src ? (src.userData.solidMat || src.material) : new R.MeshStandardMaterial({ color: 0xc4c7cb });
    var list = [], c = A.s.cover / 1000;
    for (var i = 0; i < n; i++) {
      var g = new R.CylinderGeometry(1, 1, 1, 5 + Math.floor(3 * r()), 1), p = g.attributes.position; // a flat slab of cover
      var jit = []; for (var k0 = 0; k0 < 9; k0++) jit.push(0.6 + 0.6 * r());
      for (var k = 0; k < p.count; k++) { var a = Math.atan2(p.getZ(k), p.getX(k)), j = jit[Math.floor(((a + Math.PI) / (2 * Math.PI)) * 8.999)]; if (Math.hypot(p.getX(k), p.getZ(k)) > 0.01) p.setXYZ(k, p.getX(k) * j, p.getY(k), p.getZ(k) * j); }
      g.rotateX(Math.PI / 2); g.computeVertexNormals();
      var s = 0.012 + 0.022 * r(), m = new R.Mesh(g, mat);
      m.scale.set(s * (0.8 + 0.6 * r()), s * (0.8 + 0.6 * r()), Math.min(c * 0.5, 0.008 + 0.01 * r()));
      var face = faces[i % faces.length], u = (ur && face === 'F' ? ur[0] + (ur[1] - ur[0]) * r() : (r() - 0.5) * 1.6) * faceHalf(A, face), v = band[0] + (band[1] - band[0]) * r();
      facePt(A, face, u, v, null, m.position);
      var nx = face === 'R' ? 1 : face === 'L' ? -1 : 0, nz = face === 'F' ? 1 : face === 'B' ? -1 : 0;
      if (nx) m.rotation.y = Math.PI / 2;
      m.userData = { p0: m.position.clone(), vel: V(nx * (0.5 + 0.7 * r()) + (r() - 0.5) * 0.3, 0.3 + 0.6 * r(), nz * (0.5 + 0.7 * r()) + (r() - 0.5) * 0.3),
        spin: V((r() - 0.5) * 14, (r() - 0.5) * 10, (r() - 0.5) * 14), r0: m.rotation.clone(), s: s };
      m.castShadow = true; m.visible = false; G.add(m); list.push(m);
    }
    return list;
  }
  function flakesAt(A, list, t) { // t in s since the cover let go
    var fw = Math.max(1.2, 3.4 * Math.max(A.b, A.h)) / 2;
    list.forEach(function (m) {
      var d = m.userData; m.visible = t > 0; if (t <= 0) return;
      var x = d.p0.x + d.vel.x * t, z = d.p0.z + d.vel.z * t, y = d.p0.y + d.vel.y * t - 4.9 * t * t;
      var floor = (Math.abs(x) < fw && Math.abs(z) < fw ? S.FT : 0) + d.s * 0.3, landed = y <= floor;
      if (landed) { if (!d.land) d.land = { x: x, z: z, t: t }; x = d.land.x; z = d.land.z; y = floor; }
      m.position.set(x, y, z);
      var tt = landed ? d.land.t : t;
      m.rotation.set(d.r0.x + d.spin.x * tt, d.r0.y + d.spin.y * tt, d.r0.z + d.spin.z * tt);
    });
  }

  // ---- spalled cover, done here (design.js deform() spall hides whole shell slices, which left a see-through gap):
  // in the band each cover slice is swapped for a rough broken remnant: the outer face is torn back an irregular
  // depth into the cover, down to the bars where they run, so a darker rough mass stays round the bars (STEER b)
  var MAT_ROUGH = null;
  function roughMat(A) { // review H1: the column's own concrete (same texture), a little lighter on the broken faces
    if (!MAT_ROUGH && W) { MAT_ROUGH = W.mat.rubble(); MAT_ROUGH.transparent = true; MAT_ROUGH.opacity = 1; MAT_ROUGH.needsUpdate = true; } // v3: broken concrete with its aggregate showing
    if (!MAT_ROUGH) {
      var src = A && A.shell[0] && A.shell[0][0], sm = src ? (src.userData.solidMat || src.material) : null;
      MAT_ROUGH = sm && sm.clone ? sm.clone() : new R.MeshStandardMaterial({ color: 0xc4c7cb, roughness: 1, metalness: 0 });
      if (MAT_ROUGH.color) MAT_ROUGH.color.setHex(MAT_ROUGH.map ? 0x9a968f : 0x8f8b84); if (MAT_ROUGH.emissive) MAT_ROUGH.emissive.setHex(0);
      MAT_ROUGH.flatShading = false; MAT_ROUGH.transparent = true; MAT_ROUGH.opacity = 1; MAT_ROUGH.needsUpdate = true;
    }
    return MAT_ROUGH;
  }
  function remnants(A, G, band, r) {
    var c = A.s.cover / 1000, out = [], bx = [], bz = [];
    A.bars.forEach(function (bm) { bx.push(bm.userData.p[0] / 1000); bz.push(bm.userData.p[1] / 1000); });
    A.shell.forEach(function (row) {
      row.forEach(function (m, k) {
        var y = m.userData.y; if (!(y > band[0] && y < band[1])) return;
        var gp = m.geometry.parameters, w = gp.width, hgt = gp.height, d = k < 2 ? gp.depth : gp.width; // d: the cover thickness
        var g = new R.BoxGeometry(gp.width, hgt, gp.depth, k < 2 ? 14 : 1, 5, k < 2 ? 1 : 10), pa = g.attributes.position;
        var ax = k < 2 ? 'z' : 'x', sg = k === 0 || k === 2 ? 1 : -1, nb = m.userData.base;
        for (var i = 0; i < pa.count; i++) {
          var px = pa.getX(i), py = pa.getY(i), pz = pa.getZ(i), o = ax === 'z' ? pz : px;
          if (o * sg < 0) continue; // the inner face stays on the core
          var along = ax === 'z' ? px + nb.x : pz + nb.z, dist = 1;
          (ax === 'z' ? bx : bz).forEach(function (q) { dist = Math.min(dist, Math.abs(along - q)); });
          var hs = Math.sin(along * 91.7 + py * 57.3 + k * 3.1) * 0.5 + 0.5, tear = c * (0.35 + 0.5 * hs * (0.6 + 0.4 * r()));
          if (dist < 0.03) tear = c * (0.92 + 0.06 * r()); // down to the bar
          var edge = Math.abs(py) > hgt * 0.45 ? 0.5 : 1;  // the torn edge steps back to the sound cover
          var nd = (d / 2) - tear * edge;                    // new outer face, from the slice centre
          if (ax === 'z') { pa.setZ(i, sg * Math.max(-d / 2 + 0.002, nd)); pa.setX(i, px + (r() - 0.5) * 0.006); }
          else { pa.setX(i, sg * Math.max(-d / 2 + 0.002, nd)); pa.setZ(i, pz + (r() - 0.5) * 0.006); }
          pa.setY(i, py + (r() - 0.5) * 0.01);
        }
        g.computeVertexNormals();
        var rm = new R.Mesh(g, roughMat(A)); rm.castShadow = false; rm.receiveShadow = true; rm.visible = false;
        rm.userData.src = m; G.add(rm); out.push(rm);
      });
    });
    return out;
  }
  function remnantsAt(list, on) { // follow the slices (bow, shortening); the slice itself goes, the remnant stays
    (list || []).forEach(function (rm) { var m = rm.userData.src; rm.position.copy(m.position); rm.scale.copy(m.scale); if (on) m.visible = false; rm.visible = on; });
  }

  // ---- marks on the part that broke (only during and after the event)
  function visDia(d) { return Math.min(2.5 * d, Math.max(1.4 * d, 40)); }
  // R3 (owner): the failing bars and links keep their own dark ribbed steel (bent, drawn exaggerated); the zone is
  // marked by light only: a soft warm rim on the steel inside the zone (v2look.js S.v2.look.rim) and a faint radial
  // glow behind the zone (a gradient sprite, no solid shape). Both are static once the event ends (no pulse).
  var GLOWTEX = null;
  function glowTex() {
    if (GLOWTEX) return GLOWTEX;
    var n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    GLOWTEX = new R.CanvasTexture(c); if (R.SRGBColorSpace) GLOWTEX.colorSpace = R.SRGBColorSpace;
    return GLOWTEX;
  }
  function zoneGlow(A, G, zone, f, at) { // a soft warm glow behind the failing zone (the bars and the core hide it)
    var zc = (zone[0] + zone[1]) / 2, zh = zone[1] - zone[0], w = Math.max(A.b, A.h);
    var sp = new R.Sprite(new R.SpriteMaterial({ map: glowTex(), color: 0xFFD9A8, transparent: true, opacity: 0.3,
      depthWrite: false, blending: R.AdditiveBlending, toneMapped: false }));
    var y = at ? at[1] : y0sq(A, zc, f);
    sp.position.set(at ? at[0] : 0, y, at ? at[2] : -0.25 * A.h);
    sp.scale.set(at ? 0.35 : w * 2.4, at ? 0.35 : Math.max(zh * 1.7, w * 1.6), 1);
    sp.renderOrder = -1; // drawn before the glassy cover and the broken remnant: it shows round them, never over them
    sp.frustumCulled = false; G.add(sp);
    return sp;
  }
  // S4P LOW-2: the dust when the cover lets go: a soft, thin, short puff of concrete dust (the engine's puff is a white
  // opaque cloud): fewer, smaller, grey, more transparent, gone in under a second; the sound and the shake stay
  function puff(at, o) {
    U.impact(at, Object.assign({}, o, { dust: false }));
    var n = 16, sz = o.size || 0.4, pos = new Float32Array(n * 3), vel = [];
    for (var i = 0; i < n; i++) {
      pos.set([at[0] + (Math.random() - 0.5) * 0.2 * sz, at[1] + (Math.random() - 0.5) * 0.25 * sz, at[2] + Math.random() * 0.05], i * 3);
      vel.push(V((Math.random() - 0.5) * 0.6 * sz, (0.05 + Math.random() * 0.25) * sz, (0.2 + Math.random() * 0.5) * sz));
    }
    var g = new R.BufferGeometry(); g.setAttribute('position', new R.BufferAttribute(pos, 3));
    var m = new R.PointsMaterial({ map: glowTex(), color: 0xa9a49b, size: 0.3 * sz, transparent: true, opacity: 0.2, depthWrite: false, sizeAttenuation: true });
    var pt = new R.Points(g, m); pt.frustumCulled = false; pt.renderOrder = 5; S.W.add(pt);
    U.anim(850, function (t) {
      for (var k = 0; k < n; k++) { var v = vel[k]; pos[3 * k] += v.x * 0.016; pos[3 * k + 1] += v.y * 0.016; pos[3 * k + 2] += v.z * 0.016; v.multiplyScalar(0.95); v.y -= 0.002; }
      g.attributes.position.needsUpdate = true; m.size = 0.3 * sz * (1 + 1.2 * t); m.opacity = 0.2 * (1 - t) * (1 - t); U.dirty = true;
    }).then(function () { S.W.remove(pt); g.dispose(); m.dispose(); U.dirty = true; });
  }
  function y0sq(A, y, f) { return A.y0 + (y - A.y0) * (1 - (f && f.sq || 0)); }
  function rim(A, zone, f) { // the warm rim on the steel inside the zone (world space box; v2look.js draws it)
    if (!(S.v2.look && S.v2.look.rim)) return;
    var x = A.g.position.x, w = Math.max(A.b, A.h) / 2 + 0.12;
    S.v2.look.rim([y0sq(A, zone[0], f) - 0.02, y0sq(A, zone[1], f) + 0.02, x - w, x + w], A);
  }
  function glow(A, G, p, px) { return; // ORDER 20:01Z: no red glow on red soil; the marks are dark cracks, spall and the tinted buckled lengths
 CUES.glow(G, p, REDC, { px: px || 90, pulse: 0 }); } // no pulse: after the event the render loop goes idle

  // ---- the event
  function plan(A, res, m, ctx) {
    var H = A.H, y0 = A.y0, why = res.linkWhy, p = { m: m, why: why, camD: 2.9, ws: 1 };
    if (m === 'crush') {
      var cz = S.failZone(A, res) || [y0 + H * 0.56, y0 + H * 0.76];
      p.cause = 'crush'; p.part = 'concrete';
      p.zone = cz; p.cam = [cz[0] - 0.1, cz[1] + 0.1]; p.dur = 2800;
      p.sentence = 'The load is more than the section can carry, so the concrete crushes: the cover splits and spalls off and the core breaks up round the bars.';
      p.title = 'Crushing: N<sub>u</sub> ' + fm(res.N, 0) + ' kN &gt; N ' + fm(res.Nr, 0) + ' kN';
      p.eq = 'N = 0.35f<sub>cu</sub>A<sub>c</sub> + 0.7f<sub>y</sub>A<sub>sc</sub>'; p.tag = 'manual'; p.say = 's4d02';
      p.label = 'crushed zone (drawn exaggerated)';
    } else if (m === 'buckle') {
      var mid = y0 + H / 2;
      p.cause = 'slender'; p.part = 'column at mid height';
      p.zone = [mid - 0.24 * H, mid + 0.24 * H]; p.dur = 3800; // S4P MED-1: the tension cracks spread over the middle half
      // STEER a: the whole column, floor to floor, in view so the sideways bow reads as a curve (fov 30: the height
      // with a margin over 2 tan 15°), then a close-up of the cracked outer face; cracks drawn wider at that distance
      // S4P LOW-3: the frame runs from the footing to above the slab and its load arrow, clear of the red banner;
      // S4P MED-1: at that distance the tension cracks are drawn wider (drawn exaggerated, as the bow) so they read
      p.cam = [y0 + 0.3, y0 + H + 2.2]; p.camD = 1.2 * (H + 1.7) / (2 * Math.tan(Math.PI / 12)); p.ws = 4.6;
      p.sentence = 'The column is too slender, so it bows sideways at mid height: the outer face cracks open and the inner face crushes.';
      p.title = 'Slender column buckles: l<sub>e</sub>/D ' + fm(res.sl.LeOverD, 1) + ' &gt; 12';
      p.eq = 'C<sub>r</sub> = 1.25 − l<sub>e</sub>/(48b) = ' + fm(res.sl.Cr, 3) + ' · N<sub>u</sub> ' + fm(res.N, 0) + ' kN &gt; C<sub>r</sub> × N = ' + fm(res.Nr, 0) + ' kN';
      p.tag = 'manual'; p.say = 's4d03';
      p.label = 'bows at mid height (drawn exaggerated)';
    } else {
      p.zone = ctx.zone; p.cam = [ctx.zone[0] - 0.12, ctx.zone[1] + 0.12]; p.dur = 3400;
      if (why === 'hook') {
        p.cause = 'links'; p.part = 'stirrup hook';
        p.sentence = 'The 90° hook has nothing to hold it once the cover goes, so the stirrup opens and the bars buckle outwards.';
        p.title = 'The 90° hooks open'; p.eq = 'hook 135°, tails 9Ø into the core'; p.tag = 'hook angle to confirm'; p.say = 's4d05';
        p.label = '90° hook opens (drawn exaggerated)';
      } else if (why === 'thin') {
        p.cause = 'buckle-bars'; p.part = 'stirrups';
        p.sentence = 'The stirrups are too thin for these bars, so they stretch and the bars buckle outwards between them.';
        p.title = 'Stirrups too thin: R' + st.ld + ' &lt; Ø/4 = ' + fm(res.ldMin, 0) + ' mm'; p.eq = 'Ø<sub>stirrup</sub> ≥ max(6, Ø/4)'; p.tag = 'BS 8110, to confirm'; p.say = 's4d06';
        p.label = 'thin stirrup stretches (drawn exaggerated)';
      } else {
        p.cause = 'buckle-bars'; p.part = 'bars between two stirrups';
        p.sentence = 'The stirrups are too far apart, so the bars buckle outwards between them and push the cover off.';
        p.title = 'Stirrups too far apart: s ' + st.ls + ' &gt; 12Ø = ' + fm(res.lsMax, 0) + ' mm'; p.eq = 's ≤ 12 × smallest bar'; p.tag = 'BS 8110, to confirm'; p.say = 's4d04';
        p.label = 'bars buckle (drawn exaggerated)';
      }
    }
    return p;
  }

  // crack patterns per cause (face u / height v, column local); t0..t1 are fractions of the event
  function crackSet(A, p, r) {
    var list = [], z = p.zone, hb = A.b / 2, hh = A.h / 2, add = function (o) { list = list.concat(W ? [libCrack(A, o, p, r)] : crack(r, o)); };
    var UP = Math.PI / 2, zc = (z[0] + z[1]) / 2, zh = z[1] - z[0];
    function plane(t0) { // the core crushes on an inclined plane at about 60 degrees, seen once the cover has gone
      ['F', 'R'].forEach(function (face, i) {
        var half = faceHalf(A, face) - A.s.cover / 1000, sd = i ? -1 : 1, a = sd > 0 ? Math.PI / 3 : 2 * Math.PI / 3;
        add({ core: true, face: face, u: -sd * half, v: zc - Math.tan(Math.PI / 3) * half, ang: a, len: 2 * half / Math.cos(Math.PI / 3), w: 0.006, wig: 0.5, lim: half, t0: t0, t1: t0 + 0.2, branches: 1 });
      });
    }
    if (p.m === 'crush') { // fine vertical splitting cracks, then more, longer and wider ones (sudden)
      ['F', 'R'].forEach(function (face) {
        var half = faceHalf(A, face);
        for (var i = 0; i < 6; i++) {
          var u = (-0.8 + 1.6 * (i + 0.2 + 0.6 * r()) / 6) * half, v = zc + (r() - 0.5) * zh * 0.8, len = zh * (0.5 + 0.6 * r());
          var t0 = 0.02 + 0.22 * r();
          add({ face: face, u: u, v: v - len / 2, ang: UP + (r() - 0.5) * 0.25, len: len, w: 0.0026 + 0.0016 * r(), wig: 0.7, lim: half, t0: t0, t1: t0 + 0.2 + 0.1 * r() });
        }
        for (var k = 0; k < 4; k++) { // longer ones that run past the band (they stay once the cover inside has gone)
          var u2 = (r() - 0.5) * 1.5 * half, len2 = zh * (1.0 + 0.5 * r()), t2 = 0.15 + 0.2 * r();
          add({ face: face, u: u2, v: zc - len2 / 2 + (r() - 0.5) * 0.1, ang: UP + (r() - 0.5) * 0.2, len: len2, w: 0.0034 + 0.0016 * r(), wig: 0.6, lim: half, t0: t2, t1: t2 + 0.3 });
        }
      });
      plane(0.66);
    } else if (p.m === 'buckle') { // horizontal tension cracks on the convex face (x+), crushing on the concave face (x-)
      var nC = 13;
      for (var i2 = 0; i2 < nC; i2++) {
        var k2 = i2 - (nC - 1) / 2, v2 = zc + k2 * zh / (nC - 1) * 1.6 + (r() - 0.5) * 0.4 * zh / (nC - 1); // irregular spacing, not a comb
        var t3 = 0.12 + 0.5 * Math.abs(k2) / ((nC - 1) / 2) * 0.8 + 0.05 * r(); // the middle cracks first, then outwards
        add({ face: 'R', u: hh * (0.95 - 0.1 * r()), v: v2, ang: Math.PI + (r() - 0.5) * 0.15, len: A.h * (0.9 + 0.2 * r()), w: 0.0036 + 0.002 * r(), wig: 0.5, lim: hh, t0: t3, t1: t3 + 0.28, branches: 0 });
        // S4P MED-1: on the face we look at the crack runs from the convex arris toward the middle (the neutral axis),
        // longest at mid height, tapering to a hairline tip
        var mk = 1 - Math.abs(k2) / ((nC - 1) / 2);
        add({ face: 'F', u: hb, v: v2 + (r() - 0.5) * 0.01, ang: Math.PI + (r() - 0.5) * 0.25, len: A.b * (0.3 + 0.5 * mk + 0.15 * r()), w: 0.0034 + 0.0022 * r(), wig: 0.7, lim: hb, t0: t3 + 0.04, t1: t3 + 0.4, branches: mk > 0.5 && r() < 0.5 ? 1 : 0 });
      }
      for (var j = 0; j < 7; j++) { // S4P MED-1: short steep splitting cracks at the compressed (concave) arris, on the
        // front face where they are seen (late, with the flakes)
        var t4 = 0.66 + 0.14 * r(), uj = -hb + (0.04 + 0.16 * r()) * A.b;
        add({ face: 'F', u: uj, v: zc + (r() - 0.5) * zh * 0.55, ang: UP + (r() < 0.5 ? -1 : 1) * (0.1 + 0.2 * r()), len: 0.12 + 0.14 * r(), w: 0.0028 + 0.0014 * r(), wig: 0.8, lim: hb, t0: t4, t1: t4 + 0.16, branches: 1, tag: 'crush' });
      }
      for (j = 0; j < 5; j++) { // short steep splitting cracks near the compressed arris (late)
        var t4 = 0.7 + 0.12 * r();
        add({ face: 'L', u: (r() - 0.5) * 1.4 * hh, v: zc + (r() - 0.5) * zh * 0.5, ang: UP + (r() < 0.5 ? -1 : 1) * (0.15 + 0.2 * r()), len: 0.08 + 0.1 * r(), w: 0.0024 + 0.0012 * r(), wig: 0.9, lim: hb, t0: t4, t1: t4 + 0.15, branches: 1, tag: 'crush' });
      }
    } else { // links: splitting cracks along the bar lines between the two links, then round the band (the chain)
      var c = A.s.cover / 1000, ax = hb - c - A.s.ld / 1000 - A.s.dia / 2000, az = hh - c - A.s.ld / 1000 - A.s.dia / 2000;
      var early = p.why === 'hook' ? 0.0 : p.why === 'thin' ? 0.18 : 0.08;
      [['F', ax], ['F', -ax], ['R', az], ['R', -az]].forEach(function (q, i) {
        var half = faceHalf(A, q[0]), len = zh * (1.9 + 0.6 * r()) + 0.2, t0 = early + 0.05 * i + 0.05 * r();
        if (p.why === 'hook' && !(q[0] === 'F' && q[1] > 0) && !(q[0] === 'R' && q[1] > 0)) t0 += 0.15; // the hook corner goes first
        add({ face: q[0], u: q[1] + (r() - 0.5) * 0.01, v: zc - len / 2, ang: UP + (r() - 0.5) * 0.12, len: len, w: 0.0034 + 0.0016 * r(), wig: 0.6, lim: half, t0: t0, t1: t0 + 0.22 });
      });
      ['F', 'R'].forEach(function (face) { // later crushing cracks above and below the band
        var half = faceHalf(A, face);
        for (var i3 = 0; i3 < 4; i3++) {
          var sd = i3 % 2 ? 1 : -1, t5 = 0.62 + 0.15 * r(), len3 = 0.1 + 0.12 * r();
          add({ face: face, u: (r() - 0.5) * 1.6 * half, v: sd > 0 ? z[1] + 0.06 : z[0] - 0.06 - len3, ang: UP + (r() - 0.5) * 0.4, len: len3, w: 0.0026 + 0.0012 * r(), wig: 0.9, lim: half, t0: t5, t1: t5 + 0.18 });
        }
      });
    }
    if (p.m === 'links') plane(0.74);
    return list;
  }

  function near(A, zone, dist, ms) { // closeZone's direction and offset (labels go right), nearer to the zone
    // the column sits left of centre so the failure label has room on its right, before the section inset
    var d = [0.36, 0.18, 0.92], zc = (zone[0] + zone[1]) / 2, tx = A.g.position.x + (dist > 4 ? 0.16 * dist / 2.9 : 0.5);
    return U.fly([tx + d[0] * dist, zc + d[1] * dist, d[2] * dist], [tx, zc, 0], ms, 30);
  }
  function smoothBow(A, bow) { // the cover slices follow the curve (tilted to the local slope, not a staircase);
    // the straight core box stays out of sight (the slices close the section all round)
    A.core.visible = false;
    A.shell.forEach(function (row) {
      var t = (row[0].userData.y - A.y0) / A.H, sl = bow * Math.PI / A.H * Math.cos(Math.PI * t);
      row.forEach(function (m) { m.rotation.z = -Math.atan(sl); });
    });
  }
  function solid(A) { // the event starts on the solid column (cracks and spalling read on the concrete); ctx.toEye()
    if (!ui.eye) return; // turns See inside back on at the end, as design.js does for every failure
    ui.eye = false;
    CUES.xray(A.conc, false);
    A.bars.concat(A.links, A.openMesh ? [A.openMesh] : []).forEach(function (mm) { if (mm.userData.outline) mm.userData.outline.visible = false; });
    CUES.edges(A.g, new R.Box3(V(A.g.position.x - A.b / 2, A.y0, -A.h / 2), V(A.g.position.x + A.b / 2, A.y0 + A.H, A.h / 2)), false);
    if (A.grad) A.grad.visible = false;
    var leg = document.getElementById('ulg'); if (leg) leg.classList.remove('show');
    if (U.toolOn) U.toolOn('eye', false);
    U.dirty = true;
  }
  // ---- v3 split section (owner ref 18, the intro's cut beam): the column opens along its mid plane (z = 0), the front
  // half slides towards the camera and fades, the back half shows its rough cut face, the bars and stirrups stay and fail
  // in the open. Built by V3W.split; closed on the next rebuild (a change, Reset, Replay) or when See inside is turned on.
  var SPLIT = null;
  function closeSplit() { if (SPLIT) { SPLIT.dispose(); SPLIT = null; S.v2.fail.split = 0; U.dirty = true; } }
  function openSplit(A, G) {
    closeSplit();
    if (!W || !W.split) return null;
    var hide = [A.core, G]; A.shell.forEach(function (row) { hide = hide.concat(row); });
    SPLIT = W.split(new R.Box3(V(-A.b / 2, A.y0, -A.h / 2), V(A.b / 2, A.y0 + A.H, A.h / 2)), {
      parent: A.g, axis: 'z', at: 0, gap: Math.max(0.45, 1.8 * A.h), concrete: { marks: 'boards', key: 's4col' }, cutSize: 0.034, hide: hide, seed: 7 + st.b });
    return SPLIT;
  }
  // a timed beat that QA can hold: S.v2.fail.qa = { phase, stopAt } stops that beat at that fraction (swiftshader draws
  // about 1 frame a second, so shots go by progress); S.v2.fail.held = the fraction it waits at, null when running
  function run(ms, f, phase) {
    return new Promise(function (done) {
      var t0 = performance.now(), base = 0, tc = 0;
      function fr(now) {
        var q = S.v2.fail.qa, hold = q && q.phase === phase && q.stopAt != null ? q.stopAt : null;
        if (hold !== null && tc >= hold - 1e-6 && base <= hold) { tc = hold; S.v2.fail.held = phase + ':' + hold; base = tc; t0 = now; requestAnimationFrame(fr); return; } // held: nothing redrawn
        S.v2.fail.held = null;
        tc = Math.min(1, base + (now - t0) / ms); if (hold !== null && tc > hold && base < hold) tc = hold;
        try { f(tc); } catch (e) { console.error('v2fail', e); }
        U.dirty = true;
        if (tc >= 1) done(); else requestAnimationFrame(fr);
      }
      requestAnimationFrame(fr);
    });
  }
  function sqFn(A, sq) { var y0 = A.y0; return sq ? function (x, y) { return y > y0 ? [0, -(y - y0) * sq, 0] : null; } : null; }
  S.on('rebuild', function () { closeSplit(); });

  async function fail(A, res, m, ctx) {
    var p = plan(A, res, m, ctx), z = p.zone, r = rng(1000 * st.b + st.h * 7 + st.lo + st.ls * 13 + st.dia * 31 + (p.why || '').length * 977 + m.length);
    solid(A);
    if (MAT_ROUGH) { MAT_ROUGH.opacity = 1; MAT_ROUGH.depthWrite = true; MAT_ROUGH.needsUpdate = true; } // solid again (a replay)
    if (S.v2.look && S.v2.look.rim) S.v2.look.rim(null); // no rim until the part has broken
    U.clear(A.fx); // the load-on cues go: from here only the part that breaks is marked
    if (A.v2f) { A.g.remove(A.v2f); }
    var G = A.v2f = new R.Group(); A.g.add(G);
    var marks = new R.Group(); A.g.add(marks); G.userData.marks = marks;
    var list = crackSet(A, p, r); list.forEach(function (c) { if (c.lib) { G.add(c.mesh); c.mesh.visible = false; return; } c.w = c.w.map(function (x) { return x * p.ws; }); ribbonMesh(c, G); });
    var spallFaces = ['F', 'R', 'L', 'B'], band = null, ch = null, tSpall = null, f = Object.assign({}, S.REST, { sq: 0.004 });
    rec = { failed: true, part: p.part, cause: p.cause, sentence: p.sentence, running: true };
    S.v2.fail.t0 = performance.now(); S.v2.fail.phase = 'camera'; S.v2.fail.zone = null;
    ctx.closeZone(A, p.cam, 1); // sets the zoomed view (a redesign reframes); the event wants a nearer camera
    await near(A, p.cam, p.camD, 750);
    S.v2.fail.phase = 'event'; S.v2.fail.t0 = performance.now();
    var D = p.dur, impactDone = false, x0 = A.g.position.x;
    var rem = null;
    function spallBand(zz) { // the cover slices in the zone (the rows deform() would hide), as a height band
      var dy = A.H / A.shell.length, lo = Infinity, hi = -Infinity;
      A.shell.forEach(function (row) { var y = row[0].userData.y; if (y > zz[0] - 0.03 && y < zz[1] + 0.03) { lo = Math.min(lo, y - dy / 2); hi = Math.max(hi, y + dy / 2); } });
      return lo < hi ? [lo, hi] : [zz[0], zz[1]];
    }
    function letGo(tau, zz, faces) { // the cover lets go: flakes, a rough broken remnant stays on the core, dust
      if (ch) return;
      band = spallBand(zz);
      rem = remnants(A, G, band, r);
      ch = flakes(A, G, band, 18, r, faces || spallFaces); tSpall = tau;
      puff([x0, (z[0] + z[1]) / 2, A.h / 2], { sfx: 'fail', size: 0.45, shake: 0.03 });
      impactDone = true;
    }
    if (m === 'crush') {
      U.sfx('crack');
      var zs = [z[0] + 0.25 * (z[1] - z[0]), z[1] - 0.25 * (z[1] - z[0])]; // the cover goes in the middle of the crushed zone
      await U.anim(D, function (t) {
        S.v2.fail.tau = t;
        var e1 = seg(t, 0, 0.45), e2 = smooth(seg(t, 0.42, 1));
        // real crushing: the bars stay put (no buckle), the cover splits, then spalls; the core stays as a rough mass
        f = Object.assign({}, S.REST, { zone: zs, bulge: 0.018 * e2, spall: false, sq: 0.004 + 0.022 * e2 }); // bars bow in the gap, the part above drops
        if (t > 0.42) letGo(t, zs);
        S.deform(A, f); remnantsAt(rem, true);
        updateCracks(A, list, t, 0.55 + 0.45 * smooth(seg(t, 0, 0.6)) + 0.5 * e2, f, t > 0.42 ? band : null);
        if (ch) flakesAt(A, ch, (t - tSpall) * D / 1000);
      });
    } else if (m === 'buckle') {
      U.sfx('creak');
      var cr = null;
      await U.anim(D, function (t) {
        S.v2.fail.tau = t;
        var e = Math.pow(t, 1.6), bow = 0.02 + 0.4 * e; // grows slowly, then faster as it goes unstable
        f = Object.assign({}, S.REST, { bow: bow, sq: 0.004 + 0.006 * e });
        S.deform(A, f); smoothBow(A, bow); S.v2.fail.zone = { z: z, bow: bow }; // S4P: the bowed part, for highlights()
        updateCracks(A, list, t, 0.4 + 1.1 * e, f, null);
        if (t > 0.78 && !cr) { // the concave face crushes: a few flakes from the inner face
          cr = flakes(A, G, [z[0] + 0.3 * (z[1] - z[0]), z[1] - 0.3 * (z[1] - z[0])], 12, r, ['L', 'F'], [-0.95, -0.55]); cr.t = t; // S4P MED-1: seen on the front face too
          cr.forEach(function (fl) { fl.userData.p0.x += bow; });
          puff([x0 - A.b / 2 + bow, (z[0] + z[1]) / 2, 0], { sfx: 'fail', size: 0.35, shake: 0.02 });
        }
        if (cr) flakesAt(A, cr, (t - cr.t) * D / 1000);
      });
    } else { // links
      U.sfx('crack');
      var why = p.why, BOW = why === 'spacing' ? 0.075 + Math.min(0.03, (st.ls - res.lsMax) / 3000) : 0.07;
      var spl = openSplit(A, G); // v3 (owner ref 18): the front half slides away and the cage fails inside the real concrete
      var linkFrame = function (t) {
        S.v2.fail.tau = t;
        var bulge, open = 0, spall, sq;
        if (why === 'hook') { // corner cover cracks and goes, the hook opens, the bars buckle, the column crushes
          spall = t > 0.25; open = 1.35 * smooth(seg(t, 0.25, 0.55)); bulge = BOW * smooth(seg(t, 0.45, 0.85)); sq = 0.004 + 0.016 * smooth(seg(t, 0.75, 1));
        } else if (why === 'thin') { // the link stretches, the bars push out, the cover goes, it crushes
          bulge = BOW * (0.35 * smooth(seg(t, 0, 0.4)) + 0.65 * smooth(seg(t, 0.4, 0.85))); spall = t > 0.42; sq = 0.004 + 0.016 * smooth(seg(t, 0.75, 1));
        } else { // spacing: bars buckle between the two links, the cover spalls, it crushes
          bulge = BOW * (0.4 * smooth(seg(t, 0, 0.35)) + 0.6 * smooth(seg(t, 0.35, 0.8))); spall = t > 0.35; sq = 0.004 + 0.016 * smooth(seg(t, 0.72, 1));
        }
        f = Object.assign({}, S.REST, { zone: z, bulge: bulge, spall: false, sq: sq, open: open, thin: why === 'thin' });
        if (spall) letGo(t, z);
        S.deform(A, f); remnantsAt(rem, true);
        updateCracks(A, list, t, 0.55 + 0.6 * smooth(seg(t, 0.1, 0.8)), f, spall ? band : null);
        if (ch) flakesAt(A, ch, (t - tSpall) * D / 1000);
      };
      if (spl) { // the cracks start on the solid column, the front half slides away, then the steel fails in the open section
        var T0 = 0.2;
        await run(1100, function (t) { linkFrame(T0 * t); }, 'solid');
        S.v2.fail.phase = 'split'; rim(A, z, f);
        // a wider view from the front and a little to the right: the whole cut face, the cage and the sliding half
        var zc = (z[0] + z[1]) / 2, sd = 5.4, tx = x0 + 0.42;
        await U.fly([tx + 0.42 * sd, zc + 0.2 * sd, 0.88 * sd], [tx, zc - 0.05, 0], 600, 30);
        await run(1000, function (t) { spl.open(t); S.v2.fail.split = t; }, 'split');
        S.v2.fail.phase = 'event';
        await run(D, function (t) { linkFrame(T0 + (1 - T0) * t); spl.update(); spl.deform(sqFn(A, f.sq)); rim(A, z, f); }, 'event');
      } else await U.anim(D, linkFrame);
    }
    S.v2.fail.phase = 'after';
    if (!impactDone && m !== 'buckle') puff([x0, (z[0] + z[1]) / 2, A.h / 2], { sfx: 'fail', size: 0.45 });
    if (ch) { var tEnd = (1 - tSpall) * D / 1000; await U.anim(500, function (t) { flakesAt(A, ch, tEnd + 0.5 * t); }); }
    if (W && m !== 'buckle' && ch) { // v3: broken pieces of the cover lie at the foot of the column (image 17)
      var rb = W.rubble({ n: 14, size: [0.012, 0.04], spread: 0.3, seed: 31 + st.b }); rb.position.set(0.04, S.FT, A.h / 2 + 0.2); G.add(rb);
    }
    if (m === 'buckle') updateCracks(A, list, 1, 1.5, f, null); // review H3: the event ends on the full height view, the bow reads as a curve
    // see the bars, then mark only the part that broke (slender: the cracked face stays solid so the cracks read)
    if (m !== 'buckle' && m !== 'crush' && !SPLIT) ctx.toEye(); // review H1: crushing stays on the solid concrete; the split section shows the cage already
    if (m === 'crush') { glow(A, marks, V(0, (z[0] + z[1]) / 2, A.h / 2), 80); } // no box (STEER c), no bar tint: the bars do not buckle
    else if (m === 'buckle') {
      var zc = (z[0] + z[1]) / 2; // no drawn edge lines: the cracks on the convex face and the label say it
      glow(A, marks, V(-A.b / 2 + f.bow, zc, A.h / 2), 70);
    } else {
      var steelM = S.v2.look && S.v2.look.materials && S.v2.look.materials.steel;
      if (A.openMesh && steelM) A.openMesh.material = steelM; // the opened hook stays plain steel (no orange link)
      rim(A, z, f); zoneGlow(A, marks, z, f);
      if (p.why === 'hook' && A.openMesh) // a small soft glow at the corner where the hook let go
        zoneGlow(A, marks, z, f, [A.b / 2 - A.s.cover / 1000, A.openMesh.position.y, A.h / 2 - A.s.cover / 1000]);
    }
    // See inside: the cover is glass and the core hidden; the surface cracks stay dark, the core plane goes
    G.userData.cracks = list; G.userData.rem = rem; restyle(A);
    var zc2 = (z[0] + z[1]) / 2;
    // beside the column, never on it: the pill is centred on its anchor, so the anchor sits half a pill to the right
    // the label points at the spot; cues.js lays it out beside the column (never on it), clear of the panels and the
    // section inset
    CUES.avoid(['#dl', '#ulg', '#v2ui .v2sec', '#why']);
    var at = p.why === 'hook' && A.openMesh ? [x0 + A.b / 2 - A.s.cover / 1000, A.openMesh.position.y, A.h / 2 - A.s.cover / 1000] // the hook corner
      : [x0 + A.b / 2 + (m === 'buckle' ? f.bow : 0), zc2, A.h / 2];
    U.label('bwF', at, p.label, 'bad', 5);
    ctx.callout(p.title, p.sentence, p.eq, p.tag);
    ctx.say(p.say);
    replayButton();
    rec.running = false;
    U.dirty = true;
  }

  function restyle(A) { // cracks follow the See inside switch
    var list = A && A.v2f && A.v2f.userData.cracks; if (!list) return;
    list.forEach(function (c) { if (!c.lib) c.mesh.material = crackMat(); if (ui.eye) c.mesh.visible = false; else if (c.lib) c.mesh.visible = c.vis !== false; else if (c.mesh.geometry) c.mesh.visible = true; }); // review H2: cracks only on visible concrete, never floating in See inside
    if (MAT_ROUGH) { MAT_ROUGH.opacity = ui.eye ? 0.95 : 1; MAT_ROUGH.depthWrite = !ui.eye; MAT_ROUGH.needsUpdate = true; } // the bars read through it
    U.dirty = true;
  }
  var eyeWas = null; // watch the See inside switch (no event for it on the v2 bus)
  (function watch() { requestAnimationFrame(watch); if (ui.eye !== eyeWas) { eyeWas = ui.eye; if (ui.eye && SPLIT && !ui.busy) closeSplit(); if (!ui.busy) restyle(S.col()); } })();
  function replayButton() {
    var why = document.getElementById('why'); if (!why) return;
    var old = document.getElementById('bReplay'); if (old) old.remove();
    var bs = why.querySelector('.bs');
    if (!bs) { bs = document.createElement('div'); bs.className = 'bs'; why.appendChild(bs); }
    var b = document.createElement('button'); b.className = 'btn'; b.id = 'bReplay'; b.type = 'button';
    b.textContent = 'Replay the failure';
    b.onclick = function () { S.v2.fail.replay(); };
    bs.appendChild(b);
  }

  function last() { return rec ? { failed: rec.failed, part: rec.part, cause: rec.cause, sentence: rec.sentence } : { failed: false, part: null, cause: null, sentence: '' }; }
  async function replay() { // the same design, intact again, then the same event (the trainee's inputs are unchanged)
    if (!rec) return last();
    for (var i = 0; i < 400 && ui.busy; i++) await U.wait(50);
    await S.test();               // draw() rebuilds the intact column, then the load comes on and the event plays
    return last();
  }

  S.X.fail = fail;
  S.v2.fail = { ready: true, last: last, replay: replay, phase: null, t0: 0, tau: 0 };
})();

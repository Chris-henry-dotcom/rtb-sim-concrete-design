/* BDCBD501 v4 shared visual library, part 2: the FORCE LANGUAGE (L.force). One calm way to show forces, used everywhere.
   Nothing here is on screen at rest: every piece fades in while the load acts and goes when it stops.

   Squeeze and pull inside the material: a muted two tone field, cool slate where squeezed, warm ochre where pulled
     L.force.field(mesh, fn)            fn(x, y, z) -> -1 (fully squeezed) to +1 (fully pulled), in the mesh's rest coordinates;
                                        written once per vertex (attribute aS). Call again only when the pattern changes.
     L.force.show(material or [..], a)  a from 0 (rest) to 1: how strongly the field shows. Animate this, not the pattern.
   The same call on a bar's material shows the strain in the steel itself (the bar warms where it is stretched).

   Load arrows: the calm arrow, only during the action (one style for every scene; L.bldg.arrow is the same arrow)
     var a = L.force.arrow({ r })       Group; a.set(tail, dir, length) (Vector3, unit Vector3, m); a.fade(0 to 1)
                                        thin shaft, modest head, a warm light core with a fine dark edge (reads on light soil, on
                                        concrete and in the dark); length by value. However close the camera comes, the shaft never
                                        draws thicker than about 2.4 px in a 725 px high view (it thins, the length stays); however
                                        far, never thinner than about 1.25 px (it grows, its head with it, up to 2.6 times).
   Cracks: grow from the pulled face, wander, branch and taper (W.crack)
     var c = L.force.crack({ plane, from, angle, length, width, branches, wander, seed }); c.grow(0 to 1)
     plane = { o, u, v, n }: a point on the face, two unit vectors in it, the outward normal
   Bending shape of a simply supported member, for exaggerated deflection (pair it with stage.note('Shown larger'))
     L.force.sag(x, halfSpan)           0 at the supports to 1 at mid span */
(function (root) {
  'use strict';
  var P = (root.V4Lib = root.V4Lib || { parts: [] }).parts;
  P.push(function (L, W) {
    var R = W.THREE, F = (L.force = {});
    F.field = function (mesh, fn) {
      var g = mesh.geometry, p = g.attributes.rest || g.attributes.position, a = g.attributes.aS;
      if (!a) { a = new R.BufferAttribute(new Float32Array(p.count), 1); g.setAttribute('aS', a); }
      for (var i = 0; i < p.count; i++) a.setX(i, fn ? Math.max(-1, Math.min(1, fn(p.getX(i), p.getY(i), p.getZ(i)))) : 0);
      a.needsUpdate = true; return mesh;
    };
    F.show = function (mats, a) { [].concat(mats).forEach(function (m) { if (m && m.userData.u && m.userData.u.uField) m.userData.u.uField.value = a < 0 ? 0 : a > 1 ? 1 : a; }); L.dirty(); };
    /* the calm arrow (small visual points, lead review 28 Nov 16:07Z): replaces the dark arrow and L.bldg.arrow's heavy outline */
    var RMAX = 2.4 / 725 * 2; /* the largest core radius on screen, as a share of the view height per unit of distance x tan(fov/2) */
    var RMIN = 1.25 / 725 * 2; /* and the smallest: a far arrow never thins to a hairline with a lost head (it grows up to 2.6 times) */
    F.arrow = function (c) {
      c = c || {}; var r = c.r || 0.011, g = new R.Group(), X = new R.Vector3(1, 0, 0), W0 = new R.Vector3();
      var core = new R.MeshBasicMaterial({ color: c.color == null ? 0xf2efe8 : c.color, transparent: true, toneMapped: false, depthWrite: false });
      var edge = new R.MeshBasicMaterial({ color: 0x14171b, transparent: true, side: R.BackSide, toneMapped: false, depthWrite: false });
      var hl = r * 8, hr = r * 2.8, e = r * 0.7;
      var sC = new R.Mesh(new R.CylinderGeometry(r, r, 1, 10).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), core), sE = new R.Mesh(new R.CylinderGeometry(r + e, r + e, 1, 10).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), edge);
      var hC = new R.Mesh(new R.ConeGeometry(hr, hl, 16).rotateZ(-Math.PI / 2), core), hE = new R.Mesh(new R.ConeGeometry(hr + e, hl + e * 2, 16).rotateZ(-Math.PI / 2), edge);
      var len = 0, k = 1, frame = -1;
      function lay() { var h = hl * k, s = Math.max(0.001, len - h); sC.scale.x = sE.scale.x = s; hC.scale.x = hE.scale.x = k; hC.position.x = s + h / 2; hE.position.x = s + h / 2 - e * k * 0.5; g.scale.set(1, k, k); }
      /* just before it draws: thin it so it keeps a calm width on screen however close the camera is */
      function fit(ren, sc, cam) {
        var f = ren.info.render.frame; if (f === frame || !cam || !cam.isPerspectiveCamera) return; frame = f;
        g.getWorldPosition(W0); var d = Math.max(0.05, W0.distanceTo(cam.position) - len * 0.25), rm = RMAX * d * Math.tan(cam.fov * Math.PI / 360);
        var nk = Math.min(1, rm / r), kmin = Math.min(2.6, RMIN * d * Math.tan(cam.fov * Math.PI / 360) / r, len > 0 ? len * 0.4 / hl : 1); if (nk < kmin) nk = kmin;
        if (Math.abs(nk - k) > 0.004) { k = nk; lay(); g.updateMatrixWorld(true); }
      }
      [sC, sE, hC, hE].forEach(function (m) { m.renderOrder = m.material === edge ? 6 : 7; m.castShadow = false; m.onBeforeRender = fit; g.add(m); }); /* the core draws over its edge */
      g.visible = false;
      g.set = function (tail, dir, l) {
        g.visible = l > 0.03 && core.opacity > 0.01; if (!g.visible) return g;
        g.position.copy(tail); g.quaternion.setFromUnitVectors(X, dir); len = l; lay(); return g;
      };
      g.fade = function (a) { a = a < 0 ? 0 : a > 1 ? 1 : a; core.opacity = edge.opacity = a; if (a <= 0.01) g.visible = false; return g; };
      return g;
    };
    /* ---------- the crack (29 Nov, owner: "too cleanly cut, not like real life"). Built here, not by W.crack:
       a path of short, uneven steps (it wanders round the stones), a gap whose width changes at every step and differs on
       its two sides, a dark depth inside with the grey of the broken paste on its walls, a thin chipped lip that is light on
       one side and in shade on the other, fine hairlines beside the wide part. It is drawn as a light modulation of the
       surface under it (2 x colour), so it takes that surface's own light, shadow and colour: no flat black paint.
       c: { plane, from, angle, length, width, branches, wander, seed } as before; and
          kind: 'concrete' (default) | 'soil' | 'brick'
          path: [[u, v], ...] (optional): follow these points instead of a random walk (a stepped crack in brickwork)
       Returns a Mesh; m.grow(0 to 1) shows the first part (by time along the crack and its branches). */
    var CRK = {};
    var CRK_V = 'attribute vec3 aC; varying vec3 vC; void main(){ vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    var CRK_F = [
      'uniform vec3 uCore; uniform vec3 uWall; uniform float uLip; uniform float uSeed; uniform float uOp; varying vec3 vC;',
      'float h1(float x){ return fract(sin(x * 127.1 + uSeed) * 43758.5453); }',
      'float n1(float x){ float i = floor(x); float f = fract(x); f = f * f * (3.0-2.0 * f); return mix(h1(i), h1(i + 1.0), f); }',
      'void main(){',
      ' float x = vC.x; float s = vC.y; float w = vC.z;',
      ' float px = max(fwidth(x), 1e-6);',
      /* the line steps round the stones: two scales of zig, a little larger where the crack is wide */
      ' float zig = (n1(s * 95.0)-0.5) * 1.3 + (n1(s * 310.0 + 7.0)-0.5) * 0.55;',
      ' float c = x-zig * (w * 0.9 + 0.0004);',
      /* each side has its own ragged edge */
      ' float side = c < 0.0 ? 0.0 : 1.0;',
      ' float hw = w * (0.35 + 0.75 * n1(s * 150.0 + 3.0 + side * 41.0) + 0.35 * n1(s * 520.0 + side * 13.0));',
      ' float d = abs(c)-hw;',
      ' float cov = clamp(0.5-d / px, 0.0, 1.0);',
      ' float thin = clamp(2.0 * hw / px, 0.5, 1.0);',
      ' float depth = clamp(1.0-abs(c) / max(hw, 1e-6), 0.0, 1.0);',
      ' float grit = n1(s * 900.0 + c * 3000.0);',
      ' vec3 inside = mix(uWall * (0.75 + 0.5 * grit), uCore, smoothstep(0.05, 0.75, depth) * smoothstep(0.0, 1.2, hw / px + 0.2));',
      /* the lip: a narrow band beside the gap, in shade on one side, catching light (broken paste) on the other; chips */
      ' float lipW = hw * 0.9 + 0.0006 + px * 0.6;',
      ' float near = step(0.0, d) * (1.0-smoothstep(0.0, lipW, d));',
      ' float chip = step(0.78, n1(s * 60.0 + side * 23.0)) * step(0.0, d) * (1.0-smoothstep(0.0, lipW * 2.6, d));',
      ' vec3 col = vec3(0.5);',
      ' col -= near * (side > 0.5 ? 0.16 : 0.07) * uLip;',
      ' col += chip * (side > 0.5 ? 0.02 : 0.11) * uLip;',
      ' col -= 0.035 * uLip * step(0.0, d) * (1.0-smoothstep(0.0, lipW * 3.5, d));',
      ' col = mix(col, mix(vec3(0.5), inside, thin), cov);',
      ' gl_FragColor = vec4(mix(vec3(0.5), col, uOp), 1.0);',
      '}'].join('\n');
    var CRK_KIND = {
      concrete: { core: [0.035, 0.034, 0.033], wall: [0.33, 0.32, 0.3], lip: 1.0 },
      soil: { core: [0.07, 0.055, 0.045], wall: [0.3, 0.25, 0.2], lip: 0.9 },
      brick: { core: [0.05, 0.045, 0.04], wall: [0.36, 0.33, 0.3], lip: 0.8 }
    };
    function crackMat(kind, seed) {
      var k = CRK_KIND[kind] ? kind : 'concrete', key = k + ':' + (seed % 7); if (CRK[key]) return CRK[key];
      var K = CRK_KIND[k], m = new R.ShaderMaterial({
        uniforms: { uCore: { value: new R.Vector3().fromArray(K.core) }, uWall: { value: new R.Vector3().fromArray(K.wall) }, uLip: { value: K.lip }, uSeed: { value: (seed % 7) * 1.37 }, uOp: { value: 1 } },
        vertexShader: CRK_V, fragmentShader: CRK_F, transparent: true, depthWrite: false, side: R.DoubleSide,
        blending: R.CustomBlending, blendEquation: R.AddEquation, blendSrc: R.DstColorFactor, blendDst: R.SrcColorFactor,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      m.extensions = { derivatives: true }; m.toneMapped = false; m.userData.crack = true;
      return (CRK[key] = m);
    }
    F.crack = function (c) {
      var P = c.plane, n = P.n || new R.Vector3().crossVectors(P.u, P.v).normalize(), rnd = W.rng((c.seed || 5) * 7 + 3), lift = c.lift == null ? 0.0012 : c.lift;
      var wan = c.wander == null ? 0.9 : c.wander, runs = [];
      /* a run: points { u, v, w (half gap), t (when it shows), s (length so far) } */
      function walk(u, v, ang, len, w, t0, depth) {
        var ds = Math.max(0.004, Math.min(0.014, len / 50)), steps = Math.max(6, Math.round(len / ds)), st = len / steps, a = ang, pts = [], s = 0;
        var w0 = w * (depth ? 0.85 : 0.5);
        pts.push({ u: u, v: v, w: w0 * 0.6, t: t0, s: 0 });
        for (var i = 0; i < steps; i++) {
          a += (rnd() - 0.5) * wan * 0.7; a += (ang - a) * 0.18;
          if (rnd() < 0.08) a += (rnd() - 0.5) * 1.1; /* a stone in the way: a sharp turn for one step */
          var f = (i + 1) / steps, l = st * (0.6 + rnd() * 0.8); u += Math.cos(a) * l; v += Math.sin(a) * l; s += l;
          var ww = w * Math.pow(1 - f, 0.7) * (0.6 + rnd() * 0.7) * (f < 0.1 && !depth ? 0.55 + f * 4.5 : 1);
          pts.push({ u: u, v: v, w: Math.max(ww, w * 0.04), t: t0 + (1 - t0) * f * (depth ? 0.85 : 1), s: s });
          if (depth < 1 && rnd() < (c.branches == null ? 0.35 : c.branches) * 0.16 * l / 0.035 && f > 0.12 && f < 0.8) /* about one branch on a crack with branches 1 */
            walk(u, v, a + (rnd() < 0.5 ? 1 : -1) * (0.45 + rnd() * 0.7), len * (1 - f) * (0.25 + rnd() * 0.4), ww * 0.65, t0 + (1 - t0) * f, depth + 1);
        }
        pts[pts.length - 1].w = 0; runs.push(pts);
      }
      if (c.path) { /* a given path: short wobbly steps along it, the width tapering to both ends */
        var pts = [], s = 0, tot = 0, k, w = c.width || 0.004;
        for (k = 1; k < c.path.length; k++) tot += Math.hypot(c.path[k][0] - c.path[k - 1][0], c.path[k][1] - c.path[k - 1][1]);
        pts.push({ u: c.path[0][0], v: c.path[0][1], w: w * 0.3, t: 0, s: 0 });
        for (k = 1; k < c.path.length; k++) {
          var A = c.path[k - 1], Bp = c.path[k], L0 = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), m = Math.max(1, Math.round(L0 / 0.01));
          for (var j = 1; j <= m; j++) { var q = j / m, jit = (rnd() - 0.5) * 0.0025 * (j < m ? 1 : 0), du = (Bp[0] - A[0]) / L0, dv = (Bp[1] - A[1]) / L0;
            s += L0 / m; var f2 = Math.min(1, s / tot); pts.push({ u: A[0] + (Bp[0] - A[0]) * q - dv * jit, v: A[1] + (Bp[1] - A[1]) * q + du * jit, w: w * Math.min(1, f2 * 6) * Math.pow(1 - f2, 0.6) * (0.65 + rnd() * 0.6), t: f2, s: s }); }
        }
        runs.push(pts);
      } else walk(c.from[0], c.from[1], c.angle || 0, c.length || 0.5, (c.width || 0.004) / 2, 0, 0);
      /* strips: two vertices per point, wide enough for the zig, the ragged edge and the lip */
      var pos = [], at = [], quads = [];
      runs.forEach(function (pts) {
        var b0 = pos.length / 3;
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tu = b.u - a.u, tv = b.v - a.v, l = Math.hypot(tu, tv) || 1, nu = -tv / l, nv = tu / l;
          var wm = Math.max(p.w, i ? pts[i - 1].w : 0, i < pts.length - 1 ? pts[i + 1].w : 0), hwid = wm * 3.2 + 0.004;
          [-1, 1].forEach(function (sd) { var q = P.o.clone().addScaledVector(P.u, p.u + nu * hwid * sd).addScaledVector(P.v, p.v + nv * hwid * sd).addScaledVector(n, lift); pos.push(q.x, q.y, q.z); at.push(hwid * sd, p.s + (c.seed || 0) * 3.1, p.w); });
          if (i) quads.push({ t: p.t, k: b0 + 2 * (i - 1) });
        }
      });
      quads.sort(function (x, y) { return x.t - y.t; });
      var idx = []; quads.forEach(function (q) { var k = q.k; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); });
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new R.Float32BufferAttribute(at, 3)); g.setIndex(idx);
      var mat = crackMat(c.kind, c.seed || 5), msh = new R.Mesh(g, mat); msh.renderOrder = 3; msh.frustumCulled = true; msh.userData.v4crack = true; msh.userData.quads = quads.length;
      msh.userData.grow = function (t) { var k = 0; while (k < quads.length && quads[k].t <= t) k++; g.setDrawRange(0, k * 6); L.dirty(); };
      /* the sound plays when a crack truly appears: not when a scene hides and shows it again in the same frame */
      var hidAt = -1e9;
      msh.grow = function (t) { var was = msh.visible, now = performance.now(); msh.visible = t > 0; if (t > 0) msh.userData.grow(t);
        if (was && !msh.visible) hidAt = now;
        if (!was && msh.visible && now - hidAt > 300 && F.onCrack) F.onCrack(msh, c); return msh; };
      /* a crack on a face turned away from the camera draws nothing: it matters only where the member is see through (x ray) */
      var WN = new R.Vector3(), WP = new R.Vector3(), N0 = n.clone(), O0 = P.o.clone();
      msh.onBeforeRender = function (ren, sc, cam) { WN.copy(N0).transformDirection(msh.matrixWorld); WP.copy(O0).applyMatrix4(msh.matrixWorld);
        var f = WN.dot(cam.position.clone().sub(WP)) > 0 ? 1 : 0; if (root.__crkStat) root.__crkStat.push(f); if (mat.uniforms.uOp.value !== f) { mat.uniforms.uOp.value = f; mat.uniformsNeedUpdate = true; } };
      msh.visible = false; return msh;
    };
    /* ---------- broken ends (29 Nov): a member that parts does not leave a sawn face. L.force.fracture(geometry, c) roughens
       the end of a cast block where it broke: the end face takes a rough relief (stones pulled out, ridges, up to about
       c.amp, default 18 mm) and the side faces follow it at their edge, so the break line is ragged. Call it on both halves
       with the same seed: they fit into each other. c: { axis 0 | 1 | 2, at (the end's coordinate), amp, band, seed }.
       L.force.fractureFace(c): the broken face itself as its own fine mesh on the same relief (c also: u0, u1, v0, v1 in
       the two other axes, n: +1 or -1 which way it faces, off: m off the end, cells); give it L.mat.cutface. */
    function fh(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); }
    function fv(x, y, s) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      return (fh(ix, iy, s) * (1 - fx) + fh(ix + 1, iy, s) * fx) * (1 - fy) + (fh(ix, iy + 1, s) * (1 - fx) + fh(ix + 1, iy + 1, s) * fx) * fy; }
    F.relief = function (u, v, c) { var s = c.seed || 3, a = c.amp == null ? 0.018 : c.amp;
      var r = (fv(u * 6, v * 6, s) - 0.5) * 1.3 + (fv(u * 17, v * 17, s + 1) - 0.5) * 0.55 + (fv(u * 45, v * 45, s + 2) - 0.5) * 0.3;
      var pop = fv(u * 30, v * 30, s + 3); if (pop > 0.72) r += (pop - 0.72) * 2.2; /* a stone pulled out of the other side */
      return r * a; };
    F.fracture = function (g, c) {
      var ax = c.axis || 0, ua = (ax + 1) % 3, va = (ax + 2) % 3, at = c.at, band = c.band || 0.045, p = g.attributes.position, P = [0, 0, 0];
      for (var i = 0; i < p.count; i++) { P[0] = p.getX(i); P[1] = p.getY(i); P[2] = p.getZ(i); var d = Math.abs(P[ax] - at); if (d >= band) continue;
        var w = 1 - d / band; w = w * w * (3 - 2 * w); P[ax] += F.relief(P[ua], P[va], c) * w; p.setXYZ(i, P[0], P[1], P[2]); }
      p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    };
    F.fractureFace = function (c) {
      var ax = c.axis || 0, ua = (ax + 1) % 3, va = (ax + 2) % 3, nu = c.cells || 48, nv = Math.max(8, Math.round(nu * (c.v1 - c.v0) / (c.u1 - c.u0))), pos = [], idx = [], P = [0, 0, 0];
      for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) { P[ua] = c.u0 + (c.u1 - c.u0) * i / nu; P[va] = c.v0 + (c.v1 - c.v0) * j / nv; P[ax] = c.at + F.relief(P[ua], P[va], c) + (c.off || 0) * (c.n || 1); pos.push(P[0], P[1], P[2]); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var q = j * (nu + 1) + i, r = q + 1, t = q + nu + 1, w = t + 1; if ((c.n || 1) > 0) idx.push(q, r, w, q, w, t); else idx.push(q, w, r, q, t, w); }
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      /* the normal must face out of the member: flip the winding once if it came out the other way */
      var nn = g.attributes.normal, s0 = 0; for (var k = 0; k < nn.count; k++) s0 += [nn.getX(k), nn.getY(k), nn.getZ(k)][ax];
      if (s0 * (c.n || 1) < 0) { for (k = 0; k < idx.length; k += 3) { var tmp = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tmp; } g.setIndex(idx); g.computeVertexNormals(); }
      return g;
    };
    /* ---------- sound (29 Nov, owner: "add sound effects for these crashes ... not overdo it"). Made here with the Web Audio
       API from filtered noise, so there are no sound files to load or license. L.sfx.play(kind, size 0 to 1):
         'crack' concrete: a sharp snap, then a short fading crackle (bigger cracks: a deeper snap and a longer crackle)
         'brick' a dry tick and a short crackle;  'soil' a low crunching rumble;  'thud' a heavy drop;  'snap' steel parting
       It plays only while the course runs (not paused, sound on, after the learner's first tap), quietly under the voice,
       at most a few at once. A crack that appears plays 'crack' by itself (F.onCrack), once until it is hidden again. */
    var SX = L.sfx = { on: true, paused: false, ac: null, last: 0, hold: 0, vol: 0.32 };
    function actx() {
      if (SX.ac) return SX.ac; var A = root.AudioContext || root.webkitAudioContext; if (!A) return null;
      try { SX.ac = new A(); SX.out = SX.ac.createDynamicsCompressor(); SX.out.threshold.value = -18; SX.out.ratio.value = 4; SX.gain = SX.ac.createGain(); SX.gain.gain.value = SX.vol; SX.out.connect(SX.gain); SX.gain.connect(SX.ac.destination); } catch (e) { SX.ac = null; }
      return SX.ac;
    }
    var NB = null;
    function noise(ac) { if (NB) return NB; var n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), br = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; br = (br + 0.02 * w) / 1.02; d[i] = w * 0.6 + br * 3.2; } return (NB = b); }
    function burst(ac, t, dur, f, q, g, type, lp) {
      var s = ac.createBufferSource(); s.buffer = noise(ac); s.playbackRate.value = 0.8 + Math.random() * 0.4;
      var fl = ac.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 1;
      var e = ac.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + Math.min(0.004, dur * 0.2)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); if (lp) { var l2 = ac.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = lp; fl.connect(l2); l2.connect(e); } else fl.connect(e);
      e.connect(SX.out); s.start(t, Math.random() * 1.5, dur + 0.05);
    }
    function tone(ac, t, f0, f1, dur, g) { var o = ac.createOscillator(), e = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(e); e.connect(SX.out); o.start(t); o.stop(t + dur + 0.05); }
    var KINDS = {
      crack: function (ac, t, k) { var gk = 0.35 + 0.65 * k; burst(ac, t, 0.035 + 0.04 * k, 2600 - 900 * k, 0.8, 0.9 * gk, 'bandpass'); burst(ac, t, 0.012, 5200, 0.7, 0.5 * gk, 'highpass');
        if (k > 0.45) tone(ac, t, 140, 55, 0.18 + 0.2 * k, 0.35 * k);
        var n = Math.round(4 + 14 * k), tt = t + 0.03; for (var i = 0; i < n; i++) { tt += 0.012 + Math.random() * (0.05 + 0.07 * k) * (1 + i / n); burst(ac, tt, 0.006 + Math.random() * 0.012, 1500 + Math.random() * 3500, 1.2, 0.5 * (1 - i / n) * (0.4 + Math.random() * 0.6), 'bandpass'); } },
      brick: function (ac, t, k) { burst(ac, t, 0.025, 3200, 1.2, 0.7, 'bandpass'); var tt = t; for (var i = 0; i < 6 + 6 * k; i++) { tt += 0.02 + Math.random() * 0.09; burst(ac, tt, 0.008, 2200 + Math.random() * 2500, 1.5, 0.35 * Math.random(), 'bandpass'); } },
      soil: function (ac, t, k) { burst(ac, t, 1.4 + 1.2 * k, 140, 0.7, 0.9 * (0.5 + k), 'lowpass'); burst(ac, t + 0.1, 1.0 + k, 420, 0.6, 0.35, 'bandpass', 900);
        var tt = t; for (var i = 0; i < 18 + 20 * k; i++) { tt += 0.02 + Math.random() * 0.07; burst(ac, tt, 0.01 + Math.random() * 0.02, 600 + Math.random() * 1200, 1.0, 0.22 * Math.random(), 'bandpass'); } },
      thud: function (ac, t, k) { tone(ac, t, 95, 38, 0.35 + 0.3 * k, 0.9 * (0.5 + 0.5 * k)); burst(ac, t, 0.25 + 0.2 * k, 260, 0.8, 0.6, 'lowpass'); burst(ac, t + 0.01, 0.05, 1800, 0.9, 0.4, 'bandpass'); },
      break: function (ac, t, k) { KINDS.crack(ac, t, 1); KINDS.thud(ac, t + 0.06, k); },
      snap: function (ac, t, k) { burst(ac, t, 0.02, 4200, 2.0, 0.8, 'bandpass'); [1240, 2950, 4630].forEach(function (f, i) { tone(ac, t, f, f * 0.97, 0.12 + 0.2 / (i + 1), 0.12 / (i + 1)); }); }
    };
    SX.play = function (kind, k) {
      if (!SX.on || SX.paused || typeof document === 'undefined' || document.hidden || !SX.armed) return;
      var now = performance.now(), cd = { soil: 2200, crack: 90, brick: 400 }[kind] || 90; SX.lk = SX.lk || {}; if (now < SX.hold || now - SX.last < 90 || now - (SX.lk[kind] || -1e9) < cd) return; SX.last = SX.lk[kind] = now;
      var ac = actx(); if (!ac || !KINDS[kind]) return; if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
      try { KINDS[kind](ac, ac.currentTime + 0.01, Math.max(0, Math.min(1, k == null ? 0.5 : k))); } catch (e) {}
    };
    /* L.sfx.edge(key, on, kind, size): play when 'on' turns true (a member breaks, a block parts), not while it stays true,
       and not when a scene only re-applies the same moment (it must have been off for a moment first) */
    var EDGE = {};
    SX.edge = function (key, on, kind, k) { var e = EDGE[key] || (EDGE[key] = { on: false, off: -1e9 }), now = performance.now();
      if (on && !e.on && now - e.off > 300) SX.play(kind, k); if (!on && e.on) e.off = now; if (!on && !e.on) e.off = Math.min(e.off, now); e.on = !!on; };
    /* a step that has just been entered or reset is quiet for a moment (its calm() hides and shows things) */
    SX.quiet = function (ms) { SX.hold = performance.now() + (ms || 400); };
    SX.bind = function (ctx) {
      if (ctx.on) { ctx.on('pause', function (p) { SX.paused = !!p; if (SX.ac && p) { try { SX.ac.suspend(); } catch (e) {} } else if (SX.ac) { try { SX.ac.resume(); } catch (e) {} } });
        ctx.on('sound', function (s) { SX.on = !!s; }); }
      SX.quiet(800);
    };
    /* the browser lets sound start only after a tap: arm on the first one */
    if (typeof addEventListener !== 'undefined') addEventListener('pointerdown', function () { SX.armed = true; var ac = actx(); if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} } }, true);
    if (typeof addEventListener !== 'undefined') addEventListener('keydown', function () { SX.armed = true; }, true);
    F.onCrack = function (m, c) { if ((c.kind || 'concrete') === 'concrete' && (c.width || 0.004) < 0.002) return; /* hairlines are silent */ var w = c.width || 0.004, k = Math.max(0, Math.min(1, (w - 0.002) / 0.012)) * 0.7 + Math.min(0.3, (c.length || 0.3) / 3);
      SX.play(c.kind === 'brick' ? 'brick' : c.kind === 'soil' ? 'soil' : 'crack', c.kind === 'soil' ? k * 0.5 : k); };
    F.sag = function (x, half) { var u = x / half; return Math.abs(u) >= 1 ? 0 : (1 - u * u) * (1 - u * u * 0.2); };
  });
})(typeof window !== 'undefined' ? window : globalThis);

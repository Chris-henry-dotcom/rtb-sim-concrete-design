/* BDCBD501 S5 soil and footing lab v3: the soil that settles and fails (owner 23 Nov, OPEN WORK 4).
   Loaded after v2scene.js (it hooks the same draw event, after the excavation is built) and before v2fail.js.
   The soil section at the cut plane z = B/2 is a real subdivided mesh here (the engine's soil blocks keep their other
   faces, their front faces are hidden), and the excavation walls, the pit floor, the backfill and the ground beside the
   pit on the failing side take part too. Every one of them is moved by ONE smooth displacement field D(x, y, z):
     settle  a dish shaped sag of the soil under and round the pad (the pad base drags the soil down, the sag dies out
             with depth and to the sides); the compressed soil under the pad darkens a little. No heave.
     shear   general shear (Prandtl / Meyerhof like, one sided towards +x, drawn exaggerated): the wedge under the pad
             moves down with it, the soil beside it flows along a curved slip surface (a log spiral like curve from the
             far pad edge, under the near edge and up to the ground beyond the pit) and comes up and out; across the
             slip surface the soil shears in a narrow band (the layers are offset there and the band darkens), the
             ground beside the pit bulges up and cracks (irregular, branching, opening cracks with clods).
   The section and the walls are textured from their REST position (attribute aRef), so the soil layers (topsoil, clay,
   gravelly layer) bend with the soil instead of staying level. D is computed once per event (prepare), the event only
   scales it (pose(e)); nothing runs per frame at rest. Any draw (a change, Replay, reset) puts the soil back at rest.
   API: S5.v2.soil = { prepare(mode, o), pose(e), reset(), state() }. */
(function () {
  'use strict';
  var S5 = window.__S5, W = window.V3W; if (!S5 || !W) { if (S5) S5.v2 = S5.v2 || {}; return; }
  var U = S5.U, R = S5.R, st = S5.st, FB = S5.FB, SIM = S5.S, G = S5.G;
  var XS = 3, YT = 3.6, CELL = 0.03; // the engine's section reaches x = +-3 and the front trench floor y = -3.6
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- the soil section material: W.mat.strata on its own uniforms, textured from the rest position (aRef) and
  // shaded per vertex (the shear band and the compressed bulb darken). Pushed back a little so the concrete of the pad
  // and the blinding, which stand in the same plane, always win.
  var SEC = (function () {
    var m = W.mat.strata({ key: 'footsec' }), ob = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) {
      ob.call(this, sh, r);
      sh.vertexShader = 'attribute vec3 aRef;\n' + sh.vertexShader.replace('vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vWP = (modelMatrix * vec4(aRef, 1.0)).xyz;');
      // legible layers: a little more contrast between topsoil, clay and the gravelly layer, and a few thin dark silty
      // seams at fixed depths (as in a real cut, and in soil test photos): they show every sag and offset of the soil
      sh.fragmentShader = sh.fragmentShader.replace('wC = c; wH = dot(c, vec3(0.7));', [
        'float sw = wob * 0.05, sm = 0.0;',
        'sm += 1.0 - smoothstep(0.004, 0.02, abs(d - 0.66 - sw));',
        'sm += 0.8 * (1.0 - smoothstep(0.003, 0.014, abs(d - 1.08 - sw)));',
        'sm += 1.0 - smoothstep(0.005, 0.024, abs(d - 1.68 - sw));',
        'sm += 0.7 * (1.0 - smoothstep(0.003, 0.015, abs(d - 2.2 - sw)));',
        'sm += 1.0 - smoothstep(0.006, 0.028, abs(d - 2.62 - sw));',
        'sm += 0.8 * (1.0 - smoothstep(0.004, 0.02, abs(d - 3.12 - sw)));',
        'c *= mix(vec3(1.0), vec3(1.1, 1.04, 0.95), k1 * (1.0 - k2));',
        'c *= mix(vec3(1.0), vec3(1.16, 1.15, 1.12), k2);',
        'c *= 1.0 - 0.38 * clamp(sm, 0.0, 1.0);',
        'wC = c; wH = dot(c, vec3(0.7));'].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'v3w-strata-ref2'; };
    m.vertexColors = true; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 2;
    return m;
  })();
  var HIDE = new R.MeshBasicMaterial({ visible: false });
  var root = new R.Group(); root.name = 'v3soil'; root.userData.v2 = true; U.G.add(root);
  var marks = new R.Group(); marks.name = 'v3soilMarks'; marks.userData.v2 = true; root.add(marks);

  // ---- deformables: { mesh, ref (rest positions), D (displacement at full amplitude), dark (per vertex), flat }
  var defs = [], secKey = '', secMeshes = [], ground = null, live = { mode: null, e: 0 };
  function addAttrs(g) {
    var p = g.attributes.position, n = p.count;
    if (!g.attributes.aRef || g.attributes.aRef.count !== n) g.setAttribute('aRef', new R.BufferAttribute(new Float32Array(p.array), 3));
    if (!g.attributes.color || g.attributes.color.count !== n) { var c = new Float32Array(n * 3); c.fill(1); g.setAttribute('color', new R.BufferAttribute(c, 3)); }
  }
  function track(mesh, flat) {
    var g = mesh.geometry; addAttrs(g);
    defs.push({ mesh: mesh, ref: new Float32Array(g.attributes.position.array), D: null, dark: null, flat: !!flat });
  }
  // a structured grid between two x boundaries that follow y: rows y0 (top) .. y1 (bottom)
  function grid(xl, xr, y0, y1, z, cell) {
    var ny = Math.max(2, Math.ceil((y0 - y1) / cell)), nx = 2, j, i;
    for (j = 0; j <= ny; j++) { var yy = y0 + (y1 - y0) * j / ny; nx = Math.max(nx, Math.ceil((xr(yy) - xl(yy)) / cell)); }
    var pos = new Float32Array((nx + 1) * (ny + 1) * 3), idx = [], k = 0;
    for (j = 0; j <= ny; j++) {
      var y = y0 + (y1 - y0) * j / ny, a = xl(y), b = xr(y);
      for (i = 0; i <= nx; i++) { pos[k++] = a + (b - a) * i / nx; pos[k++] = y; pos[k++] = z; }
    }
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    var g = new R.BufferGeometry(); g.setAttribute('position', new R.BufferAttribute(pos, 3)); g.setIndex(idx);
    var nrm = new Float32Array(pos.length); for (i = 2; i < nrm.length; i += 3) nrm[i] = 1; g.setAttribute('normal', new R.BufferAttribute(nrm, 3));
    return g;
  }
  // the pit wall's edge in the section plane (z = B/2): x as a function of y, read from the wall mesh itself
  function wallEdge(mesh, zc) {
    var p = mesh.geometry.attributes.position, pts = [];
    for (var i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - zc) < 1e-4) pts.push([p.getY(i), p.getX(i)]);
    pts.sort(function (a, b) { return a[0] - b[0]; });
    return function (y) {
      if (!pts.length) return 0; if (y <= pts[0][0]) return pts[0][1]; if (y >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
      for (var k = 1; k < pts.length; k++) if (y <= pts[k][0]) { var a = pts[k - 1], b = pts[k], t = (y - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t; }
      return pts[pts.length - 1][1];
    };
  }
  function soilMesh(g, mat) { var m = new R.Mesh(g, mat); m.receiveShadow = true; m.userData.v2 = true; m.userData.v2soil = true; return m; }

  // ---- build (every draw): the section mesh (kept while B and the pit stay), the engine faces it replaces, the ground
  // patch beside the pit, and the excavation meshes of v2scene.js (new on every draw) tracked at rest
  function build() {
    var sc = S5.v2.scene, gi = sc && sc.info && sc.info(); if (!gi || !sc.fill) return;
    clearMarks(); defs = []; live = { mode: null, e: 0 }; F = null;
    var hb = gi.B / 2, zc = hb, P = gi.P, yb = FB - 0.075;
    var pit = null, walls = { l: null, r: null };
    sc.fill.children.forEach(function (o) { if (o.name === 'v3pit') pit = o; });
    if (!pit) return;
    pit.children.forEach(function (m) {
      if (!m.isMesh) return;
      if (m.userData.v3 === 'pitwall') {
        m.geometry.computeBoundingBox(); var bb = m.geometry.boundingBox;
        if (bb.max.z - bb.min.z > bb.max.x - bb.min.x) walls[(bb.min.x + bb.max.x) / 2 > 0 ? 'r' : 'l'] = m;
      }
      m.material = SEC; track(m, false); // walls and floor: textured from their rest position, so their layers bend too
    });
    sc.fill.children.forEach(function (o) { if (o.isMesh && o.userData.v3 === 'backfill') track(o, false); });
    // the section: left and right of the pit above its floor, full width below
    var key = [gi.B, P].join('|');
    if (key !== secKey && walls.l && walls.r) {
      secKey = key; secMeshes.forEach(function (m) { root.remove(m); m.geometry.dispose(); }); secMeshes = [];
      var xl = wallEdge(walls.l, zc), xr = wallEdge(walls.r, zc);
      secMeshes.push(soilMesh(grid(function () { return -XS; }, xl, 0, yb, zc, CELL), SEC));
      secMeshes.push(soilMesh(grid(xr, function () { return XS; }, 0, yb, zc, CELL), SEC));
      secMeshes.push(soilMesh(grid(function () { return -XS; }, function () { return XS; }, yb, -YT, zc, CELL), SEC));
      secMeshes.forEach(function (m) { m.userData.v3 = 'section'; root.add(m); });
      if (ground) { root.remove(ground); ground.geometry.dispose(); }
      var gg = W.patch(P, XS, -1.9, zc, 0, { amp: 0.0, cell: 0.04, seed: 41 });
      ground = soilMesh(gg, W.mat.soil('site')); ground.userData.v3 = 'heave'; root.add(ground);
    }
    secMeshes.forEach(function (m) { var g = m.geometry; addAttrs(g); g.attributes.position.array.set(g.attributes.aRef.array); g.attributes.position.needsUpdate = true; g.attributes.color.array.fill(1); g.attributes.color.needsUpdate = true; track(m, true); });
    if (ground) { var g2 = ground.geometry; if (g2.userData.rest) { g2.attributes.position.array.set(g2.userData.rest); g2.attributes.position.needsUpdate = true; g2.computeVertexNormals(); } else g2.userData.rest = new Float32Array(g2.attributes.position.array); track(ground, false); }
    // the engine's soil: hide the front faces in the section plane (the mesh above replaces them) and the flat ground
    // strip beside the pit on the +x side (the patch above replaces it)
    U.sc.traverse(function (o) {
      if (!o.isMesh || !o.userData || o.userData.part !== 'soil') return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var bb = new R.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      if (o.userData.v3soil === 'block') {
        addAttrs(o.geometry); var mat = SEC; // the same section look (seams) on every cut face of the ground
        if (Math.abs(bb.max.z - zc) < 2e-3 && bb.max.y > yb - 0.1 && bb.min.x < XS + 1e-3 && bb.max.x > -XS - 1e-3) o.material = [mat, mat, mat, mat, HIDE, mat];
        else o.material = mat;
      } else if (o.userData.v3soil === 'rim') o.visible = !(bb.min.x > P - 0.05 && bb.max.x < XS + 0.05 && bb.max.y > -0.01);
    });
    U.dirty = true;
  }

  // ---- the displacement fields (x, y in the section plane; z along the footing)
  var F = null; // the prepared event: { mode, curve, ... }
  function padRigid() { // the pad's rigid motion at full amplitude as a 4x4 delta (world): M(s, th) * M(0, 0)^-1
    var g = G.footing, v0 = Object.assign({}, SIM.Vn);
    Object.assign(SIM.Vn, { s: 0, th: 0, pd: 0 }); SIM.place(); g.updateMatrixWorld(true); var m0 = g.matrixWorld.clone();
    Object.assign(SIM.Vn, { s: F.s, th: F.th, pd: 0 }); SIM.place(); g.updateMatrixWorld(true); var m1 = g.matrixWorld.clone();
    Object.assign(SIM.Vn, v0); SIM.place();
    return m1.multiply(m0.invert());
  }
  function inPoly(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function segDist(px, py, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / L2, 0, 1), ex = a[0] + dx * t - px, ey = a[1] + dy * t - py; return Math.sqrt(ex * ex + ey * ey); }
  function shearCurve(B, P) { // the slip surface (side +x): far pad edge, down under the pad, round under the near edge, up to the ground
    var hb = B / 2, xe = Math.min(XS - 0.3, Math.max(P + 0.95, hb + 1.4));
    var cp = [[-hb, FB], [-0.2 * hb, FB - 0.4 * B], [hb * 0.75, FB - 0.6 * B], [P + 0.3, FB - 0.42 * B], [(P + xe) / 2 + 0.12, FB + 0.45], [xe, 0.002]];
    var cv = new R.CatmullRomCurve3(cp.map(function (q) { return new R.Vector3(q[0], q[1], 0); }), false, 'centripetal').getSpacedPoints(90);
    var pts = cv.map(function (q) { return [q.x, q.y]; }), tan = [], arc = [0], L = 0, i;
    for (i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); arc.push(L); }
    for (i = 0; i < pts.length; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; tan.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); arc[i] /= L; }
    var poly = pts.concat([[hb, 0.002], [hb, FB], [-hb, FB]]);
    return { pts: pts, tan: tan, arc: arc, poly: poly, xe: xe, apex: cp[1], hb: hb };
  }
  // the field at one rest point: returns [dx, dy, dz, dark]
  var Mp = new R.Vector3();
  function field(x, y, z, out) {
    var hb = F.hb, wz = sstep(-1.86, -hb + 0.35, z) * sstep(-XS, -XS + 0.45, x) * sstep(XS, XS - 0.45, x);
    if (wz <= 0) { out[0] = out[1] = out[2] = out[3] = 0; return out; }
    if (F.mode === 'settle') {
      var ax = Math.abs(x), fx = ax <= hb + 0.06 ? 1 : Math.exp(-Math.pow((ax - hb - 0.06) / 0.8, 2));
      var below = FB - y, fy = below >= 0 ? Math.exp(-below / (1.15 * F.B)) : Math.exp(below / 0.75) * sstep(0.0, -0.35, y);
      var sag = F.s * fx * fy * wz;
      out[0] = -Math.sign(x) * 0.12 * sag * sstep(hb, hb + 0.6, ax) * (below < 0 ? 1 : 0); out[1] = -sag; out[2] = 0;
      out[3] = 0.22 * fx * (below > 0 ? Math.exp(-below / (0.55 * F.B)) : 0) * wz; // the compressed bulb under the pad
      return out;
    }
    // shear: distance to the slip surface, its weighted tangent and arc position
    var c = F.curve, n = c.pts.length, best = 1e9, sw = 0, tx = 0, ty = 0, ta = 0, i;
    for (i = 0; i < n - 1; i++) { var d = segDist(x, y, c.pts[i], c.pts[i + 1]); if (d < best) best = d; }
    for (i = 0; i < n; i++) {
      var ex = c.pts[i][0] - x, ey = c.pts[i][1] - y, w = Math.exp(-(ex * ex + ey * ey) / 0.16);
      sw += w; tx += w * c.tan[i][0]; ty += w * c.tan[i][1]; ta += w * c.arc[i];
    }
    if (sw < 1e-9) { // far from the curve: the nearest sample
      var bi = 0, bd = 1e9; for (i = 0; i < n; i++) { var dd = Math.hypot(c.pts[i][0] - x, c.pts[i][1] - y); if (dd < bd) { bd = dd; bi = i; } }
      tx = c.tan[bi][0]; ty = c.tan[bi][1]; ta = c.arc[bi];
    } else { var tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; ta /= sw; }
    var inside = inPoly(c.poly, x, y), sd = inside ? best : -best, bw = 0.035 + 0.09 * sstep(FB + 0.3, 0, y); // the band widens near the ground: a low scarp, not a cliff
    // flow along the slip surface: faster in the fan, slower where it comes out at the ground (the bulge tapers)
    var ub = (x - c.hb) / (c.xe - c.hb); // across the bulge: highest near the pit, dying out towards where the slip surface comes up
    var mag = F.s * F.flow * (1 + 0.25 * Math.sin(Math.PI * clamp(ta, 0, 1))) * (1 - 0.72 * sstep(0.25, 1.05, ub));
    var fxv = tx * mag, fyv = ty * mag;
    // the wedge under the pad moves with the pad (rigid): a soft triangle, hard right under the pad base
    var A = c.apex, wW = 0;
    var e1 = edgeIn(x, y, [-hb, FB], A), e2 = edgeIn(x, y, A, [hb, FB]), e3 = FB - y;
    wW = sstep(-0.06, 0.12, Math.min(e1, e2, e3));
    if (Math.abs(x) <= hb + 0.06 && y <= FB + 1e-3) wW = Math.max(wW, sstep(0.3, 0.0, FB - y) * (Math.abs(x) <= hb ? 1 : 0));
    Mp.set(x, y, z).applyMatrix4(F.rigid); var px = Mp.x - x, py = Mp.y - y;
    var dx = wW * px + (1 - wW) * fxv, dy = wW * py + (1 - wW) * fyv;
    var f = sd >= 0 ? 1 - 0.5 * Math.exp(-sd / bw) : 0.38 * Math.exp(sd / bw) + 0.12 * Math.exp(sd / 0.45);
    out[0] = dx * f * wz; out[1] = dy * f * wz; out[2] = 0;
    out[3] = (0.3 * Math.exp(-Math.pow(sd / 0.07, 2)) + 0.06 * (inside ? 1 : 0)) * wz; // the sheared band darkens (smeared, wetter soil)
    return out;
  }
  function edgeIn(x, y, a, b) { // signed distance to the line a -> b, positive on its left (the wedge S, apex, R runs anticlockwise)
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return (dx * (y - a[1]) - dy * (x - a[0])) / l;
  }

  // ---- prepare an event: the field at full amplitude on every tracked vertex, and the marks (cracks, clods)
  function prepare(mode, o) {
    o = o || {};
    var gi = S5.v2.scene.info(); if (!gi) return null;
    resetPose();
    F = { mode: mode, B: gi.B, hb: gi.B / 2, P: gi.P, s: o.s || 0.15, th: o.th || 0, flow: o.flow || 0.95 };
    if (mode === 'shear') F.curve = shearCurve(gi.B, gi.P);
    F.rigid = padRigid();
    var out = [0, 0, 0, 0];
    defs.forEach(function (d) {
      var r = d.ref, n = r.length / 3; d.D = new Float32Array(n * 3); d.dark = new Float32Array(n);
      for (var i = 0; i < n; i++) { field(r[3 * i], r[3 * i + 1], r[3 * i + 2], out); d.D[3 * i] = out[0]; d.D[3 * i + 1] = out[1]; d.D[3 * i + 2] = out[2]; d.dark[i] = out[3]; }
    });
    clearMarks();
    if (mode === 'shear') groundCracks(o.seed || 7);
    live.mode = mode;
    return { xe: F.curve ? F.curve.xe : null, curve: F.curve ? F.curve.pts : null };
  }
  // ---- cracks in the bulging ground (and their notch in the section), clods along them
  var cracks = [], clods = [];
  var CM = new R.MeshBasicMaterial({ vertexColors: true, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3, toneMapped: false });
  function walk(r, x, z, ang, len, step, wig) {
    var pts = [[x, z]], a = ang, n = Math.max(3, Math.ceil(len / step));
    for (var i = 0; i < n; i++) { a += (r() - 0.5) * wig; a = a * 0.7 + ang * 0.3; var s = step * (0.6 + 0.8 * r()); x += Math.cos(a) * s; z += Math.sin(a) * s; pts.push([x, z]); }
    return pts;
  }
  // a crack: points (rest, on the ground or on the section), widths, the frame it opens in (t0..t1 of the heave)
  function addCrack(pts3, w, t0, t1, plane) {
    var n = pts3.length, D = new Float32Array(n * 3), out = [0, 0, 0, 0];
    for (var i = 0; i < n; i++) { field(pts3[i][0], pts3[i][1], pts3[i][2], out); D[3 * i] = out[0]; D[3 * i + 1] = out[1]; D[3 * i + 2] = out[2]; }
    var g = new R.BufferGeometry(), pos = new Float32Array(n * 9), col = new Float32Array(n * 9), idx = [];
    var rim = plane === 'top' ? [0.075, 0.06, 0.048] : [0.012, 0.01, 0.008]; // linear colours: a dark gap with a shadowed rim (darker on the dark section)
    for (i = 0; i < n; i++) col.set(rim.concat([0.008, 0.006, 0.005], rim), i * 9);
    for (i = 0; i < n - 1; i++) { var a = 3 * i, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1); }
    g.setAttribute('position', new R.BufferAttribute(pos, 3)); g.setAttribute('color', new R.BufferAttribute(col, 3)); g.setIndex(idx);
    var m = new R.Mesh(g, CM); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; marks.add(m);
    var c = { m: m, p: pts3, D: D, w: w, t0: t0, t1: t1, plane: plane };
    cracks.push(c); return c;
  }
  function groundCracks(seed) {
    var r = rng(seed * 131 + Math.round(F.B * 100)), c = F.curve, P = F.P, xe = c.xe, hb = F.hb, zc = hb, list = [];
    // circumferential cracks (parallel to the pit edge): one near the crest, one where the slip surface comes out (the
    // widest, a scarp), one between; each runs back from the section plane, wanders and branches
    var xs = [P + 0.22 + 0.06 * r(), (P + xe) / 2 + 0.05 * (r() - 0.5), xe - 0.04];
    xs.forEach(function (x0, k) {
      var len = 1.1 + 0.7 * r() + (k === 2 ? 0.5 : 0), w = [0.022, 0.016, 0.03][k];
      var main = walk(r, x0, zc - 0.005, -Math.PI / 2 + (r() - 0.5) * 0.25, len, 0.035, 0.55);
      list.push({ pts: main, w: w, t0: 0.35 + 0.1 * k, t1: 0.85 + 0.05 * k, front: true });
      for (var b = 0; b < 2; b++) { // branches
        var at = Math.floor(main.length * (0.25 + 0.5 * r())), p = main[at], sgn = r() < 0.5 ? -1 : 1;
        list.push({ pts: walk(r, p[0], p[1], -Math.PI / 2 + sgn * (0.6 + 0.6 * r()), 0.2 + 0.35 * r(), 0.03, 0.8), w: w * 0.55, t0: 0.55 + 0.1 * k, t1: 0.95 });
      }
    });
    for (var k = 0; k < 5; k++) { // short radial cracks across the bulge
      var z0 = zc - 0.15 - r() * 1.3, x0 = P + 0.3 + r() * (xe - P - 0.6);
      list.push({ pts: walk(r, x0, z0, (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.5, 0.15 + 0.25 * r(), 0.03, 0.9), w: 0.009 + 0.007 * r(), t0: 0.6, t1: 1 });
    }
    list.forEach(function (q) {
      var n = q.pts.length, ww = [];
      for (var i = 0; i < n; i++) { var f = i / (n - 1); ww.push(q.w * (q.front ? 1 - 0.75 * f : Math.pow(Math.sin(Math.PI * clamp(f * 0.9 + 0.05, 0, 1)), 0.7)) * (0.6 + 0.8 * r())); }
      addCrack(q.pts.map(function (p) { return [p[0], 0, p[1]]; }), ww, q.t0, q.t1, 'top');
      if (q.front) { // the crack seen in the section: a tapering wedge down from the surface
        var dep = 0.18 + 0.14 * r(), sp = walk(r, q.pts[0][0], 0, -Math.PI / 2 + (r() - 0.5) * 0.3, dep, 0.025, 0.6), m = sp.length, w2 = [];
        for (var j = 0; j < m; j++) w2.push(q.w * 1.1 * Math.pow(1 - j / (m - 1), 1.3));
        addCrack(sp.map(function (p) { return [p[0], p[1], zc]; }), w2, q.t0, q.t1, 'front');
      }
      // clods: lumps of soil broken off along the crack edges
      var nc = q.front ? 4 : (q.w > 0.012 ? 1 : 0);
      for (var c2 = 0; c2 < nc; c2++) {
        var i2 = Math.floor(r() * n), p2 = q.pts[i2], side = r() < 0.5 ? -1 : 1, sz = 0.025 + 0.04 * r();
        var geo = new R.IcosahedronGeometry(1, 1), pp = geo.attributes.position;
        for (var v = 0; v < pp.count; v++) { var f2 = 0.7 + 0.55 * r(); pp.setXYZ(v, pp.getX(v) * f2, pp.getY(v) * f2 * 0.7, pp.getZ(v) * f2); }
        geo.computeVertexNormals();
        var cm = new R.Mesh(geo, W.mat.soil('site')); cm.castShadow = cm.receiveShadow = true; cm.visible = false; cm.scale.setScalar(sz);
        var rest = [p2[0] + side * (q.w + sz * 0.6), 0, Math.min(zc - sz, p2[1])], Dc = field(rest[0], rest[1], rest[2], [0, 0, 0, 0]);
        clods.push({ m: cm, rest: rest, D: Dc.slice(0, 3), t0: q.t0 + 0.15, rot: [(r() - 0.5) * 1.6, r() * 6.28, (r() - 0.5) * 1.6], sz: sz });
        marks.add(cm);
      }
    });
  }
  // ground height of the heaved patch at a point (for the cracks and clods): rest + e * D, plus a small lift
  function poseCracks(e, tau) {
    cracks.forEach(function (c) {
      var fr = clamp((tau - c.t0) / (c.t1 - c.t0), 0, 1), n = c.p.length, tip = fr * (n - 1), pa = c.m.geometry.attributes.position;
      for (var i = 0; i < n; i++) {
        var x = c.p[i][0] + e * c.D[3 * i], y = c.p[i][1] + e * c.D[3 * i + 1], z = c.p[i][2] + e * c.D[3 * i + 2];
        var a = c.p[Math.max(0, i - 1)], b = c.p[Math.min(n - 1, i + 1)], du, dv, l, w = i > tip ? 0 : c.w[i] * (0.35 + 0.65 * fr) * clamp((tip - i) / 2 + 0.3, 0, 1);
        if (c.plane === 'top') { du = b[0] - a[0]; dv = b[2] - a[2]; l = Math.hypot(du, dv) || 1;
          var nx = -dv / l * w, nz = du / l * w;
          pa.setXYZ(3 * i, x + nx, y + 0.006, z + nz); pa.setXYZ(3 * i + 1, x, y + 0.004, z); pa.setXYZ(3 * i + 2, x - nx, y + 0.006, z - nz);
        } else { du = b[0] - a[0]; dv = b[1] - a[1]; l = Math.hypot(du, dv) || 1;
          var mx = -dv / l * w, my = du / l * w;
          pa.setXYZ(3 * i, x + mx, y + my, z + 0.004); pa.setXYZ(3 * i + 1, x, y, z + 0.004); pa.setXYZ(3 * i + 2, x - mx, y - my, z + 0.004);
        }
      }
      pa.needsUpdate = true; c.m.visible = fr > 0; c.m.geometry.computeBoundingSphere();
    });
    clods.forEach(function (k) {
      var f = clamp((tau - k.t0) / 0.3, 0, 1); k.m.visible = f > 0;
      k.m.position.set(k.rest[0] + e * k.D[0], k.rest[1] + e * k.D[1] + k.sz * 0.35 + 0.01 * f, k.rest[2] + e * k.D[2]);
      k.m.rotation.set(k.rot[0] * f, k.rot[1], k.rot[2] * f); k.m.scale.setScalar(k.sz * (0.4 + 0.6 * f));
    });
  }
  // ---- pose: e in 0..1 scales the prepared field; tau (0..1) times the cracks (defaults to e)
  function pose(e, tau) {
    if (!F) return;
    defs.forEach(function (d) {
      if (!d.D) return;
      var g = d.mesh.geometry, pa = g.attributes.position, arr = pa.array, r = d.ref, D = d.D, n = r.length;
      if (arr.length !== n) return; // rebuilt meanwhile
      for (var i = 0; i < n; i++) arr[i] = r[i] + e * D[i];
      pa.needsUpdate = true;
      var col = g.attributes.color;
      if (col && d.dark && col.count === d.dark.length) { var ca = col.array; for (var k = 0; k < d.dark.length; k++) { var v = 1 - e * d.dark[k]; ca[3 * k] = v; ca[3 * k + 1] = v * 0.98; ca[3 * k + 2] = v * 0.96; } col.needsUpdate = true; }
      if (!d.flat) g.computeVertexNormals();
      g.computeBoundingSphere();
    });
    poseCracks(e, tau == null ? e : tau);
    live.e = e; U.dirty = true;
  }
  function resetPose() {
    defs.forEach(function (d) {
      var g = d.mesh.geometry, pa = g.attributes.position; if (pa.array.length !== d.ref.length) return;
      pa.array.set(d.ref); pa.needsUpdate = true; if (g.attributes.color) { g.attributes.color.array.fill(1); g.attributes.color.needsUpdate = true; }
      if (!d.flat && d.D) g.computeVertexNormals(); g.computeBoundingSphere(); d.D = null; d.dark = null;
    });
    live.e = 0; F = null;
  }
  function clearMarks() {
    cracks.forEach(function (c) { marks.remove(c.m); c.m.geometry.dispose(); }); cracks = [];
    clods.forEach(function (k) { marks.remove(k.m); k.m.geometry.dispose(); }); clods = [];
  }
  function show(on) { marks.visible = !!on; U.dirty = true; }
  S5.on('draw', function () { try { build(); } catch (e) { console.error('v2soil build', e); } });
  S5.v2 = S5.v2 || {};
  S5.v2.soil = {
    prepare: prepare, pose: pose, reset: function () { resetPose(); clearMarks(); U.dirty = true; }, marks: show,
    state: function () { return { mode: live.mode, e: live.e, tracked: defs.length, cracks: cracks.length, clods: clods.length, section: secMeshes.map(function (m) { return m.geometry.attributes.position.count; }) }; },
    curve: function () { return F && F.curve ? F.curve.pts : null; }
  };
  build();
})();

/* BDCBD501 v4, Unit 4, scene "Detailing" (manual Topic 4.6, T L4242-L4263, L4272-L4279; images 113, 44, 47, 48, 70;
   storyboard fix/v4/STORYBOARD.md, scene 14, change C1: SLAB detailing). Made visible: the layers of the mat that the pour hides.
   The slab: a one way panel 4.0 m clear between two cast beams (230 wide), 9.0 m long (ratio 2.25), 150 thick, cover 20,
   main bars 12 mm at 150 along the short span, every second one bent up near each support (L/4, image113), distribution bars
   8 mm at 160 across them on top, laps 50 d = 600 (T L4249), all on cover blocks, on a plywood deck on steel props.
   2 steps (texts in ../../course.js):
   1 watch: cover blocks, main bars, distribution bars tied, the cranks of the bent up bars, one lap with its dimension line,
     the pour hides it all, x ray for two seconds: it is all still there.
   2 practice: main bars along the short or the long span, lap 240, 420 or 600 (20, 35, 50 d). Test: the pour, the deck is
     struck, the slab is loaded. Pass: short span and 600. Long span: no bar crosses the middle, it cracks there and sags.
     Short lap: the lapped bars pull apart and one crack opens at the lap.
   Every watch step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'detailing', V4 = window.V4;
  var L, R, W, S, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0, said: -1 }, enterId = 0;
  var LINES = {
    s1a: 'Cover blocks first.',
    s1b: 'Main bars along the short span, distribution bars across.',
    s1c: 'Laps tied.',
    s1d: 'Then the pour hides it.',
    s2: 'Lay the main bars the right way and choose the lap. Then load the slab.'
  };
  var NOTE = 'Shown larger';

  /* ---------- sizes (m) ---------- */
  var TOP = 3.0, TS = 0.15, SOF = TOP - TS, COV = 0.02, X0 = -4.5, X1 = 4.5, ZS = 2.0, BW = 0.23, BD = 0.45;
  var ZB = ZS + BW, D1 = 12, D2 = 8, SP1 = 0.15, SP2 = 0.16, ZLAP = -0.6;
  var YM = SOF + COV + D1 / 2000, YD = YM + D1 / 2000 + D2 / 2000, YT = TOP - COV - D1 / 2000, MAINL = 2 * (ZB - 0.025);

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function sag(z) { return L.force.sag(z, ZS); }

  /* ---------- many bars of one geometry as one InstancedMesh; base matrices kept so they can be lowered in place ---------- */
  var GC = {};
  function barGeo(dia, len) { var k = dia + ':' + len.toFixed(3); return GC[k] || (GC[k] = ribGeo(L.bend.geometry(dia, [len], { anchor: 0, perM: len > 6 ? [4, 8, 16] : [6, 12, 24] }))); }

  /* ---------- ribs at their true pitch on every bar of the mat ----------
     A whole slab mat is about 500 m of bar: modelled ribs at 0.72 d would be millions of vertices, so the bend geometry is
     kept light and the ribs are drawn in the shading instead: the same pattern as L.geo.bar (two long ribs, slanted cross
     ribs at 0.72 d), as a bump from the bar's arc length and the angle round it (attribute aRib), faded out where a rib is
     under a pixel (no shimmer at a distance). */
  function ribGeo(geo) {
    var S0 = geo.userData.ringS, rad = geo.userData.rad, n = geo.attributes.position.count, a = new Float32Array(n * 2);
    if (!S0 || geo.attributes.aRib) return geo;
    for (var i = 0; i < S0.length; i++) for (var j = 0; j <= rad; j++) { var k = (i * (rad + 1) + j) * 2; a[k] = S0[i]; a[k + 1] = j / rad; }
    for (var c = S0.length * (rad + 1); c < n; c++) { a[c * 2] = c < S0.length * (rad + 1) + rad + 2 ? 0 : S0[S0.length - 1]; a[c * 2 + 1] = 0; }
    geo.setAttribute('aRib', new R.BufferAttribute(a, 2)); return geo;
  }
  function ribMat(m, dia) {
    if (m.userData.rib) return m; m.userData.rib = dia;
    var ob = m.onBeforeCompile, ok = m.customProgramCacheKey, P = (0.72 * dia / 1000).toFixed(5), H = (0.1 * dia / 2000 * 1.6).toFixed(6);
    m.onBeforeCompile = function (sh, r) {
      if (ob) ob.call(this, sh, r);
      sh.vertexShader = 'attribute vec2 aRib; varying vec2 vRib;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRib = aRib;');
      sh.fragmentShader = 'varying vec2 vRib;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', [
        '{ float sp = vRib.x / ' + P + '; float th = vRib.y * 6.2831853; float ca = cos(th), sa = sin(th);',
        '  float ph = fract(sp + (ca >= 0.0 ? 0.0 : 0.5) + sa * (ca >= 0.0 ? 0.42 : -0.42));',
        '  float hr = (ph < 0.3 ? sin(ph / 0.3 * 3.14159265) : 0.0) * pow(abs(ca), 0.6) + 0.75 * smoothstep(0.93, 0.975, abs(sa));',
        '  float fade = 1.0-smoothstep(0.2, 0.5, fwidth(sp));',
        '  vec2 dH = vec2(dFdx(hr), dFdy(hr)) * ' + H + ' * fade;',
        '  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), R1 = cross(sY, normal), R2 = cross(normal, sX);',
        '  float fD = dot(sX, R1) * faceDirection; normal = normalize(abs(fD) * normal - sign(fD) * (dH.x * R1 + dH.y * R2)); }',
        '#include <emissivemap_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return (ok ? ok.call(this) : '') + '-rib' + dia; };
    m.needsUpdate = true; return m;
  }

  /* ---------- falsework that reads as the real thing ---------- */
  /* film free 18 mm formwork plywood (photo texture, Poly Haven "Plywood", CC0) */
  function plyMat(key) {
    var tl = new R.TextureLoader(), q = ctx.quality, rep = [(X1 - X0) / 0.8, 2 * ZS / 0.8];
    var t = tl.load(ctx.base + 'tex/ply_d.jpg', function () { L.dirty(); }); t.colorSpace = R.SRGBColorSpace;
    var m = new R.MeshStandardMaterial({ map: t, color: 0xf0e6d8, roughness: 0.74, metalness: 0 });
    var ts = [t]; if (q.detail >= 1) { var nm = tl.load(ctx.base + 'tex/ply_n.jpg', function () { L.dirty(); }); m.normalMap = nm; m.normalScale.set(0.6, 0.6); ts.push(nm); }
    ts.forEach(function (x) { x.wrapS = x.wrapT = R.RepeatWrapping; x.repeat.set(rep[0], rep[1]); x.anisotropy = q.maxAniso || q.aniso; });
    m.name = 'dt-ply' + key; return m;
  }
  /* adjustable steel props (the common site prop): base plate, 60 mm outer tube, threaded sleeve with its collar nut and
     handle, 48 mm inner tube with the pin through it resting on the nut, head plate; worn zinc, rusty thread and pin.
     pl = [{x, z, ry}], standing from y0 to y1; one InstancedMesh per part. */
  function steelProps(g, pl, y0, y1, key) {
    var H = y1 - y0, OL = 0.56 * H, seg = ctx.quality.detail ? 16 : 8;
    var zinc = L.mat.paint(0x9a968e, { key: 'dt-zinc' + key, rough: 0.7 }), rus = L.mat.rust({ key: 'dt-thr' + key, seed: 8 });
    function cyl(r, h, y) { return L.geo.keepRest(new R.CylinderGeometry(r, r, h, seg).translate(0, y + h / 2, 0)); }
    function box(w, h, d, y, x) { return L.geo.keepRest(new R.BoxGeometry(w, h, d).translate(x || 0, y + h / 2, 0)); }
    var parts = [
      [box(0.15, 0.006, 0.15, 0), zinc], [cyl(0.0302, OL, 0.006), zinc], [cyl(0.0241, H - OL + 0.244, OL - 0.25), zinc],
      [cyl(0.0335, 0.13, OL - 0.02), rus], [cyl(0.043, 0.045, OL + 0.06), zinc], [box(0.085, 0.014, 0.014, OL + 0.075, 0.085), zinc],
      [L.geo.keepRest(new R.CylinderGeometry(0.0085, 0.0085, 0.17, 8).rotateZ(Math.PI / 2).translate(0.012, OL + 0.114, 0)), rus],
      [box(0.15, 0.006, 0.15, H - 0.006), zinc]];
    var M = new R.Matrix4(), Q = new R.Quaternion(), Y = V(0, 1, 0), one = V(1, 1, 1), meshes = [];
    parts.forEach(function (p) {
      var m = new R.InstancedMesh(p[0], p[1], pl.length);
      pl.forEach(function (s, i) { Q.setFromAxisAngle(Y, s.ry); M.compose(V(s.x, y0, s.z), Q, one); m.setMatrixAt(i, M); });
      m.castShadow = true; m.receiveShadow = true; g.add(m); meshes.push(m);
    });
    return { meshes: meshes, mats: [zinc, rus] };
  }
  function inst(geo, mat, list) {
    var m = new R.InstancedMesh(geo, mat, list.length), M = new R.Matrix4(), q = new R.Quaternion(), one = V(1, 1, 1), Y = V(0, 1, 0);
    m.base = list.map(function (b) { q.setFromAxisAngle(Y, b.ry || 0); return new R.Matrix4().compose(V(b.x, b.y, b.z), q, one); });
    m.base.forEach(function (x, i) { m.setMatrixAt(i, x); }); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.key = list.map(function (b) { return b.k == null ? 0 : b.k; });
    /* lay(u): each bar drops in from 0.5 m above when the sweep u passes its own key (0 to 1) */
    m.lay = function (u) {
      if (m.u === u) return; m.u = u; var T = new R.Matrix4();
      for (var i = 0; i < m.base.length; i++) { var a = cl((u - m.key[i] * 0.85) / 0.15), h = (1 - a) * 0.5; T.copy(m.base[i]); T.elements[13] += h; if (a <= 0) T.elements[13] = -50; m.setMatrixAt(i, T); }
      m.instanceMatrix.needsUpdate = true; m.visible = u > 0;
    };
    return m;
  }
  function slide(m, dz) { var T = new R.Matrix4(); for (var i = 0; i < m.base.length; i++) { T.copy(m.base[i]); T.elements[14] += dz; m.setMatrixAt(i, T); } m.instanceMatrix.needsUpdate = true; }

  /* ---------- the bar mat: dir 'short' (main bars along z, the right way) or 'long'; lap in m ---------- */
  function cranked() {
    var rc = L.bend.rc(D1), rise = YT - YM, inc = rise * Math.SQRT2 - 2 * rc * Math.tan(Math.PI / 8) * 2, a = ZS / 2 + 0.205 - 0.15;
    /* top run over the beam and out to L/4, down at 45 degrees, along the bottom, up again (image44, image113) */
    var mid = MAINL - 2 * a - 2 * (rise) - 0.0; void mid;
    var flat = MAINL - 2 * (a + rise) ;
    return [a, { a: -Math.PI / 4, r: rc }, Math.max(0.02, inc), { a: Math.PI / 4, r: rc }, flat, { a: Math.PI / 4, r: rc }, Math.max(0.02, inc), { a: -Math.PI / 4, r: rc }, a];
  }
  function mat(g, dir, lap, keyS) {
    var o = { g: new R.Group(), dir: dir, lap: lap }; g.add(o.g);
    var mr = ribMat(L.mat.rust({ key: 'dt-bar' + keyS, seed: 3, rest: false }), D1), md = ribMat(L.mat.rust({ key: 'dt-dist' + keyS, seed: 6, rest: false }), D2), ties = [];
    var straight = [], crank = [], lapA = [], lapB = [], dist = [], cb = [];
    if (dir === 'short') {
      var n = Math.floor((X1 - X0 - 0.1) / SP1) + 1, x0 = -(n - 1) * SP1 / 2, zA = -MAINL / 2, zl0 = ZLAP - lap / 2, zl1 = ZLAP + lap / 2;
      for (var i = 0; i < n; i++) {
        var x = x0 + i * SP1, k = (x - X0) / (X1 - X0);
        if (i % 2) crank.push({ x: x, y: YT, z: zA, ry: -Math.PI / 2, k: k });
        else { lapA.push({ x: x, y: YM, z: zA, ry: -Math.PI / 2, k: k }); lapB.push({ x: x + D1 / 1000, y: YM, z: zl0, ry: -Math.PI / 2, k: k }); }
      }
      o.mainA = inst(barGeo(D1, zl1 - zA), mr, lapA); o.mainB = inst(barGeo(D1, MAINL / 2 - zl0), mr, lapB);
      o.crank = inst(ribGeo(L.bend.geometry(D1, cranked(), { anchor: 0, perM: [6, 12, 24] })), mr, crank);
      for (var ci = 0; ci < n; ci += 6) [-1.6, -0.8, 0, 0.8, 1.6].forEach(function (cz) { var xc = x0 + ci * SP1; cb.push({ x: xc + (cz < ZLAP ? 0 : D1 / 1000), y: SOF, z: cz, ry: 0, k: (xc - X0) / (X1 - X0) }); });
      var nd = Math.floor((2 * ZS - 0.1) / SP2) + 1, z0 = -(nd - 1) * SP2 / 2;
      for (var j = 0; j < nd; j++) { var z = z0 + j * SP2; dist.push({ x: X0 + 0.03, y: YD, z: z, ry: 0, k: (j + 0.5) / nd }); for (var ii = j % 2; ii < n; ii += 2) ties.push(V(x0 + ii * SP1, YD - 0.002, z)); }
      o.dist = inst(barGeo(D2, X1 - X0 - 0.06), md, dist);
      o.lapAt = { x: x0 + 2 * SP1, z0: zl0, z1: zl1 };
    } else {
      /* the wrong way: main bars along x (9 m, lapped at x = -1), distribution bars across the span on top */
      var m2 = Math.floor((2 * ZB - 0.08) / SP1) + 1, zz0 = -(m2 - 1) * SP1 / 2, XL = -1.0, xl0 = XL - lap / 2, xl1 = XL + lap / 2, xa = X0 + 0.03;
      for (var p = 0; p < m2; p++) { var zp = zz0 + p * SP1, kk = (p + 0.5) / m2; lapA.push({ x: xa, y: YM, z: zp, k: kk }); lapB.push({ x: xl0, y: YM, z: zp + D1 / 1000, k: kk }); }
      o.mainA = inst(barGeo(D1, xl1 - xa), mr, lapA); o.mainB = inst(barGeo(D1, X1 - 0.03 - xl0), mr, lapB);
      for (var cp = 0; cp < m2; cp += 6) for (var cx = -3.6; cx < 3.7; cx += 0.9) cb.push({ x: cx, y: SOF, z: zz0 + cp * SP1 + (cx < XL ? 0 : D1 / 1000), ry: Math.PI / 2, k: (cx - X0) / (X1 - X0) });
      var nd2 = Math.floor((X1 - X0 - 0.1) / SP2) + 1, dx0 = -(nd2 - 1) * SP2 / 2;
      for (var q = 0; q < nd2; q++) { var xq = dx0 + q * SP2; dist.push({ x: xq, y: YD, z: -MAINL / 2, ry: -Math.PI / 2, k: (q + 0.5) / nd2 }); for (var pp = q % 2; pp < m2; pp += 2) ties.push(V(xq, YD - 0.002, zz0 + pp * SP1)); }
      o.dist = inst(barGeo(D2, MAINL), md, dist);
    }
    /* cover blocks: 50 x 50 sand and cement blocks, 20 thick (the cover), under the bottom main bars about 0.9 m apart
       each way, each with its cast in binding wire wound round the bar it carries */
    o.cbB = inst(L.geo.block(-0.025, 0.025, 0, COV, -0.025, 0.025, { seed: 9, cell: 0.02 }), L.mat.concrete({ key: 'dt-cb', seed: 4.4, boards: false, tone: 0.7 }), cb);
    var wm = L.mat.wire(), wg = new R.TorusGeometry(D1 / 2000 + 0.0011, 0.0008, 5, 16); if (wm.defines && wm.defines.USE_REST !== undefined) L.geo.keepRest(wg);
    o.cbW = inst(wg, wm, cb.map(function (c) { return { x: c.x, y: YM, z: c.z, ry: c.ry, k: c.k }; }));
    o.cb = { lay: function (u) { o.cbB.lay(u); o.cbW.lay(u); } };
    [o.mainA, o.mainB, o.crank, o.dist, o.cbB, o.cbW].forEach(function (m) { if (m) o.g.add(m); });
    ties.sort(function (a, b) { return a.x - b.x; }); o.ties = L.geo.ties(ties, 0.006); o.ties.frustumCulled = false; o.g.add(o.ties); o.nTies = o.ties.count;
    o.mats = [mr, md];
    o.lay = function (uMain, uDist, uTie) {
      [o.mainA, o.mainB, o.crank].forEach(function (m) { if (m) m.lay(uMain); }); o.dist.lay(uDist);
      o.ties.count = Math.round(o.nTies * cl(uTie)); o.ties.visible = uTie > 0;
    };
    o.lay(1, 1, 1);
    return o;
  }

  /* ---------- the bay: ground, columns, two cast beams, props, bearers, plywood deck, edge boards, cover blocks ---------- */
  function bay(g, key) {
    var o = {};
    var gs = L.mesh(L.geo.block(X0 - 1.2, X1 + 1.2, 0, 0.1, -ZB - 1.2, ZB + 1.2, { seed: 5, cell: 0.3 }), L.mat.concrete({ key: 'dt-gs', seed: 1.7, boards: false })); g.add(gs);
    [-1, 1].forEach(function (sz, j) {
      [-1, 1].forEach(function (sx, i) { var x = sx * (X1 + 0.15), z = sz * (ZS + BW / 2); g.add(L.mesh(L.geo.block(x - 0.15, x + 0.15, 0.1, SOF - BD + TS + 0.001, z - 0.15, z + 0.15, { seed: 11 + i + 2 * j, cell: 0.1 }), L.mat.concrete({ key: 'dt-col', seed: 2.1 }))); });
      var z0 = sz > 0 ? ZS : -ZB, z1 = sz > 0 ? ZB : -ZS;
      g.add(L.mesh(L.geo.block(X0 - 0.3, X1 + 0.3, TOP - BD, SOF, z0, z1, { seed: 21 + j, cell: 0.12 }), L.mat.concrete({ key: 'dt-beam', seed: 3.3, boards: 'x' })));
    });
    /* falsework: adjustable steel props, timber bearers, 18 mm plywood sheets; one material each so the deck can be struck */
    var ply = plyMat(key), tim = L.mat.wood({ key: 'dt-tim' + key, tint: 0xa88f6c });
    o.ply = L.mesh(new R.BoxGeometry(X1 - X0, 0.018, 2 * ZS - 0.004), ply); o.ply.position.set(0, SOF - 0.009, 0); g.add(o.ply);
    o.fw = [o.ply];
    /* the joints of the 2440 x 1220 sheets: hairline gaps where the deck shows dark between two sheets */
    var jm = new R.MeshStandardMaterial({ color: 0x2a221b, roughness: 0.9 }), jl = [];
    for (var jx = X0 + 2.44; jx < X1 - 0.1; jx += 2.44) jl.push([jx, 0, 0.003, 2 * ZS - 0.004]);
    for (var jz = -ZS + 1.22; jz < ZS - 0.1; jz += 1.22) jl.push([0, jz, X1 - X0, 0.003]);
    jl.forEach(function (j) { var e = new R.Mesh(new R.PlaneGeometry(j[2], j[3]).rotateX(-Math.PI / 2), jm); e.position.set(j[0], SOF + 0.0004, j[1]); e.receiveShadow = true; g.add(e); o.fw.push(e); });
    [-1.5, -0.5, 0.5, 1.5].forEach(function (z) { var b = L.mesh(new R.BoxGeometry(X1 - X0 - 0.1, 0.15, 0.075), tim); b.position.set(0, SOF - 0.018 - 0.075, z); g.add(b); o.fw.push(b); });
    var pl = [];
    for (var px = X0 + 0.6; px < X1; px += 1.2) [-1.5, -0.5, 0.5, 1.5].forEach(function (z, i) { pl.push({ x: px, z: z, ry: (px * 3.7 + i * 1.3) % (2 * Math.PI) }); });
    var pr = steelProps(g, pl, 0.1, SOF - 0.168, key); pr.meshes.forEach(function (m) { o.fw.push(m); });
    o.fwMats = [ply, tim, jm].concat(pr.mats);
    /* edge boards at the two free ends of the panel (the beams' sides were struck before) */
    [-1, 1].forEach(function (sx) { var e = L.mesh(new R.BoxGeometry(0.025, TS + 0.05, 2 * ZB + 0.1), tim); e.position.set(sx * (X1 + 0.0125), SOF + TS / 2 - 0.02, 0); g.add(e); o.fw.push(e); });
    /* the cover blocks are part of each bar mat (under its own bottom bars): see mat() */
    /* the slab that is poured: its own material (x ray, field), grows along x from the far end, its top rough and wet */
    o.slabMat = L.mat.concrete({ key: 'dt-slab' + key, seed: 6.1, boards: false, tone: 0.92 });
    var sg = L.geo.block(0, X1 - X0, SOF, TOP, -ZB, ZB, { seed: 31, cell: 0.08 }); o.slab = L.mesh(sg, o.slabMat); o.slab.position.x = X0; g.add(o.slab);
    o.pour = function (u) { o.slab.visible = u > 0.001; o.slab.scale.x = Math.max(0.001, u); o.slab.scale.y = 1; };
    return o;
  }
  function strike(o, a) { o.fwMats.forEach(function (m) { var tr = a < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = a; m.depthWrite = a > 0.5; }); o.fw.forEach(function (m) { m.visible = a > 0.01; }); }
  function bendSlab(o, amt) {
    var g = o.slab.geometry, p = g.attributes.position, r = g.attributes.rest; if (o.amt === amt) return; o.amt = amt;
    for (var i = 0; i < p.count; i++) p.setY(i, r.getY(i) - amt * sag(r.getZ(i)));
    p.needsUpdate = true; g.computeVertexNormals();
  }
  function person(g, x, z, ry) { var h = new R.Group(); h.position.set(x, 0, z); h.rotation.y = ry; g.add(h); L.bldg.person('builder', 'stand').then(function (p) { h.add(p); L.moved(); }); return h; }
  function board(g, x, z, len) { var b = L.mesh(new R.BoxGeometry(len, 0.038, 0.225), L.mat.wood({ key: 'dt-brd', tint: 0xb79c74 })); b.position.set(x, YD + D2 / 2000 + 0.019, z); g.add(b); return b; }

  /* =====================================================================================================
     STEP 1: the mat laid, the pour hides it, x ray
     ===================================================================================================== */
  var CAMW = { p: [-7.6, 6.3, 6.4], q: [-1.6, 2.75, 0.2] };
  function build1(g) {
    var o = bay(g, 'a'); o.m = mat(g, 'short', 0.6, 'a'); o.cb = o.m.cb;
    o.brd = board(g, 1.9, -1.3, 2.4); o.man = person(g, 2.2, -1.3, -Math.PI * 0.7); o.man.position.y = YD + D2 / 2000 + 0.038;
    o.dim = L.view.dim(S, { text: '600' });
    var la = o.m.lapAt; o.dim.set(V(la.x, YM + 0.006, la.z0), V(la.x, YM + 0.006, la.z1), V(0, 0.07, 0));
    var dur = function (k, d) { return cues[k] && cues[k].dur || d; };
    o.bt = { keys: ['s1a', 's1b', 's1c', 's1d'], at: [0.3, 3.8, 15.6, 20.0] }; void dur;
    o.T = 30.0;
    return o;
  }
  function apply1(t, o) {
    o.cb.lay(sm(t, 0.6, 3.4));
    o.m.lay(sm(t, 4.0, 8.0), sm(t, 8.4, 11.4), sm(t, 11.2, 13.2));
    var la = sm(t, 16.0, 16.8) * (1 - sm(t, 19.2, 19.8)); o.dim.show(la);
    var pr = sm(t, 20.6, 25.2); o.pour(pr);
    var man = 1 - sm(t, 19.8, 20.4); L.bldg.fade(o.man.children[0] || new R.Group(), man); o.brd.visible = man > 0.01;
    var xr = sm(t, 26.0, 26.6) * (1 - sm(t, 28.6, 29.2)); L.view.xray(o.slab, xr * 0.62);
    S.path([CAMW,
      { t: 3.6, p: [-7.6, 6.3, 6.4], q: [-1.6, 2.75, 0.2], mv: 0.5 },
      { t: 13.4, p: [-6.6, 4.9, 5.0], q: [-2.2, 2.8, 0.6], mv: 2.0 },
      { t: 15.4, p: [-5.7, 3.75, 3.1], q: [-3.7, 2.9, 1.2], mv: 1.8 },
      { t: 16.0, p: [-5.7, 3.75, 3.1], q: [-3.7, 2.9, 1.2], mv: 0.2 },
      { t: 18.6, p: [-4.75, 3.5, 0.15], q: [-4.0, 2.88, -0.6], mv: 2.0 },
      { t: 19.8, p: [-4.75, 3.5, 0.15], q: [-4.0, 2.88, -0.6], mv: 0.2 },
      { t: 22.2, p: [-7.6, 6.3, 6.4], q: [-1.6, 2.75, 0.2], mv: 2.2 }], t);
  }

  /* =====================================================================================================
     STEP 2: lay the main bars the right way, set the lap; Test: pour, strike, load
     ===================================================================================================== */
  var P2 = { dir: 'long', lap: 0.24, run: -1, res: null, chg: 0 }, RUN2 = 8.0, LAPS = [0.24, 0.42, 0.6];
  var CAM2 = { p: [-7.6, 6.0, 6.2], q: [-1.6, 2.75, 0.2] }, CAMT = { p: [-6.9, 4.6, 3.6], q: [-3.0, 2.7, -0.3] };
  function build2(g) {
    var o = bay(g, 'b'); o.mats = {}; o.g = g;
    o.tgt = L.view.target(X1 - X0 + 0.04, 0.06, 2 * ZB); o.tgt.position.set(0, SOF + 0.035, 0); g.add(o.tgt);
    o.dim = L.view.dim(S, { text: '' });
    o.arrows = [-3, -1.5, 0, 1.5, 3].map(function () { var a = L.bldg.arrow({ r: 0.014 }); g.add(a); return a; });
    o.cr = {}; return o;
  }
  function matFor(o) { var k = P2.dir + P2.lap; if (!o.mats[k]) o.mats[k] = mat(o.g, P2.dir, P2.lap, 'b'); Object.keys(o.mats).forEach(function (q) { o.mats[q].g.visible = q === k; }); return o.mats[k]; }
  function crack(o, name, z) {
    if (o.cr[name]) return o.cr[name];
    var c = [L.force.crack({ plane: { o: V(X0 + 0.02, SOF - 0.002, z), u: V(1, 0, 0), v: V(0, 0, 1), n: V(0, -1, 0) }, from: [0, 0], angle: 0, length: X1 - X0 - 0.04, width: 0.016, branches: 0.5, wander: 0.35, seed: 7 }),
      L.force.crack({ plane: { o: V(X0 - 0.002, SOF, z), u: V(0, 0, 1), v: V(0, 1, 0), n: V(-1, 0, 0) }, from: [0, 0], angle: Math.PI / 2, length: TS * 0.85, width: 0.014, branches: 0.3, wander: 0.4, seed: 9 })];
    c.forEach(function (m) { o.g.add(m); }); return (o.cr[name] = c);
  }
  function judge(dir, lap) { if (dir !== 'short') return { ok: false, kind: 'long' }; if (lap < 0.59) return { ok: false, kind: 'lap' }; return { ok: true, kind: 'ok' }; }
  function refresh2(o) {
    var r = P2.res, a = P2.run < 0 ? 0 : P2.run, m = matFor(o);
    if (!St.cam) S.path(r ? [CAM2, { t: 2.2, p: CAMT.p, q: CAMT.q, mv: 2.0 }] : [CAM2], a);
    var pour = r ? sm(a, 0.2, 1.8) : 0, str = r ? 1 - sm(a, 2.0, 2.6) : 1, load = r ? sm(a, 3.0, 4.0) : 0, fail = r && !r.ok ? sm(a, 4.0, 5.8) : 0;
    o.pour(pour); strike(o, str); o.tgt.visible = !r && P2.run < 0;
    var amt = r ? (r.kind === 'long' ? 0.11 * fail + 0.01 * load : r.kind === 'lap' ? 0.07 * fail + 0.01 * load : 0.015 * load) : 0;
    bendSlab(o, amt);
    L.force.field(o.slab, function (x, y) { var s = sag(0); void s; return y < SOF + TS / 2 ? 1 : -1; });
    L.force.show(o.slabMat, 0.45 * load * (r ? 1 - sm(a, 7.2, 8.0) : 0));
    o.arrows.forEach(function (ar, i) { var x = -3 + 1.5 * i; ar.set(V(x, TOP + 0.75 - amt, -0.2), V(0, -1, 0), 0.7).fade(load * (1 - (r ? sm(a, 7.2, 8.0) : 1))); });
    /* the crack: along the middle (no bar crosses it) or at the lap (the bars pulled apart) */
    ['long', 'lap'].forEach(function (k) { var cz = k === 'long' ? 0 : ZLAP, show = r && r.kind === k ? fail : 0; if (!show && !o.cr[k]) return; var c = crack(o, k, cz); c.forEach(function (m) { m.grow(show); m.position.y = -amt * sag(cz); }); });
    if (m.mainB && P2.dir === 'short') slide(m.mainB, r && r.kind === 'lap' ? 0.03 * fail : 0);
    var xr = r && a > 5.6 ? sm(a, 5.6, 6.2) * 0.62 : 0; L.view.xray(o.slab, xr);
    /* the lap and its dimension line while it changes */
    var dimA = Math.max(cl(1 - (performance.now() - P2.chg) / 2500) * (P2.chg ? 1 : 0), 0) * (r ? 0 : 1);
    if (P2.dir === 'short' && m.lapAt) o.dim.set(V(m.lapAt.x, YM + 0.006, m.lapAt.z0), V(m.lapAt.x, YM + 0.006, m.lapAt.z1), V(-0.12, 0.05, 0));
    else o.dim.set(V(-1 - P2.lap / 2, YM + 0.006, -ZB + 0.3), V(-1 + P2.lap / 2, YM + 0.006, -ZB + 0.3), V(0, 0.05, 0.14));
    o.dim.text(String(Math.round(P2.lap * 1000))).show(dimA);
    S.note(r && amt > 0.008 && a < 7.6 ? NOTE : '');
    L.moved();
    return dimA > 0;
  }
  var TEXT = { ok: 'Right. Main bars across the short span, laps of 50 bar diameters: it carries the load.', long: 'The main bars run the long way. No bar crosses the middle, so it cracks there and sags.',
    lap: 'The lap is too short. The bars pull apart there and a crack opens.' };
  function chips(name, key, opts, cur) { return '<div class="dt-row"><span>' + name + '</span><span class="dt-chips">' + opts.map(function (v) { return '<button data-' + key + '="' + v[0] + '"' + (String(v[0]) === String(cur) ? ' class="on"' : '') + '>' + v[1] + '</button>'; }).join('') + '</span></div>'; }
  function controls2(el) {
    el.innerHTML = chips('Main bars along', 'dir', [['short', 'short span'], ['long', 'long span']], P2.dir) + chips('Lap (mm)', 'lap', LAPS.map(function (l) { return [Math.round(l * 1000), Math.round(l * 1000)]; }), Math.round(P2.lap * 1000));
    function mark() { el.querySelectorAll('[data-dir]').forEach(function (b) { b.className = b.getAttribute('data-dir') === P2.dir ? 'on' : ''; }); el.querySelectorAll('[data-lap]').forEach(function (b) { b.className = +b.getAttribute('data-lap') === Math.round(P2.lap * 1000) ? 'on' : ''; }); }
    el.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () {
      if (P2.run >= 0 && P2.run < RUN2) return;
      if (b.hasAttribute('data-dir')) P2.dir = b.getAttribute('data-dir'); else { P2.lap = +b.getAttribute('data-lap') / 1000; P2.chg = performance.now(); }
      P2.run = -1; P2.res = null; ctx.result(null); mark(); if (G[1]) refresh2(G[1].o); }); });
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = judge(P2.dir, P2.lap); P2.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    var busy = false;
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); ctx.result(P2.res.ok, TEXT[P2.res.kind]); if (P2.res.ok) ctx.done(1); }
      refresh2(o);
    } else if (P2.chg && performance.now() - P2.chg < 2700) { refresh2(o); busy = true; }
    return busy;
  }
  function reset2() { P2.dir = 'long'; P2.lap = 0.24; P2.run = -1; P2.res = null; P2.chg = 0; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); }

  var CSS = '.dt-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.dt-chips{display:flex;gap:5px}.dt-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff;min-width:46px}.dt-chips button:hover{background:rgba(255,255,255,.12)}.dt-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2 }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing) {
      var B = G[St.k].o.bt;
      if (B) for (var i = St.said + 1; i < B.keys.length; i++) if (St.t >= B.at[i] - 0.001) { St.said = i; ctx.say(B.keys[i], LINES[B.keys[i]]); }
      if (dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (L0) { return ctx.script(ctx.base + '../../lib/bldg.js').then(function () { window.V4Lib.bldg(L0); return L0; }); })];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE;
        var st = document.createElement('style'); st.id = 'dtcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 7 }); S.tick = tick;
        L.bldg.site(S.scene, { y: 0, x0: -22, x1: 22, z0: -20, z1: 16, patches: [[-12, 9], [10, 7], [-9, -13], [13, -11]], heaps: [[-16, -12], [17, -14]] });
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); var B = G[St.k] && G[St.k].o.bt; if (B) { var j = 0; for (var i = 0; i < B.keys.length; i++) if (St.t >= B.at[i]) j = i; ctx.caption(LINES[B.keys[j]]); } return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { dir: P2.dir, lap: P2.lap, run: P2.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (dir, lap) { St.cam = false; P2.dir = dir; P2.lap = lap; P2.run = -1; P2.res = null; ctx.result(null); controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); },
          judge: judge
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false; St.said = -1;
      if (!st) { S.hold(false); S.draw(); return; }
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      if (k === 1) { P2.run = -1; P2.res = null; }
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        if (st.practice) ctx.say('s2', LINES.s2);
      });
    },
    leave: function () { enterId++; if (S) S.note(''); if (G[0]) G[0].o.dim.show(0); if (G[1]) G[1].o.dim.show(0); },
    unmount: function () {
      var s = document.getElementById('dtcss'); if (s) s.remove();
      enterId++; G = []; GC = {}; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

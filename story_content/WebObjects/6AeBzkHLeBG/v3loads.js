/* BDCBD501 loads and reactions lab (S1, 6AeBzkHLeBG), v3 realism: what the loads ARE (manual images 13, 14, 15).
   - Point loads P1, P2: pallets of 50 kg cement bags on the floor over the beam, one bag about 0.49 kN, so 20 kN is about
     one full pallet of 40 bags (the characteristic load: a factor does not add cement). The red arrow lands on the stack.
   - Dead line load Gk: the slab with its screed and floor tiles, and stacks of clay bricks on it (image 14).
   - Imposed line load Qk: real people and furniture (Rocketbox, Poly Haven) via V3W.liveLoad, more with a larger Qk.
   - The floor strip and everything on it ride the beam when it sags (Test and the bending failure).
   - Supports: a steel pin bearing at A and a roller bearing at B on the column heads (design.js V2X.bearing).
   Pure part (window.S1Plan, node tests fix/v3/s1loads.test.mjs): stackPlan(kN). Without V3W the v2 look stays. */
(function (root) {
  'use strict';
  var BAG_KN = 50 * 9.81 / 1000, PER_LAYER = 4, MAX_LAYERS = 14, LAYER = 0.12, PALLET = 0.14;
  var SPOTS = { 1: [[0, 0]], 2: [[0, 0], [0, -0.85]], 3: [[-0.62, 0], [0.62, 0], [0, -0.85]], 4: [[-0.62, 0], [0.62, 0], [-0.62, -0.85], [0.62, -0.85]] };
  /** kN -> { bags, stacks: [{ dx, dz, bags, layers }], height } (one bag 0.49 kN, 4 bags a layer, at most 4 stacks) */
  function stackPlan(kN) {
    var bags = kN > 0 ? Math.max(1, Math.round(kN / BAG_KN)) : 0, layers = Math.ceil(bags / PER_LAYER);
    if (!bags) return { bags: 0, stacks: [], height: 0 };
    var n = Math.min(4, Math.ceil(layers / MAX_LAYERS)), per = Math.ceil(bags / n), left = bags, out = [], hi = 0;
    SPOTS[n].forEach(function (s) { var b = Math.min(per, left); left -= b; var l = Math.ceil(b / PER_LAYER); hi = Math.max(hi, l); out.push({ dx: s[0], dz: s[1], bags: b, layers: l }); });
    return { bags: bags, stacks: out, height: PALLET + hi * LAYER };
  }
  /** Gk (kN/m) -> number of brick stacks on the strip; Qk (kN/m), span -> table sets and people standing */
  function bricksFor(gk) { return gk > 0 ? Math.max(1, Math.min(8, Math.round(gk / 2))) : 0; }
  function liveFor(qk, L) { return qk > 0 ? { sets: Math.max(1, Math.round(qk * L / 18)), standing: Math.max(1, Math.round(qk * L / 8)) } : { sets: 0, standing: 0 }; }
  var Plan = { BAG_KN: BAG_KN, stackPlan: stackPlan, bricksFor: bricksFor, liveFor: liveFor };
  root.S1Plan = Plan;
  if (!root.document) return;

  var S = root.__S1, W = root.V3W;
  if (!S) { console.error('v3loads.js: design.js missing'); return; }
  if (!W) { console.error('v3loads.js: _v3/world/v3world.js missing, the v2 look stays'); return; }
  var R = S.R, U = S.U, G = S.geo, X = S.X0, st = S.st, ui = S.ui;
  var XB = 3.6, SLAB = 0.15, FIN = 0.055, ZB = -G.B / 2; // strip depth behind the beam, slab, screed + tiles; the beam's back face
  var V = function (x, y, z) { return new R.Vector3(x, y, z); };
  var gL = new R.Group(); gL.name = 'v3loads'; gL.userData.v2 = true; S.groups.root.add(gL);

  // ---------- canvas textures (made once)
  function canvasTex(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new R.CanvasTexture(c); t.wrapS = t.wrapT = R.RepeatWrapping; t.colorSpace = R.SRGBColorSpace; t.anisotropy = 8; return t; }
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function noise(x, w, h, a, seed) { var r = rnd(seed), im = x.getImageData(0, 0, w, h), d = im.data; for (var i = 0; i < d.length; i += 4) { var n = (r() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0); }
  var BRICK = canvasTex(256, 256, function (x, w, h) { // 4 bricks x 8 courses, stretcher bond, 10 mm mortar
    x.fillStyle = '#a9a196'; x.fillRect(0, 0, w, h); var r = rnd(3), bw = w / 4, bh = h / 8;
    for (var row = 0; row < 8; row++) for (var c = -1; c < 5; c++) {
      var ox = c * bw + (row % 2 ? bw / 2 : 0), k = r(); x.fillStyle = 'rgb(' + Math.round(150 + k * 40) + ',' + Math.round(70 + k * 25) + ',' + Math.round(48 + k * 16) + ')';
      x.fillRect(ox + 3, row * bh + 3, bw - 6, bh - 6);
    }
    noise(x, w, h, 26, 5);
  });
  var TILE = canvasTex(256, 256, function (x, w, h) { // 4 x 4 grey ceramic tiles, grout lines
    x.fillStyle = '#8f8a82'; x.fillRect(0, 0, w, h); var r = rnd(9), t = w / 4;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var k = r() * 10; x.fillStyle = 'rgb(' + Math.round(206 + k) + ',' + Math.round(201 + k) + ',' + Math.round(192 + k) + ')'; x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); }
    noise(x, w, h, 10, 11);
  });
  var BAG = canvasTex(128, 128, function (x, w, h) { // grey paper cement bag with a printed band
    x.fillStyle = '#c8c2b4'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f4a7a'; x.fillRect(0, h * 0.38, w, h * 0.16); x.fillStyle = '#b8402e'; x.fillRect(0, h * 0.56, w, h * 0.05); noise(x, w, h, 18, 13);
  });
  var M = {
    brick: new R.MeshStandardMaterial({ map: BRICK, roughness: 0.92 }),
    tile: new R.MeshStandardMaterial({ map: TILE, roughness: 0.45 }),
    screed: W.mat.soil('blinding'),
    slab: W.mat.concrete({ marks: 'none', tone: 1.42, key: 's1slab' }),
    bag: new R.MeshStandardMaterial({ map: BAG, roughness: 0.95 }),
    wood: new R.MeshStandardMaterial({ color: 0x9b7650, roughness: 0.9 }),
    carton: new R.MeshStandardMaterial({ color: 0xb59a74, roughness: 0.95 })
  };
  try { new R.TextureLoader().load('tex/wood.jpg', function (t) { t.colorSpace = R.SRGBColorSpace; M.wood.map = t; M.wood.color.set(0xffffff); M.wood.needsUpdate = true; U.dirty = true; }); } catch (e) { /* plain wood colour */ }

  // ---------- geometry helpers
  var own = []; // geometries we made (disposed on rebuild); model geometry is never ours
  function geo(g) { own.push(g); return g; }
  function boxMesh(w, h, d, m, x, y, z, segX) { var g = geo(new R.BoxGeometry(w, h, d, segX || 1, 1, 1)); var o = new R.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
  var bagGeo = (function () { // a filled paper bag: a pillowed box 0.58 x 0.12 x 0.39 m
    var g = new R.BoxGeometry(0.58, 0.12, 0.39, 6, 3, 5), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i) / 0.29, y = p.getY(i) / 0.06, z = p.getZ(i) / 0.195, f = 1 - 0.1 * y * y;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * (1 - 0.32 * (x * x * 0.6 + z * z * 0.8)), p.getZ(i) * f); }
    g.computeVertexNormals(); return g;
  })();
  function pallet(g, w, d) { // timber pallet: three runners and five deck boards
    [-1, 0, 1].forEach(function (k) { g.add(boxMesh(w, 0.1, 0.09, M.wood, 0, 0.05, k * (d / 2 - 0.045))); });
    for (var i = 0; i < 5; i++) g.add(boxMesh(0.12, 0.025, d, M.wood, -w / 2 + 0.06 + i * (w - 0.12) / 4, 0.1125, 0));
  }

  // ---------- riding the beam: every mesh with userData.base bends with the beam; every holder with userData.y0 rides it
  var rideKey = '';
  function dy(xw) { var L = st.L, x = xw - X(0), f = S.shape(); return x <= 0 || x >= L ? 0 : -ui.sag * f(x / L); }
  function ride(force) {
    var k = ui.sag.toFixed(4) + '|' + st.L + '|' + (S.shape() && S.shape().toString().length) + '|' + gL.children.length + '|' + (ui.res && ui.res.Mmax);
    if (!force && k === rideKey) return; rideKey = k;
    gL.traverse(function (o) {
      if (o.isMesh && o.userData.base) { var p = o.geometry.attributes.position, b = o.userData.base; for (var i = 0; i < p.count; i++) p.setY(i, b[3 * i + 1] + dy(o.position.x + b[3 * i])); p.needsUpdate = true; o.geometry.computeBoundingSphere(); }
      else if (o.userData.y0 !== undefined) o.position.y = o.userData.y0 + dy(o.position.x);
    });
    U.dirty = true;
  }
  function flex(m) { m.userData.base = Float32Array.from(m.geometry.attributes.position.array); return m; }

  // ---------- the floor strip: slab behind the beam, its finishes when Gk is on, brick stacks
  var gFloor = new R.Group(), gPts = new R.Group(), gLive = null; gL.add(gFloor, gPts);
  var floorKey = '';
  function buildFloor() {
    var L = st.L, gk = st.gk, k = L + '|' + gk; if (k === floorKey) return; floorKey = k;
    gFloor.children.slice().forEach(function (o) { gFloor.remove(o); });
    var x0 = X(0) - 0.3, x1 = X(L) + 0.3, w = x1 - x0, cx = (x0 + x1) / 2, seg = Math.max(24, Math.round(w * 8));
    var slab = boxMesh(w, SLAB, XB, M.slab, cx, G.TOP - SLAB / 2, ZB - XB / 2, seg); slab.userData.v3 = 'slab'; gFloor.add(flex(slab));
    if (gk > 0) { // dead load: screed and tiles on the slab, stacks of bricks and tile cartons on the floor (image 14)
      var sc = boxMesh(w - 0.02, FIN - 0.012, XB - 0.02, M.screed, cx, G.TOP + (FIN - 0.012) / 2, ZB - XB / 2, seg); gFloor.add(flex(sc));
      var tl = boxMesh(w - 0.03, 0.012, XB - 0.03, M.tile.clone(), cx, G.TOP + FIN - 0.006, ZB - XB / 2, seg);
      tl.material.map = TILE.clone(); tl.material.map.needsUpdate = true; tl.material.map.repeat.set(w / 1.6, XB / 1.6); tl.userData.v3 = 'tiles'; gFloor.add(flex(tl));
      var n = Plan.bricksFor(gk);
      for (var i = 0; i < n; i++) {
        var xb = X(L * (i + 0.5) / n), h = i % 3 === 2 ? 0.42 : 0.72, hold = new R.Group(), brick = i % 3 !== 2;
        hold.position.set(xb, G.TOP + FIN, ZB - 0.62); hold.userData.y0 = G.TOP + FIN; hold.userData.v3 = brick ? 'bricks' : 'tiles';
        pallet(hold, 0.9, 0.9);
        var b = boxMesh(0.86, h, 0.86, brick ? M.brick : M.carton, 0, 0.125 + h / 2, 0); if (brick) { b.material = M.brick.clone(); b.material.map = BRICK.clone(); b.material.map.needsUpdate = true; b.material.map.repeat.set(0.86 / 0.92, h / 0.68); }
        hold.add(b); gFloor.add(hold);
      }
    }
    ride(true);
  }

  // ---------- imposed load: people and furniture on the strip (async models)
  var liveKey = '', liveT = 0, liveN = 0;
  function buildLive() {
    var L = st.L, qk = st.qk, gk = st.gk, k = st.task + '|' + L + '|' + qk + '|' + gk; if (k === liveKey) return;
    clearTimeout(liveT); liveT = setTimeout(function () {
      liveKey = k; var my = ++liveN;
      if (gLive) { gL.remove(gLive); gLive = null; }
      if (!(qk > 0)) { U.dirty = true; return; }
      var lf = Plan.liveFor(qk, L), nB = Plan.bricksFor(gk), avoid = [];
      for (var i = 0; i < nB; i++) { var xb = X(L * (i + 0.5) / nB); avoid.push({ x0: xb - 0.55, x1: xb + 0.55, z0: ZB - 1.1, z1: ZB - 0.1 }); }
      var host = new R.Group(); host.userData.v2 = true;
      gLive = host; gL.add(host);
      W.liveLoad(host, { x0: X(0) + 0.35, x1: X(L) - 0.35, z0: ZB - XB + 0.1, z1: ZB - 0.15, y: G.TOP + (gk > 0 ? FIN : 0) }, 0.5, { seed: 31 + Math.round(L * 2), sets: lf.sets, standing: lf.standing, avoid: avoid })
        .then(function (g) { if (my !== liveN) return; g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); ride(true); })
        .catch(function (e) { console.error('v3loads liveLoad', e); });
    }, 350);
  }
  // each piece of furniture and each person rides the beam (pieces arrive one by one)
  function liveHolders() { if (!gLive) return; gLive.children.forEach(function (c) { c.children.forEach(function (o) { if (o.userData.y0 === undefined) o.userData.y0 = o.position.y; }); }); }

  // ---------- point loads: pallets of cement bags
  var ptKey = '', boxes = {};
  function buildPoints() {
    var k = [st.L, st.p1, st.a1, st.p2, st.a2].join('|'); if (k === ptKey) return; ptKey = k;
    gPts.children.slice().forEach(function (o) { gPts.remove(o); o.traverse(function (q) { if (q.isInstancedMesh) q.dispose(); }); }); boxes = {};
    [['p1', st.p1, st.a1], ['p2', st.p2, st.a2]].forEach(function (q, qi) {
      var pl = stackPlan(q[1]); if (!pl.bags) return;
      var hold = new R.Group(), x = X(Math.min(q[2], st.L)), zc = G.B / 2 - 0.42; // front of the stack flush with the beam's face
      hold.position.set(x, G.TOP, zc); hold.userData.y0 = G.TOP; hold.userData.v3 = 'cement ' + q[0]; hold.userData.bags = pl.bags;
      var r = rnd(7 + qi * 13), im = new R.InstancedMesh(bagGeo, M.bag, pl.bags), d = new R.Object3D(), c = new R.Color(), n = 0;
      im.castShadow = im.receiveShadow = true;
      pl.stacks.forEach(function (s) {
        var sg = new R.Group(); sg.position.set(s.dx, 0, s.dz); pallet(sg, 1.2, 0.8); hold.add(sg);
        for (var b = 0; b < s.bags; b++) {
          var L2 = Math.floor(b / PER_LAYER), j = b % PER_LAYER, bx = j < 2 ? -0.3 : 0.3, bz = j % 2 ? 0.2 : -0.2; // 2 x 2 bags a layer
          d.position.set(s.dx + bx + (r() - 0.5) * 0.025, PALLET + LAYER * (L2 + 0.5), s.dz + bz + (r() - 0.5) * 0.025);
          d.rotation.set(0, (r() - 0.5) * 0.07, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix);
          var t = 0.92 + r() * 0.12; im.setColorAt(n, c.setRGB(t, t, t)); n++;
        }
      });
      im.count = n; hold.add(im); gPts.add(hold);
      boxes[q[0]] = { x: x, zc: zc, plan: pl };
    });
    ride(true);
  }
  // the arrow of a point load lands on top of its stack (design.js drawLoads)
  S.X.loadTop = function (p, wTop) { var b = boxes[p.id]; return b ? G.TOP + b.plan.height + 0.04 : wTop; };

  // ---------- supports: a steel pin bearing (A) and a roller bearing (B) on the column heads (images 06, 07: types of supports)
  S.X.bearing = function (g, x, kind) {
    var m = (S.v2.look && S.v2.look.MAT && S.v2.look.MAT.bearing) || new R.MeshStandardMaterial({ color: 0x6d737a, roughness: 0.45, metalness: 0.7 }), P = G.PIER, SOF = G.SOF;
    function bx(w, h, d, y, dx, dz) { var o = new R.Mesh(new R.BoxGeometry(w, h, d), m); o.position.set(x + (dx || 0), y, dz || 0); o.castShadow = o.receiveShadow = true; o.userData.v3 = kind; g.add(o); return o; }
    function cyl(r, len, y, dx) { var o = new R.Mesh(new R.CylinderGeometry(r, r, len, 20), m); o.rotation.x = Math.PI / 2; o.position.set(x + (dx || 0), y, 0); o.castShadow = true; o.userData.v3 = kind; g.add(o); return o; }
    bx(0.46, 0.03, 0.40, P + 0.015);                                                   // masonry plate on the column head
    [[-0.19, -0.16], [0.19, -0.16], [-0.19, 0.16], [0.19, 0.16]].forEach(function (q) { // anchor bolts and nuts
      var b = new R.Mesh(new R.CylinderGeometry(0.011, 0.011, 0.05, 8), m); b.position.set(x + q[0], P + 0.045, q[1]); g.add(b);
      var n = new R.Mesh(new R.CylinderGeometry(0.022, 0.022, 0.018, 6), m); n.position.set(x + q[0], P + 0.039, q[1]); g.add(n); });
    if (kind === 'pin') { // a knuckle on a pin between two cheek plates: turns, does not slide
      bx(0.30, 0.04, 0.34, P + 0.05);
      [-0.135, 0.135].forEach(function (z) { bx(0.17, 0.10, 0.03, P + 0.12, 0, z); });
      cyl(0.03, 0.34, P + 0.135); [-0.18, 0.18].forEach(function (z) { var e = new R.Mesh(new R.CylinderGeometry(0.042, 0.042, 0.02, 6), m); e.rotation.x = Math.PI / 2; e.position.set(x, P + 0.135, z); g.add(e); });
      cyl(0.07, 0.22, P + 0.135); bx(0.14, 0.05, 0.22, SOF - 0.055);
    } else { // three rollers between two plates: turns and slides along the beam
      [-0.11, 0, 0.11].forEach(function (dx) { cyl(0.048, 0.34, P + 0.078, dx); });
      [-0.19, 0.19].forEach(function (z) { bx(0.42, 0.022, 0.02, P + 0.041, 0, z); });
      bx(0.40, 0.035, 0.36, P + 0.1435);
    }
    bx(0.34, SOF - (P + 0.161) - 0.0, 0.32, (SOF + P + 0.161) / 2);                        // sole plate under the beam
  };

  // ---------- keep in step with the lab
  function sync() { try { buildFloor(); buildPoints(); buildLive(); } catch (e) { console.error('v3loads', e); } }
  S.on('draw', sync); S.on('rebuild', function () { floorKey = ''; ptKey = ''; sync(); });
  (function loop() { try { liveHolders(); ride(false); } catch (e) { console.error('v3loads ride', e); } requestAnimationFrame(loop); })();
  setTimeout(function () { try { W.preload && W.preload(); } catch (e) { /* idle warm up only */ } }, 2500);

  S.v3loads = {
    box: function (id) { // the stack of a point load (for the green target), world box
      var h = gPts.children.filter(function (o) { return o.userData.v3 === 'cement ' + id; })[0]; if (!h) return null;
      h.updateMatrixWorld(true); return new R.Box3().setFromObject(h);
    },
    info: function () {
      var lg = gLive && gLive.children[0], live = lg ? lg.userData.live || null : null, pts = {}; gPts.children.forEach(function (h) { pts[h.userData.v3] = h.userData.bags; });
      return { live: live, points: pts, bricks: gFloor.children.filter(function (o) { return o.userData.v3 === 'bricks'; }).length,
        tiles: gFloor.children.some(function (o) { return o.userData.v3 === 'tiles'; }), slab: gFloor.children.some(function (o) { return o.userData.v3 === 'slab'; }) };
    },
    group: gL, plan: Plan
  };
  S.X.reactR = 0.05; // the reactions push back: thick arrows up into the bearings
  S.ui.builtL = -1; S.req();
})(typeof window !== 'undefined' ? window : this);

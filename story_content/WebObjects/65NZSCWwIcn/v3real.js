/* BDCBD501 whole building lab (S6, 65NZSCWwIcn): v3 realism with the shared library _v3/world/v3world.js (V3W).
   Owner brief 23 Nov and SPEC-v3 section 4, images 13 to 15: a real three storey RC frame on its footings in real soil.
   - Concrete: every member in real cast concrete (columns and beams with formwork board marks, slabs and footings with
     pour lines), the blinding in lean concrete.
   - Ground: an open excavation with rough battered soil walls and an uneven floor showing the soil section (topsoil,
     clay, gravelly layer), never white; the engine's see through soil blocks are hidden.
   - Dead load made visible: brick infill walls on the back and the right side of every upper storey, floor tiles.
   - Live load made visible: classroom furniture and lifelike people on every floor (V3W.liveLoad), loaded in the
     background once lab.start() has run (window.__live) and a frame has drawn, rebuilt only when the storeys or bays change.
   - While a failure shows (a member deforms) and in See inside the walls, tiles, people and furniture step aside; the
     next redraw brings them back.
   Uses only window.__S6 and window.V3W; without V3W the v2 look stays. */
(function () {
  'use strict';
  var S = window.__S6, W = window.V3W;
  if (!S || !W) { console.warn('v3real.js: design.js or V3W missing, the v2 look stays'); return; }
  var R = S.R, U = S.U, st = S.st, ui = S.ui, M = S.M, FD = S.FD;
  var ENG = (window.__eng && window.__eng.sim) || {};

  // ---------- materials
  var CON = { col: W.mat.concrete({ marks: 'boards', key: 's6col' }), beam: W.mat.concrete({ marks: 'boards', key: 's6beam' }),
    slab: W.mat.concrete({ marks: 'pour', key: 's6slab' }), foot: W.mat.concrete({ marks: 'pour', key: 's6foot' }) };
  var BLIND = W.mat.soil('blinding');
  function canvasTex(w, h, draw, rx, ry) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new R.CanvasTexture(c); t.wrapS = t.wrapT = R.RepeatWrapping; t.colorSpace = R.SRGBColorSpace; t.anisotropy = 8;
    t.userData = { rx: rx, ry: ry }; return t;
  }
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  // fired clay bricks, 215 x 65 mm with 10 mm mortar joints, stretcher bond: the canvas is 0.9 m x 0.9 m of wall
  var BRICK = canvasTex(512, 512, function (x, w, h) {
    var r = rnd(11), bw = w / 4, ch = h / 12;
    x.fillStyle = '#a49a8c'; x.fillRect(0, 0, w, h); // mortar
    for (var row = 0; row < 12; row++) for (var k = -1; k < 5; k++) {
      var x0 = k * bw + (row % 2 ? bw / 2 : 0), y0 = row * ch, t = r();
      var R0 = 150 + t * 45, G0 = 78 + t * 28 + r() * 8, B0 = 52 + t * 18;
      x.fillStyle = 'rgb(' + R0.toFixed(0) + ',' + G0.toFixed(0) + ',' + B0.toFixed(0) + ')';
      x.fillRect(x0 + 2.5, y0 + 2.5, bw - 5, ch - 5);
      for (var q = 0; q < 26; q++) { var g = r(); x.fillStyle = 'rgba(' + (g < 0.5 ? '60,30,20' : '230,200,170') + ',' + (0.08 + r() * 0.12).toFixed(2) + ')'; x.fillRect(x0 + 3 + r() * (bw - 8), y0 + 3 + r() * (ch - 8), 1 + r() * 4, 1 + r() * 2); }
    }
  }, 0.9, 0.9);
  // ceramic floor tiles 400 x 400 mm, light grey beige with dark joints: the canvas is 0.8 m x 0.8 m
  var TILE = canvasTex(512, 512, function (x, w, h) {
    var r = rnd(5), s = w / 2;
    x.fillStyle = '#6f6a63'; x.fillRect(0, 0, w, h);
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
      var t = r(); x.fillStyle = 'rgb(' + (196 + t * 14).toFixed(0) + ',' + (190 + t * 12).toFixed(0) + ',' + (178 + t * 10).toFixed(0) + ')';
      x.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      for (var q = 0; q < 160; q++) { x.fillStyle = 'rgba(120,110,100,' + (0.05 + r() * 0.1).toFixed(2) + ')'; x.fillRect(i * s + 3 + r() * (s - 6), j * s + 3 + r() * (s - 6), 1 + r() * 2, 1 + r() * 2); }
    }
  }, 0.8, 0.8);
  var MBRICK = new R.MeshStandardMaterial({ map: BRICK, roughness: 0.92, metalness: 0 });
  var MTILE = new R.MeshStandardMaterial({ map: TILE, roughness: 0.45, metalness: 0 });
  function boxUV(g, w, h, d, tex) { // a box whose faces show the texture at its real size (the canvas covers rx x ry metres)
    var uv = g.attributes.uv, rx = tex.userData.rx, ry = tex.userData.ry, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / rx, uv.getY(i) * dims[f][1] / ry); }
    uv.needsUpdate = true; return g;
  }

  // ---------- members: real concrete (after every build; See inside keeps its own swap in v2look.js)
  function restyle() {
    (S.defs ? S.defs() : []).forEach(function (m) {
      var p = m.userData.part, mat = p ? CON[p] : (m.material === M.blind ? BLIND : null);
      if (!mat) return;
      if (m.userData.solidMat) m.userData.solidMat = mat; else m.material = mat;
    });
  }

  // ---------- ground: the excavation in real soil (the engine's hole is x -1.8 .. 13.8, z -3.6 .. 7.8)
  var HOLE = (U.cfg && U.cfg.hole) || [-1.8, 13.8, -3.6, 7.8];
  var pit = null, pitFloor = null;
  function buildPit() {
    var soil = ENG.groups && ENG.groups.soil;
    if (soil) soil.children.forEach(function (m) { if (m.isMesh && m.geometry && m.geometry.type === 'BoxGeometry') m.visible = false; }); // the see through blocks
    pit = W.pit({ x0: HOLE[0], x1: HOLE[1], z0: HOLE[2], z1: HOLE[3], y0: -FD - 0.07, y1: 0, sides: 'lrbf', batter: 0.14, rough: 0.1, seed: 61, material: W.mat.strata({ key: 's6pit' }) });
    pit.traverse(function (o) { if (o.isMesh) { o.userData.v2soil = true; if (o.userData.v3 === 'pitfloor') pitFloor = o; } });
    var pm = W.mat.strata({ key: 's6pit' }); if (pm.emissive) pm.emissive.setHex(0x2e271f); // the cut faces stand in the rim's shadow: lit by the open pit, never black
    U.G.add(pit);
  }

  // ---------- loads made visible: walls and tiles (dead), people and furniture (live)
  var life = new R.Group(); life.name = 'v3life'; life.userData.v2 = true; U.G.add(life);
  var dead = new R.Group(), live = new R.Group(); life.add(dead); life.add(live);
  var lifeKey = '', own = [], liveJob = 0;
  function clearDead() { own.forEach(function (g) { g.dispose(); }); own = []; while (dead.children.length) dead.remove(dead.children[0]); }
  function wall(x0, x1, z0, z1, y0, y1) {
    var w = x1 - x0, h = y1 - y0, d = z1 - z0, g = boxUV(new R.BoxGeometry(w, h, d), w, h, d, BRICK); own.push(g);
    var m = new R.Mesh(g, MBRICK); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; m.userData.v3 = 'brick'; dead.add(m);
  }
  function buildDead() {
    clearDead();
    var n = st.n, c = st.c / 1000, D = st.D / 1000, T = 0.2, xs = [0, 1, 2, 3].map(function (i) { return S.gx(i); }), zs = [0, 1, 2].map(function (j) { return S.gz(j); });
    for (var k = 1; k < n; k++) { // the floor of level k carries tiles and the walls of the storey above it
      var y = S.lvY(k), top = S.lvY(k + 1) - D;
      var tg = new R.BoxGeometry(xs[3] - xs[0] + 0.15, 0.025, zs[2] - zs[0] + 0.15); boxUV(tg, xs[3] - xs[0] + 0.15, 0.025, zs[2] - zs[0] + 0.15, TILE); own.push(tg);
      var tm = new R.Mesh(tg, MTILE); tm.position.set((xs[0] + xs[3]) / 2, y + 0.0125, (zs[0] + zs[2]) / 2); tm.receiveShadow = true; tm.userData.v3 = 'tiles'; dead.add(tm);
      for (var i = 0; i < 3; i++) wall(xs[i] + c / 2, xs[i + 1] - c / 2, zs[2] - T / 2, zs[2] + T / 2, y + 0.025, top); // back wall
      for (var j = 0; j < 2; j++) wall(xs[3] - T / 2, xs[3] + T / 2, zs[j] + c / 2, zs[j + 1] - c / 2, y + 0.025, top); // right side wall
    }
  }
  function buildLive() {
    var job = ++liveJob;
    while (live.children.length) live.remove(live.children[0]); // clones share the cached model geometry: nothing to dispose
    var n = st.n, list = [];
    for (var k = 1; k < n; k++) for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) list.push([k, i, j]);
    list.forEach(function (q, idx) {
      var k = q[0], i = q[1], j = q[2], m = 0.45;
      var rect = { x0: S.gx(i) + m, x1: S.gx(i + 1) - m, z0: S.gz(j) + m, z1: S.gz(j + 1) - m, y: S.lvY(k) + 0.025 };
      var hold = new R.Group(); live.add(hold);
      W.liveLoad(hold, rect, 0.25, { // 0.25: tables, chairs and people, no storage shelves (they read as a store room)
        seed: 100 + 17 * idx, sets: 2, standing: (i + j + k) % 2 ? 1 : 2 }).then(function () { if (job !== liveJob) return; U.dirty = true; })
        .catch(function (e) { console.warn('v3real.js live load', e); });
    });
  }
  var started = false; // SPEC 5: people and furniture load in the background, after lab.start() and its first frame
  function sync() {
    var key = [st.n, st.a, st.b].join('|');
    buildDead(); // tiles follow the beam depth and the column size
    if (started && key !== lifeKey) { lifeKey = key; buildLive(); }
    show();
  }
  var stepAside = false;
  function show() { var on = !stepAside && !st.eye; if (life.visible !== on) { life.visible = on; U.dirty = true; } }

  // ---------- hooks
  S.on('build', function () { restyle(); });
  S.on('draw', function () { stepAside = false; if (pitFloor) pitFloor.visible = true; sync(); });
  S.on('eye', function () { show(); });
  var fail0 = S.X.fail; // a failure deforms members: the loads step aside; the soil event builds its own earth section
  if (fail0) S.X.fail = function (cause) { stepAside = true; show(); if (pitFloor && cause === 'soil') pitFloor.visible = false; return fail0.apply(this, arguments); };
  setInterval(show, 300); // See inside toggles without a redraw

  buildPit(); restyle(); sync(); U.dirty = true;
  function afterStart(f) { if (window.__live) return f(); var t = setInterval(function () { if (window.__live) { clearInterval(t); f(); } }, 200); }
  function idle(f) { requestAnimationFrame(function () { requestAnimationFrame(function () { (window.requestIdleCallback || function (g) { setTimeout(g, 60); })(f, { timeout: 1500 }); }); }); }
  afterStart(function () { idle(function () {
    started = true; sync(); U.dirty = true;
    if (W.preload) W.preload({ textures: ['conc_cast', 'conc_boards', 'conc_pour', 'soil_topsoil', 'soil_wall', 'soil_gravelly', 'steel_rust'] });
  }); });
  S.v3real = { life: life, dead: dead, live: live, pit: function () { return pit; }, restyle: restyle, sync: sync };
})();

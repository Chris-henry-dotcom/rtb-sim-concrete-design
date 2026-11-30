/* BDCBD501 S5 soil and footing lab v2: building, storeys, ground cut, our column, camera (V2-09). Seam file
   (fix/BRIEF-v2-cdlab.md section 3, roll-out of the S4 pattern). Loaded after design.js; uses only window.__S5.
   Our ground floor column stands on its pad footing in the ground. The pit of the engine's site is backfilled behind
   the plane of the column (z < 0) so the soil reads as a clean cut through the ground, with the footing and the column
   foot in front of the cut. Above the ground: our column up to the first floor in real concrete, and the building
   above ghosted (light, low contrast, no labels): floor slabs at every level (storey height 3.5 m: the drawing's value,
   typical, to confirm), beams with break ends, the columns above ours and neighbouring columns on a 4.5 m grid.
   Level markers (triangle + level) beside the column: ground floor +0.000, floors above, the footing underside. */
(function () {
  'use strict';
  var S5 = window.__S5; if (!S5) { console.error('v2scene.js: design.js missing'); return; }
  S5.v2 = S5.v2 || {}; S5.v2.scene = S5.v2.scene || {};
  var U = S5.U, R = S5.R, E = S5.E, st = S5.st, ui = S5.ui, G = S5.G, FB = S5.FB, SIM = S5.S;
  var W = window.V3W || null, REAL = !!W; // v3: the shared realism library (_v3/world/v3world.js); without it the v2 look stays
  var SH = 3.5, GRID = 4.5, OUT = 1.3, FRONT = 1.6, SL = 0.15, BH = 0.45, BW = 0.25; // m (typical, to confirm)
  var root = new R.Group(); root.name = 'v2scene'; U.G.add(root);
  var fill = new R.Group(); fill.name = 'v2fill'; U.G.add(fill);
  var colG = new R.Group(); colG.name = 'v2col'; colG.userData.v2 = true; // our column: lives in the engine's column group
  var padG = new R.Group(); padG.name = 'v2pad'; padG.userData.v2 = true; // our pad: lives in the engine's footing group

  // ---- materials (v2look.js replaces the concrete and soil materials when it loads)
  function ghostMat(col, op) { return new R.MeshStandardMaterial({ color: col, roughness: 0.9, metalness: 0, transparent: true, opacity: op, depthWrite: false }); }
  var MG = {
    col: ghostMat(0xe3e7ec, 0.34), beam: ghostMat(0xe3e7ec, 0.3), slab: ghostMat(0xe9ecf0, 0.26), gnd: ghostMat(0xd9dcdf, 0.3),
    edge: new R.LineBasicMaterial({ color: 0xa7afb8, transparent: true, opacity: 0.32, depthWrite: false }),
    brk: new R.LineBasicMaterial({ color: 0x7d8792, transparent: true, opacity: 0.8, depthWrite: false })
  };
  var MAT = S5.v2.MAT = S5.v2.MAT || {
    conc: new R.MeshStandardMaterial({ color: 0xc9c6c0, roughness: 0.92 }),
    soil: new R.MeshStandardMaterial({ color: 0x6f6252, roughness: 1 }),
    soilCut: new R.MeshStandardMaterial({ color: 0x7a6c5a, roughness: 1 }),
    blind: new R.MeshStandardMaterial({ color: 0x9a968e, roughness: 1 })
  };
  var BOX = new R.BoxGeometry(1, 1, 1), EDG = new R.EdgesGeometry(BOX);
  // v3 (owner 23 Nov): the storeys above are a real concrete frame, not white glass. They cast no shadow on the pit.
  if (REAL) { MG.col = MG.beam = W.mat.concrete({ marks: 'boards', tone: 1.42, key: 'ctx' }); MG.slab = MG.gnd = W.mat.concrete({ marks: 'none', tone: 1.42, key: 'ctxslab' }); MG.brk.opacity = 0.5; }
  var own = [];
  function box(parent, m, x0, x1, y0, y1, z0, z1, ro, edges) {
    var o = new R.Mesh(BOX, m);
    o.scale.set(Math.max(1e-3, x1 - x0), Math.max(1e-3, y1 - y0), Math.max(1e-3, z1 - z0));
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    o.renderOrder = ro || 0; parent.add(o);
    if (edges && !REAL) { var e = new R.LineSegments(EDG, edges); e.scale.copy(o.scale); e.position.copy(o.position); e.renderOrder = o.renderOrder + 1; parent.add(e); }
    return o;
  }
  function zig(pts) { var g = new R.BufferGeometry().setFromPoints(pts); own.push(g); var l = new R.Line(g, MG.brk); l.renderOrder = 4; root.add(l); return l; }
  function breakAt(cx, cy, cz, ux, uz, hh) {
    var P = [], n = 7;
    for (var i = 0; i <= n; i++) { var t = i / n, y = cy - hh * 1.15 + 2.3 * hh * t, s = (i === 3 ? 1 : i === 4 ? -1 : 0) * 0.09; P.push(new R.Vector3(cx + ux * s, y, cz + uz * s)); }
    zig(P);
  }
  function clear(g) { for (var i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]); }

  // ---- geometry of the current design
  var GI = null;
  function info() {
    var B = st.B, h = st.h / 1000, c = S5.task().col / 1000, n = Math.max(1, st.n), lv = [];
    for (var i = 0; i <= n; i++) lv.push(i * SH);
    var P = B > 2.4 ? SIM.pit[1] : SIM.pit[0]; // the engine's pit half width (design.js draw: k.pit)
    return { B: B, h: h, c: c, n: n, levels: lv, P: P, ft: FB + h, top: SH - BH };
  }
  // engine construction props that do not belong to a finished building: the pit fence, spoil heap and the ladder
  function hideProps() {
    U.G.children.forEach(function (g) {
      if (g === root || g === fill || Object.values(G).indexOf(g) >= 0 || g.userData.v2) return;
      if (g.userData.v2keep === undefined) {
        var b = new R.Box3().setFromObject(g);
        g.userData.v2keep = !(isFinite(b.min.x) && b.max.y < 1.3 && b.min.y > -1.6 && b.max.x - b.min.x < 8 && g.children.length < 60 && b.max.y > 0.2);
      }
      if (!g.userData.v2keep) g.visible = false;
    });
    if (G.yard) G.yard.visible = false;
    // the engine's storey load plate at the old column top (a loose group in the scene) and its pressure pills
    U.sc.children.forEach(function (g) {
      if (!g.isGroup || g === U.G || !g.children.length) return;
      var b = new R.Box3().setFromObject(g);
      if (isFinite(b.min.x) && b.min.y > 1.2 && b.max.y < 3.2 && Math.abs(b.min.x) < 1.2 && Math.abs(b.max.x) < 1.2) g.visible = false;
    });
    ['qL', 'qA'].forEach(function (id) { U.unlabel(id); });
  }
  // backfill behind the cut plane z = 0: every box avoids the footing and the column
  // v3 (owner 23 Nov, image 10): a real excavation. Rough battered soil walls at the left, right and back, open towards
  // the section plane z = B/2; loose backfill thrown in behind the footing; every cut face of the ground shows the soil
  // section (topsoil, clay, gravelly layer), and the layers dip under the footing when it settles (syncSoil).
  var pitOwn = [], colOwn = [];
  function buildPit(g) {
    pitOwn.forEach(function (x) { x.dispose(); }); pitOwn = [];
    var P = g.P, hb = g.B / 2, y0 = FB - 0.075, strata = W.mat.strata();
    var pit = W.pit({ x0: -P, x1: P, z0: -P, z1: hb, y0: y0 + 0.02, y1: 0, sides: 'lrb', batter: 0.16, rough: 0.11, seed: 7, material: strata, floor: false });
    var fg = W.patch(-P, P, -P, hb, y0 + 0.02, { amp: 0.02, seed: 27 }), fl = new R.Mesh(fg, strata); fl.receiveShadow = true; pit.add(fl);
    pit.traverse(function (o) { if (o.isMesh) { pitOwn.push(o.geometry); o.userData.v2soil = true; } });
    fill.add(pit);
    var hg = W.heap({ x0: -P - 0.05, x1: P + 0.05, z0: -P - 0.05, z1: -hb + 0.3, y0: y0, h: 0.95, slope: 'back', seed: 11 });
    var heap = new R.Mesh(hg, W.mat.soil('fill')); heap.receiveShadow = heap.castShadow = true; heap.userData.v3 = 'backfill'; heap.userData.v2soil = true; fill.add(heap); pitOwn.push(hg);
    restyleGround(); syncSoil();
  }
  function restyleGround() { // the engine's soil blocks (cut faces, pit, trench) and the rim round the pit
    var strata = W.mat.strata(), site = W.mat.soil('site');
    U.sc.traverse(function (o) {
      if (!o.isMesh || !o.userData || o.userData.part !== 'soil') return;
      if (!o.userData.v3soil) o.userData.v3soil = Array.isArray(o.material) ? 'block' : 'rim';
      o.material = o.userData.v3soil === 'block' ? strata : site;
    });
  }
  function syncSoil() { // settlement: the soil layers dip under the footing, the concrete texture travels with the pad
    if (!REAL || !GI) return;
    var s = (SIM.Vn && SIM.Vn.s) || 0, u = W.mat.strata().userData.u;
    u.uPad.value.set(0, GI.B / 2, S5.v2.soil ? 0 : s, FB - s); // v3: v2soil.js moves the soil itself, so no texture dip u.uCut.value.set(GI.B / 2, 0.075, 0.09, GI.h + 0.012);
    var cm = S5.v2.look && S5.v2.look.materials && S5.v2.look.materials.conc;
    if (cm) [cm.rc, cm.col, cm.semi].forEach(function (m) { if (m && m.userData.u && m.userData.u.uOff) m.userData.u.uOff.value.set(0, -s, 0); });
    W.mat.soil('blinding').userData.u.uOff.value.set(0, -s, 0);
  }
  if (REAL && SIM.place && !SIM.place.v3) { var place0 = SIM.place; SIM.place = function () { var r = place0.apply(this, arguments); try { syncSoil(); } catch (e) { console.error('v3 syncSoil', e); } return r; }; SIM.place.v3 = true; }
  function roughen(mesh, seed, o) { // imperfect cast concrete: the unit box becomes a slightly uneven block (same position and scale)
    var s = mesh.scale, p = mesh.position, g = W.castBlock(p.x - s.x / 2, p.x + s.x / 2, p.y - s.y / 2, p.y + s.y / 2, p.z - s.z / 2, p.z + s.z / 2, Object.assign({ seed: seed }, o || {}));
    g.translate(-p.x, -p.y, -p.z); g.scale(1 / s.x, 1 / s.y, 1 / s.z); g.computeVertexNormals(); mesh.geometry = g; colOwn.push(g);
  }
  function buildFill(g) {
    clear(fill);
    if (REAL) { buildPit(g); return; }
    var P = g.P, B = g.B, c = g.c, y0 = FB - 0.075, ft = g.ft, zb = -P, hb = B / 2, hc = c / 2, zf = B / 2;
    var m = MAT.soil;
    // the engine's site is cut at the pad's front face (z = B/2): below the pit floor and beyond the pit the section
    // face is that plane. Lower band (blinding to the footing top): beside the pad up to the same plane, so the pad's
    // front face sits flush in the soil section; behind the pad to the pit wall
    box(fill, m, -P, -hb, y0, ft, zb, zf); box(fill, m, hb, P, y0, ft, zb, zf); box(fill, m, -hb, hb, y0, ft, zb, -hb);
    // upper band (footing top to ground level): cut back to the column's plane (z = 0) so the pad top and the column
    // foot show
    box(fill, m, -P, -hc, ft, 0, zb, 0); box(fill, m, hc, P, ft, 0, zb, 0); box(fill, m, -hc, hc, ft, 0, zb, -hc);
    // blinding under the footing (75 mm)
    var bl = box(fill, MAT.blind, -hb - 0.05, hb + 0.05, y0, FB, -hb - 0.05, zf); bl.userData.v2blind = true;
    fill.children.forEach(function (o) { o.receiveShadow = true; o.userData.v2soil = true; });
  }
  var O = new R.Vector3();
  function host(grp, parent) { // our group in an engine group, positioned so its children are in world coordinates
    if (grp.parent !== parent) parent.add(grp);
    parent.updateMatrixWorld(true); grp.position.copy(parent.worldToLocal(O.set(0, 0, 0)));
  }
  function buildCol(g) {
    clear(colG); clear(padG);
    // the engine groups move with S.place (punching drop, settlement); our pad and column ride in them
    var col = S5.v2.scene.colMesh = box(colG, MAT.conc, -g.c / 2, g.c / 2, g.ft, g.top, -g.c / 2, g.c / 2);
    col.castShadow = col.receiveShadow = true; col.userData.v2part = 'column';
    var pad = S5.v2.scene.pad = box(padG, MAT.conc, -g.B / 2, g.B / 2, FB, g.ft, -g.B / 2, g.B / 2);
    pad.castShadow = pad.receiveShadow = true; pad.userData.v2part = 'pad';
    if (REAL) { // v3: imperfect cast concrete (uneven faces, wobbly chipped arrises) and a lean concrete blinding under the pad
      colOwn.forEach(function (x) { x.dispose(); }); colOwn = [];
      roughen(pad, 3, { cell: 0.14, amp: 0.005, round: 0.014 }); roughen(col, 4, { cell: 0.055, amp: 0.0015, round: 0.006 }); // fine cells: a coarse grid shows its diagonals as bands on a slim column
      var hb = g.B / 2, bg = W.castBlock(-hb - 0.06, hb + 0.06, FB - 0.075, FB, -hb - 0.06, hb, { cell: 0.2, amp: 0.004, round: 0.008, seed: 5 });
      var bl = new R.Mesh(bg, W.mat.soil('blinding')); bl.receiveShadow = true; bl.userData.v2blind = true; bl.userData.v3 = 'blinding'; padG.add(bl); colOwn.push(bg);
    }
    host(colG, G.column); host(padG, G.footing);
    G.column.children.forEach(function (o) { if (o !== colG) o.visible = false; });
    G.footing.children.forEach(function (o) { if (o !== padG && o !== S5.ins && !isAnc(o, G.column)) o.visible = false; else if (o !== padG && o !== S5.ins) hideExcept(o, G.column); });
  }
  function isAnc(o, t) { var f = false; o.traverse(function (x) { if (x === t) f = true; }); return f; }
  function hideExcept(o, keep) { // hide every engine mesh under o except the subtree `keep` (the column group)
    o.children.forEach(function (c) { if (c === keep) return; if (isAnc(c, keep)) hideExcept(c, keep); else c.visible = false; });
  }
  function buildGhost(g) {
    clear(root); own.forEach(function (x) { x.dispose(); }); own = [];
    var n = g.n, X0 = -GRID - OUT, X1 = GRID + OUT, Z0 = -GRID - OUT, Z1 = FRONT, c = g.c;
    var gx = [-GRID, 0, GRID], gz = [-GRID, 0];
    box(root, MG.gnd, X0, X1, -SL, 0.002, Z0, -g.P - 0.01, 1); // ground floor slab behind the cut (the cut stays clear)
    for (var k = 1; k <= n; k++) {
      var y = g.levels[k];
      box(root, MG.slab, X0, X1, y - SL, y, Z0, Z1, 1, MG.edge);
      gz.forEach(function (z) { box(root, MG.beam, X0, X1, y - BH, y - SL, z - BW / 2, z + BW / 2, 2, MG.edge); breakAt(X0, y - BH / 2, z, 0, 1, BH / 2); breakAt(X1, y - BH / 2, z, 0, 1, BH / 2); });
      gx.forEach(function (x) { box(root, MG.beam, x - BW / 2, x + BW / 2, y - BH, y - SL, Z0, Z1, 2, MG.edge); breakAt(x, y - BH / 2, Z1, 1, 0, BH / 2); breakAt(x, y - BH / 2, Z0, 1, 0, BH / 2); });
      [X0, X1].forEach(function (x) { breakAt(x, y - SL / 2, (Z0 + Z1) / 2, 0, 1, SL / 2); });
    }
    gx.forEach(function (x) {
      gz.forEach(function (z) {
        var ours = Math.abs(x) < 1e-6 && Math.abs(z) < 1e-6;
        for (var k = 0; k < n; k++) {
          if (ours && k === 0) continue; // our ground floor column is real (buildCol)
          var y0 = g.levels[k], y1 = g.levels[k + 1] - BH;
          box(root, MG.col, x - c / 2, x + c / 2, y0, y1, z - c / 2, z + c / 2, 2, MG.edge);
        }
      });
    });
    U.dirty = true;
  }
  // the load from the building above: one arrow beside our column, its length grows with the column load N
  // (review-v2-S4 M7: the load grows visibly with the storeys); no value on it (V2-03)
  var arrowG = new R.Group(); arrowG.name = 'v2load'; U.G.add(arrowG);
  var AM = new R.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });
  var ASH = new R.CylinderGeometry(0.022, 0.022, 1, 12), AHD = new R.ConeGeometry(0.065, 0.16, 16); AHD.rotateX(Math.PI);
  function buildArrow(g) {
    clear(arrowG);
    var N = (ui.res && ui.res.r && ui.res.r.N_kN) || 0, L = Math.max(0.35, Math.min(1.6, 0.25 + N / 1100));
    var x = g.c / 2 + 0.22, y0 = 0.35, sh = new R.Mesh(ASH, AM), hd = new R.Mesh(AHD, AM);
    sh.scale.y = L; sh.position.set(x, y0 + 0.16 + L / 2, g.c / 2); hd.position.set(x, y0 + 0.08, g.c / 2);
    arrowG.add(sh, hd); arrowG.visible = !ui.v2failed;
  }
  function build() {
    var g = GI = info();
    hideProps(); buildFill(g); buildCol(g); buildGhost(g); buildArrow(g); makeMarks();
    if (S5.v2.look && S5.v2.look.apply) S5.v2.look.apply();
  }

  // ---- level markers (DOM overlay, kind 'level')
  var stage = document.getElementById('stage') || document.body;
  var lay = document.createElement('div'); lay.id = 'v2scene-lv';
  lay.style.cssText = 'position:absolute;left:0;top:0;width:1600px;height:900px;pointer-events:none;z-index:7;overflow:hidden';
  stage.appendChild(lay);
  var css = document.createElement('style');
  css.textContent = '#v2scene-lv .lv{position:absolute;display:flex;align-items:center;gap:5px;font:700 12px/1 Inter,system-ui,sans-serif;' +
    'color:#0F2E5A;white-space:nowrap;transform:translate(0,-100%);padding:0 0 3px;opacity:.88;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff}' +
    '#v2scene-lv .lv svg{display:block;filter:drop-shadow(0 0 1.5px #fff)}' +
    '#v2scene-lv .lv i{position:absolute;left:0;bottom:0;width:58px;border-top:1.5px solid #0F2E5A;opacity:.55}';
  document.head.appendChild(css);
  var marks = [], camKey = '';
  function fmtLv(m) { return (m < -1e-9 ? '−' : '+') + Math.abs(m).toFixed(3); }
  function makeMarks() {
    var lv = GI ? GI.levels.concat([FB]) : [];
    while (marks.length > lv.length) lay.removeChild(marks.pop().el);
    while (marks.length < lv.length) {
      var el = document.createElement('div'); el.className = 'lv'; el.dataset.v2kind = 'level'; el.dataset.v2perm = '1';
      el.innerHTML = '<svg width="11" height="9" viewBox="0 0 11 9"><path d="M0.5 0.5h10L5.5 8.5z" fill="#0F2E5A"/></svg><span></span><i></i>';
      lay.appendChild(el); marks.push({ el: el });
    }
    marks.forEach(function (m, i) { m.y = lv[i]; m.under = i === lv.length - 1; m.el.querySelector('span').textContent = fmtLv(lv[i]); });
    camKey = '';
  }
  var V3 = new R.Vector3();
  function kScale() { return stage.getBoundingClientRect().width / 1600 || 1; }
  function toStage(x, y, z) {
    var cv = document.getElementById('cv'), r = cv.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = kScale();
    V3.set(x, y, z).project(U.cam);
    return { x: ((V3.x + 1) / 2 * r.width + r.left - s.left) / k, y: ((1 - V3.y) / 2 * r.height + r.top - s.top) / k, z: V3.z };
  }
  function place() {
    if (!GI || !U.cam) return;
    var key = U.cam.matrixWorld.elements.join(',') + '|' + U.cam.fov + '|' + marks.length + '|' + GI.B + '|' + GI.h + '|' + (S5.ui.v2hideLv ? 1 : 0);
    if (key === camKey) return; camKey = key;
    var sf = U.safe ? U.safe() : { x0: 0, y0: 0, x1: 1180, y1: 712 };
    marks.forEach(function (m) {
      // floor levels at the right of the column; the footing underside at the right of the pit, clear of the pad
      var xr = m.under ? GI.P + 0.35 : GI.c / 2 + 0.6, p = toStage(xr, m.y, m.under ? 0 : GI.c / 2), x = p.x + (m.under ? 4 : 26);
      var ok = !S5.ui.v2hideLv && p.z < 1 && x > sf.x0 && x + 70 < Math.min(sf.x1, 1180) && p.y > sf.y0 + 14 && p.y < sf.y1;
      m.el.style.display = ok ? '' : 'none';
      if (ok) { m.el.style.left = x.toFixed(1) + 'px'; m.el.style.top = p.y.toFixed(1) + 'px'; }
    });
  }
  (function loop() { try { place(); } catch (e) { /* keep looping */ } requestAnimationFrame(loop); })();

  // ---- camera: the footing and our column large in the free area; the first floor and the storey above in frame
  function shotSpec() { // STEER 21:46Z (S4): the next slab above shows near the top edge; R4: with 2 or more storeys the
    // camera rises and tilts so the floor and the columns above show, our footing and column stay the focus
    var B = st.B, P = Math.max(B / 2 + 0.25, 1.2);
    return { box: new R.Box3(new R.Vector3(-P, FB - 0.25, -B / 2), new R.Vector3(P, (st.n > 1 ? 2 * SH : SH) + 0.2, B / 2)), dir: st.n > 1 ? [0.4, 0.2, 0.9] : [0.4, 0.14, 0.9], fov: 30,
      focus: [G.footing, G.column, fill] };
  }
  S5.X.shot = shotSpec;
  var frameT = 0, lastKey = '';
  function reframe(ms) {
    var key = [st.B, st.n].join('|');
    if (key === lastKey) return; lastKey = key;
    clearTimeout(frameT); frameT = setTimeout(function () { if (!ui.busy) U.shot(shotSpec(), ms || 700); }, 250);
  }

  // ---- hooks
  S5.on('draw', function () { build(); reframe(); });
  S5.on('eye', function () { hideProps(); U.dirty = true; }); // the engine's See inside shows its load plate again
  Object.assign(S5.v2.scene = S5.v2.scene || {}, {
    info: function () { return GI; }, SH: SH, BH: BH, fill: fill, col: colG, root: root, reframe: function () { lastKey = ''; reframe(); },
    overlays: function () {
      var c = document.getElementById('cv').getBoundingClientRect(), out = [];
      marks.forEach(function (m) {
        if (m.el.style.display === 'none') return;
        var r = m.el.getBoundingClientRect();
        out.push({ text: m.el.textContent.trim(), rect: { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }, kind: 'level', permanent: true });
      });
      return out;
    },
    view: function () { return Promise.resolve(false); }
  });
  // design.js drew before this file loaded: take over now
  S5.X.declutter = true;
  S5.draw();
  U.shot(shotSpec(), 700);
})();

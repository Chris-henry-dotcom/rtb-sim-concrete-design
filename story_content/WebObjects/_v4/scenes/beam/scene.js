/* BDCBD501 v4, Unit 4, scene "Beam" (manual Topic 4.4, T L3640-L3764; task T L3906-L3907, image110; storyboard scene 12).
   Bending squeezes the top of a beam and pulls its bottom; the bottom bars take the pull, the stirrups hold the ends against
   shear (T L3694-L3699, L3764, L3658). The beam: 7 m span between two column heads, b 275, h 500 (d 450), gk 12, qk 8 kN/m,
   fcu 30, fy 500: w = 29.6 kN/m, M = 181.3 kNm, V = 103.6 kN (T L3714, L3719). Cover 25, T8 stirrups. 4 steps:
   1 watch: the split along the beam: the front half slides away; the cage stays: 4 T20 bottom, 2 T12 top, stirrups at 150,
     tie wire, cover blocks under the bottom bars. A slow pass along the cage (image106, image109).
   2 practice (Test only): the load comes on (five pallets of cement, stacked bag by bag); the beam sags (shown larger); the
     cut face shows the squeeze at the top and the pull at the bottom with a thin line between them; the bottom bars warm at
     mid span. Done when the event has played.
   3 practice: the bottom bars, number 2 to 5, size 12 to 25. Test passes when As >= 1077 mm2 (calc.js beamDesign) and the
     bars fit (209 mm inside the stirrups, gap = max(bar, 20 + 5)). Fail: cracks climb from the soffit at mid span, the bars
     there glow and stretch, the sag grows slowly, the cover spalls under them (a slow failure that warns).
   4 practice: the stirrups near the left support, 4 T20 fixed: size 8 or 10, spacing 100 to 350. Test passes when calc.js
     beamShearDesign(...).ok. Fail: one slanting crack shoots from the support toward the load, the stirrups it crosses snap
     open, the end drops: sudden, no warning.
   Rules: rules.js. QA: window.__v4scene.at(step, seconds), set3(n, dia), set4(dia, s). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'beam', V4 = window.V4, X = null;
  var L, R, W, S, P, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'Bottom bars take the pull. Top bars hold the cage. Stirrups tie it and take the shear.',
    s2: 'Load on. The top is squeezed, the bottom is pulled, most of all at mid span.',
    s3: 'Choose the bottom bars. Too little steel and the bars stretch, cracks open and the beam sags.',
    s4: 'Now the stirrups. Too far apart and a slanting crack breaks the beam near its support, without warning.'
  };
  var B = { x0: -3.65, x1: 3.65, y0: 2.6, h: 0.5, b: 0.275, cov: 0.025, half: 3.5 }; B.y1 = B.y0 + B.h; B.yc = B.y0 + B.h / 2;
  var MM = 0.001;

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function sagF(x) { return L.force.sag(x, B.half); }

  /* =====================================================================================================
     THE RIG: column heads, the beam split along its length, the cage, cover blocks, the load, the force skin
     ===================================================================================================== */
  function rig(g, key) {
    var o = { g: g, key: key, n: 4, dia: 20, link: 8, s: 0.15, sag: 0 };
    [-1, 1].forEach(function (sx, i) { g.add(P.pier(sx * B.half, B.y0, { seed: 41 + i, key: 'bcol' })); });
    o.pal = []; for (var i = 0; i < 5; i++) { var p = P.pallet({ seed: 3 + i }); p.position.set(-2.6 + i * 1.3, B.y1, 0); p.userData.x = p.position.x; p.stack(0); g.add(p); o.pal.push(p); }
    o.cg = new R.Group(); g.add(o.cg);
    var np = []; for (var j = 0; j < 48; j++) np.push([B.x0 + 0.3 + j * 6.7 / 48, 0, 0], [B.x0 + 0.3 + (j + 1) * 6.7 / 48, 0, 0]);
    o.na = P.dashed(np, { dash: 0.06, gap: 0.03, op: 0.75 }); g.add(o.na); /* the line between squeeze and pull: it sags with the beam */
    o.rest = P.dashed([[-B.half, B.y0, 0], [B.half, B.y0, 0]], { dash: 0.05, gap: 0.035 }); g.add(o.rest);
    cage(o); return o;
  }
  /* the split and the cage for o.n bars of o.dia, stirrups o.link at o.s; the cut runs through the front bars' centres */
  function cage(o) {
    var g = o.g; if (o.sp) { o.sp.dispose(); o.skin.mesh.parent.remove(o.skin.mesh); o.skin.mesh.geometry.dispose(); }
    o.cg.children.slice().forEach(function (m) { o.cg.remove(m); m.traverse(function (q) { if (q.geometry && !q.userData.cached && !q.geometry.userData.cached) q.geometry.dispose(); }); });
    var r = o.dia * MM / 2, lk = o.link * MM, zc = B.b / 2 - B.cov - lk - r;
    o.at = zc;
    o.sp = L.view.split(new R.Box3(V(B.x0, B.y0, -B.b / 2), V(B.x1, B.y1, B.b / 2)), { parent: g, axis: 'z', dir: 1, at: zc, gap: 0.7, key: o.key, seed: 3, cell: 0.07 });
    /* the cut face is in the beam's own shade: the blue sky made it read as blue glass (lead 09:50Z); a warm lift keeps it grey */
    o.sp.face.material.color.set(0xfff0dc); o.sp.face.material.emissive.set(0x1a1612);
    o.skin = P.fieldSkin(new R.Box3(V(B.x0, B.y0, -B.b / 2), V(B.x1, B.y1, zc + 0.003)), { nx: 120, alpha: 0.22 }); /* the cap (lead 09:50Z) */ g.add(o.skin.mesh);
    o.skin.set(function (x, y) { return -sagF(x) * (y - B.yc) / (B.h / 2) * 1.2; });
    var k = L.geo.cage({ x0: B.x0, x1: B.x1, y0: B.y0, zc: 0, b: B.b, h: B.h, cover: B.cov, bot: [o.n, o.dia], top: [2, 12], link: o.link, s: o.s, first: B.x0 + 0.06, key: o.key + 'c' + o.n + o.dia + o.link + o.s });
    o.k = k; o.cg.add(k.group);
    /* every bar gets its own geometry so it can sag and show its strain where it is stretched */
    k.bars.forEach(function (b) { b.mesh.geometry = b.mesh.geometry.clone(); b.mesh.userData.x0 = b.mesh.position.x;
      L.force.field(b.mesh, b.bottom ? function (x, yl) { var wx = b.mesh.position.x + yl; return Math.exp(-Math.pow(wx / 1.1, 2)); } : null); });
    k.links.forEach(function (l) { l.userData.y0 = l.position.y; });
    if (k.ties) { o.tie0 = []; var M = new R.Matrix4(); for (var i = 0; i < k.ties.count; i++) { k.ties.getMatrixAt(i, M); o.tie0.push(M.clone()); } }
    /* cover blocks under the bottom bars every metre */
    var cb = L.mat.concrete({ key: 'cblock', face: 'smooth', tone: 0.85 });
    for (var x = B.x0 + 0.5; x < B.x1 - 0.3; x += 1.0) k.zb.forEach(function (z) { var m = L.mesh(L.geo.block(x - 0.02, x + 0.02, B.y0 + 0.001, B.y0 + B.cov, z - 0.02, z + 0.02, { seed: Math.round(x * 10), cell: 0.02, chips: 0 }), cb, true); m.userData.x = x; o.cg.add(m); });
    o.naY = null; o._sag = -1; setSag(o, o.sag, true);
  }
  /* sag the whole set by s (m at mid span, drawn): concrete halves, skin, bars, stirrups, ties, cover blocks, pallets */
  function setSag(o, s, force) {
    if (!force && o._sag === s) return; o._sag = s; o.sag = s; var drop = function (x) { return -s * sagF(x); };
    o.sp.deform(s > 0 ? function (x) { return [0, drop(x), 0]; } : null); P.bend(o.skin.mesh, s > 0 ? function (x) { return [0, drop(x), 0]; } : null);
    /* the bottom bars neck only where the widest crack opens, at mid span (as origin/v3/cloud-column's beam lab) */
    var nk = o.neck || 0;
    o.k.bars.forEach(function (b) { var m = b.mesh; P.bend(m, s > 0 || nk > 0 ? function (xl, yl, zl) { var wx = m.position.x + yl, f = b.bottom ? 1 - 0.5 * nk * Math.exp(-Math.pow(wx / 0.09, 2)) : 1; return [-drop(wx) + xl * (f - 1), 0, zl * (f - 1)]; } : null); });
    o.k.links.forEach(function (l) { l.position.y = l.userData.y0 + drop(l.position.x); });
    if (o.tie0) { var M = new R.Matrix4(), T = new R.Matrix4(), p = V(0, 0, 0); o.tie0.forEach(function (m0, i) { p.setFromMatrixPosition(m0); T.makeTranslation(0, drop(p.x), 0); M.multiplyMatrices(T, m0); o.k.ties.setMatrixAt(i, M); }); o.k.ties.instanceMatrix.needsUpdate = true; }
    o.cg.children.forEach(function (m) { if (m.userData.x != null) m.position.y = drop(m.userData.x); });
    o.pal.forEach(function (p) { p.position.y = B.y1 + drop(p.userData.x); });
    P.bend(o.na, s > 0 ? function (x) { return [0, drop(x), 0]; } : null);
    o.rest.position.z = o.at + 0.01; o.na.position.z = o.at + 0.006;
    L.moved();
  }
  function bottomMats(o) { var a = []; o.k.bars.forEach(function (b) { if (b.bottom && a.indexOf(b.mesh.material) < 0) a.push(b.mesh.material); }); return a; }
  function load(o, a) { o.pal.forEach(function (p, i) { p.stack(6 * cl(a * 1.25 - i * 0.06)); }); } /* six layers a pallet: the load reads without hiding the beam */

  /* =====================================================================================================
     STEP 1: the split and the cage
     ===================================================================================================== */
  function build1(g) { var o = rig(g, 'b1'); o.pal.forEach(function (p) { p.visible = false; }); o.T = Math.max(14, dur('s1') + 6); return o; }
  function apply1(t, o) {
    var T = o.T;
    S.path([{ t: 0, p: [3.4, 4.3, 7.4], q: [0, 2.9, 0] }, { t: 3.6, p: [2.2, 3.7, 3.2], q: [-0.4, 2.85, 0], mv: 2.6 }, { t: T - 1.0, p: [-1.6, 3.55, 2.0], q: [-3.2, 2.8, 0], mv: T - 4.8 }], t);
    var u = sm(t, 0.8, 3.4); if (o._u !== u) { o._u = u; o.sp.open(u); }
    o.skin.show(0); o.na.fade(0); o.rest.fade(0);
  }

  /* =====================================================================================================
     STEP 2: load on (Test)
     ===================================================================================================== */
  var P2 = { run: -1 }, RUN2 = 6.0;
  function build2(g) { var o = rig(g, 'b2'); o.sp.open(1); o.tgt = L.view.target(7.3, 0.06, 0.3); o.tgt.position.set(0, B.y1 + 0.03, 0); g.add(o.tgt); return o; }
  function show2(o) {
    if (!St.cam) S.path([{ t: 0, p: [0.6, 2.8, 6.0], q: [0, 2.95, 0] }], 0);
    var a = P2.run < 0 ? 0 : P2.run; loaded(o, sm(a, 0, 2.6), sm(a, 2.4, 4.6)); o.tgt.visible = P2.run < 0;
  }
  /* the loaded state: a = load arrived (0..1), f = force view (0..1) */
  function loaded(o, a, f) {
    load(o, a); setSag(o, 0.035 * a);
    o.skin.show(0.95 * f); o.rest.fade(f); S.note(a > 0.05 ? 'Shown larger' : '');
    var xNA = X.design().x_mm * MM; o.na.position.y = B.y1 - xNA - 0.035 * a * 0.0; o.na.fade(f);
    L.force.show(bottomMats(o), 0.6 * f);
    var lab = document.getElementById('b2v'); void lab;
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    if (P2.run < 0 || P2.run >= RUN2) return false;
    P2.run = Math.min(RUN2, P2.run + dt); if (P2.run >= RUN2) { ctx.busy(false); ctx.result(true, 'Squeezed at the top, pulled at the bottom. The bars take the pull.'); ctx.done(1); }
    show2(o); return true;
  }
  function reset2() { P2.run = -1; ctx.result(null); ctx.busy(false); if (G[1]) show2(G[1].o); }

  /* =====================================================================================================
     STEP 3: the bottom bars (slow bending failure)
     ===================================================================================================== */
  var SIZES = [12, 16, 20, 25], P3 = { n: 2, dia: 16, run: -1, res: null }, RUN3 = 6.5;
  function build3(g) {
    var o = rig(g, 'b3'); o.sp.open(1); o.tgt = L.view.target(1, 1, 1); g.add(o.tgt);
    o.cr = []; return o;
  }
  function cracks3(o) {
    o.cr.forEach(function (c) { c.parent.remove(c); c.geometry.dispose(); }); o.cr = [];
    var pl = o.sp.plane(0.0035);
    for (var i = 0; i < 7; i++) { var u = (i - 3) / 3, x = u * 1.4 + Math.sin(i * 5.3) * 0.12;
      var c = L.force.crack({ plane: pl, from: [x - B.x0, 0.002], angle: Math.PI / 2 - u * 0.25, length: B.h * (i === 3 ? 0.74 : 0.58 - 0.25 * Math.abs(u)), width: i === 3 ? 0.009 : 0.004, branches: 1, wander: 0.7, seed: 60 + i });
      c.userData.x = x; c.userData.t0 = Math.abs(u) * 0.35; o.g.add(c); o.cr.push(c); }
    /* the yielding length of each bottom bar: a dull orange glow round it, only while it stretches */
    if (o.glow) o.glow.forEach(function (m) { m.parent.remove(m); m.geometry.dispose(); });
    var gm = o.glowMat || (o.glowMat = new R.MeshBasicMaterial({ color: 0xb0602a, transparent: true, opacity: 0, depthWrite: false, blending: R.AdditiveBlending }));
    o.glow = o.k.bars.filter(function (b) { return b.bottom; }).map(function (b) { var r = b.dia * MM * 0.85, m = new R.Mesh(new R.CylinderGeometry(r, r, 1.8, 12, 1, true).rotateZ(Math.PI / 2), gm); m.position.set(0, b.y, b.z); m.userData.y0 = b.y; m.renderOrder = 7; o.g.add(m); return m; });
    if (o.spall) { o.spall.parent.remove(o.spall); o.spall.geometry.dispose(); } /* never leave the last test's spall behind */
    o.spall = L.W.spall({ plane: pl, center: [0 - B.x0 + 0.05, 0.036], size: [0.22, 0.05], seed: 4 }); o.spall.visible = false; o.g.add(o.spall);
  }
  function show3(o) {
    if (o.n !== P3.n || o.dia !== P3.dia) { o.n = P3.n; o.dia = P3.dia; cage(o); o.sp.open(1); cracks3(o); }
    if (!o.cr.length) cracks3(o);
    if (!St.cam) S.path([{ t: 0, p: [0.3, 2.8, 2.5], q: [0, 2.78, 0] }], 0); /* close: the bars and cracks, the stacks only at the top edge */
    var r = P3.res, a = P3.run < 0 ? 0 : P3.run, fail = r && !r.ok && r.why === 'steel', jam = r && r.why === 'fit';
    loaded(o, 1, 1);
    var g = fail ? sm(a, 0.3, 5.5) : 0, s = 0.035 + 0.09 * g * g; setSag(o, s);
    o.cr.forEach(function (c) { c.grow(fail ? cl((g * 1.4 - c.userData.t0) / 0.8) : (r ? 0.25 * sm(a, 0.3, 1.5) * (c.userData.t0 < 0.2 ? 1 : 0) : 0)); c.position.y = -s * sagF(c.userData.x); });
    L.force.show(bottomMats(o), fail ? 0.6 + 0.4 * sm(a, 0.8, 2.5) : 0.6);
    o.spall.visible = fail && a > 4.2; if (o.spall.visible) o.spall.position.y = -s;
    o.glowMat.opacity = fail ? 0.4 * sm(a, 1.0, 2.6) * (0.85 + 0.15 * Math.sin(a * 6)) : 0; o.glow.forEach(function (m) { m.position.y = m.userData.y0 - s; m.visible = o.glowMat.opacity > 0.01; });
    /* the bars at mid span neck while they stretch (a fail), only there */
    var nk = fail ? sm(a, 2.5, 5.5) : 0; if (o.neck !== nk) { o.neck = nk; setSag(o, s, true); }
    /* too tight to fit: the bending is fine (the steel is enough); the pour cannot pass between the bars, so the cut face shows
       a honeycomb of bare stones and voids under them over the middle (as Member sections step 4) */
    var fu = o.sp.face.material.userData.u, yb = o.k.yb; fu.uHoney.value.set(0, (B.y0 + 0.004 + yb) / 2, 2.4, (yb - B.y0 - 0.004) / 2); fu.uHoneyA.value = jam ? sm(a, 0.4, 2.0) : 0;
    var rr = X.bars(P3.n, P3.dia); o.tgt.scale.set(1.6, rr.dia * MM + 0.03, B.b - 0.04); o.tgt.position.set(0, B.y0 + B.cov + 0.008 + rr.dia * MM / 2 - s, 0); o.tgt.visible = P3.run < 0;
    var out = document.getElementById('b3as'); if (out) out.innerHTML = 'A<sub>s</sub> = ' + Math.round(rr.as) + ' mm²<small> needs ' + Math.round(X.design().As) + '</small>';
    L.moved();
  }
  function controls3(el) {
    el.innerHTML = '<div class="sc-row"><span>Bars</span><span class="sc-step"><button data-s="-1" aria-label="Fewer bars">−</button><output id="b3n">' + P3.n + '</output><button data-s="1" aria-label="More bars">+</button></span></div>' +
      '<div class="sc-row"><span>Size</span><span class="sc-chips">' + SIZES.map(function (d) { return '<button data-d="' + d + '"' + (d === P3.dia ? ' class="on"' : '') + '>T' + d + '</button>'; }).join('') + '</span></div><div id="b3as" class="sc-out"></div>';
    function ch() { P3.run = -1; P3.res = null; ctx.result(null); ctx.busy(false); el.querySelector('#b3n').textContent = P3.n; el.querySelectorAll('[data-d]').forEach(function (b) { b.className = +b.dataset.d === P3.dia ? 'on' : ''; }); if (G[2]) show3(G[2].o); }
    el.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { P3.n = Math.max(2, Math.min(5, P3.n + (+b.dataset.s))); ch(); }); });
    el.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { P3.dia = +b.dataset.d; ch(); }); });
    if (G[2]) show3(G[2].o);
  }
  function test3() { if (P3.run >= 0 && P3.run < RUN3) return; P3.res = X.bars(P3.n, P3.dia); P3.run = 0; ctx.busy(true); ctx.result(null); }
  function tick3(dt, o) {
    if (P3.run < 0 || P3.run >= RUN3) return false; var r = P3.res, end = r.ok ? 2.0 : r.why === 'fit' ? 2.6 : RUN3;
    P3.run = Math.min(end, P3.run + dt);
    if (P3.run >= end) { P3.run = RUN3; ctx.busy(false);
      if (r.ok) { ctx.result(true, 'Enough steel: ' + Math.round(r.as) + ' mm². Fine cracks only.'); ctx.done(2); }
      else if (r.why === 'fit') ctx.result(false, 'Enough steel, but the gap is ' + Math.max(0, Math.round(r.gap)) + ' mm and stones need ' + r.need + '. Voids under the bars.');
      else ctx.result(false, Math.round(r.as) + ' mm² is less than ' + Math.round(X.design().As) + '. The bars stretch and the beam sags.'); }
    show3(o); return true;
  }
  function reset3() { P3.n = 2; P3.dia = 16; P3.run = -1; P3.res = null; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); }

  /* =====================================================================================================
     STEP 4: the stirrups near the left support (sudden shear failure)
     ===================================================================================================== */
  var SP = [100, 150, 250, 350], P4 = { dia: 8, s: 350, run: -1, res: null }, RUN4 = 3.2;
  function build4(g) { var o = rig(g, 'b4'); o.sp.open(1); o.tgt = L.view.target(1, 1, 1); g.add(o.tgt); return o; }
  function shear4(o) {
    if (o.sh) { o.sh.parent.remove(o.sh); o.sh.geometry.dispose(); }
    var pl = o.sp.plane(0.0035), xs = -B.half + 0.15 + 0.35; o.shx = xs;
    o.sh = L.force.crack({ plane: pl, from: [xs - B.x0, 0.004], angle: 0.6, length: 0.85, width: 0.017, branches: 1, wander: 0.4, seed: 14 }); /* wide: the end drops along it (29 Nov) */ o.g.add(o.sh);
  }
  function show4(o) {
    var lk = P4.dia, s = P4.s * MM; if (o.link !== lk || o.s !== s || o.n !== 4 || o.dia !== 20) { o.link = lk; o.s = s; o.n = 4; o.dia = 20; cage(o); o.sp.open(1); shear4(o); }
    if (!o.sh) shear4(o);
    if (!St.cam) S.path([{ t: 0, p: [-1.7, 2.75, 2.4], q: [-2.75, 2.92, 0] }], 0);
    var r = P4.res, a = P4.run < 0 ? 0 : P4.run, fail = r && !r.ok;
    loaded(o, 1, 1); o.rest.fade(0); /* this step is about the crack, not the sag */
    var c = fail ? sm(a, 0.6, 0.85) : (r ? 0.3 * sm(a, 0.6, 1.2) : 0), dr = fail ? 0.06 * sm(a, 0.85, 1.15) : 0, k = Math.tan(0.6), xs = o.shx, xr = B.half - 0.3;
    o.sh.grow(c);
    var base = 0.035, fn = function (x, y) { var xl = xs + (y - B.y0) / k, d = -base * sagF(x); if (dr > 0 && x > xl) d -= dr * cl((xr - x) / (xr - xl)); return d; };
    if (o._dr !== dr) { o._dr = dr; o.sp.deform(function (x, y) { return [0, fn(x, y), 0]; }); P.bend(o.skin.mesh, function (x, y) { return [0, fn(x, y), 0]; });
      o.k.links.forEach(function (l) { var xl = xs + (B.yc - B.y0) / k, cross = fail && Math.abs(l.position.x - (xs + 0.5 * (B.h / k))) < 0.5 * B.h / k + 0.02;
        l.position.y = l.userData.y0 + fn(l.position.x, B.yc); l.rotation.order = 'ZYX'; l.rotation.z = cross ? 0.22 * (dr / 0.06) : 0; l.scale.y = cross ? 1 + 0.06 * (dr / 0.06) : 1; void xl; });
      o.k.bars.forEach(function (b) { var m = b.mesh; P.bend(m, function (xl, yl) { var wx = m.position.x + yl; return [-fn(wx, b.y), 0, 0]; }); });
      o.pal.forEach(function (p) { p.position.y = B.y1 + fn(p.userData.x, B.y1); }); }
    o.tgt.scale.set(1.5, B.h - 0.03, B.b - 0.03); o.tgt.position.set(-B.half + 0.9, B.yc - base * sagF(-2.6), 0); o.tgt.visible = P4.run < 0;
    L.moved();
  }
  function controls4(el) {
    el.innerHTML = '<div class="sc-row"><span>Size</span><span class="sc-chips">' + [8, 10].map(function (d) { return '<button data-d="' + d + '"' + (d === P4.dia ? ' class="on"' : '') + '>T' + d + '</button>'; }).join('') + '</span></div>' +
      '<div class="sc-row"><span>Spacing</span><span class="sc-chips">' + SP.map(function (v) { return '<button data-v="' + v + '"' + (v === P4.s ? ' class="on"' : '') + '>' + v + '</button>'; }).join('') + '</span></div>';
    function ch() { P4.run = -1; P4.res = null; ctx.result(null); ctx.busy(false); el.querySelectorAll('[data-d]').forEach(function (b) { b.className = +b.dataset.d === P4.dia ? 'on' : ''; }); el.querySelectorAll('[data-v]').forEach(function (b) { b.className = +b.dataset.v === P4.s ? 'on' : ''; }); if (G[3]) show4(G[3].o); }
    el.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { P4.dia = +b.dataset.d; ch(); }); });
    el.querySelectorAll('[data-v]').forEach(function (b) { b.addEventListener('click', function () { P4.s = +b.dataset.v; ch(); }); });
    if (G[3]) show4(G[3].o);
  }
  function test4() { if (P4.run >= 0 && P4.run < RUN4) return; P4.res = X.stirrups(P4.dia, P4.s); P4.run = 0; G[3].o._dr = -1; ctx.busy(true); ctx.result(null); }
  function tick4(dt, o) {
    if (P4.run < 0 || P4.run >= RUN4) return false;
    P4.run = Math.min(RUN4, P4.run + dt); if (P4.run >= RUN4) { ctx.busy(false); var r = P4.res;
      if (r.ok) { ctx.result(true, 'The stirrups hold the crack shut.'); ctx.done(3); }
      else ctx.result(false, 'Too far apart: the crack runs between the stirrups and the end drops.'); }
    o._dr = -1; show4(o); return true;
  }
  function reset4() { P4.dia = 8; P4.s = 350; P4.run = -1; P4.res = null; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); }

  var FX = {
    load: '<p class="fx"><i>w</i> = 1.4 × 12 + 1.6 × 8 = 29.6 kN/m</p><p class="fx"><i>M</i> = <i>wL</i>² / 8 = 181.3 kNm</p>',
    bars: '<p class="fx"><i>A</i><sub>s</sub> = <i>M</i> / (0.87 <i>f</i><sub>y</sub> <i>z</i>)</p><p class="note">181.3 kNm, fy 500, d 450: 1077 mm²</p><p class="note">room for bars 275 − 2 × 25 − 2 × 8 = 209 mm</p>',
    shear: '<p class="fx"><i>V</i> = <i>wL</i> / 2 = 103.6 kN</p><p class="note">stirrups to BS 8110 3.4.5 (to confirm): fyv 250</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step output{min-width:28px;text-align:center}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 7px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX.load } },
    { build: build2, key: 's2', practice: true, enter: show2, tick: tick2, test: test2, reset: reset2, controls: function (el) { el.innerHTML = ''; }, tools: { fx: FX.load } },
    { build: build3, key: 's3', practice: true, enter: show3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.bars } },
    { build: build4, key: 's4', practice: true, enter: show4, tick: tick4, controls: controls4, test: test4, reset: reset4, tools: { fx: FX.shear } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib(), ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); }), ctx.script(ctx.base + '../../lib/parts.js')];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Beam;
        var st = document.createElement('style'); st.id = 'bmcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 6.5 }); S.tick = tick; P = L.props.dress(window.V4Parts(L, S)); S.scene.add(P.hall(-3.0));
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p3: { n: P3.n, dia: P3.dia, run: P3.run }, p4: { dia: P4.dia, s: P4.s, run: P4.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set3: function (n, d) { St.cam = false; P3.n = n; P3.dia = d; P3.run = -1; P3.res = null; controls3(ctx.controls()); },
          set4: function (d, s) { St.cam = false; P4.dia = d; P4.s = s; P4.run = -1; P4.res = null; controls4(ctx.controls()); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      if (k === 1) P2.run = -1; if (k === 2) { P3.run = -1; P3.res = null; } if (k === 3) { P4.run = -1; P4.res = null; G[k].o._dr = -1; }
      if (st.practice) { ctx.result(null); ctx.busy(false); } /* a step entered again starts calm */
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('s' + (k + 1), LINES['s' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('bmcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
  void W;
})();

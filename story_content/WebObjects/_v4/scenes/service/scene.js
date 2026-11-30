/* BDCBD501 v4, Unit 4, scene "Serviceability" (manual Topic 4.3, T L3441-L3460, L3490-L3493, L4169-L4175; storyboard scene 11).
   A member strong enough can still sag too much; the span to depth ratio keeps the sag in check (T L3441-L3442, L4171).
   2 steps (texts in ../../course.js):
   1 watch: a room under a thin floor (125 mm over 4.5 m between block walls), seen from the open front, low, along the
     ceiling. People and desks come in above; the floor sags (shown larger, the dotted line keeps its rest line); fine cracks
     open in the ceiling plaster and flakes fall; a man tries the door under it: it sticks. Nothing breaks.
   2 practice: the slab strip of image118 on two 230 beams, cut at the front (bar ends in the cut). Span (clear) 3.5 to 5.0 m
     moves the right beam; depth 150 to 225 thickens the strip; the sag and its dotted rest line follow live. Test passes when
     calc.js slabDesign gives L/d actual <= allowable (span = clear + d; rules.js). Fail: fine cracks open under mid span.
   Every step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'serviceability', V4 = window.V4, X = null;
  var L, R, W, S, P, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'This floor is strong enough. But it sags too much: the ceiling cracks and the door sticks.',
    s2: 'Shorten the span or deepen the slab until the sag is allowed.'
  };
  var TOP = 3.0, MM = 0.001;

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0]; return dflt; }
  function fmt(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  /* ---------- the slab and its supports ---------- */
  /* o.span (clear, m), o.t (m); supports 'wall' (block walls, step 1) or 'beam' (230 x 450 beams on columns, step 2).
     z from zb (back) to zf (the cut at the front). The slab is rebuilt when span or depth change. */
  function slab(o) {
    var g = o.grp, hs = o.span / 2, x0 = -hs - 0.23, x1 = hs + 0.23, y0 = TOP - o.t;
    if (o.sl) { [o.sl, o.cutF].forEach(function (m) { g.remove(m); m.geometry.dispose(); }); g.remove(o.ends); o.ends.dispose(); } /* the bar end shape is shared (cached) */
    o.sl = L.mesh(L.geo.block(x0, x1, y0, TOP, o.zb, o.zf, { seed: 21, cell: 0.08 }), o.mat); g.add(o.sl);
    /* the cut face at the front: calm sawn concrete, a hair in front of the slab's front face */
    var cf = new R.BoxGeometry(x1 - x0 - 0.004, o.t - 0.004, 0.003, 90, 3, 1); cf.translate((x0 + x1) / 2, (y0 + TOP) / 2, o.zf + 0.0016);
    o.cutF = L.mesh(L.geo.keepRest(cf), o.cut, true); g.add(o.cutF);
    /* the bottom bars cut at the face: 10 mm at 125 */
    var n = Math.floor((x1 - x0 - 0.1) / 0.125) + 1, ex = (x1 - x0 - (n - 1) * 0.125) / 2; o.barY = y0 + 0.02 + 0.005;
    o.ends = new R.InstancedMesh(L.geo.barEnd(10), L.mat.sawn(), n); o.ends.userData.cached = true; o.ends.userData.xs = [];
    for (var i = 0; i < n; i++) o.ends.userData.xs.push(x0 + ex + i * 0.125);
    g.add(o.ends); o.y0 = y0; o.x0 = x0; o.x1 = x1;
    o.rest.scale.x = o.span; o.rest.position.set(0, y0, 0);
    if (o.sup === 'beam') [0, 1].forEach(function (i) { var dx = (i ? 1 : -1) * (o.span - 4.5) / 2; o.bm[i].position.x = dx; o.col[i].position.x = dx; o.bcut[i].position.x = (i ? 1 : -1) * 2.365 + dx; }); /* the beams move apart or together */
    o._s = -1; sag(o, 0);
  }
  /* the sag s (m, drawn) moves the slab, its cut face, the bar ends and whatever stands on it */
  function sag(o, s) {
    if (o._s === s) return; o._s = s; var hs = o.span / 2, f = function (x) { return -s * L.force.sag(x, hs); };
    var fn = s > 0 ? function (x) { return [0, f(x), 0]; } : null; var fast = ctx.quality.tier === 'low'; P.bend(o.sl, fn, fast); P.bend(o.cutF, fn, true); if (o.plaster) P.bend(o.plaster, fn, true);
    var M = new R.Matrix4(), q = new R.Quaternion(), sc = V(1, 1, 1);
    o.ends.userData.xs.forEach(function (x, i) { M.compose(V(x, o.barY + f(x), o.zf + 0.0035), q, sc); o.ends.setMatrixAt(i, M); }); o.ends.instanceMatrix.needsUpdate = true;
    if (o.live) o.live.children.forEach(function (c) { c.position.y = TOP + f(c.position.x); });
    if (o.sofC) o.sofC.forEach(function (c) { c.position.y = f(c.userData.x); });
    L.moved();
  }
  function setUp(g, sup, span, t, zb, zf) {
    var o = { grp: g, sup: sup, span: span, t: t, zb: zb, zf: zf };
    o.mat = L.mat.concrete({ key: 'sv-slab-' + sup, seed: 2.7, boards: 'x' }); o.cut = L.mat.cutface({ key: 'sv-' + sup });
    o.rest = P.dashed([[-0.5, 0, zf + 0.012], [0.5, 0, zf + 0.012]], { dash: 0.05, gap: 0.035 }); g.add(o.rest);
    if (sup === 'wall') {
      var hs = span / 2, wm = L.mat.wall({ key: 'svwall', tint: 0xe4ddd0 });
      [-1, 1].forEach(function (s) { g.add(L.mesh(L.geo.block(s * hs - (s > 0 ? 0 : 0.23), s * hs + (s > 0 ? 0.23 : 0), 0, TOP - t, zb - 0.6, zf, { seed: 30 + s, cell: 0.15, chips: 0.2 }), wm)); });
    } else {
      o.bm = []; o.col = []; o.bcut = []; var bmat = L.mat.concrete({ key: 'sv-beam', seed: 3.1, boards: 'z' }), cmat = L.mat.concrete({ key: 'sv-col', seed: 4.2 });
      [-1, 1].forEach(function (s, i) {
        var xc = s * 2.25 + s * 0.115, b = L.mesh(L.geo.block(xc - 0.115, xc + 0.115, TOP - 0.45, TOP - 0.02, zb - 0.4, zf, { seed: 40 + i, cell: 0.08 }), bmat);
        var c = L.mesh(L.geo.block(xc - 0.115, xc + 0.115, 0, TOP - 0.45, zb - 0.1 - 0.23, zb - 0.1, { seed: 44 + i, cell: 0.1 }), cmat);
        var bc = new R.Mesh(new R.BoxGeometry(0.226, 0.426, 0.003), o.cut); bc.position.set(xc, TOP - 0.02 - 0.213, zf + 0.0016);
        g.add(b, c, bc); o.bm.push(b); o.col.push(c); o.bcut.push(bc);
      });
    }
    slab(o); return o;
  }
  function people(o, rect, seed, dens, opt) {
    var host = new R.Group(); o.grp.add(host);
    return W.liveLoad(host, rect, dens, Object.assign({ seed: seed }, opt || {})).then(function (lg) {
      if (!S) return; o.live = lg; lg.children.forEach(function (c) { c.userData.y0 = c.position.y; });
      o.liveMats = []; lg.traverse(function (m) { if (m.isMesh) [].concat(m.material).forEach(function (mt) { if (o.liveMats.indexOf(mt) < 0) o.liveMats.push(mt); }); });
      var s = o._s; o._s = -1; sag(o, s); if (o.onLive) o.onLive(); S.moved();
    }).catch(function () {});
  }
  function fadeLive(o, a) {
    if (!o.live) return; o.live.visible = a > 0.01;
    o.liveMats.forEach(function (m) { if (m.userData.op0 == null) m.userData.op0 = m.opacity; m.transparent = a < 0.999; m.opacity = m.userData.op0 * a; m.depthWrite = a > 0.6; });
  }
  /* fine cracks along the soffit at mid span, running with the supports (along z) */
  function soffitCracks(o, n, seed, off) {
    o.sofC = []; for (var i = 0; i < n; i++) {
      var x = (i - (n - 1) / 2) * 0.32 + Math.sin(i * 7.1 + seed) * 0.06, hold = new R.Group(); hold.userData.x = x;
      var c = L.force.crack({ plane: { o: V(x, o.y0 - (off || 0.0035), o.zf), u: V(1, 0, 0), v: V(0, 0, -1), n: V(0, -1, 0) }, from: [0, 0.02], angle: Math.PI / 2 + Math.sin(i * 3.3) * 0.12, length: (o.zf - o.zb) * (0.55 + 0.3 * Math.abs(Math.sin(i * 5.7 + seed))), width: 0.0016, branches: 1, wander: 0.8, seed: seed + i });
      hold.add(c); o.grp.add(hold); o.sofC.push(hold); hold.c = c;
    }
    /* and on the cut front face: hairlines rising from the soffit at mid span (what a section shows) */
    for (var j = 0; j < 3; j++) {
      var fx = (j - 1) * 0.38 + Math.sin(j * 4.1 + seed) * 0.05, fh = new R.Group(); fh.userData.x = fx;
      var fc = L.force.crack({ plane: { o: V(fx, o.y0, o.zf + 0.0036), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0.001], angle: Math.PI / 2 + (j - 1) * 0.1, length: o.t * (0.55 + 0.1 * j), width: 0.0022, branches: 1, wander: 0.6, seed: seed + 20 + j });
      fh.add(fc); o.grp.add(fh); o.sofC.push(fh); fh.c = fc;
    }
  }

  /* =====================================================================================================
     STEP 1: the room under a thin floor
     ===================================================================================================== */
  function build1(g) {
    var o = setUp(g, 'wall', 4.5, 0.125, -2.4, 1.0);
    /* ceiling plaster under the slab: a thin skin that cracks and flakes */
    var pg = new R.BoxGeometry(4.5 - 0.01, 0.006, 3.4, 90, 1, 30); pg.translate(0, o.y0 - 0.003, (o.zb + o.zf) / 2); o.plaster = L.mesh(L.geo.keepRest(pg), L.mat.wall({ key: 'ceil', tint: 0xf0ece4 }), true); g.add(o.plaster);
    soffitCracks(o, 5, 11, 0.0072); /* under the plaster skin */
    /* the back partition with a door near the middle, built up to the ceiling */
    var zp = o.zb + 0.06, dx = 0.55;
    g.add(P.wall({ x0: -2.25, x1: 2.25, ox0: dx - 0.5, ox1: dx + 0.5, h: o.y0 - 0.006, t: 0.1, z: zp, key: 'svpart' }));
    o.door = P.door({ x: dx, w: 0.9, h: 2.1, z: zp, t: 0.1, leaves: 1, colour: 0x8b7a62 }); g.add(o.door.group);
    o.over = L.mesh(L.geo.block(dx - 0.5, dx + 0.5, 2.15, o.y0 - 0.006, zp - 0.05, zp + 0.05, { seed: 66, cell: 0.1, chips: 0.2 }), L.mat.wall({ key: 'svpart', tint: 0xe4ddd0 })); g.add(o.over);
    o.pc = L.force.crack({ plane: { o: V(dx + 0.5, 2.15, zp + 0.051), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0], angle: 0.9, length: 0.7, width: 0.0018, branches: 1, wander: 0.7, seed: 5 }); g.add(o.pc);
    /* plaster flakes that fall from the middle of the ceiling */
    o.flk = []; var fm = L.mat.wall({ key: 'ceil', tint: 0xf0ece4 });
    for (var i = 0; i < 6; i++) { var f = L.mesh(new R.BoxGeometry(0.03 + 0.02 * Math.abs(Math.sin(i * 3.1)), 0.004, 0.025 + 0.02 * Math.abs(Math.cos(i * 2.3))), fm); f.userData.p = V(Math.sin(i * 2.7) * 0.25, 0, -0.4 + Math.cos(i * 1.9) * 0.6); f.visible = false; g.add(f); o.flk.push(f); }
    o.dx = dx; o.zp = zp;
    W.person('man_casual').then(function (p) { if (!S) return; p.position.set(dx + 0.15, 0, zp + 0.62); p.rotation.y = Math.PI; g.add(p); S.moved(); }).catch(function () {});
    people(o, { x0: -1.9, x1: 1.9, z0: -2.1, z1: 0.75, y: TOP }, 23, 0.55, ctx.quality.tier === 'low' ? { sets: 1, standing: 1 } : null); /* fewer people on a slow PC */
    o.T = Math.max(10.5, dur('s1') + 3.6);
    return o;
  }
  function apply1(t, o) {
    var tS = wt('s1', 'sags', 2.6) + 0.2, tC = wt('s1', 'cracks', 4.3), tD = wt('s1', 'door', 5.3);
    S.path([{ t: 0, p: [1.6, 1.6, 9.4], q: [0, 2.15, -0.8] }, { t: o.T - 0.3, p: [1.1, 1.5, 8.2], q: [0.1, 2.3, -1.0], mv: o.T - 0.5 }], t); /* from the open front, low: floor, room, ceiling and the floor above */
    fadeLive(o, sm(t, 0.3, 1.6));
    var s = 0.095 * sm(t, tS - 1.2, tS + 1.6); sag(o, s); o.rest.fade(sm(t, tS - 1.3, tS - 0.9)); S.note(s > 0.004 ? 'Shown larger' : '');
    o.sofC.forEach(function (h, i) { h.c.grow(sm(t, tC - 0.3 + 0.12 * i, tC + 0.9 + 0.12 * i)); });
    o.pc.grow(sm(t, tC + 0.2, tC + 1.2));
    /* the wall over the door rides the floor down: the door head is pressed */
    var dd = s * L.force.sag(o.dx, 2.25) * 0.55; o.over.position.y = -dd; o.door.head.position.y = 2.1 + 0.025 - Math.max(0, dd - 0.012);
    o.flk.forEach(function (f, i) { var u = t - (tC + 0.4 + 0.18 * i), fall = cl(u / 0.75); f.visible = u > 0 && fall < 1; if (f.visible) { f.position.set(f.userData.p.x, o.y0 - 0.01 - s * L.force.sag(f.userData.p.x, 2.25) - 2.6 * fall * fall, f.userData.p.z); f.rotation.set(fall * 3 + i, i, fall * 2); } });
    /* he pushes the door: it moves a hair, catches at the head, judders back */
    var push = sm(t, tD + 0.2, tD + 0.55) * (1 - sm(t, tD + 1.1, tD + 1.5)), jud = t > tD + 0.55 && t < tD + 1.1 ? 0.4 * Math.sin((t - tD) * 60) * (1 - (t - tD - 0.55) / 0.55) : 0;
    o.door.leaves[0].rotation.y = 0.04 * push + 0.005 * jud;
  }

  /* =====================================================================================================
     STEP 2: the slab strip of image118
     ===================================================================================================== */
  var SPANS = [3.5, 4.0, 4.5, 5.0], DEPTHS = [150, 175, 200, 225], P2 = { L: 4.5, t: 150, run: -1, res: null, since: 9 }, RUN2 = 2.6;
  function build2(g) {
    var o = setUp(g, 'beam', P2.L, P2.t * MM, -1.6, 0.9);
    o.tgt = L.view.target(1, 1, 1); g.add(o.tgt);
    o.dS = L.view.dim(S, { parent: g }); o.dT = L.view.dim(S, { parent: g });
    soffitCracks(o, 4, 41);
    people(o, { x0: -1.6, x1: 1.6, z0: -1.5, z1: 0.75, y: TOP }, 31, 0.6, { sets: 1, standing: ctx.quality.tier === 'low' ? 1 : 3 });
    return o;
  }
  function drawnSag(r) { var u = r.none ? 2 : r.actual / r.allowable; return 0.05 * u * u; }
  function refresh2(o) {
    if (o.span !== P2.L || Math.abs(o.t - P2.t * MM) > 1e-9) { o.span = P2.L; o.t = P2.t * MM; slab(o); if (o.sofC) o.sofC.forEach(function (h) { h.parent.remove(h); h.c.geometry.dispose(); }); soffitCracks(o, 4, 41); }
    if (!St.cam) S.path([{ t: 0, p: [1.0, 2.05, 7.6], q: [0.1, 2.45, -0.2] }], 0); /* a little below the soffit, so its cracks show */
    var r = X.check(P2.L, P2.t), a = P2.run < 0 ? 9 : P2.run, run = P2.run >= 0 && P2.run < RUN2;
    var s = drawnSag(r) * (P2.res ? 1 : 1); sag(o, s); o.rest.fade(1); S.note('Shown larger');
    var fail = P2.res && !P2.res.ok; o.sofC.forEach(function (h, i) { h.c.grow(fail ? sm(a, 0.6 + 0.15 * i, 1.6 + 0.15 * i) : 0); });
    /* dimensions at the cut: the clear span under the slab, the depth beside it */
    var hs = P2.L / 2, zf = o.zf + 0.004, y0 = o.y0;
    o.dS.set(V(-hs, TOP - 0.45, zf), V(hs, TOP - 0.45, zf), V(0, -0.16, 0)).text(fmt(P2.L) + ' m').show(1);
    o.dT.set(V(hs - 0.3, TOP, zf), V(hs - 0.3, y0 - s * L.force.sag(hs - 0.3, hs), zf), V(-0.14, 0, 0)).text(P2.t + ' mm').show(1);
    o.tgt.scale.set(P2.L + 0.46, o.t + 0.01, o.zf - o.zb + 0.01); o.tgt.position.set(0, TOP - o.t / 2 - s * 0.6, (o.zf + o.zb) / 2); o.tgt.visible = P2.run < 0;
    var out = document.getElementById('s2ld'); if (out) out.innerHTML = r.none ? 'Too thin to design' : 'Span / <i>d</i> = ' + fmt(r.actual) + '<small> allowed ' + fmt(r.allowable) + '</small>';
    void run; L.moved();
  }
  function chips(id, vals, cur, unit) { return '<div class="sc-row"><span>' + id + '</span><span class="sc-chips">' + vals.map(function (v) { return '<button data-k="' + id + '" data-v="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + (unit === 'm' ? v.toFixed(1) : v) + '</button>'; }).join('') + '</span></div>'; }
  function controls2(el) {
    el.innerHTML = chips('Span', SPANS, P2.L, 'm') + chips('Depth', DEPTHS, P2.t, 'mm') + '<div id="s2ld" class="sc-out"></div>';
    el.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () {
      if (b.dataset.k === 'Span') P2.L = +b.dataset.v; else P2.t = +b.dataset.v;
      P2.run = -1; P2.res = null; P2.since = 0; ctx.result(null); ctx.busy(false);
      el.querySelectorAll('[data-k]').forEach(function (x) { x.className = (x.dataset.k === 'Span' ? P2.L : P2.t) === +x.dataset.v ? 'on' : ''; });
      if (G[1]) refresh2(G[1].o); }); });
    if (G[1]) refresh2(G[1].o);
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = X.check(P2.L, P2.t); P2.run = 0; ctx.busy(true); ctx.result(null); if (G[1]) refresh2(G[1].o); }
  function tick2(dt, o) {
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt);
      if (P2.run >= RUN2) { ctx.busy(false); var r = P2.res;
        if (r.ok) { ctx.result(true, 'The sag is allowed: span / d ' + fmt(r.actual) + ', limit ' + fmt(r.allowable) + '.'); ctx.done(1); }
        else if (r.none) ctx.result(false, 'Too thin to design for this span.');
        else ctx.result(false, 'Too much sag: span / d ' + fmt(r.actual) + ', limit ' + fmt(r.allowable) + '. The ceiling cracks.'); }
      refresh2(o); return true;
    }
    return false;
  }
  function reset2() { P2.L = 4.5; P2.t = 150; P2.run = -1; P2.res = null; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  var FX = '<p class="fx"><i>span</i> / <i>d</i> ≤ allowed</p><p class="note">span = clear span + <i>d</i>; <i>d</i> = depth − cover − bar / 2</p><p class="note">allowed = 20 × a factor for the steel (BS 8110, to confirm)</p>';
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 7px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX } },
    { build: build2, key: 's2', practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX } }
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
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Service;
        var st = document.createElement('style'); st.id = 'svcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 6 }); S.tick = tick; P = window.V4Parts(L, S); S.scene.add(P.hall(-4.6));
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { L: P2.L, t: P2.t, run: P2.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (Lc, t) { St.cam = false; P2.L = Lc; P2.t = t; P2.run = -1; P2.res = null; controls2(ctx.controls()); }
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
      if (k === 1) { P2.run = -1; P2.res = null; }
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
      var s = document.getElementById('svcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

/* BDCBD501 v4, Unit 2, scene "Supports" (manual Topic 2.2, T L2083-L2105; images 77 to 83, image30; storyboard
   fix/v4/STORYBOARD.md, scene 4). Made visible: what each support lets the beam do, and what it pushes back with.
   On the site: real steel bearings on column heads (lib/support.js, after the v3 loads lab), a beam end cast into a column.
   2 steps (texts in ../../course.js):
   1 watch: three beam ends in a row, roller, pin, fixed. At each a jack pushes the beam along, then a jack lifts its far end.
     Roller: slides and turns (one arrow up). Pin: turns only (arrows up and sideways). Fixed: nothing moves (arrows up, sideways
     and a turning one). Arrows only while the jacks act.
   2 practice: one beam on two column heads; pick a support for each end; Test: the sun warms the beam (it grows, shown larger),
     then a sideways push. Pass: one pin and one roller (T L2103-L2105). Two rollers: it rolls off. Both ends held: it cannot grow,
     the seats crack. Fixed and roller: nothing breaks, but one end is clamped (not simply supported).
   Every watch step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'supports', V4 = window.V4;
  var L, R, W, S, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'A roller lets the beam slide and turn. A pin lets it turn. A fixed end lets nothing move.',
    s2: 'Pick a support for each end. The beam must stay put, and still be free to grow.'
  };
  var NOTE = 'Shown larger';

  /* ---------- helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0]; return dflt; }
  function box(w, h, d, mat, x, y, z, g) { var m = L.mesh(new R.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (g) g.add(m); return m; }
  function block(x0, x1, y0, y1, z0, z1, key, seed, g, boards) { var m = L.mesh(L.geo.block(x0, x1, y0, y1, z0, z1, { seed: seed, cell: 0.07 }), L.mat.concrete({ key: key, seed: seed * 0.41, boards: boards })); g.add(m); return m; }
  /* a timber crib of sleepers (150 x 250), layers crossed, up to height h */
  function crib(g, x, z, h) {
    var wd = L.mat.wood({ key: 'crib', tint: 0xa88f6c }), n = Math.max(1, Math.round(h / 0.15)), t = h / n;
    for (var i = 0; i < n; i++) { var along = i % 2 === 0; [-0.11, 0.11].forEach(function (o) { box(along ? 0.7 : 0.2, t - 0.004, along ? 0.2 : 0.7, wd, x + (along ? 0 : o), t * (i + 0.5), z + (along ? o : 0), g); }); } /* timbers 20 mm apart: the jack's base sits on them */
  }
  /* a short steel post in a concrete block (the push jack bears on it) */
  function post(g, x, y) {
    var pm = L.mat.paint(0x59616a, { key: 'post', rough: 0.55 });
    block(x - 0.25, x + 0.25, 0, 0.35, -0.25, 0.25, 'sp-blk', 3, g, false);
    var ib = L.mesh(L.geo.ibeam(0.2, 0.1, 0.01, 0.006, y - 0.35 + 0.15), pm); ib.rotation.x = -Math.PI / 2; ib.position.set(x, 0.35, 0); g.add(ib);
  }

  /* =====================================================================================================
     STEP 1: three beam ends: roller, pin, fixed
     ===================================================================================================== */
  var P1 = 1.0, BW = 0.25, BH = 0.4, BL = 1.75, XS1 = [-3.3, 0, 3.3], KINDS = ['roller', 'pin', 'fixed'];
  function station(g, x, kind, i) {
    var o = { kind: kind, x: x }, H = L.sup.H, sof = P1 + H;
    /* the column: a pier to the head, or (fixed) taller, with the beam cast into it */
    if (kind === 'fixed') { block(x - 0.2, x + 0.2, 0, sof + BH + 0.35, -0.2, 0.2, 's1c' + i, 7 + i, g); }
    else { block(x - 0.2, x + 0.2, 0, P1, -0.2, 0.2, 's1c' + i, 7 + i, g); o.b = L.sup.bearing(kind, { key: 'brg' + i }); o.b.group.position.set(x, P1, 0); g.add(o.b.group); }
    /* the beam end turns about the bearing's pivot */
    var pv = kind === 'fixed' ? sof : P1 + o.b.pivot; o.pv = pv;
    o.beam = new R.Group(); o.beam.position.set(x, pv, 0); g.add(o.beam);
    var x0 = kind === 'fixed' ? 0.12 : -0.15;
    block(x0, BL, sof - pv, sof - pv + BH, -BW / 2, BW / 2, 's1b' + i, 13 + i, o.beam, 'x');
    /* the far end: a timber crib with a bottle jack on it under the soffit; a push jack lying against the beam's end face */
    var fx = x + BL - 0.3; o.jl = L.props.jack(null, L.sup.jack); o.jl.group.position.set(fx, sof - 0.234, 0); g.add(o.jl.group); crib(g, fx, 0, sof - 0.234);
    /* lying on its side (its ram toward -x), its base against the post: ram tip = base x - 0.234 - extension */
    o.jx = x + BL + 0.244; o.jp = L.props.jack({ handle: false }, L.sup.jack); o.jp.group.rotation.z = Math.PI / 2; o.jp.group.position.set(o.jx, sof + BH / 2, 0); g.add(o.jp.group);
    post(g, o.jx + 0.06, sof + BH / 2); o.fx = fx;
    /* the arrows: up into the beam at the support, sideways (pin and fixed), turning (fixed) */
    o.up = L.bldg.arrow({ r: 0.0075 }); o.side = L.bldg.arrow({ r: 0.0075 }); o.curl = L.sup.curl({ r: 0.007 }); /* thin: the camera is close */ g.add(o.up, o.side, o.curl.group);
    return o;
  }
  function build1(g) {
    var o = { st: KINDS.map(function (k, i) { return station(g, XS1[i], k, i); }) };
    var d = cues.s1 && cues.s1.dur || 7.5;
    var ws = [wt('s1', 'roller', 0.2), wt('s1', 'pin', 2.6), wt('s1', 'fixed', 4.6)], t = 1.2;
    o.t0 = ws.map(function (w, i) { t = Math.max(i ? t + 5.6 : 1.2, w - 0.4); return t; });
    o.T = Math.max(o.t0[2] + 6.6, d + 1.5); void d;
    return o;
  }
  /* one station at local time u: push 0.7 to 2.1, release, lift 2.5 to 3.9, hold, arrows go by 5.2 */
  var SLIDE = 0.04, LIFT = 0.06;
  function station1(s, u) {
    var push = sm(u, 0.7, 2.0) * (1 - sm(u, 2.2, 2.5)), lift = sm(u, 2.6, 3.8) * (1 - sm(u, 4.6, 5.2)), on = sm(u, 0.4, 0.8) * (1 - sm(u, 4.9, 5.3));
    var held = s.kind !== 'roller', clamp = s.kind === 'fixed', sof = P1 + L.sup.H;
    /* roller: the beam slides with the push and stays; it turns with the lift (pin too); fixed: nothing moves */
    var slide = s.kind === 'roller' ? -SLIDE * sm(u, 0.7, 2.0) : 0, th = clamp ? 0 : Math.atan2(LIFT * lift, s.fx - s.x);
    s.beam.position.x = s.x + slide; s.beam.rotation.z = th; if (s.b) s.b.set(slide, th);
    /* the jacks: the push jack's ram follows the beam's end (a roller) or strains; the lift jack's ram rises (or strains) */
    s.jp.set(0.01 - slide); s.jl.set(clamp ? 0.001 : LIFT * lift + 0.001);
    var z = 0.34;
    s.up.set(V(s.x + (clamp ? 0.5 : 0), sof - 0.62, z), V(0, 1, 0), 0.56).fade(on);
    s.side.set(V(s.x - (clamp ? 0.1 : 0.62), sof + BH / 2, z), V(1, 0, 0), 0.5).fade(held ? on * Math.max(sm(u, 0.7, 1.4), 0.0) : 0);
    s.curl.set(V(s.x + 0.38, sof + BH / 2, z), 0.2, 1).fade(clamp ? on * sm(u, 2.6, 3.3) : 0);
    return Math.max(push, lift);
  }
  function apply1(t, o) {
    var ac = 0, cam = [{ t: 0, p: [1.0, 4.0, 11.6], q: [1.0, 0.9, 0] }];
    o.st.forEach(function (s, i) { var u = t - o.t0[i]; ac = Math.max(ac, u > 0 && u < 5.4 ? station1(s, u) : 0); if (u <= 0) station1(s, 0); else if (u >= 5.4) station1(s, 5.4);
      /* three quarter from a little higher and further (small visual points, 28 Nov): the support, the side push and the lift jack in view, the beam face no longer a wall */
      var cp = [s.x + 1.05, 2.4, 3.9], cq = [s.x + 0.35, 1.02, 0];
      cam.push({ t: o.t0[i] + 0.5, p: cp, q: cq, mv: i ? 1.6 : 1.4 }, { t: o.t0[i] + 5.3, p: cp, q: cq, mv: 0.2 }); });
    cam.push({ t: o.T - 0.2, p: [1.0, 4.0, 11.6], q: [1.0, 0.9, 0], mv: 1.8 });
    S.path(cam, t); void ac; /* the moves in step 1 are true size (40 mm, 60 mm): no note */
  }

  /* =====================================================================================================
     STEP 2: one beam on two column heads; pick the supports; Test: the sun warms it, then a sideways push
     ===================================================================================================== */
  var P2c = 1.3, SPAN = 4.4, BL2 = SPAN + 0.3, BH2 = 0.45, BW2 = 0.25, CHOICES = ['roller', 'pin', 'fixed'];
  var P2 = { l: 'roller', r: 'roller', run: -1, res: null };
  var RUN2 = 7.0, GROW = 0.05, CAM2 = { p: [0.3, 2.85, 7.5], q: [0.0, 1.3, 0] };
  function build2(g) {
    var o = { ends: [] }, H = L.sup.H, sof = P2c + H; o.sof = sof;
    [-1, 1].forEach(function (sx, i) {
      var x = sx * SPAN / 2, e = { x: x, sx: sx };
      block(x - 0.2, x + 0.2, 0, P2c, -0.2, 0.2, 's2c' + i, 21 + i, g);
      /* the column carried on up around the beam end (a fixed end): shown when chosen */
      e.cap = block(x - 0.2, x + 0.2, P2c, sof + BH2 + 0.3, -0.2, 0.2, 's2k' + i, 25 + i, g); e.cap.visible = false;
      e.pin = L.sup.bearing('pin', { key: 'b2p' }); e.roller = L.sup.bearing('roller', { key: 'b2r' });
      [e.pin, e.roller].forEach(function (b) { b.group.position.set(x, P2c, 0); g.add(b.group); });
      e.up = L.bldg.arrow({ r: 0.01 }); e.side = L.bldg.arrow({ r: 0.01 }); e.curl = L.sup.curl({ r: 0.009 }); g.add(e.up, e.side, e.curl.group);
      /* cracks at the seat: the column head under the bearing, on its face toward the span (front face) */
      e.cracks = [0, 1].map(function (j) { var c = L.force.crack({ plane: { o: V(x + sx * (j ? -0.12 : 0.1), P2c - 0.004, 0.2015), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, from: [0, 0], angle: -Math.PI / 2 + sx * (j ? -0.35 : 0.3), length: 0.42 + j * 0.1, width: 0.0045, branches: 0.5, wander: 0.7, seed: 11 + i * 3 + j }); g.add(c); return c; });
      e.tgt = L.view.target(0.5, 0.3, 0.46); e.tgt.position.set(x, P2c + 0.15, 0); g.add(e.tgt);
      o.ends.push(e);
    });
    /* the beam: its own material key (the squeeze tone shows when it cannot grow) */
    var bg = L.geo.block(-BL2 / 2, BL2 / 2, 0, BH2, -BW2 / 2, BW2 / 2, { seed: 31, cell: 0.07 }); o.beamMat = L.mat.concrete({ key: 's2beam', seed: 3.3, boards: 'x' });
    o.beam = L.mesh(bg, o.beamMat); L.force.field(o.beam, function () { return -1; }); g.add(o.beam);
    o.push = L.bldg.arrow({ r: 0.012 }); g.add(o.push);
    return o;
  }
  function judge(l, r) {
    var n = (l === 'roller' ? 0 : 1) + (r === 'roller' ? 0 : 1), fx = l === 'fixed' || r === 'fixed';
    if (l === 'roller' && r === 'roller') return { ok: false, kind: 'rolls' };
    if ((l === 'pin' && r === 'roller') || (l === 'roller' && r === 'pin')) return { ok: true, kind: 'ok' };
    if (n === 1 && fx) return { ok: false, kind: 'clamped' };
    return { ok: false, kind: 'cracks' };
  }
  function refresh2(o) {
    var r = P2.res, a = P2.run < 0 ? 0 : P2.run, sof = o.sof, H = L.sup.H;
    if (!St.cam) S.path(r ? [CAM2, { t: 0.6, p: [0.3, 2.6, 7.0], q: [0.0, 1.35, 0], mv: 0.6 }] : [CAM2], a);
    var warm = r ? sm(a, 0.5, 2.6) : 0, push = r ? sm(a, 3.0, 4.2) * (1 - sm(a, 6.2, 6.9)) : 0, test = r ? sm(a, 0.2, 0.6) * (1 - sm(a, 6.3, 6.9)) : 0;
    var ends = [P2.l, P2.r], free = ends.map(function (k) { return k === 'roller'; }), g = GROW * warm, dL = 0, dR = 0;
    /* growth: a roller end moves out; both rollers: each half; both held: nothing moves, the beam is squeezed */
    if (free[0] && free[1]) { dL = -g / 2; dR = g / 2; } else if (free[0]) dL = -g; else if (free[1]) dR = g;
    /* the push from the right: two rollers slide off to the left and the right end drops off its seat */
    var roll = r && r.kind === 'rolls' ? sm(a, 3.0, 4.6) : 0, drop = r && r.kind === 'rolls' ? sm(a, 4.5, 5.1) : 0;
    dL -= 0.4 * roll; dR -= 0.4 * roll;
    var L0 = BL2, len = L0 + (dR - dL), cx = (dL + dR) / 2;
    o.beam.scale.x = len / L0; o.beam.position.set(cx, sof, 0);
    var tilt = -drop * Math.atan2(0.2, SPAN); o.beam.rotation.z = tilt;
    if (drop > 0) { var lx = -SPAN / 2 + dL + 0.15; o.beam.position.x = cx + (o.beam.position.x - cx); o.beam.position.y = sof + Math.sin(tilt) * (cx - lx); }
    o.ends.forEach(function (e, i) {
      var k = ends[i]; e.pin.group.visible = k === 'pin'; e.roller.group.visible = k === 'roller'; e.cap.visible = k === 'fixed';
      var slide = i === 0 ? dL : dR; e.roller.set(Math.max(-0.2, Math.min(0.2, slide)), drop ? tilt : 0); e.pin.set(0, 0);
      e.tgt.visible = !r && P2.run < 0;
      var held = k !== 'roller', z = 0.36;
      e.up.set(V(e.x - e.sx * 0.36, P2c - 0.42, 0.05), V(0, 1, 0), 0.6).fade(test * (1 - drop));
      /* the push comes from the right: the held end pushes back to the right */
      var sideOn = held && (r && r.kind !== 'rolls') ? push : 0; if (r && r.kind === 'cracks') sideOn = push;
      e.side.set(V(e.x - 0.68, P2c + 0.12, z), V(1, 0, 0), 0.46).fade(sideOn); /* at the seat, beside the bearing: where the support pushes back */
      e.curl.set(V(e.x - e.sx * 0.45, sof + BH2 / 2, z), 0.22, e.sx).fade(k === 'fixed' ? (r && r.kind === 'clamped' && a > 4 ? 1 : Math.max(push, warm * 0.6) * test) : 0); /* a clamped end keeps its turning arrow after the Test */
      var cr = r && r.kind === 'cracks' && held ? sm(a, 1.0, 2.8) : 0; e.cracks.forEach(function (c) { c.grow(cr); });
    });
    o.push.set(V(BL2 / 2 + 0.85 + dR, sof + BH2 / 2, 0.0), V(-1, 0, 0), 0.8).fade(push);
    L.force.show(o.beamMat, r && r.kind === 'cracks' ? 0.45 * sm(a, 0.8, 2.4) * (1 - sm(a, 6.2, 6.9)) : 0);
    /* the sun warms the beam: a warmer, stronger sun while it grows */
    S.sun.intensity = 3.1 * (1 + 0.25 * warm * (1 - sm(a, 2.8, 3.4))); S.sun.color.setRGB(1, 0.94 - 0.06 * warm, 0.86 - 0.12 * warm);
    S.note(r && a > 0.4 && a < 6.4 ? NOTE : '');
    L.moved();
  }
  var TEXT = { ok: 'Right. One pin and one roller: it stays put and is free to grow.', rolls: 'Two rollers: nothing holds it sideways, so it rolls off.',
    cracks: 'Both ends are held, so it cannot grow: the seats crack.', clamped: 'Nothing breaks, but one end is clamped: that is not simply supported.' };
  function chips(name, key, cur) { return '<div class="sc-row"><span>' + name + '</span><span class="sc-chips">' + CHOICES.map(function (v) { return '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + v + '</button>'; }).join('') + '</span></div>'; }
  function controls2(el) {
    el.innerHTML = chips('Left end', 'l', P2.l) + chips('Right end', 'r', P2.r);
    function mark() { ['l', 'r'].forEach(function (k) { el.querySelectorAll('[data-' + k + ']').forEach(function (b) { b.className = b.getAttribute('data-' + k) === P2[k] ? 'on' : ''; }); }); }
    ['l', 'r'].forEach(function (k) { el.querySelectorAll('[data-' + k + ']').forEach(function (b) { b.addEventListener('click', function () {
      if (P2.run >= 0 && P2.run < RUN2) return; P2[k] = b.getAttribute('data-' + k); P2.run = -1; P2.res = null; ctx.result(null); mark(); if (G[1]) refresh2(G[1].o); }); }); });
  }
  function test2() {
    if (P2.run >= 0 && P2.run < RUN2) return;
    P2.res = judge(P2.l, P2.r); P2.run = 0; ctx.busy(true); ctx.result(null);
  }
  function tick2(dt, o) {
    var busy = false;
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); ctx.result(P2.res.ok, TEXT[P2.res.kind]); if (P2.res.ok) ctx.done(1); }
    }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.l = 'roller'; P2.r = 'roller'; P2.run = -1; P2.res = null; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); }

  var CSS = '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff;min-width:52px}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2 }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (L0) { return ctx.script(ctx.base + '../../lib/bldg.js').then(function () { return ctx.script(ctx.base + '../../lib/support.js'); }).then(function () { window.V4Lib.bldg(L0); window.V4Lib.support(L0); return L0; }); })];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['bottle_jack']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE;
        var st = document.createElement('style'); st.id = 'supcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 6 }); S.tick = tick;
        L.bldg.site(S.scene, { y: 0, x0: -22, x1: 22, z0: -20, z1: 16, patches: [[-12, 9], [10, 7], [-9, -13], [13, -11]], heaps: [[-16, -12], [17, -14]] });
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { l: P2.l, r: P2.r, run: P2.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (l, r) { St.cam = false; P2.l = l; P2.r = r; P2.run = -1; P2.res = null; ctx.result(null); controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); },
          judge: judge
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
      S.sun.intensity = 3.1; S.sun.color.setRGB(1, 0.94, 0.86);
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
      var s = document.getElementById('supcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();

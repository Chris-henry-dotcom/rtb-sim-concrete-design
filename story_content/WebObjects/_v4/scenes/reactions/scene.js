/* BDCBD501 v4, Unit 2, scene "Support reactions" (manual Topic 2.3, T L2134-L2273; storyboard fix/v4/STORYBOARD.md, scene 5).
   Numbers: rules.js on calc.js (fix/v4/reactions.test.mjs). 3 steps (texts in ../../course.js):
   1 watch (image89, image90): an 8 m floor beam on a steel pin bearing (A) and a roller bearing (B) on two cast column heads,
     a strip of slab with screed and tiles on it. The floor's weight shows as a row of thin arrows (5 kN per metre); they gather
     into one 40 kN arrow at mid span; the real things go faint and the free body diagram of image89 is drawn in the same place
     (beam outline, pin triangle, roller circle, ground hatching, 8 m); 20 kN rises at A and at B; the diagram fades back.
   2 practice (image87): the same beam, bare; one pallet of cement bags (20 kN = 40 bags of 50 kg; more than 20 kN is a second
     pallet on top). Load and distance from A on the card; the reactions grow and shrink live under the bearings, the squeeze
     in each column follows its reaction, the beam's bending field follows the load. Pass: A carries 12.5 kN (within 0.25).
   3 practice (image90): the first pallet stays at 3 m (20 kN); a second load is moved. Pass: both reactions equal (0.25 kN).
   Every step is a pure function of its own time or its state (QA: window.__v4scene). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'support-reactions', V4 = window.V4;
  var L, R, S, ctx, Bd, E, Pt, cues = {}, K = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    r1: 'Take the beam out and draw only its forces. Forty kilonewtons down, twenty up at each end.',
    r2: 'Move the load toward A and A carries more. Make A carry twelve and a half.',
    r3: 'Add a second load. Place it so both ends carry the same.'
  };
  var XA = -4, XB = 4, TOPC = 2.7, CW = 0.35, BD = 0.5, BW = 0.3, X0 = -4.2, X1 = 4.2, ZF = 0.72, KA = 0.04, KR = 0.06, KL = 0.03; /* arrow metres per kN */
  var Y0, Y1, HP, HR; /* beam soffit and top; bearing heights (set in mount) */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase().replace(/[^a-z0-9.]/g, '') === tok) return c.times[i][0]; return dflt; }
  function f1(x) { return (Math.round(x * 100) / 100).toString(); }
  var V = function (x, y, z) { return new R.Vector3(x, y, z); };
  var UP = null, DOWN = null;
  function wx(xa) { return XA + xa; } /* world x of a distance from A */

  /* fade a list of materials (the real things go faint under the diagram) */
  function fadeMats(list, a) {
    list.forEach(function (m) { var tr = a < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = a; m.depthWrite = a > 0.5; });
  }
  function matsOf(g) { var out = []; g.traverse(function (o) { if (o.material && out.indexOf(o.material) < 0) out.push(o.material); }); return out; }

  /* the bending field of a simply supported beam: moment shape from the loads, top squeezed, bottom pulled */
  function bendFn(loads, udl) {
    function M(x) { var r = E.reactions(loads), m = r.RA * x; loads.forEach(function (l) { if (x > l[1]) m -= l[0] * (x - l[1]); }); if (udl) m = udl * x * (8 - x) / 2; return m; }
    var mx = 1e-6; for (var i = 0; i <= 32; i++) mx = Math.max(mx, M(i / 4));
    return function (x, y) { var u = x - XA, m = u <= 0 || u >= 8 ? 0 : Math.max(0, M(u)) / mx; return -Math.sqrt(m) * Math.max(-1, Math.min(1, (y - (Y0 + BD / 2)) / 0.14)); };
  }

  /* the free body diagram of image89, drawn in the plane z = ZF: thin dark strokes (flat strips that face the camera's side) */
  function diagram(g) {
    var mat = new R.MeshBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: R.DoubleSide }), D = new R.Group(), t = 0.024;
    var pos = [];  /* every stroke in ONE geometry (one draw call on a slow PC) */
    function seg(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy * t / 2, ny = ux * t / 2, ex = ux * t / 2, ey = uy * t / 2;
      var p0 = [a[0] - ex + nx, a[1] - ey + ny], p1 = [b[0] + ex + nx, b[1] + ey + ny], p2 = [b[0] + ex - nx, b[1] + ey - ny], p3 = [a[0] - ex - nx, a[1] - ey - ny];
      [p0, p1, p2, p0, p2, p3].forEach(function (q) { pos.push(q[0], q[1], ZF); }); }
    function poly(p, close) { for (var i = 0; i + 1 < p.length; i++) seg(p[i], p[i + 1]); if (close) seg(p[p.length - 1], p[0]); }
    poly([[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], true);                                   /* the beam */
    var GY = Y0 - 0.32;
    poly([[XA, Y0], [XA - 0.2, GY], [XA + 0.2, GY]], true);                                  /* pin at A */
    var ring = new R.Mesh(new R.RingGeometry(0.155 - t / 2, 0.155 + t / 2, 48), mat); ring.position.set(XB, Y0 - 0.16, ZF); ring.renderOrder = 9; D.add(ring); /* roller at B */
    [XA, XB].forEach(function (x) { seg([x - 0.34, GY], [x + 0.34, GY]); for (var i = 0; i < 6; i++) { var hx = x - 0.3 + i * 0.12; seg([hx, GY], [hx - 0.09, GY - 0.1]); } });
    var sg = new R.BufferGeometry(); sg.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); var sm2 = new R.Mesh(sg, mat); sm2.renderOrder = 9; sm2.frustumCulled = false; D.add(sm2);
    D.visible = false; g.add(D);
    D.fade = function (a) { mat.opacity = 0.92 * cl(a); D.visible = a > 0.01; };
    D.GY = GY; return D;
  }

  /* =====================================================================================================
     The set: ground, site, two column heads with a pin and a roller bearing, the 8 m beam
     ===================================================================================================== */
  function build(g) {
    var o = { g: g }, kk = L.quality.detail === 0 ? 2 : 1;
    o.ground = Bd.ground({ x0: -30, x1: 30, z0: -20, z1: 22, y: 0 }); g.add(o.ground);
    o.cmat = [Bd.strong(L.mat.concrete({ key: 'rx-colA', seed: 2.2 }), 1.4), Bd.strong(L.mat.concrete({ key: 'rx-colB', seed: 3.1 }), 1.4)];
    o.cols = [XA, XB].map(function (x, i) { var m = L.mesh(L.geo.block(x - CW / 2, x + CW / 2, 0, TOPC, -CW / 2, CW / 2, { seed: 41 + i, cell: 0.08 * kk }), o.cmat[i]); g.add(m); L.force.field(m, function () { return -1; }); return m; });
    o.pin = Pt.bearing('pin', XA, TOPC); g.add(o.pin);
    /* the roller is lower than the pin: a steel packing plate brings its top to the same level */
    var pk = L.mesh(new R.BoxGeometry(0.3, HP - HR, 0.3), L.mat.paint(0x5d665f, { key: 'bearing', rough: 0.55 })); pk.position.set(XB, TOPC + (HP - HR) / 2, 0); g.add(pk);
    o.roll = Pt.bearing('roller', XB, TOPC + (HP - HR)); g.add(o.roll); o.pack = pk;
    o.bmat = Bd.strong(L.mat.concrete({ key: 'rx-beam', seed: 1.6, boards: 'x' }), 1.3);
    o.beam = L.mesh(L.geo.block(X0, X1, Y0, Y1, -BW / 2, BW / 2, { seed: 5, cell: 0.07 * kk }), o.bmat); g.add(o.beam);
    /* step 1: a strip of the floor on the beam: 150 slab, screed and tiles */
    o.smat = L.mat.concrete({ key: 'rx-slab', seed: 2.7, boards: 'x' });
    o.slab = L.mesh(L.geo.block(X0, X1, Y1, Y1 + 0.15, -0.6, 0.6, { seed: 9, cell: 0.1 * kk }), o.smat); g.add(o.slab);
    o.fin = Bd.finishes({ x0: X0, x1: X1, z0: -0.6, z1: 0.6, y: Y1 + 0.15 }); o.fin.lay(1); g.add(o.fin.group);
    o.fade = matsOf(o.pin).concat(matsOf(o.roll), [o.pack.material], matsOf(o.fin.group)).filter(function (m, i, a) { return a.indexOf(m) === i; });
    o.D = diagram(g);
    /* arrows: the floor's row, the reactions (diagram and real), the loads of the practice steps */
    o.row = []; for (var i = 0; i <= 8; i++) { var a = Bd.arrow({ r: 0.009 }); g.add(a); o.row.push(a); }
    o.ar = { A: Bd.arrow({ r: 0.019 }), B: Bd.arrow({ r: 0.019 }), P: Bd.arrow({ r: 0.019 }), Q: Bd.arrow({ r: 0.019 }) };
    Object.keys(o.ar).forEach(function (k) { g.add(o.ar[k]); });
    o.lab = { w: S.label('5 kN/m', 'dim'), P: S.label('', 'dim'), A: S.label('', 'dim'), B: S.label('', 'dim'), Q: S.label('', 'dim'), nA: S.label('A', 'dim'), nB: S.label('B', 'dim') };
    o.dim = L.view.dim(S, { text: '8 m' }); o.dx = L.view.dim(S, { text: '' });
    /* the pallets: the moved load (two pallets: the second goes on top above 20 kN) and the fixed one of step 3 */
    o.pal = [Pt.pallet({ seed: 3 }), Pt.pallet({ seed: 5 }), Pt.pallet({ seed: 8 })];
    o.pal.forEach(function (p) { p.visible = false; g.add(p); });
    o.target = L.view.target(1.26, 0.2, 0.86); o.target.visible = false; g.add(o.target);
    return o;
  }

  /* =====================================================================================================
     Step 1: the free body diagram
     ===================================================================================================== */
  function T1() {
    var c = {}; c.U = 0.5; c.G = Math.max(2.4, wt('r1', 'forty', 2.9) - 0.6); c.D = c.G + 1.5; c.R = Math.max(c.D + 1.4, wt('r1', 'twenty', 4.6));
    c.Z = c.R + 3.4; c.T = Math.max(dur('r1') + 1.5, c.Z + 2.6); return c;
  }
  function apply1(t) {
    var o = K, c = o.c, top = Y1 + 0.15 + 0.055 + 0.04;
    var side = sm(t, c.G + 0.6, c.D + 1.4) * (1 - sm(t, c.Z + 0.4, c.Z + 2.4));
    var P0 = [-3.0, 5.2, 12.0], Q0 = [0.0, 2.6, 0], P1 = [-0.1, 3.3, 13.4], Q1 = [-0.1, 3.0, 0];
    S.look(P0.map(function (v, i) { return v + (P1[i] - v) * side; }), Q0.map(function (v, i) { return v + (Q1[i] - v) * side; }));
    var row = sm(t, c.U, c.U + 1.4) * (1 - sm(t, c.Z, c.Z + 1.2)), gat = sm(t, c.G, c.G + 1.6), ghost = sm(t, c.D, c.D + 1.2) * (1 - sm(t, c.Z, c.Z + 1.6));
    /* the floor's weight: a row of thin arrows, gathering into one at mid span */
    o.row.forEach(function (a, i) {
      var x0 = XA + i, x = x0 * (1 - gat), mid = i === 4, f = row * cl((t - c.U) / 0.08 - i * 1.2), len = mid ? 0.45 + (40 * KA - 0.45) * gat : 0.45;
      a.fade(mid ? f : f * (1 - sm(gat, 0.55, 1))); a.set(V(x, top + len, ZF * ghost), DOWN, len);
    });
    o.lab.w.at(0, top + 0.72, ZF * ghost); o.lab.w.show(row * (1 - sm(gat, 0.1, 0.5)));
    o.lab.P.text('40 kN'); o.lab.P.at(0.5, top + 40 * KA * 0.6, ZF * ghost); o.lab.P.show(row * sm(gat, 0.7, 1));
    /* the real things go faint, the diagram is drawn in their place */
    var gA = 1 - 0.82 * ghost; L.view.xray([o.beam, o.slab, o.cols[0], o.cols[1]], 0.82 * ghost); fadeMats(o.fade, gA);
    o.D.fade(ghost); o.lab.nA.at(XA - 0.42, Y1 + 0.12, ZF); o.lab.nA.show(ghost); o.lab.nB.at(XB + 0.42, Y1 + 0.12, ZF); o.lab.nB.show(ghost);
    o.dim.set(V(XA, o.D.GY, ZF), V(XB, o.D.GY, ZF), V(0, -1.25, 0)); o.dim.show(ghost);
    /* the reactions rise at A and B */
    var re = sm(t, c.R, c.R + 1.3) * (1 - sm(t, c.Z, c.Z + 1.0)), u = E.udl();
    [['A', XA, u.RA, 0.55], ['B', XB, u.RB, 0.55]].forEach(function (q) {
      var len = q[2] * KA * re; o.ar[q[0]].fade(re).set(V(q[1], o.D.GY - 0.06 - len, ZF), UP, len);
      o.lab[q[0]].text(f1(q[2]) + ' kN'); o.lab[q[0]].at(q[1] + q[3], o.D.GY - 0.06 - q[2] * KA / 2, ZF); o.lab[q[0]].show(re);
    });
    /* the squeeze in the columns and the bending in the beam, while the floor bears on them */
    var ld = row * (1 - ghost * 0.6); L.force.show(o.cmat, 0.3 * ld); L.force.show([o.bmat], 0.3 * ld);
  }

  /* =====================================================================================================
     Steps 2 and 3: pallets on the bare beam, the reactions live
     ===================================================================================================== */
  var P = { P: 20, x: 4.5, since: 9, run: -1, res: null, flash: 0, k: 2, fieldKey: '' };
  var RUN = 2.0;
  function loads() { return P.k === 3 ? [[E.P1, E.x1], [P.P, P.x]] : [[P.P, P.x]]; }
  function placeLoad(p0, p1, kN, xa) {
    var x = wx(xa); p0.visible = true; p0.position.set(x, Y1, 0); p0.stack(Math.min(10, kN / 2));
    p1.visible = kN > 20; p1.position.set(x + 0.015, Y1 + p0.userData.h, 0.01); p1.rotation.y = 0.012; if (kN > 20) p1.stack((kN - 20) / 2);
  }
  function apply23() {
    var o = K, ls = loads(), r = E.reactions(ls), sh = P.since < 1.8 || P.run >= 0 ? 1 : 1 - sm(P.since, 1.8, 2.6);
    if (!St.cam) S.look([0.6, 5.7, 13.6], [0.0, 3.5, 0]);
    placeLoad(o.pal[0], o.pal[1], P.P, P.x);
    o.pal[2].visible = P.k === 3; if (P.k === 3) { o.pal[2].position.set(wx(E.x1), Y1, 0); o.pal[2].stack(10); }
    /* the load arrows over the pallets, the reactions under the bearings in front of the column heads */
    var hP = Y1 + o.pal[0].userData.h * (P.P > 20 ? 2 : P.P / 20) + 0.15;
    o.ar.P.fade(sh).set(V(wx(P.x), hP + P.P * KL, 0.5), DOWN, P.P * KL); o.lab.P.text(P.P + ' kN'); o.lab.P.at(wx(P.x) + 0.5, hP + P.P * KL * 0.55, 0.5); o.lab.P.show(sh);
    var hQ = Y1 + o.pal[2].userData.h + 0.15;
    o.ar.Q.fade(P.k === 3 ? sh : 0).set(V(wx(E.x1), hQ + 20 * KL, 0.5), DOWN, 20 * KL); o.lab.Q.text('20 kN'); o.lab.Q.at(wx(E.x1) - 0.5, hQ + 20 * KL * 0.55, 0.5); o.lab.Q.show(P.k === 3 ? sh : 0);
    var green = P.flash > 0 ? 1 : 0;
    [['A', XA, r.RA, -0.62], ['B', XB, r.RB, 0.62]].forEach(function (q) {
      var len = Math.max(0.05, q[2] * KR), y0 = TOPC - 0.04 - len, a = o.ar[q[0]];
      a.fade(Math.max(sh, 0.0)).set(V(q[1], y0, CW / 2 + 0.08), UP, len);
      a.children.forEach(function (m) { if (m.material.side !== R.BackSide) m.material.color.setHex(green ? 0x6fcf7f : 0xf2efe8); });
      o.lab[q[0]].text(q[0] + '  ' + f1(q[2]) + ' kN'); o.lab[q[0]].at(q[1] + q[3], y0 + len / 2, CW / 2 + 0.08); o.lab[q[0]].show(sh);
    });
    /* the distance from A while it changes, beside the beam under its soffit */
    var dxs = P.since < 1.8 ? 1 : 1 - sm(P.since, 1.8, 2.6); if (P.run >= 0) dxs = 0;
    o.dx.text(f1(P.x) + ' m'); o.dx.set(V(XA, Y0, BW / 2), V(wx(P.x), Y0, BW / 2), V(0, -0.34, 0.12)); o.dx.show(dxs);
    /* the squeeze in each column follows its reaction; the bending in the beam follows the loads */
    var key = ls.map(function (l) { return l.join(','); }).join(';'); if (key !== P.fieldKey) { P.fieldKey = key; L.force.field(o.beam, bendFn(ls)); }
    L.force.show([o.cmat[0]], 0.08 + 0.3 * cl(r.RA / 40)); L.force.show([o.cmat[1]], 0.08 + 0.3 * cl(r.RB / 40)); L.force.show([o.bmat], 0.25);
    o.target.visible = P.run < 0 && !(P.res && P.res.ok);
    o.target.position.set(wx(P.x), Y1 + 0.1, 0);
  }
  function stepper(id, label, val, unit) {
    return '<div class="sc-row"><span>' + label + '</span><span class="sc-step"><button data-c="' + id + '" data-v="-1" aria-label="Less">−</button><output id="rx' + id + '">' + val + unit + '</output><button data-c="' + id + '" data-v="1" aria-label="More">+</button></span></div>';
  }
  function controls23(el) {
    if (!el) return;
    el.innerHTML = stepper('P', P.k === 3 ? 'Second load' : 'Load', P.P, ' kN') + stepper('x', 'Distance from A', P.x, ' m');
    el.querySelectorAll('button[data-c]').forEach(function (b) { b.addEventListener('click', function () { nudge(b.dataset.c, +b.dataset.v); }); });
  }
  function nudge(c, d) {
    if (c === 'P') P.P = Math.max(10, Math.min(40, P.P + 5 * d));
    else { var x = P.x; do { x = Math.round((x + 0.5 * d) * 2) / 2; } while (P.k === 3 && !E.free3(x) && x > 0.5 && x < 7.5); if (x >= 0.5 && x <= 7.5 && (P.k !== 3 || E.free3(x))) P.x = x; }
    P.since = 0; P.run = -1; P.res = null; P.flash = 0; ctx.result(null); ctx.busy(false);
    var el = ctx.controls(); if (el) { var a = el.querySelector('#rxP'), b = el.querySelector('#rxx'); if (a) a.textContent = P.P + ' kN'; if (b) b.textContent = P.x + ' m'; }
    if (K) apply23();
  }
  function test23() { if (P.run >= 0 && P.run < RUN) return; P.res = P.k === 3 ? E.check3(P.P, P.x) : E.check2(P.P, P.x); P.run = 0; ctx.busy(true); ctx.result(null); }
  function tick23(dt) {
    var busy = false;
    if (P.since < 2.6) { P.since += dt; busy = true; }
    if (P.flash > 0) { P.flash = Math.max(0, P.flash - dt); busy = true; }
    if (P.run >= 0 && P.run < RUN) {
      P.run = Math.min(RUN, P.run + dt); busy = true;
      if (P.run >= RUN) { ctx.busy(false); var r = P.res;
        if (P.k === 2) {
          if (r.ok) { ctx.result(true, 'Right. A carries 12.5 kN and B ' + f1(r.RB) + ' kN.'); ctx.done(1); P.flash = 1.6; }
          else if (r.why === 'less' && P.P * 7.5 / 8 < 12.5 - 0.25) ctx.result(false, 'A carries ' + f1(r.RA) + ' kN. This load is too light, even next to A.');
          else ctx.result(false, 'A carries ' + f1(r.RA) + ' kN. Move the load ' + (r.why === 'more' ? 'away from A.' : 'toward A.'));
        } else {
          if (r.ok) { ctx.result(true, 'Right. ' + f1(r.RA) + ' kN at each end.'); ctx.done(2); P.flash = 1.6; }
          else ctx.result(false, 'A carries ' + f1(r.RA) + ' kN, B ' + f1(r.RB) + ' kN. Move it toward ' + (r.why === 'A' ? 'B.' : 'A.'));
        } }
    }
    if (busy) apply23(); return busy;
  }
  function reset23() { P.P = 20; P.x = P.k === 3 ? 7 : 4.5; P.run = -1; P.res = null; P.since = 9; P.flash = 0; ctx.result(null); ctx.busy(false); controls23(ctx.controls()); if (K) apply23(); }

  var FX1 = '<p class="fx">W = 5 × 8 = 40 kN</p><p class="fx">RB × 8 = 40 × 4, RB = 20 kN</p><p class="fx">RA = 40 − 20 = 20 kN</p>';
  var FX2 = '<p class="fx">RA = P × (8 − x) / 8</p><p class="fx">RB = P × x / 8</p>';
  var FX3 = '<p class="fx">RA = (20 × 5 + P × (8 − x)) / 8</p><p class="fx">RB = (20 × 3 + P × x) / 8</p>';
  var CSS = '#dB .fx{font:italic 600 16px Georgia,serif;margin:8px 0 0}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step button:hover{background:rgba(255,255,255,.12)}.sc-step output{min-width:52px;text-align:center;font-variant-numeric:tabular-nums}';
  var STEPS = [
    { apply: function (t) { apply1(t); }, tools: { fx: FX1 } },
    { practice: true, tick: tick23, controls: controls23, test: test23, reset: reset23, tools: { fx: FX2 } },
    { practice: true, tick: tick23, controls: controls23, test: test23, reset: reset23, tools: { fx: FX3 } }
  ];
  function quiet() {
    if (!K) return; var o = K;
    Object.keys(o.lab).forEach(function (k) { o.lab[k].show(0); }); Object.keys(o.ar).forEach(function (k) { o.ar[k].fade(0); });
    o.row.forEach(function (a) { a.fade(0); }); o.D.fade(0); o.dim.show(0); o.dx.show(0); o.target.visible = false;
    L.view.xray([o.beam, o.slab, o.cols[0], o.cols[1]], 0); fadeMats(o.fade, 1);
  }
  function useStep(k) {
    var o = K, one = k === 0; quiet();
    o.slab.visible = one; o.fin.group.visible = one; o.pal.forEach(function (p) { p.visible = false; });
    if (one) { L.force.field(o.beam, bendFn([], 5)); P.fieldKey = ''; }
  }
  function applyNow() { if (!K) return; if (St.k === 0) apply1(St.t); else if (St.k > 0) apply23(); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !K) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt)) S.moved();
  }
  function warm(g) {
    var hid = [], ren = ctx.renderer();
    g.traverse(function (o) { if (!o.visible) { hid.push(o); o.visible = true; } });
    try { ren.compile(S.scene, S.cam); } catch (e) { console.error(e); }
    hid.forEach(function (o) { o.visible = false; });
  }
  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return ctx.script('lib/bldg.js').then(function () { window.V4Lib.bldg(Lb); return Lb; }); }),
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); }), ctx.script(ctx.base + '../../lib/parts.js')];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; R = L.THREE; Bd = L.bldg; E = window.V4Reactions; UP = V(0, 1, 0); DOWN = V(0, -1, 0);
        var st = document.createElement('style'); st.id = 'rxcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 7 }); S.tick = tick; Pt = L.props.dress(window.V4Parts(L, S));
        HP = Pt.bearing('pin', 0, 0).userData.h; HR = Pt.bearing('roller', 0, 0).userData.h; Y0 = TOPC + HP; Y1 = Y0 + BD;
        Bd.site(S.scene, { x0: -20, x1: 20, z0: -14, z1: 12 });
        var g = new R.Group(); S.scene.add(g);
        K = build(g); K.c = T1();
        window.__v4hookR = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['r' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(), ls = St.k > 0 ? E.reactions(loads()) : null; return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p: { P: P.P, x: P.x, run: P.run, RA: ls && ls.RA, RB: ls && ls.RB } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, S: S, K: K, lines: LINES, cues: cues,
          /* QA: put the moved load somewhere at once */
          set: function (kN, x) { P.P = kN; P.x = x; P.run = -1; P.res = null; P.since = 0; St.cam = false; controls23(ctx.controls()); apply23(); S.draw(); }
        };
        return S.ready.then(function () { warm(S.scene); useStep(0); window.__v4scene = window.__v4hookR; });
      });
    },
    enter: function (k) {
      var st = STEPS[k];
      S.hold(true); S.note(''); S.home(); S.wide(false); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      useStep(k);
      if (k === 0) { K.c = T1(); St.T = K.c.T; }
      else { P.k = k + 1; P.P = 20; P.x = k === 1 ? 4.5 : 7; P.run = -1; P.res = null; P.since = 0.2; P.flash = 0; P.fieldKey = ''; ctx.result(null); ctx.busy(false); controls23(ctx.controls()); }
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function () {
        if (!S || my !== enterId) return; S.hold(false); St.playing = St.T > 0; if (k > 0) P.since = 0; applyNow(); S.draw();
        ctx.say('r' + (k + 1), LINES['r' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) { S.note(''); quiet(); } },
    unmount: function () {
      var s = document.getElementById('rxcss'); if (s) s.remove();
      enterId++; St.k = -1; St.playing = false; if (K) fadeMats(K.fade, 1); delete window.__v4scene; delete window.__v4hookR;
      if (S) { S.dispose(); S = null; } K = null;
    }
  });
})();

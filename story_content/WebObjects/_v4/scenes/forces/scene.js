/* BDCBD501 v4, Unit 4, scene "Internal forces" (manual Topic 4.1, T L3163-L3231; storyboard fix/v4/STORYBOARD.md, scene 9).
   An 8 m beam (300 x 500) on a steel pin bearing at A and a roller bearing at B, on two column heads in the workshop; a pallet of
   40 cement bags (20 kN) on it. 2 steps (texts in ../../course.js):
   1 watch: the prop under the beam is struck, the beam takes the load: squeeze at the top and pull at the bottom, deepest at
     mid span; near each support a slice slides a hair past its neighbour (shear, shown larger); then the shear and the bending
     draw under the beam from A to B (image104): the shear jumps under the load, and where it crosses zero the bending peaks.
   2 practice: move the pallet; both diagrams and both fields follow live. Test passes with the load at mid span (4 m): 40 kNm.
   Numbers: rules.js (M = P a (L - a) / L; the manual prints M = PL for a central load, errata E-15: PL / 4 = 40 is used).
   Every step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'internal-forces', V4 = window.V4, X = null;
  var L, R, W, S, P, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0, said: false }, enterId = 0;
  var LINES = {
    s1: 'Shear jumps where the load sits. Where it crosses zero, the bending is greatest.',
    s2: 'Move the load and watch both diagrams. Find where the bending is greatest.'
  };
  /* the beam: span 8 m between bearing centres, 300 wide, 500 deep, soffit 2.75 m above the floor */
  var B = { xA: -4, xB: 4, x0: -4.22, x1: 4.22, y0: 2.75, h: 0.5, b: 0.3 }; B.y1 = B.y0 + B.h; B.yc = B.y0 + B.h / 2; B.zf = B.b / 2;
  var DG = { z: 0.42, yM: 2.2, sM: 0.016, yV: 1.2, sV: 0.028 }; /* as image104: M right under the beam, V below it */ /* the diagrams' plane and scales: 10 kN -> 0.28 m, 40 kNm -> 0.64 m (clear of the floor and the things by the wall) */
  var PKN = 20;
  var NOSKIN = /noskin/.test(location.hash); /* QA: compare with the library's own field alone */

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0]; return dflt; }
  function wend(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][1]; return dflt; }
  function fmt(v) { var r = Math.round(Math.abs(v) * 10) / 10; return (v < 0 && r > 0 ? '−' : '') + r; }
  function cyl(r, len, mat, seg) { return L.mesh(new R.CylinderGeometry(r, r, len, seg || 20), mat); }
  function seg(pts, op) {
    var g = new R.BufferGeometry().setFromPoints(pts.map(function (p) { return V(p[0], p[1], p[2]); })), m = new R.LineBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0 });
    var l = new R.LineSegments(g, m); l.visible = false; l.renderOrder = 8; l.fade = function (a) { m.opacity = (op || 0.85) * cl(a); l.visible = a > 0.01; return l; }; return l;
  }

  /* ---------- the set: column heads, bearings, beam ---------- */
  function setUp(g, key) {
    var o = { key: key }, pin = P.bearing('pin', B.xA, 0), rol = P.bearing('roller', B.xB, 0);
    pin.position.y = B.y0 - pin.userData.h; rol.position.y = B.y0 - rol.userData.h; g.add(pin, rol);
    g.add(P.pier(B.xA, pin.position.y - 0.014, { seed: 41 }), P.pier(B.xB, rol.position.y - 0.014, { seed: 43 })); /* 14 mm of mortar bedding between head and plate */
    /* mortar bedding under each base plate */
    [[B.xA, pin.position.y], [B.xB, rol.position.y]].forEach(function (q) { var bd = L.mesh(L.geo.block(q[0] - 0.145, q[0] + 0.145, q[1] - 0.014, q[1], -0.145, 0.145, { seed: 3, cell: 0.03, chips: 0.3 }), L.mat.concrete({ key: 'bed', face: 'smooth', tone: 0.72 })); bd.position.y = 0; g.add(bd); });
    o.beam = P.beamMesh(B.x0, B.x1, B.y0, B.h, B.b, { key: key + '-beam', seed: 1.7 }); g.add(o.beam);
    o.bm = o.beam.material;
    o.skin = P.fieldSkin(new R.Box3(V(B.x0, B.y0, -B.b / 2), V(B.x1, B.y1, B.b / 2))); g.add(o.skin.mesh);
    o.pallet = P.pallet({ seed: 3 }); o.pallet.position.set(0, B.y1, 0); g.add(o.pallet);
    /* reaction arrows in front of the column heads, the load arrow in front of the pallet; values beside them */
    o.aA = L.force.arrow({ r: 0.012 }); o.aB = L.force.arrow({ r: 0.012 }); o.aP = L.force.arrow({ r: 0.012 }); g.add(o.aA, o.aB, o.aP);
    o.lA = S.label('', 'dim'); o.lB = S.label('', 'dim'); o.lP = S.label('', 'dim'); [o.lA, o.lB, o.lP].forEach(function (l) { l.g = g; });
    /* the two diagrams under the beam, in a plane just in front of the columns */
    o.dV = P.diagram({ y0: DG.yV, z: DG.z, xA: B.xA, xB: B.xB, scale: DG.sV, colour: 0x6b7178 });
    o.dM = P.diagram({ y0: DG.yM, z: DG.z, xA: B.xA, xB: B.xB, scale: DG.sM, colour: 0x6b7178, below: true });
    g.add(o.dV.group, o.dM.group);
    o.nV = S.label('<i>V</i>', 'dim'); o.nM = S.label('<i>M</i>', 'dim'); o.nV.g = o.nM.g = g;
    o.nV.at(B.xB - 0.22, DG.yV + 0.12, DG.z); o.nM.at(B.xB - 0.22, DG.yM + 0.12, DG.z); /* names at the right end, as in image104 */
    o.vL = S.label('', 'dim'); o.vR = S.label('', 'dim'); o.vM = S.label('', 'dim'); [o.vL, o.vR, o.vM].forEach(function (l) { l.g = g; });
    /* thin drop lines from the bearings down to the diagrams, and the dotted line under the load */
    o.drops = seg([[B.xA, B.y0 - 0.15, DG.z], [B.xA, DG.yV - 0.05, DG.z], [B.xB, B.y0 - 0.15, DG.z], [B.xB, DG.yV - 0.05, DG.z]], 0.35); g.add(o.drops);
    o.dot = P.dashed([[0, B.y0 - 0.06, DG.z], [0, DG.yV - 0.38, DG.z]], { dash: 0.04, gap: 0.03 }); g.add(o.dot);
    return o;
  }
  /* the pattern of the forces for the load at a (m from A): reactions, shear and bending lines, the field in the beam */
  function forces(o, a) {
    var r = X.at(a); o.r = r;
    if (o._fa !== a) {
      o._fa = a; var Mref = X.Mmid;
      var fn = function (x, y) { var s = Math.max(0, Math.min(8, x - B.xA)), m = X.M(a, s); return -(m / Mref) * (y - B.yc) / (B.h / 2) * 1.15; };
      o.skin.set(fn); /* the field skin (lib/parts.js variant): the library's tint is too faint on a beam seen from 10 m */
      o.pallet.position.x = B.xA + a;
      o.vPts = [[B.xA, 0], [B.xA, r.RA], [B.xA + a, r.RA], [B.xA + a, r.RA - PKN], [B.xB, r.RA - PKN], [B.xB, 0]];
      o.mPts = []; for (var i = 0; i <= 80; i++) { var s = 8 * i / 80; if (s > a && o.mPts.length && o.mPts[o.mPts.length - 1][0] < B.xA + a) o.mPts.push([B.xA + a, r.Mmax]); o.mPts.push([B.xA + s, X.M(a, s)]); }
      o.dot.position.x = B.xA + a;
    }
    return r;
  }
  function arrows(o, a, aR, aP, lab) {
    var r = o.r, yA = B.y0 - 0.16, k = 0.045;
    o.aA.fade(aR).set(V(B.xA, yA - r.RA * k - 0.05, 0.28), V(0, 1, 0), r.RA * k + 0.05);
    o.aB.fade(aR).set(V(B.xB, yA - r.RB * k - 0.05, 0.28), V(0, 1, 0), r.RB * k + 0.05);
    o.aP.fade(aP).set(V(B.xA + a, B.y1 + 0.7, 0.5), V(0, -1, 0), 0.62);
    o.lA.text(fmt(r.RA) + ' kN').at(B.xA + 0.2, yA - 0.2, 0.28).show(aR * lab); o.lB.text(fmt(r.RB) + ' kN').at(B.xB - 0.2, yA - 0.2, 0.28).show(aR * lab);
    o.lP.text(PKN + ' kN').at(B.xA + a + 0.2, B.y1 + 0.95, 0.5).show(aP * lab);
  }
  function diagrams(o, a, rV, rM, show, vals) {
    var r = o.r; o.dV.set(o.vPts, rV).show(show); o.dM.set(o.mPts, rM).show(show);
    o.nV.show(show); o.nM.show(show); o.drops.fade(show);
    var xa = B.xA + a;
    o.vL.text(fmt(r.RA) + ' kN').at((B.xA + xa) / 2, DG.yV + r.RA * DG.sV + 0.1, DG.z).show(vals[0]);
    o.vR.text(fmt(r.RA - PKN) + ' kN').at((xa + B.xB) / 2, DG.yV + (r.RA - PKN) * DG.sV - 0.1, DG.z).show(vals[1]);
    o.vM.text(fmt(r.Mmax) + ' kNm').at(xa + 0.08, DG.yM - r.Mmax * DG.sM - 0.13, DG.z).show(vals[2]);
  }

  /* =====================================================================================================
     STEP 1: watch (image104)
     ===================================================================================================== */
  function build1(g) {
    var o = setUp(g, 'f1'); forces(o, 4);
    /* a steel prop under mid span holds the beam until it is struck */
    o.prop = new R.Group(); g.add(o.prop);
    var gal = L.mat.bright({ rough: 0.55 }), dk = L.mat.dark(), top = B.y0;
    var o1 = cyl(0.03, 1.6, gal, 16); o1.position.set(0, 0.008 + 0.8, 0); o.prop.add(o1);
    o.inner = new R.Group(); o.prop.add(o.inner);
    var i1 = cyl(0.024, top - 1.6 - 0.02, gal, 16); i1.position.set(0, 1.6 + (top - 1.6 - 0.02) / 2, 0); o.inner.add(i1);
    var hd = L.mesh(new R.BoxGeometry(0.15, 0.008, 0.15), dk); hd.position.set(0, top - 0.004, 0); o.inner.add(hd);
    var c1 = cyl(0.042, 0.05, dk, 12); c1.position.set(0, 1.64, 0); o.prop.add(c1);
    var pin = cyl(0.007, 0.15, gal, 8); pin.rotation.x = Math.PI / 2; pin.position.set(0, 1.72, 0); o.inner.add(pin);
    var bp = L.mesh(new R.BoxGeometry(0.15, 0.008, 0.15), dk); bp.position.set(0, 0.004, 0); o.prop.add(bp);
    o.propMats = [gal, dk];
    /* shear: one slip plane near each support; the whole middle (and the pallet on it) slides down past the two end pieces */
    o.sl = [B.xA + 0.9, B.xB - 0.9];
    var zl = B.zf + 0.003, pts = [];
    o.sl.forEach(function (x) { pts.push([x, B.y0, zl], [x, B.y1, zl]); });
    o.cuts = seg(pts, 0.7); g.add(o.cuts);
    o.sh = [L.force.arrow({ r: 0.009 }), L.force.arrow({ r: 0.009 }), L.force.arrow({ r: 0.009 }), L.force.arrow({ r: 0.009 })]; o.sh.forEach(function (a) { g.add(a); });
    o.tSay = 6.2; o.T = Math.max(17, o.tSay + dur('s1') + 3.2);
    return o;
  }
  function apply1(t, o) {
    var tS = o.tSay, T = o.T;
    S.path([{ t: 0, p: [1.6, 3.7, 12.6], q: [0, 2.35, 0] }, { t: 3.2, p: [1.6, 3.3, 11.2], q: [0.15, 2.5, 0], mv: 2.6 }, { t: tS + 1.0, p: [1.2, 2.95, 10.7], q: [0, 2.3, 0], mv: 2.2 }], t);
    /* 1 the prop is struck: its head drops away from the soffit, it is carried out toward the camera and goes */
    var drop = sm(t, 0.7, 1.2), out = sm(t, 1.5, 2.6), fo = 1 - sm(t, 2.2, 2.6);
    o.inner.position.y = -0.04 * drop; o.prop.position.z = 1.1 * out; o.prop.visible = fo > 0.02;
    o.propMats.forEach(function (m) { m.transparent = fo < 0.999; m.opacity = fo; });
    var load = sm(t, 0.9, 2.2); o.skin.show(NOSKIN ? 0 : load);
    var aR = sm(t, 1.3, 1.9) * (1 - sm(t, 3.0, 3.5)); arrows(o, 4, aR, aR, 1);
    /* 2 shear: a slice near each support slides a hair past its neighbour (shown larger), then returns */
    var sh = sm(t, 3.4, 4.0) * (1 - sm(t, 5.0, 5.5)), dl = 0.05 * sh;
    if (o._sh !== sh) { o._sh = sh; var bf = sh > 0 ? function (x) { return [0, x > o.sl[0] + 0.002 && x < o.sl[1] - 0.002 ? -dl : 0, 0]; } : null; P.bend(o.beam, bf); P.bend(o.skin.mesh, bf); o.pallet.position.y = B.y1 - dl; }
    o.cuts.fade(sm(t, 3.1, 3.4) * (1 - sm(t, 5.4, 5.8)));
    var sa = sh; S.note(sh > 0.05 ? 'Shown larger' : '');
    /* one pair of arrows at each plane: the end piece pushes up, the middle pushes down */
    o.sh[0].fade(sa).set(V(o.sl[0] - 0.08, B.yc - 0.17, B.zf + 0.03), V(0, 1, 0), 0.34);
    o.sh[1].fade(sa).set(V(o.sl[0] + 0.08, B.yc + 0.17, B.zf + 0.03), V(0, -1, 0), 0.34);
    o.sh[2].fade(sa).set(V(o.sl[1] + 0.08, B.yc - 0.17, B.zf + 0.03), V(0, 1, 0), 0.34);
    o.sh[3].fade(sa).set(V(o.sl[1] - 0.08, B.yc + 0.17, B.zf + 0.03), V(0, -1, 0), 0.34);
    /* 3 the diagrams draw from A to B on the words: shear, then the dotted line at zero, then the bending to its peak */
    var tJ = tS + wend('s1', 'sits', 1.9), tZ = tS + wt('s1', 'zero', 3.3), tW = tS + wt('s1', 'crosses', 2.6) - 0.5 /* the bending draws on the second clause, after the jump */, tG = tS + wend('s1', 'greatest', 4.7);
    var rV = B.xA + 8 * sm(t, tS + 0.05, tJ + 0.4), rM = B.xA + 8 * sm(t, tW, tG + 0.6), show = sm(t, tS - 0.3, tS + 0.1);
    var fade = 1 - sm(t, T - 1.6, T - 0.8);
    diagrams(o, 4, rV, rM, show, [sm(t, tS + 0.6, tS + 1.0) * fade, sm(t, tJ + 0.1, tJ + 0.5) * fade, sm(t, tG - 0.1, tG + 0.4) * fade]);
    o.dot.fade(sm(t, tZ - 0.1, tZ + 0.4));
  }

  /* =====================================================================================================
     STEP 2: practice. Move the pallet; Test with it at mid span.
     ===================================================================================================== */
  var P2 = { a: 1.5, run: -1, res: null, since: 9 }, RUN2 = 2.6;
  function build2(g) {
    var o = setUp(g, 'f2');
    o.tgt = L.view.target(1.26, 1.28, 0.86); g.add(o.tgt);
    /* on a failed test: the bending with the load at mid span, dashed, so the learner sees it could still grow */
    var gp = []; for (var i = 0; i <= 40; i++) { var s = 8 * i / 40; gp.push([B.xA + s, DG.yM - X.M(4, s) * DG.sM, DG.z + 0.002]); }
    var gs = []; for (var j = 0; j + 1 < gp.length; j++) gs.push(gp[j], gp[j + 1]);
    o.ghost = P.dashed(gs, { dash: 0.06, gap: 0.04, op: 0.7 }); g.add(o.ghost);
    return o;
  }
  function refresh2(o) {
    if (!St.cam) S.path([{ t: 0, p: [0.4, 3.45, 10.9], q: [-0.1, 2.7, 0] }], 0);
    forces(o, P2.a); o.skin.show(NOSKIN ? 0 : 1);
    var moving = P2.since < 1.6, r = P2.res, a = P2.run < 0 ? 0 : P2.run, done = r && P2.run >= 0;
    var lab = moving || done ? 1 : 0;
    arrows(o, P2.a, 0, 0, 0); o.dot.fade(0.8); /* the shear diagram's ends are the reactions; the dotted line ties the jump to the peak */
    diagrams(o, P2.a, null, null, 1, [moving ? 1 : 0, moving ? 1 : 0, lab]);
    o.tgt.position.set(B.xA + P2.a, B.y1 + 0.64, 0); o.tgt.visible = P2.run < 0;
    o.ghost.fade(r && !r.ok ? sm(a, 0.3, 0.9) : 0);
    /* on a pass the peak breathes once */
    var pk = r && r.ok ? Math.sin(Math.PI * cl(a / 1.4)) : 0; o.dM.group.scale.set(1, 1, 1); o.dM.show(1 - 0.0 * pk); o.vM.el.style.fontSize = (16.5 * (1 + 0.25 * pk)).toFixed(1) + 'px';
    L.moved();
  }
  function controls2(el) {
    el.innerHTML = '<label class="sc-row"><span>Load position</span><input id="f2a" type="range" min="0.5" max="7.5" step="0.5" value="' + P2.a + '" aria-label="Load position"><output id="f2o">' + P2.a.toFixed(1) + ' m</output></label>';
    el.querySelector('#f2a').addEventListener('input', function () { P2.a = +this.value; P2.run = -1; P2.res = null; P2.since = 0; el.querySelector('#f2o').textContent = P2.a.toFixed(1) + ' m'; ctx.result(null); ctx.busy(false); if (G[1]) refresh2(G[1].o); });
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = X.check(P2.a); P2.run = 0; ctx.busy(true); ctx.result(null); if (G[1]) refresh2(G[1].o); }
  function tick2(dt, o) {
    var busy = false; if (P2.since < 1.6) { P2.since += dt; busy = true; if (P2.since >= 1.6) busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); var r = P2.res;
        if (r.ok) { ctx.result(true, 'Mid span. The bending is greatest: ' + fmt(r.M) + ' kNm.'); ctx.done(1); }
        else ctx.result(false, fmt(r.M) + ' kNm here. The bending can still grow.'); }
    }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.a = 1.5; P2.run = -1; P2.res = null; P2.since = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); }

  var FX = '<p class="fx"><i>R</i><sub>A</sub> = <i>P</i> (<i>L</i> − <i>a</i>) / <i>L</i></p><p class="fx"><i>M</i> = <i>P a</i> (<i>L</i> − <i>a</i>) / <i>L</i></p><p class="note">20 × 4 × 4 / 8 = 40 kNm, under the load</p>';
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-row input[type=range]{width:170px;accent-color:#2f9e44}.sc-row output{min-width:52px;text-align:right;font-variant-numeric:tabular-nums}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX } },
    { build: build2, key: 's2', practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) {
      St.t += dt; var o = G[St.k].o;
      if (!St.said && o.tSay != null && St.t >= o.tSay) { St.said = true; ctx.say('s' + (St.k + 1), LINES['s' + (St.k + 1)]); }
      if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved();
    }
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
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Forces;
        var st = document.createElement('style'); st.id = 'fcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 7.5 }); S.tick = tick; P = L.props.dress(window.V4Parts(L, S)); S.scene.add(P.hall(-3.4));
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); var o = G[St.k] && G[St.k].o; ctx.caption(o && o.tSay != null && St.t >= o.tSay ? LINES['s' + (St.k + 1)] : St.T ? '' : LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: { a: P2.a, run: P2.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (a) { St.cam = false; P2.a = a; P2.run = -1; P2.res = null; P2.since = 0; controls2(ctx.controls()); if (G[1]) refresh2(G[1].o); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false; St.said = false;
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
        if (st.practice) { St.said = true; ctx.say(st.key, LINES[st.key]); }
      });
    },
    leave: function () { enterId++; if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('fcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
  void W;
})();

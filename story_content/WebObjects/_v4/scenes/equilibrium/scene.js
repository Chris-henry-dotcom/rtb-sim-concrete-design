/* BDCBD501 v4, Unit 3, scene "Equilibrium" (manual Topic 3.3, T L2807-L2870; storyboard fix/v4/STORYBOARD.md, scene 8).
   Numbers: rules.js on calc.js (fix/v4/equilibrium.test.mjs). 2 steps (texts in ../../course.js):
   1 watch (image88): the 8 m floor beam on two brick piers with one pallet of cement at 3 m from A (Task 30's numbers on a
     building beam, never a bridge). The pallet pushes down 20 kN, the supports push up 12.5 and 7.5. A clean saw cut appears
     5 m from A; the right piece is drawn a little aside: on the two cut faces the forces inside show, a pair of opposite
     shear arrows (7.5 kN) and the squeeze at the top and the pull at the bottom facing each other. The pieces close.
   2 practice (image84): a 6 m beam held on two hydraulic jacks, a stack of bricks of 120 kN at 2.5 m from A. The learner sets
     each jack's push (0 to 120 kN, step 5); the beam answers at once, small and slow: too little push in total and it sinks,
     too much and it rises, the wrong share and it tips. Two quiet readouts show while they change: up minus down, and the
     turning about A. Pass: 70 and 50 (TR L1366-L1384).
   Every step is a pure function of its own time or its state (QA: window.__v4scene). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'equilibrium', V4 = window.V4;
  var L, R, W, S, ctx, Bd, E, cues = {}, K = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    e1: 'Every push gets an equal push back. Cut the beam anywhere: forces inside hold each piece still.',
    e2: 'Set the push at each end. The beam stays still only when forces and turning both balance.'
  };
  var Y0 = 1.0, BD = 0.5, BW = 0.3; /* beam soffit, depth, width */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase().replace(/[^a-z0-9.]/g, '') === tok) return c.times[i][0] + 0.1; return dflt; }
  function f1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''); }
  var V = function (x, y, z) { return new R.Vector3(x, y, z); };
  var UP = null, DOWN = null;
  function arrow(r) { return L.force.arrow({ r: r }); } /* the course's calm arrow (lib/force.js) */

  /* a brick pier under a beam end: x centre, top y */
  function pier(g, x, top, seed) {
    var Wa = Bd.wall({ x0: x - 0.34, x1: x + 0.34, z: 0, t: 0.45, y0: 0, h: top - 0.03 }); Wa.build(1); g.add(Wa.mesh);
    var pl = L.mesh(new R.BoxGeometry(0.42, 0.025, 0.36), L.mat.dark()); pl.position.set(x, top - 0.0125, 0); g.add(pl); void seed;
    return { wall: Wa, plate: pl };
  }
  /* the bending field of a simply supported beam under one point load: moment line, top squeezed, bottom pulled */
  function bendField(a, Ln, x0) { var mx = a * (Ln - a) / Ln; return function (x, y) { var u = x - x0, m = u < a ? u * (Ln - a) / Ln : a * (Ln - u) / Ln; m = Math.max(0, m) / mx; return -Math.sqrt(m) * Math.max(-1, Math.min(1, (y - (Y0 + BD / 2)) / 0.14)); }; }

  /* =====================================================================================================
     Set A (step 1): the 8 m beam, A at x -4, B at x 4, the pallet at 3 m from A, the cut at 5 m from A
     ===================================================================================================== */
  var XA = -4, XC = 1, XP = -1, k1 = 0.06; /* arrow metres per kN */
  function buildA(g) {
    var o = { g: g }, kk = L.quality.detail === 0 ? 2 : 1;
    o.mat = Bd.strong(L.mat.concrete({ key: 'eq-a', seed: 1.7 }), 1.3); o.cmat = Bd.strong(L.mat.cutface({ key: 'eq-ac', seed: 2.4 }), 1.9, 0.7); o.cmat.emissive = new R.Color(0x2b2b2b); /* the faces stand across the sun: lift them a little so the tone reads */ /* the two sawn faces are the subject of the step and stand in shade: a stronger tone on them only */
    var fn = bendField(3, 8, XA), Y1 = Y0 + BD;
    o.whole = L.mesh(L.geo.block(-4.15, 4.15, Y0, Y1, -BW / 2, BW / 2, { seed: 5, cell: 0.08 * kk }), o.mat); g.add(o.whole); L.force.field(o.whole, fn);
    o.left = L.mesh(L.geo.block(-4.15, XC, Y0, Y1, -BW / 2, BW / 2, { seed: 5, cell: 0.08 * kk }), o.mat); g.add(o.left); L.force.field(o.left, fn);
    o.right = new R.Group(); g.add(o.right);
    var rp = L.mesh(L.geo.block(XC, 4.15, Y0, Y1, -BW / 2, BW / 2, { seed: 6, cell: 0.08 * kk }), o.mat); o.right.add(rp); L.force.field(rp, fn);
    /* the two cut faces: calm sawn concrete, the squeeze at the top and the pull at the bottom */
    function face(x, dir) { var gq = new R.PlaneGeometry(BW, BD, 2, 8); gq.rotateY(dir * Math.PI / 2); gq.translate(x + dir * 0.0008, Y0 + BD / 2, 0); L.geo.keepRest(gq); var m = L.mesh(gq, o.cmat); L.force.field(m, function (xx, y) { return -Math.max(-1, Math.min(1, (y - (Y0 + BD / 2)) / 0.14)); }); return m; }
    o.faceL = face(XC, 1); g.add(o.faceL); o.faceR = face(XC, -1); o.right.add(o.faceR);
    o.pA = pier(g, -3.95, Y0, 1); var pb = new R.Group(); o.right.add(pb); o.pB = pier(pb, 3.95, Y0, 2);
    o.ground = Bd.ground({ x0: -30, x1: 30, z0: -20, z1: 22, y: 0 }); g.add(o.ground);
    o.bags = Bd.bags({ n: 12 }); o.bags.position.set(XP, Y1, 0); o.bags.rotation.y = Math.PI / 2; g.add(o.bags);
    /* the saw line on the front face before the cut opens */
    var sg = new R.BufferGeometry().setFromPoints([V(XC, Y0, BW / 2 + 0.002), V(XC, Y1, BW / 2 + 0.002)]);
    o.saw = new R.Line(sg, new R.LineBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0 })); o.saw.visible = false; g.add(o.saw);
    o.ar = { P: arrow(0.012), A: arrow(0.012), B: arrow(0.012), vL: arrow(0.0045), vR: arrow(0.0045), tL: arrow(0.0035), tR: arrow(0.0035), bL: arrow(0.0035), bR: arrow(0.0035) }; /* the outside forces are seen from 10 m, the inside ones from 2 m */
    Object.keys(o.ar).forEach(function (k) { g.add(o.ar[k]); });
    o.lab = { P: S.label('', 'dim eqv'), A: S.label('', 'dim eqv'), B: S.label('', 'dim eqv'), vL: S.label('', 'dim eqv'), vR: S.label('', 'dim eqv') };
    return o;
  }
  function T1() {
    var c = {}; c.F = Math.max(0.8, wt('e1', 'push', 1.0) - 0.3); c.C = Math.max(c.F + 2.6, wt('e1', 'cut', 3.6) - 0.2); c.I = Math.max(c.C + 1.8, wt('e1', 'inside', 5.6) - 0.3);
    c.Z = c.I + 3.4; c.T = Math.max(dur('e1') + 1.5, c.Z + 3.0); return c;
  }
  function apply1(t, o) {
    var c = o.c, T = c.T, r = E.reactions(8, 20, 3), ins = E.inside(8, 20, 3, E.cut);
    var near = sm(t, c.C - 0.4, c.C + 1.6) * (1 - sm(t, c.Z, c.Z + 2.2));
    var P0 = [0.3, 2.3, 10.6], Q0 = [0.1, 1.5, 0], P1 = [XC - 0.35, 1.75, 2.25], Q1 = [XC + 0.65, 1.2, 0]; /* from the left, so the right piece's cut face is seen, not edge on */
    S.look(P0.map(function (v, i) { return v + (P1[i] - v) * near; }), Q0.map(function (v, i) { return v + (Q1[i] - v) * near; }));
    /* outside forces: the pallet pushes down, the supports push back */
    var fo = sm(t, c.F, c.F + 1.2) * (1 - sm(t, c.Z + 0.8, c.Z + 2.0)), Y1 = Y0 + BD, top = Y1 + 1.12;
    o.ar.P.fade(fo).set(V(XP, top + 20 * k1, 0.0), DOWN, 20 * k1); o.lab.P.text('20 kN'); o.lab.P.at(XP + 0.25, top + 10 * k1, 0); o.lab.P.show(fo);
    o.ar.A.fade(fo).set(V(-3.95, Y0 - 0.06 - r.RA * k1, 0.36), UP, r.RA * k1); o.lab.A.text(f1(r.RA) + ' kN'); o.lab.A.at(-3.95 + 0.62, Y0 - 0.06 - r.RA * k1 / 2, 0.36); o.lab.A.show(fo);
    /* the cut: a saw line, the right piece drawn aside, the forces inside on the two faces, the pieces close */
    var saw = sm(t, c.C, c.C + 0.6) * (1 - sm(t, c.Z + 1.2, c.Z + 2.2)), open = sm(t, c.C + 0.6, c.C + 1.6) * (1 - sm(t, c.Z, c.Z + 1.2)), gap = 0.9 * open, split = t > c.C + 0.6 && t < c.Z + 1.2;
    o.saw.visible = saw > 0.01 && !split; o.saw.material.opacity = 0.8 * saw;
    o.whole.visible = !split; o.left.visible = o.right.visible = o.faceL.visible = split; if (!split) o.right.visible = false;
    o.right.position.x = gap; o.pB.wall.mesh.visible = true;
    /* pier B stays in the right piece's group while it is split; otherwise the whole beam sits on its own copy */
    if (!split) { o.right.visible = true; o.right.children.forEach(function (ch) { ch.visible = ch === o.right.children[o.right.children.length - 1]; }); }
    else o.right.children.forEach(function (ch) { ch.visible = true; });
    o.ar.B.fade(fo).set(V(3.95 + gap, Y0 - 0.06 - r.RB * k1, 0.36), UP, r.RB * k1); o.lab.B.text(f1(r.RB) + ' kN'); o.lab.B.at(3.95 + gap - 0.6, Y0 - 0.06 - r.RB * k1 / 2, 0.36); o.lab.B.show(fo);
    var fi = sm(t, c.I, c.I + 1.0) * (1 - sm(t, c.Z - 0.3, c.Z + 0.6)), vl = ins.V * k1 * 1.4;
    o.ar.vL.fade(fi).set(V(XC - 0.07, Y0 + BD / 2 - vl / 2, BW / 2 + 0.06), UP, vl); o.ar.vR.fade(fi).set(V(XC + gap + 0.07, Y0 + BD / 2 + vl / 2, BW / 2 + 0.06), DOWN, vl);
    /* the bending inside: at the top the pieces push on each other (squeeze), at the bottom they pull (pull) */
    var hx = V(1, 0, 0), hxn = V(-1, 0, 0), zf = BW / 2 + 0.02, yt = Y0 + BD - 0.07, yb = Y0 + 0.07, la = 0.26 * Math.min(1, gap / 0.6 + 0.01);
    o.ar.tL.fade(fi).set(V(XC + 0.02 + la, yt, zf), hxn, la); o.ar.tR.fade(fi).set(V(XC + gap - 0.02 - la, yt, zf), hx, la);
    o.ar.bL.fade(fi).set(V(XC + 0.02, yb, zf), hx, la); o.ar.bR.fade(fi).set(V(XC + gap - 0.02, yb, zf), hxn, la);
    o.lab.vL.text(f1(ins.V) + ' kN'); o.lab.vL.at(XC - 0.12, Y0 - 0.1, BW / 2 + 0.06); o.lab.vL.show(fi);
    o.lab.vR.text(f1(ins.V) + ' kN'); o.lab.vR.at(XC + gap + 0.12, Y0 - 0.1, BW / 2 + 0.06); o.lab.vR.show(fi);
    L.force.show([o.mat], 0.25 + 0.55 * fo); L.force.show([o.cmat], 0.2 + 0.8 * fi);
  }

  /* =====================================================================================================
     Set B (step 2): the 6 m beam on two hydraulic jacks, the brick stack of 120 kN at 2.5 m from A
     ===================================================================================================== */
  var XB0 = -3, XL = -0.5, k2 = 0.0085, JTOP = 0.88; /* A at x -3, load at x -0.5; the jacks' saddles at the soffit, rest 1.0 */
  function jack(g, x) {
    var o = { g: new R.Group() }, paint = L.mat.paint(0x3a454e, { key: 'jack' }), bright = L.mat.bright({ rough: 0.25 }), dark = L.mat.dark();
    var blk = L.mesh(L.geo.block(x - 0.3, x + 0.3, 0, 0.3, -0.3, 0.3, { seed: 9 + x, cell: 0.1 }), L.mat.concrete({ key: 'eq-blk', seed: 3.3 })); g.add(blk);
    var base = L.mesh(new R.BoxGeometry(0.26, 0.035, 0.22), dark); base.position.set(0, 0.0175, 0); o.g.add(base);
    var body = L.mesh(new R.CylinderGeometry(0.085, 0.09, 0.36, 24), paint); body.position.set(0, 0.035 + 0.18, 0); o.g.add(body);
    var cap = L.mesh(new R.CylinderGeometry(0.07, 0.085, 0.03, 24), paint); cap.position.set(0, 0.41, 0); o.g.add(cap);
    var pump = L.mesh(new R.BoxGeometry(0.06, 0.08, 0.06), paint); pump.position.set(0.11, 0.08, 0); o.g.add(pump);
    var lever = L.mesh(new R.CylinderGeometry(0.009, 0.009, 0.42, 8), dark); lever.rotation.z = 1.25; lever.position.set(0.3, 0.13, 0.0); o.g.add(lever);
    o.ram = L.mesh(new R.CylinderGeometry(0.045, 0.045, 1, 20).translate(0, 0.5, 0), bright); o.ram.position.y = 0.42; o.g.add(o.ram);
    o.sad = L.mesh(new R.CylinderGeometry(0.075, 0.06, 0.035, 20), dark); o.g.add(o.sad);
    o.g.position.set(x, 0.3, 0); g.add(o.g);
    o.set = function (top) { var h = Math.max(0.02, top - 0.3 - 0.42 - 0.035); o.ram.scale.y = h; o.sad.position.y = 0.42 + h + 0.0175; };
    /* the real bottle jack (lib/props.js, photo textured model), 0.49 m closed, in place of the drawn one when it loaded */
    var J = L.props && L.props.jack({ scale: 2.1 });
    if (J) { o.g.children.forEach(function (c) { c.visible = false; }); o.g.add(J.group); o.set = function (top) { J.set(Math.max(0, top - 0.3 - 0.234 * 2.1)); }; }
    return o;
  }
  function buildB(g) {
    var o = { g: g }, kk = L.quality.detail === 0 ? 2 : 1;
    o.mat = Bd.strong(L.mat.concrete({ key: 'eq-b', seed: 2.9 }), 1.3);
    o.beam = new R.Group(); g.add(o.beam);
    var bm = L.mesh(L.geo.block(-3.15, 3.15, Y0, Y0 + BD, -BW / 2, BW / 2, { seed: 8, cell: 0.08 * kk }), o.mat); o.beam.add(bm); L.force.field(bm, bendField(2.5, 6, XB0));
    /* the brick stack on two timber bearers across the beam */
    var wood = L.mat.wood({ key: 'eq-bearer', tint: 0x9a8a6c });
    [-0.45, 0.45].forEach(function (z) { var b = L.mesh(new R.BoxGeometry(1.5, 0.09, 0.1), wood); b.position.set(XL, Y0 + BD + 0.045, z * 1.2); o.beam.add(b); });
    var tb = L.mesh(new R.BoxGeometry(1.5, 0.03, 1.46), wood); tb.position.set(XL, Y0 + BD + 0.105, 0); o.beam.add(tb);
    o.bricks = Bd.bricks({ nx: 6, nz: 12, ny: 20, seed: 13 }); o.bricks.position.set(XL, Y0 + BD + 0.12, 0); o.beam.add(o.bricks);
    o.jA = jack(g, XB0); o.jB = jack(g, -XB0);
    o.ground = Bd.ground({ x0: -30, x1: 30, z0: -20, z1: 22, y: 0 }); g.add(o.ground);
    /* the level the beam must keep (a dotted line along its soffit) */
    var lg = new R.BufferGeometry().setFromPoints([V(-3.4, Y0, BW / 2 + 0.03), V(3.4, Y0, BW / 2 + 0.03)]);
    o.rest = new R.Line(lg, new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.05, gapSize: 0.035, transparent: true, opacity: 0 })); o.rest.computeLineDistances(); o.rest.visible = false; g.add(o.rest);
    o.ar = { P: arrow(0.01), A: arrow(0.01), B: arrow(0.01) }; Object.keys(o.ar).forEach(function (k) { g.add(o.ar[k]); });
    o.lab = { P: S.label('', 'dim eqv'), A: S.label('', 'dim eqv'), B: S.label('', 'dim eqv') };
    o.target = new R.Group(); [XB0, -XB0].forEach(function (x) { var t = L.view.target(0.3, 0.75, 0.3); t.position.set(x, 0.3 + 0.37, 0); o.target.add(t); }); o.target.visible = false; g.add(o.target);
    return o;
  }
  var P = { A: 50, B: 50, dy: 0, th: 0, vy: 0, vt: 0, since: 9, run: -1, res: null };
  var RUN = 3.6;
  /* where the beam is going: up or down by the force left over, turned about the load by the turning left over */
  function goal(amp) { var s = E.sums(P.A, P.B); return { dy: amp * 0.09 * Math.max(-1, Math.min(1, s.Fy / 60)), th: amp * 0.035 * Math.max(-1, Math.min(1, s.MA / 300)) }; }
  function apply2(o) {
    if (!St.cam) S.look([0.7, 2.95, 9.4], [-0.35, 1.75, 0]); /* far enough that the 120 kN arrow and both jacks are in frame */
    o.beam.position.y = P.dy; o.beam.rotation.z = P.th; o.beam.position.x = 0;
    /* rotate about the load point: shift so x = XL stays put */
    o.beam.position.x = XL - (XL * Math.cos(P.th)); o.beam.position.y = P.dy - XL * Math.sin(P.th);
    function soffit(x) { return Y0 + o.beam.position.y + x * Math.sin(P.th); }
    o.jA.set(soffit(XB0)); o.jB.set(soffit(-XB0));
    var sh = P.since < 1.8 || P.run >= 0 ? 1 : 1 - sm(P.since, 1.8, 2.6);
    var top = Y0 + BD + 1.6 + P.dy;
    o.ar.P.fade(sh).set(V(XL, top + 120 * k2, 0.85), DOWN, 120 * k2); o.lab.P.text('120 kN'); o.lab.P.at(XL + 0.35, top + 60 * k2, 0.85); o.lab.P.show(sh);
    o.ar.A.fade(sh * cl(P.A / 5)).set(V(XB0, 0.3, 0.42), UP, Math.max(0.04, P.A * k2)); o.lab.A.text(P.A + ' kN'); o.lab.A.at(XB0 + 0.45, 0.3 + P.A * k2 / 2, 0.42); o.lab.A.show(sh * cl(P.A / 5));
    o.ar.B.fade(sh * cl(P.B / 5)).set(V(-XB0, 0.3, 0.42), UP, Math.max(0.04, P.B * k2)); o.lab.B.text(P.B + ' kN'); o.lab.B.at(-XB0 - 0.45, 0.3 + P.B * k2 / 2, 0.42); o.lab.B.show(sh * cl(P.B / 5));
    var off = Math.abs(P.dy) + Math.abs(P.th) * 3; o.rest.visible = off > 0.004 || P.run >= 0; o.rest.material.opacity = 0.75 * Math.min(1, off / 0.01 + (P.run >= 0 ? 1 : 0));
    L.force.show([o.mat], 0.15 + 0.5 * Math.min(1, (P.A + P.B) / 120));
    o.target.visible = P.run < 0 && !P.res;
    S.note(off > 0.004 ? 'Shown larger' : '');
    var el = document.getElementById('eqsums'); if (el) { var s = E.sums(P.A, P.B), show = P.since < 1.8 || P.run >= 0;
      [['f', s.Fy, 60, ' kN'], ['m', s.MA, 300, ' kNm']].forEach(function (q) { var row = el.querySelector('[data-s="' + q[0] + '"]'), v = Math.max(-1, Math.min(1, q[1] / q[2])), i = row.querySelector('i');
        i.style.left = (50 + Math.min(0, v) * 50).toFixed(1) + '%'; i.style.width = (Math.abs(v) * 50).toFixed(1) + '%'; row.querySelector('b').textContent = show ? (q[1] > 0 ? '+' : '') + Math.round(q[1]) + q[3] : ''; }); }
  }
  function controls2(el) {
    el.innerHTML = '<div class="sc-row"><span>Reaction at A</span><span class="sc-step"><button data-a="-5" aria-label="Less push at A">−</button><output id="eqa">' + P.A + '</output><button data-a="5" aria-label="More push at A">+</button></span></div>' +
      '<div class="sc-row"><span>Reaction at B</span><span class="sc-step"><button data-b="-5" aria-label="Less push at B">−</button><output id="eqb">' + P.B + '</output><button data-b="5" aria-label="More push at B">+</button></span></div>' +
      '<div id="eqsums"><div class="eq-row" data-s="f"><span>Up − down</span><span class="eq-bar"><i></i><em></em><b></b></span></div><div class="eq-row" data-s="m"><span>Turning about A</span><span class="eq-bar"><i></i><em></em><b></b></span></div><small>kN</small></div>';
    el.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () { set('A', Math.max(0, Math.min(120, P.A + +b.dataset.a))); }); });
    el.querySelectorAll('[data-b]').forEach(function (b) { b.addEventListener('click', function () { set('B', Math.max(0, Math.min(120, P.B + +b.dataset.b))); }); });
    if (K) apply2(K.B);
  }
  function set(k, v) {
    P[k] = v; P.since = 0; P.run = -1; P.res = null; ctx.result(null); ctx.busy(false);
    var el = ctx.controls(); if (el) { var a = el.querySelector('#eqa'), b = el.querySelector('#eqb'); if (a) a.textContent = P.A; if (b) b.textContent = P.B; }
    if (K) apply2(K.B);
  }
  function test2() { if (P.run >= 0 && P.run < RUN) return; P.res = E.check(P.A, P.B); P.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt) {
    var o = K.B, busy = false, g = goal(P.run >= 0 && P.res && !P.res.ok ? 2.2 : 1), kx = Math.min(1, dt * 2.2);
    /* follow the goal slowly and without a bounce (critically damped) */
    var ddy = g.dy - P.dy, dth = g.th - P.th;
    if (Math.abs(ddy) > 1e-5 || Math.abs(dth) > 1e-6) { P.dy += ddy * kx; P.th += dth * kx; busy = true; }
    if (P.since < 2.6) { P.since += dt; busy = true; }
    if (P.run >= 0 && P.run < RUN) {
      P.run = Math.min(RUN, P.run + dt); busy = true;
      if (P.run >= RUN) { ctx.busy(false); var r = P.res, up = P.A + P.B;
        if (r.ok) { ctx.result(true, 'Right. 70 + 50 = 120, and 50 × 6 = 120 × 2.5.'); ctx.done(1); }
        else if (r.why === 'sink') ctx.result(false, 'Up ' + up + ', down 120. The beam sinks.');
        else if (r.why === 'rise') ctx.result(false, 'Up ' + up + ', down 120. The beam lifts.');
        else ctx.result(false, 'Up equals down, but the turning about A is not zero. It tips.'); }
    }
    if (busy) apply2(o); return busy;
  }
  function reset2() { P.A = 50; P.B = 50; P.run = -1; P.res = null; P.since = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  var FX = '<p class="fx">ΣFy = RA + RB − 120 = 0</p><p class="fx">ΣMA = RB × 6 − 120 × 2.5 = 0</p>';
  var FX1 = '<p class="fx">ΣFy = 12.5 + 7.5 − 20 = 0</p><p class="fx">ΣMA = 7.5 × 8 − 20 × 3 = 0</p>';
  var CSS = '.l4l.dim.eqv{font-size:13px}#dB .fx{font:italic 600 16px Georgia,serif;margin:8px 0 0}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-step{display:flex;align-items:center;gap:6px}.sc-step button{width:30px;height:28px;border:1px solid rgba(255,255,255,.5);border-radius:4px;font-size:18px;line-height:1;color:#fff}.sc-step button:hover{background:rgba(255,255,255,.12)}.sc-step output{min-width:34px;text-align:center;font-variant-numeric:tabular-nums}' +
    '#eqsums{border-top:1px solid rgba(255,255,255,.14);padding:8px 0 2px;font-size:12.5px}#eqsums small{display:block;text-align:right;opacity:.6;font-size:11px;margin-top:2px}' +
    '.eq-row{display:flex;align-items:center;gap:8px;margin:14px 0 5px}.eq-row>span:first-child{width:92px;opacity:.85}' +
    '.eq-bar{position:relative;flex:1;height:10px;border-radius:2px;background:rgba(255,255,255,.08)}.eq-bar i{position:absolute;top:0;bottom:0;background:#b4b0a8;border-radius:2px}' +
    '.eq-bar em{position:absolute;left:50%;top:-3px;bottom:-3px;border-left:1.5px solid rgba(255,255,255,.8)}' +
    '.eq-bar b{position:absolute;right:0;bottom:12px;font-weight:600;font-size:12px;font-variant-numeric:tabular-nums}';
  var STEPS = [
    { apply: function (t) { apply1(t, K.A); }, set: 'A', tools: { fx: FX1 } },
    { practice: true, set: 'B', tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX } }
  ];
  function labelsOff(o) { Object.keys(o.lab).forEach(function (k) { o.lab[k].show(0); }); Object.keys(o.ar).forEach(function (k) { o.ar[k].fade(0); }); }
  function applyNow() { if (!K) return; if (St.k === 0) apply1(St.t, K.A); else if (St.k === 1) apply2(K.B); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !K) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt)) S.moved();
  }
  function useSet(k) { var a = k === 0; K.A.g.visible = a; K.B.g.visible = !a; labelsOff(a ? K.B : K.A); }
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
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet', 'bottle_jack']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; Bd = L.props.dress(Object.create(L.bldg)); E = window.V4Equilibrium; UP = V(0, 1, 0); DOWN = V(0, -1, 0);
        var st = document.createElement('style'); st.id = 'eqcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 7 }); S.tick = tick;
        Bd.site(S.scene, { x0: -20, x1: 20, z0: -14, z1: 12 });
        var gA = new R.Group(), gB = new R.Group(); S.scene.add(gA, gB);
        K = { A: buildA(gA), B: buildB(gB) }; K.A.c = T1();
        window.__v4hookE = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['e' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p: { A: P.A, B: P.B, run: P.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, S: S, K: K, lines: LINES, cues: cues,
          /* QA: set both jacks at once, the beam arrived where they send it */
          set: function (a, b) { P.A = a; P.B = b; var g = goal(1); P.dy = g.dy; P.th = g.th; P.run = -1; P.res = null; P.since = 0; St.cam = false; controls2(ctx.controls()); apply2(K.B); S.draw(); }
        };
        return S.ready.then(function () { gA.visible = gB.visible = true; warm(S.scene); useSet(0); window.__v4scene = window.__v4hookE; });
      });
    },
    enter: function (k) {
      var st = STEPS[k];
      S.hold(true); S.note(''); S.home(); S.wide(k === 0); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      useSet(k);
      if (k === 0) { K.A.c = T1(); St.T = K.A.c.T; }
      if (k === 1) { P.A = 50; P.B = 50; var g = goal(1); P.dy = g.dy; P.th = g.th; P.run = -1; P.res = null; P.since = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('e' + (k + 1), LINES['e' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) { S.note(''); if (K) { labelsOff(K.A); labelsOff(K.B); } } },
    unmount: function () {
      var s = document.getElementById('eqcss'); if (s) s.remove();
      enterId++; St.k = -1; St.playing = false; delete window.__v4scene; delete window.__v4hookE;
      if (S) { S.dispose(); S = null; } K = null;
    }
  });
})();

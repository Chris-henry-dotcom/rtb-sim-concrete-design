/* BDCBD501 S5 soil and footing lab v2: failure events, cracks, replay (V2-02). Seam file (fix/BRIEF-v2-cdlab.md
   section 3). Loaded after design.js, v2scene.js and v2look.js; uses only window.__S5.
   S5.X.fail(res, m, ctx) plays one short event per cause (fix/research/v2-failure-modes.md section 4), then keeps
   marked only the part that broke, until the next change:
   bearing  (lab mode bear)  v3: the soil itself deforms (v2soil.js). q up to 1.2 qa: settlement, a dish shaped sag of
                             the soil layers under and round the pad. More: general shear, the wedge under the pad goes
                             down with it, the soil beside it shears out along a curved slip surface and comes up, the
                             ground beside the pit bulges and cracks, the pad sinks and tilts (drawn exaggerated)
   punch    SUDDEN  a square ring of cracks opens on the pad top round the column; See inside shows the cone of
                    concrete; the column and the cone drop through the pad (drawn exaggerated)
   shear    SUDDEN  one straight diagonal crack across the full width, from the bottom at about d out from the column
                    face up to the column face; the outer part drops a little (drawn exaggerated)
   bend     PROGRESSIVE  cracks rise from the bottom face under the column at the bar spacing on the solid pad's cut
                    side face; then the cut away: the cracks hide, the bottom bars keep their ribbed steel look and
                    bend at the column faces (drawn exaggerated) with a faint warm halo; back to the solid pad
   Concrete cracks come from the world library (V3W.crack: tapering, branching, chipped edge), only on a visible
   concrete face: hidden while the pad is glassy. Soil cracks keep a light rim; the slip line is dark soil brown. The Why card
   gives one plain sentence naming the part and the cause, with Replay. S5.v2.fail.last() and .replay() serve the QA. */
(function () {
  'use strict';
  var S5 = window.__S5; if (!S5) { console.error('v2fail.js: design.js missing'); return; }
  var U = S5.U, R = S5.R, st = S5.st, ui = S5.ui, FB = S5.FB, SIM = S5.S, G = S5.G;
  S5.v2 = S5.v2 || {};
  var CRACK = 0x3a3835, RIM = 0xf3ead8, SLIP = 0x4a3324; // S5FIX MED-3: dark grey cracks as S4 (review H2, not black); SLIP: dark soil brown slip line, no rim
  var WSCALE = 1.4; // S4 crack widths: hairline to a few mm
  var CAUSE = { bear: 'bearing', punch: 'punch', shear: 'shear', bend: 'bend' };
  var SETTLE_MAX = 1.2; // q / qa up to this: the soil settles (sags); above it the soil shears out (drawn exaggerated)
  var TXT = {
    bearing: { title: 'Bearing failure', part: 'soil under the footing', label: 'The soil gives way under the footing (drawn exaggerated)',
      sentence: 'The footing was too small, so the pressure passed what the soil can carry and it sank.', say: 's5v02' },
    settle: { title: 'Too much settlement', part: 'soil under the footing', label: 'The footing sinks into the soil (drawn exaggerated)',
      sentence: 'The footing was too small, so the pressure passed what the soil can carry and it sank.', say: 's5v02' },
    punch: { title: 'Punching shear', part: 'footing round the column', label: 'The column punches through the footing (drawn exaggerated)',
      sentence: 'The footing was too thin, so the column punched a cone of concrete through it.', say: 's5v03' },
    shear: { title: 'Shear failure', part: 'footing across its width', label: 'One shear crack across the footing (drawn exaggerated)',
      sentence: 'The footing was too thin to carry the shear across its width, so it cracked straight through.', say: 's5v04' },
    bend: { title: 'Bending failure', part: 'bottom bars of the footing', label: 'Bending cracks under the column (drawn exaggerated)',
      sentence: 'The soil pushed the footing up on both sides, so it bent and cracked under the column.', say: 's5v05' },
    bendK: { title: 'Bending failure', part: 'concrete at the top of the footing', label: 'The top of the footing crushes (drawn exaggerated)',
      sentence: 'The footing was too thin for the bending, so the concrete at the top crushed under the column.', say: 's5d07' }
  };
  // R2: the Why card holds the cause chain (what happened, step by step) and the rule with this design's numbers; it
  // repeats no sentence of the narration (the caption is the spoken line)
  function chain(key, res) {
    var r = res.r, f = S5.fm;
    switch (key) {
      case 'bearing': return { eq: 'q = N / B² = ' + f(r.N_kN, 0) + ' / ' + f(st.B, 2) + '² = ' + f(r.qreal_kPa, 0) + ' kN/m², more than the safe ' + res.qa + ' kN/m²',
        steps: ['The footing area is too small for the load from the column.', 'The pressure under the pad is more than the soil can safely carry.', 'The soil under the pad shears along a curved surface.', 'A wedge of soil pushes sideways and up, the footing sinks and tilts, and the ground beside it heaves and cracks.'] };
      case 'settle': return { eq: 'q = N / B² = ' + f(r.N_kN, 0) + ' / ' + f(st.B, 2) + '² = ' + f(r.qreal_kPa, 0) + ' kN/m², more than the safe ' + res.qa + ' kN/m²',
        steps: ['The footing area is too small for the load from the column.', 'The pressure under the pad is more than the soil can safely carry.', 'The soil under the pad squeezes together.', 'The footing sinks too far and the soil layers sag under it.'] };
      case 'punch': return { eq: res.ok.v0 ? 'v at 1.5d = ' + f(r.v1_MPa, 2) + ' N/mm², more than vc ' + f(res.vc, 2) + ' N/mm²' : 'v at the column face = ' + f(r.v0_MPa, 2) + ' N/mm², more than the limit ' + f(r.v0Limit_MPa, 2) + ' N/mm²',
        steps: ['The footing is too thin for the load from the column.', 'The shear stress round the column is too high for this thickness.', 'Inclined cracks run down and out from the column face inside the pad.', 'A cone of concrete breaks loose and the column punches it down through the pad.'] };
      case 'shear': return { eq: 'v at d from the column face = ' + f(r.vShear_MPa, 2) + ' N/mm², more than vc ' + f(res.vc, 2) + ' N/mm²',
        steps: ['The pad projects far beyond the column and it is too thin.', 'The soil pressure on the outer strip gives a high shear across the full width at d from the column face.', 'One diagonal crack opens across the full width of the pad.', 'The outer part of the pad breaks off and drops.'] };
      case 'bend': return { eq: 'bottom steel ' + f(res.AsProv, 0) + ' mm² per metre, less than the ' + f(r.As_design_mm2PerM, 0) + ' mm² per metre needed',
        steps: ['The soil pushes up on the parts of the pad beyond the column.', 'The pad bends like an upside down cantilever from the column face.', 'Cracks open on the bottom face under the column.', 'The bottom bars there stretch and yield, and the pad folds upward at its edges.'] };
      case 'bendK': return { eq: 'K = ' + f(res.f.K, 3) + ', more than 0.156',
        steps: ['The soil pushes up on the parts of the pad beyond the column.', 'The pad bends like an upside down cantilever from the column face.', 'The top of the pad under the column carries the compression of that bending.', 'The pad is too thin there, so the concrete at the top crushes.'] };
    }
    return { eq: '', steps: [] };
  }
  var rec = null; // the last event { failed, part, cause, sentence, key }

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- crack ribbons on a plane: face = { o, u, v, n } (origin, two in-plane unit axes, normal); points in (u, v) m
  var MCR = new R.MeshBasicMaterial({ color: CRACK, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
  var MRIM = new R.MeshBasicMaterial({ color: RIM, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false, transparent: true, opacity: 0.9 });
  function walk(r, p0, ang, len, step, wig) { // an irregular polyline (mean direction ang)
    var pts = [p0.slice()], a = ang, n = Math.max(3, Math.round(len / step));
    for (var i = 0; i < n; i++) { a = ang + (r() - 0.5) * wig; var q = pts[pts.length - 1]; pts.push([q[0] + Math.cos(a) * step, q[1] + Math.sin(a) * step]); }
    return pts;
  }
  function through(r, pts, step, wig) { // an irregular polyline through the control points
    var out = [pts[0].slice()];
    for (var k = 1; k < pts.length; k++) {
      var a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / step));
      for (var i = 1; i <= n; i++) {
        var t = i / n, j = i < n ? (r() - 0.5) * wig * step : 0, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
        out.push([a[0] + (b[0] - a[0]) * t - dy * j, a[1] + (b[1] - a[1]) * t + dx * j]);
      }
    }
    return out;
  }
  var MSLIP = new R.MeshBasicMaterial({ color: SLIP, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false });
  // S5FIX MED-3: the S4 crack (6GIjRVXDcNR v2fail.js crack()): a random walk with a preferred direction, widest in
  // the middle, tapering to the tips, with branches. Returns a list of { pts, w[], t0, t1 } in face (u, v) m.
  function walk4(r, u0, v0, ang, len, step, wig) {
    var pts = [[u0, v0]], a = ang, u = u0, v = v0, n = Math.max(3, Math.ceil(len / step));
    for (var i = 0; i < n; i++) {
      a += (r() - 0.5) * wig; a = a * 0.75 + ang * 0.25; // wander, pulled back to the main direction
      var s = step * (0.6 + 0.8 * r()); u += Math.cos(a) * s; v += Math.sin(a) * s; pts.push([u, v]);
    }
    return pts;
  }
  function crack4(r, o) {
    var out = [], pts = o.pts || walk4(r, o.u, o.v, o.ang, o.len, o.step || 0.012, (o.wig || 0.9) * 1.25);
    var n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(o.w * 0.55 * (0.2 + 0.8 * Math.pow(Math.sin(Math.PI * clamp(k * 0.92 + 0.04, 0, 1)), 0.6)) * (0.55 + 0.9 * r()) * WSCALE); }
    out.push({ pts: pts, w: w, t0: o.t0, t1: o.t1 });
    var nb = o.branches == null ? (r() < 0.5 ? 1 : 0) : o.branches;
    for (var b = 0; b < nb && o.depth !== 2; b++) {
      var at = Math.floor(n * (0.25 + 0.5 * r())), p = pts[at], q = pts[Math.min(n - 1, at + 1)];
      var la = Math.atan2(q[1] - p[1], q[0] - p[0]), sd = r() < 0.5 ? -1 : 1, ba = la + sd * (0.35 + 0.55 * r());
      var bt0 = o.t0 + (o.t1 - o.t0) * at / (n - 1), blen = (o.len || 0.2) * (0.2 + 0.3 * r());
      out = out.concat(crack4(r, { u: p[0], v: p[1], ang: ba, len: blen, w: o.w * 0.55, step: o.step, wig: (o.wig || 0.9) * 1.2,
        t0: bt0, t1: bt0 + (o.t1 - o.t0) * 0.55, depth: (o.depth || 0) + 1, branches: o.depth ? 0 : (r() < 0.3 ? 1 : 0) }));
    }
    return out;
  }
  function cracks(G0, face, r, o) { // one S4 crack with its branches as ribbons on a pad face (hidden while the pad is glassy)
    return crack4(r, o).map(function (k) { return ribbonW(G0, face, k.pts, k.w, k.t0, k.t1, false, true); });
  }
  // v3 (OPEN WORK 5): concrete cracks from the world library (V3W.crack: wandering, branching, tapering, dark core with a
  // chipped edge) on a visible pad face; they grow with the event (t0..t1) and hide while the pad is glassy
  var WL = window.V3W || null;
  function vcrack(G0, face, r, o) {
    if (!WL) return cracks(G0, face, r, { u: o.from[0], v: o.from[1], ang: o.angle, len: o.length, w: o.width * 0.7, t0: o.t0, t1: o.t1, branches: o.branches > 0.4 ? 1 : 0 });
    var m = WL.crack({ plane: { o: face.o.clone().addScaledVector(face.n, 0.002), u: face.u, v: face.v, n: face.n }, from: o.from, angle: o.angle, length: o.length,
      width: o.width, branches: o.branches == null ? 0.5 : o.branches, wander: o.wander, seed: Math.floor(r() * 1e6) + 1 });
    m.visible = false; m.userData.grow(0); G0.add(m);
    var c = { lib: m, t0: o.t0, t1: o.t1, pad: true, fr: 0, meshes: [m] };
    allC.push(c); return [c];
  }
  function ribbon(G0, face, pts, wMax, r, t0, t1, rim, mat) {
    var n = pts.length, w = [];
    for (var i = 0; i < n; i++) { var k = i / (n - 1); w.push(wMax * (0.2 + 0.8 * Math.pow(Math.sin(Math.PI * clamp(k * 0.92 + 0.04, 0, 1)), 0.6)) * (0.55 + 0.9 * r())); } // S4 taper
    return ribbonW(G0, face, pts, w, t0, t1, rim, G0 === marks, mat);
  }
  function ribbonW(G0, face, pts, w, t0, t1, rim, onPad, mat) {
    var n = pts.length;
    var c = { face: face, pts: pts, w: w, t0: t0, t1: t1, meshes: [], pad: !!onPad, fr: 0 };
    [rim ? MRIM : null, mat || MCR].forEach(function (mat, li) {
      if (!mat) return;
      var g = new R.BufferGeometry(), idx = [];
      g.setAttribute('position', new R.BufferAttribute(new Float32Array(n * 6), 3));
      for (var i = 0; i < n - 1; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      var m = new R.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6 + li; m.userData.k = li === 0 && rim ? 2.6 : 1; m.visible = false;
      G0.add(m); c.meshes.push(m);
    });
    allC.push(c);
    return c;
  }
  // S5FIX HIGH-3 (S4FIX H2): cracks lie only on a visible concrete face; while the pad is glassy (See inside or the
  // cut away) the cracks on it are hidden, never drawn as free lines in an x-ray view
  var allC = [];
  function glassy() {
    var sc = S5.v2.scene, p = sc && sc.pad; if (!p) return false;
    if (pieces) return !!(pieces[0] && pieces[0].children[0] && pieces[0].children[0].material.transparent);
    return !!(p.material && p.material.transparent);
  }
  function crackVis() {
    var gl = glassy();
    allC.forEach(function (c) { c.meshes.forEach(function (m) { m.visible = c.fr > 0 && !(c.pad && gl); }); });
    U.dirty = true;
  }
  var P = new R.Vector3();
  function grow(list, tau, open) {
    var gl = glassy();
    list.forEach(function (c) {
      if (c.lib) { c.fr = seg(tau, c.t0, c.t1); c.lib.userData.grow(c.fr); c.lib.visible = c.fr > 0 && !(c.pad && gl); return; }
      var fr = seg(tau, c.t0, c.t1), n = c.pts.length, tip = fr * (n - 1), f = c.face; c.fr = fr;
      c.meshes.forEach(function (m) {
        var pa = m.geometry.attributes.position;
        for (var i = 0; i < n; i++) {
          var j = Math.min(i, tip), j0 = Math.floor(j), jt = j - j0, p0 = c.pts[j0], p1 = c.pts[Math.min(n - 1, j0 + 1)];
          var u = p0[0] + (p1[0] - p0[0]) * jt, v = p0[1] + (p1[1] - p0[1]) * jt;
          var a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
          var w = i > tip ? 0 : c.w[i] * open * m.userData.k * clamp((tip - i) / 3 + 0.25, 0, 1), nu = -dv / l * w / 2, nv = du / l * w / 2;
          [1, -1].forEach(function (sg, s) {
            P.copy(f.o).addScaledVector(f.u, u + sg * nu).addScaledVector(f.v, v + sg * nv).addScaledVector(f.n, 0.003);
            pa.setXYZ(2 * i + s, P.x, P.y, P.z);
          });
        }
        pa.needsUpdate = true; m.geometry.computeBoundingSphere(); m.visible = fr > 0 && !(c.pad && gl);
      });
    });
  }

  // ---- marks group per event (cleared on the next draw)
  var lead = null, marks = null, soilMarks = null, hiBoxes = [], pieces = null, cone = null, hidBars = [];
  function newMarks() {
    clearMarks();
    var sc = S5.v2.scene;
    marks = new R.Group(); marks.name = 'v2fail'; (sc.padG || sc.pad.parent).add(marks);
    soilMarks = new R.Group(); soilMarks.name = 'v2failSoil'; sc.fill.add(soilMarks);
  }
  function clearMarks() {
    [marks, soilMarks].forEach(function (g) { if (g && g.parent) g.parent.remove(g); if (g) g.traverse(function (o) { if (o.geometry && o.geometry !== BOX) o.geometry.dispose(); }); });
    if (cone) { if (cone.parent) cone.parent.remove(cone); cone.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    marks = soilMarks = null; hiBoxes = []; pieces = null; cone = null; allC = []; sagOn = null;
    hidBars.forEach(function (m) { m.visible = true; }); hidBars = [];
    U.unlabel('bwF');
    if (lead) { if (lead.parent) lead.parent.remove(lead); lead = null; }
  }
  var BOX = new R.BoxGeometry(1, 1, 1);

  // ---- events
  function camBox(x0, y0, z0, x1, y1, z1, dir, ms) { // frame this box in the free area (the engine's shot framing)
    return U.shot({ box: new R.Box3(V(x0, y0, z0), V(x1, y1, z1)), dir: dir, fov: 30 }, ms || 700);
  }
  // v3 (owner 23 Nov, OPEN WORK 4): the soil itself deforms (v2soil.js): one smooth displacement field moves the soil
  // section, the excavation walls and floor, the backfill and the ground beside the pit, so the layers bend with it.
  // A small overload (q up to 1.2 qa) gives settlement: a dish shaped sag under and round the pad, no heave. A larger
  // one gives a general shear failure: the wedge under the pad goes down with it, the soil beside it shears out along
  // a curved slip surface and comes up, the ground beside the pit bulges and cracks (drawn exaggerated).
  function settleMode(res) { return !!(res && res.cue && res.cue.ratio <= SETTLE_MAX); }
  async function bearing(res, T, r, settle) {
    var g = S5.v2.scene.info(), B = g.B, P0 = g.P, SO = S5.v2.soil;
    var sMax = settle ? clamp(0.12 + 0.4 * (res.cue.ratio - 1), 0.13, 0.2) : 0.2, th = settle ? 0 : 0.045; // m, rad (drawn exaggerated)
    var info = SO ? SO.prepare(settle ? 'settle' : 'shear', { s: sMax, th: th, seed: Math.round(r() * 1e6) }) : null;
    var xe = info && info.xe ? info.xe : Math.max(P0 + 0.9, 1.25 * B), depth = Math.min(1.4, 0.62 * B);
    hiBoxes = [function () { return settle ? new R.Box3(V(-B / 2 - 0.4, FB - 0.9 * B, B / 2 - 0.05), V(B / 2 + 0.4, FB + 0.1, B / 2 + 0.05))
      : new R.Box3(V(-B / 2, FB - depth, B / 2 - 0.05), V(xe + 0.05, 0.2, B / 2 + 0.05)); }];
    // the soil section in front, the ground beside the pit (where it heaves) from a little above
    if (settle) await camBox(-B / 2 - 0.9, FB - 0.95 * B, B / 2 - 0.4, B / 2 + 0.9, 0.35, B / 2, [0.12, 0.2, 1], 700);
    else await camBox(-B / 2 - 0.3, FB - depth - 0.15, -B / 2, xe + 0.35, 0.45, B / 2, [0.22, 0.42, 1], 700);
    U.sfx('creak');
    await U.anim(T(1900), function (t) {
      // settlement: one smooth sag; shear: a small settlement first, then the soil gives way (the heave and cracks follow)
      var e = settle ? smooth(t) : smooth(seg(t, 0, 0.25)) * 0.12 + smooth(seg(t, 0.3, 1)) * 0.88;
      Object.assign(SIM.Vn, { s: sMax * e, th: th * e }); SIM.place();
      if (SO) SO.pose(e, settle ? e : seg(t, 0.3, 1));
      U.dirty = true;
    });
    if (!settle) U.sfx('thud', 0.4);
    return settle ? { spot: [0.25 * B, FB - sMax - 0.25, B / 2 + 0.02], up: -130 } : { spot: [(P0 + xe) / 2, 0.08, B / 2 - 0.2], up: -110 };
  }
  async function punch(res, T, r) {
    var g = S5.v2.scene.info(), c = g.c, h = g.h, d = res.r.d_mm / 1000, ft = g.ft, a = c / 2 + 1.5 * d, B = g.B;
    a = Math.min(a, B / 2 - 0.06);
    // the ring on the top face at about 1.5d from the column face (a rounded square, irregular)
    var top = { o: V(0, ft, 0), u: V(1, 0, 0), v: V(0, 0, -1), n: V(0, 1, 0) }, ring = [], k;
    for (k = 0; k < 4; k++) {
      var ang = k * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang);
      var p0 = [ca * a - sa * a, sa * a + ca * a], p1 = [ca * a + sa * a, sa * a - ca * a];
      // S5FIX MED-2/MED-3: the ring sits at 1.5d from the column face (a = c/2 + 1.5d), an S4 crack with branches
      ring = ring.concat(vcrack(marks, top, r, { from: [p0[0] + (r() - 0.5) * 0.03, p0[1] + (r() - 0.5) * 0.03], angle: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), length: 2 * a * 1.02, width: 0.016, branches: 0.7, wander: 0.5, t0: 0.02 + 0.05 * k, t1: 0.32 + 0.05 * k }));
      var mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], o = Math.atan2(mid[1], mid[0]);
      var f0 = (c / 2 + 0.03) / a; // a radial crack from the column face out to the ring
      ring = ring.concat(vcrack(marks, top, r, { from: [mid[0] * f0, mid[1] * f0], angle: o + (r() - 0.5) * 0.4, length: (a - c / 2) * 0.9, width: 0.006, branches: 0.5, t0: 0.2, t1: 0.45 }));
    }
    // the cone (truncated pyramid) inside the pad, seen in See inside; it drops with the column
    var cg = new R.CylinderGeometry(c / 2 * Math.SQRT2 * 1.02, a * Math.SQRT2, h * 0.98, 4, 1, false); cg.rotateY(Math.PI / 4); cg.translate(0, FB + h / 2, 0); // offset baked in: the engine resets mesh positions in its column group
    cone = new R.Mesh(cg, new R.MeshStandardMaterial({ color: 0x5c564e, roughness: 1 })); cone.renderOrder = 4; // the broken cone: rough, darker than the cast faces cone.visible = false;
    var edges = new R.LineSegments(new R.EdgesGeometry(cg), new R.LineBasicMaterial({ color: CRACK, toneMapped: false })); cone.add(edges);
    S5.v2.scene.col.add(cone);
    hiBoxes = [function () { return new R.Box3(V(-a, FB, -a), V(a, ft + 0.02, a)); }];
    await camBox(-a - 0.3, FB - 0.1, -a, a + 0.3, ft + 0.9, B / 2, [0.42, 0.5, 0.76], 650);
    U.sfx('crack');
    await U.anim(T(700), function (t) { grow(ring, t, 1 + 0.6 * t); U.dirty = true; });
    // S5FIX MED-2: the pad stays solid on top (no glassy cut away), so the ring cracks lie on real concrete; the cone
    // shows in See inside only
    cone.visible = true;
    await U.anim(T(800), function (t) { var e = smooth(t); Object.assign(SIM.Vn, { pd: 0.09 * e, s: 0 }); SIM.place(); grow(ring, 1, 1.6 + 0.8 * e); U.dirty = true; });
    S5.v2.look.cutaway(false); crackVis(); // back to the trainee's view (in See inside the ring hides with the glassy pad)
    return { at: [-B / 2 - 0.1, ft + 0.3, B / 2], spot: [-a * 0.92, ft + 0.01, a * 0.92] };
  }
  function splitPad(xc, side) { // the pad as two pieces at x = xc: inner (stays) and outer (moves), for shear and bend
    var sc = S5.v2.scene, pad = sc.pad, g = sc.info(), B = g.B, h = g.h, out = [];
    pad.visible = false;
    [[-B / 2, xc], [xc, B / 2]].forEach(function (q, i) {
      var x0 = side > 0 ? q[0] : -q[1], x1 = side > 0 ? q[1] : -q[0];
      var piv = new R.Group(); piv.position.set(side > 0 ? xc : -xc, FB + h, 0); pad.parent.add(piv);
      var m = new R.Mesh(BOX, pad.material); m.scale.set(x1 - x0, h, B); m.position.set((x0 + x1) / 2 - piv.position.x, -h / 2, 0);
      m.castShadow = m.receiveShadow = true; piv.add(m); out.push(piv); m.userData.v2piece = true;
    });
    pieces = out; return out;
  }
  async function shear(res, T, r) {
    var g = S5.v2.scene.info(), c = g.c, h = g.h, d = res.r.d_mm / 1000, ft = g.ft, B = g.B, side = 1;
    var xb = Math.min(B / 2 - 0.05, c / 2 + d), xt = c / 2 + 0.04;
    var front = { o: V(0, 0, B / 2), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) };
    var top = { o: V(0, ft, 0), u: V(1, 0, 0), v: V(0, 0, -1), n: V(0, 1, 0) };
    var dang = Math.atan2(ft - 0.01 - (FB + 0.01), side * xt - side * xb), dlen = Math.hypot(xb - xt, h - 0.02);
    var cr = vcrack(marks, front, r, { from: [side * xb, FB + 0.01], angle: dang, length: dlen * 1.08, width: 0.014, branches: 0.6, wander: 0.6, t0: 0.05, t1: 0.6 })
      .concat(vcrack(marks, top, r, { from: [side * xt, B / 2 - 0.01], angle: -Math.PI / 2, length: B - 0.02, width: 0.01, branches: 0.5, wander: 0.5, t0: 0.45, t1: 0.95 }));
    hiBoxes = [function () { return new R.Box3(V(side * xt - 0.05, FB, -B / 2), V(side * xb + 0.05, ft + 0.02, B / 2)); }];
    await camBox(-0.2, FB - 0.15, -B / 2, B / 2 + 0.25, ft + 0.6, B / 2, [0.35, 0.22, 0.91], 650);
    U.sfx('crack');
    await U.anim(T(800), function (t) { grow(cr, t, 1 + 1.2 * t); U.dirty = true; });
    var pc = splitPad(side * (xb + xt) / 2, side);
    await U.anim(T(600), function (t) { var e = smooth(t); pc[1].rotation.z = -side * 0.035 * e; grow(cr, 1, 1.8 + 0.8 * e); U.dirty = true; });
    return { at: [-B / 2 + 0.1, ft + 0.3, B / 2], spot: [side * (xb + xt) / 2, FB + h * 0.5, B / 2 + 0.01] };
  }
  // S5FIX HIGH-3 (R3): a copy of a bar (or of its soft glow) bent to the shape y += e * dy(x); the bend is kept per
  // vertex so the event can grow it (geometry rotated from +y to +x and placed in the pad group's coordinates)
  function sagGeo(g0, x0, y, z, dy) {
    var g = g0.clone(); g.rotateZ(-Math.PI / 2); g.translate(x0, y, z);
    var p = g.attributes.position, base = new Float32Array(p.count), d = new Float32Array(p.count), i;
    for (i = 0; i < p.count; i++) { base[i] = p.getY(i); d[i] = dy(p.getX(i)); p.setY(i, base[i] + d[i]); }
    g.computeVertexNormals(); g.computeBoundingSphere(); // normals of the full bend (drawn exaggerated)
    for (i = 0; i < p.count; i++) p.setY(i, base[i]);
    g.userData = { sag: { base: base, d: d } }; return g; // a new object: clone() shares the cached bar's userData
  }
  function sagTo(list, e) {
    list.forEach(function (m) { var g = m.geometry, s = g.userData.sag, p = g.attributes.position; for (var i = 0; i < p.count; i++) p.setY(i, s.base[i] + e * s.d[i]); p.needsUpdate = true; });
  }
  var sagOn = null; // { y1 } while a bend event's bent bars replace the bottom X bars
  function hideXBars() { // the straight bottom X bars of See inside (v2look.js drawBars) give way to the bent copies
    var ins = S5.v2.look && S5.v2.look.inside; if (!ins || !sagOn) return;
    var ax = new R.Vector3();
    ins.children.forEach(function (m) {
      if (!m.isMesh || Math.abs(m.position.y - sagOn.y1) > 1e-5) return;
      ax.set(0, 1, 0).applyQuaternion(m.quaternion); if (Math.abs(ax.x) < 0.9) return;
      m.visible = false; if (hidBars.indexOf(m) < 0) hidBars.push(m);
    });
  }
  async function bend(res, T, r, kFail) {
    var g = S5.v2.scene.info(), c = g.c, h = g.h, d = res.r.d_mm / 1000, ft = g.ft, B = g.B, sp = st.s / 1000;
    var front = { o: V(0, 0, B / 2), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, list = [], i, x;
    var reach = Math.min(B / 2 - 0.1, c / 2 + d);
    // the event starts on the solid pad: the cracks lie on its cut side face (front, z = B/2), never in x-ray
    if (S5.v2.look && S5.v2.look.eye) S5.v2.look.eye(false);
    for (x = -reach; x <= reach + 1e-6; x += Math.max(0.12, sp)) {
      var q = Math.abs(x) / Math.max(reach, 0.01), hh = h * (0.7 - 0.35 * q), t0 = 0.05 + 0.35 * q;
      list = list.concat(vcrack(marks, front, r, { from: [x + (r() - 0.5) * 0.02, FB + 0.004], angle: Math.PI / 2 + (r() - 0.5) * 0.25, length: hh, width: 0.009 * (1.1 - 0.5 * q), branches: 0.45, wander: 0.7, t0: t0, t1: t0 + 0.45 }));
    }
    if (kFail) { // the top under the column crushes: a crack along the top and the cover broken off over it
      list = list.concat(vcrack(marks, front, r, { from: [-c / 2 - 0.18, ft - 0.035], angle: (r() - 0.5) * 0.1, length: c + 0.36, width: 0.012, branches: 0.8, wander: 0.8, t0: 0.4, t1: 0.9 }));
      if (WL) { var spl = WL.spall({ plane: { o: front.o.clone(), u: front.u, v: front.v, n: front.n }, center: [0, ft - 0.03], size: [c + 0.12, 0.05], seed: Math.floor(r() * 1e4) + 1 }); spl.visible = false; marks.add(spl);
        list.push({ lib: { userData: { grow: function () {} }, set visible(v) { spl.visible = v; } }, t0: 0.75, t1: 0.95, pad: true, fr: 0, meshes: [spl] }); allC.push(list[list.length - 1]); }
    }
    hiBoxes = [function () { return new R.Box3(V(-reach - 0.05, FB, B / 2 - 0.05), V(reach + 0.05, ft, B / 2 + 0.02)); }];
    await camBox(-B / 2 - 0.1, FB - 0.15, B / 2 - 0.2, B / 2 + 0.1, ft + 0.5, B / 2, [0.2, 0.18, 0.96], 650);
    U.sfx('creak');
    await U.anim(T(1400), function (t) { grow(list, t, 1 + 0.8 * smooth(t)); U.dirty = true; });
    // cut away: the cracks hide (the pad is glassy), the bottom bars keep their ribbed steel look and bend at the
    // column faces (drawn exaggerated); only a faint warm halo marks the length that yields (column face +- d/2)
    S5.v2.look.cutaway(true); crackVis();
    var bb = S5.v2.look.bars && S5.v2.look.bars(), bent = [];
    if (bb && S5.v2.look.ribbed) {
      var L = B - 2 * bb.cover, hL = L / 2, A = Math.min(0.05, 0.2 * h), c2 = c / 2;
      var dy = function (xx) { var u = Math.max(0, (Math.abs(xx) - c2) / Math.max(hL - c2, 0.05)); return A * (Math.sqrt(u * u + 0.0025) - 0.05) / (Math.sqrt(1.0025) - 0.05); };
      var steel = S5.v2.look.materials.steel, bg = S5.v2.look.ribbed(bb.dia, L);
      var tm = new R.MeshBasicMaterial({ color: 0xffd8a8, transparent: true, opacity: 0.12, blending: R.AdditiveBlending, depthWrite: false, toneMapped: false });
      var gg = new R.CylinderGeometry(bb.rr * 2.2, bb.rr * 2.2, c + d, 14, 16, true);
      sagOn = { y1: bb.y1 }; hideXBars();
      for (i = 0; i < bb.n; i++) {
        var z = -L / 2 + i * bb.sp;
        var bm = new R.Mesh(sagGeo(bg, -hL, bb.y1, z, dy), steel); bm.castShadow = true; bm.renderOrder = 5; marks.add(bm); bent.push(bm);
        var sl = new R.Mesh(sagGeo(gg, 0, bb.y1, z, dy), tm); sl.renderOrder = 9; sl.frustumCulled = false; marks.add(sl); bent.push(sl);
      }
      gg.dispose();
      await U.anim(T(900), function (t) { sagTo(bent, smooth(t)); U.dirty = true; });
      await U.wait(T(700));
    }
    // back to the solid pad (or the trainee's See inside): the cracks on the cut face carry the end state
    S5.v2.look.cutaway(false); hideXBars(); crackVis();
    return { at: [-B / 2 + 0.1, ft + 0.3, B / 2], spot: [-c / 2, FB + 0.04, B / 2 + 0.01] };
  }

  // the failure label: a point at the depth of the failed spot whose screen position lies in the free 3D area (SPEC 1:
  // x 226..1230, y 64..820), a little above (or below) the spot, so the label never sits under the rail or the card
  function labelAt(out, text) {
    var cv = document.getElementById('cv'), stg = document.getElementById('stage'), rr = cv.getBoundingClientRect(), sr = stg ? stg.getBoundingClientRect() : rr;
    var k = sr.width / 1600 || 1, sp = V(out.spot[0], out.spot[1], out.spot[2]), p = sp.clone().project(U.cam);
    var sx = ((p.x + 1) / 2 * rr.width + rr.left - sr.left) / k, sy = ((1 - p.y) / 2 * rr.height + rr.top - sr.top) / k;
    var half = Math.min(260, 4 + 3.6 * text.length), x0 = 226 + half + 10, x1 = 1230 - half - 10;
    var lx = clamp(sx + (out.dx || 0), x0, x1), ly = clamp(sy + (out.up == null ? -110 : out.up), 90, 760);
    if (Math.abs(ly - sy) < 40) ly = clamp(sy + 90, 90, 760);
    var q = V((lx * k + sr.left - rr.left) / rr.width * 2 - 1, -((ly * k + sr.top - rr.top) / rr.height * 2 - 1), p.z).unproject(U.cam);
    return [q.x, q.y, q.z];
  }
  // ---- the event
  async function fail(res, m, ctx) {
    var cause = CAUSE[m]; if (!cause) return;
    var settle = cause === 'bearing' && settleMode(res);
    var key = cause === 'bend' && !res.ok.k ? 'bendK' : settle ? 'settle' : cause, tx = TXT[key];
    var r = rng(Math.round(st.B * 1000) * 7 + st.h * 13 + st.dia * 31 + st.s * 3 + st.n * 101 + cause.length * 977);
    var T = function (ms) { return ms; };
    rec = { failed: true, part: tx.part, cause: cause, sentence: tx.sentence, key: key, running: true };
    ui.v2failed = cause; ui.v2hideLv = true;
    newMarks();
    if (cause !== 'bearing' && S5.v2.look && S5.v2.look.eye) S5.v2.look.eye(false); // S5FIX HIGH-3: the event runs on the solid pad, so its cracks lie on real concrete
    var out = cause === 'bearing' ? await bearing(res, T, r, settle) : cause === 'punch' ? await punch(res, T, r)
      : cause === 'shear' ? await shear(res, T, r) : await bend(res, T, r, key === 'bendK');
    out.at = labelAt(out, tx.label); // in the free 3D area (x 226..1230), clear of the rail and the card
    U.label('bwF', out.at, tx.label, 'bad', 5);
    if (out.spot) { // the leader: from the label to the exact place that failed (RULING 21:55Z, check 7)
      var lg = new R.BufferGeometry().setFromPoints([V(out.at[0], out.at[1], out.at[2]), V(out.spot[0], out.spot[1], out.spot[2])]);
      var ld = new R.Line(lg, new R.LineBasicMaterial({ color: 0xb91c1c, depthTest: false, toneMapped: false })); ld.renderOrder = 30;
      var dot = new R.Mesh(new R.SphereGeometry(0.025, 12, 8), new R.MeshBasicMaterial({ color: 0xb91c1c, depthTest: false, toneMapped: false }));
      dot.position.set(out.spot[0], out.spot[1], out.spot[2]); dot.renderOrder = 30;
      lead = new R.Group(); lead.add(ld, dot); U.G.add(lead);
    }
    U.banner({ t: tx.title, b: '' });
    var ch = chain(key, res);
    if (U.why) U.why({ k: 'WHY IT HAPPENED', t: tx.title, eq: ch.eq, line: (tx.say === 's5d07' ? tx.sentence + ' ' : '') + ch.steps.map(function (x, i) { return '<span class="cs"><b>' + (i + 1) + '</b>' + x + '</span>'; }).join('') });
    replayButton();
    ctx.say(tx.say);
    rec.running = false;
    U.dirty = true;
  }
  function replayButton() {
    var why = document.getElementById('why'); if (!why) return;
    var old = document.getElementById('bReplay'); if (old) old.remove();
    var bs = why.querySelector('.bs');
    if (!bs) { bs = document.createElement('div'); bs.className = 'bs'; why.appendChild(bs); }
    var b = document.createElement('button'); b.className = 'btn'; b.id = 'bReplay'; b.type = 'button';
    b.textContent = 'Replay the failure';
    b.onclick = function () { replay(); };
    bs.appendChild(b);
  }
  // any change of the design redraws: the intact footing comes back, the marks go
  S5.on('draw', function () { clearMarks(); ui.v2failed = null; ui.v2hideLv = false; });
  // See inside after an event: the cracks on the pad hide while it is glassy and come back on the solid pad; the bent
  // bars of a bend event keep standing in for the straight bottom bars that v2look.js redraws
  S5.on('eye', function () { if (!marks) return; hideXBars(); crackVis(); });

  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function boxRect(b) {
    var rr = cvRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var p = V(x, y, z).project(U.cam); xs.push((p.x + 1) / 2 * rr.width); ys.push((1 - p.y) / 2 * rr.height); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function highlights() {
    if (!ui.v2failed || !marks || !rec || (marks && !marks.visible)) return [];
    return hiBoxes.map(function (f) { return { part: rec.part, rect: boxRect(f()) }; });
  }
  function showMarks(on) { [marks, soilMarks].forEach(function (g) { if (g) g.visible = !!on; }); if (cone) cone.visible = !!on; if (S5.v2.soil) S5.v2.soil.marks(on); U.dirty = true; return true; }
  function last() { return rec ? { failed: rec.failed, part: rec.part, cause: rec.cause, sentence: rec.sentence } : { failed: false, part: null, cause: null, sentence: '' }; }
  async function replay() {
    if (!rec) return last();
    for (var i = 0; i < 600 && ui.busy; i++) await U.wait(50);
    if (U.why) U.why(null);
    S5.draw();
    await S5.test();
    return last();
  }
  S5.X.fail = fail;
  S5.X.loadOn = async function () { U.sfx('thud', 0.5); await U.wait(350); };
  S5.v2.fail = { last: last, replay: replay, highlights: highlights, marks: showMarks, running: function () { return !!(rec && rec.running); } };
})();

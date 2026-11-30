/* BDCBD501 S1 loads and reactions lab v2: the bending failure event and Replay (V2-02). Seam file
   (fix/BRIEF-v2-cdlab.md section 3). Uses only window.__S1. Research: fix/research/v2-failure-modes.md section 2.1
   (flexure, under reinforced, PROGRESSIVE): hairline vertical cracks open on the tension face in the middle third,
   about one per link (200 mm), the ones nearest the largest moment widen and climb to about 0.8 of the depth, the beam
   sags (drawn exaggerated), the bottom bars at the widest crack stretch (tinted only there, only while it fails; seen
   with See inside), then the top concrete crushes and flakes at the largest moment.
   Reachable in task 3 only (moment limit of the Task 32 beam, design.js res.fail). Equilibrium tasks never fail.
   design.js calls S.X.fail(res, ctx) from test(); S.v2.fail = {replay, last, running, marks, highlights}. */
(function () {
  'use strict';
  var S = window.__S1; if (!S) { console.error('v2fail.js: design.js missing'); return; }
  var R = S.R, U = S.U, G = S.geo, X = S.X0, st = S.st, ui = S.ui;
  S.v2 = S.v2 || {};
  var gF = new R.Group(); gF.name = 'v2fail'; S.groups.gFlex.add(gF);
  var W = window.V3W || null; // v3 (image 17): branching, tapering cracks, spalled cover over rusty ribbed bars, broken pieces
  var crackMat = new R.MeshBasicMaterial({ color: 0x3a3835, side: R.DoubleSide, toneMapped: false });
  var rimMat = new R.MeshBasicMaterial({ color: 0xf2ede4, side: R.DoubleSide, toneMapped: false, transparent: true, opacity: 0.8 });
  var flakeMat = new R.MeshStandardMaterial({ color: 0x9a958d, roughness: 0.95 });
  var coreMat = new R.MeshStandardMaterial({ color: 0xb3ada3, roughness: 1, flatShading: true }); // review H1 (S4): broken concrete, lighter faces, not a dark block
  // R2 (S4R pattern): the caption is the spoken line s1d07; this sentence and the cause chain repeat none of it
  var SENT = 'The beam failed in bending at mid span because its span is too long for the design load.';
  var state = { last: null, run: false, plan: null, marks: true, t: 0 };

  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  // crack plan: vertical cracks from the soffit, irregular, with small branches; x in beam metres from A
  function plan(res) {
    var L = res.L, xm = res.xM, r = rng(Math.round(L * 1000 + res.w * 77)), cr = [];
    var lo = Math.max(L / 3 - 0.2, 0.3), hi = Math.min(2 * L / 3 + 0.2, L - 0.3);
    for (var x = lo + r() * 0.1; x <= hi; x += 0.17 + r() * 0.07) {
      var d = Math.abs(x - xm) / Math.max(0.5, L / 3), hMax = 0.82 - 0.55 * d + r() * 0.08; // nearest the peak climb highest
      var pts = [], n = 9, y = 0, xx = x;
      for (var k = 0; k <= n; k++) { pts.push([xx, y]); y += 1 / n; xx += (r() - 0.5) * 0.022 + (x - xm) * 0.004; }
      var br = null;
      if (r() < 0.6) { var at = 3 + Math.floor(r() * 4), bx = pts[at][0], by = pts[at][1], sd = r() < 0.5 ? -1 : 1; br = { at: at / n, pts: [[bx, by], [bx + sd * 0.03, by + 0.07], [bx + sd * 0.07, by + 0.12]] }; }
      cr.push({ pts: pts, br: br, hMax: Math.max(0.15, hMax), w: (0.007 + 0.012 * Math.max(0, 1 - d * 1.6)), t0: Math.min(0.5, d * 0.45 + r() * 0.1), wide: d < 0.12 });
    }
    return { cr: cr, xm: xm, seed: r };
  }
  // ribbon along a polyline on the front face (z = B/2 + off): pts [[xBeam, yFrac]], y from the soffit
  function ribbon(pts, hFrac, w, off, mat) {
    var pos = [], z = G.B / 2 + off;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      if (a[1] > hFrac) break;
      var bf = Math.min(1, (hFrac - a[1]) / Math.max(1e-6, b[1] - a[1])), bx = a[0] + (b[0] - a[0]) * bf, by = a[1] + (b[1] - a[1]) * bf;
      var ww = w * (1 - 0.75 * a[1] / Math.max(0.2, hFrac)), ww2 = w * (1 - 0.75 * by / Math.max(0.2, hFrac));
      var x0 = X(a[0]), y0 = G.SOF + a[1] * G.H, x1 = X(bx), y1 = G.SOF + by * G.H;
      pos.push(x0 - ww / 2, y0, z, x0 + ww / 2, y0, z, x1 + ww2 / 2, y1, z, x0 - ww / 2, y0, z, x1 + ww2 / 2, y1, z, x1 - ww2 / 2, y1, z);
    }
    if (!pos.length) return null;
    var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3));
    var m = new R.Mesh(g, mat); m.renderOrder = 7; m.userData.base = Float32Array.from(pos); m.userData.v2mark = true;
    return m;
  }
  function clearMarks() {
    for (var i = gF.children.length - 1; i >= 0; i--) { var o = gF.children[i]; gF.remove(o); if (o.geometry && !o.userData.shared) o.geometry.dispose(); }
  }
  var flakeGeo = new R.DodecahedronGeometry(0.03, 0);
  // v3: the same plan and timing drawn with the world library (V3W.crack grows with the event, V3W.spall, V3W.rubble)
  function v3marks(p, t, tc) {
    var V = S.I, z = G.B / 2 + 0.002, plane = { o: V(0, G.SOF, z), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, xm = X(p.xm);
    function keep(m) { m.userData.base = Float32Array.from(m.geometry.attributes.position.array); m.userData.shared = true; m.userData.v2mark = true; m.renderOrder = 7; return m; }
    if (!p.v3) {
      var steel = W.mat.steel(), bars = new R.Group(); bars.position.set(xm, 0, 0); bars.userData.y0 = 0; bars.userData.v2mark = true;
      bars.add(W.rebar(V(-0.34, G.SOF + 0.048, G.B / 2 - 0.004), V(0.34, G.SOF + 0.05, G.B / 2 - 0.004), 16, { draw: 2, material: steel })); // the bottom bar, bare
      [-0.2, 0, 0.2].forEach(function (dx) { bars.add(W.rebar(V(dx, G.SOF + 0.02, G.B / 2 - 0.001), V(dx + 0.004, G.SOF + 0.135, G.B / 2 - 0.001), 8, { draw: 2, material: steel })); }); // links
      var rub = W.rubble({ n: 16, size: [0.015, 0.06], spread: 0.4, seed: 4 }); rub.position.set(xm, 0.005, G.B / 2 + 0.35); rub.userData.v2mark = true;
      p.v3 = {
        cracks: p.cr.map(function (c, i) {
          return keep(W.crack({ plane: plane, from: [X(c.pts[0][0]), 0.003], angle: Math.PI / 2 + (c.pts[0][0] - p.xm) * 0.06, length: Math.min(0.86, c.hMax + 0.18) * G.H,
            // drawn exaggerated (real 0.1 to 3 mm) so they read at the whole span framing, about 70 px per metre: 2 to 6 px
            width: c.w * (c.wide ? 4 : 2.6), branches: 0.75, wander: 0.75, seed: 17 + i * 7 }));
        }),
        top: keep(W.crack({ plane: plane, from: [xm - 0.3, G.H - 0.055], angle: 0, length: 0.6, width: 0.016, branches: 0.7, wander: 1.0, seed: 5 })),
        spall: keep(W.spall({ plane: plane, center: [xm + 0.04, 0.08], size: [0.72, 0.17], seed: 3 })),
        spallTop: keep(W.spall({ plane: plane, center: [xm, G.H - 0.03], size: [0.36, 0.07], seed: 8 })),
        bars: bars, rubble: rub
      };
    }
    var v = p.v3;
    v.cracks.forEach(function (m, i) { var c = p.cr[i], g = Math.max(0, (tc - c.t0) / (1 - c.t0)); if (g <= 0) return; m.userData.grow(Math.min(1, g * 1.1)); gF.add(m); });
    if (t > 0.6) { gF.add(v.spall); gF.add(v.bars); }
    if (t > 0.72) {
      var k = (t - 0.72) / 0.28, r = rng(91); v.top.userData.grow(Math.min(1, k * 1.6)); gF.add(v.top); gF.add(v.spallTop);
      for (var f = 0; f < 9; f++) { // flakes of the crushed top fall
        var fl = new R.Mesh(flakeGeo, W.mat.rubble()); fl.userData.shared = true; fl.userData.v2mark = true;
        var fall = Math.max(0, k * 1.3 - r() * 0.3); fl.position.set(xm + (r() - 0.5) * 0.4 + (r() - 0.5) * 0.1 * fall, G.TOP - 0.02 - 4.2 * fall * fall, G.B / 2 + 0.02 + 0.25 * fall);
        fl.rotation.set(r() * 6, r() * 6 + fall * 5, r() * 6); fl.scale.setScalar(0.5 + r() * 0.9); if (fl.position.y > 0.05) gF.add(fl);
      }
    }
    if (t > 0.8) gF.add(v.rubble);
  }
  function drawAt(p, t) { // t 0..1 through the event
    if (gF.parent !== S.groups.gFlex) S.groups.gFlex.add(gF); // design.js buildBeam clears gFlex on a span change
    clearMarks();
    if (W) { v3marks(p, t, Math.min(1, t / 0.7)); S.bend(ui.sag); gF.visible = state.marks && !ui.eye; return; }
    var tc = Math.min(1, t / 0.7);
    p.cr.forEach(function (c) {
      var g = Math.max(0, (tc - c.t0) / (1 - c.t0)); if (g <= 0) return;
      var h = c.hMax * Math.min(1, g * 1.1), w = c.w * (c.wide ? 0.6 + 1.4 * Math.max(0, (t - 0.35) / 0.65) : 0.6 + 0.4 * g); // drawn exaggerated (real 0.1 to 3 mm)
      var rim = ribbon(c.pts, h, w + 0.004, 0.0015, rimMat), m = ribbon(c.pts, h, w, 0.0025, crackMat);
      if (rim) gF.add(rim); if (m) gF.add(m);
      if (c.br && h > c.br.at + 0.05) { var b = ribbon(c.br.pts, 1, w * 0.5, 0.0025, crackMat); if (b) gF.add(b); }
    });
    if (t > 0.72) { // top concrete crushes at the largest moment: a short horizontal crack, a broken band, flakes fall
      var k = (t - 0.72) / 0.28, xm = p.xm, half = 0.15 + 0.1 * k, r = rng(91);
      var line = [], n = 10; for (var i = 0; i <= n; i++) line.push([xm - half + 2 * half * i / n, 0]);
      var pos = [], z = G.B / 2 + 0.003, yb = G.TOP - 0.06 - 0.02 * k;
      line.forEach(function (q, j) { if (j === n) return; var a = X(q[0]), b = X(line[j + 1][0]), ya = yb + (r() - 0.5) * 0.02, yb2 = yb + (r() - 0.5) * 0.02;
        pos.push(a, ya - 0.004, z, b, yb2 - 0.004, z, b, yb2 + 0.004, z, a, ya - 0.004, z, b, yb2 + 0.004, z, a, ya + 0.004, z); });
      var g2 = new R.BufferGeometry(); g2.setAttribute('position', new R.Float32BufferAttribute(pos, 3));
      var hl = new R.Mesh(g2, crackMat); hl.userData.base = Float32Array.from(pos); hl.userData.v2mark = true; hl.renderOrder = 7; gF.add(hl);
      for (var c = 0; c < 7; c++) { // the crushed top: rough broken concrete lumps where the cover flaked off
        var lump = new R.Mesh(flakeGeo, (S.v2.look && S.v2.look.MAT.beam) || coreMat); // review LOW-2: the beam's own concrete lump.userData.shared = true; lump.userData.v2mark = true;
        lump.position.set(X(xm) + (c / 6 - 0.5) * 1.6 * half, G.TOP - 0.065 + (r() - 0.5) * 0.015, G.B / 2 - 0.01);
        lump.scale.set(2.2 + r() * 1.2, 1.0 + 1.0 * k, 1.0); lump.rotation.set(r() * 3, r() * 3, r() * 3); gF.add(lump);
      }
      for (var f = 0; f < 9; f++) {
        var fl = new R.Mesh(flakeGeo, flakeMat); fl.userData.shared = true; fl.userData.v2mark = true;
        var fx = X(xm) + (r() - 0.5) * 2 * half, fall = Math.max(0, k * 1.3 - r() * 0.3);
        fl.position.set(fx + (r() - 0.5) * 0.1 * fall, G.TOP - 0.02 - 4.2 * fall * fall, G.B / 2 + 0.02 + 0.25 * fall);
        fl.rotation.set(r() * 6, r() * 6 + fall * 5, r() * 6); fl.scale.setScalar(0.5 + r() * 0.9);
        if (fl.position.y > 0.05) gF.add(fl);
      }
    }
    S.bend(ui.sag);
    gF.visible = state.marks && !ui.eye;
  }
  var lblAt = null;
  function failLabel(on, res) {
    if (!on) { U.unlabel('bw'); lblAt = null; return; }
    // walk V2: the label sits beside the member (below the beam, off mid span) and v2ui.js draws a leader with a dot to
    // the soffit at the largest moment; in See inside it names the stretched bottom bars
    var dy = -(state.sagEnd || ui.sag || 0), xm = X(res.xM), side = res.xM > res.L * 0.62 ? -1 : 1;
    lblAt = { spot: [xm, G.SOF + dy, G.B / 2], at: [xm + side * Math.min(1.3, 0.18 * res.L), G.SOF + dy - 0.8, G.B / 2] };
    U.label('bw', lblAt.at, ui.eye ? 'Bottom bars stretch at mid span (drawn exaggerated)' : 'Cracks at mid span (drawn exaggerated)', 'bad', 12);
    if (S.v2.ui && S.v2.ui.place) S.v2.ui.place();
  }
  // walk V1 / V2: the whole span, support to support, with the load arrows above (the failure ends here, See inside too)
  function spanShot(res, eye) {
    var sg = state.sagEnd || ui.sag || 0, x0 = X(0), x1 = X(res.L);
    var m = eye ? 0.5 : 1.6; // the Why card and the panel cover the view edges at the end: margin so both supports stay clear
    return { box: new R.Box3(S.I(x0 - m, G.SOF - (eye ? 0.7 : 1.0) - sg, -0.2), S.I(x1 + m, G.TOP + (eye ? 1.3 : 1.5), G.B / 2)), dir: eye ? [0.12, 0.1, 0.99] : [0.06, 0.07, 0.99], fov: 30 };
  }
  // review H1: See inside while the failure picture stands shows the real cage (ribbed bars and links) bent with the sag,
  // the stretched bottom bars at mid span carry the soft rim (R3); off returns to the cracked concrete
  U.on(function (ev) {
    if (ev !== 'eye' || !state.run || ui.busy || !state.last || !state.last.failed || !ui.res || !ui.res.fail) return;
    var res = ui.res, xm = X(res.xM);
    if (ui.eye && S.X.inside && !S.groups.gIn.children.length) S.X.inside(res);
    S.bend(state.sagEnd || 0.25);
    // the cage is thin at the failure framing (about 8 m away, in front of the site fence): dolly in to the mid span,
    // cage in focus; off returns to the failure framing
    var fs = spanShot(res, ui.eye); fs.focus = [ui.eye ? S.groups.gIn : S.groups.gFlex]; U.shot(fs, 700);
    if (S.v2.look) { if (ui.eye && state.marks) S.v2.look.hot(xm - 0.5, xm + 0.5, 1, state.sagEnd); else if (!ui.eye) S.v2.look.hot(xm - 0.45, xm + 0.45, 1, state.sagEnd); }
    gF.visible = state.marks && !ui.eye;
    failLabel(true, res); U.dirty = true;
  });
  function whyCard(res) {
    // R2: the why card holds the cause chain (numbered, in order) and the rule; the banner names the failure only
    var line = '<span class="cs0">' + SENT + '</span>' + chain(res).map(function (x, i) { return '<span class="cs"><b>' + (i + 1) + '</b>' + x + '</span>'; }).join('');
    U.why({ k: 'WHY IT HAPPENED', t: 'Bending failure at mid span', eq: 'M = wL²/8 = ' + res.Mmax.toFixed(1) + ' kNm &gt; limit ' + res.limit.toFixed(0) + ' kNm', line: line, tag: 'beam at mid span' });
    var why = document.getElementById('why'); if (!why) return;
    var old = document.getElementById('bReplay'); if (old) old.remove();
    var bs = why.querySelector('.bs'); if (!bs) { bs = document.createElement('div'); bs.className = 'bs'; why.appendChild(bs); }
    var b = document.createElement('button'); b.className = 'btn'; b.id = 'bReplay'; b.type = 'button'; b.textContent = 'Replay the failure';
    b.onclick = function () { replay(); }; bs.appendChild(b);
  }
  function chain(res) {
    var w = res.w.toFixed(1) + ' kN/m', L = res.L.toFixed(1) + ' m';
    return ['The design load w = ' + w + ' on a span of ' + L + ' bends the beam most at mid span: M = ' + res.Mmax.toFixed(1) + ' kNm.',
      'This beam is made for at most ' + res.limit.toFixed(0) + ' kNm (the Task 32 beam, 20 kN/m on 6 m).',
      'The bottom bars stretch; hairline cracks open from the soffit and the ones nearest mid span widen and climb.',
      'The beam sags more and the concrete at the top, in compression, crushes and flakes at mid span.'];
  }
  function failShot(res) { return { box: new R.Box3(S.I(X(res.xM) - 2.3, G.SOF - 0.55, -0.2), S.I(X(res.xM) + 2.3, G.TOP + 0.25, G.B / 2)), dir: [0.05, 0.07, 0.99], fov: 30 }; }
  var eyeWas = false;
  async function event(res, sag0) {
    var p = state.plan = plan(res);
    state.run = true; if (S.v2.ui) S.v2.ui.dimsOn(false);
    var s0 = sag0 === undefined ? 0.16 : sag0, xm = X(res.xM);
    U.shot(failShot(res), 700); // the middle of the span: cracks and the sag curve
    U.sfx('creak', 0.5);
    await U.anim(3600, function (t) {
      state.t = t;
      ui.sag = s0 + 0.09 * Math.pow(t, 1.6); // sag grows (drawn exaggerated)
      // the concrete stays solid so the cracks read; the stretched bottom bars are tinted for See inside (rail button)
      if (t > 0.6 && S.v2.look) { var hw = 0.35 + 0.15 * (t - 0.6); S.v2.look.hot(xm - hw, xm + hw, Math.min(1, (t - 0.6) / 0.1), ui.sag); }
      if (t > 0.72 && !state.crushSfx) { state.crushSfx = true; U.sfx('crack'); }
      drawAt(p, t);
    });
    state.crushSfx = false; state.t = 1; state.sagEnd = ui.sag;
    U.shake && U.shake(0.02, 250);
    await U.shot(spanShot(res, false), 900); // walk V2: the event ends on the whole span, supports and loads in frame
    failLabel(true, res);
    U.banner({ t: 'BENDING FAILURE', b: '' }); // R2: the name only, the numbers are in the why card
    whyCard(res);
    state.last = { failed: true, part: 'beam at mid span (bottom bars, top concrete)', cause: 'bend', sentence: SENT };
  }
  S.X.keepAfterTest = true;
  // V2-PATTERN crack rules: cracks only on a visible concrete face, hidden while See inside is on
  var look0 = S.X.beamLook;
  S.X.beamLook = function (beam, eye, f) { if (look0) look0(beam, eye, f); gF.visible = state.marks && !eye; };
  S.X.fail = async function (res, ctx) {
    // review M1: the load path pulses are a cartoon cue on a failing member: they stop before the failure event starts
    ui.pathOn = false; if (S.groups.pulses) S.groups.pulses.visible = false; U.dirty = true;
    eyeWas = !!ui.eye;
    await event(res, ctx && ctx.s1);
    ctx && ctx.say && ctx.say('s1d07');
  };
  // a passing Test: no failure, nothing marked
  S.on('testStart', function () { reset(); ui.pathOn = true; });
  S.on('testEnd', function (res, failed) {
    ui.pathOn = false;
    if (!failed) state.last = { failed: false, part: '', cause: '', sentence: '' };
  });
  function reset() {
    var was = state.run || gF.children.length;
    state.run = false; state.t = 0; clearMarks(); failLabel(false);
    var rb = document.getElementById('bReplay'); if (rb) rb.remove();
    if (S.v2.look) S.v2.look.hot(null);
    if (S.v2.ui) S.v2.ui.dimsOn(true);
    if (was && !eyeWas && ui.eye) { ui.eye = false; var bm = S.beam(); if (bm && S.X.beamLook) S.X.beamLook(bm, false); S.groups.gIn.children.length && S.X.inside && U.clear(S.groups.gIn); }
    eyeWas = false;
  }
  // any change ends the failure picture (the member is intact again with the new values)
  S.on('change', function () { if (ui.busy) return; reset(); U.why && U.why(null); ui.sag = 0.05; });
  // a redraw that is not a change (Compare, See inside) hides the engine's why card: show it again while the failure stands
  S.on('draw', function () { if (state.run && !ui.busy && state.last && state.last.failed && ui.res && ui.res.fail) whyCard(ui.res); });
  async function replay() {
    var res = ui.res; if (!res || !res.fail || ui.busy) return;
    U.why(null); U.banner(null);
    ui.busy = true; U.locked = true;
    try {
      reset(); ui.sag = 0.16; S.bend(ui.sag);
      eyeWas = false;
      await event(res, 0.16);
    } finally { ui.busy = false; U.locked = false; }
  }
  function rectOf(x0, x1, y0, y1, z) {
    var a = U.proj([x0, y0, z]), b = U.proj([x1, y1, z]);
    return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
  }
  S.v2.fail = {
    labelAt: function () { return state.run && lblAt && document.querySelector('#lbls .lbl.bad') ? lblAt : null; },
    replay: replay, running: function () { return state.run; }, last: function () { return state.last; }, progress: function () { return state.t; },
    marks: function (on) { state.marks = !!on; gF.visible = state.marks && !ui.eye; if (S.v2.look) { if (!on) S.v2.look.hot(null); else if (state.run && ui.res) { var xm = X(ui.res.xM); S.v2.look.hot(xm - 0.45, xm + 0.45, 1, state.sagEnd || ui.sag); } } U.dirty = true; },
    highlights: function () {
      if (!state.run || !ui.res) return [];
      var xm = X(ui.res.xM), out = [], dy = -ui.sag; // marks sag with the beam at the largest moment
      if (state.t > 0) out.push({ part: 'cracks at mid span', rect: rectOf(xm - 0.9, xm + 0.9, G.SOF + dy, G.SOF + 0.8 * G.H + dy, G.B / 2) });
      if (state.t > 0.6 && ui.eye) out.push({ part: 'bottom bars stretching', rect: rectOf(xm - 0.45, xm + 0.45, G.SOF + dy, G.SOF + 0.08 + dy, G.B / 2) });
      if (state.t > 0.72) out.push({ part: 'top concrete crushing', rect: rectOf(xm - 0.25, xm + 0.25, G.TOP - 0.08 + dy, G.TOP + dy, G.B / 2) });
      return out;
    },
    sentence: SENT
  };
})();

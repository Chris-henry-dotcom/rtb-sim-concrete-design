/* BDCBD501 S3 beam lab v2: kit panel per task and step, practice intro card, dimension lines beside the beam, section
   inset and change tags (V2-03, V2-04, V2-05, V2-07; fix/research/v2-plan-S3.md sections 2, 3, 6). Builder A file.
   Uses only window.__S3 (design.js) and window.V2Kit (v2kit/v2kit.js). With this file missing the old panel (#dl) works.
   - One kit panel per engine step (Task 43: Load, Bending steel, Links; Task 42: Load, Section, Bending steel, Links).
     The kit step index is written to __S3.ui.kstep, which design.js uses to filter the Test (E5).
   - "Put the load on" (Load step) only grows the loads and diagrams; it never calls test().
   - Dimension lines of the current step only, hidden during a Test and over a failure; change tags on them. */
(function () {
  'use strict';
  var S = window.__S3; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var stage = document.getElementById('stage');
  document.body.classList.add('v2');
  S.X.intro = true;

  var layer = document.createElement('div'); layer.id = 'v2ui';
  stage.appendChild(layer);
  var tags = K.createChangeTags(layer);
  (function () { // gate 2f (pattern section 9): place a new tag at once (the kit positions it on its next animation frame)
    var show0 = tags.show;
    tags.show = function (id, at, text, so) {
      show0.call(tags, id, at, text, so);
      var p = typeof at === 'function' ? at() : at, els = layer.querySelectorAll('.v2k-tag'), el = null;
      for (var i = 0; i < els.length; i++) if (els[i].style.display === 'block' && els[i].textContent === text) el = els[i];
      if (p && el) { el.style.left = (p[0] + ((so && so.dx) || 0)).toFixed(1) + 'px'; el.style.top = (p[1] + ((so && so.dy) || 0)).toFixed(1) + 'px'; }
    };
  })();
  function fm(v, dp) { return v === null || v === undefined || isNaN(v) ? '·' : (+v).toFixed(dp); }
  function grp(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }

  // ---- 3D dimension lines (kit dims3d), in the frame of the lab root group U.G
  function beamBox() {
    var L = st.L, b = st.b / 1000, h = st.h / 1000;
    return { min: { x: S.X0 - L / 2 - 0.15, y: S.YS, z: S.Z0 - b / 2 }, max: { x: S.X0 + L / 2 + 0.15, y: S.YS + h, z: S.Z0 + b / 2 } };
  }
  function pierBoxes() {
    var L = st.L, dz = Math.max(0.45, st.b / 1000 + 0.2);
    return [-1, 1].map(function (sd) { var x = S.X0 + sd * L / 2; return { min: { x: x - 0.16, y: 0, z: S.Z0 - dz / 2 }, max: { x: x + 0.16, y: S.YS, z: S.Z0 + dz / 2 } }; });
  }
  var dims = K.dims3d({ camera: U.cam, overlay: layer, size: function () { return { w: 1600, h: 900 }; }, box: beamBox, parent: U.G,
    avoid: pierBoxes, dims: [], visible: false });
  K.follow(U.cam, function () { dims.update(); });
  function dimsFor(id) {
    var b = st.b / 1000, L = st.L, zf = S.Z0 + b / 2;
    // gate 3e: the span chain sits just under the soffit between the support centres; clearAvoid off, or the kit
    // pushes it outside the piers' outline, down to the ground
    if (id === 'load') return [{ id: 'L', clearAvoid: false, a: [S.X0 - L / 2, S.YS, zf], b: [S.X0 + L / 2, S.YS, zf], text: function () { return 'span ' + fm(st.L, st.L % 1 ? 2 : 0) + ' m'; } }];
    if (id === 'section') return [{ id: 'b', axis: 'z', side: 'right', text: function () { return 'b ' + st.b + ' mm'; } },
      { id: 'h', axis: 'y', side: 'left', text: function () { return 'h ' + st.h + ' mm'; } }];
    if (id === 'links') {
      var xa = S.X0 - L / 2 - 0.15 + 0.05, sv = st.sv / 1000;
      // review r2 H2: clearAvoid off, or the kit pushes the chain outside the piers' outline, down to the ground
      return [{ id: 'sv', clearAvoid: false, gap: 18, a: [xa + 3 * sv, S.YS, zf], b: [xa + 4 * sv, S.YS, zf], text: function () { return 'sv ' + st.sv + ' mm'; } }];
    }
    return [];
  }
  function failShown() { var F = S.v2 && S.v2.fail; return !!(F && F.showing && F.showing()); }
  // review r2 H2: draw() clears ui.tested, so a redraw after a Test (See inside) must not bring the dims back over a
  // failure: they hide while a failure is shown (review r3 H1: not on a pass, so the next step keeps its dims)
  function dimsOn() { return !!panel && !ui.busy && !ui.cmp && !ui.tested && !failShown() && !U.fxOn && !(intro && intro.isOpen()); }
  function refreshDims() {
    var id = curStep(); dims.set({ dims: dimsFor(id) }); dims.show(dimsOn() && dimsFor(id).length > 0);
  }

  // ---- section inset (Bending steel step): b x h, bars as dots in one bottom row, link, d, cover (owner reference 2)
  var sec = document.createElement('div'); sec.className = 'v2sec'; sec.dataset.v2kind = 'dim'; sec.dataset.v2perm = '1';
  layer.appendChild(sec);
  var NS = 'http://www.w3.org/2000/svg';
  function drawSection() {
    var show = (window.V3 || curStep() === 'bend') && !ui.cmp && !(intro && intro.isOpen()); // v3: the section drawer shows it in every step
    sec.style.display = show ? '' : 'none'; if (!show) return;
    var res = ui.res || S.compute(), B = st.b, H = st.h, k = 118 / Math.max(B, H), w = B * k, h = H * k, ox = 62, oy = 14, c = st.cover * k, l = st.ld * k;
    var W = 200, Hh = h + 52;
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', Hh); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh);
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Beam cross section');
    function add(tag, a) { var e = document.createElementNS(NS, tag); for (var q in a) e.setAttribute(q, a[q]); svg.appendChild(e); return e; }
    add('rect', { x: ox, y: oy, width: w, height: h, 'class': 'cc' });
    add('rect', { x: ox + c + l / 2, y: oy + c + l / 2, width: w - 2 * c - l, height: h - 2 * c - l, rx: 3, 'class': 'lk', 'stroke-width': Math.max(1.2, l) });
    var r = Math.max(2.2, st.dia * k / 2), span = w - 2 * c - 2 * l - 2 * r, gap = st.n > 1 ? span / (st.n - 1) : 0, yb = oy + h - c - l - r;
    for (var i = 0; i < st.n; i++) add('circle', { cx: ox + c + l + r + i * gap, cy: yb, r: r, 'class': 'br' });
    [0, 1].forEach(function (q) { add('circle', { cx: q ? ox + w - c - l - 3 : ox + c + l + 3, cy: oy + c + l + 3, r: 3, 'class': 'br' }); });
    var mid = [ox + w / 2, oy + h / 2];
    K.svgDim(svg, [ox, oy + h], [ox + w, oy + h], 'b ' + B, { away: mid, gap: 12 });
    K.svgDim(svg, [ox, oy], [ox, oy + h], 'h ' + H, { away: mid, gap: 14 });
    K.svgDim(svg, [ox + w, oy], [ox + w, yb], 'd ' + fm(res.d, 0), { away: mid, gap: 14 });
    sec.innerHTML = '<div class="k">SECTION</div>';
    sec.appendChild(svg);
    var t = document.createElement('div'); t.className = 't';
    t.textContent = st.n + ' Ø' + st.dia + ' bottom, ' + grp(res.AsProv) + ' mm² · cover ' + st.cover + ' mm';
    sec.appendChild(t);
  }

  // ---- panel steps per task (plan section 2)
  function choice(id, label, list, f) { return { id: id, label: label, type: 'choice', value: st[id], options: list.map(function (v) { return { v: v, t: f(v) }; }) }; }
  function inBars() { return choice('n', 'Number of bottom bars', [2, 3, 4, 5, 6, 7, 8], String); }
  function inDia() { return choice('dia', 'Bar size', S.DIAS, function (v) { return 'Ø' + v; }); }
  function inCover() { return choice('cover', 'Cover (c)', [25, 30, 35, 40], function (v) { return v + ' mm'; }); }
  function inLd() { return choice('ld', 'Stirrup size', S.LDIAS, function (v) { return 'Ø' + v; }); }
  function inSv() { return { id: 'sv', label: 'Stirrup spacing (sv)', unit: 'mm', min: S.LIM.sv[0], max: S.LIM.sv[1], step: S.LIM.sv[2], value: st.sv }; }
  function inB() { return { id: 'b', label: 'Width (b)', unit: 'mm', min: S.LIM.b[0], max: S.LIM.b[1], step: S.LIM.b[2], value: st.b }; }
  function inH() { return { id: 'h', label: 'Overall depth (h)', unit: 'mm', min: S.LIM.h[0], max: S.LIM.h[1], step: S.LIM.h[2], value: st.h }; }
  // the load step's controls (owner 23 Nov: the load step had none): the line loads on the beam; a change from the task's
  // values is allowed for exploring (design.js taskLoads(): the Test then says it holds, but not for this task)
  function inGk() { return { id: 'gk', label: 'Dead load (gk)', unit: 'kN/m', min: S.LIM.gk[0], max: S.LIM.gk[1], step: 1, value: st.gk }; }
  function inQk() { return { id: 'qk', label: 'Imposed load (qk)', unit: 'kN/m', min: S.LIM.qk[0], max: S.LIM.qk[1], step: 1, value: st.qk }; }
  var LINKS_GIVEN = 'stirrups in mild steel, fyv 250 N/mm² (typical, to confirm)';
  function stepsFor(ti) {
    var t42 = ti === 1, out = [];
    out.push({ id: 'load', title: 'Load', intro: 'Watch where the beam bends most and where the shear is largest.', change: [inGk(), inQk()], check: [], action: { label: 'Put the load on' }, summary: function () { return 'w ' + fm(ui.res.w, 2) + ' kN/m'; } });
    if (t42) out.push({ id: 'section', title: 'Section', intro: 'Choose the width and depth of the beam.', change: [inB(), inH(), inCover()],
      check: [{ id: 'K', label: 'Concrete at the top (K ≤ 0.156)', controls: ['h'] }], summary: function () { return st.b + ' by ' + st.h + ' mm'; } });
    out.push({ id: 'bend', title: 'Bending steel', intro: 'Choose the bottom bars that carry the tension at mid span.',
      change: t42 ? [inBars(), inDia()] : [inBars(), inDia(), inCover()],
      check: (t42 ? [{ id: 'prev', label: 'Earlier steps' }] : []).concat([{ id: 'steel', label: 'Bottom steel', controls: ['n'] }, { id: 'defl', label: 'Span/depth', controls: ['n'] }, { id: 'fit', label: 'Bars fit and steel limits', controls: ['n'] }]),
      summary: function () { return st.n + ' Ø' + st.dia; } });
    out.push({ id: 'links', title: 'Stirrups', given: LINKS_GIVEN, intro: 'Choose the stirrups that carry the shear near the supports.', change: [inLd(), inSv()],
      check: [{ id: 'prev', label: 'Earlier steps' }, { id: 'vcap', label: 'Stirrup strength', controls: ['ld'] }, { id: 'sv', label: 'Stirrup spacing', controls: ['sv'] }, { id: 'min', label: 'Minimum stirrups', controls: ['ld'] }],
      summary: function () { return 'Ø' + st.ld + ' at ' + st.sv + ' mm'; } });
    return out;
  }
  var GIVEN = ['span 7 m, loads 12 + 8 kN/m, b 275, d 450 mm, fcu 30, fy 500',
    'span 8 m, loads 15 + 10 kN/m plus own weight, fcu 30, fy 460 (typical)'];
  var INTRO = [
    { title: 'Task 43: a simply supported beam', workOn: 'A beam that spans 7 m between two supports.',
      given: 'Span 7 m, dead load 12 kN/m with its own weight, imposed load 8 kN/m, width 275 mm, effective depth 450 mm, concrete strength (fcu) 30 N/mm², steel strength (fy) 500 N/mm²',
      change: 'The bottom bars, the cover and the stirrups', clip: 's3v01' },
    { title: 'Task 42: a classroom beam', workOn: 'A classroom beam that spans 8 m and carries the slab and its finishes.',
      given: 'Span 8 m, dead load 15 kN/m plus its own weight, imposed load 10 kN/m, concrete strength (fcu) 30 N/mm² and steel strength (fy) 460 N/mm² (typical values, to confirm)',
      change: 'The width and depth, then the bottom bars and the stirrups', clip: 's3v02' }];
  var PROMPT = { load: 'Put the load on, then go to the next step', section: 'Size the beam, then test it', bend: 'Choose the bottom bars, then test', links: 'Choose the stirrups, then test' };

  // ---- check states from compute (plan section 2 result lines)
  function checksOf(res, ti) {
    var o = res.ok, ck = res.ck || {}, sh = res.sh, lk = sh.links || {}, t42 = ti === 1, c = {};
    var AP = grp(res.AsProv), AR = grp(res.fl.As_req_mm2);
    c.K = o.crush ? { ok: true, text: 'K is ' + fm(res.fl.K, 3) + ', below 0.156' } : { ok: false, text: 'K is ' + fm(res.fl.K, 3) + ', more than 0.156: the top concrete crushes.', hint: 'Make the beam deeper or wider.' };
    c.steel = !o.crush ? { ok: null, text: 'Checked once the top concrete passes' } : o.steel ? { ok: true, text: 'Bottom steel ' + AP + ' mm² is more than the ' + AR + ' mm² needed' } : { ok: false, text: 'Bottom steel ' + AP + ' mm² is less than the ' + AR + ' mm² needed.', hint: 'Add bars or use bigger bars.' };
    c.fit = !o.fit ? { ok: false, text: 'The bars do not fit in one layer.', hint: 'Use fewer or smaller bars.' } : !(o.asmin && o.asmax) ? { ok: false, text: 'The steel is below the minimum or above 4 % of the section.' } : { ok: true, text: 'The bars fit, gap ' + fm(res.clear, 0) + ' mm' };
    c.defl = o.defl ? { ok: true, text: 'Span/depth ' + fm(res.df.actual, 1) + ', ' + fm(res.df.allowable, 1) + ' allowed' } : { ok: false, text: 'Span/depth ' + fm(res.df.actual, 1) + ' is more than the ' + fm(res.df.allowable, 1) + ' allowed.', hint: t42 ? 'Add steel, or go back to Section and make the beam deeper.' : 'Add steel.' };
    c.vcap = ck.vcap !== false && ck.vmax !== false ? { ok: true, text: 'The stirrups carry ' + fm(sh.vCap_MPa, 2) + ' N/mm² against ' + fm(sh.v_MPa, 2) + ' N/mm²' } : { ok: false, text: 'The stirrups carry too little shear: ' + fm(sh.vCap_MPa, 2) + ' N/mm² against ' + fm(sh.v_MPa, 2) + ' N/mm².', hint: 'Use bigger stirrups or bring them closer.' };
    c.sv = ck.sv !== false && o.sv ? { ok: true, text: 'Stirrup spacing ' + st.sv + ' mm, 0.75d is ' + fm(sh.svMax_mm, 0) + ' mm' } : { ok: false, text: 'Stirrup spacing ' + st.sv + ' mm is more than 0.75d, ' + fm(sh.svMax_mm, 0) + ' mm.', hint: 'Bring the stirrups closer.' };
    c.min = ck.links !== false ? { ok: true, text: 'Stirrups ' + fm(lk.AsvSv_prov, 3) + ' mm² per mm, ' + fm(sh.AsvSv_req, 3) + ' needed' } : { ok: false, text: 'The stirrups are below the minimum, ' + fm(lk.AsvSv_prov, 3) + ' mm² per mm against ' + fm(sh.AsvSv_req, 3) + ' needed.', hint: 'Use bigger stirrups or bring them closer.' };
    // earlier steps (risk 1: a bigger link lowers d): the first failing earlier line with a "go back" hint
    // R1: the same order as the Test (design.js res.modes: crush, bend, defl, detail, shear)
    var bend = ['steel', 'defl', 'fit'], prev = null;
    if (curStep() === 'bend') { if (!c.K.ok) prev = { ok: false, text: c.K.text, hint: t42 ? 'Go back to Section.' : '' }; }
    else if (curStep() === 'links') {
      if (!c.K.ok) prev = { ok: false, text: c.K.text, hint: t42 ? 'Go back to Section.' : '' };
      else bend.some(function (k) { if (!c[k].ok) { prev = { ok: false, text: c[k].text, hint: 'Go back to Bending steel.' }; return true; } return false; });
    }
    c.prev = prev || { ok: true, text: 'Earlier steps still pass' };
    return c;
  }
  // R1, R5: "What you check" shows pass or fail only for the Test of this very design in this step; before it (and after
  // any change, undo or step change) every line is neutral, the counter and the list are hidden (index.html v2ui CSS)
  var CK_IDS = ['K', 'steel', 'fit', 'defl', 'vcap', 'sv', 'min', 'prev'];
  function neutral() { var c = {}; CK_IDS.forEach(function (k) { c[k] = { ok: null, text: '' }; }); return c; }
  function verdictNow() {
    var l = ui.last, p = panel && panel.step();
    return !!(l && p && p.tested && p.phase !== 'testing' && l.task === st.task && l.kstep === ui.kstep && l.snap === JSON.stringify(st));
  }
  function shownChecks(res, ti) { return verdictNow() ? checksOf(res, ti) : neutral(); }
  // S4R R1: no green tick on a failed design: while the shown Test failed, the done step lines show their number in
  // grey and a holding check loses its tick (index.html .v2fl, .v2nd)
  function paintLines() {
    if (!panel) return;
    var failed = !!(verdictNow() && ui.last && !ui.last.pass);
    panel.el.classList.toggle('v2fl', failed);
    panel.el.querySelectorAll('.v2k-sl2 > li > .v2k-line').forEach(function (b, i) {
      var g = b.querySelector('b'); if (!g) return;
      if (failed && b.classList.contains('done')) { if (g.textContent !== String(i + 1)) g.textContent = String(i + 1); b.classList.add('v2nd'); }
      else if (b.classList.contains('v2nd')) { b.classList.remove('v2nd'); if (b.classList.contains('done') && g.textContent !== '✓') g.textContent = '✓'; }
    });
  }
  var CK_OF = { crush: ['K', 'prev'], bend: ['steel', 'prev'], defl: ['defl', 'prev'], detail: ['fit', 'prev'], shearW: ['vcap'], shearS: ['sv'], shearM: ['min'] };
  function agree(failed) { // R1 self check: the first failing line is the Test's cause; a pass has no failing line
    var defs = (stepsFor(st.task)[ui.kstep] || {}).check || [], c = checksOf(ui.res || S.compute(), st.task), first = null;
    defs.some(function (d) { if (c[d.id] && c[d.id].ok === false) { first = d.id; return true; } return false; });
    var want = failed && ui.last ? CK_OF[ui.last.cause] || [] : [];
    var ok = failed ? want.indexOf(first) >= 0 : first === null && defs.every(function (d) { return c[d.id] && c[d.id].ok === true; });
    if (!ok && defs.length) console.warn('v2ui R1: panel and Test disagree', ui.last && ui.last.cause, first);
    return ok || !defs.length;
  }

  function showResult() { // R1: after a Test the result line and its counter are in view (the step list scrolls)
    var L = panel && panel.el.querySelector('.v2k-sl2'), k = L && L.querySelector('.v2k-cur .v2k-chk'); if (!k || !L.clientHeight) return;
    var lr = L.getBoundingClientRect(), kr = k.getBoundingClientRect(), z = lr.height / L.clientHeight || 1;
    if (kr.bottom > lr.bottom) L.scrollTop += Math.min((kr.bottom - lr.bottom) / z + 4, (kr.top - lr.top) / z);
  }
  // ---- panel and intro per engine step
  var panel = null, intro = null, curTask = -1, loadOn = false, testedTask = {}, eyeByUs = false;
  function curStep() { if (!panel) return null; try { return panel.step().id; } catch (e) { return null; } }
  function setPrompt(id) { var p = document.getElementById('promptT'); if (p && PROMPT[id]) p.textContent = PROMPT[id]; }
  function syncValues() {
    if (!panel) return;
    var o = { n: st.n, dia: st.dia, cover: st.cover, ld: st.ld, sv: st.sv, b: st.b, h: st.h, gk: st.gk, qk: st.qk }, moved = {};
    Object.keys(o).forEach(function (k) { var v = panel.get(k); if (v !== undefined && v !== o[k]) moved[k] = o[k]; });
    // an undo changed the design outside the panel: the kit's own path (fire) puts that step back to "Test this design"
    if (!ui.busy && Object.keys(moved).length) panel.setValues(moved, true);
    panel.setValues(o);
  }
  function loadValues() {
    if (window.V3) return; // v3: no value list in the card; w, M and V are in the formulas drawer
    var cur = panel && panel.el.querySelector('.v2k-cur'); if (!cur || curStep() !== 'load') return;
    var v = cur.querySelector('.v2s3-vals');
    if (!v) { v = document.createElement('div'); v.className = 'v2k-blk v2s3-vals'; var a = cur.querySelector('.v2k-intro'); if (a && a.nextSibling) cur.insertBefore(v, a.nextSibling); else cur.appendChild(v); }
    var r = ui.res; if (!r) return;
    var html = '<h5>What you check</h5><ul>' +
      '<li><span>Design load (w)</span><b>' + fm(r.w, 2) + ' kN/m</b></li>' +
      '<li><span>Largest moment (M)</span><b>' + fm(r.M, 1) + ' kNm</b><small>at mid span</small></li>' +
      '<li><span>Largest shear (V)</span><b>' + fm(r.V, 1) + ' kN</b><small>at the supports</small></li></ul>';
    if (v.innerHTML !== html) v.innerHTML = html;
  }
  function onStep(id, idx) {
    ui.kstep = idx;
    ui.dg = id === 'load' && loadOn;
    if (id === 'links') { if (!ui.eye) { S.eye(true); eyeByUs = true; } }
    else if (eyeByUs && ui.eye) { S.eye(false); eyeByUs = false; }
    setPrompt(id); setTimeout(function () { setPrompt(curStep()); }, 60); // after the engine's own step prompt
    S.req();
    setTimeout(function () { loadValues(); refreshDims(); drawSection(); }, 0);
  }
  async function putLoad() {
    if (ui.busy) return;
    panel.testing(); loadOn = true; ui.dg = true; ui.busy = true;
    try {
      S.say('s3v03');
      var res = ui.res || S.compute();
      U.sfx && U.sfx('thud', 0.4);
      await U.anim(900, function (t) { S.drawLoads(res, 0.05 + 0.95 * t); });
      S.drawLoads(res, 1);
    } finally { ui.busy = false; }
    panel.result(true);
  }
  function build(ti) {
    if (panel) panel.destroy();
    curTask = ti; loadOn = false;
    if (U.fxOn && U.showFx) U.showFx(false); // R5: the formulas card is closed at rest and opens with its button
    panel = K.createPanel(stage, {
      task: S.tasks[ti].name + (ti === 0 ? ': a simply supported beam' : ': a classroom beam'), given: GIVEN[ti], taskLink: true,
      links: [{ id: 'fx', label: 'Formulas' }, { id: 'compare', label: 'Compare', hidden: !testedTask[ti] }, { id: 'reset', label: 'Start again' }],
      labels: { finish: ti === 0 ? 'Next task' : 'Finish' },
      steps: stepsFor(ti),
      onChange: function (id, v) { if (st[id] !== v && !ui.busy) panel.setChecks(neutral()); if (!S.setv(id, v)) syncValues(); },
      onAction: function (id) { if (id === 'load') putLoad(); else S.test(); },
      onStep: function (id, idx) { onStep(id, idx); setTimeout(paintLines, 0); },
      onFinish: function () { var n = document.getElementById('bNext'); if (n) n.click(); },
      onTask: function () { showIntro(ti, false); },
      onLink: function (id) {
        if (id === 'fx') { U.showFx && U.showFx(!U.fxOn); setTimeout(refreshDims, 50); return; }
        if (ui.busy) return;
        if (id === 'compare') { // the state flips at once; the heavy redraw waits a moment so the click itself returns (swiftshader QA)
          ui.cmp = !ui.cmp; S.v2ui.panel.el.querySelectorAll('.v2k-links button').forEach(function (x) { if (/Compare/.test(x.textContent)) x.setAttribute('aria-pressed', String(ui.cmp)); });
          setTimeout(function () { S.req(); U.shot(S.shot(), 700); setTimeout(refreshDims, 0); }, 250);
        }
        if (id === 'reset') { U.mark(); S.preset(st.task); ui.cmp = false; ui.last = null; S.req(); build(st.task); panel.goToStep(0, true); }
      }
    });
    S.v2ui.panel = panel;
    onStep(stepsFor(ti)[0].id, 0);
  }
  async function showIntro(ti, first) {
    if (!intro || intro._ti !== ti) {
      if (intro) intro.destroy();
      var c = INTRO[ti];
      intro = K.createIntro(stage, { kicker: 'PRACTICE', title: c.title, workOn: c.workOn, task: 'design', given: c.given, change: c.change,
        success: 'Every check passes and the beam holds when you test it.', signer: document.body.classList.contains('sg'),
        clip: { key: c.clip, text: S.lines[c.clip] }, say: function (k) { return S.say(k); } });
      intro._ti = ti;
    }
    if (panel) panel.show(false);
    refreshDims(); drawSection();
    await intro.show();
    if (panel) panel.show(true);
    refreshDims(); drawSection();
  }
  // v3 (SPEC 1): the one line after Test in the instruction card, from the same source as the Test and the checks (R1):
  // the last Test of this very design in this step; the Load step says what the loads did once they are on
  function result() {
    if (!panel || ui.busy) return null;
    if (curStep() === 'load') return loadOn ? { ok: true, text: 'It bends most at mid span. The shear is largest at the supports.' } : null;
    var l = ui.last; if (!l || l.task !== st.task || l.kstep !== ui.kstep || l.snap !== JSON.stringify(st)) return null;
    if (l.pass) return { ok: true, text: !l.last ? 'This step passes. Press Next.' : S.givenOk() ? 'The beam holds. Every check passes.' : 'It holds, but not with the given loads.' };
    var c = checksOf(ui.res || S.compute(), st.task), k = (CK_OF[l.cause] || [])[0], h = k && c[k] && c[k].hint, ca = S.CAUSE[l.cause];
    return { ok: false, text: (ca ? ca[0] : 'It fails') + '.' + (h ? ' ' + h : '') };
  }
  S.v2ui = { mount: layer, panel: null, dims: function () { dims.update(); return dimsList(); }, overlays: function () { return []; }, intro: function () { return intro; },
    build: build, showIntro: showIntro, putLoad: function () { return putLoad(); }, result: result };

  // v3: no practice intro card (the instruction card says what to do); Imani still says the task's line
  function enterTask(ti) { build(ti); if (window.V3) S.say(INTRO[ti].clip); else showIntro(ti, true); }
  S.on('enter', enterTask);
  S.on('draw', function (res) {
    if (!panel || curTask !== st.task) return;
    syncValues();
    panel.setChecks(shownChecks(res, st.task)); paintLines();
    loadValues(); refreshDims(); drawSection();
  });
  S.on('testStart', function () { if (panel && curStep() !== 'load') panel.testing(); dims.show(false); tags.clear(); });
  S.on('testEnd', function (res, failed) {
    if (!panel) return;
    if (curStep() !== 'load') { panel.result(!failed); panel.setChecks(shownChecks(ui.res || S.compute(), st.task)); S.v2ui.agree = agree(failed); paintLines(); showResult(); }
    testedTask[st.task] = true; panel.showLink('compare', true);
    if (!failed && ui.kstep !== null && ui.kstep < S.KSTEPS[st.task].length - 1) setPrompt('next');
  });

  // ---- change tags on the dimension lines, the soffit or the inset (plan section 6)
  function proj(x, y, z) {
    var v = new R.Vector3(x, y, z); if (U.G) { U.G.updateMatrixWorld(); U.G.localToWorld(v); }
    U.cam.updateMatrixWorld(); v.project(U.cam); return [(v.x + 1) / 2 * 1600, (1 - v.y) / 2 * 900];
  }
  function secAt(dy) { return function () { var r = sec.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / 1600; return [(r.left - s.left) / k + 100, (r.top - s.top) / k + dy]; }; }
  function underBeam() { // a point 34 px under the lowest projected soffit corner (the tag sits just above it): clear of the beam
    var x0 = S.X0 - st.L / 2 - 0.15, x1 = S.X0 + st.L / 2 + 0.15, zb = st.b / 2000, ys = [];
    [x0, S.X0, x1].forEach(function (x) { [-zb, zb].forEach(function (z) { ys.push(proj(x, S.YS, S.Z0 + z)[1]); }); });
    return [proj(S.X0 - st.L / 4, S.YS, S.Z0 + zb)[0], Math.max.apply(0, ys) + 34];
  }
  S.on('change', function (key, v) {
    var res = S.compute(), id = curStep();
    if (key === 'b' || key === 'h') { // beside the beam, under its soffit left of mid span (never on the dimension value)
      tags.show('bh', underBeam, (key === 'b' ? 'b ' + st.b : 'h ' + st.h) + ' mm', {}); return;
    }
    if (key === 'n' || key === 'dia') {
      var txt = st.n + ' Ø' + st.dia + ', ' + grp(res.AsProv) + ' mm²';
      tags.show('bars', function () { return proj(S.X0, S.YS - 0.12, S.Z0 + st.b / 2000); }, txt, {}); return;
    }
    if (key === 'cover') { tags.show('cover', id === 'bend' && !window.V3 ? secAt(-6) : function () { return proj(S.X0 - st.L / 4, S.YS - 0.12, S.Z0 + st.b / 2000); }, 'cover ' + st.cover + ' mm', {}); return; }
    if (key === 'ld' || key === 'sv') { tags.show('sv', function () { return dims.anchor('sv') || proj(S.X0 - st.L / 2 + 0.4, S.YS - 0.12, S.Z0 + st.b / 2000); }, 'Ø' + st.ld + ' at ' + st.sv + ' mm', { cls: dims.anchor('sv') ? 'at' : '' }); }
  });
  PROMPT.next = 'This step passes: press Next step';

  // ---- QA view of the dimension lines (v2qa.js dims()): the kit svg's text nodes with their rects
  function dimsList() {
    var c = document.getElementById('cv').getBoundingClientRect(), out = [];
    layer.querySelectorAll('svg.v2k-dims text').forEach(function (t) {
      var r = t.getBoundingClientRect(); if (!r.width) return;
      out.push({ text: t.textContent, rect: { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height } });
    });
    return out;
  }
  // the step entered before this file loaded (design.js runs U.runSteps after U.start, so usually none yet)
  if (window.__live && U.idx >= 0 && !panel) enterTask(st.task);
})();

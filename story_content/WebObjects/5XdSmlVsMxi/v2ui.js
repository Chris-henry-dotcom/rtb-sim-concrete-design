/* BDCBD501 S5 soil and footing lab v2: the mount point for the panel, the practice intro, the dimension lines, the
   section inset and the transient value readouts (V2-03, V2-04, V2-05, V2-07). Seam file (fix/BRIEF-v2-cdlab.md
   section 3), with its CSS block in index.html between the v2ui start and end markers. Uses window.__S5 and sim3's kit
   window.V2Kit (v2kit/, copied from fix/v2kit; never edit the copy). Same structure as the S4 pattern's v2ui.js.
   - panel (kit createPanel): "What you change" / "What you check", one step on screen: Size (B), Thickness (h),
     Bottom bars (bar size, spacing, cover). The building load and the soil are givens (text, not controls). It drives
     design.js through the same state and redraw as the old panel (#dl stays in the page, hidden, for its handlers);
   - practice intro card (kit createIntro) before each task, reopened by the panel's Task link;
   - dimension lines (kit dims3d) beside OUR footing: width B under it, thickness h at its side, drawing style;
   - section inset: a vertical section through the pad (B by h, bottom bars as dots at the spacing, cover, d);
   - change tag (kit createChangeTags): a value shows only while it changes, beside the footing, then fades.
   Without V2Kit the old panel stays and nothing here runs. */
(function () {
  'use strict';
  var S = window.__S5; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit/v2kit.js missing, the old panel stays'); return; }
  var U = S.U, R = S.R, st = S.st, sui = S.ui, KU = K.util, FB = S.FB;
  var stage = document.getElementById('stage');
  document.body.classList.add('v2k-on');
  S.X.declutter = true;

  // ---- layer over the 3D view (no pointer events): dimension lines, section inset, change tags
  var m = document.createElement('div'); m.id = 'v2ui';
  stage.appendChild(m);
  var tags = K.createChangeTags(m);
  (function () { // place a new tag at once (the kit positions it on its next animation frame; until then it sat at 0, 0)
    var show0 = tags.show;
    tags.show = function (id, at, text, so) {
      show0.call(tags, id, at, text, so);
      var p = typeof at === 'function' ? at() : at, els = m.querySelectorAll('.v2k-tag'), el = null;
      for (var i = 0; i < els.length; i++) if (els[i].style.display === 'block' && els[i].textContent === text) el = els[i];
      if (p && el) { el.style.left = (p[0] + ((so && so.dx) || 0)).toFixed(1) + 'px'; el.style.top = (p[1] + ((so && so.dy) || 0)).toFixed(1) + 'px'; }
    };
  })();
  function mm(v) { return KU.group(v, 0, 'mm'); }
  function kN(v) { return KU.group(Math.round(v), 0, 'kN'); }
  function kPa(v) { return KU.group(Math.round(v), 0, 'kN/m²'); }
  function metres(v) { return KU.fmt(v, 2, 'm'); }

  // ---- dimension lines: kit dims3d on OUR pad (world box; the pad moves only during a failure event)
  function padBox() {
    var B = st.B, h = st.h / 1000;
    return { min: { x: -B / 2, y: FB, z: -B / 2 }, max: { x: B / 2, y: FB + h, z: B / 2 } };
  }
  var dims = K.dims3d({ THREE: R, camera: U.cam, overlay: m, size: function () { return { w: 1600, h: 900 }; }, box: padBox,
    dims: [{ id: 'B', axis: 'x', text: function () { return 'B ' + metres(st.B); } },
      { id: 'h', axis: 'y', side: 'left', text: function () { return 'h ' + mm(st.h); } }] });
  var dimsOn = true;
  function tagDims() { dims.svg.querySelectorAll('text').forEach(function (t) { t.dataset.v2kind = 'dim'; t.dataset.v2perm = '1'; }); }
  function updDims() { dims.update(); tagDims(); }
  K.follow(U.cam, updDims);

  // ---- section inset: a vertical section through the pad, as in the drawing schedule
  var sec = document.createElement('div'); sec.className = 'v2sec'; sec.dataset.v2kind = 'dim'; sec.dataset.v2perm = '1';
  sec.innerHTML = '<div class="k">SECTION THROUGH THE FOOTING</div><svg viewBox="0 0 200 120" width="200" height="120"></svg><div class="t"></div>';
  m.appendChild(sec);
  var secSvg = sec.querySelector('svg'), secT = sec.querySelector('.t');
  function drawSection() {
    var res = sui.res || S.compute(), B = st.B, h = st.h / 1000, c = S.task().col / 1000, cv = st.cover / 1000, phi = st.dia / 1000;
    var W = 168, k = W / B, x0 = 16, hp = Math.max(18, h * k), y0 = 112 - hp, cw = Math.max(8, c * k);
    var n = res.mesh ? res.mesh.nX.n : 2, eff = B - 2 * cv, sp = n > 1 ? eff / (n - 1) : 0, r = Math.max(1.6, phi * k / 2 * 2);
    var dots = '', i;
    for (i = 0; i < n; i++) dots += '<circle cx="' + (x0 + (cv + i * sp) * k).toFixed(1) + '" cy="' + (112 - Math.max(3.5, cv * k) - r).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#3b3f44"/>';
    var yBar = 112 - Math.max(3.5, cv * k) - r * 2 - 1.4;
    secSvg.innerHTML =
      '<rect x="' + (100 - cw / 2) + '" y="0" width="' + cw + '" height="' + (y0 + 1) + '" fill="#d9d6d0" stroke="#6b7280" stroke-width="1"/>' +
      '<rect x="' + x0 + '" y="' + y0 + '" width="' + W + '" height="' + hp + '" fill="#e7e4de" stroke="#374151" stroke-width="1.2"/>' +
      '<line x1="' + (x0 + cv * k) + '" y1="' + yBar + '" x2="' + (x0 + W - cv * k) + '" y2="' + yBar + '" stroke="#3b3f44" stroke-width="' + Math.max(1.2, r * 0.9).toFixed(1) + '"/>' +
      dots;
    secT.textContent = 'Y' + st.dia + ' at ' + st.s + ' mm each way, cover ' + st.cover + ' mm, d ' + Math.round(res.r.d_mm) + ' mm';
  }

  // ---- panel: three steps, the same for both tasks
  var CTL = {
    B: { id: 'B', label: 'Footing width (B)', unit: 'm', min: S.LIM.B[0], max: S.LIM.B[1], step: S.LIM.B[2], dp: 2 },
    h: { id: 'h', label: 'Footing thickness (h)', unit: 'mm', min: S.LIM.h[0], max: S.LIM.h[1], step: S.LIM.h[2] },
    dia: { id: 'dia', label: 'Bar size', type: 'choice', options: S.DIAS.map(function (d) { return { v: d, t: 'Y' + d }; }) },
    s: { id: 's', label: 'Bar spacing', type: 'choice', options: S.SPACINGS.map(function (v) { return { v: v, t: v + ' mm' }; }) },
    cover: { id: 'cover', label: 'Cover', unit: 'mm', min: S.LIM.cover[0], max: S.LIM.cover[1], step: S.LIM.cover[2] }
  };
  function ctl(id) { var c = {}, d = CTL[id]; for (var k in d) c[k] = d[k]; c.value = st[id]; return c; }
  function fromSt() { var o = {}; Object.keys(CTL).forEach(function (k) { o[k] = st[k]; }); return o; }
  var CK = {
    soil: { id: 'soil', label: 'Soil pressure', controls: ['B'] },
    face: { id: 'face', label: 'Shear at the column face', controls: ['h'] },
    punch: { id: 'punch', label: 'Punching at 1.5d', controls: ['h'] },
    shear: { id: 'shear', label: 'Shear across the width', controls: ['h'] },
    steel: { id: 'steel', label: 'Bottom steel', controls: ['dia', 's'] },
    spacing: { id: 'spacing', label: 'Bar spacing rules', controls: ['s'] }
  };
  var STEPS = [
    { id: 'size', title: 'Size', intro: 'A wider footing spreads the load over more soil.', change: ['B'], check: ['soil'] },
    { id: 'thick', title: 'Thickness', intro: 'A thicker footing stops the column punching through it.', change: ['h'], check: ['soil', 'face', 'punch', 'shear'] },
    { id: 'bars', title: 'Bottom bars', intro: 'The bars at the bottom carry the bending under the column.', change: ['dia', 's', 'cover'], check: ['soil', 'face', 'punch', 'shear', 'steel', 'spacing'] }];
  var SUM = {
    size: function (v) { return 'B ' + v.B.toFixed(2) + ' m'; },
    thick: function (v) { return 'h ' + v.h + ' mm'; },
    bars: function (v) { return 'Y' + v.dia + ' at ' + v.s + ' mm, cover ' + v.cover + ' mm'; }
  };
  // S4R R5 (copied for S5): before Test the checks show the live values in neutral words ("vs"), no pass or fail
  function tested() { return !!(S.testedNow && S.testedNow()); }
  var NEUT = {
    soil: function (r, res) { return 'Soil pressure ' + kPa(r.qreal_kPa) + ' vs safe ' + kPa(res.qa) + '.'; },
    face: function (r) { return 'Shear at the column face ' + KU.fmt(r.v0_MPa, 2, 'N/mm²') + ' vs limit ' + KU.fmt(r.v0Limit_MPa, 2, 'N/mm²') + '.'; },
    punch: function (r, res) { return 'Punching at 1.5d ' + KU.fmt(r.v1_MPa, 2, 'N/mm²') + ' vs vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.'; },
    shear: function (r, res) { return 'Shear across the width ' + (r.vShear_MPa == null ? '' : KU.fmt(r.vShear_MPa, 2, 'N/mm²') + ' ') + 'vs vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.'; },
    steel: function (r, res) { return 'Bottom steel ' + KU.group(res.AsProv, 0, 'mm²') + ' per metre vs ' + KU.group(r.As_design_mm2PerM || 0, 0, 'mm²') + ' needed.'; },
    spacing: function (r, res) { return 'Bars at ' + st.s + ' mm, rule: clear gap 75 mm, at most ' + mm(res.maxS) + ' apart.'; }
  };
  function checks(res) {
    var c = checks0(res); if (tested()) return c;
    var o = {}; Object.keys(c).forEach(function (k) { o[k] = { ok: null, text: NEUT[k](res.r, res) }; });
    return o;
  }
  function checks0(res) {
    var o = res.ok, r = res.r, out = {};
    out.soil = o.bearing ? { ok: true, text: 'The soil pressure ' + kPa(r.qreal_kPa) + ' is below the safe ' + kPa(res.qa) + '.' }
      : { ok: false, text: 'The soil pressure ' + kPa(r.qreal_kPa) + ' is more than the safe ' + kPa(res.qa) + '.', hint: 'Make the footing wider.' };
    out.face = o.v0 ? { ok: true, text: 'Shear at the column face ' + KU.fmt(r.v0_MPa, 2, 'N/mm²') + ' is below the limit ' + KU.fmt(r.v0Limit_MPa, 2, 'N/mm²') + '.' }
      : { ok: false, text: 'Shear at the column face ' + KU.fmt(r.v0_MPa, 2, 'N/mm²') + ' is more than the limit ' + KU.fmt(r.v0Limit_MPa, 2, 'N/mm²') + '.', hint: 'Make the footing thicker.' };
    out.punch = o.punch ? { ok: true, text: 'Punching at 1.5d: ' + KU.fmt(r.v1_MPa, 2, 'N/mm²') + ' is below vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.' }
      : { ok: false, text: 'Punching at 1.5d: ' + KU.fmt(r.v1_MPa, 2, 'N/mm²') + ' is more than vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.', hint: 'Make the footing thicker.' };
    out.shear = o.shear ? { ok: true, text: 'Shear across the width at d is below vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.' }
      : { ok: false, text: 'Shear across the width at d is more than vc ' + KU.fmt(res.vc, 2, 'N/mm²') + '.', hint: 'Make the footing thicker, or add bottom steel.' };
    var need = r.As_design_mm2PerM;
    out.steel = o.steel && o.k ? { ok: true, text: 'Bottom steel ' + KU.group(res.AsProv, 0, 'mm²') + ' per metre is more than the ' + KU.group(need, 0, 'mm²') + ' needed.' }
      : { ok: false, text: !o.k ? 'The footing is too thin for the bending.' : 'Bottom steel ' + KU.group(res.AsProv, 0, 'mm²') + ' per metre is less than the ' + KU.group(need || 0, 0, 'mm²') + ' needed.',
        hint: !o.k ? 'Make the footing thicker.' : 'Use bigger bars or bring them closer.' };
    out.spacing = o.spacing ? { ok: true, text: 'Bars at ' + st.s + ' mm keep a clear gap of 75 mm and are at most ' + mm(res.maxS) + ' apart.' }
      : { ok: false, text: 'Bars at ' + st.s + ' mm break a spacing rule: clear gap at least 75 mm, at most ' + mm(res.maxS) + ' apart.', hint: 'Change the bar spacing.' };
    return out;
  }
  // a step tests only its own checks (design.js asks through S.X.scope during a Test)
  var MODES = { size: ['bear'], thick: ['bear', 'punch', 'shear'], bars: null };
  S.X.scope = function (res) {
    var sid = panel && panel.step() ? panel.step().id : 'bars', ms = MODES[sid];
    if (!ms) return null;
    var m = ms.indexOf(res.mode) >= 0 ? res.mode : null;
    if (!m && res.mode && ms.indexOf('bear') >= 0 && !res.ok.bearing) m = 'bear';
    return { mode: m, partial: !m, text: sid === 'size' ? 'The soil carries the footing. Next: its thickness.' : 'The footing carries the column without punching or shear. Next: the bottom bars.' };
  };
  function stepPass(id, res) {
    var o = res.ok;
    if (id === 'size') return o.bearing;
    if (id === 'thick') return o.bearing && o.v0 && o.punch && o.shear;
    return res.pass && S.loadsOk();
  }

  var panel = null, intro = null, curTask = -1, quiet = false;
  function givenLine(t) {
    var T = S.tasks[t];
    return 'Column ' + T.col + ' by ' + T.col + ' mm, ' + kN(T.n * T.gk) + ' dead, ' + kN(T.n * T.qk) + ' imposed, safe bearing 200 kN/m², fcu ' + T.fcu;
  }
  function introFor(t) {
    if (t === 0) return { title: 'Worked example: the footing under our column', workOn: 'the pad footing under our ground floor column, in the ground.',
      task: 'Check a given design: test it step by step', given: ['220 by 220 mm column', '591 kN dead and 225 kN imposed', 'soil safe bearing 200 kN/m²', 'fcu 37, fy 460', 'footing and soil 10 % of the load'],
      change: 'the footing width, its thickness and its bottom bars.',
      success: 'the soil pressure stays below 200 kN/m² and the footing passes punching, shear and bending when you test it.' };
    return { title: 'Task 55: design the footing', workOn: 'the pad footing under a 400 mm square column.',
      task: 'design', given: ['1000 kN dead', '350 kN imposed', 'soil safe bearing 200 kN/m²', 'fcu 35, fy 460'],
      change: 'the width first, then the thickness, then the bottom bars.',
      success: 'every check passes when you test it. The lab also checks shear at the column face, shear across the width and bending.' };
  }
  function build(t) {
    curTask = t;
    if (panel) panel.destroy();
    panel = K.createPanel(stage, {
      task: S.tasks[t].name, given: givenLine(t), taskLink: true,
      links: [{ id: 'compare', label: 'Compare with a correct design' }],
      steps: STEPS.map(function (d) { return { id: d.id, title: d.title, intro: d.intro, change: d.change.map(ctl), check: d.check.map(function (i) { return CK[i]; }), summary: function () { return SUM[d.id](fromSt()); } }; }), // S4P LOW-1: the lab's state
      onChange: onChange, onAction: function () { S.test(); }, onTask: function () { openIntro(); },
      onClamp: function (id, v, which, text) { tags.show(id, tagAt(), text, { cls: 'at' }); markTags(); },
      onLink: function (id) { if (id === 'compare') { var k = document.getElementById('dlK'); if (k) k.click(); compareOn(!!sui.tested); } },
      onFinish: function () { var n = document.getElementById('bNext'); if (n && !n.disabled) n.click(); }
    });
    panel.el.dataset.qaUi = '1'; panel.el.id = 'v2kPanel';
    keepMarks(panel.el);
    new MutationObserver(function () { paintLines(); }).observe(panel.el.querySelector('.v2k-sl2'), { childList: true, subtree: true });
    if (intro) intro.destroy();
    var I = introFor(t);
    intro = K.createIntro(stage, { kicker: 'PRACTICE', title: I.title, workOn: I.workOn, task: I.task, given: I.given, change: I.change,
      success: I.success, signer: document.body.classList.contains('sg') });
    intro.el.dataset.qaUi = '1'; intro.el.id = 'v2kIntro';
    fit();
  }
  function onChange(id, v) {
    if (quiet) return;
    if (sui.busy) { quiet = true; panel.setValues(fromSt()); quiet = false; return; }
    U.mark();
    st[id] = v;
    S.req();
    pendingTag = id;
  }

  // ---- change tag: beside the footing (right of the pad, at mid thickness)
  function proj(x, y, z) { U.cam.updateMatrixWorld(); var p = new R.Vector3(x, y, z).project(U.cam); return [(p.x + 1) / 2 * 1600, (1 - p.y) / 2 * 900]; }
  function tagAt() { return function () { var p = proj(st.B / 2, FB + st.h / 2000, st.B / 2); return [p[0] + 90, p[1]]; }; }
  function tagText(id) {
    var res = sui.res;
    switch (id) {
      case 'B': return 'B ' + metres(st.B) + (res ? ', soil ' + kPa(res.r.qreal_kPa) : '');
      case 'h': return 'h ' + mm(st.h) + (res ? ', d ' + mm(res.r.d_mm) : '');
      case 'dia': case 's': return 'Y' + st.dia + ' at ' + mm(st.s);
      case 'cover': return 'cover ' + mm(st.cover);
      case 'n': case 'gk': case 'qk': return res ? 'load ' + kN(res.r.N_kN) : '';
    }
    return '';
  }
  var pendingTag = null;
  function markTags() { m.querySelectorAll('.v2k-tag').forEach(function (e) { e.dataset.v2kind = 'value'; e.dataset.v2perm = '0'; }); }
  S.on('change', function (key) { if (!quiet) pendingTag = key; });

  function compareOn(on) {
    var b = [].filter.call(panel.el.querySelectorAll('.v2k-links button'), function (x) { return /Compare/.test(x.textContent); })[0];
    if (!b) return; b.disabled = !on; b.title = on ? '' : 'Test your design first, then compare';
    b.setAttribute('aria-pressed', sui.cmp ? 'true' : 'false'); // a toggle: its state shows (and reads aloud) at once
  }
  // R1 (ORDER 22:31Z): no green tick on a design that fails: a done step line whose own checks fail now shows its
  // step number, grey (S4R pattern); the kit redraws its lines on a step change, so this runs after every redraw too
  // S4R R1 (review HIGH-2): while the last Test failed, or the design is untested, every done line shows its grey step
  // number (no green tick), the counter hides before Test (CSS #v2kPanel.v2nt) and the summaries follow the lab's
  // state on every redraw (panel, old #dl, __v2.set, undo, redo, reset, preset, task entry)
  function paintLines() {
    if (!panel) return;
    var T = tested(), L = sui.last, failed = !!(T && L && !L.pass), v = fromSt();
    panel.el.classList.toggle('v2nt', !T); panel.el.classList.toggle('v2fl', failed);
    // gate 9a: the kit's screen reader line keeps the last Test's words; an untested design announces no verdict
    if (!T) { var sr = panel.el.querySelector('.v2k-sr'); if (sr && sr.textContent && !/Not tested/.test(sr.textContent)) sr.textContent = ''; }
    panel.el.querySelectorAll('.v2k-sl2 > li > .v2k-line').forEach(function (b, i) {
      var sm = b.querySelector('i'), d = STEPS[i];
      if (sm && d) { var tx = SUM[d.id](v); if (sm.textContent !== tx) { sm.textContent = tx; b.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + d.title + ', done, ' + tx + '. Open it again'); } }
      var g = b.querySelector('b'); if (!g || !STEPS[i]) return;
      var bad = b.classList.contains('done') && (!T || failed);
      if (bad) { if (g.textContent !== String(i + 1)) g.textContent = String(i + 1); if (!b.classList.contains('v2nd')) b.classList.add('v2nd'); }
      else if (b.classList.contains('v2nd')) { b.classList.remove('v2nd'); if (b.classList.contains('done') && g.textContent !== '✓') g.textContent = '✓'; }
    });
  }
  function onDraw(res) {
    if (st.task !== curTask) build(st.task);
    // fire: a change made outside the panel (undo, reset, QA) also returns the step to "Test this design"
    quiet = true; panel.setValues(fromSt(), !sui.busy); quiet = false;
    panel.setChecks(checks(res));
    compareOn(!!sui.tested);
    paintLines();
    drawSection(); updDims();
    if (pendingTag) {
      var txt = tagText(pendingTag);
      if (txt) { tags.show('v', tagAt(), txt, { cls: 'v2side' }); markTags(); }
      pendingTag = null;
    }
  }
  S.on('draw', onDraw);
  S.on('testStart', function () { if (panel) panel.testing(); tags.clear(); });
  S.on('testEnd', function () {
    if (!panel) return;
    sui.tested = true;
    var res = sui.res || S.compute();
    panel.setChecks(checks(res));
    panel.result(stepPass(panel.step().id, res));
    compareOn(true);
    paintLines();
    // review MED-5: the result line and the counter come into view after a Test (step 3 is taller than the panel)
    var L = panel.el.querySelector('.v2k-sl2'), rs = panel.el.querySelector('.v2k-res'), cn = panel.el.querySelector('.v2k-cnt');
    if (L && rs) { var lr = L.getBoundingClientRect(), k = lr.height / (L.clientHeight || lr.height || 1), b = (cn || rs).getBoundingClientRect();
      if (b.bottom > lr.bottom) L.scrollTop += (b.bottom - lr.bottom) / (k || 1) + 6; }
  });

  // ---- intro: before each task (after the course's Start), and from the panel's Task link
  var introIdx = -1;
  function openIntro() {
    if (window.V3 || !intro || intro.isOpen()) return; // v3: no practice intro card (SPEC 1: one sentence in the instruction card)
    panel.show(false); updVis();
    intro.show().then(function () { panel.show(true); updVis(); });
  }
  // The panel redraws its step list on every step change. Stable ids and, for a QA walker that marked the controls
  // (data-qa-*), the same marks on the redrawn controls, keyed by their place in the panel (S4 pattern). No effect on the trainee.
  function ctlKey(e) {
    var li = e.closest('.v2k-sl2 > li'), lis = li ? [].indexOf.call(li.parentNode.children, li) : -1;
    var row = e.closest('.v2k-in'), lab = row && row.querySelector('.v2k-lb');
    var sib = e.parentNode ? [].indexOf.call(e.parentNode.querySelectorAll(e.tagName), e) : 0;
    return [lis, (e.className || '').toString().split(' ')[0], lab ? lab.textContent : '', e.tagName, e.type || '', sib].join('|');
  }
  function keepMarks(root) {
    var marks = {};
    function idsFor() {
      var c = root.querySelector('.v2k-cnt'), a = root.querySelector('.v2k-all'), r = root.querySelector('.v2k-res');
      if (c) c.id = 'v2kCnt'; if (a) a.id = 'v2kAll'; if (r) r.id = 'v2kRes';
    }
    new MutationObserver(function (ms) {
      ms.forEach(function (mu) {
        if (mu.type === 'attributes') { var n = mu.attributeName, t = mu.target; if (t.getAttribute(n) !== null) { var k = ctlKey(t); (marks[k] = marks[k] || {})[n] = t.getAttribute(n); } return; }
      });
      idsFor();
      root.querySelectorAll('button,input,output,[role]').forEach(function (e) {
        var mk = marks[ctlKey(e)]; if (!mk) return;
        for (var n in mk) if (e.getAttribute(n) === null) e.setAttribute(n, mk[n]);
      });
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-qa-i'] });
    idsFor();
  }
  function closeIntro() { if (intro && intro.isOpen()) { var b = intro.el.querySelector('.v2k-start'); if (b) b.click(); } }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && intro && intro.isOpen()) closeIntro(); });

  // ---- visibility: dimension lines and the inset hide during the load test, Compare, a failure and the intro
  function updVis() {
    var on = !sui.busy && !sui.cmp && !sui.v2failed && !(intro && intro.isOpen());
    if (on !== dimsOn) { dimsOn = on; dims.show(on); tagDims(); }
    sec.style.display = !sui.cmp && !sui.v2failed && !(intro && intro.isOpen()) ? '' : 'none';
  }
  function fit() { if (window.V3) return; var r = stage.getBoundingClientRect(); if (panel && r.width) panel.fit(r.width / 1600); } // v3: the card has its own layout
  window.addEventListener('resize', fit);
  function loop() {
    try {
      if (window.__live && typeof U.idx === 'number' && U.idx !== introIdx) { introIdx = U.idx; if (st.task === U.idx) openIntro(); else introIdx = -1; }
      updVis();
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  build(st.task); onDraw(sui.res || S.compute()); requestAnimationFrame(loop);

  // ---- QA: a QA call acts as the trainee pressing Start on the intro card first
  window.addEventListener('load', function () {
    var V = window.__v2; if (!V) return;
    Object.keys(V).forEach(function (k) {
      var f = V[k]; if (typeof f !== 'function' || k === 'state' || k === 'cam') return;
      V[k] = function () { closeIntro(); return f.apply(V, arguments); };
    });
  });

  function rectOf(n) { var c = document.getElementById('cv').getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function client(p) { var c = document.getElementById('cv').getBoundingClientRect(), k = c.width / 1600; return { x: p[0] * k, y: p[1] * k }; }
  function dimLineOf(g) {
    var p = g.querySelector('path'); if (!p) return null;
    var n = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    return n.length >= 12 ? [[n[8], n[9]], [n[10], n[11]]] : null;
  }
  // v3 (R1): the one line after Test in the instruction card, from the last Test of THIS design (ui.last), the same
  // source as the checks; null while untested (R5). A failure that belongs to an earlier step says where to fix it.
  var FAILW = { bear: 'The soil gave way under the footing.', punch: 'The column punched through the footing.',
    shear: 'The footing cracked in shear.', bend: 'The footing bent under the column.' };
  var OKW = { size: 'The soil carries this footing.', thick: 'The column cannot punch through it.', bars: 'The footing holds.' };
  var OWN = { bear: 0, punch: 1, shear: 1, bend: 2 }, FIX = ['Make it wider in Step 1.', 'Make it thicker in Step 2.', 'Change the bars in Step 3.'];
  function testCheck() {
    var L = sui.last; if (!L || !tested()) return null;
    var sid = panel && panel.step() ? panel.step().id : 'bars', si = STEPS.map(function (d) { return d.id; }).indexOf(sid);
    if (L.pass) return { ok: true, text: OKW[sid] || OKW.bars };
    if (!L.mode) return { ok: false, text: 'The bar spacing breaks a rule. Change the bar spacing.' };
    var o = OWN[L.mode];
    return { ok: false, text: (FAILW[L.mode] || 'The footing failed the test.') + (o != null && o !== si ? ' ' + FIX[o] : '') };
  }
  S.v2ui = {
    mount: m, closeIntro: closeIntro, result: testCheck,
    panel: function () { return panel; }, intro: function () { return intro; }, dimsKit: dims,
    dims: function () {
      updVis(); if (!dimsOn) return [];
      updDims();
      var out = [];
      [['B', 'w', st.B * 1000], ['h', 'h', st.h]].forEach(function (d) {
        var g = dims.svg.querySelector('g[data-dim="' + d[0] + '"]'), t = g && g.querySelector('text'), L = g && dimLineOf(g);
        if (!t || !L) return;
        out.push({ axis: d[1], value: d[2], text: t.textContent, rect: rectOf(t), extA: client(L[0]), extB: client(L[1]) });
      });
      return out;
    }
  };
})();

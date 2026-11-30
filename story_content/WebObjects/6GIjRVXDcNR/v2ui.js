/* BDCBD501 S4 column lab v2: the mount point for the panel, the practice intro, the dimension lines and the transient
   value readouts (V2-03, V2-04, V2-05, V2-07). Seam file (fix/BRIEF-v2-cdlab.md section 3): the ONLY file the adoption
   item edits, with its CSS block in index.html between the v2ui start and end markers. Uses window.__S4 and sim3's kit
   window.V2Kit (v2kit/, copied by fix/v2kit/sync.sh; never edit the copy).
   - panel (kit createPanel): "What you change" / "What you check", one step on screen, at most 4 controls per step,
     plain words; it drives design.js through the same state and redraw as the old panel (#dl stays in the page,
     hidden, so its handlers and the QA hooks keep working);
   - practice intro card (kit createIntro) before each task, reopened by the panel's Task link;
   - dimension lines (kit dims3d) beside OUR column: width b under it, clear height on its left, drawing style;
   - section inset (kit sectionSVG): b by h, bars as dots, link, its own dimension lines, like the owner's schedule;
   - change tag (kit createChangeTags): a value shows only while it changes, beside the column, then fades.
   Without V2Kit (kit missing) the old panel stays and nothing here runs. */
(function () {
  'use strict';
  var S = window.__S4; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit/v2kit.js missing, the old panel stays'); return; }
  var U = S.U, R = S.R, st = S.st, sui = S.ui, KU = K.util;
  var stage = document.getElementById('stage');
  document.body.classList.add('v2k-on');

  // ---- layer over the 3D view (no pointer events): dimension lines, section inset, change tags
  var m = document.createElement('div'); m.id = 'v2ui';
  stage.appendChild(m);
  var tags = K.createChangeTags(m);
  (function () { // gate 2f: place a new tag at once (the kit positions it on its next animation frame; until then it sat at 0, 0)
    var show0 = tags.show;
    tags.show = function (id, at, text, so) {
      show0.call(tags, id, at, text, so);
      var p = typeof at === 'function' ? at() : at, els = m.querySelectorAll('.v2k-tag'), el = null;
      for (var i = 0; i < els.length; i++) if (els[i].style.display === 'block' && els[i].textContent === text) el = els[i];
      if (p && el) { el.style.left = (p[0] + ((so && so.dx) || 0)).toFixed(1) + 'px'; el.style.top = (p[1] + ((so && so.dy) || 0)).toFixed(1) + 'px'; }
    };
  })();

  function mm(v) { return KU.group(v, 0, 'mm'); }
  function metres(v) { return KU.fmt(v / 1000, 1, 'm'); }
  function kN(v) { return KU.group(Math.round(v), 0, 'kN'); }

  // ---- dimension lines: kit dims3d on OUR column (the member only, not its context)
  function colBox() {
    var A = S.col(); if (!A) return null;
    var x = A.g.position.x, hb = A.b / 2, hh = A.h / 2;
    return { min: { x: x - hb, y: A.y0, z: -hh }, max: { x: x + hb, y: A.top, z: hh } };
  }
  var dims = K.dims3d({ THREE: R, camera: U.cam, overlay: m, size: function () { return { w: 1600, h: 900 }; }, box: colBox,
    dims: [{ id: 'b', axis: 'x', text: function () { return mm(st.b); } },
      { id: 'lo', axis: 'y', side: 'left', text: function () { return 'clear height ' + metres(st.lo); } }] });
  var dimsOn = true;
  function tagDims() { // QA hook contract: every visible text in the 3D view is reported by __v2.overlays()
    dims.svg.querySelectorAll('text').forEach(function (t) { t.dataset.v2kind = 'dim'; t.dataset.v2perm = '1'; });
  }
  function updDims() { dims.update(); tagDims(); }
  K.follow(U.cam, updDims);

  // ---- section inset: the cross section as in the drawing schedule (b by h, bars as dots, link, cover)
  var sec = document.createElement('div'); sec.className = 'v2sec'; sec.dataset.v2kind = 'dim'; sec.dataset.v2perm = '1';
  sec.innerHTML = '<div class="k">SECTION</div>';
  m.appendChild(sec);
  var secSvg = K.sectionSVG(sec, { b: st.b, h: st.h, cover: st.cover, bars: st.nb, barDia: st.dia, linkDia: st.ld, size: 190 });
  var secT = document.createElement('div'); secT.className = 't'; sec.appendChild(secT);
  function drawSection() {
    secSvg.update({ b: st.b, h: st.h, cover: st.cover, bars: st.nb, barDia: st.dia, linkDia: st.ld });
    secT.textContent = st.nb + 'Y' + st.dia + ' bars, R' + st.ld + ' stirrups at ' + st.ls + ' mm, cover ' + st.cover + ' mm';
  }

  // ---- panel: controls by design.js state key; lo is shown in m
  var END = ['Fixed', 'Partly fixed', 'Pinned', 'Free'];
  var CTL = {
    n: { id: 'n', label: 'Storeys above the footing', type: 'choice', options: [1, 2, 3, 4, 5].map(function (k) { return { v: k, t: k + (k === 1 ? ' storey' : ' storeys') }; }) },
    gk: { id: 'gk', label: 'Dead load per storey (Gk)', unit: 'kN', min: S.LIM.gk[0], max: S.LIM.gk[1], step: S.LIM.gk[2] },
    qk: { id: 'qk', label: 'Imposed load per storey (Qk)', unit: 'kN', min: S.LIM.qk[0], max: S.LIM.qk[1], step: S.LIM.qk[2] },
    b: { id: 'b', label: 'Width (b)', unit: 'mm', min: S.LIM.b[0], max: S.LIM.b[1], step: S.LIM.b[2] },
    h: { id: 'h', label: 'Depth (h)', unit: 'mm', min: S.LIM.h[0], max: S.LIM.h[1], step: S.LIM.h[2] },
    lo: { id: 'lo', label: 'Clear height', unit: 'm', min: S.LIM.lo[0] / 1000, max: S.LIM.lo[1] / 1000, step: S.LIM.lo[2] / 1000, dp: 1 },
    frame: { id: 'frame', label: 'Frame', type: 'choice', options: [{ v: 'braced', t: 'Braced' }, { v: 'unbraced', t: 'Unbraced' }] },
    fcu: { id: 'fcu', label: 'Concrete strength (fcu)', type: 'choice', options: [20, 25, 30, 35, 40].map(function (g) { return { v: g, t: g + ' N/mm²' }; }) },
    cover: { id: 'cover', label: 'Cover', unit: 'mm', min: S.LIM.cover[0], max: S.LIM.cover[1], step: S.LIM.cover[2] },
    top: { id: 'top', label: 'Top end', type: 'choice', options: END.map(function (e, i) { return { v: i + 1, t: e }; }) },
    bot: { id: 'bot', label: 'Base end', type: 'choice', options: END.slice(0, 3).map(function (e, i) { return { v: i + 1, t: e }; }) },
    nb: { id: 'nb', label: 'Number of bars', type: 'choice', options: S.NBS.map(function (k) { return { v: k, t: k + ' bars' }; }) },
    dia: { id: 'dia', label: 'Bar size', type: 'choice', options: S.DIAS.map(function (d) { return { v: d, t: 'Y' + d }; }) },
    ld: { id: 'ld', label: 'Stirrup size', type: 'choice', options: S.LDS.map(function (d) { return { v: d, t: 'R' + d }; }) },
    ls: { id: 'ls', label: 'Stirrup spacing', unit: 'mm', min: S.LIM.ls[0], max: S.LIM.ls[1], step: S.LIM.ls[2] },
    hook: { id: 'hook', label: 'Stirrup hook', type: 'choice', options: [{ v: 135, t: '135° hook' }, { v: 90, t: '90° hook' }] }
  };
  function ctl(id) { var c = {}, d = CTL[id]; for (var k in d) c[k] = d[k]; c.value = fromSt()[id]; return c; }
  function fromSt() {
    var o = {}; Object.keys(CTL).forEach(function (k) { o[k] = st[k]; }); o.lo = st.lo / 1000; return o;
  }
  var CK = { // check id -> label, and the controls "Try again" focuses
    seen: { id: 'seen', label: 'Failures seen' }, cap: { id: 'cap', label: 'Capacity', controls: ['dia', 'nb', 'b'] },
    short: { id: 'short', label: 'Short column', controls: ['lo', 'b'] }, steel: { id: 'steel', label: 'Amount of steel', controls: ['nb', 'dia'] },
    ld: { id: 'ld', label: 'Stirrup size', controls: ['ld'] }, ls: { id: 'ls', label: 'Stirrup spacing', controls: ['ls'] },
    hook: { id: 'hook', label: 'Stirrup hook', controls: ['hook'] },
    test: { id: 'test', label: 'Load test' } // S4R R1: the Test result is a check of every step, so counter, ticks and colours agree with it
  };
  function cks(ids) { return ids.concat(['test']).map(function (i) { return CK[i]; }); }
  function stepsFor(t) {
    // v3 (owner brief 23 Nov): first the load, then the bars, then the links, then the rest (section, height, concrete, ends)
    if (t === 0) return [ // Task 50: the three failures need no cover or link size (those are in Tasks 51 and 52)
      { id: 'load', title: 'Load', intro: 'Each storey above adds its load to this column.', change: ['n', 'gk', 'qk'], check: ['seen', 'cap'] },
      { id: 'bars', title: 'Bars', intro: 'More or bigger bars carry more load.', change: ['nb', 'dia'], check: ['seen', 'cap', 'steel'] },
      { id: 'links', title: 'Stirrups', intro: 'Stirrups hold the bars so they cannot buckle out.', change: ['ls', 'hook'], check: ['seen', 'ls', 'hook'] },
      { id: 'rest', title: 'Size and ends', intro: 'A thin, tall column bows before it crushes.', change: ['b', 'h', 'lo', 'frame', 'fcu', 'top', 'bot'], check: ['seen', 'cap', 'short'] }];
    return [
      { id: 'bars', title: 'Main bars and cover', intro: 'Choose bars so the column carries the load.', change: ['nb', 'dia', 'cover'], check: ['cap', 'steel'] },
      { id: 'links', title: 'Stirrups', intro: 'Choose stirrups that hold every bar in place.', change: ['ld', 'ls', 'hook'], check: ['ld', 'ls', 'hook'] }];
  }
  var SUM = {
    load: function (v) { return v.n + (v.n === 1 ? ' storey, ' : ' storeys, ') + v.gk + ' kN dead, ' + v.qk + ' kN imposed'; },
    size: function (v) { return v.b + ' by ' + v.h + ' mm, ' + v.lo.toFixed(1) + ' m'; },
    conc: function (v) { return 'fcu ' + v.fcu + ', ' + END[v.top - 1].toLowerCase() + ' top, ' + END[v.bot - 1].toLowerCase() + ' base'; },
    steel: function (v) { return v.nb + 'Y' + v.dia + ', stirrups at ' + v.ls + ' mm, ' + v.hook + '° hooks'; },
    bars: function (v) { return v.nb + 'Y' + v.dia + (curTask ? ', cover ' + v.cover + ' mm' : ''); },
    links: function (v) { return 'R' + v.ld + ' at ' + v.ls + ' mm, ' + v.hook + '° hooks'; },
    rest: function (v) { return v.b + ' by ' + v.h + ' mm, ' + v.lo.toFixed(1) + ' m, fcu ' + v.fcu; }
  };

  // ---- intro card text per task (the manual's tasks; design.js TASKS holds the values)
  function introFor(t) {
    var T = S.tasks[t], dead = T.n * T.gk, imp = T.n * T.qk;
    var sz = T.b + ' by ' + T.h + ' mm', ht = (T.lo / 1000) + ' m clear height';
    if (t === 0) return { title: 'Task 50: how columns fail', workOn: 'the ground floor column of a building, with the floors above it.',
      task: 'Make the column fail in three ways, then make it carry the load',
      given: [KU.group(T.gk, 0, 'kN') + ' dead and ' + KU.group(T.qk, 0, 'kN') + ' imposed per storey', sz, ht],
      change: 'anything: the load, the section, the height, the concrete, the bars and the stirrups.',
      success: 'you have seen the column crush, bow sideways, and lose its bars between the stirrups.' };
    return { title: t === 1 ? 'Task 51: internal short column' : 'Task 52: braced column',
      workOn: t === 1 ? 'an internal short column on the ground floor.' : 'a braced ground floor column of a two storey building.',
      task: 'design', given: [KU.group(dead, 0, 'kN') + ' dead', KU.group(imp, 0, 'kN') + ' imposed', sz, ht,
        t === 1 ? 'fcu 25 and fy 460 assumed (not given)' : 'fcu 40, fy 460 assumed', t === 2 ? 'beams 350 by 600 mm' : ''].filter(Boolean),
      change: 'the main bars, the cover and the stirrups.',
      success: 'every check passes and the column carries the load when you test it.' };
  }
  function givenLine(t) {
    var T = S.tasks[t];
    if (t === 0) return 'change anything, then test';
    return KU.group(T.n * T.gk, 0, 'kN') + ' dead, ' + KU.group(T.n * T.qk, 0, 'kN') + ' imposed, ' + T.b + ' by ' + T.h + ' mm, ' + (T.lo / 1000) + ' m, fcu ' + T.fcu;
  }

  // ---- checks from design.js compute() (calc.js), in plain words
  // S4R R1: what the last Test showed, in the words of the failure (the why card holds the cause chain)
  var FAILW = { crush: 'The column crushed.', buckle: 'The slender column bowed and failed.', steel: 'The steel is outside the limits.',
    hook: 'The 90° hooks opened and the bars buckled.', spacing: 'The bars buckled between the stirrups.', thin: 'The thin stirrups stretched and the bars buckled.' };
  function testCheck() {
    var L = sui.last;
    if (!S.testedNow || !S.testedNow()) return { ok: null, text: 'Not tested yet: press Test.' };
    if (L.pass) return { ok: true, text: 'The column carries the load.' };
    if (L.mode === 'slender') return { ok: false, text: 'It carries the load but it is slender (le/D over 12).', hint: 'Design it short.' };
    var lk = curTask > 0 && L.mode === 'links' && panel && panel.step().id === 'bars';
    return { ok: false, text: FAILW[L.mode === 'links' ? L.why : L.mode] || 'The column failed the test.', hint: lk ? 'Your bars are fine: fix the stirrups in Step 2.' : 'See Why it happened.' };
  }
  // S4R R5: before Test the checks show the live values in neutral words, no pass or fail
  function neutral(out, res) {
    var o = {};
    Object.keys(out).forEach(function (k) { o[k] = k === 'seen' ? { ok: null, text: out[k].text } : { ok: null, text: NEUT[k] ? NEUT[k](res) : '' }; });
    return o;
  }
  var NEUT = {
    cap: function (r) { return 'Load ' + kN(r.N) + ', capacity ' + kN(r.Nr) + '.'; },
    short: function (r) { return 'le/D ' + KU.fmt(r.sl.LeOverD, 1) + ' (short up to 12).'; },
    steel: function (r) { return 'Steel ' + KU.fmt(r.rho, 2, '%') + ' of the section (0.4 to 6 %).'; },
    ld: function (r) { return 'R' + st.ld + ' stirrups, a quarter of the bar is ' + KU.fmt(r.ldMin, 0, 'mm') + '.'; },
    ls: function (r) { return 'Stirrups every ' + st.ls + ' mm (rule: at most ' + KU.fmt(r.lsMax, 0, 'mm') + ').'; },
    hook: function () { return st.hook + '° hooks.'; },
    test: function () { return 'Not tested yet: press Test.'; }
  };
  function checks(res) {
    var c = checks0(res); c.test = testCheck();
    return S.testedNow && S.testedNow() ? c : neutral(c, res);
  }
  function checks0(res) {
    var o = res.ok, out = {};
    var seen = sui.seen || {}, names = [['crush', 'crushing'], ['slender', 'bowing'], ['links', 'bars buckling']];
    var got = names.filter(function (x) { return seen[x[0]]; }), left = names.filter(function (x) { return !seen[x[0]]; });
    out.seen = got.length === 3 ? { ok: true, text: 'You have seen all three failures.' }
      : { ok: false, text: 'Seen ' + got.length + ' of 3 failures' + (got.length ? ': ' + got.map(function (x) { return x[1]; }).join(', ') : '') + '.',
        hint: 'Still to see: ' + left.map(function (x) { return x[1]; }).join(', ') + '.' };
    out.cap = o.cap ? { ok: true, text: 'Capacity ' + kN(res.Nr) + ' carries the load ' + kN(res.N) + '.' }
      : { ok: false, text: 'Capacity ' + kN(res.Nr) + ' is less than the load ' + kN(res.N) + '.',
        hint: curTask ? 'Use more or bigger bars.' : 'Make the section bigger, add bars or use stronger concrete.' };
    out.short = o.short ? { ok: true, text: 'Short: le/D ' + KU.fmt(res.sl.LeOverD, 1) + ' is at most 12.' }
      : { ok: false, text: 'Slender: le/D ' + KU.fmt(res.sl.LeOverD, 1) + ' is more than 12.', hint: 'Make it shorter or thicker, or brace it.' };
    var sOk = o.rmin && o.rmax;
    out.steel = sOk ? { ok: true, text: 'Steel ' + KU.fmt(res.rho, 2, '%') + ' of the section, within 0.4 to 6 %.' }
      : { ok: false, text: 'Steel ' + KU.fmt(res.rho, 2, '%') + ' of the section is ' + (o.rmin ? 'more than 6 %.' : 'less than 0.4 %.'),
        hint: o.rmin ? 'Use fewer or smaller bars.' : 'Use more or bigger bars.' };
    out.ld = o.ld ? { ok: true, text: 'R' + st.ld + ' is at least a quarter of the bar (' + KU.fmt(res.ldMin, 0, 'mm') + ').' }
      : { ok: false, text: 'R' + st.ld + ' is thinner than a quarter of the bar (' + KU.fmt(res.ldMin, 0, 'mm') + ').', hint: 'Use a thicker stirrup.' };
    out.ls = o.ls ? { ok: true, text: 'Stirrups every ' + st.ls + ' mm, at most ' + KU.fmt(res.lsMax, 0, 'mm') + '.' }
      : { ok: false, text: 'Stirrups every ' + st.ls + ' mm are too far apart: at most ' + KU.fmt(res.lsMax, 0, 'mm') + '.', hint: 'Bring the stirrups closer together.' };
    out.hook = o.hook ? { ok: true, text: '135° hooks hold the bars.' } : { ok: false, text: '90° hooks open under load.', hint: 'Bend the hooks to 135°.' };
    return out;
  }
  function stepPass(id, res) {
    var o = res.ok;
    if (curTask === 0) return !!(sui.seen && sui.seen.crush && sui.seen.slender && sui.seen.links);
    if (id === 'bars') return o.cap && o.rmin && o.rmax && o.short;
    return res.pass && S.givenOk();
  }

  // ---- build the panel for a task
  var panel = null, intro = null, curTask = -1, quiet = false;
  function build(t) {
    curTask = t;
    if (panel) panel.destroy();
    var defs = curDefs = stepsFor(t);
    panel = K.createPanel(stage, {
      task: S.tasks[t].name, given: givenLine(t), taskLink: true,
      links: [{ id: 'compare', label: 'Compare with a correct design' }],
      labels: t === 0 ? { fail: 'Test again', pass: 'Next step' } : null,
      steps: defs.map(function (d) {
        // S4P LOW-1: the summary reads the lab's state (the kit's own values miss changes made outside the panel)
        return { id: d.id, title: d.title, intro: d.intro, change: d.change.map(ctl), check: cks(d.check), summary: function () { return SUM[d.id](fromSt()); } };
      }),
      onChange: onChange, onAction: function () { S.test(); }, onTask: function () { openIntro(); },
      onRetry: function () { if (curTask === 0) S.test(); },
      onClamp: function (id, v, which, text) { tags.show(id, tagAt(id), text, { cls: 'at' }); markTags(); },
      onLink: function (id) { if (id === 'compare') { var k = document.getElementById('dlK'); if (k) k.click(); } },
      onStep: function () { // the step list scrolls only when the open step would not fit: then the open step shows
        var L = panel && panel.el.querySelector('.v2k-sl2'), c = L && L.querySelector('.v2k-cur'); if (!c) return;
        L.scrollTop = c.offsetTop - L.offsetTop + c.offsetHeight <= L.clientHeight ? 0 : c.offsetTop - L.offsetTop;
      },
      onFinish: function () { var n = document.getElementById('bNext'); if (n && !n.disabled) n.click(); }
    });
    panel.el.dataset.qaUi = '1'; panel.el.id = 'v2kPanel';
    keepMarks(panel.el);
    if (t === 0) { // free task: every step can be opened at any time (the steps only group the controls)
      var n = defs.length;
      panel.goToStep(n - 1, true); for (var i = 0; i < n - 1; i++) panel.complete(i);
      panel.goToStep(0, true); panel.complete(n - 1);
    }
    if (intro) intro.destroy();
    var I = introFor(t);
    intro = K.createIntro(stage, { kicker: 'PRACTICE', title: I.title, workOn: I.workOn, task: I.task, given: I.given, change: I.change,
      success: I.success, signer: document.body.classList.contains('sg') });
    intro.el.dataset.qaUi = '1'; intro.el.id = 'v2kIntro';
    fit();
  }

  // ---- trainee change -> design.js state (the same path as the old panel: mark for undo, set, redraw, reframe)
  function onChange(id, v) {
    if (quiet) return;
    if (sui.busy) { quiet = true; panel.setValues(fromSt()); quiet = false; return; }
    U.mark();
    st[id] = id === 'lo' ? Math.round(v * 1000) : v;
    S.req();
    if (id === 'lo' || id === 'n') S.frame(600);
    showTag(id);
  }

  // ---- change tag: on the dimension value for b and the height, beside the column for the rest
  function proj(x, y, z) {
    U.cam.updateMatrixWorld(); var p = new R.Vector3(x, y, z).project(U.cam);
    return [(p.x + 1) / 2 * 1600, (1 - p.y) / 2 * 900];
  }
  function tagAt(id) {
    // gate 2f: every tag beside the column (the dimension anchor put the width tag far from the member)
    return function () {
      var A = S.col(); if (!A) return null;
      var load = id === 'n' || id === 'gk' || id === 'qk';
      var p = proj(A.g.position.x + A.b / 2, load ? A.top - 0.15 : A.y0 + A.H * 0.55, A.h / 2);
      return [p[0] + 80, p[1]]; // the kit centres a tag on its anchor: clear of the member
    };
  }
  function tagText(id) {
    var res = sui.res;
    switch (id) {
      case 'b': return mm(st.b);
      case 'h': return 'depth ' + mm(st.h);
      case 'lo': return 'clear height ' + metres(st.lo);
      case 'n': case 'gk': case 'qk': return res ? 'load ' + kN(res.N) + (st.n > 1 ? ' from ' + st.n + ' storeys' : '') : '';
      case 'cover': return 'cover ' + mm(st.cover);
      case 'nb': case 'dia': return st.nb + 'Y' + st.dia + ' bars';
      case 'ld': return 'R' + st.ld + ' stirrups';
      case 'ls': return 'stirrups every ' + mm(st.ls);
      case 'hook': return st.hook + '° hooks';
      case 'fcu': return 'fcu ' + st.fcu + ' N/mm²';
      case 'frame': return st.frame === 'braced' ? 'braced frame' : 'unbraced frame';
      case 'top': return 'top end ' + END[st.top - 1].toLowerCase();
      case 'bot': return 'base end ' + END[st.bot - 1].toLowerCase();
    }
    return '';
  }
  var pendingTag = null;
  function showTag(id) { pendingTag = id; } // shown after the redraw (the load and the dimension anchor are new then)
  function markTags() { m.querySelectorAll('.v2k-tag').forEach(function (e) { e.dataset.v2kind = 'value'; e.dataset.v2perm = '0'; }); }
  // the old panel's own buttons (QA hooks, undo) also say what changed
  S.on('change', function (key) { if (!quiet) showTag(key); });

  // ---- every redraw: panel values and checks, section, dimension lines, the pending change tag
  function compareOn(on) { // review L2: Compare only after a test; disabled (not hidden) before, with the reason
    var b = [].filter.call(panel.el.querySelectorAll('.v2k-links button'), function (x) { return /Compare/.test(x.textContent); })[0];
    if (!b) return; b.disabled = !on; b.title = on ? '' : 'Test your design first, then compare';
  }
  // S4R R1: no green tick while the tested design failed or before it is tested: the step lines (done) of the
  // free Task 50 and of a failed design show their step number, grey; the counter is hidden before Test (R5)
  var curDefs = null;
  function paintLines() {
    if (!panel) return;
    var t = S.testedNow && S.testedNow(), L = sui.last, failed = !!(t && L && !L.pass);
    panel.el.classList.toggle('v2nt', !t); panel.el.classList.toggle('v2fl', failed);
    var neutralDone = curTask === 0 || failed, v = fromSt();
    [].forEach.call(panel.el.querySelectorAll('.v2k-sl2 > li'), function (li, i) { // i: the step index (the open step has no line)
      var b = li.querySelector(':scope > .v2k-line'); if (!b) return;
      // S4P LOW-1: every redraw (panel, old #dl, __v2.set, undo, redo, reset, preset, task entry) refreshes the summary
      var sm = b.querySelector('i'), d = curDefs && curDefs[i];
      if (sm && d && SUM[d.id]) { var tx = SUM[d.id](v); if (sm.textContent !== tx) { sm.textContent = tx; b.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + d.title + ', done, ' + tx + '. Open it again'); } }
      var g = b.querySelector('b'); if (!g) return;
      var want = neutralDone && b.classList.contains('done') ? String(i + 1) : null;
      if (want) { if (g.textContent !== want) g.textContent = want; b.classList.add('v2nd'); }
      else if (b.classList.contains('v2nd')) { b.classList.remove('v2nd'); if (b.classList.contains('done') && g.textContent !== '✓') g.textContent = '✓'; }
    });
    showCnt();
  }
  // S4L LOW-N2: the "n of m checks pass" link must not sit half hidden under the bottom of the step list (step 2 holds
  // four inputs and a three line result): scroll the list just enough to show it whole, once per new result
  var cntSeen = '';
  function showCnt() {
    var c = panel.el.querySelector('.v2k-cnt'), sl = panel.el.querySelector('.v2k-sl2');
    if (!c || !sl || !c.offsetParent) { cntSeen = ''; return; }
    var rs = panel.el.querySelector('.v2k-res'), key = c.textContent + '|' + (rs ? rs.textContent : '') + '|' + (panel.step() && panel.step().id);
    if (key === cntSeen) return;
    var cr = c.getBoundingClientRect(), sr = sl.getBoundingClientRect(), k = sr.height / (sl.clientHeight || sr.height) || 1;
    if (cr.bottom > sr.bottom - 2) sl.scrollTop += Math.ceil((cr.bottom - sr.bottom + 6) / k);
    cntSeen = key;
  }
  function onDraw(res) {
    if (st.task !== curTask) build(st.task);
    quiet = true; panel.setValues(fromSt()); quiet = false;
    panel.setChecks(checks(res));
    compareOn(!!sui.tested);
    paintLines();
    drawSection(); updDims();
    if (pendingTag) {
      var txt = tagText(pendingTag);
      if (txt) { tags.show(pendingTag === 'h' ? 'b' : pendingTag, tagAt(pendingTag === 'h' ? 'b' : pendingTag), txt, { cls: 'v2side' }); markTags(); }
      pendingTag = null;
    }
  }
  S.on('draw', onDraw);
  S.on('testStart', function () { if (panel) panel.testing(); tags.clear(); });
  S.on('testEnd', function () {
    if (!panel) return;
    var res = sui.res || S.compute();
    panel.setChecks(checks(res));
    // Task 50 is free: the button stays a test ("Test again"); the checks say what has been seen
    panel.result(curTask === 0 ? false : stepPass(panel.step().id, res) && !!(sui.last && (sui.last.pass || (panel.step().id === 'bars' && sui.last.mode === 'links'))));
    compareOn(true);
    paintLines();
  });

  // ---- intro: before each task (after the course's Start), and from the panel's Task link
  var introIdx = -1;
  function openIntro() {
    if (!intro || intro.isOpen()) return;
    panel.show(false); updVis();
    intro.show().then(function () { panel.show(true); updVis(); });
  }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && intro && intro.isOpen()) closeIntro(); });
  // The panel redraws its step list on every step change. Stable ids and, for a QA walker that marked the controls
  // (data-qa-*), the same marks on the redrawn controls, keyed by their place in the panel. No effect on the trainee.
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
      idsFor(); paintLines();
      root.querySelectorAll('button,input,output,[role]').forEach(function (e) {
        var mk = marks[ctlKey(e)]; if (!mk) return;
        for (var n in mk) if (e.getAttribute(n) === null) e.setAttribute(n, mk[n]);
      });
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-qa-i'] });
    idsFor();
  }
  function closeIntro() { if (intro && intro.isOpen()) { var b = intro.el.querySelector('.v2k-start'); if (b) b.click(); } }

  // ---- visibility: dimension lines and the inset hide during the load test, Compare and the intro
  function updVis() {
    var on = !!S.col() && !sui.busy && !sui.cmp && !sui.failed && !(intro && intro.isOpen()); // not over a failure event
    if (on !== dimsOn) { dimsOn = on; dims.show(on); tagDims(); }
    var so = !!S.col() && !sui.cmp && !(intro && intro.isOpen());
    sec.style.display = so ? '' : 'none';
  }
  function fit() { if (window.V3) return; var r = stage.getBoundingClientRect(); if (panel && r.width) panel.fit(r.width / 1600); } // v3: the card has its own layout
  window.addEventListener('resize', fit);
  function loop() {
    try {
      // v3: no practice intro card on each task (SPEC 1: one sentence in the instruction card says what to do)
      if (!window.V3 && window.__live && typeof U.idx === 'number' && U.idx !== introIdx) { introIdx = U.idx; if (st.task === U.idx) openIntro(); else introIdx = -1; }
      updVis();
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }

  build(st.task); onDraw(sui.res || S.compute()); requestAnimationFrame(loop);

  // ---- QA: a QA call acts as the trainee pressing Start on the intro card first (the card is the trainee's first click)
  window.addEventListener('load', function () {
    var V = window.__v2; if (!V) return;
    Object.keys(V).forEach(function (k) {
      var f = V[k]; if (typeof f !== 'function' || k === 'state' || k === 'cam') return;
      V[k] = function () { closeIntro(); return f.apply(V, arguments); };
    });
  });

  function rectOf(n) { var c = document.getElementById('cv').getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function client(p) { var c = document.getElementById('cv').getBoundingClientRect(), k = c.width / 1600; return { x: p[0] * k, y: p[1] * k }; }
  function dimLineOf(g) { // the dimension line itself is the third segment of the kit's path (ext, ext, line, ticks)
    var p = g.querySelector('path'); if (!p) return null;
    var n = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    return n.length >= 12 ? [[n[8], n[9]], [n[10], n[11]]] : null;
  }
  S.v2ui = {
    mount: m,
    panel: function () { return panel; }, intro: function () { return intro; }, dimsKit: dims,
    dims: function () {
      updVis(); if (!dimsOn) return [];
      updDims();
      var out = [];
      [['b', 'w', st.b], ['lo', 'h', st.lo]].forEach(function (d) {
        var g = dims.svg.querySelector('g[data-dim="' + d[0] + '"]'), t = g && g.querySelector('text'), L = g && dimLineOf(g);
        if (!t || !L) return;
        out.push({ axis: d[1], value: d[2], text: t.textContent, rect: rectOf(t), extA: client(L[0]), extB: client(L[1]) });
      });
      return out;
    },
    overlays: function () { return []; },
    // v3: the one line after Test in the instruction card, from the same source as the checks (R1)
    result: function () {
      var c = testCheck(); if (c.ok === null || c.ok === undefined) return null;
      return { ok: !!c.ok, text: c.text + (!c.ok && c.hint && !/^See Why/.test(c.hint) ? ' ' + c.hint : '') };
    }
  };
})();

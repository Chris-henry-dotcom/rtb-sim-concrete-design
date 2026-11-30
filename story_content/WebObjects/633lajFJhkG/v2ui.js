/* BDCBD501 S2 slab lab v2: the panel, the practice intro, the dimension lines, the section inset and the change tags
   (V2-03, V2-04, V2-05, V2-07; plan fix/research/v2-plan-S2.md sections 2, 3, 6). Uses window.__S2 (design.js,
   contract fix/qa/s2-seam-sim3.md) and the kit window.V2Kit (v2kit/, copied by fix/v2kit/sync.sh; never edit the copy).
   - panel (kit createPanel): two tasks of two steps, at most 3 controls per step, "What you change" / "What you check",
     one primary action "Test this design"; the old panel #dl stays in the page, hidden (its handlers keep working);
   - the Test scene is the first failing check of the OPEN step (V2X.stepMode); only the last step of a task counts it
     (V2X.lastStep); a step 1 pass shows "Holds" with V2X.holdText;
   - practice intro card per task (kit createIntro), Imani's line s2v01 or s2v02 with caption and signer;
   - dimension lines (kit dims3d) beside the slab, only in their step, hidden during a Test;
   - section inset of a 1 m strip (kit svgDim) where the gauge was: t, cover, d and one bar spacing;
   - change tag (kit createChangeTags): a value shows only while it changes, then fades.
   Without V2Kit the old panel stays and nothing here runs. */
(function () {
  'use strict';
  var S = window.__S2; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit/v2kit.js missing, the old panel stays'); return; }
  var U = S.U, R = S.R, st = S.st, sui = S.ui, KU = K.util, X = S.X;
  var stage = document.getElementById('stage');
  document.body.classList.add('v2k-on');
  var SVGNS = 'http://www.w3.org/2000/svg';

  // ---- layer over the 3D view (no pointer events): dimension lines, section inset, change tags
  var m = document.createElement('div'); m.id = 'v2ui';
  stage.appendChild(m);
  var tags = K.createChangeTags(m);
  function mm(v) { return KU.group(v, 0, 'mm'); }
  function f(v, dp, unit) { return KU.fmt(v, dp, unit); }

  // ---- panel controls by state key
  var spOpts = S.SPACINGS.map(function (v) { return { v: v, t: v + ' mm' }; });
  var CTL = {
    ty: { id: 'ty', label: 'Slab type', type: 'choice', options: [{ v: 'one', t: 'One way' }, { v: 'two', t: 'Two way' }] },
    t: { id: 't', label: 'Thickness (t)', unit: 'mm', min: S.LIM.t[0], max: S.LIM.t[1], step: S.LIM.t[2] },
    s: { id: 's', label: 'Main bar spacing (s)', type: 'choice', options: spOpts },
    dia2: { id: 'dia2', label: 'Bar size', type: 'choice', options: S.DIAS.map(function (d) { return { v: d, t: d + ' mm' }; }) },
    s2: { id: 's2', label: 'Distribution bar spacing', type: 'choice', options: spOpts },
    bd: { id: 'bd', label: '12 mm bars run along', type: 'choice', options: [{ v: 'short', t: 'Short span' }, { v: 'long', t: 'Long span' }] },
    sx: { id: 's', label: 'Short span bar spacing', type: 'choice', options: spOpts },
    sy: { id: 's2', label: 'Long span bar spacing', type: 'choice', options: spOpts }
  };
  function ctl(k) { var c = {}, d = CTL[k]; for (var q in d) c[q] = d[q]; c.value = st[c.id]; return c; }
  function fromSt() { return { ty: st.ty, t: st.t, s: st.s, dia2: st.dia2, s2: st.s2, bd: st.bd }; }

  // steps per task (plan section 2); own = the checks that pick the Test scene in that step (plan section 9 row 3b);
  // checks listed in the scene precedence (crush, steel, sag, spacing) so the first red line names what the Test shows
  var ALL = ['K', 'steel', 'steel2', 'spacing', 'spacing2', 'defl'];
  var STEPS = [
    [{ id: 'slab', title: 'Slab type, thickness and main bars', intro: 'Pick how it spans, then its thickness and bar spacing.',
      change: ['ty', 't', 's'], check: ['type', 'K', 'steel', 'defl', 'spacing'], own: ['K', 'steel', 'spacing', 'defl'], dims: ['lx', 'ly', 't'], sec: 'main',
      summary: function (v) { return (v.ty === 'two' ? 'two way' : 'one way') + ', ' + v.t + ' mm, bars at ' + v.s + ' mm'; } },
     { id: 'dist', title: 'Distribution bars', intro: 'Bars across the main bars spread the load and hold them in place.',
      change: ['dia2', 's2'], check: ['steel2', 'spacing2', 'rest'], own: ALL, dims: [], sec: 'dist',
      summary: function (v) { return v.dia2 + ' mm bars at ' + v.s2 + ' mm'; } }],
    [{ id: 'read', title: 'Read and test the drawing', intro: 'Read the drawing, then test the panel as it is drawn.',
      change: ['ty', 'bd'], check: ['type', 'bd', 'drawing'], own: ALL, dims: ['lx', 'ly'], sec: null,
      summary: function (v) { return (v.ty === 'two' ? 'two way' : 'one way') + ', 12 mm bars along the ' + v.bd + ' span'; } },
     { id: 'fix', title: 'Make it pass', intro: 'Change the thickness or the bar spacing until every check passes.',
      change: ['t', 'sx', 'sy'], check: ['K', 'steel', 'steel2', 'defl', 'spacing'], own: ALL, dims: ['t'], sec: 'main',
      summary: function (v) { return v.t + ' mm, bars at ' + v.s + ' and ' + v.s2 + ' mm'; } }]
  ];
  var CKL = { type: 'Slab type', K: 'Concrete at the top', steel: 'Main steel', defl: 'Span over depth', spacing: 'Bar spacing',
    steel2: 'Distribution steel', spacing2: 'Distribution bar spacing', rest: 'Step 1 checks', bd: 'Bar direction', drawing: 'The drawing tested' };
  var CKC = { type: ['ty'], K: ['t'], steel: ['s'], defl: ['t'], spacing: ['s'], steel2: ['s2'], spacing2: ['s2'], rest: [], bd: ['bd'], drawing: [] };

  // ---- checks from design.js compute() (calc.js), in plain words
  function typeWord(two) { return two ? 'two way' : 'one way'; }
  function checks(res) {
    var o = res.ok, out = {}, two = res.two, ratio = f(res.type.ratio, 2);
    var rule = two ? 'Long span over short span is ' + ratio + ', 2 or less: ' : 'Long span over short span is ' + ratio + ', more than 2: ';
    if (!st.ty) out.type = { ok: false, text: 'Pick the slab type.', hint: 'Divide the long span by the short span.' };
    else if ((st.ty === 'two') === two) out.type = { ok: true, text: rule + typeWord(two) + '.' };
    else out.type = { ok: false, text: rule + 'the slab is ' + typeWord(two) + '.', hint: 'Pick ' + typeWord(two) + '.' };
    out.K = o.K ? { ok: true, text: 'The concrete at the top is not overloaded.' } : { ok: false, text: 'The concrete at the top is overloaded.', hint: 'Make the slab thicker.' };
    var sx = two ? 'Short span steel ' : 'Steel ';
    out.steel = o.steel ? { ok: true, text: sx + f(res.AsProv, 0, 'mm²/m') + ' is more than the ' + f(res.AsReq, 0, 'mm²/m') + ' needed.' }
      : { ok: false, text: sx + f(res.AsProv, 0, 'mm²/m') + ' is less than the ' + f(res.AsReq, 0, 'mm²/m') + ' needed.', hint: 'Bring the bars closer.' };
    if (S.ldIn(res)) out.defl = o.defl ? { ok: true, text: 'Span over depth ' + f(res.defl.actual, 1) + ' is less than the ' + f(res.defl.allowable, 1) + ' allowed.' }
      : { ok: false, text: 'Span over depth ' + f(res.defl.actual, 1) + ' is more than the ' + f(res.defl.allowable, 1) + ' allowed.', hint: 'Make the slab thicker or add bars.' };
    else out.defl = { ok: false, text: 'The bars are too far apart for this slab to pass the span over depth check.', hint: 'Bring them closer.' };
    var mx = res.sp.slabMainMax_mm;
    var spOk = o.spacing && (!two || o.spacing2);
    var spBad = !o.spacing ? st.s : st.s2, spMax = !o.spacing ? mx : res.s2max;
    out.spacing = spOk ? { ok: true, text: 'Bar spacing ' + (two ? st.s + ' and ' + st.s2 : st.s) + ' mm is within the ' + mm(two ? Math.min(mx, res.s2max) : mx) + ' allowed.' }
      : { ok: false, text: 'Spacing ' + mm(spBad) + ' is more than the ' + mm(spMax) + ' allowed.', hint: 'Bring the bars closer.' };
    if (two) out.steel2 = o.steel2 ? { ok: true, text: 'Long span steel ' + f(res.AsProv2, 0, 'mm²/m') + ' is more than the ' + f(res.AsReq2, 0, 'mm²/m') + ' needed.' }
      : { ok: false, text: 'Long span steel ' + f(res.AsProv2, 0, 'mm²/m') + ' is less than the ' + f(res.AsReq2, 0, 'mm²/m') + ' needed.', hint: 'Bring the long span bars closer.' };
    else out.steel2 = o.steel2 ? { ok: true, text: 'Distribution bars give ' + f(res.AsProv2, 0, 'mm²/m') + ', at least the minimum ' + f(res.AsReq2, 0, 'mm²/m') + '.' }
      : { ok: false, text: 'Distribution bars give ' + f(res.AsProv2, 0, 'mm²/m') + ', less than the minimum ' + f(res.AsReq2, 0, 'mm²/m') + '.', hint: 'Bring them closer.' };
    out.spacing2 = o.spacing2 ? { ok: true, text: 'Distribution bar spacing ' + mm(st.s2) + ' is within the ' + mm(res.s2max) + ' allowed.' }
      : { ok: false, text: 'Spacing ' + mm(st.s2) + ' is more than the ' + mm(res.s2max) + ' allowed.', hint: 'Bring the bars closer.' };
    var rest = o.K && o.steel && o.spacing && o.defl && out.type.ok;
    out.rest = rest ? { ok: true, text: 'The slab type, thickness and main bars still pass.' } : { ok: false, text: 'A check from step 1 fails now.', hint: 'Open step 1 to see it.' };
    if (!st.bd) out.bd = { ok: false, text: 'Pick the direction of the 12 mm bars.', hint: 'The short span bends most.' };
    else out.bd = st.bd === 'short' ? { ok: true, text: 'The 12 mm bars run along the short span, in the bottom layer.' }
      : { ok: false, text: 'The short span bends most, so its bars go in the bottom layer.', hint: 'Pick the short span.' };
    // R1: the drawing check says what its Test showed (a failing drawing is never a green tick)
    if (!seenDrawing) out.drawing = { ok: false, text: 'Test the drawing as it is.', hint: 'Press Test this design.' };
    else {
      if (!drawVerdict) { // M7: the drawing is judged once, at its first Test (step 2 changes t and the spacing later)
        var bad = ['K', 'steel', 'steel2', 'spacing', 'defl'].filter(function (k) { return out[k] && out[k].ok === false; })[0];
        drawVerdict = !bad ? { ok: true, text: 'The drawn panel holds the load.' }
          : { ok: false, text: 'As drawn it fails. ' + out[bad].text, hint: 'Next: make it pass.' };
      }
      out.drawing = drawVerdict;
    }
    if (!S.loadsOk()) out.rest = { ok: false, text: 'The task values changed.', hint: 'Press Start this step again.' };
    return out;
  }
  // R1: a step passes only when every check it shows passes (the read step moves on once the drawing is tested and the
  // slab type and bar direction are right; its drawing check stays red when the drawing failed)
  function stepPass(id, res) {
    var c = checks(res), d = STEPS[curTask].filter(function (x) { return x.id === id; })[0];
    if (id === 'read') return c.type.ok && c.bd.ok && seenDrawing;
    if (!d || !S.loadsOk()) return false;
    return d.check.every(function (k) { return c[k] && c[k].ok === true; });
  }
  // the calc checks behind each check the panel shows (the Test scene is the first failing one of them)
  function ownOf(d, res) {
    if (!d) return ALL;
    if (d.own === ALL) return ALL;
    var ids = [];
    d.check.forEach(function (k) {
      var m = { K: ['K'], steel: ['steel'], defl: ['defl'], spacing: res && res.two ? ['spacing', 'spacing2'] : ['spacing'],
        steel2: ['steel2'], spacing2: ['spacing2'], rest: ['K', 'steel', 'spacing', 'defl'] }[k] || [];
      m.forEach(function (x) { if (ids.indexOf(x) < 0) ids.push(x); });
    });
    return ids;
  }
  // R5: nothing shows pass or fail before the Test of the open step: the checks stay grey and wordless, the counter and
  // the fx pass marks hidden, until testEnd judges this step; any change makes it untested again
  var NEUT = {
    type: function (r) { return 'Long span over short span is ' + f(r.type.ratio, 2) + '.'; },
    steel: function (r) { return (r.two ? 'Short span steel ' : 'Steel ') + f(r.AsProv, 0, 'mm²/m') + '.'; },
    defl: function (r) { return S.ldIn(r) ? 'Span over depth ' + f(r.defl.actual, 1) + '.' : ''; },
    spacing: function () { return 'Bar spacing ' + mm(st.s) + '.'; },
    steel2: function (r) { return (r.two ? 'Long span steel ' : 'Distribution bars give ') + f(r.AsProv2, 0, 'mm²/m') + '.'; },
    spacing2: function () { return 'Distribution bar spacing ' + mm(st.s2) + '.'; },
    bd: function () { return st.bd ? 'The 12 mm bars run along the ' + st.bd + ' span.' : ''; }
  };
  var judged = -1;
  function shown(res) {
    var c = checks(res), s = panel && panel.step(), on = !!(s && s.tested && judged === s.index);
    document.body.classList.toggle('v2s-untested', !on);
    if (on) return c;
    var o = {}; for (var k in c) o[k] = { ok: null, text: NEUT[k] ? NEUT[k](res) : '' }; // as S4R R5: live values, neutral words
    return o;
  }
  S.on('change', function () { judged = -1; });

  // ---- v2 overrides in design.js: the open step picks the scene, only the last step counts the task
  function stepDef() { var s = panel && panel.step(); return s ? STEPS[curTask][s.index] : null; }
  X.stepMode = function (res) { return S.stepMode(res, ownOf(stepDef(), res)); };
  X.lastStep = function () { var s = panel && panel.step(); return !s || s.index === STEPS[curTask].length - 1; };
  X.holdText = function () { return curTask === 0 ? 'This step passes. Next: the distribution bars.' : 'This step passes. Next: make it pass.'; };
  X.ribbons = function () { return false; }; // lead fix 3: the moment line under the slab read like a cable, so it is dropped (plan O5)
  X.introVoice = true;

  // ---- build the panel for a task
  var panel = null, intro = null, curTask = -1, quiet = false, seenDrawing = false, drawVerdict = null;
  function givenLine(t) {
    return t === 0 ? 'Dead 1, imposed 3 kN/m², 4.5 by 10 m, 10 mm bars, cover 20 mm'
      : '4.0 by 5.0 m, 12 and 10 mm bars, cover 25 mm, loads 1.8 and 4 kN/m²';
  }
  function introFor(t) {
    if (t === 0) return { title: 'Task 46 (1): one way slab', task: 'design',
      workOn: 'A floor slab that spans 4.5 m between its two long beams.',
      given: 'Dead load 1 kN/m² plus the slab’s own weight, imposed load 3 kN/m², fcu 30 and fy 460 N/mm², 10 mm bars, cover 20 mm, long side 10 m.',
      change: 'The slab type, the thickness, the bar spacing and the distribution bars.',
      success: 'Every check passes and the slab carries the load when you test it.', clip: 's2v01' };
    return { title: 'Task 48: two way panel', task: 'check',
      workOn: 'A floor panel of 4.0 by 5.0 m with beams on all four sides.',
      given: '150 mm thick, cover 25 mm, 12 mm bars at 150 mm and 10 mm bars at 200 mm. Imposed load 4 and finishes 1.8 kN/m², fcu 25.',
      change: 'First nothing: test the drawing as it is. Then the thickness and the bar spacing.',
      success: 'You know why the drawn panel fails, then you make it pass every check.', clip: 's2v02' };
  }
  function build(t) {
    curTask = t; seenDrawing = false; drawVerdict = null; snap1 = null;
    if (panel) panel.destroy();
    var defs = STEPS[t];
    panel = K.createPanel(stage, {
      task: S.tasks[t].name, given: givenLine(t), taskLink: true,
      links: [{ id: 'compare', label: 'Compare', hidden: true }, { id: 'fx', label: 'Formulas' }],
      steps: defs.map(function (d) {
        return { id: d.id, title: d.title, intro: d.intro, change: d.change.map(ctl),
          check: d.check.map(function (c) { return { id: c, label: c === 'steel2' && t === 1 ? 'Long span steel' : CKL[c], controls: CKC[c] }; }), summary: d.summary };
      }),
      onChange: onChange, onAction: function () { S.test(); }, onTask: function () { openIntro(); },
      onLink: function (id) {
        if (id === 'compare') cmpToggle();
        if (id === 'fx' && U.showFx) U.showFx(!U.fxOn); // M2: the link opens and closes it
      },
      onStep: function (id, i) {
        judged = -1;
        snap1 = i > 0 ? step1Values() : null;
        if (id === 'fix') S.say('s2v04');
        S.req(); updDims();
      },
      onFinish: function () { var n = document.getElementById('bNext'); if (n && !n.disabled) n.click(); }
    });
    panel.el.dataset.qaUi = '1'; panel.el.id = 'v2kPanel';
    var priB = panel.el.querySelector('.v2k-pri'); if (priB) priB.setAttribute('data-k', 'test'); // the Test control for QA (its label follows the phase)
    if (intro) intro.destroy();
    var I = introFor(t);
    intro = K.createIntro(stage, { kicker: 'PRACTICE', title: I.title, workOn: I.workOn, task: I.task, given: I.given, change: I.change,
      success: I.success, signer: document.body.classList.contains('sg'),
      clip: { key: I.clip, text: S.LINES[I.clip] }, say: function (key) { return S.say(key); } });
    intro.el.dataset.qaUi = '1'; intro.el.id = 'v2kIntro';
    fit();
  }

  // Compare waits for a running Test or Replay to end (the old button is disabled while busy, so a click was lost: gate 8e)
  var cmpWait = 0;
  function cmpToggle() {
    if (cmpWait) return;
    (function go() { if (sui.busy) { cmpWait = setTimeout(go, 200); return; } cmpWait = 0; var k = document.getElementById('dlX'); if (k) k.click(); })();
  }

  // ---- trainee change -> design.js state (as the old panel: mark for undo, set, redraw)
  function onChange(id, v) {
    if (quiet) return;
    if (sui.busy) { quiet = true; panel.setValues(fromSt()); quiet = false; return; }
    U.mark();
    st[id] = v;
    S.req();
    pendingTag = id;
  }

  // ---- dimension lines beside the slab (plan section 6), world coordinates
  function slabBox() {
    var B = S.BASE, W = st.lx / 2 + S.BW, D = st.ly / 2 + S.BW, t = st.t / 1000;
    return { min: { x: B.x - W, y: S.HS, z: B.z - D }, max: { x: B.x + W, y: S.HS + t, z: B.z + D } };
  }
  function dimDefs(ids) {
    var B = S.BASE, hx = st.lx / 2, hz = st.ly / 2, bw = S.BW, t = st.t / 1000, out = [];
    if (ids.indexOf('lx') >= 0) out.push({ id: 'lx', a: [B.x - hx, S.HS, B.z + hz + bw], b: [B.x + hx, S.HS, B.z + hz + bw], text: 'lx = ' + f(st.lx, 2, 'm') });
    if (ids.indexOf('ly') >= 0) out.push({ id: 'ly', a: [B.x + hx + bw, S.HS, B.z - hz], b: [B.x + hx + bw, S.HS, B.z + hz], text: 'ly = ' + f(st.ly, 2, 'm') });
    if (ids.indexOf('t') >= 0) out.push({ id: 't', a: [B.x - hx - bw, S.HS, B.z + hz + bw], b: [B.x - hx - bw, S.HS + t, B.z + hz + bw], text: mm(st.t) });
    return out;
  }
  var dims = K.dims3d({ THREE: R, camera: U.cam, overlay: m, size: function () { return { w: 1600, h: 900 }; }, box: slabBox, dims: [] });
  var dimsOn = true;
  function tagDims() { dims.svg.querySelectorAll('text').forEach(function (t) { t.dataset.v2kind = 'dim'; t.dataset.v2perm = '1'; }); }
  // B2 (V2-04): lx and ly go BESIDE the slab as in a drawing: extension lines from the slab edge and the line pushed out
  // until its value clears the slab's outline on screen (the slab, seen in perspective, is a wide shape)
  var dimGap = { lx: 40, ly: 40 };
  function slabScreen() {
    var b = slabBox(), cv = document.getElementById('cv').getBoundingClientRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y - (S.P.A || 0), b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var p = new R.Vector3(x, y, z).project(U.cam); xs.push(cv.left + (p.x + 1) / 2 * cv.width); ys.push(cv.top + (1 - p.y) / 2 * cv.height); }); }); });
    return { l: Math.min.apply(0, xs), r: Math.max.apply(0, xs), t: Math.min.apply(0, ys), b: Math.max.apply(0, ys) };
  }
  function dimHits(id, box) {
    var g = dims.svg.querySelector('g[data-dim="' + id + '"] text'); if (!g) return false;
    var r = g.getBoundingClientRect();
    return r.right > box.l - 2 && r.left < box.r + 2 && r.bottom > box.t - 2 && r.top < box.b + 2;
  }
  function updDims() {
    var d = stepDef(), defs = d ? dimDefs(d.dims) : [];
    defs.forEach(function (x) { if (dimGap[x.id]) x.gap = dimGap[x.id] = 40; });
    dims.set({ dims: defs });
    if (dimsOn && defs.some(function (x) { return dimGap[x.id]; })) {
      var box = slabScreen();
      for (var k = 0; k < 13; k++) {
        var more = false;
        defs.forEach(function (x) { if (dimGap[x.id] && dimHits(x.id, box) && dimGap[x.id] < 160) { x.gap = dimGap[x.id] = dimGap[x.id] + 10; more = true; } });
        if (!more) break;
        dims.set({ dims: defs });
      }
    }
    tagDims();
  }
  K.follow(U.cam, function () { updDims(); });

  // ---- section inset of a 1 m strip (plan section 6), where the gauge was
  var sec = document.createElement('div'); sec.className = 'v2sec'; sec.dataset.v2kind = 'dim'; sec.dataset.v2perm = '1';
  sec.innerHTML = '<div class="k">SECTION, 1 M STRIP</div>';
  m.appendChild(sec);
  var secSvg = document.createElementNS(SVGNS, 'svg'); secSvg.setAttribute('viewBox', '0 0 340 150'); secSvg.setAttribute('width', '340'); secSvg.setAttribute('height', '150');
  sec.appendChild(secSvg);
  var secT = document.createElement('div'); secT.className = 't'; sec.appendChild(secT);
  var spAnchor = null;
  function svgEl(tag, a, parent) { var e = document.createElementNS(SVGNS, tag); for (var k in a) e.setAttribute(k, a[k]); (parent || secSvg).appendChild(e); return e; }
  function drawSection(kind) {
    while (secSvg.firstChild) secSvg.removeChild(secSvg.firstChild);
    var res = sui.res; if (!res || !kind) return;
    var dist = kind === 'dist', W = 170, x0 = 46, y0 = 30, k = 0.42, T = Math.max(40, st.t * k);
    var Hs = Math.max(150, Math.ceil(y0 + T + 46)); secSvg.setAttribute('viewBox', '0 0 340 ' + Hs); secSvg.setAttribute('height', Hs); // M8: room for the spacing dim above the caption
    var sc = T / st.t, cv = st.cover * sc, d1 = st.dia * sc, d2 = st.dia2 * sc;
    svgEl('rect', { x: x0, y: y0, width: W, height: T, fill: '#d5d9de', stroke: '#14243a', 'stroke-width': 0.8 });
    // the bars cut by this section are dots; the bars along it are one line
    var dotS = dist ? st.s2 : st.s, dotD = Math.max(3, dist ? d2 : d1), lineD = Math.max(2, dist ? d1 : d2);
    var yMain = y0 + T - cv - Math.max(3, d1) / 2, yTop = yMain - Math.max(3, d1) / 2 - Math.max(2, d2) / 2;
    var yDot = dist ? yTop : yMain, yLine = dist ? yMain : yTop;
    svgEl('line', { x1: x0 + 4, x2: x0 + W - 4, y1: yLine, y2: yLine, stroke: '#5d6b7c', 'stroke-width': lineD, 'stroke-linecap': 'round', opacity: 0.6 });
    var n = Math.floor(1000 / dotS), dx = W / 1000 * dotS, xs = [];
    for (var i = 0; i <= n; i++) { var x = x0 + 4 + i * dx; if (x > x0 + W - 3) break; xs.push(x); svgEl('circle', { cx: x, cy: yDot, r: dotD / 2, fill: '#3c4652' }); }
    var bad = sui.failed && ((dist && (sui.mode === 'spacing')) || (!dist && (sui.mode === 'bend' || sui.mode === 'yield')));
    // dimension lines: t on the left, d and cover on the right, one bar spacing under the strip
    K.svgDim(secSvg, [x0, y0 + T], [x0, y0], st.t + ' mm', { away: [x0 + 50, y0 + T / 2], gap: 14 });
    var gd = K.svgDim(secSvg, [x0 + W, y0], [x0 + W, yMain], 'd ' + Math.round(res.r.d_mm) + ' mm', { away: [x0 + W - 50, y0 + T / 2], gap: 14 });
    var td = gd.querySelector('text'); // M8: d reads level at every thickness (it turned upright from t 200)
    if (td && /rotate\(-?9/.test(td.getAttribute('transform') || '')) { td.removeAttribute('transform'); td.setAttribute('x', x0 + W + 22); td.setAttribute('y', (y0 + yMain) / 2 + 4); td.style.textAnchor = 'start'; }
    K.svgDim(secSvg, [x0 + W, yMain + Math.max(3, d1) / 2], [x0 + W, y0 + T], 'cover ' + st.cover + ' mm', { away: [x0 + W - 50, y0 + T / 2], gap: 14 });
    if (xs.length >= 2) {
      var g = K.svgDim(secSvg, [xs[0], y0 + T], [xs[1], y0 + T], dotS + ' mm', { away: [xs[0], y0], gap: 16, cls: bad ? 'bad' : '' });
      if (bad) g.setAttribute('style', 'color:var(--red)');
      var tx = g.querySelector('text');
      spAnchor = tx ? [96 + 8 + parseFloat(tx.getAttribute('x')), 900 - 16 - sec.offsetHeight + 22 + parseFloat(tx.getAttribute('y'))] : null;
    }
    secT.textContent = dist ? st.dia2 + ' mm distribution bars at ' + st.s2 + ' mm on ' + st.dia + ' mm main bars'
      : st.dia + ' mm bars at ' + st.s + ' mm' + (res.two ? ', ' + st.dia2 + ' mm bars at ' + st.s2 + ' mm on top' : '') + ', cover ' + st.cover + ' mm';
  }

  // ---- change tag: on the spacing in the inset, beside the slab for the rest (thickness too: S4 pitfall, never on a dim value)
  function proj(x, y, z) { U.cam.updateMatrixWorld(); var p = new R.Vector3(x, y, z).project(U.cam); return [(p.x + 1) / 2 * 1600, (1 - p.y) / 2 * 900]; }
  function tagAt(id) {
    if ((id === 's' || id === 's2') && spAnchor && sec.style.display !== 'none') return function () { return spAnchor; };
    return function () { var B = S.BASE; var p = proj(B.x + st.lx / 2 + S.BW, S.HS + st.t / 1000, B.z + st.ly / 2 + S.BW); return [p[0] + 18, p[1]]; };
  }
  function tagText(id) {
    switch (id) {
      case 't': return 'thickness ' + mm(st.t);
      case 's': return (curTask === 1 ? 'short span bars at ' : 'main bars at ') + mm(st.s);
      case 's2': return (curTask === 1 ? 'long span bars at ' : 'distribution bars at ') + mm(st.s2);
      case 'dia2': return st.dia2 + ' mm distribution bars';
    }
    return '';
  }
  var pendingTag = null;
  function markTags() { m.querySelectorAll('.v2k-tag').forEach(function (e) { e.dataset.v2kind = 'value'; e.dataset.v2perm = '0'; }); }
  S.on('change', function (key) { if (!quiet) pendingTag = key; });

  // ---- every redraw: panel values and checks, section, dimension lines, the pending change tag
  // undo stays within the open step (plan OPEN 2): a step 1 value that changes while step 2 is open (Ctrl+Z, Start
  // again) reopens step 1, so a Test always judges the step whose control changed
  var snap1 = null;
  function step1Values() { return STEPS[curTask][0].change.map(function (k) { return st[CTL[k].id]; }).join('|'); }
  function onDraw(res) {
    if (st.task !== curTask) build(st.task);
    if (snap1 && panel.step().index > 0 && step1Values() !== snap1) { snap1 = null; panel.complete(0, false); panel.goToStep(0, true); }
    // through the panel's own set (quiet: no new undo mark), so a value changed elsewhere (undo, Start again) makes the
    // step "Not tested yet" again
    quiet = true; panel.setValues(fromSt(), true); quiet = false;
    panel.setChecks(shown(res));
    var d = stepDef();
    drawSection(d && d.sec); updDims();
    if (pendingTag) {
      var txt = tagText(pendingTag);
      if (txt) { // beside the member (never centred on the thickness value), placed at once (the kit places it a frame later)
        var at = tagAt(pendingTag), xy = at();
        tags.show(pendingTag, at, txt, { cls: 'v2side' }); markTags();
        m.querySelectorAll('.v2k-tag').forEach(function (e) { if (e.textContent === txt && xy) { e.style.left = xy[0].toFixed(1) + 'px'; e.style.top = xy[1].toFixed(1) + 'px'; } });
      }
      pendingTag = null;
    }
  }
  S.on('draw', onDraw);
  S.on('testStart', function () { judged = -1; if (panel) { panel.testing(); panel.setChecks(shown(sui.res || S.compute())); } tags.clear(); updVis(); });
  S.on('testEnd', function (P, res) {
    if (!panel) return;
    res = res || sui.res;
    var id = panel.step().id;
    if (id === 'read') seenDrawing = true;
    var pass = stepPass(id, res);
    panel.result(pass);
    judged = panel.step().index;
    panel.setChecks(shown(res));
    // R1: a step whose check fails never ends on the green Holds banner (the slab type is not a load scene)
    if (!pass && !sui.failed && id !== 'read') {
      var c = checks(res), d = stepDef(), bad = d && d.check.filter(function (k) { return c[k] && c[k].ok === false; })[0];
      U.banner({ t: bad === 'type' ? 'Wrong slab type' : (CKL[bad] || 'A check') + ' fails', b: '' });
    }
    panel.showLink('compare', true);
    var d = stepDef(); drawSection(d && d.sec);
  });

  // ---- intro: before each task (after the course's Start), and from the panel's Task link
  var introIdx = -1;
  function openIntro() {
    if (!intro || intro.isOpen()) return;
    panel.show(false); updVis();
    intro.show().then(function () {
      panel.show(true); updVis();
      if (curTask === 0 && panel.step().index === 0) S.say('s2v03'); // how to pick the slab type (plan section 8)
    });
  }
  // v3: no practice intro card (the instruction card says what to do); Imani still says the task's line, and on Task 46
  // how to pick the slab type, unless the trainee has already changed something
  var changes = 0;
  S.on('change', function () { changes++; });
  function sayIntro() {
    var c0 = changes, p = S.say(introFor(curTask).clip);
    if (curTask === 0 && p && p.then) p.then(function () { if (changes === c0 && curTask === 0 && panel && panel.step().index === 0) S.say('s2v03'); });
  }
  // v3 (SPEC 1): the one line after Test in the instruction card, from the same checks as the panel and the Test (R1)
  function result() {
    var s = panel && panel.step(); if (!s || sui.busy || !s.tested || judged !== s.index) return null;
    var res = sui.res || S.compute(), c = checks(res), d = stepDef();
    if (s.id === 'read' && drawVerdict && !drawVerdict.ok) return { ok: false, text: 'As drawn, the panel fails. Press Next to make it pass.' };
    if (stepPass(s.id, res)) return { ok: true, text: X.lastStep() ? 'The slab holds. Every check passes.' : 'This step passes. Press Next.' };
    var bad = d && d.check.filter(function (k) { return c[k] && c[k].ok === false; })[0];
    var head = !bad ? 'It fails.' : bad === 'rest' ? c.rest.text : (bad === 'steel2' && curTask === 1 ? 'Long span steel' : CKL[bad]) + ' fails.';
    return { ok: false, text: head + (bad && c[bad].hint ? ' ' + c[bad].hint : '') };
  }
  function closeIntro() { if (intro && intro.isOpen()) { var b = intro.el.querySelector('.v2k-start'); if (b) b.click(); } }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && intro && intro.isOpen()) closeIntro(); });

  // ---- visibility: dimension lines and the inset hide during the Test, Compare and the intro
  function updVis() {
    var open = !!(intro && intro.isOpen());
    if (document.body.classList.contains('v2s-untested')) { // M10: before the Test no hidden verdict for a screen reader
      var pc = document.querySelector('#v2kPanel .v2k-cur .v2k-cnt'); if (pc && pc.getAttribute('aria-label') !== 'Show the checks') pc.setAttribute('aria-label', 'Show the checks');
      var sr = document.querySelector('#v2kPanel .v2k-sr'); if (sr && /[✓✕]|checks? pass|fails/.test(sr.textContent)) sr.textContent = '';
    } else { var pc2 = document.querySelector('#v2kPanel .v2k-cur .v2k-cnt'); if (pc2 && pc2.hasAttribute('aria-label')) pc2.removeAttribute('aria-label'); }
    var eb = document.querySelector('#rail button[data-k="eye"]'); // M1: the See inside button shows on only while the view is on
    if (eb && eb.classList.contains('on') !== !!sui.eye && U.toolOn) U.toolOn('eye', !!sui.eye);
    var on = !sui.busy && !sui.cmp && !sui.failed && !open && U.cam.position.y > S.HS; // plan dims read from above only (seen from under the soffit they cut across the view)
    if (on !== dimsOn) { dimsOn = on; dims.show(on); tagDims(); }
    var d = stepDef();
    sec.style.display = d && d.sec && !sui.cmp && !open ? '' : 'none';
  }
  function fit() { if (window.V3) return; var r = stage.getBoundingClientRect(); if (panel && r.width) panel.fit(r.width / 1600); } // v3: the card has its own layout
  window.addEventListener('resize', fit);
  function loop() {
    try {
      if (window.__live && typeof U.idx === 'number' && U.idx !== introIdx) { introIdx = U.idx; if (st.task === U.idx && curTask === U.idx) (window.V3 ? sayIntro : openIntro)(); else introIdx = -1; } // B6: only once the panel and card of that task are built (build() replaces the card)
      updVis();
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  build(st.task); onDraw(sui.res || S.compute()); requestAnimationFrame(loop);

  // ---- QA: a QA call acts as the trainee pressing Start on the intro card first
  window.addEventListener('load', function () {
    var V = window.__v2; if (!V) return;
    Object.keys(V).forEach(function (k) {
      var fn = V[k]; if (typeof fn !== 'function' || k === 'state' || k === 'cam') return;
      V[k] = function () { closeIntro(); return fn.apply(V, arguments); };
    });
  });
  function rectOf(n) { var c = document.getElementById('cv').getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  S.v2ui = {
    mount: m, panel: function () { return panel; }, intro: function () { return intro; }, dimsKit: dims, closeIntro: closeIntro, result: result,
    stepDef: stepDef, checks: checks, stepPass: stepPass, ownOf: ownOf, steps: STEPS, task: function () { return curTask; },
    dims: function () {
      updVis(); if (!dimsOn) return [];
      updDims();
      var out = [], vals = { lx: st.lx * 1000, ly: st.ly * 1000, t: st.t };
      dims.svg.querySelectorAll('g[data-dim]').forEach(function (g) {
        var id = g.getAttribute('data-dim'), t = g.querySelector('text'); if (!t) return;
        out.push({ axis: id === 't' ? 'h' : 'w', id: id, value: vals[id], text: t.textContent, rect: rectOf(t) });
      });
      return out;
    }
  };
})();

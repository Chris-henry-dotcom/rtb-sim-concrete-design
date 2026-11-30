/* BDCBD501 S2 slab lab v2: QA hooks window.__v2 (fix/V2-PATTERN.md section 7, plan S2 section 9 row 7b). No effect on
   the trainee: nothing here runs unless a QA script calls it. Inputs go through the lab's own handlers (the old panel's
   stepper buttons, the kit panel's primary button, the tool rail). */
(function () {
  'use strict';
  var S = window.__S2; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var last = null; // the last Test result

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function idle() { // no Test running, no camera flight, no pending redraw
    for (var i = 0; i < 1800 && (ui.busy || ui.raf || U.busy); i++) await wait(50);
    await wait(950);
  }
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function proj(v) { var r = cvRect(), p = v.clone().project(U.cam); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height }; }
  function boxRect(b) {
    var xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var p = proj(new R.Vector3(x, y, z)); xs.push(p.x); ys.push(p.y); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function elRect(el) { var c = cvRect(), r = el.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function shown(el) {
    if (!el || !el.isConnected) return false;
    var cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function clickStep(key, dir) { // the old panel's own stepper button (hidden, its handler still runs bump)
    var b = document.querySelector('#dl button[data-k="' + key + '"][data-d="' + dir + '"]');
    if (b && !b.disabled) b.click(); else S.bump(key, dir);
  }
  function stepTo(key, v) {
    var list = key === 'dia' || key === 'dia2' ? S.DIAS : key === 's' || key === 's2' ? S.SPACINGS : null;
    for (var i = 0; i < 80 && st[key] !== v; i++) {
      var before = st[key], dir = list ? (list.indexOf(v) > list.indexOf(st[key]) ? 1 : -1) : (v > st[key] ? 1 : -1);
      clickStep(key, dir); if (st[key] === before) break;
    }
  }
  function panel() { return S.v2ui && S.v2ui.panel ? S.v2ui.panel() : null; }
  // gate walker (8a): after each control it calls set() with the column keys it knows (here only the unchanged cover).
  // Such a call puts the open task and step back where the last over() or design set() left them, and gives the
  // panel controls the kit re-rendered the QA ids (data-qa-i) their earlier nodes had, matched by label.
  var home = null, qaIds = [];
  function qaLabel(e) { return (e.getAttribute('aria-label') || e.title || e.textContent || e.getAttribute('data-k') || e.name || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 50); }
  function snapIds() {
    document.querySelectorAll('[data-qa-i]').forEach(function (e) { var i = e.getAttribute('data-qa-i'), l = qaLabel(e); if (!qaIds.some(function (q) { return q.i === i; })) qaIds.push({ i: i, l: l, cnt: e.classList.contains('v2k-cnt'), pri: e.classList.contains('v2k-pri') }); });
  }
  function remember() { var p = panel(); if (p) home = { task: st.task, step: p.step().index }; snapIds(); }
  function heal() {
    qaIds.forEach(function (q) {
      if (document.querySelector('[data-qa-i="' + q.i + '"]')) return;
      var c = [].filter.call(document.querySelectorAll('#stage button, #stage input, #stage select, #stage [role="button"], #stage [role="slider"]'), function (e) { return !e.hasAttribute('data-qa-i') && (qaLabel(e) === q.l || (q.cnt && e.classList.contains('v2k-cnt')) || (q.pri && e.classList.contains('v2k-pri'))); })[0]; // the primary button's label follows the phase (Test this design, Try again)
      if (c) c.setAttribute('data-qa-i', q.i);
    });
  }
  var DESIGN = ['t', 's', 's2', 'dia2', 'ty', 'bd'];
  async function set(o) {
    var design = Object.keys(o).some(function (k) { return DESIGN.indexOf(k) >= 0; });
    if (!design) { // a restore call: back to the home step
      await idle();
      Object.keys(o).forEach(function (k) { if (k in st && st[k] !== o[k]) stepTo(k, o[k]); });
      var p0 = panel();
      if (home && st.task === home.task && p0 && p0.step().index !== home.step) { p0.goToStep(home.step, true); S.req(); }
      if (ui.cmp) { var k = document.getElementById('dlX'); if (k) k.click(); } // views the walker opened close again
      if (U.fxOn && U.showFx) U.showFx(false);
      await idle(); heal(); return;
    }
    await idle();
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'ty' || k === 'bd') { var p = panel(); if (p && p.getValues().hasOwnProperty(k)) p.setValues((function () { var x = {}; x[k] = v; return x; })(), true); else { st[k] = v; S.req(); } return; }
      stepTo(k, v);
    });
    await idle(); remember();
  }
  async function goTask(t, stepIdx) {
    if (U.idx !== t && U.goStep) { U.goStep(t); await wait(500); }
    if (st.task !== t) { S.preset(t); S.draw(); }
    await idle();
    var p = panel(); if (p && typeof stepIdx === 'number') { p.goToStep(stepIdx, true); S.req(); }
    await idle();
  }
  // presets that FAIL by each cause, each in the step where its cause is a control (plan S2 section 9 row 7b)
  var OVER = {
    bend: { task: 0, step: 0, set: { ty: 'one', t: 150, s: 150, dia2: 8, s2: 250 } },              // As 661 > 524
    defl: { task: 0, step: 0, set: { ty: 'one', t: 150, s: 100, dia2: 8, s2: 250 } },              // L/d 37.0 > 23.8
    spacing: { task: 0, step: 1, set: { ty: 'one', t: 200, s: 125, dia2: 8, s2: 250 } },           // 201 < 260 mm²/m
    yield: { task: 1, step: 1, set: { ty: 'two', bd: 'short', t: 100, s: 100, s2: 150 } }          // long span 524 < 619
  };

  function overlays() {
    var out = [];
    (U.labels || []).forEach(function (l) {
      if (!shown(l.el)) return;
      var id = l.id || '', kind = id === 'l4x' ? 'failure' : id === 'l4e' ? 'failure' : /^l4[qp]/.test(id) ? 'label' : 'other';
      out.push({ text: l.el.textContent.trim(), rect: elRect(l.el), kind: kind, permanent: !ui.busy && kind !== 'failure', id: id });
    });
    var m = document.getElementById('v2ui');
    if (m) m.querySelectorAll('[data-v2kind]').forEach(function (el) {
      if (!shown(el)) return;
      out.push({ text: el.textContent.trim(), rect: elRect(el), kind: el.dataset.v2kind, permanent: el.dataset.v2perm === '1' });
    });
    return out;
  }
  function slabBox3() {
    var B = S.BASE, W = st.lx / 2 + S.BW, D = st.ly / 2 + S.BW;
    return new R.Box3(new R.Vector3(B.x - W, S.HS - S.P.A, B.z - D), new R.Vector3(B.x + W, S.HS + st.t / 1000, B.z + D));
  }

  window.__v2 = {
    ready: async function () { for (var i = 0; i < 400 && !(window.__live && ui.res); i++) await wait(50); await idle(); return true; },
    state: function () {
      snapIds(); heal(); if (!home) remember();
      var r = ui.res || S.compute(), p = panel(), sp = p ? p.step() : null;
      return { t: st.t, s: st.s, s2: st.s2, dia: st.dia, dia2: st.dia2, cover: st.cover, lx: st.lx, ly: st.ly, ty: st.ty, bd: st.bd,
        task: st.task, step: sp ? sp.id : U.idx, stepIndex: sp ? sp.index : null, phase: sp ? sp.phase : null, pill: U.idx,
        view: ui.eye ? 'inside' : 'normal', compare: !!ui.cmp, b: st.lx * 1000, h: st.t, // b, h: the slab's plan width (lx) and thickness, the gate's w and h dimension values
         mode: ui.mode, calcMode: r.mode, pass: r.pass, failed: !!ui.failed,
        util: Math.max(r.uB, r.uK, r.uD, r.uB2) / 100, ok: r.ok };
    },
    set: set,
    over: async function (cause) {
      var o = OVER[cause]; if (!o) throw new Error('unknown cause ' + cause);
      // values first, then the step: a step 1 value set while step 2 is open reopens step 1 (v2ui.js onDraw)
      await goTask(o.task, o.step); await set(o.set);
      var p = panel(); if (p && typeof o.step === 'number' && p.step().index !== o.step) { p.goToStep(o.step, true); S.req(); await idle(); }
      remember();
      return window.__v2.state();
    },
    test: async function () {
      await idle();
      var p = panel(), b = p && p.el.querySelector('.v2k-pri');
      if (b && !b.disabled && b.getAttribute('data-phase') === 'ready') b.click(); else S.test();
      await wait(100); for (var i = 0; i < 1800 && ui.busy; i++) await wait(50);
      var f = S.v2 && S.v2.fail && S.v2.fail.last ? S.v2.fail.last() : null, bn = document.getElementById('banner');
      last = f || { failed: !!ui.failed, part: ui.mode ? 'slab' : null, cause: ui.mode, sentence: bn ? bn.textContent.trim() : '' };
      return last;
    },
    replay: async function () {
      if (S.v2 && S.v2.fail && S.v2.fail.replay) return S.v2.fail.replay();
      return window.__v2.test();
    },
    eye: async function (on) {
      await idle();
      if (!!on !== !!ui.eye) { var b = document.querySelector('#rail button[data-k="eye"]'); if (b) b.click(); else S.eye(); }
      await wait(400); return ui.eye;
    },
    storeys: async function () { return 1; }, // a slab has no storeys
    memberRect: function () { return boxRect(slabBox3()); },
    overlays: overlays,
    marks: async function (on) { // hides or shows ONLY the failure marks (gate check 7), then lets a frame render
      var f = S.v2 && S.v2.fail && S.v2.fail.showMarks; if (!f) return false;
      var r = f(on !== false); await wait(400); return r;
    },
    dims: function () { return S.v2ui && S.v2ui.dims ? S.v2ui.dims() : []; },
    highlights: function () {
      if (S.v2 && S.v2.look && S.v2.look.highlights) return S.v2.look.highlights();
      var out = [], P = S.P;
      if (P.scene && ui.eye && P.parts.bars) out.push({ part: 'bars', rect: window.__v2.memberRect() });
      if (P.parts.crackG) out.push({ part: 'cracks', rect: window.__v2.memberRect() });
      return out;
    },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c.position.toArray(), target: t ? t.toArray() : null, fov: c.fov }; },
    view: function () { return Promise.resolve(false); }
  };
})();

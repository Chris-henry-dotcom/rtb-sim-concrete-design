/* BDCBD501 S5 soil and footing lab v2: QA hooks window.__v2 (fix/BRIEF-v2-cdlab.md section 4). No effect on the
   trainee: nothing here runs unless a QA script calls it. Inputs go through the lab's own handlers (the old panel's
   steppers and slider, still in the page; the tool rail).
   S5 mapping of the contract: OUR member is the pad footing; state().b = footing width B in mm, state().h = footing
   thickness h in mm (so the gate's width and height dimension checks read the footing); causes 'bearing', 'punch',
   'shear', 'bend'. */
(function () {
  'use strict';
  var S = window.__S5; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var last = null;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function idle() {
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
  function clickStep(key, dir) {
    var b = document.querySelector('#dl button[data-k="' + key + '"][data-d="' + dir + '"]');
    if (b && !b.disabled) { b.click(); return true; }
    S.bump(key, dir); return true;
  }
  function stepTo(key, v, list) {
    for (var i = 0; i < 80 && st[key] !== v; i++) {
      var before = st[key], dir = list ? (list.indexOf(v) > list.indexOf(st[key]) ? 1 : -1) : (v > st[key] ? 1 : -1);
      clickStep(key, dir); if (st[key] === before) break;
    }
  }
  function slideB(v) { // the old panel's B slider, as a trainee drags it
    var sl = document.getElementById('dlB'); if (!sl) { st.B = v; S.req(); return; }
    sl.value = String(v); sl.dispatchEvent(new Event('input', { bubbles: true })); sl.dispatchEvent(new Event('change', { bubbles: true }));
  }
  var MAP = { storeys: 'n', barDia: 'dia', barS: 's', cover: 'cover', gk: 'gk', qk: 'qk', h: 'h', n: 'n', dia: 'dia', s: 's' };
  async function set(o) {
    // only a running Test blocks an input (a camera flight does not: the gate times the dimension update from the input)
    for (var i = 0; i < 1800 && (ui.busy || ui.raf); i++) await wait(50);
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'b' || k === 'B') { slideB(k === 'b' ? v / 1000 : v); return; }
      if (k === 'sw') { var w = document.getElementById('dlW'); if (w && w.checked !== !!v) w.click(); return; }
      var key = MAP[k]; if (!key) return; // column-only keys of the generic gate (nBars, linkS, ...) do not apply here
      stepTo(key, v, key === 'dia' ? S.DIAS : key === 's' ? S.SPACINGS : null);
    });
    await idle();
  }
  // presets that FAIL by each cause, under Task 55's own loads (calc: B 2.25 q 266.7 > 200; B 2.6 h 300 face shear;
  // B 2.6 h 500 Y12 at 100 shear at d; B 2.6 h 600 Y12 at 150 bending)
  var OVER = {
    // review MED-4 (S4 M5 rule): each preset fails only the rule its event shows (bearing alone; punching with shear at
    // d, which always fails with it at B 2.6)
    bearing: { b: 2250, h: 500, barDia: 16, barS: 150 },
    settle: { b: 2450, h: 500, barDia: 16, barS: 150 }, // v3: q up to 1.2 qa, the soil settles (no shear failure)
    punch: { b: 2600, h: 300, barDia: 20, barS: 100 },
    shear: { b: 2600, h: 500, barDia: 12, barS: 100 },
    bend: { b: 2600, h: 600, barDia: 12, barS: 150 }
  };
  var PASS = { b: 2600, h: 450, barDia: 16, barS: 100 };
  async function goTask(i) {
    if (U.idx !== i && U.goStep) { U.goStep(i); await wait(500); }
    var T = S.tasks[i]; // the task's own building loads (a QA restore may have changed the storeys)
    if (st.task !== i || st.n !== T.n || st.gk !== T.gk || st.qk !== T.qk || !!st.sw !== !!T.sw) { S.preset(i); S.draw(); }
    if (S.v2ui) S.v2ui.closeIntro();
  }
  function overlays() {
    var out = [];
    (U.labels || []).forEach(function (l) {
      if (!shown(l.el)) return;
      var id = l.id || '', kind = /^bw/.test(id) ? 'failure' : /^(nA|nU|q)/.test(id) ? 'value' : /^(cv|cmp)/.test(id) ? 'label' : 'other';
      out.push({ text: l.el.textContent.trim(), rect: elRect(l.el), kind: kind, permanent: !ui.busy && kind !== 'failure', id: id });
    });
    ['v2ui', 'v2scene-lv'].forEach(function (mid) {
      var mnt = document.getElementById(mid);
      if (mnt) mnt.querySelectorAll('[data-v2kind]').forEach(function (el) {
        if (!shown(el)) return;
        out.push({ text: el.textContent.trim(), rect: elRect(el), kind: el.dataset.v2kind, permanent: el.dataset.v2perm === '1' });
      });
    });
    return out;
  }
  function padBox() {
    var sc = S.v2.scene && S.v2.scene.pad;
    if (sc) { sc.updateMatrixWorld(true); return new R.Box3().setFromObject(sc); }
    var B = st.B, h = st.h / 1000;
    return new R.Box3(new R.Vector3(-B / 2, S.FB, -B / 2), new R.Vector3(B / 2, S.FB + h, B / 2));
  }

  window.__v2 = {
    ready: async function () { for (var i = 0; i < 400 && !(window.__live && S.v2.scene && S.v2.scene.pad); i++) await wait(50); await idle(); return true; },
    state: function () {
      var r = ui.res || S.compute(), rr = r.r;
      var util = Math.max(r.uS, r.uB, r.uP, r.uV) / 100;
      return { b: Math.round(st.B * 1000), h: st.h, B: st.B, storeys: st.n, storeyH: 3500, barDia: st.dia, barS: st.s, cover: st.cover,
        N: rr.N_kN, Nu: rr.Pu_kN, q: rr.qreal_kPa, qa: r.qa, capacity: null, util: r.pass ? Math.min(util, 0.999) : Math.max(util, 1),
        mode: r.mode, pass: r.pass, step: U.idx, task: st.task, view: S.k.eye ? 'inside' : 'normal', failed: !!ui.v2failed };
    },
    set: set,
    over: async function (cause) { if (!OVER[cause]) throw new Error('unknown cause ' + cause); await goTask(1); await set(OVER[cause]); return window.__v2.state(); },
    pass: async function () { await goTask(1); await set(PASS); return window.__v2.state(); },
    test: async function () {
      await idle();
      // R1: a whole-design test is shown on the last step, whose "What you check" lists every check, so the panel
      // always agrees with the event
      var p = S.v2ui && S.v2ui.panel && S.v2ui.panel();
      if (p && p.goToStep) { try { p.goToStep(2, true); p.complete(0); p.complete(1); } catch (e) { /* kit without force */ } }
      var t0 = S.X.scope; S.X.scope = null; // QA tests the whole design (every check), whichever panel step is open
      try { await S.test(); } finally { S.X.scope = t0; }
      var f = S.v2.fail ? S.v2.fail.last() : null;
      last = ui.v2failed && f ? f : { failed: false, part: null, cause: null, sentence: '' };
      return last;
    },
    replay: async function () { if (S.v2.fail && S.v2.fail.replay) { var t0 = S.X.scope; S.X.scope = null; try { return await S.v2.fail.replay(); } finally { S.X.scope = t0; } } return window.__v2.test(); },
    eye: async function (on) {
      await idle();
      if (!!on !== !!S.k.eye) { var b = document.querySelector('#rail button[data-k="eye"]') || document.querySelector('button[data-tool="eye"]'); if (b) b.click(); else S.eye(); }
      await wait(400); return S.k.eye;
    },
    storeys: async function (n) { await set({ storeys: n }); return st.n; },
    memberRect: function () { return boxRect(padBox()); },
    overlays: overlays,
    dims: function () { return S.v2ui && S.v2ui.dims ? S.v2ui.dims() : []; },
    highlights: function () { return S.v2.fail && S.v2.fail.highlights ? S.v2.fail.highlights() : []; },
    marks: function (on) { return S.v2.fail ? S.v2.fail.marks(on) : false; },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c.position.toArray(), target: t ? t.toArray() : null, fov: c.fov }; },
    view: function () { return Promise.resolve(false); }
  };
})();

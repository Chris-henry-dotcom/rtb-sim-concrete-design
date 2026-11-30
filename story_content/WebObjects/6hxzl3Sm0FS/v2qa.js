/* BDCBD501 S3 beam lab v2: QA hooks window.__v2 (pattern S4 v2qa.js, fix/BRIEF-v2-cdlab.md section 4). Builder A file.
   No effect on the trainee: nothing here runs unless a QA script calls it. Inputs go through the kit panel's own
   onChange path (the same one a click takes). Causes for over(cause): 'bend', 'crush', 'shear' (links too weak),
   'shearS' (links too far apart), 'shearM' (below the minimum links), 'defl', 'detail' (presets: plan section 5.2,
   numbers from calc). Optional richer data from the other v2 files when present: S3.v2fail.{last, replay,
   highlights, marks}, S3.v2look.{highlights}. */
(function () {
  'use strict';
  var S = window.__S3; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var last = null;
  function F() { return S.v2fail || (S.v2 && S.v2.fail) || null; } // v2fail.js registers both names

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function introOpen() { var i = S.v2ui && S.v2ui.intro && S.v2ui.intro(); return !!(i && i.isOpen()); }
  async function idle() {
    for (var i = 0; i < 2400 && (ui.busy || ui.raf || U.busy); i++) await wait(50); // up to 120 s under swiftshader
    await wait(950);
  }
  // the intro card of a task can open a little after the panel is built: watch for 3 s and close it each time it shows
  // (gate 8a: a card that opened after a one-time check sat over the lab and every tool click went to it)
  async function closeIntro() {
    for (var j = 0; j < 30; j++) {
      if (introOpen()) { var b = document.querySelector('.v2k-ovl.show .v2k-start'); if (b) b.click(); await wait(400); }
      else await wait(100);
    }
  }
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function proj(v) {
    var r = cvRect(); v = v.clone(); if (U.G) { U.G.updateMatrixWorld(); U.G.localToWorld(v); }
    U.cam.updateMatrixWorld(); var p = v.project(U.cam);
    return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height };
  }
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
  var MAP = { b: 'b', h: 'h', cover: 'cover', nBars: 'n', barDia: 'dia', linkDia: 'ld', linkS: 'sv', n: 'n', dia: 'dia', ld: 'ld', sv: 'sv' };
  async function set(o) {
    await idle(); await closeIntro();
    var p = S.v2ui && S.v2ui.panel, vals = {};
    Object.keys(o).forEach(function (k) { if (MAP[k]) vals[MAP[k]] = o[k]; });
    Object.keys(vals).forEach(function (k) {
      if (st.task === 0 && (k === 'b' || k === 'h')) return; // Task 43: b 275 and d 450 are given
      if (p && p.get(k) !== undefined) p.setValues((function () { var x = {}; x[k] = vals[k]; return x; })(), true);
      if (st[k] !== vals[k]) S.setv(k, vals[k]);
    });
    await idle();
  }
  // presets that FAIL by each cause (plan section 5.2, all calc): [task, design]
  var OVER = {
    bend: [0, { n: 5, dia: 16, ld: 10, sv: 300, cover: 25 }],
    crush: [1, { b: 250, h: 575, cover: 25, n: 3, dia: 32, ld: 10, sv: 200 }],
    shear: [1, { b: 225, h: 625, cover: 25, n: 3, dia: 32, ld: 6, sv: 250 }],
    shearS: [0, { n: 4, dia: 20, ld: 10, sv: 350, cover: 25 }],
    shearM: [0, { n: 4, dia: 20, ld: 8, sv: 300, cover: 25 }],
    defl: [1, { b: 325, h: 525, cover: 25, n: 3, dia: 32, ld: 8, sv: 150 }],
    detail: [0, { n: 4, dia: 32, ld: 10, sv: 300, cover: 25 }]
  };
  async function goTask(ti) { return window.__v2.task(ti); }
  async function lastStep() { // every mode plays only in the last kit step
    var p = S.v2ui && S.v2ui.panel; if (!p) return;
    var n = S.KSTEPS[st.task].length - 1;
    p.goToStep(n, true); await wait(300);
  }
  var PART = { bend: 'bottom bars at mid span', crush: 'concrete at the top', shear: 'stirrups near the supports', defl: 'beam', detail: 'bottom bars' };
  function causeName(m, res) { return m; }
  function state() {
    var r = ui.res || S.compute(), m = r.modes[0] || null;
    return { b: st.b, h: st.h, cover: st.cover, nBars: st.n, barDia: st.dia, linkDia: st.ld, linkS: st.sv, span: st.L, d: r.d,
      w: r.w, M: r.M, V: r.V, util: Math.max(r.uB, r.uV, r.uD) / 100, mode: m, cause: m ? S.causeOf(m, r) : null, modes: r.modes.slice(),
      pass: r.pass, step: U.idx, kstep: ui.kstep, task: st.task, view: ui.eye ? 'inside' : 'normal', failed: !!(ui.last && !ui.last.pass),
      intro: introOpen(), compare: !!ui.cmp };
  }
  function overlays() {
    var out = [];
    (U.labels || []).forEach(function (l) {
      if (!shown(l.el)) return;
      var id = l.id || '', kind = /call/.test(id) ? 'failure' : /^l3(c1|c2|bmd|sfd|dx)/.test(id) ? 'label' : 'other';
      out.push({ text: l.el.textContent.trim(), rect: elRect(l.el), kind: kind, permanent: !ui.busy && kind !== 'failure' && !/^l3(c1|c2|bmd|sfd|dx)/.test(id), id: id });
    });
    var m = document.getElementById('v2ui');
    if (m) {
      m.querySelectorAll('[data-v2kind]').forEach(function (el) { if (shown(el)) out.push({ text: el.textContent.trim(), rect: elRect(el), kind: el.dataset.v2kind, permanent: el.dataset.v2perm === '1' }); });
      m.querySelectorAll('.v2k-tag').forEach(function (el) { if (shown(el)) out.push({ text: el.textContent.trim(), rect: elRect(el), kind: 'value', permanent: false }); });
      m.querySelectorAll('svg.v2k-dims text').forEach(function (el) { if (shown(el)) out.push({ text: el.textContent.trim(), rect: elRect(el), kind: 'dim', permanent: true }); });
    }
    return out;
  }
  function dims() {
    var list = S.v2ui && S.v2ui.dims ? S.v2ui.dims() : [], c = cvRect();
    return list.map(function (d) {
      var t = d.text, ax = /^b /.test(t) ? 'w' : /^h /.test(t) ? 'h' : /^span/.test(t) ? 'L' : /^sv/.test(t) ? 'sv' : '?';
      var v = +((t.match(/[\d.]+/) || [NaN])[0]);
      return { axis: ax, value: v, text: t, rect: { x: d.rect.x, y: d.rect.y, w: d.rect.w, h: d.rect.h } };
    });
  }
  function highlights() {
    var f = F() && F().highlights, l = S.v2look && S.v2look.highlights;
    if (f) return f(); if (l) return l();
    var out = []; if (S.groups.gCue.children.length) out.push({ part: 'cues', rect: window.__v2.memberRect() });
    return out;
  }

  window.__v2 = {
    ready: async function () {
      for (var i = 0; i < 2400 && !(window.__live && S.v2ui && S.v2ui.panel); i++) await wait(50);
      await closeIntro(); await idle(); return true;
    },
    state: state,
    set: set,
    causes: Object.keys(OVER),
    over: async function (cause) {
      var o = OVER[cause]; if (!o) throw new Error('unknown cause ' + cause);
      await goTask(o[0]); await lastStep(); await set(o[1]); return state();
    },
    test: async function () {
      await idle(); await closeIntro();
      var b = document.querySelector('.v2k-panel .v2k-pri, .v2k-panel button[data-phase]');
      if (b && !b.disabled && /Test|Try/.test(b.textContent)) { if (/Try/.test(b.textContent)) { b.click(); await wait(200); } b = document.querySelector('.v2k-panel button[data-phase]'); }
      if (b && !b.disabled && /Test/.test(b.textContent)) b.click(); else await S.test();
      await wait(100); for (var i = 0; i < 2400 && ui.busy; i++) await wait(50);
      var f = F() && F().last && ui.last && !ui.last.pass ? F().last() : null, L = ui.last || {};
      var why = document.querySelector('#why.show .chain li:last-child') || document.querySelector('#why.show p');
      last = f || { failed: !L.pass, part: L.pass ? null : PART[(L.modes || [])[0]] || 'beam', cause: L.pass ? null : causeName((L.modes || [])[0]),
        detail: L.cause || null, sentence: L.pass ? '' : (why ? why.textContent.trim() : '') };
      return last;
    },
    replay: async function () {
      await idle();
      var r = F() && F().replay ? await F().replay() : await window.__v2.test();
      for (var i = 0; i < 2400 && ui.busy; i++) await wait(50);
      return r;
    },
    eye: async function (on) {
      await idle();
      if (!!on !== !!ui.eye) { var b = document.querySelector('#rail button[data-k="eye"]'); if (b) b.click(); else S.eye(on); }
      await wait(400); return ui.eye;
    },
    storeys: async function () { return 1; }, // a beam has no storeys (column hook kept for the gate)
    memberRect: function () {
      var B = S.beam();
      return boxRect(new R.Box3(new R.Vector3(B.x0 - 0.15, B.y0, B.z - B.b / 2), new R.Vector3(B.x1 + 0.15, B.y1, B.z + B.b / 2)));
    },
    overlays: overlays,
    dims: dims,
    highlights: highlights,
    marks: function (on) { if (F() && F().marks) return F().marks(on); S.groups.gCr.visible = on !== false; S.groups.gCue.visible = on !== false; },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c.position.toArray(), target: t ? t.toArray() : null, fov: c.fov }; },
    view: function (name) { return S.v2look && S.v2look.view ? S.v2look.view(name) : Promise.resolve(false); },
    kstep: async function (i) { // kit step i, ready to test (a step left at 'Try again' after a failed Test is reset)
      await idle(); await closeIntro(); var p = S.v2ui && S.v2ui.panel;
      if (p) {
        p.goToStep(i, true); await wait(300);
        var b = p.el.querySelector('.v2k-pri[data-phase="fail"]'); if (b && !b.disabled) { b.click(); await wait(200); }
      }
      await idle(); return ui.kstep;
    },
    ksteps: function () { return S.KSTEPS[st.task].length; },
    // R1, R5: what "What you check" shows now (result line, counter, list) and whether the formulas card is open
    checks: function () {
      var p = S.v2ui && S.v2ui.panel, el = p && p.el, q = function (c) { return el && el.querySelector('.v2k-cur ' + c); };
      var res = q('.v2k-res'), cnt = q('.v2k-cnt'), all = q('.v2k-all');
      return { step: p ? p.step() : null, cls: res ? res.className.replace('v2k-res', '').trim() : null, text: res ? res.textContent.trim() : '',
        count: cnt && shown(cnt) ? cnt.textContent.trim() : null, items: all ? [].map.call(all.querySelectorAll('li'), function (li) { return li.className + ':' + li.textContent.trim(); }) : [],
        ticks: el ? el.querySelectorAll('.v2k-cur .v2k-res.ok, .v2k-cur .v2k-all li.ok').length : 0, agree: S.v2ui ? S.v2ui.agree : null,
        fx: !!U.fxOn, fxMarks: document.querySelectorAll('#fx .row.ok, #fx .row.bad').length, banner: (document.querySelector('#banner.show') || {}).innerText || '' };
    },
    // engine task 0 = Task 43, 1 = Task 42, through the lab's own step path (U.goStep), intro closed, kit step 0
    task: async function (i) {
      await idle();
      if (st.task !== i && U.goStep) U.goStep(i);
      for (var k = 0; k < 2400 && !(st.task === i && S.v2ui && S.v2ui.panel); k++) await wait(50);
      await wait(400); await idle(); await closeIntro(); await idle();
      return st.task;
    }
  };
})();

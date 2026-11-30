/* BDCBD501 S4 column lab v2: QA hooks window.__v2 (fix/BRIEF-v2-cdlab.md section 4). No effect on the trainee:
   nothing here runs unless a QA script calls it. Inputs go through the lab's own handlers (panel buttons, tool rail). */
(function () {
  'use strict';
  var S = window.__S4; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var last = null; // the last Test result

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function idle() { // the scene is idle: no Test running, no camera flight, no pending redraw
    for (var i = 0; i < 1800 && (ui.busy || ui.raf || U.busy); i++) await wait(50); // up to 90 s: a Test or Replay under swiftshader
    await wait(950); // camera flights are at most 900 ms
  }
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function proj(v) { // world point -> canvas client px
    var r = cvRect(), p = v.clone().project(U.cam);
    return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height };
  }
  function boxRect(b) {
    var xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var p = proj(new R.Vector3(x, y, z)); xs.push(p.x); ys.push(p.y); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function elRect(el) { // DOM element -> canvas client px
    var c = cvRect(), r = el.getBoundingClientRect();
    return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
  }
  function shown(el) {
    if (!el || !el.isConnected) return false;
    var cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function clickStep(key, dir) { // the panel's own stepper button
    var b = document.querySelector('#dl button[data-k="' + key + '"][data-d="' + dir + '"]');
    if (b && !b.disabled) { b.click(); return true; }
    S.bump(key, dir); return true;
  }
  function stepTo(key, v, list) {
    for (var i = 0; i < 60 && st[key] !== v; i++) {
      var before = st[key], dir = list ? (list.indexOf(v) > list.indexOf(st[key]) ? 1 : -1) : (v > st[key] ? 1 : -1);
      clickStep(key, dir); if (st[key] === before) break;
    }
  }
  function choose(id, v) { var e = document.getElementById(id); if (!e) return; e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); }
  var MAP = { b: 'b', h: 'h', storeys: 'n', nBars: 'nb', barDia: 'dia', linkDia: 'ld', linkS: 'ls', cover: 'cover', gk: 'gk', qk: 'qk' };
  async function set(o) {
    await idle();
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'storeyH') { stepTo('lo', Math.round(v)); return; }
      if (k === 'hook') { var hb = document.querySelector('#dl button[data-hook="' + v + '"]'); if (hb) hb.click(); return; }
      if (k === 'fcu') return choose('dlF', v);
      if (k === 'frame') return choose('dlFr', v);
      if (k === 'top') return choose('dlTp', v);
      if (k === 'bot') return choose('dlBt', v);
      var key = MAP[k] || k;
      stepTo(key, v, key === 'dia' ? S.DIAS : key === 'nb' ? S.NBS : key === 'ld' ? S.LDS : null);
    });
    await idle();
  }
  // presets that FAIL by each cause (Task 50 is free: every input unlocked)
  var OVER = {
    crush: { b: 300, h: 300, storeys: 1, gk: 450, qk: 250, nBars: 4, barDia: 12, linkDia: 8, linkS: 125, hook: 135, storeyH: 3000 },
    'buckle-bars': { b: 300, h: 300, storeys: 1, gk: 450, qk: 250, nBars: 4, barDia: 16, linkDia: 8, linkS: 300, hook: 135, storeyH: 3000 },
    links: { b: 300, h: 300, storeys: 1, gk: 450, qk: 250, nBars: 4, barDia: 16, linkDia: 8, linkS: 175, hook: 90, storeyH: 3000 },
    slender: { b: 200, h: 200, storeys: 1, gk: 300, qk: 200, nBars: 4, barDia: 16, linkDia: 8, linkS: 175, hook: 135, storeyH: 6000 }
  };
  async function goTask0() {
    if (U.idx !== 0 && U.goStep) { U.goStep(0); await wait(400); }
    if (st.task !== 0) { S.preset(0); S.draw(); }
  }

  function overlays() {
    var out = [];
    (U.labels || []).forEach(function (l) {
      if (!shown(l.el)) return;
      var id = l.id || '', kind = /^bw/.test(id) ? 'failure' : /^(nA|sp)/.test(id) ? 'value' : /^(hk|cv|cm)/.test(id) ? 'label' : 'other';
      out.push({ text: l.el.textContent.trim(), rect: elRect(l.el), kind: kind, permanent: !ui.busy && kind !== 'failure', id: id });
    });
    var m = document.getElementById('v2ui');
    if (m) m.querySelectorAll('[data-v2kind]').forEach(function (el) {
      if (!shown(el)) return;
      out.push({ text: el.textContent.trim(), rect: elRect(el), kind: el.dataset.v2kind, permanent: el.dataset.v2perm === '1' });
    });
    return out;
  }

  window.__v2 = {
    ready: async function () { for (var i = 0; i < 400 && !(window.__live && S.col()); i++) await wait(50); await idle(); return true; },
    state: function () {
      var r = ui.res || S.compute();
      return { b: st.b, h: st.h, storeys: st.n, storeyH: st.lo, nBars: st.nb, barDia: st.dia, linkDia: st.ld, linkS: st.ls,
        cover: st.cover, hook: st.hook, N: r.N, capacity: r.Nr, util: r.N / r.Nr, mode: r.mode, pass: r.pass, step: U.idx,
        task: st.task, view: ui.eye ? 'inside' : 'normal', failed: !!ui.failed };
    },
    set: set,
    over: async function (cause) { if (!OVER[cause]) throw new Error('unknown cause ' + cause); await goTask0(); await set(OVER[cause]); return window.__v2.state(); },
    test: async function () {
      await idle();
      var b = document.getElementById('dlT'); if (b && !b.disabled) b.click(); else S.test();
      await wait(100); for (var i = 0; i < 300 && ui.busy; i++) await wait(50);
      var f = S.v2 && S.v2.fail && S.v2.fail.last ? S.v2.fail.last() : null, r = ui.res;
      last = f || { failed: !!ui.failed, part: r.mode === 'links' || r.mode === 'crush' ? 'bars and cover' : r.mode ? 'column' : null,
        cause: r.mode, sentence: (document.querySelector('#why h3') || {}).textContent || '' };
      return last;
    },
    replay: async function () {
      if (S.v2 && S.v2.fail && S.v2.fail.replay) return S.v2.fail.replay();
      return window.__v2.test();
    },
    eye: async function (on) {
      await idle();
      if (!!on !== !!ui.eye) { var b = document.querySelector('#rail button[data-k="eye"]') || null; if (b) b.click(); else S.eye(); }
      await wait(400); return ui.eye;
    },
    storeys: async function (n) { await set({ storeys: n }); return st.n; },
    memberRect: function () {
      var A = S.col(); if (!A) return null;
      var x = A.g.position.x;
      return boxRect(new R.Box3(new R.Vector3(x - A.b / 2, A.y0, -A.h / 2), new R.Vector3(x + A.b / 2, A.top, A.h / 2)));
    },
    overlays: overlays,
    dims: function () { return S.v2ui && S.v2ui.dims ? S.v2ui.dims() : []; },
    highlights: function () {
      if (S.v2 && S.v2.look && S.v2.look.highlights) return S.v2.look.highlights();
      var A = S.col(), out = []; if (!A) return out;
      if (A.fx && A.fx.children.length) out.push({ part: 'cues', rect: window.__v2.memberRect() });
      if (ui.eye && A.grad && ui.res && ui.res.N / ui.res.Nr > 0.8) out.push({ part: 'utilisation tint', rect: window.__v2.memberRect() });
      return out;
    },
    marks: function (on) { // gate 7: show or hide ONLY the failure marks (cracks, spall marks, tinted bar lengths, cue group)
      var A = S.col(); if (!A) return false;
      [A.v2f, A.v2f && A.v2f.userData.marks, A.fx].forEach(function (g) { if (g) g.visible = !!on; });
      U.dirty = true; return true;
    },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c.position.toArray(), target: t ? t.toArray() : null, fov: c.fov }; },
    view: function (name) { return S.v2 && S.v2.scene && S.v2.scene.view ? S.v2.scene.view(name) : Promise.resolve(false); }
  };
})();

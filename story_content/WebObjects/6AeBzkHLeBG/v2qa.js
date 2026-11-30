/* BDCBD501 S1 loads and reactions lab v2: QA hooks window.__v2 (fix/BRIEF-v2-cdlab.md section 4, fix/V2-PATTERN.md
   section 7). No effect on the trainee. Inputs go through the lab's own handlers (panel steppers, sliders, selects,
   Test button, rail button See inside). Beam lab mapping: b, h = the beam section (300, 500, fixed in this lab);
   storeys = 1 (the floor above is context only); N = total load ΣP (kN); capacity = the moment limit (task 3) in kNm;
   util = Mmax / limit. over(cause) knows 'bend' (task 3 at 7 m: M 117.6 > 90 kNm); the column causes reject. */
(function () {
  'use strict';
  var S = window.__S1; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, st = S.st, ui = S.ui, G = S.geo, X = S.X0, $ = function (q) { return document.querySelector(q); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function idle(ms) {
    var t0 = performance.now(), lim = ms || 90000;
    while (performance.now() - t0 < lim) {
      if (!ui.busy && !ui.raf && !U.busy && window.__live) { await sleep(120); if (!ui.busy && !ui.raf) return true; }
      await sleep(80);
    }
    return false;
  }
  function stepTo(key, v) { // click a stepper until the value is reached
    var dl = st[key], lim = 200;
    while (st[key] !== v && lim-- > 0) {
      var b = $('button[data-k="' + key + '"][data-d="' + (v > st[key] ? 1 : -1) + '"]'); if (!b || b.disabled) break;
      b.click(); if (st[key] === dl) break; dl = st[key];
    }
  }
  var SL = { L: '#dlL', a1: '#dlA1', a2: '#dlA2' }, SEL = { k1: '#dlK1', k2: '#dlK2', uvK: '#dlKU', uvEnd: '#dlE', combo: '#dlC' };
  async function set(o) {
    await idle();
    Object.keys(o).forEach(function (k) {
      if (SL[k]) { var e = $(SL[k]); e.value = o[k]; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (SEL[k]) { var s = $(SEL[k]); s.value = o[k]; s.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (/^(p1|p2|gk|qk|wk|uv)$/.test(k)) stepTo(k, o[k]);
    });
    await idle();
  }
  function res() { return ui.res || S.compute(); }
  function rectBeam() {
    var L = st.L, xs = [X(0) - 0.2, X(L) + 0.2], ys = [G.SOF - ui.sag, G.TOP], zs = [-G.B / 2, G.B / 2], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    xs.forEach(function (x) { ys.forEach(function (y) { zs.forEach(function (z) { var p = U.proj([x, y, z]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); }); });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function vis(e) { if (!e || !e.isConnected) return false; var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function rect(e) { var r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  window.__v2 = {
    ready: async function () { await idle(); return true; },
    state: function () {
      var r = res();
      return { b: G.B * 1000, h: G.H * 1000, storeys: 1, storeyH: S.v2.scene ? S.v2.scene.STOREY : 3.5, L: st.L,
        p1: st.p1, a1: st.a1, p2: st.p2, a2: st.a2, gk: st.gk, qk: st.qk, wk: st.wk, uv: st.uv, combo: st.combo,
        RA: r.RA, RB: r.RB, N: r.total, Mmax: r.Mmax, capacity: r.limit, util: r.limit ? r.u : null, w: r.w,
        nBars: 3, barDia: 16, linkDia: 8, linkS: 200, cover: 25, step: U.idx, task: st.task, view: ui.eye ? 'inside' : 'normal' };
    },
    set: set,
    over: async function (cause) {
      if (cause !== 'bend') throw new Error('S1 knows the cause bend only (beam bending over the moment limit)');
      await idle(); if (U.idx !== 2) { U.goStep(2); await sleep(400); } await idle();
      await set({ L: 7 }); return this.state();
    },
    test: async function () {
      await idle(); var b = $('#dlT'); b.click(); await sleep(200); await idle(120000);
      return Object.assign({ failed: false, part: '', cause: '', sentence: '' }, S.v2.fail.last() || {});
    },
    replay: async function () { await idle(); var b = $('#bReplay'); if (b) b.click(); else S.v2.fail.replay(); await sleep(200); await idle(120000); return S.v2.fail.last(); },
    eye: async function (on) { await idle(); if (!!ui.eye !== !!on) { var b = $('[data-k="eye"]') || $('#rail [data-t="eye"]'); if (b) b.click(); } await sleep(150); return !!ui.eye; },
    storeys: async function () { return 1; }, // no storeys in this lab: the floor above is context only
    memberRect: rectBeam,
    overlays: function () {
      var out = [];
      (U.labels || []).forEach(function (l) { if (l.el && l.vis !== false && vis(l.el)) out.push({ text: l.el.textContent, rect: rect(l.el), kind: l.id === 'bw' ? 'failure' : 'other', permanent: false, id: l.id }); });
      document.querySelectorAll('#v2ui [data-v2kind], #v2lv [data-v2kind]').forEach(function (e) {
        if (!vis(e)) return;
        out.push({ text: (e.textContent || '').trim(), rect: rect(e), kind: e.getAttribute('data-v2kind'), permanent: e.getAttribute('data-v2perm') === '1' });
      });
      return out;
    },
    dims: function () { return S.v2.ui ? S.v2.ui.dims() : []; },
    diagrams: function () { return S.v2.ui && S.v2.ui.diagrams ? S.v2.ui.diagrams() : []; }, // stage px, as memberRect (U.proj)
    highlights: function () { return S.v2.fail ? S.v2.fail.highlights() : []; },
    marks: function (on) { S.v2.fail && S.v2.fail.marks(on); return !!on; },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c ? c.position.toArray() : null, target: t ? t.toArray() : null, fov: c ? c.fov : null }; },
    view: async function (name) { return name === 'normal'; }
  };
  S.ui.builtL = -1; S.req(); // the last v2 file: one full redraw with every override in place
})();

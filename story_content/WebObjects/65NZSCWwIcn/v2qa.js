/* BDCBD501 S6 whole building lab v2: QA hooks window.__v2 (fix/BRIEF-v2-cdlab.md section 4, mapped as in
   fix/research/v2-plan-S6.md E8). No effect on the trainee: nothing here runs unless a QA script calls it. Inputs go
   through the kit panel (S.v2ui) and the tool rail, as a trainee would.
   S6 mapping of the column-shaped contract:
   - the member is the one of the open panel step (slab panel, roof edge beam, column B2, footing A2), or the failing
     member while a failure event shows;
   - state(): b and h = the column size c (square), storeys = n, storeyH = 3000 mm (fixed, a given), N = the ground
     storey load of the most loaded column, capacity = its capacity, util = that column's utilisation (N, capacity and
     util describe one member); utilAll and gov = the governing member of the whole building; S6 keys t, D, c, B (m),
     hf (footing depth mm), step (panel step id), task;
   - memberRect(): the member of the open step as v2ui.js draws its dimension lines (the nearest roof panel, the roof
     edge beam, column B2 above the ground, footing A2), or the failing member during a failure event;
   - test(): cause = the key over() was asked for when the event is that cause (group or precise), else the group key
     (soil, foot, col, beam, slab); mode = the precise mechanism (crush, slender, bsag, bbend, bshear, punch, fbend...);
   - set(): b, h or c set the column size; t, D, B, hf (or footH) the other members; each opens its own panel step;
   - over(cause): soil, foot, col, beam, slab (the member that fails, from design.js qaFind on task 1), or a precise
     cause of design.js test(): soil, punch, fbend, crush, bbend, bsag, bshear, slab when the ranges reach it;
   - storeys(n) changes the storeys (a given: QA only, 1 to 4). */
(function () {
  'use strict';
  var S = window.__S6; if (!S) { console.error('v2qa.js: design.js missing'); return; }
  var U = S.U, R = S.R, st = S.st, ui = S.ui;
  var last = null;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function idle(settle) { // no Test running, no pending redraw, no camera flight
    for (var i = 0; i < 1800 && (ui.busy || ui.raf || U.busy); i++) await wait(50);
    await wait(settle == null ? 950 : settle);
  }
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function proj(v) { var r = cvRect(), p = v.clone().project(U.cam); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height }; }
  function boxRect(b) {
    var xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var w = new R.Vector3(x, y, z); if (U.G) w.applyMatrix4(U.G.matrixWorld); var p = proj(w); xs.push(p.x); ys.push(p.y); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function elRect(el) { var c = cvRect(), r = el.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function shown(el) {
    if (!el || !el.isConnected) return false;
    var cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function B3(x0, y0, z0, x1, y1, z1) { return new R.Box3(new R.Vector3(x0, y0, z0), new R.Vector3(x1, y1, z1)); }
  function meshBox(mh) { return mh ? new R.Box3().setFromObject(mh) : null; }
  function memberBox(id) {
    var res = ui.res, c = st.c / 2000, b = st.B / 2;
    if (id === 'slab') { var y = S.lvY(st.n); return B3(S.gx(0), y - st.t / 1000, S.gz(0), S.gx(1), y, S.gz(1)); }
    if (id === 'beam') { var dir = res ? res.wb.dir : 'z'; return meshBox(S.findMesh(function (u) { return u.part === 'beam' && u.k === st.n && u.dir === dir && u.at[0] === 0 && u.at[1] === 0; })); }
    if (id === 'foot') return B3(S.gx(1) - b, -S.FD, S.gz(0) - b, S.gx(1) + b, -S.FD + st.h / 1000, S.gz(0) + b);
    return B3(S.gx(1) - c, -S.FD + st.h / 1000, S.gz(1) - c, S.gx(1) + c, S.lvY(st.n), S.gz(1) + c); // column B2, footing top to roof
  }
  var PART_STEP = { soil: 'foot', punch: 'foot', fbend: 'foot', shear1: 'foot', crush: 'col', slender: 'col', bbend: 'beam', bsag: 'beam', bshear: 'beam', slab: 'slab' };
  function failBox(cause) { // the failing member itself, as design.js test() draws it
    var res = ui.res; if (!res) return null;
    if (cause === 'soil') { var w = res.ws; return S.footMesh ? meshBox(S.footMesh(w)) : null; }
    if (PART_STEP[cause] === 'foot') return S.footMesh ? meshBox(S.footMesh(res.wf)) : null;
    if (PART_STEP[cause] === 'col') return S.colMesh ? meshBox(S.colMesh(res.wc)) : null;
    if (PART_STEP[cause] === 'beam') return meshBox(S.beamMesh(res.wb));
    if (cause === 'slab') return meshBox(S.slabMesh());
    return null;
  }
  function stepId() { return S.v2ui && S.v2ui.stepId ? S.v2ui.stepId() : 'col'; }

  // ---- inputs through the kit panel (the step of each control opens first, as the trainee would)
  var STEP_OF = { t: 0, D: 1, c: 2, B: 3, h: 3 };
  function panelSet(key, v) {
    var P = S.v2ui && S.v2ui.panel && S.v2ui.panel();
    if (!P) { st[key] = v; S.req(); return; }
    // the step of the key opens (a QA restore brings the panel back to the step it set); the steps before it are done,
    // as for a trainee who reached it with "Next step"
    var k = STEP_OF[key];
    if (S.v2ui.stepId() !== ['slab', 'beam', 'col', 'foot'][k]) { for (var i = 0; i < k; i++) P.complete(i); S.v2ui.goStep(k); }
    if (st[key] === v) return; // nothing changes
    var o = {}; o[key] = v; P.setValues(o, true);
  }
  async function set(o) {
    await idle(150); // the input lands as soon as the lab is free (a trainee does not wait a second either)
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'b' || k === 'h' || k === 'c') return panelSet('c', +v);
      if (k === 't' || k === 'D' || k === 'B') return panelSet(k, +v);
      if (k === 'hf' || k === 'footH') return panelSet('h', +v);
      if (k === 'storeys') { st.n = Math.max(1, Math.min(4, Math.round(v))); S.req(); }
    });
    await idle();
  }
  async function goTask0() {
    if (U.idx !== 0 && U.goStep) { U.goStep(0); await wait(600); }
    if (st.task !== 0) { S.preset(0); S.draw(); }
  }
  var GROUP = { soil: 'soil', punch: 'foot', fbend: 'foot', shear1: 'foot', foot: 'foot', crush: 'col', slender: 'col', col: 'col', bbend: 'beam', bsag: 'beam', bshear: 'beam', beam: 'beam', slab: 'slab' };
  function causeOf(res) {
    var g = res.gov.id;
    if (g === 'soil') return 'soil';
    if (g === 'foot') { var f = res.wf; return f.fP > 1 && f.fP >= f.fK ? 'punch' : f.fK > 1 ? 'fbend' : 'shear1'; }
    if (g === 'col') return res.wc.mode === 'buckle' ? 'slender' : 'crush';
    if (g === 'beam') return res.wb.mode === 'shear' ? 'bshear' : res.wb.mode === 'crush' ? 'bbend' : 'bsag';
    return 'slab';
  }
  var asked = null; // the cause key over() was asked for: test() reports it back when the event is that cause
  async function over(cause) {
    var grp = GROUP[cause]; asked = grp ? cause : null; if (!grp) throw new Error('unknown cause ' + cause + ' (S6: soil, foot, col, beam, slab, punch, fbend, crush, bbend, bsag, bshear)');
    await goTask0(); await idle();
    S.preset(0); S.draw(); // task 1 start sizes: the soil under B2 fails (128 %)
    if (grp !== 'soil') {
      var f = S.qaFind(grp); if (!f) throw new Error('no design in the grid fails by ' + grp);
      var want = cause !== grp ? cause : null;
      if (want) { // a precise cause: search the grid for it
        var base = JSON.parse(JSON.stringify(st)), grid = { c: [200, 250, 300, 400], D: [300, 350, 400, 500, 600], t: [100, 125, 150, 175, 200], B: [1.5, 1.8, 2.2, 2.6], h: [300, 350, 450, 600] }, hit = null;
        grid.c.forEach(function (c) { grid.D.forEach(function (D) { grid.t.forEach(function (t) { grid.B.forEach(function (B) { grid.h.forEach(function (h) {
          if (hit) return; var r = S.compute(Object.assign({}, base, { c: c, D: D, t: t, B: B, h: h }));
          if (!r.pass && causeOf(r) === want) hit = { c: c, D: D, t: t, B: B, h: h };
        }); }); }); }); });
        if (!hit) throw new Error('no design inside the ranges fails by ' + cause);
        f = hit;
      }
      await set({ t: f.t, D: f.D, c: f.c, B: f.B, hf: f.h });
    }
    // review L4: the failing design waits on step 5, where the trainee tests it (over() switches the task, which opened step 1)
    var P = S.v2ui && S.v2ui.panel && S.v2ui.panel();
    if (P && S.v2ui.goStep) { for (var i = 0; i < 4; i++) P.complete(i); S.v2ui.goStep(4); await idle(); }
    return window.__v2.state();
  }
  function sentenceOf() {
    var F = S.v2 && S.v2.fail; if (F && F.last) { var l = F.last(); if (l && l.sentence) return l; }
    var b = document.querySelector('#banner'), t = b ? (b.querySelector('b,h3,.t') || b) : null;
    var tx = b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
    var bb = b ? [].map.call(b.querySelectorAll('p,.b,span'), function (e) { return e.textContent.trim(); }).filter(Boolean).pop() : '';
    return { sentence: bb || tx, title: t ? t.textContent.trim() : '' };
  }
  var PART = { soil: 'soil under the footing', punch: 'footing round the column', fbend: 'footing', shear1: 'footing', crush: 'ground storey column',
    slender: 'column', bbend: 'beam', bsag: 'beam', bshear: 'beam ends', slab: 'slab' };
  var lastCause = null;
  S.on('test1', function (r) { lastCause = r.cause; });

  function overlays() {
    var out = [];
    (U.labels || []).forEach(function (l) {
      if (!shown(l.el)) return;
      var id = l.id || '', kind = /^l6x/.test(id) ? 'failure' : /^l6[ksfp]/.test(id) ? 'value' : /^l6[tig]/.test(id) ? 'label' : 'other';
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
    ready: async function () { for (var i = 0; i < 400 && !(window.__live && ui.res); i++) await wait(50); await idle(); return true; },
    state: function () {
      var r = ui.res || S.compute(), wc = r.wc;
      return { b: st.c, h: st.c, c: st.c, t: st.t, D: st.D, B: st.B, hf: st.h, storeys: st.n, storeyH: S.HS * 1000,
        // N, capacity and util describe the same member, the most loaded column (B2); utilAll and gov the whole building
        N: wc.Pu, capacity: r.cap.Ncap_kN, util: wc.u, utilAll: r.gov.u, gov: r.gov.id, pass: r.pass, soil: st.soil, q: r.ws.q, qa: r.qa,
        step: stepId(), task: st.task, view: st.eye ? 'inside' : 'normal', failed: !!ui.failed };
    },
    set: set,
    over: over,
    test: async function () {
      await idle();
      if (S.v2ui && S.v2ui.goStep && stepId() !== 'test') { S.v2ui.goStep(4); await wait(200); }
      var P = S.v2ui && S.v2ui.panel && S.v2ui.panel(), b = P && P.el.querySelector('.v2k-pri');
      if (b && !b.disabled && /Test/.test(b.textContent)) b.click(); else S.test();
      await wait(150); for (var i = 0; i < 1800 && ui.busy; i++) await wait(50);
      var r = ui.res, s = sentenceOf(), F = S.v2 && S.v2.fail && S.v2.fail.last ? S.v2.fail.last() : null;
      var mode = (F && F.cause) || lastCause || (r.pass ? null : causeOf(r)), grp = mode ? GROUP[mode] : null;
      // contract (fix/V2-PATTERN.md section 7): cause is the key over() was asked for when the event is that cause (a
      // group key soil, foot, col, beam, slab or a precise one); mode keeps the precise mechanism (crush, bsag, punch...)
      var cause = !mode ? null : asked && (asked === mode || asked === grp) ? asked : grp;
      last = { failed: !r.pass, part: (F && F.part) || (mode ? PART[mode] : null), cause: cause, mode: mode, group: grp, sentence: s.sentence || '' };
      return last;
    },
    replay: async function () {
      if (S.v2 && S.v2.fail && S.v2.fail.replay) return S.v2.fail.replay();
      return window.__v2.test();
    },
    eye: async function (on) {
      await idle();
      if (!!on !== !!st.eye) { var b = document.querySelector('#rail button[data-k="eye"]'); if (b) b.click(); else S.eye(); }
      await wait(400); return st.eye;
    },
    storeys: async function (n) { await set({ storeys: n }); return st.n; },
    step: async function (i) { if (S.v2ui) S.v2ui.goStep(i); await idle(); return stepId(); },
    memberRect: function () {
      var bx = ui.failed ? failBox(lastCause) : null;
      if (bx) return boxRect(bx);
      // the member of the open step exactly as v2ui.js draws its dimension lines beside it (one box for both)
      if (S.v2ui && S.v2ui.memberRect) return S.v2ui.memberRect(stepId() === 'test' ? 'col' : stepId());
      bx = memberBox(stepId());
      return bx ? boxRect(bx) : null;
    },
    overlays: overlays,
    dims: function () { return S.v2ui && S.v2ui.dims ? S.v2ui.dims() : []; },
    levels: function () { return S.v2ui && S.v2ui.levels ? S.v2ui.levels() : []; },
    highlights: function () {
      if (S.v2 && S.v2.look && S.v2.look.highlights) return S.v2.look.highlights();
      var out = [], cue = S.groups.cue, fx = S.groups.fx3;
      if (ui.failed && ((cue && cue.children.length) || (fx && fx.children.length))) { var bx = failBox(lastCause); if (bx) out.push({ part: PART[lastCause] || 'failing member', rect: boxRect(bx) }); }
      return out;
    },
    marks: function (on) { return S.v2 && S.v2.fail && S.v2.fail.marksOn ? S.v2.fail.marksOn(on) : Promise.resolve(false); },
    cam: function () { var c = U.cam, t = U.ctl && U.ctl.target; return { pos: c.position.toArray(), target: t ? t.toArray() : null, fov: c.fov }; },
    view: function (name) { return S.v2 && S.v2.scene && S.v2.scene.view ? S.v2.scene.view(name) : Promise.resolve(false); },
    last: function () { return last; }
  };
})();

/* BDCBD501 slab lab (S2, 633lajFJhkG): the shared v3 UI kit (../_v3/kit/README.md; the column's v3.js is the pattern).
   One sentence per step, short rail names, and the green target on the part each step changes (SPEC 3): the slab for
   type, thickness and main bars, the distribution bar layer (through the concrete, See inside on) for the distribution
   bars. The controls are the V2Kit panel's (v2ui.js), shown in the instruction card. */
(function () {
  'use strict';
  var S = window.__S2; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R, st = S.st, ui = S.ui;
  function bx(x0, y0, z0, x1, y1, z1) { return new R.Box3(new R.Vector3(x0, y0, z0), new R.Vector3(x1, y1, z1)); }
  function slab() { var B = S.BASE, hx = st.lx / 2, hz = st.ly / 2, t = st.t / 1000; return { src: bx(B.x - hx, S.HS, B.z - hz, B.x + hx, S.HS + t, B.z + hz), grow: 0.02, opacity: 0.32 }; }
  function distBars() { // each distribution bar (v2look.js barGrid: along z, spaced s2 in x, on the main bars), through the concrete
    var p = S.P && S.P.g ? S.P.g.position : { x: S.BASE.x, y: 0, z: S.BASE.z }, bw = S.BW || 0.23, cv = st.cover / 1000;
    var W = st.lx + 2 * bw, D = st.ly + 2 * bw, sp = st.s2 / 1000, n = Math.max(2, Math.floor((W - 2 * cv - 0.1) / sp) + 1), w0 = -((n - 1) * sp) / 2;
    var y = p.y + S.HS + cv + st.dia / 1000 + st.dia2 / 2000, r = Math.max(0.01, st.dia2 / 1000), out = [];
    for (var i = 0; i < n; i++) { var x = p.x + w0 + i * sp; out.push(bx(x - r, y - r, p.z - D / 2 + cv, x + r, y + r, p.z + D / 2 - cv)); }
    return { src: out, each: true, grow: 0.003, xray: true, opacity: 0.6, rim: false };
  }
  var META = {
    slab: { name: 'Slab and main bars', doing: 'Pick the slab type, its thickness and main bar spacing.', target: slab, inside: false },
    dist: { name: 'Distribution bars', doing: 'Space the bars that run across the main bars.', target: distBars, inside: true },
    read: { name: 'Read the drawing', doing: 'Pick the slab type and bar direction, then test.', target: slab, inside: false },
    fix: { name: 'Make it pass', doing: 'Change the thickness or bar spacing until it holds.', target: slab, inside: false }
  };
  var IDS = { 0: ['slab', 'dist'], 1: ['read', 'fix'] };

  // ---- the load made visible (SPEC 4, manual images 14 and 15): people, desks, chairs and a shelf on the slab at real
  // scale (V3W.liveLoad, Rocketbox people and Poly Haven furniture in ../_v3/models); the imposed load sets how full the
  // room is. Loaded in the background after the first frame (SPEC 5). Hidden while a failure shows (the sag is drawn
  // exaggerated, people would float over it). The slab receives their shadows.
  var W = window.V3W || null, host = null, liveKey = '', liveG = null;
  function slabTop() { var p = S.P && S.P.g ? S.P.g.position : { x: S.BASE.x, y: 0, z: S.BASE.z }; return { p: p, y: p.y + S.HS + st.t / 1000 }; }
  function live() {
    if (!W || !W.liveLoad || !S.P) return;
    if (!host) { host = new R.Group(); host.name = 'v3live'; host.userData.v2 = true; S.U.G.add(host); }
    var tp = slabTop(), key = st.task + '|' + st.lx + '|' + st.ly + '|' + st.imp;
    host.position.y = tp.y;
    host.visible = !ui.failed && !ui.cmp;
    if (key === liveKey) return;
    liveKey = key;
    host.children.slice().forEach(function (c) { host.remove(c); }); liveG = null; // the room of the last task or size
    var hx = st.lx / 2 - 0.3, hz = st.ly / 2 - 0.3, dens = Math.max(0.25, Math.min(0.8, st.imp / 6.5)), k = key;
    W.liveLoad(host, { x0: tp.p.x - hx, x1: tp.p.x + hx, z0: tp.p.z - hz, z1: tp.p.z + hz, y: 0 }, dens, { seed: 11 + st.task })
      .then(function (g) { if (liveKey !== k) { if (g && g.parent) g.parent.remove(g); return; } liveG = g; S.U.dirty = true; })
      .catch(function (e) { console.warn('v3.js: live load', e); });
  }
  // ---- failure realism (manual image 17): after a bending failure the cover under mid span spalls off, the rusty ribbed
  // main bars and the distribution bars over them show in the hole, broken pieces lie on the ground under it.
  // Built on the deflected soffit as drawn (a ray up from below finds it), removed on any change or a new Test.
  var spall = null;
  function dropSpall() { if (spall) { if (spall.parent) spall.parent.remove(spall); spall = null; S.U.dirty = true; } }
  function addSpall() {
    dropSpall();
    if (!W || !W.spall || !S.P || !S.P.g) return;
    var p = S.P.g.position, slabM = []; S.P.g.traverse(function (o) { if (o.isMesh && o.userData.v2role === 'slab') slabM.push(o); });
    var rc = new R.Raycaster(new R.Vector3(p.x, p.y + S.HS - 3, p.z), new R.Vector3(0, 1, 0)), hit = rc.intersectObjects(slabM, false)[0];
    var y = hit ? hit.point.y : p.y + S.HS, g = new R.Group(); g.name = 'v3spall'; g.userData.v2 = true;
    var P = { o: new R.Vector3(p.x, y, p.z), u: new R.Vector3(1, 0, 0), v: new R.Vector3(0, 0, 1), n: new R.Vector3(0, -1, 0) }, hw = 0.45, hd = 0.35;
    g.add(W.spall({ plane: P, center: [0, 0], size: [2 * hw, 2 * hd], seed: 17 + st.s, lift: 0.004 }));
    var cv = st.cover / 1000, D = st.ly + 2 * (S.BW || 0.23), sp = st.s / 1000, n = Math.max(2, Math.floor((D - 2 * cv - 0.1) / sp) + 1), w0 = -((n - 1) * sp) / 2;
    for (var i = 0; i < n; i++) { var z = p.z + w0 + i * sp; if (Math.abs(z - p.z) > hd * 0.8) continue; // main bars along the span, nearest the camera
      g.add(W.rebar(new R.Vector3(p.x - hw * 0.85, y - 0.013, z), new R.Vector3(p.x + hw * 0.85, y - 0.013, z), st.dia, { draw: 2 })); }
    var sp2 = st.s2 / 1000; for (var x = p.x - Math.floor(hw * 0.8 / sp2) * sp2; x <= p.x + hw * 0.8; x += sp2) // distribution bars over them
      g.add(W.rebar(new R.Vector3(x, y - 0.003, p.z - hd * 0.75), new R.Vector3(x, y - 0.003, p.z + hd * 0.75), st.dia2, { draw: 2 }));
    var rb = W.rubble({ n: 14, size: [0.012, 0.05], spread: 0.5, seed: 31 + st.s }); rb.position.set(p.x, 0, p.z); g.add(rb);
    g.visible = !ui.eye; S.U.G.add(g); spall = g; S.U.dirty = true;
  }
  if (S.on) {
    S.on('testEnd', function () { if (ui.failed && (ui.mode === 'bend' || ui.mode === 'yield')) { addSpall(); if (S.U.sfx) S.U.sfx('crack', 0.5); } });
    S.on('testStart', dropSpall); S.on('change', dropSpall);
  }
  setInterval(function () { if (spall && (!ui.failed || ui.cmp)) dropSpall(); else if (spall && spall.visible === !!ui.eye) { spall.visible = !ui.eye; S.U.dirty = true; } }, 400);
  if (S.on) S.on('rebuild', function (pn) { if (pn && pn.g) pn.g.traverse(function (o) { if (o.isMesh) o.receiveShadow = true; }); });
  (function waitLive() { if (window.__live && S.P) setTimeout(function () { (window.requestIdleCallback || setTimeout)(function () { live(); setInterval(live, 400); }, { timeout: 800 }); }, 600); else setTimeout(waitLive, 300); })();
  window.__V3S2 = V3.lab({
    slot: 'S2',
    tasks: ['One way slab', 'Two way panel'],
    steps: function (ti, sub) {
      var id = sub && (sub.id || (IDS[ti] || [])[sub.index]), m = META[id]; if (!m) return {};
      return { name: m.name, doing: m.doing, inside: m.inside, target: function () { return ui.failed || ui.busy ? null : m.target(); } };
    },
    test: function () { if (ui.eye && S.eye) S.eye(false); return S.test(); }, // a Test plays on the solid concrete
    result: function () { return S.v2ui && S.v2ui.result ? S.v2ui.result() : null; },
    busy: function () { return !!ui.busy; }
  });
})();

/* BDCBD501 S6 whole building lab v2 (V2-S6, builder A): the panel per step, the practice intro card, the dimension
   lines with level markers and the change tags (V2-03, V2-04, V2-05, V2-07). Seam file as S4 (fix/V2-PATTERN.md):
   uses only window.__S6 (design.js) and the kit window.V2Kit (v2kit/, copied by fix/v2kit/sync.sh; never edit the copy).
   - panel (kit createPanel): one step on screen, in load path order: slab, beams, columns, footings, test
     (fix/research/v2-plan-S6.md section 2). The givens (storeys, use, bays, soil) are not controls: they sit in the
     intro card and the "Given" line. Steps 1 to 4 check live; "Next step" opens when the step passes; step 5 tests the
     whole building with design.js test(). After a failing test "Try again" reopens the step of the failing member.
   - practice intro card (kit createIntro) when a task opens, and from the panel's Task link;
   - dimension lines (kit dims3d) beside the member of the open step only, with level markers in steps 3 and 4;
   - column section inset (kit sectionSVG) in step 3; change tags on the dimension value while a size changes.
   The old panel #dl stays in the page, hidden (body.v2), so its Test and Compare handlers and the QA hooks keep working.
   Without V2Kit the old panel stays and nothing here runs. */
(function () {
  'use strict';
  var S = window.__S6; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit/v2kit.js missing, the old panel stays'); return; }
  var U = S.U, R = S.R, st = S.st, sui = S.ui, KU = K.util, LIM = S.LIM;
  var stage = document.getElementById('stage');
  document.body.classList.add('v2', 'v2k-on');

  // a software WebGL renderer (a computer with no graphics card: SwiftShader, llvmpipe, Microsoft Basic Render) takes
  // 3 to 5 s to draw one frame of the whole building at full size, so every click waited seconds for the screen to
  // answer; there the lab draws at half resolution (about a second a frame). A graphics card keeps the full size.
  (function () {
    var Rr = U.post && U.post.R; if (!Rr || !Rr.getContext) return;
    try {
      var gl = Rr.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
      var name = String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      if (!/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return;
      var set0 = Rr.setPixelRatio.bind(Rr);
      Rr.setPixelRatio = function (v) { set0(Math.min(v, 0.5)); };
      Rr.setPixelRatio(Rr.getPixelRatio()); Rr.setSize(1600, 900, false); U.post.made = false; U.dirty = true;
      // a camera flight there is a few jerky frames of a second each: the camera cuts to its new view in one frame
      if (typeof U.fly === 'function') { var fly0 = U.fly; U.fly = function (p, t, ms, fov) { return fly0.call(U, p, t, 1, fov); }; }
      if (typeof U.applyOffset === 'function') { var off0 = U.applyOffset; U.applyOffset = function () { return off0.call(U, 0); }; } // the view shift for a card, the same
      S.softGL = true;
    } catch (e) { console.warn('v2ui.js: renderer check', e); }
  })();

  // ---- layer over the 3D view (no pointer events): dimension lines, section inset, change tags
  var m = document.createElement('div'); m.id = 'v2ui';
  stage.appendChild(m);
  var tags = K.createChangeTags(m);

  function mm(v) { return KU.group(v, 0, 'mm'); }
  function metres(v, dp) { return KU.fmt(v, dp == null ? 2 : dp, 'm'); }
  function kN(v) { return KU.group(Math.round(v), 0, 'kN'); }
  function kPa(v) { return KU.group(Math.round(v), 0, 'kN/m²'); }
  function pcF(u) { return u <= 1 ? Math.floor(100 * u + 1e-9) : Math.max(101, Math.round(100 * u)); } // a pass is never rounded up to 100 %

  // ---- steps (plan section 2)
  var STEPS = ['slab', 'beam', 'col', 'foot', 'test'];
  var CTL = {
    t: { id: 't', label: 'Slab thickness (t)', unit: 'mm', min: LIM.t[0], max: LIM.t[1], step: LIM.t[2] },
    D: { id: 'D', label: 'Beam depth (D)', unit: 'mm', min: LIM.D[0], max: LIM.D[1], step: LIM.D[2] },
    c: { id: 'c', label: 'Column size (c)', unit: 'mm', min: LIM.c[0], max: LIM.c[1], step: LIM.c[2] },
    B: { id: 'B', label: 'Footing width (B)', unit: 'm', min: LIM.B[0], max: LIM.B[1], step: LIM.B[2], dp: 2 },
    h: { id: 'h', label: 'Footing depth (h)', unit: 'mm', min: LIM.h[0], max: LIM.h[1], step: LIM.h[2] }
  };
  function ctl(id) { var c = {}, d = CTL[id]; for (var k in d) c[k] = d[k]; c.value = st[id]; return c; }
  function fromSt() { return { t: st.t, D: st.D, c: st.c, B: st.B, h: st.h }; }
  var TESTCK = { id: 'test', label: 'Load test' }; // S4R R1: the Test result is a check of every step
  var DEF = [
    { id: 'slab', title: 'Slab', intro: 'The slab carries the floor load to the beams.', change: ['t'],
      check: [{ id: 'slab', label: 'Slab', controls: ['t'] }], summary: function (v) { return mm(v.t); } },
    { id: 'beam', title: 'Beams', intro: 'The beams carry the slab to the columns.', change: ['D'],
      check: [{ id: 'beam', label: 'Beams', controls: ['D'] }], summary: function (v) { return mm(v.D) + ' deep'; } },
    { id: 'col', title: 'Columns', intro: 'Every floor adds its load to the columns below it.', change: ['c'],
      check: [{ id: 'col', label: 'Ground storey column', controls: ['c'] }], summary: function (v) { return v.c + ' by ' + mm(v.c); } },
    { id: 'foot', title: 'Footings', intro: 'The footings spread the load on the soil.', change: ['B', 'h'],
      check: [{ id: 'soil', label: 'Soil under the footing', controls: ['B'] }, { id: 'punch', label: 'Footing round the column', controls: ['h'] },
        { id: 'fbend', label: 'Footing bending', controls: ['h'] }],
      summary: function (v) { return metres(v.B) + ' wide, ' + mm(v.h) + ' deep'; } },
    { id: 'test', title: 'Test the building', intro: 'Load the whole building, from the roof down to the soil.', change: [],
      check: [{ id: 'all', label: 'The whole building' }], action: { label: 'Test the building' } }
  ];
  var VOICE = { slab: 's6v02', beam: 's6v03', col: 's6v04', foot: 's6v05', test: 's6v06' };
  var CAUSE_STEP = { slab: 0, bbend: 1, bsag: 1, bshear: 1, crush: 2, slender: 2, soil: 3, punch: 3, fbend: 3, shear1: 3 };

  // ---- checks (fix/V2-PATTERN.md, S4R R1 and R5, as S4 v2ui.js): before the design is tested every check shows its live
  // value in neutral words (no pass, no fail, no counter); after a Test of this very design each check shows its verdict
  // and the "Load test" check shows what the Test showed, so the panel always agrees with the Test
  var lastTest = null; // { pass, cause } of the last Test
  function tested() { return !!(S.testedNow && S.testedNow() && lastTest); }
  var FAILW = { soil: 'The soil under a footing gave way.', punch: 'A footing failed round its column.', fbend: 'A footing cracked in bending.',
    shear1: 'A footing cracked in shear.', crush: 'The ground storey column crushed.', slender: 'The slender column bowed.',
    bbend: 'A beam crushed at mid span.', bsag: 'A beam sagged too far.', bshear: 'A beam cracked in shear.', slab: 'The slab sagged and cracked.' };
  function testCheck() {
    if (!tested()) return { ok: null, text: 'Not tested yet: test the building in step 5.' };
    if (lastTest.pass) return { ok: true, text: 'The building stands under its full load.' };
    return { ok: false, text: FAILW[lastTest.cause] || 'The building failed the test.', hint: 'See why it happened.' };
  }
  var NEUT = {
    slab: function (r) { return 'Slab ' + mm(st.t) + ': ' + pcF(r.slab.u) + ' % of its limit.'; },
    beam: function (r) { return 'Beams ' + mm(st.D) + ' deep: ' + pcF(r.wb.u) + ' % of the limit.'; },
    col: function (r) { return 'Ground storey column: load ' + kN(r.wc.Pu) + ', capacity ' + kN(r.cap.Ncap_kN) + '.'; },
    soil: function (r) { return 'Soil under footing ' + r.ws.name + ': ' + kPa(r.ws.q) + ', safe ' + kPa(r.qa) + '.'; },
    punch: function () { return 'Footing ' + mm(st.h) + ' deep round the column.'; },
    fbend: function (r) { return 'Footing bending: ' + pcF(r.wf.fK) + ' % of the limit.'; },
    all: function () { return 'Test the building: the Test shows whether every member holds.'; },
    test: function () { return 'Not tested yet: test the building in step 5.'; }
  };
  function checks(res) {
    var c = checks0(res); c.test = testCheck();
    if (tested() && !lastTest.pass && c.all.ok) c.all = { ok: false, text: FAILW[lastTest.cause] || 'The building failed the test.', hint: 'Open its step and change it.' };
    if (tested()) return c;
    var o = {}; Object.keys(c).forEach(function (k) { o[k] = { ok: null, text: NEUT[k] ? NEUT[k](res) : '' }; });
    return o;
  }
  // ---- the verdicts from design.js compute() (calc.js), in plain words; values never typed in (plan section 2)
  function checks0(res) {
    var out = {}, sl = res.slab, wb = res.wb, wc = res.wc, wf = res.wf, ws = res.ws;
    out.slab = sl.u <= 1 && sl.ok ? { ok: true, text: 'The slab carries its load: ' + pcF(sl.u) + ' % of its limit.' }
      : { ok: false, text: 'The slab is too thin for its span: ' + pcF(Math.max(sl.u, 1.001)) + ' % of its limit.', hint: 'Make it thicker.' };
    out.beam = wb.u <= 1 && wb.ok ? { ok: true, text: 'The beams carry their load: ' + pcF(wb.u) + ' % of the limit.' }
      : { ok: false, text: 'The ' + (wb.np === 2 ? 'interior' : 'edge') + ' beam is too shallow: ' + pcF(Math.max(wb.u, 1.001)) + ' % of the limit.', hint: 'Make it deeper.' };
    if (!res.slen.short) out.col = { ok: false, text: 'The column is slender: its effective length is ' + KU.fmt(res.slen.LeOverD, 1) + ' times its width, more than 12.', hint: 'Make the column bigger.' };
    else out.col = wc.uN <= 1 ? { ok: true, text: 'Ground storey column: ' + kN(wc.Pu) + ', less than its capacity ' + kN(res.cap.Ncap_kN) + '.' }
      : { ok: false, text: 'Ground storey column: ' + kN(wc.Pu) + ' is more than its capacity ' + kN(res.cap.Ncap_kN) + '.', hint: 'Make the column bigger.' };
    out.soil = ws.sOk ? { ok: true, text: 'Soil under footing ' + ws.name + ': ' + kPa(ws.q) + ', less than the safe ' + kPa(res.qa) + '.' }
      : { ok: false, text: 'Soil under footing ' + ws.name + ': ' + kPa(ws.q) + ' is more than the safe ' + kPa(res.qa) + '.', hint: 'Make the footings wider.' };
    var bendBad = wf.fK > 1, punchBad = wf.fP > 1 || (!wf.fOk && !bendBad); // shear at d and a missing spacing fold into this line (plan section 2)
    out.punch = !punchBad ? { ok: true, text: 'The footing is deep enough round the column.' }
      : { ok: false, text: 'The footing fails round the column.', hint: 'Make it deeper.' };
    out.fbend = !bendBad ? { ok: true, text: 'The footing is deep enough for its bending.' }
      : { ok: false, text: 'The footing is too thin for its bending.', hint: 'Make it deeper.' };
    // the member named here is the one the Test shows failing: the most loaded for its strength (res.gov), so the
    // panel and the failure scene always name the same part
    var name = { slab: 'the slab fails', beam: 'the beams fail', col: 'the ground storey column fails', soil: 'the soil under the footings fails', foot: 'the footings fail' };
    out.all = res.pass ? { ok: true, text: 'All checks pass. Test the building to see it stand.' }
      : { ok: false, text: 'Not every member passes: ' + (name[res.gov.id] || 'a member fails') + ' first.', hint: 'Open its step and change it.' };
    return out;
  }
  function stepOk(i, ck) {
    var d = DEF[i]; return d.check.every(function (c) { return ck[c.id] && ck[c.id].ok; });
  }
  function firstFailing(ck) { for (var i = 0; i < 4; i++) if (!stepOk(i, ck)) return i; return 4; }

  // ---- intro card per task (plan section 3; values from design.js TASKS and the soils)
  function givens(t) {
    var T = S.tasks[t].fix, so = S.soilOf(T), us = S.useOf(T);
    var soil = T.soil === 'task' ? 'safe soil pressure ' + kPa(so.qa) : so.name.toLowerCase() + ' ' + kPa(so.qa) + ' (typical value)';
    return [T.n + ' storeys of ' + metres(S.HS), us.name.toLowerCase() + ' ' + KU.fmt(us.qk, 1, 'kN/m²'),
      'bays ' + KU.fmt(T.a, 2) + ' by ' + metres(T.b), soil];
  }
  function introFor(t) {
    var g = givens(t);
    if (t === 0) return { title: 'Lab 6: the whole building', workOn: 'a three storey classroom block, from the roof slab down to the soil.',
      given: g, change: 'the slab, the beams, the columns and the footings.' };
    if (t === 1) return { title: 'Firm clay under the block', workOn: 'the same classroom block, now on firm clay.',
      given: g, change: 'the members that no longer pass.' };
    return { title: 'A fourth storey', workOn: 'the classroom block with a fourth storey on top.',
      given: g.concat(['it starts from the design that passed with three storeys']), change: 'the members that no longer pass.' };
  }
  function givenLine(t) {
    var T = S.tasks[t].fix, so = S.soilOf(T), us = S.useOf(T);
    return T.n + ' storeys, ' + us.name.toLowerCase() + ' ' + KU.fmt(us.qk, 1, 'kN/m²') + ', bays ' + KU.fmt(T.a, 2) + ' by ' + metres(T.b) +
      ', ' + (T.soil === 'task' ? 'soil ' : so.name.toLowerCase() + ' ') + kPa(so.qa);
  }

  // ---- dimension lines (plan section 6, V2-04): kit dims3d sets per step, in the frame of the lab root group U.G.
  // Every value sits BESIDE its member: after each layout a dimension whose value touches the member's screen box moves
  // further out (fitOut), so the box QA measures (memberRect) and the drawing agree.
  var ex = { THREE: R, camera: U.cam, overlay: m, parent: U.G, size: function () { return { w: 1600, h: 900 }; } };
  var DIMS = {}; // the dimension objects each kit draws (the kit reads them by reference: fitOut sets their gap)
  function mk(o, n) { var c = {}, k; for (k in ex) c[k] = ex[k]; for (k in o) c[k] = o[k]; DIMS[n] = o.dims || []; return K.dims3d(c); }
  function setD(n, arr) { DIMS[n] = arr; D[n].set({ dims: arr }); }
  function P2(x, y, z) { // a point of the lab root frame on screen, in the 1600 x 900 units of the overlay
    var v = new R.Vector3(x, y, z); if (U.G) { U.G.updateMatrixWorld(true); v.applyMatrix4(U.G.matrixWorld); }
    v.project(U.cam); return [(v.x + 1) / 2 * 1600, (1 - v.y) / 2 * 900, v.z];
  }
  function rectOfBox(b) { // screen box (overlay units) of a box in the lab root frame
    if (!b) return null;
    var xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
      var p = P2(x, y, z); xs.push(p[0]); ys.push(p[1]); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function bx(x0, y0, z0, x1, y1, z1) { return { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } }; }
  var slabIJ = [0, 0];
  function nearPanel() { // the roof panel nearest the camera (lowest on screen): its outer edges are the building's edges
    var best = null;
    for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) {
      var p = P2((S.gx(i) + S.gx(i + 1)) / 2, S.lvY(st.n), (S.gz(j) + S.gz(j + 1)) / 2);
      if (!best || p[1] > best.y) best = { y: p[1], ij: [i, j] };
    }
    slabIJ = best.ij; return slabIJ;
  }
  function slabBox() { // that roof panel, its full thickness
    var y = S.lvY(st.n), t = st.t / 1000, ij = slabIJ;
    return bx(S.gx(ij[0]), y - t, S.gz(ij[1]), S.gx(ij[0] + 1), y, S.gz(ij[1] + 1));
  }
  function beamPick() { // a roof edge beam in the direction of the worst beam: the same depth and span, seen from outside
    var r = sui.res, dir = r ? r.wb.dir : 'z';
    return S.findMesh(function (u) { return u.part === 'beam' && u.k === st.n && u.dir === dir && u.at[0] === 0 && u.at[1] === 0; });
  }
  function beamBox() {
    var b = beamPick(); if (!b) return null;
    var p = b.position, g = b.geometry.parameters;
    return bx(p.x - g.width / 2, p.y - g.height / 2, p.z - g.depth / 2, p.x + g.width / 2, p.y + g.height / 2, p.z + g.depth / 2);
  }
  var COLI = 1, COLJ = 1; // column B2, the most loaded (plan section 6)
  function colBox() { // B2 above the ground, where the trainee sees it
    var x = S.gx(COLI), z = S.gz(COLJ), c = st.c / 2000;
    return bx(x - c, 0, z - c, x + c, S.lvY(st.n), z + c);
  }
  var FI = 1, FJ = 1; // footing B2 (review M9): under the most loaded column, in the open pit where the trainee sees it (A2 in the front row lies under the earth)
  function footBox() {
    var x = S.gx(FI), z = S.gz(FJ), b = st.B / 2;
    return bx(x - b, -S.FD, z - b, x + b, -S.FD + st.h / 1000, z + b);
  }
  // the storey chain and the level markers go beside the whole building, never over its slab edges: on the corner
  // columns that are outermost on screen (chain on the left, levels on the right)
  function cornerAt(side) {
    var best = null, c = st.c / 2000;
    [[0, 0], [0, 2], [3, 0], [3, 2]].forEach(function (q) {
      var p = P2(S.gx(q[0]), S.lvY(st.n) / 2, S.gz(q[1]));
      if (!best || (side === 'left' ? p[0] < best.x : p[0] > best.x)) best = { x: p[0], q: q };
    });
    var x = S.gx(best.q[0]), z = S.gz(best.q[1]), o = 0.15 + c; // the slab edge stands out of the column face
    return bx(x - o, 0, z - o, x + o, S.lvY(st.n), z + o);
  }
  function bldBox() { var c = st.c / 2000 + 0.15; return bx(S.gx(0) - c, 0, S.gz(0) - c, S.gx(3) + c, S.lvY(st.n), S.gz(2) + c); }
  function spanText() { var r = sui.res; return r ? metres(r.wb.span) : ''; }
  var D = {
    slab: mk({ box: slabBox, dims: [
      { id: 't', axis: 'y', side: 'left', text: function () { return mm(st.t); } },
      { id: 'a', axis: 'x', text: function () { return metres(st.a); } },
      { id: 'b', axis: 'z', text: function () { return metres(st.b); } }] }, 'slab'),
    beam: mk({ box: beamBox, dims: [] }, 'beam'),
    col: mk({ box: colBox, dims: [
      { id: 'c', axis: 'x', text: function () { return mm(st.c); } },
      { id: 'cz', axis: 'z', text: function () { return mm(st.c); } }] }, 'col'),
    colCh: mk({ box: function () { return cornerAt('left'); }, dims: [], gap: 30 }, 'colCh'),
    colLv: mk({ box: function () { return cornerAt('right'); }, level0: 0, levelSide: 'right', dims: [], levels: [] }, 'colLv'),
    foot: mk({ box: footBox, level0: 0, levelSide: 'right', dims: [
      { id: 'B', axis: 'x', text: function () { return metres(st.B); } },
      { id: 'h', axis: 'y', side: 'left', text: function () { return mm(st.h); } }], levels: [] }, 'foot')
  };
  var SETS = { slab: ['slab'], beam: ['beam'], col: ['col', 'colCh', 'colLv'], foot: ['foot'] };
  var OWNER = { slab: 'slab', beam: 'beam', col: 'col', colCh: 'building', colLv: 'building', foot: 'foot' };
  function memberBox(id) {
    return id === 'slab' ? slabBox() : id === 'beam' ? beamBox() : id === 'foot' ? footBox() : id === 'building' ? bldBox() : colBox();
  }
  var dimsOn = '', visible = false;
  function setDims() { // the parts of the dimension sets that follow the state (beam direction, storeys, footing depth)
    var b = beamPick(), dir = b ? b.userData.dir : 'x';
    if (!DIMS.beam.length || DIMS.beam[1].axis !== dir)
      setD('beam', [{ id: 'D', axis: 'y', side: 'left', text: function () { return mm(st.D); } }, { id: 'span', axis: dir, text: spanText }]);
    var lv = [];
    for (var k2 = 0; k2 <= st.n; k2++) lv.push({ y: S.lvY(k2), name: k2 === 0 ? 'Ground' : k2 === st.n ? 'Roof' : 'Level ' + k2 });
    D.colLv.set({ levels: lv });
    // review M7: the "Top of footing" marker sat 450 mm above the founding level and their texts ran together; the
    // footing depth h is its own dimension line, so the levels are the ground and the founding level only
    D.foot.set({ levels: [{ y: 0, name: 'Ground' }, { y: -S.FD, name: 'Founding level' }] });
  }
  function chainDims() { // one 3.00 m dimension per storey on the outer edge of the left corner column
    var cb = cornerAt('left'), x = cb.min.x, z = cb.min.z, best = null;
    [[cb.min.x, cb.min.z], [cb.min.x, cb.max.z], [cb.max.x, cb.min.z], [cb.max.x, cb.max.z]].forEach(function (q) {
      var p = P2(q[0], 0, q[1]); if (!best || p[0] < best) { best = p[0]; x = q[0]; z = q[1]; }
    });
    var ds = [];
    for (var k = 1; k <= st.n; k++) ds.push({ id: 'H' + k, a: [x, S.lvY(k - 1), z], b: [x, S.lvY(k), z], text: metres(S.HS) });
    return ds;
  }
  function tagDims() { // QA hook contract: every visible text in the 3D view is reported by __v2.overlays()
    Object.keys(D).forEach(function (k) {
      D[k].svg.dataset.step = k;
      D[k].svg.querySelectorAll('text').forEach(function (t) { t.dataset.v2kind = t.closest('.v2k-lv') ? 'level' : 'dim'; t.dataset.v2perm = '1'; });
    });
  }
  function curId() { return panel ? STEPS[panel.step().index] : null; }
  function kOf() { var c = document.getElementById('cv').getBoundingClientRect(); return c.width / 1600 || 1; }
  function svgRect(el, k) { // a drawn element in overlay units
    var s = el.ownerSVGElement.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
  }
  function touch(p, q, pad) { return p.x < q.x + q.w + pad && p.x + p.w > q.x - pad && p.y < q.y + q.h + pad && p.y + p.h > q.y - pad; }
  function fitOut(n, mr) { // move every value that touches the member box (12 px clear) further out, 10 px at a time
    if (!mr) return;
    var k = kOf(), kit = D[n], dims = DIMS[n];
    for (var it = 0; it < 12; it++) {
      var moved = false;
      kit.svg.querySelectorAll('g[data-dim]').forEach(function (g) {
        var t = g.querySelector('text'), d = dims.filter(function (x) { return x.id === g.getAttribute('data-dim'); })[0];
        if (!t || !d || !touch(svgRect(t, k), mr, 12)) return;
        d.gap = (d.gap || (d.axis === 'y' ? 24 : 34)) + 10; moved = true;
      });
      // two values of one member never run together (review M8: the column's c and cz read "300mm300mm"): the later one moves out
      var gs = [].slice.call(kit.svg.querySelectorAll('g[data-dim]'));
      for (var a = 0; a < gs.length; a++) for (var b = a + 1; b < gs.length; b++) {
        var ta = gs[a].querySelector('text'), tb = gs[b].querySelector('text'); if (!ta || !tb) continue;
        if (!touch(svgRect(ta, k), svgRect(tb, k), 12)) continue;
        var db = dims.filter(function (x) { return x.id === gs[b].getAttribute('data-dim'); })[0]; if (!db || db.a) continue;
        db.gap = (db.gap || (db.axis === 'y' ? 24 : 34)) + 10; moved = true;
      }
      if (!moved) return;
      kit.update();
    }
  }
  function updDims() {
    var id = curId(); if (!visible || !SETS[id]) return;
    if (id === 'slab') nearPanel();
    SETS[id].forEach(function (n) {
      var kit = D[n], own = OWNER[n];
      if (n === 'colCh') DIMS[n] = chainDims(); // the outer corner changes with the view
      DIMS[n].forEach(function (d) { if (!d.a) d.gap = undefined; }); // a fresh layout for this view
      kit.set({ dims: DIMS[n] });
      if (own !== 'building') fitOut(n, rectOfBox(memberBox(own)));
    });
    tagDims();
  }
  K.follow(U.cam, updDims);

  // ---- section inset (step 3): the column as in the drawing schedule
  var sec = document.createElement('div'); sec.className = 'v2sec'; sec.dataset.v2kind = 'dim'; sec.dataset.v2perm = '1';
  sec.innerHTML = '<div class="k">COLUMN SECTION</div>';
  m.appendChild(sec);
  var cov = S.COV.col, bar = S.BAR;
  var secSvg = K.sectionSVG(sec, { b: st.c, h: st.c, cover: cov, bars: 4, barDia: bar.col, linkDia: bar.link, size: 170 });
  var secT = document.createElement('div'); secT.className = 't'; sec.appendChild(secT);
  function drawSection() {
    secSvg.update({ b: st.c, h: st.c, cover: cov, bars: 4, barDia: bar.col, linkDia: bar.link });
    secT.textContent = '4Y' + bar.col + ' bars, R' + bar.link + ' stirrups, cover ' + cov + ' mm';
  }

  // ---- panel per task
  var camNear = false, panel = null, intro = null, curTask = -1, quiet = false, lastCk = null, speak = false, failStep = -1, pendingTag = null;
  function build(t) {
    curTask = t;
    if (panel) panel.destroy();
    panel = K.createPanel(stage, {
      task: S.tasks[t].name, given: givenLine(t), taskLink: true,
      links: [{ id: 'replay', label: 'Watch again' }, { id: 'compare', label: 'Compare' }, { id: 'fx', label: 'Formulas' }, { id: 'reset', label: 'Start again' }],
      steps: DEF.map(function (d, i) {
        return { id: d.id, title: d.title, intro: d.intro, change: d.change.map(ctl), check: d.check.concat(i < 4 ? [TESTCK] : []), summary: d.summary,
          live: i < 4, action: { label: d.action ? d.action.label : 'Next step' } };
      }),
      onChange: onChange, onAction: onAction, onStep: onStep, onTask: function () { openIntro(); },
      onRetry: function () { if (failStep >= 0) { var k = failStep; failStep = -1; panel.goToStep(k, true); } },
      onClamp: function (id, v, which, text) { tags.show(id, tagAt(id), text, { cls: 'at' }); markTags(); },
      onLink: onLink,
      onFinish: function () { var n = document.getElementById('bNext'); if (n && !n.disabled) n.click(); }
    });
    panel.el.id = 'v2kPanel'; panel.el.dataset.qaUi = '1';
    panel.showLink('replay', false);
    keepMarks(panel.el);
    if (intro) intro.destroy();
    var I = introFor(t);
    intro = K.createIntro(stage, { kicker: 'PRACTICE', title: I.title, workOn: I.workOn, task: 'design', given: I.given, change: I.change,
      success: 'every check passes and the building stands when you test it.', signer: document.body.classList.contains('sg') });
    intro.el.id = 'v2kIntro'; intro.el.dataset.qaUi = '1';
    // open the first step that does not pass; the steps before it are done
    lastCk = checks(S.compute());
    var k = firstFailing(lastCk);
    for (var i = 0; i < k; i++) panel.complete(i);
    speak = false; panel.goToStep(k, true); speak = true;
    fit();
  }

  function onChange(id, v) {
    if (quiet) return;
    if (sui.busy) { quiet = true; panel.setValues(fromSt()); quiet = false; return; }
    U.mark();
    st[id] = v;
    pendingTag = id;
    showTag(id, S.compute()); // at once, in the frame of the input (the redraw can come a second later under load)
    S.req();
  }
  function onAction(stepId) {
    if (stepId === 'test') { failStep = -1; S.test(); return; }
    // steps 1 to 4 set the sizes; their verdict comes from the Test (R5), so "Next step" always moves on
    var i = STEPS.indexOf(stepId); panel.complete(i); panel.goToStep(i + 1, true);
  }
  function onStep(id, i) {
    sui.v2step = i;
    st.look = { slab: 'slab', beam: sui.res && sui.res.wb.np !== 2 ? 'beamE' : 'beamI', col: 'colI', foot: 'footI', test: 'gov' }[id];
    tags.clear();
    if (lastCk) setTimeout(function () { if (panel) sync(lastCk); }, 0);
    S.req();
    if (i === 4) staleTest();
    // after a failing Test the camera sits in the failure close up (the soil cut, a crushed column): going to another
    // step draws the intact building again and brings the camera back to that step's view (R4: its member in view)
    var wasFail = !sui.busy && i < 4 && !!(sui.failed || sui.close);
    if (wasFail) S.draw();
    // footings: the camera comes closer, so the footing depth and its three levels read apart; back to the whole block after
    if (id === 'foot' && !sui.busy) { var x = S.gx(FI), z = S.gz(FJ), b = st.B / 2 + 0.6;
      U.shot({ box: new R.Box3(new R.Vector3(x - b - 1, -S.FD - 0.4, z - b), new R.Vector3(x + b + 1, S.lvY(1) + 0.6, z + b)), dir: [-0.55, 0.32, -0.78], fov: 30 }, 900); camNear = true; } // R4: the ground storey and the floor above stay in view
    else if ((camNear || wasFail) && !sui.busy) { camNear = false; U.shot(S.shotAll(), 900); }
    // s6v06 says "Every member passes": only after a passing Test of this design (R1, R5), never as step 5 opens on an untested or failed design
    if (speak && VOICE[id] && (id !== 'test' || (tested() && lastTest.pass))) S.say(VOICE[id]);
    S.v2('v2step', id, i);
  }
  function onLink(id) {
    if (sui.busy) return;
    if (id === 'replay') { if (S.v2 && S.v2.fail && S.v2.fail.replay) S.v2.fail.replay(); return; }
    if (id === 'compare') { var k = document.getElementById('dlK'); if (k && sui.prev) k.click(); }
    if (id === 'fx') { var f = document.querySelector('#rail button[data-k="fx"]'); if (f) f.click(); else U.showFx(true); }
    if (id === 'reset') { // the task starts again: its start sizes (the rail's reset) and the panel back at step 1, no step done
      var r = document.querySelector('#rail button[data-k="reset"]'); if (r) r.click();
      testedKey = null; build(st.task);
      for (var j = 0; j < STEPS.length; j++) panel.complete(j, false);
      speak = false; panel.goToStep(0, true); speak = true;
      onDraw(S.compute());
    }
  }

  // ---- change tag: beside the member of the changed size (fix/V2-PATTERN.md section 9: 'v2side', never on the member
  // nor centred on a dimension value), to the right of its screen box at mid height
  var TAGOF = { t: 'slab', D: 'beam', c: 'col', B: 'foot', h: 'foot' };
  function tagAt(id) {
    return function () {
      var r = rectOfBox(memberBox(TAGOF[id] || 'col')); if (!r) return null;
      return [Math.min(r.x + r.w + 18, 1380), r.y + r.h * (id === 'h' ? 0.75 : 0.5)];
    };
  }
  (function () { // place a new tag at once (the kit positions it on its next animation frame; until then it sat at 0, 0)
    var show0 = tags.show;
    tags.show = function (id, at, text, so) {
      so = so || {}; so.cls = 'v2side';
      show0.call(tags, id, at, text, so);
      var p = typeof at === 'function' ? at() : at, els = m.querySelectorAll('.v2k-tag');
      for (var i = 0; i < els.length; i++) if (els[i].style.display === 'block' && els[i].textContent === text && p) {
        els[i].style.left = p[0].toFixed(1) + 'px'; els[i].style.top = p[1].toFixed(1) + 'px'; els[i].style.opacity = '1';
      }
    };
  })();
  function showTag(id, res) { var txt = tagText(id, res); if (txt) { tags.show(id, tagAt(id), txt); markTags(); } }
  function tagText(id, res) {
    var r = res || sui.res;
    switch (id) {
      case 't': return 'slab ' + mm(st.t);
      case 'D': return 'beams ' + mm(st.D) + ' deep';
      case 'c': return 'column ' + st.c + ' by ' + mm(st.c);
      case 'B': return 'footing ' + metres(st.B) + (r ? ', soil ' + kPa(r.ws.q) : '');
      case 'h': return 'footing ' + mm(st.h) + ' deep';
    }
    return '';
  }
  function markTags() { m.querySelectorAll('.v2k-tag').forEach(function (e) { e.dataset.v2kind = 'value'; e.dataset.v2perm = '0'; }); }

  // ---- every redraw: values, checks, the step button, section, dimension lines, the pending change tag
  function sync(ck) {
    compareOn(!!sui.prev);
    paintLines();
    showCur();
  }
  // review M11: the panel stops above the signer, so with the done steps above it the open step's check was cut off
  // at the bottom; the step list scrolls so the open step and the next step's line show whole (the open step's top first)
  function showCur() {
    var L = panel && panel.el.querySelector('.v2k-sl2'), c = L && L.querySelector('.v2k-cur'); if (!c) return;
    var nx = c.nextElementSibling, top = c.offsetTop - L.offsetTop, bot = (nx ? nx.offsetTop + nx.offsetHeight : c.offsetTop + c.offsetHeight) - L.offsetTop, want = L.scrollTop; // the next step's line shows too when it fits
    if (bot > want + L.clientHeight) want = bot - L.clientHeight;
    if (top < want) want = top;
    if (Math.abs(want - L.scrollTop) > 1) L.scrollTop = want;
  }
  // S4R R1 R5 (S4 v2ui.js paintLines): no green tick while the design is untested or failed its Test: the done step
  // lines show their step number in grey; the counter and the check list are hidden before Test
  function paintLines() {
    if (!panel) return;
    var t = tested(), failed = t && !lastTest.pass;
    panel.el.classList.toggle('v2nt', !t); panel.el.classList.toggle('v2fl', failed);
    panel.el.querySelectorAll('.v2k-sl2 > li > .v2k-line').forEach(function (b) {
      var g = b.querySelector('b'); if (!g) return;
      var li = b.parentNode, n = [].indexOf.call(li.parentNode.children, li) + 1; // the step's own number: the open step has no line
      var want = (!t || failed) && b.classList.contains('done') ? String(n) : null;
      if (want) { if (g.textContent !== want) g.textContent = want; b.classList.add('v2nd'); }
      else if (b.classList.contains('v2nd')) { b.classList.remove('v2nd'); if (b.classList.contains('done') && g.textContent !== '✓') g.textContent = '✓'; }
    });
  }
  function compareOn(on) {
    var b = [].filter.call(panel.el.querySelectorAll('.v2k-links button'), function (x) { return x.textContent === 'Compare'; })[0];
    if (!b) return; b.disabled = !on || sui.busy; b.title = on ? '' : 'Test your design first, then compare';
  }
  // the test step has no control, so a size changed after its test (other step, undo, Start again) leaves its result
  // standing; the kit has no call to return a step to "ready", so the panel is built again (first failing step opens)
  var testedKey = null;
  function dKey() { return [st.task, st.t, st.D, st.c, st.B, st.h, st.n].join('|'); }
  function staleTest() {
    if (!panel || testedKey === null || testedKey === dKey() || sui.busy) return;
    var s = panel.step(); if (s.index !== 4 || s.phase === 'ready') return;
    testedKey = null; setTimeout(function () { build(st.task); onDraw(sui.res || S.compute()); }, 0);
  }
  function onDraw(res) {
    if (st.task !== curTask) build(st.task);
    staleTest();
    if (testedKey !== dKey()) panel.showLink('replay', false); // the design changed: there is no failure to watch again
    quiet = true; panel.setValues(fromSt()); quiet = false;
    lastCk = checks(res);
    panel.setChecks(lastCk);
    sync(lastCk);
    setDims(); drawSection(); updVis(true);
    if (pendingTag) { showTag(pendingTag, res); pendingTag = null; }
  }
  S.on('draw', onDraw);
  S.on('step', function (i) { // a task opens (design.js runner): its panel and its intro card
    build(i); introIdx = -1;
  });
  S.on('test0', function () { if (panel) { panel.testing(); panel.showLink('replay', false); } tags.clear(); updVis(true); });
  S.on('test1', function (r) {
    if (!panel) return;
    var res = sui.res || S.compute();
    var pass = r.pass && S.loadsOk(); testedKey = dKey();
    lastTest = { pass: pass, cause: r.cause };
    lastCk = checks(res); panel.setChecks(lastCk);
    failStep = !pass && r.cause ? (CAUSE_STEP[r.cause] != null ? CAUSE_STEP[r.cause] : firstFailing(lastCk)) : -1;
    panel.result(pass);
    panel.showLink('replay', !pass); // Watch again: the same event once more, after a failing Test only
    compareOn(true); updVis(true); paintLines();
  });

  // (copied from S4 v2ui.js) The panel redraws its step list on every step change. Stable ids and, for a QA walker that marked the controls
  // (data-qa-*), the same marks on the redrawn controls, keyed by their place in the panel. No effect on the trainee.
  function ctlKey(e) {
    var li = e.closest('.v2k-sl2 > li'), lis = li ? [].indexOf.call(li.parentNode.children, li) : -1;
    var row = e.closest('.v2k-in'), lab = row && row.querySelector('.v2k-lb');
    var sib = e.parentNode ? [].indexOf.call(e.parentNode.querySelectorAll(e.tagName), e) : 0;
    return [lis, (e.className || '').toString().split(' ')[0], lab ? lab.textContent : '', e.tagName, e.type || '', sib].join('|');
  }
  var marks = {}; // kept across panels: build() makes a new panel (task change, a stale Test), its controls keep their marks
  function keepMarks(root) {
    function apply() {
      root.querySelectorAll('button,input,output,[role]').forEach(function (e) {
        var mk = marks[ctlKey(e)]; if (!mk) return;
        for (var n in mk) if (e.getAttribute(n) === null) e.setAttribute(n, mk[n]);
      });
    }
    function idsFor() {
      var c = root.querySelector('.v2k-cnt'), a = root.querySelector('.v2k-all'), r = root.querySelector('.v2k-res');
      if (c) c.id = 'v2kCnt'; if (a) a.id = 'v2kAll'; if (r) r.id = 'v2kRes';
    }
    new MutationObserver(function (ms) {
      ms.forEach(function (mu) {
        if (mu.type === 'attributes') { var n = mu.attributeName, t = mu.target; if (t.getAttribute(n) !== null) { var k = ctlKey(t); (marks[k] = marks[k] || {})[n] = t.getAttribute(n); } return; }
      });
      idsFor(); paintLines(); apply();
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-qa-i'] });
    idsFor(); apply();
  }

  // ---- intro: when a task opens (after the course's start card), and from the panel's Task link
  var introIdx = -1;
  function openIntro() {
    if (!intro || intro.isOpen()) return;
    panel.show(false); updVis(true);
    intro.show().then(function () { panel.show(true); updVis(true); });
  }
  function closeIntro() { if (intro && intro.isOpen()) { var b = intro.el.querySelector('.v2k-start'); if (b) b.click(); } }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && intro && intro.isOpen()) closeIntro(); });

  // ---- visibility: dimension lines and the inset only in their own step, never during a test, a failure, Compare or the intro
  function updVis(force) {
    var cur = curId(), introOn = !!(intro && intro.isOpen());
    var on = !!panel && !sui.busy && !sui.failed && !st.cmp && !introOn;
    var key = on + '|' + cur;
    if (key !== dimsOn || force) {
      dimsOn = key; visible = on;
      Object.keys(D).forEach(function (k) { D[k].show(on && (SETS[cur] || []).indexOf(k) >= 0); });
      updDims(); tagDims();
    }
    sec.style.display = on && cur === 'col' ? '' : 'none';
  }
  function fit() { if (window.V3) return; var r = stage.getBoundingClientRect(); if (panel && r.width) panel.fit(r.width / 1600); } // v3: the card has its own layout
  window.addEventListener('resize', fit);
  function loop() {
    try {
      // v3: no practice intro card on each task (SPEC 1: one sentence in the instruction card says what to do)
      if (!window.V3 && window.__live && typeof U.idx === 'number' && U.idx !== introIdx) { introIdx = U.idx; if (st.task === U.idx) openIntro(); else introIdx = -1; }
      updVis(false);
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  build(st.task); onDraw(sui.res || S.compute()); requestAnimationFrame(loop);

  // ---- QA: a QA call acts as the trainee pressing Start on the intro card first
  window.addEventListener('load', function () {
    var Q = window.__v2; if (!Q) return;
    ['ready', 'set', 'over', 'test', 'replay', 'eye', 'storeys', 'view', 'step'].forEach(function (k) {
      var f = Q[k]; if (typeof f !== 'function') return;
      Q[k] = function () { closeIntro(); return f.apply(Q, arguments); };
    });
  });

  function rectOf(n) { var c = document.getElementById('cv').getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function client(p) { var c = document.getElementById('cv').getBoundingClientRect(), k = c.width / 1600; return { x: p[0] * k, y: p[1] * k }; }
  function dimLineOf(g) { // the dimension line is the third segment of the kit's path (ext, ext, line, ticks)
    var p = g.querySelector('path'); if (!p) return null;
    var n = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    return n.length >= 12 ? [[n[8], n[9]], [n[10], n[11]]] : null;
  }
  var AX = { t: 'h', D: 'h', h: 'h', cz: 'h', a: 'w', b: 'w', span: 'w', c: 'w', B: 'w' };
  S.v2ui = {
    mount: m, dimsKit: D,
    panel: function () { return panel; }, intro: function () { return intro; }, closeIntro: closeIntro, openIntro: openIntro,
    stepId: curId,
    goStep: function (i) { return panel ? panel.goToStep(i, true) : false; },
    checks: function () { return lastCk; },
    // v3: the one line after Test in the instruction card, from the same source as the checks (R1): the failing member
    // and the step where it is fixed, or the pass
    result: function () {
      var c = testCheck(); if (c.ok === null || c.ok === undefined) return null;
      if (c.ok) return { ok: true, text: c.text };
      var k = lastTest && CAUSE_STEP[lastTest.cause];
      return { ok: false, text: c.text + (k != null ? ' Fix it in step ' + (k + 1) + '.' : '') };
    },
    // QA (v2qa.js): the member of a step on screen, its dimension lines and level markers, all in px from the #cv corner
    memberBox: memberBox,
    memberRect: function (id) { var r = rectOfBox(memberBox(id || curId())), k = kOf(); return r ? { x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k } : null; },
    dims: function () {
      updVis(true);
      var cur = curId(), out = [];
      if (!visible || !SETS[cur]) return out;
      SETS[cur].forEach(function (n) {
        D[n].svg.querySelectorAll('g[data-dim]').forEach(function (g) {
          var id = g.getAttribute('data-dim'), t = g.querySelector('text'), L = dimLineOf(g);
          if (!t || !L) return;
          var val = { t: st.t, D: st.D, c: st.c, cz: st.c, B: st.B * 1000, h: st.h, a: st.a * 1000, b: st.b * 1000, span: sui.res ? sui.res.wb.span * 1000 : null }[id];
          // H1..Hn: the storey heights of the building (beside the building, not the column): axis 'storey'
          out.push({ id: id, of: OWNER[n], axis: AX[id] || 'storey', value: val != null ? val : S.HS * 1000, text: t.textContent, rect: rectOf(t), extA: client(L[0]), extB: client(L[1]) });
        });
      });
      return out;
    },
    levels: function () {
      var out = [], cur = curId(); if (!visible || !SETS[cur]) return out;
      SETS[cur].forEach(function (n) {
        D[n].svg.querySelectorAll('.v2k-lv').forEach(function (g) { var t = g.querySelector('text'); if (t) out.push({ text: g.textContent, rect: rectOf(t), of: OWNER[n] }); });
      });
      return out;
    }
  };
})();

/* BDCBD501 design lab L3: simply supported beam (slot S3, web object 6hxzl3Sm0FS).
   Runs after lab.js (engine, exports window.__eng, fix/ENGINE-API.md) and calc.js (generated from
   fix/designlab/calc.mjs by fix/designlab/gen-calc.mjs). Numbers come from window.RCcalc; the BS 8110 steps that
   calc.mjs had at first (OQ-01 K route, OQ-09 vc, OQ-13 links, OQ-10 modification factor, OQ-17 Ec) are all in calc.js now;
   fix/qa/gate-L3.md lists them under CALC NEEDS.
   The trainee changes span, loads, section, cover, bars, links and materials; the beam, its loads, reactions, BMD and
   SFD, the checks and the Formulas panel update live. Test plays the loading and the consequence at the exact place.
   RC_S3_Done is set only when every design task has passed. T = fix/manual/BDCBD501-trainee.txt line. */
(function () {
  'use strict';
  var E = window.__eng, C = window.RCcalc;
  if (!E || !C) { console.error('design.js: lab.js or calc.js missing'); return; }
  var U = E.lab, S = E.sim, R = E.R, I = E.I, $ = E.He;

  // ---- manual data
  // Task 43 (T L3905-L3907): simply supported, 7 m, gk 12 (self-weight included), qk 8 kN/m, b 275, d 450,
  //   fcu 30, fy 500; asks for As. Section depth h, cover, bars and links are the trainee's (h 495 gives d 450 with
  //   cover 25, Ø10 links, Ø20 bars).
  // Task 42 (T L3898-L3903): simply supported classroom beam, effective span 8 m, gk 15 kN/m from slab and finishes
  //   (self-weight to add, b × D × 24, T L3707-L3710), qk 10 kN/m; the trainee chooses b and d. The task gives no
  //   material strengths: fcu 30 and fy 460 are typical values (to confirm).
  var TASKS = [
    { id: 't43', name: 'Task 43', ref: '', L: 7, gk: 12, qk: 8, sw: false, fcu: 30, fy: 500, mat: 'task',
      give: 'Span 7 m, gₖ 12 kN/m with self-weight, qₖ 8 kN/m, b 275, d 450, fcu 30, fy 500',
      start: { b: 275, h: 495, cover: 25, n: 2, dia: 20, ld: 10, sv: 300, fyv: 250 },
      good: { b: 275, h: 495, cover: 25, n: 4, dia: 20, ld: 10, sv: 300, fyv: 250 } },
    { id: 't42', name: 'Task 42', ref: '', L: 8, gk: 15, qk: 10, sw: true, fcu: 30, fy: 460, mat: 'typical',
      give: 'Span 8 m, gₖ 15 kN/m plus self-weight, qₖ 10 kN/m',
      start: { b: 250, h: 400, cover: 25, n: 3, dia: 20, ld: 8, sv: 250, fyv: 250 },
      good: { b: 300, h: 650, cover: 25, n: 4, dia: 25, ld: 10, sv: 275, fyv: 250 } }
  ];
  var GAMMA = 24;            // kN/m³, reinforced concrete (T L3710)
  var HAGG = 20;             // max aggregate, typical value, to confirm (spacing rule T L3530)
  var HANGER = 12;           // 2 top hanger bars hold the links: detailing, typical value, to confirm
  var DIAS = [12, 16, 20, 25, 32], LDIAS = [6, 8, 10, 12], FCUS = [25, 30, 35, 40], FYS = [250, 460, 500], FYVS = [250, 460];
  var LIM = { L: [3, 9, 0.25], h: [250, 900, 5], b: [150, 450, 25], cover: [25, 40, 5], gk: [0, 60, 0.5], qk: [0, 40, 0.5], n: [2, 8, 1], sv: [100, 450, 25] };
  // kit steps per task (fix/research/v2-plan-S3.md section 2) and the failure modes each step adds: a Test in step k
  // plays only the modes of steps 1 to k; the last step plays every mode and is the only one that emits 'test'
  var KSTEPS = [
    [{ id: 'load', t: 'Load', modes: [] }, { id: 'bend', t: 'Bending steel', modes: ['bend', 'detail', 'defl'] }, { id: 'links', t: 'Stirrups', modes: ['shear'] }],
    [{ id: 'load', t: 'Load', modes: [] }, { id: 'section', t: 'Section', modes: ['crush'] }, { id: 'bend', t: 'Bending steel', modes: ['bend', 'detail', 'defl'] }, { id: 'links', t: 'Stirrups', modes: ['shear'] }]
  ];

  // ---- voice: Imani lines (fix/voice/requests-L3.txt, v2 lines s3v01..06 from fix/voice/requests.txt). A key in CLIPS
  // has its mp3 and words.json in narr/; without one, the caption and the signer run from the text alone.
  var CLIPS = { s3d01: 1, s3d02: 1, s3d03: 1, s3d04: 1, s3d05: 1, s3d06: 1, s3d07: 1, s3d08: 1, s3d09: 1, s3d10: 1, s3v01: 1, s3v02: 1, s3v03: 1, s3v04: 1, s3v05: 1, s3v06: 1 };
  var LINES = {
    s3d01: 'Task forty three. A simply supported beam, seven metres long, carries twelve kilonewtons per metre dead load and eight imposed. Choose the bottom bars and the stirrups, then press Test.',
    s3d02: 'It holds. The bottom bars carry the bending, the stirrups carry the shear, and the beam is deep enough for its span.',
    s3d03: 'Task forty two. A classroom beam spans eight metres. It carries fifteen kilonewtons per metre dead load, ten imposed, and its own weight. Choose the width, the depth, the bars and the stirrups so that every check passes.',
    s3d04: 'Well designed. Every check passes for task forty two, and the beam holds.',
    s3d05: 'Too little bottom steel. The bars stretch at mid span and cracks open on the tension face. Add bars or use bigger bars.',
    s3d06: 'The stirrups are too far apart. Diagonal cracks open near the supports, where the shear is highest. Bring the stirrups closer or use bigger stirrups.',
    s3d07: 'The beam is too shallow. The concrete at the top crushes at mid span. Make the beam deeper or wider.',
    s3d08: 'The beam is too slender for its span. It sags too much. Make it deeper.',
    s3d09: 'Lab three is done. You designed a beam that carries its load.',
    s3d10: 'The bars break a detailing rule. Check that they fit in the width, and the minimum and maximum steel.',
    // v2 lines (fix/research/v2-plan-S3.md section 8): not in CLIPS until the clips arrive, so captions and signer run from the text
    s3v01: 'Task forty three. This beam spans seven metres between two supports. Its size and its loads are given. You choose the bottom bars and the stirrups, then you test it.',
    s3v02: 'Task forty two. This classroom beam spans eight metres and also carries its own weight. You choose its width and depth first, then the bars and the stirrups.',
    s3v03: 'Watch the load come on. The beam bends most at mid span, and the shear is largest at the supports.',
    s3v04: 'There are not enough stirrups. Every beam needs at least the minimum stirrups, or one diagonal crack can open near a support. Use bigger stirrups or bring them closer.',
    s3v05: 'The stirrups are too weak for this shear. Diagonal cracks open near the supports, where the shear is highest. Use bigger stirrups or bring them closer.',
    s3v06: 'The stirrups are too far apart. A diagonal crack can pass between two of them near a support. Bring the stirrups closer.'
  };
  function say(key) {
    var text = LINES[key];
    if (CLIPS[key]) return U.say(key, text);
    if (U.sign && U.sign.cache) U.sign.cache[''] = null; // signer uses the caption text, no words.json fetch
    return U.say('', text);
  }

  // ---- v2 seam (pattern: S4 design.js, fix/BRIEF-v2-cdlab.md section 3): v2look.js, v2fail.js, v2ui.js and v2qa.js
  // register on window.__S3 (loaded after this file). v2('event', ...) calls every handler; an optional override
  // V2X.<name> replaces a default (frame, fail). With no v2 file loaded the lab behaves as before.
  var V2X = {}, V2ON = {};
  function v2(ev, a, b, c) { if (ev === 'change') hush(); (V2ON[ev] || []).forEach(function (f) { try { f(a, b, c); } catch (e) { console.error('v2 ' + ev, e); } }); }

  // ---- state
  var st = { task: 0 };
  var ui = { raf: 0, busy: false, res: null, ref: null, done: [false, false], eye: false, cmp: false, tested: null, kstep: null, dg: true, last: null };
  function task() { return TASKS[st.task]; }
  // pattern section 5 (M4): any input or preset change stops the narration and clears its caption
  function hush() { try { if (U && U.stopSay) U.stopSay(); } catch (e) { /* not ready yet */ } }
  function preset(i, which) {
    var t = TASKS[i]; hush();
    st.task = i; st.L = t.L; st.gk = t.gk; st.qk = t.qk; st.sw = t.sw; st.fcu = t.fcu; st.fy = t.fy;
    Object.assign(st, t[which || 'start']);
  }

  // ---- calculation
  function compute(s) {
    s = s || st;
    var t = TASKS[s.task], L = s.L;
    var d = s.h - s.cover - s.ld - s.dia / 2;                       // T L3673 (described), digest §3.6 step 1
    var load = C.beamDesignLoad({ b_m: s.b / 1000, D_m: s.h / 1000, unitWeight_kNm3: s.sw ? GAMMA : 0, otherGk_kNm: s.gk, otherQk_kNm: s.qk });
    var w = load.w_kNm;
    var rx = C.simplySupportedReactions({ span_m: L, udls: [{ w_kNm: w, start_m: 0, end_m: L }] });
    var dg = C.simplySupportedDiagrams({ span_m: L, udls: [{ w_kNm: w, start_m: 0, end_m: L }], n: 61 });
    var M = C.momentSimpleUdl_kNm({ w_kNm: w, L_m: L }), V = rx.RA_kN;
    var fl = C.flexureDesign({ M_kNm: M, b_mm: s.b, d_mm: d, fcu_MPa: s.fcu, fy_MPa: s.fy });   // BS K route (OQ-01)
    var man = C.flexureDesign({ M_kNm: M, b_mm: s.b, d_mm: d, fcu_MPa: s.fcu, fy_MPa: s.fy, method: 'manual' });
    var AsProv = C.barsArea_mm2(s.dia, s.n);
    var AsMin = C.minSteelArea_mm2({ b_mm: s.b, h_mm: s.h, fy_MPa: s.fy }), AsMax = C.maxSteelArea_mm2({ b_mm: s.b, h_mm: s.h });
    var AsDes = Math.max(fl.As_req_mm2, AsMin);                       // as calc.beamDesign
    var sh = C.beamShearDesign({ V_kN: V, b_mm: s.b, d_mm: d, fcu_MPa: s.fcu, As_mm2: AsProv, fyv_MPa: s.fyv, linkDia_mm: s.ld, linkSpacing_mm: s.sv, linkLegs: 2, w_kNm: w, span_m: L });
    var df = C.spanDepthCheck({ span_mm: L * 1e3, d_mm: d, support: 'simple', M_kNm: M, b_mm: s.b, fy_MPa: s.fy, As_req_mm2: AsDes, As_prov_mm2: AsProv });
    var sec = C.rectSection({ b_mm: s.b, h_mm: s.h });
    var Ec = C.concreteModulus_MPa({ fcu_MPa: s.fcu });
    var delta = C.deflectionSimpleUdl_mm({ w_kNm: load.Gk_kNm + load.Qk_kNm, L_m: L, E_MPa: Ec, I_mm4: sec.Ixx_mm4 });
    var spc = C.spacingRules({ barDia_mm: s.dia, maxAggregate_mm: HAGG });
    var clear = (s.b - 2 * s.cover - 2 * s.ld - s.n * s.dia) / (s.n - 1);
    var ck = {}; sh.checks.forEach(function (c) { ck[c.id] = c.ok; });
    var ok = {
      crush: !fl.compressionSteelNeeded,
      steel: !fl.compressionSteelNeeded && AsProv >= fl.As_req_mm2 - 1e-9,
      shearMax: ck.vmax, links: ck.links && ck.vcap, sv: ck.sv && s.sv >= spc.linkMinSpacing_mm,
      defl: df.checks[0].ok,
      fit: clear >= spc.beamMinClear_mm - 1e-9,
      asmin: AsProv >= AsMin - 1e-9, asmax: AsProv <= AsMax + 1e-9
    };
    var res = { s: s, d: d, load: load, w: w, rx: rx, dg: dg, M: M, V: V, fl: fl, man: man, AsProv: AsProv, AsDes: AsDes, sh: sh,
      df: df, sec: sec, Ec: Ec, delta: delta, spc: spc, clear: clear, AsMin: AsMin, AsMax: AsMax, ok: ok, ck: ck };
    res.uT = 100 * fl.As_req_mm2 / AsProv;      // tension steel (As at K' when K > K')
    res.uC = 100 * fl.utilisation;               // compression zone, K / K'
    res.uB = Math.max(res.uT, res.uC);
    res.uV = Math.max(100 * sh.utilisation, 100 * sh.v_MPa / sh.vmax_MPa, 100 * s.sv / sh.svMax_mm);
    res.uD = 100 * df.utilisation;
    res.modes = [];
    if (!ok.crush) res.modes.push('crush');
    if (ok.crush && !ok.steel) res.modes.push('bend');
    // R1: the order of the kit steps and their check lines (Section, Bending steel: steel, span/depth, bars fit; Links),
    // so the shown cause (modes[0]) is always the first failing line of "What you check"
    if (!ok.defl) res.modes.push('defl');
    if (!ok.fit || !ok.asmin || !ok.asmax) res.modes.push('detail');
    if (!ok.shearMax || !ok.links || !ok.sv) res.modes.push('shear');
    res.pass = res.modes.length === 0;
    return res;
  }
  window.__L3 = { set: function (o) { U.mark(); Object.assign(st, o); req(); }, st: st, ui: ui, compute: compute, tasks: TASKS, preset: preset, consts: { GAMMA: GAMMA, HAGG: HAGG, HANGER: HANGER } };

  // ---- formatting with units
  function fm(v, dp) { return v === null || v === undefined || isNaN(v) ? '·' : (+v).toFixed(dp); }
  var DP = { 'kN': 1, 'kN/m': 2, 'kNm': 1, 'mm': 0, 'mm²': 0, 'N/mm²': 2, 'kN/mm²': 1, '': 3 };
  function fv(stp) { return fm(stp.value, DP[stp.unit] === undefined ? 2 : DP[stp.unit]) + (stp.unit ? ' ' + stp.unit : ''); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function chip(c, note) { return c ? ' <i class="ch ' + (c === 'manual' ? 'm' : c === 'manual note' ? 'n' : 'b') + '"' + (note ? ' title="' + esc(note) + '"' : '') + '>' + c + '</i>' : ''; }

  // ---- panel
  var css = document.createElement('style');
  css.textContent =
    '#dl{position:absolute;right:16px;top:70px;width:384px;max-height:534px;overflow:auto;background:rgba(255,255,255,.96);border-radius:16px;padding:8px 14px 10px;box-shadow:0 8px 24px rgba(15,46,90,.2);z-index:8;border-top:6px solid var(--amb);box-sizing:border-box}' +
    'body.pre #dl{visibility:hidden}#dl .k{font-size:11px;letter-spacing:.14em;font-weight:800;color:#b97800}' +
    '#dl h4{margin:1px 0 1px;font-size:17px;color:var(--navy)}#dl .gv{margin:0 0 3px;font-size:11.5px;line-height:1.3;color:var(--muted)}' +
    '#dl .sec{margin:4px 0 0;font-size:10.5px;font-weight:800;letter-spacing:.12em;color:var(--navy);opacity:.8}' +
    '#dl .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 8px}' +
    '#dl .stp{display:flex;flex-direction:column;font-size:10.5px;color:var(--muted);font-weight:700}' +
    '#dl .stp div{display:flex;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:9px;height:24px;margin-top:1px}' +
    '#dl .stp button{width:23px;height:22px;border:0;background:#eef3f9;color:var(--navy);font-size:16px;font-weight:800;cursor:pointer;border-radius:8px}' +
    '#dl .stp button:focus-visible,#dl input:focus-visible,#dl .bt:focus-visible{outline:3px solid var(--blue);outline-offset:1px}' +
    '#dl .stp b{font-size:12.5px;color:var(--ink);white-space:nowrap}' +
    '#dl .sl{display:flex;justify-content:space-between;align-items:baseline;font-size:10.5px;font-weight:700;color:var(--muted);margin-top:2px}#dl .sl b{font-size:15px;color:var(--ink)}' +
    '#dl input[type=range]{width:100%;height:18px;margin:0;accent-color:var(--blue);cursor:pointer}' +
    '#dl .nu{margin:2px 0 0;font-family:"Cambria Math","Times New Roman",serif;font-size:14px;line-height:1.3;color:var(--ink)}' +
    '#dl .ck{display:flex;flex-wrap:wrap;gap:3px;margin-top:5px}#dl .ck span{font-size:10.5px;font-weight:700;border-radius:7px;padding:2px 6px;background:#fee2e2;color:var(--red)}#dl .ck span.ok{background:#dcfce7;color:#15803d}' +
    '#dl .bs{display:flex;gap:8px;margin-top:6px}#dl .bt{height:34px;border:0;border-radius:12px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;letter-spacing:.02em}' +
    '#dl #dlT{flex:1;background:var(--navy);color:#fff}#dl #dlK{width:112px;background:#eef2f7;color:var(--navy)}#dl #dlK.on{background:var(--blue);color:#fff}#dl .bt:disabled{opacity:.5;cursor:default}' +
    '#lbls .lbl.keep.hid{opacity:1}' +
    '#fx i.ch{font-style:normal;font-family:Inter,sans-serif;font-size:9.5px;font-weight:800;border-radius:5px;padding:0 5px;margin-left:3px;white-space:nowrap}#fx i.ch.m{background:#e8eefc;color:#1E63B8}#fx i.ch.n{background:#fff1d6;color:#9a5b00}#fx i.ch.b{background:#ede9fe;color:#5b21b6}' +
    '#lg3{position:absolute;left:84px;top:124px;display:none;align-items:center;gap:8px;background:rgba(255,255,255,.94);border-radius:12px;padding:6px 10px;font-size:12px;font-weight:700;color:var(--navy);box-shadow:0 4px 14px rgba(15,46,90,.18);z-index:7}' +
    '#lg3.show{display:flex}#lg3 s{display:block;width:150px;height:10px;border-radius:5px;background:linear-gradient(90deg,#22a34a,#e9a400 70%,#f0260d)}#lg3 em{font-style:normal;color:var(--muted);font-weight:600}body.wy #lg3{display:none}';
  document.head.appendChild(css);
  function stepper(id, label) {
    return '<label class="stp"><span>' + label + '</span><div><button type="button" data-k="' + id + '" data-d="-1" aria-label="' + label + ' less">−</button><b id="dlv_' + id + '"></b><button type="button" data-k="' + id + '" data-d="1" aria-label="' + label + ' more">+</button></div></label>';
  }
  function slider(id, label) {
    var L = LIM[id];
    return '<label class="sl" for="dl_' + id + '"><span>' + label + '</span><b id="dlv_' + id + '"></b></label><input id="dl_' + id + '" type="range" min="' + L[0] + '" max="' + L[1] + '" step="' + L[2] + '">';
  }
  var box = document.createElement('div');
  box.id = 'dl'; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'dlH');
  box.innerHTML =
    '<div class="k">DESIGN TASK</div><h4 id="dlH"></h4><p class="gv" id="dlG"></p>' +
    '<div class="sec">SPAN AND LOADS</div>' + slider('L', 'Effective span L') +
    '<div class="g3">' + stepper('gk', 'Dead gₖ') + stepper('qk', 'Imposed qₖ') +
    '<label class="sl" style="justify-content:flex-start;gap:5px;cursor:pointer;align-items:center;margin-top:12px"><input type="checkbox" id="dlW" style="accent-color:var(--blue)"><span>Add self-weight</span></label></div>' +
    '<div class="sec">SECTION AND CONCRETE</div>' + slider('h', 'Overall depth h') +
    '<div class="g3">' + stepper('b', 'Width b') + stepper('cover', 'Cover') + stepper('fcu', 'f<sub>cu</sub>') + '</div>' +
    '<div class="sec">STEEL</div>' +
    '<div class="g3">' + stepper('n', 'Bottom bars') + stepper('dia', 'Bar size') + stepper('fy', 'f<sub>y</sub>') + '</div>' +
    '<div class="g3">' + stepper('ld', 'Stirrup size') + stepper('sv', 'Stirrup spacing') + stepper('fyv', 'f<sub>yv</sub>') + '</div>' +
    '<div class="nu" id="dlN" aria-live="polite"></div>' +
    '<div class="ck" id="dlC" aria-live="polite"></div>' +
    '<div class="bs"><button type="button" class="bt" id="dlT">Test: load the beam</button><button type="button" class="bt" id="dlK" aria-pressed="false">Compare</button></div>';
  $('#stage').appendChild(box);
  var legend = document.createElement('div');
  legend.id = 'lg3';
  legend.innerHTML = '<span>Utilisation</span><em>0 %</em><s></s><em>100 %</em>';
  $('#stage').appendChild(legend);

  var safe0 = U.safe;
  U.safe = function () { var s = safe0(); s.x1 = Math.min(s.x1, 1186); if (U.whyOn && !U.fxOn) s.x0 = 86; return s; }; // the why card sits below the beam: keep both supports in view

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pickList(key) { return key === 'dia' ? DIAS : key === 'ld' ? LDIAS : key === 'fcu' ? FCUS : key === 'fy' ? FYS : key === 'fyv' ? FYVS : null; }
  function bump(key, dir) {
    if (ui.busy) return;
    U.mark();
    var list = pickList(key);
    if (list) st[key] = list[clamp(list.indexOf(st[key]) + dir, 0, list.length - 1)];
    else { var L = LIM[key]; st[key] = clamp(Math.round((st[key] + dir * L[2]) / L[2]) * L[2], L[0], L[1]); }
    req();
    v2('change', key, st[key]);
  }
  box.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (b) bump(b.dataset.k, +b.dataset.d); });
  ['L', 'h'].forEach(function (k) {
    var el = $('#dl_' + k), marking = false;
    el.addEventListener('input', function () { if (ui.busy) return; if (!marking) { U.mark(); marking = true; } st[k] = +el.value; req(); v2('change', k, st[k]); });
    el.addEventListener('change', function () { marking = false; });
  });
  $('#dlW').addEventListener('change', function () { U.mark(); st.sw = this.checked; req(); v2('change', 'sw', st.sw); });
  $('#dlT').addEventListener('click', function () { test(); });
  $('#dlK').addEventListener('click', function () { if (ui.busy) return; ui.cmp = !ui.cmp; req(); U.shot(shot(), 700); });

  // ---- 3D scene: the old slab bay is hidden; the beam sits on two brick piers in the same site
  var X0 = 3, Z0 = 2, YS = 2.6, ZC = Z0 - 1.5; // beam centre, soffit level, compare beam line
  U.G.children.slice().forEach(function (g) { g.visible = false; }); // every old slab bay group (parts, heat map, yard)
  U.unlabel(/./);
  U.drag(null);
  function grp() { var g = new R.Group(); U.G.add(g); return g; }
  var gB = grp(), gIn = grp(), gLd = grp(), gDg = grp(), gCue = grp(), gCr = grp(), gCmp = grp();
  // sag: every beam material bends with the same shape, w(x) = UDL elastic curve, peak uSag at mid-span
  function sagU() { return { uSag: { value: 0 }, uX0: { value: 0 }, uL: { value: 1 } }; }
  var SAG = sagU(), SAGC = sagU();
  function sagMat(m, u) {
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uSag = u.uSag; sh.uniforms.uX0 = u.uX0; sh.uniforms.uL = u.uL;
      sh.vertexShader = 'uniform float uSag;\nuniform float uX0;\nuniform float uL;\n' + sh.vertexShader.replace('mvPosition = modelViewMatrix * mvPosition;',
        'vec4 wq = modelMatrix * mvPosition; float sx = clamp((wq.x-uX0)/uL,0.0,1.0);\n' +
        'wq.y-=uSag*3.2*(sx-2.0*sx*sx*sx+sx*sx*sx*sx);\nmvPosition = viewMatrix * wq;');
    };
    m.customProgramCacheKey = function () { return u === SAG ? 'sagA' : 'sagC'; };
    return m;
  }
  var M_CON = sagMat(E.de(12896718), SAG), M_STL = sagMat(E.de(9391916, { metal: 0.3 }), SAG), M_LNK = sagMat(E.de(0x8a6e52, { metal: 0.3 }), SAG);
  var M_CRK = sagMat(new R.MeshBasicMaterial({ color: 0x1a1410 }), SAG);
  var M_CONC = sagMat(E.de(12896718), SAGC), M_CRKC = sagMat(new R.MeshBasicMaterial({ color: 0x1a1410 }), SAGC);
  var M_PIER = E.de(0xa4553a), M_PAD = E.de(0xb9bec4);
  [M_CON].forEach(function (m) { m.transparent = true; });
  function tip(o, t) { o.userData.tip = t; return o; }
  function box3(w, h, d, mat, x, y, z, g) { var m = new R.Mesh(new R.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.1)), 1, 1), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
  function rod(a, b, r, mat, g, seg) {
    var v = new R.Vector3().subVectors(b, a), L = v.length();
    var geo = new R.CylinderGeometry(r, r, L, seg || 8, Math.max(1, Math.round(L / 0.1)));
    var m = new R.Mesh(geo, mat); m.position.copy(a).addScaledVector(v, 0.5);
    m.quaternion.setFromUnitVectors(new R.Vector3(0, 1, 0), v.normalize()); g.add(m); return m;
  }
  function piers(g, L, b, z) {
    [-1, 1].forEach(function (sd) {
      var x = X0 + sd * L / 2, dz = Math.max(0.45, b / 1000 + 0.2);
      var pm = V2X.pierMat ? V2X.pierMat() : null; // v3: cast concrete piers from the realism library (v2look.js)
      tip(box3(pm ? 0.35 : 0.3, YS - 0.05, pm ? dz + 0.05 : dz, pm || M_PIER, x, (YS - 0.05) / 2, z, g), pm ? 'Concrete pier: simple support' : 'Brick pier: simple support');
      tip(box3(0.32, 0.05, dz + 0.02, M_PAD, x, YS - 0.025, z, g), 'Bearing');
    });
  }
  function linkGeo(bi, hi, r) {
    // closed link with two 135° hooks at the top corner, inner dims bi × hi (m), in the YZ plane, centred
    var p = [], cr = Math.max(2 * r, 0.012), y0 = -hi / 2, y1 = hi / 2, z0 = -bi / 2, z1 = bi / 2;
    var pts = [[z0, y1 - cr], [z0, y0 + cr], [z0 + cr, y0], [z1 - cr, y0], [z1, y0 + cr], [z1, y1 - cr], [z1 - cr, y1], [z0 + cr, y1], [z0, y1 - cr]];
    pts.forEach(function (q) { p.push(new R.Vector3(0, q[1], q[0])); });
    var hook = 6 * r * 2 + 0.03; // hook legs: drawn, not a calculation
    p.unshift(new R.Vector3(0, y1 - cr - hook * 0.7, z0 + hook * 0.7));
    p.push(new R.Vector3(0, y1 - cr - hook * 0.7, z0 + hook * 0.7 + 0.01));
    var curve = new R.CatmullRomCurve3(p, false, 'catmullrom', 0.05);
    return new R.TubeGeometry(curve, 64, r, 5, false);
  }

  // build the beam (concrete, piers, bars, links) for a design; g = group, z = beam line, mats per beam
  function buildBeam(g, gi, res, z, mc, ms, ml, eye) {
    var s = res.s, L = s.L, b = s.b / 1000, h = s.h / 1000, cv = s.cover / 1000, ld = s.ld / 1000, phi = s.dia / 1000;
    piers(g, L, s.b, z);
    var con = tip(box3(L + 0.3, h, b, mc, X0, YS + h / 2, z, g), 'Beam ' + s.b + ' × ' + s.h + ' mm');
    con.renderOrder = 2;
    if (!gi) return con;
    U.clear(gi);
    if (!eye) return con;
    var x0 = X0 - L / 2 - 0.15 + cv, x1 = X0 + L / 2 + 0.15 - cv;
    var yb = YS + cv + ld + phi / 2, yt = YS + h - cv - ld - HANGER / 2000;
    var zs = s.n > 1 ? (b - 2 * cv - 2 * ld - phi) / (s.n - 1) : 0;
    for (var i = 0; i < s.n; i++) {
      var zz = z - (b - 2 * cv - 2 * ld - phi) / 2 + i * zs;
      tip(rod(I(x0, yb, zz), I(x1, yb, zz), Math.max(0.006, phi / 2), ms, gi, 10), s.n + ' bottom bars Ø' + s.dia + ': tension steel');
    }
    [-1, 1].forEach(function (sd) {
      var zz = z + sd * (b / 2 - cv - ld - HANGER / 2000);
      tip(rod(I(x0, yt, zz), I(x1, yt, zz), HANGER / 2000, ms, gi, 8), '2 hanger bars Ø' + HANGER + ': hold the stirrups');
    });
    // links: instanced, at the trainee's spacing from the bearing faces
    var bi = b - 2 * cv - ld, hi = h - 2 * cv - ld, geo = linkGeo(bi, hi, Math.max(0.003, ld / 2));
    var xs = [], xa = X0 - L / 2 - 0.15 + 0.05, xb = X0 + L / 2 + 0.15 - 0.05, sv = s.sv / 1000;
    for (var x = xa; x <= xb + 1e-6; x += sv) xs.push(x);
    var im = new R.InstancedMesh(geo, ml, xs.length), mt = new R.Matrix4();
    xs.forEach(function (x, k) { mt.makeTranslation(x, YS + h / 2, z); im.setMatrixAt(k, mt); });
    im.instanceMatrix.needsUpdate = true; tip(im, 'Stirrups Ø' + s.ld + ' at ' + s.sv + ' mm: shear steel'); gi.add(im);
    return con;
  }

  // utilisation field on the beam's mid plane (See inside): bending in the tension and compression zones, shear
  // near the supports, from M(x) and V(x) of calc.simplySupportedDiagrams
  function colorU(u) {
    var c = new R.Color();
    if (u <= 0.7) c.setRGB(0.13 + 0.78 * (u / 0.7), 0.64 - 0.0 * u, 0.29 * (1 - u / 0.7));
    else c.setRGB(0.94, Math.max(0.15, 0.64 - 0.49 * Math.min(1, (u - 0.7) / 0.3)), 0.05);
    return c;
  }
  function field(res, gi, z) {
    var s = res.s, L = s.L, h = s.h / 1000, nx = 60, ny = 12;
    var g = new R.PlaneGeometry(L, h * 0.96, nx, ny), pos = g.attributes.position, cols = [];
    var uT = res.uT / 100, uC = res.uC / 100, uV = res.uV / 100;
    for (var j = 0; j < pos.count; j++) {
      var xi = (pos.getX(j) + L / 2) / L, yi = pos.getY(j) / (h * 0.48); // -1 bottom … 1 top
      var mr = 4 * xi * (1 - xi), vr = Math.abs(1 - 2 * xi);
      var bot = Math.max(0, -yi), top = Math.max(0, yi), mid = Math.max(0, 1 - yi * yi);
      var u = Math.max(uT * mr * (0.35 + 0.65 * bot), uC * mr * top * top, uV * vr * mid);
      var c = colorU(Math.min(1.2, u)); cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new R.Float32BufferAttribute(cols, 3));
    var mat = sagMat(new R.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: R.DoubleSide, toneMapped: false }), SAG);
    var pl = new R.Mesh(g, mat); pl.position.set(X0, YS + h / 2, z); pl.renderOrder = 6; gi.add(pl);
  }

  // ---- loads, reactions and diagrams (sizes ∝ kN)
  var KW = 0.012, KR = 0.003, KM = 0.0032, KV = 0.0032;
  function drawLoads(res, grow) {
    var s = res.s, L = s.L, h = s.h / 1000, top = YS + h, g = grow === undefined ? 1 : grow;
    U.clear(gLd); U.clear(gDg);
    var len = Math.max(0.18, Math.min(0.9, KW * res.w)) * g, n = Math.max(6, Math.round(L / 0.5));
    U.into(gLd, function () {
      // V2-03: a load is physical, thin dark grey arrows (red reads as failure)
      for (var i = 0; i <= n; i++) { var x = X0 - L / 2 + i * L / n; E.Ln(I(x, top + 0.04 + len, Z0), I(x, top + 0.04, Z0), 0x37414D, 0.013); }
      E.cn([I(X0 - L / 2, top + 0.04 + len, Z0), I(X0 + L / 2, top + 0.04 + len, Z0)], 0x37414D, 1);
      if (!ui.dg) return;
      var rl = Math.max(0.25, Math.min(1.0, KR * res.V)) * g, zf = Z0 + Math.max(0.3, s.b / 2000 + 0.18);
      [-1, 1].forEach(function (sd) { var x = X0 + sd * L / 2; E.Ln(I(x, YS - 0.06 - rl, zf), I(x, YS - 0.06, zf), 0x1E63B8, 0.022); });
    });
    // BMD below the soffit, SFD above the loads; both in the beam's plane. V2-03: Load step (ui.dg) and Test only
    ['w', 'ra', 'rb', 'mm', 'va', 'vb'].forEach(unlbl); // the values live in the panel's Load step lines
    if (!ui.dg) { unlbl('bmd'); unlbl('sfd'); return; }
    var xs = res.dg.x_m, Ms = res.dg.M_kNm, Vs = res.dg.V_kN;
    var by = YS - 0.08, sy = top + 0.04 + Math.max(0.18, Math.min(0.9, KW * res.w)) + 0.42;
    var kM = Math.min(KM, 1.25 / Math.max(1, res.M)) * g, kV = Math.min(KV, 0.6 / Math.max(1, res.V)) * g;
    function fill(pts, color, op) {
      var sh = new R.Shape(); sh.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(function (p) { sh.lineTo(p[0], p[1]); });
      var m = new R.Mesh(new R.ShapeGeometry(sh), new R.MeshBasicMaterial({ color: color, transparent: true, opacity: op, side: R.DoubleSide, depthWrite: false, toneMapped: false }));
      m.position.z = Z0; m.renderOrder = 4; gDg.add(m);
    }
    var pm = [[X0 - L / 2, by]], lm = [], pv = [[X0 - L / 2, sy]], lv = [];
    xs.forEach(function (x, i) { var X = X0 - L / 2 + x; pm.push([X, by - kM * Ms[i]]); lm.push(I(X, by - kM * Ms[i], Z0)); pv.push([X, sy + kV * Vs[i]]); lv.push(I(X, sy + kV * Vs[i], Z0)); });
    pm.push([X0 + L / 2, by]); pv.push([X0 + L / 2, sy]);
    fill(pm, 0x1E63B8, 0.28);
    // SFD: positive and negative parts as two shapes (one polygon would cross itself at V = 0)
    var pos = [[X0 - L / 2, sy]], neg = [];
    xs.forEach(function (x, i) { var X = X0 - L / 2 + x; if (Vs[i] >= 0) pos.push([X, sy + kV * Vs[i]]); else { if (!neg.length) neg.push([X, sy]); neg.push([X, sy + kV * Vs[i]]); } });
    pos.push([pos[pos.length - 1][0], sy]); neg.push([X0 + L / 2, sy]);
    fill(pos, 0x52606d, 0.3); if (neg.length > 2) fill(neg, 0x52606d, 0.3); // v3 palette: no amber (SPEC 2)
    U.into(gDg, function () {
      E.cn(lm, 0x0F2E5A, 1); E.cn(lv, 0x37414d, 1);
      E.cn([I(X0 - L / 2, by, Z0), I(X0 + L / 2, by, Z0)], 0x0F2E5A, 1, true);
      E.cn([I(X0 - L / 2, sy, Z0), I(X0 + L / 2, sy, Z0)], 0x37414d, 1, true);
    });
    lbl('bmd', [X0 - L / 2 - 0.45, by - 0.1, Z0], 'Bending moment', 'q');
    lbl('sfd', [X0 - L / 2 - 0.45, sy + 0.1, Z0], 'Shear force', 'q');
  }
  var LBL = {};
  function lbl(id, p, html, cls) { LBL[id] = 1; U.label('l3' + id, p, html, (cls || '') + ' keep', 3); }
  function unlbl(id) { if (LBL[id]) { U.unlabel('l3' + id); delete LBL[id]; } }

  // ---- teaching cues: tension lines, squeeze chevrons, shear marks, pulse at ≥ 90 % (exactly at the place)
  var cue = { on: false, t0: performance.now(), items: [] };
  function cueMat(c) { return new R.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }); }
  function drawCues(res) {
    U.clear(gCue); cue.items = [];
    var s = res.s, L = s.L, h = s.h / 1000, b = s.b / 1000, zf = Z0 + b / 2 + 0.03;
    var uT = res.uT / 100, uC = res.uC / 100, uV = res.uV / 100;
    if (uT >= 0.6 && res.ok.crush) {   // tension lines under the soffit at mid-span
      var mt = cueMat(colorU(Math.min(1.2, uT)));
      for (var i = -2; i <= 2; i++) {
        var m = new R.Mesh(new R.BoxGeometry(0.34 - Math.abs(i) * 0.05, 0.012, 0.012), mt);
        m.position.set(X0 + i * 0.42, YS - 0.03 - 0.035 * (2 - Math.abs(i)) * 0.4, zf); gCue.add(m);
        cue.items.push({ m: m, k: 'shake', a: 0.006 + 0.02 * Math.max(0, uT - 0.6), x: m.position.x, y: m.position.y });
      }
    }
    if (uC >= 0.6) {                    // squeeze chevrons at the top at mid-span
      var mc = cueMat(colorU(Math.min(1.2, uC)));
      [-1, 1].forEach(function (sd) {
        for (var j = 0; j < 3; j++) {
          var ch = new R.Group(), a = new R.Mesh(new R.BoxGeometry(0.16, 0.018, 0.012), mc), c2 = a.clone();
          a.position.set(0, 0.04, 0); a.rotation.z = sd * 0.6; c2.position.set(0, -0.04, 0); c2.rotation.z = -sd * 0.6;
          ch.add(a, c2); ch.position.set(X0 - sd * (0.35 + j * 0.22), YS + h + 0.13, zf); gCue.add(ch);
          cue.items.push({ m: ch, k: 'squeeze', sd: sd, a: 0.02 + 0.05 * Math.max(0, uC - 0.6), x: ch.position.x, y: ch.position.y });
        }
      });
    }
    if (uV >= 0.6) {                    // shear: opposing arrows across a diagonal near each support
      var mv = cueMat(colorU(Math.min(1.2, uV)));
      [-1, 1].forEach(function (sd) {
        var x = X0 + sd * (L / 2 - Math.min(L / 4, 0.25 + 1.2 * res.d / 1000));
        var p = new R.Mesh(new R.BoxGeometry(0.02, h * 0.75, 0.012), mv);
        p.position.set(x, YS + h / 2, zf); p.rotation.z = -sd * 0.785; gCue.add(p);
        cue.items.push({ m: p, k: 'shake', a: 0.004 + 0.015 * Math.max(0, uV - 0.6), x: x, y: p.position.y });
      });
    }
    var umax = Math.max(uT, uC, uV), at = null;
    if (umax >= 0.9) {                  // pulsing glow at the critical place
      at = uV >= Math.max(uT, uC) ? [X0 - (L / 2 - Math.min(L / 4, 0.25 + 1.2 * res.d / 1000)), YS + h / 2] : uC > uT ? [X0, YS + h - 0.03] : [X0, YS + 0.03];
      var gl = new R.Mesh(new R.SphereGeometry(0.16, 16, 12), new R.MeshBasicMaterial({ color: umax > 1 ? 0xDC2626 : 0xE08A00, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
      gl.position.set(at[0], at[1], zf - 0.02); gCue.add(gl); cue.items.push({ m: gl, k: 'pulse' });
    }
    var want = cue.items.length > 0;
    if (want && !cue.on) { cue.on = true; U.anims.add(cueTick); }
    cue.on = want;
  }
  // QA: the walker pauses the cue loop around screenshots (software GL renders slowly while it runs)
  window.__L3.cue = function (on) { if (!on) cue.on = false; else if (cue.items.length && !cue.on) { cue.on = true; U.anims.add(cueTick); } };
  function cueTick(now) {
    if (!cue.on) return false;
    var t = (now - cue.t0) / 1000;
    cue.items.forEach(function (c, i) {
      if (c.k === 'shake') { c.m.position.x = c.x + Math.sin(t * 38 + i * 1.7) * c.a; c.m.position.y = c.y + Math.cos(t * 31 + i) * c.a * 0.5; }
      else if (c.k === 'squeeze') { c.m.position.x = c.x + c.sd * Math.abs(Math.sin(t * 6 + i)) * c.a; }
      else if (c.k === 'pulse') { var p = 0.5 + 0.5 * Math.sin(t * 6); c.m.scale.setScalar(0.8 + 0.6 * p); c.m.material.opacity = 0.18 + 0.32 * p; }
    });
    return undefined;
  }

  // ---- cracks at the exact places: flexural (mid-span, tension face), diagonal shear (near supports), crushing (top)
  function crackPath(g, pts, r, mat, faces, z) {
    faces.forEach(function (zf) { for (var i = 0; i < pts.length - 1; i++) rod(I(pts[i][0], pts[i][1], zf), I(pts[i + 1][0], pts[i + 1][1], zf), r, mat, g, 4); });
  }
  function cracks(res, modes, t, g, mat, z) {
    U.clear(g);
    var s = res.s, L = s.L, h = s.h / 1000, b = s.b / 1000, faces = [z + b / 2 + 0.004, z - b / 2 - 0.004], d = res.d / 1000;
    var rnd = function (i) { var x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
    if (modes.indexOf('bend') >= 0 || modes.indexOf('defl') >= 0) {
      // flexural: vertical cracks from the soffit where M(x) is large; more and deeper for bending failure
      var nb = modes.indexOf('bend') >= 0 ? 9 : 5, hb = modes.indexOf('bend') >= 0 ? 0.72 : 0.4;
      for (var i = 0; i < nb; i++) {
        var xi = (i - (nb - 1) / 2) / ((nb - 1) / 2), x = X0 + xi * L * 0.3, mr = 1 - xi * xi * 0.7;
        var ht = h * hb * mr * Math.min(1, t * 1.3 - Math.abs(xi) * 0.3);
        if (ht <= 0.005) continue;
        var pts = [[x, YS + 0.002]], k = 4;
        for (var j = 1; j <= k; j++) pts.push([x + (rnd(i * 7 + j) - 0.5) * 0.04, YS + ht * j / k]);
        crackPath(g, pts, 0.006 + 0.004 * mr * t, mat, faces);
      }
    }
    if (modes.indexOf('shear') >= 0) {
      // diagonal shear cracks: about 45°, from the soffit near the support towards the load at the top
      [-1, 1].forEach(function (sd) {
        for (var i = 0; i < 3; i++) {
          var ext = Math.max(res.sh.crackFromSupport_m || 0, 2 * d);  // calc: where v > vc + link capacity (at least 2d)
        var xs = X0 + sd * (L / 2 - 0.15 - ext * (0.3 + 0.32 * i)), run = h * 0.9 * Math.min(1, t * 1.25 - i * 0.12);
          if (run <= 0.01) continue;
          var pts = [], k = 5;
          for (var j = 0; j <= k; j++) { var f = j / k; pts.push([xs - sd * run * f * 0.95 + (rnd(i * 11 + j + (sd > 0 ? 50 : 0)) - 0.5) * 0.03, YS + 0.03 + run * f]); }
          crackPath(g, pts, 0.008 + 0.004 * t * (i === 0 ? 1 : 0.6), mat, faces);
        }
      });
    }
    if (modes.indexOf('crush') >= 0) {
      // crushing: short horizontal and splitting cracks in the compression zone at the top, mid-span
      for (var c = 0; c < 8; c++) {
        var xc = X0 + (c - 3.5) * 0.12 * Math.min(1, t * 1.4), yc = YS + h - 0.02 - rnd(c) * 0.08;
        crackPath(g, [[xc - 0.06, yc], [xc, yc - 0.02 - 0.03 * rnd(c + 3)], [xc + 0.06, yc - 0.01]], 0.006, mat, faces);
      }
    }
  }
  var spall = new R.Group(); U.G.add(spall);
  function crushBits(res, t) {
    U.clear(spall);
    if (t <= 0) return;
    var s = res.s, h = s.h / 1000, b = s.b / 1000, m = E.de(0x9aa0a6);
    for (var i = 0; i < 16; i++) {
      var a = i * 2.39996, r = 0.05 + 0.2 * t * ((i % 5) / 5 + 0.3);
      var q = new R.Mesh(new R.BoxGeometry(0.03, 0.02, 0.03), m);
      q.position.set(X0 + Math.cos(a) * r, YS + h + 0.02 + Math.sin(a * 1.3) * 0.04 * t - 0.5 * t * t * ((i % 3) * 0.3), Z0 + b / 2 * Math.sin(a));
      spall.add(q);
    }
  }

  // ---- Formulas panel: calc steps and the BS steps above, in the manual's order (formative T L4967-L4976)
  function rowsOf(steps, ids, cls) {
    var list = ids ? ids.map(function (id) { return steps.filter(function (s) { return s.id === id; })[0]; }).filter(Boolean) : steps;
    return list.map(function (s) {
      return [s.formula, s.label + ' (' + s.ref + ')' + chip(s.chip || 'manual', s.note), fv(s), cls && cls[s.id] || ''];
    });
  }
  // R5: a pass or fail colour only after a Test of this very design, and only for the modes that Test covered
  function scopeNow() { var l = ui.last; return l && l.task === st.task && l.snap === JSON.stringify(st) ? l.scope || [] : []; }
  function okc(b, m) { return scopeNow().indexOf(m) < 0 ? '' : b ? 'ok' : 'bad'; }
  function upc(p, m) { return scopeNow().indexOf(m) < 0 ? undefined : p; }
  function sectionSvg(res) {
    var s = res.s, sc = Math.min(120 / s.h, 150 / s.b), w = s.b * sc, hh = s.h * sc, x0 = 70, y0 = 14;
    var cv = s.cover * sc, l = s.ld * sc, r = Math.max(2, s.dia * sc / 2), out = '';
    out += '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + hh + '" fill="#d5d9de" stroke="#14243a" stroke-width="1"/>';
    out += '<rect x="' + (x0 + cv + l / 2) + '" y="' + (y0 + cv + l / 2) + '" width="' + (w - 2 * cv - l) + '" height="' + (hh - 2 * cv - l) + '" rx="3" fill="none" stroke="#8a6e52" stroke-width="' + Math.max(1.2, l) + '"/>';
    var span = w - 2 * cv - 2 * l - 2 * r, gap = s.n > 1 ? span / (s.n - 1) : 0;
    for (var i = 0; i < s.n; i++) out += '<circle cx="' + (x0 + cv + l + r + i * gap) + '" cy="' + (y0 + hh - cv - l - r) + '" r="' + r + '" fill="' + (okc(res.ok.steel, 'bend') === 'bad' ? '#DC2626' : '#3b4a5c') + '"/>'; // review r2 H1 (R5): red only after a Test that covered bending
    [0, 1].forEach(function (k) { out += '<circle cx="' + (k ? x0 + w - cv - l - 3 : x0 + cv + l + 3) + '" cy="' + (y0 + cv + l + 3) + '" r="3" fill="#3b4a5c"/>'; });
    var yd = y0 + hh - cv - l - r;
    out += '<line x1="' + (x0 + w + 10) + '" y1="' + y0 + '" x2="' + (x0 + w + 10) + '" y2="' + yd + '" stroke="#0F2E5A"/><text x="' + (x0 + w + 14) + '" y="' + (y0 + (yd - y0) / 2 + 4) + '" font-size="11" fill="#0F2E5A">d ' + fm(res.d, 0) + '</text>';
    out += '<line x1="' + (x0 - 10) + '" y1="' + y0 + '" x2="' + (x0 - 10) + '" y2="' + (y0 + hh) + '" stroke="#5d6b7c"/><text x="' + (x0 - 14) + '" y="' + (y0 + hh / 2 + 4) + '" font-size="11" text-anchor="end" fill="#5d6b7c">h ' + s.h + '</text>';
    out += '<text x="' + (x0 + w / 2) + '" y="' + (y0 + hh + 14) + '" font-size="11" text-anchor="middle" fill="#5d6b7c">b ' + s.b + '</text>';
    out += '<text x="' + (x0 + w + 64) + '" y="' + (y0 + 26) + '" font-size="11" fill="#14243a">' + s.n + ' Ø' + s.dia + ' bottom</text>';
    out += '<text x="' + (x0 + w + 64) + '" y="' + (y0 + 42) + '" font-size="11" fill="#14243a">stirrups Ø' + s.ld + ' at ' + s.sv + '</text>';
    out += '<text x="' + (x0 + w + 64) + '" y="' + (y0 + 58) + '" font-size="11" fill="#14243a">cover ' + s.cover + ' mm</text>';
    out += '<text x="' + (x0 + w + 64) + '" y="' + (y0 + 74) + '" font-size="11" fill="#14243a">2 Ø' + HANGER + ' hangers (typical)</text>';
    return '<svg viewBox="0 0 300 156" width="300" height="156" role="img" aria-label="Beam cross section">' + out + '</svg>';
  }
  function formulas(res) {
    var s = res.s, t = task(), fl = res.fl, sh = res.sh, df = res.df, ok = res.ok;
    var rL = rowsOf(res.load.steps, null, { w: 'hl' });
    if (!s.sw) rL[0][1] = 'Self-weight not added: ' + (st.task === 0 ? 'Task 43 includes it in gₖ' : 'switched off') + chip('manual');
    var rM = rowsOf(res.rx.steps, ['Fy', 'RA', 'RB']);
    rM.push(['M = wL²/8', 'Maximum moment at mid-span' + chip('manual'), fm(res.M, 1) + ' kNm', 'hl']);
    rM.push(['V = wL/2', 'Maximum shear at the supports' + chip('manual'), fm(res.V, 1) + ' kN', '']);
    var rB = [['d = h − c − Ø<sub>stirrup</sub> − Ø/2', s.h + ' − ' + s.cover + ' − ' + s.ld + ' − ' + s.dia / 2 + '' + chip('manual'), fm(res.d, 0) + ' mm', 'hl']]
      .concat(rowsOf(fl.steps, ['K', 'z', 'zd', 'x', 'k', 'As'], { K: okc(ok.crush, 'crush'), As: 'hl' }));
    rB.splice(2, 0, ["K ≤ K' = 0.156", (scopeNow().indexOf('crush') < 0 ? 'the most K without compression steel' : ok.crush ? 'no compression steel needed' : 'too shallow: the top concrete crushes') + '' + chip('manual note', fl.checks[0].note), fm(fl.K, 3), okc(ok.crush, 'crush')]);
    rB.push(['A<sub>s,prov</sub> = ' + s.n + ' Ø' + s.dia, 'bars from the table, slightly more than A<sub>s</sub>' + chip('manual'), fm(res.AsProv, 0) + ' mm²', okc(ok.steel, 'bend')]);
    rB.push(["manual route: x = 0.87f<sub>y</sub>A<sub>s</sub>/(0.36f<sub>ck</sub>b), z = d(1 − 0.42k)", "the manual's printed steps give A<sub>s</sub> " + (res.man.As_req_mm2 ? fm(res.man.As_req_mm2, 0) + ' mm²' : '·') + ' (OQ-01)' + chip('manual note', 'Shown for comparison. The lab designs with the BS 8110 K route.'), res.man.k !== null && res.man.k !== undefined ? 'k ' + fm(res.man.k, 3) : '·', '']);
    var rV = rowsOf(sh.steps, ['v', 'vmax', 'vc', 'AsvSv', 'Asvprov', 'vcap', 'svmax', 'crack'], { v: 'hl', vmax: okc(ok.shearMax, 'shear'), Asvprov: okc(ok.links, 'shear'), vcap: okc(ok.links, 'shear'), svmax: okc(ok.sv, 'shear') });
    rV.push(['s<sub>v</sub> ≥ 80 mm', 'minimum stirrup spacing, f<sub>yv</sub> ' + s.fyv + ' N/mm²' + chip('typical value, to confirm', 'Task 43 gives no fyv. 250 N/mm² (mild steel stirrups) as in Task 52.'), s.sv + ' mm', okc(s.sv >= 80, 'shear')]);
    var rD = rowsOf(df.steps, ['Lbasic', 'fs', 'MF', 'Ld', 'Lallow'], { Ld: okc(ok.defl, 'defl'), Lallow: okc(ok.defl, 'defl') });
    rD.push(['δ = 5wL⁴/384EI', 'service load g\u2096 + q\u2096, gross section, E<sub>c</sub> = 20 + 0.2f<sub>cu</sub> = ' + fm(res.Ec / 1000, 0) + ' kN/mm² (OQ-17)' + chip('manual note', 'The manual prints 5WL⁴/384EI; with w per metre it is 5wL⁴/384EI. Ec from BS 8110-2. Information only: the design check is span/depth.'), fm(res.delta, 1) + ' mm', '']);
    var rS = [['clear gap ≥ max(Ø, h<sub>agg</sub> + 5)', 'bars in one layer, h<sub>agg</sub> ' + HAGG + ' mm' + chip('typical value, to confirm'), fm(res.clear, 0) + (okc(ok.fit, 'detail') === '' ? ' vs ' : ok.fit ? ' ≥ ' : ' < ') + fm(res.spc.beamMinClear_mm, 0) + ' mm', okc(ok.fit, 'detail')],
      ['A<sub>s,prov</sub> ≥ ' + (s.fy >= 400 ? '0.13' : '0.24') + ' % bh', 'minimum steel (OQ-12)' + chip('BS 8110, to confirm', 'The manual gives no minimum steel. BS 8110 Table 3.25 is used.'), fm(res.AsMin, 0) + ' mm²', okc(ok.asmin, 'detail')],
      ['A<sub>s,prov</sub> ≤ 4 % bh', 'maximum steel' + chip('manual'), fm(res.AsMax, 0) + ' mm²', okc(ok.asmax, 'detail')],
      ['cover', 'beam, internal 25 to 30, external 30 to 40 mm' + chip('manual'), s.cover + ' mm', ''],
      ['clear gap ≥ 75 mm', "the manual's beam table also prints 75 mm; not used here" + chip('typical value, to confirm', 'V10-9: expert question. With 75 mm only 2 Ø32 fit in one layer in Task 43.'), fm(res.clear, 0) + ' mm', '']];
    U.fx({ sub: t.name + ' · f<sub>cu</sub> ' + s.fcu + ', f<sub>y</sub> ' + s.fy + ' N/mm² · live values', dg: sectionSvg(res), groups: [
      { h: 'DESIGN LOAD', rows: rL },
      { h: 'REACTIONS, SHEAR AND MOMENT', rows: rM },
      { h: 'BENDING', p: upc(res.uB, 'bend'), rows: rB },
      { h: 'SHEAR AND STIRRUPS', p: upc(res.uV, 'shear'), rows: rV },
      { h: 'DEFLECTION · SPAN / DEPTH', p: upc(res.uD, 'defl'), rows: rD },
      { h: 'DETAILING', rows: rS }] });
  }

  // ---- draw (live, on every input)
  var shotBox = function () {
    var L = st.L, h = st.h / 1000, z0 = ui.cmp ? ZC - 0.4 : Z0 - 0.5;
    return { box: new R.Box3(I(X0 - L / 2 - 0.6, 1.0, z0), I(X0 + L / 2 + 0.6, YS + h + 1.7, Z0 + 0.6)), dir: [0.1, 0.18, 0.98], fov: 30, focus: [gB, gIn, gLd, gDg, gCue, gCr, gCmp] };
  };
  function shot() { return V2X.frame ? V2X.frame() : shotBox(); }
  function setSag(u, L, v) { u.uX0.value = X0 - L / 2; u.uL.value = L; u.uSag.value = v; }
  // Task 43 gives b 275 and d 450 (T L3906): the width is fixed and h follows d = h - cover - link - bar/2
  function lock43() {
    if (st.task !== 0) return;
    st.b = 275; st.h = 450 + st.cover + st.ld + st.dia / 2;
  }
  function applyLock() {
    box.querySelectorAll('button[data-k="b"]').forEach(function (x) { x.disabled = st.task === 0 || ui.busy; });
    $('#dl_h').disabled = st.task === 0 || ui.busy;
  }
  function req() { if (!ui.raf) ui.raf = requestAnimationFrame(draw); }
  function draw() {
    ui.raf = 0;
    lock43();
    var res = compute(); ui.res = res;
    U.clear(gB); U.clear(gCr); U.clear(spall); ui.tested = null;
    var eye = ui.eye;
    M_CON.opacity = eye ? 0.2 : 1; M_CON.depthWrite = !eye; M_CON.needsUpdate = true;
    buildBeam(gB, gIn, res, Z0, M_CON, M_STL, M_LNK, eye);
    v2('rebuild', res);
    legend.classList.remove('show'); // V2-01: no utilisation field or legend (field() stays for the record)
    setSag(SAG, st.L, 0); setSag(SAGC, st.L, 0);
    drawLoads(res, 1);
    U.clear(gCue); cue.items = []; cue.on = false; // V2-03: no cues at rest; v2fail.js highlights only what fails
    // compare: a correct design of the same task under the same load, behind the trainee's beam
    U.clear(gCmp); unlbl('c1'); unlbl('c2');
    if (ui.cmp) {
      var rs = Object.assign({}, st, TASKS[st.task].good, { L: st.L, gk: st.gk, qk: st.qk, sw: st.sw, fcu: st.fcu, fy: st.fy });
      var rr = compute(rs); ui.ref = rr;
      buildBeam(gCmp, null, rr, ZC, M_CONC, null, null, false);
      var yt = ui.last && ui.last.task === st.task && ui.last.snap === JSON.stringify(st), yp = yt && ui.last.pass; // E5 + R1: the last Test of this very design
      lbl('c1', [X0 - st.L / 4, YS + rs.h / 1000 + 0.12, ZC], 'Correct design ' + rs.b + ' × ' + rs.h + ', ' + rs.n + ' Ø' + rs.dia + ', Ø' + rs.ld + ' at ' + rs.sv, 'ok');
      lbl('c2', [X0 - st.L / 4, YS - 0.22, Z0 + st.b / 2000], 'Your design' + (!yt ? ', not tested' : yp ? ' ✓' : ' ✕'), !yt ? '' : yp ? 'ok' : 'bad');
    } else ui.ref = null;
    $('#dlK').classList.toggle('on', ui.cmp); $('#dlK').setAttribute('aria-pressed', String(ui.cmp));
    unlbl('cv'); // V2-03: the section inset shows cover and bars
    unlbl('call'); unlbl('dx');
    U.gauge(null); // R8: one result line in the panel, not three gauges
    formulas(res);
    // panel
    var t = task();
    $('#dlH').textContent = t.name + (st.task === 0 ? ': area of reinforcement' : ': preliminary beam design');
    $('#dlG').textContent = t.give + (t.mat === 'typical' ? '; fcu 30, fy 460 typical, to confirm' : '');
    $('#dlW').checked = st.sw; applyLock();
    $('#dlv_L').textContent = fm(st.L, 2) + ' m'; $('#dl_L').value = st.L;
    $('#dlv_h').textContent = st.h + ' mm · d ' + fm(res.d, 0) + ' mm'; $('#dl_h').value = st.h;
    $('#dlv_gk').textContent = fm(st.gk, 1) + ' kN/m'; $('#dlv_qk').textContent = fm(st.qk, 1) + ' kN/m';
    $('#dlv_b').textContent = st.b + ' mm'; $('#dlv_cover').textContent = st.cover + ' mm'; $('#dlv_fcu').textContent = st.fcu;
    $('#dlv_n').textContent = st.n; $('#dlv_dia').textContent = 'Ø' + st.dia; $('#dlv_fy').textContent = st.fy;
    $('#dlv_ld').textContent = 'Ø' + st.ld; $('#dlv_sv').textContent = st.sv + ' mm'; $('#dlv_fyv').textContent = st.fyv;
    $('#dlN').innerHTML = 'w = 1.4G<sub>k</sub> + 1.6Q<sub>k</sub> = ' + fm(res.w, 2) + ' kN/m · M = ' + fm(res.M, 1) + ' kNm · V = ' + fm(res.V, 1) + ' kN<br>A<sub>s</sub> required ' + fm(res.fl.As_req_mm2, 0) + ' mm², provided ' + fm(res.AsProv, 0) + ' mm²';
    var o = res.ok;
    $('#dlC').innerHTML = [['Bending steel', o.steel], ['K ≤ 0.156', o.crush], ['Shear v ≤ max', o.shearMax], ['Stirrups', o.links && o.sv], ['Span/depth', o.defl], ['Bars fit', o.fit], ['Min and max steel', o.asmin && o.asmax]]
      .map(function (c) { return '<span class="' + (c[1] ? 'ok' : '') + '">' + (c[1] ? '✓ ' : '✕ ') + c[0] + '</span>'; }).join('');
    U.banner(null); U.why && U.why(null);
    U.dirty = true;
    v2('draw', res);
    U.emit('design', { pass: res.pass, task: st.task });
  }

  // ---- Test: 2 to 4 s of loading and the consequence at the exact places
  function setBusy(b) { ui.busy = b; U.locked = b; box.querySelectorAll('button,input').forEach(function (x) { x.disabled = b; }); applyLock(); }
  function taskLoads() { var t = task(); if (st.task === 0 && (st.b !== 275 || Math.abs(ui.res.d - 450) > 0.5)) return false; return st.L === t.L && st.gk === t.gk && st.qk === t.qk && st.sw === t.sw && st.fcu === t.fcu && st.fy === t.fy; }
  var CAUSE = {
    crush: ['Crushing at the top', 'K {K} is more than 0.156: the concrete at the top crushes at mid span, because the section is too shallow.', 's3d07'],
    bend: ['Flexural cracks at mid span', 'A<sub>s,prov</sub> {AP} mm² is less than A<sub>s</sub> {AR} mm²: the bottom bars yield at mid span, where the bending is largest.', 's3d05'],
    // V10-13: three link failures, three causes (calc.beamShearDesign checks vcap, sv, links)
    shearW: ['Diagonal shear cracks', 'v {v} N/mm² is more than v<sub>cap</sub> {vcap} N/mm²: the stirrups cannot carry the shear near the supports.', 's3v05'],
    shearS: ['Stirrups too far apart', 's<sub>v</sub> {sv} mm is more than 0.75d, {svmax} mm: a diagonal crack can pass between two stirrups.', 's3v06'],
    shearM: ['Too few stirrups', 'A<sub>sv</sub>/s<sub>v</sub> {P} mm²/mm is less than {Q} needed: below the minimum stirrups, a diagonal crack near a support has nothing to hold it.', 's3v04'],
    defl: ['Too much deflection', 'L/d {Ld} is more than the {Lda} allowed: the beam is too slender for its span.', 's3d08'],
    detail: ['Detailing rule broken', 'bars out of the rules: the bottom bars do not fit in one layer, or the steel is below the minimum or above 4 %.', 's3d10']
  };
  // the cause key of a failing mode: shear splits by the first failing link check, in the order vcap, sv, links
  function causeOf(m, res) {
    if (m !== 'shear') return m;
    var ck = res.ck || {};
    return ck.vcap === false || ck.vmax === false ? 'shearW' : ck.sv === false || !res.ok.sv ? 'shearS' : 'shearM';
  }
  // R2: the why card holds the cause chain step by step and the rule; it repeats no narration sentence (the caption is
  // the spoken line). Step 3 is v2fail's one sentence (last().sentence) when v2fail.js is loaded.
  function chainOf(ck, res, line) {
    var s = res.s, sh = res.sh, lk = sh.links || {}, g = function (v, dp) { return fm(v, dp || 0).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); };
    var mV = 'The shear is largest at the supports: V = wL/2 = ' + fm(res.V, 1) + ' kN.';
    var C3 = {
      crush: ['The moment at mid span is M = wL²/8 = ' + fm(res.M, 1) + ' kNm, and it squeezes the concrete at the top of the beam.',
        'For b ' + s.b + ' mm and d ' + fm(res.d, 0) + ' mm, K = M/(bd²f<sub>cu</sub>) = ' + fm(res.fl.K, 3) + ', more than 0.156.',
        "K ≤ K' = 0.156, K = M / (b d² f<sub>cu</sub>)"],
      bend: ['The moment at mid span is M = wL²/8 = ' + fm(res.M, 1) + ' kNm.',
        'This moment needs A<sub>s</sub> ' + g(res.fl.As_req_mm2) + ' mm² of bottom steel, and ' + s.n + ' Ø' + s.dia + ' give only ' + g(res.AsProv) + ' mm².',
        'A<sub>s,prov</sub> ≥ A<sub>s</sub> = M / (0.87 f<sub>y</sub> z)'],
      shearW: [mV, sh.v_MPa > sh.vmax_MPa ? 'Its stress v = V/(bd) = ' + fm(sh.v_MPa, 2) + ' N/mm² is more than v<sub>max</sub> ' + fm(sh.vmax_MPa, 2) + ' N/mm² for this section.'
        : 'Its stress v = V/(bd) = ' + fm(sh.v_MPa, 2) + ' N/mm², and the concrete with Ø' + s.ld + ' stirrups at ' + s.sv + ' mm carries only ' + fm(sh.vCap_MPa, 2) + ' N/mm².',
        sh.v_MPa > sh.vmax_MPa ? 'v ≤ v<sub>max</sub> = min(0.8√f<sub>cu</sub>, 5) N/mm²' : 'v ≤ v<sub>c</sub> + 0.87 f<sub>yv</sub> A<sub>sv</sub> / (b s<sub>v</sub>)'],
      shearS: [mV, 'The stirrups are ' + s.sv + ' mm apart, and the most allowed is 0.75d = ' + fm(sh.svMax_mm, 0) + ' mm.', 's<sub>v</sub> ≤ 0.75d'],
      shearM: ['Each stirrup crossing a diagonal crack holds it together, so every beam needs a least amount of stirrups.',
        'Ø' + s.ld + ' stirrups at ' + s.sv + ' mm give A<sub>sv</sub>/s<sub>v</sub> ' + fm(lk.AsvSv_prov, 3) + ' mm² per mm, and ' + fm(sh.AsvSv_req, 3) + ' is needed.',
        sh.zone === 'design' ? 'A<sub>sv</sub>/s<sub>v</sub> ≥ b(v − v<sub>c</sub>) / (0.87 f<sub>yv</sub>)' : 'A<sub>sv</sub>/s<sub>v</sub> ≥ 0.4b / (0.87 f<sub>yv</sub>)'],
      defl: ['The span is ' + fm(s.L, 2) + ' m and d is ' + fm(res.d, 0) + ' mm, so L/d = ' + fm(res.df.actual, 1) + '.',
        'A simply supported beam with this steel may have L/d up to ' + fm(res.df.allowable, 1) + '.',
        'L/d ≤ 20 × modification factor for the tension steel'],
      detail: !res.ok.fit ? [s.n + ' Ø' + s.dia + ' bars sit in one layer across b ' + s.b + ' mm, inside the cover ' + s.cover + ' mm and Ø' + s.ld + ' stirrups.',
        'The concrete and its stones must flow between the bars to grip them, so the clear gap must be at least the bar size or the stone size plus 5 mm.',
        'gap = (b − 2c − 2Ø<sub>stirrup</sub> − nØ) / (n − 1) ≥ max(Ø, h<sub>agg</sub> + 5)']
        : !res.ok.asmin ? [s.n + ' Ø' + s.dia + ' give ' + g(res.AsProv) + ' mm² of bottom steel.', 'The least for b ' + s.b + ' and h ' + s.h + ' mm is ' + g(res.AsMin) + ' mm².',
          'A<sub>s,prov</sub> ≥ ' + (s.fy >= 400 ? '0.13' : '0.24') + ' % bh']
          : [s.n + ' Ø' + s.dia + ' give ' + g(res.AsProv) + ' mm² of bottom steel.', 'The most for b ' + s.b + ' and h ' + s.h + ' mm is ' + g(res.AsMax) + ' mm², 4 % of the section.',
            'A<sub>s,prov</sub> ≤ 4 % bh']
    };
    var c = C3[ck] || ['', '', ''];
    return { steps: [c[0], c[1], line].filter(Boolean), rule: 'Rule: ' + c[2] };
  }
  function whySteps(steps) { // the numbered chain, after the rule line of the why card
    var w = document.getElementById('why'); if (!w || !steps.length) return;
    var ol = document.createElement('ol'); ol.className = 'chain';
    steps.forEach(function (t) { var li = document.createElement('li'); li.innerHTML = t; ol.appendChild(li); });
    var at = w.querySelector('.eq'); if (at && at.nextSibling) w.insertBefore(ol, at.nextSibling); else w.appendChild(ol);
  }
  function cap1(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function fillT(s, res) {
    var sh = res.sh, lk = sh.links || {};
    return s.replace('{K}', fm(res.fl.K, 3)).replace('{AP}', fm(res.AsProv, 0)).replace('{AR}', fm(res.fl.As_req_mm2, 0)).replace('{v}', fm(sh.v_MPa, 2))
      .replace('{vcap}', fm(sh.vCap_MPa, 2)).replace('{sv}', res.s.sv).replace('{svmax}', fm(sh.svMax_mm, 0))
      .replace('{P}', fm(lk.AsvSv_prov, 3)).replace('{Q}', fm(sh.AsvSv_req, 3))
      .replace('{Ld}', fm(res.df.actual, 1)).replace('{Lda}', fm(res.df.allowable, 1));
  }
  // kit step filter (E5): ui.kstep is the kit step index set by v2ui.js; null (no v2ui) = the last step
  function isLast() { return ui.kstep === null || ui.kstep === undefined || ui.kstep >= KSTEPS[st.task].length - 1; }
  function allowed() { var a = [], ks = KSTEPS[st.task]; for (var i = 0; i <= Math.min(ui.kstep, ks.length - 1); i++) a = a.concat(ks[i].modes); return a; }
  function stepModes(res) { if (isLast()) return res.modes.slice(); var a = allowed(); return res.modes.filter(function (m) { return a.indexOf(m) >= 0; }); }
  function callAt(m0, res, sagEnd) {
    var s = res.s, L = s.L, h = s.h / 1000;
    return m0 === 'shear' ? [X0 - L / 2 + 0.6 + 1.3 * res.d / 1000, YS - 0.3, Z0 + s.b / 2000 + 0.1] : m0 === 'crush' ? [X0 + L * 0.2, YS + h + 0.12, Z0 + s.b / 2000] : m0 === 'detail' ? [X0 + L / 2 - 0.8, YS + h + 0.3, Z0] : [X0, YS - sagEnd * 0.8 - 0.12, Z0 + s.b / 2000 + 0.2];
  }
  function toEye() { if (!ui.eye) { ui.eye = true; draw(); U.toolOn('eye', true); } return ui.res; }
  async function test() {
    if (ui.busy) return;
    if (ui.raf) { cancelAnimationFrame(ui.raf); ui.raf = 0; draw(); }
    var res = ui.res, s = res.s, L = s.L, h = s.h / 1000, snap0 = JSON.stringify(st);
    var last = isLast(), modes = stepModes(res), pass = modes.length === 0, failed = !pass;
    setBusy(true);
    v2('testStart', res, modes);
    try {
      U.banner(null); unlbl('call');
      await U.wait(150); // keep the trainee's camera (a reframe here hid the right support)
      U.sfx('thud', 0.5);
      // 1. the load comes on: arrows, reactions, BMD and SFD grow
      var dg0 = ui.dg; ui.dg = true;
      await U.anim(900, function (t) { drawLoads(res, 0.05 + 0.95 * t); });
      ui.dg = dg0; drawLoads(res, 1);
      // 2. the consequence, at the place where it happens
      var SAGVIS = 0.04, ex = Math.round(SAGVIS * 1000 / Math.max(0.1, res.delta));  // stated exaggeration
      var sagEnd = modes.indexOf('defl') >= 0 || modes.indexOf('bend') >= 0 || modes.indexOf('crush') >= 0 ? 0.16 + 0.06 * Math.min(2, res.uD / 100) : SAGVIS;
      var m0 = modes[0], ck0 = failed ? causeOf(m0, res) : null, c = failed ? CAUSE[ck0] : null;
      var ctx = { cause: ck0, mode: m0, title: c && c[0], eq: c && fillT(c[1], res).split(':')[0], line: c && cap1(fillT(c[1], res).split(':').slice(1).join(':').trim()),
        clip: c && c[2], say: say, toEye: toEye, sagEnd: sagEnd, at: failed ? callAt(m0, res, sagEnd) : null,
        callout: function (at, text) { lbl('call', at || callAt(m0, res, sagEnd), text || c[0], 'bad'); } };
      if (failed && V2X.fail) {
        ctx.v2 = await V2X.fail(res, modes, ctx) || {}; // v2fail.js draws the failure event (V2-02)
      } else {
        var show = [m0].filter(function (m) { return m && m !== 'detail'; }); // R8: the first cause only
        if (show.length && (show[0] === 'shear' || show[0] === 'bend')) { toEye(); res = ui.res; }
        if (show.length) U.sfx('creak');
        await U.anim(1400, function (t) {
          var e = t * t * (3 - 2 * t);
          setSag(SAG, L, sagEnd * e); if (ui.cmp) setSag(SAGC, L, SAGVIS * e);
          if (show.length) { cracks(res, show, e, gCr, M_CRK, Z0); if (show[0] === 'crush') crushBits(res, e); }
          if (t > 0.45 && !ui._cr && show.length) { ui._cr = 1; U.sfx('crack'); }
        });
        ui._cr = 0;
      }
      ui.tested = res;
      if (!(ctx.v2 && ctx.v2.dx)) {
        var exTxt = sagEnd === SAGVIS ? 'drawn exaggerated ×' + ex + ', δ ' + fm(res.delta, 1) + ' mm' : 'drawn exaggerated, not to scale';
        lbl('dx', [X0 + L * 0.27, YS - 0.1 - sagEnd * 0.75, Z0 + s.b / 2000 + 0.25], exTxt, 'sm');
      }
      var cur = compute(); // nothing may have changed during the animation: count only a design that still passes the givens
      var same = cur.pass === res.pass && JSON.stringify(st) === snap0;
      ui.last = { pass: pass, modes: modes, cause: ck0, last: last, task: st.task, kstep: ui.kstep, snap: snap0,
        scope: last ? ['crush', 'bend', 'defl', 'detail', 'shear'] : allowed() }; // R1, R5: what this Test covered
      formulas(res); // the formulas card shows pass and fail only now, for this design and these modes
      if (failed) {
        if (!(ctx.v2 && ctx.v2.callout)) {
          if (m0 !== 'detail') U.impact([ctx.at[0], m0 === 'crush' ? YS + h : YS + 0.05, Z0 + s.b / 2000], { sfx: 'fail', size: 0.6 });
          lbl('call', ctx.at, c[0], 'bad');
        }
        U.banner({ t: c[0].toUpperCase() }); // R2: the banner names the failure only; the numbers are in the why card
        var ch = chainOf(ck0, res, ctx.line);
        U.why && U.why({ k: 'WHY IT HAPPENED', t: c[0], eq: ch.rule, tag: m0 === 'defl' || m0 === 'shear' ? 'BS 8110, to confirm' : m0 === 'detail' ? 'manual and BS 8110, to confirm' : 'manual' });
        whySteps(ch.steps);
        if (!(ctx.v2 && ctx.v2.said)) say(c[2]);
      } else if (!last) {
        U.sfx('ok');
        var nx = KSTEPS[st.task][ui.kstep + 1];
        U.banner({ ok: true, hold: true, t: 'STEP PASSES', b: 'This step passes. Next: ' + (nx && nx.id === 'bend' ? 'the bottom bars.' : 'the stirrups.') });
      } else {
        U.sfx('ok');
        var tk = task();
        if (taskLoads()) U.banner({ ok: true, hold: true, t: 'HOLDS', b: 'Every check passes.' });
        else U.banner({ hold: true, t: 'HOLDS, NOT FOR THIS TASK', b: tk.name + ': ' + tk.L + ' m, gₖ ' + tk.gk + ', qₖ ' + tk.qk + ' kN/m' + (tk.sw ? ' + self-weight' : '') + ', f<sub>cu</sub> ' + tk.fcu + ', f<sub>y</sub> ' + tk.fy });
        U.emit('test', { stood: true, task: st.task, loads: same && cur.pass && res.pass && taskLoads() });
      }
      v2('testEnd', res, failed, modes);
      await U.wait(500);
    } finally { setBusy(false); }
  }

  // ---- undo/redo/reset/See inside on the design variables only
  U.history({ get: function () { return JSON.parse(JSON.stringify(st)); }, set: function (v) { if (ui.busy) return; Object.assign(st, v); req(); } });
  U.tool('reset', function () { if (ui.busy) return; U.mark(); preset(st.task); req(); U.shot(shot(), 900); });
  U.tool('eye', function () { ui.eye = !ui.eye; U.toolOn('eye', ui.eye); req(); U.emit('eye'); });
  U.hoverable = function () { return [gB, gIn, gCmp]; };
  U.cfg.praise = LINES.s3d09;
  try { window.__eng.sim.narr.S3_DONE = LINES.s3d09; } catch (e) {}
  var tt = $('#ttlT'); if (tt) tt.textContent = 'Beam design';

  /* ---- window.__S3: the v2 export (seam contract, scratchpad SHARED-V2-S3.md; S4 pattern window.__S4). Every v2 file
     (v2look.js B, v2fail.js C, v2ui.js and v2qa.js A) uses only window.__S3 and window.__eng.
     Engine and data: E (= __eng), U (= E.lab), R (three.js), I (vector), C (RCcalc), st (design state), ui (lab ui
       state: busy, res, eye, cmp, dg = Load step diagrams on, kstep = kit step index set by v2ui.js, null = last step,
       last = {pass, modes, cause, last, task, kstep} of the last Test), tasks, LIM, DIAS, LDIAS, KSTEPS (kit steps and
       the modes each adds), CAUSE (title, eq:line, clip per cause key), causeOf(mode, res) -> crush|bend|shearW|
       shearS|shearM|defl|detail, fillT(text, res), lines (LINES).
     Events, on(ev, f): 'rebuild' (res) after the beam is built in draw(); 'draw' (res) end of draw(); 'change' (key,
       value) in every input handler; 'enter' (taskIndex) at each engine step enter; 'testStart' (res, modes) and
       'testEnd' (res, failed, modes) in test(), modes = the step filtered list (modes[0] is the shown cause).
     Overrides on X (= V2X):
       X.fail(res, modes, ctx) async, awaited: replaces the old sag and crack animation when the step filtered Test
         fails. ctx = {cause, mode, title, eq, line, clip, say, toEye, sagEnd, at, callout(at?, text?)}. It may return
         {callout: true} (it placed the callout and impact itself), {said: true} (it spoke the clip), {dx: true} (it
         placed the exaggeration note). After it design.js shows the banner and the why card.
       X.frame() -> shot box {box, dir, fov, focus} for the camera (default shotBox()).
       X.intro truthy: v2ui.js shows the intro card, so design.js does not speak s3d01 or s3d03 at step enter.
     Scene: groups {gB beam, gIn bars and links (See inside), gLd loads, gDg BMD and SFD, gCue cues, gCr cracks, gCmp
       compare beam, spall}, mats {M_CON, M_STL, M_LNK, M_CRK, M_CONC, M_CRKC, M_PIER, M_PAD} (every beam material has
       the sag shader: chain onBeforeCompile, never replace it), sagMat(m, u), SAG, SAGC, setSag(u, L, v), cracks(res,
       modes, t, g, mat, z), crushBits(res, t), drawLoads(res, grow), rod(a, b, r, mat, g, seg), lbl(id, p, html, cls),
       unlbl(id), sectionSvg(res), X0, Z0, ZC, YS (soffit level, m), HANGER, beam() -> {L, b, h, d, x0, x1, y0, y1, z}
       in metres, barPos(s) -> z of each bottom bar (m, beam frame) and y of the bar centre, eye(on) toggles See inside.
     Actions: compute(s), preset(i, 'start'|'good'), draw(), req(), test(), say(key), bump(key, dir), shot(),
       setv(key, value) (undo mark, lock43, redraw, 'change' event: the v2 panel's input path), fire(ev, ...) emits a v2 event.
     v2 files add their own API on __S3: S3.v2ui (v2ui.js), S3.v2look / S3.v2fail (B, C: suggested names). */
  function beam() { var L = st.L, h = st.h / 1000, b = st.b / 1000; return { L: L, b: b, h: h, d: (ui.res ? ui.res.d : st.h - st.cover - st.ld - st.dia / 2) / 1000, x0: X0 - L / 2, x1: X0 + L / 2, y0: YS, y1: YS + h, z: Z0 }; }
  function barPos(s) {
    s = s || st; var b = s.b / 1000, cv = s.cover / 1000, ld = s.ld / 1000, phi = s.dia / 1000, out = [];
    var zs = s.n > 1 ? (b - 2 * cv - 2 * ld - phi) / (s.n - 1) : 0;
    for (var i = 0; i < s.n; i++) out.push({ z: Z0 - (b - 2 * cv - 2 * ld - phi) / 2 + i * zs, y: YS + cv + ld + phi / 2, r: phi / 2 });
    return out;
  }
  window.__S3 = { E: E, U: U, R: R, I: I, C: C, st: st, ui: ui, tasks: TASKS, LIM: LIM, DIAS: DIAS, LDIAS: LDIAS, KSTEPS: KSTEPS,
    CAUSE: CAUSE, causeOf: causeOf, fillT: fillT, X: V2X, on: function (ev, f) { (V2ON[ev] = V2ON[ev] || []).push(f); },
    compute: compute, preset: preset, draw: function () { draw(); }, req: function () { req(); }, test: function () { return test(); },
    say: say, lines: LINES, bump: bump, shot: shot, fire: function (ev, a, b, c) { v2(ev, a, b, c); },
    setv: function (key, v) { if (ui.busy || st[key] === v) return false; U.mark(); st[key] = v; lock43(); req(); v2('change', key, v); return true; },
    groups: { gB: gB, gIn: gIn, gLd: gLd, gDg: gDg, gCue: gCue, gCr: gCr, gCmp: gCmp, spall: spall },
    mats: { M_CON: M_CON, M_STL: M_STL, M_LNK: M_LNK, M_CRK: M_CRK, M_CONC: M_CONC, M_CRKC: M_CRKC, M_PIER: M_PIER, M_PAD: M_PAD },
    sagMat: sagMat, SAG: SAG, SAGC: SAGC, setSag: setSag, cracks: cracks, crushBits: crushBits, drawLoads: drawLoads, rod: rod,
    lbl: lbl, unlbl: unlbl, sectionSvg: sectionSvg, X0: X0, Z0: Z0, ZC: ZC, YS: YS, HANGER: HANGER, beam: beam, barPos: barPos,
    eye: function (on) { if (on === undefined || !!on !== ui.eye) { ui.eye = !ui.eye; U.toolOn('eye', ui.eye); req(); U.emit('eye'); } },
    // pattern section 2 names (S4 __S4): M and MAT = the materials, member() = col() = the beam box, cmp() = Compare on,
    // frame(ms) = the lab's camera move, task() = the task data, givenOk() = the design keeps the task's givens,
    // tested() = the last Test is of this very design (R1, R5)
    M: null, MAT: null, member: beam, col: beam, cmp: function () { return ui.cmp; }, frame: function (ms) { U.shot(shot(), ms || 700); },
    task: task, givenOk: taskLoads, tested: function () { return scopeNow().length > 0 || !!(ui.last && ui.last.task === st.task && ui.last.snap === JSON.stringify(st)); } };
  window.__S3.M = window.__S3.MAT = window.__S3.mats;
  U.cfg.labelMax = 8;

  var steps = [
    { t: 'Task 43', prompt: 'Choose bars and stirrups, then press Test', shot: shot,
      enter: function () { preset(0); ui.kstep = null; ui.dg = true; ui.cmp = false; req(); v2('enter', 0); if (!V2X.intro) say('s3d01'); },
      test: function (ev, d) { return ev === 'test' && d && d.stood && d.task === 0 && d.loads; },
      after: function () { ui.done[0] = true; say('s3d02'); } },
    { t: 'Task 42', prompt: 'Size the beam, then press Test', shot: shot,
      enter: function () { preset(1); ui.kstep = null; ui.dg = true; ui.cmp = false; req(); v2('enter', 1); if (!V2X.intro) say('s3d03'); },
      test: function (ev, d) { return ev === 'test' && d && d.stood && d.task === 1 && d.loads; },
      after: function () { ui.done[1] = true; say('s3d04'); } }
  ];
  preset(0); draw();
  (async function () {
    await U.start();
    // the v2 files load after this one: run the steps only when every script has run (their 'enter' handlers)
    if (document.readyState === 'loading') await new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); });
    E.bridge.set('RC_S3_Explored', true);
    window.__live = true;
    var run = U.runSteps(steps);
    var fin = $('#bNext').onclick;
    $('#bNext').onclick = function () {
      var last = U.idx >= steps.length - 1;
      if (!last) { fin(); return; }
      if (!ui.done.every(Boolean)) { U.toast('First pass every design task: design it, then press Test'); return; }
      fin(); // the engine plays S3_DONE: its clip and caption are replaced by s3d09 (narr/S3_DONE.*, below)
    };
    await run;
  })();
})();

/* Orchestrator walk 03:15Z: no manual line references (T L1234 ...) in anything the trainee sees. The calc steps carry
   them as .ref for the record; this strips them from every text the page shows (panel, labels, callouts, banners). */
(function () {
  var REF = /(?:,\s*|;\s*)?\bT L\d+(?:\s*(?:-|–|to|,)\s*L?\d+)*/g;
  function clean(t) {
    if (t.indexOf('T L') < 0 && t.indexOf('()') < 0 && t.indexOf('( )') < 0) return t;
    return t.replace(REF, '').replace(/\(\s*[,;]\s*/g, '(').replace(/\s*[,;]\s*\)/g, ')').replace(/\s*\(\s*\)/g, '').replace(/^\s*[,;]\s+/, '');
  }
  function walk(n) {
    if (n.nodeType === 3) { var v = n.nodeValue, c = clean(v); if (c !== v) n.nodeValue = c; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    for (var k = n.firstChild; k; k = k.nextSibling) walk(k);
  }
  function go() { walk(document.body); new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') walk(m.target); else m.addedNodes.forEach(walk); }); })
    .observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();

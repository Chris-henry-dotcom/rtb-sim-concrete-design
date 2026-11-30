/* Isolated footing (manual Topic 4.8, T L4693-L4927; task T L4951-L4955): the scene's numbers, from the course calculator
   (calc.js = fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/footing.test.mjs. Units: m, mm, kN, kN/m2.
   Column 400 square, Gk 1000, Qk 350 (service N = 1350, Pu = 1960), soil 200 kN/m2, fcu 35, fy 460, cover 50, blinding 75. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var F = { Gk: 1000, Qk: 350, qa: 200, col: 400, fcu: 35, fy: 460, cover: 50, B: 2.8, h: 600, bar: 16 };
  F.N = F.Gk + F.Qk;
  /* step 2: width; pressure = N / B2 (T L4854) */
  F.widthCheck = function (B) { var r = RC().footingSize({ P_kN: F.N, qa_kPa: F.qa, B_m: B }); return { B: B, q: r.qreal_kPa, ok: r.checks[0].ok, ratio: r.qreal_kPa / F.qa }; };
  F.design = function (h, bar, B) { return RC().padFootingDesign({ Gk_kN: F.Gk, Qk_kN: F.Qk, qa_kPa: F.qa, colB_mm: F.col, colC_mm: F.col, h_mm: h, cover_mm: F.cover, barDia_mm: bar || F.bar, fcu_MPa: F.fcu, fy_MPa: F.fy, B_m: B || F.B }); };
  /* step 3: thickness; v0 (stress at the column face), punch (ring at 1.5 d) and shear1 must all hold */
  F.thickCheck = function (h) {
    var r = F.design(h), c = {}; r.checks.forEach(function (k) { c[k.id] = k.ok; });
    var ok = c.v0 === true && c.punch === true && c.shear1 === true, why = c.v0 === false ? 'face' : c.punch === false ? 'punch' : c.shear1 === false ? 'shear' : null;
    var st = {}; r.steps.forEach(function (s) { st[s.id] = s.value; });
    return { h: h, ok: ok, why: why, d: st.d, v0: st.v0, v0max: st.v0max, v1: st.v1, checks: c };
  };
  /* step 4: bottom bars; steel per metre at least what the moment at the column face needs at 600 thick (900 mm2/m) */
  F.needAs = function () { var r = F.design(F.h); var a = 0; r.steps.forEach(function (s) { if (s.id === 'AsM') a = s.value; }); return a; };
  F.barsCheck = function (dia, s) { var as = RC().barsAreaPerM_mm2(dia, s), need = F.needAs(); return { dia: dia, s: s, as: as, need: need, ok: as >= need - 1e-6 }; };
  if (typeof module !== 'undefined' && module.exports) module.exports = F; else root.V4Footing = F;
})(typeof window !== 'undefined' ? window : globalThis);

/* Beam (manual Topic 4.4, T L3640-L3764; task T L3906-L3907, image110): the scene's numbers from the course calculator
   (calc.js = fix/designlab/calc.mjs: beamDesign, beamShearDesign, barsArea_mm2, spacingRules). Tested by fix/v4/beam.test.mjs.
   7 m span, b 275, h 500, d 450, gk 12, qk 8 kN/m, fcu 30, fy 500: w 29.6, M 181.3, V 103.6, As needed 1077 mm2 (T L3764).
   Bars must fit inside the stirrups: 275 - 2 x 25 - 2 x 8 = 209 mm, clear gap max(bar, 20 + 5) (Member sections rule,
   errata S-02). Stirrups: beamShearDesign with V 103.6, As 1257 (4 T20), fyv 250. SUPPLEMENT: the manual has no stirrup
   design for beams (only where shear cracks form, T L3503, L3658); expert question 7. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var B = { span: 7, b: 275, h: 500, d: 450, gk: 12, qk: 8, fcu: 30, fy: 500, cover: 25, link: 8, agg: 20, fyv: 250 }, D = null;
  B.design = function () {
    if (D) return D; var r = RC().beamDesign({ span_m: B.span, b_mm: B.b, h_mm: B.h, d_mm: B.d, Gk_kNm: B.gk, Qk_kNm: B.qk, fcu_MPa: B.fcu, fy_MPa: B.fy });
    D = { w: r.w_kNm, M: r.M_kNm, V: r.V_kN, As: r.As_design_mm2, x_mm: r.flexure.x_mm, z_mm: r.flexure.z_mm }; return D;
  };
  B.room = function () { return B.b - 2 * B.cover - 2 * B.link; };   /* 209 */
  B.bars = function (n, dia) {
    var need = RC().spacingRules({ barDia_mm: dia, maxAggregate_mm: B.agg }).beamMinClear_mm, room = B.room(), as = RC().barsArea_mm2(dia, n);
    var fits = n * dia + (n - 1) * need <= room + 1e-9, enough = as >= B.design().As, gap = n > 1 ? (room - n * dia) / (n - 1) : room - dia;
    return { n: n, dia: dia, as: as, need: need, gap: gap, fits: fits, enough: enough, ok: fits && enough, why: !fits ? 'fit' : !enough ? 'steel' : null };
  };
  B.stirrups = function (dia, s) {
    var r = RC().beamShearDesign({ V_kN: B.design().V, b_mm: B.b, d_mm: B.d, fcu_MPa: B.fcu, As_mm2: RC().barsArea_mm2(20, 4), fyv_MPa: B.fyv, linkDia_mm: dia, linkSpacing_mm: s });
    return { ok: !!r.ok, dia: dia, s: s };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = B; else root.V4Beam = B;
})(typeof window !== 'undefined' ? window : globalThis);

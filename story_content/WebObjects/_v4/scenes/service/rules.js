/* Serviceability (manual Topic 4.3, T L3441-L3460, L3490-L3493, L4169-L4175; slab of image118, Task T L4223-L4224):
   the span to depth check of a simply supported slab strip, from the course calculator (calc.js = fix/designlab/calc.mjs,
   slabDesign: wu = 1.5 (D + L), M = wL2/8, steel from the slab table, L/d actual against L/d allowed). Tested by
   fix/v4/service.test.mjs. gk = 1 + 24 t (finishes + own weight), qk = 3, cover 20, 10 mm bars, fcu 30, fy 460,
   span = clear span + d (T L3490-L3493). SUPPLEMENT: the manual gives the check (T L4171) but no ratio values; calc uses
   BS 8110 (basic 20 and the modification factor), expert question 8. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var S = { cover: 20, bar: 10, qk: 3, fin: 1, fcu: 30, fy: 460 };
  S.d = function (t) { return t - S.cover - S.bar / 2; };
  S.check = function (clear, t) {
    var d = S.d(t), r = null;
    try { r = RC().slabDesign({ gk_kNm2: S.fin + 24 * t / 1000, qk_kNm2: S.qk, span_m: clear + d / 1000, t_mm: t, cover_mm: S.cover, barDia_mm: S.bar, fcu_MPa: S.fcu, fy_MPa: S.fy }); } catch (e) { r = null; }
    var df = r && r.deflection;
    if (!df) return { ok: false, none: true, d: d };
    return { ok: df.actual <= df.allowable, none: false, actual: df.actual, allowable: df.allowable, d: d };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.V4Service = S;
})(typeof window !== 'undefined' ? window : globalThis);

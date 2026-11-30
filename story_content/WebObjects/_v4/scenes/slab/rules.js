/* Slab (manual Topic 4.5, T L3917-L4175; task T L4223-L4224, image118): the scene's numbers from the course calculator
   (calc.js = fix/designlab/calc.mjs: slabType, slabDesign, barsAreaPerM_mm2, spanDepthCheck, spacingRules). Tested by
   fix/v4/slab.test.mjs. Panel 4.5 x 10 m clear (ratio 2.2: one way, clear of the disputed value 2, errata E-02) on 230 beams;
   dead 1 + own weight (24 kN/m3), live 3 kN/m2, fcu 30, fy 460, T10 main bars, cover 20. Load 1.5 (D + L) as printed (T L4024;
   errata E-18: kept inside calc). Span = clear + d (T L3490-L3493). At 200: d 175, M 36.1 kNm/m, As needed 542 mm2/m.
   Step 2 passes when the type is one way, the bars give at least the steel needed and the span over depth check passes
   (SUPPLEMENT, as in Serviceability): only 200 with T10 at 100 or 125. 150 with T10 at 100 is strong enough and still sags
   too much: SENSITIVE (storyboard).
   Step 3: distribution bars (T8, image115) pass at spacing <= min(5d, 450) = 450 with d 175 (T L3549). Manual rule only. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var S = { clear: 4.5, long: 10, dead: 1, live: 3, fcu: 30, fy: 460, dia: 10, cover: 20, dist: 8, unit: 24 };
  S.type = function () { return RC().slabType({ Lx_m: S.clear, Ly_m: S.long }); };   /* ratio 2.22: one-way */
  S.d = function (t) { return t - S.cover - S.dia / 2; };
  S.design = function (t) {
    var d = S.d(t), r = RC().slabDesign({ gk_kNm2: S.dead + S.unit * t / 1000, qk_kNm2: S.live, span_m: S.clear + d / 1000, t_mm: t, cover_mm: S.cover, barDia_mm: S.dia, fcu_MPa: S.fcu, fy_MPa: S.fy });
    return { t: t, d: d, span: S.clear + d / 1000, wu: r.wu_kNm2, M: r.M_kNm, need: r.As_design_mm2PerM };
  };
  /* one choice of step 2: kind 'one' | 'two', t (mm), s (main bar spacing, mm) */
  S.check = function (kind, t, s) {
    var D = S.design(t), prov = RC().barsAreaPerM_mm2(S.dia, s);
    var df = RC().spanDepthCheck({ span_mm: D.span * 1000, d_mm: D.d, support: 'simple', M_kNm: D.M, b_mm: 1000, fy_MPa: S.fy, As_req_mm2: D.need, As_prov_mm2: prov });
    var typeOk = (kind === 'one') === (S.type().type === 'one-way'), strong = prov >= D.need - 1e-9, sagOk = df.checks.every(function (c) { return c.ok; });
    return { kind: kind, t: t, s: s, d: D.d, M: D.M, need: D.need, prov: prov, actual: df.actual, allowable: df.allowable, typeOk: typeOk, strong: strong, sagOk: sagOk,
      ok: typeOk && strong && sagOk, why: !typeOk ? 'type' : !strong ? 'steel' : !sagOk ? 'sag' : null };
  };
  S.distMax = function () { return RC().spacingRules({ barDia_mm: S.dist, maxAggregate_mm: 20, slabD_mm: S.d(200) }).slabDistributionMax_mm; }; /* 450 */
  S.distCheck = function (s) { return { s: s, max: S.distMax(), ok: s <= S.distMax() }; };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.V4Slab = S;
})(typeof window !== 'undefined' ? window : globalThis);

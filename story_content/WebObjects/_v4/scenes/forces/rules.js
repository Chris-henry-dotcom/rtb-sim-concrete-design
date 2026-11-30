/* Internal forces (manual Topic 4.1, T L3163-L3231; figure image104): the scene's numbers, from the course calculator
   (calc.js = fix/designlab/calc.mjs, window.RCcalc: simplySupportedReactions, simplySupportedDiagrams). Tested by
   fix/v4/forces.test.mjs. Units: m, kN, kNm.
   A 20 kN load at a metres from A on a simply supported 8 m span: RA = P (L - a) / L, RB = P a / L (T L2242-L2251),
   M under the load = P a (L - a) / L, greatest at mid span: P L / 4 = 40 kNm (the manual prints M = PL, errata E-15).
   Where the shear crosses zero the bending is greatest (T L3209). Test: the load where the bending is greatest, a = 4. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var F = { span: 8, P: 20 };
  F.at = function (a) {
    var d = RC().simplySupportedDiagrams({ span_m: F.span, pointLoads: [{ P_kN: F.P, a_m: a }] });
    return { RA: d.RA_kN, RB: d.RB_kN, Mmax: d.Mmax_kNm, xM: d.xMmax_m };
  };
  /* bending at s (m from A) with the load at a */
  F.M = function (a, s) { var RA = F.P * (F.span - a) / F.span; return s <= a ? RA * s : RA * s - F.P * (s - a); };
  F.Mmid = F.P * F.span / 4;
  F.check = function (a) { var r = F.at(a), best = F.Mmid; return { ok: Math.abs(r.Mmax - best) < 1e-9, M: r.Mmax, best: best }; };
  if (typeof module !== 'undefined' && module.exports) module.exports = F; else root.V4Forces = F;
})(typeof window !== 'undefined' ? window : globalThis);

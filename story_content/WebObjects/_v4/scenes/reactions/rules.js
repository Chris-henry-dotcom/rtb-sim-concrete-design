/* Support reactions (manual Topic 2.3, T L2134-L2273): the scene's numbers, from the course calculator (calc.js =
   fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/reactions.test.mjs. Units: kN, m; x from A.
   Step 1: 8 m beam, 5 kN/m over the whole span (Example 2, T L2252-L2273): resultant 40 kN at 4 m, RA = RB = 20.
   Step 2: one load P (10 to 40, step 5) at x (0.5 to 7.5, step 0.5): RA = P (8 - x) / 8, RB = P x / 8.
     Pass: RA within 0.25 of 12.5 (20 kN at 3 m: Task 30's numbers, T L2879, on a floor beam, not a bridge).
   Step 3: 20 kN fixed at 3 m, a second load P2 (10 to 40) at x2: pass when RA and RB are within 0.25 kN
     (x2 = 4 + 20 / P2: 10 kN at 6, 20 at 5, 40 at 4.5 on the 0.5 m grid). x2 from 2 to 4 is where the first pallet stands. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var E = { L: 8, w: 5, P1: 20, x1: 3, target: 12.5, tol: 0.25 };
  E.udl = function () { var u = RC().udlResultant({ w_kNm: E.w, length_m: E.L }), r = RC().simplySupportedReactions({ span_m: E.L, udls: [{ w_kNm: E.w, start_m: 0, end_m: E.L }] }); return { P: u.P_kN, at: u.at_m, RA: r.RA_kN, RB: r.RB_kN }; };
  E.reactions = function (loads) { var r = RC().simplySupportedReactions({ span_m: E.L, pointLoads: loads.map(function (l) { return { P_kN: l[0], a_m: l[1] }; }) }); return { RA: r.RA_kN, RB: r.RB_kN }; };
  E.check2 = function (P, x) { var r = E.reactions([[P, x]]), d = r.RA - E.target; return { ok: Math.abs(d) <= E.tol, RA: r.RA, RB: r.RB, why: Math.abs(d) <= E.tol ? null : d > 0 ? 'more' : 'less' }; };
  E.check3 = function (P2, x2) { var r = E.reactions([[E.P1, E.x1], [P2, x2]]), d = r.RA - r.RB; return { ok: Math.abs(d) <= E.tol, RA: r.RA, RB: r.RB, why: Math.abs(d) <= E.tol ? null : d > 0 ? 'A' : 'B' }; };
  /* the second pallet cannot stand where the first one is (pallets 1.2 m long) */
  E.free3 = function (x2) { return Math.abs(x2 - E.x1) >= 1.2 - 1e-9; };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.V4Reactions = E;
})(typeof window !== 'undefined' ? window : globalThis);

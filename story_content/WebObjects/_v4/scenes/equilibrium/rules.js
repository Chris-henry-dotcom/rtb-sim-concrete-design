/* Equilibrium (manual Topic 3.3, T L2807-L2870): the scene's numbers, from the course calculator (calc.js =
   fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/equilibrium.test.mjs. Units: kN, m.
   Step 1: 8 m beam, 20 kN at 3 m from A (Task 30, T L2879; on a floor beam, not a bridge): RA 12.5, RB 7.5; cut at 5 m from
     A: the shear there is 7.5 kN, the bending moment RB x 3 = 22.5 kNm (sagging: top squeezed, bottom pulled).
   Step 2: 6 m beam, 120 kN at 2.5 m from A (trainer's worked answer, TR L1366-L1384): sum Fy = RA + RB - 120 (T L2858),
   sum MA = RB x 6 - 120 x 2.5 (T L2864). Pass: RA 70, RB 50. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var E = { L1: 8, P1: 20, a1: 3, cut: 5, L2: 6, P2: 120, a2: 2.5 };
  E.reactions = function (L, P, a) { var r = RC().simplySupportedReactions({ span_m: L, pointLoads: [{ P_kN: P, a_m: a }] }); return { RA: r.RA_kN, RB: r.RB_kN }; };
  /* inside the beam at x from A (x past the load): shear and moment from the right piece */
  E.inside = function (L, P, a, x) { var r = E.reactions(L, P, a); return { V: x > a ? r.RB : r.RA, M: x > a ? r.RB * (L - x) : r.RA * x }; };
  E.sums = function (RA, RB) { return { Fy: RA + RB - E.P2, MA: RB * E.L2 - E.P2 * E.a2 }; };
  E.check = function (RA, RB) { var s = E.sums(RA, RB), f = Math.abs(s.Fy) < 1e-9, m = Math.abs(s.MA) < 1e-9; return { ok: f && m, Fy: s.Fy, MA: s.MA, why: !f ? (s.Fy < 0 ? 'sink' : 'rise') : !m ? 'tip' : null }; };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.V4Equilibrium = E;
})(typeof window !== 'undefined' ? window : globalThis);

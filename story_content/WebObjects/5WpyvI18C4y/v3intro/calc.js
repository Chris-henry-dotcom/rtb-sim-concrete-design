/* BDCBD501 v3 course intro: the numbers it shows, computed (manual rules, trainee manual L1127 to L1149).
   Tests: node --test fix/qa/v3intro-calc.test.mjs */
(function (root) {
  'use strict';
  const hook = d => 9 * d;                                   // hook length 9d
  const bendDeduction = (deg, d) => ({ 45: 1, 90: 2, 135: 3 })[deg] * d; // 45 deg 1d, 90 deg 2d, 135 deg 3d
  // bottom bar of a beam: U shape, a leg of 9d up at each end, main run = beam length less the end covers
  function bottomBar({ L, cover, d }) {
    const A = hook(d), B = L - 2 * cover, C = hook(d);
    return { mark: 'B1', size: 'T' + d, A, B, C, cut: A + B + C - 2 * bendDeduction(90, d) };
  }
  const linkCount = ({ L, cover, sv }) => Math.floor((L - 2 * cover) / sv) + 1;
  // simply supported beam, point load P at a from A, span L: moments about A, then vertical balance
  function reactions({ P, a, L }) {
    const RB = Math.round((P * a / L) * 100) / 100;
    return { RA: Math.round((P - RB) * 100) / 100, RB };
  }
  const api = { hook, bendDeduction, bottomBar, linkCount, reactions };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.V3IntroCalc = api;
})(typeof self !== 'undefined' ? self : this);

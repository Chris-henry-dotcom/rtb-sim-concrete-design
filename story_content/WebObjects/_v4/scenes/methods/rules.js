/* Design methods (manual Topic 4.2, T L3260-L3313): the limit state method. Ultimate limit state: the structure must not
   collapse (T L3294-L3297: bending, shear). Serviceability limit state: it must stay fit for use: deflection, cracking,
   vibration (T L3309-L3313). Tested by fix/v4/methods.test.mjs. The four cases of the practice and their limit. */
(function (root) {
  'use strict';
  var M = {
    cases: {
      bend: { limit: 'ult', why: 'It broke: the bottom bars snapped at mid span.' },
      shear: { limit: 'ult', why: 'It broke near the support.' },
      sag: { limit: 'ser', why: 'It stands, but the sag jams the door.' },
      rust: { limit: 'ser', why: 'It stands, but wide cracks let rust in.' }
    }
  };
  M.check = function (c, answer) { var k = M.cases[c]; return { ok: !!k && answer === k.limit, why: k ? k.why : '' }; };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.V4Methods = M;
})(typeof window !== 'undefined' ? window : globalThis);

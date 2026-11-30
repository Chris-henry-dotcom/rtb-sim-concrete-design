/* Bar bending schedule (manual Topic 1.3): the scene's numbers, from the course calculator (calc.js = fix/designlab/calc.mjs,
   window.RCcalc). Tested by fix/v4/bbs.test.mjs. Units: mm.
   Beam of the example (image53, T L1332-L1345): clear span 3000, 300 x 600, cover 40, 2 bars of 10 top and bottom, 8 mm
   stirrups at 200, stirrup 220 x 520. Bottom bar B1 = 3000 - 2 x 40 + 2 x 500 = 3920 (the 500 leg is not on the drawing,
   errata E-05). Stirrups: 2920 / 200 + 1 = 15.6, so 16; cut length by the BBS rule 1528 (the manual prints 1648, E-04).
   Column of image57 (T L1397-L1428): 6 bars of 16, 8 mm stirrups at 200; corrected lengths 14940 and 68 (E-06, E-07, E-08, S-03). */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var B = { span: 3000, b: 300, h: 600, cover: 40, bar: 10, nBot: 2, leg: 500, link: 8, s: 200 };
  B.A = B.h - 2 * B.cover; B.Bw = B.b - 2 * B.cover;                                  /* the stirrup: 520 x 220 */
  B.run = function () { return RC().straightBarCuttingLength({ length_mm: B.span, cover_mm: B.cover }).L_mm; };              /* 2920 */
  B.b1 = function () { return RC().straightBarCuttingLength({ length_mm: B.span, cover_mm: B.cover, extra_mm: 2 * B.leg }).L_mm; }; /* 3920 */
  B.links = function () { return RC().barCount({ length_mm: B.run(), spacing_mm: B.s }); };                                 /* 15.6 -> 16 */
  B.linkCut = function (dia) { return RC().stirrupCuttingLength({ innerA_mm: B.A, innerB_mm: B.Bw, barDia_mm: dia == null ? B.link : dia }); }; /* 1528 */
  /* the stirrup row of step 2: the options on the card and the check, in the order the 3D shows a fault */
  B.SIZES = [6, 8, 10]; B.COUNTS = [15, 16, 17]; B.LENGTHS = [1480, 1528, 1624];
  B.row = function (size, n, len) {
    var need = { size: B.link, n: B.links().n, len: B.linkCut().L_mm };
    var wrong = size == null || n == null || len == null ? 'empty' : size !== need.size ? 'size' : n !== need.n ? 'number' : len !== need.len ? 'length' : null;
    return { ok: !wrong, wrong: wrong, need: need, spacing: B.run() / ((n || need.n) - 1), dLen: len == null ? 0 : len - need.len };
  };
  /* the column of step 3 */
  var C = { dia: 16, n: 6, link: 8, s: 200, b: 300, h: 600, cover: 40 };
  C.bar = function () {
    return RC().columnVerticalBar({ footingDevLength_mm: 250, footingHeight_mm: 1200, footingDeductions_mm: [30, 25, 20], basementHeight_mm: 650,
      floorHeights_mm: [2750, 2750, 2750, 2750], slabThicknesses_mm: [175, 150, 150], barDia_mm: C.dia, topDev_d: 50, lap_d: 40 });
  };
  C.links = function () { return RC().barCount({ length_mm: C.bar().linkHeight_mm, spacing_mm: C.s }); };                     /* 67.25 -> 68 */
  C.linkCut = function () { return RC().stirrupCuttingLength({ innerA_mm: C.h - 2 * C.cover, innerB_mm: C.b - 2 * C.cover, barDia_mm: C.link }).L_mm; };
  /* the schedule as printed in the practice: one cell is planted wrong (the bar count, 4 for the cage's 6) */
  C.rows = function () {
    return [{ key: 'v', dia: C.dia, n: 4, len: C.bar().total_mm, real: C.n },
            { key: 's', dia: C.link, n: C.links().n, len: C.linkCut(), real: C.links().n }];
  };
  C.check = function (key) { var r = C.rows().filter(function (x) { return x.key === key; })[0]; return { ok: !!r && r.n !== r.real, row: r }; };
  var S = { beam: B, col: C };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.V4BBS = S;
})(typeof window !== 'undefined' ? window : globalThis);

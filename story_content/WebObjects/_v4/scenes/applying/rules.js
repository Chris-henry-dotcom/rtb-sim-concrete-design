/* Applying loads (manual Topic 3.1 end and 3.2): the scene's numbers, from the course calculator (calc.js =
   fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/applying.test.mjs. Units: kN, m.
   Step 1: the beam's loads Gk 12, Qk 8 kN/m (T L3907): 1.4 x 12 + 1.6 x 8 = 29.6 kN/m (Table 3.1, T L2643-L2644).
   Step 2: Gk 6 to 12, Qk 3 to 8 kN/m; no wind acts indoors, so Wk = 0; the right pick is 1.4 Gk + 1.6 Qk (row 2 of the
   table read as 1.0 Gk + 1.4 Wk, errata E-14).
   Step 4: square 4 m bays (image131): each panel gives every beam a triangle of 4 m2 (T L2711-L2722); the inner column
   takes half of four beams (T L2744-L2749): 16 m2 of floor per storey. Pad 1.5 x 1.5 = 2.25 m2 (image39), soil 200 kN/m2
   (T L4952). Pu = storeys x 16 x floor load; pressure = Pu / 2.25 (T L2773-L2776). Self weight of beams and columns left
   out (errata S-07). */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var A = { G1: 12, Q1: 8, BAY: 4, PAD: 1.5, SOIL: 200, MAXS: 4 };
  A.COMBOS = [{ g: 1.4, q: 1.6, w: 0, id: 'c1' }, { g: 1.0, q: 0, w: 1.4, id: 'c2' }, { g: 1.2, q: 1.2, w: 1.2, id: 'c3' }];
  /* design load of combination i (0, 1, 2) with Gk, Qk and no wind */
  A.design = function (i, Gk, Qk) { var c = RC().loadCombinations({ Gk: Gk, Qk: Qk, Wk: 0 }); return [c.deadImposed, c.deadWind, c.deadImposedWind][i]; };
  A.comboCheck = function (i, Gk, Qk) {
    var all = [0, 1, 2].map(function (k) { return A.design(k, Gk, Qk); });
    return { ok: i === 0, w: all[i], right: all[0], why: i === 1 ? 'wind' : i === 2 ? 'short' : null };
  };
  /* the inner column: half of each of its four beams; each beam carries a triangle of floor from the panel on either side */
  A.tri = function () { return RC().slabTributaryAreas({ Lx_m: A.BAY, Ly_m: A.BAY }).A2_triangle_m2; };            /* 4 m2 */
  A.areaInner = function () { var beam = 2 * A.tri(); return RC().columnLoadFromBeams({ beamLoads_kN: [beam, beam, beam, beam] }).N_kN; }; /* 16 m2 */
  A.Pu = function (storeys, w) { return storeys * A.areaInner() * w; };
  A.pressure = function (storeys, w) { return A.Pu(storeys, w) / (A.PAD * A.PAD); };
  A.storeysCheck = function (n, w) {
    var p = A.pressure(n, w), next = n < A.MAXS ? A.pressure(n + 1, w) : Infinity;
    var ok = p <= A.SOIL + 1e-9 && (n >= A.MAXS || next > A.SOIL + 1e-9);
    return { ok: ok, p: p, Pu: A.Pu(n, w), why: p > A.SOIL + 1e-9 ? 'over' : ok ? null : 'under' };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = A; else root.V4Applying = A;
})(typeof window !== 'undefined' ? window : globalThis);

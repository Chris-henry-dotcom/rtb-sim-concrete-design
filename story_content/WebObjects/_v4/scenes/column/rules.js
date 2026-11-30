/* Column (manual Topic 4.7, T L4360-L4655; task T L4672-L4673, image132; image122): the scene's numbers, from the course
   calculator (calc.js = fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/column.test.mjs. Units: mm, mm2, kN.
   Square column 350 x 350, fcu 40, fy 460, storeys 3.0 m. Capacity N = 0.35 fcu Ac + 0.7 fy Asc, Ac = Ag - Asc (T L4486).
   Pu = 1.4 sum Gk + 1.6 sum Qk (T L4509), loads per storey. Round column of image122: 400 across, 6 T25, T8 stirrups.
   Stirrups (note on image122): at most 400 generally, 240 for 400 mm above and below a slab or beam; hooks 135 degrees
   (image39 note, T L1344). Slender when effective length / least size > 12 (T L4408-L4413), pinned ends: Le = height. */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var C = { b: 350, fcu: 40, fy: 460, storey: 3000, Gk: 500, Qk: 500, PuTask: 3000, bars: [6, 32], round: { D: 400, n: 6, dia: 25, link: 8, Pu: 2600 } };
  C.Ag = function (b) { b = b == null ? C.b : b; return b * b; };
  C.AgRound = function (D) { D = D == null ? C.round.D : D; return Math.PI * D * D / 4; };
  C.Asc = function (n, dia) { return RC().barsArea_mm2(dia, n); };
  /* capacity N (kN) and its two shares */
  C.N = function (n, dia, Ag) {
    var asc = C.Asc(n, dia), r = RC().columnSymmetricBeams({ fcu_MPa: C.fcu, Ag_mm2: Ag == null ? C.Ag() : Ag, fy_MPa: C.fy, Asc_mm2: asc });
    return { N: r.Ncap_kN, concrete: 0.35 * C.fcu * r.Ac_mm2 / 1e3, steel: 0.7 * C.fy * asc / 1e3, Asc: asc };
  };
  C.Pu = function (Gk, Qk) { return RC().columnUltimateLoad_kN({ Gk_kN: Gk, Qk_kN: Qk }); };
  /* storeys: [{ Gk, Qk }] from the bottom floor up; sums and Pu */
  C.storeys = function (list) {
    var G = 0, Q = 0; list.forEach(function (s) { G += s.Gk; Q += s.Qk; });
    return { Gk: G, Qk: Q, Pu: C.Pu(G, Q) };
  };
  /* step 2: add storeys until the column can take no more (6 T32, N = 3201) */
  C.storeyCheck = function (list) {
    var N = C.N(C.bars[0], C.bars[1]).N, s = C.storeys(list), top = list[list.length - 1], next = s.Pu + C.Pu(top.Gk, top.Qk);
    var holds = s.Pu <= N + 1e-9, full = list.length >= 4 || next > N + 1e-9;
    return { Pu: s.Pu, Gk: s.Gk, Qk: s.Qk, N: N, next: next, holds: holds, ok: holds && full, why: !holds ? 'crush' : !full ? 'room' : null };
  };
  /* step 3: change the bars until the column carries Pu = 3000 */
  C.barsCheck = function (n, dia) { var r = C.N(n, dia); r.n = n; r.dia = dia; r.Pu = C.PuTask; r.ok = r.N >= C.PuTask - 1e-9; return r; };
  /* step 4 and 5: the round column of image122 */
  C.roundN = function () { var R = C.round; return C.N(R.n, R.dia, C.AgRound(R.D)); };
  /* step 5: stirrup zones and hook. mid: spacing in the middle; ends: spacing for 400 mm next to the beam and the footing */
  C.stirrupCheck = function (mid, ends, hook) {
    var bad = [];
    if (hook !== 135) bad.push('hook');
    if (ends > 240 || ends >= mid) bad.push('ends');
    if (mid > 400) bad.push('mid');
    var bs = RC().columnLinkRules({ barDia_mm: C.round.dia, Ag_mm2: C.AgRound(), linkDia_mm: C.round.link, linkSpacing_mm: mid });
    return { mid: mid, ends: ends, hook: hook, ok: bad.length === 0, why: bad[0] || null, all: bad, bsMax: bs.linkSpacingMax_mm };
  };
  /* step 6: slender or short (pinned ends, Le = height) */
  C.slender = function (H_mm, b_mm) {
    var r = RC().columnSlenderness({ L_mm: H_mm, ends: 'pinnedPinned', b_mm: b_mm, h_mm: b_mm });
    return { ratio: r.LeOverD, short: r.short, ok: !r.short, Le: r.Le_mm };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.V4Column = C;
})(typeof window !== 'undefined' ? window : globalThis);

/* Member sections (manual Topic 1.2, beam of Figure 12 / image29): the scene's numbers, from the course calculator
   (calc.js = fix/designlab/calc.mjs, window.RCcalc). Tested by fix/v4/sections.test.mjs. Units: mm, mm2.
   Beam 230 wide, 550 deep (T L862-L866; the figure prints 650, errata S-01), 2 T25 bottom, 2 T12 top, T8 stirrups at 150.
   Cover for a beam indoors 25 to 30 (T L3391-L3393). Clear gap between bars >= bar size and >= stones + 5 (T L3529-L3532),
   stones 20 mm assumed (SUPPLEMENT, errata S-02). */
(function (root) {
  'use strict';
  function RC() { return root.RCcalc; }
  var S = { b: 230, h: 550, link: 8, bot: 25, top: 12, agg: 20, cover: 25, needAs: 980 };
  S.coverBand = function () { return RC().NOMINAL_COVER_mm.beamInternal; };                     /* [25, 30] */
  S.d = function (cover, bar) { return S.h - cover - S.link - (bar == null ? S.bot : bar) / 2; }; /* top face to bottom bar centres */
  S.coverCheck = function (cover) { var r = S.coverBand(); return { ok: cover >= r[0] && cover <= r[1], kind: cover < r[0] ? 'thin' : cover > r[1] ? 'thick' : null, d: S.d(cover), band: r }; };
  S.gapNeed = function (dia) { return RC().spacingRules({ barDia_mm: dia, maxAggregate_mm: S.agg }).beamMinClear_mm; };
  S.inner = function (cover) { return S.b - 2 * (cover == null ? S.cover : cover) - 2 * S.link; };   /* 164: room for the bars inside the stirrups */
  S.barsCheck = function (n, dia) {
    var need = S.gapNeed(dia), width = n * dia + (n - 1) * need, room = S.inner(), as = RC().barsArea_mm2(dia, n);
    var fits = width <= room + 1e-9, enough = as >= S.needAs, gap = n > 1 ? (room - n * dia) / (n - 1) : room - dia;
    return { n: n, dia: dia, as: as, need: need, width: width, room: room, gap: gap, fits: fits, enough: enough, ok: fits && enough, why: !fits ? 'fit' : !enough ? 'steel' : null };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.V4Sections = S;
})(typeof window !== 'undefined' ? window : globalThis);

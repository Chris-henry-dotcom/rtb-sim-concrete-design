/* Properties of concrete (manual Topic 1.1): the scene's numbers. Plain functions, tested by fix/v4/props.test.mjs.
   Units: mm, N, N/mm2, kN, m, kg. Values are the manual's (Key facts 1.1 and Tasks 3, 4). */
(function (root) {
  'use strict';
  var C = {};
  /* densities, kg per cubic metre (Key facts 1.1, "Densities of different construction materials") */
  C.DENSITY = { timber: 600, water: 1000, aggregate: 1500, sand: 1600, brick: 1900, plain: 2400, reinforced: 2500, steel: 7850 };
  /* the four cubes of steps 5 and 6, lightest to heaviest (the manual's list runs from the heaviest), and the label each
     cube carries: its name and its density in kg per cubic metre (no kN value: 24 or 25 is an open expert ruling, P-01) */
  C.CUBES = [['timber', 'Timber'], ['plain', 'Plain concrete'], ['reinforced', 'Reinforced concrete'], ['steel', 'Steel']];
  C.cubeLabel = function (id) {
    for (var i = 0; i < C.CUBES.length; i++) if (C.CUBES[i][0] === id) return { name: C.CUBES[i][1], value: C.DENSITY[id] + ' kg/m³' };
    return null;
  };
  C.UNIT_WEIGHT_RC = 25; /* kN per cubic metre, reinforced concrete (Task 4) */
  C.stress = function (F_N, A_mm2) { return F_N / A_mm2; };                 /* sigma = F / A */
  C.strain = function (dL, L0) { return dL / L0; };                         /* epsilon = dL / L0 */
  C.area = function (b, d) { return b * d; };
  C.ixx = function (b, d) { return b * d * d * d / 12; };                   /* about the X axis through the centroid */
  C.iyy = function (b, d) { return d * b * b * b / 12; };
  C.izz = function (b, d) { return C.ixx(b, d) + C.iyy(b, d); };            /* polar: Izz = Ixx + Iyy */
  C.zxx = function (b, d) { return C.ixx(b, d) / (d / 2); };                /* Z = I / y */
  C.zyy = function (b, d) { return C.iyy(b, d) / (b / 2); };
  C.k = function (I, A) { return Math.sqrt(I / A); };                       /* radius of gyration: k2 A = I */
  C.selfWeight = function (b_mm, d_mm, L_m, gamma) { return b_mm / 1000 * d_mm / 1000 * L_m * (gamma == null ? C.UNIT_WEIGHT_RC : gamma); }; /* kN */
  /* Task 4 beam: 250 x 400, span 5 m, point load 20 kN. The practice asks for a section at least as stiff. */
  C.BEAM = { b: 250, d: 400, L: 5, P: 20 };
  C.NEED_IXX = C.ixx(C.BEAM.b, C.BEAM.d);
  /* The stress strain curve of figure 4 as a shape only (the manual gives no numbers on its axes): points O A B C D E F
     in figure proportions, strain and stress from 0 to 1. A = proportional limit, B = elastic limit, C = upper yield
     point, D = lower yield point, E = ultimate strength, F = fracture (manual text, "Stress strain graph"). */
  C.CURVE = [['O', 0, 0], ['A', 0.115, 0.335], ['B', 0.195, 0.555], ['C', 0.31, 0.69], ['D', 0.36, 0.625], ['E', 0.615, 0.93], ['F', 0.845, 0.685]];
  /* curve(u): u from 0 to 1 walks O to F by strain; returns {e, s}. Straight from O to A (Hooke's law), smooth after. */
  C.curve = function (u) {
    var P = C.CURVE, e = Math.max(0, Math.min(1, u)) * P[P.length - 1][1];
    if (e <= P[1][1]) return { e: e, s: P[1][2] * e / P[1][1] };
    for (var i = 1; i < P.length - 1; i++) {
      if (e <= P[i + 1][1]) {
        var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], t = (e - p1[1]) / (p2[1] - p1[1]);
        var m1 = i === 1 ? p1[2] / p1[1] * (p2[1] - p1[1]) : (p2[2] - p0[2]) / (p2[1] - p0[1]) * (p2[1] - p1[1]);
        var m2 = i + 2 > P.length - 1 ? (p2[2] - p1[2]) : (p3[2] - p1[2]) / (p3[1] - p1[1]) * (p2[1] - p1[1]);
        var t2 = t * t, t3 = t2 * t;
        return { e: e, s: (2 * t3 - 3 * t2 + 1) * p1[2] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[2] + (t3 - t2) * m2 };
      }
    }
    return { e: e, s: P[P.length - 1][2] };
  };
  C.uOf = function (name) { for (var i = 0; i < C.CURVE.length; i++) if (C.CURVE[i][0] === name) return C.CURVE[i][1] / C.CURVE[C.CURVE.length - 1][1]; return null; };
  /* the practice of step 4: let go at u. Up to the elastic limit B the bar springs back fully; past it a permanent
     stretch stays (unloading runs parallel to O A). Passes when the pull is the biggest that still springs back. */
  C.release = function (u) {
    var uB = C.uOf('B'), p = C.curve(u), slope = C.CURVE[1][2] / C.CURVE[1][1];
    var set = u <= uB + 1e-9 ? 0 : Math.max(0, p.e - p.s / slope);
    return { elastic: set === 0, set: set, pass: set === 0 && u >= uB - 0.035, low: set === 0 && u < uB - 0.035 };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.V4Props = C;
})(typeof window !== 'undefined' ? window : globalThis);

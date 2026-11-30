/* BDCBD501 v4 shared visual library, part 5: BENT BARS (L.bend). The cage maker's bars and stirrups as real bent steel, made
   from the bar's straight cut length, so one bar or stirrup can lift out of a cage and unbend AT CONSTANT LENGTH (Bar bending
   schedule, Detailing, Column). Ribbed like L.geo.bar (two long ribs on the sides, slanted cross ribs), bends at 2d inside.

   A shape is a list of straight runs and bends in the bar's own plane (XY), centreline lengths in metres:
     [ 0.49, { a: Math.PI / 2, r: 0.025 }, 2.86, { a: Math.PI / 2, r: 0.025 }, 0.49 ]
     number = a straight run; { a: angle in rad (+ turns left), r: centreline radius, dz: drift out of the plane over this item }
     start z: shape.z0 (property of the array, default 0)
   var b = L.bend.bar(dia_mm, shape, { material, anchor (arc length that stays put, default half the bar), ends (sawn end caps, default true),
                                       perM: [low, medium, high] rings per metre on the straights (default [30, 80, 160]; less for long or many bars) })
     b.mesh      the Mesh (cast and receive shadow); the anchor point sits at its origin, heading +X, for every u
     b.length    the centreline length (m): the straight bar's length, the cut length
     b.set(u)    u = 0 as bent, 1 straight; every bend opens by the same share, its arc keeps its length
     b.point(s, out) b.tangent(s, out)   local point and direction at arc length s (after the last set)
     b.field(fn(s) -> -1..1)  the force tone along the bar by arc length (then L.force.show(b.mesh.material, a)): marks the part that fails
     b.dispose()
   var g = L.bend.geometry(dia_mm, shape, { anchor })  one geometry as bent (u = 0) for many meshes (a cage's stirrups, InstancedMesh)
   Shapes (dimensions to the outside of the bar, as on a schedule; centreline lengths made to add up to the cut length):
     L.bend.shapes.legs(dia, run, cut)       a bottom bar with two legs up: run = outside length along the bottom, cut = whole length
     L.bend.shapes.link(dia, A, B, cut)      a closed stirrup A wide by B high (outside), bends 3 x 90 + 2 x 135, the two hook tails
                                             take what the cut length leaves; shape.tail = one tail (m), shape.bottom = arc length
                                             of the middle of the bottom leg (the anchor that keeps the loop above it, heading +X)
     L.bend.shapes.ends(dia, a, run, c)      a column bar: foot a, straight run, top leg c, both legs to the same side (a U)
   L.bend.rc(dia_mm)   centreline bend radius (2d inside + d/2)
   Materials: the bar keeps its rust picture by its own position (L.mat.rust({ key, rest: false })), so lighting stays right in
   the bends; while it unbends the picture slides a little along it (only during the move). */
(function (root) {
  'use strict';
  var P = (root.V4Lib = root.V4Lib || { parts: [] }).parts;
  P.push(function (L, W, o) {
    var R = W.THREE, detail = o.quality.detail, Bd = (L.bend = {});
    Bd.rc = function (dia) { return 2.5 * dia / 1000; };
    function items(shape) {
      var it = [], s = 0;
      shape.forEach(function (x) {
        var e = typeof x === 'number' ? { len: x, a: 0, dz: 0 } : x.a ? { len: Math.abs(x.a) * x.r, a: x.a, dz: x.dz || 0 } : { len: x.len, a: 0, dz: x.dz || 0 };
        e.s0 = s; it.push(e); s += e.len;
      });
      return { it: it, len: s, z0: shape.z0 || 0 };
    }
    /* the path at opening u: start point, heading and z of each item, then moved so the anchor sits at the origin heading +X */
    function layout(I, u, anchor) {
      var x = 0, y = 0, h = 0, z = I.z0, q = 1 - u;
      I.it.forEach(function (e) {
        e.x = x; e.y = y; e.h = h; e.z = z; e.k = e.a ? e.a * q / e.len : 0; e.dzq = e.dz * q;
        var p = at(e, e.len); x = p[0]; y = p[1]; h = p[2]; z += e.dzq;
      });
      var A = raw(I, anchor); I.ox = A[0]; I.oy = A[1]; I.oh = A[2]; I.ca = Math.cos(-A[2]); I.sa = Math.sin(-A[2]);
    }
    function at(e, s) {
      if (Math.abs(e.k) < 1e-9) return [e.x + s * Math.cos(e.h), e.y + s * Math.sin(e.h), e.h];
      var h1 = e.h + e.k * s; return [e.x + (Math.sin(h1) - Math.sin(e.h)) / e.k, e.y + (Math.cos(e.h) - Math.cos(h1)) / e.k, h1];
    }
    function find(I, s) { var it = I.it, i = 0; while (i + 1 < it.length && s > it[i].s0 + it[i].len) i++; return it[i]; }
    function raw(I, s) { var e = find(I, s), p = at(e, s - e.s0); p.push(e.z + e.dzq * Math.min(1, Math.max(0, (s - e.s0) / Math.max(e.len, 1e-9)))); return p; }
    /* local frame at s: point (x, y, z) and heading h, after the anchor move */
    function frame(I, s, out) {
      var p = raw(I, s), dx = p[0] - I.ox, dy = p[1] - I.oy;
      out[0] = dx * I.ca - dy * I.sa; out[1] = dx * I.sa + dy * I.ca; out[2] = p[3]; out[3] = p[2] - I.oh; return out;
    }
    /* ring positions along the bar: dense in the bends, a budget for the straights */
    function rings(I, dia, c) {
      var pitch = 0.72 * dia / 1000, cap = [220, 600, 1100][detail], perM = (c.perM || [30, 80, 160])[detail], minA = [5, 8, 11][detail], straight = 0;
      I.it.forEach(function (e) { if (!e.a) straight += e.len; });
      var hs = Math.max(pitch / 7, straight / Math.min(cap, straight * perM)), ss = [];
      I.it.forEach(function (e) {
        var n = e.a ? Math.max(minA * Math.abs(e.a) / (Math.PI / 2), Math.ceil(e.len / hs)) : Math.ceil(e.len / hs); n = Math.max(1, Math.ceil(n));
        for (var i = 0; i < n; i++) ss.push(e.s0 + e.len * i / n);
      });
      ss.push(I.len); return { s: ss, pitch: Math.max(pitch, hs * 7) };
    }
    function build(dia, shape, c) {
      c = c || {}; var I = items(shape), Rg = rings(I, dia, c), S = Rg.s, n = S.length, rad = (dia <= 8 ? [5, 7, 9] : [7, 11, 14])[detail], r = dia / 2000, pitch = Rg.pitch;
      var anchor = c.anchor == null ? I.len / 2 : c.anchor, ends = c.ends !== false;
      /* ring vertices: rad + 1 per ring (seam), then two caps (centre + rad + 1 each) */
      var nv = n * (rad + 1) + (ends ? 2 * (rad + 2) : 0), pos = new Float32Array(nv * 3), idx = [];
      var cs = [], sn = [], fr = [];
      for (var j = 0; j <= rad; j++) { var a = j / rad * Math.PI * 2; cs.push(Math.cos(a)); sn.push(Math.sin(a)); }
      /* the rib pattern of L.geo.bar: radius factor per (ring, angle) */
      for (var i = 0; i < n; i++) for (j = 0; j <= rad; j++) {
        var ca = cs[j], sa = sn[j], side = ca >= 0 ? 0 : 0.5, ph = (S[i] / pitch + side + sa * (ca >= 0 ? 0.42 : -0.42)) % 1; if (ph < 0) ph += 1;
        var pulse = ph < 0.3 ? Math.sin(ph / 0.3 * Math.PI) : 0; fr.push(1 + 0.1 * pulse * Math.pow(Math.abs(ca), 0.6) + (Math.abs(sa) > 0.955 ? 0.075 : 0));
      }
      for (i = 0; i + 1 < n; i++) for (j = 0; j < rad; j++) { var p0 = i * (rad + 1) + j, p1 = p0 + rad + 1; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
      var c0 = n * (rad + 1);
      if (ends) [0, 1].forEach(function (e) {
        var b = c0 + e * (rad + 2); for (j = 0; j < rad; j++) { if (e === 0) idx.push(b, b + 2 + j, b + 1 + j); else idx.push(b, b + 1 + j, b + 2 + j); }
      });
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.BufferAttribute(pos, 3)); g.setIndex(idx);
      var f4 = [0, 0, 0, 0];
      function set(u) {
        layout(I, u, anchor);
        for (var i = 0; i < n; i++) {
          frame(I, S[i], f4); var tx = Math.cos(f4[3]), ty = Math.sin(f4[3]), nx = -ty, ny = tx;
          for (var j = 0; j <= rad; j++) { var k = (i * (rad + 1) + j) * 3, rr = r * fr[i * (rad + 1) + j];
            pos[k] = f4[0] + nx * cs[j] * rr; pos[k + 1] = f4[1] + ny * cs[j] * rr; pos[k + 2] = f4[2] + sn[j] * rr; }
        }
        if (ends) [0, n - 1].forEach(function (ri, e) {
          frame(I, S[ri], f4); var tx = Math.cos(f4[3]), ty = Math.sin(f4[3]), nx = -ty, ny = tx, b = c0 + e * (rad + 2);
          pos[b * 3] = f4[0]; pos[b * 3 + 1] = f4[1]; pos[b * 3 + 2] = f4[2];
          for (var j = 0; j <= rad; j++) { var k = (b + 1 + j) * 3; pos[k] = f4[0] + nx * cs[j] * r; pos[k + 1] = f4[1] + ny * cs[j] * r; pos[k + 2] = f4[2] + sn[j] * r; }
          void tx;
        });
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
      }
      set(0);
      /* the force tone along the bar: fn(s) -> -1..1 per ring (aS, see force.js) */
      function field(fn) {
        var a = new Float32Array(nv), i, j;
        for (i = 0; i < n; i++) { var v = fn(S[i]); for (j = 0; j <= rad; j++) a[i * (rad + 1) + j] = v; }
        if (ends) for (j = 0; j < rad + 2; j++) { a[c0 + j] = fn(0); a[c0 + rad + 2 + j] = fn(I.len); }
        g.setAttribute('aS', new R.BufferAttribute(a, 1));
      }
      g.userData.ringS = S; g.userData.rad = rad; /* ring arc lengths and sides: a drawRange can show part of the bar (rings i..j: indices i*rad*6 .. j*rad*6) */
      return { geo: g, I: I, set: set, field: field, length: I.len, anchor: anchor };
    }
    Bd.geometry = function (dia, shape, c) { return build(dia, shape, c).geo; };
    Bd.bar = function (dia, shape, c) {
      c = c || {}; var B = build(dia, shape, c), m = new R.Mesh(B.geo, c.material || L.mat.rust({ key: c.key || 'bend', rest: false }));
      m.castShadow = true; m.receiveShadow = true;
      var H = { mesh: m, length: B.length, u: 0, shape: shape, f: [0, 0, 0, 0] };
      H.set = function (u) { u = u < 0 ? 0 : u > 1 ? 1 : u; if (H.u === u) return H; H.u = u; B.set(u); L.moved(); return H; };
      H.point = function (s, out) { frame(B.I, Math.max(0, Math.min(B.length, s)), H.f); return (out || new R.Vector3()).set(H.f[0], H.f[1], H.f[2]); };
      H.tangent = function (s, out) { frame(B.I, Math.max(0, Math.min(B.length, s)), H.f); return (out || new R.Vector3()).set(Math.cos(H.f[3]), Math.sin(H.f[3]), 0); };
      H.field = function (fn) { B.field(fn); return H; };
      H.dispose = function () { if (m.parent) m.parent.remove(m); B.geo.dispose(); };
      return H;
    };
    var S = (Bd.shapes = {});
    /* bottom bar with two legs up: run along the bottom measured outside, legs take the rest of the cut length */
    S.legs = function (dia, run, cut) {
      var d = dia / 1000, rc = Bd.rc(dia), mid = run - d - 2 * rc, arc = Math.PI / 2 * rc, leg = (cut - mid - 2 * arc) / 2;
      var s = [leg, { a: Math.PI / 2, r: rc }, mid, { a: Math.PI / 2, r: rc }, leg]; s.leg = leg + rc + d / 2; return s;
    };
    /* closed stirrup, A wide, B high (outside), drawn clockwise from the first hook tail: 135, 90, 90, 90, 135 degree bends.
       The two hooks cross at the top left corner one bar apart: the first sits in front of the plane and comes back to it along
       the top leg, the left leg drifts behind it. */
    S.link = function (dia, A, B, cut) {
      var d = dia / 1000, rc = Bd.rc(dia), w = A - d - 2 * rc, h = B - d - 2 * rc, a90 = -Math.PI / 2, a135 = -Math.PI * 0.75, z1 = 0.55 * d;
      var loop = 2 * w + 2 * h + rc * (3 * Math.PI / 2 + 2 * Math.PI * 0.75), tail = (cut - loop) / 2, t = Math.max(tail, 0.0005);
      var s = [t, { a: a135, r: rc }, { len: w, dz: -z1 }, { a: a90, r: rc }, h, { a: a90, r: rc }, w, { a: a90, r: rc }, { len: h, dz: -z1 }, { a: a135, r: rc }, t];
      s.z0 = z1; s.tail = tail; s.loop = loop; s.bottom = t + rc * (Math.PI * 0.75 + Math.PI) + w + h + w / 2; return s;
    };
    /* column bar: foot a, run, top leg c (outside lengths, as the schedule adds them), both legs turned the same way (a U) */
    S.ends = function (dia, a, run, c) {
      var rc = Bd.rc(dia), q = Math.PI / 4 * rc;
      return [a - q, { a: Math.PI / 2, r: rc }, run - 2 * q, { a: Math.PI / 2, r: rc }, c - q];
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);

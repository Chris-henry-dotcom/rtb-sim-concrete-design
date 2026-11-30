/* BDCBD501 v4 shared visual library, part 5: the BUILDING (L.bldg). A real reinforced concrete frame at true size and the
   things that load its floors: finishes, brick walls, people, furniture, building materials waiting on site.
   Made with "Loads" (scene 6); every floor and building scene after it uses these pieces.

   Loading (the shell's library list is fixed, so this file installs itself on the library a scene already has):
     ctx.lib().then(function (L) { return ctx.script('lib/bldg.js').then(function () { V4Lib.bldg(L); return L; }); })
   V4Lib.bldg(L) is idempotent; afterwards L.bldg holds everything below.

   Frame (image39 sizes by default: columns 300 x 300, beams 300 x 500, slabs 150, storeys 3.00 m)
     var F = L.bldg.frame({ xs: [-6, -2, 2], zs: [-2, 2], levels: [3, 6], ground: 0.1, col: 0.3, beam: [0.3, 0.5], slab: 0.15, key, field })
       field (optional, 1 to 1.9): the squeeze and pull tone that many times stronger than the library's (a building seen from afar)
       xs, zs: column grid lines (m); levels: tops of the suspended slabs; ground: top of the ground floor slab.
     F.group  F.slabs[level][bay] (Mesh)  F.beams [{ mesh, level, axis 'x'|'z', at, a0, a1 }]  F.cols [{ mesh, x, z, y0, y1 }]
     F.member(mesh) -> its record; every member has its own geometry (vertex field aS) and one shared material F.mat, so
     L.force.field(mesh, fn) + L.force.show(F.mat, a) shows the squeeze and pull in any member.
     Options added with "Applying loads" (defaults unchanged): coarse (a factor on every grid cell, for a whole building on a
     slow PC), cut (a section plane z = cut: members in front of it are left out, members across it end on it with a cut face
     rec.cut in material F.cutMat; F.groundSlab is the ground floor slab's record).
   Also added with "Applying loads": L.bldg.strong(mat, k), cutQuad, footing, soilCut, bulb (each documented where it is made).
     F.bend(fn(x, z) -> metres down, members)  moves the given members' vertices down by fn (exaggerated sag); fn null = rest.
   Finishes: cement screed and ceramic tiles (450 mm, real grout lines), laid in strips along x
     var Fi = L.bldg.finishes({ x0, x1, z0, z1, y, screed: 0.04, tile: 0.012 })   Fi.group  Fi.lay(u 0..1)  Fi.bend(fn)
       u 0 to 0.45 the screed spreads, 0.45 to 1 the tiles go down row by row; Fi.top(u) the floor top height.
   Brick wall: fired clay bricks at 80 mm a course, rising course by course
     var Wa = L.bldg.wall({ x0, x1, z, t: 0.23, y0, h })   Wa.mesh  Wa.build(u 0..1)  Wa.bend(fn)  Wa.courses
   Waiting on site (building materials, honest sizes):
     L.bldg.bricks({ nx, nz, ny }) Group: a stack of loose bricks (one InstancedMesh)
     L.bldg.cartons({ n }) Group: tile cartons on a pallet   L.bldg.bags({ n }) Group: cement bags on a pallet
   Site ground: L.bldg.ground({ x0, x1, z0, z1, y }) Mesh of grey brown site soil (the realism library's soil)
   People and furniture (Rocketbox people, Poly Haven furniture, true scale; static poses, so they move as in a time lapse:
   a short dissolve from one place to the next, never a glide):
     L.bldg.person(kind, pose) / L.bldg.furniture(kind) -> promise of a Group that can fade
     L.bldg.fade(group, a)   0 gone to 1 there (materials are its own copies)
   Highlight of a part that is wrong (a failed Test): var H = L.bldg.mark(object or Box3)  H.pulse(a)  (thin dark dashed box
     with a faint light skin, the same drawing language as the dimension lines; never red)
   Helpers: L.bldg.box(arrays, x0, x1, y0, y1, z0, z1, uvScale, uvOff, segs) pushes a box with planar UVs; L.bldg.geom(arrays). */
(function (root) {
  'use strict';
  var Lib = (root.V4Lib = root.V4Lib || { parts: [] });
  var BASE = (function () { var s = root.document && root.document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'lib/'; })();
  /* lib/site.js (the photo horizon, hoarding and veld), fetched once after the first frame for every outdoor scene */
  function siteLib() {
    if (Lib.site) return Promise.resolve(Lib.site);
    return Lib._siteP || (Lib._siteP = new Promise(function (ok, no) {
      var s = root.document.createElement('script'); s.src = BASE + 'site.js'; s.onload = function () { ok(Lib.site); }; s.onerror = function () { Lib._siteP = null; no(new Error('load site.js')); };
      root.document.head.appendChild(s);
    }));
  }
  Lib.bldg = function (L) {
    if (L.bldg) return L;
    var W = L.W, R = L.THREE, q = L.quality, detail = q.detail, B = (L.bldg = {});
    var V = function (x, y, z) { return new R.Vector3(x, y, z); };

    /* ---------- geometry helpers: boxes with planar UVs in metres, many boxes in one geometry ---------- */
    function arrays() { return { p: [], n: [], uv: [], idx: [] }; }
    /* a box, each face a grid (segs [sx, sy, sz]); uv = (face axes in metres) / uvScale + uvOff */
    B.box = function (A, x0, x1, y0, y1, z0, z1, uvs, uvo, segs) {
      uvs = uvs || 1; uvo = uvo || [0, 0]; segs = segs || [1, 1, 1];
      var lo = [x0, y0, z0], hi = [x1, y1, z1];
      [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(function (f) {
        var a = f[0], u = a === 0 ? 2 : 0, v = a === 1 ? 2 : 1, nu = segs[u], nv = segs[v], b0 = A.p.length / 3, P = [0, 0, 0], N = [0, 0, 0]; N[a] = f[1];
        for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
          P[a] = f[1] > 0 ? hi[a] : lo[a]; P[u] = lo[u] + (hi[u] - lo[u]) * i / nu; P[v] = lo[v] + (hi[v] - lo[v]) * j / nv;
          A.p.push(P[0], P[1], P[2]); A.n.push(N[0], N[1], N[2]); A.uv.push(P[u] / uvs + uvo[0], P[v] / uvs + uvo[1]);
        }
        /* winding: (q0, q1, q3) faces along u x v, which is -x, -y, +z for the three axes; the face must look along its N */
        var fwd = (a === 2 ? 1 : -1) === f[1];
        for (var jj = 0; jj < nv; jj++) for (var ii = 0; ii < nu; ii++) {
          var q0 = b0 + jj * (nu + 1) + ii, q1 = q0 + 1, q2 = q0 + nu + 1, q3 = q2 + 1;
          if (fwd) A.idx.push(q0, q1, q3, q0, q3, q2); else A.idx.push(q0, q3, q1, q0, q2, q3);
        }
      });
      return A;
    };
    B.geom = function (A) {
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new R.Float32BufferAttribute(A.n, 3));
      g.setAttribute('uv', new R.Float32BufferAttribute(A.uv, 2)); g.setIndex(A.idx); return g;
    };
    /* move a mesh's vertices down by fn(x, z) in world x, z (mesh not rotated or scaled); keeps a copy of the rest shape */
    function bendMesh(m, fn) {
      var g = m.geometry, p = g.attributes.position; if (!m.userData.rest0) m.userData.rest0 = Float32Array.from(p.array);
      var r = m.userData.rest0, ox = m.position.x, oz = m.position.z;
      for (var i = 0; i < p.count; i++) { var x = r[3 * i], y = r[3 * i + 1], z = r[3 * i + 2]; p.setXYZ(i, x, fn ? y - fn(x + ox, z + oz) : y, z); }
      p.needsUpdate = true; g.computeBoundingSphere();
    }
    B.bendMesh = bendMesh;

    /* ---------- materials of the building (plain standard materials with photo pictures; low tier: colour only) ---------- */
    var TC = {};
    function tex(name, data) {
      var k = name + (data ? ':d' : ''); if (TC[k]) return TC[k];
      var t = new R.TextureLoader().load(L.texBase + name + '.jpg', function () { L.dirty(); });
      t.wrapS = t.wrapT = R.RepeatWrapping; t.anisotropy = q.maxAniso || q.aniso; if (!data) t.colorSpace = R.SRGBColorSpace; return (TC[k] = t);
    }
    var MC = {};
    B.mat = {
      tile: function () { return MC.tile || (MC.tile = new R.MeshStandardMaterial({ map: tex('tile_d'), normalMap: detail >= 1 ? tex('tile_n', true) : null, normalScale: new R.Vector2(0.8, 0.8), color: 0xf1ece4, roughness: 0.34, metalness: 0, envMapIntensity: 0.7 })); },
      brick: function () { return MC.brick || (MC.brick = new R.MeshStandardMaterial({ map: tex('brick_d'), normalMap: detail >= 1 ? tex('brick_n', true) : null, normalScale: new R.Vector2(1, 1), color: 0xf4e8dc, roughness: 0.9, metalness: 0, envMapIntensity: 0.5 })); },
      carton: function () { return MC.carton || (MC.carton = L.mat.wall({ key: 'carton', tint: 0xbf9f72 })); },
      bag: function () { return MC.bag || (MC.bag = L.mat.wall({ key: 'bag', tint: 0xc4b292 })); }
    };

    /* ---------- the frame ---------- */
    B.frame = function (c) {
      c = c || {}; var xs = c.xs || [-2, 2], zs = c.zs || [-2, 2], lv = c.levels || [3], g0 = c.ground == null ? 0.1 : c.ground, cw = c.col || 0.3, bw = (c.beam || [0.3, 0.5])[0], bd = (c.beam || [0.3, 0.5])[1], ts = c.slab || 0.15;
      var F = { group: new R.Group(), slabs: {}, beams: [], cols: [], recs: [] }, h = cw / 2, hb = bw / 2, seed = 11, k = detail === 0 ? 2.5 : 1; /* coarser grids on the low tier */
      F.mat = L.mat.concrete({ key: c.key || 'frame', seed: 1.3 });
      /* field: a stronger squeeze and pull tone for members seen from a building's distance (the library's tone is made for a
         member filling the view). Only this frame's own material: a variant, the library's materials are untouched. */
      if (c.field) B.strong(F.mat, c.field);
      if (c.coarse) k *= c.coarse;
      /* cut (optional): a section plane z = cut; members wholly in front of it are left out, members across it end on it and
         get a cut face (rec.cut, a flat grid in the plane, material F.cutMat) that can show the field like the member */
      var CZ = c.cut == null ? null : c.cut;
      if (CZ != null) { F.cutMat = L.mat.cutface({ key: (c.key || 'frame') + '-cut', seed: 2.1 }); if (c.field) B.strong(F.cutMat, c.field); }
      function add(geo, rec) { var m = L.mesh(geo, F.mat); F.group.add(m); rec.mesh = m; m.userData.rec = rec; F.recs.push(rec); return rec; }
      var block0 = function (x0, x1, y0, y1, z0, z1, o) {
        if (CZ == null || z1 <= CZ) return L.geo.block(x0, x1, y0, y1, z0, z1, o);
        if (z0 >= CZ) return null;
        var g = L.geo.block(x0, x1, y0, y1, z0, CZ, o); g.userData.cutRect = [x0, x1, y0, y1]; return g;
      };
      var addB = function (x0, x1, y0, y1, z0, z1, o, rec) {
        var g = block0(x0, x1, y0, y1, z0, z1, o); if (!g) return null; add(g, rec);
        if (g.userData.cutRect) { var cf = B.cutQuad(x0, x1, y0, y1, CZ, 0.25 * k); var cm = L.mesh(cf, F.cutMat); F.group.add(cm); rec.cut = cm; cm.userData.rec = rec; }
        return rec;
      };
      /* columns: each storey from the floor below to the soffit of the beams above */
      var floors = [g0].concat(lv);
      for (var s = 0; s < lv.length; s++) xs.forEach(function (x) { zs.forEach(function (z) {
        var y0 = floors[s], y1 = lv[s] - bd, r = addB(x - h, x + h, y0, y1, z - h, z + h, { seed: seed++, cell: 0.1 * k }, { kind: 'col', x: x, z: z, y0: y0, y1: y1, storey: s }); if (r) F.cols.push(r);
      }); });
      /* beams on every grid line at every level (top flush with the slab top), between the column faces */
      lv.forEach(function (y) {
        zs.forEach(function (z) { for (var i = 0; i + 1 < xs.length; i++) { var r = addB(xs[i] + h, xs[i + 1] - h, y - bd, y - ts, z - hb, z + hb, { seed: seed++, cell: 0.12 * k }, { kind: 'beam', level: y, axis: 'x', at: z, a0: xs[i], a1: xs[i + 1] }); if (r) F.beams.push(r); } });
        xs.forEach(function (x) { for (var j = 0; j + 1 < zs.length; j++) { var r = addB(x - hb, x + hb, y - bd, y - ts, zs[j] + h, zs[j + 1] - h, { seed: seed++, cell: 0.12 * k }, { kind: 'beam', level: y, axis: 'z', at: x, a0: zs[j], a1: zs[j + 1] }); if (r) F.beams.push(r); } });
        /* one slab panel per bay, to the outer faces of the edge beams */
        F.slabs[y] = [];
        for (var i = 0; i + 1 < xs.length; i++) {
          var x0 = xs[i] - (i === 0 ? hb : 0), x1 = xs[i + 1] + (i + 2 === xs.length ? hb : 0);
          var r = addB(x0, x1, y - ts, y, zs[0] - hb, zs[zs.length - 1] + hb, { seed: seed++, cell: 0.2 * Math.min(k, c.coarse ? 3 : 1.5) }, { kind: 'slab', level: y, bay: i, x0: xs[i], x1: xs[i + 1] }); if (r) F.slabs[y].push(r);
        }
      });
      /* ground floor slab on its blinding, a little proud of the soil */
      var gs = addB(xs[0] - h - 0.25, xs[xs.length - 1] + h + 0.25, g0 - 0.15, g0, zs[0] - h - 0.25, zs[zs.length - 1] + h + 0.25, { seed: seed++, cell: 0.25 * k }, { kind: 'ground' }); F.groundSlab = gs;
      F.member = function (m) { return m.userData.rec; };
      F.bend = function (fn, list) { list.forEach(function (r) { bendMesh(r.mesh || r, fn); }); L.moved(); };
      return F;
    };

    /* ---------- added with "Applying loads" (scene 7): section cut, footings, cut ground, pressure bulb ---------- */
    /* the squeeze and pull tone of one material, CAPPED (lead review 28 Nov 09:50Z: a loaded member reads as grey concrete
       first, the tint 15 to 25 percent at full load, never a fill): slate at most 24 percent, ochre 20 percent. k is kept for the
       callers (1 to 1.9) and no longer scales the tone (re-check 10:10Z: scaling put it under 15 percent). The frame's `field` option uses it. */
    /* cap (optional, default 0.24): only for a sawn face standing in shade that IS the subject of its step (the inside forces) */
    B.strong = function (mat, k, cap) {
      if (!mat || mat.userData.fieldK) return mat;
      var k0 = mat.customProgramCacheKey, ob = mat.onBeforeCompile, fk = (cap || 0.24) / 0.24; mat.userData.fieldK = fk; void k; /* one level for all: 24 / 20 percent at full load */
      mat.onBeforeCompile = function (sh) { ob.call(this, sh); sh.fragmentShader = sh.fragmentShader.replace('fa * (fS < 0.0 ? 0.5 : 0.42)', 'fa * (fS < 0.0 ? ' + (0.24 * fk).toFixed(3) + ' : ' + (0.2 * fk).toFixed(3) + ')'); };
      mat.customProgramCacheKey = function () { return k0.call(this) + '-c' + fk; };
      return mat;
    };
    /* a flat grid in the plane z (facing +z), x0..x1 by y0..y1, cells about `cell` m: the cut face of a member */
    B.cutQuad = function (x0, x1, y0, y1, z, cell) {
      cell = cell || 0.25; var nx = Math.max(1, Math.round((x1 - x0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell));
      var g = new R.PlaneGeometry(x1 - x0, y1 - y0, nx, ny); g.translate((x0 + x1) / 2, (y0 + y1) / 2, z + 0.0008); L.geo.keepRest(g); return g;
    };
    /* an isolated pad footing (image39: 1500 x 1500 x 450, its top 1.20 m below ground less the pad, on 100 blinding) with the
       column neck up to the ground floor slab.  var Ft = L.bldg.footing({ x, z, b: 1.5, t: 0.45, base: -1.2, blind: 0.1, col: 0.3,
       top: underside of the ground floor slab, cut, mat, cutMat, coarse })   Ft.group  Ft.pad Ft.neck (recs { mesh, cut })  Ft.blind (Mesh)
       Ft.sink(d) moves the pad, the neck and the blinding down d metres (a settling pad; the column above is the scene's to move) */
    B.footing = function (c) {
      var b = c.b || 1.5, t = c.t || 0.45, base = c.base == null ? -1.2 : c.base, bl = c.blind == null ? 0.1 : c.blind, cw = c.col || 0.3, top = c.top == null ? -0.05 : c.top, CZ = c.cut == null ? null : c.cut;
      var g = new R.Group(), mat = c.mat || L.mat.concrete({ key: 'footing', seed: 2.7 }), cm = c.cutMat || (CZ != null ? L.mat.cutface({ key: 'footing-cut', seed: 2.3 }) : null), kk = c.coarse || 1, Ft = { group: g };
      function part(x0, x1, y0, y1, z0, z1, m, cmat, o) {
        var z1c = CZ != null ? Math.min(z1, CZ) : z1, geo = L.geo.block(x0, x1, y0, y1, z0, z1c, o), mesh = L.mesh(geo, m), rec = { mesh: mesh, y0: y0, y1: y1 }; g.add(mesh); mesh.userData.rec = rec;
        if (CZ != null && z1 > CZ) { var cq = L.mesh(B.cutQuad(x0, x1, y0, y1, CZ, 0.2 * kk), cmat); g.add(cq); rec.cut = cq; cq.userData.rec = rec; }
        return rec;
      }
      var x = c.x, z = c.z, yb = base + bl;
      Ft.pad = part(x - b / 2, x + b / 2, yb, yb + t, z - b / 2, z + b / 2, mat, cm, { seed: 31 + x * 3 + z, cell: 0.15 * kk });
      Ft.neck = part(x - cw / 2, x + cw / 2, yb + t, top, z - cw / 2, z + cw / 2, mat, cm, { seed: 37 + x * 3 + z, cell: 0.12 * kk });
      /* blinding: lean concrete, a little wider than the pad, rough top */
      var bm = W.mat.soil('blinding'), z1b = CZ != null ? Math.min(z + b / 2 + 0.05, CZ) : z + b / 2 + 0.05;
      Ft.blind = L.mesh(L.geo.block(x - b / 2 - 0.05, x + b / 2 + 0.05, base, yb, z - b / 2 - 0.05, z1b, { seed: 41 + x, cell: 0.2 * kk, chips: 0 }), bm); g.add(Ft.blind);
      /* a compacted gravel bed under the blinding (as on site, 29 Nov owner references): 150 mm of crushed stone, a touch wider */
      var gv = c.gravel == null ? 0.15 : c.gravel, z1g = CZ != null ? Math.min(z + b / 2 + 0.1, CZ) : z + b / 2 + 0.1;
      if (gv > 0) { Ft.gravel = L.mesh(L.geo.block(x - b / 2 - 0.1, x + b / 2 + 0.1, base - gv, base, z - b / 2 - 0.1, z1g, { seed: 43 + x, cell: 0.08 * kk, chips: 0, amp: 0.0015 }), W.mat.soil('gravel')); g.add(Ft.gravel); }
      Ft.rect = [x - b / 2 - (gv > 0 ? 0.1 : 0.05), x + b / 2 + (gv > 0 ? 0.1 : 0.05), base - gv, yb + t, x - cw / 2, x + cw / 2, top]; /* in the cut plane: gravel, blinding and pad outline, then the neck */
      Ft.rect.holes = [[x - b / 2 - 0.1, x + b / 2 + 0.1, base - gv, base], [x - b / 2 - 0.05, x + b / 2 + 0.05, base, yb], [x - b / 2, x + b / 2, yb, yb + t], [x - cw / 2, x + cw / 2, yb + t, 0.01]].filter(function (h) { return h[3] > h[2]; });
      Ft.sink = function (d) { g.position.y = -d; return Ft; };
      return Ft;
    };
    /* the ground with its front cut open (a section plane z = cut): the soil top behind the plane and the layered cut face, left
       open where footings stand in the plane.  var Sc = L.bldg.soilCut({ x0, x1, z0, cut, y: 0, depth: 3.2, pads: [Ft.rect..] })
       Sc.top (Mesh, site soil)  Sc.face (Mesh, W.mat.strata)  Sc.mat (the strata material: uPad settles one pad, see v3world)
       Sc.heave(x, w, h) lifts the ground top beside a pad that sinks (h metres at most, 0 = flat) */
    B.soilCut = function (c) {
      var y = c.y || 0, D = c.depth || 3.2, CZ = c.cut, pads = c.pads || [], g = new R.Group(), Sc = { group: g };
      Sc.top = L.mesh(W.patch(c.x0, c.x1, c.z0, CZ, y, { cell: c.cell || 0.5, amp: 0.02, seed: c.seed || 5 }), W.mat.soil('site'), true); Sc.top.receiveShadow = true; g.add(Sc.top);
      var tp = Sc.top.geometry.attributes.position; Sc.top0 = Float32Array.from(tp.array);
      /* the cut face: a grid on breakpoints at every pad outline; cells inside a pad, its blinding or its neck stay open */
      var xb = [c.x0, c.x1], yb = [y - D, y], hole = [];
      /* a footing may give its exact outline as several boxes (gravel, blinding, pad, neck): the face then hugs each one, with no open strip beside the pad */
      pads.forEach(function (r) { if (r.holes) { r.holes.forEach(function (h) { xb.push(h[0], h[1]); yb.push(h[2], h[3]); hole.push(h); }); return; } xb.push(r[0], r[1], r[4], r[5]); yb.push(r[2], r[3]); hole.push([r[0], r[1], r[2], r[3]], [r[4], r[5], r[3], y + 0.01]); });
      function fill(a, step) { a.sort(function (p, q) { return p - q; }); var o = [a[0]]; for (var i = 1; i < a.length; i++) { var p = o[o.length - 1], d = a[i] - p; if (d < 1e-4) continue; var n = Math.ceil(d / step); for (var j = 1; j <= n; j++) o.push(p + d * j / n); } return o; }
      xb = fill(xb, 0.12); yb = fill(yb, 0.1); /* fine: the face is dug soil with relief (29 Nov) */
      var pos = [], idx = [], nx = xb.length;
      /* the dug face lies a little back into the ground in lumps and bucket scrapes, flat within 15 cm of every pad, its blinding and its neck (no gap there) */
      function edgeDist(x, yy) { var d = 9; hole.forEach(function (h) { var dx = Math.max(h[0] - x, 0, x - h[1]), dy = Math.max(h[2] - yy, 0, yy - h[3]); d = Math.min(d, Math.hypot(dx, dy)); }); return d; }
      for (var j = 0; j < yb.length; j++) for (var i = 0; i < nx; i++) { var X0 = xb[i], Y0 = yb[j], nz = W.noise;
        var rr = (nz(X0 * 1.3, Y0 * 1.3, 0.5, 41, 4) - 0.4) * 0.9 + (nz(X0 * 5, Y0 * 5, 1.5, 44, 3) - 0.5) * 0.35 + Math.abs(Math.sin(X0 * 9 + nz(X0 * 0.6, Y0 * 0.4, 2.5, 48, 2) * 9)) * 0.25;
        var kk = Math.min(1, edgeDist(X0, Y0) / 0.15) * Math.min(1, Math.max(0, y - Y0) / 0.12) * Math.min(1, Math.max(0, Y0 - (y - D)) / 0.1);
        pos.push(X0, Y0, CZ - Math.max(0, rr) * 0.045 * kk); }
      for (var jj = 0; jj + 1 < yb.length; jj++) for (var ii = 0; ii + 1 < nx; ii++) {
        var cx = (xb[ii] + xb[ii + 1]) / 2, cy = (yb[jj] + yb[jj + 1]) / 2, open = hole.some(function (h) { return cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3]; });
        if (open) continue; var q0 = jj * nx + ii; idx.push(q0, q0 + 1, q0 + nx + 1, q0, q0 + nx + 1, q0 + nx);
      }
      var fg = new R.BufferGeometry(); fg.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); fg.setIndex(idx); fg.computeVertexNormals();
      Sc.mat = L.mat.soilLook ? L.mat.soilLook(W.mat.strata({ key: c.key || 'cut', top: y })) : W.mat.strata({ key: c.key || 'cut', top: y }); if (L.mat.soilGround) L.mat.soilGround(); Sc.face = new R.Mesh(fg, Sc.mat); Sc.face.receiveShadow = true; g.add(Sc.face);
      Sc.heave = function (x, w, hh) {
        for (var i = 0; i < tp.count; i++) { var px = Sc.top0[3 * i], pz = Sc.top0[3 * i + 2], dx = Math.abs(px - x) - w, r = Math.hypot(Math.max(0, dx), Math.max(0, Math.abs(pz - (c.padZ || 0)) - w));
          var k = hh && dx > -0.05 ? Math.exp(-Math.pow((r - 0.5) / 0.45, 2)) * (Math.abs(px - x) < w + 0.05 && Math.abs(pz - (c.padZ || 0)) < w + 0.05 ? 0 : 1) : 0; tp.setY(i, Sc.top0[3 * i + 1] + hh * k); }
        tp.needsUpdate = true; Sc.top.geometry.computeVertexNormals(); L.moved();
      };
      return Sc;
    };
    /* the pressure bulb under a pad, drawn on the cut face: the squeeze tone, strongest under the pad, fading with depth and
       to the sides (the bulb of image100's soil pressure).  var Bu = L.bldg.bulb({ x, y: underside of the pad, b: pad width, z })
       Bu.set(a, k)  a 0 to 1 how strongly it shows, k 0.5 to 1.5 how deep it reaches (grows with the pressure) */
    var BULB = null;
    function bulbTex() {
      if (BULB) return BULB;
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; var x = cv.getContext('2d'), im = x.createImageData(256, 256);
      for (var j = 0; j < 256; j++) for (var i = 0; i < 256; i++) {
        var dx = (i - 127.5) / 128 / 0.42, dy = j / 256 / 0.5, dxp = Math.max(0, Math.abs(dx) - 0.55 * Math.exp(-dy * 2)), r = Math.sqrt(dxp * dxp + dy * dy), s2 = Math.exp(-r * r * 1.6);
        var ring = Math.abs(((s2 * 4 + 0.5) % 1) - 0.5) < 0.035 && s2 > 0.12 ? 0.35 : 0, a = Math.min(1, s2 * 0.62 + ring * s2), k = 4 * (j * 256 + i);
        im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.round(255 * a);
      }
      x.putImageData(im, 0, 0); BULB = new R.CanvasTexture(cv); BULB.colorSpace = R.SRGBColorSpace; return BULB;
    }
    B.bulb = function (c) {
      var b = c.b || 1.6, w = b * 2.4, h = b * 3.0, geo = new R.PlaneGeometry(w, h); geo.translate(0, -h / 2, 0);
      var m = new R.MeshBasicMaterial({ map: bulbTex(), color: L.TONE.squeeze.clone().multiplyScalar(0.9), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
      var mesh = new R.Mesh(geo, m); mesh.position.set(c.x, c.y, c.z + 0.004); mesh.renderOrder = 3; mesh.visible = false;
      mesh.set = function (a, k) { k = k == null ? 1 : k; m.opacity = Math.min(1, a); mesh.scale.set(0.75 + 0.25 * k, k, 1); mesh.visible = a > 0.004; return mesh; };
      return mesh;
    };

    /* ---------- added after the lead's review of "Loads" (28 Nov): site context and arrows that read in any light ---------- */
    /* the site around an outdoor scene, quiet and far: ground to the horizon (fading into the sky's haze), the site hoarding of
       profiled sheets on timber posts behind and beside the work, a few gravel patches and soil heaps.  L.bldg.site(scene, { x0, x1, z0, z1 (the hoarding's rectangle; its front side stays open), y, haze })
       hole: [x0, x1, z0, z1] left open in the far ground (an excavation); returns a Group (already added); sets scene.fog to the haze (sky colour) from 45 m to 230 m. */
    /* BACKGROUNDS round (owner, 28 Nov 15:35Z: "work on backgrounds"): the flat plain to a pale sky is gone. Every outdoor
       scene now stands in lib/site.js's site, as Column and Isolated footing do: the horizon PHOTOGRAPH (Kloofendal, the same
       capture as the sky light), a 72 m square of corrugated hoarding with a gate, two heaps, and outside it a strip of veld
       fading into the photo. Under the scene's own ground a square of the same soil runs out to the hoarding (no flat band
       where they meet). site.js comes after the first frame; until it is in, the blurred sky light shows. No fog. */
    B.site = function (scene, c) {
      c = c || {}; var g = new R.Group(), y = c.y || 0, rr = W.rng(c.seed || 21), r = c.r || 36;
      var sh = new R.Shape(); sh.moveTo(-r, -r); sh.lineTo(r, -r); sh.lineTo(r, r); sh.lineTo(-r, r); sh.lineTo(-r, -r);
      if (c.hole) { var hp = new R.Path(), H = c.hole; hp.moveTo(H[0], -H[2]); hp.lineTo(H[1], -H[2]); hp.lineTo(H[1], -H[3]); hp.lineTo(H[0], -H[3]); hp.lineTo(H[0], -H[2]); sh.holes.push(hp); }
      var far = new R.Mesh(new R.ShapeGeometry(sh, 8).rotateX(-Math.PI / 2), W.mat.soil('site')); far.position.y = y - 0.03; far.receiveShadow = false; g.add(far);
      if (scene.fog) scene.fog = null;
      /* variation in the ground: gravel patches away from the work (the heaps come with the site) */
      (c.patches || [[-14, 8], [11, 6], [-9, -15], [15, -12]]).forEach(function (p, i) {
        var m = L.mesh(W.patch(p[0] - 2.5 - rr() * 2, p[0] + 2.5 + rr() * 2, p[1] - 1.5 - rr(), p[1] + 1.5 + rr(), y + 0.012, { cell: 0.5, amp: 0.02, seed: 30 + i }), W.mat.soil('gravel'), true); m.receiveShadow = true; g.add(m);
      });
      var dead = false, ctxSite = null, heaps = c.heaps || [[-18, -14], [19, -16]];
      function put() { if (dead || ctxSite) return; Lib.site(L); ctxSite = L.site.context({ scene: scene }, { r: r, heaps: heaps }); ctxSite.group.position.y = y; g.add(ctxSite.group); if (L.moved) L.moved(); }
      /* the shell's gate (ctx.ready) waits for the loading manager: count site.js as one file, so the step opens with the
         horizon in (as Column's does), never a sky that turns into a photo a moment later */
      if (Lib.site) put(); else { var LM = R.DefaultLoadingManager, U = BASE + 'site.js'; LM.itemStart(U);
        siteLib().then(put).catch(function (e) { console.error(e); }).then(function () { LM.itemEnd(U); }); }
      g.userData.dispose = function () { dead = true; if (ctxSite) ctxSite.dispose(); };
      scene.add(g); return g;
    };
    /* an arrow that keeps its contrast in any light: a light core with a dark edge (the materials, for scenes that build their own) */
    var ARM = null;
    function arrowMats() {
      if (ARM) return ARM;
      ARM = { core: new R.MeshBasicMaterial({ color: 0xf2efe8, transparent: true, toneMapped: false, depthWrite: false }), edge: new R.MeshBasicMaterial({ color: 0x14171b, transparent: true, side: R.BackSide, toneMapped: false, depthWrite: false }) };
      return ARM;
    }
    B.arrow = function (c) { return L.force.arrow(c); }; /* the one calm arrow (lib/force.js): thin, light core, fine dark edge */
    B.arrowMats = arrowMats;

    /* ---------- finishes: screed then tiles, strips along x ---------- */
    B.finishes = function (c) {
      var sc = c.screed == null ? 0.04 : c.screed, tt = c.tile == null ? 0.012 : c.tile, y = c.y, x0 = c.x0, x1 = c.x1, z0 = c.z0, z1 = c.z1, nz = Math.max(4, Math.round((z1 - z0) / 0.3));
      var g = new R.Group(), TW = 0.45, rows = Math.ceil((x1 - x0) / TW - 1e-6), sw = (x1 - x0) / Math.ceil((x1 - x0) / 0.15);
      /* screed: thin strips (one geometry, revealed by draw range) */
      var As = arrays(), ns = Math.round((x1 - x0) / sw), per = 0;
      for (var i = 0; i < ns; i++) { var a = x0 + i * sw; B.box(As, a, a + sw, y, y + sc, z0, z1, 1, [0, 0], [1, 1, nz]); if (!per) per = As.idx.length; }
      var gs = B.geom(As); L.geo.keepRest(gs); var ms = L.mesh(gs, L.mat.concrete({ key: 'screed', face: 'smooth', tone: 0.86, seed: 4.2 })); ms.castShadow = false; g.add(ms);
      /* tiles: rows 450 wide; the picture holds 6 x 6 tiles of 450 with the grout on its edges, laid from the corner (x0, z0) */
      var At = arrays(), pt = 0;
      for (var r = 0; r < rows; r++) { var b0 = x0 + r * TW, b1 = Math.min(x1, b0 + TW); B.box(At, b0, b1, y + sc, y + sc + tt, z0, z1, 2.7, [-x0 / 2.7, -z0 / 2.7], [1, 1, nz]); if (!pt) pt = At.idx.length; }
      var gt = B.geom(At), mt = new R.Mesh(gt, B.mat.tile()); mt.receiveShadow = true; g.add(mt);
      var Fi = { group: g, screed: ms, tiles: mt, rows: rows, u: -1 };
      Fi.lay = function (u) {
        u = u < 0 ? 0 : u > 1 ? 1 : u; if (u === Fi.u) return Fi; Fi.u = u;
        var us = Math.min(1, u / 0.45), ut = Math.max(0, (u - 0.45) / 0.55), kS = Math.ceil(us * ns - 1e-6), kT = Math.ceil(ut * rows - 1e-6);
        gs.setDrawRange(0, kS * per); ms.visible = kS > 0; gt.setDrawRange(0, kT * pt); mt.visible = kT > 0; L.moved(); return Fi;
      };
      Fi.top = function () { return y + (Fi.u > 0.45 ? sc + tt : Fi.u > 0 ? sc : 0); };
      Fi.bend = function (fn) { bendMesh(ms, fn); bendMesh(mt, fn); };
      Fi.lay(0); return Fi;
    };

    /* ---------- brick wall: 80 mm courses (the picture holds 16 courses: 1.28 m), rises course by course ---------- */
    B.wall = function (c) {
      var t = c.t || 0.23, H = c.h, y0 = c.y0, CO = 0.08, N = Math.floor(H / CO + 1e-6), nx = Math.max(4, Math.round((c.x1 - c.x0) / 0.25));
      var A = arrays(); B.box(A, c.x0, c.x1, y0, y0 + H, c.z - t / 2, c.z + t / 2, 1.28, [0, 0], [nx, N, 2]);
      var g = B.geom(A), base = Float32Array.from(g.attributes.position.array);
      /* the picture's bed joints sit at v = -0.005 (+ k / 16): set v so a joint lies at the wall's foot */
      var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) { var ny = g.attributes.normal.getY(i); if (Math.abs(ny) < 0.5) uv.setY(i, (base[3 * i + 1] - y0) / 1.28 - 0.005); }
      var m = new R.Mesh(g, B.mat.brick()); m.castShadow = true; m.receiveShadow = true;
      var Wa = { mesh: m, courses: N, u: -1, fn: null };
      function shape() {
        var k = Math.round(Wa.u * N), top = y0 + k * CO, p = g.attributes.position;
        for (var i = 0; i < p.count; i++) { var x = base[3 * i], yy = Math.min(base[3 * i + 1], top), z = base[3 * i + 2]; p.setXYZ(i, x, yy - (Wa.fn ? Wa.fn(x, z) : 0), z); }
        p.needsUpdate = true; g.computeBoundingSphere(); m.visible = k > 0;
      }
      Wa.build = function (u) { u = u < 0 ? 0 : u > 1 ? 1 : u; var k = Math.round(u * N); if (Wa.k === k && Wa.u >= 0) return Wa; Wa.k = k; Wa.u = u; shape(); L.moved(); return Wa; };
      Wa.bend = function (fn) { Wa.fn = fn; shape(); };
      Wa.build(0); return Wa;
    };

    /* ---------- materials waiting on site ---------- */
    /* loose bricks stacked in a crossed pattern; each brick shows one brick of the picture */
    B.bricks = function (c) {
      c = c || {}; var nx = c.nx || 4, nz = c.nz || 4, ny = c.ny || 8, bl = 0.22, bt = 0.105, bh = 0.07, A = arrays();
      B.box(A, -bl / 2, bl / 2, 0, bh, -bt / 2, bt / 2, 1, [0, 0], [1, 1, 1]);
      /* squeeze every face's uv into one brick of the picture: u 0.207 to 0.373, v 0.131 to 0.171 */
      var g = B.geom(A), uv = g.attributes.uv, p = g.attributes.position;
      for (var i = 0; i < uv.count; i++) { var nn = g.attributes.normal, ax = Math.abs(nn.getX(i)) > 0.5 ? 0 : Math.abs(nn.getY(i)) > 0.5 ? 1 : 2;
        var a = ax === 0 ? (p.getZ(i) + bt / 2) / bt : (p.getX(i) + bl / 2) / bl, b = ax === 1 ? (p.getZ(i) + bt / 2) / bt : p.getY(i) / bh;
        uv.setXY(i, 0.207 + 0.166 * a, 0.131 + 0.04 * b); }
      var n = nx * nz * ny, im = new R.InstancedMesh(g, B.mat.brick(), n), M = new R.Matrix4(), Q = new R.Quaternion(), S1 = V(1, 1, 1), P = V(0, 0, 0), k = 0, rr = W.rng(c.seed || 5);
      /* even layers: bricks along x, nx across and nz deep; odd layers turned 90 degrees over the same footprint (nz even) */
      for (var y = 0; y < ny; y++) for (var id = 0; id < nx * nz; id++) {
        var odd = y % 2, px, pz;
        if (!odd) { px = (Math.floor(id / nz) - (nx - 1) / 2) * 0.232; pz = (id % nz - (nz - 1) / 2) * 0.117; }
        else { px = (id % (2 * nx) - (2 * nx - 1) / 2) * 0.116; pz = (Math.floor(id / (2 * nx)) - (nz / 2 - 1) / 2) * 0.234; }
        Q.setFromAxisAngle(V(0, 1, 0), (odd ? Math.PI / 2 : 0) + (rr() - 0.5) * 0.05); P.set(px + (rr() - 0.5) * 0.008, y * (bh + 0.002), pz + (rr() - 0.5) * 0.008); M.compose(P, Q, S1); im.setMatrixAt(k++, M);
      }
      im.count = k; im.castShadow = true; im.receiveShadow = true; var gr = new R.Group(); gr.add(im); gr.userData.size = [nx * 0.232, ny * 0.072, nz * 0.117]; return gr;
    };
    function pallet(g, w, d) {
      var wood = L.mat.wood({ key: 'pallet', tint: 0xa89676 });
      [-1, 0, 1].forEach(function (k) { var b = L.mesh(new R.BoxGeometry(w, 0.1, 0.09), wood); b.position.set(0, 0.05, k * (d / 2 - 0.045)); g.add(b); });
      for (var i = 0; i < 7; i++) { var tb = L.mesh(new R.BoxGeometry(0.1, 0.022, d), wood); tb.position.set(-w / 2 + 0.05 + i * (w - 0.1) / 6, 0.111, 0); g.add(tb); }
      return 0.122;
    }
    /* tile cartons (each holds about 1.4 m2 of 450 tiles: 465 x 465 x 75 mm) on a pallet */
    B.cartons = function (c) {
      c = c || {}; var g = new R.Group(), y = pallet(g, 1.0, 1.0), n = c.n || 8, geo = L.geo.rounded(0.465, 0.075, 0.465, 0.006, 1), m = B.mat.carton();
      for (var i = 0; i < n; i++) { var b = L.mesh(geo, m); b.position.set((i % 2 ? 0.24 : -0.24) + Math.sin(i * 3.1) * 0.006, y + 0.0375 + Math.floor(i / 4) * 0.077 + 0, ((i >> 1) % 2 ? 0.24 : -0.24) + Math.cos(i * 1.7) * 0.006); b.rotation.y = Math.sin(i * 5.3) * 0.02; g.add(b); }
      return g;
    };
    /* cement bags (50 kg, about 580 x 390 x 120) on a pallet, crossed layers */
    B.bags = function (c) {
      c = c || {}; var g = new R.Group(), y = pallet(g, 1.2, 1.0), n = c.n || 8, geo = L.geo.rounded(0.56, 0.12, 0.38, 0.05, 3), m = B.mat.bag();
      for (var i = 0; i < n; i++) { var ly = Math.floor(i / 2), b = L.mesh(geo, m); b.position.set((i % 2 ? 0.29 : -0.29) + Math.sin(ly * 7 + i) * 0.012, y + 0.06 + ly * 0.115, Math.cos(ly * 5 + i) * 0.03 + (ly % 2 ? 0.08 : -0.08)); b.rotation.y = Math.sin(ly * 3 + i) * 0.05; g.add(b); }
      return g;
    };
    /* grey brown site soil around the building */
    B.ground = function (c) { var m = L.mesh(W.patch(c.x0, c.x1, c.z0, c.z1, c.y || 0, { cell: c.cell || 0.6, amp: 0.025, seed: c.seed || 3 }), W.mat.soil('site'), true); m.receiveShadow = true; return m; };

    /* ---------- people and furniture that can fade (a time lapse) ---------- */
    function own(g) {
      g.traverse(function (o) { if (o.isMesh) { o.material = [].concat(o.material).map(function (m) { var k = m.clone(); k.userData.op = m.opacity; return k; }); if (o.material.length === 1) o.material = o.material[0]; } });
      g.userData.fade = 1; return g;
    }
    B.person = function (kind, pose) { return W.person(kind, pose).then(own); };
    B.furniture = function (kind) { return W.furniture(kind).then(own); };
    /* the meshes and materials are listed once (not walked on every call); a slow PC fades in steps of 1/8 */
    B.fade = function (g, a) {
      a = a < 0 ? 0 : a > 1 ? 1 : a; if (detail === 0) a = Math.round(a * 8) / 8;
      if (g.userData.fade === a) return g; g.userData.fade = a; g.visible = a > 0.01; if (!g.visible) return g;
      var F = g.userData.fadeList; if (!F) { F = g.userData.fadeList = { meshes: [], mats: [] }; g.traverse(function (o) { if (o.isMesh) { F.meshes.push(o); [].concat(o.material).forEach(function (m) { if (F.mats.indexOf(m) < 0) F.mats.push(m); }); } }); }
      var tr = a < 0.999, sh = a > 0.6, dw = a > 0.5;
      for (var i = 0; i < F.meshes.length; i++) F.meshes[i].castShadow = sh;
      for (var j = 0; j < F.mats.length; j++) { var m = F.mats[j]; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = (m.userData.op == null ? 1 : m.userData.op) * a; m.depthWrite = dw; }
      return g;
    };

    /* ---------- the mark on a part that is wrong ---------- */
    B.mark = function (obj, pad) {
      var box = obj.isBox3 ? obj.clone() : new R.Box3().setFromObject(obj); box.expandByScalar(pad == null ? 0.04 : pad);
      var s = box.getSize(V()), c = box.getCenter(V()), g = new R.Group(); g.position.copy(c);
      var eg = new R.EdgesGeometry(new R.BoxGeometry(s.x, s.y, s.z)), lm = new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0, depthTest: false });
      var ln = new R.LineSegments(eg, lm); ln.computeLineDistances(); ln.renderOrder = 9;
      var sk = new R.Mesh(new R.BoxGeometry(s.x, s.y, s.z), new R.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); sk.renderOrder = 7;
      g.add(sk, ln); g.visible = false;
      g.pulse = function (a) { a = a < 0 ? 0 : a > 1 ? 1 : a; g.visible = a > 0.01; lm.opacity = 0.9 * a; sk.material.opacity = 0.16 * a; return g; };
      return g;
    };
    return L;
  };
  /* the folder of the library's pictures (lib/tex/), from this file's own address */
  var me = (function () { var s = typeof document !== 'undefined' && document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'lib/'; })();
  var inner = Lib.bldg; Lib.bldg = function (L) { if (!L.texBase) L.texBase = me + 'tex/'; return inner(L); };
})(typeof window !== 'undefined' ? window : globalThis);

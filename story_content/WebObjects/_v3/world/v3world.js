/* v3world.js: BDCBD501 v3 shared realism library (WORLD track). API and assets: see README.md beside this file.
   Real people (Microsoft Rocketbox, MIT) and furniture (Poly Haven, CC0) at true scale, CC0 photo textures (Poly Haven),
   site soil, soil strata, excavation, imperfect cast concrete, rusty ribbed steel, cracks, spalling and rubble.
   Uses the PAGE's own three (window.__V3_THREE, or window.__eng.R in the labs): never a second copy.
   Standalone: window.V3WorldFor(THREE, { base, dirty }) or the ES build v3world.esm.js. */
(function (window) {
  'use strict';
  var doc = typeof document !== 'undefined' ? document : null;
  var BASE = (function () { var s = doc && doc.currentScript; return s && s.src ? s.src.replace(/world\/[^\/]*$/, '') : '../_v3/'; })();

  function make(R, opts) {
    opts = opts || {};
    if (!R || !R.MeshStandardMaterial) throw new Error('V3W: no THREE namespace (set window.__V3_THREE before v3world.js, or call V3WorldFor(THREE))');
    var base = opts.base || BASE, W = { THREE: R, base: base, version: '3.0', mat: {} };
    function dirty() { try { if (opts.dirty) opts.dirty(); else if (window.__eng && window.__eng.lab) window.__eng.lab.dirty = true; } catch (e) { /* no lab */ } }
    W.dirty = dirty;
    var V = function (x, y, z) { return new R.Vector3(x, y, z); };

    // ---------- seeded random and noise (deterministic: the same seed gives the same world on every rebuild)
    function rng(seed) { var a = (seed >>> 0) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function h3(x, y, z, s) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + (s || 0) * 19.19) * 43758.5453; return h - Math.floor(h); }
    function n3(x, y, z, s) {
      var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
      function L(a, b, t) { return a + (b - a) * t; }
      return L(L(L(h3(xi, yi, zi, s), h3(xi + 1, yi, zi, s), fx), L(h3(xi, yi + 1, zi, s), h3(xi + 1, yi + 1, zi, s), fx), fy),
        L(L(h3(xi, yi, zi + 1, s), h3(xi + 1, yi, zi + 1, s), fx), L(h3(xi, yi + 1, zi + 1, s), h3(xi + 1, yi + 1, zi + 1, s), fx), fy), fz);
    }
    function fbm(x, y, z, s, oct) { var t = 0, a = 0.5, n = 0; for (var o = 0; o < (oct || 3); o++) { t += a * n3(x, y, z, s + o * 7); n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return t / n; }
    W.rng = rng; W.noise = fbm;

    // ---------- textures (_v3/tex/<name>.jpg, CC0), loaded on first use; the shaders show a flat soil / concrete colour until then
    var TC = {};
    function tex(name, o) {
      o = o || {}; var k = name + (o.data ? ':d' : ''); if (TC[k]) return TC[k];
      var t = new R.TextureLoader().load(base + 'tex/' + name + '.jpg', function () { t.userData.ready = true; dirty(); });
      t.wrapS = t.wrapT = R.RepeatWrapping; t.anisotropy = 8; if (!o.data) t.colorSpace = R.SRGBColorSpace;
      return (TC[k] = t);
    }
    W.tex = tex;

    // ---------- shader helpers: world space (or object space) triplanar photo textures on MeshStandardMaterial
    var TRI = [
      'vec4 v3Tri(sampler2D t, vec3 p, vec3 n, float k){',
      ' vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);',
      ' return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k + 0.37) * w.y + texture2D(t, p.xy / k + 0.71) * w.z; }',
      'vec3 v3Perturb(vec3 sp, vec3 sn, vec2 dH, float fd){',
      ' vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;',
      ' vec3 g = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - g); }', ''].join('\n');
    function triMat(key, o) {
      var u = {}; (o.tex || []).forEach(function (n, i) { u['t' + i] = { value: tex(n) }; });
      u.uOff = { value: V(0, 0, 0) }; u.uTone = { value: o.tone == null ? 1 : o.tone };
      Object.keys(o.uniforms || {}).forEach(function (k) { u[k] = o.uniforms[k]; });
      var m = new R.MeshStandardMaterial({ color: 0xffffff, roughness: o.rough == null ? 1 : o.rough, metalness: o.metal || 0 });
      if (o.props) Object.assign(m, o.props);
      m.userData.u = u; m.userData.look = 'v3-' + key;
      m.onBeforeCompile = function (sh) {
        Object.keys(u).forEach(function (k) { sh.uniforms[k] = u[k]; });
        sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' +
          (o.local ? ' vWP = transformed; vWN = normalize(objectNormal);' : ' vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);'));
        sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec3 uOff; uniform float uTone;\n' +
          (o.tex || []).map(function (n, i) { return 'uniform sampler2D t' + i + ';'; }).join(' ') + '\n' + (o.decl || '') + '\n' + TRI + sh.fragmentShader
            .replace('#include <map_fragment>', 'vec3 wN = normalize(vWN); vec3 wP = vWP - uOff; float wH = 0.5; vec3 wC = vec3(1.0);\n' + o.body + '\n diffuseColor.rgb *= wC * uTone;')
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = v3Perturb(-vViewPosition, normal, vec2(dFdx(wH), dFdy(wH)) * ' + (o.bump == null ? 0.02 : o.bump).toFixed(4) + ', faceDirection);');
      };
      m.customProgramCacheKey = function () { return 'v3w-' + key; };
      return m;
    }
    var MC = {};
    function cached(k, f) { return MC[k] || (MC[k] = f()); }

    // cast concrete: pores, pour lines or board marks on the side faces, tonal patches. o: { marks: 'pour' | 'boards' | 'none', tone, key }
    W.mat.concrete = function (o) {
      o = o || {}; var marks = o.marks || 'pour', tone = o.tone == null ? 1.5 : o.tone, str = o.strength == null ? (marks === 'boards' ? 0.3 : 0.7) : o.strength, key = 'conc-' + marks + '-' + (o.key || tone);
      return cached(key, function () {
        return triMat('conc-' + marks, { tex: ['conc_cast', marks === 'boards' ? 'conc_boards' : 'conc_pour'], tone: tone, rough: 0.94, bump: 0.016, body: [
          'vec4 ca = v3Tri(t0, wP, wN, 1.7); vec3 cb = mix(vec3(0.53, 0.52, 0.50), ca.rgb, ca.a);',
          'float side = 1.0 - step(0.5, abs(wN.y));',
          'vec2 mu = (abs(wN.x) > 0.5 ? wP.zy : wP.xy) / ' + (marks === 'boards' ? '1.3' : '1.5') + ';',
          'vec4 cm = texture2D(t1, mu + 0.13); vec3 mk = mix(vec3(1.0), cm.rgb / 0.53, cm.a);',
          marks === 'none' ? '' : 'cb = mix(cb, cb * mk, side * ' + str.toFixed(2) + ');',
          'float big = v3Tri(t0, wP * 0.21 + 3.1, wN, 1.7).g; cb *= 1.0 + (big - 0.52) * 0.55;',
          'cb *= mix(0.93, 1.0, side); cb = mix(vec3(dot(cb, vec3(0.3333))), cb, 0.5);', // the cast top is a little darker; concrete is grey, not brown
          'wC = cb; wH = dot(ca.rgb, vec3(0.34)) * 1.3 + side * cm.g * ' + (marks === 'none' ? 0 : str * 0.8).toFixed(2) + ';'].join('\n') });
      });
    };
    // one-texture soils: 'site' (grey brown site soil), 'gravel', 'fill' (loose backfill), 'blinding' (lean concrete)
    W.mat.soil = function (kind) {
      kind = kind || 'site';
      var T = { site: ['soil_site', 7.0, 'vec3(0.42, 0.39, 0.35)', 1.0, 0.03], gravel: ['gravel', 1.6, 'vec3(0.50, 0.46, 0.40)', 1.0, 0.035],
        fill: ['soil_gravelly', 1.5, 'vec3(0.36, 0.32, 0.27)', 0.92, 0.045], blinding: ['conc_rubble', 1.2, 'vec3(0.52, 0.50, 0.47)', 0.82, 0.03] }[kind];
      return cached('soil-' + kind, function () {
        return triMat('soil-' + kind, { tex: [T[0]], tone: T[3], bump: T[4], body: 'vec4 sa = v3Tri(t0, wP, wN, ' + T[1].toFixed(2) + '); vec3 sb = mix(' + T[2] + ', sa.rgb, sa.a);\n' +
          'float big = v3Tri(t0, wP * 0.17 + 1.7, wN, ' + T[1].toFixed(2) + ').g; sb *= 1.0 + (big - 0.45) * 0.35; wC = sb; wH = dot(sb, vec3(0.6));' });
      });
    };
    // soil cross section by depth below the ground: topsoil, clay, gravelly layer; used on cut faces and on excavation walls.
    // Uniforms (material.userData.u): uTop (ground level y), uD (layer depths m), uPad (x centre, half width, settlement m,
    // base y): the layers dip under a footing that settles; uCut (z of the section plane, extra half width, depth below
    // the base, height above it): the section is left open where the footing and its blinding stand in the plane.
    W.mat.strata = function (o) {
      o = o || {}; var key = 'strata-' + (o.key || 'a');
      return cached(key, function () {
        return triMat('strata', { tex: ['soil_topsoil', 'soil_wall', 'soil_gravelly'], bump: 0.04,
          uniforms: { uTop: { value: o.top || 0 }, uD: { value: new R.Vector2(o.d1 || 0.32, o.d2 || 1.95) }, uPad: { value: new R.Vector4(0, 1, 0, -99) }, uCut: { value: new R.Vector4(1e6, 0, 0, 0) } },
          decl: 'uniform float uTop; uniform vec2 uD; uniform vec4 uPad; uniform vec4 uCut;',
          body: [
            'float gx = exp(-pow((wP.x - uPad.x) / (uPad.y * 1.5), 2.0)); float below = uPad.w - wP.y;',
            'if (abs(wP.z - uCut.x) < 0.012 && abs(wP.x - uPad.x) < uPad.y + uCut.y && wP.y > uPad.w - uCut.z && wP.y < uPad.w + uCut.w) discard;',
            'float dfl = uPad.z * gx * (below > 0.0 ? exp(-below / (uPad.y * 3.0)) : exp(below / 0.25));',
            'vec3 q = vec3(wP.x, wP.y + dfl, wP.z); float d = uTop - q.y;',
            'vec4 cl = v3Tri(t1, q, wN, 2.4); vec4 ts = v3Tri(t0, q, wN, 1.5); vec4 gv = v3Tri(t2, q, wN, 1.9);',
            'float wob = v3Tri(t1, q * 0.23 + 5.3, wN, 2.4).g - 0.3;',
            'vec3 cTs = mix(vec3(0.22, 0.18, 0.14), ts.rgb, ts.a) * 0.9; vec3 cCl = mix(vec3(0.40, 0.33, 0.25), cl.rgb * 1.25, cl.a); vec3 cGv = mix(vec3(0.42, 0.37, 0.31), gv.rgb * 1.12, gv.a);',
            'float k1 = smoothstep(uD.x - 0.03, uD.x + 0.05, d + wob * 0.2); float k2 = smoothstep(uD.y - 0.08, uD.y + 0.12, d + wob * 1.1);',
            'vec3 c = mix(cTs, cCl, k1); c = mix(c, cGv, k2);',
            'c *= 1.0 - 0.14 * smoothstep(0.4, 4.0, d);',
            'float lam = sin((d + wob * 0.3) * 23.0 + sin(q.x * 1.7) * 0.8); c *= 1.0 - 0.13 * smoothstep(0.72, 1.0, lam) * k1;', // thin bedding lines: they show the dip under a settling footing
            'c *= 1.0 - 0.3 * clamp(uPad.z * 4.0, 0.0, 1.0) * gx * (below > 0.0 ? exp(-below / (uPad.y * 1.2)) : 0.0);', // compressed bulb under the footing
            'wC = c; wH = dot(c, vec3(0.7));'].join('\n') });
      });
    };
    // rusty ribbed steel (image 09): mill scale showing through orange brown rust. Shared; object space so bars can move.
    W.mat.steel = function () {
      return cached('steel', function () {
        return triMat('steel', { tex: ['steel_rust'], rough: 0.82, metal: 0.25, bump: 0.01, local: true, body: [
          'vec4 r0 = v3Tri(t0, wP * 9.0, wN, 1.0); vec4 r1 = v3Tri(t0, wP * 2.3 + 0.4, wN, 1.0);',
          'vec3 rust = mix(vec3(0.45, 0.24, 0.12), r0.rgb * 1.35, r0.a); float m = smoothstep(0.18, 0.5, mix(0.4, r1.r, r1.a));',
          'wC = mix(vec3(0.17, 0.16, 0.155), rust, 0.35 + 0.65 * m); wH = wC.r;'].join('\n') });
      });
    };
    // broken concrete: aggregate showing (crushed zones, spalled cover, rubble). Object space.
    W.mat.rubble = function () {
      return cached('rubble', function () {
        return triMat('rubble', { tex: ['conc_rubble'], rough: 1, bump: 0.05, local: true, tone: 1.15, body:
          'vec4 ra = v3Tri(t0, wP, wN, 0.55); wC = mix(vec3(0.56, 0.52, 0.48), ra.rgb, ra.a); wH = dot(wC, vec3(0.8));' });
      });
    };
    // the cut face of a member opened in two (W.split): sawn and broken concrete, coarse crushed aggregate (grey, brown,
    // white, dark stones) in a sandy mortar with air voids. World space; o: { key, size (stone cell m, default 0.024) }
    W.mat.cut = function (o) {
      o = o || {}; var key = 'cut-' + (o.key || 'a');
      return cached(key, function () {
        return triMat('cut', { tex: ['conc_rubble'], rough: 0.97, bump: 0.012, uniforms: { uAgg: { value: o.size || 0.024 } },
          decl: ['uniform float uAgg;',
            'float v3Hc(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
            'vec2 v3H2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }',
            'vec3 v3Agg(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0; vec2 id = vec2(0.0);',
            ' for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 r = g + 0.15 + 0.7 * v3H2(i + g) - f; float d = dot(r, r);',
            '  if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d; }',
            ' return vec3(sqrt(d2) - sqrt(d1), v3Hc(id), sqrt(d1)); }'].join('\n'),
          body: [
            'vec3 an = abs(wN); vec2 q = (an.z > an.x && an.z > an.y) ? wP.xy : (an.x > an.y ? wP.zy : wP.xz);',
            'vec2 p = q / uAgg; p += vec2(sin(p.y * 0.37), cos(p.x * 0.41)) * 0.35;',
            'float lod = smoothstep(0.22, 0.55, length(fwidth(p)));', // far away the stones blend into an even grey (no shimmer)
            'vec3 ag = v3Agg(p); float has = step(0.22, ag.y), rim = 0.13 + 0.22 * fract(ag.y * 7.13);',
            'float stone = has * smoothstep(rim, rim + 0.06, ag.x);',
            'vec3 a2 = v3Agg(p * 2.4 + 7.0); float r2 = 0.16 + 0.2 * fract(a2.y * 5.1), st2 = step(0.4, a2.y) * (1.0 - stone) * smoothstep(r2, r2 + 0.08, a2.x) * (1.0 - smoothstep(0.3, 0.6, length(fwidth(p * 2.4))));',
            'vec4 mo = v3Tri(t0, wP, wN, 0.5);',
            'vec3 mortar = mix(vec3(0.63, 0.61, 0.57), mo.rgb * 1.1, 0.45 * mo.a);',
            'float hh = fract(ag.y * 13.7);',
            'vec3 sc = hh < 0.38 ? vec3(0.42, 0.43, 0.44) : hh < 0.66 ? vec3(0.55, 0.48, 0.41) : hh < 0.86 ? vec3(0.72, 0.70, 0.66) : vec3(0.30, 0.30, 0.31);',
            'sc *= (0.88 + 0.22 * fract(ag.y * 29.3)) * (0.9 + 0.2 * mo.g);',
            'float h2 = fract(a2.y * 11.3); vec3 s2 = h2 < 0.45 ? vec3(0.46, 0.46, 0.47) : h2 < 0.75 ? vec3(0.58, 0.52, 0.45) : vec3(0.74, 0.72, 0.68);',
            'vec3 c = mix(mortar, sc, stone); c = mix(c, s2 * (0.9 + 0.2 * mo.b), st2);',
            'c *= 1.0 - 0.2 * has * (smoothstep(rim - 0.07, rim, ag.x) - smoothstep(rim + 0.03, rim + 0.1, ag.x));', // a dark line round each stone
            'vec3 pv = v3Agg(p * 1.3 + 3.0); float vd = step(0.92, pv.y) * (1.0 - smoothstep(0.1, 0.18, pv.z)); c *= mix(1.0, 0.4, vd);', // air voids
            'c = mix(c, vec3(0.56, 0.54, 0.51) * (0.92 + 0.16 * mo.g), lod);',
            'wC = c; wH = (stone * (0.5 + 0.3 * hh) + st2 * 0.3 - vd * 0.5) * (1.0 - lod) + mo.r * 0.3;'].join('\n') });
      });
    };
    W.mat.wire = function () { return cached('wire', function () { return new R.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.5, metalness: 0.6 }); }); };

    // ---------- geometry: imperfect cast concrete, excavation, heaps
    // a cast block in WORLD coordinates: faces slightly uneven, arrises wobbly and chipped. o: { cell, amp, round, seed }
    W.castBlock = function (x0, x1, y0, y1, z0, z1, o) {
      o = o || {}; var cell = o.cell || 0.12, amp = o.amp == null ? 0.005 : o.amp, rd = o.round == null ? 0.012 : o.round, s = o.seed || 1;
      var w = x1 - x0, h = y1 - y0, d = z1 - z0, seg = function (L) { return Math.max(1, Math.min(40, Math.ceil(L / cell))); };
      var g = new R.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      var p = g.attributes.position, e = 1e-5;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        var ex = Math.min(x - x0, x1 - x) < e, ey = Math.min(y - y0, y1 - y) < e, ez = Math.min(z - z0, z1 - z) < e, on = (ex ? 1 : 0) + (ey ? 1 : 0) + (ez ? 1 : 0);
        var sx = x < (x0 + x1) / 2 ? 1 : -1, sy = y < (y0 + y1) / 2 ? 1 : -1, sz = z < (z0 + z1) / 2 ? 1 : -1; // inward directions
        var dx = (fbm(x * 2.1, y * 2.1, z * 2.1, s, 3) - 0.5) * 2 * amp, dy = (fbm(x * 2.1 + 9, y * 2.1, z * 2.1, s + 3, 3) - 0.5) * 2 * amp, dz = (fbm(x * 2.1, y * 2.1 + 9, z * 2.1, s + 5, 3) - 0.5) * 2 * amp;
        if (on >= 2) { // arris: pulled in by a varying amount, with a few chips
          var c = rd * (0.3 + 1.2 * n3(x * 11, y * 11, z * 11, s + 9)); if (n3(x * 2.7, y * 2.7, z * 2.7, s + 13) > 0.8) c *= 2.6;
          if (ex) dx += sx * c; if (ey) dy += sy * c; if (ez) dz += sz * c;
        }
        if (y - y0 < e && !o.freeBase) dy = 0; // the base stays on its bed
        p.setXYZ(i, x + dx, y + dy, z + dz);
      }
      g.computeVertexNormals(); return g;
    };
    // an excavation: rough battered soil walls and a floor. Top edges lie on the rectangle (meet the ground), the pit
    // narrows towards the floor. o: { x0, x1, z0, z1, y0 (floor), y1 (ground), sides: 'lrbf', batter, rough, cell, seed, material }
    W.pit = function (o) {
      var grp = new R.Group(); grp.name = 'v3pit'; grp.userData.v2 = true;
      var sides = o.sides || 'lrb', bat = o.batter == null ? 0.1 : o.batter, rough = o.rough == null ? 0.06 : o.rough, cell = o.cell || 0.13, s = o.seed || 7, mat = o.material || W.mat.strata();
      var H = o.y1 - o.y0;
      function wall(ax, az, bx, bz, nx, nz) { // top edge a -> b, inward normal n
        var L = Math.hypot(bx - ax, bz - az), nu = Math.max(2, Math.ceil(L / cell)), nv = Math.max(2, Math.ceil(H / cell)), pos = [], idx = [];
        for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
          var u = i / nu, v = j / nv, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = o.y1 - H * v;
          var pin = Math.min(1, v * 5) * Math.min(1, u * L / 0.25, (1 - u) * L / 0.25); // pinned at the rim and at the corners
          var r = (fbm(x * 1.6, y * 1.6, z * 1.6, s, 4) - 0.42) * 2 * rough + (n3(x * 9, y * 9, z * 9, s + 4) - 0.5) * rough * 0.35;
          var off = bat * v + r * pin + (v < 0.12 ? -(0.12 - v) * 0.25 * n3(x * 3, 0, z * 3, s + 8) : 0); // the rim crumbles back a little
          pos.push(x + nx * off, y, z + nz * off);
        }
        for (var jj = 0; jj < nv; jj++) for (var ii = 0; ii < nu; ii++) { var a = jj * (nu + 1) + ii, b = a + 1, c2 = a + nu + 1, d2 = c2 + 1; idx.push(a, c2, b, b, c2, d2); }
        var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        var m = new R.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.userData.v3 = 'pitwall'; grp.add(m); return m;
      }
      // winding: front faces look into the pit
      if (sides.indexOf('l') >= 0) wall(o.x0, o.z1, o.x0, o.z0, 1, 0);
      if (sides.indexOf('b') >= 0) wall(o.x0, o.z0, o.x1, o.z0, 0, 1);
      if (sides.indexOf('r') >= 0) wall(o.x1, o.z0, o.x1, o.z1, -1, 0);
      if (sides.indexOf('f') >= 0) wall(o.x1, o.z1, o.x0, o.z1, 0, -1);
      if (o.floor !== false) { var f = W.patch(o.x0 - 0.02, o.x1 + 0.02, o.z0 - 0.02, o.z1 + 0.02, o.y0, { amp: 0.025, cell: 0.16, seed: s + 20 }); var fm = new R.Mesh(f, o.floorMaterial || mat); fm.receiveShadow = true; fm.userData.v3 = 'pitfloor'; grp.add(fm); }
      return grp;
    };
    // an uneven horizontal patch (pit floor, blinding top, trampled ground). o: { amp, cell, seed }
    W.patch = function (x0, x1, z0, z1, y, o) {
      o = o || {}; var cell = o.cell || 0.15, amp = o.amp == null ? 0.02 : o.amp, s = o.seed || 3, nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell));
      var g = new R.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      var p = g.attributes.position; for (var i = 0; i < p.count; i++) p.setY(i, y + (fbm(p.getX(i) * 1.9, 0, p.getZ(i) * 1.9, s, 3) - 0.5) * 2 * amp);
      g.computeVertexNormals(); return g;
    };
    // loose soil against a wall or in a heap: a lumpy mound. o: { x0, x1, z0, z1, y0, h (max height), slope: 'back' | 'heap', seed }
    W.heap = function (o) {
      var cell = o.cell || 0.12, s = o.seed || 11, nx = Math.max(2, Math.ceil((o.x1 - o.x0) / cell)), nz = Math.max(2, Math.ceil((o.z1 - o.z0) / cell));
      var g = new R.PlaneGeometry(o.x1 - o.x0, o.z1 - o.z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((o.x0 + o.x1) / 2, o.y0, (o.z0 + o.z1) / 2);
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), z = p.getZ(i), u = (x - o.x0) / (o.x1 - o.x0), v = (z - o.z0) / (o.z1 - o.z0), prof;
        if (o.slope === 'back') prof = Math.pow(Math.max(0, 1 - v), 1.35); // highest at z0 (the back wall), running out towards z1
        else prof = Math.max(0, 1 - Math.pow(Math.hypot(u - 0.5, v - 0.5) * 2, 1.7));
        var lump = 0.75 + 0.5 * fbm(x * 2.6, 0, z * 2.6, s, 4);
        p.setY(i, o.y0 + o.h * prof * lump);
      }
      g.computeVertexNormals(); return g;
    };

    // ---------- reinforcement
    var BG = {};
    // ribbed bar geometry along +Y from 0 to L (two longitudinal ribs and inclined transverse ribs). draw = drawn diameter factor
    W.barGeometry = function (dia, L, draw) {
      draw = draw || 1; var k = dia + ':' + L.toFixed(3) + ':' + draw; if (BG[k]) return BG[k];
      var r = draw * dia / 2000, pitch = 0.75 * dia / 1000 * draw, seg = Math.min(600, Math.max(2, Math.ceil(L / (pitch / 4))));
      var g = new R.CylinderGeometry(r, r, L, 10, seg, false); g.translate(0, L / 2, 0);
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), ph = ((y + Math.sin(a) * pitch * 0.3) / pitch) % 1; if (ph < 0) ph += 1;
        var f = 1 + 0.085 * (ph < 0.25 ? Math.sin(ph / 0.25 * Math.PI) : 0) + (Math.abs(Math.cos(a)) > 0.96 ? 0.07 : 0);
        p.setXYZ(i, x * f, y, z * f);
      }
      g.computeVertexNormals(); return (BG[k] = g);
    };
    W.rebar = function (a, b, dia, o) {
      o = o || {}; var d = new R.Vector3().subVectors(b, a), L = d.length(), m = new R.Mesh(W.barGeometry(dia, L, o.draw), o.material || W.mat.steel());
      m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; m.userData.v3 = 'bar'; return m;
    };
    // a closed link (stirrup, tie) in the XZ plane round a w x d core, with two 135 degree hooks at one corner. Centre at origin.
    W.link = function (w, d, dia, o) {
      o = o || {}; var draw = o.draw || 1, r = draw * dia / 2000, br = Math.max(2 * dia / 1000 * draw, 0.012), hx = w / 2, hz = d / 2, pts = [];
      function arc(cx, cz, a0) { for (var i = 0; i <= 5; i++) { var a = a0 + i / 5 * Math.PI / 2; pts.push(V(cx + br * Math.cos(a), 0, cz + br * Math.sin(a))); } }
      var hook = Math.max(10 * dia / 1000, 0.07);
      pts.push(V(hx - br - hook * 0.7, 0.002, -hz + br + hook * 0.7)); // hook tail into the core
      pts.push(V(hx - br * 0.3, 0.002, -hz + br * 0.3));
      arc(hx - br, hz - br, 0); arc(-hx + br, hz - br, Math.PI / 2); arc(-hx + br, -hz + br, Math.PI); arc(hx - br, -hz + br, 1.5 * Math.PI);
      pts.push(V(hx - br * 0.3 - 0.004, -0.002 - 2 * r, -hz + br * 0.3 + 0.004)); pts.push(V(hx - br - hook * 0.7, -0.002 - 2 * r, -hz + br + hook * 0.7 + 0.01));
      var g = new R.TubeGeometry(new R.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 64, r, 7, false);
      var m = new R.Mesh(g, o.material || W.mat.steel()); m.castShadow = true; m.userData.v3 = 'link'; return m;
    };
    // tie wire at bar crossings: one InstancedMesh for all crossings. points: [Vector3], r = bar radius drawn (m)
    W.ties = function (points, r, o) {
      o = o || {}; var g = new R.TorusGeometry(r * 1.9, Math.max(0.0009, r * 0.16), 5, 12), im = new R.InstancedMesh(g, o.material || W.mat.wire(), points.length * 2), M = new R.Matrix4(), q = new R.Quaternion(), e = new R.Euler();
      points.forEach(function (p, i) { for (var k = 0; k < 2; k++) { e.set(Math.PI / 2 * 0.5 + (k ? 0.5 : -0.5) + h3(i, k, 1, 3) * 0.4, (k ? 1 : -1) * Math.PI / 4 + (h3(i, k, 2, 5) - 0.5) * 0.5, 0); q.setFromEuler(e); M.compose(p, q, V(1, 1, 1)); im.setMatrixAt(i * 2 + k, M); } });
      im.instanceMatrix.needsUpdate = true; im.userData.v3 = 'ties'; return im;
    };

    // ---------- failure library: cracks, spalling, rubble (look: real tested members, owner image 17)
    // plane: { o: Vector3 origin on the face, u: Vector3, v: Vector3 (unit, in the face), n: Vector3 outward normal (optional) }
    // crack: a branching, tapering crack on a face. o: { plane, from: [u, v], angle (rad from +u), length, width (m, widest),
    //   seed, branches (0..1), wander (rad), lift (m off the face) }. Returns a Mesh; mesh.userData.grow(t) shows the first t (0..1).
    W.crack = function (o) {
      var P = o.plane, n = P.n || new R.Vector3().crossVectors(P.u, P.v).normalize(), rnd = rng(o.seed || 5), lift = o.lift == null ? 0.0015 : o.lift;
      var quads = []; // { t, a:[u,v], b:[u,v], wa, wb }
      function run(u, v, ang, len, w, t0, depth) {
        var steps = Math.max(5, Math.round(len / 0.035)), st = len / steps, a = ang, pu = u, pv = v, wPrev = w * (depth ? 0.9 : 0.55);
        for (var i = 0; i < steps; i++) {
          a += (rnd() - 0.5) * (o.wander == null ? 0.9 : o.wander); a += (ang - a) * 0.25; // wanders, pulled back to its line
          var f = (i + 1) / steps, nu = pu + Math.cos(a) * st * (0.7 + rnd() * 0.6), nv = pv + Math.sin(a) * st * (0.7 + rnd() * 0.6);
          var wNext = w * Math.pow(1 - f, 0.8) * (0.55 + rnd() * 0.75) * (f < 0.12 && !depth ? 0.6 + f * 3.3 : 1);
          quads.push({ t: t0 + (1 - t0) * (i / steps) * (depth ? 0.8 : 1), a: [pu, pv], b: [nu, nv], wa: wPrev, wb: wNext, ang: a });
          if (depth < 2 && rnd() < (o.branches == null ? 0.35 : o.branches) * (depth ? 0.5 : 1) * 0.5 && f > 0.1 && f < 0.85)
            run(nu, nv, a + (rnd() < 0.5 ? 1 : -1) * (0.45 + rnd() * 0.7), len * (1 - f) * (0.3 + rnd() * 0.45), wNext * 0.7, t0 + (1 - t0) * f, depth + 1);
          pu = nu; pv = nv; wPrev = wNext;
        }
      }
      run(o.from[0], o.from[1], o.angle || 0, o.length || 0.5, o.width || 0.004, 0, 0);
      quads.sort(function (x, y) { return x.t - y.t; });
      var pos = [], col = [], idx = [], dark = new R.Color(o.color == null ? 0x1d1b19 : o.color), edge = new R.Color(0x4a4641);
      function pt(uv, off, ang, c) { var ou = -Math.sin(ang) * off, ov = Math.cos(ang) * off, p = P.o.clone().addScaledVector(P.u, uv[0] + ou).addScaledVector(P.v, uv[1] + ov).addScaledVector(n, lift); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
      quads.forEach(function (qd) { var b = pos.length / 3;
        pt(qd.a, qd.wa / 2, qd.ang, edge); pt(qd.a, 0, qd.ang, dark); pt(qd.a, -qd.wa / 2, qd.ang, edge); pt(qd.b, qd.wb / 2, qd.ang, edge); pt(qd.b, 0, qd.ang, dark); pt(qd.b, -qd.wb / 2, qd.ang, edge);
        idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); });
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new R.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      var m = new R.Mesh(g, cached('crackmat', function () { return new R.MeshBasicMaterial({ vertexColors: true, side: R.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }); }));
      m.userData.v3 = 'crack'; m.userData.quads = quads.length; m.renderOrder = 3;
      m.userData.grow = function (t) { var k = 0; while (k < quads.length && quads[k].t <= t) k++; g.setDrawRange(0, k * 12); dirty(); };
      return m;
    };
    // spalled cover: a jagged patch where the cover has come off (broken aggregate, darker at the upper rim), to put on a
    // face over real bars. o: { plane, center: [u, v], size: [w, h], seed, lift }. Returns a Mesh (object space rubble look).
    W.spall = function (o) {
      var P = o.plane, n = P.n || new R.Vector3().crossVectors(P.u, P.v).normalize(), rnd = rng(o.seed || 9), N = 22, pos = [], col = [], idx = [], lift = o.lift == null ? 0.003 : o.lift;
      var w = o.size[0] / 2, h = o.size[1] / 2, c0 = P.o.clone().addScaledVector(P.u, o.center[0]).addScaledVector(P.v, o.center[1]).addScaledVector(n, lift - 0.004);
      pos.push(c0.x, c0.y, c0.z); col.push(0.62, 0.6, 0.57);
      for (var i = 0; i < N; i++) {
        var a = i / N * Math.PI * 2, rr = 0.72 + rnd() * 0.42 + (rnd() < 0.2 ? 0.2 : 0), u = o.center[0] + Math.cos(a) * w * rr, v = o.center[1] + Math.sin(a) * h * rr;
        var p = P.o.clone().addScaledVector(P.u, u).addScaledVector(P.v, v).addScaledVector(n, lift); pos.push(p.x, p.y, p.z);
        var sh = 0.55 + 0.4 * (0.5 - 0.5 * Math.sin(a)); col.push(sh, sh * 0.98, sh * 0.95); // shadowed under the upper lip
        idx.push(0, 1 + i, 1 + (i + 1) % N);
      }
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new R.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      var mat = cached('spallmat', function () { var b = W.mat.rubble(), m = b.clone(); m.onBeforeCompile = b.onBeforeCompile; m.customProgramCacheKey = function () { return 'v3w-spall'; }; m.userData.u = b.userData.u; m.vertexColors = true; m.side = R.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; return m; });
      var m = new R.Mesh(g, mat); m.userData.v3 = 'spall'; m.renderOrder = 2; return m;
    };
    // broken pieces of concrete. o: { n, size: [min, max] m, seed, spread (m radius) }. Returns a Group at the origin (pieces lie on y = 0).
    W.rubble = function (o) {
      o = o || {}; var rnd = rng(o.seed || 21), grp = new R.Group(), n = o.n || 12, s0 = (o.size || [0.02, 0.08])[0], s1 = (o.size || [0.02, 0.08])[1], sp = o.spread || 0.3;
      for (var i = 0; i < n; i++) {
        var g = new R.IcosahedronGeometry(1, 0), p = g.attributes.position;
        for (var k = 0; k < p.count; k++) { var x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = 0.6 + 0.8 * h3(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5), i + 1); p.setXYZ(k, x * f, y * f * 0.6, z * f); }
        g.computeVertexNormals();
        var m = new R.Mesh(g, W.mat.rubble()), s = s0 + (s1 - s0) * Math.pow(rnd(), 2), a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * sp;
        m.scale.setScalar(s); m.position.set(Math.cos(a) * r, s * 0.35, Math.sin(a) * r); m.rotation.set(rnd() * 0.6, rnd() * 6.28, rnd() * 0.6); m.castShadow = m.receiveShadow = true; grp.add(m);
      }
      grp.userData.v3 = 'rubble'; grp.userData.v2 = true; return grp;
    };

    // ---------- split section (the intro's cut beam, owner ref 18): the member opens in two along a plane, the front
    // half slides away (and fades), the cage stays where it is and reads against the back half's rough cut face.
    // src: a Box3 (in the parent's frame) or an Object3D (its world box; parent = the scene). o: { axis 'x' | 'y' | 'z'
    // (normal of the cut, default 'z'), at (cut coordinate, default the box centre), dir (+1: the half on the + side moves
    // along +axis), gap (slide, m), parent, concrete (W.mat.concrete options), material (a ready material instead),
    // cut (cut face material, default W.mat.cut()), cutSize (stone cell of that cut face, m; drawn larger reads better), hide ([objects] hidden while open, default [src] for an Object3D),
    // fade (true: the moving half fades over the end of its slide), rough (cut face relief, m), cell, seed }.
    // Returns { group, back, front, open(u), close(), deform(fn), hide(list), update(), plane(), dispose(), u }.
    // open(u) puts the halves at slide fraction u (0..1) and hides the member; deform(fn) bends both halves from their
    // rest shape, fn(x, y, z) -> [dx, dy, dz] or null (call it in the animation only); nothing runs per frame at rest.
    W.split = function (src, o) {
      o = o || {};
      var AX = { x: 0, y: 1, z: 2 }, ai = AX[o.axis] == null ? 2 : AX[o.axis], an = ['x', 'y', 'z'][ai], dir = o.dir < 0 ? -1 : 1;
      var box = src && src.isBox3 ? src.clone() : new R.Box3().setFromObject(src), parent = o.parent;
      if (!parent && src && src.isObject3D) { parent = src; while (parent.parent) parent = parent.parent; }
      if (!parent) throw new Error('V3W.split: give o.parent with a Box3');
      var mn = [box.min.x, box.min.y, box.min.z], mx = [box.max.x, box.max.y, box.max.z];
      var at = o.at == null ? (mn[ai] + mx[ai]) / 2 : o.at, depth = mx[ai] - mn[ai];
      var gap = o.gap == null ? Math.max(0.35, 1.6 * depth) : o.gap, rough = o.rough == null ? 0.005 : o.rough, seed = o.seed || 17;
      var big = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), cell = o.cell || Math.max(0.025, Math.min(0.15, big / 40));
      function twin(m) { var t = m.clone(); t.onBeforeCompile = m.onBeforeCompile; t.customProgramCacheKey = m.customProgramCacheKey; t.userData = Object.assign({}, m.userData); return t; }
      var own = [], cOpt = o.concrete || {};
      var concB = o.material || W.mat.concrete(cOpt), concF = o.material ? twin(o.material) : W.mat.concrete(Object.assign({}, cOpt, { key: (cOpt.key || 'split') + '-splitF' }));
      var cz = o.cutSize || 0.024, cutB = o.cut || W.mat.cut({ key: 'b' + cz, size: cz }), cutF = o.cut ? twin(o.cut) : W.mat.cut({ key: 'f' + cz, size: cz });
      if (o.material) own.push(concF); if (o.cut) own.push(cutF);
      [concF, cutF].forEach(function (m) { m.transparent = true; m.opacity = 1; m.depthWrite = true; });
      function half(lo, hi, cutIdx, cm, xm) { // a cast block from lo to hi along the axis; its face cutIdx is the rough cut
        var a = mn.slice(), b = mx.slice(); a[ai] = lo; b[ai] = hi;
        var co = { cell: cell, amp: 0.003, round: 0.008, seed: seed + cutIdx, freeBase: true };
        var g = W.castBlock(a[0], b[0], a[1], b[1], a[2], b[2], co);
        var sg = function (L) { return Math.max(1, Math.min(40, Math.ceil(L / cell))); };
        var ref = new R.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2], sg(b[0] - a[0]), sg(b[1] - a[1]), sg(b[2] - a[2])); // the same vertex order before castBlock moved them
        ref.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        var p = g.attributes.position, q = ref.attributes.position, i1 = (ai + 1) % 3, i2 = (ai + 2) % 3;
        for (var i = 0; i < p.count; i++) { // the cut face is rough; the same relief on both halves (they fit together)
          var r0 = [q.getX(i), q.getY(i), q.getZ(i)]; if (Math.abs(r0[ai] - at) > 1e-6) continue;
          var d = (fbm(r0[i1] * 9.0, r0[i2] * 9.0, 0.5, seed, 3) - 0.5) * 2 * rough + (n3(r0[i1] * 31, r0[i2] * 31, 1.5, seed + 4) - 0.5) * rough * 0.6;
          var v = [p.getX(i), p.getY(i), p.getZ(i)]; v[ai] += d; p.setXYZ(i, v[0], v[1], v[2]);
        }
        ref.dispose(); g.computeVertexNormals(); g.userData.rest = Float32Array.from(p.array);
        var mats = [cm, cm, cm, cm, cm, cm]; mats[cutIdx] = xm;
        var m = new R.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true; m.userData.v2 = true; m.userData.v3 = 'split'; return m;
      }
      var lo = dir > 0 ? [mn[ai], at] : [at, mx[ai]], hi = dir > 0 ? [at, mx[ai]] : [mn[ai], at];
      var back = half(lo[0], lo[1], 2 * ai + (dir > 0 ? 0 : 1), concB, cutB), front = half(hi[0], hi[1], 2 * ai + (dir > 0 ? 1 : 0), concF, cutF);
      var group = new R.Group(); group.name = 'v3split'; group.userData.v2 = true; group.add(back, front); group.visible = false; parent.add(group);
      var hidden = [], mask = new Map(), shown = false;
      function hideNow() { hidden.forEach(function (root) { root.traverse(function (x) { if (x === group || !x.layers) return; if (!mask.has(x)) mask.set(x, x.layers.mask); x.layers.mask = 0; }); }); }
      function restore() { mask.forEach(function (m, x) { x.layers.mask = m; }); mask.clear(); }
      var H = {
        group: group, back: back, front: front, box: box, axis: an, at: at, gap: gap, u: 0,
        hide: function (list) { hidden = (list || []).filter(Boolean); if (shown) hideNow(); return H; },
        update: function () { if (shown) hideNow(); dirty(); return H; },
        open: function (u) {
          u = Math.max(0, Math.min(1, u || 0)); H.u = u;
          if (!shown) { shown = true; group.visible = true; }
          hideNow();
          var e = u * u * (3 - 2 * u), s = dir * gap * e, f = o.fade === false ? 1 : 1 - Math.max(0, Math.min(1, (u - 0.55) / 0.45));
          front.position.set(0, 0, 0); front.position[an] = s;
          [concF, cutF].forEach(function (m) { m.opacity = f; m.depthWrite = f > 0.99; if (m.userData.u && m.userData.u.uOff && !o.material) { m.userData.u.uOff.value.set(0, 0, 0); m.userData.u.uOff.value[an] = s; } });
          front.visible = f > 0.01;
          dirty(); return H;
        },
        close: function () { H.u = 0; shown = false; group.visible = false; restore(); dirty(); return H; },
        deform: function (fn) {
          [back, front].forEach(function (m) {
            var g = m.geometry, p = g.attributes.position, r = g.userData.rest;
            for (var i = 0; i < p.count; i++) { var x = r[3 * i], y = r[3 * i + 1], z = r[3 * i + 2], d = fn ? fn(x, y, z) : null; p.setXYZ(i, x + (d ? d[0] : 0), y + (d ? d[1] : 0), z + (d ? d[2] : 0)); }
            p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
          });
          dirty(); return H;
        },
        plane: function (lift) { // the back half's cut face, for W.crack / W.spall: o at the box min corner, u v in the face, n out of it
          var e = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], c = [mn[0], mn[1], mn[2]]; c[ai] = at + dir * (rough + (lift || 0.002));
          return { o: V(c[0], c[1], c[2]), u: e[(ai + 1) % 3], v: e[(ai + 2) % 3], n: e[ai].clone().multiplyScalar(dir) };
        },
        dispose: function () { H.close(); if (group.parent) group.parent.remove(group); [back, front].forEach(function (m) { m.geometry.dispose(); }); own.forEach(function (m) { m.dispose(); }); }
      };
      H.hide(o.hide || (src && src.isObject3D ? [src] : []));
      return H;
    };

    // ---------- people and furniture (GLB in _v3/models/, loaded in the background on first use)
    var PEOPLE = ['woman_suit', 'man_suit', 'man_casual', 'woman_casual', 'builder'];
    // scale: the Poly Haven shelf file is 10 x too big and the school desk is a tall adjustable one (set to 0.76 m)
    var FURN = { table: { yaw: 0 }, desk: { yaw: 0, scale: 0.86 }, chair: { yaw: 0 }, plastic_chair: { yaw: 0 }, shelf: { yaw: 0, scale: 0.1 }, sofa: { yaw: 0 } };
    W.people = PEOPLE.slice(); W.furnitureKinds = Object.keys(FURN);
    var loaders = opts.loaders || null, LP = null, GL = {};
    function getLoaders() {
      if (loaders) return Promise.resolve(loaders);
      if (window.V3LoadersFor) return Promise.resolve(loaders = window.V3LoadersFor(R));
      if (!doc) return Promise.reject(new Error('V3W: no loaders (pass opts.loaders)'));
      return LP || (LP = new Promise(function (res, rej) { var s = doc.createElement('script'); s.src = base + 'world/v3loaders.js'; s.async = true;
        s.onload = function () { try { res(loaders = window.V3LoadersFor(R)); } catch (e) { rej(e); } }; s.onerror = function () { rej(new Error('V3W: v3loaders.js did not load')); }; doc.head.appendChild(s); }));
    }
    function glb(file) {
      return GL[file] || (GL[file] = getLoaders().then(function (L) { return new Promise(function (res, rej) { new L.GLTFLoader().load(base + 'models/' + file + '.glb', function (g) {
        g.scene.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(function (m) { if (m.map) m.map.anisotropy = 4; m.envMapIntensity = 0.6; }); } });
        res(g.scene); }, undefined, rej); }); }));
    }
    // skin: the Rocketbox people are light skinned and the course is for Rwanda, so on its first load each model's skin pixels
    // turn a deep brown (to: the skin's mean colour after, sRGB). Only skin changes: in the whole head atlas (the skin coloured
    // rims of the eyeballs and mouth too, or they show pale round the eyes and lips), in the body atlas only inside the
    // rectangles where skin lies (hands, the casual woman's legs and neckline; u v 0..1, v down the picture), and there only
    // pixels close to the face's own tone in hue, never grey or dark, so clothes, hair, beards, eye whites and teeth keep theirs. The detail stays: each pixel keeps its brightness against the skin's mean, with 30 %
    // of its own colour (lips and creases stay a little different). Tested by fix/v4/people.test.mjs.
    var HANDS = [[0, 0, 0.27, 0.17], [0.73, 0, 1, 0.17]], FACE = [0.3, 0.55, 0.7, 0.9];
    var SKIN = {
      woman_suit: { to: [92, 60, 44], body: [[0, 0.75, 0.3, 1], [0.7, 0.75, 1, 1]] }, man_suit: { to: [84, 54, 39], body: HANDS },
      man_casual: { to: [86, 56, 40], body: HANDS }, builder: { to: [82, 53, 38], body: HANDS },
      woman_casual: { to: [100, 65, 47], body: [[0, 0.12, 0.3, 0.38], [0.7, 0.12, 1, 0.38], [0.42, 0.3, 0.58, 0.45], [0, 0.7, 0.3, 1], [0.7, 0.7, 1, 1]] }
    };
    function sk01(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
    function inRect(rs, u, v) { for (var i = 0; rs && i < rs.length; i++) { var r = rs[i]; if (u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3]) return true; } return false; }
    // 0..1: how much a pixel is skin of the tone ref (hue near it, not grey, brightness from a third darker to half brighter)
    function skinW(r, g, b, ref, tol, lo) {
      tol = tol || 0.1; lo = lo || 0.32;
      var t = r + g + b + 1e-6, t0 = ref[0] + ref[1] + ref[2], d = Math.hypot(r / t - ref[0] / t0, g / t - ref[1] / t0), mx = Math.max(r, g, b), sat = mx > 0 ? (mx - Math.min(r, g, b)) / mx : 0;
      var q = (0.299 * r + 0.587 * g + 0.114 * b) / (0.299 * ref[0] + 0.587 * ref[1] + 0.114 * ref[2]);
      return sk01(0.1, 0.2, sat) * (1 - sk01(tol * 0.45, tol, d)) * sk01(lo, lo + 0.23, q) * (1 - sk01(1.5, 1.9, q));
    }
    // the mean skin colour inside a rectangle (a loose skin rule; near the anchor tone when one is given), null if too few
    function skinTone(px, w, h, rect, skip, anchor) {
      var s = [0, 0, 0], n = 0;
      for (var y = Math.floor(rect[1] * h); y < Math.min(h, Math.ceil(rect[3] * h)); y++) for (var x = Math.floor(rect[0] * w); x < Math.min(w, Math.ceil(rect[2] * w)); x++) {
        if (inRect(skip, (x + 0.5) / w, (y + 0.5) / h)) continue;
        var i = 4 * (y * w + x), r = px[i], g = px[i + 1], b = px[i + 2];
        if (r > 90 && r > g && g > b && r - b > 25 && r - g < 90 && (!anchor || skinW(r, g, b, anchor, 0.08, 0.72) > 0.5)) { s[0] += r; s[1] += g; s[2] += b; n++; }
      }
      return n > 20 ? [s[0] / n, s[1] / n, s[2] / n] : null;
    }
    // recolour the skin of an RGBA picture in place, rectangle by rectangle (each measures its own skin tone near the anchor)
    function skinPx(px, w, h, to, rects, skip, anchor) {
      var n = 0;
      (rects || [[0, 0, 1, 1]]).forEach(function (rc) {
        var ref = skinTone(px, w, h, rc, skip, anchor) || anchor; if (!ref) return;
        var f = [to[0] / ref[0], to[1] / ref[1], to[2] / ref[2]], Y0 = 0.299 * ref[0] + 0.587 * ref[1] + 0.114 * ref[2];
        for (var y = Math.floor(rc[1] * h); y < Math.min(h, Math.ceil(rc[3] * h)); y++) for (var x = Math.floor(rc[0] * w); x < Math.min(w, Math.ceil(rc[2] * w)); x++) {
          if (inRect(skip, (x + 0.5) / w, (y + 0.5) / h)) continue;
          var i = 4 * (y * w + x), r = px[i], g = px[i + 1], b = px[i + 2], k = skinW(r, g, b, ref); if (k < 0.004) continue;
          var q = (0.299 * r + 0.587 * g + 0.114 * b) / Y0;
          px[i] = r + (0.3 * r * f[0] + 0.7 * to[0] * q - r) * k; px[i + 1] = g + (0.3 * g * f[1] + 0.7 * to[1] * q - g) * k; px[i + 2] = b + (0.3 * b * f[2] + 0.7 * to[2] * q - b) * k; n += k;
        }
      });
      return n;
    }
    // once per model: the head first (it gives the face tone), then the body. The recoloured picture goes on a new texture (the
    // old one's settings) that replaces the map in the cached scene's materials, so every copy of the person (and every material
    // clone made after) shows it.
    function darken(sc, kind) {
      if (sc.userData.skin || !doc || !SKIN[kind]) return; sc.userData.skin = true;
      var mats = {}; sc.traverse(function (o) { if (o.isMesh) [].concat(o.material).forEach(function (m) { var p = /_(head|body)$/.exec(m.name || ''); if (p && m.map) (mats[p[1]] = mats[p[1]] || []).push(m); }); });
      var anchor = null;
      ['head', 'body'].forEach(function (part) {
        var tx = mats[part] && mats[part][0].map, im = tx && tx.image; if (!im || !im.width) return;
        try {
          var c = doc.createElement('canvas'); c.width = im.width; c.height = im.height; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
          var d = x.getImageData(0, 0, c.width, c.height);
          if (part === 'head') { anchor = skinTone(d.data, c.width, c.height, FACE, null, null); if (!anchor) return; skinPx(d.data, c.width, c.height, SKIN[kind].to, null, null, anchor); }
          else if (anchor) skinPx(d.data, c.width, c.height, SKIN[kind].to, SKIN[kind].body, null, anchor);
          else return;
          x.putImageData(d, 0, 0);
          var nt = new R.Texture(c); ['flipY', 'colorSpace', 'encoding', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'channel', 'name'].forEach(function (k) { if (k in tx) nt[k] = tx[k]; });
          nt.userData = { skin: kind }; nt.needsUpdate = true;
          mats[part].forEach(function (m) { if (m.map === tx) m.map = nt; });
        } catch (e) { console.warn('V3W skin', kind, part, e); }
      });
    }
    // a person at true scale, feet on y = 0, facing +Z, origin under the pelvis. pose: 'stand' | 'sit'
    W.person = function (kind, pose) {
      kind = PEOPLE.indexOf(kind) >= 0 ? kind : PEOPLE[0]; pose = pose === 'sit' ? 'sit' : 'stand';
      return glb(kind).then(function (sc) {
        darken(sc, kind);
        var src = sc.getObjectByName(pose) || sc.children[0], o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true);
        var b = new R.Box3().setFromObject(o), g = new R.Group(); g.add(o); g.name = 'v3person:' + kind + ':' + pose;
        g.userData = { v3: 'person', v2: true, kind: kind, pose: pose, height: +(b.max.y - b.min.y).toFixed(3), kg: 75 };
        return g;
      });
    };
    W.person.skin = { kinds: SKIN, tone: skinTone, px: skinPx, weight: skinW };
    // furniture at true scale, standing on y = 0, centred on the origin. kind: table desk chair plastic_chair shelf sofa
    W.furniture = function (kind) {
      if (!FURN[kind]) kind = 'table';
      return glb(kind).then(function (sc) {
        var o = sc.clone(true); o.scale.multiplyScalar(FURN[kind].scale || 1); o.updateMatrixWorld(true); var b = new R.Box3().setFromObject(o), c = b.getCenter(V()), g = new R.Group();
        o.position.set(-c.x, -b.min.y, -c.z); o.rotation.y = 0; g.add(o); g.rotation.y = FURN[kind].yaw; g.name = 'v3furniture:' + kind;
        var sz = b.getSize(V()); g.userData = { v3: 'furniture', v2: true, kind: kind, size: [+sz.x.toFixed(3), +sz.y.toFixed(3), +sz.z.toFixed(3)] };
        return g;
      });
    };
    // live load made visible: people and furniture scattered on a floor area. rect: { x0, x1, z0, z1, y }; density 0..1
    // (0 empty, 0.5 a normal room, 1 crowded). o: { seed, avoid: [{x0,x1,z0,z1}], people: [...kinds], sets, standing }.
    // Returns a Promise of the new group (it is added to the given group at once); its userData.live = { people, furniture }.
    W.liveLoad = function (group, rect, density, o) {
      o = o || {}; density = Math.max(0, Math.min(1, density == null ? 0.5 : density));
      var rnd = rng(o.seed || 77), g = new R.Group(); g.name = 'v3live'; g.userData.v2 = true; g.userData.live = { people: 0, furniture: 0 }; group.add(g);
      var w = rect.x1 - rect.x0, d = rect.z1 - rect.z0, A = w * d, kinds = o.people || ['man_suit', 'woman_casual', 'man_casual'], jobs = [], used = (o.avoid || []).map(function (r) { return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, r: Math.hypot(r.x1 - r.x0, r.z1 - r.z0) / 2 }; });
      function spot(r, margin) { for (var t = 0; t < 60; t++) { var x = rect.x0 + margin + rnd() * Math.max(0, w - 2 * margin), z = rect.z0 + margin + rnd() * Math.max(0, d - 2 * margin), ok = true;
        for (var i = 0; i < used.length; i++) if (Math.hypot(x - used[i].x, z - used[i].z) < r + used[i].r) { ok = false; break; } if (ok) { used.push({ x: x, z: z, r: r }); return { x: x, z: z }; } } return null; }
      function put(p, x, z, ry) { return p.then(function (obj) { obj.position.set(x, rect.y || 0, z); obj.rotation.y = ry; g.add(obj); g.userData.live[obj.userData.v3 === 'person' ? 'people' : 'furniture']++; dirty(); return obj; }); }
      var sets = o.sets != null ? o.sets : Math.round(density * A / 10), standing = o.standing != null ? o.standing : Math.round(density * A / 7), pi = 0;
      for (var s = 0; s < sets; s++) { // a table with chairs, some of them taken
        var c = spot(1.25, 1.1); if (!c) break; var ry = Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.3, desk = rnd() < 0.4;
        jobs.push(put(W.furniture(desk ? 'desk' : 'table'), c.x, c.z, ry));
        var seats = desk ? [[0, -0.55, 0]] : [[0, -0.72, 0], [0, 0.72, Math.PI]].concat(rnd() < 0.5 ? [[-0.95, 0, Math.PI / 2]] : []);
        seats.forEach(function (st) { var cs = Math.cos(ry), sn = Math.sin(ry), x = c.x + st[0] * cs + st[1] * sn, z = c.z - st[0] * sn + st[1] * cs, r2 = ry + st[2];
          jobs.push(put(W.furniture(rnd() < 0.5 ? 'chair' : 'plastic_chair'), x, z, r2));
          if (rnd() < 0.45 + density * 0.4) jobs.push(put(W.person(kinds[pi++ % kinds.length], 'sit'), x, z, r2)); });
      }
      if (density > 0.25 && w > 3) { var sx = rect.x0 + 0.9 + rnd() * Math.max(0, w - 1.8); used.push({ x: sx, z: rect.z0 + 0.3, r: 0.7 }); jobs.push(put(W.furniture('shelf'), sx, rect.z0 + 0.28, 0)); }
      if (density > 0.55 && d > 4) { var sz = rect.z0 + 1.2 + rnd() * Math.max(0, d - 2.4); used.push({ x: rect.x0 + 0.55, z: sz, r: 1.1 }); jobs.push(put(W.furniture('sofa'), rect.x0 + 0.55, sz, Math.PI / 2)); }
      for (var k = 0; k < standing; k++) { var q = spot(0.42, 0.45); if (!q) break; jobs.push(put(W.person(kinds[pi++ % kinds.length], 'stand'), q.x, q.z, rnd() * Math.PI * 2)); }
      return Promise.all(jobs).then(function () { dirty(); return g; });
    };
    // warm the cache in the background after the first screen (models, loader, textures)
    W.preload = function (o) {
      o = o || {}; var run = function () { (o.textures || []).forEach(function (n) { tex(n); }); (o.models || PEOPLE.concat(Object.keys(FURN))).forEach(function (m) { glb(m).catch(function (e) { console.warn('V3W preload', m, e); }); }); };
      if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 4000 }); else setTimeout(run, 1200);
    };
    return W;
  }

  window.V3WorldFor = make;
  var R0 = window.__V3_THREE || (window.__eng && window.__eng.R);
  if (R0) window.V3W = make(R0, {});
})(typeof window !== 'undefined' ? window : globalThis);

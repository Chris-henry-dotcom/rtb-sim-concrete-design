/* BDCBD501 S1 loads and reactions lab v2: materials and See inside (V2-01). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Loaded after design.js; uses only window.__S1. Textures and shader snippets follow S4's v2look.js (the pattern).
   - Normal view: cast concrete beam and columns (world space texture, pores, damp patches, formwork joints, darker at
     the column heads under the beam), real steel bearings. No utilisation colour, no strip, no pill.
   - See inside: the beam as a faint glassy volume, ribbed bars (3 Ø16 bottom, 2 Ø12 top) and Ø8 links at 200 with
     cover 25 (the picture section of today's lab; this lab checks equilibrium only).
   - Highlights only while a failure runs: S.v2.look.hot(x0, x1) tints the bottom bars between x0 and x1. */
(function () {
  'use strict';
  var S = window.__S1; if (!S) { console.error('v2look.js: design.js missing'); return; }
  var R = S.R, U = S.U, ui = S.ui, G = S.geo, X = S.X0;
  var W = window.V3W || null; // v3: photo textured cast concrete and rusty steel from _v3/world/v3world.js; without it the v2 look stays
  S.v2 = S.v2 || {};
  var JOINT_B = 2.4, KICK = 0.075; // plywood sheet length along the beam; kicker line height above the ground on the columns (m)


  // ---------- procedural textures (tileable value noise; made once)
  function hash(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y, p, s) { // periodic value noise, period p lattice cells
    var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    var a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(u, v, p, s, oct) { var t = 0, a = 0.5, n = 0; for (var o = 0; o < oct; o++) { t += a * vnoise(u * p, v * p, p, s + o); n += a; a *= 0.5; p *= 2; } return t / n; }
  function canvasTex(n, fill, data) {
    var c = document.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'), im = x.createImageData(n, n); fill(im.data, n); x.putImageData(im, 0, 0);
    var t = new R.CanvasTexture(c); t.wrapS = t.wrapT = R.RepeatWrapping; t.anisotropy = 8;
    if (!data) t.colorSpace = R.SRGBColorSpace;
    return t;
  }
  // concrete colour (rgb) and height (alpha: 1 = surface, low = pore)
  var CONC = canvasTex(512, function (d, n) {
    var pores = new Float32Array(n * n);
    for (var k = 0; k < 1400; k++) { // blowholes and pinholes on the formed face
      var px = hash(k, 1, 9) * n, py = hash(k, 2, 9) * n, r = 0.6 + Math.pow(hash(k, 3, 9), 4) * 3.2;
      for (var yy = Math.floor(py - r - 1); yy <= py + r + 1; yy++) for (var xx = Math.floor(px - r - 1); xx <= px + r + 1; xx++) {
        var dd = Math.hypot(xx - px, yy - py); if (dd > r) continue;
        var i = ((yy + n) % n) * n + ((xx + n) % n); pores[i] = Math.max(pores[i], 1 - dd / r * 0.6);
      }
    }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i = y * n + x;
      var big = fbm(u, v, 3, 1, 3), mid = fbm(u, v, 12, 5, 3), fine = hash(x, y, 7);
      var g = 176 + (big - 0.5) * 26 + (mid - 0.5) * 14 + (fine - 0.5) * 6;
      var cloud = fbm(u, v, 5, 11, 2); g -= cloud > 0.62 ? (cloud - 0.62) * 45 : 0; // darker damp patches
      var p = pores[i]; g = g * (1 - 0.4 * p);
      d[i * 4] = Math.min(255, g + 3); d[i * 4 + 1] = Math.min(255, g + 2); d[i * 4 + 2] = Math.min(255, g - 2);
      d[i * 4 + 3] = 255;
    }
  });
  var CONCH = canvasTex(512, function (d, n) { // height (data)
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i = y * n + x, h = 150 + (fbm(u, v, 24, 21, 3) - 0.5) * 120 + (hash(x, y, 3) - 0.5) * 40;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.max(0, Math.min(255, h)); d[i * 4 + 3] = 255;
    }
  }, true);
  var STEEL = canvasTex(256, function (d, n) { // mill scale dark grey with light rust patches
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i = y * n + x, m = fbm(u, v, 6, 31, 4), f = hash(x, y, 5);
      var rust = 0.8 * Math.max(0, Math.min(1, (m - 0.56) * 4 + (f - 0.5) * 0.6));
      var g = 104 + (fbm(u, v, 16, 41, 2) - 0.5) * 26 + (f - 0.5) * 14;
      d[i * 4] = g + rust * (122 - g); d[i * 4 + 1] = g - 2 + rust * (68 - g); d[i * 4 + 2] = g - 4 + rust * (38 - g); d[i * 4 + 3] = 255;
    }
  });

  // ---------- shader snippets
  var VW = ['varying vec3 vWP; varying vec3 vWN;', ''].join('\n');
  function vertWorld(sh) {
    sh.vertexShader = VW + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
  }
  var BUMPFN = [
    'vec3 lkPerturb(vec3 sp, vec3 sn, vec2 dH, float fd){',
    ' vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;',
    ' vec3 g = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - g); }'].join('\n');
  // triplanar sample of a world-space texture (tile k metres)
  var TRI = [
    'vec4 lkTri(sampler2D t, vec3 p, vec3 n, float k){',
    ' vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);',
    ' return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k + 0.37) * w.y + texture2D(t, p.xy / k + 0.71) * w.z; }'].join('\n');

  // concrete: 'beam' (vertical formwork joints every 0.6 m on the side faces) or 'col' (lift joints, AO under the beam)
  function concMat(role) {
    var u = { uY: { value: new R.Vector2(G.SOF, G.TOP) }, tH: { value: CONCH }, tC: { value: CONC } };
    var m = new R.MeshStandardMaterial({ color: role === 'col' ? 0xfff6ea : 0xffffff, roughness: 0.93, metalness: 0 });
    m.userData.u = u; m.userData.look = 'conc';
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec2 uY; uniform sampler2D tH; uniform sampler2D tC;\n' +
        TRI + '\n' + BUMPFN + '\n' + 'float lkHash(float n){ return fract(sin(n * 91.345) * 47453.21); }\n' +
        sh.fragmentShader
          .replace('#include <map_fragment>', [
            'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP, lkN, 0.9);',
            'float lkH = lkTri(tH, vWP, lkN, 0.45).r * 0.6 + lkc.r * 0.6;',
            'float lkAo = 1.0;',
            role === 'beam' ? [
              // review M3 (S1): plywood sheet joints 2.4 m apart, very faint; no horizontal line, no block look
              ' float lt = vWP.x / ' + JOINT_B.toFixed(2) + '; float lj = abs(fract(lt + 0.5) - 0.5) * ' + JOINT_B.toFixed(2) + ';',
              ' float side = step(0.5, abs(lkN.z));',
              ' float lw = max(fwidth(vWP.x), 0.0005); float gr = side * (1.0 - smoothstep(0.0008, 0.0008 + 1.5 * lw, lj)) * clamp(0.003 / lw, 0.15, 1.0); lkH -= gr * 0.08;',
              ' lkc.rgb *= 1.0 - 0.025 * gr;',
              ' lkAo *= mix(0.8, 1.0, smoothstep(0.0, 0.08, vWP.y - uY.x)) * mix(0.85, 1.0, smoothstep(0.0, 0.05, uY.y - vWP.y));'].join('\n') : [
              // review M3 (S1): one faint kicker line at the column base only, no lift joints (no block courses)
              ' float lj = abs(vWP.y - ' + KICK.toFixed(3) + ');',
              ' float side = 1.0 - step(0.5, abs(lkN.y));',
              ' float lw = max(fwidth(vWP.y), 0.0005); float gr = side * (1.0 - smoothstep(0.0012, 0.0012 + 1.5 * lw, lj)) * clamp(0.004 / lw, 0.25, 1.0); lkH -= gr * 0.15;',
              ' lkc.rgb *= 1.0 - 0.05 * gr;',
              ' lkAo *= mix(0.6, 1.0, smoothstep(0.0, 0.4, uY.x - vWP.y)) * mix(0.7, 1.0, smoothstep(0.0, 0.3, vWP.y));'].join('\n'),
            'diffuseColor.rgb *= lkc.rgb * 1.05 * lkAo;'].join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.012, faceDirection);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - (lkH - 0.9) * 0.08, 0.6, 1.0);');
    };
    m.customProgramCacheKey = function () { return 'v2look-s1-conc-' + role; };
    return m;
  }
  // steel: world-space rust; warm tint only inside the hot zone while a failure runs (S.v2.look.hot)
  var HI = { uZ: { value: new R.Vector4(0, 0, -1, -1) }, uHi: { value: 0 }, tS: { value: STEEL } };
  // MED-1 (delta review): only the bottom bars carry the hot rim (their own material, steelHot); links and top bars never do
  function steelMat(hotOK) {
  var steel = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.3 });
  steel.userData.look = 'steel';
  steel.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, HI);
    sh.uniforms.uOK = { value: hotOK ? 1 : 0 };
    vertWorld(sh);
    sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uZ; uniform float uHi; uniform float uOK; uniform sampler2D tS;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', (W ? 'vec2 lku = vec2((vWP.y + vWP.z) * 2.2 + vWP.x * 0.3, vWP.x * 1.6); vec4 lks = texture2D(tS, lku * 3.0); vec4 lkb = texture2D(tS, lku * 0.37 + 0.2); lks.rgb = mix(vec3(0.45, 0.24, 0.12), lks.rgb * 1.4, lks.a); diffuseColor.rgb *= mix(vec3(0.19, 0.18, 0.17), lks.rgb, 0.4 + 0.6 * smoothstep(0.2, 0.5, mix(0.4, lkb.r, lkb.a)));\n' : 'vec4 lks = texture2D(tS, vec2((vWP.y + vWP.z) * 2.2 + vWP.x * 0.3, vWP.x * 1.6)); diffuseColor.rgb *= lks.rgb * 1.15;\n') +
        'float lkRust = clamp((lks.r - lks.b) * 4.0, 0.0, 1.0);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, lkRust);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.15, lkRust);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
        // soft ends: the rim fades in and out over 0.15 m at x0 and x1 (no hard edge where the zone ends)
        ' float lkz = uOK * step(uZ.x, vWP.y) * step(vWP.y, uZ.y) * smoothstep(uZ.z - 0.075, uZ.z + 0.075, vWP.x) * (1.0 - smoothstep(uZ.w - 0.075, uZ.w + 0.075, vWP.x));\n' +
        // R3 (S1 as S4R): the stretched bars keep their dark ribbed steel colour; a soft warm rim light (fresnel)
        // marks them inside the failing zone only, never a flat orange paint
        // MED-1: no constant lift; only the silhouette edge warms (pow 3), so the bar body stays dark ribbed steel
        ' float lkRim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0);\n' +
        ' totalEmissiveRadiance += vec3(1.0, 0.62, 0.32) * (0.6 * lkRim) * uHi * lkz;');
  };
  steel.customProgramCacheKey = function () { return 'v2look-s1-steel-r3b' + (hotOK ? 'h' : '') + (W ? '-v3' : ''); };
  return steel;
  }
  var steel = steelMat(false), steelHot = steelMat(true);
  if (W) HI.tS.value = W.tex('steel_rust'); // v3 (image 09): orange brown rust over dark mill scale
  function glassMat(op) {
    var m = new R.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.12, metalness: 0, transparent: true, opacity: op || 0.09, depthWrite: false });
    m.userData.look = 'glass';
    m.onBeforeCompile = function (sh) {
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader
        .replace('#include <dithering_fragment>', [
          ' float lkF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);',
          ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.96, 1.0), lkF * 0.55);',
          ' gl_FragColor.a = clamp(opacity + lkF * 0.4, 0.0, 0.55);',
          '#include <dithering_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'v2look-s1-glass' + (op ? 'f' : ''); };
    return m;
  }
  var MAT = { beam: concMat('beam'), col: concMat('col'), glass: glassMat(), glassFail: glassMat(0.5), steel: steel, steelHot: steelHot,
    bearing: new R.MeshStandardMaterial({ color: 0x3d434a, roughness: 0.55, metalness: 0.55 }) };
  MAT.pad = MAT.col;
  if (W) { // v3 (images 08, 10, 17): real cast concrete with board marks; See inside is the same concrete, thin, never blue glass
    MAT.beam = W.mat.concrete({ marks: 'boards', key: 's1beam' }); MAT.col = W.mat.concrete({ marks: 'boards', key: 's1col' });
    MAT.pad = W.mat.concrete({ marks: 'pour', key: 's1pad' });
    [['glass', 0.3, 's1inside'], ['glassFail', 0.55, 's1insideF']].forEach(function (q) {
      var m = W.mat.concrete({ marks: 'none', key: q[2], tone: 1.5 }); m.transparent = true; m.opacity = q[1]; m.depthWrite = false; m.userData.look = 'glass'; MAT[q[0]] = m; });
    MAT.bearing = new R.MeshStandardMaterial({ color: 0x6d737a, roughness: 0.45, metalness: 0.7 }); // galvanised bearing steel
  }
  // the shared materials of design.js (buildStatic uses M.pier / M.pad / M.steel)
  S.M.pier = MAT.col; S.M.pad = MAT.pad; S.M.steel = MAT.bearing; S.M.bar = steel; S.M.link = steel;

  // ribbed bar along x (geometry along the beam so design.js bend() moves it with the beam)
  var barGeo = {};
  function ribbed(dia, L) {
    var k = dia + ':' + L.toFixed(3); if (barGeo[k]) return barGeo[k];
    var r = dia / 2000, pitch = 0.7 * dia / 1000, seg = Math.min(1600, Math.ceil(L / (pitch / 3)));
    var g = new R.CylinderGeometry(r, r, L, 8, seg, false);
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), ph = ((y / pitch) % 1 + 1) % 1;
      var f = 1 + 0.09 * (ph < 0.22 ? Math.sin(ph / 0.22 * Math.PI) : 0) + (Math.abs(Math.cos(a)) > 0.97 ? 0.07 : 0);
      p.setXYZ(i, x * f, y, z * f);
    }
    g.rotateZ(-Math.PI / 2); g.computeVertexNormals(); barGeo[k] = g;
    return g;
  }
  function flex(geo, mat, x, y, z) {
    var m = new R.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true;
    m.userData.base = Float32Array.from(geo.attributes.position.array); return m;
  }
  // See inside: plain ribbed bars and links, cover 25, links Ø8 at 200 (the picture section, design.js buildInside)
  S.X.inside = function () {
    var g = S.groups.gIn, L = S.st.L, Lb = L + 0.4, cv = 0.025, lk = 0.008, B = G.B, H = G.H;
    U.clear(g);
    var yb = G.SOF + cv + lk + 0.008, yt = G.TOP - cv - lk - 0.006, zb = B / 2 - cv - lk - 0.008, zt = B / 2 - cv - lk - 0.006;
    [-zb, 0, zb].forEach(function (z) { var m = flex(ribbed(16, Lb - 0.06).clone(), steelHot, G.CX, yb, z); m.userData.bottom = true; g.add(m); });
    [-zt, zt].forEach(function (z) { g.add(flex(ribbed(12, Lb - 0.06).clone(), steel, G.CX, yt, z)); });
    var n = Math.floor((Lb - 0.1) / 0.2) + 1, x0 = G.CX - (n - 1) * 0.1, hw = B / 2 - cv - lk / 2, hh = H / 2 - cv - lk / 2;
    var shapeL = new R.Shape(), rr = 0.016;
    shapeL.moveTo(-hw + rr, -hh); shapeL.lineTo(hw - rr, -hh); shapeL.quadraticCurveTo(hw, -hh, hw, -hh + rr); shapeL.lineTo(hw, hh - rr);
    shapeL.quadraticCurveTo(hw, hh, hw - rr, hh); shapeL.lineTo(-hw + rr, hh); shapeL.quadraticCurveTo(-hw, hh, -hw, hh - rr);
    shapeL.lineTo(-hw, -hh + rr); shapeL.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    var pts = shapeL.getSpacedPoints(48).map(function (p) { return new R.Vector3(0, p.y, p.x); });
    var tube = new R.TubeGeometry(new R.CatmullRomCurve3(pts, true), 64, lk / 2, 6, true);
    for (var i = 0; i < n; i++) {
      var m = new R.Mesh(tube, steel); m.position.set(x0 + i * 0.2, G.SOF + H / 2, 0); m.userData.y0 = G.SOF + H / 2; g.add(m);
    }
  };
  // beam: concrete at rest, glassy in See inside (design.js beamLook calls this)
  S.X.beamLook = function (beam, eye, fail) {
    if (!beam) return;
    beam.material = eye ? (fail ? MAT.glassFail : MAT.glass) : MAT.beam; beam.castShadow = !eye; U.dirty = true;
  };
  // tint the bottom bars between x0 and x1 (world x) while a failure runs; hot(null) clears
  function hot(x0, x1, k, dy) { // dy: how far the bars sag below their rest level (review H1: the zone follows the sag)
    if (x0 === null || x0 === undefined) { HI.uHi.value = 0; U.dirty = true; return; }
    HI.uZ.value.set(G.SOF - (dy || 0) - 0.02, G.SOF + 0.08, x0, x1); HI.uHi.value = k === undefined ? 1 : k; U.dirty = true;
  }
  S.v2.look = { MAT: MAT, hot: hot, hotZone: function () { return HI.uHi.value > 0 ? { y0: HI.uZ.value.x, y1: HI.uZ.value.y, x0: HI.uZ.value.z, x1: HI.uZ.value.w } : null; },
    ribbed: ribbed, flex: flex, textures: { CONC: CONC, CONCH: CONCH, STEEL: STEEL } };
  S.ui.builtL = -1; S.req(); // rebuild with the v2 materials
})();

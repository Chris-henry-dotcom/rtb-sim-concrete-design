/* BDCBD501 S2 slab lab v2: materials, See inside (V2-01). Seam file (fix/V2-PATTERN.md section 4).
   Loaded after design.js; uses only window.__S2 (design.js internals and the v2 hook bus).
   - Normal view: cast concrete from generated textures (pores, damp patches, colour variation), plywood formwork
     joints on the slab soffit, darker where the soffit meets the beams and at the column feet (fake AO). Steel: dark
     ribbed bars with light rust. Never coloured by utilisation (the utilisation map stays hidden).
   - See inside: the concrete is a faint glassy volume (low opacity, edge brightening, no depth write); the bars are
     drawn by this file at their real cover, spacing and layer (main or short span bars at the bottom).
   - Highlights only while a failure runs or is shown: v2fail.js names the failing direction and zone
     (S.v2.look.hot); only those bars, only inside the zone, glow warm.
   - S.v2.look.highlights(): [{ part, rect }] in canvas client px, [] while nothing fails. */
(function () {
  'use strict';
  var S = window.__S2; if (!S) { console.error('v2look.js: design.js missing'); return; }
  var R = S.R, U = S.U, ui = S.ui;
  S.v2 = S.v2 || {};
  var HS = S.HS || 2.7, BW = S.BW || 0.23;
  var PLY = [1.22, 2.44]; // plywood sheet on the soffit formwork (m): typical

  // ---------- procedural textures (tileable value noise; made once). Same recipe as S4 (column).
  function hash(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y, p, s) {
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
    if (!data && R.SRGBColorSpace) t.colorSpace = R.SRGBColorSpace;
    return t;
  }
  var CONC = canvasTex(512, function (d, n) {
    var pores = new Float32Array(n * n);
    for (var k = 0; k < 1400; k++) {
      var px = hash(k, 1, 9) * n, py = hash(k, 2, 9) * n, r = 0.6 + Math.pow(hash(k, 3, 9), 4) * 3.2;
      for (var yy = Math.floor(py - r - 1); yy <= py + r + 1; yy++) for (var xx = Math.floor(px - r - 1); xx <= px + r + 1; xx++) {
        var dd = Math.hypot(xx - px, yy - py); if (dd > r) continue;
        var i = ((yy + n) % n) * n + ((xx + n) % n); pores[i] = Math.max(pores[i], 1 - dd / r * 0.6);
      }
    }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i2 = y * n + x;
      var big = fbm(u, v, 3, 1, 3), mid = fbm(u, v, 12, 5, 3), fine = hash(x, y, 7);
      var g = 176 + (big - 0.5) * 26 + (mid - 0.5) * 14 + (fine - 0.5) * 6;
      var cloud = fbm(u, v, 5, 11, 2); g -= cloud > 0.62 ? (cloud - 0.62) * 45 : 0;
      g = g * (1 - 0.4 * pores[i2]);
      d[i2 * 4] = Math.min(255, g + 3); d[i2 * 4 + 1] = Math.min(255, g + 2); d[i2 * 4 + 2] = Math.min(255, g - 2); d[i2 * 4 + 3] = 255;
    }
  });
  var CONCH = canvasTex(512, function (d, n) {
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i = y * n + x, h = 150 + (fbm(u, v, 24, 21, 3) - 0.5) * 120 + (hash(x, y, 3) - 0.5) * 40;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.max(0, Math.min(255, h)); d[i * 4 + 3] = 255;
    }
  }, true);
  var STEEL = canvasTex(256, function (d, n) {
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = x / n, v = y / n, i = y * n + x, m = fbm(u, v, 6, 31, 4), f = hash(x, y, 5);
      var rust = 0.8 * Math.max(0, Math.min(1, (m - 0.56) * 4 + (f - 0.5) * 0.6));
      var g = 104 + (fbm(u, v, 16, 41, 2) - 0.5) * 26 + (f - 0.5) * 14;
      d[i * 4] = g + rust * (122 - g); d[i * 4 + 1] = g - 2 + rust * (68 - g); d[i * 4 + 2] = g - 4 + rust * (38 - g); d[i * 4 + 3] = 255;
    }
  });

  // ---------- shader snippets
  function vertWorld(sh) {
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n vec4 lkW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n lkW = instanceMatrix * lkW;\n#endif\n' +
      ' vWP = (modelMatrix * lkW).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
  }
  var BUMPFN = [
    'vec3 lkPerturb(vec3 sp, vec3 sn, vec2 dH, float fd){',
    ' vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;',
    ' vec3 g = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - g); }'].join('\n');
  var TRI = [
    'vec4 lkTri(sampler2D t, vec3 p, vec3 n, float k){',
    ' vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);',
    ' return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k + 0.37) * w.y + texture2D(t, p.xy / k + 0.71) * w.z; }'].join('\n');

  // concrete. role 'slab': plywood joints on the soffit, darker next to the beams; role 'rc' (beams, columns, pads):
  // darker at the column feet and just under the slab. uP = panel centre x, z and half clear spans (world).
  function concMat(role, seed) {
    var u = { uP: { value: new R.Vector4(0, 0, 2, 5) }, uY: { value: new R.Vector2(0, HS) }, tH: { value: CONCH }, tC: { value: CONC } };
    var m = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 });
    m.userData.u = u; m.userData.look = 'conc';
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uP; uniform vec2 uY; uniform sampler2D tH; uniform sampler2D tC;\n' +
        TRI + '\n' + BUMPFN + '\n' + sh.fragmentShader
          .replace('#include <map_fragment>', [
            'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP + vec3(' + seed.toFixed(2) + '), lkN, 0.9);',
            'float lkH = lkTri(tH, vWP, lkN, 0.45).r * 0.6 + lkc.r * 0.6;',
            'float lkAo = 1.0;',
            role === 'slab' ? [
              ' float sof = step(lkN.y, -0.5);',
              ' vec2 lq = vec2(vWP.x - uP.x, vWP.z - uP.y) / vec2(' + PLY[0].toFixed(2) + ', ' + PLY[1].toFixed(2) + ');',
              ' vec2 lj = abs(fract(lq + 0.5) - 0.5) * vec2(' + PLY[0].toFixed(2) + ', ' + PLY[1].toFixed(2) + ');',
              ' float lw = max(max(fwidth(vWP.x), fwidth(vWP.z)), 0.0005);',
              ' float gr = sof * (1.0 - smoothstep(0.0012, 0.0012 + 1.5 * lw, min(lj.x, lj.y))) * clamp(0.004 / lw, 0.2, 1.0);',
              ' lkH -= gr * 0.7; lkc.rgb *= 1.0 - 0.2 * gr;',
              ' vec2 lc = floor(lq); float lt = fract(sin(dot(lc, vec2(12.9898, 78.233))) * 43758.5453);',
              ' lkc.rgb *= 1.0 + sof * (lt - 0.5) * 0.06;', // each sheet left a slightly different tone
              ' float ed = min(uP.z - abs(vWP.x - uP.x), uP.w - abs(vWP.z - uP.y));',
              ' lkAo *= mix(1.0, mix(0.68, 1.0, smoothstep(0.0, 0.35, ed)), sof);'].join('\n') : [
              ' lkAo *= mix(0.62, 1.0, smoothstep(0.0, 0.35, vWP.y - uY.x));',
              ' lkAo *= mix(1.0, mix(0.72, 1.0, smoothstep(0.0, 0.25, uY.y - vWP.y)), step(abs(lkN.y), 0.5));'].join('\n'),
            'diffuseColor.rgb *= lkc.rgb * 1.05 * lkAo;'].join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.012, faceDirection);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - (lkH - 0.9) * 0.08, 0.6, 1.0);')
          .replace('#include <dithering_fragment>', ' { float lkDown = smoothstep(0.2, 0.8, -lkN.y); float lkL = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));\n' +
            '   gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lkL) * vec3(1.0, 1.0, 1.03) * 1.45 + 0.05, lkDown * 0.85); }\n#include <dithering_fragment>');
    };
    m.customProgramCacheKey = function () { return 'v2look-s2-conc-' + role + seed; };
    return m;
  }

  // steel: per bar direction ('x' short span or main bars, 'z' long span or distribution). Ribs from the axis
  // coordinate as a bump (they fade out with distance). The warm glow only inside the zone HI.uZ (world x0, x1, z0,
  // z1) and only on the direction v2fail.js names (uniform per material).
  var HI = { uZ: { value: new R.Vector4(0, 0, 0, 0) }, uF: { value: new R.Vector2(1, 1) },
    uSeg: { value: [0, 1, 2, 3, 4].map(function () { return new R.Vector4(1e4, 1e4, 1e4, 1e4); }) }, uSegW: { value: 0 }, uHi: { value: 0 }, tS: { value: STEEL } };
  function steelMat(axis) {
    var on = { value: 0 }, m = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.3 });
    m.userData.look = 'steel'; m.userData.on = on;
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, HI, { uOn: on });
      vertWorld(sh);
      var ax = axis === 'x' ? 'vWP.x' : 'vWP.z', ac = axis === 'x' ? 'vWP.z' : 'vWP.x';
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uZ; uniform vec2 uF; uniform vec4 uSeg[5]; uniform float uSegW; uniform float uHi; uniform float uOn; uniform sampler2D tS;\n' + BUMPFN + '\n' + sh.fragmentShader
        .replace('#include <map_fragment>', 'vec4 lks = texture2D(tS, vec2(' + ax + ' * 1.3 + vWP.y * 2.0, ' + ac + ' * 9.0 + vWP.y * 6.0)); diffuseColor.rgb *= lks.rgb * 1.15;\n' +
          'float lkRust = clamp((lks.r - lks.b) * 4.0, 0.0, 1.0);\n' +
          'float lkPh = fract(' + ax + ' / 0.0075); float lkRib = smoothstep(0.0, 0.18, lkPh) * (1.0 - smoothstep(0.18, 0.36, lkPh));\n' +
          'float lkRw = max(fwidth(' + ax + ') / 0.0075, 0.0001); lkRib *= clamp(1.5 - lkRw * 3.0, 0.0, 1.0);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkRib), dFdy(lkRib)) * 0.002, faceDirection);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, lkRust);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.15, lkRust);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
          ' vec2 lkC = 0.5 * (uZ.xz + uZ.yw), lkH = max(0.5 * (uZ.yw - uZ.xz), vec2(0.01)); vec2 lkD = abs(vec2(vWP.x, vWP.z) - lkC) / lkH;\n' +
          ' float lkz = (1.0 - smoothstep(uF.x, 1.0001, lkD.x)) * (1.0 - smoothstep(uF.y, 1.0001, lkD.y));\n' +
          ' if (uSegW > 0.0) { float lkM = 1e4; for (int i = 0; i < 5; i++) { vec2 lkA = uSeg[i].xy, lkB = uSeg[i].zw, lkP = vec2(vWP.x, vWP.z) - lkA, lkE = lkB - lkA;\n' +
          '   float lkT = clamp(dot(lkP, lkE) / max(dot(lkE, lkE), 1e-6), 0.0, 1.0); lkM = min(lkM, length(lkP - lkE * lkT)); }\n' +
          '   lkz *= 1.0 - smoothstep(uSegW * 0.45, uSegW, lkM); }\n' +
          // R3: the bars keep their dark ribbed steel; the zone gets a soft warm rim light (strong at the silhouette) and a faint glow
          ' float lkRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);\n' +
          ' totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * (0.34 + 1.4 * lkRim) * uHi * uOn * lkz + diffuseColor.rgb * 0.22;');
    };
    m.customProgramCacheKey = function () { return 'v2look-s2-steel-' + axis; };
    return m;
  }
  var STEELX = steelMat('x'), STEELZ = steelMat('z'), STEELTX = steelMat('x'), STEELTZ = steelMat('z'); // T: the top mesh (never lit)

  function glassMat(op) {
    var m = new R.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.12, metalness: 0, transparent: true, opacity: op, depthWrite: false });
    m.userData.look = 'glass';
    m.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', [
        ' float lkF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);',
        ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.96, 1.0), lkF * 0.55);',
        ' gl_FragColor.a = clamp(opacity + lkF * 0.4, 0.0, 0.55);',
        '#include <dithering_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'v2look-s2-glass' + op; };
    return m;
  }
  var GLASS = glassMat(0.09), GLASS_B = glassMat(0.16);
  var MATS = {}; // per panel: { slab, rc }
  function matsFor(pn) {
    var k = pn === S.Q ? 'ref' : 'you', o = MATS[k] || (MATS[k] = { slab: concMat('slab', k === 'ref' ? 3.7 : 0), rc: concMat('rc', k === 'ref' ? 1.3 : 0.6) });
    var s = pn.res && pn.res.s, p = pn.g.position;
    if (s) [o.slab, o.rc].forEach(function (m) { m.userData.u.uP.value.set(p.x, p.z, s.lx / 2, s.ly / 2); m.userData.u.uY.value.set(p.y, p.y + HS); });
    return o;
  }

  // ---------- bars: drawn here (ribbed shader steel, real cover and layer), design.js's plain bars hidden
  function barGrid(pn, along, dia, spacing, y, len, width, mat) {
    var r = Math.max(0.006, dia / 2000), n = Math.max(2, Math.floor((width - 0.1) / (spacing / 1000)) + 1);
    var geo = new R.CylinderGeometry(r, r, len, 10, 1, true); geo.rotateZ(Math.PI / 2); if (along === 'z') geo.rotateY(Math.PI / 2);
    var im = new R.InstancedMesh(geo, mat, n), m4 = new R.Matrix4(), w0 = -((n - 1) * spacing / 1000) / 2;
    for (var i = 0; i < n; i++) { var a = w0 + i * spacing / 1000; m4.makeTranslation(along === 'x' ? 0 : a, y, along === 'x' ? a : 0); im.setMatrixAt(i, m4); }
    im.renderOrder = 4; im.castShadow = false; im.userData.v2bars = along; im.userData.v2 = true;
    return im;
  }
  function addBars(pn) {
    var res = pn.res; if (!res || pn.parts.v2bars) return pn.parts.v2bars;
    var s = res.s, W = s.lx + 2 * BW, D = s.ly + 2 * BW, cv = s.cover / 1000;
    var y1 = HS + cv + s.dia / 2000, y2 = HS + cv + s.dia / 1000 + s.dia2 / 2000;
    var g = new R.Group(); g.name = 'v2bars'; g.userData.v2 = true;
    g.add(barGrid(pn, 'x', s.dia, s.s, y1, W - 2 * cv, D - 2 * cv, STEELX));
    g.add(barGrid(pn, 'z', s.dia2, s.s2, y2, D - 2 * cv, W - 2 * cv, STEELZ));
    // v3 (manual image 16): the top mesh, a light mesh near the top face (the distribution bar size and spacing both ways,
    // drawn only: the calc checks the bottom steel); its bars never glow
    var t = s.t / 1000, d2 = s.dia2 / 1000, y3 = HS + t - cv - d2 / 2, y4 = y3 - d2;
    [barGrid(pn, 'z', s.dia2, s.s2, y3, D - 2 * cv, W - 2 * cv, STEELTZ), barGrid(pn, 'x', s.dia2, s.s2, y4, W - 2 * cv, D - 2 * cv, STEELTX)].forEach(function (im) { im.userData.v2top = true; g.add(im); });
    pn.g.add(g); pn.parts.v2bars = g;
    return g;
  }
  function dropBars(pn) { if (pn.parts.v2bars) { pn.g.remove(pn.parts.v2bars); pn.parts.v2bars.children.forEach(function (m) { m.geometry.dispose(); }); pn.parts.v2bars = null; } }

  // See inside for one panel without a rebuild (v2fail.js uses it as the last beat of a failure)
  function eye(pn, on) {
    if (!pn || !pn.g) return;
    var mm = matsFor(pn);
    pn.g.traverse(function (o) {
      if (!o.isMesh || !o.userData.v2role) return;
      var slab = o.userData.v2role === 'slab';
      o.material = on ? (slab ? GLASS : GLASS_B) : (slab ? mm.slab : mm.rc);
      o.castShadow = !on;
    });
    if (on) addBars(pn); else dropBars(pn);
    U.dirty = true;
  }

  // ---------- apply the look after every rebuild (design.js build() empties the panel group and makes new meshes)
  function isConc(o) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.v2) return false;
    var m = o.material; return !!(m && m.isMeshStandardMaterial && !m.userData.look && !m.vertexColors && !(m.emissive && m.emissive.getHex()));
  }
  function skin(pn) {
    if (!pn || !pn.g || !pn.parts || !pn.parts.slab) return;
    var mm = matsFor(pn), slab = pn.parts.slab, eyeOn = !!ui.eye, old = [];
    pn.g.traverse(function (o) {
      if (o.isInstancedMesh && !o.userData.v2) { old.push(o); return; } // design.js plain bars: replaced by ours
      if (!isConc(o)) return;
      o.userData.v2role = o === slab ? 'slab' : 'rc';
      if (o.material && o.material.dispose && o.material !== mm.slab && o.material !== mm.rc) o.material.dispose();
      o.material = eyeOn ? (o === slab ? GLASS : GLASS_B) : (o === slab ? mm.slab : mm.rc);
      o.castShadow = !eyeOn; o.receiveShadow = true;
    });
    old.forEach(function (o) { o.visible = false; });
    pn.parts.v2bars = null; // the group was emptied by the rebuild
    if (eyeOn) addBars(pn);
    if (pn.parts.grad) Object.defineProperty(pn.parts.grad, 'visible', { get: function () { return false; }, set: function () {}, configurable: true });
    slab.userData.v2skin = true;
    U.dirty = true;
  }
  if (S.on) S.on('rebuild', function (pn) { skin(pn); });
  (function watch() { // also catches a rebuild that fires no event (eye toggle, compare)
    requestAnimationFrame(watch);
    [S.P, S.Q].forEach(function (pn) { if (pn && pn.parts && pn.parts.slab && !pn.parts.slab.userData.v2skin) skin(pn); });
    tick();
  })();

  // ---------- highlight: set by v2fail.js; off as soon as the trainee changes the design
  var hot = { x: false, z: false, zone: null, level: 0 }; // o.soft [fx, fz]: the glow fades from fx, fz of the half zone to its edge
  function setHot(o) {
    if (!o) muted = false; // a new design or event: the QA mute ends
    hot.x = !!(o && o.x); hot.z = !!(o && o.z); hot.zone = o && o.zone || null; hot.level = o ? (o.level == null ? 1 : o.level) : 0;
    if (hot.zone) HI.uZ.value.set(hot.zone[0], hot.zone[1], hot.zone[2], hot.zone[3]);
    HI.uF.value.set(o && o.soft ? o.soft[0] : 1, o && o.soft ? o.soft[1] : 1); // where the glow starts to fade (fraction of the half zone)
    // o.lines [[x0, z0, x1, z1], ...] (world, up to 5) and o.band (m): the glow only within band of those lines (yield lines)
    var L = o && o.lines || [];
    HI.uSeg.value.forEach(function (v, i) { var q = L[i]; if (q) v.set(q[0], q[1], q[2], q[3]); else v.set(1e4, 1e4, 1e4, 1e4); });
    HI.uSegW.value = L.length ? (o.band || 0.4) : 0;
    U.dirty = true;
  }
  if (S.on) S.on('change', function () { setHot(null); });
  var lastHi = -1, muted = false;
  function mute(on) { muted = !!on; U.dirty = true; } // QA (__v2.marks): hide the glow only
  function tick() {
    if (!hot) return; // the watch loop starts before this part of the file has run
    var failed = ui.failed === undefined ? true : !!ui.failed || !!(S.v2.fail && S.v2.fail.phase === 'event');
    var lv = failed && hot.zone && !muted ? hot.level : 0;
    STEELX.userData.on.value = hot.x ? 1 : 0; STEELZ.userData.on.value = hot.z ? 1 : 0;
    HI.uHi.value = lv;
    if (lv !== lastHi) { lastHi = lv; U.dirty = true; }
  }

  // ---------- highlights for QA: what is coloured or marked on the member right now
  function boxRect(b) {
    var r = document.getElementById('cv').getBoundingClientRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (zz) {
      var p = new R.Vector3(x, y, zz).project(U.cam); xs.push((p.x + 1) / 2 * r.width); ys.push((1 - p.y) / 2 * r.height); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function highlights() {
    var out = [];
    if (HI.uHi.value > 0 && hot.zone && ui.eye) {
      var z = hot.zone, y = HS + 0.1;
      var two = S.ui.res && S.ui.res.two;
      out.push({ part: (hot.x ? (two ? 'short span bars' : 'main bars') : (two ? 'long span bars' : 'distribution bars')) + ' in the failure zone',
        rect: boxRect(new R.Box3(new R.Vector3(z[0], y - 0.4, z[2]), new R.Vector3(z[1], y, z[3]))) });
    }
    var f = S.v2.fail && S.v2.fail.marks && S.v2.fail.marks();
    if (f) { var bx = new R.Box3().setFromObject(f); if (!bx.isEmpty()) out.push({ part: 'failure marks', rect: boxRect(bx) }); }
    return out;
  }
  S.v2.look = { ready: true, highlights: highlights, hot: setHot, mute: mute, eye: eye, skin: skin, addBars: addBars,
    materials: { steel: [STEELX, STEELZ], glass: GLASS, conc: MATS } };
  [S.P, S.Q].forEach(skin);
})();

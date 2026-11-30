/* BDCBD501 S5 soil and footing lab v2: materials and See inside (V2-01). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Loaded after design.js and v2scene.js; uses only window.__S5. Concrete, steel and glass shaders are the S4 pattern's
   (origin/v2/cdlab-wip-s4 v2look.js, 3555ddc), unchanged.
   - Normal view: cast concrete on the pad and our column (pores, lift joints on the column, darker at the column foot),
     the soil cut in real ground colours (topsoil band, mottled clay, small stones), blinding under the pad. No colour
     by utilisation, no cues.
   - See inside: pad and column as faint glassy volumes; the bottom mesh both ways (X bars at the bottom, Y bars on
     them) at the trainee's bar size, spacing and cover; 4 column starter bars with L feet (typical, to confirm). */
(function () {
  'use strict';
  var S = window.__S5; if (!S) { console.error('v2look.js: design.js missing'); return; }
  var R = S.R, U = S.U;
  var W = window.V3W || null; // v3: photo textures, rusty steel and the cage details come from _v3/world/v3world.js
  S.v2 = S.v2 || {};
  var JOINT = 3.5; // one faint lift line per storey (review-v2-S4 M3: joints every 0.6 m read as blocks)

  // ---------- procedural textures, shaders (S4 pattern v2look.js)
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

  // concrete: role 'col' (formwork joints, AO at both ends) or 'rc' (footing, beams, slab: AO round the column foot)
  function concMat(role) {
    var u = { uC: { value: new R.Vector4(0, 0.15, 0.15, 0) }, uY: { value: new R.Vector2(0.12, 3.12) },
      tH: { value: CONCH }, tC: { value: CONC } };
    var m = new R.MeshStandardMaterial({ color: role === 'col' ? 0xfff3e2 : 0xffffff, roughness: 0.93, metalness: 0 });
    m.userData.u = u; m.userData.look = 'conc';
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uC; uniform vec2 uY; uniform sampler2D tH; uniform sampler2D tC;\n' +
        TRI + '\n' + BUMPFN + '\n' + 'float lkHash(float n){ return fract(sin(n * 91.345) * 47453.21); }\n' +
        sh.fragmentShader
          .replace('#include <map_fragment>', [
            'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP, lkN, 0.9);',
            'float lkH = lkTri(tH, vWP, lkN, 0.45).r * 0.6 + lkc.r * 0.6;',
            'float lkAo = 1.0;',
            role === 'col' ? [
              ' float lt = (vWP.y - uY.x) / ' + JOINT.toFixed(2) + '; float lj = abs(fract(lt + 0.5) - 0.5) * ' + JOINT.toFixed(2) + ';',
              ' float side = 1.0 - step(0.5, abs(lkN.y));',
              ' float lw = max(fwidth(vWP.y), 0.0005); float gr = side * (1.0 - smoothstep(0.0012, 0.0012 + 1.5 * lw, lj)) * clamp(0.004 / lw, 0.25, 1.0); lkH -= gr * 0.7;',
              ' lkc.rgb *= 1.0 + (lkHash(floor(lt) + uC.w) - 0.5) * 0.09;', // each lift a slightly different tone
              ' lkc.rgb *= 1.0 - 0.22 * gr;',
              ' lkAo *= mix(0.62, 1.0, smoothstep(0.0, 0.35, vWP.y - uY.x)) * mix(0.66, 1.0, smoothstep(0.0, 0.3, uY.y - vWP.y));',
              ' float ex = uC.y - abs(vWP.x - uC.x), ez = uC.z - abs(vWP.z);',
              ' lkAo *= mix(0.9, 1.0, smoothstep(0.0, 0.03, max(ex, ez)));'].join('\n') : [
              ' float dc = max(abs(vWP.x - uC.x) - uC.y, abs(vWP.z) - uC.z);',
              ' lkAo *= mix(1.0, mix(0.6, 1.0, smoothstep(0.0, 0.28, dc)), step(0.5, lkN.y) * step(vWP.y, uY.x + 0.01));',
              ' lkAo *= mix(1.0, mix(0.7, 1.0, smoothstep(0.0, 0.2, dc)), step(lkN.y, -0.5));'].join('\n'),
            'diffuseColor.rgb *= lkc.rgb * 1.05 * lkAo;'].join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.012, faceDirection);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - (lkH - 0.9) * 0.08, 0.6, 1.0);');
    };
    m.customProgramCacheKey = function () { return 'v2look-conc-' + role; };
    return m;
  }
  // steel: one shared material, world-space rust texture, warm glow only inside the failing zone while it fails
  var HI = { uZ: { value: new R.Vector4(0, -1, 0, 0) }, uHi: { value: 0 }, tS: { value: STEEL } };
  var steel = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.3 });
  steel.userData.look = 'steel';
  steel.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, HI);
    vertWorld(sh);
    sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uZ; uniform float uHi; uniform sampler2D tS;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', (W ? 'vec2 lku = vec2((vWP.x + vWP.z) * 2.2 + vWP.y * 0.3, vWP.y * 1.6); vec4 lks = texture2D(tS, lku * 3.0); vec4 lkb = texture2D(tS, lku * 0.37 + 0.2); lks.rgb = mix(vec3(0.45, 0.24, 0.12), lks.rgb * 1.4, lks.a); diffuseColor.rgb *= mix(vec3(0.19, 0.18, 0.17), lks.rgb, 0.4 + 0.6 * smoothstep(0.2, 0.5, mix(0.4, lkb.r, lkb.a)));\n' : 'vec4 lks = texture2D(tS, vec2((vWP.x + vWP.z) * 2.2 + vWP.y * 0.3, vWP.y * 1.6)); diffuseColor.rgb *= lks.rgb * 1.15;\n') +
        'float lkRust = clamp((lks.r - lks.b) * 4.0, 0.0, 1.0);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, lkRust);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.15, lkRust);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
        ' float lkz = step(uZ.x, vWP.y) * step(vWP.y, uZ.y) * step(uZ.z, vWP.x) * step(vWP.x, uZ.w);\n' +
        ' totalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * 0.35 * uHi * lkz;');
  };
  steel.customProgramCacheKey = function () { return 'v2look-steel' + (W ? '-v3' : ''); };
  if (W) HI.tS.value = W.tex('steel_rust'); // v3 (image 09): orange brown rust over dark mill scale

  // See inside: faint glassy concrete. 'shell' hides the horizontal faces between the cover slices.
  function glassMat(shell) {
    var m = new R.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false });
    m.userData.look = 'glass';
    m.onBeforeCompile = function (sh) {
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (shell ? ' if (abs(normalize(vWN).y) > 0.5) discard;' : ''))
        .replace('#include <dithering_fragment>', [
          ' float lkF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);',
          ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.96, 1.0), lkF * 0.55);',
          ' gl_FragColor.a = clamp(opacity + lkF * 0.4, 0.0, 0.55);',
          '#include <dithering_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'v2look-glass' + (shell ? 's' : ''); };
    return m;
  }
  var GLASS = glassMat(false), GLASS_SH = glassMat(true), HIDDEN = new R.MeshBasicMaterial({ visible: false });
  // v3 (image 08): See inside shows the concrete itself, thin enough to read the cage, not blue glass
  if (W) { GLASS = W.mat.concrete({ marks: 'none', key: 'inside', tone: 1.5 }); GLASS.transparent = true; GLASS.opacity = 0.32; GLASS.depthWrite = false; GLASS.userData.look = 'glass'; }

  // ---------- soil: the cut faces of the ground (topsoil band, then mottled red clay with small stones), world space
  function soilMat() {
    var u = { tC: { value: CONC } };
    var m = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    m.userData.look = 'soil';
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D tC;\n' + TRI + '\n' + BUMPFN + '\n' + sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP * vec3(1.0, 2.2, 1.0), lkN, 0.7); vec4 lkf = lkTri(tC, vWP, lkN, 0.18);',
          'float lkD = -vWP.y; float lkTop = 1.0 - smoothstep(0.22, 0.34, lkD + (lkc.r - 0.68) * 0.25);',
          'vec3 lkClay = mix(vec3(0.42, 0.36, 0.29), vec3(0.50, 0.44, 0.36), smoothstep(0.55, 0.8, lkc.r));', // grey brown (v3: never red), used only without V3W
          'lkClay = mix(lkClay, vec3(0.36, 0.31, 0.25), smoothstep(0.9, 2.2, lkD) * 0.6);',
          'vec3 lkTs = vec3(0.30, 0.22, 0.16) * (0.85 + 0.3 * lkf.r);',
          'float lkSt = smoothstep(0.42, 0.3, lkf.r) * (1.0 - lkTop);',
          'vec3 lkCol = mix(lkClay * (0.9 + 0.2 * lkf.r), lkTs, lkTop); lkCol = mix(lkCol, vec3(0.55, 0.52, 0.48), lkSt * 0.8);',
          'diffuseColor.rgb = lkCol;'].join('\n'))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkf.r), dFdy(lkf.r)) * 0.02, faceDirection);');
    };
    m.customProgramCacheKey = function () { return 'v2look-soil'; };
    return m;
  }
  var SOIL = soilMat();
  // v3: real cast concrete from photo textures (pour lines on the pad, board marks on the column)
  var CM = W ? { col: W.mat.concrete({ marks: 'boards', key: 'col' }), rc: W.mat.concrete({ marks: 'pour', key: 'pad' }), semi: W.mat.concrete({ marks: 'pour', key: 'semi' }) }
    : { col: concMat('col'), rc: concMat('rc'), semi: concMat('rc') };
  // failure events: the pad as a cut away (real concrete at about 40 % opacity) so the cracks stay on a visible
  // concrete face and the bars and the cone read behind it (review-v2-S4 H1, H2: never cracks floating in x-ray)
  CM.semi.transparent = true; CM.semi.opacity = 0.42; CM.semi.depthWrite = false;
  var BLIND = new R.MeshStandardMaterial({ color: 0x8f8b84, roughness: 1 });

  // ---------- ribbed bars (drawn 2 x true diameter so they read at the lab's distance; owner 07:44Z rule on S4)
  var DRAW = 2;
  var barGeo = {};
  function ribbed(dia, L) {
    var k = dia + ':' + L.toFixed(3); if (barGeo[k]) return barGeo[k];
    var r = DRAW * dia / 2000, pitch = 0.7 * dia / 1000 * DRAW, seg = Math.min(700, Math.ceil(L / (pitch / 4)));
    var g = new R.CylinderGeometry(r, r, L, 10, seg, false); g.translate(0, L / 2, 0);
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), ph = (y / pitch) % 1;
      var f = 1 + 0.075 * (ph < 0.22 ? Math.sin(ph / 0.22 * Math.PI) : 0) + (Math.abs(Math.cos(a)) > 0.97 ? 0.06 : 0);
      p.setXYZ(i, x * f, y, z * f);
    }
    g.computeVertexNormals();
    return (barGeo[k] = g);
  }
  // a bar from a to b (world), ribbed
  function bar(parent, dia, a, b) {
    var d = new R.Vector3().subVectors(b, a), L = d.length(), m = new R.Mesh(ribbed(dia, L), steel);
    m.position.copy(a); m.quaternion.setFromUnitVectors(new R.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; parent.add(m);
    return m;
  }

  // ---------- the member: pad and column skins, See inside (glassy concrete, the bottom mesh both ways, starters)
  var inside = new R.Group(); inside.name = 'v2inside';
  var cageOwn = [];
  var B0 = null; // geometry of the last build (world): { B, h, c, ft, top, cover, dia, s, n }
  function apply() {
    var sc = S.v2.scene && S.v2.scene.info(); if (!sc) return;
    var pad = S.v2.scene.pad, col = S.v2.scene.colMesh;
    if (!W) { CM.col.userData.u.uC.value.set(0, sc.c / 2, sc.c / 2, 0); CM.col.userData.u.uY.value.set(sc.ft, sc.top);
    [CM.rc, CM.semi].forEach(function (m) { m.userData.u.uC.value.set(0, sc.c / 2, sc.c / 2, 0); m.userData.u.uY.value.set(sc.ft, sc.top); }); }
    if (pad) { pad.userData.solid = CM.rc; pad.userData.v2role = 'pad'; }
    if (col) { col.userData.solid = CM.col; col.userData.v2role = 'col'; }
    if (!W) S.v2.scene.fill.children.forEach(function (o) { o.material = o.userData.v2blind ? BLIND : SOIL; });
    eye(!!S.k.eye);
  }
  function eye(on) {
    var sc = S.v2.scene; if (!sc) return;
    [sc.pad, sc.colMesh].forEach(function (m) { if (!m) return; m.material = on ? GLASS : m.userData.solid || m.material; m.castShadow = !on; });
    inside.visible = !!on;
    U.dirty = true;
  }
  // draws the reinforcement of the current design into `ins` (design.js See inside group: world coordinates)
  function drawBars(ins, res) {
    if (inside.parent !== ins) ins.add(inside);
    while (inside.children.length) inside.remove(inside.children[0]);
    var st = S.st, B = st.B, cv = st.cover / 1000, dia = st.dia, phi = dia / 1000, c = S.task().col / 1000, FB = S.FB;
    var n = res && res.mesh ? res.mesh.nX.n : Math.max(2, Math.floor((B - 2 * cv) / (st.s / 1000)) + 1);
    var eff = B - 2 * cv, sp = n > 1 ? eff / (n - 1) : 0, rr = DRAW * phi / 2;
    var y1 = FB + cv + rr, y2 = y1 + 2 * rr; // X bars at the bottom, Y bars on top of them (cover to the lower layer)
    for (var i = 0; i < n; i++) {
      var a = -eff / 2 + i * sp;
      bar(inside, dia, new R.Vector3(-B / 2 + cv, y1, a), new R.Vector3(B / 2 - cv, y1, a));
      bar(inside, dia, new R.Vector3(a, y2, -B / 2 + cv), new R.Vector3(a, y2, B / 2 - cv));
    }
    // column starter bars: 4 bars Ø16 (typical, to confirm: the tasks give no column bars) with an L foot on the mesh,
    // up through the kicker and out of the footing top by a lap of 40 diameters (typical, to confirm)
    var sdia = 16, scv = 0.04 + 0.008, off = c / 2 - scv - DRAW * sdia / 2000, ft = FB + st.h / 1000, up = ft + 40 * sdia / 1000;
    var scI = S.v2.scene && S.v2.scene.info && S.v2.scene.info(), colTop = scI ? scI.top : ft + 2.5;
    if (W) up = colTop + 0.3; // v3 (images 08, 16): the column cage runs from the footing mat up into the beam above
    var yb = y2 + 2 * rr + DRAW * sdia / 2000;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) {
      var x = q[0] * off, z = q[1] * off;
      bar(inside, sdia, new R.Vector3(x, yb, z), new R.Vector3(x, up, z));
      bar(inside, sdia, new R.Vector3(x, yb, z), new R.Vector3(x + q[0] * 0.3, yb, z)); // the L foot, turned outwards
    });
    cageOwn.forEach(function (x) { x.dispose(); }); cageOwn = [];
    if (W) { // v3 (images 08, 09, 16): tie wire at the mesh crossings, links round the column bars from the mat to the slab above
      var pts = [], i2, j2; for (i2 = 0; i2 < n; i2++) for (j2 = 0; j2 < n; j2++) pts.push(new R.Vector3(-eff / 2 + i2 * sp, y1 + rr, -eff / 2 + j2 * sp));
      var tw = W.ties(pts, rr); inside.add(tw); cageOwn.push(tw.geometry);
      var rs = DRAW * sdia / 2000, core = 2 * (off + rs) + DRAW * 8 / 1000, L0 = W.link(core, core, 8, { draw: DRAW, material: steel }); cageOwn.push(L0.geometry);
      for (var yl = yb + 0.12, li = 0; yl < colTop - 0.04; yl += 0.2, li++) { var lk = L0.clone(); lk.position.set(0, yl, 0); lk.rotation.y = (li % 4) * Math.PI / 2; inside.add(lk); } // R8 links at 200 (typical, to confirm)
    }
    B0 = { B: B, h: st.h / 1000, c: c, cover: cv, dia: dia, n: n, sp: sp, y1: y1, y2: y2, rr: rr };
    inside.visible = !!S.k.eye;
    U.dirty = true;
  }
  S.on('inside', function (ins, res) { drawBars(ins, res); apply(); });
  S.on('eye', function (on) { eye(on); });
  S.on('draw', function () { apply(); });

  // ---------- highlights for QA: only v2fail.js marks the member, and only while a failure event runs
  function cutaway(on) {
    var sc = S.v2.scene; if (!sc || !sc.pad) return;
    if (on) { drawBars(S.ins, S.ui.res || S.compute()); sc.pad.material = CM.semi; sc.pad.castShadow = false; inside.visible = true; }
    else eye(!!S.k.eye);
    U.dirty = true;
  }
  S.v2.look = { apply: apply, eye: eye, cutaway: cutaway, drawBars: drawBars, bars: function () { return B0; }, inside: inside,
    materials: { steel: steel, glass: GLASS, conc: CM, soil: W ? W.mat.soil('fill') : SOIL }, ribbed: ribbed, bar: bar, DRAW: DRAW };
  if (S.v2.scene) { S.draw(); }
})();

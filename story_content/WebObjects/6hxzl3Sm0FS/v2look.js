/* BDCBD501 S3 beam lab v2: materials and See inside (V2-01, plan fix/research/v2-plan-S3.md 5.1 and E7; pattern
   fix/V2-PATTERN.md section 4, S4 v2look.js). Loaded after design.js; uses only window.__S3.
   - Normal view: cast concrete (world space texture, pores, damp patches, faint plywood formwork joints every 1.2 m on the
     sides and soffit, darker near the bearings: fake AO), brick piers with mortar joints, concrete bearing pads, dark
     ribbed steel with light rust. No outlines, no glow, never coloured by utilisation.
   - See inside: the beam turns to faint glass (opacity 0.09, fresnel edge brightening, depthWrite off, a thin edge
     outline); bars, hangers and links drawn plainly, about 2.5 times their true diameter (visual only, S4 visDia and
     visLink); the utilisation field plane is hidden.
   - The sag shader (design.js sagMat) stays on every beam material: each onBeforeCompile here calls the original one.
     Note: three.js hands onBeforeCompile the shader with #include lines unresolved, so the sag's text replace found
     nothing and the beam never bent; sagFix() resolves '#include <project_vertex>' first, so the sag now shows.
   Helpers for v2fail.js (builder C) on window.__S3.v2look:
     setXray(on)                 See inside on or off (same as the rail eye button; rebuilds the beam).
     steelGlow(meshes, on, x0, x1) warm rim light (R3: the steel look stays) on the given steel meshes (bars from gIn, or any
                                 mesh using the steel look), only between world x0 and x1 when given; on = false puts the
                                 plain steel back. steelGlow(null, false) clears every glow. Use it only while a failure
                                 runs; design.js rebuilds clear it too.
     bars() -> {bottom: [meshes], hangers: [meshes], links: InstancedMesh|null} of the current See inside build.
     highlights() -> [{part, rect}] in canvas px of what glows now ([] at rest: QA, pattern section 7).
     cut(x, half, depth, on)     crush: the beam top is cut out over x +- half, depth below the top (v2fail fills it).
     brokenMat()                 the beam's concrete for torn faces and flakes (vertex colour darkens the torn faces).
     frame()                     S.X.frame: the shot box (review M2); See inside dollies in on the left half.
     materials {conc, concC, steel, glass, pier, pad}. */
(function () {
  'use strict';
  var S = window.__S3; if (!S) { console.error('v2look.js: design.js missing'); return; }
  var R = S.R, U = S.U, ui = S.ui, M = S.mats, G = S.groups;
  var JOINT = 1.2; // plywood sheet width along the beam (m), formwork joints

  // ---------- procedural textures (tileable value noise; made once; same recipe as S4)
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
    if (!data) t.colorSpace = R.SRGBColorSpace;
    return t;
  }
  var CONC = canvasTex(512, function (d, n) { // colour; pores and pinholes darker
    var pores = new Float32Array(n * n);
    for (var k = 0; k < 1400; k++) {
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
      var cloud = fbm(u, v, 5, 11, 2); g -= cloud > 0.62 ? (cloud - 0.62) * 45 : 0;
      var p = pores[i]; g = g * (1 - 0.4 * p);
      d[i * 4] = Math.min(255, g + 3); d[i * 4 + 1] = Math.min(255, g + 2); d[i * 4 + 2] = Math.min(255, g - 2); d[i * 4 + 3] = 255;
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
  // sagFix: resolve project_vertex so design.js's sag replace finds 'mvPosition = modelViewMatrix * mvPosition;'
  function sagFix(sh) { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', R.ShaderChunk.project_vertex); }
  // world position and normal BEFORE the sag (the texture moves with the beam)
  function vertWorld(sh) {
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n vec4 lkw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n lkw = instanceMatrix * lkw;\n#endif\n' +
      ' vWP = (modelMatrix * lkw).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
  }
  var BUMPFN = [
    'vec3 lkPerturb(vec3 sp, vec3 sn, vec2 dH, float fd){',
    ' vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;',
    ' vec3 g = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - g); }'].join('\n');
  var TRI = [
    'vec4 lkTri(sampler2D t, vec3 p, vec3 n, float k){',
    ' vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);',
    ' return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k + 0.37) * w.y + texture2D(t, p.xy / k + 0.71) * w.z; }'].join('\n');
  // chain: keep the material's own onBeforeCompile (design.js sag) and add ours after it
  function chain(m, mine, key) {
    var orig = m.userData.v2orig || m.onBeforeCompile; m.userData.v2orig = orig;
    var origKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : function () { return ''; };
    if (m.userData.v2origKey) origKey = m.userData.v2origKey; else m.userData.v2origKey = origKey;
    m.onBeforeCompile = function (sh, r) {
      sagFix(sh);
      if (orig) orig.call(this, sh, r);
      if (mine) mine(sh);
    };
    m.customProgramCacheKey = function () { return origKey() + '|' + key; };
    m.needsUpdate = true;
    return m;
  }

  // concrete: role 'beam' (formwork joints on the sides and soffit, AO near the bearings) or 'pad' (plain)
  // uB: x0, x1 of the supports (pier centres), soffit y, top y
  function concInject(role, u) {
    return function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec4 uB; uniform vec4 uCut; uniform float uT; uniform sampler2D tH; uniform sampler2D tC;\n' +
        TRI + '\n' + BUMPFN + '\n' + 'float lkHash(float n){ return fract(sin(n * 91.345) * 47453.21); }\n' +
        sh.fragmentShader
          .replace('#include <map_fragment>', [
            // crush (review H1): the broken top at mid span is cut out of the beam; v2fail's rough remnant fills the gap
            'if (uCut.w > 0.5 && abs(vWP.x - uCut.x) < uCut.y && vWP.y > uB.w - uCut.z) discard;',
            'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP + vec3(uT, 0.0, 0.0), lkN, 0.9);',
            'float lkH = lkTri(tH, vWP, lkN, 0.45).r * 0.6 + lkc.r * 0.6;',
            'float lkAo = 1.0;',
            role === 'beam' ? [
              ' float lt = (vWP.x - uB.x + 0.15) / ' + JOINT.toFixed(2) + '; float lj = abs(fract(lt + 0.5) - 0.5) * ' + JOINT.toFixed(2) + ';',
              ' float notTop = 1.0 - step(0.5, lkN.y);', // sides and soffit carry the plywood joints; the top was trowelled
              // review M5 (S3 r2): a soft, light joint line (wide falloff, shallow), so it never reads as a crack beside the diagonal one
              ' float lw = max(fwidth(vWP.x), 0.0005); float gr = notTop * (1.0 - step(0.5, abs(lkN.x))) * (1.0 - smoothstep(0.0, 0.004 + 2.0 * lw, lj)) * clamp(0.004 / lw, 0.2, 1.0); lkH -= gr * 0.1;',
              ' lkc.rgb *= 1.0 - 0.03 * gr;', // review M3 (S4): faint joints, no tone step per sheet (it read as stacked blocks)
              ' float lkTop = smoothstep(0.5, 0.9, lkN.y); lkc.rgb *= 1.0 + 0.03 * lkTop;',
              ' float dsx = min(abs(vWP.x - uB.x), abs(vWP.x - uB.y));', // distance to a support centre
              ' float low = 1.0 - smoothstep(0.0, 0.22, vWP.y - uB.z);',
              ' lkAo *= mix(1.0, mix(0.62, 1.0, smoothstep(0.1, 0.55, dsx)), low);',
              ' lkAo *= mix(1.0, 0.9, step(lkN.y, -0.5) * (1.0 - smoothstep(0.1, 0.45, dsx)));',
              ' lkAo *= mix(0.9, 1.0, smoothstep(0.0, 0.04, uB.w - vWP.y)) * mix(0.88, 1.0, smoothstep(0.0, 0.03, vWP.y - uB.z));'].join('\n') :
              role === 'broken' ? [ // the torn core: the same concrete, fresh broken faces with aggregate, darker deeper in the tear
              ' float lkAg = lkTri(tH, vWP * 1.7, lkN, 0.25).r;', // the vertex colour (v2fail) darkens the torn faces only
              '#ifdef USE_COLOR',
              ' float lkTorn = clamp((1.0 - vColor.r) * 2.0, 0.0, 1.0);',
              '#else',
              ' float lkTorn = 1.0;',
              '#endif',
              ' lkc.rgb *= mix(1.0, 0.8 + 0.4 * lkAg, lkTorn);',
              ' lkAo *= mix(0.9, 1.0, smoothstep(0.0, 0.04, uB.w - vWP.y));',
              ' lkH = lkH * 0.5 + lkAg * 1.6;'].join('\n') : '',
            'diffuseColor.rgb *= lkc.rgb * 1.05 * lkAo;'].join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.012, faceDirection);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - (lkH - 0.9) * 0.08, 0.6, 1.0);');
    };
  }
  function concUniforms(seed) { return { uB: { value: new R.Vector4(0, 1, 0, 1) }, uCut: { value: new R.Vector4(0, 0, 0, 0) }, uT: { value: seed }, tH: { value: CONCH }, tC: { value: CONC } }; }
  function asStd(m, o) { // the engine's flat material, turned into our look in place (meshes keep their reference)
    m.color.set(o.color); m.map = null; if ('roughnessMap' in m) m.roughnessMap = null; if ('normalMap' in m) m.normalMap = null; if ('bumpMap' in m) m.bumpMap = null;
    if ('roughness' in m) m.roughness = o.rough; if ('metalness' in m) m.metalness = o.metal;
    if ('emissive' in m && m.emissive) m.emissive.set(0); if ('clearcoat' in m) m.clearcoat = 0;
    m.userData.look = o.look;
    return m;
  }
  var UC = concUniforms(0), UCC = concUniforms(2.3), UP = concUniforms(5.1);
  function skinConc(m, u, role, key) { if (!m || m.userData.look) return; asStd(m, { color: 0xffffff, rough: 0.93, metal: 0, look: 'conc' }); chain(m, concInject(role, u), key); }
  skinConc(M.M_CON, UC, 'beam', 'v2conc-beam');
  skinConc(M.M_CONC, UCC, 'beam', 'v2conc-beam');
  skinConc(M.M_PAD, UP, 'pad', 'v2conc-pad');
  // the broken concrete of a crush (v2fail remnant and flakes): the beam's own texture, with the sag (review H1)
  var UR = concUniforms(7.7), BROKEN = null;
  function brokenMat() {
    if (BROKEN) return BROKEN;
    BROKEN = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, vertexColors: true }); // meshes give a 'color' attribute
    BROKEN.userData.look = 'conc';
    S.sagMat(BROKEN, S.SAG); chain(BROKEN, concInject('broken', UR), 'v2conc-broken');
    return BROKEN;
  }

  // brick piers: stretcher bond, 215 x 65 bricks, 10 mm mortar (drawn, not a calculation), tone per brick
  if (M.M_PIER && !M.M_PIER.userData.look) {
    asStd(M.M_PIER, { color: 0xffffff, rough: 0.9, metal: 0, look: 'brick' });
    chain(M.M_PIER, function (sh) {
      Object.assign(sh.uniforms, { tH: { value: CONCH }, tC: { value: CONC } });
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D tH; uniform sampler2D tC;\n' + TRI + '\n' + BUMPFN + '\n' +
        'float lkHash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec3 lkN = normalize(vWN); float lkU = abs(lkN.x) > 0.5 ? vWP.z : vWP.x;',
          'float lkRow = floor(vWP.y / 0.075); float lkV = fract(vWP.y / 0.075) * 0.075;',
          'float lkS = lkU + mod(lkRow, 2.0) * 0.1125; float lkCol = floor(lkS / 0.225); float lkH2 = fract(lkS / 0.225) * 0.225;',
          'float lkW = max(fwidth(vWP.y), 0.0005);',
          'float lkM = max(1.0 - smoothstep(0.004, 0.004 + lkW, min(lkV, 0.075 - lkV)), (1.0 - step(0.5, abs(lkN.y))) * (1.0 - smoothstep(0.004, 0.004 + lkW, min(lkH2, 0.225 - lkH2))));',
          'float lkr = lkHash2(vec2(lkRow, lkCol));',
          'vec3 lkBrick = vec3(0.56, 0.27, 0.18) * (0.82 + 0.3 * lkr) + vec3(0.04, 0.02, 0.0) * (lkTri(tH, vWP, lkN, 0.3).r - 0.5);',
          'vec3 lkMor = vec3(0.62, 0.6, 0.56);',
          'vec4 lkc = lkTri(tC, vWP, lkN, 0.7);',
          'float lkH = 1.0 - lkM * 0.6 + lkc.r * 0.3;',
          'diffuseColor.rgb *= mix(lkBrick, lkMor, lkM) * (0.8 + 0.35 * lkc.r);'].join('\n'))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.01, faceDirection);');
    }, 'v2brick');
  }

  // steel: world-space rust texture, ribs shaded along bars that run in x (beam bars), glow on demand
  function steelInject(u, glow) {
    return function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D tS; uniform vec2 uZ; uniform float uHi;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec4 lks = texture2D(tS, vec2((vWP.y + vWP.z) * 2.2 + vWP.x * 0.3, vWP.x * 1.6)); diffuseColor.rgb *= lks.rgb * 1.15;',
          'float lkRust = clamp((lks.r - lks.b) * 4.0, 0.0, 1.0);',
          // transverse ribs about every 14 mm on bars along x: shaded, fades out when smaller than a pixel
          'float lkAx = 1.0 - smoothstep(0.2, 0.5, abs(normalize(vWN).x)); float lkRw = fwidth(vWP.x);',
          'float lkRb = abs(fract(vWP.x / 0.014) - 0.5); diffuseColor.rgb *= 1.0 - 0.22 * lkAx * (1.0 - smoothstep(0.12, 0.25, lkRb)) * (1.0 - smoothstep(0.003, 0.008, lkRw));'].join('\n'))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, lkRust);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.15, lkRust);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (glow ? [
          // R3 (owner 22:19Z): the bar keeps its dark ribbed steel look; a warm rim light along its silhouette marks the
          // failing zone, fading in and out at the zone ends (never a flat painted colour); review M4: the rim only, no warm cast over the whole bar
          ' float lkRim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 1.0); // review r3 M2: a wider rim that reads on thin links',
          ' float lkZn = smoothstep(uZ.x - 0.06, uZ.x + 0.06, vWP.x) * (1.0 - smoothstep(uZ.y - 0.06, uZ.y + 0.06, vWP.x));',
          ' totalEmissiveRadiance += vec3(1.0, 0.42, 0.1) * uHi * lkZn * 1.5 * lkRim;'].join('\n') : ''));
    };
  }
  var US = { tS: { value: STEEL }, uZ: { value: new R.Vector2(-1e4, 1e4) }, uHi: { value: 0 } };
  [M.M_STL, M.M_LNK].forEach(function (m) {
    if (!m || m.userData.look) return;
    asStd(m, { color: 0xffffff, rough: 0.48, metal: 0.3, look: 'steel' });
    chain(m, steelInject(US, false), 'v2steel');
  });
  // the glowing steel: one material per base (bars or links), same sag; uHi pulses while it is in use
  var UG = { tS: { value: STEEL }, uZ: { value: new R.Vector2(-1e4, 1e4) }, uHi: { value: 0 } };
  function glowOf(base) {
    if (base.userData.v2glow) return base.userData.v2glow;
    var g = new R.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.3 });
    g.userData.look = 'steelGlow';
    g.onBeforeCompile = function (sh, r) { sagFix(sh); if (base.userData.v2orig) base.userData.v2orig.call(base, sh, r); steelInject(UG, true)(sh); };
    g.customProgramCacheKey = function () { return base.userData.v2origKey() + '|v2steelGlow'; };
    return (base.userData.v2glow = g);
  }

  // See inside glass, with the sag of its beam
  function glassMat(sagBase) {
    var m = new R.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false });
    m.userData.look = 'glass';
    m.onBeforeCompile = function (sh, r) {
      sagFix(sh); if (sagBase.userData.v2orig) sagBase.userData.v2orig.call(sagBase, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', [
        ' float lkF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);',
        ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.96, 1.0), lkF * 0.55);',
        ' gl_FragColor.a = clamp(opacity + lkF * 0.4, 0.0, 0.55);',
        '#include <dithering_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return sagBase.userData.v2origKey() + '|v2glass'; };
    return m;
  }
  var GLASS = glassMat(M.M_CON);
  var EDGE = new R.LineBasicMaterial({ color: 0x8e99a6, transparent: true, opacity: 0.55, depthWrite: false });
  S.sagMat(EDGE, S.SAG); chain(EDGE, null, 'v2edge'); // the outline bends with the beam
  [M.M_CRK, M.M_CRKC].forEach(function (m) { if (m && !m.userData.v2orig) chain(m, null, 'v2crk'); }); // cracks bend too

  // ---------- See inside: bigger bars and links (visual only; owner 07:44Z, S4 design.js visDia, visLink)
  function visDia(d) { return Math.min(2.5 * d, Math.max(1.4 * d, 40)); }
  function visLink(d) { return Math.min(2.5 * d, 20); }
  function linkGeo(bi, hi, r) { // design.js linkGeo with the drawn radius
    var p = [], cr = Math.max(2 * r, 0.012), y0 = -hi / 2, y1 = hi / 2, z0 = -bi / 2, z1 = bi / 2;
    [[z0, y1 - cr], [z0, y0 + cr], [z0 + cr, y0], [z1 - cr, y0], [z1, y0 + cr], [z1, y1 - cr], [z1 - cr, y1], [z0 + cr, y1], [z0, y1 - cr]]
      .forEach(function (q) { p.push(new R.Vector3(0, q[1], q[0])); });
    var hook = 6 * r * 2 + 0.03;
    p.unshift(new R.Vector3(0, y1 - cr - hook * 0.7, z0 + hook * 0.7));
    p.push(new R.Vector3(0, y1 - cr - hook * 0.7, z0 + hook * 0.7 + 0.01));
    return new R.TubeGeometry(new R.CatmullRomCurve3(p, false, 'catmullrom', 0.05), 64, r, 8, false);
  }
  var BARS = { bottom: [], hangers: [], links: null };
  function seeInside(res) {
    BARS = { bottom: [], hangers: [], links: null };
    var s = res.s, b = s.b / 1000, cv = s.cover / 1000, ld = s.ld / 1000;
    var gap = s.n > 1 ? (b - 2 * cv - 2 * ld - s.dia / 1000) / (s.n - 1) : 1; // centre to centre (m)
    G.gIn.children.slice().forEach(function (m) {
      var tip = (m.userData && m.userData.tip) || '';
      if (m.isInstancedMesh) { // links
        var r = visLink(s.ld) / 2000, ng = linkGeo(b - 2 * cv - ld, (s.h / 1000) - 2 * cv - ld, r);
        m.geometry.dispose(); m.geometry = ng; m.castShadow = false; BARS.links = m; return;
      }
      if (!m.isMesh || !m.geometry || m.geometry.type !== 'CylinderGeometry') return;
      var bottom = /bottom/.test(tip), dia = bottom ? s.dia : S.HANGER;
      var rr = visDia(dia) / 2000; if (bottom && s.n > 1) rr = Math.min(rr, gap * 0.42); rr = Math.max(rr, dia / 2000);
      var P = m.geometry.parameters, L = P.height;
      var ng = new R.CylinderGeometry(rr, rr, L, 14, Math.max(1, Math.round(L / 0.1)));
      m.geometry.dispose(); m.geometry = ng; m.castShadow = false;
      (bottom ? BARS.bottom : BARS.hangers).push(m);
    });
  }
  // thin outline of the glass beam (polylines with 0.1 m steps so it bends with the sag)
  function outline(con, res) {
    var s = res.s, Lb = s.L + 0.3, h = s.h / 1000, b = s.b / 1000, n = Math.max(2, Math.round(Lb / 0.1)), P = [];
    var x0 = con.position.x - Lb / 2, y0 = con.position.y - h / 2, z0 = con.position.z - b / 2;
    [[0, 0], [0, b], [h, 0], [h, b]].forEach(function (c) {
      for (var i = 0; i < n; i++) P.push(x0 + Lb * i / n, y0 + c[0], z0 + c[1], x0 + Lb * (i + 1) / n, y0 + c[0], z0 + c[1]);
    });
    [x0, x0 + Lb].forEach(function (x) {
      [[0, 0, h, 0], [h, 0, h, b], [h, b, 0, b], [0, b, 0, 0]].forEach(function (e) { P.push(x, y0 + e[0], z0 + e[1], x, y0 + e[2], z0 + e[3]); });
    });
    var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(P, 3));
    var l = new R.LineSegments(g, EDGE); l.renderOrder = 3; l.userData.v2look = 'outline'; G.gB.add(l);
  }

  // ---------- apply after every rebuild of the beam
  function beamMesh(g, mat) { var out = null; g.children.forEach(function (m) { if (m.isMesh && (m.material === mat || (m.userData.solidMat === mat))) out = m; }); return out; }
  function setU(u, res, yS) {
    var s = res.s; u.uB.value.set(S.X0 - s.L / 2, S.X0 + s.L / 2, yS, yS + s.h / 1000);
  }
  S.on('rebuild', function (res) {
    if (!res) return;
    setU(UC, res, S.YS); setU(UR, res, S.YS);
    M.M_CON.transparent = false; M.M_CON.opacity = 1; M.M_CON.depthWrite = true;
    var con = beamMesh(G.gB, M.M_CON);
    if (con) {
      con.castShadow = !ui.eye;
      if (ui.eye) { con.material = GLASS; outline(con, res); }
    }
    if (ui.eye) seeInside(res); else BARS = { bottom: [], hangers: [], links: null };
    glowOff();
    U.dirty = true;
  });
  S.on('draw', function (res) {
    // compare beam: its own seed and support positions
    if (ui.cmp && ui.ref) setU(UCC, ui.ref, S.YS);
    // utilisation field plane in See inside: no colour by utilisation (plan O14)
    G.gIn.children.forEach(function (m) { if (m.isMesh && m.material && m.material.vertexColors) m.visible = false; });
    U.dirty = true;
  });

  // ---------- helpers for v2fail.js
  var glowing = [], glowT = 0, glowOn = false, glowTick = false;
  function glowOff() {
    glowing.forEach(function (m) { if (m.userData.v2plain) { m.material = m.userData.v2plain; delete m.userData.v2plain; } });
    glowing = []; glowOn = false; UG.uHi.value = 0; U.dirty = true;
  }
  function steelGlow(meshes, on, x0, x1) {
    if (!on) {
      if (!meshes) { glowOff(); return; }
      meshes.forEach(function (m) { if (m && m.userData.v2plain) { m.material = m.userData.v2plain; delete m.userData.v2plain; } });
      glowing = glowing.filter(function (m) { return meshes.indexOf(m) < 0; });
      if (!glowing.length) glowOff();
      U.dirty = true; return;
    }
    UG.uZ.value.set(x0 === undefined ? -1e4 : x0, x1 === undefined ? 1e4 : x1);
    (meshes || []).forEach(function (m) {
      if (!m || !m.material || m.userData.v2plain) return;
      var base = m.material.userData.look === 'steel' ? m.material : M.M_STL;
      m.userData.v2plain = m.material; m.material = glowOf(base); glowing.push(m);
    });
    if (glowing.length && !glowOn) { glowOn = true; glowT = performance.now(); if (!glowTick) { glowTick = true; requestAnimationFrame(tick); } }
    U.dirty = true;
  }
  function tick(now) { // a soft fade in, then steady (no pulse, no redraw per frame once it is on)
    if (!glowOn) { glowTick = false; return; }
    var t = now - glowT, a = Math.min(1, t / 400);
    UG.uHi.value = a;
    U.dirty = true;
    if (t < 450) requestAnimationFrame(tick); else glowTick = false;
  }
  function cvRect() { var c = document.getElementById('cv') || document.querySelector('canvas'); return c.getBoundingClientRect(); }
  function boxRect(b) {
    var r = cvRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (zz) {
      var p = new R.Vector3(x, y, zz).project(U.cam); xs.push((p.x + 1) / 2 * r.width); ys.push((1 - p.y) / 2 * r.height); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function highlights() {
    if (!glowOn || !glowing.length) return [];
    var bx = new R.Box3(); glowing.forEach(function (m) { bx.expandByObject(m); });
    var z = UG.uZ.value; bx.min.x = Math.max(bx.min.x, z.x); bx.max.x = Math.min(bx.max.x, z.y);
    return bx.isEmpty() ? [] : [{ part: 'steel in the failing zone', rect: boxRect(bx) }];
  }
  // ---------- camera (review M2, S4 v2scene frame): the beam and its piers fill most of the free view, seen a little
  // more from above so the top face and the soffit read; See inside dollies in on the left half (links at the support,
  // bars toward mid span). From the state, not the last build (design.js frames before the rebuild).
  function frame() {
    var st = S.st, L = st.L, h = st.h / 1000, b = st.b / 1000, X0 = S.X0, Z0 = S.Z0, YS = S.YS, cmp = !!ui.cmp;
    var inside = ui.eye && !ui.busy && !cmp && !failShowing();
    var z0 = cmp ? S.ZC - 0.4 : Z0 - b / 2 - 0.25, z1 = Z0 + b / 2 + 0.25;
    // review r3 M3 (pattern section 3): See inside frames the whole beam too, left of the panel, a little closer than the solid view
    if (inside) return { box: new R.Box3(new R.Vector3(X0 - L / 2 - 0.3, YS - 0.2, z0), new R.Vector3(X0 + L / 2 + 0.3, YS + h + 0.2, z1)),
      dir: [0.16, 0.2, 0.97], fov: 30, pad: 0.1, focus: [G.gB, G.gIn, G.gLd, G.gDg, G.gCue, G.gCr, G.gCmp] };
    return { box: new R.Box3(new R.Vector3(X0 - L / 2 - 0.45, Math.max(0.6, YS - 1.4), z0), new R.Vector3(X0 + L / 2 + 0.45, YS + h + 0.75, z1)),
      dir: [0.1, 0.22, 0.97], fov: 30, pad: 0.16, focus: [G.gB, G.gIn, G.gLd, G.gDg, G.gCue, G.gCr, G.gCmp] };
  }
  function failShowing() { var F = S.v2fail; return !!(F && F.showing && F.showing()); }
  S.X.frame = frame;
  // v3 (SPEC 4, integrator note 23 Nov): real supports, cast concrete piers with formwork board marks (../_v3/world)
  if (window.V3W) { S.X.pierMat = function () { return window.V3W.mat.concrete({ marks: 'boards', key: 'pier' }); }; S.req(); }
  var toolOn0 = U.toolOn; // See inside dollies in and back out when the trainee toggles it; never during a Test or over a failure
  U.toolOn = function (name, on) {
    var r = toolOn0 ? toolOn0.apply(this, arguments) : undefined;
    if (name === 'eye' && !ui.busy && !failShowing()) { try { U.shot(frame(), 600); } catch (e) { /* keep the page */ } }
    return r;
  };
  // crush (review H1): cut the top of the beam out over [x - half, x + half] to depth (m) below the top; off: whole again
  function cut(x, half, depth, on) { UC.uCut.value.set(x || 0, half || 0, depth || 0, on ? 1 : 0); U.dirty = true; }

  S.v2look = {
    ready: true,
    cut: cut,
    brokenMat: brokenMat,
    frame: frame,
    setXray: function (on) { S.eye(!!on); },
    steelGlow: steelGlow,
    bars: function () { return BARS; },
    highlights: highlights,
    materials: { conc: M.M_CON, concC: M.M_CONC, steel: M.M_STL, link: M.M_LNK, glass: GLASS, pier: M.M_PIER, pad: M.M_PAD }
  };
  S.draw(); // the first build ran before this file: rebuild it with the new look
})();

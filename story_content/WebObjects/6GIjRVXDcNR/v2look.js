/* BDCBD501 S4 column lab v2: materials, See inside (V2-01). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Loaded after design.js; uses only window.__S4 (design.js internals and the v2 hook bus).
   - Normal view: cast concrete (world space texture, pores, lift to lift tone, formwork joints every 0.6 m on the
     column, darker near the footing and the beam soffit), dark ribbed steel with light rust. No utilisation colour.
   - See inside: concrete as a faint glassy volume (low opacity, edge brightening, no depth write), bars and links
     drawn plainly (no outlines), laps of the storey above: starters project 40 x bar diameter above the slab and the
     upper bars lap beside them (40 x bar diameter: typical, to confirm).
   - Highlights only while a failure runs (ui.failed): the failing zone of the bars glows warm, the cue group shows.
   - S.v2.look.highlights(): [{ part, rect }] in canvas client px, [] while nothing fails. */
(function () {
  'use strict';
  var S = window.__S4; if (!S) { console.error('v2look.js: design.js missing'); return; }
  var R = S.R, U = S.U, ui = S.ui, CU = window.CUES;
  var W = window.V3W || null; // v3 (owner 23 Nov): photo concrete, rusty ribbed steel, tie wire and the cage into slab and footing come from _v3/world/v3world.js
  S.v2 = S.v2 || {};
  var LAP = 40, JOINT = 0.075; // lap = 40 x bar diameter (typical, to confirm); kicker height above the column base (m)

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
              // review M3: a cast column, not stacked blocks: one faint lift line at the kicker, no per-lift tone bands
              ' float lj = abs(vWP.y - uY.x - ' + JOINT.toFixed(3) + ');',
              ' float side = 1.0 - step(0.5, abs(lkN.y));',
              ' float lw = max(fwidth(vWP.y), 0.0005); float gr = side * (1.0 - smoothstep(0.0012, 0.0012 + 1.5 * lw, lj)) * clamp(0.004 / lw, 0.25, 1.0); lkH -= gr * 0.3;',
              ' lkc.rgb *= 1.0 - 0.08 * gr;',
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
  if (S.M) S.M.linkBad = steel; // R3: the opened 90° hook is the same dark ribbed steel (design.js made it orange)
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
        // R3: a soft warm rim (fresnel) on the steel inside the failing zone only; the steel keeps its own colour
        ' float lkRim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0);\n' +
        ' totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * (0.03 + 0.42 * lkRim) * uHi * lkz;');
  };
  steel.customProgramCacheKey = function () { return 'v2look-steel' + (W ? '-v3' : ''); };
  if (W) HI.tS.value = W.tex('steel_rust'); // v3 (image 09): orange brown rust over dark mill scale, the same steel as the footing lab
  function visDia(d) { return Math.min(2.5 * d, Math.max(1.4 * d, 40)); }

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
  // v3 (image 08): See inside shows the cast concrete itself, thin enough to read the cage, not blue glass. The cover is
  // stacked slices: their horizontal faces and the faces that look in toward the column axis are not drawn (no bands)
  var CX = { value: 0 }; // x of our column's axis
  function insideMat(key, shell) {
    var m = W.mat.concrete({ marks: 'none', key: key, tone: 1.5 });
    m.transparent = true; m.opacity = shell ? 0.27 : 0.3; m.depthWrite = false; m.userData.look = 'glass';
    if (shell) {
      var ob = m.onBeforeCompile;
      m.onBeforeCompile = function (sh, rr) {
        ob.call(this, sh, rr); sh.uniforms.uCx = CX;
        sh.fragmentShader = 'uniform float uCx;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' +
          ' vec3 lkn = normalize(vWN); if (abs(lkn.y) > 0.5) discard; if (dot(lkn.xz, vWP.xz - vec2(uCx, 0.0)) < 0.0) discard;');
      };
      m.customProgramCacheKey = function () { return 'v2look-v3-inside-shell'; };
    }
    return m;
  }
  if (W) { GLASS = insideMat('s4inside', false); GLASS_SH = insideMat('s4insideSh', true); }
  var MATS = {}; // per assembly tag: { col, rc } (uniforms per column position)
  function matsFor(A) {
    var k = A.tag || 'me';
    if (W) { if (k !== 'ok') CX.value = A.g.position.x; return MATS[k] || (MATS[k] = { col: W.mat.concrete({ marks: 'boards', key: 's4col' }), rc: W.mat.concrete({ marks: 'pour', key: 's4rc' }) }); }
    var o = MATS[k] || (MATS[k] = { col: concMat('col'), rc: concMat('rc') });
    [o.col, o.rc].forEach(function (m, i) {
      m.userData.u.uC.value.set(A.g.position.x, A.b / 2, A.h / 2, k === 'ok' ? 3.7 : 0);
      m.userData.u.uY.value.set(A.y0, A.top);
    });
    return o;
  }

  // ---------- See inside, outlines and edges: replace the cues.js looks (design.js calls them through window.CUES)
  function role(m) { return m.userData.v2role || 'rc'; }
  function xray(meshes, on) {
    (meshes || []).forEach(function (m) {
      if (!m || !m.isMesh) return;
      if (on) {
        if (!m.userData.solidMat) m.userData.solidMat = m.material;
        m.material = role(m) === 'core' ? HIDDEN : role(m) === 'shell' ? GLASS_SH : GLASS; m.castShadow = false;
      } else if (m.userData.solidMat) { m.material = m.userData.solidMat; delete m.userData.solidMat; m.castShadow = role(m) !== 'shell'; }
    });
    U.dirty = true;
  }
  var STUB = { visible: false, isStub: true };
  if (CU) {
    CU.xray = xray;
    CU.outline = function () { return STUB; }; // no outlines: steel reads by its own shading
    CU.edges = function (G) {
      if (G && G.userData.edges) { G.remove(G.userData.edges); G.userData.edges.geometry.dispose(); G.userData.edges = null; }
      return null;
    };
  }

  // ---------- laps: starters project 40Ø above the slab, the upper bars lap beside them (typical, to confirm)
  var barGeo = {}; // cached ribbed geometry per (dia, length)
  function ribbed(dia, L) {
    var k = dia + ':' + L.toFixed(3); if (barGeo[k]) return barGeo[k];
    var r = Math.min(2.5 * dia, Math.max(1.4 * dia, 40)) / 2000, pitch = 0.7 * dia / 1000, seg = Math.min(900, Math.ceil(L / (pitch / 4)));
    var g = new R.CylinderGeometry(r, r, L, 10, seg, false); g.translate(0, L / 2, 0);
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), ph = (y / pitch) % 1;
      var f = 1 + 0.075 * (ph < 0.22 ? Math.sin(ph / 0.22 * Math.PI) : 0) + (Math.abs(Math.cos(a)) > 0.97 ? 0.06 : 0);
      p.setXYZ(i, x * f, y, z * f);
    }
    g.computeVertexNormals(); g.userData.keep = true;
    return (barGeo[k] = g);
  }
  function addLaps(A) {
    var s = A.s, dia = s.dia, lap = LAP * dia / 1000, vr = Math.min(2.5 * dia, Math.max(1.4 * dia, 40)) / 1000;
    var grp = new R.Group(); grp.name = 'v2laps'; A.g.add(grp); A.laps = grp;
    var b0 = A.bars[0]; if (!b0) return;
    var sTop = b0.userData.y + b0.geometry.parameters.height; // starter top (m, group space)
    var want = A.slabY + lap, ext = want - sTop;
    var upL = lap + 0.75; // upper bars: the lap plus a short length of the storey above (cut)
    A.lap = { dia: dia, lapMm: LAP * dia, from: A.slabY, to: want, note: 'lap 40 x bar diameter: typical, to confirm' };
    A.bars.forEach(function (m) {
      var p = m.userData.p, x = p[0] / 1000, z = p[1] / 1000;
      if (ext > 0.005) { // starter extension (overlaps 0.12 m so the crush shortening never opens a gap)
        var e = new R.Mesh(ribbed(dia, ext + 0.12), steel); e.position.set(x, sTop - 0.12, z); e.castShadow = true; grp.add(e);
      }
      var l = Math.hypot(x, z) || 1, ux = new R.Mesh(ribbed(dia, upL), steel); // beside the starter, toward the core
      ux.position.set(x - x / l * vr * 1.02, A.slabY + 0.0, z - z / l * vr * 1.02); ux.castShadow = true; grp.add(ux);
    });
  }

  // ---------- apply the look after every rebuild
  function skin(A) {
    if (!A) return;
    var mm = matsFor(A), shellSet = new Set();
    A.shell.forEach(function (row) { row.forEach(function (m) { shellSet.add(m); }); });
    A.conc.forEach(function (m) {
      var r = m === A.core ? 'core' : shellSet.has(m) ? 'shell' : m === A.conc[0] ? 'rc' : 'rc';
      m.userData.v2role = r;
      var want = (r === 'core' || r === 'shell') ? mm.col : mm.rc, eye = !!m.userData.solidMat;
      var old = eye ? m.userData.solidMat : m.material;
      if (old !== want && old && !old.userData.look && old.dispose) old.dispose();
      if (eye) m.userData.solidMat = want; else m.material = want;
    });
    if (ui.eye) xray(A.conc, true);
    A.bars.concat(A.links).forEach(function (m) { m.material = steel; if (m.userData.outline) m.userData.outline.visible = false; });
    if (S.st.n > 1) { if (!A.laps) addLaps(A); }
    else A.bars.forEach(function (m) { // top storey (roof above): no laps, the bars stop in the roof slab under its top cover
      var L = m.geometry.parameters ? m.geometry.parameters.height : 0, want = A.slabY - 0.05 - m.userData.y;
      if (L > 0 && want > 0 && want < L) m.scale.y = want / L;
    });
    if (W && !A.v3) { A.v3 = true; roughen(A); cage(A); }
    if (A.grad) Object.defineProperty(A.grad, 'visible', { get: function () { return false; }, set: function () {}, configurable: true });
    if (A.fx) {
      var fxv = A.fx.visible;
      Object.defineProperty(A.fx, 'visible', { get: function () { return !!ui.failed && fxv; }, set: function (v) { fxv = v; }, configurable: true });
    }
    U.dirty = true;
  }
  // ---------- v3: imperfect cast concrete (footing, beams, slab; the column's cover slices stay true boxes so they meet)
  function roughen(A) {
    var shell = new Set(); A.shell.forEach(function (row) { row.forEach(function (m) { shell.add(m); }); });
    A.conc.forEach(function (m, i) {
      if (i !== 0 || !m.geometry || !m.geometry.parameters || !m.geometry.parameters.width) return; // the footing only: the beams and the slab overlap each other (coplanar faces would fight)
      var p = m.geometry.parameters, w = p.width / 2, h = p.height / 2, d = p.depth / 2, big = i === 0; // conc[0] is the footing
      var g = W.castBlock(-w, w, -h, h, -d, d, { cell: big ? 0.14 : 0.12, amp: big ? 0.005 : 0.003, round: big ? 0.014 : 0.008, seed: 3 + i });
      g.computeVertexNormals(); m.geometry.dispose(); m.geometry = g;
    });
  }
  // ---------- v3: the cage as built (images 08, 09, 16): tie wire at every bar and link crossing, the starters down to
  // the footing mat with an L foot, the footing mat both ways, the slab mesh top and bottom round the column. Sizes and
  // spacings of the mat and the mesh are typical (to confirm); the column's own bars and links are design.js's.
  function bar(a, b, dia) { var m = W.rebar(a, b, dia, { draw: 2, material: steel }); m.castShadow = false; return m; }
  function cage(A) {
    var grp = new R.Group(); grp.name = 'v3cage'; A.g.add(grp); A.v3cage = grp;
    var V = function (x, y, z) { return new R.Vector3(x, y, z); }, s = A.s, rb = visDia(s.dia) / 2000, pts = [];
    A.links.forEach(function (lk) { var y = lk.userData.y; A.bars.forEach(function (bm) { var x = bm.userData.p[0] / 1000, z = bm.userData.p[1] / 1000, l = Math.hypot(x, z) || 1; pts.push(V(x + x / l * rb * 0.9, y, z + z / l * rb * 0.9)); }); });
    if (pts.length) { var tw = W.ties(pts, rb); tw.castShadow = false; grp.add(tw); A.v3ties = tw; }
    var fw = Math.max(1.2, 3.4 * Math.max(A.b, A.h)), FT = S.FT, md = 12, mr = 2 * md / 2000, cv = 0.05, yb = FT - 0.45 + cv + mr;
    var n = Math.max(3, Math.round((fw - 2 * cv) / 0.2) + 1), sp = (fw - 2 * cv) / (n - 1), e = fw / 2 - cv, i;
    for (i = 0; i < n; i++) { var c = -e + i * sp; grp.add(bar(V(-e, yb, c), V(e, yb, c), md)); grp.add(bar(V(c, yb + 2 * mr, -e), V(c, yb + 2 * mr, e), md)); }
    var yf = yb + 4 * mr + rb, y0b = A.y0 - 0.25; // design.js starts the bars 0.25 m into the footing
    A.bars.forEach(function (bm) { var x = bm.userData.p[0] / 1000, z = bm.userData.p[1] / 1000, l = Math.hypot(x, z) || 1;
      grp.add(bar(V(x, yf, z), V(x, y0b + 0.02, z), s.dia)); grp.add(bar(V(x, yf, z), V(x + x / l * 0.3, yf, z + z / l * 0.3), s.dia)); });
    var top = A.slabY, sl = 0.15, hx = A.b / 2 + 0.72, hz = A.h / 2 + 0.72, sd = 10, sr = 2 * sd / 2000;
    var nx = Math.round(2 * hz / 0.2) + 1, nz = Math.round(2 * hx / 0.2) + 1;
    [top - sl + 0.025 + sr, top - 0.025 - 3 * sr].forEach(function (y) {
      for (var j = 0; j < nx; j++) { var cz = -hz + j * 2 * hz / (nx - 1); grp.add(bar(V(-hx, y, cz), V(hx, y, cz), sd)); }
      for (var k = 0; k < nz; k++) { var cx = -hx + k * 2 * hx / (nz - 1); grp.add(bar(V(cx, y + 2 * sr, -hz), V(cx, y + 2 * sr, hz), sd)); }
    });
    grp.traverse(function (o) { o.castShadow = false; o.userData.v2 = true; });
  }
  // (design.js disposes the geometries under A.g on rebuild; a disposed cached lap geometry is simply uploaded again)
  var RIM = null; // R3: [y0, y1, x0, x1] world box of the failing zone, set by v2fail.js after the event; null = no rim
  S.on('rebuild', function (A, res, CMP) { RIM = null; skin(A); skin(CMP); });
  [S.col(), S.cmp()].forEach(skin);

  // ---------- per frame: failure highlight fade, concrete chunks re-skinned, spalled zone
  var hiT = 0, last = performance.now(), wasFail = false, failT = 0;
  function zoneOf(A) {
    var res = A === S.col() ? ui.res : ui.cres; if (!res) return null;
    var z = S.failZone(A, res); return z;
  }
  function tick() {
    requestAnimationFrame(tick);
    var now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    var A = S.col(), fail = !!ui.failed && !!A, z = fail ? zoneOf(A) : null;
    if (A && A.v3ties) { var tv = !(ui.busy || ui.failed); if (A.v3ties.visible !== tv) { A.v3ties.visible = tv; U.dirty = true; } } // static tie wire: off while the bars move
    var target = z ? 1 : 0, prev = hiT;
    hiT = target > hiT ? Math.min(1, hiT + dt / 0.4) : Math.max(0, hiT - dt / 0.25);
    if (z) {
      var x = A.g.position.x, w = Math.max(A.b, A.h) / 2 + 0.3;
      HI.uZ.value.set(z[0] - 0.03, z[1] + 0.03, x - w, x + w);
    }
    if (fail && !failT) failT = now; else if (!fail) failT = 0;
    // STEER 19:32Z d: no warm glow on the bars in the zone (it lit them all uniformly orange); v2fail.js tints only
    // the buckled lengths. hiT still drives highlights() (the failing zone is reported while it fails).
    // R3: the rim shows only while failed, inside the zone v2fail.js set, and with the failure marks on
    // (__v2.marks(false) hides A.v2f, which hides the rim too). Static: it only changes on those switches.
    var mk = A && A.v2f && A.v2f.userData.marks, rimOn = fail && RIM && A.v2f && A.v2f.visible && (!mk || mk.visible) ? 1 : 0;
    if (rimOn) HI.uZ.value.set(RIM[0], RIM[1], RIM[2], RIM[3]);
    if (HI.uHi.value !== rimOn) { HI.uHi.value = rimOn; U.dirty = true; }
    if (fail !== wasFail) { wasFail = fail; U.dirty = true; }
    if (fail && A.fx && A.fx.children.length) { // spalled cover pieces: same concrete as the column
      var mm = matsFor(A);
      A.fx.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.type === 'DodecahedronGeometry' && o.material !== mm.rc) { if (!o.material.userData.look) o.material.dispose(); o.material = mm.rc; } });
    }
  }
  requestAnimationFrame(tick);

  // ---------- highlights for QA: what is coloured or marked on the member right now
  function cvRect() { return document.getElementById('cv').getBoundingClientRect(); }
  function boxRect(b) {
    var r = cvRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (zz) {
      var p = new R.Vector3(x, y, zz).project(U.cam); xs.push((p.x + 1) / 2 * r.width); ys.push((1 - p.y) / 2 * r.height); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  var PART = { crush: 'concrete and bars in the crushing zone', links: 'bars between two stirrups', buckle: 'column at mid height' };
  function highlights() {
    var A = S.col(), out = [];
    if (!A || !ui.failed) return out;
    var z = zoneOf(A), x = A.g.position.x;
    // S4P: a slender column's failing part is the bowed length where it cracks: the box follows the bow (it moved
    // sideways off the straight column) over the cracked height
    var fz = ui.res.mode === 'buckle' && S.v2.fail && S.v2.fail.zone, dx0 = 0, dx1 = 0;
    if (fz) { z = fz.z; dx0 = Math.min(0, fz.bow); dx1 = Math.max(0, fz.bow); }
    if (z && hiT > 0) out.push({ part: PART[ui.res.mode] || 'failing zone', rect: boxRect(new R.Box3(new R.Vector3(x - A.b / 2 + dx0, z[0], -A.h / 2), new R.Vector3(x + A.b / 2 + dx1, z[1], A.h / 2))) });
    if (A.fx && A.fx.visible && A.fx.children.length) {
      var bx = new R.Box3().setFromObject(A.fx);
      if (!bx.isEmpty()) out.push({ part: 'failure cues', rect: boxRect(bx) });
    }
    return out;
  }
  S.v2.look = { ready: true, highlights: highlights, rim: function (z) { RIM = z ? z.slice(0, 4) : null; U.dirty = true; }, lap: function () { var A = S.col(); return A && A.lap || null; },
    materials: { steel: steel, glass: GLASS, conc: MATS } };
  U.dirty = true;
})();

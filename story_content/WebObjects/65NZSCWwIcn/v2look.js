/* BDCBD501 S6 whole building lab v2: materials, See inside, calm slab view (V2-01, plan E7). Seam file, S4 pattern
   (origin/v2/cdlab-wip-s4 6GIjRVXDcNR/v2look.js). Loaded after design.js; uses only window.__S6.
   - Normal view: cast concrete on M.conc, M.foot and M.blind (world space texture, pores, damp patches, bump, lift
     joints every 0.6 m on the vertical faces), the footing darker and wetter, the blinding a grey lean mix. Dark ribbed
     steel with light rust. No utilisation colour anywhere.
   - See inside: concrete as a faint glassy volume (low opacity, edge brightening, no depth write); bars and links plain
     (no outlines, no box edges). The heat planes and heat boxes of design.js are hidden: v2fail.js marks only what
     fails, where, while it fails.
   - Calm slab view (plan section 4): only a 1 m strip of bottom bars each way across the middle of the panel; no pill.
   - S.v2.look.zone (world box [x0,y0,z0,x1,y1,z1], set by v2fail.js while a failure shows): the steel there glows.
   - S.v2.look.highlights(): [{ part, rect }] in canvas client px, [] while nothing fails. */
(function () {
  'use strict';
  var S = window.__S6; if (!S) return;
  var R = S.R, U = S.U, M = S.M, ui = S.ui, st = S.st, CU = S.CUES || window.CUES, ins = S.groups.ins;
  var W = window.V3W || null; // v3: rusty steel and See inside in real concrete from _v3/world/v3world.js (image 08, 09)
  S.v2 = S.v2 || {};
  var JOINT = 0.6, STRIP = 0.5; // formwork lift height (m); half width of the calm slab strip (m)

  // ---------- procedural textures (tileable value noise; made once)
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
      var u = x / n, v = y / n, i = y * n + x;
      var big = fbm(u, v, 3, 1, 3), mid = fbm(u, v, 12, 5, 3), fine = hash(x, y, 7);
      var g = 176 + (big - 0.5) * 26 + (mid - 0.5) * 14 + (fine - 0.5) * 6;
      var cloud = fbm(u, v, 5, 11, 2); g -= cloud > 0.62 ? (cloud - 0.62) * 45 : 0;
      g = g * (1 - 0.4 * pores[i]);
      d[i * 4] = Math.min(255, g + 3); d[i * 4 + 1] = Math.min(255, g + 2); d[i * 4 + 2] = Math.min(255, g - 2); d[i * 4 + 3] = 255;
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
      '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
  }
  var BUMPFN = [
    'vec3 lkPerturb(vec3 sp, vec3 sn, vec2 dH, float fd){',
    ' vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;',
    ' vec3 g = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * sn - g); }'].join('\n');
  var TRI = [
    'vec4 lkTri(sampler2D t, vec3 p, vec3 n, float k){',
    ' vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);',
    ' return texture2D(t, p.zy / k) * w.x + texture2D(t, p.xz / k + 0.37) * w.y + texture2D(t, p.xy / k + 0.71) * w.z; }'].join('\n');

  // patch one design.js material in place (every mesh that uses it follows). kind: 'conc' (columns, beams, slabs: lift
  // joints on the vertical faces), 'foot' (darker, wetter: cast against the ground), 'blind' (grey lean mix, coarse).
  // uCut (y0, y1, x, z) + uCutH (half side, on): v2fail.js hides the spalled cover band of one column (on a clone)
  function patch(m, kind, tint) {
    var u = { tH: { value: CONCH }, tC: { value: CONC }, uCut: { value: new R.Vector4(0, -1, 0, 0) }, uCutH: { value: new R.Vector2(0, 0) } };
    m.color.setHex(tint); m.roughness = kind === 'foot' ? 0.86 : kind === 'rough' ? 1 : 0.93; m.metalness = 0;
    m.userData.u = u; m.userData.look = kind;
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D tH; uniform sampler2D tC; uniform vec4 uCut; uniform vec2 uCutH;\n' +
        TRI + '\n' + BUMPFN + '\nfloat lkHash(float n){ return fract(sin(n * 91.345) * 47453.21); }\n' +
        sh.fragmentShader
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' +
            ' if (uCutH.y > 0.5 && vWP.y > uCut.x && vWP.y < uCut.y && abs(vWP.x - uCut.z) < uCutH.x + 0.002 && abs(vWP.z - uCut.w) < uCutH.x + 0.002) discard;')
          .replace('#include <map_fragment>', [
            'vec3 lkN = normalize(vWN); vec4 lkc = lkTri(tC, vWP, lkN, ' + (kind === 'blind' ? '0.6' : '0.9') + ');',
            'float lkH = lkTri(tH, vWP, lkN, 0.45).r * 0.6 + lkc.r * 0.6;',
            kind === 'conc' ? [
              ' float lt = vWP.y / ' + JOINT.toFixed(2) + '; float lj = abs(fract(lt + 0.5) - 0.5) * ' + JOINT.toFixed(2) + ';',
              ' float side = 1.0 - step(0.5, abs(lkN.y));',
              ' float lw = max(fwidth(vWP.y), 0.0005); float gr = side * (1.0 - smoothstep(0.0012, 0.0012 + 1.5 * lw, lj)) * clamp(0.004 / lw, 0.25, 1.0); lkH -= gr * 0.7;',
              ' lkc.rgb *= 1.0 + (lkHash(floor(lt) + floor(vWP.x * 0.31) * 7.0 + floor(vWP.z * 0.29) * 13.0) - 0.5) * 0.08 * side;',
              ' lkc.rgb *= 1.0 - 0.22 * gr;'].join('\n') : '',
            kind === 'foot' ? ' lkc.rgb *= mix(0.8, 1.0, smoothstep(0.0, 0.25, lkTri(tH, vWP * 0.4, lkN, 1.0).r));' : '',
            kind === 'rough' ? ' lkc.rgb *= mix(0.84, 1.06, lkTri(tH, vWP * 2.3 + 0.4, lkN, 0.9).r);' : '',
            'diffuseColor.rgb *= lkc.rgb * 1.05;'].join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = lkPerturb(-vViewPosition, normal, vec2(dFdx(lkH), dFdy(lkH)) * 0.012, faceDirection);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - (lkH - 0.9) * 0.08, 0.6, 1.0);');
    };
    var key = 'v2look6-' + kind + (m.userData.cutClone ? '-cut' : '');
    m.customProgramCacheKey = function () { return key; };
    m.needsUpdate = true;
    return m;
  }
  patch(M.conc, 'conc', 0xffffff);
  patch(M.foot, 'foot', 0xd6d2ca);
  patch(M.blind, 'blind', 0xb9b8b2);
  // a cut copy of the column concrete for one column (v2fail.js: the cover band spalls away)
  function cutConc() { if (W) return cutConcW(); var m = M.conc.clone(); m.userData = { cutClone: true }; return patch(m, 'conc', 0xffffff); }
  // v3: the same cut on the column's own real concrete (V3W), so the crushed column keeps its look while the band spalls
  function cutConcW() {
    var m = W.mat.concrete({ marks: 'boards', key: 's6colcut' });
    if (m.userData.cutReady) return m;
    var u = m.userData.u; u.uCut = { value: new R.Vector4(0, -1, 0, 0) }; u.uCutH = { value: new R.Vector2(0, 0) };
    var obc = m.onBeforeCompile, key0 = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, rr) {
      obc.call(this, sh, rr);
      sh.fragmentShader = 'uniform vec4 uCut; uniform vec2 uCutH;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' +
        ' if (uCutH.y > 0.5 && vWP.y > uCut.x && vWP.y < uCut.y && abs(vWP.x - uCut.z) < uCutH.x + 0.002 && abs(vWP.z - uCut.w) < uCutH.x + 0.002) discard;');
    };
    m.customProgramCacheKey = function () { return key0.call(m) + '-cut'; };
    m.userData.cutReady = true; m.needsUpdate = true;
    return m;
  }
  // broken concrete (v2fail.js: the crushed core and the torn cover round it): the column's own concrete, coarser and a
  // little lighter on the fresh broken faces (review H5: never a dark box)
  var ROUGH = null;
  function roughConc() { if (!ROUGH) { ROUGH = M.conc.clone(); ROUGH.userData = {}; patch(ROUGH, 'rough', 0xe4ded4); ROUGH.emissive && ROUGH.emissive.setHex(0x0e0d0b); } return ROUGH; }

  // steel: bars and links share one textured look; the failing zone glows only while it fails (uZ box, uHi)
  var HI = { uZ0: { value: new R.Vector3(0, 0, 0) }, uZ1: { value: new R.Vector3(-1, -1, -1) }, uHi: { value: 0 }, tS: { value: STEEL } };
  [M.steel, M.link].forEach(function (m, k) {
    // v3 (image 09): main bars grey mill scale with rust patches, stirrups orange brown rust all over (never near black)
    m.color.setHex(0xffffff); m.roughness = W ? 0.7 : 0.48; m.metalness = W ? 0.12 : 0.3; m.userData.look = 'steel';
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, HI);
      vertWorld(sh);
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform vec3 uZ0; uniform vec3 uZ1; uniform float uHi; uniform sampler2D tS;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', (W ? 'vec2 lku = vec2((vWP.x + vWP.z) * 2.2 + vWP.y * 0.3, vWP.y * 1.6 + vWP.x * 0.7); vec4 lks = texture2D(tS, lku * 3.0); vec4 lkb = texture2D(tS, lku * 0.37 + 0.2); lks.rgb = mix(vec3(0.45, 0.24, 0.12), lks.rgb * 1.4, lks.a); ' + (k ? 'diffuseColor.rgb *= mix(vec3(0.50, 0.25, 0.12), lks.rgb * 1.1, 0.35 + 0.4 * smoothstep(0.2, 0.5, mix(0.4, lkb.r, lkb.a)));\n'
            : 'diffuseColor.rgb *= mix(vec3(0.50, 0.48, 0.46), lks.rgb * 1.15, 0.3 + 0.5 * smoothstep(0.2, 0.5, mix(0.4, lkb.r, lkb.a)));\n')
          : 'vec4 lks = texture2D(tS, vec2((vWP.x + vWP.z) * 2.2 + vWP.y * 0.3, vWP.y * 1.6 + vWP.x * 0.7)); diffuseColor.rgb *= lks.rgb * ' + (k ? '1.05' : '1.15') + ';\n') +
          'float lkRust = clamp((lks.r - lks.b) * 4.0, 0.0, 1.0);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.9, lkRust);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.15, lkRust);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
          ' vec3 lkq = step(uZ0, vWP) * step(vWP, uZ1); float lkz = lkq.x * lkq.y * lkq.z;\n' +
          // R3: a soft warm rim (fresnel) on the steel inside the failing zone only; the steel keeps its own dark
          // ribbed colour (no flat orange or red paint on the bars)
          ' float lkRim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0);\n' +
          ' totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * (0.03 + 0.42 * lkRim) * uHi * lkz;');
    };
    m.customProgramCacheKey = function () { return 'v2look6-steel' + k + (W ? '-v3b' : ''); };
    m.needsUpdate = true;
  });

  // See inside: faint glassy concrete
  var GLASS = new R.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false });
  GLASS.userData.look = 'glass';
  GLASS.onBeforeCompile = function (sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', [
      ' float lkF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.2);',
      ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.96, 1.0), lkF * 0.55);',
      ' gl_FragColor.a = clamp(opacity + lkF * 0.35, 0.0, 0.5);',
      '#include <dithering_fragment>'].join('\n'));
  };
  GLASS.customProgramCacheKey = function () { return 'v2look6-glass'; };
  if (W) { HI.tS.value = W.tex('steel_rust'); // v3 (image 09): orange brown rust over dark mill scale
    GLASS = W.mat.concrete({ marks: 'none', key: 's6inside', tone: 1.5 }); GLASS.transparent = true; GLASS.opacity = 0.3; GLASS.depthWrite = false; GLASS.userData.look = 'glass'; } // v3 (image 08): the concrete itself, thin enough to read the cage
  function xray(meshes, on) {
    (meshes || []).forEach(function (m) {
      if (!m || !m.isMesh) return;
      if (on) { if (!m.userData.solidMat) m.userData.solidMat = m.material; m.material = GLASS; m.castShadow = false; }
      else if (m.userData.solidMat) { m.material = m.userData.solidMat; delete m.userData.solidMat; m.castShadow = true; }
    });
    U.dirty = true;
  }
  var STUB = { visible: false, isStub: true, renderOrder: 0, material: { transparent: true } };
  if (CU) {
    CU.xray = xray;
    CU.outline = function () { return STUB; }; // plain bars: steel reads by its own shading
    CU.edges = function (G) {
      if (G && G.userData.edges) { G.remove(G.userData.edges); G.userData.edges.geometry.dispose(); G.userData.edges = null; }
      return null;
    };
  }

  // ---------- See inside, after every drawInside: no heat, the calm slab strip
  var UPV = new R.Vector3(), Q = new R.Vector3();
  function isHeat(m) { return m.isMesh && m.material && m.material.isMeshBasicMaterial && m.material.transparent && !m.userData.v2keep; }
  function calm() {
    var kids = ins.children; if (!kids.length) return;
    var look = st.eye && ui.res ? S.lookMember(ui.res) : null, slab = look === 'slab' ? S.slabMesh() : null;
    if (slab) U.unlabel('l6i');
    for (var i = 0; i < kids.length; i++) {
      var m = kids[i]; if (m.userData.v2seen) continue; m.userData.v2seen = true;
      if (isHeat(m)) { m.visible = false; m.userData.v2heat = true; continue; }
      if (slab && m.isMesh && !m.isInstancedMesh && (m.material === M.steel || m.material === M.link || m.userData.v3 === 'bar')) { // keep a 1 m strip each way across mid panel
        UPV.set(0, 1, 0).applyQuaternion(m.quaternion);
        var alongX = Math.abs(UPV.x) > 0.7, off = alongX ? m.position.z - slab.position.z : m.position.x - slab.position.x;
        if (Math.abs(off) > STRIP) m.visible = false;
      }
    }
    U.dirty = true;
  }

  // ---------- per frame: new See inside content, failure glow on the steel
  var hiT = 0, last = performance.now();
  function tick() {
    requestAnimationFrame(tick);
    var now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    var k0 = ins.children[0], kn = ins.children[ins.children.length - 1];
    if ((k0 && !k0.userData.v2seen) || (kn && !kn.userData.v2seen)) calm();
    var z = ui.failed && S.v2.look.zone, prev = hiT;
    hiT = z ? Math.min(1, hiT + dt / 0.4) : Math.max(0, hiT - dt / 0.25);
    if (z) { HI.uZ0.value.set(z[0], z[1], z[2]); HI.uZ1.value.set(z[3], z[4], z[5]); }
    HI.uHi.value = hiT; // steady: after a failure event nothing animates (a page that renders every frame stalls)
    if (hiT !== prev) U.dirty = true;
  }
  requestAnimationFrame(tick);

  // ---------- highlights for QA: what is marked right now (v2fail.js keeps its marks in S.v2.fail.marks)
  function cvRect() { var c = document.getElementById('cv') || document.querySelector('canvas'); return c.getBoundingClientRect(); }
  function boxRect(b) {
    var r = cvRect(), xs = [], ys = [];
    [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (zz) {
      Q.set(x, y, zz).project(U.cam); xs.push((Q.x + 1) / 2 * r.width); ys.push((1 - Q.y) / 2 * r.height); }); }); });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 };
  }
  function highlights() {
    var out = [], f = S.v2.fail, z = S.v2.look.zone;
    if (!ui.failed) return out;
    if (z && hiT > 0) out.push({ part: 'bars in the failing zone', rect: boxRect(new R.Box3(new R.Vector3(z[0], z[1], z[2]), new R.Vector3(z[3], z[4], z[5]))) });
    var G = f && f.marks;
    if (G && G.visible && G.children.length) { var bx = new R.Box3().setFromObject(G); if (!bx.isEmpty()) out.push({ part: f.last().part || 'failing part', rect: boxRect(bx) }); }
    return out;
  }
  S.on('draw', function () { S.v2.look.zone = null; });
  S.v2.look = { ready: true, zone: null, highlights: highlights, cutConc: cutConc, roughConc: roughConc, glass: GLASS, calm: calm,
    materials: { conc: M.conc, foot: M.foot, blind: M.blind, steel: M.steel, link: M.link } };
  U.dirty = true;
})();

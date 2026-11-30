/* BDCBD501 v4 shared visual library, part 1: MATERIALS and PART GEOMETRY (L.mat, L.geo).
   Loaded by the shell (ctx.lib()); L = V4Lib.make(W, { quality, renderer }) where W is the realism library _v3/world.

   Every surface is a MeshStandardMaterial with photo textures (CC0, lib/tex, see fix/v4/ASSETS.md) laid on without UVs
   (three sided projection in the object's own space, so the picture travels with the part). On tier medium and high the
   normal detail and the roughness and occlusion picture are used too; on low only the colour picture.

   L.mat.concrete({ key, tone, scale, face, boards })  cast concrete: pour layers and pores, real surface relief. face 'cast' (default, with
                                                board marks along y; boards: 'x' | 'z' for other members, false for none) or 'smooth'
   L.mat.cutface({ key })                       the calm sawn face of a split member, sparse stones; rust stain and honeycomb marks
   L.mat.floor()  L.mat.wall()                  the workshop floor slab and the plastered wall
   L.mat.rust({ key, rest })                    reinforcing steel: mill scale and rust (rest: false = picture by position, for bent bars, L.bend)
   L.mat.paint(colour, { key })                 painted machine steel (worn enamel)
   L.mat.bright({ rough })                      bright machined steel (rams, columns): mirrors the sky
   L.mat.dark()  L.mat.wire()  L.mat.wood()     black oxide steel (grips, bolts), tie wire, sawn timber
   Same key = same material (shared uniforms). Give a member its own key when it shows a force field or goes x ray.

   Every one of these carries the course's force language in its shader, silent at rest (see force.js and view.js):
     material.userData.u.uField   0 to 1: how strongly the squeeze and pull tones show (needs the vertex attribute aS)
     material.userData.u.uGhost   0 to 1: x ray (the surface thins to a faint shell; set by L.view.xray)
   A mesh that bends keeps its picture in place when its geometry has the attribute "rest" (L.geo.keepRest(geometry)).

   L.geo.block(x0, x1, y0, y1, z0, z1, { seed, cell, amp, round, chips })  cast block: crisp arrises with a 2 mm chamfer and the odd chip, faces
                                                             that wander about 1 mm (no pillow edges) + rest
   L.geo.cage({ x0, x1, y0, zc, b, h, cover, bot, top, link, s, cut })  a beam cage inside its concrete (see the function)
   L.barScale                                                1: bars at true diameter (the one switch to draw all bars thicker)
   L.geo.bar(dia_mm, length_m, { draw })                     ribbed bar along +Y from the origin: two long ribs, slanted cross ribs
   L.geo.rebar(a, b, dia_mm, { draw, key })                  Mesh of a bar from a to b (Vector3)
   L.geo.barEnd(dia_mm)                                      the sawn end of a bar (rib outline, dark rim), facing +z, with L.mat.sawn()
   L.geo.stirrup(w, h, dia_mm, { draw, hook })               Mesh: closed stirrup in the XY plane, bent corners (radius 2 dia),
                                                             two 135 degree hooks with 10 dia tails at the top left corner
   L.geo.ties(points, r)                                     tie wire at crossings (one InstancedMesh)
   L.geo.rounded(w, h, d, r)                                 box with rounded edges (machine parts)
   L.geo.ibeam(depth, width, tf, tw, len)  L.geo.weld(points, r)   rolled I section along +z; a weld bead along a polyline
   L.mat.block()  L.mat.cladding()                           the workshop's painted block wall and profiled steel cladding
   L.geo.keepRest(geometry)                                  remember the rest shape for the shader */
(function (root) {
  'use strict';
  var P = (root.V4Lib = root.V4Lib || { parts: [] }).parts;
  P.push(function (L, W, o) {
    var R = W.THREE, q = o.quality, detail = q.detail, base = o.base;
    var V = function (x, y, z) { return new R.Vector3(x, y, z); };
    L.TONE = { squeeze: new R.Color(0x5a6f88), pull: new R.Color(0xa88a52) }; /* muted cool slate, muted warm ochre: the only force colours (never red) */

    /* ---------- pictures ---------- */
    var TC = {};
    function tex(name, data) {
      if (TC[name]) return TC[name];
      var t = new R.TextureLoader().load(base + 'tex/' + name + '.jpg', function () { L.dirty(); });
      t.wrapS = t.wrapT = R.RepeatWrapping; t.anisotropy = q.maxAniso || q.aniso; if (!data) t.colorSpace = R.SRGBColorSpace;
      return (TC[name] = t);
    }
    L.tex = tex;

    /* ---------- the one shader recipe ---------- */
    var HEAD_V = 'attribute float aS; varying float vS; varying vec3 vOP; varying vec3 vON;\n#ifdef USE_REST\nattribute vec3 rest;\n#endif\n';
    var HEAD_F = [
      'varying float vS; varying vec3 vOP; varying vec3 vON; uniform mat4 modelMatrix;',
      'uniform sampler2D tD; uniform float uScale; uniform float uField; uniform float uGhost; uniform vec3 uTint; uniform vec3 uSq; uniform vec3 uPu; uniform vec3 uOffs;',
      '#ifdef USE_DETAIL', 'uniform sampler2D tN; uniform sampler2D tA; uniform float uBump;', '#endif',
      'vec3 l4w(vec3 n){ vec3 w = pow(abs(n), vec3(6.0)); return w / (w.x + w.y + w.z); }',
      'vec4 l4tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy) * w.x + texture2D(t, p.xz + 0.37) * w.y + texture2D(t, p.xy + 0.71) * w.z; }', ''].join('\n');
    function make(key, c) {
      var u = { tD: { value: tex(c.d) }, uScale: { value: c.scale || 1 }, uField: { value: 0 }, uGhost: { value: 0 }, uTint: { value: new R.Color(c.tint == null ? 0xffffff : c.tint) },
        uSq: { value: L.TONE.squeeze }, uPu: { value: L.TONE.pull }, uOffs: { value: V(c.seed || 0, (c.seed || 0) * 0.37, (c.seed || 0) * 0.71) } };
      if (c.uni) Object.keys(c.uni).forEach(function (k) { u[k] = c.uni[k]; });
      var useD = detail >= 1 && c.n;
      if (useD) { u.tN = { value: tex(c.n, true) }; u.tA = { value: c.arm ? tex(c.arm, true) : tex(c.n, true) }; u.uBump = { value: c.bump == null ? 1 : c.bump }; }
      var m = new R.MeshStandardMaterial({ color: 0xffffff, roughness: c.rough == null ? 0.9 : c.rough, metalness: c.metal || 0 });
      if (c.envI != null) m.envMapIntensity = c.envI;
      m.userData.u = u; m.userData.key = key; m.defines = {}; if (useD) m.defines.USE_DETAIL = ''; if (c.rest !== false) m.defines.USE_REST = '';
      m.onBeforeCompile = function (sh) {
        Object.keys(u).forEach(function (k) { sh.uniforms[k] = u[k]; });
        sh.vertexShader = HEAD_V + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = aS;\n#ifdef USE_REST\n vOP = rest;\n#else\n vOP = position;\n#endif\n vON = normal;');
        sh.fragmentShader = HEAD_F + (c.head || '') + sh.fragmentShader
          .replace('#include <map_fragment>', [
            'vec3 oN = normalize(vON); vec3 tw = l4w(oN); vec3 tp = (vOP + uOffs) / uScale;',
            'vec4 dC = l4tri(tD, tp, tw); vec3 base = dC.rgb * uTint;', c.body || '',
            '#ifdef USE_DETAIL', 'vec4 aC = l4tri(tA, tp, tw);', c.arm ? 'base *= mix(1.0, aC.r, 0.55);' : '', '#endif',
            /* the force field: cool where squeezed (vS < 0), warm where pulled (vS > 0), only while uField > 0 */
            /* the tone only shifts the hue of the material and keeps its brightness and texture, so concrete still reads as concrete */
            'float fS = clamp(vS, -1.0, 1.0) * uField; float fa = smoothstep(0.02, 0.9, abs(fS));',
            'vec3 ft = fS < 0.0 ? uSq : uPu; float lum = dot(base, vec3(0.3333)); vec3 hue = ft / max(dot(ft, vec3(0.3333)), 1e-3);',
            'base = mix(base, hue * lum, fa * (fS < 0.0 ? 0.5 : 0.42));',
            'diffuseColor.rgb *= base;'].join('\n'))
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef USE_DETAIL\n' + (c.arm ? ' roughnessFactor *= mix(0.75, 1.15, aC.g);' : '') + '\n#endif')
          .replace('#include <normal_fragment_maps>', [
            '#include <normal_fragment_maps>', '#ifdef USE_DETAIL',
            ' vec3 m1 = vec3(-1.0); vec3 nx = texture2D(tN, tp.zy).xyz * 2.0 + m1, ny = texture2D(tN, tp.xz + 0.37).xyz * 2.0 + m1, nz = texture2D(tN, tp.xy + 0.71).xyz * 2.0 + m1;',
            ' nx.xy *= uBump; ny.xy *= uBump; nz.xy *= uBump;',
            ' nx = vec3(nx.xy + oN.zy, abs(nx.z) * oN.x); ny = vec3(ny.xy + oN.xz, abs(ny.z) * oN.y); nz = vec3(nz.xy + oN.xy, abs(nz.z) * oN.z);',
            ' vec3 on2 = normalize(nx.zyx * tw.x + ny.xzy * tw.y + nz.xyz * tw.z);',
            ' normal = normalize(mat3(viewMatrix) * (mat3(modelMatrix) * on2)) * faceDirection;', '#endif'].join('\n'))
          .replace('#include <dithering_fragment>', [
            '#include <dithering_fragment>',
            ' if (uGhost > 0.0) { float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);',
            '  gl_FragColor.a *= mix(1.0, 0.10 + 0.5 * rim + 0.35 * fa, uGhost); }'].join('\n'));
      };
      /* the program is shared only by materials with the same shader text (the body differs with tone, boards, ...) */
      var bh = 0, bs = c.body || ''; for (var i = 0; i < bs.length; i++) bh = (bh * 31 + bs.charCodeAt(i)) | 0;
      m.customProgramCacheKey = function () { return 'v4l-' + (c.prog || key) + (useD ? 'd' : '') + (c.rest !== false ? 'r' : '') + bh; };
      return m;
    }
    var MC = {};
    function cached(k, f) { return MC[k] || (MC[k] = f()); }
    L.mat = {};
    L.mat.concrete = function (c) {
      c = c || {}; var face = c.face || 'cast';
      return cached('conc-' + face + '-' + (c.key || 'a'), function () {
        return make('conc', { prog: 'conc-' + face, d: face === 'smooth' ? 'conc2_d' : 'conc_d', n: face === 'smooth' ? 'conc2_n' : 'conc_n', arm: face === 'smooth' ? null : 'conc_arm',
          scale: c.scale || (face === 'smooth' ? 1.6 : 1.25), rough: 0.93, bump: c.bump == null ? 1.25 : c.bump, tint: c.tint == null ? 0xf2f0ec : c.tint, seed: c.seed || 0, envI: 0.75,
          /* concrete is grey, never brown: pull the picture toward grey, keep its light and dark patches */
          body: 'base = mix(vec3(dot(base, vec3(0.3333))), base, 0.45) * ' + (c.tone == null ? 1.12 : c.tone).toFixed(2) + ';' +
            /* board marks on the side faces of a member cast in timber forms: boards 150 mm, each a shade apart, a fine seam between */
            (face === 'cast' && c.boards !== false ? ' { float by = (vOP.' + (c.boards || 'y') + ' + uOffs.y) / 0.15; float bi = floor(by), bf = fract(by); float hb = fract(sin(bi * 91.7 + uOffs.x * 3.1) * 43758.5);' +
              ' float sd = 1.0 - smoothstep(0.45, 0.75, abs(oN.y)); base *= 1.0 + sd * ((hb - 0.5) * 0.08 - 0.16 * (1.0 - smoothstep(0.0, 0.018, min(bf, 1.0 - bf)))); }' : '') });
      });
    };
    L.mat.floor = function () { return cached('floor', function () { return make('floor', { d: 'floor_d', n: 'floor_n', arm: 'floor_arm', scale: 2.6, rough: 0.9, bump: 0.9, rest: false, envI: 0.6,
      body: 'float big = l4tri(tD, tp * 0.13 + 2.3, tw).g; base = mix(vec3(dot(base, vec3(0.3333))), base, 0.22) * (0.95 + 0.5 * big);' +
        /* saw cut joints every 3 m: a cast floor slab, not bare ground */
        ' vec2 jg = abs(fract(vOP.xz / 3.0) + vec2(-0.5)); base *= 1.0 + smoothstep(0.4965, 0.4992, max(jg.x, jg.y)) * -0.55;' }); }); };
    /* the same cast floor fading out between r0 and r1 (m from the mesh's origin) into the hall photograph (L.hallPhoto) */
    L.mat.floorFade = function (r0, r1) { return cached('floorfade' + r0 + '-' + r1, function () { var m = make('floor', { prog: 'floorfade', d: 'floor_d', n: 'floor_n', arm: 'floor_arm', scale: 2.6, rough: 0.9, bump: 0.9, rest: false, envI: 0.6,
      body: 'float big = l4tri(tD, tp * 0.13 + 2.3, tw).g; base = mix(vec3(dot(base, vec3(0.3333))), base, 0.22) * (0.95 + 0.5 * big);' +
        ' vec2 jg = abs(fract(vOP.xz / 3.0) + vec2(-0.5)); base *= 1.0 + smoothstep(0.4965, 0.4992, max(jg.x, jg.y)) * -0.55;' +
        ' diffuseColor.a *= 1.0-smoothstep(' + r0.toFixed(2) + ', ' + r1.toFixed(2) + ', length(vOP.xz));' }); m.transparent = true; return m; }); };
    L.mat.wall = function (c) { c = c || {}; return cached('wall-' + (c.key || 'a'), function () { return make('wall', { d: 'wall_d', n: 'wall_n', scale: 2.2, rough: 0.95, bump: 0.8, rest: false, tint: c.tint == null ? 0xe9e4d8 : c.tint, envI: 0.5,
      body: 'float big = l4tri(tD, tp * 0.09 + 5.1, tw).g; base *= 0.9 + 0.22 * big;' }); }); };
    /* the workshop's back wall: painted concrete blocks below, profiled steel cladding above; both darken upward (out of the light) */
    L.mat.block = function () { return cached('block', function () { return make('block', { d: 'block_d', n: 'block_n', scale: 1.1, rough: 0.92, bump: 0.7, rest: false, envI: 0.45,
      body: 'float bl = dot(base, vec3(0.3333)); base = vec3(0.68, 0.665, 0.63) * (0.55 + 1.25 * bl) * mix(1.0, 0.62, smoothstep(1.0, 3.2, vOP.y));' }); }); };
    L.mat.cladding = function () { return cached('clad', function () { return make('clad', { d: 'corr_d', n: 'corr_n', scale: 0.9, rough: 0.55, metal: 0.4, bump: 1, rest: false, envI: 0.6,
      body: 'float cl = dot(base, vec3(0.3333)); base = vec3(0.5, 0.53, 0.52) * (0.5 + 1.4 * cl) * mix(0.62, 0.42, smoothstep(3.2, 7.0, vOP.y));' }); }); };
    L.mat.rust = function (c) {
      c = c || {};
      return cached('rust-' + (c.key || 'a') + (c.rest === false ? '-p' : ''), function () {
        return make('rust', { d: 'rust_d', n: 'rust_n', arm: 'rust_arm', scale: c.scale || 0.11, rough: 0.78, metal: 0.35, bump: 0.8, seed: c.seed || 0, envI: 0.7, rest: c.rest,
          /* blue grey mill scale shows through the rust in patches */
          body: 'float ms = smoothstep(0.2, 0.42, l4tri(tD, tp * 0.31 + 1.7, tw).r + 0.25 * dC.g); base = mix(vec3(0.13, 0.125, 0.125) + 0.3 * dC.rgb, dC.rgb * vec3(0.95, 0.78, 0.66), 0.25 + 0.75 * ms) * uTint;' });
      });
    };
    /* hot rolled plate and billet: blue grey mill scale, a little rust at the edges of the patches */
    L.mat.mill = function (c) { c = c || {}; return cached('mill-' + (c.key || 'a'), function () { return make('mill', { d: 'rust_d', n: 'rust_n', arm: 'rust_arm', scale: c.scale || 0.6, rough: 0.6, metal: 0.55, bump: 0.6, seed: c.seed || 0, envI: 0.8,
      body: 'float mr = smoothstep(0.26, 0.52, l4tri(tD, tp * 0.37 + 2.9, tw).r + 0.2 * dC.g); base = mix(vec3(0.25, 0.27, 0.3) * (0.45 + 1.9 * dC.g), dC.rgb * vec3(0.8, 0.6, 0.46), 0.75 * mr);' }); }); };
    L.mat.paint = function (colour, c) {
      c = c || {}; var k = 'paint-' + colour + '-' + (c.key || 'a');
      return cached(k, function () { return make('paint', { d: 'paint_d', n: 'paint_n', arm: 'paint_arm', scale: c.scale || 0.9, rough: c.rough == null ? 0.42 : c.rough, metal: 0.25, bump: 0.5, tint: colour, envI: 1,
        /* the enamel takes its colour from uTint, its wear and scratches from the picture */
        body: 'float pl = dot(dC.rgb, vec3(0.3333)); float bigp = l4tri(tD, tp * 0.23 + 4.1, tw).g; base = uTint * (0.5 + 1.9 * pl) * (0.86 + 0.5 * bigp);' }); });
    };
    /* industrial enamel on steel from a PHOTOGRAPH (Poly Haven green_metal_rust, CC0): the paint keeps the photo's own shading and
       wear; where the photo shows a chip or a rust run (not green) its real colour stays. colour null: the photo's own green */
    L.mat.enamel = function (colour, c) {
      c = c || {}; var k = 'enamel-' + colour + '-' + (c.key || 'a');
      return cached(k, function () { return make('enamel', { d: 'gpaint_d', n: 'gpaint_n', arm: 'gpaint_arm', scale: c.scale || 0.8, rough: c.rough == null ? 0.5 : c.rough, metal: 0.2, bump: c.bump == null ? 0.7 : c.bump, tint: colour == null ? 0xffffff : colour, seed: c.seed || 0, envI: 0.9, rest: c.rest,
        body: colour == null ? 'base = dC.rgb * 1.08;' :
          'float pg = smoothstep(-0.004, 0.012, dC.g-max(dC.r, dC.b)); float pl = dot(dC.rgb, vec3(0.3333)); base = mix(dC.rgb * vec3(1.05, 0.95, 0.9), uTint * clamp(pl / 0.052, 0.2, 2.2), pg);' /* the photo's paint averages 0.052 (linear): the new colour keeps its light and dark, not its green */ }); });
    };
    /* worn steel sheet from a PHOTOGRAPH (Poly Haven metal_plate_02, CC0): scuffed plate with its weld seams, a little rust */
    L.mat.sheet = function (c) { c = c || {}; return cached('sheet-' + (c.key || 'a'), function () { return make('sheet', { d: 'mplate2_d', n: 'mplate2_n', arm: 'mplate2_arm', scale: c.scale || 4, rough: 0.55, metal: 0.55, bump: 0.8, seed: c.seed || 0, envI: 0.85, rest: c.rest,
      body: 'base = dC.rgb * 1.15;' }); }); };
    L.mat.bright = function (c) { c = c || {}; return cached('bright-' + (c.rough || 0.22), function () { return new R.MeshStandardMaterial({ color: 0xd9dcdf, roughness: c.rough || 0.22, metalness: 1, envMapIntensity: 1.1 }); }); };
    L.mat.dark = function () { return cached('dark', function () { return make('dark', { d: 'paint_d', n: 'paint_n', arm: 'paint_arm', scale: 0.5, rough: 0.55, metal: 0.7, bump: 0.6, tint: 0x3a3d42, envI: 0.9, body: 'base = uTint * (0.5 + 2.0 * dot(dC.rgb, vec3(0.3333)));' }); }); };
    /* a sawn bar end: dull grey steel, not a mirror */
    L.mat.sawn = function () { return cached('sawn', function () { return new R.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.48, metalness: 0.7, envMapIntensity: 0.7, vertexColors: true }); }); };
    L.mat.wire = function () { return cached('wire', function () { return new R.MeshStandardMaterial({ color: 0x6f6a63, roughness: 0.55, metalness: 0.7 }); }); };
    L.mat.wood = function (c) { c = c || {}; return cached('wood-' + (c.key || 'a'), function () { return make('wood', { d: 'wood', scale: c.scale || 0.3, rough: 0.86, tint: c.tint == null ? 0xd9c7a6 : c.tint, seed: c.seed || 0, envI: 0.5, body: 'float wl = dot(base, vec3(0.3333)); base = mix(vec3(wl), base, 0.45) * vec3(1.1, 1.0, 0.84) * 2.1;' }); }); };
    /* the cut face of a split member: fine sawn concrete, a little lighter than the cast skin, calm */
    /* A calm sawn face: even grey mortar with sparse cut stones (10 to 20 mm). Its marks (all off by default, uniforms in
       material.userData.u; face coordinates = the two axes of the face plane in the mesh's own space, metres):
         uRust  vec4(x0, y0, x1, y1)  a rust stain creeping from (x0, y0) toward (x1, y1); uRustA 0..1 how far it has crept
         uHoney vec4(cx, cy, hw, hh) a honeycomb (voids, bare stones) over that rectangle;    uHoneyA 0..1
         uSpall vec4(cx, cy, r, 0)  a spalled patch (the cover broken off) round that point;   uSpallA 0..1 */
    L.mat.cutface = function (c) { c = c || {}; return cached('cutf-' + (c.key || 'a'), function () { return make('cutf', { d: 'conc2_d', n: 'conc2_n', scale: 0.55, rough: 0.96, bump: 0.35, tint: 0xffffff, seed: c.seed || 2, envI: 0.6,
      uni: { uRust: { value: new R.Vector4(0, 0, 0, 0) }, uRustA: { value: 0 }, uHoney: { value: new R.Vector4(0, 0, 0, 0) }, uHoneyA: { value: 0 }, uSpall: { value: new R.Vector4(0, 0, 0, 0) }, uSpallA: { value: 0 } },
      head: 'uniform vec4 uRust; uniform float uRustA; uniform vec4 uHoney; uniform float uHoneyA; uniform vec4 uSpall; uniform float uSpallA;\nfloat l4h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n',
      body: [
        'vec2 fp = abs(oN.x) > 0.5 ? vOP.zy : abs(oN.y) > 0.5 ? vOP.xz : vOP.xy;',
        'float lm = dot(base, vec3(0.3333)); base = vec3(0.135, 0.133, 0.13) * (0.78 + 0.44 * lm);',          /* calm darker mortar, little contrast: clearly not the cast skin */
        /* sparse stones: one in about a third of the 21 mm cells, grey to grey brown, a darker rim. One cell per pixel (the
           stone stays inside its cell), so the face stays cheap on a slow PC */
        /* two sizes of cut stone (about 20 mm and 8 mm cells), varied in size and tone: dark basalt, grey brown, pale quartz grey */
        'for (int lv = 0; lv < 2; lv++) { float cs = lv == 0 ? 0.021 : 0.0085; vec2 sc = fp / cs; vec2 ci = floor(sc); float st = 0.0; vec3 stc = vec3(0.0); float h = l4h(ci + uOffs.xy + float(lv) * 17.0);',
        'if (h < (lv == 0 ? 0.42 : 0.3)) { vec2 cc = ci + 0.36 + 0.28 * vec2(l4h(ci + 3.1), l4h(ci + 7.7)); float rr = 0.15 + 0.2 * l4h(ci + 11.3); vec2 dd = (sc - cc) * vec2(1.0, 1.0 + 0.6 * l4h(ci + 5.0));',
        '  float rq = length(dd) * (1.0 + 0.09 * sin(atan(dd.y, dd.x) * 3.0 + h * 40.0) + 0.05 * sin(atan(dd.y, dd.x) * 5.0 + h * 90.0));',
        '  st = smoothstep(rr, rr * 0.8, rq); float k = l4h(ci + 13.7); stc = mix(mix(vec3(0.07, 0.072, 0.078), vec3(0.2, 0.175, 0.14), step(0.4, k)), vec3(0.215, 0.21, 0.198), step(0.75, k));',
        '  stc *= (0.8 + 0.4 * l4h(ci + 17.0)) * (0.86 + 0.14 * smoothstep(rr - 0.035, rr - 0.1, rq)); }',
        'base = mix(base, stc, st * 0.88); }',
        /* rust stain: brown, soft edged, creeping along its line */
        'if (uRustA > 0.0) { vec2 ra = uRust.xy, rb = uRust.zw, ab = rb - ra; float tt = clamp(dot(fp - ra, ab) / max(dot(ab, ab), 1e-6), 0.0, uRustA); float rd = length(fp - (ra + ab * tt));',
        '  float rw = 0.034 + 0.008 * uRustA; rw -= 0.016 * tt / max(uRustA, 0.05); float rs = 1.0-smoothstep(0.002, rw, rd + 0.004 * sin(fp.x * 240.0 + fp.y * 170.0)); base = mix(base, vec3(0.34, 0.18, 0.07) * (0.75 + 0.5 * lm), rs * 0.9); }',
        /* honeycomb: where the mortar did not reach, irregular dark voids between bare stones, deeper toward their middle */
        'if (uHoneyA > 0.0) { vec2 hq = abs(fp - uHoney.xy) - uHoney.zw; float inr = smoothstep(0.008, -0.006, max(hq.x, hq.y) + 0.004 * sin(fp.x * 310.0 + fp.y * 170.0));',
        '  vec2 hc = fp / 0.013; vec2 hi = floor(hc); float vo = 0.0; float bs = 0.0;',
        '  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 ci = hi + vec2(float(i), float(j)); vec2 cc = ci + 0.5 + 0.5 * (vec2(l4h(ci + 1.3), l4h(ci + 2.9)) - 0.5); vec2 dd = hc - cc; float an = atan(dd.y, dd.x);',
        '   float rq = length(dd) * (1.0 + 0.25 * sin(an * 3.0 + l4h(ci) * 30.0) + 0.12 * sin(an * 5.0 + l4h(ci + 9.0) * 50.0)); float rr = 0.3 + 0.35 * l4h(ci + 4.4);',
        '   if (l4h(ci + 6.1) < 0.55) vo = max(vo, smoothstep(rr, rr * 0.35, rq)); else bs = max(bs, smoothstep(rr + 0.08, rr - 0.04, rq)); }',
        '  vec3 hb = mix(vec3(0.2, 0.195, 0.19), vec3(0.32, 0.3, 0.27) * (0.85 + 0.3 * l4h(hi + 2.0)), bs);',
        '  hb = mix(hb, vec3(0.03, 0.03, 0.03), vo * 0.92); base = mix(base, hb, inr * uHoneyA); }',
        /* spall: the cover broken off a corner, a rough darker recess with a ragged edge */
        'if (uSpallA > 0.0) { vec2 sd = fp - uSpall.xy; float an = atan(sd.y, sd.x); float rq = length(sd) * (1.0 + 0.22 * sin(an * 4.0 + 1.3) + 0.12 * sin(an * 9.0 + 0.4));',
        '  float sp = smoothstep(uSpall.z, uSpall.z-0.004, rq) * uSpallA; float rim = smoothstep(uSpall.z+0.002, uSpall.z-0.002, rq) * smoothstep(uSpall.z-0.006, uSpall.z-0.002, rq);',
        '  vec3 br = vec3(0.17, 0.165, 0.16) * (0.7 + 0.6 * l4tri(tD, tp * 4.0 + 3.0, tw).g); base = mix(base, br, sp); base *= 1.0 - 0.6 * rim * uSpallA; }'
      ].join('\n') }); }); };

    /* ---------- site soil from PHOTOGRAPHS (29 Nov, owner: real, rough, uneven building site soil, like a freshly dug wall;
       Poly Haven CC0: dry_ground_rocks, brown_mud_dry, red_laterite_soil_stones). L.mat.soilLook(strataMaterial) gives a
       soil cross section (W.mat.strata) these pictures: dark brown topsoil, tan sandy clay with stones and dry cracks, red
       laterite deeper down (Rwanda), with the scrape marks of the digger bucket running down the face and lumps and
       shadows; it keeps the material's own uniforms (the layers still dip under a settling pad). L.mat.soilGround() turns
       the site ground and the backfill into the same brown photographed soil. Both change the shared materials in place. */
    var SOIL_T = [
      'vec3 cTs = ts.rgb * vec3(0.78, 0.72, 0.68); vec3 cCl = cl.rgb * vec3(1.02, 0.96, 0.9); cCl = mix(vec3(dot(cCl, vec3(0.333))), cCl, 0.78); vec3 cGv = mix(cCl * vec3(0.8, 0.74, 0.68), gv.rgb * vec3(0.95, 0.78, 0.7), 0.35);',
      '#ifdef V4_SOIL_LOW', 'float gouge = 0.5;', '#else', 'float g1 = v3Tri(t1, vec3(q.x * 0.31, q.y * 0.05, q.z * 0.31) + 2.7, wN, 2.4).g; float g2 = v3Tri(t0, vec3(q.x * 0.9, q.y * 0.12, q.z * 0.9) + 5.1, wN, 1.5).r;',
      'float gouge = smoothstep(0.35, 0.65, g1) * 0.5 + smoothstep(0.42, 0.58, g2) * 0.5;', '#endif'].join('\n');
    L.mat.soilLook = function (m) {
      if (!m || m.userData.soilLook) return m; var u = m.userData.u; if (!u || !u.t0 || !u.t1 || !u.t2) return m;
      u.t0.value = tex('soilg_d'); u.t1.value = tex('soilw_d'); u.t2.value = tex('soilr_d');
      var ob = m.onBeforeCompile, ck = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh) {
        ob.call(this, sh); var f = sh.fragmentShader, i0 = f.indexOf('vec3 cTs = '), i1 = i0 < 0 ? -1 : f.indexOf('\n', i0);
        if (i0 < 0 || f.indexOf('wC = c;') < 0) { console.warn('soilLook: strata shader changed'); return; }
        f = f.slice(0, i0) + (q.tier === 'low' ? '#define V4_SOIL_LOW\n' : '') + SOIL_T + f.slice(i1);
        if (q.tier !== 'low') f = f.replace('vec4 cl = v3Tri(t1, q, wN, 2.4);', 'vec4 cl = mix(v3Tri(t1, q, wN, 3.8), v3Tri(t1, q * 0.43 + 1.9, wN, 3.8), 0.4);'); /* larger lumps, less speckle (not on a weak PC: fewer texture reads) */
        else f = f.replace('vec4 cl = v3Tri(t1, q, wN, 2.4);', 'vec4 cl = v3Tri(t1, q, wN, 3.8);');
        /* the bucket's scrape marks: long, slightly wavy grooves down the face, lighter ridges between them */
        f = f.replace('wC = c;', 'c *= 0.8 + 0.38 * gouge; wC = c;').replace('wH = dot(c, vec3(0.7));', 'wH = dot(c, vec3(0.7)) + gouge * 0.6;');
        sh.fragmentShader = f;
      };
      m.customProgramCacheKey = function () { return (ck ? ck.call(this) : 'strata') + '-v4soil'; };
      m.userData.soilLook = true; m.needsUpdate = true; return m;
    };
    L.mat.soilGround = function () {
      var s = W.mat.soil('site'), fl = W.mat.soil('fill');
      if (s.userData.u && s.userData.u.t0 && !s.userData.soilLook) { s.userData.u.t0.value = tex('soilg_d'); s.userData.u.uTone.value = 1.0; s.userData.soilLook = true; }
      if (fl.userData.u && fl.userData.u.t0 && !fl.userData.soilLook) { fl.userData.u.t0.value = tex('soilw_d'); fl.userData.u.uTone.value = 0.88; fl.userData.soilLook = true; }
    };
    L.mat.plain = function (color, rough, metal) { return new R.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 }); };

    /* ---------- part geometry ---------- */
    L.geo = {};
    /* bars are drawn at their TRUE diameter. L.barScale is the one switch that draws every bar thicker (default 1;
       set localStorage 'bdc-v4.barScale' to try another value). A scene makes bars clear with a closer camera, the split
       section or the x ray, not by fattening them. */
    L.barScale = 1; try { var bs = parseFloat(localStorage.getItem('bdc-v4.barScale')); if (bs > 0.5 && bs < 4) L.barScale = bs; } catch (e) {}
    L.geo.keepRest = function (g) { g.setAttribute('rest', new R.BufferAttribute(Float32Array.from(g.attributes.position.array), 3)); return g; };
    /* a cast block with CRISP arrises: a fine edge band (3, 9, 20 mm) so a 2 mm arris chamfer and the odd chip (6 to 12 mm
       deep, 20 to 40 mm long) stay at the edge; the faces wander by about 1 mm along their own normal only (no pillow edges).
       c: { seed, cell (grid in the face, default 0.08), amp (face wander, default 0.001), round (arris chamfer, 0.002),
            chips (0 to 1, default 1), freeBase (the bottom face may move too) } */
    function hsh(x, y, z, s) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return h - Math.floor(h); }
    function vn(x, y, z, s) {
      var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, r = 0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
      for (var k = 0; k < 8; k++) { var a = k & 1, b = (k >> 1) & 1, e = (k >> 2) & 1; r += hsh(ix + a, iy + b, iz + e, s) * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (e ? fz : 1 - fz); }
      return r;
    }
    function grade(a, b, cell) {
      var len = b - a, f = [0.003, 0.009, 0.02].filter(function (v) { return v < len / 2 - 0.004; }), w = f.length ? f[f.length - 1] : 0, out = [a];
      f.forEach(function (v) { out.push(a + v); });
      var i0 = a + w, i1 = b - w, n = Math.max(1, Math.ceil((i1 - i0) / cell)); for (var k = 1; k < n; k++) out.push(i0 + (i1 - i0) * k / n);
      f.slice().reverse().forEach(function (v) { out.push(b - v); }); out.push(b); return out;
    }
    L.geo.block = function (x0, x1, y0, y1, z0, z1, c) {
      c = c || {}; var cell = c.cell || 0.08, amp = c.amp == null ? 0.001 : Math.min(c.amp, 0.0015), rd = c.round == null ? 0.002 : Math.min(c.round, 0.004), s = c.seed || 1, chips = c.chips == null ? 1 : c.chips;
      var lo = [x0, y0, z0], hi = [x1, y1, z1], G = [grade(x0, x1, cell), grade(y0, y1, cell), grade(z0, z1, cell)], pos = [], idx = [], e = 1e-6;
      /* six faces, each a grid over its two in-plane axes; faces keep their own vertices so the arrises stay sharp */
      [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(function (f) {
        var a = f[0], u = (a + 1) % 3, v = (a + 2) % 3, gu = G[u], gv = G[v], b0 = pos.length / 3, p = [0, 0, 0];
        for (var j = 0; j < gv.length; j++) for (var i = 0; i < gu.length; i++) { p[a] = f[1] > 0 ? hi[a] : lo[a]; p[u] = gu[i]; p[v] = gv[j]; pos.push(p[0], p[1], p[2]); }
        for (var jj = 0; jj + 1 < gv.length; jj++) for (var ii = 0; ii + 1 < gu.length; ii++) {
          var q = b0 + jj * gu.length + ii, r = q + 1, t = q + gu.length, w = t + 1;
          if (f[1] > 0) idx.push(q, r, w, q, w, t); else idx.push(q, w, r, q, t, w);
        }
      });
      for (var n = 0; n < pos.length; n += 3) {
        var P = [pos[n], pos[n + 1], pos[n + 2]], D = [0, 0, 0], on = [], dist = [];
        for (var k = 0; k < 3; k++) { var dl = P[k] - lo[k], dh = hi[k] - P[k]; on[k] = dl < e ? 1 : dh < e ? -1 : 0; dist[k] = Math.min(dl, dh); }
        for (var a2 = 0; a2 < 3; a2++) {
          if (!on[a2] || (a2 === 1 && on[1] === 1 && !c.freeBase)) continue;
          var inw = on[a2], pull = (vn(P[0] * 9, P[1] * 9, P[2] * 9, s + a2) - 0.5) * 2 * amp;   /* the face wanders along its normal */
          for (var b2 = 0; b2 < 3; b2++) {
            if (b2 === a2) continue; var d = dist[b2];
            /* edge profile: a 2 mm chamfer at the arris, and here and there a chip that eats into the band */
            var ch = vn(P[0] * 14, P[1] * 14, P[2] * 14, s + 7 + b2), cd = chips * (ch > 0.72 ? (0.006 + 0.012 * (ch - 0.72) / 0.28) : 0), cw = 0.022;
            pull -= rd * Math.max(0, 1 - d / 0.004) + cd * Math.pow(Math.max(0, 1 - d / cw), 1.6);
          }
          D[a2] += -inw * pull; /* positive pull pushes out of the face; chamfer and chips push in */
        }
        pos[n] += D[0]; pos[n + 1] += D[1]; pos[n + 2] += D[2];
      }
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return L.geo.keepRest(g);
    };
    var BG = {};
    L.geo.bar = function (dia, len, c) {
      c = c || {}; var draw = c.draw || L.barScale, k = dia + ':' + len.toFixed(4) + ':' + draw; if (BG[k]) return BG[k];
      var r = draw * dia / 2000, pitch = 0.72 * dia / 1000 * draw, cap = [160, 500, 800][detail], rad = [7, 12, 16][detail];
      var rings = Math.ceil(len / pitch * 7); if (rings > cap) { rings = cap; pitch = Math.max(pitch, len * 6 / cap); }
      rings = Math.max(2, rings);
      var g = new R.CylinderGeometry(r, r, len, rad, rings, false); g.translate(0, len / 2, 0);
      var p = g.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), ca = Math.cos(a), sa = Math.sin(a);
        var side = ca >= 0 ? 0 : 0.5, ph = (y / pitch + side + sa * (ca >= 0 ? 0.42 : -0.42)) % 1; if (ph < 0) ph += 1;
        var pulse = ph < 0.3 ? Math.sin(ph / 0.3 * Math.PI) : 0, cres = Math.pow(Math.abs(ca), 0.6);
        var f = 1 + 0.1 * pulse * cres + (Math.abs(sa) > 0.955 ? 0.075 : 0);
        p.setXYZ(i, x * f, y, z * f);
      }
      g.computeVertexNormals(); L.geo.keepRest(g); return (BG[k] = g);
    };
    /* the sawn end of a ribbed bar (faces +z): bright cut steel inside, the rib outline (two long ribs, cross rib bumps) and a
       darker rim where the saw burr and mill scale are. Vertex colours: use L.mat.sawn() (or any material with vertexColors) */
    var BE = {};
    L.geo.barEnd = function (dia, draw) {
      var k = dia + ':' + (draw || L.barScale); if (BE[k]) return BE[k];
      var r = (draw || L.barScale) * dia / 2000, N = 48, pos = [0, 0, 0], col = [0.8, 0.8, 0.8], idx = [];
      for (var i = 0; i < N; i++) { var a = i / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), bump = Math.abs(sa) > 0.94 ? 0.08 : (i % 4 === 0 && Math.abs(ca) > 0.3 ? 0.05 : 0);
        pos.push(0.8 * r * ca, 0.8 * r * sa, 0); col.push(0.74, 0.74, 0.73); pos.push(r * (1 + bump) * ca, r * (1 + bump) * sa, 0); col.push(0.3, 0.27, 0.24); }
      for (i = 0; i < N; i++) { var a0 = 1 + 2 * i, a1 = 1 + 2 * ((i + 1) % N); idx.push(0, a0, a1, a0, a0 + 1, a1 + 1, a0, a1 + 1, a1); }
      var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new R.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      g.userData.cached = true; return (BE[k] = g);
    };
    L.geo.rebar = function (a, b, dia, c) {
      c = c || {}; var d = new R.Vector3().subVectors(b, a), len = d.length(), m = new R.Mesh(L.geo.bar(dia, len, c), c.material || L.mat.rust({ key: c.key }));
      m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; m.receiveShadow = true; return m;
    };
    L.geo.stirrup = function (w, h, dia, c) {
      c = c || {}; var draw = c.draw || L.barScale, d = draw * dia / 1000, r = d / 2, br = 2 * d + r, hx = w / 2, hy = h / 2, tail = Math.max(6 * d, 0.05), pts = [];
      function arc(cx, cy, a0, a1, z) { var n = 7; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push(V(cx + br * Math.cos(a), cy + br * Math.sin(a), z)); } }
      /* start: hook tail inside the core, pointing 45 degrees down and right from the top left corner, then round that corner
         (135 degree bend), clockwise round the rectangle, and a second 135 degree hook back into the core, one bar behind */
      var cxl = -hx + br, cyt = hy - br, s2 = Math.SQRT1_2, z1 = d * 0.55, z2 = -d * 0.55;
      var t0 = V(cxl + br * Math.cos(Math.PI * 1.25) + s2 * tail, cyt + br * Math.sin(Math.PI * 1.25) - s2 * tail, z1);
      pts.push(t0); arc(cxl, cyt, Math.PI * 1.25, Math.PI * 0.5, z1);                 /* hook 1 into the top leg */
      pts.push(V(0, hy, z1 * 0.5));
      arc(hx - br, cyt, Math.PI / 2, 0, 0); arc(hx - br, -hy + br, 0, -Math.PI / 2, 0); arc(-hx + br, -hy + br, -Math.PI / 2, -Math.PI, 0);
      pts.push(V(-hx, 0, z2 * 0.5));
      arc(cxl, cyt, Math.PI, Math.PI * 0.25, z2);                                      /* up the left leg, 135 degrees round the corner */
      pts.push(V(cxl + br * Math.cos(Math.PI * 0.25) + s2 * tail, cyt + br * Math.sin(Math.PI * 0.25) - s2 * tail, z2));
      var path = new R.CurvePath(); for (var i = 0; i + 1 < pts.length; i++) path.add(new R.LineCurve3(pts[i], pts[i + 1]));
      var g = new R.TubeGeometry(path, [56, 140, 200][detail], r, [5, 8, 10][detail], false); L.geo.keepRest(g);
      var m = new R.Mesh(g, c.material || L.mat.rust({ key: c.key })); m.castShadow = true; m.receiveShadow = true; return m;
    };
    L.geo.ties = function (points, r) { return W.ties(points, r, { material: L.mat.wire() }); };
    /* the cage of a beam lying along x, at true bar sizes, INSIDE its concrete with the cover all round:
       var k = L.geo.cage({ x0, x1, y0 (soffit), zc, b, h, cover (m), bot: [n, dia], top: [n, dia], link: dia, s (stirrup spacing, m),
                            first (x of the first stirrup, default x0 + cover + 0.05), cut (x: bars split there, stirrups at x <= cut go
                            with the back), key })
       k.group (k.back, k.front when cut), k.bars [{ mesh, dia, y, z, bottom, front }], k.links [mesh], k.ends (bright sawn ends at
       the cut), k.yb, k.yt (bar centre heights), k.zb, k.zt (bar z), k.d (effective depth, m: top face to the bottom bar centres) */
    L.geo.cage = function (c) {
      var lk = c.link / 1000, cv = c.cover, y0 = c.y0, zc = c.zc || 0, k = { group: new R.Group(), bars: [], links: [], ends: [] };
      var mb = L.mat.rust({ key: (c.key || 'cage') + '-bot' }), mt = L.mat.rust({ key: (c.key || 'cage') + '-top', seed: 3 }), ml = L.mat.rust({ key: (c.key || 'cage') + '-link', seed: 5 });
      k.mats = { bot: mb, top: mt, link: ml };
      /* the front part (beyond the cut) has its own materials so it can fade away with the front concrete: k.fadeFront(a) */
      var fk = (c.key || 'cage') + '-f', fb = L.mat.rust({ key: fk + 'b' }), ft = L.mat.rust({ key: fk + 't', seed: 3 }), fl = L.mat.rust({ key: fk + 'l', seed: 5 }), fe = new R.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.48, metalness: 0.7, envMapIntensity: 0.7, vertexColors: true });
      k.fadeFront = function (a) { [fb, ft, fl, fe].forEach(function (m) { m.transparent = a < 0.999; m.opacity = a; m.depthWrite = a > 0.5; }); if (k.front) k.front.visible = a > 0.02; if (k.frontTies) k.frontTies.visible = a > 0.6; };
      if (c.cut != null) { k.back = new R.Group(); k.front = new R.Group(); k.group.add(k.back, k.front); }
      var bright = L.mat.sawn(), ex = cv + 0.01;
      function row(n, dia, bottom) {
        var r = dia / 2000, y = bottom ? y0 + cv + lk + r : y0 + c.h - cv - lk - r, half = c.b / 2 - cv - lk - r, zs = [];
        for (var i = 0; i < n; i++) zs.push(zc + (n === 1 ? 0 : -half + 2 * half * i / (n - 1)));
        zs.forEach(function (z) {
          var a = c.x0 + ex, b = c.x1 - ex;
          (c.cut != null ? [[a, c.cut, k.back, false], [c.cut, b, k.front, true]] : [[a, b, k.group, false]]).forEach(function (sg) {
            var m = L.geo.rebar(V(sg[0], y, z), V(sg[1], y, z), dia, { material: sg[3] ? (bottom ? fb : ft) : (bottom ? mb : mt) }); sg[2].add(m);
            k.bars.push({ mesh: m, dia: dia, y: y, z: z, bottom: bottom, front: sg[3] });
            if (c.cut != null) { var e = new R.Mesh(L.geo.barEnd(dia), sg[3] ? fe : bright); e.rotation.y = sg[3] ? -Math.PI / 2 : Math.PI / 2; e.position.set(c.cut + (sg[3] ? -0.0004 : 0.0004), y, z); sg[2].add(e); k.ends.push(e); }
          });
        });
        return { y: y, z: zs };
      }
      var B = row(c.bot[0], c.bot[1], true), T = row(c.top[0], c.top[1], false); k.yb = B.y; k.zb = B.z; k.yt = T.y; k.zt = T.z;
      k.d = (y0 + c.h) - B.y;
      var tp = [], first = c.first == null ? c.x0 + cv + 0.05 : c.first;
      for (var x = first; x <= c.x1 - cv - 0.02; x += c.s) {
        var isF = c.cut != null && x > c.cut + 1e-6, l = L.geo.stirrup(c.b - 2 * cv - lk, c.h - 2 * cv - lk, c.link, { material: isF ? fl : ml }); l.rotation.y = Math.PI / 2; l.position.set(x + (c.cut != null && Math.abs(x - c.cut) < 1e-6 ? 0.009 : 0), y0 + c.h / 2, zc); /* the stirrup on the cut stands just in front of the face, whole */
        l.userData.x = x; (c.cut != null ? (x <= c.cut + 1e-6 ? k.back : k.front) : k.group).add(l); k.links.push(l);
        if (c.cut == null || Math.abs(x - c.cut) > 1e-6) [[B.y, B.z[0]], [B.y, B.z[B.z.length - 1]], [T.y, T.z[0]], [T.y, T.z[T.z.length - 1]]].forEach(function (q) { tp.push(V(x, q[0], q[1])); });
      }
      k.tiePoints = tp;
      if (c.cut == null) { k.ties = L.geo.ties(tp, 0.007); k.group.add(k.ties); }
      else { var tb = tp.filter(function (p) { return p.x <= c.cut + 1e-6; }), tf = tp.filter(function (p) { return p.x > c.cut + 1e-6; });
        if (tb.length) k.back.add(L.geo.ties(tb, 0.007)); if (tf.length) k.front.add(k.frontTies = L.geo.ties(tf, 0.007)); }
      return k;
    };
    L.geo.rounded = function (w, h, d, r, seg) {
      r = Math.min(r == null ? 0.01 : r, w / 2 - 1e-4, h / 2 - 1e-4); var s = new R.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      var b = Math.min(r * 0.6, d / 4), g = new R.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg || 2, curveSegments: 4 });
      g.translate(0, 0, -d / 2 + b); return g;
    };
    /* rolled steel I section (universal beam or column): depth along y, flange width along x, length along +z from 0;
       root fillets between web and flanges */
    L.geo.ibeam = function (dp, bw, tf, tw, len) {
      var s = new R.Shape(), hx = bw / 2, hy = dp / 2, w = tw / 2, r = Math.max(tw, 0.006);
      s.moveTo(-hx, -hy); s.lineTo(hx, -hy); s.lineTo(hx, -hy + tf); s.lineTo(w + r, -hy + tf); s.quadraticCurveTo(w, -hy + tf, w, -hy + tf + r);
      s.lineTo(w, hy - tf - r); s.quadraticCurveTo(w, hy - tf, w + r, hy - tf); s.lineTo(hx, hy - tf); s.lineTo(hx, hy); s.lineTo(-hx, hy); s.lineTo(-hx, hy - tf);
      s.lineTo(-w - r, hy - tf); s.quadraticCurveTo(-w, hy - tf, -w, hy - tf - r); s.lineTo(-w, -hy + tf + r); s.quadraticCurveTo(-w, -hy + tf, -w - r, -hy + tf); s.lineTo(-hx, -hy + tf); s.lineTo(-hx, -hy);
      return new R.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 3 });
    };
    /* a weld bead along a polyline of Vector3 points (fillet weld: a slightly lumpy round bead) */
    L.geo.weld = function (pts, r) {
      var path = new R.CurvePath(); for (var i = 0; i + 1 < pts.length; i++) path.add(new R.LineCurve3(pts[i], pts[i + 1]));
      return new R.TubeGeometry(path, Math.max(4, Math.round(path.getLength() / 0.02)), r || 0.004, 6, false);
    };
    L.mesh = function (geo, mat, noCast) { if (mat && mat.defines && mat.defines.USE_REST !== undefined && !geo.attributes.rest) L.geo.keepRest(geo); var m = new R.Mesh(geo, mat); m.castShadow = !noCast; m.receiveShadow = true; return m; };
  });
})(typeof window !== 'undefined' ? window : globalThis);

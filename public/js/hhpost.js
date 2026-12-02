'use strict';
/* ================= HH Post (add-on): a GTA-style camera pipeline =================
   Replaces the old bloom composer with one tuned, cheaper chain that runs on every preset:
     scene  -> HDR render target (multisampled = real anti-aliasing, the old composer had none)
     bloom  -> soft-threshold bright pass + 5-6 level "dual filter" blur (wide, smooth, cheap)
     sun    -> god rays: radial blur of the bright sky around the sun when it's on screen
     DOF    -> cutscenes get depth of field with auto-focus and smooth focus pulls
     final  -> chromatic fringe at the edges, speed blur when flying along, ACES filmic tone
               mapping (same curve the game used), a Los Santos grade (warm highlights, cool
               shadows, deep blue nights), vignette, fine grain, sharpening, dithering; FXAA when
               the GPU can't multisample.
   It also makes dynamic resolution real: the old composer kept rendering at its first size, so the
   automatic "render scale" never saved any GPU time. Every buffer here follows the live size.
   Safety: everything is checked on start-up with a test frame; on any failure it switches itself off
   and hands back the old composer. The renderer's tone mapping moves into the final pass. */
const HHPost = (() => {
  const S = { on: false, failed: false, hdr: false, msaa: 0, fxaa: false, W: 0, H: 0, frame: 0, dofAmt: 0, err: null, lowWanted: false, req: 0.16, focusInit: true };
  let R = null, T = null, quadScene, quadCam, quad, M = {}, RT = {}, orig = null, origBloom = null, tmpV2 = null, tmpV3 = null, tmpV3b = null, depthMat = null, prevFocus = 0;

  // ------------------------------------------------------------------ shaders
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const LUMA = 'float hhLuma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }\n';
  const FS = {
    // bright pass, full -> half res, with a Karis average so single hot pixels don't flicker
    pre: LUMA + `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh, uKnee, uExp; varying vec2 vUv;
      vec3 hhK(vec3 c){ return c / (1.0 + hhLuma(c)); }
      void main(){ vec2 o = uTexel;
        vec3 a = texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb, b = texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb, c = texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb, d = texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb;
        float wa = 1.0 / (1.0 + hhLuma(a)), wb = 1.0 / (1.0 + hhLuma(b)), wc = 1.0 / (1.0 + hhLuma(c)), wd = 1.0 / (1.0 + hhLuma(d));
        vec3 col = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd) * uExp;
        float br = max(col.r, max(col.g, col.b));
        float rq = clamp(br - uThresh + uKnee, 0.0, 2.0 * uKnee); rq = rq * rq / (4.0 * uKnee + 0.0001);
        float w = max(rq, br - uThresh) / max(br, 0.0001);
        gl_FragColor = vec4(min(col * w, vec3(14.0)), 1.0); }`,
    // plain 4-tap downsample (scene colour for depth of field)
    half: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec2 o = uTexel * 0.5; gl_FragColor = vec4((texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * 0.25, 1.0); }`,
    // dual-filter downsample (Bjorge): centre x4 + 4 diagonals
    down: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec2 o = uTexel; vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
        s += texture2D(tSrc, vUv - o).rgb; s += texture2D(tSrc, vUv + o).rgb; s += texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb; s += texture2D(tSrc, vUv - vec2(o.x, -o.y)).rgb;
        gl_FragColor = vec4(s * 0.125, 1.0); }`,
    // dual-filter upsample (8 taps) + the next level up
    up: `uniform sampler2D tSrc, tAdd; uniform vec2 uTexel; uniform float uSpread; varying vec2 vUv;
      void main(){ vec2 o = uTexel * uSpread; vec3 s = texture2D(tSrc, vUv + vec2(-o.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(o.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, o.y * 2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, -o.y * 2.0)).rgb;
        s += (texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) * 2.0;
        gl_FragColor = vec4(s / 12.0 + texture2D(tAdd, vUv).rgb, 1.0); }`,
    // god-ray source: bright sky near the sun
    shaftMask: LUMA + `uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAspect, uExp, uThresh; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb * uExp; vec2 d = vUv - uSun; d.x *= uAspect;
        float fall = exp(-dot(d, d) * 10.0), m = smoothstep(uThresh, uThresh + 0.8, hhLuma(c));
        gl_FragColor = vec4(min(c, vec3(4.0)) * m * fall, 1.0); }`,
    shaftBlur: `uniform sampler2D tSrc; uniform vec2 uSun; uniform float uStep; varying vec2 vUv;
      void main(){ vec2 d = (uSun - vUv) * uStep, uv = vUv; vec3 s = vec3(0.0); float w = 1.0, wt = 0.0;
        for (int i = 0; i < 20; i++) { s += texture2D(tSrc, uv).rgb * w; wt += w; uv += d; w *= 0.955; }
        gl_FragColor = vec4(s / wt, 1.0); }`,
    // depth of field: half-res colour + signed circle of confusion (alpha), from the packed depth buffer
    coc: `uniform sampler2D tSrc, tDepth, tFocus; uniform vec2 uTexel; uniform float uNear, uFar, uAperture, uMaxR, uFocusFixed; varying vec2 vUv;
      float hhUnpack(vec4 v){ return dot(v, (255.0 / 256.0) / vec4(16777216.0, 65536.0, 256.0, 1.0)); }
      float hhDist(vec2 uv){ float d = hhUnpack(texture2D(tDepth, uv)); return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
      void main(){ vec2 o = uTexel * 0.5;
        vec3 c = (texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * 0.25;
        float z = min(min(hhDist(vUv + vec2(-o.x, -o.y)), hhDist(vUv + vec2(o.x, -o.y))), min(hhDist(vUv + vec2(-o.x, o.y)), hhDist(vUv + vec2(o.x, o.y))));
        float f = uFocusFixed > 0.0 ? uFocusFixed : texture2D(tFocus, vec2(0.5)).r;
        float coc = clamp(uAperture * (z - f) / max(z, 0.1), -1.0, 1.0) * uMaxR;
        gl_FragColor = vec4(c, coc); }`,
    // depth of field: 22-tap disc gather (scatter-as-gather weights, so sharp things don't smear)
    bokeh: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uMaxR; varying vec2 vUv;
      void main(){ vec4 cc = texture2D(tSrc, vUv); vec3 acc = cc.rgb; float wsum = 1.0;
        for (int i = 0; i < 22; i++) { float fi = float(i) + 0.5; float r = sqrt(fi / 22.0) * uMaxR; float a = fi * 2.39996323;
          vec2 off = vec2(cos(a), sin(a)) * r; vec4 s = texture2D(tSrc, vUv + off * uTexel);
          float w = clamp((abs(s.a) - r + 2.0) * 0.5, 0.0, 1.0); if (s.a > cc.a + 1.5 && cc.a < 0.0) w = 0.0;
          acc += s.rgb * w; wsum += w; }
        gl_FragColor = vec4(acc / wsum, cc.a); }`,
    tent: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec2 o = uTexel * 0.5; vec4 c = texture2D(tSrc, vUv);
        vec3 s = texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb;
        gl_FragColor = vec4(s * 0.25, c.a); }`,
    // auto-focus: closest of 5 taps around the screen centre, eased toward over time
    focus: `uniform sampler2D tDepth, tPrev; uniform float uNear, uFar, uAlpha; varying vec2 vUv;
      float hhUnpack(vec4 v){ return dot(v, (255.0 / 256.0) / vec4(16777216.0, 65536.0, 256.0, 1.0)); }
      float hhDist(vec2 uv){ float d = hhUnpack(texture2D(tDepth, uv)); return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
      void main(){ float z = hhDist(vec2(0.5, 0.52)); z = min(z, hhDist(vec2(0.46, 0.55))); z = min(z, hhDist(vec2(0.54, 0.55))); z = min(z, hhDist(vec2(0.5, 0.6))); z = min(z, hhDist(vec2(0.5, 0.45)));
        z = clamp(z, 0.8, 60.0); float p = texture2D(tPrev, vec2(0.5)).r; float f = (p < 0.5) ? z : mix(p, z, uAlpha); gl_FragColor = vec4(f, f, f, 1.0); }`,
    // glare limiter: screen-average bright energy (from the smallest bloom level), eased over time,
    // so a screen full of light (explosions, a lit facade filling the view) can't wash everything white
    adapt: LUMA + `uniform sampler2D tSrc, tPrev; uniform float uAlpha, uInit; varying vec2 vUv;
      void main(){ vec3 s = vec3(0.0);
        for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += texture2D(tSrc, vec2((float(x) + 0.5) * 0.25, (float(y) + 0.5) * 0.25)).rgb;
        float e = hhLuma(s * 0.0625), p = texture2D(tPrev, vec2(0.5)).r; float f = uInit > 0.5 ? e : mix(p, e, uAlpha);
        gl_FragColor = vec4(f, f, f, 1.0); }`,
    // final: everything meets here
    final: LUMA + `uniform sampler2D tScene, tBloom, tShaft, tDof, tLim; uniform vec2 uTexel, uSun; uniform vec3 uShaftCol;
      uniform float uLim, uExp, uBloom, uShaft, uDof, uCA, uSharp, uVig, uGrain, uTime, uNight, uWet, uSpeed, uHdr, uGrade;
      varying vec2 vUv;
      vec3 hhACES(vec3 color){ color *= uExp / 0.6;
        color = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * color;
        vec3 a = color * (color + 0.0245786) - 0.000090537, b = color * (0.983729 * color + 0.4329510) + 0.238081; color = a / b;
        color = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * color;
        return clamp(color, 0.0, 1.0); }
      vec3 hhTone(vec3 c){ return uHdr > 0.5 ? hhACES(c) : c; }
      float hhHash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main(){ vec2 uv = vUv, dc = uv - 0.5; float r2 = dot(dc, dc);
        vec3 c;
        if (uCA > 0.0) { vec2 d = dc * uCA * r2 * 0.012; c = vec3(texture2D(tScene, uv + d).r, texture2D(tScene, uv).g, texture2D(tScene, uv - d).b); } else c = texture2D(tScene, uv).rgb;
        if (uSpeed > 0.001) { vec3 s = c; for (int i = 1; i < 7; i++) s += texture2D(tScene, uv - dc * uSpeed * float(i) * r2).rgb; c = s / 7.0; }
        if (uDof > 0.001) { vec4 db = texture2D(tDof, uv); float k = smoothstep(0.6, 2.0, abs(db.a)) * uDof; c = mix(c, db.rgb, k); }
        c += texture2D(tBloom, uv).rgb * (uBloom * min(1.0, uLim / max(texture2D(tLim, vec2(0.5)).r, 0.0001)));
        if (uShaft > 0.001) c += texture2D(tShaft, uv).rgb * uShaftCol * uShaft;
        vec3 col = hhTone(c);
        if (uSharp > 0.001) { vec3 n = hhTone(texture2D(tScene, uv + vec2(uTexel.x, 0.0)).rgb) + hhTone(texture2D(tScene, uv - vec2(uTexel.x, 0.0)).rgb) + hhTone(texture2D(tScene, uv + vec2(0.0, uTexel.y)).rgb) + hhTone(texture2D(tScene, uv - vec2(0.0, uTexel.y)).rgb);
          col = max(col + (col * 4.0 - n) * uSharp * 0.25, 0.0); }
        if (uGrade > 0.5) {
          float l = hhLuma(col);
          // Los Santos grade: warm sun, cool sky-lit shadows; at night deep blue shadows and sodium-orange highlights
          vec3 lift = mix(vec3(-0.004, 0.006, 0.016), vec3(-0.01, 0.0, 0.03), uNight), gain = mix(vec3(1.035, 1.0, 0.95), vec3(1.05, 0.98, 0.92), uNight);
          col = col * mix(vec3(1.0), gain, smoothstep(0.25, 0.9, l)) + lift * (1.0 - l) * (1.0 - l);
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.18 + uNight * 0.08);           // filmic S-curve
          float sat = mix(1.1, 1.06, uNight) - uWet * 0.12; l = hhLuma(col); col = mix(vec3(l), col, sat);
          col *= 1.0 - uVig * smoothstep(0.08, 0.62, r2 * 1.6); }
        col += (hhHash(gl_FragCoord.xy + fract(uTime) * 61.7) - 0.5) * uGrain;          // film grain + dither
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0); }`,
    // FXAA (compact) for GPUs without multisampled render targets
    fxaa: LUMA + `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec3 rgbNW = texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uTexel).rgb, rgbNE = texture2D(tSrc, vUv + vec2(1.0, -1.0) * uTexel).rgb, rgbSW = texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uTexel).rgb, rgbSE = texture2D(tSrc, vUv + vec2(1.0, 1.0) * uTexel).rgb;
        vec4 tM = texture2D(tSrc, vUv); vec3 rgbM = tM.rgb;
        float lNW = hhLuma(rgbNW), lNE = hhLuma(rgbNE), lSW = hhLuma(rgbSW), lSE = hhLuma(rgbSE), lM = hhLuma(rgbM);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
        float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125), rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
        dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uTexel;
        vec3 rgbA = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
        vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tSrc, vUv + dir * -0.5).rgb + texture2D(tSrc, vUv + dir * 0.5).rgb);
        float lB = hhLuma(rgbB); gl_FragColor = vec4((lB < lMin || lB > lMax) ? rgbA : rgbB, 1.0); }`,
    copy: `uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }`
  };

  function mat(name, uniforms) { const m = new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS[name], depthTest: false, depthWrite: false, toneMapped: false }); m.name = 'hh_' + name; return m; }
  const U = (v) => ({ value: v });
  function makeMats() {
    const V2 = () => new T.Vector2(), V3 = () => new T.Vector3();
    M.pre = mat('pre', { tSrc: U(null), uTexel: U(V2()), uThresh: U(1), uKnee: U(0.5), uExp: U(1) });
    M.half = mat('half', { tSrc: U(null), uTexel: U(V2()) });
    M.down = mat('down', { tSrc: U(null), uTexel: U(V2()) });
    M.up = mat('up', { tSrc: U(null), tAdd: U(null), uTexel: U(V2()), uSpread: U(1) });
    M.shaftMask = mat('shaftMask', { tSrc: U(null), uSun: U(V2()), uAspect: U(1), uExp: U(1), uThresh: U(0.8) });
    M.shaftBlur = mat('shaftBlur', { tSrc: U(null), uSun: U(V2()), uStep: U(0.04) });
    M.coc = mat('coc', { tSrc: U(null), tDepth: U(null), tFocus: U(null), uTexel: U(V2()), uNear: U(0.1), uFar: U(2000), uAperture: U(1), uMaxR: U(6), uFocusFixed: U(0) });
    M.bokeh = mat('bokeh', { tSrc: U(null), uTexel: U(V2()), uMaxR: U(6) });
    M.tent = mat('tent', { tSrc: U(null), uTexel: U(V2()) });
    M.focus = mat('focus', { tDepth: U(null), tPrev: U(null), uNear: U(0.1), uFar: U(2000), uAlpha: U(0.1) });
    M.adapt = mat('adapt', { tSrc: U(null), tPrev: U(null), uAlpha: U(0.06), uInit: U(1) });
    M.final = mat('final', { tScene: U(null), tBloom: U(null), tShaft: U(null), tDof: U(null), tLim: U(null), uLim: U(0.25), uTexel: U(V2()), uSun: U(V2()), uShaftCol: U(V3()),
      uExp: U(1.2), uBloom: U(0.1), uShaft: U(0), uDof: U(0), uCA: U(0.6), uSharp: U(0.2), uVig: U(0.22), uGrain: U(0.018), uTime: U(0), uNight: U(0), uWet: U(0), uSpeed: U(0), uHdr: U(1), uGrade: U(1) });
    M.fxaa = mat('fxaa', { tSrc: U(null), uTexel: U(V2()) });
    M.copy = mat('copy', { tSrc: U(null) });
  }

  // ------------------------------------------------------------------ render targets
  function rt(w, h, type, o) { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: type, depthBuffer: false, stencilBuffer: false }, o || {}));
    t.texture.generateMipmaps = false; return t; }
  function dispose() { for (const k in RT) { const v = RT[k]; if (Array.isArray(v)) v.forEach(x => x && x.dispose()); else if (v && v.dispose) v.dispose(); } RT = {}; }
  function levels() { return (typeof Gfx !== 'undefined' && Gfx.cur === 'ultra') ? 6 : 5; }
  function build(W, H) {
    dispose(); S.W = W; S.H = H; const FT = S.hdr ? T.HalfFloatType : T.UnsignedByteType;
    if (S.msaa > 0 && T.WebGLMultisampleRenderTarget) { RT.scene = new T.WebGLMultisampleRenderTarget(W, H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: FT, depthBuffer: true, stencilBuffer: false }); RT.scene.samples = S.msaa; RT.scene.texture.generateMipmaps = false; }
    else RT.scene = rt(W, H, FT, { depthBuffer: true });
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1);
    RT.down = []; RT.up = []; let w = hw, h = hh; const n = levels();
    for (let i = 0; i < n; i++) { RT.down.push(rt(w, h, FT)); RT.up.push(rt(w, h, FT)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    const qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2); RT.shaftA = rt(qw, qh, FT); RT.shaftB = rt(qw, qh, FT);
    RT.ldr = rt(W, H, T.UnsignedByteType);                       // for FXAA
    RT.dofDepth = rt(hw, hh, T.UnsignedByteType, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    RT.cocA = rt(hw, hh, S.hdr ? T.HalfFloatType : T.UnsignedByteType); RT.cocB = rt(hw, hh, S.hdr ? T.HalfFloatType : T.UnsignedByteType); RT.cocC = rt(hw, hh, S.hdr ? T.HalfFloatType : T.UnsignedByteType);
    if (S.hdr) { const nn = { minFilter: T.NearestFilter, magFilter: T.NearestFilter }; RT.focusA = rt(1, 1, T.HalfFloatType, nn); RT.focusB = rt(1, 1, T.HalfFloatType, nn); RT.limA = rt(1, 1, T.HalfFloatType, nn); RT.limB = rt(1, 1, T.HalfFloatType, nn); }
    RT.black = rt(1, 1, T.UnsignedByteType); S.focusInit = true; S.limInit = true;
  }
  function pass(m, target) { quad.material = m; R.setRenderTarget(target || null); R.render(quadScene, quadCam); }
  const texel = (v, t) => v.set(1 / t.width, 1 / t.height);

  // ------------------------------------------------------------------ per-frame settings
  function preset() {
    const cur = (typeof Gfx !== 'undefined' && Gfx.cur) || 'high', low = cur === 'low';
    return { low, bloom: !low, shafts: cur === 'high' || cur === 'ultra', dof: !low, ca: cur === 'ultra' ? 0.9 : cur === 'high' ? 0.6 : 0, sharp: low ? 0 : cur === 'medium' ? 0.12 : 0.2,
      grain: low ? 0.006 : 0.016, grade: !(typeof Gfx !== 'undefined' && Gfx.gradePass && Gfx.gradePass.enabled === false) };
  }
  function sunScreen(out) {   // returns visibility 0..1 and fills out (uv) with the sun's screen position
    const sky = typeof World !== 'undefined' && World.sky && World.sky.material && World.sky.material.uniforms, sd = sky && sky.sunDir && sky.sunDir.value; if (!sd) return 0;
    const cam = G.camera; tmpV3.set(sd.x, sd.y, sd.z).normalize(); if (tmpV3.y < -0.03) return 0;
    cam.getWorldDirection(tmpV3b); const facing = tmpV3b.dot(tmpV3); if (facing < 0.1) return 0;
    tmpV3b.copy(cam.position).addScaledVector(tmpV3, 1000).project(cam); out.set(tmpV3b.x * 0.5 + 0.5, tmpV3b.y * 0.5 + 0.5);
    const edge = Math.max(Math.abs(tmpV3b.x), Math.abs(tmpV3b.y)); return clamp(1.6 - edge, 0, 1) * clamp((facing - 0.1) * 3, 0, 1) * clamp((tmpV3.y + 0.03) * 12, 0, 1);
  }

  // ------------------------------------------------------------------ the frame
  function render() {
    if (!S.on) { if (orig) return orig.render(); return R.render(G.scene, G.camera); }
    try { frame(); } catch (e) { fail(e); try { R.setRenderTarget(null); R.render(G.scene, G.camera); } catch (e2) { } }
  }
  function frame() {
    const P = preset(); S.frame++;
    const want = (P.low || !S.canMsaa || (typeof Gfx !== 'undefined' && Gfx.cur === 'medium')) ? 0 : 4; if (want !== S.msaa) { S.msaa = want; S.W = 0; } S.fxaa = !S.msaa && !P.low;
    R.getDrawingBufferSize(tmpV2); const W = tmpV2.x | 0, H = tmpV2.y | 0; if (W !== S.W || H !== S.H || !RT.scene || RT._lv !== levels()) { build(W, H); RT._lv = levels(); }
    const exp = R.toneMappingExposure || 1.2, night = G.nightAmt || 0, cut = !!((typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active));
    // 1) the scene, in HDR
    R.setRenderTarget(RT.scene); R.render(G.scene, G.camera);
    const sceneTex = RT.scene.texture, F = M.final.uniforms;
    // 2) bloom
    let bloomTex = RT.black.texture;
    if (P.bloom) { const n = RT.down.length;
      M.pre.uniforms.tSrc.value = sceneTex; texel(M.pre.uniforms.uTexel.value, RT.scene); M.pre.uniforms.uExp.value = S.hdr ? exp : 1; M.pre.uniforms.uThresh.value = S.hdr ? 1.7 - night * 0.7 : 0.8; M.pre.uniforms.uKnee.value = S.hdr ? 0.6 : 0.2;
      pass(M.pre, RT.down[0]);
      for (let i = 1; i < n; i++) { M.down.uniforms.tSrc.value = RT.down[i - 1].texture; texel(M.down.uniforms.uTexel.value, RT.down[i - 1]); pass(M.down, RT.down[i]); }
      let src = RT.down[n - 1]; for (let i = n - 2; i >= 0; i--) { M.up.uniforms.tSrc.value = src.texture; M.up.uniforms.tAdd.value = RT.down[i].texture; texel(M.up.uniforms.uTexel.value, src); M.up.uniforms.uSpread.value = 1.0; pass(M.up, RT.up[i]); src = RT.up[i]; }
      bloomTex = RT.up[0].texture; S.bloomNorm = 1 / n;
      if (S.hdr && RT.limA) { const now = performance.now(), dt = Math.min(0.25, Math.max(0.001, (now - (S.limT || now)) / 1000)); S.limT = now; const A = M.adapt.uniforms;
        A.tSrc.value = RT.down[n - 1].texture; A.tPrev.value = RT.limA.texture; A.uInit.value = S.limInit ? 1 : 0; A.uAlpha.value = 1 - Math.exp(-dt / 0.35);
        pass(M.adapt, RT.limB); const t = RT.limA; RT.limA = RT.limB; RT.limB = t; S.limInit = false; } }
    F.tLim.value = (P.bloom && S.hdr && RT.limA) ? RT.limA.texture : RT.black.texture;
    // requested bloom: World/cutscenes/lightpack still drive G.bloom.strength (day ~0.16, night ~0.85, flashes higher)
    const req = S.req; F.uBloom.value = P.bloom ? (S.hdr ? 0.09 + req * 0.16 + night * 0.04 : 0.12 + req * 0.3) * (S.bloomNorm || 0.2) * 2.2 : 0;
    // 3) sun shafts
    let sv = 0; F.uShaft.value = 0;
    if (P.shafts && !cut) { sv = sunScreen(F.uSun.value) * (1 - (G.overcast || 0) * 0.85) * (1 - (G.rainAmt || 0));
      if (sv > 0.01) { const sky = World.sky.material.uniforms, sd = sky.sunDir.value, elev = sd.y / (Math.hypot(sd.x, sd.y, sd.z) || 1);
        M.shaftMask.uniforms.tSrc.value = sceneTex; M.shaftMask.uniforms.uSun.value.copy(F.uSun.value); M.shaftMask.uniforms.uAspect.value = W / H; M.shaftMask.uniforms.uExp.value = S.hdr ? exp : 1; M.shaftMask.uniforms.uThresh.value = S.hdr ? 1.15 : 0.8;
        pass(M.shaftMask, RT.shaftA);
        M.shaftBlur.uniforms.tSrc.value = RT.shaftA.texture; M.shaftBlur.uniforms.uSun.value.copy(F.uSun.value); M.shaftBlur.uniforms.uStep.value = 0.042; pass(M.shaftBlur, RT.shaftB);
        M.shaftBlur.uniforms.tSrc.value = RT.shaftB.texture; M.shaftBlur.uniforms.uStep.value = 0.012; pass(M.shaftBlur, RT.shaftA);
        const sc = sky.sunCol.value; F.uShaftCol.value.set(sc.r, sc.g * 0.92, sc.b * 0.8); F.uShaft.value = sv * (0.12 + 0.3 * clamp(1 - elev * 2.2, 0, 1)) * (S.hdr ? 1 : 0.6); } }
    F.tShaft.value = F.uShaft.value > 0 ? RT.shaftA.texture : RT.black.texture;
    // 4) depth of field in cutscenes
    S.dofAmt += ((cut && P.dof ? 1 : 0) - S.dofAmt) * 0.08; F.uDof.value = 0; F.tDof.value = RT.black.texture;
    if (S.dofAmt > 0.02) dof(sceneTex, cut);
    // 5) final
    F.tScene.value = sceneTex; F.tBloom.value = bloomTex; texel(F.uTexel.value, RT.scene);
    F.uExp.value = exp * 1.05; F.uHdr.value = S.hdr ? 1 : 0; F.uNight.value = night; F.uWet.value = Math.max(G.rainAmt || 0, (G.overcast || 0) * 0.6); F.uTime.value = (performance.now() / 1000) % 1000;
    F.uCA.value = P.ca * (cut ? 0.6 : 1); F.uSharp.value = P.sharp; F.uVig.value = cut ? 0.32 : 0.2 + night * 0.06; F.uGrain.value = P.grain + night * 0.008; F.uGrade.value = P.grade ? 1 : 0;
    F.uSpeed.value = speedBlur();
    if (S.fxaa) { pass(M.final, RT.ldr); M.fxaa.uniforms.tSrc.value = RT.ldr.texture; texel(M.fxaa.uniforms.uTexel.value, RT.ldr); pass(M.fxaa, null); }
    else pass(M.final, null);
  }
  function speedBlur() {   // a touch of radial blur at real speed (and in jet flight)
    const P = G.player, c = P && P.inCar; if (!c || (typeof Cutscene !== 'undefined' && Cutscene.active)) return 0;
    const v = Math.hypot(c.vx || 0, c.vz || 0, c.vy || 0); return clamp((v - 38) / 160, 0, 1) * 0.022;
  }
  function dof(sceneTex, cut) {
    const cam = G.camera, F = M.final.uniforms;
    // packed depth at half resolution (shadows are not re-rendered for this pass)
    const sm = R.shadowMap, au = sm.autoUpdate, nu = sm.needsUpdate; sm.autoUpdate = false; sm.needsUpdate = false;
    const bg = G.scene.background, ov = G.scene.overrideMaterial; G.scene.overrideMaterial = depthMat; G.scene.background = null;
    const cc = R.getClearColor(tmpV3b._c || (tmpV3b._c = new T.Color())), ca = R.getClearAlpha(); R.setClearColor(0xffffff, 1);
    R.setRenderTarget(RT.dofDepth); R.clear(); R.render(G.scene, cam);
    R.setClearColor(cc, ca); G.scene.overrideMaterial = ov; G.scene.background = bg; sm.autoUpdate = au; sm.needsUpdate = nu;
    // focus
    let fixedF = 0;
    if (S.hdr) { const prev = S.focusInit ? RT.black : RT.focusA; M.focus.uniforms.tDepth.value = RT.dofDepth.texture; M.focus.uniforms.tPrev.value = prev.texture; M.focus.uniforms.uNear.value = cam.near; M.focus.uniforms.uFar.value = cam.far; M.focus.uniforms.uAlpha.value = 0.09;
      pass(M.focus, RT.focusB); const t = RT.focusA; RT.focusA = RT.focusB; RT.focusB = t; S.focusInit = false; }
    else fixedF = 6;
    const k = S.dofAmt, cU = M.coc.uniforms; cU.tSrc.value = sceneTex; cU.tDepth.value = RT.dofDepth.texture; cU.tFocus.value = S.hdr ? RT.focusA.texture : RT.black.texture; cU.uFocusFixed.value = fixedF;
    texel(cU.uTexel.value, RT.scene); cU.uNear.value = cam.near; cU.uFar.value = cam.far; cU.uAperture.value = 0.9 * k; cU.uMaxR.value = 6;
    pass(M.coc, RT.cocA);
    M.bokeh.uniforms.tSrc.value = RT.cocA.texture; texel(M.bokeh.uniforms.uTexel.value, RT.cocA); M.bokeh.uniforms.uMaxR.value = 6; pass(M.bokeh, RT.cocB);
    M.tent.uniforms.tSrc.value = RT.cocB.texture; texel(M.tent.uniforms.uTexel.value, RT.cocB); pass(M.tent, RT.cocC);
    F.tDof.value = RT.cocC.texture; F.uDof.value = k;
  }

  // ------------------------------------------------------------------ start / stop
  function fail(e) { S.err = e; S.failed = true; try { console.warn('[HHPost] off:', e); } catch (x) { } disable(); }
  function disable() {
    if (!S.on) return; S.on = false;
    try { R.toneMapping = T.ACESFilmicToneMapping; G.scene.traverse(o => { const m = o.material; if (!m) return; (Array.isArray(m) ? m : [m]).forEach(x => { if (x) x.needsUpdate = true; }); }); } catch (e) { }
    try { if (orig) G.composer = orig; if (origBloom) { origBloom.strength = S.req; G.bloom = origBloom; } } catch (e) { }
    try { delete G.lowQ; G.lowQ = S.lowWanted; } catch (e) { }
  }
  function selfTest() {   // a tiny test frame through every pass; any shader that fails to compile leaves the magenta marker
    const ts = new T.Scene(); ts.background = new T.Color(0.45, 0.32, 0.2); const cam = new T.PerspectiveCamera(50, 1, 0.1, 10);
    const keepW = S.W, keepH = S.H; build(64, 36); RT._lv = levels();
    R.setRenderTarget(RT.scene); R.render(ts, cam);
    const F = M.final.uniforms; M.pre.uniforms.tSrc.value = RT.scene.texture; texel(M.pre.uniforms.uTexel.value, RT.scene); pass(M.pre, RT.down[0]);
    M.down.uniforms.tSrc.value = RT.down[0].texture; texel(M.down.uniforms.uTexel.value, RT.down[0]); pass(M.down, RT.down[1]);
    M.up.uniforms.tSrc.value = RT.down[1].texture; M.up.uniforms.tAdd.value = RT.down[0].texture; texel(M.up.uniforms.uTexel.value, RT.down[1]); pass(M.up, RT.up[0]);
    M.shaftMask.uniforms.tSrc.value = RT.scene.texture; pass(M.shaftMask, RT.shaftA); M.shaftBlur.uniforms.tSrc.value = RT.shaftA.texture; pass(M.shaftBlur, RT.shaftB);
    M.coc.uniforms.tSrc.value = RT.scene.texture; M.coc.uniforms.tDepth.value = RT.black.texture; M.coc.uniforms.tFocus.value = RT.black.texture; M.coc.uniforms.uFocusFixed.value = 5; pass(M.coc, RT.cocA);
    M.bokeh.uniforms.tSrc.value = RT.cocA.texture; pass(M.bokeh, RT.cocB); M.tent.uniforms.tSrc.value = RT.cocB.texture; pass(M.tent, RT.cocC);
    if (S.hdr) { M.focus.uniforms.tDepth.value = RT.black.texture; M.focus.uniforms.tPrev.value = RT.black.texture; pass(M.focus, RT.focusB);
      M.adapt.uniforms.tSrc.value = RT.down[1].texture; M.adapt.uniforms.tPrev.value = RT.black.texture; M.adapt.uniforms.uInit.value = 1; pass(M.adapt, RT.limA); }
    F.tScene.value = RT.scene.texture; F.tBloom.value = RT.up[0].texture; F.tShaft.value = RT.shaftB.texture; F.tDof.value = RT.cocC.texture; F.tLim.value = S.hdr ? RT.limA.texture : RT.black.texture; F.uDof.value = 0.5; F.uShaft.value = 0.1; F.uSpeed.value = 0.01; F.uHdr.value = S.hdr ? 1 : 0; F.uExp.value = 1.2;
    const out = rt(4, 4, T.UnsignedByteType), cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha();
    R.setClearColor(0xff00ff, 1); R.setRenderTarget(out); R.clear(); pass(M.final, out);
    const px = new Uint8Array(4); R.readRenderTargetPixels(out, 1, 1, 1, 1, px);
    let ok = !(px[0] > 240 && px[1] < 15 && px[2] > 240) && (px[0] + px[1] + px[2]) > 30;
    if (ok) { R.setRenderTarget(out); R.clear(); M.fxaa.uniforms.tSrc.value = RT.scene.texture; pass(M.fxaa, out); R.readRenderTargetPixels(out, 1, 1, 1, 1, px); if (px[0] > 240 && px[1] < 15 && px[2] > 240) ok = false; }
    R.setClearColor(cc, ca); R.setRenderTarget(null); out.dispose(); dispose(); S.W = keepW; S.H = 0;
    F.uDof.value = 0; F.uShaft.value = 0; F.uSpeed.value = 0; S.test = Array.from(px); return ok;
  }
  function init() {
    if (S.on || S.failed || typeof G === 'undefined' || !G.renderer || !G.scene || !G.camera) return false;
    try {
      R = G.renderer; T = THREE; tmpV2 = new T.Vector2(); tmpV3 = new T.Vector3(); tmpV3b = new T.Vector3();
      if (!T.ShaderMaterial || !T.WebGLRenderTarget) throw new Error('no render targets');
      const caps = R.capabilities || {}, ext = R.extensions, has = (n) => { try { return ext && (ext.has ? ext.has(n) : !!ext.get(n)); } catch (e) { return false; } };
      const hdrCap = !!(T.HalfFloatType && caps.isWebGL2 && has('EXT_color_buffer_float')), msCap = !!(caps.isWebGL2 && T.WebGLMultisampleRenderTarget);
      quadScene = new T.Scene(); quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new T.Mesh(new T.PlaneGeometry(2, 2), null); quad.frustumCulled = false; quadScene.add(quad);
      makeMats(); depthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
      // try the best set-up first and fall back step by step (HDR+MSAA, HDR, MSAA, plain)
      let ok = false; for (const [h, m] of [[hdrCap, msCap], [hdrCap, false], [false, msCap], [false, false]]) { if ((h && !hdrCap) || (m && !msCap)) continue;
        S.hdr = h; S.canMsaa = m; S.msaa = m ? 4 : 0; S.fxaa = !S.msaa; try { ok = selfTest(); } catch (e) { ok = false; S.err = e; } if (ok) break; }
      if (!ok) { S.failed = true; S.err = 'self-test ' + S.test; return false; }
      // take over from the old composer
      orig = G.composer; origBloom = G.bloom; S.req = (G.bloom && G.bloom.strength) || 0.16;
      const bloomShim = { enabled: true, threshold: 0.9, radius: 0.55, get strength() { return Math.max(0.05, S.req); }, set strength(v) { S.req = +v || 0; } };
      G.bloom = bloomShim;
      S.lowWanted = !!G.lowQ; try { Object.defineProperty(G, 'lowQ', { configurable: true, get() { return S.on ? false : S.lowWanted; }, set(v) { S.lowWanted = !!v; } }); } catch (e) { }
      if (S.hdr) { R.toneMapping = T.NoToneMapping;   // tone mapping happens in the final pass now
        try { G.scene.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x) x.needsUpdate = true; }); }); } catch (e) { } }   // anything already compiled recompiles without it
      S.on = true; G.composer = api; return true;
    } catch (e) { S.failed = true; S.err = e; try { console.warn('[HHPost] not started:', e); } catch (x) { } return false; }
  }
  const api = { render, setSize() { }, setPixelRatio() { }, addPass() { }, passes: [], get on() { return S.on; }, S, init, disable, FS, VS, M, RT: () => RT, preset };
  return api;
})();
(function () {
  // start right after boot(), before the first frame is drawn (so every material compiles for the HDR pipeline)
  try { if (typeof boot === 'function' && !boot._hhpost) { const b0 = boot; window.boot = function () { const r = b0.apply(this, arguments); try { HHPost.init(); } catch (e) { } return r; }; window.boot._hhpost = true; } } catch (e) { }
  // the bloom "strength" that the rest of the game sets is read every frame; also keep the old grade pass object happy
  const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { if (!HHPost.on && !HHPost.S.failed && G.renderer && G.mode) HHPost.init(); } catch (e) { } return r; }; };
  hook();
})();

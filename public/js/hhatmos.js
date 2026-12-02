'use strict';
/* ================= HH Atmosphere (add-on): sky, clouds, haze and the sea =================
   - Sky: a new dome shader on the game's own sky mesh, driven by the same colours and sun the world already
     computes: a crisp HDR sun disc with a soft halo, warm sunset bands toward the sun, a drifting layer of real
     clouds with depth (they shrink toward the horizon, thin out around the sun, glow orange at dusk, go dark at
     night, and thicken with the weather), stars that twinkle and a moon at night, a warm city glow on the horizon.
   - Haze: every material's fog now thins out with height (rooftops and the view from the air stay clear, the
     streets get that hazy depth) and warms up toward the sun, like Los Santos.
   - Sea: the flat textured ocean becomes a shaded sea: rolling wave normals, sky reflections with Fresnel, a sun
     glint, turquoise shallows along the beaches that deepen to navy offshore, and foam that laps at the shore.
   Same seed and the same clock for everyone (clouds move with wall-clock time), so all players see one sky. */
const HHAtmos = (() => {
  const T = THREE;
  // ---------------------------------------------------------------- shared GLSL
  const NOISE = `
    float hhH21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float hhN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hhH21(i), hhH21(i + vec2(1.0, 0.0)), u.x), mix(hhH21(i + vec2(0.0, 1.0)), hhH21(i + vec2(1.0, 1.0)), u.x), u.y); }
    float hhFbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < HH_OCT; i++) { s += a * hhN(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.13; a *= 0.5; } return s; }`;
  // the sky colour for any direction (used by the dome, and by the sea for reflections)
  const SKYFN = `
    uniform vec3 top, bot, sunDir, sunCol; uniform float uTime, uCover, uNight, uDay, uCloudH; uniform vec2 uWind; uniform vec3 uMoonDir;
    vec3 hhSkyBase(vec3 dir, vec3 sd, float mu){
      float h = dir.y, sunE = sd.y;
      vec3 zen = top * vec3(0.78, 0.9, 1.06);
      vec3 col = mix(bot, zen, pow(clamp(h, 0.0, 1.0), 0.5));
      col = mix(col, bot * 0.9, smoothstep(0.0, -0.3, h));
      float dusk = clamp(1.0 - abs(sunE) * 3.5, 0.0, 1.0) * step(-0.3, sunE);
      vec2 az = normalize(dir.xz + vec2(1e-5)), saz = normalize(sd.xz + vec2(1e-5)); float azm = max(dot(az, saz), 0.0);
      float band = exp(-max(h, 0.0) * 6.0);
      col += vec3(1.0, 0.40, 0.14) * band * dusk * (0.18 + 0.62 * azm * azm * azm);       // sunset glow toward the sun
      col += vec3(0.55, 0.32, 0.5) * exp(-max(h, 0.0) * 3.0) * dusk * 0.10 * (1.0 - azm);   // dusky pink opposite
      col += vec3(0.32, 0.16, 0.07) * exp(-max(h, 0.0) * 14.0) * uNight * 0.55;            // city glow at night
      float vis = smoothstep(-0.06, 0.02, sunE);
      col += sunCol * (pow(max(mu, 0.0), 8.0) * 0.22 + pow(max(mu, 0.0), 90.0) * 0.5) * vis; // halo
      return col; }`;
  const SKY_V = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const SKY_F = NOISE + SKYFN + `
    varying vec3 vP;
    void main(){
      vec3 dir = normalize(vP);
      vec3 sd = normalize(sunDir); float mu = dot(dir, sd), vis = smoothstep(-0.06, 0.02, sd.y);
      vec3 col = hhSkyBase(dir, sd, mu);
      // clouds: a layer at uCloudH metres, seen in perspective
      float cloud = 0.0;
      if (dir.y > 0.005) { float tt = (uCloudH - cameraPosition.y) / dir.y;
        if (tt > 0.0) { vec2 p = (cameraPosition.xz + dir.xz * tt) * 0.00085 + uWind * uTime;
          float big = hhN(p * 0.23 + 3.1); float n = hhFbm(p) * (0.75 + 0.5 * big), cov = uCover; float d = smoothstep(1.0 - cov - 0.02, 1.0 - cov + 0.2, n);
          vec2 saz = normalize(sd.xz + vec2(1e-5)); float n2 = hhFbm(p + saz * 0.06);
          float shade = clamp(1.05 - (n2 - n) * 4.0 - d * 0.18, 0.5, 1.25);
          float dusk = clamp(1.0 - abs(sd.y) * 3.5, 0.0, 1.0) * step(-0.3, sd.y);
          vec3 lit = mix(vec3(0.55, 0.6, 0.7), vec3(1.0, 0.99, 0.97), uDay);
          lit = mix(lit, vec3(1.0, 0.58, 0.36), dusk * 0.75);
          vec3 cc = mix(bot * 0.92, lit * shade, 0.82 - cov * 0.25);
          cc = mix(cc, cc * vec3(0.72, 0.74, 0.8), smoothstep(0.55, 1.0, cov));                // storm clouds go grey
          cc += sunCol * pow(max(mu, 0.0), 5.0) * (1.0 - d) * 0.9 * vis;                         // silver lining near the sun
          cc = mix(cc, vec3(0.06, 0.065, 0.085) + vec3(0.16, 0.09, 0.04) * smoothstep(0.35, 0.0, dir.y), uNight * 0.92);
          cloud = d * exp(-tt * 0.000095) * smoothstep(0.005, 0.09, dir.y);
          col = mix(col, cc, cloud); } }
      // sun disc (HDR, so the bloom picks it up) behind the clouds
      col += sunCol * smoothstep(0.99952, 0.99972, mu) * 16.0 * vis * (1.0 - cloud);
      // night: stars and the moon
      if (uNight > 0.01) {
        if (dir.y > 0.0) { vec3 qq = dir * 230.0; vec3 cell = floor(qq), f = fract(qq) - 0.5;
          float hs = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float star = step(0.986, hs) * smoothstep(0.3, 0.0, length(f)) * (0.55 + 0.45 * sin(uTime * (1.5 + hs * 5.0) + hs * 40.0));
          col += vec3(0.85, 0.9, 1.0) * star * uNight * (1.0 - cloud) * smoothstep(0.0, 0.2, dir.y) * 1.6; }
        float mm = dot(dir, uMoonDir), moon = smoothstep(0.99935, 0.9996, mm);
        col += vec3(0.88, 0.9, 0.96) * moon * (0.7 + 0.3 * hhN(dir.xz * 2600.0)) * 2.4 * uNight * (1.0 - cloud * 0.85);
        col += vec3(0.4, 0.5, 0.75) * pow(max(mm, 0.0), 260.0) * 0.3 * uNight; }
      gl_FragColor = vec4(col, 1.0); }`;

  // ---------------------------------------------------------------- the sea
  const SEA_V = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SEA_F = NOISE + SKYFN + `
    uniform sampler2D tShore; uniform vec4 uShoreBox; uniform vec3 fogColor; uniform float fogNear, fogFar, uRain;
    uniform vec4 hhFogA; uniform vec4 hhFogB; uniform vec3 hhFogSun;
    varying vec3 vW;
    #ifdef HH_LAB
    varying vec3 vP;
    #endif
    vec2 hhWave(vec2 p, vec2 d, float L, float A, float sp){ float k = 6.2831853 / L; float ph = dot(p, d) * k + uTime * sp * k; return d * (A * k * cos(ph)); }
    void main(){
      #ifdef HH_LAB
      vec3 rd = normalize(vP); if (rd.y > -0.0001) { gl_FragColor = vec4(0.0); return; }
      float tw = (-0.6 - cameraPosition.y) / rd.y; vec3 W = cameraPosition + rd * tw; if (tw > 2600.0) { gl_FragColor = vec4(0.0); return; }
      #else
      vec3 W = vW;
      #endif
      vec3 toC = cameraPosition - W; float dist = length(toC); vec3 V = toC / max(dist, 0.001);
      vec2 p = W.xz;
      // wave normal: four swells + chop
      vec2 g = hhWave(p, vec2(0.96, 0.28), 31.0, 0.32, 1.6) + hhWave(p, vec2(-0.55, 0.83), 17.0, 0.16, 1.2) + hhWave(p, vec2(0.2, -0.98), 9.0, 0.07, 0.9) + hhWave(p, vec2(-0.86, -0.5), 5.3, 0.035, 0.7);
      float fadeN = clamp(1.0 - dist / 900.0, 0.12, 1.0);
      vec2 np = p * 0.18 + vec2(uTime * 0.05, uTime * 0.035); float e = 0.35;
      float c0 = hhN(np), cx = hhN(np + vec2(e, 0.0)), cz = hhN(np + vec2(0.0, e));
      g += vec2(cx - c0, cz - c0) * (0.55 + uRain * 0.6) * clamp(1.0 - dist / 220.0, 0.0, 1.0);
      vec3 N = normalize(vec3(-g.x * fadeN, 1.0, -g.y * fadeN));
      float ndv = max(dot(N, V), 0.0), F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y) + 0.02; Rr = normalize(Rr);
      vec3 sd = normalize(sunDir); vec3 refl = hhSkyBase(Rr, sd, dot(Rr, sd));
      // shallow turquoise near land, deep navy offshore
      vec2 su = (W.xz - uShoreBox.xy) * uShoreBox.zw; float sh = (su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0) ? texture2D(tShore, su).r * 255.0 : 255.0;
      float shallow = 1.0 - smoothstep(3.0, 70.0, sh);
      vec3 deep = vec3(0.012, 0.075, 0.13), shal = vec3(0.05, 0.36, 0.38);
      vec3 body = mix(deep, shal, shallow) * (0.25 + 0.75 * uDay) * (0.6 + 0.4 * max(sd.y, 0.0) * 2.0);
      vec3 col = mix(body, refl, F * (0.85 - shallow * 0.25));
      // sun glint (HDR) and the moon's path at night
      float vis = smoothstep(-0.05, 0.03, sd.y), rs = max(dot(Rr, sd), 0.0);
      col += sunCol * (pow(rs, 900.0) * 9.0 + pow(rs, 80.0) * 0.35) * vis;
      col += vec3(0.6, 0.68, 0.85) * pow(max(dot(Rr, uMoonDir), 0.0), 400.0) * 1.6 * uNight;
      // foam: a wash line on the sand and bands rolling in
      float lap = sin(sh * 0.55 - uTime * 1.25 + hhN(p * 0.045) * 5.0) * 0.5 + 0.5;
      float foam = smoothstep(12.0, 0.0, sh) * smoothstep(0.6, 0.95, lap + (hhN(p * 0.4 + uTime * 0.12) - 0.5) * 0.7);
      foam = max(foam, smoothstep(2.2, 0.2, sh) * (0.65 + 0.35 * hhN(p * 0.9 + uTime * 0.3)));
      foam += smoothstep(0.78, 0.95, hhN(p * 0.08 + uTime * 0.02)) * (0.08 + uRain * 0.3) * (1.0 - shallow);   // whitecaps offshore
      col = mix(col, vec3(0.9, 0.93, 0.95) * (0.3 + 0.7 * uDay), clamp(foam, 0.0, 1.0) * 0.8);
      // haze, same model as the rest of the world
      float ff = smoothstep(fogNear, fogFar, dist);
      if (hhFogA.x > 0.5) { float hAvg = max(0.5 * (cameraPosition.y + W.y) - hhFogA.z, 0.0); ff *= mix(1.0, exp(-hAvg * hhFogA.y), 0.8); }
      vec3 fc = fogColor; if (hhFogA.x > 0.5) fc = mix(fogColor, hhFogSun, pow(max(dot(-V, hhFogB.xyz), 0.0), 6.0) * hhFogA.w);
      col = mix(col, fc, ff);
      gl_FragColor = vec4(col, 1.0); }`;

  // ---------------------------------------------------------------- global haze: patch the fog chunks of every material
  const FOG = { A: { x: 1, y: 0.0045, z: 2, w: 0.55 }, B: { x: 0, y: 1, z: 0, w: 0 }, S: { x: 1, y: 0.85, z: 0.65 } };
  function patchFog() {
    const C = T.ShaderChunk; if (!C || !C.fog_fragment || C._hhFog) return; C._hhFog = true;
    C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float fogDepth;\n\tvarying vec3 vHHFogW;\n#endif\n';
    C.fog_vertex = '#ifdef USE_FOG\n\tfogDepth = - mvPosition.z;\n\tvHHFogW = cameraPosition + ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif\n';
    C.fog_pars_fragment = '#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\tvarying float fogDepth;\n\tvarying vec3 vHHFogW;\n\tuniform vec4 hhFogA;\n\tuniform vec4 hhFogB;\n\tuniform vec3 hhFogSun;\n\t#ifdef FOG_EXP2\n\t\tuniform float fogDensity;\n\t#else\n\t\tuniform float fogNear;\n\t\tuniform float fogFar;\n\t#endif\n#endif\n';
    C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, fogDepth );
	#endif
	vec3 hhFC = fogColor;
	if ( hhFogA.x > 0.5 ) {
		float hhAvgH = max( 0.5 * ( cameraPosition.y + vHHFogW.y ) - hhFogA.z, 0.0 );
		fogFactor *= mix( 1.0, exp( - hhAvgH * hhFogA.y ), 0.8 );
		float hhS = max( dot( normalize( vHHFogW - cameraPosition ), hhFogB.xyz ), 0.0 );
		hhFC = mix( fogColor, hhFogSun, pow( hhS, 6.0 ) * hhFogA.w );
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, hhFC, fogFactor );
#endif
`;
    const add = (u) => { if (u && u.fogColor && !u.hhFogA) { u.hhFogA = { value: FOG.A }; u.hhFogB = { value: FOG.B }; u.hhFogSun = { value: FOG.S }; } };
    for (const k in T.ShaderLib) add(T.ShaderLib[k] && T.ShaderLib[k].uniforms); if (T.UniformsLib) add(T.UniformsLib.fog);
  }

  // ---------------------------------------------------------------- shore distance (metres from water to the nearest land), for shallows and foam
  function shoreTexture() {
    const X0 = -1900, X1 = 2200, Z0 = -2300, Z1 = 1900, S = 6, w = Math.ceil((X1 - X0) / S), h = Math.ceil((Z1 - Z0) / S), N = w * h;
    const d = new Float32Array(N); const INF = 1e9;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = X0 + (i + 0.5) * S, z = Z0 + (j + 0.5) * S; let wet = true; try { wet = World.inWater(x, z); } catch (e) { } d[j * w + i] = wet ? INF : 0; }
    // two-pass chamfer distance (3-4 metric), in cells
    const a = 1, b = 1.4142;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; let v = d[k]; if (v === 0) continue;
      if (i > 0) v = Math.min(v, d[k - 1] + a); if (j > 0) { v = Math.min(v, d[k - w] + a); if (i > 0) v = Math.min(v, d[k - w - 1] + b); if (i < w - 1) v = Math.min(v, d[k - w + 1] + b); } d[k] = v; }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; let v = d[k]; if (v === 0) continue;
      if (i < w - 1) v = Math.min(v, d[k + 1] + a); if (j < h - 1) { v = Math.min(v, d[k + w] + a); if (i < w - 1) v = Math.min(v, d[k + w + 1] + b); if (i > 0) v = Math.min(v, d[k + w - 1] + b); } d[k] = v; }
    const px = new Uint8Array(N * 4); for (let k = 0; k < N; k++) { const m = Math.min(255, d[k] * S); px[k * 4] = m; px[k * 4 + 1] = m; px[k * 4 + 2] = m; px[k * 4 + 3] = 255; }
    const t = new T.DataTexture(px, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return { tex: t, box: new T.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) };
  }

  // ---------------------------------------------------------------- install
  const A = { sky: null, sea: null, ok: false, err: null, oct: 5 };
  function skyUniforms(old) {
    const o = old || {}; const V3 = (v) => v || new T.Vector3(); return {
      top: o.top || { value: new T.Color(0x3a7bd5) }, bot: o.bot || { value: new T.Color(0xcfe3ff) }, sunDir: o.sunDir || { value: new T.Vector3(0, 1, 0) }, sunCol: o.sunCol || { value: new T.Color(0xffffff) },
      uTime: { value: 0 }, uCover: { value: 0.35 }, uNight: { value: 0 }, uDay: { value: 1 }, uCloudH: { value: 1100 }, uWind: { value: new T.Vector2(0.0035, 0.0012) }, uMoonDir: { value: new T.Vector3(0.3, 0.6, -0.7).normalize() } }; }
  function installSky() {
    const W = World; if (!W.sky || W.sky._hh) return; const oldU = W.sky.material.uniforms;
    const u = skyUniforms(oldU); const m = new T.ShaderMaterial({ uniforms: u, vertexShader: SKY_V, fragmentShader: SKY_F, side: T.BackSide, depthWrite: false, fog: false, defines: { HH_OCT: A.oct } });
    W.sky.material = m; W.sky._hh = true; W.sky.renderOrder = -10; A.sky = m;
    if (W.clouds) W.clouds.visible = false;   // the flat cloud sheet is replaced by the cloud layer in the sky
  }
  function installSea() {
    const W = World; if (!W.ocean || W.ocean._hh) return; const s = shoreTexture(), sky = A.sky ? A.sky.uniforms : skyUniforms();
    const u = { top: sky.top, bot: sky.bot, sunDir: sky.sunDir, sunCol: sky.sunCol, uTime: sky.uTime, uCover: sky.uCover, uNight: sky.uNight, uDay: sky.uDay, uCloudH: sky.uCloudH, uWind: sky.uWind, uMoonDir: sky.uMoonDir,
      tShore: { value: s.tex }, uShoreBox: { value: s.box }, fogColor: { value: new T.Color() }, fogNear: { value: 150 }, fogFar: { value: 900 }, uRain: { value: 0 }, hhFogA: { value: FOG.A }, hhFogB: { value: FOG.B }, hhFogSun: { value: FOG.S } };
    const m = new T.ShaderMaterial({ uniforms: u, vertexShader: SEA_V, fragmentShader: SEA_F, fog: false, defines: { HH_OCT: 3 } });
    W.ocean.material = m; W.ocean._hh = true; A.sea = m;
  }
  function frame() {
    if (!A.sky || typeof G === 'undefined' || !G.camera) return;
    const u = A.sky.uniforms, cam = G.camera, night = G.nightAmt || 0, day = (World.dayAmt !== undefined ? World.dayAmt : 1 - night);
    u.uTime.value = (Date.now() / 1000) % 100000;                 // wall clock: the same clouds for every player
    u.uNight.value = night; u.uDay.value = day; u.uCover.value = clamp(0.32 + (G.overcast || 0) * 0.62 + (G.rainAmt || 0) * 0.1, 0, 0.97);
    const sd = u.sunDir.value; const l = Math.hypot(sd.x, sd.y, sd.z) || 1; u.uMoonDir.value.set(-sd.x / l, Math.abs(sd.y / l) * 0.7 + 0.3, -sd.z / l - 0.35).normalize();
    World.sky.position.copy(cam.position);                         // the dome always surrounds the camera, even high in the air
    // haze parameters for every material
    FOG.B.x = sd.x / l; FOG.B.y = sd.y / l; FOG.B.z = sd.z / l;
    const sc = u.sunCol.value, dusk = clamp(1 - Math.abs(sd.y / l) * 3.5, 0, 1);
    FOG.S.x = Math.min(1.2, sc.r * 1.05); FOG.S.y = Math.min(1.1, sc.g * 0.9); FOG.S.z = Math.min(1.0, sc.b * 0.72);
    FOG.A.w = (0.35 + dusk * 0.45) * (1 - (G.rainAmt || 0) * 0.8) * (sd.y > -0.1 ? 1 : 0); FOG.A.y = 0.0045 * (1 - (G.rainAmt || 0) * 0.6); FOG.A.z = 2;
    if (A.sea && G.scene.fog) { const s = A.sea.uniforms; s.fogColor.value.copy(G.scene.fog.color); s.fogNear.value = G.scene.fog.near; s.fogFar.value = G.scene.fog.far; s.uRain.value = G.rainAmt || 0; }
  }
  function install() {
    if (typeof World === 'undefined' || install.done) return; install.done = true;
    patchFog();
    const is = World.initSky.bind(World); World.initSky = function (scene) { const r = is(scene); try { installSky(); } catch (e) { A.err = e; } return r; };
    const bd = World.build.bind(World); World.build = function (scene) { const r = bd(scene); try { installSea(); } catch (e) { A.err = e; } return r; };
    const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { frame(); } catch (e) { A.err = e; } return r; }; };
    hook(); A.ok = true;
  }
  try { install(); } catch (e) { A.err = e; }
  return Object.assign(A, { SKY_V, SKY_F, SEA_V, SEA_F, FOG, patchFog, installSky, installSea, frame, shoreTexture, NOISE, SKYFN });
})();

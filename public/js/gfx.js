'use strict';
/* ================= Graphics: quality presets, dynamic resolution, colour grade, distance culling ================= */
const GFX_PRESETS = {
  low:    { pr: 0.75, shadow: 1024, shadowEvery: 3, bloom: false, grade: false, far: 1900, fog: 1.6, peds: 22, traffic: 14, parked: 8,  pedDraw: 90,  carDraw: 220 },
  medium: { pr: 1.0,  shadow: 2048, shadowEvery: 2, bloom: true,  grade: true,  far: 2000, fog: 1.2, peds: 32, traffic: 20, parked: 12, pedDraw: 130, carDraw: 320 },
  high:   { pr: 1.25, shadow: 2048, shadowEvery: 1, bloom: true,  grade: true,  far: 2200, fog: 1.0, peds: 40, traffic: 24, parked: 16, pedDraw: 170, carDraw: 420 },
  ultra:  { pr: 1.75, shadow: 2048, shadowEvery: 1, bloom: true,  grade: true,  far: 2600, fog: 0.85, peds: 48, traffic: 28, parked: 20, pedDraw: 220, carDraw: 520 }
};
const Gfx = {
  level: 'auto', cur: 'high', pr: 1, frames: 0, acc: 0, fpsAvg: 60,
  load() { try { const v = localStorage.getItem('hh_gfx'); if (v && (v === 'auto' || GFX_PRESETS[v])) this.level = v; } catch (e) { } },
  set(level) { this.level = level; try { localStorage.setItem('hh_gfx', level); } catch (e) { } this.apply(level === 'auto' ? this.autoPick() : level); },
  autoPick() { const dpr = devicePixelRatio || 1, mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''); return mobile ? 'low' : (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium'; },
  apply(name) {
    const p = GFX_PRESETS[name] || GFX_PRESETS.high, R = G.renderer, C = G.camera; this.cur = name; this.p = p; if (!R) return;
    this.pr = Math.min(devicePixelRatio || 1, p.pr); R.setPixelRatio(this.pr); R.setSize(innerWidth, innerHeight); if (G.composer) G.composer.setSize(innerWidth, innerHeight);
    if (World.sun && World.sun.shadow.mapSize.x !== p.shadow) { World.sun.shadow.mapSize.set(p.shadow, p.shadow); if (World.sun.shadow.map) { World.sun.shadow.map.dispose(); World.sun.shadow.map = null; } }
    R.shadowMap.autoUpdate = p.shadowEvery === 1; R.shadowMap.needsUpdate = true;
    C.far = p.far; C.updateProjectionMatrix(); this.fogMul = p.fog;
    Peds.maxCiv = p.peds; Vehicles.maxTraffic = p.traffic; Vehicles.maxParked = p.parked; G.lowQ = !p.bloom;
    if (this.gradePass) this.gradePass.enabled = p.grade;
  },
  // a gentle cinematic grade: contrast, saturation, warm highlights / cool shadows, and a soft vignette
  addGrade() {
    const T = THREE; if (!G.composer || !T.ShaderPass) return;
    const pass = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, uVig: { value: 0.28 }, uSat: { value: 1.14 }, uCon: { value: 1.07 }, uNight: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uCon, uNight; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
          float l = dot(col, vec3(0.299,0.587,0.114)); col = mix(vec3(l), col, uSat); col = (col - 0.5) * uCon + 0.5;
          vec3 warm = vec3(1.04, 1.0, 0.94), cool = mix(vec3(0.95, 0.99, 1.06), vec3(0.9, 0.97, 1.12), uNight); col *= mix(cool, warm, smoothstep(0.15, 0.75, l));
          vec2 d = vUv - 0.5; col *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }` });
    G.composer.addPass(pass); this.gradePass = pass;
  },
  init() { this.load(); this.addGrade(); this.apply(this.level === 'auto' ? this.autoPick() : this.level); },
  // called every frame before rendering
  frame(raw) {
    const R = G.renderer, p = this.p; if (!R || !p) return;
    if (p.shadowEvery > 1) { this._sf = (this._sf || 0) + 1; if (this._sf % p.shadowEvery === 0) R.shadowMap.needsUpdate = true; }
    if (this.gradePass) this.gradePass.uniforms.uNight.value = G.nightAmt || 0;
    // dynamic resolution in auto mode: hold a smooth frame rate by nudging the render scale
    this.frames++; this.acc += raw; if (this.acc >= 1.5) { this.fpsAvg = this.frames / this.acc; this.frames = 0; this.acc = 0;
      if (this.level === 'auto' && G.mode === 'play') { const max = Math.min(devicePixelRatio || 1, p.pr);
        const now = performance.now(); if (now - (this._resT || 0) > 8000) {   // change the render scale rarely: each change reallocates the canvas
          if (this.fpsAvg < 40 && this.pr > 0.7) { this.pr = Math.max(0.7, this.pr - 0.15); R.setPixelRatio(this.pr); this._resT = now; }
          else if (this.fpsAvg > 58 && this.pr < max - 0.01) { this.pr = Math.min(max, this.pr + 0.15); R.setPixelRatio(this.pr); this._resT = now; } }
        if (this.fpsAvg < 25 && this.cur !== 'low') this.apply(this.cur === 'ultra' ? 'high' : this.cur === 'high' ? 'medium' : 'low'); } }
    // distance culling: far-away people and cars aren't drawn at all
    if (G.frame % 10 === 0 && G.cam) { const cx = G.cam.x, cz = G.cam.z, pd = p.pedDraw * p.pedDraw, cd = p.carDraw * p.carDraw;
      for (const q of Peds.list) if (q.H && !q.ragdoll && !q.inCar && q !== G.player && q.state !== 'ally' && !Cutscene.active) q.H.root.visible = dist2(q.x, q.z, cx, cz) < pd;
      if (World.updateTrees) World.updateTrees(cx, cz);
      if (!Cutscene.active) for (const c of Vehicles.list) if (c.mesh && c.driver !== 'player') c.mesh.visible = dist2(c.x, c.z, cx, cz) < cd; }
  }
};

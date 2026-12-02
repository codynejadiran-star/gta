'use strict';
/* ================= HH FX (add-on): night beams, street steam and blowing litter =================
   - Headlight beams: at night (and in rain or fog) cars throw soft cones of light down the road. All beams in
     the city are one instanced draw, only for cars near you, fading with distance.
   - Steam: manholes downtown and in midtown breathe steam that rises, spreads and drifts with the wind,
     lit warm by the street lights at night. One draw for every vent near you.
   - Litter: newspapers and bags tumble along the pavements in the breeze and settle again.
   All cosmetic and local (no gameplay, no network), cheap enough for every preset but "low". */
const HHFx = (() => {
  const T = THREE, F = { err: null, beams: 0, vents: [], steamOn: 0 };
  const low = () => typeof Gfx !== 'undefined' && Gfx.cur === 'low';
  const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };

  // ---------------------------------------------------------------- headlight beams
  // The cone is built at its real length (no stretched instance matrix), so its normals are true and the
  // view test is done per pixel: the beam shows from the side, fades when you look along it (no bright
  // ring when seen from behind), fades out near the camera, at its far end and where it meets the road.
  const BEAM_V = `uniform float uLen; varying float vT; varying vec3 vN; varying vec3 vW; varying float vH;
    void main(){ vT = position.z / uLen;
      #ifdef USE_INSTANCING
      mat4 im = instanceMatrix;
      #else
      mat4 im = mat4(1.0);
      #endif
      mat4 mm = modelMatrix * im; vec4 w = mm * vec4(position, 1.0); vN = mat3(mm) * normal; vW = w.xyz; vH = w.y - (mm[3].y - 0.7);
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const BEAM_F = `uniform float uI; uniform vec3 uCol; varying float vT; varying vec3 vN; varying vec3 vW; varying float vH;
    void main(){ vec3 d = cameraPosition - vW; float dist = length(d); vec3 v = d / max(dist, 0.001);
      float side = abs(dot(normalize(vN), v));
      float a = pow(max(1.0 - vT, 0.0), 1.8) * smoothstep(0.0, 0.1, vT) * smoothstep(0.08, 0.75, side) * smoothstep(0.8, 4.0, dist) * smoothstep(0.0, 0.45, vH);
      gl_FragColor = vec4(uCol * a * uI, 1.0); }`;
  const B = { mesh: null, mat: null, max: 48, m4: null, tmp: null };
  function buildBeams() {
    const L = 16, geo = new T.CylinderGeometry(0.12, 2.6, L, 16, 1, true); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, L / 2);   // z: 0..L along the beam, narrow end at the lamp
    B.mat = new T.ShaderMaterial({ uniforms: { uI: { value: 0 }, uLen: { value: L }, uCol: { value: new T.Color(1.0, 0.93, 0.78) } }, vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
    B.mesh = new T.InstancedMesh(geo, B.mat, B.max); B.mesh.count = 0; B.mesh.frustumCulled = false; B.mesh.renderOrder = 5; G.scene.add(B.mesh);
    B.m4 = new T.Matrix4(); B.v = new T.Vector3(); B.q = new T.Quaternion(); B.one = new T.Vector3(1, 1, 1); B.L = L; B.lm = new T.Matrix4();
  }
  function stepBeams() {
    if (!B.mesh) return; const night = G.nightAmt || 0, wet = Math.max(G.rainAmt || 0, (G.overcast || 0) * 0.5);
    const I = clamp((night - 0.35) * 1.6, 0, 1) * (0.07 + wet * 0.2) + (night < 0.35 ? 0 : 0); B.mat.uniforms.uI.value = I;
    if (I < 0.003 || low()) { B.mesh.count = 0; return; }
    const cam = G.camera.position; let n = 0; const list = [];
    for (const c of Vehicles.list) { if (!c.mesh || !c.mesh.visible || c.exploded || !c.glows || !c.glows.head || !c.glows.head.length) continue; const d2 = dist2(c.x, c.z, cam.x, cam.z); if (d2 < 90 * 90) list.push([d2, c]); }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, c] of list) { if (n >= B.max - 1) break; c.mesh.updateMatrixWorld();
      for (const g of c.glows.head) { if (n >= B.max) break; if (!g.visible) continue; g.updateMatrixWorld(); B.v.setFromMatrixPosition(g.matrixWorld);
        B.q.setFromRotationMatrix(c.body ? c.body.matrixWorld : c.mesh.matrixWorld);
        // aim slightly down at the road
        B.lm.makeRotationX(0.07); B.m4.compose(B.v, B.q, B.one).multiply(B.lm); B.mesh.setMatrixAt(n++, B.m4); } }
    B.mesh.count = n; B.mesh.instanceMatrix.needsUpdate = true; F.beams = n;
  }

  // ---------------------------------------------------------------- steam vents
  const STEAM_V = `attribute float aA; attribute float aS; varying float vA; uniform float uScale;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float z = max(-mv.z, 0.5); vA = aA * smoothstep(1.5, 5.0, z); gl_PointSize = min(aS * uScale / z, 360.0); gl_Position = projectionMatrix * mv; }`;
  const STEAM_F = `uniform sampler2D tPuff; uniform vec3 uCol; varying float vA; void main(){ vec4 t = texture2D(tPuff, gl_PointCoord); gl_FragColor = vec4(uCol, t.a * vA); }`;
  const S = { pts: null, N: 0, per: 22, slots: 10, part: [] };
  function puffTex() { const c = cvs(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); return new T.CanvasTexture(c); }
  function buildSteam() {
    // vents: fixed spots on downtown and midtown roads (same for everyone)
    const r = mulberry32(8080); for (const b of World.blocks || []) { if (!(b.zone === 'down' || b.zone === 'mid') || r() > 0.42) continue; const side = r() < 0.5;
      const x = side ? b.x1 + CITY.RH * (0.3 + r() * 0.5) : b.x0 + r() * (b.x1 - b.x0), z = side ? b.z0 + r() * (b.z1 - b.z0) : b.z1 + CITY.RH * (0.3 + r() * 0.5); F.vents.push([x, z, 0.6 + r() * 0.6]); }
    S.N = S.per * S.slots; const pos = new Float32Array(S.N * 3), aA = new Float32Array(S.N), aS = new Float32Array(S.N); const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aA', new T.BufferAttribute(aA, 1)); g.setAttribute('aS', new T.BufferAttribute(aS, 1));
    const m = new T.ShaderMaterial({ uniforms: { tPuff: { value: puffTex() }, uCol: { value: new T.Color(0.85, 0.86, 0.88) }, uScale: { value: 300 } }, vertexShader: STEAM_V, fragmentShader: STEAM_F, transparent: true, depthWrite: false, fog: false });
    S.pts = new T.Points(g, m); S.pts.frustumCulled = false; S.pts.renderOrder = 4; G.scene.add(S.pts);
    for (let i = 0; i < S.N; i++) S.part.push({ t: Math.random() * 3, life: 2.5 + Math.random() * 1.5, x: 0, y: 0, z: 0, vx: 0, vz: 0 });
    S.active = new Array(S.slots).fill(null);
  }
  function stepSteam(dt) {
    if (!S.pts) return; if (low()) { S.pts.visible = false; return; } S.pts.visible = true;
    const cam = G.camera.position, wind = (World.weather && World.weather.wind) || 1;
    // choose the nearest vents
    if ((S.pick = (S.pick || 0) - dt) <= 0) { S.pick = 1.0; const near = F.vents.map(v => [dist2(v[0], v[1], cam.x, cam.z), v]).filter(a => a[0] < 140 * 140).sort((a, b) => a[0] - b[0]).slice(0, S.slots); for (let s = 0; s < S.slots; s++) S.active[s] = near[s] ? near[s][1] : null; F.steamOn = near.length; }
    const g = S.pts.geometry, pos = g.attributes.position.array, aA = g.attributes.aA.array, aS = g.attributes.aS.array, night = G.nightAmt || 0;
    S.pts.material.uniforms.uCol.value.setRGB(lerp(0.86, 0.62, night), lerp(0.87, 0.55, night), lerp(0.9, 0.48, night));   // sodium-lit at night
    S.pts.material.uniforms.uScale.value = (G.renderer ? G.renderer.getDrawingBufferSize(S.v2 || (S.v2 = new T.Vector2())).y : 800) * 0.9;
    for (let s = 0; s < S.slots; s++) { const v = S.active[s];
      for (let k = 0; k < S.per; k++) { const i = s * S.per + k, p = S.part[i];
        if (!v) { aA[i] = 0; continue; }
        p.t += dt; if (p.t > p.life || p.vent !== v) { p.vent = v; p.t = Math.random() * 0.2; p.life = 2.2 + Math.random() * 1.8; p.x = v[0] + (Math.random() - 0.5) * 0.5; p.z = v[1] + (Math.random() - 0.5) * 0.5; p.y = 0.05; p.vx = (Math.random() - 0.5) * 0.3 + 0.35 * wind; p.vz = (Math.random() - 0.5) * 0.3 + 0.15 * wind; }
        const f = p.t / p.life; p.x += p.vx * dt * (0.4 + f); p.z += p.vz * dt * (0.4 + f); p.y += dt * (1.6 - f * 0.9) * v[2];
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; aA[i] = Math.sin(Math.min(1, f) * Math.PI) * 0.55 * (1 - (G.rainAmt || 0) * 0.3); aS[i] = (0.8 + f * 2.6) * v[2]; } }
    g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aS.needsUpdate = true;
  }

  // ---------------------------------------------------------------- litter
  const LT = { mesh: null, N: 26, items: [] };
  function litterTex() { const r = mulberry32(31); const c = cvs(128, 64, (g) => {
    g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5a5a5a'; for (let y = 6; y < 60; y += 5) for (let x = 4; x < 60; x += 10) g.fillRect(x, y, 6 + r() * 3, 2);   // newspaper
    g.fillStyle = '#2a2a2a'; g.fillRect(4, 4, 56, 6);
    g.fillStyle = '#d9dde2'; g.fillRect(64, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(70, 8, 20, 48); g.fillStyle = '#c0392b'; g.fillRect(80, 24, 30, 10);   // plastic bag
  }); return new T.CanvasTexture(c); }
  function buildLitter() {
    const geo = new T.PlaneGeometry(0.42, 0.32), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    const m = new T.MeshLambertMaterial({ map: litterTex(), side: T.DoubleSide });
    LT.mesh = new T.InstancedMesh(geo, m, LT.N); LT.mesh.frustumCulled = false; LT.mesh.castShadow = false; LT.mesh.receiveShadow = true; G.scene.add(LT.mesh);
    for (let i = 0; i < LT.N; i++) LT.items.push({ x: 0, y: 0.03, z: 0, vx: 0, vy: 0, vz: 0, rx: -Math.PI / 2, ry: Math.random() * 6.28, rz: 0, spin: 0, init: false, gust: Math.random() * 10 });
    LT.m4 = new T.Matrix4(); LT.q = new T.Quaternion(); LT.e = new T.Euler(); LT.p = new T.Vector3(); LT.s = new T.Vector3(1, 1, 1);
  }
  function stepLitter(dt) {
    if (!LT.mesh) return; if (low()) { LT.mesh.visible = false; return; } LT.mesh.visible = true;
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, wind = 0.6 + ((World.weather && World.weather.wind) || 0.5) * 0.8 + (G.rainAmt || 0);
    const t = (G.t || 0);
    for (let i = 0; i < LT.N; i++) { const L = LT.items[i];
      if (!L.init || dist2(L.x, L.z, px, pz) > 38 * 38) { const a = Math.random() * 6.28, d = 12 + Math.random() * 24; L.x = px + Math.cos(a) * d; L.z = pz + Math.sin(a) * d; L.y = (World.groundY ? World.groundY(L.x, L.z) : 0) + 0.03; L.vx = L.vz = L.vy = 0; L.init = true; L.kind = i % 3 === 0 ? 1 : 0; }
      // gusts lift and tumble the paper, then it settles
      L.gust -= dt; if (L.gust < 0) { L.gust = 3 + Math.random() * 8; const k = wind * (0.7 + Math.random()); L.vx += (0.8 + Math.random() * 0.4) * k; L.vz += (Math.random() - 0.3) * k * 0.7; L.vy += Math.random() * 1.6 * k; L.spin = (Math.random() - 0.5) * 8 * k; }
      const gy = (World.groundY ? World.groundY(L.x, L.z) : 0) + 0.03; L.vy -= 3.2 * dt; L.x += L.vx * dt; L.z += L.vz * dt; L.y += L.vy * dt;
      if (L.y <= gy) { L.y = gy; L.vy = 0; L.vx *= Math.pow(0.12, dt); L.vz *= Math.pow(0.12, dt); L.spin *= Math.pow(0.05, dt); L.rx += (-Math.PI / 2 - L.rx) * Math.min(1, dt * 6); L.rz *= Math.pow(0.05, dt); }
      else { L.rx += L.spin * dt; L.rz += L.spin * 0.6 * dt; L.vx *= Math.pow(0.6, dt); L.vz *= Math.pow(0.6, dt); }
      try { const h = World.collideCircle(L.x, L.z, 0.2, 0); if (h.hit) { L.x = h.x; L.z = h.z; L.vx *= -0.3; L.vz *= -0.3; } } catch (e) { }
      L.ry += L.spin * 0.3 * dt; LT.e.set(L.rx, L.ry, L.rz); LT.q.setFromEuler(LT.e); LT.p.set(L.x, L.y, L.z); LT.m4.compose(LT.p, LT.q, LT.s); LT.mesh.setMatrixAt(i, LT.m4); }
    LT.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- cutscenes: a gentle hand-held camera
  const HC = { base: null, after: null, off: null, t: 0 }; F.hand = HC;
  function handheld(dt) {
    const cut = (typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active), cam = G.camera; if (!cam) return;
    if (!HC.base) { HC.base = new T.Quaternion(); HC.after = new T.Quaternion(); HC.off = new T.Quaternion(); HC.e = new T.Euler(0, 0, 0, 'YXZ'); }
    if (!cut || G.paused) { if (HC.on && cam.quaternion.dot(HC.after) > 0.999999) cam.quaternion.copy(HC.base); HC.on = false; return; }
    // if the cutscene didn't set the camera this frame, take our last offset back off first
    if (HC.on && Math.abs(cam.quaternion.dot(HC.after)) > 0.9999999) cam.quaternion.copy(HC.base);
    HC.base.copy(cam.quaternion); HC.t += dt; const t = HC.t;
    HC.e.set(Math.sin(t * 0.83) * 0.0024 + Math.sin(t * 2.1 + 1.3) * 0.0008, Math.sin(t * 0.61 + 2.0) * 0.0028 + Math.sin(t * 1.7) * 0.0009, Math.sin(t * 0.47 + 0.7) * 0.0016);
    HC.off.setFromEuler(HC.e); cam.quaternion.multiply(HC.off); HC.after.copy(cam.quaternion); HC.on = true;
  }

  // ---------------------------------------------------------------- install
  function build() { if (F.built || !G.scene || !World.blocks) return; F.built = true; try { buildBeams(); } catch (e) { F.err = e; } try { buildSteam(); } catch (e) { F.err = e; } try { buildLitter(); } catch (e) { F.err = e; } }
  (function install() {
    const bd = World.build.bind(World); World.build = function (scene) { const r = bd(scene); try { build(); } catch (e) { F.err = e; } return r; };
    const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments);
      try { if (F.built && G.mode === 'play') { const dt = Math.min(0.05, raw || 0.016); stepBeams(); stepSteam(dt); stepLitter(dt); } } catch (e) { F.err = e; }
      try { handheld(Math.min(0.05, raw || 0.016)); } catch (e) { F.err = e; } return r; }; };
    hook();
  })();
  return Object.assign(F, { BEAM_V, BEAM_F, STEAM_V, STEAM_F, build });
})();

'use strict';
/* ================= Lighting pack (add-on) =================
   1) (Live sky reflections: disabled, the cars' original reflections are left untouched.)
   2) Soft contact shadows under every car and person, fading as they leave the ground.
   3) Ambient occlusion where buildings meet the pavement, so towers sit on the ground instead of floating.
   4) Atmosphere: haze glows warm when you look towards a low sun.
   5) The colour grade (and a subtle bloom on bright highlights) now runs in daytime too, not just at night.
   Self-contained and defensive: anything missing is skipped. Lighter on the "low" graphics preset. */
const LightPack = {
  ready: false, std: new Set(), cube: new Set(), blobs: new Map(), pblobs: new Map(), t: 0, envT: 99,
  tex(kind) {
    this._tx = this._tx || {}; if (this._tx[kind]) return this._tx[kind];
    const c = document.createElement('canvas'), x = c.getContext && c.getContext('2d'); c.width = c.height = 64;
    if (x) {
      if (kind === 'blob') { const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.55, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
      else { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.35, 'rgba(0,0,0,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
    }
    return (this._tx[kind] = new THREE.CanvasTexture(c));
  },
  /* ---------- 1) live sky reflections ---------- */
  initEnv() {
    const T = THREE, R = G.renderer; if (!R || !World.sky || !T.PMREMGenerator || !T.CubeCamera) return;
    const sc = new T.Scene(); sc.add(new T.Mesh(World.sky.geometry, World.sky.material));
    this.groundM = new T.MeshBasicMaterial({ color: 0x404038, side: T.DoubleSide, fog: false });
    const gnd = new T.Mesh(new T.CircleGeometry(3000, 24), this.groundM); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -35; sc.add(gnd);
    this.envScene = sc; this.pmrem = new T.PMREMGenerator(R);
    // cube map for the older (Lambert/Phong) window materials; updated in place, so G.envMap stays valid
    const rt = new T.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    this.cubeRT = rt; this.cubeCam = new T.CubeCamera(1, 5000, rt); sc.add(this.cubeCam);
    const old = G.envMap; this.oldEnv = old;
    // find everything that reflected the old painted sky
    G.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) this.track(m, old); });
    G.envMap = rt.texture;   // materials made from now on use the live cube directly
    this.updateEnv();
  },
  track(m, old) {
    if (!m || !m.envMap || (m.envMap !== old && m.envMap !== this.oldEnv && m.envMap !== (this.cubeRT && this.cubeRT.texture))) return;
    if (m.isMeshStandardMaterial) { this.std.add(m); if (this.pm) { m.envMap = this.pm.texture; m.needsUpdate = true; } }
    else { this.cube.add(m); if (this.cubeRT) { m.envMap = this.cubeRT.texture; m.needsUpdate = true; } }
  },
  trackObj(root) { if (!root || !root.traverse) return; root.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) this.track(m, this.oldEnv); }); },
  updateEnv() {
    if (!this.pmrem) return; const R = G.renderer;
    try { const h = World.hemi; if (h) this.groundM.color.copy(h.groundColor).multiplyScalar(0.55);
      this.cubeCam.position.set(0, 0, 0); this.cubeCam.update(R, this.envScene);
      const pm = this.pmrem.fromScene(this.envScene, 0, 1, 5000), first = !this.pm, old = this.pm; this.pm = pm;
      for (const m of this.std) { if (m.envMap !== pm.texture) { m.envMap = pm.texture; if (first) m.needsUpdate = true; } }
      if (old) old.dispose();
    } catch (e) { this.pmrem = null; }
  },
  /* ---------- 2) contact shadows ---------- */
  blobFor(map, key, w, l, op) {
    let b = map.get(key); if (b) return b; const T = THREE;
    this.blobGeo = this.blobGeo || (() => { const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; })();
    const mat = new T.MeshBasicMaterial({ map: this.tex('blob'), transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    b = new T.Mesh(this.blobGeo, mat); b.scale.set(w, 1, l); b.renderOrder = 1; b.matrixAutoUpdate = true; G.scene.add(b); b.userData.op = op; map.set(key, b); return b;
  },
  updateBlobs() {
    const cam = G.cam || { x: 0, z: 0 }, seen = new Set();
    if (typeof Vehicles !== 'undefined') for (const c of Vehicles.list) {
      if (!c || !c.def || c.def.jet || c.def.boat || c.def.ufo || !c.mesh) continue; seen.add(c);
      const b = this.blobFor(this.blobs, c, (c.def.W || 1.9) * 1.25, (c.def.L || 4.4) * 1.12, 0.62), gy = World.groundY(c.x, c.z), hgt = (c.y || 0) - gy, far = dist2(c.x, c.z, cam.x, cam.z) > 160 * 160;
      const flipped = Math.abs(c.flipP || 0) > 0.6 || Math.abs(c.flipR || 0) > 0.6;
      b.visible = c.mesh.visible !== false && !far && hgt < 6 && !flipped && !(World.inWater && World.inWater(c.x, c.z));
      if (b.visible) { b.position.set(c.x, gy + 0.03, c.z); b.rotation.y = c.h || 0; const f = Math.max(0, 1 - hgt / 6), s = 1 + hgt * 0.12; b.scale.set((c.def.W || 1.9) * 1.25 * s, 1, (c.def.L || 4.4) * 1.12 * s); b.material.opacity = b.userData.op * f; }
    }
    for (const [c, b] of this.blobs) if (!seen.has(c)) { G.scene.remove(b); b.material.dispose(); this.blobs.delete(c); }
    const seenP = new Set();
    if (typeof Peds !== 'undefined') for (const q of Peds.list) {
      if (!q || !q.H || !q.H.root) continue; seenP.add(q); const b = this.blobFor(this.pblobs, q, 0.95, 0.95, 0.5);
      const show = q.H.root.visible !== false && !q.inCar && !q.ragdoll && !q.dead && dist2(q.x, q.z, cam.x, cam.z) < 70 * 70;
      b.visible = show; if (show) { const gy = World.groundY(q.x, q.z), hgt = Math.max(0, (q.y || gy) - gy); b.position.set(q.x, gy + 0.03, q.z); b.material.opacity = 0.5 * Math.max(0, 1 - hgt / 3); }
    }
    for (const [q, b] of this.pblobs) if (!seenP.has(q)) { G.scene.remove(b); b.material.dispose(); this.pblobs.delete(q); }
  },
  /* ---------- 3) ambient occlusion where buildings meet the ground ---------- */
  buildingAO() {
    const T = THREE; if (!World.builds || !World.builds.length) return; const P = [], U = [], I = []; let n = 0;
    const quad = (a, b, c, d) => { for (const p of [a, b, c, d]) { P.push(p[0], p[1], p[2]); U.push(p[3], p[4]); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
    for (const bd of World.builds) {
      if (!bd || bd.circle || !(bd.h >= 3)) continue; const w = bd.maxX - bd.minX, d = bd.maxZ - bd.minZ; if (!(w > 1 && d > 1) || w > 200 || d > 200) continue;
      const cx = (bd.minX + bd.maxX) / 2, cz = (bd.minZ + bd.maxZ) / 2, y = World.groundY(cx, cz) + 0.045, e = Math.min(3.2, 1.2 + bd.h * 0.04);
      const x0 = bd.minX, x1 = bd.maxX, z0 = bd.minZ, z1 = bd.maxZ;
      quad([x0, y, z0, 0, 0], [x1, y, z0, 1, 0], [x1 + e, y, z0 - e, 1, 1], [x0 - e, y, z0 - e, 0, 1]);
      quad([x1, y, z1, 0, 0], [x0, y, z1, 1, 0], [x0 - e, y, z1 + e, 1, 1], [x1 + e, y, z1 + e, 0, 1]);
      quad([x1, y, z0, 0, 0], [x1, y, z1, 1, 0], [x1 + e, y, z1 + e, 1, 1], [x1 + e, y, z0 - e, 0, 1]);
      quad([x0, y, z1, 0, 0], [x0, y, z0, 1, 0], [x0 - e, y, z0 - e, 1, 1], [x0 - e, y, z1 + e, 0, 1]);
    }
    if (!n) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const tx = this.tex('ao'); const m = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new T.Mesh(g, m); mesh.renderOrder = 1; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.frustumCulled = false; G.scene.add(mesh); this.aoMesh = mesh; this.aoMat = m;
  },
  /* ---------- 4 + 5) atmosphere, day grade + bloom ---------- */
  atmosphere() {
    const f = G.scene && G.scene.fog, sky = World.sky && World.sky.material && World.sky.material.uniforms; if (!f || !sky || !G.camera) return;
    if (this._fogOut && f.color.equals(this._fogOut)) return;   // the world didn't refresh the fog this frame (paused): don't stack the tint
    if (G.timeScale !== undefined && typeof JetCar !== 'undefined' && JetCar._last && JetCar._last.jetSt && JetCar._last.jetSt.air) { /* jet flight manages its own fog distance */ }
    const sd = sky.sunDir.value, sl = Math.hypot(sd.x, sd.y, sd.z) || 1, sy = sd.y / sl; if (sy < -0.08) return;
    const fwd = this._fwd || (this._fwd = new THREE.Vector3()); G.camera.getWorldDirection(fwd);
    const s = Math.max(0, (fwd.x * sd.x + fwd.y * sd.y + fwd.z * sd.z) / sl), low = Math.max(0, 1 - sy * 2.2);
    const k = Math.pow(s, 5) * (0.18 + 0.5 * low) * (1 - (G.rainAmt || 0));   // forward scattering: the haze brightens and warms towards the sun
    if (k > 0.002) { const sc = sky.sunCol.value; f.color.r += (Math.min(1, sc.r * 1.05) - f.color.r) * k; f.color.g += (Math.min(1, sc.g * 0.92) - f.color.g) * k; f.color.b += (Math.min(1, sc.b * 0.75) - f.color.b) * k; } (this._fogOut || (this._fogOut = new THREE.Color())).copy(f.color);
  },
  grade() {
    const b = G.bloom; if (!b || G.lowQ) return; const night = G.nightAmt || 0;
    if (b.strength < 0.16) b.strength = 0.16;                  // keep the composer (and the colour grade) running in daylight
    b.threshold = 0.93 - night * 0.15; b.radius = 0.55;          // in daylight only real highlights (sun glints, chrome, lamps) bloom
  },
  frame(dt) {
    if (!this.ready) return; this.t += dt; this.envT += dt;
    try { if ((G.frame || 0) % 2 === 0) this.updateBlobs(); } catch (e) { }
    try { this.atmosphere(); } catch (e) { }
    try { this.grade(); } catch (e) { }
  },
  init() {
    if (this.ready) return; this.ready = true;
    // live sky reflections are disabled: in the real engine the captured map came out black and turned metallic paint black
    try { this.buildingAO(); } catch (e) { }
  }
};
(function () {
  // new cars: make their reflective materials use the live sky
  try { if (typeof makeCarMesh === 'function') { const mk = makeCarMesh; makeCarMesh = function () { const m = mk.apply(this, arguments); try { if (LightPack.ready && LightPack.pmrem) { LightPack.trackObj(m.root); LightPack.trackObj(m.body); } } catch (e) { } return m; }; } } catch (e) { }
  // per-frame hook: after the world/sky update, before rendering
  const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { LightPack.frame(Math.min(0.05, raw || 0.016)); } catch (e) { } return r; }; };
  hook();
  // start once the city, sky and renderer exist
  const once = () => { if (typeof World === 'undefined' || !World.sky || !World.builds || !G.scene || !G.renderer) return setTimeout(once, 500); setTimeout(() => { try { LightPack.init(); } catch (e) { } }, 800); };
  setTimeout(once, 400);
})();

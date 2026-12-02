'use strict';
/* ================= Heavier impacts: flying debris, scorch marks, blood splats, crash ejections ================= */
const Debris = {
  list: [], decals: [], di: 0,
  init() {
    if (this.mesh) return; const T = THREE, N = 120;
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), N); { const w = new T.Color(1, 1, 1); for (let i = 0; i < N; i++) this.mesh.setColorAt(i, w); } this.mesh.count = 0; this.mesh.castShadow = false; G.scene.add(this.mesh); this.N = N;   // colour buffer sized for all N up front
    const g = new T.CircleGeometry(1, 18); g.rotateX(-Math.PI / 2);
    this.scorchMat = new T.MeshBasicMaterial({ color: 0x0b0b0b, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.splatMat = new T.MeshBasicMaterial({ color: 0x5a0707, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    for (let i = 0; i < 30; i++) { const m = new T.Mesh(g, this.scorchMat); m.visible = false; G.scene.add(m); this.decals.push(m); }
    this.m4 = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.v = new T.Vector3(); this.s = new T.Vector3(); this.c = new T.Color();
  },
  burst(x, y, z, n, cols, speed = 12, size = 0.25) {
    this.init();
    for (let i = 0; i < n; i++) { if (this.list.length >= this.N) this.list.shift(); const a = Math.random() * TAU, up = rand(0.4, 1);
      this.list.push({ x, y: y + 0.3, z, vx: Math.cos(a) * speed * rand(0.3, 1), vy: speed * up, vz: Math.sin(a) * speed * rand(0.3, 1), rx: rand(0, 6), ry: rand(0, 6), wr: rand(-12, 12), s: size * rand(0.5, 1.6), col: pick(cols), life: rand(5, 8) }); }
  },
  decal(x, z, r, mat) { this.init(); const m = this.decals[this.di++ % this.decals.length]; m.material = mat; m.visible = true; m.position.set(x, World.groundY(x, z) + 0.025, z); m.scale.set(r, 1, r * rand(0.7, 1)); m.rotation.y = rand(0, TAU); m.userData.t = 0; return m; },
  scorch(x, z, r) { this.decal(x, z, r, this.scorchMat); },
  splat(x, z, r) { this.decal(x, z, r, this.splatMat); },
  update(dt) {
    if (!this.mesh) return; if (!this.list.length) { if (this.mesh.count) { this.mesh.count = 0; } return; } let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) { const d = this.list[i]; d.life -= dt; if (d.life <= 0) { this.list.splice(i, 1); continue; }
      d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.wr * dt; d.ry += d.wr * 0.7 * dt;
      const gy = World.groundY(d.x, d.z); if (d.y < gy + d.s * 0.3) { d.y = gy + d.s * 0.3; d.vy = Math.abs(d.vy) > 2 ? -d.vy * 0.35 : 0; d.vx *= 0.7; d.vz *= 0.7; d.wr *= 0.6; }
      this.e.set(d.rx, d.ry, 0); this.q.setFromEuler(this.e); this.v.set(d.x, d.y, d.z); const sc = d.s * Math.min(1, d.life); this.s.set(sc, sc * 0.6, sc * 1.3); this.m4.compose(this.v, this.q, this.s); this.mesh.setMatrixAt(n, this.m4); this.c.setHex(d.col); this.mesh.setColorAt(n, this.c); n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
};
/* Compile every gore/ragdoll shader up front so the first kill doesn't stall the GPU mid-fight. */
Debris.prewarm = function () {
  const S = G.scene, shown = []; let R = null;
  try {
    this.init(); Effects.bloodPool(0, -9999); Effects.blood(0, -50, 0, 1, 0);
    R = new Ragdoll(makeHuman(RUSSEL_LOOK), 0, -60, 0, 0, 0, 0, 0, 1);
    S.traverse(o => { if (o.isMesh && !o.visible) { o.visible = true; shown.push(o); } });
    this.mesh.count = 1; if (G.renderer && G.renderer.compile) G.renderer.compile(S, G.camera);
  } catch (e) { console.warn('prewarm', e); }
  finally {
    if (this.mesh) this.mesh.count = 0; shown.forEach(o => o.visible = false); if (R) R.dispose();
    if (Effects.pools) Effects.pools.forEach(p => { p.m.visible = false; p.t = 1; });
  }
};

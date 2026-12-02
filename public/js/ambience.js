'use strict';
/* ================= Ambience: soft contact shadows, headlight beams on the tarmac, sodium street lighting ================= */
const Ambience = {
  init() {
    if (this.ready || !G.scene) return; const T = THREE; this.ready = true;
    const tex = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(0.55, inner.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.55) + ')')); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };
    const quad = new T.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
    // contact shadows: grounds every car and person, even when the sun's shadows are soft or off
    this.shN = 90; this.sh = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ map: tex('rgba(0,0,0,0.62)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), this.shN);
    this.sh.count = 0; this.sh.frustumCulled = false; this.sh.renderOrder = 1; G.scene.add(this.sh);
    // headlight pools thrown on the road ahead of cars at night
    const bq = new T.PlaneGeometry(1, 1); bq.rotateX(-Math.PI / 2); bq.translate(0, 0, 0.5);
    this.bmN = 26; this.bmMat = new T.MeshBasicMaterial({ map: this.beamTex(), color: 0xfff1d6, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    this.bm = new T.InstancedMesh(bq, this.bmMat, this.bmN); this.bm.count = 0; this.bm.frustumCulled = false; this.bm.renderOrder = 3; G.scene.add(this.bm);
    this.m4 = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.v = new T.Vector3(); this.s = new T.Vector3();
    // warmer, sodium-orange street lighting instead of cold blue-white
    if (World.lampMat) World.lampMat.emissive.setHex(0xffc56e); if (World.poolMat) World.poolMat.color.setHex(0xffb766);
  },
  beamTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    for (let y = 0; y < 128; y++) { const t = y / 127, w = 10 + t * 50, a = Math.pow(1 - t, 1.6) * 0.9 * Math.min(1, t * 8 + 0.2); const gr = g.createLinearGradient(32 - w / 2, 0, 32 + w / 2, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, y, 64, 1); }
    return new THREE.CanvasTexture(c); },
  put(mesh, i, x, y, z, h, sx, sz) { this.e.set(0, h, 0); this.q.setFromEuler(this.e); this.v.set(x, y, z); this.s.set(sx, 1, sz); this.m4.compose(this.v, this.q, this.s); mesh.setMatrixAt(i, this.m4); },
  update(dt) {
    if (!this.ready) this.init(); if (!this.ready || !G.cam) return;
    const cx = G.cam.x, cz = G.cam.z, night = 1 - (World.dayAmt != null ? World.dayAmt : 1);
    if ((this._f = (this._f || 0) + 1) % 2) return;   // every other frame is plenty
    let n = 0; const R2 = 70 * 70;
    for (const c of Vehicles.list) { if (n >= this.shN) break; if (!c.mesh || !c.mesh.visible || c.exploded || dist2(c.x, c.z, cx, cz) > R2 || (c.y || 0) > 3 || c.flipP || c.flipR) continue;
      const gy = World.groundY(c.x, c.z); this.put(this.sh, n++, c.x, gy + 0.03, c.z, c.h, c.def.W * 1.35, c.def.L * 1.18); }
    const P = G.player; if (P && P.alive && !P.inCar && !P.ragdoll && n < this.shN) this.put(this.sh, n++, P.x, (P.y || 0) + 0.03, P.z, 0, 0.95, 0.95);
    for (const p of Peds.list) { if (n >= this.shN) break; if (!p.alive || p.ragdoll || p.inCar || !p.H || !p.H.root.visible || dist2(p.x, p.z, cx, cz) > 45 * 45) continue; this.put(this.sh, n++, p.x, (p.y || 0) + 0.03, p.z, 0, 0.9, 0.9); }
    this.sh.count = n; this.sh.instanceMatrix.needsUpdate = true;
    // headlight beams
    let b = 0; this.bmMat.opacity = clamp((night - 0.35) * 1.6, 0, 0.55) * (1 - (G.overcast || 0) * 0.2);
    if (this.bmMat.opacity > 0.01) for (const c of Vehicles.list) { if (b >= this.bmN) break; if (!c.driver || !c.mesh || !c.mesh.visible || c.exploded || c.lightsBroken || c.def.glider || (c.y || 0) > 2 || dist2(c.x, c.z, cx, cz) > 110 * 110) continue;
      const fx = Math.sin(c.h), fz = Math.cos(c.h), L = c.def.L / 2, len = c.def.L > 6 ? 17 : 14; this.put(this.bm, b++, c.x + fx * (L - 0.2), World.groundY(c.x, c.z) + 0.06, c.z + fz * (L - 0.2), c.h, c.def.W * 2.2, len); }
    this.bm.count = b; this.bm.instanceMatrix.needsUpdate = true;
  }
};

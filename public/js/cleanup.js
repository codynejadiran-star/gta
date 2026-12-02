'use strict';
/* ================= Cleanup crew (add-on) =================
   Wrecked cars used to stay (and keep burning) until you were 240 m away, and bodies until 120 m. After a big fight
   that's dozens of burning wrecks and ragdolls all being simulated: lag. Now:
   - wrecks are towed away 35 s after exploding, bodies cleared after 30 s;
   - never more than 6 wrecks or 12 bodies at once (the oldest go first);
   - things are only removed when they're off-screen or well away from you, so nothing vanishes in front of you
     (anything older than 2 minutes goes regardless).
   Mission cars/people, your own cars and Russel are never touched. */
const Cleanup = {
  acc: 0, MAX_WRECKS: 6, MAX_BODIES: 12,
  onScreen(x, y, z) {
    try {
    const C = G.camera; if (!C) return false; const T = THREE;
    this._f = this._f || new T.Frustum(); this._m = this._m || new T.Matrix4(); this._v = this._v || new T.Vector3();
    C.updateMatrixWorld(); this._m.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); this._f.setFromProjectionMatrix ? this._f.setFromProjectionMatrix(this._m) : this._f.setFromMatrix(this._m);
    return this._f.containsPoint(this._v.set(x, y, z));
    } catch (e) { return false; }
  },
  tick() {
    const P = G.player; if (!P) return; const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    const canGo = (x, y, z, near) => { const d = Math.hypot(x - px, z - pz); return d > 60 || (d > near && !this.onScreen(x, y + 0.8, z)); };
    // ---- wrecks ----
    if (typeof Vehicles !== 'undefined') {
      const wrecks = [];
      for (const c of Vehicles.list) { if (!c || c.removed || !c.exploded || c.mission || c.owned || c.remote || c.driver === 'player' || P.inCar === c) continue; c._wreckT = (c._wreckT || 0) + 1; wrecks.push(c); }
      wrecks.sort((a, b) => b._wreckT - a._wreckT);
      wrecks.forEach((c, i) => { const over = i < wrecks.length - this.MAX_WRECKS;
        if (c._wreckT > 120 || ((c._wreckT > 35 || over) && canGo(c.x, c.y || 0, c.z, 12))) { try { c.remove(); } catch (e) { } } });
    }
    // ---- bodies ----
    if (typeof Peds !== 'undefined') {
      const bodies = [];
      for (const p of Peds.list) { if (!p || p.removed || p.alive || p.mission || p.type === 'russel' || p === P || p.inCar) continue; p._deadT = (p._deadT || 0) + 1; bodies.push(p); }
      bodies.sort((a, b) => b._deadT - a._deadT);
      bodies.forEach((p, i) => { const over = i < bodies.length - this.MAX_BODIES; let x = p.x, y = p.y || 0, z = p.z;
        try { if (p.ragdoll && p.ragdoll.pelvis) { const q = p.ragdoll.pelvis(); x = q[0]; y = q[1]; z = q[2]; } } catch (e) { }
        if (p._deadT > 120 || ((p._deadT > 30 || over) && canGo(x, y, z, 8))) { try { p.remove(); } catch (e) { } } });
    }
  },
  frame(dt) { if (G.mode !== 'play') return; this.acc += dt; if (this.acc >= 1) { this.acc = 0; try { this.tick(); } catch (e) { } } }
};
(function () {
  const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { Cleanup.frame(Math.min(0.05, raw || 0.016)); } catch (e) { } return r; }; };
  hook();
})();

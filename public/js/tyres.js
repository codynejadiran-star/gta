'use strict';
/* ================= Tyres: shoot them out, then try to drive on the rims ================= */
// Wheel order matches makeCarMesh: [front +x, front -x, rear +x, rear -x]. Local +x is world (cos h, -sin h).
(function () {
  const P = Car.prototype;
  P.canPop = function () { const d = this.def; return !(d.glider || d.hover || d.ufo || d.tank || this.exploded) && this.wheels && this.wheels.length === 4; };
  P.popTyre = function (i, quiet) {
    if (!this.canPop()) return false; this.flat = this.flat || [0, 0, 0, 0]; if (this.flat[i]) return false;
    this.flat[i] = 1; this.flatN = this.flat.reduce((a, b) => a + b, 0);
    const w = this.wheels[i]; if (w) { w.steer.scale.y = 0.78; w.steer.position.y = w.y0 * 0.8; }
    if (!quiet) { const p = this.wheelWorld(i); Sound.burst(0.18, 1400, 0.8, 0.9, 'highpass', p[0], 0.4, p[2], 0.3); Sound.burst(1.1, 4200, 0.6, 0.22, 'highpass', p[0], 0.4, p[2], 0.2); Effects.dust(p[0], 0.3, p[2]); Effects.sparks(p[0], 0.4, p[2], 5);
      if (this.driver === 'player') HUD.toast(this.flatN > 1 ? this.flatN + ' tyres gone!' : 'Tyre blown!');
      else if (this.ai && this.ai.mode === 'traffic') { this.ai.mode = 'flee'; this.ai.cruise = 14; this.ai.panicT = 10; } }
    return true;
  };
  P.fixTyres = function () { if (!this.flat) return; this.flat = null; this.flatN = 0; for (const w of this.wheels) { w.steer.scale.y = 1; w.steer.position.y = w.y0; } };
  P.wheelWorld = function (i) { const w = this.wheels[i], s = w.steer.position, ch = Math.cos(this.h), sh = Math.sin(this.h); return [this.x + s.x * ch + s.z * sh, this.y + 0.3, this.z - s.x * sh + s.z * ch]; };
  // a bullet at hit point (world) — did it go into a tyre?
  P.popAt = function (hx, hy, hz) {
    if (!this.canPop()) return false; const ch = Math.cos(this.h), sh = Math.sin(this.h), dx = hx - this.x, dz = hz - this.z;
    const lx = dx * ch - dz * sh, lz = dx * sh + dz * ch, ly = hy - this.y; if (ly > this.wr * 2.4) return false;
    let best = -1, bd = 1e9; this.wheels.forEach((w, i) => { const p = w.steer.position; if (lx * p.x < 0) return; const d = Math.hypot(ly - p.y, lz - p.z) + Math.max(0, Math.abs(lx) - Math.abs(p.x) - 1.1); if (d < bd) { bd = d; best = i; } });
    return best >= 0 && bd < this.wr * 1.45 ? this.popTyre(best) : false;
  };
  const step = P.step;
  P.step = function (dt) {
    const n = this.flatN || 0; if (!n) return step.call(this, dt);
    if (this.driver !== 'player') this.throttle = Math.min(this.throttle, 0.45);
    step.call(this, dt);
    const f = this.flat, spd = this.speed; if (spd < 0.5) return;
    // pull toward the flat side, a front flat pulls hardest; wobble grows with speed
    const pull = (f[0] - f[1]) * 1.0 + (f[2] - f[3]) * 0.45, k = clamp(spd / 25, 0, 1.6);
    this.steer += pull * 0.06 * Math.min(1, spd / 8) * dt * 10;
    this.w += (pull * 1.2 * k + Math.sin(G.t * 17 + this.id) * 0.35 * k * n * 0.5) * dt;
    // rims have no grip: let the car slide wide, and the rolling drag kills top speed
    const sh = Math.sin(this.h), ch = Math.cos(this.h), vR = this.vx * -ch + this.vz * sh, slide = (f[2] + f[3]) * 0.6 + (f[0] + f[1]) * 0.25;
    this.vx += -ch * vR * slide * dt * 0.9; this.vz += sh * vR * slide * dt * 0.9;
    const drag = 1 - Math.min(0.5, n * 0.11 * dt * (spd > 8 ? 1 : 0.3)); this.vx *= drag; this.vz *= drag;
  };
  const update = P.update;
  P.update = function (dt) {
    const r = update.apply(this, arguments);
    if (this.flatN && this.speed > 6 && !this.exploded && G.frame % 3 === 0 && dist2(this.x, this.z, G.player.x, G.player.z) < 6400)
      this.flat.forEach((v, i) => { if (v) { const p = this.wheelWorld(i); Effects.sparks(p[0], 0.15, p[2], 2); } });
    if (this.flatN && this.driver === 'player' && this.speed > 4 && G.frame % 20 === 0) Sound.burst(0.12, 700, 1.5, 0.12, 'bandpass', this.x, 0.3, this.z, 0);
    return r;
  };
  const sync = P.sync;
  P.sync = function () { sync.call(this); if (this.flatN && !this.flipP && !this.flipR) { const f = this.flat; this.body.rotation.z -= ((f[0] + f[2]) - (f[1] + f[3])) * 0.035; this.body.rotation.x += ((f[0] + f[1]) - (f[2] + f[3])) * 0.025; } };
})();

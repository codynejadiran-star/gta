'use strict';
/* ================= Handling + exhaust add-on =================
   1) Grip: cars hold the road much better in normal driving — the sideways slide is soaked up and spins are
      calmed — but the moment you pull the handbrake (Space) the extra grip lets go, and it stays off while you
      hold the slide with throttle and steering, so you can still drift.
   2) Exhaust: smoke comes out of the actual tailpipes (twin pipes on sports cars), a faint wisp at idle, darker
      puffs when you floor it that drift back with the car, and pops/crackles with a flash on lift-off in fast cars.
   Self-contained: wraps Car methods if they exist, otherwise does nothing. */
(function () {
  if (typeof Car === 'undefined' || !Car.prototype || typeof Car.prototype.step !== 'function') return;
  const P = Car.prototype;
  const skip = (c) => c.exploded || c.kinematic || c.flatN || !c.def || c.def.hover || c.def.glider || c.def.ufo || c.def.boat;

  // ---------- grip ----------
  const step = P.step;
  P.step = function (dt) {
    const r = step.apply(this, arguments);
    try {
      if (skip(this)) return r;
      if ((this.y || 0) - World.groundY(this.x, this.z) > 0.35) return r;      // airborne: physics as normal
      const sh = Math.sin(this.h), ch = Math.cos(this.h), fx = sh, fz = ch, rx = -ch, rz = sh;
      const vF = this.vx * fx + this.vz * fz, vR = this.vx * rx + this.vz * rz, aR = Math.abs(vR);
      // drift intent: handbrake starts it; keep it alive while you hold a slide with throttle + steering
      if (this.handbrake && Math.abs(vF) > 6) this.driftT = 0.9;
      else if ((this.driftT || 0) > 0) { this.driftT -= dt; if (aR > 1.6 && this.throttle > 0.35 && Math.abs(this.steer || 0) > 0.05) this.driftT = Math.max(this.driftT, 0.35); }
      if ((this.driftT || 0) > 0 || this.handbrake) return r;
      const surf = World.onRoad(this.x, this.z) || World.groundY(this.x, this.z) > 0 ? 1 : 0.6, wet = 1 - (G.rainAmt || 0) * 0.3;
      const k = 3.2 * surf * wet * (aR < 4 ? 1 : 4 / aR);                        // strong when barely sliding, eases off in a big slide
      const nR = vR * (1 - Math.min(0.85, dt * k));
      this.vx = fx * vF + rx * nR; this.vz = fz * vF + rz * nR;
      if (aR > 2.5) this.w *= 1 - Math.min(0.3, dt * 0.9 * surf);              // calm an unwanted spin
    } catch (e) { }
    return r;
  };

  // ---------- exhaust ----------
  const pipes = (c) => {   // tailpipe positions in car space (x: right, z: forward), cached per car
    if (c._pipes) return c._pipes; const d = c.def, L = d.L || 4.4, W = d.W || 1.9, sport = d.sport || 0, big = /bus|truck|armored/.test(d.body || '');
    const z = -L / 2 - 0.05, y = big ? 0.55 : sport >= 2 ? 0.32 : 0.28;
    c._pipes = sport >= 2 ? [[W * 0.3, y, z], [-W * 0.3, y, z]] : sport >= 1 ? [[W * 0.26, y, z], [W * 0.18, y, z]] : [[W * 0.3, y, z]];
    if (sport >= 3) c._pipes.push([0.08, y + 0.05, z], [-0.08, y + 0.05, z]);
    return c._pipes;
  };
  const world = (c, p) => { const sh = Math.sin(c.h), ch = Math.cos(c.h); return [c.x + p[0] * ch + p[2] * sh, (c.y || 0) + p[1], c.z - p[0] * sh + p[2] * ch]; };
  const update = P.update;
  P.update = function (dt) {
    const r = update.apply(this, arguments);
    try {
      if (!this.driver || skip(this) || /ev|turbine|electric/.test(this.def.sound || '') || this.def.ev) return r;
      const Pl = G.player; if (!Pl || dist2(this.x, this.z, Pl.x, Pl.z) > 70 * 70) return r;
      const thr = Math.max(0, this.throttle || 0), spd = this.speed || 0, f = G.frame || 0, night = World.dayAmt != null ? 1 - World.dayAmt : 0;
      const vx = (this.vx || 0) * 0.3, vz = (this.vz || 0) * 0.3, back = [-Math.sin(this.h), -Math.cos(this.h)];
      // idle: a thin, pale wisp (easier to see on cold nights)
      if (thr < 0.2 && spd < 3 && f % 14 === 0) for (const p of pipes(this)) { const w = world(this, p), sh = 0.86 + Math.random() * 0.06;
        Effects.emit('smoke', w[0], w[1], w[2], back[0] * 0.5 + rand(-0.15, 0.15), rand(0.25, 0.5), back[1] * 0.5 + rand(-0.15, 0.15), rand(1.2, 1.8), 0.1, sh, sh, sh, 0.5 + night * 0.4, -0.02); }
      // on the throttle: darker, denser puffs that trail behind and spread
      if (thr > 0.55 && spd < 22 && f % 4 === 0) for (const p of pipes(this)) { const w = world(this, p), sh = 0.42 + Math.random() * 0.12, sz = 0.14 + thr * 0.1;
        Effects.emit('smoke', w[0], w[1], w[2], back[0] * (1.8 + spd * 0.05) + vx, rand(0.2, 0.6), back[1] * (1.8 + spd * 0.05) + vz, rand(0.6, 1.0), sz, sh, sh, sh * 1.02, 1.2, -0.05); }
      // lift-off pops and crackles on fast cars
      const lift = (this._thrPrev || 0) > 0.8 && thr < 0.2 && spd > 14 && (this.def.sport || 0) >= 2; this._thrPrev = thr;
      if (lift || (this._crackle || 0) > 0) {
        if (lift) this._crackle = 0.5 + Math.random() * 0.3; this._crackle -= dt;
        if (Math.random() < dt * 14) { const p = pipes(this)[Math.floor(Math.random() * pipes(this).length)], w = world(this, p);
          for (let k = 0; k < 5; k++) Effects.emit('spark', w[0], w[1], w[2], back[0] * rand(2, 5), rand(-0.3, 0.6), back[1] * rand(2, 5), rand(0.06, 0.14), 0.16, 1, rand(0.45, 0.75), 0.15, 0, 0);
          Effects.emit('smoke', w[0], w[1], w[2], back[0] * 2, 0.3, back[1] * 2, 0.4, 0.12, 0.3, 0.3, 0.3, 1, 0);
          Sound.burst(0.035 + Math.random() * 0.03, 900 + Math.random() * 1400, 1.6, this.driver === 'player' ? 0.55 : 0.3, 'bandpass', w[0], w[1], w[2], 0); }
      }
    } catch (e) { }
    return r;
  };
})();

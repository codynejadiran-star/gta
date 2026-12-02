'use strict';
/* ================= Thruster pack (Ampere Skyline): B jump · Shift boost · in the air W/S flip, A/D spin, ←/→ barrel roll ================= */
const Thrusters = {
  fuel: 1, cool: 0, air: false, spinP: 0, spinY: 0, spinR: 0, dbl: false,
  car() { const P = G.player, c = P && P.inCar; return c && c.def.thrusters && c.driver === 'player' && !c.exploded ? c : null; },
  fire(f, on, k = 1) { if (!f) return; f.visible = on; if (on) { f.scale.set(1, 0.7 + k * 0.5 + Math.random() * 0.35, 1); } },
  flames(c, on, k = 1) { const T = c.thrusters || []; T.forEach(f => this.fire(f, on, k)); if (T.plate) T.plate.rotation.x = lerp(T.plate.rotation.x, on ? 1.5 : 0, 0.3); },
  rcs(c, s) { const T = c.thrusters || {}; (T.bottom || []).forEach(f => this.fire(f, s.lift > 0, s.lift)); (T.left || []).forEach(f => this.fire(f, s.right > 0, 1)); (T.right || []).forEach(f => this.fire(f, s.left > 0, 1)); this.fire(T.nose, s.noseUp > 0, 1); this.fire(T.tail, s.noseDown > 0, 1); },
  update(dt) {
    const c = this.car(), hud = $('thrustHud');
    if (!c) { if (hud) hud.style.display = 'none'; if (this.air) this.reset(); if (this._last && this._last.thrusters) { this.flames(this._last, false); this.rcs(this._last, {}); } return; }
    this._last = c; hud.style.display = 'block';
    const gy = World.groundY(c.x, c.z), grounded = c.y - gy < 0.12 && c.vy <= 0.5, fx = Math.sin(c.h), fz = Math.cos(c.h);
    this.cool = Math.max(0, this.cool - dt); let firing = false, k = 0; const rcs = { lift: 0, left: 0, right: 0, noseUp: 0, noseDown: 0 };
    if (Input.hit('KeyB')) {
      if (grounded && this.cool <= 0 && this.fuel > 0.2) {   // jump: belly jets + main thruster
        this.fuel -= 0.2; this.cool = 0.5; c.vy = 11 + Math.min(4, c.speed * 0.05); c.vx += fx * 3; c.vz += fz * 3; firing = true; k = 1.2; rcs.lift = 1.4; this.dbl = false; this._liftT = 0.35;
        Sound.tone(70, 0.5, 0.22, 'sawtooth', 0.35); Effects.smoke(c.x, 0.3, c.z, 1.6, 1.6);
      } else if (!grounded && !this.dbl && this.fuel > 0.3) {   // double jump: a bigger blast from every belly jet
        this.dbl = true; this.fuel -= 0.3; c.vy = Math.max(c.vy, 0) + 14; if (this.vel) { this.vel[0] += fx * 4; this.vel[1] += fz * 4; } rcs.lift = 2; this._liftT = 0.5; firing = true; k = 1.6;
        Sound.tone(55, 0.6, 0.3, 'sawtooth', 0.3); Sound.tone(110, 0.4, 0.15, 'square'); HUD.combo('DOUBLE JUMP', '#5ce1ff');
      }
    }
    if ((Input.down('ShiftLeft') || Input.down('ShiftRight')) && this.fuel > 0.01) {
      this.fuel = Math.max(0, this.fuel - dt * 0.2); c.vx += fx * 26 * dt; c.vz += fz * 26 * dt; if (!grounded) { c.vy += 4.5 * dt; if (this.vel) { this.vel[0] += fx * 26 * dt; this.vel[1] += fz * 26 * dt; } }
      firing = true; k = Math.max(k, 1); if (G.frame % 6 === 0) Sound.tone(90 + Math.random() * 20, 0.12, 0.05, 'sawtooth');
    }
    if (!firing) this.fuel = Math.min(1, this.fuel + dt * (grounded ? 0.18 : 0.04));
    this.flames(c, firing || this._flameT > 0, k || 0.7); this._flameT = firing ? 0.15 : Math.max(0, (this._flameT || 0) - dt);
    if (this._liftT > 0) { this._liftT -= dt; rcs.lift = Math.max(rcs.lift, 1); }
    if (!grounded) {
      if (!this.air) { this.air = true; this.spinP = this.spinY = this.spinR = 0; this.rateP = this.rateR = this.rateY = 0; this.airT = 0; this.vel = [c.vx, c.vz]; }
      this.airT += dt;
      if (!(Input.down('ShiftLeft') || Input.down('ShiftRight'))) { c.vx = this.vel[0]; c.vz = this.vel[1]; } else this.vel = [c.vx, c.vz];
      c.w = 0; c.steer = 0;
      const inP = (Input.down('ArrowDown') ? 1 : 0) - (Input.down('ArrowUp') ? 1 : 0), inR = (Input.down('ArrowRight') ? 1 : 0) - (Input.down('ArrowLeft') ? 1 : 0), inY = (Input.down('KeyA') ? 1 : 0) - (Input.down('KeyD') ? 1 : 0);
      // smoother, slower rotation that eases in and out
      this.rateP = lerp(this.rateP, inP * 3.9, Math.min(1, dt * 4)); this.rateR = lerp(this.rateR, inR * 3.9, Math.min(1, dt * 4)); this.rateY = lerp(this.rateY, inY * 2.6, Math.min(1, dt * 4));
      this.spinP += this.rateP * dt; this.spinR += this.rateR * dt; this.spinY += this.rateY * dt; c.h += this.rateY * dt;
      // attitude jets: with no input they always level the car out (toward the nearest wheels-down angle)
      const near = (a) => Math.round(a / TAU) * TAU, hAbove = c.y - gy, assist = c.vy < 0 && hAbove < 6 ? 6 : 2.2;
      if (!inP) { const d = near(this.spinP) - this.spinP; if (Math.abs(d) < 1.6) { this.spinP += d * Math.min(1, dt * assist); if (Math.abs(d) > 0.05) { if (d > 0) rcs.noseUp = 1; else rcs.noseDown = 1; } } }
      if (!inR) { const d = near(this.spinR) - this.spinR; if (Math.abs(d) < 1.6) { this.spinR += d * Math.min(1, dt * assist); if (Math.abs(d) > 0.05) { if (d > 0) rcs.left = 1; else rcs.right = 1; } } }
      if (inR > 0) rcs.right = 1; if (inR < 0) rcs.left = 1; if (inY) { if (inY > 0) rcs.right = 1; else rcs.left = 1; } if (inP > 0) rcs.noseUp = 1; if (inP < 0) rcs.noseDown = 1;
      c.flipP = this.spinP; c.flipR = this.spinR;
    } else if (this.air) this.land(c);
    this.rcs(c, rcs);
    $('thrustFill').style.width = (this.fuel * 100).toFixed(0) + '%';
  },
  land(c) {
    const wrap = (a) => { a = a % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
    const offP = Math.abs(wrap(this.spinP)), offR = Math.abs(wrap(this.spinR));
    const flips = Math.round(Math.abs(this.spinP) / TAU), rolls = Math.round(Math.abs(this.spinR) / TAU), spins = Math.round(Math.abs(this.spinY) / Math.PI);
    const clean = offP < 1.0 && offR < 1.0;   // more forgiving landings
    if (!clean) { c.damage(c.maxHp * 0.15, null); c.vx *= 0.35; c.vz *= 0.35; c.vy = 3; Sound.crash(c.x, c.y, c.z, 14); HUD.combo('CRASH LANDING', '#ff6b6b'); Effects.smoke(c.x, 0.5, c.z, 1.5, 1.5); }
    else if ((flips || rolls || spins >= 2) && this.airT > 0.6) {
      const names = []; if (flips) names.push((flips > 1 ? flips + 'x ' : '') + (this.spinP < 0 ? 'FRONT FLIP' : 'BACKFLIP')); if (rolls) names.push((rolls > 1 ? rolls + 'x ' : '') + 'BARREL ROLL'); if (spins >= 2) names.push(spins * 180 + '°'); if (this.dbl) names.push('DOUBLE JUMP');
      const pay = Math.round((flips * 1500 + rolls * 1200 + Math.floor(spins / 2) * 600) * (1 + this.airT * 0.2) * (this.dbl ? 1.3 : 1)); Player.addCash(pay); Activities.addXP(Math.round(pay / 20), 'stunt');
      HUD.combo(names.join(' + ') + '  +' + fmtMoney(pay), '#5ce1ff'); Sound.pass();
    } else if (this.airT > 1.4) { const pay = Math.round(this.airT * 250); Player.addCash(pay); HUD.combo('BIG AIR ' + this.airT.toFixed(1) + 's  +' + fmtMoney(pay), '#5ce1ff'); }
    this.reset(c);
  },
  reset(c) { this.air = false; this.dbl = false; this.spinP = this.spinR = this.spinY = 0; this.rateP = this.rateR = this.rateY = 0; c = c || this._last || this.car(); if (c) { c.flipP = 0; c.flipR = 0; c.sync && c.sync(); } }
};

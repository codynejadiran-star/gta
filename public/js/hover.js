'use strict';
/* ================= Flying car: the Halcyon Aerovane (X to switch between road and flight) ================= */
const Hover = {
  flying: false, k: 0, alt: 0,
  car() { const P = G.player, c = P && P.inCar; return c && c.def.hover && c.driver === 'player' && !c.exploded ? c : null; },
  // wheels fold flat and the hub rings glow
  fold(c, k) {
    if (!c.hoverRings) { const T = THREE; c.hoverRings = (c.wheels || []).map(w => { const ring = new T.Mesh(new T.RingGeometry((c.wr || 0.36) * 0.5, (c.wr || 0.36) * 1.08, 24), new T.MeshBasicMaterial({ color: c.def.glow || 0x47fff0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); ring.rotation.y = Math.PI / 2; ring.visible = false; w.steer.add(ring); return ring; }); }
    (c.wheels || []).forEach((w, i) => { const side = Math.sign(w.steer.position.x) || 1; w.steer.rotation.z = side * k * Math.PI / 2; w.steer.position.y = (w.y0 = w.y0 ?? w.steer.position.y) + k * 0.12; });
    (c.hoverRings || []).forEach(r => { r.visible = k > 0.05; r.material.opacity = k * (0.6 + Math.random() * 0.2); });
  },
  update(dt) {
    const c = this.car(), hud = $('hoverHud');
    if (!c) { if (hud) hud.style.display = 'none'; if (this.flying && this._c) { this.land(this._c, true); } return; }
    this._c = c; hud.style.display = 'block';
    const gy = World.groundY(c.x, c.z), K = Input;
    if (K.hit('KeyX')) { if (!this.flying) { this.flying = true; this.alt = Math.max(0.6, c.y - gy); this.vy = 4; this.vel = [c.vx, c.vz]; Sound.tone(220, 0.5, 0.1, 'sine', 0.3); HUD.toast('Flight mode · Space up · Shift down · W/S forward/back · A/D turn · X to land'); }
      else if (this.alt < 2.5) this.land(c); else HUD.toast('Get lower to land (hold Shift)'); }
    this.k = lerp(this.k, this.flying ? 1 : 0, Math.min(1, dt * 3)); this.fold(c, this.k);
    $('hoverAlt').textContent = this.flying ? 'ALT ' + Math.round(this.alt) + ' m · ' + Math.round(Math.hypot(c.vx, c.vz) * 3.6) + ' km/h' : 'ROAD MODE · press X to fly';
    if (!this.flying) return;
    // flight model: hover craft — thrust along the nose, lift on Space/Shift, gentle drag, auto-hover
    const fx = Math.sin(c.h), fz = Math.cos(c.h), thr = (K.down('KeyW') ? 1 : 0) - (K.down('KeyS') ? 1 : 0), turn = (K.down('KeyA') ? 1 : 0) - (K.down('KeyD') ? 1 : 0), lift = (K.down('Space') ? 1 : 0) - (K.down('ShiftLeft') || K.down('ShiftRight') ? 1 : 0);
    let [vx, vz] = this.vel; vx += fx * thr * 22 * dt; vz += fz * thr * 22 * dt; const drag = Math.pow(0.55, dt); vx *= drag; vz *= drag;
    const sp = Math.hypot(vx, vz), max = 62; if (sp > max) { vx *= max / sp; vz *= max / sp; }
    this.vy = lerp(this.vy, lift * 14, Math.min(1, dt * 3));
    c.h += turn * dt * (1.6 - Math.min(0.8, sp / 80));
    let nx = c.x + vx * dt, nz = c.z + vz * dt, alt = Math.max(0, Math.min(300, this.alt + this.vy * dt));
    // buildings: slide along them like walls at your altitude
    const r = World.collideCircle(nx, nz, c.def.W * 0.6, gy + alt + 0.4); if (r.hit) { if (Math.hypot(vx, vz) > 25) { c.damage(c.maxHp * 0.06, null); Sound.crash(nx, gy + alt, nz, 8); } nx = r.x; nz = r.z; vx *= 0.4; vz *= 0.4; }
    this.vel = [vx, vz]; this.alt = alt;
    c.x = nx; c.z = nz; c.vx = vx; c.vz = vz; c.vy = 0; c.w = 0; c.steer = 0; c.y = World.groundY(c.x, c.z) + alt;
    // lean into movement
    c.flipP = lerp(c.flipP || 0, -thr * 0.18, Math.min(1, dt * 4)) + Math.sin(G.t * 2.2) * 0.008; c.flipR = lerp(c.flipR || 0, -turn * 0.22, Math.min(1, dt * 4));
    c.sync();
    Sound.setEngine(true, 0.5 + Math.min(0.8, sp / 70) + Math.abs(this.vy) / 40, 0.5 + Math.abs(thr) * 0.4, { sound: 'turbine' }); Sound.setRoad(0);
    if (alt < 0.05 && lift < 0 && sp < 4) this.land(c);
    if (World.inWater(c.x, c.z) && alt < 0.3) this.alt = 0.6;   // skims over water instead of sinking
  },
  land(c, silent) {
    this.flying = false; this.alt = 0; if (!c) return; c.flipP = 0; c.flipR = 0; c.vy = -1; c.sync(); if (!silent) { HUD.toast('Road mode'); Sound.tone(160, 0.3, 0.08, 'sine'); }
    if (silent) { this.k = 0; this.fold(c, 0); }
  },
  canExit() { const c = this.car(); return !(this.flying && c && c.y - World.groundY(c.x, c.z) > 1.5); }
};

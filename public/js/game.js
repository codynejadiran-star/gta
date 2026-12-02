'use strict';
/* ================= Player, camera, interactions, main loop ================= */
const Markers = {
  list: [],
  add(x, z, color = 0xf1c40f, opts = {}) {
    const T = THREE, r = opts.r || 1.4, g = new T.Group();
    const cyl = new T.Mesh(new T.CylinderGeometry(r, r, opts.h || 1.4, 28, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false }));
    cyl.position.y = (opts.h || 1.4) / 2; g.add(cyl);
    const ring = new T.Mesh(new T.RingGeometry(r * 0.85, r, 32), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    let arrow = null; if (opts.arrow !== false) { arrow = new T.Mesh(new T.ConeGeometry(0.35, 0.7, 4), new T.MeshBasicMaterial({ color })); arrow.rotation.x = Math.PI; arrow.position.y = 3.2; g.add(arrow); }
    g.position.set(x, World.groundY(x, z), z); G.scene.add(g);
    const m = { g, x, z, r, arrow, color, t: Math.random() * 6, label: opts.label, blip: opts.blip !== false, follow: opts.follow };
    this.list.push(m); return m;
  },
  remove(m) { if (!m) return; G.scene.remove(m.g); const i = this.list.indexOf(m); if (i >= 0) this.list.splice(i, 1); },
  update(dt) {
    for (const m of this.list) {
      m.t += dt; if (m.follow) { m.x = m.follow.x; m.z = m.follow.z; m.g.position.set(m.x, (m.follow.y || 0) + (m.follow.def ? m.follow.def.H + 0.5 : 0), m.z); m.g.children[0].visible = m.g.children[1].visible = false; }
      if (m.arrow) { m.arrow.position.y = 3.2 + Math.sin(m.t * 3) * 0.25; m.arrow.rotation.y += dt * 2; }
      m.g.visible = dist2(m.x, m.z, G.cam.x, G.cam.z) < 260 * 260;
    }
  },
  inside(m, x, z) { return m && dist2(m.x, m.z, x, z) < m.r * m.r; }
};

const Player = {
  alias: 'Halcyon-' + (1000 + Math.floor(Math.random() * 9000)),   // what other players see; your real name stays on your own screen
  pub() { return this.alias; },
  cash: 0, owned: { fists: true }, ammo: {}, mag: {}, cur: 'fists', reloadT: 0, fireCd: 0, spin: 0, fireHold: 0,
  sprinting: false, aiming: false, scoped: false, grounded: true, vxm: 0, vzm: 0, sirenOn: false, inCover: false,
  ownedCars: [], props: [], name: 'Player', look: null, deadT: 0, lastCarjack: 0, stamina: 100, tired: false, kick: 0, lock: null, lockT: 0, lockScan: 0, vm: null, vmId: null,
  buildViewmodel() {
    const T = THREE; if (!this.vm) { this.vm = new T.Group(); G.camera.add(this.vm); }
    const vm = this.vm; for (let i = (vm.children.length | 0) - 1; i >= 0; i--) vm.remove(vm.children[i]);
    const w = this.w, C = G.player.H.C; this.vmId = w.id + JSON.stringify(this.look);
    const b = (sx, sy, sz, x, y, z, col, p = vm) => { const m = new T.Mesh(UNIT_BOX, lam(col)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); p.add(m); return m; };
    const arm = (side, x, y, z, rx, ry) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); vm.add(g); b(0.09, 0.09, 0.42, 0, 0, 0.12, C.sleeve, g); b(0.085, 0.085, 0.14, 0, 0, -0.14, C.skin, g); return g; };
    if (w.type === 'melee' || w.type === 'throw') {
      arm(1, 0.24, -0.26, -0.42, 0.15, 0.12); arm(-1, -0.24, -0.26, -0.42, 0.15, -0.12);
      if (w.id !== 'fists') { const g = makeGunMesh(w); g.position.set(0.24, -0.24, -0.58); g.rotation.set(w.id === 'bat' ? 2.4 : 1.4, 0, 0); vm.add(g); }
    } else {
      const g = makeGunMesh(w); g.rotation.y = Math.PI; g.position.set(0.17, -0.2, -0.42); vm.add(g);
      arm(1, 0.2, -0.29, -0.3, 0.12, 0.05);
      if (w.cat >= 2) arm(-1, 0.02, -0.26, -0.55, 0.25, -0.5); else arm(-1, 0.1, -0.3, -0.34, 0.15, -0.35);
    }
  },
  updateViewmodel(dt) {
    const show = G.fp && G.player.alive && !G.player.inCar && !this.scoped && !G.player.ragdoll && G.mode === 'play';
    if (!show) { if (this.vm) this.vm.visible = false; return; }
    if (!this.vm || this.vmId !== this.w.id + JSON.stringify(this.look)) this.buildViewmodel();
    const sp = Math.hypot(this.vxm, this.vzm), ph = G.player.H.phase; this.kick = Math.max(0, this.kick - dt * 9);
    const vm = this.vm; vm.visible = true;
    vm.position.set(Math.sin(ph) * 0.012 * sp * 0.3 + (this.aiming ? -0.12 : 0) - Input.mouse.dx * 0.0004, -Math.abs(Math.cos(ph)) * 0.012 * sp * 0.3 + (this.aiming ? 0.06 : 0), this.kick * 0.07);
    vm.rotation.set(this.kick * 0.12 + G.player.punchT * -0.6, 0, 0);
  },
  updateLock(dt) {
    const P = G.player;
    if (this.aiming && !P.inCar && this.w.type === 'gun' && G.frame % 6 === 0 && G.russel && G.russel.alive) { const C = G.cam, p = G.russel, dx = p.x - C.x, dy = p.y + 1.2 - C.y, dz = p.z - C.z, d = Math.hypot(dx, dy, dz); if (d < 25 && (dx * C.lx + dy * C.ly + dz * C.lz) / d > 0.985) Bus.emit('invulnHit', p, 'aim'); }
    if (this.aiming && !P.inCar && this.w.type === 'gun' && G.frame % 6 === 0) { const C = G.cam; for (const p of Peds.list) { if (p.type !== 'civ' || !p.alive || p.ragdoll || p.state === 'flee' || p.inSeq) continue; const dx = p.x - C.x, dy = p.y + 1.2 - C.y, dz = p.z - C.z, d = Math.hypot(dx, dy, dz); if (d > 22) continue; if ((dx * C.lx + dy * C.ly + dz * C.lz) / d > 0.985) p.handsUpT = 2.5; } } if (!this.aiming || !G.aimAssist || P.inCar || this.scoped || this.w.type === 'melee' || this.w.type === 'throw') { this.lock = null; return; }
    const C = G.cam;
    if (this.lock && (!this.lock.alive || this.lock.removed || this.lock.ragdoll || dist2(this.lock.x, this.lock.z, P.x, P.z) > 85 * 85)) { this.lock = null; this.lockScan = 0.25; }
    this.lockScan -= dt;
    if (!this.lock && this.lockScan <= 0) {
      this.lockScan = 0.12; let best = null, bs = 1e9;
      for (const p of Peds.list) {
        if (!p.alive || p.ragdoll || p.inCar || p.type === 'russel') continue;
        const dx = p.x - C.x, dy = p.y + 1.25 - C.y, dz = p.z - C.z, d = Math.hypot(dx, dy, dz); if (d > 75 || d < 1) continue;
        const dot = (dx * C.lx + dy * C.ly + dz * C.lz) / d; const ang = Math.acos(clamp(dot, -1, 1));
        const threat = p.hostile || p.type === 'cop' && Wanted.level || p.state === 'attack';
        if (ang > (threat ? 0.38 : 0.24)) continue;
        const sc = ang + d / 300 - (threat ? 0.1 : 0); if (sc < bs && World.losClear(C.x, C.y, C.z, p.x, p.y + 1.3, p.z)) { bs = sc; best = p; }
      }
      if (best) { this.lock = best; this.lockT = 0; }
    }
    if (this.lock) {
      this.lockT += dt; const p = this.lock;
      const dx = p.x - P.x, dz = p.z - P.z, dy = p.y + 1.3 - (P.y + 1.55);
      const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz)) + 0.03;
      const k = Math.min(1, dt * (this.lockT < 0.25 ? 16 : 7));
      Cam.yaw += angDiff(Cam.yaw, yaw) * k; Cam.pitch += (pitch - Cam.pitch) * k;
    }
  },
  spawn(look, x, z, h) {
    if (G.player) { G.player.remove(); }
    this.look = look;
    const P = new Ped({ type: 'player', look, x, z, h, hp: 100 });
    P.hit = (dmg, sx, sz, src) => Combat.damagePlayer(dmg, sx, sz, src);
    P.die = (src) => Player.die(src);
    P.alive = true; P.lastDamage = -99; P.armor = P.armor || 0;
    G.player = P; this.updateHeld();
  },
  rebuildModel(look) { const P = G.player; this.look = look; G.scene.remove(P.H.root); P.look = look; P.H = makeHuman(look); G.scene.add(P.H.root); P.H.gunId = undefined; this.updateHeld(); P.sync(); },
  get w() { return WPN[this.cur]; },
  updateHeld() { const P = G.player; if (P) setHeldWeapon(P.H, this.cur === 'fists' ? null : this.w); },
  addCash(n) { this.cash = Math.max(0, this.cash + n); HUD.cashPulse(n); if (n > 0) Sound.cash(); },
  giveWeapon(id, rounds) {
    const w = WPN[id]; if (!w) return;
    const first = !this.owned[id]; this.owned[id] = true;
    if (w.type === 'gun' || w.type === 'rocket') {
      if (first) { this.mag[id] = Math.min(w.mag, rounds); rounds -= this.mag[id]; this.ammo[id] = 0; }
      this.ammo[id] = clamp((this.ammo[id] || 0) + rounds, 0, w.maxAmmo);
    } else if (w.type === 'throw') this.ammo[id] = clamp((this.ammo[id] || 0) + rounds, 0, w.maxAmmo);
    if (first && this.cur === 'fists' && w.type !== 'melee') this.equip(id);
  },
  hasAmmo(id) { const w = WPN[id]; if (w.type === 'melee') return true; if (w.type === 'throw') return (this.ammo[id] || 0) > 0; return (this.mag[id] || 0) + (this.ammo[id] || 0) > 0; },
  equip(id) { if (!this.owned[id]) return; if (this.cur !== id) { this.cur = id; this.reloadT = 0; this.spin = 0; this.updateHeld(); HUD.weaponChanged(); } },
  ownedList() { return WEAPONS.filter(w => this.owned[w.id]); },
  cycle(dir) { const l = this.ownedList().filter(w => this.hasAmmo(w.id)); if (!l.length) return; let i = l.findIndex(w => w.id === this.cur); i = mod(i + dir, l.length); this.equip(l[i].id); },
  spreadMul() { const P = G.player; const mv = Math.hypot(this.vxm, this.vzm); return (this.aiming ? 0.3 : 0.75) * (1 + mv * 0.06) * (P.inCar ? 1.3 : 1) * (this.scoped ? 0.05 : 1) * (this.lock ? 0.8 : 1); },
  reload() { const w = this.w; if (w.type !== 'gun' && w.type !== 'rocket') return; if (this.reloadT > 0 || (this.mag[w.id] || 0) >= w.mag || !(this.ammo[w.id] > 0)) return; this.reloadT = w.type === 'rocket' ? 1.6 : w.cat === 6 ? 2.6 : w.cat === 4 ? 1.9 : 1.4; Sound.tone(300, 0.08, 0.12, 'square'); },
  finishReload() { const w = this.w; const need = w.mag - (this.mag[w.id] || 0); const n = Math.min(need, this.ammo[w.id] || 0); this.mag[w.id] = (this.mag[w.id] || 0) + n; this.ammo[w.id] -= n; Sound.tone(520, 0.06, 0.12, 'square'); },
  aimPoint(range) {
    const C = G.cam;
    if (this.lock && this.lock.alive) { const p = this.lock; return [p.x + p.vx * 0.05, p.y + 1.25, p.z + p.vz * 0.05, { obj: p, kind: 'ped' }]; } const tw = World.raycast(C.x, C.y, C.z, C.lx, C.ly, C.lz, range);
    const he = Combat.rayEntities(C.x, C.y, C.z, C.lx, C.ly, C.lz, Math.min(tw, range), G.player.inCar || G.player);
    let t = Math.min(tw, range); if (he.obj && he.t < t) t = he.t;
    const minT = Cam.dist + 1.0; if (t < minT) t = minT;
    return [C.x + C.lx * t, C.y + C.ly * t, C.z + C.lz * t, he];
  },
  muzzle() { const P = G.player; const f = [Math.sin(P.h), Math.cos(P.h)]; return [P.x + f[0] * 0.6 - f[1] * 0.22, P.y + 1.42, P.z + f[1] * 0.6 + f[0] * 0.22]; },
  tryFire(dt, fromCar) {
    const w = this.w, P = G.player;
    this.fireCd -= dt;
    if (w.type === 'gun' || w.type === 'rocket') {
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.finishReload(); return; }
      if (Input.hit('KeyR')) this.reload();
      const want = w.auto ? Input.mouse.left : Input.mouse.leftPressed;
      if (w.spin) this.spin = clamp(this.spin + (Input.mouse.left || Input.mouse.right ? dt : -dt) * 2.5, 0, 1);
      if (want && this.fireCd <= 0 && (!w.spin || this.spin >= 1)) {
        if ((this.mag[w.id] || 0) <= 0) { if (this.ammo[w.id] > 0) this.reload(); else { Sound.tone(200, 0.04, 0.1, 'square'); this.fireCd = 0.3; } return; }
        const [tx, ty, tz] = this.aimPoint(w.range || 300);
        let o;
        if (fromCar) { const c = P.inCar; const sh = Math.sin(c.h), ch = Math.cos(c.h); o = [c.x + ch * (c.def.W / 2 + 0.2) + sh * 0.3, c.y + c.def.H * 0.75, c.z - sh * (c.def.W / 2 + 0.2) + ch * 0.3]; }
        else if (this.scoped) o = [G.cam.x, G.cam.y, G.cam.z];
        else if (G.fp) { const C = G.cam, rx = -Math.cos(Cam.yaw), rz = Math.sin(Cam.yaw); o = [C.x + C.lx * 0.6 + rx * 0.17, C.y - 0.16 + C.ly * 0.6, C.z + C.lz * 0.6 + rz * 0.17]; }
        else o = this.muzzle();
        if (w.type === 'rocket') {
          const dx = tx - o[0], dy = ty - o[1], dz = tz - o[2], d = Math.hypot(dx, dy, dz) || 1;
          Combat.launch('rocket', w, o[0], o[1], o[2], dx / d * 55, dy / d * 55, dz / d * 55, 'player'); Sound.shot(w, o[0], o[1], o[2]); Effects.muzzle(o[0], o[1], o[2]);
          Peds.alarm(o[0], o[2], 50); Wanted.crime('gunfire', o[0], o[2]);
        } else Combat.fire(P, w, o[0], o[1], o[2], tx, ty, tz, true);
        if (!Admin.infAmmo) this.mag[w.id]--; this.fireCd = 1 / w.rate; this.kick = 1; this.fireHold = 0.8;
        Cam.pitch -= w.recoil * (this.aiming ? 0.4 : 0.7); Cam.yaw += rand(-1, 1) * w.recoil * 0.15;
        if (this.mag[w.id] <= 0 && this.ammo[w.id] > 0) this.reload();
      }
    } else if (w.type === 'melee' && !fromCar) {
      if (Input.mouse.leftPressed && this.fireCd <= 0) { P.punchT = 1; this.fireCd = 1 / w.rate; this.fireHold = 0.4; setTimeout(() => Combat.melee(P, w, true), 120); }
    } else if (w.type === 'throw') {
      if (Input.mouse.leftPressed && this.fireCd <= 0 && this.ammo[w.id] > 0) {
        const C = G.cam; const o = fromCar ? [P.inCar.x, P.inCar.y + 1.8, P.inCar.z] : [P.x, P.y + 1.7, P.z];
        const sp = Input.mouse.right ? 18 : 13;
        Combat.launch('grenade', w, o[0], o[1], o[2], C.lx * sp + (P.inCar ? P.inCar.vx : this.vxm), C.ly * sp + 5, C.lz * sp + (P.inCar ? P.inCar.vz : this.vzm), 'player');
        if (!Admin.infAmmo) this.ammo[w.id]--; this.fireCd = 1 / w.rate; P.punchT = 1; this.fireHold = 0.5;
        if (!this.ammo[w.id]) setTimeout(() => this.cycle(1), 300);
      }
    }
    if (Input.hit('KeyG')) { const n = Combat.detonateSticky(); if (n) Sound.tone(1400, 0.08, 0.1, 'square'); }
  },
  update(dt) {
    const P = G.player; if (!P) return;
    this.fireHold = Math.max(0, this.fireHold - dt); P.punchT = Math.max(0, P.punchT - dt * 3);
    if (!P.alive) { this.deadT += dt / Math.max(G.timeScale, 0.1); if (this.deadT > 5) this.respawn(this.deathKind); return; }
    if (P.hp < 50 && G.t - P.lastDamage > 6) P.hp = Math.min(50, P.hp + dt * 2.5);
    if (this.seq) { if (this.seq.done && !P.inCar) this.seq = null; else { Sound.setEngine(false, 0, 0); return; } }
    if (Input.hit('KeyJ') && !HUD.modalOpen && P.alive) { Missions.talk(true); return; }
    if (Input.hit('KeyV')) { G.fp = !G.fp; HUD.toast(G.fp ? 'First-person view' : 'Third-person view'); if (P.inCar) P.inCar.buildInterior(); }
    if ((Input.hit('KeyF') || Input.hit('Enter')) && Airport.near() && !P.ragdoll) { Flight.enter(); return; }
    if (Input.hit('KeyF') || Input.hit('Enter')) { if (P.inCar && !Hover.canExit()) HUD.toast('Land first — hold Shift to descend, X to switch to road mode'); else if (P.inCar) this.exitCar(false); else if (!P.ragdoll) this.enterNearestCar(); }
    if (P.inCar) this.updateCar(dt); else this.updateFoot(dt);
    this.updateLock(dt); this.updateViewmodel(dt);
    if (!HUD.wheelOpen) { if (Input.mouse.wheel) this.cycle(Input.mouse.wheel > 0 ? 1 : -1); for (let k = 1; k <= 8; k++) if (Input.hit('Digit' + k)) HUD.quickCat(k - 1); }
  },
  updateFoot(dt) {
    const P = G.player;
    if (P.ragdoll) { P.knockT -= dt; if (P.knockT <= 0 && P.ragdoll.speed() < 1.2) P.getUp(); Sound.setEngine(false, 0, 0); return; }
    const K = Input; let fw = (K.down('KeyW') || K.down('ArrowUp') ? 1 : 0) - (K.down('KeyS') || K.down('ArrowDown') ? 1 : 0), rt = (K.down('KeyD') || K.down('ArrowRight') ? 1 : 0) - (K.down('KeyA') || K.down('ArrowLeft') ? 1 : 0);
    const yaw = Cam.yaw, f = [Math.sin(yaw), Math.cos(yaw)], r = [-f[1], f[0]];
    let wx = f[0] * fw + r[0] * rt, wz = f[1] * fw + r[1] * rt; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
    const w = this.w;
    this.aiming = (K.mouse.right && w.type !== 'melee') && !HUD.wheelOpen;
    this.scoped = this.aiming && !!w.scope;
    this.sprinting = K.down('ShiftLeft') && !this.aiming && wl > 0 && !this.tired;
    if (this.sprinting && !Admin.speed) { this.stamina -= dt * 11; if (this.stamina <= 0) { this.stamina = 0; this.tired = true; } } else { this.stamina = Math.min(100, this.stamina + dt * (wl > 0 ? 9 : 18)); if (this.tired && this.stamina > 30) this.tired = false; }
    const walk = K.down('AltLeft') || K.down('KeyC');
    const speed = (this.aiming ? 2.3 : this.sprinting ? 7.4 : walk ? 1.6 : 4.4) * (Admin.speed ? 2.4 : 1);
    const acc = this.grounded ? 12 : 2;
    this.vxm = lerp(this.vxm, wx * speed, Math.min(1, dt * acc)); this.vzm = lerp(this.vzm, wz * speed, Math.min(1, dt * acc));
    const facing = this.aiming || this.fireHold > 0 || (w.type !== 'melee' && K.mouse.left);
    if (G.fp) P.h = yaw;
    else if (facing) P.h += angDiff(P.h, yaw) * Math.min(1, dt * 18);
    else if (wl > 0) P.h += angDiff(P.h, Math.atan2(wx, wz)) * Math.min(1, dt * 10);
    const phonkFly = PhonkSuit.on && PhonkSuit.move(dt, wx, wz, this);
    if (!phonkFly) { if (K.hit('Space') && this.grounded) { P.vy = Admin.jump ? 17 : 5.4; this.grounded = false; } P.vy -= 16 * dt; }
    P.y += P.vy * dt;
    P.x += (this.vxm + P.vx) * dt; P.z += (this.vzm + P.vz) * dt; P.vx *= 0.85; P.vz *= 0.85;
    const res = World.collideCircle(P.x, P.z, 0.35, P.y, P.col); P.x = res.x; P.z = res.z;
    for (const c of Vehicles.list) { // stand clear of car bodies
      if (Math.abs(c.x - P.x) > 7 || Math.abs(c.z - P.z) > 7) continue;
      const [lx, lz] = c.toLocal(P.x, P.z); const hw = c.def.W / 2 + 0.35, hl = c.def.L / 2 + 0.35;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        if (P.y > c.y + c.def.H - 0.4) { // on the roof
          if (P.y < c.y + c.def.H) { P.y = c.y + c.def.H; P.vy = Math.max(0, P.vy); this.grounded = true; } continue;
        }
        const ch = Math.cos(c.h), sh = Math.sin(c.h); let nlx = lx, nlz = lz;
        if (hw - Math.abs(lx) < hl - Math.abs(lz)) nlx = Math.sign(lx || 1) * hw; else nlz = Math.sign(lz || 1) * hl;
        P.x = c.x + nlx * ch + nlz * sh; P.z = c.z - nlx * sh + nlz * ch;
      }
    }
    const gy = World.surfaceY(P.x, P.z, P.y);   // street or rooftop
    if (P.y <= gy + 0.02 || (P.y < gy + 0.45 && P.vy <= 0 && gy > P.y - 0.45)) { if (P.y < gy) P.y = lerp(P.y, gy, Math.min(1, dt * 20)); if (P.y < gy - 0.3) P.y = gy; if (P.vy < -14 && !Admin.jump) Combat.damagePlayer((-P.vy - 14) * 8, P.x, P.z, null); if (P.vy <= 0) { P.vy = 0; this.grounded = true; P.y = Math.max(P.y, gy); } }
    else if (P.vy < -1) this.grounded = false;
    this.inCover = res.hit && Math.hypot(this.vxm, this.vzm) < 0.5;
    if (PhonkSuit.on) PhonkSuit.fireInput(dt, this); else if (!HUD.wheelOpen) this.tryFire(dt, false);
    P.sync();
    const spd = Math.hypot(this.vxm, this.vzm);
    const aimPose = (this.aiming || this.fireHold > 0) && w.type !== 'melee' && w.type !== 'throw' ? (w.cat >= 3 ? 2 : 1) : 0;
    animateHuman(P.H, dt, { spd, aim: aimPose, pitch: Cam.pitch * 0.9, punch: P.punchT, swing: w.id === 'bat', air: !this.grounded });
    { // holding the phone up when it's open
      const H = P.H, k = this.phoneK = lerp(this.phoneK || 0, Phone.open ? 1 : 0, Math.min(1, dt * 8));
      if (!H.phone) { const T = THREE, g = new T.Group(); const body = new T.Mesh(new T.BoxGeometry(0.075, 0.15, 0.012), new T.MeshPhongMaterial({ color: 0x15171b, shininess: 80 }));
        const scr = new T.Mesh(new T.PlaneGeometry(0.064, 0.135), new T.MeshBasicMaterial({ color: 0x9fd3ff })); scr.position.z = 0.0065; g.add(body); g.add(scr); g.position.set(0, -0.36, 0.05); g.rotation.set(-1.3, 0, 0); H.elR.add(g); H.phone = g; g.visible = false; }
      H.phone.visible = k > 0.5; if (H.holder) H.holder.visible = k < 0.5;
      if (k > 0.01) { H.shR.rotation.x = lerp(H.shR.rotation.x, -0.75, k); H.shR.rotation.z = lerp(H.shR.rotation.z, 0.32, k); H.shR.rotation.y = lerp(H.shR.rotation.y, 0, k);
        H.elR.rotation.x = lerp(H.elR.rotation.x, -1.75, k); if (H.head) H.head.rotation.x = lerp(H.head.rotation.x, 0.35, k);
        if (k > 0.5 && G.frame % 20 === 0) H.phone.children[1].material.color.setHSL(0.58, 0.6, 0.6 + Math.random() * 0.15); }
    }
    P.H.root.visible = !this.scoped && !G.fp;
    Sound.setEngine(false, 0, 0); Sound.setScreech(0); Sound.setRoad(0);

  },
  enterCarInstant(c) { const P = G.player; c.driver = 'player'; c.parked = false; c.handbrake = false; P.inCar = c; c.buildInterior && c.buildInterior(); c.setBust(Player.look); Cam.carOff = 0; P.H.root.visible = false; this.vxm = this.vzm = 0; Cam.yaw = c.h; },
  updateCar(dt) {
    const P = G.player, c = P.inCar, K = Input;
    if (c.removed) { this.exitCar(true); return; }
    c.throttle = (K.down('KeyW') || K.down('ArrowUp') ? 1 : 0) - (K.down('KeyS') || K.down('ArrowDown') ? 1 : 0);
    c.steerIn = (K.down('KeyA') || K.down('ArrowLeft') ? 1 : 0) - (K.down('KeyD') || K.down('ArrowRight') ? 1 : 0);
    c.handbrake = K.down('Space') && !(c.def.hover && Hover.flying);
    if (K.hit('KeyH')) Sound.horn(c.x, 1, c.z);
    if (K.hit('KeyE') && c.def.body === 'police') this.sirenOn = !this.sirenOn;
    P.x = c.x; P.z = c.z; P.y = c.y;
    const w = this.w; this.aiming = K.mouse.right; this.scoped = false; this.sprinting = false;
    if (c.def.tank) Tanks.playerTank(c, dt);
    else if ((w.cat === 1 || w.cat === 2 || w.type === 'throw') && !HUD.wheelOpen) this.tryFire(dt, true);
    const fwd = Math.abs(c.fwdSpeed), gears = 5, gearSpan = c.def.vmax / gears; const gear = Math.min(gears - 1, Math.floor(fwd / gearSpan));
    const rpm = clamp((fwd - gear * gearSpan) / gearSpan, 0, 1) * 0.75 + 0.25 + (gear === 0 ? 0 : 0.1);
    Sound.setEngine(!c.exploded, rpm * (1 + gear * 0.1), Math.abs(c.throttle), c.def); Sound.setScreech(c.skidAmt || 0); Sound.setRoad(c.speed);
    if (G.headLight) { const sh = Math.sin(c.h), ch = Math.cos(c.h); G.headLight.position.set(c.x + sh * c.def.L / 2, c.y + 0.9, c.z + ch * c.def.L / 2); G.headLight.target.position.set(c.x + sh * 30, 0, c.z + ch * 30); G.headLight.intensity = (G.nightAmt > 0.4 && !c.exploded) ? 2.2 : 0; }
  },
  enterNearestCar(instant) {
    if (instant && instant.def) return this.finishEnter(instant);
    const P = G.player; const c = Vehicles.nearest(P.x, P.z, 4.5, c => !c.exploded && !c.remote && c.driver !== 'player' && !CarSeq.busy(c));
    if (!c) return;
    if (!instant) {
      if (c.speed > 5) return;
      if (c.ai) { c.ai.dead = true; c.ai = null; } c.throttle = 0; c.handbrake = true; c.parked = true;
      if (c.reserved) { c.reserved.state = 'walk'; c.reserved = null; }
      const kind = c.driver === 'npc' ? 'jack' : (!c.owned && !c.mission && !c.unlocked && !c.cracked && c.def.body !== 'police' && Math.random() < 0.4) ? 'smash' : 'enter';
      c.unlocked = true; this.seq = CarSeq.start({ car: c, actor: P, kind, onInside: () => { this.seq = null; this.enterNearestCar.call(this, c); }, onAbort: () => { this.seq = null; } });
      return;
    }
    this.finishEnter(c);
  },
  finishEnter(c) {
    const P = G.player;
    if (c.driver === 'npc') { c.setBust(null); Wanted.crime('carjack', c.x, c.z); }
    if (c.ai) { c.ai.dead = true; c.ai = null; }
    c.driver = 'player'; c.parked = false; c.handbrake = false; P.inCar = c; c.buildInterior(); c.setBust(Player.look); Cam.carOff = 0; P.H.root.visible = false; this.vxm = this.vzm = 0;
    Cam.yaw = c.h; Bus.emit('enterCar', c); HUD.carName(c.def.name);
  },
  exitCar(force, keepPos) {
    const P = G.player, c = P.inCar; if (!c) return;
    if (!force && c.speed <= 7 && P.alive && !c.exploded && !CarSeq.busy(c)) {
      c.throttle = 0; c.handbrake = true; Sound.setEngine(false, 0, 0);
      this.seq = CarSeq.start({ car: c, actor: P, kind: 'exit', onOut: () => { this.seq = null; c.setBust(null); this.exitCar(true, true); }, onAbort: () => { this.seq = null; } });
      return;
    }
    c.setBust(null);
    const sh = Math.sin(c.h), ch = Math.cos(c.h); let x = keepPos ? P.x : c.x + ch * (c.def.W / 2 + 0.6), z = keepPos ? P.z : c.z - sh * (c.def.W / 2 + 0.6);
    const r = World.collideCircle(x, z, 0.4, 0.1); x = r.x; z = r.z;
    P.inCar = null; c.driver = null; P.vy = 0; this.grounded = true; this.vxm = this.vzm = 0; if (typeof Tanks !== 'undefined' && Tanks.hud) Tanks.hud.style.display = 'none'; if (typeof PhonkSuit !== 'undefined') { PhonkSuit.flying = false; PhonkSuit.thrust = 0; PhonkSuit.vx = PhonkSuit.vz = 0; } c.throttle = 0; c.handbrake = c.speed < 8; c.parked = true; c.steerIn = 0;
    P.x = x; P.z = z; P.y = World.groundY(x, z); if (!keepPos) P.h = c.h; P.H.root.visible = true; P.sync();
    Sound.setEngine(false, 0, 0); if (G.headLight) G.headLight.intensity = 0;
    if (!force && c.speed > 9 && P.alive) P.knockdown(c.vx * 0.8, 2, c.vz * 0.8, 2);
    Bus.emit('exitCar', c);
  },
  die(src) {
    const P = G.player; if (!P.alive) return;
    if (typeof BossFight !== 'undefined' && BossFight.active && BossFight.stage === 1) { P.hp = 14; P.armor = 0; if (P.ragdoll && P.getUp) P.getUp(); BossFight.amenComes(); return; }   // the final fight can't end before Brother Amen arrives
    P.alive = false; P.hp = 0; this.deadT = 0; this.deathKind = 'dead';
    if (P.inCar) this.exitCar(true);
    if (!P.ragdoll) P.makeRagdoll(rand(-1, 1), 1, rand(-1, 1), 1);
    HUD.big('WASTED', pick(['Somebody call St. Angus…', 'Russel is going to need more chips.', 'Brother Amen saw that.', 'That\'s going to leave a mark.']), '#c0392b'); Sound.fail(); G.timeScale = src === 'crash' ? 0.22 : 0.3; document.body.classList.add('wasted');
    if (P.ragdoll) Effects.bloodPool(P.x, P.z);
    Missions.fail('You were wasted.'); Bus.emit('playerDied', src);
  },
  busted() {
    const P = G.player; if (!P.alive) return;
    P.alive = false; this.deadT = 1.5; this.deathKind = 'busted';
    HUD.big('CUFFED', 'Halcyon PD sends its regards.', '#2e86de'); Sound.fail();
    Missions.fail('You were arrested.');
  },
  respawn(kind) {
    G.timeScale = 1; document.body.classList.remove('wasted');
    const P = G.player; const loc = World.locs[kind === 'busted' ? 'police' : 'hospital'];
    if (P.ragdoll) { if (!P.ragdoll.dead) P.ragdoll.dead = true; P.ragdoll = null; }
    const fee = kind === 'busted' ? Math.min(this.cash, 500 + Wanted.level * 250) : Math.min(this.cash, Math.max(200, Math.floor(this.cash * 0.08)));
    this.cash -= fee;
    if (kind === 'busted') for (const id in this.ammo) this.ammo[id] = Math.floor(this.ammo[id] / 2);
    Wanted.clear();
    this.spawn(this.look, loc.x + loc.ox * 1.5, loc.z + loc.oz * 1.5, loc.h);
    G.player.hp = 100; G.player.armor = 0;
    HUD.hideBig(); HUD.toast((kind === 'busted' ? 'Bail paid: ' : 'Medical bill: ') + fmtMoney(fee));
    Save.save('respawn');
  }
};

/* ---------------- Camera ---------------- */
const Cam = {
  yaw: 0, pitch: 0.18, dist: 4, lastMouse: 0, fov: 65, sens: 0.0022,
  update(dt) {
    const P = G.player, C = G.camera; const K = Input;
    const dx = K.mouse.dx, dy = K.mouse.dy;
    const fpCar = G.fp && P.inCar && P.alive && !Player.seq;
    if (!HUD.wheelOpen) { const s = this.sens * (Player.scoped ? 0.25 : Player.aiming ? 0.6 : 1); if (fpCar) this.carOff = clamp((this.carOff || 0) - dx * s, -2.4, 2.4); else this.yaw -= dx * s; this.pitch += dy * s * (G.invertY ? -1 : 1); if (dx || dy) this.lastMouse = G.t; }
    this.pitch = clamp(this.pitch, -1.1, 1.25);
    let px, py, pz, dist, sideOff = 0;
    const fp = G.fp && P.alive && !P.ragdoll;
    if (fp) {
      let x, y, z;
      if (P.inCar) {
        const c = P.inCar, cb = c.cab; this.carOff = this.carOff || 0;
        if (G.t - this.lastMouse > 1.2 && !Player.aiming) { this.carOff *= Math.pow(0.08, dt); this.pitch = lerp(this.pitch, 0.06, dt * 2); }
        this.yaw = c.h + this.carOff; this.pitch = clamp(this.pitch, -0.55, 0.7);
        const lx = c.seatLocal[0], lz = c.seatLocal[1] - 0.05, ly = cb.big ? c.def.H * 0.72 : cb.yb + (cb.open ? 0.55 : Math.min(0.62, c.def.H - cb.yb - 0.12)); const ch = Math.cos(c.h), sh = Math.sin(c.h);
        x = c.x + lx * ch + lz * sh; z = c.z - lx * sh + lz * ch; y = c.y + ly - c.pitch * 0.4; this.pitch += 0; this.fpRoll = c.roll;
      } else { const f0 = Math.sin(this.yaw), f1 = Math.cos(this.yaw), sp2 = Math.hypot(Player.vxm, Player.vzm); x = P.x + f0 * 0.14; z = P.z + f1 * 0.14; y = P.y + 1.66 + Math.abs(Math.sin(P.H.phase)) * 0.035 * clamp(sp2 / 4, 0, 1.3); }
      const cp2 = Math.cos(this.pitch), sp3 = Math.sin(this.pitch); const lx2 = Math.sin(this.yaw) * cp2, ly2 = -sp3, lz2 = Math.cos(this.yaw) * cp2;
      if (G.shake > 0) { x += rand(-1, 1) * G.shake * 0.08; y += rand(-1, 1) * G.shake * 0.08; G.shake = Math.max(0, G.shake - dt * 1.6); }
      this.fov = lerp(this.fov, Player.scoped ? (HUD.zoom || 22) : Player.aiming ? 55 : 76, 0.2);
      C.position.set(x, y, z); C.lookAt(x + lx2 * 10, y + ly2 * 10, z + lz2 * 10); if (P.inCar) C.rotateZ(-(this.fpRoll || 0) * 0.6);
      if (Math.abs(C.fov - this.fov) > 0.05) { C.fov = this.fov; C.updateProjectionMatrix(); }
      G.cam = { x, y, z, lx: lx2, ly: ly2, lz: lz2, yaw: this.yaw }; this.dist = 0.3; return;
    }
    if (P.inCar) {
      const c = P.inCar;
      if (!c.def.tank && G.t - this.lastMouse > 1.2 && c.speed > 2.5) { const target = c.fwdSpeed < -1 ? c.h : Math.atan2(c.vx, c.vz); this.yaw += angDiff(this.yaw, target) * Math.min(1, dt * 2.2); this.pitch = lerp(this.pitch, 0.22, dt); }
      px = c.x; py = c.y + c.def.H + 0.4; pz = c.z; dist = c.def.L * 0.85 + 3.6 + c.speed * 0.03;
    } else if (P.ragdoll) { const [x, y, z] = P.ragdoll.pelvis(); px = x; py = y + 0.6; pz = z; dist = 4.5; }
    else { px = P.x; py = P.y + 1.62; pz = P.z; dist = Player.aiming ? 1.9 : Player.sprinting ? 4.6 : 3.9; sideOff = Player.aiming ? 0.62 : 0.45; }
    this.dist = lerp(this.dist, dist, Math.min(1, dt * 6));
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)], r = [-f[1], f[0]];
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const lx = f[0] * cp, ly = -sp, lz = f[1] * cp;
    px += r[0] * sideOff; pz += r[1] * sideOff;
    let x, y, z;
    if (Player.scoped && !P.inCar) { x = P.x + f[0] * 0.2; y = P.y + 1.68; z = P.z + f[1] * 0.2; this.fov = lerp(this.fov, HUD.zoom || 22, 0.3); }
    else {
      let d = this.dist; const t = World.raycast(px, py, pz, -lx, -ly, -lz, d + 0.3); if (t < d + 0.3) d = Math.max(0.5, t - 0.35);
      x = px - lx * d; y = py - ly * d; z = pz - lz * d; if (y < World.groundY(x, z) + 0.25) y = World.groundY(x, z) + 0.25;
      this.fov = lerp(this.fov, Player.aiming && !P.inCar ? 52 : 65 + (P.inCar ? clamp(P.inCar.speed * 0.25, 0, 12) : 0), 0.15);
    }
    if (G.shake > 0) { x += rand(-1, 1) * G.shake * 0.25; y += rand(-1, 1) * G.shake * 0.25; z += rand(-1, 1) * G.shake * 0.25; G.shake = Math.max(0, G.shake - dt * 1.6); }
    C.position.set(x, y, z); C.lookAt(x + lx * 10, y + ly * 10, z + lz * 10);
    if (Math.abs(C.fov - this.fov) > 0.05) { C.fov = this.fov; C.updateProjectionMatrix(); }
    G.cam = { x, y, z, lx, ly, lz, yaw: this.yaw };
  }
};

/* ---------------- Locations & interactions ---------------- */
const Interact = {
  markers: {},
  init() {
    const cols = { lounge: 0xe8b04a, gunshop: 0xe74c3c, threads: 0xd68fd6, dealer: 0x5dade2, safehouse: 0x2ecc71, hospital: 0xff7675, police: 0x74b9ff, racing: 0xffd34d };
    for (const k in World.locs) { const l = World.locs[k]; if (k === 'lounge') continue; this.markers[k] = Markers.add(l.x, l.z, cols[k], { r: 1.1, h: 1.0, arrow: false, blip: false }); }
    // Russel himself
    const L = World.locs.lounge;
    const rLook = Object.assign({}, RUSSEL_LOOK);
    G.russel = Peds.add(new Ped({ type: 'russel', look: rLook, x: L.x + 2.5, z: L.z, h: Math.PI, invuln: true, state: 'russel' }));
    G.russel.home.h = Math.PI; G.russel.mission = true;
  },
  current: null,
  update() {
    const P = G.player; this.current = null; if (!P.alive || HUD.modalOpen) return;
    let msg = null;
    if (!P.inCar) {
      for (const k in World.locs) {
        const l = World.locs[k];
        const px = k === 'lounge' ? G.russel.x : l.x, pz = k === 'lounge' ? G.russel.z : l.z;
        if (dist2(P.x, P.z, px, pz) < (k === 'lounge' ? 2.8 * 2.8 : 1.4 * 1.4)) { this.current = k; break; }
      }
      const names = { racing: 'Press E to sign up for a race at the Halcyon Racing Club', lounge: 'Press E to talk to Russel', gunshop: 'Press E to browse Lead & Leather', threads: 'Press E to change your look', dealer: 'Press E to browse Halcyon Motors', safehouse: 'Press E to use the safehouse (save · garage)', hospital: 'Press E for treatment ($200)', police: Wanted.level ? 'Press E to settle your record (' + fmtMoney(Wanted.level * 1500) + ')' : 'Halcyon PD — nothing to settle' };
      if (this.current) msg = names[this.current];
      if (!this.current) { const pr = Props.near(P.x, P.z, 1.5); if (pr) { this.current = 'prop:' + pr.id; msg = Props.owned(pr.id) ? 'Press E to open your ' + pr.name + ' garage' : 'Press E to view ' + pr.name + ' — for sale, ' + fmtMoney(pr.price); } }
    } else { const pr = Props.curbNear(P.inCar.x, P.inCar.z); if (pr && Props.owned(pr.id)) { this.current = 'store:' + pr.id; msg = 'Press E to store this ' + P.inCar.def.name + ' in ' + pr.name + ' (' + Props.free(pr.id) + ' free)'; } else if (pr) { msg = pr.name + ' — buy it on foot to store cars here'; } }
    if (msg) HUD.help(msg, 'interact');
    else HUD.help(null, 'interact');
    if (this.current && Input.hit('KeyE')) this.open(this.current);
  },
  open(k) {
    const P = G.player;
    if (k.startsWith('prop:')) return Props.open(PROP[k.slice(5)]);
    if (k.startsWith('store:')) { if (P.inCar && P.inCar.raceCar) { HUD.toast('That\'s the club\'s race car — your own is already in the garage.'); return; } return Props.store(PROP[k.slice(6)], P.inCar); }
    if (k === 'racing') return Racing.open();
    if (k === 'lounge') { Missions.talk(false); return; }
    if (k === 'gunshop') return Shops.guns();
    if (k === 'threads') return Creator.open(true);
    if (k === 'dealer') return Shops.cars();
    if (k === 'safehouse') return Shops.safehouse();
    if (k === 'hospital') { if (Player.cash >= 200 && P.hp < 100) { Player.addCash(-200); P.hp = 100; HUD.toast('Patched up. St. Angus thanks you.'); } else HUD.toast(P.hp >= 100 ? 'You look fine to us.' : 'Not enough cash.'); return; }
    if (k === 'police') { const fee = Wanted.level * 1500; if (Wanted.level && Player.cash >= fee) { Player.addCash(-fee); Wanted.clear(); HUD.toast('Record settled. Nobody saw anything.'); } else if (Wanted.level) HUD.toast('Not enough cash.'); return; }
    if (k === 'garageStore') {
      const c = P.inCar; const entry = { id: c.def.id, color: c.color };
      if (!Player.ownedCars.find(o => o.id === entry.id && o.color === entry.color)) { if (Player.ownedCars.length >= 30) { HUD.toast('Garage full (30 cars).'); return; } Player.ownedCars.push(entry); }
      Player.exitCar(true); c.remove(); HUD.toast('Stored in garage.'); Save.save('garage'); return;
    }
  }
};

/* ---------------- Boot & loop ---------------- */
function boot() {
  const T = THREE;
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  document.getElementById('game').appendChild(renderer.domElement);
  const scene = new T.Scene(); const camera = new T.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 2600);
  G.renderer = renderer; G.scene = scene; G.camera = camera; scene.add(camera); G.aimAssist = false; G.fp = false;
  try { if (T.EffectComposer && T.RenderPass && T.UnrealBloomPass) { const comp = new T.EffectComposer(renderer); comp.addPass(new T.RenderPass(scene, camera)); const bloom = new T.UnrealBloomPass(new T.Vector2(Math.round(innerWidth / 2), Math.round(innerHeight / 2)), 0, 0.55, 0.78); comp.addPass(bloom); G.composer = comp; G.bloom = bloom; } } catch (e) { G.composer = null; } G.cam = { x: 0, y: 50, z: 0, lx: 0, ly: 0, lz: 1 }; G.shake = 0; G.nightAmt = 0;
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); if (G.composer) G.composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  try { // reflection cube drawn on six canvases (no render targets, works on every GPU)
    const face = (kind, seed = 1) => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = mulberry32(seed);
      if (kind === 'top') { const gr = g.createRadialGradient(N / 2, N / 2, 10, N / 2, N / 2, N * 0.7); gr.addColorStop(0, '#8fbdf0'); gr.addColorStop(1, '#5f95dd'); g.fillStyle = gr; g.fillRect(0, 0, N, N); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(r() * N, r() * N, 20 + r() * 40, 8 + r() * 14, r() * 3, 0, TAU); g.fill(); } }
      else if (kind === 'bottom') { g.fillStyle = '#4e4f54'; g.fillRect(0, 0, N, N); }
      else { const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#5f95dd'); gr.addColorStop(0.45, '#cfe0f4'); gr.addColorStop(0.5, '#e9eef4'); gr.addColorStop(0.52, '#7f838b'); gr.addColorStop(1, '#45464b'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
        for (let i = 0; i < 26; i++) { const w = 8 + r() * 22, h = 10 + Math.pow(r(), 1.8) * 90, x = r() * N; g.fillStyle = `rgba(${60 + r() * 40 | 0},${70 + r() * 40 | 0},${88 + r() * 40 | 0},.85)`; g.fillRect(x, N / 2 - h, w, h + 2);
          g.fillStyle = 'rgba(200,225,255,.25)'; for (let y = N / 2 - h + 3; y < N / 2 - 2; y += 4) g.fillRect(x + 2, y, w - 4, 1); } }
      return c; };
    const cube = new T.CubeTexture([face('side', 2), face('side', 3), face('top'), face('bottom'), face('side', 4), face('side', 5)]); cube.needsUpdate = true; G.envMap = cube;
  } catch (e) { G.envMap = null; }
  World.initSky(scene); World.build(scene); Airport.build(scene); Base.build(scene); Effects.init(scene); Gfx.init(); Debris.prewarm();
  G.headLight = new T.SpotLight(0xfff2d0, 0, 70, 0.55, 0.6, 1.2); scene.add(G.headLight); scene.add(G.headLight.target);
  const S = World.locs.safehouse; Player.spawn(defaultLook(), S.x + S.ox * 1.5, S.z + S.oz * 1.5, S.h);
  G.player.H.root.visible = false;
  Interact.init(); Props.init(); HUD.init(); Missions.init();
  G.mode = 'title'; G.stats = { kills: 0, missions: 0, played: 0 };
  renderer.domElement.addEventListener('click', () => { if (G.mode === 'play' && !G.paused && !HUD.modalOpen && !Phone.open) lockPointer(); });
  document.addEventListener('pointerlockchange', () => {
    Input.locked = document.pointerLockElement === renderer.domElement;
    if (!Input.locked && G.mode === 'play' && !G.paused && !HUD.modalOpen && !Input.noLock && !Phone.open) HUD.pause(true);
  });
  let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const raw = Math.min(0.05, (now - last) / 1000); last = now;
    fpsT += raw; fpsN++; if (fpsT > 1) { G.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; autoQuality(); }
    try { tick(raw); } catch (e) { console.error(e); if (!G.errShown) { G.errShown = true; HUD.toast('Error: ' + e.message); } }
    if (typeof Gfx !== 'undefined') Gfx.frame(raw);
    if (G.composer && G.bloom.strength > 0.03 && !G.lowQ) { try { G.composer.render(); } catch (e) { G.composer = null; renderer.render(scene, camera); } } else renderer.render(scene, camera);
    Input.endFrame();
  };
  requestAnimationFrame(loop);
  Save.init(); Net.init();
}
function lockPointer() {
  const el = G.renderer.domElement;
  try { const p = el.requestPointerLock(); if (p && p.catch) p.catch(() => { Input.noLock = true; }); } catch (e) { Input.noLock = true; }
  setTimeout(() => { if (!Input.locked && G.mode === 'play' && !G.paused) Input.noLock = true; }, 400);
}
function autoQuality() {
  if (typeof Gfx !== 'undefined') return;   // Gfx handles quality now
  if (!G.fps || G.mode !== 'play') return;
  if (G.fps < 28 && !G.lowQ) { G.lowQ = true; G.renderer.setPixelRatio(1); World.sun.shadow.mapSize.set(1024, 1024); if (World.sun.shadow.map) { World.sun.shadow.map.dispose(); World.sun.shadow.map = null; } Peds.maxCiv = 20; Vehicles.maxTraffic = 14; }
}
const _stepErr = {};
function safeStep(name, f) { try { f(); } catch (e) { const n = (_stepErr[name] || 0) + 1; _stepErr[name] = n; if (n === 1 || n % 600 === 0) console.error('[Halcyon Heat] ' + name + ' update failed (' + n + 'x):', e); } }
function tick(raw) {
  if (G.mode === 'title') { G.t += raw; const a = G.t * 0.05; G.camera.position.set(Math.cos(a) * 320, 140, Math.sin(a) * 320 - 60); G.camera.lookAt(0, 30, -60); G.cam = { x: Math.cos(a) * 320, y: 140, z: Math.sin(a) * 320 - 60, lx: 0, ly: 0, lz: 1 }; World.updateSky(raw * 0.3, 0, 0); Effects.update(raw); return; }
  if (G.mode === 'creator') { Creator.tick(raw); World.updateSky(0, G.player.x, G.player.z); return; }
  HUD.wheelTick(raw);
  if (G.paused) return;
  if (Cutscene.active) { // world holds still while Brother Amen has the floor
    const R = Cutscene.active.R; World.updateSky(raw, R.x, R.z); Effects.update(raw); Cutscene.update(raw); Net.update(raw); return;
  }
  const dt = raw * G.timeScale; G.t += dt; G.frame++; G.stats.played += raw;
  // every system runs in its own guard: one failure must never freeze everything after it
  const S = safeStep;
  S('player', () => { if (Flight.active) Flight.update(dt); else Player.update(dt); });
  S('carsequpdate', () => { CarSeq.update(dt); }); S('vehiclesupdate', () => { Vehicles.update(dt); }); S('pedsupdate', () => { Peds.update(dt); }); S('combatupdate', () => { Combat.updateProjectiles(dt); }); S('pickupsupdate', () => { Pickups.update(dt); });
  S('wantedupdate', () => { Wanted.update(dt); }); S('missionsupdate', () => { Missions.update(dt); }); S('interactupdate', () => { Interact.update(); }); S('netupdate', () => { Net.update(raw); });
  S('effectsupdate', () => { Effects.update(dt); }); S('markersupdate', () => { Markers.update(dt); }); S('worldupdate', () => { World.updateSignals(); }); S('worldupdate', () => { World.updateWeather(dt); }); S('soundambient', () => { Sound.ambient(dt); });
  const P = G.player; S('worldupdate', () => { World.updateSky(dt, P.x, P.z); });
  S('camupdate', () => { if (!Flight.active) Cam.update(raw); }); S('hudupdate', () => { HUD.update(raw); });
  S('savetick', () => { Save.tick(raw); }); S('meridianupdate', () => { Meridian.update(raw); }); S('activitiesupdate', () => { Activities.update(dt); }); S('airportupdate', () => { Airport.update(dt); }); S('base', () => Base.update(dt)); S('tanks', () => Tanks.update(dt)); S('phonk', () => Phonk.update(dt)); S('phonksuit', () => PhonkSuit.update(dt)); S('council', () => Council.update(dt)); S('oddballsupdate', () => { Oddballs.update(dt); }); S('blimpupdate', () => { Blimp.update(dt); }); S('cutscenedrivetick', () => { Cutscene.driveTick(dt); }); S('posterupdate', () => { Poster.update(); }); S('bossfightupdate', () => { BossFight.update(dt); }); S('shrineupdate', () => { Shrine.update(dt); }); S('heistupdate', () => { Heist.update(dt); }); S('thrustersupdate', () => { Thrusters.update(dt); }); S('hoverupdate', () => { Hover.update(dt); }); S('racingupdate', () => { Racing.update(dt); }); S('debrisupdate', () => { Debris.update(dt); }); S('ambienceupdate', () => { Ambience.update(dt); }); S('gangsupdate', () => { Gangs.update(dt); });
}

/* ================= Daily event: the Aurelian Meridian ================= */
const Meridian = {
  car: null, t: 0, phase: 'idle', playT: 0, triggerAt: rand(150, 900),
  isHaloDay() { const k = this.dayKey(); let h = 7; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 1000003; return h % 7 === 3; },
  dayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  seenToday() { try { return localStorage.getItem('halcyon_meridian_day') === this.dayKey(); } catch (e) { return Save.loaded && Save.loaded.meridianDay === this.dayKey(); } },
  markSeen() { try { localStorage.setItem('halcyon_meridian_day', this.dayKey()); } catch (e) { } this.lastDay = this.dayKey(); },
  start(force) {
    if (this.car) return;
    const P = G.player; let s = null; for (let k = 0; k < 25 && !s; k++) s = World.randomLane(P.x, P.z, 70, 150); if (!s) return;
    const id = force === 'halo' || (force !== 'meridian' && this.isHaloDay()) ? 'halo' : 'meridian';
    const c = Vehicles.add(new Car(id, s.x, s.z, s.h)); c.mission = true; c.vx = Math.sin(s.h) * 18; c.vz = Math.cos(s.h) * 18;
    new AIDriver(c, 'traffic', s.i, s.j, s.di, s.dj); c.ai.cruise = 21; c.driver = 'npc'; c.driverLook = randomLook(); c.setBust(c.driverLook);
    this.car = c; this.t = 30; this.phase = 'live'; if (!force) this.markSeen();
    if (id === 'halo') HUD.banner('SOMETHING NOT OF THIS WORLD', 'The Aether Halo — the rarest car in Port Halcyon. 30 seconds.', '#7ff6ff'); else HUD.banner('SOMETHING RARE IS NEARBY', 'The one-of-one Aurelian Meridian — 30 seconds. Steal it and it\'s yours.', '#ffb030'); Sound.pass();
  },
  update(raw) {
    if (G.mode !== 'play' || G.paused) return;
    const P = G.player;
    if (this.phase === 'idle') { this.playT += raw; if (this.playT > this.triggerAt && !this.seenToday() && P.alive && !Missions.active) this.start(); return; }
    const c = this.car; if (!c || c.removed || c.exploded) { this.end(c && c.exploded ? 'It went up in flames. Maybe tomorrow.' : null); return; }
    if (this.phase === 'live') {
      if (P.inCar === c || (c.seq && !c.seq.done && c.seq.actor === P)) { if (P.inCar === c) { this.phase = 'won'; c.mission = false; c.owned = true; HUD.timer(null); HUD.banner(c.def.id === 'halo' ? 'YOU GOT THE HALO' : 'YOU GOT THE MERIDIAN', 'Store it in a property to keep it forever.', c.def.id === 'halo' ? '#7ff6ff' : '#ffb030'); Sound.pass(); } return; }
      this.t -= raw; HUD.timer(Math.max(0, this.t));
      if (this.t <= 0) { this.phase = 'leaving'; this.t = 8; HUD.timer(null); if (c.ai) { c.ai.mode = 'flee'; c.ai.cruise = 60; c.ai.panicT = 1e9; } HUD.toast('The Meridian is gone… until tomorrow.'); }
    } else if (this.phase === 'leaving') { this.t -= raw; if (this.t <= 0 || dist2(c.x, c.z, P.x, P.z) > 200 * 200) { if (P.inCar !== c) c.remove(); this.end(); } }
    else if (this.phase === 'won') { if (c.removed) this.end(); }
  },
  end(msg) { if (msg) HUD.toast(msg); HUD.timer(null); this.car = null; this.phase = 'idle'; this.playT = -1e9; },
  blip() { const c = this.car; return c && !c.removed && this.phase !== 'won' ? { x: c.x, z: c.z } : null; }
};

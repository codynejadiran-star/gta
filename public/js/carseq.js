'use strict';
/* ================= Car entry / exit / carjack animations ================= */
const CarSeq = {
  list: [], scanT: 3,
  toWorld(c, lx, lz) { const ch = Math.cos(c.h), sh = Math.sin(c.h); return [c.x + lx * ch + lz * sh, c.z - lx * sh + lz * ch]; },
  busy(c) { return !!(c.seq && !c.seq.done); },
  sideHeading(c) { return Math.atan2(-Math.cos(c.h), Math.sin(c.h)); }, // facing the driver door from outside
  start(o) { const s = Object.assign({ t: 0, phase: 0, pt: 0, done: false }, o); o.car.seq = s; o.actor.inSeq = true; this.list.push(s); return s; },
  /* --- poses layered on top of the base animation --- */
  pose(H, kind, k) {
    if (kind === 'reach') { H.shR.rotation.set(-1.35, 0, 0.15); H.elR.rotation.x = -0.2; }
    if (kind === 'smash') { H.shR.rotation.set(-1.0 - k * 0.9, 0, 0.5); H.elR.rotation.x = -1.6 + k * 1.4; H.torso.rotation.y = -0.5 + k * 0.7; }
    if (kind === 'pull') { H.shR.rotation.set(-1.25 + k * 0.6, 0, 0.1); H.shL.rotation.set(-1.25 + k * 0.6, 0, -0.1); H.elR.rotation.x = H.elL.rotation.x = -0.3 - k * 0.6; H.torso.rotation.x = -0.25 * k; }
    if (kind === 'crouch') { H.hips.position.y = 0.92 - 0.38 * k; H.torso.rotation.x = 0.55 * k; H.hipL.rotation.x = H.hipR.rotation.x = -1.3 * k; H.knL.rotation.x = H.knR.rotation.x = 1.3 * k; H.shR.rotation.set(-0.9 * k, 0, 0); H.shL.rotation.set(-0.6 * k, 0, 0); }
    if (kind === 'yanked') { H.hips.position.y = 0.92 - 0.3 * (1 - k); H.torso.rotation.x = -0.5; H.shL.rotation.set(-2.4, 0, 0.4); H.shR.rotation.set(-2.4, 0, -0.4); H.hipL.rotation.x = -0.8 * (1 - k); H.hipR.rotation.x = -0.3; }
  },
  place(a, x, z, h) { a.x = x; a.z = z; a.h = h; a.y = World.groundY(x, z); a.sync(); },
  update(dt) {
    G.lastDt = dt;
    for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; try { this.step(s, dt); } catch (e) { console.error(e); s.done = true; } if (s.done) { s.actor.inSeq = false; if (s.victim) s.victim.inSeq = false; this.list.splice(i, 1); } }
    this.scanT -= dt; if (this.scanT <= 0) { this.scanT = rand(4, 8); this.npcWantsCar(); }
  },
  abort(s) { s.done = true; s.car.doorTarget = 0; s.car.seqHideBust = false; if (s.actor.H) s.actor.H.root.visible = true; if (s.onAbort) s.onAbort(); },
  step(s, dt) {
    const c = s.car, a = s.actor, H = a.H; s.pt += dt;
    if (c.exploded || c.removed || !a.alive || a.ragdoll) return this.abort(s);
    const [dx, dz] = this.toWorld(c, c.doorLocal[0], c.doorLocal[1]), [sx, sz] = this.toWorld(c, c.seatLocal[0], c.seatLocal[1]);
    const face = this.sideHeading(c), next = (p) => { s.phase = p; s.pt = 0; };
    const isEnter = s.kind !== 'exit';
    if (isEnter) {
      if (s.phase === 0) { // walk to the door
        if (a === G.player && s.pt > 0.25 && (Input.down('KeyW') || Input.down('KeyS') || Input.down('KeyA') || Input.down('KeyD')) && s.pt > 0.6) return this.abort(s);
        const ddx = dx - a.x, ddz = dz - a.z, d = Math.hypot(ddx, ddz);
        if (d < 0.2 || s.pt > 1.8) { this.place(a, dx, dz, face); next(s.kind === 'smash' ? 1 : 2); return; }
        const sp = Math.min(d / dt, a === G.player ? 3.4 : 1.8); a.h += angDiff(a.h, Math.atan2(ddx, ddz)) * Math.min(1, dt * 12);
        a.x += ddx / d * sp * dt; a.z += ddz / d * sp * dt; a.y = World.groundY(a.x, a.z); a.sync(); animateHuman(H, dt, { spd: sp, aim: 0, pitch: 0, punch: 0 }); return;
      }
      this.place(a, a.x, a.z, a.h + angDiff(a.h, face) * Math.min(1, dt * 10));
      if (s.phase === 1) { // smash the window
        animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, 'smash', clamp(s.pt / 0.35, 0, 1));
        if (s.pt > 0.3 && !s.smashed) { s.smashed = true; const [gx, gz] = this.toWorld(c, c.def.W / 2, c.doorLocal[1]); Effects.glass(gx, c.y + c.cab.yb + 0.3, gz); Sound.burst(0.35, 5200, 0.8, 0.9, 'highpass', gx, 1, gz); Sound.burst(0.2, 900, 1, 0.5, 'bandpass', gx, 1, gz); c.glassParts.forEach(g => g.material = CRACK_MAT()); c.cracked = true; setTimeout(() => [0, 1, 2].forEach(k => setTimeout(() => Sound.horn(c.x, 1, c.z), k * 450)), 200); Peds.alarm(c.x, c.z, 25); Wanted.crime('carjack', c.x, c.z); }
        if (s.pt > 0.55) next(2); return;
      }
      if (s.phase === 2) { // open door
        c.doorTarget = 1; animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, 'reach', 1);
        if (s.pt > 0.38) { next(s.kind === 'jack' ? 3 : 4); if (s.kind === 'jack') this.beginPull(s); } return;
      }
      if (s.phase === 3) { // drag the driver out
        const k = clamp(s.pt / 0.7, 0, 1), v = s.victim;
        animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, 'pull', k);
        const ox = Math.cos(c.h) * 1.4 * k, oz = -Math.sin(c.h) * 1.4 * k; // outward along +x local
        const vx = lerp(sx, dx, k) + ox, vz = lerp(sz, dz, k) + oz + 0;
        if (v && v.alive) { this.place(v, vx + Math.sin(c.h) * 0.6, vz + Math.cos(c.h) * 0.6, face + Math.PI); animateHuman(v.H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(v.H, 'yanked', k); }
        if (s.pt > 0.7) { this.endPull(s); next(4); } return;
      }
      if (s.phase === 4) { // climb in
        const k = clamp(s.pt / 0.55, 0, 1); const e = k * k * (3 - 2 * k);
        a.x = lerp(dx, sx, e); a.z = lerp(dz, sz, e); a.y = c.y + World.groundY(a.x, a.z) * 0 + 0.05 * e; a.h = lerp(face, face, 0) + angDiff(face, c.h) * e; a.sync();
        animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, 'crouch', e);
        if (s.pt > 0.55) { H.root.visible = false; c.seqHideBust = false; if (s.onInside) s.onInside(); next(5); } return;
      }
      if (s.phase === 5) { c.doorTarget = 0; if (s.pt > 0.3) { s.done = true; if (s.onDone) s.onDone(); } return; }
    } else { // ---- exit ----
      if (s.phase === 0) { c.doorTarget = 1; c.throttle = 0; c.handbrake = true; if (s.pt > 0.3) { c.seqHideBust = true; H.root.visible = true; next(1); } return; }
      if (s.phase === 1) {
        const k = clamp(s.pt / 0.6, 0, 1), e = k * k * (3 - 2 * k);
        a.x = lerp(sx, dx, e); a.z = lerp(sz, dz, e); a.y = c.y + 0.05 * (1 - e); a.h = c.h + angDiff(c.h, face + Math.PI) * e * 0.8; a.sync();
        animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, 'crouch', 1 - e);
        if (s.pt > 0.6) { this.place(a, dx, dz, a.h); if (s.onOut) s.onOut(); next(2); } return;
      }
      if (s.phase === 2) { c.doorTarget = 0; if (s.pt > 0.32) { s.done = true; c.seqHideBust = false; if (s.onDone) s.onDone(); } return; }
    }
  },
  beginPull(s) {
    const c = s.car; const [sx, sz] = this.toWorld(c, c.seatLocal[0], c.seatLocal[1]);
    const isCop = c.def.body === 'police';
    const v = Peds.add(new Ped({ type: isCop ? 'cop' : 'civ', x: sx, z: sz, h: c.h, look: c.driverLook || randomLook(), weapon: isCop ? 'pistol' : 'fists' }));
    v.inSeq = true; s.victim = v; c.setBust(null); c.driver = null; c.seqHideBust = true;
    Sound.burst(0.25, 300, 1.5, 0.4, 'bandpass', sx, 1.2, sz, 0.7);
  },
  endPull(s) {
    const v = s.victim, c = s.car, P = G.player; if (!v) return; v.inSeq = false;
    if (v.type === 'cop') { v.state = 'attack'; Wanted.crime('killCop', v.x, v.z); }
    else { v.state = 'flee'; v.fleeFrom = { x: P.x, z: P.z }; v.fleeT = 12; v.knockdown(Math.cos(c.h) * 3.5, 1.2, -Math.sin(c.h) * 3.5, 1.3); HUD.subtitle('Driver', pick(['Hey! That\'s my car!', 'Take it, take it!', 'Are you serious?!', 'Help! Carjacker!']), 2.5); }
    Wanted.crime('carjack', c.x, c.z); Bus.emit('carjack', c, v);
  },
  /* NPC helpers */
  npcExit(car, look, type, weapon, after) {
    const [sx, sz] = this.toWorld(car, car.seatLocal[0], car.seatLocal[1]);
    const p = Peds.add(new Ped({ type, x: sx, z: sz, h: car.h, look, weapon: weapon || 'fists', state: 'idle' }));
    p.H.root.visible = false; car.driver = null; if (car.ai) { car.ai.dead = true; car.ai = null; }
    this.start({ car, actor: p, kind: 'exit', onOut: () => { car.setBust(null); }, onDone: () => { if (after) after(p); } });
    return p;
  },
  npcWantsCar() {
    const P = G.player; if (this.list.some(s => s.npc)) return;
    const cars = Vehicles.list.filter(c => c.parked && !c.driver && !c.owned && !c.mission && !c.remote && !c.exploded && !c.driverDead && !this.busy(c) && !['transit', 'titan', 'vault', 'interceptor'].includes(c.def.id) && dist2(c.x, c.z, P.x, P.z) > 15 * 15 && dist2(c.x, c.z, P.x, P.z) < 90 * 90);
    for (const c of cars) {
      const civ = Peds.list.find(p => p.type === 'civ' && p.alive && p.state === 'walk' && !p.ragdoll && dist2(p.x, p.z, c.x, c.z) < 22 * 22);
      if (civ) { civ.state = 'toCar'; civ.carTarget = c; c.reserved = civ; return; }
    }
  },
  npcBoard(p, c) {
    this.start({ car: c, actor: p, kind: 'enter', npc: true, onInside: () => { c.driver = 'npc'; c.driverLook = p.look; c.setBust(p.look); },
      onDone: () => { p.remove(); c.parked = false; c.handbrake = false; c.reserved = null; AIDriver.fromCar(c, 'traffic'); },
      onAbort: () => { c.reserved = null; p.state = 'flee'; p.fleeT = 6; } });
  }
};

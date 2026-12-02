'use strict';
/* ================= Life pack (add-on): birds over the city, a more natural way of getting into cars, and new cutscenes =================
   Self-contained: each part checks for what it needs and switches itself off if anything is missing. */

/* ---------- Birds: flocks of pigeons and gulls wheeling over the streets. Shoot one and it bursts into feathers mid-air. ---------- */
const Birds = {
  N: 40, flocks: [], birds: [], ready: false,
  init() {
    if (this.ready || !G.scene) return; const T = THREE; this.ready = true;
    const body = TreeGeo.merge([this.part(new T.SphereGeometry(0.16, 8, 6), 1, 0.85, 1.9, 0, 0, 0), this.part(new T.SphereGeometry(0.09, 7, 5), 1, 1, 1, 0, 0.06, 0.27), this.part(new T.ConeGeometry(0.03, 0.09, 5), 1, 1, 1, 0, 0.05, 0.38, Math.PI / 2), this.part(new T.ConeGeometry(0.1, 0.22, 4), 1.2, 0.3, 1, 0, 0, -0.33, -Math.PI / 2)]);
    const wing = new T.BufferGeometry(); wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.1, 0.48, 0, 0.02, 0.42, 0, -0.1, 0, 0, 0.1, 0.42, 0, -0.1, 0, 0, -0.13], 3)); wing.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ color: 0xffffff }), wmat = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
    this.body = new T.InstancedMesh(body, mat, this.N); this.wl = new T.InstancedMesh(wing, wmat, this.N); this.wr = new T.InstancedMesh(wing, wmat, this.N);
    const col = new T.Color();
    for (let i = 0; i < this.N; i++) { const gull = i % 3 === 0; col.set(gull ? 0xf2f2f0 : 0x7d8088).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08); this.body.setColorAt(i, col); col.set(gull ? 0xd8dadc : 0x5d6068); this.wl.setColorAt(i, col); this.wr.setColorAt(i, col); }
    for (const m of [this.body, this.wl, this.wr]) { m.frustumCulled = false; m.castShadow = false; G.scene.add(m); }
    this.m = new T.Matrix4(); this.l = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, 'YXZ'); this.p = new T.Vector3(); this.s = new T.Vector3(1, 1, 1); this.z = new T.Matrix4().makeScale(0, 0, 0);
    for (let f = 0; f < 4; f++) { const fl = { x: 0, y: 30, z: 0, h: Math.random() * TAU, spd: 8 + Math.random() * 3, turn: 0, scare: 0, alt: 24 + Math.random() * 30 }; this.place(fl); this.flocks.push(fl); }
    for (let i = 0; i < this.N; i++) this.birds.push({ f: this.flocks[i % 4], ox: (Math.random() - 0.5) * 14, oy: (Math.random() - 0.5) * 4, oz: (Math.random() - 0.5) * 14, ph: Math.random() * TAU, alive: true, dead: 0, x: 0, y: 0, z: 0 });
  },
  part(g, sx, sy, sz, x, y, z, rx) { if (rx) g.rotateX(rx); g.scale(sx, sy, sz); g.translate(x, y, z); return g.index ? g.toNonIndexed() : g; },
  place(fl) { const P = G.player, a = Math.random() * TAU, d = 90 + Math.random() * 90; fl.x = (P ? P.x : 0) + Math.cos(a) * d; fl.z = (P ? P.z : 0) + Math.sin(a) * d; fl.y = fl.alt; fl.h = Math.atan2(-Math.cos(a), -Math.sin(a)) + (Math.random() - 0.5); },
  update(dt) {
    if (!this.ready) this.init(); if (!this.ready || !G.player) return;
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, night = World.dayAmt != null ? 1 - World.dayAmt : 0;
    for (const fl of this.flocks) {
      fl.turn += (Math.random() - 0.5) * dt * 0.6; fl.turn = clamp(fl.turn * (1 - dt * 0.3), -0.5, 0.5);
      const dx = px - fl.x, dz = pz - fl.z, d = Math.hypot(dx, dz); if (d > 160) fl.h += angDiff(fl.h, Math.atan2(dx, dz)) * dt * 0.5;   // drift back toward the player
      fl.h += fl.turn * dt; const sp = fl.spd * (fl.scare > 0 ? 2.2 : 1); fl.scare -= dt;
      fl.x += Math.sin(fl.h) * sp * dt; fl.z += Math.cos(fl.h) * sp * dt;
      const want = fl.alt + (fl.scare > 0 ? 25 : 0) + Math.sin(G.t * 0.2 + fl.alt) * 4, roof = 0; fl.y += (Math.max(want, roof) - fl.y) * dt * 0.6;
      if (d > 320) this.place(fl);
    }
    const vis = night < 0.85;   // they roost at night
    this.birds.forEach((b, i) => {
      if (!b.alive) { b.dead -= dt; if (b.dead <= 0) b.alive = true; else { this.body.setMatrixAt(i, this.z); this.wl.setMatrixAt(i, this.z); this.wr.setMatrixAt(i, this.z); return; } }
      const f = b.f, ch = Math.cos(f.h), sh = Math.sin(f.h); b.ph += dt * (f.scare > 0 ? 22 : 11);
      b.x = f.x + b.ox * ch + b.oz * sh + Math.sin(G.t * 0.7 + i) * 1.2; b.z = f.z - b.ox * sh + b.oz * ch + Math.cos(G.t * 0.6 + i) * 1.2; b.y = f.y + b.oy + Math.sin(G.t * 1.3 + i) * 0.6;
      if (!vis) { this.body.setMatrixAt(i, this.z); this.wl.setMatrixAt(i, this.z); this.wr.setMatrixAt(i, this.z); return; }
      const glide = Math.sin(G.t * 0.5 + i * 1.7) > 0.4 && f.scare <= 0, flap = glide ? 0.12 : Math.sin(b.ph) * 0.85, sc = i % 3 === 0 ? 1.35 : 1;
      this.e.set(-0.05 + (glide ? 0 : Math.sin(b.ph) * 0.04), f.h, -f.turn * 0.6); this.q.setFromEuler(this.e); this.p.set(b.x, b.y, b.z); this.s.set(sc, sc, sc); this.m.compose(this.p, this.q, this.s);
      this.body.setMatrixAt(i, this.m);
      this.l.makeRotationZ(flap).setPosition(0.07, 0.03, 0); this.wl.setMatrixAt(i, this.l.clone().premultiply(this.m));
      this.l.makeRotationZ(-flap).premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)).setPosition(-0.07, 0.03, 0); this.wr.setMatrixAt(i, this.l.clone().premultiply(this.m));
    });
    for (const m of [this.body, this.wl, this.wr]) m.instanceMatrix.needsUpdate = true;
  },
  // a bullet from (o) along unit (d): did it hit a bird before anything solid?
  shoot(ox, oy, oz, dx, dy, dz) {
    if (!this.ready) return false; let best = null, bt = 400;
    for (const b of this.birds) { if (!b.alive) continue; const rx = b.x - ox, ry = b.y - oy, rz = b.z - oz, t = rx * dx + ry * dy + rz * dz; if (t < 0 || t > bt) continue;
      const cx = rx - dx * t, cy = ry - dy * t, cz = rz - dz * t; if (cx * cx + cy * cy + cz * cz < 0.75 * 0.75) { best = b; bt = t; } }
    if (!best) return false; if (World.raycast(ox, oy, oz, dx, dy, dz, bt) < bt - 0.5) return false;
    this.kill(best); return true;
  },
  kill(b) {
    b.alive = false; b.dead = 25 + Math.random() * 20; b.f.scare = 4;
    for (let k = 0; k < 16; k++) { const w = 0.75 + Math.random() * 0.25; Effects.emit('smoke', b.x, b.y, b.z, rand(-2.5, 2.5), rand(-0.5, 2), rand(-2.5, 2.5), rand(0.9, 1.6), rand(0.06, 0.12), w, w, w * 0.97, 0, -0.8); }   // feathers drift and fade long before the ground
    Effects.emit('smoke', b.x, b.y, b.z, 0, 0.2, 0, 0.5, 0.6, 0.85, 0.85, 0.85, 1.4, 0);
    Sound.burst(0.12, 2600, 1, 0.35, 'bandpass', b.x, b.y, b.z, 0.2);
    if (typeof HUD !== 'undefined' && HUD.hitmark) HUD.hitmark('kill');
  }
};

/* ---------- Car entry: reach for the handle and step back as the door swings, then duck and slide in, then pull it shut ---------- */
const CarEntry = {
  pose(H, k, e) {
    // k: 0..1 through the climb. Lead leg in first, hips drop into the seat, head ducks under the roofline, hand on the door frame.
    const legIn = clamp(k / 0.45, 0, 1), sit = smooth(clamp((k - 0.2) / 0.6, 0, 1)), duck = Math.sin(clamp((k - 0.15) / 0.7, 0, 1) * Math.PI);
    H.hips.position.y = 0.92 - 0.42 * sit;
    H.hipL.rotation.x = -1.45 * legIn; H.knL.rotation.x = 1.35 * legIn; H.hipR.rotation.x = -1.45 * sit; H.knR.rotation.x = 1.4 * sit;
    H.torso.rotation.x = 0.45 * duck + 0.1 * sit; H.head.rotation.x = 0.35 * duck;
    H.shL.rotation.set(-2.3 * (1 - sit * 0.6), 0, 0.35); H.elL.rotation.x = -0.4;           // hand on the roof edge
    H.shR.rotation.set(-0.9 - 0.5 * k, 0, -0.1); H.elR.rotation.x = -1.0;                   // reaching for the door
  },
  install() {
    if (typeof CarSeq === 'undefined' || typeof CarSeq.step !== 'function') return; const step = CarSeq.step;
    CarSeq.step = function (s, dt) {
      if (s.kind === 'exit' || !(s.phase === 2 || s.phase === 4 || s.phase === 5)) return step.call(this, s, dt);
      const c = s.car, a = s.actor, H = a.H; if (c.exploded || c.removed || !a.alive || a.ragdoll || !H) return step.call(this, s, dt);
      s.pt += dt; const next = (p) => { s.phase = p; s.pt = 0; };
      const [dx, dz] = this.toWorld(c, c.doorLocal[0], c.doorLocal[1]), [sx, sz] = this.toWorld(c, c.seatLocal[0], c.seatLocal[1]), face = this.sideHeading(c);
      if (s.phase === 2) {   // grab the handle, lean back as the door swings past
        const k = clamp(s.pt / 0.55, 0, 1), back = Math.sin(k * Math.PI) * 0.32, ox = Math.cos(c.h) * back, oz = -Math.sin(c.h) * back;
        if (s.pt > 0.12 && !s._click) { s._click = true; c.doorTarget = 1; Sound.burst(0.06, 2200, 2, 0.25, 'bandpass', dx, 1, dz, 0); }
        this.place(a, dx + ox, dz + oz, a.h + angDiff(a.h, face) * Math.min(1, dt * 10)); animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); this.pose(H, k < 0.5 ? 'reach' : 'pull', k < 0.5 ? 1 : (k - 0.5) * 0.8);
        if (s.pt > 0.55) { next(s.kind === 'jack' ? 3 : 4); if (s.kind === 'jack') this.beginPull(s); } return;
      }
      if (s.phase === 4) {   // turn toward the front, step in, duck, sit
        const T = 0.9, k = clamp(s.pt / T, 0, 1), mv = smooth(clamp((k - 0.15) / 0.75, 0, 1));
        a.x = lerp(dx, sx, mv); a.z = lerp(dz, sz, mv); a.y = c.y + 0.04 * mv; a.h = face + angDiff(face, c.h) * smooth(clamp(k / 0.5, 0, 1)); a.sync();
        animateHuman(H, dt, { spd: 0, aim: 0, pitch: 0, punch: 0 }); CarEntry.pose(H, k);
        if (s.pt > T) { H.root.visible = false; c.seqHideBust = false; if (s.onInside) s.onInside(); next(5); } return;
      }
      if (s.phase === 5) {   // pull the door shut: a beat, then a solid thunk
        if (s.pt > 0.12) c.doorTarget = 0;
        if (s.pt > 0.32 && !s._thunk) { s._thunk = true; Sound.burst(0.09, 260, 1.4, 0.6, 'lowpass', c.x, 1, c.z, 0); Sound.burst(0.05, 1800, 2, 0.18, 'bandpass', c.x, 1, c.z, 0); }
        if (s.pt > 0.42) { s.done = true; if (s.onDone) s.onDone(); } return;
      }
    };
  }
};

/* ---------- More cutscenes: first visits to Kingsway, the airport and the racing club ---------- */
const MoreScenes = {
  t: 0,
  defs() {
    const kings = (n) => typeof gangLook === 'function' ? gangLook('kings') : (typeof GANG_LOOK === 'function' ? GANG_LOOK() : randomLook());
    const pilot = Object.assign(randomLook(), { top: 3, topColor: '#1b2a4a', shirtColor: '#f4f4f4', pants: '#1b2a4a', hat: 1, hatColor: '#1b2a4a' });
    const marshal = Object.assign(randomLook(), { top: 1, topColor: '#f1c40f', pants: '#222', hat: 1, hatColor: '#111' });
    return {
      kingsway: { actors: { player: { name: 'You', look: 'player', pos: [0, 0, 0], h: 'dre' }, dre: { name: 'Dre', look: kings(), pos: [-0.7, 0, 3.4], h: 'player' }, tiny: { name: 'Tiny', look: kings(), pos: [1.0, 0, 3.9], h: 'player' }, k3: { look: kings(), pos: [1.9, 0, 2.9], h: 'player' } },
        shots: [
          { dur: 4.5, title: 'KINGSWAY', sub: 'The east side. Kings hold the south, Lions hold the north.', cam: { from: [8, 7, 1], to: [5, 2.6, 1.4], look: [0.2, 1.4, 2.2], fov: 50 } },
          { dur: 4, cam: { from: [-1.1, 1.75, -1.5], look: 'dre', fov: 38 }, pose: { dre: 'arms' }, lines: [['Dre', 'Hold up. You ain\'t from round here.']] },
          { dur: 4, cam: { from: [2.6, 1.7, 6.2], look: 'player', fov: 40 }, lines: [['Tiny', 'Relax, Dre. That\'s Russel\'s driver. The chip man.']] },
          { dur: 4, cam: { from: [-1.1, 1.75, -1.5], look: 'dre', fov: 36 }, lines: [['Dre', 'Russel? ...Man does make good chips.'], ['Dre', 'Aight. Welcome to Kingsway. Keep your piece holstered round here and we\'re cool.']] },
          { dur: 4, cam: { from: [3.8, 2.1, 0.6], look: 'tiny', fov: 40 }, pose: { tiny: 'point' }, lines: [['Tiny', 'And if the Lions give you grief up north — that\'s on you, not us.']] }
        ] },
      airport: { actors: { player: { name: 'You', look: 'player', pos: [0, 0, 0], h: 'gus' }, gus: { name: 'Captain Gus', look: pilot, pos: [0.4, 0, 3.0], h: 'player' } },
        shots: [
          { dur: 4.5, title: 'HALCYON INTERNATIONAL', sub: 'Two runways. One very tired air-traffic controller.', cam: { from: [-14, 12, -4], to: [-7, 4, 0], look: [0.2, 1.5, 1.5], fov: 50 } },
          { dur: 4, cam: { from: [-1.0, 1.7, -1.4], look: 'gus', fov: 36 }, lines: [['Captain Gus', 'You\'re the one who parked a Skylark on taxiway C. Twice.']] },
          { dur: 4, cam: { from: [2.4, 1.7, 4.8], look: 'player', fov: 40 }, pose: { gus: 'point' }, lines: [['Captain Gus', 'Planes are in the hangars. Pull the mouse back to climb — don\'t ask why, it\'s tradition.']] },
          { dur: 4, cam: { from: [-1.0, 1.7, -1.4], look: 'gus', fov: 36 }, lines: [['Captain Gus', 'And whatever you do, don\'t fly under the blimp. President Shadong takes it personally.']] }
        ] },
      racing: { actors: { player: { name: 'You', look: 'player', pos: [0, 0, 0], h: 'vee' }, vee: { name: 'Vee', look: marshal, pos: [-0.5, 0, 3.0], h: 'player' } },
        shots: [
          { dur: 4.5, title: 'HALCYON RACING CLUB', sub: 'Bring your fastest car. Leave your common sense.', cam: { from: [9, 8, -3], to: [5, 3, 0], look: [0, 1.5, 1.5], fov: 50 } },
          { dur: 4, cam: { from: [1.0, 1.7, -1.4], look: 'vee', fov: 36 }, pose: { vee: 'arms' }, lines: [['Vee', 'New face. Rules are simple: pick a race, bring a car from your garage, pay the entry.'], ['Vee', 'Win and you take home six times the fee. Second gets double.']] },
          { dur: 4, cam: { from: [-2.4, 1.7, 4.8], look: 'player', fov: 40 }, pose: { vee: 'point' }, lines: [['Vee', 'Crash into my grandstand and you\'re banned. Again.']] }
        ] }
    };
  },
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = 1;
    if (typeof Scene === 'undefined' || typeof SCENES === 'undefined' || Scene.active || Cutscene.active || G.mode !== 'play' || G.paused) return;
    const P = G.player; if (!P || !P.alive || (typeof Missions !== 'undefined' && Missions.active) || (typeof Wanted !== 'undefined' && Wanted.level > 0)) return;
    const car = P.inCar; if (car && car.speed > 3) return; const x = car ? car.x : P.x, z = car ? car.z : P.z, h = car ? car.h : P.h;
    if (!this.added) { this.added = true; Object.assign(SCENES, this.defs()); }
    let key = null;
    if (!Scene.seen.kingsway && typeof Gangs !== 'undefined' && Gangs.inHood && Gangs.inHood(x, z) && World.districtAt && World.districtAt(x, z) === 'Kingsway') key = 'kingsway';
    else if (!Scene.seen.airport && World.inAirport && World.inAirport(x, z, 30)) key = 'airport';
    else if (!Scene.seen.racing && World.locs && World.locs.racing && Math.hypot(World.locs.racing.x - x, World.locs.racing.z - z) < 14) key = 'racing';
    if (!key) return;
    // anchor the set where you are standing, facing the way you face, with the cast in front of you
    SCENES[key].at = { x, z, h: h || 0 }; Scene.story(key);
  }
};

(function () {
  try { CarEntry.install(); } catch (e) { }
  let last = performance.now();
  const loop = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    try { if (typeof G !== 'undefined' && G.mode === 'play' && !G.paused && !(typeof Cutscene !== 'undefined' && Cutscene.active)) Birds.update(dt); } catch (e) { }
    try { if (typeof G !== 'undefined') MoreScenes.update(dt); } catch (e) { }
    requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  // birds can be shot: check each player bullet against the flocks before it carries on
  try { if (typeof Combat !== 'undefined' && typeof Combat.fire === 'function') { const fire = Combat.fire;
    Combat.fire = function (shooter, w, ox, oy, oz, tx, ty, tz, isPlayer) { try { if (isPlayer) { const dx = tx - ox, dy = ty - oy, dz = tz - oz, l = Math.hypot(dx, dy, dz) || 1; Birds.shoot(ox, oy, oz, dx / l, dy / l, dz / l); } } catch (e) { } return fire.apply(this, arguments); }; } } catch (e) { }
})();

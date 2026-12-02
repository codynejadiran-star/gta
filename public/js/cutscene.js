'use strict';
/* ================= Cutscene: Brother Amen looks down from the clouds ================= */
// Russel's old teacher, Brother Amen, a former monk, appears in the sky after each job and gives Russel the thumbs up.
const AMEN_LINES = [
  ['Well done, Russel. You are doing the right thing.', 'Thanks, Amen. I try, hey.'],
  ['Good work, my old student. Straighten the bow tie, though.', '…It IS straight, Teacher.'],
  ['I taught you well, Russel. Well. Mostly well.', 'I\'ll take mostly, Teacher.'],
  ['Honest work, honest chips. Carry on, Russel.', 'Will do, Amen. Cheers.'],
  ['The Lord sees all, Russel. Including the chips.', 'Ja, they\'re salt and vinegar, Amen. Very holy.'],
  ['You are on the right path, Russel. Turn left at the lights.', 'Thanks, Amen.'],
  ['A good deed today, Russel. Keep it up.', 'Always, Teacher.'],
  ['Victor Plume is no match for a real bow tie. Go well, Russel.', 'Go well, Amen.']
];
const FINAL_LINE = ['Port Halcyon is safer tonight, Russel. You did the right thing, all of it.', 'Thank you, Amen. Same time next week?'];

function amenGlowTex() {
  return MatCache.__amenGlowTex || (MatCache.__amenGlowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.25, 'rgba(255,236,170,0.75)'); gr.addColorStop(0.6, 'rgba(255,215,130,0.22)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  })());
}

function makeAmen() {
  const T = THREE;
  const look = { skin: '#e9c3a4', hair: 0, hairColor: '#f2f0ea', top: 1, topColor: '#5a3e26', pants: '#5a3e26', shoes: '#3a2a1a', hat: 0, build: 1, extra: 0, stubble: true, beard3d: true, sideHair: true, age: true, smile: true, eye: '#6a8fb8', headScale: [1.02, 1.04, 1.04], girth: 1.02 };
  const H = makeHuman(look);
  const root = new T.Group(); root.add(H.root);
  const wool = new T.MeshStandardMaterial({ color: 0x5a3e26, map: Tex.tweed(), roughness: 1 });
  const rope = new T.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.9 });
  const white = new T.MeshStandardMaterial({ color: 0xf4f2ec, map: Tex.buzz(), roughness: 1 });
  const mk = (geo, mat, parent, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // floor-length habit over the legs
  const robePts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; robePts.push(new T.Vector2(0.17 + Math.pow(t, 1.4) * 0.24 + Math.sin(t * Math.PI) * 0.02, 1.02 - t * 1.0)); }
  mk(new T.LatheGeometry(robePts, 22), wool, H.root, 0, 0, 0).scale.z = 0.85;
  // rope belt with hanging knotted ends
  const belt = mk(new T.TorusGeometry(0.2, 0.018, 6, 22), rope, H.hips, 0, 0.06, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(H.bw, 0.8 * H.bd, 1);
  for (const s of [0.05, -0.03]) { const c = mk(new T.CylinderGeometry(0.012, 0.012, 0.55, 6), rope, H.hips, s, -0.22, 0.17); c.rotation.z = s; for (const k of [0.12, -0.05, -0.22]) mk(new T.SphereGeometry(0.024, 6, 5), rope, c, 0, k, 0); }
  // hood folded behind the neck, scapular down the front
  const hood = mk(new T.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), wool, H.torso, 0, 0.5, -0.12); hood.rotation.x = -2.2; hood.scale.set(1.3, 0.8, 1.1);
  const col = mk(new T.TorusGeometry(0.12, 0.04, 6, 18), wool, H.torso, 0, 0.53, 0); col.rotation.x = Math.PI / 2;
  mk(new T.BoxGeometry(0.22, 0.85, 0.02), wool, H.torso, 0, 0.12, 0.15);
  // wide monk sleeves
  for (const el of [H.elL, H.elR]) mk(new T.CylinderGeometry(0.1, 0.065, 0.24, 12), wool, el, 0, -0.17, 0);
  // long white beard
  const beard = mk(new T.ConeGeometry(0.085, 0.24, 10), white, H.head, 0, 0.0, 0.07); beard.rotation.x = Math.PI + 0.25; beard.scale.z = 0.7;
  mk(new T.BoxGeometry(0.075, 0.016, 0.02), white, H.head, 0, 0.088, 0.11);   // moustache
  // Bible in the left hand
  const leather = new T.MeshStandardMaterial({ color: 0x2a1610, roughness: 0.6 }), pages = new T.MeshStandardMaterial({ color: 0xf3ead2, roughness: 0.9 }), gold = new T.MeshStandardMaterial({ color: 0xe8c45c, metalness: 0.9, roughness: 0.25, emissive: 0x6b4a10 });
  const book = new T.Group(); book.position.set(0, -0.33, 0.06); book.rotation.set(0.3, 0, 0.1); H.elL.add(book);
  mk(new T.BoxGeometry(0.17, 0.235, 0.05), leather, book, 0, 0, 0); mk(new T.BoxGeometry(0.162, 0.225, 0.054), pages, book, 0.006, 0, 0);
  mk(new T.BoxGeometry(0.012, 0.09, 0.004), gold, book, 0, 0.01, 0.028); mk(new T.BoxGeometry(0.055, 0.012, 0.004), gold, book, 0, 0.03, 0.028);
  // wooden crucifix on a cord, held in the left hand alongside the Bible (kept upright every frame)
  const wood = new T.MeshStandardMaterial({ color: 0x7a4f2a, roughness: 0.7 });
  const cross = new T.Group(); H.elL.add(cross); cross.position.set(0.06, -0.36, 0.1);
  mk(new T.CylinderGeometry(0.004, 0.004, 0.12, 5), rope, cross, 0, -0.06, 0);
  mk(new T.BoxGeometry(0.022, 0.16, 0.018), wood, cross, 0, -0.2, 0); mk(new T.BoxGeometry(0.1, 0.022, 0.018), wood, cross, 0, -0.165, 0); mk(new T.BoxGeometry(0.008, 0.03, 0.006), gold, cross, 0, -0.17, 0.011);
  // big, clear thumbs up on the right hand
  const fist = mk(new T.SphereGeometry(0.06, 10, 8), skinMat(H.C.skin), H.elR, 0, -0.33, 0.0); fist.scale.set(1, 0.95, 0.9);
  const thumb = mk(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.019, 0.07, 4, 8) : new T.CylinderGeometry(0.02, 0.02, 0.1, 8), skinMat(H.C.skin), H.elR, 0.0, -0.41, 0.0);
  // halo + aura
  const halo = mk(new T.TorusGeometry(0.2, 0.012, 8, 40), new T.MeshBasicMaterial({ color: 0xffe9a8 }), H.head, 0, 0.3, -0.14); halo.rotation.x = 0.25;
  const aura = new T.Mesh(new T.PlaneGeometry(4.2, 4.2), new T.MeshBasicMaterial({ map: amenGlowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); aura.position.set(0, 1.1, -0.6); root.add(aura);
  // cloud bank under his feet
  const cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 0.55, transparent: true, opacity: 0.96, fog: false });
  const r = mulberry32(77);
  for (let k = 0; k < 22; k++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.6, s = 0.35 + r() * 0.55; const c = new T.Mesh(new T.SphereGeometry(1, 12, 9), cloudMat); c.scale.set(s * 1.4, s * 0.7, s * 1.2); c.position.set(Math.cos(a) * d, -0.05 + r() * 0.25, Math.sin(a) * d * 0.8); root.add(c); }
  // make him heavenly: warm emissive glow on every material, no fog
  root.traverse(o => { if (!o.isMesh || o === aura) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const out = ms.map(m => { const c = m.clone(); c.fog = false; if (c.emissive && c !== cloudMat && o.material !== cloudMat) { const base = c.color ? c.color.clone() : new T.Color(1, 1, 1); c.emissive = base.multiplyScalar(0.45).add(new T.Color(0.12, 0.1, 0.05)); c.emissiveMap = c.map || null; c.emissiveIntensity = 1; } return c; });
    o.material = Array.isArray(o.material) ? out : out[0]; o.castShadow = false; o.receiveShadow = false; });
  return { root, H, cross, halo, aura, thumb };
}

const Cutscene = {
  active: null,
  el() {
    if (this._el) return this._el;
    const d = document.createElement('div'); d.id = 'cutscene';
    d.innerHTML = '<div class="bar top"></div><div class="bar bot"></div><div class="flash"></div><div class="line"></div><div class="skip">Space · skip</div>';
    document.body.appendChild(d); this._el = d; return d;
  },
  play(opts = {}, done) {
    if (this.active || !G.russel || !G.scene) { if (done) done(); return; }
    const T = THREE, R = G.russel, el = this.el();
    const fwd = [Math.sin(R.h), Math.cos(R.h)];
    const amen = makeAmen(); const S = 15;
    amen.root.scale.setScalar(S);
    const ax = R.x - fwd[0] * 26, az = R.z - fwd[1] * 26, ay = 78;
    amen.root.position.set(ax, ay, az); amen.root.rotation.order = 'YXZ'; amen.root.rotation.y = R.h; amen.root.rotation.x = 0.32;   // facing the same way Russel faces, leaning down toward him
    G.scene.add(amen.root);
    // god rays from the cloud down to Russel
    const ray = new T.Mesh(new T.CylinderGeometry(3, 22, 1, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    G.scene.add(ray);
    const lines = opts.final ? FINAL_LINE : AMEN_LINES[(opts.idx || 0) % AMEN_LINES.length];
    el.classList.add('on'); document.body.classList.add('cine');
    this.active = { t: 0, amen, ray, R, fwd, done, lines, said: 0, base: { fov: G.camera.fov }, amenPos: [ax, ay, az], dur: 13 };
    Sound.heavenly && Sound.heavenly();
  },
  end() {
    const A = this.active; if (!A) return; this.active = null;
    G.scene.remove(A.amen.root); G.scene.remove(A.ray);
    const el = this.el(); el.classList.remove('on'); document.body.classList.remove('cine'); el.querySelector('.line').innerHTML = ''; el.querySelector('.flash').style.opacity = 0;
    G.camera.fov = A.base.fov; G.camera.updateProjectionMatrix();
    if (A.R && A.R.H) { A.R.H.head.rotation.x = 0; }
    if (A.done) A.done();
  },
  say(who, text) { this.el().querySelector('.line').innerHTML = '<b>' + esc(who) + '</b> ' + esc(text); },
  update(raw) {
    const A = this.active; if (!A) return false;
    A.t += raw; const t = A.t, el = this.el(), C = G.camera, R = A.R, H = R.H, am = A.amen;
    if (t > 1.2 && (Input.hit('Space') || Input.hit('Enter') || Input.hit('Escape'))) { this.end(); return true; }
    // blinding flash: in fast, hold, fade; a second, softer flash when he leaves
    const fl = t < 0.35 ? t / 0.35 : t < 0.9 ? 1 : t < 2.4 ? 1 - (t - 0.9) / 1.5 : t > A.dur - 1.1 ? clamp((t - (A.dur - 1.1)) / 0.4, 0, 1) * clamp((A.dur - t) / 0.5, 0, 1) : 0;
    el.querySelector('.flash').style.opacity = fl.toFixed(3);
    // camera: in front of Russel at chest height, then crane up over his shoulder to the sky
    const hx = R.x, hz = R.z, hy = (R.y || 0) + 1.6;
    const camX = hx + A.fwd[0] * 4.2 + A.fwd[1] * 1.2, camZ = hz + A.fwd[1] * 4.2 - A.fwd[0] * 1.2;
    const up = smooth(clamp((t - 2.6) / 2.2, 0, 1)), back = smooth(clamp((t - (A.dur - 2.6)) / 1.4, 0, 1));
    const [ax, ay, az] = A.amenPos;
    const look = up * (1 - back);
    const tx = lerp(hx, ax, look), ty = lerp(hy, ay + 20, look), tz = lerp(hz, az, look);
    const cy = lerp(1.3, 0.9, look);
    C.position.set(camX, (R.y || 0) + cy, camZ); C.lookAt(tx, ty, tz);
    G.cam = { x: camX, y: (R.y || 0) + cy, z: camZ, lx: tx - camX, ly: ty - cy, lz: tz - camZ };
    const zoom = smooth(clamp((t - 5.2) / 2.5, 0, 1)) * (1 - back);
    C.fov = lerp(A.base.fov, 34, zoom); C.updateProjectionMatrix();
    // Russel looks up in awe, then gives a small nod
    H.head.rotation.x = -0.75 * smooth(clamp((t - 1.6) / 1.2, 0, 1)) + (t > A.dur - 2.4 ? Math.sin((t - (A.dur - 2.4)) * 7) * 0.15 * clamp(A.dur - 1.2 - t, 0, 1) : 0);
    R.H.root.rotation.y = R.h;
    // Amen: gentle float, Bible held to chest, thumbs up at the key beat
    const ap = am.H, k = smooth(clamp((t - 6.4) / 0.7, 0, 1));
    am.root.position.y = ay + Math.sin(t * 1.3) * 0.8 + (t > A.dur - 1.4 ? (t - (A.dur - 1.4)) * 30 : 0);
    ap.shL.rotation.set(-0.55, 0, 0.18); ap.elL.rotation.set(-1.45, 0, 0);
    ap.shR.rotation.set(lerp(-0.1, -1.25, k), 0, lerp(-0.12, -0.25, k)); ap.elR.rotation.set(lerp(-0.2, -1.95, k), 0, 0);
    ap.head.rotation.x = 0.28; ap.head.rotation.y = Math.sin(t * 0.6) * 0.05;
    am.thumb.visible = k > 0.5;
    // keep the crucifix hanging upright relative to Amen
    const q = new THREE.Quaternion(), rq = new THREE.Quaternion(); am.cross.parent.getWorldQuaternion(q); am.root.getWorldQuaternion(rq); am.cross.quaternion.copy(q.invert().multiply(rq));
    am.halo.rotation.z = t * 0.6; am.aura.lookAt(C.position); am.aura.material.opacity = clamp((t - 2) / 1.5, 0, 1) * (t > A.dur - 1.4 ? clamp((A.dur - t) / 0.8, 0, 1) : 1);
    am.root.visible = t > 0.8;
    // light shaft
    const ray = A.ray, rh = am.root.position.y - 1; ray.position.set((ax + hx) / 2, rh / 2, (az + hz) / 2); ray.scale.set(1, rh, 1);
    ray.lookAt(ax, am.root.position.y, az); ray.rotateX(Math.PI / 2); ray.material.opacity = 0.16 * clamp((t - 1.5) / 1.5, 0, 1) * (1 - back);
    if (G.bloom) G.bloom.strength = Math.max(G.bloom.strength, 0.9 * look + fl * 1.5);
    // dialogue
    if (A.said === 0 && t > 6.6) { A.said = 1; this.say('Brother Amen', A.lines[0]); }
    if (A.said === 1 && t > 9.9) { A.said = 2; this.say('Russel', A.lines[1]); }
    if (t >= A.dur) this.end();
    return true;
  }
};
function smooth(x) { return x * x * (3 - 2 * x); }

/* ================= Rare drive-by: Russel cruises past in the Bowtie Mobile and waves ================= */
Object.assign(Cutscene, {
  lastDrive: -1e9,
  driveTick(dt) { // roughly once every 40+ minutes of free roam, at most once an hour
    if (this.active || Missions.active || (typeof Oddballs !== 'undefined' && Oddballs.active) || Flight.active || Wanted.level || Phone.open || HUD.modalOpen) return;
    const P = G.player; if (!P || !P.alive || P.ragdoll) return;
    this._dT = (this._dT || 0) + dt; if (this._dT < 60) return; this._dT = 0;
    if (G.t - this.lastDrive < 3600 || G.t < 300) return;
    if (Math.random() < 0.025) this.playDrive();
  },
  playDrive() {
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    let s = null; for (let k = 0; k < 30 && !s; k++) { const c = World.randomLane(px, pz, 12, 45); if (c && !World.collideCircle(c.x, c.z, 2.5, 0).hit) s = c; } if (!s) return false;
    this.lastDrive = G.t;
    const T = THREE, fx = Math.sin(s.h), fz = Math.cos(s.h), rx = Math.cos(s.h), rz = -Math.sin(s.h);
    const car = new Car('sixtyone', s.x - fx * 45, s.z - fz * 45, s.h, 0x7d1d2c); car.mission = true; car.noTraffic = true; car.driver = 'npc'; car.ai = null; car.setBust(Object.assign({}, RUSSEL_LOOK)); Vehicles.add(car);
    // the Bowtie Mobile: a giant striped bow tie strapped to the roof, gold trim, vanity plate
    const tieMat = typeof Tex.stripeTie === 'function' ? new T.MeshLambertMaterial({ map: Tex.stripeTie() }) : new T.MeshLambertMaterial({ color: 0xb0182a });
    const bow = new T.Group(); for (const sd of [1, -1]) { const w = new T.Mesh(new T.ConeGeometry(0.55, 1.1, 4), tieMat); w.rotation.z = sd * Math.PI / 2; w.position.x = sd * 0.55; w.scale.set(1, 1, 0.45); bow.add(w); }
    const knot = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), tieMat); knot.scale.set(1, 1.1, 0.7); bow.add(knot); bow.rotation.y = Math.PI / 2;
    bow.position.set(0, (car.cab.yb || 1) + 0.75, (car.cab.z0 + car.cab.z1) / 2); car.body.add(bow);
    const pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.4, 6), new T.MeshLambertMaterial({ color: 0xc9a34a })); pole.position.set(0, (car.cab.yb || 1) + 0.4, (car.cab.z0 + car.cab.z1) / 2); car.body.add(pole);
    // waving arm out of the driver's window
    const [sx, sz] = car.seatLocal, side = Math.sign(sx) || 1, arm = new T.Group(); arm.position.set(side * (car.def.W / 2 - 0.05), (car.cab.yb || 1) + 0.02, sz + 0.1);
    const sleeve = new T.Mesh(new T.CylinderGeometry(0.05, 0.045, 0.42, 8), new T.MeshLambertMaterial({ color: 0x5d6166, map: Tex.tweed() })); sleeve.position.y = 0.21; arm.add(sleeve);
    const hand = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), skinMat(RUSSEL_LOOK.skin)); hand.scale.set(0.8, 1.2, 0.45); hand.position.y = 0.47; arm.add(hand); arm.rotation.z = -side * 0.5; car.body.add(arm);
    // camera on the kerb, a few metres off the lane, near the player
    const camX = s.x + rx * 7 * side + fx * 4, camZ = s.z + rz * 7 * side + fz * 4;
    const el = this.el(); el.classList.add('on'); document.body.classList.add('cine');
    this.active = { kind: 'drive', t: 0, dur: 9.5, car, arm, s, fx, fz, camX, camZ, R: { x: camX, z: camZ }, base: { fov: G.camera.fov }, said: 0 };
    return true;
  }
});
(function () { // extend update/end for the drive-by
  const upd = Cutscene.update.bind(Cutscene), end = Cutscene.end.bind(Cutscene);
  Cutscene.update = function (raw) {
    const A = this.active; if (A && (A.kind === 'bossamen' || A.kind === 'blessing')) { try { return BossFight.cut(A, raw); } catch (e) { console.error('Boss cutscene failed:', e); if (A.kind === 'blessing') { try { BossFight.endCut(A); } catch (e2) { this.active = null; } BossFight.victory(); } else BossFight.recover(A); return false; } }
    if (!A || A.kind !== 'drive') return upd(raw);
    A.t += raw; const t = A.t, C = G.camera, c = A.car;
    if (t > 1 && (Input.hit('Space') || Input.hit('Enter') || Input.hit('Escape'))) { this.end(); return true; }
    const d = -45 + t * 10.5 - (t > 4 && t < 5.6 ? (t - 4) * 3 : t >= 5.6 ? 4.8 : 0);       // eases off a touch as he passes you
    c.x = A.s.x + A.fx * d; c.z = A.s.z + A.fz * d; c.h = A.s.h; c.y = World.groundY(c.x, c.z); c.wheelRot = (c.wheelRot || 0) + raw * 10.5 / (c.wr || 0.34); c.steer = 0; c.sync();
    if (c.bust) c.bust.visible = true;
    A.arm.rotation.x = 0; A.arm.rotation.z = -(Math.sign(c.seatLocal[0]) || 1) * (0.9 + Math.sin(t * 9) * 0.45);   // the wave
    const tx = c.x, ty = 1.2, tz = c.z; C.position.set(A.camX, 1.35, A.camZ); C.lookAt(tx, ty, tz);
    const close = clamp(1 - Math.hypot(c.x - A.camX, c.z - A.camZ) / 40, 0, 1); C.fov = lerp(A.base.fov, 42, close * 0.8); C.updateProjectionMatrix();
    G.cam = { x: A.camX, y: 1.35, z: A.camZ, lx: tx - A.camX, ly: ty - 1.35, lz: tz - A.camZ };
    Sound.setEngine(true, 0.35 + close * 0.25, 0.3, CAR.sixtyone);
    if (A.said === 0 && t > 3.2) { A.said = 1; this.say('Russel', pick(['Good day lads!', 'Hello gass!']) + ' ' + pick(['Lovely day for it!', 'Just popping out for chips!', 'Bowtie Mobile, baby!', 'Don\'t mind me!'])); Sound.horn(c.x, 1, c.z); }
    if (A.said === 1 && t > 6.8) { A.said = 2; this.say('', ''); }
    if (t >= A.dur) this.end();
    return true;
  };
  Cutscene.end = function () {
    const A = this.active; if (!A || A.kind !== 'drive') return end();
    this.active = null; A.car.remove();
    const el = this.el(); el.classList.remove('on'); document.body.classList.remove('cine'); el.querySelector('.line').innerHTML = '';
    G.camera.fov = A.base.fov; G.camera.updateProjectionMatrix(); Sound.setEngine(false, 0, 0);
    if (!this._droveOnce) { this._droveOnce = true; setTimeout(() => HUD.toast('You spotted the Bowtie Mobile! (very rare)'), 600); Activities.addXP(150, 'rare sighting'); }
  };
})();

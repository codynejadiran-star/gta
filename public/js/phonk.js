'use strict';
/* ================= Gods of Phonk: Rylan & Cody, Chapter II, and the Phonk Suit (admin) ================= */
const PHONK_PURPLE = 0xa64dff;
const PHONK_HOME = { x: nodeC(7) + CITY.RH + 19, z: nodeC(7) + CITY.RH + 47 };   // Central Park, west half, clear of the bandstand
const PHONK_SPEAK = { R: ['RYLAN', '#c77dff'], C: ['CODY', '#8fd3ff'] };
const HUSH_LOOK = { skin: '#d8d2cc', hair: 0, hairColor: '#d8d8d8', top: 3, topColor: '#b9bdc4', shirtColor: '#1b1c20', pants: '#9ea3ab', shoes: '#dcdcdc', hat: 3, hatColor: '#8d9198', build: 1, extra: 0, eye: '#f2f2f2', specs: true };
const CHOIR_LOOK = (rng = Math.random) => ({ skin: Math.floor(rng() * 6), hair: 1, hairColor: 0, top: 2, topColor: '#d9dbe0', pants: '#b7bbc2', shoes: '#f4f4f4', hat: 2, hatColor: '#eeeeee', build: Math.floor(rng() * 3), extra: rng() < 0.4 ? 1 : 0 });
const PHONK_FAIL = ['Unlucky, bro. Run it back.', 'That was not very phonk of you. Again.', 'Cody is disappointed. He won\'t say it. But he is.', 'The Council saw that. Nah, they didn\'t. Go again.'];
const PHONK_IDLE = [['C', 'The Council\'s gone. Turns out we\'re in charge of phonk now. Weird.'], ['R', 'Russel and Brother Amen held the line until we got back. Absolute legends.'], ['R', 'The Council says you\'re a legend now. Officially. There\'s a plaque. It\'s purple.'], ['C', 'Port Halcyon\'s bass is safe. Go do normal-person stuff. Get chips with Russel.'], ['R', 'If anyone ever tries to mute this city again, you know where we float.'], ['C', '...'], ['R', 'Cody\'s meditating. Or asleep. Hard to tell with the eyes.']];

/* ---- Chapter II job list ---- */
const ph = (def, extra) => Object.assign(def, { phonk: true }, extra || {});
const PHONK_STORY = [
  () => ph(jobCrew({ title: 'Cowbell Recovery', reward: 30000, gang: 'Silent Choir', item: 'the Sacred Cowbell', block: [11, 12], crew: ['smg', 'pistol', 'ar', 'smg', 'shotgun', 'ar'], gift: ['ar', 210], returnTo: () => PHONK_HOME, returnName: 'the Gods of Phonk',
    intro: [['C', 'Yo. You\'re the one who sent Victor Plume to jail? Russel would not stop talking about you.'], ['R', 'We\'re the Gods of Phonk. I\'m Rylan, he\'s Cody. Don\'t stare at the eyes. They just do that.'],
      ['C', 'The Phonk Council sent us down here. Someone\'s draining the bass out of Port Halcyon.'], ['R', 'It\'s the Hush. Used to be on the Council. Now he reckons the whole world should be on mute. Psycho behaviour.'],
      ['C', 'His crew, the Silent Choir, nicked the Sacred Cowbell. No cowbell, no phonk. They\'re in the park down in Eastshore.'], ['R', 'Take this rifle. Bring the cowbell back here. Don\'t ring it. Seriously, don\'t ring it.']],
    pass: 'THE COWBELL. Bro. Listen to that. That\'s the sound of the universe.', after: ['Unknown number', 'You have taken something that was never yours to ring. Shhhh. — H.'] }),
    { speaker: 'Rylan', hints: [['The Silent Choir are at the red marker. Grey tracksuits. They don\'t talk much.'], ['Light them up. Use cover, they\'ve got rifles.'], ['Cowbell\'s the yellow box. Walk over it.'], ['Bring it to us in Central Park — follow the purple marker on your map.']] }),
  () => ph(jobCourier({ title: 'Bass Drop', reward: 26000, stops: 7, time: 170, bonus: 4, carId: 'bruiser', color: 0x6a0dad,
    intro: [['R', 'Okay so the Hush drained the bass from half the city. Car stereos. Clubs. Even the ice-cream van just goes "ding" now. Tragic.'], ['C', 'We loaded seven phonk speakers into the Phonk Mobile. Purple Bruiser, out front of Russel\'s.'],
      ['R', 'Hit every drop point before the timer runs out. Each one you hit, the bass comes back to that block.'], ['C', 'Drive fast. The phonk is impatient.']],
    pass: 'Listen. You hear that? That\'s seven blocks of bass. People are nodding in the streets.' }),
    { speaker: 'Cody', hints: [['The Phonk Mobile is the purple Bruiser outside the Velvet Bow. Press F.'], ['Drive through each marker. Handbrake round the corners — Space.']] }),
  () => ph(jobSteal({ title: 'Heavy Phonk', reward: 40000, carId: 'tank', block: { bi: 15, bj: 14 }, side: 'S', heat: 3, minHp: 0.12, noBaseFire: true,
    dest: () => { const p = curbPoint(7, 7, 'S'); p.x = PHONK_HOME.x; return p; }, destName: 'the Gods of Phonk (Central Park)',
    intro: [['R', 'Big plan. The Hush is scared of one thing: noise. And nothing is louder than a tank.'], ['C', 'Fort Garrison has a tank parked out on the road by the motor pool. Grab it.'],
      ['R', 'Bring it to us. We\'re gonna charge the cannon with phonk energy. The army will be mad. Don\'t care.'], ['C', 'You\'ll get three stars the second you climb in. Lose them before you drop it off.']],
    pass: 'Phonk-charged tank. When this thing fires, it plays a bass drop. The Hush is cooked.', after: ['Fort Garrison', 'ATTENTION: One (1) Warden MBT is missing. If found, please do not let it play music. — Halcyon Guard'] }),
    { noBaseFire: true, speaker: 'Rylan', hints: [['The tank\'s at Fort Garrison — the yellow dot, out on the road. Press F to climb in.'], ['Mouse aims the turret, left click fires. Lose the stars, then bring it to the park.'], ['Get back in the tank, bro.']] }),
  () => ph(jobChase({ title: 'Mute Point', reward: 35000, target: 'Mute', carId: 'strada', color: 0x141414, speed: 36,
    intro: [['C', 'The Hush has a lieutenant. Goes by Mute. Never said a word in his life. Drives a black Marrano Strada.'], ['R', 'He\'s carrying the Hush\'s volume knob. Like, the actual knob. That\'s how he turned the city down.'],
      ['C', 'Stop that car. Get the knob. Turn it up.'], ['R', 'To eleven. Obviously.']],
    pass: 'Knob\'s ours. Cranked it. Port Halcyon is officially on max volume. Russel says his windows are vibrating. He\'s thrilled.', after: ['Unknown number', 'You took my knob. Fine. I will come to your little park myself. Shhhh. — H.'] }),
    { speaker: 'Cody', hints: [['Mute\'s Strada is the red dot. Grab something fast.'], ['Ram him or shoot the car until it smokes. Don\'t let him get away.']] }),
  () => ph(jobHeat({ title: 'Council Trial', reward: 40000, stars: 4,
    intro: [['R', 'Before the final fight, the Phonk Council wants proof you can handle pressure. Their words.'], ['C', 'Four stars. Then disappear. If you can survive that, you can survive the Hush.'],
      ['R', 'The Council is watching. Well, one of them is. The others are at lunch.']],
    pass: 'The Council approves. They voted. It was unanimous. Well, four to one. Greg never votes yes.' }),
    { speaker: 'Rylan', hints: [['Four stars. Cause chaos — police cars, officers, the lot.'], ['Now vanish. Break line of sight and lie low until the stars stop flashing.']] }),
  () => jobHush({ title: 'The Hush', reward: 150000,
    intro: [['C', 'He\'s here. The Hush just landed on the east side of Central Park with the whole Silent Choir.'], ['R', 'He wants to mute us. Permanently. Gods of Phonk, deleted. Not on our watch.'],
      ['C', 'We\'ll fight from here and zap whatever we can reach. You go straight for him.'], ['R', 'Watch out for his Silence Wave — when he goes "shhh", get back. Let\'s finish this, bro.']],
    pass: 'The Hush is down. The bass is back. The Phonk Council is literally crying. In purple. You\'re a God of Phonk now too, bro. Honorary.' })
];

/* ---- the finale: The Hush and the Silent Choir in Central Park ---- */
function jobHush(o) {
  return {
    kind: 'hush', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, phonk: true, phonkFinal: true, speaker: 'Cody',
    hints: [['The Hush is at the red marker — east side of Central Park.'], ['Take out the Choir and go for the Hush. Back off when he goes "shhh".']],
    start(M) {
      const cx = nodeC(8) + 40, cz = nodeC(7) + 40; this.c = { x: cx, z: cz }; this.peds = []; this.wave = 1; this.waveT = 6; this.stage = 0;
      this.hush = M.ped({ type: 'gang', look: Object.assign({}, HUSH_LOOK), weapon: 'lmg', x: cx, z: cz, hostile: true, state: 'guard', aggroR: 30, acc: 0.4, hp: 3200 }); this.hush.armor = 100; this.hush.phonkBoss = true;
      Phonk.dressHush(this.hush);
      this.spawnWave(M, 7);
      this.area = M.marker(cx, cz, 0xe74c3c, { r: 3, arrow: true }); M.blip(this.area, '#e74c3c', '', 8);
      M.obj('The Hush is attacking <b>Central Park</b>. Get there.');
    },
    spawnWave(M, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = rand(5, 14); const p = M.ped({ type: 'gang', look: CHOIR_LOOK(), weapon: pick(['smg', 'ar', 'ar', 'shotgun', 'ak']), x: this.c.x + Math.cos(a) * r, z: this.c.z + Math.sin(a) * r, hostile: true, state: this.stage ? 'attack' : 'guard', aggroR: 34, acc: 0.3, hp: 120 }); p.h = a + Math.PI; this.peds.push(p); if (this.stage) M.blip(p, '#e74c3c', '', 5); } },
    update(M, dt) {
      const P = G.player, H = this.hush, d = Math.hypot(P.x - this.c.x, P.z - this.c.z);
      if (this.stage === 0 && (d < 70 || !H.alive || this.peds.some(p => !p.alive || p.state === 'attack'))) {
        this.stage = 1; Markers.remove(this.area); M.clearBlips(); M.blip(H, '#c0c4cc', 'H', 8); this.peds.forEach(p => { M.blip(p, '#e74c3c', '', 5); p.state = 'attack'; }); H.state = 'attack';
        HUD.banner('THE HUSH', 'Ex-Phonk Council · wants the world on mute', '#d9dbe0'); HUD.subtitle('The Hush', 'Shhhhhhh.', 3); Phonk.bossBar(true); this.waveT = 9;
        M.obj('Defeat <b>the Hush</b>. The Gods of Phonk will cover you.');
      }
      if (this.stage !== 1) return;
      Phonk.bossBar(true, H.hp / H.maxHp);
      if (!H.alive) { Phonk.bossBar(false); return M.complete(); }
      // the Silence Wave
      this.waveT -= dt;
      if (this.waveT < 1.2 && !this.tele) { this.tele = true; HUD.subtitle('The Hush', pick(['Shhhhh.', 'Quiet.', 'Silence.', 'SHHHHHHH.']), 1.6); Sound.tone(140, 1.1, 0.12, 'sine', 0.4); }
      if (this.waveT <= 0) { this.waveT = rand(7, 10); this.tele = false; Phonk.silenceWave(H.x, H.z); }
      // reinforcements, twice
      if (this.wave < 3 && this.peds.every(p => !p.alive)) { this.wave++; this.spawnWave(M, 5); HUD.subtitle('Rylan (phonk link)', this.wave === 2 ? 'More Choir incoming! Keep moving!' : 'Last wave, bro! Send it!', 3); }
    }
  };
}

const Phonk = {
  idx: 0, met: false, spawned: false, group: null, gods: null, light: null, bolts: [], fx: [], zapT: 2, arcT: 0, nearHelp: false,
  save() { return { i: this.idx, m: this.met, w: this.warDone ? 1 : 0 }; },
  load(d) { d = d || {}; this.idx = clamp(+d.i || 0, 0, PHONK_STORY.length); this.met = !!d.m; this.warDone = !!d.w; },
  available() { return Missions.storyIdx >= STORY.length; },
  done() { return this.idx >= PHONK_STORY.length; },
  /* ---------- the two gods ---------- */
  tieTex() { return Tex.memo('phonkTie', () => { const [c, g] = Tex.cv(64, 256); g.fillStyle = '#151a2c'; g.fillRect(0, 0, 64, 256); g.strokeStyle = '#d4a017'; g.lineWidth = 7; for (let y = -64; y < 320; y += 38) { g.beginPath(); g.moveTo(-10, y); g.lineTo(74, y + 54); g.stroke(); } g.strokeStyle = '#6b5a2a'; g.lineWidth = 2; for (let y = -50; y < 320; y += 38) { g.beginPath(); g.moveTo(-10, y); g.lineTo(74, y + 54); g.stroke(); } return Tex.tex(c); }); },
  glowTex() { return Tex.memo('phonkGlow', () => { const [c, g] = Tex.cv(128); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, 'rgba(235,200,255,1)'); gr.addColorStop(0.25, 'rgba(170,80,255,.75)'); gr.addColorStop(1, 'rgba(90,0,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return Tex.tex(c, false); }); },
  glowMat(color = 0xffffff, op = 1) { return new THREE.SpriteMaterial({ map: this.glowTex(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }); },
  label(text, col) { const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d'); g.font = 'bold 34px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#a64dff'; g.shadowBlur = 14; g.fillStyle = col; g.fillText(text, 128, 30); g.fillText(text, 128, 30);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(1.9, 0.42, 1); return s; },
  makeGod(who) {
    const T = THREE, rylan = who === 'R';
    const look = rylan ? { skin: '#ecc4a4', hair: 2, hairColor: '#2a1a10', top: 3, topColor: '#e8eaf0', shirtColor: '#f3f4f8', pants: '#1c1e2a', shoes: '#141414', hat: 0, build: 0, extra: 0, smile: true, eye: '#c77dff' }
      : { skin: '#e6bc9b', hair: 1, hairColor: '#5a3a24', top: 3, topColor: '#e8eaf0', shirtColor: '#f3f4f8', pants: '#262836', shoes: '#141414', hat: 0, build: 1, extra: 0, eye: '#c77dff' };
    const H = makeHuman(look), fz = 0.125 * H.bd, tie = new T.MeshStandardMaterial({ map: this.tieTex(), roughness: 0.5 });
    const box = (p, w, h, d, x, y, z, m) => { const o = new T.Mesh(UNIT_BOX, m); o.scale.set(w, h, d); o.position.set(x, y, z); p.add(o); return o; };
    // striped tie (Cody's hangs loose and crooked), over the stock suit tie
    const ty = rylan ? 0.5 : 0.43, tilt = rylan ? 0 : 0.12;
    box(H.torso, 0.05, 0.04, 0.03, 0, ty, fz + 0.032, tie);
    const blade = box(H.torso, 0.062, rylan ? 0.33 : 0.3, 0.012, 0, ty - (rylan ? 0.18 : 0.17), fz + 0.035, tie); blade.rotation.z = tilt;
    box(H.torso, 0.042, 0.042, 0.012, rylan ? 0 : 0.02, ty - (rylan ? 0.35 : 0.33), fz + 0.035, tie).rotation.z = Math.PI / 4 + tilt;
    if (rylan) { // bag strap over the shoulder, across the chest
      const strap = new T.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.7 });
      const s1 = box(H.torso, 0.055, 0.78, 0.02, 0.02, 0.27, fz + 0.045, strap); s1.rotation.z = -0.72;
      const s2 = box(H.torso, 0.055, 0.78, 0.02, 0.02, 0.27, -fz - 0.03, strap); s2.rotation.z = -0.72;
      box(H.torso, 0.07, 0.03, 0.03, 0.15, 0.49, fz + 0.04, new T.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.8, roughness: 0.3 }));
    } else box(H.torso, 0.07, 0.05, 0.01, 0, 0.5, fz + 0.03, skinMat(lookColors(look).skin));   // open collar
    // glowing eyes
    const eyeM = new T.MeshBasicMaterial({ color: 0xe9c2ff }); for (const s of [1, -1]) { const e = new T.Mesh(new T.SphereGeometry(0.017, 8, 6), eyeM); e.position.set(s * 0.036, 0.152, 0.106); H.head.add(e); const gl = new T.Sprite(this.glowMat(PHONK_PURPLE, 0.9)); gl.scale.set(0.12, 0.12, 1); gl.position.copy(e.position); gl.position.z += 0.02; H.head.add(gl); }
    // palms full of phonk
    const orbs = []; for (const el of [H.elL, H.elR]) { const o = new T.Sprite(this.glowMat(0xffffff, 1)); o.scale.set(0.5, 0.5, 1); o.position.set(0, -0.36, 0.12); el.add(o); orbs.push(o); }
    // aura + name
    const aura = new T.Sprite(this.glowMat(PHONK_PURPLE, 0.55)); aura.scale.set(3.4, 4.2, 1); aura.position.set(0, 1.1, -0.35); H.root.add(aura);
    const tag = this.label(rylan ? 'RYLAN' : 'CODY', rylan ? '#e2b6ff' : '#bfe6ff'); tag.position.y = rylan ? 1.85 : 2.25; H.root.add(tag);
    H.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { H, rylan, orbs, aura };
  },
  pose(g, t) {
    const H = g.H;
    H.shL.rotation.set(-1.0 + Math.sin(t * 1.3) * 0.05, 0, 0.32); H.shR.rotation.set(-1.0 + Math.sin(t * 1.3 + 1) * 0.05, 0, -0.32);
    H.elL.rotation.set(-0.35, 0, 0); H.elR.rotation.set(-0.35, 0, 0);
    if (g.rylan) { H.hipL.rotation.set(-1.5, 0, 0.18); H.hipR.rotation.set(-1.5, 0, -0.18); H.knL.rotation.x = H.knR.rotation.x = 1.75; H.hips.position.y = 0.93; H.torso.rotation.x = 0.12; H.head.rotation.set(-0.08, 0, 0); }
    else { H.hipL.rotation.set(0.05, 0, 0.04); H.hipR.rotation.set(0.05, 0, -0.04); H.knL.rotation.x = H.knR.rotation.x = 0.12; H.hips.position.y = 0.93; H.torso.rotation.x = -0.04; H.head.rotation.set(-0.2, 0, 0); }
    for (const o of g.orbs) { const k = 0.42 + Math.sin(t * 9 + o.id) * 0.08 + Math.random() * 0.06; o.scale.set(k, k, 1); }
    g.aura.material.opacity = 0.45 + Math.sin(t * 2.2) * 0.12;
  },
  present() { return !this.done() || this.warDone || (typeof Council !== 'undefined' && (Council.godsBack || !Council.teased)); },
  spawn(descend, quiet) {
    const T = THREE; const grp = new T.Group(); grp.position.set(PHONK_HOME.x, World.groundY(PHONK_HOME.x, PHONK_HOME.z), PHONK_HOME.z); G.scene.add(grp);
    const R = this.makeGod('R'), C = this.makeGod('C'); R.H.root.position.set(-0.95, 0.75, 0); C.H.root.position.set(0.95, 0.35, 0); grp.add(R.H.root); grp.add(C.H.root);
    const light = new T.PointLight(PHONK_PURPLE, 2.6, 16, 2); light.position.set(0, 2.2, 1.2); grp.add(light);
    const ring = new T.Mesh(new T.RingGeometry(1.6, 2.6, 40), new T.MeshBasicMaterial({ map: this.glowTex(), color: PHONK_PURPLE, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
    const arcs = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xe0b3ff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })); grp.add(arcs);
    this.group = grp; this.gods = [R, C]; this.light = light; this.ring = ring; this.arcs = arcs; this.spawned = true; this.lift = descend ? 60 : 0;
    if (!this._col && (this._col = true)) World.addCollider({ circle: true, x: PHONK_HOME.x, z: PHONK_HOME.z, r: 1.9, h: 3, minX: PHONK_HOME.x - 2, maxX: PHONK_HOME.x + 2, minZ: PHONK_HOME.z - 2, maxZ: PHONK_HOME.z + 2 });
    if (descend && !quiet) { HUD.banner('THE GODS OF PHONK', 'Two figures just landed in Central Park', '#c77dff'); Sound.tone(55, 2.2, 0.2, 'sawtooth', 2.5);
      setTimeout(() => HUD.subtitle('Russel (radio)', 'Gass… two lads just dropped out of the sky into Central Park. Glowing. Purple. They asked for you by name. Go see them — the purple ♫ on your map.', 8), 3500); }
  },
  blips() { return this.spawned ? [{ x: PHONK_HOME.x, z: PHONK_HOME.z, color: '#a64dff', label: '♫', name: 'Gods of Phonk' }] : []; },
  /* jagged lightning between two points, as line-segment pairs */
  jag(out, ax, ay, az, bx, by, bz, n, amp) { let px = ax, py = ay, pz = az; for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : amp; const x = lerp(ax, bx, t) + rand(-j, j), y = lerp(ay, by, t) + rand(-j, j), z = lerp(az, bz, t) + rand(-j, j); out.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } },
  bolt(ax, ay, az, bx, by, bz, life = 0.28, color = 0xeacbff) {
    const T = THREE, pts = []; this.jag(pts, ax, ay, az, bx, by, bz, 12, Math.hypot(bx - ax, bz - az) * 0.035 + 0.3);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    const m = new T.LineSegments(geo, new T.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false })); G.scene.add(m);
    this.flash(bx, by, bz, 6, 18, life); this.bolts.push({ m, t: 0, life }); Sound.tone(rand(900, 1300), 0.12, 0.06, 'sawtooth', 0.2);
  },
  /* a small fixed pool of purple lights (adding lights mid-game would force every material to recompile) */
  flash(x, y, z, I, range, life) {
    if (!this.lights) { this.lights = []; for (let k = 0; k < 3; k++) { const l = new THREE.PointLight(PHONK_PURPLE, 0, 20, 2); G.scene.add(l); this.lights.push({ l, t: 1, life: 1, I: 0 }); } }
    let s = this.lights[0]; for (const q of this.lights) if (q.t / q.life > s.t / s.life) s = q;
    s.l.position.set(x, y, z); s.l.distance = range; s.I = I; s.t = 0; s.life = life; s.l.intensity = I;
  },
  dressHush(p) { const T = THREE, a = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex(), color: 0xcfd3da, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); a.scale.set(3.2, 4, 1); a.position.y = 1.1; p.H.root.add(a); p.hushAura = a;
    const tag = this.label('THE HUSH', '#e8eaee'); tag.position.y = 2.35; p.H.root.add(tag); },
  silenceWave(x, z) {
    const T = THREE, m = new T.Mesh(new T.TorusGeometry(1, 0.25, 8, 48), new T.MeshBasicMaterial({ color: 0xf2f4f8, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 1, z); G.scene.add(m); this.fx.push({ m, t: 0, life: 0.9, grow: 26 });
    Sound.tone(90, 0.9, 0.22, 'sine', 0.3); G.shake = Math.max(G.shake || 0, 0.6);
    const P = G.player, pp = P.inCar || P, d = Math.hypot(pp.x - x, pp.z - z);
    if (P.alive && d < 24) { const f = 1 - d / 24; if (P.inCar) P.inCar.damage(900 * f, 'npc'); else { Combat.damagePlayer(14 + 26 * f, x, z, 'npc'); if (P.alive && !G.godMode) P.knockdown((P.x - x) / (d || 1) * 12 * f, 5, (P.z - z) / (d || 1) * 12 * f, 1.8); } }
    for (const p of Peds.list) if (p.alive && !p.mission && !p.invuln && Math.hypot(p.x - x, p.z - z) < 20) p.knockdown((p.x - x) * 0.6, 4, (p.z - z) * 0.6, 2);
  },
  bossBar(on, k) {
    const b = $('bossbar'); if (!b) return;
    if (on) { if (!this._bb) { this._bb = true; b.querySelector('.bn').textContent = 'THE HUSH'; $('bossSub').textContent = 'SILENT CHOIR · EX-PHONK COUNCIL'; } b.style.display = 'block'; if (k != null) $('bossFill').style.width = (clamp(k, 0, 1) * 100).toFixed(1) + '%'; }
    else if (this._bb) { this._bb = false; b.style.display = 'none'; b.querySelector('.bn').textContent = 'VICTOR PLUME'; $('bossSub').textContent = 'THE COUTURE SUIT'; $('bossFill').style.width = '100%'; }
  },
  /* ---------- conversation ---------- */
  talk() {
    if (this.dialogOpen || Missions.dialogOpen) return;
    const A = Missions.active; let lines, def = null, accept = false, header;
    if (A && A.phonk) { header = 'On the job · ' + A.title; lines = [['C', 'You\'re mid-mission, bro.'], ['R', (A.hints && A.hints[Math.min(A.stage || 0, A.hints.length - 1)][0]) || 'Follow the objective at the bottom of your screen.']]; }
    else if (A) { header = 'Busy'; lines = [['R', 'Finish Russel\'s job first. We\'ll be here. We\'re literally gods, we\'re not going anywhere.']]; }
    else if (this.done()) { header = 'Chapter II complete'; const l = pick(PHONK_IDLE); lines = [['R', 'Yooo, it\'s the legend.'], l]; }
    else if (G.t < (Missions.cooldownUntil || 0)) { header = 'Recharging'; lines = [['C', 'Give us ' + Math.ceil(Missions.cooldownUntil - G.t) + ' seconds. Recharging the phonk.']]; }
    else { def = PHONK_STORY[this.idx](); accept = true; lines = def.intro.slice(); if (this.met && this.idx === 0) lines.splice(0, 2, ['R', 'You\'re back. Good. We need you.']); header = `Chapter II · ${this.idx + 1}/${PHONK_STORY.length} · ${def.title} · Pays ${fmtMoney(def.reward)}`; }
    this.met = true; Save.dirty = true;
    this.dialogOpen = true; G.paused = true; HUD.modalOpen = true; if (document.pointerLockElement) document.exitPointerLock();
    const g = this.group; if (g) { const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y); G.camera.position.set(g.position.x + fx * 4.6, g.position.y + 1.9, g.position.z + fz * 4.6); G.camera.lookAt(g.position.x, g.position.y + 1.45, g.position.z); }
    let i = 0; const box = $('dialog');
    const show = () => {
      const last = i >= lines.length - 1, [who, text] = lines[i], sp = PHONK_SPEAK[who] || PHONK_SPEAK.R;
      const btns = !last ? '<button id="dNext">Continue (E)</button>' : accept ? '<button id="dAccept">Accept job (E)</button><button id="dDecline" class="ghost">Not now (Esc)</button>' : '<button id="dDecline">Later (E)</button>';
      box.innerHTML = `<div class="who" style="color:${sp[1]};text-shadow:0 0 12px #a64dff">${sp[0]} <span style="color:#a64dff">⚡</span> <span class="phone" style="color:#e2b6ff;background:rgba(166,77,255,.18)">GODS OF PHONK</span></div><div class="dmission" style="color:#c9a6ef">${esc(header)}</div><div class="dline">${esc(text)}</div><div class="dbtn">${btns}</div>`;
      box.style.display = 'block'; box.style.borderColor = '#7b2fd0'; box.style.background = 'linear-gradient(180deg,rgba(28,10,48,.95),rgba(10,6,20,.95))';
      if ($('dNext')) $('dNext').onclick = () => { i++; show(); };
      if ($('dAccept')) $('dAccept').onclick = () => finish(true);
      if ($('dDecline')) $('dDecline').onclick = () => finish(false);
    };
    const key = (e) => { if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (i >= lines.length - 1) finish(accept); else { i++; show(); } } else if (e.code === 'Escape') finish(false); };
    const finish = (yes) => { removeEventListener('keydown', key, true); box.style.display = 'none'; box.style.borderColor = ''; box.style.background = ''; HUD.modalOpen = false; G.paused = false; this.dialogOpen = false; lockPointer();
      if (yes && def) Missions.start(def); else if (accept) HUD.subtitle('Rylan', 'All good. We\'ll be floating right here.', 3); };
    addEventListener('keydown', key, true); show();
  },
  /* ---------- per frame ---------- */
  update(dt) {
    // transient fx (bolts, rings) run even when the gods aren't spawned
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t += dt; const k = 1 - b.t / b.life; b.m.material.opacity = Math.max(0, k); if (b.t >= b.life) { G.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); this.bolts.splice(i, 1); } }
    if (this.lights) for (const s of this.lights) if (s.t < s.life) { s.t += dt; s.l.intensity = s.I * Math.max(0, 1 - s.t / s.life); }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = f.t / f.life; const s = 1 + k * f.grow; f.m.scale.set(s, s, 1 + k * 3); f.m.material.opacity = 0.85 * (1 - k); if (k >= 1) { G.scene.remove(f.m); this.fx.splice(i, 1); } }
    const A = Missions.active; if (this._bb && (!A || A.kind !== 'hush')) this.bossBar(false);
    if (A && A.kind === 'hush' && A.hush && A.hush.alive && A.hush.hushAura) { const h = A.hush; h.hushAura.material.opacity = 0.4 + Math.random() * 0.25; if (G.frame % 2 === 0) Effects.emit('fire', h.x + rand(-0.5, 0.5), h.y + rand(0.2, 2), h.z + rand(-0.5, 0.5), rand(-0.6, 0.6), rand(0.2, 1.2), rand(-0.6, 0.6), 0.35, 0.35, 0.8, 0.82, 0.86); }
    if (G.mode !== 'play' || !G.scene) return;
    if (!this.spawned) { if (this.available() && this.present()) this.spawn(!this.met); else return; }
    else if (!this.available() || !this.present()) { this.despawn(); return; }
    const g = this.group, P = G.player, t = G.t;
    // descend from the sky on first arrival
    if (this.lift > 0) { this.lift = Math.max(0, this.lift - dt * 22); if (G.frame % 3 === 0) this.bolt(g.position.x + rand(-3, 3), g.position.y + 80, g.position.z + rand(-3, 3), g.position.x, g.position.y + this.lift + 1, g.position.z, 0.2); }
    for (const god of this.gods) { god.H.root.position.y = (god.rylan ? 0.75 : 0.35) + this.lift + Math.sin(t * 1.6 + (god.rylan ? 0 : 1.7)) * 0.12; this.pose(god, t); }
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, d = Math.hypot(px - g.position.x, pz - g.position.z);
    if (d < 40) g.rotation.y += angDiff(g.rotation.y, Math.atan2(px - g.position.x, pz - g.position.z)) * Math.min(1, dt * 2);
    this.light.intensity = 2.2 + Math.sin(t * 7) * 0.5 + Math.random() * 0.6; this.ring.rotation.z += dt * 0.6; this.ring.material.opacity = 0.55 + Math.sin(t * 3) * 0.15;
    // crackling arcs around both of them
    this.arcT -= dt; if (this.arcT <= 0 && d < 160) { this.arcT = 0.07; const pts = [];
      for (const god of this.gods) { const ox = god.H.root.position.x, oy = god.H.root.position.y; for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, b2 = a + rand(0.6, 1.6), r = rand(0.45, 0.8); this.jag(pts, ox + Math.cos(a) * r, oy + rand(0.3, 2.0), Math.sin(a) * r, ox + Math.cos(b2) * r, oy + rand(0.3, 2.0), Math.sin(b2) * r, 5, 0.12); }
        for (const s of [-1, 1]) this.jag(pts, ox + s * 0.32, oy + 1.05, 0.55, ox + s * rand(0.2, 0.9), oy + rand(-0.2, 0.9), rand(0.6, 1.3), 4, 0.1); }
      const geo = this.arcs.geometry; geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.computeBoundingSphere(); this.arcs.material.opacity = 0.6 + Math.random() * 0.4; }
    // in the finale, the gods throw lightning at anything hostile they can reach
    if (A && A.kind === 'hush' && A.stage === 1) { this.zapT -= dt; if (this.zapT <= 0) { this.zapT = rand(1.4, 2.4);
      const targets = Peds.list.filter(p => p.alive && p.hostile && p.mission && Math.hypot(p.x - g.position.x, p.z - g.position.z) < 130);
      if (targets.length) { const p = pick(targets), god = pick(this.gods), hand = god.orbs[Math.random() < 0.5 ? 0 : 1]; const v = new THREE.Vector3(); hand.getWorldPosition(v);
        this.bolt(v.x, v.y, v.z, p.x, p.y + 1.2, p.z); p.hit(p.phonkBoss ? 40 : 75, g.position.x, g.position.z, 'npc'); Effects.sparks && Effects.sparks(p.x, p.y + 1.2, p.z, 10);
        if (Math.random() < 0.35) HUD.subtitle(god.rylan ? 'Rylan' : 'Cody', pick(god.rylan ? ['GET ZAPPED.', 'Phonk diff.', 'Sit down!', 'Bass boosted!'] : ['...', 'Mm.', 'Too quiet for my taste.', 'Next.']), 1.6); } } }
    // talking to them
    const near = d < 4.2 && !P.inCar && P.alive && this.lift <= 0 && !(A && A.war);
    if (near && !HUD.modalOpen) { HUD.help('Press E to talk to the Gods of Phonk', 'misc'); this.nearHelp = true; if (Input.hit('KeyE') && !Interact.current) this.talk(); }
    else if (this.nearHelp) { this.nearHelp = false; HUD.help(null, 'misc'); }
  },
  despawn() { if (this.group) G.scene.remove(this.group); this.group = null; this.gods = null; this.spawned = false; if (this.nearHelp) { this.nearHelp = false; HUD.help(null, 'misc'); } }
};

/* ================= The Phonk Suit (admin console only) ================= */
const PhonkSuit = {
  on: false, flying: false, thrust: 0, energy: 100, beaming: false, beamTick: 0, beamDrainT: 0, vx: 0, vz: 0, cd: 0, novaCd: 0, hand: 0, orbs: [], H: null, poseT: [0, 0],
  set(v) { const was = this.on; this.on = !!v; const P = G.player; if (P && P.H) this.dress(P.H, this.on, true); this.H = this.on && P ? P.H : null; if (!this.on) { this.flying = false; this.thrust = 0; this.endSuitUp(); } else if (!was) this.suitUp(); this.hint(); },
  hint() { HUD.help(this.on ? 'PHONK SUIT · 100x health · Space fly · Shift boost · C descend · LMB hand blasters · X phonk beam · Z phonk nova' : null, 'misc'); if (this.on) setTimeout(() => { if (this.on) HUD.help(null, 'misc'); }, 9000); },
  mats() { return this._m || (this._m = { armor: new THREE.MeshStandardMaterial({ color: 0x17121f, metalness: 0.85, roughness: 0.3, emissive: 0x12051f }), trim: new THREE.MeshStandardMaterial({ color: 0x5b2a8f, metalness: 0.9, roughness: 0.25, emissive: 0x2a0a4a }), glow: new THREE.MeshBasicMaterial({ color: 0xd9a6ff }) }); },
  /* bolt the suit pieces onto a human rig (local player or a remote one) */
  dress(H, on, local) {
    if (!H) return; if (H.phonkParts) { H.phonkParts.forEach(o => o.parent && o.parent.remove(o)); H.phonkParts = null; H.phonkJets = null; }
    if (!on) return; const T = THREE, M = this.mats(), parts = [], jets = [];
    const add = (p, o) => { p.add(o); parts.push(o); return o; };
    const mesh = (p, geo, m, sx, sy, sz, x, y, z) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; return add(p, o); };
    for (const el of [H.elL, H.elR]) { // gauntlets with a palm repulsor
      mesh(el, new T.CylinderGeometry(1, 1.1, 1, 10), M.armor, 0.062, 0.2, 0.062, 0, -0.17, 0); mesh(el, new T.CylinderGeometry(1, 1, 1, 10), M.trim, 0.066, 0.025, 0.066, 0, -0.08, 0);
      mesh(el, UNIT_BOX, M.armor, 0.09, 0.1, 0.05, 0, -0.31, 0.0);
      const palm = mesh(el, new T.CircleGeometry(1, 16), M.glow, 0.03, 0.03, 1, 0, -0.33, 0.028); palm.rotation.x = 0.25;
      const pg = add(el, new T.Sprite(Phonk.glowMat(PHONK_PURPLE, 0.9))); pg.scale.set(0.22, 0.22, 1); pg.position.set(0, -0.34, 0.06); }
    for (const kn of [H.knL, H.knR]) { // boots with jets in the soles
      mesh(kn, UNIT_BOX, M.armor, 0.115, 0.13, 0.28, 0, -0.4, 0.045); mesh(kn, new T.CylinderGeometry(1, 1, 1, 10), M.trim, 0.075, 0.22, 0.075, 0, -0.22, 0);
      const jet = add(kn, new T.Sprite(Phonk.glowMat(PHONK_PURPLE, 0))); jet.scale.set(0.4, 0.9, 1); jet.position.set(0, -0.72, 0.03); jets.push(jet); }
    const fz = 0.125 * (H.bd || 1); // chest core
    const core = mesh(H.torso, new T.CircleGeometry(1, 20), M.glow, 0.05, 0.05, 1, 0, 0.36, fz + 0.03); void core;
    mesh(H.torso, new T.TorusGeometry(1, 0.22, 6, 20), M.trim, 0.062, 0.062, 0.062, 0, 0.36, fz + 0.025);
    const cg = add(H.torso, new T.Sprite(Phonk.glowMat(PHONK_PURPLE, 0.9))); cg.scale.set(0.35, 0.35, 1); cg.position.set(0, 0.36, fz + 0.07);
    for (const s of [1, -1]) mesh(H.torso, UNIT_BOX, M.armor, 0.13, 0.08, 0.2, s * 0.17, 0.48, 0);   // shoulder plates
    if (H.head) for (const s of [1, -1]) { const e = mesh(H.head, new T.SphereGeometry(1, 8, 6), M.glow, 0.016, 0.012, 0.01, s * 0.036, 0.152, 0.108); void e; }
    if (local) { const l = new T.PointLight(PHONK_PURPLE, 1.6, 9, 2); l.position.set(0, 1.2, 0.4); add(H.root, l); }
    for (const o of parts) { const p = o.parent; o.userData.ph = (p === H.knL || p === H.knR) ? 0 : (p === H.elL || p === H.elR) ? 1 : p === H.torso ? 2 : 3; o.userData.s0 = o.scale.clone(); }
    H.phonkParts = parts; H.phonkJets = jets;
  },
  /* on-foot movement while the suit is on; returns true when it handled vertical motion */
  move(dt, wx, wz, pl) {
    const P = G.player, K = Input, up = K.down('Space'), down = K.down('KeyC') || K.down('ControlLeft'), boost = K.down('ShiftLeft');
    if (this.suitT > 0) { // suit-up: float, then slam down
      pl.vxm = pl.vzm = 0; this.vx = this.vz = 0; if (this.suitY0 == null) this.suitY0 = P.y;
      const t = this.suitT, ty = this.suitY0 + (t < 2.45 ? 1.5 * smooth(clamp(t / 1.3, 0, 1)) : 0);
      P.vy = t < 2.45 ? (ty - P.y) * 5 : -18; pl.grounded = false; this.flying = false; return true;
    }
    if (pl.grounded && !up) { this.flying = false; this.vx = pl.vxm; this.vz = pl.vzm; this.thrust = Math.max(0, this.thrust - dt * 4); return false; }
    this.flying = true; pl.grounded = false;
    const tv = up ? (boost ? 19 : 11) : down ? -12.5 : Math.sin(G.t * 2.2) * 0.5;
    P.vy = lerp(P.vy, tv, Math.min(1, dt * 3.2)); if (P.y > 260 && P.vy > 0) P.vy = 0;
    const sp = boost ? 46 : 19; this.vx = lerp(this.vx, wx * sp, Math.min(1, dt * 2.4)); this.vz = lerp(this.vz, wz * sp, Math.min(1, dt * 2.4)); pl.vxm = this.vx; pl.vzm = this.vz;
    this.thrust = lerp(this.thrust, up ? (boost ? 1.4 : 1) : down ? 0.25 : 0.55, Math.min(1, dt * 8));
    return true;
  },
  fireInput(dt, pl) {
    const P = G.player; this.cd -= dt; this.novaCd -= dt; if (HUD.wheelOpen || this.suitT > 0) return;
    if (Input.mouse.left) { P.h += angDiff(P.h, Cam.yaw) * Math.min(1, dt * 20); if (this.cd <= 0) { this.cd = 0.19; this.blast(); } }
    if (Input.hit('KeyZ')) { if (this.novaCd <= 0) { this.novaCd = 4.5; this.nova(); } else Sound.tone(200, 0.05, 0.08, 'square'); }
    // Phonk Beam: hold X to fire the chest reactor
    const want = Input.down('KeyX') && this.energy > 0 && !(this.beamLock > 0);
    if (want) { this.beaming = true; P.h += angDiff(P.h, Cam.yaw) * Math.min(1, dt * 20); this.energy = Math.max(0, this.energy - dt * 30); this.beamDrainT = 0.9; if (this.energy <= 0) { this.beamLock = 1.2; Sound.tone(160, 0.3, 0.12, 'sawtooth', 0.5); HUD.toast('Phonk reactor drained — recharging'); } }
    else this.beaming = false;
  },
  reactorHud() {
    let el = $('phonkReactor'); if (!el) { if (!this.on) return; el = document.createElement('div'); el.id = 'phonkReactor'; el.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:4px;font:400 11px Anton,sans-serif;letter-spacing:1.5px;color:#d9a6ff;text-shadow:1px 1px 2px #000';
      el.innerHTML = '<span>REACTOR</span><div style="flex:1;height:6px;background:rgba(0,0,0,.6);border:1px solid #7b2fd0"><i id="phonkReactorFill" style="display:block;height:100%;width:100%;background:linear-gradient(90deg,#5b1fa8,#e2b6ff);box-shadow:0 0 6px #a64dff"></i></div><span style="color:#aaa">X</span>';
      const bars = $('bars'); bars.parentNode.insertBefore(el, bars.nextSibling); }
    el.style.display = this.on ? 'flex' : 'none'; if (this.on) { const f = $('phonkReactorFill'); f.style.width = this.energy.toFixed(0) + '%'; f.style.opacity = this.beamLock > 0 ? 0.4 : 1; }
  },
  chestPos() { const H = G.player.H, v = new THREE.Vector3(0, 0.36, 0.125 * (H.bd || 1) + 0.08); H.root.updateMatrixWorld(true); return H.torso.localToWorld(v); },
  beamMeshes() {
    if (this._beam) return this._beam; const T = THREE;
    const geo = new T.CylinderGeometry(1, 1, 1, 12, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
    const core = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
    const outer = new T.Mesh(geo, new T.MeshBasicMaterial({ color: PHONK_PURPLE, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    const tip = new T.Sprite(Phonk.glowMat(PHONK_PURPLE, 1)), mouth = new T.Sprite(Phonk.glowMat(0xffffff, 1));
    const g = new T.Group(); g.add(core); g.add(outer); G.scene.add(g); G.scene.add(tip); G.scene.add(mouth); g.visible = tip.visible = mouth.visible = false;
    return (this._beam = { g, core, outer, tip, mouth });
  },
  beamUpdate(dt) {
    const B = this.beamMeshes(), P = G.player;
    if (!this.beaming || !this.on || P.inCar || !P.alive || P.ragdoll) { B.g.visible = B.tip.visible = B.mouth.visible = false; if (this._hum) { this._hum = 0; } return; }
    const o = this.chestPos(), [tx, ty, tz] = Player.aimPoint(260);
    let dx = tx - o.x, dy = ty - o.y, dz = tz - o.z; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    const tw = World.raycast(o.x, o.y, o.z, dx, dy, dz, L + 2), he = Combat.rayEntities(o.x, o.y, o.z, dx, dy, dz, L + 2, P);
    const len = Math.min(tw, he.obj ? he.t : Infinity, L + 2, 260), ex = o.x + dx * len, ey = o.y + dy * len, ez = o.z + dz * len;
    const w = 0.22 + Math.sin(G.t * 40) * 0.04 + Math.random() * 0.05;
    B.g.visible = B.tip.visible = B.mouth.visible = true; B.g.position.copy(o); B.g.lookAt(ex, ey, ez);
    B.core.scale.set(w * 0.35, w * 0.35, len); B.outer.scale.set(w, w, len); B.outer.material.opacity = 0.45 + Math.random() * 0.25;
    B.tip.position.set(ex, ey, ez); const ts = 2.2 + Math.random() * 0.8; B.tip.scale.set(ts, ts, 1); B.mouth.position.copy(o); B.mouth.scale.set(0.9, 0.9, 1);
    Phonk.flash(ex, ey + 0.5, ez, 7, 14, 0.12);
    for (let i = 0; i < 3; i++) Effects.emit('fire', ex, ey, ez, rand(-4, 4), rand(0, 5), rand(-4, 4), rand(0.15, 0.35), rand(0.4, 0.9), rand(0.6, 0.85), 0.2, 1, -0.8, -2);
    if (Math.random() < 0.5) { const k = Math.random() * len; Effects.emit('fire', o.x + dx * k, o.y + dy * k, o.z + dz * k, rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5), 0.2, 0.5, 0.75, 0.3, 1); }
    if (this.flying) { this.vx -= dx * dt * 6; this.vz -= dz * dt * 6; }   // recoil while airborne
    G.shake = Math.max(G.shake || 0, 0.12);
    this.beamTick -= dt;
    if (this.beamTick <= 0) { this.beamTick = 0.14; this._lite = true; try { this.boom(ex, Math.max(0.3, ey), ez, 3.4, 95); } finally { this._lite = false; } Sound.tone(rand(70, 90), 0.16, 0.14, 'sawtooth', 1.3); Sound.tone(rand(500, 700), 0.1, 0.05, 'square', 0.6); }
  },
  /* ---------- suit-up: the armour assembles itself, then the SUPERNOVA ---------- */
  suitUp() {
    this.endSuitUp(); this.suitT = 0.0001; this.suitY0 = null; this.boltT = 0; this.shown = -1;
    const T = THREE; this.rings = [0, 1, 2].map(() => { const m = new T.Mesh(new T.TorusGeometry(0.75, 0.05, 8, 40), new T.MeshBasicMaterial({ color: 0xd9a6ff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = Math.PI / 2; G.scene.add(m); return m; });
    Sound.tone(70, 2.6, 0.16, 'sawtooth', 5); HUD.subtitle('', 'Phonk Suit — assembling…', 2.5);
  },
  endSuitUp() { if (this.rings) for (const r of this.rings) G.scene.remove(r); this.rings = null; this.suitT = 0;
    const H = G.player && G.player.H; if (H && H.phonkParts) for (const o of H.phonkParts) { o.visible = true; if (o.userData.s0) o.scale.copy(o.userData.s0); } },
  suitAnim(dt) {
    const P = G.player, H = P.H; if (!H || !H.phonkParts) return;
    if (P.inCar || !P.alive || P.ragdoll) { for (const o of H.phonkParts) o.visible = false; return; }   // waits until you're on your feet
    const t = (this.suitT += dt), th = [0.45, 0.95, 1.45, 1.95];
    for (const o of H.phonkParts) { const ph = o.userData.ph || 0, on = t > th[ph]; o.visible = on; if (on && o.userData.s0 && !o.isLight) { const k = clamp((t - th[ph]) / 0.22, 0, 1); o.scale.copy(o.userData.s0).multiplyScalar(0.2 + 0.8 * k + Math.sin(k * Math.PI) * 0.25); } }
    const ph = th.filter(x => t > x).length - 1; if (ph > this.shown) { this.shown = ph; Sound.tone(520 + ph * 160, 0.16, 0.1, 'square', 0.6); G.shake = Math.max(G.shake || 0, 0.25); const v = new THREE.Vector3(); H.torso.getWorldPosition(v); for (let i = 0; i < 18; i++) Effects.emit('fire', v.x, v.y, v.z, rand(-3, 3), rand(-1, 3), rand(-3, 3), 0.3, 0.5, 0.75, 0.25, 1); }
    // energy rings spiral up the body, lightning lashes in from all around
    if (this.rings) this.rings.forEach((r, i) => { const u = (t * 0.9 + i / 3) % 1; r.position.set(P.x, P.y + 0.1 + u * 2.1, P.z); const s = 1 - Math.abs(u - 0.5) * 0.6; r.scale.set(s, s, s); r.rotation.z = t * 3 + i; r.material.opacity = (t < 2.45 ? 0.9 : 0.9 * Math.max(0, 1 - (t - 2.45) * 4)) * Math.sin(u * Math.PI); });
    this.boltT -= dt; if (this.boltT <= 0 && t < 2.5) { this.boltT = rand(0.06, 0.14); const a = Math.random() * TAU, r = rand(2.5, 5); Phonk.bolt(P.x + Math.cos(a) * r, P.y + rand(0, 4.5), P.z + Math.sin(a) * r, P.x + rand(-0.2, 0.2), P.y + rand(0.6, 1.6), P.z + rand(-0.2, 0.2), 0.15); }
    for (let i = 0; i < 2; i++) Effects.emit('fire', P.x + rand(-0.5, 0.5), P.y + rand(0, 0.3), P.z + rand(-0.5, 0.5), 0, rand(1, 3), 0, 0.5, 0.35, 0.6, 0.2, 1);
    // pose: rise arms-out, then the slam
    if (t < 2.45) { const k = smooth(clamp(t / 1.2, 0, 1)); H.shL.rotation.set(-0.2, 0, 1.25 * k); H.shR.rotation.set(-0.2, 0, -1.25 * k); H.elL.rotation.x = H.elR.rotation.x = -0.15; H.head.rotation.x = -0.35 * k; H.torso.rotation.x = -0.1 * k; H.hipL.rotation.x = H.hipR.rotation.x = 0.05; H.knL.rotation.x = H.knR.rotation.x = 0.1; }
    else { H.shL.rotation.set(-0.9, 0, 0.35); H.shR.rotation.set(1.1, 0, -0.4); H.elR.rotation.x = -0.2; H.hipL.rotation.x = -1.3; H.hipR.rotation.x = -0.3; H.knL.rotation.x = 1.6; H.knR.rotation.x = 1.9; H.torso.rotation.x = 0.45; H.head.rotation.x = 0.2; H.hips.position.y = 0.6; }
    if (t > 1.95 && !this.onlineMsg) { this.onlineMsg = true; HUD.banner('PHONK SUIT ONLINE', '', '#c77dff'); }
    if (t >= 2.95) { this.onlineMsg = false; this.endSuitUp(); H.hips.position.y = 0.93; this.supernova(); }
  },
  /* the SUPERNOVA: a 5-block wave that wipes out everything except Russel, the Gods of Phonk, and anyone in a Phonk Suit */
  supernova() {
    const P = G.player, x = P.x, y = P.y + 1, z = P.z, R = CITY.B * 5;
    this.sNova = { x, y, z, R, t: 0, dur: 2.2, hit: new Set() };
    this.novaFx(x, y, z, R); Net.fx({ k: 'nova', o: [x, y, z], r: R });
    HUD.banner('SUPERNOVA', 'Phonk Suit online', '#c77dff');
  },
  novaFx(x, y, z, R) {
    const T = THREE, add = (m) => { G.scene.add(m); return m; };
    const shell = add(new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshBasicMaterial({ color: 0xa64dff, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })));
    const core = add(new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, fog: false })));
    const ring = add(new T.Mesh(new T.TorusGeometry(1, 0.04, 8, 96), new T.MeshBasicMaterial({ color: 0xe2b6ff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); ring.rotation.x = -Math.PI / 2;
    for (const m of [shell, core]) m.position.set(x, y, z); ring.position.set(x, World.groundY(x, z) + 0.5, z);
    this.novaVis = { shell, core, ring, x, y, z, R, t: 0, dur: 2.2 };
    let fl = $('phonkFlash'); if (!fl) { fl = document.createElement('div'); fl.id = 'phonkFlash'; fl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:44;background:radial-gradient(circle,#fff 0,#e2b6ff 35%,#7b2fd0 75%,#2a0050 100%);opacity:0'; document.body.appendChild(fl); }
    fl.style.transition = 'none'; fl.style.opacity = 0.95; void fl.offsetWidth; fl.style.transition = 'opacity 1.8s'; fl.style.opacity = 0;
    for (let k = 0; k < 4; k++) setTimeout(() => Sound.explosion(x, y, z, 2), k * 140); Sound.tone(40, 2.5, 0.35, 'sawtooth', 0.3);
    G.shake = Math.max(G.shake || 0, 2.2);
    for (let k = 0; k < 16; k++) { const a = Math.random() * TAU; Phonk.bolt(x, y, z, x + Math.cos(a) * rand(20, 60), y + rand(-1, 40), z + Math.sin(a) * rand(20, 60), 0.5); }
  },
  /* someone else's supernova reached us: unless you're suited up, you're done */
  novaRemote(o, R) {
    this.novaFx(o[0], o[1], o[2], R);
    const P = G.player, pp = P.inCar || P; if (!P.alive || this.on) return;
    if (Math.hypot(pp.x - o[0], pp.z - o[2]) < R) { if (P.inCar) P.inCar.explode('remote'); Combat.pierce = true; try { Combat.damagePlayer(99999, o[0], o[2], 'remote'); } finally { Combat.pierce = false; } }
  },
  novaUpdate(dt) {
    const V = this.novaVis; if (V) { V.t += dt; const k = clamp(V.t / V.dur, 0, 1), r = V.R * (1 - Math.pow(1 - k, 2.2));
      V.shell.scale.setScalar(Math.max(1, r)); V.shell.material.opacity = 0.55 * (1 - k); V.core.scale.setScalar(4 + 30 * Math.sin(Math.min(1, k * 2) * Math.PI)); V.core.material.opacity = Math.max(0, 1 - k * 1.6);
      V.ring.scale.setScalar(Math.max(1, r)); V.ring.material.opacity = 0.9 * (1 - k);
      if (G.frame % 2 === 0 && k < 0.9) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; Effects.emit('fire', V.x + Math.cos(a) * r, World.groundY(V.x, V.z) + rand(0.5, 6), V.z + Math.sin(a) * r, 0, rand(2, 6), 0, 0.8, rand(4, 9), 0.7, 0.25, 1, 1.5, -0.5); }
      if (k >= 1) { for (const m of [V.shell, V.core, V.ring]) { G.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } this.novaVis = null; } }
    const N = this.sNova; if (!N) return; N.t += dt; const k = clamp(N.t / N.dur, 0, 1), r = N.R * (1 - Math.pow(1 - k, 2.2)), P = G.player;
    for (const p of Peds.list) { if (!p.alive || N.hit.has(p) || p === P || p.type === 'russel' || p === G.russel || p.phonkSuit) continue;
      if (Math.hypot(p.x - N.x, p.z - N.z) < r) { N.hit.add(p); const d = Math.hypot(p.x - N.x, p.z - N.z) || 1; p.invuln = false; p.hit(99999, N.x, N.z, 'player', { knock: 14, up: 6 }); if (p.alive) { p.hp = 0; p.alive && p.die && p.die('player'); } } }
    let boomed = 0; for (const c of [...Vehicles.list]) { if (c.exploded || c.remote || N.hit.has(c) || c === P.inCar || boomed > 5) continue;
      if (Math.hypot(c.x - N.x, c.z - N.z) < r) { N.hit.add(c); boomed++; try { c.explode('player'); } catch (e) { } } }
    if (k >= 1 && boomed === 0) this.sNova = null;
  },
  handPos(el) { const v = new THREE.Vector3(0, -0.36, 0.08); G.player.H.root.updateMatrixWorld(true); return el.localToWorld(v); },
  blast() {
    const T = THREE, P = G.player, H = P.H, k = this.hand = 1 - this.hand, el = k ? H.elL : H.elR; this.poseT[k] = 0.28;
    const o = this.handPos(el), [tx, ty, tz] = Player.aimPoint(380);
    let dx = tx - o.x, dy = ty - o.y, dz = tz - o.z; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    const g = new T.Group(); const core = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), this.mats().glow); g.add(core); const gl = new T.Sprite(Phonk.glowMat(PHONK_PURPLE, 1)); gl.scale.set(1.3, 1.3, 1); g.add(gl);
    g.position.copy(o); G.scene.add(g); this.orbs.push({ g, x: o.x, y: o.y, z: o.z, dx, dy, dz, sp: 95, t: 0 });
    for (let i = 0; i < 6; i++) Effects.emit('fire', o.x, o.y, o.z, dx * 4 + rand(-1, 1), dy * 4 + rand(-1, 1), dz * 4 + rand(-1, 1), 0.12, 0.35, 0.75, 0.3, 1);
    Sound.tone(rand(520, 640), 0.16, 0.1, 'sawtooth', 0.35); Sound.tone(110, 0.12, 0.12, 'square', 0.5);
  },
  nova() {
    const P = G.player; this.boom(P.x, P.y + 1, P.z, 9, 320); P.vy = Math.max(P.vy, 4);
    const T = THREE, m = new T.Mesh(new T.TorusGeometry(1, 0.3, 8, 48), new T.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(P.x, P.y + 0.5, P.z); G.scene.add(m); Phonk.fx.push({ m, t: 0, life: 0.6, grow: 16 });
  },
  /* explosion that pierces god mode (everyone's but yours) */
  boom(x, y, z, R, dmg) { Combat.pierce = true; try { Combat.explode(x, y, z, R, dmg, 'player'); } finally { Combat.pierce = false; } },
  purpleBlast(x, y, z, R) {
    const T = THREE, lite = this._lite; for (let i = 0; i < (lite ? 10 : 46); i++) { const a = Math.random() * TAU, e = Math.random() * 1.3, s = rand(4, 12) * R / 6; Effects.emit('fire', x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rand(0.35, 0.8), rand(1, 2.2) * R / 6, rand(0.55, 0.85), rand(0.15, 0.35), 1, -1.1, -1); }
    for (let i = 0; i < 14; i++) Effects.emit('smoke', x + rand(-1.5, 1.5), y + rand(0, 1.5), z + rand(-1.5, 1.5), rand(-2, 2), rand(1, 4), rand(-2, 2), rand(1.5, 3), rand(1.2, 2), 0.24, 0.12, 0.32, 1.4, 0.3);
    void T; if (lite) return; Phonk.flash(x, y + 1, z, 14, R * 5, 0.35);
    for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, r = R * rand(0.6, 1.2); Phonk.bolt(x, y + 0.5, z, x + Math.cos(a) * r, y + rand(-0.5, 2.5), z + Math.sin(a) * r, 0.18); }
    if (Effects.sparks) Effects.sparks(x, y, z, 16);
  },
  update(dt) {
    const P = G.player;
    // projectiles keep flying after the suit is switched off
    for (let i = this.orbs.length - 1; i >= 0; i--) { const o = this.orbs[i]; o.t += dt; const step = o.sp * dt;
      const tw = World.raycast(o.x, o.y, o.z, o.dx, o.dy, o.dz, step + 0.3), he = Combat.rayEntities(o.x, o.y, o.z, o.dx, o.dy, o.dz, step + 0.3, P.inCar || P);
      let hitT = Math.min(tw, he.obj ? he.t : Infinity);
      if (hitT < Infinity || o.t > 2.6) { if (hitT === Infinity) hitT = 0; const x = o.x + o.dx * hitT, y = o.y + o.dy * hitT, z = o.z + o.dz * hitT; G.scene.remove(o.g); this.orbs.splice(i, 1); this.boom(x, Math.max(0.3, y), z, 4.6, 190); continue; }
      o.x += o.dx * step; o.y += o.dy * step; o.z += o.dz * step; o.g.position.set(o.x, o.y, o.z);
      Effects.emit('fire', o.x, o.y, o.z, rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3), 0.18, 0.45, 0.7, 0.25, 1); }
    const bars = $('bars'); if (bars && bars.classList.contains('phonk') !== this.on) bars.classList.toggle('phonk', this.on);
    this.beamLock = (this.beamLock || 0) - dt; this.beamDrainT -= dt; if (!this.beaming && this.beamDrainT <= 0) this.energy = Math.min(100, this.energy + dt * 22);
    if (!this.on) this.beaming = false; this.beamUpdate(dt); this.reactorHud();
    this.novaUpdate(dt);
    if (!this.on || !P || !P.H) return;
    if (this.H !== P.H) { this.dress(P.H, true, true); this.H = P.H; }
    if (this.suitT > 0) { const H = P.H; if (H.holder) H.holder.visible = false; this.suitAnim(dt); return; }
    const H = P.H; if (H.holder) H.holder.visible = false;
    const show = !P.inCar && P.alive && !P.ragdoll; if (!show) { this.flying = false; this.thrust = 0; }
    if (H.phonkJets) for (const j of H.phonkJets) { const k = this.thrust * (0.85 + Math.random() * 0.3); j.material.opacity = Math.min(1, k); j.scale.set(0.35 + k * 0.25, 0.6 + k * 1.4, 1); j.position.y = -0.55 - k * 0.45; }
    if (show && this.thrust > 0.1) for (const kn of [H.knL, H.knR]) { const v = new THREE.Vector3(0, -0.5, 0.03); kn.localToWorld(v); for (let i = 0; i < (this.thrust > 1 ? 3 : 2); i++) Effects.emit('fire', v.x + rand(-0.05, 0.05), v.y, v.z + rand(-0.05, 0.05), rand(-0.4, 0.4), -rand(4, 9) * this.thrust, rand(-0.4, 0.4), rand(0.12, 0.25), rand(0.25, 0.45), rand(0.55, 0.8), 0.2, 1, -0.5, 0);
      if (P.y < World.groundY(P.x, P.z) + 3 && G.frame % 3 === 0) Effects.emit('smoke', P.x + rand(-0.6, 0.6), World.groundY(P.x, P.z) + 0.1, P.z + rand(-0.6, 0.6), rand(-3, 3), 0.4, rand(-3, 3), 0.9, 1, 0.35, 0.25, 0.45, 1.6, 0); }
    if (!show) return;
    // Iron-Man flight pose, and the firing arm snaps to the target
    if (this.flying) { const lean = clamp(Math.hypot(this.vx, this.vz) / 46, 0, 1); H.shL.rotation.set(0.35 + lean * 0.3, 0, 0.22); H.shR.rotation.set(0.35 + lean * 0.3, 0, -0.22); H.elL.rotation.x = H.elR.rotation.x = -0.15; H.hipL.rotation.x = H.hipR.rotation.x = 0.05 + lean * 0.15; H.knL.rotation.x = H.knR.rotation.x = 0.15; H.torso.rotation.x = lean * 0.35; }
    if (this.beaming) { H.shL.rotation.set(0.45, 0, 0.55); H.shR.rotation.set(0.45, 0, -0.55); H.elL.rotation.x = H.elR.rotation.x = -0.5; H.torso.rotation.x = -0.18 - Cam.pitch * 0.4; if (H.head) H.head.rotation.x = -0.1; return; }
    for (const k of [0, 1]) { this.poseT[k] -= dt; if (this.poseT[k] > 0 || (Input.mouse.left && this.hand === k)) { const sh = k ? H.shL : H.shR, el = k ? H.elL : H.elR; sh.rotation.set(-1.5 - Cam.pitch * 0.9, 0, k ? -0.1 : 0.1); el.rotation.x = -0.05; } }
  }
};

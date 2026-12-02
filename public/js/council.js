'use strict';
/* ================= The War for Phonk: the Phonk Council's betrayal (final mission) ================= */
const WAR_ARENA = { x: 0, z: nodeC(7) + 40 };   // Central Park, straddling the road between its two halves
const COUNCIL_DEFS = [
  { id: 'requiem', name: 'ELDER REQUIEM', hp: 4200, scale: 1.55, at: [0, 31, -40], eye: 0xd7a6ff, orb: 0x0a0010, orbGlow: PHONK_PURPLE, horns: true },
  { id: 'choir', name: 'THE CHOIRMASTER', hp: 2000, scale: 1.0, at: [-34, 22, -26], eye: 0xc77dff, orb: 0x0a0010, orbGlow: PHONK_PURPLE },
  { id: 'metronome', name: 'THE RED METRONOME', hp: 2000, scale: 1.05, at: [34, 23, -26], eye: 0xff6a5a, orb: 0x6b0000, orbGlow: 0xff2a1a },
  { id: 'bell', name: 'THE HOLLOW BELL', hp: 2000, scale: 0.95, at: [-20, 27, -50], eye: 0xc77dff, orb: 0x0a0010, orbGlow: PHONK_PURPLE },
  { id: 'circle', name: 'THE NINTH CIRCLE', hp: 2000, scale: 0.95, at: [20, 27, -50], eye: 0xb44dff, orb: 0x0a0010, orbGlow: PHONK_PURPLE }
];
const ACOLYTE_LOOK = (rng = Math.random) => ({ skin: Math.floor(rng() * 6), hair: 0, hairColor: 0, top: 2, topColor: '#1a0f26', pants: '#120a1a', shoes: '#0d0d10', hat: 2, hatColor: '#2a1240', build: Math.floor(rng() * 3), extra: 0, eye: '#c77dff' });

function jobWar(o) {
  return {
    kind: 'war', war: true, title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass,
    hints: [['Get to Central Park. Amen and I will meet you there.'], ['Stay close, gass. Let them talk.'], ['Shoot the big ones floating overhead — and keep the acolytes off us.'], ['Hold on, gass… just hold on…'], ['They\'re BACK!'], ['Finish the Council. All of them.']],
    start(M) { Council.begin(this, M); },
    update(M, dt) { Council.mission(this, M, dt); }
  };
}
const WAR_JOB = () => jobWar({ title: 'The War for Phonk', reward: 500000,
  intro: ['Gass. Something is very wrong. The Gods of Phonk are gone. Central Park is empty — just a burnt purple circle where they used to float.',
    'And now there are… things… over the park. Huge. Robed. Eyes like stage lights. They call themselves the Phonk Council.',
    'Brother Amen called me. First time since 1994. He says the Council didn\'t come to say thank you. He says it\'s a war.',
    'I\'m wearing my good bow tie. Amen is coming down. You, me and him, gass. Central Park. Let\'s go.'],
  pass: 'We won, gass. We actually won. I need to sit down. And possibly a chip.' });

const Council = {
  active: false, def: null, members: [], targets: [], orbs: [], beams: [], stage: 0, t: 0, godsBack: false, teased: false,
  shellMat: null,
  runeTex() { return Tex.memo('councilRunes', () => { const [c, g] = Tex.cv(256); g.translate(128, 128); g.strokeStyle = 'rgba(210,160,255,.95)'; g.fillStyle = 'rgba(210,160,255,.95)'; g.lineWidth = 2.2;
    for (const r of [122, 104, 62, 40]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    g.font = 'bold 15px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; g.save(); g.rotate(a); g.fillText(runes[k % runes.length], 0, -113); g.restore(); }
    g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU * 3 - Math.PI / 2; g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104); } g.closePath(); g.stroke();
    return Tex.tex(c, false); }); },
  /* ---------- a towering robed council member ---------- */
  makeMember(d) {
    const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body); body.scale.setScalar(d.scale);
    const robe = new T.MeshStandardMaterial({ color: 0x120a1c, roughness: 0.92, emissive: 0x14052a, side: T.DoubleSide }), dark = new T.MeshStandardMaterial({ color: 0x07040b, roughness: 0.8 });
    const eyeM = new T.MeshBasicMaterial({ color: d.eye });
    const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); body.add(o); return o; };
    add(new T.ConeGeometry(3.4, 13, 18, 1, true), robe, 0, -3.5, 0);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; const s = add(new T.ConeGeometry(0.7, 5, 6), robe, Math.cos(a) * 2.6, -9.5, Math.sin(a) * 2.6); s.rotation.x = Math.PI; }   // ragged hem
    const sh = add(new T.SphereGeometry(2.3, 14, 10), robe, 0, 2.6, 0); sh.scale.set(1.55, 0.75, 1);
    add(new T.ConeGeometry(1.6, 3.6, 14), robe, 0, 5.2, -0.2);          // hood
    add(new T.SphereGeometry(1.05, 14, 10), dark, 0, 4.2, 0.45);        // the void under the hood
    for (const s of [1, -1]) { add(new T.SphereGeometry(0.17, 8, 6), eyeM, s * 0.38, 4.35, 1.38); const gl = new T.Sprite(Phonk.glowMat(d.eye, 1)); gl.scale.set(1.1, 1.1, 1); gl.position.set(s * 0.38, 4.35, 1.5); body.add(gl); }
    if (d.horns) for (let k = 0; k < 6; k++) { const s = k < 3 ? 1 : -1, j = k % 3; const h = add(new T.TorusGeometry(1.4 + j * 0.5, 0.13, 6, 14, Math.PI * 0.7), dark, s * (1.1 + j * 0.3), 5.6 + j * 0.3, -0.3); h.rotation.set(0, s > 0 ? 0 : Math.PI, 0.6 + j * 0.25); }
    // tentacles from the shoulders
    const tents = [];
    for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, j = Math.floor(k / 2); const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new T.Vector3(s * (2.6 + t * (4 + j * 1.5)), 2.6 + Math.sin(t * Math.PI) * (2.5 - j) - t * (1.5 + j * 2), Math.sin(t * 3 + j) * 1.2 - j * 0.6)); }
      const tg = new T.Group(); tg.position.set(s * 2.4, 2.6, 0); body.add(tg); const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => p.sub(new T.Vector3(s * 2.4, 2.6, 0)))), 24, 0.34 - j * 0.06, 6, false), dark); tg.add(m); tents.push({ g: tg, s, j }); }
    // chest orb, rune circle, aura, name
    add(new T.SphereGeometry(0.95, 16, 12), new T.MeshBasicMaterial({ color: d.orb }), 0, 0.8, 2.1);
    const og = new T.Sprite(Phonk.glowMat(d.orbGlow, 1)); og.scale.set(4.5, 4.5, 1); og.position.set(0, 0.8, 2.3); body.add(og);
    const rune = new T.Mesh(new T.PlaneGeometry(15, 15), new T.MeshBasicMaterial({ map: this.runeTex(), color: d.orbGlow, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); rune.position.set(0, 2.5, -3.2); body.add(rune);
    const aura = new T.Sprite(Phonk.glowMat(d.orbGlow, 0.32)); aura.scale.set(20, 26, 1); aura.position.set(0, 0, -2); body.add(aura);
    const shield = new T.Mesh(new T.SphereGeometry(8.5, 24, 16), new T.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); shield.position.y = -1; body.add(shield);
    const tag = Phonk.label(d.name, '#e2b6ff'); tag.scale.set(6, 1.3, 1); tag.position.y = 9.5; body.add(tag);
    body.traverse(o => { if (o.isMesh && o !== shield && o !== rune) o.castShadow = true; });
    const ax = WAR_ARENA.x + d.at[0], az = WAR_ARENA.z + d.at[2];
    g.position.set(ax, 220, az); G.scene.add(g);
    return { d, g, body, tents, rune, aura, shield, og, x: ax, y: 220, z: az, home: d.at[1], hp: d.hp, maxHp: d.hp, r: 4.6 * d.scale, alive: true, cd: rand(2, 4), deadT: 0, phase: Math.random() * 6 };
  },
  /* ---------- allies: Russel and Brother Amen ---------- */
  makeAllies() {
    const T = THREE, A = WAR_ARENA;
    const rH = makeHuman(Object.assign({}, RUSSEL_LOOK)); rH.root.position.set(A.x - 7, World.groundY(A.x - 7, A.z + 60), A.z + 60); G.scene.add(rH.root); setHeldWeapon(rH, WPN.pistol);
    const rTag = Phonk.label('RUSSEL', '#f5d78e'); rTag.position.y = 2.3; rH.root.add(rTag);
    const am = makeAmen(); am.root.scale.setScalar(1.35); am.root.position.set(A.x + 6, 160, A.z + 16); G.scene.add(am.root); if (am.thumb) am.thumb.visible = false;
    const aTag = Phonk.label('BROTHER AMEN', '#ffe9a8'); aTag.position.y = 2.6; aTag.scale.set(2.6, 0.55, 1); am.root.add(aTag);
    const geo = new T.CylinderGeometry(1, 1, 1, 12, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
    const holy = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); G.scene.add(holy);
    const col = new T.Mesh(new T.CylinderGeometry(1.4, 3.5, 1, 20, 1, true), new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); G.scene.add(col);
    this.russel = { H: rH, x: rH.root.position.x, z: rH.root.position.z, tx: A.x - 6, tz: A.z + 20, cd: 1.5, down: 0 };
    this.amen = { am, y: 160, cd: 2, down: 0, beamT: 0, holy, col };
  },
  /* ---------- the mission ---------- */
  begin(def, M) {
    this.cleanup(); this.active = true; this.def = def; this.stage = 0; this.teased = true; this.t = 0; this.godsBack = false;
    def.area = M.marker(WAR_ARENA.x, WAR_ARENA.z + 20, 0x8e44ad, { r: 4, arrow: true }); M.blip(def.area, '#a64dff', '!', 8);
    const T = THREE, ecl = new T.Group(); ecl.position.set(WAR_ARENA.x, 170, WAR_ARENA.z - 90); G.scene.add(ecl);
    const disc = new T.Mesh(new T.SphereGeometry(16, 24, 16), new T.MeshBasicMaterial({ color: 0x020004, fog: false })); ecl.add(disc);
    const rim = new T.Sprite(new T.SpriteMaterial({ map: Phonk.glowTex(), color: PHONK_PURPLE, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false })); rim.scale.set(78, 78, 1); ecl.add(rim); ecl.renderOrder = -1;
    this.eclipse = ecl;
    M.obj('Get to <b>Central Park</b>. Russel and Brother Amen will meet you there.');
    HUD.subtitle('Russel (radio)', 'Look up, gass. The sky over the park… it\'s gone dark.', 5);
  },
  mission(def, M, dt) {
    const P = G.player, A = WAR_ARENA; this.t += dt; const t = this.t;
    if (this.stage === 0) {
      if (Math.hypot(P.x - A.x, P.z - A.z) < 85) { this.stage = 1; def.stage = 1; this.t = 0; Markers.remove(def.area); M.clearBlips();
        this.members = COUNCIL_DEFS.map(d => this.makeMember(d)); this.targets = this.members; this.makeAllies();
        HUD.banner('THE PHONK COUNCIL', 'The highest power in all of phonk', '#c77dff'); Sound.tone(45, 3, 0.25, 'sawtooth', 2); M.obj('…'); this.say = 0; }
      return;
    }
    if (this.stage === 1) {   // the reveal
      const lines = [[3, 'Elder Requiem', 'So. The little mortal who defeated the Hush.'], [7, 'Elder Requiem', 'Did you think he acted alone? The Hush was OUR servant. We sent him.'],
        [12, 'Elder Requiem', 'The Gods of Phonk grew too loud. Too free. Too powerful. So we ordered him to silence them — and all of phonk with them.'],
        [18, 'Elder Requiem', 'He failed. We did not. The Gods are banished beyond the sky. Now there is only you.'],
        [23, 'Russel', 'Two of us, actually. And I wore my good bow tie.'], [27, 'Brother Amen', 'Three. Brother Amen does not abandon his friends.']];
      if (this.say < lines.length && t > lines[this.say][0]) { const [, who, txt] = lines[this.say++]; HUD.subtitle(who, txt, 5); if (who === 'Brother Amen') { Sound.heavenly && Sound.heavenly(); this.amen.beamT = 1.6; } }
      if (t > 31) { this.stage = 2; def.stage = 2; this.t = 0; this.waveT = 0; this.bar(true); HUD.banner('THE WAR FOR PHONK', 'Defeat the Phonk Council', '#c77dff'); M.obj('Defeat <b>the Phonk Council</b>. Keep the acolytes off Russel and Amen.'); }
      return;
    }
    if ((this.stage === 2 || this.stage === 5) && !P.alive) return M.fail('You were wasted.');
    if (this.stage === 2) {
      this.waveT -= dt; const alive = M._peds.filter(p => p.alive && p.hostile).length;
      if (this.waveT <= 0 && alive < 3) { this.waveT = 22; this.acolytes(M, 5); }
      if (this.totalHp() <= this.totalMax() * 0.55) { this.stage = 3; def.stage = 3; this.t = 0; this.say = 0; this.shields(true);
        HUD.banner('THE COUNCIL UNITES', 'Requiem Chord', '#e74c3c'); HUD.subtitle('Elder Requiem', 'ENOUGH. Council — together.', 4); M.obj('<b>Survive.</b>'); Sound.tone(38, 4, 0.3, 'sawtooth', 1.5); G.shake = 1.2; }
    }
    if (this.stage === 3) {   // the tide turns
      const lines = [[3, 'Russel', 'Gass… I can\'t… get up…'], [6.5, 'Brother Amen', 'Forgive me, child… their power is… too great…'], [10, 'Elder Requiem', 'Kneel. Phonk ends tonight.']];
      if (this.say < lines.length && t > lines[this.say][0]) { const [, who, txt] = lines[this.say++]; HUD.subtitle(who, txt, 4); if (who === 'Russel') this.russel.down = 1; if (who === 'Brother Amen') this.amen.down = 1; }
      this.drainT = (this.drainT || 0) - dt; if (this.drainT <= 0) { this.drainT = 0.9; Combat.damagePlayer(9, A.x, A.z - 30, 'npc'); }
      if (t > 13 || (t > 7 && P.hp <= 12)) this.godsReturn(def, M);
    }
    if (this.stage === 4) {   // the Gods of Phonk return
      const lines = [[1.5, 'Rylan', 'Did someone call for the GODS OF PHONK?'], [4.5, 'Cody', 'Banished? Nah. We just took the long way back.'], [7.5, 'Elder Requiem', 'IMPOSSIBLE.'], [9.5, 'Rylan', 'Council\'s cooked. Everybody up — we finish this TOGETHER.']];
      if (this.say < lines.length && t > lines[this.say][0]) { const [, who, txt] = lines[this.say++]; HUD.subtitle(who, txt, 4); }
      if (t > 3 && !this.cleared) { this.cleared = true; for (const p of M._peds) if (p.alive && p.hostile) { setTimeout(() => { if (!p.alive || !Phonk.gods) return; const v = new THREE.Vector3(); Phonk.gods[Math.random() < 0.5 ? 0 : 1].orbs[0].getWorldPosition(v); Phonk.bolt(v.x, v.y, v.z, p.x, p.y + 1.2, p.z, 0.3); p.hit(999, v.x, v.z, 'npc'); }, rand(0, 1500)); } }
      if (t > 7.8 && !this.smited) { this.smited = true; const weak = this.members.filter(m => m.alive && m.d.id !== 'requiem').sort((a, b) => a.hp - b.hp)[0]; if (weak) { this.godStorm(weak, 10); this.kill(weak); } this.shields(false); HUD.banner('THE SHIELDS SHATTER', '', '#c77dff'); }
      if (t > 11) { this.stage = 5; def.stage = 5; this.t = 0; P.hp = 100; P.armor = 100; this.russel.down = 0; this.amen.down = 0; Sound.pass();
        HUD.subtitle('Russel', 'GASS! The boys are BACK! Bowtie Blaster, full power!', 4); setTimeout(() => HUD.subtitle('Brother Amen', 'Rise, all of you. Together, now!', 4), 4200);
        M.obj('Finish <b>the Phonk Council</b> — the Gods of Phonk are with you!'); }
    }
    if (this.stage === 5 && this.members.every(m => !m.alive)) { this.stage = 6; def.stage = 6; this.t = 0; this.say = 0; this.bar(false);
      HUD.banner('THE WAR FOR PHONK IS WON', 'The Phonk Council is no more', '#c77dff'); Sound.pass(); M.obj('Victory.'); }
    if (this.stage === 6) {
      const lines = [[2, 'Rylan', 'GG. Phonk diff.'], [5, 'Cody', 'Council\'s dissolved. We\'re the Council now. Meetings are optional.'], [9, 'Russel', 'Bowtie Friday AND Phonk Friday. Every Friday. Forever. I\'m making it law.'], [13.5, 'Brother Amen', 'Well fought, my children. I am going back up. Russel — call me before another 1994 happens.']];
      if (this.say < lines.length && t > lines[this.say][0]) { const [, who, txt] = lines[this.say++]; HUD.subtitle(who, txt, 4.5); }
      if (t > 14.5) this.amen.leave = true;
      if (t > 18 && !this.finished) { this.finished = true; M.complete(); }
    }
  },
  acolytes(M, n) { const A = WAR_ARENA; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = rand(22, 32); const p = M.ped({ type: 'gang', look: ACOLYTE_LOOK(), weapon: pick(['smg', 'ar', 'shotgun', 'ak']), x: A.x + Math.cos(a) * r, z: A.z + 10 + Math.sin(a) * r, hostile: true, state: 'attack', aggroR: 60, acc: 0.38, hp: 130 }); M.blip(p, '#e74c3c', '', 5); }
    HUD.subtitle('Elder Requiem', pick(['Acolytes. Silence them.', 'Rise, children of the quiet.', 'More. Send more.']), 2.5); },
  godsReturn(def, M) {
    this.stage = 4; def.stage = 4; this.t = 0; this.say = 0; this.godsBack = true; this.smited = false; this.cleared = false;
    if (!Phonk.spawned) Phonk.spawn(true, true);
    const el = Cutscene.el(), fl = el.querySelector('.flash'); fl.style.transition = 'opacity .25s'; fl.style.opacity = 0.95; el.classList.add('on'); setTimeout(() => { fl.style.transition = 'opacity 1.6s'; fl.style.opacity = 0; }, 350); setTimeout(() => { el.classList.remove('on'); fl.style.transition = ''; }, 2200);
    HUD.banner('THE GODS OF PHONK HAVE RETURNED', '', '#c77dff'); Sound.tone(55, 2.6, 0.3, 'sawtooth', 3); G.shake = 1.4; G.player.hp = Math.max(G.player.hp, 40);
  },
  /* ---------- damage ---------- */
  totalHp() { return this.members.reduce((s, m) => s + Math.max(0, m.alive ? m.hp : 0), 0); },
  totalMax() { return this.members.reduce((s, m) => s + m.maxHp, 0) || 1; },
  shields(on) { this.shielded = on; for (const m of this.members) m.shield.material.opacity = on && m.alive ? 0.22 : 0; },
  vulnerable() { return this.active && (this.stage === 2 || this.stage === 5); },
  hit(m, dmg, x, y, z) {
    if (!m.alive) return;
    if (!this.vulnerable()) { Effects.sparks && Effects.sparks(x, y, z, 3); m.shield.material.opacity = Math.max(m.shield.material.opacity, 0.35); return; }
    m.hp -= dmg; for (let i = 0; i < 3; i++) Effects.emit('fire', x, y, z, rand(-2, 2), rand(-1, 3), rand(-2, 2), 0.3, 0.6, 0.6, 0.2, 1);
    if (m.hp <= 0) this.kill(m);
  },
  bulletHit(m, dmg, x, y, z) { this.hit(m, dmg, x, y, z); HUD.hitmark(m.alive ? 'hit' : 'kill'); Sound.tone(m.alive ? 1600 : 700, 0.04, 0.06, 'square'); },
  blast(x, y, z, R, dmg, src) {   // explosions from you (rockets, tank shells, phonk blasts) hurt the Council
    if (!this.active || src !== 'player') return;
    for (const m of this.members) { if (!m.alive) continue; const d = Math.max(0, Math.hypot(m.x - x, m.y - y, m.z - z) - m.r); if (d < R * 1.6) this.hit(m, dmg * Math.max(0.35, 1 - d / (R * 1.6)), x, y, z); }
  },
  kill(m) {
    if (!m.alive) return; m.alive = false; m.hp = 0; m.deadT = 0;
    HUD.banner(m.d.name + ' FALLS', '', '#c77dff'); Sound.explosion(m.x, m.y, m.z); G.shake = Math.max(G.shake || 0, 1);
    for (let k = 0; k < 8; k++) { const a = Math.random() * TAU; Phonk.bolt(m.x, m.y, m.z, m.x + Math.cos(a) * 14, m.y + rand(-10, 8), m.z + Math.sin(a) * 14, 0.4); }
    const pb = PhonkSuit._lite; PhonkSuit._lite = false; PhonkSuit.purpleBlast(m.x, m.y, m.z, 14); PhonkSuit._lite = pb;
    if (m.d.id === 'requiem') HUD.subtitle('Elder Requiem', 'This… was… not… the score…', 4);
  },
  guard(dmg) {   // the reveal and the Gods' return are story beats — and the Requiem Chord brings you to the brink, never past it
    if (!this.active) return false; const P = G.player;
    if (this.stage === 1 || this.stage === 4 || this.stage === 6) return true;
    if (this.stage === 3) { const left = P.hp + Math.max(0, P.armor) * 0.75; if (left - dmg < 9) { P.armor = 0; P.hp = Math.max(9, Math.min(P.hp, 9)); HUD.hurt(0); return true; } }
    return false;
  },
  /* ---------- the Council's attacks ---------- */
  attack(m) {
    const P = G.player, pp = P.inCar || P, o = this.orbPos(m);
    const allyHit = this.stage === 3 && Math.random() < 0.4;
    if (allyHit) { const a = Math.random() < 0.5 ? this.russel.H.root.position : this.amen.am.root.position; Phonk.bolt(o.x, o.y, o.z, a.x, a.y + 1.2, a.z, 0.3, m.d.orbGlow === 0xff2a1a ? 0xff8a7a : 0xeacbff); return; }
    if (Math.random() < 0.55) { Phonk.bolt(o.x, o.y, o.z, pp.x + rand(-1, 1), (pp.y || 0) + 1.1, pp.z + rand(-1, 1), 0.3, m.d.orbGlow === 0xff2a1a ? 0xff8a7a : 0xeacbff); Combat.damagePlayer(this.stage === 3 ? 7 : 11, o.x, o.z, 'npc'); }
    else { const T = THREE, tx = pp.x + rand(-4, 4), tz = pp.z + rand(-4, 4), ty = 0.5; let dx = tx - o.x, dy = ty - o.y, dz = tz - o.z; const L = Math.hypot(dx, dy, dz) || 1;
      const g = new T.Group(); g.add(new T.Mesh(new T.SphereGeometry(0.7, 12, 8), new T.MeshBasicMaterial({ color: 0x050008 }))); const gl = new T.Sprite(Phonk.glowMat(m.d.orbGlow, 1)); gl.scale.set(3.4, 3.4, 1); g.add(gl); g.position.copy(o); G.scene.add(g);
      this.orbs.push({ g, x: o.x, y: o.y, z: o.z, dx: dx / L, dy: dy / L, dz: dz / L, sp: 26, t: 0 }); Sound.tone(80, 0.6, 0.12, 'sine', 0.5); }
  },
  orbPos(m) { const s = m.d.scale, h = m.g.rotation.y; return new THREE.Vector3(m.x + Math.sin(h) * 2.3 * s, m.y + 0.8 * s, m.z + Math.cos(h) * 2.3 * s); },
  allyFire(dt) {
    const live = this.members.filter(m => m.alive); if (!live.length || this.stage < 2 || this.stage === 6) return;
    const R = this.russel, Am = this.amen, k = this.stage === 5 ? 1.4 : 1;
    if (!R.down && this.stage !== 4) { R.cd -= dt; if (R.cd <= 0) { R.cd = rand(1.1, 1.6); const m = pick(live), v = new THREE.Vector3(); R.H.holder.getWorldPosition(v); const o = this.orbPos(m);
      Phonk.bolt(v.x, v.y, v.z, o.x + rand(-2, 2), o.y + rand(-2, 2), o.z, 0.22, 0xffd34d); this.hit(m, 55 * k, o.x, o.y, o.z); Sound.tone(1200, 0.06, 0.05, 'square', 0.5); } }
    if (!Am.down && this.stage !== 4) { Am.cd -= dt; if (Am.cd <= 0) { Am.cd = rand(2, 2.6); const m = pick(live); Am.target = m; Am.beamT = 0.55; this.hit(m, 95 * k, m.x, m.y, m.z); Sound.heavenly && Math.random() < 0.25 && Sound.heavenly(); } }
    if (this.stage === 5 && Phonk.gods) { this.godT = (this.godT || 0) - dt; if (this.godT <= 0) { this.godT = rand(0.7, 1.1); const m = pick(live), god = pick(Phonk.gods), hand = god.orbs[Math.random() < 0.5 ? 0 : 1], v = new THREE.Vector3(); hand.getWorldPosition(v); const o = this.orbPos(m);
      Phonk.bolt(v.x, v.y, v.z, o.x + rand(-2, 2), o.y + rand(-2, 2), o.z, 0.32); this.hit(m, 150, o.x, o.y, o.z);
      if (Math.random() < 0.15) HUD.subtitle(god.rylan ? 'Rylan' : 'Cody', pick(god.rylan ? ['TRAITORS!', 'Phonk diff!', 'Sit DOWN, old man!', 'Bass. BOOSTED.'] : ['…', 'You should\'ve stayed in your meeting.', 'Next.']), 1.8); } }
  },
  godStorm(m, n) { if (!Phonk.gods) return; for (let k = 0; k < n; k++) setTimeout(() => { if (!Phonk.gods) return; const god = Phonk.gods[k % 2], hand = god.orbs[k % 2], v = new THREE.Vector3(); hand.getWorldPosition(v); Phonk.bolt(v.x, v.y, v.z, m.x + rand(-3, 3), m.y + rand(-4, 4), m.z + rand(-3, 3), 0.4); }, k * 90); },
  bar(on) {
    const b = $('bossbar'); if (!b) return;
    if (on) { this._bb = true; b.querySelector('.bn').textContent = 'THE PHONK COUNCIL'; b.style.display = 'block'; }
    else if (this._bb) { this._bb = false; b.style.display = 'none'; b.querySelector('.bn').textContent = 'VICTOR PLUME'; $('bossSub').textContent = 'THE COUTURE SUIT'; $('bossFill').style.width = '100%'; }
  },
  /* ---------- per frame ---------- */
  update(dt) {
    const A = Missions.active;
    if (this.active && A !== this.def) { this.cleanup(); return; }
    // Russel calls once the Hush is beaten and the gods have vanished
    if (!this.active && Phonk.done() && !Phonk.warDone && !A && G.mode === 'play' && !this.teased) { this.teaseT = (this.teaseT || 0) + dt; if (this.teaseT > 20) { this.teased = true; HUD.subtitle('Russel (radio)', 'Gass… call me. NOW. Something is happening over Central Park. Press J.', 8); HUD.toast('Russel needs you — press J'); } }
    if (!this.active) return;
    const P = G.player, t = G.t;
    if (this.eclipse) this.eclipse.rotation.y += dt * 0.05;
    for (const m of this.members) {
      if (!m.alive) { m.deadT += dt; const k = clamp(1 - m.deadT / 2.2, 0, 1); m.g.scale.setScalar(Math.max(0.001, k)); m.g.position.y = m.y + m.deadT * 6; if (k <= 0 && m.g.parent) G.scene.remove(m.g); continue; }
      m.y = lerp(m.y, m.home + Math.sin(t * 0.8 + m.phase) * 1.2, Math.min(1, dt * (this.stage <= 1 ? 0.6 : 2)));
      m.g.position.set(m.x, m.y, m.z); m.g.rotation.y = Math.atan2((P.inCar ? P.inCar.x : P.x) - m.x, (P.inCar ? P.inCar.z : P.z) - m.z);
      m.rune.rotation.z += dt * (m.d.horns ? 0.25 : 0.4); m.aura.material.opacity = 0.25 + Math.sin(t * 2 + m.phase) * 0.08; m.og.material.opacity = 0.8 + Math.random() * 0.2;
      for (const tn of m.tents) { tn.g.rotation.z = tn.s * Math.sin(t * 1.4 + tn.j + m.phase) * 0.25; tn.g.rotation.x = Math.sin(t * 1.1 + tn.j * 2 + m.phase) * 0.3; }
      if (this.shielded) m.shield.material.opacity = 0.18 + Math.sin(t * 6 + m.phase) * 0.05; else m.shield.material.opacity = Math.max(0, m.shield.material.opacity - dt);
      if (this.stage === 2 || this.stage === 3 || this.stage === 5) { m.cd -= dt * (this.stage === 3 ? 2.6 : 1); if (m.cd <= 0 && P.alive) { m.cd = rand(2.8, 4.6) * (m.d.horns ? 0.8 : 1); this.attack(m); } }
    }
    // the Council's dark orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) { const o = this.orbs[i]; o.t += dt; const step = o.sp * dt; o.x += o.dx * step; o.y += o.dy * step; o.z += o.dz * step; o.g.position.set(o.x, o.y, o.z);
      const pp = P.inCar || P; if (o.y <= World.groundY(o.x, o.z) + 0.4 || o.t > 6 || Math.hypot(o.x - pp.x, o.y - (pp.y || 0) - 1, o.z - pp.z) < 1.6) { G.scene.remove(o.g); this.orbs.splice(i, 1); Combat.purple = true; try { Combat.explode(o.x, Math.max(0.4, o.y), o.z, 5.5, this.stage === 3 ? 60 : 95, 'npc'); } finally { Combat.purple = false; } } }
    // allies
    const R = this.russel, Am = this.amen, Ar = WAR_ARENA;
    if (R) { const H = R.H; R.x = lerp(R.x, R.tx, Math.min(1, dt * 0.5)); R.z = lerp(R.z, R.tz, Math.min(1, dt * 0.5)); H.root.position.set(R.x, World.groundY(R.x, R.z), R.z);
      const tgt = this.members.find(m => m.alive) || { x: Ar.x, z: Ar.z - 40 }; H.root.rotation.y = Math.atan2(tgt.x - R.x, tgt.z - R.z);
      if (R.down) { H.hips.position.y = lerp(H.hips.position.y, 0.42, Math.min(1, dt * 4)); H.hipL.rotation.x = H.hipR.rotation.x = -1.45; H.knL.rotation.x = H.knR.rotation.x = 1.9; H.torso.rotation.x = 0.55; H.head.rotation.x = 0.5; H.shL.rotation.set(0.2, 0, 0.1); H.shR.rotation.set(-0.6, 0, -0.1); }
      else { if (H.hips.position.y < 0.9) { H.hips.position.y = 0.93; H.torso.rotation.x = 0; H.head.rotation.x = 0; } const moving = Math.hypot(R.tx - R.x, R.tz - R.z) > 0.6; animateHuman(H, dt, { spd: moving ? 3 : 0, aim: this.stage >= 2 ? 1 : 0, pitch: -0.45 }); } }
    if (Am) { const am = Am.am, ty = Am.leave ? Am.y + dt * 30 : Am.down ? 0.4 : 5 + Math.sin(t * 1.3) * 0.4; Am.y = Am.leave ? ty : lerp(Am.y, ty, Math.min(1, dt * (this.stage <= 1 ? 0.7 : 2.5)));
      am.root.position.set(Ar.x + 6, Am.y, Ar.z + 16); am.root.rotation.x = lerp(am.root.rotation.x, Am.down ? -1.35 : 0, Math.min(1, dt * 3));
      const tgt = this.members.find(m => m.alive); if (tgt && !Am.down) am.root.rotation.y = Math.atan2(tgt.x - am.root.position.x, tgt.z - am.root.position.z);
      const H = am.H; if (Am.down) { H.shL.rotation.set(-0.3, 0, 0.4); H.shR.rotation.set(-0.3, 0, -0.4); } else { H.shL.rotation.set(-2.6, 0, 0.35); H.shR.rotation.set(-2.6, 0, -0.35); H.elL.rotation.x = H.elR.rotation.x = -0.2; }
      if (am.halo) am.halo.rotation.z = t * 0.6; if (am.aura) am.aura.lookAt(G.camera.position);
      Am.beamT -= dt; const bm = Am.holy, cl = Am.col;
      if (Am.beamT > 0 && Am.target && Am.target.alive && this.stage >= 2) { const o = am.root.position, g = Am.target; bm.position.set(o.x, o.y + 2.6, o.z); bm.lookAt(g.x, g.y, g.z); const L = Math.hypot(g.x - o.x, g.y - o.y - 2.6, g.z - o.z), w = 0.5 + Math.random() * 0.15; bm.scale.set(w, w, L); bm.material.opacity = 0.8 * Math.min(1, Am.beamT * 3); Phonk.flash(g.x, g.y, g.z, 5, 30, 0.1); }
      else bm.material.opacity = 0;
      if (this.stage === 1 && Am.beamT > 0) { cl.position.set(Ar.x + 6, 80, Ar.z + 16); cl.scale.set(1, 160, 1); cl.material.opacity = 0.2 * Math.min(1, Am.beamT); } else cl.material.opacity = Math.max(0, cl.material.opacity - dt * 0.3);
      if (Am.y > 200) { G.scene.remove(am.root); this.amen = null; } }
    this.allyFire(dt);
    if (this._bb) { $('bossFill').style.width = (this.totalHp() / this.totalMax() * 100).toFixed(1) + '%'; $('bossSub').textContent = this.shielded ? 'REQUIEM CHORD · SHIELDED' : this.members.filter(m => m.alive).map(m => m.d.name).join(' · '); }
  },
  cleanup() {
    for (const m of this.members) if (m.g.parent) G.scene.remove(m.g); this.members = []; this.targets = [];
    for (const o of this.orbs) G.scene.remove(o.g); this.orbs = [];
    if (this.russel) G.scene.remove(this.russel.H.root); this.russel = null;
    if (this.amen) { G.scene.remove(this.amen.am.root); G.scene.remove(this.amen.holy); G.scene.remove(this.amen.col); } this.amen = null;
    if (this.eclipse) G.scene.remove(this.eclipse); this.eclipse = null;
    this.bar(false); this.shielded = false; this.active = false; this.def = null; this.godsBack = false; this.finished = false; this.smited = false;
  }
};

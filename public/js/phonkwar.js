'use strict';
/* ================= The War for Phonk — guaranteed flow (add-on) =================
   Runs on top of "The War for Phonk" mission and makes sure it plays out like this:
     1. Russel and Brother Amen are waiting in Central Park (with a map marker).
     2. Meeting them plays a short scene, then the battle starts against whatever the Council (Rylan's version) has in the park.
     3. When the park is clear, any leftover Council forces retreat, and you're sent back to Russel and Amen.
     4. Back with them: a closing scene with Russel and Brother Amen, the reward is paid, and the chapter ends.
   The mission's own reward is paid by completing the mission (so it's never paid twice). */
const PhonkWar = {
  phase: 'off', M: null, spot: null, russel: null, amen: null, mons: [], marker: null, wave: 0, waves: [6, 8, 10], t: 0, done: false,
  KEY: 'hh_phonkwar_done',
  isWar(M) { return !!M && /war for phonk/i.test([M.title, M.name, M.id].join(' ')); },
  parkSpot() {
    let b = null; for (const k of (World.blocks || [])) { if (k.zone !== 'park') continue; const cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2; if (Math.hypot(cx, cz) > 170) continue;
      b = b ? { x0: Math.min(b.x0, k.x0), x1: Math.max(b.x1, k.x1), z0: Math.min(b.z0, k.z0), z1: Math.max(b.z1, k.z1) } : { x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1 }; }
    if (!b) return { x: 0, z: -40, box: { x0: -60, x1: 60, z0: -70, z1: -10 } };
    let x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
    for (let k = 0; k < 30 && World.collideCircle(x, z, 1.2, 0).hit; k++) { x += rand(-4, 4); z += rand(-4, 4); }   // clear patch of grass
    return { x, z, box: b };
  },
  objective(t) { this._obj = t; try { HUD.objective(t); } catch (e) { } },
  mark(x, z) { this.unmark(); try { this.marker = Markers.add(x, z, 0xf5d78e, { r: 2.2, h: 1.6, arrow: true, blip: true }); } catch (e) { } },
  unmark() { if (this.marker) { try { Markers.remove(this.marker); } catch (e) { } this.marker = null; } },
  // ---------- setup: Russel + Amen waiting in the park ----------
  start(M) {
    this.M = M; this.phase = 'meet'; this.spot = this.parkSpot(); const s = this.spot;
    this.ensureCast();
    this.mark(s.x, s.z); this.objective('Go to <b>Central Park</b>. Meet <b>Russel</b> and <b>Brother Amen</b>.');
    if (typeof FightWatch !== 'undefined') FightWatch.fired = true;   // this flow handles the ending itself
    if (typeof PhonkEnd !== 'undefined') PhonkEnd.pending = false;
  },
  // Brother Amen's monk outfit, built right onto a normal body so it never depends on other files
  monkify(H) {
    const T = THREE, wool = new T.MeshStandardMaterial({ color: 0x5a3e26, roughness: 1 }), woolDark = new T.MeshStandardMaterial({ color: 0x46301d, roughness: 1 }), rope = new T.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.9 });
    const white = new T.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 1 }), gold = new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3, emissive: 0x3a2a00 }), book = new T.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.7 }), pages = new T.MeshStandardMaterial({ color: 0xf5ecd2 });
    const mk = (geo, mat, parent, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    // floor-length habit (robe) hiding the legs and shoes
    const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new T.Vector2(0.18 + Math.pow(t, 1.35) * 0.25 + Math.sin(t * Math.PI) * 0.02, 1.0 - t * 0.98)); }
    mk(new T.LatheGeometry(pts, 24), wool, H.root, 0, 0, 0).scale.z = 0.85;
    mk(new T.CylinderGeometry(0.2 * (H.bw || 1), 0.23 * (H.bw || 1), 0.62, 16), wool, H.torso, 0, 0.27, 0).scale.z = 0.82;    // robe over the chest
    mk(new T.BoxGeometry(0.24, 0.95, 0.025), woolDark, H.torso, 0, 0.1, 0.17);                                              // scapular down the front
    const hood = mk(new T.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), woolDark, H.torso, 0, 0.5, -0.13); hood.rotation.x = -2.2; hood.scale.set(1.3, 0.8, 1.1);   // hood folded back
    const collar = mk(new T.TorusGeometry(0.12, 0.045, 6, 18), wool, H.torso, 0, 0.55, 0); collar.rotation.x = Math.PI / 2;
    for (const el of [H.elL, H.elR]) if (el) mk(new T.CylinderGeometry(0.11, 0.07, 0.26, 12), wool, el, 0, -0.17, 0);       // wide monk sleeves
    for (const sh of [H.shL, H.shR]) if (sh) mk(new T.CylinderGeometry(0.085, 0.1, 0.3, 10), wool, sh, 0, -0.12, 0);
    // rope belt with knotted ends
    const belt = mk(new T.TorusGeometry(0.21, 0.018, 6, 22), rope, H.hips, 0, 0.06, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(H.bw || 1, 0.82 * (H.bd || 1), 1);
    for (const sx of [0.05, -0.03]) { const c = mk(new T.CylinderGeometry(0.012, 0.012, 0.6, 6), rope, H.hips, sx, -0.24, 0.18); c.rotation.z = sx; for (const k of [0.1, -0.08, -0.26]) mk(new T.SphereGeometry(0.022, 6, 5), rope, c, 0, k, 0); }
    // head: bald crown with a white fringe, long white beard, white eyebrows and moustache
    const fringe = mk(new T.TorusGeometry(0.105, 0.03, 6, 20, Math.PI * 1.4), white, H.head, 0, 0.06, -0.005); fringe.rotation.set(Math.PI / 2, 0, Math.PI * 0.8);
    const beard = mk(new T.ConeGeometry(0.09, 0.3, 12), white, H.head, 0, -0.06, 0.07); beard.rotation.x = Math.PI + 0.22; beard.scale.z = 0.7;
    mk(new T.BoxGeometry(0.085, 0.018, 0.02), white, H.head, 0, 0.0, 0.115);                                                // moustache
    for (const sx of [-0.04, 0.04]) mk(new T.BoxGeometry(0.035, 0.012, 0.012), white, H.head, sx, 0.075, 0.11);               // eyebrows
    // a bible in his left hand and a gold crucifix on a cord
    if (H.elL) { const b = new T.Group(); b.position.set(0, -0.33, 0.07); b.rotation.set(0.35, 0, 0.1); H.elL.add(b); mk(new T.BoxGeometry(0.15, 0.2, 0.05), book, b, 0, 0, 0); mk(new T.BoxGeometry(0.14, 0.19, 0.045), pages, b, 0.006, 0, 0); mk(new T.BoxGeometry(0.02, 0.07, 0.006), gold, b, 0, 0.02, 0.026); mk(new T.BoxGeometry(0.05, 0.02, 0.006), gold, b, 0, 0.035, 0.026); }
    const cord = mk(new T.TorusGeometry(0.13, 0.006, 4, 20), rope, H.torso, 0, 0.5, 0.06); cord.rotation.x = 1.25;
    mk(new T.BoxGeometry(0.022, 0.11, 0.012), gold, H.torso, 0, 0.3, 0.19); mk(new T.BoxGeometry(0.07, 0.022, 0.012), gold, H.torso, 0, 0.32, 0.19);
    // sandals peeking out under the robe
    for (const sx of [-0.09, 0.09]) mk(new T.BoxGeometry(0.1, 0.03, 0.24), new T.MeshStandardMaterial({ color: 0x6b4a2a }), H.root, sx, 0.015, 0.06);
    // soft golden glow behind him
    try { const aura = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: amenGlowTex(), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); aura.position.set(0, 1.15, -0.35); H.root.add(aura); return aura; } catch (e) { return null; }
  },
  amenLook() { return { skin: '#e9c3a4', hair: 0, hairColor: '#f2f0ea', top: 0, topColor: '#5a3e26', shirtColor: '#5a3e26', pants: '#5a3e26', shoes: '#6b4a2a', hat: 0, build: 1, extra: 0, eye: '#6a8fb8', age: true, smile: true, stubble: true }; },
  dressScene() { try { const A = Scene.active && Scene.active.actors && Scene.active.actors.amen; if (A && A.H && !A._monk) { A._monk = true; this.monkify(A.H); } } catch (e) { } },
  amenPed(x, z) {
    const look = { skin: '#e9c3a4', hair: 0, hairColor: '#f2f0ea', top: 0, topColor: '#5a3e26', shirtColor: '#5a3e26', pants: '#5a3e26', shoes: '#6b4a2a', hat: 0, build: 1, extra: 0, eye: '#6a8fb8', age: true, smile: true, stubble: true };
    const p = Peds.add(new Ped({ type: 'friend', look, x, z, state: 'guard', hostile: false, mission: true, invuln: true }));
    p.name = 'Brother Amen'; p.noKnock = true;
    try { p._aura = this.monkify(p.H); } catch (e) { }
    return p;
  },
  // Russel and Brother Amen are always standing at the meeting spot (re-created if anything removed them)
  ensureCast() {
    const s = this.spot, gone = (p) => !p || p.removed || !p.alive || Peds.list.indexOf(p) < 0;
    if (gone(this.russel)) { this.russel = Peds.add(new Ped({ type: 'friend', look: Object.assign({}, RUSSEL_LOOK), x: s.x - 1.2, z: s.z + 0.6, state: 'guard', hostile: false, mission: true, invuln: true })); this.russel.name = 'Russel'; this.russel.noKnock = true; }
    if (gone(this.amenP)) this.amenP = this.amenPed(s.x + 1.3, s.z);
    for (const [p, x, z] of [[this.russel, s.x - 1.2, s.z + 0.6], [this.amenP, s.x + 1.3, s.z]]) if (Math.hypot(p.x - x, p.z - z) > 3) { p.x = x; p.z = z; p.state = 'guard'; }   // stay put
  },
  cleanup() {
    this.unmark(); for (const m of this.mons) { try { if (m.alive) { m.alive = false; m.remove(); } const i = Peds.list.indexOf(m); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } } this.mons = [];
    if (this.russel) { try { this.russel.remove(); const i = Peds.list.indexOf(this.russel); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } this.russel = null; }
    if (this.amenP) { try { this.amenP.remove(); const i = Peds.list.indexOf(this.amenP); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } this.amenP = null; }
    this.phase = 'off'; this.M = null; this.wave = 0; this._obj = null;
  },
  // ---------- battle ----------
  spawnWave() { this.wave = 1; HUD.banner('THE WAR FOR PHONK', 'Clear the park!', '#c77dff'); },   // no monsters of our own: the fight is Rylan's
  alive() { const B = this.spot.box; return Peds.list.filter(p => p !== G.player && p !== this.russel && p !== this.amenP && p.alive && !p.removed && p.y > -6 && (p.hostile || p.boss || p.state === 'attack') && p.x > B.x0 - 60 && p.x < B.x1 + 60 && p.z > B.z0 - 60 && p.z < B.z1 + 60); },
  retreatCouncil() {   // whatever else was attacking in the park (the Council's forces) pulls out with a purple flash
    const B = this.spot.box; for (const p of Peds.list.slice()) { if (p === G.player || p === this.russel || !p.alive || !(p.hostile || p.state === 'attack' || p.boss)) continue;
      if (p.x < B.x0 - 60 || p.x > B.x1 + 60 || p.z < B.z0 - 60 || p.z > B.z1 + 60) continue; try { Effects.emit('smoke', p.x, 1, p.z, 0, 2, 0, 1, 1.6, 0.5, 0.1, 0.8, 1.8, 0); p.alive = false; p.remove(); } catch (e) { } const i = Peds.list.indexOf(p); if (i >= 0) Peds.list.splice(i, 1); }
    try { const bb = document.getElementById('bossbar'); if (bb) bb.style.display = 'none'; } catch (e) { }
  },
  // ---------- scenes ----------
  meetScene() {
    const s = this.spot; return { at: { x: s.x, z: s.z, h: Math.atan2(G.player.x - s.x, G.player.z - s.z) },
      actors: { player: { name: 'You', look: 'player', pos: [0, 0, 4], h: 'russel' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1.2, 0, 0.6], h: 'player' }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [1.3, 0, 0], h: 'player' } },
      shots: [
        { dur: 4, cam: { from: [4.5, 2.4, 8], to: [3, 2, 6.5], look: [0, 1.4, 1.5], fov: 48 }, thumb: true, lines: [['Russel', 'Hello gass! Thank goodness. The Council took the gods — and their forces are all over the park.']] },
        { dur: 4, cam: { from: [-1.5, 1.6, 4.2], look: 'amen', fov: 40 }, thumb: true, lines: [['Brother Amen', 'I will hold the light here and keep Russel safe. You clear the darkness.'], ['Brother Amen', 'Every last one of them. Then come back to us.']] },
        { dur: 3.2, cam: { from: [1.2, 1.7, 1.2], look: 'player', fov: 42 }, pose: { russel: 'point' }, lines: [['Russel', 'Here they come! Go, gass, GO!']] }
      ] };
  },
  finaleScene() {   // Russel and Brother Amen only — the Gods of Phonk are left to Rylan's own scene
    const s = this.spot; return { at: { x: s.x, z: s.z, h: Math.atan2(G.player.x - s.x, G.player.z - s.z) },
      actors: { player: { name: 'You', look: 'player', pos: [0, 0, 3.6], h: 'russel' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1.2, 0, 0.6], h: 'player' }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [1.3, 0, 0], h: 'player' } },
      shots: [
        { dur: 4, cam: { from: [4, 2.2, 7.5], to: [3, 2, 6], look: [0, 1.4, 1], fov: 48 }, pose: { russel: 'cheer', player: 'cheer' }, lines: [['Russel', 'Good day lads! You did it, gass! Every last one!']] },
        { dur: 4, cam: { from: [-1.5, 1.6, 4.2], look: 'amen', fov: 40 }, lines: [['Brother Amen', 'Well done, both of you. The darkness is gone, and the park is at peace.'], ['Brother Amen', 'I am proud of you. Both of you.']] },
        { dur: 4, cam: { from: [2.4, 1.7, 3.6], look: 'russel', fov: 38 }, pose: { russel: 'up' }, lines: [['Russel', 'Thank you, Teacher. Chips are on me tonight — for everyone.'], ['Brother Amen', 'Spend wisely, Russel. And share.']] },
        { dur: 5, flash: true, sound: 'choir', cam: { from: [0.5, 1.6, 5], to: [0.4, 1.4, 4.4], look: [0, 40, -30], fov: 55 }, pose: { russel: 'up' }, lines: [['Gods of Phonk (voice)', 'Driver. You have honoured the drift. The beat is restored.'], ['Gods of Phonk (voice)', 'Accept our tribute. Five hundred thousand.'], ['Russel', 'HALF A MILLION?! Thank you, gods! Chips forever, gass!']] },
        { dur: 4.5, title: 'CHAPTER COMPLETE', sub: 'The War for Phonk', cam: { from: [2, 2.5, 7], to: [8, 18, 24], look: [0, 1.4, 0], fov: 50 }, pose: { russel: 'wave', player: 'wave' } }
      ] };
  },
  // ---------- main loop ----------
  tick(dt) {
    if (typeof G === 'undefined' || G.mode !== 'play' || this.done) return;
    const M = typeof Missions !== 'undefined' ? Missions.active : null, P = G.player;
    if (this.phase === 'off') { if (this.isWar(M)) this.start(M); return; }
    if (this.phase === 'meet' && !M) { this.cleanup(); return; }                  // abandoned before the fight: reset, it sets up again next time
    if (this.phase !== 'finale') this.ensureCast();
    if (!P || !P.alive) return;
    try { if (this.amenP && this.amenP._aura) this.amenP._aura.lookAt(G.camera.position); } catch (e) { }

    if (this._obj && (this.t -= dt) <= 0) { this.t = 1; const o = document.getElementById('objective'); if (o && o.innerHTML !== this._obj) this.objective(this._obj); }   // keep our objective on screen
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, near = Math.hypot(px - this.spot.x, pz - this.spot.z);
    if (this.phase === 'meet' && near < 9 && !(typeof Scene !== 'undefined' && Scene.active)) {
      this.phase = 'scene1'; this.unmark(); SCENES.phonkMeet = this.meetScene(); Scene.seen.phonkMeet = 0;
      Scene.play(SCENES.phonkMeet, () => { this.phase = 'battle'; this.missions0 = G.stats ? G.stats.missions : 0; this.wave = 0; this.spawnWave(); this.objective('Clear the <b>park</b>.'); this.clearT = 0; this.battleT = 0; }); this.dressScene();
      return;
    }
    if (this.phase === 'battle') {
      const left = this.alive().length; this.battleT = (this.battleT || 0) + dt;
      this.objective(left ? 'Clear the <b>park</b> — <b>' + left + '</b> enemies left' : 'Clear the <b>park</b>');
      this.clearT = left ? 0 : (this.clearT || 0) + dt;
      if ((this.battleT > 4 && this.clearT > 4) || this.battleT > 240) { this.retreatCouncil(); this.phase = 'return'; this.mark(this.spot.x, this.spot.z); HUD.banner('THE PARK IS CLEAR', 'Go back to Russel and Brother Amen', '#9ccc65'); this.objective('Go back to <b>Russel</b> and <b>Brother Amen</b>.'); }
      return;
    }
    if (this.phase === 'gap') { if ((this.gapT -= dt) <= 0) { this.phase = 'battle'; this.spawnWave(); } return; }
    if (this.phase === 'return') {
      const nearCast = Math.min(near, this.russel ? Math.hypot(px - this.russel.x, pz - this.russel.z) : 99, this.amenP ? Math.hypot(px - this.amenP.x, pz - this.amenP.z) : 99);
      this.retT = (this.retT || 0) + dt; this._obj = 'Go back to <b>Russel</b> and <b>Brother Amen</b> — <b>' + Math.max(0, Math.round(nearCast)) + ' m</b>';
      const ePressed = (typeof Input !== 'undefined' && Input.keys && (Input.keys.KeyE || Input.keys.e)) || this._eKey;
      const busy = (typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active && (this.cutT = (this.cutT || 0) + dt) < 8);
      if (!busy && (nearCast < 12 || (ePressed && nearCast < 25) || (this.retT > 60 && nearCast < 40))) { this._eKey = false; this.playFinale(); }
    }
  },
  playFinale() {
    this.tries = (this.tries || 0) + 1; try { if (typeof Cutscene !== 'undefined' && Cutscene.active && Cutscene.end) Cutscene.end(); } catch (e) { }
    try {
      this.unmark(); SCENES.phonkFinale = this.finaleScene(); Scene.seen.phonkFinale = 0;
      Scene.play(SCENES.phonkFinale, () => this.finish()); this.dressScene();
      if (Scene.active && Scene.active.def === SCENES.phonkFinale) { this.phase = 'finale'; return; }
      if (this.done) return;                                                     // the scene system finished it straight away
    } catch (e) { this.lastErr = e; try { if (Scene.active) Scene.end(); } catch (x) { } HUD.toast('Cutscene problem: ' + (e && e.message)); }
    if (this.tries >= 3) { this.phase = 'finale'; this.finish(); }               // never leave you stuck: finish without the scene
  },
  finish() {
    this.done = true; try { localStorage.setItem(this.KEY, '1'); } catch (e) { }
    if (typeof Scene !== 'undefined') Scene.seen.phonkEnd = 1;                        // the older ending must not play again
    if (typeof GodHide !== 'undefined') GodHide.set(false);                           // the gods are back in the park
    const M = this.M;
    const paidAlready = G.stats && this.missions0 != null && G.stats.missions > this.missions0;   // the mission already completed (and paid) on its own
    try { if (Missions.active && (Missions.active === M || this.isWar(Missions.active))) Missions.complete(); else if (paidAlready) HUD.banner('CHAPTER COMPLETE', 'The War for Phonk', '#c77dff'); else { Player.addCash(500000); HUD.banner('CHAPTER COMPLETE', '+$500,000', '#c77dff'); } } catch (e) { }
    setTimeout(() => { try { HUD.objective(null); } catch (e) { } this.cleanup(); this.done = true; }, 600);
    setTimeout(() => { try { HUD.subtitle('Russel (radio)', 'Hello gass! Get some rest. When you\'re ready for what\'s next, give me a call. Something big is coming.', 7); } catch (e) { } }, 6000);
    try { Save.save('story', true); } catch (e) { }
  }
};
(function () {
  try { PhonkWar.done = localStorage.getItem(PhonkWar.KEY) === '1' && false; } catch (e) { }   // replays allowed: the mission decides when it's done
  // while this flow is running, the older auto-ending and fight watcher stay quiet
  try { if (typeof PhonkEnd !== 'undefined') { PhonkEnd.trigger = function () { return; }; } } catch (e) { }   /* retired: this flow is the chapter's ending now */
  try { if (typeof FightWatch !== 'undefined') { const t = FightWatch.tick.bind(FightWatch); FightWatch.tick = function () { if (PhonkWar.phase !== 'off' || PhonkWar.done) return; return t(); }; } } catch (e) { }
  addEventListener('keydown', (e) => { if (e.code === 'KeyE' && PhonkWar.phase === 'return') PhonkWar._eKey = true; });
  setInterval(() => { try { PhonkWar.tick(0.25); } catch (e) { } }, 250);
})();

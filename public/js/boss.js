'use strict';
/* ================= Final boss: Victor Plume in the Couture Suit — and Brother Amen's Blessing ================= */
const PLUME_LOOK = { skin: '#f1cfb4', hair: 2, hairColor: '#141414', top: 3, topColor: '#5b2a86', shirtColor: '#f3e9ff', pants: '#3a1d55', shoes: '#111', hat: 0, build: 0, extra: 2, bowColor: '#d4af37', mustache: true, eye: '#3d2b1f' };

const BossFight = {
  active: false, stage: 0, boss: null, amen: null, beam: null,
  bar(show) { const b = $('bossbar'); if (!b) return; b.style.display = show ? 'block' : 'none'; },
  barUpdate() { const p = this.boss; if (!p) return; $('bossFill').style.width = Math.max(0, p.hp / p.maxHp * 100).toFixed(1) + '%'; $('bossSub').textContent = this.stage >= 4 ? 'DEFEATED' : p.hp <= p.maxHp * 0.301 ? 'THE COUTURE SUIT IS ABSORBING EVERYTHING' : 'THE COUTURE SUIT'; },
  // called from Combat.damagePlayer: during the fight you can't die before Brother Amen arrives
  guard(dmg) {
    if (!this.active || this.stage !== 1) return false; const P = G.player;
    if (P.hp - dmg * (P.armor > 0 ? 0.25 : 1) < 14) { P.hp = 14; P.armor = 0; HUD.hurt(0); this.amenComes(); return true; }
    return false;
  },
  amenComes() {
    if (this.stage !== 1) return; this.stage = 2; Missions.obj('…'); if (G.player.inCar) { try { Player.exitCar(true); } catch (e) { } }
    try { this._amenComes(); } catch (e) { console.error('Brother Amen could not arrive:', e); this.recover(null); }
  },
  /* if Amen's entrance cutscene ever fails, skip straight to his blessing — the fight always ends with Brother Amen */
  recover(A) {
    try { if (A) this.endCut(A); else { const el = Cutscene.el(); Cutscene.active = null; el.classList.remove('on'); document.body.classList.remove('cine'); } } catch (e) { Cutscene.active = null; }
    const P = G.player; P.hp = 100; P.armor = 100; this.stage = 3;
    HUD.banner('BROTHER AMEN\'S BLESSING', 'Press B to unleash it on Plume', '#ffe9a8'); Missions.obj('Press <b>B</b> — unleash <b>Brother Amen\'s Blessing</b> on Victor Plume!');
  },
  _amenComes() {
    const P = G.player, c = this.arena, T = THREE;
    const am = this.amen = makeAmen(); am.root.scale.setScalar(2.6); am.root.rotation.order = 'YXZ'; am.root.position.set(c.x, 80, c.z); G.scene.add(am.root);
    const beam = this.beam = new T.Mesh(new T.CylinderGeometry(1.5, 4, 1, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); G.scene.add(beam);
    Cutscene.el().classList.add('on'); document.body.classList.add('cine'); Sound.heavenly && Sound.heavenly();
    Cutscene.active = { kind: 'bossamen', t: 0, dur: 11, R: { x: c.x, z: c.z }, base: { fov: G.camera.fov }, said: 0 };
  },
  blessing() {
    if (this.stage !== 3) return; this.stage = 4; HUD.help(null, 'bless');
    Cutscene.el().classList.add('on'); document.body.classList.add('cine');
    Cutscene.active = { kind: 'blessing', t: 0, dur: 7, R: { x: this.boss.x, z: this.boss.z }, base: { fov: G.camera.fov }, said: 0, hit: false };
    Sound.heavenly && Sound.heavenly();
  },
  amenPose(t, arms) {
    const am = this.amen; if (!am) return; const H = am.H;
    if (arms === 'raise') { H.shL.rotation.set(-2.9, 0, 0.35); H.shR.rotation.set(-2.9, 0, -0.35); H.elL.rotation.x = H.elR.rotation.x = -0.15; }
    else if (arms === 'reach') { H.shR.rotation.set(-1.6, 0, -0.1); H.elR.rotation.x = -0.1; H.shL.rotation.set(-0.55, 0, 0.18); H.elL.rotation.x = -1.45; }
    else { H.shL.rotation.set(-0.55, 0, 0.18); H.elL.rotation.x = -1.45; H.shR.rotation.set(-0.2, 0, -0.15); H.elR.rotation.x = -0.3; }
    H.head.rotation.x = 0.3; am.halo.rotation.z = t * 0.6; am.aura.lookAt(G.camera.position);
    const q = new THREE.Quaternion(), rq = new THREE.Quaternion(); am.cross.parent.getWorldQuaternion(q); am.root.getWorldQuaternion(rq); am.cross.quaternion.copy(q.invert().multiply(rq)); am.thumb.visible = false;
  },
  cut(A, raw) {   // drives both boss cutscenes; returns true while running
    const t = (A.t += raw), C = G.camera, P = G.player, c = this.arena, am = this.amen, el = Cutscene.el(), flash = el.querySelector('.flash');
    if (A.kind === 'bossamen') {
      flash.style.opacity = (t < 0.3 ? t / 0.3 : t < 0.9 ? 1 : t < 2.4 ? 1 - (t - 0.9) / 1.5 : 0).toFixed(3);
      const k = smooth(clamp((t - 0.8) / 5, 0, 1)); this.amenY = lerp(80, 9, k) + Math.sin(t * 1.3) * 0.4; am.root.position.set(c.x, this.amenY, c.z); am.root.rotation.y = Math.atan2(P.x - c.x, P.z - c.z); am.root.rotation.x = 0.25;
      this.amenPose(t, t > 6.5 ? 'reach' : 'hold');
      const bx = this.amenY; this.beam.position.set(c.x, bx / 2, c.z); this.beam.scale.set(1, bx, 1); this.beam.material.opacity = 0.14 * clamp(t - 0.8, 0, 1);
      const look = smooth(clamp((t - 1.5) / 2.5, 0, 1)), cx = P.x + Math.sin(P.h || 0) * 4, cz = P.z + Math.cos(P.h || 0) * 4;
      C.position.set(cx, 1.2, cz); C.lookAt(lerp(P.x, c.x, look), lerp(1.2, this.amenY + 4, look), lerp(P.z, c.z, look)); C.fov = lerp(A.base.fov, 50, look); C.updateProjectionMatrix();
      G.cam = { x: cx, y: 1.2, z: cz, lx: 0, ly: 1, lz: 0 };
      if (P.H) { P.H.root.visible = true; P.H.hips.position.y = lerp(0.92, 0.5, clamp(t / 1.5, 0, 1) * (1 - clamp((t - 7) / 1.5, 0, 1))); }   // on a knee, then rises
      if (A.said === 0 && t > 3.5) { A.said = 1; Cutscene.say('Brother Amen', 'Rise, child. Russel told me about you. You fought bravely — but no suit is stronger than a good heart.'); }
      if (A.said === 1 && t > 7.5) { A.said = 2; Cutscene.say('Brother Amen', 'Take my blessing. Use it well.'); P.hp = 100; P.armor = 100; Sound.pass(); }
      if (t > A.dur || (t > 2 && Input.hit('Space'))) { this.endCut(A); this.stage = 3; HUD.banner('BROTHER AMEN\'S BLESSING', 'Press B to unleash it on Plume', '#ffe9a8'); Missions.obj('Press <b>B</b> — unleash <b>Brother Amen\'s Blessing</b> on Victor Plume!'); }
      return true;
    }
    if (A.kind === 'blessing') {
      const B = this.boss; this.amenPose(t, 'raise'); this.amenY = 9 + Math.sin(t * 2) * 0.3; if (am) am.root.position.y = this.amenY;
      if (!this.beam) { const T = THREE; this.beam = new T.Mesh(new T.CylinderGeometry(1.5, 4, 1, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); G.scene.add(this.beam); }
      const charge = clamp(t / 2.2, 0, 1), strike = t > 2.2;
      this.beam.position.set(B.x, this.amenY / 2 + 2, B.z); this.beam.scale.set(strike ? 1.6 + Math.sin(t * 30) * 0.2 : 0.4 + charge * 0.6, this.amenY + 4, strike ? 1.6 : 0.4 + charge * 0.6); this.beam.material.opacity = strike ? clamp(1 - (t - 2.2) / 3, 0.15, 0.9) : charge * 0.3;
      flash.style.opacity = (strike ? clamp(1 - (t - 2.2) / 0.8, 0, 1) : 0).toFixed(3);
      const orbit = t * 0.35, cx = B.x + Math.sin(orbit) * 16, cz = B.z + Math.cos(orbit) * 16; C.position.set(cx, 6 + charge * 3, cz); C.lookAt(B.x, 3 + (strike ? 0 : charge * 4), B.z); C.fov = 55; C.updateProjectionMatrix();
      G.cam = { x: cx, y: 7, z: cz, lx: B.x - cx, ly: -3, lz: B.z - cz };
      if (strike && !A.hit) { A.hit = true; Combat.explode(B.x, 0.6, B.z, 0.1, 0, null, true); Effects.fireball && Effects.fireball(B.x, 1, B.z, 1.2);
        if (Effects.shockwave) Effects.shockwave(B.x, B.z, 30);
        for (const p of this.guards) if (p.alive) { p.hp = 0; p.hit(999, B.x, B.z, G.player, {}); }
        B.bossOpen = true; B.hp = 1; B.state = 'cower'; B.hostile = false; B.cowerT = 1e9; if (B.H && B.H.holder) B.H.holder.visible = false; Sound.explosion && Sound.explosion(B.x, 1, B.z, 1.5); }
      if (A.said === 0 && t > 0.3) { A.said = 1; Cutscene.say('', '✝ BROTHER AMEN\'S BLESSING ✝'); }
      if (A.said === 1 && t > 3.6) { A.said = 2; Cutscene.say('Victor Plume', 'My suit… my beautiful suit… it\'s… it\'s CREASED.'); }
      if (t > A.dur) { this.endCut(A); this.victory(); }
      return true;
    }
    return false;
  },
  endCut(A) { const el = Cutscene.el(); Cutscene.active = null; el.classList.remove('on'); document.body.classList.remove('cine'); el.querySelector('.line').innerHTML = ''; el.querySelector('.flash').style.opacity = 0; G.camera.fov = A.base.fov; G.camera.updateProjectionMatrix(); if (G.player.H) G.player.H.hips.position.y = 0.92; },
  victory() {
    this.stage = 5; this.barUpdate(); HUD.banner('VICTOR PLUME DEFEATED', 'Detective Kask is on her way', '#f5d78e'); Missions.obj('Plume has surrendered. Wait for <b>Detective Kask</b>.');
    setTimeout(() => HUD.subtitle('Det. Moira Kask (radio)', 'I saw a beam of light from the other side of town. I\'m not going to ask. Plume\'s coming with me. Good work — whoever you are.', 7), 2500);
    setTimeout(() => { if (this.amen) { this.amenLeave = true; } }, 4000);
    setTimeout(() => { if (Missions.active && Missions.active.kind === 'boss') Missions.complete(); }, 9000);
  },
  cleanup() {
    this.active = false; this.stage = 0; this.bar(false); HUD.help(null, 'bless'); this.amenLeave = false;
    if (this.amen) { G.scene.remove(this.amen.root); this.amen = null; } if (this.beam) { G.scene.remove(this.beam); this.beam = null; }
  },
  update(dt) {
    if (!this.active) return;
    if (this.stage === 2 && !Cutscene.active) this.recover(null);   // Amen's entrance didn't take: don't strand the player
    if (this.amen && this.stage >= 3 && !Cutscene.active) {   // Amen hovers over the arena, glowing, until he leaves
      const am = this.amen; this.amenY = this.amenLeave ? (this.amenY || 9) + dt * 25 : 9 + Math.sin(G.t * 1.3) * 0.4; am.root.position.y = this.amenY; this.amenPose(G.t, this.stage === 3 ? 'reach' : 'hold');
      if (this.beam) { this.beam.material.opacity = Math.max(0, this.beam.material.opacity - dt * 0.2); }
      if (this.amenY > 150) { G.scene.remove(am.root); this.amen = null; }
    }
    if (this.stage === 3) { HUD.help('Press B — BROTHER AMEN\'S BLESSING', 'bless'); if (Input.hit('KeyB')) this.blessing(); }
    this.barUpdate();
  }
};

function jobBoss(o) {
  return {
    kind: 'boss', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after, final: o.final,
    start(M) {
      const c = BossFight.arena = { x: 300, z: -845 }; BossFight.active = true; BossFight.stage = 0; BossFight.guards = [];
      this.area = M.marker(c.x, c.z, 0x8e44ad, { r: 4, arrow: true }); M.blip(this.area, '#8e44ad', '', 8);
      M.obj('Go to <b>Halcyon International</b> — Plume is holed up by the hangars.');
    },
    update(M, dt) {
      const P = G.player, c = BossFight.arena, B = BossFight;
      if (B.stage === 0 && Math.hypot(P.x - c.x, P.z - c.z) < 50) {
        B.stage = 1; Markers.remove(this.area); M.clearBlips(); B.t0 = G.t;
        const boss = B.boss = M.ped({ type: 'gang', look: Object.assign({}, PLUME_LOOK), weapon: 'minigun', x: c.x + 6, z: c.z - 14, hostile: true, state: 'attack', aggroR: 90, acc: 0.42, hp: 2600 });
        boss.boss = true; boss.maxHp = 2600; boss.armor = 0; boss.noKnock = true; M.blip(boss, '#8e44ad', 'P', 8);
        this.guardSpawn = (list, r) => list.forEach((w, i) => { const a = i / list.length * TAU + Math.random() * 0.3; const g = M.ped({ type: 'gang', look: GANG_LOOK(), weapon: w, x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r - 6, hostile: true, state: 'attack', aggroR: 80, acc: 0.5, hp: 190 }); g.armor = 60; B.guards.push(g); M.blip(g, '#e74c3c', '', 5); });
        this.guardSpawn(['shotgun', 'ar', 'smg', 'ar', 'ak', 'lmg', 'ar', 'shotgun'], 12);
        B.bar(true); HUD.banner('VICTOR PLUME', 'in the Couture Suit — bulletproof velvet, 400 thread count', '#8e44ad');
        HUD.subtitle('Victor Plume', 'You ruined EVERYTHING. My lounge, my cousins, my ledger. Now you\'ll ruin nothing ever again. Behold — the COUTURE SUIT!', 6);
        M.obj('Defeat <b>Victor Plume</b>.');
      }
      if (B.stage === 1) {
        const boss = B.boss;
        if (boss && boss.hp <= boss.maxHp * 0.65 && !this.reinforced) { this.reinforced = true; this.guardSpawn(['ak', 'ar', 'smg', 'lmg', 'shotgun'], 22); HUD.subtitle('Victor Plume', 'Cousins! Clip-Ons! Anyone! GET IN HERE!', 3.5); }
        if (boss && boss.hp <= boss.maxHp * 0.301 && !this.berserk) { this.berserk = true; boss.acc = 0.72; HUD.subtitle('Victor Plume', 'HA! Velvet is BULLETPROOF, you fool! Now feel my fury!', 4); }
        // once the suit is soaking up everything, Plume overpowers you soon after (works even in god mode or a tank)
        if (boss && boss.hp <= boss.maxHp * 0.301) { this.absorbT = (this.absorbT || 0) + dt; if (!this.absorbHint) { this.absorbHint = true; M.obj('The <b>Couture Suit</b> is absorbing everything… <b>hold on</b>.'); } }
        if (((this.absorbT || 0) > 10 || G.t - B.t0 > 75) && !this.forced) { this.forced = true; HUD.subtitle('Victor Plume', 'Enough! The Velvet Volley!', 3); this.forcedAt = G.t + 1.5; }
        if (this.forcedAt && G.t > this.forcedAt) { this.forcedAt = 0; const P = G.player; P.hp = 14; P.armor = 0; Effects.fireball && Effects.fireball(P.x, 1, P.z, 0.6); B.amenComes(); }
      }
      if (B.stage >= 1 && B.stage < 4 && !G.player.alive) return M.fail('You were wasted.');
    },
    cleanup() { BossFight.cleanup(); }
  };
}

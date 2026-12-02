'use strict';
/* ================= In-engine cinematic scenes (story cutscenes) ================= */
// Coordinates in a scene are local to an anchor (the street outside The Velvet Bow by default):
// +z points out toward the road, +x along the pavement. The world holds still while a scene plays.
const KASK_LOOK = { skin: '#c68863', hair: 4, hairColor: '#2b1d14', top: 3, topColor: '#9a7b56', shirtColor: '#f2f2f2', pants: '#2c2c2c', shoes: '#1a1a1a', hat: 0, build: 0, extra: 0, eye: '#4a3a2a' };
const CLASP_LOOK = (n) => ({ skin: '#e9c9b0', hair: 2, hairColor: n ? '#3a2614' : '#1a1a1a', top: 3, topColor: '#4a1240', shirtColor: '#1a1a1a', pants: '#1a1a1a', shoes: '#111', hat: 0, build: 1, extra: 2, bowColor: '#6a0dad', mustache: !!n });

const Scene = {
  active: null,
  anchor(at) { if (at && at.x !== undefined) return at; const L = World.locs.lounge; return { x: L.x, z: L.z, h: Math.atan2(L.ox || 0, L.oz || 1) }; },
  toWorld(A, p) { const c = Math.cos(A.h), s = Math.sin(A.h); return [A.x + p[0] * c + p[2] * s, p[1], A.z - p[0] * s + p[2] * c]; },
  play(def, done) {
    if (this.active || Cutscene.active || !G.scene) { done && done(); return; }
    const A = this.anchor(def.at), T = THREE, actors = {};
    for (const k in def.actors || {}) { const a = def.actors[k]; let H;
      if (a.amen) { const am = makeAmen(); am.root.scale.setScalar(a.scale || 1.2); am.root.rotation.order = 'YXZ'; G.scene.add(am.root); actors[k] = { H: am.H, root: am.root, am, a, pos: a.pos, h: a.h || 0 }; continue; }
      let lk = a.look || (SC_LOOK[k] ? SC_LOOK[k]() : /^c\d/.test(k) ? SC_LOOK.clip() : RUSSEL_LOOK); if (lk === 'player') lk = Player.look || RUSSEL_LOOK;
      H = makeHuman(Object.assign({}, lk)); G.scene.add(H.root);
      if (k === 'russel') { const bag = new T.Mesh(new T.BoxGeometry(0.16, 0.22, 0.07), new T.MeshLambertMaterial({ color: 0xd68910 })); bag.position.set(0, -0.36, 0.06); H.elL.add(bag); }
      actors[k] = { H, root: H.root, a, pos: a.pos, h: a.h || 0 }; }
    // hide whoever is standing around the set so nothing clips through the actors
    const hidden = []; for (const p of Peds.list) if (p.H && p.H.root.visible && dist2(p.x, p.z, A.x, A.z) < 18 * 18) { p.H.root.visible = false; hidden.push(p.H.root); }
    for (const c of Vehicles.list) if (c.mesh && c.mesh.visible && dist2(c.x, c.z, A.x, A.z) < 14 * 14) { c.mesh.visible = false; hidden.push(c.mesh); }
    if (G.russel && G.russel.H && G.russel.H.root.visible) { G.russel.H.root.visible = false; hidden.push(G.russel.H.root); }
    if (G.player.H) { if (G.player.H.root.visible) hidden.push(G.player.H.root); G.player.H.root.visible = false; }
    const el = Cutscene.el(); el.classList.add('on'); document.body.classList.add('cine'); el.querySelector('.skip').textContent = 'Space · next line   Esc · skip scene';
    this.active = { def, A, actors, hidden, shot: 0, t: 0, line: 0, lineT: 0, done, base: { fov: G.camera.fov } };
    Cutscene.active = { kind: 'scene', R: { x: A.x, z: A.z }, t: 0 };
    if (def.music) Sound.heavenly && Sound.heavenly();
    this.enterShot(0);
  },
  enterShot(i) {
    const S = this.active; if (!S) return; const shot = S.def.shots[i]; if (!shot) return this.end();
    S.shot = i; S.t = 0; S.line = 0; S.lineT = 0; this.showLine();
    if (shot.title) this.title(shot.title, shot.sub);
    for (const k in shot.move || {}) { const m = shot.move[k], act = S.actors[k]; if (act) { act.from = act.pos; act.to = m.to; act.mT = m.t || shot.dur || 3; act.mt = 0; if (m.h !== undefined) act.h = m.h; } }
    for (const k in shot.set || {}) { const act = S.actors[k]; if (act) { if (shot.set[k].pos) act.pos = shot.set[k].pos; if (shot.set[k].h !== undefined) act.h = shot.set[k].h; if (shot.set[k].show !== undefined) act.root.visible = shot.set[k].show; } }
    if (shot.sound === 'horn') Sound.horn(S.A.x, 1, S.A.z); if (shot.sound === 'boom') Sound.explosion && Sound.explosion(S.A.x, 1, S.A.z); if (shot.sound === 'choir') Sound.heavenly && Sound.heavenly();
    const f = Cutscene.el().querySelector('.flash'); f.style.opacity = shot.flash ? 1 : 0;
  },
  title(t, sub) { const el = Cutscene.el().querySelector('.line'); el.innerHTML = `<div class="sc-title">${esc(t)}</div>${sub ? `<div class="sc-sub">${esc(sub)}</div>` : ''}`; },
  showLine() { const S = this.active, shot = S.def.shots[S.shot], L = (shot.lines || [])[S.line]; if (!L) { if (!shot.title) Cutscene.say('', ''); return; } Cutscene.say(L[0], L[1]); S.lineDur = Math.max(2.4, L[1].length / 15); S.speaker = L[0]; },
  nextLine() { const S = this.active; if (!S) return; const shot = S.def.shots[S.shot]; S.line++; S.lineT = 0; if (S.line >= (shot.lines || []).length) this.enterShot(S.shot + 1); else this.showLine(); },
  update(raw) {
    const S = this.active; if (!S) return false; const shot = S.def.shots[S.shot]; if (!shot) { this.end(); return true; }
    S.t += raw; S.lineT += raw; S.age = (S.age || 0) + raw;
    if (S.age > 0.6 && Input.hit('Escape')) { this.end(); return true; }
    if (S.lineT > 0.35 && (Input.hit('Space') || Input.hit('Enter') || Input.hit('KeyE'))) { this.nextLine(); return true; } const A = S.A, C = G.camera, t = S.t;
    // actors: idle life, talking gestures, scripted walks
    for (const k in S.actors) { const act = S.actors[k], H = act.H; if (act.am) act.root.visible = !!(shot.thumb || shot.flash); if (!act.root.visible) continue;
      let spd = 0; if (act.to) { act.mt += raw; const u = clamp(act.mt / act.mT, 0, 1); act.cur = [lerp(act.from[0], act.to[0], u), 0, lerp(act.from[2], act.to[2], u)]; spd = u < 1 ? Math.hypot(act.to[0] - act.from[0], act.to[2] - act.from[2]) / act.mT : 0; if (u >= 1) { act.pos = act.to; act.to = null; } }
      const p = act.cur && act.to ? act.cur : act.pos, w = this.toWorld(A, [p[0], act.a.amen ? (p[1] || 0) : 0, p[2]]);
      if (act.am) { act.root.position.set(w[0], (p[1] || 6) + Math.sin(t * 1.3) * 0.2, w[2]); act.root.rotation.y = A.h + act.h; act.root.rotation.x = 0.15; act.am.aura.lookAt(C.position); act.am.halo.rotation.z = t; act.am.thumb.visible = !!shot.thumb; if (shot.thumb) { act.H.shR.rotation.set(-1.25, 0, -0.25); act.H.elR.rotation.x = -1.95; } continue; }
      let hh = act.h; if (typeof hh === 'string') { const o = S.actors[hh]; if (o) { const q = o.cur && o.to ? o.cur : o.pos; hh = Math.atan2(q[0] - p[0], q[2] - p[2]); } else hh = 0; }
      act.root.position.set(w[0], World.groundY(w[0], w[2]), w[2]); act.root.rotation.y = A.h + hh;
      animateHuman(H, raw, { spd });
      const talking = S.speaker && act.a.name && S.speaker.indexOf(act.a.name) === 0 && S.lineT < S.lineDur;
      if (talking) { H.head.rotation.x = Math.sin(t * 8) * 0.05; H.head.rotation.y = Math.sin(t * 2.3) * 0.12; H.shR.rotation.set(-0.7 + Math.sin(t * 3) * 0.25, 0, -0.25); H.elR.rotation.x = -1.2 + Math.sin(t * 4.5) * 0.3; }
      const g = (shot.pose || {})[k]; if (g === 'arms') { H.shL.rotation.set(-0.4, 0, 0.9); H.shR.rotation.set(-0.4, 0, -0.9); H.elL.rotation.x = H.elR.rotation.x = -2.0; }
      else if (g === 'point') { H.shR.rotation.set(-1.5, 0, -0.1); H.elR.rotation.x = -0.1; }
      else if (g === 'chips') { H.shL.rotation.set(-0.6, 0, 0.2); H.elL.rotation.x = -1.6; H.shR.rotation.set(-1.0 + Math.abs(Math.sin(t * 2)) * 0.4, 0, -0.1); H.elR.rotation.x = -2.2; }
      else if (g === 'up') { H.head.rotation.x = -0.6; }
      else if (g === 'cuffed') { H.shL.rotation.set(0.5, 0, 0.3); H.shR.rotation.set(0.5, 0, -0.3); H.elL.rotation.x = H.elR.rotation.x = -0.4; H.head.rotation.x = 0.3; }
      else if (g === 'wave') { H.shR.rotation.set(-2.6, 0, -0.4); H.elR.rotation.x = -0.4 + Math.sin(t * 9) * 0.3; }
      else if (g === 'cheer') { H.shL.rotation.set(-2.9, 0, 0.3); H.shR.rotation.set(-2.9, 0, -0.3); H.elL.rotation.x = H.elR.rotation.x = -0.2 - Math.abs(Math.sin(t * 6)) * 0.4; } }
    // camera: interpolate between the shot's from/to, looking at a point or an actor
    const u = smooth(clamp(t / (shot.dur || 4), 0, 1)), c0 = shot.cam.from, c1 = shot.cam.to || c0, cp = this.toWorld(A, [lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u), lerp(c0[2], c1[2], u)]);
    let look = shot.cam.look; if (typeof look === 'string') { const act = S.actors[look]; const p = act ? (act.cur && act.to ? act.cur : act.pos) : [0, 0, 0]; look = [p[0], act && act.am ? (p[1] || 6) + 1.5 : 1.55, p[2]]; } const lp = this.toWorld(A, look || [0, 1.5, 0]);
    C.position.set(cp[0], cp[1], cp[2]); C.lookAt(lp[0], lp[1], lp[2]); const fov = shot.cam.fov || 50; if (Math.abs(C.fov - fov) > 0.1) { C.fov = fov; C.updateProjectionMatrix(); }
    G.cam = { x: cp[0], y: cp[1], z: cp[2], lx: lp[0] - cp[0], ly: lp[1] - cp[1], lz: lp[2] - cp[2] };
    const f = Cutscene.el().querySelector('.flash'); if (shot.flash) f.style.opacity = clamp(1 - t / 1.2, 0, 1).toFixed(2);
    // auto-advance lines and shots
    const lines = shot.lines || []; if (lines.length && S.lineT > S.lineDur + 0.6) this.nextLine(); else if (!lines.length && t > (shot.dur || 4)) this.enterShot(S.shot + 1);
    return true;
  },
  end() {
    const S = this.active; if (!S) return; this.active = null;
    for (const k in S.actors) G.scene.remove(S.actors[k].root); S.hidden.forEach(o => o.visible = true);
    if (G.player.inCar && G.player.H) G.player.H.root.visible = false;
    Cutscene.active = null; const el = Cutscene.el(); el.classList.remove('on'); document.body.classList.remove('cine'); el.querySelector('.line').innerHTML = ''; el.querySelector('.flash').style.opacity = 0; el.querySelector('.skip').textContent = 'Space · skip';
    G.camera.fov = S.base.fov; G.camera.updateProjectionMatrix();
    if (S.done) S.done();
  }
};
// route the freeze-frame tick to scenes
(function () { const upd = Cutscene.update.bind(Cutscene); Cutscene.update = function (raw) { if (this.active && this.active.kind === 'scene') return Scene.update(raw); return upd(raw); }; })();

/* ================= Story scenes ================= */
// Actor looks are resolved when a scene plays so later scripts (boss.js) can supply them.
const SC_LOOK = { russel: () => RUSSEL_LOOK, player: () => 'player', plume: () => PLUME_LOOK, kask: () => KASK_LOOK, dorian: () => CLASP_LOOK(0), dexter: () => CLASP_LOOK(1), clip: () => Object.assign(GANG_LOOK(), { extra: 2, bowColor: '#1e8449' }) };
const R0 = [-0.9, 0, 0.6], P0 = [1.0, 0, 1.9];
const SCENES = {
  opening: { actors: { russel: { name: 'Russel', pos: [-1.2, 0, 0.3], h: 'plume' }, plume: { name: 'Victor Plume', pos: [6, 0, 3.2], h: 'russel' }, c1: { pos: [7.4, 0, 2.2], h: 'russel' }, c2: { pos: [7.2, 0, 4.4], h: 'russel' } },
    shots: [
      { dur: 6, title: 'HALCYON HEAT', sub: 'Port Halcyon. A Tuesday. Chips o\'clock.', cam: { from: [14, 26, 34], to: [6, 7, 16], look: [0, 2, 0], fov: 55 }, pose: { russel: 'chips' } },
      { dur: 4, cam: { from: [-4.5, 1.6, 2.6], to: [-3.6, 1.6, 2.2], look: 'russel', fov: 40 }, pose: { russel: 'chips' }, lines: [['Russel', 'Hello gass! Welcome to The Velvet Bow. Finest lounge in Port Halcyon. Possibly the only one with a chip menu.']] },
      { dur: 5, move: { plume: { to: [1.4, 0, 1.2], t: 3.5 }, c1: { to: [2.8, 0, 0.6], t: 3.6 }, c2: { to: [2.6, 0, 2.6], t: 3.8 } }, cam: { from: [-2.6, 1.5, 4.8], to: [-2.2, 1.6, 4.2], look: 'plume', fov: 45 }, lines: [['Victor Plume', 'Russel. Lovely tie. Shame about the building.']] },
      { dur: 4, cam: { from: [3.6, 1.7, 2.8], look: 'russel', fov: 38 }, pose: { russel: 'arms' }, lines: [['Russel', 'Victor Plume. You\'ve got chip-grease on your loafers, my friend.'], ['Victor Plume', 'I bought the building under your lounge this morning. Your rent has tripled. Effective… also this morning.']] },
      { dur: 4, cam: { from: [-1.8, 1.65, 2.6], look: 'plume', fov: 36 }, pose: { plume: 'point' }, lines: [['Victor Plume', 'Pay by Friday, or the Clip-Ons will start redecorating. They\'re very fond of beige.']] },
      { dur: 4, move: { plume: { to: [9, 0, 3.6], t: 3.5, h: 1.6 }, c1: { to: [10, 0, 2.6], t: 3.6, h: 1.6 }, c2: { to: [10, 0, 4.6], t: 3.6, h: 1.6 } }, cam: { from: [-3.5, 1.7, 3.5], to: [-3.0, 1.75, 3.2], look: 'russel', fov: 42 }, lines: [['Russel', '…Brother Amen always said: when a man in a purple suit threatens you, find a friend who can drive.'], ['Russel', 'I need a friend who can drive.']] }
    ] },
  s0: { actors: { russel: { name: 'Russel', pos: R0, h: 'player' }, player: { name: 'You', pos: P0, h: 'russel' } },
    shots: [
      { dur: 4, cam: { from: [7, 4, 10], to: [4.5, 2.4, 6.5], look: [0, 1.4, 1.2], fov: 50 }, pose: { russel: 'chips' }, lines: [['Russel', 'Hello gass! You came. And you\'re wearing shoes, which already puts you ahead of my last driver.']] },
      { dur: 4, cam: { from: [2.4, 1.75, 3.6], look: 'russel', fov: 38 }, pose: { russel: 'chips' }, lines: [['Russel', 'I\'m Russel. Bow ties, chips, and the occasional small favour that pays very well.'], ['Russel', 'My old teacher, Brother Amen, used to say: "Help a neighbour, and the Lord pays in chips." He was a monk. He meant it literally.']] },
      { dur: 4, cam: { from: [-2.6, 1.7, 1.2], look: 'player', fov: 40 }, lines: [['Russel', 'Plume wants my lounge. I want my lounge more. You up for some driving?']] }
    ] },
  s6: { actors: { russel: { name: 'Russel', pos: R0, h: 'player' }, player: { name: 'You', pos: P0, h: 'russel' } },
    shots: [
      { dur: 4, title: 'THE BOW TIE JOB', sub: 'Every great heist starts with a man and a bag of chips.', cam: { from: [9, 9, 12], to: [5, 3, 7], look: [0, 1.4, 1], fov: 48 }, pose: { russel: 'chips' } },
      { dur: 4, cam: { from: [2.6, 1.7, 3.6], look: 'russel', fov: 38 }, pose: { russel: 'point' }, lines: [['Russel', 'Picture it. One armoured truck. Six bags of Plume\'s money. One heroic driver.'], ['Russel', 'And me, here, wearing my lucky bow tie, nervously eating chips. Very important job, that.']] },
      { dur: 4, cam: { from: [-2.4, 1.6, 1.5], look: 'player', fov: 38 }, lines: [['Russel', 'Brother Amen taught me never to steal. Technically this is "returning money to the waterfront". He\'d squint at it. But he\'d allow it.']] }
    ] },
  actEnd: { actors: { russel: { name: 'Russel', pos: R0, h: 'player' }, player: { name: 'You', pos: P0, h: 'russel' } },
    shots: [
      { dur: 4, cam: { from: [8, 3, 9], to: [5, 2, 6], look: [0, 1.5, 1], fov: 46 }, pose: { russel: 'cheer', player: 'cheer' }, lines: [['Russel', 'WE DID IT, GASS! The deed! The lounge! Bowtie Friday, every Friday, forever!']] },
      { dur: 4, cam: { from: [2.4, 1.7, 3.6], look: 'russel', fov: 36 }, pose: { russel: 'up' }, lines: [['Russel', 'Brother Amen, if you\'re watching — I didn\'t steal anything. I liberated it. Responsibly.']] },
      { dur: 4, cam: { from: [-2.5, 1.7, 1.3], look: 'player', fov: 38 }, sound: 'horn', lines: [['Russel', '…Hang on. My phone. "Unknown number"?'], ['Russel', '"Enjoy the waterfront while it lasts. My cousins send their regards." Cousins. Plume has COUSINS?']] },
      { dur: 4, title: 'END OF ACT I', sub: 'But a ferry is turning around somewhere…', cam: { from: [2, 2, 6], to: [10, 20, 30], look: [0, 1.6, 0], fov: 50 } }
    ] },
  s7: { actors: { russel: { name: 'Russel', pos: R0, h: 'dorian' }, player: { name: 'You', pos: P0, h: 'dorian' }, dorian: { name: 'Dorian Clasp', pos: [9, 0, 3], h: 'russel' }, dexter: { name: 'Dexter Clasp', pos: [10, 0, 4.4], h: 'russel' } },
    shots: [
      { dur: 4.5, title: 'ACT II', sub: 'The Clasp Twins', cam: { from: [-4, 12, 18], to: [-2, 3, 8], look: [2, 1.4, 1.5], fov: 50 }, move: { dorian: { to: [3.0, 0, 0.4], t: 4 }, dexter: { to: [3.6, 0, 2.6], t: 4.2 } } },
      { dur: 4, cam: { from: [-1.6, 1.6, 3.4], look: 'dorian', fov: 34 }, pose: { dorian: 'arms' }, lines: [['Dorian Clasp', 'Russel. I am Dorian Clasp. This is my brother, Dexter.'], ['Dexter Clasp', 'Hello.'], ['Dorian Clasp', 'Our cousin Victor tells us you have been… rude.']] },
      { dur: 4, cam: { from: [5.6, 1.7, 2.2], look: 'russel', fov: 38 }, lines: [['Russel', 'Good day lads! Lovely cravats. Very… velvety. Can I offer you some chips?'], ['Dexter Clasp', 'We do not eat chips. We do not smile. We do not lose.']] },
      { dur: 4, cam: { from: [-2.6, 1.7, 1.6], look: 'player', fov: 38 }, pose: { dorian: 'point' }, lines: [['Dorian Clasp', 'And you. The driver. We will be seeing you on the road.']] },
      { dur: 4, move: { dorian: { to: [11, 0, 3], t: 3.2, h: 1.6 }, dexter: { to: [11.6, 0, 4.4], t: 3.4, h: 1.6 } }, cam: { from: [2.2, 1.7, 4.2], look: 'russel', fov: 40 }, lines: [['Russel', 'Right. They seem nice.'], ['Russel', 'Dorian\'s driving round town in a plum Regent. Let\'s introduce him to the harbour.']] }
    ] },
  s8: { actors: { russel: { name: 'Russel', pos: [-2.2, 0, 0.3], h: 'kask' }, player: { name: 'You', pos: P0, h: 'kask' }, kask: { name: 'Det. Kask', pos: [8, 0, 4], h: 'player' } },
    shots: [
      { dur: 4, title: 'DETECTIVE MOIRA KASK', sub: 'Halcyon PD. Corkboard enthusiast.', cam: { from: [12, 2, 10], to: [7, 1.8, 7], look: 'kask', fov: 44 }, move: { kask: { to: [2.4, 0, 2.6], t: 3.8 } } },
      { dur: 4, cam: { from: [-0.4, 1.7, 3.4], look: 'kask', fov: 34 }, pose: { kask: 'point' }, lines: [['Det. Kask', 'You. You drive a lot, don\'t you? A plum Regent went into the harbour yesterday.'], ['Det. Kask', 'Witnesses describe the other driver as "average looking, possibly in a bow tie".']] },
      { dur: 4, cam: { from: [-3.8, 1.6, 2.2], look: 'russel', fov: 38 }, pose: { russel: 'chips' }, lines: [['Russel', 'Hello gass! Detective! Chip? Salt and vinegar. Very innocent flavour.'], ['Det. Kask', 'I don\'t accept snacks from persons of interest.']] },
      { dur: 4, cam: { from: [4.2, 1.7, 3.6], look: 'player', fov: 38 }, lines: [['Det. Kask', 'I have a corkboard, a lot of red string, and a whole free weekend. I\'ll be watching you.']] },
      { dur: 3.5, move: { kask: { to: [9, 0, 4], t: 3.2, h: 1.6 } }, cam: { from: [-1.6, 1.7, 4.4], look: 'russel', fov: 40 }, lines: [['Russel', 'She took a chip on the way out. I saw that. Progress.']] }
    ] },
  s11: { actors: { russel: { name: 'Russel', pos: R0, h: 'kask' }, player: { name: 'You', pos: P0, h: 'kask' }, kask: { name: 'Det. Kask', pos: [2.6, 0, 0.2], h: 'russel' } },
    shots: [
      { dur: 4, cam: { from: [6, 3, 9], to: [4, 2.2, 6], look: [0.8, 1.5, 0.8], fov: 46 }, lines: [['Det. Kask', 'I\'ve read the ledger. Every bribe. Half my department is in it. My captain is on page four.']] },
      { dur: 4, cam: { from: [-1.8, 1.65, 2.8], look: 'kask', fov: 36 }, pose: { kask: 'arms' }, lines: [['Det. Kask', 'I can\'t touch Plume without this — and I can\'t arrest him if he\'s on a plane. He\'s heading for the airport.'], ['Det. Kask', 'Stop that car. Don\'t kill him. I want him in a courtroom, sweating.']] },
      { dur: 4, cam: { from: [4.4, 1.7, 2.4], look: 'russel', fov: 38 }, lines: [['Russel', 'A detective and a chip shop owner, working together. Brother Amen would call this a parable.'], ['Det. Kask', 'Brother who?'], ['Russel', 'My old teacher. A monk. Lovely man. Terrible at poker.']] },
      { dur: 3.5, cam: { from: [-2.6, 1.7, 1.4], look: 'player', fov: 38 }, pose: { kask: 'point' }, lines: [['Det. Kask', 'Go. And driver — if I see you speeding, I didn\'t see you speeding.']] }
    ] },
  s12: { actors: { russel: { name: 'Russel', pos: R0, h: 'player' }, player: { name: 'You', pos: P0, h: 'russel' }, amen: { amen: true, name: 'Brother Amen', pos: [-3, 17, 16], h: Math.PI, scale: 2.2 } },
    shots: [
      { dur: 4, cam: { from: [5, 1.2, 7], to: [3.2, 1.5, 5], look: [0, 1.5, 1], fov: 46 }, pose: { russel: 'up' }, lines: [['Russel', 'Bulletproof velvet, gass. Four hundred thread count. The Clasp boys. And Plume, in a mech suit made of curtains.']] },
      { dur: 4, cam: { from: [2.4, 1.7, 3.6], look: 'russel', fov: 36 }, lines: [['Russel', 'Brother Amen used to say: when the odds are impossible, you go anyway — and you trust that help will come.'], ['Russel', 'He also said never trust a man whose suit has a pilot\'s seat. So, two for two.']] },
      { dur: 4, sound: 'choir', cam: { from: [1, 1.2, 4], to: [0.6, 1.0, 3.2], look: 'amen', fov: 55 }, thumb: true, lines: [['Russel', '…Did you see that? Up in the clouds? Never mind. Go. I\'ll be praying. With chips.']] }
    ] },
  finale: { actors: { russel: { name: 'Russel', pos: [-1.6, 0, 0.5], h: 'plume' }, player: { name: 'You', pos: [0.6, 0, 2.6], h: 'plume' }, kask: { name: 'Det. Kask', pos: [4.2, 0, 1.6], h: 'russel' }, plume: { name: 'Victor Plume', pos: [3.2, 0, 1.0], h: 'russel' }, amen: { amen: true, name: 'Brother Amen', pos: [-2, 15, 17], h: Math.PI, scale: 2.4 } },
    shots: [
      { dur: 4, title: 'EPILOGUE', sub: 'The Velvet Bow, one week later', cam: { from: [10, 14, 20], to: [5, 3, 8], look: [1, 1.4, 1], fov: 50 }, pose: { plume: 'cuffed' } },
      { dur: 4, cam: { from: [-1.2, 1.6, 3.6], look: 'plume', fov: 34 }, pose: { plume: 'cuffed' }, lines: [['Victor Plume', 'This is a misunderstanding. I want my lawyer. I want my tailor. I want my APEX.'], ['Det. Kask', 'You\'ll get a very nice orange jumpsuit. It\'ll go with your car.']] },
      { dur: 4, cam: { from: [4.8, 1.7, 3.4], look: 'russel', fov: 38 }, pose: { plume: 'cuffed', russel: 'chips' }, lines: [['Russel', 'Good day lads! Detective — on behalf of The Velvet Bow, a lifetime supply of chips.'], ['Det. Kask', '…Salt and vinegar?'], ['Russel', 'I\'m not a monster.']] },
      { dur: 4, cam: { from: [-2.6, 1.6, 4.4], look: 'player', fov: 38 }, pose: { plume: 'cuffed' }, lines: [['Det. Kask', 'And you. I never saw you speeding. I never saw you at the docks. I never saw any of it. Understood?']] },
      { dur: 5, flash: true, sound: 'choir', cam: { from: [0, 1.4, 6], to: [-0.5, 1.2, 5], look: 'amen', fov: 55 }, thumb: true, pose: { russel: 'up', player: 'up' }, lines: [['Brother Amen', 'Well done, Russel. And well done, driver. You did the right thing, all of it.'], ['Russel', 'Thank you, Teacher. Same time next week?']] },
      { dur: 5, title: 'THE END', sub: 'Port Halcyon is safe from bad tailoring — for now.', cam: { from: [2, 2, 7], to: [12, 26, 34], look: [0, 1.5, 0], fov: 50 }, pose: { russel: 'wave', player: 'wave', plume: 'cuffed' } }
    ] }
};
const STORY_SCENES = { 0: 's0', 6: 's6', 8: 's7', 9: 's8', 11: 's11', 12: 's12' };
Scene.seen = {};
Scene.story = function (key, done) { const d = SCENES[key]; if (!d || this.seen[key] || !G.player || !G.player.alive) { done && done(); return; } this.seen[key] = 1; this.play(d, done); };

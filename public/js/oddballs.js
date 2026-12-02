'use strict';
/* ================= Oddballs: Port Halcyon's weirdos and crazy old men (side quests, ? on the map) ================= */
const ODDBALLS = [
  { id: 'barnaby', name: 'Captain Barnaby Sludge', age: '83, retired sea captain (allegedly)', spot: () => ({ x: 3, z: CITY.land + 40, h: Math.PI }),
    look: { skin: '#e9b99a', hair: 0, hairColor: '#eeeeee', sideHair: true, beard3d: true, stubble: true, age: true, top: 1, topColor: '#1d2f4f', pants: '#2b2b2b', shoes: '#3a2a1a', hat: 1, hatColor: '#1d2f4f', build: 2, extra: 0, mustache: true },
    quirk: 'salute', kind: 'collect', reward: 8000, title: 'Treasure of the Halcyon',
    intro: ['AHOY! You there! Yes, you, landlubber!', 'Forty years ago I buried my treasure on this very beach. Or the one next to it. Or I dreamt it.', 'Four chests! Dig them up — they glow, like all good treasure — and bring old Barnaby his fortune!'],
    outro: 'Me TREASURE! …It\'s mostly bottle caps. But they\'re MY bottle caps. Here — take your share, sailor.' },
  { id: 'mabel', name: 'Mabel Quill', age: '67, independent researcher', spot: () => World.sidewalkPoint(2, 9, 'E'),
    look: { skin: '#f0c8a8', hair: 6, hairColor: '#c0c0c0', top: 2, topColor: '#7d3c98', pants: '#5d4037', shoes: '#111', hat: 2, hatColor: '#c0c0c0', build: 0, extra: 1, age: true },
    quirk: 'paranoid', kind: 'dwell', reward: 6000, title: 'Pigeon Patrol',
    intro: ['Psst. Over here. Don\'t look at the pigeons. They\'re listening.', 'They\'re not birds. They\'re drones. Feathered drones. I have DIAGRAMS.', 'Three signal nests near here. Stand in each one until my jammer beeps. And keep your voice down!'],
    outro: 'Signal jammed! Listen to that silence. …Well, there\'s still cooing. That\'s just a decoy. You\'ve done the city a great service.' },
  { id: 'fenwick', name: 'Old Man Fenwick', age: '88, lawn enthusiast', spot: () => World.sidewalkPoint(3, 2, 'S'),
    look: { skin: '#f2cfb4', hair: 0, hairColor: '#f4f4f4', sideHair: true, age: true, stubble: false, top: 1, topColor: '#9a7d5a', pants: '#7f8c8d', shoes: '#4e342e', hat: 0, build: 0, extra: 1, mustache: true },
    quirk: 'shake', kind: 'smash', reward: 7500, title: 'Gnome Wars',
    intro: ['You! Young person! Have you SEEN what the neighbours did to their lawns?', 'GNOMES. Little ceramic gnomes, staring at my roses all day. Smirking.', 'Eight of them. Smash every last one before the neighbours get home — two minutes! Run into them, hit them, drive over them. I don\'t care!'],
    outro: 'HA! Look at them! Rubble! Finally my roses can grow in peace. You\'re a good egg. Here, buy yourself some trousers that fit.' },
  { id: 'dez', name: 'Dez the Prophet', age: 'unknown, wears a sandwich board', spot: () => World.sidewalkPoint(8, 6, 'N'),
    look: { skin: '#8d5524', hair: 6, hairColor: '#2b2b2b', top: 0, topColor: '#e8e2c8', pants: '#556b2f', shoes: '#c0392b', hat: 0, build: 1, extra: 3, stubble: true, beard3d: true },
    quirk: 'preach', kind: 'route', reward: 9000, title: 'Spread the Word',
    intro: ['THE END IS NEAR! …ish. Within the decade. Probably.', 'Brother! The people must be WARNED. I have pamphlets. So many pamphlets.', 'Drive them round town — five drop points, two and a half minutes. Any vehicle. The prophecy waits for no one, but it does wait for traffic lights.'],
    outro: 'The word is SPREAD! Somewhere a man is reading my pamphlet in the bath. Destiny. Take this — the prophecy pays in cash.' },
  { id: 'otto', name: 'Grandpa Otto Vroom', age: '91, three-time Halcyon Grand Prix champion (1962–64)', spot: () => World.sidewalkPoint(13, 8, 'W'),
    look: { skin: '#eac3a3', hair: 0, hairColor: '#dddddd', sideHair: true, age: true, top: 2, topColor: '#b03a2e', pants: '#2c2c2c', shoes: '#111', hat: 3, hatColor: '#f4f4f4', build: 1, extra: 1, mustache: true },
    quirk: 'rev', kind: 'race', reward: 12000, title: 'Old Man Racing',
    intro: ['Kid. You look like you can drive. Barely.', 'In my day we raced through these docks with no seatbelts and no brakes. Brakes are for cowards.', 'Seven checkpoints. Beat my record and I\'ll give you my old Sixty-One. Lose and you buy me soup.'],
    outro: 'Hmph. Not bad. I was faster, but I was also younger and on a lot of coffee. The Sixty-One is yours — it\'s in storage. Treat her like a lady.' }
];

const Oddballs = {
  peds: {}, done: [], active: null, objs: [],
  save() { return this.done.slice(); },
  load(d) { this.done = Array.isArray(d) ? d.filter(id => ODDBALLS.some(o => o.id === id)) : []; },
  spawn() {
    for (const o of ODDBALLS) {
      if (this.peds[o.id] && !this.peds[o.id].removed) continue;
      const s = o.spot(); const look = Object.assign({}, o.look);
      const p = Peds.add(new Ped({ type: 'odd', look, x: s.x, z: s.z, h: s.h || 0, invuln: true, state: 'oddball' }));
      p.odd = o; p.mission = true; p.home = { x: s.x, z: s.z, h: s.h || 0 }; this.peds[o.id] = p;
    }
  },
  blips() { return ODDBALLS.filter(o => !this.done.includes(o.id) && this.peds[o.id]).map(o => { const p = this.peds[o.id]; return { x: p.home.x, z: p.home.z, color: '#b39ddb', label: '?', size: 6 }; })
      .concat(this.active && this.active.blips ? this.active.blips() : []); },
  near() { const P = G.player; if (!P || P.inCar || !P.alive) return null; for (const id in this.peds) { const p = this.peds[id]; if (p && dist2(p.x, p.z, P.x, P.z) < 7) return p; } return null; },
  talk(p) {
    const o = p.odd, finished = this.done.includes(o.id);
    const lines = finished ? [pick(['Oh, it\'s you! My favourite young person.', 'Back again? I have nothing for you. Go away. …Come back soon.', 'Have you told Russel about me? Don\'t. He owes me a fiver.'])] : this.active ? ['You\'re busy. Come back when you\'re not.'] : o.intro;
    const accept = !finished && !this.active && !Missions.active && !Heist.live;
    if (!finished && Missions.active) lines.push('…You\'re on a job for that bow-tie fellow? Finish it first.');
    let i = 0; const box = $('dialog'); HUD.modalOpen = true; G.paused = true; this.dialog = true; if (document.pointerLockElement) document.exitPointerLock();
    const show = () => { const last = i >= lines.length - 1;
      box.innerHTML = `<div class="who" style="color:#b39ddb">${esc(o.name.toUpperCase())} <span class="phone">${esc(o.age)}</span></div>${accept ? `<div class="dmission">Oddball · ${esc(o.title)} · Pays ${fmtMoney(o.reward)}</div>` : ''}<div class="dline">${esc(lines[i])}</div><div class="dbtn">${!last ? '<button id="oNext">Continue (E)</button>' : accept ? '<button id="oYes">Help them (E)</button><button id="oNo" class="ghost">Back away slowly (Esc)</button>' : '<button id="oNo">Leave (E)</button>'}</div>`;
      box.style.display = 'block'; if ($('oNext')) $('oNext').onclick = () => { i++; show(); }; if ($('oYes')) $('oYes').onclick = () => fin(true); if ($('oNo')) $('oNo').onclick = () => fin(false); };
    const key = (e) => { if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (i < lines.length - 1) { i++; show(); } else fin(accept); } else if (e.code === 'Escape') { e.preventDefault(); fin(false); } };
    const fin = (yes) => { removeEventListener('keydown', key, true); box.style.display = 'none'; HUD.modalOpen = false; G.paused = false; this.dialog = false; lockPointer(); if (yes) this.start(o); };
    addEventListener('keydown', key, true); show();
  },
  /* ---------- quests ---------- */
  start(o) {
    const P = G.player, A = this.active = { o, t: 0, items: [], marks: [], k: 0 };
    HUD.banner(o.title, 'Oddball · ' + o.name, '#b39ddb');
    const glow = (x, z, col) => { const T = THREE, g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(0.7, 0.45, 0.45), new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.4 })); b.position.y = 0.4; g.add(b);
      const lid = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.7, 10, 1, false, 0, Math.PI), new T.MeshLambertMaterial({ color: 0x6b4a2f })); lid.rotation.z = Math.PI / 2; lid.position.y = 0.62; g.add(lid);
      const s = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshBasicMaterial({ map: amenGlowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.position.y = 0.6; g.add(s); g.userData.glow = s;
      g.position.set(x, World.groundY(x, z), z); G.scene.add(g); this.objs.push(g); return g; };
    if (o.kind === 'collect') { const xs = [-420, -150, 260, 520]; xs.forEach((x, i) => { const z = CITY.land - 22 + (i % 2) * 8; A.items.push({ x, z, m: glow(x, z, 0xc9962e) }); });
      A.goal = 4; A.obj = () => 'Dig up Barnaby\'s treasure on the south beach: <b>' + A.k + ' / 4</b>, then bring it back to the pier.'; A.blips = () => A.items.filter(it => !it.got).map(it => ({ x: it.x, z: it.z, color: '#f2c14e', label: '$', size: 6 })).concat(A.k >= 4 ? [{ x: this.peds.barnaby.x, z: this.peds.barnaby.z, color: '#b39ddb', label: '?', size: 7 }] : []); }
    if (o.kind === 'dwell') { const p = this.peds.mabel; for (let k = 0; k < 3; k++) { let s = null; for (let a = 0; a < 25 && !s; a++) s = World.randomSidewalk(p.x, p.z, 50 + k * 30, 110 + k * 40); if (!s) s = { x: p.x + 30 * (k + 1), z: p.z }; A.items.push({ x: s.x, z: s.z, need: 3, m: Markers.add(s.x, s.z, 0xb39ddb, { r: 2.2, label: 'NEST' }) }); }
      A.goal = 3; A.obj = () => 'Jam the pigeon nests — stand in each circle: <b>' + A.k + ' / 3</b>' + (A.prog ? ' · jamming ' + Math.round(A.prog * 100) + '%' : ''); A.blips = () => A.items.filter(it => !it.got).map(it => ({ x: it.x, z: it.z, color: '#b39ddb', label: '◎', size: 6 })); }
    if (o.kind === 'smash') { const p = this.peds.fenwick; A.time = 120; this.makeGnomes(A, p); A.goal = A.items.length; A.obj = () => 'Smash the neighbours\' gnomes: <b>' + A.k + ' / ' + A.goal + '</b>'; A.blips = () => A.items.filter(it => !it.got).map(it => ({ x: it.x, z: it.z, color: '#e74c3c', label: '', size: 5 })); }
    if (o.kind === 'route') { const p = this.peds.dez; let px = p.x, pz = p.z; A.time = 150; for (let k = 0; k < 5; k++) { let s = null; for (let a = 0; a < 25 && !s; a++) s = World.randomLane(px, pz, 120, 220); if (!s) break; A.items.push({ x: s.x, z: s.z, need: 0, m: Markers.add(s.x, s.z, 0xb39ddb, { r: 4 }) }); px = s.x; pz = s.z; }
      A.goal = A.items.length; A.obj = () => 'Deliver Dez\'s pamphlets — drive through the drop points: <b>' + A.k + ' / ' + A.goal + '</b>'; A.blips = () => A.items.filter(it => !it.got).map((it, i) => ({ x: it.x, z: it.z, color: '#b39ddb', label: '✉', size: 6 }));
      if (!P.inCar) HUD.subtitle('Dez the Prophet', 'You\'ll want a vehicle. Borrow one. The Lord understands.', 4); }
    if (o.kind === 'race') { const p = this.peds.otto; let px = p.x, pz = p.z, dist = 0; for (let k = 0; k < 7; k++) { let s = null; for (let a = 0; a < 25 && !s; a++) s = World.randomLane(px, pz, 90, 150); if (!s) break; dist += Math.hypot(s.x - px, s.z - pz) * 1.3; A.items.push({ x: s.x, z: s.z, need: 0, m: Markers.add(s.x, s.z, 0xff7043, { r: 4 }) }); px = s.x; pz = s.z; }
      A.items.forEach((it, i) => it.m.g.visible = i === 0); A.time = Math.round(dist / 23 + 12); A.order = true; A.goal = A.items.length;
      A.obj = () => 'Beat Otto\'s record — checkpoint <b>' + Math.min(A.k + 1, A.goal) + ' / ' + A.goal + '</b>'; A.blips = () => A.items.filter(it => !it.got).slice(0, 1).map(it => ({ x: it.x, z: it.z, color: '#ff7043', label: String(A.k + 1), size: 7 }));
      if (!P.inCar) HUD.subtitle('Grandpa Otto Vroom', 'Well? Get a car! The clock\'s already running. I\'m ninety-one, I don\'t have time to wait.', 5); }
    this.refreshObj();
  },
  makeGnomes(A, p) {
    const T = THREE, red = new T.MeshLambertMaterial({ color: 0xc0392b }), blue = new T.MeshLambertMaterial({ color: 0x2471a3 }), skin = new T.MeshLambertMaterial({ color: 0xf0c8a8 }), white = new T.MeshLambertMaterial({ color: 0xf4f4f4 });
    const blk = World.blockAt(p.x, p.z - 10) || World.blocks[0];
    for (let k = 0; k < 8; k++) { const x = lerp(blk.x0 + 6, blk.x1 - 6, (k % 4 + 0.5) / 4) + rand(-3, 3), z = lerp(blk.z0 + 6, blk.z1 - 6, k < 4 ? 0.12 : 0.88) + rand(-1.5, 1.5); const r = World.collideCircle(x, z, 0.5, 0);
      const g = new T.Group(); const b = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.32, 10), blue); b.position.y = 0.32; g.add(b); const h = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), skin); h.position.y = 0.58; g.add(h);
      const hat = new T.Mesh(new T.ConeGeometry(0.15, 0.36, 10), red); hat.position.y = 0.82; g.add(hat); const bd = new T.Mesh(new T.ConeGeometry(0.1, 0.2, 8), white); bd.position.set(0, 0.47, 0.08); bd.rotation.x = Math.PI; g.add(bd);
      g.position.set(r.x, World.groundY(r.x, r.z) + 0.02, r.z); g.rotation.y = rand(0, TAU); G.scene.add(g); this.objs.push(g); A.items.push({ x: r.x, z: r.z, m: g }); }
  },
  refreshObj() { const A = this.active; if (A) HUD.objective(A.obj()); },
  finish(ok, why) {
    const A = this.active; if (!A) return; this.active = null; HUD.objective(null); HUD.timer(null);
    A.items.forEach(it => { if (it.m && it.m.g) Markers.remove(it.m); else if (it.m) G.scene.remove(it.m); }); this.objs.forEach(g => G.scene.remove(g)); this.objs = [];
    const o = A.o;
    if (ok) { this.done.push(o.id); Player.addCash(o.reward); HUD.banner('ODDBALL COMPLETE', o.title + ' · +' + fmtMoney(o.reward), '#b39ddb'); Sound.pass(); HUD.subtitle(o.name, o.outro, 7); Activities.addXP(400, 'oddball');
      if (o.id === 'otto') { Player.ownedCars.push({ id: 'sixtyone', color: 0xb22222, prop: Props.firstFree() || 'legacy', out: false }); setTimeout(() => HUD.toast('Otto\'s Halden Sixty-One is in your storage — call Dutch on your phone.'), 3000); }
      if (this.done.length === ODDBALLS.length) setTimeout(() => { HUD.banner('EVERY ODDBALL HELPED', '+$50,000 · Port Halcyon\'s strangest thank you', '#b39ddb'); Player.addCash(50000); }, 6000);
      setTimeout(() => HUD.subtitle('Russel (text)', pick(['I hear you\'ve been helping ' + o.name + '. Brave. Very brave.', 'Word travels fast, gass. ' + o.name + ' won\'t stop talking about you.', o.name + '? Eish. Amen once lent them a ladder. Never saw it again.']), 6), 9000);
      Save.save('oddball', true); }
    else { HUD.banner('ODDBALL FAILED', why || '', '#ff6b6b'); Sound.fail(); }
  },
  update(dt) {
    if (!this._spawned && G.player && World.blocks.length) { this._spawned = true; this.spawn(); }
    const P = G.player; if (!P) return;
    const np = this.near();
    if (np && !this.active && !Missions.active && !HUD.modalOpen) { HUD.help('Press E to talk to ' + np.odd.name, 'odd'); if (Input.hit('KeyE') && !Interact.current) { HUD.help(null, 'odd'); this.talk(np); } }
    else HUD.help(null, 'odd');
    const A = this.active; if (!A) return;
    if (!P.alive) return this.finish(false, 'You were wasted.');
    if (Missions.active) return this.finish(false, 'You took a job from Russel.');
    A.t += dt; if (A.time) { const left = A.time - A.t; HUD.timer(Math.max(0, left)); if (left <= 0) return this.finish(false, 'Out of time.'); }
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, o = A.o;
    if (o.kind === 'collect') { A.items.forEach(it => { if (it.got) return; it.m.userData.glow.lookAt(G.camera.position); it.m.rotation.y += dt; if (dist2(it.x, it.z, px, pz) < 4) { it.got = true; G.scene.remove(it.m); A.k++; Sound.cash(); HUD.toast('Treasure! ' + A.k + ' / 4'); this.refreshObj(); } });
      if (A.k >= 4 && dist2(px, pz, this.peds.barnaby.x, this.peds.barnaby.z) < 16) this.finish(true); }
    if (o.kind === 'dwell') { const it = A.items.find(x => !x.got && Markers.inside(x.m, px, pz));
      if (it && !P.inCar) { it.need -= dt; A.prog = 1 - it.need / 3; if (G.frame % 20 === 0) Sound.tone(1200 + A.prog * 600, 0.04, 0.03, 'square'); if (it.need <= 0) { it.got = true; Markers.remove(it.m); A.k++; A.prog = 0; HUD.toast('Nest jammed!'); if (A.k >= A.goal) return this.finish(true); } this.refreshObj(); }
      else if (A.prog) { A.prog = 0; this.refreshObj(); } }
    if (o.kind === 'smash') A.items.forEach(it => { if (it.got) return; const r = P.inCar ? 2.4 : 1.1; if (dist2(it.x, it.z, px, pz) < r * r) { it.got = true; G.scene.remove(it.m); Effects.smoke(it.x, 0.4, it.z, 0.35, 0.5); Sound.impact ? Sound.impact(it.x, 0.4, it.z, 0.6) : 0; A.k++; this.refreshObj(); if (A.k >= A.goal) this.finish(true); } });
    if (o.kind === 'route' || o.kind === 'race') { const next = A.order ? A.items.find(x => !x.got) : null;
      A.items.forEach(it => { if (it.got || (next && it !== next)) return; if (P.inCar && Markers.inside(it.m, px, pz)) { it.got = true; Markers.remove(it.m); A.k++; Sound.cash(); if (A.order) { const n = A.items.find(x => !x.got); if (n) n.m.g.visible = true; } this.refreshObj(); } });
      if (A.k >= A.goal && this.active) this.finish(true); }
  }
};
// oddballs stand around being odd
Ped.prototype.oddball = function (dt, pd2) {
  const P = G.player; this.spd = lerp(this.spd, 0, 0.2);
  if (this.home && dist2(this.x, this.z, this.home.x, this.home.z) > 4) { this.moveTo(this.home.x, this.home.z, 1.4, dt); return; }
  if (pd2 < 150) this.h += angDiff(this.h, Math.atan2(P.x - this.x, P.z - this.z)) * dt * 3; else this.h += angDiff(this.h, this.home ? this.home.h : this.h) * dt;
  this._oddT = (this._oddT || 0) + dt;
};
Ped.prototype.oddPose = function () {
  const H = this.H, t = this._oddT || 0, q = this.odd && this.odd.quirk;
  if (q === 'salute') { if (Math.sin(t * 0.8) > 0.3) { H.shR.rotation.set(-2.4, 0, -0.9); H.elR.rotation.x = -1.9; } }
  else if (q === 'paranoid') { H.head.rotation.y = Math.sin(t * 2.3) * 0.7; H.torso.rotation.x = 0.15; }
  else if (q === 'shake') { H.shR.rotation.set(-1.6, 0, -0.2); H.elR.rotation.x = -0.4 + Math.sin(t * 14) * 0.25; H.torso.rotation.x = 0.2; }
  else if (q === 'preach') { const k = Math.sin(t * 2); H.shL.rotation.set(-2.6 - k * 0.3, 0, 0.4); H.shR.rotation.set(-2.6 + k * 0.3, 0, -0.4); H.elL.rotation.x = H.elR.rotation.x = -0.3; H.head.rotation.x = -0.25; }
  else if (q === 'rev') { H.shL.rotation.set(-1.2, 0, 0.1); H.shR.rotation.set(-1.2, 0, -0.1); H.elL.rotation.x = H.elR.rotation.x = -0.9; H.torso.rotation.y = Math.sin(t * 6) * 0.15; }
};

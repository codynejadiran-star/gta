'use strict';
/* ================= Chapter: FRAMED (add-on) =================
   After the Sky Fortress. The corrupt Upper Council (led by Chancellor Voss) kidnaps Russel and frames him for treason.
     Part 1  Russel's call cuts off. His lounge is ransacked; the news says he's been arrested. Brother Amen appears.
     Part 2  Raid the Ministry of Records for the real file (government agents), then race it to Halcyon News 7.
     Part 3  The truth is out, so the Council moves Russel. Intercept the prison convoy and free him.
   Progress is saved. Doesn't touch Russel's job system (jobs are paused while Russel is missing). */
const VOSS_LOOK = () => ({ skin: '#e8c4a8', hair: 1, hairColor: '#cfcfcf', top: 3, topColor: '#2a2d33', shirtColor: '#f2f2f2', pants: '#2a2d33', shoes: '#0b0b0b', build: 1, age: true, extra: 0, eye: '#6a7a8a' });
const AGENT_LOOK = () => { const l = randomLook(); return Object.assign(l, { top: 3, topColor: '#0d0d0f', shirtColor: '#f2f2f2', pants: '#0d0d0f', shoes: '#050505', hat: 0, specs: true, build: 1, extra: 0, mustache: false }); };
const Framed = {
  KEY: 'hh_framed', part: 0, state: 'idle', t: 0, foes: [], cars: [], marker: null, props: null,
  load() { try { const d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); if (d) { this.part = d.part || 0; if (this.part === 3 && !d.v2) this.part = 9; this.archive = d.archive || null; this.news = d.news || null; } } catch (e) { } },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify({ v2: 1, part: this.part, archive: this.archive || null, news: this.news || null })); } catch (e) { } try { Save.save('story', true); } catch (e) { } },
  radio(t, d) { try { HUD.subtitle('Russel (phone)', t, d || 6); } catch (e) { } },
  say(w, t, d) { try { HUD.subtitle(w, t, d || 4); } catch (e) { } },
  obj(t) { this._obj = t; try { HUD.objective(t); } catch (e) { } },
  busy() { return (typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active); },
  running() { return ['call', 'lounge', 'archiveGo', 'archiveFight', 'newsRun', 'convoyGo', 'convoyChase', 'scene', 'retry', 'cell', 'escape', 'flee', 'prisonGo', 'planted', 'yard', 'hold'].indexOf(this.state) >= 0; },
  calm() { try { Wanted.set(0); Wanted.heat = 0; } catch (e) { } },
  ready() { try { return typeof SkyFort !== 'undefined' && SkyFort.part >= 5; } catch (e) { return false; } },
  mark(x, z, col) { this.unmark(); try { this.marker = Markers.add(x, z, col || 0xf1c40f, { r: 3, h: 2, arrow: true }); G.waypoint = { x, z }; } catch (e) { } this.dest = { x, z }; },
  unmark() { if (this.marker) { try { Markers.remove(this.marker); } catch (e) { } this.marker = null; } },
  lanePoint(a, b, from) { const P = from || G.player; let s = null; for (let k = 0; k < 25 && !s; k++) s = World.randomLane(P.x, P.z, a, b); return s || World.randomLane(0, 0, 50, 300); },
  sidePoint(s, off) { const px = Math.cos(s.h), pz = -Math.sin(s.h); for (const k of [1, -1]) { const x = s.x + px * off * k, z = s.z + pz * off * k; try { if (!World.collideCircle(x, z, 1.5, 0).hit && !World.onRoad(x, z)) return { x, z }; } catch (e) { return { x, z }; } } return { x: s.x + px * off, z: s.z + pz * off }; },
  play(def, done) { let ok = false; try { Scene.play(def, () => { ok = true; done && done(); }); try { PhonkWar.dressScene(); } catch (e) { } } catch (e) { } if (!(Scene.active && Scene.active.def === def) && !ok) done && done(); },
  // ---------- Russel is missing ----------
  hideRussel(hide) { const R = G.russel; if (!R) return; try { if (hide) { if (!this._rHome) this._rHome = { x: R.x, z: R.z }; R.H.root.visible = false; R.x = R.home.x = 9999; R.z = R.home.z = 9999; }
    else if (this._rHome) { R.x = R.home.x = this._rHome.x; R.z = R.home.z = this._rHome.z; R.H.root.visible = true; this._rHome = null; } } catch (e) { } },
  sign(x, z, text, sub, col) {
    const T = THREE, g = new T.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 160; const k = c.getContext('2d');
    k.fillStyle = col || '#1a2a44'; k.fillRect(0, 0, 512, 160); k.fillStyle = '#d4af37'; k.fillRect(0, 0, 512, 10); k.fillRect(0, 150, 512, 10);
    k.fillStyle = '#ffffff'; k.textAlign = 'center'; k.font = '900 58px Arial Black, Impact, sans-serif'; k.fillText(text, 256, 92); k.font = '600 26px Arial, sans-serif'; k.fillText(sub, 256, 132);
    const face = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }), edge = new T.MeshStandardMaterial({ color: 0x222222 });
    const board = new T.Mesh(new T.BoxGeometry(6, 1.9, 0.2), [edge, edge, edge, edge, face, face]); board.position.y = 3.4; g.add(board);
    for (const s of [-2.6, 2.6]) { const p = new T.Mesh(new T.BoxGeometry(0.2, 3.4, 0.2), edge); p.position.set(s, 1.7, 0); g.add(p); }
    g.position.set(x, World.groundY(x, z), z); if (G.player) g.rotation.y = Math.atan2(G.player.x - x, G.player.z - z); G.scene.add(g); return g;
  },
  mess() {   // the ransacked lounge: papers everywhere, chairs knocked over, and his bow tie on the floor
    if (this.props) return; const T = THREE, L = World.locs.lounge, g = new T.Group(), gy = World.groundY(L.x, L.z);
    const paper = new T.MeshStandardMaterial({ color: 0xf2efe6, side: T.DoubleSide }), wood = new T.MeshStandardMaterial({ color: 0x5a3b22 });
    for (let i = 0; i < 26; i++) { const p = new T.Mesh(new T.PlaneGeometry(0.3, 0.42), paper); p.rotation.set(-Math.PI / 2, 0, rand(0, 6)); p.position.set(L.x + rand(-6, 6), gy + 0.02, L.z + rand(-6, 6)); g.add(p); }
    for (let i = 0; i < 4; i++) { const ch = new T.Group(); const seat = new T.Mesh(new T.BoxGeometry(0.5, 0.06, 0.5), wood); seat.position.y = 0.45; ch.add(seat); const back = new T.Mesh(new T.BoxGeometry(0.5, 0.55, 0.06), wood); back.position.set(0, 0.75, -0.22); ch.add(back);
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const l = new T.Mesh(new T.BoxGeometry(0.05, 0.45, 0.05), wood); l.position.set(x, 0.22, z); ch.add(l); }
      ch.rotation.set(rand(-1.5, 1.5), rand(0, 6), Math.PI / 2 * (i % 2)); ch.position.set(L.x + rand(-5, 5), gy + 0.25, L.z + rand(-5, 5)); g.add(ch); }
    const red = new T.MeshStandardMaterial({ color: 0xb3122a, roughness: 0.5 }), bow = new T.Group(); for (const s of [1, -1]) { const w = new T.Mesh(new T.ConeGeometry(0.09, 0.16, 4), red); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.08; bow.add(w); } bow.add(new T.Mesh(new T.BoxGeometry(0.05, 0.06, 0.05), red));
    bow.position.set(L.x + 1.5, gy + 0.05, L.z + 1); bow.rotation.x = -Math.PI / 2; bow.scale.setScalar(1.6); g.add(bow);
    G.scene.add(g); this.props = g;
  },
  // ---------- scenes ----------
  loungeScene() {
    const L = World.locs.lounge, P = G.player, h = Math.atan2(P.x - L.x, P.z - L.z);
    return { at: { x: L.x, z: L.z, h }, actors: { player: { name: 'You', look: 'player', pos: [0, 0, 3], h: Math.PI }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [-1.2, 0, 0.4], h: 'player', show: false } },
      shots: [
        { dur: 5, cam: { from: [4, 2.6, 6], to: [3, 2.2, 5], look: [1.5, 0.2, 1], fov: 50 }, lines: [['You', 'Russel? …RUSSEL?!'], ['Halcyon News (TV)', 'Breaking news: lounge owner Russel has been arrested for treason against the late President Dane.']] },
        { dur: 5, cam: { from: [1.6, 0.6, 2.4], look: [1.5, 0.05, 1], fov: 34 }, lines: [['Halcyon News (TV)', 'Chancellor Voss of the Upper Council calls it "an open-and-shut case".'], ['You', 'His bow tie… He\'d never leave without it. He\'s been framed.']] },
        { dur: 6, flash: true, sound: 'choir', set: { amen: { show: true } }, cam: { from: [-0.4, 1.7, 3.6], look: 'amen', fov: 40 }, lines: [['Brother Amen', 'They took him, child. The Upper Council — men who smile in public and rot in private.'], ['Brother Amen', 'Their lie lives in a file at the Ministry of Records. Bring the truth into the light, and they will have to move him.']] },
        { dur: 3.5, title: 'FRAMED', sub: 'Clear Russel\'s name', cam: { from: [4, 3, 8], to: [6, 7, 13], look: [0, 1.4, 0], fov: 50 } }
      ] };
  },
  newsScene() {
    const N = this.news, P = G.player, h = Math.atan2(P.x - N.x, P.z - N.z);
    return { at: { x: N.x, z: N.z, h }, actors: { player: { name: 'You', look: 'player', pos: [0, 0, 3], h: 'anchor' }, anchor: { name: 'News anchor', look: Object.assign(randomLook(), { top: 3, topColor: '#7a1f2a', shirtColor: '#ffffff' }), pos: [0.4, 0, 0.6], h: 'player' } },
      shots: [
        { dur: 4.5, cam: { from: [2.6, 1.7, 4.4], look: 'anchor', fov: 38 }, lines: [['News anchor', 'You\'re telling me the Upper Council forged ALL of this? …Roll cameras. NOW.']] },
        { dur: 5, title: 'THE TRUTH IS OUT', cam: { from: [-1, 1.7, 1.6], look: 'anchor', fov: 34 }, lines: [['News anchor', 'We interrupt this broadcast. Documents obtained by this station prove Russel was framed by the Upper Council.']] },
        { dur: 5, cam: { from: [1.4, 1.7, 1.2], look: 'player', fov: 40 }, lines: [['Chancellor Voss (intercepted call)', 'The story is out. Move the prisoner. Tonight. Quietly.'], ['You', 'Not quietly.']] }
      ] };
  },
  rescueScene(x, z) {
    const P = G.player, h = Math.atan2(P.x - x, P.z - z);
    return { at: { x, z, h }, actors: { player: { name: 'You', look: 'player', pos: [0, 0, 3], h: 'russel' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [0.3, 0, 0.6], h: 'player' } },
      shots: [
        { dur: 4.5, cam: { from: [2.4, 1.7, 4.6], look: 'russel', fov: 40 }, pose: { russel: 'wave' }, lines: [['Russel', 'Hello gass! Bit early for visiting hours, isn\'t it?']] },
        { dur: 5.5, cam: { from: [-1, 1.7, 1.8], look: 'russel', fov: 34 }, lines: [['Russel', 'Three days in here. The food was TERRIBLE. Not one chip, gass. Not ONE.'], ['You', 'They had you down as a traitor.']] },
        { dur: 6, cam: { from: [1.4, 1.7, 1.2], look: 'russel', fov: 36 }, pose: { russel: 'arms' }, lines: [['Russel', 'Voss has been running this city from the shadows for years. Dane was just his puppet in the sky.'], ['Russel', 'He won\'t stop. But neither will we. Now — somebody find me a bow tie.']] },
        { dur: 3.5, title: 'RUSSEL IS OUT', sub: 'Now hold on until help arrives', cam: { from: [3, 2.5, 7], to: [7, 9, 15], look: [0, 1.4, 0], fov: 50 }, pose: { russel: 'arms', player: 'wave' } }
      ] };
  },
  // ---------- fights ----------
  spawnAgents(at, n, r) {
    const P = G.player; for (let i = 0; i < n; i++) { let x = at.x, z = at.z; for (let k = 0; k < 15; k++) { x = at.x + rand(-r, r); z = at.z + rand(-r, r); if (Math.hypot(x - P.x, z - P.z) > 12 && !World.collideCircle(x, z, 0.5, 0).hit) break; }
      try { const p = Peds.add(new Ped({ type: 'gang', look: AGENT_LOOK(), weapon: Math.random() < 0.4 ? 'smg' : 'pistol', x, z, state: 'attack', hostile: true, mission: true, hp: 95, aggroR: 90, acc: 0.3 })); p.agent = true; this.foes.push(p); } catch (e) { } }
  },
  chaseCar(near, black) {   // a black government SUV that hunts you
    try { const c = Vehicles.spawnTraffic('police', near); if (!c) return null; c.sirenOn = false; c.ai.mode = 'police'; c.ai.cruise = 30; c.mission = true; c.agentCar = true; try { c.setColor && c.setColor(0x0b0b0d); } catch (e) { } this.cars.push(c); return c; } catch (e) { return null; }
  },
  clear() {
    for (const f of this.foes) { try { if (f.alive) { f.alive = false; f.remove(); } const i = Peds.list.indexOf(f); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } } this.foes = [];
    for (const c of this.cars) { try { if (!c.exploded) { c.remove(); const i = Vehicles.list.indexOf(c); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } } this.cars = [];
    if (this.file) { G.scene.remove(this.file); this.file = null; } if (this.van) { try { if (!this.van.exploded) { this.van.remove(); const i = Vehicles.list.indexOf(this.van); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } this.van = null; }
  },
  makeFile(x, z) {
    const T = THREE, g = new T.Group(); const f = new T.Mesh(new T.BoxGeometry(0.5, 0.08, 0.38), new T.MeshStandardMaterial({ color: 0xc9a25a, emissive: 0x332200 })); g.add(f);
    const glow = new T.Mesh(new T.SphereGeometry(0.7, 12, 10), new T.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false })); g.add(glow);
    g.position.set(x, World.groundY(x, z) + 1, z); G.scene.add(g); this.file = g;
  },
  // ---------- stages ----------
  startArchive() {
    if (!this.archive) { const s = this.lanePoint(250, 420), p = this.sidePoint(s, 10); this.archive = p; this.save(); }
    const A = this.archive; if (this.signA) G.scene.remove(this.signA); this.signA = this.sign(A.x, A.z, 'MINISTRY', 'of Records · Upper Council', '#1a2a44');
    this.mark(A.x, A.z); this.state = 'archiveGo'; this.obj('Raid the <b>Ministry of Records</b> and find the real file.');
  },
  startNews() {
    if (!this.news) { const s = this.lanePoint(300, 480), p = this.sidePoint(s, 10); this.news = p; this.save(); }
    const N = this.news; if (this.signN) G.scene.remove(this.signN); this.signN = this.sign(N.x, N.z, 'NEWS 7', 'Halcyon\'s most trusted news', '#7a1f2a');
    this.mark(N.x, N.z, 0xe74c3c); this.state = 'newsRun'; this.obj('Get the file to <b>Halcyon News 7</b> — government agents are after you.');
    this.chaseCar(G.player); setTimeout(() => this.chaseCar(G.player), 6000);
  },
  startConvoy() {
    this.clear(); const s = this.lanePoint(260, 360);
    try { const v = Vehicles.add(new Car('courier', s.x, s.z, s.h, 0xe8e8e8)); v.mission = true; new AIDriver(v, 'traffic', s.i, s.j, s.di, s.dj); v.driver = 'npc'; v.driverLook = AGENT_LOOK(); v.maxHp *= 2.4; v.hp = v.maxHp; v.prisonVan = true; this.van = v; } catch (e) { this.van = null; }
    this.state = 'convoyGo'; this.unmark(); this.obj('Intercept the <b>prison van</b> carrying Russel (white dot on your map).'); this.farT = 0;
  },
  // ================= the snatch, the black site, the prison =================
  site(cx, cz, w) {   // an open patch of the airfield, clear of anything else
    const ok = (x, z) => { try { return !World.collideCircle(x, z, w, 0).hit; } catch (e) { return true; } };
    for (let r = 0; r < 160; r += 10) for (let k = 0; k < 12; k++) { const x = cx + Math.cos(k * 0.52) * r, z = cz + Math.sin(k * 0.52) * r; if (ok(x, z)) return { x, z }; } return { x: cx, z: cz };
  },
  kit() { const T = THREE; return this._kit || (this._kit = { conc: new T.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.9 }), dark: new T.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.7, metalness: 0.3 }),
    bars: new T.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.8, roughness: 0.35 }), crate: new T.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.9 }), gate: new T.MeshStandardMaterial({ color: 0x4a4f57, metalness: 0.7, roughness: 0.4 }),
    light: new T.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), red: new T.MeshBasicMaterial({ color: 0xff2020 }) }); },
  block(grp, cols, x0, z0, x1, z1, h, mat, solid) {   // an axis-aligned wall/box, with a collider
    const T = THREE, gy = World.groundY((x0 + x1) / 2, (z0 + z1) / 2), m = new T.Mesh(new T.BoxGeometry(x1 - x0, h, z1 - z0), mat); m.position.set((x0 + x1) / 2, gy + h / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; grp.add(m);
    if (solid !== false) { const c = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: gy + h, mc: 0 }; try { World.addCollider(c); } catch (e) { } cols.push(c); m.userData.col = c; } return m;
  },
  unsolid(m) { if (m && m.userData.col) m.userData.col.h = -999; },
  dropSite(k) { const S = this[k]; if (!S) return; G.scene.remove(S.grp); for (const c of S.cols) c.h = -999; this[k] = null; },
  buildBlackSite() {
    this.dropSite('bs'); const K = this.kit(), T = THREE, base = (typeof AIR !== 'undefined') ? { x: AIR.x0 + 70, z: AIR.z0 + 60 } : { x: G.player.x + 200, z: G.player.z }, c = this.site(base.x, base.z, 22);
    const grp = new T.Group(), cols = [], B = (a, b, cc, d, h, m, s) => this.block(grp, cols, c.x + a, c.z + b, c.x + cc, c.z + d, h, m, s);
    // outer walls 30 x 22 with the exit gap on the east side
    B(-15, -11, 15, -10, 4, K.conc); B(-15, 10, 15, 11, 4, K.conc); B(-15, -11, -14, 11, 4, K.conc); B(14, -11, 15, -3, 4, K.conc); B(14, 3, 15, 11, 4, K.conc);
    // the cell in the west corner, with a barred door
    B(-14, -10, -9, -9.4, 4, K.conc); B(-9.4, -10, -9, -7.2, 4, K.bars); B(-9.4, -5.2, -9, -4, 4, K.bars); B(-14, -4.4, -9, -4, 4, K.conc);
    const door = B(-9.4, -7.2, -9, -5.2, 3.2, K.bars); for (let i = 0; i < 5; i++) B(-9.3, -7.1 + i * 0.45, -9.1, -7.0 + i * 0.45, 3.2, K.bars, false);
    // crates and a desk for cover
    for (const [a, b] of [[-2, -6], [3, 4], [6, -5], [-5, 5], [9, 1]]) B(a, b, a + 1.6, b + 1.6, 1.4, K.crate);
    // roof light + sign
    const sgnC = document.createElement('canvas'); sgnC.width = 256; sgnC.height = 64; const k2 = sgnC.getContext('2d'); k2.fillStyle = '#111'; k2.fillRect(0, 0, 256, 64); k2.fillStyle = '#d4af37'; k2.font = '900 30px Arial Black, sans-serif'; k2.textAlign = 'center'; k2.fillText('RESTRICTED', 128, 44);
    const sg = new T.Mesh(new T.PlaneGeometry(4, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sgnC) })); sg.position.set(c.x + 15.6, World.groundY(c.x, c.z) + 3.2, c.z + 4); sg.rotation.y = Math.PI / 2; grp.add(sg);
    G.scene.add(grp); this.bs = { grp, cols, c, door, cell: { x: c.x - 11.5, z: c.z - 6.2 }, exit: { x: c.x + 22, z: c.z } };
  },
  // ---------- nicer materials for the prison ----------
  concTex(kind) { const k = '_ct' + kind; if (this[k]) return this[k]; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = mulberry32(kind === 'wall' ? 7 : kind === 'yard' ? 9 : 11);
    const base = kind === 'yard' ? [150, 148, 142] : kind === 'block' ? [176, 170, 158] : [158, 156, 150]; g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = (r() - 0.5) * 34; g.fillStyle = `rgba(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0},.55)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
    if (kind !== 'yard') { g.strokeStyle = 'rgba(60,60,60,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();   // panel seams
      for (let i = 0; i < 14; i++) { const x = r() * 256, gr = g.createLinearGradient(0, 180, 0, 256); gr.addColorStop(0, 'rgba(70,60,50,0)'); gr.addColorStop(1, 'rgba(70,60,50,.35)'); g.fillStyle = gr; g.fillRect(x, 150 + r() * 40, 3 + r() * 10, 120); } }   // rain stains
    else { g.strokeStyle = 'rgba(90,90,86,.5)'; g.lineWidth = 1.5; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(60,60,58,.5)'; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (this[k] = t); },
  tileUV(geo, w, h, d, tile) {   // make a box's texture repeat by size instead of stretching
    const uv = geo.attributes.uv, f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let face = 0; face < 6; face++) for (let i = 0; i < 4; i++) { const k = face * 4 + i; uv.setXY(k, uv.getX(k) * f[face][0] / tile, uv.getY(k) * f[face][1] / tile); } uv.needsUpdate = true; return geo; },
  pblock(grp, cols, x0, z0, x1, z1, h, mat, solid, tile) {
    const T = THREE, gy = World.groundY((x0 + x1) / 2, (z0 + z1) / 2), w = x1 - x0, d = z1 - z0, geo = new T.BoxGeometry(w, h, d); if (tile) this.tileUV(geo, w, h, d, tile);
    const m = new T.Mesh(geo, mat); m.position.set((x0 + x1) / 2, gy + h / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; grp.add(m);
    if (solid !== false) { const c = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: gy + h, mc: 0 }; try { World.addCollider(c); } catch (e) { } cols.push(c); m.userData.col = c; } return m;
  },
  buildPrison() {
    this.dropSite('pr'); const K = this.kit(), T = THREE, base = (typeof AIR !== 'undefined') ? { x: AIR.x1 - 150, z: AIR.z0 + 80 } : { x: G.player.x - 300, z: G.player.z }, c = this.site(base.x, base.z, 40);
    const grp = new T.Group(), cols = [], gy = World.groundY(c.x, c.z);
    const wallM = new T.MeshStandardMaterial({ map: this.concTex('wall'), roughness: 0.95 }), blockM = new T.MeshStandardMaterial({ map: this.concTex('block'), roughness: 0.9 }), yardM = new T.MeshStandardMaterial({ map: this.concTex('yard'), roughness: 0.95 });
    const B = (a, b, cc, d, h, m, s, tile) => this.pblock(grp, cols, c.x + a, c.z + b, c.x + cc, c.z + d, h, m, s, tile);
    const steel = new T.MeshStandardMaterial({ color: 0x3d4148, metalness: 0.75, roughness: 0.35 }), glass = new T.MeshStandardMaterial({ color: 0x0e1822, metalness: 0.9, roughness: 0.08, emissive: 0x0a1420 }), warm = new T.MeshBasicMaterial({ color: 0xffe2a0 });
    // yard floor: concrete slabs + a basketball court
    const yard = new T.Mesh(new T.PlaneGeometry(62, 42), yardM); yard.material.map.repeat.set(6, 4); yard.rotation.x = -Math.PI / 2; yard.position.set(c.x, gy + 0.03, c.z + 1); yard.receiveShadow = true; grp.add(yard);
    { const cc = document.createElement('canvas'); cc.width = 512; cc.height = 288; const k = cc.getContext('2d'); k.strokeStyle = 'rgba(240,240,230,.85)'; k.lineWidth = 5; k.strokeRect(6, 6, 500, 276); k.beginPath(); k.moveTo(256, 6); k.lineTo(256, 282); k.stroke(); k.beginPath(); k.arc(256, 144, 40, 0, 6.3); k.stroke();
      for (const s of [0, 1]) { k.beginPath(); k.arc(s ? 506 : 6, 144, 110, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); k.stroke(); k.strokeRect(s ? 400 : 6, 100, 106, 88); }
      const ct = new T.Mesh(new T.PlaneGeometry(18, 10), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cc), transparent: true, depthWrite: false })); ct.rotation.x = -Math.PI / 2; ct.position.set(c.x + 18, gy + 0.05, c.z + 10); grp.add(ct);
      for (const s of [-1, 1]) { const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 3.4, 8), steel); pole.position.set(c.x + 18 + s * 9.3, gy + 1.7, c.z + 10); grp.add(pole); const bb = new T.Mesh(new T.BoxGeometry(0.06, 1, 1.6), new T.MeshStandardMaterial({ color: 0xf2f2f2 })); bb.position.set(c.x + 18 + s * 9.1, gy + 3.3, c.z + 10); grp.add(bb); } }
    // the walls: 7 m concrete, a cap, a dirty base stripe, coils of razor wire on top
    const W = [[-32, -22, 32, -21], [-32, -22, -31, 22], [31, -22, 32, 22], [-32, 21, -5, 22], [5, 21, 32, 22]];
    for (const w of W) { B(w[0], w[1], w[2], w[3], 7, wallM, true, 4); const cap = B(w[0] - 0.15, w[1] - 0.15, w[2] + 0.15, w[3] + 0.15, 0.3, steel, false); cap.position.y = gy + 7.15; }
    { const coils = []; for (const w of W) { const horiz = (w[2] - w[0]) > (w[3] - w[1]), L = horiz ? w[2] - w[0] : w[3] - w[1]; for (let s = 0.3; s < L; s += 0.45) coils.push({ x: c.x + (horiz ? w[0] + s : (w[0] + w[2]) / 2), z: c.z + (horiz ? (w[1] + w[3]) / 2 : w[1] + s), ry: horiz ? Math.PI / 2 : 0 }); }
      const im = new T.InstancedMesh(new T.TorusGeometry(0.42, 0.025, 4, 14), new T.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 }), coils.length), M4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      coils.forEach((o, i) => { e.set(0, o.ry, rand(-0.2, 0.2)); q.setFromEuler(e); M4.compose(new T.Vector3(o.x, gy + 7.75, o.z), q, new T.Vector3(1, 1, 1)); im.setMatrixAt(i, M4); }); grp.add(im); }
    // main gate: heavy sliding gate between two concrete gatehouses, with hazard stripes
    { const hz = document.createElement('canvas'); hz.width = 128; hz.height = 32; const k = hz.getContext('2d'); for (let i = -2; i < 10; i++) { k.fillStyle = i % 2 ? '#111' : '#f1c40f'; k.beginPath(); k.moveTo(i * 16, 32); k.lineTo(i * 16 + 16, 32); k.lineTo(i * 16 + 32, 0); k.lineTo(i * 16 + 16, 0); k.fill(); }
      const hzM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(hz) });
      for (const s of [-1, 1]) { B(s * 5 - (s > 0 ? 0 : 3), 20.2, s * 5 + (s > 0 ? 3 : 0), 23.6, 8.5, blockM, true, 4); const st = new T.Mesh(new T.PlaneGeometry(3, 0.6), hzM); st.position.set(c.x + s * 6.5, gy + 1, c.z + 23.62); grp.add(st); const lamp = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), K.red); lamp.position.set(c.x + s * 6.5, gy + 8.8, c.z + 23.4); grp.add(lamp); }
    }
    const gate = B(-5, 21.15, 5, 21.85, 6.4, steel, true); gate.userData.gate = true;
    const gbars = new T.Group(); for (let i = 0; i < 12; i++) { const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 6.2, 6), steel); b.position.set(c.x - 4.6 + i * 0.84, gy + 3.1, c.z + 21.95); gbars.add(b); } for (const y of [0.5, 3.2, 5.9]) { const r2 = new T.Mesh(new T.BoxGeometry(10, 0.18, 0.12), steel); r2.position.set(c.x, gy + y, c.z + 21.95); gbars.add(r2); } grp.add(gbars);
    // guard towers: four legs, a glass cabin, a roof, a railing and a sweeping searchlight
    const lights = [];
    for (const [a, b] of [[-31, -21], [31, -21], [-31, 21], [31, 21]]) { B(a - 1.8, b - 1.8, a + 1.8, b + 1.8, 10, steel, true).visible = false;
      for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const leg = new T.Mesh(new T.BoxGeometry(0.35, 10, 0.35), steel); leg.position.set(c.x + a + ox, gy + 5, c.z + b + oz); grp.add(leg); }
      for (let y = 2.5; y < 10; y += 2.5) for (const r of [0, Math.PI / 2]) { const br = new T.Mesh(new T.BoxGeometry(4.6, 0.12, 0.12), steel); br.position.set(c.x + a, gy + y, c.z + b); br.rotation.set(0, r, 0.6); grp.add(br); }
      const deck = new T.Mesh(new T.BoxGeometry(5, 0.3, 5), steel); deck.position.set(c.x + a, gy + 10.1, c.z + b); grp.add(deck);
      const cab = new T.Mesh(new T.BoxGeometry(4, 1.2, 4), blockM); cab.position.set(c.x + a, gy + 10.85, c.z + b); grp.add(cab); const gl = new T.Mesh(new T.BoxGeometry(4.05, 1.3, 4.05), glass); gl.position.set(c.x + a, gy + 12.1, c.z + b); grp.add(gl);
      const roof = new T.Mesh(new T.ConeGeometry(3.6, 1.2, 4), steel); roof.rotation.y = Math.PI / 4; roof.position.set(c.x + a, gy + 13.4, c.z + b); grp.add(roof);
      const rail = new T.Mesh(new T.BoxGeometry(5, 0.08, 5), steel); rail.position.set(c.x + a, gy + 11.1, c.z + b); grp.add(rail);
      const head = new T.Mesh(new T.CylinderGeometry(0.35, 0.45, 0.6, 12), steel); const beam = new T.Mesh(new T.ConeGeometry(5, 34, 18, 1, true), K.light); beam.geometry.translate(0, -17, 0); const piv = new T.Group(); piv.position.set(c.x + a, gy + 13.2, c.z + b); head.rotation.x = Math.PI / 2; piv.add(head); piv.add(beam); beam.rotation.x = 0.95; grp.add(piv); lights.push({ piv, ph: rand(0, 6) });
      const rl = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), K.red); rl.position.set(c.x + a, gy + 14.1, c.z + b); grp.add(rl); }
    // the cell block: barred windows in rows, steel doors, roof units and a stencilled name
    B(-24, -20.5, 24, -10, 9, blockM, true, 4);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) { const x = c.x - 21 + i * 3.25, y = gy + 1.8 + row * 2.6; const wnd = new T.Mesh(new T.PlaneGeometry(0.9, 1.1), (row + i) % 5 === 0 ? warm : glass); wnd.position.set(x, y, c.z - 9.98); grp.add(wnd);
      for (let bi = 0; bi < 3; bi++) { const bar = new T.Mesh(new T.BoxGeometry(0.05, 1.1, 0.05), steel); bar.position.set(x - 0.3 + bi * 0.3, y, c.z - 9.94); grp.add(bar); } }
    for (const dx of [-12, 12]) { const dr = new T.Mesh(new T.PlaneGeometry(2.2, 3), steel); dr.position.set(c.x + dx, gy + 1.5, c.z - 9.97); grp.add(dr); }
    for (const [ux, uz] of [[-15, -15], [-2, -17], [11, -14]]) { const u = new T.Mesh(new T.BoxGeometry(3, 1.4, 2), steel); u.position.set(c.x + ux, gy + 9.7, c.z + uz); grp.add(u); }
    { const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64; const k = sc.getContext('2d'); k.fillStyle = 'rgba(30,30,30,.85)'; k.font = '900 48px Arial Black, sans-serif'; k.textAlign = 'center'; k.fillText('BLOCK A', 128, 50); const s = new T.Mesh(new T.PlaneGeometry(6, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true })); s.position.set(c.x, gy + 8.6, c.z - 9.96); grp.add(s); }
    // Russel's cage: round bars (with invisible walls for collision)
    const cg = { x: c.x, z: c.z - 4 }; for (const w of [[-3, -7, 3, -6.7], [-3, -7, -2.7, -1], [2.7, -7, 3, -1], [-3, -1.3, -1, -1], [1, -1.3, 3, -1]]) B(w[0], w[1], w[2], w[3], 3.2, K.bars, true).visible = false;
    const cageDoor = B(-1, -1.3, 1, -1, 3.2, K.bars, true); cageDoor.visible = false;
    const bars = []; const addBar = (x, z, door) => { const b = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 3.2, 6), steel); b.position.set(c.x + x, gy + 1.6, c.z + z); grp.add(b); if (door) bars.push(b); };
    for (let x = -3; x <= 3.01; x += 0.4) { addBar(x, -6.85); addBar(x, -1.15, x > -1.05 && x < 1.05); } for (let z = -6.85; z <= -1.1; z += 0.4) { addBar(-2.85, z); addBar(2.85, z); }
    const roof = new T.Mesh(new T.BoxGeometry(6, 0.15, 6), steel); roof.position.set(c.x, gy + 3.3, c.z - 4); grp.add(roof); const bunk = new T.Mesh(new T.BoxGeometry(2, 0.5, 0.9), K.crate); bunk.position.set(c.x - 1.5, gy + 0.25, c.z - 6); grp.add(bunk);
    // yard cover + floodlights
    for (const [a, b] of [[-18, 6], [14, 0], [-10, 14], [22, -6], [-24, -4], [6, 15]]) B(a, b, a + 2.4, b + 1.2, 1.3, blockM, true, 2);
    const glowT = (() => { const cc = document.createElement('canvas'); cc.width = cc.height = 64; const k = cc.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); k.fillStyle = gr; k.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cc); })();
    for (const [a, b] of [[-26, 16], [26, 16], [-26, -6], [26, -6]]) { const pole = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, 11, 8), steel); pole.position.set(c.x + a, gy + 5.5, c.z + b); grp.add(pole); const lh = new T.Mesh(new T.BoxGeometry(1.6, 0.4, 0.8), steel); lh.position.set(c.x + a, gy + 11, c.z + b); grp.add(lh);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: glowT, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(5, 5, 1); sp.position.set(c.x + a, gy + 10.7, c.z + b); grp.add(sp);
      const cone = new T.Mesh(new T.ConeGeometry(7, 11, 16, 1, true), K.light); cone.position.set(c.x + a, gy + 5.4, c.z + b); grp.add(cone); }
    // name over the gate
    const sgnC = document.createElement('canvas'); sgnC.width = 1024; sgnC.height = 160; const k2 = sgnC.getContext('2d'); k2.fillStyle = '#1a1d22'; k2.fillRect(0, 0, 1024, 160); k2.fillStyle = '#d4af37'; k2.fillRect(0, 0, 1024, 8); k2.fillRect(0, 152, 1024, 8); k2.fillStyle = '#e8e8e8'; k2.font = '900 84px Arial Black, sans-serif'; k2.textAlign = 'center'; k2.fillText('HALCYON PENITENTIARY', 512, 108);
    const sg = new T.Mesh(new T.PlaneGeometry(16, 2.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sgnC) })); sg.position.set(c.x, gy + 9.4, c.z + 23.65); grp.add(sg);
    G.scene.add(grp); this.pr = { grp, cols, c, gate, gbars, cageDoor, doorBars: bars, cage: { x: cg.x, z: cg.z }, gateAt: { x: c.x, z: c.z + 23 }, lights, inside: { x: c.x, z: c.z + 12 } };
    this.animSite();
  },
  animSite() {   // searchlights sweep
    if (this._siteLoop) return; const loop = () => { const R = this.pr; if (!R) { this._siteLoop = false; return; } const t = performance.now() / 1000; for (const L of R.lights) L.piv.rotation.y = L.ph + Math.sin(t * 0.4 + L.ph) * 1.4; requestAnimationFrame(loop); }; this._siteLoop = true; requestAnimationFrame(loop);
  },
  snatch() {   // the government helicopter grabs YOU: searchlight, ropes, agents, flashbang, hauled up
    this.state = 'scene'; this.unmark(); this.obj(null); const P = G.player;
    if (P.inCar) { try { P.inCar.vx = P.inCar.vz = 0; Player.exitCar(true); } catch (e) { } }
    const x = P.x, z = P.z, gy = World.groundY(x, z), h = (P.h || 0);
    const T = THREE; let H = null; try { H = Air.buildHeli({ top: 0x0d0f12, bottom: 0x24272c, stripe: 0xb8892a, text: 'GOVERNMENT', textColor: '#d4af37', police: false }); H.mesh.scale.setScalar(1.6); H.beam.visible = true; } catch (e) { }
    const grp = new T.Group(); G.scene.add(grp); const agents = [0, 1].map(() => { const a = makeHuman(AGENT_LOOK()); grp.add(a.root); a.root.visible = false; return a; });
    const ropes = [0, 1].map(() => { const r = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 5), new T.MeshStandardMaterial({ color: 0x111111 })); r.visible = false; grp.add(r); return r; });
    const you = makeHuman(Player.look || randomLook()); grp.add(you.root); you.root.visible = false;
    this.gh = H; this._sn = { x, z, gy, h, t: 0, grp, agents, ropes, you, hover: { x: x + 3, y: gy + 13, z: z - 2 } };
    // camera positions are relative to where you were stopped
    const def = { at: { x, z, h: 0 }, actors: { player: { name: 'You', look: 'player', pos: [0, 0, 0], h: 0 } }, shots: [
      { dur: 4, cam: { from: [-7, 1.2, -9], to: [-6, 1.4, -8], look: [3, 10, -2], fov: 55 }, lines: [['Agent (loudspeaker)', 'STAY WHERE YOU ARE. By order of the Upper Council, you are under arrest.']] },
      { dur: 4.5, cam: { from: [9, 2.2, 8], to: [8, 3, 7], look: [1, 5, -1], fov: 52 }, lines: [['Agent', 'Ropes! GO GO GO!'], ['Agent', 'Hands where I can see them!']] },
      { dur: 2, flash: true, sound: 'boom', cam: { from: [2, 1.7, 3], to: [1.9, 1.6, 2.8], look: [0, 1.5, 0], fov: 46 } },
      { dur: 4, cam: { from: [6, 1.6, 6], to: [7, 2.5, 8], look: [0, 1.5, 0], fov: 50 }, lines: [['Agent', 'Target down. Package secured.'], ['Agent (radio)', 'Take him to the site. Nobody sees this.']] },
      { dur: 3.5, title: '. . .', sub: 'Somewhere outside the city', cam: { from: [-14, 4, -14], to: [-18, 8, -18], look: [3, 16, -2], fov: 55 } }
    ] };
    // anchor the scene a little way off so the game doesn't hide your car (it hides vehicles right next to a cutscene)
    def.at.x = x + 16; def.actors.player.pos = [-16, 0, 0]; for (const sh of def.shots) for (const k of ['from', 'to', 'look']) if (Array.isArray(sh.cam[k])) sh.cam[k] = [sh.cam[k][0] - 16, sh.cam[k][1], sh.cam[k][2]];
    this._snDef = def; SCENES.framedSnatch = def;
    this.play(def, () => { this._snDef = null; try { this.ringing && this.ringing.stop && this.ringing.stop(); } catch (e) { } if (this.gh) { G.scene.remove(this.gh.mesh); this.gh = null; } if (this._sn) { G.scene.remove(this._sn.grp); this._sn = null; } this.toBlackSite(); });
  },
  animSnatch(S, dt) {
    const H = this.gh, s = this._sn; if (!H || !s) return; const V = (x, y, z) => new THREE.Vector3(x, y, z), lens = [4, 4.5, 2, 4, 3.5]; let t = 0; for (let i = 0; i < S.shot; i++) t += lens[i]; t += Math.min(S.t, lens[S.shot] || 0);
    const hv = s.hover; let hx = hv.x, hy = hv.y, hz = hv.z;
    if (t < 4) { const k = t / 4, e = 1 - Math.pow(1 - k, 3); hx = lerp(s.x - 90, hv.x, e); hz = lerp(s.z - 60, hv.z, e); hy = lerp(s.gy + 45, hv.y, e); }   // swoops in low and fast
    if (t > 14.5) { const k = (t - 14.5) / 3.5; hy = hv.y + k * k * 40; hx = hv.x + k * k * 30; }                             // climbs away with you
    H.x = hx; H.y = hy + Math.sin(t * 2) * 0.25; H.z = hz; H.rotor.rotation.y += dt * 40; H.tr.rotation.x += dt * 55; H.mesh.position.set(H.x, H.y, H.z);
    H.mesh.rotation.set(t < 4 ? 0.18 * (1 - t / 4) : 0.03, Math.atan2(s.x - H.x, s.z - H.z), t < 4 ? -0.15 * (1 - t / 4) : Math.sin(t) * 0.02, 'YXZ');
    try { H.beam.visible = t < 13; H.beam.lookAt(s.x, s.gy, s.z); H.beam.rotateX(-Math.PI / 2); } catch (e) { }
    // rotor wash: dust and grit blasting out under the helicopter
    const wash = clamp(1 - (H.y - s.gy - 10) / 30, 0, 1); if (wash > 0 && Math.random() < wash) for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), r = rand(2, 9); try { Effects.emit('smoke', H.x + Math.cos(a) * r, s.gy + 0.3, H.z + Math.sin(a) * r, Math.cos(a) * rand(6, 12), rand(0.3, 1.5), Math.sin(a) * rand(6, 12), rand(1, 1.6), rand(1.5, 2.5), 0.62, 0.56, 0.46, 2.5, 0); } catch (e) { } }
    // ropes drop and two agents fast-rope down, then close in with guns up
    const bel = V(H.x, H.y - 2.2, H.z); s.ropes.forEach((r, i) => { const off = i ? 1.2 : -1.2, top = V(bel.x + off, bel.y, bel.z), len = Math.max(0.1, (t > 4.3 ? Math.min(1, (t - 4.3) / 0.6) : 0) * (top.y - s.gy)); r.visible = t > 4.3 && t < 15; r.position.set(top.x, top.y - len / 2, top.z); r.scale.set(1, len, 1); });
    s.agents.forEach((a, i) => { const off = i ? 1.2 : -1.2, k = clamp((t - 4.9 - i * 0.3) / 1.6, 0, 1); a.root.visible = t > 4.9 + i * 0.3;
      let p = V(bel.x + off, lerp(bel.y - 1.6, s.gy, k), bel.z); if (k >= 1) { const w = clamp((t - 6.8) / 1.5, 0, 1); p = V(lerp(bel.x + off, s.x + (i ? 1.4 : -1.4), w), s.gy, lerp(bel.z, s.z + 1.6, w)); }
      if (t > 10.5 && t < 14.5) { const g = clamp((t - 10.5) / 3.2, 0, 1); p = V(lerp(s.x + (i ? 1.4 : -1.4), hv.x + (i ? 0.9 : -0.9), g), s.gy, lerp(s.z + 1.6, hv.z, g)); }
      if (t >= 14.5) a.root.visible = false;
      a.root.position.copy(p); a.root.rotation.y = Math.atan2(s.x - p.x, s.z - p.z); try { if (k < 1) this.poseHang(a); else this.poseAim(a); } catch (e) { } });
    // flashbang: a bright pop, a whine in your ears; then you're dragged to the helicopter and hauled up
    if (t > 8.5 && !s.bang) { s.bang = true; try { Effects.fireball(s.x + 0.6, s.gy + 0.4, s.z + 0.8, 1.2); Effects.sparks(s.x, s.gy + 0.5, s.z + 0.8, 20); Sound.explosion(s.x, s.gy, s.z); Sound.tone && Sound.tone(3200, 2.5, 0.05, 'sine'); } catch (e) { } G.shake = 1.2; }
    const A = S.actors && S.actors.player; if (A && A.root) A.root.visible = t < 10.5;
    s.you.root.visible = t >= 10.5 && t < 17.5; if (s.you.root.visible) { let p; if (t < 14.5) { const g = clamp((t - 10.5) / 3.2, 0, 1); p = V(lerp(s.x, hv.x, g), s.gy, lerp(s.z + 0.2, hv.z, g)); } else p = V(H.x, H.y - 3 - Math.max(0, 1.5 - (t - 14.5)) * 3, H.z);
      s.you.root.position.copy(p); s.you.root.rotation.set(t < 14.5 ? 0.25 : 0, Math.atan2(hv.x - s.x, hv.z - s.z), 0); try { this.poseLimp(s.you); } catch (e) { } }
  },
  poseHang(a) { if (a.shL) { a.shL.rotation.x = -2.8; a.shR.rotation.x = -2.6; } if (a.hipL) { a.hipL.rotation.x = -0.4; a.hipR.rotation.x = 0.2; } },
  poseAim(a) { if (a.shL) { a.shL.rotation.x = -1.5; a.shL.rotation.z = 0.35; a.shR.rotation.x = -1.55; a.shR.rotation.z = -0.1; } if (a.hipL) { a.hipL.rotation.x = 0; a.hipR.rotation.x = 0; } },
  poseLimp(a) { if (a.shL) { a.shL.rotation.x = 0.3; a.shR.rotation.x = 0.3; a.shL.rotation.z = 0.4; a.shR.rotation.z = -0.4; } if (a.knL) { a.knL.rotation.x = 0.6; a.knR.rotation.x = 0.4; } if (a.head) a.head.rotation.x = 0.5; },
  toBlackSite() {
    this.clear(); this.buildBlackSite(); const P = G.player; if (P.inCar) try { Player.exitCar(true); } catch (e) { }
    const c = this.bs.cell; P.x = c.x; P.z = c.z; P.y = World.groundY(c.x, c.z); P.vy = 0; this.part = 4; this.save();
    this.state = 'cell'; this.cellT = 0; this.obj('You\'re locked in a cell at a government black site…');
    setTimeout(() => this.say('Voice in your head', 'Child. Do not despair. A guard is coming. Be ready.', 5), 1500);
  },
  openCell() { const S = this.bs; if (!S) return; this.unsolid(S.door); S.door.visible = false; S.grp.children.forEach(m => { if (m.geometry && m.geometry.parameters && m.geometry.parameters.height === 3.2 && Math.abs(m.position.x - (S.c.x - 9.2)) < 0.2) m.visible = false; });
    const cl = S.cell; this.spawnAgentsAt({ x: cl.x + 3, z: cl.z }, 1, 0.5, 'guard'); const c = S.c; this.spawnAgentsAt({ x: c.x + 3, z: c.z + 2 }, 5, 7); this.spawnAgentsAt({ x: c.x + 12, z: c.z }, 2, 2);
    try { const v = Vehicles.add(new Car('interceptor', S.exit.x + 4, S.exit.z + 3, Math.PI / 2, 0x0b0b0d)); v.mission = true; v.parked = true; this.getaway = v; } catch (e) { }
    try { HUD.banner('ESCAPE', 'Fight your way out of the black site', '#5aa0ff'); } catch (e) { } this.say('Guard', 'Hey! The prisoner\'s out! STOP HIM!', 3);
    this.state = 'escape'; this.obj('<b>Escape</b> the black site — there\'s a car outside the gate.');
  },
  spawnAgentsAt(at, n, r) { const before = this.foes.length; for (let i = 0; i < n; i++) { const x = at.x + rand(-r, r), z = at.z + rand(-r, r); try { const p = Peds.add(new Ped({ type: 'gang', look: AGENT_LOOK(), weapon: Math.random() < 0.4 ? 'smg' : 'pistol', x, z, state: 'attack', hostile: true, mission: true, hp: 90, aggroR: 60, acc: 0.28 })); p.agent = true; this.foes.push(p); } catch (e) { } } return this.foes.slice(before); },
  guardLook() { const l = randomLook(); return Object.assign(l, { top: 1, topColor: '#2d4a6b', pants: '#1d2633', shoes: '#0b0b0b', hat: 4, hatColor: '#1d2633', build: 1, extra: 0 }); },
  spawnGuards(at, n, r) { const P = G.player; for (let i = 0; i < n; i++) { let x = at.x, z = at.z; for (let k = 0; k < 15; k++) { x = at.x + rand(-r, r); z = at.z + rand(-r, r); if (Math.hypot(x - P.x, z - P.z) > 8 && !World.collideCircle(x, z, 0.5, 0).hit) break; }
    try { const p = Peds.add(new Ped({ type: 'gang', look: this.guardLook(), weapon: Math.random() < 0.5 ? 'ar' : 'pistol', x, z, state: 'attack', hostile: true, mission: true, hp: 100, aggroR: 80, acc: 0.3 })); p.prisonGuard = true; this.foes.push(p); } catch (e) { } } },
  startPrison() {
    this.buildPrison(); this.part = 6; this.save(); const g = this.pr.gateAt; this.mark(g.x, g.z + 6); this.state = 'prisonGo';
    try { this.russP && this.russP.remove(); } catch (e) { } try { const C = this.pr.cage; this.russP = Peds.add(new Ped({ type: 'friend', look: RUSSEL_LOOK, x: C.x, z: C.z - 1.5, state: 'guard', hostile: false, mission: true, invuln: true })); this.russP.noKnock = true; } catch (e) { }
    this.obj('Break into <b>Halcyon Penitentiary</b> and get Russel out.');
  },
  plant() { this.state = 'planted'; this.boomT = 4; try { HUD.banner('CHARGE PLANTED', 'Get back!', '#ff9f43'); Sound.tone && Sound.tone(880, 0.1, 0.1, 'square'); } catch (e) { } },
  blowGate() { const R = this.pr, g = R.gateAt; this.unsolid(R.gate); R.gate.visible = false; if (R.gbars) R.gbars.visible = false;
    try { Combat.explode(g.x, World.groundY(g.x, g.z) + 1.5, g.z, 6, 60, 'npc'); Effects.fireball(g.x, World.groundY(g.x, g.z) + 3, g.z, 5); Debris.burst(g.x, 2, g.z, 30, [0x4a4f57, 0x3a3d42, 0x8a8d90], 14, 0.4); } catch (e) { } G.shake = 2;
    try { HUD.banner('THE GATE IS DOWN', 'Alarms everywhere — get to Russel!', '#e74c3c'); } catch (e) { } this.spawnGuards(R.inside, 7, 14); this.waveT = 18; this.state = 'yard'; this.obj('Fight your way to <b>Russel\'s cell</b> in the middle of the yard.');
  },
  freeRussel() { const R = this.pr; this.unsolid(R.cageDoor); R.cageDoor.visible = false; for (const b of R.doorBars || []) b.visible = false; this.state = 'scene'; const x = R.cage.x, z = R.cage.z;
    if (this.russP) { try { this.russP.H.root.visible = false; } catch (e) { } }
    this.play(SCENES.framedReunion = this.rescueScene(x, z + 2), () => { if (this.russP) try { this.russP.H.root.visible = true; this.russP.x = x + 1; this.russP.z = z + 3; } catch (e) { }
      this.state = 'hold'; this.holdT = 40; this.waveT = 3; this.obj('Hold the yard until <b>Amen Air</b> arrives!'); this.radioAmen = true; this.say('Brother Amen (radio)', 'I see you both. Hold on — Amen Air is coming.', 5); });
  },
  extract() { const R = this.pr, x = R.c.x, z = R.c.z + 8; this.state = 'scene'; this.obj(null); this.clearFoesOnly();
    const def = { at: { x, z, h: 0 }, actors: { player: { name: 'You', look: 'player', pos: [-1, 0, 2], h: 'amen' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [1, 0, 2], h: 'amen' }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [0, 0, -2.5], h: 'player' } },
      shots: [
        { dur: 4.5, flash: true, sound: 'choir', cam: { from: [4, 2.2, 7], to: [3, 2, 6], look: 'amen', fov: 44 }, pose: { amen: 'wave' }, lines: [['Brother Amen', 'Your chariot, gentlemen. Mind the blades.'], ['Russel', 'TEACHER! Hello gass, I\'ve never been so happy to see a monk.']] },
        { dur: 5.5, cam: { from: [-1.2, 1.8, 4.6], look: 'russel', fov: 36 }, pose: { russel: 'arms' }, lines: [['Russel', 'Voss locked me up so nobody would ask questions. Now EVERYBODY is asking questions.'], ['Brother Amen', 'Then let us give them answers. But first — home.']] },
        { dur: 4.5, title: 'CHAPTER COMPLETE', sub: 'Framed · Russel is free', cam: { from: [3, 3, 9], to: [8, 14, 20], look: [0, 2, 0], fov: 50 }, pose: { russel: 'cheer', player: 'wave' } }
      ] };
    this.play(SCENES.framedExtract = def, () => this.done()); },
  clearFoesOnly() { for (const f of this.foes) { try { if (f.alive) { f.alive = false; f.remove(); } const i = Peds.list.indexOf(f); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } } this.foes = []; },
  fail(why, back) { this.clear(); this.state = 'retry'; this.retryTo = back; try { HUD.banner('FAILED', why, '#e74c3c'); } catch (e) { } this.obj(null); this.retryT = 0; },
  done() {
    this.part = 9; this.save(); this.clear(); this.unmark(); this.hideRussel(false); this.dropSite('bs'); this.dropSite('pr'); try { if (this.russP) { this.russP.alive = false; this.russP.remove(); } } catch (e) { } this.russP = null; if (this.props) { G.scene.remove(this.props); this.props = null; }
    for (const k of ['signA', 'signN']) if (this[k]) { G.scene.remove(this[k]); this[k] = null; }
    Player.addCash(300000); try { HUD.banner('FRAMED · COMPLETE', '+' + fmtMoney(300000), '#f1c40f'); Sound.pass && Sound.pass(); } catch (e) { } this.state = 'idle'; this.obj(null);
    setTimeout(() => this.radio('Hello gass! Back at the lounge. New bow tie. Same Russel. And Voss? He\'s next.', 7), 4000);
  },
  offerResume() {
    let x, z; if (this.part <= 2) { const L = World.locs.lounge; x = L.x; z = L.z; }
    else { const b = (typeof AIR !== 'undefined') ? { x: AIR.x1 - 150, z: AIR.z0 + 80 } : { x: World.locs.lounge.x, z: World.locs.lounge.z }; x = b.x; z = b.z; }
    this.resumeAt = { x, z }; this.state = 'resume'; this.obj(null);
    try { this.marker && this.unmark(); this.marker = Markers.add(x, z, 0xf1c40f, { r: 3, h: 2, arrow: true }); } catch (e) { }   // a marker, but no forced waypoint
    try { HUD.toast('Story: Framed is paused. Go to the yellow F marker on your map when you want to continue.'); } catch (e) { }
  },
  tick(dt) {
    if (typeof G === 'undefined' || G.mode !== 'play' || !G.player || this.part >= 9 || !this.ready()) return;
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    if (this.running() && this.state !== 'scene') this.calm();
    if (this._obj && this.running() && !this.busy() && (this.objT = (this.objT || 0) - dt) <= 0) { this.objT = 1.5; const o = document.getElementById('objective'); if (o && o.style.display === 'none') HUD.objective(this._obj); }
    if (this.part >= 1) this.hideRussel(true);   // he's locked up until the chapter is finished
    // mid-story and paused: tell the player where Russel is if they go looking for him
    if (this.state === 'resume' && !this._toldWhere) { const L = World.locs.lounge; if (Math.hypot(px - L.x, pz - L.z) < 20) { this._toldWhere = true; try { HUD.toast('Russel isn\'t here: he\'s been locked up. Follow the yellow F marker to break him out.'); } catch (e) { } } }
    if (this.state === 'idle') {
      if (this.part === 0) { if ((typeof Missions !== 'undefined' && Missions.active) || this.busy() || P.inCar && P.inCar.speed > 40) { return; } this.t += dt; if (this.t < 40) return;
        this.part = 1; this.save(); this.hideRussel(true); this.mess(); const L = World.locs.lounge; this.mark(L.x, L.z); this.state = 'call';
        this.radio('Hello gass! Listen — something\'s off, there are black cars outside the lou—', 4); setTimeout(() => this.say('Phone', '*click* … *static* …', 3), 4200);
        setTimeout(() => this.obj('Get to <b>Russel\'s lounge</b>. Something\'s wrong.'), 7000); return; }
      // loading a save mid-chapter: DON'T throw the player straight back in. Leave a marker; the chapter resumes when they go there.
      if (this.part === 1 || this.part === 2 || this.part === 4 || this.part === 6) { this.offerResume(); return; }
      return;
    }
    if (this.state === 'resume') {
      const R = this.resumeAt; if (!R) { this.state = 'idle'; return; }
      if ((typeof Missions !== 'undefined' && Missions.active) || this.busy()) return;
      if (Math.hypot(px - R.x, pz - R.z) < 25 && (!P.inCar || P.inCar.speed < 12)) { this.unmark(); this.resumeAt = null;
        if (this.part === 1) { this.mess(); const L = World.locs.lounge; this.mark(L.x, L.z); this.state = 'call'; this.obj('Get to <b>Russel\'s lounge</b>. Something\'s wrong.'); }
        else if (this.part === 2) this.startConvoy();
        else { this.startPrison(); this.radio('Gass… if you can hear this — I\'m in Halcyon Penitentiary. Bring snacks.', 6); } }
      return;
    }
    if (this.state === 'call') {
      const L = World.locs.lounge, d = Math.hypot(px - L.x, pz - L.z); this._obj = 'Get to <b>Russel\'s lounge</b> — <b>' + Math.round(d) + ' m</b>';
      if (d < 12 && !this.busy() && (!P.inCar || P.inCar.speed < 3)) { this.state = 'scene'; this.unmark(); this.play(SCENES.framedLounge = this.loungeScene(), () => this.startArchive()); }
      return;
    }
    if (this.state === 'archiveGo') {
      const A = this.archive, d = Math.hypot(px - A.x, pz - A.z); this._obj = 'Raid the <b>Ministry of Records</b> — <b>' + Math.round(d) + ' m</b>';
      if (d < 55) { this.state = 'archiveFight'; this.spawnAgents(A, 8, 16); this.makeFile(A.x, A.z); try { HUD.banner('MINISTRY OF RECORDS', 'Government agents — grab the real file!', '#5aa0ff'); } catch (e) { } this.say('Agent', 'Intruder at the Ministry! Code black!', 3); }
      return;
    }
    if (this.state === 'archiveFight') {
      const A = this.archive, live = this.foes.filter(f => f.alive).length, d = Math.hypot(P.x - A.x, P.z - A.z);
      this._obj = 'Grab the <b>real file</b> at the Ministry' + (live ? ' — <b>' + live + '</b> agents' : '');
      if (this.file) this.file.rotation.y += dt * 2;
      if (d < 2.5 && !P.inCar) { if (this.file) { G.scene.remove(this.file); this.file = null; } try { HUD.banner('GOT THE FILE', 'Proof Russel was framed', '#f1c40f'); Sound.pass && Sound.pass(); } catch (e) { } this.startNews(); }
      if (!P.alive) this.fail('You went down.', 'archive');
      return;
    }
    if (this.state === 'newsRun') {
      const N = this.news, d = Math.hypot(px - N.x, pz - N.z); this._obj = 'Get the file to <b>Halcyon News 7</b> — <b>' + Math.round(d) + ' m</b>';
      if ((this.carT = (this.carT || 0) - dt) <= 0) { this.carT = 12; if (this.cars.filter(c => !c.exploded && !c.removed).length < 3) this.chaseCar(P); }
      if (!P.alive) return this.fail('You went down. The file is back at the Ministry.', 'archive');
      if (d < 14 && !this.busy() && (!P.inCar || P.inCar.speed < 4)) { this.state = 'scene'; this.unmark(); this.clear(); this.play(SCENES.framedNews = this.newsScene(), () => { this.part = 2; this.save(); this.startConvoy(); }); }
      return;
    }
    if (this.state === 'convoyGo' || this.state === 'convoyChase') {
      const v = this.van; if (!v || v.removed) return this.fail('The prison van got away.', 'convoy');
      const d = Math.hypot(px - v.x, pz - v.z);
      if (this.state === 'convoyGo') { this._obj = 'Intercept the <b>prison van</b> — <b>' + Math.round(d) + ' m</b>'; if (d < 90) { this.state = 'convoyChase'; this.chT = 0; if (v.ai) { v.ai.mode = 'flee'; v.ai.cruise = 34; v.ai.panicT = 1e9; } this.chaseCar(v); this.chaseCar(v); this.say('Agent (radio)', 'We\'ve got company! Protect the prisoner!', 3); } return; }
      if (v.hp < v.maxHp * 0.3) v.hp = v.maxHp * 0.3;   // it can't blow up with Russel inside
      this._obj = 'Stop the <b>prison van</b> — ' + Math.round((v.hp - v.maxHp * 0.3) / (v.maxHp * 0.7) * 100) + '% left';
      if ((this.carT = (this.carT || 0) - dt) <= 0) { this.carT = 15; if (this.cars.filter(c => !c.exploded && !c.removed).length < 3) this.chaseCar(v); }
      if (d > 500) { this.farT += dt; if (this.farT > 8) return this.fail('The prison van got away.', 'convoy'); } else this.farT = 0;
      if (!P.alive) return this.fail('You went down.', 'convoy');
      this.chT = (this.chT || 0) + dt; if (this.chT > 12 && (d < 25 || v.hp <= v.maxHp * 0.65 || v.driver === 'player' || !v.ai) && !this.busy()) { this.snatch(); return; }   // just as you're about to get him...

      return;
    }
    if (this.state === 'cell') { this.cellT += dt; this._obj = 'Wait for the guard…'; if (this.cellT > 7) this.openCell(); return; }
    if (this.state === 'escape') { const S = this.bs; if (!S) return; const d = Math.hypot(px - S.c.x, pz - S.c.z);
      if (!P.alive) return this.fail('They caught you.', 'blacksite');
      if (P.inCar && P.inCar === this.getaway || d > 40) { this.state = 'flee'; this.obj('Get away from the black site!'); }
      return; }
    if (this.state === 'flee') { const S = this.bs; const d = S ? Math.hypot(px - S.c.x, pz - S.c.z) : 999; this._obj = 'Get away from the black site — <b>' + Math.max(0, Math.round(150 - d)) + ' m</b> to go';
      if (d > 150) { this.clearFoesOnly(); this.dropSite('bs'); this.getaway = null; try { HUD.banner('ESCAPED', '', '#9ccc65'); } catch (e) { }
        setTimeout(() => this.say('Brother Amen (vision)', 'They have taken Russel to Halcyon Penitentiary, beside the airfield. Go, child. Break him out.', 7), 1500); this.startPrison(); }
      return; }
    if (this.state === 'prisonGo') { const g = this.pr.gateAt, d = Math.hypot(px - g.x, pz - g.z); this._obj = 'Get to <b>Halcyon Penitentiary</b> — <b>' + Math.round(d) + ' m</b>';
      if (d < 70 && !this.pr.towers) { this.pr.towers = true; this.spawnGuards({ x: g.x, z: g.z + 10 }, 3, 8); }
      if (d < 70) this._obj = 'Walk up to the <b>main gate</b> and plant a charge';
      if (d < 5 && !P.inCar) this.plant(); if (!P.alive) return this.fail('You went down.', 'prison'); return; }
    if (this.state === 'planted') { this.boomT -= dt; this._obj = 'Charge planted — get back! <b>' + Math.max(0, Math.ceil(this.boomT)) + '</b>'; if (this.boomT <= 0) this.blowGate(); return; }
    if (this.state === 'yard') { const C = this.pr.cage, d = Math.hypot(P.x - C.x, P.z - (C.z + 3)), live = this.foes.filter(f => f.alive).length;
      this._obj = 'Get to <b>Russel\'s cell</b> — <b>' + live + '</b> guards'; if ((this.waveT -= dt) <= 0) { this.waveT = 20; if (live < 6) this.spawnGuards(this.pr.inside, 3, 14); }
      if (d < 3.5 && !P.inCar) this.freeRussel(); if (!P.alive) return this.fail('You went down.', 'prison'); return; }
    if (this.state === 'hold') { this.holdT -= dt; this._obj = 'Hold the yard until <b>Amen Air</b> arrives — <b>' + Math.max(0, Math.ceil(this.holdT)) + '</b>';
      if ((this.waveT -= dt) <= 0) { this.waveT = 9; if (this.foes.filter(f => f.alive).length < 8) this.spawnGuards({ x: this.pr.gateAt.x, z: this.pr.gateAt.z - 4 }, 3, 6); }
      if (!P.alive) return this.fail('You went down.', 'prison'); if (this.holdT <= 0 && !this.busy()) this.extract(); return; }
    if (this.state === 'retry') { if (!P.alive || this.busy()) return; this.retryT += dt; if (this.retryT < 3) return;
      if (this.retryTo === 'convoy') this.startConvoy(); else if (this.retryTo === 'blacksite') this.toBlackSite(); else if (this.retryTo === 'prison') { this.dropSite('pr'); this.startPrison(); } else this.startArchive(); return; }
  }
};
(function () {
  if (typeof Scene === 'undefined') return;
  Framed.load();
  try { const st = Missions.start.bind(Missions); Missions.start = function (def) { if (Framed.part >= 1 && Framed.part < 9 && Framed.state !== 'resume') { try { HUD.toast('Russel is missing — find him first.'); } catch (e) { } return; } return st(def); }; } catch (e) { }
  try { const mb = Missions.blips.bind(Missions); Missions.blips = function () { const out = mb(); try {
    if (Framed.van && !Framed.van.exploded && (Framed.state === 'convoyGo' || Framed.state === 'convoyChase')) out.push({ x: Framed.van.x, z: Framed.van.z, color: '#ffffff', label: 'R', size: 9 });
    if (Framed.state === 'resume' && Framed.resumeAt) out.push({ x: Framed.resumeAt.x, z: Framed.resumeAt.z, color: '#f1c40f', label: 'F', size: 8 });
    else if (Framed.marker && Framed.dest) out.push({ x: Framed.dest.x, z: Framed.dest.z, color: '#f1c40f', label: '★', size: 8 });
    if (Framed.pr && ['prisonGo', 'planted', 'yard', 'hold'].indexOf(Framed.state) >= 0) out.push({ x: Framed.pr.cage.x, z: Framed.pr.cage.z, color: '#e8b04a', label: 'R', size: 8 });
    if (Framed.getaway && Framed.state === 'escape') out.push({ x: Framed.getaway.x, z: Framed.getaway.z, color: '#5aa0ff', label: 'C', size: 7 });
    for (const f of Framed.foes) if (f.alive) out.push({ x: f.x, z: f.z, color: '#ff4d4d', label: '', size: 4 });
  } catch (e) { } return out; }; } catch (e) { }
  // admin console: skip to parts of this chapter
  const install = () => { if (Framed._adm || typeof Admin === 'undefined' || !Admin.render) return; Framed._adm = true;
    try { const rd = Admin.render.bind(Admin); Admin.render = function () { const r = rd(); try { if (!this.unlocked) return r; const b = document.getElementById('consoleBody'); if (!b || b.querySelector('[data-fr]')) return r;
      const sec = document.createElement('div'); sec.className = 'acsec'; sec.innerHTML = '<h4>Framed chapter <span class="me">ONLY YOU</span></h4><button data-fr="start">Start (Russel\'s call)</button><button data-fr="archive">Ministry raid</button><button data-fr="convoy">Prison van chase</button><button data-fr="blacksite">Black site escape</button><button data-fr="prison">Prison break</button>';
      const anchor = b.querySelector('[data-sky]'); const host = anchor ? anchor.closest('.acsec') : null; if (host && host.parentNode) host.parentNode.insertBefore(sec, host.nextSibling); else b.prepend(sec);
      sec.querySelectorAll('[data-fr]').forEach(e => e.onclick = () => { try { Admin.close && Admin.close(); } catch (x) { } setTimeout(() => Framed.skipTo(e.dataset.fr), 150); }); } catch (e) { } return r; }; } catch (e) { } };
  Framed.skipTo = function (w) {
    if (this.busy()) { try { HUD.toast('Wait for the cutscene to finish.'); } catch (e) { } return false; }
    try { if (typeof SkyFort !== 'undefined' && SkyFort.part < 5) { SkyFort.part = 5; SkyFort.save(); } } catch (e) { }
    this.clear(); this.unmark(); this.calm();
    this.dropSite('bs'); this.dropSite('pr'); if (w === 'start') { this.part = 0; this.t = 999; this.state = 'idle'; this.archive = this.news = null; this.save(); }
    else if (w === 'archive') { this.part = 1; this.save(); this.hideRussel(true); this.mess(); this.startArchive(); }
    else if (w === 'convoy') { this.part = 2; this.save(); this.hideRussel(true); this.startConvoy(); }
    else if (w === 'blacksite') { this.part = 4; this.save(); this.hideRussel(true); this.toBlackSite(); }
    else if (w === 'prison') { this.part = 6; this.save(); this.hideRussel(true); this.dropSite('bs'); this.startPrison(); }
    return true;
  };
  try { const su = Scene.update.bind(Scene); Scene.update = function (raw) { const r = su(raw); try { if (this.active && Framed._snDef && this.active.def === Framed._snDef) Framed.animSnatch(this.active, Math.min(0.05, raw || 0.016)); } catch (e) { } return r; }; } catch (e) { }
  setTimeout(install, 0); setInterval(install, 1000);
  setInterval(() => { try { Framed.tick(0.25); } catch (e) { console.warn('[Framed]', e); } }, 250);
})();

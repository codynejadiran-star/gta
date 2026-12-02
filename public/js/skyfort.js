'use strict';
/* ================= President Dane & the Sky Fortress (add-on) =================
   - The blimp's president is now PRESIDENT DANE (bald, lean, clean-shaven). Shadong is gone everywhere.
   - The blimp is bigger and rebuilt as a flying fortress: armoured deck, turrets, command pods, thrusters, antennas.
   - New chapter after the War for Phonk: "The Sky Fortress".
       Part 1  Dane hijacks the city's screens. At the lounge, Brother Amen reveals Dane was his first student.
               Knock out Dane's 3 relay towers that power the fortress .
       Part 2  Powerless, the fortress comes down and Dane drops in to face you himself. Boss fight.
       Ending  Amen confronts his old student; Dane escapes up into the fortress. To be continued.
   Russel is your mentor throughout. Progress is saved. Doesn't touch Russel's job system. */
const DANE_LOOK = () => ({ skin: '#e2b994', hair: 0, hairColor: '#111', top: 3, topColor: '#16213a', shirtColor: '#f4f4f4', pants: '#16213a', shoes: '#0b0b0b', hat: 0, build: 0, girth: 0.86, extra: 0, eye: '#4a6a8a', smile: false, headScale: [0.95, 1.06, 0.97] });
const SKYGUARD_LOOK = () => { const l = randomLook(); return Object.assign(l, { top: 1, topColor: '#d9dde3', pants: '#2b3440', shoes: '#111', hat: 4, hatColor: '#e9ecf1', build: 1, extra: 0, mustache: false }); };
const SkyFort = {
  KEY: 'hh_skyfort', part: 0, relays: [], state: 'idle', t: 0, hold: null, guards: [], dane: null, dmg: 0, DHP: 1800, waveT: 0, told: false, marker: null,
  load() { try { const d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); if (d) { this.part = d.part || 0; this.down = d.down || []; this.crash = d.crash || null; this.landing = d.landing || null; this.crossAt = d.crossAt || null; } } catch (e) { } this.down = this.down || []; },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify({ part: this.part, down: this.down, crash: this.crash || null, landing: this.landing || null, crossAt: this.crossAt || null })); } catch (e) { } try { Save.save('story', true); } catch (e) { } },
  radio(t, d) { try { HUD.subtitle('Russel (phone)', t, d || 6); } catch (e) { } },
  say(who, t, d) { try { HUD.subtitle(who, t, d || 4); } catch (e) { } },
  busy() { return (typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active); },
  calm() { try { Wanted.set(0); Wanted.heat = 0; } catch (e) { } },
  obj(t) { this._obj = t; try { HUD.objective(t); } catch (e) { } },

  // ================= the blimp → President Dane's sky fortress =================
  drawScreen(t) {
    const B = Blimp, g = B.g; if (!g) return; const W = 1024, H = 256; g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(40,60,110,.35)'; for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) g.fillRect(x, y, 3, 3);
    // portrait: bald, lean, clean-shaven, navy suit, red tie
    g.save(); g.translate(130, 128);
    g.fillStyle = '#16213a'; g.beginPath(); g.moveTo(-95, 128); g.quadraticCurveTo(-80, 40, 0, 34); g.quadraticCurveTo(80, 40, 95, 128); g.fill();   // shoulders
    g.fillStyle = '#f4f4f4'; g.beginPath(); g.moveTo(-22, 40); g.lineTo(0, 92); g.lineTo(22, 40); g.fill(); g.fillStyle = '#c0182b'; g.beginPath(); g.moveTo(-7, 44); g.lineTo(7, 44); g.lineTo(10, 100); g.lineTo(0, 112); g.lineTo(-10, 100); g.fill();
    g.fillStyle = '#d9ad86'; g.fillRect(-16, 14, 32, 30);                                                     // thin neck
    g.fillStyle = '#e2b994'; g.beginPath(); g.ellipse(0, -22, 40, 52, 0, 0, Math.PI * 2); g.fill();          // long, narrow bald head
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-12, -56, 14, 7, -0.4, 0, Math.PI * 2); g.fill();   // scalp shine
    g.fillStyle = '#c99a72'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 40, -16, 6, 11, 0, 0, Math.PI * 2); g.fill(); }   // ears
    g.fillStyle = '#2a1c14'; for (const s of [-1, 1]) { g.fillRect(s * 15 - 9, -34, 18, 3); g.beginPath(); g.arc(s * 15, -25, 3.5, 0, Math.PI * 2); g.fill(); }   // thin brows, narrow eyes
    g.strokeStyle = '#b07f5c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -24); g.lineTo(-3, -6); g.lineTo(3, -4); g.stroke();   // nose
    g.strokeStyle = '#7a3b2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 10); g.quadraticCurveTo(2, 14, 16, 4); g.stroke();   // smirk
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 30, -10); g.quadraticCurveTo(s * 26, 14, s * 14, 22); g.stroke(); }   // hollow cheeks
    g.restore();
    const flash = Math.floor(t * 2) % 2 === 0, angry = this.part >= 1 && this.part < 3;
    g.textAlign = 'left'; g.fillStyle = flash ? '#ffffff' : '#ffd34d'; g.font = 'bold 34px Impact, Arial Black, sans-serif'; g.fillText(angry ? '★ THE SKY IS MINE ★' : '★ OBEY · LEAD · PROSPER ★', 250, 70);
    g.fillStyle = '#ffffff'; g.font = 'bold 92px Impact, Arial Black, sans-serif'; g.fillText('PRESIDENT', 250, 160);
    g.fillStyle = '#ff3b3b'; g.fillText('DANE', 250, 232);
    g.fillStyle = 'rgba(255,211,77,.9)'; g.fillRect(0, 244, W, 12); g.fillStyle = '#05070c'; g.font = 'bold 11px sans-serif';
    const msg = angry ? 'PRESIDENT DANE IS WATCHING  ·  THE SKY BELONGS TO DANE  ·  RESISTANCE IS UNPATRIOTIC  ·  ' : 'PRESIDENT DANE WELCOMES YOU TO PORT HALCYON  ·  ABOVE YOU, ALWAYS  ·  ', off = (t * 80) % 600;
    for (let x = -off; x < W; x += 600) g.fillText(msg, x, 254); B.tex.needsUpdate = true;
  },
  fortify() {   // armour the blimp into a sky fortress and make it much bigger
    const B = Blimp, g = B.mesh; if (!g || g._fort) return; g._fort = true; const T = THREE;
    const steel = new T.MeshStandardMaterial({ color: 0x4a5260, metalness: 0.6, roughness: 0.45 }), dark = new T.MeshStandardMaterial({ color: 0x1d2128, metalness: 0.5, roughness: 0.5 }),
      trim = new T.MeshStandardMaterial({ color: 0x7d1d2c, metalness: 0.3, roughness: 0.5 }), glowR = new T.MeshBasicMaterial({ color: 0xff2a2a }), glowO = new T.MeshBasicMaterial({ color: 0xffa040, fog: false }), glass = new T.MeshStandardMaterial({ color: 0x1c2a38, metalness: 0.8, roughness: 0.1, emissive: 0x0a2a4a });
    const box = (m, w, h, d, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; }, cyl = (m, rt, rb, h, x, y, z, seg) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 12), m); o.position.set(x, y, z); g.add(o); return o; };
    // armoured flight deck under the envelope
    box(steel, 16, 1.4, 50, 0, -11, 0); box(trim, 16.4, 0.4, 50.4, 0, -10.2, 0); for (const s of [1, -1]) box(dark, 0.3, 1.2, 50, s * 8, -9.7, 0);
    for (const z of [-18, -6, 6, 18]) for (const s of [1, -1]) cyl(dark, 0.45, 0.45, 3.2, s * 4.5, -8.6, z, 8);                               // struts up to the envelope
    // command pods hanging under the deck
    box(steel, 8, 4, 12, 0, -13.8, 6); box(glass, 8.1, 1.2, 11, 0, -13.2, 6.4); const nose = cyl(steel, 2.2, 3.6, 4, 0, -13.8, 13.5, 10); nose.rotation.x = Math.PI / 2;
    box(steel, 5, 3, 8, 0, -13.2, -12); box(glass, 5.1, 0.8, 7, 0, -12.8, -12);
    // turrets on the deck corners
    for (const [x, z] of [[6, 20], [-6, 20], [6, -20], [-6, -20], [7, 0], [-7, 0]]) { cyl(dark, 1.1, 1.3, 1, x, -12.2, z, 10); const b = box(dark, 0.3, 0.3, 3.2, x, -12.4, z + 1.4); b.rotation.x = -0.25; box(glowR, 0.3, 0.3, 0.3, x, -11.6, z); }
    // thrusters
    for (const s of [1, -1]) for (const z of [-22, 10]) { const t = cyl(steel, 1.3, 1.6, 4.5, s * 10.5, -10.5, z, 12); t.rotation.x = Math.PI / 2; const f = cyl(glowO, 1.0, 1.0, 0.3, s * 10.5, -10.5, z - 2.35, 12); f.rotation.x = Math.PI / 2; box(steel, 2.6, 0.5, 1, s * 9.2, -10.5, z); }
    // antennas, radar dome and beacons on top
    const dome = new T.Mesh(new T.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel); dome.position.set(0, 8.6, 4); g.add(dome);
    for (const [z, h] of [[-6, 9], [-10, 6], [12, 7]]) { cyl(dark, 0.12, 0.2, h, 0, 8.6 + h / 2, z, 6); box(glowR, 0.5, 0.5, 0.5, 0, 8.6 + h, z); }
    const radar = box(steel, 4, 0.2, 1.2, 0, 11.6, 4); B._radar = radar;
    // the president's emblem on the tail fins
    const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#7d1d2c'; k.fillRect(0, 0, 128, 128); k.fillStyle = '#d4af37'; k.font = '900 96px Impact, sans-serif'; k.textAlign = 'center'; k.fillText('D', 64, 100);
    const em = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }); for (const s of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(4, 4), em); p.position.set(s * 0.25, 12, -29); p.rotation.y = s * Math.PI / 2; g.add(p); }
    g.scale.setScalar(1.75);
  },
  // ================= story scenes =================
  amenOn() { try { PhonkWar.dressScene(); } catch (e) { } try { this.dressDane(); } catch (e) { } },
  dressDane() { const A = Scene.active && Scene.active.actors && Scene.active.actors.dane; if (A && A.H && !A._d) { A._d = true; A.root.scale.set(1.02, 1.06, 1.02); this.tie(A.H); } },
  daneHead(H, evil) {   // bald, narrow, clean-shaven (evil: red eyes, wide grin)
    if (H._dh) { H.torso.remove(H._dh); H._dh = null; }
    const T = THREE, SK = new T.MeshStandardMaterial({ color: 0xe2b994, roughness: 0.45 }), D = new T.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.9 }), mk = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); hd.add(o); return o; };
    if (H.head) H.head.visible = false; const hd = new T.Group(); hd.position.set(0, 0.6, 0); H.torso.add(hd); H._dh = hd;
    mk(new T.CylinderGeometry(0.055, 0.065, 0.12, 12), SK, 0, -0.02, 0);
    mk(new T.SphereGeometry(0.11, 24, 18), SK, 0, 0.17, -0.005).scale.set(0.9, 1.18, 1.02);
    mk(new T.SphereGeometry(0.03, 8, 6), new T.MeshBasicMaterial({ color: 0xfff0dd, transparent: true, opacity: 0.25, depthWrite: false }), 0.02, 0.29, 0.03).scale.set(1.4, 0.4, 1);
    const jaw = mk(new T.BoxGeometry(1, 1, 1), SK, 0, 0.075, 0.015); jaw.scale.set(0.13, 0.08, 0.15);
    mk(new T.SphereGeometry(0.02, 8, 6), SK, 0, 0.14, 0.105).scale.set(0.8, 1.3, 1);
    for (const s of [1, -1]) { mk(new T.SphereGeometry(0.022, 8, 8), SK, s * 0.1, 0.16, -0.005).scale.set(0.5, 1.2, 0.9);
      mk(new T.SphereGeometry(0.01, 8, 6), new T.MeshStandardMaterial({ color: 0xf2efe8 }), s * 0.034, 0.175, 0.093); mk(new T.SphereGeometry(0.006, 6, 6), D, s * 0.034, 0.175, 0.102);
      const br = mk(new T.BoxGeometry(1, 1, 1), D, s * 0.035, 0.2, 0.098); br.scale.set(0.042, 0.007, 0.012); br.rotation.z = s * 0.18; }
    if (!evil) { const mo = mk(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x7a3b2e }), 0.006, 0.105, 0.1); mo.scale.set(0.042, 0.007, 0.01); mo.rotation.z = -0.12; }   // smirk
    else { const red = new T.MeshBasicMaterial({ color: 0xff1a1a }), dk = new T.MeshBasicMaterial({ color: 0x1a0505 }), tw = new T.MeshBasicMaterial({ color: 0xf2efe0 });
      for (const sd of [1, -1]) { mk(new T.SphereGeometry(0.009, 8, 6), red, sd * 0.034, 0.175, 0.104); const br = mk(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x1a0f0a }), sd * 0.036, 0.193, 0.1); br.scale.set(0.045, 0.008, 0.012); br.rotation.z = sd * 0.45; }   // glowing eyes, angled brows
      for (let i = -3; i <= 3; i++) { const x = i * 0.011, y = 0.108 + Math.abs(i) * Math.abs(i) * 0.0016; const m = mk(new T.BoxGeometry(1, 1, 1), dk, x, y, 0.1 - Math.abs(i) * 0.002); m.scale.set(0.012, 0.016, 0.01); const t = mk(new T.BoxGeometry(1, 1, 1), tw, x, y + 0.004, 0.102 - Math.abs(i) * 0.002); t.scale.set(0.009, 0.006, 0.006); } }   // a wide, toothy grin
  },
  tie(H) { try { this.daneHead(H); } catch (e) { } const T = THREE, m = new T.MeshStandardMaterial({ color: 0xc0182b, roughness: 0.4 }), bd = H.bd || 1, fz = 0.13 * bd; const a = new T.Mesh(new T.BoxGeometry(0.04, 0.035, 0.02), m); a.position.set(0, 0.5, fz + 0.012); H.torso.add(a); const b = new T.Mesh(new T.BoxGeometry(0.045, 0.3, 0.015), m); b.position.set(0, 0.33, fz + 0.014); H.torso.add(b); },
  play(def, done) { let ok = false; try { Scene.play(def, () => { ok = true; done && done(); }); this.amenOn(); } catch (e) { } if (!(Scene.active && Scene.active.def === def) && !ok) done && done(); },
  briefScene() {
    const L = World.locs.lounge;
    return { at: { x: L.x, z: L.z, h: Math.atan2(L.ox || 0, L.oz || 1) }, actors: {
        player: { name: 'You', look: 'player', pos: [0, 0, 3.6], h: 'russel' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1.4, 0, 1.2], h: 'player' },
        amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [0.2, 0, -0.4], h: 'player', show: false } },
      shots: [
        { dur: 4.5, title: 'BREAKING BROADCAST', sub: 'Every screen in Port Halcyon', cam: { from: [2, 1.6, 6], to: [1.5, 1.4, 5.4], look: [0, 60, -80], fov: 55 }, lines: [['President Dane (broadcast)', 'Citizens of Port Halcyon. As your President, I have dissolved the city council. Effective immediately.'], ['President Dane (broadcast)', 'New taxes: on cars, on music, on chips. The sky is mine. Soon the ground will be too.']] },
        { dur: 5, cam: { from: [-0.4, 1.8, 4.6], look: 'russel', fov: 40 }, pose: { russel: 'arms' }, lines: [['Russel', 'A tax on CHIPS?! Hello gass, this man is as crooked as a dog\'s hind leg.'], ['Russel', 'He\'s bought the council, the cops, the judges. Every bribe in this city ends up on that blimp.']] },
        { dur: 4.5, flash: true, sound: 'choir', set: { amen: { show: true } }, cam: { from: [0.4, 1.6, 4], to: [0.3, 1.7, 3.2], look: 'amen', fov: 42 }, lines: [['Brother Amen', 'Dane. I hoped I would never see that face again.'], ['Russel', 'Teacher! You know him?']] },
        { dur: 6, cam: { from: [-1.6, 1.7, 2.8], look: 'amen', fov: 36 }, lines: [['Brother Amen', 'Before you, Russel, I had another student. Brilliant. Hungry. Always looking up.'], ['Brother Amen', 'He wanted to rule the sky, not serve it. When I sent him from the monastery, he swore he would build a heaven of his own.']] },
        { dur: 5, cam: { from: [1.2, 1.7, 3], look: 'amen', fov: 38 }, pose: { amen: 'point' }, lines: [['Brother Amen', 'That is no blimp. It is a fortress. Three relay towers in this city feed it power.'], ['Brother Amen', 'Cut them, and he has to come down.']] },
        { dur: 4, cam: { from: [2.6, 1.8, 5.6], look: [0, 1.4, 1], fov: 46 }, pose: { russel: 'arms' }, lines: [['Russel', 'Then we pull the plug. Gass — you know what to do.'], ['Brother Amen', 'Go with God. And mind the guards.']] },
        { dur: 3.5, title: 'THE SKY FORTRESS', sub: 'Part 1 · Cut the power', cam: { from: [3, 2.5, 7], to: [6, 9, 14], look: [0, 1.5, 0], fov: 50 } }
      ] };
  },
  lanePoint(minD, maxD) { const P = G.player; let s = null; for (let k = 0; k < 25 && !s; k++) s = World.randomLane(P.x, P.z, minD, maxD); return s || World.randomLane(0, 0, 50, 300); },
  sidePoint(s, off) { const px = Math.cos(s.h), pz = -Math.sin(s.h); for (const k of [1, -1]) { const x = s.x + px * off * k, z = s.z + pz * off * k; try { if (!World.collideCircle(x, z, 1, 0).hit && !World.onRoad(x, z)) return { x, z }; } catch (e) { return { x, z }; } } return { x: s.x + px * off, z: s.z + pz * off }; },
  puff(x, z) { const gy = World.groundY(x, z); for (let i = 0; i < 16; i++) Effects.emit('smoke', x + rand(-1.5, 1.5), gy + 0.4, z + rand(-1.5, 1.5), rand(-3, 3), rand(1, 4), rand(-3, 3), rand(1, 2), rand(1.2, 2.2), 0.5, 0.47, 0.44, 2, -0.2); try { Sound.burst(0.4, 90, 0.8, 0.9, 'lowpass', x, gy, z, 0.5); } catch (e) { } if (G.player && Math.hypot(G.player.x - x, G.player.z - z) < 40) G.shake = Math.max(G.shake || 0, 0.8); },
  phonkDone() { try { return (typeof PhonkWar !== 'undefined' && PhonkWar.done) || localStorage.getItem('hh_phonkwar_done') === '1' || (typeof Scene !== 'undefined' && Scene.seen && (Scene.seen.phonkFinale || Scene.seen.phonkEnd)); } catch (e) { return false; } },
  // ================= part 1: relay towers =================
  buildTower(r) {
    const T = THREE, g = new T.Group(), steel = new T.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.6, roughness: 0.4 }), red = new T.MeshBasicMaterial({ color: 0xff2a2a });
    for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) { const l = new T.Mesh(new T.CylinderGeometry(0.12, 0.18, 22, 6), steel); l.position.set(x * 0.6, 11, z * 0.6); l.rotation.z = -x * 0.04; l.rotation.x = z * 0.04; g.add(l); }
    for (let y = 2; y < 22; y += 3) { const ring = new T.Mesh(new T.BoxGeometry(2.2 - y * 0.05, 0.12, 2.2 - y * 0.05), steel); ring.position.y = y; g.add(ring); }
    const dish = new T.Mesh(new T.SphereGeometry(1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), steel); dish.rotation.x = -1.1; dish.position.set(0, 19, 0.6); g.add(dish);
    const beacon = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), red); beacon.position.y = 22.6; g.add(beacon); r.beacon = beacon;
    const box = new T.Mesh(new T.BoxGeometry(1.6, 1.8, 1), new T.MeshStandardMaterial({ color: 0x1d2128 })); box.position.set(0, 0.9, 1.6); g.add(box);
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const k = c.getContext('2d'); k.fillStyle = '#7d1d2c'; k.fillRect(0, 0, 128, 64); k.fillStyle = '#d4af37'; k.font = '900 28px Impact, sans-serif'; k.textAlign = 'center'; k.fillText('DANE', 64, 42);
    const plate = new T.Mesh(new T.PlaneGeometry(1.4, 0.7), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) })); plate.position.set(0, 1.2, 2.11); g.add(plate);
    g.position.set(r.x, World.groundY(r.x, r.z), r.z); G.scene.add(g); r.mesh = g;
  },
  setupRelays() {
    this.relays = []; const P = G.player, used = [];
    for (let i = 0; i < 3; i++) { let best = null;
      for (let k = 0; k < 30; k++) { const s = this.lanePoint(180, 480), p = this.sidePoint(s, 10); if (used.every(u => Math.hypot(u.x - p.x, u.z - p.z) > 160)) { best = p; break; } best = best || p; }
      used.push(best); const r = { i, x: best.x, z: best.z, guards: [], down: this.down.indexOf(i) >= 0, spawned: false };
      if (!r.down) { this.buildTower(r); try { r.marker = Markers.add(r.x, r.z + 3, 0xe74c3c, { r: 2.5, h: 2, arrow: true }); } catch (e) { } }
      this.relays.push(r); }
  },
  spawnGuards(at, n, aggro) {
    const P = G.player, out = [];
    for (let i = 0; i < n; i++) { let x = at.x, z = at.z; for (let k = 0; k < 15; k++) { x = at.x + rand(-13, 13); z = at.z + rand(-13, 13); if (Math.hypot(x - P.x, z - P.z) > 10 && !World.collideCircle(x, z, 0.5, 0).hit) break; }
      try { const p = Peds.add(new Ped({ type: 'gang', look: SKYGUARD_LOOK(), weapon: Math.random() < 0.35 ? 'smg' : 'pistol', x, z, state: 'attack', hostile: true, mission: true, hp: 90, aggroR: aggro || 80, acc: 0.25 })); p.skyguard = true; out.push(p); this.guards.push(p); } catch (e) { } }
    return out;
  },
  blowTower(r) {
    r.down = true; this.down.push(r.i); this.save();
    try { Effects.fireball(r.x, World.groundY(r.x, r.z) + 3, r.z, 6); Effects.fireball(r.x, World.groundY(r.x, r.z) + 14, r.z, 4); Sound.explosion(r.x, 2, r.z); Debris.burst(r.x, 4, r.z, 30, [0x6b7280, 0x1d2128, 0x7d1d2c], 14, 0.4); Debris.scorch(r.x, r.z, 6); } catch (e) { }
    G.shake = Math.max(G.shake || 0, 1.2);
    if (r.mesh) { const m = r.mesh, t0 = performance.now(); const fall = () => { const k = (performance.now() - t0) / 1600; m.rotation.z = Math.min(1.45, k * k * 1.45); m.position.y -= 0.02; if (k < 1) requestAnimationFrame(fall); else setTimeout(() => G.scene.remove(m), 6000); }; requestAnimationFrame(fall); }
    if (r.marker) { try { Markers.remove(r.marker); } catch (e) { } r.marker = null; }
    const left = this.relays.filter(q => !q.down).length;
    try { HUD.banner('RELAY DOWN', left ? left + ' to go' : 'The fortress is losing power!', '#e74c3c'); } catch (e) { }
    if (left === 2) setTimeout(() => this.say('President Dane (broadcast)', 'Somebody is vandalising MY infrastructure. How… unpatriotic.', 5), 2500);
    if (left === 1) setTimeout(() => this.radio('Lekker, gass! One more and he\'s running on fumes!', 5), 2500);
  },
  // ================= part 2: showdown =================
  // ================= part 2: the fortress falls, the beach, the convoy =================
  crashPoint() {   // a beach on the far side of the map from you
    const P = G.player, e = CITY.edge, L = CITY.land, mid = (e + L) / 2, XE = CITY.XE || e, XL = CITY.XL || L, r = () => rand(-220, 220);
    const c = [{ x: -mid, z: r(), h: 0 }, { x: r(), z: mid, h: Math.PI / 2 }, { x: r(), z: -mid, h: Math.PI / 2 }, { x: (XE + XL) / 2, z: r(), h: 0 }];
    c.sort((a, b) => Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z)); return c[0];
  },
  wreckPose() { const m = Blimp.mesh, c = this.crash; if (!m || !c) return; const gy = World.groundY(c.x, c.z); m.visible = true; m.position.set(c.x, gy + 7, c.z); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = c.h; m.rotation.x = 0.16; m.rotation.z = 0.5; },
  burn(dt) { try { this.stepWreckFX(dt); } catch (e) { } },
  startCrash() {
    this.crash = this.crashPoint(); this.save(); this.state = 'scene'; this.unmark(); this.obj(null);
    const c = this.crash, gy = World.groundY(c.x, c.z), m = Blimp.mesh; this._fall = { from: m ? m.position.clone() : new THREE.Vector3(c.x + 200, 170, c.z), k: 0, hit: false };
    const ax = Math.sin(c.h), az = Math.cos(c.h);
    const def = { at: { x: c.x, z: c.z, h: c.h }, actors: {}, shots: [
      { dur: 3.5, title: 'POWER LOST', sub: 'The Sky Fortress is going down', cam: { from: [140, 120, 160], to: [120, 110, 150], look: [60, 120, 60], fov: 55 }, sound: 'boom' },
      { dur: 5.5, cam: { from: [-170, 60, -120], to: [-150, 40, -110], look: [0, 40, 0], fov: 60 } },
      { dur: 2, flash: true, sound: 'boom', cam: { from: [-90, 18, -90], to: [-100, 22, -100], look: [0, 8, 0], fov: 62 } },
      { dur: 5, cam: { from: [-70, 30, 90], to: [-90, 45, 120], look: [0, 6, 0], fov: 55 }, lines: [['Russel (phone)', 'GASS! Did you SEE that?! The whole fortress just came down on the beach!']] }
    ] };
    this._fallDef = def; SCENES.skyFall = def;
    this.play(def, () => { this._fallDef = null; this.wreckPose(); this.callHeli(); });
  },
  animFall(S) {   // the blimp spirals down in flames
    const m = Blimp.mesh, c = this.crash, F = this._fall; if (!m || !c || !F) return; const gy = World.groundY(c.x, c.z);
    const T0 = S.shot === 0 ? S.t / 3.5 * 0.25 : S.shot === 1 ? 0.25 + S.t / 5.5 * 0.75 : 1; F.k = T0;
    if (T0 < 1) { const k = T0, ang = c.h + k * Math.PI * 3, R = 170 * (1 - k) + 6, x = c.x + Math.sin(ang) * R, z = c.z + Math.cos(ang) * R, y = gy + 7 + 165 * Math.pow(1 - k, 1.25);
      m.visible = true; m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.rotation.y = ang + Math.PI / 2; m.rotation.x = 0.1 + k * 0.35; m.rotation.z = 0.25 + k * 0.4;
      if (Math.random() < 0.9) for (let i = 0; i < 3; i++) Effects.emit('fire', x + rand(-14, 14), y + rand(-6, 10), z + rand(-14, 14), rand(-2, 2), rand(1, 3), rand(-2, 2), rand(0.4, 0.8), rand(3, 6), 1, 0.5, 0.12, 1.5, -0.3);
      Effects.emit('smoke', x + rand(-10, 10), y + rand(0, 10), z + rand(-10, 10), rand(-2, 2), rand(1, 3), rand(-2, 2), rand(4, 7), rand(5, 9), 0.12, 0.11, 0.11, 3, -0.05);
      if (Math.random() < 0.05) try { Effects.fireball(x + rand(-20, 20), y + rand(-4, 8), z + rand(-20, 20), rand(3, 5)); Sound.explosion(x, y, z); } catch (e) { } }
    else { this.wreckPose(); if (!F.hit) { F.hit = true;
      for (let i = 0; i < 8; i++) setTimeout(() => { try { Effects.fireball(c.x + rand(-40, 40) * Math.sin(c.h), gy + rand(2, 10), c.z + rand(-40, 40) * Math.cos(c.h), rand(5, 9)); Sound.explosion(c.x, gy, c.z); } catch (e) { } }, i * 140);
      try { Debris.burst(c.x, gy + 4, c.z, 60, [0x4a5260, 0x1d2128, 0x7d1d2c, 0xe9ecef], 24, 0.6); Debris.scorch(c.x, c.z, 30); } catch (e) { } G.shake = 3; } this.burn(0.2); }
  },
  // the rescue helicopter
  // Amen Air lands at ONE spot and waits there. It never follows you around: walk up to it when you're ready.
  pickupSpot(nearPlayer) {
    const P = G.player, L = World.locs.lounge, base = nearPlayer ? { x: P.inCar ? P.inCar.x : P.x, z: P.inCar ? P.inCar.z : P.z } : { x: L.x, z: L.z };
    for (let r = 10; r <= 60; r += 5) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = base.x + Math.cos(a) * r, z = base.z + Math.sin(a) * r;
      try { if (!World.collideCircle(x, z, 5, 0).hit && Math.abs(World.groundY(x, z) - World.groundY(base.x, base.z)) < 3) return { x, z }; } catch (e) { return { x, z }; } }
    return { x: base.x + 12, z: base.z + 12 };
  },
  callHeli(quiet) {
    this.part = 2; this.save(); this.state = 'heliIn'; this._obj = null; this.obj(null);
    const spot = this.pickupSpot(!quiet); this.pickup = spot;
    if (!quiet) this.radio('Stay put, gass — Brother Amen and I are coming to get you. In a HELICOPTER. We\'ll land and wait for you.', 7);
    try { HUD.toast('Amen Air is waiting at the yellow H on your map. Go to it whenever you\'re ready.'); } catch (e) { }
    try { if (this.heli) G.scene.remove(this.heli.mesh); } catch (e) { }
    const H = Air.buildHeli({ top: 0x6b3f1d, bottom: 0xf4efe4, stripe: 0xd4af37, text: 'AMEN AIR', textColor: '#b8892a', police: false }); H.beam.visible = false;
    if (quiet) { const gy = World.groundY(spot.x, spot.z) + 1.75; this.heli = Object.assign(H, { x: spot.x, z: spot.z, y: gy, h: 0, land: { x: spot.x, z: spot.z }, landed: true }); H.mesh.position.set(spot.x, gy, spot.z); }   // already parked
    else { const a = rand(0, 6.28); this.heli = Object.assign(H, { x: spot.x + Math.cos(a) * 260, z: spot.z + Math.sin(a) * 260, y: 90, h: 0, land: { x: spot.x, z: spot.z } }); }
  },
  stepHeli(dt) {   // per frame
    const H = this.heli; if (!H) return; H.rotor.rotation.y += dt * 38; H.tr.rotation.x += dt * 50;
    if (H.land) { const tx = H.land.x, tz = H.land.z, ty = World.groundY(tx, tz) + 1.75, dx = tx - H.x, dz = tz - H.z, d = Math.hypot(dx, dz);
      const sp = Math.min(40, d * 0.8 + 2); if (d > 0.5) { H.x += dx / d * Math.min(d, sp * dt); H.z += dz / d * Math.min(d, sp * dt); H.h = Math.atan2(dx, dz); }
      const wantY = d > 40 ? Math.max(ty + 40, 60) : ty + Math.max(0, d - 2) * 0.8; H.y += (wantY - H.y) * Math.min(1, dt * 1.5); H.landed = d < 1 && H.y < ty + 0.4; }
    H.mesh.position.set(H.x, H.y, H.z); H.mesh.rotation.set(0, H.h, 0);
    if ((H.sndT = (H.sndT || 0) - dt) <= 0) { H.sndT = 0.09; const P = G.player, dp = Math.hypot(P.x - H.x, P.z - H.z); try { Sound.burst(0.08, 70, 0.6, clamp(1 - dp / 260, 0, 1) * 0.35, 'lowpass', H.x, H.y, H.z, 0.4); } catch (e) { } }
  },
  hopScene() {
    const H = this.heli, h = H.h, ax = Math.sin(h), az = Math.cos(h);
    return { at: { x: H.x + Math.cos(h) * 6, z: H.z - Math.sin(h) * 6, h: Math.atan2(G.player.x - H.x, G.player.z - H.z) }, actors: {
        player: { name: 'You', look: 'player', pos: [0, 0, 4], h: 'russel' }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1, 0, 1], h: 'player' }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [1, 0, 0.6], h: 'player' } },
      shots: [
        { dur: 4, cam: { from: [3, 1.8, 7], to: [2.4, 1.7, 6], look: [0, 1.5, 1], fov: 48 }, pose: { russel: 'wave' }, lines: [['Russel', 'Hello gass! Hop on, hop on! Mind the blades.'], ['Brother Amen', 'I have flown with angels. This is louder.']] },
        { dur: 4, cam: { from: [-1.2, 1.7, 3.6], look: 'russel', fov: 38 }, pose: { russel: 'point' }, lines: [['Russel', 'The fortress came down on the beach. If Dane survived, he\'s still in there somewhere.'], ['Russel', 'Let\'s go and have a look.']] },
        { dur: 3, title: 'THE CRASH SITE', sub: 'Halcyon Beach', cam: { from: [4, 3, 9], to: [6, 12, 16], look: [0, 3, 0], fov: 55 } }
      ] };
  },
  // ----- where things are on the beach -----
  beachAxes() { const c = this.crash, along = { x: Math.sin(c.h), z: Math.cos(c.h) }; const inland = Math.abs(c.h) < 0.1 ? { x: -Math.sign(c.x) || 1, z: 0 } : { x: 0, z: -Math.sign(c.z) || 1 }; return { along, inland }; },
  stagePoint() {   // on the sand, past the end of the wreck, on the side nearer the middle of the map
    const c = this.crash, { along } = this.beachAxes(), s1 = { x: c.x + along.x * 105, z: c.z + along.z * 105 }, s2 = { x: c.x - along.x * 105, z: c.z - along.z * 105 };
    return Math.hypot(s1.x, s1.z) < Math.hypot(s2.x, s2.z) ? s1 : s2;
  },
  // ----- the burning wreck: flame and smoke sprites (doesn't use up the game's particle pool) -----
  fxTex(kind) { const k = '_tx' + kind; if (this[k]) return this[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (kind === 'fire') { gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.25, 'rgba(255,190,70,.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,.5)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); }
    else { gr.addColorStop(0, 'rgba(40,38,36,.85)'); gr.addColorStop(0.6, 'rgba(30,28,27,.45)'); gr.addColorStop(1, 'rgba(20,20,20,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (this[k] = new THREE.CanvasTexture(c)); },
  buildWreckFX() {
    if (this.wfx || !this.crash) return; const T = THREE, c = this.crash, { along, inland } = this.beachAxes(), gy = World.groundY(c.x, c.z), grp = new T.Group(); G.scene.add(grp);
    const fireMat = new T.SpriteMaterial({ map: this.fxTex('fire'), blending: T.AdditiveBlending, depthWrite: false, transparent: true }), smokeMat = new T.SpriteMaterial({ map: this.fxTex('smoke'), depthWrite: false, transparent: true });
    const fires = []; for (let i = 0; i < 16; i++) { const a = rand(-52, 52), w = rand(-9, 9), h = i < 11 ? rand(3, 14) : rand(0.5, 2); const x = c.x + along.x * a + inland.x * w, z = c.z + along.z * a + inland.z * w;
      const f = { x, y: gy + h, z, s: i < 11 ? rand(6, 11) : rand(3, 5), ph: rand(0, 9), spr: [] }; for (let k = 0; k < 3; k++) { const sp = new T.Sprite(fireMat.clone()); sp.position.set(x + rand(-1, 1), f.y + k * f.s * 0.3, z + rand(-1, 1)); grp.add(sp); f.spr.push(sp); } fires.push(f); }
    const glow = new T.Mesh(new T.CircleGeometry(70, 32), new T.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(c.x, gy + 0.08, c.z); glow.scale.set(Math.abs(along.x) + 0.45, Math.abs(along.z) + 0.45, 1); grp.add(glow);
    const smoke = []; for (let i = 0; i < 46; i++) { const sp = new T.Sprite(smokeMat.clone()); sp.visible = false; grp.add(sp); smoke.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1 }); }
    // scattered burning wreckage
    const dark = new T.MeshStandardMaterial({ color: 0x23262b, metalness: 0.6, roughness: 0.6 }), scorched = new T.MeshStandardMaterial({ color: 0x4a3a30, metalness: 0.3, roughness: 0.9 });
    for (let i = 0; i < 22; i++) { const a = rand(-75, 75), w = rand(-18, 18), m = new T.Mesh(new T.BoxGeometry(rand(1, 5), rand(0.4, 2), rand(1, 6)), Math.random() < 0.5 ? dark : scorched); m.position.set(c.x + along.x * a + inland.x * w, gy + 0.4, c.z + along.z * a + inland.z * w); m.rotation.set(rand(-0.5, 0.5), rand(0, 6), rand(-0.5, 0.5)); m.castShadow = true; grp.add(m); }
    this.wfx = { grp, fires, smoke, glow, next: 0, t: 0 };
  },
  stepWreckFX(dt) {
    const P = G.player, c = this.crash; if (!c || !P) return; const near = Math.hypot(P.x - c.x, P.z - c.z) < 900;
    if (!this.wfx) { if (near) this.buildWreckFX(); else return; } const W = this.wfx; W.grp.visible = near || !!this._fallDef; if (!W.grp.visible) return; W.t += dt;
    for (const f of W.fires) { const fl = 0.75 + Math.sin(W.t * 9 + f.ph) * 0.12 + Math.sin(W.t * 23 + f.ph * 2) * 0.08 + Math.random() * 0.06;
      f.spr.forEach((sp, k) => { const s = f.s * fl * (1 - k * 0.22); sp.scale.set(s * 0.8, s * (1.1 + k * 0.2), 1); sp.position.y = f.y + k * f.s * 0.32 + Math.sin(W.t * 6 + f.ph + k) * 0.3; sp.material.opacity = 0.85 - k * 0.2; }); }
    W.glow.material.opacity = 0.14 + Math.sin(W.t * 7) * 0.03 + Math.random() * 0.02;
    if ((W.next -= dt) <= 0) { W.next = 0.11; const s = W.smoke.find(q => q.life <= 0); if (s) { const f = W.fires[(Math.random() * 11) | 0]; s.sp.position.set(f.x + rand(-2, 2), f.y + f.s * 0.6, f.z + rand(-2, 2)); s.life = s.max = rand(7, 11); s.vx = rand(-0.6, 0.6) + 1.2; s.vy = rand(5, 8); s.vz = rand(-0.6, 0.6); s.s0 = rand(6, 10); s.sp.visible = true; } }
    for (const s of W.smoke) { if (s.life <= 0) continue; s.life -= dt; const k = 1 - s.life / s.max; s.sp.position.x += s.vx * dt; s.sp.position.y += s.vy * dt * (1 - k * 0.5); s.sp.position.z += s.vz * dt; const sc = s.s0 * (1 + k * 3.2); s.sp.scale.set(sc, sc, 1); s.sp.material.opacity = Math.min(1, k * 6) * (1 - k) * 0.85; if (s.life <= 0) s.sp.visible = false; }
    if (near && Math.random() < dt * 3) try { const f = W.fires[(Math.random() * W.fires.length) | 0]; Effects.emit('spark', f.x, f.y + 2, f.z, rand(-2, 2), rand(4, 9), rand(-2, 2), rand(0.8, 1.6), 0.25, 1, 0.7, 0.3, 0, -3); } catch (e) { }
  },
  // ----- Brother Amen parts the army -----
  buildWalls() {
    this.dropWalls(); const T = THREE, S = this.stage, Tr = this.truckSpot, dx = Tr.x - S.x, dz = Tr.z - S.z, L = Math.hypot(dx, dz) || 1, u = { x: dx / L, z: dz / L }, n = { x: -u.z, z: u.x }; this.lane = { S, u, n, L };
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,240,190,.9)'); gr.addColorStop(0.4, 'rgba(255,225,150,.45)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), grp = new T.Group();
    for (const sd of [1, -1]) { const w = new T.Mesh(new T.PlaneGeometry(L + 10, 9), mat); const mx = S.x + u.x * L / 2 + n.x * 6.5 * sd, mz = S.z + u.z * L / 2 + n.z * 6.5 * sd; w.position.set(mx, World.groundY(mx, mz) + 4.5, mz); w.rotation.y = Math.atan2(u.x, u.z) + Math.PI / 2; grp.add(w); }
    const pillar = new T.Mesh(new T.CylinderGeometry(0.6, 1.4, 60, 16, 1, true), new T.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); grp.add(pillar); this.pillar = pillar;
    G.scene.add(grp); this.walls = { grp, mat, t: 0 };
  },
  dropWalls() { if (this.walls) { G.scene.remove(this.walls.grp); this.walls = null; } },
  side(p) { const { S, u, n } = this.lane, rx = p.x - S.x, rz = p.z - S.z; return { a: rx * u.x + rz * u.z, b: rx * n.x + rz * n.z }; },
  partArmy() {   // the moment: soldiers are flung to both sides and held there
    const { S, u, n } = this.lane; let k = 0;
    for (const g of this.army) { if (!g.alive) continue; const q = this.side(g), sd = q.b === 0 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(q.b); g.held = sd; g.hostile = false; g.state = 'guard'; g.weaponDown = true;
      try { g.knockdown(n.x * sd * rand(9, 14), 3.5, n.z * sd * rand(9, 14), 1.6); } catch (e) { } k++; }
    try { Sound.heavenly && Sound.heavenly(); Sound.explosion(S.x, 1, S.z); } catch (e) { } G.shake = Math.max(G.shake || 0, 1.6);
    for (let i = 0; i < 40; i++) { const a = rand(4, this.lane.L), x = S.x + u.x * a, z = S.z + u.z * a; Effects.emit('spark', x, World.groundY(x, z) + 0.5, z, n.x * rand(-14, 14), rand(1, 4), n.z * rand(-14, 14), 0.8, 0.5, 1, 0.92, 0.6, 1, 0); }
    try { HUD.banner('THE ARMY IS PARTED', 'Go — Brother Amen is holding them back!', '#ffe08a'); } catch (e) { }
    this.wallsUp = true; return k;
  },
  holdArmy(dt) {   // keep the parted soldiers pinned behind the walls of light
    if (!this.lane || !this.wallsUp) return; const { S, u, n, L } = this.lane;
    for (const g of this.army) { if (!g.alive || !g.held) continue; const q = this.side(g); if (q.a > -6 && q.a < L + 6 && Math.abs(q.b) < 9) { const b = g.held * 9; g.x = S.x + u.x * q.a + n.x * b; g.z = S.z + u.z * q.a + n.z * b; }
      g.hostile = false; if (g.state === 'attack') g.state = 'guard'; g.h = Math.atan2(-n.x * g.held, -n.z * g.held); }
    if (this.walls) { const W = this.walls; W.t += dt; W.mat.opacity = Math.min(0.55, W.t * 0.6) * (0.85 + Math.sin(W.t * 4) * 0.15); }
    if (this.pillar && this.amenP) { this.pillar.position.set(this.amenP.x, World.groundY(this.amenP.x, this.amenP.z) + 30, this.amenP.z); this.pillar.material.opacity = Math.min(0.35, (this.walls ? this.walls.t : 0) * 0.4) * (0.8 + Math.sin(G.t * 5) * 0.2); }
    if (Math.random() < dt * 8) { const a = rand(0, L), sd = Math.random() < 0.5 ? 1 : -1, x = S.x + u.x * a + n.x * 6.5 * sd, z = S.z + u.z * a + n.z * 6.5 * sd; try { Effects.emit('spark', x, World.groundY(x, z) + rand(0.5, 6), z, 0, rand(0.5, 2), 0, 1.2, 0.35, 1, 0.9, 0.55, 0, -0.2); } catch (e) { } }
  },
  arriveScene() {
    const s = this.stage, c = this.crash, T = this.truckSpot, h = Math.atan2(T.x - s.x, T.z - s.z), cs = Math.cos(h), sn = Math.sin(h), loc = (x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * cs - dz * sn, dz * cs + dx * sn]; };
    const [wx, wz] = loc(c.x, c.z), [tx, tz] = loc(T.x, T.z);
    return { at: { x: s.x, z: s.z, h }, actors: {
        player: { name: 'You', look: 'player', pos: [0, 0, -1.5], h: 0 }, russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1.6, 0, -2.6], h: 0 }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [1.2, 0, -0.2], h: 0 } },
      shots: [
        { dur: 5, cam: { from: [-4, 2.4, -6], to: [-3, 2.2, -5], look: [wx, 8, wz], fov: 50 }, lines: [['Russel', 'Look at it… the whole fortress, burning on the sand.'], ['Brother Amen', 'Pride falls hardest from the highest place.']] },
        { dur: 5, cam: { from: [0, 3.2, 1], to: [0, 3.2, 3], look: [tx, 1.5, tz], fov: 34 }, lines: [['Russel', 'THERE! They\'re putting him in that armoured truck — and there\'s a whole ARMY in the way!'], ['Brother Amen', 'Then I shall make a way where there is none.']] },
        { dur: 5, flash: true, sound: 'choir', cam: { from: [2.8, 1.5, -1.6], to: [2.3, 1.6, -1.1], look: 'amen', fov: 40 }, pose: { amen: 'up' }, lines: [['Brother Amen', 'In the name of all that is holy… PART!']] },
        { dur: 4, cam: { from: [-1.2, 1.8, -3.6], look: 'player', fov: 40 }, pose: { russel: 'point', amen: 'up' }, lines: [['Russel', 'He\'s holding them back! GO, gass — straight down the middle and get Dane!']] }
      ] };
  },
  spawnSoldiers(at, n, r) {
    const out = [], P = G.player;
    for (let i = 0; i < n; i++) { let x = at.x, z = at.z; for (let k = 0; k < 15; k++) { x = at.x + rand(-r, r); z = at.z + rand(-r, r); if (Math.hypot(x - P.x, z - P.z) > 12 && !World.collideCircle(x, z, 0.5, 0).hit) break; }
      try { const p = Peds.add(new Ped({ type: 'gang', look: SOLDIER_LOOK(), weapon: Math.random() < 0.7 ? 'ar' : 'pistol', x, z, state: 'attack', hostile: true, mission: true, hp: 110, aggroR: 90, acc: 0.3 })); p.armyMan = true; out.push(p); this.guards.push(p); } catch (e) { } }
    return out;
  },
  ally(look, x, z, monk) { const p = Peds.add(new Ped({ type: 'friend', look, x, z, state: 'guard', hostile: false, mission: true, invuln: true })); p.noKnock = true; if (monk) try { PhonkWar.monkify(p.H); } catch (e) { } return p; },
  crucifix(power) {   // Brother Amen's crucifix: a holy blast that flattens soldiers around him (and in front of him)
    const A = this.amenP; if (!A || !A.alive) return; const gy = World.groundY(A.x, A.z); let n = 0;
    try { Sound.heavenly && Sound.heavenly(); Effects.fireball && 0; } catch (e) { }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; Effects.emit('spark', A.x + Math.cos(a) * 2, gy + 1.4, A.z + Math.sin(a) * 2, Math.cos(a) * 22, rand(0, 2), Math.sin(a) * 22, 0.7, 0.6, 1, 0.92, 0.55, 1, 0); }
    for (const g of this.guards) { if (!g.alive || g.held) continue; const d = Math.hypot(g.x - A.x, g.z - A.z); if (d < power) { n++; try { g.hit(9999, A.x, A.z, 'npc', { knock: 9, up: 3 }); } catch (e) { } } }
    return n;
  },
  setupSite() {   // where the truck waits and the army stands, before the scene
    const s = this.stage, { inland, along } = this.beachAxes(); let ln = null;
    for (let k = 0; k < 20 && !ln; k++) ln = World.randomLane(s.x + inland.x * 60, s.z + inland.z * 60, 0, 40 + k * 6);
    if (!ln) ln = World.randomLane(s.x, s.z, 30, 160); this.lnT = ln; this.truckSpot = { x: ln.x, z: ln.z };
    this.clearArmy(); this.army = [];
    try { const v = Vehicles.add(new Car('apc', ln.x, ln.z, ln.h, 0x4a5235)); v.mission = true; v.driver = 'npc'; v.driverLook = SOLDIER_LOOK(); v.maxHp *= 2.2; v.hp = v.maxHp; v.handbrake = true; v.daneTruck = true; this.truck = v; } catch (e) { this.truck = null; }
    // the army: a block of soldiers filling the way between you and the truck
    const S = s, dx = ln.x - S.x, dz = ln.z - S.z, L = Math.hypot(dx, dz) || 1, u = { x: dx / L, z: dz / L }, n = { x: -u.z, z: u.x };
    for (let r = 0; r < 6; r++) for (let c2 = 0; c2 < 4; c2++) { const a = 14 + r * Math.max(4, (L - 22) / 6), b = (c2 - 1.5) * 3.2 + rand(-0.6, 0.6), x = S.x + u.x * a + n.x * b, z = S.z + u.z * a + n.z * b;
      try { const p = Peds.add(new Ped({ type: 'gang', look: SOLDIER_LOOK(), weapon: 'ar', x, z, h: Math.atan2(-u.x, -u.z), state: 'guard', hostile: false, mission: true, hp: 110, aggroR: 90, acc: 0.3 })); p.armyMan = true; this.army.push(p); this.guards.push(p); } catch (e) { } }
    this.buildWalls();
  },
  startConvoy(first) {
    if (!first) this.setupSite();
    if (!this.russP || !this.russP.alive) this.russP = this.ally(RUSSEL_LOOK, this.stage.x - 1.6, this.stage.z - 1.6); if (!this.amenP || !this.amenP.alive) this.amenP = this.ally(PhonkWar.amenLook(), this.stage.x + 1.4, this.stage.z - 0.4, true);
    this.partArmy(); this.state = 'convoy'; this.amenT = 6; this.farT = 0; this.truckGo = false; this.goT = 0; this.chaseT = 0;
    // a few escorts at the far end are still in the fight
    this.spawnSoldiers({ x: this.truckSpot.x, z: this.truckSpot.z }, 4, 8);
    this.obj('Run down the path Brother Amen opened and <b>stop Dane\'s armoured truck</b>.');
  },
  // ================= the government helicopter snatches the truck =================
  hookTruck() {
    const v = this.truck; if (!v || this.hooked) return; this.hooked = true; this.state = 'scene'; this.obj(null);
    try { if (v.ai) { v.ai.dead = true; v.ai = null; } const i = Vehicles.list.indexOf(v); if (i >= 0) Vehicles.list.splice(i, 1); } catch (e) { }   // the truck stops being a car: it's cargo now
    this.cargo = { mesh: v.mesh, x: v.x, y: v.y || World.groundY(v.x, v.z), z: v.z, h: v.h }; this.truck = null;
    const G2 = Air.buildHeli({ top: 0x0d0f12, bottom: 0x24272c, stripe: 0xb8892a, text: 'GOVERNMENT', textColor: '#d4af37', police: false }); G2.mesh.scale.setScalar(1.7); G2.beam.visible = false;
    const c = this.cargo; this.gov = Object.assign(G2, { x: c.x - 160, y: c.y + 90, z: c.z - 120, h: 0, hp: 900, vx: 0, vz: 0, fireT: 3, burst: 0, burstT: 0, path: 0 });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.7 })); cable.visible = false; G.scene.add(cable); this.cable2 = cable;
    const P = G.player, h = Math.atan2(P.x - c.x, P.z - c.z);
    const def = { at: { x: c.x, z: c.z, h }, actors: {}, shots: [
      { dur: 3.5, cam: { from: [6, 2, 16], to: [5, 2.5, 13], look: [0, 1.5, 0], fov: 50 }, lines: [['Russel (radio)', 'You\'ve got him, gass! You\'ve got hi— what\'s THAT?']] },
      { dur: 4, cam: { from: [10, 3, 18], to: [8, 6, 16], look: [0, 18, 0], fov: 55 }, lines: [['Pilot (radio)', 'Government extraction. Package secured. Lifting the President NOW.']] },
      { dur: 4.5, cam: { from: [20, 8, 30], to: [30, 25, 45], look: [0, 30, 0], fov: 55 }, title: 'EXTRACTION', sub: 'Dane\'s government friends just took him' }
    ] };
    this._hookDef = def; SCENES.skyHook = def; this._hk = { x: c.x, y: c.y, z: c.z };
    this.play(def, () => { this._hookDef = null; this.startAirChase(); });
  },
  animHook(S) {   // heli swoops in, drops the cable, hooks the truck and climbs away
    const g = this.gov, c = this._hk; if (!g || !c) return; const t = S.shot === 0 ? Math.min(1, S.t / 4.1) * 0.4 : S.shot === 1 ? 0.4 + Math.min(1, S.t / 4) * 0.35 : 0.75 + Math.min(1, S.t / 4.5) * 0.25;
    const over = { x: c.x, y: c.y + 16, z: c.z };
    if (t < 0.4) { const k = t / 0.4, e = 1 - (1 - k) * (1 - k); g.x = lerp(c.x - 160, over.x, e); g.z = lerp(c.z - 120, over.z, e); g.y = lerp(c.y + 90, over.y, e); g.h = Math.atan2(over.x - (c.x - 160), over.z - (c.z - 120)); }
    else if (t < 0.6) { g.x = over.x; g.z = over.z; g.y = over.y; }
    else { const k = (t - 0.6) / 0.4; g.y = over.y + k * k * 70; g.x = over.x + k * k * 60; g.z = over.z + k * k * 40; this.liftCargo(); }
    this.syncGov(); this.cable2.visible = t > 0.45;
  },
  liftCargo() { const g = this.gov, c = this.cargo; if (!g || !c) return; c.x = g.x; c.z = g.z; c.y = g.y - 14; c.h = g.h; try { c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.set(0, c.h, 0); } catch (e) { } },
  syncGov() { const g = this.gov; if (!g) return; g.rotor.rotation.y += 0.6; g.tr.rotation.x += 0.8; g.mesh.position.set(g.x, g.y, g.z); g.mesh.rotation.set(g.pitch || 0, g.h, g.roll || 0, 'YXZ');
    const cb = this.cable2; if (cb && this.cargo) { const top = g.y - 1.6, bot = (this.lifting === false ? this.cargo.y : Math.min(this.cargo.y + 3, top - 0.5)); cb.position.set(g.x, (top + bot) / 2, g.z); cb.scale.set(1, Math.max(0.1, top - bot), 1); } },
  // ================= air chase: you ride in Amen Air and shoot the government heli down =================
  startAirChase() {
    const P = G.player, g = this.gov; if (P.inCar) try { Player.exitCar(true); } catch (e) { }
    if (!this.heli) { const H = Air.buildHeli({ top: 0x6b3f1d, bottom: 0xf4efe4, stripe: 0xd4af37, text: 'AMEN AIR', textColor: '#b8892a', police: false }); H.beam.visible = false; this.heli = Object.assign(H, { x: g.x - 60, y: g.y + 8, z: g.z - 40, h: g.h }); }
    this.clearArmy(); for (const a of [this.russP, this.amenP]) { try { if (a) { a.alive = false; a.remove(); const i = Peds.list.indexOf(a); if (i >= 0) Peds.list.splice(i, 1); } } catch (e) { } } this.russP = this.amenP = null; if (this.pillar) this.pillar = null;
    this.gov.label = 'GOVERNMENT HELICOPTER DOWN'; this.gov.hp = this.gov.hp > 0 ? this.gov.hp : 900;
    this.heli.land = null; this.riding = true; this.state = 'airChase'; this.part = 2; this.save();
    try { HUD.banner('AIR CHASE', 'Shoot down the government helicopter!', '#ffe08a'); } catch (e) { }
    this.radio('Hello gass! In you get — we\'re going after him! Shoot that chopper out of the sky!', 6);
    setTimeout(() => this.say('Brother Amen', 'Steady hands. Aim for the engine.', 4), 6500);
    this.obj('Shoot down the <b>government helicopter</b>.'); this.bar(true); const n = document.querySelector('#bossbar .bn'); if (n) n.textContent = 'GOVERNMENT HELICOPTER';
  },
  govPath(dt) {   // big loop around the city, low enough to see
    const g = this.gov; g.path += dt * 0.055; const R = 380, tx = Math.cos(g.path) * R, tz = -60 + Math.sin(g.path) * R, ty = 75 + Math.sin(g.path * 3) * 12;
    const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(32, d); g.vx += (dx / d * sp - g.vx) * Math.min(1, dt * 0.8); g.vz += (dz / d * sp - g.vz) * Math.min(1, dt * 0.8);
    g.x += g.vx * dt; g.z += g.vz * dt; g.y += (ty - g.y) * Math.min(1, dt * 0.6); g.h = Math.atan2(g.vx, g.vz); g.pitch = 0.12; g.roll = 0;
  },
  rideHeli(dt) {   // Amen Air flies alongside; you sit in the open door
    const H = this.heli, g = this.gov, P = G.player; if (!H || !g) return;
    const fx = Math.sin(g.h), fz = Math.cos(g.h), sx = fz, sz = -fx, tx = g.x - fx * 32 + sx * 26, tz = g.z - fz * 32 + sz * 26, ty = g.y + 6;
    H.x += (tx - H.x) * Math.min(1, dt * 1.6); H.z += (tz - H.z) * Math.min(1, dt * 1.6); H.y += (ty - H.y) * Math.min(1, dt * 1.6);
    let dh = Math.atan2(g.x - H.x, g.z - H.z) - H.h; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283; H.h += dh * Math.min(1, dt * 2);
    H.rotor.rotation.y += dt * 38; H.tr.rotation.x += dt * 50; H.mesh.position.set(H.x, H.y, H.z); H.mesh.rotation.set(0, H.h, 0);
    // you, in the door on the side facing the target
    const s = Math.sign((g.x - H.x) * Math.cos(H.h) - (g.z - H.z) * Math.sin(H.h)) || 1; P.x = H.x + Math.cos(H.h) * 1.5 * s; P.z = H.z - Math.sin(H.h) * 1.5 * s; P.y = H.y - 0.9; P.vy = 0; try { Player.grounded = true; } catch (e) { }
  },
  govShoot(dt) {   // the government door gunner shoots back
    const g = this.gov; if (!g || this.quiet2()) return;
    if (g.burst > 0) { if ((g.burstT -= dt) <= 0) { g.burst--; g.burstT = 0.11; try { Air.shootAt(g.x, g.y - 1.5, g.z, 0.22, 5); Sound.shot(WPN.smg || WPN.pistol, g.x, g.y, g.z); } catch (e) { } } }
    else if ((g.fireT -= dt) <= 0) { g.fireT = rand(2.6, 3.6); g.burst = 6; }
  },
  quiet2() { return (typeof Scene !== 'undefined' && Scene.active) || !G.player.alive; },
  govDown() {   // shot down: Dane bails out with a parachute and lands somewhere below
    this.state = 'scene'; this.riding = false; this.bar(false); this.obj(null); this.calm();
    const g = this.gov, gy = World.groundY(g.x, g.z); let land = { x: g.x + Math.sin(g.h) * 40, z: g.z + Math.cos(g.h) * 40 };
    for (let r = 0; r < 60; r += 5) { let ok = false; for (let k = 0; k < 8; k++) { const x = land.x + Math.cos(k * 0.785) * r, z = land.z + Math.sin(k * 0.785) * r; try { if (!World.collideCircle(x, z, 3, 0).hit && !World.inWater(x, z)) { land = { x, z }; ok = true; break; } } catch (e) { ok = true; break; } } if (ok) break; }
    { const a = this.arenaSpot(); land = { x: a.x + 6, z: a.z + 22 }; } this.noGus(); this.landing = land; this.save();   // he comes down on the open airfield
    // the parachuting President (a real figure, animated by the scene)
    const T = THREE, grp = new T.Group(), body = makeHuman(DANE_LOOK()); try { this.tie(body); } catch (e) { } body.root.scale.set(1.02, 1.06, 1.02); grp.add(body.root);
    const cm = new T.MeshStandardMaterial({ color: 0x7d1d2c, roughness: 0.7, side: T.DoubleSide }), canopy = new T.Mesh(new T.SphereGeometry(4, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cm); canopy.scale.set(1, 0.55, 0.8); canopy.position.y = 7.5; grp.add(canopy);
    const stripe = new T.Mesh(new T.SphereGeometry(4.02, 20, 10, 0, Math.PI * 2, Math.PI * 0.18, Math.PI * 0.08), new T.MeshStandardMaterial({ color: 0xd4af37, side: T.DoubleSide })); stripe.scale.copy(canopy.scale); stripe.position.copy(canopy.position); grp.add(stripe);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = Math.cos(a) * 3.3, z = Math.sin(a) * 2.6, len = Math.hypot(x, 5.4, z); const l = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, len, 4), new T.MeshBasicMaterial({ color: 0x222222 })); l.position.set(x / 2, 2.1 + 5.4 / 2 - 0.3, z / 2); l.lookAt(x, 7.2, z); l.rotateX(Math.PI / 2); grp.add(l); }
    grp.visible = false; G.scene.add(grp); const gl = World.groundY(land.x, land.z); this.chute = { grp, body, from: { x: land.x + 28, y: gl + 85, z: land.z + 18 } };   // he bails out right above where he lands
    const P = G.player, h = Math.atan2(g.x - land.x, g.z - land.z);
    const def = { at: { x: land.x, z: land.z, h }, actors: {
        dane: { name: 'President Dane', look: DANE_LOOK(), pos: [0, 0, 0], h: 'player', show: false }, player: { name: 'You', look: 'player', pos: [0, 0, 5], h: 'dane', show: false },
        russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-1.8, 0, 5.6], h: 'dane', show: false }, amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [1.6, 0, 5.4], h: 'dane', show: false } },
      shots: [
        { dur: 3.5, sound: 'boom', cam: { from: [30, 20, 40], to: [26, 24, 34], look: [0, 50, -20], fov: 55 }, lines: [['Russel', 'GOT HIM! The chopper\'s going down!']] },
        { dur: 4.5, cam: { from: [14, 6, 22], to: [10, 4, 16], look: [0, 25, 0], fov: 50 }, lines: [['Brother Amen', 'Look — a parachute. Of course he has a parachute.']] },
        { dur: 4, set: { player: { show: true }, russel: { show: true }, amen: { show: true } }, cam: { from: [-6, 2, 10], to: [-4, 1.8, 8], look: [0, 4, 0], fov: 45 }, lines: [['Russel', 'He\'s landing! Get him, gass!']] },
        { dur: 4.5, set: { dane: { show: true } }, cam: { from: [0.25, 1.75, 1.1], to: [0.2, 1.72, 0.9], look: [0, 1.72, 0], fov: 30 }, lines: [['President Dane', 'Heh… heh heh heh.']] },
        { dur: 5, cam: { from: [2.6, 1.7, 7.4], look: 'amen', fov: 36 }, lines: [['Brother Amen', 'That smile… I have seen that smile before. The night of the storm, at the monastery.'], ['Russel', 'Teacher… what are you saying?']] },
        { dur: 6.5, cam: { from: [-1.2, 1.7, 7.6], look: 'amen', fov: 34 }, lines: [['Brother Amen', 'Years ago, something came for Dane. A demon. It crept in while he slept and took hold of him.'], ['Brother Amen', 'I prayed over him for forty days and forty nights. I could not drive it out. I could not save him.']] },
        { dur: 5, cam: { from: [0.3, 1.75, 1.3], look: [0, 1.72, 0], fov: 28 }, lines: [['President Dane', 'Took you long enough, Teacher. The boy you knew is long gone.'], ['President Dane', 'Now… let\'s finish what we started.']] },
      ] };
    this._chuteDef = def; SCENES.skyChute = def;
    // the government heli goes down in flames
    g.x = land.x + 40; g.z = land.z + 26; g.y = Math.max(g.y, World.groundY(land.x, land.z) + 95); g.dead = true; g.fallV = 0; try { Effects.fireball(g.x, g.y, g.z, 5); } catch (e) { }
    this.play(def, () => { this._chuteDef = null; this.afterReveal(); });
    try { const A = Scene.active && Scene.active.actors && Scene.active.actors.dane; if (A && A.H) { this.daneHead(A.H, true); this.tie2 = 1; } } catch (e) { }
  },
  animChute(S, dt) {
    const c = this.chute, L = this.landing; if (!c || !L) return; const gy = World.groundY(L.x, L.z);
    const t = S.shot === 0 ? Math.min(1, S.t / 3.4) * 0.2 : S.shot === 1 ? 0.2 + Math.min(1, S.t / 4.8) * 0.55 : S.shot === 2 ? 0.75 + Math.min(1, S.t / 3) * 0.25 : 1;
    if (t < 1) { c.grp.visible = true; const k = t; const pos = new THREE.Vector3(lerp(c.from.x, L.x, k), lerp(c.from.y, gy, k * (2 - k)), lerp(c.from.z, L.z, k)); c.grp.position.copy(pos); c.grp.rotation.y = Math.sin(t * 9) * 0.3; c.grp.rotation.z = Math.sin(t * 5) * 0.08;
      try { this.pose(c.body, 'up', t); } catch (e) { }
      // keep the camera on him all the way down
      const look = pos.clone().add(new THREE.Vector3(0, 4, 0)), side = new THREE.Vector3(L.x - c.from.x, 0, L.z - c.from.z).normalize(), perp = new THREE.Vector3(-side.z, 0, side.x);
      if (S.shot === 0) this.camAt(look.clone().add(perp.clone().multiplyScalar(24)).add(new THREE.Vector3(0, 2, 0)), look, 50);
      else if (S.shot === 1) this.camAt(look.clone().add(perp.clone().multiplyScalar(16 - S.t * 1.5)).add(side.clone().multiplyScalar(-6)).add(new THREE.Vector3(0, -3, 0)), look, 48);
      else this.camAt(new THREE.Vector3(L.x, gy + 1.7, L.z).add(perp.clone().multiplyScalar(14)).add(side.clone().multiplyScalar(8)), look, 55); }
    else c.grp.visible = false;
    const g = this.gov; if (g && g.dead) { g.fallV = (g.fallV || 0) + 16 * dt; g.y -= g.fallV * dt; g.h += dt * 5; try { Effects.smoke(g.x, g.y, g.z, 1.2, 2); Effects.emit('fire', g.x, g.y, g.z, 0, 1, 0, 0.3, 1.8, 1, 0.5, 0.15); } catch (e) { }
      const gg = World.groundY(g.x, g.z); if (g.y < gg + 1) { try { Combat.explode(g.x, gg + 1, g.z, 10, 0, 'npc'); Debris.burst(g.x, gg + 1, g.z, 30, [0x0d0f12, 0x24272c, 0xb8892a], 14, 0.35); } catch (e) { } G.scene.remove(g.mesh); if (this.cargo) { try { G.scene.remove(this.cargo.mesh); } catch (e) { } this.cargo = null; } if (this.cable2) { G.scene.remove(this.cable2); this.cable2 = null; } this.gov = null; }
      else { this.syncGov(); if (this.cargo) this.liftCargo(); } }
  },
  // ================= the final battle: Brother Amen vs the demon in Dane =================
  noGus() { try { if (Scene.seen && !Scene.seen.airport) { Scene.seen.airport = 1; Save.save && Save.save('story', true); } } catch (e) { } },   // Captain Gus's first-visit airport intro must not barge into the finale
  arenaSpot() {   // the open airfield south of the runway: no big buildings anywhere near the fight
    try { if (typeof AIR !== 'undefined' && typeof RUNWAY !== 'undefined') { const base = { x: AIR.x0 + (AIR.x1 - AIR.x0) * 0.25, z: (RUNWAY.z - RUNWAY.w / 2 + AIR.z0) / 2 };
      for (let r = 0; r < 60; r += 6) for (let k = 0; k < 8; k++) { const x = base.x + Math.cos(k * 0.785) * r, z = base.z + Math.sin(k * 0.785) * r; if (!World.collideCircle(x, z, 20, 0).hit) return { x, z }; } return base; } } catch (e) { }
    return this.openSpot(this.landing || G.player);
  },
  openSpot(near) {   // an open place for the fight: a park (or the beach) with nothing tall close by
    const ok = (x, z, r) => { try { if (World.collideCircle(x, z, r, 0).hit) return false; if (World.inWater && World.inWater(x, z)) return false; } catch (e) { } return true; };
    const parks = (World.blocks || []).filter(b => b.zone === 'park').map(b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, r: Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 })).filter(p => Math.hypot(p.x, p.z) > 130 && ok(p.x, p.z, 10));
    parks.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
    if (parks.length) return { x: parks[0].x, z: parks[0].z };
    for (let r = 0; r < 300; r += 10) for (let k = 0; k < 12; k++) { const x = near.x + Math.cos(k * 0.52) * r, z = near.z + Math.sin(k * 0.52) * r; if (ok(x, z, 22)) return { x, z }; }
    return { x: near.x, z: near.z };
  },
  battleDef() {
    const L = this.arena, gy = World.groundY(L.x, L.z), H = 40 + gy, y = (v) => v + gy; this.battleH = 0; this.bGY = gy; this.bH = H;
    const D = this.BT = { rise: 0, dane: 4, beam: 7.5, barrage: 12.5, rain: 17.5, vortex: 22.5, dash: 27.5, up: 33, hell: 35.5, cross: 39.5, clash: 42.5, dive: 46, hit: 47.8 };
    const shots = [
      { dur: 4, cam: { from: [-26, y(3), 26], to: [-24, y(26), 22], look: [-16, y(20), 0], fov: 55 }, sound: 'choir', lines: [['Brother Amen', 'Stand behind me, child. This one is mine.']] },
      { dur: 3.5, cam: { from: [26, y(30), 22], to: [24, H - 2, 18], look: [16, H, 0], fov: 52 }, lines: [['President Dane', 'Forty days, old man. You couldn\'t save me then.']] },
      { dur: 5, cam: { from: [0, H + 8, 46], to: [-8, H + 5, 42], look: [0, H + 1, 0], fov: 55 }, lines: [['Brother Amen', 'I could not save you then. I can free you now.']] },
      { dur: 5, cam: { from: [34, H + 8, 26], to: [20, H + 3, 36], look: [0, H, 0], fov: 58 }, lines: [['President Dane', 'Then BLEED for it!']] },
      { dur: 5, cam: { from: [-10, H + 34, 30], to: [8, H + 30, 32], look: [6, H, 0], fov: 58 }, lines: [['Brother Amen', 'Light of heaven, fall!']] },
      { dur: 5, cam: { from: [-38, H - 4, -18], to: [-20, H + 8, -38], look: [0, H, 0], fov: 58 }, lines: [['Russel (Amen Air)', 'GO ON, TEACHER!!']] },
      { dur: 5.5, cam: { from: [0, H + 4, 44], to: [12, H + 9, 40], look: [0, H + 1, 0], fov: 55 }, lines: [['President Dane', 'RAAAAGH!']] },
      { dur: 2.5, cam: { from: [-6, y(4), 40], to: [-4, y(6), 44], look: [0, H + 30, 0], fov: 62 }, lines: [['President Dane', 'Running back to the sky, old man?']] },
      { dur: 4, sound: 'boom', title: 'WRATH OF HELL', cam: { from: [40, y(6), 30], to: [36, y(10), 34], look: [16, y(20), 0], fov: 62 }, lines: [['President Dane', 'Then let HELL come up to meet you!']] },
      { dur: 3, flash: true, sound: 'choir', title: 'WRATH OF THE HEAVENS', cam: { from: [0, y(20), 70], look: [16, H + 100, 0], fov: 62 }, lines: [['Brother Amen', 'HEAVEN… LEND ME YOUR LIGHT!']] },
      { dur: 3.5, cam: { from: [16, y(30), 80], look: [16, y(40), 0], fov: 62 }, lines: [['Brother Amen', 'You… will… be… FREE!'], ['Russel (Amen Air)', 'TEACHER!!']] },
      { dur: 1.8, sound: 'choir', title: 'BROTHER AMEN\'S BLESSING', cam: { from: [50, y(16), 30], to: [46, y(12), 26], look: [16, y(30), 0], fov: 62 } },
      { dur: 4, flash: true, sound: 'boom', cam: { from: [16, y(95), 1], to: [16, y(110), 1], look: [16, y(0), 0], fov: 60 } },
      { dur: 5.5, cam: { from: [23, y(2.2), 9], to: [20, y(2), 7], look: [16, y(1.4), 0], fov: 42 }, lines: [['Brother Amen', 'Rest now, Dane. You are free.'], ['Russel', 'Teacher… you did it. You actually did it.']] },
      { dur: 5, title: 'CHAPTER COMPLETE', sub: 'The Sky Fortress · the demon is gone', cam: { from: [36, y(30), 30], to: [42, y(55), 38], look: [16, y(0), 0], fov: 55 } }
    ];
    for (const sh of shots) if (sh.lines) { sh.say = sh.lines; delete sh.lines; }   // dialogue is shown by the battle itself, so every shot lasts exactly its dur and the moves stay in sync
    const len = (sh) => sh.dur;
    let acc = 0; this.blen = shots.map(len); this.bt = shots.map((sh, i) => { const a = acc; acc += this.blen[i]; return a; });
    const b = this.bt; Object.assign(D, { rise: b[0], dane: b[1], beam: b[2], barrage: b[3], rain: b[4], vortex: b[5], dash: b[6], up: b[7], hell: b[8], cross: b[9], clash: b[10], dive: b[11], hit: b[12] });   // the moves follow the shots exactly
    return { at: { x: L.x, z: L.z, h: this.battleH }, actors: {}, shots };
  },
  bw(lx, y, lz) { const L = this.arena, h = this.battleH, c = Math.cos(h), s = Math.sin(h); return new THREE.Vector3(L.x + lx * c + lz * s, y, L.z - lx * s + lz * c); },
  glowTex(col) { const k = '_gt' + col; if (this[k]) return this[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, col.replace('A', '0.95')); gr.addColorStop(0.5, col.replace('A', '0.35')); gr.addColorStop(1, col.replace('A', '0')); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (this[k] = new THREE.CanvasTexture(c)); },
  buildBattle() {
    const T = THREE, B = { grp: new T.Group(), orbs: [], fx: [], last: 0, flags: {} }; G.scene.add(B.grp); const add = o => { B.grp.add(o); return o; };
    const mb = (col, o) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const spr = (tex, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); m.scale.set(s, s, 1); return add(m); };
    B.gTex = this.glowTex('rgba(255,215,110,A)'); B.rTex = this.glowTex('rgba(255,30,30,A)'); B.wTex = this.glowTex('rgba(255,245,225,A)'); B.mb = mb; B.spr = spr;
    // aura platform
    B.plat = add(new T.Group()); B.plat.add(new T.Mesh(new T.CylinderGeometry(4.2, 4.6, 0.3, 40), mb(0xffd76a, 0.55))); const ring = new T.Mesh(new T.TorusGeometry(4.8, 0.15, 8, 48), mb(0xffe9a8, 0.95)); ring.rotation.x = Math.PI / 2; B.plat.add(ring); B.ring = ring;
    const ring2 = new T.Mesh(new T.TorusGeometry(3.2, 0.08, 6, 40), mb(0xffffff, 0.8)); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.2; B.plat.add(ring2); B.ring2 = ring2;
    const under = new T.Mesh(new T.ConeGeometry(4.5, 16, 32, 1, true), mb(0xffd76a, 0.16)); under.position.y = -8; under.rotation.x = Math.PI; B.plat.add(under);
    // the fighters
    B.amen = makeHuman(PhonkWar.amenLook()); try { PhonkWar.monkify(B.amen); } catch (e) { } add(B.amen.root);
    B.you = makeHuman(Player.look || randomLook()); add(B.you.root);
    B.dane = makeHuman(DANE_LOOK()); try { this.tie(B.dane); this.daneHead(B.dane, true); } catch (e) { } B.dane.root.scale.set(1.02, 1.06, 1.02); add(B.dane.root);
    B.aHalo = spr(B.gTex, 7); B.aCore = spr(B.wTex, 2.5); B.dHalo = spr(B.rTex, 8); B.dCore = spr(B.rTex, 3);
    B.aHand = spr(B.gTex, 1.6); B.dHand = spr(B.rTex, 1.8);
    // beams (core + glow)
    B.beamA = add(new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 1, 10, 1, true), mb(0xffffff, 0.95))); B.beamAg = add(new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 1, 12, 1, true), mb(0xffc94a, 0.45)));
    B.beamD = add(new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 1, 10, 1, true), mb(0xffd0d0, 0.9))); B.beamDg = add(new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 1, 12, 1, true), mb(0xff1a1a, 0.5)));
    B.clash = spr(B.wTex, 6); B.clashG = spr(B.gTex, 12); B.clashR = spr(B.rTex, 12);
    // Amen's shield and pillar, Dane's vortex
    B.shield = add(new T.Mesh(new T.SphereGeometry(2.6, 24, 16), mb(0xffe08a, 0.0))); B.pillar = add(new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 120, 24, 1, true), mb(0xffe9a8, 0)));
    B.vortex = add(new T.Group()); for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.TorusGeometry(3 + i * 1.6, 0.16, 6, 40), mb(i % 2 ? 0x2a0000 : 0xff1a1a, 0.6)); r.rotation.x = Math.PI / 2 + rand(-0.4, 0.4); r.rotation.y = rand(0, 3); B.vortex.add(r); } B.vortex.visible = false;
    // the aura crucifix
    B.cross = add(new T.Group()); B.cross.add(new T.Mesh(new T.BoxGeometry(2.2, 22, 2.2), mb(0xfff1c0, 0.9))); const arm = new T.Mesh(new T.BoxGeometry(14, 2.2, 2.2), mb(0xfff1c0, 0.9)); arm.position.y = 4; B.cross.add(arm);
    const h1 = new T.Mesh(new T.BoxGeometry(5, 30, 5), mb(0xffc94a, 0.25)); B.cross.add(h1); const h2 = new T.Mesh(new T.BoxGeometry(20, 5, 5), mb(0xffc94a, 0.25)); h2.position.y = 4; B.cross.add(h2);
    B.crossGlow = spr(B.gTex, 40); B.crossGlow.visible = false; B.cross.visible = false;
    // Russel watching from Amen Air
    const H = Air.buildHeli({ top: 0x6b3f1d, bottom: 0xf4efe4, stripe: 0xd4af37, text: 'AMEN AIR', textColor: '#b8892a', police: false }); H.beam.visible = false; B.heli = H;
    this.B = B; return B;
  },
  ray(m, a, b) { const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(m.scale.x || 1, Math.max(0.01, L), m.scale.z || 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); },
  pose(Hm, kind, t) {   // simple arm poses for casting
    const L = Hm.shL, R = Hm.shR, eL = Hm.elL, eR = Hm.elR; if (!L || !R) return; const w = Math.sin(t * 10) * 0.08;
    const set = (o, x, z) => { if (o) { o.rotation.x = x; o.rotation.z = z || 0; } };
    if (kind === 'cast') { set(L, -1.45 + w, 0.15); set(R, -1.45 - w, -0.15); set(eL, -0.15); set(eR, -0.15); }
    else if (kind === 'up') { set(L, -2.9, 0.25); set(R, -2.9, -0.25); set(eL, 0); set(eR, 0); }
    else if (kind === 'claw') { const k = Math.sin(t * 12); set(L, -1.2 + k * 0.9, 0.5); set(R, -1.2 - k * 0.9, -0.5); set(eL, -1.0); set(eR, -1.0); }
    else if (kind === 'brace') { set(L, -1.0, 0.9); set(R, -1.0, -0.9); set(eL, -1.4); set(eR, -1.4); }
    else { set(L, 0.1, 0.12); set(R, 0.1, -0.12); set(eL, -0.2); set(eR, -0.2); }
  },
  shock(p, col, size) { const B = this.B, m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 6, 40), B.mb(col, 0.9)); m.position.copy(p); m.rotation.set(rand(-0.6, 0.6) + Math.PI / 2, rand(-0.6, 0.6), 0); B.grp.add(m); B.fx.push({ m, k: 0, size, kind: 'ring' }); },
  flare(p, tex, s) { const B = this.B, m = B.spr(tex, s); m.position.copy(p); B.fx.push({ m, k: 0, size: s, kind: 'flare' }); },
  camAt(pos, look, fov) { const C = G.camera; C.position.copy(pos); C.lookAt(look); if (fov && Math.abs(C.fov - fov) > 0.1) { C.fov = fov; C.updateProjectionMatrix(); } G.cam = { x: pos.x, y: pos.y, z: pos.z, lx: look.x - pos.x, ly: look.y - pos.y, lz: look.z - pos.z }; },
  animBattle(S, dt) {
    const B = this.B || this.buildBattle(), D = this.BT, gy = this.bGY, H = this.bH, t = this.bt[S.shot] + Math.min(S.t, this.blen[S.shot] || S.t), V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
    // platform
    const rise = Math.min(1, t / 3.2) * (1 - clamp((t - (D.hit + 0.8)) / 3, 0, 1)), e = 1 - (1 - rise) * (1 - rise), pY = gy + 0.2 + (H - 2 - gy) * e;
    B.plat.position.copy(this.bw(-16, pY, 0)); B.ring.rotation.z += dt * 2; B.ring2.rotation.z -= dt * 3; B.plat.visible = t < D.hit + 4;
    // positions
    const dRise = clamp((t - D.dane) / 3.5, 0, 1); let dPos = this.bw(16, gy + (H - 1.6 - gy) * (1 - (1 - dRise) * (1 - dRise)) + Math.sin(t * 2) * 0.35, Math.sin(t * 0.7) * 1.5);
    let aPos = this.bw(-16.5, pY + 0.15 + (t > D.beam ? 0.6 + Math.sin(t * 1.6) * 0.25 : 0), 0.6);
    // the dash clashes: both fly at each other and slam together over and over
    if (t > D.dash && t < D.up) { const p = ((t - D.dash) % 1.1) / 1.1, k = p < 0.45 ? Math.pow(p / 0.45, 2) : 1 - (p - 0.45) / 0.55, mid = aPos.clone().lerp(dPos, 0.5); aPos = aPos.clone().lerp(mid, k * 0.92); dPos = dPos.clone().lerp(mid, k * 0.92);
      const n = Math.floor((t - D.dash) / 1.1); if (p >= 0.45 && B.flags.dash !== n) { B.flags.dash = n; const c = mid.clone().add(V(0, 1.2, 0)); this.shock(c, 0xffe9a8, 14); this.shock(c, 0xff2020, 10); this.flare(c, B.wTex, 14); try { Sound.explosion(c.x, c.y, c.z); } catch (e) { } G.shake = Math.max(G.shake || 0, 0.9); } }
    // vortex knocks Dane back a bit when the lances hit
    if (t > D.rain && t < D.vortex) dPos.add(V(Math.sin(t * 13) * 0.25, 0, 0));
    // the finisher: Dane drops to the ground and calls up hell; Amen climbs high above him and comes down with heaven
    const gHit = this.bw(16, gy, 0); this.gHit = gHit; const topY = gy + 120;
    if (t > D.up && t < D.hell + 0.5) { const k = clamp((t - D.up) / 2.4, 0, 1), e2 = k * k * (3 - 2 * k); dPos = dPos.clone().lerp(gHit.clone().add(V(0, 0.05, 0)), e2); }
    else if (t >= D.hell + 0.5) dPos = gHit.clone().add(V(Math.sin(t * 20) * 0.05, 0.05, 0));
    if (t > D.up) { const k = clamp((t - D.up) / 2.4, 0, 1), e2 = k * k * (3 - 2 * k), from = this.bw(-16.5, pY + 0.15, 0.6); aPos = from.clone().lerp(V(gHit.x, topY, gHit.z), e2); }
    let clashY = null;
    if (t >= D.clash && t < D.dive) { const k = clamp((t - D.clash) / (D.dive - D.clash), 0, 1); aPos = V(gHit.x + Math.sin(t * 30) * 0.15, lerp(topY, topY - 14, k), gHit.z + Math.cos(t * 27) * 0.15); clashY = aPos.y - 6; } /* a struggle in the sky */
    if (t >= D.dive) { const k = clamp((t - D.dive) / (D.hit - D.dive), 0, 1); aPos = V(gHit.x, lerp(topY - 14, gy + 1.5, k * k * k), gHit.z); /* one single smash all the way down */ if (k > 0.75) dPos = gHit.clone().add(V(0, -((k - 0.75) * 4), 0)); if (k >= 1) aPos = gHit.clone(); }
    this.clashY = clashY;
    const dShow = t < D.hit; B.amen.root.position.copy(aPos); B.you.root.position.copy(this.bw(-14.2, pY + 0.15, -1.8)); B.dane.root.position.copy(dShow ? dPos : V(0, -500, 0));
    const face = (o, to) => { o.rotation.y = Math.atan2(to.x - o.position.x, to.z - o.position.z); }; face(B.amen.root, dPos); face(B.you.root, dPos); face(B.dane.root, aPos);
    B.amen.root.rotation.x = (t >= D.dive && t < D.hit) ? 1.4 : 0; B.dane.root.rotation.x = t > D.vortex && t < D.dash ? -0.15 : 0.08;
    // poses
    const move = t < D.beam ? 'rise' : t < D.barrage ? 'beam' : t < D.rain ? 'barrage' : t < D.vortex ? 'rain' : t < D.dash ? 'vortex' : t < D.up ? 'dash' : t < D.hell ? 'finish' : t < D.clash ? 'hell' : 'finish';
    this.pose(B.amen, move === 'rise' ? (t > 1 ? 'up' : 'idle') : move === 'barrage' ? (Math.sin(t * 5) > 0 ? 'cast' : 'brace') : (t >= D.clash && t < D.dive) ? 'cast' : move === 'rain' || move === 'vortex' || move === 'finish' || move === 'hell' ? 'up' : move === 'dash' ? 'brace' : 'cast', t);
    this.pose(B.dane, move === 'barrage' ? 'claw' : move === 'beam' ? 'cast' : move === 'vortex' || move === 'hell' || (t >= D.clash && t < D.dive) ? 'up' : move === 'dash' ? 'brace' : 'claw', t); this.pose(B.you, 'brace', t);
    // glow around them
    const aC = aPos.clone().add(V(0, 1.1, 0)), dC = dPos.clone().add(V(0, 1.1, 0)), pulse = 1 + Math.sin(t * 6) * 0.1;
    B.aHalo.position.copy(aC); B.aHalo.scale.setScalar((t > 1 ? 7 : 3) * pulse * (move === 'finish' ? 1.6 : 1)); B.aCore.position.copy(aC); B.aCore.scale.setScalar(2.6 * pulse);
    B.dHalo.position.copy(dC); B.dHalo.scale.setScalar(8 * (1 + Math.sin(t * 9) * 0.15 + Math.random() * 0.06)); B.dCore.position.copy(dC); B.dHalo.visible = B.dCore.visible = dShow && t > D.dane;
    const hand = (Hm, o) => { const q = V(); try { (Hm.elR || Hm.shR || Hm.root).getWorldPosition(q); } catch (e) { q.copy(o); } return q; };
    B.aHand.position.copy(hand(B.amen, aC)); B.dHand.position.copy(hand(B.dane, dC)); B.aHand.visible = t > 1; B.dHand.visible = dShow && t > D.dane; B.aHand.scale.setScalar(1.6 + Math.random() * 0.6); B.dHand.scale.setScalar(1.8 + Math.random() * 0.7);
    if (dShow && t > D.dane && Math.random() < 0.8) try { Effects.emit('smoke', dPos.x + rand(-1, 1), dPos.y + rand(0, 2), dPos.z + rand(-1, 1), rand(-1, 1), rand(1, 3), rand(-1, 1), 1.5, 1.8, 0.07, 0.01, 0.02, 2, -0.2); Effects.emit('spark', dC.x, dC.y, dC.z, rand(-6, 6), rand(-2, 7), rand(-6, 6), 0.6, 0.45, 1, 0.1, 0.1, 0, 0); } catch (e) { }
    if (t > 1 && Math.random() < 0.5) try { Effects.emit('spark', aC.x + rand(-1, 1), aC.y + rand(-1, 1), aC.z + rand(-1, 1), rand(-1, 1), rand(2, 5), rand(-1, 1), 0.9, 0.4, 1, 0.9, 0.55, 0, 0); } catch (e) { }
    // MOVE 1: beam struggle
    const beams = move === 'beam' || (move === 'vortex' && Math.sin(t * 2) > 0.2); const mid = aC.clone().lerp(dC, 0.5 + Math.sin(t * 1.4) * 0.2).add(V(0, Math.sin(t * 2.3) * 0.5, 0));
    for (const m of [B.beamA, B.beamAg, B.beamD, B.beamDg]) m.visible = beams && dShow; B.clash.visible = B.clashG.visible = B.clashR.visible = beams && dShow;
    if (beams && dShow) { this.ray(B.beamA, B.aHand.position, mid); this.ray(B.beamAg, B.aHand.position, mid); this.ray(B.beamD, B.dHand.position, mid); this.ray(B.beamDg, B.dHand.position, mid);
      const j = () => 0.8 + Math.random() * 0.5; B.beamAg.scale.x = B.beamAg.scale.z = j(); B.beamDg.scale.x = B.beamDg.scale.z = j();
      B.clash.position.copy(mid); B.clash.scale.setScalar(4 + Math.random() * 4); B.clashG.position.copy(mid).add(V(-0.6, 0, 0)); B.clashR.position.copy(mid).add(V(0.6, 0, 0)); B.clashG.scale.setScalar(10 + Math.random() * 4); B.clashR.scale.setScalar(10 + Math.random() * 4);
      if (Math.random() < 0.7) try { Effects.emit('spark', mid.x, mid.y, mid.z, rand(-16, 16), rand(-10, 16), rand(-16, 16), 0.7, 0.55, 1, Math.random() < 0.5 ? 0.85 : 0.15, Math.random() < 0.5 ? 0.4 : 0.1, 0, -4); } catch (e) { }
      if ((B.hum = (B.hum || 0) - dt) <= 0) { B.hum = 0.25; try { Sound.burst(0.3, 140, 2, 0.35, 'bandpass', mid.x, mid.y, mid.z, 0.2); } catch (e) { } } }
    // MOVE 2: barrage — orbs both ways, Dane's red claw slashes, Amen's shield flashes
    if (move === 'barrage' && (B.last -= dt) <= 0) { B.last = rand(0.22, 0.45); const fromA = Math.random() < 0.45; this.orb(fromA, fromA ? B.aHand.position : B.dHand.position, (fromA ? dC : aC).clone().add(V(rand(-2, 2), rand(-1, 2), rand(-2, 2))), fromA ? 'orb' : (Math.random() < 0.5 ? 'claw' : 'orb')); }
    B.shield.position.copy(aC); B.shield.material.opacity = Math.max(0, B.shield.material.opacity - dt * 1.5);
    // MOVE 3: holy rain — golden lances fall on Dane
    if (move === 'rain' && (B.last -= dt) <= 0) { B.last = rand(0.12, 0.25); const from = dC.clone().add(V(rand(-14, 14), rand(30, 45), rand(-14, 14))); this.orb(true, from, dC.clone().add(V(rand(-2.5, 2.5), rand(-1, 1.5), rand(-2.5, 2.5))), 'lance'); }
    // MOVE 4: dark vortex vs pillar of light
    B.vortex.visible = move === 'vortex' && dShow; if (B.vortex.visible) { B.vortex.position.copy(dC); const k = clamp((t - D.vortex) / 2, 0, 1); B.vortex.scale.setScalar(0.4 + k * 1.4); B.vortex.children.forEach((r, i) => { r.rotation.z += dt * (2 + i) * (i % 2 ? -1 : 1); });
      if (Math.random() < 0.9) { const a = rand(0, 6.28), r = rand(6, 12), p = dC.clone().add(V(Math.cos(a) * r, rand(-3, 3), Math.sin(a) * r)); try { Effects.emit('smoke', p.x, p.y, p.z, (dC.x - p.x) * 1.2, (dC.y - p.y), (dC.z - p.z) * 1.2, 0.8, 1.2, 0.12, 0.02, 0.02, -0.5, 0); } catch (e) { } } }
    const pil = move === 'vortex'; B.pillar.position.copy(aPos).add(V(0, 60, 0)); B.pillar.material.opacity += ((pil ? 0.35 : 0) - B.pillar.material.opacity) * Math.min(1, dt * 3); B.pillar.scale.x = B.pillar.scale.z = 1 + Math.sin(t * 7) * 0.1;
    // orbs / lances / claws in flight
    for (let i = B.orbs.length - 1; i >= 0; i--) { const q = B.orbs[i]; q.k += dt * q.sp; const p = q.a.clone().lerp(q.b, Math.min(1, q.k)); if (q.kind !== 'lance') p.y += Math.sin(Math.min(1, q.k) * Math.PI) * q.arc; q.o.position.copy(p); if (q.g) q.g.position.copy(p);
      if (q.kind === 'claw') q.o.rotation.z += dt * 14; if (q.kind === 'lance') q.o.quaternion.setFromUnitVectors(up, q.b.clone().sub(q.a).normalize());
      if (q.k >= 1) { if (q.kind === 'orb' && !q.fromA || q.kind === 'claw') { B.shield.material.opacity = 0.6; this.shock(p, 0xffe9a8, 5); } else this.shock(p, 0xff3030, 4);
        this.flare(p, q.fromA ? B.gTex : B.rTex, q.kind === 'lance' ? 7 : 9); try { Effects.fireball(p.x, p.y, p.z, q.kind === 'lance' ? 1.4 : 2.2); if (Math.random() < 0.6) Sound.explosion(p.x, p.y, p.z); } catch (e) { } G.shake = Math.max(G.shake || 0, 0.4);
        B.grp.remove(q.o); if (q.g) B.grp.remove(q.g); B.orbs.splice(i, 1); } }
    // shockwave rings and flares fade out
    for (let i = B.fx.length - 1; i >= 0; i--) { const f = B.fx[i]; f.k += dt * (f.kind === 'ring' ? 1.8 : 3); if (f.kind === 'ring') { const s = 1 + f.k * f.size; f.m.scale.set(s, s, s); } else f.m.scale.setScalar(f.size * (1 + f.k)); f.m.material.opacity = Math.max(0, 1 - f.k); if (f.k >= 1) { B.grp.remove(f.m); B.fx.splice(i, 1); } }
    // the crucifix of aura
    B.cross.visible = t > D.cross && t < D.hit + 0.15; B.crossGlow.visible = B.cross.visible;
    if (B.cross.visible) { const k = clamp((t - D.cross) / 1.8, 0, 1), dk = clamp((t - D.dive) / (D.hit - D.dive), 0, 1); B.cross.rotation.order = 'YXZ'; B.cross.rotation.y = this.battleH + Math.PI / 2; B.cross.rotation.x = -Math.PI / 2 * Math.min(1, Math.pow(dk, 0.7) * 1.25);
      B.cross.position.copy(aPos).add(V(0, t >= D.hit ? 0.6 : 0, 0)); B.cross.scale.setScalar((0.2 + k * 1.7) * (1 + Math.sin(t * 8) * 0.02)); B.crossGlow.position.copy(aPos); B.crossGlow.scale.setScalar(55 * k * (1 + Math.sin(t * 6) * 0.08));
      if (Math.random() < 0.95) try { Effects.emit('spark', aPos.x + rand(-12, 12), aPos.y + rand(-12, 12), aPos.z + rand(-3, 3), rand(-2, 2), rand(-3, 6), rand(-2, 2), 1, 0.8, 1, 0.92, 0.6, 0, 0); } catch (e) { } }
    this.wrath(B, t, dt, D, gy, aPos, dPos);
    // the impact
    if (t >= D.hit && !B.hit) { B.hit = true; const g = this.bw(16, gy, 0);
      for (let i = 0; i < 10; i++) setTimeout(() => { try { Effects.fireball(g.x + rand(-11, 11), gy + rand(1, 7), g.z + rand(-11, 11), rand(5, 10)); Sound.explosion(g.x, gy, g.z); } catch (e) { } }, i * 80);
      this.shock(V(g.x, gy + 1, g.z), 0xffe9a8, 60); this.shock(V(g.x, gy + 2, g.z), 0xffd76a, 40); this.flare(V(g.x, gy + 3, g.z), B.wTex, 60);
      try { Debris.burst(g.x, gy + 1, g.z, 60, [0x5b4a3a, 0x3a2f25, 0xffd76a, 0x2a2a2a], 24, 0.45); Debris.scorch(g.x, g.z, 16); Sound.heavenly && Sound.heavenly(); } catch (e) { } G.shake = 3;
      for (let i = 0; i < 30; i++) try { Effects.emit('smoke', g.x + rand(-4, 4), gy + 0.5, g.z + rand(-4, 4), rand(-8, 8), rand(2, 7), rand(-8, 8), 2.5, 3, 0.05, 0.02, 0.02, 3, -0.2); } catch (e) { }
      this.makeGroundCross(g.x, g.z, this.battleH + Math.PI / 2, true); }
    // Russel in Amen Air, watching from a safe distance
    const hp = this.bw(0, H + 10 + Math.sin(t) * 0.6, -34); B.heli.mesh.position.copy(hp); B.heli.mesh.rotation.set(0, Math.atan2(this.arena.x - hp.x, this.arena.z - hp.z), Math.sin(t * 0.8) * 0.05); B.heli.rotor.rotation.y += dt * 38; B.heli.tr.rotation.x += dt * 50;
    try { const sh = this._battleDef && this._battleDef.shots[S.shot]; if (sh && sh.say) { const n = sh.say.length, i = Math.min(n - 1, Math.floor(Math.min(S.t, sh.dur - 0.01) / (sh.dur / n))), key = S.shot + ':' + i; if (B.sayKey !== key) { B.sayKey = key; Cutscene.say(sh.say[i][0], sh.say[i][1]); } } } catch (e) { }
    const sideV = this.bw(0, 0, 1).sub(this.bw(0, 0, 0)).normalize();
    if (t >= D.hell && t < D.cross) this.camAt(gHit.clone().add(sideV.clone().multiplyScalar(46)).add(V(0, 6 + (t - D.hell) * 3, 0)), gHit.clone().add(V(0, 8 + (t - D.hell) * 8, 0)), 62);
    else if (t >= D.cross && t < D.clash) this.camAt(aPos.clone().add(sideV.clone().multiplyScalar(62)).add(V(0, -22, 0)), aPos.clone().add(V(0, -3, 0)), 58);
    else if (t >= D.clash && t < D.dive) { const mid = V(gHit.x, (gy + aPos.y) / 2, gHit.z); this.camAt(mid.clone().add(sideV.clone().multiplyScalar(80 + (aPos.y - gy) * 0.4)).add(V(0, 2, 0)), mid, 62); }
    else if (t >= D.dive && t < D.hit + 0.5) { const side = this.bw(0, 0, 1).sub(this.bw(0, 0, 0)).normalize(), g = this.gHit || this.bw(16, gy, 0); this.camAt(g.clone().add(side.multiplyScalar(48)).add(V(0, 16, 0)).add(this.bw(14, 0, 0).sub(this.bw(0, 0, 0))), aPos.clone().lerp(g, 0.45).add(V(0, 4, 0)), 62); }
    if (this.groundX) this.glowCross(dt);
  },
  wrath(B, t, dt, D, gy, aPos, dPos) {   // Wrath of Hell (red, from the ground) vs Wrath of the Heavens (gold, from the sky)
    const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), g = this.gHit; if (!g) return;
    if (!B.hellCol) {
      const col = (c1, c2, r) => { const grp = new T.Group(); const o = new T.Mesh(new T.CylinderGeometry(r, r, 1, 28, 1, true), B.mb(c1, 0.35)); const i = new T.Mesh(new T.CylinderGeometry(r * 0.35, r * 0.35, 1, 16, 1, true), B.mb(c2, 0.85)); grp.add(o); grp.add(i);
        for (let k = 0; k < 5; k++) { const rg = new T.Mesh(new T.TorusGeometry(r * 1.25, 0.25, 6, 32), B.mb(c1, 0.6)); rg.rotation.x = Math.PI / 2; rg.userData.f = k / 5; grp.add(rg); } grp.visible = false; B.grp.add(grp); return grp; };
      B.hellCol = col(0xff1a0a, 0xffc0a0, 6.5); B.heavCol = col(0xffd76a, 0xffffff, 6.5);
      B.cracks = new T.Group(); B.cracks.visible = false; B.grp.add(B.cracks); const cm = B.mb(0xff3010, 0.9);
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + rand(-0.15, 0.15), len = rand(14, 34), p = new T.Mesh(new T.PlaneGeometry(rand(0.5, 1.2), len), cm); p.geometry.translate(0, len / 2, 0); p.rotation.x = -Math.PI / 2; p.rotation.z = a; const pv = new T.Group(); pv.add(p); B.cracks.add(pv); }
      B.hellGlow = new T.Mesh(new T.CircleGeometry(30, 40), B.mb(0xff2000, 0.3)); B.hellGlow.rotation.x = -Math.PI / 2; B.hellGlow.visible = false; B.grp.add(B.hellGlow);
      B.boltGeo = new T.BufferGeometry(); B.boltGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(6 * 3 * 8), 3)); B.bolts = new T.LineSegments(B.boltGeo, new T.LineBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, fog: false })); B.bolts.frustumCulled = false; B.bolts.visible = false; B.grp.add(B.bolts);
      B.meetR = B.spr(B.rTex, 20); B.meetG = B.spr(B.gTex, 20); B.meetW = B.spr(B.wTex, 10); B.meetR.visible = B.meetG.visible = B.meetW.visible = false;
    }
    const setCol = (c, y0, y1, w) => { const len = Math.max(0.1, y1 - y0); c.position.set(g.x, (y0 + y1) / 2, g.z); c.children[0].scale.set(w, len, w); c.children[1].scale.set(w * (0.9 + Math.random() * 0.25), len, w * (0.9 + Math.random() * 0.25));
      c.children.slice(2).forEach(r => { r.userData.f = (r.userData.f + dt * 0.6) % 1; r.position.y = -len / 2 + r.userData.f * len; r.scale.setScalar(w * (1 + Math.sin(t * 9 + r.userData.f * 9) * 0.1)); }); c.visible = true; };
    const hellOn = t >= D.hell && t < D.hit, heavOn = t >= D.cross && t < D.hit;
    // hell: cracks spread, the ground glows, a column of hellfire climbs into the sky
    const hk = clamp((t - D.hell) / 2.5, 0, 1); B.cracks.visible = B.hellGlow.visible = hellOn; B.cracks.position.set(g.x, gy + 0.08, g.z); B.hellGlow.position.set(g.x, gy + 0.06, g.z);
    if (hellOn) { B.cracks.children.forEach((pv, i) => { pv.scale.setScalar(Math.max(0.01, hk * (0.8 + Math.sin(t * 3 + i) * 0.05))); }); B.hellGlow.scale.setScalar(0.3 + hk * 0.9); B.hellGlow.material.opacity = 0.25 + Math.sin(t * 12) * 0.06;
      let top = gy + 2 + hk * 90; if (this.clashY !== null && this.clashY !== undefined) top = this.clashY; if (t >= D.dive) top = Math.max(gy + 0.5, aPos.y - 3);
      setCol(B.hellCol, gy, top, (t >= D.dive ? 0.6 : 1) * (0.5 + hk * 0.5));
      if (Math.random() < 0.9) { const a = rand(0, 6.28), r = rand(3, 26); try { Effects.emit('fire', g.x + Math.cos(a) * r, gy + 0.3, g.z + Math.sin(a) * r, rand(-0.5, 0.5), rand(6, 14), rand(-0.5, 0.5), rand(0.5, 1), rand(1.5, 3), 1, 0.3, 0.05, 1.2, -1); Effects.emit('smoke', g.x + Math.cos(a) * r, gy + 2, g.z + Math.sin(a) * r, 0, rand(4, 8), 0, 2, 2.4, 0.08, 0.02, 0.02, 2.5, -0.2); } catch (e) { } }
      if (Math.random() < dt * 3) try { Effects.fireball(g.x + rand(-18, 18), gy + 1, g.z + rand(-18, 18), rand(2, 4)); } catch (e) { }
      G.shake = Math.max(G.shake || 0, 0.35);
      // red lightning crawling up the column
      if ((B.boltT = (B.boltT || 0) - dt) <= 0) { B.boltT = 0.07; const pa = B.boltGeo.attributes.position.array; let n = 0;
        for (let b = 0; b < 4; b++) { let x = g.x + rand(-7, 7), y = gy + rand(0, 10), z = g.z + rand(-7, 7); for (let s2 = 0; s2 < 6 && n < pa.length - 5; s2++) { const nx = x + rand(-4, 4), ny = y + rand(4, 12), nz = z + rand(-4, 4); pa[n++] = x; pa[n++] = y; pa[n++] = z; pa[n++] = nx; pa[n++] = ny; pa[n++] = nz; x = nx; y = ny; z = nz; } }
        for (; n < pa.length; n++) pa[n] = g.x; B.boltGeo.attributes.position.needsUpdate = true; }
      B.bolts.visible = Math.random() < 0.8;
    } else { B.hellCol.visible = false; B.bolts.visible = false; }
    // heaven: a column of light from the sky through Amen, pushing down
    if (heavOn) { const k = clamp((t - D.cross) / 1.5, 0, 1), bottom = (this.clashY !== null && this.clashY !== undefined) ? this.clashY : aPos.y - 2; setCol(B.heavCol, bottom, aPos.y + 200, 0.4 + k * 0.6); } else B.heavCol.visible = false;
    // where the two meet: a blinding, shuddering flare
    const meet = this.clashY !== null && this.clashY !== undefined; B.meetR.visible = B.meetG.visible = B.meetW.visible = meet;
    if (meet) { const m = V(g.x, this.clashY, g.z); B.meetR.position.copy(m).add(V(0, -2, 0)); B.meetG.position.copy(m).add(V(0, 2, 0)); B.meetW.position.copy(m); B.meetR.scale.setScalar(26 + Math.random() * 8); B.meetG.scale.setScalar(26 + Math.random() * 8); B.meetW.scale.setScalar(12 + Math.random() * 6);
      if (Math.random() < 0.95) try { Effects.emit('spark', m.x, m.y, m.z, rand(-22, 22), rand(-8, 10), rand(-22, 22), 0.9, 0.7, 1, Math.random() < 0.5 ? 0.85 : 0.2, Math.random() < 0.5 ? 0.4 : 0.1, 0, -5); } catch (e) { }
      if ((B.meetT = (B.meetT || 0) - dt) <= 0) { B.meetT = 0.4; this.shock(m, Math.random() < 0.5 ? 0xffe9a8 : 0xff3020, 16); try { Sound.explosion(m.x, m.y, m.z); } catch (e) { } } G.shake = Math.max(G.shake || 0, 0.8); }
  },
  orb(fromA, a, b, kind) {
    const B = this.B, T = THREE; let o, g = null;
    if (kind === 'claw') { o = new T.Mesh(new T.TorusGeometry(1.6, 0.18, 6, 20, Math.PI * 0.9), B.mb(0xff2a2a, 0.95)); }
    else if (kind === 'lance') { o = new T.Mesh(new T.CylinderGeometry(0.05, 0.22, 4.5, 8), B.mb(0xfff1c0, 0.95)); g = B.spr(B.gTex, 3); }
    else { o = new T.Mesh(new T.SphereGeometry(0.6, 12, 10), B.mb(fromA ? 0xfff1c0 : 0xff4040, 0.95)); g = B.spr(fromA ? B.gTex : B.rTex, 4); }
    B.grp.add(o); B.orbs.push({ o, g, a: a.clone(), b: b.clone(), k: 0, sp: kind === 'lance' ? 1.4 : kind === 'claw' ? 2.2 : 1.7, arc: kind === 'claw' ? 0.5 : rand(1, 3), kind, fromA });
    try { Sound.burst(0.2, fromA ? 1100 : 260, 1.5, 0.4, 'bandpass', a.x, a.y, a.z, 0.5); } catch (e) { }
  },
  makeGroundCross(x, z, h, fresh) {   // the giant crucifix burnt into the ground — it stays
    if (this.groundX) G.scene.remove(this.groundX.grp); const T = THREE, gy = World.groundY(x, z), grp = new T.Group(); grp.position.set(x, gy + 0.06, z); grp.rotation.y = h; G.scene.add(grp);
    const glow = new T.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false }), burn = new T.MeshBasicMaterial({ color: 0x140e08, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const pl = (w, l, m, ox, oz, y) => { const p = new T.Mesh(new T.PlaneGeometry(w, l), m); p.rotation.x = -Math.PI / 2; p.position.set(ox, y, oz); grp.add(p); return p; };
    pl(7.5, 45, burn, 0, 0, 0); pl(30, 7.5, burn, 0, -7.6, 0); pl(4.4, 42, glow, 0, 0, 0.02); pl(26.8, 4.4, glow, 0, -7.6, 0.02);
    this.groundX = { grp, glow, t: fresh ? 0 : 99, x, z, h }; this.crossAt = { x, z, h }; this.save();
  },
  glowCross(dt) { const X = this.groundX; if (!X) return; X.t += dt; X.glow.opacity = X.t < 20 ? 0.85 : 0.35 + Math.sin(X.t * 1.5) * 0.08; },
  startBattle() {
    this.state = 'scene'; this.obj(null); this.calm(); this.arena = this.arenaSpot(); this.noGus(); const def = this.battleDef(); this._battleDef = def; SCENES.skyBattle = def;
    this.play(def, () => this.endBattle());
  },
  endBattle() {
    this._battleDef = null; if (this.B) { G.scene.remove(this.B.grp); try { G.scene.remove(this.B.heli.mesh); } catch (e) { } this.B = null; }
    const P = G.player, X = (this.crossAt && this.crossAt.x !== undefined) ? this.crossAt : (this.arena || this.landing); P.x = X.x + 14; P.z = X.z + 6; P.y = World.groundY(P.x, P.z); P.vy = 0;
    this.part = 5; this.state = 'idle'; this.save(); Player.addCash(250000);
    try { HUD.banner('THE SKY FORTRESS · COMPLETE', '+' + fmtMoney(250000), '#f1c40f'); } catch (e) { }
    setTimeout(() => this.radio('Gass… Brother Amen went back up to the clouds. He said to tell you thank you. That crucifix in the ground isn\'t going anywhere.', 8), 3500);
  },
  afterReveal() {
    if (this.chute) { G.scene.remove(this.chute.grp); this.chute = null; } if (this.heli) { G.scene.remove(this.heli.mesh); this.heli = null; }
    this.part = 4; this.save(); this.startBattle();
  },
  releaseTruck() { const v = this.truck, ln = this.lnT; if (!v || this.truckGo) return; this.truckGo = true; v.handbrake = false; try { v.def = Object.assign({}, v.def, { vmax: 52, power: v.def.power * 3.2, grip: (v.def.grip || 1) * 1.15 }); v.hitBoxes = null; new AIDriver(v, 'traffic', ln.i, ln.j, ln.di, ln.dj); v.ai.mode = 'flee'; v.ai.cruise = 40; v.ai.panicT = 1e9; } catch (e) { } this.say('Soldier (radio)', 'Go, go, GO! Get the President out of here!', 3); },
  clearArmy() { this.dropWalls(); this.wallsUp = false; this.army = []; for (const g of this.guards) { try { if (g.alive) { g.alive = false; g.remove(); } const i = Peds.list.indexOf(g); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } } this.guards = [];
    if (this.truck) { try { if (!this.truck.exploded) { this.truck.remove(); const i = Vehicles.list.indexOf(this.truck); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } this.truck = null; } },
  convoyFail(why) {
    this.bar(false); if (this.dane) { try { this.dane.alive = false; this.dane.remove(); } catch (e) { } this.dane = null; } this.clearArmy(); this.state = 'siteReturn'; this.mark(this.stage.x, this.stage.z);
    try { HUD.banner('DANE GOT AWAY', why, '#e74c3c'); } catch (e) { } setTimeout(() => this.radio('For Pete\'s sake gass! Get back to the crash site — they\'re loading him up again!', 6), 3000);
    this.obj('Get back to the <b>crash site</b>.');
  },
  daneOut(v) {   // the truck is stopped: Dane climbs out to fight
    const x = v ? v.x + 3 : G.player.x + 8, z = v ? v.z + 3 : G.player.z + 8; this.hold = { x, z };
    if (v && v.ai) { v.ai.dead = true; v.ai = null; } if (v) v.handbrake = true;
    const p = Peds.add(new Ped({ type: 'gang', look: DANE_LOOK(), weapon: 'smg', x, z, state: 'attack', hostile: true, mission: true, hp: 100000, aggroR: 200, acc: 0.3 }));
    p.boss = true; p.dane = true; p.name = 'President Dane'; p.maxHp = 100000; try { this.tie(p.H); p.H.root.scale.set(1.02, 1.06, 1.02); } catch (e) { } this.dane = p; this.dmg = 0; this._half = false;
    try { HUD.banner('PRESIDENT DANE', 'He\'s out of the truck — take him down!', '#ff3b3b'); } catch (e) { } this.say('President Dane', pick(['You crashed my FORTRESS!', 'Do you know what that blimp COST?!']), 4);
    this.spawnSoldiers({ x, z }, 3, 10); this.bar(true); this.state = 'boss'; this.waveT = 20;
  },
  flyToSite() {
    const c = this.crash, P = G.player; let st = this.stagePoint();
    for (let r = 0; r < 40; r += 4) { let ok = false; for (let k = 0; k < 8; k++) { const x = st.x + Math.cos(k * 0.785) * r, z = st.z + Math.sin(k * 0.785) * r; try { if (!World.collideCircle(x, z, 5, 0).hit) { st = { x, z }; ok = true; break; } } catch (e) { ok = true; break; } } if (ok) break; }
    this.stage = st; const f = document.getElementById('fade');
    try { if (f) { f.style.transition = 'opacity .6s'; f.style.opacity = 1; } } catch (e) { }
    setTimeout(() => {
      const H = this.heli; if (H) { H.x = st.x + 7; H.z = st.z + 2; H.y = World.groundY(H.x, H.z) + 1.75; H.land = { x: H.x, z: H.z }; H.mesh.position.set(H.x, H.y, H.z); }
      P.x = st.x; P.z = st.z; P.y = World.groundY(st.x, st.z); P.vx = P.vz = 0; try { P.H.root.position.set(P.x, P.y, P.z); } catch (e) { }
      try { if (f) f.style.opacity = 0; } catch (e) { }
      this.setupSite(); this.play(SCENES.skySite = this.arriveScene(), () => this.startConvoy(true));
    }, 900);
  },
  // is this player in the Sky Fortress chapter right now? Everyone else doesn't see Dane's fortress at all.
  showFort() { return this.part < 2 || this.wreckHere(); },   // circles the city for everyone until YOU bring it down; after that you only see the wreck while that part of the chapter is on, then it's gone for you
  wreckHere() { return !!this.crash && (this.part === 2 || this.part === 4); },   // the crashed wreck on the beach only exists while YOU are in that part of the chapter
  frame(dt) {   // called every frame from the blimp update
    if (this.state === 'airChase' && this.gov && !this.gov.dead) { this.govPath(dt); this.syncGov(); this.liftCargo(); if (this.riding && G.player.alive) this.rideHeli(dt); this.govShoot(dt);
      const f = document.getElementById('bossFill'), sb = document.getElementById('bossSub'); if (f) f.style.width = Math.max(0, this.gov.hp / 900 * 100).toFixed(1) + '%'; if (sb) sb.textContent = 'DANE IS ON BOARD'; }
    if (this.heli) this.stepHeli(dt);
    if (this.crash && (this.part === 2 || this.part === 4)) this.burn(dt); else if (this.wfx && !this.wreckHere()) { try { G.scene.remove(this.wfx.grp); } catch (e) { } this.wfx = null; }
    if (this.wallsUp) try { this.holdArmy(dt); } catch (e) { }
    if (this.groundX && !this._battleDef) { this.glowCross(dt); const P = G.player, X = this.groundX; if (P && Math.hypot(P.x - X.x, P.z - X.z) > 150) { G.scene.remove(X.grp); this.groundX = null; this.crossAt = null; this.save(); } }   // gone once you leave the area
  },
  mark(x, z) { this.unmark(); try { this.marker = Markers.add(x, z, 0xf1c40f, { r: 4, h: 2, arrow: true }); G.waypoint = { x, z }; } catch (e) { } },
  unmark() { if (this.marker) { try { Markers.remove(this.marker); } catch (e) { } this.marker = null; } },
  cable(x, z, on) {
    if (this._cable) { G.scene.remove(this._cable); this._cable = null; } if (!on) return;
    const T = THREE, gy = World.groundY(x, z), h = 75; const c = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, h, 6), new T.MeshStandardMaterial({ color: 0x222222, metalness: 0.6 })); c.position.set(x, gy + h / 2, z); G.scene.add(c); this._cable = c;
  },
  dropDane() {
    const h = this.hold, gy = World.groundY(h.x, h.z); this.cable(h.x, h.z, true); this.puff(h.x, h.z);
    const p = Peds.add(new Ped({ type: 'gang', look: DANE_LOOK(), weapon: 'smg', x: h.x, z: h.z, state: 'attack', hostile: true, mission: true, hp: 100000, aggroR: 200, acc: 0.3 }));
    p.boss = true; p.dane = true; p.name = 'President Dane'; p.maxHp = 100000; try { this.tie(p.H); p.H.root.scale.set(1.02, 1.06, 1.02); } catch (e) { } this.dane = p; this.dmg = 0;
    try { HUD.banner('PRESIDENT DANE', 'He came down himself', '#ff3b3b'); } catch (e) { }
    this.say('President Dane', pick(['Kneel, citizen.', 'Brother Amen\'s new pet? How sweet.']), 4);
    setTimeout(() => this.cable(0, 0, false), 4000);
    this.bar(true);
  },
  bar(show) { const b = document.getElementById('bossbar'); if (!b) return; b.style.display = show ? 'block' : 'none'; if (!show) return; const n = b.querySelector('.bn'); if (n) n.textContent = 'PRESIDENT DANE'; this.barUpdate(); },
  barUpdate() { const f = document.getElementById('bossFill'), s = document.getElementById('bossSub'), k = Math.max(0, 1 - this.dmg / this.DHP); if (f) f.style.width = (k * 100).toFixed(1) + '%'; if (s) s.textContent = k > 0.5 ? 'MASTER OF THE SKY FORTRESS' : k > 0.2 ? 'LOSING HIS COMPOSURE' : 'ALMOST BEATEN'; },
  finale() {
    this.state = 'scene'; this.bar(false); this.calm(); for (const g of this.guards) { try { if (g.alive) { g.alive = false; g.remove(); } const i = Peds.list.indexOf(g); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } } this.guards = [];
    const d = this.dane, x = d ? d.x : this.hold.x, z = d ? d.z : this.hold.z; if (d) { try { d.alive = false; d.remove(); const i = Peds.list.indexOf(d); if (i >= 0) Peds.list.splice(i, 1); } catch (e) { } this.dane = null; }
    const P = G.player, h = Math.atan2(P.x - x, P.z - z);
    const def = { at: { x, z, h }, actors: {
        player: { name: 'You', look: 'player', pos: [0, 0, 3.6], h: 'dane' }, dane: { name: 'President Dane', look: DANE_LOOK(), pos: [0, 0, 0], h: 'player' },
        russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-7, 0, 5], h: 'dane' },
        amen: { name: 'Brother Amen', look: PhonkWar.amenLook(), pos: [-1.6, 0, 1.6], h: 'dane', show: false } },
      shots: [
        { dur: 4, cam: { from: [2.4, 1.2, 2.6], look: 'dane', fov: 40 }, pose: { dane: 'cuffed' }, lines: [['President Dane', '…Impossible. Beaten by a lounge owner\'s errand boy.'], ['President Dane', 'Do you know how much money I have? I OWN the police in this city!']] },
        { dur: 5, set: { amen: { show: true } }, move: { russel: { to: [-2.6, 0, 3.4], t: 3.5 } }, cam: { from: [-0.4, 1.6, 4.4], to: [-0.6, 1.7, 3.8], look: 'amen', fov: 42 }, lines: [['Brother Amen', 'Hello, Dane.'], ['President Dane', '…Teacher.']] },
        { dur: 6, cam: { from: [-2.4, 1.7, 2.6], look: 'amen', fov: 36 }, lines: [['Brother Amen', 'I gave you the sky to look after, not to own. You built a cage and called it heaven.'], ['President Dane', 'And you gave HIM my robe. Russel. The man who sells chips.']] },
        { dur: 4.5, cam: { from: [1.4, 1.6, 2.8], look: 'russel', fov: 40 }, pose: { russel: 'arms' }, lines: [['Russel', 'Good chips, mind you. Hello gass. It\'s over, Mr President.']] },
        { dur: 4.5, cam: { from: [2.4, 1.2, 2.6], look: 'dane', fov: 38 }, pose: { dane: 'cuffed' }, lines: [['President Dane', 'Over? I am the PRESIDENT. I own this city!'], ['Brother Amen', 'Not anymore. The city will decide what you are now.']] },
        { dur: 4, cam: { from: [-1.6, 1.7, 4.6], look: 'russel', fov: 40 }, pose: { russel: 'arms' }, lines: [['Russel', 'Hello gass. That\'s the President in handcuffs. Chips are on me tonight.'], ['Brother Amen', 'Well done, both of you.']] },
        { dur: 5, title: 'CHAPTER COMPLETE', sub: 'The Sky Fortress · President Dane is under arrest', cam: { from: [3, 2.5, 7], to: [8, 16, 22], look: [0, 6, 0], fov: 50 }, pose: { russel: 'wave', player: 'wave', dane: 'cuffed' } }
      ] };
    this.play(SCENES.skyFinale = def, () => {
      this.part = 3; this.save(); this.hold = null; this.clearArmy(); for (const a of [this.russP, this.amenP]) { try { if (a) { a.alive = false; a.remove(); const i = Peds.list.indexOf(a); if (i >= 0) Peds.list.splice(i, 1); } } catch (e) { } } this.russP = this.amenP = null; try { if (this.heli) { G.scene.remove(this.heli.mesh); this.heli = null; } } catch (e) { } Player.addCash(250000); try { Sound.pass && Sound.pass(); } catch (e) { }
      try { HUD.banner('THE SKY FORTRESS · COMPLETE', '+' + fmtMoney(250000), '#f1c40f'); } catch (e) { } this.obj(null);
      setTimeout(() => this.radio('Gass. The President is behind bars and his fortress is scrap on the beach. Brother Amen says he\'s proud of you. So am I.', 7), 3500);
    });
  },
  // ================= main loop =================
  tick(dt) {
    if (typeof G === 'undefined' || G.mode !== 'play' || !G.player) return;
    try { if (Blimp.mesh && !Blimp.mesh._fort) this.fortify(); if (Blimp._radar) Blimp._radar.rotation.y += dt * 2; } catch (e) { }
        if (!this.phonkDone() || this.part === 3 || this.part >= 5) return;
    if (this.part === 4) { if (this.state === 'idle' && this.landing && !this.busy() && !(typeof Missions !== 'undefined' && Missions.active) && G.player.alive) { this.t4 = (this.t4 || 0) + dt; if (this.t4 > 4) { this.t4 = 0; this.radio('GASS! Dane is rising over the city — Brother Amen is going to face him!', 5); this.startBattle(); } } return; }
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    if (this._obj && this.state !== 'idle' && !this.busy() && (this.objT = (this.objT || 0) - dt) <= 0) { this.objT = 1.5; const o = document.getElementById('objective'); if (o && o.style.display === 'none') HUD.objective(this._obj); }
    if (['relays', 'convoy', 'boss', 'siteReturn', 'airChase', 'airRetry'].indexOf(this.state) >= 0) this.calm();

    if (this.state === 'idle') {
      if (this.part === 0) {   // wait a moment after X Day, then Russel calls you to the lounge
        if ((typeof Missions !== 'undefined' && Missions.active) || this.busy()) return; this.t += dt; if (this.t < 30) return;
        const L = World.locs.lounge; this.state = 'brief'; this.mark(L.x, L.z); this.obj('Get to <b>Russel\'s lounge</b> — something is happening in the sky.');
        this.radio('GASS! Look up — every screen in the city just went to the blimp man! Get to the lounge, NOW.', 7); try { Blimp.firstAt = G.t - 20; } catch (e) { }
        return;
      }
      // reloaded mid-chapter: carry on where you were
      if (this.part === 1) { this.setupRelays(); this.state = 'relays'; this.obj('Knock out Dane\'s <b>relay towers</b> — red markers.'); return; }
      if (this.part === 2) { if (!this.crash) this.crash = this.crashPoint(); this.save(); this.callHeli(true); return; }
      return;
    }
    if (this.state === 'brief') {
      const L = World.locs.lounge, d = Math.hypot(px - L.x, pz - L.z); this._obj = 'Get to <b>Russel\'s lounge</b> — <b>' + Math.round(d) + ' m</b>';
      if (d < 12 && !this.busy() && (!P.inCar || P.inCar.speed < 3)) { this.unmark(); this.state = 'scene';
        this.play(SCENES.skyBrief = this.briefScene(), () => { this.part = 1; this.save(); this.setupRelays(); this.state = 'relays'; this.obj('Knock out Dane\'s <b>relay towers</b> — red markers.'); }); }
      return;
    }
    if (this.state === 'relays') {
      const left = this.relays.filter(r => !r.down); let near = null, nd = 1e9;
      for (const r of left) { const d = Math.hypot(px - r.x, pz - r.z); if (d < nd) { nd = d; near = r; } }
      if (!left.length && !this.busy()) { this.clearArmy(); this.startCrash(); return; }
      this._obj = 'Knock out Dane\'s <b>relay towers</b> — <b>' + (3 - left.length) + '/3</b> · nearest <b>' + Math.round(nd) + ' m</b>';
      if (near && !near.spawned && nd < 90) { near.spawned = true; near.guards = this.spawnGuards(near, 5, 70); }
      if (near && near.spawned) {
        near.fightT = (near.fightT || 0) + dt;
        for (const g of near.guards) if (g.alive && (Math.hypot(g.x - near.x, g.z - near.z) > 60 || g.y < -5 || Peds.list.indexOf(g) < 0)) { g.alive = false; try { g.remove(); } catch (e) { } }   // stuck, fled or fell out of the world: doesn't count
        let live = near.guards.filter(g => g.alive && !g.dead && g.hp > 0);
        if (live.length && near.fightT > 75 && nd < 40) { for (const g of live) { try { g.hit(9999, near.x, near.z, 'player', {}); } catch (e) { } g.alive = false; } live = []; }   // safety net for a guard you can't reach
        if (live.length) this._obj = 'Take out the <b>Sky Guards</b> at the relay — <b>' + live.length + '</b> left (red dots on the map)';
        else { this._obj = 'Walk up to the relay tower to <b>blow it</b>'; if (nd < 10) this.blowTower(near); }
      }
      return;
    }
    if (this.state === 'heliIn') {
      const H = this.heli; if (!H) { this.callHeli(true); return; }
      const d = Math.hypot(H.x - px, H.z - pz);
      if (d > 600 && H.landed && !this.busy()) { const L = World.locs.lounge; if (Math.hypot(H.x - L.x, H.z - L.z) > 80) { this.callHeli(true); return; } }   // you went off somewhere: it goes back to wait by the lounge
      if (H.landed && d < 14 && !this.busy() && P.alive && !(typeof Missions !== 'undefined' && Missions.active)) { this.state = 'scene'; if (P.inCar) try { Player.exitCar(true); } catch (e) { }
        this.play(SCENES.skyHop = this.hopScene(), () => this.flyToSite()); }
      return;
    }
    if (this.state === 'airChase') {
      const g = this.gov; if (!g) return; this.calm();
      if (g.dead || g.hp <= 0) { this.govDown(); return; }
      if (!P.alive) { this.riding = false; this.state = 'airRetry'; this.bar(false); return; }
      this._obj = 'Shoot down the <b>government helicopter</b> — ' + Math.max(0, Math.round(g.hp / 900 * 100)) + '%';
      return;
    }
    if (this.state === 'airRetry') {
      if (this.gov && !this.gov.dead) { this.govPath(0.25); this.syncGov(); this.liftCargo(); }
      if (P.alive && !this.busy()) { this.retryT = (this.retryT || 0) + dt; if (this.retryT > 3) { this.retryT = 0; this.radio('For Pete\'s sake gass! Back in the chopper — he\'s still up there!', 5); this.startAirChase(); } }
      return;
    }
    if (this.state === 'siteReturn') {
      const d = Math.hypot(px - this.stage.x, pz - this.stage.z); this._obj = 'Get back to the <b>crash site</b> — <b>' + Math.round(d) + ' m</b>';
      if (d < 30) { this.unmark(); this.startConvoy(false); }
      return;
    }
    if (this.state === 'convoy') {
      const v = this.truck;
      if ((this.amenT -= dt) <= 0) { this.amenT = 4; const A = this.amenP; if (A && this.guards.some(g => g.alive && Math.hypot(g.x - A.x, g.z - A.z) < 25)) this.crucifix(25); }
      if (!v || v.removed) return this.convoyFail('The armoured truck vanished.');
      const dv = Math.hypot(px - v.x, pz - v.z); this.goT += dt; if (!this.truckGo && (dv < 70 || this.goT > 45)) this.releaseTruck(); if (this.truckGo) this.chaseT = (this.chaseT || 0) + dt;
      if (this.truckGo && this.chaseT > 20 && (dv < 22 || v.hp <= v.maxHp * 0.5 || v.driver === 'player' || v.exploded || !v.ai)) { if (v.hp < v.maxHp * 0.3) v.hp = v.maxHp * 0.3; this.hookTruck(); return; }
      if (v.hp < v.maxHp * 0.3) v.hp = v.maxHp * 0.3;
      this._obj = (this.truckGo ? 'Stop the <b>armoured truck</b> — ' : 'Run down the path and reach <b>Dane\'s truck</b> — ') + Math.round(v.hp / v.maxHp * 100) + '% armour left · <b>' + Math.round(dv) + ' m</b>';
      if (dv > 500) { this.farT += dt; if (this.farT > 8) return this.convoyFail('The truck got away.'); } else this.farT = 0;
      if (!P.alive) return this.convoyFail('You went down.');
      return;
    }
    if (this.state === 'boss') {
      const d = this.dane; if (!d) return this.finale();
      if (d.hp < 100000) { this.dmg += 100000 - d.hp; d.hp = 100000; }   // track his health ourselves so he can't be one-shot
      if (!d.alive) this.dmg = this.DHP;
      this.barUpdate(); this._obj = 'Defeat <b>President Dane</b>'; try { if (d.H._dh) d.H._dh.visible = true; } catch (e) { }
      if (!this._half && this.dmg > this.DHP * 0.5) { this._half = true; this.say('President Dane', 'SOLDIERS! I am STILL your President!', 4); this.spawnSoldiers(d, 4, 12); }
      if ((this.waveT -= dt) <= 0) { this.waveT = 22; if (this.guards.filter(g => g.alive).length < 5) this.spawnSoldiers(d, 3, 12); }
      if ((this.amenT = (this.amenT || 0) - dt) <= 0) { this.amenT = 4; const A = this.amenP; if (A && this.guards.some(g => g.alive && Math.hypot(g.x - A.x, g.z - A.z) < 25)) this.crucifix(25); }
      if (Math.hypot(px - this.hold.x, pz - this.hold.z) > 300) return this.convoyFail('You left Dane behind.');
      if (!P.alive) return this.convoyFail('You went down.');
      if (this.dmg >= this.DHP) this.finale();
      return;
    }
  }
};
(function () {
  if (typeof Scene === 'undefined') return;
  SkyFort.load();
  // Shadong → Dane, everywhere text is shown
  const fix = (s) => typeof s === 'string' ? s.replace(/SHADONG/g, 'DANE').replace(/Shadong/g, 'Dane') : s;
  try { for (const k of ['toast', 'subtitle', 'banner', 'objective']) { const f = HUD[k]; if (typeof f === 'function') HUD[k] = function () { const a = Array.from(arguments).map(fix); return f.apply(this, a); }; } } catch (e) { }
  try { const pl = Scene.play.bind(Scene); Scene.play = function (def, done) { try { for (const sh of (def && def.shots) || []) { if (sh.lines) sh.lines = sh.lines.map(l => l.map(fix)); sh.title = fix(sh.title); sh.sub = fix(sh.sub); } } catch (e) { } return pl(def, done); }; } catch (e) { }
  // the blimp: Dane's screen, fortress body, and it parks over the action during the showdown
  try { Blimp.draw = function (t) { SkyFort.drawScreen(t); }; } catch (e) { }
  try { Blimp.update = function (dt) {   // 24/7: Dane's fortress circles the whole city, nonstop (wall-clock synced, so every player sees it in the same spot)
      if (!this.mesh) { if (G.scene) this.build(); else return; } const m = this.mesh; if (!m._fort) SkyFort.fortify();
      try { SkyFort.frame(dt); } catch (e) { }
      if (!SkyFort.showFort() && !SkyFort._fallDef && !(typeof Scene !== 'undefined' && Scene.active && SkyFort._battleDef)) { m.visible = false; if (SkyFort.wfx) { G.scene.remove(SkyFort.wfx.grp); SkyFort.wfx = null; } try { Sound.setBlimp && Sound.setBlimp(0); } catch (e) { } return; }
      if (SkyFort.wreckHere() || SkyFort._fallDef) { if (!SkyFort._fallDef) SkyFort.wreckPose(); try { Sound.setBlimp && Sound.setBlimp(0); } catch (e) { } return; }   // crashed on the beach (or falling right now)
      if (!(SkyFort.hold && (SkyFort.state === 'showGo' || SkyFort.state === 'boss'))) {
        const R = (CITY.land || 600) * 0.72, a = (Date.now() / 1000 / 420) * Math.PI * 2, x = Math.cos(a) * R, z = -60 + Math.sin(a) * R, y = 135 + Math.sin(G.t * 0.3) * 3;
        m.visible = true; m.position.set(x, y, z); m.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); m.rotation.z = -0.04 + Math.sin(G.t * 0.25) * 0.015;
        if (this.propL) { this.propL.rotation.z += dt * 18; this.propR.rotation.z -= dt * 18; }
        if (G.frame % 4 === 0) this.draw(G.t);
        const P = G.player, d = P ? Math.hypot(x - P.x, y - (P.y || 0), z - P.z) : 1e9; try { Sound.setBlimp && Sound.setBlimp(clamp(1 - d / 600, 0, 1)); } catch (e) { }
        return; }
      const h = SkyFort.hold; if (h && (SkyFort.state === 'showGo' || SkyFort.state === 'boss')) { m.visible = true; const ty = World.groundY(h.x, h.z) + (SkyFort.state === 'boss' ? 95 : 140);
        if (!m._held) { m._held = true; m.position.set(h.x + 300, ty, h.z); } m.position.x += (h.x - m.position.x) * Math.min(1, dt * 0.4); m.position.z += (h.z - m.position.z) * Math.min(1, dt * 0.4); m.position.y += (ty - m.position.y) * Math.min(1, dt * 0.5); m.rotation.y += dt * 0.05;
        if (G.frame % 4 === 0) this.draw(G.t); } else if (m._held) m._held = false; }; } catch (e) { }
  try { const mb = Missions.blips.bind(Missions); Missions.blips = function () { const out = mb(); try {
    if (SkyFort.state === 'relays') for (const r of SkyFort.relays) if (!r.down) out.push({ x: r.x, z: r.z, color: '#e74c3c', label: 'R', size: 8 }); if (SkyFort.state === 'relays' || SkyFort.state === 'boss') for (const g of SkyFort.guards) if (g.alive) out.push({ x: g.x, z: g.z, color: '#ff4d4d', label: '', size: 4 });
    if (SkyFort.state === 'convoy' && SkyFort.truck && !SkyFort.truck.exploded) out.push({ x: SkyFort.truck.x, z: SkyFort.truck.z, color: '#ff3b3b', label: 'D', size: 9 });
    if (SkyFort.state === 'boss' && SkyFort.dane) out.push({ x: SkyFort.dane.x, z: SkyFort.dane.z, color: '#ff3b3b', label: 'D', size: 9 });
    if (SkyFort.state === 'siteReturn' && SkyFort.stage) out.push({ x: SkyFort.stage.x, z: SkyFort.stage.z, color: '#f1c40f', label: '!', size: 8 });
    if (SkyFort.state === 'airChase' && SkyFort.gov) out.push({ x: SkyFort.gov.x, z: SkyFort.gov.z, color: '#ff3b3b', label: 'D', size: 9 });
    if (SkyFort.state === 'heliIn' && SkyFort.heli) out.push({ x: SkyFort.heli.x, z: SkyFort.heli.z, color: '#f1c40f', label: 'H', size: 8 });
    if ((SkyFort.state === 'convoy' || SkyFort.state === 'boss')) for (const g of SkyFort.guards) if (g.alive) out.push({ x: g.x, z: g.z, color: '#ff4d4d', label: '', size: 4 });
    if (SkyFort.state === 'brief') { const L = World.locs.lounge; out.push({ x: L.x, z: L.z, color: '#f1c40f', label: '!', size: 8 }); }
  } catch (e) { } return out; }; } catch (e) { }
  try { const st = Missions.start.bind(Missions); Missions.start = function (def) { if (['relays', 'convoy', 'siteReturn', 'boss', 'scene', 'airChase', 'airRetry'].indexOf(SkyFort.state) >= 0) { try { HUD.toast('Deal with President Dane first.'); } catch (e) { } return; } return st(def); }; } catch (e) { }
  try { const su = Scene.update.bind(Scene); Scene.update = function (raw) { const r = su(raw); try { const S = this.active; if (S && SkyFort._fallDef && S.def === SkyFort._fallDef) SkyFort.animFall(S); if (S && SkyFort._hookDef && S.def === SkyFort._hookDef) SkyFort.animHook(S); if (S && SkyFort._chuteDef && S.def === SkyFort._chuteDef) SkyFort.animChute(S, Math.min(0.05, raw || 0.016)); if (S && SkyFort._battleDef && S.def === SkyFort._battleDef) SkyFort.animBattle(S, Math.min(0.05, raw || 0.016)); } catch (e) { } return r; }; } catch (e) { }
  // ---------- admin console: skip to parts of this chapter ----------
  SkyFort.cleanupAll = function () {
    try { this.clearArmy(); } catch (e) { } for (const a of [this.russP, this.amenP, this.dane]) { try { if (a) { a.alive = false; a.remove(); const i = Peds.list.indexOf(a); if (i >= 0) Peds.list.splice(i, 1); } } catch (e) { } } this.russP = this.amenP = this.dane = null;
    for (const k of ['heli', 'gov']) { try { if (this[k]) G.scene.remove(this[k].mesh); } catch (e) { } this[k] = null; } try { if (this.cargo) G.scene.remove(this.cargo.mesh); if (this.cable2) G.scene.remove(this.cable2); } catch (e) { } this.cargo = this.cable2 = null;
    try { for (const r of this.relays || []) { if (r.mesh) G.scene.remove(r.mesh); if (r.marker) Markers.remove(r.marker); } } catch (e) { } this.relays = []; this.unmark(); this.bar(false); this.riding = false; this.hooked = false; this._fallDef = this._hookDef = this._chuteDef = this._battleDef = null;
  };
  SkyFort.skipTo = function (where) {
    if (typeof Scene !== 'undefined' && Scene.active) { try { HUD.toast('Wait for the cutscene to finish.'); } catch (e) { } return false; }
    try { localStorage.setItem('hh_phonkwar_done', '1'); } catch (e) { } try { if (Missions.active) Missions.fail && Missions.fail('skipped'); } catch (e) { }
    this.cleanupAll(); this.calm(); const P = G.player; if (P.inCar) try { Player.exitCar(true); } catch (e) { }
    if (where === 'relays') { this.part = 1; this.down = []; this.crash = null; this.save(); this.setupRelays(); this.state = 'relays'; this.obj('Knock out Dane\'s <b>relay towers</b> — red markers.'); }
    else if (where === 'crash') { this.part = 1; this.down = [0, 1, 2]; this.relays = []; this.state = 'relays'; this.save(); this.startCrash(); }
    else if (where === 'site') { this.down = [0, 1, 2]; if (!this.crash) this.crash = this.crashPoint(); this.wreckPose(); this.callHeli(); this.flyToSite(); }
    else if (where === 'air') { this.down = [0, 1, 2]; if (!this.crash) this.crash = this.crashPoint(); this.part = 2; this.save();
      const G2 = Air.buildHeli({ top: 0x0d0f12, bottom: 0x24272c, stripe: 0xb8892a, text: 'GOVERNMENT', textColor: '#d4af37', police: false }); G2.mesh.scale.setScalar(1.7); G2.beam.visible = false;
      this.gov = Object.assign(G2, { x: P.x + 60, y: World.groundY(P.x, P.z) + 75, z: P.z + 60, h: 0, hp: 900, vx: 0, vz: 0, fireT: 3, burst: 0, burstT: 0, path: Math.atan2(P.z + 60, P.x) });
      this.cable2 = null; this.cargo = null; this.startAirChase(); }
    else if (where === 'battle') { this.down = [0, 1, 2]; if (!this.crash) this.crash = this.crashPoint(); this.landing = this.openSpot(P); this.part = 4; this.save(); this.startBattle(); }
    return true;
  };
  const installAdmin = () => { if (SkyFort._adm || typeof Admin === 'undefined' || !Admin.render) return; SkyFort._adm = true;
  try { const rd = Admin.render.bind(Admin); Admin.render = function () { const r = rd(); try { if (!this.unlocked) return r; const b = document.getElementById('consoleBody'); if (!b || b.querySelector('[data-sky]')) return r;
      const sec = document.createElement('div'); sec.className = 'acsec'; sec.innerHTML = '<h4>Sky Fortress chapter <span class="me">ONLY YOU</span></h4><button class="big" data-sky="battle">Skip to the FINAL BATTLE</button><button data-sky="air">Air chase (shoot down the gov heli)</button><button data-sky="site">Beach crash site (Amen parts the army)</button><button data-sky="crash">Fortress crash cutscene</button><button data-sky="relays">Relay towers</button>';
      const anchor = Array.from(b.querySelectorAll('.acsec')).find(s => /Missions/.test(s.textContent)); if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor.nextSibling); else b.prepend(sec);
      sec.querySelectorAll('[data-sky]').forEach(e => e.onclick = () => { try { if (Admin.close) Admin.close(); } catch (x) { } setTimeout(() => { if (SkyFort.skipTo(e.dataset.sky)) try { Admin.print && Admin.print('Sky Fortress: skipped to ' + e.dataset.sky); } catch (x) { } }, 150); });
    } catch (e) { } return r; }; } catch (e) { }
  try { const cm = Admin.command.bind(Admin); Admin.command = function (line) { const w = String(line || '').trim().toLowerCase().split(/\s+/); if (w[0] === 'skyfort' || w[0] === 'dane') { const k = w[1] || 'battle'; if (SkyFort.skipTo(k)) this.print('Sky Fortress: skipped to ' + k); return; } return cm(line); }; } catch (e) { }
  };
  setTimeout(installAdmin, 0); setInterval(installAdmin, 1000);
  setInterval(() => { try { SkyFort.tick(0.25); } catch (e) { console.warn('[SkyFort]', e); } }, 250);
})();

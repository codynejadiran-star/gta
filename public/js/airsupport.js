'use strict';
/* ================= Air support (add-on): 4 stars → police helicopter, 5 stars → fighter jet =================
   Helicopter: circles you at rooftop height, faster than any police car, with a door gunner who fires accurate
   bursts. While it can see you it keeps the cops on you. Searchlight at night.
   Fighter jet: makes strafing runs: a cannon line across your position and a pair of missiles, then climbs away
   and comes round again.
   Both can be shot down (guns, rockets, explosions). They leave when your wanted level drops. */
const Air = {
  heli: null, jet: null, heliT: 0, jetT: 0, missiles: [],
  mats: null,
  mat() { if (this.mats) return this.mats; const T = THREE; return (this.mats = {
    navy: new T.MeshStandardMaterial({ color: 0x1b2a4a, metalness: 0.5, roughness: 0.4 }), white: new T.MeshStandardMaterial({ color: 0xeef1f5, metalness: 0.3, roughness: 0.4 }),
    dark: new T.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.6, roughness: 0.5 }), glass: new T.MeshStandardMaterial({ color: 0x0f1a26, metalness: 0.9, roughness: 0.05, emissive: 0x06121e }),
    grey: new T.MeshStandardMaterial({ color: 0x6d7682, metalness: 0.55, roughness: 0.45 }), red: new T.MeshBasicMaterial({ color: 0xff2020 }), blue: new T.MeshBasicMaterial({ color: 0x2060ff }),
    glow: new T.MeshBasicMaterial({ color: 0xffa040, fog: false }), beam: new T.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }) }); },
  // ---------- models ----------
  buildHeli(liv) {   // modern twin-engine light helicopter: smooth cabin, wrap-around glass, shrouded tail fan, tubular skids
    liv = Object.assign({ top: 0x14213d, bottom: 0xf3f5f8, stripe: 0x2f6bff, text: 'POLICE', textColor: '#ffffff', police: true }, liv || {});
    const T = THREE, M = this.mat(), g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const paint = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.32 }), metal = new T.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.75, roughness: 0.35 }), chrome = new T.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.25 });
    const glass = new T.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.95, roughness: 0.04, emissive: 0x050c14, transparent: true, opacity: 0.92 });
    const cTop = new T.Color(liv.top), cBot = new T.Color(liv.bottom), cStr = new T.Color(liv.stripe);
    const colorize = (geo, yStripe) => { const p = geo.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i), c = y > yStripe + 0.16 ? cTop : y > yStripe ? cStr : cBot; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo; };
    // cabin: a smooth lathed teardrop along the length (nose = +z), slightly narrower than tall, flat-ish belly
    const prof = [[0, -2.75], [0.35, -2.7], [0.72, -2.35], [1.0, -1.75], [1.16, -0.9], [1.2, 0], [1.17, 0.85], [1.06, 1.55], [0.86, 2.1], [0.55, 2.5], [0.2, 2.72], [0, 2.76]].map(([r, y]) => new T.Vector2(r, y));
    const cab = new T.LatheGeometry(prof, 28); cab.rotateX(Math.PI / 2); cab.scale(0.92, 1, 1); const pc = cab.attributes.position; for (let i = 0; i < pc.count; i++) { const y = pc.getY(i); if (y < -0.75) pc.setY(i, -0.75 + (y + 0.75) * 0.35); } cab.computeVertexNormals();
    add(colorize(cab, -0.12), paint, 0, 0, 0);
    // wrap-around windscreen + side windows
    const ws = new T.SphereGeometry(1.0, 24, 16, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.34); const wm = add(ws, glass, 0, 0.12, 1.12); wm.scale.set(1.08, 0.95, 1.55);
    for (const s of [1, -1]) { const w = add(new T.PlaneGeometry(1.5, 0.62), glass, s * 1.115, 0.32, 0.15); w.rotation.y = s * Math.PI / 2; w.rotation.x = 0.05;
      const d = add(new T.PlaneGeometry(0.02, 1.2), metal, s * 1.12, -0.05, -0.65); d.rotation.y = s * Math.PI / 2; }   // door seam
    // engine cowling + exhausts
    const cow = new T.CylinderGeometry(0.52, 0.6, 2.6, 18); cow.rotateX(Math.PI / 2); add(colorize(cow, -9), paint, 0, 1.08, -0.7).scale.set(1.25, 0.8, 1);
    for (const s of [1, -1]) { const ex = add(new T.CylinderGeometry(0.13, 0.15, 0.4, 10), metal, s * 0.55, 1.15, -2.05); ex.rotation.x = Math.PI / 2 - 0.3; }
    // rotor mast, hub, 4 tapered blades
    add(new T.CylinderGeometry(0.12, 0.16, 0.55, 10), metal, 0, 1.55, -0.2);
    const rotor = new T.Group(); rotor.position.set(0, 1.85, -0.2); g.add(rotor);
    const hub = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 0.2, 12), metal); rotor.add(hub);
    for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.BoxGeometry(5.6, 0.05, 0.3), metal); b.geometry.translate(2.9, 0, 0); const pv = new T.Group(); pv.rotation.y = i * Math.PI / 2; b.rotation.z = -0.025; pv.add(b); rotor.add(pv);
      const tip = new T.Mesh(new T.BoxGeometry(0.25, 0.051, 0.301), new T.MeshBasicMaterial({ color: 0xffd23d })); tip.position.set(5.6, -0.14, 0); pv.add(tip); }
    const disc = new T.Mesh(new T.CircleGeometry(5.8, 40), new T.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.08, depthWrite: false, side: T.DoubleSide })); disc.rotation.x = -Math.PI / 2; rotor.add(disc);
    // tail boom: tapered, painted
    const boom = new T.CylinderGeometry(0.4, 0.17, 5.6, 16); boom.rotateX(Math.PI / 2); add(colorize(boom, 0.02), paint, 0, 0.42, -5.2);
    // swept vertical fin with a shrouded fan (fenestron)
    const fs = new T.Shape(); fs.moveTo(-0.45, 0); fs.lineTo(0.55, 0); fs.lineTo(0.05, 1.9); fs.lineTo(-0.55, 1.95); fs.lineTo(-0.9, 0.9); fs.closePath();
    const fin = new T.ExtrudeGeometry(fs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); fin.translate(0, 0, -0.06); fin.rotateY(-Math.PI / 2);
    add(colorize(fin, -99), paint, 0, 0.55, -8.0);
    const duct = add(new T.TorusGeometry(0.55, 0.13, 10, 24), metal, 0, 0.62, -7.9); duct.rotation.y = Math.PI / 2;
    const tr = new T.Group(); tr.position.set(0, 0.62, -7.9); g.add(tr); for (let i = 0; i < 8; i++) { const bl = new T.Mesh(new T.BoxGeometry(0.03, 0.5, 0.09), metal); bl.position.y = 0.25; const pv = new T.Group(); pv.rotation.x = i * Math.PI / 4; pv.add(bl); tr.add(pv); }
    // horizontal stabiliser with endplates
    add(new T.BoxGeometry(2.3, 0.07, 0.55), paint, 0, 0.45, -6.6).geometry = colorize(new T.BoxGeometry(2.3, 0.07, 0.55), -99);
    for (const s of [1, -1]) add(new T.BoxGeometry(0.06, 0.5, 0.5), paint, s * 1.15, 0.55, -6.6).geometry = colorize(new T.BoxGeometry(0.06, 0.5, 0.5), -99);
    // skids: curved tubes with upturned toes and arched cross-tubes
    const tube = (pts, r) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), 24, r, 8, false), chrome, 0, 0, 0);
    for (const s of [1, -1]) tube([[s * 1.05, -1.45, -1.9], [s * 1.05, -1.45, 0.6], [s * 1.05, -1.42, 1.6], [s * 1.05, -1.25, 2.05], [s * 1.05, -1.0, 2.25]], 0.06);
    for (const z of [-1.2, 1.0]) tube([[-1.05, -1.45, z], [-0.9, -1.0, z], [-0.5, -0.78, z], [0.5, -0.78, z], [0.9, -1.0, z], [1.05, -1.45, z]], 0.055);
    // lights: nav lights, beacon, police bar / landing lamp
    add(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: 0xff2a2a }), -1.15, 0.6, -6.6); add(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: 0x2aff5a }), 1.15, 0.6, -6.6);
    const lr = add(new T.SphereGeometry(0.1, 8, 6), M.red, -0.25, -0.72, 0.9), lb = add(new T.SphereGeometry(0.1, 8, 6), liv.police ? M.blue : M.red, 0.25, -0.72, 0.9);
    if (!liv.police) { lb.material = M.red; }
    add(new T.CylinderGeometry(0.16, 0.12, 0.2, 10), chrome, 0, -0.7, 1.7);
    // livery text
    if (liv.text) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const k = c.getContext('2d'); k.fillStyle = liv.textColor; k.font = '900 64px Arial Black, Impact, sans-serif'; k.textAlign = 'center'; k.fillText(liv.text, 256, 70);
      const tm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); for (const s of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(2.0, 0.38), tm); p.position.set(s * 1.13, -0.42, -0.35); p.rotation.y = s * Math.PI / 2; g.add(p); }
      const p2 = new T.Mesh(new T.PlaneGeometry(1.4, 0.26), tm); p2.position.set(0, -0.79, 0); p2.rotation.x = Math.PI / 2; g.add(p2); }
    // searchlight
    const beam = new T.Mesh(new T.ConeGeometry(6, 40, 20, 1, true), M.beam); beam.position.set(0, -20, 0); const bp = new T.Group(); bp.position.set(0, -0.8, 1.7); bp.add(beam); g.add(bp); bp.visible = false;
    g.scale.setScalar(1.15); G.scene.add(g);
    return { mesh: g, rotor, tr, beam: bp, lr, lb };
  },
  buildJet() {
    const T = THREE, M = this.mat(), g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    const body = add(new T.CylinderGeometry(0.75, 0.9, 11, 14), M.grey, 0, 0, 0); body.rotation.x = Math.PI / 2;
    const nose = add(new T.ConeGeometry(0.75, 3.4, 14), M.grey, 0, 0, 7.2); nose.rotation.x = Math.PI / 2;
    add(new T.SphereGeometry(0.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, 0, 0.55, 3.6).scale.set(1, 0.9, 2.4);
    const wing = new T.Shape(); wing.moveTo(0, 2.5); wing.lineTo(5.6, -2.2); wing.lineTo(5.6, -3.2); wing.lineTo(0, -3.4); wing.closePath();
    for (const s of [1, -1]) { const w = new T.Mesh(new T.ExtrudeGeometry(wing, { depth: 0.16, bevelEnabled: false }), M.grey); w.rotation.x = -Math.PI / 2; w.scale.x = s; w.position.set(0, -0.15, 0); g.add(w);
      add(new T.CylinderGeometry(0.12, 0.12, 2.4, 8), M.dark, s * 3.6, -0.35, -0.6).rotation.x = Math.PI / 2;    // missiles under the wings
      const fin = add(new T.BoxGeometry(0.12, 2.0, 1.8), M.grey, s * 0.9, 1.0, -4.6); fin.rotation.z = s * 0.35;
      add(new T.BoxGeometry(2.6, 0.1, 1.4), M.grey, s * 1.6, 0, -4.9); }
    const can = add(new T.CylinderGeometry(0.6, 0.7, 0.3, 14), M.glow, 0, 0, -5.6); can.rotation.x = Math.PI / 2;
    const flame = add(new T.ConeGeometry(0.55, 2.6, 12, 1, true), new T.MeshBasicMaterial({ color: 0xff8030, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }), 0, 0, -7); flame.rotation.x = -Math.PI / 2;
    g.scale.setScalar(1.15); G.scene.add(g); return { mesh: g, flame };
  },
  dispose(a) { if (a && a.mesh) G.scene.remove(a.mesh); },
  // ---------- helpers ----------
  target() { const P = G.player, c = P.inCar; return c ? { x: c.x, y: (c.y || 0) + 1, z: c.z, vx: c.vx || Math.sin(c.h) * (c.speed || 0), vz: c.vz || Math.cos(c.h) * (c.speed || 0) } : { x: P.x, y: (P.y || 0) + 1.2, z: P.z, vx: P.vx || 0, vz: P.vz || 0 }; },
  quiet() { return (typeof Scene !== 'undefined' && Scene.active) || (typeof Cutscene !== 'undefined' && Cutscene.active) || !G.player.alive; },
  shootAt(ox, oy, oz, chance, dmg) {
    const P = G.player, t = this.target(), hit = Math.random() < chance;
    const mx = hit ? t.x : t.x + rand(-3, 3), my = hit ? t.y : t.y + rand(-1, 1), mz = hit ? t.z : t.z + rand(-3, 3);
    try { Effects.tracer(ox, oy, oz, mx, my, mz, 1, 0.75, 0.35); } catch (e) { }
    if (!hit) { try { Effects.dust(mx, World.groundY(mx, mz) + 0.1, mz); } catch (e) { } return; }
    if (P.inCar) { try { P.inCar.damage(dmg * 1.3, null); Effects.sparks(mx, my, mz, 3); } catch (e) { } if (Math.random() < 0.3) Combat.damagePlayer(dmg * 0.4, ox, oz, null); }
    else Combat.damagePlayer(dmg, ox, oz, null);
  },
  hurt(a, dmg) {
    if (!a || a.dead) return; a.hp -= dmg; a.flash = 0.1;
    if (a.hp <= 0) { a.dead = true; a.fallV = 0; try { HUD.banner(a.label || (a === this.heli ? 'HELICOPTER DOWN' : 'JET DOWN'), '', '#e67e22'); } catch (e) { } try { Effects.fireball(a.x, a.y, a.z, 3); Sound.explosion(a.x, a.y, a.z); } catch (e) { } }
  },
  // ---------- helicopter ----------
  spawnHeli() {
    const t = this.target(), a = rand(0, 6.283), m = this.buildHeli(); const h = Object.assign(m, { x: t.x + Math.cos(a) * 320, z: t.z + Math.sin(a) * 320, y: 70, vx: 0, vy: 0, vz: 0, h: 0, hp: 650, orbit: rand(0, 6.28), fireT: 3, burst: 0, burstT: 0, seen: false, leaving: false });
    this.heli = h; try { HUD.toast('🚁 Police helicopter inbound'); } catch (e) { }
  },
  stepHeli(dt) {
    const h = this.heli, P = G.player, t = this.target(), lvl = Wanted.level;
    h.rotor.rotation.y += dt * 38; h.tr.rotation.x += dt * 50; const blink = Math.floor(G.t * 4) % 2; h.lr.visible = !!blink; h.lb.visible = !blink;
    if (h.dead) {   // spinning crash
      h.fallV += 18 * dt; h.y -= h.fallV * dt; h.h += dt * 6; h.x += h.vx * dt * 0.5; h.z += h.vz * dt * 0.5; try { Effects.smoke(h.x, h.y, h.z, 1.2, 1.5); Effects.emit('fire', h.x, h.y, h.z, 0, 1, 0, 0.3, 1.2, 1, 0.5, 0.15); } catch (e) { }
      const gy = World.groundY(h.x, h.z); if (h.y < gy + 1.2) { try { Combat.explode(h.x, gy + 1, h.z, 9, 120, 'npc'); Debris.burst(h.x, gy + 1, h.z, 30, [0x1b2a4a, 0xeef1f5, 0x1a1d22], 14, 0.35); } catch (e) { } this.dispose(h); this.heli = null; this.heliT = 35; }
      this.sync(h); return;
    }
    h.leaving = lvl < 4;
    let tx, tz, ty;
    if (h.leaving) { const a = Math.atan2(h.x - t.x, h.z - t.z); tx = h.x + Math.sin(a) * 200; tz = h.z + Math.cos(a) * 200; ty = 110; if (Math.hypot(h.x - t.x, h.z - t.z) > 650) { this.dispose(h); this.heli = null; return; } }
    else { h.orbit += dt * 0.35; const track = h.seen || !Wanted.searching, lx = track ? t.x : Wanted.lastSeen.x, lz = track ? t.z : Wanted.lastSeen.z; tx = lx + Math.cos(h.orbit) * 26 + t.vx * 0.8; tz = lz + Math.sin(h.orbit) * 26 + t.vz * 0.8; ty = World.groundY(tx, tz) + 34; }
    const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(48, d * 1.4);
    const ax = (dx / d * sp - h.vx), az = (dz / d * sp - h.vz), acc = 16 * dt, al = Math.hypot(ax, az) || 1, k = Math.min(1, acc / al);
    h.vx += ax * k; h.vz += az * k; h.vy += ((ty - h.y) * 0.8 - h.vy) * Math.min(1, dt * 2);
    h.x += h.vx * dt; h.z += h.vz * dt; h.y += h.vy * dt; h.y = Math.max(h.y, World.groundY(h.x, h.z) + 22);
    const dp = Math.hypot(t.x - h.x, t.z - h.z), want = dp < 90 ? Math.atan2(t.x - h.x, t.z - h.z) : Math.atan2(h.vx, h.vz);
    let dh = want - h.h; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283; h.h += dh * Math.min(1, dt * 2.5);
    h.pitch = clamp((h.vx * Math.sin(h.h) + h.vz * Math.cos(h.h)) / 48, -1, 1) * 0.25; h.roll = clamp((h.vx * Math.cos(h.h) - h.vz * Math.sin(h.h)) / 48, -1, 1) * 0.3;
    // spotting: keeps the police on you while it has eyes on you
    h.seen = !h.leaving && dp < 95 && (() => { try { return World.losClear(h.x, h.y - 2, h.z, t.x, t.y, t.z); } catch (e) { return true; } })();
    if (h.seen && !this.quiet()) { Wanted.evadeT = Math.min(Wanted.evadeT, 0); Wanted.lastSeen = { x: t.x, z: t.z }; }
    // searchlight on at night, pointing at you
    try { const night = World.dayAmt ? World.dayAmt() < 0.35 : false; h.beam.visible = night && h.seen; if (h.beam.visible) { h.beam.lookAt(t.x, t.y, t.z); h.beam.rotateX(-Math.PI / 2); } } catch (e) { h.beam.visible = false; }
    // door gunner: accurate bursts
    if (h.seen && !this.quiet() && dp < 75) {
      if (h.burst > 0) { if ((h.burstT -= dt) <= 0) { h.burst--; h.burstT = 0.09; this.shootAt(h.x, h.y - 1, h.z, 0.42, 7); try { Sound.shot(WPN.smg || WPN.pistol, h.x, h.y, h.z); Effects.muzzle(h.x, h.y - 1, h.z); } catch (e) { } } }
      else if ((h.fireT -= dt) <= 0) { h.fireT = rand(2.2, 3.2); h.burst = 7; h.burstT = 0; }
    }
    if ((h.sndT = (h.sndT || 0) - dt) <= 0) { h.sndT = 0.09; try { Sound.burst(0.08, 70, 0.6, clamp(1 - dp / 260, 0, 1) * 0.35, 'lowpass', h.x, h.y, h.z, 0.4); } catch (e) { } }   // rotor thump
    this.sync(h);
  },
  // ---------- fighter jet ----------
  spawnJet() { const m = this.buildJet(), t = this.target(), a = rand(0, 6.283); this.jet = Object.assign(m, { x: t.x + Math.cos(a) * 900, z: t.z + Math.sin(a) * 900, y: 140, vx: 0, vy: 0, vz: 0, h: 0, hp: 380, phase: 'in', fireT: 0, shots: 0, missiles: 0 }); this.jet.h = Math.atan2(t.x - this.jet.x, t.z - this.jet.z);
    try { HUD.banner('FIGHTER JET INBOUND', 'Get under cover!', '#ff5252'); } catch (e) { } },
  stepJet(dt) {
    const j = this.jet, t = this.target(), lvl = Wanted.level, SP = 115;
    if (j.dead) { j.vy -= 20 * dt; j.x += j.vx * dt; j.z += j.vz * dt; j.y += j.vy * dt; try { Effects.smoke(j.x, j.y, j.z, 1.4, 1.5); Effects.emit('fire', j.x, j.y, j.z, 0, 0, 0, 0.3, 1.5, 1, 0.5, 0.15); } catch (e) { }
      const gy = World.groundY(j.x, j.z); if (j.y < gy + 1) { try { Combat.explode(j.x, gy + 1, j.z, 11, 150, 'npc'); } catch (e) { } this.dispose(j); this.jet = null; this.jetT = 45; } this.sync(j, true); return; }
    const dx = t.x - j.x, dz = t.z - j.z, dp = Math.hypot(dx, dz);
    if (lvl < 5 && j.phase !== 'leave') j.phase = 'leave';
    let want = Math.atan2(dx, dz), ty = 140;
    if (j.phase === 'in') { ty = dp < 700 ? World.groundY(t.x, t.z) + 32 : 140; if (dp < 420) { j.phase = 'run'; j.fireT = 0; j.shots = 0; j.missiles = 0; this.boom(j); } }
    else if (j.phase === 'run') {   // straight strafing run: cannon, then missiles
      want = j.h; ty = World.groundY(t.x, t.z) + 30;
      const ahead = (dx * Math.sin(j.h) + dz * Math.cos(j.h)) > 0;
      if (ahead && dp < 380 && !this.quiet()) { if ((j.fireT -= dt) <= 0 && dp > 60) { j.fireT = 0.05; this.shootAt(j.x, j.y - 0.6, j.z, 0.1, 7); if (j.shots++ % 3 === 0) try { Sound.shot(WPN.smg || WPN.pistol, j.x, j.y, j.z); } catch (e) { } }
        if (j.missiles < 2 && dp < 260) { j.missiles++; this.launch(j, t); } }
      if (!ahead && dp > 120) { j.phase = 'out'; j.outT = 6; }
    } else if (j.phase === 'out') { want = j.h; ty = 150; if ((j.outT -= dt) <= 0) { j.phase = 'in'; } }
    else if (j.phase === 'leave') { want = j.h; ty = 220; if (dp > 1500) { this.dispose(j); this.jet = null; return; } }
    let dh = want - j.h; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283; const turn = clamp(dh, -0.9 * dt, 0.9 * dt); j.h += turn; j.roll = clamp(-dh * 1.5, -1.2, 1.2);
    j.vx = Math.sin(j.h) * SP; j.vz = Math.cos(j.h) * SP; j.vy = clamp((ty - j.y) * 0.9, -40, 40);
    j.x += j.vx * dt; j.z += j.vz * dt; j.y += j.vy * dt; j.y = Math.max(j.y, World.groundY(j.x, j.z) + 22); j.pitch = -j.vy / SP;
    j.flame.scale.y = 0.8 + Math.random() * 0.5;
    if ((j.sndT = (j.sndT || 0) - dt) <= 0) { j.sndT = 0.12; try { Sound.burst(0.14, 160, 0.5, clamp(1 - dp / 600, 0, 1) * 0.4, 'lowpass', j.x, j.y, j.z, 0.5); } catch (e) { } }
    this.sync(j, true);
  },
  boom(j) { try { Sound.burst(0.7, 60, 0.7, 1, 'lowpass', j.x, j.y, j.z, 1); G.shake = Math.max(G.shake || 0, 0.5); } catch (e) { } },
  launch(j, t) {
    const T = THREE, m = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1.8, 8), this.mat().dark); m.rotation.x = Math.PI / 2; const g = new T.Group(); g.add(m); G.scene.add(g);
    const lead = 1.2; this.missiles.push({ g, x: j.x + rand(-2, 2), y: j.y - 1, z: j.z, tx: t.x + t.vx * lead + rand(-4, 4), ty: World.groundY(t.x, t.z) + 0.5, tz: t.z + t.vz * lead + rand(-4, 4), sp: 90, life: 6 });
  },
  stepMissiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) { const m = this.missiles[i]; m.life -= dt;
      const dx = m.tx - m.x, dy = m.ty - m.y, dz = m.tz - m.z, d = Math.hypot(dx, dy, dz) || 1, st = m.sp * dt;
      m.x += dx / d * st; m.y += dy / d * st; m.z += dz / d * st; m.g.position.set(m.x, m.y, m.z); m.g.lookAt(m.tx, m.ty, m.tz);
      try { Effects.smoke(m.x, m.y, m.z, 0.6, 0.8); Effects.emit('fire', m.x, m.y, m.z, 0, 0, 0, 0.08, 0.5, 1, 0.6, 0.2); } catch (e) { }
      if (d < st + 0.5 || m.life <= 0 || m.y < World.groundY(m.x, m.z) + 0.3) { try { Combat.explode(m.x, Math.max(m.y, World.groundY(m.x, m.z) + 0.5), m.z, 7, 90, 'npc'); } catch (e) { } G.scene.remove(m.g); this.missiles.splice(i, 1); } }
  },
  sync(a, plane) { const m = a.mesh; m.position.set(a.x, a.y, a.z); m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = a.h; m.rotation.x = plane ? (a.pitch || 0) : (a.pitch || 0); m.rotation.z = plane ? (a.roll || 0) : -(a.roll || 0); },
  // ---------- main ----------
  step(dt) {
    if (typeof G === 'undefined' || !G.player || G.mode !== 'play') return;
    dt = Math.min(dt, 0.05); const lvl = Wanted.level;
    if (this.heliT > 0) this.heliT -= dt; if (this.jetT > 0) this.jetT -= dt;
    if (lvl >= 4 && !this.heli && this.heliT <= 0 && !this.quiet()) this.spawnHeli();
    if (lvl >= 5 && !this.jet && this.jetT <= 0 && !this.quiet()) this.spawnJet();
    if (this.heli) this.stepHeli(dt);
    if (this.jet) this.stepJet(dt);
    if (this.missiles.length) this.stepMissiles(dt);
    if (!G.player.alive && (this.heli || this.jet)) { this.heliT = Math.max(this.heliT, 10); this.jetT = Math.max(this.jetT, 15); }
  }
};
(function () {
  if (typeof Wanted === 'undefined' || typeof Combat === 'undefined') return;
  const wu = Wanted.update.bind(Wanted); Wanted.update = function (dt) { const r = wu(dt); try { Air.step(dt); } catch (e) { if (!Air._warned) { Air._warned = true; console.warn('[Air]', e); } } return r; };
  // bullets can hit the aircraft
  const re = Combat.rayEntities.bind(Combat); Combat.rayEntities = function (ox, oy, oz, dx, dy, dz, maxT, ignore) {
    const best = re(ox, oy, oz, dx, dy, dz, maxT, ignore);
    try { for (const [a, r] of [[Air.heli, 3.2], [Air.jet, 3.4], [typeof SkyFort !== 'undefined' ? SkyFort.gov : null, 5.2]]) { if (!a || a.dead) continue; const fx = ox - a.x, fy = oy - a.y, fz = oz - a.z, b = fx * dx + fy * dy + fz * dz, c = fx * fx + fy * fy + fz * fz - r * r, disc = b * b - c; if (disc < 0) continue; const t = -b - Math.sqrt(disc);
        if (t > 0 && t < best.t) { if (Air._w) { const w = Air._w; Air.hurt(a, w.dmg ? Math.min(w.dmg, 60) : 14); try { Effects.sparks(ox + dx * t, oy + dy * t, oz + dz * t, 4); HUD.hitmark(a.dead ? 'kill' : 'hit'); } catch (e) { } }
          return { t, kind: 'air', obj: a, head: false }; } } } catch (e) { }
    return best; };
  const fi = Combat.fire.bind(Combat); Combat.fire = function (shooter, w, ox, oy, oz, tx, ty, tz, isPlayer) { Air._w = isPlayer ? w : null; try { return fi(shooter, w, ox, oy, oz, tx, ty, tz, isPlayer); } finally { Air._w = null; } };
  // explosions hurt them too
  const ex = Combat.explode.bind(Combat); Combat.explode = function (x, y, z, R, dmg, src) { const r = ex.apply(Combat, arguments); try { for (const a of [Air.heli, Air.jet, typeof SkyFort !== 'undefined' ? SkyFort.gov : null]) { if (!a || a.dead) continue; const d = Math.hypot(a.x - x, a.y - y, a.z - z); if (d < R * 1.8 && src !== 'npc') Air.hurt(a, (dmg || 80) * 3 * (1 - d / (R * 1.8))); } } catch (e) { } return r; };
})();

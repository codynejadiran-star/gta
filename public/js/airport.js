'use strict';
/* ================= Halcyon International: airport, a flyable stunt plane ================= */
const RUNWAY = { x0: -380, x1: 380, z: -960, w: 46 };
const PLANE_DEF = { id: 'skylark', name: 'Halcyon Skylark', sound: 'i4' };

const Airport = {
  plane: null,
  build(scene) {
    const T = THREE, gb = new GeoBuilder(), grass = new GeoBuilder(), asph = new GeoBuilder(), marks = new GeoBuilder(), walls = new GeoBuilder();
    const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], WH = [1, 1, 1];
    const solid = (x0, z0, x1, z1, h, mc) => { const o = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, mc }; World.addCollider(o); return o; };
    // ground: airfield grass, runway, taxiway, apron and access road
    grass.box((AIR.x0 + AIR.x1) / 2, -0.5, (AIR.z0 - CITY.land) / 2, AIR.x1 - AIR.x0, 1, -CITY.land - AIR.z0, WH, { wuv: 7 });
    const A = (x0, z0, x1, z1) => asph.box((x0 + x1) / 2, -0.47, (z0 + z1) / 2, x1 - x0, 1, z1 - z0, WH, { wuv: 9 });
    A(RUNWAY.x0, RUNWAY.z - RUNWAY.w / 2, RUNWAY.x1, RUNWAY.z + RUNWAY.w / 2);           // runway
    A(-340, -900, 340, -880);                                                          // parallel taxiway
    for (const x of [-330, 0, 330]) A(x - 10, -937, x + 10, -880);                     // connectors
    A(-230, -880, 400, -770);                                                          // apron
    A(-12, -770, 12, -640);                                                            // access road to the city
    const Y = 0.05, W = hex(0xf2f2f2), Yl = hex(0xe5c13a);
    for (let x = RUNWAY.x0 + 40; x < RUNWAY.x1 - 40; x += 30) marks.flat(x, Y, RUNWAY.z, 15, 0.9, W);                 // centreline
    for (const s of [1, -1]) { marks.flat(0, Y, RUNWAY.z + s * (RUNWAY.w / 2 - 1.5), RUNWAY.x1 - RUNWAY.x0 - 8, 0.6, W);   // edge lines
      for (let k = -7; k <= 7; k++) if (k) marks.flat(s * (RUNWAY.x1 - 14), Y, RUNWAY.z + k * 2.8, 22, 1.6, W);       // thresholds
      marks.flat(s * (RUNWAY.x1 - 70), Y, RUNWAY.z + 7, 30, 4, W); marks.flat(s * (RUNWAY.x1 - 70), Y, RUNWAY.z - 7, 30, 4, W); }   // touchdown zone
    for (let x = -330; x <= 330; x += 6) marks.flat(x, Y, -890, 3, 0.3, Yl);
    for (const x of [-330, 0, 330]) for (let z = -932; z < -893; z += 6) marks.flat(x, Y, z, 0.3, 3, Yl);
    for (let k = 0; k < 6; k++) { const x = -150 + k * 45; marks.flat(x, Y, -805, 0.4, 50, Yl); }               // stands
    // terminal: long glass hall with an overhanging roof and a jet-bridge stub per stand
    const t0 = -210, t1 = 120, tz0 = -770, tz1 = -722;
    walls.box((t0 + t1) / 2, 7, (tz0 + tz1) / 2, t1 - t0, 14, tz1 - tz0, hex(0x9fc3d6), { top: false, uv: true });
    gb.box((t0 + t1) / 2, 14.6, (tz0 + tz1) / 2, t1 - t0 + 8, 1.2, tz1 - tz0 + 10, hex(0xe9ecef));
    for (let x = t0 + 10; x < t1; x += 20) gb.box(x, 7, tz0 - 4, 0.8, 14, 0.8, hex(0xd5d8dc));
    for (let k = 0; k < 6; k++) { const x = -150 + k * 45; gb.box(x, 5, tz0 - 9, 3.2, 3.2, 18, hex(0xcfd3d6)); }
    solid(t0, tz0, t1, tz1, 15, '#c9d6de');
    // control tower
    const towX = 170, towZ = -745;
    { const sh = new T.Mesh(new T.CylinderGeometry(2.6, 3.4, 38, 16), new T.MeshLambertMaterial({ color: 0xe6e6e2, map: Tex.gravel() })); sh.position.set(towX, 19, towZ); sh.castShadow = true; scene.add(sh);
      const cab = new T.Mesh(new T.CylinderGeometry(6.5, 5, 5, 10), new T.MeshPhongMaterial({ color: 0x1d3a52, shininess: 90, specular: 0x88aacc, emissive: 0x0c2233 })); cab.position.set(towX, 40.5, towZ); scene.add(cab); this.towerCab = cab;
      const top = new T.Mesh(new T.CylinderGeometry(7, 7, 0.8, 10), new T.MeshLambertMaterial({ color: 0xf2f2f2 })); top.position.set(towX, 43.4, towZ); scene.add(top);
      const ant = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 8, 6), new T.MeshLambertMaterial({ color: 0xbbbbbb })); ant.position.set(towX, 47.8, towZ); scene.add(ant);
      World.addCollider({ circle: true, x: towX, z: towZ, r: 3.4, h: 44, minX: towX - 4, maxX: towX + 4, minZ: towZ - 4, maxZ: towZ + 4 }); }
    // hangars with curved roofs
    const hangarMat = new T.MeshLambertMaterial({ color: 0xc3c8cc, map: Tex.wall('metal', false) });
    for (const hx of [235, 300, 365]) { const hw = 52, hd = 44, hz = -790;
      const roof = new T.Mesh(new T.CylinderGeometry(hw / 2, hw / 2, hd, 24, 1, true, -Math.PI / 2, Math.PI), hangarMat); hangarMat.side = T.DoubleSide;
      roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.42); roof.position.set(hx, 0.1, hz); roof.castShadow = true; roof.receiveShadow = true; scene.add(roof);
      solid(hx - hw / 2 + 2, hz - hd / 2, hx + hw / 2 - 2, hz - hd / 2 + 2, 10, '#b7bcc0'); solid(hx - hw / 2, hz - hd / 2, hx - hw / 2 + 2, hz + hd / 2, 6, '#b7bcc0'); solid(hx + hw / 2 - 2, hz - hd / 2, hx + hw / 2, hz + hd / 2, 6, '#b7bcc0'); }
    // runway edge lights (glow at night)
    const lights = []; for (let x = RUNWAY.x0; x <= RUNWAY.x1; x += 30) for (const s of [1, -1]) lights.push([x, RUNWAY.z + s * (RUNWAY.w / 2 + 1)]);
    this.lightMat = new T.MeshBasicMaterial({ color: 0xffe9b0 });
    const li = new T.InstancedMesh(new T.SphereGeometry(0.35, 6, 5), this.lightMat, lights.length); const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1), ps = new T.Vector3();
    lights.forEach(([x, z], i) => { ps.set(x, 0.4, z); m4.compose(ps, q, sc); li.setMatrixAt(i, m4); }); scene.add(li);
    // windsock + perimeter fence
    gb.box(RUNWAY.x1 - 30, 3, RUNWAY.z - 40, 0.2, 6, 0.2, hex(0xdddddd)); gb.box(RUNWAY.x1 - 28, 5.6, RUNWAY.z - 40, 4, 0.9, 0.9, hex(0xff6a00));
    for (const z of [AIR.z0 + 1]) gb.box(0, 1.2, z, AIR.x1 - AIR.x0 - 2, 2.4, 0.1, hex(0x9aa0a6));
    // parked airliners (static)
    this.liners = []; for (const [x, c] of [[-150, 0x1d6fb8], [-60, 0xc0392b], [30, 0x16a085]]) { const m = this.liner(c); m.position.set(x, 0, -820); m.rotation.y = Math.PI; scene.add(m); solid(x - 17, -840, x + 17, -800, 6, '#e8e8e8'); }
    const mk = (b, mat) => { const m = new T.Mesh(b.geometry(), mat); m.receiveShadow = true; m.castShadow = mat !== this._flatMat; scene.add(m); return m; };
    mk(grass, new T.MeshLambertMaterial({ vertexColors: true, map: Tex.grass() })); mk(asph, new T.MeshPhongMaterial({ vertexColors: true, map: Tex.asphalt(), shininess: 30, specular: 0x000000 }));
    this._flatMat = new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mk(marks, this._flatMat).renderOrder = 1;
    mk(gb, new T.MeshLambertMaterial({ vertexColors: true })); mk(walls, World.winMats[0] || new T.MeshLambertMaterial({ vertexColors: true }));
    this.drawMap();
  },
  liner(color) { // a generic twin-engine airliner in "Halcyon Air" colours
    const T = THREE, g = new T.Group(), white = new T.MeshPhongMaterial({ color: 0xf4f6f8, shininess: 70, specular: 0x666666 }), liv = new T.MeshPhongMaterial({ color, shininess: 60 }), dark = new T.MeshLambertMaterial({ color: 0x2a2f36 });
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
    add(new T.CylinderGeometry(2.1, 2.1, 30, 16), white, 0, 4, 0, Math.PI / 2);
    add(new T.SphereGeometry(2.1, 16, 10), white, 0, 4, 15, 0, 0, 0, 1, 1, 1.6); add(new T.ConeGeometry(2.1, 6, 16), white, 0, 4.4, -18, -Math.PI / 2);
    add(new T.BoxGeometry(4.3, 0.6, 30.2), liv, 0, 3.3, 0);                                           // belly stripe
    add(new T.BoxGeometry(34, 0.45, 5), white, 0, 3, 1, 0, 0, 0); add(new T.BoxGeometry(12, 0.3, 3), white, 0, 5, -18);
    add(new T.BoxGeometry(0.4, 7, 5), liv, 0, 8, -18.5);                                              // tail fin
    for (const s of [1, -1]) { add(new T.CylinderGeometry(1.1, 1.1, 4, 12), dark, s * 7, 2.2, 2.5, Math.PI / 2); add(new T.CylinderGeometry(0.12, 0.12, 2.2, 6), dark, s * 3, 1.1, -1); }
    add(new T.CylinderGeometry(0.15, 0.15, 2.2, 6), dark, 0, 1.1, 12);
    for (let k = -10; k <= 11; k += 1.6) for (const s of [1, -1]) add(new T.BoxGeometry(0.05, 0.4, 0.5), dark, s * 2.08, 4.9, k);   // cabin windows
    return g;
  },
  drawMap() {
    const g = World.mapG; if (!g) return; const [PX, PZ, R] = World.mapP;
    g.fillStyle = '#d9c796'; R(AIR.x0 - 6, AIR.z0 - 6, AIR.x1 + 6, -CITY.land);
    g.fillStyle = '#5f8a4a'; R(AIR.x0, AIR.z0, AIR.x1, -CITY.land);
    g.fillStyle = '#3e3f45'; R(RUNWAY.x0, RUNWAY.z - RUNWAY.w / 2, RUNWAY.x1, RUNWAY.z + RUNWAY.w / 2); R(-340, -900, 340, -880); R(-230, -880, 400, -770); R(-12, -770, 12, -640); for (const x of [-330, 0, 330]) R(x - 10, -937, x + 10, -880);
    g.fillStyle = '#ffffff'; for (let x = RUNWAY.x0 + 40; x < RUNWAY.x1 - 40; x += 30) R(x - 7, RUNWAY.z - 0.6, x + 7, RUNWAY.z + 0.6);
    g.fillStyle = '#c9d6de'; R(-210, -770, 120, -722); g.fillStyle = '#b7bcc0'; for (const hx of [235, 300, 365]) R(hx - 26, -812, hx + 26, -768);
    g.fillStyle = '#e8e8e8'; for (const x of [-150, -60, 30]) { R(x - 2, -836, x + 2, -804); R(x - 17, -822, x + 17, -818); }
  },
  /* ---------- the flyable plane ---------- */
  makePlane() {
    const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body);
    const red = new T.MeshPhongMaterial({ color: 0xd7262e, shininess: 80, specular: 0x777777 }), cream = new T.MeshPhongMaterial({ color: 0xf3ead6, shininess: 60 }), dark = new T.MeshLambertMaterial({ color: 0x1e2226 }), glass = new T.MeshPhongMaterial({ color: 0x223344, transparent: true, opacity: 0.6, shininess: 100, specular: 0xaaccff });
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; body.add(o); return o; };
    add(new T.CylinderGeometry(0.55, 0.32, 6.2, 12), red, 0, 1.4, -0.4, Math.PI / 2); add(new T.SphereGeometry(0.56, 12, 8), red, 0, 1.4, 2.7);
    add(new T.CylinderGeometry(0.35, 0.56, 0.6, 12), dark, 0, 1.4, 3.1, Math.PI / 2);
    add(new T.BoxGeometry(9.4, 0.14, 1.5), cream, 0, 1.1, 0.8); for (const s of [1, -1]) add(new T.BoxGeometry(0.2, 0.15, 1.52), red, s * 4.5, 1.11, 0.8);
    add(new T.BoxGeometry(3.4, 0.1, 0.9), cream, 0, 1.55, -3.3); add(new T.BoxGeometry(0.1, 1.3, 1.0), red, 0, 2.1, -3.4);
    add(new T.SphereGeometry(0.5, 12, 8, 0, TAU, 0, Math.PI / 2), glass, 0, 1.8, 0.5).scale.set(0.9, 0.9, 1.6);
    for (const s of [1, -1]) { add(new T.CylinderGeometry(0.05, 0.05, 1.1, 6), dark, s * 0.9, 0.6, 1.5, 0, 0, s * 0.35); add(new T.CylinderGeometry(0.32, 0.32, 0.16, 14), dark, s * 1.08, 0.32, 1.5, 0, 0, Math.PI / 2); }
    add(new T.CylinderGeometry(0.14, 0.14, 0.1, 10), dark, 0, 0.25, -3.3, 0, 0, Math.PI / 2);
    const prop = new T.Group(); prop.position.set(0, 1.4, 3.45); body.add(prop);
    for (const a of [0, Math.PI]) { const b = new T.Mesh(new T.BoxGeometry(0.16, 1.9, 0.05), dark); b.position.y = 0; b.rotation.z = a; prop.add(b); }
    const disc = new T.Mesh(new T.CircleGeometry(1.0, 20), new T.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false })); prop.add(disc);
    return { g, body, prop, disc };
  },
  spawnPlane() {
    if (this.plane) { G.scene.remove(this.plane.mesh.g); }
    const mesh = this.makePlane(); G.scene.add(mesh.g);
    this.plane = { mesh, x: 340, y: 0, z: -955, yaw: -Math.PI / 2, pitch: 0, roll: 0, v: 0, thr: 0, ground: true, hp: 100, q: new THREE.Quaternion() };
    this.place();
  },
  place() { const p = this.plane; const e = new THREE.Euler(-p.pitch, p.yaw, -p.roll, 'YXZ'); p.q.setFromEuler(e); p.mesh.g.position.set(p.x, p.y, p.z); p.mesh.g.quaternion.copy(p.q); },
  near() { const P = G.player, p = this.plane; return p && !Flight.active && !P.inCar && p.ground && dist2(P.x, P.z, p.x, p.z) < 36; },
  update(dt) {
    if (!this.plane && G.scene) this.spawnPlane();
    const p = this.plane; if (!p) return;
    if (!Flight.active && p.wreck && (p.wreckT -= dt) <= 0) this.spawnPlane();
    if (this.lightMat) { const n = G.nightAmt || 0; this.lightMat.color.setRGB(0.5 + n * 0.5, 0.45 + n * 0.45, 0.3 + n * 0.3); }
    if (!Flight.active && !p.wreck && this.near()) HUD.help('Press F to fly the Halcyon Skylark', 'plane'); else HUD.help(null, 'plane');
  }
};

/* ---------- flight model (arcade): mouse pitches & rolls, W/S throttle, A/D rudder ---------- */
const Flight = {
  active: false, camQ: null,
  enter() {
    const P = G.player, p = Airport.plane; if (!p || p.wreck) return;
    this.active = true; P.H.root.visible = false; Player.lock = null; HUD.help(null, 'plane');
    $('flighthud').style.display = 'block'; document.body.classList.add('flying');
    HUD.toast('Skylark: W/S throttle · mouse back = climb, sideways = roll · A/D rudder · F to get out once stopped'); Sound.pass();
    if (!this.taught) { this.taught = true; setTimeout(() => HUD.subtitle('Russel (radio)', 'You\'re flying now?! Brother Amen will see you up there. Throttle up with W, then pull the mouse back once you\'re fast.', 8), 1200); }
  },
  exit(crashed) {
    const P = G.player, p = Airport.plane; this.active = false; $('flighthud').style.display = 'none'; document.body.classList.remove('flying'); HUD.help(null, 'plane');
    if (!p) return; const side = new THREE.Vector3(-2.8, 0, 0).applyQuaternion(p.q);
    P.x = p.x + (crashed ? 0 : side.x); P.z = p.z + (crashed ? 0 : side.z); const r = World.collideCircle(P.x, P.z, 0.5, 0); P.x = r.x; P.z = r.z; P.y = World.groundY(P.x, P.z);
    P.H.root.visible = true; P.H.root.position.set(P.x, P.y, P.z); Sound.setEngine(false, 0, 0); Cam.yaw = p.yaw;
  },
  crash(why) {
    const p = Airport.plane; if (!p || p.wreck) return; p.wreck = true; p.wreckT = 25; p.thr = 0;
    Combat.explode(p.x, Math.max(0.5, p.y), p.z, 9, 0, null, true); Effects.smoke && Effects.smoke(p.x, p.y + 1, p.z, 1, 1);
    p.mesh.body.traverse(o => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.25); } });
    p.y = Math.max(World.groundY(p.x, p.z), p.y); if (World.inWater(p.x, p.z)) p.mesh.g.visible = false;
    this.exit(true); const P = G.player; if (P.alive) { Combat.damagePlayer(why === 'soft' ? 25 : 65, p.x, p.z, null); if (P.alive && P.knockdown) P.knockdown(0, 3, 0, 2); }
    HUD.toast(why === 'water' ? 'Splashdown. The Skylark is sleeping with the fishes.' : 'The Skylark is wrecked. Another will be at the airport soon.');
  },
  update(dt) {
    const P = G.player, p = Airport.plane, K = Input; if (!p) { this.active = false; return; }
    if (!P.alive) { this.exit(true); return; }
    // controls
    if (K.down('KeyW') || K.down('ShiftLeft')) p.thr = Math.min(1, p.thr + dt * 0.6); if (K.down('KeyS') || K.down('ControlLeft')) p.thr = Math.max(0, p.thr - dt * 0.8);
    const mdx = K.mouse.dx || 0, mdy = K.mouse.dy || 0;
    const pitchIn = clamp(mdy * 0.006 + ((K.down('ArrowDown') ? 1 : 0) - (K.down('ArrowUp') ? 1 : 0)) * dt * 1.4, -0.05, 0.05) * (G.invertY ? -1 : 1);   // mouse back (down) = nose up, like a joystick
    const rollIn = clamp(mdx * 0.006 + ((K.down('ArrowRight') ? 1 : 0) - (K.down('ArrowLeft') ? 1 : 0)) * dt * 2.2, -0.08, 0.08);
    const yawIn = ((K.down('KeyD') ? 1 : 0) - (K.down('KeyA') ? 1 : 0)) * dt * 0.7;
    const stall = 24, maxV = 72, thrust = 15 * p.thr, ctrl = clamp(p.v / stall, 0, 1);
    if (p.ground) {
      p.yaw -= yawIn * clamp(p.v / 8, 0.2, 1) * 1.6; p.roll *= 0.8;
      if (pitchIn > 0 && p.v > stall * 0.85) p.pitch = Math.min(0.3, p.pitch + pitchIn + dt * 0.4); else p.pitch = Math.max(0, p.pitch - dt * 0.6);
      p.v = clamp(p.v + (thrust - 0.0028 * p.v * p.v - 0.02 * p.v - (p.thr < 0.05 ? 4 : 0.5)) * dt, 0, maxV * 0.75);
      if (p.v > stall && p.pitch > 0.08) { p.ground = false; HUD.toast('Airborne!'); }
      if (p.v > stall * 1.05 && !this._rotHint) { this._rotHint = true; HUD.toast('Fast enough — pull the mouse back (or ↓) to take off'); }
      if (K.hit('KeyF') || K.hit('Enter')) { if (p.v < 4) { this.exit(false); return; } else HUD.toast('Slow down first (S)'); }
    } else {
      p.pitch = clamp(p.pitch + pitchIn * (0.4 + ctrl * 0.8), -1.35, 1.35); p.roll += rollIn * (0.4 + ctrl * 0.9); if (Math.abs(p.roll) > Math.PI) p.roll -= Math.sign(p.roll) * TAU;
      p.yaw -= yawIn + Math.sin(p.roll) * Math.cos(p.pitch) * dt * 0.9 * ctrl;                    // banked turn
      if (!mdx && !K.down('ArrowLeft') && !K.down('ArrowRight')) p.roll *= Math.pow(0.55, dt);   // gentle self-levelling
      p.v = clamp(p.v + (thrust - 0.0028 * p.v * p.v - 9.8 * Math.sin(p.pitch) * 0.9) * dt, 0, maxV);
      if (p.v < stall) p.pitch = Math.max(-1.2, p.pitch - (1 - p.v / stall) * dt * 0.9);         // stall: nose drops
      if (K.hit('KeyF')) HUD.toast('Land and stop first — no parachute in this one.');
    }
    // move along the nose, with a little sink when slow
    const fx = Math.sin(p.yaw) * Math.cos(p.pitch), fy = Math.sin(p.pitch), fz = Math.cos(p.yaw) * Math.cos(p.pitch);
    p.x += fx * p.v * dt; p.z += fz * p.v * dt;
    const gy = World.groundY(p.x, p.z);
    if (!p.ground) { p.y += fy * p.v * dt - (1 - clamp(p.v / stall, 0, 1)) * 9 * dt;
      if (p.y <= gy + 0.02) { const sink = -(fy * p.v - (1 - clamp(p.v / stall, 0, 1)) * 9);
        if (World.inWater(p.x, p.z)) { this.crash('water'); return; }
        if (sink < 6 && Math.abs(p.roll) < 0.35 && p.pitch > -0.2) { p.ground = true; p.y = gy; p.pitch = Math.max(0, p.pitch); p.roll = 0; HUD.toast('Nice landing.'); Activities.addXP(60, 'landing'); }
        else { this.crash(); return; } } }
    else { p.y = gy; if (World.inWater(p.x, p.z) && p.v > 1) { this.crash('water'); return; } }
    // buildings, towers and trees
    const r = World.collideCircle(p.x, p.z, 3.2, p.y + 0.6); if (r.hit && (Math.abs(r.x - p.x) > 0.01 || Math.abs(r.z - p.z) > 0.01)) { if (p.ground && p.v < 6) { p.x = r.x; p.z = r.z; p.v = 0; } else { this.crash(); return; } }
    if (p.y > 600) p.y = 600;
    Airport.place(); p.mesh.prop.rotation.z += (6 + p.thr * 60) * dt; p.mesh.disc.material.opacity = clamp(p.thr * 0.35, 0, 0.3);
    // the player rides along (minimap, streaming, multiplayer)
    P.x = p.x; P.z = p.z; P.y = p.y; P.h = p.yaw;
    Sound.setEngine(true, 0.55 + p.thr * 0.8, p.thr, PLANE_DEF); Sound.setRoad(p.ground ? p.v : 0);
    // chase camera
    const C = G.camera, back = new THREE.Vector3(0, 3.2, -13).applyQuaternion(p.q), want = new THREE.Vector3(p.x + back.x, p.y + 1.4 + back.y, p.z + back.z);
    if (want.y < World.groundY(want.x, want.z) + 1) want.y = World.groundY(want.x, want.z) + 1;
    C.position.lerp(want, 1 - Math.pow(0.0005, dt)); const look = new THREE.Vector3(0, 1.6, 8).applyQuaternion(p.q); C.up.set(0, 1, 0); C.lookAt(p.x + look.x, p.y + look.y, p.z + look.z);
    const fov = 70 + clamp(p.v / maxV, 0, 1) * 12; if (Math.abs(C.fov - fov) > 0.1) { C.fov = fov; C.updateProjectionMatrix(); }
    const ld = new THREE.Vector3(); C.getWorldDirection(ld); G.cam = { x: C.position.x, y: C.position.y, z: C.position.z, lx: ld.x, ly: ld.y, lz: ld.z, yaw: p.yaw };
    $('fhSpd').textContent = Math.round(p.v * 3.6); $('fhAlt').textContent = Math.round(p.y); $('fhThr').style.width = Math.round(p.thr * 100) + '%';
    $('fhWarn').textContent = !p.ground && p.v < stall * 1.05 ? 'STALL' : p.y < 25 && !p.ground && fy < -0.25 ? 'PULL UP' : '';
  }
};

'use strict';
/* ================= Fort Garrison: military base (south-east corner) + tank gunnery ================= */
// The four city blocks in MIL_BLOCKS (world.js) are left as bare concrete by World.build; this module fences them
// and fills them in. Interiors: A (14,14) HQ & barracks · B (15,14) motor pool · C (14,15) helipad & radar · D (15,15) hangars.
const FORT = { cx: nodeC(15), cz: nodeC(15), name: 'Fort Garrison' };
const fortBlock = (bi, bj) => ({ x0: nodeC(bi) + CITY.RH + CITY.SW, x1: nodeC(bi + 1) - CITY.RH - CITY.SW, z0: nodeC(bj) + CITY.RH + CITY.SW, z1: nodeC(bj + 1) - CITY.RH - CITY.SW });

const Base = {
  slots: [], rects: [], circles: [], scanT: 0, warned: false, alerted: false, warnT: 0, outT: 99, dish: null, beacons: [],
  inside(x, z) { const b = World.blockAt(x, z); if (!b || b.zone !== 'mil') return false; return x > b.x0 + CITY.SW && x < b.x1 - CITY.SW && z > b.z0 + CITY.SW && z < b.z1 - CITY.SW; },
  build(scene) {
    const T = THREE, gb = new GeoBuilder(), walls = new GeoBuilder(), fence = new GeoBuilder(), marks = new GeoBuilder();
    const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    const OL = 0x5b6142, DK = 0x2b2e26, CON = 0xb9b6a6, SAND = 0xb59b6a;
    const solid = (x0, z0, x1, z1, h, mc) => { const o = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, mc }; World.addCollider(o); this.rects.push(o); return o; };
    const post = (x, z, r, h) => World.addCollider({ circle: true, x, z, r, h, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
    const bld = (x0, z0, x1, z1, h, col, mc) => { walls.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, hex(col), { top: false, uv: true }); gb.box((x0 + x1) / 2, h + 0.2, (z0 + z1) / 2, x1 - x0 + 0.4, 0.4, z1 - z0 + 0.4, hex(0x5a5a52)); solid(x0, z0, x1, z1, h, mc || '#8c8a6e'); };
    const sandbags = (x0, z0, x1, z1) => { gb.box((x0 + x1) / 2, 0.5, (z0 + z1) / 2, x1 - x0, 1, z1 - z0, hex(SAND), { wuv: 1 }); solid(x0, z0, x1, z1, 1.05, '#b59b6a'); };
    // ---- perimeter fences with gates ----
    const H = 3.1;
    const seg = (ax, az, bx, bz) => { // axis-aligned run of chain-link with posts and razor wire
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.5) return; const cx = (ax + bx) / 2, cz = (az + bz) / 2, alongX = Math.abs(bx - ax) > Math.abs(bz - az);
      fence.box(cx, H / 2, cz, alongX ? len : 0.04, H, alongX ? 0.04 : len, [1, 1, 1], { wuv: 2.4, top: false });
      for (let t = 0; t <= len; t += 3) { const px = alongX ? Math.min(ax, bx) + t : ax, pz = alongX ? az : Math.min(az, bz) + t; gb.box(px, H / 2 + 0.2, pz, 0.12, H + 0.4, 0.12, hex(0x5b5e60)); }
      for (const y of [H + 0.1, H + 0.35]) gb.box(cx, y, cz, alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, hex(0x3a3c3e));
      solid(alongX ? Math.min(ax, bx) : ax - 0.2, alongX ? az - 0.2 : Math.min(az, bz), alongX ? Math.max(ax, bx) : ax + 0.2, alongX ? az + 0.2 : Math.max(az, bz), H + 0.4, '#3b3d33');
    };
    const side = (ax, az, bx, bz, gate, bc) => { // gate = [centre, width] measured along the side; bc = block centre
      if (!gate) return seg(ax, az, bx, bz);
      const alongX = az === bz, [gc, gw] = gate;
      const g0 = gc - gw / 2, g1 = gc + gw / 2;
      if (alongX) { seg(ax, az, g0, az); seg(g1, az, bx, az); } else { seg(ax, az, ax, g0); seg(ax, g1, ax, bz); }
      // gatehouse (just inside the fence) + raised boom on one side of the opening
      const bx0 = alongX ? g0 - 2.6 : ax + (bc[0] > ax ? 0.6 : -2.6), bz0 = alongX ? az + (bc[1] > az ? 0.6 : -2.6) : g0 - 2.6;
      gb.box(bx0 + 1, 1.3, bz0 + 1, 2, 2.6, 2, hex(0xdcd6c0)); gb.box(bx0 + 1, 2.75, bz0 + 1, 2.5, 0.3, 2.5, hex(DK)); solid(bx0, bz0, bx0 + 2, bz0 + 2, 2.9, '#dcd6c0');
      const px = alongX ? g0 + 0.3 : ax, pz = alongX ? az : g0 + 0.3;
      for (let k = 0; k < 6; k++) gb.box(px, 1.1 + k * 0.7, pz, 0.16, 0.7, 0.16, hex(k % 2 ? 0xffffff : 0xc0392b));   // boom, raised
      for (const v of [g0 - 0.4, g1 + 0.4]) gb.box(alongX ? v : ax, 1.6, alongX ? az : v, 0.5, 3.2, 0.5, hex(0x8a8a80));
      this.beacons.push([px, 5.4, pz]);
    };
    const blocks = { A: fortBlock(14, 14), B: fortBlock(15, 14), C: fortBlock(14, 15), D: fortBlock(15, 15) };
    const fenceBlock = (b, g) => { const bc = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; side(b.x0, b.z0, b.x1, b.z0, g.N, bc); side(b.x0, b.z1, b.x1, b.z1, g.S, bc); side(b.x0, b.z0, b.x0, b.z1, g.W, bc); side(b.x1, b.z0, b.x1, b.z1, g.E, bc); };
    const board = (x, z, ry, title, subt) => { // free-standing sign on two posts
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#2f3a24'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#f5d78e'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
      g.fillStyle = '#fff'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.fillText(title, 256, 66); g.font = 'italic 24px Georgia, serif'; g.fillStyle = '#f5d78e'; g.fillText(subt, 256, 104);
      const m = new T.Mesh(new T.PlaneGeometry(9, 2.25), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide })); m.position.set(x, 4.4, z); m.rotation.y = ry; scene.add(m);
      const sx = Math.cos(ry), sz = -Math.sin(ry); for (const k of [-3.9, 3.9]) gb.box(x + sx * k, 2.7, z + sz * k, 0.2, 5.4, 0.2, hex(DK)); };
    const { A, B, C, D } = blocks;
    fenceBlock(A, { E: [A.z0 + 29, 12], S: [A.x0 + 29, 12] });
    fenceBlock(B, { W: [B.z0 + 29, 12], S: [B.x0 + 29, 16] });
    fenceBlock(C, { N: [C.x0 + 39, 14], E: [C.z0 + 29, 12] });
    fenceBlock(D, { N: [D.x0 + 29, 16], W: [D.z0 + 19, 12] });
    // ---- A: headquarters, barracks, flag ----
    bld(A.x0 + 4, A.z0 + 4, A.x0 + 36, A.z0 + 22, 9, 0xc9c2a8, '#9d977f');
    World.makeSign(scene, { name: 'FORT GARRISON', sub: 'Halcyon Guard · Command', color: '#2f3a24', icon: '', side: 'E' }, A.x0 + 4, A.x0 + 36, A.z0 + 4, A.z0 + 22);   // HQ front, facing the yard
    bld(A.x0 + 4, A.z0 + 36, A.x1 - 4, A.z0 + 46, 5, 0xb8b29a);
    bld(A.x1 - 16, A.z0 + 4, A.x1 - 4, A.z0 + 26, 5, 0xb8b29a);
    { const fx = A.x0 + 10, fz = A.z1 - 6; gb.box(fx, 7, fz, 0.18, 14, 0.18, hex(0xdddddd)); post(fx, fz, 0.2, 14);
      const c = document.createElement('canvas'); c.width = 128; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#2f3a24'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#f5d78e'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 11 : 27; g.lineTo(64 + Math.cos(a) * r, 42 + Math.sin(a) * r); } g.fill();
      const flag = new T.Mesh(new T.PlaneGeometry(3.2, 2, 8, 1), new T.MeshLambertMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide })); flag.position.set(fx + 1.7, 12.8, fz); scene.add(flag); this.flag = flag; }
    sandbags(A.x0 + 40, A.z1 - 8, A.x0 + 52, A.z1 - 7);
    // ---- outer road-side signs ----
    board(A.x0 + 29, A.z0 - 1.2, Math.PI, 'FORT GARRISON', 'Military property · No trespassing');
    board(C.x0 - 1.2, C.z0 + 29, -Math.PI / 2, 'FORT GARRISON', 'Military property · No trespassing');
    board(B.x1 + 1.2, B.z0 + 29, Math.PI / 2, 'FORT GARRISON', 'Military property · No trespassing');
    board(D.x0 + 29, D.z1 + 1.2, 0, 'FORT GARRISON', 'Military property · No trespassing');
    // ---- B: motor pool canopy ----
    { const x0 = B.x0 + 4, x1 = B.x1 - 4, z0 = B.z0 + 4, z1 = B.z0 + 26, y = 6.6;
      gb.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.35, z1 - z0, hex(0x6b705a));
      for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 4) for (const z of [z0, z1]) { gb.box(x, y / 2, z, 0.35, y, 0.35, hex(0x4a4d44)); post(x, z, 0.25, y); }
      gb.box((x0 + x1) / 2, 2.2, z0 + 0.2, x1 - x0, 4.4, 0.3, hex(0x8a8673)); solid(x0, z0, x1, z0 + 0.4, 4.4, '#6b705a');   // back wall
      for (let k = 0; k <= 4; k++) marks.flat(x0 + k * (x1 - x0) / 4, 0.19, (z0 + z1) / 2 + 1, 0.25, 20, hex(0xe5c13a));
      for (let k = 0; k < 6; k++) { const bx = B.x1 - 6 - (k % 3) * 1.1, bz = B.z1 - 6 - Math.floor(k / 3) * 1.1; const d = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.2, 10), lam(k % 2 ? '#3f5a2a' : '#7a2f20')); d.position.set(bx, 0.75, bz); d.castShadow = true; scene.add(d); }
      post(B.x1 - 7, B.z1 - 6.5, 1.8, 1.4); }
    // ---- C: helipad, radar, bunker ----
    { const hx = C.x0 + 20, hz = C.z0 + 26;
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#4a4c48'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); g.strokeStyle = '#f2f2f2'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.stroke(); g.fillStyle = '#f2f2f2'; g.font = 'bold 140px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136);
      const pad = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshLambertMaterial({ map: new T.CanvasTexture(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); pad.rotation.x = -Math.PI / 2; pad.position.set(hx, 0.2, hz); pad.receiveShadow = true; scene.add(pad); this.circles.push([hx, hz, 12, '#4a4c48']);
      const rx = C.x1 - 8, rz = C.z1 - 8; gb.box(rx, 7, rz, 1.4, 14, 1.4, hex(0x8a8f8a)); gb.box(rx, 14.2, rz, 3, 0.4, 3, hex(DK)); post(rx, rz, 1.2, 14.4);
      const dish = new T.Group(); dish.position.set(rx, 14.4, rz); scene.add(dish); const bowl = new T.Mesh(new T.SphereGeometry(2.6, 18, 8, 0, TAU, 0, Math.PI / 2.6), new T.MeshLambertMaterial({ color: 0xe8e8e2, side: T.DoubleSide })); bowl.rotation.x = -Math.PI / 2 + 0.5; bowl.position.set(0, 1.6, 0); dish.add(bowl); const st = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.6, 6), lam('#555')); st.position.y = 0.8; dish.add(st); this.dish = dish;
      bld(C.x0 + 4, C.z1 - 16, C.x0 + 26, C.z1 - 4, 3.6, 0x9a9684, '#7f7c6c');   // ammo bunker
      gb.box(C.x0 + 15, 1.2, C.z1 - 16.6, 4, 2.4, 0.3, hex(0xd4ac0d));
      sandbags(C.x1 - 16, C.z1 - 16, C.x1 - 3, C.z1 - 15); sandbags(C.x1 - 16, C.z1 - 15, C.x1 - 15, C.z1 - 4); }
    // ---- D: hangars, fuel ----
    { const hangarMat = new T.MeshLambertMaterial({ color: 0x7d8270, map: Tex.wall('metal', false), side: T.DoubleSide });
      for (const hx of [D.x0 + 14, D.x0 + 42]) { const hw = 24, hd = 34, hz = D.z1 - 4 - hd / 2;
        const roof = new T.Mesh(new T.CylinderGeometry(hw / 2, hw / 2, hd, 24, 1, true, -Math.PI / 2, Math.PI), hangarMat); roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.62); roof.position.set(hx, 0.1, hz); roof.castShadow = true; roof.receiveShadow = true; scene.add(roof);
        gb.box(hx, 3.7, hz + hd / 2 - 0.2, hw, 7.4, 0.4, hex(0x6d715f)); solid(hx - hw / 2, hz + hd / 2 - 0.4, hx + hw / 2, hz + hd / 2, 7.4, '#7d8270');
        solid(hx - hw / 2, hz - hd / 2, hx - hw / 2 + 1.6, hz + hd / 2, 4.5, '#7d8270'); solid(hx + hw / 2 - 1.6, hz - hd / 2, hx + hw / 2, hz + hd / 2, 4.5, '#7d8270');
        marks.flat(hx, 0.19, hz - hd / 2 - 4, hw - 4, 0.3, hex(0xe5c13a)); }
      for (let k = 0; k < 8; k++) { const x = D.x0 + 34 + (k % 4) * 2.2, z = D.z1 - 10 - Math.floor(k / 4) * 2.2; gb.box(x, 0.9, z, 1.9, 1.8, 1.9, hex(0x6b5a3a)); }
      solid(D.x0 + 33, D.z1 - 13.3, D.x0 + 41.6, D.z1 - 9, 1.8, '#6b5a3a');
      for (const [fx, fz] of [[D.x1 - 5, D.z0 + 6], [D.x1 - 12, D.z0 + 6]]) { const t = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 5, 16), lam('#c9c9bd')); t.position.set(fx, 2.6, fz); t.castShadow = true; scene.add(t); post(fx, fz, 2.6, 5.2); this.circles.push([fx, fz, 2.6, '#c9c9bd']); } }
    // ---- watchtowers at the four outer corners ----
    for (const [x, z] of [[A.x0 + 3, A.z0 + 3], [B.x1 - 3, B.z0 + 3], [C.x0 + 3, C.z1 - 3], [D.x1 - 3, D.z1 - 3]]) {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gb.box(x + a * 1.2, 3.8, z + b * 1.2, 0.25, 7.6, 0.25, hex(0x4a4d44));
      gb.box(x, 8.7, z, 3.4, 2.2, 3.4, hex(0x6b705a)); gb.box(x, 10.0, z, 4, 0.3, 4, hex(DK)); solid(x - 1.7, z - 1.7, x + 1.7, z + 1.7, 10.2, '#4a4d44');
      this.beacons.push([x, 10.4, z]); }
    // ---- meshes ----
    const mk = (b, mat, cast = true) => { const m = new T.Mesh(b.geometry(), mat); m.receiveShadow = true; m.castShadow = cast; scene.add(m); return m; };
    mk(gb, new T.MeshLambertMaterial({ vertexColors: true }));
    mk(walls, World.winMats[3] || new T.MeshLambertMaterial({ vertexColors: true }));
    mk(marks, new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false).renderOrder = 1;
    mk(fence, new T.MeshLambertMaterial({ map: this.linkTex(), transparent: true, alphaTest: 0.35, side: T.DoubleSide, vertexColors: true }), false);
    this.beaconMat = new T.MeshBasicMaterial({ color: 0xff2a1a });
    const bi = new T.InstancedMesh(new T.SphereGeometry(0.22, 8, 6), this.beaconMat, this.beacons.length); const m4 = new T.Matrix4();
    this.beacons.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); bi.setMatrixAt(i, m4); }); scene.add(bi);
    // ---- parked armour ----
    this.slots = [
      { id: 'tank', x: B.x0 + 10.25, z: B.z0 + 14, h: 0 }, { id: 'tank', x: B.x0 + 22.75, z: B.z0 + 14, h: 0 }, { id: 'tank', x: B.x0 + 47.75, z: B.z0 + 14, h: 0 },
      { id: 'apc', x: B.x0 + 46, z: B.z1 - 13, h: -Math.PI / 2 },
      { id: 'tank', x: C.x0 + 41, z: C.z0 + 14, h: Math.PI },
      { id: 'tank', x: D.x0 + 14, z: D.z1 - 18, h: Math.PI }
    ];
    Bus.on('enterCar', (c) => { if (!c || !c.baseTank || c._stolen) return; c._stolen = true; c.baseTank = false;
      if (G.noWanted) { HUD.toast('You took a ' + c.def.name + '. Nobody noticed.'); return; }
      if (Wanted.level < 3) Wanted.set(3); HUD.banner(c.def.tank ? 'TANK STOLEN' : 'ARMOUR STOLEN', 'Fort Garrison wants its ' + c.def.name + ' back', '#9ccc65'); });
    this.drawMap();
  },
  linkTex() { // chain-link diamonds with an alpha cut-out
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(190,196,200,1)'; g.lineWidth = 2.2;
    for (let k = -64; k <= 64; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  },
  drawMap() {
    const g = World.mapG; if (!g) return; const [PX, PZ, R] = World.mapP, K = CITY.MK;
    for (const o of this.rects) { g.fillStyle = o.mc || '#8c8a6e'; R(o.minX, o.minZ, o.maxX, o.maxZ); }
    for (const [x, z, r, col] of this.circles) { g.fillStyle = col; g.beginPath(); g.arc(PX(x), PZ(z), r * K, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(245,215,142,.9)'; g.font = 'bold ' + Math.round(9 * K) + 'px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('FORT GARRISON', PX(FORT.cx), PZ(FORT.cz - 44));
  },
  blip() { return { x: FORT.cx, z: FORT.cz, color: '#7cb342', label: '★', name: FORT.name }; },
  spawnSlot(s) {
    const c = new Car(s.id, s.x, s.z, s.h); c.parked = true; c.handbrake = true; c.throttle = 0; c.steerIn = 0;
    c.isMilitary = true; c.baseTank = true; c.driver = 'npc'; c.driverLook = SOLDIER_LOOK(); if (!c.def.tank) c.setBust(c.driverLook);
    Vehicles.add(c); s.car = c;
  },
  update(dt) {
    if (this.dish) this.dish.rotation.y += dt * 0.8;
    if (this.flag) { const p = this.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.6; p.setZ(i, Math.sin(G.t * 4 + x * 1.8) * 0.18 * x / 3.2); } p.needsUpdate = true; }
    if (this.beaconMat) this.beaconMat.color.setHex((G.t % 1.6) < 0.8 ? 0xff2a1a : 0x330800);
    const P = G.player; if (!P || G.mode !== 'play') return;
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    // keep the base stocked while you're nearby
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = 0.5; const near = dist2(px, pz, FORT.cx, FORT.cz) < 200 * 200;
      for (const s of this.slots) {
        if (s.car && (s.car.removed || s.car.driver === 'player' || !s.car.baseTank)) s.car = null;
        if (!s.car && near && dist2(px, pz, s.x, s.z) > 45 * 45 && !Vehicles.list.some(o => !o.removed && dist2(o.x, o.z, s.x, s.z) < 36)) this.spawnSlot(s);
      } }
    // trespass: warning first, then the base goes on alert
    if (!P.alive) return;
    if (this.inside(px, pz)) { this.outT = 0;
      if (!this.warned) { this.warned = true; this.warnT = 0; if (!G.noWanted && Wanted.level < 3) HUD.banner('RESTRICTED AREA', 'Fort Garrison · leave now or you will be fired upon', '#e74c3c'); }
      this.warnT += dt;
      if (this.warnT > 7 && !this.alerted) { this.alerted = true; if (!G.noWanted && Wanted.level < 3) { Wanted.set(3); HUD.toast('Fort Garrison is on alert.'); } }
    } else { this.outT += dt; if (this.outT > 12) { this.warned = false; this.alerted = false; } }
  }
};

const Tanks = {
  cd: 0, hud: null, shellW: null, _a: null, _b: null,
  shell() { return this.shellW || (this.shellW = Object.assign({}, WPN.rpg, { dmg: 420 })); },
  /* swing the turret/gun toward a world point; returns the remaining aim error (radians) */
  aim(c, tx, ty, tz, dt, yawRate, pitchRate) {
    const tr = c.turret, gun = tr && tr.userData.gun; if (!gun) return 9;
    const want = angDiff(c.h, Math.atan2(tx - c.x, tz - c.z)), dy = angDiff(tr.rotation.y, want);
    tr.rotation.y += clamp(dy, -yawRate * dt, yawRate * dt);
    const gy = c.y + c.def.H + 0.8, elev = clamp(Math.atan2(ty - gy, Math.hypot(tx - c.x, tz - c.z)), -0.14, 0.34), dp = -elev - gun.rotation.x;
    gun.rotation.x += clamp(dp, -pitchRate * dt, pitchRate * dt);
    return Math.abs(dy) + Math.abs(dp);
  },
  muzzle(c) {
    const T = THREE, b = c.turret.userData.barrel; c.mesh.updateMatrixWorld(true);
    const a = (this._a || (this._a = new T.Vector3())).set(0, 0, 5.2), d = (this._b || (this._b = new T.Vector3())).set(0, 0, 6.2);
    b.localToWorld(a); b.localToWorld(d); d.sub(a).normalize(); return [a, d];
  },
  fire(c, owner) {
    const [o, d] = this.muzzle(c), sp = 150;
    Combat.launch('rocket', this.shell(), o.x, o.y, o.z, d.x * sp, d.y * sp, d.z * sp, owner);
    Effects.fireball(o.x, o.y, o.z, 0.9); for (let k = 0; k < 5; k++) Effects.smoke(o.x + d.x * k * 0.4, o.y, o.z + d.z * k * 0.4, 0.75, 1.3);
    Sound.explosion(o.x, o.y, o.z); c.turret.userData.barrel.position.z = -0.55;
    c.vx -= d.x * 1.2; c.vz -= d.z * 1.2;
    if (owner === 'player') { G.shake = Math.max(G.shake || 0, 0.55); Cam.pitch -= 0.03; }
    else Peds.alarm(o.x, o.z, 60);
  },
  playerTank(c, dt) {
    this.ensureHud(); this.active = true;
    if (HUD.wheelOpen || !c.turret) return;
    const [tx, ty, tz] = Player.aimPoint(450);
    this.aim(c, tx, ty, tz, dt, 1.25, 0.9);
    if (Input.mouse.leftPressed) { if (this.cd <= 0 && !c.exploded) { this.fire(c, 'player'); this.cd = 2.2; } else Sound.tone(190, 0.05, 0.1, 'square'); }
  },
  npcFire(c, dt) {
    const P = G.player; if (!P.alive || !c.turret || c.exploded) return;
    if (c.baseTank && Missions.active && Missions.active.noBaseFire) return;   // Heavy Phonk: the Garrison's parked armour holds fire
    const t = P.inCar || P, tx = t.x + (t.vx || 0) * 0.35, tz = t.z + (t.vz || 0) * 0.35, ty = (t.y || 0) + (P.inCar ? 1.0 : 1.2);
    const d = Math.hypot(tx - c.x, tz - c.z); if (d > 170 || d < 7) return;
    const err = this.aim(c, tx, ty, tz, dt, 0.75, 0.5);
    c.tcd = (c.tcd == null ? rand(1.5, 3) : c.tcd) - dt; if (c.tcd > 0 || err > 0.05) return;
    const [o] = this.muzzle(c); if (!World.losClear(o.x, o.y, o.z, tx, ty, tz)) { c.tcd = 0.6; return; }
    c.turret.rotation.y += rand(-0.03, 0.03); this.fire(c, 'npc'); c.tcd = rand(4.5, 6.5);
  },
  ensureHud() {
    if (this.hud) return; const h = document.createElement('div'); h.id = 'tankHud'; h.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none';
    h.innerHTML = `<div style="position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border:2px solid rgba(255,255,255,.85);border-radius:50%;box-shadow:0 0 3px #000,inset 0 0 3px #000"></div>
      <div style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#ff3b3b;border-radius:50%;box-shadow:0 0 3px #000"></div>
      <div style="position:absolute;left:50%;top:calc(50% + 30px);width:2px;height:16px;margin-left:-1px;background:rgba(255,255,255,.8)"></div>
      <div style="position:absolute;right:30px;bottom:130px;width:220px;text-align:right;text-shadow:1px 1px 2px #000"><div style="font:400 15px Anton,sans-serif;letter-spacing:2px;color:#9ccc65">WARDEN MBT · 120MM</div>
      <div style="height:7px;background:rgba(0,0,0,.55);border:1px solid #9ccc65;margin:4px 0"><i id="tankReload" style="display:block;height:100%;width:100%;background:linear-gradient(90deg,#4b5320,#9ccc65)"></i></div>
      <div id="tankState" style="font:400 13px Anton,sans-serif;letter-spacing:1px">READY</div><small style="font-size:11px;color:#ccc">Mouse aim turret · LMB fire cannon · F exit</small></div>`;
    $('hud').appendChild(h); this.hud = h;
  },
  update(dt) {
    this.cd = Math.max(0, this.cd - dt);
    for (const c of Vehicles.list) if (c.def.tank && c.turret && c.turret.userData.barrel) { const b = c.turret.userData.barrel; if (b.position.z < 0) b.position.z = Math.min(0, b.position.z + dt * 0.5); }
    const P = G.player, on = !!(P && P.inCar && P.inCar.def.tank && P.alive);
    if (this.hud) { this.hud.style.display = on ? 'block' : 'none';
      if (on) { const k = 1 - this.cd / 2.2; $('tankReload').style.width = (k * 100).toFixed(0) + '%'; const s = $('tankState'); s.textContent = this.cd > 0 ? 'RELOADING' : 'READY'; s.style.color = this.cd > 0 ? '#ffb74d' : '#fff'; } }
    const cr = $('cross'); if (cr && on) cr.style.display = 'none';
  }
};

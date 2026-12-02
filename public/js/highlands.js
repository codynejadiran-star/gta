'use strict';
/* ================= New area: HALCYON HIGHLANDS (add-on) =================
   Mountains and pine forest rising out of the sea west of the city, joined to the west beach.
   - real terrain you can drive and walk on (hills, valleys, rocky peaks with snow caps)
   - a winding mountain road from the beach up to a summit lookout, with switchbacks
   - pine forests, boulders, an alpine lake with a cabin and jetty, a radio mast on the high peak
   Built as an add-on: it extends the ground height, water and collision checks for the new land only. */
const HL = {
  X0: -1560, X1: -698, Z0: -660, Z1: 660, RES: 2, ready: false,
  inside(x, z) { return x < this.X1 && x > this.X0 && z > this.Z0 && z < this.Z1; },
  // ---------- terrain shape ----------
  hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; },
  vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, s = t => t * t * (3 - 2 * t), a = this.hash(i, j), b = this.hash(i + 1, j), c = this.hash(i, j + 1), d = this.hash(i + 1, j + 1); return lerp(lerp(a, b, s(fx)), lerp(c, d, s(fx)), s(fz)); },
  fbm(x, z) { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += a * this.vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return v; },
  LAKE: { x: -1060, z: -330, r: 95 },
  raw(x, z) {
    const d = -700 - x, inl = clamp(d / 260, 0, 1), coast = inl * inl * (3 - 2 * inl);             // flat beach, then rising
    const edgeZ = clamp((660 - Math.abs(z)) / 90, 0, 1);                                               // falls to the sea at the north/south ends
    const ridge = Math.pow(this.fbm(x * 0.0035 + 11, z * 0.0035 - 7), 1.6) * 210, hills = this.fbm(x * 0.012, z * 0.012) * 26, rise = Math.min(d, 800) * 0.07;
    let h = (ridge + hills + rise) * coast * edgeZ;
    const L = this.LAKE, ld = Math.hypot(x - L.x, z - L.z); if (ld < L.r * 1.9) { const k = clamp(1 - ld / (L.r * 1.9), 0, 1); h = lerp(h, this.lakeY - 4 * clamp(1 - ld / L.r, 0, 1), k * k * (3 - 2 * k)); }
    return h + 0.02;
  },
  // ---------- the mountain road ----------
  roadPts() {   // a winding route from the west beach up through the forest to the summit lookout
    const P = [[-700, 40], [-760, 60], [-820, 30], [-870, -20], [-930, -40], [-990, -10], [-1030, 60], [-1010, 140], [-950, 190], [-900, 250], [-950, 300], [-1040, 300], [-1110, 250], [-1170, 190], [-1240, 170], [-1300, 210], [-1330, 280], [-1290, 340], [-1220, 360], [-1180, 420], [-1230, 470], [-1310, 470]];
    const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let t = 0; t < 1; t += 0.05) { const t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) }); } }
    out.push({ x: P[P.length - 1][0], z: P[P.length - 1][1] }); return out;
  },
  build() {
    const NX = Math.round((this.X1 - this.X0) / this.RES) + 1, NZ = Math.round((this.Z1 - this.Z0) / this.RES) + 1; this.NX = NX; this.NZ = NZ;
    this.lakeY = 0; let lm = 1e9; for (let a = 0; a < 6.28; a += 0.4) { const L = this.LAKE; this.lakeY = -999; const h = this.raw.call(Object.assign(Object.create(this), { LAKE: { x: 0, z: 0, r: 0 } }), L.x + Math.cos(a) * L.r * 1.2, L.z + Math.sin(a) * L.r * 1.2); lm = Math.min(lm, h); } this.lakeY = Math.max(8, lm - 6);
    const H = this.H = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = this.raw(this.X0 + i * this.RES, this.Z0 + j * this.RES);
    // the road: follow the terrain but smooth it and limit the steepness, then flatten the ground under it
    const R = this.road = this.roadPts(); for (const p of R) p.y = this.sample(p.x, p.z);
    for (let pass = 0; pass < 30; pass++) for (let i = 1; i < R.length - 1; i++) R[i].y = (R[i - 1].y + R[i].y * 2 + R[i + 1].y) / 4;
    R[0].y = 0.05; for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i].x - R[i - 1].x, R[i].z - R[i - 1].z), mx = d * 0.11; R[i].y = clamp(R[i].y, R[i - 1].y - mx, R[i - 1].y + mx); }
    for (let i = R.length - 2; i >= 0; i--) { const d = Math.hypot(R[i].x - R[i + 1].x, R[i].z - R[i + 1].z), mx = d * 0.11; R[i].y = clamp(R[i].y, R[i + 1].y - mx, R[i + 1].y + mx); }
    this.roadMask = new Float32Array(NX * NZ); this.roadH = new Float32Array(NX * NZ); const W = 6, SH = 16;
    for (let s = 0; s < R.length - 1; s++) { const a = R[s], b = R[s + 1], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(len / 1.5);
      for (let k = 0; k <= n; k++) { const t = k / n, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), y = lerp(a.y, b.y, t), i0 = Math.floor((x - SH - this.X0) / this.RES), i1 = Math.ceil((x + SH - this.X0) / this.RES), j0 = Math.floor((z - SH - this.Z0) / this.RES), j1 = Math.ceil((z + SH - this.Z0) / this.RES);
        for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) { const cx = this.X0 + i * this.RES, cz = this.Z0 + j * this.RES, d = Math.hypot(cx - x, cz - z), m = d < W ? 1 : d < SH ? 1 - (d - W) / (SH - W) : 0, idx = j * NX + i;
          if (m > this.roadMask[idx]) { this.roadMask[idx] = m; this.roadH[idx] = y; } } } }
    for (let idx = 0; idx < H.length; idx++) { const m = this.roadMask[idx]; if (m > 0) { const s = m * m * (3 - 2 * m); H[idx] = lerp(H[idx], this.roadH[idx] - (m >= 1 ? 0.02 : 0), s); } }
    // blend the coast into the beach
    for (let j = 0; j < NZ; j++) for (let i = NX - 6; i < NX; i++) { const k = (i - (NX - 6)) / 5; H[j * NX + i] = lerp(H[j * NX + i], 0.02, k); }
    this.ready = true;
  },
  sample(x, z) { if (!this.H) return this.raw(x, z); const fx = (x - this.X0) / this.RES, fz = (z - this.Z0) / this.RES, i = clamp(Math.floor(fx), 0, this.NX - 2), j = clamp(Math.floor(fz), 0, this.NZ - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1), N = this.NX, H = this.H;
    return lerp(lerp(H[j * N + i], H[j * N + i + 1], u), lerp(H[(j + 1) * N + i], H[(j + 1) * N + i + 1], u), v); },
  inLake(x, z) { const L = this.LAKE; return Math.hypot(x - L.x, z - L.z) < L.r * 0.92 && this.sample(x, z) < this.lakeY - 0.3; },
  // ---------- visuals ----------
  mesh() {
    const T = THREE, S = 4, nx = Math.round((this.X1 - this.X0) / S), nz = Math.round((this.Z1 - this.Z0) / S), geo = new T.PlaneGeometry(this.X1 - this.X0, this.Z1 - this.Z0, nx, nz); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cx = (this.X0 + this.X1) / 2, cz = (this.Z0 + this.Z1) / 2;
    const grass = new T.Color(0x4f7a3a), dgrass = new T.Color(0x3a5e2c), rock = new T.Color(0x6e6a62), snow = new T.Color(0xf1f3f6), sand = new T.Color(0xd9c796), road = new T.Color(0x3a3a3c), dirt = new T.Color(0x6b5a3e), tmp = new T.Color();
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + cx, z = pos.getZ(i) + cz, y = this.sample(x, z); pos.setY(i, y); pos.setX(i, x); pos.setZ(i, z);
      const sl = Math.hypot(this.sample(x + 2, z) - this.sample(x - 2, z), this.sample(x, z + 2) - this.sample(x, z - 2)) / 4, n = this.vnoise(x * 0.08, z * 0.08);
      tmp.copy(grass).lerp(dgrass, n); if (y < 2.5 && x > -760) tmp.copy(sand); if (sl > 0.45) tmp.lerp(rock, clamp((sl - 0.45) * 3, 0, 1)); if (y > 120) tmp.lerp(snow, clamp((y - 120) / 25, 0, 1));
      const fx = (x - this.X0) / this.RES, fz = (z - this.Z0) / this.RES, m = this.roadMask[Math.round(fz) * this.NX + Math.round(fx)] || 0; if (m > 0.55) tmp.lerp(dirt, clamp((m - 0.55) * 3, 0, 1));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; }
    geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })); m.receiveShadow = true; return m;
  },
  roadMesh() {
    const T = THREE, R = this.road, W = 5.2, pos = [], uv = [], idx = []; let dist = 0;
    for (let i = 0; i < R.length; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L; if (i) dist += Math.hypot(R[i].x - R[i - 1].x, R[i].z - R[i - 1].z);
      for (const s of [-1, 1]) { pos.push(R[i].x + nx * W * s, R[i].y + 0.07, R[i].z + nz * W * s); uv.push(s < 0 ? 0 : 1, dist / 10); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2f3033'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 900; i++) { const v = 40 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(Math.random() * 64, Math.random() * 256, 1, 1); }
    g.fillStyle = '#e8e2d0'; g.fillRect(2, 0, 2, 256); g.fillRect(60, 0, 2, 256); g.fillStyle = '#e6b800'; for (let y = 0; y < 256; y += 64) g.fillRect(30, y, 4, 36);
    const tex = new T.CanvasTexture(c); tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; return m;
  },
  forest(grp) {
    const T = THREE, pts = [], rocks = [], rnd = mulberry32(4242);
    for (let n = 0; n < 9000 && pts.length < 2600; n++) { const x = lerp(this.X0 + 20, this.X1 - 40, rnd()), z = lerp(this.Z0 + 20, this.Z1 - 20, rnd()), y = this.sample(x, z); if (y < 3 || y > 118) continue;
      const fx = (x - this.X0) / this.RES, fz = (z - this.Z0) / this.RES; if ((this.roadMask[Math.round(fz) * this.NX + Math.round(fx)] || 0) > 0.05) continue; if (Math.hypot(x - this.LAKE.x, z - this.LAKE.z) < this.LAKE.r * 1.15) continue;
      const sl = Math.hypot(this.sample(x + 2, z) - this.sample(x - 2, z), this.sample(x, z + 2) - this.sample(x, z - 2)) / 4; if (sl > 0.7) { if (rnd() < 0.3) rocks.push([x, y, z]); continue; }
      if (this.fbm(x * 0.006 + 3, z * 0.006) < 0.42 && rnd() < 0.75) { if (rnd() < 0.04) rocks.push([x, y, z]); continue; }   // clearings
      pts.push([x, y, z, 0.7 + rnd() * 0.8]); }
    const trunk = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.35, 3, 6), new T.MeshStandardMaterial({ color: 0x4a3423, roughness: 1 }), pts.length);
    const lv = [new T.ConeGeometry(2.6, 5, 8), new T.ConeGeometry(2.0, 4.2, 8), new T.ConeGeometry(1.3, 3.4, 8)], leafM = new T.MeshStandardMaterial({ color: 0x24472b, roughness: 0.95, flatShading: true });
    const tiers = lv.map(g => new T.InstancedMesh(g, leafM, pts.length)), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), p = new T.Vector3(), cl = new T.Color();
    pts.forEach((t, i) => { const s = t[3]; e.set(0, (i * 1.7) % 6.28, 0); q.setFromEuler(e); sc.set(s, s, s); p.set(t[0], t[1] + 1.4 * s, t[2]); M.compose(p, q, sc); trunk.setMatrixAt(i, M);
      [3.6, 6.2, 8.4].forEach((h, k) => { p.set(t[0], t[1] + h * s, t[2]); M.compose(p, q, sc); tiers[k].setMatrixAt(i, M); cl.setHSL(0.36 + (i % 7) * 0.008, 0.38, 0.17 + (i % 5) * 0.015); tiers[k].setColorAt(i, cl); }); });
    for (const m of [trunk, ...tiers]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; grp.add(m); }
    const rk = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x77736b, roughness: 1, flatShading: true }), rocks.length);
    rocks.forEach((r, i) => { const s = 0.8 + (i % 9) * 0.35; e.set(i, i * 2, 0); q.setFromEuler(e); sc.set(s * 1.3, s * 0.8, s); p.set(r[0], r[1] + s * 0.3, r[2]); M.compose(p, q, sc); rk.setMatrixAt(i, M); }); rk.instanceMatrix.needsUpdate = true; grp.add(rk);
    this.treePts = pts;
  },
  landmarks(grp) {
    const T = THREE, wood = new T.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.9 }), dark = new T.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 }), steel = new T.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.7, roughness: 0.4 });
    const box = (w, h, d, m, x, y, z, ry) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry || 0; o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
    // lake water
    const L = this.LAKE, water = new T.Mesh(new T.CircleGeometry(L.r * 1.05, 48), new T.MeshStandardMaterial({ color: 0x2c6a8a, metalness: 0.6, roughness: 0.12, transparent: true, opacity: 0.88 })); water.rotation.x = -Math.PI / 2; water.position.set(L.x, this.lakeY, L.z); grp.add(water); this.water = water;
    // lakeside cabin + jetty
    const cx = L.x + L.r * 0.95, cz = L.z + 40, cy = this.sample(cx, cz); box(9, 4, 7, wood, cx, cy + 2, cz); const roof = new T.Mesh(new T.ConeGeometry(7, 3, 4), dark); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8); roof.position.set(cx, cy + 5.5, cz); grp.add(roof);
    box(1.2, 2, 0.1, dark, cx - 4.55, cy + 1, cz, Math.PI / 2); box(1.2, 6, 1.2, new T.MeshStandardMaterial({ color: 0x6e6a62 }), cx + 3, cy + 4, cz - 2);
    for (let i = 0; i < 9; i++) box(2.4, 0.2, 2, wood, L.x + L.r * 0.82 - i * 2, this.lakeY + 0.5, L.z + 40 - 8, 0);
    this.cabin = { x0: cx - 4.5, x1: cx + 4.5, z0: cz - 3.5, z1: cz + 3.5 };
    // summit lookout at the end of the road
    const E = this.road[this.road.length - 1], ey = E.y; box(16, 0.4, 12, wood, E.x - 6, ey + 0.2, E.z, 0);
    for (const [ox, oz, w, d] of [[-14, 0, 0.15, 12], [-6, -6, 16, 0.15], [-6, 6, 16, 0.15]]) box(w, 1.1, d, wood, E.x + ox, ey + 0.95, E.z + oz);
    const scope = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 0.9, 10), steel); scope.rotation.z = Math.PI / 2.4; scope.position.set(E.x - 12, ey + 1.6, E.z); grp.add(scope); box(0.12, 1.2, 0.12, steel, E.x - 12, ey + 0.9, E.z);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const g = sc.getContext('2d'); g.fillStyle = '#3b2a1a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#d9c08a'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#f1e2b8'; g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; g.fillText('HALCYON HIGHLANDS', 256, 62); g.font = 'italic 26px Georgia, serif'; g.fillText('Summit Lookout · elev. ' + Math.round(ey) + ' m', 256, 100);
    const sign = new T.Mesh(new T.PlaneGeometry(5, 1.25), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), side: T.DoubleSide })); sign.position.set(E.x + 2, ey + 2.4, E.z - 6.2); grp.add(sign); box(0.15, 2.4, 0.15, dark, E.x + 0.2, ey + 1.2, E.z - 6.25); box(0.15, 2.4, 0.15, dark, E.x + 3.8, ey + 1.2, E.z - 6.25);
    // a welcome sign at the bottom of the road
    const s0 = this.road[4], wc = document.createElement('canvas'); wc.width = 512; wc.height = 160; const w2 = wc.getContext('2d'); w2.fillStyle = '#1e4d2b'; w2.fillRect(0, 0, 512, 160); w2.strokeStyle = '#f1e2b8'; w2.lineWidth = 6; w2.strokeRect(8, 8, 496, 144); w2.fillStyle = '#f1e2b8'; w2.font = '700 40px Georgia, serif'; w2.textAlign = 'center'; w2.fillText('Welcome to the', 256, 62); w2.font = '700 54px Georgia, serif'; w2.fillText('HIGHLANDS', 256, 122);
    const ws = new T.Mesh(new T.PlaneGeometry(4.4, 1.4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(wc), side: T.DoubleSide })); const sy = this.sample(s0.x, s0.z + 9); ws.position.set(s0.x, sy + 2.6, s0.z + 9); ws.rotation.y = Math.PI / 2; grp.add(ws); box(0.15, 2.6, 0.15, dark, s0.x, sy + 1.3, s0.z + 7.2); box(0.15, 2.6, 0.15, dark, s0.x, sy + 1.3, s0.z + 10.8);
    // radio mast on the highest peak
    let best = { y: -1 }; for (let i = 0; i < 400; i++) { const x = lerp(this.X0 + 60, this.X1 - 200, (i * 0.618) % 1), z = lerp(this.Z0 + 60, this.Z1 - 60, (i * 0.381) % 1), y = this.sample(x, z); if (y > best.y) best = { x, y, z }; }
    for (let k = 0; k < 4; k++) { const leg = new T.Mesh(new T.CylinderGeometry(0.15, 0.25, 34, 6), steel); leg.position.set(best.x + (k % 2 ? 1.2 : -1.2), best.y + 17, best.z + (k < 2 ? 1.2 : -1.2)); leg.rotation.set((k < 2 ? -1 : 1) * 0.035, 0, (k % 2 ? 1 : -1) * 0.035); grp.add(leg); }
    const beacon = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), new T.MeshBasicMaterial({ color: 0xff2020 })); beacon.position.set(best.x, best.y + 34.5, best.z); grp.add(beacon); this.beacon = beacon; this.peak = best;
    // roadside posts with reflectors on the outside of bends
    const R = this.road, postM = new T.MeshStandardMaterial({ color: 0xf2f2f2 }), refl = new T.MeshBasicMaterial({ color: 0xff3a1a });
    for (let i = 2; i < R.length - 2; i += 3) { const a = R[i - 1], b = R[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = Math.hypot(dx, dz) || 1, nx = -dz / L2, nz = dx / L2, c2 = R[i + 2], turn = Math.sign((c2.x - a.x) * dz - (c2.z - a.z) * dx) || 1;
      const px = R[i].x - nx * 7 * turn, pz = R[i].z - nz * 7 * turn, py = this.sample(px, pz); box(0.14, 1, 0.14, postM, px, py + 0.5, pz); const r2 = new T.Mesh(new T.BoxGeometry(0.15, 0.12, 0.15), refl); r2.position.set(px, py + 0.85, pz); grp.add(r2); }
  },
  init() {
    if (this.grp || !G.scene) return; const t0 = performance.now(); this.build();
    const grp = this.grp = new THREE.Group(); grp.add(this.mesh()); grp.add(this.roadMesh()); this.forest(grp); this.landmarks(grp); G.scene.add(grp);
    try { console.log('[Highlands] built in ' + Math.round(performance.now() - t0) + ' ms'); } catch (e) { }
  }
};
(function () {
  if (typeof World === 'undefined') return;
  // ground height, water and collision for the new land
  const gy = World.groundY.bind(World); World.groundY = function (x, z) { if (HL.ready && x < -CITY.land + 1.5 && HL.inside(x, z)) { if (x > -CITY.land) return Math.max(gy(x, z), lerp(gy(x, z), HL.sample(x, z), (-CITY.land + 1.5 - x) / 1.5)); return HL.sample(x, z); } return gy(x, z); };
  const iw = World.inWater.bind(World); World.inWater = function (x, z) { if (HL.ready && HL.inside(x, z)) return HL.inLake(x, z); return iw(x, z); };
  const cc = World.collideCircle.bind(World); World.collideCircle = function (x, z, r, y, out) {
    if (HL.ready && x < -(CITY.land - 2) && HL.inside(x, z)) { out = out || { x: 0, z: 0, hit: false, nx: 0, nz: 0 }; out.hit = false; out.nx = 0; out.nz = 0; let nx2 = clamp(x, HL.X0 + r, 1e9), nz2 = clamp(z, HL.Z0 + r, HL.Z1 - r); if (nx2 !== x) out.nx += 1; if (nz2 > z) out.nz += 1; if (nz2 < z) out.nz -= 1;
      const C = HL.cabin; if (C && nx2 > C.x0 - r && nx2 < C.x1 + r && nz2 > C.z0 - r && nz2 < C.z1 + r && (y || 0) < HL.sample(nx2, nz2) + 4) { const dl = nx2 - (C.x0 - r), dr = C.x1 + r - nx2, db = nz2 - (C.z0 - r), dt = C.z1 + r - nz2, m = Math.min(dl, dr, db, dt); if (m === dl) { nx2 = C.x0 - r; out.nx -= 1; } else if (m === dr) { nx2 = C.x1 + r; out.nx += 1; } else if (m === db) { nz2 = C.z0 - r; out.nz -= 1; } else { nz2 = C.z1 + r; out.nz += 1; } }
      out.x = nx2; out.z = nz2; out.hit = nx2 !== x || nz2 !== z; return out; }
    return cc(x, z, r, y, out); };
  // bullets and line-of-sight stop at hillsides
  const rc = World.raycast.bind(World); World.raycast = function (ox, oy, oz, dx, dy, dz, maxT) { let best = rc(ox, oy, oz, dx, dy, dz, maxT); if (!HL.ready) return best;
    const far = Number.isFinite(best) ? best : Math.min(Number.isFinite(maxT) ? maxT : 600, 600), ex = ox + dx * far, ez = oz + dz * far; if (!(HL.inside(ox, oz) || HL.inside(ex, ez))) return best;
    const lim = Math.min(Number.isFinite(best) ? best : 1e9, Number.isFinite(maxT) ? maxT : 1e9, 600), step = Math.max(1.5, lim / 300);   // never march forever (a miss comes back as Infinity)
    for (let t = 0.5; t < lim; t += step) { const x = ox + dx * t, z = oz + dz * t; if (!HL.inside(x, z) || x > -CITY.land) continue; if (oy + dy * t < HL.sample(x, z)) { this.hitN = [0, 1, 0]; return Math.max(0, t - 0.75); } } return best; };
  if (World.districtAt) { const da = World.districtAt.bind(World); World.districtAt = function (x, z) { if (HL.ready && x < -CITY.land && HL.inside(x, z)) return 'Halcyon Highlands'; return da(x, z); }; }
  // cars tilt with the slopes up here
  try { const sy = Car.prototype.sync; Car.prototype.sync = function () { sy.apply(this, arguments); try { if (HL.ready && this.x < -CITY.land + 2 && HL.inside(this.x, this.z) && this.body && !this.exploded) { const s = Math.sin(this.h), c = Math.cos(this.h), L = 1.9, W = 0.9;
      const hf = World.groundY(this.x + s * L, this.z + c * L), hb = World.groundY(this.x - s * L, this.z - c * L), hr = World.groundY(this.x + c * W, this.z - s * W), hl = World.groundY(this.x - c * W, this.z + s * W);
      if (this.y < World.groundY(this.x, this.z) + 0.3) { this.body.rotation.x += Math.atan2(hb - hf, 2 * L); this.body.rotation.z += Math.atan2(hr - hl, 2 * W); } } } catch (e) { } }; } catch (e) { }
  // build once the world exists
  const tryInit = () => { try { if (G.scene && World.builds && World.builds.length) { HL.init(); return true; } } catch (e) { console.warn('[Highlands]', e); return true; } return false; };
  if (!tryInit()) { const iv = setInterval(() => { if (tryInit()) clearInterval(iv); }, 500); }
  setInterval(() => { try { const P = G.player; if (HL.ready && P && G.mode === 'play') { const inn = P.x < -CITY.land - 20 && HL.inside(P.x, P.z); if (inn && !HL._in) HUD.banner('HALCYON HIGHLANDS', 'Mountains · forest · the summit lookout', '#7fb069'); HL._in = inn; } } catch (e) { } }, 1000);
  setInterval(() => { try { if (HL.beacon) HL.beacon.visible = Math.floor(performance.now() / 700) % 2 === 0; } catch (e) { } }, 350);
})();

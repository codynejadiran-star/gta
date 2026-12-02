'use strict';
/* ================= World: Port Halcyon ================= */
const CITY = { N: 16, B: 80, RH: 7, SW: 4 };
CITY.half = CITY.N * CITY.B / 2;     // 640
CITY.edge = CITY.half + CITY.RH;     // 647 asphalt edge
CITY.land = 700;                     // beach edge
const AIR = { x0: -430, x1: 430, z0: -1160, z1: -690 };   // Halcyon International, north of the city
CITY.MH = CITY.land + 20; CITY.MS = CITY.MH * 2; CITY.MK = 1.5;   // map canvas: pixels per metre
CITY.NX = 20;                        // the grid now runs 4 blocks further east: Kingsway, the east side
CITY.XE = -CITY.half + CITY.NX * CITY.B + CITY.RH;   // east asphalt edge (967)
CITY.XL = CITY.XE + (CITY.land - CITY.edge);          // east beach edge
CITY.MX = CITY.MH; CITY.MZ = -AIR.z0 + 20; CITY.MW = CITY.MX + CITY.XL + 20; CITY.MD = CITY.MZ + CITY.MH;   // x/z offsets and size in metres
const PIER = { x0: -6, x1: 6, z0: CITY.land - 4, z1: CITY.land + 110 };
const nodeC = (i) => -CITY.half + i * CITY.B;
const nodeOf = (v) => Math.round((v + CITY.half) / CITY.B);

const SPECIAL = {
  lounge:   { bi: 8, bj: 13, side: 'S', name: 'THE VELVET BOW', sub: 'Cocktails · Est. 1961', color: '#7d1d2c', icon: 'R', blip: '#e8b04a' },
  gunshop:  { bi: 5, bj: 8, side: 'E', name: 'LEAD & LEATHER', sub: 'Licensed Arms', color: '#3d3d3d', icon: 'G', blip: '#e74c3c' },
  threads:  { bi: 10, bj: 6, side: 'W', name: 'THREADLINE', sub: 'Outfitters · Barbers', color: '#6c3483', icon: 'T', blip: '#d68fd6' },
  dealer:   { bi: 11, bj: 10, side: 'N', name: 'HALCYON MOTORS', sub: 'New & Pre-loved', color: '#1f618d', icon: 'V', blip: '#5dade2' },
  safehouse:{ bi: 6, bj: 11, side: 'S', name: 'SAFEHOUSE', sub: 'Garage · Save', color: '#145a32', icon: 'H', blip: '#2ecc71' },
  hospital: { bi: 4, bj: 4, side: 'E', name: 'ST. ANGUS MEDICAL', sub: 'Emergency', color: '#b03a2e', icon: '+', blip: '#ff7675' },
  police:   { bi: 12, bj: 4, side: 'W', name: 'HALCYON PD', sub: 'Precinct 4', color: '#1b2a4a', icon: 'P', blip: '#74b9ff' },
  racing:   { bi: 10, bj: 9, side: 'S', name: 'HALCYON RACING CLUB', sub: 'Sign-ups · Street racing', color: '#b7950b', icon: 'F', blip: '#ffd34d' }
};
const MIL_BLOCKS = new Set(['14,14', '15,14', '14,15', '15,15']);   // Fort Garrison, south-east corner (see milbase.js)
const PARKS = new Set(['7,7', '8,7', '4,10', '11,12', '9,3', '2,7', '6,14', '12,1']);

const World = {
  builds: [], grid: new Map(), stamp: 1, blocks: [], blockGrid: [], locs: {}, trees: [],
  mats: {}, lampMat: null, winMats: [], mapCanvas: null,

  key(ix, iz) { return ix * 1000 + iz; },
  cellOf(v) { return Math.floor((v + 900) / 20); },
  addCollider(o) {
    o.stamp = 0;
    for (let ix = this.cellOf(o.minX); ix <= this.cellOf(o.maxX); ix++)
      for (let iz = this.cellOf(o.minZ); iz <= this.cellOf(o.maxZ); iz++) {
        const k = this.key(ix, iz); let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(o);
      }
    this.builds.push(o);
  },
  groundY(x, z) {
    if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return 0.4;
    const H = CITY.half;
    if (x <= -H || x >= nodeC(CITY.NX) || z <= -H || z >= H) return 0;
    const u = mod(x + H, CITY.B), v = mod(z + H, CITY.B);
    return (u > CITY.RH && u < CITY.B - CITY.RH && v > CITY.RH && v < CITY.B - CITY.RH) ? 0.15 : 0;
  },
  onRoad(x, z) {
    const H = CITY.half; if (x < -CITY.edge || x > CITY.XE || Math.abs(z) > CITY.edge) return false;
    const u = mod(x + H, CITY.B), v = mod(z + H, CITY.B);
    return u < CITY.RH || u > CITY.B - CITY.RH || v < CITY.RH || v > CITY.B - CITY.RH;
  },
  inAirport(x, z, m = 0) { return x > AIR.x0 + m && x < AIR.x1 - m && z > AIR.z0 + m && z < -CITY.land + 5; },
  inWater(x, z) {
    if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return false;
    if (this.inAirport(x, z)) return false;
    return x < -CITY.land || x > CITY.XL || Math.abs(z) > CITY.land;
  },
  /* push a circle out of buildings; returns out {x,z,hit,nx,nz} */
  /* highest walkable surface at (x,z) that isn't above you: rooftops count, so you can land and stand on buildings */
  surfaceY(x, z, y) {
    let g = this.groundY(x, z); const a = this.grid.get(this.key(this.cellOf(x), this.cellOf(z))); if (!a) return g;
    for (let i = 0; i < a.length; i++) { const b = a[i]; if (b.h <= g || b.h > y + 0.4 || b.noRoof) continue;
      if (b.circle ? (x - b.x) * (x - b.x) + (z - b.z) * (z - b.z) < b.r * b.r : x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) g = b.h; }
    return g;
  },
  collideCircle(x, z, r, y = 0, out = { x: 0, z: 0, hit: false, nx: 0, nz: 0 }) {
    out.hit = false; out.nx = 0; out.nz = 0;
    const s = ++this.stamp;
    const ix0 = this.cellOf(x - r), ix1 = this.cellOf(x + r), iz0 = this.cellOf(z - r), iz1 = this.cellOf(z + r);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const a = this.grid.get(this.key(ix, iz)); if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const b = a[i]; if (b.stamp === s) continue; b.stamp = s;
        if (b.h < y + 0.35) continue;
        if (b.circle) {
          const dx = x - b.x, dz = z - b.z, d2 = dx * dx + dz * dz, rr = r + b.r;
          if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; const p = rr - d; x += dx / d * p; z += dz / d * p; out.hit = true; out.nx += dx / d; out.nz += dz / d; }
          continue;
        }
        const cx = clamp(x, b.minX, b.maxX), cz = clamp(z, b.minZ, b.maxZ);
        let dx = x - cx, dz = z - cz; const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; dx /= d; dz /= d; x += dx * p; z += dz * p; out.nx += dx; out.nz += dz; }
          else { // centre inside box: push out along shortest axis
            const pl = x - b.minX, pr = b.maxX - x, pt = z - b.minZ, pb = b.maxZ - z; const m = Math.min(pl, pr, pt, pb);
            if (m === pl) { x = b.minX - r; out.nx -= 1; } else if (m === pr) { x = b.maxX + r; out.nx += 1; } else if (m === pt) { z = b.minZ - r; out.nz -= 1; } else { z = b.maxZ + r; out.nz += 1; }
          }
          out.hit = true;
        }
      }
    }
    // island & pier bounds
    const onPierX = x > PIER.x0 + r && x < PIER.x1 - r;
    const L = (this._free ? CITY.land + 650 : CITY.land) - r;   // hover craft may head out over the bay
    if (x < -L) { x = -L; out.hit = true; out.nx += 1; }
    const LX = (this._free ? CITY.XL + 650 : CITY.XL) - r; if (x > LX) { x = LX; out.hit = true; out.nx -= 1; }
    if (z < -L) { if (x > AIR.x0 + r && x < AIR.x1 - r) { if (z < AIR.z0 + r) { z = AIR.z0 + r; out.hit = true; out.nz += 1; } } else if (z < -L - 0.5 && (x > AIR.x0 - 1.5 && x < AIR.x1 + 1.5)) { const nx2 = clamp(x, AIR.x0 + r, AIR.x1 - r); out.nx += Math.sign(nx2 - x); x = nx2; out.hit = true; } else { z = -L; out.hit = true; out.nz += 1; } }
    if (z > L && !(onPierX && z < PIER.z1 - r)) {
      if (z > CITY.land + 0.5 && x > PIER.x0 - 1.5 && x < PIER.x1 + 1.5) {
        const nx2 = clamp(x, PIER.x0 + r, PIER.x1 - r); out.nx += Math.sign(nx2 - x); x = nx2;
        if (z > PIER.z1 - r) { z = PIER.z1 - r; out.nz -= 1; }
      } else { z = L; out.nz -= 1; }
      out.hit = true;
    }
    const nl = Math.hypot(out.nx, out.nz); if (nl > 0) { out.nx /= nl; out.nz /= nl; }
    out.x = x; out.z = z; return out;
  },
  /* ray vs buildings + ground: returns distance or Infinity */
  raycast(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    this.hitN = [0, 1, 0];
    if (dy < -1e-4) { const tg = (0.05 - oy) / dy; if (tg > 0 && tg < best) best = tg; }
    const s = ++this.stamp; const step = 10;
    for (let t = 0; t <= best + step; t += step) {
      const px = ox + dx * t, pz = oz + dz * t;
      const ix0 = this.cellOf(px - 6), ix1 = this.cellOf(px + 6), iz0 = this.cellOf(pz - 6), iz1 = this.cellOf(pz + 6);
      for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
        const a = this.grid.get(this.key(ix, iz)); if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const b = a[i]; if (b.stamp === s) continue; b.stamp = s;
          const th = b.circle ? this.rayCircle(b, ox, oy, oz, dx, dy, dz) : this.rayBox(b, ox, oy, oz, dx, dy, dz);
          if (th < best) { best = th; if (b.circle) { const hx = ox + dx * th - b.x, hz = oz + dz * th - b.z, l = Math.hypot(hx, hz) || 1; this.hitN = [hx / l, 0, hz / l]; } else this.hitN = this._bn; }
        }
      }
      if (t > best) break;
    }
    return best < maxT ? best : Infinity;
  },
  rayBox(b, ox, oy, oz, dx, dy, dz) {
    let tmin = 0, tmax = 1e9, ax = 1, sg = 1;
    const sl = (o, d, mn, mx, axis) => {
      if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { tmin = 1e9; } return; }
      let t1 = (mn - o) / d, t2 = (mx - o) / d, s = -1; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; s = 1; }
      if (t1 > tmin) { tmin = t1; ax = axis; sg = s; } if (t2 < tmax) tmax = t2;
    };
    sl(ox, dx, b.minX, b.maxX, 0); sl(oz, dz, b.minZ, b.maxZ, 2); sl(oy, dy, 0, b.h, 1);
    if (tmin <= tmax && tmin < 1e8) { this._bn = [ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0]; return tmin; }
    return Infinity;
  },
  rayCircle(b, ox, oy, oz, dx, dy, dz) {
    const fx = ox - b.x, fz = oz - b.z; const a = dx * dx + dz * dz; if (a < 1e-9) return Infinity;
    const bb = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - b.r * b.r; const disc = bb * bb - 4 * a * c; if (disc < 0) return Infinity;
    const t = (-bb - Math.sqrt(disc)) / (2 * a); if (t < 0) return Infinity; const y = oy + dy * t; return (y < b.h) ? t : Infinity;
  },
  losClear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az; const d = Math.hypot(dx, dy, dz); if (d < 0.01) return true;
    return this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d) === Infinity;
  },
  STREETS_EW: ['Summit Dr', 'Laurel Cres', 'Gull St', 'Harbour Rd', 'Coral Ave', 'Marlin St', 'Beacon Rd', 'Saltwater Ave', 'Grand Blvd', 'Seabreeze St', 'Anchor Ave', 'Tidewater Rd', 'Lighthouse St', 'Mariner Ave', 'Palmetto Rd', 'Sunset Pde', 'Esplanade'],
  STREETS_NS: ['Belvedere Rd', 'Windsor Ave', 'Ashby Ave', 'Bramble St', 'Cedar Rd', 'Dune Ave', 'Elm St', 'Foundry Rd', 'Halcyon Ave', 'Ivory St', 'Juniper Rd', 'Kelp Ave', 'Lantern St', 'Monarch Rd', 'Crane St', 'Rivet Rd', 'Wharf Rd', 'Kingsway', 'Rosewood Ave', 'Liberty St', 'Eastgate Rd'],
  streetAt(x, z) {
    if (x > PIER.x0 && x < PIER.x1 && z > CITY.edge) return 'Halcyon Pier';
    if (z < -CITY.edge - 40 && this.inAirport(x, z)) return z < -930 && z > -990 ? 'Runway 09/27' : 'Airport Rd';
    if (x < -CITY.edge || x > CITY.XE || Math.abs(z) > CITY.edge) return 'Shoreline Walk';
    const i = clamp(nodeOf(x), 0, CITY.NX), j = clamp(nodeOf(z), 0, CITY.N);
    return Math.abs(x - nodeC(i)) < Math.abs(z - nodeC(j)) ? this.STREETS_NS[i] : this.STREETS_EW[j];
  },
  districtAt(x, z) {
    if (x > PIER.x0 && x < PIER.x1 && z > CITY.land - 5) return 'Halcyon Pier';
    if (z < -CITY.land + 3 && this.inAirport(x, z)) return 'Halcyon International';
    if (x < -CITY.edge || x > CITY.XE || Math.abs(z) > CITY.edge) return 'Halcyon Beach';
    const b = this.blockAt(x, z); const zn = b && b.zone;
    if (zn === 'mil') return 'Fort Garrison';
    if (zn === 'down') return 'Downtown'; if (zn === 'rich') return 'Halcyon Heights'; if (zn === 'ind') return 'Ironside Docks'; if (zn === 'resort') return 'Sunset Strip'; if (zn === 'hood') return 'Kingsway'; if (b && b.bi >= CITY.N) return 'Eastgate';
    if (b && (b.bj === 7) && (b.bi === 7 || b.bi === 8)) return 'Central Park';
    if (z > 480) return 'Harbourside';
    if (z < -280) return x < 0 ? 'Northgate' : 'Kestrel Heights';
    return x < -200 ? 'Westbrook' : x > 200 ? 'Eastshore' : z > 0 ? 'Palm Flats' : 'Midtown';
  },
  blockAt(x, z) {
    const bi = Math.floor((x + CITY.half) / CITY.B), bj = Math.floor((z + CITY.half) / CITY.B);
    if (bi < 0 || bj < 0 || bi >= CITY.NX || bj >= CITY.N) return null; return this.blockGrid[bj * CITY.NX + bi] || null;
  },
  block(bi, bj) { return this.blockGrid[bj * CITY.NX + bi] || null;
  },
  corner(bi, bj, c) {
    const a = nodeC(bi) + CITY.RH + CITY.SW / 2, b = nodeC(bi + 1) - CITY.RH - CITY.SW / 2;
    const p = nodeC(bj) + CITY.RH + CITY.SW / 2, q = nodeC(bj + 1) - CITY.RH - CITY.SW / 2;
    return [[a, p], [b, p], [b, q], [a, q]][c];
  },
  sidewalkPoint(bi, bj, side) {
    const cx = (nodeC(bi) + nodeC(bi + 1)) / 2, cz = (nodeC(bj) + nodeC(bj + 1)) / 2;
    const o = CITY.B / 2 - CITY.RH - CITY.SW / 2 + 0.6;
    if (side === 'S') return { x: cx, z: cz + o, h: 0, ox: 0, oz: 1 };
    if (side === 'N') return { x: cx, z: cz - o, h: Math.PI, ox: 0, oz: -1 };
    if (side === 'E') return { x: cx + o, z: cz, h: Math.PI / 2, ox: 1, oz: 0 };
    return { x: cx - o, z: cz, h: -Math.PI / 2, ox: -1, oz: 0 };
  },
  randomLane(px, pz, minD, maxD) {
    if (!isFinite(px) || !isFinite(pz)) return null;
    for (let k = 0; k < 30; k++) {
      const ang = Math.random() * TAU, r = rand(minD, maxD);
      const tx = px + Math.cos(ang) * r, tz = pz + Math.sin(ang) * r;
      const i = clamp(nodeOf(tx), 0, CITY.NX), j = clamp(nodeOf(tz), 0, CITY.N);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => i + a >= 0 && i + a <= CITY.NX && j + b >= 0 && j + b <= CITY.N);
      if (!dirs.length) continue; const [di, dj] = pick(dirs);
      const t = rand(14, CITY.B - 18);
      const rx = -dj, rz = di; // right of travel dir
      const x = nodeC(i) + di * t + rx * 3.5, z = nodeC(j) + dj * t + rz * 3.5;
      const d = Math.hypot(x - px, z - pz); if (d < minD || d > maxD) continue;
      return { x, z, h: Math.atan2(di, dj), i, j, di, dj };
    }
    return null;
  },
  randomSidewalk(px, pz, minD, maxD) {
    for (let k = 0; k < 30; k++) {
      const ang = Math.random() * TAU, r = rand(minD, maxD);
      const blk = this.blockAt(px + Math.cos(ang) * r, pz + Math.sin(ang) * r); if (!blk) continue;
      const c = randi(0, 3); const [x, z] = this.corner(blk.bi, blk.bj, c);
      const n = this.corner(blk.bi, blk.bj, (c + 1) % 4); const t = Math.random();
      const sx = lerp(x, n[0], t), sz = lerp(z, n[1], t);
      const d = Math.hypot(sx - px, sz - pz); if (d < minD || d > maxD) continue;
      return { x: sx, z: sz, bi: blk.bi, bj: blk.bj, c: (c + 1) % 4 };
    }
    return null;
  },

  /* ---------------- build ---------------- */
  build(scene) {
    const rng = mulberry32(1961);
    // deterministic helpers so every player gets the same city
    const rand = (a, b) => a + rng() * (b - a), randi = (a, b) => Math.floor(rand(a, b + 1)), pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const T = THREE;
    const wallA = new GeoBuilder(), wallB = new GeoBuilder(), wallC = new GeoBuilder(), wallD = new GeoBuilder(), wallE = new GeoBuilder(), wallF = new GeoBuilder(), gH = new GeoBuilder(), roofs = new GeoBuilder(), roofG = new GeoBuilder(), marks = new GeoBuilder();
    const gA = new GeoBuilder(), gW = new GeoBuilder(), gG = new GeoBuilder(), gS = new GeoBuilder(), gP = new GeoBuilder();
    const ground = { box: (x, y, z, w, h, d, c) => gW.box(x, y, z, w, h, d, c, { wuv: 3 }) };
    const WH = [1, 1, 1];
    const treeList = [], lampList = [];
    const N = CITY.N, B = CITY.B, RH = CITY.RH, SW = CITY.SW;
    const map = { blocks: [], builds: [], parks: [], tanks: [], flats: [] };
    const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
    const glass = [0x8fb3c9, 0x6d8ea0, 0xa9b7c0, 0x5f7c8a, 0xc7d3d9, 0x9fb1a0, 0xb0a99f, 0x7f8fa6];
    const brick = [0xa0522d, 0x8b5a3c, 0xc19a6b, 0xb5651d, 0xd2b48c, 0x9e9e9e, 0x7d6b5d, 0xc8b8a6, 0x8d6e63];
    const pastel = [0xf5e6c8, 0xe8d0b0, 0xcfe0e8, 0xf0c8c8, 0xd8e8c8, 0xffffff, 0xe6d5f0, 0xf7dc9f];
    // base: asphalt + beach
    gS.box((CITY.XL - CITY.land) / 2, -0.56, 0, CITY.land + CITY.XL, 1, CITY.land * 2, WH, { wuv: 9 });   // sand sits 6cm below the asphalt so the two never z-fight
    gA.box((CITY.XE - CITY.edge) / 2, -0.5, 0, CITY.edge + CITY.XE, 1, CITY.edge * 2, WH, { wuv: 9 });
    const specialByBlock = {}; for (const k in SPECIAL) { const s = SPECIAL[k]; specialByBlock[s.bi + ',' + s.bj] = k; }
    const stuccoC = [0xf3ead8, 0xefe3c6, 0xe9e2d6, 0xf6efe6, 0xdcd2c0, 0xf0d9c4, 0xe4e8ea];
    const resortC = [0xffd7c2, 0xbfe6e0, 0xfff1b8, 0xf7c6d9, 0xc9e3ff, 0xffffff, 0xe0f2d0];
    const concreteC = [0xbcbab4, 0xa9a7a2, 0xcfccc4, 0x9ea3a8, 0xc8c1b4, 0xb3aea3];
    const metalC = [0x8f9aa3, 0xa6a39a, 0x7b8a8f, 0xb7b2a5, 0x6f7f74, 0x9a8a78];
    const terracotta = [0xa4502f, 0x8e4a33, 0xb5623a, 0x5a5f66, 0x3f4650];
    const tankList = [], chimneyList = [], billboards = [];
    const billboard = (bx0, bz0, bx1, bz1, y) => { if (y > 60) return; const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, blk = this.blockAt(cx, cz); if (!blk) return; const bcx = (blk.x0 + blk.x1) / 2, bcz = (blk.z0 + blk.z1) / 2;
      const dx = cx - bcx, dz = cz - bcz; let face = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'E' : 'W') : (dz > 0 ? 'S' : 'N'); const fx = face === 'E' ? bx1 - 1 : face === 'W' ? bx0 + 1 : cx, fz = face === 'S' ? bz1 - 1 : face === 'N' ? bz0 + 1 : cz; billboards.push([fx, fz, y, face, Math.floor(rng() * 6)]); };
    const B3 = (gb, x0, z0, x1, z1, y0, h, col, o) => { gb.box((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, hex(col), Object.assign({ top: false, bottom: false, uv: true }, o || {})); };
    const solid = (x0, z0, x1, z1, h, mc) => { const o = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, mc }; this.addCollider(o); map.builds.push(o); return o; };
    const flatRoof = (x0, z0, x1, z1, y, col = 0x6f6f6f) => roofs.box((x0 + x1) / 2, y + 0.15, (z0 + z1) / 2, x1 - x0 + 0.3, 0.3, z1 - z0 + 0.3, hex(col));
    const roofJunk = (x0, z0, x1, z1, y) => { // AC units, water tanks, stair housings
      const w = x1 - x0, d = z1 - z0; if (w < 8 || d < 8) return;
      for (let k = 0, n = 1 + Math.floor(rng() * 3); k < n; k++) roofs.box(rand(x0 + 2, x1 - 2), y + 0.9, rand(z0 + 2, z1 - 2), 1.8, 1.5, 1.2, hex(0x9a9a9a));
      if (rng() < 0.5) roofs.box(x0 + w * 0.25, y + 1.6, z0 + d * 0.3, 3, 3, 3, hex(0x7a7a7a));
      if (rng() < 0.3) tankList.push([rand(x0 + 3, x1 - 3), rand(z0 + 3, z1 - 3), 1.4, 3, 0x8a6a4a, y + 0.3]);
    };
    // ---------- building styles ----------
    const tower = (bx0, bz0, bx1, bz1, h) => {
      const style = pick(['box', 'box', 'setback', 'setback', 'deco', 'twin', 'band', 'slab']); const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, w = bx1 - bx0, d = bz1 - bz0;
      if (style === 'box') { const col = pick(glass); B3(wallA, bx0, bz0, bx1, bz1, 0, h, col); flatRoof(bx0, bz0, bx1, bz1, h); roofJunk(bx0, bz0, bx1, bz1, h); solid(bx0, bz0, bx1, bz1, h, '#9fb3c4'); return; }
      if (style === 'setback') { // three tiers, each narrower
        const col = pick(glass), gb = rng() < 0.5 ? wallA : wallD; let y = 0, s = 1, tiers = [0.45, 0.33, 0.22];
        for (let t = 0; t < 3; t++) { const hw = w * s / 2, hd = d * s / 2, th = h * tiers[t]; B3(gb, cx - hw, cz - hd, cx + hw, cz + hd, y, th, gb === wallA ? col : pick(concreteC)); y += th; flatRoof(cx - hw, cz - hd, cx + hw, cz + hd, y); s -= 0.22; }
        roofs.box(cx, y + 5, cz, 0.5, 10, 0.5, hex(0xb0b0b0)); solid(bx0, bz0, bx1, bz1, h, '#8fa3b6'); return; }
      if (style === 'deco') { // stone art-deco: stepped crown, piers and a spire
        const col = pick([0xd8cdb4, 0xcbbd9e, 0xb9b0a0, 0xe0d6c2]); B3(wallD, bx0, bz0, bx1, bz1, 0, h * 0.78, col);
        for (const [fx, fz] of [[bx0, bz0], [bx1, bz0], [bx0, bz1], [bx1, bz1]]) roofs.box(fx, h * 0.39, fz, 1.6, h * 0.78, 1.6, hex(col));
        let y = h * 0.78, s = 0.8; for (let t = 0; t < 4; t++) { const th = h * 0.055; B3(wallD, cx - w * s / 2, cz - d * s / 2, cx + w * s / 2, cz + d * s / 2, y, th, col); y += th; roofs.box(cx, y, cz, w * s + 0.4, 0.4, d * s + 0.4, hex(0xe8dcc0)); s -= 0.17; }
        roofs.box(cx, y + h * 0.09, cz, 0.7, h * 0.18, 0.7, hex(0xd9c47a)); solid(bx0, bz0, bx1, bz1, h * 0.78, '#c9bea6'); return; }
      if (style === 'twin') { // podium with two slim towers
        const pc = pick(concreteC), col = pick(glass); B3(wallD, bx0, bz0, bx1, bz1, 0, 14, pc); flatRoof(bx0, bz0, bx1, bz1, 14, 0x5f6b5f);
        const tw = Math.min(w, d) * 0.36; for (const [ox, oz] of [[-0.22, -0.22], [0.22, 0.22]]) { const tx = cx + ox * w, tz = cz + oz * d; B3(wallA, tx - tw / 2, tz - tw / 2, tx + tw / 2, tz + tw / 2, 14, h - 14, col); flatRoof(tx - tw / 2, tz - tw / 2, tx + tw / 2, tz + tw / 2, h); }
        solid(bx0, bz0, bx1, bz1, 14, '#a7a7a7'); solid(cx - 0.22 * w - tw / 2, cz - 0.22 * d - tw / 2, cx - 0.22 * w + tw / 2, cz - 0.22 * d + tw / 2, h, '#8fa3b6'); solid(cx + 0.22 * w - tw / 2, cz + 0.22 * d - tw / 2, cx + 0.22 * w + tw / 2, cz + 0.22 * d + tw / 2, h, '#8fa3b6'); return; }
      if (style === 'band') { // concrete office with ribbon windows and protruding floor bands
        const col = pick(concreteC); B3(wallD, bx0, bz0, bx1, bz1, 0, h, col); for (let y = 7; y < h - 2; y += 10.5) roofs.box(cx, y, cz, w + 0.5, 0.35, d + 0.5, hex(0xd8d6d0));
        flatRoof(bx0, bz0, bx1, bz1, h); roofJunk(bx0, bz0, bx1, bz1, h); solid(bx0, bz0, bx1, bz1, h, '#b4b2ac'); return; }
      // slab: tall thin tower turned 90°, with a dark glass crown
      const thin = w > d; const sx0 = thin ? bx0 : cx - w * 0.3, sx1 = thin ? bx1 : cx + w * 0.3, sz0 = thin ? cz - d * 0.3 : bz0, sz1 = thin ? cz + d * 0.3 : bz1;
      B3(wallA, sx0, sz0, sx1, sz1, 0, h * 1.15, pick([0x5f7c8a, 0x6d8ea0, 0x3f5866])); roofs.box((sx0 + sx1) / 2, h * 1.15 + 1.5, (sz0 + sz1) / 2, sx1 - sx0, 3, sz1 - sz0, hex(0x2a2f36)); solid(sx0, sz0, sx1, sz1, h * 1.15, '#6d8ea0');
    };
    const midrise = (bx0, bz0, bx1, bz1, h, side) => {
      const style = pick(['brick', 'brick', 'office', 'stucco', 'shops']); const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, w = bx1 - bx0, d = bz1 - bz0;
      if (style === 'office') { B3(wallD, bx0, bz0, bx1, bz1, 0, h, pick(concreteC)); flatRoof(bx0, bz0, bx1, bz1, h); if (rng() < 0.35) billboard(bx0, bz0, bx1, bz1, h + 0.3); else roofJunk(bx0, bz0, bx1, bz1, h); solid(bx0, bz0, bx1, bz1, h, '#b0aea8'); return; }
      if (style === 'stucco') { // colourful apartments with balconies
        const col = pick(resortC); B3(wallE, bx0, bz0, bx1, bz1, 0, h, col); for (let y = 3.5; y < h - 1; y += 3.5) { roofs.box(cx, y, bz1 + 0.6, w * 0.8, 0.25, 1.2, hex(0xf2f2f2)); roofs.box(cx, y + 0.55, bz1 + 1.15, w * 0.8, 0.9, 0.08, hex(0xdadada)); }
        roofs.box(cx, h + 0.4, cz, w + 0.6, 0.8, d + 0.6, hex(0xe8e2d6)); solid(bx0, bz0, bx1, bz1, h, '#d6b8a8'); return; }
      const col = pick(brick); B3(wallB, bx0, bz0, bx1, bz1, 0, h, col);
      roofs.box(cx, h + 0.35, cz, w + 0.9, 0.7, d + 0.9, hex(0xcfc6b4));                              // cornice
      if (style === 'shops' || rng() < 0.5) { const ac = pick([0x2e7d32, 0xb71c1c, 0x1565c0, 0xf9a825, 0x4e342e, 0x00838f]); // street-level shopfront awnings
        for (const [ax, az, aw, ad] of [[cx, bz1 + 1.0, w * 0.9, 1.8], [cx, bz0 - 1.0, w * 0.9, 1.8]]) roofs.box(ax, 3.4, az, aw, 0.18, ad, hex(ac)); }
      if (h > 14 && rng() < 0.6) tankList.push([cx + rand(-2, 2), cz + rand(-2, 2), 1.6, 3.2, 0x7a5a3c, h + 0.7]);
      else if (rng() < 0.3) billboard(bx0, bz0, bx1, bz1, h + 0.7);
      flatRoof(bx0, bz0, bx1, bz1, h + 0.7, 0x5c5c5c); solid(bx0, bz0, bx1, bz1, h, '#b07a5e');
    };
    const house = (bx0, bz0, bx1, bz1) => {
      const h = 3.2 + (rng() < 0.4 ? 3.2 : 0), col = pick(pastel); B3(wallC, bx0, bz0, bx1, bz1, 0, h, col);
      const rc = hex(pick([0x7b3f2a, 0x4a4a4a, 0x6d3b2a, 0x3d5a6c, 0x5b4636])); if (rng() < 0.5) roofG.gable((bx0 + bx1) / 2, (bz0 + bz1) / 2, bx1 - bx0 + 0.6, bz1 - bz0 + 0.6, h, 2.2, rc); else roofG.hip((bx0 + bx1) / 2, (bz0 + bz1) / 2, bx1 - bx0 + 0.6, bz1 - bz0 + 0.6, h, 1.9, rc);
      if (rng() < 0.6) { const gx = bx1 + 0.2, gw = 3.6; B3(wallC, gx, bz1 - 6.5, gx + gw, bz1, 0, 2.8, col); roofs.box(gx + gw / 2, 2.95, bz1 - 3.25, gw + 0.3, 0.3, 6.8, hex(0x5a5a5a)); solid(gx, bz1 - 6.5, gx + gw, bz1, 2.8, '#c9b9a0'); }
      if (rng() < 0.5) for (const [fx, fz, fw, fd] of [[(bx0 + bx1) / 2, bz1 + 2.8, bx1 - bx0 + 4, 0.12]]) roofs.box(fx, 0.55, fz, fw, 0.8, fd, hex(0xf4f4f0));   // picket fence
      solid(bx0, bz0, bx1, bz1, h + 2, '#c9b9a0');
    };
    const mansion = (lx0, lz0, lx1, lz1) => { // Halcyon Heights estate on its own lot
      const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2, w = lx1 - lx0, d = lz1 - lz0;
      const col = pick(stuccoC), rc = hex(pick(terracotta)), mw = w * rand(0.5, 0.62), md = d * rand(0.36, 0.44), my = cz - d * 0.08;
      const mx0 = cx - mw / 2, mx1 = cx + mw / 2, mz0 = my - md / 2, mz1 = my + md / 2, h = 7.2;
      B3(wallE, mx0, mz0, mx1, mz1, 0, h, col); roofG.hip(cx, my, mw + 1.2, md + 1.2, h, 3.2, rc);
      const ww = mw * 0.42, wz0 = mz1 - 1, wz1 = mz1 + md * 0.55, side = rng() < 0.5 ? -1 : 1, wx0 = side < 0 ? mx0 : mx1 - ww, wx1 = wx0 + ww;   // single-storey wing
      B3(wallE, wx0, wz0, wx1, wz1, 0, 3.8, col); roofG.hip((wx0 + wx1) / 2, (wz0 + wz1) / 2, ww + 0.8, wz1 - wz0 + 0.8, 3.8, 1.8, rc);
      const ex = cx + (side < 0 ? mw * 0.18 : -mw * 0.18);                                                // portico with columns
      roofs.box(ex, 4.6, mz1 + 1.6, 6, 0.4, 3.4, hex(0xf6f3ec)); for (const k of [-2.6, -0.9, 0.9, 2.6]) roofs.box(ex + k, 2.2, mz1 + 3.0, 0.45, 4.4, 0.45, hex(0xf6f3ec));
      marks.flat(ex, 0.2, (mz1 + lz1) / 2 + 2, 4, lz1 - mz1 - 3, hex(0xd9d3c6));                        // driveway
      const px = side < 0 ? cx + mw * 0.12 : cx - mw * 0.12 - 9, pz = mz0 - 7;                          // pool + deck
      if (pz - 4 > lz0 + 2) { marks.flat(px + 4.5, 0.2, pz, 12, 7, hex(0xe6dccb)); marks.flat(px + 4.5, 0.215, pz, 9, 4.5, hex(0x29b6e8)); }
      // hedges around the lot with a gap for the drive
      const hg = hex(0x2f5d2a), hh = 1.6; gH.box(cx, hh / 2 + 0.16, lz0 + 0.5, w - 1, hh, 1, hg, { wuv: 2 }); gH.box(lx0 + 0.5, hh / 2 + 0.16, cz, 1, hh, d - 1, hg, { wuv: 2 }); gH.box(lx1 - 0.5, hh / 2 + 0.16, cz, 1, hh, d - 1, hg, { wuv: 2 });
      const g0 = ex - 3, g1 = ex + 3; if (g0 > lx0 + 1) gH.box((lx0 + 1 + g0) / 2, hh / 2 + 0.16, lz1 - 0.5, g0 - lx0 - 1, hh, 1, hg, { wuv: 2 }); if (g1 < lx1 - 1) gH.box((g1 + lx1 - 1) / 2, hh / 2 + 0.16, lz1 - 0.5, lx1 - 1 - g1, hh, 1, hg, { wuv: 2 });
      for (const gx of [g0, g1]) roofs.box(gx, 1.3, lz1 - 0.5, 0.8, 2.6, 0.8, hex(0xe9e4d8));                 // gate pillars
      for (let k = 0; k < 4; k++) treeList.push([rand(lx0 + 3, lx1 - 3), lz0 + rand(2.5, 5), rand(0.9, 1.3), rng() < 0.4]);
      solid(mx0, mz0, mx1, mz1, h + 3, '#e6d3b8'); solid(wx0, wz0, wx1, wz1, 4.5, '#e6d3b8');
      for (const [a, b] of [[lx0, lx1]]) { this.addCollider({ minX: a, maxX: b, minZ: lz0, maxZ: lz0 + 1, h: hh }); }
      this.addCollider({ minX: lx0, maxX: lx0 + 1, minZ: lz0, maxZ: lz1, h: hh }); this.addCollider({ minX: lx1 - 1, maxX: lx1, minZ: lz0, maxZ: lz1, h: hh });
    };
    const warehouse = (bx0, bz0, bx1, bz1) => {
      const h = rand(7, 11), col = pick(metalC); B3(wallF, bx0, bz0, bx1, bz1, 0, h, col);
      roofs.sawtooth(bx0, bz0, bx1, bz1, h, 2.4, hex(pick([0x8a8f93, 0x6e7378, 0x9b8e7e])));
      if (rng() < 0.6) roofs.box((bx0 + bx1) / 2, 2.2, bz1 + 0.06, Math.min(6, (bx1 - bx0) * 0.4), 4.4, 0.12, hex(0x4a4f55));   // roller door
      if (rng() < 0.35) chimneyList.push([bx0 + 2.5, bz0 + 2.5, 0.9, h + rand(10, 20)]);
      solid(bx0, bz0, bx1, bz1, h + 2.4, '#8d969c');
    };
    const yard = (ix0, iz0, ix1, iz1) => { // container yard + tanks
      const cc = [0xc0392b, 0x2471a3, 0x1e8449, 0xd68910, 0x7d3c98, 0x839192, 0xa04000];
      for (let z = iz0 + 3; z < iz1 - 4; z += 3.4) for (let x = ix0 + 3; x < ix1 - 13; x += 14) { if (rng() < 0.25) continue; const st = 1 + Math.floor(rng() * 3);
        for (let s = 0; s < st; s++) roofs.box(x + 6, 1.3 + s * 2.6 + 0.16, z, 12, 2.55, 2.4, hex(pick(cc))); solid(x, z - 1.2, x + 12, z + 1.2, st * 2.6, '#a35d4a'); }
    };
    const tanks = (ix0, iz0, ix1, iz1) => { for (let x = ix0 + 9; x < ix1 - 8; x += 18) for (let z = iz0 + 9; z < iz1 - 8; z += 18) { const r = rand(5, 7.5); tankList.push([x, z, r, rand(8, 14), pick([0xe8e8e8, 0xd9d4c8, 0xbfc6cc]), 0.16]); } };
    const hotel = (bx0, bz0, bx1, bz1) => {
      const h = 3.5 * randi(5, 10), col = pick(resortC), cx = (bx0 + bx1) / 2, w = bx1 - bx0, d = bz1 - bz0; B3(wallE, bx0, bz0, bx1, bz1, 0, h, col);
      for (let y = 3.5; y < h - 1; y += 3.5) { roofs.box(cx, y, bz1 + 0.8, w * 0.92, 0.25, 1.6, hex(0xffffff)); roofs.box(cx, y + 0.5, bz1 + 1.55, w * 0.92, 0.8, 0.08, hex(0x9fd8e8)); }
      roofs.box(cx, h + 0.5, (bz0 + bz1) / 2, w + 0.8, 1, d + 0.8, hex(0xffffff)); if (w > 14 && d > 14) marks.flat(cx, h + 1.02, (bz0 + bz1) / 2, w * 0.45, d * 0.3, hex(0x29b6e8));
      solid(bx0, bz0, bx1, bz1, h, '#f2c9b8');
    };
    // ---------- blocks ----------
    // ---------- Kingsway: the east-side hood — rowhouses, the projects, corner stores, courts, tags on every wall ----------
    const graf = new GeoBuilder(); this.hoodSpots = []; this.hoodBlocks = [];
    const hoodBrick = [0x8b5a3c, 0xa0522d, 0x7d6b5d, 0x9e7b63, 0x7a4a36, 0x6f6a64], hoodHouse = [0xc9b79c, 0xa7b3a5, 0xd6c3a0, 0x9fa8b0, 0xcaa48a, 0xb5b5a8, 0xd8cbb0, 0x9c8f7a];
    const tag = (face, a0, a1, w, y0) => {   // a spray-painted tag on one face of a wall: face N/S/E/W, a0..a1 = wall span, w = wall coordinate
      const len = a1 - a0; if (len < 3) return; const tw = Math.min(len - 0.6, 2.6 + rng() * 2.6), th = tw * (0.38 + rng() * 0.12), c0 = a0 + 0.3 + rng() * (len - tw - 0.6), y = (y0 || 0.35) + rng() * 0.5;
      const cell = Math.floor(rng() * 8), u0 = (cell % 4) / 4, v0 = cell < 4 ? 0.5 : 0, u1 = u0 + 0.25, v1 = v0 + 0.5, col = [1, 1, 1], uv = [u0, v0, u1, v0, u1, v1, u0, v1];
      if (face === 'S') graf.quad([c0, y, w + 0.04], [c0 + tw, y, w + 0.04], [c0 + tw, y + th, w + 0.04], [c0, y + th, w + 0.04], [0, 0, 1], uv, col);
      else if (face === 'N') graf.quad([c0 + tw, y, w - 0.04], [c0, y, w - 0.04], [c0, y + th, w - 0.04], [c0 + tw, y + th, w - 0.04], [0, 0, -1], uv, col);
      else if (face === 'E') graf.quad([w + 0.04, y, c0 + tw], [w + 0.04, y, c0], [w + 0.04, y + th, c0], [w + 0.04, y + th, c0 + tw], [1, 0, 0], uv, col);
      else graf.quad([w - 0.04, y, c0], [w - 0.04, y, c0 + tw], [w - 0.04, y + th, c0 + tw], [w - 0.04, y + th, c0], [-1, 0, 0], uv, col);
    };
    const tagBox = (x0, z0, x1, z1, n = 1) => { const faces = ['N', 'S', 'E', 'W']; for (let k = 0; k < n; k++) { const f = pick(faces); if (f === 'N') tag('N', x0, x1, z0); else if (f === 'S') tag('S', x0, x1, z1); else if (f === 'E') tag('E', z0, z1, x1); else tag('W', z0, z1, x0); } };
    const chainFence = (x0, z0, x1, z1, gapSide) => {   // posts + top rail + a see-through mesh panel suggested by thin wires
      const seg = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 3)); for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); roofs.box(x, 0.95, z, 0.07, 1.9, 0.07, hex(0x8c9196)); }
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, alongX = Math.abs(bx - ax) > Math.abs(bz - az); roofs.box(mx, 1.9, mz, alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, hex(0x9aa0a6));
        for (const y of [0.6, 1.25]) roofs.box(mx, y, mz, alongX ? len : 0.02, 0.02, alongX ? 0.02 : len, hex(0x7d8287));
        this.addCollider({ minX: Math.min(ax, bx) - 0.1, maxX: Math.max(ax, bx) + 0.1, minZ: Math.min(az, bz) - 0.1, maxZ: Math.max(az, bz) + 0.1, h: 1.9 }); };
      if (gapSide !== 'N') seg(x0, z0, x1, z0); if (gapSide !== 'S') seg(x0, z1, x1, z1); if (gapSide !== 'W') seg(x0, z0, x0, z1); if (gapSide !== 'E') seg(x1, z0, x1, z1);
    };
    const court = (cx, cz, rot) => {   // outdoor basketball court with hoops
      const w = rot ? 26 : 14, d = rot ? 14 : 26; marks.flat(cx, 0.2, cz, w + 2, d + 2, hex(0x5a5d61)); marks.flat(cx, 0.205, cz, w, d, hex(0xa4513a));
      const L = (x, z, ww, dd) => marks.flat(x, 0.21, z, ww, dd, hex(0xf2f2f2)); L(cx, cz - d / 2, w, 0.12); L(cx, cz + d / 2, w, 0.12); L(cx - w / 2, cz, 0.12, d); L(cx + w / 2, cz, 0.12, d); if (rot) L(cx, cz, 0.12, d); else L(cx, cz, w, 0.12);
      for (const s of [1, -1]) { const hx = rot ? cx + s * (w / 2 - 0.4) : cx, hz = rot ? cz : cz + s * (d / 2 - 0.4); roofs.box(hx, 1.6, hz, 0.14, 3.2, 0.14, hex(0x3a3d42)); roofs.box(rot ? hx - s * 0.5 : hx, 3.2, rot ? hz : hz - s * 0.5, rot ? 0.06 : 1.8, 1.1, rot ? 1.8 : 0.06, hex(0xf4f4f4));
        roofs.box(rot ? hx - s * 0.85 : hx, 2.9, rot ? hz : hz - s * 0.85, 0.46, 0.04, 0.46, hex(0xe25b1b)); this.addCollider({ circle: true, x: hx, z: hz, r: 0.2, h: 3.4, minX: hx - 0.3, maxX: hx + 0.3, minZ: hz - 0.3, maxZ: hz + 0.3 }); }
      chainFence(cx - w / 2 - 1.5, cz - d / 2 - 1.5, cx + w / 2 + 1.5, cz + d / 2 + 1.5, rot ? 'S' : 'E'); this.hoodSpots.push({ x: cx, z: cz, kind: 'court' });
    };
    const rowhouse = (bx0, bz0, bx1, bz1, front) => {
      const h = rng() < 0.6 ? 6.4 : 3.4, col = pick(rng() < 0.45 ? hoodBrick : hoodHouse), gb = rng() < 0.45 ? wallB : wallC; B3(gb, bx0, bz0, bx1, bz1, 0, h, col);
      if (rng() < 0.55) flatRoof(bx0, bz0, bx1, bz1, h, 0x3d3d3d); else roofG.gable((bx0 + bx1) / 2, (bz0 + bz1) / 2, bx1 - bx0 + 0.5, bz1 - bz0 + 0.5, h, 1.6, hex(pick([0x3a3a3a, 0x4a3b30, 0x5a4a3a])));
      const cx = (bx0 + bx1) / 2, fz = front === 'S' ? bz1 : bz0, dz = front === 'S' ? 1 : -1;
      roofs.box(cx, 2.9, fz + dz * 1.0, (bx1 - bx0) * 0.6, 0.15, 2.0, hex(0x6b6159)); for (const sx of [-1, 1]) roofs.box(cx + sx * (bx1 - bx0) * 0.28, 1.45, fz + dz * 1.9, 0.14, 2.9, 0.14, hex(0xd8d2c4));   // porch roof + posts
      roofs.box(cx, 0.35, fz + dz * 1.0, (bx1 - bx0) * 0.6, 0.4, 2.0, hex(0x9a948a));                          // porch deck
      if (rng() < 0.25) roofs.box(cx + (bx1 - bx0) * 0.25, 1.6, fz + dz * 0.04, 1.2, 1.3, 0.05, hex(0x8a6a44));    // boarded-up window
      if (rng() < 0.5) tagBox(bx0, bz0, bx1, bz1, 1);
      solid(bx0, bz0, bx1, bz1, h + 1, '#9d8d7e');
    };
    const projects = (ix0, iz0, ix1, iz1, cx, cz) => {
      const col = pick([0x8b5a3c, 0x7d4b36, 0x9a6a50]), h = 3.5 * (4 + Math.floor(rng() * 3)), dep = 12;
      for (const [z0, z1, face] of [[iz0 + 1, iz0 + 1 + dep, 'S'], [iz1 - 1 - dep, iz1 - 1, 'N']]) {
        B3(wallB, ix0 + 2, z0, ix1 - 2, z1, 0, h, col); flatRoof(ix0 + 2, z0, ix1 - 2, z1, h, 0x4b4b4b); roofJunk(ix0 + 2, z0, ix1 - 2, z1, h);
        const ez = face === 'S' ? z1 : z0, s = face === 'S' ? 1 : -1;
        for (let y = 3.5; y < h - 0.5; y += 3.5) { roofs.box(cx, y, ez + s * 0.8, ix1 - ix0 - 4, 0.22, 1.6, hex(0xa7a39b)); roofs.box(cx, y + 0.55, ez + s * 1.55, ix1 - ix0 - 4, 0.9, 0.06, hex(0x55595e)); }   // open walkways with railings
        for (const sx of [ix0 + 5, ix1 - 5]) roofs.box(sx, h / 2, ez + s * 1.2, 2.2, h, 2.2, hex(0x9e9a92));   // stair towers
        tag(face, ix0 + 2, ix1 - 2, ez, 0.3); tag(face, ix0 + 2, ix1 - 2, ez, 0.3); solid(ix0 + 2, z0, ix1 - 2, z1, h, '#8a5a44');
      }
      court(cx, cz, true); gG.box(cx, 0.165, cz, ix1 - ix0, 0.03, iz1 - iz0 - 2 * dep - 2, hex(0xa8a27a), { wuv: 7 });
    };
    const shops = (ix0, iz0, ix1, iz1, cx, cz) => {   // a strip of corner stores facing the south street, rowhouses behind
      const z1 = iz1, z0 = iz1 - 13, names = 4, w = (ix1 - ix0) / names;
      for (let k = 0; k < names; k++) { const x0 = ix0 + k * w + 0.2, x1 = x0 + w - 0.4, c = pick([0xd8cbb0, 0xb8a48a, 0x9fa8b0, 0xc9b79c, 0x8b5a3c]);
        B3(wallD, x0, z0, x1, z1, 0, 4.6, c); flatRoof(x0, z0, x1, z1, 4.6, 0x444444); roofs.box((x0 + x1) / 2, 5.0, z1 + 0.05, x1 - x0, 0.8, 0.12, hex(pick([0xc0392b, 0xf1c40f, 0x2471a3, 0x27ae60, 0x8e44ad, 0xe67e22])));   // sign band
        roofs.box((x0 + x1) / 2, 3.5, z1 + 0.9, x1 - x0 - 0.4, 0.12, 1.8, hex(pick([0x8e2c2c, 0x2c5e8e, 0x2e7d32, 0x5d4037])));                // awning
        if (rng() < 0.4) roofs.box((x0 + x1) / 2, 1.5, z1 + 0.06, (x1 - x0) * 0.7, 3.0, 0.06, hex(0x5f6368));                              // roller shutter down
        tag('S', x0, x1, z1, 0.2); solid(x0, z0, x1, z1, 5.4, '#9a8f84'); }
      this.hoodSpots.push({ x: cx, z: z1 + 3, kind: 'store' });
      const hw = (ix1 - ix0) / 3; for (let k = 0; k < 3; k++) rowhouse(ix0 + k * hw + 2, iz0 + 3, ix0 + (k + 1) * hw - 2, z0 - 8, 'N');
    };
    const lot = (ix0, iz0, ix1, iz1, cx, cz) => {   // fenced vacant lot with a tagged wall, a couch and some old tyres
      gS.box(cx, 0.165, cz, ix1 - ix0, 0.03, (iz1 - iz0) * 0.5, hex(0x9c937e), { wuv: 4 });
      const lz0 = cz - (iz1 - iz0) * 0.25, lz1 = cz + (iz1 - iz0) * 0.25; chainFence(ix0 + 1, lz0, ix1 - 1, lz1, 'S');
      roofs.box(cx, 1.4, lz0 + 0.4, ix1 - ix0 - 6, 2.8, 0.5, hex(0x9e9a92)); this.addCollider({ minX: ix0 + 3, maxX: ix1 - 3, minZ: lz0 + 0.1, maxZ: lz0 + 0.7, h: 2.8 });
      for (let k = 0; k < 4; k++) tag('S', ix0 + 3 + k * (ix1 - ix0 - 6) / 4, ix0 + 3 + (k + 1) * (ix1 - ix0 - 6) / 4, lz0 + 0.65, 0.2);
      roofs.box(cx - 6, 0.45, cz, 2.2, 0.5, 0.9, hex(0x6d5a3a)); roofs.box(cx - 6, 0.85, cz - 0.35, 2.2, 0.6, 0.2, hex(0x6d5a3a));   // abandoned couch
      for (let k = 0; k < 3; k++) roofs.box(cx + 5 + k * 0.4, 0.2 + k * 0.22, cz + 3, 0.7, 0.22, 0.7, hex(0x161616));                 // stacked tyres
      this.hoodSpots.push({ x: cx, z: cz + 2, kind: 'lot' });
      const hw = (ix1 - ix0) / 3; for (let k = 0; k < 3; k++) { rowhouse(ix0 + k * hw + 2, iz0 + 2, ix0 + (k + 1) * hw - 2, lz0 - 6, 'N'); rowhouse(ix0 + k * hw + 2, lz1 + 6, ix0 + (k + 1) * hw - 2, iz1 - 2, 'S'); }
    };
    const hoodBlock = (blk, ix0, iz0, ix1, iz1, cx, cz) => {
      this.hoodBlocks.push(blk); gG.box(cx, 0.16, cz, ix1 - ix0, 0.04, iz1 - iz0, hex(0xbdb58c), { wuv: 7 });   // patchy, dry yards
      const kind = (blk.bi * 5 + blk.bj * 3) % 5;
      if (kind === 2) return projects(ix0, iz0, ix1, iz1, cx, cz);
      if (kind === 3) return shops(ix0, iz0, ix1, iz1, cx, cz);
      if (kind === 4) return lot(ix0, iz0, ix1, iz1, cx, cz);
      const hw = (ix1 - ix0) / 4;   // two rows of four rowhouses, back to back
      for (let k = 0; k < 4; k++) { rowhouse(ix0 + k * hw + 1.5, iz0 + 3, ix0 + (k + 1) * hw - 1.5, cz - 5, 'N'); rowhouse(ix0 + k * hw + 1.5, cz + 5, ix0 + (k + 1) * hw - 1.5, iz1 - 3, 'S'); }
      this.hoodSpots.push({ x: cx, z: iz1 + 1.5, kind: 'corner' }, { x: ix0 - 1.5, z: cz, kind: 'corner' });
    };
    const buildBlock = (bi, bj) => {
      const x0 = nodeC(bi) + RH, x1 = nodeC(bi + 1) - RH, z0 = nodeC(bj) + RH, z1 = nodeC(bj + 1) - RH;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const d = Math.hypot(cx - 0, cz + 80) / CITY.half;
      const park = PARKS.has(bi + ',' + bj);
      const special = specialByBlock[bi + ',' + bj];
      let zone = bi >= N ? (park ? 'park' : bj <= 1 || bj >= N - 2 || bi === CITY.NX - 1 ? 'res' : 'hood') : park ? 'park' : (bi <= 4 && bj <= 4) || (bi <= 2 && bj <= 6) ? 'rich' : (bi >= 13 && bj >= 3 && bj <= 13) ? 'ind' : (bj === N - 1 && bi >= 4 && bi <= 12) ? 'resort' : d < 0.34 ? 'down' : d < 0.64 ? 'mid' : 'res';
      if (special && (zone === 'rich' || zone === 'ind' || zone === 'resort')) zone = 'mid';
      if (MIL_BLOCKS.has(bi + ',' + bj)) zone = 'mil';
      const blk = { bi, bj, x0, x1, z0, z1, zone, special }; this.blocks.push(blk); map.blocks.push(blk); this.blockGrid[bj * CITY.NX + bi] = blk;
      gW.box(cx, 0.075, cz, x1 - x0, 0.15, z1 - z0, WH, { wuv: 3 });
      [[x0 + 0.6, z0 + 0.6], [x1 - 0.6, z0 + 0.6], [x1 - 0.6, z1 - 0.6], [x0 + 0.6, z1 - 0.6]].forEach(p => lampList.push(p));
      const ix0 = x0 + SW, ix1 = x1 - SW, iz0 = z0 + SW, iz1 = z1 - SW;
      if (zone === 'hood') { hoodBlock(blk, ix0, iz0, ix1, iz1, cx, cz); return; }
      if (zone === 'mil') { gA.box(cx, 0.165, cz, ix1 - ix0, 0.03, iz1 - iz0, hex(0x9a9884), { wuv: 9 }); return; }   // Base.build() fills it in
      if (zone === 'park') {
        gG.box(cx, 0.16, cz, ix1 - ix0, 0.04, iz1 - iz0, WH, { wuv: 7 });
        gS.box(cx, 0.17, cz, 3, 0.04, iz1 - iz0, hex(0xe0d6c0), { wuv: 4 }); gS.box(cx, 0.17, cz, ix1 - ix0, 0.04, 3, hex(0xe0d6c0), { wuv: 4 });
        for (let k = 0; k < 26; k++) { const tx = rand(ix0 + 2, ix1 - 2), tz = rand(iz0 + 2, iz1 - 2); if (Math.abs(tx - cx) < 3 || Math.abs(tz - cz) < 3) continue; treeList.push([tx, tz, rand(0.8, 1.4)]); }
        if (rng() < 0.5) { marks.flat(cx + 14, 0.2, cz - 14, 14, 9, hex(0x3f8fc4)); } else roofs.box(cx, 2.2, cz, 4, 0.3, 4, hex(0xe8e2d0));   // pond or bandstand
        map.parks.push(blk); return;
      }
      if (zone === 'rich') { gG.box(cx, 0.16, cz, ix1 - ix0, 0.04, iz1 - iz0, hex(0xcfe8b8), { wuv: 7 });
        if (special) { /* falls through to normal frontage below */ } else {
          const hw = (ix1 - ix0) / 2, hd = (iz1 - iz0) / 2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) mansion(ix0 + a * hw + 0.5, iz0 + b * hd + 0.5, ix0 + (a + 1) * hw - 0.5, iz0 + (b + 1) * hd - 0.5);
          return; } }
      if (zone === 'res') gG.box(cx, 0.16, cz, ix1 - ix0, 0.04, iz1 - iz0, hex(0xd8e8c8), { wuv: 7 });
      if (zone === 'ind') { gA.box(cx, 0.165, cz, ix1 - ix0, 0.03, iz1 - iz0, hex(0xb8b8b8), { wuv: 9 });
        const kind = (bi * 7 + bj * 3) % 4; const hw = (ix1 - ix0) / 2;
        if (kind === 0) { warehouse(ix0 + 1, iz0 + 1, ix1 - 1, iz0 + (iz1 - iz0) * 0.55); yard(ix0, iz0 + (iz1 - iz0) * 0.6, ix1, iz1); }
        else if (kind === 1) { tanks(ix0, iz0, ix0 + hw, iz1); warehouse(ix0 + hw + 2, iz0 + 2, ix1 - 1, iz1 - 2); }
        else if (kind === 2) { warehouse(ix0 + 1, iz0 + 1, ix0 + hw - 1, iz1 - 1); warehouse(ix0 + hw + 1, iz0 + 1, ix1 - 1, iz1 - 1); }
        else yard(ix0, iz0, ix1, iz1);
        return; }
      if (zone === 'resort') { gS.box(cx, 0.165, cz, ix1 - ix0, 0.03, iz1 - iz0, hex(0xf0e6cc), { wuv: 4 });
        hotel(ix0 + 2, iz0 + 2, cx - 2, iz1 - 6); hotel(cx + 2, iz0 + 2, ix1 - 2, iz1 - 6);
        for (let t = ix0 + 3; t < ix1 - 2; t += 7) treeList.push([t, iz1 - 2.5, 1.2, true]); return; }
      const k = zone === 'down' ? 2 : zone === 'mid' ? (rng() < 0.5 ? 2 : 3) : 3;
      const gap = zone === 'res' ? 0 : 2.5;
      const cw = (ix1 - ix0 - gap * (k - 1)) / k, cd = (iz1 - iz0 - gap * (k - 1)) / k;
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
        let bx0 = ix0 + a * (cw + gap), bz0 = iz0 + b * (cd + gap), bx1 = bx0 + cw, bz1 = bz0 + cd;
        let h, margin = zone === 'res' ? 4 + rng() * 2 : 0.5;
        if (zone === 'res' && (a === 1 && b === 1)) { treeList.push([(bx0 + bx1) / 2, (bz0 + bz1) / 2, 1.1]); continue; }
        let sp = null;
        if (special) {
          const s = SPECIAL[special];
          const onSide = (s.side === 'S' && b === k - 1) || (s.side === 'N' && b === 0) || (s.side === 'E' && a === k - 1) || (s.side === 'W' && a === 0);
          const mid = (s.side === 'S' || s.side === 'N') ? (a === Math.floor((k - 1) / 2)) : (b === Math.floor((k - 1) / 2));
          if (onSide && mid) sp = s;
        }
        if (sp) { margin = 0.5; bx0 += margin; bz0 += margin; bx1 -= margin; bz1 -= margin; h = special === 'hospital' || special === 'police' ? 16 : 9;
          B3(wallB, bx0, bz0, bx1, bz1, 0, h, 0xd9d4c7); flatRoof(bx0, bz0, bx1, bz1, h); solid(bx0, bz0, bx1, bz1, h, '#d9d4c7'); this.makeSign(scene, sp, bx0, bx1, bz0, bz1); continue; }
        if (zone === 'rich') { margin = 3; bx0 += margin; bz0 += margin; bx1 -= margin; bz1 -= margin; B3(wallE, bx0, bz0, bx1, bz1, 0, 7, pick(stuccoC)); roofG.hip((bx0 + bx1) / 2, (bz0 + bz1) / 2, bx1 - bx0 + 1, bz1 - bz0 + 1, 7, 2.6, hex(pick(terracotta))); solid(bx0, bz0, bx1, bz1, 9, '#e6d3b8'); continue; }
        bx0 += margin; bz0 += margin; bx1 -= margin; bz1 -= margin;
        if (zone === 'down') tower(bx0, bz0, bx1, bz1, 40 + Math.pow(rng(), 1.6) * 150 * (1.25 - d * 1.4));
        else if (zone === 'mid') midrise(bx0, bz0, bx1, bz1, 3.5 * randi(3, 10));
        else house(bx0, bz0, bx1, bz1);
      }
        };
    for (let bj = 0; bj < N; bj++) for (let bi = 0; bi < N; bi++) buildBlock(bi, bj);
    for (let bj = 0; bj < N; bj++) for (let bi = N; bi < CITY.NX; bi++) buildBlock(bi, bj);   // the east side, built after so the old city keeps its look
    // road markings
    const Y = 0.02, yel = hex(0xe5c13a), wht = hex(0xe8e8e8);
    const NX = CITY.NX;   // N-S roads: one per column line, segments along z; E-W roads: one per row line, segments along x
    for (let i = 0; i <= NX; i++) for (let s = 0; s < N; s++) {
      const a = nodeC(s) + RH + 1, b = nodeC(s + 1) - RH - 1, c = nodeC(i);
      for (let t = a; t < b - 3; t += 6) marks.flat(c, Y, t + 1.5, 0.22, 3, yel);
      for (let q = -2.5; q <= 2.5; q += 1.25) { marks.flat(c + q, Y, a - 0.2, 0.6, 2.4, wht); marks.flat(c + q, Y, b + 0.2, 0.6, 2.4, wht); }   // crosswalks
    }
    for (let j = 0; j <= N; j++) for (let s = 0; s < NX; s++) {
      const a = nodeC(s) + RH + 1, b = nodeC(s + 1) - RH - 1, c = nodeC(j);
      for (let t = a; t < b - 3; t += 6) marks.flat(t + 1.5, Y, c, 3, 0.22, yel);
      for (let q = -2.5; q <= 2.5; q += 1.25) { marks.flat(a - 0.2, Y, c + q, 2.4, 0.6, wht); marks.flat(b + 0.2, Y, c + q, 2.4, 0.6, wht); }
    }
    // road wear: patched asphalt, manholes, drains, and white edge lines
    { const rr = mulberry32(555), patch = [hex(0x2c2d31), hex(0x3a3b40), hex(0x26272b)], iron = hex(0x1c1c1e);
      for (let i = 0; i <= NX; i++) for (let s = 0; s < N; s++) { const a = nodeC(s) + RH + 3, b = nodeC(s + 1) - RH - 3, c = nodeC(i);   // N-S roads
        if (rr() < 0.5) { const t = a + rr() * (b - a); marks.flat(c + (rr() < 0.5 ? -3 : 3), 0.016, t, 0.8, 0.8, iron); }
        for (const e of [-RH + 0.45, RH - 0.45]) marks.flat(c + e, Y, (a + b) / 2, 0.14, b - a + 4, wht);
        for (const e of [-RH + 0.25, RH - 0.25]) for (let t = a + 4; t < b - 2; t += 22) marks.flat(c + e, 0.017, t, 0.5, 0.9, iron);   // storm drains
      }
      for (let j = 0; j <= N; j++) for (let s = 0; s < NX; s++) { const a = nodeC(s) + RH + 3, b = nodeC(s + 1) - RH - 3, c = nodeC(j);   // E-W roads
        if (rr() < 0.5) { const t = a + rr() * (b - a); marks.flat(t, 0.016, c + (rr() < 0.5 ? -3 : 3), 0.8, 0.8, iron); }
        for (const e of [-RH + 0.45, RH - 0.45]) marks.flat((a + b) / 2, Y, c + e, b - a + 4, 0.14, wht);
        for (const e of [-RH + 0.25, RH - 0.25]) for (let t = a + 4; t < b - 2; t += 22) marks.flat(t, 0.017, c + e, 0.9, 0.5, iron);
      } }
    // pier
    gP.box((PIER.x0 + PIER.x1) / 2, 0.2, (PIER.z0 + PIER.z1) / 2, PIER.x1 - PIER.x0, 0.4, PIER.z1 - PIER.z0, WH, { wuv: 4 });
    for (let z = PIER.z0 + 10; z < PIER.z1; z += 10) { roofs.box(PIER.x0 + 0.3, -0.4, z, 0.5, 2, 0.5, hex(0x5d4630)); roofs.box(PIER.x1 - 0.3, -0.4, z, 0.5, 2, 0.5, hex(0x5d4630)); roofs.box(PIER.x0 + 0.2, 1.0, z, 0.15, 1.2, 0.15, hex(0x5d4630)); roofs.box(PIER.x1 - 0.2, 1.0, z, 0.15, 1.2, 0.15, hex(0x5d4630)); }
    roofs.box(0, 3, PIER.z1 - 8, 8, 6, 8, hex(0xe8e0d0)); this.addCollider({ minX: -4, maxX: 4, minZ: PIER.z1 - 12, maxZ: PIER.z1 - 4, h: 6 });
    // beach palms
    for (let t = -CITY.land + 10; t < CITY.XL - 10; t += 26) {
      [[t, -CITY.edge - 12], [t, CITY.edge + 12]].forEach(p => { if (Math.abs(p[0]) < 14 && p[1] > 0) return; if (p[1] < 0 && p[0] > AIR.x0 - 10 && p[0] < AIR.x1 + 10) return; treeList.push([p[0] + rand(-4, 4), p[1] + rand(-4, 4), 1.2, true]); });
      if (t < CITY.land - 10) [[-CITY.edge - 12, t], [CITY.XE + 12, t]].forEach(p => treeList.push([p[0] + rand(-4, 4), p[1] + rand(-4, 4), 1.2, true]));
    }
    // materials
    const wm = (k) => { const m = new T.MeshPhongMaterial({ map: Tex.wall(k, false), specularMap: Tex.wall(k, 'spec'), specular: 0x8f9aa8, shininess: 70, vertexColors: true, emissive: 0xffffff, emissiveMap: Tex.wall(k, true), emissiveIntensity: 0 });
      if (G.envMap) { m.envMap = G.envMap; m.combine = T.MixOperation; m.reflectivity = 0.22; } return m; };   // windows catch the sun and mirror the sky
    const mA = new T.MeshPhongMaterial({ map: Tex.wall('glass', false), specularMap: Tex.wall('glass', 'spec'), vertexColors: true, emissive: 0xffffff, emissiveMap: Tex.wall('glass', true), emissiveIntensity: 0, shininess: 140, specular: 0xd8e4f0 });
    const mB = wm('brick'), mC = wm('siding');
    const mD = wm('concrete'), mE = wm('stucco'), mF = wm('metal');
    if (G.envMap) { mA.envMap = G.envMap; mA.combine = T.MixOperation; mA.reflectivity = 0.42; mA.needsUpdate = true; }   // glass towers reflect the sky and skyline
    [mA, mB, mC, mD, mE, mF].forEach(m => m.emissive.setRGB(0.88, 0.96, 1.0));
    this.winMats = [mA, mB, mC, mD, mE, mF];
    const addMesh = (gb, mat, cast, recv) => { const m = new T.Mesh(gb.geometry(), mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m; };
    addMesh(wallA, mA, true, true); addMesh(wallB, mB, true, true); addMesh(wallC, mC, true, true); addMesh(wallD, mD, true, true); addMesh(wallE, mE, true, true); addMesh(wallF, mF, true, true);
    addMesh(gH, new T.MeshLambertMaterial({ vertexColors: true, map: Tex.leaves() }), true, true);
    if (graf.v) addMesh(graf, new T.MeshLambertMaterial({ map: Tex.graffiti(), transparent: true, alphaTest: 0.25, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), false, false).renderOrder = 1;
    // ---------- street furniture: hydrants, bins, benches, bus shelters, news boxes ----------
    const furn = new GeoBuilder(), FB = (x, y, z, w, h, d, col) => furn.box(x, y, z, w, h, d, hex(col));
    const col1 = (x0, z0, x1, z1, h) => this.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h });
    for (const b of map.blocks) {
      if (b.zone === 'park' || b.zone === 'ind') continue;
      const busy = b.zone === 'down' || b.zone === 'mid' || b.zone === 'resort';
      for (const side of ['N', 'S', 'E', 'W']) {
        const alongX = side === 'N' || side === 'S', a0 = alongX ? b.x0 : b.z0, a1 = alongX ? b.x1 : b.z1;
        const edge = side === 'N' ? b.z0 + 1.0 : side === 'S' ? b.z1 - 1.0 : side === 'W' ? b.x0 + 1.0 : b.x1 - 1.0, out = side === 'N' || side === 'W' ? -1 : 1;
        const at = (t, off = 0) => alongX ? [t, edge - out * off] : [edge - out * off, t];
        // hydrant near one end
        { const [x, z] = at(a0 + 9); FB(x, 0.45, z, 0.26, 0.6, 0.26, 0xc0392b); FB(x, 0.8, z, 0.18, 0.12, 0.18, 0xd35400); FB(x, 0.55, z, 0.4, 0.09, 0.09, 0xc0392b); col1(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0.9); }
        if (busy || rng() < 0.4) { const [x, z] = at(a0 + 18 + rng() * 10); FB(x, 0.6, z, 0.55, 0.9, 0.55, 0x2f4f3a); FB(x, 1.07, z, 0.6, 0.06, 0.6, 0x1e2f24); col1(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.1); }
        if (busy && rng() < 0.75) { const [x, z] = at((a0 + a1) / 2 + 8, 0.4), w = alongX ? 1.8 : 0.5, d = alongX ? 0.5 : 1.8;          // bench
          FB(x, 0.55, z, w, 0.07, d, 0x7a5532); FB(x + (alongX ? 0 : out * 0.22), 0.85, z + (alongX ? out * 0.22 : 0), alongX ? 1.8 : 0.07, 0.4, alongX ? 0.07 : 1.8, 0x7a5532);
          for (const k of [-0.75, 0.75]) FB(x + (alongX ? k : 0), 0.33, z + (alongX ? 0 : k), 0.08, 0.4, 0.08, 0x333333); col1(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.9); }
        if (busy && rng() < 0.22) { const [x, z] = at(a1 - 22, 0.6), w = alongX ? 4.2 : 1.6, d = alongX ? 1.6 : 4.2;                    // bus shelter
          FB(x, 2.55, z, w + 0.2, 0.12, d + 0.2, 0xdedede); const bx = x + (alongX ? 0 : out * 0.7), bz = z + (alongX ? out * 0.7 : 0);
          FB(bx, 1.35, bz, alongX ? w : 0.06, 2.2, alongX ? 0.06 : d, 0x7fb3d5); FB(bx, 1.6, bz, alongX ? 1.6 : 0.08, 1.1, alongX ? 0.08 : 1.6, 0xf5b041);
          for (const k of [-1, 1]) FB(x + (alongX ? k * w / 2 : 0), 1.3, z + (alongX ? 0 : k * d / 2), 0.08, 2.5, 0.08, 0x555555); col1(bx - (alongX ? w / 2 : 0.1), bz - (alongX ? 0.1 : d / 2), bx + (alongX ? w / 2 : 0.1), bz + (alongX ? 0.1 : d / 2), 2.4); }
        if ((b.zone === 'down' || b.zone === 'mid') && rng() < 0.35) { const [x, z] = at(a0 + 30, 0.2); FB(x, 0.55, z, 0.45, 1.1, 0.4, pick([0x2471a3, 0xc0392b, 0xf1c40f, 0x1e8449])); col1(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 1.1); }
      }
    }
    // street trees on leafy streets, timber power poles with sagging lines in the suburbs and docks
    { const rr = mulberry32(777), poles = new GeoBuilder(), wires = new GeoBuilder();
      for (const b of map.blocks) {
        if (b.zone === 'mid' || b.zone === 'res' || b.zone === 'rich' || b.zone === 'resort') for (const side of ['N', 'S', 'E', 'W']) {
          const alongX = side === 'N' || side === 'S', a0 = (alongX ? b.x0 : b.z0) + 14, a1 = (alongX ? b.x1 : b.z1) - 14, e = side === 'N' ? b.z0 + 2.2 : side === 'S' ? b.z1 - 2.2 : side === 'W' ? b.x0 + 2.2 : b.x1 - 2.2;
          for (let t = a0; t < a1; t += b.zone === 'mid' ? 16 : 13) { if (rr() < 0.25) continue; const x = alongX ? t : e, z = alongX ? e : t; if (this.collideCircle(x, z, 0.8, 0).hit) continue; treeList.push([x, z, b.zone === 'rich' ? 1.1 : 0.8 + rr() * 0.25, b.zone === 'resort']); }
        }
        if (b.zone === 'res' || b.zone === 'ind') { const side = (b.bi + b.bj) % 2 ? 'N' : 'W', alongX = side === 'N', a0 = (alongX ? b.x0 : b.z0) + 6, a1 = (alongX ? b.x1 : b.z1) - 6, e = (side === 'N' ? b.z0 : b.x0) + 0.5; let prev = null;
          for (let t = a0; t <= a1; t += 22) { const x = alongX ? t : e, z = alongX ? e : t; poles.box(x, 4.5, z, 0.26, 9, 0.26, hex(0x5b4636)); poles.box(x, 8.4, z, alongX ? 0.15 : 2.2, 0.15, alongX ? 2.2 : 0.15, hex(0x4a3a2c)); this.addCollider({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2, h: 9 });
            if (prev) for (const o of [-0.9, 0, 0.9]) { const n = 6; for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, sag = (u) => -Math.sin(u * Math.PI) * 0.6; const x0 = lerp(prev[0], x, u0) + (alongX ? 0 : o), z0 = lerp(prev[1], z, u0) + (alongX ? o : 0), x1 = lerp(prev[0], x, u1) + (alongX ? 0 : o), z1 = lerp(prev[1], z, u1) + (alongX ? o : 0);
              wires.box((x0 + x1) / 2, 8.5 + (sag(u0) + sag(u1)) / 2, (z0 + z1) / 2, alongX ? Math.abs(x1 - x0) + 0.05 : 0.03, 0.03, alongX ? 0.03 : Math.abs(z1 - z0) + 0.05, hex(0x111111)); } }
            prev = [x, z]; } } }
      addMesh(poles, new T.MeshLambertMaterial({ vertexColors: true }), true, false); addMesh(wires, new T.MeshBasicMaterial({ vertexColors: true }), false, false); }
    addMesh(furn, new T.MeshLambertMaterial({ vertexColors: true }), true, true);
    // ---------- rooftop billboards with local adverts ----------
    { const A = document.createElement('canvas'); A.width = 1024; A.height = 768; const g = A.getContext('2d');
      const ads = [['KRUNCHIES', 'Salt & vinegar · As eaten by Russel', '#d68910', '#fff'], ['HALCYON AIR', 'Fly the friendly skies of Port Halcyon', '#1d6fb8', '#fff'], ['THE VELVET BOW', 'Bowtie Friday · every Friday', '#7d1d2c', '#f5d78e'],
        ['HALCYON MOTORS', 'New & pre-loved. Mostly loved.', '#1b2a4a', '#fff'], ['FLINT AND STEEL', 'Rylan & the crew · now on ClipTube', '#1a1a1a', '#ff7a1a'], ['THE HALCYON HERALD', 'News you can almost trust', '#f4f1ea', '#111']];
      ads.forEach(([t, s, bg, fg], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 256; g.fillStyle = bg; g.fillRect(x, y, 512, 256); g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 6; g.strokeRect(x + 10, y + 10, 492, 236); g.globalAlpha = 1;
        g.fillStyle = fg; g.textAlign = 'center'; g.font = `bold ${t.length > 14 ? 50 : 66}px Impact, Arial Black, sans-serif`; g.fillText(t, x + 256, y + 130); g.font = '26px Georgia, serif'; g.fillText(s, x + 256, y + 190);
        if (i === 4) { g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(x + 40, y + 40); g.lineTo(x + 80, y + 62); g.lineTo(x + 40, y + 84); g.fill(); } });
      const tex = new T.CanvasTexture(A); tex.anisotropy = 16; const bm = new T.MeshLambertMaterial({ map: tex, emissive: 0x9a9a9a, emissiveMap: tex, emissiveIntensity: 0 }); this.winMats.push(bm);
      const board = new GeoBuilder(), poles = new GeoBuilder();
      billboards.forEach(([cx, cz, y, face, ai]) => { const u0 = (ai % 2) * 0.5, v1 = 1 - Math.floor(ai / 2) / 3, v0 = v1 - 1 / 3, w = 10, h = 5, uv = [u0, v0, u0 + 0.5, v0, u0 + 0.5, v1, u0, v1];
        const y0 = y + 2.2, y1 = y0 + h; let a, b2, c, d, n;
        if (face === 'S') { a = [cx - w / 2, y0, cz]; b2 = [cx + w / 2, y0, cz]; c = [cx + w / 2, y1, cz]; d = [cx - w / 2, y1, cz]; n = [0, 0, 1]; }
        else if (face === 'N') { a = [cx + w / 2, y0, cz]; b2 = [cx - w / 2, y0, cz]; c = [cx - w / 2, y1, cz]; d = [cx + w / 2, y1, cz]; n = [0, 0, -1]; }
        else if (face === 'E') { a = [cx, y0, cz + w / 2]; b2 = [cx, y0, cz - w / 2]; c = [cx, y1, cz - w / 2]; d = [cx, y1, cz + w / 2]; n = [1, 0, 0]; }
        else { a = [cx, y0, cz - w / 2]; b2 = [cx, y0, cz + w / 2]; c = [cx, y1, cz + w / 2]; d = [cx, y1, cz - w / 2]; n = [-1, 0, 0]; }
        board.quad(a, b2, c, d, n, uv, [1, 1, 1]);
        const back = face === 'S' || face === 'N' ? [0, 0, face === 'S' ? -0.15 : 0.15] : [face === 'E' ? -0.15 : 0.15, 0, 0];
        poles.box(cx + back[0], (y0 + y1) / 2, cz + back[2], face === 'S' || face === 'N' ? w + 0.3 : 0.25, h + 0.3, face === 'S' || face === 'N' ? 0.25 : w + 0.3, hex(0x3a3d42));
        for (const k of [-3, 3]) poles.box(cx + back[0] + (face === 'S' || face === 'N' ? k : 0), y + 1.1, cz + back[2] + (face === 'E' || face === 'W' ? k : 0), 0.25, 2.2, 0.25, hex(0x3a3d42)); });
      if (billboards.length) { addMesh(board, bm, false, false); addMesh(poles, new T.MeshLambertMaterial({ vertexColors: true }), true, false); } }

    { // storage tanks, silos, water towers and chimneys (instanced cylinders)
      const cylG = new T.CylinderGeometry(1, 1, 1, 20); cylG.translate(0, 0.5, 0); const capG = new T.SphereGeometry(1, 16, 6, 0, TAU, 0, Math.PI / 2);
      const all = tankList.map(t => ({ x: t[0], z: t[1], r: t[2], h: t[3], c: t[4], y: t[5] || 0.16 })).concat(chimneyList.map(c => ({ x: c[0], z: c[1], r: c[2], h: c[3], c: 0x8a5a44, y: 0.16 })));
      const body = new T.InstancedMesh(cylG, new T.MeshLambertMaterial({ color: 0xffffff, map: Tex.gravel() }), Math.max(1, all.length)), cap = new T.InstancedMesh(capG, new T.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, all.length));
      const m4b = new T.Matrix4(), qb = new T.Quaternion(), sb = new T.Vector3(), pb = new T.Vector3(), cb = new T.Color();
      all.forEach((t, i) => { pb.set(t.x, t.y, t.z); sb.set(t.r, t.h, t.r); m4b.compose(pb, qb, sb); body.setMatrixAt(i, m4b); cb.setHex(t.c); body.setColorAt(i, cb); pb.set(t.x, t.y + t.h, t.z); sb.set(t.r, t.r * 0.35, t.r); m4b.compose(pb, qb, sb); cap.setMatrixAt(i, m4b); cap.setColorAt(i, cb);
        if (t.y < 1) { this.addCollider({ circle: true, x: t.x, z: t.z, r: t.r, h: t.h, minX: t.x - t.r, maxX: t.x + t.r, minZ: t.z - t.r, maxZ: t.z + t.r }); map.tanks.push(t); } });
      body.count = cap.count = all.length; body.castShadow = cap.castShadow = true; body.receiveShadow = true; scene.add(body); scene.add(cap);
    }
    addMesh(roofs, new T.MeshLambertMaterial({ vertexColors: true, map: Tex.gravel() }), true, true);
    addMesh(roofG, new T.MeshLambertMaterial({ vertexColors: true, map: Tex.shingle() }), true, true);
    const gm = (t) => new T.MeshLambertMaterial({ vertexColors: true, map: t });
    this.wetMats = [new T.MeshPhongMaterial({ vertexColors: true, map: Tex.asphalt(), shininess: 60, specular: 0x000000 }), new T.MeshPhongMaterial({ vertexColors: true, map: Tex.sidewalk(), shininess: 40, specular: 0x000000 })];
    addMesh(gS, gm(Tex.sand()), false, true); addMesh(gA, this.wetMats[0], false, true); addMesh(gW, this.wetMats[1], false, true); addMesh(gG, gm(Tex.grass()), false, true); addMesh(gP, gm(Tex.wood()), false, true);
    addMesh(marks, new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false, false).renderOrder = 1;
    // ocean
    const wt = Tex.water(); wt.repeat.set(400, 400); this.waterTex = wt;
    const ocean = new T.Mesh(new T.PlaneGeometry(8000, 8000), new T.MeshPhongMaterial({ color: 0x9fc4dd, map: wt, shininess: 90, specular: 0x88aacc }));
    ocean.rotation.x = -Math.PI / 2; ocean.position.y = -0.6; scene.add(ocean); this.ocean = ocean;
    // trees (instanced, see trees.js)
    this.buildTrees(scene, treeList);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color();
    // street lamps (instanced)
    const poleG = new T.CylinderGeometry(0.08, 0.1, 7, 5); poleG.translate(0, 3.5, 0);
    const headG = new T.BoxGeometry(0.5, 0.18, 1.2); headG.translate(0, 7, 0);
    const poles = new T.InstancedMesh(poleG, new T.MeshLambertMaterial({ color: 0x3a3d42 }), lampList.length);
    this.lampMat = new T.MeshLambertMaterial({ color: 0x777777, emissive: 0xffd28a, emissiveIntensity: 0 });
    const heads = new T.InstancedMesh(headG, this.lampMat, lampList.length);
    lampList.forEach(([x, z], i) => { ps.set(x, 0.15, z); sc.set(1, 1, 1); m4.compose(ps, q, sc); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); this.addCollider({ circle: true, x, z, r: 0.15, h: 7, minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 }); });
    scene.add(poles); scene.add(heads);
    this.lampMat.emissive.setHex(0xe4f1ff);
    const poolG = new T.PlaneGeometry(10, 10); poolG.rotateX(-Math.PI / 2);
    this.poolMat = new T.MeshBasicMaterial({ map: Tex.pool(), color: 0xbfdcff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    const pools = new T.InstancedMesh(poolG, this.poolMat, lampList.length);
    lampList.forEach(([x, z], i) => { ps.set(x, 0.18, z); sc.set(1, 1, 1); m4.compose(ps, q, sc); pools.setMatrixAt(i, m4); });
    pools.renderOrder = 2; scene.add(pools);
    const tall = map.builds.filter(b => b.h > 55);
    this.beaconMat = new T.MeshBasicMaterial({ color: 0xff2020, fog: false });
    const beacons = new T.InstancedMesh(new T.SphereGeometry(0.45, 8, 6), this.beaconMat, Math.max(1, tall.length * 2));
    tall.forEach((b, i) => { ps.set(b.minX + 0.6, b.h + 0.6, b.minZ + 0.6); m4.compose(ps, q, sc); beacons.setMatrixAt(i * 2, m4); ps.set(b.maxX - 0.6, b.h + 0.6, b.maxZ - 0.6); m4.compose(ps, q, sc); beacons.setMatrixAt(i * 2 + 1, m4); });
    beacons.count = tall.length * 2; scene.add(beacons);
    // traffic lights: one signal head per approach at every junction
    this.signals = [];
    for (let i = 0; i <= CITY.NX; i++) for (let j = 0; j <= N; j++) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i - di < 0 || i - di > CITY.NX || j - dj < 0 || j - dj > N) continue;
      const rx = -dj, rz = di, x = nodeC(i) - di * (RH + 1.8) + rx * (RH + 0.7), z = nodeC(j) - dj * (RH + 1.8) + rz * (RH + 0.7);
      this.signals.push({ x, z, fx: -di, fz: -dj, axis: dj !== 0 ? 'NS' : 'EW' });
    }
    const sp = new T.InstancedMesh(new T.CylinderGeometry(0.08, 0.1, 4.6, 6), new T.MeshLambertMaterial({ color: 0x2a2d31 }), this.signals.length);
    const sh = new T.InstancedMesh(new T.BoxGeometry(0.38, 1.0, 0.3), new T.MeshLambertMaterial({ color: 0x1a1c1f }), this.signals.length);
    this.sigLamp = new T.InstancedMesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), this.signals.length);
    this.signals.forEach((s, k) => { ps.set(s.x, 2.45, s.z); q.set(0, 0, 0, 1); sc.set(1, 1, 1); m4.compose(ps, q, sc); sp.setMatrixAt(k, m4); ps.set(s.x + s.fx * 0.02, 4.35, s.z + s.fz * 0.02); m4.compose(ps, q, sc); sh.setMatrixAt(k, m4); this.addCollider({ circle: true, x: s.x, z: s.z, r: 0.15, h: 5, minX: s.x - 0.3, maxX: s.x + 0.3, minZ: s.z - 0.3, maxZ: s.z + 0.3 }); });
    sp.castShadow = true; scene.add(sp); scene.add(sh); scene.add(this.sigLamp); this.sigState = null;
    // location points
    for (const k in SPECIAL) { const s = SPECIAL[k]; const p = this.sidewalkPoint(s.bi, s.bj, s.side); this.locs[k] = Object.assign({ key: k }, s, p); }
    this.drawMap(map);
  },
  makeSign(scene, s, bx0, bx1, bz0, bz1) {
    const T = THREE; const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = s.color; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#f5d78e'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#fff'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.fillText(s.name, 256, 66);
    g.font = 'italic 26px Georgia, serif'; g.fillStyle = '#f5d78e'; g.fillText(s.sub, 256, 104);
    if (s.icon === 'R') { // bow tie motif
      g.fillStyle = '#f5d78e'; g.beginPath(); g.moveTo(30, 40); g.lineTo(70, 64); g.lineTo(30, 88); g.fill(); g.beginPath(); g.moveTo(110, 40); g.lineTo(70, 64); g.lineTo(110, 88); g.fill(); g.fillRect(62, 56, 16, 16);
      g.beginPath(); g.moveTo(402, 40); g.lineTo(442, 64); g.lineTo(402, 88); g.fill(); g.beginPath(); g.moveTo(482, 40); g.lineTo(442, 64); g.lineTo(482, 88); g.fill(); g.fillRect(434, 56, 16, 16);
    }
    const tex = new T.CanvasTexture(c);
    const m = new T.Mesh(new T.PlaneGeometry(10, 2.5), new T.MeshBasicMaterial({ map: tex }));
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
    if (s.side === 'S') { m.position.set(cx, 6, bz1 + 0.05); }
    else if (s.side === 'N') { m.position.set(cx, 6, bz0 - 0.05); m.rotation.y = Math.PI; }
    else if (s.side === 'E') { m.position.set(bx1 + 0.05, 6, cz); m.rotation.y = Math.PI / 2; }
    else { m.position.set(bx0 - 0.05, 6, cz); m.rotation.y = -Math.PI / 2; }
    scene.add(m);
    // awning + door
    const aw = new T.Mesh(new T.BoxGeometry(8, 0.2, 2.2), new T.MeshLambertMaterial({ color: new T.Color(s.color) }));
    const door = new T.Mesh(new T.PlaneGeometry(2.2, 3), new T.MeshLambertMaterial({ color: 0x1a1410, emissive: 0x332211 }));
    const off = (v) => v * 1.1;
    aw.position.copy(m.position); aw.position.y = 4.2; door.position.copy(m.position); door.position.y = 1.65; door.rotation.y = ({ S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 })[s.side];
    if (s.side === 'S') aw.position.z += off(1); else if (s.side === 'N') aw.position.z -= off(1); else if (s.side === 'E') { aw.position.x += off(1); aw.rotation.y = Math.PI / 2; } else { aw.position.x -= off(1); aw.rotation.y = Math.PI / 2; }
    scene.add(aw); scene.add(door);
  },
  windowTex(inset, emissive) {
    const T = THREE; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const cell = 64; const rng = mulberry32(inset * 7 + (emissive ? 99 : 1));
    g.fillStyle = emissive ? '#000' : '#e6e6e6'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = x * cell + inset, py = y * cell + inset + 4, w = cell - inset * 2, h = cell - inset * 2 - 6;
      if (emissive) { if (rng() < 0.38) { const k = rng(); g.fillStyle = k < 0.7 ? '#ffd890' : k < 0.9 ? '#cfe6ff' : '#ffb070'; g.fillRect(px, py, w, h); } }
      else { const gr = g.createLinearGradient(px, py, px + w, py + h); gr.addColorStop(0, '#3b4a5a'); gr.addColorStop(1, '#6c8196'); g.fillStyle = gr; g.fillRect(px, py, w, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(px, py, w * 0.35, h); }
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 16; return t;
  },
  drawMap(map) {
    const K = CITY.MK, c = document.createElement('canvas'); c.width = Math.round(CITY.MW * K); c.height = Math.round(CITY.MD * K); const g = c.getContext('2d'), S = Math.max(c.width, c.height);
    const PX = (v) => (v + CITY.MX) * K, PZ = (v) => (v + CITY.MZ) * K, P = PX, R = (x0, z0, x1, z1) => g.fillRect(PX(x0), PZ(z0), (x1 - x0) * K, (z1 - z0) * K);
    g.fillStyle = '#1d4e73'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#25638f'; R(-CITY.land - 14, -CITY.land - 14, CITY.XL + 14, CITY.land + 14);                  // shallows
    g.fillStyle = '#d9c796'; R(-CITY.land, -CITY.land, CITY.XL, CITY.land);
    g.fillStyle = '#3e3f45'; R(-CITY.edge, -CITY.edge, CITY.XE, CITY.edge);
    const zc = { mil: '#6d7058', park: '#3f7a3a', rich: '#6f9a58', res: '#68805a', mid: '#7d7a78', down: '#76787f', ind: '#7f7a6c', resort: '#cdb98a', hood: '#7a6a72' };
    map.blocks.forEach(b => { g.fillStyle = '#a8a7a2'; R(b.x0, b.z0, b.x1, b.z1); g.fillStyle = zc[b.zone] || '#777'; R(b.x0 + CITY.SW, b.z0 + CITY.SW, b.x1 - CITY.SW, b.z1 - CITY.SW);
      if (b.zone === 'park') { g.fillStyle = '#d8ccae'; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; R(cx - 1.5, b.z0 + 4, cx + 1.5, b.z1 - 4); R(b.x0 + 4, cz - 1.5, b.x1 - 4, cz + 1.5); } });
    // road centre lines
    g.strokeStyle = 'rgba(229,193,58,.55)'; g.lineWidth = 0.6 * K; g.setLineDash([3 * K, 3 * K]);
    for (let i = 0; i <= CITY.NX; i++) { const v = PX(nodeC(i)); g.beginPath(); g.moveTo(v, PZ(-CITY.half)); g.lineTo(v, PZ(CITY.half)); g.stroke(); }
    for (let j = 0; j <= CITY.N; j++) { const vz = PZ(nodeC(j)); g.beginPath(); g.moveTo(PX(-CITY.half), vz); g.lineTo(PX(nodeC(CITY.NX)), vz); g.stroke(); }
    g.setLineDash([]);
    map.builds.forEach(o => { g.fillStyle = o.mc || '#a3a3aa'; R(o.minX, o.minZ, o.maxX, o.maxZ); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(PX(o.minX), PZ(o.minZ), (o.maxX - o.minX) * K, (o.maxZ - o.minZ) * K); });
    map.tanks.forEach(t => { g.fillStyle = '#d6d6d6'; g.beginPath(); g.arc(PX(t.x), PZ(t.z), t.r * K, 0, TAU); g.fill(); g.strokeStyle = '#555'; g.stroke(); });
    g.fillStyle = '#8b6b4a'; R(PIER.x0, PIER.z0, PIER.x1, PIER.z1);
    this.mapCanvas = c; this.mapG = g; this.mapP = [PX, PZ, R];
  },
  /* ---------------- traffic signals ---------------- */
  lightAt(axis) {
    const t = (G.t + 1000) % 24;
    if (axis === 'NS') return t < 9 ? 'green' : t < 11.5 ? 'amber' : 'red';
    return t < 12 ? 'red' : t < 21 ? 'green' : t < 23.5 ? 'amber' : 'red';
  },
  updateSignals() {
    const ns = this.lightAt('NS'), ew = this.lightAt('EW'), key = ns + ew; if (key === this.sigState || !this.sigLamp) return; this.sigState = key;
    const T = THREE, m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1), ps = new T.Vector3(), col = new T.Color();
    const Y = { red: 4.68, amber: 4.35, green: 4.02 }, C = { red: 0xff2a1a, amber: 0xffa21a, green: 0x2aff7a };
    this.signals.forEach((s, k) => { const st = s.axis === 'NS' ? ns : ew; ps.set(s.x + s.fx * 0.17, Y[st], s.z + s.fz * 0.17); m4.compose(ps, q, sc); this.sigLamp.setMatrixAt(k, m4); col.setHex(C[st]); this.sigLamp.setColorAt(k, col); });
    this.sigLamp.instanceMatrix.needsUpdate = true; if (this.sigLamp.instanceColor) this.sigLamp.instanceColor.needsUpdate = true;
  },
  /* ---------------- weather ---------------- */
  weather: { state: 'clear', amt: 0, target: 0, t: 200, flash: 0 },
  setWeather(st) { const W = this.weather; W.state = st; W.target = st === 'rain' ? 1 : st === 'storm' ? 1 : st === 'overcast' ? 0.35 : 0; W.storm = st === 'storm'; W.t = rand(200, 380); },
  updateWeather(dt) {
    const W = this.weather; W.t -= dt; if (W.t <= 0) { const r = Math.random(); this.setWeather(r < 0.5 ? 'clear' : r < 0.72 ? 'overcast' : r < 0.92 ? 'rain' : 'storm'); }
    W.amt = lerp(W.amt, W.target, Math.min(1, dt * 0.08)); const rain = W.target >= 1 ? clamp((W.amt - 0.4) / 0.6, 0, 1) : clamp((W.amt - 0.4) / 0.6, 0, 1) * (W.target > 0.5 ? 1 : 0);
    G.rainAmt = rain; G.overcast = W.amt;
    if (!this.rain) {
      const T = THREE, n = 2200, g = new T.BufferGeometry(); this.rainPos = new Float32Array(n * 6); this.rainN = n;
      for (let i = 0; i < n; i++) { const x = rand(-40, 40), y = rand(0, 40), z = rand(-40, 40); this.rainPos.set([x, y, z, x, y - 0.7, z], i * 6); }
      g.setAttribute('position', new T.BufferAttribute(this.rainPos, 3));
      this.rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xaabbd0, transparent: true, opacity: 0, depthWrite: false })); this.rain.frustumCulled = false; G.scene.add(this.rain);
    }
    this.rain.visible = rain > 0.02; this.rain.material.opacity = rain * 0.42;
    if (this.rain.visible) {
      const c = G.cam, p = this.rainPos, fall = 26 * dt;
      this.rain.position.set(c.x, c.y - 15, c.z);
      for (let i = 0; i < this.rainN; i++) { const k = i * 6; p[k + 1] -= fall; p[k + 4] -= fall; p[k] -= fall * 0.12; p[k + 3] -= fall * 0.12; if (p[k + 4] < 0) { const x = rand(-40, 40), z = rand(-40, 40); p[k] = x; p[k + 1] = 40; p[k + 2] = z; p[k + 3] = x + 0.08; p[k + 4] = 39.3; p[k + 5] = z; } }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    Sound.setRain(rain);
    if (this.wetMats) { const w = Math.min(1, W.amt * 1.2) * (W.target >= 1 ? 1 : 0.4); this.wetMats[0].specular.setScalar(w * 0.55); this.wetMats[1].specular.setScalar(w * 0.35); this.wetMats[0].color.setScalar(1 - w * 0.25); }
    if (W.storm && rain > 0.6 && Math.random() < dt * 0.06) { W.flash = 1; setTimeout(() => Sound.burst(2.5, 120, 0.4, 1.2, 'lowpass'), rand(400, 2200)); }
    W.flash = Math.max(0, W.flash - dt * 3);
  },
  /* ---------------- sky / time ---------------- */
  initSky(scene) {
    const T = THREE;
    this.sun = new T.DirectionalLight(0xffffff, 1.0); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 1; sc.far = 500;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new T.HemisphereLight(0xbfd8ff, 0x5a5040, 0.6); scene.add(this.hemi);
    const skyMat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(0x3a7bd5) }, bot: { value: new T.Color(0xcfe3ff) }, sunDir: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color(0xffffff) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.1,0.0,1.0); vec3 c = mix(bot, top, h); float s = max(dot(normalize(vP), normalize(sunDir)),0.0); c += sunCol*pow(s,400.0)*1.5 + sunCol*pow(s,8.0)*0.25; gl_FragColor = vec4(c,1.0);}'
    });
    this.sky = new T.Mesh(new T.SphereGeometry(1800, 24, 12), skyMat); scene.add(this.sky);
    const ct = Tex.clouds(); ct.repeat.set(3, 3); this.cloudTex = ct;
    this.clouds = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: 0.85 }));
    this.clouds.rotation.x = Math.PI / 2; this.clouds.position.y = 420; scene.add(this.clouds);
    scene.fog = new T.Fog(0xcfe3ff, 150, 900);
  },
  updateSky(dt, px, pz) {
    G.time = (G.time + dt * (24 / 960)) % 24; // 16 min day
    const t = G.time; const ang = (t - 6) / 24 * TAU; // 6am sunrise
    const sy = Math.sin(ang), sx = Math.cos(ang);
    const day = clamp(sy * 3 + 0.3, 0, 1); this.dayAmt = day; const night = 1 - day;
    const dusk = clamp(1 - Math.abs(sy) * 4, 0, 1) * (sy > -0.2 ? 1 : 0);
    const T = THREE;
    // night palette: deep navy zenith, cold teal-blue city glow on the horizon
    const top = new T.Color().setRGB(lerp(0.035, 0.23, day), lerp(0.07, 0.48, day), lerp(0.17, 0.84, day));
    const bot = new T.Color().setRGB(lerp(0.11, 0.81, day) + dusk * 0.35, lerp(0.19, 0.89, day) + dusk * 0.1, lerp(0.3, 1.0, day) - dusk * 0.2);
    const oc = G.overcast || 0, gry = (c, k) => { const l = (c.r + c.g + c.b) / 3; c.setRGB(lerp(c.r, l, k) * (1 - k * 0.35), lerp(c.g, l, k) * (1 - k * 0.35), lerp(c.b, l, k) * (1 - k * 0.3)); };
    gry(top, oc); gry(bot, oc * 0.85); const fl = this.weather.flash; if (fl > 0) { top.offsetHSL(0, 0, fl * 0.5); bot.offsetHSL(0, 0, fl * 0.4); }
    const u = this.sky.material.uniforms; u.top.value.copy(top); u.bot.value.copy(bot);
    u.sunDir.value.set(sx, sy, 0.35); u.sunCol.value.setRGB(1, lerp(0.55, 0.95, day), lerp(0.3, 0.85, day)).multiplyScalar(sy > -0.1 ? 1 : 0.25);
    G.scene.fog.color.copy(bot); const fm = 1 / ((typeof Gfx !== 'undefined' && Gfx.fogMul) || 1); G.scene.fog.near = lerp(90, 160, day) * (1 - (G.rainAmt || 0) * 0.6) * fm; G.scene.fog.far = lerp(600, 900, day) * (1 - (G.rainAmt || 0) * 0.55) * fm;
    this.sky.position.set(px, 0, pz);
    if (this.clouds) { this.clouds.position.x = px; this.clouds.position.z = pz; this.cloudTex.offset.x = (G.t * 0.0015 + px / 1333) % 1; this.cloudTex.offset.y = (-pz / 1333) % 1; this.clouds.material.opacity = Math.min(1, lerp(0.35, 0.8, day) + oc * 0.5); this.clouds.material.color.setRGB(lerp(0.3, 1, day) + dusk * 0.2, lerp(0.38, 1, day), lerp(0.55, 1, day) - dusk * 0.15); }
    if (this.waterTex) { this.waterTex.offset.x = (G.t * 0.004) % 1; this.waterTex.offset.y = (G.t * 0.0025) % 1; }
    const sunUp = sy > 0 ? 1 : 0;
    this.sun.intensity = (sunUp ? lerp(0.25, 1.05, day) : 0.42) * (1 - oc * 0.55) + this.weather.flash * 2;
    if (sunUp) this.sun.color.setRGB(1, lerp(0.6, 0.97, day), lerp(0.45, 0.9, day)); else this.sun.color.setRGB(0.62, 0.74, 1.0);
    const lx = sunUp ? sx : -sx * 0.3, ly = sunUp ? Math.max(sy, 0.15) : 0.8;
    { // texel-snapped shadow camera: stops shadows crawling/shimmering over the roads as you move
      const ox = lx * 200, oy = ly * 260, oz = 80, ol = Math.hypot(ox, oy, oz), dx = ox / ol, dy = oy / ol, dz = oz / ol;
      let rx = dz, rz = -dx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;                 // right = up x d
      const ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx;                                    // up' = d x right
      const msz = +this.sun.shadow.mapSize.x, tex = 180 / (isFinite(msz) && msz > 0 ? msz : 2048);
      const a = Math.round((px * rx + pz * rz) / tex) * tex, b = Math.round((px * ux + pz * uz) / tex) * tex, c = px * dx + pz * dz;
      const tx = a * rx + b * ux + c * dx, ty = b * uy + c * dy, tz = a * rz + b * uz + c * dz;
      this.sun.position.set(tx + ox, ty + oy, tz + oz); this.sun.target.position.set(tx, ty, tz); }
    this.hemi.intensity = lerp(0.62, 0.62, day);
    this.hemi.color.setRGB(lerp(0.42, 0.75, day), lerp(0.55, 0.85, day), lerp(0.85, 1, day));
    this.hemi.groundColor.setRGB(lerp(0.12, 0.35, day), lerp(0.15, 0.31, day), lerp(0.24, 0.25, day));
    this.winMats.forEach(m => m.emissiveIntensity = night * 1.05); this.winMats.forEach((m, i) => { if (m.envMap) m.reflectivity = (0.06 + (1 - night) * (i === 0 ? 0.4 : 0.22)); });
    this.lampMat.emissiveIntensity = night > 0.35 ? 1.6 : 0;
    if (this.poolMat) this.poolMat.opacity = clamp((night - 0.3) * 1.4, 0, 0.55);
    if (this.beaconMat) { const on = night > 0.3 && Math.sin(G.t * 3) > 0.2; this.beaconMat.color.setRGB(on ? 1 : 0.25, on ? 0.12 : 0.03, on ? 0.1 : 0.03); }
    const hm = HEAD_MAT(), tm = TAIL_MAT(); hm.emissiveIntensity = 0.3 + night * 1.6; tm.emissiveIntensity = 0.4 + night * 1.2;
    if (G.bloom) G.bloom.strength = night * 0.85;
    if (G.frame % 30 === 0) { const ei = lerp(0.18, 1, day) * (1 - (G.overcast || 0) * 0.4); for (const k in MatCache) { const m = MatCache[k]; if (m && m.envMap && m.envMapIntensity !== undefined && !Array.isArray(m)) m.envMapIntensity = ei * (k === '__chrome' ? 1.2 : k === '__glass' ? 1.1 : k.startsWith('paint') ? 0.6 : 1); } }
    if (G.renderer) G.renderer.toneMappingExposure = lerp(1.45, 1.18, day);
    G.nightAmt = night;
  }
};

/* -------- merged geometry builder (vertex colours + world-scaled UVs) -------- */
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.v = 0; }
  quad(a, b, c, d, n, uv, col) {
    const s = this.v; [a, b, c, d].forEach((q, k) => { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[k * 2], uv[k * 2 + 1]); this.c.push(col[0], col[1], col[2]); });
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); this.v += 4;
  }
  tri(a, b, c, n, col) {
    const s = this.v; [a, b, c].forEach(q => { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(0, 0); this.c.push(col[0], col[1], col[2]); });
    this.i.push(s, s + 1, s + 2); this.v += 3;
  }
  box(cx, cy, cz, w, h, d, col, o = {}) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const UW = 32, UH = 28; // 8 windows x 4m, 8 floors x 3.5m
    const W = o.wuv;
    const uv = (len) => o.uv ? [0, y0 / UH, len / UW, y0 / UH, len / UW, y1 / UH, 0, y1 / UH] : W ? [0, y0 / W, len / W, y0 / W, len / W, y1 / W, 0, y1 / W] : [0, 0, 1, 0, 1, 1, 0, 1];
    const tuv = W ? [x0 / W, z1 / W, x1 / W, z1 / W, x1 / W, z0 / W, x0 / W, z0 / W] : [0, 0, 1, 0, 1, 1, 0, 1];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv(w), col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv(w), col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv(d), col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv(d), col);
    if (o.top !== false) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], tuv, col);
    if (o.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], col);
  }
  flat(cx, y, cz, w, d, col) { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2; this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], col); }
  gable(cx, cz, w, d, y, h, col) {
    const S = 3, sl = Math.hypot(h, Math.min(w, d) / 2) / S, Lw = w / S, Ld = d / S;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (w >= d) { // ridge along x
      const s = Math.hypot(h, d / 2), ny = (d / 2) / s, nz = h / s;
      this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, cz], [x0, y + h, cz], [0, ny, nz], [0, 0, Lw, 0, Lw, sl, 0, sl], col);
      this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, cz], [x1, y + h, cz], [0, ny, -nz], [0, 0, Lw, 0, Lw, sl, 0, sl], col);
      this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, cz], [1, 0, 0], col); this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, cz], [-1, 0, 0], col);
    } else {
      const s = Math.hypot(h, w / 2), ny = (w / 2) / s, nx = h / s;
      this.quad([x1, y, z1], [x1, y, z0], [cx, y + h, z0], [cx, y + h, z1], [nx, ny, 0], [0, 0, Ld, 0, Ld, sl, 0, sl], col);
      this.quad([x0, y, z0], [x0, y, z1], [cx, y + h, z1], [cx, y + h, z0], [-nx, ny, 0], [0, 0, Ld, 0, Ld, sl, 0, sl], col);
      this.tri([x0, y, z1], [x1, y, z1], [cx, y + h, z1], [0, 0, 1], col); this.tri([x1, y, z0], [x0, y, z0], [cx, y + h, z0], [0, 0, -1], col);
    }
  }
  hip(cx, cz, w, d, y, h, col) { // four sloped faces meeting at a short ridge
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, r = Math.max(0, Math.abs(w - d) / 2), S = 3;
    const along = w >= d, a = along ? [cx - r, y + h, cz] : [cx, y + h, cz - r], b = along ? [cx + r, y + h, cz] : [cx, y + h, cz + r];
    const nrm = (p, q, t) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = t[0] - p[0], vy = t[1] - p[1], vz = t[2] - p[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
    const face = (p, q, rr, t) => { const n = nrm(p, q, t || rr); const L = Math.hypot(q[0] - p[0], q[2] - p[2]) / S, sl = Math.hypot(h, Math.min(w, d) / 2) / S; if (t) this.quad(p, q, rr, t, n, [0, 0, L, 0, L, sl, 0, sl], col); else this.tri(p, q, rr, n, col); };
    if (along) { face([x0, y, z1], [x1, y, z1], b, a); face([x1, y, z0], [x0, y, z0], a, b); face([x1, y, z1], [x1, y, z0], b); face([x0, y, z0], [x0, y, z1], a); }
    else { face([x1, y, z1], [x1, y, z0], a, b); face([x0, y, z0], [x0, y, z1], b, a); face([x0, y, z1], [x1, y, z1], b); face([x1, y, z0], [x0, y, z0], a); }
  }
  sawtooth(x0, z0, x1, z1, y, h, col) { // factory roof: north-light teeth along x
    const step = 6; for (let z = z0; z < z1 - 0.1; z += step) { const za = z, zb = Math.min(z1, z + step), l = Math.hypot(h, zb - za);
      this.quad([x0, y, zb], [x1, y, zb], [x1, y + h, za], [x0, y + h, za], [0, (zb - za) / l, h / l], [0, 0, (x1 - x0) / 3, 0, (x1 - x0) / 3, l / 3, 0, l / 3], col);
      this.quad([x1, y, za], [x0, y, za], [x0, y + h, za], [x1, y + h, za], [0, 0, -1], [0, 0, 1, 0, 1, 1, 0, 1], [col[0] * 0.55, col[1] * 0.6, col[2] * 0.7]);
      this.tri([x1, y, zb], [x1, y, za], [x1, y + h, za], [1, 0, 0], col); this.tri([x0, y, za], [x0, y, zb], [x0, y + h, za], [-1, 0, 0], col); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setIndex(this.v > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

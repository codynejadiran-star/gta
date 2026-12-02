'use strict';
/* ================= Car pack (add-on): sculpted bodies for the everyday cars =================
   Rebuilds the bodywork of the ordinary road cars (hatchbacks, saloons, taxis, police, muscle, coupés, SUVs, the
   pickup, the van and the wedge supercar) as smooth lofted shells: rolled shoulders, proper wheel arches and wells,
   fenders that rise above the bonnet, a curved glass cabin with pillars and a body-coloured roof, plus real lamps,
   grille, bumpers, mirrors, plates, handles, exhausts and each model's own touches (police livery and light bar,
   taxi sign, scoops, spoilers). Uses the game's own dimensions, so the driver, seats, first-person camera and doors
   still line up; keeps the original wheels, brake lights, door animation and damage behaviour.
   Special cars (kits, buses, trucks, armour, military, hover/UFO, the Stratos) are left exactly as they were. */
const CarPack = (() => {
  const sm = t => t * t * (3 - 2 * t), cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp_ = (a, b, t) => a + (b - a) * t;
  // ---------- tiny mesh builder (indexed, smooth normals per grid) ----------
  function Builder() { this.P = []; this.I = {}; this.N = []; }
  Builder.prototype.v = function (x, y, z, nx = 0, ny = 1, nz = 0) { this.P.push(x, y, z); this.N.push(nx, ny, nz); return this.P.length / 3 - 1; };
  Builder.prototype.tri = function (m, a, b, c) { (this.I[m] || (this.I[m] = [])).push(a, b, c); };
  Builder.prototype.smooth = function (from, to, sets) { const P = this.P, acc = new Float64Array((to - from) * 3);
    for (const ids of sets) for (let i = 0; i < ids.length; i += 3) { const a = ids[i], b = ids[i + 1], c = ids[i + 2]; const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, b, c]) { const j = (v - from) * 3; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; } }
    for (let v = from; v < to; v++) { const j = (v - from) * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; this.N[v * 3] = acc[j] / l; this.N[v * 3 + 1] = acc[j + 1] / l; this.N[v * 3 + 2] = acc[j + 2] / l; } };
  Builder.prototype.grid = function (rows, mat, flip, centres) {
    if (centres) { let acc = 0; const C0 = rows[0].length; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < C0 - 1; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], cc = centres(i, j); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; acc += (uy * vz - uz * vy) * (a[0] - cc[0]) + (uz * vx - ux * vz) * (a[1] - cc[1]) + (ux * vy - uy * vx) * (a[2] - cc[2]); } flip = acc < 0; } const from = this.P.length / 3, C = rows[0].length, R = rows.length, local = {};
    for (const r of rows) for (const p of r) this.v(p[0], p[1], p[2]);
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = from + i * C + j, b = from + (i + 1) * C + j, c = b + 1, d = a + 1, pa = rows[i][j], pc = rows[i + 1][j + 1];
      const m = typeof mat === 'function' ? mat((pa[0] + pc[0]) / 2, (pa[1] + pc[1]) / 2, (pa[2] + pc[2]) / 2, i, j) : mat; if (!m) continue; const L = local[m] || (local[m] = []); if (flip) L.push(a, c, b, a, d, c); else L.push(a, b, c, a, c, d); }
    for (const m in local) { const L = local[m]; for (let k = 0; k < L.length; k += 3) this.tri(m, L[k], L[k + 1], L[k + 2]); }
    this.smooth(from, this.P.length / 3, Object.values(local)); return this; };
  Builder.prototype.box = function (cx, cy, cz, sx, sy, sz, mat, rx = 0, ry = 0, rz = 0) {
    const R = (x, y, z) => { let a, b; a = y * Math.cos(rx) - z * Math.sin(rx); b = y * Math.sin(rx) + z * Math.cos(rx); y = a; z = b; a = x * Math.cos(ry) + z * Math.sin(ry); b = -x * Math.sin(ry) + z * Math.cos(ry); x = a; z = b; a = x * Math.cos(rz) - y * Math.sin(rz); b = x * Math.sin(rz) + y * Math.cos(rz); return [a, b, z]; };
    const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, u, w] of F) { const nn = R(...n), vs = []; for (const [su, sw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = R((n[0] + u[0] * su + w[0] * sw) * sx / 2, (n[1] + u[1] * su + w[1] * sw) * sy / 2, (n[2] + u[2] * su + w[2] * sw) * sz / 2); vs.push(this.v(cx + p[0], cy + p[1], cz + p[2], nn[0], nn[1], nn[2])); }
      this.tri(mat, vs[0], vs[1], vs[2]); this.tri(mat, vs[0], vs[2], vs[3]); } return this; };
  Builder.prototype.tube = function (pts, r, mat, seg = 6) { const rows = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let ax = 0, ay = 1, az = 0; if (Math.abs(ty) > 0.9) { ax = 1; ay = 0; } let ux = ty * az - tz * ay, uy = tz * ax - tx * az, uz = tx * ay - ty * ax; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, row = [];
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; row.push([p[0] + ux * c + vx * s, p[1] + uy * c + vy * s, p[2] + uz * c + vz * s]); } rows.push(row); } return this.grid(rows, mat, false, (i) => pts[i]); };
  Builder.prototype.ellipsoid = function (cx, cy, cz, rx, ry, rz, mat, seg = 10) { const rows = []; for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI, row = []; for (let k = 0; k <= seg; k++) { const ph = k / seg * Math.PI * 2; row.push([cx + rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.cos(th), cz + rz * Math.sin(th) * Math.sin(ph)]); } rows.push(row); } return this.grid(rows, mat, false, () => [cx, cy, cz]); };
  Builder.prototype.cyl = function (cx, cy, cz, r, len, mat, axis = 'z', seg = 12) { const rows = []; for (const t of [-0.5, 0.5]) { const row = []; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, u = Math.cos(a) * r, w = Math.sin(a) * r; row.push(axis === 'z' ? [cx + u, cy + w, cz + t * len] : axis === 'x' ? [cx + t * len, cy + u, cz + w] : [cx + u, cy + t * len, cz + w]); } rows.push(row); } return this.grid(rows, mat, false, (i, j) => axis === 'z' ? [cx, cy, rows[i][j][2]] : axis === 'x' ? [rows[i][j][0], cy, cz] : [cx, rows[i][j][1], cz]); };

  // ---------- which cars ----------
  const PLAIN = { hatch: 1, sedan: 1, taxi: 1, police: 1, muscle: 1, coupe: 1, suv: 1, pickup: 1, van: 1, super: 1 };
  const eligible = (def) => def && PLAIN[def.body] && !def.jet && !def.ufo && !def.glider && !def.tank && !def.turret && !def.military && !def.hover && !def.wing && (!def.kit || def.kit === 'wedge') && !def.noCarPack;

  // ---------- the body ----------
  function build(def, S, color) {
    const L = def.L, W = def.W, H = def.H, L2 = L / 2, bs = def.body, sport = S.sport || 0, r = S.r, wb = L * 0.62 / 2, base = r * 0.55, ar = r + 0.09, yb = base + S.low, yf = r + ar + 0.1;
    const pk = sport >= 3 ? 0.2 : sport >= 2 ? 0.15 : /suv|van|pickup/.test(bs) ? 0.07 : 0.11, tk = sport >= 2 ? 0.1 : 0.075;
    const keys = [[-1, yb - S.tail], [-0.84, yb], [S.cowl, yb], [0.84, yb - S.hood], [1, yb - S.hood - 0.1]];
    const keyY = z => { const u = cl(z / L2, -1, 1); let y = yb; for (let i = 0; i < keys.length - 1; i++) if (u >= keys[i][0] && u <= keys[i + 1][0]) { const t = (u - keys[i][0]) / (keys[i + 1][0] - keys[i][0] || 1); y = lerp_(keys[i][1], keys[i + 1][1], sm(t)); } return y; };
    const bump = z => { let y = -1; for (const zw of [wb, -wb]) { const d = Math.abs(z - zw); y = Math.max(y, d < ar ? yf : yf - Math.pow((d - ar) / 0.45, 2) * 0.3); } return y; };
    const RN = 0.13, RT = 0.11, rnd = z => { if (z > L2 - RN) { const d = z - (L2 - RN); return RN - Math.sqrt(Math.max(0, RN * RN - d * d)); } if (z < -L2 + RT) { const d = (-L2 + RT) - z; return RT - Math.sqrt(Math.max(0, RT * RT - d * d)); } return 0; };
    const plan = z => { const u = Math.abs(z) / L2; return u > 0.62 ? Math.pow((u - 0.62) / 0.38, 2) * pk : 0; };
    const HW = z => W / 2 * (1 - plan(z) - 0.012) - rnd(z) * 1.3;                         // half width at the widest point
    const YTOP = z => Math.max(keyY(z), Math.min(bump(z), keyY(z) + 0.07)) - rnd(z) * 0.8;  // fender line (over the wheels it rises)
    const YC = z => keyY(z) + 0.015 - rnd(z) * 0.6;                                        // bonnet / deck centre
    const YB = z => base + rnd(z) * 0.35 + (z < -L2 + 0.5 ? (z - (-L2 + 0.5)) * -0.12 : 0);
    const YS = z => base + (YTOP(z) - base) * 0.48;                                        // widest point (the shoulder line sits above it)
    const XFR = 0.78;                                                                      // where the fender crest sits
    const arch = z => { let y = -1; for (const zw of [wb, -wb]) { const d = Math.abs(z - zw); if (d < ar) y = Math.max(y, r + Math.sqrt(ar * ar - d * d)); } return y; };
    const side = (z, u) => { const hw = HW(z), yb0 = YB(z), ys = YS(z), yt = YTOP(z), xf = XFR * hw;
      if (u < 0.36) { const t = u / 0.36; return [hw - 0.05 * (1 - t) * (1 - t) - tk * 0.15 * (1 - t), yb0 + 0.04 + (ys - yb0 - 0.04) * t]; }
      const t = (u - 0.36) / 0.64, th = t * Math.PI / 2, n = 2.6, c = Math.pow(Math.cos(th), 2 / n), s = Math.pow(Math.sin(th), 2 / n); return [xf + (hw - tk * 0.5 * W / 2 * 0.25 - xf) * c, ys + (yt - ys) * s]; };
    const topAt = (z, x) => { const xf = XFR * HW(z); if (x >= xf) return side(z, 1)[1]; const t = 1 - x / xf, fr = z > S.cowl * L2 ? 1 : 0.35; return YTOP(z) + (YC(z) - YTOP(z)) * sm(Math.min(1, t * (1 + fr * 0.6))); };
    const XI = W / 2 - 0.38, NB = 4, NW = 3, NR = 3, NS = 14, NT = 12;
    const section = z => { const out = [], yb0 = YB(z), a = arch(z), ya = Math.max(yb0, Math.min(a, YTOP(z) - 0.04)), hw = HW(z);
      for (let i = 0; i < NB; i++) out.push([XI * i / (NB - 1), yb0, 'under']);
      for (let i = 1; i <= NW; i++) out.push([XI, yb0 + (ya - yb0) * i / NW, 'well']);
      for (let i = 1; i <= NR; i++) out.push([XI + (hw - 0.06 - XI) * i / NR, ya, 'well']);
      let u0 = 0; if (ya > yb0 + 0.04) { let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (side(z, m)[1] < ya) lo = m; else hi = m; } u0 = hi; }
      for (let i = 0; i < NS; i++) { const p = side(z, u0 + (1 - u0) * i / (NS - 1)); out.push([p[0], Math.max(p[1], ya), 'side']); }
      const xf = XFR * hw; for (let i = 1; i <= NT; i++) { const x = xf * (1 - i / NT); out.push([x, topAt(z, x), 'top']); }
      return out; };
    const sideX = (z, y) => { let best = 0, bd = 9; for (let i = 0; i <= 30; i++) { const p = side(z, i / 30), d = Math.abs(p[1] - y); if (d < bd) { bd = d; best = p[0]; } } return best; };
    const gf0 = S.cowl * L2, gr0 = S.rear * L2, gf1 = gf0 - S.wind, gr1 = gr0 + S.rearRun;
    const dFront = S.cowl * L2 - 0.12, dLen = cl(dFront - (-wb + ar + 0.08), 0.9, 1.3), dTop = yb, dBot = base + 0.08;
    const four = /sedan|taxi|police|suv|hatch/.test(bs);
    const B = new Builder(), NZ = 120, zs = []; for (let i = 0; i <= NZ; i++) zs.push(-L2 + L * i / NZ);
    const half = section(0), hn = half.length, tags = half.map(p => p[2]);
    const inDoor = (x, y, z) => z < dFront && z > dFront - dLen && y > dBot && y < dTop + 0.02 && Math.abs(x) > XI + 0.15;
    const police = bs === 'police';
    const mat = (x, y, z, i, j) => { const k = j < hn - 1 ? hn - 2 - j : j - hn + 1, tag = tags[Math.min(hn - 1, k + 1)];
      if (tag === 'under' || tag === 'well') return 'dark';
      if (tag === 'side') { if (inDoor(x, y, z)) return null;                                   // the doors are separate (they open)
        if (y < YB(z) + 0.09) return 'dark';                                                     // sills / skirts
        if (police && y < base + S.low * 0.72 && Math.abs(z + 0.1) < L * 0.17) return 'white'; }
      if (tag === 'top' && z < S.cowl * L2 - 0.04 && z > S.rear * L2 + 0.04 && Math.abs(x) < W * 0.38 && !S.open && bs !== 'pickup') return 'dark';   // cabin floor seen through the glass
      if (bs === 'pickup' && tag === 'top' && z < S.cowl * L2 - 0.04 && z > S.rear * L2 && Math.abs(x) < W * 0.38) return 'dark';
      if (sport >= 3 && tag === 'top' && Math.abs(z - L2 * 0.6) < 0.13 && Math.abs(Math.abs(x) - 0.3) < 0.15) return 'dark';   // supercar bonnet vents
      return 'paint'; };
    const loops = zs.map(z => { const h = section(z); return h.slice().reverse().map(p => [-p[0], p[1], z]).concat(h.slice(1).map(p => [p[0], p[1], z])); });
    B.grid(loops, mat, true);
    // nose and tail faces
    const cap = (loop, front) => { const z = loop[0][2], n = loop.length, h = (n - 1) / 2, rows = [];
      for (let q = 0; q <= 16; q++) { const t = q / 16, row = []; for (let j = 0; j <= h; j++) { const a = loop[h - j], b = loop[h + j]; row.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z]); } rows.push(row); }
      const yc = YC(z), yb0 = YB(z); B.grid(rows, (x, y) => { const ax = Math.abs(x); if (y < yb0 + 0.12) return 'dark'; if (front) { if (ax < W * 0.27 && y > yb0 + 0.16 && y < yb0 + 0.3) return 'dark'; } else if (y < yb0 + 0.2) return 'dark'; return 'paint'; }, !front); };
    cap(loops[loops.length - 1], true); cap(loops[0], false);
    // doors: a patch of the side, built relative to the hinge so the game can swing it
    const doorPatch = (s) => { const D = new Builder(), rows = []; const z0 = dFront - dLen + 0.01, z1 = dFront - 0.01; for (let i = 0; i <= 12; i++) { const z = z0 + (z1 - z0) * i / 12, row = []; for (let k = 0; k <= 10; k++) { const y = dBot + 0.01 + (dTop - dBot - 0.02 + 0.02) * k / 10; row.push([s * sideX(z, y) - s * (W / 2 + 0.004), y, z - dFront]); } rows.push(row); }
      D.grid(rows, (x, y) => police && y < base + S.low * 0.72 ? 'white' : 'paint', s > 0);
      // a thin dark shut-line round the edge + handle
      D.box(s * (sideX(dFront - dLen * 0.2, dTop - 0.12) - (W / 2 + 0.004)) + s * 0.01, dTop - 0.12, -dLen * 0.2, 0.02, 0.025, 0.13, 'trim');
      return D; };
    // ---- the cabin: curved glass, body-coloured roof, pillars ----
    if (!S.open) {
      const zA = Math.max(gf1, gr1 + 0.2), zB = Math.min(gr1, zA - 0.2);
      const yr = z => { if (z >= gf0 || z <= gr0) return 0; let h; if (z > zA) h = (gf0 - z) / (gf0 - zA); else if (z < zB) h = (z - gr0) / (zB - gr0); else h = 1; h = cl(h, 0, 1); return h > 0.88 ? 0.88 + 0.12 * Math.sin((h - 0.88) / 0.12 * Math.PI / 2) : h; };   // straight screen, rounded where it meets the roof
      const belt = z => topAt(z, W * 0.38) - 0.015, wg0 = W * 0.4, wg1 = W * 0.4 * (1 - (sport >= 3 ? 0.27 : sport >= 2 ? 0.23 : 0.19));
      const rows = [], NC = 60, NA = 14, z0 = gr0 + 0.005, z1 = gf0 - 0.005;
      for (let i = 0; i <= NC; i++) { const z = z0 + (z1 - z0) * i / NC, b0 = belt(z), top = b0 + (H - 0.02 - b0) * yr(z), row = [];
        for (let k = 0; k <= NA * 2; k++) { const a = k / (NA * 2) * Math.PI, c = Math.cos(a), s2 = Math.sin(a), ex = 5; const xx = Math.sign(c) * Math.pow(Math.abs(c), 2 / ex), yy = Math.pow(s2, 2 / ex); const wdt = lerp_(wg0, wg1, yy); row.push([xx * wdt, b0 + (top - b0) * yy + yy * yy * 0.02 * yr(z), z]); }
        rows.push(row); }
      const van = bs === 'van', zBp = four ? (S.cowl * L2 + S.rear * L2) / 2 : null;
      B.grid(rows, (x, y, z, i, j) => { const ax = Math.abs(x), top = y > H - 0.09; if (van && z < gf1 - 1.0) return 'paint';
        const jj = Math.min(j, NA * 2 - 1 - j);
        if (z > gf0 - 0.07) return 'dark';                                                                    // cowl seal at the base of the screen
        if (z > zA - 0.03 && jj >= NA * 0.4 && jj <= NA * 0.62) return 'paint';                               // A-pillars
        if (z < zB + 0.03 && jj >= NA * 0.34 && jj <= NA * (four ? 0.62 : 0.8)) return 'paint';               // C-pillars
        if (top && z < zA - 0.02 && z > zB + 0.02) return 'paint';                                          // roof
        if (ax > wg1 * 0.9 && y > H - 0.16 && z < zA + 0.05 && z > zB - 0.05) return 'paint';                 // roof rails
        if (zBp != null && Math.abs(z - zBp) < 0.05 && !top) return 'dark';                                   // B-pillar
        if (Math.abs(z - (zA + (gf0 - zA) * 0.0)) < 0.02 && ax > wg1 * 0.5) return 'paint';
        if (!four && Math.abs(z - (zB - 0.08)) < 0.09 && ax > wg1 * 0.75 && bs !== 'van') return 'paint';      // C-pillar on coupés
        return 'glass'; }, true);
      // window seals along the belt
      for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 12; i++) { const z = gr0 + 0.05 + (gf0 - gr0 - 0.1) * i / 12; pts.push([s * (wg0 + 0.004), belt(z) + 0.012, z]); } B.tube(pts, 0.012, def.chrome ? 'chrome' : 'trim', 5); }
      // pickup: the cabin only covers the front half; the rest is the bed
      if (bs === 'pickup') { const zb = S.rear * L2 - 0.05, yb2 = yb; for (const s of [1, -1]) B.box(s * (W / 2 - 0.05), yb2 + 0.17, (zb - L2) / 2, 0.08, 0.34, zb + L2, 'paint'); B.box(0, yb2 + 0.17, -L2 + 0.05, W - 0.1, 0.34, 0.08, 'paint'); B.box(0, yb2 + 0.01, (zb - L2) / 2, W - 0.2, 0.02, zb + L2 - 0.1, 'dark'); }
    } else {   // roadster: windscreen frame only
      for (const s of [1, -1]) B.box(s * W * 0.4, yb + 0.2, gf0 - 0.15, 0.04, 0.4, 0.04, 'dark', -0.6);
    }
    // ---- lamps, grille, bumpers, plates ----
    const nyF = YTOP(L2 - 0.12), nyC = YC(L2), tyC = YC(-L2), NWh = HW(L2 - 0.06);
    const lampW = sport >= 2 ? 0.42 : 0.34, lampH = sport >= 2 ? 0.055 : 0.1;
    const endZ = (ax, front) => { let lo = 0, hi = L2; for (let k = 0; k < 22; k++) { const m2 = (lo + hi) / 2; if (HW(front ? m2 : -m2) >= ax) lo = m2; else hi = m2; } return front ? lo : -lo; };   // where the nose/tail surface is at this width
    for (const s of [1, -1]) { const ax = NWh - 0.28, z = endZ(ax + lampW * 0.3, true), zi = endZ(ax - lampW * 0.3, true), yaw = Math.atan2(z - zi, lampW * 0.6) * s, y = Math.min(nyF, nyC + 0.02) - lampH / 2 - 0.035;
      B.box(s * ax, y, (z + zi) / 2 - 0.012, lampW + 0.04, lampH + 0.03, 0.05, 'dark', 0, yaw, 0); B.box(s * ax, y, (z + zi) / 2 + 0.004, lampW, lampH, 0.03, 'head', 0, yaw, 0);
      B.box(s * (ax - lampW * 0.22), y, (z + zi) / 2 + 0.018 + (s > 0 ? 0 : 0), lampW * 0.28, lampH * 0.55, 0.01, 'chrome', 0, yaw, 0);
      const za = endZ(NWh - 0.06, true); B.box(s * (NWh - 0.07), y - lampH * 0.5 - 0.03, za - 0.02, 0.05, 0.035, 0.1, 'amber'); }
    if (!def.noGrille) { const gw = W * (sport >= 2 ? 0.5 : 0.42), gh = Math.max(0.08, (nyC - base) * 0.28), gy = base + (nyC - base) * (sport >= 2 ? 0.36 : 0.5); B.box(0, gy, L2 + 0.005, gw + 0.04, gh + 0.035, 0.03, def.chrome ? 'chrome' : 'trim'); B.box(0, gy, L2 + 0.02, gw, gh, 0.02, 'grille'); }
    B.box(0, base + 0.1, L2 + 0.012, 0.5, 0.11, 0.02, 'plate');
    // rear: lamps across or a pair, reverse lights, plate, exhausts
    const ty = tyC - 0.08, NT2 = HW(-L2 + 0.06);
    if (sport >= 2 || police) B.box(0, ty, -L2 - 0.005, NT2 * 1.6, 0.055, 0.04, 'tail');
    else for (const s of [1, -1]) { const ax = NT2 - 0.26, z = endZ(ax + 0.12, false), zi = endZ(ax - 0.12, false), yaw = -Math.atan2(z - zi, 0.24) * s; B.box(s * ax, ty - 0.02, (z + zi) / 2 - 0.004, 0.36, 0.11, 0.04, 'tail', 0, yaw, 0); }
    for (const s of [1, -1]) B.box(s * (NT2 - 0.55), ty - 0.1, -L2 - 0.008, 0.1, 0.045, 0.03, 'rev');
    B.box(0, base + 0.2, -L2 - 0.008, 0.5, 0.11, 0.02, 'plate', 0, Math.PI, 0); 
    for (const s of sport >= 2 ? [0.3, -0.3, 0.42, -0.42] : [0.38]) B.cyl(s * W / 2, YB(-L2) + 0.07, -L2 - 0.02, 0.045, 0.14, 'chrome', 'z', 10);
    // mirrors, handles (rear doors), side repeaters
    if (!S.open) for (const s of [1, -1]) { const mz = gf0 - 0.18, my = topAt(mz, W * 0.4) + 0.08; B.ellipsoid(s * (W / 2 + 0.07), my, mz, 0.075, 0.05, 0.1, 'paint', 8); B.box(s * (W / 2 - 0.01), my - 0.03, mz + 0.02, 0.12, 0.025, 0.05, 'dark'); }
    if (four) for (const s of [1, -1]) { const z = (S.cowl * L2 + S.rear * L2) / 2 - 0.25; B.box(s * (sideX(z, yb - 0.1) + 0.01), yb - 0.1, z, 0.02, 0.025, 0.12, 'trim'); }
    // ---- model touches ----
    if (bs === 'coupe') B.box(0, tyC + 0.04, -L2 + 0.16, W * 0.7, 0.04, 0.22, 'paint');
    if (bs === 'muscle') { B.box(0, YC(L * 0.22) + 0.035, L * 0.22, 0.42, 0.07, L * 0.16, 'paint', -0.06); B.box(0, YC(L * 0.22) + 0.05, L * 0.22 + L * 0.08, 0.34, 0.05, 0.02, 'dark'); B.box(0, tyC + 0.05, -L2 + 0.12, W * 0.74, 0.04, 0.2, 'dark'); }
    if (bs === 'super') { for (const s of [1, -1]) { B.box(s * 0.55, tyC + 0.13, -L2 + 0.32, 0.05, 0.22, 0.08, 'dark'); } B.box(0, tyC + 0.26, -L2 + 0.3, W * 0.9, 0.04, 0.34, 'dark'); for (const s of [1, -1]) B.box(s * (sideX(-wb + ar + 0.4, base + 0.32) + 0.005), base + 0.32, -wb + ar + 0.4, 0.03, 0.2, 0.55, 'dark'); }
    if (def.chrome) for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 14; i++) { const z = -L2 * 0.8 + L * 0.8 * i / 14; pts.push([s * (sideX(z, base + 0.2) + 0.006), base + 0.2, z]); } B.tube(pts, 0.008, 'chrome', 4); }
    if (def.rally) { B.box(0, H + 0.04, (S.cowl * L2 + S.rear * L2) / 2, 0.36, 0.1, 0.5, 'dark'); B.box(0, yb + 0.03, L2 - 0.05, W * 0.8, 0.06, 0.05, 'amber'); }
    if (police) { const z = (gr1 + gf1) / 2; B.box(0, H + 0.04, z, 1.15, 0.07, 0.3, 'dark'); B.box(0, base + 0.15, L2 + 0.07, W * 0.8, 0.16, 0.06, 'trim'); for (const s of [1, -1]) B.box(s * 0.38, base + 0.23, L2 + 0.05, 0.06, 0.32, 0.05, 'trim'); }
    if (bs === 'taxi') { const z = (gr1 + gf1) / 2; B.box(0, H + 0.1, z, 0.6, 0.17, 0.24, 'taxi'); B.box(0, H + 0.01, z, 0.7, 0.02, 0.3, 'dark'); }
    return { B, doors: [doorPatch(1), doorPatch(-1)], dFront, dLen, cab: { gf0, gf1, gr0, gr1, yb }, roofZ: (gr1 + gf1) / 2 };
  }

  // ---------- turning the arrays into three.js meshes (one geometry per model, shared) ----------
  const GEO = {};
  function toGeos(B) { const T = THREE, P = new Float32Array(B.P), N = new Float32Array(B.N), out = {};
    for (const k in B.I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(B.I[k]); if (g.computeBoundingSphere) g.computeBoundingSphere(); out[k] = g; } return out; }
  const MAT = {};
  function mats(m) { const T = THREE, E = G.envMap || null; if (!MAT.ready) { MAT.ready = 1;
      MAT.dark = new T.MeshStandardMaterial({ color: 0x141518, roughness: 0.75, metalness: 0.1 }); MAT.trim = new T.MeshStandardMaterial({ color: 0x24262a, roughness: 0.45, metalness: 0.3, envMap: E, envMapIntensity: 0.6 });
      MAT.white = new T.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMap: E, envMapIntensity: 0.6 });
      MAT.glass = new T.MeshPhysicalMaterial({ color: 0x18222e, metalness: 0.1, roughness: 0.04, envMap: E, envMapIntensity: 1.3, transparent: true, opacity: 0.72, clearcoat: 1 });
      MAT.amber = new T.MeshLambertMaterial({ color: 0xff9a2a, emissive: 0xff7a00, emissiveIntensity: 0.35 }); MAT.taxi = new T.MeshLambertMaterial({ color: 0xfff3b0, emissive: 0xffe066, emissiveIntensity: 0.25 }); }
    return { paint: m.paint, dark: MAT.dark, trim: MAT.trim, white: MAT.white, glass: MAT.glass, amber: MAT.amber, taxi: MAT.taxi,
      chrome: typeof CHROME_MAT === 'function' ? CHROME_MAT() : MAT.trim, grille: typeof GRILLE_MAT === 'function' ? GRILLE_MAT() : MAT.dark, head: typeof HEAD_MAT === 'function' ? HEAD_MAT() : MAT.amber,
      tail: m.tailMat || MAT.amber, rev: m.revMat || MAT.trim, plate: typeof PLATE_MAT === 'function' ? PLATE_MAT(Math.floor(Math.random() * 8)) : MAT.white }; }

  function dress(def, m) {
    if (!eligible(def) || !m || !m.body || !m.paint) return; const T = THREE, b = m.body;
    const S = Object.assign({}, CAR_STYLE[def.body], def.style || {}); if (S.open) return;
    const key = def.id; let pack = GEO[key];
    if (!pack) { const res = build(def, S); pack = GEO[key] = { body: toGeos(res.B), doors: res.doors.map(toGeos), dFront: res.dFront, dLen: res.dLen, roofZ: res.roofZ }; }
    const MM = mats(m), keep = new Set([].concat((m.glows && m.glows.head) || [], (m.glows && m.glows.tail) || []));
    // the stock bodywork goes (wheels live on the root, not the body, so they stay)
    for (const o of (b.children || []).slice()) if (!keep.has(o)) b.remove(o);
    const parts = [], glassParts = [], headParts = [];
    for (const k in pack.body) { const o = new T.Mesh(pack.body[k], MM[k] || MM.dark); o.castShadow = k !== 'glass'; o.receiveShadow = k === 'paint'; b.add(o); if (k === 'paint' || k === 'white') parts.push(o); if (k === 'glass') glassParts.push(o); if (k === 'head') headParts.push(o); }
    // doors: same hinge as before, so getting in and out still swings the driver's door
    let door = null; [1, -1].forEach((s, i) => { const g = new T.Group(); g.position.set(s * (def.W / 2 + 0.004), 0, pack.dFront); b.add(g); for (const k in pack.doors[i]) { const o = new T.Mesh(pack.doors[i][k], MM[k] || MM.dark); o.castShadow = true; g.add(o); if (k === 'paint' || k === 'white') parts.push(o); } if (s === 1) door = g; });
    // police light bar: keep the game's flashing logic working
    if (def.body === 'police') { const z = pack.roofZ, rm = new T.MeshBasicMaterial({ color: 0xff2020 }), bm = new T.MeshBasicMaterial({ color: 0x2050ff }), mk = (x, mtl) => { const o = new T.Mesh(UNIT_BOX, mtl); o.scale.set(0.45, 0.09, 0.26); o.position.set(x, def.H + 0.12, z); b.add(o); return o; }; m.siren = [mk(0.3, rm), mk(-0.3, bm)]; }
    m.parts = parts; m.glassParts = glassParts; m.headParts = headParts; m.door = door; m.carPack = true;
  }
  return { build, dress, eligible, Builder };
})();
(function () {
  try { if (typeof makeCarMesh === 'function') { const mk = makeCarMesh; makeCarMesh = function (def, color) { const m = mk.apply(this, arguments); try { CarPack.dress(def, m); } catch (e) { CarPack.err = e; } return m; }; } } catch (e) { }
})();

'use strict';
/* ================= Gun pack (add-on): detailed firearm models =================
   Replaces the boxy gun models with proper silhouettes: extruded side profiles for slides, receivers, stocks and
   curved magazines, round barrels with muzzle devices, picatinny rails, iron sights, red-dot and scope optics,
   bipods, wood furniture. Same size, origin (the grip) and orientation (+z = muzzle) as the originals, so hands,
   aiming, muzzle flashes and third-person holding all still line up. Unknown weapons keep their old model. */
const GunPack = (() => {
  const earcut = (poly) => { const n = poly.length, idx = []; if (n < 3) return idx; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const V = []; for (let i = 0; i < n; i++) V.push(area > 0 ? i : n - 1 - i);
    const inside = (p, a, b, c) => { const d = (u, v, w) => (u[0] - w[0]) * (v[1] - w[1]) - (v[0] - w[0]) * (u[1] - w[1]); const d1 = d(p, a, b), d2 = d(p, b, c), d3 = d(p, c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
    let guard = 0; while (V.length > 3 && guard++ < 4000) { let cut = false; for (let i = 0; i < V.length; i++) { const i0 = V[(i + V.length - 1) % V.length], i1 = V[i], i2 = V[(i + 1) % V.length], a = poly[i0], b = poly[i1], c = poly[i2]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) continue; let ok = true; for (const j of V) { if (j === i0 || j === i1 || j === i2) continue; if (inside(poly[j], a, b, c)) { ok = false; break; } } if (ok) { idx.push(i0, i1, i2); V.splice(i, 1); cut = true; break; } } if (!cut) { idx.push(V[0], V[1], V[2]); V.splice(1, 1); } }
    if (V.length === 3) idx.push(V[0], V[1], V[2]); return idx; };
  function B() { this.P = []; this.N = []; this.I = {}; }
  B.prototype.v = function (x, y, z, n) { this.P.push(x, y, z); this.N.push(n[0], n[1], n[2]); return this.P.length / 3 - 1; };
  B.prototype.t = function (m, a, b, c) { (this.I[m] || (this.I[m] = [])).push(a, b, c); };
  // a side profile (z, y) extruded across x, with a small chamfer so edges catch the light
  B.prototype.ext = function (poly, w, m, x0 = 0, ch = 0.004) {
    let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; } const pts = area > 0 ? poly : poly.slice().reverse(), n = pts.length, tri = earcut(pts);
    // inset outline for the chamfered faces
    const inset = pts.map((p, i) => { const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n]; let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]]; const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1; e1 = [e1[0] / l1, e1[1] / l1]; e2 = [e2[0] / l2, e2[1] / l2]; let nx = (e1[1] + e2[1]), ny = -(e1[0] + e2[0]); const nl = Math.hypot(nx, ny) || 1; return [p[0] - nx / nl * ch, p[1] - ny / nl * ch]; });
    const hw = w / 2;
    for (const s of [1, -1]) { const b0 = this.P.length / 3; inset.forEach(p => this.v(x0 + s * hw, p[1], p[0], [s, 0, 0])); for (let i = 0; i < tri.length; i += 3) s > 0 ? this.t(m, b0 + tri[i], b0 + tri[i + 2], b0 + tri[i + 1]) : this.t(m, b0 + tri[i], b0 + tri[i + 1], b0 + tri[i + 2]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], c = pts[j], dz = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dz, dy) || 1, nz = dy / l, ny = -dz / l;
      // flat band in the middle + two chamfers towards the side faces
      const ai = inset[i], ci = inset[j];
      const quad = (p1, p2, p3, p4, nn) => { const k = this.P.length / 3; this.v(...p1, nn); this.v(...p2, nn); this.v(...p3, nn); this.v(...p4, nn); this.t(m, k, k + 2, k + 1); this.t(m, k, k + 3, k + 2); };
      quad([x0 - hw + ch, a[1], a[0]], [x0 - hw + ch, c[1], c[0]], [x0 + hw - ch, c[1], c[0]], [x0 + hw - ch, a[1], a[0]], [0, ny, nz]);
      for (const s of [1, -1]) { const nn = [s * 0.7, ny * 0.7, nz * 0.7]; if (s > 0) quad([x0 + hw - ch, a[1], a[0]], [x0 + hw - ch, c[1], c[0]], [x0 + hw, ci[1], ci[0]], [x0 + hw, ai[1], ai[0]], nn); else quad([x0 - hw, ai[1], ai[0]], [x0 - hw, ci[1], ci[0]], [x0 - hw + ch, c[1], c[0]], [x0 - hw + ch, a[1], a[0]], nn); } }
    return this; };
  // cylinder along z (barrels, tubes); seg sides; optional end caps
  B.prototype.cyl = function (y, z0, z1, r0, m, seg = 14, r1 = null, x = 0, caps = true) { r1 = r1 == null ? r0 : r1; const b0 = this.P.length / 3;
    for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); this.v(x + c * r0, y + s * r0, z0, [c, s, 0]); this.v(x + c * r1, y + s * r1, z1, [c, s, 0]); }
    for (let k = 0; k < seg; k++) { const a = b0 + k * 2; this.t(m, a, a + 2, a + 1); this.t(m, a + 1, a + 2, a + 3); }
    if (caps) for (const [z, r, s] of [[z0, r0, -1], [z1, r1, 1]]) { const c0 = this.v(x, y, z, [0, 0, s]); const b1 = this.P.length / 3; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2; this.v(x + Math.cos(a) * r, y + Math.sin(a) * r, z, [0, 0, s]); } for (let k = 0; k < seg; k++) s > 0 ? this.t(m, c0, b1 + k, b1 + k + 1) : this.t(m, c0, b1 + k + 1, b1 + k); }
    return this; };
  B.prototype.box = function (cx, cy, cz, sx, sy, sz, m) { const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, u, w] of F) { const vs = []; for (const [su, sw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vs.push(this.v(cx + (n[0] + u[0] * su + w[0] * sw) * sx / 2, cy + (n[1] + u[1] * su + w[1] * sw) * sy / 2, cz + (n[2] + u[2] * su + w[2] * sw) * sz / 2, n)); this.t(m, vs[0], vs[1], vs[2]); this.t(m, vs[0], vs[2], vs[3]); } return this; };
  // picatinny rail: base strip + teeth
  B.prototype.rail = function (y, z0, z1, w, m) { this.box(0, y + 0.004, (z0 + z1) / 2, w, 0.008, z1 - z0, m); for (let z = z0 + 0.006; z < z1 - 0.004; z += 0.01) this.box(0, y + 0.011, z, w * 1.12, 0.006, 0.005, m); return this; };
  // ring (trigger guards) in the y-z plane
  B.prototype.ring = function (cy, cz, ry, rz, t, w, m, a0 = 0, a1 = Math.PI * 2, seg = 14) { for (let k = 0; k < seg; k++) { const aa = a0 + (a1 - a0) * k / seg, bb = a0 + (a1 - a0) * (k + 1) / seg; const p = [[cz + Math.cos(aa) * rz, cy + Math.sin(aa) * ry], [cz + Math.cos(bb) * rz, cy + Math.sin(bb) * ry], [cz + Math.cos(bb) * (rz + t), cy + Math.sin(bb) * (ry + t)], [cz + Math.cos(aa) * (rz + t), cy + Math.sin(aa) * (ry + t)]]; this.ext(p, w, m, 0, 0.0015); } return this; };
  // a scope: tube, bells, turrets, rings
  B.prototype.scope = function (y, z0, z1, r, m, g) { this.cyl(y, z0 + 0.05, z1 - 0.06, r, m, 16); this.cyl(y, z1 - 0.07, z1, r * 1.45, m, 16, r * 1.55); this.cyl(y, z0, z0 + 0.06, r * 1.35, m, 16, r * 1.05); this.cyl(y, z1 - 0.003, z1 + 0.001, r * 1.4, g, 16); this.cyl(y, z0 - 0.002, z0 + 0.002, r * 1.25, g, 16);
    const zm = (z0 + z1) / 2; this.cyl(y + r + 0.01, zm - 0.012, zm + 0.012, 0.012, m, 10); this.box(r + 0.012, y, zm, 0.02, 0.022, 0.022, m); for (const zz of [z0 + 0.09, z1 - 0.1]) this.box(0, y - r - 0.012, zz, 0.028, 0.03, 0.02, m); return this; };
  B.prototype.reddot = function (y, z, m, g) { this.box(0, y + 0.012, z, 0.03, 0.024, 0.05, m); this.ext([[z - 0.022, y + 0.024], [z + 0.022, y + 0.024], [z + 0.022, y + 0.062], [z + 0.012, y + 0.068], [z - 0.022, y + 0.064]], 0.036, m); this.box(0, y + 0.047, z + 0.023, 0.026, 0.03, 0.004, g); return this; };

  // ---------- the guns (origin = grip, +z = muzzle, metres) ----------
  const D = {
    pistol(b, big) { const k = big ? 1.22 : 1, sl = big ? 'bright' : 'blued';
      b.ext([[-0.035 * k, 0.006], [0.16 * k, 0.006], [0.168 * k, 0.014], [0.168 * k, 0.036 * k], [0.158 * k, 0.046 * k], [-0.03 * k, 0.046 * k], [-0.04 * k, 0.034 * k]], 0.027 * k, sl, 0, 0.003);
      for (let i = 0; i < 6; i++) b.box(0, 0.026 * k, (-0.028 + i * 0.006) * k, 0.0285 * k, 0.026 * k, 0.0022, 'steel');                    // slide serrations
      b.ext([[-0.03 * k, -0.006], [0.15 * k, -0.006], [0.152 * k, 0.008], [-0.03 * k, 0.008]], 0.026 * k, 'poly');                        // frame
      b.rail(-0.014, 0.08 * k, 0.14 * k, 0.018, 'poly');
      b.ext([[-0.036, 0.004], [0.02, 0.004], [0.024, -0.02], [0.006, -0.118 * k], [-0.048, -0.118 * k], [-0.046, -0.07], [-0.042, -0.02]], 0.031 * k, 'poly', 0, 0.004);   // grip
      for (let i = 0; i < 5; i++) b.box(0, -0.035 - i * 0.016, -0.03 + i * 0.002, 0.0325 * k, 0.004, 0.035, 'poly');                         // grip texture
      b.box(0, -0.121 * k, -0.019, 0.034 * k, 0.008, 0.06, 'blued');                                                                   // mag base
      b.ring(-0.012, 0.035, 0.022, 0.026, 0.004, 0.012, 'poly', Math.PI, Math.PI * 2); b.box(0, -0.018, 0.03, 0.006, 0.022, 0.006, 'steel');   // guard + trigger
      b.cyl(0.028 * k, 0.16 * k, 0.172 * k, 0.0065 * k, 'steel', 10); b.box(0, 0.05 * k, 0.15 * k, 0.005, 0.008, 0.008, 'steel'); for (const s of [1, -1]) b.box(s * 0.008, 0.05 * k, -0.025 * k, 0.006, 0.009, 0.008, 'steel'); },
    revolver(b) { b.cyl(0.028, 0.04, 0.22, 0.011, 'bright', 14); b.ext([[0.04, 0.004], [0.22, 0.004], [0.22, 0.018], [0.04, 0.018]], 0.014, 'bright');   // barrel + underlug
      b.cyl(0.016, -0.012, 0.052, 0.034, 'bright', 18); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.box(Math.cos(a) * 0.033, 0.016 + Math.sin(a) * 0.033, 0.02, 0.008, 0.008, 0.05, 'steel'); }
      b.ext([[-0.03, -0.012], [0.04, -0.012], [0.04, 0.05], [-0.015, 0.05], [-0.035, 0.03]], 0.022, 'bright'); b.box(0, 0.052, 0.0, 0.01, 0.022, 0.012, 'steel');
      b.ext([[-0.035, -0.005], [0.0, -0.012], [-0.004, -0.06], [-0.022, -0.11], [-0.06, -0.11], [-0.06, -0.07], [-0.05, -0.02]], 0.032, 'wood', 0, 0.006);
      b.ring(-0.02, 0.012, 0.022, 0.024, 0.004, 0.012, 'steel', Math.PI, Math.PI * 2); b.box(0, 0.042, 0.215, 0.004, 0.012, 0.012, 'steel'); },
    smg(b) { b.ext([[-0.06, -0.012], [0.22, -0.012], [0.235, 0.0], [0.235, 0.05], [0.2, 0.062], [-0.06, 0.062], [-0.07, 0.05], [-0.07, 0.0]], 0.05, 'poly', 0, 0.005);
      b.rail(0.062, -0.04, 0.2, 0.024, 'blued'); b.reddot(0.077, 0.05, 'blued', 'lens'); b.cyl(0.03, 0.23, 0.3, 0.011, 'steel', 12); b.cyl(0.03, 0.28, 0.32, 0.016, 'blued', 12);
      b.ext([[0.07, -0.012], [0.105, -0.012], [0.112, -0.1], [0.12, -0.17], [0.09, -0.172], [0.078, -0.1]], 0.028, 'blued', 0, 0.003);             // curved mag
      b.ext([[-0.03, -0.01], [0.015, -0.01], [0.02, -0.03], [0.0, -0.11], [-0.038, -0.11], [-0.035, -0.04]], 0.032, 'poly', 0, 0.004);
      b.ring(-0.022, 0.04, 0.02, 0.026, 0.004, 0.012, 'poly', Math.PI, Math.PI * 2);
      b.ext([[0.16, -0.012], [0.19, -0.012], [0.186, -0.08], [0.164, -0.08]], 0.026, 'poly');                                                     // fore grip
      for (const s of [1, -1]) b.ext([[-0.27, 0.0], [-0.06, 0.03], [-0.06, 0.045], [-0.27, 0.016]], 0.008, 'blued', s * 0.018); b.ext([[-0.3, -0.04], [-0.26, -0.04], [-0.26, 0.04], [-0.3, 0.04]], 0.046, 'poly'); },
    microsmg(b) { b.ext([[-0.05, -0.01], [0.15, -0.01], [0.15, 0.055], [-0.05, 0.055]], 0.048, 'blued', 0, 0.006); b.cyl(0.028, 0.15, 0.2, 0.01, 'steel', 12);
      for (let i = 0; i < 6; i++) b.box(0, 0.058, -0.03 + i * 0.03, 0.05, 0.004, 0.012, 'steel');
      b.ext([[-0.022, -0.01], [0.022, -0.01], [0.026, -0.16], [-0.018, -0.16]], 0.034, 'poly', 0, 0.004); b.box(0, -0.165, 0.004, 0.036, 0.012, 0.05, 'blued');
      b.ring(-0.02, 0.045, 0.018, 0.022, 0.004, 0.012, 'poly', Math.PI, Math.PI * 2); b.box(0, 0.065, 0.13, 0.006, 0.014, 0.006, 'steel'); b.box(0, 0.065, -0.03, 0.014, 0.012, 0.006, 'steel'); },
    ar(b) { // M4-style carbine
      b.ext([[-0.07, 0.005], [0.16, 0.005], [0.16, 0.052], [-0.07, 0.052]], 0.05, 'blued', 0, 0.005);                                             // upper
      b.ext([[-0.06, -0.035], [0.1, -0.035], [0.12, 0.005], [-0.075, 0.005], [-0.075, -0.015]], 0.048, 'blued', 0, 0.005);                         // lower
      b.rail(0.052, -0.06, 0.15, 0.03, 'blued'); b.reddot(0.068, 0.04, 'blued', 'lens');
      b.cyl(0.03, 0.16, 0.44, 0.028, 'poly', 8); b.rail(0.058, 0.17, 0.43, 0.028, 'poly'); for (let i = 0; i < 8; i++) b.box(0, 0.03, 0.18 + i * 0.033, 0.06, 0.012, 0.012, 'blued');   // free-float handguard
      b.cyl(0.03, 0.44, 0.58, 0.009, 'steel', 12); b.cyl(0.03, 0.56, 0.62, 0.014, 'blued', 10); for (let i = 0; i < 3; i++) b.box(0, 0.03, 0.575 + i * 0.015, 0.03, 0.003, 0.006, 'steel');   // barrel + flash hider
      b.ext([[0.0, -0.035], [0.045, -0.035], [0.05, -0.17], [0.075, -0.24], [0.04, -0.245], [0.017, -0.175], [0.008, -0.04]], 0.026, 'blued', 0, 0.003);    // curved STANAG mag
      b.ext([[-0.045, -0.035], [-0.005, -0.035], [-0.018, -0.12], [-0.052, -0.118], [-0.04, -0.06]], 0.03, 'poly', 0, 0.004);                           // pistol grip
      b.ring(-0.04, 0.035, 0.018, 0.03, 0.004, 0.012, 'blued', Math.PI, Math.PI * 2);
      b.cyl(0.025, -0.3, -0.07, 0.016, 'blued', 12); b.ext([[-0.33, -0.07], [-0.22, -0.02], [-0.2, 0.05], [-0.33, 0.055]], 0.042, 'poly', 0, 0.006);   // buffer tube + stock
      b.box(0, 0.048, -0.075, 0.03, 0.012, 0.02, 'steel'); },
    ak(b) { b.ext([[-0.08, -0.02], [0.17, -0.02], [0.17, 0.035], [0.12, 0.05], [-0.06, 0.05], [-0.08, 0.035]], 0.048, 'blued', 0, 0.006);            // stamped receiver + dust cover
      for (let i = 0; i < 4; i++) b.box(0, 0.051, -0.05 + i * 0.04, 0.03, 0.003, 0.012, 'steel');
      b.ext([[0.17, -0.025], [0.36, -0.02], [0.36, 0.02], [0.17, 0.02]], 0.05, 'wood', 0, 0.008); b.ext([[0.2, 0.026], [0.36, 0.026], [0.36, 0.05], [0.2, 0.048]], 0.036, 'wood', 0, 0.006);   // handguards
      b.cyl(0.04, 0.36, 0.43, 0.012, 'blued', 10); b.cyl(0.015, 0.36, 0.6, 0.009, 'steel', 12); b.box(0, 0.035, 0.53, 0.024, 0.05, 0.03, 'blued'); b.box(0, 0.066, 0.53, 0.004, 0.02, 0.006, 'steel');
      b.cyl(0.015, 0.6, 0.65, 0.014, 'blued', 10, 0.012); b.box(0, 0.06, 0.04, 0.016, 0.012, 0.05, 'steel');
      b.ext([[0.02, -0.02], [0.065, -0.02], [0.085, -0.1], [0.13, -0.19], [0.09, -0.205], [0.05, -0.12], [0.03, -0.06]], 0.028, 'blued', 0, 0.003);   // banana mag
      b.ext([[-0.05, -0.02], [-0.012, -0.02], [-0.026, -0.12], [-0.06, -0.115], [-0.048, -0.05]], 0.03, 'wood', 0, 0.004);
      b.ring(-0.028, 0.0, 0.018, 0.028, 0.004, 0.012, 'blued', Math.PI, Math.PI * 2);
      b.ext([[-0.39, -0.1], [-0.3, -0.06], [-0.08, -0.015], [-0.08, 0.035], [-0.39, 0.03]], 0.042, 'wood', 0, 0.007); b.box(0, -0.035, -0.392, 0.044, 0.14, 0.01, 'blued'); },
    shotgun(b) { b.ext([[-0.06, -0.025], [0.14, -0.025], [0.14, 0.04], [-0.06, 0.045]], 0.05, 'blued', 0, 0.006);
      b.cyl(0.025, 0.14, 0.72, 0.013, 'steel', 14); b.cyl(-0.008, 0.14, 0.64, 0.012, 'blued', 12); b.box(0, 0.04, 0.705, 0.006, 0.01, 0.008, 'bright');
      b.ext([[0.22, -0.028], [0.42, -0.028], [0.42, 0.012], [0.22, 0.012]], 0.052, 'wood', 0, 0.01); for (let i = 0; i < 8; i++) b.box(0, -0.008, 0.24 + i * 0.022, 0.054, 0.034, 0.005, 'wood');
      b.ext([[-0.42, -0.13], [-0.3, -0.09], [-0.06, -0.025], [-0.06, 0.04], [-0.42, 0.02]], 0.044, 'wood', 0, 0.008); b.box(0, -0.055, -0.425, 0.046, 0.16, 0.012, 'poly');
      b.ring(-0.035, 0.02, 0.018, 0.03, 0.004, 0.012, 'blued', Math.PI, Math.PI * 2); },
    ashotgun(b) { b.ext([[-0.2, -0.04], [0.32, -0.04], [0.32, 0.06], [-0.2, 0.06]], 0.06, 'poly', 0, 0.008); b.cyl(0.03, 0.32, 0.48, 0.016, 'steel', 12); b.cyl(0.03, 0.44, 0.5, 0.026, 'blued', 10);
      b.cyl(-0.09, 0.0, 0.1, 0.07, 'poly', 18).cyl(-0.09, 0.03, 0.07, 0.072, 'blued', 18); b.rail(0.06, -0.15, 0.25, 0.03, 'blued');
      b.ext([[-0.1, -0.04], [-0.06, -0.04], [-0.07, -0.13], [-0.105, -0.125]], 0.032, 'poly'); b.ext([[0.2, -0.04], [0.23, -0.04], [0.226, -0.11], [0.204, -0.11]], 0.028, 'poly');
      b.ext([[-0.38, -0.08], [-0.2, -0.04], [-0.2, 0.06], [-0.38, 0.05]], 0.05, 'poly', 0, 0.008); },
    sniper(b, heavy) { if (heavy) { // anti-materiel
        b.ext([[-0.14, -0.04], [0.3, -0.04], [0.3, 0.06], [-0.14, 0.06]], 0.064, 'tan', 0, 0.008); b.rail(0.06, -0.12, 0.28, 0.034, 'blued'); b.scope(0.12, -0.12, 0.26, 0.022, 'blued', 'lens'); b.cyl(0.02, 0.3, 0.95, 0.017, 'blued', 14);
        b.box(0, 0.02, 0.98, 0.07, 0.05, 0.09, 'blued'); for (const s of [1, -1]) b.box(s * 0.036, 0.02, 0.98, 0.004, 0.035, 0.05, 'steel');
        b.ext([[0.02, -0.04], [0.11, -0.04], [0.11, -0.15], [0.02, -0.15]], 0.04, 'blued'); b.ext([[-0.06, -0.04], [-0.02, -0.04], [-0.03, -0.13], [-0.07, -0.13]], 0.034, 'poly');
        b.ext([[-0.5, -0.11], [-0.14, -0.04], [-0.14, 0.05], [-0.5, 0.03]], 0.05, 'tan', 0, 0.008); for (const s of [1, -1]) b.ext([[0.52, -0.02], [0.56, -0.02], [0.5, -0.24], [0.47, -0.24]], 0.012, 'steel', s * 0.03); return; }
      b.ext([[-0.06, 0.0], [0.12, 0.0], [0.12, 0.04], [-0.06, 0.04]], 0.038, 'blued', 0, 0.005); b.cyl(0.02, 0.12, 0.92, 0.011, 'blued', 14, 0.0085); b.cyl(0.02, 0.9, 0.94, 0.013, 'blued', 12);
      b.scope(0.085, -0.1, 0.24, 0.02, 'blued', 'lens'); b.cyl(0.03, -0.02, 0.0, 0.007, 'steel', 8, 0.007, 0.04);   // bolt handle
      b.ext([[-0.5, -0.11], [-0.34, -0.06], [-0.18, -0.06], [-0.1, -0.03], [0.04, -0.035], [0.5, -0.02], [0.5, 0.012], [-0.06, 0.012], [-0.16, 0.02], [-0.5, 0.035]], 0.046, 'wood', 0, 0.008);
      b.ext([[-0.12, -0.03], [-0.07, -0.03], [-0.08, -0.12], [-0.12, -0.12]], 0.034, 'wood', 0, 0.006); b.box(0, -0.035, -0.505, 0.048, 0.15, 0.012, 'poly'); b.ring(-0.04, -0.03, 0.016, 0.028, 0.004, 0.012, 'blued', Math.PI, Math.PI * 2); },
    lmg(b) { b.ext([[-0.12, -0.03], [0.2, -0.03], [0.2, 0.06], [-0.12, 0.06]], 0.064, 'blued', 0, 0.007); b.rail(0.06, -0.1, 0.18, 0.032, 'blued'); b.reddot(0.076, 0.06, 'blued', 'lens');
      b.cyl(0.02, 0.2, 0.42, 0.03, 'poly', 8); b.cyl(0.02, 0.2, 0.78, 0.013, 'steel', 12); b.cyl(0.02, 0.74, 0.8, 0.018, 'blued', 10); b.box(0, 0.075, 0.3, 0.012, 0.03, 0.14, 'blued');   // handguard, barrel, carry handle
      b.box(-0.05, -0.08, 0.06, 0.05, 0.11, 0.13, 'olive'); b.box(-0.05, -0.02, 0.06, 0.03, 0.02, 0.1, 'olive');                               // ammo box
      b.ext([[-0.06, -0.03], [-0.02, -0.03], [-0.03, -0.12], [-0.068, -0.118]], 0.032, 'poly'); b.ring(-0.04, 0.02, 0.018, 0.03, 0.004, 0.012, 'blued', Math.PI, Math.PI * 2);
      b.ext([[-0.42, -0.08], [-0.12, -0.03], [-0.12, 0.05], [-0.42, 0.04]], 0.048, 'poly', 0, 0.008); for (const s of [1, -1]) b.ext([[0.6, 0.0], [0.62, 0.0], [0.58, -0.2], [0.56, -0.2]], 0.01, 'steel', s * 0.022); }
  };
  const MAP = { pistol: b => D.pistol(b), hpistol: b => D.pistol(b, true), revolver: D.revolver, smg: D.smg, microsmg: D.microsmg, ar: D.ar, ak: D.ak, shotgun: D.shotgun, ashotgun: D.ashotgun, sniper: b => D.sniper(b), hsniper: b => D.sniper(b, true), lmg: D.lmg };
  const GEO = {};
  function mats() { if (GunPack._m) return GunPack._m; const T = THREE, E = G.envMap || null, base = typeof gunMats === 'function' ? gunMats() : {};
    const m = Object.assign({}, base); m.blued = base.blued || new T.MeshStandardMaterial({ color: 0x15171a, metalness: 0.7, roughness: 0.42, envMap: E }); m.steel = base.steel || m.blued; m.poly = base.poly || m.blued; m.bright = base.bright || m.steel; m.wood = base.wood || m.poly; m.tan = base.tan || m.poly; m.olive = base.olive || m.poly;
    m.lens = new T.MeshStandardMaterial({ color: 0x3a6a8a, metalness: 0.4, roughness: 0.05, envMap: E, emissive: 0x081420 }); return (GunPack._m = m); }
  function make(w) { if (!w || !MAP[w.id]) return null; const T = THREE;
    let gs = GEO[w.id]; if (!gs) { const b = new B(); MAP[w.id](b); gs = {}; const P = new Float32Array(b.P), N = new Float32Array(b.N); for (const k in b.I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(b.I[k]); if (g.computeBoundingSphere) g.computeBoundingSphere(); gs[k] = g; } GEO[w.id] = gs; }
    const M = mats(), g = new T.Group(); for (const k in gs) { const o = new T.Mesh(gs[k], M[k] || M.blued); o.castShadow = true; g.add(o); } return g; }
  return { make, B };
})();
(function () {
  try { if (typeof makeGunMesh === 'function') { const orig = makeGunMesh; makeGunMesh = function (w) { try { const g = GunPack.make(w); if (g) return g; } catch (e) { GunPack.err = e; } return orig.apply(this, arguments); }; } } catch (e) { }
})();

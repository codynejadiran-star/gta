'use strict';
/* ================= Aurelian Stratos (add-on): the car that turns into a jet =================
   - The fastest car in Port Halcyon on the road (540 km/h) AND in the air (past Mach 1).
   - Solid, muscular grand-tourer body with a two-tone paint split and a signature chrome side sweep.
   - X: swing the wings out (or fold them back). Only with wings out and enough speed does pulling back (S / ↓ / gamepad) take off; folded, S just brakes.
   - In the air it flies on the same flight model as the Skylark (flight stick: W/S pitch, A/D roll, Z/C rudder,
     Shift/R/F or mouse wheel throttle), tuned for a jet: Space = afterburner. Gamepads work too. Break the sound barrier for a vapour cone and a sonic boom.
   - Plus: a 1.8 km runway on reclaimed land along the whole east coast. */
const STRATOS = { sound: 'v16s', kit: 'grand', style: { r: 0.37, low: 0.36, cowl: 0.3, wind: 0.92, rear: -0.44, rearRun: 0.78, hood: 0.1, tail: 0.1, sport: 2 }, id: 'stratos', name: 'Aurelian Stratos',
  cls: 'Jet car · converts into a supersonic plane · the fastest car in Port Halcyon', body: 'super', mass: 1650, power: 74000, vmax: 150, grip: 1.92, L: 4.85, W: 2.1, H: 1.14, price: 25000000, drive: 'A',
  colors: [0xa8c3d6, 0x0b2a5c, 0x0f0f12, 0x7a0f1d, 0xd8dde4], hpMul: 2.2, buyOnly: true, glow: 0x6fd0ff, noGrille: false, jet: true };
(function addCar() { try { if (typeof CAR === 'undefined' || CAR.stratos) return; CARS.push(STRATOS); STRATOS.idx = CARS.length - 1; CAR.stratos = STRATOS; if (CAR.skyline) CAR.skyline.cls = CAR.skyline.cls.replace('the fastest car in Port Halcyon', 'the fastest electric car in Port Halcyon'); } catch (e) { } })();

/* tiny self-contained 3D math for the flight model (doesn't depend on the renderer's maths) */
class JV3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}clone(){return new JV3(this.x,this.y,this.z)}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}
add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this}
multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this}divideScalar(s){return this.multiplyScalar(1/s)}dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}length(){return Math.hypot(this.x,this.y,this.z)}
normalize(){return this.divideScalar(this.length()||1)}lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z)}
applyQuaternion(q){const x=this.x,y=this.y,z=this.z,qx=q.x,qy=q.y,qz=q.z,qw=q.w;const ix=qw*x+qy*z-qz*y,iy=qw*y+qz*x-qx*z,iz=qw*z+qx*y-qy*x,iw=-qx*x-qy*y-qz*z;this.x=ix*qw+iw*-qx+iy*-qz-iz*-qy;this.y=iy*qw+iw*-qy+iz*-qx-ix*-qz;this.z=iz*qw+iw*-qz+ix*-qy-iy*-qx;return this}}
class JQ{constructor(x=0,y=0,z=0,w=1){this.x=x;this.y=y;this.z=z;this.w=w}set(x,y,z,w){this.x=x;this.y=y;this.z=z;this.w=w;return this}clone(){return new JQ(this.x,this.y,this.z,this.w)}copy(q){return this.set(q.x,q.y,q.z,q.w)}
setFromEuler(e){const c1=Math.cos(e.x/2),c2=Math.cos(e.y/2),c3=Math.cos(e.z/2),s1=Math.sin(e.x/2),s2=Math.sin(e.y/2),s3=Math.sin(e.z/2),o=e.order||'XYZ';
 if(o==='XYZ'){this.x=s1*c2*c3+c1*s2*s3;this.y=c1*s2*c3-s1*c2*s3;this.z=c1*c2*s3+s1*s2*c3;this.w=c1*c2*c3-s1*s2*s3}else if(o==='YXZ'){this.x=s1*c2*c3+c1*s2*s3;this.y=c1*s2*c3-s1*c2*s3;this.z=c1*c2*s3-s1*s2*c3;this.w=c1*c2*c3+s1*s2*s3}return this}
multiplyQuaternions(a,b){const qax=a.x,qay=a.y,qaz=a.z,qaw=a.w,qbx=b.x,qby=b.y,qbz=b.z,qbw=b.w;this.x=qax*qbw+qaw*qbx+qay*qbz-qaz*qby;this.y=qay*qbw+qaw*qby+qaz*qbx-qax*qbz;this.z=qaz*qbw+qaw*qbz+qax*qby-qay*qbx;this.w=qaw*qbw-qax*qbx-qay*qby-qaz*qbz;return this}
multiply(q){return this.multiplyQuaternions(this.clone(),q)}premultiply(q){return this.multiplyQuaternions(q,this.clone())}normalize(){const l=Math.hypot(this.x,this.y,this.z,this.w)||1;this.x/=l;this.y/=l;this.z/=l;this.w/=l;return this}
slerp(qb,t){if(t===0)return this;if(t===1)return this.copy(qb);const x=this.x,y=this.y,z=this.z,w=this.w;let c=w*qb.w+x*qb.x+y*qb.y+z*qb.z;if(c<0){this.w=-qb.w;this.x=-qb.x;this.y=-qb.y;this.z=-qb.z;c=-c}else this.copy(qb);if(c>=1){this.w=w;this.x=x;this.y=y;this.z=z;return this}const s2=1-c*c;if(s2<=1e-9){const s=1-t;this.w=s*w+t*this.w;this.x=s*x+t*this.x;this.y=s*y+t*this.y;this.z=s*z+t*this.z;return this.normalize()}const s=Math.sqrt(s2),h=Math.atan2(s,c),ra=Math.sin((1-t)*h)/s,rb=Math.sin(t*h)/s;this.w=w*ra+this.w*rb;this.x=x*ra+this.x*rb;this.y=y*ra+this.y*rb;this.z=z*ra+this.z*rb;return this}
setFromUnitVectors(a,b){let r=a.dot(b)+1;if(r<1e-6){r=0;if(Math.abs(a.x)>Math.abs(a.z)){this.x=-a.y;this.y=a.x;this.z=0;this.w=r}else{this.x=0;this.y=-a.z;this.z=a.y;this.w=r}}else{this.x=a.y*b.z-a.z*b.y;this.y=a.z*b.x-a.x*b.z;this.z=a.x*b.y-a.y*b.x;this.w=r}return this.normalize()}}
class JE{constructor(x=0,y=0,z=0,o='XYZ'){this.x=x;this.y=y;this.z=z;this.order=o}setFromQuaternion(q,o){this.order=o||this.order;const x=q.x,y=q.y,z=q.z,w=q.w;const m11=1-2*(y*y+z*z),m12=2*(x*y-w*z),m13=2*(x*z+w*y),m22=1-2*(x*x+z*z),m21=2*(x*y+w*z),m23=2*(y*z-w*x),m31=2*(x*z-w*y),m32=2*(y*z+w*x),m33=1-2*(x*x+y*y);
 if(this.order==='YXZ'){this.x=Math.asin(-Math.max(-1,Math.min(1,m23)));if(Math.abs(m23)<0.9999999){this.y=Math.atan2(m13,m33);this.z=Math.atan2(m21,m22)}else{this.y=Math.atan2(-m31,m11);this.z=0}}return this}}


/* ---------- StratosShape: a sculpted, smooth hypercar shell built as one mesh ----------
   Car space: x = side, y = up (0 = ground), z = forward (+ = nose). Everything is generated procedurally:
   a lofted body (cross-sections swept along the car), a teardrop glass canopy, and the details
   (horseshoe grille, C-line, lights, intakes, diffuser) painted onto the surface by region or added as small parts.
   build() returns plain arrays so the game and the offline preview renderer use exactly the same geometry. */
const StratosShape = (() => {
  const L2 = 2.425, ZF = 1.5035, ZR = -1.5035, WR = 0.37, RA = 0.445;
  const sm = t => t * t * (3 - 2 * t), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const curve = keys => z => {   // smooth (Catmull-Rom) interpolation through [z, value] keys
    const k = keys; if (z <= k[0][0]) return k[0][1]; if (z >= k[k.length - 1][0]) return k[k.length - 1][1];
    let i = 0; while (z > k[i + 1][0]) i++;
    const p0 = k[Math.max(0, i - 1)], p1 = k[i], p2 = k[i + 1], p3 = k[Math.min(k.length - 1, i + 2)], t = (z - p1[0]) / (p2[0] - p1[0]);
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0] || 1) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / (p3[0] - p1[0] || 1) * (p2[0] - p1[0]);
    const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
  // ---- the design: plan width, shoulder height, hood/deck centre, sill ----
  let HW = curve([[-2.425, 0.9], [-2.33, 0.985], [-2.05, 1.045], [-1.5, 1.075], [-1.0, 1.04], [-0.5, 0.975], [0, 0.955], [0.5, 0.97], [1.0, 1.02], [1.5, 1.055], [1.95, 1.03], [2.22, 0.96], [2.425, 0.82]]);
  let YF = curve([[-2.425, 0.79], [-2.2, 0.875], [-1.85, 0.935], [-1.5, 0.955], [-1.1, 0.915], [-0.7, 0.83], [-0.25, 0.765], [0.35, 0.755], [0.85, 0.8], [1.25, 0.875], [1.55, 0.9], [1.95, 0.85], [2.22, 0.77], [2.425, 0.66]]);
  let YC = curve([[-2.425, 0.78], [-2.1, 0.855], [-1.4, 0.875], [-1.1, 0.84], [-0.8, 0.78], [0.9, 0.725], [1.25, 0.68], [1.75, 0.6], [2.15, 0.565], [2.425, 0.6]]);
  const YB = curve([[-2.425, 0.43], [-2.2, 0.34], [-1.75, 0.2], [-1.15, 0.13], [1.6, 0.115], [2.2, 0.125], [2.425, 0.155]]);
  const YS = curve([[-2.425, 0.55], [-1.5, 0.5], [0, 0.44], [1.5, 0.47], [2.425, 0.42]]);
  const RN = 0.12, RT = 0.1;   // nose / tail rounding radii
  const rnd = z => { if (z > L2 - RN) { const d = z - (L2 - RN); return RN - Math.sqrt(Math.max(0, RN * RN - d * d)); } if (z < -L2 + RT) { const d = (-L2 + RT) - z; return RT - Math.sqrt(Math.max(0, RT * RT - d * d)); } return 0; };
  const HW0 = HW, YF0 = YF, YC0 = YC; HW = z => HW0(z) - rnd(z) * 1.6; YF = z => YF0(z) - rnd(z) * 0.9; YC = z => YC0(z) - rnd(z) * 0.6;
  const XF = z => z > 1.0 ? 0.7 : z < -1.0 ? 0.78 : 0.8;   // where the shoulder crest sits (fraction of half width)
  const arch = z => { let y = -1; for (const zw of [ZF, ZR]) { const d = Math.abs(z - zw); if (d < RA) y = Math.max(y, WR + Math.sqrt(RA * RA - d * d) * (zw > 0 ? 1 : 1.04)); } return y; };
  const GW = 0.235, GY0 = 0.15, GY1 = 0.565, GYR = GY1 - GW * 0.9, inU = (x, y, m = 0) => y >= GY0 + m && (y <= GYR ? Math.abs(x) <= GW - m : (x * x + Math.pow((y - GYR) / 0.9, 2)) <= (GW - m) * (GW - m));
  const XI = 0.5, NB = 4, NWALL = 3, NROOF = 3, NSIDE = 16, NTOP = 14;
  const side = (z, u) => {   // outer side profile, u 0 (sill) -> 1 (shoulder crest)
    const hw = HW(z), yb = YB(z), ys = Math.max(YS(z), yb + 0.12), yf = YF(z), xf = XF(z) * hw;
    if (u < 0.32) { const t = u / 0.32; return [hw - 0.07 * (1 - t) * (1 - t), yb + 0.05 + (ys - yb - 0.05) * t]; }
    const t = (u - 0.32) / 0.68, th = t * Math.PI / 2, n = 3.2, c = Math.pow(Math.cos(th), 2 / n), s = Math.pow(Math.sin(th), 2 / n);
    return [xf + (hw - xf) * c, ys + (yf - ys) * s];
  };
  const topAt = (z, x) => {   // body top surface height across the car (fender crests, valley, central ridge)
    const hw = HW(z), xf = XF(z) * hw, yf = YF(z), yc = YC(z);
    if (x >= xf) { const u = 1, p = side(z, u); return p[1]; }
    const t = 1 - x / xf, fr = cl((z - 0.7) / 0.5, 0, 1), tt = Math.min(1, t * (1 + fr * 0.9)); let y = yf + (yc - yf) * sm(tt);   // up front: steep fender walls, flatter hood between them
    if (z > 0.95 || z < -1.15) y += 0.022 * Math.exp(-Math.pow(x / 0.055, 2));   // the central ridge
    return y;
  };
  // section outline, half (bottom centre -> top centre). Returns [[x,y,tag],...]; tag marks what the faces after it are.
  const section = z => {
    const out = [], yb = YB(z), a = arch(z), hw = HW(z), ya = Math.max(yb, Math.min(a, YF(z) - 0.03));
    for (let i = 0; i < NB; i++) out.push([XI * i / (NB - 1) * (i === NB - 1 ? 1 : 1), yb, 'under']);
    for (let i = 1; i <= NWALL; i++) out.push([XI, yb + (ya - yb) * i / NWALL, 'well']);
    const xs = hw - 0.07; for (let i = 1; i <= NROOF; i++) out.push([XI + (xs - XI) * i / NROOF, ya, 'well']);
    // side from the arch/sill up to the shoulder; start where the profile reaches the arch height
    let u0 = 0; if (ya > yb + 0.05) { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (side(z, m)[1] < ya) lo = m; else hi = m; } u0 = hi; }
    for (let i = 0; i < NSIDE; i++) { const u = u0 + (1 - u0) * i / (NSIDE - 1), p = side(z, u); out.push([p[0], Math.max(p[1], ya), 'side']); }
    const xf = XF(z) * hw; for (let i = 1; i <= NTOP; i++) { const x = xf * (1 - i / NTOP); out.push([x, topAt(z, x), 'top']); }
    return out;
  };
  // ---------------- mesh builder ----------------
  function Builder() { this.P = []; this.N = []; this.I = {}; }
  Builder.prototype.v = function (x, y, z, nx, ny, nz) { this.P.push(x, y, z); this.N.push(nx || 0, ny || 1, nz || 0); return this.P.length / 3 - 1; };
  Builder.prototype.tri = function (m, a, b, c) { (this.I[m] || (this.I[m] = [])).push(a, b, c); };
  Builder.prototype.smooth = function (from, to, idxSets) {   // area-weighted smooth normals for vertices [from,to)
    const P = this.P, acc = new Float64Array((to - from) * 3);
    for (const ids of idxSets) for (let i = 0; i < ids.length; i += 3) { const a = ids[i], b = ids[i + 1], c = ids[i + 2]; if (a < from || a >= to) continue;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, b, c]) { const j = (v - from) * 3; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; } }
    for (let v = from; v < to; v++) { const j = (v - from) * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; this.N[v * 3] = acc[j] / l; this.N[v * 3 + 1] = acc[j + 1] / l; this.N[v * 3 + 2] = acc[j + 2] / l; }
  };
  // a grid surface rows x cols with a per-face material picker; flip reverses winding
  Builder.prototype.grid = function (rows, mat, flip) {
    const from = this.P.length / 3, R = rows.length, C = rows[0].length, base = from, tmp = [];
    for (const r of rows) for (const p of r) this.v(p[0], p[1], p[2]);
    const local = {};
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const a = base + i * C + j, b = base + (i + 1) * C + j, c = base + (i + 1) * C + j + 1, d = base + i * C + j + 1;
      const pa = rows[i][j], pc = rows[i + 1][j + 1], cx = (pa[0] + pc[0]) / 2, cy = (pa[1] + pc[1]) / 2, cz = (pa[2] + pc[2]) / 2;
      const m = typeof mat === 'function' ? mat(cx, cy, cz, i, j) : mat; const L = local[m] || (local[m] = []);
      if (flip) L.push(a, c, b, a, d, c); else L.push(a, b, c, a, c, d);
    }
    for (const m in local) for (let k = 0; k < local[m].length; k += 3) this.tri(m, local[m][k], local[m][k + 1], local[m][k + 2]);
    this.smooth(from, this.P.length / 3, Object.values(local)); return this;
  };
  // a tube along a path (polished trims)
  Builder.prototype.tube = function (pts, r, mat, seg = 8) {
    const rows = []; for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let ax = 0, ay = 1, az = 0; if (Math.abs(ty) > 0.9) { ax = 1; ay = 0; }
      let ux = ty * az - tz * ay, uy = tz * ax - tx * az, uz = tx * ay - ty * ax; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux; const row = [];
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; row.push([p[0] + ux * c + vx * s, p[1] + uy * c + vy * s, p[2] + uz * c + vz * s]); }
      rows.push(row); }
    return this.grid(rows, mat);
  };
  // an oriented box (centre, size, yaw/pitch/roll) with flat normals
  Builder.prototype.box = function (cx, cy, cz, sx, sy, sz, mat, rx = 0, ry = 0, rz = 0) {
    const R = (x, y, z) => { let a, b; a = y * Math.cos(rx) - z * Math.sin(rx); b = y * Math.sin(rx) + z * Math.cos(rx); y = a; z = b; a = x * Math.cos(ry) + z * Math.sin(ry); b = -x * Math.sin(ry) + z * Math.cos(ry); x = a; z = b; a = x * Math.cos(rz) - y * Math.sin(rz); b = x * Math.sin(rz) + y * Math.cos(rz); return [a, b, z]; };
    const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, u, w] of F) { const nn = R(...n), vs = []; for (const [su, sw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = (n[0] + u[0] * su + w[0] * sw) * sx / 2, ly = (n[1] + u[1] * su + w[1] * sw) * sy / 2, lz = (n[2] + u[2] * su + w[2] * sw) * sz / 2, p = R(lx, ly, lz); vs.push(this.v(cx + p[0], cy + p[1], cz + p[2], nn[0], nn[1], nn[2])); }
      this.tri(mat, vs[0], vs[1], vs[2]); this.tri(mat, vs[0], vs[2], vs[3]); }
    return this;
  };
  Builder.prototype.ellipsoid = function (cx, cy, cz, rx, ry, rz, mat, seg = 14) {
    const rows = []; for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI, row = []; for (let k = 0; k <= seg; k++) { const ph = k / seg * Math.PI * 2; row.push([cx + rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.cos(th), cz + rz * Math.sin(th) * Math.sin(ph)]); } rows.push(row); }
    return this.grid(rows, mat, true);
  };
  // ---------------- the car ----------------
  function build(opt = {}) {
    const B = new Builder(), NZ = 140, zs = []; for (let i = 0; i <= NZ; i++) { const t = i / NZ; zs.push(-L2 + 2 * L2 * (0.5 - 0.5 * Math.cos(Math.PI * t)) * 0.0 + 2 * L2 * t); }
    // body loft: full loop (left half mirrored + right half)
    const loops = zs.map(z => { const h = section(z); const left = h.slice().reverse().map(p => [-p[0], p[1], z, p[2]]), right = h.slice(1).map(p => [p[0], p[1], z, p[2]]); return left.concat(right.slice(0, right.length)); });
    const tagAt = (j, n) => { const hl = (n + 1) / 2; const k = j < hl - 1 ? hl - 2 - j : j - hl + 1; return k; };
    const half = section(0), hn = half.length, tags = half.map(p => p[2]);
    const C = loops[0].length;
    const mat = (x, y, z, i, j) => {
      const k = j < hn - 1 ? hn - 2 - j : j - hn + 1, tag = tags[Math.min(hn - 1, k + 1)], ax = Math.abs(x);
      if (tag === 'under') return 'under'; if (tag === 'well') return 'well';
      // the side intake behind the door, framed by the C-line
      if (tag === 'side') { const ez = (z + 0.62) / 0.33, ey = (y - 0.47) / 0.19; 
        if (y < YB(z) + 0.1 && z > -1.1 && z < 1.05) return 'carbon';
        if (z > L2 - 0.2 && y > YB(z) + 0.03 && y < 0.37) return 'mesh'; }   // side skirts
      if (tag === 'top' && z > 1.02 && z < 1.55 && ax > 0.47 - (z - 1.02) * 0.08 && ax < 0.52 - (z - 1.02) * 0.08) return 'vent';   // bonnet vents at the base of the screen
      return 'paint';
    };
    B.grid(loops.map(l => l.map(p => [p[0], p[1], p[2]])), mat, false);
    // nose and tail faces (fans) with the grille / intakes / diffuser painted on by region
    const cap = (loop, front) => {
      const z = loop[0][2], from = B.P.length / 3, ys = loop.map(p => p[1]); const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      // build a fine grid between the loop's left and right halves for clean region painting
      const n = loop.length, h = (n - 1) / 2; const rows = []; const steps = 24;
      for (let r = 0; r <= steps; r++) { const t = r / steps, row = []; for (let j = 0; j <= h; j++) { const a = loop[h - j], b = loop[h + j]; row.push([lerp3(a, b, t)[0], lerp3(a, b, t)[1], z + (front ? 1 : -1) * 0.0]); } rows.push(row); }
      const mf = (x, y) => { const ax = Math.abs(x), yt = YC(z) ;
        if (front) { if (inU(x, y, 0.01)) return 'grille';
          if (ax > GW + 0.06 && y > 0.15 && y < 0.37) return 'mesh'; if (y < 0.19) return 'carbon'; return 'paint'; }
        if (y > YC(z) - 0.11 && y < YC(z) - 0.065 && ax < HW(z) - 0.06) return 'tail';
        if (y < 0.66 && ax < HW(z) - 0.12) return 'diffuser'; return 'paint'; };
      B.grid(rows, (x, y) => mf(x, y), !front);
    };
    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    cap(loops[loops.length - 1], true); cap(loops[0], false);
    // ---- the canopy: one teardrop of dark glass ----
    const WC = curve([[-1.3, 0.3], [-1.05, 0.53], [-0.65, 0.7], [-0.15, 0.77], [0.35, 0.78], [0.8, 0.74], [1.1, 0.64], [1.32, 0.48]]);
    const YR = curve([[-1.3, 0.86], [-1.05, 0.97], [-0.65, 1.08], [-0.2, 1.15], [0.1, 1.16], [0.45, 1.12], [0.8, 1.0], [1.06, 0.88], [1.32, 0.76]]);
    const crows = []; const NC = 60, NA = 18;
    for (let i = 0; i <= NC; i++) { const z = -1.3 + (1.32 + 1.3) * i / NC, w = WC(z), base = topAt(z, w) - 0.015, h = Math.max(0.004, YR(z) - base), row = [];
      for (let k = 0; k <= NA * 2; k++) { const a = k / (NA * 2) * Math.PI, c = Math.cos(a), s = Math.sin(a), n = 3.3; const cx = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * w, cy = base + Math.pow(s, 2 / n) * h; row.push([cx, cy, z]); }
      crows.push(row); }
    B.grid(crows, (x, y, z) => (Math.abs(x) < 0.2 && z < 0.55 && z > -0.95) ? 'roof' : 'glass', true);
    // ---- C-line: polished trim along the roof rail, down behind the door and forward along the sill ----
    const sideX = (z, y) => { let best = 0; for (let i = 0; i <= 40; i++) { const p = side(z, i / 40); if (Math.abs(p[1] - y) < Math.abs(side(z, best / 40)[1] - y)) best = i; } return side(z, best / 40)[0]; };
    const canX = (z, y) => { const w = WC(z), base = topAt(z, w) - 0.015, h = Math.max(0.01, YR(z) - base), s = cl((y - base) / h, 0, 1), n = 3.3; const sn = Math.pow(s, n / 2), c = Math.sqrt(Math.max(0, 1 - sn * sn)); return Math.pow(c, 2 / n) * w; };
    const cl1 = []; const add = (x, y, z) => cl1.push([x, y, z]);
    for (const [z, y] of [[0.95, 0.88], [0.6, 1.0], [0.2, 1.07], [-0.2, 1.08], [-0.55, 1.02], [-0.8, 0.93]]) add(canX(z, y) + 0.012, y, z);
    for (const [z, y] of [[-0.93, 0.78], [-0.98, 0.62], [-0.97, 0.47], [-0.9, 0.33], [-0.72, 0.24], [-0.4, 0.215], [0.1, 0.205], [0.6, 0.21], [0.95, 0.24]]) add(sideX(z, y) + 0.014, y, z);
    const smoothPath = pts => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2])]); } out.push(pts[pts.length - 1]); return out; };
    for (const s of [1, -1]) B.tube(smoothPath(cl1).map(p => [p[0] * s, p[1], p[2]]), 0.019, 'chrome', 8);
    for (const s of [1, -1]) { const rows = []; for (let i = 0; i <= 14; i++) { const z = -0.95 + 0.62 * i / 14, row = []; const e = Math.sin(Math.PI * i / 14);
        const yLo = 0.27 + (1 - e) * 0.14, yHi = 0.72 - (1 - Math.pow(e, 0.6)) * 0.3; for (let k = 0; k <= 8; k++) { const y = yLo + (yHi - yLo) * k / 8; row.push([s * (sideX(z, y) + 0.004), y, z]); } rows.push(row); }
      B.grid(rows, 'intake', s < 0);
      for (let k = 0; k < 4; k++) { const y = 0.36 + k * 0.085, pts = []; for (let i = 0; i <= 10; i++) { const z = -0.9 + 0.52 * i / 10; pts.push([s * (sideX(z, y) + 0.012), y, z]); } B.tube(pts, 0.008, 'trim', 5); } }
    // ---- horseshoe grille frame ----
    { const zf = L2 + 0.02, pts = [], wd = GW, y0 = GY0, y1 = GY1, yr = GYR; pts.push([-wd, y0, zf]); for (let i = 0; i <= 20; i++) { const a = Math.PI - i / 20 * Math.PI; pts.push([Math.cos(a) * wd, yr + Math.sin(a) * wd * 0.9, zf]); } pts.push([wd, y0, zf]);
      const bot = []; for (let i = 0; i <= 8; i++) bot.push([wd - i / 8 * 2 * wd, y0 - 0.005, zf]); B.tube(pts.concat(bot.slice(1)), 0.024, 'chromeDark', 8);
      for (let k = 1; k < 8; k++) { const y = y0 + k * (y1 - y0 - 0.03) / 8, hw2 = y <= yr ? wd - 0.025 : Math.sqrt(Math.max(0, (wd - 0.025) ** 2 - ((y - yr) / 0.9) ** 2)); if (hw2 > 0.03) B.box(0, y, zf - 0.012, hw2 * 2, 0.007, 0.012, 'trim'); }
      for (let k = -3; k <= 3; k++) B.box(k * 0.06, (y0 + yr) / 2 + 0.02, zf - 0.014, 0.006, yr - y0 + 0.02 - Math.abs(k) * 0.01, 0.012, 'trim'); }
    // ---- headlights: thin four-element slits on the fender fronts ----
    for (const s of [1, -1]) { const ang = 0.42, zc = L2 - 0.085, xc = HW(zc) - 0.2, y = YF(zc) - 0.085, dir = [Math.cos(ang) * s, Math.sin(ang)];
      B.box(s * xc, y, zc + 0.02, 0.46, 0.052, 0.06, 'black', 0, s * ang, 0);
      for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.1; B.box(s * xc + dir[0] * o, y + 0.003, zc + 0.052 - dir[1] * o * 1, 0.078, 0.022, 0.012, 'lamp', 0, s * ang, 0); } }
    // polished lower lip + splitter
    B.box(0, 0.128, L2 + 0.005, 0.95, 0.018, 0.05, 'chrome'); B.box(0, 0.105, L2 - 0.2, 1.15, 0.02, 0.18, 'carbon');
    // ---- rear: diffuser strakes, central exhausts surround, light bar ----
    for (const x of [0.36, -0.36, 0.66, -0.66]) B.box(x, YB(-L2 + 0.4) - 0.04, -L2 + 0.4, 0.02, 0.11, 0.75, 'black', 0.3, 0, 0);
    B.box(0, YC(-L2) - 0.085, -L2 - 0.008, HW(-L2) * 2 - 0.14, 0.035, 0.02, 'tail');
    // ---- mirrors on slim stalks ----
    for (const s of [1, -1]) { B.ellipsoid(s * 1.04, 0.88, 0.55, 0.075, 0.055, 0.13, 'paint'); B.box(s * 0.95, 0.84, 0.6, 0.16, 0.02, 0.05, 'black', 0, 0, s * 0.35); }
    // door shut line just behind the front wheel
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 10; i++) { const y = 0.24 + (0.74 - 0.24) * i / 10, z = 0.98 - i * 0.012; pts.push([s * (sideX(z, y) + 0.002), y, z]); } B.tube(pts, 0.0045, 'seam', 4); }
    // ---- single big wiper ----
    B.box(-0.1, topAt(1.07, 0.1) + 0.06, 1.07, 1.0, 0.012, 0.03, 'black', -0.35, 0.12, 0);
    // preview-only: wheels (the game uses its own)
    if (opt.wheels) for (const [zw, xw, tw] of [[ZF, 0.885, 0.29], [ZR, 0.86, 0.34]]) for (const s of [1, -1]) {
      const rows = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, row = []; for (const [dx, rr] of [[-tw / 2, WR * 0.72], [-tw / 2, WR * 0.95], [-tw / 2 + 0.03, WR], [tw / 2 - 0.03, WR], [tw / 2, WR * 0.95], [tw / 2, WR * 0.72]]) row.push([s * (xw + dx * s), WR + Math.cos(a) * rr, zw + Math.sin(a) * rr]); rows.push(row); }
      B.grid(rows, 'tyre', s < 0);
      const rr = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, row = []; for (const q of [0, WR * 0.7]) row.push([s * (xw + tw / 2 - 0.01), WR + Math.cos(a) * q, zw + Math.sin(a) * q]); rr.push(row); }
      B.grid(rr, 'rimDark', s > 0);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; B.box(s * (xw + tw / 2), WR + Math.cos(a) * WR * 0.4, zw + Math.sin(a) * WR * 0.4, 0.03, WR * 0.62, 0.055, 'silver', a, 0, 0); }
      B.tube(Array.from({ length: 33 }, (_, k) => { const a = k / 32 * Math.PI * 2; return [s * (xw + tw / 2), WR + Math.cos(a) * WR * 0.71, zw + Math.sin(a) * WR * 0.71]; }), 0.018, 'silver', 6);
    }
    return B;
  }
  return { build, HW, YF, YC, YB, topAt, side, section, L2 };
})();

try { if (typeof Sound !== 'undefined' && Sound.PROFILES) Sound.PROFILES.v16s = { cyl: 16, idle: 760, red: 6800, imb: [1, 0.8, 1.13, 0.87, 1.07, 0.82, 1.17, 0.9], jit: 0.13, tau: 3.3, res: 104, nm: 0.5, comb: 2.7, fb: 0.56, fc: 390, fcL: 2700, intake: 0.42, gain: 1.35 }; } catch (e) { }
const JM = { Vector3: JV3, Quaternion: JQ, Euler: JE };
const JetCar = {
  car() { const P = G.player, c = P && P.inCar; return c && c.def && c.def.jet && c.driver === 'player' && !c.exploded ? c : null; },
  // ---------- the body extras: two-tone split, chrome side sweep, swing wings, fins, jet nozzles ----------
  dress(m, def, color) {
    const T = THREE, b = m.body, L = def.L, W = def.W, J = { flames: [], wings: [], canards: [], fins: [] }, L2 = L / 2, SS = StratosShape;
    b.userData.jet = J;   // set first: even if a detail below fails, the jet still works
    const stock = Array.isArray(b.children) ? b.children.slice() : [];
    const keep = new Set([].concat((m.glows && m.glows.head) || [], (m.glows && m.glows.tail) || []));
    // ---- materials ----
    const E = G.envMap || null, PM = T.MeshPhysicalMaterial || T.MeshStandardMaterial, DS = T.DoubleSide;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext && cv.getContext('2d'); if (x) { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const odd = (i + j) % 2, gr = x.createLinearGradient(i * 8, j * 8, i * 8 + (odd ? 8 : 0), j * 8 + (odd ? 0 : 8)); gr.addColorStop(0, '#1d1f24'); gr.addColorStop(0.5, '#3a3d44'); gr.addColorStop(1, '#16181c'); x.fillStyle = gr; x.fillRect(i * 8, j * 8, 8, 8); } } }
    let cfTex = null; try { cfTex = new T.CanvasTexture(cv); cfTex.wrapS = cfTex.wrapT = T.RepeatWrapping; if (cfTex.repeat) cfTex.repeat.set(6, 6); } catch (e) { }
    const paint = new PM({ color: color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMap: E, envMapIntensity: 1.5, side: DS });
    const chrome = new T.MeshStandardMaterial({ color: 0xd9dee5, metalness: 1, roughness: 0.12, envMap: E, envMapIntensity: 1.7, side: DS });
    const chromeDark = new T.MeshStandardMaterial({ color: 0x6a6f78, metalness: 1, roughness: 0.2, envMap: E, envMapIntensity: 1.5, side: DS });
    const carbon = new PM({ color: 0xffffff, map: cfTex, metalness: 0.35, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMap: E, envMapIntensity: 1.1, side: DS });
    const blk = (c, r) => new T.MeshStandardMaterial({ color: c, metalness: 0.3, roughness: r, envMap: E, envMapIntensity: 0.6, side: DS });
    const black = blk(0x0b0c0e, 0.35), matte = blk(0x050506, 0.85), meshM = blk(0x070708, 0.6), trim = blk(0x1d1f23, 0.4);
    const glass = new PM({ color: 0x0b0f14, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01, envMap: E, envMapIntensity: 1.7, side: DS });
    const lampM = new T.MeshBasicMaterial({ color: 0xf2f8ff }), tailM = m.tailMat || new T.MeshBasicMaterial({ color: 0xff1a2a });
    const glow = new T.MeshBasicMaterial({ color: 0x8fdcff }), red = new T.MeshBasicMaterial({ color: 0xff2030 }), green = new T.MeshBasicMaterial({ color: 0x20ff60 });
    const MATS = { paint, well: matte, under: matte, carbon, vent: matte, mesh: meshM, grille: matte, diffuser: black, tail: tailM, glass, roof: glass, chrome, chromeDark, intake: matte, trim, black, lamp: lampM, seam: matte };
    // ---- the sculpted body (geometry built once, shared by every Stratos) ----
    const meshes = {};
    try {
      if (!JetCar._geo) { const Bd = SS.build({}), P = new Float32Array(Bd.P), N = new Float32Array(Bd.N), out = {};
        for (const k in Bd.I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(Bd.I[k]); if (g.computeBoundingSphere) g.computeBoundingSphere(); out[k] = g; }
        JetCar._geo = out; }
      for (const k in JetCar._geo) { const o = new T.Mesh(JetCar._geo[k], MATS[k] || paint); o.castShadow = true; o.receiveShadow = k !== 'glass'; b.add(o); meshes[k] = o; }
    } catch (e) { JetCar._err = JetCar._err || ('body: ' + e.message); }
    if (meshes.paint) {   // the new shell replaces the stock body
      for (const o of stock) if (!keep.has(o)) { try { b.remove(o); } catch (e) { o.visible = false; } }
      m.paint = paint; m.parts = [meshes.paint]; m.glassParts = [meshes.glass, meshes.roof].filter(Boolean); m.headParts = [meshes.lamp].filter(Boolean);
      try { for (const g of (m.glows && m.glows.head) || []) { g.position.x = Math.sign(g.position.x || 1) * 0.72; g.position.y = 0.6; g.position.z = L2 + 0.12; }
        for (const g of (m.glows && m.glows.tail) || []) { g.position.y = SS.YC(-L2) - 0.09; g.position.z = -L2 - 0.1; } } catch (e) { }
    }
    const add = (geo, mat, x, y, z, p) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; (p || b).add(o); return o; };
    // ---- wheels: big polished ten-spoke rims ----
    try { const r = m.r || 0.37, silver = new T.MeshStandardMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.2, envMap: E, envMapIntensity: 1.6 }), hole = new T.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.4, roughness: 0.6 });
      if (Array.isArray(m.wheels)) for (const w of m.wheels) { if (!w || !w.spin) continue; const sx = w.sx || 1;
        const disc = new T.Mesh(new T.CylinderGeometry(r * 0.74, r * 0.74, 0.02, 28), hole); disc.rotation.z = Math.PI / 2; disc.position.x = sx * 0.15; w.spin.add(disc);
        const ring = new T.Mesh(new T.TorusGeometry(r * 0.73, 0.022, 6, 32), silver); ring.rotation.y = Math.PI / 2; ring.position.x = sx * 0.165; w.spin.add(ring);
        const hub = new T.Mesh(new T.CylinderGeometry(r * 0.15, r * 0.19, 0.06, 16), silver); hub.rotation.z = Math.PI / 2; hub.position.x = sx * 0.17; w.spin.add(hub);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, sp = new T.Mesh(new T.BoxGeometry(0.03, r * 0.6, 0.055), silver); sp.position.set(sx * 0.172, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42); sp.rotation.x = a; w.spin.add(sp); } } } catch (e) { }
    // ---- central jet exhausts high in the diffuser + afterburner flames ----
    try { const NY = 0.52; for (const s of [1, -1]) { const nx = s * 0.2;
        const nz = add(new T.CylinderGeometry(0.115, 0.13, 0.36, 18, 1, true), carbon, nx, NY, -L2 + 0.1); nz.rotation.x = Math.PI / 2;
        add(new T.TorusGeometry(0.12, 0.018, 8, 24), chrome, nx, NY, -L2 - 0.08);
        const core = add(new T.CircleGeometry(0.105, 18), new T.MeshBasicMaterial({ color: 0xff9a40 }), nx, NY, -L2 - 0.03); core.rotation.y = Math.PI;
        J.burners = J.burners || []; J.burners.push(JetCar.makeBurner(T, b, nx, NY, -L2 - 0.1)); } } catch (e) { }
    // ---- swing wings: stowed inside the body, they slide out and sweep forward for flight ----
    try { const ws = new T.Shape(); ws.moveTo(0, 0.55); ws.lineTo(3.3, -0.35); ws.lineTo(3.3, -0.95); ws.lineTo(0, -1.25); ws.closePath();
      for (const s of [1, -1]) { const piv = new T.Group(); piv.position.set(s * 0.82, 0.5, -0.35); b.add(piv);
        const wg = new T.Mesh(new T.ExtrudeGeometry(ws, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), paint); wg.rotation.x = -Math.PI / 2; wg.scale.x = s; wg.castShadow = true; piv.add(wg);
        const edge = new T.Mesh(new T.BoxGeometry(3.3, 0.03, 0.05), chrome); edge.position.set(s * 1.65, 0.05, 0.12); edge.rotation.y = s * 0.27; piv.add(edge);
        const tip = new T.Mesh(new T.BoxGeometry(0.05, 0.5, 0.7), black); tip.position.set(s * 3.3, 0.22, 0.65); piv.add(tip);
        const nav = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), s > 0 ? green : red); nav.position.set(s * 3.32, 0.48, 0.65); piv.add(nav);
        J.wings.push({ piv, s }); } } catch (e) { }
    // ---- active rear wing: flush with the deck at speed, raised when slower, airbrake when braking ----
    try { const z0 = -L2 + 0.34, dy = SS.topAt(z0, 0) - 0.01;
      const rw = new T.Group(); rw.position.set(0, dy, z0); b.add(rw); const legs = [];
      for (const sx of [1, -1]) { const st = new T.Mesh(new T.BoxGeometry(0.035, 0.24, 0.1), carbon); st.position.set(sx * 0.42, 0.12, 0); rw.add(st); legs.push(st); }
      const plane = new T.Group(); plane.position.set(0, 0.25, 0); rw.add(plane);
      const ap = new T.Mesh(new T.BoxGeometry(1.5, 0.035, 0.34), paint); plane.add(ap); const ub = new T.Mesh(new T.BoxGeometry(1.48, 0.012, 0.32), carbon); ub.position.y = -0.022; plane.add(ub);
      J.rwing = { g: rw, legs, plane }; } catch (e) { }
    // ---- tall swept tail fin that rises out of the engine cover ----
    try { const zf = -1.38, fy = SS.topAt(zf, 0); const fp = new T.Group(); fp.position.set(0, fy - 0.02, zf); b.add(fp); const fs = new T.Shape(); fs.moveTo(0, 0); fs.lineTo(1.0, 0); fs.lineTo(0.5, 0.95); fs.lineTo(0.15, 0.95); fs.closePath();
      const f = new T.Mesh(new T.ExtrudeGeometry(fs, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), paint); f.geometry.translate(-1.0, 0, -0.03); f.rotation.y = -Math.PI / 2; f.castShadow = true; fp.add(f);
      const cap = new T.Mesh(new T.BoxGeometry(0.07, 0.05, 0.36), black); cap.position.set(0, 0.96, -0.68); fp.add(cap); const strobe = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff })); strobe.position.set(0, 1.0, -0.85); fp.add(strobe); J.strobe = strobe;
      J.fin = fp; } catch (e) { }
    try { for (const s of [1, -1]) { const cp = new T.Group(); cp.position.set(s * 0.86, 0.5, L2 - 0.75); b.add(cp); const cn = new T.Mesh(new T.BoxGeometry(0.6, 0.03, 0.3), carbon); cn.position.x = s * 0.3; cp.add(cn); J.canards.push({ cp, s }); } } catch (e) { }
    try { J.vapor = new T.Mesh(new T.ConeGeometry(2.6, 5, 28, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); J.vapor.rotation.x = Math.PI / 2; J.vapor.position.set(0, 0.6, -0.6); J.vapor.visible = false; b.add(J.vapor); } catch (e) { J.vapor = { visible: false, material: {}, scale: { setScalar() { } } }; }
    // ---- signature underglow: an ice-blue pool of light under the car + LED strips along the sills ----
    try { const uc = document.createElement('canvas'); uc.width = 128; uc.height = 256; const x = uc.getContext('2d'); if (x) { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); x.filter = 'blur(14px)'; x.fillStyle = '#fff'; x.fillRect(26, 30, 76, 196); x.filter = 'none'; const g = x.createRadialGradient(64, 128, 10, 64, 128, 130); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 256); }
      const um = new T.MeshBasicMaterial({ map: new T.CanvasTexture(uc), color: 0x38c8ff, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false });
      const ug = new T.Mesh(new T.PlaneGeometry(W * 1.55, L * 1.3), um); ug.rotation.x = -Math.PI / 2; ug.position.y = 0.035; ug.renderOrder = 1; (m.root || b).add(ug);
      const sm = new T.MeshBasicMaterial({ color: 0x7fe0ff }); for (const s of [1, -1]) add(new T.BoxGeometry(0.018, 0.012, 2.1), sm, s * 0.92, 0.1, 0);
      add(new T.BoxGeometry(1.1, 0.012, 0.018), sm, 0, 0.1, L2 - 0.3); J.under = { m: um, strip: sm }; } catch (e) { }
    // ---- soft contact shadow ----
    try { const sc = document.createElement('canvas'); sc.width = sc.height = 64; const x = sc.getContext('2d'); if (x) { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.6, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
      const sh = new T.Mesh(new T.PlaneGeometry(W * 1.3, L * 1.15), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; sh.renderOrder = -1; (m.root || b).add(sh); J.shadow = sh; } catch (e) { }
    this.pose(J, 0);
  },
  /* ---------- afterburners: layered flame cones, a white-hot core, glowing nozzle and shock diamonds ---------- */
  flameTex() {
    if (this._ftex) return this._ftex; const T = THREE, c = document.createElement('canvas'); c.width = 16; c.height = 128; const x = c.getContext && c.getContext('2d');
    if (x) { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(0.85, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 16, 128); }
    return (this._ftex = new T.CanvasTexture(c));
  },
  dotTex() {
    if (this._dtex) return this._dtex; const T = THREE, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext && c.getContext('2d');
    if (x) { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
    return (this._dtex = new T.CanvasTexture(c));
  },
  makeBurner(T, parent, x, y, z) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g); g.visible = false; const tex = this.flameTex(), dot = this.dotTex();
    const cone = (r, col, op) => { const geo = new T.ConeGeometry(r, 1, 18, 1, true); geo.translate(0, 0.5, 0); const o = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); o.rotation.x = -Math.PI / 2; g.add(o); return o; };
    const outer = cone(0.15, 0xff5a2a, 0.5), mid = cone(0.105, 0xffa040, 0.7), core = cone(0.06, 0xfff4d8, 0.95);
    const glowM = new T.SpriteMaterial({ map: dot, color: 0xff8a3a, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }), noz = new T.Sprite(glowM); noz.scale.set(0.55, 0.55, 1); g.add(noz);
    const dia = []; for (let i = 0; i < 5; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: dot, color: 0xffe2a8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); g.add(sp); dia.push(sp); }
    return { g, outer, mid, core, noz, dia, t: Math.random() * 10 };
  },
  burn(B, p, ab, dt) {
    B.t += dt; const on = p > 0.04; B.g.visible = on; if (!on) return; const f = 0.88 + Math.random() * 0.24, k = ab ? 1 : 0;
    const len = ab ? 2.4 + p * 1.2 : 0.35 + p * 1.1, wide = ab ? 1.35 : 1;
    B.outer.scale.set(wide * f, len * f, wide * f); B.mid.scale.set(wide, len * 0.72 * f, wide); B.core.scale.set(1, len * (ab ? 0.42 : 0.3) * (0.9 + Math.random() * 0.2), 1);
    B.outer.material.color.setHex(ab ? 0xff4a6a : 0x3a7cff); B.outer.material.opacity = ab ? 0.55 : 0.35 * p + 0.1;   // pink/purple fringe with burner, blue when dry
    B.mid.material.color.setHex(ab ? 0xffa040 : 0x6ab0ff); B.mid.material.opacity = ab ? 0.75 : 0.3 * p + 0.1;
    B.core.material.opacity = ab ? 0.95 : 0.45 * p + 0.2;
    B.noz.material.color.setHex(ab ? 0xffb060 : 0xff7040); B.noz.material.opacity = 0.35 + p * 0.5 + k * 0.2; const ns = 0.45 + p * 0.25 + k * 0.25; B.noz.scale.set(ns, ns, 1);
    for (let i = 0; i < B.dia.length; i++) { const d = B.dia[i], zz = -(0.32 + i * 0.36) * (0.85 + p * 0.25); d.position.set(0, 0, zz); const sz = (0.2 - i * 0.025) * (0.9 + Math.random() * 0.2); d.scale.set(sz, sz, 1);
      d.material.opacity = ab ? (0.95 - i * 0.16) * (0.8 + Math.random() * 0.3) : 0; }
  },
  /* ---------- V16 growl: a sub-bass layer under the game's engine synth + hybrid e-motor whine ---------- */
  v16(on, load, speed) {
    const S = typeof Sound !== 'undefined' ? Sound : null, x = S && S.ctx; if (!x || !S.master) return;
    try {
      if (!this.au) { const o1 = x.createOscillator(), o2 = x.createOscillator(), lp = x.createBiquadFilter(), sh = x.createWaveShaper(), g = x.createGain(), el = x.createOscillator(), eg = x.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.Q.value = 2.2; lp.frequency.value = 150;
        const n = 512, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const v = i / n * 2 - 1; cu[i] = Math.tanh(v * 2.4); } sh.curve = cu;
        g.gain.value = 0; o1.connect(lp); o2.connect(lp); lp.connect(sh); sh.connect(g); g.connect(S.master); el.type = 'sine'; eg.gain.value = 0; el.connect(eg); eg.connect(S.master); o1.start(); o2.start(); el.start();
        this.au = { o1, o2, lp, g, el, eg }; }
      const A = this.au, t = x.currentTime, rpm = (S.engine && S.engine.rpm) || 800, fire = rpm / 60 * 8;   // 16 cylinders = 8 firings per crank turn
      A.o1.frequency.setTargetAtTime(fire * 0.5, t, 0.04); A.o2.frequency.setTargetAtTime(fire * 0.25 * 1.003, t, 0.04);
      A.lp.frequency.setTargetAtTime(110 + load * 260 + rpm * 0.025, t, 0.06);
      A.g.gain.setTargetAtTime(on ? 0.05 + load * 0.13 : 0, t, on ? 0.08 : 0.25);
      A.el.frequency.setTargetAtTime(240 + speed * 22, t, 0.1); A.eg.gain.setTargetAtTime(on ? Math.min(0.022, speed * 0.0004) * (0.4 + load) : 0, t, 0.2);
    } catch (e) { }
  },
  presence(c, s, dt) {
    if (s.air) { this.v16(false, 0, 0); return; }
    const thr = Math.max(0, c.throttle || 0), sp = c.speed || 0; this.v16(!c.exploded, thr, sp);
    try { const b = c.body, t = G.t || 0, idle = clamp(1 - sp / 8, 0, 1);
      b.rotation.z += Math.sin(t * 53) * 0.0012 * idle * (1 + thr * 3);                     // the V16 rocking the chassis at idle / when revved
      b.rotation.x -= thr * 0.03 * clamp(1 - sp / 40, 0, 1);                                // squat under hard launch
      if (thr > 0.9 && sp < 14) G.shake = Math.max(G.shake || 0, 0.1 + (14 - sp) * 0.006);  // launch rumble
    } catch (e) { }
  },
  pose(J, k) {   // 0 = road (wings folded), 1 = flight
    for (const w of J.wings) { w.piv.visible = k > 0.03; w.piv.rotation.y = w.s * lerp(1.45, 0.08, k); w.piv.rotation.z = w.s * lerp(0.0, -0.04, k); w.piv.scale.set(lerp(0.15, 1, Math.min(1, k * 1.4)), 1, 1); }   // stowed inside the body, slide out
    // order: spoiler folds + sinks first (k 0 -> 0.45), THEN the fin rises (k 0.5 -> 1), so they never clip
    if (J.rwing) { const R = J.rwing, rk = clamp(k / 0.45, 0, 1), e0 = rk * rk * (3 - 2 * rk), e = Math.max(e0, J.flush || 0); R.plane.position.y = lerp(0.25, 0.012, e); R.plane.rotation.x = -(J.abrake || 0) * (1 - e0) * 0.75; for (const l of R.legs) { l.scale.y = Math.max(0.05, 1 - e); l.position.y = 0.12 * (1 - e); l.visible = e < 0.95; }
      R.g.visible = rk < 0.98; }   // (stays visible as a flush panel when it's only stowed for speed)
    if (J.fin) { const fk = clamp((k - 0.5) / 0.5, 0, 1), e = fk * fk * (3 - 2 * fk); J.fin.scale.set(1, Math.max(0.02, e), 1); J.fin.visible = fk > 0.01; }   // grows up out of the deck
    for (const c of J.canards) { c.cp.visible = k > 0.03; c.cp.rotation.y = c.s * lerp(1.4, 0, k); }
  },
  // ---------- state ----------
  st: null,
  /* ---------- the flight stick ----------
     A virtual joystick: keys push the stick smoothly (tap = small nudge, hold = full deflection) and it springs back
     to centre when you let go, like a real sprung stick. A connected gamepad drives it directly. */
  pad() {
    try { const gs = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of gs || []) { if (!g || !g.connected) continue;
      const dz = v => Math.abs(v || 0) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88, b = i => g.buttons[i] ? (g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0)) : 0;
      return { r: dz(g.axes[0]), p: dz(g.axes[1]), y: dz(g.axes[2]) + b(5) - b(4), up: b(7), dn: b(6), ab: b(0) > 0.5 || b(7) > 0.97 }; } } catch (e) { }
    return null;
  },
  stick(s, dt) {
    const K = Input, k = n => K.down(n) ? 1 : 0, pad = this.pad();
    const tp = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'), tr = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), ty = k('KeyC') - k('KeyZ');
    const mv = (cur, tgt, rate) => { const back = tgt === 0 || Math.sign(tgt) !== Math.sign(cur); const rr = back ? rate * 3.5 : rate; return cur + clamp(tgt - cur, -dt * rr, dt * rr); };
    s.sx = mv(s.sx || 0, clamp(tr, -1, 1), 2.6); s.sy = mv(s.sy || 0, clamp(tp, -1, 1), 2.2); s.sz = mv(s.sz || 0, clamp(ty, -1, 1), 3);
    let r = s.sx, p = s.sy, y = s.sz;
    if (pad) { if (Math.abs(pad.r) > Math.abs(r)) r = pad.r; if (Math.abs(pad.p) > Math.abs(p)) p = pad.p; if (Math.abs(pad.y) > Math.abs(y)) y = clamp(pad.y, -1, 1); }
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v), 1.4);   // soft centre for fine aiming
    // throttle: Shift or R = more, F = less (no Ctrl: Ctrl+W would close the browser tab!), mouse wheel nudges 10%, gamepad triggers
    const up = k('ShiftLeft') + k('ShiftRight') + k('KeyR') > 0 || (pad && pad.up > 0.1), dn = k('KeyF') > 0 || (pad && pad.dn > 0.1), wh = K.mouse.wheel || 0;
    if (wh) s.thr = clamp(s.thr - Math.sign(wh) * 0.1, 0, 1);
    if (up) s.thr = Math.min(1, s.thr + dt * 0.5 * (pad && pad.up > 0.1 ? pad.up : 1)); if (dn) s.thr = Math.max(0, s.thr - dt * 0.7 * (pad && pad.dn > 0.1 ? pad.dn : 1));
    this.stickHud(r, p, y, s.thr);
    return { p: curve(p), r: curve(r), y };
  },
  stickHud(r, p, y, thr) {
    let el = document.getElementById('jetStick');
    if (!el) { el = document.createElement('div'); el.id = 'jetStick'; el.style.cssText = 'position:fixed;right:24px;bottom:196px;width:150px;height:118px;z-index:30;pointer-events:none;font:700 10px Arial,sans-serif;color:#9fe3ff';
      el.innerHTML = '<div style="position:absolute;left:0;top:0;width:96px;height:96px;border:2px solid rgba(143,220,255,.55);border-radius:50%;background:radial-gradient(circle,rgba(0,40,70,.45),rgba(0,20,40,.25))"><div style="position:absolute;left:47px;top:6px;width:2px;height:84px;background:rgba(143,220,255,.25)"></div><div style="position:absolute;top:47px;left:6px;height:2px;width:84px;background:rgba(143,220,255,.25)"></div><div id="jsKnob" style="position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#e8f8ff,#3aa8e8 60%,#0b4f80);box-shadow:0 0 10px rgba(0,180,255,.8)"></div></div>'
        + '<div style="position:absolute;left:112px;top:0;width:14px;height:96px;border:2px solid rgba(143,220,255,.55);border-radius:4px;background:rgba(0,20,40,.3)"><div id="jsThr" style="position:absolute;left:0;bottom:0;width:100%;background:linear-gradient(#ffb060,#3aa8e8)"></div></div>'
        + '<div style="position:absolute;left:0;top:102px;width:96px;height:8px;border:1px solid rgba(143,220,255,.45);border-radius:4px"><div id="jsRud" style="position:absolute;top:0;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:#9fe3ff"></div></div>'
        + '<div style="position:absolute;left:108px;top:100px">THR</div>'; document.body.appendChild(el); }
    el.style.display = 'block'; const kn = document.getElementById('jsKnob'), th = document.getElementById('jsThr'), ru = document.getElementById('jsRud');
    if (kn) { kn.style.left = (48 + r * 38) + 'px'; kn.style.top = (48 + p * 38) + 'px'; } if (th) th.style.height = Math.round(thr * 100) + '%'; if (ru) ru.style.left = (48 + y * 44) + 'px';
  },
  state(c) { return c.jetSt || (c.jetSt = { k: 0, wings: false, air: false, pitch: 0, roll: 0, yaw: 0, v: 0, thr: 0, mach1: false, boomT: 0 }); },
  hud(on) { const h = $('flighthud'); if (h) h.style.display = on ? 'block' : 'none'; let m = document.getElementById('jetMach'); if (!m && on) { m = document.createElement('div'); m.id = 'jetMach'; m.style.cssText = 'position:fixed;right:24px;bottom:150px;font:900 26px Arial Black,sans-serif;color:#9fe3ff;text-shadow:0 0 10px rgba(0,180,255,.7);z-index:30;pointer-events:none'; document.body.appendChild(m); } if (m) m.style.display = on ? 'block' : 'none'; if (!on) { const js = document.getElementById('jetStick'); if (js) js.style.display = 'none'; } return m; },
  frame(dt) {   // runs every frame after the camera
    const c = this.car(); if (!c) { this._airNow = false; this.v16(false, 0, 0); } if (!c) { if (this._last) { const s = this.state(this._last); if (s.air) this.crash(this._last, true); this.hud(false); this._last = null; } return; }
    this._last = c; const s = this.state(c), K = Input, J = c.body && c.body.userData.jet; this._airNow = !!s.air; if (!J) return;
    if (K.hit('KeyX') && !s.air) { s.wings = !s.wings; try { Sound.tone(s.wings ? 300 : 200, 0.35, 0.08, 'sawtooth', 0.4); } catch (e) { } HUD.toast(s.wings ? 'Wings out ✈ — get above 145 km/h, then pull back (S or ↓) to take off' : 'Wings folded — road mode'); }
    { const brake = !s.air && c.throttle < -0.1 && c.speed > 15, flushT = (!s.air && (c.speed > 55 || c.speed < 8) && !brake) ? 1 : 0;   // like the real hypercar: wing flush at top speed, up when slower, airbrake when braking
      J.flush = lerp(J.flush || 0, flushT, Math.min(1, dt * 3)); J.abrake = lerp(J.abrake || 0, brake ? 1 : 0, Math.min(1, dt * 6)); if (brake) J.flush = Math.min(J.flush, 0.0); }
    s.k = lerp(s.k, s.wings || s.air ? 1 : 0, Math.min(1, dt * 2.5)); this.pose(J, s.k); if (J.shadow) J.shadow.visible = !s.air;
    const flameOn = s.air ? s.thr > 0.05 : (c.throttle > 0.6 && c.speed > 30); const pad = this.pad(), ab = s.air && (K.down('Space') || !!(pad && pad.ab));
    J.flames.forEach((f, i) => { f.visible = flameOn; if (flameOn) { const p = (s.air ? s.thr : 0.5) * (ab ? 1.7 : 1); f.scale.set(1, (0.4 + p) * (0.85 + Math.random() * 0.3), 1); } });
    { const pw = s.air ? s.thr : (c.throttle > 0.6 && c.speed > 30 ? 0.35 : 0); for (const bn of J.burners || []) this.burn(bn, pw, ab, dt); }
    if (J.under) { const night = (typeof World !== 'undefined' && World.dayAmt != null) ? 1 - World.dayAmt : 0.5; J.under.m.opacity = s.air ? 0 : (0.5 + night * 0.4) * (0.9 + 0.1 * Math.sin((G.t || 0) * 2.2)); }
    this.presence(c, s, dt);
    if (!s.air) {
      this.hud(false);
      // take-off: wings out (X) first, then get fast and pull back. With the wings folded, S is just the brake.
      const hv = Math.hypot(c.vx || 0, c.vz || 0), fwd = (c.vx || 0) * Math.sin(c.h) + (c.vz || 0) * Math.cos(c.h), pulling = s.wings && (K.down('ArrowDown') || K.down('KeyS') || (pad && pad.p > 0.5));
      if (hv > 40 && fwd > 30 && !s.wings && (K.down('ArrowDown') || K.down('KeyS')) && !s._wingTip) { s._wingTip = true; try { HUD.toast('Braking. To take off, press X for wings first, then pull back (S).'); } catch (e) { } }
      s.pull = (hv > 40 && fwd > 30 && pulling) ? (s.pull || 0) + dt : 0;
      if (hv > 40 && fwd > 30 && s.wings && !s.v1) { s.v1 = true; try { HUD.toast('Take-off speed! Pull back (S or ↓) to fly'); Sound.tone(900, 0.12, 0.08, 'sine'); } catch (e) { } } if (hv < 30) s.v1 = false;
      if (s.pull > 0.2 && c.y <= World.groundY(c.x, c.z) + 1.2) { s.pull = 0; s.k = Math.max(s.k, 0.6); this.takeoff(c, s); }
      return;
    }
    this.fly(c, s, J, dt, ab);
  },
  /* ---------- flight: a proper (light) aerodynamic model ----------
     The car has a real 3D velocity and orientation. Thrust pushes along the nose, drag slows you, the wings make lift
     that depends on speed and angle of attack, gravity pulls you down. You steer by rotating the plane about its own axes:
     mouse up/down = pitch, mouse left/right = roll, A/D = rudder. Bank and pull to turn, like a real jet. */
  takeoff(c, s) {
    const T = JM; s.air = true; this.cq = null; this._fpWas = !!G.fp; G.fp = false; try { if (c.interior) c.interior.visible = false; } catch (e) { } s.thr = Math.max(0.7, c.throttle); s.pr = s.rr = s.yr = 0; s.mach1 = false;
    s.q = new T.Quaternion().setFromEuler(new T.Euler(-0.12, c.h, 0, 'YXZ')); s.thr = Math.max(s.thr, 0.9);
    s.V = new T.Vector3(c.vx, 3.5, c.vz); c.kinematic = true; c.y = World.groundY(c.x, c.z) + 0.25;
    HUD.toast('Airborne! Stick: S pull up · W push down · A/D roll · Z/C rudder · Shift/R throttle up · F down · Space afterburner'); s.sx = s.sy = s.sz = 0; try { Sound.pass(); } catch (e) { }
  },
  fly(c, s, J, dt, ab) {
    this._dt = dt; const T = JM, K = Input, P = G.player; dt = Math.min(dt, 0.05); if (!s.q || !s.V) { this.takeoff(c, s); }
    const st = this.stick(s, dt);
    s.pr = s.pr || 0; s.rr = s.rr || 0; s.yr = s.yr || 0; if (!Number.isFinite(s.thr)) s.thr = 0.7;
    const fwd = new T.Vector3(0, 0, 1).applyQuaternion(s.q), up = new T.Vector3(0, 1, 0).applyQuaternion(s.q), right = new T.Vector3(1, 0, 0).applyQuaternion(s.q);
    const V = s.V, v = Math.max(0.01, V.length()), Vn = V.clone().divideScalar(v);
    const aoa = Math.atan2(-V.dot(up), Math.max(0.01, V.dot(fwd)));                        // angle of attack
    const inP = st.p, inR = st.r, inY = st.y;   // flight stick (keyboard / gamepad)
    // ---- the air: density thins with height, the speed of sound drops with temperature ----
    const alt = Math.max(0, c.y), rho = Math.exp(-alt / 9000), a0 = Math.max(295, 340.3 - 0.0041 * alt), M = v / a0;
    const kq = 0.0042 * rho * v * v;                                                         // dynamic pressure x wing area / mass  (m/s^2 per unit coefficient)
    const auth = clamp(kq / 22, 0.06, 1);                                                    // control surfaces need airflow to bite
    const beta = Math.asin(clamp(V.dot(right) / v, -1, 1));                                  // sideslip
    const hAGL = Math.max(0, c.y - World.groundY(c.x, c.z)), hb = hAGL / 8.7, phi = (16 * hb * hb) / (1 + 16 * hb * hb);   // ground effect (span ~8.7 m)
    const flap = clamp((95 - v) / 30, 0, 1);                                                 // auto slats/flaps at low speed
    // ---- lift curve: steeper towards Mach 0.9 (compressibility), flatter when supersonic, smooth stall + flat-plate post-stall ----
    const CLa = M < 0.9 ? 4.4 * (1 + 0.4 * Math.pow(M / 0.9, 2)) : M < 1 ? 6.16 : 6.16 / (1 + 1.5 * (M - 1));
    const stallA = 0.29 + 0.05 * flap, CL0 = 0.04 + 0.3 * flap; let CL, post = 0;
    if (Math.abs(aoa) < stallA) CL = CL0 + CLa * aoa;
    else { post = clamp((Math.abs(aoa) - stallA) / 0.15, 0, 1); const e = post * post * (3 - 2 * post); CL = lerp(CL0 + CLa * stallA * Math.sign(aoa), 1.1 * Math.sin(2 * aoa), e); }
    s.stall = Math.abs(aoa) > stallA && v > 15;
    const lift = kq * CL * (1 + 0.12 * (1 - phi));
    // ---- drag: parasite + flaps + transonic wave drag + induced (less in ground effect) + post-stall ----
    const CDw = M < 0.8 ? 0 : M < 1 ? 0.02 * Math.pow((M - 0.8) / 0.2, 2) : M < 1.1 ? 0.02 : Math.max(0.011, 0.02 - (M - 1.1) * 0.03);
    const CD = 0.0167 + 0.025 * flap + CDw + 0.07 * phi * CL * CL + (post ? 1.0 * Math.pow(Math.sin(aoa), 2) * post : 0);
    const drag = kq * CD;
    // ---- engines: more thrust with ram air at speed, less in thin air; afterburner roughly doubles it ----
    const thrust = s.thr * (ab ? 17 : 7.5) * (1 + 0.35 * Math.min(M, 1.6)) * (0.5 + 0.5 * rho);
    // ---- fly-by-wire: the stick asks for a pitch rate; an AoA + G limiter keeps you out of the stall and under 9 G ----
    const gNow = lift / 9.8; let pc = inP * 1.0 * auth;
    if (pc > 0) pc *= clamp((stallA - 0.015 - aoa) / 0.08, 0, 1) * clamp((8.3 - gNow) / 1.8, 0, 1);
    else if (pc < 0) pc *= clamp((aoa + 0.18) / 0.08, 0, 1) * clamp((gNow + 3) / 1.5, 0, 1);
    s.pr = lerp(s.pr, pc, Math.min(1, dt * 6)); s.rr = lerp(s.rr, inR * 2.6 * Math.max(0.15, auth), Math.min(1, dt * 5)); s.yr = lerp(s.yr, inY * 0.4 * auth, Math.min(1, dt * 4));
    const dq = new T.Quaternion().setFromEuler(new T.Euler(-s.pr * dt, -s.yr * dt, s.rr * dt, 'XYZ')); s.q.multiply(dq).normalize();
    if (Math.abs(inR) < 0.05) { const e0 = new T.Euler().setFromQuaternion(s.q, 'YXZ'); if (Math.abs(e0.z) > 0.01 && Math.abs(e0.z) < 1.4) { const lv = new T.Quaternion().setFromEuler(new T.Euler(0, 0, -e0.z * Math.min(1, dt * 0.25 * auth), 'XYZ')); s.q.multiply(lv).normalize(); } }   // dihedral: rolls gently back to wings-level
    if (s.stall) { s.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, (Math.random() - 0.5) * dt * (2 + 6 * post), 'XYZ'))).normalize(); G.shake = Math.max(G.shake || 0, 0.25 + post * 0.5); }   // buffet + a wing drops
    s.g = Math.round(gNow * 10) / 10; s.aoa = aoa; s.M = M;
    const liftDir = up.clone().sub(Vn.clone().multiplyScalar(up.dot(Vn))).normalize();
    const acc = new T.Vector3().addScaledVector(fwd, thrust).addScaledVector(Vn, -drag).addScaledVector(liftDir, lift).add(new T.Vector3(0, -9.8, 0));
    V.addScaledVector(acc, dt);
    { const vs = V.dot(right), lam = 0.0042 * rho * 1.4 * v; V.addScaledVector(right, -vs * (1 - Math.exp(-lam * dt))); }   // fuselage + fin side force (weak when slow)
    const vel = V.length(); if (vel > 640) V.multiplyScalar(640 / vel);
    // stability: the nose weathervanes into the airflow and settles at the AoA that holds 1 G (stronger the faster you go)
    if (v > 25) { const trim = clamp((9.8 * Math.max(0, up.y) / Math.max(1, kq) - CL0) / CLa, -0.05, stallA - 0.04), tgt = Vn.clone().multiplyScalar(Math.cos(trim)).addScaledVector(liftDir, Math.sin(trim)).normalize();
      if (Math.abs(inP) < 0.05 && up.y > 0.7) { const gam = Math.asin(clamp(Vn.y, -1, 1)); if (Math.abs(gam) < 0.4) tgt.addScaledVector(liftDir, -gam * 0.3).normalize(); }   // hands-off: gently eases a shallow climb/dive back to level
      const want = new T.Quaternion().setFromUnitVectors(fwd, tgt); const w = new T.Quaternion().slerp(want, Math.min(1, dt * (Math.abs(inP) > 0.05 ? 0.25 : 0.9) * auth)); s.q.premultiply(w).normalize(); }
    c.x += V.x * dt; c.y += V.y * dt; c.z += V.z * dt; if (c.y > 9000) { c.y = 9000; V.y = Math.min(0, V.y); }
    // ground, water, buildings
    const gy = World.groundY(c.x, c.z);
    if (c.y <= gy + 0.05) { const e = new T.Euler().setFromQuaternion(s.q, 'YXZ'), pitch = -e.x, roll = -e.z;
      if (World.inWater(c.x, c.z)) return this.crash(c);
      // touchdown: forgiving. A normal landing is free, a hard one costs damage, only a real smash wrecks it
      const sink = Math.max(0, -V.y), ar = Math.abs(roll);
      if (sink < 26 && ar < 1.25 && pitch > -0.75 && pitch < 0.9) {
        const dmg = Math.max(0, sink - 9) * 260 + Math.max(0, ar - 0.6) * 4500 + Math.max(0, -0.35 - pitch) * 6000 + Math.max(0, pitch - 0.6) * 3000;
        this.land(c, s, gy, e.y);
        if (dmg > 0) { try { c.damage(dmg, 'crash'); } catch (e3) { } G.shake = Math.max(G.shake || 0, 0.6 + dmg / 3000); try { Sound.burst && Sound.burst(0.3, 900, 1, 0.6, 'lowpass', c.x, 1, c.z); Effects.sparks && Effects.sparks(c.x, gy + 0.3, c.z, 20); } catch (e4) { }
          try { HUD.toast(dmg > 2500 ? 'HARD landing! The Stratos took a beating.' : 'Bit of a hard landing.'); } catch (e5) { } }
        return; }
      return this.crash(c); }
    const M8 = 8, inCity = c.x > -CITY.land + M8 && c.x < CITY.XL - M8 && Math.abs(c.z) < CITY.land - M8, r = (inCity && c.y - gy < 160) ? World.collideCircle(c.x, c.z, 2.2, c.y + 0.5) : { hit: false };   /* buildings only: the island-edge wall is for road cars, the Stratos flies straight over it */ if (r.hit && (Math.abs(r.x - c.x) > 0.01 || Math.abs(r.z - c.z) > 0.01)) return this.crash(c);
    // place the car exactly (don't rely on the road-car sync)
    const e2 = new T.Euler().setFromQuaternion(s.q, 'YXZ'); c.h = e2.y; c.vx = V.x; c.vz = V.z; c.vy = V.y; c.w = 0; s.v = vel; s.pitch = -e2.x; s.roll = -e2.z; s.yaw = e2.y;
    if (![c.x, c.y, c.z, s.q.x, s.q.w].every(Number.isFinite)) { c.x = P.x; c.z = P.z; c.y = World.groundY(c.x, c.z) + 50; s.q.set(0, 0, 0, 1); V.set(0, 0, 80); }
    try { if (c.mesh.parent !== G.scene) G.scene.add(c.mesh); c.mesh.visible = true; if (c.body) c.body.visible = true; c.mesh.quaternion.set(s.q.x, s.q.y, s.q.z, s.q.w); c.mesh.position.set(c.x, c.y, c.z); c.flipP = 0; c.flipR = 0; } catch (e) { }
    P.x = c.x; P.z = c.z; P.y = c.y; P.h = s.yaw;
    // sound barrier
    const mach = vel / a0, near = clamp(1 - Math.abs(mach - 1) / 0.08, 0, 1); J.vapor.visible = near > 0.02; J.vapor.material.opacity = near * 0.45 * (0.8 + Math.random() * 0.2); J.vapor.scale.setScalar(0.8 + near * 0.4);
    if (mach >= 1 && !s.mach1) { s.mach1 = true; this.boom(c); } if (mach < 0.97) s.mach1 = false;
    try { Sound.setEngine(true, 0.7 + s.thr * 1.1 + (ab ? 0.3 : 0), s.thr, { sound: 'turbine' }); Sound.setRoad(0); } catch (e) { }
    this.camera(c, s, mach);
    const m = this.hud(true), stalled = s.stall; try { $('fhSpd').textContent = Math.round(vel * 3.6); $('fhAlt').textContent = Math.round(c.y); $('fhThr').style.width = Math.round(s.thr * 100) + '%'; $('fhWarn').textContent = stalled ? 'STALL' : c.y - gy < 40 && V.y < -15 ? 'PULL UP' : ab ? 'AFTERBURNER' : ''; } catch (e) { }
    if (m) m.textContent = 'MACH ' + mach.toFixed(2) + '   ' + (s.g || 1).toFixed(1) + ' G   AoA ' + Math.round(aoa * 57.3) + '°';
    if (K.hit('KeyX')) HUD.toast('Land first to fold the wings.');
  },
  camera(c, s, mach) {   // locked chase camera behind the plane (its turning smoothed)
    const T = JM, C = G.camera, dt = Math.min(0.05, this._dt || 0.016), e = new T.Euler().setFromQuaternion(s.q, 'YXZ');
    const target = new T.Quaternion().setFromEuler(new T.Euler(e.x * 0.8, e.y, e.z * 0.4, 'YXZ'));
    if (!this.cq) this.cq = target.clone(); this.cq.slerp(target, 1 - Math.pow(0.015, dt));
    const back = new T.Vector3(0, 2.8, -12.5).applyQuaternion(this.cq), pos = new T.Vector3(c.x + back.x, c.y + 1.0 + back.y, c.z + back.z);
    const gy = World.groundY(pos.x, pos.z); if (pos.y < gy + 1) pos.y = gy + 1;
    C.position.set(pos.x, pos.y, pos.z); const look = new T.Vector3(0, 1.0, 14).applyQuaternion(this.cq), lup = new T.Vector3(0, 1, 0).applyQuaternion(this.cq); { const u = lup.lerp(new T.Vector3(0, 1, 0), 0.6).normalize(); C.up.set(u.x, u.y, u.z); } C.lookAt(c.x + look.x, c.y + look.y, c.z + look.z);
    const shake = clamp(1 - Math.abs(mach - 1) / 0.06, 0, 1) * 0.08; if (shake) { C.position.x += (Math.random() - 0.5) * shake; C.position.y += (Math.random() - 0.5) * shake; }
    const fov = 68 + clamp(s.v / 400, 0, 1) * 12; if (Math.abs(C.fov - fov) > 0.1) { C.fov = lerp(C.fov, fov, 0.1); C.updateProjectionMatrix(); }
    const ld = new THREE.Vector3(); C.getWorldDirection(ld); G.cam = { x: C.position.x, y: C.position.y, z: C.position.z, lx: ld.x, ly: ld.y, lz: ld.z, yaw: s.yaw };
    try { if (G.player && G.player.H) G.player.H.root.visible = false; } catch (e2) { }
  },
  boom(c) {
    try { HUD.banner('SOUND BARRIER BROKEN', 'MACH 1 · 1,235 km/h', '#9fe3ff'); } catch (e) { }
    try { const S = Sound, x = S.ctx, t = x.currentTime, src = x.createBufferSource(); src.buffer = S.noise; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.2); const g = x.createGain(); g.gain.setValueAtTime(1.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); src.connect(f); f.connect(g); g.connect(x.destination); src.start(t); src.stop(t + 1.6);
      const o = x.createOscillator(), og = x.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6); og.gain.setValueAtTime(0.8, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(og); og.connect(x.destination); o.start(t); o.stop(t + 0.85); } catch (e) { }
    G.shake = Math.max(G.shake || 0, 1.5);
    const T = THREE, ring = new T.Mesh(new T.TorusGeometry(1, 0.12, 6, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })), q = new T.Quaternion(); if (c.jetSt.q) q.set(c.jetSt.q.x, c.jetSt.q.y, c.jetSt.q.z, c.jetSt.q.w);
    ring.quaternion.copy(q); ring.position.set(c.x, c.y + 0.6, c.z); G.scene.add(ring); const t0 = performance.now(); const grow = () => { const k = (performance.now() - t0) / 900; ring.scale.setScalar(2 + k * 30); ring.material.opacity = Math.max(0, 0.8 - k); if (k < 1) requestAnimationFrame(grow); else G.scene.remove(ring); }; requestAnimationFrame(grow);
  },
  land(c, s, gy, yaw) {
    s.air = false; c.kinematic = false; c.y = gy; c.vy = 0; c.flipP = 0; c.flipR = 0; c.h = yaw; const hv = Math.hypot(s.V.x, s.V.z); c.vx = Math.sin(yaw) * hv; c.vz = Math.cos(yaw) * hv; s.q = null; s.V = null; c.sync();
    try { G.camera.up.set(0, 1, 0); } catch (e) { } if (this._fpWas) G.fp = true; this.hud(false); HUD.toast('Touchdown! Press X to fold the wings.'); try { Activities.addXP(80, 'jet landing'); } catch (e) { }
  },
  crash(c, silent) {
    const s = this.state(c); s.air = false; s.q = null; s.V = null; try { G.camera.up.set(0, 1, 0); } catch (e) { } c.kinematic = false; c.flipP = 0; c.flipR = 0; this.hud(false); c.y = Math.max(World.groundY(c.x, c.z), c.y);
    if (!silent) { try { c.explode('crash'); } catch (e) { } try { HUD.toast('The Stratos is wrecked.'); } catch (e) { } }
  }
};

/* ---------- the east coast runway: reclaimed land along the whole map ---------- */
const RW = {
  X0: CITY.XL - 3, X1: CITY.XL + 96, Z0: -1180, Z1: 690, CX: CITY.XL + 50, WIDTH: 60, ready: false,
  inside(x, z) { return x > this.X0 && x < this.X1 && z > this.Z0 && z < this.Z1; },
  build() {
    if (this.grp || !G.scene) return; const T = THREE, grp = this.grp = new T.Group(), Lz = this.Z1 - this.Z0, cz = (this.Z0 + this.Z1) / 2;
    // the landmass: concrete apron with grass shoulders and a sea wall
    const grass = new T.Mesh(new T.BoxGeometry(this.X1 - this.X0, 1.2, Lz), new T.MeshStandardMaterial({ color: 0x5e8a46, roughness: 1 })); grass.position.set((this.X0 + this.X1) / 2, -0.55, cz); grass.receiveShadow = true; grp.add(grass);
    const wall = new T.Mesh(new T.BoxGeometry(2.5, 3, Lz + 4), new T.MeshStandardMaterial({ color: 0x8b8f94, roughness: 0.95 })); wall.position.set(this.X1 + 1, -1.4, cz); grp.add(wall);
    for (const z of [this.Z0 - 1, this.Z1 + 1]) { const w2 = new T.Mesh(new T.BoxGeometry(this.X1 - this.X0 + 4, 3, 2.5), wall.material); w2.position.set((this.X0 + this.X1) / 2, -1.4, z); grp.add(w2); }
    // the runway surface with markings (one tile per 100 m)
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#2b2c2f'; g.fillRect(0, 0, 256, 512); for (let i = 0; i < 4000; i++) { const v = 34 + Math.random() * 24 | 0; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(Math.random() * 256, Math.random() * 512, 1, 1); }
    g.fillStyle = '#e9e9e2'; g.fillRect(4, 0, 4, 512); g.fillRect(248, 0, 4, 512); for (let y = 30; y < 512; y += 170) g.fillRect(124, y, 8, 100);
    for (const x of [44, 204]) for (let y = 220; y < 300; y += 1) { g.fillRect(x, 220, 8, 80); }
    const tex = new T.CanvasTexture(c); tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, Lz / 100); tex.anisotropy = 8;
    const rw = new T.Mesh(new T.PlaneGeometry(this.WIDTH, Lz), new T.MeshStandardMaterial({ map: tex, roughness: 0.9 })); rw.rotation.x = -Math.PI / 2; rw.position.set(this.CX, 0.06, cz); rw.receiveShadow = true; grp.add(rw);
    // threshold "piano keys" and runway numbers at both ends
    const th = document.createElement('canvas'); th.width = 512; th.height = 256; const t2 = th.getContext('2d'); t2.fillStyle = '#e9e9e2'; for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) t2.fillRect(14 + i * 41, 10, 26, 140); t2.font = '900 90px Arial'; t2.textAlign = 'center'; t2.fillText('36', 256, 245);
    const th2 = document.createElement('canvas'); th2.width = 512; th2.height = 256; const t3 = th2.getContext('2d'); t3.fillStyle = '#e9e9e2'; for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) t3.fillRect(14 + i * 41, 10, 26, 140); t3.font = '900 90px Arial'; t3.textAlign = 'center'; t3.fillText('18', 256, 245);
    const thM = (cv) => new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false });
    const a = new T.Mesh(new T.PlaneGeometry(this.WIDTH - 4, 30), thM(th)); a.rotation.x = -Math.PI / 2; a.position.set(this.CX, 0.08, this.Z0 + 22); grp.add(a);
    const b = new T.Mesh(new T.PlaneGeometry(this.WIDTH - 4, 30), thM(th2)); b.rotation.set(-Math.PI / 2, 0, Math.PI); b.position.set(this.CX, 0.08, this.Z1 - 22); grp.add(b);
    // edge lights every 30 m, green at the ends
    const pts = []; for (let z = this.Z0 + 6; z < this.Z1 - 4; z += 30) for (const s of [-1, 1]) pts.push([this.CX + s * (this.WIDTH / 2 + 1.5), z, z < this.Z0 + 40 || z > this.Z1 - 40]);
    const lm = new T.InstancedMesh(new T.SphereGeometry(0.22, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), pts.length), M = new T.Matrix4(), col = new T.Color();
    pts.forEach((p, i) => { M.makeTranslation(p[0], 0.35, p[1]); lm.setMatrixAt(i, M); lm.setColorAt(i, col.set(p[2] ? 0x40ff70 : 0xfff2c0)); }); lm.instanceMatrix.needsUpdate = true; lm.instanceColor.needsUpdate = true; grp.add(lm);
    // windsock + a sign
    const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 7, 8), new T.MeshStandardMaterial({ color: 0xdddddd })); pole.position.set(this.X1 - 8, 3.5, 0); grp.add(pole);
    const sock = new T.Mesh(new T.ConeGeometry(0.6, 3, 12, 1, true), new T.MeshStandardMaterial({ color: 0xff6a00, side: T.DoubleSide })); sock.rotation.z = Math.PI / 2; sock.position.set(this.X1 - 9.5, 6.6, 0); grp.add(sock);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const s2 = sc.getContext('2d'); s2.fillStyle = '#10243f'; s2.fillRect(0, 0, 512, 128); s2.fillStyle = '#ffd34d'; s2.font = '900 52px Arial Black'; s2.textAlign = 'center'; s2.fillText('EAST COAST STRIP', 256, 70); s2.fillStyle = '#fff'; s2.font = '600 24px Arial'; s2.fillText('1.8 km · open to all speed demons', 256, 108);
    const sg = new T.Mesh(new T.PlaneGeometry(9, 2.25), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), side: T.DoubleSide })); sg.position.set(this.X0 + 8, 3.6, 30); sg.rotation.y = Math.PI / 2; grp.add(sg);
    for (const z of [26, 34]) { const p2 = new T.Mesh(new T.BoxGeometry(0.15, 3.6, 0.15), new T.MeshStandardMaterial({ color: 0x333333 })); p2.position.set(this.X0 + 8, 1.8, z); grp.add(p2); }
    G.scene.add(grp); this.ready = true;
  }
};

(function () {
  // mesh extras for the Stratos
  try { if (typeof makeCarMesh === 'function') { const mk = makeCarMesh; makeCarMesh = function (def, color) { const m = mk.apply(this, arguments); try { if (def && def.jet) JetCar.dress(m, def, color); } catch (e) { console.warn('[Stratos]', e); } return m; }; } } catch (e) { }
  // runway ground, water and collision
  const gy = World.groundY.bind(World); World.groundY = function (x, z) { if (RW.ready && RW.inside(x, z) && x > CITY.XL - 1) return 0.05; return gy(x, z); };
  const iw = World.inWater.bind(World); World.inWater = function (x, z) { if (RW.ready && RW.inside(x, z)) return false; return iw(x, z); };
  const cc = World.collideCircle.bind(World); World.collideCircle = function (x, z, r, y, out) {
    if (RW.ready && x > CITY.XL - 2 && RW.inside(x, z)) { out = out || { x: 0, z: 0, hit: false, nx: 0, nz: 0 }; out.nx = 0; out.nz = 0; const nx2 = Math.min(x, RW.X1 - r), nz2 = clamp(z, RW.Z0 + r, RW.Z1 - r); if (nx2 < x) out.nx -= 1; if (nz2 > z) out.nz += 1; if (nz2 < z) out.nz -= 1; out.x = nx2; out.z = nz2; out.hit = nx2 !== x || nz2 !== z; return out; }
    return cc(x, z, r, y, out); };
  if (World.districtAt) { const da = World.districtAt.bind(World); World.districtAt = function (x, z) { if (RW.ready && x > CITY.XL && RW.inside(x, z)) return 'East Coast Strip'; return da(x, z); }; }
  // flying vehicles pass over the island's edge wall (the invisible barrier for road cars). Only hits that
  // still happen far above every building are treated as "the wall"; real buildings still stop you.
  World.collideCircle = (function (inner) { return function (x, z, r, y, out) { const res = inner(x, z, r, y, out); if (!World._skyFree || !res || !res.hit) return res;
    if (!(x < -CITY.land + 4 || x > CITY.XL - 4 || Math.abs(z) > CITY.land - 4)) return res;   // only out at the island's edge
    const hx = res.x, hz = res.z, hi = inner(x, z, r, 1e5, { x: 0, z: 0, hit: false, nx: 0, nz: 0 });
    if (hi && hi.hit && Math.abs(hi.x - hx) < 1e-6 && Math.abs(hi.z - hz) < 1e-6) { res.x = x; res.z = z; res.hit = false; res.nx = 0; res.nz = 0; } return res; }; })(World.collideCircle);
  try { if (typeof Hover !== 'undefined' && Hover.update && !Hover._skyWrap) { const hu = Hover.update; Hover._skyWrap = true; Hover.update = function () { World._skyFree = !!this.flying; try { return hu.apply(this, arguments); } finally { World._skyFree = false; } }; } } catch (e) { }
  // keep the flying Stratos out of ground-car and pedestrian collisions
  try { const vc = Vehicles.carCollisions.bind(Vehicles); Vehicles.carCollisions = function () { const c = JetCar._last, s = c && c.jetSt; if (c && s && s.air) { const i = this.list.indexOf(c); if (i >= 0) { this.list.splice(i, 1); try { vc(); } finally { this.list.splice(i, 0, c); } return; } } return vc(); };
    const pc = Vehicles.pedCollisions.bind(Vehicles); Vehicles.pedCollisions = function () { const c = JetCar._last, s = c && c.jetSt; if (c && s && s.air) { const i = this.list.indexOf(c); if (i >= 0) { this.list.splice(i, 1); try { pc(); } finally { this.list.splice(i, 0, c); } return; } } return pc(); }; } catch (e) { }
  // no bailing out mid-flight
  // while airborne, F is "throttle down" - so the game's own F (get out / enter plane) must not see the key press
  try { const hit0 = Input.hit.bind(Input); Input.hit = function (code) { if ((code === 'KeyF' || code === 'Enter') && JetCar._airNow) return false; return hit0(code); }; } catch (e) { }
  try { const ex = Player.exitCar.bind(Player); Player.exitCar = function () { const c = JetCar.car(); if (c && c.jetSt && c.jetSt.air) { HUD.toast('Land first!'); return; } return ex.apply(Player, arguments); }; } catch (e) { }
  try { const cs = CarSeq.start.bind(CarSeq); CarSeq.start = function (o) { const c = JetCar.car(); if (o && o.kind === 'exit' && o.actor === G.player && c && c.jetSt && c.jetSt.air) { HUD.toast('Land first!'); return null; } return cs(o); }; } catch (e) { }
  // per-frame: run right before the frame is drawn (after everything else), so nothing can move the camera or the car after us
  let lastT = performance.now();
  const world = () => { try { const C = G.camera, o = World.ocean; if (o && C) { o.position.x = Math.round(C.position.x / 20) * 20; o.position.z = Math.round(C.position.z / 20) * 20; }
    const c = JetCar._last, s = c && c.jetSt, f = G.scene && G.scene.fog; if (f) { if (s && s.air) { if (!JetCar._fog) JetCar._fog = { near: f.near, far: f.far }; const alt = Math.max(0, c.y); f.near = Math.min(1500, JetCar._fog.near + alt * 1.5); f.far = Math.min(2550, JetCar._fog.far + alt * 3); C.far = 9000; C.updateProjectionMatrix(); if (World.sky) World.sky.position.set(C.position.x, Math.max(0, C.position.y - 300), C.position.z); }
      else if (JetCar._fog) { f.near = JetCar._fog.near; f.far = JetCar._fog.far; JetCar._fog = null; C.far = 2600; C.updateProjectionMatrix(); } } } catch (e) { } };
  const runJet = (given) => { const n = performance.now(); let raw = Math.min(0.05, (n - lastT) / 1000); lastT = n; if (Number.isFinite(given) && given > 0) raw = Math.min(0.05, given); if (G.mode !== 'play' || G.paused || (typeof Cutscene !== 'undefined' && Cutscene.active)) return;
    try { JetCar.frame(raw * (G.timeScale || 1)); } catch (e) { JetCar._err = e.message + ' @ ' + String(e.stack || '').split('\n')[1]; if (!JetCar._w) { JetCar._w = 1; console.error('[Stratos]', e); try { HUD.toast('Stratos error: ' + e.message); } catch (x) { } } } };
  const hookGfx = () => { if (typeof Gfx !== 'undefined' && typeof Gfx.frame === 'function') { const f = Gfx.frame; Gfx.frame = function (rawDt) { runJet(rawDt); const r = f.apply(this, arguments); world(); return r; }; return true; } return false; };
  if (!hookGfx()) { const loop = () => { runJet(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  // admin console car list: the Stratos gets its own section, beyond the Mythic tier (the Skyline and the Halo)
  setInterval(() => { try { if (typeof Admin === 'undefined' || !Admin.unlocked) return; const btn = document.querySelector('.cars [data-car="stratos"], [data-car="stratos"]:not([data-ap-car])'); if (!btn || btn.dataset.top) return; btn.dataset.top = 1;
    const box = btn.parentNode, heads = Array.from(box.querySelectorAll('.cartier')), myth = heads.find(h => /mythic/i.test(h.textContent));
    const head = document.createElement('div'); head.className = 'cartier'; head.style.color = '#9fe3ff'; head.textContent = '✈ Jet car · beyond Mythic · fastest on land and in the sky';
    btn.style.borderLeft = '3px solid #9fe3ff'; btn.style.boxShadow = '0 0 12px rgba(111,208,255,.45)';
    const mythLast = myth && heads.indexOf(myth) === heads.length - 1;
    if (!myth || mythLast) { box.appendChild(head); box.appendChild(btn); }        // fastest tier is at the bottom: go after it
    else { box.insertBefore(head, myth); box.insertBefore(btn, myth); }          // fastest tier is at the top: go above it
  } catch (e) { } }, 300);
  const tryRW = () => { try { if (G.scene && World.builds && World.builds.length) { RW.build(); return true; } } catch (e) { console.warn('[Runway]', e); return true; } return false; };
  if (!tryRW()) { const iv = setInterval(() => { if (tryRW()) clearInterval(iv); }, 500); }
})();

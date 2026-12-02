'use strict';
/* ================= Characters, ragdolls, pedestrians ================= */
const Bus = { h: {}, on(e, f) { (this.h[e] = this.h[e] || []).push(f); }, emit(e, ...a) { (this.h[e] || []).forEach(f => { try { f(...a); } catch (err) { console.error(err); } }); } };
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const MatCache = {};
function lam(c) { const k = String(c); if (!MatCache[k]) MatCache[k] = new THREE.MeshLambertMaterial({ color: c, map: Tex.fabric() }); return MatCache[k]; }
function faceMats(skin, hair, age) {
  const k = 'face' + skin + hair + (age ? 'a' : ''); if (MatCache[k]) return MatCache[k];
  const sk = new THREE.MeshLambertMaterial({ color: skin, map: Tex.fabric() }), fm = new THREE.MeshLambertMaterial({ map: Tex.face(skin, hair, hair, age) });
  return (MatCache[k] = [sk, sk, sk, sk, fm, sk]);
}
function lookColors(look) {
  const skin = typeof look.skin === 'number' ? LOOK_OPTS.skin[look.skin] : look.skin;
  const hair = typeof look.hairColor === 'number' ? LOOK_OPTS.hairColor[look.hairColor] : look.hairColor;
  const top = look.topColor, t = look.top;
  const sleeve = (t === 4) ? skin : top;
  const fore = (t === 0 || t === 4) ? skin : top;
  return { skin, hair, top, sleeve, fore, pants: look.pants, shoes: look.shoes };
}

let HG = null;
function latheGeo(prof, n = 14, seg = 18) { // prof(t) -> radius, y from y0..y1 evenly spaced so UV v is proportional to height
  const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; const [r, y] = prof(t); pts.push(new THREE.Vector2(Math.max(0.0001, r), y)); }
  return new THREE.LatheGeometry(pts, seg, Math.PI);
}
const HEAD_H = 0.27;
function headR(t) { // chin (t=0) to crown (t=1)
  const y = t * HEAD_H;
  const r = t < 0.12 ? 0.03 + t / 0.12 * 0.035 : t < 0.38 ? 0.065 + (t - 0.12) / 0.26 * 0.035 : t < 0.8 ? 0.1 + Math.sin((t - 0.38) / 0.42 * Math.PI / 2) * 0.011 : 0.111 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.8) / 0.205, 2)));
  return [r, y];
}
function humanGeos() {
  if (HG) return HG; const T = THREE;
  const head = latheGeo(headR, 18, 24);
  const scalp = latheGeo(t => { const [r, y] = headR(0.55 + t * 0.45); return [r * 1.07 + 0.004, y + 0.004]; }, 10, 24);
  const scalpTop = latheGeo(t => { const [r, y] = headR(0.74 + t * 0.26); return [r * 1.08 + 0.005, y + 0.006]; }, 8, 24);
  const torso = latheGeo(t => { const y = t * 0.55; const r = t < 0.2 ? 0.155 + t * 0.05 : t < 0.68 ? 0.165 + Math.sin((t - 0.2) / 0.48 * Math.PI / 2) * 0.045 : t < 0.88 ? 0.21 - (t - 0.68) / 0.2 * 0.05 : 0.16 - (t - 0.88) / 0.12 * 0.1; return [r, y]; }, 16, 20);
  const pelvis = latheGeo(t => [0.15 + Math.sin(t * Math.PI) * 0.03, -0.11 + t * 0.21], 8, 18);
  const upperArm = latheGeo(t => [0.04 + Math.sin(t * Math.PI * 0.85 + 0.3) * 0.018 + t * 0.006, -0.3 + t * 0.3], 10, 12);
  const foreArm = latheGeo(t => [0.031 + Math.sin(t * Math.PI * 0.8) * 0.014 + t * 0.004, -0.27 + t * 0.27], 10, 12);
  const thigh = latheGeo(t => [0.062 + t * 0.022 + Math.sin(t * Math.PI) * 0.008, -0.46 + t * 0.46], 10, 14);
  const calf = latheGeo(t => [0.038 + Math.sin(Math.pow(t, 1.3) * Math.PI * 0.9) * 0.026 + t * 0.008, -0.42 + t * 0.42], 10, 14);
  const neck = latheGeo(t => [0.048 + (1 - t) * 0.008, t * 0.1], 4, 12);
  const band = (t0, t1, grow, phiS, phiL, n) => { const pts = []; for (let i = 0; i <= n; i++) { const [r, y] = headR(t0 + (t1 - t0) * i / n); pts.push(new T.Vector2(r * grow + 0.003, y)); } return new T.LatheGeometry(pts, 26, phiS, phiL); };
  const sideHair = band(0.44, 0.8, 1.035, 0.9, TAU - 1.8, 10);
  const beard = band(0.0, 0.43, 1.04, -1.65, 3.3, 10);
  const sph = new T.SphereGeometry(0.5, 18, 14), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 14), cap = new T.SphereGeometry(0.5, 18, 10, 0, TAU, 0, Math.PI * 0.55);
  const nose = new T.ConeGeometry(0.5, 1, 4); nose.rotateX(Math.PI / 2); nose.rotateZ(Math.PI / 4);
  const taper = new T.CylinderGeometry(0.5, 0.4, 1, 12);
  return (HG = { sideHair, beard, head, scalp, scalpTop, torso, pelvis, upperArm, foreArm, thigh, calf, neck, sph, cyl, cap, nose, taper, box: UNIT_BOX, hand: sph });
}
function skinMat(c) { const k = 'sk' + c; return MatCache[k] || (MatCache[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.58, metalness: 0 })); }
function clothMat(c, rough = 0.88) { const k = 'cl' + c + rough; return MatCache[k] || (MatCache[k] = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, map: Tex.fabric() })); }
function faceSphereMats(skin, hair, age, look) { const st = look && look.stubble ? 's' : '', sm = look && look.smile ? 'm' : '', ey = (look && look.eye) || ''; const k = 'fl' + skin + hair + (age ? 'a' : '') + st + sm + ey; return MatCache[k] || (MatCache[k] = new THREE.MeshStandardMaterial({ map: Tex.faceLathe(skin, hair, age, !!st, !!sm, ey), roughness: 0.6, metalness: 0 })); }
function hairMat(c) { const k = 'hr' + c; return MatCache[k] || (MatCache[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0, map: Tex.hairTex() })); }

function makeHuman(look) {
  const T = THREE, root = new T.Group(), Gm = humanGeos();
  const C = lookColors(look);
  const gi = look.girth || 1; const bw = ([0.9, 1, 1.18][look.build | 0] || 1) * gi, bd = ([0.92, 1, 1.25][look.build | 0] || 1) * gi * (gi > 1 ? 1.08 : 1);
  // accepts (parent, geo, mat, sx, sy, sz, x, y, z) or (parent, geo, sx, sy, sz, x, y, z, mat)
  const P = (p, geo, ...a) => { let mat, v; if (typeof a[0] !== 'number') { mat = a[0]; v = a.slice(1); } else { mat = a[6]; v = a; }
    const m = new T.Mesh(geo, mat); m.scale.set(v[0], v[1], v[2]); m.position.set(v[3], v[4], v[5]); m.castShadow = true; p.add(m); return m; };
  const SK = skinMat(C.skin), TOP = look.tweed ? (MatCache['tw' + C.top] || (MatCache['tw' + C.top] = new T.MeshStandardMaterial({ color: C.top, map: Tex.tweed(), roughness: 0.95 }))) : clothMat(C.top, look.top === 3 ? 0.65 : 0.88), PANTS = clothMat(C.pants), SHOE = clothMat(C.shoes, 0.5), HAIR = hairMat(C.hair), SHIRT = clothMat(look.shirtColor || '#f2f2f2', 0.7);
  const dark = clothMat('#161616', 0.6);
  // hips & legs
  const hips = new T.Group(); hips.position.y = 0.93; root.add(hips);
  P(hips, Gm.pelvis, PANTS, bw, 1, 0.78 * bd, 0, 0, 0);
  P(hips, Gm.cyl, 0.34 * bw, 0.045, 0.25 * bd, 0, 0.085, 0, look.soldier ? clothMat('#2f3520') : dark);   // belt
  P(hips, Gm.box, 0.05, 0.035, 0.02, 0, 0.085, 0.125 * bd, look.soldier ? dark : new T.MeshStandardMaterial({ color: 0xc9b26b, metalness: 0.9, roughness: 0.3 }));
  // torso
  const torso = new T.Group(); torso.position.y = 0.08; hips.add(torso);
  const sw = look.top === 4 ? 0.92 : 1;
  P(torso, Gm.torso, bw * sw, 1, 0.62 * bd, 0, 0, 0, look.top === 4 ? SK : TOP);
  if (look.top === 4) P(torso, Gm.torso, bw * 0.9, 0.8, 0.64 * bd, 0, 0, 0, TOP);       // tank top body
  if (gi > 1) P(torso, Gm.sph, 0.33 * bw, 0.26, 0.26 * bd, 0, 0.15, 0.03, TOP);
  const fz = 0.125 * bd; // chest front
  if (look.top === 1 || look.top === 3) {
    P(torso, Gm.box, 0.11, 0.3, 0.02, 0, 0.36, fz + 0.005, SHIRT);
    for (const s of [1, -1]) { const l = P(torso, Gm.box, 0.06, 0.3, 0.02, s * 0.07, 0.37, fz + 0.012, TOP); l.rotation.z = s * 0.28; l.rotation.x = -0.08; }
    P(torso, Gm.cyl, 0.11, 0.035, 0.1, 0, 0.53, 0.0, SHIRT); // collar
    if (look.top === 3) for (const y of [0.2, 0.28]) P(torso, Gm.sph, 0.018, 0.018, 0.01, 0.0, y, fz + 0.012, dark);
  }
  if (look.top === 3 && look.tie === 'stripe' && look.extra < 2) {
    const TIE = MatCache.__tieS || (MatCache.__tieS = new T.MeshStandardMaterial({ map: Tex.stripeTie(), roughness: 0.5 }));
    P(torso, Gm.box, 0.045, 0.035, 0.03, 0, 0.5, fz + 0.022, TIE);                      // knot
    const t1 = P(torso, Gm.box, 0.05, 0.3, 0.012, 0, 0.33, fz + 0.022, TIE); t1.scale.x = 0.055;
    P(torso, Gm.box, 0.03, 0.03, 0.012, 0, 0.17, fz + 0.022, TIE).rotation.z = Math.PI / 4; // pointed tip
  }
  else if (look.top === 3) P(torso, Gm.box, 0.035, 0.24, 0.022, 0, 0.33, fz + 0.016, look.extra >= 2 ? SHIRT : clothMat('#5b1220', 0.6));
  if (look.top === 1) P(torso, Gm.box, 0.008, 0.4, 0.015, 0, 0.25, fz + 0.012, clothMat('#9a9a9a', 0.4));
  if (look.top === 2) { P(torso, Gm.sph, 0.3, 0.2, 0.14, 0, 0.47, -0.1 * bd, TOP); P(torso, Gm.box, 0.2, 0.11, 0.025, 0, 0.12, fz + 0.01, TOP); for (const s of [1, -1]) P(torso, Gm.cyl, 0.008, 0.12, 0.008, s * 0.035, 0.42, fz + 0.015, SHIRT); }
  if (look.top === 0) P(torso, Gm.cyl, 0.1, 0.02, 0.09, 0, 0.535, 0.005, TOP);
  if (look.cop) { P(torso, Gm.box, 0.05, 0.055, 0.015, 0.09, 0.4, fz + 0.012, new T.MeshStandardMaterial({ color: 0xf1c40f, metalness: 0.9, roughness: 0.25 })); P(torso, Gm.box, 0.05, 0.02, 0.015, -0.09, 0.42, fz + 0.012, dark); }
  if (look.soldier) { P(torso, Gm.box, 0.36 * bw, 0.34, 0.07, 0, 0.3, fz + 0.01, clothMat('#3d4426', 0.9)); for (const s of [-0.08, 0, 0.08]) P(torso, Gm.box, 0.06, 0.08, 0.04, s, 0.19, fz + 0.05, clothMat('#2f3520')); P(torso, Gm.box, 0.36 * bw, 0.34, 0.06, 0, 0.3, -fz, clothMat('#3d4426', 0.9)); }
  P(torso, Gm.neck, 1, 1, 1.05, 0, 0.5, 0, SK);
  // head
  const head = new T.Group(); head.position.y = 0.6; torso.add(head); if (look.headScale) head.scale.set(look.headScale[0], look.headScale[1], look.headScale[2]);
  if (look.sideHair) P(head, Gm.sideHair, 1, 1, 1.1, 0, -0.01, 0, MatCache['buzz' + C.hair] || (MatCache['buzz' + C.hair] = new T.MeshStandardMaterial({ color: C.hair, map: Tex.buzz(), roughness: 0.95 })));
  if (look.beard3d) P(head, Gm.beard, 1, 1, 1.1, 0, -0.01, 0, MatCache['brd' + C.hair] || (MatCache['brd' + C.hair] = new T.MeshStandardMaterial({ color: C.hair, map: Tex.beard(), alphaTest: 0.35, transparent: false, roughness: 0.95, side: T.DoubleSide })));
  P(head, Gm.head, 1, 1, 1.1, 0, -0.01, 0, faceSphereMats(C.skin, C.hair, look.age, look));
  P(head, Gm.nose, 0.024, 0.04, 0.03, 0, 0.12, 0.113, SK);                          // nose
  P(head, Gm.box, 0.012, 0.03, 0.012, 0, 0.145, 0.111, SK);                          // bridge
  P(head, Gm.box, 0.05, 0.012, 0.012, 0.03, 0.172, 0.104, SK).rotation.z = -0.1;     // brow ridge
  P(head, Gm.box, 0.05, 0.012, 0.012, -0.03, 0.172, 0.104, SK).rotation.z = 0.1;
  for (const s of [1, -1]) { const e = P(head, Gm.sph, 0.018, 0.055, 0.04, s * 0.108, 0.14, -0.005, SK); e.rotation.y = s * 0.3; }
  const hc = C.hair;
  switch (look.hair | 0) {
    case 1: P(head, Gm.scalp, 1, 1, 1.1, 0, -0.012, -0.004, HAIR); break;
    case 2: P(head, Gm.scalp, 1, 1, 1.1, 0, -0.012, -0.004, HAIR); P(head, Gm.sph, 0.2, 0.08, 0.15, 0.02, 0.255, 0.04, HAIR).rotation.z = -0.15; P(head, Gm.sph, 0.1, 0.06, 0.1, -0.07, 0.23, 0.06, HAIR); break;
    case 3: P(head, Gm.scalp, 1, 1, 1.1, 0, -0.012, -0.004, HAIR); P(head, Gm.taper, 0.23, 0.3, 0.09, 0, 0.07, -0.085, HAIR); for (const s of [1, -1]) P(head, Gm.box, 0.03, 0.2, 0.13, s * 0.105, 0.11, -0.02, HAIR); break;
    case 4: P(head, Gm.scalpTop, 0.75, 1, 1.1, 0, -0.012, 0, HAIR); for (let k = 0; k < 5; k++) P(head, Gm.box, 0.04, 0.09, 0.05, 0, 0.275 - Math.abs(k - 2) * 0.01, 0.08 - k * 0.045, HAIR); break;
    case 5: P(head, Gm.scalp, 1, 1, 1.1, 0, -0.012, -0.004, HAIR); P(head, Gm.sph, 0.1, 0.1, 0.1, 0, 0.27, -0.11, HAIR); break;
    case 6: P(head, Gm.sph, 0.3, 0.26, 0.31, 0, 0.23, -0.02, HAIR); break;
  }
  const HAT = clothMat(look.hatColor || '#222', 0.8);
  if (look.hat === 1) { P(head, Gm.scalpTop, 1.04, 1.25, 1.14, 0, -0.06, 0, HAT); P(head, Gm.cyl, 0.19, 0.012, 0.13, 0, 0.21, 0.15, HAT); }
  else if (look.hat === 2) P(head, Gm.scalp, 1.05, 1.08, 1.15, 0, -0.012, 0, HAT);
  else if (look.hat === 3) { P(head, Gm.cyl, 0.34, 0.012, 0.36, 0, 0.235, 0, HAT); P(head, Gm.cyl, 0.22, 0.11, 0.23, 0, 0.29, 0, HAT); P(head, Gm.cyl, 0.225, 0.022, 0.235, 0, 0.25, 0, clothMat('#7b1f1f')); }
  else if (look.hat === 4) { P(head, Gm.scalpTop, 1.2, 1.4, 1.25, 0, -0.095, -0.005, HAT); P(head, Gm.box, 0.25, 0.015, 0.03, 0, 0.21, 0.125, clothMat('#2b301b')); }
  if (look.extra === 1 || look.extra === 3) { const gl = new T.MeshStandardMaterial({ color: 0x0b0b0b, metalness: 0.4, roughness: 0.15 }); for (const s of [1, -1]) P(head, Gm.box, 0.045, 0.026, 0.008, s * 0.033, 0.152, 0.107, gl); P(head, Gm.box, 0.02, 0.006, 0.006, 0, 0.158, 0.11, gl); for (const s of [1, -1]) P(head, Gm.box, 0.004, 0.006, 0.11, s * 0.075, 0.156, 0.055, gl); }
  if (look.specs) {
    const FR = MatCache.__frame || (MatCache.__frame = new T.MeshStandardMaterial({ color: 0x141414, roughness: 0.35, metalness: 0.2 }));
    const LENS = MatCache.__lens || (MatCache.__lens = new T.MeshStandardMaterial({ color: 0xbfd9ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.4 }));
    for (const s of [1, -1]) { const cx = s * 0.035, y = 0.152, z = 0.113, w = 0.054, h = 0.034, t = 0.0065;
      P(head, Gm.box, w, t, t, cx, y + h / 2, z, FR); P(head, Gm.box, w, t * 0.8, t, cx, y - h / 2, z, FR);
      P(head, Gm.box, t, h, t, cx - w / 2, y, z, FR); P(head, Gm.box, t, h, t, cx + w / 2, y, z, FR);
      P(head, Gm.box, w, h, 0.002, cx, y, z, LENS);
      P(head, Gm.box, t, t, 0.11, s * 0.104, y + 0.01, 0.058, FR); }
    P(head, Gm.box, 0.018, 0.005, 0.005, 0, 0.158, 0.114, FR);
  }
  if (look.mustache) P(head, Gm.box, 0.07, 0.015, 0.015, 0, 0.088, 0.104, HAIR);
  if (look.fringe && !look.hair) { P(head, Gm.box, 0.15, 0.025, 0.015, 0, 0.15, -0.112, HAIR); for (const s of [1, -1]) { P(head, Gm.box, 0.006, 0.024, 0.06, s * 0.104, 0.15, -0.065, HAIR); P(head, Gm.box, 0.006, 0.014, 0.025, s * 0.105, 0.148, -0.02, HAIR); } }
  if (look.pocket) P(torso, Gm.box, 0.06, 0.03, 0.012, 0.1, 0.42, fz + 0.018, clothMat(look.pocketColor || look.bowColor || '#c8102e', 0.5));
  if (look.extra === 2 || look.extra === 3) { const BC = look.bowStripe ? (MatCache.__bowS || (MatCache.__bowS = new T.MeshStandardMaterial({ map: Tex.stripeTie(), roughness: 0.45 }))) : clothMat(look.bowColor || '#c0392b', 0.45); for (const s of [1, -1]) { const w = P(torso, Gm.sph, 0.07, 0.05, 0.025, s * 0.04, 0.505, fz + 0.03, BC); w.rotation.z = s * 0.2; } P(torso, Gm.sph, 0.025, 0.03, 0.03, 0, 0.505, fz + 0.035, BC); }
  // arms
  const longSleeve = look.top === 1 || look.top === 2 || look.top === 3;
  const arm = (s) => {
    const sh = new T.Group(); sh.position.set(s * 0.19 * bw * sw, 0.45, 0); torso.add(sh);
    P(sh, Gm.sph, 0.12 * bw, 0.11, 0.13, s * 0.01, -0.005, 0, look.top === 4 ? SK : TOP);
    P(sh, Gm.upperArm, bw, 1, 1, 0, 0, 0, look.top === 4 ? SK : longSleeve ? TOP : SK);
    if (look.top === 0) P(sh, Gm.cyl, 0.105 * bw, 0.14, 0.11, 0, -0.07, 0, TOP);            // short sleeve
    const el = new T.Group(); el.position.y = -0.29; sh.add(el);
    P(el, Gm.foreArm, bw, 1, 1, 0, 0, 0, longSleeve ? TOP : SK);
    if (longSleeve) P(el, Gm.cyl, 0.07, 0.035, 0.07, 0, -0.245, 0, look.top === 3 ? SHIRT : TOP);
    const hand = P(el, Gm.sph, 0.075, 0.1, 0.04, 0, -0.31, 0.005, SK);
    P(el, Gm.sph, 0.025, 0.06, 0.025, -s * 0.03, -0.29, 0.025, SK).rotation.z = s * 0.4;     // thumb
    if (look.soldier || look.cop) P(el, Gm.cyl, 0.075, 0.03, 0.075, 0, -0.26, 0, look.soldier ? clothMat('#2f3520') : clothMat('#14213d'));
    const holder = new T.Group(); holder.position.set(0, -0.31, 0.02); el.add(holder);
    return { sh, el, holder };
  };
  const leg = (s) => {
    const hp = new T.Group(); hp.position.set(s * 0.09 * bw, -0.06, 0); hips.add(hp);
    P(hp, Gm.thigh, bw, 1, bd * 0.95, 0, 0, 0, PANTS);
    const kn = new T.Group(); kn.position.y = -0.43; hp.add(kn);
    P(kn, Gm.calf, bw * 0.98, 1, 1, 0, 0, 0, PANTS);
    P(kn, Gm.box, 0.095, 0.075, 0.24, 0, -0.42, 0.045, SHOE);
    P(kn, Gm.sph, 0.095, 0.07, 0.1, 0, -0.425, 0.155, SHOE);
    P(kn, Gm.box, 0.1, 0.02, 0.27, 0, -0.445, 0.055, clothMat(look.soldier || look.cop || look.top === 3 ? '#0b0b0b' : '#eeeeee', 0.6));  // sole
    if (look.soldier) P(kn, Gm.cyl, 0.1, 0.12, 0.11, 0, -0.36, 0.01, SHOE);
    return { hp, kn };
  };
  const L = arm(1), R = arm(-1), LL = leg(1), RL = leg(-1);
  // everyday accessories: backpacks, satchels, watches, earbuds
  if (look.bag === 1) { const bm = clothMat(look.bagColor || '#2c3e50', 0.85); P(torso, Gm.box, 0.27 * bw, 0.34, 0.13, 0, 0.3, -fz - 0.07, bm); P(torso, Gm.box, 0.2 * bw, 0.12, 0.05, 0, 0.2, -fz - 0.15, bm);
    for (const s of [1, -1]) P(torso, Gm.box, 0.035, 0.36, 0.02, s * 0.085 * bw, 0.36, fz + 0.004, clothMat('#1a1a1a', 0.8)); }
  else if (look.bag === 2) { const bm = clothMat(look.bagColor || '#6d4c41', 0.7); const st = P(torso, Gm.box, 0.03, 0.62, 0.015, 0, 0.3, fz + 0.006, bm); st.rotation.z = 0.62; const st2 = P(torso, Gm.box, 0.03, 0.62, 0.015, 0, 0.3, -fz - 0.006, bm); st2.rotation.z = -0.62;
    P(hips, Gm.box, 0.07, 0.2, 0.26, -0.21 * bw, 0.04, 0, bm); }
  if (look.watch) P(L.el, Gm.cyl, 0.068, 0.025, 0.068, 0, -0.25, 0, MatCache.__watch || (MatCache.__watch = new T.MeshStandardMaterial({ color: 0x1b1b1b, metalness: 0.6, roughness: 0.3 })));
  if (look.buds) for (const s of [1, -1]) P(head, Gm.sph, 0.018, 0.018, 0.018, s * 0.105, 0.115, 0.01, clothMat(look.buds === 2 ? '#111111' : '#f4f4f4', 0.3));
  return { root, hips, torso, head, shL: L.sh, elL: L.el, shR: R.sh, elR: R.el, holder: R.holder, hipL: LL.hp, knL: LL.kn, hipR: RL.hp, knR: RL.kn, look, C, bw, bd, phase: Math.random() * 6, gun: null, gunId: null };
}

/* weapon models held in hand — built from cylinders/boxes, steel + polymer + wood materials */
function gunMats() {
  if (MatCache.__gm) return MatCache.__gm; const T = THREE, E = G.envMap || null;
  return (MatCache.__gm = {
    steel: new T.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.85, roughness: 0.38, envMap: E }),
    blued: new T.MeshStandardMaterial({ color: 0x15171a, metalness: 0.7, roughness: 0.45, envMap: E }),
    poly: new T.MeshStandardMaterial({ color: 0x1b1c1e, metalness: 0.05, roughness: 0.85 }),
    tan: new T.MeshStandardMaterial({ color: 0x8a7a5a, metalness: 0.05, roughness: 0.8 }),
    wood: new T.MeshStandardMaterial({ color: 0x6b3f1f, metalness: 0, roughness: 0.6 }),
    bright: new T.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.2, envMap: E }),
    glass: new T.MeshStandardMaterial({ color: 0x113355, metalness: 0.2, roughness: 0.05, envMap: E }),
    olive: new T.MeshStandardMaterial({ color: 0x4b5320, metalness: 0.2, roughness: 0.7 })
  });
}
function makeGunMesh(w) {
  const T = THREE, g = new T.Group();
  if (!w || w.id === 'fists') return g;
  const M = gunMats(), Gm = humanGeos();
  const b = (sx, sy, sz, x, y, z, m, rx = 0) => { const k = new T.Mesh(UNIT_BOX, m); k.scale.set(sx, sy, sz); k.position.set(x, y, z); k.rotation.x = rx; k.castShadow = true; g.add(k); return k; };
  const tube = (r, len, x, y, z, m, r2) => { const k = new T.Mesh(r2 ? new T.CylinderGeometry(r2, r, 1, 12) : Gm.cyl, m); if (r2) k.scale.set(1, len, 1); else k.scale.set(r * 2, len, r * 2); k.rotation.x = Math.PI / 2; k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
  if (w.cat === 0) {
    if (w.id === 'knife') { b(0.025, 0.1, 0.035, 0, -0.03, 0.02, M.poly); const bl = b(0.006, 0.17, 0.035, 0, -0.17, 0.02, M.bright); bl.scale.z = 0.03; }
    if (w.id === 'bat') { const k = new T.Mesh(new T.CylinderGeometry(0.045, 0.02, 0.86, 12), M.wood); k.position.y = -0.4; g.add(k); const t = new T.Mesh(Gm.sph, M.wood); t.scale.set(0.09, 0.05, 0.09); t.position.y = -0.83; g.add(t); }
    return g;
  }
  if (w.cat === 7) {
    if (w.sticky) { b(0.12, 0.05, 0.08, 0, 0, 0, M.olive); b(0.03, 0.02, 0.03, 0.03, 0.035, 0, new T.MeshBasicMaterial({ color: 0xff2020 })); }
    else { const s = new T.Mesh(Gm.sph, M.olive); s.scale.set(0.11, 0.13, 0.11); g.add(s); b(0.02, 0.05, 0.09, 0.05, 0.05, 0, M.steel); const ring = new T.Mesh(new T.TorusGeometry(0.02, 0.004, 6, 12), M.bright); ring.position.set(-0.03, 0.08, 0); g.add(ring); }
    return g;
  }
  const id = w.id;
  if (w.cat === 1) { // handguns: slide, frame, angled grip, trigger guard
    const long = id === 'hpistol' ? 1.25 : 1;
    if (id === 'revolver') { tube(0.016, 0.24, 0, 0.02, 0.15, M.bright); const cylr = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.07, 12), M.bright); cylr.rotation.x = Math.PI / 2; cylr.position.set(0, 0.0, 0.03); g.add(cylr); b(0.04, 0.05, 0.12, 0, 0.0, 0.0, M.steel); }
    else { b(0.035, 0.035, 0.2 * long, 0, 0.022, 0.07 * long, M.blued); b(0.032, 0.025, 0.17 * long, 0, -0.008, 0.06, M.poly); tube(0.008, 0.02, 0, 0.022, 0.17 * long + 0.01, M.steel); b(0.01, 0.012, 0.012, 0, 0.045, 0.16 * long, M.steel); }
    b(0.032, 0.11, 0.045, 0, -0.06, -0.01, M.poly, -0.25);
    const tg = new T.Mesh(new T.TorusGeometry(0.02, 0.004, 6, 12, Math.PI), M.poly); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, -0.025, 0.04); g.add(tg);
    return g;
  }
  // long guns
  const L = { 2: 0.36, 3: 0.72, 4: 0.78, 5: 1.0, 6: 0.95 }[w.cat] || 0.6;
  const wood = id === 'ak' || id === 'shotgun' || id === 'sniper';
  b(0.05, 0.07, L * 0.42, 0, 0, L * 0.12, M.blued);                                   // receiver
  b(0.035, 0.1, 0.05, 0, -0.07, 0.0, M.poly, -0.2);                                    // pistol grip
  const tg = new T.Mesh(new T.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), M.poly); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, -0.04, 0.05); g.add(tg);
  if (id === 'minigun') {
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tube(0.012, 0.85, Math.cos(a) * 0.045, Math.sin(a) * 0.045 + 0.02, 0.5, M.steel); }
    const hub = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.05, 12), M.bright); hub.rotation.x = Math.PI / 2; hub.position.set(0, 0.02, 0.86); g.add(hub);
    b(0.12, 0.12, 0.3, 0, 0, 0.1, M.olive); b(0.1, 0.14, 0.12, -0.11, -0.04, 0.05, M.olive); b(0.03, 0.03, 0.18, 0, 0.12, 0.05, M.poly);
    return g;
  }
  if (id === 'rpg') {
    const t = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 1.1, 14), M.olive); t.rotation.x = Math.PI / 2; t.position.set(0, 0.06, 0.2); g.add(t);
    const war = new T.Mesh(new T.ConeGeometry(0.07, 0.24, 12), M.olive); war.rotation.x = Math.PI / 2; war.position.set(0, 0.06, 0.88); g.add(war);
    const bulb = new T.Mesh(Gm.sph, M.olive); bulb.scale.set(0.15, 0.15, 0.18); bulb.position.set(0, 0.06, 0.76); g.add(bulb);
    b(0.03, 0.08, 0.06, 0.06, 0.12, 0.25, M.poly); tube(0.015, 0.05, 0.06, 0.16, 0.25, M.glass);
    return g;
  }
  // barrel & handguard
  const bl = w.cat === 2 ? L * 0.35 : w.cat === 4 ? L * 0.6 : L * 0.55;
  tube(w.cat === 4 ? 0.017 : 0.011, bl, 0, 0.012, L * 0.33 + bl / 2, M.steel);
  if (w.cat === 4) { // pump / tube magazine
    tube(0.015, bl * 0.8, 0, -0.022, L * 0.33 + bl * 0.4, M.blued); b(0.05, 0.05, 0.14, 0, -0.022, L * 0.5, wood ? M.wood : M.poly);
  } else b(0.052, 0.055, L * 0.3, 0, 0.006, L * 0.42, wood ? M.wood : M.poly);
  if (w.cat === 3 || w.cat === 6) { b(0.022, 0.012, L * 0.5, 0, 0.042, L * 0.25, M.steel); tube(0.016, 0.06, 0, 0.012, L * 0.33 + bl + 0.02, M.blued); }
  // magazine
  if (id === 'ak') { const m = b(0.03, 0.15, 0.06, 0, -0.1, L * 0.2, M.blued); m.rotation.x = 0.35; }
  else if (id === 'lmg') { b(0.1, 0.1, 0.1, 0.05, -0.07, L * 0.18, M.olive); }
  else if (w.cat === 2 || w.cat === 3 || w.cat === 5) b(0.028, w.cat === 5 ? 0.06 : 0.13, 0.05, 0, -0.085, L * 0.2, M.poly);
  // stock
  if (w.cat === 2) b(0.03, 0.04, 0.14, 0, -0.01, -0.1, M.poly);
  else { const sk = b(0.045, 0.085, 0.24, 0, -0.025, -0.15, wood ? M.wood : M.poly); sk.rotation.x = -0.08; b(0.048, 0.1, 0.02, 0, -0.035, -0.27, M.poly); }
  // optics
  if (w.scope) { tube(0.022, 0.32, 0, 0.075, L * 0.18, M.blued); tube(0.03, 0.04, 0, 0.075, L * 0.18 + 0.18, M.blued); tube(0.026, 0.005, 0, 0.075, L * 0.18 + 0.2, M.glass); b(0.015, 0.03, 0.03, 0, 0.05, L * 0.1, M.steel); b(0.015, 0.03, 0.03, 0, 0.05, L * 0.26, M.steel); }
  else if (id === 'ar' || id === 'smg') { b(0.035, 0.04, 0.06, 0, 0.07, L * 0.15, M.poly); tube(0.012, 0.004, 0, 0.075, L * 0.15 + 0.031, new T.MeshBasicMaterial({ color: 0xff3030 })); }
  else b(0.008, 0.02, 0.01, 0, 0.045, L * 0.6, M.steel);
  return g;
}

function setHeldWeapon(H, w) {
  if (H.gunId === (w ? w.id : null)) return;
  if (H.gun) H.holder.remove(H.gun);
  H.gun = makeGunMesh(w); H.gunId = w ? w.id : null;
  // rotate so +z of the gun points out of the fist (hand points along -y of forearm)
  if (w && w.cat !== 0 && w.cat !== 7) { H.gun.rotation.x = -Math.PI / 2; }
  H.holder.add(H.gun);
}

/* st: {spd, aim(0,1,2), pitch, drive, punch, air, swing} */
function animateHuman(H, dt, st) {
  H.phase += st.spd * dt * 2.3;
  const run = clamp((st.spd - 2) / 4, 0, 1), amp = clamp(st.spd / 2.5, 0, 1) * (0.5 + run * 0.35);
  const s = Math.sin(H.phase), c = Math.cos(H.phase);
  if (st.drive) {
    H.hipL.rotation.x = H.hipR.rotation.x = -1.45; H.knL.rotation.x = H.knR.rotation.x = 1.45;
    H.shL.rotation.set(-1.1, 0, 0); H.shR.rotation.set(-1.1, 0, 0); H.elL.rotation.x = H.elR.rotation.x = -0.3; H.hips.position.y = 0.5; H.torso.rotation.x = 0; H.hips.rotation.set(0, 0, 0); H.torso.rotation.y = 0; H.torso.scale.set(1, 1, 1); if (H.head) H.head.rotation.set(0, 0, 0); return;
  }
  // ---- locomotion: weight shift, counter-rotation, knee timing, arm pump; idle breathing when still ----
  const idle = 1 - clamp(st.spd / 0.6, 0, 1), br = Math.sin(G.t * 1.7 + H.phase * 0.1);
  H.hips.position.y = 0.92 - run * 0.03 + Math.abs(c) * (0.045 + run * 0.03) * amp;
  H.hips.rotation.y = s * 0.09 * amp; H.hips.rotation.z = c * 0.04 * amp * (1 - run * 0.5) + idle * Math.sin(G.t * 0.45 + H.phase) * 0.02;
  const stride = amp * (1 + run * 0.25);
  H.hipL.rotation.x = -s * stride; H.hipR.rotation.x = s * stride;
  const kL = Math.max(0, Math.sin(H.phase - 1.2)), kR = Math.max(0, Math.sin(H.phase + Math.PI - 1.2));   // knee lifts as the leg swings through
  H.knL.rotation.x = 0.06 + kL * amp * (1.1 + run * 0.9); H.knR.rotation.x = 0.06 + kR * amp * (1.1 + run * 0.9);
  if (st.air) { H.hipL.rotation.x = -0.7; H.knL.rotation.x = 1.1; H.hipR.rotation.x = 0.25; H.knR.rotation.x = 0.5; }
  H.torso.rotation.x = run * 0.2 + (st.cower ? 0.4 : 0) - idle * 0.02;
  H.torso.rotation.y = -s * 0.14 * amp;                                                                     // shoulders counter-rotate the hips
  H.torso.position.y = 0.08 + idle * br * 0.006;
  H.torso.scale.set(1 + idle * br * 0.008, 1, 1 + idle * br * 0.012);                                      // breathing
  if (H.head) { H.head.rotation.y = s * 0.1 * amp; H.head.rotation.z = -H.hips.rotation.z * 0.6; }        // head stays steady
  const swing = amp * (0.75 + run * 0.45);
  H.shL.rotation.set(s * swing, 0, 0.1 + idle * 0.02 + run * 0.08); H.shR.rotation.set(-s * swing, 0, -0.1 - idle * 0.02 - run * 0.08);
  H.elL.rotation.x = -0.18 - run * 1.25 - Math.max(0, -s) * amp * 0.35 - idle * 0.05; H.elR.rotation.x = -0.18 - run * 1.25 - Math.max(0, s) * amp * 0.35 - idle * 0.05;
  if (st.cower) { H.shL.rotation.set(-2.6, 0, 0.3); H.shR.rotation.set(-2.6, 0, -0.3); H.elL.rotation.x = H.elR.rotation.x = -1.2; }
  if (st.aim) {
    H.shR.rotation.set(-Math.PI / 2 + st.pitch, 0, st.aim === 2 ? 0.12 : 0); H.elR.rotation.x = -0.05;
    if (st.aim === 2) { H.shL.rotation.set(-Math.PI / 2 + st.pitch + 0.15, 0, -0.75); H.elL.rotation.x = -0.35; }
    H.torso.rotation.x = 0; H.torso.rotation.y = st.aim === 2 ? 0.25 : 0.1; if (H.head) H.head.rotation.y = st.aim === 2 ? -0.2 : -0.08;
  }
  if (st.punch > 0) {
    const k = Math.sin(st.punch * Math.PI);
    if (st.swing) { H.shR.rotation.set(-1.4 - k * 0.6, 0, -0.9 + k * 1.6); H.elR.rotation.x = -0.3; H.torso.rotation.y = -0.6 + k * 1.2; }
    else { H.shR.rotation.set(-0.4 - k * 1.25, 0, 0); H.elR.rotation.x = -1.4 * (1 - k); H.torso.rotation.y = -k * 0.3; }
  }
}

/* ---------------- Verlet ragdoll ---------------- */
const RD_LOCAL = [[0, 1.72, 0], [0, 1.48, 0], [0, 0.95, 0], [0.26, 1.44, 0], [0.29, 1.16, 0.02], [0.31, 0.9, 0.04], [-0.26, 1.44, 0], [-0.29, 1.16, 0.02], [-0.31, 0.9, 0.04], [0.1, 0.88, 0], [0.1, 0.48, 0.03], [0.1, 0.08, 0.05], [-0.1, 0.88, 0], [-0.1, 0.48, 0.03], [-0.1, 0.08, 0.05]];
const RD_CONS = [[0, 1], [1, 2], [1, 3], [1, 6], [3, 6], [3, 2], [6, 2], [2, 9], [2, 12], [9, 12], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14], [9, 1], [12, 1], [0, 3], [0, 6], [3, 12], [6, 9]];
const RD_MIN = [[5, 3, 0.2], [8, 6, 0.2], [11, 9, 0.38], [14, 12, 0.38], [5, 9, 0.15], [8, 12, 0.15], [10, 13, 0.14], [11, 14, 0.12], [0, 2, 0.55]];
const RD_RAD = [0.12, 0.08, 0.1, 0.07, 0.05, 0.05, 0.07, 0.05, 0.05, 0.07, 0.06, 0.05, 0.07, 0.06, 0.05];
const _rv = { a: null, b: null, x: null, y: null, z: null, m: null, up: null };
class Ragdoll {
  constructor(H, x, y, z, h, vx, vy, vz, spin = 1) {
    if (!_rv.a) { const T = THREE; _rv.a = new T.Vector3(); _rv.b = new T.Vector3(); _rv.x = new T.Vector3(); _rv.y = new T.Vector3(); _rv.z = new T.Vector3(); _rv.m = new T.Matrix4(); _rv.up = new T.Vector3(0, 1, 0); }
    this.p = new Float32Array(45); this.o = new Float32Array(45);
    const ch = Math.cos(h), sh = Math.sin(h), dt = 1 / 60;
    for (let i = 0; i < 15; i++) {
      const [lx, ly, lz] = RD_LOCAL[i];
      const wx = x + lx * ch + lz * sh, wz = z - lx * sh + lz * ch, wy = y + ly;
      this.p[i * 3] = wx; this.p[i * 3 + 1] = wy; this.p[i * 3 + 2] = wz;
      const k = (ly - 0.9) * spin; // upper body moves faster → tumble
      this.o[i * 3] = wx - (vx * (1 + k * 0.3) + rand(-0.5, 0.5) * spin) * dt;
      this.o[i * 3 + 1] = wy - (vy + rand(-0.3, 0.3)) * dt;
      this.o[i * 3 + 2] = wz - (vz * (1 + k * 0.3) + rand(-0.5, 0.5) * spin) * dt;
    }
    this.len = RD_CONS.map(([a, b]) => Math.hypot(this.p[a * 3] - this.p[b * 3], this.p[a * 3 + 1] - this.p[b * 3 + 1], this.p[a * 3 + 2] - this.p[b * 3 + 2]));
    const C = H.C, bw = H.bw;
    this.group = new THREE.Group(); G.scene.add(this.group);
    const Gm = humanGeos();
    const mk = (geo, w, l, d, col) => { const m = new THREE.Mesh(geo, typeof col === 'string' ? clothMat(col) : col); m.scale.set(w, l, d); m.castShadow = true; this.group.add(m); return m; };
    if (!Gm.headC) { Gm.headC = Gm.head.clone(); Gm.headC.translate(0, -0.13, 0); Gm.torsoC = Gm.torso.clone(); Gm.torsoC.translate(0, -0.275, 0); }
    this.bones = [
      [1, 0, mk(Gm.headC, 1, 1, 1.1, faceSphereMats(C.skin, C.hair, H.look.age, H.look)), 0.5],
      [2, 1, mk(Gm.torsoC, bw, 1.15, 0.62 * H.bd, C.top), 0.45],
      [3, 4, mk(Gm.taper, 0.11, 0.3, 0.11, C.sleeve), 0.5], [4, 5, mk(Gm.taper, 0.085, 0.3, 0.085, C.fore), 0.5],
      [6, 7, mk(Gm.taper, 0.11, 0.3, 0.11, C.sleeve), 0.5], [7, 8, mk(Gm.taper, 0.085, 0.3, 0.085, C.fore), 0.5],
      [9, 10, mk(Gm.taper, 0.16 * bw, 0.44, 0.17, C.pants), 0.5], [10, 11, mk(Gm.taper, 0.13, 0.44, 0.14, C.pants), 0.5],
      [12, 13, mk(Gm.taper, 0.16 * bw, 0.44, 0.17, C.pants), 0.5], [13, 14, mk(Gm.taper, 0.13, 0.44, 0.14, C.pants), 0.5]
    ];
    if (H.look.hair && H.look.hair !== 0) { if (!Gm.scalpC) { Gm.scalpC = Gm.scalp.clone(); Gm.scalpC.translate(0, -0.13, 0); } this.hair = mk(Gm.scalpC, 1, 1, 1.1, hairMat(C.hair)); }
    this.acc = 0; this.life = 0; this.rest = 0; this.asleep = false; this.col = { x: 0, z: 0 };
    this.render();
  }
  impulse(vx, vy, vz, cx, cy, cz, rad) {
    const dt = 1 / 60; this.asleep = false; this.rest = 0;
    for (let i = 0; i < 15; i++) {
      const d = Math.hypot(this.p[i * 3] - cx, this.p[i * 3 + 1] - cy, this.p[i * 3 + 2] - cz);
      const f = rad ? clamp(1 - d / rad, 0.2, 1) : 1;
      this.o[i * 3] -= vx * f * dt; this.o[i * 3 + 1] -= vy * f * dt; this.o[i * 3 + 2] -= vz * f * dt;
    }
  }
  pelvis() { return [this.p[6], this.p[7], this.p[8]]; }
  speed() { return Math.hypot(this.p[6] - this.o[6], this.p[7] - this.o[7], this.p[8] - this.o[8]) * 60; }
  update(dt) {
    this.life += dt; if (this.asleep) return;
    this.acc += dt; let n = 0;
    while (this.acc >= 1 / 60 && n < 3) { this.acc -= 1 / 60; this.step(1 / 60); n++; }
    if (this.acc > 0.1) this.acc = 0;
    const sp = this.speed(); this.rest = sp < 0.25 ? this.rest + dt : 0; if (this.rest > 1.5) { this.asleep = true; if (this.dead && !this.pooled) { this.pooled = true; Effects.bloodPool(this.p[6], this.p[8]); } }
    this.render();
  }
  step(dt) {
    const p = this.p, o = this.o, g = -9.81 * 1.3 * dt * dt;
    for (let i = 0; i < 45; i += 3) {
      const vx = (p[i] - o[i]) * 0.99, vy = (p[i + 1] - o[i + 1]) * 0.99, vz = (p[i + 2] - o[i + 2]) * 0.99;
      o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
      p[i] += vx; p[i + 1] += vy + g; p[i + 2] += vz;
    }
    for (let it = 0; it < 7; it++) {
      for (let c = 0; c < RD_CONS.length; c++) this.solve(RD_CONS[c][0], RD_CONS[c][1], this.len[c], false);
      for (let c = 0; c < RD_MIN.length; c++) this.solve(RD_MIN[c][0], RD_MIN[c][1], RD_MIN[c][2], true);
      for (let i = 0; i < 15; i++) {
        const k = i * 3, r = RD_RAD[i];
        const gy = World.surfaceY(p[k], p[k + 2], p[k + 1]) + r;
        if (p[k + 1] < gy) { p[k + 1] = gy; o[k] = p[k] - (p[k] - o[k]) * 0.82; o[k + 2] = p[k + 2] - (p[k + 2] - o[k + 2]) * 0.82; if (o[k + 1] < p[k + 1] - 0.05) o[k + 1] = p[k + 1] - (p[k + 1] - o[k + 1]) * -0.2; }
        if (it === 6) { const cr = World.collideCircle(p[k], p[k + 2], r, p[k + 1] - 0.3, this.col); if (cr.hit) { p[k] = cr.x; p[k + 2] = cr.z; } }
      }
    }
  }
  solve(a, b, L, minOnly) {
    const p = this.p, A = a * 3, B = b * 3;
    const dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    if (minOnly && d >= L) return;
    const k = (d - L) / d * 0.5;
    p[A] += dx * k; p[A + 1] += dy * k; p[A + 2] += dz * k; p[B] -= dx * k; p[B + 1] -= dy * k; p[B + 2] -= dz * k;
  }
  render() {
    const p = this.p, V = _rv;
    for (const [a, b, m, f] of this.bones) {
      V.a.set(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]); V.b.set(p[b * 3], p[b * 3 + 1], p[b * 3 + 2]);
      if (a === 2 && b === 1) { // torso uses shoulder line for twist
        V.y.subVectors(V.b, V.a).normalize();
        V.x.set(p[9] - p[18], p[10] - p[19], p[11] - p[20]); V.x.addScaledVector(V.y, -V.x.dot(V.y)).normalize();
        V.z.crossVectors(V.x, V.y); V.m.makeBasis(V.x, V.y, V.z); m.quaternion.setFromRotationMatrix(V.m);
        m.position.set(lerp(p[a * 3], p[b * 3], 0.42), lerp(p[a * 3 + 1], p[b * 3 + 1], 0.42), lerp(p[a * 3 + 2], p[b * 3 + 2], 0.42));
        continue;
      }
      if (a === 1 && b === 0) { m.position.copy(V.b); V.x.subVectors(V.b, V.a).normalize(); m.quaternion.setFromUnitVectors(V.up, V.x); if (this.hair) { this.hair.position.copy(V.b).addScaledVector(V.x, 0.0); this.hair.quaternion.copy(m.quaternion); } continue; }
      m.position.set((p[a * 3] + p[b * 3]) / 2, (p[a * 3 + 1] + p[b * 3 + 1]) / 2, (p[a * 3 + 2] + p[b * 3 + 2]) / 2);
      V.x.subVectors(V.a, V.b).normalize(); m.quaternion.setFromUnitVectors(V.up, V.x);
    }
  }
  dispose() { G.scene.remove(this.group); }
}

/* ---------------- Pedestrians ---------------- */
let PED_ID = 1;
class Ped {
  constructor(o) {
    this.id = PED_ID++; this.type = o.type || 'civ'; this.look = o.look || randomLook();
    this.x = o.x; this.z = o.z; this.y = World.groundY(o.x, o.z); this.h = o.h || 0; this.vx = 0; this.vz = 0; this.vy = 0;
    this.hp = o.hp || 100; this.maxHp = this.hp; this.armor = 0; this.alive = true; this.spd = 0;
    this.weapon = WPN[o.weapon || 'fists']; this.state = o.state || 'walk'; this.fireCd = rand(0.5, 1.5); this.acc = o.acc || 0.35;
    this.hostile = !!o.hostile; this.mission = !!o.mission; this.tag = o.tag || null; this.invuln = !!o.invuln;
    this.target = null; this.fleeT = 0; this.knockT = 0; this.ragdoll = null; this.inCar = null; this.punchT = 0; this.waitT = 0;
    this.bi = o.bi; this.bj = o.bj; this.c = o.c; this.aggroR = o.aggroR || 40; this.home = { x: o.x, z: o.z };
    this.H = makeHuman(this.look); G.scene.add(this.H.root); setHeldWeapon(this.H, this.weapon.id === 'fists' ? null : this.weapon);
    this.col = { x: 0, z: 0 }; this.lastHitBy = null; this.sync();
  }
  sync() { const r = this.H.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.h; }
  setVisible(v) { this.H.root.visible = v; }
  dist2P() { const P = G.player; return dist2(this.x, this.z, P.x, P.z); }
  hit(dmg, sx, sz, src, opt = {}) {
    if (!this.alive) return;
    if (this.invuln) { this.fleeT = 2; Bus.emit('invulnHit', this, src); return; }
    if (opt.head) dmg *= 2.5;
    if (this.armor > 0) { const a = Math.min(this.armor, dmg * 0.7); this.armor -= a; dmg -= a; }
    this.hp -= dmg; this.lastHitBy = src;
    if (this.boss && !this.bossOpen && this.hp < this.maxHp * 0.3) this.hp = this.maxHp * 0.3;   // the Couture Suit absorbs everything
    const dx = this.x - sx, dz = this.z - sz, d = Math.hypot(dx, dz) || 1;
    Effects.blood(this.x, this.y + (opt.head ? 1.7 : 1.2), this.z, dx / d, dz / d);
    if (this.hp <= 0) { this.die(src, dx / d * (opt.knock || 2.2), opt.up || 1.2, dz / d * (opt.knock || 2.2), opt.hit, opt.knock); return; }
    // a shotgun or rifle blast that floors someone finishes them — they don't pop back up
    if (opt.gun && opt.knock > 4 && !this.boss && !this.ally && this.state !== 'oddball' && this.state !== 'ally') { this.die(src, dx / d * opt.knock, opt.up || 1.6, dz / d * opt.knock, opt.hit, opt.knock); return; }
    this.flinchT = 0.28; if (opt.head || dmg > 30) Sound.burst(0.15, 260, 2, 0.35, 'bandpass', this.x, 1.5, this.z, 0.6);
    this.stag = { x: dx / d * 1.6, z: dz / d * 1.6, t: 0.35 }; this.wounded = this.hp < this.maxHp * 0.45;   // stagger back from the hit; limp when badly hurt
    if (opt.knock && opt.knock > 4) { this.knockdown(dx / d * opt.knock, 2, dz / d * opt.knock, 2.5); }
    if (src === 'player') {
      if (this.type === 'civ') { this.state = 'flee'; this.fleeFrom = { x: sx, z: sz }; this.fleeT = rand(8, 14); if (Math.random() < 0.12 && this.weapon.id === 'fists') { this.state = 'attack'; this.hostile = true; } }
      if (this.type === 'cop') Wanted.crime('assaultCop', this.x, this.z);
      if (this.type === 'gang' || this.type === 'guard') this.hostile = true;
    }
  }
  die(src, vx, vy, vz, hit, knock) {
    if (!this.alive) return;
    this.alive = false; this.state = 'dead'; this.hp = 0;
    if (!this.ragdoll) this.makeRagdoll(vx, vy, vz, 1);
    if (hit) { const k = (knock || 2.5) * 2.2; this.ragdoll.impulse(hit.dx * k, hit.dy * k + 0.6, hit.dz * k, hit.x, hit.y, hit.z, 0.65); }
    Sound.burst(0.3, 180, 1.5, 0.4, 'bandpass', this.x, 1.2, this.z, 0.5);
    this.ragdoll.dead = true;
    if (src === 'player') {
      if (this.type === 'civ') Wanted.crime('killCiv', this.x, this.z);
      if (this.type === 'cop') Wanted.crime('killCop', this.x, this.z);
      if (G.stats) G.stats.kills++;
    }
    if (this.type === 'civ' && Math.random() < 0.6) Pickups.spawn('cash', this.x + rand(-0.5, 0.5), this.z + rand(-0.5, 0.5), randi(5, 80));
    if ((this.type === 'cop' || this.type === 'gang' || this.type === 'guard') && this.weapon.id !== 'fists') Pickups.spawn('weapon', this.x + 0.6, this.z, this.weapon.id);
    Bus.emit('pedKilled', this, src);
  }
  makeRagdoll(vx, vy, vz, spin) {
    this.ragdoll = new Ragdoll(this.H, this.x, this.y, this.z, this.h, vx + this.vx, vy, vz + this.vz, spin);
    this.H.root.visible = false; Peds.addRagdoll(this.ragdoll, this);
  }
  knockdown(vx, vy, vz, t) {
    if (this.type === 'russel') { Bus.emit('invulnHit', this, 'knock'); return; }
    if (this.noKnock) return;
    if (!this.alive || this.inCar) return;
    if (this.ragdoll) { this.ragdoll.impulse(vx, vy, vz, 0, 0, 0, 0); this.knockT = Math.max(this.knockT, t); return; }
    this.makeRagdoll(vx, vy, vz, 1.4); this.knockT = t; this.state = this.type === 'player' ? this.state : 'down';
  }
  getUp() {
    const [px, py, pz] = this.ragdoll.pelvis(); this.x = px; this.z = pz; this.y = World.surfaceY(px, pz, py + 0.3);
    this.ragdoll.dispose(); Peds.removeRagdoll(this.ragdoll); this.ragdoll = null; this.H.root.visible = true;
    if (this.type === 'civ') { this.state = 'flee'; this.fleeT = 8; if (!this.fleeFrom) this.fleeFrom = { x: G.player.x, z: G.player.z }; }
    else if (this.type !== 'player') this.state = this.hostile || this.type === 'cop' ? 'attack' : 'walk';
  }
  umbrella(on) {
    if (!on) { if (this.umb) this.umb.visible = false; return; }
    if (!this.umb) { const T = THREE, g = new T.Group(); const st = new T.Mesh(humanGeos().cyl, lam('#222')); st.scale.set(0.015, 0.75, 0.015); st.position.y = 0.37; g.add(st);
      const can = new T.Mesh(new T.ConeGeometry(0.55, 0.22, 10, 1, true), new T.MeshLambertMaterial({ color: pick([0x1c1c1c, 0xb03a2e, 0x1f618d, 0x7d3c98, 0x117a65]), side: T.DoubleSide })); can.position.y = 0.82; g.add(can);
      g.position.set(0, -0.3, 0); this.H.elL.add(g); this.umb = g; }
    this.umb.visible = true; this.H.shL.rotation.set(-0.5, 0, 0.05); this.H.elL.rotation.x = -1.2; this.umb.rotation.x = 1.6;
  }
  remove() { G.scene.remove(this.H.root); if (this.ragdoll && !this.ragdoll.dead) { this.ragdoll.dispose(); Peds.removeRagdoll(this.ragdoll); } this.removed = true; }
  moveTo(tx, tz, speed, dt) {
    if (this.wounded) speed *= 0.6;
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d < 0.3) { this.spd = lerp(this.spd, 0, 0.2); return d; }
    const th = Math.atan2(dx, dz); this.h += angDiff(this.h, th) * Math.min(1, dt * 8);
    this.spd = lerp(this.spd, speed, Math.min(1, dt * 5));
    this.x += Math.sin(this.h) * this.spd * dt; this.z += Math.cos(this.h) * this.spd * dt;
    return d;
  }
  physics(dt) {
    if (Math.abs(this.vx) + Math.abs(this.vz) > 0.01) { this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= 0.85; this.vz *= 0.85; }
    const r = World.collideCircle(this.x, this.z, 0.35, this.y, this.col); this.x = r.x; this.z = r.z; this.blocked = r.hit;
    const gy = World.groundY(this.x, this.z); this.y = lerp(this.y, gy, Math.min(1, dt * 15));
  }
  update(dt) {
    if (this.ragdoll) {
      if (this.alive) { this.knockT -= dt; if (this.knockT <= 0 && this.ragdoll.speed() < 1.2) this.getUp(); }
      return;
    }
    if (!this.alive || this.inCar || this.inSeq) return;
    this.punchT = Math.max(0, this.punchT - dt * 3);
    const P = G.player, pd2 = this.dist2P();
    let aim = 0;
    if (this.type === 'russel') { this.russel(dt, pd2); }
    else if (this.state === 'oddball') this.oddball(dt, pd2);
    else if (this.state === 'ally') this.allyAI(dt);
    else if (this.handsUpT > 0 && this.type === 'civ' && this.state !== 'flee') { this.handsUpT -= dt; this.spd = lerp(this.spd, 0, 0.2); this.h += angDiff(this.h, Math.atan2(P.x - this.x, P.z - this.z)) * dt * 5; if (this.handsUpT <= 0) { this.state = 'flee'; this.fleeFrom = { x: P.x, z: P.z }; this.fleeT = 10; } }
    else if (this.state === 'walk') this.walk(dt);
    else if (this.state === 'toCar') {
      const c = this.carTarget; if (!c || c.removed || c.driver || c.exploded || CarSeq.busy(c)) { this.state = 'walk'; this.target = null; if (c) c.reserved = null; }
      else { const [dx, dz] = CarSeq.toWorld(c, c.doorLocal[0], c.doorLocal[1]); const d = this.moveTo(dx, dz, 1.5, dt); if (d < 0.5) { this.spd = 0; CarSeq.npcBoard(this, c); return; } }
    }
    else if (this.state === 'flee') {
      const f = this.fleeFrom || P; const dx = this.x - f.x, dz = this.z - f.z, d = Math.hypot(dx, dz) || 1;
      this.moveTo(this.x + dx / d * 6 + Math.sin(this.id + G.t * 0.3) * 2, this.z + dz / d * 6 + Math.cos(this.id + G.t * 0.3) * 2, 5.6, dt);
      if (this.blocked) { this.h += 1.5; }
      this.fleeT -= dt; if (this.fleeT <= 0) { this.state = 'walk'; this.target = null; }
    } else if (this.state === 'attack') aim = this.attack(dt, pd2);
    else if (this.state === 'guard') {
      this.spd = lerp(this.spd, 0, 0.1);
      if (this.hostile && pd2 < this.aggroR * this.aggroR) this.state = 'attack';
      if (pd2 < 100) this.h += angDiff(this.h, Math.atan2(P.x - this.x, P.z - this.z)) * dt * 2;
    } else if (this.state === 'idle') { this.spd = lerp(this.spd, 0, 0.1); this.waitT -= dt; if (this.waitT <= 0) this.state = 'walk'; }
    this.physics(dt);
    this.sync();
    if (pd2 < 110 * 110) animateHuman(this.H, dt, { spd: this.spd, aim, pitch: 0, punch: this.punchT, swing: this.weapon.id === 'bat', cower: this.state === 'flee' && this.spd < 1 });
    if (pd2 < 60 * 60 && this.type === 'civ' && !this.ragdoll && !this.inCar) {
      if (this.panicHands === undefined) { this.panicHands = Math.random() < 0.5; this.onPhone = Math.random() < 0.14; }
      const H = this.H;
      if (this.state === 'flee' && this.spd > 1 && this.panicHands) { H.shL.rotation.set(-2.7, 0, 0.5); H.shR.rotation.set(-2.7, 0, -0.5); H.elL.rotation.x = H.elR.rotation.x = -1.6; H.torso.rotation.x += 0.15; }   // hands over the head, running
      else if (this.onPhone && this.state === 'walk') { if (!H.cell) { H.cell = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.012), MatCache.__cell || (MatCache.__cell = new THREE.MeshLambertMaterial({ color: 0x111111 }))); H.cell.position.set(0.02, -0.33, 0.04); H.elR.add(H.cell); }
        H.cell.visible = true; H.shR.rotation.set(-0.35, 0, -0.35); H.elR.rotation.x = -2.5; H.head.rotation.z = -0.12; }
      else if (H.cell) H.cell.visible = false;
    }
    if (this.state === 'oddball' && pd2 < 110 * 110 && this.oddPose) this.oddPose();
    if (this.handsUpT > 0 && this.state !== 'flee' && pd2 < 110 * 110) { this.H.shL.rotation.set(-2.8, 0, -0.25); this.H.shR.rotation.set(-2.8, 0, 0.25); this.H.elL.rotation.x = this.H.elR.rotation.x = -0.5; }
    if (this.type === 'civ' && pd2 < 90 * 90) this.umbrella((G.rainAmt || 0) > 0.35 && this.id % 3 === 0 && this.state !== 'flee' && !(this.handsUpT > 0));
    if (this.stag && this.stag.t > 0 && !this.ragdoll && !this.inCar) { const k = this.stag.t / 0.35; const r = World.collideCircle(this.x + this.stag.x * dt * 3 * k, this.z + this.stag.z * dt * 3 * k, 0.35, 0); this.x = r.x; this.z = r.z; this.stag.t -= dt; this.H.root.position.x = this.x; this.H.root.position.z = this.z; this.H.torso.rotation.x -= 0.25 * k; }
    if (this.wounded && this.alive && !this.ragdoll && !this.inCar && this.state !== 'dead') { this.H.shL.rotation.set(-0.6, 0, 0.9); this.H.elL.rotation.x = -1.7; this.H.torso.rotation.x += 0.18; this.H.torso.rotation.z = 0.08; if (this.spd > 0.5) this.H.hips.position.y -= Math.abs(Math.sin(this.H.phase)) * 0.03; }
    if (this.flinchT > 0) { this.flinchT -= dt; const k = this.flinchT / 0.28; this.H.torso.rotation.x -= 0.45 * k; this.H.head.rotation.x = -0.4 * k; this.H.shL.rotation.z += 0.6 * k; this.H.shR.rotation.z -= 0.6 * k; this.spd *= 0.6; } else this.H.head.rotation.x = 0;
  }
  walk(dt) {
    if (!this.target) {
      if (this.bi === undefined) { const b = World.blockAt(this.x, this.z); if (b) { this.bi = b.bi; this.bj = b.bj; this.c = 0; } else { this.target = { x: this.home.x + rand(-10, 10), z: this.home.z + rand(-10, 10) }; return; } }
      const [x, z] = World.corner(this.bi, this.bj, this.c); this.target = { x, z };
    }
    const d = this.moveTo(this.target.x, this.target.z, (G.rainAmt || 0) > 0.35 ? 2.1 : 1.45, dt);
    if (d < 0.8) {
      const r = Math.random();
      if (r < 0.1) { this.state = 'idle'; this.waitT = rand(2, 6); }
      if (r < 0.3) { // cross street to a neighbouring block
        const c = this.c; const ox = (c === 1 || c === 2) ? 1 : -1, oz = (c >= 2) ? 1 : -1;
        const [nbi, nbj] = Math.random() < 0.5 ? [this.bi + ox, this.bj] : [this.bi, this.bj + oz];
        if (nbi >= 0 && nbj >= 0 && nbi < CITY.NX && nbj < CITY.N) {
          let best = 0, bd = 1e9; for (let k = 0; k < 4; k++) { const q = World.corner(nbi, nbj, k); const dd = dist2(q[0], q[1], this.x, this.z); if (dd < bd) { bd = dd; best = k; } }
          this.bi = nbi; this.bj = nbj; this.c = best; this.target = null; return;
        }
      }
      this.c = Math.random() < 0.75 ? (this.c + 1) % 4 : (this.c + 3) % 4; this.target = null;
    }
  }
  attack(dt, pd2) {
    const P = G.player; const tx = P.inCar ? P.inCar.x : P.x, tz = P.inCar ? P.inCar.z : P.z;
    const d = Math.sqrt(pd2);
    if (this.type === 'cop' && Wanted.level === 0) { this.state = 'walk'; this.target = null; return 0; }
    if (this.type === 'cop' && Wanted.searching) {   // searching: walk to points around the last known position
      const L = Wanted.lastSeen; if (!this._sp || dist2(this.x, this.z, this._sp.x, this._sp.z) < 4 || G.t - (this._spT || 0) > 12) { this._spT = G.t; this._sp = { x: L.x + rand(-1, 1) * Wanted.searchR() * 0.6, z: L.z + rand(-1, 1) * Wanted.searchR() * 0.6 }; }
      this.moveTo(this._sp.x, this._sp.z, 2.4, dt); if (this.blocked) { this._sp = null; this.h += dt * 3; } return 0;
    }
    if (!P.alive) { this.spd = lerp(this.spd, 0, 0.1); return 0; }
    const th = Math.atan2(tx - this.x, tz - this.z);
    const melee = this.weapon.type === 'melee';
    const want = melee ? 1.3 : (this.type === 'cop' ? 14 : 12);
    const ey = this.y + 1.5;
    const los = d < 90 && World.losClear(this.x, ey, this.z, tx, (P.inCar ? 1 : P.y + 1.3), tz);
    if (d > want || !los) { this.moveTo(tx, tz, d > 30 ? 5.5 : 3.5, dt); if (this.blocked) this.h += (this.id % 2 ? 1 : -1) * dt * 4; }
    else { this.spd = lerp(this.spd, 0, 0.2); this.h += angDiff(this.h, th) * Math.min(1, dt * 10); }
    if (this.type === 'cop' && d < 2.2 && !P.inCar && Wanted.level <= 2) Wanted.arrestNear(dt);
    this.fireCd -= dt;
    if (los && this.fireCd <= 0 && Math.abs(angDiff(this.h, th)) < 0.4) {
      const w = this.weapon;
      if (melee) { if (d < 1.8) { this.punchT = 1; Combat.damagePlayer(w.dmg * 0.7, this.x, this.z, this); Sound.impact(this.x, 1, this.z); } this.fireCd = 1 / w.rate * 1.4; }
      else { Combat.npcShoot(this, tx, tz, d); this.fireCd = (w.auto ? 1 / w.rate : 1 / w.rate * rand(1.4, 2.6)); if (w.auto && Math.random() < 0.15) this.fireCd = rand(0.6, 1.4); }
    }
    return melee ? 0 : (this.weapon.cat >= 3 ? 2 : 1);
  }
  russel(dt, pd2) {
    const P = G.player, L = World.locs.lounge;
    // the smartest man in Port Halcyon: watches traffic and steps back onto his doorstep before anything can hit him
    this.safe = this.safe || { x: this.home.x - L.ox * 2.4, z: this.home.z - L.oz * 2.4 };
    let danger = false;
    for (const c of Vehicles.list) { if (c.speed < 2.5 || c.removed) continue; const dx = this.x - c.x, dz = this.z - c.z; if (dx * dx + dz * dz > 400) continue;
      for (let t = 0; t <= 1.6; t += 0.2) { const fx = c.x + c.vx * t - this.x, fz = c.z + c.vz * t - this.z; if (fx * fx + fz * fz < 9) { danger = true; break; } } if (danger) break; }
    if (danger) this.dodgeT = 2.5; else this.dodgeT = Math.max(0, (this.dodgeT || 0) - dt);
    const tgt = this.dodgeT > 0 ? this.safe : this.home, sp = this.dodgeT > 0 ? 6 : 1.4;
    const dx = tgt.x - this.x, dz = tgt.z - this.z, d = Math.hypot(dx, dz);
    if (d > 0.08) { const m = Math.min(d, sp * dt); this.x += dx / d * m; this.z += dz / d * m; this.spd = d > 0.3 ? sp : 0; } else this.spd = 0;
    if (this.dodgeT > 0 && d > 0.3) this.h += angDiff(this.h, Math.atan2(dx, dz)) * dt * 10;
    else if (pd2 < 64) this.h += angDiff(this.h, Math.atan2(P.x - this.x, P.z - this.z)) * dt * 3; else this.h += angDiff(this.h, this.home.h || 0) * dt;
    animateHuman(this.H, dt, { spd: this.spd, aim: 0, pitch: 0, punch: 0 });
    // a packet of chips every now and then
    this.chipsCd = (this.chipsCd == null ? rand(10, 25) : this.chipsCd) - dt;
    if (this.chipsCd <= 0 && !(this.chipsT > 0)) { this.chipsT = rand(15, 25); this.chipsCd = rand(35, 70); }
    if (this.chipsT > 0) this.chipsT -= dt;
    const chips = this.chipsT > 0 && !(this.dodgeT > 0);
    this.chipsProp(chips);
    if (chips) { this.H.shL.rotation.set(-0.9, 0, 0.15); this.H.elL.rotation.x = -1.1;
      const munch = (G.t % 3.2) / 3.2; const up = munch > 0.75 ? Math.sin((munch - 0.75) / 0.25 * Math.PI) : 0;
      this.H.shR.rotation.set(-0.6 - up * 1.9, 0, -0.1 - up * 0.45); this.H.elR.rotation.x = -0.6 - up * 1.4; this.H.head.rotation.x = up * 0.12; }
    else if (Math.sin(G.t * 0.7) > 0.85 && !(this.dodgeT > 0)) { this.H.shR.rotation.set(-2.5, 0, 0.5); this.H.elR.rotation.x = -1.6; this.H.shL.rotation.set(-2.5, 0, -0.5); this.H.elL.rotation.x = -1.6; }
    if (this.scoldT > 0) { // 'Pour behaviour!' — turns to the player and wags a finger
      this.scoldT -= dt; const P = G.player; if (P) { const want = Math.atan2(P.x - this.x, P.z - this.z); this.h += angDiff(this.h, want) * Math.min(1, dt * 8); this.H.root.rotation.y = this.h; }
      this.chipsProp(false); this.H.shR.rotation.set(-1.35, 0, -0.25); this.H.elR.rotation.set(-1.1, 0, Math.sin(G.t * 16) * 0.35); this.H.shL.rotation.set(0, 0, 0.35); this.H.elL.rotation.x = -1.6; this.H.head.rotation.y = Math.sin(G.t * 9) * 0.18; }
    if (this.dodgeT > 0 && !this._dodgeLine && pd2 < 900) { this._dodgeLine = true; HUD.subtitle('Russel', pick(['Eish! Watch the road, gass!', 'Not today, my friend. Not today.', 'I saw that coming a mile away.']), 2.5); setTimeout(() => this._dodgeLine = false, 8000); }
  }
  chipsProp(on) {
    if (!on) { if (this.chips) this.chips.visible = false; return; }
    if (!this.chips) {
      const T = THREE, g = new T.Group();
      const c = document.createElement('canvas'); c.width = 64; c.height = 96; const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#d4141c'); gr.addColorStop(0.5, '#ff3b30'); gr.addColorStop(1, '#b30f16'); x.fillStyle = gr; x.fillRect(0, 0, 64, 96);
      x.fillStyle = '#ffd60a'; x.beginPath(); x.ellipse(32, 52, 22, 16, 0, 0, TAU); x.fill(); x.fillStyle = '#c0392b'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.fillText('KRUNCHIES', 32, 56);
      x.fillStyle = '#fff'; x.font = 'bold 8px sans-serif'; x.fillText('SALT & VINEGAR', 32, 84); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(6, 4, 6, 88);
      const bag = new T.Mesh(UNIT_BOX, new T.MeshStandardMaterial({ map: new T.CanvasTexture(c), roughness: 0.35, metalness: 0.3 })); bag.scale.set(0.13, 0.19, 0.05); bag.position.set(0, -0.05, 0.05); g.add(bag);
      const top = new T.Mesh(UNIT_BOX, new T.MeshStandardMaterial({ color: 0xd4141c, roughness: 0.4, metalness: 0.3 })); top.scale.set(0.13, 0.02, 0.03); top.position.set(0, 0.05, 0.05); g.add(top);
      g.position.set(0, -0.32, 0.02); this.H.elL.add(g); this.chips = g;
    }
    this.chips.visible = true;
  }
}

const Peds = {
  list: [], ragdolls: [], maxCiv: 40,
  add(p) { this.list.push(p); return p; },
  addRagdoll(r, ped) { r.ped = ped; this.ragdolls.push(r); if (this.ragdolls.length > 16) { const i = this.ragdolls.findIndex(q => q.dead); if (i >= 0) { const q = this.ragdolls[i]; q.dispose(); this.ragdolls.splice(i, 1); } } },
  removeRagdoll(r) { const i = this.ragdolls.indexOf(r); if (i >= 0) this.ragdolls.splice(i, 1); },
  spawnCiv() {
    const P = G.player; const s = World.randomSidewalk(P.x, P.z, 45, 135); if (!s) return;
    this.add(new Ped({ type: 'civ', x: s.x, z: s.z, bi: s.bi, bj: s.bj, c: s.c, look: typeof Gangs !== 'undefined' && Gangs.inHood(s.x, s.z) ? hoodLook() : randomLook() }));
  },
  spawnCop(x, z, weapon, noArmy) { if (!noArmy && Wanted.level >= 5 && Math.random() < 0.4) { const p = this.add(new Ped({ type: 'cop', x, z, look: SOLDIER_LOOK(), weapon: pick(['ar', 'ak', 'lmg']), state: 'attack', hp: 170, acc: 0.5 })); p.soldier = true; p.armor = 100; return p; } return this.add(new Ped({ type: 'cop', x, z, look: COP_LOOK(), weapon: weapon || 'pistol', state: 'attack', hp: 110, acc: 0.3 + Wanted.level * 0.05 })); },
  alarm(x, z, r) { // gunfire etc: nearby civilians flee
    const r2 = r * r;
    for (const p of this.list) if (p.alive && p.type === 'civ' && p.state !== 'attack' && dist2(p.x, p.z, x, z) < r2) { p.state = 'flee'; p.fleeFrom = { x, z }; p.fleeT = rand(8, 15); }
  },
  update(dt) {
    const P = G.player; let civ = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (p.removed) { this.list.splice(i, 1); continue; }
      const d2 = p.dist2P();
      if (!p.mission && p.type !== 'russel' && (d2 > 175 * 175 || (!p.alive && d2 > 120 * 120))) { p.remove(); this.list.splice(i, 1); continue; }
      if (p.type === 'civ' && p.alive) civ++;
      p.update(dt);
    }
    const want = Math.round(this.maxCiv * (G.nightAmt > 0.6 ? 0.6 : 1));
    if (civ < want && G.frame % 6 === 0) this.spawnCiv();
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const r = this.ragdolls[i]; r.update(dt);
      if (r.dead && (r.life > 40 || dist2(r.p[6], r.p[8], P.x, P.z) > 160 * 160)) { r.dispose(); this.ragdolls.splice(i, 1); }
    }
  },
  clearAll() { this.list.forEach(p => p.remove()); this.list = []; this.ragdolls.forEach(r => r.dispose()); this.ragdolls = []; }
};

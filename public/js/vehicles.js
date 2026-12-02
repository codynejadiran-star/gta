'use strict';
/* ================= Vehicles: tyre-slip physics, models, traffic AI ================= */
const GLASS_MAT = () => MatCache.__glass || (MatCache.__glass = G.envMap ? new THREE.MeshPhysicalMaterial({ color: 0x1b2633, metalness: 0.1, roughness: 0.04, envMap: G.envMap, envMapIntensity: 1.2, transparent: true, opacity: 0.78, clearcoat: 1 }) : new THREE.MeshPhongMaterial({ color: 0x1a2430, shininess: 120, specular: 0x8899aa, transparent: true, opacity: 0.82 }));
const CHROME_MAT = () => MatCache.__chrome || (MatCache.__chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.75, roughness: 0.2, envMap: G.envMap || null, envMapIntensity: 1.2, emissive: 0x222326 }));
const SIDEWALL_MAT = () => MatCache.__side || (MatCache.__side = new THREE.MeshStandardMaterial({ map: Tex.sidewall(), roughness: 0.85, metalness: 0 }));
const CHAR_MAT = () => MatCache.__char || (MatCache.__char = new THREE.MeshLambertMaterial({ color: 0x1a1a1a }));
const TIRE_MAT = () => MatCache.__tire || (MatCache.__tire = new THREE.MeshLambertMaterial({ color: 0xffffff, map: Tex.tread() }));
const RIMSPORT_MAT = () => MatCache.__rims || (MatCache.__rims = new THREE.MeshPhongMaterial({ map: Tex.rim(true), shininess: 90, specular: 0x888888 }));
const RIMFACE_MAT = () => MatCache.__rimf || (MatCache.__rimf = new THREE.MeshPhongMaterial({ map: Tex.rim(), shininess: 60, specular: 0x666666 }));
const GRILLE_MAT = () => MatCache.__gr || (MatCache.__gr = new THREE.MeshLambertMaterial({ map: Tex.grille() }));
const CRACK_MAT = () => MatCache.__crk || (MatCache.__crk = new THREE.MeshPhongMaterial({ color: 0xffffff, map: Tex.crack(), shininess: 90, specular: 0x8899aa, transparent: true, opacity: 0.88 }));
const PLATE_MAT = (i) => MatCache['__pl' + i] || (MatCache['__pl' + i] = new THREE.MeshLambertMaterial({ map: Tex.plate(i) }));
const RIM_MAT = () => MatCache.__rim || (MatCache.__rim = new THREE.MeshPhongMaterial({ color: 0xb8bcc2, shininess: 80 }));
const HEAD_MAT = () => MatCache.__head || (MatCache.__head = new THREE.MeshLambertMaterial({ color: 0xffffee, emissive: 0xfff4d0, emissiveIntensity: 0.3 }));
const TAIL_MAT = () => MatCache.__tail || (MatCache.__tail = new THREE.MeshLambertMaterial({ color: 0x990000, emissive: 0xff1010, emissiveIntensity: 0.4 }));
let WHEEL_GEO = null;
const paintMat = (c) => { const k = 'paint' + c; return MatCache[k] || (MatCache[k] = G.envMap ? new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, reflectivity: 0.5, envMap: G.envMap, envMapIntensity: 0.6 }) : new THREE.MeshPhongMaterial({ color: c, shininess: 120, specular: 0x9a9a9a })); };

const GEO_CACHE = {};
function extrudeProfile(key, pts, width, bevel = 0.05) {
  if (GEO_CACHE[key]) return GEO_CACHE[key];
  const T = THREE, sh = new T.Shape();
  pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y)); sh.closePath();
  const d = Math.max(0.04, width - 2 * bevel);
  const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2, curveSegments: 4, steps: 1 });
  g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2);
  return (GEO_CACHE[key] = g);
}
// reshape a slab-sided extrusion into something car-like: rounded corners in plan, rolled shoulders, tucked sills, tumblehome glass
function sculpt(key, g, f) {
  const k = key + '~s'; if (GEO_CACHE[k]) return GEO_CACHE[k];
  const q = g.clone(), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * f(p.getY(i), p.getZ(i))); q.computeVertexNormals(); q.computeBoundingSphere();
  return (GEO_CACHE[k] = q);
}
// side-profile parameters: low = body height above sill, cowl/rear = windscreen/rear-glass base (fraction of half length), wind/rearRun = glass rake (m)
const CAR_STYLE = {
  sedan: { r: 0.34, low: 0.55, cowl: 0.3, wind: 0.7, rear: -0.55, rearRun: 0.55, hood: 0.1, tail: 0.04 },
  taxi: { r: 0.34, low: 0.55, cowl: 0.3, wind: 0.7, rear: -0.55, rearRun: 0.55, hood: 0.1, tail: 0.04 },
  police: { r: 0.35, low: 0.58, cowl: 0.3, wind: 0.7, rear: -0.55, rearRun: 0.55, hood: 0.1, tail: 0.04, sport: 1 },
  hatch: { r: 0.32, low: 0.58, cowl: 0.38, wind: 0.62, rear: -0.92, rearRun: 0.22, hood: 0.12, tail: 0.02 },
  coupe: { r: 0.35, low: 0.46, cowl: 0.26, wind: 0.8, rear: -0.6, rearRun: 1.0, hood: 0.13, tail: 0.02, sport: 2 },
  muscle: { r: 0.36, low: 0.56, cowl: 0.14, wind: 0.55, rear: -0.5, rearRun: 0.72, hood: 0.04, tail: 0, sport: 2 },
  super: { r: 0.36, low: 0.4, cowl: 0.45, wind: 0.95, rear: -0.38, rearRun: 1.05, hood: 0.17, tail: 0, sport: 3 },
  roadster: { r: 0.34, low: 0.46, cowl: 0.2, wind: 0.32, rear: -0.6, rearRun: 0.2, hood: 0.1, tail: 0.02, sport: 2, open: true },
  suv: { r: 0.42, low: 0.78, cowl: 0.46, wind: 0.55, rear: -0.93, rearRun: 0.15, hood: 0.07, tail: 0.02 },
  pickup: { r: 0.42, low: 0.74, cowl: 0.42, wind: 0.5, rear: -0.04, rearRun: 0.08, hood: 0.08, tail: 0 },
  van: { r: 0.4, low: 0.82, cowl: 0.78, wind: 0.45, rear: -0.96, rearRun: 0.06, hood: 0.1, tail: 0 }
};
const gf0x0 = (S, L2) => S.cowl * L2, gr0x0 = (S, L2) => S.rear * L2;
function makeCarMesh(def, color) {
  const T = THREE, root = new T.Group(), body = new T.Group(); root.add(body);
  const { L, W, H } = def, bs = def.body, L2 = L / 2;
  const big = bs === 'bus' || bs === 'truck' || bs === 'armored';
  const S = big ? { r: 0.55, sport: 0 } : Object.assign({}, CAR_STYLE[bs], def.style || {}); const kit = def.kit || '';
  const r = S.r, sport = S.sport || 0;
  const paint = def.ufo ? (MatCache.__mirror || (MatCache.__mirror = new T.MeshPhysicalMaterial({ color: 0xe6ecf4, metalness: 1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: G.envMap || null, envMapIntensity: 1.7, emissive: 0x1a1f26 }))) : paintMat(color), dark = lam('#141416'), trim = lam('#2a2c30'), glass = GLASS_MAT();
  const parts = [];
  const glassParts = [], headParts = [], thrusters = [];
  const add = (geo, m, x = 0, y = 0, z = 0) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; body.add(b); if (m === paint) parts.push(b); if (m === glass) glassParts.push(b); if (m === HEAD_MAT()) headParts.push(b); return b; };
  const box = (w, h, d, x, y, z, m) => { const b = add(UNIT_BOX, m, x, y, z); b.scale.set(w, h, d); return b; };
  const wb = L * (big ? 0.58 : 0.62) / 2;
  const base = big ? r * 0.55 : r * 0.55, ar = r + 0.09;
  const yb = big ? 2 * r + 0.3 : base + S.low;
  const yf = r + ar + 0.1; // fender crest
  const keys = big ? [[-1, yb], [1, yb]] : [[-1, yb - S.tail], [-0.84, yb], [S.cowl, yb], [0.84, yb - S.hood], [1, yb - S.hood - 0.1]];
  const topY = (z) => {
    const u = clamp(z / L2, -1, 1); let y = yb;
    for (let i = 0; i < keys.length - 1; i++) if (u >= keys[i][0] && u <= keys[i + 1][0]) { const t = (u - keys[i][0]) / (keys[i + 1][0] - keys[i][0] || 1); y = lerp(keys[i][1], keys[i + 1][1], t * t * (3 - 2 * t)); }
    if (!big) for (const zw of [wb, -wb]) { const d = Math.abs(z - zw); const bump = d < ar ? yf : yf - Math.pow((d - ar) / 0.45, 2) * 0.3; if (bump > y) y = bump; }
    return y;
  };
  // ---- lower body: side profile with arches cut out ----
  const pts = [[-L2 + 0.12, base], [-L2, base + 0.16]];
  for (let i = 0; i <= 40; i++) { const z = -L2 + 0.02 + (L - 0.04) * i / 40; pts.push([z, topY(z)]); }
  pts.push([L2, base + 0.16], [L2 - 0.12, base]);
  for (const zw of [wb, -wb]) { pts.push([zw + ar, base], [zw + ar, r]); for (let k = 1; k < 12; k++) { const t = k / 12 * Math.PI; pts.push([zw + Math.cos(t) * ar, r + Math.sin(t) * ar]); } pts.push([zw - ar, r], [zw - ar, base]); }
  const pk = big ? 0.03 : sport >= 3 ? 0.2 : sport >= 2 ? 0.15 : bs === 'suv' || bs === 'van' || bs === 'pickup' ? 0.07 : 0.11, tk = big ? 0 : sport >= 2 ? 0.1 : 0.075;
  const bodyShape = (y, z) => { const u = Math.abs(z) / L2, plan = u > 0.62 ? Math.pow((u - 0.62) / 0.38, 2) * pk : 0, sh = tk * smooth(clamp((y - (yb - 0.28)) / 0.4, 0, 1)), sill = 0.05 * clamp(1 - (y - base) / 0.16, 0, 1); return 1 - plan - sh - sill; };
  const glassShape = (y) => 1 - (sport >= 3 ? 0.27 : sport >= 2 ? 0.23 : 0.19) * clamp((y - yb) / Math.max(0.2, H - yb), 0, 1);
  add(def.ufo ? extrudeProfile(def.id + 'body', pts, W, 0.07) : sculpt(def.id + 'body', extrudeProfile(def.id + 'body', pts, W, 0.07), bodyShape), paint);
  // inner wheel-well liners keep you from seeing through the car
  for (const zw of [wb, -wb]) box(W - 0.75, ar * 0.9, ar * 1.8, 0, r + ar * 0.45, zw, dark);
  // ---- greenhouse ----
  let gf1 = 0, gr1 = 0; const gf0x = () => S.cowl * L2, gr0x = () => S.rear * L2;
  if (!big) {
    const gf0 = S.cowl * L2, gr0 = S.rear * L2; gf1 = gf0 - S.wind; gr1 = gr0 + S.rearRun;
    if (def.ufo) {
      const bub = new T.Mesh(new T.SphereGeometry(1, 28, 16, 0, TAU, 0, Math.PI / 2), new T.MeshPhysicalMaterial({ color: 0x9fd8ff, metalness: 0.1, roughness: 0.02, transparent: true, opacity: 0.45, envMap: G.envMap || null, envMapIntensity: 1.6, clearcoat: 1 }));
      bub.scale.set(W * 0.4, H - yb + 0.05, L * 0.3); bub.position.set(0, yb - 0.04, -0.15); body.add(bub); glassParts.push(bub);
      for (const s of [1, -1]) box(0.45, 0.4, 0.45, s * 0.36, yb + 0.05, -0.35, lam('#1b1d22'));
    } else if (S.open) {
      add(extrudeProfile(def.id + 'ws', [[gf0, topY(gf0) - 0.02], [gf0 - 0.28, yb + 0.34], [gf0 - 0.34, yb + 0.34], [gf0 - 0.06, topY(gf0) - 0.02]], W * 0.84, 0.02), glass);
      box(0.5, 0.5, 0.45, 0.38, yb + 0.12, gf0 - 0.85, dark); box(0.5, 0.5, 0.45, -0.38, yb + 0.12, gf0 - 0.85, dark);
      box(W * 0.8, 0.05, 1.0, 0, yb - 0.02, gf0 - 0.85, lam('#3a2a20'));
      box(0.38, 0.06, 0.06, 0, yb + 0.15, gf0 - 0.35, trim);
    } else {
      add(sculpt(def.id + 'gl', extrudeProfile(def.id + 'gl', [[gr0, topY(gr0) - 0.03], [gr1, H - 0.05], [gf1, H - 0.05], [gf0, topY(gf0) - 0.03]], W * 0.8, 0.04), glassShape), glass);
      add(sculpt(def.id + 'roof', extrudeProfile(def.id + 'roof', [[gr1 - 0.04, H - 0.09], [gr1 + 0.08, H], [gf1 - 0.08, H], [gf1 + 0.04, H - 0.09]], W * 0.83, 0.03), glassShape), paint);
      { const pg = GEO_CACHE[def.id + 'pil'] || (GEO_CACHE[def.id + 'pil'] = (() => { const b = new T.BoxGeometry(W * 0.81, H - yb - 0.06, 0.09, 1, 4, 1); b.translate(0, (H + yb) / 2 - 0.03, (gr1 + gf1) / 2); return sculpt(def.id + 'pilS', b, glassShape); })()); add(pg, dark); }
      if (bs === 'van') { const z0 = gr0 + 0.05, z1 = gf1 - 1.0, vg = GEO_CACHE[def.id + 'vanb'] || (GEO_CACHE[def.id + 'vanb'] = (() => { const b = new T.BoxGeometry(W * 0.82, H - yb - 0.08, z1 - z0, 1, 4, 1); b.translate(0, (H + yb) / 2 - 0.04, (z0 + z1) / 2); return sculpt(def.id + 'vanS', b, glassShape); })()); add(vg, paint); }
    }
    // mirrors
    { const mx = W / 2 * (1 - tk * 0.85); for (const s of [1, -1]) { box(0.14, 0.09, 0.16, s * (mx + 0.05), yb + 0.12, gf0 - 0.15, paint); box(0.06, 0.04, 0.12, s * (mx - 0.01), yb + 0.08, gf0 - 0.12, dark); } }
  } else {
    const top = H;
    if (bs === 'truck') { const cabL = 2.2, cz = L2 - cabL / 2; box(W, H * 0.8 - yb, cabL, 0, (yb + H * 0.8) / 2, cz, paint); box(W * 0.9, H * 0.22, 0.05, 0, H * 0.66, L2 + 0.01, glass); box(W * 1.005, H * 0.18, cabL * 0.5, 0, H * 0.66, cz + 0.3, glass); box(W, H - yb, L - cabL - 0.3, 0, (yb + H) / 2, -cabL / 2 - 0.15, lam('#e4e4e4')); }
    else if (bs === 'bus') { box(W, top - yb, L, 0, (yb + top) / 2, 0, paint); box(W * 1.005, 0.95, L * 0.92, 0, H * 0.66, 0, glass); box(W * 0.95, 1.3, 0.05, 0, H * 0.58, L2 + 0.01, glass); box(W * 1.01, 0.12, L, 0, yb + 0.15, 0, lam('#f1c40f')); }
    else if (def.tank) { // main battle tank hull: low upper deck, sloped glacis, full-length tracks
      const trk = lam('#1c1d19'), steel = lam('#2b2e26');
      box(W * 0.78, top - yb, L * 0.8, 0, (yb + top) / 2, -L * 0.06, paint);
      const gl = box(W * 0.78, 0.14, 1.9, 0, top - 0.38, L2 - 0.95, paint); gl.rotation.x = 0.36;
      box(W * 1.02, 0.08, L * 0.97, 0, yb + 0.02, 0, paint);                                  // fenders over the tracks
      for (const s of [1, -1]) {
        box(0.78, 1.16, L * 0.94, s * (W / 2 - 0.37), 0.62, 0, trk);                             // track run
        const nose = box(0.78, 0.5, 0.9, s * (W / 2 - 0.37), 0.78, L2 - 0.2, trk); nose.rotation.x = -0.6;
        const tail = box(0.78, 0.5, 0.8, s * (W / 2 - 0.37), 0.78, -L2 + 0.2, trk); tail.rotation.x = 0.6;
        for (let k = 0; k < 6; k++) { const wz = -L2 + 0.95 + k * (L - 1.9) / 5; const rw = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18); g.rotateZ(Math.PI / 2); return g; })()), steel, s * (W / 2 + 0.03), 0.48, wz); rw.scale.set(0.06, 0.38, 0.38); }
        box(0.3, 0.22, L * 0.6, s * (W / 2 - 0.15), yb + 0.17, -0.4, steel);                    // stowage bins
      }
      box(W * 0.5, 0.18, 0.5, 0, top + 0.05, -L2 + 0.55, steel);                                // engine deck grille
      for (const s of [1, -1]) box(0.22, 0.12, 0.08, s * (W / 2 - 0.5), yb + 0.12, L2 + 0.01, HEAD_MAT());
    }
    else { box(W, top - yb, L, 0, (yb + top) / 2, 0, paint); box(W * 0.9, 0.5, 0.05, 0, H * 0.72, L2 + 0.01, glass); box(W * 1.005, 0.28, 0.7, 0, H * 0.74, L2 - 0.8, glass); box(W * 1.01, 0.3, L * 0.5, 0, H * 0.45, -0.5, lam('#4b5a3a')); }
    box(W - 0.9, 0.35, L * 0.92, 0, r + 0.1, 0, dark);
  }
  // ---- front & rear details ----
  const ny = topY(L2), ty = topY(-L2);
  const pl = PLATE_MAT(Math.floor(Math.random() * 8));
  if (!def.noGrille) box(W * (sport >= 2 ? 0.62 : 0.5), Math.max(0.08, (ny - base) * 0.32), 0.03, 0, base + (ny - base) * (sport >= 2 ? 0.3 : 0.45), L2 + 0.03, GRILLE_MAT());
  box(0.5, 0.11, 0.02, 0, base + 0.1, L2 + 0.06, pl); box(0.5, 0.11, 0.02, 0, base + 0.2, -L2 - 0.06, pl).rotation.y = Math.PI;
  const NW = W * (1 - pk * 0.8);   // the nose and tail are narrower than the doors now
  const hz = big ? L2 + 0.02 : L2 - 0.08, hy = big ? yb - 0.15 : ny - 0.06;
  if (kit === 'track') for (const s of [1, -1]) for (const k of [0, 1, 2]) box(0.05, 0.11, 0.16, s * (NW / 2 - 0.22 - k * 0.09), hy - 0.02, hz - k * 0.03, HEAD_MAT());      // triple vertical slits
  else if (kit === 'longtail') for (const s of [1, -1]) { box(0.55, 0.03, 0.2, s * (NW / 2 - 0.36), hy + 0.01, hz - 0.04, HEAD_MAT()).rotation.y = s * 0.12; }   // long slim almond lamps
  else if (kit === 'stealth') for (const s of [1, -1]) { box(0.36, 0.018, 0.14, s * (NW / 2 - 0.3), hy, hz, HEAD_MAT()).rotation.z = s * 0.18; }           // razor-thin blades
  else if (kit === 'grand') for (const s of [1, -1]) for (const k of [0, 1]) box(0.16, 0.06, 0.16, s * (NW / 2 - 0.22 - k * 0.2), hy - 0.01, hz - k * 0.04, HEAD_MAT());  // twin quad projectors
  else if (kit === 'skyline') for (const s of [1, -1]) { box(0.4, 0.035, 0.14, s * (NW / 2 - 0.35), hy - 0.02, hz - 0.03, HEAD_MAT()); }
  else for (const s of [1, -1]) box(sport >= 2 ? 0.42 : 0.34, sport >= 2 ? 0.05 : 0.1, 0.18, s * (NW / 2 - 0.3), hy, hz, HEAD_MAT());
  const tailMat = TAIL_MAT().clone(), revMat = new T.MeshLambertMaterial({ color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0 });
  if (kit === 'longtail') for (const s of [1, -1]) for (const k of [0, 1]) { const c = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18); g.rotateZ(Math.PI / 2); return g; })()), tailMat, s * (NW / 2 - 0.25 - k * 0.24), ty - 0.1, -L2 - 0.02); c.scale.set(0.04, 0.075, 0.075); c.rotation.y = Math.PI / 2; }   // quad round tail lamps
  else if (kit === 'track') { for (const s of [1, -1]) { box(0.05, 0.2, 0.05, s * (NW / 2 - 0.2), ty - 0.12, -L2 - 0.02, tailMat); box(0.3, 0.04, 0.05, s * (NW / 2 - 0.35), ty - 0.04, -L2 - 0.02, tailMat); } }  // bracket-shaped tails
  else if (kit === 'stealth') { for (const s of [1, -1]) box(NW * 0.4, 0.025, 0.05, s * NW * 0.24, ty - 0.06, -L2 - 0.02, tailMat).rotation.z = -s * 0.12; }  // shallow V of light
  else if (sport >= 2 || bs === 'police') box(NW * 0.84, 0.05, 0.05, 0, ty - 0.07, -L2 - 0.02, tailMat);
  else for (const s of [1, -1]) box(0.34, 0.1, 0.05, s * (NW / 2 - 0.27), (big ? yb : ty) - 0.08, -L2 - 0.02, tailMat);
  for (const s of [1, -1]) box(0.1, 0.05, 0.04, s * (NW / 2 - 0.55), (big ? yb : ty) - 0.15, -L2 - 0.025, revMat);
  if (!big) {
    box(NW * 0.94, 0.04, 0.28, 0, base + 0.02, L2 - 0.08, dark);                       // splitter
    box(NW * 0.8, 0.1, 0.22, 0, base + 0.05, -L2 + 0.08, dark);                         // diffuser
    for (const s of [1, -1]) box(0.06, 0.09, 2 * wb - 2 * ar - 0.1, s * (W / 2 + 0.01), base + 0.05, 0, dark);   // side skirts
    for (const s of sport >= 2 ? [0.3, -0.3, 0.45, -0.45] : [0.4]) { const e = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 14); g.rotateZ(Math.PI / 2); return g; })()), RIM_MAT(), s * W / 2.2, base + 0.08, -L2 - 0.03); e.scale.set(0.12, 0.045, 0.045); e.rotation.y = Math.PI / 2; }
  }
  if (bs === 'super' && (kit === 'wedge' || kit === '')) { for (const s of [1, -1]) { box(0.05, 0.22, 0.08, s * 0.55, ty + 0.12, -L2 + 0.32, dark); box(0.03, 0.2, 0.55, s * (W / 2 + 0.005), base + 0.32, -wb + ar + 0.4, dark); } box(W * 0.95, 0.04, 0.34, 0, ty + 0.25, -L2 + 0.3, dark); box(0.04, 0.12, 0.34, W * 0.47, ty + 0.22, -L2 + 0.3, dark); box(0.04, 0.12, 0.34, -W * 0.47, ty + 0.22, -L2 + 0.3, dark); }
  // door shut lines, handles and (on supercars) hood vents and haunch intakes: the little things that read as "car"
  if (!big && !def.ufo && !def.glider) {
    const dl = MatCache.__doorline || (MatCache.__doorline = new T.MeshBasicMaterial({ color: 0x0a0a0a })), hh = yb - base - 0.16, four = /sedan|taxi|police|suv|hatch/.test(bs) && !S.open;
    const zA = S.cowl * L2 - 0.02, zB = four ? (S.cowl * L2 + S.rear * L2) / 2 : S.rear * L2 + 0.25, zC = four ? S.rear * L2 + 0.12 : null;
    for (const s of [1, -1]) { const x = s * (W / 2 * (1 - tk * 0.3) + 0.004);
      for (const z of [zA, zB, zC]) if (z != null) box(0.006, hh, 0.014, x, base + 0.08 + hh / 2, z, dl);
      box(0.02, 0.025, 0.12, s * (W / 2 * (1 - tk * 0.55) + 0.008), yb - 0.1, zA - 0.25, trim); if (four) box(0.02, 0.025, 0.12, s * (W / 2 * (1 - tk * 0.55) + 0.008), yb - 0.1, zB - 0.25, trim); }
    if (sport >= 3 && !/track|stealth|skyline|aerovane|glide/.test(kit) && !def.wing) {
      const hz2 = L2 * 0.6; for (const s of [1, -1]) box(0.3, 0.014, 0.26, s * 0.3, topY(hz2) + 0.004, hz2, dark);
      for (const s of [1, -1]) { const ib = box(0.025, (yb - base) * 0.42, 0.5, s * (W / 2 * (1 - pk * 0.15) + 0.002), base + (yb - base) * 0.5, -wb + ar + 0.35, dark); ib.rotation.y = -s * 0.1; }
    }
  }
  if (kit === 'track') { // Corsi Apex: cab-forward track car — roof scoop, shark fin, canards, louvered fenders, twin-tower wing, centre exhausts
    const carbon = MatCache.__carbon || (MatCache.__carbon = new T.MeshStandardMaterial({ map: Tex.carbon(), metalness: 0.3, roughness: 0.25, envMap: G.envMap || null, envMapIntensity: 0.8 }));
    box(0.34, 0.16, 0.5, 0, H + 0.06, gr1 - 0.1, carbon); box(0.3, 0.12, 0.03, 0, H + 0.07, gr1 + 0.16, dark);
    box(0.04, 0.24, 1.2, 0, topY(-L2 * 0.45) + 0.1, -L2 * 0.45, paint);
    for (const s of [1, -1]) { for (const k of [0, 1]) box(0.32, 0.02, 0.14, s * (NW / 2 - 0.05), base + 0.22 + k * 0.1, L2 - 0.18, carbon); for (let k = 0; k < 5; k++) box(0.34, 0.02, 0.05, s * (W / 2 - 0.35), topY(wb) + 0.005, wb - 0.2 + k * 0.09, dark); box(0.08, 0.32, 0.6, s * (W / 2 + 0.02), base + 0.28, -wb + ar + 0.38, carbon); }
    for (const s of [1, -1]) box(0.05, 0.36, 0.14, s * 0.35, ty + 0.2, -L2 + 0.32, carbon);
    box(W * 1.04, 0.05, 0.48, 0, ty + 0.42, -L2 + 0.24, carbon); for (const s of [1, -1]) box(0.03, 0.26, 0.55, s * W * 0.52, ty + 0.36, -L2 + 0.24, carbon);
    for (const s of [0.09, -0.09]) { const e = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18); g.rotateZ(Math.PI / 2); return g; })()), CHROME_MAT(), s, ty - 0.02, -L2 - 0.03); e.scale.set(0.12, 0.06, 0.06); e.rotation.y = Math.PI / 2; }
    box(NW * 0.98, 0.05, 0.4, 0, base + 0.02, L2 - 0.05, carbon);
  }
  if (kit === 'longtail') { // Vespera Hyperion: elegant long-tail GT — chrome window line, fender strakes, ducktail, side gills
    const ch = CHROME_MAT();
    for (const s of [1, -1]) { box(0.012, 0.025, (gf0x() - gr0x()) * 0.95, s * (W * 0.41), yb + 0.02, (gf0x() + gr0x()) / 2, ch); for (let k = 0; k < 3; k++) box(0.02, 0.025, 0.32, s * (W / 2 + 0.008), base + 0.35 + k * 0.06, wb - ar - 0.25, ch); box(0.02, 0.05, L * 0.62, s * (W / 2 + 0.01), base + 0.2, -0.1, dark); }
    box(NW * 0.9, 0.035, 0.24, 0, ty + 0.05, -L2 + 0.1, paint);
    box(NW * 0.35, Math.max(0.1, (ny - base) * 0.38), 0.03, 0, base + (ny - base) * 0.42, L2 + 0.04, ch);
    for (const s of [0.42, -0.42]) { const e = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18); g.rotateZ(Math.PI / 2); return g; })()), CHROME_MAT(), s * W / 1.4, base + 0.1, -L2 - 0.03); e.scale.set(0.14, 0.05, 0.05); e.rotation.y = Math.PI / 2; }
  }
  if (kit === 'stealth') { // Helion Obsidian X: faceted stealth wedge — dorsal fins, hood vents, extended blade splitter, angled side panels
    const facet = MatCache.__facet || (MatCache.__facet = new T.MeshStandardMaterial({ color: 0x15161a, metalness: 0.6, roughness: 0.35, envMap: G.envMap || null, envMapIntensity: 0.9 }));
    for (const s of [1, -1]) { box(0.04, 0.26, L * 0.36, s * 0.3, ty + 0.17, -L2 + L * 0.2, paint).rotation.z = s * 0.25; const p = box(0.05, (yb - base) * 0.6, L * 0.45, s * (W / 2 + 0.02), base + (yb - base) * 0.45, -0.25, facet); p.rotation.z = s * 0.22; for (const k of [0, 1]) box(0.24, 0.02, 0.1, s * 0.3, topY(L2 * 0.55) + 0.01, L2 * 0.55 - k * 0.16, dark); }
    box(NW * 1.02, 0.025, 0.45, 0, base, L2 + 0.05, facet); box(NW * 1.02, 0.04, 0.32, 0, ty + 0.3, -L2 + 0.14, facet);
  }
  if (kit === 'skyline') { // Ampere Skyline: smooth grille-less nose, dark glass targa roof, slim LED lamps, full-width tail light, thruster hidden behind the plate
    const glassTop = MatCache.__skyG || (MatCache.__skyG = new T.MeshPhongMaterial({ color: 0x0b0e12, shininess: 120, specular: 0x8899aa, envMap: G.envMap || null, reflectivity: 0.5 }));
    box(W * 0.62, 0.035, Math.max(0.4, gf1 - gr1 + 0.25), 0, H + 0.005, (gf1 + gr1) / 2, glassTop);                       // targa roof panel
    for (const s of [1, -1]) box(0.38, 0.03, 0.12, s * (NW / 2 - 0.34), ny - 0.07, L2 - 0.1, MatCache.__led || (MatCache.__led = new T.MeshBasicMaterial({ color: 0xf2f8ff })));   // slim LED strips
    box(NW * 0.92, 0.035, 0.04, 0, ty - 0.05, -L2 - 0.015, new T.MeshBasicMaterial({ color: 0xff2030 }));                    // full-width tail bar
    box(NW * 0.7, 0.04, 0.22, 0, ty + 0.02, -L2 + 0.12, paint);                                                               // small lip spoiler
    thrusters.length = 0;
    const plate = new T.Group(); plate.position.set(0, ty - 0.22, -L2 - 0.03); body.add(plate); const pm = new T.Mesh(new T.BoxGeometry(0.52, 0.12, 0.02), new T.MeshLambertMaterial({ color: 0xf2f2f2 })); pm.position.y = -0.06; plate.add(pm);   // flips down to reveal the nozzle
    const ring = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.2, 16, 1, true), MatCache.__sky || (MatCache.__sky = new T.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.8, roughness: 0.3 }))); ring.rotation.x = Math.PI / 2; ring.position.set(0, ty - 0.28, -L2 + 0.05); body.add(ring);
    const flame = new T.Mesh(new T.ConeGeometry(0.15, 1.5, 14, 1, true), new T.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); flame.rotation.x = -Math.PI / 2; flame.position.set(0, ty - 0.28, -L2 - 0.75); flame.visible = false; body.add(flame); thrusters.push(flame); thrusters.plate = plate;
    // RCS: four lift jets underneath and two attitude jets on each flank
    const jet = (x, y, z, rx, rz, len) => { const n = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 0.06, 10), MatCache.__sky); n.position.set(x, y, z); n.rotation.set(rx, 0, rz); body.add(n);
      const f = new T.Mesh(new T.ConeGeometry(0.09, len, 10, 1, true), flame.material); f.position.set(x, y, z); f.rotation.set(rx, 0, rz); f.translateY(-len / 2 - 0.03); f.visible = false; body.add(f); return f; };
    thrusters.bottom = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => jet(sx * (W / 2 - 0.35), base + 0.02, sz * (wb - 0.15), 0, 0, 0.9));
    thrusters.left = [wb * 0.6, -wb * 0.6].map(z => jet(W / 2 + 0.01, base + 0.32, z, 0, Math.PI / 2, 0.6));
    thrusters.right = [wb * 0.6, -wb * 0.6].map(z => jet(-W / 2 - 0.01, base + 0.32, z, 0, -Math.PI / 2, 0.6));
    thrusters.nose = jet(0, base + 0.05, L2 - 0.3, 0, 0, 0.6); thrusters.tail = jet(0, base + 0.05, -L2 + 0.3, 0, 0, 0.6);
  }
  if (kit === 'aerovane') { // Halcyon Aerovane: retro-future coupe with glowing hub rings that become hover pads
    const chrome = CHROME_MAT(), glowM = (o) => new T.MeshBasicMaterial({ color: def.glow || 0x47fff0, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    box(NW * 0.9, 0.025, 0.04, 0, ny - 0.05, L2 + 0.01, new T.MeshBasicMaterial({ color: def.glow || 0x47fff0 })); box(NW * 0.9, 0.03, 0.04, 0, ty - 0.06, -L2 - 0.02, new T.MeshBasicMaterial({ color: def.glow || 0x47fff0 }));
    for (const s of [1, -1]) { box(0.02, 0.03, L * 0.8, s * (W / 2 + 0.01), base + (ny - base) * 0.62, 0, chrome); const fin = box(0.05, 0.28, 0.6, s * (W / 2 - 0.2), ty + 0.15, -L2 + 0.35, paint); fin.rotation.z = s * 0.35; }
  }
  if (kit === 'glide') { // Halcyon Glide: smooth pod-like coupe, light blade wrapping the nose and tail
    const lb = new T.MeshBasicMaterial({ color: def.glow || 0xb48cff });
    box(NW * 0.95, 0.03, 0.04, 0, ny - 0.04, L2 + 0.01, lb); box(NW * 0.95, 0.03, 0.04, 0, ty - 0.04, -L2 - 0.02, lb);
    for (const s of [1, -1]) box(0.02, 0.03, L * 0.85, s * (W / 2 + 0.01), base + 0.14, 0, lb);
  }
  if (kit === 'grand') box(0.6, 0.02, 0.6, 0, H + 0.005, (gr1 + gf1) / 2, MatCache.__carbon || lam('#222'));
  if (bs === 'coupe') box(NW * 0.84, 0.05, 0.26, 0, ty + 0.05, -L2 + 0.16, paint);
  if (def.wing === 2) { for (const s of [1, -1]) box(0.04, 0.32, 0.12, s * 0.6, ty + 0.2, -L2 + 0.3, dark); box(W * 1.0, 0.05, 0.42, 0, ty + 0.38, -L2 + 0.28, CHROME_MAT()); box(W * 0.98, 0.03, 0.4, 0, ty + 0.405, -L2 + 0.28, paint); }
  if (def.wing === 1) { box(NW * 0.86, 0.03, 0.28, 0, ty + 0.03, -L2 + 0.18, dark); for (const s of [1, -1]) box(0.05, 0.16, 1.0, s * (W / 2 - 0.25), topY(-wb) + 0.05, -wb, dark); }
  let activeWing = null;
  if (def.wing === 4) { // Aurelian Meridian: two-tone gold/carbon, central spine, light bars, active wing
    const carbon = MatCache.__carbon || (MatCache.__carbon = new T.MeshStandardMaterial({ map: Tex.carbon(), metalness: 0.3, roughness: 0.25, envMap: G.envMap || null, envMapIntensity: 0.8 }));
    const gold = MatCache.__gold || (MatCache.__gold = new T.MeshPhysicalMaterial({ color: 0xc9962e, metalness: 0.85, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, envMap: G.envMap || null, envMapIntensity: 1.1 }));
    const amber = MatCache.__amb || (MatCache.__amb = new T.MeshBasicMaterial({ color: 0xffb030 }));
    for (const s of [1, -1]) box(0.03, (yb - base) * 0.75, L * 0.55, s * (W / 2 + 0.012), base + (yb - base) * 0.42, -0.05, gold);   // gold side blades
    box(0.12, 0.05, L * 0.62, 0, topY(0) + 0.02, -0.15, gold);                                                                        // central spine
    box(NW * 0.96, 0.05, 0.32, 0, base + 0.03, L2 - 0.12, carbon); box(NW * 0.85, 0.14, 0.3, 0, base + 0.08, -L2 + 0.12, carbon);        // splitter / diffuser
    for (const s of [1, -1]) box(0.07, 0.1, 2 * wb - 2 * ar - 0.1, s * (W / 2 + 0.02), base + 0.06, 0, carbon);
    box(NW * 0.92, 0.022, 0.03, 0, ny - 0.07, L2 + 0.05, amber); box(NW * 0.94, 0.03, 0.03, 0, ty - 0.05, -L2 - 0.035, amber);           // light bars
    for (const s of [1, -1]) box(0.02, 0.14, 0.02, s * (NW / 2 - 0.12), ny - 0.11, L2 + 0.04, amber);
    for (const s of [-0.12, 0, 0.12]) { const e = add(WHEEL_GEO || (WHEEL_GEO = (() => { const g = new T.CylinderGeometry(1, 1, 1, 18); g.rotateZ(Math.PI / 2); return g; })()), CHROME_MAT(), s, base + 0.2, -L2 - 0.04); e.scale.set(0.15, 0.05, 0.05); e.rotation.y = Math.PI / 2; }
    activeWing = new T.Group(); activeWing.position.set(0, ty + 0.05, -L2 + 0.32); body.add(activeWing);
    const blade = new T.Mesh(UNIT_BOX, carbon); blade.scale.set(W * 0.92, 0.035, 0.38); blade.position.z = -0.05; activeWing.add(blade);
    for (const s of [1, -1]) { const st = new T.Mesh(UNIT_BOX, gold); st.scale.set(0.035, 0.25, 0.12); st.position.set(s * 0.5, -0.12, 0); activeWing.add(st); const ep = new T.Mesh(UNIT_BOX, carbon); ep.scale.set(0.02, 0.12, 0.42); ep.position.set(s * W * 0.46, 0.03, -0.05); activeWing.add(ep); }
  }
  if (def.ufo) { // halo ring, underglow, aero discs
    const ringMat = MatCache.__halo || (MatCache.__halo = new T.MeshBasicMaterial({ color: 0x7ff6ff }));
    const ring = new T.Mesh(new T.TorusGeometry(1, 0.018, 8, 64), ringMat); ring.rotation.x = Math.PI / 2; ring.scale.set(W / 2 + 0.06, L2 + 0.06, 1); ring.position.y = yb - 0.06; body.add(ring);
    const ring2 = new T.Mesh(new T.TorusGeometry(1, 0.01, 6, 64), ringMat); ring2.rotation.x = Math.PI / 2; ring2.scale.set(W * 0.42, L * 0.32, 1); ring2.position.set(0, yb - 0.03, -0.15); body.add(ring2);
    const ug = new T.Mesh(new T.PlaneGeometry(W * 1.1, L * 1.05), new T.MeshBasicMaterial({ color: 0x40e8ff, map: Tex.pool(), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })); ug.rotation.x = -Math.PI / 2; ug.position.y = 0.04; body.add(ug);
    box(NW * 0.9, 0.02, 0.03, 0, ny - 0.06, L2 + 0.04, ringMat); box(NW * 0.9, 0.02, 0.03, 0, ty - 0.05, -L2 - 0.035, ringMat);
  }
  if (def.wing === 3) { box(0.06, 0.32, L * 0.38, 0, ty + 0.2, -L2 + L * 0.2, paint); box(W * 0.98, 0.04, 0.36, 0, ty + 0.36, -L2 + 0.2, dark); }
  if (def.glow) { const gm = MatCache['glow' + def.glow] || (MatCache['glow' + def.glow] = new T.MeshBasicMaterial({ color: def.glow })); for (const s of [1, -1]) box(0.015, 0.03, L * 0.72, s * (W / 2 + 0.03), base + 0.18, 0, gm); box(W * 0.9, 0.025, 0.02, 0, ty - 0.02, -L2 - 0.03, gm); box(W * 0.7, 0.025, 0.02, 0, ny - 0.12, L2 + 0.04, gm); }
  if (def.chrome && !big) { for (const s of [1, -1]) box(0.012, 0.03, L * 0.78, s * (W / 2 + 0.006), yb - 0.03, 0, CHROME_MAT()); box(W * 0.55, Math.max(0.1, (ny - base) * 0.35), 0.035, 0, base + (ny - base) * 0.45, L2 + 0.045, CHROME_MAT()); box(W * 0.98, 0.05, 0.08, 0, base + 0.15, L2 + 0.04, CHROME_MAT()); }
  if (def.rally) { box(0.36, 0.1, 0.5, 0, H + 0.04, (S.cowl * L2 + S.rear * L2) / 2, dark); for (const s of [1, -1]) box(0.02, 0.22, 0.25, s * (W / 2 - 0.1), base - 0.05, -wb - ar - 0.05, dark); box(W * 0.94, 0.06, 0.04, 0, yb + 0.02, L2 - 0.05, lam('#ffe066')); }
  if (def.military) { box(W * 0.9, 0.06, L * 0.5, 0, (big ? H : H) + 0.03, -0.2, dark); if (!big) { box(0.4, 0.25, 0.3, 0, H + 0.15, -0.3, dark); } }
  let turret = null;
  if (def.tank) { turret = new T.Group(); turret.position.set(0, H, -0.35); body.add(turret);
    const tb = new T.Mesh(UNIT_BOX, paint); tb.scale.set(2.4, 0.78, 3.1); tb.position.set(0, 0.39, -0.1); tb.castShadow = true; turret.add(tb); parts.push(tb);
    const fr = new T.Mesh(UNIT_BOX, paint); fr.scale.set(2.1, 0.6, 0.9); fr.position.set(0, 0.36, 1.55); fr.rotation.x = -0.35; turret.add(fr); parts.push(fr);
    const bustle = new T.Mesh(UNIT_BOX, lam('#2b2e26')); bustle.scale.set(2.2, 0.5, 0.7); bustle.position.set(0, 0.42, -1.95); turret.add(bustle);
    const cup = new T.Mesh(new T.CylinderGeometry(0.38, 0.42, 0.34, 12), paint); cup.position.set(0.6, 0.93, -0.5); turret.add(cup);
    const hatch = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.06, 12), lam('#2b2e26')); hatch.position.set(0.6, 1.12, -0.5); turret.add(hatch);
    const mg = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.0, 6), lam('#111')); mg.rotation.x = Math.PI / 2; mg.position.set(0.6, 1.15, 0.1); turret.add(mg);
    const ant = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 2.2, 4), lam('#111')); ant.position.set(-0.9, 1.9, -1.6); turret.add(ant);
    const gun = new T.Group(); gun.position.set(0, 0.42, 1.7); turret.add(gun);
    const man = new T.Mesh(UNIT_BOX, paint); man.scale.set(0.8, 0.55, 0.5); gun.add(man);
    const brl = new T.Group(); gun.add(brl);
    const tube = new T.Mesh(new T.CylinderGeometry(0.1, 0.13, 4.6, 12), lam('#3a4130')); tube.rotation.x = Math.PI / 2; tube.position.z = 2.4; tube.castShadow = true; brl.add(tube);
    const sleeve = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.6, 12), lam('#2b2e26')); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 2.3; brl.add(sleeve);
    const brake = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.42, 12), lam('#1c1d19')); brake.rotation.x = Math.PI / 2; brake.position.z = 4.75; brl.add(brake);
    turret.userData.gun = gun; turret.userData.barrel = brl; }
  else if (def.turret) { turret = new T.Group(); turret.position.set(0, H, -0.4); body.add(turret); const tb = new T.Mesh(UNIT_BOX, paint); tb.scale.set(1.3, 0.55, 1.5); tb.position.y = 0.27; turret.add(tb); parts.push(tb);
    const gun = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 1.8, 10), lam('#1e2216')); gun.rotation.x = Math.PI / 2; gun.position.set(0, 0.35, 1.4); turret.add(gun); const mz = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.25, 10), lam('#111')); mz.rotation.x = Math.PI / 2; mz.position.set(0, 0.35, 2.3); turret.add(mz); }
  if (bs === 'muscle') { box(0.55, 0.11, L * 0.22, 0, topY(L * 0.25) + 0.04, L * 0.25, dark); box(W * 0.8, 0.04, 0.2, 0, ty + 0.03, -L2 + 0.12, dark); }
  if (bs === 'pickup') { const zb = S.rear * L2 - 0.05; box(0.08, 0.34, zb + L2, W / 2 - 0.04, yb + 0.17, (zb - L2) / 2, paint); box(0.08, 0.34, zb + L2, -W / 2 + 0.04, yb + 0.17, (zb - L2) / 2, paint); box(W, 0.34, 0.08, 0, yb + 0.17, -L2 + 0.04, paint); box(W - 0.2, 0.02, zb + L2 - 0.1, 0, yb + 0.01, (zb - L2) / 2, dark); }
  let siren = null;
  if (bs === 'police') {
    box(W + 0.01, S.low * 0.5, L * 0.34, 0, base + S.low * 0.48, -0.1, lam('#f2f2f2'));
    box(1.1, 0.1, 0.3, 0, H + 0.05, (gr1 + gf1) / 2, dark);
    const rm = new T.MeshBasicMaterial({ color: 0xff2020 }), bm = new T.MeshBasicMaterial({ color: 0x2050ff });
    siren = [box(0.45, 0.09, 0.26, 0.3, H + 0.12, (gr1 + gf1) / 2, rm), box(0.45, 0.09, 0.26, -0.3, H + 0.12, (gr1 + gf1) / 2, bm)];
    box(W * 0.9, 0.18, 0.08, 0, base + 0.15, L2 + 0.06, trim);
  }
  if (bs === 'taxi') box(0.6, 0.18, 0.25, 0, H + 0.09, (gr1 + gf1) / 2, lam('#fff7c0'));
  // ---- wheels (sit inside the arches, tyres flush with the body) ----
  if (!WHEEL_GEO) { WHEEL_GEO = new T.CylinderGeometry(1, 1, 1, 18); WHEEL_GEO.rotateZ(Math.PI / 2); }
  const rimMat = sport ? RIMSPORT_MAT() : RIMFACE_MAT();
  const wheels = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz]) => {
    const tw = big ? 0.34 : sport >= 2 ? (sz < 0 ? 0.34 : 0.29) : 0.24;
    const steer = new T.Group(); steer.position.set(sx * (W / 2 - tw / 2 - 0.02), r, sz * wb); root.add(steer);
    const spin = new T.Group(); steer.add(spin);
    const t = new T.Mesh(WHEEL_GEO, [TIRE_MAT(), SIDEWALL_MAT(), SIDEWALL_MAT()]); t.scale.set(tw, r, r); t.castShadow = true; spin.add(t);
    const rf = def.ufo ? 0.92 : sport ? 0.8 : 0.66;
    for (const side of [1, -1]) { const rd = new T.Mesh(WHEEL_GEO, def.ufo ? [paint, paint, paint] : [RIM_MAT(), rimMat, rimMat]); rd.scale.set(0.02, r * rf, r * rf); rd.position.x = side * (tw / 2 - 0.006); spin.add(rd); }
    const lip = new T.Mesh(new T.TorusGeometry(r * rf, 0.012, 6, 24), CHROME_MAT()); lip.rotation.y = Math.PI / 2; lip.position.x = sx * (tw / 2); spin.add(lip);
    if (sport) { const cal = new T.Mesh(UNIT_BOX, lam(sport >= 3 ? '#f1c40f' : '#c0392b')); cal.scale.set(0.06, r * 0.5, r * 0.35); cal.position.set(-sx * 0.01, r * 0.35, sz * 0.0 + 0.12); steer.add(cal); }
    if (def.tank) steer.visible = false;
    wheels.push({ steer, spin, front: sz > 0, sx, y0: r, tyre: t });
  });
  if (def.glider) { wheels.forEach(w => w.steer.visible = false);   // no wheels: it floats on a glowing cushion
    const pad = new T.Mesh(new T.PlaneGeometry(W * 0.95, L * 0.9), new T.MeshBasicMaterial({ map: amenGlowTex(), color: def.glow || 0xb48cff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; root.add(pad);
    for (const s of [1, -1]) for (const z of [wb, -wb]) { const e = new T.Mesh(new T.CylinderGeometry(r * 0.75, r * 0.85, 0.12, 18), new T.MeshStandardMaterial({ color: 0x22252b, metalness: 0.8, roughness: 0.3, emissive: def.glow || 0xb48cff, emissiveIntensity: 0.35 })); e.position.set(s * (W / 2 - 0.35), base + 0.02, z); body.add(e); } }
  // ---- doors: driver door animates, passenger door is a matching static panel ----
  const dFront = big ? L2 - 0.35 : S.cowl * L2 - 0.12, dLen = big ? 1.1 : clamp(dFront - (-wb + ar + 0.08), 0.9, 1.3);
  const dTop = big ? H * 0.78 : yb, dBot = base + 0.08;
  const mkDoor = (side) => {
    const g = new T.Group(); g.position.set(side * (W / 2 + 0.004), 0, dFront); body.add(g); if (def.tank) g.visible = false;
    const p = new T.Mesh(UNIT_BOX, paint); p.scale.set(0.05, dTop - dBot, dLen); p.position.set(0, (dTop + dBot) / 2, -dLen / 2); p.castShadow = true; g.add(p); parts.push(p);
    const seam = new T.Mesh(UNIT_BOX, dark); seam.scale.set(0.052, dTop - dBot, 0.012); seam.position.set(0, (dTop + dBot) / 2, -dLen); g.add(seam);
    const hd = new T.Mesh(UNIT_BOX, trim); hd.scale.set(0.06, 0.035, 0.16); hd.position.set(side * 0.01, dTop - 0.12, -dLen + 0.22); g.add(hd);
    if (!big && !S.open) { const wn = new T.Mesh(UNIT_BOX, glass); const wy0 = yb, wy1 = yb + (H - yb) * 0.82; wn.scale.set(0.03, wy1 - wy0, dLen * 0.86); wn.position.set(-side * (W * 0.1 - 0.02), (wy0 + wy1) / 2, -dLen * 0.5); g.add(wn); glassParts.push(wn); }
    return g;
  };
  const door = mkDoor(1); mkDoor(-1);
  const seatZ = dFront - dLen * 0.62;
  // window trim and side indicators
  if (!big && !S.open && !def.ufo) { const tr = def.chrome ? CHROME_MAT() : trim; for (const s of [1, -1]) { box(0.02, 0.025, (gf0x0(S, L2) - gr0x0(S, L2)) * 0.98, s * (W * 0.405), yb + 0.012, (gf0x0(S, L2) + gr0x0(S, L2)) / 2, tr); box(0.03, 0.035, 0.09, s * (W / 2 + 0.01), base + (ny - base) * 0.55, wb + ar + 0.12, MatCache.__ind || (MatCache.__ind = new T.MeshLambertMaterial({ color: 0xff9a1a, emissive: 0x552800 }))); } }
  // night glow: soft light halos in front of the headlamps and behind the tail lamps
  const glows = { head: [], tail: [] };
  { const gtex = amenGlowTex(); const hm = MatCache.__hglow || (MatCache.__hglow = new T.MeshBasicMaterial({ map: gtex, color: 0xfff1d0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    const tm = new T.MeshBasicMaterial({ map: gtex, color: 0xff2a1a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    for (const s of [1, -1]) { const g = new T.Mesh(new T.PlaneGeometry(1.1, 0.7), hm); g.position.set(s * (NW / 2 - 0.3), hy, (big ? L2 + 0.02 : L2 - 0.08) + 0.14); body.add(g); glows.head.push(g); }
    const tg = new T.Mesh(new T.PlaneGeometry(NW * 1.05, 0.55), tm); tg.rotation.y = Math.PI; tg.position.set(0, (big ? yb : ty) - 0.08, -L2 - 0.12); body.add(tg); glows.tail.push(tg); }
  return { root, body, wheels, r, parts, paint, siren, wb, door, turret, tailMat, revMat, activeWing, glassParts, headParts, glows, thrusters, 
    cab: { z0: gr1, z1: gf1, gf0: big ? L2 - 0.7 : S.cowl * L2, gr0: big ? -L2 : S.rear * L2, yb, open: !!S.open, big },
    doorLocal: [W / 2 + 0.55, dFront - dLen * 0.55], seatLocal: [big ? W / 2 - 0.55 : 0.36, seatZ] };
}

let CAR_ID = 1;
class Car {
  constructor(defId, x, z, h, color) {
    const def = typeof defId === 'string' ? CAR[defId] : defId;
    this.id = CAR_ID++; this.def = def; this.color = color != null ? color : pick(def.colors);
    const m = makeCarMesh(def, this.color); Object.assign(this, { mesh: m.root, body: m.body, wheels: m.wheels, wr: m.r, parts: m.parts, siren: m.siren, cab: m.cab, door: m.door, turret: m.turret, tailMat: m.tailMat, revMat: m.revMat, activeWing: m.activeWing, glows: m.glows, thrusters: m.thrusters, glassParts: m.glassParts, headParts: m.headParts, doorLocal: m.doorLocal, seatLocal: m.seatLocal });
    this.wingY0 = this.activeWing ? this.activeWing.position.y : 0; this.doorOpen = 0; this.doorTarget = 0; this.bust = null; this.cracked = false; this.lightsBroken = false;
    this.a = m.wb; this.b = m.wb; this.wbase = m.wb * 2;
    G.scene.add(this.mesh);
    this.x = x; this.z = z; this.y = World.groundY(x, z); this.vy = 0; this.h = h; this.vx = 0; this.vz = 0; this.w = 0;
    this.steer = 0; this.throttle = 0; this.handbrake = false; this.ax = 0; this.ay = 0;
    this.pitch = 0; this.roll = 0; this.pv = 0; this.rv = 0; this.wheelRot = 0;
    this.mass = def.mass; this.I = this.mass * (def.L * def.L + def.W * def.W) / 12;
    this.maxHp = 3600 * (def.hpMul || 1); this.hp = this.maxHp;   /* tougher cars */ this.burnT = 0; this.exploded = false;
    this.driver = null; this.ai = null; this.parked = false; this.mission = false; this.owned = false; this.remote = false;
    this.sirenOn = def.body === 'police'; this.lastCrash = 0; this.tilt = 0; this.tiltV = 0; this.smokeT = 0;
    this.col = { x: 0, z: 0 }; this.sync();
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get fwdSpeed() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  circles() { const L = this.def.L, W = this.def.W, r = W / 2, sh = Math.sin(this.h), ch = Math.cos(this.h); const n = L > 6 ? 4 : 3; const out = []; for (let k = 0; k < n; k++) { const s = -L / 2 + r + (L - 2 * r) * (k / (n - 1)); out.push([this.x + sh * s, this.z + ch * s, r, s]); } return out; }
  step(dt) {
    const d = this.def, sh = Math.sin(this.h), ch = Math.cos(this.h);
    const fx = sh, fz = ch, rx = -ch, rz = sh;               // forward, right
    let vF = this.vx * fx + this.vz * fz, vR = this.vx * rx + this.vz * rz;
    const spd = Math.hypot(vF, vR);
    if (this.exploded || this.hp <= 0) { this.throttle = 0; this.handbrake = true; }
    // steering (speed sensitive)
    const maxSteer = lerp(0.62, 0.16, clamp(spd / 45, 0, 1));
    this.steer = lerp(this.steer, this.steerIn * maxSteer || 0, Math.min(1, dt * 7));
    const g = 9.81, m = this.mass, a = this.a, b = this.b, L = a + b, hcg = 0.55;
    const Nf = clamp(m * g * b / L - m * this.ax * hcg / L, m * g * 0.15, m * g * 0.85);
    const Nr = m * g - Nf;
    const mu = d.grip * 1.45 * (1 - (G.rainAmt || 0) * 0.18) * (World.onRoad(this.x, this.z) || World.groundY(this.x, this.z) > 0 ? 1 : 0.85);
    // front tyre
    const cd = Math.cos(this.steer), sd = Math.sin(this.steer);
    const vRf = vR - this.w * a, vRr = vR + this.w * b;
    const latF = vRf * cd + vF * sd, lonF = vF * cd - vRf * sd;
    const alphaF = Math.atan2(latF, Math.abs(lonF) + 1.2);
    let FyF = clamp(-alphaF * Nf * 14, -mu * Nf, mu * Nf);
    // drive / brake
    let Fx = 0; const thr = this.throttle;
    const turbo = this.driver === 'player' && Admin.turbo; const pw = d.power * (this.hp < this.maxHp * 0.15 ? 0.5 : 1) * (turbo ? 2.6 : 1);
    if (thr > 0) { Fx = vF < -1 ? d.mass * 9 * thr : pw * thr * clamp(1 - 0.35 * Math.max(vF, 0) / d.vmax, 0.2, 1); }
    else if (thr < 0) { Fx = vF > 1 ? -m * 9.5 * -thr * 0.9 : pw * 0.5 * thr * clamp(1 + vF / 14, 0, 1); }
    const drag = 0.65 * d.power / (d.vmax * d.vmax) * (turbo ? 1.3 : 1);
    // rear tyre with traction circle
    const alphaR = Math.atan2(vRr, Math.abs(vF) + 1.2);
    let rearMu = mu * (this.handbrake ? 0.42 : 1) * (turbo ? 1.35 : 1);
    let FyR = clamp(-alphaR * Nr * (this.handbrake ? 8 : 18), -rearMu * Nr * (this.handbrake ? 1 : 1.2), rearMu * Nr * (this.handbrake ? 1 : 1.2));
    let FxR = d.drive === 'F' ? 0 : d.drive === 'A' ? Fx * 0.55 : Fx;
    let FxF = Fx - FxR;
    if (this.handbrake) FxR += -Math.sign(vF) * Math.min(Math.abs(vF) * m * 2, m * 6);
    const capR = rearMu * Nr * (this.handbrake ? 1 : 1.2);
    if (this.handbrake) { const totR = Math.hypot(FxR, FyR); if (totR > capR) { const k = capR / totR; FxR *= k; FyR *= k; this.slipR = 1 - k; } else this.slipR = 0; }
    else { // cornering grip takes priority; excess drive becomes mild wheelspin instead of a slide
      const fxMax = Math.max(Math.sqrt(Math.max(0, capR * capR - FyR * FyR * 0.92)), capR * 0.12);
      this.slipR = Math.abs(FxR) > fxMax * 1.15 ? clamp((Math.abs(FxR) - fxMax) / capR, 0, 1) * 0.6 : 0;
      FxR = clamp(FxR, -fxMax, fxMax); FyR *= 1 - this.slipR * 0.35;
    }
    const capF = mu * Nf * (turbo ? 1.35 : 1); { const fxF = Math.max(Math.sqrt(Math.max(0, capF * capF - FyF * FyF)), capF * 0.15); FxF = clamp(FxF, -fxF, fxF); }
    // forces → world
    let Fxw = 0, Fzw = 0;
    // front: longitudinal along wheel fwd, lateral along wheel right
    const wfx = fx * cd - rx * sd, wfz = fz * cd - rz * sd, wrx = rx * cd + fx * sd, wrz = rz * cd + fz * sd;
    Fxw += FxF * wfx + FyF * wrx; Fzw += FxF * wfz + FyF * wrz;
    Fxw += FxR * fx + FyR * rx; Fzw += FxR * fz + FyR * rz;
    // drag + rolling
    const roll = spd > 0.1 ? m * 0.13 / spd : 0; Fxw -= drag * this.vx * spd + this.vx * roll + this.vx * m * 0.01; Fzw -= drag * this.vz * spd + this.vz * roll + this.vz * m * 0.01;
    const torque = -a * (FyF * cd - FxF * sd) + b * FyR;
    // integrate
    const axw = Fxw / m, azw = Fzw / m;
    this.vx += axw * dt; this.vz += azw * dt; this.w += torque / this.I * dt;
    if (spd < 0.6 && Math.abs(thr) < 0.05) { this.vx *= 0.85; this.vz *= 0.85; this.w *= 0.8; }
    if (spd < 2) this.w *= 0.9;
    if (!this.handbrake && spd > 4) { // stability assist: bleed off sideways slip and excess yaw
      const vRn = this.vx * rx + this.vz * rz; const k = Math.min(1, dt * 2.2);
      this.vx -= rx * vRn * k; this.vz -= rz * vRn * k;
      const yawMax = 9.81 * mu * 1.15 / Math.max(spd, 4); if (Math.abs(this.w) > yawMax) this.w = lerp(this.w, Math.sign(this.w) * yawMax, Math.min(1, dt * 6));
    }
    this.w *= 0.998;
    this.ax = lerp(this.ax, axw * fx + azw * fz, 0.2); this.ay = lerp(this.ay, axw * rx + azw * rz, 0.2);
    this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.w * dt;
    // vertical
    const gy = World.groundY(this.x, this.z);
    this.vy -= g * dt; this.y += this.vy * dt;
    if (this.y <= gy) { if (this.vy < -6) Sound.crash(this.x, this.y, this.z, -this.vy * 2); this.y = gy; this.vy = Math.max(0, -this.vy * 0.2); if (this.vy < 0.5) this.vy = 0; }
    if (World.inWater(this.x, this.z) && !this.def.glider) { this.vx *= 0.9; this.vz *= 0.9; this.damage(dt * 200, null); }
  }
  collideWorld() {
    const cs = this.circles(); let n = 0;
    for (const [cx, cz, r, s] of cs) {
      World._free = !!this.def.glider; const res = World.collideCircle(cx, cz, r, this.y, this.col); World._free = false; if (!res.hit) continue;
      const px = res.x - cx, pz = res.z - cz; this.x += px; this.z += pz;
      const nx = res.nx, nz = res.nz; if (!nx && !nz) continue;
      const ox = Math.sin(this.h) * s, oz = Math.cos(this.h) * s;
      const vpx = this.vx + this.w * oz, vpz = this.vz - this.w * ox;   // v + w × offset
      const vn = vpx * nx + vpz * nz;
      if (vn < 0) {
        const rn = oz * nx - ox * nz; const e = 0.25;
        const j = -(1 + e) * vn / (1 / this.mass + rn * rn / this.I);
        this.vx += j * nx / this.mass; this.vz += j * nz / this.mass; this.w += rn * j / this.I;
        // tangential friction
        const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz; this.vx -= vt * tx * 0.12; this.vz -= vt * tz * 0.12;
        this.impact(-vn, cx, cz);
      }
      if (++n > 2) break;
    }
  }
  impact(v, x, z, other) {
    if (v < 3) return;
    const dmg = Math.pow(v - 3, 1.5) * 6.5; this.damage(dmg, other ? (other.driver === 'player' ? 'player' : null) : null);
    if (G.t - this.lastCrash > 0.25) { Sound.crash(x, 1, z, v); this.lastCrash = G.t; if (v > 7) Effects.sparks(x, 0.6, z, 8); }
    if (this.driver === 'player') { G.shake = Math.max(G.shake, clamp(v / 25, 0, 0.6)); }
    if (this.ai && v > 5) this.ai.onCrash(other);
  }
  damage(d, src) {
    if (this.exploded) return; if (this.driver === 'player' && Admin.god && !Combat.pierce) return; if (this.def.tank && d < 200) d *= 0.12; this.hp -= d;
    if (!this.cracked && this.hp < this.maxHp * 0.55) { this.cracked = true; this.glassParts.forEach(g => g.material = CRACK_MAT()); Sound.burst(0.25, 4200, 1, 0.4, 'highpass', this.x, 1, this.z); Effects.glass(this.x, this.y + this.def.H * 0.8, this.z); }
    if (!this.lightsBroken && this.hp < this.maxHp * 0.3) { this.lightsBroken = true; this.headParts.forEach(g => g.material = lam('#222')); }
    if (src === 'player' && this.def.body === 'police' && d > 20) Wanted.crime('damageCop', this.x, this.z);
    if (this.hp <= 0 && this.burnT === 0) { this.burnT = 0.001; this.burnSrc = src; }
  }
  explode(src) {
    if (this.exploded) return; this.exploded = true; this.hp = 0;
    this.parts.forEach(p => p.material = CHAR_MAT());
    this.vy = 6 + Math.random() * 3; this.w += rand(-2, 2); this.tiltV = rand(-3, 3);
    if (this.ai) { this.ai.dead = true; this.ai = null; }
    Combat.explode(this.x, this.y + 0.8, this.z, 8, 260, src || this.burnSrc, this);
    if (this.ownedEntry) { const i = Player.ownedCars.indexOf(this.ownedEntry); if (i >= 0) { Player.ownedCars.splice(i, 1); setTimeout(() => HUD.toast('Your ' + this.def.name + ' was destroyed.'), 300); } this.ownedEntry = null; }
    if (this.driver === 'player') { Player.exitCar(true); G.player.hit(500, this.x, this.z, 'explosion'); }
    if (this.driverPed) { this.driverPed = null; }
    if (src === 'player' && this.def.body === 'police') Wanted.crime('killCop', this.x, this.z);
    Bus.emit('carExploded', this, src);
  }
  update(dt) {
    this.preV = [this.vx, this.vy || 0, this.vz];
    if (this.def.hover && Hover.flying && this.driver === 'player') return;
    if (this.kinematic) return;   // race rivals are steered along the route by Racing   // Hover drives this car while it's in the air
    if (this.remote) { this.sync(); return; }
    const sub = 3; for (let i = 0; i < sub; i++) this.step(dt / sub);
    this.collideWorld();
    if (this.burnT > 0 && !this.exploded) { this.burnT += dt; if (this.burnT > 5) this.explode(this.burnSrc); }
    // visuals
    const fwd = this.fwdSpeed;
    this.wheelRot += fwd / this.wr * dt;
    this.pv += (clamp(-this.ax * 0.012, -0.08, 0.08) - this.pitch) * dt * 30; this.pv *= 0.82; this.pitch += this.pv * dt * 8;
    this.rv += (clamp(-this.ay * 0.014 * (this.def.H > 1.7 ? 1.6 : 1), -0.12, 0.12) - this.roll) * dt * 30; this.rv *= 0.82; this.roll += this.rv * dt * 8;
    if (this.exploded) { this.tilt += this.tiltV * dt; this.tiltV *= 0.97; if (this.y <= World.groundY(this.x, this.z) + 0.01) this.tiltV *= 0.7; }
    this.smokeT -= dt;
    if (this.smokeT <= 0 && (this.hp < this.maxHp * 0.35 || this.exploded)) {
      this.smokeT = this.exploded ? 0.15 : 0.12; const fx = Math.sin(this.h) * this.def.L * 0.38, fz = Math.cos(this.h) * this.def.L * 0.38;
      Effects.smoke(this.x + fx, this.y + 1.1, this.z + fz, this.hp < this.maxHp * 0.12 ? 0.3 : 0.6);
      if (this.burnT > 0 || this.exploded) Effects.fire(this.x + fx, this.y + 1.0, this.z + fz);
    }
    if (this.activeWing) { // rises with speed, flips up as an airbrake
      const sp = this.speed, brake = this.throttle < -0.1 && this.fwdSpeed > 15;
      const up = clamp((sp - 20) / 30, 0, 1) * 0.28 + (brake ? 0.15 : 0), tilt = brake ? -0.9 : -clamp((sp - 30) / 40, 0, 1) * 0.12;
      this.activeWing.position.y = lerp(this.activeWing.position.y, this.wingY0 + up, Math.min(1, dt * 4)); this.activeWing.rotation.x = lerp(this.activeWing.rotation.x, tilt, Math.min(1, dt * 6));
    }
    { // brake / reverse lights, skid marks
      const braking = (this.throttle < -0.1 && fwd > 0.8) || (this.handbrake && this.speed > 1) || (this.ai && this.throttle < -0.05);
      this.tailMat.emissiveIntensity = TAIL_MAT().emissiveIntensity + (braking && !this.exploded ? 2.6 : 0);
      this.revMat.emissiveIntensity = fwd < -0.4 && this.throttle < 0 && !this.exploded ? 1.6 : 0;
      if (this.glows && G.frame % 3 === 0) { const n = G.nightAmt || 0, on = !this.exploded && (this.driver || this.ai) ? 1 : 0;
        this.glows.head.forEach(g => g.visible = n > 0.05 && on && !this.lightsBroken); if (this.glows.head[0]) this.glows.head[0].material.opacity = Math.min(0.8, n * 0.9);
        this.glows.tail.forEach(g => { const v = (n * 0.45 + (braking ? 0.55 : 0)) * (this.exploded ? 0 : 1); g.visible = v > 0.03; g.material.opacity = Math.min(0.85, v); }); }
      const sideSlip = Math.abs(this.vx * -Math.cos(this.h) + this.vz * Math.sin(this.h));
      const skidding = this.speed > 5 && (this.slipR > 0.15 || sideSlip > 2.6 || (braking && fwd > 12 && this.throttle < -0.5) || (this.handbrake && this.speed > 4));
      this.skidAmt = skidding ? clamp(Math.max(this.slipR, sideSlip / 8), 0.3, 1) : 0;
      if (skidding && World.groundY(this.x, this.z) < 0.1 && (this.skidD = (this.skidD || 0) + this.speed * dt) > 0.45) { this.skidD = 0; const sh = Math.sin(this.h), chh = Math.cos(this.h), bz = -this.wbase / 2; for (const s of [1, -1]) { const lx = s * (this.def.W / 2 - 0.15); Effects.skid(this.x + lx * chh + bz * sh, this.z - lx * sh + bz * chh, Math.atan2(this.vx, this.vz)); } }
    }
    if (this.driver && !this.exploded && !this.kinematic && this.throttle > 0.3 && this.speed < 14 && G.frame % 9 === 0 && !/ev|turbine/.test(this.def.sound || '') && dist2(this.x, this.z, G.player.x, G.player.z) < 3600) { const bx = -Math.sin(this.h) * (this.def.L / 2 + 0.2), bz = -Math.cos(this.h) * (this.def.L / 2 + 0.2); Effects.smoke(this.x + bx, this.y + 0.35, this.z + bz, 0.78, 0.32); }   // exhaust puffs pulling away
    if (this.slipR > 0.15 && this.speed > 6 && G.frame % 3 === 0) { const bx = -Math.sin(this.h) * this.def.L * 0.35, bz = -Math.cos(this.h) * this.def.L * 0.35; Effects.smoke(this.x + bx, 0.3, this.z + bz, 0.85, 1.2); }
    if (this.siren) { const on = this.sirenOn && (this.ai && this.ai.mode === 'police' || this.driver === 'player' && Player.sirenOn); const f = Math.sin(G.t * 14) > 0; this.siren[0].visible = on ? f : true; this.siren[1].visible = on ? !f : true; this.siren[0].material.color.setHex(on && f ? 0xff2020 : 0x551111); this.siren[1].material.color.setHex(on && !f ? 0x2050ff : 0x111155); }
    this.sync();
  }
  sync() {
    if (this.flipP || this.flipR) {   // stunt rotation: spin the whole car about its centre so the wheels go round with it
      const T = THREE, q = Car._q || (Car._q = new T.Quaternion()), e = Car._e || (Car._e = new T.Euler(0, 0, 0, 'YXZ')), v = Car._v || (Car._v = new T.Vector3()), hp = this.def.H * 0.5;
      e.set(this.flipP || 0, this.h, this.flipR || 0, 'YXZ'); q.setFromEuler(e); this.mesh.quaternion.copy(q);
      v.set(0, hp, 0).applyQuaternion(q); this.mesh.position.set(this.x, this.y + hp - v.y, this.z); this.mesh.position.x -= v.x; this.mesh.position.z -= v.z;
      const ext = Math.abs(Math.sin(this.flipP || 0)) * this.def.L / 2 + Math.abs(Math.sin(this.flipR || 0)) * this.def.W / 2 + Math.abs(Math.cos(this.flipP || 0) * Math.cos(this.flipR || 0)) * 0 , low = this.y + hp - Math.max(hp, ext), gy = World.groundY(this.x, this.z); if (low < gy) this.mesh.position.y += gy - low;   // never sink the bodywork into the road
    } else { this.mesh.position.set(this.x, this.y + (this.def.glider ? 0.5 + Math.sin(G.t * 2.1 + this.id) * 0.05 : 0), this.z); this.mesh.rotation.set(0, this.h, 0); }
    this.body.rotation.set(this.pitch, 0, this.roll + this.tilt);
    for (const w of this.wheels) { w.spin.rotation.x = this.wheelRot; if (w.front) w.steer.rotation.y = this.steer; }
    if (this.interior) { this.interior.visible = this.driver === 'player' && G.fp; this.swheel.rotation.z = -this.steer * 3; }
    if (this.door) { this.doorOpen = lerp(this.doorOpen, this.doorTarget, Math.min(1, (G.lastDt || 0.016) * 7)); this.door.rotation.y = -this.doorOpen * 1.1; }
    if (this.bust) this.bust.visible = !(this.driver === 'player' && G.fp) && !this.seqHideBust;
  }
  /* point in car local frame */
  setBust(look) {
    if (this.bust) { this.body.remove(this.bust); this.bust = null; } if (!look || this.cab.open && false) return;
    const T = THREE, g = new T.Group(), C = lookColors(look), yb = this.cab.big ? this.def.H * 0.45 : this.cab.yb;
    const [sx, sz] = this.seatLocal;
    const t = new T.Mesh(humanGeos().torso, clothMat(C.top)); t.scale.set(1, 0.95, 0.62); t.position.set(sx, yb - 0.27, sz); g.add(t);
    const Gm = humanGeos(); const h = new T.Mesh(Gm.head, faceSphereMats(C.skin, C.hair, look.age, look)); h.scale.set(1, 1, 1.1); h.position.set(sx, yb + 0.32, sz); g.add(h);
    const nk = new T.Mesh(Gm.neck, skinMat(C.skin)); nk.position.set(sx, yb + 0.24, sz); g.add(nk);
    if (look.hair) { const hr = new T.Mesh(Gm.scalp, hairMat(C.hair)); hr.scale.set(1, 1, 1.1); hr.position.set(sx, yb + 0.31, sz); g.add(hr); }
    if (look.hat) { const hb = new T.Mesh(Gm.scalpTop, clothMat(look.hatColor || '#222')); hb.scale.set(1.06, 1.2, 1.16); hb.position.set(sx, yb + 0.26, sz); g.add(hb); }
    for (const s of [1, -1]) { const a = new T.Mesh(UNIT_BOX, lam(C.sleeve)); a.scale.set(0.09, 0.09, 0.42); a.position.set(sx + s * 0.18, yb + 0.12, sz + 0.24); a.rotation.x = 0.35; g.add(a); }
    this.bust = g; this.body.add(g);
  }
  buildInterior() {
    if (this.interior) return; const T = THREE, g = new T.Group(), d = this.def, c = this.cab, dk = lam('#141416'), big = !c.z0 && !c.z1;
    const yb = c.yb, gf0 = c.gf0, H = d.H;
    const b = (w, h, l, x, y, z, m) => { const k = new T.Mesh(UNIT_BOX, m); k.scale.set(w, h, l); k.position.set(x, y, z); g.add(k); return k; };
    b(d.W * 0.86, 0.2, 0.5, 0, yb + 0.08, gf0 - 0.3, dk);
    b(0.48, 0.6, 0.12, -this.seatLocal[0], yb + 0.2, this.seatLocal[1] - 0.25, lam('#2b2b30')); b(0.48, 0.12, 0.5, -this.seatLocal[0], yb - 0.1, this.seatLocal[1], lam('#2b2b30'));
    b(0.34, 0.06, 0.02, 0.36, yb + 0.2, gf0 - 0.56, lam('#0b2a3a'));
    if (!big) b(d.W * 0.8, 0.03, Math.max(0.6, c.z1 - c.z0), 0, H - 0.1, (c.z0 + c.z1) / 2, lam('#2a2a2e'));
    const sw = new T.Mesh(new T.TorusGeometry(0.17, 0.022, 8, 24), dk); sw.position.set(0.36, yb + 0.3, gf0 - 0.68); sw.rotation.x = -0.35;
    const hub = new T.Mesh(UNIT_BOX, lam('#2a2c30')); hub.scale.set(0.3, 0.04, 0.03); sw.add(hub); g.add(sw);
    this.swheel = sw; this.interior = g; g.visible = false; this.body.add(g);
  }
  toLocal(x, z) { const dx = x - this.x, dz = z - this.z, ch = Math.cos(this.h), sh = Math.sin(this.h); return [dx * ch - dz * sh, dx * sh + dz * ch]; }
  remove() { G.scene.remove(this.mesh); this.removed = true; if (this.ai) this.ai.dead = true; if (this.ownedEntry) this.ownedEntry.out = false; }
}

/* ---------------- AI driver ---------------- */
class AIDriver {
  constructor(car, mode, i, j, di, dj) {
    this.car = car; this.mode = mode || 'traffic'; this.i = i; this.j = j; this.di = di; this.dj = dj;
    this.cruise = mode === 'police' ? 27 : mode === 'flee' ? 30 : rand(10, 13.5); this.stuckT = 0; this.revT = 0; this.honkT = 0; this.panicT = 0;
    this.chooseNext(); car.ai = this;
  }
  static fromCar(car, mode) {
    const i = clamp(nodeOf(car.x), 0, CITY.NX), j = clamp(nodeOf(car.z), 0, CITY.N);
    const f = [Math.sin(car.h), Math.cos(car.h)];
    let best = [1, 0], bd = -9; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const k = d[0] * f[0] + d[1] * f[1]; if (k > bd) { bd = k; best = d; } });
    // start node: the node behind us along that direction
    let si = i, sj = j; const t = (car.x - nodeC(si)) * best[0] + (car.z - nodeC(sj)) * best[1]; if (t < 0) { si -= best[0]; sj -= best[1]; }
    si = clamp(si, 0, CITY.NX); sj = clamp(sj, 0, CITY.N);
    return new AIDriver(car, mode, si, sj, best[0], best[1]);
  }
  valid(i, j) { return i >= 0 && j >= 0 && i <= CITY.NX && j <= CITY.N; }
  chooseNext() {
    const bi = this.i + this.di, bj = this.j + this.dj;
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !(a === -this.di && b === -this.dj) && this.valid(bi + a, bj + b));
    if (!opts.length) { this.ndi = -this.di; this.ndj = -this.dj; return; }
    let choice;
    if (this.mode === 'police' || this.mode === 'flee' || this.mode === 'goto') {
      const P = this.mode === 'goto' ? this.dest : this.mode === 'police' ? Wanted.target() : G.player; const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
      let best = null, bv = this.mode === 'flee' ? -1e9 : 1e9;
      for (const o of opts) { const d = dist2(nodeC(bi + o[0]), nodeC(bj + o[1]), px, pz) + Math.random() * (this.mode === 'flee' ? 3000 : 400); if (this.mode === 'flee' ? d > bv : d < bv) { bv = d; best = o; } }
      choice = best;
    } else {
      const straight = opts.find(o => o[0] === this.di && o[1] === this.dj);
      choice = (straight && Math.random() < 0.55) ? straight : pick(opts);
    }
    this.ndi = choice[0]; this.ndj = choice[1];
  }
  onCrash(other) { if (this.mode === 'traffic' && other && other.driver === 'player') { this.honkT = 1; if (Math.random() < 0.3) { this.mode = 'flee'; this.cruise = 24; this.panicT = 20; } } }
  update(dt) {
    const c = this.car; if (this.dead || c.exploded) return;
    const B = CITY.B, sp = c.speed, fwd = c.fwdSpeed;
    let rx = -this.dj, rz = this.di;
    let P0x = nodeC(this.i) + rx * 3.5, P0z = nodeC(this.j) + rz * 3.5;
    let t = (c.x - P0x) * this.di + (c.z - P0z) * this.dj;
    if (t > B - 8 + (this.ndi === this.di && this.ndj === this.dj ? 6 : 0)) {
      this.i += this.di; this.j += this.dj; this.di = this.ndi; this.dj = this.ndj; this.chooseNext();
      rx = -this.dj; rz = this.di; P0x = nodeC(this.i) + rx * 3.5; P0z = nodeC(this.j) + rz * 3.5; t = (c.x - P0x) * this.di + (c.z - P0z) * this.dj;
    }
    const la = 6 + sp * 0.45; const tt = t + la; let tx, tz;
    if (tt <= B) { tx = P0x + this.di * tt; tz = P0z + this.dj * tt; }
    else { const ex = tt - B, nrx = -this.ndj, nrz = this.ndi; tx = nodeC(this.i + this.di) + nrx * 3.5 + this.ndi * ex; tz = nodeC(this.j + this.dj) + nrz * 3.5 + this.ndj * ex; }
    let desired = this.cruise;
    if (this.mode === 'traffic' || this.mode === 'goto') {
      const st = World.lightAt(this.dj !== 0 ? 'NS' : 'EW'), stopT = B - CITY.RH - 3.2;
      if (st !== 'green' && t < stopT + 0.6 && t > stopT - 34 && (st === 'red' || t < stopT - 7)) desired = Math.min(desired, Math.max(0, (stopT - t) * 0.75));
    }
    const turning = !(this.ndi === this.di && this.ndj === this.dj);
    if (turning && B - t < 22 && this.mode !== 'police') desired = Math.min(desired, this.mode === 'flee' ? 14 : 7.5);
    const P = G.player; const pIn = P.inCar; const px = pIn ? pIn.x : P.x, pz = pIn ? pIn.z : P.z; const pd = Math.hypot(px - c.x, pz - c.z);
    if (this.mode === 'police') {
      if (Wanted.level === 0) { this.mode = 'traffic'; this.cruise = 12; c.sirenOn = false; }
      else if (Wanted.searching) { desired = Math.hypot(Wanted.lastSeen.x - c.x, Wanted.lastSeen.z - c.z) < 30 ? 9 : 20; }   // sweeping the last known area, slower
      else if (pd < 45) { const pv = pIn ? 0.6 : 0; tx = px + (pIn ? pIn.vx * pv : 0); tz = pz + (pIn ? pIn.vz * pv : 0); desired = pIn ? 30 : clamp(pd - 6, 0, 18); if (!pIn && pd < 16 && sp < 4) { Police.deploy(c); return; } }
      else desired = 27 + Wanted.level * 2;
    }
    if (this.mode === 'goto' && this.dest && Math.hypot(this.dest.x - c.x, this.dest.z - c.z) < 30) { tx = this.dest.x; tz = this.dest.z; desired = Math.min(desired, Math.hypot(this.dest.x - c.x, this.dest.z - c.z) * 0.4); }
    if (this.mode === 'flee') { this.panicT -= dt; if (this.panicT < 0 && !c.mission) { this.mode = 'traffic'; this.cruise = 12; } }
    // obstacle scan
    const f = [Math.sin(c.h), Math.cos(c.h)], r = [-f[1], f[0]];
    const scan = (ox, oz, w, isPlayer) => { const dx = ox - c.x, dz = oz - c.z; const af = dx * f[0] + dz * f[1]; if (af < 0 || af > 22) return; const al = Math.abs(dx * r[0] + dz * r[1]); if (al < w) { const lim = Math.max(0, (af - c.def.L / 2 - 3.5) * 0.9); if (lim < desired) { desired = lim; if (isPlayer && lim < 2) this.honkT += dt; } } };
    if (this.mode !== 'police' || pd > 45) {
      for (const o of Vehicles.list) if (o !== c && !o.removed && Math.abs(o.x - c.x) < 24 && Math.abs(o.z - c.z) < 24) scan(o.x, o.z, (o.def.W + c.def.W) / 2 + 0.3, o.driver === 'player');
      if (!pIn && this.mode === 'traffic') scan(P.x, P.z, c.def.W / 2 + 0.7, true);
      if (this.mode === 'traffic') for (const p of Peds.list) if (p.alive && !p.ragdoll && Math.abs(p.x - c.x) < 22 && Math.abs(p.z - c.z) < 22) scan(p.x, p.z, c.def.W / 2 + 0.6, false);
    }
    if (this.honkT > 1.2) { Sound.horn(c.x, 1, c.z); this.honkT = 0; }
    // steering
    const dx = tx - c.x, dz = tz - c.z; const ang = angDiff(c.h, Math.atan2(dx, dz));
    if (this.revT > 0) { this.revT -= dt; c.steerIn = -Math.sign(ang); c.throttle = -0.8; c.handbrake = false; return; }
    c.steerIn = clamp(ang * 2.2, -1, 1);
    const err = desired - fwd;
    c.throttle = clamp(err * 0.35, -1, 1); if (desired < 0.5 && fwd < 0.5) c.throttle = 0;
    c.handbrake = desired < 0.5 && sp < 1.5;
    // stuck → reverse
    if (desired > 3 && sp < 0.6) { this.stuckT += dt; if (this.stuckT > 2.5) { this.revT = 1.4; this.stuckT = 0; } } else this.stuckT = 0;
  }
}

/* ---------------- Vehicle manager ---------------- */
const Vehicles = {
  list: [], maxTraffic: 24, maxParked: 16,
  spawnTraffic(mode, near) {
    const P = G.player; const s = near && (mode === 'police' || mode === 'military') ? World.randomLane(near.x, near.z, 90, 165) : World.randomLane(P.x, P.z, 80, 190); if (!s) return null;
    if (near && dist2(s.x, s.z, P.x, P.z) < 75 * 75) return null;
    for (const o of this.list) if (dist2(o.x, o.z, s.x, s.z) < 100) return null;
    const id = mode === 'police' ? 'interceptor' : mode === 'military' ? (Math.random() < 0.2 ? 'tank' : Math.random() < 0.4 ? 'apc' : 'patrol') : (Math.random() < 0.012 ? pickBySpeed(RARE_CARS) : pickBySpeed(TRAFFIC_POOL));
    const c = new Car(id, s.x, s.z, s.h); c.vx = Math.sin(s.h) * 10; c.vz = Math.cos(s.h) * 10;
    new AIDriver(c, mode === 'military' ? 'police' : (mode || 'traffic'), s.i, s.j, s.di, s.dj); c.driver = 'npc'; c.driverLook = mode === 'police' ? COP_LOOK() : mode === 'military' ? SOLDIER_LOOK() : randomLook(); c.setBust(c.driverLook);
    if (mode === 'military') { c.cops = id === 'tank' ? 0 : id === 'apc' ? 4 : 3; c.isMilitary = true; c.ai.cruise = 24; }
    if (CAR[id].rare && G.mode === 'play') setTimeout(() => HUD.toast('A rare ' + CAR[id].name + ' was spotted nearby…'), 500);
    if (mode === 'police') c.cops = 2;
    this.list.push(c); return c;
  },
  spawnParked() {
    const P = G.player; const s = World.randomLane(P.x, P.z, 60, 160); if (!s) return;
    const rx = -s.dj, rz = s.di; const x = s.x + rx * 2.6, z = s.z + rz * 2.6;
    for (const o of this.list) if (dist2(o.x, o.z, x, z) < 64) return;
    const c = new Car(Math.random() < 0.01 ? pick(RARE_CARS) : pick(TRAFFIC_POOL.filter(k => k !== 'transit' && k !== 'titan')), x, z, s.h); c.parked = true; c.handbrake = true; c.throttle = 0; c.steerIn = 0; this.list.push(c);
  },
  add(c) { this.list.push(c); return c; },
  update(dt) {
    const P = G.player; let traffic = 0, parked = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (c.removed) { this.list.splice(i, 1); continue; }
      const d2 = dist2(c.x, c.z, P.x, P.z);
      const keep = c.mission || c.owned || c.driver === 'player' || c.remote || (c.ai && c.ai.mode === 'police' && Wanted.level > 0);
      if (!keep && d2 > 240 * 240) { c.remove(); this.list.splice(i, 1); continue; }
      if (c.ai && !c.ai.dead) { traffic++; c.ai.update(dt);
        if (c.ai && c.driver === 'npc' && c.ai.mode !== 'police' && !c.mission && c.hp < c.maxHp * 0.4 && c.speed < 3 && !CarSeq.busy(c)) { const look = c.driverLook || randomLook(); CarSeq.npcExit(c, look, 'civ', 'fists', (p) => { p.state = 'flee'; p.fleeFrom = { x: G.player.x, z: G.player.z }; p.fleeT = 14; }); c.parked = true; }
      }
      else if (c.parked && c.driver !== 'player') { parked++; }
      if (c.driver !== 'player' && !c.ai && !(c.seq && !c.seq.done && c.seq.kind === 'exit' && c.seq.actor === G.player)) { c.throttle = 0; c.steerIn = 0; c.handbrake = true; }
      c.update(dt);
      if (c.turret && !c.exploded && c.isMilitary && Wanted.level >= 3) this.turretFire(c, dt);
    }
    if (traffic < this.maxTraffic && G.frame % 10 === 0) this.spawnTraffic();
    if (parked < this.maxParked && G.frame % 30 === 5) this.spawnParked();
    this.carCollisions();
    this.pedCollisions();
  },
  turretFire(c, dt) {
    if (c.def.tank) { if (c.driver === 'npc') Tanks.npcFire(c, dt); return; }
    const P = G.player; if (!P.alive) return; const tx = P.inCar ? P.inCar.x : P.x, tz = P.inCar ? P.inCar.z : P.z;
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz); if (d > 90) return;
    const want = angDiff(c.h, Math.atan2(dx, dz)); c.turret.rotation.y += angDiff(c.turret.rotation.y, want) * Math.min(1, dt * 2.5);
    c.turCd = (c.turCd || 0) - dt; if (c.turCd > 0 || Math.abs(angDiff(c.turret.rotation.y, want)) > 0.15) return;
    const oy = c.y + c.def.H + 0.35, a = c.h + c.turret.rotation.y, ox = c.x + Math.sin(a) * 2.3, oz = c.z + Math.cos(a) * 2.3;
    if (!World.losClear(ox, oy, oz, tx, 1.3, tz)) return;
    c.turCd = 0.11; c.burst = (c.burst || 0) + 1; if (c.burst > 14) { c.burst = 0; c.turCd = 1.6; }
    Combat.npcShoot({ x: ox - Math.sin(a) * 0.5, y: oy - 1.4, z: oz - Math.cos(a) * 0.5, h: a, weapon: WPN.lmg, acc: 0.3 }, tx, tz, d);
  },
  carCollisions() {
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const A = L[i]; const ca = A.circles();
      for (let j = i + 1; j < L.length; j++) {
        const B = L[j]; const R = (A.def.L + B.def.L) / 2 + 0.5; if (Math.abs(A.x - B.x) > R || Math.abs(A.z - B.z) > R) continue;
        const cb = B.circles(); let done = false;
        for (const [ax, az, ar, as] of ca) { for (const [bx, bz, br, bs] of cb) {
          const dx = bx - ax, dz = bz - az, d2 = dx * dx + dz * dz, rr = ar + br; if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, pen = rr - d;
          const imA = A.remote ? 0 : 1 / A.mass, imB = B.remote ? 0 : 1 / B.mass, sum = imA + imB || 1;
          A.x -= nx * pen * imA / sum; A.z -= nz * pen * imA / sum; B.x += nx * pen * imB / sum; B.z += nz * pen * imB / sum;
          const oax = Math.sin(A.h) * as, oaz = Math.cos(A.h) * as, obx = Math.sin(B.h) * bs, obz = Math.cos(B.h) * bs;
          const vax = A.vx + A.w * oaz, vaz = A.vz - A.w * oax, vbx = B.vx + B.w * obz, vbz = B.vz - B.w * obx;
          const vn = (vbx - vax) * nx + (vbz - vaz) * nz;
          if (vn < 0) {
            const ra = oaz * nx - oax * nz, rb = obz * nx - obx * nz;
            const k = imA + imB + (A.remote ? 0 : ra * ra / A.I) + (B.remote ? 0 : rb * rb / B.I);
            const jj = -(1 + 0.3) * vn / k;
            if (!A.remote) { A.vx -= jj * nx * imA; A.vz -= jj * nz * imA; A.w -= ra * jj / A.I; }
            if (!B.remote) { B.vx += jj * nx * imB; B.vz += jj * nz * imB; B.w += rb * jj / B.I; }
            const rel = -vn; A.impact(rel * (B.mass / (A.mass + B.mass)) * 1.6, ax + nx * ar, az + nz * ar, B); B.impact(rel * (A.mass / (A.mass + B.mass)) * 1.6, ax + nx * ar, az + nz * ar, A);
            if (B.remote && A.driver === 'player' && rel > 4) Net.ramRemote(B, rel);
          }
          done = true; break;
        } if (done) break; }
      }
    }
  },
  pedCollisions() {
    const P = G.player;
    const test = (c, p, isPlayer) => {
      if (!p.alive || p.inCar || p.ragdoll) return;
      if (Math.abs(p.x - c.x) > 7 || Math.abs(p.z - c.z) > 7) return;
      if ((p.y || 0) > c.y + c.def.H + 0.1 || (p.y || 0) + 1.8 < c.y) return;   // flying over (or under) the car: no hit
      const smart = p.type === 'russel';
      const [lx, lz] = c.toLocal(p.x, p.z); const hw = c.def.W / 2 + 0.3, hl = c.def.L / 2 + 0.3;
      if (Math.abs(lx) > hw || Math.abs(lz) > hl) return;
      const sp = c.speed;
      if (sp > 4.5 && !smart) {
        const dmg = Math.pow(sp, 1.45) * 2.2;
        const up = clamp(sp * 0.35, 1.5, 7);
        if (isPlayer) { p.hit(dmg * 0.5, c.x, c.z, c.driver === 'npc' ? 'traffic' : 'car'); if (G.godMode) { /* shrug it off */ } else if (p.alive) p.knockdown(c.vx * 1.1, up, c.vz * 1.1, 2); else if (p.ragdoll) p.ragdoll.impulse(c.vx, up, c.vz, 0, 0, 0, 0); }
        else {
          const src = c.driver === 'player' ? 'player' : null;
          if (dmg >= p.hp) { p.vx = c.vx; p.vz = c.vz; p.die(src, c.vx * 1.05, up, c.vz * 1.05); }
          else { p.hit(dmg, c.x, c.z, src); p.knockdown(c.vx * 1.1, up, c.vz * 1.1, 2.5); }
        }
        Sound.impact(p.x, 1, p.z, 1.5);
        c.vx *= 0.97; c.vz *= 0.97;
      } else { // push out of the way
        const px = Math.abs(lx) / hw > Math.abs(lz) / hl;
        const ch = Math.cos(c.h), sh = Math.sin(c.h);
        let nlx = lx, nlz = lz; if (px) nlx = Math.sign(lx) * hw; else nlz = Math.sign(lz) * hl;
        p.x = c.x + nlx * ch + nlz * sh; p.z = c.z - nlx * sh + nlz * ch;
      }
    };
    for (const c of this.list) {
      if (c.speed < 0.2 && c.driver !== 'player') { if (!P.inCar) test(c, P, true); continue; }
      for (const p of Peds.list) test(c, p, false);
      if (!P.inCar) test(c, P, true);
    }
  },
  nearest(x, z, maxD, filter) { let best = null, bd = maxD * maxD; for (const c of this.list) { if (c.removed || (filter && !filter(c))) continue; const d = dist2(c.x, c.z, x, z); if (d < bd) { bd = d; best = c; } } return best; },
  clearAll() { this.list.forEach(c => c.remove()); this.list = []; }
};

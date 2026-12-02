'use strict';
/* ================= Ped pack (add-on): people who look and move like individuals =================
   Every random pedestrian now gets a real outfit (tees with Port Halcyon prints, flannels, puffer vests, dresses,
   skirts, shorts), natural hair and skin palettes, long hair / bobs / ponytails / curls / braids, beards, headphones,
   a height and a build of their own. On top of the game's walk cycle each person gets a personality: hip sway,
   swagger, slouch, hands in pockets, glancing around (and at you). Idle people check their phones, smoke, look at
   their watch or stretch, and passers-by stop to chat in pairs with hand gestures, nods and crossed arms.
   Only looks made by this pack are touched: the player, Russel, cops, soldiers and gangs keep their own models. */
const PedPack = (() => {
  const SKIN = ['#f6dcc8', '#f3d2b3', '#e8bf9a', '#e0ac69', '#c68642', '#a0663a', '#7a4a2a', '#5e3a22', '#4b2e1c'];
  const HAIR = ['#121212', '#1e1410', '#2a1a10', '#3b2314', '#5a3a1e', '#7a4b23', '#a8743a', '#c9a35b', '#dcc38e', '#8a3a22'];
  const GREY = ['#8c8c8c', '#b5b5b5', '#d8d8d8'], DYED = ['#2f6fd6', '#d63fa5', '#7b3fa0', '#1fa38a'];
  const TOPS = ['#f2f2f2', '#1a1a1a', '#9ea3a8', '#1f2a44', '#556b2f', '#6d1f2b', '#c9a227', '#8fb8de', '#e07a5f', '#2e5e4e', '#efe6d2', '#b7a6d9', '#2a7f7f', '#b5302a', '#d9a9b8', '#4a4f57'];
  const DENIM = ['#2b3a55', '#3c5478', '#1d2433', '#5f7896', '#1a1a1a'], TROUSER = ['#b8a77e', '#6b6e72', '#5a4030', '#4b5032', '#2c2c2c', '#1f2a44', '#8a7a62'];
  const SHOES = ['#f2f2f2', '#f2f2f2', '#141414', '#141414', '#5a3a22', '#a9784a', '#b5302a', '#1f2a44'];
  const BAGS = ['#2c3e50', '#6d4c41', '#1b1b1b', '#7b241c', '#4a6741', '#c9a227', '#d9c7a7'];
  const PRINTS = [['KRUNCHIES', '#d68910', '#fff8e1'], ['PHONK', '#c86bff', '#160a26'], ['HALCYON', '#7fdcff', '#0b1a2a'], ['STRATOS', '#9be7ff', '#0b0d12'],
    ['HELLO GASS!', '#ffffff', '#c0392b'], ['ARCADE 88', '#33f0ff', '#0a0a2a'], ['GOOD DAY LADS', '#f5d78e', '#14432a'], ['PIER 9', '#ffffff', '#1f5f8b']];

  // ---------- looks ----------
  function look(rng = Math.random) {
    const R = rng, pk = (a) => a[Math.floor(R() * a.length)], ch = (p) => R() < p;
    const fem = ch(0.5), old = ch(0.14), sporty = ch(0.16), office = !sporty && ch(0.18);
    const L = { __pp: 1, fem, age: old, skin: pk(SKIN), hairColor: old ? pk(GREY) : ch(0.05) ? pk(DYED) : pk(HAIR), hat: 0, hatColor: pk(TOPS), extra: 0,
      build: fem ? (ch(0.55) ? 0 : 1) : Math.floor(R() * 3), shoes: pk(SHOES), specs: ch(old ? 0.45 : 0.12), watch: ch(0.35), buds: 0, bag: 0, bagColor: pk(BAGS),
      height: fem ? 0.93 + R() * 0.06 : 0.97 + R() * 0.08, smile: ch(0.35), eye: pk(['#5b86b5', '#4a3222', '#3b5e3a', '#2b1c12', '#2b1c12']),
      gait: fem ? (ch(0.7) ? 1 : 0) : ch(0.3) ? 2 : 0, slouch: -0.03 + R() * 0.09, pockets: ch(fem ? 0.12 : 0.3), smoker: ch(0.16), shirtColor: '#f2f2f2', graphic: -1 };
    // hair
    if (fem) { L.hair = 0; L.hair2 = pk(['long', 'long', 'bob', 'pony', 'pony', 'curly', 'braids', 'bun']); if (L.hair2 === 'bun') { L.hair = 5; L.hair2 = null; } }
    else { const h = pk(['short', 'short', 'swept', 'swept', 'buzz', 'bald', 'curly', 'afro', 'pony', 'mohawk']); L.hair = { short: 1, swept: 2, buzz: 1, bald: 0, curly: 0, afro: 6, pony: 0, mohawk: 4 }[h]; if (h === 'curly' || h === 'pony') L.hair2 = h;
      if (h === 'buzz') L.sideHair = true; if (old && ch(0.5)) { L.hair = 0; L.sideHair = true; L.hair2 = null; }
      L.beard3d = ch(0.2); L.stubble = !L.beard3d && ch(0.25); L.mustache = !L.beard3d && ch(0.06); }
    // outfit
    if (office) { L.top = fem && ch(0.4) ? 1 : 3; L.topColor = pk(['#1f2a44', '#2c2c2c', '#4a4f57', '#3d3a36', '#5d6166', '#1b2a4a']); L.pants = L.topColor; L.shirtColor = pk(['#f2f2f2', '#dfe9f5', '#f5ede0']); L.shoes = pk(['#141414', '#3a2414']);
      L.bottom = fem && ch(0.5) ? 'skirt' : 'pants'; L.bag = ch(0.4) ? 2 : 0; L.bagColor = pk(['#1b1b1b', '#5a3a22']); if (L.top === 3 && !fem) L.extra = ch(0.08) ? 2 : 0; L.pockets = false; }
    else if (sporty) { L.top = pk([0, 0, 0, 2, 2, 4]); L.topColor = pk(TOPS); L.bottom = ch(0.6) ? 'shorts' : 'pants'; L.pants = pk(['#1a1a1a', '#2c2c2c', '#1f2a44', '#4a4f57']); L.shoes = pk(['#f2f2f2', '#b5302a', '#2f6fd6', '#141414', '#e0e000']);
      L.phones = ch(0.45); L.buds = !L.phones && ch(0.3) ? 2 : 0; L.hat = ch(0.25) ? 1 : 0; L.graphic = ch(0.4) ? Math.floor(R() * PRINTS.length) : -1; L.smoker = false; L.gait = fem ? 1 : 0; L.slouch = -0.02; }
    else {
      const kind = fem ? pk(['tee', 'tee', 'tee', 'jacket', 'hoodie', 'dress', 'dress', 'skirt', 'skirt', 'vest']) : pk(['tee', 'tee', 'tee', 'tee', 'jacket', 'jacket', 'flannel', 'flannel', 'hoodie', 'hoodie', 'vest', 'vest', 'tank']);
      L.topColor = pk(TOPS); L.pants = ch(0.6) ? pk(DENIM) : pk(TROUSER); L.bottom = 'pants';
      if (kind === 'tee') { L.top = 0; L.graphic = ch(0.45) ? Math.floor(R() * PRINTS.length) : -1; if (ch(0.25)) L.bottom = 'shorts'; }
      if (kind === 'tank') { L.top = 4; L.bottom = ch(0.6) ? 'shorts' : 'pants'; }
      if (kind === 'jacket') { L.top = 1; L.shirtColor = pk(['#f2f2f2', '#1a1a1a', '#9ea3a8', '#efe6d2']); L.topColor = pk(['#3a2a1e', '#1a1a1a', '#556b2f', '#5f7896', '#6d1f2b', '#8a7a62']); }
      if (kind === 'flannel') { L.top = 1; L.plaid = true; L.shirtColor = pk(['#f2f2f2', '#1a1a1a', '#9ea3a8']); L.topColor = pk(['#a8262b', '#2e5e4e', '#1f2a44', '#5a3a22', '#c9a227']); }
      if (kind === 'hoodie') { L.top = 2; L.graphic = ch(0.3) ? Math.floor(R() * PRINTS.length) : -1; }
      if (kind === 'vest') { L.top = pk([0, 2]); L.vest = pk(['#1a1a1a', '#1f2a44', '#b5302a', '#556b2f', '#c9a227', '#e8e2d6']); }
      if (kind === 'dress') { L.top = 0; L.bottom = 'dress'; L.topColor = pk(['#6d1f2b', '#1a1a1a', '#2a7f7f', '#d9a9b8', '#efe6d2', '#c9a227', '#8fb8de', '#556b2f']); }
      if (kind === 'skirt') { L.top = pk([0, 0, 1]); L.bottom = 'skirt'; L.skirtColor = pk(['#1a1a1a', '#2b3a55', '#6d1f2b', '#b8a77e', '#4a4f57', '#c9a227']); }
      L.hat = ch(0.16) ? pk([1, 1, 2, 3]) : 0; if (ch(0.12)) L.extra = 1; L.bag = ch(0.22) ? 1 : ch(0.18) ? 2 : 0; L.phones = ch(0.08);
    }
    if (L.bottom === 'skirt' || L.bottom === 'dress') { L.legs = ch(0.4) ? 'tights' : 'skin'; L.tights = pk(['#1a1a1a', '#2a2420', '#3a3a44']); L.shoes = pk(['#141414', '#5a3a22', '#b5302a', '#f2f2f2', '#d9a9b8']); }
    return L;
  }

  // ---------- materials & textures ----------
  const MC = {};
  const std = (k, o) => MC[k] || (MC[k] = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o)));
  const cloth = (c) => (typeof clothMat === 'function' ? clothMat(c) : std('c' + c, { color: c }));
  const skinM = (c) => (typeof skinMat === 'function' ? skinMat(c) : std('s' + c, { color: c, roughness: 0.6 }));
  const hairM = (c) => std('hr' + c, { color: c, roughness: 0.72, map: typeof Tex !== 'undefined' && Tex.hairTex ? Tex.hairTex() : null, side: THREE.DoubleSide });
  function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  const plaidM = (col) => MC['pl' + col] || (MC['pl' + col] = new THREE.MeshStandardMaterial({ roughness: 0.9, map: (() => { const t = canvas(64, 64, (g) => {
    g.fillStyle = col; g.fillRect(0, 0, 64, 64); g.globalAlpha = 0.45; g.fillStyle = '#111'; for (const p of [8, 40]) { g.fillRect(p, 0, 10, 64); g.fillRect(0, p, 64, 10); }
    g.globalAlpha = 0.35; g.fillStyle = '#fff'; for (const p of [28, 58]) { g.fillRect(p, 0, 2, 64); g.fillRect(0, p, 64, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })() }));
  const quiltM = (col) => MC['q' + col] || (MC['q' + col] = new THREE.MeshStandardMaterial({ roughness: 0.55, color: col, map: (() => { const t = canvas(16, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 64); for (let y = 0; y < 64; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#8a8a8a'); g.fillStyle = gr; g.fillRect(0, y, 16, 16); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.6); return t; })() }));
  let printTex = null; const printGeo = [];
  function prints() { if (printTex) return; printTex = canvas(512, 256, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle';
    PRINTS.forEach(([t, ink, bg], i) => { const x = (i % 4) * 128, y = Math.floor(i / 4) * 128; g.clearRect(x, y, 128, 128);
      g.fillStyle = bg; g.beginPath(); g.arc(x + 64, y + 64, 54, 0, 6.3); g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(x + 64, y + 64, 48, 0, 6.3); g.stroke();
      g.fillStyle = ink; let s = 30; do { g.font = `900 ${s}px "Arial Black", Impact, sans-serif`; s -= 2; } while (g.measureText(t).width > 92 && s > 10); g.fillText(t, x + 64, y + 66);
      g.font = 'bold 10px Arial'; g.fillText('PORT HALCYON', x + 64, y + 34); }); });
    MC.print = new THREE.MeshStandardMaterial({ map: printTex, transparent: true, alphaTest: 0.3, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    PRINTS.forEach((_, i) => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv, u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) / 2; for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / 4, v1 - 0.5 + uv.getY(k) / 2); printGeo.push(g); }); }

  // ---------- shared geometry ----------
  let GG = null;
  function geos() { if (GG) return GG; const T = THREE, HH = typeof HEAD_H !== 'undefined' ? HEAD_H : 0.27, hr = typeof headR === 'function' ? headR : (t) => [0.1, t * HH];
    // a sheet of hair that follows the head from the crown and falls behind it (open at the face)
    const sheet = (yEnd, flare, phiS, phiL) => { const pts = []; const n = 16; for (let i = 0; i <= n; i++) { const t = i / n; const y = 0.265 - t * (0.265 - yEnd); let r;
        if (y > 0.05) { const tt = Math.min(1, Math.max(0, y / HH)); r = hr(tt)[0] * 1.09 + 0.007; } else r = 0.105 + (0.05 - y) * flare; pts.push(new T.Vector2(Math.max(0.01, r), y)); }
      return new T.LatheGeometry(pts.reverse(), 22, phiS, phiL); };
    GG = { long: sheet(-0.2, 0.18, 1.15, TAU - 2.3), bob: sheet(0.03, 0.4, 0.95, TAU - 1.9), lump: new T.SphereGeometry(0.5, 8, 6), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 8),
      tail: (() => { const g = new T.CylinderGeometry(0.03, 0.012, 0.3, 8); g.translate(0, -0.15, 0); return g; })(), braid: (() => { const g = new T.CylinderGeometry(0.018, 0.012, 0.36, 6); g.translate(0, -0.18, 0); return g; })(),
      skirt: new T.CylinderGeometry(0.17, 0.25, 0.42, 16, 1, true), dress: new T.CylinderGeometry(0.17, 0.27, 0.58, 16, 1, true), band: new T.TorusGeometry(0.128, 0.011, 6, 18, Math.PI),
      cig: (() => { const g = new T.CylinderGeometry(0.004, 0.004, 0.07, 5); g.rotateX(Math.PI / 2); return g; })(), phone: new T.BoxGeometry(0.07, 0.14, 0.01) };
    return GG; }

  const matIs = (m, hex) => { if (!m || !m.color) return false; const c = new THREE.Color(hex); return Math.abs(m.color.r - c.r) + Math.abs(m.color.g - c.g) + Math.abs(m.color.b - c.b) < 0.01; };
  // ---------- dress a freshly built human ----------
  function dress(H, L) {
    const T = THREE, g = geos(), C = H.C, add = (p, geo, mat, sx, sy, sz, x, y, z) => { const m = new T.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
    H.root.scale.setScalar(L.height || 1);
    const topHex = C.top, skin = skinM(C.skin), bw = H.bw || 1, bd = H.bd || 1, fz = 0.125 * bd;
    // body shape
    if (L.fem) { H.shL.position.x *= 0.9; H.shR.position.x *= 0.9; const tm = H.torso.children.find(c => c.isMesh); if (tm) tm.scale.x *= 0.93;
      const pel = H.hips.children[0]; if (pel) pel.scale.x *= 1.07;
}
    // flannel: plaid replaces the jacket colour everywhere
    if (L.plaid) { const pm = plaidM(topHex); H.root.traverse(o => { if (o.isMesh && matIs(o.material, topHex) && o.material.map) o.material = pm; }); }
    // printed tee / hoodie
    if (L.graphic >= 0 && (L.top === 0 || L.top === 2)) { prints(); const m = new T.Mesh(printGeo[L.graphic], MC.print); m.scale.set(0.15 * bw, 0.15, 1); m.position.set(0, L.top === 2 ? 0.37 : 0.33, 0.131 * bd + (L.fem ? 0.03 : 0.004)); H.torso.add(m); }
    // puffer vest over the top
    if (L.vest) { const tm = H.torso.children.find(c => c.isMesh); if (tm) { const v = add(H.torso, tm.geometry, quiltM(L.vest), tm.scale.x * 1.09, 0.92, tm.scale.z * 1.14, 0, 0.02, 0); v.castShadow = true; } }
    // legs and bottoms
    const legMesh = (grp) => grp.children.find(c => c.isMesh);
    const bareLegs = () => { const lm = L.legs === 'tights' ? std('ti' + L.tights, { color: L.tights, roughness: 0.45 }) : skin; for (const g2 of [H.hipL, H.hipR, H.knL, H.knR]) { const m = legMesh(g2); if (m) m.material = lm; } C.pants = L.legs === 'tights' ? L.tights : C.skin; };
    if (L.bottom === 'shorts') { for (const k of [H.knL, H.knR]) { const m = legMesh(k); if (m) m.material = skin; add(k, g.cyl, cloth(L.pants), 0.135 * bw, 0.07, 0.14, 0, -0.02, 0); } }
    if (L.bottom === 'skirt') { const sc = cloth(L.skirtColor || L.pants); const s = add(H.hips, g.skirt, sc, bw, 1, 0.85 * bd, 0, -0.16, 0); s.material = MC['sk' + (L.skirtColor || L.pants)] || (MC['sk' + (L.skirtColor || L.pants)] = std('skk' + (L.skirtColor || L.pants), { color: L.skirtColor || L.pants, side: T.DoubleSide, map: sc.map }));
      const pel = H.hips.children[0]; if (pel) pel.material = sc; bareLegs(); }
    if (L.bottom === 'dress') { const dm = std('dr' + topHex, { color: topHex, side: T.DoubleSide, roughness: 0.8, map: cloth(topHex).map }); add(H.hips, g.dress, dm, bw, 1, 0.85 * bd, 0, -0.23, 0);
      const pel = H.hips.children[0]; if (pel) pel.material = cloth(topHex); for (const k of [1, 2]) if (H.hips.children[k]) H.hips.children[k].visible = false; bareLegs(); }
    // hair
    const hm = hairM(C.hair), Hd = H.head, Gm = typeof humanGeos === 'function' ? humanGeos() : null, scalp = () => Gm && add(Hd, Gm.scalp, hm, 1, 1, 1.1, 0, -0.012, -0.004);
    if (L.hair2 === 'long') { scalp(); add(Hd, g.long, hm, 1, 1, 1.1, 0, 0, 0); }
    if (L.hair2 === 'bob') { scalp(); add(Hd, g.bob, hm, 1.02, 1, 1.12, 0, 0, 0); for (const s of [1, -1]) add(Hd, g.lump, hm, 0.05, 0.03, 0.09, s * 0.06, 0.245, 0.07).rotation.z = s * 0.4; }
    if (L.hair2 === 'pony') { scalp(); add(Hd, g.lump, hm, 0.07, 0.07, 0.07, 0, 0.22, -0.12); const t = add(Hd, g.tail, hm, 1, 1, 1, 0, 0.22, -0.13); t.rotation.x = 0.35; H._tail = t; add(Hd, g.cyl, cloth('#1a1a1a'), 0.05, 0.015, 0.05, 0, 0.21, -0.135).rotation.x = 1.2; }
    if (L.hair2 === 'braids') { scalp(); for (const s of [1, -1]) { const b = add(Hd, g.braid, hm, 1, 1, 1, s * 0.06, 0.12, -0.1); b.rotation.x = 0.25; b.rotation.z = s * 0.12; } }
    if (L.hair2 === 'curly') { scalp(); const r = mulberry32(((L.height * 1e4) | 0) + 7); for (let i = 0; i < 18; i++) { const a = r() * TAU, e = 0.25 + r() * 1.05, rad = 0.118; const x = Math.cos(a) * Math.cos(e) * rad, y = 0.13 + Math.sin(e) * rad, z = Math.sin(a) * Math.cos(e) * rad * 1.1;
        if (z > 0.07 && y < 0.2) continue; const s = 0.06 + r() * 0.03; add(Hd, g.lump, hm, s, s, s, x, y, z); } }
    // headphones
    if (L.phones) { const pm = std('hp' + (L.fem ? 1 : 0), { color: L.fem ? '#e8e2d6' : '#141414', roughness: 0.4 }); const b = add(Hd, g.band, pm, 1, 1, 1, 0, 0.17, 0); b.rotation.y = Math.PI / 2; b.scale.set(1, 1.05, 1);
      for (const s of [1, -1]) { const c = add(Hd, g.cyl, pm, 0.07, 0.03, 0.07, s * 0.118, 0.14, 0); c.rotation.z = Math.PI / 2; } }
    return H;
  }

  // ---------- behaviour layer ----------
  const ACTS = ['phone', 'phone', 'smoke', 'watch', 'stretch', 'look', 'look'];
  function prop(p, kind) { const H = p.H; p._props = p._props || {}; let m = p._props[kind]; if (m) { m.visible = true; return m; } const g = geos(), T = THREE;
    if (kind === 'phone') { m = new T.Mesh(g.phone, std('ph', { color: '#0d0d0f', roughness: 0.3, metalness: 0.4, emissive: '#2d5a8a', emissiveIntensity: 0.6 })); m.position.set(0.0, -0.33, 0.05); m.rotation.x = -0.4; H.elR.add(m); }
    if (kind === 'cig') { m = new T.Group(); const c = new T.Mesh(g.cig, std('cig', { color: '#f4f1ea', roughness: 0.9 })); m.add(c); const e = new T.Mesh(g.lump, new T.MeshBasicMaterial({ color: 0xff5a1a })); e.scale.setScalar(0.009); e.position.z = 0.036; m.add(e); m.position.set(-0.02, -0.33, 0.04); H.elR.add(m); }
    p._props[kind] = m; return m; }
  function hideProps(p) { if (p._props) for (const k in p._props) p._props[k].visible = false; }
  function endAct(p) { if (p._act === 'chat' && p._mate && p._mate._mate === p) { const q = p._mate; q._mate = null; if (q.state === 'idle') q.waitT = Math.min(q.waitT, 0.4 + Math.random()); } p._act = null; p._mate = null; hideProps(p); }

  function pose(p, dt) {
    const H = p.H, L = p.look, P = G.player, t = G.t + p.id * 1.7, idle = p.state === 'idle', walk = p.state === 'walk', amp = clamp(p.spd / 2.5, 0, 1), ph = H.phase;
    const rain = (G.rainAmt || 0) > 0.35 && p.id % 3 === 0;
    // posture & gait personality
    if (walk || idle) { H.torso.rotation.x += L.slouch; H.head.rotation.x -= L.slouch * 0.7;
      if (L.gait === 1 && walk) { H.hips.rotation.z += Math.cos(ph) * 0.06 * amp; H.hips.rotation.y += Math.sin(ph) * 0.05 * amp; H.shL.rotation.z -= 0.03; H.shR.rotation.z += 0.03; }
      if (L.gait === 2 && walk) { H.torso.rotation.y += Math.sin(ph) * 0.08 * amp; H.shL.rotation.z += 0.06; H.shR.rotation.z -= 0.06; H.hips.position.y -= 0.01; }
      if (H._tail) H._tail.rotation.x = 0.35 + Math.sin(ph * 2) * 0.12 * amp, H._tail.rotation.z = Math.sin(ph) * 0.15 * amp; }
    if (walk && L.pockets && !rain && !p.onPhone) { H.shL.rotation.set(-0.06, 0, 0.17); H.elL.rotation.x = -0.6; H.shR.rotation.set(-0.06, 0, -0.17); H.elR.rotation.x = -0.6; }
    // glance around, and at the player when close
    p._lt = (p._lt || 0) - dt; if (p._lt <= 0) { p._lt = 1.5 + Math.random() * 4; const d2 = dist2(p.x, p.z, P.x, P.z);
      p._ly = d2 < 64 && Math.random() < 0.6 ? clamp(angDiff(p.h, Math.atan2(P.x - p.x, P.z - p.z)), -1.1, 1.1) : Math.random() < 0.5 ? 0 : (Math.random() - 0.5) * 1.2; }
    p._hy = lerp(p._hy || 0, p._act === 'chat' || p._act === 'phone' ? 0 : p._ly || 0, Math.min(1, dt * 3)); H.head.rotation.y += p._hy;
    if (!idle) return;
    const a = p._act;
    if (a === 'phone') { prop(p, 'phone'); H.shR.rotation.set(-0.3, 0, 0.27); H.elR.rotation.x = -1.5; H.shL.rotation.set(-0.27, 0, -0.3); H.elL.rotation.x = -1.58; H.head.rotation.x += 0.42; H.torso.rotation.x += 0.04;
      if (Math.sin(t * 0.9) > 0.92) H.elR.rotation.x -= 0.15; }
    else if (a === 'smoke') { prop(p, 'cig'); const c = (t % 5.5) / 5.5, up = c < 0.18 ? c / 0.18 : c < 0.32 ? 1 : c < 0.45 ? 1 - (c - 0.32) / 0.13 : 0, sm = up * up * (3 - 2 * up);
      H.shR.rotation.set(-0.15 - sm * 0.4, 0, 0.05 + sm * 0.38); H.elR.rotation.x = -0.9 - sm * 1.5; H.shL.rotation.set(-0.06, 0, 0.17); H.elL.rotation.x = -0.6;
      if (c > 0.46 && c < 0.48 && !p._puffed && typeof Effects !== 'undefined' && Effects.smoke) { p._puffed = true; const hh = L.height || 1; try { Effects.smoke(p.x + Math.sin(p.h) * 0.25, p.y + 1.62 * hh, p.z + Math.cos(p.h) * 0.25, 0.85, 0.22); } catch (e) { } }
      if (c < 0.4) p._puffed = false; }
    else if (a === 'watch') { const c = (t % 7) / 7; if (c < 0.35) { H.shL.rotation.set(-0.55, 0, -0.42); H.elL.rotation.x = -1.6; H.head.rotation.x += 0.35; H.head.rotation.y -= 0.25; } else { H.shL.rotation.set(-0.06, 0, 0.17); H.elL.rotation.x = -0.6; } }
    else if (a === 'stretch') { const c = (t % 9) / 9; if (c < 0.28) { const k = Math.sin(c / 0.28 * Math.PI); H.shL.rotation.set(-2.9 * k, 0, 0.25 * k); H.shR.rotation.set(-2.9 * k, 0, -0.25 * k); H.elL.rotation.x = H.elR.rotation.x = -0.4 * k; H.torso.rotation.x -= 0.12 * k; H.head.rotation.x -= 0.25 * k; } }
    else if (a === 'look') { H.shL.rotation.set(-0.06, 0, 0.17); H.elL.rotation.x = -0.6; H.shR.rotation.set(-0.06, 0, -0.17); H.elR.rotation.x = -0.6; H.hips.rotation.z += Math.sin(t * 0.35) * 0.04; }
    else if (a === 'chat') { const q = p._mate; if (q && q.alive) p.h += angDiff(p.h, Math.atan2(q.x - p.x, q.z - p.z)) * Math.min(1, dt * 4);
      const talking = Math.floor((G.t + (p._chatSeed || 0)) / 2.6) % 2 === (p._chatSide || 0);
      if (talking) { const w = Math.sin(t * 3.1), w2 = Math.sin(t * 2.3 + 1);
        H.shR.rotation.set(-0.45 + w * 0.22, 0, -0.25 + w2 * 0.12); H.elR.rotation.x = -1.25 + w2 * 0.35; if (p.id % 2) { H.shL.rotation.set(-0.35 + w2 * 0.2, 0, 0.25); H.elL.rotation.x = -1.1 + w * 0.3; }
        H.head.rotation.x += Math.sin(t * 5.3) * 0.05; H.torso.rotation.y += w * 0.05; }
      else { if (L.fem || p.id % 3) { H.shL.rotation.set(-0.42, 0, -0.38); H.elL.rotation.x = -1.95; H.shR.rotation.set(-0.48, 0, 0.42); H.elR.rotation.x = -1.9; }   // arms folded
        else { H.shL.rotation.set(-0.06, 0, 0.17); H.elL.rotation.x = -0.6; H.shR.rotation.set(-0.06, 0, -0.17); H.elR.rotation.x = -0.6; }
        const nod = Math.max(0, Math.sin(t * 0.8)) > 0.8 ? Math.sin(t * 9) * 0.12 : 0; H.head.rotation.x += nod; }
      if (Math.sin(t * 0.37 + p.id) > 0.985) H.torso.rotation.x -= 0.15;   // a laugh
    }
  }

  function life(p, dt) {
    if (!p.look || !p.look.__pp || p.type !== 'civ') return;
    if (!p.alive || p.ragdoll || p.inCar || p.inSeq || p.handsUpT > 0) { if (p._act) endAct(p); return; }
    const P = G.player, pd2 = dist2(p.x, p.z, P.x, P.z); if (pd2 > 65 * 65) { if (p._act && p.state !== 'idle') endAct(p); return; }
    if (p.state !== 'idle' && p._act) endAct(p);
    if (p.state === 'walk' && pd2 < 70 * 70 && Math.random() < dt * 0.03) { p.state = 'idle'; p.waitT = 5 + Math.random() * 10; }      // stop for a moment now and then
    if (p.state === 'idle' && !p._act) { let a = ACTS[Math.floor(Math.random() * ACTS.length)]; if (a === 'smoke' && !p.look.smoker) a = 'phone'; p._act = a; }
    pose(p, dt);
  }
  // two passers-by who meet stop for a chat
  let chatT = 0;
  function chats(dt) { chatT -= dt; if (chatT > 0 || typeof Peds === 'undefined') return; chatT = 0.8; const P = G.player;
    const free = Peds.list.filter(p => p.look && p.look.__pp && p.type === 'civ' && p.alive && !p.ragdoll && !p.inCar && !p.inSeq && p.state === 'walk' && !p._act && !(p.handsUpT > 0) && dist2(p.x, p.z, P.x, P.z) < 55 * 55);
    for (let i = 0; i < free.length; i++) { const a = free[i]; if (a._act) continue; for (let j = i + 1; j < free.length; j++) { const b = free[j]; if (b._act) continue;
      const d2 = dist2(a.x, a.z, b.x, b.z); if (d2 > 3.2 * 3.2 || d2 < 0.5 || Math.random() > 0.45) continue;
      const w = 8 + Math.random() * 12; for (const [x, y, side] of [[a, b, 0], [b, a, 1]]) { x.state = 'idle'; x.waitT = w; x._act = 'chat'; x._mate = y; x._chatSide = side; x._chatSeed = a.id; x.spd = 0; }
      // step to a comfortable distance (1.1 m) on the line between them
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(d2), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; a._goal = [mx - dx / d * 0.55, mz - dz / d * 0.55]; b._goal = [mx + dx / d * 0.55, mz + dz / d * 0.55]; break; } } }
  function settle(p, dt) { if (!p._goal || p._act !== 'chat') { p._goal = null; return; } const [gx, gz] = p._goal, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (d < 0.05) { p._goal = null; return; }
    const st = Math.min(d, dt * 1.2); const r = World.collideCircle ? World.collideCircle(p.x + dx / d * st, p.z + dz / d * st, 0.3, 0) : { x: p.x + dx / d * st, z: p.z + dz / d * st }; p.x = r.x; p.z = r.z; if (p.sync) p.sync(); }

  // ---------- hook in ----------
  function install() {
    if (typeof makeHuman !== 'function' || typeof Ped === 'undefined' || typeof randomLook !== 'function' || install.done) return !!install.done; install.done = true;
    const mh = makeHuman; window.makeHuman = function (lk) { const H = mh.apply(this, arguments); try { if (lk && lk.__pp) dress(H, lk); } catch (e) { PedPack.err = e; } return H; };
    const rl = randomLook; window.randomLook = function (rng) { try { return look(rng || Math.random); } catch (e) { PedPack.err = e; return rl.apply(this, arguments); } };
    const up = Ped.prototype.update; Ped.prototype.update = function (dt) { up.call(this, dt); try { if (this.look && this.look.__pp) { settle(this, dt); life(this, dt); } } catch (e) { PedPack.err = e; } };
    const rm = Ped.prototype.remove; if (rm) Ped.prototype.remove = function () { try { if (this._act) endAct(this); } catch (e) { } return rm.apply(this, arguments); };
    if (typeof Gfx !== 'undefined' && Gfx.frame) { const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { if (G.mode === 'play') chats(Math.min(0.1, raw || 0.016)); } catch (e) { PedPack.err = e; } return r; }; }
    if (typeof Car !== 'undefined' && Car.prototype.setBust) { const sb = Car.prototype.setBust; Car.prototype.setBust = function (lk) { const r = sb.apply(this, arguments); try { if (lk && lk.__pp && lk.hair2 && this.bust && this.seatLocal) { const Gm = humanGeos(), [sx, sz] = this.seatLocal, yb = this.cab.big ? this.def.H * 0.45 : this.cab.yb;
      const hr = new THREE.Mesh(Gm.scalp, hairMat(lookColors(lk).hair)); hr.scale.set(1, 1, 1.1); hr.position.set(sx, yb + 0.31, sz); this.bust.add(hr); } } catch (e) { } return r; }; }
    return true;
  }
  if (!install()) { const iv = setInterval(() => { if (install()) clearInterval(iv); }, 200); }
  return { look, dress, PRINTS, install };
})();

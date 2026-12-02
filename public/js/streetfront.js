'use strict';
/* ================= Street fronts (add-on): shops, lobbies and neon =================
   Downtown and midtown towers used to meet the pavement as blank walls. This gives every street-facing
   ground floor a run of Port Halcyon shops (lit windows with interiors, branded fascia signs, striped
   awnings, vertical neon blades), a proper lobby with a named canopy on the big towers, and neon crowns
   on some of the tallest roofs. Everything is drawn from one 2048² canvas atlas and merged per 160 m tile
   (3 draw calls a tile), placed from a fixed seed so every player sees the same street. The atlas material
   follows the game's own window-light night factor, so signs, shop windows and neon light up after dark. */
const StreetFront = (() => {
  // [name, tagline, background, ink, font]
  const BRANDS = [
    ['KRUNCHIES', 'Salt & vinegar since forever', '#d68910', '#fff8e1', 'Impact'],
    ['HELLO GASS!', 'Fuel · snacks · good vibes', '#c0392b', '#ffffff', 'Arial Black'],
    ['GOOD DAY LADS', 'Pub & grill', '#14432a', '#f5d78e', 'Georgia'],
    ['AMEN TEA HOUSE', 'Calm blends by Brother Amen', '#5b3a29', '#f3e2c0', 'Georgia'],
    ['BOWTIE BARBERS', 'Fades · shaves · gossip', '#1c2833', '#e8e8e8', 'Trebuchet MS'],
    ['STRATOS AERO', 'Flight school · no refunds', '#0b0d12', '#7fdcff', 'Arial Black'],
    ['PHONK RECORDS', 'Vinyl · tapes · bass', '#160a26', '#c86bff', 'Impact'],
    ['HALCYON HERALD', 'News you can almost trust', '#f4f1ea', '#111111', 'Georgia'],
    ['PIER 9 FISH & CHIPS', 'Fresh off the boat', '#1f5f8b', '#ffffff', 'Trebuchet MS'],
    ['NEON NOODLE', 'Open til 4am', '#111111', '#ff4fa3', 'Arial Black'],
    ['TACO TORNADO', 'Spin the bottle of hot sauce', '#f1c40f', '#7b1f12', 'Impact'],
    ['ARCADE 88', 'High scores · cold sodas', '#0a0a2a', '#33f0ff', 'Courier New'],
    ['PAWN & PRAYER', 'We buy anything', '#3d3d3d', '#ffd34d', 'Georgia'],
    ['KILOWATT', 'Electronics & repairs', '#1565c0', '#ffffff', 'Arial Black'],
    ['SUNSET PHARMACY', 'Open 7 days', '#ffffff', '#1e8449', 'Trebuchet MS'],
    ['SPIN CYCLE', 'Coin laundry', '#00838f', '#ffffff', 'Arial Black'],
    ['GOLDEN GRILL', 'Burgers · shakes', '#7b1f12', '#ffc94d', 'Impact'],
    ['CHERRY CUE', 'Billiards & bar', '#5a0f1f', '#ff8fa3', 'Georgia'],
    ['PRESIDENTIAL PIZZA', 'By executive order', '#1b2a4a', '#ffffff', 'Impact'],
    ['HEATWAVE GYM', 'No pain no gain', '#e65100', '#111111', 'Arial Black'],
    ['DRIFT KINGS', 'Tyres · wheels · smoke', '#111111', '#ffd400', 'Impact'],
    ['HALCYON SAVINGS', 'Banking since 1921', '#e9e4d8', '#1b2a4a', 'Georgia'],
    ['BLUE LAGOON SURF', 'Boards · wax · wetsuits', '#29b6e8', '#ffffff', 'Trebuchet MS'],
    ['MIDNIGHT DONUTS', 'Hot glazed all night', '#2a1b3d', '#ffb3d9', 'Arial Black'],
    ['QUICK FIX PHONES', 'Screens in 30 minutes', '#ffffff', '#c0392b', 'Arial Black'],
    ['LUCKY 7 LOTTO', 'Feeling lucky?', '#1e8449', '#ffe066', 'Impact'],
    ['HARBOUR BAKERY', 'Sourdough · pies', '#f0d9b5', '#5b3a29', 'Georgia'],
    ['CORNER DELI', 'Subs · coffee · lotto', '#2e7d32', '#ffffff', 'Trebuchet MS'],
    ['VHS PALACE', 'Be kind, rewind', '#3a0ca3', '#ffd60a', 'Impact'],
    ['SALT & VINEGAR CAFE', 'Brunch all day', '#e8e2d6', '#7d1d2c', 'Georgia'],
    ['THE WOK STOP', 'Fast · hot · fresh', '#b71c1c', '#ffe9a8', 'Arial Black'],
    ['FLINT & STEEL', 'Official merch store', '#1a1a1a', '#ff7a1a', 'Impact']];
  const TOWERS = ['HALCYON TOWER', 'MERIDIAN ONE', 'CORAL PLAZA', 'APEX HOUSE', 'THE SOVEREIGN', 'HARBOUR POINT', 'ONE KRUNCH SQUARE', 'STRATOS CENTRE'];
  const CROWNS = [['HALCYON', '#7fdcff'], ['KRUNCHIES', '#ffb020'], ['STRATOS', '#9be7ff'], ['HERALD', '#ffffff'], ['PHONK FM', '#d27bff'], ['HELLO GASS', '#ff5a4f'], ['SAVINGS', '#7dffb2'], ['ARCADE 88', '#33f0ff']];
  const BLADES = [['BAR', '#ff4fa3'], ['CAFE', '#ffd27f'], ['HOTEL', '#7fdcff'], ['OPEN', '#ff5a4f'], ['PHONK', '#c86bff'], ['PIZZA', '#ffb020'], ['TACOS', '#ffe066'], ['PAWN', '#ffd34d'],
    ['GAMES', '#33f0ff'], ['DINER', '#ff8fa3'], ['NOODLE', '#ff4fa3'], ['VHS', '#ffd60a'], ['GYM', '#ff8a3d'], ['DELI', '#7dffb2'], ['LOTTO', '#ffe066'], ['CLUB', '#9b7dff']];
  const AT = 2048;
  // atlas regions (pixels): signs 512x128 (4 x 10) from y 0; windows 256² (8) at y 1280; crowns 512x128 (4 x 2) at y 1536; blades 128x256 (16) at y 1792
  const cell = (x, y, w, h) => { const p = 3; return [(x + p) / AT, 1 - (y + h - p) / AT, (x + w - p) / AT, 1 - (y + p) / AT]; };
  const signUV = (i) => cell((i % 4) * 512, Math.floor(i / 4) * 128, 512, 128);
  const winUV = (i) => cell(i * 256, 1280, 256, 256);
  const crownUV = (i) => cell((i % 4) * 512, 1536 + Math.floor(i / 4) * 128, 512, 128);
  const bladeUV = (i) => cell(i * 128, 1792, 128, 256);

  function fit(g, text, maxW, size, font, weight) { let s = size; do { g.font = `${weight || 'bold'} ${s}px "${font}", Arial, sans-serif`; s -= 2; } while (g.measureText(text).width > maxW && s > 10); return s; }
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = AT; const g = c.getContext('2d'), r = mulberry32(4242);
    g.fillStyle = '#222'; g.fillRect(0, 0, AT, AT); g.textAlign = 'center'; g.textBaseline = 'middle';
    // ---- shop signs: lightbox fascia with a name and a tagline
    BRANDS.forEach(([name, sub, bg, ink, font], i) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 128;
      g.fillStyle = bg; g.fillRect(x, y, 512, 128); const gr = g.createLinearGradient(0, y, 0, y + 128); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = gr; g.fillRect(x, y, 512, 128);
      g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 3; g.strokeRect(x + 8, y + 8, 496, 112); g.globalAlpha = 1;
      g.fillStyle = ink; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowOffsetY = 2; g.shadowBlur = 3; fit(g, name, 470, 62, font); g.fillText(name, x + 256, y + 54);
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; fit(g, sub, 440, 22, 'Georgia', 'italic'); g.globalAlpha = 0.85; g.fillText(sub, x + 256, y + 100); g.globalAlpha = 1; });
    // ---- tower canopies: brushed dark metal, gold capitals
    TOWERS.forEach((t, k) => { const i = 32 + k, x = (i % 4) * 512, y = Math.floor(i / 4) * 128; const gr = g.createLinearGradient(x, 0, x + 512, 0); gr.addColorStop(0, '#15181c'); gr.addColorStop(0.5, '#2a2f36'); gr.addColorStop(1, '#15181c'); g.fillStyle = gr; g.fillRect(x, y, 512, 128);
      g.fillStyle = '#d9b45a'; fit(g, t.split('').join(' '), 480, 46, 'Georgia'); g.fillText(t.split('').join(' '), x + 256, y + 66); g.fillRect(x + 60, y + 104, 392, 2); g.fillRect(x + 60, y + 24, 392, 2); });
    // ---- shop windows (interiors): 0 shop, 1 cafe, 2 boutique, 3 bar, 4 shutter, 5 electronics, 6 diner, 7 lobby
    for (let v = 0; v < 8; v++) { const x = v * 256, y = 1280; g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip();
      const warm = v === 3 ? ['#3a0f2a', '#7a1f4a'] : v === 5 ? ['#0c1e33', '#1f4f7a'] : v === 7 ? ['#3a3026', '#9a8664'] : ['#4a3626', '#c99a5a'];
      let gr = g.createLinearGradient(0, y, 0, y + 256); gr.addColorStop(0, warm[1]); gr.addColorStop(1, warm[0]); g.fillStyle = gr; g.fillRect(x, y, 256, 256);
      if (v === 0) for (let s = 0; s < 4; s++) { g.fillStyle = '#2b2018'; g.fillRect(x + 10, y + 70 + s * 46, 236, 6); for (let k = 0; k < 14; k++) { g.fillStyle = `hsl(${r() * 360 | 0},55%,${45 + r() * 20 | 0}%)`; g.fillRect(x + 14 + k * 16.5, y + 46 + s * 46, 12, 24); } }
      if (v === 1 || v === 6) { for (let k = 0; k < 3; k++) { g.fillStyle = '#ffe3a3'; g.beginPath(); g.arc(x + 45 + k * 83, y + 40, 10, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,220,150,0.25)'; g.beginPath(); g.arc(x + 45 + k * 83, y + 60, 38, 0, 6.3); g.fill(); }
        for (let k = 0; k < 3; k++) { g.fillStyle = v === 6 ? '#8e1b1b' : '#3b2a1e'; g.fillRect(x + 20 + k * 80, y + 170, 56, 10); g.fillRect(x + 44 + k * 80, y + 180, 8, 60); g.fillStyle = '#1a1310'; g.beginPath(); g.arc(x + 30 + k * 80, y + 150, 11, 0, 6.3); g.fill(); g.fillRect(x + 22 + k * 80, y + 150, 16, 34); } }
      if (v === 2) { g.fillStyle = '#2a2a2a'; g.fillRect(x + 10, y + 60, 236, 4); for (let k = 0; k < 12; k++) { g.fillStyle = `hsl(${r() * 360 | 0},40%,${35 + r() * 30 | 0}%)`; g.fillRect(x + 16 + k * 19, y + 64, 14, 70 + r() * 30); }
        for (let k = 0; k < 2; k++) { g.fillStyle = '#e8e0d8'; g.beginPath(); g.ellipse(x + 70 + k * 120, y + 175, 16, 40, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + 70 + k * 120, y + 128, 11, 0, 6.3); g.fill(); } }
      if (v === 3) { g.fillStyle = '#ff4fa3'; g.shadowColor = '#ff4fa3'; g.shadowBlur = 12; g.font = 'bold 44px "Brush Script MT", cursive'; g.fillText('cocktails', x + 128, y + 70); g.shadowBlur = 0;
        g.fillStyle = '#1a0612'; g.fillRect(x, y + 175, 256, 81); for (let k = 0; k < 10; k++) { g.fillStyle = `hsl(${r() * 60 + 20 | 0},70%,55%)`; g.fillRect(x + 14 + k * 24, y + 140, 8, 32); } }
      if (v === 4) { gr = g.createLinearGradient(0, y, 0, y + 170); gr.addColorStop(0, '#9aa0a6'); gr.addColorStop(1, '#6d7278'); g.fillStyle = gr; g.fillRect(x, y, 256, 170); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 170; k += 9) g.fillRect(x, y + k, 256, 2);
        g.font = 'bold 40px Impact, sans-serif'; g.fillStyle = ['#e74c3c', '#2ecc71', '#f1c40f', '#9b59b6'][Math.floor(r() * 4)]; g.save(); g.translate(x + 128, y + 90); g.rotate(-0.12); g.fillText('KRUNCH 4 LIFE', 0, 0); g.restore(); }
      if (v === 5) for (let k = 0; k < 6; k++) { const sx = x + 16 + (k % 3) * 78, sy = y + 50 + Math.floor(k / 3) * 80; g.fillStyle = '#05080c'; g.fillRect(sx, sy, 66, 46); g.fillStyle = `hsl(${190 + r() * 80 | 0},80%,60%)`; g.fillRect(sx + 4, sy + 4, 58, 38); }
      if (v === 7) { g.fillStyle = '#e8e2d6'; g.fillRect(x, y + 200, 256, 56); g.fillStyle = '#3b2a1e'; g.fillRect(x + 70, y + 160, 116, 44); g.fillStyle = '#d9b45a'; g.fillRect(x + 70, y + 158, 116, 4); g.fillStyle = 'rgba(255,240,200,0.5)'; g.fillRect(x + 10, y + 16, 236, 6); }
      if (v !== 4 && r() < 0.6 && v !== 7) { g.fillStyle = '#ff3b3b'; g.shadowColor = '#ff3b3b'; g.shadowBlur = 8; g.font = 'bold 22px Arial'; g.fillText('OPEN', x + 210, y + 222); g.shadowBlur = 0; }
      // glass: sky reflection + diagonal glints, then the frame and a mid mullion
      gr = g.createLinearGradient(x, y, x + 120, y + 256); gr.addColorStop(0, 'rgba(200,225,245,0.42)'); gr.addColorStop(0.55, 'rgba(200,225,245,0.10)'); gr.addColorStop(1, 'rgba(200,225,245,0.02)'); g.fillStyle = gr; g.fillRect(x, y, 256, 256);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(x + 150, y); g.lineTo(x + 190, y); g.lineTo(x + 90, y + 256); g.lineTo(x + 50, y + 256); g.fill();
      g.fillStyle = v === 7 ? '#8a8f96' : '#1d1f22'; g.fillRect(x, y, 256, 7); g.fillRect(x, y + 249, 256, 7); g.fillRect(x, y, 7, 256); g.fillRect(x + 249, y, 7, 256); if (v !== 4) g.fillRect(x + 126, y, 4, 256);
      g.restore(); }
    // ---- neon: crowns (horizontal) and blades (vertical, stacked letters) on dark backing
    const neon = (text, col, x, y, w, h, vertical) => { g.fillStyle = '#0b0c10'; g.fillRect(x, y, w, h); g.strokeStyle = '#2a2d33'; g.lineWidth = 4; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
      const draw = () => { if (!vertical) { fit(g, text, w - 50, h * 0.68, 'Arial Black'); g.fillText(text, x + w / 2, y + h / 2 + 3); } else { const L = text.split(''), step = (h - 24) / L.length; g.font = `bold ${Math.min(w * 0.72, step * 0.95) | 0}px "Arial Black", Arial, sans-serif`; L.forEach((ch, k) => g.fillText(ch, x + w / 2, y + 12 + step * (k + 0.5) + 2)); } };
      g.fillStyle = col; g.shadowColor = col; for (const b of [28, 14, 6]) { g.shadowBlur = b; draw(); } g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.75)'; g.globalAlpha = 0.6; draw(); g.globalAlpha = 1; };
    CROWNS.forEach(([t, col], i) => neon(t, col, (i % 4) * 512, 1536 + Math.floor(i / 4) * 128, 512, 128));
    BLADES.forEach(([t, col], i) => neon(t, col, i * 128, 1792, 128, 256, true));
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; return tex;
  }
  function stripes() { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#8c8c8c'; g.fillRect(32, 0, 32, 8); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; }

  // ---- merged-geometry builder (positions, normals, uvs, colours)
  const mk = () => ({ P: [], N: [], U: [], C: [], I: [] });
  function quad(g, a, b, c, d, n, uv, col) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const k = g.P.length / 3, u = uv || [0, 0, 1, 1], cl = col || [1, 1, 1];
    for (const v of [a, b, c, d]) { g.P.push(v[0], v[1], v[2]); g.N.push(n[0], n[1], n[2]); g.C.push(cl[0], cl[1], cl[2]); }
    g.U.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]);
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) g.I.push(k, k + 1, k + 2, k, k + 2, k + 3); else g.I.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  // a building face: centre on the wall (x,z), outward normal n, along-wall direction t (to the viewer's right)
  const face = (x, z, nx, nz, L) => ({ x, z, n: [nx, 0, nz], t: [nz, 0, -nx], L, W(u, y, o) { return [x + this.t[0] * u + nx * o, y, z + this.t[2] * u + nz * o]; } });
  // box in face space: u0..u1 along, y0..y1 up, o0..o1 out (back face skipped - it is against the wall)
  function fbox(g, F, u0, u1, y0, y1, o0, o1, col) { const W = (u, y, o) => F.W(u, y, o), t = F.t, n = F.n;
    quad(g, W(u0, y0, o1), W(u1, y0, o1), W(u1, y1, o1), W(u0, y1, o1), n, null, col);
    quad(g, W(u0, y1, o0), W(u1, y1, o0), W(u1, y1, o1), W(u0, y1, o1), [0, 1, 0], null, col);
    quad(g, W(u0, y0, o0), W(u1, y0, o0), W(u1, y0, o1), W(u0, y0, o1), [0, -1, 0], null, col);
    quad(g, W(u1, y0, o0), W(u1, y0, o1), W(u1, y1, o1), W(u1, y1, o0), t, null, col);
    quad(g, W(u0, y0, o0), W(u0, y0, o1), W(u0, y1, o1), W(u0, y1, o0), [-t[0], 0, -t[2]], null, col); }

  const SHOPS = new Set(['#9fb3c4', '#8fa3b6', '#b4b2ac', '#b0aea8', '#b07a5e', '#d6b8a8', '#6d8ea0', '#c9bea6', '#a7a7a7', '#f2c9b8']);
  const TOWER = new Set(['#9fb3c4', '#8fa3b6', '#b4b2ac', '#6d8ea0', '#c9bea6', '#a7a7a7']);
  const SF = { tiles: [], crowns: null, count: 0, shops: 0 };

  function build() {
    const T = THREE; if (!World.builds || !G.scene || SF.built) return; SF.built = true; const r = mulberry32(777);
    const tex = atlas(); const litMat = new T.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    const trimMat = new T.MeshLambertMaterial({ vertexColors: true }), awnMat = new T.MeshLambertMaterial({ map: stripes(), vertexColors: true, side: T.DoubleSide });
    SF.litMat = litMat;   // driven from World.winMats[0] in update() (follows the game's night factor)
    const TS = 160, tiles = new Map(); const tileOf = (x, z) => { const k = Math.floor(x / TS) + ',' + Math.floor(z / TS); let t = tiles.get(k); if (!t) tiles.set(k, t = { cx: (Math.floor(x / TS) + 0.5) * TS, cz: (Math.floor(z / TS) + 0.5) * TS, lit: mk(), trim: mk(), awn: mk() }); return t; };
    const crowns = { lit: mk(), trim: mk() }; const dark = [0.13, 0.14, 0.16], stoneC = [[0.82, 0.8, 0.76], [0.62, 0.6, 0.57], [0.3, 0.31, 0.33], [0.72, 0.66, 0.58]];
    let lobbyN = 0, crownN = 0, bladeN = 0;
    for (const b of World.builds) {
      if (!b || b.circle || !SHOPS.has(b.mc)) continue; const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, blk = World.blockAt && World.blockAt(cx, cz);
      if (!blk || blk.special || !(blk.zone === 'down' || blk.zone === 'mid' || blk.zone === 'resort')) continue;
      const SW = (typeof CITY !== 'undefined' ? CITY.SW : 4) + 5, faces = [];
      if (blk.x1 - b.maxX < SW) faces.push(face(b.maxX, cz, 1, 0, b.maxZ - b.minZ)); if (b.minX - blk.x0 < SW) faces.push(face(b.minX, cz, -1, 0, b.maxZ - b.minZ));
      if (blk.z1 - b.maxZ < SW) faces.push(face(cx, b.maxZ, 0, 1, b.maxX - b.minX)); if (b.minZ - blk.z0 < SW) faces.push(face(cx, b.minZ, 0, -1, b.maxX - b.minX));
      if (!faces.length) continue; const t = tileOf(cx, cz), tower = TOWER.has(b.mc), hotel = b.mc === '#f2c9b8', brick = b.mc === '#b07a5e';
      const trimC = stoneC[Math.floor(r() * stoneC.length)]; faces.sort((a, c) => c.L - a.L);
      faces.forEach((F, fi) => {
        const half = F.L / 2 - 1.4; if (half < 3) return; let segs = [[-half, half]];
        if ((tower || hotel) && fi === 0 && F.L > 14) { // lobby: double-height glass, a canopy with the tower's name
          const lw = Math.min(12, F.L * 0.42) / 2; segs = [[-half, -lw - 0.6], [lw + 0.6, half]];
          fbox(t.trim, F, -lw - 0.6, lw + 0.6, 0, 0.3, 0, 0.12, [0.55, 0.55, 0.56]);
          const panes = Math.max(2, Math.round(lw * 2 / 3)); for (let k = 0; k < panes; k++) { const a = -lw + (2 * lw) * k / panes, c = -lw + (2 * lw) * (k + 1) / panes; quad(t.lit, F.W(a, 0.3, 0.05), F.W(c, 0.3, 0.05), F.W(c, 5.6, 0.05), F.W(a, 5.6, 0.05), F.n, winUV(7)); }
          fbox(t.trim, F, -lw - 0.6, -lw, 0, 6.2, 0, 0.35, trimC); fbox(t.trim, F, lw, lw + 0.6, 0, 6.2, 0, 0.35, trimC);
          fbox(t.trim, F, -lw - 1, lw + 1, 5.8, 6.25, 0, 3.0, [0.16, 0.17, 0.19]); fbox(t.trim, F, -lw - 1, lw + 1, 5.6, 5.8, 2.6, 3.0, [0.7, 0.6, 0.35]);
          const sw = Math.min(lw * 2 - 0.4, 7.5); quad(t.lit, F.W(-sw / 2, 6.3, 2.2), F.W(sw / 2, 6.3, 2.2), F.W(sw / 2, 6.3 + sw / 4, 2.2), F.W(-sw / 2, 6.3 + sw / 4, 2.2), F.n, signUV(32 + (lobbyN++ % TOWERS.length)));
          fbox(t.trim, F, -sw / 2 - 0.15, sw / 2 + 0.15, 6.25, 6.4 + sw / 4, 2.05, 2.2, [0.1, 0.1, 0.11]);
        }
        if (hotel) return;
        for (const [s0, s1] of segs) { const len = s1 - s0; if (len < 4.5) continue; const n = Math.max(1, Math.round(len / 7.5)), uw = len / n;
          for (let k = 0; k < n; k++) { const u0 = s0 + k * uw + 0.25, u1 = s0 + (k + 1) * uw - 0.25, bi = Math.floor(r() * BRANDS.length), [, , bg] = BRANDS[bi], bgc = rgb(bg), wv = r() < 0.12 ? 4 : [0, 1, 2, 3, 5, 6][Math.floor(r() * 6)];
            fbox(t.trim, F, u0, u1, 0, 0.35, 0, 0.1, dark);                                                             // kick plate
            const panes = Math.max(1, Math.round((u1 - u0) / 3)); for (let p = 0; p < panes; p++) { const a = u0 + (u1 - u0) * p / panes, c = u0 + (u1 - u0) * (p + 1) / panes; quad(t.lit, F.W(a, 0.35, 0.05), F.W(c, 0.35, 0.05), F.W(c, 3.3, 0.05), F.W(a, 3.3, 0.05), F.n, winUV(wv)); }
            fbox(t.trim, F, u0 - 0.05, u1 + 0.05, 3.3, 4.5, 0, 0.16, bgc.map(v => v * 0.55 + 0.05));                   // fascia box
            const sw = Math.min(u1 - u0 - 0.3, 4.8), sc = (u0 + u1) / 2; quad(t.lit, F.W(sc - sw / 2, 3.45, 0.17), F.W(sc + sw / 2, 3.45, 0.17), F.W(sc + sw / 2, 4.38, 0.17), F.W(sc - sw / 2, 4.38, 0.17), F.n, signUV(bi));
            if (!brick && r() < 0.55) { const a0 = F.W(u0, 3.28, 0.1), a1 = F.W(u1, 3.28, 0.1), f0 = F.W(u0, 2.62, 1.55), f1 = F.W(u1, 2.62, 1.55), L = (u1 - u0) / 0.9, col = bgc.map(v => Math.min(1, v * 1.1 + 0.08));
              const sl = [F.n[0] * 0.39, 0.92, F.n[2] * 0.39]; quad(t.awn, f0, f1, a1, a0, sl, [0, 0, L, 1], col);
              const v0 = F.W(u0, 2.32, 1.55), v1 = F.W(u1, 2.32, 1.55); quad(t.awn, v0, v1, f1, f0, F.n, [0, 0, L, 1], col); }
            SF.shops++;
          }
          for (let k = 0; k <= n; k++) { const u = s0 + k * uw; fbox(t.trim, F, u - 0.25, u + 0.25, 0, 4.6, 0, 0.22, trimC);                 // pilasters between units
            if (k > 0 && k < n && b.h >= 9 && r() < 0.28) { const bl = Math.floor(r() * BLADES.length), uv = bladeUV(bl), y0 = 4.9, y1 = 8.6, o0 = 0.3, o1 = 1.35;   // vertical neon blade
              fbox(t.trim, F, u - 0.08, u + 0.08, y0 - 0.1, y1 + 0.1, o0 - 0.05, o1 + 0.05, [0.08, 0.08, 0.09]); fbox(t.trim, F, u - 0.04, u + 0.04, y0 + 0.6, y0 + 0.75, 0, o0, [0.3, 0.3, 0.32]); fbox(t.trim, F, u - 0.04, u + 0.04, y1 - 0.75, y1 - 0.6, 0, o0, [0.3, 0.3, 0.32]);
              const tt = F.t;
              quad(t.lit, F.W(u + 0.085, y0, o1), F.W(u + 0.085, y0, o0), F.W(u + 0.085, y1, o0), F.W(u + 0.085, y1, o1), tt, uv);               // readable from the +t side (o1 on the left)
              quad(t.lit, F.W(u - 0.085, y0, o0), F.W(u - 0.085, y0, o1), F.W(u - 0.085, y1, o1), F.W(u - 0.085, y1, o0), [-tt[0], 0, -tt[2]], uv); bladeN++; } }
        }
      });
      // neon crown on some of the tallest plain towers
      if ((b.mc === '#9fb3c4' || b.mc === '#b4b2ac' || b.mc === '#6d8ea0') && b.h > 55 && r() < 0.6) { const ci = crownN++ % CROWNS.length; (SF.crownAt || (SF.crownAt = [])).push([cx, cz, b.h]); const all = [face(b.maxX, cz, 1, 0, b.maxZ - b.minZ), face(b.minX, cz, -1, 0, b.maxZ - b.minZ), face(cx, b.maxZ, 0, 1, b.maxX - b.minX), face(cx, b.minZ, 0, -1, b.maxX - b.minX)];
        const pick2 = r() < 0.5 ? [all[0], all[1]] : [all[2], all[3]]; for (const F of pick2) { if (F.L < 16) continue; const w = Math.min(F.L * 0.72, 34), h = w / 4, y1 = b.h - 1.5, y0 = y1 - h;
          fbox(crowns.trim, F, -w / 2 - 0.3, w / 2 + 0.3, y0 - 0.3, y1 + 0.3, 0, 0.45, [0.07, 0.07, 0.08]); quad(crowns.lit, F.W(-w / 2, y0, 0.47), F.W(w / 2, y0, 0.47), F.W(w / 2, y1, 0.47), F.W(-w / 2, y1, 0.47), F.n, crownUV(ci)); } }
    }
    // ---- to the GPU: one mesh per material per tile, far tiles hidden in update()
    const toGeo = (g) => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(g.N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(g.U, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(g.C, 3)); geo.setIndex(g.I); geo.computeBoundingSphere(); return geo; };
    const add = (grp, g, mat, shadow) => { if (!g.I.length) return; const m = new T.Mesh(toGeo(g), mat); m.receiveShadow = true; m.castShadow = !!shadow; m.matrixAutoUpdate = false; m.updateMatrix(); grp.add(m); SF.count += g.I.length / 3; };
    for (const t of tiles.values()) { const grp = new T.Group(); add(grp, t.lit, litMat); add(grp, t.trim, trimMat, true); add(grp, t.awn, awnMat, true); G.scene.add(grp); SF.tiles.push({ grp, cx: t.cx, cz: t.cz }); }
    const cg = new T.Group(); add(cg, crowns.lit, litMat); add(cg, crowns.trim, trimMat); G.scene.add(cg); SF.crowns = cg; SF.stats = { lobbies: lobbyN, crowns: crownN, blades: bladeN, tiles: SF.tiles.length };
  }
  function update() { if (!SF.tiles.length) return; const c = G.camera ? G.camera.position : (G.player ? { x: G.player.x, z: G.player.z } : null); if (!c) return; const far = 380 * 380;
    for (const t of SF.tiles) t.grp.visible = (t.cx - c.x) ** 2 + (t.cz - c.z) ** 2 < far;
    // neon reads a touch brighter than the office windows after dark
    if (SF.litMat && World.winMats && World.winMats[0]) SF.litMat.emissiveIntensity = Math.min(1.4, World.winMats[0].emissiveIntensity * 1.3); }
  SF.build = build; SF.update = update; SF.BRANDS = BRANDS;
  return SF;
})();
(function () { setInterval(() => { try { StreetFront.update(); } catch (e) { } }, 400);
  const once = () => { if (typeof World === 'undefined' || !World.builds || !World.builds.length || typeof G === 'undefined' || !G.scene) return setTimeout(once, 500); setTimeout(() => { try { StreetFront.build(); } catch (e) { StreetFront.err = e; console.warn('StreetFront', e); } }, 1700); };
  setTimeout(once, 700); })();

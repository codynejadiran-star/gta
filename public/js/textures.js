'use strict';
/* ================= Procedural textures (all drawn at runtime) ================= */
const Tex = {
  cache: {},
  cv(n, m) { const c = document.createElement('canvas'); c.width = n; c.height = m || n; return [c, c.getContext('2d')]; },
  tex(c, rep = true) { const t = new THREE.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 16; return t; },
  memo(k, f) { return this.cache[k] || (this.cache[k] = f()); },
  speckle(g, w, h, n, cols, s0, s1, a0, a1, r) {
    for (let i = 0; i < n; i++) { g.globalAlpha = a0 + r() * (a1 - a0); g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = s0 + r() * (s1 - s0); g.fillRect(r() * w, r() * h, s, s); }
    g.globalAlpha = 1;
  },
  asphalt() { return this.memo('asphalt', () => { const [c, g] = this.cv(1024), r = mulberry32(11); g.scale(2, 2);
    g.fillStyle = '#3a3b40'; g.fillRect(0, 0, 512, 512);
    this.speckle(g, 512, 512, 60000, ['#2a2b2f', '#4a4b50', '#55565c', '#303136', '#5e5f64'], 0.5, 2, 0.4, 0.9, r);
    g.strokeStyle = 'rgba(20,20,22,.55)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let s = 0; s < 8; s++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(15,15,18,.12)'; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, TAU); g.fill(); }
    return this.tex(c); }); },
  sidewalk() { return this.memo('walk', () => { const [c, g] = this.cv(1024), r = mulberry32(12); g.scale(2, 2);
    g.fillStyle = '#a7a6a1'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 150 + Math.floor(r() * 26); g.fillStyle = `rgb(${v},${v - 1},${v - 5})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); }
    this.speckle(g, 512, 512, 9000, ['#8d8c88', '#bdbcb7', '#7a7975'], 1, 2.5, 0.25, 0.6, r);
    g.fillStyle = 'rgba(60,60,58,.5)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 2, 0, 4, 512); g.fillRect(0, i * 128 - 2, 512, 4); }
    for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(40,40,35,.12)'; g.beginPath(); g.arc(r() * 512, r() * 512, 6 + r() * 16, 0, TAU); g.fill(); }
    for (let k = 0; k < 60; k++) { g.fillStyle = r() < 0.7 ? 'rgba(55,55,52,.35)' : 'rgba(225,225,220,.4)'; g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2, 0, TAU); g.fill(); }   // old gum
    g.strokeStyle = 'rgba(50,50,48,.35)'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }   // hairline cracks
    return this.tex(c); }); },
  grass() { return this.memo('grass', () => { const [c, g] = this.cv(512), r = mulberry32(13);
    g.fillStyle = '#4f8a3c'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 40; k++) { g.fillStyle = r() < 0.5 ? 'rgba(70,120,50,.35)' : 'rgba(55,95,40,.35)'; g.beginPath(); g.arc(r() * 512, r() * 512, 20 + r() * 60, 0, TAU); g.fill(); }
    for (let i = 0; i < 14000; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = ['#3d7330', '#5f9e48', '#6fae55', '#3a6a2b', '#83b866'][Math.floor(r() * 5)]; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 5); g.stroke(); }
    g.globalAlpha = 1; return this.tex(c); }); },
  sand() { return this.memo('sand', () => { const [c, g] = this.cv(512), r = mulberry32(14);
    g.fillStyle = '#d8c595'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) { g.strokeStyle = 'rgba(160,135,90,.12)'; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + y * 0.1) * 3); g.stroke(); }
    this.speckle(g, 512, 512, 22000, ['#c4ae7c', '#e8d8ac', '#b39a6a', '#f2e6c4'], 1, 2, 0.3, 0.8, r);
    return this.tex(c); }); },
  wood() { return this.memo('wood', () => { const [c, g] = this.cv(256), r = mulberry32(15);
    for (let i = 0; i < 8; i++) { const v = 0.85 + r() * 0.3; g.fillStyle = `rgb(${139 * v | 0},${107 * v | 0},${74 * v | 0})`; g.fillRect(i * 32, 0, 32, 256);
      for (let k = 0; k < 30; k++) { g.strokeStyle = 'rgba(70,45,25,.25)'; g.beginPath(); const x = i * 32 + r() * 32; g.moveTo(x, 0); g.bezierCurveTo(x + 4, 80, x - 4, 170, x + 2, 256); g.stroke(); }
      g.fillStyle = 'rgba(40,25,12,.7)'; g.fillRect(i * 32, 0, 2, 256); g.fillStyle = '#3b2a1a'; g.fillRect(i * 32 + 14, 20 + r() * 200, 3, 3); }
    return this.tex(c); }); },
  gravel() { return this.memo('gravel', () => { const [c, g] = this.cv(256), r = mulberry32(16);
    g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 256, 256); this.speckle(g, 256, 256, 9000, ['#9a9a9a', '#e2e2e2', '#7d7d7d', '#b5b5b5'], 1, 3, 0.4, 0.9, r);
    g.strokeStyle = 'rgba(90,90,90,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); return this.tex(c); }); },
  shingle() { return this.memo('shingle', () => { const [c, g] = this.cv(256), r = mulberry32(17);
    g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) for (let x = -((y / 16) % 2) * 12; x < 256; x += 24) { const v = 170 + Math.floor(r() * 70); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, y + 1, 22, 14); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 13, 24, 3); }
    return this.tex(c); }); },
  /* building walls: 8x8 window cells per 512px (each cell = 4m x 3.5m) */
  wall(kind, emissive) { return this.memo('wall' + kind + emissive, () => {
    const [c, g] = this.cv(1024), r = mulberry32(kind.length * 31 + kind.charCodeAt(0) + (emissive ? 7 : 1)), cell = 64; g.scale(2, 2);   // drawn at 2x for sharper facades
    const ribbon = kind === 'concrete', big = kind === 'stucco', metal = kind === 'metal';
    const spec = emissive === 'spec';   // specular mask: glass shines and reflects, walls stay matte
    if (!emissive) {
      if (ribbon) { g.fillStyle = '#d2d0ca'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 64) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y + 60, 512, 4); } }
      else if (big) { g.fillStyle = '#efece6'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.04)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 4, 0, TAU); g.fill(); } }
      else if (metal) { g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 8) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 2, 512); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 4, 0, 2, 512); } for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(120,70,30,.12)'; g.fillRect(r() * 512, r() * 512, 2 + r() * 6, 20 + r() * 80); } }
      else
      if (kind === 'glass') { g.fillStyle = '#d9dde2'; g.fillRect(0, 0, 512, 512); }
      else if (kind === 'brick') { g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 6) for (let x = -((y / 6) % 2) * 6; x < 512; x += 12) { const v = 200 + Math.floor(r() * 55); g.fillStyle = `rgb(${v},${v - 4},${v - 8})`; g.fillRect(x + 0.5, y + 0.5, 11, 5); } }
      else { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 8) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, y + 6, 512, 2); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, y, 512, 1); } }
      this.speckle(g, 512, 512, 4000, ['#000', '#fff'], 1, 2, 0.03, 0.08, r);
    } else { g.fillStyle = kind === 'glass' ? '#08142a' : '#050b16'; g.fillRect(0, 0, 512, 512);
      if (kind === 'glass') for (let y = 0; y < 8; y++) { g.fillStyle = 'rgba(110,190,255,.55)'; g.fillRect(0, y * cell + cell - 12, 512, 2); } }
    if (spec) { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let ix, iy, w, h;
      if (kind === 'glass') { ix = x * cell + 2; iy = y * cell + 4; w = cell - 4; h = cell - 16; }
      else if (kind === 'brick') { ix = x * cell + 14; iy = y * cell + 12; w = cell - 28; h = cell - 26; }
      else if (ribbon) { ix = x * cell; iy = y * cell + 18; w = cell; h = cell - 30; }
      else if (big) { if (x % 2) continue; ix = x * cell + 10; iy = y * cell + 8; w = cell * 2 - 20; h = cell - 18; }
      else if (metal) { if (y % 4 !== 1 || x % 3) continue; ix = x * cell + 8; iy = y * cell + 20; w = cell * 2 - 16; h = 14; }
      else { if (x % 2) continue; ix = x * cell + 16; iy = y * cell + 14; w = cell - 4; h = cell - 30; }
      if (spec) { g.fillStyle = kind === 'glass' ? '#e8e8e8' : '#d0d0d0'; g.fillRect(ix, iy, w, h); g.fillStyle = '#000'; g.fillRect(ix + w / 2 - 1, iy, 2, h); continue; }
      if (emissive) { if (r() < (kind === 'glass' ? 0.5 : 0.4)) { const k = r(); g.fillStyle = k < 0.5 ? '#d6ecff' : k < 0.78 ? '#9fcfff' : k < 0.93 ? '#ffe3ac' : '#8ff7ff'; g.fillRect(ix + 2, iy + 2, w - 4, h - 4); if (r() < 0.5) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(ix + 2 + r() * w * 0.5, iy + 2, w * 0.3, h - 4); } } continue; }
      const gr = g.createLinearGradient(ix, iy, ix + w * 0.6, iy + h); const t = r() * 0.15;
      gr.addColorStop(0, `rgb(${70 + t * 200 | 0},${95 + t * 200 | 0},${120 + t * 150 | 0})`); gr.addColorStop(0.55, '#33465a'); gr.addColorStop(1, '#5d7489');
      if (kind !== 'glass') { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(ix - 3, iy - 3, w + 6, h + 6); g.fillStyle = '#e9e6df'; g.fillRect(ix - 2, iy - 2, w + 4, h + 4); g.fillStyle = '#cfcac0'; g.fillRect(ix - 4, iy + h + 2, w + 8, 4); }
      g.fillStyle = gr; g.fillRect(ix, iy, w, h);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(ix, iy + h * 0.7); g.lineTo(ix + w * 0.5, iy); g.lineTo(ix + w * 0.7, iy); g.lineTo(ix, iy + h); g.fill();
      g.fillStyle = kind === 'glass' ? 'rgba(40,50,60,.9)' : '#e9e6df'; g.fillRect(ix + w / 2 - 1, iy, 2, h); if (kind !== 'glass') g.fillRect(ix, iy + h * 0.45, w, 2);
      if (kind === 'glass') { g.fillStyle = '#7d8790'; g.fillRect(x * cell, y * cell + cell - 12, cell, 12); g.fillStyle = '#5c656d'; g.fillRect(x * cell, y * cell, 2, cell); }
      if (r() < 0.25 && kind !== 'glass') { g.fillStyle = 'rgba(230,225,210,.85)'; g.fillRect(ix, iy, w, h * (0.3 + r() * 0.5)); }
      else if (r() < 0.2 && kind !== 'glass') { g.fillStyle = 'rgba(245,240,228,.55)'; for (let b = 0; b < h * 0.6; b += 3) g.fillRect(ix, iy + b, w, 1.5); }   // venetian blinds
      if (kind !== 'glass' && !metal) { const sg = g.createLinearGradient(0, iy + h + 4, 0, iy + h + 30 + r() * 20); sg.addColorStop(0, 'rgba(40,36,30,.16)'); sg.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = sg; g.fillRect(ix + 2, iy + h + 4, w - 4, 46); }   // rain streaks under sills
    }
    if (!emissive && kind !== 'glass') { for (let k = 0; k < 18; k++) { const x = r() * 512, len = 40 + r() * 160, y = r() * 512; const sg = g.createLinearGradient(0, y, 0, y + len); sg.addColorStop(0, 'rgba(30,28,24,.07)'); sg.addColorStop(1, 'rgba(30,28,24,0)'); g.fillStyle = sg; g.fillRect(x, y, 2 + r() * 5, len); } }
    return this.tex(c); }); },
  /* spray-paint tags: a 4x2 atlas of transparent cells */
  graffiti() { return this.memo('graffiti', () => { const [c, g] = this.cv(1024, 512), r = mulberry32(404);
    const words = ['KINGS', 'EASTSIDE', 'K-WAY', 'LIONS', 'FLINT', 'HALCYON', 'NO PLUME', 'BOWTIE'], cols = [['#ffde3b', '#7b1fa2'], ['#3be8ff', '#0d47a1'], ['#ff5ab4', '#1a1a1a'], ['#7cff4f', '#1b5e20'], ['#ff8a1f', '#3e2723'], ['#f5f5f5', '#c62828'], ['#c39bff', '#311b92'], ['#ff4040', '#111']];
    for (let k = 0; k < 8; k++) { const cx = (k % 4) * 256 + 128, cy = (k < 4 ? 0 : 256) + 128, [fill, line] = cols[k], word = words[k];
      g.save(); g.translate(cx, cy); g.rotate((r() - 0.5) * 0.25);
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${Math.floor(r() * 255)},${Math.floor(r() * 255)},${Math.floor(r() * 255)},0.08)`; g.beginPath(); g.arc((r() - 0.5) * 200, (r() - 0.5) * 120, 8 + r() * 24, 0, TAU); g.fill(); }   // overspray
      const fs = Math.min(110, 1500 / (word.length * 9)); g.font = `900 ${fs}px Impact, 'Arial Black', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = fs * 0.22; g.strokeStyle = line; g.strokeText(word, 0, 0);
      const gr = g.createLinearGradient(0, -fs / 2, 0, fs / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, fill); gr.addColorStop(1, fill); g.fillStyle = gr; g.fillText(word, 0, 0);
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.strokeText(word, -2, -2);
      g.fillStyle = fill; for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * fs * word.length * 0.5, y = fs * 0.35; g.fillRect(x, y, 3, 8 + r() * 30); g.beginPath(); g.arc(x + 1.5, y + 8 + r() * 30, 2.5, 0, TAU); g.fill(); }   // drips
      g.restore(); }
    return this.tex(c, false); }); },
  leaves() { return this.memo('leaves', () => { const [c, g] = this.cv(256), r = mulberry32(18);
    g.fillStyle = '#9cc98a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 0.6 + r() * 0.6; g.fillStyle = `rgba(${120 * v | 0},${200 * v | 0},${100 * v | 0},.8)`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 2 + r() * 4, 1 + r() * 2, r() * 3, 0, TAU); g.fill(); }
    return this.tex(c); }); },
  bark() { return this.memo('bark', () => { const [c, g] = this.cv(128), r = mulberry32(19);
    g.fillStyle = '#6b4a2f'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 60; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(40,25,15,.6)' : 'rgba(140,105,75,.4)'; g.lineWidth = 1 + r() * 2; const x = r() * 128; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 10, 128); g.stroke(); }
    return this.tex(c); }); },
  fabric() { return this.memo('fabric', () => { const [c, g] = this.cv(64), r = mulberry32(20);
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, 64, 1); } for (let x = 0; x < 64; x += 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 1, 64); }
    this.speckle(g, 64, 64, 400, ['#d0d0d0', '#ffffff'], 1, 1, 0.3, 0.6, r); return this.tex(c); }); },
  face(skin, hair, brow, age) { return this.memo('face' + skin + hair + brow + (age ? 'a' : ''), () => this.tex(this.faceCanvas(skin, hair, brow, age), false)); },
  faceCanvas(skin, hair, brow, age) { return this.memo('fcv' + skin + hair + brow + (age ? 'a' : ''), () => {
    const [c, g] = this.cv(128); g.fillStyle = skin; g.fillRect(0, 0, 128, 128);
    const sh = g.createRadialGradient(64, 64, 20, 64, 64, 80); sh.addColorStop(0, 'rgba(255,255,255,.06)'); sh.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128);
    // eyes (texture v=1 at top of face)
    for (const ex of [36, 92]) { g.fillStyle = '#f8f6f0'; g.beginPath(); g.ellipse(ex, 50, 12, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#4a3020'; g.beginPath(); g.arc(ex + 1, 50, 5.5, 0, TAU); g.fill(); g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(ex + 1, 50, 2.6, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(ex + 2, 47, 2, 2);
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(ex, 50, 12, 7, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      g.fillStyle = brow; g.fillRect(ex - 13, 34, 26, 5); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(58, 58, 12, 26);
    g.strokeStyle = 'rgba(90,35,35,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(46, 98); g.quadraticCurveTo(64, 104, 82, 98); g.stroke();
    g.fillStyle = 'rgba(200,90,90,.10)'; g.beginPath(); g.arc(30, 76, 12, 0, TAU); g.arc(98, 76, 12, 0, TAU); g.fill();
    if (age) { g.strokeStyle = 'rgba(70,40,30,.32)'; g.lineWidth = 1.6;
      for (const y of [14, 20, 26]) { g.beginPath(); g.moveTo(30, y); g.quadraticCurveTo(64, y - 3, 98, y); g.stroke(); }
      for (const [x, d] of [[22, -1], [106, 1]]) for (const k of [-4, 0, 4]) { g.beginPath(); g.moveTo(x, 50 + k); g.lineTo(x + d * 8, 48 + k * 1.6); g.stroke(); }
      g.beginPath(); g.moveTo(52, 70); g.quadraticCurveTo(42, 86, 44, 98); g.stroke(); g.beginPath(); g.moveTo(76, 70); g.quadraticCurveTo(86, 86, 84, 98); g.stroke();
      g.fillStyle = 'rgba(60,35,30,.18)'; g.beginPath(); g.ellipse(36, 60, 12, 4, 0, 0, TAU); g.ellipse(92, 60, 12, 4, 0, 0, TAU); g.fill(); }
    return c; }); },
  faceWrap(skin, hair, age) { return this.memo('fw' + skin + hair + (age ? 'a' : ''), () => {
    // sphere UVs put the front of the head at u = 0.25: paint the face there, skin everywhere else
    const [c, g] = this.cv(256, 128); g.fillStyle = skin; g.fillRect(0, 0, 256, 128);
    const f = this.faceCanvas(skin, hair, hair, age); g.save(); g.translate(64, 64); g.scale(-1, 1); g.drawImage(f, -36, -46, 72, 92); g.restore();
    const sh = g.createLinearGradient(0, 0, 0, 128); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 128);
    const t = this.tex(c, false); return t; }); },
  tweed() { return this.memo('tweed', () => { const [c, g] = this.cv(128), r = mulberry32(55); g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { const dir = (Math.floor(x / 8) % 2) ? 1 : -1; const v = 150 + r() * 90 | 0; g.strokeStyle = `rgb(${v},${v},${v - 4})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + (dir > 0 ? 0 : 4)); g.lineTo(x + 4, y + (dir > 0 ? 4 : 0)); g.stroke(); }
    this.speckle(g, 128, 128, 1800, ['#8a8a8a', '#e0e0e0', '#6d6d6d', '#a89a8a'], 1, 1.5, 0.4, 0.8, r); const t = this.tex(c); t.repeat.set(3, 3); return t; }); },
  stripeTie() { return this.memo('tie', () => { const [c, g] = this.cv(64, 256); g.fillStyle = '#b0182a'; g.fillRect(0, 0, 64, 256);
    for (let k = -8; k < 24; k++) { g.save(); g.translate(0, k * 22); g.rotate(-0.55); g.fillStyle = '#f2f2f2'; g.fillRect(-40, 0, 200, 3.5); g.fillStyle = '#2b3a67'; g.fillRect(-40, 5, 200, 1.5); g.restore(); }
    return this.tex(c, false); }); },
  buzz() { return this.memo('buzz', () => { const [c, g] = this.cv(128), r = mulberry32(91); g.fillStyle = '#b8b2ac'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 6000; i++) { const v = 120 + r() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},.85)`; g.fillRect(r() * 128, r() * 128, 1, 1.6); } return this.tex(c); }); },
  beard() { return this.memo('beard', () => { // alpha-cut stubble shell; u spans the front of the face, v runs chin (0) -> cheek (1)
    const W = 256, H = 128, [c, g] = this.cv(W, H), r = mulberry32(93); g.clearRect(0, 0, W, H);
    for (let i = 0; i < 26000; i++) { const u = r(), v = r(); const edge = Math.min(u, 1 - u) * 6; if (r() > Math.min(1, edge)) continue; const top = 1 - v; if (r() > Math.min(1, 0.25 + top * 1.2)) continue; const k = 150 + r() * 100 | 0; g.fillStyle = `rgba(${k},${k - 6},${k - 12},1)`; g.fillRect(u * W, v * H, 1.2, 1.6); }
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.ellipse(W * 0.5, H * (1 - 0.64), W * 0.075, H * 0.075, 0, 0, TAU); g.fill();       // lips
    g.beginPath(); g.ellipse(W * 0.5, H * (1 - 0.97), W * 0.05, H * 0.06, 0, 0, TAU); g.fill();        // under the nose
    const gr = g.createLinearGradient(0, 0, 0, H * 0.18); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W * 0.38, H * 0.18); g.fillRect(W * 0.62, 0, W * 0.38, H * 0.18); // fade out up the cheeks
    g.globalCompositeOperation = 'source-over'; return this.tex(c, false); }); },
  hairTex() { return this.memo('hairT', () => { const [c, g] = this.cv(128), r = mulberry32(41); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { const x = r() * 128, y = r() * 128, v = 150 + r() * 105 | 0; g.strokeStyle = `rgba(${v},${v},${v},.7)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 6, y + 6, x + (r() - 0.5) * 4, y + 12 + r() * 10); g.stroke(); }
    return this.tex(c); }); },
  faceLathe(skin, hair, age, stubble, smile, eye) { return this.memo('fl' + skin + hair + (age ? 'a' : '') + (stubble ? 's' : '') + (smile ? 'm' : '') + (eye || ''), () => {
    // head lathe: u wraps around (front at u = 0.5), v runs chin (0) -> crown (1) evenly in height
    const W = 512, H = 256, [c, g] = this.cv(W, H), r = mulberry32(skin.length * 7 + hair.length + (age ? 3 : 0));
    const vy = (y) => (1 - y / 0.27) * H, ux = (dx) => W / 2 + dx / 0.104 / TAU * W; // dx in metres at ~face radius
    g.fillStyle = skin; g.fillRect(0, 0, W, H);
    // soft volume shading: darker at the sides and under the jaw, warm cheeks
    let gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(0.35, 'rgba(0,0,0,.04)'); gr.addColorStop(0.5, 'rgba(255,255,255,.05)'); gr.addColorStop(0.65, 'rgba(0,0,0,.04)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createLinearGradient(0, H, 0, H * 0.6); gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, H * 0.6, W, H * 0.4);
    for (const s of [-1, 1]) { const cg = g.createRadialGradient(ux(s * 0.045), vy(0.115), 2, ux(s * 0.045), vy(0.115), 30); cg.addColorStop(0, 'rgba(210,90,80,.16)'); cg.addColorStop(1, 'rgba(210,90,80,0)'); g.fillStyle = cg; g.fillRect(0, 0, W, H); }
    // eyes
    const irisC = eye || ['#5a3a1e', '#3b2716', '#2f5d7c', '#4f6b3a', '#6b5a3a', '#22180f'][Math.floor(r() * 6)];
    if (smile) for (const s of [-1, 1]) { const cg = g.createRadialGradient(ux(s * 0.05), vy(0.12), 2, ux(s * 0.05), vy(0.12), 34); cg.addColorStop(0, 'rgba(225,95,85,.26)'); cg.addColorStop(1, 'rgba(225,95,85,0)'); g.fillStyle = cg; g.fillRect(0, 0, W, H); }
    for (const s of [-1, 1]) {
      const ex = ux(s * 0.033), ey = vy(0.152), ew = 13, eh = 6.5;
      const so = g.createRadialGradient(ex, ey, 2, ex, ey, 26); so.addColorStop(0, 'rgba(60,30,25,.22)'); so.addColorStop(1, 'rgba(60,30,25,0)'); g.fillStyle = so; g.beginPath(); g.ellipse(ex, ey - 2, 26, 15, 0, 0, TAU); g.fill();
      g.fillStyle = '#f6f2ea'; g.beginPath(); g.moveTo(ex - ew, ey); g.quadraticCurveTo(ex, ey - eh * 1.5, ex + ew, ey); g.quadraticCurveTo(ex, ey + eh * 1.1, ex - ew, ey); g.fill();
      g.save(); g.clip(); g.fillStyle = irisC; g.beginPath(); g.arc(ex + s * 0.5, ey, 5.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(ex + s * 0.5, ey, 5.2, 0, TAU); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
      g.fillStyle = '#080808'; g.beginPath(); g.arc(ex + s * 0.5, ey, 2.3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(ex + 1.5, ey - 3, 2, 2);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(ex - ew, ey - eh * 1.5, ew * 2, 3.5); g.restore();
      g.strokeStyle = 'rgba(25,15,10,.95)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(ex - ew - 1, ey + 0.5); g.quadraticCurveTo(ex, ey - eh * 1.55, ex + ew + 1, ey - 0.5); g.stroke();
      g.strokeStyle = 'rgba(60,35,30,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex - ew + 2, ey + 1); g.quadraticCurveTo(ex, ey + eh * 1.25, ex + ew - 1, ey + 0.5); g.stroke();
      g.strokeStyle = 'rgba(70,40,30,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex - ew + 2, ey - eh - 2); g.quadraticCurveTo(ex, ey - eh * 2.1, ex + ew - 1, ey - eh - 2.5); g.stroke(); // lid crease
      // brow
      g.fillStyle = hair; g.globalAlpha = 0.92; g.beginPath(); g.moveTo(ex - s * 15, vy(0.171)); g.quadraticCurveTo(ex + s * 2, vy(0.179), ex + s * 16, vy(0.168)); g.lineTo(ex + s * 15, vy(0.165)); g.quadraticCurveTo(ex, vy(0.172), ex - s * 15, vy(0.166)); g.fill(); g.globalAlpha = 1;
    }
    // nose shading + nostrils (3D nose sits on top)
    g.fillStyle = 'rgba(70,35,30,.16)'; g.beginPath(); g.ellipse(W / 2, vy(0.112), 14, 6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(40,18,15,.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * 5, vy(0.103), 3, 1.8, s * 0.3, 0, TAU); g.fill(); }
    // mouth & lips
    const my = vy(0.075), mw = smile ? 19 : 17;
    if (smile) { // warm, closed smile with a hint of teeth
      g.fillStyle = 'rgba(150,70,65,.55)'; g.beginPath(); g.moveTo(W / 2 - mw, my - 4); g.quadraticCurveTo(W / 2, my + 2, W / 2 + mw, my - 4); g.quadraticCurveTo(W / 2, my + 10, W / 2 - mw, my - 4); g.fill();
      g.fillStyle = 'rgba(245,240,230,.85)'; g.beginPath(); g.moveTo(W / 2 - mw + 5, my - 1.5); g.quadraticCurveTo(W / 2, my + 3, W / 2 + mw - 5, my - 1.5); g.quadraticCurveTo(W / 2, my + 5.5, W / 2 - mw + 5, my - 1.5); g.fill();
      g.strokeStyle = 'rgba(70,25,25,.8)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(W / 2 - mw, my - 4); g.quadraticCurveTo(W / 2, my + 9, W / 2 + mw, my - 4); g.stroke();
      g.strokeStyle = 'rgba(70,40,30,.25)'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + s * (mw + 2), my - 7); g.quadraticCurveTo(W / 2 + s * (mw + 6), my - 2, W / 2 + s * (mw + 3), my + 3); g.stroke(); }
    }
    if (!smile) {
    g.fillStyle = 'rgba(150,70,65,.55)'; g.beginPath(); g.moveTo(W / 2 - mw, my); g.quadraticCurveTo(W / 2 - 6, my - 6, W / 2, my - 3.5); g.quadraticCurveTo(W / 2 + 6, my - 6, W / 2 + mw, my); g.quadraticCurveTo(W / 2, my + 1, W / 2 - mw, my); g.fill();
    g.fillStyle = 'rgba(170,85,80,.45)'; g.beginPath(); g.moveTo(W / 2 - mw + 2, my + 1); g.quadraticCurveTo(W / 2, my + 9, W / 2 + mw - 2, my + 1); g.fill();
    g.strokeStyle = 'rgba(70,25,25,.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(W / 2 - mw, my); g.quadraticCurveTo(W / 2, my + 2, W / 2 + mw, my); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(W / 2 - 5, my + 4, 10, 2);
    }
    if (stubble) { // short grey beard: jaw, chin, upper lip
      const sr2 = mulberry32(77); g.save(); g.beginPath(); g.moveTo(ux(-0.075), vy(0.14)); g.quadraticCurveTo(ux(-0.08), vy(0.03), W / 2, vy(0.005)); g.quadraticCurveTo(ux(0.08), vy(0.03), ux(0.075), vy(0.14));
      g.lineTo(ux(0.05), vy(0.12)); g.quadraticCurveTo(ux(0.04), vy(0.08), ux(0.022), vy(0.09)); g.lineTo(ux(0.022), vy(0.097)); g.lineTo(ux(-0.022), vy(0.097)); g.lineTo(ux(-0.022), vy(0.09)); g.quadraticCurveTo(ux(-0.04), vy(0.08), ux(-0.05), vy(0.12)); g.closePath(); g.clip();
      g.fillStyle = 'rgba(120,110,100,.28)'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4200; i++) { const v = 90 + sr2() * 110 | 0; g.fillStyle = `rgba(${v},${v - 5},${v - 10},.75)`; g.fillRect(W / 2 + (sr2() - 0.5) * 90, vy(0.005) - sr2() * 70, 1, 1.4); }
      g.restore(); g.fillStyle = 'rgba(150,70,65,.35)'; g.beginPath(); g.ellipse(W / 2, my, mw * 0.8, 3, 0, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(60,30,25,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, vy(0.097)); g.lineTo(W / 2, my - 4); g.stroke(); // philtrum
    // chin & jaw definition
    g.fillStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.ellipse(W / 2, vy(0.035), 22, 8, 0, 0, TAU); g.fill();
    if (age) { g.strokeStyle = 'rgba(70,40,30,.3)'; g.lineWidth = 1.4;
      for (const yy of [0.2, 0.208, 0.216]) { g.beginPath(); g.moveTo(ux(-0.04), vy(yy)); g.quadraticCurveTo(W / 2, vy(yy + 0.003), ux(0.04), vy(yy)); g.stroke(); }
      for (const s of [-1, 1]) { for (const k of [-3, 0, 3]) { g.beginPath(); g.moveTo(ux(s * 0.05), vy(0.152) + k); g.lineTo(ux(s * 0.058), vy(0.152) + k * 1.7); g.stroke(); }
        g.beginPath(); g.moveTo(ux(s * 0.013), vy(0.108)); g.quadraticCurveTo(ux(s * 0.03), vy(0.09), ux(s * 0.024), vy(0.066)); g.stroke();
        g.fillStyle = 'rgba(60,35,30,.16)'; g.beginPath(); g.ellipse(ux(s * 0.033), vy(0.14), 12, 3.5, 0, 0, TAU); g.fill(); } }
    // fine skin texture
    this.speckle(g, W, H, 3500, ['#000', '#fff'], 1, 1.5, 0.02, 0.05, r);
    return this.tex(c, false); }); },
  rim(sport) { if (sport) return this.memo('rimS', () => { const [c, g] = this.cv(128);
    g.fillStyle = '#111'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(64, 64, 63, 0, TAU); g.fill();
    const gr = g.createRadialGradient(50, 48, 6, 64, 64, 54); gr.addColorStop(0, '#fafbfd'); gr.addColorStop(0.7, '#9aa0a8'); gr.addColorStop(1, '#5b6067'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 53, 0, TAU); g.fill();
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.arc(64, 64, 47, 0, TAU); g.fill();
    g.fillStyle = '#7a1414'; g.fillRect(84, 50, 12, 28);
    for (let k = 0; k < 10; k++) { g.save(); g.translate(64, 64); g.rotate(k / 10 * TAU + (k % 2 ? 0.09 : -0.09)); const sg = g.createLinearGradient(0, 8, 0, 48); sg.addColorStop(0, '#cfd3d8'); sg.addColorStop(1, '#8c9198'); g.fillStyle = sg; g.beginPath(); g.moveTo(-3.5, 9); g.lineTo(3.5, 9); g.lineTo(2.5, 48); g.lineTo(-2.5, 48); g.fill(); g.restore(); }
    g.fillStyle = '#2b2d31'; g.beginPath(); g.arc(64, 64, 11, 0, TAU); g.fill(); g.fillStyle = '#d8dce1'; g.beginPath(); g.arc(64, 64, 6, 0, TAU); g.fill();
    return this.tex(c, false); });
    return this.memo('rim', () => { const [c, g] = this.cv(128);
    g.fillStyle = '#151515'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#222'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    for (let a = 0; a < 40; a++) { g.save(); g.translate(64, 64); g.rotate(a / 40 * TAU); g.fillStyle = '#2b2b2b'; g.fillRect(56, -2, 7, 4); g.restore(); }
    const gr = g.createRadialGradient(54, 54, 4, 64, 64, 40); gr.addColorStop(0, '#f2f4f7'); gr.addColorStop(1, '#8b9097'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 38, 0, TAU); g.fill();
    g.fillStyle = '#3a3d42'; for (let k = 0; k < 5; k++) { g.save(); g.translate(64, 64); g.rotate(k / 5 * TAU); g.beginPath(); g.moveTo(-6, 10); g.lineTo(6, 10); g.lineTo(11, 34); g.lineTo(-11, 34); g.fill(); g.restore(); }
    g.fillStyle = '#c9ccd1'; g.beginPath(); g.arc(64, 64, 9, 0, TAU); g.fill(); g.fillStyle = '#555'; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(64 + Math.cos(a) * 5, 64 + Math.sin(a) * 5, 1.4, 0, TAU); g.fill(); }
    return this.tex(c, false); }); },
  sidewall() { return this.memo('sidewall', () => { const [c, g] = this.cv(128); g.fillStyle = '#161616'; g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64); gr.addColorStop(0, '#0c0c0c'); gr.addColorStop(0.8, '#202020'); gr.addColorStop(1, '#141414'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.arc(64, 64, 55, 0, TAU); g.stroke(); g.beginPath(); g.arc(64, 64, 47, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.font = 'bold 9px sans-serif'; for (let k = 0; k < 2; k++) { g.save(); g.translate(64, 64); g.rotate(k * Math.PI); g.textAlign = 'center'; g.fillText('HALCYON TYRE · 255/35 R19', 0, -52); g.restore(); }
    return this.tex(c, false); }); },
  tread() { return this.memo('tread', () => { const [c, g] = this.cv(64, 128); g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#0c0c0c'; for (let y = 0; y < 128; y += 8) { g.fillRect(4, y, 24, 4); g.fillRect(36, y + 4, 24, 4); } return this.tex(c); }); },
  plate(i) { return this.memo('plate' + i, () => { const [c, g] = this.cv(128, 32), r = mulberry32(100 + i);
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 32); g.strokeStyle = '#1f3a68'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 28); g.fillStyle = '#1f3a68'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText('PORT HALCYON', 64, 10);
    const L = 'ABCDEFGHJKLMNPRSTUVWXYZ'; const txt = L[Math.floor(r() * 23)] + L[Math.floor(r() * 23)] + L[Math.floor(r() * 23)] + ' ' + (100 + Math.floor(r() * 900));
    g.fillStyle = '#111'; g.font = 'bold 17px monospace'; g.fillText(txt, 64, 27); return this.tex(c, false); }); },
  grille() { return this.memo('grille', () => { const [c, g] = this.cv(128, 32); g.fillStyle = '#141414'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#3c3c3c'; for (let x = 2; x < 128; x += 6) g.fillRect(x, 4, 2, 24); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 29, 128, 3); return this.tex(c, false); }); },
  water() { return this.memo('water', () => { const [c, g] = this.cv(256), r = mulberry32(21);
    g.fillStyle = '#2a6f99'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const x = r() * 256, y = r() * 256, l = 6 + r() * 18; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(10,40,70,.25)'; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2, x + l, y); g.stroke(); }
    return this.tex(c); }); },
  clouds() { return this.memo('clouds', () => { const [c, g] = this.cv(512), r = mulberry32(22);
    g.clearRect(0, 0, 512, 512);
    for (let k = 0; k < 40; k++) { const cx = r() * 512, cy = r() * 512, n = 6 + Math.floor(r() * 8);
      for (let i = 0; i < n; i++) { const x = cx + (r() - 0.5) * 90, y = cy + (r() - 0.5) * 36, rad = 18 + r() * 34; for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, rad, 0, TAU); g.fill(); } } }
    return this.tex(c); }); },
  pool() { return this.memo('pool', () => { const [c, g] = this.cv(128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return this.tex(c, false); }); },
  crack() { return this.memo('crack', () => { const [c, g] = this.cv(256), r = mulberry32(31);
    g.fillStyle = '#2a3646'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(235,245,255,.75)';
    for (let k = 0; k < 3; k++) { const cx = 40 + r() * 176, cy = 40 + r() * 176; for (let i = 0; i < 14; i++) { g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy; const a = r() * TAU; for (let s = 0; s < 5; s++) { x += Math.cos(a + (r() - 0.5) * 0.6) * (10 + r() * 20); y += Math.sin(a + (r() - 0.5) * 0.6) * (10 + r() * 20); g.lineTo(x, y); } g.stroke(); }
      for (let ring = 1; ring < 4; ring++) { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, rr = ring * 12 + r() * 6; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); } }
    return this.tex(c, false); }); },
  hole() { return this.memo('hole', () => { const [c, g] = this.cv(64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.25, 'rgba(15,12,10,.95)'); gr.addColorStop(0.45, 'rgba(60,55,50,.6)'); gr.addColorStop(1, 'rgba(60,55,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(20,18,16,.6)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; g.beginPath(); g.moveTo(32 + Math.cos(a) * 8, 32 + Math.sin(a) * 8); g.lineTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20); g.stroke(); } return this.tex(c, false); }); },
  carbon() { return this.memo('carbon', () => { const [c, g] = this.cv(64); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (x + y) % 2; const gr = g.createLinearGradient(x * 8, y * 8, x * 8 + (a ? 8 : 0), y * 8 + (a ? 0 : 8)); gr.addColorStop(0, '#0d0d0f'); gr.addColorStop(0.5, '#2b2c30'); gr.addColorStop(1, '#0d0d0f'); g.fillStyle = gr; g.fillRect(x * 8, y * 8, 8, 8); }
    const t = this.tex(c); t.repeat.set(6, 6); return t; }); },
  studio() { return this.memo('studio', () => { const [c, g] = this.cv(64, 256); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#0d1220'); gr.addColorStop(0.55, '#26324a'); gr.addColorStop(0.8, '#3a3048'); gr.addColorStop(1, '#141018'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); return this.tex(c); }); }
};

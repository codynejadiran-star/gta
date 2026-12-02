'use strict';
/* ================= Street detail (add-on) =================
   Breaks up the big repeating road and pavement textures with hand-drawn decals scattered over the city:
   manhole covers, storm drains, oil stains, patched asphalt, tar-sealed cracks, faint old skid marks, and leaves,
   litter and chewing gum on the pavements. One instanced mesh per decal type (a handful of draw calls in total),
   generated once at start-up from a fixed seed, so every player sees the same streets. */
const StreetDetail = {
  cv(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext && c.getContext('2d')]; },
  rnd: null,
  textures() {
    const r = this.rnd, T = THREE, out = {};
    const mk = (name, n, draw) => { const [c, g] = this.cv(n); if (g) draw(g, n); const t = new T.CanvasTexture(c); t.anisotropy = 8; out[name] = t; };
    mk('manhole', 128, (g, n) => { const m = n / 2; g.fillStyle = '#2b2a28'; g.beginPath(); g.arc(m, m, 60, 0, 7); g.fill(); g.strokeStyle = '#4a4844'; g.lineWidth = 5; g.stroke();
      g.strokeStyle = '#3c3a37'; g.lineWidth = 3; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(m - 48, m + i * 11); g.lineTo(m + 48, m + i * 11); g.stroke(); g.beginPath(); g.moveTo(m + i * 11, m - 48); g.lineTo(m + i * 11, m + 48); g.stroke(); }
      g.fillStyle = 'rgba(120,90,60,.25)'; for (let i = 0; i < 40; i++) g.fillRect(m + (r() - 0.5) * 100, m + (r() - 0.5) * 100, 3, 3);   // rust
      g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(m, m, 63, 0, 7); g.fill(); });
    mk('drain', 128, (g, n) => { g.fillStyle = '#1e1e1d'; g.fillRect(14, 34, 100, 60); g.strokeStyle = '#575550'; g.lineWidth = 5; g.strokeRect(14, 34, 100, 60); g.fillStyle = '#4b4945'; for (let i = 0; i < 9; i++) g.fillRect(22 + i * 10.5, 40, 4, 48); });
    mk('oil', 128, (g, n) => { for (let i = 0; i < 9; i++) { const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 50, rr = 10 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(8,8,10,.55)'); gr.addColorStop(1, 'rgba(8,8,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
      const sh = g.createRadialGradient(56, 56, 0, 56, 56, 26); sh.addColorStop(0, 'rgba(80,60,120,.18)'); sh.addColorStop(0.5, 'rgba(40,110,90,.12)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128); });   // rainbow sheen
    mk('patch', 128, (g, n) => { g.fillStyle = 'rgba(30,31,35,.78)'; g.beginPath(); g.moveTo(10 + r() * 10, 12); g.lineTo(110 + r() * 10, 8 + r() * 10); g.lineTo(118, 110 + r() * 10); g.lineTo(14, 116); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(15,15,17,.8)'; g.lineWidth = 3; g.stroke(); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,70,75,.35)' : 'rgba(20,20,22,.4)'; g.fillRect(14 + r() * 100, 14 + r() * 100, 1.5, 1.5); } });
    mk('tar', 128, (g, n) => { g.strokeStyle = 'rgba(10,10,12,.75)'; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.lineWidth = 3 + r() * 3; g.beginPath(); let x = r() * 128, y = 0; g.moveTo(x, y); while (y < 128) { x += (r() - 0.5) * 26; y += 8 + r() * 12; g.lineTo(x, y); } g.stroke(); } });
    mk('skid', 128, (g, n) => { for (const x of [40, 88]) { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(10,10,10,0)'); gr.addColorStop(0.2, 'rgba(10,10,10,.35)'); gr.addColorStop(0.8, 'rgba(10,10,10,.35)'); gr.addColorStop(1, 'rgba(10,10,10,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 7, 0); g.quadraticCurveTo(x + 12, 64, x - 4, 128); g.lineTo(x + 6, 128); g.quadraticCurveTo(x + 22, 64, x + 7, 0); g.fill(); } });
    mk('leaves', 128, (g, n) => { const cols = ['#8a5a2b', '#a8742f', '#6e4a24', '#b88d3a', '#5c6b2a']; for (let i = 0; i < 26; i++) { g.save(); g.translate(20 + r() * 88, 20 + r() * 88); g.rotate(r() * 6.3); g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(0, 0, 7 + r() * 4, 3 + r() * 2, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,25,10,.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke(); g.restore(); } });
    mk('litter', 128, (g, n) => { for (let i = 0; i < 4; i++) { g.save(); g.translate(25 + r() * 78, 25 + r() * 78); g.rotate(r() * 6.3); g.fillStyle = ['#e9e4d8', '#d33f2f', '#f2f0ea', '#3d6fb4'][i % 4]; g.fillRect(-9, -6, 18, 12); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(-9, -6, 18, 12); g.restore(); }
      for (let i = 0; i < 18; i++) { g.fillStyle = r() < 0.6 ? 'rgba(60,60,56,.55)' : 'rgba(235,235,228,.6)'; g.beginPath(); g.arc(r() * 128, r() * 128, 1.5 + r() * 2, 0, 7); g.fill(); } });   // chewing gum
    return out;
  },
  insideBuilding(x, z) { const B = World.builds; for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b || b.circle) continue; if (x > b.minX - 0.5 && x < b.maxX + 0.5 && z > b.minZ - 0.5 && z < b.maxZ + 0.5) return true; } return false; },
  build() {
    const T = THREE; if (!World.builds || !World.onRoad) return; this.rnd = typeof mulberry32 === 'function' ? mulberry32(424242) : Math.random; const r = this.rnd;
    const tex = this.textures(), E = typeof CITY !== 'undefined' ? CITY.land || 700 : 700, XE = typeof CITY !== 'undefined' && CITY.XE ? CITY.XE : E;
    const spec = { manhole: [130, 'road', 1.15, 1.15], drain: [160, 'curb', 0.9, 0.9], oil: [420, 'road', 2.4, 2.4], patch: [260, 'road', 3.2, 2.2], tar: [320, 'road', 3.5, 3.5], skid: [140, 'road', 2.2, 9], leaves: [420, 'walk', 1.6, 1.6], litter: [380, 'walk', 1.3, 1.3] };
    const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3(); this.meshes = [];
    for (const k in spec) { const [n, where, sx, sz] = spec[k], pts = [];
      for (let tries = 0; pts.length < n && tries < n * 30; tries++) {
        const x = -E + r() * (XE + E), z = -E + r() * (2 * E), onR = World.onRoad(x, z);
        if ((where === 'road' || where === 'curb') && !onR) continue; if (where === 'walk' && onR) continue; if (this.insideBuilding(x, z)) continue;
        const gy = World.groundY(x, z);
        if (where === 'road' && !onR) continue;
        if (where === 'walk' && (onR || gy < 0.05 || gy > 0.6)) continue;
        if (where === 'curb') { if (!onR) continue; let near = false; for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!World.onRoad(x + dx, z + dz)) { near = true; break; } if (!near) continue; }
        pts.push([x, gy, z]); }
      if (!pts.length) continue;
      const mat = new T.MeshLambertMaterial({ map: tex[k], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const im = new T.InstancedMesh(geo, mat, pts.length);
      pts.forEach((pt, i) => { const sc = 0.8 + r() * 0.5; e.set(0, r() * Math.PI * 2, 0); q.setFromEuler(e); s.set(sx * sc, 1, sz * sc); p.set(pt[0], pt[1] + 0.025, pt[2]); m4.compose(p, q, s); im.setMatrixAt(i, m4); });
      im.instanceMatrix.needsUpdate = true; im.receiveShadow = true; im.renderOrder = 1; im.frustumCulled = false; G.scene.add(im); this.meshes.push(im); }
  }
};
(function () {
  const once = () => { if (typeof World === 'undefined' || !World.builds || !World.onRoad || !G.scene) return setTimeout(once, 500); setTimeout(() => { try { StreetDetail.build(); } catch (e) { } }, 1200); };
  setTimeout(once, 500);
})();

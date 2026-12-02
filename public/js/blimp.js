'use strict';
/* ================= The blimp: on the hour and half hour (real time, same for every player) ================= */
const Blimp = {
  mesh: null, screens: [], tex: null, g: null, firstAt: 150, PASS: 150,   // seconds a crossing takes
  build() {
    const T = THREE, g = new T.Group();
    const skin = new T.MeshPhongMaterial({ color: 0xe9ecef, shininess: 40, specular: 0x444444 }), band = new T.MeshPhongMaterial({ color: 0x7d1d2c, shininess: 30 }), dark = new T.MeshLambertMaterial({ color: 0x2b2f36 });
    const hull = new T.Mesh(new T.SphereGeometry(1, 32, 20), skin); hull.scale.set(9, 9, 34); g.add(hull);
    const stripe = new T.Mesh(new T.SphereGeometry(1.004, 32, 4, 0, Math.PI * 2, Math.PI * 0.47, Math.PI * 0.06), band); stripe.scale.set(9, 9, 34); g.add(stripe);
    for (const [rx, rz] of [[0, 0], [0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2]]) { const f = new T.Mesh(new T.BoxGeometry(0.4, 7, 6), band); const piv = new T.Group(); piv.rotation.z = rz; f.position.set(0, 9.5, -29); piv.add(f); g.add(piv); }
    const gond = new T.Mesh(new T.BoxGeometry(3, 2.2, 8), skin); gond.position.set(0, -9.6, 3); g.add(gond);
    const win = new T.Mesh(new T.BoxGeometry(3.05, 0.7, 6), new T.MeshPhongMaterial({ color: 0x1c2a38, shininess: 90 })); win.position.set(0, -9.3, 3.2); g.add(win);
    for (const s of [1, -1]) { const e = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 2.6, 12), dark); e.rotation.x = Math.PI / 2; e.position.set(s * 2.6, -9.2, -1); g.add(e); const p = new T.Mesh(new T.BoxGeometry(0.15, 2.6, 0.1), dark); p.position.set(s * 2.6, -9.2, -2.4); g.add(p); this['prop' + (s > 0 ? 'R' : 'L')] = p; }
    // LED screens on both flanks
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; this.g = c.getContext('2d'); this.tex = new T.CanvasTexture(c); this.tex.anisotropy = 8;
    const sm = new T.MeshBasicMaterial({ map: this.tex, fog: false });
    for (const s of [1, -1]) { // plane bent onto the hull so it hugs the envelope
      const geo = new T.PlaneGeometry(28, 7, 40, 6); geo.rotateY(s * Math.PI / 2); const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) + 1.2, z = pos.getZ(i); const k = 1 - (y / 9) ** 2 - (z / 34) ** 2; pos.setXYZ(i, s * (9 * Math.sqrt(Math.max(0.01, k)) + 0.06), y, z); }
      geo.computeVertexNormals(); const m = new T.Mesh(geo, sm); g.add(m); this.screens.push(m); }
    g.visible = false; G.scene.add(g); this.mesh = g; this.draw(0);
  },
  draw(t) {
    const g = this.g, W = 1024, H = 256; g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
    // dot-matrix backdrop
    g.fillStyle = 'rgba(40,60,110,.35)'; for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) g.fillRect(x, y, 3, 3);
    const flash = Math.floor(t * 2) % 2 === 0;
    // emblem: a gold star in a laurel ring
    g.save(); g.translate(130, 128); g.strokeStyle = '#d4af37'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 86, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#d4af37'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 62, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
    for (let i = 0; i < 12; i++) { const a = Math.PI * 0.6 + i * 0.16; g.beginPath(); g.ellipse(Math.cos(a) * 74, Math.sin(a) * 74, 10, 4, a, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(-Math.cos(a) * 74, Math.sin(a) * 74, 10, 4, -a, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // text
    g.textAlign = 'left'; g.fillStyle = flash ? '#ffffff' : '#ffd34d'; g.font = 'bold 34px Impact, Arial Black, sans-serif'; g.fillText('★ VOTE · LEAD · PROSPER ★', 250, 70);
    g.fillStyle = '#ffffff'; g.font = 'bold 92px Impact, Arial Black, sans-serif'; g.fillText('PRESIDENT', 250, 160);
    g.fillStyle = '#ff3b3b'; g.fillText('SHADONG', 250 + 0, 236 - 4);
    // scrolling ticker
    g.fillStyle = 'rgba(255,211,77,.9)'; g.fillRect(0, 244, W, 12); g.fillStyle = '#05070c'; g.font = 'bold 11px sans-serif';
    const msg = 'PRESIDENT SHADONG WELCOMES YOU TO PORT HALCYON  ·  STRONG CITY · STRONG BOW TIES  ·  ', off = (t * 80) % 600; for (let x = -off; x < W; x += 600) g.fillText(msg, x, 254);
    this.tex.needsUpdate = true;
  },
  // where in its crossing the blimp is, from the wall clock (so every player sees it together)
  phase() {
    const now = Date.now() / 1000, slot = 1800, into = now % slot;
    if (into < this.PASS) return { p: into / this.PASS, dir: Math.floor(now / slot) % 2 ? -1 : 1 };
    if (this.firstAt > -this.PASS && G.t > this.firstAt && G.t < this.firstAt + this.PASS) return { p: (G.t - this.firstAt) / this.PASS, dir: 1 };   // one bonus pass shortly after you join
    return null;
  },
  update(dt) {
    if (!this.mesh) { if (G.scene) this.build(); else return; }
    const ph = this.phase(), m = this.mesh;
    if (!ph) { if (m.visible) { m.visible = false; Sound.setBlimp && Sound.setBlimp(0); } return; }
    if (!m.visible) { m.visible = true; if (!this._told || G.t - this._told > 600) { this._told = G.t; HUD.toast('📢 The President Shadong blimp is crossing the city'); } }
    const span = CITY.land + 500, x = lerp(-span, span, ph.p) * ph.dir, z = -120 + Math.sin(ph.p * Math.PI * 2) * 160, y = 130 + Math.sin(G.t * 0.3) * 3;
    m.position.set(x, y, z); m.rotation.y = ph.dir > 0 ? Math.PI / 2 : -Math.PI / 2; m.rotation.z = Math.sin(G.t * 0.25) * 0.02;
    if (this.propL) { this.propL.rotation.z += dt * 18; this.propR.rotation.z -= dt * 18; }
    if (G.frame % 4 === 0) this.draw(G.t);
    const P = G.player, d = P ? Math.hypot(x - P.x, y - (P.y || 0), z - P.z) : 1e9; Sound.setBlimp && Sound.setBlimp(clamp(1 - d / 600, 0, 1));
  }
};

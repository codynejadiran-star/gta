'use strict';
/* ================= A hidden Flint and Steel poster (secret) ================= */
const Poster = {
  spot: { x: CITY.land - 6, z: CITY.land - 6 },   // far south-east corner of the beach, facing back toward the city
  build() {
    const T = THREE, c = document.createElement('canvas'); c.width = 512; c.height = 720; const g = c.getContext('2d'), r = mulberry32(7);
    g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 512, 720);                                     // old paper
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,90,40,${r() * 0.08})`; g.fillRect(r() * 512, r() * 720, 2, 2); }
    g.fillStyle = '#141414'; g.fillRect(30, 30, 452, 470);
    // flint and steel striking, sparks flying
    g.save(); g.translate(256, 300); g.rotate(-0.35); g.fillStyle = '#6b6b6b'; g.beginPath(); g.moveTo(-90, -40); g.lineTo(-20, -70); g.lineTo(10, -10); g.lineTo(-60, 30); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#c8cdd2'; g.fillRect(250, 300, 150, 26); g.beginPath(); g.arc(400, 313, 30, -Math.PI / 2, Math.PI / 2); g.lineWidth = 12; g.strokeStyle = '#c8cdd2'; g.stroke();
    for (let i = 0; i < 160; i++) { const a = -Math.PI * 0.95 + r() * Math.PI * 0.8, d = 20 + Math.pow(r(), 0.6) * 190; g.fillStyle = `rgba(255,${150 + r() * 100 | 0},40,${0.4 + r() * 0.6})`; g.beginPath(); g.arc(250 + Math.cos(a) * d, 290 + Math.sin(a) * d, 1 + r() * 3, 0, Math.PI * 2); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = '#ff7a1a'; g.font = 'bold 66px Impact, Arial Black, sans-serif'; g.fillText('FLINT', 256, 110); g.fillStyle = '#fff'; g.font = 'bold 30px Impact, sans-serif'; g.fillText('AND', 256, 150); g.fillStyle = '#ff7a1a'; g.font = 'bold 66px Impact, Arial Black, sans-serif'; g.fillText('STEEL', 256, 470);
    g.fillStyle = '#141414'; g.font = 'bold 34px Georgia, serif'; g.fillText('Rylan & the crew', 256, 560); g.font = 'italic 24px Georgia, serif'; g.fillText('now showing on ClipTube', 256, 600);
    g.font = '18px Georgia, serif'; g.fillStyle = '#6b5a3a'; g.fillText('"you found us." ', 256, 670);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (const [x, y] of [[40, 20], [472, 20], [40, 700], [472, 700]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }   // tack holes
    const tex = new T.CanvasTexture(c); tex.anisotropy = 8;
    const grp = new T.Group(), wood = new T.MeshLambertMaterial({ color: 0x6b4a2f, map: Tex.tweed() });
    const board = new T.Mesh(new T.BoxGeometry(1.7, 2.3, 0.1), wood); board.position.y = 1.75; grp.add(board);
    for (const s of [-0.7, 0.7]) { const p = new T.Mesh(new T.BoxGeometry(0.12, 2.4, 0.12), wood); p.position.set(s, 0.9, -0.08); grp.add(p); }
    const poster = new T.Mesh(new T.PlaneGeometry(1.4, 1.97), new T.MeshLambertMaterial({ map: tex, emissive: 0x332211, emissiveMap: tex, emissiveIntensity: 0.25 })); poster.position.set(0, 1.78, 0.056); poster.rotation.z = 0.03; grp.add(poster);
    grp.position.set(this.spot.x, World.groundY(this.spot.x, this.spot.z), this.spot.z); grp.rotation.y = -Math.PI * 0.75; grp.rotation.z = 0.04;   // slightly leaning, weathered
    G.scene.add(grp); this.mesh = grp; this.mat = poster.material;
    World.addCollider({ minX: this.spot.x - 0.8, maxX: this.spot.x + 0.8, minZ: this.spot.z - 0.8, maxZ: this.spot.z + 0.8, h: 3 });
  },
  update() {
    if (!this.mesh) { if (G.scene) this.build(); return; }
    if (this.mat) this.mat.emissiveIntensity = 0.15 + (G.nightAmt || 0) * 0.5;
    const P = G.player; if (!P || Activities.best.flint || G.frame % 15) return;
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    if (dist2(px, pz, this.spot.x, this.spot.z) < 36) {
      Activities.best.flint = true; Player.addCash(10000); Activities.addXP(500, 'secret'); Sound.pass();
      HUD.banner('SECRET FOUND', 'The hidden Flint and Steel poster · +$10,000', '#ff7a1a');
      setTimeout(() => HUD.subtitle('Russel (text)', 'You found the Flint and Steel poster?! Rylan and the crew hid that years ago. Legends. Don\'t tell anyone where it is.', 7), 3500);
      Save.dirty = true;
    }
  }
};

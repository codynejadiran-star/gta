'use strict';
/* ================= Hidden shrine to Brother Amen (in a downtown alley) ================= */
const Shrine = {
  pos: null, flames: [],
  pickSpot() { // the alley crossing in the middle of a downtown block — hidden from every street, reachable on foot
    const blocks = World.blocks.filter(b => b.zone === 'down' && !b.special).sort((a, b) => (a.bi * 31 + a.bj * 17) % 23 - (b.bi * 31 + b.bj * 17) % 23);
    for (const b of blocks) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; const r = World.collideCircle(x, z, 1.1, 0); if (!r.hit) return { x, z, b }; }
    return null;
  },
  build() {
    const s = this.pos = this.pickSpot(); if (!s) return; const T = THREE, g = new T.Group(); g.position.set(s.x, World.groundY(s.x, s.z), s.z);
    const stone = new T.MeshLambertMaterial({ color: 0xb9b2a4, map: Tex.gravel() }), gold = new T.MeshStandardMaterial({ color: 0xe8c45c, metalness: 0.9, roughness: 0.25, emissive: 0x5a3c08 });
    const plinth = new T.Mesh(new T.BoxGeometry(1.4, 0.9, 1.0), stone); plinth.position.y = 0.45; g.add(plinth);
    const step = new T.Mesh(new T.BoxGeometry(2.2, 0.15, 1.8), stone); step.position.y = 0.075; g.add(step);
    // little stone statue of Brother Amen (Bible to his chest, hand raised in blessing)
    const am = makeAmen(); am.root.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.blending) { o.material = stone; } });
    am.aura.visible = false; am.root.children.forEach(c => { if (c.geometry && c.geometry.type === 'SphereGeometry' && c.scale.y < 0.8) c.visible = false; });   // no clouds
    am.root.scale.setScalar(0.5); am.root.position.y = 0.9; const H = am.H; H.shL.rotation.set(-0.55, 0, 0.18); H.elL.rotation.x = -1.45; H.shR.rotation.set(-1.2, 0, -0.2); H.elR.rotation.x = -1.3; am.thumb.visible = false; am.halo.material = gold; g.add(am.root);
    // candles, flowers, a small gold cross
    const wax = new T.MeshLambertMaterial({ color: 0xf6efe0 }), flameMat = new T.MeshBasicMaterial({ color: 0xffb347 });
    for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3, x = Math.sin(a) * 1.05, z = 0.55 + Math.cos(a) * 0.25, h = 0.12 + (k % 3) * 0.06;
      const c = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, h, 8), wax); c.position.set(x, 0.15 + h / 2, z); g.add(c);
      const f = new T.Mesh(new T.ConeGeometry(0.02, 0.06, 6), flameMat); f.position.set(x, 0.15 + h + 0.03, z); g.add(f); this.flames.push(f); }
    for (const [x, col] of [[-0.55, 0xd81b60], [0.55, 0xffffff]]) { for (let k = 0; k < 5; k++) { const f = new T.Mesh(new T.SphereGeometry(0.05, 6, 5), new T.MeshLambertMaterial({ color: col })); f.position.set(x + Math.sin(k) * 0.08, 0.95 + (k % 2) * 0.06, 0.3 + Math.cos(k) * 0.05); g.add(f); } }
    const cv = new T.Mesh(new T.BoxGeometry(0.03, 0.22, 0.03), gold); cv.position.set(0, 1.0, 0.45); g.add(cv); const ch = new T.Mesh(new T.BoxGeometry(0.13, 0.03, 0.03), gold); ch.position.set(0, 1.05, 0.45); g.add(ch);
    // a plaque
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 64; const pg = pc.getContext('2d'); pg.fillStyle = '#5b4a2a'; pg.fillRect(0, 0, 256, 64); pg.fillStyle = '#e8c45c'; pg.textAlign = 'center'; pg.font = 'bold 20px Georgia'; pg.fillText('BROTHER AMEN', 128, 28); pg.font = 'italic 14px Georgia'; pg.fillText('teacher · monk · friend of Russel', 128, 50);
    const plaque = new T.Mesh(new T.PlaneGeometry(0.9, 0.22), new T.MeshLambertMaterial({ map: new T.CanvasTexture(pc) })); plaque.position.set(0, 0.55, 0.505); g.add(plaque);
    const glow = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial({ map: amenGlowTex(), transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); glow.position.set(0, 1.6, -0.3); g.add(glow); this.glow = glow;
    this.light = new T.PointLight(0xffb060, 1.2, 9, 2); this.light.position.set(0, 1.4, 0.9); g.add(this.light);
    // face the shrine toward the nearest alley opening
    const b = s.b; const dx = Math.min(Math.abs(s.x - b.x0), Math.abs(s.x - b.x1)), dz = Math.min(Math.abs(s.z - b.z0), Math.abs(s.z - b.z1)); g.rotation.y = dx < dz ? (s.x - b.x0 < b.x1 - s.x ? -Math.PI / 2 : Math.PI / 2) : (s.z - b.z0 < b.z1 - s.z ? Math.PI : 0);
    G.scene.add(g); this.mesh = g;
    World.addCollider({ minX: s.x - 0.75, maxX: s.x + 0.75, minZ: s.z - 0.75, maxZ: s.z + 0.75, h: 1.0 });
  },
  dayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  pray() {
    const B = Activities.best, P = G.player, first = !B.shrine; B.shrine = true;
    if (first) { HUD.banner('BROTHER AMEN\'S GRACE', 'Secret shrine found · your health now recovers fully over time', '#ffe9a8'); Player.addCash(15000); Activities.addXP(600, 'secret shrine');
      setTimeout(() => HUD.subtitle('Russel (text)', 'You found Amen\'s shrine?! I built that myself, back in \'94. Took me three weekends and a lot of chips. He\'d be proud you found it.', 8), 4000); }
    if (B.prayDay === this.dayKey() && !first) { HUD.subtitle('Brother Amen (a whisper)', pick(['I have already blessed you today, child. Come back tomorrow.', 'Patience. Tomorrow.', 'Go in peace. And signal your turns.']), 4); return; }
    B.prayDay = this.dayKey(); P.hp = 100; P.armor = 100; Sound.heavenly && Sound.heavenly(); if (!first) HUD.banner('BLESSED', 'Full health and armour · come back tomorrow', '#ffe9a8');
    HUD.subtitle('Brother Amen (a whisper)', pick(['Bless you, child. Look after Russel for me.', 'Walk in kindness. Drive in your lane.', 'You have a good heart. Use it.']), 5); Save.dirty = true;
  },
  update(dt) {
    if (!this.mesh) { if (G.scene && World.blocks.length && !this._tried) { this._tried = true; this.build(); } return; }
    const t = G.t; this.flames.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 13 + i * 2.1) * 0.25 + Math.random() * 0.1; });
    this.light.intensity = 1.0 + Math.sin(t * 9) * 0.15 + Math.random() * 0.1; this.glow.lookAt(G.camera.position);
    const P = G.player; if (!P || !P.alive) return;
    if (Activities.best.shrine && !P.inCar && P.hp < 100 && G.t - P.lastDamage > 6) P.hp = Math.min(100, P.hp + dt * 3);   // Amen's Grace
    const near = !P.inCar && dist2(P.x, P.z, this.pos.x, this.pos.z) < 7;
    if (near && !HUD.modalOpen) { HUD.help('Press E to pray at the shrine of Brother Amen', 'shrine'); if (Input.hit('KeyE')) this.pray(); } else HUD.help(null, 'shrine');
  }
};

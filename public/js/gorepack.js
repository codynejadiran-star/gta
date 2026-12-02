'use strict';
/* ================= Gore pack (add-on): heavier, more realistic blood =================
   Bullet hits spray blood out the far side along the shot, splatter nearby walls and the ground, wounded people
   leave drip trails, and headshots burst into a red mist with chunks. Self-contained: wraps Ped.hit if it exists. */
const GorePack = {
  walls: [], maxWalls: 36,
  tex() {
    if (this._t) return this._t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = mulberry32(66);
    const red = (a) => `rgba(${90 + Math.floor(r() * 50)},${Math.floor(r() * 10)},${Math.floor(r() * 10)},${a})`;
    for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.pow(r(), 1.6) * 90, rad = 6 + r() * 26 * (1 - d / 120); g.fillStyle = red(0.75 + r() * 0.2); g.beginPath(); g.arc(128 + Math.cos(a) * d, 120 + Math.sin(a) * d * 0.8, rad, 0, TAU); g.fill(); }
    for (let k = 0; k < 40; k++) { const a = r() * TAU, d = 60 + r() * 60; g.fillStyle = red(0.8); g.beginPath(); g.arc(128 + Math.cos(a) * d, 120 + Math.sin(a) * d * 0.8, 1 + r() * 3.5, 0, TAU); g.fill(); }   // spatter dots
    for (let k = 0; k < 9; k++) { const x = 80 + r() * 96, y0 = 120 + r() * 30, len = 30 + r() * 100, w = 2 + r() * 4; g.fillStyle = red(0.8); g.fillRect(x - w / 2, y0, w, len); g.beginPath(); g.arc(x, y0 + len, w * 0.9, 0, TAU); g.fill(); }   // runs
    const gr = g.createRadialGradient(128, 120, 0, 128, 120, 60); gr.addColorStop(0, 'rgba(40,0,0,0.5)'); gr.addColorStop(1, 'rgba(40,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return (this._t = new THREE.CanvasTexture(c));
  },
  wallSplat(x, y, z, nx, nz, size) {
    if (!G.scene) return; const T = THREE;
    this._mat = this._mat || new T.MeshLambertMaterial({ map: this.tex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const m = new T.Mesh(this._g || (this._g = new T.PlaneGeometry(1, 1)), this._mat); m.scale.set(size, size, 1); m.position.set(x + nx * 0.03, y, z + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); m.rotation.z = Math.random() * 0.4 - 0.2;
    G.scene.add(m); this.walls.push(m); if (this.walls.length > this.maxWalls) { const o = this.walls.shift(); G.scene.remove(o); }
  },
  spray(x, y, z, dx, dy, dz, n, spd, big) {
    for (let i = 0; i < n; i++) { const s = rand(spd * 0.4, spd), dark = Math.random(); Effects.emit('blood', x, y, z, dx * s + rand(-1, 1), dy * s + rand(-0.3, 1.6), dz * s + rand(-1, 1), rand(0.35, 0.8), rand(0.05, big ? 0.22 : 0.15), 0.32 + dark * 0.25, 0.01, 0.015, 0, -9.5); }
  },
  onHit(p, opt) {
    const h = opt.hit; if (!h) return; const dl = Math.hypot(h.dx, h.dy || 0, h.dz) || 1, dx = h.dx / dl, dy = (h.dy || 0) / dl, dz = h.dz / dl, head = !!opt.head;
    this.spray(h.x, h.y, h.z, dx, dy, dz, head ? 34 : 16, head ? 9 : 6, head);                                  // exit spray along the shot
    this.spray(h.x, h.y, h.z, -dx, 0.2, -dz, head ? 6 : 3, 2, false);                                         // a little back toward the shooter
    for (let i = 0; i < (head ? 7 : 2); i++) Effects.emit('blood', h.x + rand(-0.15, 0.15), h.y, h.z + rand(-0.15, 0.15), dx * rand(0.5, 1.5), rand(0, 0.6), dz * rand(0.5, 1.5), rand(0.5, 0.9), head ? 0.7 : 0.4, 0.42, 0.02, 0.02, 1.8, 0);   // mist
    // wall behind the target? splatter it
    const reach = head ? 4.5 : 3, t = World.raycast(h.x, h.y, h.z, dx, dy * 0.3, dz, reach);
    if (t < reach - 0.05) { const n = World.hitN || [0, 0, 0]; if (Math.abs(n[1]) < 0.5) this.wallSplat(h.x + dx * t, Math.max(0.4, h.y + dy * 0.3 * t), h.z + dz * t, n[0], n[2], (head ? 1.5 : 0.8) * rand(0.8, 1.2)); }
    // ground splats where it lands
    if (typeof Debris !== 'undefined' && Debris.splat) { const k = head ? 3 : 1; for (let i = 0; i < k; i++) Debris.splat(h.x + dx * rand(0.6, 2.6), h.z + dz * rand(0.6, 2.6), rand(0.2, head ? 0.6 : 0.4)); }
    if (head) {   // chunks and a bigger burst
      if (typeof Debris !== 'undefined' && Debris.burst) Debris.burst(h.x, h.y, h.z, 12, [0x5a0a0a, 0x7a1010, 0x3a0505, 0x8c1a1a, 0x4a0808], 6, 0.11);
      for (let i = 0; i < 5; i++) Effects.emit('blood', h.x, h.y + 0.1, h.z, rand(-2, 2), rand(1, 4), rand(-2, 2), rand(0.6, 1.0), rand(0.5, 0.9), 0.38, 0.015, 0.015, 2.4, -1);   // red cloud
      Sound.burst(0.12, 380, 1.2, 0.5, 'lowpass', h.x, h.y, h.z, 0); p._headshot = true;
    }
    if (p.alive) p._bleedT = 18;   // wounded: drip for a while
  },
  // wounded people leave a trail; fresh bodies keep bleeding a little
  tick(dt) {
    if (typeof Peds === 'undefined' || !G.player) return; this._t2 = (this._t2 || 0) - dt; if (this._t2 > 0) return; this._t2 = 0.35;
    const px = G.player.x, pz = G.player.z;
    for (const p of Peds.list) { if (!(p._bleedT > 0) || !p.alive || dist2(p.x, p.z, px, pz) > 60 * 60) continue; p._bleedT -= 0.35;
      Effects.emit('blood', p.x + rand(-0.15, 0.15), 1.0, p.z + rand(-0.15, 0.15), 0, -0.5, 0, 0.4, 0.06, 0.4, 0.01, 0.01, 0, -9); if (Math.random() < 0.6 && Debris.splat) Debris.splat(p.x + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2), rand(0.08, 0.16)); }
  }
};
(function () {
  if (typeof Ped === 'undefined' || !Ped.prototype || typeof Ped.prototype.hit !== 'function') return;
  const hit = Ped.prototype.hit;
  Ped.prototype.hit = function (dmg, sx, sz, src, opt) { const r = hit.apply(this, arguments); try { if (opt && opt.gun && opt.hit && !this.boss) GorePack.onHit(this, opt); } catch (e) { } return r; };
  let last = performance.now(); const loop = () => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; try { if (typeof G !== 'undefined' && G.mode === 'play' && !G.paused) GorePack.tick(dt); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
})();

'use strict';
/* ================= HH Smooth (add-on): steadier frame rate with lots of players =================
   - Distance culling for small props: lamps, bins, benches, signs, railings and the like stop being drawn (and stop
     casting shadows) once they're far enough away to be a few pixels tall. The distance grows with the size of the
     object and with your height, so the skyline from a plane or a rooftop still looks full. Buildings, roads, the
     ground, people and cars are never touched. Uses render layers, so nothing else in the game is affected.
   - The detailed rooftop city now loads out to ~650 m (was 420 m) - the props saving pays for it.
   - All shaders are compiled once while the game starts, so there are no hitches when something new comes on screen.
   - Other players' cars are predicted between network updates (no more stutter/lag-behind at speed).
   - A slightly richer colour grade.
   - Turn the culling off from the console with: HHSmooth.off() / HHSmooth.on() */
const HHSmooth = (() => {
  const S = { list: [], enabled: true, hidden: 0, collected: 0, err: null };
  const QUAL = { low: 0.7, medium: 0.9, high: 1, ultra: 1.3 };
  const cam = { x: 0, y: 0, z: 0 };
  function camPos() { const C = G.camera; if (!C) return false; C.updateMatrixWorld(); const e = C.matrixWorld.elements; cam.x = e[12]; cam.y = e[13]; cam.z = e[14]; return true; }

  // ---- gather the props that are safe to cull (re-run every few seconds as the world changes)
  function collect() {
    if (!G.scene) return; const skip = new Set();
    try { for (const c of Vehicles.list) if (c.mesh) skip.add(c.mesh); } catch (e) { }
    try { for (const q of Peds.list) if (q.H) skip.add(q.H.root); } catch (e) { }
    try { if (G.player && G.player.H) skip.add(G.player.H.root); } catch (e) { }
    try { for (const rp of Net.remotes.values()) { if (rp.H) skip.add(rp.H.root); if (rp.car && rp.car.mesh) skip.add(rp.car.mesh); } } catch (e) { }
    const keep = new Map(S.list.map(it => [it.o, it])); const out = [];
    G.scene.traverse(o => {
      if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || o.isInstancedMesh || o.isSkinnedMesh) return;
      const old = keep.get(o); if (old) { out.push(old); return; }
      if (o.userData && o.userData.noCull) return;
      for (let p = o; p; p = p.parent) if (skip.has(p) || p.isCamera) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.fog === false) return;   // sky, sun, horizon glows
      const g = o.geometry; let r = 1;
      if (o.isSprite) { o.updateMatrixWorld(); r = Math.max(o.scale.x, o.scale.y) * 0.5; }
      else { if (!g) return; if (!g.boundingSphere && g.computeBoundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere) return; o.updateMatrixWorld(); r = g.boundingSphere.radius * (o.matrixWorld.getMaxScaleOnAxis ? o.matrixWorld.getMaxScaleOnAxis() : 1); }
      if (!(r > 0) || r > 22) return;                     // big things (buildings, roads, terrain) always draw
      const glow = m.blending === THREE.AdditiveBlending || o.isSprite;   // lamp glows read from far away at night
      out.push({ o, r, lim: Math.min(900, (70 + r * 105) * (glow ? 2.2 : 1)), c: g && g.boundingSphere ? g.boundingSphere.center : null, hid: false });
    });
    S.list = out; S.collected = out.length;
  }

  // ---- show / hide by distance (with a little hysteresis so things don't flicker at the edge)
  function pass() {
    if (!S.enabled || !camPos()) return; const cut = typeof Cutscene !== 'undefined' && Cutscene.active;
    const alt = 1 + Math.min(2.5, Math.max(0, cam.y - 18) / 70), q = QUAL[(typeof Gfx !== 'undefined' && Gfx.cur) || 'high'] || 1, mul = cut ? 4 : alt * q;
    let hid = 0;
    for (const it of S.list) { const o = it.o; if (!o.parent) continue; const e = o.matrixWorld.elements; let x = e[12], y = e[13], z = e[14];
      if (it.c) { const c = it.c; x += e[0] * c.x + e[4] * c.y + e[8] * c.z; y += e[1] * c.x + e[5] * c.y + e[9] * c.z; z += e[2] * c.x + e[6] * c.y + e[10] * c.z; }
      const d = Math.sqrt((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2) - it.r, L = it.lim * mul;
      if (it.hid ? d < L : d > L * 1.12) { it.hid = !it.hid; o.layers.mask = it.hid ? 0 : 1; }
      if (it.hid) hid++; }
    S.hidden = hid;
  }
  function showAll() { for (const it of S.list) { it.hid = false; it.o.layers.mask = 1; } S.hidden = 0; }

  // ---- detailed rooftops: load further out
  function cityDetail() {
    if (typeof CityDetail === 'undefined' || CityDetail._hhs) return; CityDetail._hhs = true;
    CityDetail.update = function () { if (!G.camera || !CityDetail.tiles || !camPos()) return; const q = QUAL[(typeof Gfx !== 'undefined' && Gfx.cur) || 'high'] || 1;
      const far = (650 * q * (1 + Math.min(1.5, Math.max(0, cam.y - 30) / 120))) ** 2;
      for (const t of CityDetail.tiles) t.grp.visible = (t.cx - cam.x) ** 2 + (t.cz - cam.z) ** 2 < far; };
  }

  // ---- other players: dead-reckon cars between packets
  function remotes() {
    if (typeof RemotePlayer === 'undefined' || RemotePlayer.prototype._hhs) return; const P = RemotePlayer.prototype; P._hhs = true;
    const ap = P.apply, tk = P.tick;
    P.apply = function (p) { ap.call(this, p); this._at = performance.now(); };
    P.tick = function (dt) {
      if (this.inCar && this.car && this._at && performance.now() - this._at < 350) { const vx = this.car.vx || 0, vz = this.car.vz || 0;
        if (Number.isFinite(vx) && Number.isFinite(vz) && vx * vx + vz * vz < 160 * 160) { this.tx += vx * dt; this.tz += vz * dt; } }
      return tk.call(this, dt);
    };
  }

  // ---- shader warm-up: compile every material once up front instead of mid-game
  function warm() { try { if (G.renderer && G.scene && G.camera) G.renderer.compile(G.scene, G.camera); } catch (e) { } }

  // ---- colour: a touch more saturation and depth
  function grade() { try { const u = Gfx.gradePass && Gfx.gradePass.uniforms; if (!u) return; u.uSat.value = 1.2; u.uCon.value = 1.09; u.uVig.value = 0.3; } catch (e) { } }

  function boot() {
    if (!G.scene || !G.renderer || typeof World === 'undefined' || !World.builds) return setTimeout(boot, 500);
    remotes(); cityDetail(); grade();
    // capable desktops start on High (the savings above pay for it)
    try { if (Gfx.level === 'auto' && Gfx.cur === 'medium' && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') && (navigator.hardwareConcurrency || 4) >= 6) Gfx.apply('high'); } catch (e) { }
    setTimeout(() => { warm(); collect(); pass(); }, 2500);
    setInterval(() => { try { collect(); } catch (e) { S.err = e; } }, 5000);
    setInterval(() => { try { pass(); } catch (e) { S.err = e; } }, 200);
  }
  setTimeout(boot, 800);
  return Object.assign(S, { pass, collect, off() { S.enabled = false; showAll(); }, on() { S.enabled = true; pass(); } });
})();

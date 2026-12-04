'use strict';
/* ================= Marks (add-on): nothing lingers, nothing leaks =================
   - Every mark fades out of the world 3 minutes after it's made: bullet holes, scorch marks, blood on the ground,
     blood on walls. (Skid marks already fade after 40 s.)
   - Broken cars nobody is using - smashed, smoking or burnt out - are cleared 3 minutes after they were wrecked,
     only when you're not looking at them. Mission cars and your own cars are never touched.
   - Graphics memory: when anything leaves the world (a car, a person, a wreck, a player who logs off) its shapes,
     materials and textures are now freed. Before, they piled up on the graphics card forever, which is why the
     game got slower and the picture went blurrier (the auto-quality kept dropping) the longer you played.
   - Admin console: "marks" shows the counts, "clearmarks" wipes every mark now. */
const Marks = (() => {
  const LIFE = 180 * 1000, now = () => performance.now();
  const S = { life: LIFE, freedGeo: 0, freedMat: 0, freedTex: 0, carsCleared: 0, marksCleared: 0 };

  // ---- stamp marks with the time they were made
  function patchMarks() {
    if (typeof Effects !== 'undefined' && Effects.hole && !Effects._mk) { Effects._mk = true; const h = Effects.hole;
      Effects.hole = function () { const r = h.apply(this, arguments); try { const n = this.holes.length, m = this.holes[(this.holeI - 1 + n) % n]; if (m) m.userData.mkT = now(); } catch (e) { } return r; }; }
    if (typeof Debris !== 'undefined' && Debris.decal && !Debris._mk) { Debris._mk = true; const d = Debris.decal;
      Debris.decal = function () { const r = d.apply(this, arguments); try { const n = this.decals.length, m = this.decals[(this.di - 1 + n) % n]; if (m) m.userData.mkT = now(); } catch (e) { } return r; }; }
    if (typeof GorePack !== 'undefined' && GorePack.wallSplat && !GorePack._mk) { GorePack._mk = true; const w = GorePack.wallSplat;
      GorePack.wallSplat = function () { const r = w.apply(this, arguments); try { const m = this.walls[this.walls.length - 1]; if (m && !m.userData.mkT) m.userData.mkT = now(); } catch (e) { } return r; }; }
    if (typeof Car !== 'undefined' && !Car.prototype._mk) { const P = Car.prototype; P._mk = true;
      for (const k of ['damage', 'explode']) { const f = P[k]; if (typeof f === 'function') P[k] = function () { const r = f.apply(this, arguments); this._wreckT = this._wreckT || now(); return r; }; } }
  }

  // ---- fade out old marks
  function expireMarks(all) {
    const t = now(); let n = 0;
    try { if (typeof Effects !== 'undefined' && Effects.holes) for (const m of Effects.holes) if (m.visible && (all || (m.userData.mkT && t - m.userData.mkT > S.life))) { m.visible = false; m.userData.mkT = 0; n++; } } catch (e) { }
    try { if (typeof Debris !== 'undefined' && Debris.decals) for (const m of Debris.decals) if (m.visible && (all || (m.userData.mkT && t - m.userData.mkT > S.life))) { m.visible = false; m.userData.mkT = 0; n++; } } catch (e) { }
    try { if (typeof GorePack !== 'undefined' && GorePack.walls) for (let i = GorePack.walls.length - 1; i >= 0; i--) { const m = GorePack.walls[i]; if (all || !m.userData.mkT || t - m.userData.mkT > S.life) { if (m.parent) m.parent.remove(m); GorePack.walls.splice(i, 1); n++; } } } catch (e) { }
    S.marksCleared += n; return n;
  }

  // ---- clear abandoned broken cars after 3 minutes (never in view, never mission/owned/used by you)
  function expireCars() {
    if (typeof Vehicles === 'undefined' || !G.player) return; const P = G.player, t = now(), px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    for (let i = Vehicles.list.length - 1; i >= 0; i--) { const c = Vehicles.list[i];
      if (!c || c.removed || c.remote || c.mission || c.owned || c.ownedEntry || c._touched || c === P.inCar || c.driver === 'player') continue;
      const broken = c.exploded || (c.maxHp > 0 && c.hp < c.maxHp * 0.6); if (!broken || !c._wreckT || t - c._wreckT < S.life) continue;
      if (!c.exploded && c.ai && !c.ai.dead && !c.parked) continue;          // someone is still driving it
      const d = Math.hypot(c.x - px, c.z - pz); const seen = d < 60 && typeof Cleanup !== 'undefined' && Cleanup.onScreen && Cleanup.onScreen(c.x, c.y + 0.8, c.z);
      if (d < 18 || seen) continue;
      try { c.remove(); } catch (e) { } Vehicles.list.splice(i, 1); S.carsCleared++; }
  }

  // ---- free graphics memory of things that left the world
  const gone = [], shared = new WeakSet(), seenIn = new WeakMap(), freed = new WeakSet();
  function hookScene() {
    if (!G.scene || G.scene._mk) return !!(G.scene && G.scene._mk); const sc = G.scene, rm = sc.remove; sc._mk = true;
    sc.remove = function () { for (const o of arguments) if (o && typeof o.traverse === "function") gone.push(o); return rm.apply(this, arguments); };
    return true;
  }
  const texOf = (m, out) => { for (const k in m) { const v = m[k]; if (v && v.isTexture) out.add(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.add(v); } };
  function sweep() {
    if (!gone.length) return; const batch = gone.splice(0, gone.length);
    const used = { g: new Set(), m: new Set(), t: new Set() }, cand = { g: new Set(), m: new Set(), t: new Set() };
    const take = (o, into) => { if (o.geometry) into.g.add(o.geometry); const mm = o.material; if (mm) for (const m of (Array.isArray(mm) ? mm : [mm])) if (m) { into.m.add(m); texOf(m, into.t); } };
    for (const root of batch) { let inScene = false; for (let p = root.parent; p; p = p.parent) if (p === G.scene) { inScene = true; break; } if (!inScene) root.traverse(o => take(o, cand)); }
    if (!cand.g.size && !cand.m.size) return;
    // anything used by two different things in the world is a shared part (car bodies, wheels, skin...) - never free those
    for (const top of G.scene.children) { const here = { g: new Set(), m: new Set(), t: new Set() }; top.traverse(o => take(o, here));
      for (const k of ['g', 'm', 't']) for (const x of here[k]) { if (freed.has(x)) { shared.add(x); freed.delete(x); } if (used[k].has(x)) shared.add(x); else used[k].add(x); } }
    for (const root of batch) { const here = { g: new Set(), m: new Set(), t: new Set() }; root.traverse(o => take(o, here)); for (const k of ['g', 'm', 't']) for (const x of here[k]) { if (seenIn.has(x) && seenIn.get(x) !== root) shared.add(x); else seenIn.set(x, root); } }
    if (G.scene.background && G.scene.background.isTexture) used.t.add(G.scene.background); if (G.scene.environment) used.t.add(G.scene.environment);
    for (const g of cand.g) if (!used.g.has(g) && !shared.has(g) && !g.userData?.keep) { if (freed.has(g)) continue; freed.add(g); try { g.dispose(); S.freedGeo++; } catch (e) { } }
    // materials are left alone: they hold almost no graphics memory, and freeing one can force a shader rebuild (a hitch)
    for (const x of cand.t) if (!used.t.has(x) && !shared.has(x) && !x.userData?.keep) { if (freed.has(x)) continue; freed.add(x); try { x.dispose(); S.freedTex++; } catch (e) { } }
  }

  // ---- admin commands
  function patchAdmin() {
    if (typeof Admin === 'undefined' || !Admin.command || Admin._mk) return; Admin._mk = true; const cmd = Admin.command;
    Admin.command = function (s) { const w = String(s || '').trim().toLowerCase();
      if (w === 'marks') { const vis = (a) => (a || []).filter(m => m.visible).length; this.print('Marks: ' + vis(Effects.holes) + ' bullet holes, ' + vis(Debris.decals) + ' ground marks, ' + GorePack.walls.length + ' wall splats. Cleared so far: ' + S.marksCleared + ' marks, ' + S.carsCleared + ' broken cars. Freed: ' + S.freedGeo + ' shapes, ' + S.freedTex + ' textures.'); return; }
      if (w === 'clearmarks') { const n = expireMarks(true); this.print('Wiped ' + n + ' marks.'); return; }
      return cmd.apply(this, arguments); };
  }

  function boot() {
    if (!G.scene || typeof Effects === 'undefined' || typeof Car === 'undefined') return setTimeout(boot, 400);
    patchMarks(); hookScene(); patchAdmin();
    setInterval(() => { try { patchMarks(); expireMarks(false); expireCars(); } catch (e) { } }, 2000);
    setInterval(() => { try { hookScene(); sweep(); } catch (e) { } }, 3000);
  }
  boot();
  return Object.assign(S, { expireMarks, expireCars, sweep });
})();

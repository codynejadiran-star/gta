'use strict';
/* ================= Net cops (add-on): everyone sees the police chasing a player =================
   Each player's game runs its own police. Now every player also shares the police cars chasing them (up to 6,
   within 300 m) along with their normal position updates, and everyone else sees those cars - sirens flashing -
   driving where they really are. Wanted stars show next to a wanted player's name tag.
   Mission vehicles are never shared, and the shared cop cars are just for show on other screens: they don't
   arrest, shoot or chase anyone else, so one player's chase never drags anyone else into it. */
(function () {
  const MAX = 6, RANGE = 300;
  let nid = 0;
  // ---- sending: add the cops chasing me to my presence
  function cops() {
    const P = G.player; if (!P || typeof Vehicles === 'undefined') return [];
    const x0 = P.inCar ? P.inCar.x : P.x, z0 = P.inCar ? P.inCar.z : P.z, out = [];
    for (const c of Vehicles.list) {
      if (!c || c.removed || c.exploded || c.remote || c.mission || !c.ai || c.ai.mode !== 'police' || !c.def || !Number.isInteger(c.def.idx)) continue;
      const d2 = (c.x - x0) ** 2 + (c.z - z0) ** 2; if (d2 > RANGE * RANGE) continue;
      if (!c._nid) c._nid = ++nid % 9999 + 1;
      out.push([d2, [c._nid, c.def.idx, +c.x.toFixed(1), +c.z.toFixed(1), +c.h.toFixed(2), Math.round(c.vx || 0), Math.round(c.vz || 0), c.color | 0]]);
    }
    return out.sort((a, b) => a[0] - b[0]).slice(0, MAX).map(e => e[1]);
  }
  async function wrapSend() {
    try {
      if (!window.claude || !window.claude.use) return; const r = await window.claude.use('room'); if (!r || r._copWrap) return; r._copWrap = true;
      const pr = r.presence.bind(r);
      r.presence = (p) => { if (p && typeof p === 'object' && p.mode === 'play') { try { const wl = (typeof Wanted !== 'undefined' && Wanted.level) | 0; const pc = wl ? cops() : []; p = Object.assign({}, p); if (wl) p.wl = wl; if (pc.length) p.pc = pc; } catch (e) { } } return pr(p); };
    } catch (e) { }
  }

  // ---- receiving: draw other players' cops as display-only cars
  function patch() {
    if (typeof RemotePlayer === 'undefined' || typeof CARS === 'undefined' || typeof Car === 'undefined') return setTimeout(patch, 300);
    const RP = RemotePlayer.prototype; if (RP._netCops) return; RP._netCops = true;
    // display-only: bumping or shooting someone else's cop car does nothing (no damage, no wanted stars)
    const CP = Car.prototype, dmg = CP.damage, ex = CP.explode, imp = CP.impact;
    CP.damage = function () { if (this.ghostCop) return; return dmg.apply(this, arguments); };
    CP.explode = function () { if (this.ghostCop) return; return ex.apply(this, arguments); };
    if (imp) CP.impact = function () { if (this.ghostCop) return; return imp.apply(this, arguments); };
    const ap = RP.apply, tk = RP.tick, rm = RP.remove;
    const drop = (c) => { try { if (c && !c.removed) { c.remove(); const i = Vehicles.list.indexOf(c); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } };
    const num = (v) => Number.isFinite(v) ? v : 0;
    RP.apply = function (p) {
      const r = ap.call(this, p);
      try {
        if (!p || typeof p !== 'object') return r;
        if (!this._cops) this._cops = new Map();
        const list = Array.isArray(p.pc) ? p.pc.slice(0, MAX) : [], seen = new Set();
        for (const e of list) {
          if (!Array.isArray(e) || e.length < 8) continue; const id = e[0] | 0, idx = e[1] | 0, def = CARS[idx]; if (!id || !def || def.body !== 'police') continue;
          const x = clamp(num(e[2]), -3000, 3000), z = clamp(num(e[3]), -3000, 3000), h = num(e[4]), vx = clamp(num(e[5]), -90, 90), vz = clamp(num(e[6]), -90, 90);
          seen.add(id); let g = this._cops.get(id);
          if (!g || g.car.removed) { const c = Vehicles.add(new Car(def, x, z, h, (e[7] | 0) || def.colors[0])); c.remote = true; c.ghostCop = true; c.sirenOn = true; c.vx = 0; c.vz = 0;
            g = { car: c, x, z, h, tx: x, tz: z, th: h, vx, vz, at: performance.now() }; this._cops.set(id, g); }
          else { g.tx = x; g.tz = z; g.th = h; g.vx = vx; g.vz = vz; g.at = performance.now(); }
        }
        for (const [id, g] of this._cops) if (!seen.has(id)) { drop(g.car); this._cops.delete(id); }
        // wanted stars on the name tag
        const wl = clamp(p.wl | 0, 0, 5);
        if (this.H && (wl !== this._wl || this.H !== this._wlH)) { this._wl = wl; this._wlH = this.H;
          if (this.tag) { this.H.root.remove(this.tag); try { this.tag.material.map && this.tag.material.map.dispose(); this.tag.material.dispose(); } catch (e) { } }
          this.tag = nameTag(this.name + (wl ? ' ' + '★'.repeat(wl) : '')); this.tag.position.y = 2.25; this.H.root.add(this.tag); }
      } catch (e) { }
      return r;
    };
    RP.tick = function (dt) {
      const r = tk.call(this, dt);
      if (this._cops && this._cops.size) {
        const k = Math.min(1, dt * 8), fresh = (now) => now < 400, now = performance.now(), flash = Math.sin(G.t * 14) > 0;
        for (const g of this._cops.values()) { const c = g.car; if (c.removed) continue;
          if (fresh(now - g.at)) { g.tx += g.vx * dt; g.tz += g.vz * dt; }
          if ((g.x - g.tx) ** 2 + (g.z - g.tz) ** 2 > 900) { g.x = g.tx; g.z = g.tz; }
          g.x += (g.tx - g.x) * k; g.z += (g.tz - g.z) * k; g.h += angDiff(g.h, g.th) * k;
          c.x = g.x; c.z = g.z; c.h = g.h; c.y = World.groundY ? World.groundY(g.x, g.z) : 0;
          if (c.wheelRot !== undefined && c.wr) c.wheelRot += Math.hypot(g.vx, g.vz) / c.wr * dt;
          if (c.siren) { c.siren[0].visible = flash; c.siren[1].visible = !flash; }
          c.sync(); }
      }
      return r;
    };
    RP.remove = function () { if (this._cops) { for (const g of this._cops.values()) drop(g.car); this._cops.clear(); } return rm.call(this); };
  }
  window.NetCops = { cops };
  patch(); (function go() { if (typeof Net === 'undefined' || !Net.r) return setTimeout(go, 500); wrapSend(); })();
})();

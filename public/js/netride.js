'use strict';
/* ================= Net ride (add-on): ride in another player's car =================
   - Walk up to a car another player is driving and press F (or Enter): you hop in as a passenger and ride along.
   - Press F again to hop out beside the car. You're also put out if the driver gets out, the car blows up, the
     driver leaves the game, or a cutscene starts.
   - Everyone sees you inside that car, and the driver gets a message when you hop in or out. Up to 3 passengers. */
const NetRide = (() => {
  const S = { on: false, peer: null };
  const carOf = (peer) => {
    if (!peer || typeof Net === 'undefined') return null;
    if (peer === Net.myPeer) { const c = G.player && G.player.inCar; return c && !c.exploded ? c : null; }
    const rp = Net.remotes.get(peer); return rp && rp.inCar && rp.car && !rp.car.removed && !rp.car.exploded ? rp.car : null;
  };
  const riders = (peer) => { let n = 0; for (const rp of Net.remotes.values()) if (rp._last && rp._last.rd === peer) n++; return n; };
  function seat(c, i) { const side = (i % 2 ? -1 : 1) * c.def.W * 0.22, back = i >= 1 ? -c.def.L * 0.18 : 0; return { x: c.x + Math.cos(c.h) * side + Math.sin(c.h) * back, z: c.z - Math.sin(c.h) * side + Math.cos(c.h) * back }; }

  function start(peer) {
    const rp = Net.remotes.get(peer); if (!rp) return false;
    if (riders(peer) >= 3) { HUD.toast('That car is full'); return false; }
    S.on = true; S.peer = peer; const P = G.player; P.vx = P.vz = P.vy = 0;
    HUD.toast('🚗 Riding with ' + (rp.name || 'a player') + ' — press F to get out');
    return true;
  }
  function stop(quiet) {
    if (!S.on) return; const c = carOf(S.peer), P = G.player; S.on = false; S.peer = null;
    if (P.H) P.H.root.visible = true;
    if (c) { const d = c.def.W / 2 + 1.3, x = c.x + Math.cos(c.h) * d, z = c.z - Math.sin(c.h) * d, r = World.collideCircle(x, z, 0.35, 0, P.col); P.x = r.x; P.z = r.z; }
    P.y = World.groundY ? World.groundY(P.x, P.z) : 0; P.vy = 0; P.grounded = true;
    if (!quiet) HUD.toast('Got out');
  }

  function patch() {
    if (typeof Player === 'undefined' || !Player.updateFoot || !Player.enterNearestCar || typeof RemotePlayer === 'undefined' || typeof Net === 'undefined') return setTimeout(patch, 300);
    if (Player._ride) return; Player._ride = true;
    // F: get out if riding; otherwise hop into a player's car if one is closer than any empty car
    const en = Player.enterNearestCar;
    Player.enterNearestCar = function (instant) {
      if (!instant) {
        if (S.on) { stop(); return; }
        try { const P = G.player; let best = null, bd = 4.5 * 4.5;
          for (const rp of Net.remotes.values()) { const c = rp.inCar && rp.car; if (!c || c.removed || c.exploded) continue; const d = dist2(c.x, c.z, P.x, P.z) - (c.def.W * c.def.L) / 4; if (d < bd) { bd = d; best = rp; } }
          if (best) { const local = Vehicles.nearest(P.x, P.z, 4.5, c => !c.exploded && !c.remote && c.driver !== 'player'), ghost = Vehicles.nearest(P.x, P.z, 4.5, c => c.ghostTraffic);
            const near = (c) => c ? dist2(c.x, c.z, P.x, P.z) : 1e9; if (near(best.car) <= Math.min(near(local), near(ghost)) && start(best.peer)) return; }
        } catch (e) { }
      }
      return en.apply(this, arguments);
    };
    // while riding: sit in the car instead of walking
    const uf = Player.updateFoot;
    Player.updateFoot = function (dt) {
      if (!S.on) return uf.call(this, dt);
      const P = G.player, c = carOf(S.peer);
      if (!c || !P.alive || (typeof Cutscene !== 'undefined' && Cutscene.active) || (typeof Flight !== 'undefined' && Flight.active)) { const quiet = !c; stop(true); if (quiet) HUD.toast('The driver got out'); return uf.call(this, dt); }
      const s = seat(c, 0); P.x = s.x; P.z = s.z; P.y = (c.y || 0) + 0.35; P.h = c.h; P.vx = P.vz = P.vy = 0; P.grounded = true; this.vxm = this.vzm = 0; this.aiming = this.scoped = this.sprinting = false;
      if (P.H) { P.H.root.visible = false; P.H.root.position.set(P.x, P.y, P.z); }
      try { Sound.setEngine(false, 0, 0); } catch (e) { }
    };
    // tell everyone which car I'm in
    (async function wrap() { if (!Net.r || !window.claude) return setTimeout(wrap, 500); try { const r = await window.claude.use('room'); if (!r || r._rdWrap) return; r._rdWrap = true; const pr = r.presence.bind(r);
      r.presence = (o) => { if (o && typeof o === 'object' && o.mode === 'play' && S.on && S.peer) o = Object.assign({}, o, { rd: S.peer }); return pr(o); }; } catch (e) { } })();
    // other players riding: put them in the car, hidden inside
    const RP = RemotePlayer.prototype, tk = RP.tick;
    RP.tick = function (dt) {
      const r = tk.call(this, dt);
      try { const rd = this._last && typeof this._last.rd === 'string' ? this._last.rd : null, c = rd ? carOf(rd) : null;
        if (c && this.H) { let i = 0; for (const q of Net.remotes.values()) { if (q === this) break; if (q._last && q._last.rd === rd) i++; } const s = seat(c, rd === Net.myPeer ? i : i + 1);
          this.x = this.tx = s.x; this.z = this.tz = s.z; this.H.root.position.set(s.x, (c.y || 0) + 0.35, s.z); this.H.root.rotation.y = c.h; this.H.root.visible = false; this._riding = rd; }
        else if (this._riding) { this._riding = null; if (this.H) this.H.root.visible = true; }
        // the driver's view: someone hopped in / out of my car
        const inMine = !!(rd && rd === Net.myPeer); if (inMine !== !!this._inMine) { this._inMine = !!inMine; HUD.toast(inMine ? '🚗 ' + (this.name || 'A player') + ' hopped in your car' : (this.name || 'A player') + ' got out'); }
      } catch (e) { }
      return r;
    };
  }
  patch();
  return Object.assign(S, { start, stop });
})();

'use strict';
/* ================= Net traffic (add-on): everyone sees the same NPC cars =================
   Each game used to invent its own traffic, so two players standing together saw different cars. Now:
   - In each part of the city one player "hosts" the traffic: the player who has been online the longest among
     everyone within ~250 m. Their game drives the NPC cars and parks the parked ones, and shares them.
   - Everyone else nearby stops making their own traffic and sees the host's cars instead - same model, colour,
     position and movement for everybody.
   - A player who wanders off on their own runs their own traffic again; it hands over automatically.
   - You can still steal any car: pressing Enter on a shared car turns it into a real car for you, and it's taken
     out of the host's traffic so nobody sees a double.
   Mission vehicles, players' own cars and police chasing someone are never part of this. */
const NetTraffic = (() => {
  const S = { follower: false, hosts: new Set(), sent: 0, ghosts: 0 };
  const MAX = 26, SHARE_R = 230, FOLLOW_IN = 250, FOLLOW_OUT = 340;
  let tid = 0, saved = null;
  const order = (peer) => { const m = /^p(\d+)/.exec(String(peer || '')); return m ? +m[1] : 1e12; };
  const me = () => { const P = G.player, c = P && P.inCar; return P ? { x: c ? c.x : P.x, z: c ? c.z : P.z } : null; };
  const isNpcCar = (c, P) => c && !c.removed && !c.exploded && !c.remote && !c.mission && !c.owned && !c.ownedEntry && c.driver !== 'player' && c !== P.inCar && !c._touched && (c.ai || c.parked);
  const drop = (c) => { try { if (c && !c.removed) { c.remove(); const i = Vehicles.list.indexOf(c); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } };

  // ---- decide each half-second: am I hosting traffic here, or following someone?
  function decide() {
    const P = G.player; if (!P || typeof Net === 'undefined' || !Net.myPeer || G.mode !== 'play') return;
    if (P.inCar) P.inCar._touched = true;
    const p = me(), mine = order(Net.myPeer), hosts = new Set();
    for (const rp of Net.remotes.values()) { const l = rp._last; if (!l || l.th !== 1 || order(rp.peer) >= mine) continue;
      const d = Math.hypot(rp.x - p.x, rp.z - p.z); if (d < (S.hosts.has(rp.peer) ? FOLLOW_OUT : FOLLOW_IN)) hosts.add(rp.peer); }
    S.hosts = hosts; const follow = hosts.size > 0;
    if (follow) {
      if (!S.follower) { saved = { t: Vehicles.maxTraffic, p: Vehicles.maxParked }; }
      Vehicles.maxTraffic = 0; Vehicles.maxParked = 0;
      for (const c of [...Vehicles.list]) if (isNpcCar(c, P) && !(c.ai && c.ai.mode === 'police' && Wanted.level > 0)) drop(c);   // the host's cars replace mine
    } else if (S.follower) {
      const gp = (typeof Gfx !== 'undefined' && Gfx.p) || null; Vehicles.maxTraffic = gp ? gp.traffic : (saved ? saved.t : 20); Vehicles.maxParked = gp ? gp.parked : (saved ? saved.p : 12);
    }
    S.follower = follow;
  }

  // ---- sending (hosts only): my NPC cars near me
  function share() {
    const P = G.player, p = me(); if (!P || !p || S.follower) return [];
    const out = [];
    for (const c of Vehicles.list) {
      if (!isNpcCar(c, P) || !c.def || !Number.isInteger(c.def.idx)) continue;
      if (c.ai && c.ai.mode === 'police' && Wanted.level > 0) continue;   // chasing cops are shared separately
      const d2 = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d2 > SHARE_R * SHARE_R) continue;
      if (!c._tid) c._tid = (++tid % 99999) + 1;
      out.push([d2, [c._tid, c.def.idx, +c.x.toFixed(1), +c.z.toFixed(1), +c.h.toFixed(2), Math.round(c.vx || 0), Math.round(c.vz || 0), c.color | 0, c.parked ? 1 : 0]]);
    }
    S.sent = out.length;
    return out.sort((a, b) => a[0] - b[0]).slice(0, MAX).map(e => e[1]);
  }
  async function wrapSend() {
    try { const r = await window.claude.use('room'); if (!r || r._tcWrap) return; r._tcWrap = true; const pr = r.presence.bind(r);
      r.presence = (o) => { if (o && typeof o === 'object' && o.mode === 'play') { try { o = Object.assign({}, o); if (!S.follower) { o.th = 1; const tc = share(); if (tc.length) o.tc = tc; } } catch (e) { } } return pr(o); };
    } catch (e) { }
  }

  // ---- receiving: show the host's cars
  function patchRemote() {
    const RP = RemotePlayer.prototype; if (RP._netTraffic) return; RP._netTraffic = true;
    const ap = RP.apply, tk = RP.tick, rm = RP.remove, num = (v) => Number.isFinite(v) ? v : 0;
    RP.apply = function (o) {
      const r = ap.call(this, o);
      try {
        if (!this._tc) this._tc = new Map();
        const use = S.hosts.has(this.peer) && o && Array.isArray(o.tc), list = use ? o.tc.slice(0, MAX) : [], seen = new Set();
        for (const e of list) {
          if (!Array.isArray(e) || e.length < 9) continue; const id = e[0] | 0, def = CARS[e[1] | 0]; if (!id || !def || (this._claimed && this._claimed.has(id))) continue;
          const x = clamp(num(e[2]), -3000, 3000), z = clamp(num(e[3]), -3000, 3000), h = num(e[4]), vx = clamp(num(e[5]), -90, 90), vz = clamp(num(e[6]), -90, 90);
          seen.add(id); let g = this._tc.get(id);
          if (!g || g.car.removed || g.car.def !== def) { if (g) drop(g.car);
            const c = Vehicles.add(new Car(def, x, z, h, (e[7] | 0) || def.colors[0])); c.remote = true; c.ghostCop = true; c.ghostTraffic = true; c.hostPeer = this.peer; c.tid = id; c.vx = 0; c.vz = 0; c.sirenOn = false;
            g = { car: c, x, z, h, tx: x, tz: z, th: h, vx, vz, at: performance.now() }; this._tc.set(id, g); }
          else { g.tx = x; g.tz = z; g.th = h; g.vx = vx; g.vz = vz; g.at = performance.now(); }
        }
        for (const [id, g] of this._tc) if (!seen.has(id)) { drop(g.car); this._tc.delete(id); }
      } catch (e) { }
      return r;
    };
    RP.tick = function (dt) {
      const r = tk.call(this, dt);
      if (this._tc && this._tc.size) { const k = Math.min(1, dt * 8), now = performance.now();
        for (const g of this._tc.values()) { const c = g.car; if (c.removed) continue;
          if (now - g.at < 400) { g.tx += g.vx * dt; g.tz += g.vz * dt; }
          if ((g.x - g.tx) ** 2 + (g.z - g.tz) ** 2 > 900) { g.x = g.tx; g.z = g.tz; }
          g.x += (g.tx - g.x) * k; g.z += (g.tz - g.z) * k; g.h += angDiff(g.h, g.th) * k;
          c.x = g.x; c.z = g.z; c.h = g.h; c.y = World.groundY ? World.groundY(g.x, g.z) : 0;
          if (c.wr) c.wheelRot = (c.wheelRot || 0) + Math.hypot(g.vx, g.vz) / c.wr * dt; c.sync(); }
        S.ghosts = this._tc.size; }
      return r;
    };
    RP.remove = function () { if (this._tc) { for (const g of this._tc.values()) drop(g.car); this._tc.clear(); } return rm.call(this); };
  }

  // ---- stealing a shared car: make it a real car for me, and tell the host to take it out of their traffic
  function patchEnter() {
    const en = Player.enterNearestCar; if (Player._ntEnter) return; Player._ntEnter = true;
    Player.enterNearestCar = function (instant) {
      try {
        if (!instant) { const P = G.player;
          const local = Vehicles.nearest(P.x, P.z, 4.5, c => !c.exploded && !c.remote && c.driver !== 'player');
          const ghost = Vehicles.nearest(P.x, P.z, 4.5, c => c.ghostTraffic && !c.removed);
          if (ghost && (!local || dist2(ghost.x, ghost.z, P.x, P.z) < dist2(local.x, local.z, P.x, P.z))) {
            const rp = Net.remotes.get(ghost.hostPeer); if (rp) { (rp._claimed || (rp._claimed = new Set())).add(ghost.tid); if (rp._tc) rp._tc.delete(ghost.tid); }
            const c = Vehicles.add(new Car(ghost.def, ghost.x, ghost.z, ghost.h, ghost.color)); c.parked = true; c._touched = true;
            drop(ghost); if (Net.r) Net.r.emit('fx', { l: [{ k: 'tk', h: ghost.hostPeer, id: ghost.tid }] }).catch(() => { });
          } }
      } catch (e) { }
      return en.apply(this, arguments);
    };
    // host side: a car someone took leaves my traffic
    const fx = Net.onFx.bind(Net);
    Net.onFx = function (m) {
      try { const l = m && m.data && Array.isArray(m.data.l) ? m.data.l : []; for (const f of l) if (f && f.k === 'tk' && f.h === Net.myPeer) { const id = f.id | 0; const c = Vehicles.list.find(v => v._tid === id && !v.remote); if (c && c.driver !== 'player') drop(c); } } catch (e) { }
      return fx(m);
    };
  }

  function boot() {
    if (typeof RemotePlayer === 'undefined' || typeof Net === 'undefined' || typeof Player === 'undefined' || typeof Car === 'undefined' || !Player.enterNearestCar) return setTimeout(boot, 300);
    patchRemote(); patchEnter(); setInterval(() => { try { decide(); } catch (e) { } }, 500);
    (function go() { if (!Net.r || !window.claude) return setTimeout(go, 500); wrapSend(); })();
  }
  boot();
  return Object.assign(S, { decide, share });
})();

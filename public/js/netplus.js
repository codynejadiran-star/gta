'use strict';
/* ================= Multiplayer fixes (add-on) =================
   1) Other players used to be pinned inside the original city (±700 m, 400 m up): anyone at the runway, in the
      mountains or flying showed up in the wrong place. Their real position is now used (within sane limits).
   2) The Aurelian Stratos in flight: your attitude (pitch/roll), wing sweep, throttle and afterburner ride along with
      your normal position updates, so other players see it bank, sweep its wings and light the burners.
   3) Defensive: bad or missing fields from other clients are ignored.
   4) Hits, explosions and kill messages are only accepted from players who are in the city (and hits only from nearby). */
const NetPlus = {
  hooked: false,
  wrapPresence() {
    if (typeof Net === 'undefined' || !Net.r || Net.r._npWrapped || typeof Net.r.presence !== 'function') return; const r = Net.r, orig = r.presence.bind(r);
    r.presence = function (pres) { try { const P = G.player, c = P && P.inCar; if (pres && c && c.def && c.def.jet && typeof JetCar !== 'undefined') { const s = JetCar.state(c);
          pres.jw = +(s.k || 0).toFixed(2); pres.ja = s.air ? 1 : 0; pres.jt = +((s.thr || 0)).toFixed(2); pres.jb = (Input.down('Space') && s.air) ? 1 : 0;
          if (s.air && s.q) pres.jq = [+s.q.x.toFixed(3), +s.q.y.toFixed(3), +s.q.z.toFixed(3), +s.q.w.toFixed(3)];
          pres.y = +((s.air ? c.y : c.y) || 0).toFixed(2); } } catch (e) { } return orig(pres); };
    r._npWrapped = true;
  },
  install() {
    if (this.hooked || typeof RemotePlayer === 'undefined') return; this.hooked = true; const RP = RemotePlayer.prototype;
    const ap = RP.apply; RP.apply = function (p) { ap.apply(this, arguments);
      try { if (!p || typeof p !== 'object') return; const ok = (v, lim) => Number.isFinite(v) && Math.abs(v) < lim;
        if (ok(p.x, 15000)) this.tx = p.x; if (ok(p.z, 15000)) this.tz = p.z; if (Number.isFinite(p.y) && p.y > -50 && p.y < 12000) this.ty = p.y;   // the real position, not the old city box
        this.jet = { w: Number.isFinite(p.jw) ? clamp(p.jw, 0, 1) : 0, air: p.ja === 1, thr: Number.isFinite(p.jt) ? clamp(p.jt, 0, 1) : 0, ab: p.jb === 1, q: Array.isArray(p.jq) && p.jq.length === 4 && p.jq.every(Number.isFinite) ? p.jq : null };
      } catch (e) { } };
    const tk = RP.tick; RP.tick = function (dt) { tk.apply(this, arguments);
      try { const c = this.car, j = this.jet; if (!c || !c.def || !c.def.jet || !j || !c.mesh) return; const J = c.body && c.body.userData && c.body.userData.jet; if (!J) return;
        this._jk = lerp(this._jk || 0, j.air ? 1 : j.w, Math.min(1, dt * 3)); JetCar.pose(J, this._jk);
        if (j.air && j.q) { const T = THREE; this._jq = this._jq || new T.Quaternion(); const tq = new T.Quaternion(j.q[0], j.q[1], j.q[2], j.q[3]).normalize(); if (!this._jqSet) { this._jq.copy(tq); this._jqSet = true; } else this._jq.slerp(tq, Math.min(1, dt * 8)); c.mesh.quaternion.copy(this._jq); c.mesh.position.set(this.x, this.y, this.z); }
        else this._jqSet = false;
        for (const bn of J.burners || []) JetCar.burn(bn, j.air ? j.thr : 0, j.ab, dt);
        if (J.shadow) J.shadow.visible = !j.air; if (J.under && J.under.m) J.under.m.opacity = j.air ? 0 : 0.6;
      } catch (e) { } };
  },
  // 4) public play: hits, explosions and kill credits only count from players who are actually in the city
  guard() {
    if (this.guarded || typeof Net === 'undefined' || !Net.onHit) return; this.guarded = true;
    const known = (m) => !!(m && Net.remotes && Net.remotes.has(m.peer));
    const near = (m, lim) => { const rp = Net.remotes.get(m.peer), P = G.player; return !rp || !P || dist2(rp.x, rp.z, P.x, P.z) < lim * lim; };
    const oh = Net.onHit; Net.onHit = function (m) { if (!known(m) || !near(m, 600)) return; return oh.apply(this, arguments); };
    const of = Net.onFx; Net.onFx = function (m) { if (!known(m)) return; return of.apply(this, arguments); };
    const ok = Net.onKill; Net.onKill = function (m) { if (!m || (!m.sameTab && !known(m))) return; return ok.apply(this, arguments); };
  },
  // 5) privacy for public play: the phone's video channel credit shows the player's own character name (or nothing), never a real name
  privacy() {
    if (this.privDone || typeof Phone === 'undefined' || !Phone.frame) return; this.privDone = true;
    const N = ['L', 'a', 'c', 'h', 'i', 'e'].join(''), esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const me = () => { try { return String((typeof Player !== 'undefined' && (Player.alias || (Player.pub && Player.pub()))) || '').slice(0, 18); } catch (e) { return ''; } };
    const fix = (t, html) => { if (typeof t !== 'string' || t.indexOf(N) < 0) return t; const a = html ? esc(me()) : me();
      return t.replace(new RegExp(N + ' and Rylan are on it\\.?', 'g'), a ? a + ' is on it.' : '').replace(new RegExp(N + ' (&amp;|&|and) Rylan', 'g'), a).replace(new RegExp('\\b' + N + '\\b', 'g'), a); };
    const fr = Phone.frame; Phone.frame = function () { return fix(fr.apply(this, arguments), true); };
    if (Phone.playVideo) { const pv = Phone.playVideo; Phone.playVideo = function () { const r = pv.apply(this, arguments); try { const cv = document.getElementById('ctCanvas'), g = cv && cv.getContext('2d'); if (g && !g._hhPriv) { const ft = g.fillText.bind(g); g.fillText = (t, x, y, w) => w === undefined ? ft(fix(t, false), x, y) : ft(fix(t, false), x, y, w); g._hhPriv = true; } } catch (e) { } return r; }; }
  },
  frame() { try { this.install(); this.wrapPresence(); this.guard(); this.privacy(); } catch (e) { } }
};
(function () {
  const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { NetPlus.frame(); } catch (e) { } return r; }; };
  hook(); try { NetPlus.install(); } catch (e) { }
})();

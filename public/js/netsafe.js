'use strict';
/* ================= Net safe (add-on): other players can't wreck your missions =================
   - Another player's explosions (grenades, rockets, car blasts, Phonk) still throw your car and hurt you, but they
     can't kill or damage the people and vehicles in YOUR mission, so nobody can fail your mission for you.
   - While you're watching a cutscene you can't be shot or blown up by other players. */
(function () {
  let remoteBoom = 0;
  const inCut = () => { try { return typeof Cutscene !== 'undefined' && Cutscene.active; } catch (e) { return false; } };
  function patch() {
    if (typeof Combat === 'undefined' || typeof Ped === 'undefined' || typeof Car === 'undefined' || typeof Net === 'undefined') return setTimeout(patch, 300);
    if (Combat._netSafe) return; Combat._netSafe = true;
    const ex = Combat.explode.bind(Combat);
    Combat.explode = function (x, y, z, R, dmg, src, ignoreCar, remote) { if (remote) remoteBoom++; try { return ex(x, y, z, R, dmg, src, ignoreCar, remote); } finally { if (remote) remoteBoom--; } };
    const guard = (proto, name) => { const f = proto[name]; if (typeof f !== 'function') return; proto[name] = function () { if (remoteBoom > 0 && this.mission) return; return f.apply(this, arguments); }; };
    guard(Ped.prototype, 'hit'); guard(Ped.prototype, 'die'); guard(Ped.prototype, 'knockdown'); guard(Car.prototype, 'damage'); guard(Car.prototype, 'popTyre');
    // no PvP during cutscenes
    const oh = Net.onHit.bind(Net); Net.onHit = function (m) { if (inCut()) return; return oh(m); };
    if (typeof PhonkSuit !== 'undefined' && PhonkSuit.novaRemote) { const nv = PhonkSuit.novaRemote.bind(PhonkSuit); PhonkSuit.novaRemote = function (o, R) { if (inCut()) { try { this.novaFx(o[0], o[1], o[2], R); } catch (e) { } return; } return nv(o, R); }; }
    const fx = Net.onFx.bind(Net); Net.onFx = function (m) { if (inCut() && m && m.data && Array.isArray(m.data.l)) m = Object.assign({}, m, { data: Object.assign({}, m.data, { l: m.data.l.filter(f => f && f.k !== 'b') }) }); return fx(m); };
  }
  patch();
})();

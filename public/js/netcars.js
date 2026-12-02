'use strict';
/* ================= Net cars (add-on): other players' cars stay where they leave them =================
   Before, the moment another player got out of a car it vanished for everyone else. Now it stays parked right
   where they left it (lights, colour and all). If they get back in the same car it's reused, so it doesn't
   duplicate. Each player leaves at most two parked cars around (the oldest is tidied away), and their cars go
   when they leave the city. */
(function () {
  const MAX_PARKED = 2;
  function patch() {
    if (typeof RemotePlayer === 'undefined' || typeof CARS === 'undefined') return setTimeout(patch, 300);
    const P = RemotePlayer.prototype; if (P._netCars) return; P._netCars = true;
    const ap = P.apply, rm = P.remove;
    const drop = (c) => { try { if (c && !c.removed) { c.remove(); const i = Vehicles.list.indexOf(c); if (i >= 0) Vehicles.list.splice(i, 1); } } catch (e) { } };
    P.apply = function (p) {
      if (p && typeof p === 'object') {
        const idx = Number.isInteger(p.car) && CARS[p.car] ? p.car : -1;
        if (!this._parked) this._parked = [];
        this._parked = this._parked.filter(c => c && !c.removed && !c.exploded);
        // got out: park the car instead of deleting it
        if (idx < 0 && this.car && !this.first) {
          const c = this.car; this.car = null; this.inCar = false;
          c.vx = 0; c.vz = 0; c.w = 0; c.sirenOn = false; c.remoteOwner = null; c.parkedBy = this.name;
          this._parked.push(c); while (this._parked.length > MAX_PARKED) drop(this._parked.shift());
        }
        // got back in one of their parked cars: reuse it
        if (idx >= 0 && !this.car) {
          const want = +p.cc || 0, i = this._parked.findIndex(c => c.def && c.def.idx === idx && c.color === want);
          if (i >= 0) { const c = this._parked.splice(i, 1)[0]; c.remoteOwner = this; c.parkedBy = null; this.car = c; }
        }
      }
      return ap.call(this, p);
    };
    P.remove = function () { if (this._parked) { this._parked.forEach(drop); this._parked = []; } return rm.call(this); };
  }
  patch();
})();

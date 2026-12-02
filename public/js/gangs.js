'use strict';
/* ================= Kingsway street gangs: they hang out on their corners — mess with them and they shoot back ================= */
const GANGS = {
  kings: { name: 'Kingsway Kings', color: '#6a1b9a', alt: '#f1c40f', blip: '#b06ad8' },
  lions: { name: 'Eastgate Lions', color: '#d35400', alt: '#1c1c1c', blip: '#ff9f43' }
};
const GANG_LINES = {
  warn: ['Yo, back up off me.', 'You lost? Keep walking.', 'Put that away before you get hurt.', 'Wrong street, friend.', 'Nah. Not here. Move.'],
  fight: ['You picked the wrong block!', 'Light \'em up!', 'This is our street!', 'Get that fool!', 'You just made a big mistake!'],
  calm: ['Sup.', 'Nice wheels.', 'Kingsway, baby.', 'Stay out of trouble.', 'Russel\'s chips are fire, not gonna lie.']
};
// people who live in Kingsway: a mostly Black neighbourhood, like a lot of real east-side neighbourhoods, but everybody's here — and most of them are just living their lives
function hoodLook(rng = Math.random) {
  const L = randomLook(rng); L.skin = rng() < 0.7 ? 3 + Math.floor(rng() * 3) : Math.floor(rng() * 3);
  if (rng() < 0.3) L.hair = 6;   // afro
  return L;
}
function gangLook(g, rng = Math.random) {
  const G0 = GANGS[g], L = hoodLook(rng);
  L.top = [2, 2, 0, 4, 1][Math.floor(rng() * 5)]; L.topColor = rng() < 0.75 ? G0.color : G0.alt; L.pants = pick(['#1c1c1c', '#2c3e50', '#3b3b3b', '#1b2a4a']); L.shoes = pick(['#f4f4f4', '#111', G0.alt]);
  L.hat = rng() < 0.55 ? 1 : 0; L.hatColor = G0.color; L.extra = rng() < 0.2 ? 1 : 0; L.bag = 0; L.watch = rng() < 0.5; L.specs = false;
  return L;
}
const Gangs = {
  t: 0, warnT: 0, crews: [],
  turf(x, z) { const b = World.blockAt(x, z); if (!b || b.zone !== 'hood') return null; return b.bj < 8 ? 'lions' : 'kings'; },
  inHood(x, z) { return x > nodeC(CITY.N) - 30 && x < CITY.XE + 10 && Math.abs(z) < CITY.edge; },
  members() { return Peds.list.filter(p => p.gang && p.alive); },
  update(dt) {
    if (!World.hoodSpots || G.mode !== 'play') return; this.t -= dt; this.warnT -= dt;
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    // keep a few crews hanging out on corners near you while you're in or near Kingsway
    if (this.t <= 0) { this.t = 1.5;
      this.crews = this.crews.filter(c => c.members.some(m => m.alive && !m.removed));
      if (this.inHood(px, pz) && this.crews.length < 4 && !Cutscene.active) {
        const spots = World.hoodSpots.filter(s => { const d = Math.hypot(s.x - px, s.z - pz); return d > 45 && d < 140 && !this.crews.some(c => c.spot === s); });
        if (spots.length) this.spawnCrew(pick(spots));
      }
    }
    // standing right up on a crew with a gun out gets you warned, then shot
    if (!P.inCar && P.alive && Player.cur && Player.cur !== 'fists' && !Cutscene.active) {
      let near = null; for (const p of Peds.list) if (p.gang && p.alive && !p.hostile && dist2(p.x, p.z, px, pz) < 5 * 5) { near = p; break; }
      if (near) { this.armedT = (this.armedT || 0) + dt; if (this.armedT > 2 && !this.warned) { this.warned = true; HUD.subtitle(GANGS[near.gang].name, pick(GANG_LINES.warn), 3); }
        if (this.armedT > 7) this.provoke(near.gang, near.x, near.z, true); }
      else { this.armedT = 0; this.warned = false; }
    } else { this.armedT = 0; this.warned = false; }
    // a friendly nod now and then when you walk past without trouble
    if (this.warnT <= 0 && !P.inCar) { this.warnT = 9; for (const p of Peds.list) if (p.gang && p.alive && !p.hostile && dist2(p.x, p.z, px, pz) < 4 * 4 && (!Player.cur || Player.cur === 'fists')) { HUD.subtitle(GANGS[p.gang].name, pick(GANG_LINES.calm), 2.5); break; } }
  },
  spawnCrew(spot) {
    const g = this.turf(spot.x, spot.z) || 'kings', n = 3 + Math.floor(Math.random() * 3), crew = { spot, gang: g, members: [] };
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + Math.random() * 0.5, r = 1.6 + Math.random() * 1.6, x = spot.x + Math.cos(a) * r, z = spot.z + Math.sin(a) * r;
      if (World.collideCircle(x, z, 0.4, 0).hit) continue;
      const weapon = pick(['pistol', 'pistol', 'smg', 'smg', 'bat', 'shotgun', 'ak']);
      const p = Peds.add(new Ped({ type: 'gang', look: gangLook(g), weapon, x, z, h: Math.atan2(spot.x - x, spot.z - z), state: 'guard', hostile: false, aggroR: 55, acc: 0.24, hp: 130 }));
      p.gang = g; p.crew = crew; crew.members.push(p);
    }
    if (crew.members.length) this.crews.push(crew);
  },
  // the whole crew — and anyone else from that gang nearby — turns on you
  provoke(g, x, z, quiet) {
    let any = false;
    for (const p of Peds.list) if (p.gang === g && p.alive && !p.hostile && dist2(p.x, p.z, x, z) < 60 * 60) { p.hostile = true; p.state = 'attack'; p.aggroR = 90; any = true; }
    if (any) HUD.subtitle(GANGS[g].name, pick(GANG_LINES.fight), 3);
    if (any && G.t - (this._banner || -99) > 30) { this._banner = G.t; HUD.toast('The ' + GANGS[g].name + ' are after you'); }
  }
};
// hooks: hurting, killing, shooting near or jacking a gang member's car all count as messing with them
(function () {
  const hit = Ped.prototype.hit;
  Ped.prototype.hit = function (dmg, sx, sz, src, opt) { const r = hit.apply(this, arguments); if (this.gang && (src === 'player' || src === G.player)) Gangs.provoke(this.gang, this.x, this.z); return r; };
  const knock = Ped.prototype.knockdown;
  Ped.prototype.knockdown = function () { const r = knock.apply(this, arguments); const P = G.player; if (this.gang && this.alive && P.inCar && dist2(this.x, this.z, P.inCar.x, P.inCar.z) < 64) Gangs.provoke(this.gang, this.x, this.z); return r; };
  const crime = Wanted.crime.bind(Wanted);
  Wanted.crime = function (type, x, z) {
    if ((type === 'gunfire' || type === 'carjack' || type === 'killCiv') && typeof x === 'number') { for (const p of Peds.list) if (p.gang && p.alive && !p.hostile && dist2(p.x, p.z, x, z) < (type === 'gunfire' ? 28 : 20) ** 2) { Gangs.provoke(p.gang, x, z); break; } }
    return crime(type, x, z);
  };
})();

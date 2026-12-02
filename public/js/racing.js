'use strict';
/* ================= Halcyon Racing Club: sign up for street races in your own saved cars ================= */
const RACES = [
  { id: 'sprint', name: 'Downtown Sprint', desc: 'Short and twisty through the towers.', legs: 8, fee: 1000, rivals: 3, start: [7, 6] },
  { id: 'harbour', name: 'Harbourside Run', desc: 'Long straights along the southern streets.', legs: 10, fee: 2500, rivals: 4, start: [5, 14] },
  { id: 'docks', name: 'Ironside Docks Circuit', desc: 'Industrial corners and container alleys.', legs: 12, fee: 5000, rivals: 4, start: [13, 6] },
  { id: 'grand', name: 'Port Halcyon Grand Tour', desc: 'Across the whole city. Bring your fastest car.', legs: 16, fee: 15000, rivals: 5, start: [3, 3] }
];
const RIVAL_NAMES = ['Dash Montoya', 'Kiki Sato', 'Marlon Breeze', 'Vera Volt', '"Turbo" Tim', 'Nadia Quick', 'Rex Ramsay', 'Lola Lightfoot'];

const Racing = {
  active: null,
  /* ---------- the club menu ---------- */
  open() {
    if (Missions.active || (typeof Heist !== 'undefined' && Heist.live) || (typeof Oddballs !== 'undefined' && Oddballs.active)) { HUD.toast('Finish what you\'re doing first.'); return; }
    const cars = Player.ownedCars.map((o, i) => ({ o, i })).filter(x => CAR[x.o.id] && !x.o.out);
    this.sel = this.sel || { race: RACES[0].id, car: cars[0] ? cars[0].i : -1 };
    if (!cars.some(x => x.i === this.sel.car)) this.sel.car = cars[0] ? cars[0].i : -1;
    const R = RACES.find(r => r.id === this.sel.race);
    const best = Activities.best.races || {};
    HUD.modal('HALCYON RACING CLUB', `<div class="rc">
      <p class="rc-q">“Sign up, pick your ride, win the purse. No police — we\\'ve got an arrangement.” — the Club Steward</p>
      <h4>CHOOSE A RACE</h4><div class="rc-grid">${RACES.map(r => `<button class="rc-card ${r.id === this.sel.race ? 'on' : ''}" data-race="${r.id}"><b>${r.name}</b><small>${r.desc}</small><span>${r.legs} checkpoints · ${r.rivals} rivals · entry ${fmtMoney(r.fee)}</span><span class="pz">1st ${fmtMoney(r.fee * 6)} · 2nd ${fmtMoney(r.fee * 2)} · 3rd ${fmtMoney(r.fee)}</span>${best[r.id] ? `<em>Best: ${best[r.id].toFixed(1)}s</em>` : ''}</button>`).join('')}</div>
      <h4>CHOOSE YOUR CAR <small>(from your garages)</small></h4>${cars.length ? `<div class="rc-cars">${cars.map(({ o, i }) => `<button class="rc-car ${i === this.sel.car ? 'on' : ''}" data-car="${i}"><i style="background:#${(o.color >>> 0).toString(16).padStart(6, '0')}"></i>${CAR[o.id].name}<small>${Math.round(CAR[o.id].vmax * 3.6)} km/h</small></button>`).join('')}</div>` : '<p class="muted">You have no cars in your garages. Buy one at Halcyon Motors, or store one at a property you own.</p>'}
      <button class="hb-go" data-go="1" ${cars.length && Player.cash >= R.fee ? '' : 'disabled'}>${Player.cash < R.fee ? 'Not enough cash for the entry fee' : 'ENTER RACE · ' + fmtMoney(R.fee)}</button></div>`);
    const body = $('modalBody');
    body.querySelectorAll('[data-race]').forEach(b => b.onclick = () => { this.sel.race = b.dataset.race; this.open(); });
    body.querySelectorAll('[data-car]').forEach(b => b.onclick = () => { this.sel.car = +b.dataset.car; this.open(); });
    const go = body.querySelector('[data-go]'); if (go) go.onclick = () => { HUD.closeModal(); this.start(RACES.find(r => r.id === this.sel.race), Player.ownedCars[this.sel.car]); };
  },
  /* ---------- route along the street grid ---------- */
  route(R) {
    const r = mulberry32(R.id.length * 97 + R.legs), N = CITY.N; let i = R.start[0], j = R.start[1], dir = [1, 0]; const nodes = [[i, j]];
    while (nodes.length < R.legs + 1) {
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => !(d[0] === -dir[0] && d[1] === -dir[1]));
      const d = r() < 0.45 ? dir : opts[Math.floor(r() * opts.length)]; const len = 1 + Math.floor(r() * 3);
      const ni = clamp(i + d[0] * len, 1, N - 1), nj = clamp(j + d[1] * len, 1, N - 1); if (ni === i && nj === j) { dir = opts[Math.floor(r() * opts.length)]; continue; }
      i = ni; j = nj; dir = d; if (nodes.some(n => n[0] === i && n[1] === j)) continue; nodes.push([i, j]);
    }
    return nodes.map(([a, b]) => ({ x: nodeC(a), z: nodeC(b) }));
  },
  start(R, own) {
    if (!own || !R) return; Player.addCash(-R.fee);
    const pts = this.route(R), P = G.player, h0 = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z), fx = Math.sin(h0), fz = Math.cos(h0), rx = Math.cos(h0), rz = -Math.sin(h0);
    if (P.inCar) Player.exitCar(true);
    const f = $('fade'); f.classList.add('on');
    setTimeout(() => {
      const A = this.active = { R, pts, t: -4, cars: [], marks: [], cp: 1, done: false, own, out: 0 };
      const grid = (k) => { const row = Math.floor(k / 2), col = k % 2 ? 1 : -1; return { x: pts[0].x + fx * (8 - row * 9) + rx * col * 3.2, z: pts[0].z + fz * (8 - row * 9) + rz * col * 3.2 }; };
      // your car (a copy of the one in your garage — the original stays safe)
      const g0 = grid(0), c = A.car = Vehicles.add(new Car(own.id, g0.x, g0.z, h0, own.color)); c.mission = true; c.raceCar = true;
      P.x = c.x; P.z = c.z; Player.enterCarInstant ? Player.enterCarInstant(c) : (c.driver = 'player', P.inCar = c, c.buildInterior && c.buildInterior(), c.setBust(Player.look), P.H.root.visible = false);
      // rivals: similar class to your car, a mix of skill
      const pool = CARS.filter(d => !d.noBuy && !d.hover && !d.glider && d.body !== 'bus' && d.body !== 'truck' && Math.abs(d.vmax - CAR[own.id].vmax) < 18);
      for (let k = 1; k <= R.rivals; k++) { const g = grid(k), d = pool.length ? pool[(k * 7 + R.legs) % pool.length] : CAR[own.id];
        const rc = Vehicles.add(new Car(d.id, g.x, g.z, h0)); rc.mission = true; rc.kinematic = true; rc.driver = 'npc'; rc.driverLook = randomLook(); rc.setBust(rc.driverLook);
        rc.race = { name: RIVAL_NAMES[(k + R.legs) % RIVAL_NAMES.length], s: 0, seg: 0, v: 0, skill: 0.84 + ((k * 37) % 13) / 100, off: (k % 2 ? 1 : -1) * 2.2, cp: 1, fin: 0 };
        rc.race.px = g.x; rc.race.pz = g.z; A.cars.push(rc); }
      A.mk = Markers.add(pts[1].x, pts[1].z, 0xffd34d, { r: 6, arrow: true });
      Wanted.clear(); HUD.banner(R.name, 'Get ready…', '#ffd34d'); f.classList.remove('on');
    }, 800);
  },
  /* ---------- AI racers follow the route on the road ---------- */
  driveRival(A, rc, dt) {
    const R = rc.race; if (R.fin) { rc.vx *= 0.95; rc.vz *= 0.95; rc.x += rc.vx * dt; rc.z += rc.vz * dt; rc.sync(); return; }
    const pts = A.pts, a = R.seg === 0 ? { x: R.px, z: R.pz } : pts[R.seg], b = pts[R.seg + 1]; if (!b) { R.fin = A.t; return; }
    const segL = Math.hypot(b.x - a.x, b.z - a.z) || 1, left = segL - R.s;
    const nextB = pts[R.seg + 2]; const turn = nextB ? Math.abs(angDiff(Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(nextB.x - b.x, nextB.z - b.z))) : 0;
    const vTop = rc.def.vmax * 0.78 * R.skill, vCorner = turn > 0.3 ? 17 + (1 - turn / Math.PI) * 10 : vTop, brakeD = Math.max(0, (R.v * R.v - vCorner * vCorner) / 14);
    let want = left < brakeD + 6 ? vCorner : vTop;
    const lead = this.progress(rc) - this.progress(A.car); if (lead > 120) want *= 0.88; else if (lead < -150) want *= 1.08;   // a little rubber band keeps races close
    R.v = R.v < want ? Math.min(want, R.v + rc.def.power / rc.def.mass * 0.9 * dt) : Math.max(want, R.v - 14 * dt);
    R.s += R.v * dt; if (R.s >= segL) { R.s -= segL; R.seg++; R.cp = R.seg + 1; R.px = undefined; if (R.seg >= pts.length - 1) { R.fin = A.t; return; } }
    const a2 = R.seg === 0 ? a : pts[R.seg], b2 = pts[R.seg + 1] || b, L2 = Math.hypot(b2.x - a2.x, b2.z - a2.z) || 1, ux = (b2.x - a2.x) / L2, uz = (b2.z - a2.z) / L2, t = Math.min(R.s, L2);
    const tx = a2.x + ux * t + uz * R.off, tz = a2.z + uz * t - ux * R.off, hh = Math.atan2(ux, uz);
    rc.vx = (tx - rc.x) / Math.max(dt, 0.001); rc.vz = (tz - rc.z) / Math.max(dt, 0.001); rc.x = tx; rc.z = tz; rc.y = World.groundY(tx, tz);
    rc.h += angDiff(rc.h, hh) * Math.min(1, dt * 6); rc.wheelRot = (rc.wheelRot || 0) + R.v * dt / (rc.wr || 0.34); rc.sync();
  },
  progress(c) { if (!c) return 0; const A = this.active, pts = A.pts; if (c.race) { const R = c.race; return R.fin ? 1e6 - R.fin : R.seg * 1000 + R.s; }
    const i = A.cp; const prev = pts[i - 1], nx = pts[i]; if (!nx) return 1e6 - (A.fin || 0); return (i - 1) * 1000 + Math.max(0, Math.hypot(nx.x - prev.x, nx.z - prev.z) - Math.hypot(nx.x - c.x, nx.z - c.z)); },
  update(dt) {
    if (this.leftover && G.player.inCar !== this.leftover) { this.leftover.remove(); this.leftover = null; }
    const A = this.active; if (!A || !A.car) return; const P = G.player, c = A.car;
    A.t += dt;
    if (A.t < 0) { c.vx = c.vz = 0; c.throttle = 0; const n = Math.ceil(-A.t); if (n !== A.lastN) { A.lastN = n; if (n <= 3) { HUD.banner(String(n), '', '#ffd34d'); Sound.tone(660, 0.15, 0.1, 'square'); } } A.cars.forEach(rc => rc.sync()); return; }
    if (!A.go) { A.go = true; HUD.banner('GO!', A.R.name, '#2ecc71'); Sound.tone(1320, 0.3, 0.12, 'square'); }
    Wanted.clear();
    A.cars.forEach(rc => this.driveRival(A, rc, dt));
    if (!A.done) {
      if (c.exploded || c.removed) return this.finish(false, 'Your car was wrecked.');
      if (P.inCar !== c) { A.out += dt; if (A.out > 8) return this.finish(false, 'You left your car.'); if (G.frame % 60 === 0) HUD.toast('Get back in your car! ' + Math.ceil(8 - A.out) + 's'); } else A.out = 0;
      const nx = A.pts[A.cp]; if (nx && Math.hypot(c.x - nx.x, c.z - nx.z) < 14) { A.cp++; Sound.cash(); Markers.remove(A.mk); A.mk = null;
        if (A.cp >= A.pts.length) { A.done = true; A.fin = A.t; this.result(); return; }
        const n2 = A.pts[A.cp]; A.mk = Markers.add(n2.x, n2.z, A.cp === A.pts.length - 1 ? 0xffffff : 0xffd34d, { r: 6, arrow: true, label: A.cp === A.pts.length - 1 ? 'FINISH' : '' }); }
      const order = [c, ...A.cars].sort((a, b) => this.progress(b) - this.progress(a)); A.pos = order.indexOf(c) + 1;
      HUD.objective(`<b>${A.R.name}</b> · POSITION <b>${A.pos} / ${A.cars.length + 1}</b> · CHECKPOINT <b>${A.cp - 1} / ${A.pts.length - 1}</b> · ${A.t.toFixed(1)}s`);
    }
  },
  blips() { const A = this.active; if (!A) return []; const out = []; const nx = A.pts[A.cp]; if (nx) out.push({ x: nx.x, z: nx.z, color: '#ffd34d', label: String(A.cp), size: 7 }); const n2 = A.pts[A.cp + 1]; if (n2) out.push({ x: n2.x, z: n2.z, color: '#9a8a4d', label: '', size: 4, near: true });
    A.cars.forEach(rc => out.push({ x: rc.x, z: rc.z, color: '#e74c3c', label: '', size: 4, near: true })); return out; },
  result() {
    const A = this.active, R = A.R, pos = A.pos, prize = pos === 1 ? R.fee * 6 : pos === 2 ? R.fee * 2 : pos === 3 ? R.fee : 0;
    HUD.objective(null); if (prize) Player.addCash(prize); Activities.addXP(pos === 1 ? 400 : pos <= 3 ? 150 : 50, 'race');
    const B = Activities.best.races = Activities.best.races || {}; const pb = !B[R.id] || A.fin < B[R.id]; if (pb) B[R.id] = +A.fin.toFixed(1); Save.dirty = true;
    const ord = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
    HUD.banner(pos === 1 ? 'YOU WIN!' : ord[pos - 1] + ' PLACE', (prize ? '+' + fmtMoney(prize) : 'No prize this time') + ' · ' + A.fin.toFixed(1) + 's' + (pb ? ' · personal best!' : ''), pos === 1 ? '#ffd34d' : '#bbb');
    if (pos === 1) setTimeout(() => HUD.subtitle('Russel (text)', pick(['You won a race? In MY city? Lekker, gass!', 'First place! Brother Amen says pride comes before a fall. I say pride comes before chips.', 'Winner winner, chips for dinner.']), 6), 3000);
    setTimeout(() => this.cleanup(), 6000);
  },
  finish(ok, why) { if (!this.active) return; HUD.objective(null); HUD.banner('RACE OVER', why || '', '#ff6b6b'); this.cleanup(); },
  cleanup() {
    const A = this.active; if (!A) return; this.active = null; if (A.mk) Markers.remove(A.mk);
    A.cars.forEach(rc => { rc.kinematic = false; rc.mission = false; rc.remove(); });
    const c = A.car; if (c) { c.mission = false; const P = G.player; if (P.inCar === c) setTimeout(() => { if (P.inCar === c) HUD.toast('Race car returned to the club when you leave it — your own car is safe in the garage.'); }, 400); c.raceCar = 'done'; this.leftover = c; }
  }
};

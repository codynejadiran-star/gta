'use strict';
/* ================= Crew heist: The Halcyon Central Job ================= */
const CREW = {
  driver: [
    { id: 'skid', name: '"Skid" Malone', cut: 0.08, desc: 'Cheap. Mostly drives forwards.', drop: 0 },
    { id: 'tash', name: 'Tash Reyes', cut: 0.12, desc: 'Knows the back roads. Drops 1 star when you reach the car.', drop: 1 },
    { id: 'wendell', name: '"Two-Wheel" Wendell', cut: 0.18, desc: 'Legend. Drops 2 stars and the cops lose you faster.', drop: 2 } ],
  hacker: [
    { id: 'gordo', name: 'Gordo', cut: 0.06, desc: 'Learned hacking from a library book. Small window.', zone: 0.1, rounds: 3 },
    { id: 'priya', name: 'Priya Venkat', cut: 0.10, desc: 'Professional. Wider window.', zone: 0.17, rounds: 3 },
    { id: 'null', name: '"Null"', cut: 0.15, desc: 'Never shows their face. Huge window, only 2 locks.', zone: 0.26, rounds: 2 } ],
  gunman: [
    { id: 'vinnie', name: 'Big Vinnie', cut: 0.07, desc: 'Enthusiastic. Not accurate.', hp: 140, dmg: 14, rate: 0.9, acc: 0.45 },
    { id: 'holt', name: 'Sergeant Holt', cut: 0.12, desc: 'Ex-Halcyon Guard. Solid.', hp: 220, dmg: 20, rate: 0.6, acc: 0.65 },
    { id: 'accountant', name: '"The Accountant"', cut: 0.18, desc: 'Polite, precise, terrifying. Wears a bow tie.', hp: 320, dmg: 30, rate: 0.45, acc: 0.85 } ]
};
const HEIST_TAKE = 650000;

const Heist = {
  st: { crew: { driver: null, hacker: null, gunman: null }, scout: false, wheels: false, done: 0 },
  live: null,
  save() { return JSON.parse(JSON.stringify(this.st)); },
  load(d) { if (d && typeof d === 'object') { this.st = Object.assign({ crew: {}, scout: false, wheels: false, done: 0 }, d); this.st.crew = Object.assign({ driver: null, hacker: null, gunman: null }, d.crew || {}); } },
  bankSpot() { return this._bank || (this._bank = World.sidewalkPoint(7, 5, 'E')); },
  lockupSpot() { return this._lock || (this._lock = World.sidewalkPoint(14, 12, 'W')); },
  pickOf(role) { return CREW[role].find(c => c.id === this.st.crew[role]); },
  busy() { return Missions.active || (typeof Oddballs !== 'undefined' && Oddballs.active) || BossFight.active; },
  /* ---------- planning board (opened from the phone, at The Velvet Bow) ---------- */
  openBoard() {
    const L = World.locs.lounge, P = G.player;
    if (dist2(P.x, P.z, L.x, L.z) > 40 * 40) { HUD.subtitle('Russel (text)', 'The heist board is at The Velvet Bow, gass. Come to the lounge and open it there.', 5); G.waypoint = { x: L.x, z: L.z }; return; }
    if (this.live) { HUD.toast('The heist is already underway!'); return; }
    if (!this.st.seen) { this.st.seen = true; HUD.subtitle('Russel', 'Hello gass! Right. Halcyon Central Bank. Plume kept his money there for years — dirty money. Brother Amen would call this… redistribution.', 7); }
    const crewHtml = (role, label) => `<div class="hb-col"><h4>${label}</h4>` + CREW[role].map(c => `<button class="hb-card ${this.st.crew[role] === c.id ? 'on' : ''}" data-role="${role}" data-id="${c.id}"><b>${c.name}</b><span>${Math.round(c.cut * 100)}% cut</span><small>${c.desc}</small></button>`).join('') + `</div>`;
    const cuts = ['driver', 'hacker', 'gunman'].reduce((a, r) => a + (this.pickOf(r) ? this.pickOf(r).cut : 0), 0);
    const ready = this.st.scout && this.st.wheels && ['driver', 'hacker', 'gunman'].every(r => this.st.crew[r]);
    HUD.modal('THE HALCYON CENTRAL JOB', `<div class="hb">
      <div class="hb-top">Estimated take <b>${fmtMoney(HEIST_TAKE)}</b> · Crew cuts <b>${Math.round(cuts * 100)}%</b> · Russel's "chip fund" <b>5%</b> · Heists completed <b>${this.st.done}</b></div>
      <div class="hb-row">${crewHtml('driver', 'GETAWAY DRIVER')}${crewHtml('hacker', 'HACKER')}${crewHtml('gunman', 'GUNMAN')}</div>
      <div class="hb-setups"><div class="hb-setup ${this.st.scout ? 'ok' : ''}"><b>Setup 1 · Casing the Joint</b><small>Photograph the bank from three spots without getting wanted.</small>${this.st.scout ? '<span>✓ Done</span>' : '<button data-setup="scout">Start</button>'}</div>
      <div class="hb-setup ${this.st.wheels ? 'ok' : ''}"><b>Setup 2 · Wheels</b><small>Steal a getaway car and bring it to the lock-up in Ironside Docks.</small>${this.st.wheels ? '<span>✓ Done</span>' : '<button data-setup="wheels">Start</button>'}</div></div>
      <button class="hb-go" data-setup="heist" ${ready ? '' : 'disabled'}>${ready ? 'START THE HEIST' : 'Pick your crew and finish both setups'}</button></div>`);
    const body = $('modalBody');
    body.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { this.st.crew[b.dataset.role] = b.dataset.id; Sound.tone(900, 0.04, 0.05, 'sine'); this.openBoard(); Save.dirty = true; });
    body.querySelectorAll('[data-setup]').forEach(b => b.onclick = () => { if (this.busy()) { HUD.toast('Finish what you\'re doing first.'); return; } HUD.closeModal(); this.start(b.dataset.setup); });
  },
  /* ---------- running the setups and the heist ---------- */
  start(kind) {
    const L = this.live = { kind, t: 0, marks: [], peds: [], items: [] }, bank = this.bankSpot();
    if (kind === 'scout') {
      for (let k = 0; k < 3; k++) { let s = null; for (let a = 0; a < 30 && !s; a++) s = World.randomSidewalk(bank.x, bank.z, 25 + k * 12, 60 + k * 12); if (!s) s = { x: bank.x + 20 * (k + 1), z: bank.z }; L.items.push({ x: s.x, z: s.z, need: 2, m: Markers.add(s.x, s.z, 0x5dade2, { r: 2, label: 'PHOTO' }) }); }
      L.k = 0; L.obj = () => `Photograph the bank from each spot — stand in the circle: <b>${L.k} / 3</b>`; HUD.banner('SETUP · CASING THE JOINT', 'Halcyon Central Bank, Downtown', '#5dade2');
    } else if (kind === 'wheels') {
      const P = G.player; let s = null; for (let a = 0; a < 30 && !s; a++) s = World.randomLane(P.x, P.z, 250, 450); if (!s) s = World.randomLane(P.x, P.z, 100, 600);
      const car = L.car = Vehicles.add(new Car('rally', s.x, s.z, s.h, 0x1b2631)); car.parked = true; car.mission = true; L.stage = 0;
      L.obj = () => L.stage === 0 ? 'Steal the matte-black <b>getaway car</b>.' : 'Take it to the <b>lock-up</b> in Ironside Docks without wrecking it.';
      HUD.banner('SETUP · WHEELS', 'A matte-black rally car, untraceable', '#5dade2');
    } else if (kind === 'heist') {
      L.stage = 'go'; L.m = Markers.add(bank.x, bank.z, 0xf1c40f, { r: 3, arrow: true, label: 'BANK' });
      L.obj = () => ({ go: 'Meet your crew at <b>Halcyon Central Bank</b>.', hack: 'Get to the vault door and press <b>E</b> to start the hack.', hacking: 'Hack the vault!', grab: `Fill the bags — stay in the vault: <b>${fmtMoney(Math.round(L.take))}</b>`, escape: 'Get to the <b>getaway car</b>!', drop: 'Drive to the <b>drop-off</b> and lose the cops.' })[L.stage];
      HUD.banner('THE HALCYON CENTRAL JOB', 'Crew: ' + ['driver', 'hacker', 'gunman'].map(r => this.pickOf(r).name).join(' · '), '#f1c40f');
      HUD.subtitle('Russel (radio)', 'This is it, gass. In and out. Nobody gets hurt who doesn\'t deserve it. And bring me back a pen from the bank, they have nice pens.', 7);
    }
    this.obj();
  },
  obj() { if (this.live) HUD.objective(this.live.obj()); },
  end(ok, why) {
    const L = this.live; if (!L) return; this.live = null; HUD.objective(null); HUD.timer(null); this.hackClose();
    L.marks.forEach(m => Markers.remove(m)); L.items.forEach(it => it.m && Markers.remove(it.m)); if (L.m) Markers.remove(L.m); if (L.dropM) Markers.remove(L.dropM); if (L.carM) Markers.remove(L.carM);
    L.peds.forEach(p => { p.mission = false; if (p.alive) p.remove(); }); if (L.ally && L.ally.alive) L.ally.remove();
    if (L.car && L.car.mission) { L.car.mission = false; if (!ok) setTimeout(() => L.car.remove && L.car.remove(), 3000); }
    if (!ok) { HUD.banner(L.kind === 'heist' ? 'HEIST FAILED' : 'SETUP FAILED', why || '', '#ff6b6b'); Sound.fail && Sound.fail(); }
  },
  update(dt) {
    const L = this.live, P = G.player; if (!L) return;
    if (!P.alive) return this.end(false, 'You were wasted.');
    if (Missions.active) return this.end(false, 'You took another job.');
    L.t += dt; const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    if (L.kind === 'scout') {
      if (Wanted.level) return this.end(false, 'The bank noticed you. Lie low and try again.');
      const it = L.items.find(x => !x.got && Markers.inside(x.m, px, pz));
      if (it && !P.inCar) { it.need -= dt; if (it.need <= 0) { it.got = true; Markers.remove(it.m); it.m = null; L.k++; Sound.tone(1800, 0.05, 0.08, 'square'); HUD.toast('📸 Photo taken (' + L.k + '/3)'); this.obj(); if (L.k >= 3) { this.st.scout = true; this.end(true); HUD.banner('SETUP COMPLETE', 'Casing the Joint', '#5dade2'); HUD.subtitle('Russel (text)', 'Lovely photos. The guard on the left is asleep in three of them. Good sign.', 6); Activities.addXP(200, 'setup'); Save.dirty = true; } } }
    } else if (L.kind === 'wheels') {
      const c = L.car;
      if (!c || c.exploded || c.removed) return this.end(false, 'The getaway car was destroyed.');
      if (L.stage === 0 && P.inCar === c) { L.stage = 1; const s = this.lockupSpot(); L.m = Markers.add(s.x, s.z, 0x5dade2, { r: 4, arrow: true, label: 'LOCK-UP' }); this.obj(); }
      if (L.stage === 1 && P.inCar === c && Markers.inside(L.m, c.x, c.z) && c.speed < 3) { if (Wanted.level) { if (!L.warned) { L.warned = true; HUD.toast('Lose the cops before parking at the lock-up.'); } }
        else { this.st.wheels = true; Player.exitCar(true); c.mission = false; c.parked = true; setTimeout(() => c.remove(), 4000); this.end(true); HUD.banner('SETUP COMPLETE', 'Wheels', '#5dade2'); Activities.addXP(200, 'setup'); Save.dirty = true; } }
    } else if (L.kind === 'heist') this.heistTick(dt, px, pz);
    if (this.live) { this.obj(); }
  },
  heistTick(dt, px, pz) {
    const L = this.live, P = G.player, bank = this.bankSpot(), gm = this.pickOf('gunman');
    if (L.stage === 'go' && dist2(px, pz, bank.x, bank.z) < 30 * 30) {
      Markers.remove(L.m); L.m = Markers.add(bank.x, bank.z, 0xf1c40f, { r: 2.2, label: 'VAULT' }); L.stage = 'hack';
      const a = L.ally = Peds.add(new Ped({ type: 'odd', look: Object.assign(GANG_LOOK(), gm.id === 'accountant' ? { top: 3, topColor: '#222', extra: 2, bowColor: '#b0182a' } : {}), weapon: 'ar', x: bank.x + 3, z: bank.z + 2, invuln: false, state: 'ally', mission: true }));
      a.hp = a.maxHp = gm.hp; a.ally = gm; a.mission = true;
      HUD.subtitle(gm.name, pick(['Ready when you are, boss.', 'Let\'s get rich.', gm.id === 'accountant' ? 'Shall we? I\'ve prepared a spreadsheet.' : 'Born ready.']), 4);
    }
    if (L.stage === 'hack' && !P.inCar && Markers.inside(L.m, px, pz)) { HUD.help('Press E to start the hack', 'heist'); if (Input.hit('KeyE')) { HUD.help(null, 'heist'); this.hackOpen(); } } else HUD.help(null, 'heist');
    if (L.stage === 'grab') {
      const inside = !P.inCar && dist2(px, pz, bank.x, bank.z) < 9; L.grabT += dt;
      if (inside) { L.take = Math.min(HEIST_TAKE, L.take + HEIST_TAKE / 14 * dt); if (G.frame % 20 === 0) Sound.cash(); }
      if (L.take >= HEIST_TAKE || (!inside && L.take > 0 && L.grabT > 2)) { L.stage = 'escape'; Markers.remove(L.m); L.m = null;
        let s = null; for (let a = 0; a < 30 && !s; a++) s = World.randomLane(bank.x, bank.z, 25, 45); if (!s) s = { x: bank.x + 20, z: bank.z, h: 0 };
        const c = L.car = Vehicles.add(new Car('rally', s.x, s.z, s.h, 0x1b2631)); c.parked = true; c.mission = true; L.carM = Markers.add(s.x, s.z, 0x2ecc71, { r: 3, arrow: true, label: 'GETAWAY' });
        HUD.subtitle(this.pickOf('driver').name + ' (radio)', 'Car\'s round the corner, engine running. Move!', 4); }
    }
    if (L.stage === 'escape') { const c = L.car;
      if (!c || c.exploded) return this.end(false, 'The getaway car was destroyed.');
      if (P.inCar === c) { L.stage = 'drop'; Markers.remove(L.carM); L.carM = null; const d = this.pickOf('driver');
        if (d.drop) { Wanted.set(Math.max(0, Wanted.level - d.drop)); HUD.subtitle(d.name, d.drop > 1 ? 'Scoot over? No? Fine — left, LEFT, now right. Trust me. I know every alley in this city.' : 'Take the next left, there\'s a tunnel the cops never check.', 5); }
        else HUD.subtitle(d.name, 'Uh. Which way is the drop-off again?', 4);
        let s = null; for (let a = 0; a < 30 && !s; a++) s = World.randomLane(bank.x, bank.z, 450, 650); if (!s) s = this.lockupSpot(); L.drop = s; L.dropM = Markers.add(s.x, s.z, 0x2ecc71, { r: 5, arrow: true, label: 'DROP-OFF' }); } }
    if (L.stage === 'drop') { const c = L.car; if (!c || c.exploded) return this.end(false, 'The getaway car was destroyed — and the money with it.');
      if (this.pickOf('driver').drop >= 2 && Wanted.level) Wanted.evadeT += dt * 0.6;
      if (P.inCar === c && Markers.inside(L.dropM, c.x, c.z)) { if (Wanted.level) { if (G.frame % 120 === 0) HUD.toast('Lose the cops before the drop-off!'); } else this.payout(); } }
  },
  /* ---------- hack minigame ---------- */
  hackOpen() {
    const L = this.live, hk = this.pickOf('hacker'); L.stage = 'hacking'; L.round = 0; L.cur = 0; L.dir = 1; L.zone = hk.zone; L.zx = 0.3 + Math.random() * 0.4; Input.typing = true; Input.keys = {};
    const el = $('hack'); el.style.display = 'block'; el.innerHTML = `<div class="hk-t">VAULT LOCK — ${hk.name}</div><div class="hk-bar"><i class="hk-z"></i><i class="hk-c"></i></div><div class="hk-s">Press SPACE when the cursor is in the green · lock <b id="hkR">1</b> / ${hk.rounds}</div>`;
    HUD.subtitle(hk.name + ' (radio)', pick(['I\'m in. Sort of. Hit the keys when I say.', 'Timing is everything. Space bar. Green. Go.', 'This lock is older than Otto. Easy.']), 4);
    const key = (e) => { if (e.code !== 'Space') return; e.preventDefault(); e.stopPropagation(); this.hackPress(); };
    this._hk = key; addEventListener('keydown', key, true); this._hkT = setInterval(() => this.hackStep(), 16); this.hackDraw();
  },
  hackStep() { const L = this.live; if (!L || L.stage !== 'hacking') return this.hackClose(); L.cur += L.dir * (0.012 + L.round * 0.004); if (L.cur > 1) { L.cur = 1; L.dir = -1; } if (L.cur < 0) { L.cur = 0; L.dir = 1; } this.hackDraw(); },
  hackDraw() { const L = this.live, el = $('hack'); if (!L || !el) return; const z = el.querySelector('.hk-z'), c = el.querySelector('.hk-c'); if (!z) return; z.style.left = (L.zx * 100) + '%'; z.style.width = (L.zone * 100) + '%'; c.style.left = (L.cur * 100) + '%'; },
  hackPress() {
    const L = this.live, hk = this.pickOf('hacker'); if (!L || L.stage !== 'hacking') return;
    if (L.cur >= L.zx && L.cur <= L.zx + L.zone) { L.round++; Sound.tone(1400 + L.round * 200, 0.08, 0.08, 'square'); if (L.round >= hk.rounds) return this.hackDone(); L.zx = 0.1 + Math.random() * (0.8 - L.zone); $('hkR').textContent = L.round + 1; }
    else { Sound.tone(180, 0.2, 0.1, 'sawtooth'); L.misses = (L.misses || 0) + 1; HUD.toast('Missed! Security is waking up…'); const el = $('hack'); el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); }
  },
  hackClose() { if (this._hk) { removeEventListener('keydown', this._hk, true); this._hk = null; } if (this._hkT) { clearInterval(this._hkT); this._hkT = null; } const el = $('hack'); if (el) el.style.display = 'none'; Input.typing = false; },
  hackDone() {
    const L = this.live, bank = this.bankSpot(); this.hackClose(); L.stage = 'grab'; L.take = 0; L.grabT = 0; Markers.remove(L.m); L.m = Markers.add(bank.x, bank.z, 0xf1c40f, { r: 3, label: 'VAULT' });
    HUD.banner('VAULT OPEN', 'Grab as much as you can', '#f1c40f'); Wanted.set(Math.max(Wanted.level, 3)); Wanted.lastSeen = { x: bank.x, z: bank.z };
    const n = 5 + (L.misses || 0) * 2; for (let k = 0; k < n; k++) { let s = null; for (let a = 0; a < 20 && !s; a++) s = World.randomSidewalk(bank.x, bank.z, 25, 55); if (!s) continue;
      const p = Peds.add(new Ped({ type: 'guard', look: COP_LOOK ? COP_LOOK() : GANG_LOOK(), weapon: pick(['smg', 'pistol', 'shotgun', 'ar']), x: s.x, z: s.z, hostile: true, state: 'attack', aggroR: 60, acc: 0.3, hp: 120, mission: true })); p.mission = true; L.peds.push(p); }
    Sound.setSiren && Sound.setSiren(1);
  },
  /* ---------- payout ---------- */
  payout() {
    const L = this.live, take = Math.round(L.take), crew = ['driver', 'hacker', 'gunman'].map(r => this.pickOf(r)), russel = Math.round(take * 0.05);
    const cuts = crew.map(c => Math.round(take * c.cut)), mine = take - russel - cuts.reduce((a, b) => a + b, 0);
    Player.exitCar(true); L.car.mission = false; setTimeout(() => L.car.remove && L.car.remove(), 5000);
    this.st.done++; this.st.scout = false; this.st.wheels = false; this.end(true);
    Player.addCash(mine); Activities.addXP(1500, 'heist'); Save.save('heist', true); Sound.pass();
    HUD.modal('HEIST COMPLETE', `<div class="hb"><div class="hb-pay"><div><span>Total take</span><b>${fmtMoney(take)}</b></div>${crew.map((c, i) => `<div><span>${c.name} (${Math.round(c.cut * 100)}%)</span><b>−${fmtMoney(cuts[i])}</b></div>`).join('')}<div><span>Russel's chip fund (5%)</span><b>−${fmtMoney(russel)}</b></div><div class="me"><span>YOUR CUT</span><b>${fmtMoney(mine)}</b></div></div>
      <p class="hb-q">“${take >= HEIST_TAKE * 0.95 ? 'A full haul! Brother Amen would call this… well, he would call it a sin. But a tidy one.' : 'Not bad, gass. Next time stay in the vault a bit longer.'}” — Russel</p><p class="hb-q">You can plan another run from the heist board — the setups reset.</p></div>`);
  }
};
// the gunman: follows you, shoots hostiles near you
Ped.prototype.allyAI = function (dt) {
  const P = G.player, g = this.ally || CREW.gunman[0]; const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
  let tgt = null, best = 35 * 35; for (const p of Peds.list) { if (!p.alive || p === this || !(p.hostile || (p.type === 'cop' && Wanted.level))) continue; const d = dist2(p.x, p.z, this.x, this.z); if (d < best) { best = d; tgt = p; } }
  const dp = Math.hypot(px - this.x, pz - this.z);
  if (P.inCar && Heist.live && Heist.live.stage === 'drop') { this.H.root.visible = false; this.x = px; this.z = pz; return; } else this.H.root.visible = true;
  if (tgt) { this.h += angDiff(this.h, Math.atan2(tgt.x - this.x, tgt.z - this.z)) * Math.min(1, dt * 8); this.spd = lerp(this.spd, 0, 0.2); this.aiming = true;
    this._fireT = (this._fireT || 0) - dt; if (this._fireT <= 0 && World.losClear(this.x, this.y + 1.5, this.z, tgt.x, tgt.y + 1.2, tgt.z)) { this._fireT = g.rate * (0.8 + Math.random() * 0.4);
      const ox = this.x + Math.sin(this.h) * 0.6, oz = this.z + Math.cos(this.h) * 0.6; Effects.muzzle(ox, this.y + 1.4, oz); Effects.tracer(ox, this.y + 1.4, oz, tgt.x, tgt.y + 1.2, tgt.z); Sound.shot(WEAPONS.find(w => w.id === 'ar'), ox, this.y + 1.4, oz);
      if (Math.random() < g.acc) tgt.hit(g.dmg, this.x, this.z, this, {}); } }
  else { this.aiming = false; if (dp > 4) this.moveTo(px - Math.sin(P.h || 0) * 2, pz - Math.cos(P.h || 0) * 2, dp > 12 ? 5.5 : 3.2, dt); else this.spd = lerp(this.spd, 0, 0.2); }
  if (dp > 120) { this.x = px + 3; this.z = pz + 3; }
};

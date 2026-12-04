'use strict';
/* ================= Activities: rank & XP, daily challenges, golden bow ties, driving combos, street encounters ================= */
const RANK_TITLES = ['Fresh Off the Bus', 'Errand Runner', 'Corner Hustler', 'Getaway Driver', 'Bow Tie Apprentice', 'Russel\'s Regular', 'Street Legend', 'Lounge Lieutenant', 'Halcyon Heavyweight', 'Velvet Royalty', 'Bow Tie Grandmaster'];
const DAILY_POOL = [
  { k: 'nearmiss', t: 'Near-miss 25 cars at speed', n: 25, cash: 8000 },
  { k: 'drift', t: 'Bank a 3,000-point driving combo', n: 1, cash: 9000 },
  { k: 'speed', t: 'Spend 45 seconds above 150 km/h', n: 45, cash: 7000 },
  { k: 'jack', t: 'Steal 6 cars', n: 6, cash: 6000 },
  { k: 'escape', t: 'Escape a 2★+ wanted level twice', n: 2, cash: 10000 },
  { k: 'jobs', t: 'Finish 2 jobs for Russel', n: 2, cash: 12000 },
  { k: 'bows', t: 'Find 2 golden bow ties', n: 2, cash: 9000 },
  { k: 'trial', t: 'Beat a street time trial', n: 1, cash: 9000 },
  { k: 'van', t: 'Crack open a cash van', n: 1, cash: 11000 },
  { k: 'kills', t: 'Take down 15 enemies', n: 15, cash: 7000 }
];
const BOW_COUNT = 30;

const Activities = {
  xp: 0, rank: 1, bows: [], daily: null, best: {}, combo: null, enc: null, encT: 150, tipT: 200, bowMeshes: [], ready: false,
  /* ---------- persistence ---------- */
  save() { return { xp: Math.floor(this.xp), bows: this.bows.slice(0, BOW_COUNT), daily: this.daily, best: this.best }; },
  load(d) {
    d = d || {}; this.xp = Math.max(0, +d.xp || 0); this.rank = this.rankFor(this.xp);
    this.bows = Array.isArray(d.bows) ? d.bows.filter(i => Number.isInteger(i) && i >= 0 && i < BOW_COUNT) : [];
    this.daily = d.daily && d.daily.day ? d.daily : null; this.best = d.best && typeof d.best === 'object' ? d.best : {};
    this.ensureDaily(); this.refreshBows(); this.hud();
  },
  /* ---------- rank ---------- */
  need(r) { return 150 * r * (r - 1); },
  rankFor(xp) { let r = 1; while (xp >= this.need(r + 1)) r++; return r; },
  title(r) { return RANK_TITLES[Math.min(RANK_TITLES.length - 1, Math.floor((r - 1) / 3))]; },
  addXP(n, why) {
    if (!(n > 0)) return; this.xp += n; HUD.toast('+' + Math.round(n) + ' RP' + (why ? ' · ' + why : ''));
    const r = this.rankFor(this.xp);
    if (r > this.rank) { const old = this.rank; this.rank = r; const pay = 1500 * r; Player.addCash(pay);
      HUD.banner('RANK UP · ' + r, this.title(r) + ' · +' + fmtMoney(pay), '#7ee0ff');
      if (this.title(r) !== this.title(old)) setTimeout(() => HUD.subtitle('Russel (text)', 'Rank ' + r + '! "' + this.title(r) + '". I\'m telling Brother Amen about this, gass.', 6), 2500);
      Save.dirty = true; }
    this.hud();
  },
  /* ---------- daily challenges ---------- */
  dayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  ensureDaily() {
    const day = this.dayKey(); if (this.daily && this.daily.day === day && this.daily.list.every(k => DAILY_POOL.some(c => c.k === k))) return;
    let h = 17; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) % 1000003; const r = mulberry32(h), pool = DAILY_POOL.slice(), pick3 = [];
    while (pick3.length < 3) pick3.push(pool.splice(Math.floor(r() * pool.length), 1)[0].k);
    this.daily = { day, list: pick3, prog: {}, done: {}, all: false };
  },
  bump(k, n = 1) {
    this.ensureDaily(); const D = this.daily; if (!D.list.includes(k) || D.done[k]) return;
    const def = DAILY_POOL.find(c => c.k === k); D.prog[k] = Math.min(def.n, (D.prog[k] || 0) + n);
    if (D.prog[k] >= def.n) { D.done[k] = true; Player.addCash(def.cash); HUD.banner('DAILY CHALLENGE', def.t + ' · +' + fmtMoney(def.cash), '#9ccc65'); this.addXP(300, 'daily');
      if (!D.all && D.list.every(x => D.done[x])) { D.all = true; setTimeout(() => { Player.addCash(25000); HUD.banner('ALL DAILIES DONE', '+$25,000 bonus · new ones tomorrow', '#9ccc65'); this.addXP(800); }, 4500); }
      Save.dirty = true; }
    this.hud(true);
  },
  /* ---------- golden bow ties (hidden collectibles) ---------- */
  bowSpots() {
    if (this._spots) return this._spots; const r = mulberry32(4242), out = [], B = World.blocks.filter(b => !b.special);
    for (let i = 0; i < BOW_COUNT; i++) { const b = B[Math.floor(r() * B.length)], side = Math.floor(r() * 4), u = 0.15 + r() * 0.7;
      const x = side === 0 ? b.x0 + 1.2 : side === 1 ? b.x1 - 1.2 : lerp(b.x0, b.x1, u), z = side === 2 ? b.z0 + 1.2 : side === 3 ? b.z1 - 1.2 : lerp(b.z0, b.z1, u); out.push({ x, z }); }
    return (this._spots = out);
  },
  bowMesh() {
    const T = THREE, g = new T.Group(), gold = MatCache.__gbt || (MatCache.__gbt = new T.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.9, roughness: 0.2, emissive: 0x8a5a00, emissiveIntensity: 0.9, envMap: G.envMap || null }));
    for (const s of [1, -1]) { const w = new T.Mesh(new T.ConeGeometry(0.22, 0.42, 4), gold); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.2; g.add(w); }
    const k = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), gold); g.add(k);
    const glow = new T.Mesh(new T.PlaneGeometry(1.6, 1.6), new T.MeshBasicMaterial({ map: amenGlowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g.add(glow); g.userData.glow = glow;
    return g;
  },
  refreshBows() {
    if (!G.scene || !World.blocks) return;
    this.bowMeshes.forEach(m => m && G.scene.remove(m)); this.bowMeshes = [];
    this.bowSpots().forEach((p, i) => { if (this.bows.includes(i)) { this.bowMeshes.push(null); return; } const m = this.bowMesh(); m.position.set(p.x, World.groundY(p.x, p.z) + 1.1, p.z); G.scene.add(m); this.bowMeshes.push(m); });
  },
  collectBow(i) {
    const m = this.bowMeshes[i]; if (m) G.scene.remove(m); this.bowMeshes[i] = null; this.bows.push(i);
    const n = this.bows.length; Player.addCash(2500); Sound.pass();
    HUD.banner('GOLDEN BOW TIE', n + ' / ' + BOW_COUNT + ' found · +$2,500', '#f2c14e'); this.addXP(120, 'collectible'); this.bump('bows');
    if (n === 10 || n === 20) setTimeout(() => HUD.subtitle('Russel (text)', n + ' golden bow ties! Brother Amen says hoarding is a sin. I say it\'s a collection.', 6), 2500);
    if (n >= BOW_COUNT) setTimeout(() => { Player.addCash(250000); HUD.banner('ALL BOW TIES FOUND', '+$250,000 · Russel is speechless', '#f2c14e'); this.addXP(3000); }, 4500);
    Save.dirty = true;
  },
  /* ---------- driving combos: near misses, drifts, speed ---------- */
  driveTick(dt) {
    const P = G.player, c = P && P.inCar; const C = this.combo;
    if (!c || c.driver !== 'player') { if (C) this.bank(); return; }
    const sp = Math.hypot(c.vx, c.vz);
    if (sp > 41.7) { this._spd = (this._spd || 0) + dt; if (this._spd >= 1) { this._spd -= 1; this.bump('speed'); } }
    // crashing loses the combo
    if (this._lastHp != null && c.hp < this._lastHp - 25 && C) { HUD.combo('COMBO LOST', '#ff6b6b'); this.combo = null; this._lastHp = c.hp; return; }
    this._lastHp = c.hp;
    let gained = 0, label = '';
    if (sp > 11) { const slip = Math.abs(angDiff(c.h, Math.atan2(c.vx, c.vz))); if (slip > 0.32 && slip < 2.4) { gained += sp * slip * dt * 28; label = 'DRIFT'; } }
    if (sp > 16 && G.frame % 3 === 0) for (const o of Vehicles.list) { if (o === c || o.driver === 'player' || o.exploded || o.removed) continue; const d = Math.hypot(o.x - c.x, o.z - c.z); if (d > 3.4 || d < 1.4) continue;
      if (o._nm && G.t - o._nm < 3) continue; const rel = Math.hypot(c.vx - (o.vx || 0), c.vz - (o.vz || 0)); if (rel < 14) continue;
      o._nm = G.t; gained += 160; label = 'NEAR MISS'; this.bump('nearmiss'); }
    if (gained > 0) { const K = this.combo || (this.combo = { pts: 0, mult: 1, idle: 0, events: 0 }); if (label === 'NEAR MISS') { K.events++; K.mult = Math.min(5, 1 + Math.floor(K.events / 3)); }
      K.pts += gained * K.mult; K.idle = 0; K.label = label; HUD.combo(label + '  ' + Math.round(K.pts).toLocaleString() + (K.mult > 1 ? '  ×' + K.mult : ''), '#ffd166'); }
    else if (C) { C.idle += dt; if (C.idle > 2.2) this.bank(); }
  },
  bank() {
    const K = this.combo; this.combo = null; if (!K || K.pts < 150) { HUD.combo(''); return; }
    const cash = Math.round(K.pts / 8); Player.addCash(cash); HUD.combo('BANKED ' + fmtMoney(cash), '#9ccc65'); this.addXP(K.pts / 25);
    if (K.pts >= 3000) this.bump('drift'); if (K.pts > (this.best.combo || 0)) { this.best.combo = Math.round(K.pts); if (K.pts > 2000) setTimeout(() => HUD.toast('New best combo: ' + Math.round(K.pts).toLocaleString()), 900); }
  },
  /* ---------- street encounters ---------- */
  encTick(dt) {
    const P = G.player; if (!P || !P.alive) return;
    if (this.enc) { const E = this.enc; E.t -= dt; E.update && E.update(dt); if (this.enc && E.t <= 0 && !E.running) this.endEnc(E.expired || 'gone'); return; }
    if (Missions.active || Wanted.level > 0) return;
    this.encT -= dt; if (this.encT > 0) return; this.encT = rand(140, 220);
    (Math.random() < 0.55 ? this.startTrial : this.startVan).call(this);
  },
  endEnc(msg) { const E = this.enc; if (!E) return; (E.marks || []).forEach(m => Markers.remove(m)); if (E.van && E.van.mission) E.van.mission = false; this.enc = null; if (msg && msg !== 'gone') HUD.toast(msg); },
  startTrial() {
    const P = G.player; let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(P.x, P.z, 60, 140); if (!s) return;
    const start = Markers.add(s.x, s.z, 0x2ecc71, { r: 3, label: 'TIME TRIAL' });
    const E = this.enc = { kind: 'trial', t: 120, marks: [start], blip: { x: s.x, z: s.z, color: '#2ecc71', label: '⚑' }, expired: 'The time trial has moved on.' };
    HUD.subtitle('Russel (text)', 'There\'s a street time trial nearby — the green flag on your map. Drive into it in any car. Beat the clock, get paid.', 6);
    E.update = () => {
      const c = P.inCar; if (!E.running) { if (c && Markers.inside(start, c.x, c.z)) this.runTrial(E, s); return; }
      E.clock += 1 / 60; HUD.timer(Math.max(0, E.par - E.clock));
      const cp = E.cps[E.i]; if (!c) { this.endEnc('Time trial abandoned — you left the car.'); return; }
      if (Markers.inside(cp, c.x, c.z)) { Sound.cash(); Markers.remove(cp); E.i++;
        if (E.i >= E.cps.length) { const won = E.clock <= E.par, tt = E.clock.toFixed(1) + 's';
          if (won) { const pay = 4000 + this.rank * 400; Player.addCash(pay); HUD.banner('TIME TRIAL WON', tt + ' · +' + fmtMoney(pay), '#2ecc71'); this.addXP(250, 'time trial'); this.bump('trial');
            if (!this.best.trial || E.clock < this.best.trial) this.best.trial = +E.clock.toFixed(1); }
          else HUD.banner('TOO SLOW', tt + ' · par was ' + E.par.toFixed(1) + 's', '#ff6b6b');
          HUD.timer(null); E.running = false; this.endEnc(); return; }
        E.cps[E.i].g.visible = true; E.blip = { x: E.cps[E.i].x, z: E.cps[E.i].z, color: '#2ecc71', label: String(E.i + 1) }; }
      if (E.clock > E.par + 20) { HUD.timer(null); E.running = false; this.endEnc('Time trial failed.'); }
    };
  },
  runTrial(E, s) {
    Markers.remove(E.marks[0]); E.marks = []; E.cps = []; let px = s.x, pz = s.z, dist = 0;
    for (let k = 0; k < 6; k++) { let q = null; for (let a = 0; a < 25 && !q; a++) q = World.randomLane(px, pz, 110, 170); if (!q) break; dist += Math.hypot(q.x - px, q.z - pz) * 1.25; const m = Markers.add(q.x, q.z, 0x2ecc71, { r: 4 }); m.g.visible = k === 0; E.cps.push(m); E.marks.push(m); px = q.x; pz = q.z; }
    if (!E.cps.length) { this.endEnc(); return; }
    E.i = 0; E.clock = 0; E.par = dist / 24 + 6; E.running = true; E.blip = { x: E.cps[0].x, z: E.cps[0].z, color: '#2ecc71', label: '1' };
    HUD.banner('TIME TRIAL', E.cps.length + ' checkpoints · beat ' + E.par.toFixed(1) + 's', '#2ecc71');
  },
  startVan() {
    const P = G.player; let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(P.x, P.z, 110, 200); if (!s) return;
    const v = Vehicles.add(new Car('vault', s.x, s.z, s.h)); v.mission = true; new AIDriver(v, 'traffic', s.i, s.j, s.di, s.dj); v.ai.cruise = 13; v.driver = 'npc'; v.driverLook = randomLook(); v.setBust && v.setBust(v.driverLook);
    const E = this.enc = { kind: 'van', t: 150, van: v, marks: [], expired: 'The cash van got away.' };
    HUD.subtitle('Russel (text)', 'Brinkley cash van on the move near you — the $ on your map. Shoot it up or ram it until the back doors give. Brother Amen did not hear this from me.', 7);
    E.update = () => {
      if (!E.cracked && (v.exploded || v.removed || v.hp < v.maxHp * 0.55)) { E.cracked = true; E.running = true; E.t = 60; if (v.ai) v.ai.cruise = 0;
        for (let k = 0; k < 4; k++) { const q = World.collideCircle(v.x - Math.sin(v.h) * (v.def.L / 2 + 2.5) + Math.cos(v.h) * (k - 1.5) * 1.6, v.z - Math.cos(v.h) * (v.def.L / 2 + 2.5) - Math.sin(v.h) * (k - 1.5) * 1.6, 0.7, 0); Pickups.spawn('cash', q.x, q.z, 75000); }   // 4 bags x $75,000 = $300,000
        Wanted.set(Math.max(Wanted.level, 2)); HUD.banner('VAN CRACKED', 'Grab the $300,000 and lose the cops', '#2ecc71'); this.addXP(200, 'cash van'); this.bump('van'); E.blip = null; }
      if (E.cracked && Wanted.level === 0) { E.running = false; this.endEnc(); return; }
      if (!E.cracked) E.blip = { x: v.x, z: v.z, color: '#2ecc71', label: '$' };
      if (E.cracked && E.t <= 0) { E.running = false; this.endEnc(); }
    };
  },
  blips() { const E = this.enc, out = []; if (E && E.blip) out.push(E.blip); out.push({ x: -40, z: -745, color: '#dfe6ee', label: '✈', size: 7, near: false, noEdge: true });
    if (!Flight.active && Airport.plane && !Airport.plane.wreck) out.push({ x: Airport.plane.x, z: Airport.plane.z, color: '#d7262e', label: '', size: 4, near: true });
    const P = G.player; if (P) this.bowSpots().forEach((p, i) => { if (this.bowMeshes[i] && dist2(p.x, p.z, P.x, P.z) < 70 * 70) out.push({ x: p.x, z: p.z, color: '#f2c14e', label: '', size: 4, near: true }); });
    return out; },
  /* ---------- Russel checks in while you free-roam ---------- */
  tipTick(dt) {
    if (Missions.active || Cutscene.active) return; this.tipT -= dt; if (this.tipT > 0) return; this.tipT = rand(170, 260);
    const left = BOW_COUNT - this.bows.length, D = this.daily, todo = D ? D.list.filter(k => !D.done[k]).map(k => DAILY_POOL.find(c => c.k === k).t) : [];
    const tips = [
      'Russel here. Brother Amen phoned. He says hi, and that I should eat less chips. I said no.',
      left ? 'There are still ' + left + ' golden bow ties hidden around the city. They sparkle — and they show on your radar when you\'re close.' : null,
      todo.length ? 'Today\'s challenge, if you\'re bored: ' + todo[0].toLowerCase() + '. Pays well.' : null,
      'Thread a car between traffic at speed and the money stacks up. Crash and it\'s gone. Like life, Amen says.',
      'There\'s a little red stunt plane at Halcyon International, north of the city. Amen says flying is closer to heaven. He\'s not wrong.',
      'Rank ' + this.rank + '. Not bad, gass. Brother Amen was rank one for about forty years. Very patient man.',
      Heist.st.done ? null : 'Got a big idea, gass. Halcyon Central Bank. Open the Heists app on your phone when you\'re at The Velvet Bow.',
      'Brother Amen says the city is quieter when you\'re working. I told him that\'s not true at all.',
      Missions.cooldownUntil && G.t < Missions.cooldownUntil ? null : 'I\'ve got work when you want it. Press J, gass.'
    ].filter(Boolean);
    HUD.subtitle('Russel (radio)', pick(tips), 7);
  },
  /* ---------- HUD ---------- */
  hud(flashDaily) {
    const el = $('rankbox'); if (!el) return; const r = this.rank, a = this.need(r), b = this.need(r + 1), f = clamp((this.xp - a) / (b - a), 0, 1);
    el.innerHTML = '<b>' + r + '</b><span>' + esc(this.title(r)) + '</span><i style="width:' + (f * 100).toFixed(1) + '%"></i>';
    const d = $('daily'); this.ensureDaily(); const D = this.daily;
    d.innerHTML = '<div class="h">DAILY</div>' + D.list.map(k => { const c = DAILY_POOL.find(x => x.k === k); return '<div class="' + (D.done[k] ? 'ok' : '') + '">' + (D.done[k] ? '✓ ' : '') + esc(c.t) + (D.done[k] ? '' : ' <small>' + (D.prog[k] || 0) + '/' + c.n + '</small>') + '</div>'; }).join('') + '<div class="h2">Bow ties ' + this.bows.length + '/' + BOW_COUNT + '</div>';
    if (flashDaily) { d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }
  },
  /* ---------- wiring ---------- */
  init() {
    if (this.ready) return; this.ready = true; this.ensureDaily();
    Bus.on('playerDied', () => { this._wPeak = 0; if (this.combo) this.combo = null; HUD.combo(''); });
    Bus.on('carjack', () => { this.bump('jack'); this.addXP(15); });
    Bus.on('enterCar', (c) => { if (c && !c.owned && !c._stolenXp && c.def && !c.def.noBuy && c.driver !== 'player') { c._stolenXp = true; } });
    Bus.on('pedKilled', (p, src) => { if (src === 'player' || src === G.player || (src && src.driver === 'player')) { this.bump('kills'); this.addXP(p.hostile || p.cop ? 12 : 4); } });
    this.refreshBows(); this.hud();
  },
  update(dt) {
    if (!this.ready) this.init();
    const P = G.player; if (!P) return;
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    this.bowMeshes.forEach((m, i) => { if (!m) return; m.rotation.y += dt * 1.8; m.userData.glow.lookAt(G.camera.position); const sp = this.bowSpots()[i]; if (P.alive && Math.abs(sp.x - px) < 2.2 && Math.abs(sp.z - pz) < 2.2) this.collectBow(i); });
    const wl = Wanted.level; if (wl > (this._wPeak || 0)) this._wPeak = wl;
    if (wl === 0 && this._wPeak) { if (this._wPeak >= 2 && P.alive) { this.bump('escape'); this.addXP(60 * this._wPeak, 'escaped the police'); } this._wPeak = 0; }
    this.driveTick(dt); this.encTick(dt); this.tipTick(dt);
    if (this.enc && !G.player.alive) this.endEnc();
  }
};

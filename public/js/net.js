'use strict';
/* ================= Accounts / saving, and live multiplayer ================= */
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const LS_KEY = 'halcyon_heat_save_v1';
const Save = {
  mode: 'local', state: 'loading', db: null, uid: null, loaded: null, autosaveT: 0, lastJson: '', chain: Promise.resolve(), dirty: false,
  async init() {
    titleStatus();
    try {
      const C = window.claude;
      if (C && C.use) {
        const [user, db] = await Promise.all([C.use('user'), C.use('db')]);
        if (user && db) { const id = await user.id(); if (id) { this.uid = id; this.db = db; this.mode = 'cloud'; } }
      }
    } catch (e) { console.warn('account', e); }
    try {
      if (this.mode === 'cloud') { const snap = await withTimeout(this.db.doc(`data/users/${this.uid}/save`).get(), 10000); if (snap.exists) this.loaded = snap.data(); }
    } catch (e) { console.warn('cloud load failed', e); }
    if (!this.loaded) { try { const s = localStorage.getItem(LS_KEY); if (s) this.loaded = JSON.parse(s); } catch (e) { } }
    if (this.loaded && this.loaded.look) { Player.look = this.sanitizeLook(this.loaded.look); Player.name = String(this.loaded.name || 'Player').slice(0, 18); }
    this.state = 'ready'; titleStatus(); if (typeof Net !== 'undefined') Net.worldInit();
  },
  sanitizeLook(l) {
    const d = defaultLook(), o = {}; const col = (v, f) => (typeof v === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(v)) ? v : f; const num = (v, n, f) => (Number.isInteger(v) && v >= 0 && v < n) ? v : f;
    o.skin = num(l.skin, 6, d.skin); o.hair = num(l.hair, 7, d.hair); o.hairColor = num(l.hairColor, 8, d.hairColor); o.top = num(l.top, 5, d.top); o.hat = num(l.hat, 4, 0); o.build = num(l.build, 3, 1); o.extra = num(l.extra, 4, 0);
    o.topColor = col(l.topColor, d.topColor); o.pants = col(l.pants, d.pants); o.shoes = col(l.shoes, d.shoes); o.hatColor = col(l.hatColor, d.hatColor); o.bowColor = col(l.bowColor, '#c0392b'); o.mustache = !!l.mustache;
    return o;
  },
  snapshot() {
    const P = G.player;
    return {
      v: 1, name: Player.name, alias: Player.alias, look: Player.look, cash: Math.floor(Player.cash), owned: Object.keys(Player.owned).filter(k => Player.owned[k]), ammo: Player.ammo, mag: Player.mag, cur: Player.cur,
      cars: Player.ownedCars, story: Missions.storyIdx, jobs: Missions.oddDone, stats: { kills: G.stats.kills, missions: G.stats.missions, played: Math.floor(G.stats.played) },
      pos: P && P.alive ? [Math.round((P.inCar ? P.inCar.x : P.x) * 10) / 10, Math.round((P.inCar ? P.inCar.z : P.z) * 10) / 10] : null, armor: P ? Math.round(P.armor) : 0, time: Math.round(G.time * 10) / 10, props: Player.props, seen: typeof Scene !== 'undefined' ? Object.keys(Scene.seen) : [], act: Activities.save(), odd: Oddballs.save(), heist: Heist.save(), phonk: Phonk.save()
    };
  },
  apply(d) {
    Player.name = String(d.name || 'Player').slice(0, 18); if (typeof d.alias === 'string' && /^[A-Za-z]+-\d{3,4}$/.test(d.alias)) Player.alias = d.alias; Player.look = this.sanitizeLook(d.look || {});
    Player.cash = Math.max(0, +d.cash || 0); Player.owned = { fists: true }; (d.owned || []).forEach(k => { if (WPN[k]) Player.owned[k] = true; });
    Player.ammo = {}; Player.mag = {}; for (const k in (d.ammo || {})) if (WPN[k]) Player.ammo[k] = clamp(+d.ammo[k] || 0, 0, WPN[k].maxAmmo || 0);
    for (const k in (d.mag || {})) if (WPN[k]) Player.mag[k] = clamp(+d.mag[k] || 0, 0, WPN[k].mag || 0);
    Player.props = (d.props || []).filter(id => PROP[id]);
    Player.ownedCars = (d.cars || []).map(c => c && c.id === 'obsidian' ? Object.assign({}, c, { id: 'aerovane', color: CAR.aerovane.colors[0] }) : c).filter(c => c && CAR[c.id]).slice(0, 60).map(c => ({ id: c.id, color: +c.color || CAR[c.id].colors[0], prop: c.prop && (PROP[c.prop] || c.prop === 'legacy') ? c.prop : 'legacy' }));
    if (typeof Props !== 'undefined' && Props.refresh) Props.refresh();
    Missions.storyIdx = clamp(+d.story || 0, 0, STORY.length); Missions.oddDone = Math.max(0, +d.jobs || 0);
    G.stats.kills = +(d.stats && d.stats.kills) || 0; G.stats.missions = +(d.stats && d.stats.missions) || 0; G.stats.played = +(d.stats && d.stats.played) || 0;
    G.time = typeof d.time === 'number' ? d.time % 24 : 12; Activities.load(d.act); if (typeof Scene !== 'undefined') { Scene.seen = {}; (Array.isArray(d.seen) ? d.seen : []).forEach(k => { if (typeof SCENES !== 'undefined' && SCENES[k]) Scene.seen[k] = 1; }); } Oddballs.load(d.odd); Heist.load(d.heist); Phonk.load(d.phonk);
    let x, z, h = 0; if (d.pos && Number.isFinite(d.pos[0]) && d.pos[0] > -CITY.land && d.pos[0] < CITY.XL && Math.abs(d.pos[1]) < CITY.land + 120) { x = d.pos[0]; z = d.pos[1]; const r = World.collideCircle(x, z, 0.5, 0); x = r.x; z = r.z; } else { const S = World.locs.safehouse; x = S.x + S.ox * 1.5; z = S.z + S.oz * 1.5; h = S.h; }
    Player.spawn(Player.look, x, z, h); G.player.armor = clamp(+d.armor || 0, 0, 100);
    Player.cur = Player.owned[d.cur] ? d.cur : 'fists'; Player.updateHeld();
    this.lastJson = JSON.stringify(this.snapshot());
  },
  async save(reason, force) {
    if (G.mode !== 'play' && G.mode !== 'creator') return;
    const data = this.snapshot(); const json = JSON.stringify(data);
    if (!force && json === this.lastJson) return; this.lastJson = json; this.dirty = false; this.loaded = data;
    try { localStorage.setItem(LS_KEY, json); } catch (e) { }
    if (this.mode !== 'cloud') { if (reason === 'manual' || reason === 'mission') HUD.toast('Saved (this browser)'); return; }
    const board = { name: Player.pub(), cash: data.cash, missions: data.story, jobs: data.jobs, kills: data.stats.kills, score: data.cash + data.story * 5000 + data.jobs * 1500, at: Date.now() };
    this.chain = this.chain.then(async () => {
      try { await this.db.doc(`data/users/${this.uid}/save`).set(data); if (reason === 'manual' || reason === 'mission') HUD.toast('Progress saved to your account'); }
      catch (e) { console.warn('save failed', e); if (reason === 'manual') HUD.toast('Cloud save failed — saved in this browser instead'); }
      try { if (reason !== 'auto' || G.frame % 2 === 0) await this.db.collection('leaderboard').doc(this.uid).set(board); } catch (e) { }
    });
    return this.chain;
  },
  tick(raw) { this.autosaveT += raw; if (this.autosaveT > 40) { this.autosaveT = 0; this.save('auto'); } else if (this.dirty && this.autosaveT > 3) { this.autosaveT = 0; this.save('shop'); } },
  async leaderboard() {
    if (this.mode !== 'cloud') return null;
    try { const s = await withTimeout(this.db.collection('leaderboard').orderBy('score', 'desc').limit(10).get(), 10000); return s.docs.map(d => d.data()); } catch (e) { return []; }
  }
};

/* ---------------- Remote players ---------------- */
function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 4, 256, 40); g.fillStyle = '#48dbfb'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 25);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(1.8, 0.34, 1); return s;
}
class RemotePlayer {
  constructor(peer, pres) {
    this.peer = peer; this.x = 0; this.y = 0; this.z = 0; this.h = 0; this.tx = 0; this.ty = 0; this.tz = 0; this.th = 0; this.alive = true; this.inCar = false; this.car = null; this.spd = 0; this.wid = null; this.fr = false; this.fireT = 0;
    this.lookKey = ''; this.name = 'Player'; this.H = null; this.tag = null; this.first = true; this.apply(pres);
  }
  apply(p) {
    if (!p || typeof p !== 'object') return;
    const nm = String(p.nm || 'Player').replace(/[^\w .\-']/g, '').slice(0, 18) || 'Player';
    const lk = JSON.stringify(p.lk || {});
    if (lk !== this.lookKey || nm !== this.name || !this.H) {
      this.lookKey = lk; this.name = nm;
      if (this.H) G.scene.remove(this.H.root);
      this.H = makeHuman(Save.sanitizeLook(p.lk || {})); G.scene.add(this.H.root);
      this.tag = nameTag(nm); this.tag.position.y = 2.25; this.H.root.add(this.tag); this.H.gunId = undefined;
    }
    const num = (v, d) => Number.isFinite(v) ? v : d;
    this.tx = clamp(num(p.x, this.tx), -700, 700); this.ty = clamp(num(p.y, this.ty), -5, 400); this.tz = clamp(num(p.z, this.tz), -700, 800); this.th = num(p.h, this.th);
    this.spdIn = clamp(num(p.sp, 0), 0, 120); this.alive = p.hp === undefined ? true : num(p.hp, 100) > 0; this.hp = num(p.hp, 100);
    const wi = Number.isInteger(p.w) && WEAPONS[p.w] ? WEAPONS[p.w] : null; if (this.H && (wi ? wi.id : null) !== this.H.gunId) setHeldWeapon(this.H, wi && wi.id !== 'fists' ? wi : null); this.wid = wi;
    this.aim = !!p.am;
    const carIdx = Number.isInteger(p.car) && CARS[p.car] ? p.car : -1;
    if (carIdx >= 0) {
      if (!this.car || this.car.def.idx !== carIdx || this.car.color !== (+p.cc || 0)) { if (this.car) this.car.remove(); this.car = Vehicles.add(new Car(CARS[carIdx], this.tx, this.tz, this.th, +p.cc || CARS[carIdx].colors[0])); this.car.remote = true; this.car.remoteOwner = this; this.car.mass *= 1; }
      this.inCar = true; this.car.vx = num(p.vx, 0); this.car.vz = num(p.vz, 0); this.car.sirenOn = !!p.sr;
    } else { if (this.car) { this.car.remove(); this.car = null; } this.inCar = false; }
    if (this.first) { this.x = this.tx; this.y = this.ty; this.z = this.tz; this.h = this.th; this.first = false; }
    const ps = p.ps === 1; if (this.H && (ps !== this._ps || this.H !== this._psH)) { this._ps = ps; this._psH = this.H; PhonkSuit.dress(this.H, ps, false); }
  }
  tick(dt) {
    if (!this.H) return;
    const k = Math.min(1, dt * 10);
    const ox = this.x, oz = this.z;
    if (dist2(this.x, this.z, this.tx, this.tz) > 900) { this.x = this.tx; this.z = this.tz; }
    this.x = lerp(this.x, this.tx, k); this.y = lerp(this.y, this.ty, k); this.z = lerp(this.z, this.tz, k); this.h += angDiff(this.h, this.th) * k;
    this.spd = lerp(this.spd, Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 0.001), 0.2);
    if (this.inCar && this.car) {
      this.H.root.visible = false; const c = this.car; c.x = this.x; c.z = this.z; c.y = this.y; c.h = this.h;
      c.wheelRot += c.fwdSpeed / c.wr * dt; c.sync();
      if (this.tag) { this.tag.visible = true; }
    } else {
      this.H.root.visible = true; this.H.root.position.set(this.x, this.y, this.z); this.H.root.rotation.y = this.h;
      if (this.alive) { this.H.root.rotation.x = 0; this.H.root.position.y = this.y; animateHuman(this.H, dt, { spd: this.spd, aim: this.aim ? (this.wid && this.wid.cat >= 3 ? 2 : 1) : 0, pitch: 0, punch: 0 }); }
      else { this.H.root.rotation.x = -Math.PI / 2; this.H.root.position.y = this.y + 0.2; }
    }
    if (this.tag && this.inCar && this.car) { this.tag.position.y = 2.25; }
  }
  remove() { if (this.H) G.scene.remove(this.H.root); if (this.car) this.car.remove(); }
}

const Net = {
  r: null, state: 'connecting', myPeer: null, remotes: new Map(), sendT: 0, fxQ: [], fxT: 0, hitAcc: new Map(), hitT: 0,
  async init() {
    try {
      const C = window.claude; if (!C || !C.use) { this.state = 'off'; titleStatus(); return; }
      const room = await C.use('room'); if (!room) { this.state = 'off'; titleStatus(); return; }
      let r = room; try { r = await withTimeout(room.join('halcyon-city'), 10000); } catch (e) { r = room; }
      this.r = r; this.state = 'on';
      r.onPeers((ch) => this.onPeers(ch), () => { this.state = 'off'; this.r = null; this.clearRemotes(); titleStatus(); });
      r.on('hit', (m) => this.onHit(m)); this.worldInit(); r.on('fx', (m) => this.onFx(m)); r.on('chat', (m) => this.onChat(m)); r.on('kill', (m) => this.onKill(m));
      titleStatus();
    } catch (e) { console.warn('room', e); this.state = 'off'; this.r = null; titleStatus(); }
  },
  onPeers(ch) {
    const seen = new Set();
    for (const p of ch.peers) {
      if (p.sameTab) { this.myPeer = p.peer; continue; }
      if (p.kind !== 'viewer') continue;
      const pres = p.presence || {};
      if (pres.x === undefined || pres.mode !== 'play') continue;
      seen.add(p.peer);
      let rp = this.remotes.get(p.peer);
      if (!rp) { if (!G.scene) continue; rp = new RemotePlayer(p.peer, pres); this.remotes.set(p.peer, rp); if (G.mode === 'play') HUD.toast(rp.name + ' arrived in Port Halcyon'); }
      else if (pres !== rp._last) rp.apply(pres);
      rp._last = pres;
    }
    for (const [k, rp] of this.remotes) if (!seen.has(k)) { rp.remove(); this.remotes.delete(k); if (G.mode === 'play') HUD.toast(rp.name + ' left the city'); }
    if (G.mode === 'title') titleStatus();
  },
  clearRemotes() { for (const rp of this.remotes.values()) rp.remove(); this.remotes.clear(); },
  update(raw) {
    for (const rp of this.remotes.values()) rp.tick(raw);
    if (!this.r) return;
    this.sendT += raw;
    if (this.sendT > 0.08) {
      this.sendT = 0; const P = G.player, c = P.inCar;
      const pres = { mode: 'play', nm: Player.pub(), lk: Player.look, x: +(c ? c.x : P.x).toFixed(2), y: +(c ? c.y : (P.ragdoll ? P.ragdoll.p[7] - 0.9 : P.y)).toFixed(2), z: +(c ? c.z : P.z).toFixed(2), h: +(c ? c.h : P.h).toFixed(3), hp: Math.round(P.alive ? P.hp : 0), w: Player.w.idx, am: Player.aiming || Player.fireHold > 0, car: c ? c.def.idx : -1, cc: c ? c.color : 0, vx: c ? +c.vx.toFixed(1) : 0, vz: c ? +c.vz.toFixed(1) : 0, sr: c ? !!Player.sirenOn : false, wl: Wanted.level, ps: PhonkSuit.on ? 1 : 0 };
      this.r.presence(pres).catch(() => { });
    }
    this.fxT += raw;
    if (this.fxQ.length && this.fxT > 0.12) { this.fxT = 0; const list = this.fxQ.splice(0, 6); this.r.emit('fx', { l: list }).catch(() => { }); if (this.fxQ.length > 30) this.fxQ.length = 0; }
    this.hitT += raw;
    if (this.hitAcc.size && this.hitT > 0.12) { this.hitT = 0; for (const [peer, h] of this.hitAcc) this.r.emit('hit', { to: peer, d: Math.round(h.d), w: h.w, n: Player.pub(), x: Math.round(G.player.x), z: Math.round(G.player.z) }).catch(() => { }); this.hitAcc.clear(); }
  },
  fx(o) { if (this.r) this.fxQ.push(o); },
  hitRemote(rp, dmg, wid) { if (!rp || !this.r) return; const a = this.hitAcc.get(rp.peer) || { d: 0, w: wid }; a.d += dmg; a.w = wid; this.hitAcc.set(rp.peer, a); Effects.blood(rp.x, rp.y + 1.2, rp.z, 0, 0); HUD.hitmark(); },
  ramRemote(car, rel) { if (car.remoteOwner) this.hitRemote(car.remoteOwner, rel * 1.5, 'car'); },
  boomNearMe() { },
  onHit(m) {
    const d = m.data || {}; if (!this.myPeer || d.to !== this.myPeer || !G.player.alive || G.mode !== 'play') return;
    const dmg = clamp(+d.d || 0, 0, 400); const P = G.player;
    const wasAlive = P.alive; Combat.damagePlayer(dmg, Number.isFinite(d.x) ? d.x : P.x + 1, Number.isFinite(d.z) ? d.z : P.z, 'remote');
    if (wasAlive && !P.alive) { const by = String(d.n || 'Someone').slice(0, 18); this.r.emit('kill', { by: m.peer, bn: by, vn: Player.pub() }).catch(() => { }); HUD.toast(by + ' took you out'); }
  },
  onKill(m) { const d = m.data || {}; if (m.sameTab) return; const bn = String(d.bn || 'Someone').slice(0, 18), vn = String(d.vn || 'Someone').slice(0, 18); if (d.by === this.myPeer) { HUD.toast('You took out ' + vn + ' (+$250)'); Player.addCash(250); G.stats.kills++; } else HUD.toast(bn + ' took out ' + vn); },
  onFx(m) {
    if (m.sameTab || G.mode !== 'play') return; const list = (m.data && Array.isArray(m.data.l)) ? m.data.l.slice(0, 8) : [];
    const ok = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    for (const f of list) {
      if (f.k === 's' && ok(f.o) && ok(f.t)) { const w = WEAPONS[f.w] || WPN.pistol; Effects.tracer(f.o[0], f.o[1], f.o[2], f.t[0], f.t[1], f.t[2]); Effects.muzzle(f.o[0], f.o[1], f.o[2]); Sound.shot(w, f.o[0], f.o[1], f.o[2]); Peds.alarm(f.o[0], f.o[2], 40); }
      else if (f.k === 'w' && f.d) this.applyWorld(f.d, true);
      else if (f.k === 'nova' && ok(f.o)) PhonkSuit.novaRemote(f.o, clamp(+f.r || 400, 50, 400));
      else if (f.k === 'b' && ok(f.o)) { Combat.pierce = f.pg === 1; try { Combat.explode(f.o[0], f.o[1], f.o[2], clamp(+f.r || 7, 1, 10), clamp(+f.d || 200, 0, 400), 'remote', null, true); } finally { Combat.pierce = false; } }
    }
  },
  /* world settings shared by everyone in the city: time of day + weather */
  worldInit() {
    // live updates ride the existing 'fx' topic (k: 'w'); late joiners read the shared db doc
    if (Save.mode === 'cloud' && Save.db && !this._wd) { this._wd = true; try { this.worldRef = Save.db.doc('live/world'); this.worldRef.onSnapshot((s) => { if (s.exists) this.applyWorld(s.data(), false); }, () => { }); } catch (e) { } }
  },
  applyWorld(d, live) {
    if (!d || typeof d !== 'object') return; const now = Date.now();
    if (Number.isFinite(d.time) && Number.isFinite(d.tAt) && d.tAt !== this._tAt && Math.abs(now - d.tAt) < 864e5) { this._tAt = d.tAt; G.time = mod(d.time + (now - d.tAt) / 1000 * (24 / 960), 24); if (live && d.by) HUD.toast(String(d.by).slice(0, 18) + ' changed the time of day'); }
    if (typeof d.weather === 'string' && ['clear', 'overcast', 'rain', 'storm'].includes(d.weather) && d.wAt !== this._wAt && now - d.wAt < 6 * 60e3) { this._wAt = d.wAt; World.setWeather(d.weather); if (now - d.wAt < 8000) World.weather.amt = World.weather.target; World.weather.t = Math.max(60, 360 - (now - d.wAt) / 1000); if (live && d.by) HUD.toast(String(d.by).slice(0, 18) + ' changed the weather: ' + d.weather); }
    this._world = Object.assign({}, this._world || {}, d);
  },
  setWorld(patch) {
    const now = Date.now(), d = Object.assign({}, this._world || {}, { by: Player.pub() });
    if (patch.time !== undefined) { d.time = patch.time; d.tAt = now; this._tAt = now; }
    if (patch.weather) { d.weather = patch.weather; d.wAt = now; this._wAt = now; World.setWeather(patch.weather); World.weather.amt = World.weather.target; }
    this._world = d;
    if (this.r) this.r.emit('fx', { l: [{ k: 'w', d }] }).catch(() => { });
    if (this.worldRef) this.worldRef.set(d).catch(() => { });
    if (!this.r && !this.worldRef) Admin.print('(Solo session — no one else is connected to sync with.)');
  },
  onChat(m) { const d = m.data || {}; const t = String(d.t || '').slice(0, 140); if (!t) return; if (t === this._mine && d.n === Player.pub() && Date.now() - this._mineT < 5000) return; HUD.chatLine(String(d.n || 'Someone').slice(0, 18), t); },
  chat(text) { this._mine = text.slice(0, 140); this._mineT = Date.now(); if (!this.r) return; this.r.emit('chat', { n: Player.pub(), t: text.slice(0, 140) }).catch(() => HUD.toast('Chat needs Contributor access to this page')); }
};

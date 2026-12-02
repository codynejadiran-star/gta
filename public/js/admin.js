'use strict';
/* ================= Admin console (code: Phonk) ================= */
const Admin = {
  unlocked: false, open: false, god: false, infAmmo: false, noWanted: false, speed: false, jump: false, boom: false, turbo: false, aimbot: false, phonk: false, lastBoom: 0, log: [],
  CODE: 'phonk',
  toggleOpen() { this.open ? this.close() : this.show(); },
  show() {
    if (G.mode !== 'play') return;
    if (HUD.modalOpen && !this.open) return;
    this.open = true; this.wasPaused = G.paused; G.paused = true; HUD.modalOpen = true; if (document.pointerLockElement) document.exitPointerLock();
    $('pause').style.display = 'none'; $('console').style.display = 'flex'; this.render();
  },
  close() { this.open = false; $('console').style.display = 'none'; HUD.modalOpen = false; Input.typing = false; G.paused = false; lockPointer(); },
  tryCode(v) {
    if (String(v).trim().toLowerCase() === this.CODE) { this.unlocked = true; Sound.pass(); this.print('Access granted for this session. Personal cheats only affect you; time & weather change the whole city.'); this.render(); }
    else { Sound.fail(); const e = $('acCodeErr'); if (e) { e.textContent = 'Wrong code.'; } }
  },
  print(t) { this.log.push(t); if (this.log.length > 40) this.log.shift(); const o = $('acLog'); if (o) { o.textContent = this.log.join('\n'); o.scrollTop = 1e6; } },
  render() {
    const b = $('consoleBody');
    if (!this.unlocked) {
      b.innerHTML = `<p class="muted">This console is password-protected. Enter the password to unlock it for this session.</p><input id="acCode" type="password" placeholder="Code" autocomplete="off"><button id="acGo">Unlock</button><div id="acCodeErr" style="color:#ff7675;margin-top:8px;font-size:13px"></div>`;
      const i = $('acCode'); this.bindInput(i, (v) => this.tryCode(v)); $('acGo').onclick = () => this.tryCode(i.value); setTimeout(() => i.focus(), 20); return;
    }
    const tog = (k, label) => `<button class="tog ${this[k] ? 'on' : ''}" data-tog="${k}">${label}: ${this[k] ? 'ON' : 'OFF'}</button>`;
    const tier = (c) => speedTier(c);
    const tierName = ['Common · slow', 'Uncommon · quick', 'Rare · fast', 'Epic · very fast', 'Legendary · hypercar', 'Mythic · the fastest (rarest)'];
    const tierCol = ['#9aa3b2', '#74b9ff', '#ffb74d', '#33e0ff', '#ffb030', '#7ff6ff'];
    const sorted = [...CARS].sort((a, b) => tier(a) - tier(b) || a.vmax - b.vmax || a.price - b.price || a.name.localeCompare(b.name));
    let lastT = -1; const cars = sorted.map(c => { const t = tier(c); const head = t !== lastT ? `<div class="cartier" style="color:${tierCol[t]}">${tierName[t]}</div>` : ''; lastT = t; return head + `<button class="carb" data-car="${c.id}" style="border-left:3px solid ${tierCol[t]}">${c.name}<small>${c.price ? fmtMoney(c.price) : 'not for sale'} · ${Math.round(c.vmax * 3.6)} km/h</small></button>`; }).join('');
    const tps = Object.entries(World.locs).map(([k, l]) => `<button data-tp="${k}">${l.name}</button>`).join('') + `<button data-tp="waypoint">Map waypoint</button><button data-tp="pier">End of the pier</button><button data-tp="downtown">Downtown rooftop</button>`;
    b.innerHTML = `
      <div class="acgrid">
        <div class="acsec"><h4>Everything <span class="me">ONLY YOU</span></h4><button class="big" data-a="everything">Give me EVERYTHING</button><div class="muted">All guns maxed, $10M, every property, every car (incl. the flying Aerovane) in your garages, full armor, god mode. Nobody else gets anything.</div></div>
        <div class="acsec"><h4>Arsenal <span class="me">ONLY YOU</span></h4><button data-a="guns">All weapons + max ammo</button><button data-a="ammo">Refill ammo</button><button data-a="armor">Health + armor</button>${tog('aimbot', 'Aimbot (lock-on)')}${tog('infAmmo', 'Infinite ammo')}${tog('boom', 'Explosive bullets')}</div>
        <div class="acsec"><h4>Money <span class="me">ONLY YOU</span></h4><button data-cash="100000">+$100K</button><button data-cash="1000000">+$1M</button><button data-cash="10000000">+$10M</button></div>
        <div class="acsec"><h4>Player</h4>${tog('god', 'God mode')}${tog('speed', 'Super speed')}${tog('jump', 'Super jump')}${tog('noWanted', 'Never wanted')}</div>
        <div class="acsec"><h4>Wanted level</h4><div class="row">${[0, 1, 2, 3, 4, 5].map(n => `<button data-wl="${n}">${n}★</button>`).join('')}</div></div>
        <div class="acsec"><h4>Vehicles</h4>${tog('turbo', 'Turbo (your car)')}<button data-a="garage">Every property + every car</button><button data-a="fix">Repair my car</button><button data-a="boomcars">Blow up nearby cars</button><button data-a="clear">Clear the area</button></div>
        <div class="acsec wide"><h4>Spawn a car (you'll be put in the driver's seat)</h4><div class="cars">${cars}</div></div>
        <div class="acsec wide"><h4>Teleport</h4><div class="cars">${tps}</div></div>
        <div class="acsec"><h4>Weather <span class="uni">EVERYONE</span></h4><div class="row">${['clear', 'overcast', 'rain', 'storm'].map(w => `<button data-wx="${w}">${w}</button>`).join('')}</div></div>
        <div class="acsec"><h4>Time of day <span class="uni">EVERYONE</span></h4><input type="range" id="acTime" min="0" max="23.9" step="0.1" value="${G.time.toFixed(1)}"><div class="muted" id="acTimeL">${this.clock()}</div></div>
        <div class="acsec" style="border-color:#7b2fd0;background:rgba(123,47,208,.12)"><h4 style="color:#c77dff">Phonk powers <span class="me">ONLY YOU</span></h4>${tog('phonk', 'Phonk Suit')}<div class="muted">100x health (not invincible) · foot thrusters + hand blasters. Space fly · Shift boost · C descend · LMB blast · X phonk beam · Z phonk nova. Blasts hurt players even in god mode.</div></div>
        <div class="acsec"><h4>Military</h4><button data-a="tank">Spawn a tank</button><button data-tp="fort">Teleport to Fort Garrison</button><div class="muted">In a tank: mouse aims the turret, left click fires the cannon.</div></div>
        <div class="acsec"><h4>Missions</h4><button data-a="passjob">Pass current job</button><button data-a="unlockstory">Unlock all story jobs</button><button data-a="resetstory">Restart story</button><button data-a="phonkskip">Skip to the Gods of Phonk</button><button data-a="phonkreset">Restart Chapter II</button><button data-a="warskip">Skip to the War for Phonk</button></div>
        <div class="acsec"><h4>Events <span class="me">ONLY YOU</span></h4><button data-a="meridian">Summon the Aurelian Meridian</button><button data-a="halo">Summon the Aether Halo</button><div class="muted">Normally appears once a day for 30 seconds.</div></div>
      </div>
      <h4 style="margin:14px 0 6px">Command line <span class="muted">(type "help")</span></h4>
      <pre id="acLog"></pre><input id="acCmd" placeholder="e.g. car zenith · give minigun · cash 500000 · tp lounge · god" autocomplete="off">`;
    this.print('');
    b.querySelectorAll('[data-tog]').forEach(e => e.onclick = () => { this.setFlag(e.dataset.tog, !this[e.dataset.tog]); this.render(); });
    b.querySelectorAll('[data-a]').forEach(e => e.onclick = () => { this.action(e.dataset.a); this.render(); });
    b.querySelectorAll('[data-cash]').forEach(e => e.onclick = () => { Player.addCash(+e.dataset.cash); this.print('+' + fmtMoney(+e.dataset.cash)); Save.dirty = true; });
    b.querySelectorAll('[data-wl]').forEach(e => e.onclick = () => { const n = +e.dataset.wl; if (n) { this.setFlag('noWanted', false); } Wanted.set(n); if (!n) Wanted.clear(); this.print('Wanted level ' + n); this.render(); });
    b.querySelectorAll('[data-car]').forEach(e => e.onclick = () => { this.spawnCar(e.dataset.car); this.close(); });
    b.querySelectorAll('[data-wx]').forEach(e => e.onclick = () => { Net.setWorld({ weather: e.dataset.wx }); this.print('Weather for everyone: ' + e.dataset.wx); });
    b.querySelectorAll('[data-tp]').forEach(e => e.onclick = () => { if (this.teleport(e.dataset.tp)) this.close(); });
    $('acTime').oninput = (e) => { G.time = +e.target.value; $('acTimeL').textContent = this.clock(); clearTimeout(this._tt); this._tt = setTimeout(() => { Net.setWorld({ time: G.time }); this.print('Time set for everyone: ' + this.clock()); }, 350); };
    this.bindInput($('acCmd'), (v) => { this.command(v); $('acCmd').value = ''; });
    setTimeout(() => $('acCmd') && $('acCmd').focus(), 20);
  },
  clock() { const h = Math.floor(G.time), m = Math.floor((G.time % 1) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); },
  bindInput(i, onEnter) {
    i.addEventListener('focus', () => { Input.typing = true; Input.keys = {}; });
    i.addEventListener('blur', () => { Input.typing = false; });
    i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') onEnter(i.value); if (e.key === 'Escape' || e.code === 'Backquote') { e.preventDefault(); this.close(); } });
  },
  setFlag(k, v) {
    this[k] = v; this.print(k + ': ' + (v ? 'ON' : 'OFF'));
    if (k === 'god') G.godMode = v;
    if (k === 'phonk') PhonkSuit.set(v);
    if (k === 'aimbot') { G.aimAssist = v; if (!v && typeof Player !== 'undefined') Player.lock = null; }
    if (k === 'noWanted') { G.noWanted = v; if (v) Wanted.clear(); }
  },
  giveAllGuns() { for (const w of WEAPONS) { Player.giveWeapon(w.id, w.maxAmmo || 0); if (w.mag) Player.mag[w.id] = w.mag; if (w.maxAmmo) Player.ammo[w.id] = w.maxAmmo; } HUD.weaponChanged(); },
  action(a) {
    const P = G.player;
    if (a === 'everything') { this.giveAllGuns(); Player.addCash(10000000); this.action('garage'); P.hp = 100; P.armor = 100; this.setFlag('god', true); Player.equip('minigun'); this.print('You have everything. Go wild.'); }
    if (a === 'guns') { this.giveAllGuns(); this.print('All ' + WEAPONS.length + ' weapons, fully loaded.'); }
    if (a === 'ammo') { for (const id in Player.owned) { const w = WPN[id]; if (w.mag) Player.mag[id] = w.mag; if (w.maxAmmo) Player.ammo[id] = w.maxAmmo; } this.print('Ammo refilled.'); }
    if (a === 'armor') { P.hp = 100; P.armor = 100; this.print('Health and armor full.'); }
    if (a === 'garage') { for (const p of PROPERTIES) if (!Player.props.includes(p.id)) Player.props.push(p.id); Props.refresh(); let n = 0; for (const c of [...CARS].sort((a, b) => (b.best ? 2 : b.buyOnly ? 1 : 0) - (a.best ? 2 : a.buyOnly ? 1 : 0) || (b.price || 0) - (a.price || 0))) if (!Player.ownedCars.some(o => o.id === c.id)) { const p = Props.firstFree(); if (!p) break; Player.ownedCars.push({ id: c.id, color: c.colors[0], prop: p }); n++; } this.print('All properties owned; ' + n + ' cars added across your garages.'); }
    if (a === 'fix') { const c = P.inCar; if (c && !c.exploded) { c.hp = c.maxHp; c.burnT = 0; c.fixTyres && c.fixTyres(); this.print('Car repaired.'); } else this.print('Get in a car first.'); }
    if (a === 'boomcars') { let n = 0; for (const c of [...Vehicles.list]) if (c !== P.inCar && !c.remote && !c.exploded && dist2(c.x, c.z, P.x, P.z) < 60 * 60) { c.explode('admin'); n++; } this.print(n + ' cars detonated.'); }
    if (a === 'clear') { for (const c of [...Vehicles.list]) if (c !== P.inCar && !c.mission && !c.remote && !c.owned) c.remove(); for (const p of [...Peds.list]) if (!p.mission && p.type !== 'russel') p.remove(); Wanted.clear(); this.print('Area cleared.'); }
    if (a === 'tank') { this.spawnCar('tank'); this.close(); return; }
    if (a === 'meridian') { Meridian.end(); Meridian.start('meridian'); this.close(); return; }
    if (a === 'halo') { Meridian.end(); Meridian.start('halo'); this.close(); return; }
    if (a === 'passjob') { if (Missions.active) { Missions.complete(); this.print('Job passed.'); } else this.print('No job is active.'); }
    if (a === 'unlockstory') { if (Missions.active) Missions.fail('Skipped'); Missions.storyIdx = STORY.length; this.print('Story complete — Russel offers odd jobs now.'); }
    if (a === 'phonkskip') { if (Missions.active) Missions.fail('Skipped'); Missions.storyIdx = STORY.length; this.print('Story complete — the Gods of Phonk are in Central Park.'); }
    if (a === 'warskip') { if (Missions.active) Missions.fail('Skipped'); Missions.storyIdx = STORY.length; Phonk.idx = PHONK_STORY.length; Phonk.warDone = false; Council.teased = true; this.print('Chapter II complete — call Russel (J) for the final mission.'); }
    if (a === 'phonkreset') { if (Missions.active && Missions.active.phonk) Missions.fail('Reset'); Phonk.idx = 0; this.print('Chapter II restarted.'); }
    if (a === 'resetstory') { if (Missions.active) Missions.fail('Reset'); Missions.storyIdx = 0; this.print('Story restarted from job 1.'); }
    Save.dirty = true;
  },
  spawnCar(id) {
    const P = G.player; if (P.inCar) Player.exitCar(true);
    const sh = Math.sin(P.h), ch = Math.cos(P.h);
    let x = P.x + sh * 4, z = P.z + ch * 4; const r = World.collideCircle(x, z, 1.4, 0.2); x = r.x; z = r.z;
    const d = CAR[id]; const c = Vehicles.add(new Car(id, x, z, P.h, d.colors[0])); c.owned = true;
    P.x = c.x; P.z = c.z; Player.enterNearestCar(); this.print('Spawned ' + d.name + '.'); return c;
  },
  teleport(k) {
    const P = G.player; let x, z;
    if (k === 'waypoint') { if (!G.waypoint) { this.print('Set a waypoint on the map (M) first.'); return false; } x = G.waypoint.x; z = G.waypoint.z; }
    else if (k === 'pier') { x = 0; z = PIER.z1 - 16; }
    else if (k === 'fort') { x = FORT.cx + 3.5; z = FORT.cz - 30; }
    else if (k === 'downtown') { let best = null; for (const b of World.builds) if (!b.circle && (!best || b.h > best.h)) best = b; x = (best.minX + best.maxX) / 2; z = (best.minZ + best.maxZ) / 2; if (P.inCar) Player.exitCar(true); P.x = x; P.z = z; P.y = best.h + 0.2; P.vy = 0; this.print('Enjoy the view.'); return true; }
    else { const l = World.locs[k]; if (!l) return false; x = l.x + l.ox * 2; z = l.z + l.oz * 2; }
    const r = World.collideCircle(x, z, P.inCar ? 1.5 : 0.5, 0); x = r.x; z = r.z;
    if (P.inCar) { const c = P.inCar; c.x = x; c.z = z; c.y = World.groundY(x, z); c.vx = c.vz = c.w = 0; } else { P.x = x; P.z = z; P.y = World.groundY(x, z); P.vy = 0; }
    this.print('Teleported.'); return true;
  },
  command(line) {
    const [cmd, ...args] = line.trim().split(/\s+/); const arg = args.join(' ').toLowerCase(); if (!cmd) return;
    this.print('> ' + line);
    const c = cmd.toLowerCase(), find = (list, q) => list.find(o => o.id === q) || list.find(o => o.name.toLowerCase().includes(q));
    if (c === 'help') this.print('everything · give all|<weapon> · ammo · cash <n> · car <name> · tank · cars · garage · god · aimbot · phonk · ammoinf · boom · speed · jump · turbo · nowanted · wanted <0-5> · heal · fix · tp <place|waypoint|fort> · time <0-24> · clear · pass · weapons');
    else if (c === 'everything') this.action('everything');
    else if (c === 'give') { if (arg === 'all' || !arg) this.action('guns'); else { const w = find(WEAPONS, arg); if (w) { Player.giveWeapon(w.id, w.maxAmmo || 0); if (w.mag) Player.mag[w.id] = w.mag; Player.equip(w.id); this.print('Given ' + w.name); } else this.print('Unknown weapon. Try "weapons".'); } }
    else if (c === 'weapons') this.print(WEAPONS.map(w => w.id).join(', '));
    else if (c === 'cars') this.print(CARS.map(k => k.id).join(', '));
    else if (c === 'ammo') this.action('ammo');
    else if (c === 'cash' || c === 'money') { const n = Math.min(1e9, Math.max(0, parseInt(args[0], 10) || 1000000)); Player.addCash(n); this.print('+' + fmtMoney(n)); }
    else if (c === 'car' || c === 'spawn') { const d = find(CARS, arg || 'zenith'); if (d) { this.spawnCar(d.id); this.close(); } else this.print('Unknown car. Try "cars".'); }
    else if (c === 'garage') this.action('garage');
    else if (['god', 'boom', 'speed', 'jump', 'turbo', 'aimbot', 'phonk'].includes(c)) this.setFlag(c, !this[c]);
    else if (c === 'aim' || c === 'aimassist') this.setFlag('aimbot', !this.aimbot);
    else if (c === 'ammoinf' || c === 'infammo') this.setFlag('infAmmo', !this.infAmmo);
    else if (c === 'nowanted') this.setFlag('noWanted', !this.noWanted);
    else if (c === 'wanted') { const n = clamp(parseInt(args[0], 10) || 0, 0, 5); if (n) this.setFlag('noWanted', false); Wanted.set(n); if (!n) Wanted.clear(); this.print('Wanted ' + n); }
    else if (c === 'heal') this.action('armor');
    else if (c === 'fix') this.action('fix');
    else if (c === 'clear') this.action('clear');
    else if (c === 'pass') this.action('passjob');
    else if (c === 'weather') { const w = ['clear', 'overcast', 'rain', 'storm'].includes(arg) ? arg : 'rain'; Net.setWorld({ weather: w }); this.print('Weather for everyone: ' + w); }
    else if (c === 'halo') { Meridian.end(); Meridian.start('halo'); this.print('Summoned the Aether Halo.'); this.close(); }
    else if (c === 'meridian') { Meridian.end(); Meridian.start('meridian'); this.print('Summoned the Aurelian Meridian (30-second event).'); this.close(); }
    else if (c === 'time') { G.time = clamp(parseFloat(args[0]) || 12, 0, 23.99); Net.setWorld({ time: G.time }); this.print('Time for everyone: ' + this.clock()); }
    else if (c === 'tank') { this.spawnCar('tank'); this.close(); }
    else if (c === 'tp' && /fort|base|garrison|army|military/.test(arg)) { if (this.teleport('fort')) this.close(); }
    else if (c === 'tp') { const k = Object.keys(World.locs).find(k => k.includes(arg) || World.locs[k].name.toLowerCase().includes(arg)) || (arg.startsWith('way') ? 'waypoint' : arg); if (this.teleport(k)) this.close(); }
    else this.print('Unknown command. Type "help".');
    Save.dirty = true; if (this.open && c !== 'help' && c !== 'weapons' && c !== 'cars') { const keep = this.log.slice(); this.render(); this.log = keep; this.print(''); this.log.pop(); }
  }
};
addEventListener('keydown', (e) => { if (e.code === 'Backquote' && !Input.typing && G.mode === 'play') { e.preventDefault(); Admin.toggleOpen(); } });

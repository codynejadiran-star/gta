'use strict';
/* ================= HUD, weapon wheel, menus, shops, creator ================= */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HUD = {
  wheelOpen: false, modalOpen: false, helps: {}, toasts: [], zoom: 22, wheelSel: 0, wheelVec: { x: 0, y: 0 }, wheelPick: {},
  init() {
    this.mini = $('minimap').getContext('2d');
    const wheel = $('wheelSlots'); wheel.innerHTML = '';
    WHEEL_CATS.forEach((c, i) => { const a = i / 8 * TAU; const d = document.createElement('div'); d.className = 'slot'; d.id = 'slot' + i; d.style.left = (50 + Math.sin(a) * 37) + '%'; d.style.top = (50 - Math.cos(a) * 37) + '%'; d.innerHTML = `<div class="cat">${c}</div><div class="wn" id="slotn${i}">—</div><div class="am" id="slota${i}"></div>`; wheel.appendChild(d); });
    $('pauseResume').onclick = () => this.pause(false);
    $('pauseMap').onclick = () => this.openMap();
    $('pauseSave').onclick = async () => { $('pauseSave').textContent = 'Saving…'; await Save.save('manual', true); $('pauseSave').textContent = 'Saved ✓'; setTimeout(() => $('pauseSave').textContent = 'Save game', 1500); };
    $('pauseBoard').onclick = () => this.showBoard();
    $('pauseReplay').onclick = () => this.replayMenu();
    $('pauseHelp').onclick = () => this.modal('Controls', CONTROLS_HTML);
    $('pauseSettings').onclick = () => this.settings();
    $('pauseAdmin').onclick = () => { this.pause(false); Admin.show(); };
    $('bigmapCanvas').addEventListener('click', (e) => this.mapClick(e));
    $('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const t = e.target.value.trim(); if (t) this.sendChat(t); e.target.value = ''; this.closeChat(); } if (e.key === 'Escape') this.closeChat(); e.stopPropagation(); });
    addEventListener('keydown', (e) => {
      if (G.mode !== 'play') return;
      if (e.code === 'Escape' && Admin.open) { Admin.close(); e.preventDefault(); return; }
      if (Phone.open && !Input.typing && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); if (e.code === 'Escape') Phone.close(); else Phone.back(); return; }
      if (e.code === 'KeyK' && !Input.typing && !this.modalOpen) { e.preventDefault(); Phone.toggle(); return; }
      if (e.code === 'Escape' && this.modalOpen) { this.closeModal(); e.preventDefault(); return; }
      if (e.code === 'Escape' && $('bigmap').style.display === 'flex') { this.closeMap(); return; }
      if (e.code === 'KeyM' && !Input.typing) { if ($('bigmap').style.display === 'flex') this.closeMap(); else this.openMap(); }
      if (e.code === 'KeyT' && !Input.typing && !this.modalOpen && G.mode === 'play') { e.preventDefault(); this.openChat(); }
      if (e.code === 'KeyP' && !Input.typing) { Phone.close(); this.pause(!G.paused); }
    });
  },
  /* ----- small widgets ----- */
  help(msg, key = 'misc') { if (msg) this.helps[key] = msg; else delete this.helps[key]; const m = this.helps.mission || this.helps.interact || this.helps.misc || Object.values(this.helps)[0]; const el = $('help'); if (m) { el.textContent = m; el.style.display = 'block'; } else el.style.display = 'none'; },
  toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; $('toasts').appendChild(d); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 3800); },
  big(title, sub, color) { const b = $('big'); b.innerHTML = `<div class="bt" style="color:${color}">${esc(title)}</div><div class="bs">${esc(sub || '')}</div>`; b.style.display = 'flex'; },
  hideBig() { $('big').style.display = 'none'; },
  banner(title, sub, color = '#f1c40f') { const b = $('banner'); b.innerHTML = `<div class="t" style="color:${color}">${esc(title)}</div><div class="s">${esc(sub || '')}</div>`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); },
  objective(t) { const o = $('objective'); if (t) { o.innerHTML = t; o.style.display = 'block'; } else o.style.display = 'none'; },
  combo(text, col) { const el = $('combo'); if (!el) return; clearTimeout(this._cmbT); if (!text) { el.style.opacity = 0; return; } el.textContent = text; el.style.color = col || '#ffd166'; el.style.opacity = 1; this._cmbT = setTimeout(() => el.style.opacity = 0, 2200); },
  timer(s) { const el = $('timer'); if (s == null) { el.style.display = 'none'; return; } el.style.display = 'block'; const m = Math.floor(s / 60), ss = Math.floor(s % 60); el.textContent = m + ':' + String(ss).padStart(2, '0'); el.style.color = s < 15 ? '#ff6b6b' : '#fff'; },
  subtitle(who, text, dur = 4) { if (/\((text|radio)\)/.test(who) && typeof Phone !== 'undefined') Phone.logMsg(who.replace(/\s*\((text|radio)\)/, ''), text); const s = $('subtitle'); s.innerHTML = `<b>${esc(who)}:</b> ${esc(text)}`; s.style.display = 'block'; clearTimeout(this._subT); this._subT = setTimeout(() => s.style.display = 'none', dur * 1000); },
  cashPulse(n) { const d = document.createElement('div'); d.className = 'cashdelta ' + (n >= 0 ? 'pos' : 'neg'); d.textContent = (n >= 0 ? '+' : '−') + fmtMoney(Math.abs(n)); $('cashfx').appendChild(d); setTimeout(() => d.remove(), 1800); },
  hurt(ang) { const h = $('hurt'); const rel = angDiff(Cam.yaw, ang); h.style.transform = `rotate(${-rel}rad)`; h.style.opacity = 1; clearTimeout(this._hurtT); this._hurtT = setTimeout(() => h.style.opacity = 0, 450); $('vignette').style.opacity = 0.7; setTimeout(() => $('vignette').style.opacity = 0, 250); },
  flashStars() { const s = $('stars'); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); },
  weaponChanged() { $('weapon').classList.remove('pop'); void $('weapon').offsetWidth; $('weapon').classList.add('pop'); },
  carName(n) { const c = $('carname'); c.textContent = n; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); },
  /* ----- per-frame ----- */
  update(dt) {
    const P = G.player;
    $('hpfill').style.width = clamp(P.hp, 0, 100) + '%'; $('bars').classList.toggle('low', P.hp < 30 && P.alive);
    $('arfill').style.width = clamp(P.armor, 0, 100) + '%'; $('stfill').style.width = clamp(Player.stamina, 0, 100) + '%'; $('stseg').classList.toggle('tired', Player.tired);
    if (G.frame % 15 === 0) {
      const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z; const dname = World.districtAt(px, pz), st = World.streetAt(px, pz);
      $('street').textContent = st; $('district').textContent = dname;
      const h = Math.floor(G.time), m = Math.floor((G.time % 1) * 60); $('clock').textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
      if (dname !== this._dist) { if (this._dist) { const a = $('areaPop'); a.innerHTML = `<div class="a1">${esc(dname)}</div><div class="a2">${esc(st)}</div>`; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); } this._dist = dname; }
    }
    const lk = $('lockMark'), L = Player.lock;
    if (L && L.alive && !G.paused) { const v = new THREE.Vector3(L.x, L.y + 2.05, L.z).project(G.camera); if (v.z < 1) { lk.style.display = 'block'; lk.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; lk.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; lk.className = (L.hostile || L.type === 'cop' && Wanted.level) ? 'hostile' : ''; } else lk.style.display = 'none'; } else lk.style.display = 'none';
    $('cash').textContent = fmtMoney(Player.cash);
    let st = ''; for (let i = 0; i < 5; i++) st += `<span class="${i < Wanted.level ? (Wanted.searching && Math.floor(G.t * 3) % 2 ? 'on dim' : 'on') : ''}">★</span>`; $('stars').innerHTML = st;
    const w = Player.w; let am = '';
    if (w.type === 'gun' || w.type === 'rocket') am = Player.reloadT > 0 ? 'RELOADING' : `${Player.mag[w.id] || 0} <small>/ ${Player.ammo[w.id] || 0}</small>`;
    else if (w.type === 'throw') am = `× ${Player.ammo[w.id] || 0}`;
    $('weapon').innerHTML = `<div class="wname">${w.name}</div><div class="wammo">${am}</div>`;
    const inCar = !!P.inCar;
    $('speedo').style.display = inCar ? 'block' : 'none';
    if (inCar) { const c = P.inCar; const kmh = Math.round(Math.abs(c.fwdSpeed) * 3.6); $('spdv').textContent = kmh; $('carhp').style.width = clamp(c.hp / c.maxHp * 100, 0, 100) + '%'; $('carhp').style.background = c.hp / c.maxHp < 0.3 ? '#e74c3c' : '#f1c40f'; }
    const scoped = Player.scoped && !inCar;
    $('scope').style.display = scoped ? 'block' : 'none';
    if (scoped && Input.mouse.wheel) this.zoom = clamp(this.zoom + Input.mouse.wheel * 4, 8, 40);
    const showX = !scoped && P.alive && (Player.aiming || Player.fireHold > 0 || (!inCar && w.type !== 'melee') || (inCar && Player.aiming));
    $('cross').style.display = showX ? 'block' : 'none';
    if (showX) { const s = 8 + Player.spreadMul() * (w.spread || 0) * 300 * (w.type === 'gun' ? 1 : 0); $('cross').style.setProperty('--gap', clamp(s, 6, 40) + 'px'); }
    $('netstat').textContent = Net.r ? `● ONLINE · ${Net.remotes.size + 1} in city` : '○ Solo';
    $('netstat').className = Net.r ? 'on' : '';
    if (G.frame % 2 === 0) this.drawMinimap();
  },
  drawMinimap() {
    const g = this.mini, S = 300, SH = 190, P = G.player, cx = S / 2, cy = SH * 0.64;
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    const sc = P.inCar ? lerp(1.4, 0.75, clamp(P.inCar.speed / 40, 0, 1)) : 1.6;
    const th = Cam.yaw - Math.PI;
    g.save(); g.fillStyle = '#1d4e73'; g.fillRect(0, 0, S, SH);
    g.translate(cx, cy); g.rotate(th); g.scale(sc / CITY.MK, sc / CITY.MK); g.translate(-(px + CITY.MX) * CITY.MK, -(pz + CITY.MZ) * CITY.MK);
    g.drawImage(World.mapCanvas, 0, 0);
    if (G.waypoint) { g.strokeStyle = '#c56cf0'; g.lineWidth = 3 * CITY.MK / sc; g.beginPath(); g.moveTo((px + CITY.MX) * CITY.MK, (pz + CITY.MZ) * CITY.MK); g.lineTo((G.waypoint.x + CITY.MX) * CITY.MK, (G.waypoint.z + CITY.MZ) * CITY.MK); g.stroke(); }
    g.restore();
    const cs = Math.cos(th), sn = Math.sin(th), R = 1e9;
    const toS = (x, z) => { const dx = (x - px) * sc, dz = (z - pz) * sc; return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; };
    const blip = (x, z, col, label, edge, size = 6) => {
      let [sx, sy] = toS(x, z); const out = sx < 8 || sx > S - 8 || sy < 8 || sy > SH - 8;
      if (out) { if (!edge) return; const dx = sx - cx, dy = sy - cy; const k = Math.min((dx > 0 ? S - 10 - cx : cx - 10) / Math.abs(dx || 1e-6), (dy > 0 ? SH - 10 - cy : cy - 10) / Math.abs(dy || 1e-6)); sx = cx + dx * k; sy = cy + dy * k; }
      g.fillStyle = col; g.beginPath(); g.arc(sx, sy, size, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke();
      if (label) { g.fillStyle = '#000'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, sx, sy + 0.5); }
    };
    for (const k in World.locs) { const l = World.locs[k]; blip(l.x, l.z, l.blip, l.icon, k === 'lounge' && !Missions.active, k === 'lounge' ? 7 : 6); }
    { const b = Base.blip(); blip(b.x, b.z, b.color, b.label, false, 6); } for (const b of Phonk.blips()) blip(b.x, b.z, b.color, b.label, !Missions.active && !Phonk.done(), 7);
    if (G.waypoint) blip(G.waypoint.x, G.waypoint.z, '#c56cf0', 'W', true);
    for (const b of Missions.blips()) blip(b.x, b.z, b.color, b.label || '', true, b.size || 6);
    for (const b of Props.blips()) blip(b.x, b.z, b.color, b.label, false, 6);
    if (Wanted.level && Wanted.searching) { const L = Wanted.lastSeen, K = CITY.MK; g.save(); g.translate(cx, cy); g.rotate(th); g.scale(sc / K, sc / K); g.translate(-(px + CITY.MX) * K, -(pz + CITY.MZ) * K); g.beginPath(); g.arc((L.x + CITY.MX) * K, (L.z + CITY.MZ) * K, Wanted.searchR() * K, 0, TAU); g.fillStyle = Math.floor(G.t * 2) % 2 ? 'rgba(60,120,255,.22)' : 'rgba(255,50,50,.22)'; g.fill(); g.lineWidth = 2 * K / sc; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke(); g.restore(); }
    for (const b of Racing.blips()) blip(b.x, b.z, b.color, b.label || '', !b.near, b.size || 6);
    for (const b of Oddballs.blips()) blip(b.x, b.z, b.color, b.label || '', false, b.size || 6);
    for (const b of Activities.blips()) blip(b.x, b.z, b.color, b.label || '', !b.near && !b.noEdge, b.size || 7);
    { const mb = Meridian.blip(); if (mb) { const halo = Meridian.car.def.id === 'halo'; blip(mb.x, mb.z, Math.floor(G.t * 6) % 2 ? (halo ? '#7ff6ff' : '#ffb030') : '#ffffff', '★', true, 8); } }
    const flash = Math.floor(G.t * 4) % 2;
    for (const c of Vehicles.list) if (c.ai && c.ai.mode === 'police') blip(c.x, c.z, flash ? '#ff3b3b' : '#3b7bff', '', false, 4);
    for (const p of Peds.list) if (p.alive && p.type === 'cop' && Wanted.level) blip(p.x, p.z, p.soldier ? '#9ccc65' : (flash ? '#3b7bff' : '#ff3b3b'), '', false, 3);
    for (const p of Peds.list) if (p.alive && p.gang) blip(p.x, p.z, p.hostile ? '#ff3b3b' : GANGS[p.gang].blip, '', false, p.hostile ? 3 : 2.5);
    for (const c of Vehicles.list) if (c.isMilitary && !c.exploded) blip(c.x, c.z, '#7cb342', '', false, 5);
    for (const r of Net.remotes.values()) blip(r.x, r.z, '#48dbfb', '', true, 5);
    // player arrow
    const ph = P.inCar ? P.inCar.h : P.h; const a = Math.atan2(Math.sin(ph), Math.cos(ph));
    const fx = Math.sin(a), fz = Math.cos(a); const ax = fx * cs - fz * sn, ay = fx * sn + fz * cs;
    g.save(); g.translate(cx, cy); g.rotate(Math.atan2(ay, ax) + Math.PI / 2);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
    // north marker
    const [nx, ny] = (() => { const dx = -sn, dy = cs * -1; const k = Math.min((dx > 0 ? S - 12 - cx : cx - 12) / Math.abs(dx || 1e-6), (dy > 0 ? SH - 12 - cy : cy - 12) / Math.abs(dy || 1e-6)); return [cx + dx * k, cy + dy * k]; })();
    g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny);
    $('radarFrame').className = Wanted.level ? (flash ? 'wanted r' : 'wanted b') : '';
  },
  /* ----- weapon wheel ----- */
  wheelTick() {
    if (G.mode !== 'play' || G.paused || this.modalOpen) { if (this.wheelOpen) this.closeWheel(false); return; }
    const down = Input.down('Tab') || Input.down('KeyQ');
    if (down && !this.wheelOpen && G.player.alive) this.openWheel();
    else if (!down && this.wheelOpen) this.closeWheel(true);
    if (!this.wheelOpen) return;
    this.wheelVec.x += Input.mouse.dx; this.wheelVec.y += Input.mouse.dy;
    const l = Math.hypot(this.wheelVec.x, this.wheelVec.y); if (l > 120) { this.wheelVec.x *= 120 / l; this.wheelVec.y *= 120 / l; }
    if (l > 25) { const a = Math.atan2(this.wheelVec.x, -this.wheelVec.y); this.wheelSel = mod(Math.round(a / (TAU / 8)), 8); }
    if (Input.mouse.wheel) { const list = Player.ownedList().filter(w => w.cat === this.wheelSel); if (list.length > 1) { let i = list.findIndex(w => w.id === this.wheelPick[this.wheelSel]); i = mod(i + Input.mouse.wheel, list.length); this.wheelPick[this.wheelSel] = list[i].id; } }
    this.renderWheel();
  },
  openWheel() {
    this.wheelOpen = true; G.timeScale = 0.25; $('wheel').style.display = 'flex'; this.wheelVec = { x: 0, y: 0 }; this.wheelSel = Player.w.cat;
    for (let c = 0; c < 8; c++) { const list = Player.ownedList().filter(w => w.cat === c); if (!list.find(w => w.id === this.wheelPick[c])) this.wheelPick[c] = list.length ? (list.find(w => w.id === Player.cur) || list[0]).id : null; }
    this.renderWheel();
  },
  closeWheel(apply) { this.wheelOpen = false; if (!G.player || G.player.alive) G.timeScale = 1; $('wheel').style.display = 'none'; if (apply) { const id = this.wheelPick[this.wheelSel]; if (id && Player.hasAmmo(id)) Player.equip(id); } },
  renderWheel() {
    for (let c = 0; c < 8; c++) {
      const id = this.wheelPick[c], w = id ? WPN[id] : null; const n = Player.ownedList().filter(q => q.cat === c).length;
      $('slot' + c).className = 'slot' + (c === this.wheelSel ? ' sel' : '') + (w ? '' : ' empty');
      $('slotn' + c).textContent = w ? w.name : '—';
      $('slota' + c).textContent = w ? ((w.type === 'gun' || w.type === 'rocket') ? ((Player.mag[id] || 0) + (Player.ammo[id] || 0)) + ' rds' : w.type === 'throw' ? '× ' + (Player.ammo[id] || 0) : '') + (n > 1 ? `  ‹${n}›` : '') : '';
    }
    const w = this.wheelPick[this.wheelSel] ? WPN[this.wheelPick[this.wheelSel]] : null;
    $('wheelCenter').innerHTML = w ? `<div class="wc1">${w.name}</div><div class="wc2">${w.type === 'gun' ? `DMG ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ${w.rate}/s · MAG ${w.mag}` : w.type === 'melee' ? 'Melee' : w.type === 'rocket' ? 'Explosive' : 'Throw (hold RMB to throw far)'}</div><div class="wc3">Scroll to cycle</div>` : `<div class="wc1">${WHEEL_CATS[this.wheelSel]}</div><div class="wc2">Nothing here yet</div>`;
  },
  quickCat(c) { const list = Player.ownedList().filter(w => w.cat === c && Player.hasAmmo(w.id)); if (!list.length) return; const i = list.findIndex(w => w.id === Player.cur); Player.equip(list[(i + 1) % list.length].id); },
  /* ----- modal / pause / map ----- */
  modal(title, html, onClose) {
    this.modalOpen = true; this._onClose = onClose; $('modalTitle').textContent = title; $('modalBody').innerHTML = html; $('modal').style.display = 'flex';
    if (document.pointerLockElement) document.exitPointerLock();
  },
  closeModal() { Shops._phone = false; $('modal').style.display = 'none'; this.modalOpen = false; const f = this._onClose; this._onClose = null; if (f) f(); if (G.mode === 'play' && !G.paused) lockPointer(); },
  pause(on) {
    if (G.mode !== 'play') return;
    if (on && this.modalOpen) return;
    G.paused = on; $('pause').style.display = on ? 'flex' : 'none';
    if (on) { if (document.pointerLockElement) document.exitPointerLock(); Sound.setEngine(false, 0, 0); Sound.setSiren(0); $('pauseStats').innerHTML = this.statsHtml(); }
    else { $('bigmap').style.display = 'none'; lockPointer(); }
  },
  statsHtml() { const s = G.stats; const h = Math.floor(s.played / 3600), m = Math.floor(s.played / 60) % 60; return `<b>${esc(Player.name)}</b> · Rank ${Activities.rank} (${esc(Activities.title(Activities.rank))}) · Bow ties ${Activities.bows.length}/${BOW_COUNT} · ${fmtMoney(Player.cash)} · Story ${Missions.storyIdx}/${MISSION_COUNT} · Jobs ${Missions.oddDone} · Takedowns ${s.kills} · Played ${h}h ${m}m<br><span class="muted">${Save.mode === 'cloud' ? 'Progress saves to your Claude account' : 'Progress saves in this browser only'}</span>`; },
  openMap() {
    const bm = $('bigmap'); bm.style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); G.paused = true; this.drawBigMap();
    clearInterval(this._mapI); this._mapI = setInterval(() => { if (bm.style.display === 'flex') this.drawBigMap(); else clearInterval(this._mapI); }, 250);
  },
  closeMap() { $('bigmap').style.display = 'none'; if ($('pause').style.display !== 'flex') { G.paused = false; lockPointer(); } },
  drawBigMap() {
    const c = $('bigmapCanvas'); const S = Math.floor(Math.min(innerWidth * 0.75 * CITY.MD / CITY.MW, innerHeight * 0.88)); const k = S / CITY.MD; c.height = S; c.width = Math.round(CITY.MW * k); const g = c.getContext('2d');
    g.drawImage(World.mapCanvas, 0, 0, c.width, c.height);
    const B = (x, z, col, lab, r = 8) => { const sx = (x + CITY.MX) * k, sy = (z + CITY.MZ) * k; g.fillStyle = col; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); if (lab) { g.fillStyle = '#000'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, sx, sy + 0.5); } };
    for (const kk in World.locs) { const l = World.locs[kk]; B(l.x, l.z, l.blip, l.icon); }
    { const b = Base.blip(); B(b.x, b.z, b.color, b.label); } for (const b of Phonk.blips()) B(b.x, b.z, b.color, b.label);
    for (const b of Missions.blips()) B(b.x, b.z, b.color, b.label || '', 7);
    for (const b of Oddballs.blips()) B(b.x, b.z, b.color, b.label || '', 7);
    for (const b of Activities.blips()) if (!b.near) B(b.x, b.z, b.color, b.label || '', 7);
    for (const p of PROPERTIES) { B(p.x, p.z, Props.owned(p.id) ? '#9ccc65' : '#8a8f99', '⌂', 7); }
    for (const r of Net.remotes.values()) { B(r.x, r.z, '#48dbfb', '', 6); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(r.name, (r.x + CITY.MX) * k, (r.z + CITY.MZ) * k - 12); }
    if (G.waypoint) B(G.waypoint.x, G.waypoint.z, '#c56cf0', 'W');
    const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z, h = P.inCar ? P.inCar.h : P.h;
    g.save(); g.translate((px + CITY.MX) * k, (pz + CITY.MZ) * k); g.rotate(-h + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.font = 'italic 13px Georgia, serif'; g.textAlign = 'center'; g.fillText('Port Halcyon Bay', c.width / 2, S - 12); g.font = 'bold 12px Inter, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('✈ HALCYON INTERNATIONAL', (0 + CITY.MX) * k, (-1080 + CITY.MZ) * k);
    $('mapLegend').innerHTML = Object.values(World.locs).map(l => `<span><i style="background:${l.blip}">${esc(l.icon)}</i>${esc(l.name)}</span>`).join('') + (Phonk.spawned ? `<span><i style="background:#a64dff">♫</i>Gods of Phonk</span>` : '') + `<span><i style="background:#7cb342">★</i>Fort Garrison (military)</span><span><i style="background:#9ccc65">⌂</i>Your property</span><span><i style="background:#8a8f99">⌂</i>Property for sale</span><span><i style="background:#48dbfb"></i>Other players</span><span><i style="background:#c56cf0">W</i>Waypoint (click map)</span>`;
  },
  mapClick(e) { const c = $('bigmapCanvas'), r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * CITY.MW - CITY.MX, z = (e.clientY - r.top) / r.height * CITY.MD - CITY.MZ; if (G.waypoint && dist2(G.waypoint.x, G.waypoint.z, x, z) < 400) G.waypoint = null; else G.waypoint = { x, z }; this.drawBigMap(); },
  replayMenu() {
    const row = (phonk, i, def, open) => `<div class="item"><div class="iname">${i + 1}. ${esc(def.title)}<div class="isub">${open ? 'Pays ' + fmtMoney(def.reward) : 'Locked — finish it in the story first'}</div></div>${open ? `<button data-rp="${phonk ? 'p' : 's'}${i}">Play</button>` : '<button disabled>Locked</button>'}</div>`;
    const sDone = Missions.storyIdx, pDone = Phonk.idx, pOpen = Missions.storyIdx >= STORY.length;
    let html = `<p class="muted">Replay any mission you've finished. Replays pay out but don't change your story progress.${Missions.active ? ' <b style="color:#ff7675">Starting one will abandon your current job.</b>' : ''}</p>`;
    html += `<div class="shopcat">RUSSEL · VICTOR PLUME & THE CLASP TWINS</div><div class="shoplist">${STORY.map((f, i) => row(false, i, f(), i < sDone)).join('')}</div>`;
    html += `<div class="shopcat" style="color:#c77dff">GODS OF PHONK · CHAPTER II</div><div class="shoplist">${pOpen ? PHONK_STORY.map((f, i) => row(true, i, f(), i < pDone)).join('') : '<p class="muted">Finish Russel\'s story to unlock Chapter II.</p>'}</div>`;
    html += `<div class="shopcat" style="color:#e2b6ff">THE FINAL MISSION</div><div class="shoplist">${(() => { const d = WAR_JOB(); return Phonk.warDone ? `<div class="item"><div class="iname">${esc(d.title)}<div class="isub">Pays ${fmtMoney(d.reward)}</div></div><button data-rp="w0">Play</button></div>` : `<div class="item"><div class="iname">???<div class="isub">Locked — finish Chapter II and answer Russel's call</div></div><button disabled>Locked</button></div>`; })()}</div>`;
    this.modal('Replay missions', html);
    $('modalBody').querySelectorAll('button[data-rp]').forEach(b => b.onclick = () => { const k = b.dataset.rp, i = +k.slice(1); this.closeModal(); this.pause(false); Missions.replay(k[0], i); });
  },
  async showBoard() {
    this.modal('Leaderboard', '<div class="muted">Loading…</div>');
    const rows = await Save.leaderboard();
    if (!rows) { $('modalBody').innerHTML = '<p class="muted">The leaderboard needs a signed-in Claude account.</p>'; return; }
    $('modalBody').innerHTML = rows.length ? `<table class="board"><tr><th>#</th><th>Name</th><th>Cash</th><th>Story</th><th>Jobs</th><th>Takedowns</th></tr>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(String(r.name || 'Someone').slice(0, 20))}</td><td>${fmtMoney(+r.cash || 0)}</td><td>${+r.missions || 0}/${MISSION_COUNT}</td><td>${+r.jobs || 0}</td><td>${+r.kills || 0}</td></tr>`).join('')}</table>` : '<p class="muted">No entries yet — finish a mission to get on the board.</p>';
  },
  settings() {
    const html = `<div class="setrow"><label>Mouse sensitivity</label><input type="range" id="setSens" min="0.6" max="4" step="0.1" value="${(Cam.sens / 0.0011).toFixed(1)}"></div>
    <div class="setrow"><label><input type="checkbox" id="setFp" ${G.fp ? 'checked' : ''}> First-person view (V)</label></div>

    <div class="setrow"><label><input type="checkbox" id="setInv" ${G.invertY ? 'checked' : ''}> Invert Y axis</label></div>
    <div class="setrow"><label><input type="checkbox" id="setSnd" ${Sound.enabled ? 'checked' : ''}> Sound</label></div>
    <div class="setrow"><label>Graphics quality</label><select id="setGfx">${['auto', 'low', 'medium', 'high', 'ultra'].map(k => `<option value="${k}" ${Gfx.level === k ? 'selected' : ''}>${k === 'auto' ? 'Auto (adapts to keep it smooth)' : k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select></div>
    <div class="setrow muted" style="font-size:12px">Now running: <b>${Gfx.cur}</b> · ${Math.round(Gfx.fpsAvg)} fps · render scale ${Gfx.pr.toFixed(2)}x</div>`;
    this.modal('Settings', html);
    $('setSens').oninput = (e) => Cam.sens = 0.0011 * +e.target.value;
    $('setInv').onchange = (e) => G.invertY = e.target.checked;
    $('setFp').onchange = (e) => { G.fp = e.target.checked; if (G.player.inCar) G.player.inCar.buildInterior(); };

    $('setSnd').onchange = (e) => { Sound.enabled = e.target.checked; if (Sound.master) Sound.master.gain.value = Sound.enabled ? 0.55 : 0; };
    $('setGfx').onchange = (e) => { Gfx.set(e.target.value); this.settings(); };
  },
  sendChat(t) {
    this.chatLine(Player.pub(), t, true); Net.chat(t);
    if (/russ?el/i.test(t) && G.russel) setTimeout(() => this.chatLine('Russel', /amen/i.test(t) ? 'Brother Amen says hello. He also says type less, drive more.' : /chips?/i.test(t) ? 'Yay! Chips.' : /\b(hi|hello|hey|howzit)\b/i.test(t) ? 'Hello gass!' : pick(['Ja, I read the chat. I read everything.', 'Press J if you want work, gass.', 'Good day lads!', 'My AI flagged this message as "lekker".']), false, '#f5d78e'), 1200);
  },
  openChat() { Input.typing = true; Input.keys = {}; $('chatBox').style.display = 'block'; $('chatlog').classList.add('open'); setTimeout(() => $('chatInput').focus(), 10); },
  closeChat() { Input.typing = false; $('chatBox').style.display = 'none'; $('chatlog').classList.remove('open'); $('chatInput').blur(); },
  chatLine(name, text, mine, col) { const d = document.createElement('div'); d.className = 'chatline'; d.innerHTML = '<b></b> <span></span>'; const b = d.querySelector('b'); b.textContent = name + ':'; if (mine) b.style.color = '#9ccc65'; if (col) b.style.color = col; d.querySelector('span').textContent = text;
    const log = $('chatlog'); log.appendChild(d); setTimeout(() => d.classList.add('out'), 20000); while (log.children.length > 30) log.firstChild.remove(); log.scrollTop = log.scrollHeight; }
};

const CONTROLS_HTML = `<div class="controls">
<div><b>On foot</b><br>WASD move · Shift sprint (uses stamina) · C walk · Space jump · V first/third person<br>Mouse look · LMB shoot/punch · RMB aim — locks on to the nearest target (toggle in Settings) · scope on snipers, wheel zooms<br>R reload · Hold Tab or Q for the weapon wheel · 1-8 quick-select · G detonate sticky charges<br>F enter / steal a vehicle · E interact</div>
<div><b>Driving</b><br>W throttle · S brake / reverse · A/D steer · Space handbrake (drift!)<br>H horn · F exit (at speed you'll bail out) · E siren (police cars)<br>Pistols, SMGs and throwables work as drive-bys (aim with RMB)</div>
<div><b>General</b><br>J call Russel (anywhere) · K phone · M map (click to set a waypoint) · Esc or P pause · T chat</div>
<div class="muted">Find Russel at The Velvet Bow on the south waterfront (the gold <b>R</b> on your map) for work.</div></div>`;

/* ---------------- Shops ---------------- */
const Shops = {
  guns() {
    const render = () => {
      let h = `<div class="shopcash">Cash: <b>${fmtMoney(Player.cash)}</b></div><div class="shoplist">`;
      h += `<div class="item"><div class="iname">Body Armor<div class="isub">Absorbs most incoming damage</div></div><div class="istat">${Math.round(G.player.armor)}/100</div><button data-a="armor" ${G.player.armor >= 100 ? 'disabled' : ''}>$500</button></div>`;
      for (let c = 0; c < 8; c++) {
        const ws = WEAPONS.filter(w => w.cat === c && w.price > 0); if (!ws.length) continue;
        h += `<div class="shopcat">${WHEEL_CATS[c]}</div>`;
        for (const w of ws) {
          const own = Player.owned[w.id];
          const stat = w.type === 'gun' ? `<span class="bar"><i style="width:${clamp(w.dmg * (w.pellets || 1) / 2.8, 4, 100)}%"></i></span><span class="bar r"><i style="width:${clamp(w.rate * 3.3, 4, 100)}%"></i></span>` : '';
          const btn = !own ? `<button data-b="${w.id}">${fmtMoney(w.price)}</button>` : (w.type === 'melee' ? `<button disabled>Owned</button>` : `<button data-m="${w.id}" ${(Player.ammo[w.id] || 0) >= w.maxAmmo ? 'disabled' : ''}>Ammo +${w.ammoPack} · ${fmtMoney(w.ammoPrice)}</button>`);
          h += `<div class="item"><div class="iname">${w.name}<div class="isub">${w.type === 'gun' ? `${w.dmg}${w.pellets ? '×' + w.pellets : ''} dmg · ${w.rate}/s · mag ${w.mag}${w.auto ? ' · auto' : ''}` : w.type === 'melee' ? 'Melee' : w.type === 'rocket' ? 'Rocket launcher' : 'Throwable'}${own && w.type !== 'melee' ? ` · have ${(Player.mag[w.id] || 0) + (Player.ammo[w.id] || 0)}` : ''}</div></div><div class="istat">${stat}</div>${btn}</div>`;
        }
      }
      h += '</div><div class="muted">Bars: damage / fire-rate. Weapons you own appear on the weapon wheel (hold Tab).</div>';
      $('modalBody').innerHTML = h;
      $('modalBody').querySelectorAll('button[data-b]').forEach(b => b.onclick = () => { const w = WPN[b.dataset.b]; if (Player.cash < w.price) return HUD.toast('Not enough cash.'); Player.addCash(-w.price); Player.giveWeapon(w.id, w.type === 'melee' ? 0 : (w.ammoPack || 1) * (w.type === 'throw' ? 1 : 2)); Player.equip(w.id); Sound.click(); render(); Save.dirty = true; });
      $('modalBody').querySelectorAll('button[data-m]').forEach(b => b.onclick = () => { const w = WPN[b.dataset.m]; if (Player.cash < w.ammoPrice) return HUD.toast('Not enough cash.'); Player.addCash(-w.ammoPrice); Player.giveWeapon(w.id, w.ammoPack); Sound.click(); render(); Save.dirty = true; });
      $('modalBody').querySelectorAll('button[data-a]').forEach(b => b.onclick = () => { if (Player.cash < 500) return HUD.toast('Not enough cash.'); Player.addCash(-500); G.player.armor = 100; render(); });
    };
    HUD.modal('Lead & Leather — Licensed Arms', ''); render();
  },
  cars() {
    const render = () => {
      const space = Player.props.reduce((a, id) => a + Props.free(id), 0);
      let h = `<div class="shopcash">Cash: <b>${fmtMoney(Player.cash)}</b> · Free garage spaces: <b>${space}</b>${Player.props.length ? '' : ' — <span style="color:#ff7675">buy a property to keep cars</span>'}</div><div class="shoplist">`;
      const legacy = Player.ownedCars.filter(o => o.prop === 'legacy');
      if (legacy.length) h += `<div class="shopcat">Held in storage for you</div>` + legacy.map(o => `<div class="item"><div class="iname">${CAR[o.id].name}<div class="isub">Collect it and store it at a property</div></div><button data-l="${Player.ownedCars.indexOf(o)}">Collect</button></div>`).join('') + '<div class="shopcat">For sale</div>';
      for (const c of CARS) {
        if (c.noBuy) continue; const excl = c.buyOnly ? ' <span style="color:#33e0ff">★ EXCLUSIVE</span>' : c.rare ? ' <span style="color:#ffb74d">RARE</span>' : '';
        const own = Player.ownedCars.some(o => o.id === c.id);
        h += `<div class="item"><div class="iname">${c.name}${excl}<div class="isub">${c.cls} · ${Math.round(c.vmax * 3.6)} km/h · ${c.drive === 'A' ? 'AWD' : c.drive === 'F' ? 'FWD' : 'RWD'} · ${c.mass} kg</div></div><div class="istat"><span class="bar"><i style="width:${clamp(c.power / c.mass * 6, 5, 100)}%"></i></span><span class="bar r"><i style="width:${clamp(c.grip * 70, 5, 100)}%"></i></span></div><button data-c="${c.id}">${own ? 'Buy another · ' : ''}${fmtMoney(c.price)}</button></div>`;
      }
      h += '</div><div class="muted">Bars: acceleration / grip. Purchases are delivered to the curb and stored in your safehouse garage.</div>';
      $('modalBody').innerHTML = h;
      $('modalBody').querySelectorAll('button[data-l]').forEach(b => b.onclick = () => { const o = Player.ownedCars[+b.dataset.l]; HUD.closeModal(); const car = this.deliver(o.id, o.color, World.locs.dealer); o.out = true; car.ownedEntry = o; const p = Props.firstFree(); if (p) { o.prop = p; HUD.toast('Collected — registered to ' + PROP[p].name + '.'); } });
      $('modalBody').querySelectorAll('button[data-c]').forEach(b => b.onclick = () => {
        const d = CAR[b.dataset.c]; if (Player.cash < d.price) return HUD.toast('Not enough cash.');
        Player.addCash(-d.price); const color = pick(d.colors); const prop = Props.firstFree(); const entry = { id: d.id, color, prop: prop || 'legacy', out: true }; Player.ownedCars.push(entry); HUD.closeModal(); const car = this.deliver(d.id, color, World.locs.dealer); car.ownedEntry = entry;
        HUD.toast(d.name + ' is waiting at the curb.' + (prop ? ' Registered to ' + PROP[prop].name + '.' : ' You have no free garage space — it\'s held in dealer storage until you buy a property.')); Save.save('purchase');
      });
    };
    HUD.modal('Halcyon Motors', ''); render();
  },
  deliver(id, color, loc) {
    if (this._phone) { this._phone = false; const P = G.player; let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(P.x, P.z, 12, 40);
      if (!s) { const r = World.collideCircle(P.x + 5, P.z + 5, 2.5, 0); s = { x: r.x, z: r.z, h: 0 }; }
      if (s) { const c = Vehicles.add(new Car(id, s.x, s.z, s.h, color)); c.owned = true; c.parked = true; G.waypoint = { x: s.x, z: s.z }; setTimeout(() => HUD.toast('Delivered nearby — follow the waypoint.'), 600); return c; } }
    const x = loc.x + loc.ox * 7.5, z = loc.z + loc.oz * 7.5; const h = loc.ox ? 0 : Math.PI / 2;
    const near = Vehicles.nearest(x, z, 6, c => c.driver !== 'player' && !c.mission && !c.remote && !c.owned); if (near) near.remove();
    const c = Vehicles.add(new Car(id, x, z, h, color)); c.owned = true; c.parked = true; return c;
  },
  safehouse() {
    const rows = Player.ownedCars.map((o, i) => `<div class="item"><div class="iname">${CAR[o.id].name}<div class="isub">${CAR[o.id].cls}</div></div><div class="istat"><span class="swatch" style="background:#${o.color.toString(16).padStart(6, '0')}"></span></div><button data-g="${i}">Bring it out</button><button data-s="${i}" class="ghost">Sell ${fmtMoney(Math.floor(CAR[o.id].price * 0.4))}</button></div>`).join('');
    HUD.modal('Safehouse', `<div class="shopcash">${esc(Player.name)} · ${fmtMoney(Player.cash)}</div>
      <div class="row"><button id="shSave">Save game</button><button id="shSleep" class="ghost">Sleep 6 hours</button></div>
      <div class="shopcat">Vehicle storage</div><p class="muted">The safehouse has no garage. Buy a property (the ⌂ icons on your map) to store vehicles — you own ${Player.props.length} of ${PROPERTIES.length}.</p>${Player.props.map(id => `<div class="item"><div class="iname">${PROP[id].name}<div class="isub">${PROP[id].area}</div></div><div class="istat">${Props.carsIn(id).length}/${PROP[id].cap}</div></div>`).join('')}`);
    $('shSave').onclick = async () => { $('shSave').textContent = 'Saving…'; await Save.save('manual', true); $('shSave').textContent = 'Saved ✓'; };
    $('shSleep').onclick = () => { G.time = (G.time + 6) % 24; G.player.hp = 100; HUD.closeModal(); HUD.toast('Rested. It is now ' + Math.floor(G.time) + ':00.'); };
    $('modalBody').querySelectorAll('button[data-g]').forEach(b => b.onclick = () => { const o = Player.ownedCars[+b.dataset.g]; HUD.closeModal(); this.deliver(o.id, o.color, World.locs.safehouse); });
    $('modalBody').querySelectorAll('button[data-s]').forEach(b => b.onclick = () => { const i = +b.dataset.s, o = Player.ownedCars[i]; Player.ownedCars.splice(i, 1); Player.addCash(Math.floor(CAR[o.id].price * 0.4)); this.safehouse(); Save.dirty = true; });
  }
};

/* ---------------- Character creator ---------------- */
const Creator = {
  look: null, fromStore: false, ang: 0, dist: 3.1, tgtY: 0.98, wantDist: 3.1, wantY: 0.98, auto: true, studio: null, hidden: [],
  open(fromStore) {
    this.fromStore = fromStore; this.look = JSON.parse(JSON.stringify(Player.look || defaultLook()));
    G.mode = 'creator'; if (document.pointerLockElement) document.exitPointerLock();
    $('title').style.display = 'none'; $('hud').style.display = 'none'; $('creator').style.display = 'flex'; $('crView').style.display = 'flex';
    $('crName').value = Player.name || ''; this.render(); Player.rebuildModel(this.look); G.player.H.root.visible = true;
    $('crDone').textContent = fromStore ? 'Done' : 'Hit the streets →';
    this.ang = G.player.h; this.auto = true; this.view('full');
    this.buildStudio(); this.bindMouse();
  },
  buildStudio() {
    const T = THREE, P = G.player; if (this.studio) G.scene.remove(this.studio);
    const g = new T.Group(); g.position.set(P.x, P.y, P.z);
    const back = new T.Mesh(new T.CylinderGeometry(5.5, 5.5, 9, 40, 1, true), new T.MeshBasicMaterial({ map: Tex.studio(), side: T.BackSide, fog: false })); back.position.y = 3.6; g.add(back);
    const floor = new T.Mesh(new T.CircleGeometry(5.5, 40), new T.MeshLambertMaterial({ color: 0x1b1e28 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; floor.receiveShadow = true; g.add(floor);
    const disc = new T.Mesh(new T.CylinderGeometry(0.85, 0.9, 0.06, 40), new T.MeshPhongMaterial({ color: 0x2a2f3c, shininess: 80 })); disc.position.y = 0.03; disc.receiveShadow = true; g.add(disc);
    const ring = new T.Mesh(new T.TorusGeometry(0.88, 0.015, 8, 60), new T.MeshBasicMaterial({ color: 0xf5d78e })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.065; g.add(ring);
    const key = new T.SpotLight(0xfff1dc, 2.2, 14, 0.6, 0.5, 1); key.position.set(2.2, 3.6, 2.6); key.target.position.set(0, 1, 0); g.add(key); g.add(key.target);
    const fill = new T.PointLight(0x9fc4ff, 0.9, 10); fill.position.set(-2.5, 1.8, 1.5); g.add(fill);
    const rim = new T.PointLight(0xffc9a0, 1.2, 8); rim.position.set(0, 2.6, -2.4); g.add(rim);
    const amb = new T.AmbientLight(0xffffff, 0.35); g.add(amb);
    G.scene.add(g); this.studio = g;
    this.hidden = []; for (const p of Peds.list) if (p !== G.player && dist2(p.x, p.z, P.x, P.z) < 49 && p.H.root.visible) { p.H.root.visible = false; this.hidden.push(p.H.root); }
    for (const c of Vehicles.list) if (dist2(c.x, c.z, P.x, P.z) < 64 && c.mesh.visible) { c.mesh.visible = false; this.hidden.push(c.mesh); }
    this.oldFog = [G.scene.fog.near, G.scene.fog.far]; G.scene.fog.near = 1e4; G.scene.fog.far = 2e4;
  },
  closeStudio() {
    if (this.studio) G.scene.remove(this.studio); this.studio = null; this.hidden.forEach(o => o.visible = true); this.hidden = [];
    if (this.oldFog) { G.scene.fog.near = this.oldFog[0]; G.scene.fog.far = this.oldFog[1]; }
    G.camera.clearViewOffset(); $('crView').style.display = 'none';
  },
  bindMouse() {
    if (this._bound) return; this._bound = true; const el = G.renderer.domElement; let drag = false, lx = 0;
    el.addEventListener('mousedown', (e) => { if (G.mode !== 'creator') return; drag = true; lx = e.clientX; this.auto = false; });
    addEventListener('mouseup', () => drag = false);
    addEventListener('mousemove', (e) => { if (G.mode !== 'creator' || !drag) return; this.ang -= (e.clientX - lx) * 0.01; lx = e.clientX; });
    el.addEventListener('wheel', (e) => { if (G.mode !== 'creator') return; this.wantDist = clamp(this.wantDist + Math.sign(e.deltaY) * 0.3, 0.7, 4.2); this.wantY = lerp(1.62, 0.98, clamp((this.wantDist - 0.7) / 2.4, 0, 1)); }, { passive: true });
  },
  view(v) {
    const P = G.player;
    if (v === 'face') { this.wantDist = 0.85; this.wantY = 1.64; this.ang = P.h; this.auto = false; }
    else if (v === 'back') { this.wantDist = 3.1; this.wantY = 0.98; this.ang = P.h + Math.PI; this.auto = false; }
    else if (v === 'spin') { this.auto = !this.auto; }
    else { this.wantDist = 3.1; this.wantY = 0.98; this.ang = P.h + 0.5; this.auto = true; }
    document.querySelectorAll('#crView button').forEach(b => b.classList.toggle('on', b.dataset.v === v || (v === 'spin' && b.dataset.v === 'spin' && this.auto)));
  },
  render() {
    const L = this.look, O = LOOK_OPTS;
    const stepper = (key, opts, label) => `<div class="crrow"><label>${label}</label><div class="step"><button data-k="${key}" data-d="-1">‹</button><span>${opts[L[key] | 0]}</span><button data-k="${key}" data-d="1">›</button></div></div>`;
    const sw = (key, list, label) => `<div class="crrow"><label>${label}</label><div class="sw">${list.map((c, i) => `<i data-s="${key}" data-v="${typeof L[key] === 'number' ? i : c}" style="background:${c}" class="${(typeof L[key] === 'number' ? L[key] === i : L[key] === c) ? 'on' : ''}"></i>`).join('')}</div></div>`;
    $('crRows').innerHTML = stepper('build', O.build, 'Build') + sw('skin', O.skin, 'Skin') + stepper('hair', O.hair, 'Hair') + sw('hairColor', O.hairColor, 'Hair colour') +
      stepper('top', O.top, 'Top') + sw('topColor', O.colors, 'Top colour') + sw('pants', ['#2c2c2c', '#34495e', '#5d4037', '#7f8c8d', '#1b2a4a', '#c8b88a', '#f4f4f4', '#7b1f1f', '#1e8449'], 'Trousers') +
      sw('shoes', ['#111', '#f4f4f4', '#6d4c41', '#c0392b', '#2471a3', '#f1c40f'], 'Shoes') + stepper('hat', O.hat, 'Hat') + sw('hatColor', O.colors, 'Hat colour') + stepper('extra', O.extra, 'Accessories') +
      (L.extra >= 2 ? sw('bowColor', ['#c0392b', '#111', '#1f618d', '#f1c40f', '#8e44ad', '#ffffff'], 'Bow tie') : '') +
      `<div class="crrow"><label>Moustache</label><div class="step"><button data-t="mustache">${L.mustache ? 'Yes' : 'No'}</button></div></div>`;
    const focus = { skin: 'face', hair: 'face', hairColor: 'face', hat: 'face', hatColor: 'face', extra: 'face', bowColor: 'face' };
    $('crRows').querySelectorAll('button[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, n = { build: 3, hair: 7, top: 5, hat: 4, extra: 4 }[k]; L[k] = mod((L[k] | 0) + +b.dataset.d, n); this.changed(focus[k]); });
    $('crRows').querySelectorAll('i[data-s]').forEach(b => b.onclick = () => { const k = b.dataset.s; L[k] = typeof L[k] === 'number' ? +b.dataset.v : b.dataset.v; this.changed(focus[k]); });
    $('crRows').querySelectorAll('button[data-t]').forEach(b => b.onclick = () => { L.mustache = !L.mustache; this.changed('face'); });
  },
  changed(focus) { Sound.click(); Player.rebuildModel(this.look); G.player.H.root.visible = true; this.render(); if (focus === 'face' && this.wantDist > 1.5) this.view('face'); },
  randomize() { this.look = Object.assign(randomLook(), { extra: Math.random() < 0.3 ? 2 : 0 }); this.changed(); },
  tick(raw) {
    const P = G.player; G.t += raw; if (this.auto) this.ang += raw * 0.35;
    this.dist = lerp(this.dist, this.wantDist, Math.min(1, raw * 6)); this.tgtY = lerp(this.tgtY, this.wantY, Math.min(1, raw * 6));
    const a = this.ang, cy = P.y + this.tgtY + 0.12 * (this.dist / 3);
    const camX = P.x + Math.sin(a) * this.dist, camZ = P.z + Math.cos(a) * this.dist; G.camera.position.set(camX, cy, camZ); G.camera.lookAt(P.x, P.y + this.tgtY, P.z);
    const pw = Math.min(420, innerWidth); if (innerWidth > 700) G.camera.setViewOffset(innerWidth, innerHeight, -pw / 2, 0, innerWidth, innerHeight); else G.camera.clearViewOffset();
    if (G.camera.fov !== 50) { G.camera.fov = 50; G.camera.updateProjectionMatrix(); }
    G.cam = { x: camX, y: cy, z: camZ, lx: 0, ly: 0, lz: 1 };
    animateHuman(P.H, raw, { spd: 0, aim: 0, pitch: 0, punch: 0 }); P.sync();
  },
  done() {
    const name = ($('crName').value || '').trim().slice(0, 18) || 'Newcomer';
    Player.name = name; Player.look = this.look; $('creator').style.display = 'none'; this.closeStudio();
    G.camera.fov = 65; G.camera.updateProjectionMatrix(); Cam.fov = 65;
    if (this.fromStore) { G.mode = 'play'; $('hud').style.display = 'block'; HUD.modalOpen = false; lockPointer(); Save.save('look'); }
    else startGame(true);
  }
};

/* ---------------- Title flow ---------------- */
function titleStatus() {
  const s = $('acct');
  if (Save.state === 'loading') s.innerHTML = '<span class="dot"></span> Connecting to your account…';
  else if (Save.mode === 'cloud') s.innerHTML = `<span class="dot ok"></span> Signed in — progress syncs to your Claude account${Save.loaded ? ` · last saved as <b>${esc(Save.loaded.name || 'Player')}</b>` : ''}`;
  else s.innerHTML = '<span class="dot warn"></span> Guest mode — progress saves in this browser only';
  $('btnContinue').style.display = Save.loaded ? 'inline-block' : 'none';
  $('btnContinue').textContent = Save.loaded ? `Continue as ${Save.loaded.name || 'Player'}` : 'Continue';
  $('btnNew').textContent = Save.loaded ? 'New character' : 'Create character';
  $('mpstat').innerHTML = Net.r ? `<span class="dot ok"></span> Multiplayer lobby connected — ${Net.remotes.size} other player${Net.remotes.size === 1 ? '' : 's'} in the city` : (Net.state === 'connecting' ? '<span class="dot"></span> Looking for other players…' : '<span class="dot warn"></span> Multiplayer unavailable here (solo session)');
}
function startGame(isNew) {
  Sound.init();
  $('title').style.display = 'none'; $('hud').style.display = 'block';
  G.mode = 'play'; G.paused = false;
  if (!isNew && Save.loaded) Save.apply(Save.loaded);
  else { Player.cash = 500; Player.props = []; Player.ownedCars = []; if (typeof Props !== 'undefined') Props.refresh(); Player.owned = { fists: true }; Player.ammo = {}; Player.mag = {}; Player.giveWeapon('pistol', 48); Player.equip('pistol'); Missions.storyIdx = 0; Missions.oddDone = 0; G.time = 11; const S = World.locs.safehouse; Player.spawn(Player.look, S.x + S.ox * 1.5, S.z + S.oz * 1.5, S.h); Save.save('new'); }
  G.player.H.root.visible = true; Cam.yaw = G.player.h; lockPointer();
  const welcome = () => { HUD.subtitle('Russel (text)', 'Hello gass! Welcome to Port Halcyon. Come see me at The Velvet Bow — the gold R on your map. And wear something nice, ja? ' + (new Date().getDay() === 5 ? 'It\'s Bowtie Friday.' : ''), 8); };
  if (isNew && typeof Scene !== 'undefined') { Scene.seen = {}; setTimeout(() => Scene.story('opening', () => setTimeout(welcome, 600)), 700); } else if (Missions.storyIdx === 0) setTimeout(welcome, 1500);
  HUD.toast('J calls Russel · Esc for the menu · M for the map');
}

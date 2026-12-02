'use strict';
/* ================= Admin gifts: send money, cars and properties to a player by name =================
   Admin console → "Gift a player": type their name (the name shown above their head), pick money, a car or a
   property, press Send. The server checks the admin password, then the gift lands on their phone as a text
   (Messages app) — straight away if they're online, otherwise the next time they play.
   Command line: gift <name> cash <amount> · gift <name> car <car> · gift <name> prop <property> */
const Gifts = {
  room: null, queue: [], seen: null,
  myName() { try { return String(Player.name || '').replace(/[^\w .\-']/g, '').trim().slice(0, 18); } catch (e) { return ''; } },
  // a big banner across the top of the screen
  banner(title, line) {
    let b = document.getElementById('giftBanner'); if (!b) { b = document.createElement('div'); b.id = 'giftBanner';
      b.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%) scale(.9);opacity:0;z-index:9999;pointer-events:none;padding:14px 26px;border-radius:14px;background:linear-gradient(135deg,rgba(20,60,30,.95),rgba(10,30,18,.95));border:2px solid #3ddc84;box-shadow:0 8px 30px rgba(0,0,0,.5),0 0 24px rgba(61,220,132,.35);color:#fff;font:600 15px Inter,system-ui,sans-serif;text-align:center;transition:opacity .25s,transform .25s;max-width:80vw';
      document.body.appendChild(b); }
    b.innerHTML = '<div style="font-size:22px;color:#3ddc84;margin-bottom:4px">' + esc(title) + '</div><div>' + esc(line) + '</div>';
    requestAnimationFrame(() => { b.style.opacity = '1'; b.style.transform = 'translateX(-50%) scale(1)'; });
    clearTimeout(this._bT); this._bT = setTimeout(() => { b.style.opacity = '0'; b.style.transform = 'translateX(-50%) scale(.9)'; }, 5500);
  },
  fmtVal(g) {
    if (g.kind === 'cash') return fmtMoney(g.val);
    if (g.kind === 'car') return (CAR[g.val] ? CAR[g.val].name : g.val);
    return (typeof PROP !== 'undefined' && PROP[g.val] ? PROP[g.val].name : g.val);
  },
  async init() {
    try { this.seen = new Set(JSON.parse(localStorage.getItem('hh_gifts_seen') || '[]')); } catch (e) { this.seen = new Set(); }
    try {
      if (!window.claude || !window.claude.use) return;
      const r = await window.claude.use('room'); if (!r) return; this.room = r;
      // also tell the server our character name (the one typed at the start), so a gift can find us by either name
      if (!r._cnWrap) { r._cnWrap = true; const pr = r.presence.bind(r); r.presence = (p) => pr(p && typeof p === 'object' ? Object.assign({}, p, { cn: Gifts.myName() }) : p); }
      r.on('gift', (m) => { if (m && m.data) { this.queue.push(m.data); this.flush(); } });
      r.on('giftAck', (m) => { const d = (m && m.data) || {}; try { Admin.print((d.ok ? '✓ ' : '✗ ') + (d.msg || '')); } catch (e) { } if (d.ok) HUD.toast(d.msg); });
    } catch (e) { }
    setInterval(() => this.flush(), 1000);
  },
  // apply gifts once the player is actually in the city (not on the title screen)
  flush() {
    if (!this.queue.length || G.mode !== 'play' || !G.player) return;
    while (this.queue.length) this.apply(this.queue.shift());
  },
  apply(g) {
    if (!g || !g.id || this.seen.has(g.id)) return; this.seen.add(g.id);
    try { localStorage.setItem('hh_gifts_seen', JSON.stringify([...this.seen].slice(-300))); } catch (e) { }
    const from = String(g.from || 'Admin').slice(0, 18); let what = '';
    if (g.kind === 'cash') { const n = Math.max(0, Math.min(1e9, Math.round(+g.val) || 0)); if (!n) return; Player.addCash(n); what = fmtMoney(n); }
    else if (g.kind === 'car') { const d = CAR[g.val]; if (!d) return; const prop = Props.firstFree() || 'legacy';
      Player.ownedCars.push({ id: d.id, color: d.colors[0], prop }); what = 'a ' + d.name + (prop === 'legacy' ? '' : ' (parked at your ' + PROP[prop].name + ')'); }
    else if (g.kind === 'prop') { const p = typeof PROP !== 'undefined' && PROP[g.val]; if (!p) return;
      if (Player.props.includes(p.id)) what = p.name + ' (you already own it)'; else { Player.props.push(p.id); Props.refresh && Props.refresh(); what = p.name; } }
    else return;
    const text = g.kind === 'cash' ? from + ' added ' + what + ' to your bank account.' + (g.note ? ' "' + g.note + '"' : '') : 'You\'ve been gifted ' + what + '!' + (g.note ? ' "' + g.note + '"' : '');
    try { Phone.logMsg(from + (g.kind === 'cash' ? ' 💰' : ' 🎁'), text); if (Phone.open && Phone.screen === 'msgs') Phone.render(); } catch (e) { }
    if (g.kind === 'cash') this.banner('+' + what, from + ' added ' + what + ' to your bank account');
    else this.banner('🎁 Gift from ' + from, 'You got ' + what);
    HUD.toast((g.kind === 'cash' ? '💰 ' : '🎁 ') + text + ' (Phone: K)'); try { Sound.pass(); } catch (e) { }
    Save.dirty = true; try { Save.save('gift', true); } catch (e) { }
  },
  send(to, kind, val, note) {
    if (!this.room) { Admin.print('✗ Gifts only work on the multiplayer website.'); return; }
    to = String(to || '').trim(); if (!to) { Admin.print('✗ Type the player\'s name.'); return; }
    this.room.emit('gift', { pass: Admin._pass || '', to, kind, val, note: note || '', from: this.myName() || Player.pub() });
    Admin.print('Sending ' + this.fmtVal({ kind, val }) + ' to ' + to + '…');
  },
  // ---- the admin console section ----
  section() {
    const cars = [...CARS].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    const props = PROPERTIES.map(p => `<option value="${p.id}">${esc(p.name)} · ${esc(p.area)}</option>`).join('');
    const online = [...new Set([...Net.remotes.values()].map(r => (r._last && typeof r._last.cn === 'string' && r._last.cn.trim()) || r.name).filter(Boolean))];
    const d = document.createElement('div'); d.className = 'acsec wide'; d.id = 'giftSec';
    d.innerHTML = `<h4>Gift a player <span class="uni">THEM</span></h4>
      <div class="muted">Type their character name, or the name above their head. It shows up on their phone — instantly if they're online, or next time they play.</div>
      <div class="row" style="align-items:center"><input id="gfTo" placeholder="Player name" maxlength="18" autocomplete="off" style="flex:1;padding:8px;border-radius:6px;border:1px solid var(--line);background:#0b0d12;color:#fff">
        <select id="gfKind" style="padding:8px;border-radius:6px;background:#0b0d12;color:#fff;border:1px solid var(--line)"><option value="cash">Money</option><option value="car">Car</option><option value="prop">Property</option></select></div>
      <div class="row" style="align-items:center"><input id="gfCash" type="number" min="1" step="1000" value="100000" style="flex:1;padding:8px;border-radius:6px;border:1px solid var(--line);background:#0b0d12;color:#fff">
        <select id="gfCar" style="flex:1;display:none;padding:8px;border-radius:6px;background:#0b0d12;color:#fff;border:1px solid var(--line)">${cars}</select>
        <select id="gfProp" style="flex:1;display:none;padding:8px;border-radius:6px;background:#0b0d12;color:#fff;border:1px solid var(--line)">${props}</select></div>
      <div class="row"><input id="gfNote" placeholder="Message (optional)" maxlength="120" autocomplete="off" style="flex:1;padding:8px;border-radius:6px;border:1px solid var(--line);background:#0b0d12;color:#fff"><button id="gfSend">Send gift 🎁</button></div>
      ${online.length ? '<div class="muted">Online now:</div><div class="cars">' + online.map(n => `<button class="carb" data-gfname="${esc(n)}">${esc(n)}</button>`).join('') + '</div>' : '<div class="muted">Nobody else is online right now — gifts will wait for them.</div>'}`;
    const kind = d.querySelector('#gfKind'), show = () => { d.querySelector('#gfCash').style.display = kind.value === 'cash' ? '' : 'none'; d.querySelector('#gfCar').style.display = kind.value === 'car' ? '' : 'none'; d.querySelector('#gfProp').style.display = kind.value === 'prop' ? '' : 'none'; };
    kind.onchange = show;
    for (const i of d.querySelectorAll('input')) Admin.bindInput(i, () => d.querySelector('#gfSend').click());
    d.querySelectorAll('[data-gfname]').forEach(b => b.onclick = () => { d.querySelector('#gfTo').value = b.dataset.gfname; });
    d.querySelector('#gfSend').onclick = () => { const k = kind.value, v = k === 'cash' ? +d.querySelector('#gfCash').value : d.querySelector(k === 'car' ? '#gfCar' : '#gfProp').value;
      this.send(d.querySelector('#gfTo').value, k, v, d.querySelector('#gfNote').value); };
    return d;
  },
  install() {
    if (typeof Admin === 'undefined' || !Admin.render || Admin._giftWrap) return false; Admin._giftWrap = true;
    const tc = Admin.tryCode.bind(Admin); Admin.tryCode = function (v) { const was = this.unlocked; tc(v); if (!was && this.unlocked) this._pass = String(v).trim(); };
    const rd = Admin.render.bind(Admin); Admin.render = function () { rd(); try { if (this.unlocked) { const grid = $('consoleBody').querySelector('.acgrid'); if (grid && !$('giftSec')) grid.insertBefore(Gifts.section(), grid.children[1] || null); } } catch (e) { } };
    const cm = Admin.command.bind(Admin); Admin.command = function (line) {
      const p = String(line || '').trim().split(/\s+/);
      if (p[0] && p[0].toLowerCase() === 'gift') { this.print('> ' + line);
        const [, to, k, ...rest] = p; const kind = { cash: 'cash', money: 'cash', car: 'car', prop: 'prop', property: 'prop', house: 'prop' }[(k || '').toLowerCase()]; const q = rest.join(' ').toLowerCase();
        if (!to || !kind || !q) { this.print('Usage: gift <name> cash <amount> · gift <name> car <car> · gift <name> prop <property>'); return; }
        if (kind === 'cash') Gifts.send(to, 'cash', parseInt(q.replace(/[$,k]/g, ''), 10) * (/k$/.test(q) ? 1000 : 1));
        else { const list = kind === 'car' ? CARS : PROPERTIES, o = list.find(x => x.id === q) || list.find(x => x.name.toLowerCase().includes(q)); if (!o) { this.print('No ' + (kind === 'car' ? 'car' : 'property') + ' called "' + q + '".'); return; } Gifts.send(to, kind, o.id); }
        return; }
      const r = cm(line); if (String(line).trim().toLowerCase() === 'help') this.print('gift <name> cash|car|prop <what> · send a player a gift (shows on their phone)'); return r; };
    return true;
  }
};
(function () { const go = () => { if (!Gifts.install()) return setTimeout(go, 300); Gifts.init(); }; go(); })();

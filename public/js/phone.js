'use strict';
const _hhMe = () => { try { return String((typeof Player !== 'undefined' && (Player.alias || (Player.pub && Player.pub()))) || '').slice(0, 18); } catch (e) { return ''; } };   // the player's own character name (never a real name)
/* ================= The phone: contacts, messages, web, ClipTube, dailies, map, camera ================= */
const CLIP_VIDEOS = [
  { t: 'We tried to land the Skylark (it went badly)', v: '41K', d: '12:08', c: ['#d7262e', '#86c5ff'] },
  { t: 'Driving EVERY supercar in Port Halcyon', v: '88K', d: '21:44', c: ['#ff8800', '#222'] },
  { t: 'Finding all 30 golden bow ties (no map)', v: '23K', d: '34:12', c: ['#f2c14e', '#2b2b2b'] },
  { t: 'Russel reacts to our driving', v: '112K', d: '9:30', c: ['#7d1d2c', '#f5d78e'] },
  { t: '5 star police chase… on foot?!', v: '57K', d: '15:02', c: ['#1b2a4a', '#ff3b3b'] },
  { t: 'Halcyon Heights mansion tour', v: '19K', d: '11:47', c: ['#cfe8b8', '#a4502f'] }
];

const Phone = {
  open: false, screen: 'home', msgs: [], subbed: false, hist: [],
  el() { return $('phone'); },
  toggle() { if (this.open) this.close(); else this.show(); },
  show() {
    if (G.mode !== 'play' || HUD.modalOpen || G.paused || Cutscene.active || !G.player || !G.player.alive) return;
    this.open = true; this.screen = 'home'; this.hist = []; this.el().classList.add('on'); Sound.tone(1040, 0.05, 0.05, 'sine');
    if (document.pointerLockElement) document.exitPointerLock(); this.render();
  },
  close() { if (!this.open) return; this.open = false; this.el().classList.remove('on'); this.stopVideo(); if (G.mode === 'play' && !G.paused && !HUD.modalOpen) lockPointer(); },
  go(s, arg) { this.hist.push([this.screen, this.arg]); this.screen = s; this.arg = arg; Sound.tone(880, 0.03, 0.04, 'sine'); this.render(); },
  back() { this.stopVideo(); if (!this.hist.length) return this.close(); const [s, a] = this.hist.pop(); this.screen = s; this.arg = a; this.render(); },
  logMsg(who, text) { this.msgs.unshift({ who, text, t: Math.floor(G.time || 12) + ':' + String(Math.floor(((G.time || 0) % 1) * 60)).padStart(2, '0') }); if (this.msgs.length > 60) this.msgs.pop(); if (this.open && this.screen === 'msgs') this.render(); },
  clock() { const t = G.time || 12; return Math.floor(t) + ':' + String(Math.floor((t % 1) * 60)).padStart(2, '0'); },
  frame(title, body, color) { return `<div class="ph-top"><span>${this.clock()}</span><span>▮▮▮ ◔</span></div>${title ? `<div class="ph-title" style="${color ? 'background:' + color : ''}"><button class="ph-back" data-act="back">‹</button>${title}</div>` : ''}<div class="ph-body">${body}</div><div class="ph-home"><button data-act="home">●</button></div>`; },
  render() {
    const E = this.el(), s = this.screen; let h = '';
    if (s === 'home') {
      const apps = [['contacts', 'Contacts', '☎', '#2ecc71'], ['msgs', 'Messages', '✉', '#3498db'], ['web', 'Internet', '◎', '#5d6d7e'], ['clip', 'ClipTube', '▶', '#ff7a1a'], ['daily', 'Challenges', '★', '#9ccc65'], ['map', 'Map', '⌖', '#16a085'], ['camera', 'Camera', '◉', '#34495e'], ['amen', 'Daily Verse', '✝', '#b8860b'], ['call', 'FaceCall', '◙', '#7d1d2c'], ['heist', 'Heists', '$', '#b7950b']];
      h = this.frame('', `<div class="ph-wall">PORT HALCYON<small>${fmtMoney(Player.cash)} · Rank ${Activities.rank}</small></div><div class="ph-grid">${apps.map(([k, n, i, c]) => `<button class="ph-app" data-go="${k}"><i style="background:${c}">${i}</i>${n}</button>`).join('')}</div>`);
    } else if (s === 'contacts') {
      const C = [['video', 'Russel · Video call', 'Chat with him face to face'], ['russel', 'Russel', 'Work, advice, chips'], ['amen', 'Brother Amen', 'Pray for me'], ['mech', 'Mechanic — Dutch', 'Delivers your cars · $300'], ['lawyer', 'Lawyer — M. Pemberton', 'Make the stars go away'], ['taxi', 'Halcyon Cabs', 'Ride to your waypoint'], ['plume', 'Victor Plume', '…why do you have this number?']];
      h = this.frame('Contacts', C.map(([k, n, sub]) => `<button class="ph-row" data-call="${k}"><b>${n}</b><small>${sub}</small></button>`).join(''), '#1e8449');
    } else if (s === 'msgs') {
      h = this.frame('Messages', this.msgs.length ? this.msgs.map(m => `<div class="ph-msg"><b>${esc(m.who)}</b><span>${esc(m.text)}</span><small>${m.t}</small></div>`).join('') : '<div class="ph-empty">No messages yet.</div>', '#2471a3');
    } else if (s === 'web') {
      const sites = [['motors', 'halcyonmotors.hc', 'Buy cars — delivered to you', '#1f618d'], ['guns', 'leadandleather.hc', 'Arms & armour, shipped today', '#3d3d3d'], ['homes', 'halcyonhomes.hc', 'Property listings', '#145a32'], ['herald', 'halcyonherald.hc', 'News from Port Halcyon', '#7b241c'], ['krunch', 'krunchies.hc', 'Russel\'s favourite chips', '#d68910']];
      h = this.frame('Internet', `<div class="ph-url">🔍 Search Port Halcyon</div>` + sites.map(([k, u, d, c]) => `<button class="ph-row" data-site="${k}"><b style="color:${c === '#3d3d3d' ? '#bbb' : '#fff'}"><i class="ph-dot" style="background:${c}"></i>${u}</b><small>${d}</small></button>`).join(''), '#4d5656');
    } else if (s === 'site') h = this.site(this.arg);
    else if (s === 'clip') {
      h = this.frame('<span class="ph-clip">▶ ClipTube</span>', `<div class="ct-banner"><div class="ct-av">F&amp;S</div><div><b>Flint and Steel</b><small>${esc(_hhMe())} · 1 channel on ClipTube</small></div></div>
        <button class="ct-sub ${this.subbed ? 'on' : ''}" data-act="sub">${this.subbed ? 'Subscribed ✓' : 'Subscribe'}</button>
        ${CLIP_VIDEOS.map((v, i) => `<button class="ct-vid" data-vid="${i}"><span class="ct-th" style="background:linear-gradient(135deg,${v.c[0]},${v.c[1]})"><em>${v.d}</em></span><span><b>${esc(v.t)}</b><small>Flint and Steel · ${v.v} views</small></span></button>`).join('')}`, '#111');
    } else if (s === 'video') {
      const v = CLIP_VIDEOS[this.arg]; h = this.frame('<span class="ph-clip">▶ ClipTube</span>', `<canvas id="ctCanvas" width="256" height="144"></canvas><div class="ct-vt"><b>${esc(v.t)}</b><small>Flint and Steel · ${esc(_hhMe())} · ${v.v} views</small></div><div class="ph-empty">${_hhMe() ? esc(_hhMe()) + ' is on it.' : ''} Stay tuned.</div>`, '#111');
    } else if (s === 'daily') {
      const D = Activities.daily; Activities.ensureDaily();
      h = this.frame('Challenges', `<div class="ph-card"><b>Rank ${Activities.rank}</b> · ${esc(Activities.title(Activities.rank))}<small>${Math.round(Activities.xp)} RP · next rank at ${Activities.need(Activities.rank + 1)}</small></div>` +
        D.list.map(k => { const c = DAILY_POOL.find(x => x.k === k); return `<div class="ph-card ${D.done[k] ? 'ok' : ''}">${D.done[k] ? '✓ ' : ''}${esc(c.t)}<small>${D.done[k] ? 'Done' : (D.prog[k] || 0) + ' / ' + c.n} · ${fmtMoney(c.cash)}</small></div>`; }).join('') +
        `<div class="ph-card">Golden bow ties<small>${Activities.bows.length} / ${BOW_COUNT} found</small></div><div class="ph-card">Best driving combo<small>${(Activities.best.combo || 0).toLocaleString()}</small></div>`, '#558b2f');
    } else if (s === 'camera') {
      h = this.frame('Camera', `<div class="ph-empty">Point the view where you want, then snap. The HUD is hidden in the photo.</div><button class="ph-big" data-act="snap">◉ Take photo</button>${this.photo ? `<img class="ph-photo" src="${this.photo}"><a class="ph-big" download="port-halcyon.png" href="${this.photo}">Save photo</a>` : ''}`, '#2c3e50');
    } else if (s === 'call') {
      if (!RusselBot.log.length) RusselBot.log.push({ me: false, text: RusselBot.hello() + ' Video call! Fancy. Ask me anything — jobs, the city, Plume, chips.' });
      h = this.frame('<span style="color:#f5d78e">● Russel</span>', `<div class="vc-wrap"><canvas id="vcCanvas"></canvas><div class="vc-live">LIVE</div><div class="vc-self">YOU</div></div><div id="vcLog" class="vc-log"></div><form id="vcForm" class="vc-form"><input id="vcIn" maxlength="200" autocomplete="off" placeholder="Say something to Russel…"><button>➤</button></form><button class="vc-end" data-act="back">End call</button>`, '#3a0f18');
    } else if (s === 'amen') {
      const v = pick(["Blessed are the well-dressed, for theirs is the lounge.", "A straight bow tie is the beginning of wisdom.", "Do unto others as you would have them drive unto you.", "Let not your chips go stale. — Russel 3:16 (unofficial)", "Be kind, signal your turns, and call your old teacher.", "The meek shall inherit the earth. The patient shall inherit the parking spot.", "A soft answer turns away wrath. A fast car turns away the police. Choose wisely.", "Honour thy mechanic, for he alone knows what that noise is.", "Pride goes before a fall, and a loud exhaust goes before a speeding fine.", "Give a man a chip, he eats for a moment. Teach a man to fry, and he opens a lounge.", "Be still, and know that the traffic will move eventually.", "Whatever your hand finds to do, do it with clean hands and a clean bumper.", "Love thy neighbour, even the one who parks across your driveway.", "There is a time to drive fast and a time to drive slow. School zones are the second one.", "Forgive seventy times seven times. Except Victor Plume. Him you may forgive slowly.", "The righteous man checks his mirrors. The wise man checks them twice.", "A cheerful heart is good medicine. A full tank is also good medicine.", "Do not store up treasures on earth, where moths and Clip-Ons break in and steal.", "Rejoice always, pray continually, and never trust a man in a velvet cravat.", "Every good tailor knows: measure twice, cut once, forgive often.", "He who walks with the wise grows wise. He who drives with Russel grows hungry.", "Let your yes be yes, your no be no, and your indicator be on.", "Humility is wearing a clip-on tie and admitting it.", "The road to ruin is paved with good intentions and unpaid parking tickets.", "Do not worry about tomorrow. Tomorrow has its own traffic.", "A gentle word at the lights is worth more than a thousand horn blasts.", "Rise early, pray humbly, eat chips moderately. Two out of three is a start, Russel.", "Peace begins with a smile. And a well-pressed shirt.", "Turn the other cheek, but keep both hands on the wheel.", "Even the smallest candle pushes back the dark. Even the smallest kindness pushes back the Clasps.", "Walk humbly, tip generously, and return what you borrow. Especially cars.", "Treat the stranger well. In Port Halcyon, the stranger is usually a bit odd, but still.", "Wisdom is knowing the speed limit. Grace is driving it anyway.", "The heavens declare glory. The billboards declare sales. Listen to the heavens.", "Patience is a virtue. Patience in a traffic jam is a miracle.", "What good is it to gain the whole city and lose your soul? Or your bow tie?", "Blessed is the one who stops for pedestrians, for he shall not be wanted by police.", "Pray as if it all depends on the Lord. Drive as if the brakes depend on you.", "A friend loves at all times, and helps you move house on a Sunday.", "When you fall, rise again. When you crash, call Dutch.", "Be slow to anger, quick to listen, and medium on the throttle.", "Charity covers a multitude of sins. So does a good car wash.", "I taught Russel many things. The chips he learned on his own.", "Go in peace. Come back in one piece.", "Today, be the reason somebody's day got a little better. Not worse. Put the rocket launcher down."]);
      h = this.frame('Daily Verse', `<div class="ph-verse">“${esc(v)}”<small>— Brother Amen</small></div>`, '#8d6e16');
    }
    E.innerHTML = h; this.bind();
    if (s === 'video') this.playVideo(this.arg);
    if (s === 'call') { const c = $('vcCanvas'); if (!VideoCall.start(c)) c.replaceWith(Object.assign(document.createElement('div'), { className: 'ph-empty', textContent: '(video unavailable — voice only)' }));
      const inp = $('vcIn'); inp.onfocus = () => { Input.typing = true; Input.keys = {}; }; inp.onblur = () => { Input.typing = false; };
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') inp.blur(); };
      $('vcForm').onsubmit = (e) => { e.preventDefault(); const v = inp.value; inp.value = ''; RusselBot.send(v); };
      this.renderCall(); setTimeout(() => inp.focus(), 50); Sound.tone(660, 0.12, 0.05, 'sine'); }
  },
  bind() {
    const E = this.el();
    E.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const k = b.dataset.go; if (k === 'map') { this.close(); HUD.openMap(); } else if (k === 'heist') { this.close(); Heist.openBoard(); } else this.go(k); });
    E.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const a = b.dataset.act;
      if (a === 'back') this.back(); else if (a === 'home') { this.stopVideo(); this.hist = []; this.screen = 'home'; this.render(); }
      else if (a === 'sub') { this.subbed = !this.subbed; this.render(); if (this.subbed) HUD.toast('Subscribed to Flint and Steel'); }
      else if (a === 'snap') this.snap(); });
    E.querySelectorAll('[data-call]').forEach(b => b.onclick = () => this.call(b.dataset.call));
    E.querySelectorAll('[data-site]').forEach(b => b.onclick = () => this.go('site', b.dataset.site));
    E.querySelectorAll('[data-vid]').forEach(b => b.onclick = () => this.go('video', +b.dataset.vid));
    E.querySelectorAll('[data-buyprop]').forEach(b => b.onclick = () => { const p = PROP[b.dataset.buyprop]; Props.buy(p); this.render(); });
    E.querySelectorAll('[data-wp]').forEach(b => b.onclick = () => { const p = PROP[b.dataset.wp]; G.waypoint = { x: p.x, z: p.z }; HUD.toast('Waypoint set: ' + p.name); });
    E.querySelectorAll('[data-tyres]').forEach(b => b.onclick = () => { const c = G.player.inCar; if (!c || !c.flatN) return; if (Player.cash < 250) { HUD.toast('Not enough cash'); return; } Player.addCash(-250); c.fixTyres(); Sound.cash && Sound.cash(); HUD.subtitle('Dutch (Mechanic)', 'Fresh rubber, mate. Try not to get shot this time.', 4); this.close(); });
    E.querySelectorAll('[data-mech]').forEach(b => b.onclick = () => this.deliverNear(Player.ownedCars[+b.dataset.mech]));
    E.querySelectorAll('[data-chips]').forEach(b => b.onclick = () => { if (Player.cash < 5) return HUD.toast('Not enough cash.'); Player.addCash(-5); G.player.hp = Math.min(100, G.player.hp + 10); HUD.toast('Krunchies delivered by drone. Crunchy. +10 health'); });
  },
  /* ---------- contacts ---------- */
  call(who) {
    const P = G.player; Sound.tone(440, 0.4, 0.04, 'sine'); setTimeout(() => Sound.tone(440, 0.4, 0.04, 'sine'), 700);
    if (who === 'video') { this.go('call'); return; }
    if (who === 'russel') { this.close(); setTimeout(() => Missions.talk(true), 300); return; }
    if (who === 'amen') { const heal = P.hp < 100; P.hp = Math.min(100, P.hp + 25); HUD.subtitle('Brother Amen', pick(['Bless you, my child. Look after my old student Russel.', 'I am praying for you. Mostly for your driving.', 'Go in peace. And tell Russel to call his old teacher.', 'The Lord provides. Today He provides twenty-five health.']), 5); if (heal) HUD.toast('Blessed: +25 health'); this.logMsg('Brother Amen', 'Bless you.'); return; }
    if (who === 'mech') return this.mechanic();
    if (who === 'lawyer') { const L = Wanted.level; if (!L) return HUD.subtitle('M. Pemberton (Lawyer)', 'You\'re not wanted for anything. Please stop calling me at dinner.', 4);
      if (L > 3) return HUD.subtitle('M. Pemberton (Lawyer)', 'Three stars is my limit. Four? Lose them yourself. Then call me.', 4);
      const fee = 2500 * L; if (Player.cash < fee) return HUD.subtitle('M. Pemberton (Lawyer)', 'My fee is ' + fmtMoney(fee) + '. Call back when you can afford justice.', 4);
      Player.addCash(-fee); Wanted.clear(); HUD.subtitle('M. Pemberton (Lawyer)', 'Done. Paperwork filed. You were never there.', 4); this.close(); return; }
    if (who === 'taxi') return this.taxi();
    if (who === 'plume') { HUD.subtitle('Victor Plume', pick(['How did you get this number? Is that a clip-on in your voice?', 'Tell Russel his bow tie is crooked. I can hear it from here.', 'I am NOT available. I am being fitted.', 'Leave a message after the tone. Actually don\'t.']), 5); this.logMsg('Victor Plume', 'Who is this?'); }
  },
  mechanic() {
    const list = Player.ownedCars.map((o, i) => ({ o, i })).filter(x => !x.o.out);
    if (!list.length && !(G.player.inCar && G.player.inCar.flatN)) { HUD.subtitle('Dutch (Mechanic)', 'You haven\'t got anything in storage, mate. Buy a car and a garage first.', 4); return; }
    this.screen = 'site'; this.arg = 'mech'; this.render();
  },
  deliverNear(o) {
    const P = G.player; if (Player.cash < 300) return HUD.toast('Dutch wants $300.');
    let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(P.x, P.z, 12, 40); if (!s) { const r = World.collideCircle(P.x + 5, P.z + 5, 2.5, 0); s = { x: r.x, z: r.z, h: P.h || 0 }; }
    Player.addCash(-300); const c = Vehicles.add(new Car(o.id, s.x, s.z, s.h, o.color)); c.owned = true; c.parked = true; o.out = true; c.ownedEntry = o;
    G.waypoint = { x: s.x, z: s.z }; HUD.subtitle('Dutch (Mechanic)', 'Your ' + CAR[o.id].name + ' is round the corner. Waypoint\'s on your map.', 5); this.close();
  },
  taxi() {
    const P = G.player; const w = G.waypoint; if (!w) return HUD.subtitle('Halcyon Cabs', 'Where to, love? Set a waypoint on your map (M) and call back.', 4);
    if (Wanted.level) return HUD.subtitle('Halcyon Cabs', 'Not with the police after you, sorry.', 4);
    if (P.inCar) return HUD.subtitle('Halcyon Cabs', 'You\'ve already got a car, love.', 3);
    const d = Math.hypot(w.x - P.x, w.z - P.z), fare = Math.round(40 + d * 0.6); if (Player.cash < fare) return HUD.toast('The fare is ' + fmtMoney(fare) + '.');
    let s = null; for (let k = 0; k < 30 && !s; k++) s = World.randomLane(w.x, w.z, 0, 50); if (!s) s = { x: w.x, z: w.z };
    this.close(); const f = $('fade'); f.classList.add('on'); HUD.subtitle('Halcyon Cabs', 'On our way. Sit back and enjoy the ride.', 3);
    setTimeout(() => { Player.addCash(-fare); const r = World.collideCircle(s.x + 4, s.z, 0.5, 0); P.x = r.x; P.z = r.z; P.y = World.groundY(P.x, P.z); P.H.root.position.set(P.x, P.y, P.z); G.time = (G.time + d / 2400) % 24; G.waypoint = null; HUD.toast('Taxi fare: ' + fmtMoney(fare)); }, 900);
    setTimeout(() => f.classList.remove('on'), 1700);
  },
  /* ---------- websites ---------- */
  site(k) {
    if (k === 'motors') { setTimeout(() => { this.close(); Shops._phone = true; Shops.cars(); }, 0); return this.frame('halcyonmotors.hc', '<div class="ph-empty">Loading…</div>', '#1f618d'); }
    if (k === 'guns') { setTimeout(() => { this.close(); Shops.guns(); }, 0); return this.frame('leadandleather.hc', '<div class="ph-empty">Loading…</div>', '#3d3d3d'); }
    if (k === 'homes') return this.frame('halcyonhomes.hc', `<div class="ph-hero" style="background:#145a32">HALCYON HOMES<small>Garages included. Neighbours not.</small></div>` + PROPERTIES.map(p => `<div class="ph-card ${Props.owned(p.id) ? 'ok' : ''}"><b>${p.name}</b><small>${p.area} · ${p.cap}-car garage · ${fmtMoney(p.price)}</small><div class="ph-btns">${Props.owned(p.id) ? '<span>Owned ✓</span>' : `<button data-buyprop="${p.id}" ${Player.cash < p.price ? 'disabled' : ''}>Buy</button>`}<button data-wp="${p.id}">Waypoint</button></div></div>`).join(''), '#145a32');
    if (k === 'herald') {
      const S = Missions.storyIdx, news = [
        S >= 8 ? ['Clip-On gang disbanded', 'Victor Plume seen leaving town in a hurry, tie askew.'] : S >= 3 ? ['Clip-On gang activity rising', 'Police urge residents to report suspicious neckwear.'] : ['Mystery new arrival in Port Halcyon', 'Locals spot a newcomer at The Velvet Bow.'],
        [G.stats.kills > 50 ? 'Crime wave grips the city' : 'Quiet week in Port Halcyon', G.stats.kills > 50 ? 'Halcyon PD "very busy, honestly".' : 'Police report record number of donuts eaten.'],
        ['Golden bow ties spotted around town', Activities.bows.length + ' of ' + BOW_COUNT + ' already found by a mystery collector.'],
        ['Stunt plane buzzes downtown', 'Halcyon International "not thrilled", say officials.'],
        ['Local monk sees bright light', 'Brother Amen: "It was me. I was the light."'],
        ['Chip shortage at The Velvet Bow', 'Owner blames "a very hungry man in a bow tie".']];
      return this.frame('halcyonherald.hc', `<div class="ph-hero" style="background:#7b241c">THE HALCYON HERALD<small>${new Date().toDateString()}</small></div>` + news.map(([t, s]) => `<div class="ph-card"><b>${esc(t)}</b><small>${esc(s)}</small></div>`).join(''), '#7b241c');
    }
    if (k === 'krunch') return this.frame('krunchies.hc', `<div class="ph-hero" style="background:#d68910">KRUNCHIES<small>Salt &amp; vinegar · As eaten by Russel</small></div><div class="ph-card">One packet, delivered by drone<small>Restores a little health. Russel approved.</small><div class="ph-btns"><button data-chips="1">Buy · $5</button></div></div><div class="ph-card"><b>Customer review</b><small>“Yay! Chips.” — R., The Velvet Bow ★★★★★</small></div>`, '#d68910');
    if (k === 'mech') { const list = Player.ownedCars.map((o, i) => ({ o, i })).filter(x => !x.o.out);
      const fx = G.player.inCar && G.player.inCar.flatN ? `<button class="ph-row" data-tyres="1"><b>Roadside tyre fix</b><small>$250 · ${G.player.inCar.flatN} flat${G.player.inCar.flatN > 1 ? 's' : ''} · fixed on the spot</small></button>` : '';
      return this.frame('Dutch — Mechanic', fx + `<div class="ph-empty">Which one? $300 delivery.</div>` + list.map(({ o, i }) => `<button class="ph-row" data-mech="${i}"><b>${CAR[o.id].name}</b><small>${o.prop && PROP[o.prop] ? PROP[o.prop].name : 'Storage'}</small></button>`).join(''), '#6e2c00'); }
    return this.frame('Not found', '<div class="ph-empty">404</div>');
  },
  /* ---------- ClipTube "video" ---------- */
  playVideo(i) {
    const c = $('ctCanvas'); if (!c) return; const g = c.getContext('2d'), v = CLIP_VIDEOS[i]; let t = 0; const sparks = [];
    this.stopVideo();
    this._vid = setInterval(() => { t += 1 / 30;
      const gr = g.createLinearGradient(0, 0, 256, 144); gr.addColorStop(0, v.c[0]); gr.addColorStop(1, v.c[1]); g.fillStyle = gr; g.fillRect(0, 0, 256, 144);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 256, 144);
      // flint striking steel
      const hit = (t % 1.2) < 0.1; g.save(); g.translate(110, 78); g.rotate(-0.4 + (hit ? 0.25 : Math.sin(t * 5) * 0.1)); g.fillStyle = '#5b5b5b'; g.fillRect(-6, -26, 14, 30); g.restore();
      g.fillStyle = '#cfd4da'; g.fillRect(122, 70, 46, 8);
      if (hit) for (let k = 0; k < 14; k++) sparks.push({ x: 124, y: 72, vx: Math.random() * 4 - 0.5, vy: -Math.random() * 3, l: 1 });
      for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.15; s.l -= 0.04; g.fillStyle = `rgba(255,${180 + Math.random() * 60 | 0},80,${Math.max(0, s.l)})`; g.fillRect(s.x, s.y, 2, 2); }
      while (sparks.length && sparks[0].l <= 0) sparks.shift();
      g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('FLINT AND STEEL', 128, 22); g.font = '10px sans-serif'; g.fillText(_hhMe(), 128, 36);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 140, 256, 4); g.fillStyle = '#ff7a1a'; g.fillRect(0, 140, (t / 30 % 1) * 256, 4);
    }, 33);
  },
  stopVideo() { if (this._vid) { clearInterval(this._vid); this._vid = null; } if (typeof VideoCall !== 'undefined' && VideoCall.on) VideoCall.stop(); if (Input.typing && document.activeElement && document.activeElement.id === 'vcIn') { document.activeElement.blur(); Input.typing = false; } },
  renderCall() { const L = $('vcLog'); if (!L) return; L.innerHTML = RusselBot.log.map(m => `<div class="vc-m ${m.me ? 'me' : ''}">${esc(m.text)}</div>`).join('') + (RusselBot.busy ? '<div class="vc-m typing">Russel is typing…</div>' : ''); L.scrollTop = L.scrollHeight; },
  /* ---------- camera ---------- */
  snap() {
    const E = this.el(); E.style.visibility = 'hidden'; document.body.classList.add('cine');
    try { if (G.composer && !G.lowQ) G.composer.render(); else G.renderer.render(G.scene, G.camera); this.photo = G.renderer.domElement.toDataURL('image/png'); } catch (e) { this.photo = null; HUD.toast('Camera failed.'); }
    E.style.visibility = ''; document.body.classList.remove('cine'); Sound.tone(1800, 0.05, 0.08, 'square'); this.render();
  }
};

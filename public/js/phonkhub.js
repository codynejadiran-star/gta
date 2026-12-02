'use strict';
/* ================= Phonk Hub: the city's #1 (only) streaming site for drift phonk =================
   Self-contained phone add-on. Adds an app to the home screen and plays procedurally generated phonk
   (cowbell melody, distorted 808, hats, claps) that keeps playing while you drive. If the phone isn't
   there it quietly does nothing. */
const PHONK_TRACKS = [
  { t: 'MURDER ON MY CHIPS', a: 'DJ Russel', v: '6.9M', bpm: 144, root: 41, seed: 3, tag: 'Russel says it\'s "a bit loud, gass"' },
  { t: 'COWBELL APOCALYPSE', a: 'Phonkfather', v: '12.4M', bpm: 152, root: 39, seed: 7, tag: 'Banned in 3 farms' },
  { t: 'DRIFTING THROUGH KINGSWAY', a: 'Lil Handbrake', v: '4.2M', bpm: 138, root: 43, seed: 11, tag: 'Drift certified ✓' },
  { t: 'VELVET VOLLEY (Plume Diss)', a: 'Clip-On Mafia', v: '880K', bpm: 148, root: 40, seed: 5, tag: 'Plume has asked for this to be removed' },
  { t: 'SALT & VINEGAR MEMPHIS', a: 'Krunchies Gang', v: '2.7M', bpm: 136, root: 42, seed: 13, tag: 'Sponsored by Krunchies™' },
  { t: 'BLESSED 808', a: 'Brother Amen (did not consent)', v: '777K', bpm: 140, root: 38, seed: 21, tag: 'Holy cowbell' },
  { t: 'TOKYO DRIFT BUT IT\'S A MINIVAN', a: 'Soccer Mum Phonk', v: '3.3M', bpm: 132, root: 44, seed: 17, tag: 'Seats 7. Drifts 0.' },
  { t: 'POLICE CAN\'T CATCH THE BOW TIE', a: 'Russel & The Tweeds', v: '9.1M', bpm: 156, root: 37, seed: 29, tag: '5 stars on the charts AND the police radio' }
];
const PHONK_COMMENTS = [
  ['handbrake_harold', 'played this in my mum\'s hatchback and it started drifting on its own'],
  ['nan_with_a_skyline', 'my nan heard this and renewed her licence'],
  ['cowbell_enjoyer', 'the cowbell at 0:12 healed my back pain'],
  ['velvetbow_regular', 'Russel blasts this in the lounge every Friday. the chips taste faster'],
  ['det_kask_official', 'Listening to this is not illegal. Driving like this is. — M.K.'],
  ['amen_fan_club', 'Brother Amen would want you to signal while drifting'],
  ['plume_lawyer_dept', 'Our client would like to remind everyone that velvet is NOT bulletproof. Wait. It is.'],
  ['lil_handbrake', 'new album "Sideways Forever" out never']
];
const PhonkHub = {
  playing: -1, step: 0, nextT: 0, timer: null, more: false, liked: {}, tab: 'trend',
  // ---------- audio ----------
  ensure() { if (typeof Sound === 'undefined') return null; if (!Sound.ctx && Sound.init) Sound.init(); return Sound.ctx || null; },
  out() {
    const c = this.ensure(); if (!c) return null; if (this.bus) return this.bus;
    const g = c.createGain(); g.gain.value = 0.42; const sat = c.createWaveShaper(), k = 2.2, n = 1024, cv = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; cv[i] = (1 + k) * x / (1 + k * Math.abs(x)); } sat.curve = cv;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; g.connect(sat); sat.connect(lp); lp.connect(Sound.master || c.destination); this.bus = g; this.lp = lp; return g;
  },
  noiseBuf(c) { if (this._nb) return this._nb; const b = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (this._nb = b); },
  midi(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  cowbell(c, t, note, vol) {   // two detuned squares through a bandpass = that phonk cowbell
    const o = this.out(), env = c.createGain(), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = this.midi(note) * 1.4; bp.Q.value = 2.5;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(vol, t + 0.004); env.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    for (const r of [1, 1.48]) { const s = c.createOscillator(); s.type = 'square'; s.frequency.value = this.midi(note) * r; s.connect(bp); s.start(t); s.stop(t + 0.34); }
    bp.connect(env); env.connect(o);
  },
  bass(c, t, note, len) {   // distorted 808 with a pitch drop
    const o = this.out(), s = c.createOscillator(), env = c.createGain(); s.type = 'sine';
    s.frequency.setValueAtTime(this.midi(note) * 2.2, t); s.frequency.exponentialRampToValueAtTime(this.midi(note), t + 0.06);
    env.gain.setValueAtTime(0.9, t); env.gain.exponentialRampToValueAtTime(0.01, t + len); s.connect(env); env.connect(o); s.start(t); s.stop(t + len + 0.02);
  },
  kick(c, t) { const o = this.out(), s = c.createOscillator(), e = c.createGain(); s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(42, t + 0.12); e.gain.setValueAtTime(1, t); e.gain.exponentialRampToValueAtTime(0.01, t + 0.25); s.connect(e); e.connect(o); s.start(t); s.stop(t + 0.27); },
  hiss(c, t, dur, freq, vol, type = 'highpass') { const o = this.out(), s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noiseBuf(c); f.type = type; f.frequency.value = freq; e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(e); e.connect(o); s.start(t); s.stop(t + dur + 0.02); },
  pattern(tr) {   // a 32-step loop from the track's seed: minor-pentatonic cowbell riff, 808 line, drum grid
    const r = mulberry32(tr.seed * 977), sc = [0, 3, 5, 7, 10, 12, 15], bell = [], bass = [];
    for (let i = 0; i < 32; i++) bell.push(r() < (i % 4 === 0 ? 0.85 : i % 2 ? 0.35 : 0.55) ? tr.root + 36 + sc[Math.floor(r() * sc.length)] : null);
    for (let i = 0; i < 32; i++) bass.push(i % 8 === 0 || (i % 8 === 6 && r() < 0.6) || (i % 16 === 11 && r() < 0.5) ? tr.root + [0, 0, 3, -2, 5][Math.floor(r() * 5)] : null);
    return { bell, bass };
  },
  tick() {
    const c = this.ensure(); if (!c || this.playing < 0) return; const tr = PHONK_TRACKS[this.playing], spb = 60 / tr.bpm / 4;
    if (!this.pat) this.pat = this.pattern(tr);
    while (this.nextT < c.currentTime + 0.15) {
      const t = this.nextT, i = this.step % 32, bar = Math.floor(this.step / 32) % 4;
      if (this.pat.bell[i] != null && (bar > 0 || i < 16)) this.cowbell(c, t, this.pat.bell[i] + (bar === 3 && i >= 24 ? 2 : 0), 0.22);
      if (this.more && i % 2 === 1 && this.pat.bell[(i + 5) % 32] != null) this.cowbell(c, t, this.pat.bell[(i + 5) % 32] + 12, 0.12);   // MORE COWBELL
      if (this.pat.bass[i] != null && bar > 0) this.bass(c, t, this.pat.bass[i], spb * 5);
      if (bar > 0 && (i % 16 === 0 || i % 16 === 10)) this.kick(c, t);
      if (bar > 0 && i % 8 === 4) { this.hiss(c, t, 0.18, 1200, 0.5, 'bandpass'); this.hiss(c, t + 0.012, 0.12, 1500, 0.35, 'bandpass'); }   // clap
      this.hiss(c, t, i % 4 === 2 ? 0.09 : 0.035, 7000, i % 2 ? 0.08 : 0.14);                                                                   // hats
      if (bar === 3 && i >= 28) this.hiss(c, t, 0.03, 6500, 0.16);                                                                             // triplet roll
      this.nextT += spb; this.step++;
    }
    this.lp.frequency.setTargetAtTime(this.step % 128 < 16 ? 1400 : 9000, c.currentTime, 0.4);   // filtered intro on every loop
  },
  play(i) {
    const c = this.ensure(); if (!c) { HUD.toast('No audio on this device'); return; }
    if (c.state === 'suspended') c.resume(); this.out();
    this.playing = i; this.pat = null; this.step = 0; this.nextT = c.currentTime + 0.08;
    clearInterval(this.timer); this.timer = setInterval(() => { try { this.tick(); } catch (e) { this.stop(); } }, 50);
    const tr = PHONK_TRACKS[i]; HUD.toast('♪ Now playing: ' + tr.t + ' — ' + tr.a);
  },
  stop() { clearInterval(this.timer); this.timer = null; this.playing = -1; this.pat = null; },
  next() { this.play(this.playing < 0 ? 0 : (this.playing + 1) % PHONK_TRACKS.length); },
  // ---------- the page ----------
  page() {
    const P = Phone, list = this.tab === 'cow' ? PHONK_TRACKS.slice().sort((a, b) => b.bpm - a.bpm) : this.tab === 'drift' ? PHONK_TRACKS.filter(t => /DRIFT|KINGSWAY|BOW TIE|MINIVAN|COWBELL/.test(t.t)) : PHONK_TRACKS;
    const logo = '<span style="font:900 18px Inter,sans-serif;letter-spacing:-.5px">Phonk<span style="background:#ff9000;color:#000;border-radius:4px;padding:0 4px;margin-left:2px">hub</span></span>';
    const now = this.playing >= 0 ? PHONK_TRACKS[this.playing] : null;
    const bars = '<span class="pk-viz">' + [0, 1, 2, 3, 4, 5].map(k => `<i style="animation-delay:${k * 0.11}s"></i>`).join('') + '</span>';
    const nowCard = now ? `<div class="pk-now">${bars}<div style="flex:1;min-width:0"><b>${esc(now.t)}</b><small>${esc(now.a)} · ${now.bpm} BPM</small></div></div>
      <div class="ph-btns" style="margin-bottom:8px"><button data-pk="stop">■ Stop</button><button data-pk="next" class="ghost">Next ▸</button><button data-pk="more" class="ghost" style="${this.more ? 'border-color:#ff9000;color:#ff9000' : ''}">${this.more ? 'MAX COWBELL' : '+ More cowbell'}</button></div>` : `<div class="ph-empty" style="padding:6px">Tap a track. It keeps playing while you drive.</div>`;
    const tabs = [['trend', 'Hot'], ['cow', 'Most Cowbelled'], ['drift', 'Drift Certified']].map(([k, n]) => `<button data-pktab="${k}" class="pk-tab ${this.tab === k ? 'on' : ''}">${n}</button>`).join('');
    const rows = list.map(tr => { const i = PHONK_TRACKS.indexOf(tr), hue = (tr.seed * 47) % 360; return `<button class="pk-row ${i === this.playing ? 'on' : ''}" data-pkplay="${i}"><span class="pk-th" style="background:linear-gradient(135deg,hsl(${hue},70%,22%),#000)"><em>${tr.bpm}</em>${i === this.playing ? '▮▮' : '▶'}</span><span style="flex:1;min-width:0"><b>${esc(tr.t)}</b><small>${esc(tr.a)}</small><small>${tr.v} cowbells · ${esc(tr.tag)}</small></span></button>`; }).join('');
    const com = PHONK_COMMENTS.slice((this.playing + 8) % 4, (this.playing + 8) % 4 + 4).map(([u, t]) => `<div class="ph-msg"><b>@${u}</b>${esc(t)}</div>`).join('');
    const css = `<style>.pk-tab{background:#1b1b1b;color:#bbb;border:0;border-radius:14px;padding:4px 9px;font-size:11px;margin:0 4px 8px 0;cursor:pointer}.pk-tab.on{background:#ff9000;color:#000}
      .pk-row{display:flex;gap:8px;width:100%;text-align:left;background:none;border:0;color:#eee;padding:5px 0;cursor:pointer;border-bottom:1px solid #1d1d1d}.pk-row.on b{color:#ff9000}.pk-row b{display:block;font-size:12px}.pk-row small{display:block;color:#888;font-size:10px}
      .pk-th{flex:0 0 58px;height:42px;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:16px;color:#ff9000;position:relative}.pk-th em{position:absolute;right:2px;bottom:2px;font-style:normal;font-size:8px;color:#fff;background:rgba(0,0,0,.7);padding:0 2px;border-radius:2px}
      .pk-now{display:flex;gap:9px;align-items:center;background:linear-gradient(90deg,#2a1a00,#111);border:1px solid #ff9000;border-radius:10px;padding:8px;margin-bottom:6px}.pk-now b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pk-now small{color:#ffb347;font-size:10px}
      .pk-viz{display:flex;gap:2px;align-items:flex-end;height:26px}.pk-viz i{width:4px;background:#ff9000;animation:pkv .5s infinite alternate ease-in-out}@keyframes pkv{from{height:4px}to{height:26px}}
      .pk-foot{color:#666;font-size:10px;text-align:center;padding:10px 4px}</style>`;
    return P.frame(logo, css + nowCard + `<div>${tabs}</div>` + rows + `<div class="shopcat" style="font-size:13px;color:#ff9000">Comments</div>` + com +
      `<div class="pk-foot">Phonk Hub™ · 100% family-friendly cowbell content · Premium removes the ads (there are no ads, just more cowbell) · Please drift responsibly</div>`, '#000');
  },
  bind(E) {
    E.querySelectorAll('[data-pkplay]').forEach(b => b.onclick = () => { const i = +b.dataset.pkplay; if (i === this.playing) this.stop(); else this.play(i); Phone.render(); });
    E.querySelectorAll('[data-pktab]').forEach(b => b.onclick = () => { this.tab = b.dataset.pktab; Phone.render(); });
    E.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const a = b.dataset.pk; if (a === 'stop') this.stop(); else if (a === 'next') this.next(); else if (a === 'more') { this.more = !this.more; if (this.more) HUD.toast('MORE COWBELL'); } Phone.render(); });
  }
};
// hook the phone: add the app to the home screen and draw our page when it's open
(function () {
  if (typeof Phone === 'undefined' || typeof Phone.render !== 'function') return;
  const render = Phone.render;
  Phone.render = function () {
    if (this.screen === 'phonkhub') { const E = this.el(); E.innerHTML = PhonkHub.page(); try { this.bind(); } catch (e) { } PhonkHub.bind(E); return; }
    const r = render.apply(this, arguments);
    try { if (this.screen === 'home') { const grid = this.el().querySelector('.ph-grid'); if (grid && !grid.querySelector('[data-phonkhub]')) {
      const b = document.createElement('button'); b.className = 'ph-app'; b.setAttribute('data-phonkhub', '1'); b.innerHTML = '<i style="background:#000;border:1px solid #ff9000;font:900 11px Inter,sans-serif;color:#fff">P<span style="background:#ff9000;color:#000;border-radius:2px;padding:0 1px">h</span></i>Phonk Hub';
      b.onclick = () => Phone.go('phonkhub'); grid.appendChild(b); } } } catch (e) { }
    return r;
  };
  // a "now playing" pill on the HUD while a track runs
  setInterval(() => { try { let el = document.getElementById('pkNow'); if (!el) { el = document.createElement('div'); el.id = 'pkNow'; el.style.cssText = 'position:fixed;left:330px;bottom:20px;font:600 11px Inter,sans-serif;color:#ff9000;text-shadow:1px 1px 2px #000;pointer-events:none;display:none'; document.body.appendChild(el); }
    const t = PhonkHub.playing >= 0 ? PHONK_TRACKS[PhonkHub.playing] : null; el.style.display = t && typeof G !== 'undefined' && G.mode === 'play' ? 'block' : 'none'; if (t) el.textContent = '♪ Phonk Hub · ' + t.t; } catch (e) { } }, 1000);
})();

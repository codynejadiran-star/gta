'use strict';
/* ================= HALCYON HEAT — core ================= */
const G = { time: 13.0, timeScale: 1, paused: true, started: false, frame: 0, t: 0 };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const mod = (a, n) => ((a % n) + n) % n;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };
const fmtMoney = (n) => '$' + Math.floor(n).toLocaleString('en-US');
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------------- Input ---------------- */
const Input = {
  keys: {}, pressed: {}, released: {},
  mouse: { dx: 0, dy: 0, left: false, right: false, leftPressed: false, wheel: 0 },
  locked: false, typing: false,
  down(k) { return !!this.keys[k]; },
  hit(k) { return !!this.pressed[k]; },
  endFrame() { this.pressed = {}; this.released = {}; this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.leftPressed = false; this.mouse.wheel = 0; }
};
addEventListener('keydown', (e) => {
  if (Input.typing) return;
  const k = e.code;
  if (!Input.keys[k]) Input.pressed[k] = true;
  Input.keys[k] = true;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => { Input.keys[e.code] = false; Input.released[e.code] = true; });
addEventListener('blur', () => { Input.keys = {}; Input.mouse.left = Input.mouse.right = false; });
addEventListener('mousemove', (e) => {
  if (Input.locked || (G.started && !G.paused && Input.noLock)) { Input.mouse.dx += e.movementX || 0; Input.mouse.dy += e.movementY || 0; }
});
addEventListener('mousedown', (e) => {
  if (e.button === 0) { Input.mouse.left = true; Input.mouse.leftPressed = true; }
  if (e.button === 2) Input.mouse.right = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) Input.mouse.left = false; if (e.button === 2) Input.mouse.right = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { Input.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });

/* ---------------- Audio (all synthesized) ---------------- */
const Sound = {
  ctx: null, master: null, noise: null, engine: null, enabled: true,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(), sr = c.sampleRate;
      this.master = c.createGain(); this.master.gain.value = 0.6;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
      this.master.connect(comp); comp.connect(c.destination);
      // noise buffers: white + brown (deeper, more natural)
      const len = sr * 2; const wb = c.createBuffer(1, len, sr), bb = c.createBuffer(1, len, sr); const w = wb.getChannelData(0), b = bb.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { w[i] = Math.random() * 2 - 1; last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5; }
      this.noise = wb; this.brown = bb;
      // city reverb: generated impulse response with early reflections off buildings + diffuse tail
      const irLen = Math.floor(sr * 2.2), ir = c.createBuffer(2, irLen, sr);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < irLen; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.2) * Math.exp(-t * 1.6) * 0.55; }
        for (let k = 0; k < 9; k++) { const at = Math.floor(sr * (0.012 + Math.random() * 0.14)); d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.6 - k * 0.05); } }
      this.verb = c.createConvolver(); this.verb.buffer = ir; this.verbIn = c.createGain(); this.verbIn.gain.value = 0.5;
      const vlp = c.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 5200; this.verbIn.connect(this.verb); this.verb.connect(vlp); vlp.connect(this.master);
      this.makeEngine(); this.makeLoops();
    } catch (e) { console.warn(e); this.ctx = null; }
  },
  dist(x, y, z) { if (x === undefined || !G.cam) return 0; return Math.sqrt(dist2(x, z, G.cam.x, G.cam.z) + (y - G.cam.y) ** 2); },
  vol(x, y, z) { return 1 / (1 + this.dist(x, y, z) / 18); },
  /* route a one-shot: distance muffling, speed-of-sound delay, more reverb when far */
  out(node, x, y, z, wet = 0.25) {
    const c = this.ctx, d = this.dist(x, y, z);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = clamp(18000 / (1 + d / 35), 900, 18000);
    const dry = c.createGain(), wg = c.createGain(); dry.gain.value = 1 / (1 + d / 18); wg.gain.value = wet * clamp(0.4 + d / 60, 0.4, 1.6) / (1 + d / 60);
    node.connect(lp); let tail = lp;
    if (d > 30) { const dl = c.createDelay(1.5); dl.delayTime.value = Math.min(1.4, d / 343); lp.connect(dl); tail = dl; }
    tail.connect(dry); tail.connect(wg); dry.connect(this.master); wg.connect(this.verbIn);
    return dry.gain.value;
  },
  src(buf, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; return s; },
  env(g, t, a, peak, dec, curve = 'exp') { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  /* legacy-compatible noise burst */
  burst(dur, freq, q, gain, type = 'bandpass', x, y, z, pitchDrop = 0) {
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime;
    const s = this.src(this.noise, 0.8 + Math.random() * 0.4); const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (pitchDrop) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * pitchDrop), t + dur);
    const g = c.createGain(); this.env(g, t, 0.002, gain, dur); s.connect(f); f.connect(g); this.out(g, x, y, z, 0.2); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(freq, dur, gain, type = 'sine', slide = 0) {
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime; const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    const g = c.createGain(); this.env(g, t, 0.004, gain, dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  /* ---------- weapons: supersonic crack + muzzle blast + low thump + mechanism + city echo ---------- */
  GUN: { pistol: [0.7, 0.9, 3200, 0.5, 140, 0.16, 0.5], heavy: [0.9, 1.1, 2400, 0.9, 95, 0.26, 0.7], smg: [0.6, 0.75, 3600, 0.35, 160, 0.1, 0.4], rifle: [1, 1.0, 2800, 0.7, 110, 0.2, 0.75],
    shotgun: [0.6, 1.3, 1700, 1.1, 75, 0.34, 0.9], sniper: [1.2, 1.25, 2200, 1.0, 70, 0.4, 1.2], mini: [0.5, 0.6, 3400, 0.3, 150, 0.07, 0.35], rocket: [0, 0.6, 900, 0.8, 60, 0.6, 1] },
  shot(w, x, y, z) {
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime, k = w.snd || 'pistol';
    if (k === 'swing') { const s = this.src(this.noise); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.14); f.Q.value = 1.2; const g = c.createGain(); this.env(g, t, 0.04, 0.25, 0.12); s.connect(f); f.connect(g); this.out(g, x, y, z, 0.05); s.start(t, Math.random()); s.stop(t + 0.25); return; }
    const [crack, blast, bodyF, thump, thF, dec, tail] = this.GUN[k] || this.GUN.pistol, r = 0.92 + Math.random() * 0.16;
    const bus = c.createGain(); bus.gain.value = 1;
    if (crack) { const s = this.src(this.noise, 1.5); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; const g = c.createGain(); this.env(g, t, 0.0005, crack, 0.012); s.connect(hp); hp.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.05); }
    { const s = this.src(this.noise, r); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(bodyF * r, t); lp.frequency.exponentialRampToValueAtTime(bodyF * 0.25, t + dec); const g = c.createGain(); this.env(g, t, 0.001, blast, dec); s.connect(lp); lp.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dec + 0.1); }
    { const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(thF * 1.8 * r, t); o.frequency.exponentialRampToValueAtTime(thF * 0.45, t + 0.12); const g = c.createGain(); this.env(g, t, 0.001, thump, 0.14); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.2); }
    if (k === 'rocket') { const s = this.src(this.noise, 0.7); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2200, t + 0.8); const g = c.createGain(); this.env(g, t, 0.02, 0.6, 0.9); s.connect(bp); bp.connect(g); g.connect(bus); s.start(t); s.stop(t + 1); }
    const shaper = c.createWaveShaper(); shaper.curve = this.curve || (this.curve = (() => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; a[i] = Math.tanh(x * 2.2); } return a; })());
    bus.connect(shaper); this.out(shaper, x, y, z, tail * 0.55);
    if (k !== 'mini' && k !== 'smg' && k !== 'rocket' && this.dist(x, y, z) < 12) setTimeout(() => this.mech(k === 'shotgun'), k === 'shotgun' ? 260 : 60);
  },
  mech(pump) { const c = this.ctx, t = c.currentTime; for (const [dt, f, g0] of pump ? [[0, 900, 0.12], [0.12, 1400, 0.1]] : [[0, 3800, 0.05], [0.025, 2600, 0.04]]) { const s = this.src(this.noise); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6; const g = c.createGain(); this.env(g, t + dt, 0.001, g0, 0.03); s.connect(bp); bp.connect(g); g.connect(this.master); s.start(t + dt, Math.random()); s.stop(t + dt + 0.06); } },
  explosion(x, y, z) {
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime, bus = c.createGain();
    { const o = c.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(22, t + 1.4); const g = c.createGain(); this.env(g, t, 0.004, 1.4, 1.6); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 1.8); }
    { const s = this.src(this.brown, 0.6); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2200, t); lp.frequency.exponentialRampToValueAtTime(160, t + 2.2); const g = c.createGain(); this.env(g, t, 0.003, 1.6, 2.6); s.connect(lp); lp.connect(g); g.connect(bus); s.start(t); s.stop(t + 2.8); }
    { const s = this.src(this.noise); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; const g = c.createGain(); this.env(g, t, 0.001, 0.7, 0.08); s.connect(hp); hp.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.15); }
    const sh = c.createWaveShaper(); sh.curve = this.curve; bus.connect(sh); this.out(sh, x, y, z, 1.1);
    for (let i = 0; i < 7; i++) setTimeout(() => this.burst(0.05, rand(1500, 5000), 3, 0.12, 'bandpass', x, y, z), 300 + i * rand(80, 260)); // debris
  },
  impact(x, y, z, hard = 1) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; const o = c.createOscillator(); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08); const g = c.createGain(); this.env(g, t, 0.001, 0.35 * hard, 0.1); o.connect(g); this.out(g, x, y, z, 0.1); o.start(t); o.stop(t + 0.15); this.burst(0.06, 1200, 0.8, 0.25 * hard, 'lowpass', x, y, z); },
  crash(x, y, z, v) {
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime, k = clamp(v / 22, 0.15, 1.3), bus = c.createGain();
    { const s = this.src(this.brown, 0.9); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = c.createGain(); this.env(g, t, 0.002, 0.9 * k, 0.35); s.connect(lp); lp.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.5); }
    for (const f of [287, 463, 811, 1179, 1730]) { const o = c.createOscillator(); o.frequency.value = f * (0.9 + Math.random() * 0.2); const g = c.createGain(); this.env(g, t, 0.001, 0.07 * k, 0.25 + Math.random() * 0.4); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.8); }
    { const s = this.src(this.noise); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.8; const g = c.createGain(); this.env(g, t, 0.001, 0.5 * k, 0.18); s.connect(bp); bp.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.3); }
    const sh = c.createWaveShaper(); sh.curve = this.curve || (this.curve = (() => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.tanh((i / n * 2 - 1) * 2.2); return a; })()); bus.connect(sh); this.out(sh, x, y, z, 0.35);
    if (v > 12) for (let i = 0; i < 5; i++) setTimeout(() => this.burst(0.04, rand(4000, 7000), 4, 0.08, 'bandpass', x, y, z), 40 + i * rand(30, 90));
  },
  click() { this.tone(1100, 0.03, 0.08, 'triangle'); },
  cash() { this.tone(660, 0.08, 0.08, 'triangle'); setTimeout(() => this.tone(880, 0.12, 0.07, 'triangle'), 70); },
  setBlimp(v) { // low two-engine drone that swells as it passes overhead
    if (!this.ctx || !this.enabled) return; const c = this.ctx;
    if (!this._bl) { const g = c.createGain(); g.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; g.connect(this.master);
      lp.connect(g); for (const f of [41, 43.5, 82]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const og = c.createGain(); og.gain.value = f > 60 ? 0.25 : 0.5; o.connect(og); og.connect(lp); o.start(); } this._bl = g; }
    this._bl.gain.setTargetAtTime(v * v * 0.09, c.currentTime, 0.4);
  },
  heavenly() { // soft choir pad: detuned voices on a major chord with slow swell into the reverb, plus a bright shimmer on the flash
    if (!this.ctx || !this.enabled) return; const c = this.ctx, t = c.currentTime;
    const bus = c.createGain(); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(0.16, t + 1.6); bus.gain.setValueAtTime(0.16, t + 9.5); bus.gain.linearRampToValueAtTime(0, t + 13);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; bus.connect(lp); lp.connect(this.master); lp.connect(this.verbIn);
    const chord = [[0, [130.8, 196, 261.6, 329.6, 392]], [6.4, [146.8, 220, 293.7, 370, 440]], [9.6, [130.8, 196, 261.6, 329.6, 523.3]]];
    chord.forEach(([at, fs], ci) => fs.forEach(f => [-4, 4, 0].forEach(det => {
      const o = c.createOscillator(); o.type = det ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = det + (Math.random() - 0.5) * 3;
      const v = c.createBiquadFilter(); v.type = 'bandpass'; v.frequency.value = f * 2.5; v.Q.value = 1.2;   // 'ah' vowel colour
      const g = c.createGain(), t0 = t + at, t1 = ci < 2 ? t + chord[ci + 1][0] + 0.6 : t + 13;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(det ? 0.035 : 0.05, t0 + 0.8); g.gain.setValueAtTime(det ? 0.035 : 0.05, t1 - 0.6); g.gain.linearRampToValueAtTime(0, t1);
      o.connect(v); v.connect(g); g.connect(bus); o.start(t0); o.stop(t1 + 0.05);
    })));
    const n = c.createBufferSource(), len = c.sampleRate * 1.2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    n.buffer = b; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000; const ng = c.createGain(); ng.gain.value = 0.12; n.connect(hp); hp.connect(ng); ng.connect(this.master); ng.connect(this.verbIn); n.start(t);
    [1568, 2093, 2637].forEach((f, i) => setTimeout(() => this.tone(f, 1.4, 0.05, 'sine'), 80 + i * 90));
  },
  pass() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 0.14, 'triangle'), i * 140)); },
  fail() { [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 0.14, 'triangle'), i * 200)); },
  horn(x, y, z) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, bus = c.createGain(), len = 0.3 + Math.random() * 0.25;
    for (const f of [415, 498]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(bus); o.start(t); o.stop(t + len + 0.05); }
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4; const sh = c.createWaveShaper(); sh.curve = this.curve || (this.curve = (() => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.tanh((i / n * 2 - 1) * 2.2); return a; })());
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.015); g.gain.setValueAtTime(0.12, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.04);
    bus.connect(bp); bp.connect(sh); sh.connect(g); this.out(g, x, y, z, 0.4);
  },
  step(spd, wet) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, k = clamp(spd / 7, 0.25, 1);
    const o = c.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.05); const g = c.createGain(); this.env(g, t, 0.002, 0.12 * k, 0.06); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.1);
    const s = this.src(this.noise, 0.9 + Math.random() * 0.3); const f = c.createBiquadFilter(); f.type = wet ? 'highpass' : 'bandpass'; f.frequency.value = wet ? 2200 : 900 + Math.random() * 600; f.Q.value = 0.8; const g2 = c.createGain(); this.env(g2, t + 0.012, 0.004, (wet ? 0.12 : 0.06) * k, wet ? 0.12 : 0.05); s.connect(f); f.connect(g2); g2.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.2);
  },
  /* ---------- engine: per-cylinder firing pulses through an exhaust model (real-time synthesis) ---------- */
  PROFILES: {
    v8: { cyl: 8, idle: 720, red: 6800, imb: [1, 0.62, 1.15, 0.78, 1.05, 0.7, 1.2, 0.85], jit: 0.28, tau: 3.6, res: 125, nm: 0.55, comb: 3.4, fb: 0.48, fc: 420, fcL: 2400, intake: 0.22, gain: 1.1 },
    v12: { cyl: 12, idle: 950, red: 9200, imb: [1, 0.95, 1.04, 0.97, 1.02, 0.94], jit: 0.08, tau: 1.6, res: 240, nm: 0.42, comb: 1.5, fb: 0.52, fc: 900, fcL: 5200, intake: 0.3, gain: 0.95 },
    i4: { cyl: 4, idle: 820, red: 7200, imb: [1, 0.88, 1.06, 0.93], jit: 0.14, tau: 2.6, res: 175, nm: 0.5, comb: 2.3, fb: 0.42, fc: 650, fcL: 3000, intake: 0.26, gain: 0.9 },
    diesel: { cyl: 6, idle: 600, red: 3100, imb: [1, 0.9, 1.04, 0.95, 1.06, 0.9], jit: 0.18, tau: 6.5, res: 85, nm: 0.7, comb: 5.2, fb: 0.5, fc: 300, fcL: 1100, intake: 0.18, gain: 1.15, knock: 0.35 },
    fp8: { cyl: 8, idle: 1000, red: 9000, imb: [1, 0.93, 1.05, 0.96], jit: 0.1, tau: 1.9, res: 205, nm: 0.46, comb: 1.8, fb: 0.5, fc: 760, fcL: 4600, intake: 0.34, gain: 1.0 },
    v10: { cyl: 10, idle: 980, red: 8700, imb: [1, 0.86, 1.08, 0.9, 1.04], jit: 0.12, tau: 1.8, res: 215, nm: 0.45, comb: 1.7, fb: 0.5, fc: 820, fcL: 4900, intake: 0.32, gain: 0.95 },
    v16: { cyl: 16, idle: 800, red: 6900, imb: [1, 0.97, 1.02, 0.98], jit: 0.06, tau: 2.4, res: 150, nm: 0.4, comb: 2.0, fb: 0.55, fc: 560, fcL: 3200, intake: 0.4, gain: 1.05 },
    ev: { electric: true, idle: 0, red: 1, wlo: 140, whi: 1650, gain: 0.8 },
    turbine: { electric: true, turbine: true, idle: 0, red: 1, wlo: 380, whi: 2900, gain: 0.65 },
    hyev: { electric: true, idle: 0, red: 1, wlo: 220, whi: 2500, gain: 0.75 }
  },
  profileFor(def) {
    if (!def) return 'i4'; if (def.sound) return def.sound; if (def.id === 'rivet') return 'ev';
    const b = def.body; if (def.military || b === 'bus' || b === 'truck' || b === 'armored' || b === 'van') return 'diesel';
    if (b === 'super' || b === 'coupe' || def.id === 'roadster') return 'v12';
    if (b === 'muscle' || b === 'suv' || b === 'pickup' || b === 'police') return 'v8';
    return 'i4';
  },
  makeEngine() {
    const c = this.ctx, sr = c.sampleRate;
    const E = this.engine = { on: 0, vol: 0, rpm: 800, tRpm: 800, load: 0, tLoad: 0, P: this.PROFILES.i4, phase: 0, cyl: 0, pa: new Float32Array(24), pg: new Float32Array(24), pn: 0,
      comb: new Float32Array(4096), ci: 0, lp: 0, lp2: 0, hp: 0, inl: 0, inh: 0, road: 0, roadL: 0, wind: 0, windL: 0, speed: 0, tSpeed: 0, wph: 0, wph2: 0, crackle: 0, tr: 0, trL: 0, traffic: 0, tTraffic: 0, lastLoad: 0 };
    const node = c.createScriptProcessor(4096, 0, 1);
    node.onaudioprocess = (ev) => {
      const out = ev.outputBuffer.getChannelData(0), n = out.length, P = E.P;
      for (let i = 0; i < n; i++) {
        E.rpm += (E.tRpm - E.rpm) * 0.0009; E.load += (E.tLoad - E.load) * 0.0025; E.vol += (E.on - E.vol) * 0.0006; E.speed += (E.tSpeed - E.speed) * 0.0004; E.traffic += (E.tTraffic - E.traffic) * 0.0003;
        let s = 0;
        if (E.vol > 0.0005) {
          const rn = (E.rpm - (P.idle || 0)) / ((P.red || 1) - (P.idle || 0));
          if (!P.electric) {
            E.phase += E.rpm / 60 * P.cyl / 2 / sr;
            if (E.phase >= 1) { E.phase -= 1; E.cyl = (E.cyl + 1) % P.cyl; const k = E.pn; E.pn = (E.pn + 1) % 24; E.pa[k] = (0.3 + 0.7 * E.load) * P.imb[E.cyl % P.imb.length] * (1 + (Math.random() - 0.5) * P.jit) * (E.crackle > 0 && Math.random() < 0.25 ? 1.5 : 1); E.pg[k] = 0; }
            // each firing = a smooth damped 'thump' (tonal, not noise) — sums into a warm, rounded engine note
            const tauS = P.tau * sr / 1000 * (1.2 - rn * 0.45), fr = P.res * (0.75 + rn * 0.7), w = 2 * Math.PI * fr / sr;
            let pulse = 0;
            for (let k = 0; k < 24; k++) { const e = E.pa[k]; if (e <= 0) continue; const g = E.pg[k]++; const env = Math.exp(-g / tauS); if (env < 0.01) { E.pa[k] = 0; continue; }
              const atk = g < 24 ? g / 24 : 1; pulse += e * env * atk * Math.sin(w * g); }
            // crank rumble one octave below the firing note keeps it from sounding thin
            E.wph += E.rpm / 60 / 2 / sr; if (E.wph > 1) E.wph -= 1; const rumble = Math.sin(E.wph * 2 * Math.PI) * (0.12 + E.load * 0.1) * (1 - rn * 0.6);
            // a little soft breath only under load
            const nz = Math.random() * 2 - 1; E.inl = E.inl * 0.995 + nz * 0.005; const breath = E.inl * P.intake * 1.6 * E.load;
            const fc = 260 + P.fc * 0.6 + E.load * P.fcL * 0.45 + rn * 700, a1 = Math.exp(-2 * Math.PI * fc / sr);
            const x = pulse * 0.9 + rumble + breath; E.lp = E.lp * a1 + x * (1 - a1); E.lp2 = E.lp2 * a1 + E.lp * (1 - a1);
            E.hp = E.hp * 0.9995 + E.lp2 * 0.0005;   // remove DC
            s += Math.tanh((E.lp2 - E.hp) * 1.3) * 0.42 * P.gain;
            if (E.crackle > 0) E.crackle -= 1 / sr;
          } else { // electric motor / turbine
            const f = P.wlo + (P.whi - P.wlo) * clamp(rn, 0, 1); E.wph += f / sr; E.wph2 += f * 2.01 / sr; if (E.wph > 1) E.wph -= 1; if (E.wph2 > 1) E.wph2 -= 1;
            const whine = Math.sin(E.wph * 2 * Math.PI) * 0.06 + Math.sin(E.wph2 * 2 * Math.PI) * 0.015;
            const r = Math.random() * 2 - 1; E.lp = E.lp * 0.985 + r * 0.015; E.lp2 = E.lp2 * 0.7 + r * 0.3;
            s += (whine * (0.25 + E.load * 0.5) + (P.turbine ? E.lp * (1.2 + E.load * 2) + E.lp2 * 0.02 * (0.3 + rn) : 0)) * P.gain;
          }
          s *= E.vol;
        }
        // tyre roar + wind, always physical with speed
        if (E.speed > 0.3) { const r = Math.random() * 2 - 1; E.road = E.road * 0.97 + r * 0.03; E.roadL = E.roadL * 0.9 + E.road * 0.1; E.wind = E.wind * 0.6 + r * 0.4; E.windL = E.windL * 0.995 + E.wind * 0.005;
          const v = E.speed / 40; s += E.roadL * 1.4 * Math.min(1.2, v) * (1 + (G.rainAmt || 0) * 1.5) + (E.wind - E.windL) * 0.05 * v * v; }
        // nearby traffic pass-by (tyres + engine murmur)
        if (E.traffic > 0.01) { const r = Math.random() * 2 - 1; E.tr = E.tr * 0.985 + r * 0.015; E.trL = E.trL * 0.9 + E.tr * 0.1; s += E.trL * 2.2 * E.traffic; }
        out[i] = s;
      }
    };
    const g = c.createGain(); g.gain.value = 0.6; node.connect(g); g.connect(this.master); const wet = c.createGain(); wet.gain.value = 0.12; g.connect(wet); wet.connect(this.verbIn);
    E.node = node; // keep a reference so it isn't collected
  },
  setEngine(on, rpm, load, def) {
    const E = this.engine; if (!E) return;
    if (def) E.P = this.PROFILES[this.profileFor(def)];
    const P = E.P; const r = clamp(rpm / 1.4, 0, 1.05);
    E.tRpm = P.electric ? r : (P.idle + (P.red - P.idle) * r);
    if (E.lastLoad > 0.7 && load < 0.15 && r > 0.45 && !P.electric) E.crackle = 0.6;
    E.lastLoad = load; E.tLoad = clamp(load, 0, 1); E.on = on ? 1 : 0;
  },
  setRoad(speed) { if (this.engine) this.engine.tSpeed = speed; },
  setTraffic(v) { if (this.engine) this.engine.tTraffic = clamp(v, 0, 1); },
  /* ---------- looping beds ---------- */
  makeLoops() {
    const c = this.ctx;
    const loop = (buf, type, f, q, rate = 1) => { const s = this.src(buf, rate); s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(); return { g, f: fl }; };
    this.rainL = loop(this.noise, 'bandpass', 2800, 0.4); this.rainL2 = loop(this.brown, 'lowpass', 700, 0.5, 1.3);
    this.scrL = loop(this.noise, 'bandpass', 1900, 3);
    this.humL = loop(this.brown, 'lowpass', 220, 0.6, 0.7);
    // siren: real wail through a horn-speaker band + light distortion
    const so = c.createOscillator(); so.type = 'sawtooth'; const so2 = c.createOscillator(); so2.type = 'square'; const sb = c.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 1300; sb.Q.value = 0.9;
    const sm = c.createGain(); sm.gain.value = 0.5; const sg = c.createGain(); sg.gain.value = 0; so.connect(sb); so2.connect(sm); sm.connect(sb); const sh = c.createWaveShaper(); sh.curve = (() => { const n = 1024, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.tanh((i / n * 2 - 1) * 2.2); return a; })(); this.curve = sh.curve;
    sb.connect(sh); sh.connect(sg); sg.connect(this.master); const sw = c.createGain(); sw.gain.value = 0.6; sg.connect(sw); sw.connect(this.verbIn); so.start(); so2.start(); this.siren = { o: so, o2: so2, g: sg };
  },
  setRain(v) { if (!this.rainL) return; const t = this.ctx.currentTime; this.rainL.g.gain.setTargetAtTime(v * 0.05, t, 0.6); this.rainL2.g.gain.setTargetAtTime(v * 0.08, t, 0.6); if (v > 0.3 && Math.random() < 0.02) this.burst(0.02, rand(3000, 6000), 6, 0.03 * v, 'bandpass'); },
  setScreech(v) { if (!this.scrL) return; const t = this.ctx.currentTime; this.scrL.g.gain.setTargetAtTime(v * 0.16, t, 0.05); this.scrL.f.frequency.setTargetAtTime(1500 + v * 600 + Math.random() * 150, t, 0.03); },
  setSiren(v) {
    if (!this.siren) return; const t = this.ctx.currentTime, ph = (G.t % 4.2) / 4.2, wail = 0.5 - 0.5 * Math.cos(ph * TAU);
    const f = 620 + wail * 780; this.siren.o.frequency.setTargetAtTime(f, t, 0.03); this.siren.o2.frequency.setTargetAtTime(f * 1.005, t, 0.03); this.siren.g.gain.setTargetAtTime(v * 0.045, t, 0.15);
  },
  ambient(dt) {
    if (!this.ctx) return; const night = G.nightAmt || 0, rain = G.rainAmt || 0, t = this.ctx.currentTime;
    if (this.humL) this.humL.g.gain.setTargetAtTime(G.paused ? 0 : 0.05 + Math.sin(G.t * 0.13) * 0.015, t, 0.8);
    // nearest moving AI car → pass-by roar
    if (G.player && G.frame % 6 === 0) { let best = 0; const P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z; for (const c of Vehicles.list) { if (c.driver === 'player' || c.speed < 3) continue; const d = Math.hypot(c.x - px, c.z - pz); if (d < 45) best = Math.max(best, (1 - d / 45) * clamp(c.speed / 18, 0, 1.2)); } this.setTraffic(best * 0.6); }
    this.ambT = (this.ambT || 2) - dt; if (this.ambT > 0 || G.paused || rain > 0.3) return; this.ambT = rand(1.2, 4.5);
    const P = G.player; const blk = P && World.blockAt(P.x, P.z); const green = blk && (blk.zone === 'park' || blk.zone === 'res');
    if (Math.random() < 0.06) this.horn(P.x + rand(-90, 90), 1, P.z + rand(-90, 90));
    if (Math.random() < 0.05 && night > 0.3) this.distantSiren();
  },
  bird() { const c = this.ctx; const base = rand(2200, 3600), notes = randi(2, 5); for (let i = 0; i < notes; i++) { const t = c.currentTime + i * rand(0.08, 0.16); const o = c.createOscillator(); o.frequency.setValueAtTime(base * rand(0.9, 1.1), t); o.frequency.exponentialRampToValueAtTime(base * rand(1.2, 1.6), t + 0.04); o.frequency.exponentialRampToValueAtTime(base * rand(0.8, 1), t + 0.08); const g = c.createGain(); this.env(g, t, 0.01, 0.02, 0.08); o.connect(g); g.connect(this.master); const w = c.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(this.verbIn); o.start(t); o.stop(t + 0.12); } },
  cricket() { const c = this.ctx, f = rand(4200, 4900); for (let i = 0; i < randi(3, 6); i++) { const t = c.currentTime + i * 0.06; const o = c.createOscillator(); o.frequency.value = f; const am = c.createOscillator(); am.frequency.value = 45; const ag = c.createGain(); ag.gain.value = 0.5; am.connect(ag); const g = c.createGain(); this.env(g, t, 0.005, 0.008, 0.04); ag.connect(g.gain); o.connect(g); g.connect(this.master); o.start(t); am.start(t); o.stop(t + 0.06); am.stop(t + 0.06); } },
  distantSiren() { const c = this.ctx, t = c.currentTime; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); for (let k = 0; k < 3; k++) { o.frequency.linearRampToValueAtTime(1300, t + k * 2 + 1); o.frequency.linearRampToValueAtTime(700, t + k * 2 + 2); } const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 1); g.gain.linearRampToValueAtTime(0, t + 6); o.connect(lp); lp.connect(g); g.connect(this.verbIn); o.start(t); o.stop(t + 6.2); }
};

/* ---------------- Catalogues ---------------- */
const WHEEL_CATS = ['Melee', 'Pistols', 'SMGs', 'Rifles', 'Shotguns', 'Snipers', 'Heavy', 'Throwables'];
const WEAPONS = [
  { id: 'fists', name: 'Fists', cat: 0, type: 'melee', dmg: 12, rate: 2.5, range: 1.7, price: 0 },
  { id: 'knife', name: 'Switchblade', cat: 0, type: 'melee', dmg: 45, rate: 2.2, range: 1.8, price: 150 },
  { id: 'bat', name: 'Ash Bat', cat: 0, type: 'melee', dmg: 38, rate: 1.4, range: 2.1, price: 120, knock: 1 },
  { id: 'pistol', name: 'P9 Compact', cat: 1, type: 'gun', dmg: 24, rate: 4, mag: 12, maxAmmo: 360, spread: 0.0054, range: 130, price: 600, ammoPrice: 60, ammoPack: 36, snd: 'pistol', recoil: 0.025 },
  { id: 'hpistol', name: 'Viper .50', cat: 1, type: 'gun', dmg: 50, rate: 2, mag: 7, maxAmmo: 210, spread: 0.0067, range: 140, price: 1600, ammoPrice: 90, ammoPack: 21, snd: 'heavy', recoil: 0.06 },
  { id: 'revolver', name: 'Ranchero Six', cat: 1, type: 'gun', dmg: 75, rate: 1.2, mag: 6, maxAmmo: 120, spread: 0.0036, range: 150, price: 2600, ammoPrice: 120, ammoPack: 18, snd: 'heavy', recoil: 0.09 },
  { id: 'smg', name: 'Vespa SMG', cat: 2, type: 'gun', dmg: 17, rate: 11, mag: 30, maxAmmo: 600, spread: 0.0135, range: 110, auto: true, price: 2500, ammoPrice: 80, ammoPack: 90, snd: 'smg', recoil: 0.012 },
  { id: 'microsmg', name: 'Hornet Micro', cat: 2, type: 'gun', dmg: 14, rate: 15, mag: 24, maxAmmo: 600, spread: 0.0225, range: 90, auto: true, price: 1800, ammoPrice: 70, ammoPack: 96, snd: 'smg', recoil: 0.015 },
  { id: 'ar', name: 'AR-7 Carbine', cat: 3, type: 'gun', dmg: 30, rate: 9, mag: 30, maxAmmo: 600, spread: 0.0063, range: 220, auto: true, price: 5000, ammoPrice: 120, ammoPack: 90, snd: 'rifle', recoil: 0.018 },
  { id: 'ak', name: 'K-62 Assault', cat: 3, type: 'gun', dmg: 34, rate: 8, mag: 30, maxAmmo: 600, spread: 0.0099, range: 200, auto: true, price: 4500, ammoPrice: 120, ammoPack: 90, snd: 'rifle', recoil: 0.024 },
  { id: 'shotgun', name: 'Pump Twelve', cat: 4, type: 'gun', dmg: 15, pellets: 9, rate: 1.1, mag: 8, maxAmmo: 160, spread: 0.056, range: 45, price: 2000, ammoPrice: 90, ammoPack: 24, snd: 'shotgun', recoil: 0.08 },
  { id: 'ashotgun', name: 'Auto-12 Bullpup', cat: 4, type: 'gun', dmg: 13, pellets: 8, rate: 3.5, mag: 12, maxAmmo: 200, spread: 0.07, range: 40, auto: true, price: 6500, ammoPrice: 120, ammoPack: 36, snd: 'shotgun', recoil: 0.06 },
  { id: 'sniper', name: 'Longshot .308', cat: 5, type: 'gun', dmg: 130, rate: 0.8, mag: 5, maxAmmo: 100, spread: 0.0, range: 700, scope: true, price: 7000, ammoPrice: 150, ammoPack: 15, snd: 'sniper', recoil: 0.1 },
  { id: 'hsniper', name: 'Titan .50 BMG', cat: 5, type: 'gun', dmg: 280, rate: 0.5, mag: 6, maxAmmo: 60, spread: 0.0, range: 900, scope: true, price: 12000, ammoPrice: 250, ammoPack: 12, snd: 'sniper', recoil: 0.15, pierceCars: true },
  { id: 'lmg', name: 'Brute LMG', cat: 6, type: 'gun', dmg: 28, rate: 12, mag: 100, maxAmmo: 800, spread: 0.018, range: 180, auto: true, price: 9000, ammoPrice: 200, ammoPack: 200, snd: 'rifle', recoil: 0.014 },
  { id: 'minigun', name: 'Buzzsaw Minigun', cat: 6, type: 'gun', dmg: 22, rate: 30, mag: 1000, maxAmmo: 3000, spread: 0.027, range: 160, auto: true, spin: true, price: 25000, ammoPrice: 300, ammoPack: 500, snd: 'mini', recoil: 0.006 },
  { id: 'rpg', name: 'RPG-H Launcher', cat: 6, type: 'rocket', dmg: 320, rate: 0.6, mag: 1, maxAmmo: 20, price: 15000, ammoPrice: 400, ammoPack: 2, snd: 'rocket', recoil: 0.1 },
  { id: 'grenade', name: 'Frag Grenade', cat: 7, type: 'throw', dmg: 260, rate: 1.2, mag: 1, maxAmmo: 25, price: 300, ammoPrice: 300, ammoPack: 1 },
  { id: 'sticky', name: 'Sticky Charge', cat: 7, type: 'throw', sticky: true, dmg: 320, rate: 1, mag: 1, maxAmmo: 10, price: 800, ammoPrice: 800, ammoPack: 1 }
];
const WPN = {}; WEAPONS.forEach((w, i) => { w.idx = i; WPN[w.id] = w; });

// body: hatch, sedan, coupe, muscle, super, suv, pickup, van, bus, truck, police, taxi, armored, roadster
const CARS = [
  { id: 'brio', name: 'Pemberton Brio', cls: 'Compact', body: 'hatch', mass: 950, power: 5600, vmax: 44, grip: 1.05, L: 3.7, W: 1.72, H: 1.48, price: 9000, drive: 'F', colors: [0xd23c3c, 0x3c8bd2, 0xe8e8e8, 0xf2c14e, 0x6ac46a] },
  { id: 'kestrel', name: 'Aldine Kestrel', cls: 'Sedan', body: 'sedan', mass: 1350, power: 7600, vmax: 50, grip: 1.05, L: 4.6, W: 1.85, H: 1.45, price: 16000, drive: 'R', colors: [0xeeeeee, 0x222222, 0x8a8f99, 0x2b4d7a, 0x6b1f1f] },
  { id: 'cabbie', name: 'Aldine Cabbie', cls: 'Taxi', body: 'taxi', mass: 1400, power: 7400, vmax: 48, grip: 1.0, L: 4.7, W: 1.85, H: 1.5, price: 14000, drive: 'R', colors: [0xf6c516] },
  { id: 'bruiser', name: 'Vance Bruiser', cls: 'Muscle', body: 'muscle', mass: 1550, power: 14500, vmax: 62, grip: 0.95, L: 4.8, W: 1.95, H: 1.32, price: 42000, drive: 'R', colors: [0x111111, 0xc0392b, 0xe67e22, 0x1abc9c, 0xffffff] },
  { id: 'vortex', name: 'Marrano Vortex GT', cls: 'Sports', body: 'coupe', mass: 1300, power: 15500, vmax: 70, grip: 1.25, L: 4.4, W: 1.92, H: 1.25, price: 95000, drive: 'R', colors: [0xff2d2d, 0xffd60a, 0x0a84ff, 0x111111, 0xfafafa] },
  { sound: 'v10', kit: 'wedge', id: 'zenith', name: 'Corsi Zenith X', cls: 'Super', body: 'super', mass: 1350, power: 21000, vmax: 84, grip: 1.4, L: 4.5, W: 2.0, H: 1.12, price: 285000, drive: 'A', colors: [0x7cff3a, 0xff6a00, 0x9b59b6, 0x222222, 0xf5f5f5] },
  { id: 'roadster', name: 'Halden Roadster', cls: 'Convertible', body: 'roadster', mass: 1150, power: 11500, vmax: 64, grip: 1.2, L: 4.0, W: 1.8, H: 1.15, price: 68000, drive: 'R', colors: [0x2e86de, 0xc0392b, 0xf1c40f, 0x2c3e50] },
  { id: 'ranger', name: 'Boreal Ranger', cls: 'SUV', body: 'suv', mass: 2100, power: 11000, vmax: 52, grip: 1.0, L: 4.9, W: 2.0, H: 1.85, price: 38000, drive: 'A', colors: [0x1d1d1d, 0x5d6d7e, 0x7b241c, 0xf0f0f0, 0x145a32] },
  { id: 'hauler', name: 'Boreal Hauler', cls: 'Pickup', body: 'pickup', mass: 2000, power: 10500, vmax: 50, grip: 0.95, L: 5.3, W: 2.0, H: 1.8, price: 26000, drive: 'R', colors: [0x9c640c, 0x34495e, 0xbdc3c7, 0x922b21] },
  { id: 'courier', name: 'Stallard Courier', cls: 'Van', body: 'van', mass: 2300, power: 8800, vmax: 42, grip: 0.9, L: 5.2, W: 2.05, H: 2.3, price: 21000, drive: 'R', colors: [0xffffff, 0x2471a3, 0xd4ac0d] },
  { id: 'interceptor', name: 'Aldine Interceptor', cls: 'Police', body: 'police', mass: 1600, power: 13500, vmax: 64, grip: 1.15, L: 4.8, W: 1.9, H: 1.5, price: 0, drive: 'R', colors: [0x10161f], noBuy: true },
  { id: 'transit', name: 'Metro Transit', cls: 'Bus', body: 'bus', mass: 9000, power: 30000, vmax: 30, grip: 0.85, L: 11, W: 2.6, H: 3.1, price: 60000, drive: 'R', colors: [0x2e86c1, 0x27ae60] },
  { id: 'titan', name: 'Stallard Titan', cls: 'Truck', body: 'truck', mass: 7000, power: 26000, vmax: 34, grip: 0.85, L: 8, W: 2.5, H: 3.2, price: 48000, drive: 'R', colors: [0xecf0f1, 0xc0392b, 0x1f618d] },
  { id: 'vault', name: 'Brinkley Vault', cls: 'Armored', body: 'armored', mass: 6500, power: 24000, vmax: 38, grip: 0.95, L: 6, W: 2.4, H: 2.7, price: 0, drive: 'A', colors: [0x6e7f5a], noBuy: true, hpMul: 4 }
,
  { id: 'rivet', name: 'Pemberton Rivet EV', cls: 'Compact EV', body: 'hatch', mass: 1250, power: 8200, vmax: 46, grip: 1.08, L: 3.6, W: 1.76, H: 1.55, price: 14000, drive: 'F', colors: [0x7fd1c7, 0xf0f0f0, 0xff7aa2, 0x3a3a3a] },
  { id: 'regent', name: 'Aldine Regent', cls: 'Luxury', body: 'sedan', mass: 2050, power: 15000, vmax: 68, grip: 1.12, L: 5.35, W: 1.98, H: 1.5, price: 125000, drive: 'R', colors: [0x0e0e10, 0x2b2b33, 0xe8e6e1, 0x3b1f2b], chrome: true },
  { id: 'strada', name: 'Marrano Strada', cls: 'Sports', body: 'coupe', mass: 1400, power: 17000, vmax: 75, grip: 1.32, L: 4.5, W: 1.95, H: 1.26, price: 138000, drive: 'R', colors: [0x0066ff, 0xff4d00, 0xeeeeee, 0x1a1a1a] },
  { id: 'stallion', name: 'Vance Stallion 70', cls: 'Classic Muscle', body: 'muscle', mass: 1650, power: 17500, vmax: 66, grip: 0.98, L: 5.0, W: 1.98, H: 1.3, price: 76000, drive: 'R', colors: [0x1f4e2c, 0xd4a017, 0x8b0000, 0x101010], chrome: true },
  { id: 'rally', name: 'Kobold Rally RS', cls: 'Rally', body: 'hatch', mass: 1250, power: 14000, vmax: 64, grip: 1.38, L: 4.1, W: 1.86, H: 1.42, price: 89000, drive: 'A', colors: [0xffffff, 0x0047ab, 0xffd100], rally: true },
  { id: 'summit', name: 'Boreal Summit', cls: 'Luxury SUV', body: 'suv', mass: 2400, power: 16000, vmax: 63, grip: 1.12, L: 5.1, W: 2.05, H: 1.8, price: 99000, drive: 'A', colors: [0x111111, 0xdcdcdc, 0x40464f, 0x5a1a1a], chrome: true },
  { id: 'sixtyone', name: 'Halden Sixty-One', cls: 'Vintage', body: 'roadster', mass: 1050, power: 8800, vmax: 55, grip: 0.95, L: 4.2, W: 1.7, H: 1.2, price: 56000, drive: 'R', colors: [0xb22222, 0xf5f0dc, 0x2f4f4f, 0x87ceeb], chrome: true },
  { sound: 'fp8', kit: 'track', style: { low: 0.36, cowl: 0.62, wind: 1.0, rear: -0.18, rearRun: 0.5, hood: 0.24, tail: -0.02 }, id: 'apex', name: 'Corsi Apex', cls: 'Supercar (rare)', body: 'super', mass: 1300, power: 27000, vmax: 88, grip: 1.64, L: 4.6, W: 2.02, H: 1.1, price: 650000, drive: 'A', colors: [0xff8800, 0x00c2ff, 0xd0ff00, 0x101010], rare: true },
  { sound: 'v12', kit: 'longtail', style: { low: 0.46, cowl: 0.22, wind: 0.9, rear: -0.74, rearRun: 1.0, hood: 0.07, tail: 0.1 }, id: 'hyperion', name: 'Vespera Hyperion', cls: 'Hypercar (rare)', body: 'super', mass: 1350, power: 29000, vmax: 104, grip: 1.42, L: 4.7, W: 2.05, H: 1.12, price: 1100000, drive: 'A', colors: [0xc0c0c8, 0x6a0dad, 0x0b3d2e, 0xffffff], rare: true },
  { sound: 'turbine', kit: 'glide', glider: true, style: { low: 0.42, cowl: 0.36, wind: 0.95, rear: -0.52, rearRun: 0.75, hood: 0.09, tail: 0.0, sport: 2 }, id: 'glide', name: 'Halcyon Glide', cls: 'Hover car · floats over land and water', body: 'coupe', mass: 1250, power: 38000, vmax: 115, grip: 1.25, L: 4.5, W: 2.0, H: 1.1, price: 4500000, drive: 'A', colors: [0xe9edf2, 0x6c3fd1, 0x0d0f14, 0xff7a1a], hpMul: 1.6, buyOnly: true, glow: 0xb48cff, noGrille: true },
  { sound: 'turbine', kit: 'aerovane', hover: true, style: { low: 0.46, cowl: 0.32, wind: 0.9, rear: -0.5, rearRun: 0.8, hood: 0.1, tail: 0.02, sport: 2 }, id: 'aerovane', name: 'Halcyon Aerovane', cls: 'Flying car · the best car in Port Halcyon', body: 'coupe', mass: 1400, power: 45000, vmax: 118, grip: 1.78, L: 4.6, W: 2.0, H: 1.15, price: 6000000, best: true, drive: 'A', colors: [0xc9ced6, 0x0f6e6e, 0x1d1f24, 0xf4f5f7], hpMul: 1.8, buyOnly: true, glow: 0x47fff0, noGrille: true },
  { sound: 'hyev', kit: 'skyline', thrusters: true, style: { low: 0.44, cowl: 0.3, wind: 0.95, rear: -0.58, rearRun: 0.85, hood: 0.07, tail: 0.03, sport: 2 }, id: 'skyline', name: 'Ampere Skyline', cls: 'Electric hypercar · thruster pack · the fastest car in Port Halcyon', body: 'coupe', mass: 1350, power: 52000, vmax: 136, grip: 1.8, L: 4.4, W: 2.0, H: 1.05, price: 12000000, drive: 'A', colors: [0xf4f5f7, 0xf4f5f7, 0xb3001b, 0x111317], hpMul: 1.6, buyOnly: true, glow: 0x5ce1ff, noGrille: true },
  { sound: 'v16', kit: 'grand', style: { low: 0.44, cowl: 0.36, wind: 0.85, rear: -0.48, rearRun: 0.8, hood: 0.12, tail: 0.02 }, id: 'meridian', name: 'Aurelian Meridian', cls: 'Mythic hypercar — appears once a day', body: 'super', mass: 1480, power: 46000, vmax: 125, grip: 1.78, L: 4.75, W: 2.06, H: 1.14, price: 7500000, drive: 'A', colors: [0x1a1408], hpMul: 2, noBuy: true, event: true, wing: 4, glow: 0xffb030 },
  { kit: 'ufo', style: { low: 0.3, cowl: 0.55, rear: -0.55, hood: 0.03, tail: 0.03 }, id: 'halo', name: 'Aether Halo', cls: 'Singular — the rarest car in Port Halcyon', body: 'super', mass: 1400, power: 50000, vmax: 130, grip: 1.82, L: 4.8, W: 2.1, H: 1.05, price: 9900000, drive: 'A', colors: [0xdfe6ee], hpMul: 2.4, noBuy: true, event: true, mythic: true, ufo: true, sound: 'turbine' },
  { id: 'patrol', name: 'Garrison Patrol', cls: 'Military', body: 'suv', mass: 2700, power: 17000, vmax: 48, grip: 1.15, L: 4.8, W: 2.15, H: 1.95, price: 0, drive: 'A', colors: [0x4b5320], noBuy: true, hpMul: 2.4, military: true },
  { id: 'apc', name: 'Garrison Bulwark APC', cls: 'Military', body: 'armored', mass: 12500, power: 46000, vmax: 30, grip: 1.05, L: 7.2, W: 2.85, H: 2.9, price: 0, drive: 'A', colors: [0x4a5232], noBuy: true, hpMul: 6, military: true, turret: true },
  { id: 'tank', name: 'Garrison Warden MBT', cls: 'Military · main battle tank', body: 'armored', mass: 22000, power: 76000, vmax: 20, grip: 1.4, L: 7.6, W: 3.5, H: 2.0, price: 0, drive: 'A', colors: [0x55603a, 0x6b6446, 0x3f4a33], noBuy: true, hpMul: 4, military: true, turret: true, tank: true, noGrille: true, sound: 'diesel' }
];
const CAR = {}; CARS.forEach((c, i) => { c.idx = i; CAR[c.id] = c; });
// prices climb with top speed: the faster the car, the more it costs (the fastest is the most expensive)
{ const s = CARS.filter(c => c.price > 0 && c.vmax >= 70).sort((a, b) => a.vmax - b.vmax || a.price - b.price); let p = 0; for (const c of s) { if (c.price <= p) c.price = Math.ceil(p * 1.06 / 1000) * 1000; p = c.price; } }
// speed class: the faster the car, the rarer it is
function speedTier(c) { const v = c.vmax; return v >= 128 ? 5 : v >= 120 ? 4 : v >= 108 ? 3 : v >= 85 ? 2 : v >= 70 ? 1 : 0; }
const pickBySpeed = (ids) => { const w = ids.map(id => Math.pow(Math.max(5, 140 - CAR[id].vmax), 2)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; } return ids[ids.length - 1]; };
const TRAFFIC_POOL = ['brio', 'brio', 'rivet', 'rivet', 'kestrel', 'kestrel', 'kestrel', 'cabbie', 'cabbie', 'bruiser', 'stallion', 'vortex', 'strada', 'ranger', 'ranger', 'summit', 'hauler', 'courier', 'roadster', 'sixtyone', 'regent', 'rally', 'transit', 'titan', 'zenith'];
const RARE_CARS = ['apex', 'hyperion'];

const LOOK_OPTS = {
  skin: ['#f3d2b3', '#e0ac69', '#c68642', '#a0663a', '#7a4a2a', '#4b2e1c'],
  hairColor: ['#121212', '#3b2314', '#7a4b23', '#c9a35b', '#b03a2e', '#d8d8d8', '#2f6fd6', '#d63fa5'],
  colors: ['#f4f4f4', '#1c1c1c', '#c0392b', '#2471a3', '#27ae60', '#f1c40f', '#8e44ad', '#e67e22', '#7f8c8d', '#16a085', '#6d4c41', '#1b2a4a', '#f78fb3', '#b8e994'],
  hair: ['Bald', 'Buzz', 'Swept', 'Long', 'Mohawk', 'Bun', 'Afro'],
  top: ['T-shirt', 'Jacket', 'Hoodie', 'Suit', 'Tank'],
  hat: ['None', 'Cap', 'Beanie', 'Fedora', 'Helmet'],
  build: ['Slim', 'Average', 'Heavy'],
  extra: ['None', 'Shades', 'Bow tie', 'Shades + Bow tie']
};
function defaultLook() {
  return { skin: 2, hair: 2, hairColor: 0, top: 1, topColor: '#1b2a4a', pants: '#2c2c2c', shoes: '#f4f4f4', hat: 0, hatColor: '#1c1c1c', build: 1, extra: 0, mustache: false };
}
function randomLook(rng = Math.random) {
  const c = LOOK_OPTS.colors;
  return {
    skin: Math.floor(rng() * 6), hair: Math.floor(rng() * 7), hairColor: Math.floor(rng() * 6),
    top: [0, 0, 1, 2, 4, 0, 3][Math.floor(rng() * 7)], topColor: c[Math.floor(rng() * c.length)],
    pants: ['#2c2c2c', '#34495e', '#5d4037', '#7f8c8d', '#1b2a4a', '#c8b88a'][Math.floor(rng() * 6)],
    shoes: ['#111', '#f4f4f4', '#6d4c41', '#c0392b'][Math.floor(rng() * 4)],
    hat: rng() < 0.75 ? 0 : 1 + Math.floor(rng() * 3), hatColor: c[Math.floor(rng() * c.length)],
    build: Math.floor(rng() * 3), extra: rng() < 0.15 ? 1 : 0, mustache: rng() < 0.12, specs: rng() < 0.12, bag: rng() < 0.22 ? 1 : rng() < 0.2 ? 2 : 0, bagColor: ['#2c3e50', '#6d4c41', '#1b1b1b', '#7b241c', '#4a6741', '#c9a227'][Math.floor(rng() * 6)], watch: rng() < 0.35, buds: rng() < 0.15 ? (rng() < 0.5 ? 1 : 2) : 0
  };
}
const RUSSEL_LOOK = { skin: '#efc5a6', hair: 0, hairColor: '#9b9188', top: 3, topColor: '#5d6166', tweed: true, shirtColor: '#bcd3ea', pants: '#3a3d42', shoes: '#2a1d14', hat: 0, hatColor: '#111', build: 1, extra: 2, bowStripe: true, specs: true, stubble: true, beard3d: true, smile: true, eye: '#5b86b5', sideHair: true, headScale: [1.07, 1.0, 1.08], mustache: false, bowColor: '#b0182a', age: true, pocket: true, pocketColor: '#7a1f2b', girth: 1.07 };
const COP_LOOK = (rng = Math.random) => ({ skin: Math.floor(rng() * 6), hair: 1, hairColor: 0, top: 1, topColor: '#1f3a68', pants: '#14213d', shoes: '#111', hat: 1, hatColor: '#14213d', build: 1, extra: rng() < 0.4 ? 1 : 0, cop: true });
const SOLDIER_LOOK = (rng = Math.random) => ({ skin: Math.floor(rng() * 6), hair: 1, hairColor: 0, top: 1, topColor: '#4b5320', pants: '#3d4426', shoes: '#2b2418', hat: 4, hatColor: '#4b5320', build: 1 + (rng() < 0.3 ? 1 : 0), extra: rng() < 0.3 ? 1 : 0, soldier: true });
const GANG_LOOK = (rng = Math.random) => ({ skin: Math.floor(rng() * 6), hair: [1, 4, 6][Math.floor(rng() * 3)], hairColor: 0, top: [2, 4, 0][Math.floor(rng() * 3)], topColor: '#1e8449', pants: '#222', shoes: '#f4f4f4', hat: rng() < 0.5 ? 2 : 0, hatColor: '#1e8449', build: Math.floor(rng() * 3), extra: 0 });

'use strict';
/* ================= Weapon wheel slow-mo (add-on), GTA-style =================
   While the weapon wheel is open (time is already slowed by the game):
   - the screen drains of colour and a cold blue vignette pulses in and out
   - all game audio is muffled (low-pass) and dipped, with a deep slow heartbeat-like pulse
   - a "whoosh down" when it opens and a "whoosh up" when it closes */
const SlowMo = {
  on: false, k: 0, lp: null, duck: null, pulseT: 0, ov: null,
  css() {
    if (document.getElementById('slowmoCss')) return; const s = document.createElement('style'); s.id = 'slowmoCss';
    s.textContent = `#slowmoOv{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;transition:opacity .25s ease-out;
      background:radial-gradient(ellipse at center, rgba(10,40,110,.16) 30%, rgba(8,32,95,.32) 75%, rgba(5,22,70,.52) 100%)}
      #slowmoOv.on{opacity:1;animation:slowmoPulse 1.1s ease-in-out infinite}
      @keyframes slowmoPulse{0%{opacity:.86}35%{opacity:1}100%{opacity:.86}}
      canvas.slowmoCanvas{filter:saturate(.6) brightness(.95)!important;transition:filter .25s}`;
    document.head.appendChild(s); const o = document.createElement('div'); o.id = 'slowmoOv'; document.body.appendChild(o); this.ov = o;
  },
  canvas() { try { return (G.renderer && G.renderer.domElement) || document.querySelector('canvas'); } catch (e) { return document.querySelector('canvas'); } },
  audio() {   // put a muffling filter after the game's master volume
    const S = typeof Sound !== 'undefined' ? Sound : null; if (!S || !S.ctx || !S.master || this.lp) return !!this.lp;
    try { const c = S.ctx; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 22000; this.lp.Q.value = 0.7;
      this.duck = c.createGain(); this.duck.gain.value = 1; const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
      S.master.disconnect(); S.master.connect(this.lp); this.lp.connect(this.duck); this.duck.connect(comp); comp.connect(c.destination); return true; } catch (e) { this.lp = null; return false; }
  },
  drone(on) {   // deep, slow, pulsing sub-bass while the wheel is open
    const S = Sound; if (!S || !S.ctx) return; const c = S.ctx, t = c.currentTime;
    try { if (on) { if (this.dr) return; const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.9, t + 0.3);
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 1.2;
        const o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(); o1.type = 'sine'; o1.frequency.setValueAtTime(78, t); o1.frequency.exponentialRampToValueAtTime(64, t + 0.6); o2.type = 'triangle'; o2.frequency.setValueAtTime(128, t); o2.frequency.exponentialRampToValueAtTime(104, t + 0.6); g2.gain.value = 0.35;
        const amp = c.createGain(); amp.gain.value = 0.55; const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'sine'; lfo.frequency.value = 0.91; lg.gain.value = 0.45; lfo.connect(lg); lg.connect(amp.gain);   // the wub… wub… pulse
        o1.connect(amp); o2.connect(g2); g2.connect(amp); amp.connect(f); f.connect(out); out.connect(c.destination); o1.start(t); o2.start(t); lfo.start(t);
        this.dr = { out, nodes: [o1, o2, lfo] }; }
      else if (this.dr) { const d = this.dr; this.dr = null; d.out.gain.cancelScheduledValues(t); d.out.gain.setValueAtTime(Math.max(0.0001, d.out.gain.value), t); d.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); d.nodes.forEach(n => { try { n.stop(t + 0.4); } catch (e) { } }); } } catch (e) { }
  },
  set(on) {
    if (on === this.on) return; this.on = on; this.css(); const cv = this.canvas();
    if (this.ov) this.ov.classList.toggle('on', on); if (cv) cv.classList.toggle('slowmoCanvas', on);
    this.audio(); this.drone(on);
    try { const c = Sound.ctx, t = c.currentTime; if (this.lp) { this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setValueAtTime(this.lp.frequency.value, t); this.lp.frequency.exponentialRampToValueAtTime(on ? 380 : 22000, t + (on ? 0.25 : 0.35)); }
      if (this.duck) { this.duck.gain.cancelScheduledValues(t); this.duck.gain.setValueAtTime(this.duck.gain.value, t); this.duck.gain.linearRampToValueAtTime(on ? 0.55 : 1, t + 0.25); } } catch (e) { }
  },
  tick(raw) {
    const open = !!(typeof HUD !== 'undefined' && HUD.wheelOpen) && G.mode === 'play'; this.set(open);
    if (open && G.player && G.player.alive) G.timeScale = 0.1;   // much slower than the game's default 0.25
  }
};
(function () {
  let last = performance.now(); const loop = () => { const n = performance.now(), raw = Math.min(0.1, (n - last) / 1000); last = n; try { SlowMo.tick(raw); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  setInterval(() => { try { if (document.hidden) SlowMo.tick(0.25); } catch (e) { } }, 250);
})();

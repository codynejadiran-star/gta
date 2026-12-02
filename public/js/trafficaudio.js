'use strict';
/* ================= Traffic audio: a quiet, realistic city soundscape =================
   A low rumble of distant traffic that thins out at night, soft tyre roar and engine hum from the
   nearest moving cars (panned left/right, louder as they pass), and the odd far-off horn or brake squeal.
   Self-contained add-on: if audio or the game isn't there it does nothing. */
const TrafficAudio = {
  on: false, voices: [], nextEvent: 0,
  start() {
    const c = typeof Sound !== 'undefined' && Sound.ctx; if (!c || this.on) return !!this.on; this.on = true;
    const out = this.out = c.createGain(); out.gain.value = 1; out.connect(Sound.master || c.destination);
    // brown noise buffer shared by everything
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; } this.buf = b;
    const loop = (rate) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 1.8); return s; };
    // distant city bed
    const bed = loop(1), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360; this.bedG = c.createGain(); this.bedG.gain.value = 0;
    bed.connect(lp); lp.connect(this.bedG); this.bedG.connect(out);
    // four voices for the nearest moving cars
    for (let k = 0; k < 4; k++) {
      const src = loop(0.9 + k * 0.07), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.value = 500;
      const eng = c.createOscillator(); eng.type = 'sawtooth'; eng.frequency.value = 50; const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 220; const eg = c.createGain(); eg.gain.value = 0.35;
      const g = c.createGain(); g.gain.value = 0; const pan = c.createStereoPanner ? c.createStereoPanner() : null;
      src.connect(bp); bp.connect(g); eng.connect(elp); elp.connect(eg); eg.connect(g); if (pan) { g.connect(pan); pan.connect(out); } else g.connect(out); eng.start();
      this.voices.push({ bp, eng, g, pan, car: null });
    }
    this.timer = setInterval(() => { try { this.update(); } catch (e) { } }, 100);
    return true;
  },
  update() {
    const c = Sound.ctx, t = c.currentTime, playing = typeof G !== 'undefined' && G.mode === 'play' && !G.paused && G.cam && Sound.enabled !== false;
    const P = G.player, cx = G.cam ? G.cam.x : 0, cz = G.cam ? G.cam.z : 0;
    // city bed: busier downtown and by day, quieter at night and out in the suburbs, silent over the sea
    let dens = 0; if (playing && typeof Vehicles !== 'undefined') for (const v of Vehicles.list) if (v.driver && v !== (P && P.inCar)) { const d = Math.hypot(v.x - cx, v.z - cz); if (d < 220) dens += 1 - d / 220; }
    const night = typeof World !== 'undefined' && World.dayAmt != null ? 1 - World.dayAmt : 0, high = G.cam ? clamp(1 - (G.cam.y - 20) / 160, 0.15, 1) : 1;
    const bedV = playing ? clamp(0.012 + dens * 0.004, 0, 0.04) * (1 - night * 0.5) * high : 0;
    this.bedG.gain.setTargetAtTime(bedV, t, 0.8);
    // pick the four nearest moving AI cars
    const near = []; if (playing) for (const v of Vehicles.list) { if (!v.driver || v.driver === 'player' || v.exploded || v.remote) continue; const s = Math.hypot(v.vx || 0, v.vz || 0); if (s < 2) continue; const d = Math.hypot(v.x - cx, v.z - cz); if (d < 55) near.push([d, v, s]); }
    near.sort((a, b) => a[0] - b[0]);
    const fl = Math.hypot(G.cam ? G.cam.lx : 0, G.cam ? G.cam.lz : 1) || 1, fx = (G.cam ? G.cam.lx : 0) / fl, fz = (G.cam ? G.cam.lz : 1) / fl;
    this.voices.forEach((vc, k) => {
      const e = near[k]; if (!e) { vc.g.gain.setTargetAtTime(0, t, 0.25); return; }
      const [d, v, s] = e, big = v.def && /bus|truck|armored/.test(v.def.body) ? 1.6 : 1;
      const vol = clamp(s / 22, 0.15, 1.1) * big / (1 + d / 7) * 0.05;
      vc.g.gain.setTargetAtTime(vol, t, 0.12);
      vc.bp.frequency.setTargetAtTime(260 + s * 14, t, 0.2);                      // tyre roar rises with speed
      vc.eng.frequency.setTargetAtTime((big > 1 ? 34 : 46) + s * 1.6 + k * 3, t, 0.2);   // engine hum
      if (vc.pan) { const dx = (v.x - cx) / (d || 1), dz = (v.z - cz) / (d || 1); vc.pan.pan.setTargetAtTime(clamp(dx * -fz + dz * fx, -1, 1) * 0.8, t, 0.1); }
    });
    // now and then: a far-off horn or a brake squeal somewhere in the city
    if (playing && t > this.nextEvent) { this.nextEvent = t + 18 + Math.random() * 40; if (dens > 1.5 && Math.random() < 0.7) this.distant(c, t); }
  },
  distant(c, t) {
    const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; g.connect(f); f.connect(this.out);
    if (Math.random() < 0.6) {   // two-tone car horn, far away
      const v = 0.012 + Math.random() * 0.01, len = 0.25 + Math.random() * 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.08);
      for (const fr of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = fr * (0.9 + Math.random() * 0.2); o.connect(g); o.start(t); o.stop(t + len + 0.1); }
    } else {   // brake squeal
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(2600, t); o.frequency.linearRampToValueAtTime(2200, t + 0.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.006, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 0.8); o.connect(g); o.start(t); o.stop(t + 0.85);
    }
  }
};
// start once the game's audio exists (after the first click/keypress)
(function () { const tryStart = () => { try { if (TrafficAudio.start()) return; } catch (e) { return; } setTimeout(tryStart, 1500); }; setTimeout(tryStart, 1500); })();

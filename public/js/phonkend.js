'use strict';
/* ================= Phonk chapter ending (add-on) =================
   When the phonk chapter finishes, a finale plays: Brother Amen descends from the clouds, Russel comes running,
   everyone celebrates, the Gods of Phonk return to thank you and pay $500,000, and a new story arc is teased.
   The phonk chapter itself lives in another file, so this watches for its end several ways:
     - a mission/chapter completing whose name mentions phonk
     - a "complete / passed / finished" banner that mentions phonk
     - any phonk-chapter object in the game flipping a done/complete/finished flag to true
   It plays once per save (remembered with the other story scenes). */
const PhonkEnd = {
  pending: false, armed: 0,
  def() {
    return {
      actors: {
        player: { name: 'You', look: 'player', pos: [0, 0, 0], h: 'russel' },
        russel: { name: 'Russel', look: RUSSEL_LOOK, pos: [-16, 0, 6], h: 'player' },
        amen: { amen: true, name: 'Brother Amen', pos: [0.5, 26, 7], h: Math.PI, scale: 1.25 }
      },
      shots: [
        { dur: 4.5, title: 'THE COWBELL FALLS SILENT', sub: 'And Port Halcyon breathes again.', cam: { from: [6, 4, -6], to: [4, 2.6, -4], look: [0, 1.5, 2], fov: 50 } },
        { dur: 6, flash: true, sound: 'choir', thumb: true, cam: { from: [0.5, 1.2, -3.5], to: [0.3, 1.4, -3], look: 'amen', fov: 55 }, lines: [['Brother Amen', 'Well now. That was quite the noise down here.'], ['Brother Amen', 'Heaven heard every cowbell. Every. Single. One.']] },
        { dur: 4.5, move: { russel: { to: [-1.2, 0, 1.2], t: 3.6 } }, cam: { from: [3.5, 1.8, -1.5], to: [2.6, 1.7, -0.8], look: 'russel', fov: 44 }, lines: [['Russel', 'GASS! GASS! Is it over? Did we— BROTHER AMEN?!']] },
        { dur: 4.5, cam: { from: [-3.6, 1.5, -1.2], look: 'amen', fov: 50 }, thumb: true, pose: { russel: 'up' }, lines: [['Russel', 'Teacher! You came all the way down!'], ['Brother Amen', 'I could hardly stay up there for this, Russel. I am proud of you both.']] },
        { dur: 4, cam: { from: [4.5, 2.2, 3.5], to: [3.6, 2, 2.8], look: [-0.5, 1.4, 0.6], fov: 46 }, thumb: true, pose: { russel: 'cheer', player: 'cheer' }, lines: [['Russel', 'Good day lads! We did it! WE DID IT!']] },
        { dur: 5, flash: true, sound: 'choir', cam: { from: [0.5, 1.4, -3], to: [0.3, 1.2, -2.6], look: [0, 30, 20], fov: 55 }, lines: [['Gods of Phonk (voice)', 'Driver. You have honoured the drift.'], ['Gods of Phonk (voice)', 'The beat is restored. The cowbell rings true once more.']] },
        { dur: 4.5, cam: { from: [-1.5, 1.6, 7.8], look: 'player', fov: 40 }, lines: [['Gods of Phonk (voice)', 'Accept our tribute, mortal. Five hundred thousand.'], ['Russel', 'HALF A MILLION?! Chips are on me, gass. Forever.']] },
        { dur: 4.5, cam: { from: [3.2, 1.5, -1.6], look: 'amen', fov: 52 }, thumb: true, lines: [['Brother Amen', 'Spend it wisely, Russel. And share it.'], ['Russel', 'I will, Teacher. Mostly on bow ties.']] },
        { dur: 5, title: 'A NEW CHAPTER BEGINS', sub: 'Port Halcyon isn\'t done with you yet.', cam: { from: [2, 2, -5], to: [10, 22, -26], look: [0, 1.5, 2], fov: 50 }, pose: { russel: 'wave', player: 'wave' } }
      ]
    };
  },
  trigger(why) { if (this.pending || (typeof Scene !== 'undefined' && Scene.seen && Scene.seen.phonkEnd)) return; this.pending = true; this.armed = 3; this.why = why; },
  // wait for any end-of-chapter cutscene/mission wrap-up to finish, then play
  update(dt) {
    if (!this.pending) return; if ((this.armed -= dt) > 0) return;
    if (typeof Scene === 'undefined' || Scene.active || (typeof Cutscene !== 'undefined' && Cutscene.active) || G.mode !== 'play' || G.paused) return;
    const P = G.player; if (!P || !P.alive || (typeof Missions !== 'undefined' && Missions.active && !this.force)) return;
    if (P.inCar && P.inCar.speed > 2) { if (!this._told) { this._told = true; HUD.subtitle('Russel (radio)', 'Gass! Pull over a sec — something is happening in the sky!', 5); } return; }
    this.pending = false; this.force = false; SCENES.phonkEnd = this.def(); SCENES.phonkEnd.at = { x: P.inCar ? P.inCar.x : P.x, z: P.inCar ? P.inCar.z : P.z, h: (P.inCar ? P.inCar.h : P.h) || 0 };
    Scene.story('phonkEnd', () => this.reward());
  },
  reward() {
    Player.addCash(500000); if (Sound.cash) Sound.cash();
    HUD.banner('PHONK CHAPTER COMPLETE', '+$500,000 from the Gods of Phonk', '#c77dff');
    setTimeout(() => HUD.subtitle('Russel (radio)', 'Hello gass! Get some rest. When you\'re ready for what\'s next, give me a call. Something big is coming.', 7), 4500);
    try { Save.save('story', true); } catch (e) { }
  }
};
(function () {
  if (typeof Scene === 'undefined' || typeof SCENES === 'undefined') return;
  try { SCENES.phonkEnd = PhonkEnd.def(); } catch (e) { SCENES.phonkEnd = { actors: {}, shots: [] }; }   // registered early so the save remembers it
  const isPhonk = (s) => /phonk|cowbell/i.test(String(s || '')), isMine = (k) => /^(PhonkHub|PHONK_TRACKS|PHONK_COMMENTS|PhonkEnd)$/.test(k);
  // 1) missions / chapters completing
  try { if (typeof Missions !== 'undefined' && Missions.complete) { const complete = Missions.complete; Missions.complete = function () { const d = this.active; const r = complete.apply(this, arguments);
    try { if (d && (isPhonk(d.title) || isPhonk(d.name) || isPhonk(d.id) || isPhonk(d.chapter)) && (d.final || d.actEnd || d.last || d.chapterEnd || d.end || /finale|final|last|end/i.test((d.title || '') + (d.id || '')))) PhonkEnd.trigger('mission'); } catch (e) { } return r; }; } } catch (e) { }
  // 2) completion banners
  try { if (typeof HUD !== 'undefined' && HUD.banner) { const banner = HUD.banner; HUD.banner = function (t, s) { const r = banner.apply(this, arguments);
    try { const all = (t || '') + ' ' + (s || ''); if (isPhonk(all) && /\b(complete|completed|passed|finished|victory|ended|restored|cleared)\b/i.test(all) && !/PHONK CHAPTER COMPLETE/.test(t || '')) PhonkEnd.trigger('banner'); } catch (e) { } return r; }; } } catch (e) { }
  // 3) any phonk-chapter object flipping a done flag
  const seen = {}; let playT = 0; setInterval(() => { try { playT = G.mode === 'play' ? playT + 1 : 0; } catch (e) { } }, 1000);
  const firstLook = (key, v) => { seen[key] = !!v; if (v === true && /chapter|phonk|god/i.test(key)) PhonkEnd.trigger('already:' + key); };   // finished before this ending existed: play it once now
  setInterval(() => { try { if (playT < 8) return;
    for (const k of Object.getOwnPropertyNames(window)) { if (!/phonk/i.test(k) || isMine(k)) continue; let o; try { o = window[k]; } catch (e) { continue; } if (!o || typeof o !== 'object') continue;
      for (const f of Object.keys(o)) { if (!/done|complete|finish|beaten|cleared/i.test(f)) continue; const v = o[f], key = k + '.' + f;
        if (seen[key] === undefined) { firstLook(key, v); continue; }
        if (v === true && seen[key] === false) PhonkEnd.trigger('flag:' + key); seen[key] = !!v; } }
  } catch (e) { } }, 1000);
  // 4) the phonk chapter's own globals: read its script to learn their names, then watch flags / wrap chapter-ending methods
  const watched = [];
  try { Array.from(document.querySelectorAll('script[src]')).map(e => e.getAttribute('src')).filter(src => /phonk|god/i.test(src) && !/phonkhub|phonkcross|phonkend/i.test(src)).forEach(src => {
    fetch(src).then(r => r.text()).then(txt => { const names = new Set(); const re = /^(?:const|let|var|class|function)\s+([A-Za-z_$][\w$]*)/gm; let m; while ((m = re.exec(txt))) names.add(m[1]);
      names.forEach(n => { let o; try { o = (0, eval)('typeof ' + n + ' !== "undefined" ? ' + n + ' : undefined'); } catch (e) { return; } if (!o || (typeof o !== 'object' && typeof o !== 'function')) return; watched.push([n, o]);
        for (const f of Object.keys(o)) { if (typeof o[f] === 'function' && /^(finale|endChapter|finishChapter|chapterComplete|completeChapter|chapterDone|ending|win|victory)$/i.test(f)) { const fn = o[f]; o[f] = function () { const r = fn.apply(this, arguments); PhonkEnd.trigger('call:' + n + '.' + f); return r; }; } } });
    }).catch(() => { }); }); } catch (e) { }
  setInterval(() => { try { if (playT < 8) return; for (const [n, o] of watched) for (const f of Object.keys(o)) { if (!/done|complete|finish|beaten|cleared/i.test(f) || typeof o[f] === 'function') continue; const v = o[f], key = n + '.' + f;
    if (seen[key] === undefined) { firstLook(key, v); continue; } if (v === true && seen[key] === false) PhonkEnd.trigger('flag:' + key); seen[key] = !!v; } } catch (e) { } }, 1000);
  // Amen floats down from the clouds during the scene (and back up at the end)
  const upd = Scene.update.bind(Scene);
  Scene.update = function (raw) { const r = upd(raw); try { const S = this.active; if (S && S.def === SCENES.phonkEnd && S.actors.amen) { const a = S.actors.amen; a.alt = a.alt == null ? 26 : a.alt; const target = S.shot === 0 ? 26 : S.shot >= 8 ? 30 : 3.2; a.alt += (target - a.alt) * Math.min(1, raw * (S.shot >= 8 ? 0.6 : 1.1)); a.root.position.y = a.alt + Math.sin(G.t * 1.3) * 0.15; a.root.visible = S.shot >= 1; } } catch (e) { } return r; };
  setInterval(() => { try { if (typeof G !== 'undefined') PhonkEnd.update(0.1); } catch (e) { } }, 100);
})();

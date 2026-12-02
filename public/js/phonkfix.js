'use strict';
/* ================= Phonk boss-fight fix (add-on) =================
   Problem: after the Gods of Phonk boss fight, killing every monster didn't end the mission.
   The usual culprits in this game: a monster that got despawned/removed while still counted as "alive",
   one that fell through the map or got stuck inside a building, or a finish check that never fires.
   This watches the phonk chapter's monster lists (found by reading the chapter's own script) and:
     1) marks monsters that were removed or fell out of the world as dead, so the fight's own check passes;
     2) if only a few are left for a while, marks them on the map with arrows so you can find them;
     3) if every monster is dead but the fight still hasn't ended a few seconds later, it finishes the job:
        calls the fight's own win/complete function if it has one, otherwise completes the mission —
        and the ending cutscene (Brother Amen, Russel, the Gods of Phonk, $500,000) plays.
   Self-contained: if nothing phonk-related is found, it does nothing. */
const PhonkFix = {
  objs: [], groups: new Map(), marks: [], allDeadT: 0, fewT: 0, done: false,
  isPed(e) { return e && typeof e === 'object' && typeof e.hp === 'number' && ('alive' in e || 'dead' in e) && (typeof e.x === 'number' || (e.H && e.H.root) || (e.mesh && e.mesh.position)); },
  alive(e) { return 'alive' in e ? !!e.alive && !(e.hp <= 0) : !e.dead && e.hp > 0; },
  pos(e) { if (typeof e.x === 'number') return [e.x, e.y || 0, e.z]; const p = (e.H && e.H.root || e.mesh).position; return [p.x, p.y, p.z]; },
  kill(e) { try { if (typeof e.hit === 'function' && 'alive' in e) e.hit(99999, e.x, e.z, 'player', {}); } catch (x) { } if (this.alive(e)) { e.hp = 0; if ('alive' in e) e.alive = false; if ('dead' in e) e.dead = true; } },
  discover() {
    try { Array.from(document.querySelectorAll('script[src]')).map(s => s.getAttribute('src')).filter(src => /phonk|god/i.test(src) && !/phonkhub|phonkcross|phonkend|phonkfix/i.test(src)).forEach(src =>
      fetch(src).then(r => r.text()).then(txt => { const re = /^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm; let m;
        while ((m = re.exec(txt))) { let o; try { o = (0, eval)('typeof ' + m[1] + ' !== "undefined" ? ' + m[1] + ' : undefined'); } catch (e) { continue; } if (o && typeof o === 'object') this.objs.push([m[1], o]); } }).catch(() => { })); } catch (e) { }
  },
  // every list of monster-like things hanging off the phonk chapter's objects (one level deep, plus nested objects)
  collect() {
    const out = []; const scan = (o, path, depth) => { if (!o || depth > 2) return;
      for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch (e) { continue; } if (!v || typeof v !== 'object') continue;
        if (Array.isArray(v)) { const ms = v.filter(e => this.isPed(e)); if (ms.length >= 2) out.push([path + '.' + k, v, ms]); }
        else if (v instanceof Set) { const ms = [...v].filter(e => this.isPed(e)); if (ms.length >= 2) out.push([path + '.' + k, v, ms]); }
        else if (depth < 2 && !this.isPed(v) && !(v instanceof THREE.Object3D)) scan(v, path + '.' + k, depth + 1); } };
    for (const [n, o] of this.objs) scan(o, n, 0); return out;
  },
  mark(list) { this.unmark(); if (typeof Markers === 'undefined' || !Markers.add) return; for (const e of list) { const p = this.pos(e); try { this.marks.push(Markers.add(p[0], p[2], 0xc77dff, { r: 0.8, h: 2.5, arrow: true, blip: true })); } catch (x) { } } },
  unmark() { if (typeof Markers !== 'undefined' && Markers.remove) this.marks.forEach(m => { try { Markers.remove(m); } catch (e) { } }); this.marks = []; },
  finish(roots, mission) {
    if (this.done) return; this.done = true; this.unmark(); HUD.toast('The Gods of Phonk have fallen silent…');
    // prefer the fight's own ending function on the object that owns the monsters
    for (const [n, o] of this.objs) if (roots.has(n)) for (const f of Object.keys(o)) if (typeof o[f] === 'function' && /^(win|victory|onWin|onVictory|finishFight|endFight|fightWon|bossDefeated|onBossDefeated|allDefeated|onAllDead|wonFight)$/i.test(f)) { try { o[f](); } catch (e) { } }
    setTimeout(() => {
      try { if (typeof Missions !== 'undefined' && Missions.active && Missions.active === mission) Missions.complete(); } catch (e) { }
      if (typeof PhonkEnd !== 'undefined') PhonkEnd.trigger('fight-fix');
    }, 2500);
  },
  update() {
    if (typeof G === 'undefined' || G.mode !== 'play' || this.done || !this.objs.length) return;
    const groups = this.collect(); if (!groups.length) return;
    let alive = 0, total = 0; const left = [], roots = new Set(), M = typeof Missions !== 'undefined' ? Missions.active : null;
    for (const [key, arr, ms] of groups) {
      const g = this.groups.get(key) || { maxAlive: 0 }; this.groups.set(key, g);
      for (const e of ms) {
        if (!this.alive(e)) continue; const p = this.pos(e);
        const gone = e.removed || (typeof Peds !== 'undefined' && e instanceof Ped && Peds.list.indexOf(e) < 0) || p[1] < -6 || !isFinite(p[0]) || (World.inWater && World.inWater(p[0], p[2]) && p[1] < -1);
        if (gone) { this.kill(e); continue; }                                    // removed or fell out of the world: it's dead
        left.push(e);
      }
      const a = ms.filter(e => this.alive(e)).length; if (g.mission !== M) { g.mission = M; g.maxAlive = 0; }   // only count a wave that was alive during this mission
      g.maxAlive = Math.max(g.maxAlive, a); if (g.maxAlive >= 2) { alive += a; total += g.maxAlive; roots.add(key.split('.')[0]); }
    }
    if (!total) return;
    // a few stragglers for a while: show them
    if (alive > 0 && alive <= 3) { this.fewT++; if (this.fewT === 12) { this.mark(left); HUD.toast(alive + ' phonk monster' + (alive > 1 ? 's' : '') + ' left — marked on your map'); } else if (this.fewT > 12 && this.fewT % 2 === 0) this.mark(left); }
    else { this.fewT = 0; if (this.marks.length) this.unmark(); }
    // everyone's down but nothing happened: finish it
    if (alive === 0 && M) { this.allDeadT++; if (this.allDeadT >= 4) this.finish(roots, M); } else this.allDeadT = 0;   // only while a mission is still running
  }
};
(function () { try { PhonkFix.discover(); } catch (e) { } setInterval(() => { try { PhonkFix.update(); } catch (e) { } }, 1000); })();

/* ---------- second line of defence: watch the screen and the fighters, not the chapter's code ----------
   While the objective / boss bar / mission talks about phonk, gods or monsters, every hostile fighter near you is
   remembered. When they are all dead (or the objective reads "0 left", or the boss bar is empty) and nothing happens,
   the job is closed out and the ending plays. */
const FightWatch = {
  set: new Set(), seenT: -1e9, deadT: 0, emptyT: 0, fired: false,
  text(id) { const e = document.getElementById(id); return e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' ? (e.textContent || '') : ''; },
  tick() {
    if (this.fired || typeof G === 'undefined' || G.mode !== 'play' || !G.player) return;
    if (typeof Scene !== 'undefined' && Scene.seen && Scene.seen.phonkEnd) { this.fired = true; return; }
    const M = typeof Missions !== 'undefined' ? Missions.active : null, obj = this.text('objective'), boss = this.text('bossbar'), ctxText = obj + ' ' + boss + ' ' + (M ? [M.title, M.id, M.name].join(' ') : '');
    const now = performance.now() / 1000, P = G.player, px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    if (/phonk|god|monster|cowbell/i.test(ctxText)) {
      this.seenT = now;
      for (const p of Peds.list) if (p !== P && p.alive && !p.gang && !p.ally && !/^(cop|swat|soldier|army|civ|russel)$/.test(p.type) && (p.hostile || p.state === 'attack' || p.monster || p.phonk) && dist2(p.x, p.z, px, pz) < 220 * 220) this.set.add(p);
    }
    if (now - this.seenT > 90) { this.set.clear(); this.deadT = 0; this.emptyT = 0; return; }   // no fight going on
    // all remembered fighters down?
    const members = [...this.set], alive = members.filter(p => p.alive && !p.removed && Peds.list.indexOf(p) >= 0 && (p.y == null || p.y > -6));
    alive.forEach(p => { if (dist2(p.x, p.z, px, pz) > 400 * 400) { p.alive = false; p.hp = 0; } });   // wandered off the map
    if (members.length >= 2 && alive.length === 0) this.deadT += 0.5; else this.deadT = 0;
    // or the screen says it's over
    const zero = /\b0\s*(left|remaining|to go)\b|\b0\s*\/\s*\d+|all\b.*\b(defeated|dead|killed|down|destroyed)\b/i.test(obj);
    const fill = document.getElementById('bossFill'), empty = boss && /phonk|god/i.test(boss) && fill && parseFloat(fill.style.width || '100') <= 1;
    if (zero || empty) this.emptyT += 0.5; else this.emptyT = 0;
    if (this.deadT >= 3 || this.emptyT >= 3) this.resolve(M);
  },
  resolve(M) {
    this.fired = true; HUD.toast('The Gods of Phonk have fallen silent…');
    try { const bb = document.getElementById('bossbar'); if (bb && /phonk|god/i.test(bb.textContent || '')) bb.style.display = 'none'; } catch (e) { }
    setTimeout(() => {
      try { if (typeof Missions !== 'undefined' && Missions.active && Missions.active === M) Missions.complete(); } catch (e) { }
      try { if (typeof HUD !== 'undefined' && /phonk|god|monster/i.test(this.text('objective'))) HUD.objective(null); } catch (e) { }
      if (typeof PhonkEnd !== 'undefined') { PhonkEnd.force = true; PhonkEnd.trigger('fight-watch'); PhonkEnd.armed = 4; }
    }, 1500);
  }
};
setInterval(() => { try { FightWatch.tick(); } catch (e) { } }, 500);

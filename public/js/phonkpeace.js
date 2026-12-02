'use strict';
/* ================= No police during the fight for phonk (add-on) =================
   While the war for phonk is on (the mission, objective or boss bar mentions phonk / the gods / monsters),
   you can't get wanted stars, any stars you had are cleared, and police already chasing you stand down. */
const PhonkPeace = {
  active() {
    const M = typeof Missions !== 'undefined' ? Missions.active : null;
    if (M && /phonk|god|cowbell/i.test([M.title, M.id, M.name].join(' '))) return true;
    if (typeof FightWatch !== 'undefined' && performance.now() / 1000 - FightWatch.seenT < 8) return true;   // the fight watcher saw a phonk objective / boss bar just now
    const txt = (id) => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none' ? e.textContent || '' : ''; };
    return /phonk|gods? of|monster|alien/i.test(txt('objective') + ' ' + txt('bossbar'));
  }
};
(function () {
  // the Phonk Council uses the boss system, whose "Couture Suit" rule stops a boss dropping below 30% until Brother Amen's
  // blessing — that rule is for Plume. In the phonk war, bosses take full damage and can die.
  try { if (typeof Ped !== 'undefined') { const hit = Ped.prototype.hit; Ped.prototype.hit = function () { try { if (this.boss && !this.bossOpen && PhonkPeace.active() && !(typeof BossFight !== 'undefined' && BossFight.active && BossFight.boss === this && !/phonk/i.test((document.getElementById('bossbar') || {}).textContent || ''))) this.bossOpen = true; } catch (e) { } return hit.apply(this, arguments); }; } } catch (e) { }
  // giant / floating bosses (the Council) only had a human-sized hitbox at their feet, so bullets passed straight through them.
  // Give any boss or oversized enemy a hitbox that matches what you see.
  try { if (typeof Combat !== 'undefined' && Combat.rayEntities) { const ray = Combat.rayEntities, box = new THREE.Box3(), c = new THREE.Vector3();
    Combat.rayEntities = function (ox, oy, oz, dx, dy, dz, maxT, ignore) { const best = ray.apply(this, arguments);
      try { for (const p of Peds.list) { if (p === ignore || !p.alive || !p.H || !p.H.root || p.inCar) continue; const sc = p.H.root.scale ? Math.max(p.H.root.scale.x, p.H.root.scale.y) : 1;
          if (!(p.boss || sc > 1.4)) continue;
          if (!p._hb || G.t - p._hbT > 0.4) { box.setFromObject(p.H.root); box.getCenter(c); const r = Math.max(0.6, Math.min(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) * 0.45); p._hb = [c.x, c.y, c.z, r]; p._hbT = G.t; }
          const [cx, cy, cz, r] = p._hb, fx = ox - cx, fy = oy - cy, fz = oz - cz, b = fx * dx + fy * dy + fz * dz, q = fx * fx + fy * fy + fz * fz - r * r, disc = b * b - q; if (disc < 0) continue;
          const t = -b - Math.sqrt(disc); if (t > 0 && t < best.t) { best.t = t; best.kind = 'ped'; best.obj = p; best.head = false; } } } catch (e) { }
      return best; }; } } catch (e) { }
  if (typeof Wanted === 'undefined') return;
  const wrap = (name, block) => { const f = Wanted[name]; if (typeof f !== 'function') return; Wanted[name] = function () { try { if (PhonkPeace.active() && block.apply(this, arguments)) return; } catch (e) { } return f.apply(this, arguments); }; };
  wrap('crime', () => true);                                   // crimes don't count
  wrap('addHeat', (n) => n > 0);                              // no heat
  wrap('set', (l) => l > 0);                                  // nothing can raise your stars (clearing still works)
  // clear stars on the way in and send the police home
  let was = false;
  setInterval(() => { try { const on = PhonkPeace.active();
    if (on) { if (Wanted.level > 0) { Wanted.level = 0; Wanted.heat = 0; Wanted.evadeT = 0; Wanted.tipT = 0; if (typeof HUD !== 'undefined' && HUD.stars) HUD.stars(); }
      for (const p of (typeof Peds !== 'undefined' ? Peds.list : [])) if (p.type === 'cop' && p.alive && p.hostile && !p.mission) { p.hostile = false; if (p.state === 'attack') p.state = 'guard'; }
      // anyone human with a gun shooting at you (gangs, cops, the council's acolytes) is cleared out — the giant aliens stay
      for (const p of (typeof Peds !== 'undefined' ? Peds.list.slice() : [])) {
        if (p === G.player || !p.alive || p.removed || p.ally || p.boss || p.state === 'ally' || p.type === 'russel' || p === G.russel || /amen|russel/i.test(p.name || '') || !(p.hostile || p.state === 'attack')) continue;
        const w = p.weapon, gun = w && (typeof w === 'object' ? w.type !== 'melee' && w.cat !== 0 : !/fists|knife|bat/.test(String(w))); if (!gun) continue;
        let glow = false; try { p.H.root.traverse(n => { const m = n.material; if (!glow && m && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.3 && (m.emissiveIntensity == null || m.emissiveIntensity > 0.2)) glow = true; }); } catch (e) { }
        if (glow) continue;   // glowing = alien, leave it to the fight
        try { Effects.smoke(p.x, 0.8, p.z, 0.6, 0.7); } catch (e) { } p.alive = false; p.remove(); const i = Peds.list.indexOf(p); if (i >= 0) Peds.list.splice(i, 1);
      }
      if (!was) HUD.toast('The police are staying out of the war for phonk'); }
    was = on; } catch (e) { } }, 500);
})();

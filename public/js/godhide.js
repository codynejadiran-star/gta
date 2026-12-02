'use strict';
/* ================= Gods of Phonk: hide them while the story says they're missing (add-on) =================
   In "The War for Phonk", Russel says the Gods of Phonk are gone from Central Park — but their figures were still
   floating there. From the moment that line appears (or the mission is running) until the chapter's finale plays,
   this hides the glowing purple figures and their name tags in the park. The burnt circle on the grass stays.
   After the finale (Brother Amen, Russel, the gods' thanks) they're shown again. Nothing in the chapter's own code
   is changed: this only toggles visibility each frame. */
const GodHide = {
  on: false, hidden: new Set(), scanT: 0, cand: new Map(),
  KEY: 'hh_phonk_gods_gone',
  load() { try { this.on = localStorage.getItem(this.KEY) === '1'; } catch (e) { } },
  set(v) { this.on = v; try { v ? localStorage.setItem(this.KEY, '1') : localStorage.removeItem(this.KEY); } catch (e) { } if (!v) { this.hidden.forEach(o => { o.visible = true; }); this.hidden.clear(); } },
  // the park(s) in the middle of the city
  parkBox() {
    if (this._box) return this._box; let b = null;
    for (const k of (World.blocks || [])) { if (k.zone !== 'park') continue; const cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2; if (Math.hypot(cx, cz) > 170) continue;
      b = b ? { x0: Math.min(b.x0, k.x0), x1: Math.max(b.x1, k.x1), z0: Math.min(b.z0, k.z0), z1: Math.max(b.z1, k.z1) } : { x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1 }; }
    return (this._box = b);
  },
  purple(m) { if (!m) return false; const c = new THREE.Color(), hsl = {}; for (const col of [m.color, m.emissive]) { if (!col) continue; c.copy(col).getHSL(hsl); if (hsl.h > 0.7 && hsl.h < 0.88 && hsl.s > 0.45 && hsl.l > 0.25) return true; } return false; },
  isGod(o) {   // a standing figure (not a flat decal) carrying purple glow / purple light
    let glow = false, tall = false; const box = new THREE.Box3().setFromObject(o); if (box.max.y - box.min.y > 1.2 && box.max.y > 1.5) tall = true;
    o.traverse(n => { if (glow) return; if (n.isPointLight && this.purple({ color: n.color })) glow = true; const ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : []; for (const m of ms) if (this.purple(m)) { glow = true; break; } });
    return glow && tall;
  },
  scan() {
    const B = this.parkBox(); if (!B || !G.scene) return; const inPark = (p) => p.x > B.x0 - 2 && p.x < B.x1 + 2 && p.z > B.z0 - 2 && p.z < B.z1 + 2, gods = [];
    const v = new THREE.Vector3();
    const me = G.player && G.player.H && G.player.H.root, car = G.player && G.player.inCar && G.player.inCar.mesh;
    const people = new Set(); if (me) people.add(me); if (G.russel && G.russel.H) people.add(G.russel.H.root);
    for (const p of (typeof Peds !== 'undefined' ? Peds.list : [])) if (p.H && p.H.root && !this.isGod(p.H.root)) people.add(p.H.root);
    const glowTex = typeof MatCache !== 'undefined' ? MatCache.__amenGlowTex : null;
    for (const o of G.scene.children) { if (o.isLight) continue; let meshes = 0, amen = false; o.traverse(n => { if (n.isMesh) meshes++; if (glowTex && n.material && n.material.map === glowTex) amen = true; });
      if (amen || /amen|russel/i.test(o.name || '')) { people.add(o); continue; }
      if (meshes >= 12) { const b = new THREE.Box3().setFromObject(o), h = b.max.y - b.min.y; if (h > 1.3 && h < 3.4 && !this.isGod(o)) people.add(o); } }   // a person-sized figure without the purple glow
    const steady = (o, pos) => { const c = this.cand.get(o); if (!c) { this.cand.set(o, pos.clone()); return false; } const ok = c.distanceTo(pos) < 0.8; if (!ok) this.cand.set(o, pos.clone()); return ok; };   // gods hover in place; players and cars move
    for (const o of G.scene.children) { if (this.hidden.has(o) || o.isLight || o === World.sky || o === me || o === car) continue; o.getWorldPosition(v); if (!inPark(v)) continue; try { if (this.isGod(o) && steady(o, v)) { this.hidden.add(o); gods.push(v.clone()); } } catch (e) { } }
    for (const p of (typeof Peds !== 'undefined' ? Peds.list : [])) { if (!p.H || !p.H.root || this.hidden.has(p.H.root) || !inPark(p) || p === G.player) continue; const pv = new THREE.Vector3(p.x, 0, p.z); try { if (this.isGod(p.H.root) && steady(p.H.root, pv)) { this.hidden.add(p.H.root); gods.push(pv); } } catch (e) { } }
    // their floating name tags and lightning, if they're separate objects
    people.forEach(o => this.release(o));   // undo any earlier mistake
    if (gods.length || this.hidden.size) { const all = [...gods]; this.hidden.forEach(o => { o.getWorldPosition(v); all.push(v.clone()); });
      for (const o of G.scene.children) { if (this.hidden.has(o) || o.isLight || o === me || o === car) continue; o.getWorldPosition(v); if (!all.some(g => Math.hypot(g.x - v.x, g.z - v.z) < 5)) continue;
        if (people.has(o)) continue;                                                                          // never Russel, Brother Amen or anyone else standing there
        const box = new THREE.Box3().setFromObject(o), hgt = box.max.y - box.min.y, flat = hgt < 0.35 && box.max.y < 0.6; if (flat) continue;   // keep the burnt circle on the grass
        const floatingTag = hgt < 1.3 && box.min.y > 1.6 && (box.max.x - box.min.x) < 4 && (box.max.z - box.min.z) < 4;   // a name tag hovering above a god
        let tag = false; o.traverse(n => { if (tag) return; const m = n.material; if ((n.isLine || n.isLineSegments) && this.purple(m)) tag = true; else if (floatingTag && (n.isSprite || (m && m.map && m.map.isCanvasTexture))) tag = true; });
        if (tag) this.hidden.add(o); } }
  },
  frame() { if (!this.on) return; this.hidden.forEach(o => { o.visible = false; }); },
  release(o) { if (this.hidden.delete(o)) o.visible = true; },
  tick() {
    if (typeof G === 'undefined' || G.mode !== 'play') return;
    // the story line that says they're gone, or the mission running
    const d = document.getElementById('dialog'), dt = d && getComputedStyle(d).display !== 'none' ? d.textContent : '', M = typeof Missions !== 'undefined' ? Missions.active : null;
    if (!this.on && (/gods of phonk are gone|war for phonk/i.test(dt) || (M && /war for phonk/i.test(M.title || '')))) this.set(true);
    if (this.on && typeof Scene !== 'undefined' && Scene.seen && Scene.seen.phonkEnd && !(Scene.active)) { this.set(false); return; }   // finale played: they're back
    if (M) { if (this.hidden.size) { this.hidden.forEach(o => { o.visible = true; }); this.hidden.clear(); } return; }   // never interfere while a mission is running (Russel and Amen must be there)
    if (typeof Scene !== 'undefined' && Scene.active) { this.frame(); return; }   // never touch the finale's own cast
    if (this.on && (this.scanT -= 1) <= 0) { this.scanT = 3; this.scan(); }
    this.frame();
  }
};
(function () {
  GodHide.load();
  setInterval(() => { try { GodHide.tick(); } catch (e) { } }, 1000);
  // re-hide right before every render so nothing else (distance culling, cutscenes) pops them back
  try { if (typeof Gfx !== 'undefined' && typeof Gfx.frame === 'function') { const f = Gfx.frame; Gfx.frame = function () { try { GodHide.frame(); } catch (e) { } return f.apply(this, arguments); }; } } catch (e) { }
})();

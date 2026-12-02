'use strict';
/* ================= Realty add-on: houses and mansions for sale all over the city, plus safehouse upgrades =================
   Builds on the existing property system (Props / PROPERTIES): new listings get the same FOR SALE signs, map icons,
   garages and Halcyon Homes app entries. Self-contained: if Props isn't there, nothing happens. */
const Realty = {
  HOUSES: 12, MANSIONS: 7,
  streetNo(x, z) { return 2 + (Math.abs(Math.floor(x * 7 + z * 13)) % 180) * 2; },
  // pick listings from the city's own blocks, the same for everybody (deterministic)
  generate() {
    if (!World.blocks || !World.blocks.length || !World.sidewalkPoint) return;
    const taken = new Set(PROPERTIES.map(p => p.bi + ',' + p.bj)), sides = ['N', 'S', 'E', 'W'];
    const hash = (b) => ((b.bi * 2654435761) ^ (b.bj * 40503)) >>> 0;
    const pool = World.blocks.filter(b => !b.special && !taken.has(b.bi + ',' + b.bj)).sort((a, b) => hash(a) - hash(b));
    const MN = ['The Ashford Estate', 'Villa Marisol', 'Crestview Manor', 'The Glasshouse', 'Belmont Hall', 'Casa Del Sol', 'The Kingsley Residence', 'Harbour Crown'];
    const add = (b, mansion, idx) => {
      const side = sides[hash(b) % 4], s = World.sidewalkPoint(b.bi, b.bj, side); if (!s || !isFinite(s.x)) return false;
      const street = World.streetAt ? World.streetAt(s.x + s.ox * 4, s.z + s.oz * 4) : 'Halcyon St', area = World.districtAt ? World.districtAt(s.x - s.ox * 6, s.z - s.oz * 6) : 'Port Halcyon', hood = b.zone === 'hood', r = mulberry32(hash(b));
      const price = mansion ? Math.round((1.8 + r() * 7.4) * 10) * 100000 : hood ? Math.round((1.2 + r() * 1.0) * 10) * 10000 : Math.round((2.5 + r() * 5.2) * 10) * 10000;
      const name = mansion ? MN[idx % MN.length] : this.streetNo(s.x, s.z) + ' ' + street;
      const id = (mansion ? 'm_' : 'h_') + b.bi + '_' + b.bj;
      if (PROP[id]) return false;
      const p = { id, name: mansion ? name + ' (' + area + ')' : name, area, price, cap: mansion ? 8 + Math.floor(r() * 5) : 2 + Math.floor(r() * 3), bi: b.bi, bj: b.bj, side, kind: mansion ? 'mansion' : 'house' };
      PROPERTIES.push(p); PROP[id] = p; taken.add(b.bi + ',' + b.bj); return true;
    };
    let m = 0, h = 0;
    for (const b of pool) { if (m >= this.MANSIONS) break; if (b.zone === 'rich' && add(b, true, m)) m++; }
    let hh = 0; for (const b of pool) { if (hh >= 4) break; if (b.zone === 'hood' && add(b, false)) hh++; }            // cheap places in Kingsway
    for (const b of pool) { if (h >= this.HOUSES - hh) break; if (b.zone === 'res' && add(b, false)) h++; }
    // safehouse upgrades: the garage is a real property at the safehouse; the penthouse suite is a hidden upgrade
    const S = (typeof SPECIAL !== 'undefined' && SPECIAL.safehouse) || null;
    if (S && !PROP.safe_garage) { const g = { id: 'safe_garage', name: 'Safehouse Garage', area: 'Safehouse', price: 250000, cap: 2, bi: S.bi, bj: S.bj, side: S.side, kind: 'upgrade' }; PROPERTIES.push(g); PROP.safe_garage = g; }
    if (!PROP.safe_pent) PROP.safe_pent = { id: 'safe_pent', name: 'Safehouse Penthouse Suite', area: 'Safehouse', price: 1500000, cap: 0, hidden: true, kind: 'upgrade' };
  },
  tier() { const o = Player.props || []; return o.includes('safe_pent') ? 3 : o.includes('safe_garage') ? 2 : 1; },
  applyTier() { const t = this.tier(); if (PROP.safe_garage) PROP.safe_garage.cap = t >= 3 ? 6 : 2; if (t >= 3) this.penthouseLook(); if (Props.refresh) Props.refresh(); },
  // a rooftop pool and neon on the safehouse once it's a penthouse
  penthouseLook() {
    if (this._pent || !World.locs || !World.locs.safehouse || !World.builds) return; const L = World.locs.safehouse, ix = L.x - (L.ox || 0) * 14, iz = L.z - (L.oz || 0) * 14;
    let best = null; for (const b of World.builds) { if (b.circle || !(b.h > 6)) continue; if (ix > b.minX - 2 && ix < b.maxX + 2 && iz > b.minZ - 2 && iz < b.maxZ + 2 && (!best || b.h > best.h)) best = b; }
    if (!best) return; this._pent = true; const T = THREE, cx = (best.minX + best.maxX) / 2, cz = (best.minZ + best.maxZ) / 2, y = best.h, g = new T.Group();
    const deck = new T.Mesh(new T.BoxGeometry(9, 0.3, 6), new T.MeshLambertMaterial({ color: 0xcbb89a })); deck.position.set(cx, y + 0.15, cz); g.add(deck);
    const pool = new T.Mesh(new T.BoxGeometry(6, 0.12, 3.2), new T.MeshPhongMaterial({ color: 0x2fb8e6, emissive: 0x0b4a66, shininess: 120, transparent: true, opacity: 0.9 })); pool.position.set(cx - 0.8, y + 0.33, cz); g.add(pool);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '900 82px Impact, sans-serif'; x.textAlign = 'center'; x.shadowColor = '#ff4fd8'; x.shadowBlur = 24; x.fillStyle = '#ffd1f4'; x.fillText('PENTHOUSE', 256, 96);
    const sign = new T.Mesh(new T.PlaneGeometry(8, 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide })); sign.position.set(cx, y + 2.6, best.maxZ - 0.5); g.add(sign);
    for (const s of [-1, 1]) { const lamp = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: 0xffe2a8 })); lamp.position.set(cx + s * 4, y + 1.2, cz + 2.6); g.add(lamp); }
    G.scene.add(g);
  },
  // extra buttons in a property you own: rest there like at the safehouse
  decorateOpen(p) {
    if (!Props.owned(p.id) || !$('modalBody')) return; const box = document.createElement('div'); box.className = 'row';
    box.innerHTML = `<button id="rlSleep" class="ghost">Sleep 6 hours</button><button id="rlSave" class="ghost">Save game</button>`; $('modalBody').prepend(box);
    $('rlSleep').onclick = () => { G.time = (G.time + 6) % 24; G.player.hp = 100; if (p.kind === 'mansion') G.player.armor = 100; HUD.closeModal(); HUD.toast('Rested at ' + p.name + '. It is now ' + Math.floor(G.time) + ':00.'); };
    $('rlSave').onclick = async () => { $('rlSave').textContent = 'Saving…'; await Save.save('manual', true); $('rlSave').textContent = 'Saved ✓'; };
  },
  // safehouse upgrade panel appended to the safehouse menu
  decorateSafehouse() {
    const body = $('modalBody'); if (!body) return; const t = this.tier();
    const tiers = [[1, 'Studio', 'Where it all started. A bed, a kettle and a view of the bins.', 0], [2, 'Renovated Loft', '+ 2-car garage out front · sleeping also restores armour', 250000], [3, 'Penthouse Suite', 'Garage grows to 6 cars · rooftop pool and neon · sleeping refills your ammo', 1500000]];
    const el = document.createElement('div');
    el.innerHTML = `<div class="shopcat">Safehouse upgrades</div><div class="shoplist">${tiers.map(([n, nm, d, pr]) => `<div class="item"><div class="iname">${nm}${n === t ? ' <span style="color:#9ccc65">· current</span>' : ''}<div class="isub">${d}</div></div>${n <= t ? '<span class="muted">' + (n < t ? 'done' : 'owned') + '</span>' : n === t + 1 ? `<button data-up="${n}" ${Player.cash < pr ? 'disabled' : ''}>${fmtMoney(pr)}</button>` : '<span class="muted">locked</span>'}</div>`).join('')}</div>`;
    body.appendChild(el);
    el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const n = +b.dataset.up, id = n === 2 ? 'safe_garage' : 'safe_pent', p = PROP[id]; if (Player.cash < p.price) return;
      Player.addCash(-p.price); Player.props.push(id); this.applyTier(); Sound.pass && Sound.pass(); HUD.closeModal(); HUD.banner('SAFEHOUSE UPGRADED', n === 2 ? 'Renovated Loft · garage out front' : 'Penthouse Suite · rooftop pool unlocked', '#9ccc65'); Save.save('property', true); });
    // better sleep at higher tiers
    const sl = $('shSleep'); if (sl && t >= 2) { const old = sl.onclick; sl.onclick = (e) => { G.player.armor = 100; if (t >= 3) for (const k in Player.owned) if (Player.owned[k] && WPN[k] && WPN[k].maxAmmo) Player.ammo[k] = WPN[k].maxAmmo; old && old.call(sl, e); if (t >= 3) HUD.toast('Ammo restocked from the penthouse safe.'); }; }
  }
};
(function () {
  if (typeof Props === 'undefined' || typeof PROPERTIES === 'undefined') return;
  // add listings just before the property signs are built (the city exists by then)
  const init = Props.init; Props.init = function () { try { Realty.generate(); } catch (e) { } const r = init.apply(this, arguments); return r; };
  const open = Props.open; Props.open = function (p) { const r = open.apply(this, arguments); try { Realty.decorateOpen(p); } catch (e) { } return r; };
  if (typeof Shops !== 'undefined' && Shops.safehouse) { const sh = Shops.safehouse; Shops.safehouse = function () { const r = sh.apply(this, arguments); try { Realty.decorateSafehouse(); } catch (e) { } return r; }; }
  // keep tier perks in sync after a save loads
  let lastKey = ''; setInterval(() => { try { const k = (Player.props || []).join(','); if (k !== lastKey) { lastKey = k; Realty.applyTier(); } } catch (e) { } }, 1500);
})();

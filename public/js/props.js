'use strict';
/* ================= Properties: buy them, then store vehicles in them ================= */
const PROPERTIES = [
  { id: 'lockup', name: 'Dockside Lockup', area: 'Harbourside', price: 25000, cap: 2, bi: 10, bj: 13, side: 'S' },
  { id: 'bungalow', name: 'Palm Flats Bungalow', area: 'Palm Flats', price: 90000, cap: 3, bi: 7, bj: 10, side: 'N' },
  { id: 'westbrook', name: 'Westbrook Garage Loft', area: 'Westbrook', price: 160000, cap: 5, bi: 3, bj: 9, side: 'E' },
  { id: 'eastshore', name: 'Eastshore Townhouse', area: 'Eastshore', price: 320000, cap: 6, bi: 12, bj: 8, side: 'W' },
  { id: 'villa', name: 'Halcyon Heights Villa', area: 'Halcyon Heights', price: 650000, cap: 10, bi: 4, bj: 2, side: 'S' },
  { id: 'penthouse', name: 'Grand Blvd Penthouse', area: 'Downtown', price: 1200000, cap: 20, bi: 8, bj: 5, side: 'E' }
];
const PROP = {}; PROPERTIES.forEach(p => PROP[p.id] = p);
const Props = {
  init() {
    for (const p of PROPERTIES) {
      const s = World.sidewalkPoint(p.bi, p.bj, p.side); Object.assign(p, { x: s.x, z: s.z, h: s.h, ox: s.ox, oz: s.oz });
      p.marker = Markers.add(s.x, s.z, 0x9ccc65, { r: 1.1, h: 1.0, arrow: false, blip: false });
      const T = THREE, g = new T.Group(); g.position.set(s.x - s.oz * 2.2, World.groundY(s.x, s.z), s.z + s.ox * 2.2); g.rotation.y = s.h;
      const post = new T.Mesh(UNIT_BOX, lam('#3a3a3a')); post.scale.set(0.08, 1.6, 0.08); post.position.y = 0.8; g.add(post);
      p.canvas = document.createElement('canvas'); p.canvas.width = 256; p.canvas.height = 128; p.tex = new T.CanvasTexture(p.canvas);
      const board = new T.Mesh(new T.PlaneGeometry(1.3, 0.65), new T.MeshBasicMaterial({ map: p.tex, side: T.DoubleSide })); board.position.set(0, 1.85, 0.05); g.add(board);
      G.scene.add(g); this.drawSign(p);
    }
  },
  owned(id) { return Player.props.includes(id); },
  carsIn(id) { return Player.ownedCars.filter(c => c.prop === id); },
  free(id) { return PROP[id].cap - this.carsIn(id).length; },
  firstFree() { for (const id of Player.props) if (this.free(id) > 0) return id; return null; },
  drawSign(p) {
    if (!p.canvas) return;
    const g = p.canvas.getContext('2d'), own = this.owned(p.id);
    g.fillStyle = own ? '#14321e' : '#f4f1e8'; g.fillRect(0, 0, 256, 128); g.strokeStyle = own ? '#9ccc65' : '#b03a2e'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
    g.fillStyle = own ? '#9ccc65' : '#b03a2e'; g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center'; g.fillText(own ? 'OWNED' : 'FOR SALE', 128, 46);
    g.fillStyle = own ? '#e8f5e9' : '#222'; g.font = 'bold 17px sans-serif'; g.fillText(p.name, 128, 76); g.font = '16px sans-serif'; g.fillText(own ? `${p.cap}-car garage` : `${fmtMoney(p.price)} · ${p.cap}-car garage`, 128, 104);
    p.tex.needsUpdate = true;
  },
  refresh() { PROPERTIES.forEach(p => this.drawSign(p)); },
  near(x, z, r) { for (const p of PROPERTIES) if (dist2(p.x, p.z, x, z) < r * r) return p; return null; },
  curbNear(x, z) { for (const p of PROPERTIES) { const cx = p.x + p.ox * 7.5, cz = p.z + p.oz * 7.5; if (dist2(cx, cz, x, z) < 11 * 11) return p; } return null; },
  buy(p) {
    if (this.owned(p.id)) return;
    if (Player.cash < p.price) return HUD.toast('You need ' + fmtMoney(p.price) + ' to buy ' + p.name + '.');
    Player.addCash(-p.price); Player.props.push(p.id); this.drawSign(p); Sound.pass();
    HUD.banner('PROPERTY PURCHASED', p.name + ' · ' + p.cap + '-car garage', '#9ccc65'); Save.save('property', true);
  },
  store(p, car) {
    if (!this.owned(p.id)) return HUD.toast('You don\'t own ' + p.name + '.');
    if (car.def.noBuy && !car.def.event && !Admin.unlocked) return HUD.toast('Emergency and military vehicles can\'t be stored.');
    const existing = Player.ownedCars.find(o => o.id === car.def.id && o.color === car.color && o.prop === p.id);
    if (!existing) { if (this.free(p.id) <= 0) return HUD.toast(p.name + ' is full (' + p.cap + ' cars).'); const other = Player.ownedCars.find(o => o.id === car.def.id && o.color === car.color && o.out); if (other) { other.prop = p.id; other.out = false; } else Player.ownedCars.push({ id: car.def.id, color: car.color, prop: p.id }); }
    else existing.out = false;
    Player.exitCar(true); car.remove(); HUD.toast('Stored in ' + p.name + '.'); Save.save('garage', true);
  },
  open(p) {
    if (!this.owned(p.id)) {
      HUD.modal(p.name, `<p>${p.area} · <b>${p.cap}-car garage</b></p><p class="muted">Store and collect your vehicles here. Drive a car to the curb out front and press E to park it inside.</p><div class="row"><button id="propBuy" ${Player.cash < p.price ? 'disabled' : ''}>Buy for ${fmtMoney(p.price)}</button></div><div class="muted">You have ${fmtMoney(Player.cash)}.</div>`);
      $('propBuy').onclick = () => { this.buy(p); HUD.closeModal(); };
      return;
    }
    const rows = this.carsIn(p.id).map(o => { const i = Player.ownedCars.indexOf(o); return `<div class="item"><div class="iname">${CAR[o.id].name}<div class="isub">${CAR[o.id].cls}${o.out ? ' · currently out' : ''}</div></div><div class="istat"><span class="swatch" style="background:#${o.color.toString(16).padStart(6, '0')}"></span></div><button data-g="${i}" ${o.out ? 'disabled' : ''}>Drive it out</button><button data-s="${i}" class="ghost">Sell ${fmtMoney(Math.floor(CAR[o.id].price * 0.4))}</button></div>`; }).join('');
    HUD.modal(p.name, `<div class="shopcash">${p.area} · ${this.carsIn(p.id).length}/${p.cap} spaces used</div><div class="shoplist">${rows || '<div class="muted">Empty. Drive a car to the curb out front and press E to store it.</div>'}</div>`);
    $('modalBody').querySelectorAll('button[data-g]').forEach(b => b.onclick = () => { const o = Player.ownedCars[+b.dataset.g]; HUD.closeModal(); const c = Shops.deliver(o.id, o.color, p); o.out = true; c.ownedEntry = o; });
    $('modalBody').querySelectorAll('button[data-s]').forEach(b => b.onclick = () => { const i = +b.dataset.s, o = Player.ownedCars[i]; Player.ownedCars.splice(i, 1); Player.addCash(Math.floor(CAR[o.id].price * 0.4)); this.open(p); Save.dirty = true; });
  },
  blips() { return PROPERTIES.map(p => ({ x: p.x, z: p.z, color: this.owned(p.id) ? '#9ccc65' : '#8a8f99', label: '⌂', size: 6 })); }
};

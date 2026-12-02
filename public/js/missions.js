'use strict';
/* ================= Missions — work from Russel ================= */
const MISSION_COUNT = 13;
const R_PASS = ['Lekker. Brother Amen will be pleased.', 'Sharp work. I\'ll mention you in my next call with Amen.', 'Lekker, boet. Proper lekker.', 'Ja, that\'s how it\'s done. My AI predicted it, but still — well played.', 'Sharp sharp. You\'re a natural, my friend.', 'Eish, you make an old man proud.'];
const isBowtieFriday = () => new Date().getDay() === 5;
const AMEN_MENTIONS = [
  'My old teacher, Brother Amen, used to say: a straight bow tie means a straight heart. He also said chips are a sometimes food. He was wrong about that one.',
  'Brother Amen phoned again. He worries. I told him you\'re a good egg.',
  'Amen taught me everything I know. Except crime. That I picked up myself.',
  'If you ever see a big bright light after a job, don\'t panic. That\'s just Amen checking in.',
  'Brother Amen took a vow of silence once. Lasted four hours. Family record.',
  'Amen says I should pay you more. I say Amen should mind his own business. Lovingly.',
  'Brother Amen — my teacher, back in his monk days — blessed this lounge in 1994. The chips machine too.'
];
const R_AMBIENT = [...AMEN_MENTIONS, 
  'Hello gass! Pull up a chair. Not that one — that one\'s for paying customers.',
  'Thirty years I\'ve tied this bow tie by hand. Clip-ons are for amateurs and Capetonians.',
  'My AI does the bookkeeping now. Never sleeps, never steals. Unlike my last three accountants.',
  'I asked the AI to write me a poem about bow ties. It was rubbish. Still, it tried, shame.',
  'Victor Plume once wore a clip-on to a wedding. The bride\'s mother still talks about it.',
  'Plume wants to put a marble car park where my lounge is. Marble. In a car park.',
  'Back in Joburg we didn\'t have AI. We had Uncle Kobus. Same results, more shouting.',
  'Bowtie Friday, my friend. Every Friday. Wear one and I pay extra — that\'s not a joke, that\'s policy.',
  'You look like you need work. Or a sandwich. I only provide one of those.',
  'The AI says the harbour master is getting nervous. Good. Nervous men make mistakes.',
  'Ja-nee. It\'s quiet tonight. I don\'t trust quiet.'
];
const R_FAIL = ['Eish. That was a proper mess, boet. Try again just now.', 'Tsk. Straighten your collar and go again.', 'Shame, man. Even my AI didn\'t see that coming — and it sees everything.'];

function curbPoint(bi, bj, side) { const p = World.sidewalkPoint(bi, bj, side); return { x: p.x + p.ox * 3.6, z: p.z + p.oz * 3.6, h: p.ox ? 0 : Math.PI / 2 }; }
function intersectionPoint(i, j) { return { x: nodeC(i), z: nodeC(j) }; }
function farBlock(x, z, minD, maxD, filter) {
  for (let k = 0; k < 60; k++) { const b = pick(World.blocks); if (filter && !filter(b)) continue; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; const d = Math.hypot(cx - x, cz - z); if (d >= minD && d <= maxD) return b; }
  return World.blocks[0];
}

/* ---- mission templates ---- */
function jobSteal(o) {
  return {
    kind: 'steal', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after,
    start(M) {
      const b = o.block || farBlock(G.player.x, G.player.z, 250, 620, b => b.zone !== 'park');
      const p = curbPoint(b.bi, b.bj, o.side || pick(['N', 'S', 'E', 'W']));
      this.car = M.car(o.carId, p.x, p.z, p.h, o.color); this.car.parked = true;
      M.blip(this.car, '#f1c40f', '', 7); M.obj(`Steal the <b>${this.car.def.name}</b>.`);
      this.dest = o.dest ? o.dest() : curbPoint(World.locs.lounge.bi, World.locs.lounge.bj, 'S'); this.stage = 0;
    },
    update(M) {
      const c = this.car, P = G.player;
      if (c.exploded || c.removed) return M.fail('The car was destroyed.');
      if (c.hp < c.maxHp * (o.minHp || 0.25)) return M.fail('The car is too damaged to sell.');
      if (this.stage === 0 && P.inCar === c) {
        this.stage = 1; M.clearBlips(); this.mk = M.marker(this.dest.x, this.dest.z, 0xf1c40f, { r: 4 }); M.blip(this.mk, '#f1c40f', '', 7);
        M.obj(`Deliver the ${c.def.name} to <b>${o.destName || 'The Velvet Bow'}</b>. Keep it in one piece.`);
        if (o.heat) { Wanted.crime('mission', o.heat); HUD.subtitle('Russel (text)', 'Eish, the owner called the cops. How rude.', 4); }
      } else if (this.stage === 1 && P.inCar !== c) { M.obj(`Get back in the <b>${c.def.name}</b>.`); this.stage = 2; M.clearBlips(); M.blip(c, '#f1c40f', '', 7); }
      else if (this.stage === 2 && P.inCar === c) { this.stage = 1; M.clearBlips(); M.blip(this.mk, '#f1c40f', '', 7); M.obj(`Deliver the ${c.def.name} to <b>${o.destName || 'The Velvet Bow'}</b>.`); }
      if (this.stage === 1 && Markers.inside(this.mk, c.x, c.z) && c.speed < 3) {
        if (Wanted.level) { M.obj('Lose the police before dropping it off.'); return; }
        Player.exitCar(true); c.mission = false; c.parked = true; setTimeout(() => c.remove(), 4000); M.complete();
      }
    }
  };
}
function jobCrew(o) {
  return {
    kind: 'crew', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, gift: o.gift, after: o.after, final: o.final, actEnd: o.actEnd,
    start(M) {
      const b = o.block ? World.block(o.block[0], o.block[1]) : farBlock(G.player.x, G.player.z, 220, 480);
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; this.c = { x: cx, z: cz };
      const crew = o.crew || ['bat', 'pistol', 'pistol', 'smg']; this.peds = [];
      crew.forEach((w, i) => { const a = i / crew.length * TAU; const r = 4 + Math.random() * 5; const p = M.ped({ type: 'gang', look: GANG_LOOK(), weapon: w, x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, hostile: true, state: 'guard', aggroR: 32, acc: 0.3, hp: 110 }); p.h = a + Math.PI; this.peds.push(p); });
      this.area = M.marker(cx, cz, 0xe74c3c, { r: 3, arrow: true }); M.blip(this.area, '#e74c3c', '', 8);
      M.obj(`Go to the <b>${o.gang || 'crew'}</b> hangout.`); this.stage = 0;
    },
    update(M) {
      const P = G.player; const d = Math.hypot(P.x - this.c.x, P.z - this.c.z);
      if (this.stage === 0 && (d < 55 || this.peds.some(p => !p.alive || p.state === 'attack'))) {
        this.stage = 1; Markers.remove(this.area); M.clearBlips(); this.peds.forEach(p => M.blip(p, '#e74c3c', '', 5));
        M.obj(`Take out the <b>${o.gang || 'crew'}</b>.`); this.peds.forEach(p => { if (d < 40) p.state = 'attack'; });
      }
      if (this.stage === 1 && this.peds.every(p => !p.alive)) {
        this.stage = 2; M.clearBlips(); this.item = M.pickup('item', this.c.x, this.c.z, 0, { label: o.item || 'the ledger', color: '#c0a060' }); M.blip(this.item, '#f1c40f', '', 6);
        M.obj(`Grab <b>${o.item || 'the ledger'}</b>.`);
      }
      if (this.stage === 3) { const R = o.returnTo ? o.returnTo() : G.russel; if (dist2(P.x, P.z, R.x, R.z) < (o.returnTo ? 30 : 9) && !P.inCar) { if (Wanted.level) M.obj('Lose the police first — Russel does not do house calls with company.'); else M.complete(); } }
    },
    on(evt, p) { if (evt === 'itemPicked' && p === this.item && this.stage === 2) { this.stage = 3; Missions.clearBlips(); if (o.returnTo) Missions.blip(o.returnTo(), '#a64dff', '♫', 7); else Missions.blip(G.russel, '#e8b04a', 'R', 7); Missions.obj(`Bring ${o.item || 'the ledger'} to <b>${o.returnName || 'Russel'}</b>.`); } }
  };
}
function jobCourier(o) {
  return {
    kind: 'courier', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after,
    start(M) {
      const L = World.locs.lounge; const p = curbPoint(L.bi, L.bj, 'S');
      this.van = M.car(o.carId || 'courier', p.x, p.z, p.h, o.color); this.van.parked = true;
      M.blip(this.van, '#f1c40f', '', 7); M.obj(`Get in the <b>${this.van.def.name}</b>.`);
      let i = nodeOf(p.x), j = nodeOf(p.z); this.route = [];
      for (let k = 0; k < o.stops; k++) { let ni, nj, t = 0; do { ni = clamp(i + randi(-4, 4), 0, CITY.NX); nj = clamp(j + randi(-4, 4), 0, CITY.N); t++; } while ((Math.abs(ni - i) + Math.abs(nj - j) < 3) && t < 30); this.route.push(intersectionPoint(ni, nj)); i = ni; j = nj; }
      this.stage = 0; this.k = 0;
    },
    next(M) { Markers.remove(this.mk); M.clearBlips(); const q = this.route[this.k]; this.mk = M.marker(q.x, q.z, 0xf1c40f, { r: 5 }); M.blip(this.mk, '#f1c40f', String(this.k + 1), 7); M.obj(`Drop the parcel at stop <b>${this.k + 1} / ${this.route.length}</b>.`); },
    update(M) {
      const v = this.van, P = G.player;
      if (v.exploded || v.removed) return M.fail('The parcel went up in smoke.');
      if (this.stage === 0 && P.inCar === v) { this.stage = 1; M.timeLeft = o.time; this.next(M); }
      else if (this.stage === 1) {
        if (P.inCar !== v) { M.obj(`Get back in the <b>${v.def.name}</b>.`); return; }
        if (Markers.inside(this.mk, v.x, v.z)) { Sound.cash(); M.timeLeft += o.bonus || 0; this.k++; if (this.k >= this.route.length) { Markers.remove(this.mk); v.mission = false; M.complete(); } else this.next(M); }
        else M.obj(`Drop the parcel at stop <b>${this.k + 1} / ${this.route.length}</b>.`);
      }
    }
  };
}
function jobChase(o) {
  return {
    kind: 'chase', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after, final: o.final, actEnd: o.actEnd,
    start(M) {
      let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(G.player.x, G.player.z, 220, 330);
      s = s || World.randomLane(0, 0, 50, 300);
      this.car = M.car(o.carId || 'kestrel', s.x, s.z, s.h, o.color); new AIDriver(this.car, 'traffic', s.i, s.j, s.di, s.dj); this.car.driver = 'npc'; this.car.driverLook = randomLook();
      this.car.maxHp *= 1.4; this.car.hp = this.car.maxHp;
      M.blip(this.car, '#e74c3c', '', 7); M.obj(`Find <b>${o.target}</b>'s ${this.car.def.name}.`); this.stage = 0; this.farT = 0; this.ped = null;
    },
    update(M, dt) {
      const P = G.player, c = this.car;
      const tx = this.ped ? this.ped.x : c.x, tz = this.ped ? this.ped.z : c.z; const d = Math.hypot(P.x - tx, P.z - tz);
      if (this.stage === 0 && d < 85) { this.stage = 1; if (c.ai) { c.ai.mode = 'flee'; c.ai.cruise = o.speed || 29; c.ai.panicT = 1e9; } M.obj(`Take out <b>${o.target}</b>.`); HUD.subtitle(o.target, pick(['He\'s onto me!', 'Not today!', 'Russel sent you? Of course he did.']), 3); }
      if (this.stage === 1) { if (d > 450) { this.farT += dt; if (this.farT > 4) return M.fail(o.target + ' got away.'); } else this.farT = 0; }
      if (this.ped && !this.ped.alive) return M.complete();
    },
    on(evt, a, b) {
      if ((evt === 'carExploded' || evt === 'driverKilled') && a === this.car && !this.ped) Missions.complete();
      if (evt === 'carjack' && a === this.car) { this.ped = b; if (b) { b.type = 'gang'; b.hostile = true; b.weapon = WPN.pistol; setHeldWeapon(b.H, b.weapon); b.state = 'attack'; b.mission = true; Missions.clearBlips(); Missions.blip(b, '#e74c3c', '', 6); } }
      if (evt === 'pedKilled' && a === this.ped) Missions.complete();
    }
  };
}
function jobHeat(o) {
  return {
    kind: 'heat', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after,
    start(M) { this.stage = 0; M.obj(`Get a <b>${o.stars}-star</b> wanted level. (Officers and police cars will do nicely.)`); },
    update(M) {
      if (this.stage === 0 && Wanted.level >= o.stars) { this.stage = 1; M.obj('Now <b>lose the police</b>. Break line of sight and lie low.'); HUD.subtitle('Russel (text)', 'Ja, very loud! Now be a ghost, boet.', 4); }
      if (this.stage === 1 && Wanted.level === 0) M.complete();
    }
  };
}
function jobHeist(o) {
  return {
    kind: 'heist', title: o.title, intro: o.intro, reward: o.reward, passLine: o.pass, after: o.after,
    start(M) {
      let s = null; for (let k = 0; k < 20 && !s; k++) s = World.randomLane(G.player.x, G.player.z, 240, 360);
      this.van = M.car('vault', s.x, s.z, s.h); new AIDriver(this.van, 'traffic', s.i, s.j, s.di, s.dj); this.van.ai.cruise = 9; this.van.driver = 'npc'; this.van.driverLook = COP_LOOK();
      M.blip(this.van, '#e74c3c', '$', 8); M.obj('Intercept the <b>Brinkley Vault</b> armoured truck.'); this.stage = 0; this.stopT = 0; this.guards = []; this.bags = [];
    },
    stopVan(M) {
      if (this.stage !== 0) return; this.stage = 1; const v = this.van;
      if (v.ai) { v.ai.dead = true; v.ai = null; } v.driver = null; v.parked = true;
      const ch = Math.cos(v.h), sh = Math.sin(v.h);
      for (let k = 0; k < 3; k++) { const s = k % 2 ? 1 : -1; const g = M.ped({ type: 'guard', look: Object.assign(COP_LOOK(), { topColor: '#4b5a3a', hatColor: '#2d3a24' }), weapon: k === 2 ? 'shotgun' : 'ar', x: v.x + ch * s * 2.2 - sh * (k - 1) * 2, z: v.z - sh * s * 2.2 - ch * (k - 1) * 2, hostile: true, state: 'attack', acc: 0.3, hp: 140 }); g.armor = 60; this.guards.push(g); }
      Wanted.crime('mission', 2); M.clearBlips(); this.guards.forEach(g => M.blip(g, '#e74c3c', '', 5)); M.obj('Deal with the <b>guards</b>.');
    },
    update(M, dt) {
      const v = this.van, P = G.player;
      if (this.stage === 0) {
        const d = Math.hypot(P.x - v.x, P.z - v.z);
        if (d < 30 && v.speed < 1.5) this.stopT += dt; else this.stopT = Math.max(0, this.stopT - dt);
        if (v.hp < v.maxHp * 0.7 || this.stopT > 2.5 || v.exploded) this.stopVan(M);
      }
      if (this.stage === 1 && this.guards.every(g => !g.alive)) {
        this.stage = 2; M.clearBlips(); const bx = v.x - Math.sin(v.h) * (v.def.L / 2 + 2.6), bz = v.z - Math.cos(v.h) * (v.def.L / 2 + 2.6), rx = Math.cos(v.h), rz = -Math.sin(v.h);
        for (let k = 0; k < 3; k++) { const q = World.collideCircle(bx + rx * (k - 1) * 1.8, bz + rz * (k - 1) * 1.8, 0.7, 0); const b = M.pickup('item', q.x, q.z, 0, { label: 'a cash bag', color: '#2ecc71' }); this.bags.push(b); M.blip(b, '#2ecc71', '$', 5); }
        M.obj('Grab the <b>cash bags</b> (0/3).'); HUD.subtitle('Russel (text)', 'Doors are open — fill your pockets, my friend!', 4);
      }
      if (this.stage === 3) {
        const S = World.locs.safehouse; if (!this.mk) { this.mk = M.marker(S.x, S.z, 0x2ecc71, { r: 3 }); }
        if (Wanted.level) { M.obj('<b>Lose the police</b>, then take the cash to your <b>safehouse</b>.'); }
        else { M.obj('Take the cash to your <b>safehouse</b>.'); }
        if (!this.mkBlip) { this.mkBlip = M.blip(this.mk, '#2ecc71', 'H', 7); }
        const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
        if (!Wanted.level && dist2(px, pz, S.x, S.z) < 36) M.complete();
      }
    },
    on(evt, p) {
      if (evt === 'itemPicked' && this.bags.includes(p)) {
        p._got = true; const got = this.bags.filter(b => b._got || !Pickups.list.includes(b)).length;   // the bag being picked is still in the list at this moment Missions.obj(`Grab the <b>cash bags</b> (${got}/3).`);
        if (got >= 3) { this.stage = 3; Missions.clearBlips(); Wanted.crime('mission', 3); }
      }
    }
  };
}

const STORY = [
  () => jobSteal({ title: 'First Impressions', reward: 2000, carId: 'vortex', color: 0xff2d2d, block: { bi: 3, bj: 3 }, side: 'S', heat: 1, minHp: 0.35,
    intro: ['Right. Here\'s the situation. Victor Plume — property developer, expensive hair, no taste — bought the building under my lounge and tripled the rent.', 'His nephew drives a Marrano Vortex GT he can\'t park. My AI says it covers two months\' rent. Bring it to the curb outside.', 'Try not to scratch it. The nephew has done enough of that already.'],
    pass: 'Two months\' rent, sorted. Plume is going to be furious. I intend to enjoy that.', after: ['Victor Plume', 'Someone took my nephew\'s car. When I find out who, they\'ll wear a clip-on for the rest of their life. — V. Plume'] }),
  () => jobCrew({ title: 'Clip-On Collections', reward: 3500, gift: ['smg', 120], gang: 'Clip-On', item: 'Russel\'s ledger', block: [4, 10], crew: ['bat', 'pistol', 'pistol', 'smg', 'pistol'],
    intro: ['Plume has hired muscle. They call themselves the Clip-Ons. Matching tracksuits, clip-on bow ties. An insult to the craft.', 'They broke into my office and took my ledger. And my good chip clip. I want both back.', 'They hang about the little park in Westbrook. Take this SMG. Diplomacy has been attempted.'],
    pass: 'The ledger — and yes, the chip clip. You\'re a professional.', after: ['Victor Plume', 'My Clip-Ons say they were "heavily outnumbered". By one person. I\'m reviewing their contracts. — V.P.'] }),
  () => jobCourier({ title: 'Snack Logistics', reward: 2500, stops: 6, time: 150, bonus: 4,
    intro: ['Plume\'s people have scared off my suppliers and the lounge is completely out of Krunchies. This is a crisis.', 'Six stops, two and a half minutes: chips for my regulars, invitations for Bowtie Friday. The AI planned the route, so if you\'re late, that\'s on you.'],
    pass: 'Every regular fed and invited. Morale is restored. Mine especially.' }),
  () => jobChase({ title: 'Loose Lips', reward: 4000, target: 'Dmitri', carId: 'kestrel', color: 0xf5f5f5,
    intro: ['Plume keeps knowing my plans before I\'ve made them. The AI traced the leak to Dmitri at the harbour office.', 'He\'s on his way to meet Plume right now in a white Aldine Kestrel. Make sure that meeting doesn\'t happen.'],
    pass: 'No more leaks. Shame — Dmitri always brought biscuits to poker night.', after: ['Victor Plume', 'Dmitri isn\'t answering. Neither is his car. I find this rude. — V.P.'] }),
  () => jobHeat({ title: 'Noise Complaint', reward: 3000, stars: 3,
    intro: ['A crate of vintage silk bow ties comes through the docks tonight, and Plume has paid the police to search anything with my name on it.', 'So I need every officer in Port Halcyon very busy somewhere else. Three stars. Then vanish.'],
    pass: 'The crate came through untouched. Forty-two silk bow ties. I may need a moment.', after: ['Victor Plume', 'I paid the police a small fortune to watch Russel tonight. Apparently they were "busy". — V.P.'] }),
  () => jobSteal({ title: 'Plume\'s Pride', reward: 6000, carId: 'apex', color: 0xff8800, block: { bi: 5, bj: 3 }, side: 'S', heat: 2, minHp: 0.5,
    intro: ['Plume loves exactly one thing: his Corsi Apex. Bright orange, parked outside his house in Northgate like a trophy.', 'Take it. Not to sell — to talk. A man negotiates very differently when his favourite car is in somebody else\'s garage.'],
    pass: 'He\'s called three times. Twice to threaten me, once to ask whether it\'s being garaged indoors. It is. I\'m not a monster.', after: ['Victor Plume', 'Return my Apex and we can forget this ever happened. Also, it takes premium fuel only. — V.P.'] }),
  () => jobHeist({ title: 'The Bow Tie Job', reward: 15000,
    intro: ['Plume buys the whole waterfront on Monday. The money crosses town today in a Brinkley Vault armoured truck.', 'Stop the truck, deal with the guards, take the bags, lose the police and get it all to your safehouse.', 'No money, no waterfront. I\'m wearing my lucky bow tie. The AI gives us sixty-two percent. I\'ve worked with worse.'],
    pass: 'Plume\'s waterfront money is sitting in your safehouse. He has to come to us now.', after: ['Victor Plume', 'That was MY money. I had plans for that money. Mostly marble. — V.P.'] }),
  () => jobCrew({ title: 'Clip-On Showdown', reward: 25000, gang: 'Clip-On', item: 'the waterfront deed', block: [9, 5], crew: ['ar', 'ar', 'smg', 'shotgun', 'pistol', 'ak', 'smg', 'ar'], actEnd: true, after: ['Unknown number', 'Enjoy the waterfront while it lasts. My cousins send their regards. — D. & D. Clasp'],
    intro: ['Plume has holed up downtown with every Clip-On he could still afford. He has the deed to the waterfront — my lounge included.', 'Go in, get the deed, come home. I\'d come with you, but this jacket is tweed, and tweed does not agree with gunpowder.', 'This is the last one. Let\'s finish it properly.'],
    pass: 'The deed is ours. Plume is on the first ferry out with his nephew and one sad clip-on. The Velvet Bow stays open — and Bowtie Friday is now every Friday, forever. Thank you, my friend.' }),
  // ---------- ACT II: The Clasp Twins ----------
  () => jobChase({ title: 'Return Ticket', reward: 18000, target: 'Dorian Clasp', carId: 'regent', color: 0x3b1f2b, speed: 30,
    intro: ['Bad news, gass. Plume\'s ferry turned around. Apparently he gets seasick.', 'And he\'s brought family: the Clasp Twins, Dorian and Dexter. His cousins. They wear velvet cravats and they have never once smiled.', 'Dorian is driving round town in a plum-coloured Aldine Regent, "reclaiming" Plume\'s old buildings. Run him off the road. Politely, if possible. It won\'t be possible.'],
    pass: 'One Clasp down. Dexter will be upset. He\'s the sensitive one, apparently.', after: ['Det. Moira Kask', 'This is Detective Moira Kask, Halcyon PD. A plum Regent just went into the harbour. I don\'t know who you are yet. I will. — M.K.'] }),
  () => jobCourier({ title: 'Paper Trail', reward: 14000, stops: 7, time: 170, bonus: 4,
    intro: ['That detective, Kask. She\'s good. Too good. She has a corkboard with red string. My AI saw it through a window.', 'I have some… paperwork. Perfectly legal paperwork that would take a very long time to explain. Seven safe deposit boxes around town. Move it all before her warrant comes through.', 'Brother Amen says honesty is the best policy. Brother Amen has never met a detective with a corkboard.'],
    pass: 'Every box moved. Kask will find seven boxes of recipes for chip seasoning. Let her.', after: ['Det. Moira Kask', 'Seven safe deposit boxes. All full of chip recipes. Very funny. I\'m keeping the salt-and-vinegar one as evidence. — M.K.'] }),
  () => jobCrew({ title: 'Velvet Underground', reward: 22000, gang: 'Clasp', item: 'Dexter Clasp\'s cravat ledger', block: [14, 9], crew: ['shotgun', 'ar', 'ar', 'smg', 'ak', 'shotgun', 'ar', 'smg', 'ak', 'rpg'], gift: ['ak', 180],
    intro: ['Dexter Clasp runs a cravat warehouse in Ironside Docks. Ten men, crates of velvet, and a ledger showing every bribe Plume ever paid.', 'Get that ledger and we can hand the lot to Detective Kask. Let the law do the rest. I\'ve always wanted to say that.', 'Take this rifle. The twins don\'t do half measures, so neither do we.'],
    pass: 'The ledger! Every bribe, every backhander, every overpriced marble bathroom. Kask is going to frame this. Possibly literally.', after: ['Victor Plume', 'You took the LEDGER? Do you know how long it took to hand-letter that? I\'m leaving. Tonight. In my new car. Don\'t follow me. — V.P.'] }),
  () => jobChase({ title: 'The Final Fitting', reward: 40000, target: 'Victor Plume', carId: 'hyperion', color: 0x6a0dad, speed: 38,
    intro: ['Plume is running. He bought a Vespera Hyperion with the last of his money — purple, naturally — and he\'s heading for the airport.', 'Kask has the ledger, but she needs Plume himself. Stop that car before he reaches Halcyon International.', 'This is it, gass. The last fitting. Make it a tight one.'],
    pass: 'Plume crawled out of the wreck and ran into the hangars at the airport, shouting about a "Couture Suit". I don\'t like the sound of that, gass.', after: ['Victor Plume', 'You think you\'ve won? I have one fitting left. Come to the hangars. Come alone. Wear something nice. — V.P.'] }),
  () => jobBoss({ title: 'Plume\'s Last Stand', reward: 100000, final: true,
    intro: ['This is it. Plume\'s locked himself in at the airport hangars with the Clasp boys and something he calls the Couture Suit.', 'Bulletproof velvet, gass. Four hundred thread count. Even my AI is scared.', 'Brother Amen taught me: when the odds are impossible, you go anyway — and you trust that help will come. Go. I\'ll be praying. With chips.'],
    pass: 'You did it! Plume is in a cell, the Clasp Twins are in the cell next door, and Brother Amen came down from the heavens for you. FOR YOU, gass. My old teacher hasn\'t done that since 1994. Port Halcyon is free.' })
];
function oddJob() {
  const n = Missions.oddDone, scale = 1 + Math.min(n, 20) * 0.08;
  const t = pick(['steal', 'steal', 'crew', 'courier', 'chase']);
  const tip = pick(['Try not to get blood on the upholstery, ja?', 'Discretion, boet. It\'s the whole point.', 'The AI says this one\'s easy. The AI has never been shot at.', 'And if it\'s Friday — bow tie. You know the rules.']);
  if (t === 'steal') { const id = pick(['bruiser', 'zenith', 'roadster', 'ranger', 'vortex', 'hauler']); return jobSteal({ title: 'Odd Job: Acquisition', reward: Math.round((1500 + CAR[id].price * 0.03) * scale), carId: id, heat: Math.random() < 0.5 ? 1 : 0, intro: [`A client is pining for a ${CAR[id].name}. My AI found one — it\'s on your map. Bring it to the curb outside.`, tip], pass: pick(R_PASS) }); }
  if (t === 'crew') return jobCrew({ title: 'Odd Job: Collections', reward: Math.round(2500 * scale), gang: pick(['Clip-On remnant', 'Dockside', 'Ironmonger']), item: 'the cash box', crew: Array.from({ length: Math.min(4 + Math.floor(n / 3), 8) }, () => pick(['pistol', 'pistol', 'smg', 'bat', 'shotgun', n > 6 ? 'ak' : 'pistol'])), intro: ['Some okes just refuse to settle their accounts. Pay them a visit and bring back what they owe.', tip], pass: pick(R_PASS) });
  if (t === 'courier') return jobCourier({ title: 'Odd Job: Express', reward: Math.round(1800 * scale), stops: 5 + Math.min(Math.floor(n / 4), 4), time: 110 + Math.min(Math.floor(n / 4), 4) * 20, bonus: 5, carId: pick(['courier', 'brio', 'bruiser']), intro: ['Deliveries. Quick ones. Off you go, now-now.', tip], pass: pick(R_PASS) });
  return jobChase({ title: 'Odd Job: Loose Ends', reward: Math.round(3000 * scale), target: pick(['Arlo', 'Benedetta', 'Gus', 'Priya', 'Teodor']), carId: pick(['kestrel', 'vortex', 'ranger', 'bruiser']), speed: 26 + Math.min(n, 10), intro: ['Someone\'s been talking. Someone\'s about to stop. Find their car and tidy up, boet.', tip], pass: pick(R_PASS) });
}

const Missions = {
  storyIdx: 0, oddDone: 0, active: null, timeLeft: null, _blips: [], _markers: [], _peds: [], _cars: [], _picks: [],
  init() {
    ['itemPicked', 'carExploded', 'driverKilled', 'pedKilled', 'carjack', 'enterCar', 'exitCar', 'wantedLost'].forEach(e => Bus.on(e, (...a) => { if (this.active && this.active.on) this.active.on(e, ...a); }));
    Bus.on('invulnHit', (p) => { if (p.type !== 'russel') return; p.scoldT = 2.2; p.fleeT = 0;
      if (!this._lastOw || G.t - this._lastOw > 2.5) { this._lastOw = G.t; HUD.subtitle('Russel', 'Pour behaviour!', 2.5); Sound.tone(196, 0.18, 0.06, 'triangle'); } });
  },
  /* ctx helpers */
  obj(t) { HUD.objective(t); },
  blip(o, color, label, size) { const b = { o, color, label, size }; this._blips.push(b); return b; },
  clearBlips() { this._blips = []; },
  blips() { const out = []; for (const b of this._blips) { const o = b.o; if (!o || o.removed || o.alive === false) continue; if (o.m && !Pickups.list.includes(o)) continue; out.push({ x: o.x, z: o.z, color: b.color, label: b.label, size: b.size }); } if (!this.active) { /* Russel already shown as a location */ } return out; },
  marker(x, z, color, opts) { const m = Markers.add(x, z, color, opts); this._markers.push(m); return m; },
  ped(o) { const p = Peds.add(new Ped(Object.assign({ mission: true }, o))); this._peds.push(p); return p; },
  car(id, x, z, h, color) { const near = Vehicles.nearest(x, z, 5, c => c.driver !== 'player' && !c.owned && !c.remote); if (near) near.remove(); const c = Vehicles.add(new Car(id, x, z, h, color)); c.mission = true; this._cars.push(c); return c; },
  pickup(kind, x, z, val, opts) { const p = Pickups.spawn(kind, x, z, val, Object.assign({ tag: 'mission' }, opts)); this._picks.push(p); return p; },
  next() { return this.storyIdx < STORY.length ? STORY[this.storyIdx]() : (typeof Phonk !== 'undefined' && Phonk.done() && !Phonk.warDone) ? WAR_JOB() : oddJob(); },
  greeting() { return Math.random() < 0.5 ? 'Hello gass!' : 'Good day lads!'; },
  /* talk in person, or remotely by phone (J). Always opens with a greeting. */
  talk(phone) {
    if (this.dialogOpen || (typeof Scene !== 'undefined' && Scene.active)) return;
    const R = G.russel, onBreak = !this.active && G.t < (this.cooldownUntil || 0);
    let lines, def = null, header, accept = false;
    if (this.active) { header = 'On the job · ' + this.active.title; lines = [this.greeting(), this.hintText(true) || 'You\'re doing fine, boet. Follow the objective at the bottom of your screen.'];
      if (phone) lines.push('If it\'s gone pear-shaped you can bail — but you won\'t get paid.'); }
    else if (onBreak) { header = 'Russel is on his break'; lines = [this.greeting(), 'Yay! Chips.', 'I\'m on my break, boet. Give me ' + Math.ceil(this.cooldownUntil - G.t) + ' seconds and I\'ll have something lined up.']; R.chipsT = Math.max(R.chipsT || 0, 25); }
    else { def = this.next(); accept = true; lines = [this.greeting(), ...def.intro]; if (Math.random() < 0.3) lines.splice(1, 0, pick(AMEN_MENTIONS));
      const bow = Player.look && Player.look.extra >= 2;
      if (isBowtieFriday()) lines.splice(1, 0, bow ? 'Happy Bowtie Friday! Look at you, all dressed up. Today the job pays twenty-five percent extra — I\'m a man of my word.' : 'It\'s Bowtie Friday, boet, and you\'re not wearing one. Shame. Pop into Threadline and sort yourself out — bow ties pay extra today.');
      header = (this.storyIdx < STORY.length ? `Story ${this.storyIdx + 1}/${STORY.length} · ` : '') + def.title + ' · Pays ' + fmtMoney(def.reward); }
    this.dialogOpen = true; G.paused = true; HUD.modalOpen = true; if (document.pointerLockElement) document.exitPointerLock();
    if (!phone) { const fx = Math.sin(R.h), fz = Math.cos(R.h); G.camera.position.set(R.x + fx * 2.4 + fz * 0.8, R.y + 1.75, R.z + fz * 2.4 - fx * 0.8); G.camera.lookAt(R.x, R.y + 1.6, R.z); }
    else Sound.tone(880, 0.12, 0.08, 'triangle');
    let i = 0; const box = $('dialog');
    const show = () => {
      const last = i >= lines.length - 1;
      const btns = !last ? '<button id="dNext">Continue (E)</button>' : accept ? '<button id="dAccept">Accept job (E)</button><button id="dDecline" class="ghost">Not now (Esc)</button>' : (this.active && phone ? '<button id="dDecline">Hang up (E)</button><button id="dAbandon" class="ghost">Abandon job</button>' : '<button id="dDecline">' + (phone ? 'Hang up' : 'Cheers') + ' (E)</button>');
      box.innerHTML = `<div class="who">RUSSEL <span class="tie">⋈</span>${phone ? ' <span class="phone">☎ on the phone</span>' : ''}</div><div class="dmission">${esc(header)}</div><div class="dline">${esc(lines[i])}</div><div class="dbtn">${btns}</div>`;
      box.style.display = 'block';
      if ($('dNext')) $('dNext').onclick = () => { i++; show(); };
      if ($('dAccept')) $('dAccept').onclick = () => finish(true);
      if ($('dDecline')) $('dDecline').onclick = () => finish(false);
      if ($('dAbandon')) $('dAbandon').onclick = () => { finish(false); this.fail('You walked away from the job.'); };
    };
    const key = (e) => { if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (i >= lines.length - 1) finish(accept); else { i++; show(); } } else if (e.code === 'Escape') finish(false); };
    const finish = (yes) => { removeEventListener('keydown', key, true); box.style.display = 'none'; HUD.modalOpen = false; G.paused = false; this.dialogOpen = false; lockPointer();
      if (yes && def) { const sk = this.storyIdx < STORY.length && typeof STORY_SCENES !== 'undefined' ? STORY_SCENES[this.storyIdx] : null; if (sk) Scene.story(sk, () => { if (!this.active) this.start(def); }); else this.start(def); } else if (accept) HUD.subtitle('Russel', 'No stress, boet. Call me on J when you\'re ready.', 3); };
    addEventListener('keydown', key, true); show();
  },
  /* mentoring: Russel radios advice as the job progresses */
  radio(text, dur = 5) { if (!text) return; this._lastRadio = G.t; HUD.subtitle(this.active && this.active.phonk ? (this.active.speaker || 'Cody') + ' (phonk link)' : 'Russel (radio)', text, dur); },
  hintText(now) {
    const m = this.active; if (!m) return null; const k = m.kind, st = m.stage;
    if (m.hints) { const row = m.hints[Math.min(st || 0, m.hints.length - 1)]; return row ? row[0] : null; }
    const H = {
      steal: [['The car is the yellow dot on your map. Walk up and press F — if it\'s locked you\'ll put an elbow through the window.'], ['Lekker! Now drive it to the curb outside the Velvet Bow, nice and gentle. Every dent comes out of the price.'], ['Get back in the car, boet. It won\'t deliver itself.']],
      crew: [['Their hangout is the red marker. Lead & Leather sells body armour if you want some — trust me, you want some.'], ['Hold right mouse to lock on to the closest one, then fire. Use walls and cars for cover.'], ['That\'s all of them. The ledger is the yellow box — just walk over it.'], ['Bring it back to me. I\'m the gold R on the map, or just drive close.']],
      courier: [['The van is right out front. Press F to get in.'], ['Follow the yellow markers — drive through each one. Use Space to handbrake around corners.']],
      chase: [['Find his car — the red dot. Grab something fast off the street first; press F next to any car.'], ['He\'s running! Ram him off the road or shoot the car until it smokes. Hold right mouse to lock on.']],
      heat: [['Three stars, boet. Kill a couple of cops or ram their cars — then keep going until the third star shows.'], ['Now vanish. Break line of sight, get off the main roads, keep moving. When the stars stop flashing, they\'ve lost you.']],
      heist: [['The armoured truck is the $ on your map. Block it with a car or shoot it until it stops.'], ['Guards are armoured — go for headshots and use the truck for cover.'], ['Grab all three cash bags behind the truck.'], ['Now lose the police, then get to your safehouse — the green H.']]
    }[k];
    if (!H) return null; const row = H[Math.min(st || 0, H.length - 1)]; return row ? row[0] : null;
  },
  mentorTick(dt) {
    const m = this.active; if (!m) { this._ms = null; return; }
    const key = m.kind + ':' + (m.stage || 0);
    if (key !== this._ms) { this._ms = key; this._stuck = 0; setTimeout(() => { if (this.active === m && (m.kind + ':' + (m.stage || 0)) === key) this.radio(this.hintText(), 6); }, 1200); return; }
    this._stuck += dt; if (this._stuck > 55) { this._stuck = 0; this.radio('Still with me? ' + (this.hintText() || ''), 6); }
    const P = G.player; if (m.kind === 'steal' && m.car && m.car.hp < m.car.maxHp * 0.6 && !m._dentWarn) { m._dentWarn = true; this.radio('Easy, boet! Every dent comes out of your pay.', 4); }
    if (Wanted.level >= 2 && !m._copTip && m.kind !== 'heat') { m._copTip = true; this.radio('You\'ve got heat. Break line of sight and get off the main roads until the stars stop flashing.', 5); }
    if (P.hp < 35 && !m._hpTip) { m._hpTip = true; this.radio('You\'re bleeding, boet! Get out of sight — your health recovers a little if you stay out of trouble.', 5); }
  },
  start(def) {
    if (typeof Oddballs !== 'undefined' && Oddballs.active) Oddballs.finish(false, 'You took a job from Russel.');
    if (typeof Heist !== 'undefined' && Heist.live) Heist.end(false, 'You took a job from Russel.');
    this.active = def; this.timeLeft = null; def.start(this);
    if (def.gift) { Player.giveWeapon(def.gift[0], def.gift[1]); HUD.toast('Russel gave you a ' + WPN[def.gift[0]].name); }
    HUD.banner(def.title, def.replay ? 'Replay' + (def.phonk ? ' · Gods of Phonk' : def.war ? ' · The Final Mission' : ' · Russel') : def.war ? 'The Final Mission' : def.phonk ? 'Gods of Phonk · Chapter II' : this.storyIdx < STORY.length ? 'A job for Russel' : 'Odd job', def.phonk ? '#c77dff' : '#f5d78e');
  },
  update(dt) {
    this.mentorTick(dt);
    if (!this._intro && G.mode === 'play' && this.storyIdx === 0 && !this.active) { this._intro = true; [[6, 'Hello gass! Russel here. A man called Victor Plume is trying to take my lounge, and I could use someone capable. Press J any time to call me.'], [14, 'See the gold R on your mini-map? That\'s my lounge. Walk up and press E, or just call me.'], [24, 'WASD to move, mouse to look, F to get into cars, Tab for your weapon wheel. You\'ll pick it up quick.']].forEach(([t, txt]) => setTimeout(() => { if (!this.active) this.radio(txt, 6); }, t * 1000)); }
    const R = G.russel, P = G.player;
    if (R && P && !this.active && !P.inCar && P.alive) { const d2 = dist2(R.x, R.z, P.x, P.z); this._amb = (this._amb || 0) - dt;
      if (d2 < 64 && this._amb <= 0) { this._amb = rand(14, 22); HUD.subtitle('Russel', !this._greeted ? this.greeting() + (isBowtieFriday() ? ' Happy Bowtie Friday — press E, I\'ve got work.' : ' Press E, I\'ve got work for you.') : pick(R_AMBIENT), 5); this._greeted = true; } }
    if (!this.active) return;
    if (this.timeLeft != null) { this.timeLeft -= dt; HUD.timer(Math.max(0, this.timeLeft)); if (this.timeLeft <= 0) return this.fail('Out of time.'); }
    this.active.update(this, dt);
  },
  complete() {
    const def = this.active; if (!def) return;
    this.active = null; let pay = def.reward;
    if (isBowtieFriday() && Player.look && Player.look.extra >= 2) { const bonus = Math.round(def.reward * 0.25); pay += bonus; setTimeout(() => HUD.toast('Bowtie Friday bonus: +' + fmtMoney(bonus)), 1200); }
    Player.addCash(pay); G.stats.missions++; Activities.bump('jobs'); setTimeout(() => Activities.addXP(this.storyIdx < STORY.length ? 300 : 180, 'job'), 1500);
    const giver = def.phonk ? 'The Gods of Phonk' : 'Russel';
    if (def.replay) { /* replays never move the story on */ } else if (def.war) Phonk.warDone = true; else if (def.phonk) { Phonk.idx++; Phonk.met = true; } else if (this.storyIdx < STORY.length) this.storyIdx++; else this.oddDone++;
    HUD.banner('JOB DONE', giver + ' paid you ' + fmtMoney(pay), def.phonk ? '#c77dff' : '#f1c40f'); Sound.pass();
    if (def.phonk) HUD.subtitle('Rylan', pick(['PHONK.', 'Sheesh.', 'That was clean, bro.']), 2.5); else HUD.subtitle('Russel', 'Nice gaas.', 2.5); setTimeout(() => HUD.toast(giver + ' paid you ' + fmtMoney(pay)), 600);
    this.cooldownUntil = G.t + 45;
    this.cleanup(); Save.save('mission', true);
    const after = () => {   // radio follow-ups run once the cutscene is over
      if (def.phonk) setTimeout(() => HUD.subtitle((def.speaker || 'Rylan') + ' (phonk link)', (def.passLine || 'Clean.') + (Phonk.done() || def.replay ? '' : ' Come find us in Central Park for the next one.'), 7), 800);
      else setTimeout(() => HUD.subtitle('Russel (radio)', (def.passLine || pick(R_PASS)) + ' Call me on J when you want more.', 6), 800);
      if (def.war) { setTimeout(() => HUD.banner('THE END', 'Port Halcyon — and all of phonk — is free.', '#c77dff'), 1500); }
      if (def.phonkFinal) { setTimeout(() => HUD.banner('END OF CHAPTER II', 'The bass is back. The Phonk Council salutes you.', '#c77dff'), 1500); setTimeout(() => HUD.subtitle('Russel (radio)', 'Gass! My windows are shaking and I have never been happier. Bowtie Friday is now Phonk Friday too. Call me on J whenever.', 8), 9500); }
      if (def.after) setTimeout(() => HUD.subtitle(def.after[0] + ' (text)', def.after[1], 7), 7500);
      if (def.actEnd) { setTimeout(() => HUD.subtitle('Russel (radio)', 'Rest up, gass. Something tells me Plume isn\'t finished. Call me on J when you\'re ready.', 7), 9000); }
      if (def.final) { setTimeout(() => HUD.subtitle('Russel (radio)', 'Now. About all these odd jobs piling up… call me on J whenever you like.', 7), 9000); }
    };
    const idx = G.stats.missions - 1;
    setTimeout(() => { if (!def.phonk && !def.war && G.player && G.player.alive && typeof Cutscene !== 'undefined') Cutscene.play({ idx, final: def.final }, () => { if (typeof Scene !== 'undefined' && (def.actEnd || def.final)) Scene.story(def.actEnd ? 'actEnd' : 'finale', after); else after(); }); else after(); }, 2600);
  },
  /* replay any mission you've already reached, from the pause menu */
  replay(set, i) {
    const def = set === 'w' ? WAR_JOB() : (set === 'p' ? PHONK_STORY : STORY)[i](); def.replay = true;
    if (this.active) this.fail('Switched to a replay');
    if (Phonk.dialogOpen || this.dialogOpen) return;
    this.cooldownUntil = 0; this.start(def);
    if (def.intro && def.intro.length) { const l = def.intro[0], who = Array.isArray(l) ? (l[0] === 'C' ? 'Cody' : 'Rylan') : 'Russel', txt = Array.isArray(l) ? l[1] : l; setTimeout(() => HUD.subtitle(who, txt, 6), 1200); }
  },
  fail(reason) {
    const def = this.active; if (!def) return; this.active = null;
    HUD.banner('JOB FAILED', reason, '#e74c3c');
    if (def.phonk) setTimeout(() => HUD.subtitle('Cody (phonk link)', pick(PHONK_FAIL) + ' Come back to the park when you\'re ready.', 5), 2000);
    else setTimeout(() => HUD.subtitle('Russel (radio)', pick(R_FAIL) + ' Call me on J when you\'re ready to go again.', 5), 2000);
    this.cleanup();
  },
  cleanup() {
    if (typeof BossFight !== 'undefined' && BossFight.active) { try { BossFight.cleanup(); } catch (e) { } }
    this._markers.forEach(m => Markers.remove(m)); this._markers = [];
    this._peds.forEach(p => { p.mission = false; if (p.alive && p.type !== 'civ') p.remove(); }); this._peds = [];
    this._cars.forEach(c => { c.mission = false; }); this._cars = [];
    this._picks.forEach(p => Pickups.remove(p)); this._picks = [];
    this._blips = []; this.timeLeft = null; HUD.timer(null); HUD.objective(null); HUD.help(null, 'mission');
  }
};

'use strict';
/* ================= Effects, pickups, combat, wanted, police ================= */
const Effects = {
  systems: {}, tracers: null, tline: [], fireballs: [], decals: [],
  init(scene) {
    const T = THREE;
    const mk = (name, cap, additive) => {
      const g = new T.BufferGeometry();
      const pos = new Float32Array(cap * 3), col = new Float32Array(cap * 3), alpha = new Float32Array(cap), size = new Float32Array(cap);
      for (let i = 0; i < cap; i++) pos[i * 3 + 1] = -999;
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('pcolor', new T.BufferAttribute(col, 3));
      g.setAttribute('alpha', new T.BufferAttribute(alpha, 1)); g.setAttribute('size', new T.BufferAttribute(size, 1));
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: 'attribute float size; attribute float alpha; attribute vec3 pcolor; varying float vA; varying vec3 vC; void main(){ vA=alpha; vC=pcolor; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*(420.0/max(-mv.z,0.1)); gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(vC, vA*(1.0-d*2.0)); }'
      });
      const pts = new T.Points(g, m); pts.frustumCulled = false; scene.add(pts);
      this.systems[name] = { pts, g, pos, col, alpha, size, cap, vel: new Float32Array(cap * 3), life: new Float32Array(cap), max: new Float32Array(cap), base: new Float32Array(cap), grow: new Float32Array(cap), grav: new Float32Array(cap), next: 0, rgb: new Float32Array(cap * 3) };
    };
    mk('spark', 300, true); mk('blood', 200, false); mk('smoke', 400, false); mk('fire', 300, true); mk('casing', 160, false);
    const T2 = THREE;
    const sg = new T2.PlaneGeometry(0.24, 1); sg.rotateX(-Math.PI / 2);
    this.skids = new T2.InstancedMesh(sg, new T2.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 600);
    this.skidT = new Float32Array(600); this.skidI = 0; this.skidM = new T2.Matrix4(); this.skidQ = new T2.Quaternion(); this.skidS = new T2.Vector3(); this.skidP = new T2.Vector3(); this.skidE = new T2.Euler();
    const z0 = new T2.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 600; i++) this.skids.setMatrixAt(i, z0); this.skids.frustumCulled = false; scene.add(this.skids);
    this.holes = []; this.holeI = 0; const hm = new T2.MeshBasicMaterial({ map: Tex.hole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); const hg = new T2.PlaneGeometry(0.11, 0.11);
    for (let i = 0; i < 140; i++) { const m = new T2.Mesh(hg, hm); m.visible = false; scene.add(m); this.holes.push(m); }
    const tg = new T.BufferGeometry(); const tp = new Float32Array(128 * 6), tc = new Float32Array(128 * 6);
    tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('color', new T.BufferAttribute(tc, 3));
    this.tracers = new T.LineSegments(tg, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    this.tracers.frustumCulled = false; scene.add(this.tracers); this.tp = tp; this.tc = tc; this.tlife = new Float32Array(128); this.tnext = 0;
    for (let i = 0; i < 8; i++) { const f = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); f.visible = false; scene.add(f); this.fireballs.push({ m: f, t: 1, r: 1 }); }
    this.flash = new T.PointLight(0xffc070, 0, 14, 2); scene.add(this.flash);
    this.boom = new T.PointLight(0xff8030, 0, 60, 2); scene.add(this.boom);
  },
  emit(name, x, y, z, vx, vy, vz, life, size, r, g, b, grow = 0, grav = 0) {
    const s = this.systems[name]; const i = s.next; s.next = (s.next + 1) % s.cap;
    s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z; s.vel[i * 3] = vx; s.vel[i * 3 + 1] = vy; s.vel[i * 3 + 2] = vz;
    s.life[i] = life; s.max[i] = life; s.base[i] = size; s.grow[i] = grow; s.grav[i] = grav; s.rgb[i * 3] = r; s.rgb[i * 3 + 1] = g; s.rgb[i * 3 + 2] = b;
  },
  glass(x, y, z) { for (let i = 0; i < 22; i++) this.emit('spark', x + rand(-0.6, 0.6), y, z + rand(-0.6, 0.6), rand(-2.5, 2.5), rand(0, 3), rand(-2.5, 2.5), rand(0.4, 0.9), 0.07, 0.75, 0.9, 1, 0, -12); },
  casing(x, y, z, h, shell) { const rx = -Math.cos(h), rz = Math.sin(h); this.emit('casing', x, y, z, rx * rand(1.5, 2.6) + rand(-0.3, 0.3), rand(1.5, 2.8), rz * rand(1.5, 2.6) + rand(-0.3, 0.3), rand(1.5, 2.5), shell ? 0.07 : 0.045, shell ? 0.75 : 0.85, shell ? 0.12 : 0.65, shell ? 0.1 : 0.25, 0, -9.8); },
  skid(x, z, h) {
    const i = this.skidI; this.skidI = (i + 1) % 600; this.skidT[i] = 1;
    this.skidE.set(0, h, 0); this.skidQ.setFromEuler(this.skidE); this.skidP.set(x, World.groundY(x, z) + 0.015, z); this.skidS.set(1, 1, 0.55);
    this.skidM.compose(this.skidP, this.skidQ, this.skidS); this.skids.setMatrixAt(i, this.skidM); this.skids.instanceMatrix.needsUpdate = true;
  },
  hole(x, y, z, nx, ny, nz, parent) {
    const m = this.holes[this.holeI]; this.holeI = (this.holeI + 1) % this.holes.length;
    if (m.parent) m.parent.remove(m); (parent || G.scene).add(m);
    m.position.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012); m.lookAt(m.position.x + nx, m.position.y + ny, m.position.z + nz);
    if (parent) { m.quaternion.setFromUnitVectors(this._zAxis || (this._zAxis = new THREE.Vector3(0, 0, 1)), (this._nv || (this._nv = new THREE.Vector3())).set(nx, ny, nz)); }
    m.rotateZ(Math.random() * TAU); m.visible = true;
  },
  sparks(x, y, z, n = 6) { for (let i = 0; i < n; i++) this.emit('spark', x, y, z, rand(-4, 4), rand(0, 5), rand(-4, 4), rand(0.15, 0.4), 0.12, 1, 0.8, 0.4, 0, -12); },
  blood(x, y, z, dx, dz) { for (let i = 0; i < 10; i++) this.emit('blood', x, y, z, dx * rand(1, 4) + rand(-1.2, 1.2), rand(0, 3), dz * rand(1, 4) + rand(-1.2, 1.2), rand(0.3, 0.7), rand(0.08, 0.18), 0.5, 0.02, 0.02, 0, -9);
    for (let i = 0; i < 2; i++) this.emit('blood', x, y, z, dx * rand(0.3, 1), rand(0.2, 0.8), dz * rand(0.3, 1), rand(0.25, 0.4), 0.35, 0.45, 0.03, 0.03, 1.4, 0);   // mist
    if (typeof Debris !== 'undefined' && Math.random() < 0.35) Debris.splat(x + dx * rand(0.8, 2.2), z + dz * rand(0.8, 2.2), rand(0.18, 0.4)); },
  dust(x, y, z) { for (let i = 0; i < 4; i++) this.emit('smoke', x, y, z, rand(-0.5, 0.5), rand(0.3, 1), rand(-0.5, 0.5), rand(0.4, 0.8), 0.25, 0.6, 0.58, 0.54, 0.6, 0); },
  smoke(x, y, z, shade = 0.5, size = 0.9) { this.emit('smoke', x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2), rand(-0.3, 0.3), rand(1.2, 2.2), rand(-0.3, 0.3), rand(1.5, 2.8), size, shade, shade, shade, 1.0, 0.2); },
  fire(x, y, z) { for (let i = 0; i < 2; i++) this.emit('fire', x + rand(-0.4, 0.4), y, z + rand(-0.4, 0.4), rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3), rand(0.3, 0.6), 0.8, 1, 0.45, 0.1, -0.6, 0); },
  tracer(x1, y1, z1, x2, y2, z2, r = 1, g = 0.85, b = 0.5) {
    const i = this.tnext; this.tnext = (this.tnext + 1) % 128; const k = i * 6;
    this.tp[k] = x1; this.tp[k + 1] = y1; this.tp[k + 2] = z1; this.tp[k + 3] = x2; this.tp[k + 4] = y2; this.tp[k + 5] = z2;
    this.tc[k] = r * 0.3; this.tc[k + 1] = g * 0.3; this.tc[k + 2] = b * 0.3; this.tc[k + 3] = r; this.tc[k + 4] = g; this.tc[k + 5] = b; this.tlife[i] = 0.06;
  },
  bloodPool(x, z) {
    if (!this.pools) { this.pools = []; this.poolI = 0; const T = THREE; const g = new T.CircleGeometry(1, 20); g.rotateX(-Math.PI / 2);
      for (let i = 0; i < 40; i++) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x4a0606, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; G.scene.add(m); this.pools.push({ m, t: 1, s: 1 }); } }
    const p = this.pools[this.poolI++ % this.pools.length]; p.t = 0; p.s = rand(1.0, 1.6); p.m.visible = true; p.m.position.set(x, World.groundY(x, z) + 0.02, z); p.m.scale.set(0.05, 1, 0.05);
  },
  muzzle(x, y, z) { this.flash.position.set(x, y, z); this.flash.intensity = 3; for (let i = 0; i < 3; i++) this.emit('fire', x, y, z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.05, 0.35, 1, 0.75, 0.3); },
  fireball(x, y, z, r) {
    const f = this.fireballs.find(q => q.t >= 1) || this.fireballs[0]; f.t = 0; f.r = r; f.m.position.set(x, y, z); f.m.visible = true;
    this.boom.position.set(x, y + 2, z); this.boom.intensity = 12;
    for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, e = Math.random() * 1.2, s = rand(4, 13); this.emit('fire', x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rand(0.4, 0.9), rand(1.2, 2.4), 1, rand(0.35, 0.6), 0.1, -1.2, -2); }
    for (let i = 0; i < 26; i++) this.emit('smoke', x + rand(-2, 2), y + rand(0, 2), z + rand(-2, 2), rand(-2, 2), rand(1, 5), rand(-2, 2), rand(2.5, 5), rand(1.6, 2.6), 0.18, 0.17, 0.16, 1.6, 0.3);
    this.sparks(x, y, z, 30);
  },
  update(dt) {
    for (const k in this.systems) {
      const s = this.systems[k];
      for (let i = 0; i < s.cap; i++) {
        if (s.life[i] <= 0) { if (s.alpha[i] !== 0) { s.alpha[i] = 0; s.pos[i * 3 + 1] = -999; } continue; }
        s.life[i] -= dt; const t = 1 - s.life[i] / s.max[i];
        s.vel[i * 3 + 1] += s.grav[i] * dt;
        s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt; s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
        if (k !== 'spark') { s.vel[i * 3] *= 0.97; s.vel[i * 3 + 2] *= 0.97; }
        if (s.pos[i * 3 + 1] < 0.05 && k !== 'smoke') { s.pos[i * 3 + 1] = 0.05; s.vel[i * 3 + 1] *= -0.3; s.vel[i * 3] *= 0.5; s.vel[i * 3 + 2] *= 0.5; }
        s.size[i] = Math.max(0.02, s.base[i] * (1 + s.grow[i] * t));
        const fade = k === 'smoke' ? Math.min(t * 6, 1) * (1 - t) * 0.6 : (1 - t);
        s.alpha[i] = fade; const night = k === 'smoke' ? lerp(1, 0.35, G.nightAmt || 0) : 1;
        s.col[i * 3] = s.rgb[i * 3] * night; s.col[i * 3 + 1] = s.rgb[i * 3 + 1] * night; s.col[i * 3 + 2] = s.rgb[i * 3 + 2] * night;
      }
      s.g.attributes.position.needsUpdate = true; s.g.attributes.alpha.needsUpdate = true; s.g.attributes.size.needsUpdate = true; s.g.attributes.pcolor.needsUpdate = true;
    }
    if (this.skids) { let ch = false; for (let i = 0; i < 600; i++) if (this.skidT[i] > 0) { this.skidT[i] -= dt / 40; if (this.skidT[i] <= 0) { this.skids.setMatrixAt(i, this.skidM.makeScale(0, 0, 0)); ch = true; } } if (ch) this.skids.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < 128; i++) if (this.tlife[i] > 0) { this.tlife[i] -= dt; if (this.tlife[i] <= 0) { const k = i * 6; for (let j = 0; j < 6; j++) this.tp[k + j] = 0; } }
    this.tracers.geometry.attributes.position.needsUpdate = true; this.tracers.geometry.attributes.color.needsUpdate = true;
    for (const f of this.fireballs) if (f.t < 1) { f.t += dt * 1.6; const s = f.r * (0.4 + Math.sqrt(f.t) * 0.9); f.m.scale.set(s, s, s); f.m.material.opacity = (1 - f.t) * 0.9; if (f.t >= 1) f.m.visible = false; }
    if (this.pools) for (const p of this.pools) if (p.t < 1) { p.t = Math.min(1, p.t + dt / 6); const s = p.s * Math.sqrt(p.t); p.m.scale.set(s, 1, s * 0.85); }
    this.flash.intensity *= 0.6; this.boom.intensity *= Math.pow(0.04, dt);
  }
};

/* ---------------- Pickups ---------------- */
const Pickups = {
  list: [],
  spawn(kind, x, z, val, opts = {}) {
    const T = THREE; let m;
    if (kind === 'cash') { m = new T.Mesh(UNIT_BOX, lam('#2ecc71')); m.scale.set(0.35, 0.08, 0.2); }
    else if (kind === 'health') { m = new T.Group(); const a = new T.Mesh(UNIT_BOX, lam('#ff3b3b')); a.scale.set(0.5, 0.15, 0.15); const b = new T.Mesh(UNIT_BOX, lam('#ff3b3b')); b.scale.set(0.15, 0.5, 0.15); m.add(a); m.add(b); }
    else if (kind === 'armor') { m = new T.Mesh(UNIT_BOX, lam('#3b7bff')); m.scale.set(0.4, 0.45, 0.15); }
    else if (kind === 'weapon') { m = makeGunMesh(WPN[val]); if (!m.children.length) return; }
    else if (kind === 'item') { m = new T.Mesh(UNIT_BOX, lam(opts.color || '#f1c40f')); m.scale.set(0.5, 0.35, 0.3); }
    const y = World.groundY(x, z) + 0.5; m.position.set(x, y, z); G.scene.add(m);
    const glow = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.05, 16), new T.MeshBasicMaterial({ color: kind === 'cash' ? 0x2ecc71 : kind === 'item' ? 0xf1c40f : 0xffffff, transparent: true, opacity: 0.35 }));
    glow.position.set(x, y - 0.45, z); G.scene.add(glow);
    const p = { kind, x, z, y, val, m, glow, t: 0, life: opts.life || 60, tag: opts.tag, label: opts.label };
    this.list.push(p); return p;
  },
  remove(p) { G.scene.remove(p.m); G.scene.remove(p.glow); const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); },
  update(dt) {
    const P = G.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.t += dt; p.m.rotation.y += dt * 2; p.m.position.y = p.y + Math.sin(p.t * 3) * 0.1;
      if (!p.tag && p.t > p.life) { this.remove(p); continue; }
      if (!P.alive || P.inCar) continue;
      if (dist2(p.x, p.z, P.x, P.z) < (p.tag || p.kind === 'item' ? 5 : 2.6)) {
        if (p.kind === 'cash') { Player.addCash(p.val); }
        else if (p.kind === 'health') { if (P.hp >= 100) continue; P.hp = Math.min(100, P.hp + 40); HUD.toast('+ Health'); }
        else if (p.kind === 'armor') { P.armor = 100; HUD.toast('+ Body armor'); }
        else if (p.kind === 'weapon') { Player.giveWeapon(p.val, WPN[p.val].ammoPack || 1); HUD.toast('Picked up ' + WPN[p.val].name); }
        else if (p.kind === 'item') { HUD.toast('Picked up ' + (p.label || 'item')); Bus.emit('itemPicked', p); }
        Sound.cash(); this.remove(p);
      }
    }
  },
  clearAll() { [...this.list].forEach(p => this.remove(p)); }
};

/* ---------------- Combat ---------------- */
const Combat = {
  projectiles: [],
  // nearest entity along a ray (peds, remote players, cars)
  rayEntities(ox, oy, oz, dx, dy, dz, maxT, ignore) {
    let best = { t: maxT, kind: null, obj: null, head: false };
    const sph = (cx, cy, cz, r) => { const fx = ox - cx, fy = oy - cy, fz = oz - cz; const b = fx * dx + fy * dy + fz * dz, c = fx * fx + fy * fy + fz * fz - r * r; const disc = b * b - c; if (disc < 0) return Infinity; const t = -b - Math.sqrt(disc); return t > 0 ? t : Infinity; };
    const testPerson = (p, kind) => {
      const x = p.x, y = p.y, z = p.z; if (Math.abs(x - ox) > maxT + 2 && Math.abs(z - oz) > maxT + 2) return;
      const th = sph(x, y + 1.68, z, 0.16); if (th < best.t) best = { t: th, kind, obj: p, head: true };
      const t1 = Math.min(sph(x, y + 1.25, z, 0.3), sph(x, y + 0.85, z, 0.27), sph(x, y + 0.4, z, 0.22)); if (t1 < best.t) best = { t: t1, kind, obj: p, head: false };
    };
    for (const p of Peds.list) if (p !== ignore && p.alive && !p.inCar && !p.ragdoll) testPerson(p, 'ped');
    for (const r of Peds.ragdolls) { if (r.ped && r.ped === ignore) continue; if (r.ped && r.ped.alive) { const [x, y, z] = r.pelvis(); const t = sph(x, y, z, 0.45); if (t < best.t) best = { t, kind: 'ped', obj: r.ped, head: false }; } else if (r.dead) { for (const k of [0, 2, 1]) { const t = sph(r.p[k * 3], r.p[k * 3 + 1], r.p[k * 3 + 2], k === 0 ? 0.18 : 0.3); if (t < best.t) best = { t, kind: 'corpse', obj: r, head: false }; } } }
    for (const rp of Net.remotes.values()) if (rp.alive && !rp.inCar && rp !== ignore) testPerson(rp, 'remote');
    const P = G.player; if (ignore !== P && P.alive && !P.inCar && !P.ragdoll) testPerson(P, 'player');
    if (typeof Council !== 'undefined' && Council.targets.length) for (const m of Council.targets) if (m.alive) { const t = sph(m.x, m.y, m.z, m.r); if (t < best.t) best = { t, kind: 'council', obj: m, head: false }; }
    for (const c of Vehicles.list) {
      if (c === ignore || c.removed) continue;
      const rx = ox - c.x, rz = oz - c.z; if (rx * rx + rz * rz > (maxT + 8) * (maxT + 8)) continue;
      const ch = Math.cos(c.h), sh = Math.sin(c.h);
      const lox = rx * ch - rz * sh, loz = rx * sh + rz * ch, loy = oy - c.y;
      const ldx = dx * ch - dz * sh, ldz = dx * sh + dz * ch, ldy = dy;
      if (!c.hitBoxes) { const W2 = c.def.W / 2, L2 = c.def.L / 2, cb = c.cab;
        c.hitBoxes = cb.big ? [{ minX: -W2, maxX: W2, minZ: -L2, maxZ: L2, h: c.def.H }]
          : [{ minX: -W2, maxX: W2, minZ: -L2, maxZ: L2, h: cb.yb + 0.04 }, { minX: -W2 * 0.86, maxX: W2 * 0.86, minZ: cb.gr0, maxZ: cb.gf0, h: cb.open ? cb.yb + 0.4 : c.def.H }]; }
      for (let bi = 0; bi < c.hitBoxes.length; bi++) {
        const t = World.rayBox(c.hitBoxes[bi], lox, loy, loz, ldx, ldy, ldz);
        if (t < best.t && t > 0) best = { t, kind: c.remote ? 'remoteCar' : 'car', obj: c, head: bi === 1 && loy + ldy * t > c.cab.yb + 0.15, n: World._bn };
      }
    }
    return best;
  },
  fire(shooter, w, ox, oy, oz, tx, ty, tz, isPlayer) {
    const n = w.pellets || 1; let any = null;
    const ddx = tx - ox, ddy = ty - oy, ddz = tz - oz, dl = Math.hypot(ddx, ddy, ddz) || 1;
    const spreadMul = isPlayer ? Player.spreadMul() : 1.6;
    for (let k = 0; k < n; k++) {
      const s = w.spread * spreadMul;
      let dx = ddx / dl + rand(-s, s), dy = ddy / dl + rand(-s, s) * 0.7, dz = ddz / dl + rand(-s, s); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const tw = World.raycast(ox, oy, oz, dx, dy, dz, w.range);
      const he = this.rayEntities(ox, oy, oz, dx, dy, dz, Math.min(tw, w.range), isPlayer ? G.player : shooter);
      let t = Math.min(tw, w.range); if (he.obj) t = he.t;
      const hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
      if (k < 3 || Math.random() < 0.3) Effects.tracer(ox, oy, oz, hx, hy, hz);
      const dmg = w.dmg * (isPlayer ? 1 : 0.55);
      if (he.obj) {
        any = he;
        if (he.kind === 'ped') {
          const was = he.obj.alive, close = he.t < 8;
          he.obj.hit(dmg, ox, oz, isPlayer ? 'player' : 'npc', { gun: true, head: he.head, knock: w.cat === 4 ? (close ? 7 : 4) : w.cat === 5 ? 7 : w.cat === 6 ? 3.5 : 2.6, up: w.cat === 5 || (w.cat === 4 && close) ? 2.2 : 1, hit: { x: hx, y: hy, z: hz, dx, dy, dz } });
          if (isPlayer) { const killed = was && !he.obj.alive; HUD.hitmark(killed ? (he.head ? 'head' : 'kill') : 'hit'); Sound.tone(killed ? 900 : 2200, 0.04, 0.06, 'square'); }
        }
        else if (he.kind === 'corpse') { he.obj.asleep = false; he.obj.rest = 0; he.obj.impulse(dx * 11, dy * 6 + 1.8, dz * 11, hx, hy, hz, 0.7); Effects.blood(hx, hy, hz, dx, dz); }
        else if (he.kind === 'remote' && isPlayer) Net.hitRemote(he.obj, dmg * (he.head ? 2.5 : 1), w.id);
        else if (he.kind === 'player') this.damagePlayer(dmg, ox, oz, shooter);
        else if (he.kind === 'council') { if (isPlayer) Council.bulletHit(he.obj, dmg, hx, hy, hz); }
        else if (he.kind === 'car' || he.kind === 'remoteCar') {
          const c = he.obj; Effects.sparks(hx, hy, hz, 4); Sound.impact(hx, hy, hz, 0.8);
          if (k < 2 && he.n) { const ch = Math.cos(c.h), sh = Math.sin(c.h), dx0 = hx - c.x, dz0 = hz - c.z; Effects.hole(dx0 * ch - dz0 * sh, hy - c.y, dx0 * sh + dz0 * ch, he.n[0], he.n[1], he.n[2], c.mesh); }
          if (he.kind === 'car') {
            if (shooter && shooter.boss && !c.exploded && !c.remote) { this.megaBlast(c); continue; }   // the Couture Suit's minigun turns any car into a fireball
            c.damage(dmg * (w.pierceCars ? 1.2 : 0.42), isPlayer ? 'player' : null);
            if (c.popAt && (isPlayer || Math.random() < 0.35)) c.popAt(hx, hy, hz);   // tyres can be shot out
            if (he.head && c.driver === 'npc' && Math.random() < (w.cat === 5 ? 0.8 : 0.22)) this.killDriver(c, isPlayer);
            else if (c.ai && c.ai.mode === 'traffic' && isPlayer) { c.ai.mode = 'flee'; c.ai.cruise = 26; c.ai.panicT = 15; }
            if (c.driver === 'player' && !isPlayer && !c.def.tank && Math.random() < 0.25) this.damagePlayer(dmg * 0.5, ox, oz, shooter);
          } else if (isPlayer) Net.hitRemote(c.remoteOwner, dmg * 0.4, w.id, true);
        }
      } else if (tw < w.range) { Effects.sparks(hx, hy, hz, 3); Effects.dust(hx, hy, hz); if (k < 2) { const n = World.hitN || [0, 1, 0]; Effects.hole(hx, hy, hz, n[0], n[1], n[2]); } }
      if (isPlayer && Admin.boom && (he.obj || tw < w.range) && G.t - Admin.lastBoom > 0.09) { Admin.lastBoom = G.t; this.explode(hx, hy, hz, 4.5, 160, 'player'); }
    }
    Effects.muzzle(ox, oy, oz); Sound.shot(w, ox, oy, oz);
    if (w.cat >= 1 && w.cat <= 6 && w.type === 'gun' && w.id !== 'minigun' || Math.random() < 0.3) Effects.casing(ox, oy - 0.05, oz, shooter && shooter.h || 0, w.cat === 4);
    Peds.alarm(ox, oz, 45);
    if (isPlayer) { Wanted.crime('gunfire', ox, oz); Net.fx({ k: 's', w: w.idx, o: [ox, oy, oz], t: [tx, ty, tz] }); }
    return any;
  },
  killDriver(c, byPlayer) {
    if (c.driver !== 'npc') return;
    c.driver = null; if (c.ai) { c.ai.dead = true; c.ai = null; } c.throttle = 0; c.parked = true; c.driverDead = true; if (c.bust) { c.bust.rotation.z = 0.5; c.bust.position.y -= 0.15; c.bust.position.x += 0.12; }
    if (byPlayer && c.def.body === 'police') Wanted.crime('killCop', c.x, c.z); else if (byPlayer) Wanted.crime('killCiv', c.x, c.z);
    Bus.emit('driverKilled', c, byPlayer ? 'player' : null);
  },
  npcShoot(ped, tx, tz, d) {
    const w = ped.weapon; const P = G.player;
    const ch = Math.cos(ped.h), sh = Math.sin(ped.h);
    const ox = ped.x + sh * 0.5 - ch * 0.25, oy = ped.y + 1.4, oz = ped.z + ch * 0.5 + sh * 0.25;
    let chance = ped.acc * clamp(1.25 - d / 55, 0.12, 1) * (Player.sprinting ? 0.65 : 1) * (P.inCar ? 0.8 : 1) * (P.ragdoll ? 0.5 : 1);
    if (Player.inCover) chance *= 0.4;
    const hit = Math.random() < chance; const ty = (P.inCar ? 1.0 : P.y + 1.2);
    const mx = hit ? tx : tx + rand(-2, 2), my = hit ? ty : ty + rand(-0.5, 1.5), mz = hit ? tz : tz + rand(-2, 2);
    Effects.tracer(ox, oy, oz, mx, my, mz, 1, 0.7, 0.4); Effects.muzzle(ox, oy, oz); Sound.shot(w, ox, oy, oz);
    if (!hit) { Effects.dust(mx, Math.max(0.1, my - 1), mz); return; }
    const pel = w.pellets ? w.pellets * 0.5 : 1;
    if (P.inCar) { P.inCar.damage(w.dmg * pel * 0.8, null); Effects.sparks(mx, my, mz, 3); if (!P.inCar.def.tank && Math.random() < 0.3) this.damagePlayer(w.dmg * pel * 0.35, ox, oz, ped); }
    else this.damagePlayer(w.dmg * pel * 0.45, ox, oz, ped);
  },
  damagePlayer(dmg, sx, sz, src) {
    const P = G.player; if (!P.alive || (G.godMode && !this.pierce)) return;
    if (typeof BossFight !== 'undefined' && (BossFight.guard(dmg) || Cutscene.active)) return;
    if (typeof Council !== 'undefined' && Council.guard(dmg)) return;
    if (typeof PhonkSuit !== 'undefined' && PhonkSuit.on) dmg /= 100;   // Phonk Suit: 100x health (not invincible)
    if (P.armor > 0) { const a = Math.min(P.armor, dmg * 0.75); P.armor -= a; dmg -= a; }
    P.hp -= dmg; P.lastDamage = G.t; HUD.hurt(Math.atan2(sx - P.x, sz - P.z));
    Effects.blood(P.x, P.y + 1.2, P.z, 0, 0);
    if (P.hp <= 0) Player.die(src);
  },
  melee(attacker, w, isPlayer) {
    const ch = Math.cos(attacker.h), sh = Math.sin(attacker.h); let hitAny = false;
    const tryHit = (p, kind) => {
      if (!p.alive || p === attacker || p.inCar) return;
      const dx = p.x - attacker.x, dz = p.z - attacker.z, d = Math.hypot(dx, dz); if (d > w.range || d < 0.01) return;
      if ((dx * sh + dz * ch) / d < 0.45) return;
      hitAny = true;
      if (kind === 'ped') p.hit(w.dmg, attacker.x, attacker.z, isPlayer ? 'player' : 'npc', { knock: w.knock ? 7 : 3 });
      else if (kind === 'remote') Net.hitRemote(p, w.dmg, w.id);
    };
    if (isPlayer) { for (const p of Peds.list) tryHit(p, 'ped'); for (const r of Net.remotes.values()) tryHit(r, 'remote'); }
    Sound.shot({ snd: 'swing' }, attacker.x, 1, attacker.z); if (hitAny) Sound.impact(attacker.x, 1, attacker.z, 1.3);
    if (hitAny && isPlayer) Peds.alarm(attacker.x, attacker.z, 20);
    return hitAny;
  },
  launch(kind, w, ox, oy, oz, vx, vy, vz, owner) {
    const T = THREE; let m;
    if (kind === 'rocket') { m = new T.Mesh(UNIT_BOX, lam('#4b5320')); m.scale.set(0.12, 0.12, 0.6); }
    else { m = new T.Mesh(new T.SphereGeometry(0.08, 8, 6), lam(w.sticky ? '#c0392b' : '#3b5323')); }
    m.position.set(ox, oy, oz); G.scene.add(m);
    this.projectiles.push({ kind, w, x: ox, y: oy, z: oz, vx, vy, vz, m, t: 0, owner, stuck: null, sl: null });
    if (owner === 'player') Net.fx({ k: 'p', kind, w: w.idx, o: [ox, oy, oz], v: [vx, vy, vz] });
  },
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += dt; let boom = false;
      if (p.kind === 'rocket') {
        const sp = Math.hypot(p.vx, p.vy, p.vz); const nx = p.vx / sp, ny = p.vy / sp, nz = p.vz / sp; const step = sp * dt;
        const tw = World.raycast(p.x, p.y, p.z, nx, ny, nz, step + 0.3);
        const he = this.rayEntities(p.x, p.y, p.z, nx, ny, nz, step + 0.3, p.owner === 'player' ? G.player : null);
        if (tw < Infinity || he.obj || p.t > 3) boom = true;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 1.5 * dt;
        p.m.position.set(p.x, p.y, p.z); p.m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
        Effects.smoke(p.x, p.y, p.z, 0.75, 0.6); Effects.emit('fire', p.x, p.y, p.z, 0, 0, 0, 0.08, 0.5, 1, 0.6, 0.2);
      } else {
        if (p.stuck) { if (p.stuck.removed) p.stuck = null; else { const c = p.stuck, ch = Math.cos(c.h), sh = Math.sin(c.h); p.x = c.x + p.sl[0] * ch + p.sl[1] * sh; p.z = c.z - p.sl[0] * sh + p.sl[1] * ch; p.y = c.y + p.sl[2]; } }
        else if (!p.rest) {
          p.vy -= 9.8 * dt; const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
          const gy = World.groundY(nx, nz) + 0.08;
          const res = World.collideCircle(nx, nz, 0.1, ny);
          if (res.hit) { if (p.w.sticky) { p.rest = true; } else { p.vx = res.nx ? -p.vx * 0.4 : p.vx; p.vz = res.nz ? -p.vz * 0.4 : p.vz; } p.x = res.x; p.z = res.z; } else { p.x = nx; p.z = nz; }
          p.y = ny; if (p.y < gy) { p.y = gy; if (p.w.sticky) p.rest = true; p.vy = -p.vy * 0.35; p.vx *= 0.6; p.vz *= 0.6; if (Math.abs(p.vy) < 0.5) p.vy = 0; }
          if (p.w.sticky && !p.rest) for (const c of Vehicles.list) { const [lx, lz] = c.toLocal(p.x, p.z); if (Math.abs(lx) < c.def.W / 2 + 0.1 && Math.abs(lz) < c.def.L / 2 + 0.1 && p.y < c.y + c.def.H + 0.2) { p.stuck = c; p.sl = [lx, lz, p.y - c.y]; break; } }
        }
        p.m.position.set(p.x, p.y, p.z);
        if (!p.w.sticky && p.t > 2.6) boom = true;
        if (p.w.sticky && (p.t > 30 || p.detonate)) boom = true;
      }
      if (boom) { this.explode(p.x, p.y, p.z, p.kind === 'rocket' ? 7.5 : 7, p.w.dmg, p.owner); G.scene.remove(p.m); this.projectiles.splice(i, 1); }
    }
  },
  // a huge, cinematic car explosion: fireball, secondary blasts, a smoke column and body panels everywhere
  megaBlast(c) {
    const x = c.x, z = c.z, y = (c.y || 0) + 0.8, paint = c.color != null ? c.color : 0x888888;
    c.explode(null); c.vy = 13 + Math.random() * 4; c.tiltV = rand(-6, 6); c.w += rand(-4, 4);
    Effects.fireball(x, y + 1, z, 3.2); Debris.burst(x, y, z, 34, [paint, paint, paint, 0x1a1a1a, 0x2b2b2b, 0x9a9a9a, 0xd8d8d8], 22, 0.42);
    Debris.burst(x, y, z, 14, [0x111111, 0x3a3a3a], 14, 0.6); Debris.scorch(x, z, 6.5); G.shake = Math.max(G.shake || 0, 1.6);
    for (let i = 0; i < 14; i++) Effects.smoke(x + rand(-2.5, 2.5), y + rand(0, 4), z + rand(-2.5, 2.5), 0.12, 2.8);
    [[220, 1.6], [520, 1.2], [900, 0.9]].forEach(([ms, k]) => setTimeout(() => { Effects.fireball(x + rand(-2, 2), y + rand(0.5, 2.5), z + rand(-2, 2), 1.6 * k); Sound.explosion(x, y, z); Debris.burst(x, y + 1, z, 8, [paint, 0x1a1a1a, 0x555555], 14, 0.3); for (let i = 0; i < 6; i++) Effects.smoke(x + rand(-2, 2), y + 2 + i, z + rand(-2, 2), 0.1, 3.2); }, ms));
    const col = setInterval(() => { if (!c || c.removed || !G.scene) return clearInterval(col); for (let i = 0; i < 3; i++) Effects.smoke(c.x + rand(-0.8, 0.8), 1.5 + Math.random() * 3, c.z + rand(-0.8, 0.8), 0.08, 3.4); }, 180);   // black smoke column
    setTimeout(() => clearInterval(col), 14000);
  },
  detonateSticky() { let n = 0; for (const p of this.projectiles) if (p.w.sticky && p.owner === 'player') { p.detonate = true; n++; } return n; },
  explode(x, y, z, R, dmg, src, ignoreCar, remote) {
    if (typeof Council !== 'undefined') Council.blast(x, y, z, R, dmg, src);
    if (this.pierce || this.purple) PhonkSuit.purpleBlast(x, y, z, R); else Effects.fireball(x, y, z, R * 0.55); if (!(this.pierce && PhonkSuit._lite)) Sound.explosion(x, y, z);
    if (R > 2) { Debris.burst(x, y, z, Math.round(6 + R * 0.8), [0x2b2b2b, 0x4a4a4a, 0x7a3b12, 0x1a1a1a, 0x8a8a8a], 10 + R, 0.22 + R * 0.02); Debris.scorch(x, z, R * 0.55); for (let i = 0; i < 6; i++) Effects.dust(x + rand(-R, R) * 0.5, 0.3, z + rand(-R, R) * 0.5); }
    const P = G.player; const cd = Math.hypot(G.cam.x - x, G.cam.z - z); G.shake = Math.max(G.shake, clamp(1.8 - cd / 70, 0, 1.5));
    Peds.alarm(x, z, 80);
    for (const c of Vehicles.list) if (c.popTyre && !c.remote && dist2(c.x, c.z, x, z) < R * R * 1.2) for (let i = 0; i < 4; i++) if (Math.random() < 0.5) c.popTyre(i, true);   // blasts shred tyres
    for (const p of Peds.list) {
      if (!p.alive) { if (p.ragdoll) { const d = Math.hypot(p.ragdoll.p[6] - x, p.ragdoll.p[8] - z); if (d < R * 1.5) { const k = (1 - d / (R * 1.5)) * 22; p.ragdoll.impulse((p.ragdoll.p[6] - x) / (d || 1) * k, k * 0.9, (p.ragdoll.p[8] - z) / (d || 1) * k, x, y, z, 0); } } continue; }
      const d = Math.hypot(p.x - x, p.y + 1 - y, p.z - z); if (d > R * 1.4) continue;
      const f = 1 - d / (R * 1.4), k = 9 + f * 18; const nx = (p.x - x) / (d || 1), nz = (p.z - z) / (d || 1);
      if (p.invuln) { p.knockdown(nx * k * 0.5, 3, nz * k * 0.5, 2); continue; }
      const dm = dmg * f * f; if (dm >= p.hp) { p.vx = nx * k; p.vz = nz * k; p.die(src, nx * k, 4 + f * 6, nz * k); } else { p.hit(dm, x, z, src); p.knockdown(nx * k, 4 + f * 4, nz * k, 3); }
    }
    if (P.alive) {
      const pp = P.inCar ? P.inCar : P; const d = Math.hypot(pp.x - x, (pp.y || 0) + 1 - y, pp.z - z);
      if (d < R * 1.4 && !P.inCar && !(this.pierce && src === 'player')) { const f = 1 - d / (R * 1.4); this.damagePlayer(dmg * f * f * 0.75, x, z, src); if (P.alive && (!G.godMode || this.pierce)) P.knockdown((P.x - x) / (d || 1) * 10 * f, 4 * f + 2, (P.z - z) / (d || 1) * 10 * f, 2.5); }
    }
    for (const c of Vehicles.list) {
      if (c === ignoreCar || c.removed || c.remote) continue;
      const d = Math.hypot(c.x - x, c.z - z); if (d > R * 1.8) continue;
      const f = 1 - d / (R * 1.8), nx = (c.x - x) / (d || 1), nz = (c.z - z) / (d || 1);
      const imp = f * 9000 * clamp(6000 / c.mass, 0.6, 3);
      c.vx += nx * imp / c.mass * 2.6; c.vz += nz * imp / c.mass * 2.6; c.vy += f * 9 * clamp(2000 / c.mass, 0.3, 1.6); c.w += rand(-3, 3) * f; c.tiltV += rand(-4, 4) * f;   // cars get flung and spun
      if (d < R * 0.45 && !c.def.tank) c.damage(c.maxHp + 1, src); else c.damage(dmg * f * (c.def.tank ? 2.2 : 6), src);
      if (c.driver === 'player' && !c.def.tank) this.damagePlayer(dmg * f * 0.3, x, z, src);
    }
    if (!remote && src === 'player') Net.fx(this.pierce ? { k: 'b', o: [x, y, z], r: R, d: dmg, pg: 1 } : { k: 'b', o: [x, y, z], r: R, d: dmg });
    if (!remote) Net.boomNearMe(x, y, z, R, dmg, src === 'player');
  },
  clearAll() { this.projectiles.forEach(p => G.scene.remove(p.m)); this.projectiles = []; }
};

/* ---------------- Wanted level & police ---------------- */
const Wanted = {
  level: 0, evadeT: 0, civKills: 0, lastInc: -10, arrestT: 0, lastSeen: { x: 0, z: 0 }, spawnT: 0, flash: false,
  set(l) { const old = this.level; this.level = clamp(l, 0, 5); if (this.heat < this.HEAT[this.level]) this.heat = this.HEAT[this.level]; if (this.level === 5) this.time4 = Math.max(this.time4, 75); if (this.level === 0) { this.heat = 0; this.time4 = 0; this.tipT = 0; } if (this.level > old) { this.evadeT = 0; HUD.flashStars(); } if (this.level === 0 && old > 0) { HUD.toast('You lost the police.'); Bus.emit('wantedLost', old); } Bus.emit('wantedChanged', this.level); },
  copNear(x, z, r) { const r2 = r * r; for (const p of Peds.list) if (p.alive && p.type === 'cop' && dist2(p.x, p.z, x, z) < r2) return true; for (const c of Vehicles.list) if (c.def.body === 'police' && c.ai && dist2(c.x, c.z, x, z) < r2) return true; return false; },
  heat: 0, time4: 0,
  HEAT: [0, 1, 45, 140, 340, 760],          // heat needed for each star
  addHeat(n) {
    this.heat += n; let lvl = this.level;
    while (lvl < 5 && this.heat >= this.HEAT[lvl + 1]) { if (lvl + 1 === 5 && this.time4 < 75) break; lvl++; }
    if (lvl > this.level) this.set(lvl);
  },
  crime(type, x, z) {
    if (G.noWanted) return;
    const seen = this.copNear(x, z, 60);
    if (type !== 'gunfire') { this.lastSeen = { x, z }; this.evadeT = 0; if (type !== 'mission') this.tipT = Math.max(this.tipT || 0, 9); }   // witnesses phone it in: dispatch knows where you are for a while
    if (type === 'gunfire') { if (this.level === 0) { if (this.copNear(x, z, 45)) this.addHeat(1); } else if (seen) this.addHeat(0.25); }
    else if (type === 'killCiv') { this.civKills++; this.addHeat(this.level === 0 ? 1 : (seen ? 6 : 3)); }
    else if (type === 'assaultCop') this.addHeat(this.level === 0 ? 1 : 5);
    else if (type === 'damageCop') this.addHeat(this.level === 0 ? 1 : 2);
    else if (type === 'killCop') { if (this.level < 2 && this.heat < this.HEAT[2]) this.heat = this.HEAT[2] - 1; this.addHeat(this.level >= 4 ? 18 : 14); }
    else if (type === 'carjack') { if (seen) this.addHeat(1); }
    else if (type === 'mission') { const n = clamp(x | 0, 0, 5); if (n > this.level) { this.heat = Math.max(this.heat, this.HEAT[n]); if (n === 5) this.time4 = 75; this.set(n); } }
  },
  arrestNear(dt) { this.arrestT += dt * 2; },
  searchR() { return 55 + this.level * 22; },
  // where the police think you are: you, while they can see you; your last known position while they search
  target() { const P = G.player; if (!this.searching) return { x: P.inCar ? P.inCar.x : P.x, z: P.inCar ? P.inCar.z : P.z }; return this.lastSeen; },
  update(dt) {
    this.arrestT = Math.max(0, this.arrestT - dt);
    const P = G.player;
    if (this.arrestT > 3 && P.alive && !P.inCar) { this.arrestT = 0; Player.busted(); return; }
    let sirens = 0;
    for (const c of Vehicles.list) if (c.ai && c.ai.mode === 'police') { const d = Math.hypot(c.x - P.x, c.z - P.z); sirens = Math.max(sirens, clamp(1 - d / 150, 0, 1)); }
    Sound.setSiren(sirens);
    if (this.level === 4) this.time4 += dt; else if (this.level < 4) this.time4 = 0;
    if (this.level === 0) return;
    const px = P.inCar ? P.inCar.x : P.x, pz = P.inCar ? P.inCar.z : P.z;
    const sight = 50 + this.level * 11; let seen = false;
    for (const p of Peds.list) if (p.alive && p.type === 'cop' && dist2(p.x, p.z, px, pz) < sight * sight && World.losClear(p.x, p.y + 1.6, p.z, px, 1.5, pz)) { seen = true; break; }
    if (!seen) for (const c of Vehicles.list) if (c.ai && c.ai.mode === 'police' && dist2(c.x, c.z, px, pz) < (sight * 0.8) ** 2 && World.losClear(c.x, 1.5, c.z, px, 1.5, pz)) { seen = true; break; }
    if (this.tipT > 0) { this.tipT -= dt; seen = true; }   // the 000 call: cops are sent straight to you
    const outside = Math.hypot(px - this.lastSeen.x, pz - this.lastSeen.z) > this.searchR();
    if (seen) { this.evadeT = 0; this.lastSeen = { x: px, z: pz }; } else this.evadeT += dt * (outside ? 1.65 : 1) * (P.inCar ? 1 : 1.1);
    this.searching = this.evadeT > 1.2;
    const clearT = (this.level === 1 ? 14 : 8) + this.level * 4.8; this.evadeProg = clamp(this.evadeT / clearT, 0, 1);
    if (this.evadeT > clearT) { this.set(0); this.civKills = 0; this.searching = false; HUD.toast('You lost the police.'); return; }
    // dispatch
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 3; if (this.searching) return;   // no reinforcements appear out of nowhere while they're searching
      const cars = Vehicles.list.filter(c => c.ai && c.ai.mode === 'police').length;
      const foot = Peds.list.filter(p => p.alive && p.type === 'cop').length;
      const wantCars = [0, 2, 2, 3, 4, 5][this.level], wantFoot = [0, 2, 4, 6, 8, 10][this.level];
      if (cars < wantCars) { const c = Vehicles.spawnTraffic('police', this.lastSeen); if (c) { c.sirenOn = true; c.ai.mode = 'police'; c.ai.cruise = 27; } }
      if (this.level >= 5) {
        if (!this.armyCalled) { this.armyCalled = true; HUD.banner('MILITARY DEPLOYED', 'The Halcyon Guard is coming for you', '#9ccc65'); Sound.tone(220, 0.6, 0.15, 'sawtooth', 0.6); }
        const mil = Vehicles.list.filter(c => c.isMilitary && !c.exploded).length;
        if (mil < 3) Vehicles.spawnTraffic('military');
      } else this.armyCalled = false;
      if (foot < wantFoot && this.level >= 1 && Math.random() < 0.5) { const s = World.randomSidewalk(px, pz, 70, 110); if (s) Peds.spawnCop(s.x, s.z, Police.weaponFor()); }
      if (this.level >= 5 && Peds.list.filter(p => p.alive && p.soldier).length < 6 && Math.random() < 0.4) { const s = World.randomSidewalk(px, pz, 55, 90); if (s) Police.spawnSoldier(s.x, s.z); }
    }
  },
  clear() { this.set(0); this.evadeT = 0; this.civKills = 0; this.heat = 0; this.time4 = 0; }
};
const Police = {
  weaponFor() { const l = Wanted.level; return l >= 4 ? pick(['ar', 'ar', 'smg']) : l >= 3 ? pick(['smg', 'shotgun', 'pistol']) : 'pistol'; },
  spawnSoldier(x, z) { const p = Peds.spawnCop(x, z, pick(['ar', 'ar', 'ak', 'lmg']), true); G.scene.remove(p.H.root); p.look = SOLDIER_LOOK(); p.H = makeHuman(p.look); G.scene.add(p.H.root); setHeldWeapon(p.H, p.weapon); p.soldier = true; p.hp = p.maxHp = 170; p.armor = 100; p.acc = 0.5; return p; },
  deploy(car) {
    if (car.isMilitary) {
      const n = car.cops || 3; car.cops = 0; const ch = Math.cos(car.h), sh = Math.sin(car.h);
      if (car.ai) { car.ai.dead = true; car.ai = null; } car.parked = true; car.driver = car.def.turret ? 'npc' : null; if (!car.def.turret) car.setBust(null);
      for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1, back = -car.def.L / 2 - 0.8 - (k >> 1) * 0.9; this.spawnSoldier(car.x + ch * s * 0.7 + Math.sin(car.h) * back, car.z - sh * s * 0.7 + Math.cos(car.h) * back); }
      return;
    }
    const n = car.cops || 2; car.cops = 0;
    const ch = Math.cos(car.h), sh = Math.sin(car.h);
    for (let k = 1; k < n; k++) { const x = car.x - ch * (car.def.W / 2 + 0.6), z = car.z + sh * (car.def.W / 2 + 0.6); Peds.spawnCop(x, z, this.weaponFor()); }
    if (car.ai) { car.ai.dead = true; car.ai = null; } car.parked = true; car.sirenOn = true;
    CarSeq.npcExit(car, car.driverLook || COP_LOOK(), 'cop', this.weaponFor(), (p) => { p.state = 'attack'; });
  }
};

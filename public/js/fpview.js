'use strict';
/* ================= First-person pack (add-on) =================
   CARS: a real cockpit (dashboard, binnacle with live speedo + rev needles, glowing centre screen, console and gear
   lever, door cards, A-pillars, mirror), your own arms and hands on a proper steering wheel that turn with it, a hand
   that goes to the gear lever on each shift, and head motion: leaning against cornering G, pushed back under
   acceleration, nodding under braking, road vibration, looking into the turn and a wider view at speed.
   GUNS: rounded arms and hands, weapon sway that lags your aim, walk / sprint bob with a lowered sprint pose, smooth
   aim-down-sights, springy recoil with muzzle climb, a muzzle flash, a full reload motion, raise-on-switch, landing
   dip, strafe tilt and idle breathing. Melee: boxing guard with alternating jabs.
   Wraps existing functions; if anything it needs is missing, the game's originals keep working. */
const FPView = {
  v3: null,
  mat(c, rough) { this._m = this._m || {}; const k = c + '|' + (rough || 0); return this._m[k] || (this._m[k] = new THREE.MeshStandardMaterial({ color: c, roughness: rough == null ? 0.7 : rough, metalness: 0.05 })); },
  // ---------- shared limb pieces ----------
  forearm(sleeve, skin) {   // a group whose local +z points from elbow to wrist; length 1 (scale.z sets the length)
    const T = THREE, g = new T.Group(), s = new T.Mesh(this.cyl || (this.cyl = (() => { const c = new T.CylinderGeometry(0.048, 0.06, 1, 10); c.rotateX(Math.PI / 2); c.translate(0, 0, 0.5); return c; })()), this.mat(sleeve, 0.85));
    g.add(s); const cuff = new T.Mesh(this.cuff || (this.cuff = (() => { const c = new T.CylinderGeometry(0.05, 0.05, 0.04, 10); c.rotateX(Math.PI / 2); return c; })()), this.mat(sleeve, 0.6)); cuff.position.z = 0.98; g.add(cuff); g.userData.sleeve = s; return g;
  },
  hand(skin, grip) {   // palm + four fingers + thumb; grip 0..1 curls the fingers
    const T = THREE, g = new T.Group(), m = this.mat(skin, 0.55), palm = new T.Mesh(new T.BoxGeometry(0.085, 0.035, 0.095), m); g.add(palm);
    const fingers = []; for (let i = 0; i < 4; i++) { const f = new T.Group(); f.position.set(-0.03 + i * 0.02, 0, -0.05); const seg = new T.Mesh(new T.BoxGeometry(0.018, 0.02, 0.07), m); seg.position.z = -0.035; f.add(seg); f.rotation.x = -grip * 1.4; g.add(f); fingers.push(f); }
    const th = new T.Group(); th.position.set(0.045, -0.005, -0.01); const ts = new T.Mesh(new T.BoxGeometry(0.02, 0.022, 0.06), m); ts.position.z = -0.03; th.add(ts); th.rotation.y = -0.6; th.rotation.x = -grip * 0.8; g.add(th);
    g.userData.fingers = fingers; return g;
  },
  colors() { const C = (G.player && G.player.H && G.player.H.C) || {}; return { sleeve: C.sleeve || '#2a3a55', skin: C.skin || '#c99b7a' }; },
  /* =========================== COCKPIT =========================== */
  buildCockpit(car) {
    const T = THREE, g = new T.Group(), d = car.def, c = car.cab || {}, W = d.W || 1.9, H = d.H || 1.4, yb = c.yb != null ? c.yb : H * 0.5, gf0 = c.gf0 != null ? c.gf0 : 0.8;
    const sx = (car.seatLocal && car.seatLocal[0]) || 0.36, sz = (car.seatLocal && car.seatLocal[1]) || 0, big = c.big || (!c.z0 && !c.z1), open = !!c.open;
    const dash = this.mat('#17181b', 0.8), soft = this.mat('#222428', 0.9), trim = this.mat('#3a3d44', 0.35), metal = new T.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.9, roughness: 0.25, envMap: G.envMap || null }), glossB = this.mat('#0b0c0e', 0.2);
    const box = (w, h, l, x, y, z, m, rx = 0, ry = 0, rz = 0) => { const k = new T.Mesh(UNIT_BOX, m); k.scale.set(w, h, l); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); g.add(k); return k; };
    const dz = gf0;                                                                     // front of the dash (towards the screen)
    // dashboard: lower slab + soft top that sweeps towards the windscreen
    box(W * 0.9, 0.24, 0.62, 0, yb + 0.05, dz - 0.3, dash);
    box(W * 0.9, 0.05, 0.5, 0, yb + 0.19, dz - 0.36, soft, -0.12);
    box(W * 0.86, 0.02, 0.06, 0, yb + 0.165, dz - 0.62, trim);                               // a strip of trim along the dash edge
    // instrument binnacle + cluster with two dials
    const bx = sx, bz = dz - 0.5, by = yb + 0.26; box(0.42, 0.05, 0.2, bx, by + 0.08, bz + 0.02, soft, -0.25);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext && cv.getContext('2d');
    if (x) { x.fillStyle = '#050608'; x.fillRect(0, 0, 256, 128); const dial = (cx, lab, max) => { x.strokeStyle = '#3a4250'; x.lineWidth = 3; x.beginPath(); x.arc(cx, 66, 52, Math.PI * 0.75, Math.PI * 2.25); x.stroke();
        for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5; x.strokeStyle = i >= 8 && lab === 'RPM' ? '#ff3b3b' : '#cfe8ff'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 44, 66 + Math.sin(a) * 44); x.lineTo(cx + Math.cos(a) * 52, 66 + Math.sin(a) * 52); x.stroke(); }
        x.fillStyle = '#9fc8ff'; x.font = 'bold 13px Arial'; x.textAlign = 'center'; x.fillText(lab, cx, 100); x.font = '10px Arial'; x.fillText(max, cx, 86); };
      dial(64, 'KM/H', '0-' + (d.vmax ? Math.round(d.vmax * 3.6 / 20) * 20 : 300)); dial(192, 'RPM', 'x1000'); }
    const face = new T.Mesh(new T.PlaneGeometry(0.36, 0.18), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) })); face.position.set(bx, by - 0.005, bz - 0.06); face.rotation.x = -0.35; face.rotation.y = Math.PI; g.add(face);
    const needle = (ox) => { const p = new T.Group(); p.position.set(bx + ox, by - 0.008, bz - 0.064); p.rotation.x = -0.35; p.rotation.y = Math.PI; g.add(p); const n = new T.Mesh(new T.BoxGeometry(0.004, 0.07, 0.003), new T.MeshBasicMaterial({ color: 0xff5a2a })); n.position.y = 0.03; const piv = new T.Group(); piv.add(n); p.add(piv); return piv; };
    const speedN = needle(0.09), revN = needle(-0.09);   // (the face is turned to face the driver, so left/right swap)
    // centre screen + console + gear lever
    const scv = document.createElement('canvas'); scv.width = 128; scv.height = 80; const sx2 = scv.getContext && scv.getContext('2d');
    if (sx2) { const gr = sx2.createLinearGradient(0, 0, 0, 80); gr.addColorStop(0, '#0d2740'); gr.addColorStop(1, '#06121f'); sx2.fillStyle = gr; sx2.fillRect(0, 0, 128, 80); sx2.strokeStyle = '#4fb8ff'; sx2.lineWidth = 2; sx2.beginPath(); for (let i = 0; i <= 12; i++) sx2.lineTo(8 + i * 9.3, 52 - Math.sin(i * 0.9) * 10 - i); sx2.stroke(); sx2.fillStyle = '#9fd8ff'; sx2.font = 'bold 11px Arial'; sx2.fillText('NAV', 8, 16); }
    const scr = new T.Mesh(new T.PlaneGeometry(0.22, 0.14), new T.MeshBasicMaterial({ map: new T.CanvasTexture(scv) })); scr.position.set(0, yb + 0.2, dz - 0.6); scr.rotation.set(-0.3, Math.PI, 0); g.add(scr);
    if (!big) { box(0.24, 0.16, Math.max(0.5, dz - 0.6 - (sz - 0.2)), 0, yb - 0.08, (dz - 0.6 + sz - 0.2) / 2, dash);   // centre console between the seats
      const lever = new T.Group(); lever.position.set(0.0, yb + 0.0, sz - 0.05 + (dz - 0.6 - sz) * 0.35); g.add(lever); const st = new T.Mesh(new T.CylinderGeometry(0.012, 0.016, 0.16, 8), metal); st.position.y = 0.08; lever.add(st);
      const knob = new T.Mesh(new T.SphereGeometry(0.03, 12, 8), glossB); knob.position.y = 0.17; lever.add(knob); g.userData.lever = lever; g.userData.leverKnob = knob; }
    // door cards + window sills, A-pillars, headliner, mirror
    for (const s of [1, -1]) { box(0.06, 0.38, 1.3, s * (W / 2 - 0.07), yb + 0.0, sz + 0.1, soft); box(0.09, 0.04, 1.3, s * (W / 2 - 0.08), yb + 0.2, sz + 0.1, dash); }
    if (!big && !open && c.z1 != null) {
      const zR = c.z1, top = H - 0.08; for (const s of [1, -1]) { const a = new T.Vector3(s * W * 0.43, yb + 0.22, dz - 0.62), b = new T.Vector3(s * W * 0.37, top, zR); const mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b);
        const p = new T.Mesh(UNIT_BOX, dash); p.scale.set(0.07, 0.05, len); p.position.copy(mid); p.lookAt(g.localToWorld ? b : b); g.add(p); }
      box(W * 0.8, 0.03, Math.max(0.6, c.z1 - (c.z0 || 0)), 0, top - 0.02, ((c.z0 || 0) + c.z1) / 2, this.mat('#2b2b30', 0.95));
      const mir = new T.Group(); mir.position.set(0, top - 0.11, zR - 0.08); g.add(mir); const mb = new T.Mesh(UNIT_BOX, dash); mb.scale.set(0.26, 0.075, 0.025); mir.add(mb);
      const mg = new T.Mesh(new T.PlaneGeometry(0.24, 0.062), new T.MeshStandardMaterial({ color: 0x9aa8b8, metalness: 1, roughness: 0.08, envMap: G.envMap || null })); mg.position.z = -0.014; mg.rotation.y = Math.PI; mir.add(mg);
      const stem = new T.Mesh(UNIT_BOX, dash); stem.scale.set(0.02, 0.07, 0.02); stem.position.y = 0.06; mir.add(stem); }
    // passenger seat
    box(0.5, 0.62, 0.12, -sx, yb + 0.2, sz - 0.25, this.mat('#26272c', 0.9)); box(0.5, 0.12, 0.52, -sx, yb - 0.1, sz, this.mat('#26272c', 0.9));
    // steering wheel: column, rim, three spokes and a hub
    const col = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 0.3, 10), dash); col.rotation.x = Math.PI / 2 - 0.35; col.position.set(sx, yb + 0.24, dz - 0.55); g.add(col);
    const sw = new T.Group(); sw.position.set(sx, yb + 0.3, dz - 0.72); sw.rotation.x = -0.35; g.add(sw);
    const R = 0.18, rim = new T.Mesh(new T.TorusGeometry(R, 0.022, 10, 36), this.mat('#151517', 0.6)); sw.add(rim);
    for (const a of [0, Math.PI, -Math.PI / 2]) { const sp = new T.Mesh(UNIT_BOX, trim); sp.scale.set(a === -Math.PI / 2 ? 0.035 : R * 0.95, a === -Math.PI / 2 ? R * 0.95 : 0.035, 0.018); sp.position.set(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0); sw.add(sp); }
    const hub = new T.Mesh(new T.CylinderGeometry(0.06, 0.065, 0.04, 16), this.mat('#202226', 0.4)); hub.rotation.x = Math.PI / 2; sw.add(hub);
    const mark = new T.Mesh(UNIT_BOX, new T.MeshBasicMaterial({ color: 0xffd34a })); mark.scale.set(0.02, 0.03, 0.026); mark.position.set(0, R, 0); sw.add(mark);   // top-centre marker on the rim
    // the driver's arms: hands live on the wheel rim (so they turn with it); forearms are re-aimed every frame
    const cl = this.colors(), hands = [], arms = [];
    for (const s of [1, -1]) { const h = this.hand(cl.skin, 0.85); const a = s > 0 ? -0.25 : Math.PI + 0.25; h.position.set(Math.cos(a) * R, Math.sin(a) * R, -0.025); h.rotation.set(0.4, s * 0.35, s * -0.3); sw.add(h); hands.push(h);
      const fa = this.forearm(cl.sleeve, cl.skin); g.add(fa); arms.push({ fa, s, hand: h }); }
    // windscreen wipers (outside the glass, visible from the seat): pivots at the base of the screen
    const wTop = (!big && c.z1 != null) ? [H - 0.08, c.z1] : [yb + 0.75, dz - 0.5], wd = new T.Vector3(0, wTop[0] - (yb + 0.21), wTop[1] - (dz + 0.0)).normalize(), wipers = [];
    for (const px of [-0.42, 0.2]) { const blade = new T.Mesh(UNIT_BOX, this.mat('#0c0c0d', 0.6)); blade.scale.set(0.6, 0.014, 0.022); g.add(blade); wipers.push({ blade, piv: new T.Vector3(px, yb + 0.21, dz + 0.02), len: 0.6 }); }
    car.swheel = sw; car.interior = g; g.visible = false; car.body.add(g);
    g.userData.ck = { speedN, revN, arms, hands, sx, sz, yb, dz, R, cockpit: true, shift: 0, lastRpm: 0, wipers, wd, wt: 0, sw };
  },
  // per frame while driving in first person
  driveFrame(car, dt) {
    const g = car.interior, ck = g && g.userData.ck; if (!ck) return; const T = THREE;
    const v = car.speed || 0, rpm = (typeof Sound !== 'undefined' && Sound.engine && Sound.engine.rpm) || 900;
    const vmax = (car.def.vmax || 60); ck.speedN.rotation.z = -(0.75 * Math.PI + clamp(v / (vmax * 1.05), 0, 1) * 1.5 * Math.PI) - Math.PI / 2;   // sweep across the dial
    const red = (Sound.engine && Sound.engine.P && Sound.engine.P.red) || 7000; ck.revN.rotation.z = -(0.75 * Math.PI + clamp(rpm / (red * 1.02), 0, 1) * 1.5 * Math.PI) - Math.PI / 2;
    // gear change: the rpm suddenly drops while accelerating -> the right hand flicks to the lever and back
    if (ck.lastRpm && rpm < ck.lastRpm * 0.82 && (car.throttle || 0) > 0.2 && v > 5) ck.shift = 0.45; ck.lastRpm = rpm; ck.shift = Math.max(0, ck.shift - dt);
    const lever = g.userData.lever, knob = g.userData.leverKnob; const sh = ck.shift > 0 ? Math.sin((1 - ck.shift / 0.45) * Math.PI) : 0;
    if (lever) lever.rotation.x = -sh * 0.35;
    // wipers: sweep across the screen while it's raining, otherwise parked at the base
    { const rain = (G.rainAmt != null ? G.rainAmt : (World.weather && World.weather.amt) || 0) > 0.05; ck.wt = rain ? ck.wt + dt * 2 * Math.PI * 0.75 : 0;
      const th = rain ? (1 - Math.cos(ck.wt)) / 2 * 1.45 : 0, X = this._xa || (this._xa = new T.Vector3(1, 0, 0)), dirv = this._dv || (this._dv = new T.Vector3());
      for (const W2 of ck.wipers || []) { dirv.set(Math.cos(th), 0, 0).addScaledVector(ck.wd, Math.sin(th)).normalize(); W2.blade.quaternion.setFromUnitVectors(X, dirv); W2.blade.position.copy(W2.piv).addScaledVector(dirv, W2.len / 2); }
      this.wipePhase = rain ? (1 - Math.cos(ck.wt)) / 2 : 0; }
    // the wheel buzzes with the engine and the road; a hard hit jolts the view
    if (ck.sw) { const buzz = 0.0012 + Math.min(1, v / 50) * 0.0018; ck.sw.position.x = ck.sx + (Math.random() - 0.5) * buzz; ck.sw.position.y = ck.yb + 0.3 + (Math.random() - 0.5) * buzz; }
    if (ck.lastV != null && ck.lastV - v > 5.5) G.shake = Math.max(G.shake || 0, Math.min(1.2, (ck.lastV - v) * 0.09)); ck.lastV = v;
    // forearms: from a shoulder point near the seat to each hand (the right hand goes to the lever when shifting)
    const sxs = car.seatLocal ? car.seatLocal[0] : ck.sx, wp = this._wp || (this._wp = new T.Vector3()), lp = this._lp || (this._lp = new T.Vector3()), dir = this._dir || (this._dir = new T.Vector3()), zf = this._zf || (this._zf = new T.Vector3(0, 0, 1));
    for (const A of ck.arms) {
      const sho = new T.Vector3(sxs + A.s * 0.2, ck.yb + 0.28, ck.sz - 0.02);
      A.hand.getWorldPosition(wp); g.worldToLocal(lp.copy(wp));
      if (A.s < 0 && sh > 0 && knob) { const kp = knob.getWorldPosition(new T.Vector3()); g.worldToLocal(kp); lp.lerp(kp, sh); A.hand.visible = sh < 0.5; if (!A.ghost) { A.ghost = this.hand(this.colors().skin, 0.9); g.add(A.ghost); } A.ghost.visible = sh >= 0.5; A.ghost.position.copy(lp); }
      else { A.hand.visible = true; if (A.ghost) A.ghost.visible = false; }
      dir.copy(lp).sub(sho); const len = dir.length(); A.fa.position.copy(sho); A.fa.quaternion.setFromUnitVectors(zf, dir.normalize()); A.fa.scale.set(1, 1, Math.max(0.1, len - 0.03));
    }
  },
  // camera motion while driving in first person (runs after the game's camera, before the frame is drawn)
  driveCamera(car, dt) {
    const C = G.camera, st = this.cs || (this.cs = { vx: car.vx || 0, vz: car.vz || 0, lat: 0, lon: 0, t: 0, fov: C.fov || 76 }); if (!(st.fov > 20)) st.fov = C.fov || 76; st.t += dt;
    const h = car.h || 0, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    const ax = ((car.vx || 0) - st.vx) / Math.max(dt, 1e-3), az = ((car.vz || 0) - st.vz) / Math.max(dt, 1e-3); st.vx = car.vx || 0; st.vz = car.vz || 0;
    const lat = clamp(ax * rx + az * rz, -25, 25), lon = clamp(ax * fx + az * fz, -30, 30);
    st.lat += (lat - st.lat) * Math.min(1, dt * 4); st.lon += (lon - st.lon) * Math.min(1, dt * 4);
    const v = car.speed || 0, vib = Math.min(1, v / 60) * (car.offroad || World.groundY(car.x, car.z) > 0.2 ? 2.2 : 1);
    // head is thrown outward in a corner, back under acceleration, forward under braking
    C.position.x += rx * -st.lat * 0.0045 + fx * -st.lon * 0.003; C.position.z += rz * -st.lat * 0.0045 + fz * -st.lon * 0.003; C.position.y += (Math.sin(st.t * 37) * 0.0016 + Math.sin(st.t * 61) * 0.001) * vib;
    C.rotateZ(st.lat * 0.0028); C.rotateX(clamp(st.lon * 0.0016, -0.04, 0.04));
    C.rotateY(-(car.steer || 0) * 0.35 * Math.min(1, v / 8));                               // look into the turn
    const fov = 76 + Math.min(14, v * 0.16); st.fov += (fov - st.fov) * Math.min(1, dt * 2); if (Math.abs(C.fov - st.fov) > 0.05) { C.fov = st.fov; C.updateProjectionMatrix(); }
  },
  /* =========================== GUN VIEWMODEL =========================== */
  buildGun(P) {
    const T = THREE; if (!P.vm) { P.vm = new T.Group(); G.camera.add(P.vm); }
    const vm = P.vm; for (let i = (vm.children.length | 0) - 1; i >= 0; i--) vm.remove(vm.children[i]);
    const w = P.w, cl = this.colors(); P.vmId = w.id + JSON.stringify(P.look);
    const rig = new T.Group(); vm.add(rig); const st = { rig, w, gun: null, armR: null, armL: null, muzzle: null };
    const arm = (s, hx, hy, hz, elbow) => { const fa = this.forearm(cl.sleeve, cl.skin), h = this.hand(cl.skin, 0.9); const hp = new T.Vector3(hx, hy, hz), ep = new T.Vector3(...elbow), d = hp.clone().sub(ep);
      fa.position.copy(ep); fa.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d.clone().normalize()); fa.scale.z = d.length(); rig.add(fa); h.position.copy(hp); h.quaternion.copy(fa.quaternion); h.rotateX(-0.3); h.rotateZ(s * 0.5); rig.add(h); return { fa, h, home: hp.clone(), elbow: ep }; };
    if (w.type === 'melee' || w.type === 'throw') {
      st.armR = arm(1, 0.17, -0.2, -0.42, [0.3, -0.45, -0.05]); st.armL = arm(-1, -0.17, -0.22, -0.45, [-0.3, -0.45, -0.05]);
      if (w.id !== 'fists' && typeof makeGunMesh === 'function') { const gm = makeGunMesh(w); gm.position.set(0.19, -0.18, -0.48); gm.rotation.set(w.id === 'bat' ? 2.4 : 1.4, 0, 0); rig.add(gm); st.gun = gm; }
      st.melee = true;
    } else {
      const gm = makeGunMesh(w); gm.rotation.y = Math.PI; gm.position.set(0.17, -0.2, -0.42); rig.add(gm); st.gun = gm;
      let mz = -0.95; try { rig.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(gm), inv = new T.Matrix4().copy(rig.matrixWorld); if (inv.invert) inv.invert(); else inv.getInverse(rig.matrixWorld.clone()); bb.applyMatrix4(inv); if (isFinite(bb.min.z) && bb.min.z < -0.3 && bb.min.z > -2) mz = bb.min.z; } catch (e) { }
      st.armR = arm(1, 0.18, -0.25, -0.33, [0.32, -0.5, 0.05]);
      st.armL = w.cat >= 2 ? arm(-1, 0.06, -0.22, -0.6, [-0.2, -0.5, -0.15]) : arm(-1, 0.12, -0.26, -0.35, [-0.15, -0.52, 0.0]);
      const fl = new T.Sprite(new T.SpriteMaterial({ map: this.flashTex(), color: 0xffd08a, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false }));
      fl.position.set(0.17, -0.19, mz - 0.06); fl.scale.set(0.22, 0.22, 1); fl.visible = false; rig.add(fl); st.muzzle = fl;
    }
    vm.traverse(o => { o.renderOrder = 10; if (o.material && !Array.isArray(o.material)) { o.material = o.material; } });
    P._fv = Object.assign(P._fv || {}, { st, switchT: 0.35 });
  },
  flashTex() { if (this._ft) return this._ft; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext && c.getContext('2d');
    if (x) { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      x.strokeStyle = 'rgba(255,230,160,0.8)'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * 30, 32 + Math.sin(a) * 30); x.stroke(); } }
    return (this._ft = new THREE.CanvasTexture(c)); },
  updateGun(P, dt) {
    const show = G.fp && G.player.alive && !G.player.inCar && !P.scoped && !G.player.ragdoll && G.mode === 'play';
    if (!show) { if (P.vm) P.vm.visible = false; return; }
    if (!P.vm || P.vmId !== P.w.id + JSON.stringify(P.look) || !P._fv || !P._fv.st) this.buildGun(P);
    const F = P._fv, S = F.st, vm = P.vm; vm.visible = true; dt = Math.min(0.05, dt || 0.016);
    const w = P.w, heavy = w.cat >= 2 ? 1.6 : 1, t = (F.t = (F.t || 0) + dt);
    // --- springs ---
    const spring = (k, x, v, target, stiff, damp) => { const a = (target - F[x]) * stiff - F[v] * damp; F[v] = (F[v] || 0) + a * dt; F[x] = (F[x] || 0) + F[v] * dt; };
    ['sx', 'sy', 'svx', 'svy', 'rc', 'rcv', 'land', 'landv'].forEach(k => { if (F[k] == null) F[k] = 0; });
    // sway lags behind your aim
    spring(0, 'sx', 'svx', clamp(-Input.mouse.dx * 0.0011, -0.06, 0.06), 90, 12); spring(0, 'sy', 'svy', clamp(Input.mouse.dy * 0.0009 * (G.invertY ? -1 : 1), -0.05, 0.05), 90, 12);
    // recoil: a fresh shot shows up as the game's kick value jumping
    if ((P.kick || 0) > (F.lastKick || 0) + 0.05 && w.type === 'gun') { F.rcv += 3.2 * heavy; F.rollKick = (Math.random() - 0.5) * 0.08 * heavy; F.flashT = 0.05; }
    P.kick = Math.max(0, (P.kick || 0) - dt * 9); F.lastKick = P.kick; spring(0, 'rc', 'rcv', 0, 160 / heavy, 16 / Math.sqrt(heavy)); F.rollKick = (F.rollKick || 0) * Math.pow(0.002, dt);
    // landing dip
    const gr = !!P.grounded; if (gr && F.wasAir) F.landv -= 1.2; F.wasAir = !gr; spring(0, 'land', 'landv', 0, 120, 14);
    // states, smoothed
    const sm = (k, target, rate) => { F[k] = (F[k] || 0) + (target - (F[k] || 0)) * Math.min(1, dt * rate); return F[k]; };
    const aim = sm('aim', P.aiming ? 1 : 0, 12), spr = sm('spr', P.sprinting && !P.aiming ? 1 : 0, 7);
    const sp = Math.hypot(P.vxm || 0, P.vzm || 0), ph = (G.player.H && G.player.H.phase) || t * 6, mv = clamp(sp / 4, 0, 1.6);
    // reload: dip, roll the gun over, pull the magazine with the support hand
    if ((P.reloadT || 0) > 0) { F.rTot = Math.max(F.rTot || 0, P.reloadT); } else F.rTot = 0;
    const rp = F.rTot ? 1 - P.reloadT / F.rTot : 1, rl = sm('rl', F.rTot ? Math.sin(Math.min(1, rp) * Math.PI) : 0, 14);
    F.switchT = Math.max(0, (F.switchT || 0) - dt); const sw = Math.pow(F.switchT / 0.35, 2);
    // strafe tilt
    const yaw = (typeof Cam !== 'undefined' && Cam.yaw) || 0, vr = (P.vxm || 0) * -Math.cos(yaw) + (P.vzm || 0) * Math.sin(yaw);
    const bobA = (1 - aim * 0.8) * (0.012 + spr * 0.02);
    let x = Math.sin(ph) * bobA * mv + S.rig.position.x * 0, y = -Math.abs(Math.cos(ph)) * bobA * mv, z = 0;
    x += F.sx * (1 - aim * 0.6); y += F.sy * (1 - aim * 0.6); y += Math.sin(t * 1.7) * 0.0025 * (1 - aim * 0.7);   // breathing
    x += aim * -0.17; y += aim * 0.07; z += aim * 0.08;                                  // aim down sights: bring the sights to the centre
    x += spr * 0.06; y += spr * -0.07;                                                   // sprint: gun drops and swings in
    y += rl * -0.11 + F.land * 0.05 - sw * 0.35; z += F.rc * 0.08;
    let rx = F.rc * 0.38 + rl * -0.35 + spr * -0.35 + F.sy * 2, ry = F.sx * -2 + spr * 0.55, rz = F.sx * 3 + vr * -0.012 + rl * 0.7 + spr * 0.35 + (F.rollKick || 0);
    if (S.melee) { const pt = G.player.punchT || 0; if (pt > (F.lastPunch || 0) + 0.05) F.side = -(F.side || 1); F.lastPunch = pt; const jab = Math.sin(clamp(pt, 0, 1) * Math.PI);
      const A = (F.side || 1) > 0 ? S.armR : S.armL, B = (F.side || 1) > 0 ? S.armL : S.armR; if (A) { A.h.position.z = A.home.z - jab * 0.28; A.h.position.x = A.home.x * (1 - jab * 0.7); A.fa.scale.z = Math.max(0.1, A.h.position.clone().sub(A.elbow).length()); A.fa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), A.h.position.clone().sub(A.elbow).normalize()); }
      if (B) { B.h.position.copy(B.home); B.fa.scale.z = B.home.clone().sub(B.elbow).length(); B.fa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.home.clone().sub(B.elbow).normalize()); }
      rx += -jab * 0.1; }
    else if (S.armL && rl > 0.05) { const mag = Math.sin(clamp(rp * 2 - 0.3, 0, 1) * Math.PI); S.armL.h.position.set(S.armL.home.x - mag * 0.05, S.armL.home.y - mag * 0.16, S.armL.home.z + mag * 0.08);
      const d = S.armL.h.position.clone().sub(S.armL.elbow); S.armL.fa.scale.z = d.length(); S.armL.fa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); }
    else if (S.armL && S.armL.h.position.distanceTo(S.armL.home) > 0.001) { S.armL.h.position.copy(S.armL.home); const d = S.armL.home.clone().sub(S.armL.elbow); S.armL.fa.scale.z = d.length(); S.armL.fa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); }
    vm.position.set(x, y, z); vm.rotation.set(rx, ry, rz);
    if (S.muzzle) { F.flashT = Math.max(0, (F.flashT || 0) - dt); S.muzzle.visible = F.flashT > 0; if (S.muzzle.visible) { const s = 0.18 + Math.random() * 0.12; S.muzzle.scale.set(s, s, 1); S.muzzle.material.rotation = Math.random() * 6.28; } }
  },
  /* =========================== hooks =========================== */
  frame(dt) {
    const P = G.player; if (!P || !G.fp || G.mode !== 'play') { this.restoreJetGlass(); try { if (this.rainQ) this.rainQ.visible = false; } catch (e) { } return; }
    const c = P.inCar;
    if (c && P.alive && c.interior && c.interior.userData.ck) {
      try { if (c.def && c.def.jet && Array.isArray(c.glassParts)) { for (const g of c.glassParts) if (g) g.visible = false; this._jetGlass = c; } } catch (e) { }   // see out of the Stratos canopy
      try { this.driveFrame(c, dt); } catch (e) { }
      try { if (!(c.jetSt && c.jetSt.air)) this.driveCamera(c, dt); } catch (e) { }
      try { this.rainOverlay(((G.rainAmt != null ? G.rainAmt : (World.weather && World.weather.amt) || 0) > 0.05) && !(c.cab && c.cab.open), dt); } catch (e) { }
    } else { this.restoreJetGlass(); this.cs = null; try { this.rainOverlay(false, dt); } catch (e) { } }
  },
  rainOverlay(on, dt) {
    const T = THREE; if (!this.rainQ) { if (!on) return; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext && c.getContext('2d');
      if (x) for (let i = 0; i < 260; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 0.8 + Math.random() * 2.6; const gr = x.createRadialGradient(px - r * 0.3, py - r * 0.3, 0, px, py, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(190,210,230,0.25)'); gr.addColorStop(1, 'rgba(120,140,160,0)'); x.fillStyle = gr; x.beginPath(); x.ellipse(px, py, r, r * (1 + Math.random() * 0.6), 0, 0, 7); x.fill();
        if (Math.random() < 0.15) { x.strokeStyle = 'rgba(220,235,255,0.18)'; x.lineWidth = r * 0.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 4, py + 10 + Math.random() * 20); x.stroke(); } }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 1.2);
      this.rainQ = new T.Mesh(new T.PlaneGeometry(0.62, 0.36), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); this.rainQ.position.set(0, 0.02, -0.2); this.rainQ.renderOrder = 20; G.camera.add(this.rainQ); }
    const Q = this.rainQ; this.rainBuild = clamp((this.rainBuild || 0) + dt * (on ? 0.35 : -1) - (this.wipePhase > 0.85 ? dt * 4 : 0), 0, 1);   // drops build up, the wipers clear them
    Q.visible = this.rainBuild > 0.01; Q.material.opacity = this.rainBuild * 0.75; if (Q.material.map) Q.material.map.offset.y -= dt * 0.02;
  },
  restoreJetGlass() { const c = this._jetGlass; if (!c) return; try { for (const g of c.glassParts || []) if (g) g.visible = true; } catch (e) { } this._jetGlass = null; }
};
(function () {
  // cockpit: replace the boxy interior builder for every car
  try { if (typeof Car !== 'undefined' && Car.prototype && Car.prototype.buildInterior) { const orig = Car.prototype.buildInterior;
    Car.prototype.buildInterior = function () { if (this.interior) return; try { if (this.cab && this.body && !(this.def && (this.def.ufo || this.def.glider))) { FPView.buildCockpit(this); return; } } catch (e) { this.interior = null; } return orig.apply(this, arguments); }; } } catch (e) { }
  // guns: smarter viewmodel
  try { if (typeof Player !== 'undefined' && Player.updateViewmodel) { const origU = Player.updateViewmodel;
    Player.updateViewmodel = function (dt) { try { return FPView.updateGun(this, dt); } catch (e) { FPView.broken = true; if (this._fv) this._fv = null; this.vmId = null; Player.updateViewmodel = origU; return origU.apply(this, arguments); } }; } } catch (e) { }
  // per-frame: after the camera has been placed, before rendering
  const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { FPView.frame(Math.min(0.05, raw || 0.016)); } catch (e) { } return r; }; };
  hook();
})();

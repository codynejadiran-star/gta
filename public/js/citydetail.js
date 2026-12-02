'use strict';
/* ================= City detail (add-on): rooftops and facades =================
   Flat empty roofs are what make a city read as "blocks". This scatters believable rooftop clutter over every
   building — HVAC units, water tanks on legs, vent stacks, stair/lift huts, antennas and satellite dishes, roof
   edges — plus wall-mounted AC units on lower floors. Everything is instanced (one draw call per part type),
   placed from a fixed seed so all players see the same skyline. */
const CityDetail = (() => {
  // parts are built from simple boxes / cylinders into a single geometry each
  function geo(fn) { const T = THREE, P = [], N = [], I = [];
    const box = (cx, cy, cz, sx, sy, sz) => { const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
      for (const [n, u, w] of F) { const b = P.length / 3; for (const [su, sw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(cx + (n[0] + u[0] * su + w[0] * sw) * sx / 2, cy + (n[1] + u[1] * su + w[1] * sw) * sy / 2, cz + (n[2] + u[2] * su + w[2] * sw) * sz / 2); N.push(...n); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } };
    const cyl = (cx, cy, cz, r, h, seg = 12, r2 = r) => { const b = P.length / 3; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(cx + c * r, cy - h / 2, cz + s * r, cx + c * r2, cy + h / 2, cz + s * r2); N.push(c, 0, s, c, 0, s); } for (let k = 0; k < seg; k++) { const a = b + k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      for (const [y, rr, d] of [[cy + h / 2, r2, 1], [cy - h / 2, r, -1]]) { const c0 = P.length / 3; P.push(cx, y, cz); N.push(0, d, 0); for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2; P.push(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr); N.push(0, d, 0); } for (let k = 0; k < seg; k++) d > 0 ? I.push(c0, c0 + 2 + k, c0 + 1 + k) : I.push(c0, c0 + 1 + k, c0 + 2 + k); } };
    fn(box, cyl); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); if (g.computeBoundingSphere) g.computeBoundingSphere(); return g; }
  const PARTS = {
    hvac: { m: 0xb9bcc0, g: () => geo((box, cyl) => { box(0, 0.55, 0, 2.2, 1.1, 1.4); box(0, 1.12, 0, 2.25, 0.06, 1.45); cyl(-0.5, 1.2, 0, 0.42, 0.12, 14); cyl(0.5, 1.2, 0, 0.42, 0.12, 14); for (let i = 0; i < 6; i++) box(1.11, 0.25 + i * 0.13, 0, 0.02, 0.05, 1.2); }) },
    fanDark: { m: 0x26282b, g: () => geo((box, cyl) => { cyl(-0.5, 1.27, 0, 0.36, 0.02, 14); cyl(0.5, 1.27, 0, 0.36, 0.02, 14); }) },
    tank: { m: 0x6b5a48, g: () => geo((box, cyl) => { cyl(0, 3.1, 0, 1.25, 2.4, 18); cyl(0, 4.55, 0, 0.05, 0.5, 14, 1.3); for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) box(x, 0.95, z, 0.12, 1.9, 0.12); box(0, 1.92, 0, 2.0, 0.1, 2.0); for (let i = 0; i < 5; i++) cyl(0, 2.1 + i * 0.5, 0, 1.27, 0.05, 18); }) },
    vent: { m: 0x8d9096, g: () => geo((box, cyl) => { cyl(0, 0.6, 0, 0.22, 1.2, 10); cyl(0, 1.28, 0, 0.34, 0.16, 10, 0.1); }) },
    hut: { m: 0xa39c90, g: () => geo((box, cyl) => { box(0, 1.35, 0, 3.2, 2.7, 2.6); box(0, 2.75, 0, 3.4, 0.12, 2.8); box(1.61, 1.0, 0.4, 0.04, 2.0, 0.9); }) },
    hutDoor: { m: 0x3b3f45, g: () => geo((box) => { box(1.63, 1.0, 0.4, 0.03, 1.95, 0.85); }) },
    antenna: { m: 0x4a4d52, g: () => geo((box, cyl) => { cyl(0, 3.5, 0, 0.05, 7, 6); for (let i = 1; i < 5; i++) box(0, i * 1.4, 0, 1.0 - i * 0.15, 0.04, 0.04); box(0, 0.08, 0, 0.6, 0.16, 0.6); }) },
    dish: { m: 0xe2e2de, g: () => geo((box, cyl) => { cyl(0, 0.5, 0, 0.05, 1.0, 6); const b = 1.15; cyl(0, b, 0.12, 0.05, 0.08, 16, 0.6); box(0, b, 0.55, 0.03, 0.03, 0.8); }) },
    wallAC: { m: 0xd5d6d2, g: () => geo((box, cyl) => { box(0, 0, 0.22, 0.75, 0.48, 0.42); box(0, -0.29, 0.22, 0.8, 0.06, 0.5); cyl(0, 0, 0.44, 0.17, 0.02, 12); }) },
    edge: { m: 0x8a8781, g: () => geo((box) => { box(0, 0.35, 0, 1, 0.7, 0.3); box(0, 0.72, 0, 1, 0.06, 0.38); }) }
  };
  function build() {
    const T = THREE; if (!World.builds || !G.scene) return; const r = typeof mulberry32 === 'function' ? mulberry32(91919) : Math.random;
    const list = {}; const put = (k, x, y, z, ry, sx = 1, sy = 1, sz = 1) => (list[k] || (list[k] = [])).push([x, y, z, ry, sx, sy, sz]);
    for (let b of World.builds) {
      // only flat roofs we know the real height of (world.js marks each building with a map colour, mc): roof surface = collider h + lift, usable area scaled by k
      const RT = CityDetail.ROOFS[b && b.mc]; if (!b || b.circle || !RT || !(b.h >= 9)) continue;
      if (RT.twinCheck && World.builds.some(o => o.mc === '#a7a7a7' && o.minX <= b.minX + 0.5 && o.maxX >= b.maxX - 0.5 && o.minZ <= b.minZ + 0.5 && o.maxZ >= b.maxZ - 0.5)) continue;   // twin-tower tops are tiny
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, w = (b.maxX - b.minX) * RT.k, d = (b.maxZ - b.minZ) * RT.k; if (w < 6 || d < 6 || w > 120 || d > 120) continue;
      const top = b.h + RT.lift; b = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h: b.h, mc: b.mc, wallK: RT.k === 1 };
      const y = top + 0.02, inner = (m) => [b.minX + m + r() * (w - 2 * m), b.minZ + m + r() * (d - 2 * m)], area = w * d, rot = () => (r() < 0.5 ? 0 : Math.PI / 2);
      // roof edge / parapet on mid-size buildings (the tall towers already have cornices)
      if (CityDetail.ROOFS[b.mc].edge && b.h < 40 && r() < 0.7) { for (const [x0, z0, x1, z1] of [[b.minX, b.minZ, b.maxX, b.minZ], [b.minX, b.maxZ, b.maxX, b.maxZ], [b.minX, b.minZ, b.minX, b.maxZ], [b.maxX, b.minZ, b.maxX, b.maxZ]]) { const len = Math.hypot(x1 - x0, z1 - z0); put('edge', (x0 + x1) / 2, y, (z0 + z1) / 2, x0 === x1 ? Math.PI / 2 : 0, len, 1, 1); } }
      const nH = Math.min(6, Math.floor(area / 160) + (r() < 0.5 ? 1 : 0)); for (let i = 0; i < nH; i++) { const [x, z] = inner(2.2), a = rot(); put('hvac', x, y, z, a); put('fanDark', x, y, z, a); }
      if (r() < 0.55 && area > 120) { const [x, z] = inner(2.5), a = rot(); put('hut', x, y, z, a); put('hutDoor', x, y, z, a); }
      if (b.h < 45 && r() < 0.35 && area > 140) { const [x, z] = inner(2.2); put('tank', x, y, z, r() * 6.28); }
      const nV = Math.floor(r() * 4); for (let i = 0; i < nV; i++) { const [x, z] = inner(1); put('vent', x, y, z, 0, 1, 0.6 + r() * 0.8, 1); }
      if (r() < 0.35) { const [x, z] = inner(1.5); put('antenna', x, y, z, r() * 6.28, 1, b.h > 40 ? 1.8 : 1, 1); }
      if (r() < 0.4) { const [x, z] = inner(1.5); put('dish', x, y, z, r() * 6.28); }
      // wall AC units on the lower floors of smaller buildings
      if (b.wallK && b.h < 30 && r() < 0.6) { const floors = Math.min(6, Math.floor(b.h / 3.2)); for (let f = 1; f < floors; f++) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { if (r() > 0.28) continue; const along = nx ? d : w, t = (r() - 0.5) * (along - 2);
          const x = nx ? (nx > 0 ? b.maxX : b.minX) : cx + t, z = nz ? (nz > 0 ? b.maxZ : b.minZ) : cz + t; put('wallAC', x, f * 3.2 + 1.2, z, Math.atan2(nx, nz)); } }
    }
    // split into 160 m tiles so whole tiles are frustum-culled and far ones hidden (a few thousand parts, but only the near ones drawn)
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(); CityDetail.meshes = []; CityDetail.tiles = [];
    const TS = 160, geos = {}, mats = {};
    for (const k in list) { const P = PARTS[k]; geos[k] = P.g(); mats[k] = new T.MeshStandardMaterial({ color: P.m, roughness: 0.75, metalness: k === 'dish' || k === 'antenna' || k === 'vent' ? 0.4 : 0.15, envMap: G.envMap || null, envMapIntensity: 0.4 }); }
    const tiles = new Map(); for (const k in list) for (const o of list[k]) { const key = Math.floor(o[0] / TS) + ',' + Math.floor(o[2] / TS); let t = tiles.get(key); if (!t) tiles.set(key, t = { cx: (Math.floor(o[0] / TS) + 0.5) * TS, cz: (Math.floor(o[2] / TS) + 0.5) * TS, parts: {} }); (t.parts[k] || (t.parts[k] = [])).push(o); }
    for (const t of tiles.values()) { const grp = new T.Group(); grp.position.set(0, 0, 0); let maxY = 0;
      for (const k in t.parts) { const L = t.parts[k]; const im = new T.InstancedMesh(geos[k], mats[k], L.length); L.forEach((o, i) => { e.set(0, o[3], 0); q.setFromEuler(e); p.set(o[0], o[1], o[2]); s.set(o[4], o[5], o[6]); m4.compose(p, q, s); im.setMatrixAt(i, m4); maxY = Math.max(maxY, o[1]); });
        im.instanceMatrix.needsUpdate = true; im.castShadow = k === 'tank' || k === 'hut' || k === 'hvac'; im.receiveShadow = true;
        im.frustumCulled = true; im.geometry = geos[k]; im.boundingSphere = null; im.matrixAutoUpdate = false; im.updateMatrix();
        // culling uses the geometry's bounding sphere: give each tile mesh its own covering sphere
        try { const g2 = geos[k].clone ? geos[k] : geos[k]; im.geometry = new T.BufferGeometry(); for (const a in geos[k].attributes) im.geometry.setAttribute(a, geos[k].attributes[a]); im.geometry.setIndex(geos[k].index); im.geometry.boundingSphere = new T.Sphere ? new T.Sphere(new T.Vector3(t.cx, maxY * 0.5, t.cz), TS * 0.75 + maxY) : null; } catch (err) { im.frustumCulled = false; }
        grp.add(im); CityDetail.meshes.push(im); }
      G.scene.add(grp); CityDetail.tiles.push({ grp, cx: t.cx, cz: t.cz }); }
    CityDetail.count = Object.values(list).reduce((a, l) => a + l.length, 0);
  }
  // hide tiles that are far away (they're tiny on screen anyway, and fog covers them)
  function update() { const c = G.cam || (G.player ? { x: G.player.x, z: G.player.z } : null); if (!c || !CityDetail.tiles) return; const far = (G.camera && G.camera.far > 2700 ? 900 : 420) ** 2;
    for (const t of CityDetail.tiles) t.grp.visible = (t.cx - c.x) ** 2 + (t.cz - c.z) ** 2 < far; }
  const ROOFS = { '#9fb3c4': { lift: 0.3, k: 1, edge: 1 }, '#b4b2ac': { lift: 0.3, k: 1, edge: 1 }, '#b0aea8': { lift: 0.3, k: 1, edge: 1 }, '#d9d4c7': { lift: 0.3, k: 1, edge: 1 },
    '#8a5a44': { lift: 0.3, k: 1, edge: 1 }, '#b07a5e': { lift: 1.0, k: 1 }, '#d6b8a8': { lift: 0.8, k: 1 }, '#8fa3b6': { lift: 0.3, k: 0.5, twinCheck: 1 } };
  return { build, update, PARTS, ROOFS };
})();
(function () { setInterval(() => { try { CityDetail.update(); } catch (e) { } }, 500); const once = () => { if (typeof World === 'undefined' || !World.builds || !World.builds.length || !G.scene) return setTimeout(once, 500); setTimeout(() => { try { CityDetail.build(); } catch (e) { CityDetail.err = e; } }, 1500); }; setTimeout(once, 600); })();

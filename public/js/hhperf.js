'use strict';
/* ================= HH Perf (add-on): smoother frame rate =================
   The city's crowd was the most expensive thing on screen: every pedestrian was ~50 separate meshes, so 40
   people meant ~2,000 draw calls (and the same again for their shadows). This pack:
   - merges each passer-by's body parts that share a material and move together into one mesh per bone
     (≈50 meshes -> ≈15 per person); the skeleton, animation and clothing all stay the same,
   - stops the merged parts re-computing their matrices every frame,
   - only lets people within ~32 m and cars within ~70 m cast real-time shadows (further away the soft
     contact shadows under them already ground them, and you can't see the difference),
   - frees the merged geometry when a person leaves the world, so memory doesn't creep up.
   Story characters (Russel, Brother Amen, Dane, cops, soldiers, gangs) are left exactly as they were. */
const HHPerf = (() => {
  const P = { merged: 0, saved: 0, err: null, live: new Set(), shadowNear: 32, carShadow: 70 };
  const T = THREE;
  const MID = new WeakMap(); let MIDn = 0; const mid = (m) => { let v = MID.get(m); if (!v) { v = ++MIDn; MID.set(m, v); } return v; };
  const BONES = ['root', 'hips', 'torso', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'];
  function geoOf(mesh) {   // world-space (bone-local) copy of a mesh's geometry as non-indexed position/normal/uv arrays
    const g = mesh.geometry, pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv, idx = g.index ? g.index.array : null;
    const n = idx ? idx.length : pos.count, P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), U2 = new Float32Array(n * 2);
    mesh.updateMatrix(); const e = mesh.matrix.elements;
    // upper 3x3 (column-major), its determinant and inverse-transpose for the normals
    const a = e[0], b = e[4], c = e[8], d = e[1], f = e[5], g2 = e[9], h = e[2], i2 = e[6], j = e[10];
    const det = a * (f * j - g2 * i2) - b * (d * j - g2 * h) + c * (d * i2 - f * h), id = det ? 1 / det : 0;
    // inverse-transpose rows
    const n00 = (f * j - g2 * i2) * id, n01 = -(d * j - g2 * h) * id, n02 = (d * i2 - f * h) * id, n10 = -(b * j - c * i2) * id, n11 = (a * j - c * h) * id, n12 = -(a * i2 - b * h) * id, n20 = (b * g2 - c * f) * id, n21 = -(a * g2 - c * d) * id, n22 = (a * f - b * d) * id;
    for (let k = 0; k < n; k++) { const i = idx ? idx[k] : k; const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      P3[k * 3] = a * x + b * y + c * z + e[12]; P3[k * 3 + 1] = d * x + f * y + g2 * z + e[13]; P3[k * 3 + 2] = h * x + i2 * y + j * z + e[14];
      if (nrm) { const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i); let X = n00 * nx + n01 * ny + n02 * nz, Y = n10 * nx + n11 * ny + n12 * nz, Z = n20 * nx + n21 * ny + n22 * nz; const l = Math.hypot(X, Y, Z) || 1; N3[k * 3] = X / l; N3[k * 3 + 1] = Y / l; N3[k * 3 + 2] = Z / l; } else N3[k * 3 + 1] = 1;
      if (uv) { U2[k * 2] = uv.getX(i); U2[k * 2 + 1] = uv.getY(i); } }
    // a mirrored part (negative scale) needs its triangles flipped to stay front-facing
    if (det < 0) for (let k = 0; k < n; k += 3) { for (const [A, B, w] of [[P3, 3, 3], [N3, 3, 3], [U2, 2, 2]]) { for (let c = 0; c < w; c++) { const a = (k + 1) * w + c, b = (k + 2) * w + c, t = A[a]; A[a] = A[b]; A[b] = t; } } }
    return { P3, N3, U2, n };
  }
  function mergeHuman(H) {
    if (!H || !H.root || H._merged) return; H._merged = true; const keep = new Set(); for (const k in H) { const o = H[k]; if (o && o.isMesh) keep.add(o); }
    const geos = [];
    for (const name of BONES) { const grp = H[name]; if (!grp || !grp.children) continue;
      const buckets = new Map();
      for (const c of grp.children.slice()) { if (!c.isMesh || c.isInstancedMesh || keep.has(c) || Array.isArray(c.material) || !c.geometry || !c.geometry.attributes || !c.geometry.attributes.position || c.children.length || c.geometry.morphAttributes && Object.keys(c.geometry.morphAttributes).length) continue;
        if (c.geometry.attributes.color && !c.material.vertexColors) { /* fine: colours unused */ } else if (c.material.vertexColors) continue;
        const key = mid(c.material) + '|' + c.castShadow + '|' + c.receiveShadow + '|' + c.renderOrder + '|' + c.visible; let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(c); }
      for (const list of buckets.values()) { if (list.length < 2) { list.forEach(c => { c.updateMatrix(); c.matrixAutoUpdate = false; }); continue; }
        const parts = list.map(geoOf); let n = 0; parts.forEach(p => n += p.n);
        const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), U2 = new Float32Array(n * 2); let o = 0; for (const p of parts) { P3.set(p.P3, o * 3); N3.set(p.N3, o * 3); U2.set(p.U2, o * 2); o += p.n; }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P3, 3)); g.setAttribute('normal', new T.BufferAttribute(N3, 3)); g.setAttribute('uv', new T.BufferAttribute(U2, 2)); g.computeBoundingSphere();
        const first = list[0], m = new T.Mesh(g, first.material); m.castShadow = first.castShadow; m.receiveShadow = first.receiveShadow; m.renderOrder = first.renderOrder; m.matrixAutoUpdate = false; m.updateMatrix(); m.name = 'hhMerged';
        list.forEach(c => grp.remove(c)); grp.add(m); geos.push(g); P.saved += list.length - 1; } }
    if (geos.length) { P.live.add({ root: H.root, geos }); P.merged++; }
  }
  // free merged geometry once a person has left the world for good
  function sweep() { for (const e of P.live) { let r = e.root; while (r.parent) r = r.parent; if (r !== G.scene && !e.root.parent) { e.gone = (e.gone || 0) + 1; if (e.gone > 2) { e.geos.forEach(g => g.dispose()); P.live.delete(e); } } else e.gone = 0; } }
  // real-time shadows only where you can see them
  function shadowList(root) { if (root._hhSh) return root._hhSh; const L = []; root.traverse(o => { if (o.isMesh && o.castShadow) L.push(o); }); root._hhSh = L; return L; }
  function shadows() {
    const c = G.camera; if (!c) return; const cx = c.position.x, cz = c.position.z, pr = P.shadowNear * P.shadowNear, cr = P.carShadow * P.carShadow;
    for (const q of Peds.list) { if (!q.H || !q.H.root || q === G.player) continue; const on = q.inCar || q.ragdoll ? true : dist2(q.x, q.z, cx, cz) < pr; const r = q.H.root; if (r._hhShOn === on) continue; r._hhShOn = on; for (const m of shadowList(r)) m.castShadow = on; }
    for (const v of Vehicles.list) { if (!v.mesh) continue; const mine = G.player && G.player.inCar === v; const on = mine || dist2(v.x, v.z, cx, cz) < cr; const r = v.mesh; if (r._hhShOn === on) continue; r._hhShOn = on; for (const m of shadowList(r)) m.castShadow = on; }
  }
  (function install() {
    try { if (typeof makeHuman === 'function' && !makeHuman._hhperf) { const mh = makeHuman; window.makeHuman = function (lk) { const H = mh.apply(this, arguments); try { if (lk && lk.__pp) mergeHuman(H); } catch (e) { P.err = e; } return H; }; window.makeHuman._hhperf = true; } } catch (e) { P.err = e; }
    const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments);
      try { const fr = G.frame || 0; if (fr % 10 === 5 && G.mode === 'play') shadows(); if (fr % 120 === 7) sweep(); } catch (e) { P.err = e; } return r; }; };
    hook();
  })();
  P.mergeHuman = mergeHuman; P.shadows = shadows;
  return P;
})();

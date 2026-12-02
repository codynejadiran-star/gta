'use strict';
/* ================= Trees: layered broadleaf, tall poplar-style, conifers and proper palms (all instanced) ================= */
const TreeGeo = {
  // merge non-indexed geometries that carry position/normal/uv/color
  merge(list) {
    const T = THREE; let n = 0; const parts = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3); let o = 0;
    for (const q of parts) { const c = q.attributes.position.count; P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3);
      if (q.attributes.uv) U.set(q.attributes.uv.array, o * 2); if (q.attributes.color) C.set(q.attributes.color.array, o * 3); else C.fill(1, o * 3, (o + c) * 3); o += c; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 3)); return g;
  },
  paint(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; },
  // a lumpy foliage clump: jittered sphere with soft radial normals (reads as a fluffy mass, not facets)
  blob(cx, cy, cz, r, detail, seed, sy = 1) {
    const T = THREE, g0 = new T.IcosahedronGeometry(r, detail), g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const h = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + seed) * 43758.5, j = 0.78 + (h - Math.floor(h)) * 0.38;
      x *= j; y *= j * sy; z *= j; const l = Math.hypot(x, y / sy, z) || 1; nrm.setXYZ(i, x / l, (y / sy) / l * 0.8 + 0.2, z / l); p.setXYZ(i, x + cx, y + cy, z + cz); }
    return g;
  },
  shadeLeaf(g, y0, y1, tint = 1) { return this.paint(g, (x, y, z) => { const t = clamp((y - y0) / (y1 - y0), 0, 1), k = (0.55 + t * 0.55) * tint, w = Math.sin(x * 3.1 + z * 2.3) * 0.06; return [k * (0.92 + w), k * (1 + w * 0.5), k * 0.85]; }); },
  limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
    const T = THREE, len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), g = new T.CylinderGeometry(r1, r0, len, seg, 1, true); g.translate(0, len / 2, 0);
    const v = new T.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); g.translate(x0, y0, z0); return g;
  },
  bark(g) { return this.paint(g, (x, y) => { const k = 0.75 + Math.min(y, 3) * 0.06; return [k, k * 0.92, k * 0.85]; }); },
  // ---- species (built at unit scale; instances are scaled per tree) ----
  broadleaf() {
    const W = [this.limb(0, 0, 0, 0.1, 3.0, 0, 0.26, 0.15, 7), this.limb(0.05, 2.0, 0, 1.0, 3.4, 0.3, 0.1, 0.05), this.limb(0.05, 2.3, 0, -0.8, 3.6, -0.4, 0.09, 0.05), this.limb(0.08, 2.6, 0, 0.1, 3.8, 0.9, 0.08, 0.04)];
    const L = [this.blob(0, 4.3, 0, 1.75, 1, 1), this.blob(1.25, 3.9, 0.35, 1.15, 1, 2), this.blob(-1.15, 4.0, -0.4, 1.2, 1, 3), this.blob(0.3, 3.8, 1.2, 1.1, 0, 4), this.blob(-0.4, 3.7, -1.25, 1.05, 0, 5), this.blob(0.15, 5.4, 0.05, 1.05, 0, 6), this.blob(0.9, 4.9, -0.8, 0.85, 0, 7), this.blob(-0.8, 5.0, 0.7, 0.8, 0, 8)];
    return { wood: this.bark(this.merge(W)), leaf: this.shadeLeaf(this.merge(L), 2.6, 6.2), h: 6.4 };
  },
  poplar() {
    const W = [this.limb(0, 0, 0, 0, 3.4, 0, 0.2, 0.1, 6)];
    const L = [this.blob(0, 3.4, 0, 1.15, 1, 11, 1.5), this.blob(0.1, 4.9, 0.05, 1.05, 1, 12, 1.6), this.blob(-0.05, 6.3, 0, 0.8, 1, 13, 1.6), this.blob(0.45, 4.1, 0.3, 0.75, 0, 14, 1.4), this.blob(-0.4, 4.6, -0.3, 0.75, 0, 15, 1.4)];
    return { wood: this.bark(this.merge(W)), leaf: this.shadeLeaf(this.merge(L), 2.0, 7.4, 0.95), h: 7.4 };
  },
  conifer() {
    const T = THREE, W = [this.limb(0, 0, 0, 0, 2.0, 0, 0.2, 0.14, 6)], L = [];
    for (let k = 0; k < 5; k++) { const r = 1.9 - k * 0.33, y = 1.4 + k * 1.15, g = new T.ConeGeometry(r, 2.0, 9, 1, true).toNonIndexed(), p = g.attributes.position, nrm = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), yy = p.getY(i), z = p.getZ(i); if (yy < 0) { const a = Math.atan2(z, x), j = 1 + Math.sin(a * 9 + k) * 0.12; x *= j; z *= j; yy -= Math.abs(Math.sin(a * 4.5 + k * 2)) * 0.25; } const l = Math.hypot(x, z) || 1; nrm.setXYZ(i, x / l * 0.8, 0.6, z / l * 0.8); p.setXYZ(i, x, yy + y + 1, z); }
      L.push(g); }
    return { wood: this.bark(this.merge(W)), leaf: this.paint(this.merge(L), (x, y) => { const k = 0.5 + clamp((y - 1.4) / 6.5, 0, 1) * 0.5; return [k * 0.75, k * 0.95, k * 0.8]; }), h: 8.2 };
  },
  // distant versions: a handful of triangles each, no shadows
  far(kind) {
    const T = THREE;
    if (kind === 'palm') { const W = [this.limb(0, 0, 0, 0.35, 3.3, 0, 0.2, 0.17, 5), this.limb(0.35, 3.3, 0, 0.7, 6.6, 0, 0.17, 0.12, 5)], L = [];
      for (let f = 0; f < 6; f++) { const a = f / 6 * TAU, c = new T.ConeGeometry(0.5, 3.2, 3, 1, true); c.translate(0, -1.6, 0); c.rotateZ(Math.PI / 2 + 0.5); c.rotateY(-a); c.translate(0.7, 6.6, 0); L.push(this.paint(c, () => [0.8, 1, 0.62])); }
      return { wood: this.bark(this.merge(W)), leaf: this.merge(L) }; }
    if (kind === 'conifer') { const L = [0, 1, 2].map(k => { const c = new T.ConeGeometry(1.9 - k * 0.5, 2.6, 7, 1, true); c.translate(0, 2.6 + k * 1.7, 0); return c; }); return { wood: this.bark(this.merge([this.limb(0, 0, 0, 0, 2, 0, 0.2, 0.14, 4)])), leaf: this.paint(this.merge(L), (x, y) => { const k = 0.5 + clamp((y - 1.4) / 6.5, 0, 1) * 0.5; return [k * 0.75, k * 0.95, k * 0.8]; }) }; }
    if (kind === 'poplar') return { wood: this.bark(this.merge([this.limb(0, 0, 0, 0, 3.4, 0, 0.2, 0.1, 4)])), leaf: this.shadeLeaf(this.merge([this.blob(0, 4.6, 0, 1.3, 0, 21, 2.2)]), 2.0, 7.4, 0.95) };
    return { wood: this.bark(this.merge([this.limb(0, 0, 0, 0.1, 3.0, 0, 0.26, 0.15, 5)])), leaf: this.shadeLeaf(this.merge([this.blob(0, 4.3, 0, 2.0, 0, 31), this.blob(0.9, 4.0, 0.6, 1.3, 0, 32), this.blob(-0.8, 4.2, -0.7, 1.3, 0, 33)]), 2.6, 6.2) };
  },
  palm() {
    const T = THREE, W = []; let x = 0, z = 0, y = 0; const segs = 7, H = 6.6;
    for (let i = 0; i < segs; i++) { const t = (i + 1) / segs, nx = Math.pow(t, 2) * 0.7, ny = t * H; W.push(this.limb(x, y, z, nx, ny, z, 0.2 - i * 0.012, 0.19 - (i + 1) * 0.012, 7)); W.push(this.limb(x, y + (ny - y) * 0.85, z, nx, ny, z, 0.22 - i * 0.012, 0.2 - i * 0.012, 7)); x = nx; y = ny; }
    const top = [x, y, z], L = [];
    for (let f = 0; f < 9; f++) {   // drooping fronds: a tapering ribbon with a centre crease
      const a = f / 9 * TAU + (f % 2) * 0.3, ca = Math.cos(a), sa = Math.sin(a), len = 3.1 + (f % 3) * 0.35, P = [], N = [], C = [];
      const n = 6; for (let s = 0; s <= n; s++) { const t = s / n, d = t * len, dy = Math.sin(t * 1.2) * 0.9 - t * t * 2.1, w = Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.55 * (1 - t * 0.4) + 0.05;
        const cx = top[0] + ca * d, cz = top[2] + sa * d, cy = top[1] + dy;
        P.push([cx - sa * w, cy - 0.12 * w, cz + ca * w], [cx, cy + 0.08, cz], [cx + sa * w, cy - 0.12 * w, cz - ca * w]); }
      const pos = [], nor = [], col = []; const push = (v, k) => { pos.push(v[0], v[1], v[2]); nor.push(0, 1, 0); col.push(k * 0.8, k, k * 0.62); };
      for (let s = 0; s < n; s++) for (let e = 0; e < 2; e++) { const a0 = P[s * 3 + e], a1 = P[s * 3 + e + 1], b0 = P[s * 3 + 3 + e], b1 = P[s * 3 + 4 + e], k = 0.7 + (1 - s / n) * 0.3; push(a0, k); push(b0, k); push(a1, k); push(a1, k); push(b0, k); push(b1, k); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0.5), 2)); L.push(g); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4, c = new T.SphereGeometry(0.14, 5, 4).toNonIndexed(); c.translate(top[0] + Math.cos(a) * 0.22, top[1] - 0.25, top[2] + Math.sin(a) * 0.22); this.paint(c, () => [0.32, 0.22, 0.1]); L.push(c); }   // coconuts
    return { wood: this.paint(this.merge(W), (x, y) => { const k = 0.8 + Math.sin(y * 9) * 0.1; return [k * 1.05, k * 0.95, k * 0.78]; }), leaf: this.merge(L), h: H };
  }
};

World.buildTrees = function (scene, list) {
  const T = THREE, kinds = { broadleaf: TreeGeo.broadleaf(), poplar: TreeGeo.poplar(), conifer: TreeGeo.conifer(), palm: TreeGeo.palm() };
  const pick = (x, z, palm) => { if (palm) return 'palm'; const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, rich = Math.abs(x) > 300 || Math.abs(z) > 330; return h < (rich ? 0.22 : 0.1) ? 'conifer' : h < 0.32 ? 'poplar' : 'broadleaf'; };
  const by = {}; list.forEach(t => { const k = pick(t[0], t[1], t[3]); (by[k] = by[k] || []).push(t); });
  const woodMat = new T.MeshLambertMaterial({ map: Tex.bark(), vertexColors: true }), palmWood = new T.MeshLambertMaterial({ map: Tex.bark(), color: 0xc8b48a, vertexColors: true });
  const leafMat = new T.MeshLambertMaterial({ map: Tex.leaves(), vertexColors: true }), frondMat = new T.MeshLambertMaterial({ color: 0x6fae4f, vertexColors: true, side: T.DoubleSide });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color();
  this.treeMeshes = []; this.treeSets = []; this.treeCounts = {}; for (const k in by) this.treeCounts[k] = by[k].length;
  for (const k in by) {
    const arr = by[k], K = kinds[k], F = TreeGeo.far(k), palm = k === 'palm', n = arr.length;
    const mk = (geo, mat, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.count = 0; m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false; scene.add(m); this.treeMeshes.push(m); return m; };
    const set = { near: [mk(K.wood, palm ? palmWood : woodMat, true), mk(K.leaf, palm ? frondMat : leafMat, true)], far: [mk(F.wood, palm ? palmWood : woodMat, false), mk(F.leaf, palm ? frondMat : leafMat, false)],
      mats: new Float32Array(n * 16), lc: new Float32Array(n * 3), wc: new Float32Array(n * 3), xz: new Float32Array(n * 2), n };
    arr.forEach(([x, z, s], i) => {
      const r = mulberry32((Math.round(x * 10) * 73856093) ^ (Math.round(z * 10) * 19349663)), sz = s * (palm ? 1 : 0.95) * (0.9 + r() * 0.25);
      e.set((r() - 0.5) * 0.06, r() * TAU, (r() - 0.5) * 0.06); q.setFromEuler(e); ps.set(x, 0, z); sc.set(sz, sz * (0.92 + r() * 0.18), sz); m4.compose(ps, q, sc); m4.toArray(set.mats, i * 16); set.xz[i * 2] = x; set.xz[i * 2 + 1] = z;
      if (palm) col.setHSL(0.24 + r() * 0.05, 0.45, 0.42 + r() * 0.08); else if (k === 'conifer') col.setHSL(0.36 + r() * 0.04, 0.42, 0.26 + r() * 0.06);
      else { const autumn = r() < 0.07; col.setHSL(autumn ? 0.08 + r() * 0.05 : 0.22 + r() * 0.08, autumn ? 0.6 : 0.42 + r() * 0.15, autumn ? 0.42 : 0.3 + r() * 0.1); }
      col.toArray(set.lc, i * 3); col.setHSL(0.07, 0.25, 0.5 + r() * 0.15); col.toArray(set.wc, i * 3);
      const hh = (palm ? 6.6 : 6.4) * sz; this.addCollider({ circle: true, x, z, r: (palm ? 0.3 : 0.32) * s, h: hh, minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
    });
    // size every colour buffer for the full count up front
    for (const m of set.near.concat(set.far)) { m.count = n; for (let i = 0; i < n; i++) m.setColorAt(i, col); m.count = 0; }
    this.treeSets.push(set);
  }
  this.treeLodAt = null; this.updateTrees(0, 0, true);
};
// split trees between the detailed (near, shadowed) and cheap (far) meshes around the camera
World.updateTrees = function (cx, cz, force) {
  if (!this.treeSets) return; const L = this.treeLodAt; if (!force && L && dist2(L[0], L[1], cx, cz) < 15 * 15) return; this.treeLodAt = [cx, cz];
  const R2 = (typeof Gfx !== 'undefined' && Gfx.cur === 'low' ? 70 : Gfx && Gfx.cur === 'ultra' ? 170 : 120) ** 2, m4 = this._tm || (this._tm = new THREE.Matrix4()), c = this._tc || (this._tc = new THREE.Color());
  for (const S of this.treeSets) { let a = 0, b = 0;
    for (let i = 0; i < S.n; i++) { const near = dist2(S.xz[i * 2], S.xz[i * 2 + 1], cx, cz) < R2, pair = near ? S.near : S.far, j = near ? a++ : b++; m4.fromArray(S.mats, i * 16);
      pair[0].setMatrixAt(j, m4); pair[1].setMatrixAt(j, m4); c.fromArray(S.wc, i * 3); pair[0].setColorAt(j, c); c.fromArray(S.lc, i * 3); pair[1].setColorAt(j, c); }
    S.near.forEach(m => m.count = a); S.far.forEach(m => m.count = b);
    for (const m of S.near.concat(S.far)) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
};

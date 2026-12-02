'use strict';
/* ================= Visual pack (add-on): a softer, more realistic sun and sky; more detailed cars; richer facades =================
   Every part is wrapped so that if something it expects isn't there, that part is simply skipped. */
const VisualPack = {
  // ---- sky: physically-inspired gradient, a small sun disc with limb darkening, gentle halo — no blinding glare ----
  sky() {
    const S = World.sky; if (!S || !S.material || !S.material.uniforms || !S.material.uniforms.sunDir) return;
    S.material.fragmentShader = `uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
void main(){
  vec3 v = normalize(vP); vec3 sd = normalize(sunDir);
  float h = clamp(v.y, -0.2, 1.0);
  vec3 c = mix(bot, top, pow(clamp(h * 1.25 + 0.05, 0.0, 1.0), 0.55));               // deeper blue overhead, paler haze at the horizon
  float s = max(dot(v, sd), 0.0);
  float hz = pow(1.0 - abs(h), 7.0);                                                    // horizon band
  float dusk = clamp(1.0 - sd.y * 3.0, 0.0, 1.0) * step(-0.15, sd.y);
  vec2 vh = normalize(v.xz + 1e-5), sh = normalize(sd.xz + 1e-5);
  c += vec3(1.0, 0.55, 0.28) * hz * dusk * pow(max(dot(vh, sh), 0.0), 3.0) * 0.45;    // warm glow on the sun side at sunrise/sunset
  c = mix(c, c * vec3(0.9, 0.93, 1.0), clamp(-h * 4.0, 0.0, 1.0));                      // slightly darker below the horizon line
  float disc = smoothstep(0.99955, 0.99975, s);                                           // ~1.2 degree sun
  float r = clamp((1.0 - s) / 0.00045, 0.0, 1.0); float limb = 1.0 - 0.35 * r * r;      // limb darkening: edges a touch dimmer
  vec3 sc = sunCol * mix(vec3(1.0), vec3(1.0, 0.75, 0.5), dusk);
  c += sc * disc * limb * 0.85;                                                           // bright but not blown out
  c += sc * (pow(s, 90.0) * 0.16 + pow(s, 10.0) * 0.07) * (1.0 - 0.4 * dusk);             // soft halo + wide mie glow
  gl_FragColor = vec4(c, 1.0);
}`;
    S.material.needsUpdate = true;
  },
  // ---- cars: proper multi-spoke rims with brake discs, windscreen wipers, side indicators ----
  rimGeo(r, rf, style) {
    const key = r.toFixed(3) + '|' + rf + '|' + style; this._rg = this._rg || {}; if (this._rg[key]) return this._rg[key];
    const T = THREE, parts = [], R = r * rf, n = [5, 6, 10, 7][style], col = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
    const disc = new T.CylinderGeometry(R * 0.82, R * 0.82, 0.03, 20); disc.rotateZ(Math.PI / 2); parts.push(col(disc.toNonIndexed(), [0.32, 0.32, 0.34]));        // brake disc
    const hub = new T.CylinderGeometry(R * 0.2, R * 0.24, 0.07, 12); hub.rotateZ(Math.PI / 2); parts.push(col(hub.toNonIndexed(), [0.82, 0.84, 0.88]));
    for (let k = 0; k < n; k++) { const a = k / n * TAU, w = style === 2 ? 0.035 : 0.075, sp = new T.BoxGeometry(0.035, R * 0.82, w); sp.translate(0, R * 0.5, 0); sp.rotateX(a); parts.push(col(sp.toNonIndexed(), [0.86, 0.88, 0.92]));
      if (style === 1) { const sp2 = new T.BoxGeometry(0.03, R * 0.8, 0.04); sp2.translate(0, R * 0.5, 0); sp2.rotateX(a + TAU / n / 2); parts.push(col(sp2.toNonIndexed(), [0.7, 0.72, 0.76])); } }
    for (let k = 0; k < 5; k++) { const lg = new T.CylinderGeometry(0.018, 0.018, 0.08, 6); lg.rotateZ(Math.PI / 2); lg.translate(0.01, Math.cos(k / 5 * TAU) * R * 0.12, Math.sin(k / 5 * TAU) * R * 0.12); parts.push(col(lg.toNonIndexed(), [0.2, 0.2, 0.2])); }   // wheel nuts
    return (this._rg[key] = TreeGeo.merge(parts));
  },
  rimMat() { return this._rm || (this._rm = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.28, envMap: G.envMap || null, envMapIntensity: 1.1 })); },
  dressCar(def, m) {
    if (!m || !m.wheels || def.ufo || def.glider || def.hover) return;
    const T = THREE, sport = def.sport || 0, style = sport >= 3 ? 2 : sport >= 2 ? 1 : (def.id || '').length % 2 ? 0 : 3, r = m.r || 0.36, rf = sport ? 0.8 : 0.66;
    for (const w of m.wheels) { if (!w.spin || !w.tyre) continue; const tw = w.tyre.scale.x, g = this.rimGeo(r, rf, style), mesh = new T.Mesh(g, this.rimMat()); mesh.position.x = (w.sx || 1) * (tw / 2 + 0.004); if ((w.sx || 1) < 0) mesh.rotation.y = Math.PI; w.spin.add(mesh); }
    const c = m.cab; if (c && !c.open && !c.big && m.body) {   // windscreen wipers parked at the base of the glass
      const wm = MatCache.__wiper || (MatCache.__wiper = new T.MeshLambertMaterial({ color: 0x111111 })), W = def.W || 1.9;
      for (const s of [0.28, -0.12]) { const b = new T.Mesh(new T.BoxGeometry(W * 0.32, 0.018, 0.028), wm); b.position.set(s * W, c.yb + 0.035, c.gf0 - 0.1); b.rotation.y = 0.12; b.rotation.z = -0.08; m.body.add(b); }
    }
  },
  // ---- buildings: stone cornices, floor-line ledges and a darker plinth so towers stop looking like boxes ----
  facades() {
    if (!World.builds || typeof GeoBuilder === 'undefined') return; const T = THREE, gb = new GeoBuilder(), r = mulberry32(8080);
    const E = typeof CITY !== 'undefined' ? CITY.edge : 700, XE = typeof CITY !== 'undefined' && CITY.XE ? CITY.XE : E;
    for (const b of World.builds) {
      if (!b || b.circle || !(b.h >= 12)) continue; const w = b.maxX - b.minX, d = b.maxZ - b.minZ; if (w < 8 || d < 8 || w > 90 || d > 90) continue;
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2; if (cx < -E || cx > XE || Math.abs(cz) > E) continue;
      const stone = r() < 0.5 ? [0.86, 0.83, 0.77] : [0.74, 0.72, 0.69], dark = [0.32, 0.31, 0.3], tall = b.h > 45;
      gb.box(cx, b.h - 0.35, cz, w + 0.7, 0.7, d + 0.7, stone, { wuv: 4 });                       // cornice
      gb.box(cx, b.h - 0.9, cz, w + 0.35, 0.25, d + 0.35, stone, { wuv: 4 });
      gb.box(cx, 0.55, cz, w + 0.18, 1.1, d + 0.18, dark, { wuv: 4 });                              // plinth
      if (!tall) for (let y = 3.5; y < b.h - 2; y += 3.5 * (b.h > 20 ? 2 : 1)) gb.box(cx, y, cz, w + 0.22, 0.16, d + 0.22, stone, { wuv: 4 });   // floor ledges
      else gb.box(cx, 4.2, cz, w + 0.5, 0.5, d + 0.5, stone, { wuv: 4 });                           // podium line on towers
    }
    if (!gb.v) return; const mat = new T.MeshLambertMaterial({ vertexColors: true });
    const mesh = new T.Mesh(gb.geometry(), mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); G.scene.add(mesh); this.facadeMesh = mesh;
  }
};
(function () {
  // cars: wrap the mesh builder so every new car gets the extra detail
  try { if (typeof makeCarMesh === 'function') { const mk = makeCarMesh; makeCarMesh = function (def, color) { const m = mk.apply(this, arguments); try { VisualPack.dressCar(def, m); } catch (e) { } return m; }; } } catch (e) { }
  // world-dependent parts run once the city has been built
  const once = () => { if (typeof World === 'undefined' || !World.sky || !G.scene) return setTimeout(once, 500);
    try { VisualPack.sky(); } catch (e) { } try { VisualPack.facades(); } catch (e) { } };
  setTimeout(once, 300);
})();

'use strict';
/* ================= Road pack (add-on): streets that look lived-in, and wet when it rains =================
   - Road paint is now lit like everything else (it used to glow at night) and is worn: chipped, scuffed,
     faded where tyres run over it.
   - Tyre-worn lanes: darker wheel tracks down every lane and grime in the gutters along the kerb.
   - Real kerbs: a raised concrete kerb with joints along every block, instead of a bare edge.
   - Rain: roads and pavements get a wet sheen that reflects the sky and the city lights, and puddles
     collect in the gutters and wheel ruts, with rain rings rippling across them. They dry out slowly.
   - Reflections everywhere (car paint, glass towers, wet roads) now follow the time of day: the reflection
     map is redrawn from the live sky, with lit windows and street glow at night instead of a blue day sky.
   All placed once from a fixed seed (the same streets for every player); merged into a few draw calls. */
const RoadPack = (() => {
  const RP = { ok: false, err: null, wet: 0, puddles: null };
  const T = THREE;
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); return c; };
  const tex = (c, rep) => { const t = new T.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } t.anisotropy = 8; return t; };

  // ---------------------------------------------------------------- textures
  function wearTex() { const r = mulberry32(901); return tex(cv(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); }   // grit
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(70,70,72,${0.35 + r() * 0.45})`; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30); g.fill(); }   // chipped paint
    g.strokeStyle = 'rgba(90,90,92,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 40; i++) { g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 8); g.stroke(); }   // scuffs
  }), true); }
  function stripTex(kind) { const r = mulberry32(kind === 'gutter' ? 77 : 78); const c = cv(64, 512, (g, w, h) => {
    const id = g.createImageData(w, h), d = id.data;
    // smooth 1D noise along the strip
    const nz = []; for (let i = 0; i < 70; i++) nz.push(r()); const n1 = (y) => { const f = y / h * 64, i = Math.floor(f), t = f - i, a = nz[i % 64], b = nz[(i + 1) % 64]; return a + (b - a) * (t * t * (3 - 2 * t)); };
    for (let y = 0; y < h; y++) { const along = 0.55 + 0.45 * n1(y); for (let x = 0; x < w; x++) { const u = x / (w - 1);
      let a = kind === 'gutter' ? Math.pow(1 - u, 1.6) * (0.75 + 0.25 * n1(y * 3 % h)) : Math.exp(-Math.pow((u - 0.5) / 0.22, 2));
      a *= along * (0.85 + r() * 0.3); const k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.min(255, a * 255); } }
    g.putImageData(id, 0, 0); }); const t = tex(c, true); return t; }
  function kerbTex() { const r = mulberry32(303); return tex(cv(256, 64, (g, w, h) => {
    g.fillStyle = '#b9b7b1'; g.fillRect(0, 0, w, 32); g.fillStyle = '#a9a7a1'; g.fillRect(0, 32, w, 32);           // top / face
    for (let i = 0; i < 1400; i++) { const v = 150 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.55)`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    g.fillStyle = 'rgba(40,40,40,.18)'; g.fillRect(0, 56, w, 8);                                                     // road grime at the foot
    g.fillStyle = 'rgba(55,55,55,.75)'; g.fillRect(0, 0, 2, h); g.fillRect(w / 2, 0, 2, h);                       // joints every metre
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 30, w, 2);                                                  // worn edge
  }), true); }
  function puddleTex() { const r = mulberry32(404); return tex(cv(128, 128, (g, w, h) => {
    const id = g.createImageData(w, h), d = id.data; const bl = []; for (let i = 0; i < 9; i++) bl.push([0.5 + (r() - 0.5) * 0.45, 0.5 + (r() - 0.5) * 0.45, 0.12 + r() * 0.18]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; let f = 0; for (const [bx, by, br] of bl) f += br * br / ((u - bx) * (u - bx) + (v - by) * (v - by) + 0.0001);
      const a = Math.max(0, Math.min(1, (f - 1.0) * 1.8)) * Math.min(1, Math.min(u, v, 1 - u, 1 - v) * 10); const k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255; }
    g.putImageData(id, 0, 0); }), false); }
  // rain rings on puddles: a small normal map redrawn a few times a second while it rains
  const RIP = { N: 128, rings: [], h: null, c: null, tex: null };
  function rippleTex() { RIP.h = new Float32Array(RIP.N * RIP.N); RIP.c = cv(RIP.N, RIP.N, (g, w, h) => { g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h); }); RIP.tex = tex(RIP.c, true); RIP.tex.repeat.set(1, 1); return RIP.tex; }
  function rippleStep(dt, rain) {
    const N = RIP.N, H = RIP.h; if (!H) return; RIP.acc = (RIP.acc || 0) + dt * (6 + rain * 40);
    while (RIP.acc > 1) { RIP.acc -= 1; RIP.rings.push({ x: Math.random() * N, y: Math.random() * N, t: 0 }); } if (RIP.rings.length > 40) RIP.rings.splice(0, RIP.rings.length - 40);
    H.fill(0); for (const R of RIP.rings) { R.t += dt; const rad = R.t * 22, amp = Math.max(0, 1 - R.t / 0.9); if (amp <= 0) continue;
      const r0 = Math.max(0, rad - 3), r1 = rad + 3, x0 = Math.floor(R.x - r1), x1 = Math.ceil(R.x + r1), y0 = Math.floor(R.y - r1), y1 = Math.ceil(R.y + r1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x - R.x, dy = y - R.y, dd = Math.sqrt(dx * dx + dy * dy); if (dd < r0 || dd > r1) continue; const k = ((y + N) % N) * N + ((x + N) % N); H[k] += Math.sin((dd - rad) * 1.1) * amp; } }
    RIP.rings = RIP.rings.filter(R => R.t < 0.9);
    const g = RIP.c.getContext('2d'), id = g.getImageData(0, 0, N, N), d = id.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, hx = H[y * N + (x + 1) % N] - H[y * N + (x - 1 + N) % N], hy = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x];
      const nx = -hx * 0.9, ny = -hy * 0.9, l = Math.sqrt(nx * nx + ny * ny + 1); d[k * 4] = (nx / l * 0.5 + 0.5) * 255; d[k * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d[k * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[k * 4 + 3] = 255; }
    g.putImageData(id, 0, 0); RIP.tex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- geometry helper
  const mk = () => ({ P: [], N: [], U: [], I: [] });
  function quad(g, a, b, c, d, n, uv) { const k = g.P.length / 3; for (const v of [a, b, c, d]) { g.P.push(v[0], v[1], v[2]); g.N.push(n[0], n[1], n[2]); }
    g.U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) g.I.push(k, k + 1, k + 2, k, k + 2, k + 3); else g.I.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  function toMesh(g, mat) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(g.N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(g.U, 2)); geo.setIndex(g.I); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mat); m.matrixAutoUpdate = false; m.updateMatrix(); return m; }

  // ---------------------------------------------------------------- 1) road paint: lit, worn
  function relightMarks() {
    const found = []; G.scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.vertexColors && o.material.polygonOffsetFactor === -2 && o.renderOrder === 1) found.push(o); });
    const wt = wearTex();
    for (const o of found) { const geo = o.geometry, pos = geo.attributes.position, col = geo.attributes.color; if (!pos || !col) continue;
      // world-space UVs so the wear pattern doesn't stretch along long lines
      const uv = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 0.33; uv[i * 2 + 1] = pos.getZ(i) * 0.33; } geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      // paint (white/yellow) gets the worn look; iron, courts, pools just get lit
      const paint = (i) => { const r = col.getX(i), g = col.getY(i), b = col.getZ(i); return (r > 0.75 && g > 0.6) && !(b > 0.7 && r < 0.5); };
      const idx = geo.index ? geo.index.array : null, tri = idx ? idx.length / 3 : pos.count / 3, A = [], B = [];
      for (let t = 0; t < tri; t++) { const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2; (paint(a) ? A : B).push(a, b, c); }
      const base = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
      const share = (I) => { const n = new T.BufferGeometry(); for (const k in geo.attributes) n.setAttribute(k, geo.attributes[k]); n.setIndex(I); n.computeBoundingSphere(); return n; }; const gA = share(A), gB = share(B);
      const mA = new T.Mesh(gA, new T.MeshLambertMaterial(Object.assign({ map: wt, color: 0xd9d9d9 }, base))), mB = new T.Mesh(gB, new T.MeshLambertMaterial(base));
      for (const m of [mA, mB]) { m.renderOrder = 1; m.receiveShadow = true; m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.matrixWorld.copy(o.matrixWorld); o.parent.add(m); }
      o.parent.remove(o); }
    RP.marks = found.length;
  }

  // ---------------------------------------------------------------- 2) lane wear + gutters, 3) kerbs, 4) puddle spots
  function buildStreets() {
    const N = CITY.N, NX = CITY.NX, RH = CITY.RH, r = mulberry32(2024);
    const wear = mk(), gut = mk(), spots = [];
    const seg = (horiz, c, a, b) => {   // a road segment between two junctions; c = road centre line
      const len = b - a, mid = (a + b) / 2, P = (along, across, y) => horiz ? [along, y, c + across] : [c + across, y, along];
      const nrm = [0, 1, 0], v1 = len / 7;
      const strip = (g, o0, o1, flip) => { quad(g, P(a, o0, 0.006), P(a, o1, 0.006), P(b, o1, 0.006), P(b, o0, 0.006), nrm, flip ? [1, 0, 0, v1] : [0, 0, 1, v1]); };   // u across, v along
      // wheel tracks: two per lane, both lanes
      for (const lane of [-3.5, 3.5]) for (const w of [-0.85, 0.85]) { const o = lane + w; strip(wear, o - 0.42, o + 0.42); }
      // gutters (dark side toward the kerb)
      strip(gut, -RH, -RH + 0.9, false); strip(gut, RH - 0.9, RH, true);
      // puddle spots: in the gutters and the wheel ruts
      for (let k = 0; k < 3; k++) { const t = a + 6 + r() * (len - 12), side = r() < 0.5 ? -1 : 1, inGutter = r() < 0.65; const across = inGutter ? side * (RH - 0.55 - r() * 0.4) : side * (3.5 + (r() < 0.5 ? -0.85 : 0.85));
        const p = P(t, across, 0.01); spots.push([p[0], p[2], inGutter ? 0.9 + r() * 1.2 : 0.7 + r() * 0.8, inGutter ? 2.2 + r() * 3 : 1.4 + r() * 1.6, horiz ? 0 : Math.PI / 2, r() * 6.28]); }
    };
    for (let i = 0; i <= NX; i++) for (let s = 0; s < N; s++) seg(false, nodeC(i), nodeC(s) + RH + 1, nodeC(s + 1) - RH - 1);
    for (let j = 0; j <= N; j++) for (let s = 0; s < NX; s++) seg(true, nodeC(j), nodeC(s) + RH + 1, nodeC(s + 1) - RH - 1);
    // kerbs around every block
    const kb = mk(), KH = 0.17, IN = 0.24, OUT = 0.06;
    for (const B of World.blocks) { const { x0, x1, z0, z1 } = B;
      const edge = (horiz, fixed, from, to, out) => {   // horiz: runs along x at z=fixed; out = -1/+1 toward the road
        const P = (along, across, y) => horiz ? [along, y, fixed + across * out] : [fixed + across * out, y, along];
        const L = to - from, nO = horiz ? [0, 0, out] : [out, 0, 0];
        quad(kb, P(from, -IN, KH), P(to, -IN, KH), P(to, OUT, KH), P(from, OUT, KH), [0, 1, 0], [0, 0.5, L / 2, 1]);                          // top
        quad(kb, P(from, OUT, 0), P(to, OUT, 0), P(to, OUT, KH), P(from, OUT, KH), nO, [0, 0, L / 2, 0.5]);                                  // face
      };
      edge(true, z0, x0 - OUT, x1 + OUT, -1); edge(true, z1, x0 - OUT, x1 + OUT, 1);
      edge(false, x0, z0 + IN, z1 - IN, -1); edge(false, x1, z0 + IN, z1 - IN, 1);
      // end caps on the long kerbs
      for (const [x, z, s] of [[x0 - OUT, z0, -1], [x1 + OUT, z0, 1], [x0 - OUT, z1, -1], [x1 + OUT, z1, 1]]) { const zz = (z === z0) ? [z0 - OUT, z0 + IN] : [z1 - IN, z1 + OUT];
        quad(kb, [x, 0, zz[0]], [x, 0, zz[1]], [x, KH, zz[1]], [x, KH, zz[0]], [s, 0, 0], [0, 0, 0.15, 0.5]); } }
    const wearM = new T.MeshBasicMaterial({ color: 0x000000, map: stripTex('track'), transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const gutM = new T.MeshBasicMaterial({ color: 0x000000, map: stripTex('gutter'), transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const kerbM = new T.MeshLambertMaterial({ map: kerbTex() });
    const mw = toMesh(wear, wearM), mg = toMesh(gut, gutM), mkb = toMesh(kb, kerbM); mkb.receiveShadow = true; mkb.castShadow = false;
    G.scene.add(mw, mg, mkb); RP.meshes = [mw, mg, mkb]; RP.spots = spots; RP.counts = { wearQuads: wear.I.length / 6, kerbQuads: kb.I.length / 6, spots: spots.length };
  }
  function buildPuddles() {
    const S = RP.spots; if (!S || !S.length) return; const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const mat = new T.MeshPhongMaterial({ color: 0x0c0e12, specular: 0x9aa4b0, shininess: 140, map: null, alphaMap: puddleTex(), transparent: true, opacity: 0, depthWrite: false,
      envMap: G.envMap || null, combine: T.MixOperation, reflectivity: 0.85, normalMap: rippleTex(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.normalScale = new T.Vector2(0.6, 0.6);
    const im = new T.InstancedMesh(geo, mat, S.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), p = new T.Vector3();
    S.forEach((s, i) => { e.set(0, s[4] + (s[5] - 3.14) * 0.15, 0); q.setFromEuler(e); sc.set(s[3], 1, s[2]); p.set(s[0], 0.012, s[1]); m4.compose(p, q, sc); im.setMatrixAt(i, m4); });
    im.instanceMatrix.needsUpdate = true; im.visible = false; im.renderOrder = 2; im.frustumCulled = false; G.scene.add(im); RP.puddles = im; RP.puddleMat = mat;
  }

  // ---------------------------------------------------------------- 5) live reflections: redraw the reflection cube from the sky
  const ENV = { t: 0, lastNight: -1, lastOc: -1 };
  function redrawEnv(force) {
    const E = G.envMap; if (!E || !E.image || E.image.length !== 6 || !E.image[0].getContext) return;
    const u = World.sky && World.sky.material && World.sky.material.uniforms; if (!u || !u.top) return;
    const night = G.nightAmt || 0, oc = G.overcast || 0; if (!force && Math.abs(night - ENV.lastNight) < 0.03 && Math.abs(oc - ENV.lastOc) < 0.05) return; ENV.lastNight = night; ENV.lastOc = oc;
    const css = (c, k = 1) => `rgb(${Math.min(255, c.r * 255 * k) | 0},${Math.min(255, c.g * 255 * k) | 0},${Math.min(255, c.b * 255 * k) | 0})`;
    const top = u.top.value, bot = u.bot.value, sd = u.sunDir.value, sc = u.sunCol.value, dirs = [[1, 0], [-1, 0], null, null, [0, 1], [0, -1]];
    for (let f = 0; f < 6; f++) { const c = E.image[f], g = c.getContext('2d'), N = c.width, r = mulberry32(50 + f);
      if (f === 2) { const gr = g.createRadialGradient(N / 2, N / 2, 10, N / 2, N / 2, N * 0.75); gr.addColorStop(0, css(top, 0.9)); gr.addColorStop(1, css(top)); g.fillStyle = gr; g.fillRect(0, 0, N, N);
        for (let i = 0; i < 16; i++) { g.fillStyle = night > 0.5 ? 'rgba(30,32,40,.6)' : `rgba(255,255,255,${0.25 + oc * 0.4})`; g.beginPath(); g.ellipse(r() * N, r() * N, 20 + r() * 40 + oc * 30, 8 + r() * 14 + oc * 10, r() * 3, 0, 6.3); g.fill(); } continue; }
      if (f === 3) { g.fillStyle = css({ r: lerp(0.3, 0.06, night), g: lerp(0.31, 0.065, night), b: lerp(0.33, 0.08, night) }); g.fillRect(0, 0, N, N);
        if (night > 0.3) for (let i = 0; i < 14; i++) { const x = r() * N, y = r() * N, gr = g.createRadialGradient(x, y, 0, x, y, 22); gr.addColorStop(0, `rgba(255,170,80,${0.5 * night})`); gr.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gr; g.fillRect(x - 22, y - 22, 44, 44); }
        continue; }
      const d = dirs[f], sl = Math.hypot(sd.x, sd.z) || 1, toSun = Math.max(0, (d[0] * sd.x + d[1] * sd.z) / sl), sunUp = sd.y > -0.05;
      const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, css(top)); gr.addColorStop(0.42, css(bot, 0.98)); gr.addColorStop(0.5, css(bot, 1.0 + (sunUp ? toSun * 0.25 : 0)));
      gr.addColorStop(0.52, css({ r: lerp(0.45, 0.07, night), g: lerp(0.47, 0.075, night), b: lerp(0.52, 0.09, night) })); gr.addColorStop(1, css({ r: lerp(0.27, 0.04, night), g: lerp(0.28, 0.045, night), b: lerp(0.3, 0.055, night) }));
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
      if (sunUp && toSun > 0.2) { const gx = N * 0.5, gy = N * (0.5 - Math.min(0.45, Math.max(0, sd.y) * 0.5)), rr = N * (0.18 + toSun * 0.2), sg = g.createRadialGradient(gx, gy, 0, gx, gy, rr);
        sg.addColorStop(0, `rgba(${sc.r * 255 | 0},${sc.g * 240 | 0},${sc.b * 200 | 0},${0.85 * toSun})`); sg.addColorStop(1, 'rgba(255,220,180,0)'); g.fillStyle = sg; g.fillRect(0, 0, N, N); }
      // the skyline, the same towers every time; windows mirror the sky by day and glow by night
      for (let i = 0; i < 26; i++) { const w = 8 + r() * 22, h = 10 + Math.pow(r(), 1.8) * 90, x = r() * N, sh = r();
        g.fillStyle = night > 0.5 ? `rgb(${12 + sh * 10 | 0},${14 + sh * 10 | 0},${20 + sh * 12 | 0})` : `rgba(${60 + sh * 40 | 0},${70 + sh * 40 | 0},${88 + sh * 40 | 0},.9)`; g.fillRect(x, N / 2 - h, w, h + 2);
        for (let y = N / 2 - h + 3; y < N / 2 - 2; y += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) { if (night > 0.4) { if (r() < 0.45) { g.fillStyle = `rgba(255,${200 + r() * 40 | 0},${120 + r() * 60 | 0},${0.55 * night})`; g.fillRect(xx, y, 2, 2); } }
          else if (r() < 0.6) { g.fillStyle = 'rgba(200,225,255,.22)'; g.fillRect(xx, y, 2, 1); } } }
      if (night > 0.3) { const sg = g.createLinearGradient(0, N * 0.42, 0, N * 0.56); sg.addColorStop(0, 'rgba(255,150,70,0)'); sg.addColorStop(0.6, `rgba(255,150,70,${0.35 * night})`); sg.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = sg; g.fillRect(0, N * 0.42, N, N * 0.14); }
    }
    E.needsUpdate = true; RP.envRedraws = (RP.envRedraws || 0) + 1;
  }

  // ---------------------------------------------------------------- per frame
  function frame(dt) {
    const W = World.weather || {}; const rain = G.rainAmt || 0;
    // the streets get wet quickly in rain and dry out slowly afterwards
    RP.wet = clamp(RP.wet + (rain > 0.15 ? dt * 0.05 * (0.5 + rain) : -dt * 0.008), 0, 1);
    const wm = World.wetMats; if (wm && wm[0]) { if (!RP._envSet && G.envMap) { for (const m of wm) { m.envMap = G.envMap; m.combine = T.MixOperation; m.reflectivity = 0; m.needsUpdate = true; } RP._envSet = true; }
      wm[0].reflectivity = RP.wet * 0.2; if (wm[1]) wm[1].reflectivity = RP.wet * 0.1;
      wm[0].specular.setScalar(Math.max(wm[0].specular.r, RP.wet * 0.55)); if (wm[1]) wm[1].specular.setScalar(Math.max(wm[1].specular.r, RP.wet * 0.35)); wm[0].shininess = 60 + RP.wet * 60; }
    if (RP.puddles) { const pv = clamp((RP.wet - 0.15) * 1.6, 0, 1); RP.puddles.visible = pv > 0.01; RP.puddleMat.opacity = pv * 0.92;
      if (RP.puddles.visible && rain > 0.05) { RP._rt = (RP._rt || 0) + dt; if (RP._rt > 0.08) { rippleStep(RP._rt, rain); RP._rt = 0; } } }
    ENV.t += dt; if (ENV.t > 2.5) { ENV.t = 0; try { redrawEnv(false); } catch (e) { RP.err = e; } }
    // car paint keeps a little reflection at night now that the reflections are dark and lit by the city
    if ((G.frame || 0) % 30 === 0 && typeof MatCache !== 'undefined') { /* same frame as the world sets them, so no flicker */ const night = G.nightAmt || 0; for (const k in MatCache) { const m = MatCache[k]; if (m && k.startsWith('paint') && m.envMap && m.envMapIntensity !== undefined) m.envMapIntensity = Math.max(m.envMapIntensity, 0.35 + 0.25 * (1 - night)); } }
  }
  function build() {
    if (RP.ok || typeof World === 'undefined' || !World.blocks || !G.scene) return;
    try { relightMarks(); } catch (e) { RP.err = e; }
    try { buildStreets(); buildPuddles(); } catch (e) { RP.err = e; }
    try { redrawEnv(true); } catch (e) { RP.err = e; }
    RP.ok = true;
  }
  (function install() {
    const bd = World.build.bind(World); World.build = function (scene) { const r = bd(scene); try { build(); } catch (e) { RP.err = e; } return r; };
    const hook = () => { if (typeof Gfx === 'undefined' || !Gfx.frame) return setTimeout(hook, 300); const f = Gfx.frame; Gfx.frame = function (raw) { const r = f.apply(this, arguments); try { if (RP.ok) frame(Math.min(0.1, raw || 0.016)); } catch (e) { RP.err = e; } return r; }; };
    hook();
  })();
  RP.build = build; RP.redrawEnv = redrawEnv; RP.rippleStep = rippleStep;
  return RP;
})();

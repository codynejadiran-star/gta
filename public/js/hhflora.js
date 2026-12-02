'use strict';
/* ================= HH Flora (add-on): palm-lined boulevards =================
   Los Santos is defined by rows of tall, skinny palms. Two east-west and three north-south avenues become
   palm boulevards (tall palms down both pavements), and the rich hills and the resort strip get palms along
   every street. They use the game's own instanced, level-of-detail palm trees (and their trunks are solid).
   Placed from fixed rules, so every player sees the same trees. */
const HHFlora = (() => {
  const F = { added: 0, err: null };
  function palms(list) {
    const N = CITY.N, NX = CITY.NX, B = World.blocks || [], r = mulberry32(5150);
    const ew = new Set([nodeC(4), nodeC(11)]), ns = new Set([nodeC(3), nodeC(9), nodeC(15)]);
    const taken = []; const near = (x, z, d) => taken.some(p => (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z) < d * d);
    const put = (x, z, s) => { if (near(x, z, 6)) return; try { if (World.collideCircle(x, z, 1.1, 0).hit) return; } catch (e) { } if (World.inWater && World.inWater(x, z)) return; list.push([x, z, s, true]); taken.push([x, z]); F.added++; };
    for (const b of B) {
      if (!b || b.zone === 'ind' || b.zone === 'park') continue;
      const rich = b.zone === 'rich' || b.zone === 'resort', inset = 2.1;
      // edges: [is it on a boulevard?, x0,z0 -> x1,z1, inward offset]
      const edges = [[ew.has(b.z0 - CITY.RH), 'x', b.z0 + inset, b.x0, b.x1], [ew.has(b.z1 + CITY.RH), 'x', b.z1 - inset, b.x0, b.x1], [ns.has(b.x0 - CITY.RH), 'z', b.x0 + inset, b.z0, b.z1], [ns.has(b.x1 + CITY.RH), 'z', b.x1 - inset, b.z0, b.z1]];
      for (const [blvd, axis, fixed, a0, a1] of edges) { if (!blvd && !rich) continue; const step = blvd ? 13 : 19, s0 = blvd ? 1.75 : 1.35;
        for (let t = a0 + 9; t <= a1 - 9; t += step) { const s = s0 + r() * 0.5; if (axis === 'x') put(t + (r() - 0.5) * 1.2, fixed, s); else put(fixed, t + (r() - 0.5) * 1.2, s); } }
    }
  }
  (function install() {
    if (typeof World === 'undefined' || !World.buildTrees) return;
    const bt = World.buildTrees; World.buildTrees = function (scene, list) { try { palms(list); } catch (e) { F.err = e; } return bt.call(this, scene, list); };
  })();
  return F;
})();

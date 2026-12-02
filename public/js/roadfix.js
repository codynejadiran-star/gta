'use strict';
/* ================= Road flicker fix: keep depth precision as the camera climbs =================
   Road lines, drains and patches sit a few millimetres above the tarmac. With the camera's near plane fixed at 10 cm,
   the depth buffer runs out of precision once you're high up (planes, hover cars, thruster jumps), so the layers
   start fighting and the roads flicker with lines. Pushing the near plane out with altitude fixes it at no cost.
   Self-contained add-on: if anything it relies on is missing it simply does nothing. */
(function () {
  const adjust = () => {
    if (typeof G === 'undefined' || !G.camera) return;
    const C = G.camera, alt = C.position.y;
    if (!Number.isFinite(alt)) return;
    let want = alt < 12 ? 0.1 : Math.min(3, 0.1 + (alt - 12) * 0.035);
    const P = G.player; if (G.fp && P && P.inCar) want = Math.min(want, 0.3);   // keep the cockpit/dashboard visible in first person
    if (Math.abs(C.near - want) > 0.02 * Math.max(1, want)) { C.near = want; C.updateProjectionMatrix(); }
  };
  const hook = () => {
    if (typeof Gfx !== 'undefined' && typeof Gfx.frame === 'function' && !Gfx.__roadfix) {
      const f = Gfx.frame; Gfx.__roadfix = true;
      Gfx.frame = function () { try { adjust(); } catch (e) { } return f.apply(this, arguments); };
      return;
    }
    // no Gfx hook available: fall back to checking every animation frame
    const loop = () => { try { adjust(); } catch (e) { } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  };
  try { hook(); } catch (e) { }
})();

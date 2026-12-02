'use strict';
/* ================= Phonk suit crosshair =================
   While the phonk suit is on (the HUD health bar turns purple: #bars.phonk), show a bright aiming cross in the
   middle of the screen so you can line up shots. Self-contained add-on: reads only the HUD, changes nothing else. */
(function () {
  const css = document.createElement('style');
  css.textContent = `#pkCross{position:fixed;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:9;display:none}
#pkCross i{position:absolute;background:#e9c7ff;box-shadow:0 0 4px #a64dff,0 0 1px #000}
#pkCross .h{width:12px;height:2px;top:-1px}#pkCross .v{width:2px;height:12px;left:-1px}
#pkCross .l{right:7px}#pkCross .r{left:7px}#pkCross .t{bottom:7px}#pkCross .b{top:7px}
#pkCross .c{width:4px;height:4px;left:-2px;top:-2px;border-radius:50%;background:#fff}
#pkCross .ring{width:30px;height:30px;left:-16px;top:-16px;border-radius:50%;background:none;border:1px solid rgba(199,125,255,.55);box-shadow:0 0 6px rgba(166,77,255,.5)}
#pkCross.fire .ring{animation:pkc .18s}@keyframes pkc{50%{transform:scale(1.35);border-color:#fff}}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'pkCross';
  el.innerHTML = '<i class="ring"></i><i class="h l"></i><i class="h r"></i><i class="v t"></i><i class="v b"></i><i class="c"></i>';
  document.body.appendChild(el);
  const active = () => {
    const bars = document.getElementById('bars'); if (!bars || !bars.classList.contains('phonk')) return false;
    if (typeof G === 'undefined' || G.mode !== 'play' || G.paused || !G.player || !G.player.alive || G.player.inCar) return false;
    if (document.body.classList.contains('cine') || (typeof Phone !== 'undefined' && Phone.open) || (typeof HUD !== 'undefined' && HUD.modalOpen)) return false;
    return true;
  };
  let was = false;
  setInterval(() => { try { const on = active(); if (on !== was) { el.style.display = on ? 'block' : 'none'; was = on; } } catch (e) { } }, 100);
  // pulse the ring when you fire
  addEventListener('mousedown', (e) => { if (was && e.button === 0) { el.classList.remove('fire'); void el.offsetWidth; el.classList.add('fire'); } });
})();

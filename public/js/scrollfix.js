'use strict';
/* ================= Scroll fix (add-on): scrolling never changes your gun =================
   Guns are picked from the weapon wheel (hold Tab/Q) or the number keys. Scrolling outside the wheel no longer
   cycles weapons at all; it still zooms a sniper scope, nudges the Stratos throttle, and scrolls through the
   guns of a slot while the weapon wheel is open.
   The game counted every single 'wheel' event as one notch of the mouse wheel. A two-finger trackpad swipe
   fires dozens of tiny wheel events (and keeps firing while it glides to a stop), so one swipe cycled through
   the whole arsenal. This listener runs first (capture phase) while you're playing and turns each continuous
   scroll gesture into ONE step: one swipe = next/previous gun (or one zoom step / one throttle nudge).
   A normal mouse still gives one step per click of the wheel. Sideways swipes and pinch-zoom are ignored. */
(function () {
  // the game calls Player.cycle() whenever the wheel moved and the weapon wheel is shut: block exactly that call
  // (running out of ammo still auto-switches, because that call happens when the wheel hasn't moved)
  const hook = () => { if (typeof Player === 'undefined' || !Player.cycle || Player.cycle._noScroll) return !!(typeof Player !== 'undefined' && Player.cycle && Player.cycle._noScroll);
    const orig = Player.cycle; Player.cycle = function () { if (typeof Input !== 'undefined' && Input.mouse && Input.mouse.wheel && !(typeof HUD !== 'undefined' && HUD.wheelOpen)) return; return orig.apply(this, arguments); };
    Player.cycle._noScroll = true; return true; };
  if (!hook()) { const t = setInterval(() => { if (hook()) clearInterval(t); }, 300); }
  const GAP = 140;              // ms of silence that ends a gesture
  const MIN = 12;               // px of scrolling needed before a gesture counts (ignores resting-finger jitter)
  let last = 0, acc = 0, fired = false;
  const scrollableUI = (el) => {
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.tagName === 'CANVAS') return false;
      const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) return true;
    }
    return false;
  };
  addEventListener('wheel', (e) => {
    try {
      if (typeof G === 'undefined' || typeof Input === 'undefined') return;
      if (G.mode !== 'play' || (typeof HUD !== 'undefined' && HUD.modalOpen)) return;   // menus, creator, phone: untouched
      if (e.target && e.target.nodeType === 1 && scrollableUI(e.target)) return;          // a scrolling list on screen keeps working
      e.stopPropagation();                                                                  // the game's own per-event counter never sees it
      if (e.ctrlKey) return;                                                                // trackpad pinch
      const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 600 : 1, dy = e.deltaY * k, dx = e.deltaX * k;
      if (Math.abs(dx) > Math.abs(dy)) return;                                              // sideways swipe
      const now = performance.now(); if (now - last > GAP) { acc = 0; fired = false; } last = now;
      if (fired) return;                                                                    // rest of this swipe (and its glide)
      acc += dy;
      if (Math.abs(acc) >= MIN || e.deltaMode === 1) { Input.mouse.wheel += Math.sign(acc || dy); fired = true; }
    } catch (err) { }
  }, { capture: true, passive: true });
})();

'use strict';
/* ================= Names + update notice (add-on) =================
   - The name a player types in when they make their character is now what everyone sees: over their head, in
     chat, in the kill feed and on the leaderboard. (Before it showed a random "Halcyon-1234" style tag.) If they
     never picked a name, the random tag is still used.
   - When a new version of the game goes live, everyone playing gets a banner telling them to refresh, with a
     Refresh button. It checks every minute and whenever you come back to the tab. */
(function () {
  // ---- chosen name everywhere
  function patchName() {
    if (typeof Player === 'undefined' || !Player.pub) return setTimeout(patchName, 200); if (Player._nm) return; Player._nm = true;
    const pub = Player.pub;
    Player.pub = function () {
      const n = String(this.name || '').replace(/[^\w .\-']/g, '').trim().slice(0, 18);
      return n && n.toLowerCase() !== 'player' ? n : pub.call(this);
    };
  }
  patchName();

  // ---- new version banner
  let first = null, shown = false, snooze = 0;
  function banner() {
    if (shown) return; shown = true;
    const b = document.createElement('div'); b.id = 'updBanner';
    b.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:10000;display:flex;gap:14px;align-items:center;padding:12px 16px 12px 20px;border-radius:14px;background:rgba(14,18,32,.96);border:2px solid #ffb23f;box-shadow:0 8px 30px rgba(0,0,0,.55);color:#fff;font:600 15px Inter,system-ui,sans-serif;max-width:92vw';
    b.innerHTML = '<span>🔄 A new update for Halcyon Heat is out! Refresh to get it.</span>';
    const go = document.createElement('button'); go.textContent = 'Refresh'; go.style.cssText = 'cursor:pointer;border:0;border-radius:9px;padding:8px 16px;background:#ffb23f;color:#1a1206;font:700 14px Inter,system-ui,sans-serif';
    go.onclick = () => { try { if (typeof Save !== 'undefined' && Save.save) Save.save('update', true); } catch (e) { } setTimeout(() => location.reload(), 300); };
    const x = document.createElement('button'); x.textContent = 'Later'; x.style.cssText = 'cursor:pointer;border:1px solid #556;border-radius:9px;padding:8px 12px;background:transparent;color:#ccd;font:600 13px Inter,system-ui,sans-serif';
    x.onclick = () => { b.remove(); shown = false; snooze = Date.now() + 10 * 60 * 1000; };   // remind again in 10 min
    b.append(go, x); document.body.appendChild(b);
    try { if (typeof HUD !== 'undefined') HUD.toast('🔄 New update out — refresh to get it'); } catch (e) { }
  }
  async function check() {
    try {
      if (location.protocol === 'file:') return;
      const r = await fetch('/version?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const j = await r.json(); const v = j && typeof j.v === 'string' ? j.v : ''; if (!v) return;
      if (first === null) { first = v; return; }
      if (Date.now() < snooze) return;
      if (v !== first) banner();
    } catch (e) { }
  }
  window.HHUpdate = { check };
  check(); setInterval(check, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();

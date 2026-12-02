'use strict';
/* ================= "For Pete's sake!" (add-on): Russel's first words when you abandon one of his jobs ================= */
(function () {
  if (typeof Missions === 'undefined' || typeof Missions.fail !== 'function') return;
  const LINES = ['I had the chips warming and everything.', 'Brother Amen never walked away from anything. Except a buffet, once.', 'I\'ve already told the lads it was sorted!', 'My bow tie is spinning, gass. Spinning.', 'Right. Fine. I\'ll just stand here, then.'];
  const fail = Missions.fail;
  Missions.fail = function (reason) {
    const abandoned = /walked away|abandon/i.test(reason || '') && !!this.active;
    const r = fail.apply(this, arguments);
    if (abandoned) {
      HUD.subtitle('Russel (radio)', 'For Pete\'s sake gass!', 2.2);
      setTimeout(() => HUD.subtitle('Russel (radio)', 'For Pete\'s sake gass! ' + LINES[Math.floor(Math.random() * LINES.length)] + ' Call me on J when you\'re ready to go again.', 5), 2050);   // replaces his usual line
    }
    return r;
  };
})();

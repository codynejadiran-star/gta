'use strict';
/* ================= Russel on video call: a chatbot that knows the game ================= */
// If this page is ever granted Claude access ("sample"), Russel answers with real AI; otherwise he uses his built-in brain below.
const RusselBot = {
  log: [], ai: undefined, busy: false,
  /* ---------- built-in brain ---------- */
  hello() { return pick(['Hello gass!', 'Good day lads!']); },
  reply(text) {
    const t = text.toLowerCase().trim(), P = G.player, S = Missions.storyIdx, next = S < STORY.length ? STORY[S]() : null;
    const dist = (x, z) => Math.round(Math.hypot(x - P.x, z - P.z));
    const R = [
      [/^(hi|hey|hello|howzit|yo|sup|good (morning|day|evening)|g'?day)\b/, () => this.hello() + ' ' + pick(['What can I do for you?', 'Good to see your face. Well. Your pixels.', 'Talk to me, I\'ve got chips and time.'])],
      [/(stupid|idiot|dumb|shut up|hate you|ugly|loser|trash|suck)/, () => 'Pour behaviour! ' + pick(['I\'ll pretend I didn\'t hear that.', 'Brother Amen would be very disappointed in you.', 'Apologise to the bow tie.'])],
      [/(sorry|apolog)/, () => 'Apology accepted, gass. The bow tie forgives you too.'],
      [/(job|mission|work|what (should|do) i do|next|story|chapter)/, () => next ? `Next up is chapter ${S + 1} of ${STORY.length}: "${next.title}". Press J or call me when you're ready and I'll brief you.` + (Missions.active ? ' But finish the job you\'re on first, hey.' : '') : 'You\'ve finished the whole story, gass! Plume is behind bars. I still have odd jobs — press J anytime.'],
      [/(where am i|location|lost)/, () => `You're in ${World.districtAt(P.x, P.z)}, on ${World.streetAt(P.x, P.z)}. Press M for the big map — you can click it to set a waypoint.`],
      [/(where are you|lounge|velvet bow|find you)/, () => { const L = World.locs.lounge; return `I'm at The Velvet Bow, about ${dist(L.x, L.z)} metres from you. It's the burgundy door. Can't miss it — I'm the one with the chips.`; }],
      [/chip|krunch|snack|hungry|food/, () => pick(['Yay! Chips.', 'Salt and vinegar Krunchies. The only correct flavour. You can order them on your phone, by drone.', 'I\'m eating some right now. *crunch* Sorry. Video calls are not the place. *crunch*'])],
      [/amen|brother|monk|god|pray|heaven/, () => pick(['Brother Amen was my teacher, back when he was a monk. Taught me everything — patience, kindness, how to tie a proper bow tie. He looks down on me from the clouds after every job. Literally. Bring sunglasses.', 'Amen says hello. He says I should eat less chips. I said no.', 'You can call Brother Amen on your phone. He\'ll bless you. Twenty-five health\'s worth.'])],
      [/bow ?tie|tie|friday/, () => pick(['A straight bow tie means a straight heart. Bowtie Friday is every Friday now — that\'s the law at The Velvet Bow.', 'Mine is red with stripes. Never a clip-on. Clip-ons are for Plumes.', 'There are 30 golden bow ties hidden around the city, by the way. You\'ve found ' + Activities.bows.length + '.'])],
      [/plume|victor|clip.?on|clasp|twin/, () => S >= 12 ? 'Plume is in a cell complaining about the thread count. The Clasp Twins too. Lovely and quiet now.' : S >= 8 ? 'Plume came back with his cousins, the Clasp Twins. Velvet cravats. Never smile. We\'ll deal with them.' : 'Victor Plume. Vain man. Runs the Clip-On gang and wants my lounge. Over my dead bow tie.'],
      [/kask|detective|police|cop|wanted|stars?/, () => Wanted.level ? `You've got ${Wanted.level} star${Wanted.level > 1 ? 's' : ''} right now! Lose them — break line of sight and lie low. Or call the lawyer on your phone, he does up to three stars.` : pick(['Detective Moira Kask. Sharp woman. Has a corkboard with red string. We stay on her good side these days.', 'If the cops come, get out of sight and wait. Five stars brings the army, so maybe don\'t.'])],
      [/money|cash|rich|broke|pay/, () => `You've got ${fmtMoney(Player.cash)}. ` + pick(['Jobs pay best. Daily challenges help. Golden bow ties are $2,500 each.', 'Cash vans drive past sometimes — crack them open for a quick payday. Don\'t tell Amen.', 'The Oddballs pay well too — look for the purple question marks.'])],
      [/rank|level|xp|progress|how am i doing/, () => `You're rank ${Activities.rank}, "${Activities.title(Activities.rank)}". Story: ${Math.min(S, STORY.length)} of ${STORY.length} chapters. Bow ties: ${Activities.bows.length} of ${BOW_COUNT}. Oddballs helped: ${Oddballs.done.length} of ${ODDBALLS.length}. Not bad, gass.`],
      [/oddball|weird|old man|barnaby|mabel|fenwick|dez|otto/, () => pick(['The Oddballs! Purple question marks on your map. Barnaby on the pier thinks he\'s a pirate. Mabel thinks pigeons are drones. Fenwick hates gnomes. Dez preaches. Otto is 91 and drives like a lunatic.', 'Otto gives you his old Sixty-One if you beat him. He won\'t tell you he cheated in 1963.'])],
      [/plane|fly|airport|skylark|pilot/, () => 'The Skylark is at Halcyon International, north of the city, at the end of the runway. Press F next to it. W for throttle, then pull the mouse back once you\'re fast. Land gently or you\'ll meet Amen in person.'],
      [/car|drive|fast|supercar|vehicle|garage/, () => pick(['Best car in town? The Halcyon Aerovane — it flies, gass. Six million. The Halcyon Glide hovers over water too. Then the Aurelian Meridian if you spot it for its thirty seconds a day. And the Aether Halo… if you see that one, buy a lottery ticket.', 'Buy a property to store your cars. Then call Dutch the mechanic on your phone and he\'ll bring one to you.', 'Drift and near-miss traffic to build a combo. Crash and it\'s gone.'])],
      [/fly|flying car|aerovane|hover/, () => 'The Halcyon Aerovane! A flying car, gass. Four and a half million at Halcyon Motors. Press X to fly — Space up, Shift down, W and S forward and back, A and D to turn. X again near the ground to land. Brother Amen says it\'s cheating. I say it\'s Tuesday.'],
      [/skyline|ampere|thruster|jump|flip|stunt/, () => 'The Ampere Skyline! Electric, pearl white, glass roof, and a thruster hidden behind the number plate. B to jump and B again in the air for a double jump, Shift to boost, and in the air the up and down arrows flip it, left and right arrows roll it, A and D spin it. Let go of the keys and the side jets level it out for you. It is the fastest car in Port Halcyon — twelve million at Halcyon Motors.'],
      [/gun|weapon|shoot|fight/, () => 'Lead & Leather on the web sells everything — or visit the gun shop. Hold Tab or Q for the weapon wheel. And aim, gass. Spraying is for perfume.'],
      [/phone|app|cliptube|flint|steel|lachie|rylan/, () => /flint|steel|lachie|rylan|cliptube/.test(t) ? (Activities.best.flint ? 'Flint and Steel! You found their secret poster too. Legend.' : 'Flint and Steel! Rylan and the crew. Good boys. I hear they hid a poster somewhere in the city… somewhere sandy, and far from everything.') : 'Your phone has contacts, messages, the web, ClipTube, challenges and a camera. Press K to open it, Esc to close.'],
      [/\bai\b|robot|computer|real|are you (a )?(bot|human|person)/, () => pick(['I\'m very real, gass. As real as a man in a video game on a video call can be. I do use AI, though. It helps me pick chip flavours.', 'Ha! My AI says I\'m the smartest man in Port Halcyon. I didn\'t argue.'])],
      [/south africa|joburg|cape town|braai|lekker|eish/, () => pick(['Ja, I grew up in South Africa. Lekker place. I miss a proper braai.', 'Eish, don\'t get me started on the rugby.'])],
      [/joke|funny|laugh/, () => pick(['Why did the clip-on get arrested? It couldn\'t hold up in court.', 'What do you call a monk who watches you from the clouds? My old teacher. That\'s not a joke, that\'s just my life.', 'Victor Plume walked into a bar. The bar complained about his cologne.'])],
      [/(how are you|how'?s it|you ok|you good)/, () => pick(['Lekker, thanks! Chips in hand, bow tie straight.', 'Good, good. My AI scheduled me a nap and I\'m ignoring it.'])],
      [/(thank|cheers|legend|love you|you'?re (great|the best))/, () => pick(['Nice gaas.', 'Ag, shame, you\'re too kind.', 'Anytime, gass. Now go make some money.'])],
      [/(help|controls|how do i|tips?)/, () => 'WASD to move, F to get in cars, mouse to aim, J to call me for work, K for your phone, M for the map, T for chat. And if you\'re lost, ask me "where am I".'],
      [/time|night|day|weather|rain/, () => `It's about ${Math.floor(G.time)}:${String(Math.floor((G.time % 1) * 60)).padStart(2, '0')} in Port Halcyon. ` + ((G.nightAmt || 0) > 0.5 ? 'Night-time. Watch the dark alleys.' : 'Lovely day for a drive.')],
      [/(bye|goodbye|see ya|later|cya|gotta go)/, () => pick(['Go well, gass!', 'Cheers! Call me on J when you want work.', 'Bye bye! *crunch*'])]
    ];
    for (const [re, f] of R) if (re.test(t)) return f();
    if (t.endsWith('?')) return pick(['Good question. I asked my AI and it said "chips". Not helpful.', 'Hmm. I\'d ask Brother Amen, but he\'d just say "pray on it".', 'No idea, gass. But I know the next job pays well — ask me about work.', 'Ask me about jobs, the plane, the Oddballs, Plume, or where you are. I know Port Halcyon like the back of my bow tie.']);
    return pick(['Ja, ja. Interesting.', 'Lekker. Tell me more.', 'Hmm. *crunch* Sorry, go on.', 'I hear you, gass.', 'Brother Amen would have something wise to say about that. I just have chips.']);
  },
  /* ---------- optional real AI, when available ---------- */
  async aiReply(text) {
    if (this.ai === undefined) { try { this.ai = window.claude && window.claude.use ? await claude.use('sample') : null; } catch (e) { this.ai = null; } }
    if (!this.ai) return null;
    const P = G.player, S = Missions.storyIdx;
    const sys = `You are Russel, a character in the open-world game "Halcyon Heat" set in Port Halcyon. You are a bald, 58-year-old South African man with glasses, grey stubble, a grey tweed jacket and a striped red bow tie. You run The Velvet Bow lounge, mentor the player, love salt-and-vinegar Krunchies chips, talk about AI and "Bowtie Friday", and your old teacher Brother Amen, a former monk, watches from the clouds. Your rival is Victor Plume (Clip-On gang); in Act II his cousins the Clasp Twins and Detective Moira Kask appear. You start greetings with "Hello gass!" or "Good day lads". You never say "howzit boet". If insulted say "Pour behaviour!". Stay in character, warm, a bit goofy but not childish, family-friendly, 1-3 short sentences.
Game state: story chapter ${Math.min(S + 1, STORY.length)} of ${STORY.length}${S < STORY.length ? ' ("' + STORY[S]().title + '")' : ' (finished)'}; player cash ${fmtMoney(Player.cash)}; rank ${Activities.rank}; wanted ${Wanted.level} stars; player is in ${World.districtAt(P.x, P.z)}; bow ties ${Activities.bows.length}/${BOW_COUNT}. Controls: J = call Russel for a job, K = phone, M = map, F = enter vehicles, plane at the airport north of the city.`;
    const msgs = this.log.slice(-10).map(m => ({ role: m.me ? 'user' : 'assistant', content: m.text }));
    msgs.push({ role: 'user', content: text }); while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    msgs[0] = { role: 'user', content: sys + '\n\nPlayer says: ' + msgs[0].content };
    try { const r = await this.ai(msgs, { modelTier: 'quick', cache: false }); return (r && r.text || '').trim() || null; }
    catch (e) { if (e && (e.code === 'not_granted' || e.code === 'rate_limited')) this.ai = null; return null; }
  },
  async send(text) {
    text = String(text || '').trim().slice(0, 200); if (!text || this.busy) return;
    this.log.push({ me: true, text }); this.busy = true; Phone.renderCall(); VideoCall.talk(0.6);
    let ans = null; try { ans = await this.aiReply(text); } catch (e) { }
    await new Promise(r => setTimeout(r, ans ? 100 : 500 + Math.random() * 500));
    if (!ans) ans = this.reply(text);
    this.busy = false; this.log.push({ me: false, text: ans }); if (this.log.length > 40) this.log.splice(0, this.log.length - 40);
    if (Phone.open && Phone.screen === 'call') Phone.renderCall(); VideoCall.talk(Math.min(6, 1 + ans.length / 30));
    if (/pour behaviour/i.test(ans) && G.russel) G.russel.scoldT = 2;
  }
};

/* ---------- the video feed: Russel rendered live in his lounge ---------- */
const VideoCall = {
  r: null, scene: null, cam: null, H: null, talkT: 0, raf: 0,
  start(canvas) {
    const T = THREE;
    try {
      if (!this.r) { this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false }); this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); }
      else if (this.r.domElement !== canvas) { this.r.dispose(); this.r = new T.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); }
    } catch (e) { this.r = null; return false; }
    this.r.setSize(canvas.clientWidth || 246, canvas.clientHeight || 180, false);
    if (!this.scene) {
      const s = this.scene = new T.Scene(); s.background = new T.Color(0x3a0f18);
      const wall = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshLambertMaterial({ color: 0x6d1a2a, map: Tex.tweed() })); wall.position.set(0, 1.6, -1.2); s.add(wall);
      const frame = new T.Mesh(new T.BoxGeometry(0.9, 0.6, 0.04), new T.MeshLambertMaterial({ color: 0xc9a34a })); frame.position.set(-0.75, 1.95, -1.15); s.add(frame);
      const pic = new T.Mesh(new T.PlaneGeometry(0.78, 0.48), new T.MeshLambertMaterial({ color: 0x2b4a6b })); pic.position.set(-0.75, 1.95, -1.12); s.add(pic);
      const lamp = new T.Mesh(new T.SphereGeometry(0.12, 12, 8), new T.MeshBasicMaterial({ color: 0xffd9a0 })); lamp.position.set(0.8, 1.9, -0.9); s.add(lamp);
      s.add(new T.HemisphereLight(0xfff0e0, 0x402020, 0.75)); const k = new T.DirectionalLight(0xfff2dd, 0.9); k.position.set(1.2, 2.5, 2); s.add(k); const rim = new T.PointLight(0xffc080, 0.6, 5); rim.position.set(0.8, 1.9, -0.6); s.add(rim);
      this.H = makeHuman(Object.assign({}, RUSSEL_LOOK)); s.add(this.H.root);
      this.cam = new T.PerspectiveCamera(34, 1, 0.05, 20); this.cam.position.set(0, 1.62, 1.35); this.cam.lookAt(0, 1.55, 0);
    }
    this.canvas = canvas; this.on = true; cancelAnimationFrame(this.raf); let last = performance.now();
    const loop = (now) => { if (!this.on) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop); return true;
  },
  stop() { this.on = false; cancelAnimationFrame(this.raf); },
  talk(sec) { this.talkT = Math.max(this.talkT, sec); },
  frame(dt) {
    const H = this.H, t = performance.now() / 1000, c = this.canvas; if (!H || !this.r || !c) return;
    const w = c.clientWidth || 246, h = c.clientHeight || 180; if (c.width !== Math.round(w * this.r.getPixelRatio())) this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    animateHuman(H, dt, { spd: 0 });
    this.talkT = Math.max(0, this.talkT - dt); const talking = this.talkT > 0 || RusselBot.busy;
    H.head.rotation.x = talking ? Math.sin(t * 9) * 0.05 - 0.03 : Math.sin(t * 0.7) * 0.03; H.head.rotation.y = Math.sin(t * (talking ? 2.2 : 0.5)) * (talking ? 0.12 : 0.06);
    H.head.scale.y = talking ? 1 + Math.abs(Math.sin(t * 14)) * 0.025 : 1;
    if (talking) { H.shR.rotation.set(-0.9 + Math.sin(t * 3) * 0.2, 0, -0.3); H.elR.rotation.x = -1.3 + Math.sin(t * 5) * 0.25; }
    this.cam.position.x = Math.sin(t * 0.3) * 0.03; this.cam.position.y = 1.62 + Math.sin(t * 0.5) * 0.01;   // hand-held wobble
    this.r.render(this.scene, this.cam);
  }
};

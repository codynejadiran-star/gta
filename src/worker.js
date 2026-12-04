// Halcyon Heat — Cloudflare Worker
// Serves the game from ./public and runs multiplayer:
//   GET /ws        → WebSocket into the city (one Durable Object holds everyone + the shared saves)
//   GET /healthz   → "ok"
//   GET /version   → the deployed version id (the game polls it to tell players to refresh)
// The page talks to it through public/mp-bridge.js, which gives the game the same room/db/user calls it has on claude.ai.
const TOPIC_RATE = { chat: 3, kill: 3, hit: 60, fx: 20 };
const MAX_MSG = 64 * 1024, MAX_PLAYERS = 64, TOPICS = new Set(['hit', 'fx', 'chat', 'kill']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/healthz') return new Response('ok');
    if (url.pathname === '/version') { const v = env.CF_VERSION_METADATA; return new Response(JSON.stringify({ v: (v && v.id) || '' }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
    if (url.pathname === '/ws') {
      if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.CITY.get(env.CITY.idFromName('halcyon')).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

// ---------------------------------------------------------------------------------------------
// The city: rooms, presence, event topics, and a small database (saves, leaderboard, shared world)
// ---------------------------------------------------------------------------------------------
const validPath = (p) => typeof p === 'string' && p.length < 200 && /^[\w\-./]+$/.test(p) && !p.includes('..') && p.split('/').length % 2 === 0;
function canWrite(uid, p) { const s = p.split('/'); if (s[0] === 'data' && s[1] === 'users') return s[2] === uid; if (s[0] === 'leaderboard') return s.length === 2 && s[1] === uid; return p === 'live/world'; }
function canRead(uid, p) { const s = p.split('/'); return !(s[0] === 'data' && s[1] === 'users') || s[2] === uid; }

export class City {
  constructor(state, env) { this.state = state; this.env = env || {}; this.rooms = new Map(); this.watchers = new Map(); this.next = 1; }
  async fetch(request) {
    const pair = new WebSocketPair(), [clientWs, ws] = Object.values(pair); ws.accept();
    const c = { ws, peer: 'p' + (this.next++) + '-' + crypto.randomUUID().slice(0, 6), uid: null, room: null, presence: null, rate: 0, rateT: Date.now(), subs: new Set(), dead: false };
    ws.addEventListener('message', (ev) => { if (typeof ev.data !== 'string' || ev.data.length > MAX_MSG) return; this.handle(c, ev.data).catch(() => { }); });
    const bye = () => this.drop(c); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    this.send(c, { t: 'hello', peer: c.peer });
    return new Response(null, { status: 101, webSocket: clientWs });
  }
  send(c, o) { try { c.ws.send(JSON.stringify(o)); } catch (e) { } }
  drop(c) {
    if (c.dead) return; c.dead = true; try { c.ws.close(); } catch (e) { }
    for (const p of c.subs) { const set = this.watchers.get(p); if (set) { for (const w of set) if (w.c === c) set.delete(w); if (!set.size) this.watchers.delete(p); } }
    this.leave(c);
  }
  leave(c) { if (!c.room) return; const name = c.room, r = this.rooms.get(name); c.room = null; if (r) { r.delete(c); if (!r.size) { if (r._t) clearTimeout(r._t); this.rooms.delete(name); } else { r._full = true; this.peersChanged(r); } } }
  // Presence fan-out. Joins/leaves send everyone the full list; plain movement sends only the players that changed,
  // ~15 times a second, serialised once and shared by every socket (traffic used to grow with players squared).
  peersChanged(r, c) { if (!r) return; if (c) (r._dirty || (r._dirty = new Set())).add(c); else r._full = true; if (r._t) return;
    r._t = setTimeout(() => { r._t = null; const row = x => ({ peer: x.peer, kind: 'viewer', presence: x.presence }); let msg;
      if (r._full) msg = JSON.stringify({ t: 'peers', peers: [...r].map(row) }); else if (r._dirty && r._dirty.size) msg = JSON.stringify({ t: 'pdelta', upd: [...r._dirty].filter(x => r.has(x)).map(row) });
      r._full = false; if (r._dirty) r._dirty.clear(); if (!msg) return; for (const x of r) { try { x.ws.send(msg); } catch (e) { } } }, 66); }
  // ---- admin gifts: money, cars and properties, sent to a player by their in-game name ----
  nameOf(c) { const n = c.presence && c.presence.nm; return typeof n === 'string' ? n.trim().toLowerCase().slice(0, 18) : ''; }
  // every name a player answers to: the tag above their head and their character name
  namesOf(c) { const p = c.presence || {}, out = []; for (const n of [p.nm, p.cn]) if (typeof n === 'string' && n.trim()) out.push(n.trim().toLowerCase().slice(0, 18)); return out; }
  async gift(c, d) {
    const ack = (ok, msg, extra) => this.send(c, Object.assign({ t: 'msg', topic: 'giftAck', peer: c.peer, data: { ok, msg } }, extra || {}));
    if (!d || typeof d !== 'object') return ack(false, 'Bad gift.');
    const pass = this.env.ADMIN_PASSWORD || 'phonk';
    if (typeof d.pass !== 'string' || d.pass.trim().toLowerCase() !== String(pass).toLowerCase()) return ack(false, 'Wrong admin password — unlock the console again.');
    const now = Date.now(); if (now - (c.giftT || 0) < 400) return ack(false, 'Slow down a little.'); c.giftT = now;
    const to = typeof d.to === 'string' ? d.to.trim().toLowerCase().slice(0, 18) : ''; if (!to) return ack(false, 'Type the player\'s name.');
    let kind = d.kind, val = d.val;
    if (kind === 'cash') { val = Math.round(Number(val)); if (!Number.isFinite(val) || val < 1 || val > 1e9) return ack(false, 'Pick an amount from $1 to $1,000,000,000.'); }
    else if (kind === 'car' || kind === 'prop') { if (typeof val !== 'string' || !/^[\w-]{1,40}$/.test(val)) return ack(false, 'Pick something to send.'); }
    else return ack(false, 'Unknown gift type.');
    const from = typeof d.from === 'string' ? d.from.slice(0, 18) : 'Admin', note = typeof d.note === 'string' ? d.note.slice(0, 120) : '';
    const g = { id: crypto.randomUUID(), kind, val, from, note, at: now };
    let n = 0; for (const r of this.rooms.values()) for (const x of r) if (this.namesOf(x).includes(to)) { this.send(x, { t: 'msg', topic: 'gift', peer: c.peer, data: g }); n++; }
    if (n) return ack(true, 'Delivered to ' + d.to.trim() + '.');
    const key = 'gift:' + to, list = (await this.state.storage.get(key)) || []; if (list.length >= 50) return ack(false, d.to.trim() + ' already has 50 gifts waiting.');
    list.push(g); await this.state.storage.put(key, list);
    return ack(true, d.to.trim() + ' isn\'t online right now — it\'ll arrive on their phone next time they play.');
  }
  async deliverPending(c) {
    const names = this.namesOf(c), sig = names.join('|'); if (!names.length || c.giftChecked === sig) return; c.giftChecked = sig;
    for (const nm of names) { const key = 'gift:' + nm, list = await this.state.storage.get(key); if (!list || !list.length) continue;
      await this.state.storage.delete(key); for (const g of list) this.send(c, { t: 'msg', topic: 'gift', peer: 'admin', data: g }); }
  }
  async notify(p, data) { const set = this.watchers.get(p); if (set) for (const w of set) this.send(w.c, { t: 'snap', sub: w.sub, path: p, data }); }
  async handle(c, text) {
    const now = Date.now(); if (now - c.rateT > 1000) { c.rateT = now; c.rate = 0; } if (++c.rate > 120) return;
    let m; try { m = JSON.parse(text); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    const db = this.state.storage;
    switch (m.t) {
      case 'auth': if (typeof m.uid === 'string' && /^[\w-]{8,64}$/.test(m.uid)) c.uid = m.uid; return;
      case 'join': {
        const name = typeof m.room === 'string' && /^[\w-]{1,40}$/.test(m.room) ? m.room : 'lobby'; this.leave(c);
        let r = this.rooms.get(name); if (!r) { r = new Set(); this.rooms.set(name, r); }
        if (r.size >= MAX_PLAYERS) return this.send(c, { t: 'full' });
        r.add(c); c.room = name; this.send(c, { t: 'joined', room: name, peer: c.peer }); this.peersChanged(r); return;
      }
      case 'leave': this.leave(c); return;
      case 'presence': { if (!c.room) return; if (m.p && JSON.stringify(m.p).length > 4096) return;   // oversized presence would be re-sent to everyone
        c.presence = m.p && typeof m.p === 'object' ? m.p : null; const first = !c._seen; c._seen = true; this.peersChanged(this.rooms.get(c.room), first ? null : c); await this.deliverPending(c); return; }
      case 'emit': { if (m.topic === 'gift') return this.gift(c, m.data);
        if (!c.room || !TOPICS.has(m.topic)) return;
        // per-topic flood limits (a stuck key or a cheat can't spam everyone's screen)
        const lim = TOPIC_RATE[m.topic] || 20, tk = c.tk || (c.tk = {}), b = tk[m.topic] || (tk[m.topic] = { n: 0, t: now }); if (now - b.t > 1000) { b.t = now; b.n = 0; } if (++b.n > lim) return;
        const body = JSON.stringify(m.data === undefined ? null : m.data); if (body.length > 8192) return;
        const r = this.rooms.get(c.room); if (!r) return;
        const head = '{"t":"msg","topic":' + JSON.stringify(m.topic) + ',"peer":' + JSON.stringify(c.peer) + ',"data":' + body, other = head + ',"sameTab":false}', mine = head + ',"sameTab":true}';
        for (const x of r) { try { x.ws.send(x === c ? mine : other); } catch (e) { } } return; }
      case 'get': { if (!validPath(m.path) || !canRead(c.uid, m.path)) return this.send(c, { t: 'res', id: m.id, err: 'denied' }); const v = await db.get('d:' + m.path); return this.send(c, { t: 'res', id: m.id, data: v === undefined ? null : v }); }
      case 'set': case 'update': case 'delete': {
        if (!c.uid || !validPath(m.path) || !canWrite(c.uid, m.path)) return this.send(c, { t: 'res', id: m.id, err: 'denied' });
        if (m.t !== 'delete' && JSON.stringify(m.data || {}).length > 32 * 1024) return this.send(c, { t: 'res', id: m.id, err: 'too big' });
        const k = 'd:' + m.path; let v = null;
        if (m.t === 'delete') await db.delete(k); else { v = m.t === 'set' ? m.data : Object.assign({}, (await db.get(k)) || {}, m.data); await db.put(k, v); }
        await this.notify(m.path, v); return this.send(c, { t: 'res', id: m.id, ok: true });
      }
      case 'query': {
        if (typeof m.path !== 'string' || !/^[\w\-./]+$/.test(m.path) || m.path.split('/').length % 2 !== 1) return this.send(c, { t: 'res', id: m.id, err: 'bad' });
        const pre = 'd:' + m.path + '/', all = await db.list({ prefix: pre, limit: 2000 });
        let rows = []; for (const [k, data] of all) { const id = k.slice(pre.length); if (!id.includes('/') && canRead(c.uid, k.slice(2))) rows.push({ id, data }); }
        if (Array.isArray(m.where)) for (const [f, op, v] of m.where) rows = rows.filter(r => { const x = r.data && r.data[f]; return op === '==' ? x === v : op === '>' ? x > v : op === '<' ? x < v : op === '>=' ? x >= v : op === '<=' ? x <= v : op === '!=' ? x !== v : true; });
        if (m.order) { const [f, dir] = m.order; rows.sort((a, b) => { const x = a.data && a.data[f], y = b.data && b.data[f]; return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1); }); }
        return this.send(c, { t: 'res', id: m.id, rows: rows.slice(0, Math.min(200, m.limit || 200)) });
      }
      case 'watch': {
        if (!validPath(m.path) || !canRead(c.uid, m.path)) return;
        let set = this.watchers.get(m.path); if (!set) { set = new Set(); this.watchers.set(m.path, set); } set.add({ c, sub: m.sub }); c.subs.add(m.path);
        const v = await db.get('d:' + m.path); return this.send(c, { t: 'snap', sub: m.sub, path: m.path, data: v === undefined ? null : v });
      }
    }
  }
}

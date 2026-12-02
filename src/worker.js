// Halcyon Heat — Cloudflare Worker
// Serves the game from ./public and runs multiplayer:
//   GET /ws        → WebSocket into the city (one Durable Object holds everyone + the shared saves)
//   GET /healthz   → "ok"
// The page talks to it through public/mp-bridge.js, which gives the game the same room/db/user calls it has on claude.ai.
const MAX_MSG = 64 * 1024, MAX_PLAYERS = 64, TOPICS = new Set(['hit', 'fx', 'chat', 'kill']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/healthz') return new Response('ok');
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
  constructor(state) { this.state = state; this.rooms = new Map(); this.watchers = new Map(); this.next = 1; }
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
  leave(c) { if (!c.room) return; const name = c.room, r = this.rooms.get(name); c.room = null; if (r) { r.delete(c); if (!r.size) this.rooms.delete(name); else this.peersChanged(r); } }
  peersChanged(r) { if (r._t) return; r._t = setTimeout(() => { r._t = null; const list = [...r].map(x => ({ peer: x.peer, kind: 'viewer', presence: x.presence })); for (const x of r) this.send(x, { t: 'peers', peers: list }); }, 50); }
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
      case 'presence': { if (!c.room) return; c.presence = m.p && typeof m.p === 'object' ? m.p : null; this.peersChanged(this.rooms.get(c.room)); return; }
      case 'emit': { if (!c.room || !TOPICS.has(m.topic)) return; const r = this.rooms.get(c.room); if (r) for (const x of r) this.send(x, { t: 'msg', topic: m.topic, peer: c.peer, data: m.data, sameTab: x === c }); return; }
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

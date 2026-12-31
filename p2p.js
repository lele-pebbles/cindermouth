// Cindermouth online without Claude: players' browsers connect straight to each other. The first one into a room hosts it
// and passes everyone's state along; if the host leaves, somebody else takes over. PeerJS's public service only introduces
// the browsers to one another. This offers the same calls as Claude's own rooms: join, presence, onPeers and leave.
const P2P = (() => {
  const LABEL = /^[a-z0-9]{12}$/, MAX = 12, BIG = 6000, TICK = 75, me = Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join('');
  const options = () => window.CINDER_PEER || {}, wait = ms => new Promise(r => setTimeout(r, ms)), plain = v => v && typeof v === 'object' && !Array.isArray(v);
  let lib; const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no({ code: 'offline' }); }; document.head.append(s); });
  const open = id => new Promise((ok, no) => { const p = id ? new Peer(id, options()) : new Peer(options()), t = setTimeout(() => fail({ type: 'timeout' }), 12000), fail = e => { clearTimeout(t); p.destroy(); no(e); }; p.once('open', () => { clearTimeout(t); p.removeAllListeners('error'); p.on('error', () => { }); ok(p); }); p.once('error', fail); });
  async function join(code) {
    await load(); const id = 'cindermouth-1-' + code; let left = false, peer = null, up = null, hosting = false, heard = 0, drop = null, chief = null, grace = 0, mine = {}, known = {}, busy = null; const fns = [], links = new Map(); // links: connection -> {label, state, seen}
    const entry = (label, presence) => ({ peer: label, by: null, isMe: label === me, sameTab: label === me, kind: 'viewer', guest: false, presence, updatedAt: Date.now() });
    const tell = gone => { const peers = [entry(me, mine), ...Object.keys(known).map(k => known[k])]; for (const f of fns) f({ peers, joined: [], left: gone || [], updated: [] }); };
    const take = all => { const gone = Object.keys(known).filter(k => !(k in all)).map(k => known[k]), next = {}; for (const k in all) next[k] = known[k] && known[k].presence === all[k] ? known[k] : entry(k, all[k]); known = next; tell(gone); };
    let last = 0; function relay(force) { // host: everyone's state to everyone else
      const now = performance.now(); if (!hosting || (!force && now - last < TICK)) return; last = now; const all = {}; for (const [c, l] of links) { if (now - l.seen > 20000) { c.close(); links.delete(c); continue; } if (l.label && l.state) all[l.label] = l.state; } if (now < grace) for (const k in known) if (!(k in all) && k !== chief) all[k] = known[k].presence; take(all);
      for (const [c, l] of links) { if (!c.open || (c.dataChannel && c.dataChannel.bufferedAmount > 200000)) continue; const out = { [me]: mine }; for (const k in all) if (k !== l.label) out[k] = all[k]; c.send({ h: me, a: out }); }
    }
    function host(p) {
      hosting = true; peer = p; links.clear(); grace = performance.now() + 9000; // players still finding their way to the new host keep their place meanwhile
      p.on('disconnected', () => { if (!left && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { } }, 1500); });
      p.on('connection', c => { if (links.size >= MAX - 1) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 400); }); return; } links.set(c, { label: null, state: null, seen: performance.now() });
        c.on('data', d => { const l = links.get(c); if (!l || !plain(d) || typeof d.id !== 'string' || !LABEL.test(d.id) || d.id === me || !plain(d.p)) return; if (!l.label) { for (const [o, q] of links) if (q.label === d.id && o !== c) { o.close(); links.delete(o); } l.label = d.id; } if (l.label !== d.id || JSON.stringify(d.p).length > BIG) return; l.state = d.p; l.seen = performance.now(); relay(); });
        const end = () => { const l = links.get(c); if (links.delete(c)) { if (l.label) { delete known[l.label]; tell([entry(l.label, {})]); } relay(true); } }; c.on('close', end); c.on('error', end); });
    }
    const connect = p => new Promise((ok, no) => { const c = p.connect(id, { reliable: true, serialization: 'json' }), t = setTimeout(() => no({ code: 'blocked' }), 11000), bad = e => { clearTimeout(t); no(e && e.type === 'peer-unavailable' ? { code: 'gone' } : { code: 'blocked' }); }; p.on('error', bad); c.on('error', bad); c.on('open', () => { clearTimeout(t); ok(c); }); });
    function guest(p, c) {
      hosting = false; peer = p; up = c; heard = performance.now(); c.on('data', d => { heard = performance.now(); if (!plain(d)) return; if (d.full) { up = null; stop({ code: 'full' }); return; } if (!plain(d.a)) return; if (typeof d.h === 'string') chief = d.h; const all = {}; let n = 0; for (const k of Object.keys(d.a)) if (LABEL.test(k) && k !== me && plain(d.a[k]) && n++ < MAX) all[k] = d.a[k]; take(all); });
      const lost = () => { if (up !== c || left) return; up = null; p.destroy(); arrive(true).catch(e => stop(e)); }; drop = lost; c.on('close', lost); c.on('error', lost);
    }
    const errs = []; let clockId = null; function stop(e) { if (left) return; left = true; clearInterval(clockId); if (peer) peer.destroy(); for (const f of errs) f(e || { code: 'closed' }); }
    async function arrive(patient) { // host the room if it is free, otherwise join whoever does; repeat while a host is changing over
      if (busy) return busy; busy = (async () => { let why = { code: 'blocked' }; for (let n = 0; n < 6 && !left; n++) { if (n) await wait(300 + Math.random() * 900); try { host(await open(id)); return; } catch (e) { if (e.type !== 'unavailable-id') { why = { code: 'offline' }; continue; } } let p; try { p = await open(); guest(p, await connect(p)); return; } catch (e) { if (p) p.destroy(); why = e.code ? e : { code: 'offline' }; if (why.code === 'blocked' && n > 1 && !patient) break; } } throw why; })(); try { await busy; } finally { busy = null; }
    }
    await arrive(); if (left) throw { code: 'full' }; let beat = performance.now(); clockId = setInterval(() => { relay(); const now = performance.now(); if (now - beat > 2500) heard = now; beat = now; if (up && now - heard > 6000) drop(); }, TICK); // a silent host is a lost host, unless it was this tab that slept
    addEventListener('pagehide', () => peer && peer.destroy());
    return {
      name: code, async presence(patch) { const next = { ...mine }; for (const k in patch) if (patch[k] === null) delete next[k]; else next[k] = patch[k]; mine = next; if (left) return; if (hosting) relay(); else if (up && up.open && !(up.dataChannel && up.dataChannel.bufferedAmount > 200000)) up.send({ id: me, p: mine }); },
      peers: () => [entry(me, mine), ...Object.values(known)], onPeers(f, e) { fns.push(f); if (e) errs.push(e); setTimeout(() => tell(), 0); return () => fns.splice(fns.indexOf(f), 1); }, connected: () => !left && (hosting || !!(up && up.open)), async leave() { if (left) return; left = true; clearInterval(clockId); if (peer) peer.destroy(); }
    };
  }
  return { join };
})();
const onClaude = () => !!(window.claude && window.claude.use);
const freshCode = () => { const w = ['ember', 'pumice', 'harbour', 'gannet', 'lantern', 'kestrel', 'basalt', 'ferry']; return w[Math.floor(Math.random() * w.length)] + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join(''); };

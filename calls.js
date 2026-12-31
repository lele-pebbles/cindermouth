// Cindermouth witnesses: wardens only come when somebody calls them. A person who sees a crime backs off, takes out
// a phone and makes the call; stop them before they finish and nobody comes. Wardens on the scene radio for themselves.
const CALL_TIME = 5.5, calls = [], lastTip = {}; let tip = 0, tipWhy = '';
const phoneGeo = (() => { const b = new Build().box(0, -.06, 0, .035, .13, .014, '#1b1f21').box(0, -.045, .008, .028, .095, .002, '#8ff5e0'), g = b.done(); g.userData.keep = 1; g.userData.far = g; return g; })();
const callIcon = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e2562b'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(44, 20, 24, 1.75, 2.95); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(20, 20); g.lineTo(21, 24); g.moveTo(40, 44); g.lineTo(44, 45); g.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
const canCall = e => !e.dead && !e.cop && !e.blown && !(e.hp <= 0) && !e.net && !(e.K && (e.role !== 'traffic' || e.slump || e.stun > 0)); // people, or drivers in traffic
function raise(n, why, how) { const l = Math.ceil(heat); heat = Math.min(5, heat + n); seenT = 0; if (Math.ceil(heat) > l) { toast(why, how + ', alert level ' + Math.ceil(heat)); blip(500, 760, .3, .15, 'square'); } }
function wardenSees() { const h = here(); return !me.in && heat > 0 && (cars.some(c => (c.role === 'warden' || c.role === 'ghost') && c.hp > 0 && !c.stun && hyp(c.x - h.x, c.z - h.z) < 70 && c.see) || ghostTargets().some(p => !p.dead && hyp(p.x - h.x, p.z - h.z) < 50) || peds.some(p => p.cop && !p.dead && hyp(p.x - h.x, p.z - h.z) < 50)); }
function crime(n, why) {
  if (/alarm/i.test(why)) return raise(n, why, 'The alarm firm called the wardens'); if (/a warden|Warden killed|cruiser/.test(why) || wardenSees()) return raise(n, why, 'Radioed in by a warden');
  if (/Shots|Pulse|Reckless/.test(why) && clock - (lastTip[why] ?? -9) < 4) return; lastTip[why] = clock; tip = Math.min(5, tip + n); tipWhy = why; if (calls.length >= 2) return;
  const h = here(), loud = /Shots|Explosion|Killing/.test(why), near = e => { const d = hyp(e.x - h.x, e.z - h.z); return canCall(e) && !e.held && !calls.some(c => c.e === e) && (loud ? d < 48 : d < 38 && (d < 12 || me.in || clearLine(e.x, e.z, h.x, h.z))) ? d : 1e9; };
  const best = list => list.reduce((b, e) => { const d = near(e); return d < b[1] ? [e, d] : b; }, [null, 1e8])[0], who = me.in ? best(room.people) : best(peds) || best(cars.filter(c => c.role === 'traffic')); if (who) startCall(who); else if (!calls.length) { tip = 0; if (n >= .5) toast('No witnesses', 'Nobody saw that'); }
}
function startCall(e, wait = rnd(1, 1.7)) { if (calls.length >= 2 || calls.some(c => c.e === e)) return; const m = new T.Sprite(new T.SpriteMaterial({ map: callIcon, depthTest: false, fog: false })); m.visible = false; scene.add(m); calls.push({ e, wait, t: 0, m, floor: me.in ? room.y : null, room: me.in }); e.calling = 0; if (!e.K && !me.in) e.flee = Math.max(e.flee || 0, wait); }
function victimCalls(p, n, why) { if (!p || p.dead || p.cop) return; tip = Math.min(5, tip + n); tipWhy = why; startCall(p, 1.2); } // the driver you threw out will ring too
function dropCall(c) { const i = calls.indexOf(c); if (i >= 0) calls.splice(i, 1); scene.remove(c.m); c.m.material.dispose(); c.e.calling = 0; if (c.phone) { c.phone.parent && c.phone.parent.remove(c.phone); c.phone = null; } }
function clearCalls() { while (calls.length) dropCall(calls[0]); tip = 0; }
function cutCalls(test) { let n = 0; for (const c of [...calls]) if (test(c.e)) { dropCall(c); n++; } if (n && !calls.length) { tip = 0; toast('Call cut off', 'The wardens never heard a thing'); } }
function stepCalls(dt) {
  for (const c of [...calls]) {
    const e = c.e; if (!canCall(e) || (c.t > 0 && e.down > 0)) { dropCall(c); if (!calls.length && tip) { tip = 0; toast('Call cut off', 'The wardens never heard a thing'); } continue; }
    if (e.down > 0) continue; if (c.wait > 0) { c.wait -= dt; continue; } if (!c.t) { e.calling = 1; e.flee = 0; blip(980, 980, .08, .07); blip(1240, 1240, .08, .07, 'triangle', ac ? ac.currentTime + .1 : 0); if (e.g && e.g.arms) { c.phone = new T.Mesh(phoneGeo, matPeople); c.phone.position.set(0, -.33, .03); e.g.arms[1].knee.add(c.phone); } }
    c.t += dt; if (Math.floor(c.t * 1.6) !== Math.floor((c.t - dt) * 1.6)) { const d = hyp(e.x - me.x, e.z - me.z); if (d < 35) blip(rnd(260, 380), rnd(220, 330), .09, .05 * (1 - d / 40), 'triangle'); }
    const y = c.floor ?? (e.K ? e.y : e.y || 0); c.m.visible = !c.room || me.in === c.room; const s = (.42 + Math.sin(clock * 7) * .04) * clamp(cam.position.distanceTo(c.m.position) / 9, .8, 3); c.m.position.set(e.x, y + (e.K ? 2.5 : e.sit ? 1.75 : 2.15), e.z); c.m.scale.setScalar(s);
    if (c.t >= CALL_TIME) { dropCall(c); if (tip) { raise(tip, tipWhy, e.K ? 'A driver called the wardens' : 'Someone called the wardens'); tip = 0; } }
  }
}
const phonePose = g => { g.arms[1].rotation.x = -.85; g.arms[1].rotation.z = -.5; g.arms[1].knee.rotation.x = -2.35; g.arms[0].rotation.x = -.5 + Math.sin(clock * 5) * .25; g.arms[0].knee.rotation.x = -1.1; };
const callLeft = () => calls.reduce((b, c) => c.t > 0 ? Math.min(b, CALL_TIME - c.t) : b, 99);

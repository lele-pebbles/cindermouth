// Cindermouth game: player, traffic, wardens, jobs, sound and HUD. Needs world.js.
const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const ren = new T.WebGLRenderer({ canvas: $('view'), antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; gfxInit(ren); shadowPasses(ren); bakeCity();
const cam = new T.PerspectiveCamera(62, 1, .3, 2600), cars = [], peds = [], fx = [];
let scale = 1; const fullScale = () => Math.min(devicePixelRatio || 1, gfx.q.dpr) * gfx.shrink; // scale: picture pixels per page pixel
function size() { ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setSize(innerWidth, innerHeight, false); gfxSize(Math.max(2, Math.round(innerWidth * scale)), Math.max(2, Math.round(innerHeight * scale))); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); scale = fullScale(); size();

// ---- saved progress ----
const KEY = 'cindermouth-save', FRESH = { cash: 150, job: 0, found: [], up: [0, 0, 0], best: 0, runs: 0, hour: 16.6, own: [], ride: null, seen: [], guns: null, gore: 1, look: null };
let save = { ...FRESH }; try { save = { ...FRESH, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { } save.guns ||= freshGuns();
function store() { if (!tour.on) save.hour = world.hour; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } }
world.hour = save.hour;

// ---- input ----
const keys = {}, press = {}; let mode = 'title', yaw = 0, pitch = .28, lookT = 9, drag = null; const stick = { x: 0, y: 0 };
const MAPK = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = MAPK[e.code] || e.code; if (mode !== 'title' && ['Space', 'Tab', 'KeyW', 'KeyS'].includes(k)) e.preventDefault(); if (!e.repeat) press[k] = 1; keys[k] = 1; });
addEventListener('keyup', e => { keys[MAPK[e.code] || e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; closeWheel(1); });
const look = (dx, dy) => { if (keys.Aim) { dx *= .45; dy *= .45; } yaw -= dx * .0042; pitch = clamp(pitch + dy * .003, save.guns.cur >= 0 ? -.7 : -.15, 1.1); lookT = 0; };
$('view').addEventListener('contextmenu', e => e.preventDefault()); addEventListener('mousedown', e => { if (mode !== 'play' || touch || e.target !== $('view')) return; if (e.button === 2) keys.Aim = 1; else if (e.button === 0 && !wheel.open) keys.Fire = press.Fire = 1; }); addEventListener('mouseup', e => { if (e.button === 2) keys.Aim = 0; else if (e.button === 0) keys.Fire = 0; });
$('view').addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (!touch && mode === 'play') try { const p = $('view').requestPointerLock(); p && p.catch && p.catch(() => { G.locked = 0; }); } catch (x) { G.locked = 0; } });
addEventListener('pointermove', e => { if (wheel.open) { if (document.pointerLockElement) aimWheel(e.movementX, e.movementY); else if (e.pointerType === 'mouse') aimWheel(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, 1); return; } if (document.pointerLockElement) look(e.movementX, e.movementY); else if (drag && drag.id === e.pointerId) { look((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4); drag.x = e.clientX; drag.y = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; });
{ const s = $('stick'), k = $('knob'); let id = null; const mv = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.max(1, hyp(x, y)); stick.x = x / d; stick.y = y / d; k.style.transform = `translate(${stick.x * 38}px,${stick.y * 38}px)`; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); mv(e); }); s.addEventListener('pointermove', e => e.pointerId === id && mv(e)); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { id = null; stick.x = stick.y = 0; k.style.transform = ''; }); }
document.querySelectorAll('[data-k]').forEach(b => { const c = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); press[c] = 1; keys[c] = 1; }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => { keys[c] = 0; }); });

// ---- sound: all synthesised ----
let ac, snd = {}, station = 1; const STATIONS = ['Radio off', 'Low Tide FM', 'Pumice Dub', 'Kettle Radio'];
function startSound() {
  if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || webkitAudioContext)(); } catch (e) { return; }
  const g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }; snd.out = g(.55, ac.destination); snd.music = g(.3, snd.out);
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; snd.noise = buf;
  const osc = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; }, filt = (type, f, to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.connect(to); return n; };
  snd.engG = g(0, snd.out); snd.engF = filt('lowpass', 500, snd.engG); snd.e1 = osc('sawtooth', 50, snd.engF); snd.e2 = osc('square', 25, snd.engF);
  const loop = to => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); }; snd.skidG = g(0, snd.out); loop(filt('bandpass', 1500, snd.skidG)); snd.seaG = g(.025, snd.out); loop(filt('lowpass', 420, snd.seaG)); snd.rainG = g(0, snd.out); loop(filt('highpass', 1500, snd.rainG));
  snd.sirG = g(0, snd.out); snd.sir = osc('triangle', 600, snd.sirG); snd.next = ac.currentTime; snd.step = 0;
}
function blip(f0, f1, len, vol = .2, type = 'triangle', at = 0, to) { if (!ac) return; const t = Math.max(ac.currentTime, at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(to || snd.out); o.start(t); o.stop(t + len + .02); }
function hiss(len, vol, f, at = 0, to) { if (!ac) return; const t = Math.max(ac.currentTime, at || 0), s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = snd.noise; q.type = f > 3000 ? 'highpass' : 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q); q.connect(g); g.connect(to || snd.out); s.start(t, rnd(.5), len + .05); }
const SONGS = [null, { bpm: 92, root: 110, ch: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 9]], k: [0, 7, 10], s: [4, 12], wave: 'triangle' }, { bpm: 74, root: 98, ch: [[0, 3, 7], [0, 3, 7], [-5, -2, 2], [-7, -4, 0]], k: [0, 8], s: [8], wave: 'square' }, { bpm: 126, root: 130.8, ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]], k: [0, 4, 8, 12], s: [4, 12], wave: 'sawtooth' }];
function radio(on) { // step sequencer that improvises over a chord loop
  if (!ac) return; const s = SONGS[station], M = snd.music; if (!on || !s) { snd.next = ac.currentTime + .05; return; }
  while (snd.next < ac.currentTime + .15) {
    const n = snd.step % 16, bar = Math.floor(snd.step / 16), c = s.ch[bar % 4], t = snd.next, f = x => s.root * 2 ** (x / 12), len = 15 / s.bpm;
    if (s.k.includes(n)) blip(130, 42, .22, .8, 'sine', t, M); if (s.s.includes(n)) hiss(.16, .4, 2600, t, M); if (n % 2 === 0) hiss(.04, n % 4 ? .16 : .08, 7500, t, M);
    if ([0, 3, 6, 10, 14].includes(n)) blip(f(c[0]) / 2, f(c[0]) / 2, len * 2.2, .5, 'triangle', t, M);
    if (station === 2 ? n % 8 === 4 : station === 1 ? n === 0 || n === 9 : n % 4 === 2) c.forEach(x => blip(f(x) * 2, f(x) * 2, station === 1 ? .8 : .18, .09, s.wave, t, M));
    if (bar % 8 > 1 && Math.random() < .3) blip(f(pick(c)) * 4, f(pick(c)) * 4, len * 1.6, .1, 'sine', t, M);
    snd.next += len; snd.step++;
  }
}

// ---- HUD helpers ----
let toastT = 0, talkQ = [], talkT = 0; const money = n => '$' + Math.round(n).toLocaleString('en-US');
function toast(a, b = '') { const e = $('toast'); e.hidden = false; e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; $('toast').firstElementChild.textContent = a; $('toast').lastElementChild.textContent = b; toastT = 3.6; }
function talk(...l) { talkQ.push(...l); }
function cash(n, why) { save.cash = Math.max(0, save.cash + n); if (n > 0) { blip(660, 990, .16, .14); toast('+' + money(n), why); } store(); }

// ---- physics for every vehicle ----
function addCar(kind, x, z, a = 0, col = pick(PAINT), kit = [0, 0, 0, 0, 0], fin = 0) { kit = CARKIT.map((s, k) => kit[k] || 0); const g = carModel(kind, col, kit, fin), K = KINDS[kind]; const c = { kind, K, g, x, z, y: groundY(x, z), vy: 0, vx: 0, vz: 0, a, hp: K.hp, stun: 0, roll: 0, tilt: 0, steer: 0, spin: 0, slip: 0, role: 'parked', stuck: 0, rev: 0, col, kit, fin, m: stats(kit) }; c.mass = K.mass * c.m.mass; if (K.boat) c.y = -1.3; scene.add(g); cars.push(c); return c; }
function dropCar(c) { scene.remove(c.g); c.g.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); c.gone = true; cars.splice(cars.indexOf(c), 1); }
const spd = c => hyp(c.vx || 0, c.vz || 0);
function drive(c, th, st, hb, dt) {
  const K = c.K, s = Math.sin(c.a), q = Math.cos(c.a); let vf = c.vx * s + c.vz * q, vs = c.vx * q - c.vz * s; c.stun = Math.max(0, c.stun - dt);
  const mine = c === me.car, up = mine ? save.up[0] : 0, m = c.m, max = K.max * (1 + up * .1) * m.max * (!K.boat && c.y < -.5 ? .45 : 1); if (c.stun || c.hp <= 0) { th = 0; hb = 0; }
  const air = !K.boat && c.y > groundY(c.x, c.z) + .25;
  if (!air) {
    if (th) vf += (th * vf < 0 ? 30 : K.acc * m.acc * (1 + up * .16) * (1 - Math.min(1, Math.abs(vf) / (th > 0 ? max : max * .35)))) * th * dt;
    vf -= vf * (hb ? .75 : .16) * dt + clamp(vf, -1, 1) * (th ? 0 : 2.4) * dt; vs *= Math.exp(-(hb ? 1.3 : K.grip * m.grip) * dt);
    c.steer += (st - c.steer) * Math.min(1, dt * 9); c.a += c.steer * (hb ? 3.1 : 2.5) * clamp(vf / 9, -1, 1) / (1 + Math.abs(vf) / 38) * dt;
    c.vx = s * vf + q * vs; c.vz = q * vf - s * vs;
  }
  c.slip = Math.abs(vs); c.vf = vf; let x = c.x + c.vx * dt, z = c.z + c.vz * dt;
  if (K.boat) { if (isLand(x, z) && !onBridge(x, z)) { const vx = c.vx, vz = c.vz; if (!isLand(x, c.z) || onBridge(x, c.z)) { z = c.z; c.vz = -vz * .3; } else if (!isLand(c.x, z) || onBridge(c.x, z)) { x = c.x; c.vx = -vx * .3; } else { x = c.x; z = c.z; c.vx *= -.4; c.vz *= -.4; } } c.y = -1.35 + Math.sin(clock * 1.7 + c.x * .1) * .1; }
  else {
    const br = c.y > -.6 && bridgeAt(x, z); if (br && Math.abs(br.l) > 6.3) { if (br.b.ax) { x = br.b.x + Math.sign(br.l) * 6.3; c.vx *= -.2; } else { z = br.b.z + Math.sign(br.l) * 6.3; c.vz *= -.2; } }
    let h = groundY(x, z); if (m.float) h = Math.max(h, -.9 + Math.sin(clock * 2) * .05); if (h - c.y > 1.1) { x = c.x; z = c.z; c.vx *= -.35; c.vz *= -.35; h = groundY(x, z); }
    c.vy -= 24 * dt; c.y += c.vy * dt; if (c.y <= h) { if (c.vy < -9 && mine) { shake = .5; hiss(.2, .3, 500); } c.vy = Math.max(0, (h - c.y) / Math.max(dt, .008) * (h > .3 ? .85 : 0)); c.vy = Math.min(c.vy, 11); c.y = h; }
  }
  c.x = x; c.z = z;
  for (const o of [K.L * .3, -K.L * .3]) { const hit = pushOut(c.x + Math.sin(c.a) * o, c.z + Math.cos(c.a) * o, K.W * .52, c.y); if (hit) { c.x += hit[0]; c.z += hit[1]; const v = c.vx * hit[2] + c.vz * hit[3]; if (v < 0) { c.vx -= hit[2] * v * 1.25; c.vz -= hit[3] * v * 1.25; const R = K.W * .5; dent(c, c.x + Math.sin(c.a) * o - hit[2] * R, c.y + .7, c.z + Math.cos(c.a) * o - hit[3] * R, hit[2], hit[3], -v); hurtCar(c, -v); } } }
}
function hurtCar(c, v) { if (v < 6 || c.net) return; const mine = c === me.car; c.hp -= (v - 5) * c.m.dmg * (mine ? 1.15 * (1 - save.up[1] * .22) : .8); if (mine) { shake = Math.min(.8, v * .03); hiss(.25, Math.min(.6, v * .03), 900); if (v > 20) me.hp -= (v - 18) * .6; } spark(c.x + rnd(-1, 1), c.y + .7, c.z + rnd(-1, 1), Math.min(22, Math.round(v * .8)), c.vx * .3, c.vz * .3); if (c.hp <= 0 && !c.dead) { c.dead = true; if (mine) toast('Engine dead', 'Get out and find another ride'); } }
function carHits() {
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b]; if (Math.abs(A.x - B.x) > 8 || Math.abs(A.z - B.z) > 8 || Math.abs(A.y - B.y) > 1.6) continue;
    for (const p of [.27, -.27]) for (const q of [.27, -.27]) {
      const ax = A.x + Math.sin(A.a) * A.K.L * p, az = A.z + Math.cos(A.a) * A.K.L * p, bx = B.x + Math.sin(B.a) * B.K.L * q, bz = B.z + Math.cos(B.a) * B.K.L * q, r = (A.K.W + B.K.W) * .55, d = hyp(ax - bx, az - bz); if (d >= r || d < .01) continue;
      const nX = (ax - bx) / d, nZ = (az - bz) / d, m = A.mass + B.mass, o = r - d; A.x += nX * o * B.mass / m; A.z += nZ * o * B.mass / m; B.x -= nX * o * A.mass / m; B.z -= nZ * o * A.mass / m;
      const v = (A.vx - B.vx) * nX + (A.vz - B.vz) * nZ; if (v < 0) { const i = -v * 1.3; A.vx += nX * i * B.mass / m; A.vz += nZ * i * B.mass / m; B.vx -= nX * i * A.mass / m; B.vz -= nZ * i * A.mass / m; const px = ax - nX * A.K.W * .5, pz = az - nZ * A.K.W * .5; dent(A, px, A.y + .65, pz, nX, nZ, -v * B.K.mass / m * 1.7); dent(B, px, B.y + .65, pz, -nX, -nZ, -v * A.K.mass / m * 1.7); hurtCar(A, -v); hurtCar(B, -v); const w = A === me.car ? B : B === me.car ? A : null; if (w && v < -7) { if (w.role === 'warden' && !heat) crime(.8, 'Rammed a warden'); else if (w.role === 'traffic' && v < -13) crime(.35, 'Reckless driving'); } }
    }
  }
}
function pose(c, dt) {
  const g = c.g; g.position.set(c.x, c.y, c.z); const f = 1.4, s = Math.sin(c.a), q = Math.cos(c.a), air = c.y > groundY(c.x, c.z) + .4 && !c.K.boat;
  const t = c.K.boat ? -clamp(c.vf || 0, 0, 25) * .006 + Math.sin(clock * 1.3) * .02 : air ? clamp(-c.vy * .02, -.3, .3) : Math.atan2(Math.max(-1, groundY(c.x - s * f, c.z - q * f)) - Math.max(-1, groundY(c.x + s * f, c.z + q * f)), f * 2);
  c.tilt += (clamp(t, -.5, .5) - c.tilt) * Math.min(1, dt * 10); c.roll += ((c.steer || 0) * clamp((c.vf || 0) / 30, -1, 1) * (c.K.boat ? -.25 : .07) - c.roll) * Math.min(1, dt * 7); g.rotation.set(c.tilt, c.a, c.roll, 'YXZ');
  if (g.driver) { const mine = c === me.car, on = mine || ((c.role === 'traffic' || c.role === 'warden' || c.role === 'target') && c.hp > 0); g.driver.visible = (on && !(c.role === 'warden' && c.crewOut) || !!c.slump || !!c.seated) && (mine || !c.far); g.driver.geometry = mine || c.seated === 'hero' ? DRIVERS[0] : c.role === 'warden' || c.seated === 'warden' ? DRIVERS[1] : g.stranger; }
  if (g.wheels) { const far = hyp(cam.position.x - c.x, cam.position.z - c.z) > 38; if (far !== c.far) { c.far = far; for (const w of g.wheels) { w.near ||= w.geometry; w.geometry = far ? WHEEL_FAR : w.near; w.castShadow = !far; } } c.spin += (c.vf || 0) / .36 * dt; g.wheels.forEach((w, k) => { w.rotation.x = c.spin; w.rotation.z = c.bend ? c.bend[k] : 0; if (k < 2) w.rotation.y = (c.steer || 0) * .32; }); }
  if (g.siren) g.siren.material.color.set((c.role === 'warden' || c.role === 'ghost') && (heat || c.ghost || c.H) && !c.stun ? (clock * 5 % 1 < .5 ? '#ff6a1f' : '#dffcf4') : '#7a3d1c');
}

// ---- particles ----
let ringT = 0; // smoke, sparks and the pulse ring are in glow.js

// ---- the player ----
let hero = person(HERO); scene.add(hero); giveGun(hero, Math.max(0, save.guns.cur)).visible = false;
const HOME = { x: cx(2), z: cx(3) + 14 }, CLINIC = { x: cx(5), z: cx(6) + 33 };
const me = { x: HOME.x + 7, z: HOME.z + 10, y: 0, vy: 0, a: Math.PI, hp: 100, car: null, ph: 0, down: 0, charge: 3 }; let clock = 0, shake = 0, heat = 0, seenT = 0, bust = 0, lastHit = 0;
const here = () => me.car || me;
// ---- going indoors: me.in is the building, me.level the floor; rooftops are ordinary ground up high ----
const builtAt = (x, z) => BUILT[cellAt(x, z).join()] || [];
function footY(x, z) { if (me.in) return room.y; for (const B of builtAt(x, z)) { if (B.roof || me.y < B.H - .3) continue; if (B.kind === 'light' ? hyp(x - B.x, z - B.z) < 3.05 : Math.abs(x - B.x) < B.W / 2 + .3 && Math.abs(z - B.z) < B.D / 2 + .3) return B.kind === 'light' ? 28.46 : B.H + .5; } return groundY(x, z); }
const doorNear = () => { let b = null, d = 1.7; for (const B of builtAt(me.x, me.z)) { const q = hyp(B.door.x - me.x, B.door.z - me.z); if (q < d) { d = q; b = B; } } return b; }, roofNear = () => builtAt(me.x, me.z).find(B => B.exit && me.y > B.H - 1 && hyp(B.exit.x - me.x, B.exit.z - me.z) < 2);
const placeName = B => { const n = levelsOf(B)[0].n; if (B.rob) return B.rob === 'jewel' ? 'jeweller' : n; return B.kind === 't' ? 'tower' : B.kind === 'c' ? 'Counting House' : B.kind === 'g' ? 'workshop' : n[0].toLowerCase() + n.slice(1); };
function fade() { const f = $('fade'); f.style.transition = 'none'; f.style.opacity = 1; f.offsetWidth; f.style.transition = 'opacity .45s'; f.style.opacity = 0; }
function stand(p) { me.x = p.x; me.z = p.z; me.a = yaw = p.a; me.vy = 0; pitch = .16; lookT = 0; me.snap = 1; fade(); hiss(.14, .14, 500); }
function toLevel(B, k, byDoor) { // move to a floor, or out on to the roof
  const L = levelsOf(B)[k]; if (L.roof) { leaveRoom(); me.y = L.y; stand(B.exit); toast(L.n, 'Mind the edge'); return; }
  buildRoom(B, k); me.in = B; me.level = k; me.y = room.y; stand(byDoor || !room.lift ? room.entry : room.step || room.lift); pitch = .3; const fresh = !save.seen.includes(B.id); if (fresh) { save.seen.push(B.id); save.cash += 20; store(); } toast(L.n, (levelsOf(B).length > 2 ? 'Floor ' + (k + 1) + '.  ' : '') + (fresh ? '+$20, ' : '') + save.seen.length + ' of ' + BUILDINGS.length + ' buildings explored'); if (save.seen.length === BUILDINGS.length && fresh) cash(10000, 'Every building explored');
}
function leaveRoom() { rob = null; for (const p of [...peds]) if (p.inside && p.dead) dropPed(p); clearRoom(); me.in = null; }
function goOut() { const B = me.in; leaveRoom(); me.y = .2; stand(B.door); }
function openLift(B) { mode = 'lift'; free(); $('lift').hidden = false; const L = levelsOf(B); $('liftn').textContent = 'hmlvun'.includes(B.kind) || B.kind === 'light' ? 'Stairs' : 'Lift'; $('floors').innerHTML = L.map((l, k) => `<button id="fl${k}" ${me.in && me.level === k ? 'disabled' : ''}><b>${l.roof ? 'Top' : k + 1}</b> ${l.n}</button>`).reverse().join(''); L.forEach((l, k) => $('fl' + k).onclick = () => { play(); toLevel(B, k); }); }
function enter() {
  if (me.car) {
    const c = me.car; if (spd(c) > 9) { toast('Slow down first'); return; }
    if (c.K.boat) { let b = null; for (let r = 3; r < 13 && !b; r += 1.5) for (let k = 0; k < 16 && !b; k++) { const x = c.x + Math.sin(k * .3927) * r, z = c.z + Math.cos(k * .3927) * r; if (isLand(x, z) && !onBridge(x, z) && !pushOut(x, z, .5, 0)) b = [x, z]; } if (!b) { toast('Too far from shore'); return; } me.x = b[0]; me.z = b[1]; }
    else { const o = [1, -1].map(s => [c.x + Math.cos(c.a) * s * 1.9, c.z - Math.sin(c.a) * s * 1.9]).find(p => !pushOut(p[0], p[1], .4, c.y)) || [c.x, c.z - 3]; me.x = o[0]; me.z = o[1]; }
    me.y = Math.max(groundY(me.x, me.z), -1.5); me.a = c.a; me.car = null; c.role = c.keep ? 'job' : 'parked'; hero.visible = true; return;
  }
  const c = nearCar(); if (!c || Math.abs(c.y - me.y) > 3) return; if (spd(c) > 15) { toast('Too fast to grab', 'Step in front, or pulse it first'); return; }
  const cop = c.role === 'warden', full = c.role === 'traffic' || cop; if (full) crime(cop ? 1.5 : .7, cop ? 'Stole a cruiser' : 'Took a vehicle'); else if (c.hot) { crime(2, 'Alarm tripped'); c.hot = 0; }
  if (!c.K.boat && startJack(c)) return; if (full) { const p = addPed(c.x + Math.cos(c.a) * 2, c.z - Math.sin(c.a) * 2); if (p) p.flee = 6; } c.slump = 0; takeCar(c);
}
function takeCar(c) { me.car = c; c.role = 'mine'; c.crewOut = 0; c.stun = 0; hero.visible = false; lookT = 9; if (c.K.boat) yaw = c.a; toast(c.K.n, touch ? 'Radio changes the station' : 'R changes the radio'); hiss(.12, .25, 700); }
const nearCar = () => { if (me.in || me.jack) return null; let b = null, d = 5; for (const c of cars) { const q = hyp(c.x - me.x, c.z - me.z) - (c.K.boat ? 5 : 0); if (q < d && c.hp > 0 && c.role !== 'target' && !c.net) { d = q; b = c; } } return b; };
function pulse() { if (me.charge < 1) { blip(120, 80, .12, .2, 'square'); return; } me.charge--; const h = here(), R = 17 + save.up[2] * 5; ringT = .5; ring.position.set(h.x, h.y + 1, h.z); ring.userData.R = R; ring.visible = true; blip(90, 1400, .28, .25, 'sawtooth'); blip(1400, 60, .5, .2, 'sine');
  for (const c of cars) if (c !== me.car && hyp(c.x - h.x, c.z - h.z) < R) { c.stun = 4.5 + save.up[2]; if (c.role === 'target') c.zaps = (c.zaps || 0) + 1; if (c.role === 'warden') crime(.25, 'Pulsed a warden'); else if (c.role === 'traffic' && Math.random() < .35) crime(.3, 'Pulse reported'); for (let k = 0; k < 3; k++) puff(c.x + rnd(-1, 1), c.y + 1.2, c.z + rnd(-1, 1), '#8ff5e0', 1.2, .6, 2, 1); }
  for (const p of peds) if (hyp(p.x - h.x, p.z - h.z) < R) { p.flee = 5; if (p.cop) { p.stagger = 3.2; me.grab = 0; } } cutCalls(e => hyp(e.x - h.x, e.z - h.z) < R); for (const m of mates) if (m.gc && (m.gc.size || m.gp.size)) sendTo(m.peer, 0, K_PULSE, r2(h.x), r2(h.z), R); if ([...ghosts(), ...ghostTargets()].some(e => hyp(e.x - h.x, e.z - h.z) < R)) me.grab = 0; }
function goTo(p, line, sub) { stopRob(); yieldWardens(); clearCalls(); if (me.jack) endJack(false); for (const q of [...peds]) if (q.cop) dropPed(q); hurtT = 0; keys.Fire = 0; if (me.in) leaveRoom(); if (me.car) { me.car.role = me.car.keep ? 'job' : 'parked'; me.car = null; } me.x = p.x; me.z = p.z; me.y = .2; me.hp = 100; me.down = 0; heat = 0; bust = 0; hero.visible = true; for (const c of [...cars]) if (c.role === 'warden') dropCar(c); toast(line, sub); if (job) failJob(); store(); }
function caught() { const n = Math.min(save.cash, Math.round(80 + save.cash * .12)); save.cash -= n; goTo({ x: cx(6), z: cx(3) + 30 }, 'Caught by the wardens', 'Fined ' + money(n)); }
function patched() { netFell(); const n = Math.min(save.cash, 100); save.cash -= n; goTo(CLINIC, 'Patched up at the clinic', 'Bill ' + money(n)); }
function stepPlayer(dt) { if (me.jack) { jackStep(dt); return; }
  me.charge = Math.min(3, me.charge + dt / 6 * (me.car ? me.car.m.charge : 1)); if (press.KeyE) enter(); if (press.KeyF) pulse();
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - (Math.abs(stick.y) > .2 ? stick.y : 0), s = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0) - (Math.abs(stick.x) > .15 ? stick.x : 0);
  if (me.car) {
    const c = me.car; drive(c, clamp(f, -1, 1), clamp(s, -1, 1), keys.Space, dt); me.x = c.x; me.z = c.z; me.y = c.y;
    if (c.y < -2.2 && !c.K.boat) { me.car = null; hero.visible = true; me.y = -1.6; toast('That one is for the fishes', 'Swim to shore'); c.role = 'sunk'; if (c.keep && job) failJob('The vehicle sank'); }
    if (c.m.heal && c.hp > 0) c.hp = Math.min(c.K.hp, c.hp + c.m.heal * dt);
    if (c.m.float && c.y < -.5 && spd(c) > 3) puff(c.x - Math.sin(c.a) * 2, -1, c.z - Math.cos(c.a) * 2, '#eefaf6', 1.6, .7, .8);
    if (c.slip > 5 && !c.K.boat && c.y < groundY(c.x, c.z) + .2) for (const k of [-1, 1]) if (Math.random() < .5) puff(c.x - Math.sin(c.a) * 1.5 + Math.cos(c.a) * k * .8, c.y + .3, c.z - Math.cos(c.a) * 1.5 - Math.sin(c.a) * k * .8, '#d8d4cc', 1.3, .7, .7);
    if (c.K.boat && spd(c) > 4) puff(c.x - Math.sin(c.a) * 3, -1.1, c.z - Math.cos(c.a) * 3, '#eefaf6', 1.8, .8, .8);
  } else {
    const swim = !me.in && me.y < -.8 && !isLand(me.x, me.z), px = me.x, pz = me.z; if (me.down > 0) { me.down -= dt; } else {
      const l = hyp(f, s); if (l > .1) { const t = yaw + Math.atan2(s, f); let d = ((t - me.a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; me.a += d * Math.min(1, dt * 12); const v = (me.grab > 0 ? .4 : 1) * (swim ? 3.6 : me.in ? (keys.ShiftLeft || keys.ShiftRight ? 5.6 : 3.4) : keys.ShiftLeft || keys.ShiftRight || touch ? 8.6 : 5) * Math.min(1, l); me.x += Math.sin(t) * v * dt; me.z += Math.cos(t) * v * dt; me.ph += dt * v * 1.75; me.run = v; } else me.run = 0;
      if (press.Space && me.y <= Math.max(footY(me.x, me.z), -1.6) + .05) { me.vy = swim ? 3 : 7.5; }
    }
    const h = Math.max(footY(me.x, me.z), -2.3 + Math.sin(clock * 2) * .06); me.vy -= 22 * dt; me.y += me.vy * dt; if (me.in && me.y > room.top - 1.9) { me.y = room.top - 1.9; me.vy = Math.min(0, me.vy); } if (me.y < h) { if (me.vy < -15 && h > -1) { me.hp -= (-me.vy - 14) * 5; me.down = .8; shake = .5; hiss(.2, .4, 500); } me.y = h; me.vy = 0; }
    for (let k = 0; k < 2; k++) { const o = me.in ? pushOut(me.x, me.z, .34, me.y, room.solids) : pushOut(me.x, me.z, .4, me.y); if (o) { me.x += o[0]; me.z += o[1]; } }
    if (me.in && !me.snap && (Math.abs(me.x - me.in.x) > me.in.W / 2 || Math.abs(me.z - me.in.z) > me.in.D / 2)) { me.x = px; me.z = pz; } me.snap = 0;
    if (!me.in) for (const c of cars) if (!c.K.boat && Math.abs(c.y - me.y) < 1.6) { const dx = me.x - c.x, dz = me.z - c.z, lf = dx * Math.sin(c.a) + dz * Math.cos(c.a), ls = dx * Math.cos(c.a) - dz * Math.sin(c.a), L = c.K.L / 2 + .35, W = c.K.W / 2 + .35; if (Math.abs(lf) < L && Math.abs(ls) < W) { const v = spd(c); if (v > 7 && !me.down) { me.hp -= v * 1.7; me.down = 1.3; me.vy = 5; shake = .5; hiss(.2, .4, 500); } if (W - Math.abs(ls) < L - Math.abs(lf)) { const k = Math.sign(ls) * (W - Math.abs(ls)); me.x += Math.cos(c.a) * k; me.z -= Math.sin(c.a) * k; } else { const k = Math.sign(lf) * (L - Math.abs(lf)); me.x += Math.sin(c.a) * k; me.z += Math.cos(c.a) * k; } } }
    hero.position.set(me.x, me.y, me.z); hero.rotation.set(me.down > 0 ? -1.4 : swim ? 1.1 : 0, me.a, 0, 'YXZ'); gait(hero, me.ph, me.run ? (me.run > 6 ? .95 : .6) : 0);
  }
  if (hyp(me.x, me.z) > 980) { const h = here(); h.x *= .995; h.z *= .995; toast('Open water', 'Turn back to the city'); }
  me.hp = Math.min(100, me.hp + dt * (heat ? .6 : 3)); if (me.hp <= 0) patched();
}

// ---- traffic and wardens ----
const lane = (a, b) => { const dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]); return { dx, dz, x: nx(a[0]) - dz * 3.9, z: nx(a[1]) + dx * 3.9 }; };
function aimAt(c, x, z) { const d = Math.atan2(x - c.x, z - c.z) - c.a; return Math.atan2(Math.sin(d), Math.cos(d)); }
function along(c, a, b, ahead) { const l = lane(a, b), t = clamp((c.x - l.x) * l.dx + (c.z - l.z) * l.dz, 0, P); return { x: l.x + l.dx * (t + ahead), z: l.z + l.dz * (t + ahead), t }; }
function unstick(c, dt, th) { if (c.stun) return false; c.stuck = th > .3 && spd(c) < 1 ? c.stuck + dt : Math.max(0, c.stuck - dt * 2); if (c.stuck > 1.3) { c.rev = 1.1; c.stuck = 0; } if (c.rev > 0) { c.rev -= dt; return true; } return false; }
function newTraffic(minD) { const near = NODES.filter(n => { const d = hyp(nx(n[0]) - me.x, nx(n[1]) - me.z); return d >= minD && d < 260; }); if (!near.length) return; const n = pick(near), m = pick(adj[nk(...n)]), l = lane(n, m), t = rnd(14, 60), x = l.x + l.dx * t, z = l.z + l.dz * t; if (cars.some(c => hyp(c.x - x, c.z - z) < 12)) return; const c = addCar(pick(['hatch', 'hatch', 'hatch', 'van', 'sport', 'truck']), x, z, Math.atan2(l.dx, l.dz), pick(PAINT), randomKit(), randomFin()); c.role = 'traffic'; c.from = n; c.to = m; c.vx = l.dx * 8; c.vz = l.dz * 8; }
function nextNode(c) { const o = adj[nk(...c.to)].filter(n => n[0] !== c.from[0] || n[1] !== c.from[1]), n = o.length ? pick(o) : c.from; c.from = c.to; c.to = n; }
function traffic(c, dt, want = 11) { if (c.panic > 0) { c.panic -= dt; want = 21; c.push = .2; }
  let p = along(c, c.from, c.to, 9); if (p.t > P - 10) { if (c.plan) { const n = c.plan.shift(); if (n) { c.from = c.to; c.to = n; } else c.plan = null, nextNode(c); } else nextNode(c); p = along(c, c.from, c.to, 9); }
  const e = aimAt(c, p.x, p.z); let v = Math.abs(e) > .35 ? want * .55 : want; const s = Math.sin(c.a), q = Math.cos(c.a), see = 5 + spd(c) * .75; let block = false;
  if (!(c.push > 0)) { for (const o of cars) if (o !== c && Math.abs(o.y - c.y) < 2) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * q, l = Math.abs(dx * q - dz * s); if (f > 0 && f < see + o.K.L / 2 && l < 1.9) block = true; } if (!me.car) { const dx = me.x - c.x, dz = me.z - c.z, f = dx * s + dz * q; if (f > 0 && f < see + 2 && Math.abs(dx * q - dz * s) < 1.7) block = true; } }
  else c.push -= dt; if (block) { v = 0; c.wait = (c.wait || 0) + dt; if (c.wait > 5) { c.push = 2.5; c.wait = 0; } } else c.wait = 0;
  const vf = c.vf || 0; if (unstick(c, dt, v && !block ? 1 : 0)) drive(c, -.8, -Math.sign(e), 0, dt); else drive(c, clamp((v - vf) * .4, -1, 1), clamp(e * 2.2, -1, 1), 0, dt);
}
function wardenAI(c, dt) {
  if (c.crewOut) { drive(c, c.vf > .5 ? -1 : 0, 0, 1, dt); const q = targetFor(c), d = hyp(q.x - c.x, q.z - c.z); c.see = d < 60; if (!peds.some(p => p.ride === c && !p.dead)) { c.lone = (c.lone || 0) + dt; if (c.lone > 2 || c.crewOut === 0) { c.role = 'parked'; c.wasTraffic = 1; } } return; }
  const h = targetFor(c), d = hyp(h.x - c.x, h.z - c.z); c.think = (c.think || 0) - dt; if (c.think <= 0) { c.think = .4; c.see = d < 90 && clearLine(c.x, c.z, h.x, h.z); if (!c.see) { const a = nearNode(c.x, c.z), r = route(a, nearNode(h.x, h.z)); c.way = r.find(n => hyp(nx(n[0]) - c.x, nx(n[1]) - c.z) > 13) || r[r.length - 1]; if (r[1]) { const n = r[1], m = r[0]; const on = (Math.abs(c.x - nx(n[0])) < 9 && m[0] === n[0]) || (Math.abs(c.z - nx(n[1])) < 9 && m[1] === n[1]); c.way = on || hyp(nx(m[0]) - c.x, nx(m[1]) - c.z) < 9 ? n : m; } } }
  let x = h.x, z = h.z; if (c.see) { const t = Math.min(1, d / 40); x += (h.vx || 0) * t; z += (h.vz || 0) * t; } else if (c.way) { x = nx(c.way[0]); z = nx(c.way[1]); }
  const e = aimAt(c, x, z), foot = c.see && d < (h.car ? 10 : 22) && h.spd < 4, near = Math.abs(e) > .7, th = foot ? (c.vf > 3 ? -1 : 0) : (near && c.vf > 13) || (c.see && h.spd < 6 && c.vf > Math.max(4, d * .55)) ? -.8 : 1;
  if (unstick(c, dt, th)) drive(c, -1, -Math.sign(e), 0, dt); else drive(c, th, clamp(e * 2.4, -1, 1), Math.abs(e) > 1.1 && c.vf > 12, dt);
}
let spawnT = 0;
function stepHeat(dt) {
  const L = Math.ceil(heat), W = cars.filter(c => c.role === 'warden'), h = here(); spawnT -= dt;
  const crew = crewWanted(), top = Math.ceil(Math.max(heat, ...crew.map(q => q.heat))), G_ = ghosts(); if (L && leads() && W.filter(c => c.hp > 0).length + G_.filter(c => hyp(c.x - h.x, c.z - h.z) < 330).length < Math.min(9, [0, 1, 2, 4, 5, 7][top] + crew.length) && spawnT <= 0) { spawnT = 1.6; const o = NODES.filter(n => { const d = hyp(nx(n[0]) - h.x, nx(n[1]) - h.z); return d > 85 && d < 230; }); if (o.length) { const n = pick(o), m = pick(adj[nk(...n)]); const c = addCar('warden', nx(n[0]), nx(n[1]), Math.atan2(m[0] - n[0], m[1] - n[1]), '#f4f2ec'); c.role = 'warden'; } }
  let seen = peds.some(p => p.cop && !p.dead && p.see && p.tg === 'me') || ghostTargets().some(p => !p.dead && p.see && hyp(p.x - h.x, p.z - h.z) < 45), close = me.grab > 0; for (const c of G_) { const d = hyp(c.x - h.x, c.z - h.z); if (!me.in && !c.stun && (d < 34 || (c.see && c.hit === net.me && d < 85))) seen = true; if (d < (me.car ? 9 : 3.2) && !me.in && !c.stun && Math.abs(c.y - h.y) < 3) close = true; } for (const c of W) { const d = hyp(c.x - h.x, c.z - h.z); if (c.stun || c.hp <= 0) { if (d > 130 || (c.hp <= 0 && d > 70)) dropCar(c); continue; } if (!me.in && (d < 34 || (c.see && c.tg === 'me' && d < 85))) seen = true; if (d < (me.car ? 9 : 3.2) && !me.in && Math.abs(c.y - h.y) < 3) close = true; const q = targetFor(c), far = hyp(q.x - c.x, q.z - c.z); if (far > 330 || (!(q.heat > 0) && d > 90)) dropCar(c); }
  if (!L) { bust = 0; return; } seenT = seen ? 0 : seenT + dt; if (seenT > 6) heat = Math.max(0, heat - dt * .3); if (seen && !lockHeat) heat = Math.min(heat > 2 ? 5 : 2, heat + dt * .006); if (!heat) { toast('You lost them'); blip(400, 800, .3, .12); }
  me.grab = Math.max(0, (me.grab || 0) - dt); const slow = me.car ? spd(me.car) < 2.5 : true; bust = close && slow ? bust + dt * (me.car ? 1 : 1.2) : Math.max(0, bust - dt * 1.5); if (bust > 3) caught();
}
let lockHeat = false;

// ---- townsfolk ----
const BLOCKS = []; eachCell((i, j) => { if ('hmptcgvsrnou'.includes(cell(i, j))) BLOCKS.push([cx(i), cx(j)]); });
function addPed(x, z, P = pick(LOOKS)) { if (peds.length > 38) return null; const g = person(P); g.scale.setScalar(rnd(.94, 1.05)); scene.add(g); const p = { g, P, hp: 100, x, z, y: .2, vx: 0, vy: 0, vz: 0, a: rnd(6), ph: rnd(6), down: 0, flee: 0, dir: Math.random() < .5 ? 1 : -1, v: rnd(1.2, 2) }; peds.push(p); return p; }
function dropPed(p) { scene.remove(p.g); peds.splice(peds.indexOf(p), 1); }
function stepPeds(dt) {
  if (peds.length < (touch ? 14 : 24) && Math.random() < .3) { const near = BLOCKS.filter(b => { const d = hyp(b[0] - me.x, b[1] - me.z); return d < 190 && d > 45; }), b = pick(near); if (b) { const s = pick([-1, 1]), t = rnd(-28, 28), v = Math.random() < .5; addPed(b[0] + (v ? s * 29.6 : t), b[1] + (v ? t : s * 29.6)); } }
  for (const p of [...peds]) {
    if (p.held) continue; if (p.calling && !(p.down > 0)) { const t = Math.atan2(me.x - p.x, me.z - p.z); p.a += Math.atan2(Math.sin(t - p.a), Math.cos(t - p.a)) * Math.min(1, dt * 4); detail(p.g, false); p.g.position.set(p.x, p.y, p.z); p.g.rotation.set(0, p.a, 0, 'YXZ'); gait(p.g, 0, 0); phonePose(p.g); for (const c of cars) if (spd(c) > 4 && !c.K.boat && hyp(c.x - p.x, c.z - p.z) < 1.9) { p.down = 3; p.vx = c.vx * .7; p.vz = c.vz * .7; p.vy = 4; p.byMe = c === me.car ? 1 : 0; if (spd(c) > 15) hurt(p, spd(c) * 5.2, 'body', V3(c.vx, 0, c.vz).normalize(), V3(p.x, p.y + 1, p.z)); } continue; }
    if (hyp(p.x - me.x, p.z - me.z) > 220 && !(p.cop && !p.dead && p.H > 0)) { dropPed(p); continue; }
    if (p.cop && !p.dead && p.down <= 0) { copStep(p, dt); if (!peds.includes(p)) continue; for (const c of cars) if (spd(c) > 9 && !c.K.boat && c !== p.ride && hyp(c.x - p.x, c.z - p.z) < 1.9) { p.byMe = c === me.car ? 1 : 0; hurt(p, spd(c) * 6, 'body', V3(c.vx, 0, c.vz).normalize(), V3(p.x, p.y + 1, p.z), 1); } }
    else if (p.down > 0) { if (!p.dead) p.down -= dt; p.vy -= 20 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; const h = p.inside ? room.y : Math.max(-1.8, groundY(p.x, p.z)); if (p.y < h) { p.y = h; p.vy = 0; p.vx *= .9; p.vz *= .9; } const o = p.inside ? pushOut(p.x, p.z, .34, room.y, room.solids) : pushOut(p.x, p.z, .4, 0); if (o) { p.x += o[0]; p.z += o[1]; } if (p.down <= 0) p.flee = 7; }
    else {
      let v = p.v; if (p.flee > 0) { p.flee -= dt; v = 6.5; const t = Math.atan2(p.x - me.x, p.z - me.z); p.a += Math.atan2(Math.sin(t - p.a), Math.cos(t - p.a)) * dt * 5; }
      else { const [i, j] = cellAt(p.x, p.z), X = cx(i), Z = cx(j), lx = p.x - X, lz = p.z - Z, r = 29.6; let tx, tz; if (Math.abs(lx) > Math.abs(lz)) { tx = Math.sign(lx) * r; tz = clamp(lz + p.dir * Math.sign(lx) * 4, -r, r); } else { tz = Math.sign(lz) * r; tx = clamp(lx - p.dir * Math.sign(lz) * 4, -r, r); } const t = Math.atan2(tx - lx, tz - lz); p.a += Math.atan2(Math.sin(t - p.a), Math.cos(t - p.a)) * Math.min(1, dt * 5); }
      const x = p.x + Math.sin(p.a) * v * dt, z = p.z + Math.cos(p.a) * v * dt; if (isLand(x, z)) { p.x = x; p.z = z; } else p.a += 2; const o = pushOut(p.x, p.z, .35, 0); if (o) { p.x += o[0]; p.z += o[1]; } p.y = Math.max(-1, groundY(p.x, p.z)); p.ph += dt * v * 1.8;
      for (const c of cars) { const v = spd(c); if (v < 4 || c.K.boat) continue; const dx = p.x - c.x, dz = p.z - c.z, f = dx * Math.sin(c.a) + dz * Math.cos(c.a), l = dx * Math.cos(c.a) - dz * Math.sin(c.a); if (c === me.car && v > 12 && f > 0 && f < 16 && Math.abs(l) < 4 && !p.flee) p.flee = 2; if (Math.abs(f) < c.K.L / 2 + .3 && Math.abs(l) < c.K.W / 2 + .3) { p.down = 3.5; p.vx = c.vx * .7; p.vz = c.vz * .7; p.vy = 4 + v * .12; hiss(.12, .3, 500); if (v > 15) { p.byMe = c === me.car ? 1 : 0; const d = V3(c.vx, 0, c.vz).normalize(); hurt(p, v * 5.2, pick(['body', 'legL', 'legR', 'armL']), d, V3(p.x, p.y + .9, p.z), v > 24); if (p.dead) { p.vx = c.vx * .7; p.vz = c.vz * .7; p.vy = 4 + v * .12; } } if (c === me.car) crime(.55, 'Knocked someone down'); } }
    }
    detail(p.g, hyp(p.x - cam.position.x, p.z - cam.position.z) > 22);
    p.g.position.set(p.x, p.y + (p.down > 0 ? .17 : 0), p.z); if (p.dead) p.fallT = Math.min(1, p.fallT + dt * 3); p.g.rotation.set(p.dead ? p.tipTo * p.fallT ** 2 : p.down > 0 ? -1.45 : 0, p.a, 0, 'YXZ'); gait(p.g, p.dead ? 1 : p.ph, p.down > 0 ? .3 : p.cop ? p.amp : p.flee > 0 ? .95 : .5); if (p.cop && !p.dead) { if (p.g.gun) p.g.gun.visible = p.H > 2; if (p.see && p.H > 2) aimArms(p.g); else if (p.reach > 0) { p.reach -= dt; p.g.arms[0].rotation.x = p.g.arms[1].rotation.x = -1.45; p.g.arms[0].knee.rotation.x = p.g.arms[1].knee.rotation.x = -.3; } } p.g.visible = !p.hide;
  }
}

// ---- markers and message bottles ----
const goalM = mkMark('#ff7a2f'), jobM = mkMark('#ffd23f'), runM = mkMark('#5fe0c8'), shopM = mkMark('#ffffff');
function setMark(m, p, r = 4) { m.visible = !!p; if (!p) return; const y = p.y !== undefined ? p.y : Math.max(-1.4, groundY(p.x, p.z)); m.position.set(p.x, y, p.z); m.c.scale.set(r, p.tall || 2.2, r); m.d.position.y = 4.4 + Math.sin(clock * 3) * .25; m.d.rotation.y = clock * 2; }
const SPOT = { mags: { x: cx(2) - 8, z: cx(3) + 12 }, shop: { x: cx(2) + 12, z: cx(3) + 6 }, run: { x: cx(3) - 6, z: cx(2) + 4 }, race: { x: cx(5), z: cx(0) + 4 } };
const BOTTLES = [[cx(4), cx(0)], [cx(2) + 24, cx(0) - 10], [cx(1), cx(5) - 26], [cx(4) + 9, cx(1) + 9], [cx(7), cx(2) - 24], [cx(8), cx(3)], [cx(3), cx(8) + 28], [cx(7) + 12, cx(8) + 14], [cx(4), cx(6) + 8], [cx(1) - 28, cx(7) + 28], [cx(8) - 4, cx(5)], [cx(0) + 4, cx(2)], [cx(5), cx(6)], [nx(4), 0, 8], [cx(6), cx(3) + 26]].map(([x, z, y]) => { const b = new Build().geo(cyl(.28, .28, .8, 8), 0, 0, 0, '#5fe0c8').geo(cyl(.1, .2, .4, 8), 0, .55, 0, '#5fe0c8').geo(cyl(.12, .12, .2, 6), 0, .8, 0, '#a97b4c'), m = new T.Mesh(b.done(), matGlow); const q = pushOut(x, z, 1, 0); if (q) { x += q[0] * 1.2; z += q[1] * 1.2; } m.position.set(x, y || Math.max(0, groundY(x, z)) + 1.1, z); scene.add(m); return { x, z, m }; });

// ---- jobs. Each step is {say, at, r, tick}; tick returns true when the step is done ----
let job = null; const own = () => job.car && me.car === job.car, inRing = (p, r = 5) => hyp(me.x - p.x, me.z - p.z) < r;
const jobCar = (kind, x, z, a, col) => { const c = addCar(kind, x, z, a, col); c.role = 'job'; c.keep = 1; return c; };
const go = (say, at, r = 5, need) => ({ say, at, r, tick: () => (!need || own()) && inRing(at, r) && (!me.car || spd(me.car) < 14) });
const getIn = say => ({ say, at: () => job.car, tick: () => own() });
const shake_ = say => ({ say, at: () => null, tick: () => heat <= 0 });
const DOCK = { x: cx(2), z: -22 }, QUAY = { x: cx(6), z: -22 }, PIER = { x: cx(7) - 38, z: cx(8), y: -1.4 };
const JOBS = [
  { n: 'Last ferry, first favour', pay: 400, say: [['Mags', 'Wren Abara. Off the last ferry with one bag and no plan. I know that look.'], ['Mags', 'Take the van to Tomas at the north market. Drive like you own the road.']], start: () => { job.car = jobCar('van', HOME.x + 2, HOME.z + 4, 0, '#2f8f83'); }, steps: [getIn('Get in the green van'), go('Deliver the van to the north market', { x: cx(3), z: cx(2) + 4 }, 6, 1)], end: [['Tomas', 'Every jar intact. Tell Mags I owe her nothing now.']] },
  { n: 'Museum piece', pay: 900, say: [['Mags', 'Dockmaster Vane parks his Kestrel in the city park like a statue. It was my car once.'], ['Mags', 'It has an alarm. Pulse whoever comes and bring it home clean.']], start: () => { job.car = jobCar('sport', cx(4), cx(1), Math.PI, '#e9b44c'); job.car.hot = 1; }, steps: [getIn('Take the gold Kestrel from the park'), shake_('Lose the wardens'), go('Bring the Kestrel to the garage', { x: cx(2), z: cx(3) + 10 }, 6, 1)], end: [['Mags', 'Hello, old girl. Wren, you may have a future here.']] },
  { n: 'Nine stops to noon', pay: 1100, say: [['Tomas', 'Vane has cut the post to the south bank. Nine drops, one clock.'], ['Tomas', 'Any wheels will do. Fast ones will do better.']], start: () => { job.i = 0; job.clock = 165; }, steps: [{ say: () => 'Drop the mail, ' + (9 - job.i) + ' to go', at: () => MAIL[job.i], r: 7, tick: () => { if (inRing(MAIL[job.i], 7.5)) { job.i++; blip(700, 1050, .15, .15); } return job.i > 8; } }], end: [['Tomas', 'Letters on the south bank. You just made a lot of friends.']] },
  { n: 'Dead air', pay: 1500, say: [['Mags', 'One of Vane\'s haulers carries his real ledger. It never stops moving.'], ['Mags', 'Get close and hit it with three pulses. The ledger is in the cab.']], start: () => { const c = addCar('truck', nx(5) - 3.9, nx(1) + 40, 0, '#8f2f35'); c.role = 'target'; c.keep = 1; c.hp = 9999; c.from = [5, 1]; c.to = [5, 2]; job.truck = c; job.clock = 240; }, steps: [{ say: () => 'Pulse the red hauler, ' + (job.truck.zaps || 0) + ' of 3', at: () => job.truck, tick: () => job.truck.zaps >= 3 }, { say: 'Grab the ledger from the hauler', at: () => job.truck, tick: () => { job.truck.stun = 5; return hyp(me.x - job.truck.x, me.z - job.truck.z) < 7; } }, { say: 'Lose the wardens', at: () => null, tick: () => { if (!job.x) { job.x = 1; crime(2, 'Ledger alarm'); } return heat <= 0; } }], end: [['Mags', 'He has been charging the whole city rent on its own harbour. Page after page of it.']] },
  { n: 'Low tide', pay: 1800, say: [['Pell', 'Wren? Pell, from the lighthouse. Vane dumps evidence at low tide. I watch it drift by.'], ['Pell', 'Mags keeps a skiff in the canal. Scoop up four crates and bring them to my pier.']], start: () => { job.car = jobCar('boat', DOCK.x, DOCK.z, -Math.PI / 2, '#f4f2ec'); job.i = 0; }, steps: [getIn('Board the skiff in the canal by the garage'), { say: () => 'Collect the floating crates, ' + job.i + ' of 4', at: () => CRATES[job.i], r: 6, tick: () => { if (own() && inRing(CRATES[job.i], 8)) { job.i++; blip(500, 900, .2, .15); } return job.i > 3; } }, go('Take the crates to the lighthouse pier', PIER, 9, 1)], end: [['Pell', 'Wet paper, but it reads. The rest is in his vault at the Counting House.']] },
  { n: 'The Counting House', pay: 6000, say: [['Mags', 'One night, one vault. Tomas has the cameras. I have the door. You have the nerve.'], ['Mags', 'Stand on the forecourt while the lock turns. Then run for the skiff. Pell has the light on.']], start: () => { job.car = jobCar('boat', QUAY.x, QUAY.z, Math.PI / 2, '#e9b44c'); job.t = 0; }, steps: [go('Go to the Counting House', { x: cx(6), z: cx(3) + 14 }, 6), { say: () => 'Hold the forecourt, ' + Math.ceil(14 - job.t) + ' seconds', at: () => ({ x: cx(6), z: cx(3) + 14 }), r: 11, tick: dt => { if (!job.x) { job.x = 1; lockHeat = true; crime(3, 'Vault alarm'); } if (inRing({ x: cx(6), z: cx(3) + 14 }, 11)) { job.t += dt; bust = 0; } return job.t > 14; } }, getIn('Run to the skiff in the canal'), go('Ride for the lighthouse', PIER, 9, 1)], end: [['Pell', 'Read it out on every station, Wren. All of it.'], ['Mags', 'Vane left on the morning ferry with one bag and no plan. Welcome home.']] }];
const MAIL = [[3, 1], [5, 2], [6, 3], [6, 6], [7, 6], [5, 7], [3, 7], [2, 6], [4, 3]].map(([i, j]) => ({ x: nx(i), z: nx(j) })), CRATES = [[-250, 0], [cx(0) - 30, 20], [cx(0) - 20, cx(6)], [cx(1), cx(8) + 10]].map(([x, z]) => ({ x, z, y: -1.4 }));
const LOOP = [[5, 1], [7, 1], [7, 4], [4, 4], [4, 2], [2, 2], [2, 1], [5, 1]].map(([i, j]) => ({ x: nx(i), z: nx(j) }));
const SIDE = {
  run: () => ({ n: 'Courier run', side: 1, pay: 0, say: [], start: () => { const o = NODES.filter(n => { const d = hyp(nx(n[0]) - me.x, nx(n[1]) - me.z); return d > 170 && d < 560; }), n = pick(o); job.to = { x: nx(n[0]), z: nx(n[1]) }; const len = route(nearNode(me.x, me.z), n).length * P; job.clock = 14 + len / 11; job.pay = Math.round(80 + len * .55); }, steps: [{ say: 'Deliver the parcel before it goes cold', at: () => job.to, r: 7, tick: () => { if (!inRing(job.to, 8)) return false; if (me.car && me.car.m.pay > 1) { job.pay = Math.round(job.pay * me.car.m.pay); job.note = 'Courier run, rack bonus'; } return true; } }], end: [] }),
  race: () => ({ n: 'North loop time trial', side: 1, pay: 0, say: [], start: () => { job.i = 0; job.t = 0; }, steps: [{ say: () => 'Gate ' + (job.i + 1) + ' of 8   ' + job.t.toFixed(1) + ' s', at: () => LOOP[job.i], r: 8, tick: dt => { job.t += dt; if (inRing(LOOP[job.i], 10)) { job.i++; blip(800, 1200, .12, .15); } if (job.i > 7) { const b = !save.best || job.t < save.best; if (b) save.best = job.t; job.pay = b ? 500 : 150; job.note = job.t.toFixed(1) + ' s' + (b ? ', your best yet' : ', best is ' + save.best.toFixed(1) + ' s'); return true; } } }], end: [] }) };
function startJob(d) { job = { d, s: 0, pay: d.pay }; d.start(); talk(...d.say); toast(d.n, d.side ? 'Side work' : 'Job ' + (save.job + 1) + ' of ' + JOBS.length); blip(330, 660, .4, .15); }
function endJob() { lockHeat = false; for (const k of ['car', 'truck']) if (job && job[k]) { job[k].keep = 0; if (job[k] !== me.car) job[k].role = 'parked'; if (job[k].hp > 500) job[k].hp = 100; } job = null; }
function failJob(why) { const n = job.d.n; for (const k of ['car', 'truck']) if (job[k] && job[k] !== me.car && !job[k].gone) { const c = job[k]; job[k] = null; dropCar(c); } endJob(); if (why) toast('Job failed: ' + why, 'Go back to try ' + n + ' again'); }
function winJob() { const j = job; talk(...j.d.end); if (!j.d.side) save.job++; else save.runs++; endJob(); heat = 0; clearCalls(); cash(j.pay, j.note || j.d.n + ' complete'); if (!j.d.side && save.job === JOBS.length) setTimeout(() => toast('The harbour is free', 'Story complete. The city is still yours to roam.'), 3800); [523, 659, 784, 1047].forEach((f, k) => ac && blip(f, f, .3, .14, 'triangle', ac.currentTime + k * .11)); store(); }
const val = v => typeof v === 'function' ? v() : v; let goal = null, near = null;
function stepJob(dt) {
  goal = null; near = null;
  if (job) {
    const s = job.d.steps[job.s]; if (job.clock !== undefined) { job.clock -= dt; if (job.clock <= 0) return failJob('out of time'); } if (job.car && job.car.hp <= 0) return failJob('the vehicle is wrecked');
    if (s.tick(dt)) { job.s++; blip(600, 900, .15, .12); if (job.s >= job.d.steps.length) return winJob(); } const n = job.d.steps[job.s]; goal = val(n.at) || null; $('task').textContent = val(n.say); setMark(goalM, goal && (goal.K ? { x: goal.x, z: goal.z, y: goal.y, tall: .1 } : goal), goal && goal.K ? .1 : n.r || 5); for (const m of [jobM, runM, shopM]) m.visible = false;
  } else {
    goalM.visible = false; const main = save.job < JOBS.length, at = save.job === 2 ? SPOT.run : SPOT.mags; setMark(jobM, main && at, 2.4); setMark(runM, !(save.job === 2) && SPOT.run, 2.4); setMark(shopM, SPOT.shop, 3.4); goal = main ? at : null;
    $('task').textContent = main ? 'Next job: ' + JOBS[save.job].n : 'Free roam: courier runs, time trials, bottles';
    if (main && inRing(at, 5)) near = ['Start job: ' + JOBS[save.job].n, () => startJob(JOBS[save.job])]; else if (inRing(SPOT.run, 5)) near = ['Start a courier run', () => startJob(SIDE.run())]; else if (inRing(SPOT.race, 7)) near = ['Start the north loop time trial', () => startJob(SIDE.race())]; else if (inRing(SPOT.shop, 5)) near = ['Open the garage', openShop];
  }
  if (me.in) near = robPrompt() || rob && [rob.what === 'safe' ? 'Set the pin' : 'Working', () => { }] || (room.door && inRing(room.door, 1.5) ? ['Go outside', goOut] : room.lift && inRing(room.lift, 1.5) ? ['Take the ' + room.lift.n, () => openLift(me.in)] : null); else if (!near && !me.car) { const B = doorNear(), R = B ? null : roofNear(); if (B) near = ['Enter the ' + placeName(B), () => toLevel(B, 0, 1)]; else if (R) near = ['Go back inside', () => openLift(R)]; }
  if (me.jack) near = null; if (near && press.KeyQ) near[1]();
  BOTTLES.forEach((b, k) => { b.m.visible = !save.found.includes(k); if (!b.m.visible) return; b.m.rotation.set(.3, clock * 2, 0); if (hyp(me.x - b.x, me.z - b.z) < 3.4 && Math.abs(me.y + 1 - b.m.position.y) < 4) { save.found.push(k); cash(150, 'Message bottle ' + save.found.length + ' of 15'); if (save.found.length === 15) cash(5000, 'Every bottle found'); } });
}

// ---- garage ----
const UPS = [['Engine tune', 'More speed and pull'], ['Reinforced shell', 'Vehicles take less damage'], ['Pulse coil', 'Wider, longer pulse']];
function openShop() { if (heat && seenT < 2) { toast('Mags shakes her head', 'Lose the wardens first'); return; } mode = 'shop'; free(); for (const m of [goalM, jobM, runM, shopM]) m.visible = false; toastT = 0; $('toast').hidden = true; $('shop').hidden = false; salvage(); drawShop(); }
function reskin(c) { scene.remove(c.g); c.g.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); c.g = carModel(c.kind, c.col, c.kit, c.fin); c.far = undefined; if (c.dents) redent(c); scene.add(c.g); c.m = stats(c.kit); c.mass = c.K.mass * c.m.mass; pose(c, 0); if (c.mine) keepRide(c); }
const keepRide = c => { save.ride = { kind: c.kind, col: c.col, kit: c.kit, fin: c.fin }; for (const o of cars) o.mine = o === c ? 1 : 0; store(); };
function fetchRide(x, z, a) { for (const o of [...cars]) if (o.mine && o !== me.car && !o.keep) dropCar(o); const r = save.ride, c = addCar(r.kind, x, z, a, r.col, r.kit, r.fin || 0); c.mine = 1; return c; }
// Parts on any vehicle you bring in join your collection for good; the rest cost PART each, once.
const PART = 150, owns = (k, p) => !p || save.own.includes(k + '-' + p); let found = '';
function salvage() { const c = me.car; found = ''; if (!c || c.K.boat) return; const got = c.kit.map((p, k) => owns(k, p) ? 0 : (save.own.push(k + '-' + p), CARKIT[k][1][p])).filter(Boolean); if (c.fin && !owns('f', c.fin)) { save.own.push('f-' + c.fin); got.push(FINISH[c.fin][0] + ' finish'); } if (got.length) { found = 'Salvaged: ' + got.join(', '); blip(500, 1100, .25, .2); store(); } }
function drawShop() {
  const c = me.car && !me.car.K.boat ? me.car : null; $('shopcash').textContent = money(save.cash) + ' to spend, ' + save.own.filter(o => o[0] !== 'f').length + ' of 21 parts owned'; $('salv').textContent = found; $('salv').hidden = !found;
  const rows = [['Repair and respray', me.car ? 'Fixes damage, clears your alert' : 'Drive a vehicle in first', 100, !me.car], ...UPS.map((u, k) => [u[0] + (save.up[k] > 2 ? '' : ', level ' + (save.up[k] + 1)), u[1], [600, 1500, 3200][save.up[k]], save.up[k] > 2])];
  $('wares').innerHTML = rows.map((r, k) => `<button id="buy${k}" ${r[3] || r[2] > save.cash ? 'disabled' : ''}><b>${r[0]}</b><span>${r[1]}</span><i>${r[2] ? money(r[2]) : 'Maxed out'}</i></button>`).join('');
  rows.forEach((r, k) => $('buy' + k).onclick = () => { save.cash -= r[2]; blip(500, 1000, .2, .2); if (k) save.up[k - 1]++; else { const v = me.car; if (!v.mine) v.col = pick(PAINT.filter(x => x !== v.col)); clearCalls(); v.dents = null; v.bend = null; reskin(v); v.hp = v.K.hp; v.dead = false; heat = 0; } store(); drawShop(); });
  drawArms();
  $('bench').hidden = $('booth').hidden = !c; $('nopaint').hidden = !!c; $('nobench').hidden = !!c; $('fetch').hidden = !save.ride || !!me.car; if (!c) return;
  const bar = (n, v) => `<span>${n}</span><div class="bar"><i style="width:${clamp(v, 4, 100)}%"></i></div>`; $('stat').innerHTML = bar('Speed', c.K.max * c.m.max * 1.85) + bar('Pull', c.K.acc * c.m.acc * 3) + bar('Grip', c.K.grip * c.m.grip * 7) + bar('Tough', c.K.hp / c.m.dmg / 4);
  $('slots').innerHTML = CARKIT.map((s, k) => `<div><b>${s[0]}</b><small>${EFFECT[k][c.kit[k]][0]}</small><p>${s[1].map((n, p) => `<button id="part${k}${p}" title="${EFFECT[k][p][0]}" aria-pressed="${c.kit[k] === p}" ${!owns(k, p) && save.cash < PART ? 'disabled' : ''}>${n}${owns(k, p) ? '' : ` <i>$${PART}</i>`}</button>`).join('')}</p></div>`).join('');
  CARKIT.forEach((s, k) => s[1].forEach((n, p) => $('part' + k + p).onclick = () => { if (!owns(k, p)) { save.cash -= PART; save.own.push(k + '-' + p); } fit(c, c.kit.map((q, m) => m === k ? p : q)); $('part' + k + p).focus(); }));
  $('fins').innerHTML = FINISH.map((f, k) => `<button id="fin${k}" aria-pressed="${c.fin === k}" ${!owns('f', k) && save.cash < 250 ? 'disabled' : ''}><b>${f[0]}</b><span>${f[1]}</span><i>${owns('f', k) ? '' : '$250'}</i></button>`).join('');
  FINISH.forEach((f, k) => $('fin' + k).onclick = () => { if (!owns('f', k)) { save.cash -= 250; save.own.push('f-' + k); } c.fin = k; fit(c, c.kit); $('fin' + k).focus(); });
  $('cols').innerHTML = COATS.map(([h, n], k) => `<button id="col${k}" style="background:${h}" aria-label="${n}" title="${n}" aria-pressed="${c.col === h}" ${save.cash < 50 && c.col !== h ? 'disabled' : ''}></button>`).join('');
  COATS.forEach(([h], k) => $('col' + k).onclick = () => { if (c.col === h) return; save.cash -= 50; c.col = h; fit(c, c.kit); $('col' + k).focus(); });
  $('mix').onclick = () => fit(c, CARKIT.map((s, k) => pick([0, 1, 2, 3].filter(p => owns(k, p))))); $('keep').textContent = c.mine ? 'Saved as your ride' : 'Save as my ride'; $('keep').disabled = !!c.mine || !!c.keep; $('keep').onclick = () => { keepRide(c); blip(600, 1200, .3, .2); drawShop(); };
}
const COATS = [['#e2562b', 'Tile orange'], ['#f0b23e', 'Saffron'], ['#e9b44c', 'Brass'], ['#7da345', 'Pine'], ['#2f8f83', 'Canal jade'], ['#1f5d57', 'Deep harbour'], ['#3e6f8f', 'Slate blue'], ['#1f3f7a', 'Night ferry'], ['#6a3d7c', 'Fig'], ['#8f2f35', 'Ember red'], ['#c43a2b', 'Signal red'], ['#a7c4b5', 'Sea mist'], ['#f4f2ec', 'Chalk'], ['#5b6468', 'Pumice'], ['#23292b', 'Basalt']];
function fit(c, kit) { c.kit = kit; hiss(.12, .35, 1800); blip(180, 90, .1, .2, 'square'); reskin(c); store(); drawShop(); }
$('fetch').onclick = () => { fetchRide(HOME.x + 14, HOME.z + 12, Math.PI / 2); play(); toast('Your ride is out front'); };
function tab(n) { for (const k of ['parts', 'paint', 'work', 'arms']) { $(k).hidden = k !== n; $('t' + k).setAttribute('aria-pressed', k === n); } } $('tparts').onclick = () => tab('parts'); $('tpaint').onclick = () => tab('paint'); $('twork').onclick = () => tab('work'); $('tarms').onclick = () => tab('arms'); tab('parts');

// ---- map ----
const mapC = document.createElement('canvas'), MW = EDGE * 2, MS = 2.4; mapC.width = mapC.height = MW * MS;
{ // an inked harbour chart: depth rings, sand, blocks, roads with casings, trees and shaded buildings
  const g = mapC.getContext('2d'), C = { h: '#ead9b8', t: '#d5d9d1', m: '#f0d896', p: '#a9c283', d: '#c4c3bb', g: '#b9d8c9', c: '#f2e8cf', b: '#77717c', v: '#b8c27a', s: '#a9cf8a', a: '#c9cac4', r: '#f0dfc0', n: '#bdc293', o: '#a9c283', u: '#b5cd8f', y: '#bdbcb4' }; g.scale(MS, MS); g.translate(EDGE, EDGE); g.fillStyle = '#12504e'; g.fillRect(-EDGE, -EDGE, MW, MW); g.lineJoin = 'round';
  const shore = grow => { g.beginPath(); eachCell((i, j) => { if (C[cell(i, j)]) g.rect(cx(i) - 48 - grow, cx(j) - 48 - grow, 96 + grow * 2, 96 + grow * 2); }); g.moveTo(LIGHT.x + 24 + grow, LIGHT.z); g.arc(LIGHT.x, LIGHT.z, 24 + grow, 0, 7); g.fill(); };
  [[26, '#165a57'], [16, '#1b6763'], [8, '#257871'], [3, '#4a9a8e']].forEach(([k, c]) => { g.fillStyle = c; shore(k); });
  eachCell((i, j) => { if (cell(i, j) !== 'w') return; const x0 = C[cell(i - 1, j)] ? 8 : 0, x1 = C[cell(i + 1, j)] ? 8 : 0, z0 = C[cell(i, j - 1)] ? 8 : 0, z1 = C[cell(i, j + 1)] ? 8 : 0; if (z0 && z1 || x0 && x1) { g.fillStyle = '#257871'; g.fillRect(cx(i) - 40 + x0, cx(j) - 40 + z0, 80 - x0 - x1, 80 - z0 - z1); } });
  eachCell((i, j) => { const t = cell(i, j), X = cx(i), Z = cx(j); if (!C[t]) return; g.fillStyle = C[t]; g.fillRect(X - 40, Z - 40, 80, 80); if (t === 'b') { g.fillStyle = '#8d8791'; for (let k = 0; k < 60; k++) g.fillRect(X + rnd(-38, 38), Z + rnd(-38, 38), 1, 1); } if ('puo'.includes(t)) { g.fillStyle = '#e6dcc0'; g.fillRect(X - 2.5, Z - 32, 5, 64); g.fillRect(X - 32, Z - 2.5, 64, 5); } if (t === 'v') { g.fillStyle = '#7f9448'; for (let k = 0; k < 8; k++) g.fillRect(X - 26, Z - 24 + k * 4.6, 52, 2); } if (t === 's') { g.fillStyle = '#e2562b'; g.fillRect(X - 26, Z - 21, 52, 42); g.fillStyle = '#7fb35c'; g.fillRect(X - 17, Z - 12, 34, 24); g.strokeStyle = '#fff'; g.lineWidth = .8; g.strokeRect(X - 16, Z - 11, 32, 22); } if (t === 'a') { g.fillStyle = '#6f7476'; g.fillRect(X - 32, Z + 2, 64, 16); g.fillStyle = '#fff'; for (let k = -28; k < 30; k += 8) g.fillRect(X + k, Z + 9.5, 4, 1); } if (t === 'r') { g.fillStyle = '#4fbcc0'; g.fillRect(X - 1, Z + 2, 21, 12); } if (t === 'n') { g.strokeStyle = '#8d8472'; g.lineWidth = 3; g.strokeRect(X - 25, Z - 25, 50, 50); } });
  g.fillStyle = '#8fa878'; g.beginPath(); g.arc(LIGHT.x, LIGHT.z, 23, 0, 7); g.fill();
  const roads = (w, c) => { g.fillStyle = c; for (const [i, j] of NODES) { if (edgeH(i, j)) g.fillRect(nx(i) - w, nx(j) - w, P + w * 2, w * 2); if (edgeV(i, j)) g.fillRect(nx(i) - w, nx(j) - w, w * 2, P + w * 2); } }; roads(8.5, '#8b8577'); roads(7, '#fffdf6'); g.fillStyle = '#d9a441'; for (const b of BRIDGES) for (const s of [-1, 1]) b.ax ? g.fillRect(b.x + s * 7.5 - 1, b.z - b.hl, 2, b.hl * 2) : g.fillRect(b.x - b.hl, b.z + s * 7.5 - 1, b.hl * 2, 2);
  for (const q of solidList) if (q.x1 - q.x0 === .5 && q.h === 5) { const x = (q.x0 + q.x1) / 2, y = (q.z0 + q.z1) / 2; g.fillStyle = '#5b7f4a'; g.beginPath(); g.arc(x + .5, y + .7, 2.5, 0, 7); g.fill(); g.fillStyle = '#7fa562'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  const tint = { t: '#7f9a9c', m: '#d9a441', d: '#8f9694', g: '#2f8f83', c: '#2f8f83', light: '#e2562b', a: '#7f9a9c', y: '#8f9694', r: '#d9786a', n: '#a39a88', o: '#5f8f95', u: '#a5583c' }; for (const B of BUILDINGS) { const s = Math.min(7, 1 + B.H * .11); g.fillStyle = 'rgba(40,46,44,.28)'; g.fillRect(B.x - B.W / 2 + s * .5, B.z - B.D / 2 + s * .5, B.W + s * .4, B.D + s * .4); g.fillStyle = tint[B.kind] || '#cf8a63'; g.fillRect(B.x - B.W / 2, B.z - B.D / 2, B.W, B.D); g.fillStyle = 'rgba(255,255,255,.22)'; if (B.roof) B.W > B.D ? g.fillRect(B.x - B.W / 2, B.z - B.D / 2, B.W, B.D / 2) : g.fillRect(B.x - B.W / 2, B.z - B.D / 2, B.W / 2, B.D); else if (B.up) g.fillRect(B.x - B.up.W / 2, B.z - B.up.W / 2, B.up.W, B.up.W); g.strokeStyle = 'rgba(50,40,34,.55)'; g.lineWidth = .5; g.strokeRect(B.x - B.W / 2, B.z - B.D / 2, B.W, B.D); }
}
// name, block across, block down, 1 for a district that always shows
const PLACES = [['Old Quarter', 1.5, 1.1, 1], ['High Terraces', 5.5, 1.6, 1], ['Dockside', 1.6, 5.6, 1], ['Lower Town', 4.6, 7.1, 1], ['Northgate', 4.5, -1.1, 1], ['Westhaven', -2, 2, 1], ['Eastmole', 9.6, 1, 1], ['Southshore', 4, 10.5, 1], ['The Cut', 5, 4], ['Lantern Park', 4, 1], ['North Market', 3, 2], ['Counting House', 6, 3], ["Mags's garage", 2, 3], ["Tanner's Green", 3, 6], ['South Market', 5, 6], ['Black Strand', 3.5, 0], ["Pell's Light", 7, 8.4], ['Vine Hill', 1.4, -1.8], ['Star Park', 3, -2], ['Northgate Arena', 6, -2], ['Harbour College', 7, -1.5], ['Gate Market', 4, -1.4], ['Grand Cinder Hotel', -1, 2.4], ['Shipyard', -1.5, 5.5], ['Salt Row', -1.5, 7], ['Airfield', 9.5, 2], ['Old Fort', 10, 3], ['East Arena', 10, 5], ['Mole Market', 9, 6], ['Orchard End', 9.5, 7], ['South Vines', .6, 10], ['Lido Hotel', 4, 10], ['South College', 7, 10.4], ['Lookout Park', 4, 11.1]].map(([n, i, j, d]) => [n, cx(i), cx(j), d]);
let way = null; const mv = { x: 0, z: 0, k: 1, s: 1, moved: 0 }; // where the big map is looking, and how close
const mapAt = e => { const r = $('bigmap').getBoundingClientRect(); return { x: mv.x + (e.clientX - r.left - r.width / 2) / mv.s, z: mv.z + (e.clientY - r.top - r.height / 2) / mv.s }; }, mapZoom = (f, e) => { const a = e && mapAt(e), k = clamp(mv.k * f, 1, 8); mv.s *= k / mv.k; mv.k = k; if (a) { const b = mapAt(e); mv.x += a.x - b.x; mv.z += a.z - b.z; } mapClamp(); }, mapClamp = () => { const m = EDGE * (1 - .75 / mv.k); mv.x = clamp(mv.x, -m, m); mv.z = clamp(mv.z, -m, m); };
{ // one finger or the mouse drags, two fingers pinch, a tap sets the waypoint
  const m = $('bigmap'), tips = new Map(), mid = () => { const a = [...tips.values()], p = a[0], q = a[1] || p; return { clientX: (p[0] + q[0]) / 2, clientY: (p[1] + q[1]) / 2, gap: hyp(p[0] - q[0], p[1] - q[1]) }; }; m.addEventListener('wheel', e => { e.preventDefault(); mapZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e); }, { passive: false }); 
  m.addEventListener('pointerdown', e => { if (tips.size > 1) return; tips.set(e.pointerId, [e.clientX, e.clientY]); mv.moved = tips.size > 1 ? 99 : 0; m.setPointerCapture(e.pointerId); });
  m.addEventListener('pointermove', e => { if (!tips.has(e.pointerId)) return; const a = mid(); tips.set(e.pointerId, [e.clientX, e.clientY]); const b = mid(), dx = b.clientX - a.clientX, dy = b.clientY - a.clientY; mv.moved += Math.abs(dx) + Math.abs(dy); mv.x -= dx / mv.s; mv.z -= dy / mv.s; if (a.gap > 12 && b.gap > 12) mapZoom(b.gap / a.gap, b); else mapClamp(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) m.addEventListener(n, e => { if (!tips.delete(e.pointerId) || tips.size || mv.moved >= 6 || n !== 'pointerup') return; const p = mapAt(e); way = way && hyp(way.x - p.x, way.z - p.z) < 14 / mv.s ? null : p; pathT = 0; blip(700, 900, .1, .12); });
  if (touch) $('maphead').lastElementChild.textContent = 'Pinch to zoom, drag to move, tap to set a waypoint.';
  $('mapin').onclick = () => mapZoom(1.5); $('mapout').onclick = () => mapZoom(1 / 1.5); $('mapme').onclick = () => { const h = here(); mv.x = h.x; mv.z = h.z; mapZoom(Math.max(1, 3.2 / mv.k)); mv.x = h.x; mv.z = h.z; mapClamp(); }; }
let path = [], pathT = 0;
const builtNear = () => BUILDINGS.filter(B => Math.abs(B.x - me.x) < 95 && Math.abs(B.z - me.z) < 95 && hyp(B.x - me.x, B.z - me.z) < (robKind(B) === 'shop' ? 48 : 95));
function drawMap(cv, big) {
  if (big) { const q = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * q), h = Math.round(cv.clientHeight * q); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } mv.s = Math.min(cv.clientWidth, cv.clientHeight) / MW * mv.k; }
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, q = big ? W / cv.clientWidth : 1, z = big ? mv.s * q : W / 230, h = here(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12504e'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); if (!big) g.rotate(yaw + Math.PI); g.scale(z, z); big ? g.translate(-mv.x, -mv.z) : g.translate(-h.x, -h.z);
  g.drawImage(mapC, -EDGE, -EDGE, MW, MW); const u = big ? q / z * 1.15 : 1 / z * W / 190;
  const dest = way || goal; if (dest && path.length && !(me.car && me.car.K.boat)) { g.strokeStyle = '#ff6a1f'; g.lineWidth = 5 * u; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x, h.z); path.forEach(n => g.lineTo(nx(n[0]), nx(n[1]))); g.lineTo(dest.x, dest.z); g.stroke(); }
  if (big) { g.textAlign = 'center'; g.lineJoin = 'round'; for (const B of BUILDINGS) if (save.seen.includes(B.id)) { g.fillStyle = '#fff'; g.beginPath(); g.arc(B.x, B.z, 2 * u, 0, 7); g.fill(); } for (const [n, x, y, d] of PLACES) { if (d ? mv.k > 3.4 : mv.k < 1.75) continue; g.font = `${d ? 800 : 600} ${(d ? 17 : 14) * q / z}px "Saira Condensed","Arial Narrow",sans-serif`; g.lineWidth = 4 * q / z; g.strokeStyle = '#12302fe0'; g.strokeText(n, x, y); g.fillStyle = d ? '#ffe9a8' : '#fff'; g.fillText(n, x, y); } }
  const dot = (p, c, r) => { let { x, z: y } = p; if (!big) { const dx = x - h.x, dz = y - h.z, d = hyp(dx, dz), m = 98; if (d > m) { if (p.soft) return; x = h.x + dx / d * m; y = h.z + dz / d * m; } } g.fillStyle = c; g.strokeStyle = '#10201f'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(x, y, r * u, 0, 7); g.fill(); g.stroke(); };
  if (!job) { dot(SPOT.run, '#5fe0c8', 5); dot(SPOT.shop, '#fff', 5); dot(SPOT.race, '#e77fae', 5); } if (big) BOTTLES.forEach((b, k) => save.found.includes(k) || dot(b, '#5fe0c8', 2.5)); for (const c of calls) if (c.t) dot({ x: c.e.x, z: c.e.z }, '#ff7a2f', 5); for (const c of cars) if ((c.role === 'warden' || c.role === 'ghost') && (heat || c.ghost)) dot({ x: c.x, z: c.z, soft: 1 }, '#e0261a', 4.5); if (way) dot(way, '#e77fae', 7); for (const m of mates) if (m.tx !== undefined) dot(m, '#8ff5e0', 5.5); for (const B of big ? BUILDINGS : builtNear()) { const k = robKind(B); if (!k || (big && k === 'shop' && mv.k < 2)) continue; const r = (k === 'shop' ? 3.6 : 7) * u, full = ready(B.id + '-0' + (k === 'bank' ? 'v' : k === 'jewel' ? 'c0' : 't')); g.save(); g.translate(B.x, B.z); if (!big) g.rotate(-yaw - Math.PI); g.fillStyle = full ? (k === 'bank' ? '#ffd23f' : k === 'jewel' ? '#e3a6ff' : '#fff') : '#8b9190'; g.strokeStyle = '#10201f'; g.lineWidth = 1.4 * u; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#10201f'; g.textAlign = 'center'; g.font = `800 ${r * 1.7}px "Saira Condensed","Arial Narrow",sans-serif`; g.fillText('$', 0, r * .6); g.restore(); } if (goal) dot(goal, job ? '#ff7a2f' : '#ffd23f', 6.5);
  g.save(); g.translate(h.x, h.z); g.rotate(-(me.car ? me.car.a : me.a)); g.scale(u, u); g.fillStyle = '#fff'; g.strokeStyle = '#10201f'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 10); g.lineTo(7, -7); g.lineTo(0, -3); g.lineTo(-7, -7); g.closePath(); g.stroke(); g.fill(); g.restore();
  if (!big) { g.setTransform(1, 0, 0, 1, 0, 0); const v = g.createRadialGradient(W / 2, H / 2, W * .32, W / 2, H / 2, W * .5); v.addColorStop(0, '#071a1900'); v.addColorStop(1, '#071a19a8'); g.fillStyle = v; g.fillRect(0, 0, W, H); }
}

// ---- camera ----
const eye = new T.Vector3(0, 60, 0), aim = new T.Vector3(), head = new T.SpotLight('#fff1cf', 0, 60, .55, .6, 1.2); scene.add(head, head.target);
function camera(dt) {
  const h = here(), c = me.car; lookT += dt; if (c && lookT > 1.4 && spd(c) > 3) { const t = (c.vf < -2 ? c.a + Math.PI : c.a); yaw += Math.atan2(Math.sin(t - yaw), Math.cos(t - yaw)) * Math.min(1, dt * 3.2); pitch += (.24 - pitch) * dt * 2; }
  const gunUp = armed() && !c, side = gunUp ? (me.in ? .42 : .6) : 0; let D = c ? 6.4 + c.K.L * .55 + spd(c) * .045 : 5.2; if (me.in) D = 3.1; if (gunUp) D = lerp(me.in ? 2.4 : 3.6, 1.7, G.aimK); const tx = h.x - Math.cos(yaw) * side, ty = h.y + (c ? 1.7 : me.in ? 1.6 : 1.75), tz = h.z + Math.sin(yaw) * side, sx = -Math.sin(yaw) * Math.cos(pitch), sy = Math.sin(pitch), sz = -Math.cos(yaw) * Math.cos(pitch);
  for (let d = me.in ? .5 : 1; d < D; d += me.in ? .15 : .4) { const x = tx + sx * d, y = ty + sy * d, z = tz + sz * d; if (me.in ? y > room.top - .2 || room.solids.some(s => !s.see && y < s.h && x > s.x0 - .2 && x < s.x1 + .2 && z > s.z0 - .2 && z < s.z1 + .2) : solidsAt(x, z).some(s => s.x1 - s.x0 > 1 && y < s.h && x > s.x0 - .3 && x < s.x1 + .3 && z > s.z0 - .3 && z < s.z1 + .3)) { D = me.in ? Math.max(.45, d - .15) : Math.max(1.2, d - .5); break; } }
  const w = new T.Vector3(tx + sx * D, me.in ? clamp(ty + sy * D, room.y + .3, room.top - .2) : Math.max(ty + sy * D, Math.max(-1, footY(tx + sx * D, tz + sz * D)) + .5), tz + sz * D); eye.lerp(w, 1 - Math.exp(-dt * (c ? 11 : 18))); if (eye.distanceTo(w) > (me.in ? 5 : 25) || me.cut !== (me.in || 0)) { eye.copy(w); me.cut = me.in || 0; } hero.visible = !c && eye.distanceTo(aim.set(h.x, ty, h.z)) > .8 && !(G.aimK > .8 && armed() && save.guns.cur === 3); cam.position.copy(eye); if (shake > 0 && !calm) { cam.position.x += rnd(-1, 1) * shake * .3; cam.position.y += rnd(-1, 1) * shake * .3; } shake = Math.max(0, shake - dt * 2);
  aim.set(tx, ty + .3, tz); cam.lookAt(aim); const fov = G.aimK > .3 && armed() ? (WEAPONS[save.guns.cur].zoom || 44) : (me.in ? 72 : 60) + (c ? Math.min(16, spd(c) * .34) : 0); if (Math.abs(cam.fov - fov) > .1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * (G.aimK > .1 || cam.fov < 50 ? 12 : 4)); cam.updateProjectionMatrix(); }
  head.intensity = c ? world.night * 160 * c.m.lamp : 0; head.distance = c ? 60 * Math.sqrt(c.m.lamp) : 60; if (c) { const s = Math.sin(c.a), q = Math.cos(c.a); head.position.set(c.x + s * 1.6, c.y + 1.4, c.z + q * 1.6); head.target.position.set(c.x + s * 18, c.y - .5, c.z + q * 18); }
}

// ---- HUD ----
let hudT = 0, cashShown = save.cash, areaNow = '', areaT = 0; const distText = d => d < 12 ? '' : d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m';
const arc = (id, k, low) => { const e = $(id), v = clamp(k, 0, 1) * 100; e.style.strokeDasharray = v.toFixed(1) + ' 200'; e.style.opacity = v < .6 ? 0 : 1; if (low !== undefined) e.classList.toggle('low', !!low); };
function areaName(h) { let n = '', b = 58; for (const [k, x, z, big] of PLACES) { const d = hyp(x - h.x, z - h.z) * (big ? 1 : .8); if (d < b) { b = d; n = k; } } if (n && n !== areaNow) { areaNow = n; areaT = clock + 4.5; $('area').textContent = n; } $('area').classList.toggle('on', clock < areaT); } // name a place as you come into it
$('ring').querySelector('#north').style.transformOrigin = '110px 110px'; $('alert').innerHTML = '<i></i>'.repeat(5);
function hud(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true; talkT -= dt; if (talkT <= 0) { const l = talkQ.shift(); $('talk').hidden = !l; if (l) { const f = faceFor(l[0]); $('face').hidden = !f; if (f) $('face').src = f; $('who').textContent = l[0]; $('line').textContent = l[1]; talkT = 2.2 + l[1].length * .048; blip(300, 380, .07, .08); } }
  hudT -= dt; if (hudT > 0) return; hudT = .05; const h = here(), c = me.car, H = Math.floor(world.hour), M = Math.floor(world.hour % 1 * 60); if (Math.abs(save.cash - cashShown) < 2) cashShown = save.cash; else cashShown += (save.cash - cashShown) * .22; $('cash').textContent = money(cashShown); $('dist').textContent = goal && !me.in ? distText(hyp(goal.x - h.x, goal.z - h.z)) : ''; $('time').textContent = String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0');
  const L = Math.ceil(heat); [...$('alert').children].forEach((n, k) => n.className = k < L ? (seenT > 6 && clock * 3 % 1 < .5 ? 'dim' : 'on') : ''); $('alertt').textContent = callLeft() < 90 ? 'Calling the wardens: ' + Math.ceil(callLeft()) : !L ? '' : bust > .3 ? 'Move! They have you' : seenT > 6 ? 'Losing them' : 'Wardens in pursuit'; $('alert').classList.toggle('none', !L); arc('hp', me.hp / 100, me.hp < 30); $('north').style.transform = `rotate(${yaw + Math.PI}rad)`; areaName(h); gunHud(); robHud(); arc('pw', me.charge / 3); $('car').hidden = !c; if (c) { $('speed').textContent = Math.round(spd(c) * 3.6); arc('chp', c.hp / c.K.hp, c.hp < c.K.hp * .35); arc('sp', spd(c) / (c.K.max * 1.25)); $('fm').textContent = STATIONS[station]; }
  $('clockdown').hidden = !(job && job.clock !== undefined); if (job && job.clock !== undefined) { $('clockdown').textContent = Math.floor(job.clock / 60) + ':' + String(Math.floor(job.clock % 60)).padStart(2, '0'); $('clockdown').classList.toggle('low', job.clock < 15); }
  const k = near ? ['Q', near[0]] : !c && nearCar() ? ['E', 'Get in the ' + nearCar().K.n] : null; $('hint').hidden = !k; if (k) { $('hintk').textContent = k[0]; $('hintt').textContent = k[1]; $('hint').dataset.go = k[0]; }
  pathT -= .05; if (pathT <= 0) { pathT = .6; if (way && hyp(way.x - h.x, way.z - h.z) < 12) { way = null; toast('You have arrived'); } const to = way || goal; path = to ? route(nearNode(h.x, h.z), nearNode(to.x, to.z)) : []; if (path[1] && hyp(nx(path[1][0]) - h.x, nx(path[1][1]) - h.z) < P) path.shift(); } drawMap($('mini')); if (mode === 'map') drawMap($('bigmap'), 1);
}
$('hint').addEventListener('click', e => { press['Key' + e.currentTarget.dataset.go] = 1; });
function sounds() {
  if (!ac) return; const c = me.car, t = ac.currentTime, on = mode === 'play', S = (p, v) => p.setTargetAtTime(v, t, .06); if (c && c.hp > 0 && on) { const v = spd(c), g = v / 11 % 1 * .6 + Math.min(1, v / 40); S(snd.e1.frequency, (c.K.boat ? 60 : 48) + g * 85); S(snd.e2.frequency, 24 + g * 42); S(snd.engF.frequency, 300 + g * 900); S(snd.engG.gain, .07 + (keys.KeyW ? .05 : 0)); } else S(snd.engG.gain, 0);
  S(snd.rainG.gain, on ? world.rain * (me.in ? .016 : .05) : 0); S(snd.skidG.gain, c && on && !c.K.boat && c.slip > 5 ? Math.min(.16, c.slip * .012) : 0); let d = 999; for (const w of cars) if ((heat || w.ghost) && (w.role === 'warden' || w.role === 'ghost') && !w.stun) d = Math.min(d, hyp(w.x - me.x, w.z - me.z)); S(snd.sirG.gain, on && d < 150 ? .09 * (1 - d / 150) : 0); snd.sir.frequency.setTargetAtTime(clock * 1.6 % 1 < .5 ? 520 : 690, t, .05); radio(on && c);
}

// ---- menus ----
const free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
function play() { mode = 'play'; for (const k of ['title', 'pause', 'map', 'shop', 'lift', 'online', 'look']) $(k).hidden = true; endTour(); document.documentElement.classList.remove('paused'); $('hud').hidden = false; startSound(); $('view').focus(); }
function pause(m = 'pause') {
  closeWheel(1); if (mode === 'title') endTour(); $('pause').hidden = true; mode = m; free(); $(m).hidden = false; document.documentElement.classList.add('paused');
  if (m === 'pause') { $('stats').innerHTML = [['jobs done', Math.min(save.job, 6) + ' / 6'], ['bottles found', save.found.length + ' / 15'], ['side runs', save.runs], ['buildings seen', save.seen.length + ' / ' + BUILDINGS.length], ['stolen', money(save.loot || 0)], ['cash', money(save.cash)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('mypic').src = portrait(myLook_); $('pause').querySelector('.main').focus(); } store();
}
initNet(); initLook(); $('gonet').onclick = $('pausenet').onclick = openNet; $('nettop').onclick = openNet;
$('go').onclick = () => { play(); if (!save.job && !job) { eye.set(me.x, 5, me.z + 9); yaw = Math.PI; toast('Port of Cindermouth', 'Meet Mags at the yellow marker'); } }; $('go').textContent = save.job || save.cash !== 150 ? 'Continue' : 'Play';
document.querySelectorAll('[data-back]').forEach(b => b.onclick = play); $('gunb').onclick = () => { if (wheel.open) { closeWheel(1); wheel.sticky = 0; } else if (mode === 'play') { wheel.sticky = 1; openWheel(); } }; $('mapb').onclick = $('pausemap').onclick = () => pause('map'); $('pauseb').onclick = () => pause();
const gfxText = () => { const n = gfx.want === 'auto' ? 'Auto, ' + gfx.q.n.toLowerCase() : gfx.q.n; for (const k of ['gfx', 'gfxt']) $(k).innerHTML = `Graphics<small>${n}</small>`; }; gfxText(); $('gfx').onclick = $('gfxt').onclick = () => { const o = ['auto', ...ORDER]; gfxWant(o[(o.indexOf(gfx.want) + 1) % o.length]); scale = fullScale(); size(); gfxText(); }; // steps through Auto, Low, Medium, High and Ultra
for (const id of ['title', 'pause']) $(id).addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; const b = [...$(id).querySelectorAll('.menu button:not(:disabled)')], k = b.indexOf(document.activeElement); b[(k + d + b.length) % b.length].focus(); e.preventDefault(); });
const goreText = () => { $('gore').textContent = save.gore === 0 ? 'Gore: off' : 'Gore: on'; }; goreText(); $('gore').onclick = () => { save.gore = save.gore === 0 ? 1 : 0; if (!save.gore) clearGore(); goreText(); store(); };
$('mute').onclick = () => { if (!ac) return; const off = snd.out.gain.value > .1; snd.out.gain.value = off ? 0 : .55; $('mute').textContent = off ? 'Sound on' : 'Sound off'; };
let sure = 0; $('wipe').onclick = () => { if (!sure) { sure = 1; $('wipe').textContent = 'Erase everything?'; setTimeout(() => { sure = 0; $('wipe').textContent = 'New game'; }, 3000); return; } if (job) failJob(); save = { ...FRESH, found: [], up: [0, 0, 0], own: [], ride: null, seen: [], robbed: {}, loot: 0, guns: freshGuns(), gore: save.gore, look: save.look }; clearGore(); draw(-1); for (const c of cars) c.mine = 0; world.hour = FRESH.hour; talkQ = []; goTo({ x: HOME.x + 7, z: HOME.z + 10 }, 'Port of Cindermouth', 'Meet Mags at the yellow marker'); play(); };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !touch && document.hasFocus()) pause(); });

// ---- start the world ----
if (save.ride && KINDS[save.ride.kind]) fetchRide(HOME.x + 14, HOME.z + 12, Math.PI / 2); else addCar('hatch', HOME.x + 14, HOME.z + 12, Math.PI / 2, '#f0b23e'); addCar('boat', DOCK.x + 26, DOCK.z, Math.PI / 2, '#2f8f83'); addCar('boat', cx(5), 24, Math.PI / 2, '#e2562b'); addCar('sport', cx(7) + 26, cx(2) + 26, Math.PI, '#8f2f35'); addCar('van', cx(2) - 20, cx(5) + 24, 0);
const mags = person(MAGS); mags.position.set(SPOT.mags.x - 3, .2, SPOT.mags.z - 2); mags.rotation.y = .9; scene.add(mags);
for (let k = 0; k < 60 && cars.length < 20; k++) newTraffic(25);
function step(dt) {
  stepChase(dt); clock += dt; world.hour = (world.hour + dt / 38) % 24; stepPlayer(dt); if (Math.random() < .2 && cars.filter(c => c.role === 'traffic').length < (touch ? 12 : 20)) newTraffic(110);
  for (const c of [...cars]) { if (c.net) continue; const d = hyp(c.x - me.x, c.z - me.z); if (c.role === 'traffic') { if (d > 280 || c.y < -3 || (c.hp <= 0 && d > 80)) { dropCar(c); continue; } c.hp > 0 ? traffic(c, dt) : drive(c, 0, 0, 0, dt); } else if (c.role === 'target') { traffic(c, dt, d < 60 ? 19 : 12); } else if (c.role === 'warden') wardenAI(c, dt); else if (c !== me.car) { drive(c, 0, 0, 0, dt); if (c.role === 'sunk' && c.y < -8) dropCar(c); else if (c.wasTraffic && !c.mine && d > 200) dropCar(c); } if (c === me.car) c.wasTraffic = c.wasTraffic || !c.keep; if (c.hp < c.K.hp * .35 && Math.random() < .12) puff(c.x + Math.sin(c.a) * 1.5, c.y + 1.1, c.z + Math.cos(c.a) * 1.5, c.hp <= 0 ? '#3a3636' : '#b5b0aa', 1.3, 1.2, 2.4); }
  carHits(); stepHeat(dt); stepPeds(dt); stepCalls(dt); stepRob(dt); stepGuns(dt); stepJob(dt);
  for (const c of cars) if (!c.net) pose(c, dt); gait(mags, 0, 0); mags.arms[0].rotation.x = -.35 + Math.sin(clock * 1.3) * .06; mags.arms[0].knee.rotation.x = -1.2 + Math.sin(clock * 2.1) * .22;
}
// ---- the title screen wanders round the city: each shot has an hour, a start, an end, and where to look ----
const SHOTS = [[18.55, [nx(5) + 15, 3.4, 30], [nx(5) + 4, 5.4, 26], [nx(5) - 60, 7, -40], 50], [23.2, [cx(3) - 24, 1.4, cx(2) + 6], [cx(3) - 14, 1.7, cx(2) + 3], [cx(3) + 12, 3.2, cx(2) - 4], 58, 0, 1], [19.55, [cx(7) - 78, 4, cx(8) + 50], [cx(7) - 58, 6, cx(8) + 58], [cx(7), 15, cx(8)], 46], [9.2, [nx(3) + 30, 40, 128], [nx(3) - 6, 48, 112], [nx(4) + 26, 6, -60], 46], [22.3, [nx(6) + 1.4, 1.5, nx(4) - 4], [nx(6) + 1.4, 2.6, nx(4) - 22], [nx(6) - 2, 11, nx(3) + 4], 58, 1], [18.35, [nx(3) - 2.6, 1.3, -118], [nx(3) + 1.6, 1.7, -134], [nx(3) + 1, 4.6, -190], 50, 0, 1], [8.1, [cx(1) + 36, 3.4, cx(5) + 34], [cx(1) + 27, 7.5, cx(5) + 38], [cx(1) - 12, 9, cx(5) - 8], 54]];
const tour = { on: false, k: 0, t: 0, at: new T.Vector3(), from: new T.Vector3(), to: new T.Vector3(), look: new T.Vector3(), keep: null };
function nextShot(k) { tour.k = k % SHOTS.length; tour.t = 0; const [h, a, b, l, f, rain = 0, wet = rain] = SHOTS[tour.k]; world.hour = h; world.force = rain; world.wet = wet; tour.from.set(...a); tour.to.set(...b); tour.look.set(...l); tour.at.set(lerp(a[0], l[0], .35), 0, lerp(a[2], l[2], .35)); me.x = tour.at.x; me.z = tour.at.z; cam.fov = f; cam.updateProjectionMatrix(); for (const c of [...cars]) if (c.role === 'traffic' && hyp(c.x - me.x, c.z - me.z) > 240) dropCar(c); for (let n = 0; n < 50 && cars.filter(c => c.role === 'traffic').length < 14; n++) newTraffic(12); for (const p of [...peds]) if (hyp(p.x - me.x, p.z - me.z) > 150) dropPed(p); for (const [x, z] of BLOCKS) if (hyp(x - me.x, z - me.z) < 90) for (let n = 0; n < 3; n++) { const s = pick([-1, 1]), t = rnd(-26, 26), v = Math.random() < .5; addPed(x + (v ? s * 29.6 : t), z + (v ? t : s * 29.6)); } fade(); }
function startTour() { if (tour.on) return; tour.on = true; tour.keep = { x: me.x, z: me.z, hour: world.hour }; nextShot(save.job || save.runs ? Math.floor(rnd(SHOTS.length)) : 0); }
function endTour() { if (!tour.on) return; tour.on = false; world.force = null; world.wet = world.rain = shower(); me.x = tour.keep.x; me.z = tour.keep.z; world.hour = tour.keep.hour; for (const p of [...peds]) dropPed(p); hero.position.set(me.x, .2, me.z); cam.fov = 60; cam.updateProjectionMatrix(); }
function stepTour(dt) { startTour(); clock += dt; tour.t += dt; if (tour.t > 11 && !calm) nextShot(tour.k + 1); const k = calm ? .5 : ease(tour.t / 11.5 * .9 + .05); cam.position.lerpVectors(tour.from, tour.to, k); cam.lookAt(tour.look); hero.visible = false; for (const c of cars) { if (c.role === 'traffic') traffic(c, dt); pose(c, dt); } stepPeds(dt); for (const m of [goalM, jobM, runM, shopM]) m.visible = false; }
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); try { tick(now); } finally { for (const k in press) delete press[k]; }
}
function tick(now) {
  if (!document.documentElement.classList.contains('playing')) { last = now; return; } // reading the website: the game holds still
  const raw = (now - last) / 1000; last = now; if (gfxPace(raw, mode !== 'play')) { scale = fullScale(); size(); gfxText(); } const dt = Math.min(.05, raw);
  if (mode === 'play') { if (press.KeyP || press.Escape) pause(); else if (press.KeyM) pause('map'); else if (press.KeyO) openNet(); else if (press.KeyT) openChat(); if (press.KeyR && me.car && !press.Fire) { station = (station + 1) % 4; toast(STATIONS[station]); } } else if (mode === 'look') { if (press.Escape) closeLook(0); } else if (mode !== 'title' && (press.Escape || press.KeyP || press.KeyM)) play();
  if (net.room && mode !== 'play' && mode !== 'title') { const held = { ...press }; for (const k in keys) keys[k] = 0; for (const k in press) delete press[k]; stick.x = stick.y = 0; const m = mode; mode = 'busy'; step(dt); if (mode === 'busy') mode = m; Object.assign(press, held); } // online, the city does not wait for your menus
  if (mode === 'play') { step(dt * (net.room ? (stepWheel(), 1) : stepWheel())); camera(dt); }
  else if (mode === 'shop' && me.car) { const t = calm ? .7 : now / 2600, c = me.car, R = c.K.L * .7 + 4.2, s = innerWidth > 720 ? 2.3 : 0; cam.position.set(c.x + Math.sin(t) * R, c.y + 2.9, c.z + Math.cos(t) * R); cam.lookAt(c.x + Math.cos(t) * s, c.y + (s ? .9 : -1.1), c.z - Math.sin(t) * s); }
  else if (mode === 'look') lookView(now);
  else if (mode === 'title') stepTour(dt);
  if (ringT > 0) { ringT -= dt; ring.scale.setScalar(ring.userData.R * (1 - ringT / .5) + .1); ring.material.uniforms.uK.value = Math.max(0, ringT) * 2; if (ringT <= 0) ring.visible = false; }
  stepNet(dt); stepGlow(dt); moored(clock); cullCells(cam.position); const look_ = updateSky(mode === 'title' ? aim.copy(tour.at) : mode === 'look' ? aim.set(HOME.x + 7, 0, HOME.z + 10) : aim.set(me.x, 0, me.z), cam.position, clock, !!me.in); skyStep(ren); if (mode !== 'title') hud(mode === 'play' ? dt : 0.02 * (mode === 'map')); if (mode !== 'play') $('cross').hidden = $('scope').hidden = true; sounds(); reflect(ren); gfxRender(ren, scene, cam, look_);
}
// get the shaders ready while the loading bar is up, so the first look round does not stutter
window.gameReady = (async () => { try { $('load').textContent = 'Lighting the lamps…'; updateSky(aim.set(me.x, 0, me.z), cam.position, 1, false); skyStep(ren); ren.setRenderTarget(gfx.rt); const job = ren.compileAsync(scene, cam); ren.setRenderTarget(null); await Promise.race([job, new Promise(r => setTimeout(r, 12000))]); } catch (e) { ren.setRenderTarget(null); }
  $('load').hidden = true; $('go').disabled = $('gonet').disabled = $('gochar').disabled = false; requestAnimationFrame(frame); requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('live'))); })();
setInterval(() => mode === 'play' && store(), 8000); addEventListener('pagehide', store);

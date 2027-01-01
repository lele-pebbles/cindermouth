// ---- the radio: real recordings whose makers let anyone use them (MUSIC.md lists every licence), streamed one song at a time, and a station for your own files ----
const LICENCE = { by2: ['CC BY 2.0 FR', 'licenses/by/2.0/fr/'], by3: ['CC BY 3.0', 'licenses/by/3.0/'], by3fr: ['CC BY 3.0 FR', 'licenses/by/3.0/fr/'], by4: ['CC BY 4.0', 'licenses/by/4.0/'], zero: ['CC0', 'publicdomain/zero/1.0/'], mark: ['Public domain', 'publicdomain/mark/1.0/'] }, FMA = 'https://freemusicarchive.org/music/';
const STATIONS = [{ n: 'Radio off', list: [] },
  { n: 'Low Tide FM', d: 'Indie and folk songs', list: [ // file, title, artist, seconds, licence, page on the Free Music Archive
    ['hey-ruth', 'Hey Ruth', 'Josh Woodward', 200.4, 'by4', 'Josh_Woodward/Crawford_Street/JoshWoodward-CrawfordStreet-10-HeyRuth/'],
    ['every-cowboy', 'Every Cowboy', 'Cellophane Sam', 253.1, 'by4', 'Cellophane_Sam/Desire/Cellophane_Sam_01_Every_Cowboy/'],
    ['roll-jordan-roll', 'Roll Jordan Roll', 'The Joy Drops', 138.8, 'by4', 'The_Joy_Drops/Not_Drunk_EP/Roll_Jordan_Roll/'],
    ['evolution', 'Evolution', 'Josh Woodward', 235.1, 'by4', 'Josh_Woodward/The_Beautiful_Machine/JoshWoodward-TBM-05-Evolution/'],
    ['desire', 'Desire', 'Cellophane Sam', 195.7, 'by4', 'Cellophane_Sam/Desire/Cellophane_Sam_05_Desire/']] },
  { n: 'Pumice Dub', d: 'Beats for driving at night', list: [ // file, title, artist, seconds, licence, page on the Free Music Archive
    ['night-owl', 'Night Owl', 'Broke For Free', 193.0, 'by3', 'Broke_For_Free/Directionless_EP/Broke_For_Free_-_Directionless_EP_-_01_Night_Owl/'],
    ['fater-lee', 'Fater Lee', 'Black Ant', 128.8, 'by3', 'Black_Ant/Free_Beats_Sel_3/Fater_Lee/'],
    ['enthusiast', 'Enthusiast', 'Tours', 162.5, 'by3', 'Tours/Enthusiast/Tours_-_Enthusiast/'],
    ['mutant-club', 'Mutant Club', 'HoliznaCC0', 125.2, 'zero', 'holiznacc0/power-pop/mutant-club/'],
    ['someone-elses-memories', 'Someone Else\'s Memories', 'Revolution Void', 222.9, 'by3', 'Revolution_Void/The_Politics_of_Desire/revolution_void_-_03_-_someone_elses_memories/']] },
  { n: 'Kettle Radio', d: 'Ragtime, blues and big band', list: [ // file, title, artist, seconds, licence, page on the Free Music Archive
    ['the-entertainer', 'The Entertainer', 'Scott Joplin', 150.7, 'mark', 'Scott_Joplin/Frog_Legs_Ragtime_Era_Favorites/04_-_scott_joplin_-_the_entertainer/'],
    ['walk-that-dog', 'Walk That Dog', 'U.S. Army Blues', 224.8, 'mark', 'US_Army_Blues/Live_At_Blues_Alley/0_-_11_-_The_US_Army_Blues_-_Walk_That_Dog/'],
    ['dont-leave-me-daddy', 'Don\'t Leave Me, Daddy', 'Marion Harris', 196.6, 'mark', 'Marion_Harris/Antique_Phonograph_Music_Program_01192016/Dont_Leave_Me_Daddy_Marion_Harris/'],
    ['maple-leaf-rag', 'Maple Leaf Rag', 'Scott Joplin', 152.0, 'mark', 'Scott_Joplin/Frog_Legs_Ragtime_Era_Favorites/03_-_scott_joplin_-_maple_leaf_rag/'],
    ['oh-by-jingo', 'Oh! By Jingo!', 'All-Star Trio', 240.7, 'mark', 'All-Star_Trio/Antique_Phonograph_Music_Program_01192016/Oh_By_Jingo_All_Star_Trio/']] },
  { n: 'Magma 101', d: 'Loud guitars', list: [ // file, title, artist, seconds, licence, page on the Free Music Archive
    ['rock-this-house', 'Rock This House', 'Anthem of Rain', 201.9, 'by4', 'anthem-of-rain/freedom/rock-this-house/'],
    ['the-road', 'The Road', 'Punk Rock Opera', 198.9, 'by4', 'Punk_Rock_Opera/Punk_Rock_Opera_Vol_II/Punk_Rock_Opera_-_Punk_Rock_Opera_Vol_II_Album_-_08_The_Road/'],
    ['spray-paint-it-gold', 'Spray Paint It Gold', 'Little Glass Men', 148.2, 'by4', 'Little_Glass_Men/The_Age_of_Insignificance/Spray_paint_it_Gold/'],
    ['get-evil', 'Get Evil', 'HoliznaCC0', 202.7, 'zero', 'holiznacc0/orphaned-media-pt-2/get-evil/'],
    ['the-get-away', 'The Get Away', 'Mr Smith', 93.9, 'by4', 'mr-smith/studio-city/the-get-away/']] },
  { n: 'Ember Soul', d: 'Funk and soul', list: [ // file, title, artist, seconds, licence, page on the Free Music Archive
    ['do-the-pump', 'Do the Pump', 'MrJuan', 170.4, 'by3fr', 'MrJuan/12_O_Clock/04_-_MrJuan_-_Do_the_Pump_1854/'],
    ['save-my-soul', 'Save My Soul', 'Cullah', 191.9, 'by4', 'MC_Cullah/Be_Fear_Not_Love/05_-_Save_My_Soul/'],
    ['exotica', 'Exotica', 'Juanitos', 223.3, 'by2', 'Juanitos/Exotica/juanitos_-_06_-_exotica/'],
    ['my-heart-it-aint-easy', 'My Heart It Ain\'t Easy', 'Cullah', 196.5, 'by4', 'MC_Cullah/Be_Fear_Not_Love/04_-_My_Heart_It_Aint_Easy/'],
    ['make-funk', 'Make Funk', 'HoliznaCC0', 162.7, 'zero', 'holiznacc0/bassic/make-funk/']] },
  { n: 'My music', d: 'Songs from your own device', own: 1, list: [] }], OWN = STATIONS.length - 1;
for (const s of STATIONS) { s.list = s.list.map(([f, t, a, len, lic, page]) => ({ f, t, a, len, lic, page })); s.len = s.list.reduce((n, x) => n + x.len, 0); }
const VENUE = { cafe: 3, hotel: 3, lobby: 3, bakery: 3, barber: 5, grocer: 1, laundry: 1, arcade: 2, gym: 4, garage: 4, workshop: 4 }; // places that leave a station on
let station = 1, deck = null; const tuner = { vol: .7, hints: 0, air: 0, k: 0, song: null, t0: 0, live: true, level: 0, idle: 0, shown: 0, retry: 0, sync: 0, fails: 0, wire: null, quiet: 0, heard: false, left: null };
try { const p = JSON.parse(localStorage.getItem('cindermouth-radio') || '{}'); if (STATIONS[p.on]) station = p.on; if (p.vol >= 0 && p.vol <= 1) tuner.vol = p.vol; tuner.hints = p.hints || 0; } catch (e) { }
const radioPrefs = () => { try { localStorage.setItem('cindermouth-radio', JSON.stringify({ on: station, vol: tuner.vol, hints: tuner.hints })); } catch (e) { } };
// Stations run by the clock, as if they never stopped: tune in and you join mid-song, and friends hear the same bar as you.
const onAir = s => { let t = Date.now() / 1000 % s.len, k = 0; while (k < s.list.length - 1 && t >= s.list[k].len) t -= s.list[k++].len; return { k, at: t }; };
const songLine = s => s ? s.t + (s.a ? ', ' + s.a : '') : '';

function startDeck() { // one player for every song. Made inside a click, because phones only let sound start there
  const d = deck = new Audio(); d.preload = 'auto';
  d.addEventListener('loadedmetadata', () => { const at = tuner.live ? Date.now() / 1000 - tuner.t0 : tuner.at; if (at > 1.5 && d.seekable.length && d.seekable.end(d.seekable.length - 1) > at) d.currentTime = at; });
  d.addEventListener('ended', () => nextSong());
  d.addEventListener('playing', () => { if (tuner.song) tuner.fails = 0; });
  d.addEventListener('error', () => { if (!tuner.song) return; tuner.song.bad = 1; const s = STATIONS[tuner.air]; if (!s.own && ++tuner.fails > 1 || s.list.every(x => x.bad)) { s.dead = performance.now() + 30000; tuner.song = null; } else nextSong(); }); // two in a row means no connection: play the spare tune and try again in half a minute
  if (!tuner.plain && /^https?:$/.test(location.protocol) && self.origin !== 'null') try { // through the mixer where the page may, so it can be muffled; straight out where it may not
    const src = ac.createMediaElementSource(d), ear = ac.createAnalyser(), lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 18000; ear.fftSize = 256; g.gain.value = 0; src.connect(ear); ear.connect(lp); lp.connect(g); g.connect(snd.out); tuner.wire = { ear, lp, g, buf: new Float32Array(256) };
  } catch (e) { tuner.wire = null; }
  d.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'; const p = d.play(); if (p) p.catch(() => { });
}
function cue(i, k, at = 0, live = false) { // put a song on
  const s = STATIONS[i], x = s.list[k]; if (!x || !deck) return; if (x.blob && !x.url) x.url = URL.createObjectURL(x.blob);
  tuner.air = i; tuner.k = k; tuner.song = x; tuner.at = at; tuner.live = live; tuner.t0 = Date.now() / 1000 - at; tuner.shown = performance.now(); tuner.quiet = 0; if (s.own) s.k = k;
  deck.src = x.url || 'music/' + x.f + '.mp3'; playDeck(); if (mode === 'tuner') drawTuner();
  if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: x.t, artist: x.a || '', album: s.n });
}
const playDeck = () => { tuner.retry = performance.now() + 1500; const p = deck.play(); if (p) p.catch(() => { }); };
function goLive(i) { // pick a station up where it is right now; your own music picks up where you left it
  const s = STATIONS[i]; if (tuner.air && STATIONS[tuner.air].own && deck && tuner.song) STATIONS[OWN].at = deck.currentTime; tuner.air = i; if (!deck) return; if (!s.list.length || s.dead) { tuner.song = null; deck.pause(); return; }
  if (s.own) { cue(i, Math.min(s.k || 0, s.list.length - 1), s.at || 0); return; } const a = onAir(s); if (s.list[a.k].bad) cue(i, s.list.findIndex(x => !x.bad)); else cue(i, a.k, a.at, true);
}
function nextSong() { const s = STATIONS[tuner.air]; if (!s || !s.list.length) return; let k = tuner.k; for (let n = 0; n < s.list.length; n++) { k = (k + 1) % s.list.length; if (!s.list[k].bad) break; } cue(tuner.air, k, 0, tuner.live && !s.own); }
function tuneTo(i, say = true) { station = i; radioPrefs(); const s = STATIONS[i]; s.dead = 0; for (const x of s.list) x.bad = 0; hiss(.22, .16, 2600); hiss(.1, .1, 5200); if (i) goLive(i); else { tuner.air = 0; tuner.song = null; if (deck) deck.pause(); } if (say) toast(s.n, songLine(tuner.song) || s.d || ''); }
const nextStation = () => { let i = station; do i = (i + 1) % STATIONS.length; while (i && !STATIONS[i].list.length); tuneTo(i); };
const carToast = c => { const s = STATIONS[station], how = touch ? 'Radio changes the station' : 'R changes the radio'; if (tuner.hints < 4) { tuner.hints++; radioPrefs(); toast(c.K.n, how); } else toast(c.K.n, station ? s.n : 'Radio off'); };

function stepRadio() { // every frame: who should be heard, how loud, and through what
  const now = performance.now(), inCar = me.car && me.car.hp > 0, menu = mode !== 'play' && mode !== 'title' && mode !== 'tuner'; let want = 0, dull = 0, air = station; if (me.car) tuner.left = me.car; if (!deck) return;
  if (mode === 'tuner') want = station ? 1 : 0;
  else if (mode !== 'title' && station) {
    if (inCar) want = 1;
    else if (me.in) { const L = levelsOf(me.in)[me.level], v = L && VENUE[L.theme]; if (v) { want = .38; dull = .3; air = v; } }
    else if (tuner.left && !tuner.left.gone && tuner.left.hp > 0 && tuner.left.role !== 'traffic') { const d = hyp(tuner.left.x - me.x, tuner.left.z - me.z); if (d < 20) { want = .6 * (1 - d / 20); dull = .55 + .3 * d / 20; } }
    if (menu) { want *= .4; dull = Math.max(dull, .6); }
  }
  if (document.hidden || tuner.vol <= 0) want = 0;
  const s = STATIONS[air];
  if (want) {
    if (s.dead && !s.own && now > s.dead) { s.dead = 0; for (const x of s.list) x.bad = 0; goLive(air); }
    else if (tuner.air !== air) goLive(air);
    else if (tuner.song && deck.paused && now > tuner.retry && !deck.ended) { if (tuner.live && now - tuner.idle > 45000) goLive(air); else playDeck(); }
    tuner.idle = now;
    if (tuner.live && !deck.paused && !s.own && net.state === 'on' && mates.length && now > tuner.sync) { tuner.sync = now + 7000; const a = onAir(s), off = deck.currentTime - a.at; if (a.k !== tuner.k ? a.at > 4 && a.at < s.list[a.k].len - 4 : Math.abs(off) > 3) goLive(air); } // stay in step with friends
  } else if (!deck.paused && tuner.level < .01) deck.pause();
  const dt = Math.min(.25, (now - (tuner.was || now)) / 1000); tuner.was = now; tuner.level += (want - tuner.level) * (1 - Math.exp(-dt * 6)); if (want) tuner.dull = dull; else if (tuner.level < .002) tuner.level = 0; const v = tuner.level * tuner.vol, off = snd.out.gain.value < .1;
  if (tuner.wire) { const w = tuner.wire, t = ac.currentTime; w.g.gain.setTargetAtTime(v * 1.05, t, .05); w.lp.frequency.setTargetAtTime(18000 * (420 / 18000) ** (tuner.dull || 0), t, .12);
    if (!tuner.heard && !deck.paused && deck.currentTime > 1 && ac.state === 'running') { w.ear.getFloatTimeDomainData(w.buf); if (w.buf.some(x => Math.abs(x) > 1e-4)) tuner.heard = true; else if ((tuner.quiet += dt) > 4) { const k = tuner.k, a = tuner.air, at = deck.currentTime, l = tuner.live; deck.pause(); tuner.plain = true; tuner.wire = null; startDeck(); cue(a, k, at, l); } } } // some hosts hand the mixer silence: play it directly instead
  else { deck.volume = clamp(v * .6, 0, 1); deck.muted = off; }
  loops(want && s.dead && mode === 'play' && inCar ? air : 0);
}
document.addEventListener('visibilitychange', () => { if (typeof ac === 'undefined' || !ac) return; if (document.hidden) { if (deck) deck.pause(); ac.suspend(); } else ac.resume(); });
addEventListener('pointerdown', () => { if (typeof ac !== 'undefined' && ac && ac.state !== 'running' && !document.hidden) ac.resume(); }, true);
if ('mediaSession' in navigator) for (const [a, f] of [['pause', () => tuneTo(0)], ['stop', () => tuneTo(0)], ['play', () => { if (!station) tuneTo(1); }], ['nexttrack', () => nextStation()]]) try { navigator.mediaSession.setActionHandler(a, f); } catch (e) { }

// ---- if no song can be reached: a step sequencer that improvises over a chord loop ----
const LOOPS = [null, { bpm: 92, root: 110, ch: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 9]], k: [0, 7, 10], s: [4, 12], wave: 'triangle' }, { bpm: 74, root: 98, ch: [[0, 3, 7], [0, 3, 7], [-5, -2, 2], [-7, -4, 0]], k: [0, 8], s: [8], wave: 'square' }, { bpm: 126, root: 130.8, ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]], k: [0, 4, 8, 12], s: [4, 12], wave: 'sawtooth' }];
function loops(i) {
  const s = LOOPS[i > 3 ? 3 : i], M = snd.music; if (!s) { snd.next = ac.currentTime + .05; return; }
  while (snd.next < ac.currentTime + .15) {
    const n = snd.step % 16, bar = Math.floor(snd.step / 16), c = s.ch[bar % 4], t = snd.next, f = x => s.root * 2 ** (x / 12), len = 15 / s.bpm;
    if (s.k.includes(n)) blip(130, 42, .22, .8, 'sine', t, M); if (s.s.includes(n)) hiss(.16, .4, 2600, t, M); if (n % 2 === 0) hiss(.04, n % 4 ? .16 : .08, 7500, t, M);
    if ([0, 3, 6, 10, 14].includes(n)) blip(f(c[0]) / 2, f(c[0]) / 2, len * 2.2, .5, 'triangle', t, M);
    if (i === 2 ? n % 8 === 4 : i === 1 ? n === 0 || n === 9 : n % 4 === 2) c.forEach(x => blip(f(x) * 2, f(x) * 2, i === 1 ? .8 : .18, .09, s.wave, t, M));
    if (bar % 8 > 1 && Math.random() < .3) blip(f(pick(c)) * 4, f(pick(c)) * 4, len * 1.6, .1, 'sine', t, M);
    snd.next += len; snd.step++;
  }
}

// ---- your own songs: kept in this browser only, never sent anywhere ----
const shelf = async (how, f) => { const db = await new Promise((ok, no) => { const r = indexedDB.open('cindermouth-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); }); try { return await new Promise((ok, no) => { const t = db.transaction('songs', how), q = f(t.objectStore('songs')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
const ownList = () => STATIONS[OWN].list;
async function loadOwn() { try { for (const r of await shelf('readonly', s => s.getAll())) ownList().push({ id: r.id, t: r.t, a: r.a, len: r.len, blob: r.blob }); } catch (e) { } if (station === OWN && !ownList().length) station = 1; }
async function tagsOf(file) { // the name and the artist: from the file's tag if it has one, else from its name
  const name = file.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').trim(), cut = /^(?:\d+[ .-]+)?(.+?) - (.+)$/.exec(name), out = cut ? { t: cut[2], a: cut[1] } : { t: name || 'Untitled', a: '' };
  try {
    const b = new Uint8Array(await file.slice(0, 262144).arrayBuffer()); if (String.fromCharCode(b[0], b[1], b[2]) !== 'ID3') return out; const v = b[3], old = v === 2, H = old ? 6 : 10, safe = i => b[i] << 21 | b[i + 1] << 14 | b[i + 2] << 7 | b[i + 3], end = Math.min(b.length, 10 + safe(6)); let i = 10; if (!old && b[5] & 64) i += v === 4 ? safe(10) : (b[10] << 24 | b[11] << 16 | b[12] << 8 | b[13]) + 4;
    while (i + H < end) { const id = String.fromCharCode(...b.subarray(i, i + (old ? 3 : 4))), n = old ? b[i + 3] << 16 | b[i + 4] << 8 | b[i + 5] : v === 4 ? safe(i + 4) : b[i + 4] << 24 | b[i + 5] << 16 | b[i + 6] << 8 | b[i + 7]; if (!/^[A-Z0-9]{3,4}$/.test(id) || n <= 0) break; const k = { TIT2: 't', TT2: 't', TPE1: 'a', TP1: 'a' }[id]; if (k) { const w = new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][b[i + H]] || 'utf-8').decode(b.subarray(i + H + 1, i + H + n)).split('\0')[0].trim(); if (w) out[k] = w; } i += H + n; }
  } catch (e) { } return out;
}
const lengthOf = url => new Promise(ok => { const a = new Audio(), t = setTimeout(() => ok(0), 9000); a.preload = 'metadata'; a.onloadedmetadata = () => { clearTimeout(t); ok(isFinite(a.duration) ? a.duration : 1); }; a.onerror = () => { clearTimeout(t); ok(0); }; a.src = url; });
async function addOwn(files) {
  const say = x => { $('ownmsg').textContent = x; }; let n = 0, lost = 0; const bad = []; say('Adding…');
  for (const f of files) {
    const url = URL.createObjectURL(f), len = await lengthOf(url); if (!len) { URL.revokeObjectURL(url); bad.push(f.name); continue; } const g = await tagsOf(f), x = { t: g.t.slice(0, 90), a: g.a.slice(0, 70), len, blob: f, url };
    try { x.id = await shelf('readwrite', s => s.add({ t: x.t, a: x.a, len, blob: f })); } catch (e) { lost++; } ownList().push(x); n++;
  }
  say([n ? `Added ${n} ${n === 1 ? 'song' : 'songs'}.` : '', bad.length ? `This browser cannot play ${bad.slice(0, 2).join(', ')}${bad.length > 2 ? ` and ${bad.length - 2} more` : ''}.` : '', lost ? 'There was no room to keep them for next time, so they last until you close the game.' : ''].filter(Boolean).join(' ')); if (n && !(station === OWN && tuner.song)) { STATIONS[OWN].k = ownList().length - n; STATIONS[OWN].at = 0; tuneTo(OWN, false); } drawTuner();
}
async function dropOwn(k) { const L = ownList(), x = L[k]; if (!x) return; L.splice(k, 1); const s = STATIONS[OWN], on = tuner.song === x; if (k < (s.k || 0)) s.k--; if (tuner.air === OWN) tuner.k = L.indexOf(tuner.song); if (on) { s.at = 0; if (L.length) cue(OWN, Math.min(k, L.length - 1)); else { tuner.song = null; deck && deck.pause(); } } if (x.url) URL.revokeObjectURL(x.url); drawTuner(); if (x.id) try { await shelf('readwrite', o => o.delete(x.id)); } catch (e) { } }

// ---- the radio panel ----
const clockOf = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function drawTuner() {
  const s = STATIONS[station], L = $('songs'); $('band').textContent = ''; STATIONS.forEach((x, i) => { const b = document.createElement('button'); b.textContent = i ? x.n : 'Off'; b.id = 'st-' + i; b.setAttribute('aria-pressed', String(i === station)); b.onclick = () => { tuneTo(i, false); drawTuner(); $('st-' + i).focus(); }; $('band').append(b); });
  $('about').textContent = station ? s.d + (s.own ? '' : '. Pick a song, or let the station run.') : 'Nothing playing in the car.'; $('own').hidden = !s.own; $('credit').hidden = !s.list.length || !!s.own; L.textContent = '';
  s.list.forEach((x, k) => { const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('b'), a = document.createElement('span'), on = tuner.song === x; t.textContent = x.t; a.textContent = (x.a ? x.a + ', ' : '') + clockOf(x.len); b.append(t, a); b.id = 'song-' + k; if (on) { li.className = 'on'; b.setAttribute('aria-current', 'true'); } b.onclick = () => { cue(station, k); const e = $('song-' + k); if (e) e.focus(); }; li.append(b);
    if (s.own) { const r = document.createElement('button'); r.textContent = 'Remove'; r.className = 'small'; r.setAttribute('aria-label', 'Remove ' + x.t); r.onclick = () => dropOwn(k); li.append(r); } else for (const [text, to] of [['Source', FMA + x.page], [LICENCE[x.lic][0], 'https://creativecommons.org/' + LICENCE[x.lic][1]]]) { const c = document.createElement('a'); c.href = to; c.target = '_blank'; c.rel = 'noopener'; c.textContent = text; c.setAttribute('aria-label', text + ', ' + x.t); li.append(c); } L.append(li); });
  $('musicvol').value = Math.round(tuner.vol * 100);
}
const fmText = () => station && tuner.song && performance.now() - tuner.shown < 9000 ? songLine(tuner.song) : STATIONS[station].n; // the song for a few seconds, then the station
const openTuner = () => { pause('tuner'); drawTuner(); };
function initTuner() { loadOwn(); $('pauseradio').onclick = openTuner; $('musicvol').oninput = e => { tuner.vol = e.target.value / 100; radioPrefs(); }; $('ownadd').onclick = () => $('ownfile').click(); $('ownfile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addOwn(f); }; }

// The website's own script: loads the game's files on demand, in order, then hands the page over to it.
{
  const me = document.currentScript ? document.currentScript.src : '', ver = (/\?v=([0-9a-f]+)/.exec(me) || [])[1], github = location.hostname.endsWith('github.io');
  const refetch = () => { const u = new URL(location.href); if (u.searchParams.has('fresh')) return false; u.searchParams.set('fresh', Date.now().toString(36)); location.replace(u.href); return true; }; // fetch the page again, past any stored copy
  if (github && !ver) refetch(); else if (new URLSearchParams(location.search).has('fresh') && github) history.replaceState(null, '', location.pathname + location.hash);
  const root = document.documentElement, FILES = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'gfx.js', 'nature.js', 'world.js', 'sky.js', 'cars.js', 'people.js', 'rooms.js', 'guns.js', 'crash.js', 'calls.js', 'rob.js', 'street.js', 'glow.js', 'p2p.js', 'net.js', 'chase.js', 'look.js', 'radio.js', 'game.js'];
  let state = 'idle', scroll = 0; const bar = document.getElementById('loadbar'), msg = document.getElementById('load'), playing = () => root.classList.contains('playing');
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (!playing()) e.stopImmediatePropagation(); }, true); // while you read the site, its keys are the site's
  const invited = () => /^#join-[a-z0-9]/.test(location.hash), add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = ver && !src.startsWith('http') ? src + '?v=' + ver : src; s.async = false; s.onload = ok; s.onerror = () => no(new Error(src)); document.body.append(s); }), paint = () => new Promise(r => setTimeout(r, 30));
  async function start() {
    if (!playing()) { scroll = window.scrollY; root.classList.add('playing'); window.scrollTo(0, 0); window.dispatchEvent(new Event('resize')); } if (state !== 'idle') return; state = 'loading'; bar.hidden = false; msg.hidden = false; msg.textContent = 'Building the city…';
    if (!document.createElement('canvas').getContext('webgl2')) { state = 'failed'; bar.hidden = true; msg.textContent = 'This browser cannot draw the game. Try a current version of Chrome, Edge, Firefox or Safari, with graphics acceleration turned on.'; return; }
    try { for (let i = 0; i < FILES.length; i++) { bar.firstElementChild.style.width = (i + .5) / FILES.length * 100 + '%'; await paint(); await add(FILES[i]); } if (window.gameReady) await window.gameReady; if (document.getElementById('go').disabled || document.getElementById('gochar').disabled) throw new Error('mixed files'); state = 'ready'; document.getElementById('go').focus(); if (invited()) openNet(); } catch (e) { state = 'failed'; if (github && refetch()) return; msg.hidden = false; msg.textContent = 'Part of the game did not load. Hold Shift and press your browser\'s reload button, or try again in a few minutes.'; } bar.hidden = true;
  }
  for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', start);
  document.getElementById('tosite').addEventListener('click', () => { root.classList.remove('playing'); window.scrollTo(0, scroll); }); document.getElementById('titlesite').addEventListener('click', () => { root.classList.remove('playing'); window.scrollTo(0, scroll); });
  if (window.claude && window.claude.use) document.getElementById('onlinenote').textContent = 'Friends need to be signed in to Claude and have this page shared with them.';
  const wanted = () => location.hash === '#play' || invited(); if (wanted()) start(); addEventListener('hashchange', () => { if (!wanted()) return; start(); if (state === 'ready' && invited()) openNet(); });
}

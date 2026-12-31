// The website's own script: loads the game's files on demand, in order, then hands the page over to it.
{
  const root = document.documentElement, FILES = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'world.js', 'cars.js', 'people.js', 'rooms.js', 'guns.js', 'crash.js', 'calls.js', 'rob.js', 'net.js', 'chase.js', 'game.js'];
  let state = 'idle', scroll = 0; const bar = document.getElementById('loadbar'), msg = document.getElementById('load'), playing = () => root.classList.contains('playing');
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (!playing()) e.stopImmediatePropagation(); }, true); // while you read the site, its keys are the site's
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => no(new Error(src)); document.body.append(s); }), paint = () => new Promise(r => setTimeout(r, 30));
  async function start() {
    if (!playing()) { scroll = window.scrollY; root.classList.add('playing'); window.scrollTo(0, 0); window.dispatchEvent(new Event('resize')); } if (state !== 'idle') return; state = 'loading'; bar.hidden = false; msg.hidden = false; msg.textContent = 'Building the city…';
    try { for (let i = 0; i < FILES.length; i++) { bar.firstElementChild.style.width = (i + .5) / FILES.length * 100 + '%'; await paint(); await add(FILES[i]); } state = 'ready'; document.getElementById('go').focus(); } catch (e) { state = 'failed'; msg.hidden = false; msg.textContent = 'Part of the game did not load. Check your connection and reload the page.'; } bar.hidden = true;
  }
  for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', start);
  document.getElementById('tosite').addEventListener('click', () => { root.classList.remove('playing'); window.scrollTo(0, scroll); }); document.getElementById('titlesite').addEventListener('click', () => { root.classList.remove('playing'); window.scrollTo(0, scroll); });
  if (location.hash === '#play') start(); addEventListener('hashchange', () => location.hash === '#play' && start());
}

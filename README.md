# Cindermouth

An original open-world driving and heist game that runs in the browser. No build step and nothing to install.

## Play it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000

## Publish it with GitHub Pages

In the repository, open Settings, then Pages. Under "Build and deployment", choose "Deploy from a branch", pick `main` and `/ (root)`, and save.

## Changing the game

After editing any file, run this before you push, so visitors always get matching files:

```bash
python3 stamp.py
```

## Graphics levels

The Graphics button in the menus steps through Auto, Low, Medium, High and Ultra. Auto starts from a guess at the graphics chip, steps down if frames run slow, and climbs back only on the title screen or in a menu. The levels are listed at the top of `gfx.js`. Everything is drawn from code: there are no model or texture files.

## What is in here

| File | What it does |
| --- | --- |
| `index.html`, `site.css`, `site.js` | The website, and the loader that starts the game |
| `gfx.js` | The picture: shared lighting, noise, shadows, glow, ambient shade, anti-aliasing and quality levels |
| `nature.js` | Trees, palms, climbing flowers, grass and gulls |
| `world.js` | City layout, buildings, roads and every surface pattern |
| `sky.js` | Clock, sun, moon, clouds, rain, sea, volcano and lighthouse |
| `cars.js`, `people.js`, `rooms.js` | Vehicle, character and interior models |
| `guns.js`, `crash.js` | Combat, carjacking and crash damage |
| `calls.js`, `chase.js` | Witnesses, wardens and shared chases |
| `rob.js` | Robberies |
| `radio.js`, `music/` | The car radio: stations, songs, and the player's own files |
| `street.js` | Shopfronts, signs, billboards, string lights, moored boats |
| `glow.js` | Vehicle lights, soft shadows, skid marks, wakes, smoke, fire and sparks |
| `look.js` | Character creator |
| `net.js`, `p2p.js` | Online play, and the direct connections behind it |
| `game.js` | Driving, traffic, jobs, map and menus |

## Music

The radio plays 25 real recordings that are free to share: public domain, CC0, or CC BY with credit. `MUSIC.md` lists each one with its licence and source, and the game's Radio panel and the website credit them too. To add a song, put an MP3 in `music/` and add a line to the station list at the top of `radio.js`, and to `MUSIC.md`. Only add songs whose licence allows it: a track you bought is not one of them.

Players can also add their own files to the "My music" station. Those stay in their browser.

## Online play

Players' browsers connect directly to each other with WebRTC, up to 12 in a room. The first player in a room hosts it, and another takes over if they leave. [PeerJS](https://peerjs.com)'s free public service introduces the browsers to one another; no game server is needed. Players in the same room can see each other's IP address.

Contains cartoon violence and blood. A gore switch is in the pause menu.

Uses [three.js](https://threejs.org) (MIT), loaded from jsDelivr, and PeerJS (MIT), included in `vendor/`.

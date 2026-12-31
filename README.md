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

## What is in here

| File | What it does |
| --- | --- |
| `index.html`, `site.css`, `site.js` | The website, and the loader that starts the game |
| `world.js` | City layout, buildings, roads, sky and sea |
| `cars.js`, `people.js`, `rooms.js` | Vehicle, character and interior models |
| `guns.js`, `crash.js` | Combat, carjacking and crash damage |
| `calls.js`, `chase.js` | Witnesses, wardens and shared chases |
| `rob.js` | Robberies |
| `look.js` | Character creator |
| `net.js`, `p2p.js` | Online play, and the direct connections behind it |
| `game.js` | Driving, traffic, jobs, map and menus |

## Online play

Players' browsers connect directly to each other with WebRTC, up to 12 in a room. The first player in a room hosts it, and another takes over if they leave. [PeerJS](https://peerjs.com)'s free public service introduces the browsers to one another; no game server is needed. Players in the same room can see each other's IP address.

Contains cartoon violence and blood. A gore switch is in the pause menu.

Uses [three.js](https://threejs.org) (MIT), loaded from jsDelivr, and PeerJS (MIT), included in `vendor/`.

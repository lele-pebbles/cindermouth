# Cindermouth

An original open-world driving and heist game that runs in the browser. No build step and nothing to install.

## Play it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000

## Publish it with GitHub Pages

In the repository, open Settings, then Pages. Under "Build and deployment", choose "Deploy from a branch", pick `main` and `/ (root)`, and save.

## What is in here

| File | What it does |
| --- | --- |
| `index.html`, `site.css`, `site.js` | The website, and the loader that starts the game |
| `world.js` | City layout, buildings, roads, sky and sea |
| `cars.js`, `people.js`, `rooms.js` | Vehicle, character and interior models |
| `guns.js`, `crash.js` | Combat, carjacking and crash damage |
| `calls.js`, `chase.js` | Witnesses, wardens and shared chases |
| `rob.js`, `net.js` | Robberies and online rooms |
| `game.js` | Driving, traffic, jobs, map and menus |

Online rooms only work in the version hosted on claude.ai. Everything else works anywhere.

Contains cartoon violence and blood. A gore switch is in the pause menu.

Uses [three.js](https://threejs.org) (MIT), loaded from jsDelivr.

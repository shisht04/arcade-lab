# Arcade Lab

Nine browser games, including two real 3D games built with Three.js and WebGL. No build step. Open `index.html` and everything just runs.

**Live demo:** https://shisht04.github.io/arcade-lab/

## The games

| Game | What it shows |
| --- | --- |
| Neon Rush 3D | Three.js endless runner: lane switching, jumping, sliding, coin pickups, speed ramp |
| Stack Tower 3D | Three.js timing game: block trimming, falling cut pieces, rising camera |
| Neon Dash | One-button jumper: gravity, rotation, obstacle patterns, particles |
| Turbo Racer | Pseudo-3D road rendering, curves, traffic, near-miss bonuses |
| Neon Snake | Canvas game loop, grid state, speed ramp, timed bonus food |
| Breakout | Ball and paddle collision, angle control off the paddle, particles, levels |
| 2048 | Tile slide and merge logic using board rotation, win and lose detection |
| Minesweeper | Safe first click, neighbour counting, flood fill reveal, flagging |
| Aim Trainer | Reaction timing, streak based difficulty, accuracy tracking |

## Why I built it this way

- **Readable game logic.** The 3D games use Three.js for rendering, but all gameplay state and rules are plain JavaScript anyone can follow.
- **Four small files.** `index.html`, `style.css`, `app.js`, `games2.js`. That keeps hosting free and makes the repo easy to review.
- **Phone friendly.** Touch controls, swipe support and responsive boards, since portfolio links usually get opened on mobile first.
- **High scores persist** in `localStorage`. Nothing is sent to a server.

## Run it locally

```bash
git clone https://github.com/shisht04/arcade-lab.git
cd arcade-lab
# then just open index.html in a browser, or:
python -m http.server 8000
```

## Deploy free on GitHub Pages

1. Push this folder to a public repo named `arcade-lab`.
2. On GitHub, open **Settings**, then **Pages**.
3. Under **Build and deployment**, pick **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Save. In a minute or two the site is live at `https://shisht04.github.io/arcade-lab/`.

The same folder also deploys as-is on Netlify, Vercel or Cloudflare Pages with no settings changed.

## Ideas I may add later

- Sound effects with the Web Audio API (no audio files needed)
- A daily 2048 seed so friends get the same board
- Snake wall wrap mode and obstacle levels

Built by [Shisht Tiwari](https://github.com/shisht04).

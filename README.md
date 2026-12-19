# Arcade Lab

Five browser games I built with plain HTML, CSS and JavaScript. No framework, no build step, no dependencies. Open `index.html` and everything just runs.

**Live demo:** https://shisht04.github.io/arcade-lab/

## The games

| Game | What it shows |
| --- | --- |
| Neon Snake | Canvas game loop, grid state, speed ramp, timed bonus food |
| Breakout | Ball and paddle collision, angle control off the paddle, particles, levels |
| 2048 | Tile slide and merge logic using board rotation, win and lose detection |
| Minesweeper | Safe first click, neighbour counting, flood fill reveal, flagging |
| Aim Trainer | Reaction timing, streak based difficulty, accuracy tracking |

## Why I built it this way

- **Vanilla JS on purpose.** Anyone reviewing the code can read the actual game logic without digging through framework boilerplate.
- **Three files total.** `index.html`, `style.css`, `app.js`. That keeps hosting free and makes the repo easy to review.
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

"use strict";
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("arcade-" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("arcade-" + k, JSON.stringify(v)); } catch {} }
};
let activeGame = "runner";
document.querySelectorAll(".pick").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".pick").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    activeGame = btn.dataset.game;
    $("panel-" + activeGame).classList.add("active");
  });
});
function swipe(el, onSwipe) {
  let sx = 0, sy = 0;
  el.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  el.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }, { passive: true });
}

/* ---------------- Neon Snake ---------------- */
const snake = (() => {
  const cv = $("snake-canvas"), ctx = cv.getContext("2d");
  const N = 21, cell = cv.width / N;
  let body, dir, nextDir, food, gold, goldUntil, score, timer = null, speed, paused = false;
  $("snake-best").textContent = store.get("snake-best", 0);
  function freeCell() {
    while (true) {
      const c = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) };
      if (!body.some((s) => s.x === c.x && s.y === c.y)) return c;
    }
  }
  function reset() {
    body = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir = nextDir = { x: 1, y: 0 }; score = 0; speed = 150; gold = null; paused = false;
    food = freeCell(); updateScore(); draw();
  }
  function updateScore() {
    $("snake-score").textContent = score;
    if (score > store.get("snake-best", 0)) { store.set("snake-best", score); $("snake-best").textContent = score; }
  }
  function draw() {
    ctx.fillStyle = "#0a0e13"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = "rgba(255,255,255,.045)";
    for (let i = 1; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(cv.width, i * cell); ctx.stroke();
    }
    const dot = (c, color, r) => {
      ctx.fillStyle = color; ctx.beginPath();
      ctx.arc(c.x * cell + cell / 2, c.y * cell + cell / 2, r, 0, Math.PI * 2); ctx.fill();
    };
    dot(food, "#f85149", cell * 0.36);
    if (gold) dot(gold, "#f0b429", cell * 0.42);
    body.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? "#7ee787" : `hsl(135 55% ${42 - Math.min(i, 18)}%)`;
      const pad = i === 0 ? 1 : 2;
      ctx.beginPath();
      ctx.roundRect(s.x * cell + pad, s.y * cell + pad, cell - pad * 2, cell - pad * 2, 5);
      ctx.fill();
    });
  }
  function step() {
    dir = nextDir;
    const head = { x: body[0].x + dir.x, y: body[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || body.some((s) => s.x === head.x && s.y === head.y)) {
      stop(); $("snake-status").textContent = `Game over. Score ${score}. Press Start to run it back.`; return;
    }
    body.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 1; food = freeCell();
      if (!gold && Math.random() < 0.35) { gold = freeCell(); goldUntil = Date.now() + 6000; }
      if (speed > 75) { speed -= 4; restartTimer(); }
    } else if (gold && head.x === gold.x && head.y === gold.y) {
      score += 5; gold = null; $("snake-status").textContent = "Golden apple. Plus 5.";
    } else body.pop();
    if (gold && Date.now() > goldUntil) gold = null;
    updateScore(); draw();
  }
  function restartTimer() { clearInterval(timer); timer = setInterval(step, speed); }
  function stop() { clearInterval(timer); timer = null; }
  function setDir(name) {
    const d = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[name];
    if (d && !(d.x === -dir.x && d.y === -dir.y)) nextDir = d;
  }
  $("snake-start").addEventListener("click", () => {
    reset(); stop(); restartTimer();
    $("snake-status").textContent = "Go. Do not bite yourself.";
  });
  $("snake-pause").addEventListener("click", (e) => {
    if (!timer && !paused) return;
    paused = !paused;
    if (paused) { stop(); e.target.textContent = "Resume"; }
    else { restartTimer(); e.target.textContent = "Pause"; }
  });
  document.querySelectorAll(".dpad button").forEach((b) => b.addEventListener("click", () => setDir(b.dataset.dir)));
  swipe(cv, setDir);
  reset();
  return { setDir };
})();

/* ---------------- Breakout ---------------- */
const breakout = (() => {
  const cv = $("br-canvas"), ctx = cv.getContext("2d");
  const paddle = { w: 92, h: 12, x: cv.width / 2 - 46 };
  let ball, bricks, particles, score, lives, level, running = false, launched = false, raf = null;
  const colors = ["#f85149", "#f0883e", "#f0b429", "#3fb950", "#58a6ff", "#bc8cff"];
  function buildWall() {
    bricks = [];
    const rows = Math.min(4 + level, 7), cols = 9, bw = (cv.width - 40) / cols;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        if (!((r + c + level) % 11 === 0))
          bricks.push({ x: 20 + c * bw + 2, y: 42 + r * 22, w: bw - 4, h: 16, color: colors[r % colors.length], alive: true });
  }
  function resetBall() {
    launched = false;
    ball = { x: paddle.x + paddle.w / 2, y: cv.height - 34, vx: 0, vy: 0, r: 7 };
  }
  function reset() {
    score = 0; lives = 3; level = 1; particles = [];
    buildWall(); resetBall(); sync(); draw();
  }
  function sync() { $("br-score").textContent = score; $("br-lives").textContent = lives; $("br-level").textContent = level; }
  function launch() {
    if (launched || !running) return;
    const sp = 3.4 + level * 0.45, angle = (Math.random() * 0.7 - 0.35) - Math.PI / 2;
    ball.vx = Math.cos(angle) * sp; ball.vy = Math.sin(angle) * sp; launched = true;
  }
  function burst(x, y, color) {
    for (let i = 0; i < 14; i++)
      particles.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, life: 26, color });
  }
  function update() {
    if (!launched) { ball.x = paddle.x + paddle.w / 2; return; }
    ball.x += ball.vx; ball.y += ball.vy;
    if (ball.x < ball.r || ball.x > cv.width - ball.r) ball.vx *= -1;
    if (ball.y < ball.r) ball.vy *= -1;
    const py = cv.height - 24;
    if (ball.vy > 0 && ball.y + ball.r >= py && ball.y < py + paddle.h && ball.x > paddle.x && ball.x < paddle.x + paddle.w) {
      const rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const sp = Math.hypot(ball.vx, ball.vy) * 1.012;
      ball.vx = rel * sp * 0.85; ball.vy = -Math.sqrt(Math.max(sp * sp - ball.vx * ball.vx, 4));
      ball.y = py - ball.r;
    }
    for (const b of bricks) {
      if (!b.alive) continue;
      if (ball.x > b.x && ball.x < b.x + b.w && ball.y > b.y && ball.y < b.y + b.h) {
        b.alive = false; score += 10; burst(ball.x, ball.y, b.color);
        const overlapX = Math.min(ball.x - b.x, b.x + b.w - ball.x);
        const overlapY = Math.min(ball.y - b.y, b.y + b.h - ball.y);
        if (overlapX < overlapY) ball.vx *= -1; else ball.vy *= -1;
        break;
      }
    }
    if (bricks.every((b) => !b.alive)) {
      level += 1; buildWall(); resetBall(); sync();
      $("br-status").textContent = `Level ${level}. Faster ball, taller wall. Click to launch.`;
    }
    if (ball.y > cv.height + 20) {
      lives -= 1; sync();
      if (lives <= 0) {
        running = false; cancelAnimationFrame(raf);
        $("br-status").textContent = `Game over. Final score ${score}. Press Start to play again.`;
      } else { resetBall(); $("br-status").textContent = `${lives} ${lives === 1 ? "life" : "lives"} left. Click to launch.`; }
    }
    particles = particles.filter((p) => --p.life > 0);
    particles.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.08; });
    sync();
  }
  function draw() {
    ctx.fillStyle = "#0a0e13"; ctx.fillRect(0, 0, cv.width, cv.height);
    for (const b of bricks) if (b.alive) {
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
    }
    ctx.fillStyle = "#e6edf3"; ctx.beginPath();
    ctx.roundRect(paddle.x, cv.height - 24, paddle.w, paddle.h, 6); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    for (const p of particles) { ctx.globalAlpha = p.life / 26; ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); }
    ctx.globalAlpha = 1;
  }
  function loop() { if (!running) return; update(); draw(); raf = requestAnimationFrame(loop); }
  function movePaddle(clientX) {
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) * (cv.width / rect.width);
    paddle.x = Math.max(0, Math.min(cv.width - paddle.w, x - paddle.w / 2));
    if (!running) draw();
  }
  cv.addEventListener("mousemove", (e) => movePaddle(e.clientX));
  cv.addEventListener("touchmove", (e) => { movePaddle(e.touches[0].clientX); e.preventDefault(); }, { passive: false });
  cv.addEventListener("click", launch);
  $("br-start").addEventListener("click", () => {
    reset(); running = true; cancelAnimationFrame(raf); loop();
    $("br-status").textContent = "Click or tap the board to launch.";
  });
  reset();
  return { move: (dx) => { paddle.x = Math.max(0, Math.min(cv.width - paddle.w, paddle.x + dx)); }, launch };
})();

/* ---------------- 2048 ---------------- */
const game2048 = (() => {
  let grid, score, over;
  $("g-best").textContent = store.get("2048-best", 0);
  function emptyCells() {
    const out = [];
    grid.forEach((row, r) => row.forEach((v, c) => { if (!v) out.push([r, c]); }));
    return out;
  }
  function spawn() {
    const cells = emptyCells();
    if (!cells.length) return;
    const [r, c] = cells[Math.floor(Math.random() * cells.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
  }
  function render() {
    const board = $("g-board"); board.innerHTML = "";
    grid.flat().forEach((v) => {
      const d = document.createElement("div");
      d.className = "tile" + (v ? " v" + Math.min(v, 2048) : "");
      d.textContent = v || "";
      board.appendChild(d);
    });
    $("g-score").textContent = score;
    if (score > store.get("2048-best", 0)) { store.set("2048-best", score); $("g-best").textContent = score; }
  }
  function slide(row) {
    const vals = row.filter(Boolean); let gained = 0;
    for (let i = 0; i < vals.length - 1; i++)
      if (vals[i] === vals[i + 1]) { vals[i] *= 2; gained += vals[i]; vals.splice(i + 1, 1); }
    while (vals.length < 4) vals.push(0);
    return { row: vals, gained };
  }
  function rotate(g) { return g[0].map((_, c) => g.map((row) => row[c]).reverse()); }
  function canMove() {
    if (emptyCells().length) return true;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
    return false;
  }
  function move(dirName) {
    if (over) return;
    const turns = { left: 0, down: 1, right: 2, up: 3 }[dirName];
    let g = grid;
    for (let i = 0; i < turns; i++) g = rotate(g);
    let gained = 0;
    g = g.map((row) => { const s = slide(row); gained += s.gained; return s.row; });
    for (let i = 0; i < (4 - turns) % 4; i++) g = rotate(g);
    if (JSON.stringify(g) === JSON.stringify(grid)) return;
    grid = g; score += gained; spawn(); render();
    if (grid.flat().includes(2048)) $("g-status").textContent = "You made 2048. Keep going for a bigger tile.";
    else if (!canMove()) { over = true; $("g-status").textContent = `No moves left. Final score ${score}.`; }
  }
  function reset() {
    grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    score = 0; over = false; spawn(); spawn(); render();
    $("g-status").textContent = "Good luck. Corner strategy helps.";
  }
  $("g-new").addEventListener("click", reset);
  document.querySelectorAll("[data-move]").forEach((b) => b.addEventListener("click", () => move(b.dataset.move)));
  swipe($("g-board"), move);
  reset();
  return { move };
})();

/* ---------------- Minesweeper ---------------- */
(() => {
  const SIZE = 9, MINES = 10;
  let cells, started, dead, won, flagMode = false, seconds, timer = null;
  const board = $("m-board");
  const idx = (r, c) => r * SIZE + c;
  const neighbours = (r, c) => {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if ((dr || dc) && nr >= 0 && nc >= 0 && nr < SIZE && nc < SIZE) out.push([nr, nc]);
    }
    return out;
  };
  function plantMines(safeR, safeC) {
    const banned = new Set([idx(safeR, safeC), ...neighbours(safeR, safeC).map(([r, c]) => idx(r, c))]);
    let placed = 0;
    while (placed < MINES) {
      const i = Math.floor(Math.random() * SIZE * SIZE);
      if (!banned.has(i) && !cells[i].mine) { cells[i].mine = true; placed++; }
    }
    cells.forEach((cell, i) => {
      const r = Math.floor(i / SIZE), c = i % SIZE;
      cell.count = neighbours(r, c).filter(([nr, nc]) => cells[idx(nr, nc)].mine).length;
    });
  }
  function render() {
    board.innerHTML = "";
    cells.forEach((cell, i) => {
      const b = document.createElement("button");
      b.className = "cell";
      if (cell.open) {
        b.classList.add("open");
        if (cell.mine) { b.classList.add("mine"); b.textContent = "💣"; }
        else if (cell.count) { b.textContent = cell.count; b.classList.add("n" + cell.count); }
      } else if (cell.flag) { b.classList.add("flag"); b.textContent = "🚩"; }
      b.setAttribute("aria-label", `row ${Math.floor(i / SIZE) + 1} column ${i % SIZE + 1}`);
      b.addEventListener("click", () => click(i));
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); toggleFlag(i); });
      board.appendChild(b);
    });
    $("m-left").textContent = MINES - cells.filter((c) => c.flag).length;
  }
  function reveal(i) {
    const cell = cells[i];
    if (cell.open || cell.flag) return;
    cell.open = true;
    if (!cell.mine && cell.count === 0)
      neighbours(Math.floor(i / SIZE), i % SIZE).forEach(([r, c]) => reveal(idx(r, c)));
  }
  function finish(win) {
    dead = !win; won = win; clearInterval(timer);
    cells.forEach((c) => { if (c.mine) c.open = true; });
    $("m-status").textContent = win
      ? `Cleared in ${seconds}s. That is a clean board.`
      : "Boom. The mines are shown now. Try a new board.";
    render();
  }
  function click(i) {
    if (dead || won) return;
    if (flagMode) return toggleFlag(i);
    const r = Math.floor(i / SIZE), c = i % SIZE;
    if (!started) {
      started = true; plantMines(r, c);
      timer = setInterval(() => { seconds++; $("m-time").textContent = seconds + "s"; }, 1000);
    }
    if (cells[i].flag) return;
    if (cells[i].mine) { cells[i].open = true; return finish(false); }
    reveal(i);
    if (cells.filter((x) => x.open).length === SIZE * SIZE - MINES) return finish(true);
    render();
  }
  function toggleFlag(i) {
    if (dead || won || cells[i].open) return;
    cells[i].flag = !cells[i].flag; render();
  }
  function reset() {
    cells = Array.from({ length: SIZE * SIZE }, () => ({ mine: false, open: false, flag: false, count: 0 }));
    started = dead = won = false; seconds = 0;
    clearInterval(timer); $("m-time").textContent = "0s";
    $("m-status").textContent = "Click any tile to begin.";
    render();
  }
  $("m-new").addEventListener("click", reset);
  $("m-flag").addEventListener("click", (e) => {
    flagMode = !flagMode;
    e.target.textContent = "Flag mode: " + (flagMode ? "on" : "off");
  });
  reset();
})();

/* ---------------- Aim Trainer ---------------- */
(() => {
  const arena = $("a-arena");
  let hits, shots, streak, timeLeft, timer = null, playing = false, target = null;
  $("a-best").textContent = store.get("aim-best", 0);
  function sync() {
    $("a-hits").textContent = hits;
    $("a-time").textContent = timeLeft;
    $("a-acc").textContent = shots ? Math.round((hits / shots) * 100) + "%" : "-";
  }
  function placeTarget() {
    if (target) target.remove();
    const size = Math.max(34, 74 - streak * 3);
    target = document.createElement("button");
    target.className = "target";
    target.style.width = target.style.height = size + "px";
    target.style.left = 8 + Math.random() * 84 + "%";
    target.style.top = 10 + Math.random() * 80 + "%";
    target.setAttribute("aria-label", "target");
    target.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!playing) return;
      hits++; streak++; shots++; sync(); placeTarget();
    });
    arena.appendChild(target);
  }
  arena.addEventListener("click", () => {
    if (!playing) return;
    shots++; streak = 0; sync();
  });
  function end() {
    playing = false; clearInterval(timer);
    if (target) { target.remove(); target = null; }
    const acc = shots ? Math.round((hits / shots) * 100) : 0;
    if (hits > store.get("aim-best", 0)) { store.set("aim-best", hits); $("a-best").textContent = hits; }
    $("a-arena-text").textContent = `${hits} hits at ${acc}% accuracy.`;
    $("a-arena-text").style.display = "flex";
    $("a-status").textContent = hits >= 35 ? "That is genuinely fast." :
      hits >= 25 ? "Solid run. Accuracy is where the next gain is." :
      "Warm up done. One more run usually jumps a lot.";
    sync();
  }
  $("a-start").addEventListener("click", () => {
    hits = 0; shots = 0; streak = 0; timeLeft = 30; playing = true;
    $("a-arena-text").style.display = "none";
    $("a-status").textContent = "Go. Targets shrink as your streak grows.";
    sync(); placeTarget();
    clearInterval(timer);
    timer = setInterval(() => { timeLeft--; sync(); if (timeLeft <= 0) end(); }, 1000);
  });
})();

/* ---------------- Shared keyboard controls ---------------- */
const keyDir = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  W: "up", S: "down", A: "left", D: "right"
};
document.addEventListener("keydown", (e) => {
  const dir = keyDir[e.key];
  if (!dir) {
    if (e.key === " " && activeGame === "breakout") { breakout.launch(); e.preventDefault(); }
    return;
  }
  if (activeGame === "snake") { snake.setDir(dir); e.preventDefault(); }
  else if (activeGame === "g2048") { game2048.move(dir); e.preventDefault(); }
  else if (activeGame === "breakout" && (dir === "left" || dir === "right")) {
    breakout.move(dir === "left" ? -28 : 28); e.preventDefault();
  }
});

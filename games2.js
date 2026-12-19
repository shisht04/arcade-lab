"use strict";
/* Arcade Lab v2: 3D runner, 3D stack, Neon Dash, Turbo Racer.
   Uses the $ and store helpers from app.js. */
const currentGame = () => {
  const b = document.querySelector(".pick.active");
  return b ? b.dataset.game : "runner";
};
const has3D = typeof THREE !== "undefined";
if (!has3D) {
  ["run-status", "stack-status"].forEach((id) => {
    const el = $(id);
    if (el) el.textContent = "The 3D engine could not load. Check your connection and refresh. The other games still work.";
  });
}

/* ---------------- Neon Rush 3D (Three.js endless runner) ---------------- */
const runner = (() => {
  if (!has3D) return { act() {}, fit() {} };
  const wrap = $("run-wrap");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1830);
  scene.fog = new THREE.Fog(0x0d1830, 20, 68);
  const camera = new THREE.PerspectiveCamera(62, wrap.clientWidth / wrap.clientHeight, 0.1, 120);
  camera.position.set(0, 5.2, 8.5);
  camera.lookAt(0, 1.2, -8);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  wrap.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(4, 10, 6); scene.add(sun);
  const glow = new THREE.PointLight(0x3fb950, 1.2, 18); scene.add(glow);

  const LANES = [-2.3, 0, 2.3];
  // Track
  const track = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.2, 130),
    new THREE.MeshStandardMaterial({ color: 0x22345a })
  );
  track.position.set(0, -0.1, -45); scene.add(track);
  const strips = [];
  for (let i = 0; i < 34; i++) {
    [-1.15, 1.15, -4.05, 4.05].forEach((x, k) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.04, 1.6),
        new THREE.MeshBasicMaterial({ color: k > 1 ? 0x3fb950 : 0x58a6ff })
      );
      m.position.set(x, 0.03, 6 - i * 3.6); scene.add(m); strips.push(m);
    });
  }
  // Side pillars for speed feel
  const pillars = [];
  for (let i = 0; i < 22; i++) {
    [-6.4, 6.4].forEach((x) => {
      const h = 2.5 + Math.random() * 4.5;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, h, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x1d2a44, emissive: Math.random() < 0.4 ? 0x123a5c : 0x000000 })
      );
      m.position.set(x, h / 2, 4 - i * 5.5); scene.add(m); pillars.push(m);
    });
  }
  // Player: a little glowing bot
  const player = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3fb950, emissive: 0x0d3a18 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.6), bodyMat);
  body.position.y = 0.95; player.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe6edf3 }));
  head.position.y = 1.75; player.add(head);
  [-0.16, 0.16].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x0d1117 }));
    eye.position.set(x, 1.8, -0.29); player.add(eye);
  });
  const legs = [-0.24, 0.24].map((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.3), bodyMat);
    leg.position.set(x, 0.28, 0); player.add(leg); return leg;
  });
  scene.add(player);

  let lane, targetX, vy, jumping, sliding, slideUntil, speed, score, coins,
      playing = false, obstacles = [], coinMeshes = [], lastSpawn, raf = null, lastT = 0, runPhase = 0;
  $("run-best").textContent = store.get("runner-best", 0);

  function clearField() {
    obstacles.forEach((o) => scene.remove(o.mesh)); obstacles = [];
    coinMeshes.forEach((c) => scene.remove(c.mesh)); coinMeshes = [];
  }
  function spawnRow(z) {
    const kind = ["barrier", "gate", "block"][Math.floor(Math.random() * 3)];
    const blocked = new Set();
    const count = Math.random() < 0.45 ? 2 : 1;
    while (blocked.size < count) blocked.add(Math.floor(Math.random() * 3));
    blocked.forEach((l) => {
      let mesh, type = kind;
      if (kind === "barrier") {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.35),
          new THREE.MeshStandardMaterial({ color: 0xf85149, emissive: 0x4a0d0d }));
        mesh.position.set(LANES[l], 0.43, z);
      } else if (kind === "gate") {
        mesh = new THREE.Group();
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.3),
          new THREE.MeshStandardMaterial({ color: 0xf0b429, emissive: 0x4a3405 }));
        bar.position.y = 1.55; mesh.add(bar);
        [-0.95, 0.95].forEach((x) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14),
            new THREE.MeshStandardMaterial({ color: 0x8b949e }));
          post.position.set(x, 0.9, 0); mesh.add(post);
        });
        mesh.position.set(LANES[l], 0, z);
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.1, 0.7),
          new THREE.MeshStandardMaterial({ color: 0xbc8cff, emissive: 0x2c1650 }));
        mesh.position.set(LANES[l], 1.05, z);
      }
      scene.add(mesh);
      obstacles.push({ mesh, lane: l, type });
    });
    // Coin line in a free lane
    const free = [0, 1, 2].filter((l) => !blocked.has(l));
    const cl = free[Math.floor(Math.random() * free.length)];
    for (let i = 0; i < 4; i++) {
      const coin = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0xf0b429, emissive: 0x6b4a00, metalness: 0.6, roughness: 0.3 }));
      coin.position.set(LANES[cl], 0.85, z - 2.5 - i * 1.7);
      scene.add(coin);
      coinMeshes.push({ mesh: coin, lane: cl, taken: false });
    }
  }
  function reset() {
    clearField();
    lane = 1; targetX = 0; vy = 0; jumping = false; sliding = false;
    speed = 15; score = 0; coins = 0; lastSpawn = -26;
    player.position.set(0, 0, 0); player.scale.set(1, 1, 1); player.rotation.set(0, Math.PI, 0);
    for (let z = -30; z > -95; z -= 15) spawnRow(z);
    sync();
  }
  function sync() {
    $("run-score").textContent = Math.floor(score);
    $("run-coins").textContent = coins;
    if (Math.floor(score) > store.get("runner-best", 0)) {
      store.set("runner-best", Math.floor(score));
      $("run-best").textContent = Math.floor(score);
    }
  }
  function act(what) {
    if (!playing) return;
    if (what === "left" && lane > 0) lane--;
    else if (what === "right" && lane < 2) lane++;
    else if (what === "jump" && !jumping) { vy = 9.2; jumping = true; sliding = false; }
    else if (what === "slide") {
      if (jumping) vy = Math.min(vy, -13);
      sliding = true; slideUntil = performance.now() + 650;
    }
    targetX = LANES[lane];
  }
  function gameOver(why) {
    playing = false; cancelAnimationFrame(raf);
    $("run-status").textContent = `${why} Score ${Math.floor(score)}, coins ${coins}. Press Start to run again.`;
    renderFrame();
  }
  function update(dt) {
    speed = Math.min(34, speed + dt * 0.55);
    score += dt * speed * 1.6;
    runPhase += dt * speed * 0.85;
    legs[0].position.z = Math.sin(runPhase) * 0.32;
    legs[1].position.z = Math.sin(runPhase + Math.PI) * 0.32;
    player.position.x += (targetX - player.position.x) * Math.min(1, dt * 11);
    player.rotation.z = (targetX - player.position.x) * -0.14;
    if (jumping) {
      player.position.y += vy * dt; vy -= 26 * dt;
      if (player.position.y <= 0) { player.position.y = 0; jumping = false; }
    }
    if (sliding && performance.now() > slideUntil) sliding = false;
    const targetScaleY = sliding && !jumping ? 0.52 : 1;
    player.scale.y += (targetScaleY - player.scale.y) * Math.min(1, dt * 14);
    glow.position.set(player.position.x, 2.2, 2.5);
    camera.position.x = player.position.x * 0.45;
    camera.lookAt(player.position.x * 0.7, 1.2, -8);
    const dz = speed * dt;
    strips.forEach((m) => { m.position.z += dz; if (m.position.z > 8) m.position.z -= 34 * 3.6; });
    pillars.forEach((m) => { m.position.z += dz; if (m.position.z > 8) m.position.z -= 22 * 5.5; });
    obstacles.forEach((o) => { o.mesh.position.z += dz; });
    coinMeshes.forEach((c) => { c.mesh.position.z += dz; c.mesh.rotation.y += dt * 4; });
    lastSpawn += dz;
    if (lastSpawn > 15) { spawnRow(-92); lastSpawn = 0; }
    obstacles = obstacles.filter((o) => {
      if (o.mesh.position.z > 7) { scene.remove(o.mesh); return false; }
      return true;
    });
    coinMeshes = coinMeshes.filter((c) => {
      if (c.mesh.position.z > 7) { scene.remove(c.mesh); return false; }
      if (!c.taken && Math.abs(c.mesh.position.z) < 0.8 && c.lane === lane && player.position.y < 1.6) {
        c.taken = true; coins++; score += 25; scene.remove(c.mesh); return false;
      }
      return true;
    });
    for (const o of obstacles) {
      if (Math.abs(o.mesh.position.z) < 0.55 && o.lane === lane &&
          Math.abs(player.position.x - LANES[lane]) < 1.1) {
        if (o.type === "barrier" && player.position.y > 0.95) continue;
        if (o.type === "gate" && sliding && !jumping) continue;
        const why = o.type === "barrier" ? "Smashed into a barrier. Jump those."
          : o.type === "gate" ? "Clipped the gate. Slide under those."
          : "Ran straight into a block. Switch lanes.";
        return gameOver(why);
      }
    }
    sync();
  }
  function renderFrame() { renderer.render(scene, camera); }
  function loop(t) {
    if (!playing) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    update(dt); renderFrame();
    if (playing) raf = requestAnimationFrame(loop);
  }
  $("run-start").addEventListener("click", () => {
    fit(); reset(); playing = true; lastT = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    $("run-status").textContent = "Go. Red means jump, yellow means slide, purple means move.";
  });
  document.querySelectorAll("[data-run]").forEach((b) =>
    b.addEventListener("click", () => act(b.dataset.run)));
  swipe(wrap, (dir) => act(dir === "up" ? "jump" : dir === "down" ? "slide" : dir));
  window.addEventListener("resize", () => {
    if (!wrap.clientWidth) return;
    camera.aspect = wrap.clientWidth / wrap.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    if (!playing) renderFrame();
  });
  function fit() {
    const w = wrap.clientWidth || 680, h = wrap.clientHeight || 420;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h); renderFrame();
  }
  reset(); fit();
  return { act, fit };
})();

/* ---------------- Stack Tower 3D (Three.js) ---------------- */
const stackGame = (() => {
  if (!has3D) return { drop() {}, fit() {} };
  const wrap = $("stack-wrap");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16233f);
  scene.fog = new THREE.Fog(0x16233f, 30, 70);
  const aspect = (wrap.clientWidth || 680) / (wrap.clientHeight || 420);
  const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 120);
  camera.position.set(10.5, 8.5, 10.5);
  camera.lookAt(0, 1.2, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(wrap.clientWidth || 680, wrap.clientHeight || 420);
  wrap.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 0.95);
  sun.position.set(6, 14, 4); scene.add(sun);
  const grid = new THREE.GridHelper(26, 26, 0x3fb950, 0x2a3a5c);
  grid.position.y = -0.48; scene.add(grid);

  const H = 0.9, RANGE = 5.4;
  let blocks = [], falling = [], moving = null, axis = "x", dirSign = 1,
      speed = 2.7, playing = false, preview = true, raf = null, lastT = 0, camY = 2;
  $("stack-best").textContent = store.get("stack-best", 0);
  const colorFor = (i) => new THREE.Color().setHSL((0.36 + i * 0.022) % 1, 0.62, 0.52);
  function makeBlock(w, d, x, y, z, i) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d),
      new THREE.MeshStandardMaterial({ color: colorFor(i), emissive: colorFor(i).multiplyScalar(0.28), roughness: 0.45 }));
    m.position.set(x, y, z); scene.add(m); return m;
  }
  function clearAll() {
    blocks.forEach((b) => scene.remove(b.mesh));
    falling.forEach((f) => scene.remove(f.mesh));
    if (moving) scene.remove(moving.mesh);
    blocks = []; falling = []; moving = null;
  }
  function spawnMoving() {
    const top = blocks[blocks.length - 1];
    const i = blocks.length;
    const mesh = makeBlock(top.w, top.d, top.x, top.y + H, top.z, i);
    if (axis === "x") mesh.position.x = -RANGE; else mesh.position.z = -RANGE;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0xffffff }));
    mesh.add(edges);
    moving = { mesh, w: top.w, d: top.d };
    dirSign = 1;
  }
  function reset() {
    clearAll(); axis = "x"; speed = 2.7; camY = 2; preview = true;
    const base = makeBlock(4.6, 4.6, 0, 0, 0, 0);
    blocks.push({ mesh: base, w: 4.6, d: 4.6, x: 0, y: 0, z: 0 });
    spawnMoving(); sync(); renderFrame();
  }
  function sync() {
    const h = blocks.length - 1;
    $("stack-score").textContent = h;
    if (h > store.get("stack-best", 0)) {
      store.set("stack-best", h); $("stack-best").textContent = h;
    }
  }
  function drop() {
    if (!playing || !moving) return;
    const top = blocks[blocks.length - 1];
    const m = moving, pos = m.mesh.position;
    const delta = axis === "x" ? pos.x - top.x : pos.z - top.z;
    const size = axis === "x" ? top.w : top.d;
    const overlap = size - Math.abs(delta);
    if (overlap <= 0.02) {
      falling.push({ mesh: m.mesh, vy: 0, spin: dirSign * 1.6 });
      moving = null; playing = false; preview = false;
      $("stack-status").textContent =
        `Missed completely. Tower height ${blocks.length - 1}. Press Start to rebuild.`;
      animateFall();
      return;
    }
    const perfect = Math.abs(delta) < 0.14;
    const newSize = perfect ? size : overlap;
    const newCenter = perfect
      ? (axis === "x" ? top.x : top.z)
      : (axis === "x" ? top.x : top.z) + delta / 2;
    // Cut piece that falls away
    if (!perfect) {
      const cutSize = Math.abs(delta);
      const cutCenter = newCenter + Math.sign(delta) * (newSize / 2 + cutSize / 2);
      const cut = makeBlock(
        axis === "x" ? cutSize : m.w, axis === "z" ? cutSize : m.d,
        axis === "x" ? cutCenter : pos.x, pos.y, axis === "z" ? cutCenter : pos.z,
        blocks.length);
      falling.push({ mesh: cut, vy: 0, spin: Math.sign(delta) * 1.2 });
    }
    // Resize and settle the kept piece
    scene.remove(m.mesh);
    const kept = makeBlock(
      axis === "x" ? newSize : m.w, axis === "z" ? newSize : m.d,
      axis === "x" ? newCenter : pos.x, pos.y, axis === "z" ? newCenter : pos.z,
      blocks.length);
    blocks.push({
      mesh: kept,
      w: axis === "x" ? newSize : m.w,
      d: axis === "z" ? newSize : m.d,
      x: kept.position.x, y: kept.position.y, z: kept.position.z
    });
    moving = null;
    axis = axis === "x" ? "z" : "x";
    speed = Math.min(7.5, speed + 0.16);
    $("stack-status").textContent = perfect
      ? "Perfect drop. No trim."
      : `Height ${blocks.length - 1}. It only gets faster.`;
    sync(); spawnMoving();
  }
  function stepFalling(dt) {
    falling = falling.filter((f) => {
      f.vy -= 22 * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.rotation.z += f.spin * dt;
      if (f.mesh.position.y < camY - 16) { scene.remove(f.mesh); return false; }
      return true;
    });
  }
  function renderFrame() { renderer.render(scene, camera); }
  function loop(t) {
    let dt = (t - lastT) / 1000;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(0.05, dt); lastT = t;
    if ((playing || preview) && moving) {
      const p = moving.mesh.position;
      if (axis === "x") { p.x += dirSign * speed * dt; if (Math.abs(p.x) > RANGE) dirSign *= -1; }
      else { p.z += dirSign * speed * dt; if (Math.abs(p.z) > RANGE) dirSign *= -1; }
    }
    stepFalling(dt);
    const topY = blocks.length ? blocks[blocks.length - 1].y : 0;
    camY += ((topY + 2) - camY) * Math.min(1, dt * 3.5);
    camera.position.set(10.5, camY + 6.5, 10.5);
    camera.lookAt(0, camY, 0);
    renderFrame();
    raf = requestAnimationFrame(loop);
  }
  function animateFall() { lastT = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  $("stack-start").addEventListener("click", () => {
    fit(); reset(); preview = false; playing = true; lastT = performance.now();
    $("stack-status").textContent = "Drop it when it lines up.";
  });
  $("stack-drop").addEventListener("click", drop);
  wrap.addEventListener("pointerdown", drop);
  window.addEventListener("resize", () => { if (wrap.clientWidth) fit(); });
  function fit() {
    const w = wrap.clientWidth || 680, h = wrap.clientHeight || 420;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h); renderFrame();
  }
  reset();
  lastT = performance.now();
  raf = requestAnimationFrame(loop);
  return { drop, fit };
})();

/* ---------------- Neon Dash (one-button jumper) ---------------- */
const dashGame = (() => {
  const cv = $("dash-canvas"), ctx = cv.getContext("2d");
  const GROUND = 248, SIZE = 34;
  let y, vy, grounded, rot, obstacles, particles, speed, dist, tries = 0,
      playing = false, raf = null, lastT = 0, nextIn;
  $("dash-best").textContent = store.get("dash-best", 0) + "m";
  function reset() {
    y = GROUND - SIZE; vy = 0; grounded = true; rot = 0;
    obstacles = []; particles = []; speed = 340; dist = 0; nextIn = 520;
    sync(); draw();
  }
  function sync() {
    $("dash-score").textContent = Math.floor(dist) + "m";
    $("dash-tries").textContent = tries;
    if (Math.floor(dist) > store.get("dash-best", 0)) {
      store.set("dash-best", Math.floor(dist));
      $("dash-best").textContent = Math.floor(dist) + "m";
    }
  }
  function jump() {
    if (!playing) return;
    if (grounded) { vy = -880; grounded = false; }
  }
  function spawn() {
    const r = Math.random();
    if (r < 0.55) obstacles.push({ x: cv.width + 40, w: 30, h: 40, type: "spike" });
    else if (r < 0.8) obstacles.push({ x: cv.width + 40, w: 62, h: 40, type: "double" });
    else obstacles.push({ x: cv.width + 40, w: 38, h: 74, type: "block" });
    nextIn = 330 + Math.random() * 320 + speed * 0.35;
  }
  function burst() {
    for (let i = 0; i < 26; i++)
      particles.push({
        x: 110 + SIZE / 2, y: y + SIZE / 2,
        vx: (Math.random() - 0.4) * 420, vy: (Math.random() - 0.8) * 420,
        life: 0.7, color: ["#3fb950", "#7ee787", "#f0b429"][i % 3]
      });
  }
  function update(dt) {
    speed = Math.min(640, speed + dt * 7);
    dist += speed * dt / 28;
    if (!grounded) {
      vy += 2600 * dt; y += vy * dt; rot += dt * 6.4;
      if (y >= GROUND - SIZE) { y = GROUND - SIZE; vy = 0; grounded = true; rot = 0; }
    }
    nextIn -= speed * dt;
    if (nextIn <= 0) spawn();
    obstacles.forEach((o) => { o.x -= speed * dt; });
    obstacles = obstacles.filter((o) => o.x > -90);
    particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt; });
    particles = particles.filter((p) => p.life > 0);
    const px = 110, shrink = 6;
    for (const o of obstacles) {
      const oy = GROUND - o.h;
      if (px + SIZE - shrink > o.x + shrink && px + shrink < o.x + o.w - shrink &&
          y + SIZE - shrink > oy + shrink) {
        playing = false; burst();
        $("dash-status").textContent =
          `Crashed at ${Math.floor(dist)}m. Press Start, you know the timing now.`;
        draw();
        const t0 = performance.now();
        const anim = (t) => {
          const d = Math.min(0.05, (t - t0) / 1000); // simple particle fade
          particles.forEach((p) => { p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.vy += 14; p.life -= 0.016; });
          particles = particles.filter((p) => p.life > 0);
          draw(true);
          if (particles.length && d < 2) requestAnimationFrame(anim);
        };
        requestAnimationFrame(anim);
        return;
      }
    }
    sync();
  }
  function draw(dead) {
    const grad = ctx.createLinearGradient(0, 0, 0, cv.height);
    grad.addColorStop(0, "#0a1428"); grad.addColorStop(1, "#0d2818");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    for (let i = 0; i < 40; i++) {
      const sx = (i * 97 - (dist * 14) % 97 + cv.width) % cv.width;
      ctx.fillRect(sx, (i * 53) % 170 + 12, 2, 2);
    }
    ctx.fillStyle = "#101a12"; ctx.fillRect(0, GROUND, cv.width, cv.height - GROUND);
    ctx.fillStyle = "#3fb950"; ctx.fillRect(0, GROUND, cv.width, 3);
    ctx.strokeStyle = "rgba(63,185,80,.25)";
    for (let x = -((dist * 28) % 46); x < cv.width; x += 46) {
      ctx.beginPath(); ctx.moveTo(x, GROUND + 8); ctx.lineTo(x - 18, cv.height); ctx.stroke();
    }
    for (const o of obstacles) {
      if (o.type === "block") {
        ctx.fillStyle = "#243044"; ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
        ctx.strokeStyle = "#58a6ff"; ctx.lineWidth = 2;
        ctx.strokeRect(o.x + 2, GROUND - o.h + 2, o.w - 4, o.h - 4);
      } else {
        const spikes = o.type === "double" ? 2 : 1, sw = o.w / spikes;
        ctx.fillStyle = "#f85149";
        for (let i = 0; i < spikes; i++) {
          ctx.beginPath();
          ctx.moveTo(o.x + i * sw, GROUND);
          ctx.lineTo(o.x + i * sw + sw / 2, GROUND - o.h);
          ctx.lineTo(o.x + (i + 1) * sw, GROUND);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    if (!dead) {
      ctx.save();
      ctx.translate(110 + SIZE / 2, y + SIZE / 2);
      ctx.rotate(rot);
      ctx.fillStyle = "#3fb950";
      ctx.beginPath(); ctx.roundRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE, 7); ctx.fill();
      ctx.fillStyle = "#06280f";
      ctx.fillRect(-4, -9, 6, 6); ctx.fillRect(8, -9, 6, 6);
      ctx.fillRect(-5, 5, 14, 4);
      ctx.restore();
    }
    particles.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 6, 6); });
    ctx.globalAlpha = 1;
  }
  function loop(t) {
    if (!playing) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    update(dt);
    if (playing) { draw(); raf = requestAnimationFrame(loop); }
  }
  $("dash-start").addEventListener("click", () => {
    reset(); tries++; playing = true; lastT = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); sync();
    $("dash-status").textContent = "Jump the red spikes. The tall block needs an early jump.";
  });
  cv.addEventListener("pointerdown", jump);
  reset();
  return { jump };
})();

/* ---------------- Turbo Racer (pseudo-3D road) ---------------- */
const racerGame = (() => {
  const cv = $("race-canvas"), ctx = cv.getContext("2d");
  const HORIZON = 150;
  let playerX, speed, score, cars, roadOffset, curve, curveTarget, curveTimer,
      playing = false, raf = null, lastT = 0, spawnIn, keys = {}, touchDir = 0;
  $("race-best").textContent = store.get("race-best", 0);
  function reset() {
    playerX = 0; speed = 0; score = 0; cars = []; roadOffset = 0;
    curve = 0; curveTarget = 0; curveTimer = 3; spawnIn = 1.2; sync(); draw();
  }
  function sync() {
    $("race-score").textContent = Math.floor(score);
    $("race-speed").textContent = Math.round(speed * 3.2) + " km/h";
    if (Math.floor(score) > store.get("race-best", 0)) {
      store.set("race-best", Math.floor(score));
      $("race-best").textContent = Math.floor(score);
    }
  }
  function spawnCar() {
    cars.push({
      lane: [-0.62, 0, 0.62][Math.floor(Math.random() * 3)] + (Math.random() - 0.5) * 0.12,
      z: 1, passed: false,
      color: ["#f85149", "#f0b429", "#58a6ff", "#bc8cff", "#e6edf3"][Math.floor(Math.random() * 5)]
    });
  }
  function roadCenterAt(t) { // t: 0 near camera, 1 horizon
    return cv.width / 2 + curve * 260 * t * t - playerX * 130 * (1 - t);
  }
  function update(dt) {
    const boost = keys.up ? 1.45 : 1;
    speed = Math.min(62 * boost, speed + dt * 16);
    score += speed * dt * 1.4;
    roadOffset = (roadOffset + speed * dt * 0.14) % 1;
    curveTimer -= dt;
    if (curveTimer <= 0) { curveTarget = (Math.random() - 0.5) * 1.7; curveTimer = 3 + Math.random() * 3; }
    curve += (curveTarget - curve) * dt * 0.55;
    const steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0) + touchDir;
    playerX += steer * dt * 1.55;
    playerX -= curve * dt * speed * 0.006; // centrifugal push
    playerX = Math.max(-1.25, Math.min(1.25, playerX));
    if (Math.abs(playerX) > 1.02) speed = Math.max(18, speed - dt * 42); // off-road drag
    spawnIn -= dt;
    if (spawnIn <= 0) { spawnCar(); spawnIn = Math.max(0.55, 1.5 - speed / 70) * (0.7 + Math.random() * 0.7); }
    for (const car of cars) {
      car.z -= dt * (0.16 + speed / 240);
      if (!car.passed && car.z < 0.06) {
        car.passed = true;
        const gap = Math.abs(car.lane - playerX);
        if (gap < 0.34) {
          playing = false;
          $("race-status").textContent =
            `Crash at ${Math.floor(score)} points. Press Start engine to go again.`;
          draw(); return;
        }
        if (gap < 0.62) { score += 60; $("race-status").textContent = "Near miss. Plus 60."; }
      }
    }
    cars = cars.filter((c) => c.z > -0.08);
    sync();
  }
  function drawCar(x, y, w, color, isPlayer) {
    const h = w * 0.52;
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(x, y + h * 0.52, w * 0.52, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111";
    [[-0.46, 0.18], [0.34, 0.18], [-0.46, -0.34], [0.34, -0.34]].forEach(([fx, fy]) =>
      ctx.fillRect(x + fx * w, y + fy * h, w * 0.13, h * 0.34));
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, w * 0.14); ctx.fill();
    ctx.fillStyle = "#16202e";
    ctx.beginPath(); ctx.roundRect(x - w * 0.34, y - h * 0.42, w * 0.68, h * 0.44, w * 0.1); ctx.fill();
    ctx.fillStyle = isPlayer ? "#7ee787" : "#ffd7d5";
    ctx.fillRect(x - w * 0.42, y + h * 0.3, w * 0.2, h * 0.13);
    ctx.fillRect(x + w * 0.22, y + h * 0.3, w * 0.2, h * 0.13);
    if (isPlayer) {
      ctx.fillStyle = "#0d3a18";
      ctx.fillRect(x - w * 0.5, y + h * 0.44, w, h * 0.1);
    }
  }
  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, "#1b2a52"); sky.addColorStop(0.75, "#7a3b5e"); sky.addColorStop(1, "#e8833a");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, cv.width, HORIZON);
    ctx.fillStyle = "#ffd9a0";
    ctx.beginPath(); ctx.arc(cv.width * 0.72, 92, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#14263a";
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= cv.width; x += 40)
      ctx.lineTo(x, HORIZON - 18 - Math.abs(Math.sin(x * 0.021 + 2)) * 44);
    ctx.lineTo(cv.width, HORIZON); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#12351f"; ctx.fillRect(0, HORIZON, cv.width, cv.height - HORIZON);
    const rows = 26;
    for (let i = rows - 1; i >= 0; i--) {
      const t1 = i / rows, t2 = (i + 1) / rows;
      const y1 = HORIZON + Math.pow(1 - t1, 2.6) * (cv.height - HORIZON);
      const y2 = HORIZON + Math.pow(1 - t2, 2.6) * (cv.height - HORIZON);
      const w1 = 26 + Math.pow(1 - t1, 2.2) * 470;
      const w2 = 26 + Math.pow(1 - t2, 2.2) * 470;
      const c1 = roadCenterAt(t1), c2 = roadCenterAt(t2);
      const band = Math.floor((t1 * 14 + roadOffset * 14)) % 2 === 0;
      ctx.fillStyle = band ? "#1d5c33" : "#18502c";
      ctx.fillRect(0, y2, cv.width, y1 - y2 + 1);
      ctx.fillStyle = band ? "#f85149" : "#e6edf3";
      ctx.beginPath();
      ctx.moveTo(c1 - w1 / 2 - w1 * 0.045, y1); ctx.lineTo(c2 - w2 / 2 - w2 * 0.045, y2);
      ctx.lineTo(c2 + w2 / 2 + w2 * 0.045, y2); ctx.lineTo(c1 + w1 / 2 + w1 * 0.045, y1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = band ? "#2e3440" : "#272d38";
      ctx.beginPath();
      ctx.moveTo(c1 - w1 / 2, y1); ctx.lineTo(c2 - w2 / 2, y2);
      ctx.lineTo(c2 + w2 / 2, y2); ctx.lineTo(c1 + w1 / 2, y1);
      ctx.closePath(); ctx.fill();
      if (band) {
        ctx.fillStyle = "rgba(255,255,255,.75)";
        [-0.31, 0.31].forEach((f) => {
          ctx.beginPath();
          ctx.moveTo(c1 + f * w1 - w1 * 0.012, y1); ctx.lineTo(c2 + f * w2 - w2 * 0.012, y2);
          ctx.lineTo(c2 + f * w2 + w2 * 0.012, y2); ctx.lineTo(c1 + f * w1 + w1 * 0.012, y1);
          ctx.closePath(); ctx.fill();
        });
      }
    }
    const sorted = [...cars].sort((a, b) => b.z - a.z);
    for (const car of sorted) {
      const t = Math.max(0, Math.min(1, car.z));
      const y = HORIZON + Math.pow(1 - t, 2.6) * (cv.height - HORIZON);
      const roadW = 26 + Math.pow(1 - t, 2.2) * 470;
      const x = cv.width / 2 + curve * 260 * t * t + (car.lane - playerX * (1 - t)) * roadW * 0.42 + playerX * 46 * (1 - t);
      drawCar(x, y - roadW * 0.045, Math.max(8, roadW * 0.21), car.color, false);
    }
    const px = cv.width / 2 + playerX * 46;
    drawCar(px, cv.height - 52, 118, "#3fb950", true);
    if (keys.up && playing) {
      ctx.fillStyle = "rgba(240,180,41,.9)";
      ctx.beginPath();
      ctx.moveTo(px - 34, cv.height - 18); ctx.lineTo(px - 22, cv.height - 2); ctx.lineTo(px - 12, cv.height - 18);
      ctx.moveTo(px + 12, cv.height - 18); ctx.lineTo(px + 22, cv.height - 2); ctx.lineTo(px + 34, cv.height - 18);
      ctx.fill();
    }
  }
  function loop(t) {
    if (!playing) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    update(dt);
    if (playing) { draw(); raf = requestAnimationFrame(loop); }
  }
  $("race-start").addEventListener("click", () => {
    reset(); playing = true; lastT = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    $("race-status").textContent = "Go. Hold up for boost, near misses pay bonus.";
  });
  const setTouch = (e) => {
    const r = cv.getBoundingClientRect();
    touchDir = (e.clientX - r.left) < r.width / 2 ? -1 : 1;
  };
  cv.addEventListener("pointerdown", setTouch);
  cv.addEventListener("pointermove", (e) => { if (e.buttons) setTouch(e); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
    cv.addEventListener(ev, () => { touchDir = 0; }));
  reset();
  return { keys };
})();

/* ---------------- Keyboard for the new games ---------------- */
document.addEventListener("keydown", (e) => {
  const game = currentGame();
  const k = e.key;
  if (game === "runner") {
    if (k === "ArrowLeft" || k === "a" || k === "A") { runner.act("left"); e.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { runner.act("right"); e.preventDefault(); }
    else if (k === "ArrowUp" || k === "w" || k === "W" || k === " ") { runner.act("jump"); e.preventDefault(); }
    else if (k === "ArrowDown" || k === "s" || k === "S") { runner.act("slide"); e.preventDefault(); }
  } else if (game === "stack" && k === " ") {
    stackGame.drop(); e.preventDefault();
  } else if (game === "dash" && (k === " " || k === "ArrowUp" || k === "w" || k === "W")) {
    dashGame.jump(); e.preventDefault();
  } else if (game === "racer") {
    if (k === "ArrowLeft" || k === "a" || k === "A") { racerGame.keys.left = true; e.preventDefault(); }
    if (k === "ArrowRight" || k === "d" || k === "D") { racerGame.keys.right = true; e.preventDefault(); }
    if (k === "ArrowUp" || k === "w" || k === "W") { racerGame.keys.up = true; e.preventDefault(); }
  }
});
document.addEventListener("keyup", (e) => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") racerGame.keys.left = false;
  if (k === "ArrowRight" || k === "d" || k === "D") racerGame.keys.right = false;
  if (k === "ArrowUp" || k === "w" || k === "W") racerGame.keys.up = false;
});

document.querySelectorAll(".pick").forEach((btn) => {
  btn.addEventListener("click", () => {
    setTimeout(() => {
      if (btn.dataset.game === "runner") runner.fit();
      if (btn.dataset.game === "stack") stackGame.fit();
    }, 60);
  });
});

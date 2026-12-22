/* Outside page: a six-hole putting course. Drag back from the ball like a slingshot and let go.
   Each green has its own shape and slope. The slope is a height map: lighter grass is higher, the arrows show which way it pulls. */
(() => {
  const box = document.querySelector("[data-putt]");
  if (!box) return;
  const canvas = box.querySelector("canvas"), msg = box.querySelector(".putt-msg"), outS = box.querySelector("[data-putt-strokes]"), outH = box.querySelector("[data-putt-hole]"), card = box.querySelector("[data-putt-card]");
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  // green units: 100 wide, 160 long. tilt pulls the ball (units per second squared); bumps are hills (a > 0) or bowls (a < 0)
  const W = 100, H = 160, R = 3.4, ROLL = 52, TOP = 112, PAR = 2, MAX = 6;
  const HOLES = [
    { name: "Straight in", tip: "It breaks a little to the right.", g: [50, 80, 38, 76], hole: [50, 30], start: [50, 134], tilt: [6, 0], bumps: [], sand: [[90, 40, 9, 16]] },
    { name: "Uphill", tip: "Uphill all the way. Hit it firmer.", g: [50, 84, 47, 70], hole: [58, 34], start: [42, 136], tilt: [0, 15], bumps: [], sand: [[9, 70, 8, 18]] },
    { name: "The ridge", tip: "A ridge across the middle, and it all leans right. It needs pace to climb.", g: [50, 80, 47, 76], hole: [50, 30], start: [50, 136], tilt: [8, 0], bumps: [{ x: 50, y: 86, sx: 60, sy: 9, a: 200 }], sand: [[93, 100, 7, 14]] },
    { name: "Double break", tip: "A hill on the right and a slope to the left.", g: [48, 82, 44, 72], hole: [34, 36], start: [64, 136], tilt: [-7, 0], bumps: [{ x: 60, y: 82, sx: 14, sy: 20, a: 260 }], sand: [[8, 112, 8, 15]] },
    { name: "The bowl", tip: "Go around the hill. The hole sits in a bowl.", g: [50, 80, 46, 76], hole: [62, 34], start: [38, 136], tilt: [0, 0], bumps: [{ x: 62, y: 34, sx: 10, sy: 10, a: -80 }, { x: 47, y: 86, sx: 13, sy: 15, a: 400 }], sand: [[91, 66, 8, 17], [10, 40, 7, 12]] },
    { name: "Downhill slider", tip: "Downhill and sliding right. Barely touch it.", g: [52, 80, 41, 76], hole: [64, 40], start: [36, 132], tilt: [10, -15], bumps: [], sand: [[90, 120, 9, 14]] }
  ];
  let n = 0, G, ball, aim = null, strokes = 0, scores = [], raf = 0, last = 0, sunk = 0, k = 1, ox = 0, oy = 0, trail = [], burst = [], layer = null, best = 0, done = false;
  try { best = +localStorage.getItem("puttBest") || 0; } catch (e) { /* private mode */ }

  // the slope: height h(x, y) and the pull on a rolling ball, which is downhill: -grad h
  const height = (x, y) => -(G.tilt[0] * x + G.tilt[1] * y) + G.bumps.reduce((s, b) => s + b.a * Math.exp(-((x - b.x) ** 2 / (2 * b.sx ** 2) + (y - b.y) ** 2 / (2 * b.sy ** 2))), 0);
  const pull = (x, y) => { let px = G.tilt[0], py = G.tilt[1]; G.bumps.forEach(b => { const e = b.a * Math.exp(-((x - b.x) ** 2 / (2 * b.sx ** 2) + (y - b.y) ** 2 / (2 * b.sy ** 2))); px += e * (x - b.x) / b.sx ** 2; py += e * (y - b.y) / b.sy ** 2; }); return [px, py]; };
  const inside = (x, y, m = 0) => { const [cx, cy, rx, ry] = G.g; return ((x - cx) / (rx - m)) ** 2 + ((y - cy) / (ry - m)) ** 2 <= 1; };

  function setHole(i) {
    n = i; G = HOLES[i]; layer = null; trail = []; strokes = 0; sunk = 0; aim = null;
    ball = { x: G.start[0], y: G.start[1], vx: 0, vy: 0 };
    outS.textContent = 0; outS.nextSibling.textContent = " putts"; outH.textContent = `Hole ${i + 1} of ${HOLES.length}`;
    msg.textContent = `Hole ${i + 1}, ${G.name}. ${G.tip}`; scorecard(); draw();
  }
  function scorecard() {
    const tot = scores.reduce((a, b) => a + b, 0), cls = s => s == null ? "" : s < PAR ? "u" : s === PAR ? "p" : "o";
    card.innerHTML = `<span class="h">Hole</span>${HOLES.map((_, i) => `<span class="h${i === n && !done ? " now" : ""}">${i + 1}</span>`).join("")}<span class="h">Total</span>` +
      `<span class="h">Putts</span>${HOLES.map((_, i) => `<b class="${cls(scores[i])}${i === n && !done ? " now" : ""}">${scores[i] ?? ""}</b>`).join("")}<b>${scores.length ? tot : ""}</b>`;
    card.setAttribute("aria-label", scores.length ? `Scorecard: ${scores.length} holes played, ${tot} putts, par ${scores.length * PAR}` : "Scorecard: no holes played yet");
  }
  const word = s => s === 1 ? "Hole in one! A birdie." : s === PAR ? "Par." : s === PAR + 1 ? "Bogey." : s === PAR + 2 ? "Double bogey." : `${s} putts.`;

  // the green, its shading and slope arrows, drawn once per hole and size
  function paintLayer(w, h, d) {
    const L = document.createElement("canvas"); L.width = Math.round(w * d); L.height = Math.round(h * d);
    const c = L.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = "#24502a"; c.fillRect(0, 0, w, h);
    c.translate(ox, oy); c.scale(k, k);
    for (let y = -30; y < H + 30; y += 7) for (let x = -40; x < W + 40; x += 7) { c.fillStyle = (x * 13 + y * 7) % 3 ? "#ffffff05" : "#00000010"; c.fillRect(x, y, 3, 3); }   // rough
    G.sand.forEach(([x, y, rx, ry]) => { c.fillStyle = "#cdb78a"; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.strokeStyle = "#a8915f"; c.lineWidth = .8; c.stroke(); });
    const [cx, cy, rx, ry] = G.g;
    c.fillStyle = "#2f6a2f"; c.beginPath(); c.ellipse(cx, cy, rx + 3, ry + 3, 0, 0, 7); c.fill();          // fringe
    c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.clip();
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#4a8b43" : "#3f7d3a"; c.fillRect(i * 9 - 4, 0, 9, H); }   // mowing stripes
    // height shading: lighter is higher
    let lo = Infinity, hi = -Infinity; const S = 2.5, vals = [];
    for (let y = cy - ry; y < cy + ry; y += S) for (let x = cx - rx; x < cx + rx; x += S) { const v = height(x, y); vals.push([x, y, v]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const span = hi - lo || 1;
    vals.forEach(([x, y, v]) => { const t = (v - lo) / span - .5; c.fillStyle = t > 0 ? `rgba(255,255,240,${(t * .34).toFixed(3)})` : `rgba(0,20,0,${(-t * .38).toFixed(3)})`; c.fillRect(x, y, S + .1, S + .1); });
    // slope arrows: which way a rolling ball gets pulled
    c.strokeStyle = "#ffffff4d"; c.fillStyle = "#ffffff4d"; c.lineWidth = .7;
    for (let y = cy - ry + 10; y < cy + ry; y += 13) for (let x = cx - rx + 8; x < cx + rx; x += 13) {
      if (!inside(x, y, 4) || Math.hypot(x - G.hole[0], y - G.hole[1]) < 9) continue;
      const [px, py] = pull(x, y), m = Math.hypot(px, py); if (m < 1.5) continue;
      const len = Math.min(8, 2 + m * .32), ux = px / m, uy = py / m, ex = x + ux * len / 2, ey = y + uy * len / 2;
      c.beginPath(); c.moveTo(x - ux * len / 2, y - uy * len / 2); c.lineTo(ex, ey); c.stroke();
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - ux * 2.2 - uy * 1.4, ey - uy * 2.2 + ux * 1.4); c.lineTo(ex - ux * 2.2 + uy * 1.4, ey - uy * 2.2 - ux * 1.4); c.fill();
    }
    c.restore();
    c.strokeStyle = "#2c5a28"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.stroke();
    return L;
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const z = canvas.getBoundingClientRect().width / w || 1, d = Math.min(devicePixelRatio || 1, 2) * z;   // z: the page is scaled up on big screens
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); layer = null; }
    k = Math.min(w / W, h / H); ox = (w - W * k) / 2; oy = (h - H * k) / 2;
    if (!layer) layer = paintLayer(w, h, d);
    const c = canvas.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); c.setTransform(d, 0, 0, d, 0, 0); c.translate(ox, oy); c.scale(k, k);
    // last putt's path, so you can see the break
    if (trail.length > 1) { c.strokeStyle = "#ffffff70"; c.lineWidth = .8; c.setLineDash([1.2, 2]); c.beginPath(); trail.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); }
    // hole and flag
    const [hx, hy] = G.hole;
    c.fillStyle = "#0d1a0c"; c.beginPath(); c.arc(hx, hy, R, 0, 7); c.fill(); c.strokeStyle = "#ffffff55"; c.lineWidth = .5; c.stroke();
    c.strokeStyle = "#e9e3d4"; c.lineWidth = .9; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy - 22); c.stroke();
    c.fillStyle = "#dfb45d"; c.beginPath(); c.moveTo(hx, hy - 22); c.lineTo(hx + 11, hy - 18.5); c.lineTo(hx, hy - 15); c.fill();
    c.fillStyle = "#120d04"; c.font = "700 4.6px 'IBM Plex Mono', monospace"; c.fillText(String(n + 1), hx + 2.2, hy - 17.2);
    // aim line and power: the drag sets direction and strength
    if (aim) { const dx = aim[0] - ball.x, dy = aim[1] - ball.y, p = Math.min(1, Math.hypot(dx, dy) / 45); c.strokeStyle = `rgba(240,207,137,${.4 + p * .6})`; c.lineWidth = 1.4; c.setLineDash([3, 2.5]); c.beginPath(); c.moveTo(ball.x, ball.y); c.lineTo(ball.x - dx * 1.6, ball.y - dy * 1.6); c.stroke(); c.setLineDash([]);
      c.fillStyle = "#00000066"; c.fillRect(4, 149, 30, 7); c.fillStyle = p > .85 ? "#ff9b7a" : "#f0cf89"; c.fillRect(5, 150, 28 * p, 5); c.fillStyle = "#fff"; c.font = "600 4.2px 'IBM Plex Mono', monospace"; c.fillText("POWER", 5, 147); }
    if (!sunk) { c.fillStyle = "#00000040"; c.beginPath(); c.ellipse(ball.x + .9, ball.y + 1, 2.3, 1.6, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(ball.x, ball.y, 2.1, 0, 7); c.fill(); }
    burst.forEach(p => { c.fillStyle = p.c; c.fillRect(p.x, p.y, 1.4, 2); });
  }

  const moving = () => Math.hypot(ball.vx, ball.vy) > 1.2;
  function holed() {
    sunk = 1; scores[n] = strokes; box.classList.add("in");
    const s = strokes; msg.textContent = `${word(s)} ${s === 1 ? "" : `In the hole in ${s} putts.`}`.trim();
    if (s === 1 && !calm()) for (let i = 0; i < 40; i++) burst.push({ x: G.hole[0], y: G.hole[1], vx: (Math.random() - .5) * 70, vy: -20 - Math.random() * 60, c: i % 3 ? "#dfb45d" : "#fff", life: 1.4 });
    scorecard(); setTimeout(nextHole, s === 1 ? 2200 : 1700);
  }
  function nextHole() {
    box.classList.remove("in"); burst = [];
    if (n + 1 < HOLES.length) { setHole(n + 1); return; }
    done = true; const tot = scores.reduce((a, b) => a + b, 0), par = PAR * HOLES.length, rel = tot - par, rec = !best || tot < best;
    if (rec) { best = tot; try { localStorage.setItem("puttBest", tot); } catch (e) { /* private mode */ } }
    msg.textContent = `Round over: ${tot} putts, ${rel === 0 ? "even par" : rel > 0 ? `${rel} over par` : `${-rel} under par`}${rec ? ". Your best round yet" : `. Your best is ${best}`}. Tap the green to play again.`;
    scorecard(); draw();
  }
  function frame(now) {
    raf = 0; const dt = Math.min(.033, Math.max(0, (now - last) / 1000)); last = now;
    for (let s = 0; s < 4 && !sunk; s++) {
      // grass slows the ball by a steady amount; the slope only pulls while it's rolling
      const h = dt / 4; let sp = Math.hypot(ball.vx, ball.vy);
      if (sp > 0) { const ns = Math.max(0, sp - ROLL * h) / sp; ball.vx *= ns; ball.vy *= ns; if (ns) { const [px, py] = pull(ball.x, ball.y); ball.vx += px * h; ball.vy += py * h; } }
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      const dx = ball.x - G.hole[0], dy = ball.y - G.hole[1], dist = Math.hypot(dx, dy); sp = Math.hypot(ball.vx, ball.vy);
      if (dist < R * 1.15 && sp > 46 && sp < 70) { ball.vx += dx * 3; ball.vy += dy * 3; }      // too fast: it lips out
      if (dist < R && sp <= 46) { holed(); break; }
      // off the green: it bounces back off the fringe
      const [cx, cy, rx, ry] = G.g, ex = (ball.x - cx) / (rx - 2), ey = (ball.y - cy) / (ry - 2);
      if (ex * ex + ey * ey > 1) { const a = Math.atan2(ey, ex); ball.x = cx + Math.cos(a) * (rx - 2); ball.y = cy + Math.sin(a) * (ry - 2); ball.vx *= -.35; ball.vy *= -.35; }
    }
    if (!sunk) { const t = trail[trail.length - 1]; if (!t || Math.hypot(t[0] - ball.x, t[1] - ball.y) > 1.5) trail.push([ball.x, ball.y]); }
    burst.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 90 * dt; b.life -= dt; }); burst = burst.filter(b => b.life > 0);
    if (!sunk && !moving() && Math.hypot(ball.vx, ball.vy) > 0) {
      ball.vx = ball.vy = 0;
      if (strokes >= MAX) { msg.textContent = `That’s ${MAX}. Pick it up and move on.`; scores[n] = MAX; scorecard(); sunk = 1; setTimeout(nextHole, 1500); }
      else msg.textContent = `${strokes} putt${strokes > 1 ? "s" : ""} so far. ${G.tip}`;
    }
    draw(); if ((!sunk && moving()) || burst.length) raf = requestAnimationFrame(frame);
  }
  const toGreen = e => { const r = canvas.getBoundingClientRect(), z = r.width / canvas.clientWidth || 1; return [((e.clientX - r.left) / z - ox) / k, ((e.clientY - r.top) / z - oy) / k]; };
  const shoot = () => {
    if (!aim) return; const dx = aim[0] - ball.x, dy = aim[1] - ball.y, p = Math.min(1, Math.hypot(dx, dy) / 45); aim = null;
    if (p < .04) { draw(); return; }
    const s = TOP * p / (Math.hypot(dx, dy) || 1); ball.vx = -dx * s; ball.vy = -dy * s; strokes++; outS.textContent = strokes; outS.nextSibling.textContent = strokes === 1 ? " putt" : " putts"; msg.textContent = "Rolling…"; trail = [[ball.x, ball.y]];
    last = performance.now();
    if (calm()) { for (let i = 0; i < 600 && moving() && !sunk; i++) frame(last + 16 * i); } else { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  };
  canvas.addEventListener("pointerdown", e => {
    if (done) { done = false; scores = []; setHole(0); return; }
    if (sunk || moving()) return; const [x, y] = toGreen(e); if (Math.hypot(x - ball.x, y - ball.y) > 16) return;
    aim = [x, y]; try { canvas.setPointerCapture(e.pointerId); } catch (x2) { /* no capture for this pointer */ } e.preventDefault(); draw();
  });
  canvas.addEventListener("pointermove", e => { if (!aim) return; aim = toGreen(e); draw(); });
  canvas.addEventListener("pointerup", shoot); canvas.addEventListener("pointercancel", () => { aim = null; draw(); });
  // keyboard: arrow keys aim, space putts
  let kaim = { a: -Math.PI / 2, p: .5 };
  canvas.addEventListener("keydown", e => {
    if (done && (e.key === " " || e.key === "Enter")) { done = false; scores = []; setHole(0); e.preventDefault(); return; }
    if (sunk || moving()) return;
    if (e.key === "ArrowLeft") kaim.a -= .06; else if (e.key === "ArrowRight") kaim.a += .06; else if (e.key === "ArrowUp") kaim.p = Math.min(1, kaim.p + .05); else if (e.key === "ArrowDown") kaim.p = Math.max(.05, kaim.p - .05);
    else if (e.key === " " || e.key === "Enter") { shoot(); e.preventDefault(); return; } else return;
    e.preventDefault(); aim = [ball.x - Math.cos(kaim.a) * 45 * kaim.p, ball.y - Math.sin(kaim.a) * 45 * kaim.p]; draw();
  });
  addEventListener("resize", draw); setHole(0);
  box._putt = { ball: () => ball, hole: () => n, scores: () => [...scores], go: i => setHole(i), shot(dx, dy) { aim = [ball.x + dx, ball.y + dy]; shoot(); } };
})();

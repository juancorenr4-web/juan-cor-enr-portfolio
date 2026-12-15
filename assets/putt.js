/* Outside page: sink a putt. Drag back from the ball like a slingshot and let go. */
(() => {
  const box = document.querySelector("[data-putt]");
  if (!box) return;
  const canvas = box.querySelector("canvas"), msg = box.querySelector(".putt-msg"), outS = box.querySelector("[data-putt-strokes]"), outM = box.querySelector("[data-putt-made]");
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  // the green in its own units: 100 wide, 160 long, hole near the top, a gentle slope to the right
  const W = 100, H = 160, HOLE = { x: 50, y: 30, r: 3.4 }, SLOPE = 6, ROLL = 52, TOP = 112;      // slope pull, rolling resistance and top speed, in green units per second
  let ball, aim = null, strokes = 0, made = 0, raf = 0, last = 0, sunk = 0, k = 1, ox = 0, oy = 0;
  const reset = () => { ball = { x: 50 + (Math.random() - .5) * 30, y: 132, vx: 0, vy: 0 }; strokes = 0; sunk = 0; outS.textContent = 0; };
  const toGreen = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - ox) / k, (e.clientY - r.top - oy) / k]; };
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const c = canvas.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    k = Math.min(w / W, h / H); ox = (w - W * k) / 2; oy = (h - H * k) / 2; c.translate(ox, oy); c.scale(k, k);
    // mown stripes, the fringe and slope arrows
    c.fillStyle = "#3f7d3a"; c.beginPath(); c.ellipse(50, 80, 49, 79, 0, 0, 7); c.fill(); c.save(); c.clip();
    for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? "#4a8b43" : "#3d7a37"; c.fillRect(i * 10, 0, 10, H); }
    c.strokeStyle = "#ffffff26"; c.lineWidth = .8; for (let y = 50; y < 150; y += 28) { c.beginPath(); c.moveTo(28, y); c.lineTo(72, y); c.lineTo(68, y - 3); c.moveTo(72, y); c.lineTo(68, y + 3); c.stroke(); } c.restore();
    c.strokeStyle = "#2c5a28"; c.lineWidth = 2.5; c.beginPath(); c.ellipse(50, 80, 49, 79, 0, 0, 7); c.stroke();
    // hole and flag
    c.fillStyle = "#0d1a0c"; c.beginPath(); c.arc(HOLE.x, HOLE.y, HOLE.r, 0, 7); c.fill(); c.strokeStyle = "#e9e3d4"; c.lineWidth = .9; c.beginPath(); c.moveTo(HOLE.x, HOLE.y); c.lineTo(HOLE.x, HOLE.y - 22); c.stroke(); c.fillStyle = "#dfb45d"; c.beginPath(); c.moveTo(HOLE.x, HOLE.y - 22); c.lineTo(HOLE.x + 11, HOLE.y - 18.5); c.lineTo(HOLE.x, HOLE.y - 15); c.fill();
    // aim line: the drag sets direction and power
    if (aim) { const dx = aim[0] - ball.x, dy = aim[1] - ball.y, p = Math.min(1, Math.hypot(dx, dy) / 45); c.strokeStyle = `rgba(240,207,137,${.4 + p * .6})`; c.lineWidth = 1.4; c.setLineDash([3, 2.5]); c.beginPath(); c.moveTo(ball.x, ball.y); c.lineTo(ball.x - dx * 1.6, ball.y - dy * 1.6); c.stroke(); c.setLineDash([]); c.fillStyle = "#f0cf89"; c.fillRect(6, 150, 22 * p, 3); c.strokeStyle = "#ffffff66"; c.lineWidth = .6; c.strokeRect(6, 150, 22, 3); }
    if (!sunk) { c.fillStyle = "#00000040"; c.beginPath(); c.ellipse(ball.x + .9, ball.y + 1, 2.3, 1.6, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(ball.x, ball.y, 2.1, 0, 7); c.fill(); }
  }
  const moving = () => Math.hypot(ball.vx, ball.vy) > 1.2;
  function frame(now) {
    raf = 0; const dt = Math.min(.033, Math.max(0, (now - last) / 1000)); last = now;
    for (let s = 0; s < 4; s++) {
      // grass slows the ball by a steady amount; the slope only pulls while it's rolling
      const h = dt / 4; let sp = Math.hypot(ball.vx, ball.vy); if (sp > 0) { const ns = Math.max(0, sp - ROLL * h) / sp; ball.vx *= ns; ball.vy *= ns; if (ns) ball.vx += SLOPE * h; } ball.x += ball.vx * h; ball.y += ball.vy * h;
      const dx = ball.x - HOLE.x, dy = ball.y - HOLE.y; sp = Math.hypot(ball.vx, ball.vy);
      if (Math.hypot(dx, dy) < HOLE.r * 1.15 && sp > 46 && sp < 70) { ball.vx += dx * 3; ball.vy += dy * 3; }      // too fast: it lips out
      if (Math.hypot(dx, dy) < HOLE.r && sp <= 46) { sunk = 1; made++; outM.textContent = made; msg.textContent = strokes === 1 ? "In the hole in one putt. Nice." : `In the hole in ${strokes} putts.`; box.classList.add("in"); setTimeout(() => { box.classList.remove("in"); reset(); msg.textContent = "New ball. Drag back from it and let go."; draw(); }, 1700); break; }
      // off the green: bring it back to the edge
      const ex = (ball.x - 50) / 47, ey = (ball.y - 80) / 77; if (ex * ex + ey * ey > 1) { const a = Math.atan2(ey, ex); ball.x = 50 + Math.cos(a) * 47; ball.y = 80 + Math.sin(a) * 77; ball.vx *= -.35; ball.vy *= -.35; }
    }
    if (!sunk && !moving() && Math.hypot(ball.vx, ball.vy) > 0) { ball.vx = ball.vy = 0; if (strokes) msg.textContent = `${strokes} putt${strokes > 1 ? "s" : ""} so far. Watch the slope to the right.`; }
    draw(); if (!sunk && moving()) raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener("pointerdown", e => { if (sunk || moving()) return; const [x, y] = toGreen(e); if (Math.hypot(x - ball.x, y - ball.y) > 16) return; aim = [x, y]; canvas.setPointerCapture?.(e.pointerId); e.preventDefault(); draw(); });
  canvas.addEventListener("pointermove", e => { if (!aim) return; aim = toGreen(e); draw(); });
  const shoot = () => { if (!aim) return; const dx = aim[0] - ball.x, dy = aim[1] - ball.y, p = Math.min(1, Math.hypot(dx, dy) / 45); aim = null; if (p < .04) { draw(); return; } const s = TOP * p / (Math.hypot(dx, dy) || 1); ball.vx = -dx * s; ball.vy = -dy * s; strokes++; outS.textContent = strokes; msg.textContent = "Rolling…"; if (calm()) { last = performance.now(); for (let i = 0; i < 400 && moving() && !sunk; i++) frame(last + 16 * i); } else { last = performance.now(); raf = requestAnimationFrame(frame); } };
  canvas.addEventListener("pointerup", shoot); canvas.addEventListener("pointercancel", () => { aim = null; draw(); });
  // keyboard: arrow keys aim, space putts
  let kaim = { a: -Math.PI / 2, p: .5 };
  canvas.addEventListener("keydown", e => { if (sunk || moving()) return; if (e.key === "ArrowLeft") kaim.a -= .06; else if (e.key === "ArrowRight") kaim.a += .06; else if (e.key === "ArrowUp") kaim.p = Math.min(1, kaim.p + .05); else if (e.key === "ArrowDown") kaim.p = Math.max(.05, kaim.p - .05); else if (e.key === " " || e.key === "Enter") { shoot(); e.preventDefault(); return; } else return; e.preventDefault(); aim = [ball.x - Math.cos(kaim.a) * 45 * kaim.p, ball.y - Math.sin(kaim.a) * 45 * kaim.p]; draw(); });
  addEventListener("resize", draw); reset(); draw();
  box._putt = { ball: () => ball, shot(dx, dy) { aim = [ball.x + dx, ball.y + dy]; shoot(); } };
})();

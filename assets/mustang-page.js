/* Mustang page: rolling year in the opening, the wind tunnel replayed from the team's data, and front views from the car models */
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const GOLD = "#dfb45d", LIGHT = "#f0cf89", CREAM = "#f4efe4", DIM = "#a59c89";
  const fit = c => { const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return null; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };

  /* ---------- the year follows the car as it changes ---------- */
  const year = $(".mh-year"), flow = $("#airflow");
  if (year && flow) {
    let shown = "", seen = true;
    const roll = () => { if (!seen) return; const t = flow._flow ? flow._flow.info().t : 0, e = clamp((t - .12) / .76), y = String(Math.round(1965 + 57 * e * e * (3 - 2 * e))); if (y !== shown) { shown = y; year.textContent = y; } requestAnimationFrame(roll); };
    new IntersectionObserver(es => { const was = seen; seen = es[0].isIntersecting; if (seen && !was) roll(); }).observe(year); roll();
  }

  /* ---------- run the wind tunnel ---------- */
  const tun = $("[data-tunnel]");
  if (tun) {
    // measured drag coefficients at each speed, 20 to 120 mph, and each model's frontal area
    const CD = {
      tunnel: [[.7997, .5146, .5514, .5158, .4988, .4805, .5025, .5188, .5161, .5194, .5183], [.7634, .3424, .4575, .4654, .4972, .4997, .5007, .5145, .5174, .5186, .5252]],
      cfd: [[.4870, .4843, .4814, .4799, .4781, .4772, .4762, .4755, .4749, .4753, .4748], [.4427, .4373, .4362, .4356, .4371, .4360, .4352, .4340, .4343, .4366, .4362]]
    };
    const AREA = [.02764, .02977], RHO = .002051, force = (cd, mph, a) => cd * .5 * RHO * (mph * 1.466667) ** 2 * a;
    const canvas = $("canvas", tun), slider = $("input", tun), read = $(".mv-read", tun), say = $(".mv-say", tun), go = $(".mv-go", tun), modes = $$("[data-mode]", tun);
    const cars = ["1965", "2022"].map(y => { const i = new Image(); i.src = `../assets/img/mustang-${y}-side.webp`; i.onload = () => draw(); return i; });
    let mode = "tunnel", mph = 60, v = 60, F = [0, 0], air = 0, last = 0, raf = 0, on = false, timer = 0, met = false;
    const cell = [0, 1, 2, 3].map(() => { const d = document.createElement("div"); d.innerHTML = "<b></b><span></span>"; read.append(d); return d; });
    const at = () => { const k = Math.round((mph - 20) / 10); return CD[mode].map(a => a[k]); };
    function words() {
      const cd = at(), f = cd.map((c, i) => force(c, mph, AREA[i])), gap = (cd[1] / cd[0] - 1) * 100;
      [[mph + " mph", "wind speed"], [Math.abs(gap).toFixed(1) + "%", gap < 0 ? "lower C<sub>D</sub> for the 2022" : "higher C<sub>D</sub> for the 2022"], [f[0].toFixed(3) + " lbf", "pushing on the 1965"], [f[1].toFixed(3) + " lbf", "pushing on the 2022"]].forEach(([a, b], i) => { cell[i].firstChild.textContent = a; cell[i].lastChild.innerHTML = b; });
      say.textContent = mode === "cfd" ? "In the simulation the 2022 car has the lower drag coefficient at every speed." : mph <= 30 ? "The push is only a few hundredths of a pound here, close to what the balance can’t tell apart from vibration." : mph < 70 ? "The readings settle down as the wind picks up." : mph < 110 ? "Double the wind speed and the drag goes up about four times." : "At full speed the two coefficients are nearly the same, and the bigger 2022 car gets pushed harder.";
      slider.value = mph; $("label b", tun).textContent = mph + " mph";
    }
    function draw() {
      const g = fit(canvas); if (!g) return; const [c, w, h] = g, L = h / 2, cw = Math.min(w * .5, L * 2.35), ch = cw / 3.135, x0 = w * .46 - cw / 2, K = clamp(w / 900, 1, 1.4);
      const font = (px, t = 700) => { c.font = `${t} ${px * K}px "Chakra Petch", Archivo, sans-serif`; };
      for (let i = 0; i < 2; i++) {
        const top = L * i, floor = top + L - 20, cy = floor - 30 - ch / 2, cd = at()[i];
        // smoke lines that rise over the roof and break up behind the car
        for (let k = 0; k < 11; k++) {
          const y = top + 34 + k * (L - 74) / 10, up = y < cy + ch * .1, near = Math.exp(-Math.pow((y - (up ? cy - ch * .5 : cy + ch * .55)) / (ch * .62), 2));
          const inside = y > cy - ch * .42 && y < cy + ch * .5; c.beginPath(); let pen = false;
          for (let x = 0; x <= w; x += 9) {
            const u = (x - x0) / cw, hump = clamp((u + .18) / .34) * clamp((1.16 - u) / .3), b = hump * hump * (3 - 2 * hump), lift = (inside ? (up ? (y - (cy - ch * .56)) : (cy + ch * .56 - y)) : near * ch * .2) * b * (up ? -1 : 1);
            const wake = clamp((u - .96) / .5) * (inside ? 1 : near) * ch * .13 * Math.sin(x * .035 + k * 1.7 - air * .045) * clamp(v / 70, .3, 1.2); pen ? c.lineTo(x, y + lift + wake) : c.moveTo(x, y + lift); pen = true;
          }
          c.strokeStyle = `rgba(214,232,250,${inside ? .34 : .2})`; c.lineWidth = 1.7; c.setLineDash([46, 22 + k % 3 * 9]); c.lineDashOffset = -air * (1 + (k % 4) * .07) + k * 31; c.stroke(); c.setLineDash([]);
        }
        // force balance post and floor
        c.fillStyle = "#3b3426"; c.fillRect(0, floor, w, 2); c.fillStyle = "#8d8570"; c.fillRect(x0 + cw * .5 - 4, cy + ch * .34, 8, floor - cy - ch * .34); c.fillRect(x0 + cw * .5 - 30, floor - 7, 60, 7);
        const shake = calm() ? 0 : Math.sin(air * .23 + i) * F[i] * 2.2; if (cars[i].complete && cars[i].naturalWidth) c.drawImage(cars[i], x0 + shake, cy - ch / 2, cw, ch);
        // the push, drawn to scale
        const l = F[i] / .48 * w * .23, ax = x0 + cw + 16, ay = cy + ch * .05; c.strokeStyle = c.fillStyle = GOLD; c.lineWidth = 7; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + Math.max(2, l - 12), ay); c.stroke(); c.beginPath(); c.moveTo(ax + l + 8, ay); c.lineTo(ax + l - 13, ay - 12); c.lineTo(ax + l - 13, ay + 12); c.closePath(); c.fill();
        c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round"; c.strokeStyle = "#0c0b09"; c.lineWidth = 6; font(17); const tx = Math.min(ax, w - 92 * K); c.strokeText(F[i].toFixed(3) + " lbf", tx, ay - 28); c.fillStyle = LIGHT; c.fillText(F[i].toFixed(3) + " lbf", tx, ay - 28);
        font(w < 520 ? 26 : 34); c.strokeText(i ? "2022" : "1965", 18, top + 34); c.fillStyle = CREAM; c.fillText(i ? "2022" : "1965", 18, top + 34); font(16, 600); c.strokeText(`Cd ${cd.toFixed(3)}`, 18, top + 34 + 28 * K); c.fillStyle = DIM; c.fillText(`Cd ${cd.toFixed(3)}`, 18, top + 34 + 28 * K);
      }
    }
    function frame(now) { raf = 0; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; v += (mph - v) * (1 - Math.exp(-dt * 5)); at().forEach((cd, i) => { F[i] += (force(cd, mph, AREA[i]) - F[i]) * (1 - Math.exp(-dt * 5)); }); if (!calm()) air += v * 6 * dt; draw(); if (on && (!calm() || Math.abs(v - mph) > .3)) raf = requestAnimationFrame(frame); }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { clearInterval(timer); timer = 0; go.textContent = mph >= 120 ? "Run it again" : "Run the test"; };
    const run = () => { met = true; mph = 20; words(); wake(); go.textContent = "Stop"; clearInterval(timer); timer = setInterval(() => { mph = Math.min(120, mph + 10); words(); wake(); if (mph >= 120) stop(); }, 1300); };
    go.addEventListener("click", () => { if (timer) stop(); else run(); });
    slider.addEventListener("input", () => { met = true; mph = +slider.value; stop(); words(); wake(); });
    modes.forEach(b => b.addEventListener("click", () => { mode = b.dataset.mode; modes.forEach(x => x.setAttribute("aria-pressed", x === b)); words(); wake(); }));
    new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting; if (on) { wake(); if (!met && !calm()) run(); } else if (timer) stop(); }, { threshold: .4 }).observe(canvas);
    addEventListener("resize", draw); words(); F = at().map((cd, i) => force(cd, mph, AREA[i])); draw(); (document.fonts ? document.fonts.load('700 16px "Chakra Petch"') : Promise.resolve()).then(draw);
    tun._run = { set(m, s) { met = true; if (timer) stop(); mode = m; mph = v = s; words(); F = at().map((cd, i) => force(cd, mph, AREA[i])); draw(); }, force: () => at().map((cd, i) => force(cd, mph, AREA[i])) };
  }

  /* ---------- front views: every point of each model, seen from the front bumper ---------- */
  $$("[data-front]").forEach(canvas => {
    const color = canvas.dataset.front === "1965" ? [223, 180, 93] : [240, 232, 214];
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return; io.disconnect();
      window.loadModel(`../assets/models/mustang-${canvas.dataset.front}.bin`).then(buf => {
        const u = new Uint16Array(buf), n = u.length / 3; let z0 = 65535, z1 = 0, y0 = 65535; for (let i = 0; i < n; i++) { const z = u[i * 3 + 2], y = u[i * 3 + 1]; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y < y0) y0 = y; }
        const paint = () => {
          const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (!W || !H) return; canvas.width = W; canvas.height = H;
          // both cars use the same scale, so the sizes compare fairly
          const s = Math.min(W * .86 / 31500, H * .86 / 22000), c = canvas.getContext("2d"), im = c.createImageData(W, H), a = new Float32Array(W * H), mid = (z0 + z1) / 2, dot = Math.max(1, Math.round(W / 520));
          for (let i = 0; i < n; i++) { const X = Math.round(W / 2 + (u[i * 3 + 2] - mid) * s), Y = Math.round(H * .93 - (u[i * 3 + 1] - y0) * s), b = .16 + .5 * Math.pow(1 - u[i * 3] / 65535, 3); for (let p = 0; p < dot; p++) for (let q = 0; q < dot; q++) { const x = X + p, y = Y + q; if (x >= 0 && x < W && y >= 0 && y < H) a[y * W + x] += b; } }
          for (let i = 0; i < a.length; i++) if (a[i]) { const v = 1 - Math.exp(-a[i] * .8); im.data[i * 4] = color[0]; im.data[i * 4 + 1] = color[1]; im.data[i * 4 + 2] = color[2]; im.data[i * 4 + 3] = v * 255; }
          c.putImageData(im, 0, 0);
        };
        paint(); let t = 0; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(paint, 150); }); canvas.classList.add("ready"); canvas.dataset.span = Math.round(z1 - z0);
      }).catch(() => { canvas.closest("figure").classList.add("no-view"); });
    }, { rootMargin: "500px 0px" }); io.observe(canvas);
  });
})();

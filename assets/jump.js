/* Stratosphere jump simulator. Same model as Juan's MATLAB script: explicit Euler with 0.01 s steps, gravity and air
   density that change with altitude, horizontal wind, and a parachute that opens over 3 seconds. */
(() => {
  const root = document.querySelector("[data-jump]"); if (!root) return;
  const $ = q => root.querySelector(q), cv = $("canvas"), c = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RHO = [1.225, .73643, .41351, .19476, .08891, .040084, .018410, .0084634, .0039957], RE = 6371000, GROUND = 1042, WIND = 5, H = .01;
  const rhoAt = z => { const q = Math.min(7, Math.max(0, Math.floor(z / 5000))); return RHO[q] + (RHO[q + 1] - RHO[q]) * (z / 5000 - q); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function simulate({ alt, mass, open }) {
    let vx = 5, vy = 0, x = 0, y = 0, t = 0, top = 0, topT = 0, topZ = 0, peak = 0; const out = [];
    for (let i = 0; i < 90000; i++) {
      t = i * H; const z = Math.max(GROUND, alt + y), rho = rhoAt(z), f = .5 * rho * .70, p = .5 * rho * 1.6 * 25.08, k = t < open ? f : t < open + 3 ? f + (p - f) * (t - open) / 3 : p;
      const V = Math.hypot(vx - WIND, vy), g = 9.80665 * (RE / (RE + z)) ** 2, D = k * V * V;
      if (V > top) { top = V; topT = t; topZ = z; } if (D > peak) peak = D; if (i % 25 === 0) out.push([t, z, V, D, x, rho]);
      vx += -k / mass * V * (vx - WIND) * H; vy += (-g - k / mass * V * vy) * H; x += vx * H; y += vy * H;
      if (alt + y <= GROUND) { t += H; break; }
    }
    const land = Math.hypot(vx, vy); out.push([t, GROUND, land, out[out.length - 1][3], x, rhoAt(GROUND)]);
    return { out, t, top, topT, topZ, peak, land, x };
  }

  const P = { alt: 38969.4, mass: 118, open: 260 }, REAL = { ...P };
  let run, now = 0, playing = false, last = 0, raf = 0, seen = false, touched = false;
  const at = t => { const i = clamp(t / .25, 0, run.out.length - 1.001), k = Math.floor(i), f = i - k, a = run.out[k], b = run.out[Math.min(k + 1, run.out.length - 1)]; return a.map((v, j) => mix(v, b[j], f)); };

  /* ---------- picture ---------- */
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 130 }, () => [rnd(), rnd(), rnd() * 1.3 + .3]), clouds = Array.from({ length: 11 }, () => [rnd(), rnd(), rnd() * .7 + .5]), streak = Array.from({ length: 34 }, () => [rnd(), rnd(), rnd()]);
  const ramp = (stops, v) => { for (let i = 0; i + 1 < stops.length; i++) if (v <= stops[i + 1][0]) { const t = clamp((v - stops[i][0]) / (stops[i + 1][0] - stops[i][0]), 0, 1); return `rgb(${stops[i][1].map((q, k) => Math.round(mix(q, stops[i + 1][1][k], t)))})`; } return `rgb(${stops[stops.length - 1][1]})`; };
  const TOP = [[0, [70, 132, 196]], [8, [36, 88, 160]], [18, [12, 34, 84]], [28, [4, 9, 28]], [40, [1, 2, 7]]], LOW = [[0, [186, 214, 232]], [8, [132, 182, 224]], [18, [70, 130, 200]], [28, [38, 88, 160]], [40, [22, 58, 118]]];
  function paint() {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    c.setTransform(d, 0, 0, d, 0, 0); const [t, z, V, D, x, rho] = at(now), km = z / 1000, agl = z - GROUND, open = clamp((t - P.open) / 3, 0, 1), cx = w * (w < 620 ? .5 : .46), cy = h * (w < 620 ? .56 : .46);
    let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, ramp(TOP, km)); g.addColorStop(1, ramp(LOW, km)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const sa = smooth(16, 30, km); if (sa) { c.fillStyle = "#fff"; stars.forEach(([a, b, r]) => { c.globalAlpha = sa * (.35 + r * .4); c.beginPath(); c.arc(a * w, b * h * .75, r, 0, 7); c.fill(); }); c.globalAlpha = 1; }
    // curved horizon, flattening as the altitude drops
    const R = mix(w * 9, w * 1.75, smooth(0, 39, km)), hy = h * mix(.74, .80, smooth(0, 39, km));
    c.save(); c.beginPath(); c.arc(w / 2, hy + R, R, 0, 7); g = c.createLinearGradient(0, hy, 0, h); const gr = smooth(6, 0, km); g.addColorStop(0, `rgb(${mix(120, 168, gr)},${mix(168, 150, gr)},${mix(205, 112, gr)})`); g.addColorStop(1, `rgb(${mix(52, 138, gr)},${mix(96, 112, gr)},${mix(128, 70, gr)})`); c.shadowColor = `rgba(140,200,255,${.9 * smooth(8, 25, km)})`; c.shadowBlur = 34; c.fillStyle = g; c.fill(); c.shadowBlur = 0; c.clip();
    c.globalAlpha = .13; c.fillStyle = "#fff"; clouds.forEach(([a, b, s], i) => { const px = ((a * w * 1.4 - x * .004) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * .2; c.beginPath(); c.ellipse(px, hy + (b * .8 + .05) * (h - hy) * (i % 2 ? 1 : 1.2), w * .11 * s, h * .018 * s, 0, 0, 7); c.fill(); }); c.restore();
    // nearby clouds rush up past the diver below 12 km
    const ca = smooth(13, 8, km) * smooth(300, 1600, agl); if (ca > .01) { c.fillStyle = "#fff"; clouds.forEach(([a, b, s], i) => { const yy = (((b * 3 + z * .00115 * (1 + s)) % 1.5) - .25) * h; c.globalAlpha = ca * .30 * s; c.beginPath(); for (let k = 0; k < 4; k++) c.ellipse(a * w + (k - 1.5) * 34 * s, yy + (k % 2) * 9 * s, 46 * s, 20 * s, 0, 0, 7); c.fill(); }); c.globalAlpha = 1; }
    // air streaks: brighter when the drag is higher
    const sk = clamp(D / 1800, 0, 1) * (1 - open * .85); if (sk > .03) { c.strokeStyle = "#fff"; c.lineWidth = 1.3; streak.forEach(([a, b, s]) => { const L = 24 + s * 60, yy = h - ((b + t * (1.1 + s)) % 1) * (h + L); c.globalAlpha = sk * .42 * s; c.beginPath(); c.moveTo(cx + (a - .5) * w * .5, yy); c.lineTo(cx + (a - .5) * w * .5, yy + L); c.stroke(); }); c.globalAlpha = 1; }
    // parachute
    const S = clamp(h / 430, .62, 1.25); c.save(); c.translate(cx, cy + open * 46 * S); c.scale(S, S);
    if (open > .02) { const r = mix(10, 92, open), top = -mix(60, 128, open); c.strokeStyle = "#ffffffb0"; c.lineWidth = 1; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(0, -18); c.lineTo(k / 3 * r, top + Math.abs(k) * 3); c.stroke(); } g = c.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, "#b98a2f"); g.addColorStop(.35, "#f3d48f"); g.addColorStop(1, "#c4902f"); c.fillStyle = g; c.beginPath(); c.moveTo(-r, top + 9); c.quadraticCurveTo(-r * .9, top - r * .62, 0, top - r * .64); c.quadraticCurveTo(r * .9, top - r * .62, r, top + 9); for (let k = 3; k > -3; k--) c.quadraticCurveTo((k - .5) / 3 * r, top - 5, (k - 1) / 3 * r, top + 9); c.fill(); }
    // diver: head down in free fall, upright under the canopy
    c.rotate(mix(Math.PI - .32 + Math.sin(t * 1.7) * .05, Math.sin(t * .9) * .05, smooth(0, .6, open))); c.lineCap = "round"; const limb = (a, b, e, f, l, col) => { c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); };
    limb(-4, 12, -9, 34, 7, "#dfe3ea"); limb(4, 12, 9, 34, 7, "#cdd3dc"); limb(-7, -8, -17, 9, 6, "#dfe3ea"); limb(7, -8, 17, 9, 6, "#cdd3dc"); c.fillStyle = "#eef1f5"; c.beginPath(); c.roundRect(-9, -13, 18, 28, 7); c.fill(); c.fillStyle = "#aeb6c3"; c.beginPath(); c.roundRect(-6, -9, 12, 14, 3); c.fill(); c.fillStyle = "#f5f7fa"; c.beginPath(); c.arc(0, -21, 9.5, 0, 7); c.fill(); c.fillStyle = "#d09a35"; c.beginPath(); c.roundRect(-6.5, -25, 13, 8.5, 4); c.fill(); c.restore();
    // altitude ladder
    const lx = w < 620 ? 16 : 26, y0 = h - 30, y1 = 46, Y = m => mix(y0, y1, m / 40000), big = w >= 620; c.strokeStyle = "#ffffff8c"; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, y0); c.lineTo(lx, y1); c.stroke(); c.font = `600 ${big ? 13 : 11.5}px Archivo, sans-serif`; c.textBaseline = "middle"; c.shadowColor = "#000a"; c.shadowBlur = 5;
    [[0, "0"], [8849, big ? "Everest" : "8.8"], [12000, big ? "Airliners, 12 km" : "12"], [20000, "20 km"], [30000, "30 km"], [40000, "40 km"]].forEach(([m, s]) => { c.fillStyle = "#fffffff0"; c.fillRect(lx - 4, Y(m) - 1, 8, 2); if (Math.abs(Y(m) - Y(z)) > 9) c.fillText(s, lx + 11, Y(m)); });
    c.fillStyle = "#f0c467"; c.beginPath(); c.moveTo(lx + 3, Y(z)); c.lineTo(lx + 13, Y(z) - 6); c.lineTo(lx + 13, Y(z) + 6); c.fill(); c.font = `800 ${big ? 15 : 13}px Archivo, sans-serif`; c.fillText(km.toFixed(1) + " km", lx + 18, Y(z)); c.shadowBlur = 0;
    $("[data-o=v]").textContent = Math.round(V); $("[data-o=mph]").textContent = Math.round(V * 2.23694) + " mph"; $("[data-o=rho]").textContent = (rho / 1.225 * 100).toFixed(rho < .12 ? 1 : 0) + "%"; $("[data-o=g]").textContent = (D / P.mass / 9.80665).toFixed(1) + " g"; $("[data-o=t]").textContent = Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
    const s = $("[data-in=t]"); s.value = now; s.style.setProperty("--p", now / run.t * 100 + "%"); const m = $(".jump-dot"); if (m) { m.setAttribute("cx", X(t)); m.setAttribute("cy", Yv(V)); }
  }

  /* ---------- speed chart ---------- */
  const W = 720, HH = 250, mg = { l: 56, r: 18, t: 18, b: 44 }; let X, Yv;
  function chart() {
    const tm = Math.max(60, run.t), vm = Math.max(400, Math.ceil(run.top / 100) * 100); X = t => mg.l + t / tm * (W - mg.l - mg.r); Yv = v => HH - mg.b - v / vm * (HH - mg.t - mg.b); const step = tm > 320 ? 60 : tm > 150 ? 30 : 15; let s = "";
    for (let v = 0; v <= vm; v += 100) s += `<path class="gl" d="M${mg.l} ${Yv(v)}H${W - mg.r}"/><text x="${mg.l - 9}" y="${Yv(v) + 4}" text-anchor="end">${v}</text>`; for (let t = 0; t <= tm; t += step) s += `<text x="${X(t)}" y="${HH - mg.b + 20}" text-anchor="middle">${t}</text>`;
    s += `<text class="ax" x="${(mg.l + W - mg.r) / 2}" y="${HH - 5}" text-anchor="middle">Time after the jump (s)</text><text class="ax" transform="translate(14 ${(HH - mg.b + mg.t) / 2}) rotate(-90)" text-anchor="middle">Speed (m/s)</text>`;
    s += `<path class="real" d="M${mg.l} ${Yv(377.1)}H${W - mg.r}"/><text class="rl" x="${W - mg.r - 4}" y="${Yv(377.1) + 17}" text-anchor="end">Real jump’s top speed, 377 m/s</text>`;
    s += `<path class="sp" d="M${run.out.filter((_, i) => i % 3 === 0 || i === run.out.length - 1).map(o => X(o[0]).toFixed(1) + " " + Yv(o[2]).toFixed(1)).join("L")}"/>`; if (P.open < run.t) s += `<path class="op" d="M${X(P.open)} ${mg.t}V${HH - mg.b}"/><text class="rl" x="${X(P.open) + (X(P.open) > W * .72 ? -7 : 7)}" y="${Yv(vm * .5)}" text-anchor="${X(P.open) > W * .72 ? "end" : "start"}">Parachute opens</text>`;
    $(".jump-chart").innerHTML = `<svg viewBox="0 0 ${W} ${HH}" role="img" aria-label="Speed over time. Top speed ${Math.round(run.top)} meters per second at ${Math.round(run.topT)} seconds.">${s}<circle class="jump-dot" r="6"/></svg>`;
  }
  const set = (k, v) => { $(`[data-r=${k}]`).textContent = v; };
  function solve(keep) {
    const f = keep ? now / run.t : 0; run = simulate(P); now = f * run.t; const s = $("[data-in=t]"); s.max = run.t; chart(); const late = run.land > 14;
    set("top", Math.round(run.top) + " m/s"); set("when", `${Math.round(run.topT)} s in, at ${(run.topZ / 1000).toFixed(1)} km`); set("pull", (run.peak / P.mass / 9.80665).toFixed(1) + " g"); set("pullnote", P.open < run.t ? "When the parachute opens" : "In free fall"); set("land", run.land.toFixed(1) + " m/s"); set("landnote", late ? "The parachute opened too late" : "Under the parachute"); root.classList.toggle("late", late);
    $("[data-v=alt]").textContent = (P.alt / 1000).toFixed(1) + " km"; $("[data-v=mass]").textContent = Math.round(P.mass) + " kg"; $("[data-v=open]").textContent = Math.floor(P.open / 60) + ":" + String(Math.round(P.open % 60)).padStart(2, "0"); paint();
  }
  const btn = $("[data-act=play]"), setPlay = p => { playing = p; btn.textContent = p ? "Pause" : now >= run.t - .1 ? "Play again" : "Play"; btn.setAttribute("aria-pressed", p); if (p) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); } };
  function tick(n) { if (!playing) return; const dt = Math.min(.05, (n - last) / 1000); last = n; const near = now > P.open - 3 && now < P.open + 5; now = Math.min(run.t, now + dt * (near ? 3 : 14)); paint(); if (now >= run.t || !seen) return setPlay(false); raf = requestAnimationFrame(tick); }
  btn.addEventListener("click", () => { touched = true; if (!playing && now >= run.t - 1) now = 0; setPlay(!playing); });
  $("[data-in=t]").addEventListener("input", e => { touched = true; setPlay(false); now = +e.target.value; paint(); setPlay(false); });
  ["alt", "mass", "open"].forEach(k => $(`[data-in=${k}]`).addEventListener("input", e => { touched = true; P[k] = k === "alt" ? +e.target.value * 1000 : +e.target.value; solve(true); }));
  $("[data-act=real]").addEventListener("click", () => { touched = true; Object.assign(P, REAL); $("[data-in=alt]").value = 39; $("[data-in=mass]").value = 118; $("[data-in=open]").value = 260; solve(false); setPlay(!still); });
  run = simulate(P); solve(false); if (still) { now = 49; paint(); }
  new ResizeObserver(paint).observe(cv); new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && !touched && !still && !playing && now === 0) setPlay(true); }, { threshold: .3 }).observe(cv);
  root.jump = { P, simulate, get run() { return run; }, seek(t) { touched = true; setPlay(false); now = t; paint(); } };
})();

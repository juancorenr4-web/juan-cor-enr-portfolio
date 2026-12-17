/* Mustang point-cloud viewer
   Points are sampled from the team's actual SolidWorks part files (display mesh),
   quantized to uint16 over 0–0.17 m, sorted front-to-rear.
   Usage: MustangViz.mount(el, { base: "assets/models/", interactive: true }) */
(function () {
  const R = 0.17;
  const CARS = {
    1965: { file: "mustang-1965.bin", name: "1965 Mustang Fastback", cd: "0.54", cfd: "0.48" },
    2022: { file: "mustang-2022.bin", name: "2022 Mustang GT", cd: "0.51", cfd: "0.44" }
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function load(url) {
    const u = new Uint16Array(await window.loadModel(url));
    const n = u.length / 3;
    const p = new Float32Array(u.length);
    let zmin = 1, zmax = 0;
    for (let i = 0; i < n; i++) {
      const z = u[i * 3 + 2] / 65535 * R;
      if (z < zmin) zmin = z;
      if (z > zmax) zmax = z;
    }
    const zc = (zmin + zmax) / 2;
    for (let i = 0; i < n; i++) {
      p[i * 3] = u[i * 3] / 65535 * R - 0.0825;      // x: length, centered (front = -)
      p[i * 3 + 1] = u[i * 3 + 1] / 65535 * R;       // y: height above ground
      p[i * 3 + 2] = u[i * 3 + 2] / 65535 * R - zc;  // z: width, centered
    }
    return p;
  }

  // Roofline: max height in bins along x, smoothed, for the airflow streaks.
  function roofline(p, bins) {
    const top = new Float32Array(bins);
    for (let i = 0; i < p.length; i += 3) {
      const b = Math.min(bins - 1, Math.max(0, Math.floor((p[i] + 0.0825) / 0.165 * bins)));
      if (p[i + 1] > top[b]) top[b] = p[i + 1];
    }
    const s = new Float32Array(bins);
    for (let b = 0; b < bins; b++) {
      let sum = 0, c = 0;
      for (let k = -2; k <= 2; k++) { const j = b + k; if (j >= 0 && j < bins) { sum += top[j]; c++; } }
      s[b] = sum / c;
    }
    return s;
  }

  function mount(root, opts = {}) {
    const base = opts.base || "assets/models/";
    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const label = root.querySelector("[data-car-label]");
    const fallback = root.querySelector("[data-fallback]");
    let W = 0, H = 0, dpr = 1, img, buf32, acc;
    let A, B, roofA, roofB, n = 0;
    let morph = 0, target = 0, auto = !reduce, holdUntil = 0;
    let yaw = -0.32, yawDrag = 0, dragging = false, lastX = 0, visible = true, t0 = performance.now();
    const BINS = 64;

    const streaks = Array.from({ length: opts.streaks || 46 }, () => newStreak(true));
    function newStreak(anywhere) {
      return {
        x: anywhere ? -0.13 + Math.random() * 0.3 : -0.13 - Math.random() * 0.05,
        h: 0.004 + Math.random() * 0.085,
        z: (Math.random() - 0.5) * 0.11,
        len: 0.02 + Math.random() * 0.035,
        v: 0.05 + Math.random() * 0.04
      };
    }

    function resize() {
      const r = root.getBoundingClientRect();
      // the points are single pixels, so a huge canvas makes them faint and slow: draw at most ~1500 px wide and let the browser scale it up
      dpr = Math.min(window.devicePixelRatio || 1, 1.5, 1500 / Math.max(1, r.width));
      W = Math.max(200, Math.round(r.width * dpr));
      H = Math.max(120, Math.round(r.height * dpr));
      canvas.width = W; canvas.height = H;
      img = ctx.createImageData(W, H);
      buf32 = new Uint32Array(img.data.buffer);
      acc = new Float32Array(W * H);
    }

    function setLabel(year) {
      if (!label) return;
      const c = CARS[year];
      label.innerHTML = `<b>${year}</b> ${c.name.replace(String(year) + " ", "")}<span>C<sub>D</sub> ${c.cd} wind tunnel · ${c.cfd} CFD</span>`;
      label.dataset.year = year;
    }

    const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    function roofAt(x, m) {
      const f = (x + 0.0825) / 0.165 * BINS;
      if (f < 0 || f >= BINS) {
        // smooth falloff ahead of / behind the car
        const d = f < 0 ? -f : f - BINS + 1;
        const edge = f < 0 ? 0 : BINS - 1;
        const y = roofA[edge] * (1 - m) + roofB[edge] * m;
        return y * Math.exp(-d / 6);
      }
      const i = Math.floor(f), j = Math.min(BINS - 1, i + 1), t = f - i;
      const a = roofA[i] * (1 - t) + roofA[j] * t;
      const b = roofB[i] * (1 - t) + roofB[j] * t;
      return a * (1 - m) + b * m;
    }

    function loop(now) {
      if (!visible) { looping = false; return; }
      frame(now);
      requestAnimationFrame(loop);
    }
    let looping = false, ready = false;
    const wake = () => { if (ready && visible && !looping) { looping = true; frame.last = 0; requestAnimationFrame(loop); } };

    function frame(now) {
      const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
      frame.last = now;
      const t = (now - t0) / 1000;

      // morph state machine
      if (auto && now > holdUntil && Math.abs(morph - target) < 1e-4) {
        target = target ? 0 : 1;
      }
      const speed = reduce ? 1e9 : 0.55;
      if (morph < target) morph = Math.min(target, morph + dt * speed);
      if (morph > target) morph = Math.max(target, morph - dt * speed);
      if (Math.abs(morph - target) < 1e-4) {
        if (!frame.settled) { holdUntil = now + 3200; setLabel(target ? 2022 : 1965); root.classList.remove("morphing"); }
        frame.settled = true;
      } else {
        if (frame.settled) root.classList.add("morphing");
        frame.settled = false;
      }

      // camera
      const sway = reduce ? 0 : Math.sin(t * 0.35) * 0.42;
      const th = yaw + sway + yawDrag;
      const ct = Math.cos(th), st = Math.sin(th);
      const ph = 0.14, cp = Math.cos(ph), sp = Math.sin(ph);
      const fit = Math.min(W / 0.215, H / 0.105) * 0.8;          // leaves room for the page title on the left
      const camD = 0.42, cx0 = W * (W / H > 1.4 ? 0.57 : 0.5), cy0 = H * 0.52;

      acc.fill(0);
      const gm = ease(morph);
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        // staggered morph: front of the car changes first, like the wind is reshaping it
        const delay = (A[k] + 0.0825) / 0.165 * 0.45;
        const m = ease(Math.min(1, Math.max(0, morph * 1.45 - delay)));
        let x = A[k] + (B[k] - A[k]) * m;
        let y = A[k + 1] + (B[k + 1] - A[k + 1]) * m - 0.022;
        let z = A[k + 2] + (B[k + 2] - A[k + 2]) * m;
        if (m > 0 && m < 1) { const lift = Math.sin(m * Math.PI) * 0.012; y += lift; x += lift * 0.6; }
        // rotate yaw (around y) then pitch (around x)
        const xr = x * ct + z * st;
        const zr = -x * st + z * ct;
        const yr = y * cp - zr * sp;
        const zz = y * sp + zr * cp;
        const s = fit * camD / (camD - zz);
        const px = Math.round(cx0 + xr * s), py = Math.round(cy0 - yr * s);
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        acc[py * W + px] += 0.5 + (zz + 0.05) * 7;
      }
      // tone map into gold
      for (let i = 0; i < acc.length; i++) {
        const v = acc[i];
        if (v <= 0) { buf32[i] = 0; continue; }
        const a = Math.min(1, v);
        const hot = Math.max(0, Math.min(1, v - 1.2) * 0.6);
        const r = 240 + 15 * hot, g = 207 + 40 * hot, b = 137 + 90 * hot;
        buf32[i] = (Math.round(a * 255) << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r);
      }
      ctx.clearRect(0, 0, W, H);
      ctx.putImageData(img, 0, 0);

      // ground line + shadow
      ctx.save();
      const gy = cy0 + 0.022 * fit * cp;
      const grd = ctx.createRadialGradient(cx0, gy, 0, cx0, gy, W * 0.42);
      grd.addColorStop(0, "rgba(223,180,93,0.10)");
      grd.addColorStop(1, "rgba(223,180,93,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, gy - H * 0.05, W, H * 0.1);
      ctx.restore();

      // airflow streaks
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, dpr);
      for (const sk of streaks) {
        if (!reduce) sk.x += sk.v * dt;
        if (sk.x > 0.16) Object.assign(sk, newStreak(false));
        ctx.beginPath();
        for (let j = 0; j <= 8; j++) {
          const x = sk.x + sk.len * j / 8;
          const roof = roofAt(x, gm);
          const yAir = Math.max(sk.h + roof * 0.55 * Math.exp(-sk.h / 0.05), roof + 0.003 + sk.h * 0.25) - 0.022;
          const xr = x * ct + sk.z * st, zr = -x * st + sk.z * ct;
          const yr = yAir * cp - zr * sp, zz = yAir * sp + zr * cp;
          const s = fit * camD / (camD - zz);
          const px = cx0 + xr * s, py = cy0 - yr * s;
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        const fade = Math.min(1, (sk.x + 0.13) / 0.05) * Math.min(1, (0.16 - sk.x) / 0.05);
        ctx.strokeStyle = `rgba(240,207,137,${0.28 * Math.max(0, fade)})`;
        ctx.stroke();
      }
    }

    // interaction
    if (opts.interactive) {
      canvas.style.cursor = "grab";
      canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
      canvas.addEventListener("pointermove", e => { if (!dragging) return; yawDrag += (e.clientX - lastX) * 0.008; lastX = e.clientX; });
      const up = () => { dragging = false; canvas.style.cursor = "grab"; };
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
    }
    root.querySelectorAll("[data-car]").forEach(btn => btn.addEventListener("click", () => {
      const v = btn.dataset.car;
      root.querySelectorAll("[data-car]").forEach(b => b.setAttribute("aria-pressed", b === btn));
      if (v === "auto") { auto = !reduce; holdUntil = 0; return; }
      auto = false;
      target = v === "2022" ? 1 : 0;
    }));

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }).observe(root);
    }
    window.addEventListener("resize", resize);

    Promise.all([load(base + CARS[1965].file), load(base + CARS[2022].file)]).then(([a, b]) => {
      A = a; B = b; n = Math.min(a.length, b.length) / 3;
      roofA = roofline(a, BINS); roofB = roofline(b, BINS);
      resize();
      setLabel(1965);
      holdUntil = performance.now() + 2600;
      root.classList.add("ready");
      if (fallback) fallback.hidden = true;
      ready = true; wake();
    }).catch(() => { /* keep the static fallback image */ });

    // small hook for testing: root._viz.show(0|1) jumps to a car, root._viz.state() reads it
    root._viz = {
      show(m) { auto = false; morph = target = m; frame.settled = false; frame.last = undefined; frame(performance.now()); },
      state() { return { morph, target, auto, n, label: label && label.dataset.year }; }
    };
  }

  window.MustangViz = { mount };
  // nearly 1 MB of points: load them when the view is opened or scrolled near, not with the page
  const go = el => mount(el, { base: el.dataset.base, interactive: el.hasAttribute("data-interactive") });
  const near = "IntersectionObserver" in window && new IntersectionObserver((es, io) => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } }), { rootMargin: "700px 0px" });
  document.querySelectorAll("[data-mustang-viz]").forEach(el => near ? near.observe(el) : go(el));
})();

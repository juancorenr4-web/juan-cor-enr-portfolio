/* Homepage skills: seven things to try, each on Juan's own work.
   Design   the syringe model, as a drawing on one side of the line and a solid on the other
   Simulate smoke through the simplified 2D airflow around the Mustangs
   Build    a Mustang printed layer by layer, from the side view of the SolidWorks model
   Test     a hardness mark drawn to scale from the lab readings, to measure yourself
   Analyze  the 107 tensile readings behind the MATLAB script, on a bar you can pull apart
   Explain  the real reports
   Speak    the same words in Spanish and English
   Nothing loads until the section is close, and nothing runs while it is off screen. */
(() => {
  const root = document.querySelector("[data-skills]"); if (!root) return;
  const $ = s => root.querySelector(s), html = document.documentElement;
  const wide = () => innerWidth >= 860, calm = () => html.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  const items = [...root.querySelectorAll(".sk-list > li")], view = $(".sk-view"), stage = $(".sk-stage"), cv = $(".sk-2d"), c = cv.getContext("2d");
  const big = $(".sk-read b"), small = $(".sk-read span"), say = $(".sk-say"), hint = $(".sk-hint"), slide = $(".sk-slide"), modes = $(".sk-modes"), note = $(".sk-note");
  const GOLD = "#ead09c", DEEP = "#dfb45d", INK = "#f8f5ef";
  let W = 0, H = 0, d = 1, box = { x: 0, y: 0, w: 1, h: 1 }, key = "", demo = null, t = 0, mode = 0, on = false, near = false, dirty = true, raf = 0, last = 0, clock = 0, show = null, auto = true, timer = 0, picked = 0;

  const font = (px, w = 600) => { c.font = `${w} ${px}px Outfit, Archivo, sans-serif`; };
  const text = (s, x, y, px, col, align = "left", w = 600) => { font(px, w); c.textAlign = align; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, x, y); };
  const path = (pts, col, w, dash) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.lineJoin = c.lineCap = "round"; c.stroke(); c.setLineDash([]); };
  const sheet = (w, h) => { const k = document.createElement("canvas"); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; };
  const U = () => clamp(box.w / 900, .62, 1.9);      // everything drawn grows with the stage

  /* ---------- Design ---------- */
  const design = (() => {
    const holder = $(".sk-3d"), knob = $(".sk-knob"); let ends = null, job = null;
    holder.addEventListener("syr-draw", e => { ends = e.detail; dirty = true; kick(); });
    const load = () => job ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "assets/syringe-viz.js"; s.onload = ok; s.onerror = no; holder.setAttribute("data-syringe", ""); document.body.append(s); })
      .then(() => new Promise(ok => { const wait = () => holder._syr || holder.classList.contains("no-3d") ? ok() : setTimeout(wait, 60); wait(); }));
    return {
      from: 1, rest: .46, secs: 2.4, hint: "Slide between my drawing and the solid part. Drag the model to turn it.", load, drag: null,
      draw() {
        const x = box.x + box.w * t; holder._syr?.state.wipe !== t && holder._syr?.set({ wipe: t }); knob.style.transform = `translate(${x}px, ${box.y}px)`; knob.style.height = box.h + "px";
        // drawing side: a faint sheet grid, and the barrel's real length
        c.save(); c.beginPath(); c.rect(box.x, 0, x - box.x, H); c.clip(); const g = 34 * U(); c.strokeStyle = "#ead09c14"; c.lineWidth = 1; c.beginPath(); for (let X = box.x; X < x; X += g) { c.moveTo(X, box.y); c.lineTo(X, box.y + box.h); } for (let Y = box.y + g / 2; Y < box.y + box.h; Y += g) { c.moveTo(box.x, Y); c.lineTo(x, Y); } c.stroke();
        if (ends) { let a = [ends.a[0] + box.x, ends.a[1] + box.y], b = [ends.b[0] + box.x, ends.b[1] + box.y]; if (a[0] > b[0]) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], off = ends.inch * .92, near = ends.inch * .5, P = (p, k) => [p[0] + n[0] * k, p[1] + n[1] * k], A = P(a, off), B = P(b, off), h = 9 * U();
          if (L > 60) { path([P(a, near), P(a, off + 8)], GOLD, 1.2); path([P(b, near), P(b, off + 8)], GOLD, 1.2); path([A, B], GOLD, 1.4); [[A, 1], [B, -1]].forEach(([p, s]) => path([[p[0] + s * u[0] * h + n[0] * h * .4, p[1] + s * u[1] * h + n[1] * h * .4], p, [p[0] + s * u[0] * h - n[0] * h * .4, p[1] + s * u[1] * h - n[1] * h * .4]], GOLD, 1.4)); const m = [mix(A[0], B[0], .5) + n[0] * 20 * U(), mix(A[1], B[1], .5) + n[1] * 20 * U()]; text("4.223 in", m[0], m[1], 19 * U(), GOLD, "center"); } }
        c.restore();
      },
      read: () => ["3 parts", "in one assembly, with four drawings"], value: () => Math.round(t * 100) + "% drawing"
    };
  })();

  /* ---------- Simulate ---------- */
  const simulate = (() => {
    const L = .165, YM = .024, FX = -.7 * L, FW = 2.6 * L, FY = YM - .65 * L, FH = 1.3 * L, CAR = [-.003, -.0015, .171, .054], cars = []; let lines = [], made = "";
    const heat = v => { const S = [[0, 4, 9, 21], [.15, 8, 41, 107], [.3, 0, 140, 190], [.42, 41, 178, 143], [.58, 236, 190, 40], [.85, 226, 74, 26], [1, 226, 74, 26]]; let i = 1; while (v > S[i][0] && i < 6) i++; const k = clamp((v - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return [1, 2, 3].map(n => mix(S[i - 1][n], S[i][n], k)); };
    const get = m => cars[m] ||= Promise.all([window.loadModel(`assets/models/flow-${m ? 2022 : 1965}.bin`), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `assets/img/mustang-${m ? 2022 : 1965}-side.webp`; })]).then(([b, img]) => {
      const f = new Uint8Array(b), w = Math.round(Math.sqrt(f.length / 4 * 2)), h = f.length / 4 / w, k = sheet(w, h), x = k.getContext("2d"), im = x.createImageData(w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (j * w + i) * 4, o = ((h - 1 - j) * w + i) * 4, v = f[s + 2] / 255, q = heat(v), e = Math.min(1, i / (w * .16), (w - i) / (w * .1), j / (h * .26), (h - j) / (h * .26)); im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255 * e * e * (3 - 2 * e) * clamp(.25 + v * 3); }
      x.putImageData(im, 0, 0); return cars[m] = { f, w, h, heat: k, img };
    });
    const vel = (q, x, y) => { const X = clamp((x - FX) / FW * q.w - .5, 0, q.w - 1.01), Y = clamp((y - FY) / FH * q.h - .5, 0, q.h - 1.01), i = X | 0, j = Y | 0, a = X - i, b = Y - j, g = n => mix(mix(q.f[(j * q.w + i) * 4 + n], q.f[(j * q.w + i + 1) * 4 + n], a), mix(q.f[((j + 1) * q.w + i) * 4 + n], q.f[((j + 1) * q.w + i + 1) * 4 + n], a), b) / 255; return [g(0) * 2.6 - .8, g(1) * 2 - 1]; };
    const scale = () => { const k = Math.min(box.w * (box.w < 620 ? .74 : .62) / L, box.h * .62 / (.42 * L)); return { k, x0: box.x + box.w * .47 - L * k / 2, y0: box.y + box.h * .56 + YM * k }; };
    const top = .078, low = -.004;
    return {
      from: .1, rest: .57, secs: 3.4, live: true, hint: "Move the smoke up and down over the car.", modes: ["1965 Mustang", "2022 Mustang"], note: "This airflow picture is a simplified 2D version, for illustration. The drag numbers are our own results.", load: m => Promise.resolve(get(m)),
      draw(m) {
        const q = cars[m]; if (!q || !q.f) return; const { k, x0, y0 } = scale(), X = x => x0 + x * k, Y = y => y0 - y * k;
        c.imageSmoothingQuality = "high"; c.globalAlpha = .85; c.drawImage(q.heat, X(FX), Y(FY + FH), FW * k, FH * k); c.globalAlpha = 1;
        const mid = mix(low, top, 1 - t), id = m + "|" + mid.toFixed(4);
        if (made !== id) { made = id; lines = []; for (let n = -5; n <= 5; n++) { let x = FX + .1 * L, y = mid + n * .0021; const P = []; for (let i = 0; i < 620; i++) { const v = vel(q, x, y), s = Math.hypot(v[0], v[1]); if (s < .035 && i > 5) break; P.push([x, y]); x += v[0] * FW / 330; y += v[1] * FW / 330; if (x > FX + FW * .97 || y < FY || y > FY + FH) break; } lines.push(P); } }
        const step = calm() ? 0 : clock * 62, x = Math.max(X(FX + .1 * L), box.x + 24); c.save(); c.beginPath(); c.rect(x, 0, W - x, H); c.clip();
        lines.forEach((P, n) => { const f = 1 - Math.abs(n - 5) / 8, pts = P.map(([x, y]) => [X(x), Y(y)]); if (pts.length < 3) return; path(pts, `rgba(240,244,250,${.3 * f})`, 4.6 * U()); c.beginPath(); for (let i = 1; i < pts.length; i++) { if ((i - step + n * 7 + 1e5) % 26 > 15) continue; c.moveTo(...pts[i - 1]); c.lineTo(...pts[i]); } c.strokeStyle = `rgba(255,255,255,${.78 * f})`; c.lineWidth = 2.1 * U(); c.stroke(); }); c.restore();
        c.drawImage(q.img, X(CAR[0]), Y(CAR[1] + CAR[3]), CAR[2] * k, CAR[3] * k);
        // the smoke wand
        const wy = Y(mid), r = 15 * U(); c.strokeStyle = DEEP; c.lineWidth = 3 * U(); c.beginPath(); c.moveTo(x, Y(mid + .0125)); c.lineTo(x, Y(mid - .0125)); c.stroke(); c.fillStyle = GOLD; c.beginPath(); c.arc(x, wy, r * .55, 0, 7); c.fill();
      },
      at: (x, y) => { const { k, y0 } = scale(); return 1 - clamp(((y0 - y) / k - low) / (top - low)); }, hover: true,
      read: m => [m ? "0.44" : "0.48", "drag coefficient in SolidWorks. The wind tunnel gave " + (m ? "0.51." : "0.54.")], value: () => "smoke height " + Math.round((1 - t) * 100) + "%"
    };
  })();

  /* ---------- Build ---------- */
  const build = (() => {
    const CAR = [-.003, -.0015, .171, .054], cars = []; let pen = null;
    // the side view of the SolidWorks model in gold plastic with layer lines, plus where each layer starts and stops
    const get = m => cars[m] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `assets/img/mustang-${m ? 1965 : 2022}-side.webp`; }).then(img => {
      const w = img.naturalWidth, h = img.naturalHeight, k = sheet(w, h), x = k.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0); const A = x.getImageData(0, 0, w, h).data, rows = []; let first = h, last = 0;
      for (let y = 0; y < h; y++) { const R = []; let s = -1; for (let q = 0; q <= w; q++) { const a = q < w && A[(y * w + q) * 4 + 3] > 120; if (a && s < 0) s = q; else if (!a && s >= 0) { if (q - s > 3) R.push([s / w, q / w]); s = -1; } } rows.push(R); if (R.length) { first = Math.min(first, y); last = y; } }
      x.globalCompositeOperation = "multiply"; x.fillStyle = "#f3cb83"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "screen"; x.fillStyle = "#1d1204"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "source-over"; const st = h / 62; for (let y = last; y > first; y -= st) { x.fillStyle = "#2a16004a"; x.fillRect(0, y, w, st * .3); x.fillStyle = "#fff0cc1f"; x.fillRect(0, y - st * .34, w, st * .22); }
      x.globalCompositeOperation = "destination-in"; x.drawImage(img, 0, 0); return cars[m] = { k, w, h, rows, first, last };
    });
    const fit = q => { const w = Math.min(box.w * .84, box.h * 1.9 * q.w / q.h * .5), h = w * q.h / q.w; return { w, h, x: box.x + (box.w - w) / 2, y: box.y + box.h * .8 - h * q.last / q.h }; };
    return {
      from: 0, rest: 1, secs: 6.5, hint: "Slide to print it layer by layer.", modes: ["2022 Mustang", "1965 Mustang"], load: m => Promise.resolve(get(m)), note: "Side view of our SolidWorks models. Layers drawn thicker than the real ones.",
      draw(m) {
        const q = cars[m]; if (!q || !q.rows) return; const f = fit(q), u = U(), row = Math.round(mix(q.last, q.first, t)), cut = f.y + row / q.h * f.h, bed = f.y + (q.last + 1) / q.h * f.h, done = t >= .999;
        // glass bed with the print's reflection
        const L = f.x - f.w * .06, R = f.x + f.w * 1.06, g = c.createLinearGradient(0, bed, 0, bed + 74 * u); g.addColorStop(0, "#ead09c30"); g.addColorStop(1, "#ead09c00"); c.beginPath(); c.moveTo(L, bed); c.lineTo(R, bed); c.lineTo(R + 46 * u, bed + 74 * u); c.lineTo(L - 46 * u, bed + 74 * u); c.closePath(); c.fillStyle = g; c.fill();
        c.save(); c.beginPath(); c.rect(L, bed, R - L, 60 * u); c.clip(); c.translate(0, bed * 2); c.scale(1, -1); c.beginPath(); c.rect(L, cut, R - L, bed - cut); c.clip(); c.globalAlpha = .16; c.drawImage(q.k, f.x, f.y, f.w, f.h); c.restore(); path([[L, bed], [R, bed]], GOLD, 2 * u);
        if (!done) { c.globalAlpha = .13; c.drawImage(q.k, f.x, f.y, f.w, f.h); c.globalAlpha = 1; }                       // what is still to come
        c.save(); c.beginPath(); c.rect(f.x, done ? 0 : cut, f.w, H); c.clip(); c.drawImage(q.k, f.x, f.y, f.w, f.h); c.restore();
        if (done) { pen = null; return; }
        const S = q.rows[row] || []; if (!S.length) return;
        c.save(); c.shadowColor = "#ff7a1a"; c.shadowBlur = 16 * u; S.forEach(([a, b]) => path([[f.x + a * f.w, cut], [f.x + b * f.w, cut]], "#ffa24d", 3 * u)); c.restore();
        const a = f.x + S[0][0] * f.w, b = f.x + S[S.length - 1][1] * f.w, ph = (calm() ? .35 : clock / 1.1) % 2, want = mix(a, b, ease(ph < 1 ? ph : 2 - ph)); pen = pen === null || Math.abs(pen - want) > 160 * u ? want : mix(pen, want, .5); const x = pen, y = cut, y2 = y - 64 * u;
        const gl = c.createRadialGradient(x, y, 0, x, y, 54 * u); gl.addColorStop(0, "#ffd08a"); gl.addColorStop(.2, "#ff8a2a99"); gl.addColorStop(1, "#ff8a2a00"); c.fillStyle = gl; c.fillRect(x - 60 * u, y - 60 * u, 120 * u, 120 * u);
        const rail = c.createLinearGradient(box.x, 0, box.x + box.w, 0); rail.addColorStop(0, "#8f98a100"); rail.addColorStop(.14, "#8f98a1"); rail.addColorStop(.86, "#8f98a1"); rail.addColorStop(1, "#8f98a100"); c.fillStyle = rail; c.fillRect(box.x, y2 - 4 * u, box.w, 6 * u);
        c.fillStyle = "#6d747c"; c.fillRect(x - 5 * u, y2 - 16 * u, 10 * u, 44 * u); c.fillStyle = "#c9cfd6"; for (let i = 0; i < 6; i++) c.fillRect(x - 15 * u, y2 - 15 * u + i * 6.6 * u, 30 * u, 3.8 * u); c.fillStyle = "#2b2f34"; c.fillRect(x - 14 * u, y - 37 * u, 28 * u, 18 * u); c.fillStyle = "#c2452a"; c.fillRect(x + 6 * u, y - 32 * u, 8 * u, 8 * u); c.fillStyle = DEEP; c.beginPath(); c.moveTo(x - 9 * u, y - 19 * u); c.lineTo(x + 9 * u, y - 19 * u); c.lineTo(x + 2.4 * u, y - 1); c.lineTo(x - 2.4 * u, y - 1); c.closePath(); c.fill();
      },
      get live() { return t > .005 && t < .999; },
      at: (x, y) => { const q = cars[mode]; if (!q || !q.rows) return t; const f = fit(q), v = (y - f.y) / f.h * q.h; return clamp((q.last - v) / (q.last - q.first)); },
      read: m => { const q = cars[m], mm = q && q.rows ? (q.last - q.first) / q.h * CAR[3] * 1000 * t : 0; return t >= .999 ? ["0.54 ft", "long, printed and ready for the wind tunnel"] : [mm.toFixed(0) + " mm", "tall so far"]; }, value: () => Math.round(t * 100) + "% printed"
    };
  })();

  /* ---------- Test ---------- */
  const test = (() => {
    const M = [{ hv: 333, name: "2 hours" }, { hv: 811, name: "6 hours" }], diag = hv => Math.sqrt(1.8544 * .5 / hv) * 1000, LO = 12, HI = 84, um = () => mix(LO, HI, t); let grain = null, gid = "";
    const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, MID = () => wide() ? .46 : .5, px = () => Math.min(box.h * .47, box.w * .44) / 52.8, hit = m => Math.abs(um() - diag(M[m].hv)) < 1;
    const steel = (w, h) => { const k = sheet(w, h), x = k.getContext("2d"), r = rnd(77), g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#cda873"); g.addColorStop(.5, "#e9d0a4"); g.addColorStop(1, "#c39f6c"); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const a = r() * 3.14, l = 30 + r() * 260, X = r() * w, Y = r() * h; x.strokeStyle = `rgba(${r() > .5 ? "104,72,40" : "255,242,214"},${.05 + r() * .13})`; x.lineWidth = .5 + r() * 1.3; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } for (let i = 0; i < 110; i++) { x.fillStyle = `rgba(84,58,34,${.06 + r() * .15})`; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 7, 1 + r() * 5, r() * 3, 0, 7); x.fill(); }
      const X = box.x + box.w / 2, Y = box.y + box.h * MID(), R = wide() ? box.h * .56 : Math.min(box.w, box.h) * .52, v = x.createRadialGradient(X, Y, R * .5, X, Y, R); v.addColorStop(0, "#0000"); v.addColorStop(.7, "#000000a8"); v.addColorStop(1, "#000"); x.fillStyle = v; x.fillRect(0, 0, w, h); return k; };
    return {
      from: 1, rest: (diag(333) - LO) / (HI - LO), secs: 2.6, hint: "Drag the lines onto the corners of the mark.", modes: ["Baked 2 hours", "Baked 6 hours"], pick() { t = .97; }, note: "Marks drawn to scale from my lab readings, 500 g load.",
      draw(m) {
        const id = [W, H, box.x, box.w].map(Math.round).join(); if (gid !== id) { gid = id; grain = steel(W, H); } c.drawImage(grain, 0, 0, W, H);
        const X = box.x + box.w / 2, Y = box.y + box.h * MID(), b = diag(M[m].hv) / 2 * px(), u = U(), good = hit(m);
        c.save(); c.shadowColor = "#4b2f1488"; c.shadowBlur = 18 * u; c.fillStyle = "#6a4d2d"; c.beginPath(); c.moveTo(X - b, Y); c.lineTo(X, Y - b); c.lineTo(X + b, Y); c.lineTo(X, Y + b); c.closePath(); c.fill(); c.restore();
        [["#8b6840", -1, 0, 0, -1], ["#5a4025", 0, -1, 1, 0], ["#33230f", 1, 0, 0, 1], ["#6c4f2e", 0, 1, -1, 0]].forEach(([f, x1, y1, x2, y2]) => { c.fillStyle = f; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + x1 * b, Y + y1 * b); c.lineTo(X + x2 * b, Y + y2 * b); c.closePath(); c.fill(); }); c.strokeStyle = "#f0dcb4"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X - b, Y); c.lineTo(X + b, Y); c.moveTo(X, Y - b); c.lineTo(X, Y + b); c.stroke();
        const g = um() / 2 * px(), hh = Math.min(box.h * .37, box.w * .4), col = good ? "#0b6b3a" : "#1b1207", y3 = Y + hh * .86; [-1, 1].forEach(s => { path([[X + s * g, Y - hh], [X + s * g, Y + hh]], "#ffffff70", 5 * u); path([[X + s * g, Y - hh], [X + s * g, Y + hh]], col, 2.4 * u); c.fillStyle = col; c.beginPath(); c.arc(X + s * g, Y - hh, 9 * u, 0, 7); c.fill(); });
        path([[X - g, y3], [X + g, y3]], col, 2 * u); const lab = um().toFixed(good ? 0 : 1) + " µm"; font(20 * u, 700); const w = c.measureText(lab).width + 22 * u; c.fillStyle = col; c.beginPath(); c.roundRect(X - w / 2, y3 - 16 * u, w, 32 * u, 16 * u); c.fill(); text(lab, X, y3 + 1, 20 * u, "#fff", "center", 700);
      },
      at: x => { const g = Math.abs(x - box.x - box.w / 2) / px() * 2, k = diag(M[mode].hv); return clamp(((Math.abs(g - k) < 1.6 ? k : g) - LO) / (HI - LO)); },
      read: m => { const v = um() / 1000, k = hit(m); return [(k ? M[m].hv : Math.round(1.8544 * .5 / (v * v))) + " HV", k ? "Right on the corners. That’s the reading I reported." : um() > diag(M[m].hv) ? "Too wide. Bring the lines in to the corners." : "Too narrow. Open the lines out to the corners."]; }, value: () => um().toFixed(1) + " micrometers across"
    };
  })();

  /* ---------- Analyze ---------- */
  const analyze = (() => {
    const RAW = "16,184 28,259 35,316 43,363 51,416 59,472 67,532 79,595 87,663 94,733 106,806 114,883 126,963 138,1046 146,1131 161,1219 173,1309 185,1401 197,1494 209,1590 224,1686 236,1780 248,1873 260,1964 272,2048 283,2124 295,2192 303,2249 311,2297 315,2334 319,2364 327,2387 331,2407 339,2422 346,2435 358,2446 374,2455 402,2461 445,2461 508,2457 579,2455 669,2455 768,2455 858,2457 933,2461 1004,2466 1079,2473 1154,2479 1224,2484 1287,2488 1346,2492 1398,2495 1441,2497 1476,2499 1508,2503 1543,2509 1579,2513 1614,2517 1654,2521 1693,2525 1736,2529 1783,2533 1831,2537 1874,2540 1921,2544 1969,2548 2016,2551 2063,2555 2106,2558 2150,2562 2197,2566 2240,2569 2283,2573 2327,2576 2370,2579 2409,2582 2453,2585 2492,2588 2531,2591 2567,2593 2602,2595 2634,2596 2665,2597 2689,2596 2713,2595 2728,2597 2748,2599 2764,2599 2776,2595 2783,2581 2783,2550 2780,2505 2776,2462 2764,2393 2748,2278 2728,2160 2717,2059 2701,1953 2685,1811 2626,1361 2571,982 2535,741 2508,582 2488,464 2469,364 2457,307";
    const D = RAW.split(" ").map(p => { const [e, s] = p.split(",").map(Number); return [e / 1e5, s / 10]; }), END = 90, YI = 36;
    const at = () => { const f = t * END, i = Math.min(END - 1, Math.floor(f)), k = f - i; return { f, e: mix(D[i][0], D[i + 1][0], k), s: mix(D[i][1], D[i + 1][1], k) }; }; let grab = 0;
    return {
      from: 0, rest: 1, secs: 6, hint: "Pull the bar until it breaks.", note: "Real readings from a class tensile test. The stretch is drawn 7 times bigger.",
      draw() {
        const q = at(), u = U(), broke = t >= .999, y = box.y + box.h * .27, bh = clamp(box.h * .15, 34, 150), L0 = box.w * .4, xl = box.x + box.w * .2, xr = xl + L0 * (1 + q.e * 7) + (broke ? 22 * u : 0), cx = (xl + xr) / 2, load = clamp(q.s / 260), nk = clamp((q.f - 78) / 11) * bh * .24, gw = box.w * .085;
        const metal = c.createLinearGradient(0, y - bh / 2, 0, y + bh / 2), w = broke ? .3 : load; [[0, 92], [.22, 214], [.42, 250], [.62, 150], [1, 58]].forEach(([p, v]) => metal.addColorStop(p, `rgb(${Math.min(255, v * mix(.94, 1.06, w)) | 0},${v * mix(.96, .82, w) | 0},${v * mix(1, .52, w) | 0})`));
        [-1, 1].forEach(s => { const x = s < 0 ? xl : xr, inn = cx + (broke ? s * 11 * u : -s), k = broke ? bh * .24 : nk, X = f => mix(x, inn, f); c.beginPath(); c.moveTo(x, y - bh / 2); c.lineTo(X(.5), y - bh / 2); c.bezierCurveTo(X(.8), y - bh / 2, X(.86), y - bh / 2 + k, inn, y - bh / 2 + k); if (broke) for (let i = 1; i < 6; i++) c.lineTo(inn + (i % 2 ? -s : s) * 5 * u * (1 + (i * 7 % 3) * .4), mix(y - bh / 2 + k, y + bh / 2 - k, i / 6)); c.lineTo(inn, y + bh / 2 - k); c.bezierCurveTo(X(.86), y + bh / 2 - k, X(.8), y + bh / 2, X(.5), y + bh / 2); c.lineTo(x, y + bh / 2); c.closePath(); c.fillStyle = metal; c.fill();
          const gx = s < 0 ? x - gw : x, g = c.createLinearGradient(0, y - bh, 0, y + bh); g.addColorStop(0, "#4a463d"); g.addColorStop(.3, "#2a2721"); g.addColorStop(1, "#141210"); c.fillStyle = g; c.fillRect(gx, y - bh * .92, gw, bh * 1.84); c.fillStyle = DEEP; c.fillRect(s < 0 ? x - 4 * u : x, y - bh * .92, 4 * u, bh * 1.84); c.strokeStyle = "#00000070"; c.lineWidth = 2 * u; c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(gx + gw * i / 6, y - bh * .74); c.lineTo(gx + gw * i / 6, y + bh * .74); } c.stroke();
          if (!broke) { const a = x + s * (gw + 10 * u), b = a + s * (12 + 34 * load) * u; path([[a, y], [b, y]], GOLD, 4 * u); path([[b - s * 9 * u, y - 8 * u], [b, y], [b - s * 9 * u, y + 8 * u]], GOLD, 4 * u); } });
        // what the machine recorded while you pulled
        const gx = box.x + box.w * .1, gX = box.x + box.w * .92, g1 = box.y + box.h * .94, g0 = box.y + box.h * .54, sx = e => mix(gx, gX, e / .0292), sy = s => mix(g1, g0, s / 272), K = D.slice(0, END).map(([e, s]) => [sx(e), sy(s)]);
        path([[gx, g0 - 6], [gx, g1], [gX, g1]], "#ffffff3d", 1.4); path(K, "#ffffff1c", 2.4 * u); const P = K.slice(0, Math.floor(q.f) + 1); P.push([sx(q.e), sy(q.s)]); if (P.length > 1) { const a = c.createLinearGradient(0, g0, 0, g1); a.addColorStop(0, "#dfb45d40"); a.addColorStop(1, "#dfb45d00"); c.beginPath(); c.moveTo(P[0][0], g1); P.forEach(p => c.lineTo(...p)); c.lineTo(P[P.length - 1][0], g1); c.closePath(); c.fillStyle = a; c.fill(); path(P, GOLD, 3.4 * u); }
        const mono = Math.max(12.5, 15.5 * u), mx = mix(gx, gX, box.w < 560 ? .2 : .26), my = mix(g0, g1, box.w < 560 ? .5 : .46), lh = mono * 1.62, code = [[["cc = ", INK], ["polyfit", "#7fc8d6"], ["(StrainE(1:32),Stress(1:32),1);", INK]], [["ModulusOfElasticity = cc(1)", INK]], [[">> ", "#a39b8d"], ["ModulusOfElasticity = ", INK], ["72730", GOLD], ["  % MPa", "#8fb573"]]].slice(box.w < 560 ? 2 : 0), all = code.reduce((n, l) => n + l.reduce((k, s) => k + s[0].length, 0), 0); let left = Math.round(all * clamp((t - .36) / .5));
        if (left > 0) { c.textAlign = "left"; c.textBaseline = "middle"; c.font = `500 ${mono}px "IBM Plex Mono", monospace`; code.forEach((l, i) => { let X = mx; l.forEach(([s, col]) => { const p = s.slice(0, Math.max(0, left)); left -= s.length; if (!p) return; c.fillStyle = col; c.fillText(p, X, my + i * lh + (i === 2 ? lh * .35 : 0)); X += c.measureText(p).width; }); }); }
        const f = Math.max(13, 16 * u); text("Pull", gx + 10 * u, g0 - 2, f, "#ffffffb0", "left", 500); text("Stretch", gX, g1 + 17 * u, f, "#ffffffb0", "right", 500); if (q.f > YI) { c.fillStyle = INK; c.beginPath(); c.arc(sx(D[YI][0]), sy(D[YI][1]), 5.5 * u, 0, 7); c.fill(); text("Yields at 245.5 MPa", sx(D[YI][0]) + 12 * u, sy(D[YI][1]) + 22 * u, f, INK); }
        c.fillStyle = broke ? "#ff8a4a" : INK; c.beginPath(); c.arc(sx(q.e), sy(q.s), 7 * u, 0, 7); c.fill();
      },
      down: x => { grab = x - t * box.w * .5; }, at: x => clamp((x - grab) / (box.w * .5)),
      read: () => { const q = at(); return t >= .999 ? ["72.7 GPa", "Snapped. MATLAB found that stiffness from the curve, so it’s most likely aluminum."] : [q.s.toFixed(0) + " MPa", q.f < 30 ? "Let go now and it springs back." : q.f < 78 ? "Past its limit. It won’t spring back." : "One spot is getting thin."]; }, value: () => at().s.toFixed(0) + " megapascals"
    };
  })();

  /* ---------- Technical writing, and two languages ---------- */
  const explain = { hint: "", draw() {}, read: () => ["5 documents", "Reports, a manual and a poster. Pick one to open it."], value: () => "" };
  const speak = (() => { const rows = [...root.querySelectorAll(".sk-talk span")];
    return { from: 0, rest: .5, secs: 3, hint: "Slide from Spanish to English.", draw() { rows.forEach((r, i) => r.classList.toggle("en", t > (i + .5) / rows.length)); }, read: () => t < .12 ? ["Español", "Mi primer idioma"] : t > .88 ? ["English", "My second language"] : ["2 languages", "Spanish first, then English"], value: () => t < .12 ? "Spanish" : t > .88 ? "English" : "half Spanish, half English" };
  })();

  const DEMOS = { design, simulate, build, test, analyze, explain, speak }, names = Object.keys(DEMOS);

  function size() {
    const r = stage.getBoundingClientRect(); W = r.width; H = r.height; d = Math.min(devicePixelRatio || 1, 2); if (W < 2) return false;
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    box = wide() ? { x: W * .38, y: H * .03, w: W * .6, h: H * .75 } : { x: 0, y: 0, w: W, h: H };
    root.style.setProperty("--bx", box.x + "px"); root.style.setProperty("--by", box.y + "px"); root.style.setProperty("--bw", box.w + "px"); root.style.setProperty("--bh", box.h + "px"); return true;
  }
  function words() {
    const [a, b] = demo.read(mode); if (big.textContent !== a) big.textContent = a; if (small.textContent !== b) small.textContent = b;
    slide.value = Math.round(t * 1000); slide.style.setProperty("--v", t * 100 + "%"); slide.setAttribute("aria-valuetext", demo.value());
  }
  function paint() { const t0 = performance.now(); if (!W && !size()) return; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); demo.draw(mode); words(); root._ms = performance.now() - t0; }
  function frame(now) {
    raf = 0; const dt = clamp((now - last) / 1000 || 0, 0, .05); last = now; if (!on || !demo) return; clock += dt;
    if (show) { show.p = Math.min(1, show.p + dt / demo.secs); t = mix(demo.from, demo.rest, demo.rest === 1 && demo.from === 0 ? show.p : ease(show.p)); dirty = true; if (show.p >= 1) { show = null; t = demo.rest; next(); } }
    if (dirty || (demo.live && !calm())) { dirty = false; paint(); }
    if (show || dirty || (demo.live && !calm())) kick();
  }
  function kick() { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  // on a wide screen the skills take turns until you touch one
  function next() { clearTimeout(timer); root.classList.remove("ticking"); if (!auto || calm() || !wide() || !on) return; void root.offsetWidth; root.classList.add("ticking"); timer = setTimeout(() => { if (!auto || !on) return; if (root.matches(":hover")) return next(); pick(names[(names.indexOf(key) + 1) % names.length]); }, 5200); }
  const mine = () => { auto = false; clearTimeout(timer); root.classList.remove("ticking"); };

  function setMode(m, byHand) { mode = m; [...modes.children].forEach((b, i) => b.setAttribute("aria-pressed", i === m)); if (byHand && demo.pick) demo.pick(m); const k = key; const w = demo.load && demo.load(m); if (w) { stage.classList.add("wait"); w.then(() => { if (key === k) { stage.classList.remove("wait"); dirty = true; if (on) kick(); else paint(); } }).catch(() => stage.classList.remove("wait")); } dirty = true; if (on) kick(); else paint(); }
  function place() { const li = items[names.indexOf(key)], home = wide() ? root : li.querySelector(".sk-txt"); if (view.parentNode !== home) home === root ? root.prepend(view) : home.append(view); size(); dirty = true; if (demo) { if (on) kick(); else paint(); } }
  function pick(k, byHand) {
    if (k === key) return; key = k; demo = DEMOS[k]; root.dataset.k = k; const at = byHand && !wide() ? items[names.indexOf(k)].getBoundingClientRect().top : null;
    items.forEach((li, i) => { const y = names[i] === k; li.classList.toggle("on", y); li.querySelector("button").setAttribute("aria-expanded", y); });
    hint.textContent = demo.hint; slide.parentNode.hidden = !demo.hint; slide.setAttribute("aria-label", demo.hint || "Skill"); note.textContent = demo.note || ""; modes.hidden = !demo.modes; modes.replaceChildren(...(demo.modes || []).map((n, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.addEventListener("click", () => { mine(); show = null; setMode(i, true); }); return b; }));
    place(); if (at !== null) scrollBy({ top: items[names.indexOf(k)].getBoundingClientRect().top - at, behavior: "instant" });
    show = null; t = calm() ? demo.rest ?? 0 : demo.from ?? 0; const my = ++picked; setMode(0);
    Promise.resolve(demo.load && demo.load(0)).then(() => { if (my !== picked) return; if (demo.secs && !calm()) { show = { p: 0 }; kick(); } else next(); }).catch(() => {});
  }
  items.forEach((li, i) => li.querySelector("button").addEventListener("click", () => { mine(); pick(names[i], true); }));
  slide.addEventListener("input", () => { mine(); show = null; t = slide.value / 1000; dirty = true; kick(); });

  // hands on: the line in Design, the smoke, the measuring lines, the bar and the print all follow the pointer
  let held = false; const spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, set = v => { mine(); show = null; t = v; dirty = true; kick(); };
  const move = e => { const [x, y] = spot(e); if (demo.at && (held || (demo.hover && e.pointerType === "mouse"))) set(demo.at(x, y)); };
  cv.addEventListener("pointerdown", e => { held = true; const [x] = spot(e); if (demo.down) { mine(); show = null; if (t >= .999) t = 0; demo.down(x); } else move(e); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* optional */ } });
  cv.addEventListener("pointermove", move); ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { held = false; }));
  const knob = $(".sk-knob"); let slidey = false; knob.addEventListener("pointerdown", e => { slidey = true; e.preventDefault(); try { knob.setPointerCapture(e.pointerId); } catch (err) { /* optional */ } }); knob.addEventListener("pointermove", e => { if (slidey) set(clamp((spot(e)[0] - box.x) / box.w)); }); ["pointerup", "pointercancel"].forEach(n => knob.addEventListener(n, () => { slidey = false; })); $(".sk-3d").addEventListener("pointerdown", mine);

  root.classList.add("live");
  const begin = () => { if (near) return; near = true; pick("design"); };
  new IntersectionObserver((es, o) => { if (es[es.length - 1].isIntersecting) { o.disconnect(); begin(); } }, { rootMargin: "700px 0px" }).observe(root);
  new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting; if (on) { begin(); dirty = true; kick(); if (!show) next(); } else { clearTimeout(timer); root.classList.remove("ticking"); } }, { threshold: .15 }).observe(root);
  new ResizeObserver(() => { if (demo) place(); }).observe(root);
  new MutationObserver(() => { if (demo && calm()) { show = null; t = demo.rest ?? 0; clearTimeout(timer); root.classList.remove("ticking"); dirty = true; kick(); } }).observe(html, { attributeFilter: ["class"] });
  window.skills = { pick: k => { mine(); pick(k); }, set, mode: i => { mine(); show = null; setMode(i, true); }, state: () => ({ key, t, mode, auto, on, show: !!show, ms: Math.round(root._ms), big: big.textContent, small: small.textContent }) };
})();

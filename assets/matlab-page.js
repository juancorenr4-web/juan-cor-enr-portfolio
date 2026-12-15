/* MATLAB page: five problems that solve themselves on screen.
   The maths is ported line for line from the MATLAB scripts, with the same inputs, so the numbers match the printed results.
   Each picture is drawn from a progress value p between 0 and 1, so the hero, the slider and the play button all share it. */
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const GOLD = "#dfb45d", LIGHT = "#f0cf89", CREAM = "#f4efe4", DIM = "#a59c89", LINE = "#ffffff1c", HOT = "#ff8a4c", BLUE = "#7db8f0";
  let K = 1;                                                    // labels grow a little on big screens
  const font = (px, w = 600) => `${w} ${px * K}px "Chakra Petch", Archivo, sans-serif`;
  const num = (v, d = 0) => (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const text = (c, s, x, y, px = 14, color = DIM, align = "left", w = 600) => { c.font = font(px, w); c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y); };
  const line = (c, pts, color, w = 2, dash) => { if (pts.length < 2) return; c.save(); c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = "round"; if (dash) c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore(); };
  const dot = (c, x, y, r, color, ring) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); if (ring) { c.lineWidth = 3; c.strokeStyle = ring; c.stroke(); } };
  const arrow = (c, x0, y0, x1, y1, color, w = 3) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(13, l * .5); if (l < 3) return; line(c, [[x0, y0], [x1 - Math.cos(a) * hd * .7, y1 - Math.sin(a) * hd * .7]], color, w); c.beginPath(); c.moveTo(x1, y1); for (const s of [-1, 1]) c.lineTo(x1 - Math.cos(a + s * .48) * hd, y1 - Math.sin(a + s * .48) * hd); c.closePath(); c.fillStyle = color; c.fill(); };

  /* ---------- plot frame ---------- */
  function axes(c, box, X, Y, xt, yt, xf, yf, xl, yl) {
    const sx = v => box.x + (v - X[0]) / (X[1] - X[0]) * box.w, sy = v => box.y + box.h - (v - Y[0]) / (Y[1] - Y[0]) * box.h;
    for (const v of yt) { line(c, [[box.x, sy(v)], [box.x + box.w, sy(v)]], LINE, 1); text(c, yf(v), box.x - 8, sy(v), 13, DIM, "right"); }
    for (const v of xt) text(c, xf(v), sx(v), box.y + box.h + 16, 13, DIM, "center");
    text(c, yl, box.x, box.y - 16, 14, CREAM); text(c, xl, box.x + box.w, box.y + box.h + 36, 14, CREAM, "right");
    return [sx, sy];
  }

  /* ---------- 1. the jump: Euler's method, 0.01 s steps ---------- */
  const jump = (() => {
    const m = 118, g0 = 9.80665, Re = 6371000, H0 = 38969.4, GROUND = 1042, wind = 5, h = .01;
    const rho = [1.225, .73643, .41351, .19476, .08891, .040084, .018410, .0084634, .0039957];
    const dens = z => { const k = Math.min(7, Math.floor(z / 5000)), f = z / 5000 - k; return rho[k] + (rho[k + 1] - rho[k]) * f; };
    const drag = (t, z) => { const r = dens(z), c1 = .5 * r * 1.0 * .70, c2 = .5 * r * 1.6 * 25.08; return t < 260 ? c1 : t < 263 ? c1 + (c2 - c1) * (t - 260) / 3 : c2; };
    const T = [], Z = [], V = [];
    let vx = 5, vy = 0, y = 0, top = 0, topT = 0, end = 0;
    for (let i = 0; i < 55300; i++) {
      const t = i * h, z = Math.max(GROUND, H0 + y), c = drag(t, z), v = Math.hypot(vx - wind, vy);
      if (v > top) { top = v; topT = t; }
      if (i % 10 === 0) { T.push(t); Z.push(z); V.push(v); }
      const ax = -(c / m) * v * (vx - wind), ay = -g0 * (Re / (Re + z)) ** 2 - (c / m) * v * vy;
      y += vy * h; vx += ax * h; vy += ay * h;
      if (H0 + y <= GROUND) { end = t + h; T.push(end); Z.push(GROUND); V.push(Math.hypot(vx - wind, vy)); break; }
    }
    const when = p => (p = clamp(p)) < .76 ? 265 * p / .76 : 265 + (end - 265) * (p - .76) / .24;        // the slow canopy ride plays faster
    const at = p => { const t = when(p), k = Math.min(T.length - 1, Math.round(t * 10)); return { t, z: Z[k], v: V[k], k, rho: dens(Z[k]) }; };
    const stars = Array.from({ length: 46 }, (_, i) => [(i * 73 % 97) / 97, (i * 41 % 89) / 89 * .42, .5 + (i * 29 % 13) / 13]);
    function draw(c, w, H, p) {
      const s = at(p), cw = w < 560 ? w * .25 : Math.min(w * .32, 320), zy = z => 18 + (1 - z / 41000) * (H - 36);
      const g = c.createLinearGradient(0, 0, 0, H); [[0, "#020207"], [.3, "#050e26"], [.58, "#123a72"], [.82, "#4f8fc9"], [.965, "#b9d6ea"], [.97, "#a98f5f"], [1, "#6d5731"]].forEach(([o, k]) => g.addColorStop(o, k));
      c.fillStyle = g; c.fillRect(0, 0, cw, H); for (const [a, b, r] of stars) dot(c, a * cw, b * H, r, "#ffffffb0");
      for (const k of [30, 20, 10]) { line(c, [[0, zy(k * 1000)], [12, zy(k * 1000)]], "#ffffff90", 1.5); text(c, k + " km", 18, zy(k * 1000), 13, "#fff"); }
      const x = cw * .68, Y = zy(s.z); line(c, [[x, zy(H0)], [x, Y]], "#f0cf8990", 3); dot(c, x, zy(H0), 3.5, "#fff");
      if (s.t > 260) { const o = ease((s.t - 260) / 3), r = 15 * o; c.beginPath(); c.arc(x, Y - 20, r, Math.PI, 0); c.closePath(); c.fillStyle = HOT; c.fill(); line(c, [[x - r, Y - 20], [x, Y - 3], [x + r, Y - 20]], "#fff", 1.3); }
      dot(c, x, Y, 6, LIGHT, "#0b0b0b");
      const L = cw + (w < 560 ? 46 : 70), box = { x: L, y: 44, w: w - L - 22, h: H - 100 };
      const [sx, sy] = axes(c, box, [0, 420], [0, 400], [0, 120, 240, 360], [0, 100, 200, 300, 400], v => v / 60 + " min", v => v, "Time after the jump", "Speed, m/s");
      line(c, [[sx(0), sy(377.1)], [sx(420), sy(377.1)]], CREAM, 1.6, [7, 6]); text(c, "Real top speed, 377", sx(420), sy(377.1) - 13, 14, CREAM, "right");
      const pts = []; for (let k = 0; k <= s.k; k += 4) pts.push([sx(T[k]), sy(V[k])]); pts.push([sx(s.t), sy(s.v)]);
      const a = c.createLinearGradient(0, box.y, 0, box.y + box.h); a.addColorStop(0, "#dfb45d66"); a.addColorStop(1, "#dfb45d08");
      c.beginPath(); c.moveTo(sx(0), sy(0)); pts.forEach(q => c.lineTo(...q)); c.lineTo(sx(s.t), sy(0)); c.closePath(); c.fillStyle = a; c.fill(); line(c, pts, GOLD, 3);
      if (s.t > topT + 4) { dot(c, sx(topT), sy(top), 4.5, "#fff"); text(c, "My model, " + num(top, 1), sx(topT) + 14, sy(top) + 5, 14, LIGHT); }
      if (s.t > 268) text(c, "Parachute", sx(262) + 8, sy(62), 14, HOT);
      dot(c, sx(s.t), sy(s.v), 6, LIGHT, "#0b0b0b");
    }
    const read = p => { const s = at(p); return [[`${s.t / 60 | 0}:${String(Math.floor(s.t % 60)).padStart(2, "0")}`, "after the jump"], [num(s.z / 1000, 1) + " km", "above sea level"], [num(s.v) + " m/s", num(s.v * 2.23694) + " mph"], [num(s.rho / 1.225 * 100, 1) + "%", "of sea-level air"]]; };
    const say = p => { const s = at(p); return s.t < 1 ? "Almost no air up here, so nothing slows him down." : s.t < topT ? "Still speeding up. The air is too thin to push back." : s.t < 120 ? "Past top speed. The air gets thicker, so he slows down even while falling." : s.t < 260 ? "Now it’s an ordinary skydive." : s.t < end ? "The parachute is open. My model falls too fast here, and I explain why below." : "On the ground after 6 min 46 s."; };
    return { draw, read, say, secs: 13, check: { top, topT, end } };
  })();

  /* ---------- 2. the tensile test: 107 real readings ---------- */
  const tensile = (() => {
    const D = [[.00016, 18.4], [.00028, 25.9], [.00035, 31.6], [.00043, 36.3], [.00051, 41.6], [.00059, 47.2], [.00067, 53.2], [.00079, 59.5], [.00087, 66.3], [.00094, 73.3], [.00106, 80.6], [.00114, 88.3], [.00126, 96.3], [.00138, 104.6], [.00146, 113.1], [.00161, 121.9], [.00173, 130.9], [.00185, 140.1], [.00197, 149.4], [.00209, 159.0], [.00224, 168.6], [.00236, 178.0], [.00248, 187.3], [.00260, 196.4], [.00272, 204.8], [.00283, 212.4], [.00295, 219.2], [.00303, 224.9], [.00311, 229.7], [.00315, 233.4], [.00319, 236.4], [.00327, 238.7], [.00331, 240.7], [.00339, 242.2], [.00346, 243.5], [.00358, 244.6], [.00374, 245.5], [.00402, 246.1], [.00445, 246.1], [.00508, 245.7], [.00579, 245.5], [.00669, 245.5], [.00768, 245.5], [.00858, 245.7], [.00933, 246.1], [.01004, 246.6], [.01079, 247.3], [.01154, 247.9], [.01224, 248.4], [.01287, 248.8], [.01346, 249.2], [.01398, 249.5], [.01441, 249.7], [.01476, 249.9], [.01508, 250.3], [.01543, 250.9], [.01579, 251.3], [.01614, 251.7], [.01654, 252.1], [.01693, 252.5], [.01736, 252.9], [.01783, 253.3], [.01831, 253.7], [.01874, 254.0], [.01921, 254.4], [.01969, 254.8], [.02016, 255.1], [.02063, 255.5], [.02106, 255.8], [.02150, 256.2], [.02197, 256.6], [.02240, 256.9], [.02283, 257.3], [.02327, 257.6], [.02370, 257.9], [.02409, 258.2], [.02453, 258.5], [.02492, 258.8], [.02531, 259.1], [.02567, 259.3], [.02602, 259.5], [.02634, 259.6], [.02665, 259.7], [.02689, 259.6], [.02713, 259.5], [.02728, 259.7], [.02748, 259.9], [.02764, 259.9], [.02776, 259.5], [.02783, 258.1], [.02783, 255.0], [.02780, 250.5], [.02776, 246.2], [.02764, 239.3], [.02748, 227.8], [.02728, 216.0], [.02717, 205.9], [.02701, 195.3], [.02685, 181.1], [.02626, 136.1], [.02571, 98.2], [.02535, 74.1], [.02508, 58.2], [.02488, 46.4], [.02469, 36.4], [.02457, 30.7], [.02449, 26.0]];
    const E = 72729.6, off = e => E * (e - .002) + 5.04, YI = D.findIndex(([e, s]) => e > .002 && s <= off(e)), BREAK = 89;
    const at = p => { p = clamp(p); const f = p * (D.length - 1), k = Math.min(D.length - 2, Math.floor(f)), u = f - k; return { f, e: mix(D[k][0], D[k + 1][0], u), s: mix(D[k][1], D[k + 1][1], u) }; };
    function draw(c, w, H, p) {
      const q = at(p), by = H * .155, bh = clamp(H * .075, 24, 46), cx = w / 2, L0 = w * .36, broke = clamp((q.f - BREAK) / 17), grow = L0 * q.e * 7, half = (L0 + grow) / 2 + broke * w * .035;
      // the bar, held in grips. Stretch is drawn 7 times bigger so you can see it
      const load = clamp(q.s / 260), col = `rgb(${mix(128, 223, load) | 0},${mix(132, 180, load) | 0},${mix(140, 93, load) | 0})`, neck = clamp((q.f - 78) / 12) * bh * .26;
      for (const s of [-1, 1]) {
        const x = cx + s * half, gw = w * .085; c.fillStyle = "#2b2721"; c.fillRect(s < 0 ? x - gw : x, by - bh * .95, gw, bh * 1.9);
        for (let i = 1; i < 6; i++) line(c, [[x + s * gw * i / 6, by - bh * .8], [x + s * gw * i / 6, by + bh * .8]], "#5a5140", 1.5);
        const inner = cx + s * broke * w * .035 - (broke ? 0 : s), n = broke ? bh * .24 : 0;
        c.beginPath(); c.moveTo(x, by - bh / 2); c.lineTo(mix(x, inner, .55), by - bh / 2); c.quadraticCurveTo(mix(x, inner, .8), by - bh / 2, inner, by - bh / 2 + neck); if (broke) { c.lineTo(inner - s * n * .7, by - bh * .1); c.lineTo(inner + s * n * .2, by + bh * .08); } c.lineTo(inner, by + bh / 2 - neck); c.quadraticCurveTo(mix(x, inner, .8), by + bh / 2, mix(x, inner, .55), by + bh / 2); c.lineTo(x, by + bh / 2); c.closePath(); c.fillStyle = col; c.fill();
        if (!broke) arrow(c, x + s * gw * 1.15, by, x + s * (gw * 1.15 + 10 + load * w * .05), by, LIGHT, 3.5);
      }
      const box = { x: 54, y: H * .36, w: w - 80, h: H * .64 - 58 }, [sx, sy] = axes(c, box, [0, .03], [0, 300], [0, .01, .02, .03], [0, 100, 200, 300], v => num(v * 100) + "%", v => v, "Strain", "Stress, MPa");
      line(c, D.map(([e, s]) => [sx(e), sy(s)]), "#ffffff24", 2);
      if (q.f > 33) { line(c, [[sx(.002), sy(5)], [sx(.0056), sy(off(.0056))]], CREAM, 1.6, [6, 5]); text(c, "0.2% offset", sx(.0044) + 10, sy(130), 14, CREAM); }
      const pts = D.slice(0, Math.floor(q.f) + 1).map(([e, s]) => [sx(e), sy(s)]); pts.push([sx(q.e), sy(q.s)]); line(c, pts, GOLD, 3.2);
      if (q.f > YI) { const [e] = D[YI]; dot(c, sx(.00537), sy(245.5), 5, "#fff"); text(c, "Yield, 245.5 MPa", sx(e) + 12, sy(245.5) - 20, 15, LIGHT); }
      dot(c, sx(q.e), sy(q.s), 6.5, broke ? HOT : LIGHT, "#0b0b0b");
    }
    const read = p => { const q = at(p); return [[num(q.s) + " MPa", "stress"], [num(q.e * 100, 2) + "%", "strain"], [num(q.s * .05, 1) + " kN", "pulling on the bar"], [q.f >= BREAK ? "Broken" : q.f >= YI ? "Permanent" : "Elastic", "type of stretch"]]; };
    const say = p => { const q = at(p); return q.f < 30 ? "Stress and strain rise together in a straight line. Let go now and the bar springs back." : q.f < YI ? "The line starts to bend. The metal is about to give." : q.f < 80 ? "Past the yield point. It keeps stretching for almost no extra force, and it won’t spring back." : q.f < BREAK ? "One spot starts to thin out." : "Snapped. The energy it took to get here was 90 J."; };
    return { draw, read, say, secs: 9 };
  })();

  /* ---------- 3. principal stresses: turn the block until the shear is gone ---------- */
  const stress = (() => {
    const A = [[-18.35, -13.02, .8927], [-13.02, -20.43, -.2348], [.8927, -.2348, -10.69]];
    // the power method, with a normalized vector, run the same three ways as the script
    const mv = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
    const inv = m => { const [[a, b, c], [d, e, f], [g, h, i]] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map(r => r.map(x => x / D)); };
    const power = M => { let u = unit([1, 1, 1]), l = 0; for (let k = 0; k < 400; k++) { const n = mv(M, u); l = n[0] * u[0] + n[1] * u[1] + n[2] * u[2]; u = unit(n); } return [l, u]; };
    const big = power(A), small = power(inv(A)), mid = power(inv(A.map((r, i) => r.map((x, j) => x + (i === j ? 12 : 0)))));
    const lam = [1 / small[0], 1 / mid[0] - 12, big[0]];
    // line the three directions up with x, y, z so the block takes the shortest turn
    let Q = null, best = -9;
    const vs = [big[1], small[1], mid[1]];
    for (const o of [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 1, 0], [1, 2, 0], [2, 0, 1]]) for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = vs[o[0]].map(x => x * s[0]), b = vs[o[1]].map(x => x * s[1]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], tr = a[0] + b[1] + c[2]; if (tr > best) { best = tr; Q = [a, b, c]; } }
    const ang = Math.acos(clamp((best - 1) / 2, -1, 1)), axis = unit([Q[1][2] - Q[2][1], Q[2][0] - Q[0][2], Q[0][1] - Q[1][0]]);
    const basis = p => { const t = ang * ease(p), [x, y, z] = axis, c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; };
    const turned = p => { const e = basis(p); return e.map(a => { const t = mv(A, a); return e.map(b => t[0] * b[0] + t[1] * b[1] + t[2] * b[2]); }); };
    function draw(c, w, H, p) {
      const e = basis(p), S = turned(p), k = Math.min(w * .17, H * .2), cx = w * .5, cy = H * .5, ya = .62, pi = .42, cy_ = Math.cos(ya), sy_ = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi);
      // x right, y up, z toward you
      const P = v => { const x = v[0] * cy_ + v[2] * -sy_, z = v[0] * sy_ + v[2] * cy_; return [cx + x * k, cy - (v[1] * cp - z * sp) * k, z * cp + v[1] * sp]; };
      const add = (a, b, s = 1) => a.map((x, i) => x + b[i] * s), faces = [];
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const n = e[i].map(x => x * s); if (P(n)[2] > 1e-6) faces.push([i, s, n, P(n)[2]]); }
      c.beginPath(); c.ellipse(cx, cy + k * 1.95, k * 1.9, k * .36, 0, 0, 7); c.fillStyle = "#00000066"; c.fill();
      for (const [i, s, n, d] of faces) {
        const a = e[(i + 1) % 3], b = e[(i + 2) % 3], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => P(add(add(n, a, u), b, v)));
        c.beginPath(); q.forEach((r, j) => j ? c.lineTo(r[0], r[1]) : c.moveTo(r[0], r[1])); c.closePath(); const l = 28 + d * 34; c.fillStyle = `rgb(${l + 14},${l + 8},${l - 4})`; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
      }
      for (const [i, s, n] of faces) {
        for (let j = 0; j < 3; j++) if (j !== i) { const v = S[i][j] * s, l = Math.abs(v) / 13.02 * .82; if (l < .035) continue; const dir = e[j].map(x => x * Math.sign(v)), A0 = P(add(add(n, n, .02), dir, -l)), A1 = P(add(add(n, n, .02), dir, l)); arrow(c, A0[0], A0[1], A1[0], A1[1], HOT, 4); }
        const len = .35 + Math.abs(S[i][i]) / 32.46 * 1.15, out = P(add(n, n, len + .12)), at = P(add(n, n, .08)), lab = P(add(n, n, len + .42));
        arrow(c, out[0], out[1], at[0], at[1], CREAM, 4); c.font = font(17, 700); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 6; c.strokeStyle = "#100f0d"; c.strokeText(num(S[i][i], 2), lab[0], lab[1]); text(c, num(S[i][i], 2), lab[0], lab[1], 17, CREAM, "center", 700);
      }
      dot(c, 24, H - 48, 5, CREAM); text(c, "Squeeze, MPa", 38, H - 48, 14, CREAM); dot(c, 24, H - 24, 5, HOT); text(c, "Shear", 38, H - 24, 14, HOT);
    }
    const shear = S => Math.max(Math.abs(S[0][1]), Math.abs(S[0][2]), Math.abs(S[1][2]));
    const read = p => { const S = turned(p); return [[num(ang * ease(p) * 180 / Math.PI) + "°", "turned"], [num(shear(S), 2), "MPa of shear left"]]; };
    const extra = p => { const S = turned(p); return `<table class="mv-mat" aria-label="Stress matrix"><tbody>${S.map((r, i) => `<tr>${r.map((x, j) => `<td class="${i === j ? "d" : Math.abs(x) < .005 ? "z" : "s"}">${Math.abs(x) < .005 ? "0" : num(x, 2)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; };
    const say = p => p < .02 ? "The stress at one SolidWorks node. Shear pulls along the faces." : p < .98 ? "Turn the block and the shear fades." : "No shear left. These three are the principal stresses.";
    return { draw, read, say, extra, secs: 6, check: { lam } };
  })();

  /* ---------- 4. the truss: Gauss elimination on 17 equations ---------- */
  const truss = (() => {
    const R = ["-1 0 -.342 0 0 0 0 0 0 0 0 0 0 0 0 0 0", "0 0 .342 0 1 0 0 0 0 0 0 0 0 0 0 0 0", "0 0 0 0 -1 0 -.7071 0 0 0 0 0 0 0 0 0 0", "0 0 .94 1 0 0 0 0 0 0 0 0 0 0 0 0 0", "0 -1 -.94 0 0 1 0 0 0 0 0 0 0 0 0 0 0", "0 0 0 -1 0 0 .707 1 0 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 .707 0 .707 0 -.5 -1 0 0 0 0 0", "0 0 0 0 0 -1 -.707 0 .7071 0 .866 0 0 0 0 0 0", "0 0 0 0 0 0 0 0 -.707 -1 0 0 0 0 0 0 0", "0 0 0 0 0 0 0 -1 -.707 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 0 0 0 1 .5 0 -.5 -1 0 0 0", "0 0 0 0 0 0 0 0 0 0 -.866 0 -.866 0 0 0 0", "0 0 0 0 0 0 0 0 0 0 0 1 .5 0 -.5 -1 0", "0 0 0 0 0 0 0 0 0 0 0 0 .866 0 .866 0 0", "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 .5", "0 0 0 0 0 0 0 0 0 0 0 0 0 1 .5 0 -.5", "0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.866 0 -.866"].map(r => r.split(" ").map(Number));
    const b = [0, 0, 0, 54000, 0, 0, 0, 0, -2000, 0, 0, 5000, 0, 6000, 0, 0, 0], n = 17;
    let ab = R.map((r, i) => [...r, b[i]]), id = ab.map((_, i) => i), swaps = 0;
    const F = [], snap = o => F.push({ ab: ab.map(r => [...r]), id: [...id], swaps, found: 0, ...o });
    snap({ kind: "start" });
    for (let j = 0; j < n - 1; j++) {
      if (ab[j][j] === 0) for (let k = j + 1; k < n; k++) if (ab[k][j] !== 0) { [ab[j], ab[k]] = [ab[k], ab[j]]; [id[j], id[k]] = [id[k], id[j]]; swaps++; snap({ kind: "swap", j, k }); break; }
      for (let i = j + 1; i < n; i++) { const f = ab[i][j] / ab[j][j]; for (let c = j; c <= n; c++) ab[i][c] = c === j ? 0 : ab[i][c] - f * ab[j][c]; }
      snap({ kind: "clear", j });
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = ab[i][n]; for (let c = i + 1; c < n; c++) s -= ab[i][c] * x[c]; x[i] = s / ab[i][i]; snap({ kind: "solve", j: i, found: n - i }); }
    const at = p => { p = clamp(p); const f = p * (F.length - 1), k = Math.min(F.length - 1, Math.floor(f + 1e-9)); return { a: F[k], b: F[Math.min(F.length - 1, k + 1)], u: f - k }; };
    const now = p => { const { a, b, u } = at(p); return u > .5 ? b : a; };
    const strength = v => v === 0 ? 0 : clamp(.5 + Math.log10(Math.abs(v) + 1) * .14, .5, 1);
    function draw(c, w, H, p) {
      const { a, b, u } = at(p), s = u > .5 ? b : a, wide = w > 620, gw = wide ? w * .66 : w - 24, cell = Math.min((gw - 10) / 18.6, (H * (wide ? 1 : .62) - 46) / 17), x0 = wide ? 24 : (w - cell * 18.6) / 2, y0 = wide ? (H - cell * 17) / 2 + 8 : 34;
      const rowY = i => { const t = ease(u); if (b.kind !== "swap" || u === 0) return i; const q = b.id.indexOf(a.id[i]); return mix(i, q, t); }, m = b.kind === "swap" ? a : s;
      text(c, "17 equations", x0, y0 - 16, 14, CREAM); text(c, "Loads", x0 + cell * 18.6, y0 - 16, 14, CREAM, "right");
      if (b.kind !== "swap" && b.kind !== "start" && u > 0) { const j = b.j; c.fillStyle = "#dfb45d1f"; c.fillRect(x0, y0 + j * cell, cell * 18.6, cell); if (b.kind === "clear") c.fillRect(x0 + j * cell, y0, cell, cell * 17); }
      for (let i = 0; i < 17; i++) { const Y = y0 + rowY(i) * cell, moving = b.kind === "swap" && u > 0 && (i === b.j || i === b.k);
        for (let j = 0; j < 18; j++) { const v = m.ab[i][j], X = x0 + (j + (j === 17 ? .6 : 0)) * cell, g = Math.max(1, cell * .08), z = cell - g * 2;
          if (Math.abs(v) < 1e-9) { c.fillStyle = "#ffffff0c"; c.fillRect(X + g, Y + g, z, z); continue; }
          const q = strength(v); c.globalAlpha = q; c.fillStyle = moving ? "#fff" : j === 17 ? CREAM : GOLD; if (v > 0) c.fillRect(X + g, Y + g, z, z); else { c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1.5, cell * .13); c.strokeRect(X + g + c.lineWidth / 2, Y + g + c.lineWidth / 2, z - c.lineWidth, z - c.lineWidth); } c.globalAlpha = 1; } }
      const bx = wide ? x0 + cell * 18.6 + 64 : 46, bw = (wide ? w - bx - 20 : w - 70), by = wide ? y0 : y0 + cell * 17 + 34, bh = wide ? cell * 17 : H - by - 12, r = bh / 17, mid = bx + bw * .56;
      text(c, "Forces", bx, by - 16, 14, CREAM);
      for (let i = 0; i < 17; i++) { const on = i >= 17 - s.found, Y = by + r * (i + .5), t = on ? 1 : 0, l = Math.abs(x[i]) / 93751 * bw * .42 * t; if (r > 10) text(c, "F" + (i + 1), bx - 8, Y, Math.min(13, r * .8), on ? CREAM : "#6d6657", "right"); c.fillStyle = x[i] > 0 ? GOLD : CREAM; c.fillRect(x[i] > 0 ? mid : mid - l, Y - r * .34, l, r * .68); } line(c, [[mid, by], [mid, by + bh]], "#ffffff40", 1);
    }
    const read = p => { const s = now(p); return [[s.kind === "solve" ? "Solving" : s.kind === "start" ? "Set up" : `Column ${s.j + 1}`, s.kind === "swap" ? "zero on the diagonal, swap rows" : s.kind === "solve" ? "back up from the last row" : s.kind === "start" ? "nothing cleared yet" : "cleared below the diagonal"], [s.swaps + " of 5", "row swaps"], [s.found + " of 17", "forces found"]]; };
    const say = p => { const s = now(p); return s.kind === "start" ? "Each row is one force balance. Most squares are zero, because only a few members meet at each joint." : s.kind === "swap" ? `A zero landed where the code needs to divide. It finds row ${s.k + 1} and swaps.` : s.kind === "clear" ? "Work left to right and turn everything below the diagonal into zeros." : s.found < 17 ? `The last row gives one force. That gives the next one up. F${s.j + 1} = ${num(x[s.j])}` : "All 17 forces, matching MATLAB’s own solver."; };
    return { draw, read, say, secs: 15, check: { x, swaps } };
  })();

  /* ---------- 5. the heater: Newton's method from any first guess ---------- */
  const heat = (() => {
    const solve4 = (M, f) => { const a = M.map((r, i) => [...r, f[i]]); for (let j = 0; j < 4; j++) { let k = j; for (let i = j + 1; i < 4; i++) if (Math.abs(a[i][j]) > Math.abs(a[k][j])) k = i; [a[j], a[k]] = [a[k], a[j]]; for (let i = 0; i < 4; i++) if (i !== j) { const q = a[i][j] / a[j][j]; for (let c = j; c < 5; c++) a[i][c] -= q * a[j][c]; } } return a.map((r, i) => r[4] / r[i]); };
    function newton(th0) {
      let X = [4500, th0, 3500, 400], err = 1; const out = [{ th: th0, tc: 400, err: 1 }];
      while (err > 1e-4 && out.length < 40) {
        const [jh, th, jc, tc] = X, s = 5.67e-8;
        const Fun = [s * tc ** 4 + 17.41 * tc - jc - 5000, jc - .71 * jh + 7.46 * tc - 2300, s * th ** 4 + 1.865 * th - jh - 2500, jh - .71 * jc + 7.46 * th - 12000];
        const Jac = [[0, 0, -1, 4 * s * tc ** 3 + 17.41], [-.71, 0, 1, 7.46], [-1, 4 * s * th ** 3 + 1.865, 0, 0], [1, 7.46, -.71, 0]];
        const d = solve4(Jac, Fun), N = X.map((v, i) => v - d[i]); err = Math.hypot(...N.map((v, i) => v - X[i])) / Math.hypot(...N); X = N; out.push({ th: X[1], tc: X[3], err });
      }
      return out;
    }
    const FP = [591.50, 695.79, 668.95, 694.59, 697.36, 685.49, 698.83, 688.22, 693.70, 692.71, 690.89, 693.52, 691.16, 692.56, 692.09, 691.89, 692.38, 691.88, 692.22, 692.07, 692.07, 692.15, 692.05, 692.13, 692.09];
    let N = newton(250), guess = 250;
    const set = g => { guess = g; N = newton(g); };
    const glow = T => { const t = clamp((T - 290) / 700), u = clamp((T - 900) / 1300); return `rgb(${mix(58, 255, Math.pow(t, .7)) | 0},${mix(52, 120, t) + u * 110 | 0},${mix(50, 40, t) + u * 110 | 0})`; };
    const at = p => { p = clamp(p); const f = p * (N.length - 1), k = Math.min(N.length - 2, Math.floor(f)), u = ease(f - k); return { f, k: Math.round(f), th: mix(N[k].th, N[k + 1].th, u), tc: mix(N[k].tc, N[k + 1].tc, u) }; };
    function draw(c, w, H, p) {
      const q = at(p), ph = H * .26, px = w < 560 ? 20 : w * .14, pw = w - px * 2, t = performance.now() / 1000;
      const bar = (y, T, name) => { c.save(); c.shadowColor = glow(T); c.shadowBlur = clamp((T - 380) / 500) * 46; c.fillStyle = glow(T); c.fillRect(px, y, pw, ph * .24); c.restore(); text(c, name, px + 14, y + ph * .12, 15, T > 620 ? "#160d04" : "#fff", "left", 700); text(c, num(T) + " K", px + pw - 14, y + ph * .12, 17, T > 620 ? "#160d04" : "#fff", "right", 700); };
      const y1 = 26, y2 = y1 + ph * .76; for (let i = 0; i < 9; i++) { const X = px + pw * (i + .5) / 9, pts = []; for (let k = 0; k <= 12; k++) pts.push([X + Math.sin(k * 1.1 - (calm() ? 0 : t * 5) + i) * 4, mix(y1 + ph * .28, y2 - 6, k / 12)]); line(c, pts, `rgba(255,150,80,${clamp((q.th - 300) / 900, .08, .75)})`, 2); }
      bar(y1, q.th, "Heater"); bar(y2, q.tc, "Coating");
      const hi = Math.max(1400, ...N.map(a => a.th)), top = Math.ceil(hi / 500) * 500, lo = Math.min(0, ...N.map(a => a.th)) < 0 ? -500 * Math.ceil(-Math.min(...N.map(a => a.th)) / 500) : 0;
      const box = { x: 62, y: H * .45, w: w - 88, h: H * .55 - 56 }, yt = []; for (let v = lo; v <= top; v += top - lo > 2200 ? 1000 : 500) yt.push(v);
      const [sx, sy] = axes(c, box, [0, 25], [lo, top], [0, 5, 10, 15, 20, 25], yt, v => v, v => num(v), "Step", "Heater temperature, K");
      line(c, [[sx(0), sy(692.1)], [sx(25), sy(692.1)]], "#ffffff55", 1.5, [6, 5]);
      const m = Math.min(FP.length, Math.floor(p * 25.01)), fp = FP.slice(0, m).map((v, i) => [sx(i + 1), sy(v)]); line(c, fp, BLUE, 2); fp.forEach(([X, Y]) => dot(c, X, Y, 3.4, BLUE));
      const pts = N.slice(0, Math.floor(q.f + 1e-6) + 1).map((a, i) => [sx(i), sy(a.th)]); line(c, pts, GOLD, 3); pts.forEach(([X, Y]) => dot(c, X, Y, 5, LIGHT));
      const X = sx(7.4), Y = sy(692.1); if (p > .98) text(c, `Newton, ${N.length - 1} steps`, sx(N.length - 1) + 4, Y - 24, 15, LIGHT, "left", 700); if (m > 24) text(c, "Fixed-point, 25 steps", sx(25), Y + 22, 15, BLUE, "right", 700);
    }
    const read = p => { const q = at(p), k = Math.min(q.k, N.length - 1); return [[`${k} of ${N.length - 1}`, "Newton steps"], [num(q.th) + " K", num(q.th - 273.15) + " °C heater"], [num(q.tc) + " K", num(q.tc - 273.15) + " °C coating"], [k ? (N[k].err < .0001 ? "< 0.01%" : num(N[k].err * 100, N[k].err < .01 ? 2 : 1) + "%") : "–", "change in the last step"]]; };
    const say = p => p < .02 ? `First guess: ${num(guess)} K.` : p < .98 ? "Each step uses the slopes of all four equations to make a better guess." : "Same answer from any start: 692 K and 494 K. The blue line is fixed-point iteration, from its own first guess.";
    return { draw, read, say, set, secs: 5, live: true, newton };
  })();

  const VIZ = { jump, tensile, stress, truss, heat };
  function paint(canvas, name, p) {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    K = clamp(w / 900, 1, 1.4); const c = canvas.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); VIZ[name].draw(c, w, h, p);
  }
  const seen = (el, fn, at = .4) => new IntersectionObserver(es => fn(es[es.length - 1].isIntersecting), { threshold: at }).observe(el);
  const fonts = document.fonts ? document.fonts.load('700 16px "Chakra Petch"').catch(() => {}) : Promise.resolve();

  /* ---------- the five panels ---------- */
  $$(".mv").forEach(box => {
    const name = box.dataset.viz, V = VIZ[name], canvas = $("canvas", box), slider = $("input", box), go = $(".mv-go", box), out = $(".mv-read", box), say = $(".mv-say", box), extra = $(".mv-extra", box), isGuess = "guess" in slider.dataset;
    let p = calm() ? 1 : 0, playing = false, inView = false, raf = 0, last = 0, met = false, said = "";
    const cells = V.read(p).map(() => { const d = document.createElement("div"); d.append(document.createElement("b"), document.createElement("span")); out.append(d); return d; });
    const show = () => {
      paint(canvas, name, p);
      V.read(p).forEach(([a, b], i) => { cells[i].firstChild.textContent = a; cells[i].lastChild.textContent = b; });
      const s = V.say(p); if (s !== said) { said = s; say.textContent = s; } if (extra) extra.innerHTML = V.extra(p);
      if (!isGuess) slider.value = Math.round(p * 1000); go.textContent = playing ? "Pause" : p >= 1 ? "Play again" : "Play";
    };
    const frame = now => { raf = 0; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (playing) { p = Math.min(1, p + dt / V.secs); if (p >= 1) playing = false; } show(); if (inView && (playing || (V.live && !calm()))) raf = requestAnimationFrame(frame); };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const play = () => { if (p >= 1) p = 0; playing = true; wake(); };
    go.addEventListener("click", () => { met = true; if (playing) { playing = false; show(); } else play(); });
    slider.addEventListener("input", () => { met = true; if (isGuess) { V.set(+slider.value); $(".mv-g", box).textContent = num(+slider.value) + " K"; p = 0; playing = true; } else { playing = false; p = slider.value / 1000; } wake(); });
    seen(box, v => { inView = v; if (v) { if (!met && !calm()) { met = true; play(); } else wake(); } else { playing = false; } }, .3);
    addEventListener("resize", () => show());
    fonts.then(show); box.classList.add("ready"); box.viz = { get p() { return p; }, set(v) { met = true; playing = false; p = v; show(); } };
  });

  /* ---------- opening: the five problems take turns ---------- */
  const hero = $(".ml-hero");
  if (hero) {
    const canvas = $("canvas", hero), tabs = $$(".ml-tabs button", hero), cmd = $(".ml-cmd", hero), more = $(".ml-fig a", hero);
    const OUT = { jump: ["maxSpeed", "360.57", "% m/s"], tensile: ["YieldStress", "245.52", "% MPa"], stress: ["lam1", "-32.46", "% MPa"], truss: ["pivot", "5", "% row swaps"], heat: ["i", "7", "% steps to 692 K"] };
    const names = tabs.map(t => t.dataset.v), SECS = { jump: 8, tensile: 6, stress: 4.5, truss: 9, heat: 4.5 }, HOLD = 1.6;
    let k = 0, t = calm() ? 99 : 0, inView = true, raf = 0, last = 0, stay = calm();
    const draw = () => {
      const n = names[k], p = clamp(t / SECS[n]); paint(canvas, n, p); tabs[k].style.setProperty("--p", clamp(t / (SECS[n] + HOLD)) * 100 + "%");
      const [a, b, c] = OUT[n]; cmd.innerHTML = p >= 1 ? `${a} = <b>${b}</b> <i>${c}</i>` : `&gt;&gt; <span>running…</span>`;
    };
    const pick = i => { tabs.forEach((x, j) => { x.setAttribute("aria-pressed", j === i); x.style.setProperty("--p", "0%"); }); k = i; t = calm() ? 99 : 0; more.href = tabs[i].dataset.to; draw(); };
    const frame = now => { raf = 0; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt; draw(); if (t > SECS[names[k]] + HOLD) { if (stay) return; pick((k + 1) % names.length); } if (inView) raf = requestAnimationFrame(frame); };
    const wake = () => { if (!raf && inView && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    tabs.forEach((b, i) => b.addEventListener("click", () => { stay = true; pick(i); wake(); }));
    seen($(".ml-fig", hero), v => { inView = v; if (v) wake(); else { cancelAnimationFrame(raf); raf = 0; } }, .15);
    addEventListener("resize", draw); fonts.then(() => { pick(0); wake(); });
  }
  window.matlabPage = { jump: jump.check, stress: stress.check, truss: truss.check, newton: heat.newton };
})();

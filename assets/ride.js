/* Timeline page: a 3D gear rolls down a toothed rail as you scroll, with a stop on each side.
   The gear and the rail share one tooth size, and the rail is fixed to the page, so the gear really rolls without slipping.
   Without JavaScript or with reduced motion, the stops are a plain list. */
(() => {
  const ride = document.querySelector("[data-ride]"); if (!ride) return;
  const $ = (q, r = ride) => r.querySelector(q), $$ = (q, r = ride) => [...r.querySelectorAll(q)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const pin = $(".ride-pin"), canvas = $(".ride-gear"), stops = $$(".stop"), n = stops.length, tall = matchMedia("(min-height: 420px)"), TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const when = s => { const [y, m] = s.split("-").map(Number); return y * 12 + m - 1; };
  const T = stops.map(s => when(s.dataset.t)), pics = stops.map(s => $(".stop-pic", s)), txts = stops.map(s => $(".stop-txt", s));
  pics.forEach(p => { if (p) { p.style.setProperty("--a", p.dataset.a); p.style.setProperty("--s", p.dataset.s || 1); } });

  /* ---- the date: huge behind the page, and small in the middle of the gear ---- */
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const year = $(".ride-year"), hub = $(".ride-hub"), hubMon = $("small", hub), hubYr = $("b", hub), digits = '<i>' + [...Array(11).keys()].map(d => d % 10).join("</i><i>") + "</i>";
  const roller = box => { box.innerHTML = `<span><u>${digits}</u></span>`.repeat(4); const w = $$("u", box); return t => { const y = Math.floor(t / 12), f = clamp((t / 12 - y - .9) / .1), d = String(y).split("").map(Number); let carry = f * f * (3 - 2 * f); for (let i = 3; i >= 0; i--) { w[i].style.transform = `translateY(${-(d[i] + carry) * 100 / 11}%)`; carry = d[i] === 9 ? carry : 0; } }; };
  const bigYear = roller(year), smallYear = roller(hubYr);

  /* ---- bar along the bottom: every stop, and how far you've come ---- */
  const track = $(".ride-track"), run = $(".ride-run"), A = when("2022-1"), B = when("2028-12"), at = t => (t - A) / (B - A) * 100;
  for (let y = 2022; y <= 2028; y++) track.insertAdjacentHTML("beforeend", `<small style="left:${at(y * 12)}%">${y}</small>`);
  track.insertAdjacentHTML("beforeend", `<em class="ride-now" style="left:${at((d => d.getFullYear() * 12 + d.getMonth() + d.getDate() / 31)(new Date()))}%">Today</em><u></u>`);
  const fill = $("u", track), dots = stops.map((s, i) => { if (!i) return null; const b = document.createElement("button"); b.type = "button"; b.style.left = at(T[i]) + "%"; b.setAttribute("aria-label", `${$("h2", s).textContent}, ${$(".stop-when", s).textContent}`); b.addEventListener("click", () => { halt(); go(i); }); track.append(b); return b; });

  /* ---- opening: the real models mounted around the wheel ---- */
  const wheel = stops.filter(s => $(".stop-pic img", s)).map(s => { const src = $(".stop-pic", s), w = document.createElement("div"); w.className = "wheel-pic " + src.className.replace("stop-pic", ""); w.innerHTML = src.innerHTML; w.setAttribute("aria-hidden", "true"); w.querySelectorAll("img").forEach(i => { i.alt = ""; }); w.dataset.a = src.dataset.a; pin.append(w); return w; });

  /* ---- the machine: gear, idler and rail with real involute teeth ---- */
  let gl = null, U = {}, parts = null, paint = () => {}, W = 1, H = 1, G = {}, N1 = 36;
  const N2 = 14, ALPHA = 58 * Math.PI / 180;
  try { gl = canvas.getContext("webgl", { antialias: true, alpha: true }) || canvas.getContext("webgl", { alpha: true }); if (gl) setup(); } catch (e) { console.warn(e); gl = null; }
  if (!gl) ride.classList.add("no-3d");
  function setup() {
    const VS = `attribute vec3 p, n; attribute float k; uniform float uA, uR; uniform vec2 uO, uC, uV, uT; varying vec3 vN, vT, vQ; varying float vK;
      vec3 tl(vec3 a){ float s = sin(uT.x), c = cos(uT.x); a = vec3(a.x, a.y * c - a.z * s, a.y * s + a.z * c); s = sin(uT.y); c = cos(uT.y); return vec3(a.x * c + a.z * s, a.y, a.z * c - a.x * s); }
      void main(){ float s = sin(uA), c = cos(uA); vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c); vN = tl(vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z)); vT = tl(vec3(normalize(vec2(-q.y, q.x) + 1e-5), 0.0)); vK = k; vec3 w = tl(vec3(q + uO, p.z)); vQ = w; float d = 1.0 - w.z * 0.16;
        vec2 px = vec2(uC.x * d + w.x * uR, uC.y * d - w.y * uR); gl_Position = vec4(px.x / uV.x * 2.0 - d, d - px.y / uV.y * 2.0, -w.z * 0.2 * d, d); }`;
    const FS = `precision highp float; varying vec3 vN, vT, vQ; varying float vK; uniform float uShade, uRail, uOn;
      void main(){ if (uShade > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, uShade); return; }
        if (vK > 1.5) { gl_FragColor = vec4(0.05, 0.038, 0.02, 1.0) * uOn; return; }
        vec3 N = normalize(vN), V = normalize(vec3(-vQ.xy * 0.12, 1.0)), T = uRail > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(vT), L1 = normalize(vec3(-0.5, 0.8, 0.7)), L2 = normalize(vec3(0.9, -0.1, 0.55)); if (dot(N, V) < 0.0) N = -N;
        vec3 c = vec3(0.60, 0.42, 0.155); float lit = 1.0; if (uRail > 0.5) { lit = smoothstep(-0.25, 0.15, vQ.y); c = mix(vec3(0.17, 0.125, 0.06), c, lit); }
        vec3 col = c * (0.13 + 0.10 * N.y); float face = smoothstep(0.75, 0.95, N.z) * (1.0 - step(0.5, vK));
        for (int i = 0; i < 2; i++) { vec3 L = i == 0 ? L1 : L2, H = normalize(L + V); float I = i == 0 ? 1.0 : 0.5, th = dot(T, H); col += I * (c * max(dot(N, L), 0.0) * 0.44 + mix(0.35, 1.0, lit) * vec3(1.0, 0.80, 0.46) * mix(pow(max(dot(N, H), 0.0), 44.0) * 0.75, pow(max(0.0, 1.0 - th * th), 24.0) * (uRail > 0.5 ? 0.14 : 0.58), face)); }
        col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.4545)), 1.0) * uOn; }`;
    const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(pr, h); }
    ["p", "n", "k"].forEach((a, i) => gl.bindAttribLocation(pr, i, a)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("gear shader"); gl.useProgram(pr); ["uA", "uR", "uO", "uC", "uV", "uT", "uShade", "uRail", "uOn"].forEach(k => { U[k] = gl.getUniformLocation(pr, k); });
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; ride.classList.add("no-3d"); });
  }
  // sizes are in units of the main gear's pitch radius, so M is the tooth size (module) for everything
  function build() {
    if (!gl) return; const M = 2 / N1, D = .055, BV = .007, P20 = Math.PI / 9, inv = a => Math.tan(a) - a;
    const mesh = () => { const v = [], ix = []; const p = (x, y, z, a, b, c, k = 0) => { v.push(x, y, z, a, b, c, k); return v.length / 7 - 1; }; return { v, ix, p, q: (a, b, c, d) => ix.push(a, b, c, a, c, d), done() { const m = { v: gl.createBuffer(), i: gl.createBuffer(), n: ix.length }; gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); return m; } }; };
    // walls and beveled edge around a closed outline; returns the inset outline for the face
    const wall = (m, xy, D) => { const n = xy.length, nor = xy.map((o, i) => { const a = xy[(i + n - 1) % n], b = xy[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), F = xy.map((o, i) => [o[0] - nor[i][0] * BV, o[1] - nor[i][1] * BV]); for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = nor[i], b = nor[j]; m.q(m.p(...F[i], D, a[0] * .7, a[1] * .7, .7, 1), m.p(...F[j], D, b[0] * .7, b[1] * .7, .7, 1), m.p(...xy[j], D - BV, b[0] * .7, b[1] * .7, .7, 1), m.p(...xy[i], D - BV, a[0] * .7, a[1] * .7, .7, 1)); m.q(m.p(...xy[i], D - BV, ...a, 0, 1), m.p(...xy[j], D - BV, ...b, 0, 1), m.p(...xy[j], -D, ...b, 0, 1), m.p(...xy[i], -D, ...a, 0, 1)); } return F; };
    const ring = (m, pts, cx = 0, cy = 0, seg = 72, k = 0) => { for (let e = 0; e + 1 < pts.length; e++) { const [r0, z0] = pts[e], [r1, z1] = pts[e + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l, S = nz < -.01 ? -1 : 1; let a0, b0; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a), g = m.p(cx + r0 * c, cy + r0 * s, z0, nr * S * c, nr * S * s, nz * S, k), h = m.p(cx + r1 * c, cy + r1 * s, z1, nr * S * c, nr * S * s, nz * S, k); if (i) m.q(a0, g, h, b0); a0 = g; b0 = h; } } };
    const gear = (N, main) => { const m = mesh(), rp = M * N / 2, rb = rp * Math.cos(P20), ra = rp + M, rr = rp - 1.25 * M, lo = Math.max(rb, rr), half = r => Math.PI / (2 * N) + inv(P20) - inv(Math.acos(Math.min(1, rb / r))) - .012 / N * 2, O = [];
      for (let i = 0; i < N; i++) { const c = i / N * TAU, L = [[rr, Math.min(half(lo) * 1.14, Math.PI / N * .93)]]; for (let k = 0; k <= 5; k++) { const r = lo + (ra - .1 * M - lo) * k / 5; L.push([r, half(r)]); } L.push([ra, half(ra) * .8]); L.forEach(([r, h]) => O.push([r, c - h])); L.slice().reverse().forEach(([r, h]) => O.push([r, c + h])); }
      const F = wall(m, O.map(([r, a]) => [r * Math.cos(a), r * Math.sin(a)]), D), rim = rr - 1.5 * M, n = O.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = O[i][1], b = O[j][1]; m.q(m.p(...F[i], D, 0, 0, 1), m.p(...F[j], D, 0, 0, 1), m.p(rim * Math.cos(b), rim * Math.sin(b), D, 0, 0, 1), m.p(rim * Math.cos(a), rim * Math.sin(a), D, 0, 0, 1)); }
      if (main) { ring(m, [[rim, D], [rim - .012, D - .035], [.47, D - .035], [.455, D + .015], [.4, D + .015], [.39, D]], 0, 0, 110); ring(m, [[.39, D], [0, D]], 0, 0, 60, 2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = (rim + .47) / 2, h = (rim - .47) * .33, x = r * Math.cos(a), y = r * Math.sin(a); ring(m, [[h + .014, D - .034], [h + .006, D - .028], [h, D - .032]], x, y, 40); ring(m, [[h, D - .0325], [0, D - .0325]], x, y, 40, 2); } }
      else { ring(m, [[rim, D], [rim * .96, D - .025], [rp * .5, D - .025], [rp * .47, D + .012], [rp * .24, D + .012], [rp * .22, D]], 0, 0, 60); ring(m, [[rp * .22, D], [0, D]], 0, 0, 40, 2); }
      return m.done(); };
    // rail: straight flanks at the same 20 degrees. Its pitch line is x = 0 here and teeth point right
    const rail = (() => { const m = mesh(), p = Math.PI * M, J = N1 < 30 ? 110 : 60, tan = Math.tan(P20), a = p / 4 - .0012, bar = 3.4 * M; for (let j = -J; j < J; j++) { const y = j * p, prof = [[-1.25 * M, y - p / 2], [-1.25 * M, y - a - 1.25 * M * tan], [M * .92, y - a + .92 * M * tan], [M, y - a + 1.2 * M * tan], [M, y + a - 1.2 * M * tan], [M * .92, y + a - .92 * M * tan], [-1.25 * M, y + a + 1.25 * M * tan], [-1.25 * M, y + p / 2]];
        for (let i = 0; i + 1 < prof.length; i++) { const [x0, y0] = prof[i], [x1, y1] = prof[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = (x0 - x1) / l; m.q(m.p(x0, y0, D, 0, 0, 1), m.p(x1, y1, D, 0, 0, 1), m.p(-bar, y1, D, 0, 0, 1), m.p(-bar, y0, D, 0, 0, 1)); m.q(m.p(x0, y0, D, nx, ny, 0, 1), m.p(x1, y1, D, nx, ny, 0, 1), m.p(x1, y1, -D, nx, ny, 0, 1), m.p(x0, y0, -D, nx, ny, 0, 1)); }
        m.q(m.p(-bar, y - p / 2, D, -1, 0, 0, 1), m.p(-bar, y + p / 2, D, -1, 0, 0, 1), m.p(-bar, y + p / 2, -D, -1, 0, 0, 1), m.p(-bar, y - p / 2, -D, -1, 0, 0, 1)); if (j % 4 === 0) { ring(m, [[.034, D + .001], [.03, D + .012], [.006, D + .012], [0, D + .012]], -2.35 * M, y, 6); } } return m.done(); })();
    parts = { main: gear(N1, true), idle: gear(N2, false), rail };
  }
  // roll = how far the gear has turned (radians, clockwise); move = how far the rail has gone up, in gear radii
  paint = (cx, cy, R, roll, move, z) => {
    if (!gl || !parts) return; const d = Math.min(devicePixelRatio || 1, 2, 1900 / W), w = Math.round(W * d), h = Math.round(H * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(U.uR, R); gl.uniform2f(U.uV, W, H); gl.uniform2f(U.uT, mix(-.1, 0, z), mix(-.14, .2, z));
    const p = TAU / N1, u1 = (ALPHA + roll) * N1 / TAU, rot2 = ALPHA + Math.PI - TAU / N2 * (.5 - u1), far = 1 + N2 / N1, on = ease((z - .55) / .45), y = ((move + p / 2) % (4 * p) + 4 * p) % (4 * p);
    const list = [[parts.main, -roll, 0, 0, 0, 1], [parts.idle, rot2, far * Math.cos(ALPHA) + (1 - on) * .6, far * Math.sin(ALPHA) + (1 - on) * .6, 0, G.narrow ? 0 : on], [parts.rail, 0, -1 - (1 - on) * .5, y, 1, on]];
    for (const pass of [1, 0]) { pass ? gl.disable(gl.DEPTH_TEST) : gl.enable(gl.DEPTH_TEST);
      for (const [m, a, ox, oy, rail, o] of list) { if (o < .01) continue; gl.uniform1f(U.uShade, pass ? .34 * o : 0); gl.uniform1f(U.uRail, rail); gl.uniform1f(U.uOn, o); gl.uniform1f(U.uA, a); gl.uniform2f(U.uO, ox, oy); gl.uniform2f(U.uC, cx + (pass ? R * .035 : 0), cy + (pass ? R * .07 : 0)); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); for (const [i, c, off] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 28, off); } gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); } }
  };

  /* ---- layout ---- */
  let on = false, mids = [], cur = -1, idle = 0, last = "", raf = 0, seen = false, prev = 0, teeth = 0;
  const wordsEnd = () => Math.max(...[...txts[0].children].map(e => e.getBoundingClientRect().right)) - pin.getBoundingClientRect().left;
  const topBar = () => parseFloat(getComputedStyle(pin).top) || 64;
  function size() {
    on = !calm && tall.matches; ride.classList.toggle("on", on); if (!on) return;
    W = pin.clientWidth; H = pin.clientHeight; const narrow = W < 860, open = txts[0].getBoundingClientRect().top - stops[0].getBoundingClientRect().top - 14;
    G = narrow ? { narrow, r0: Math.min(W * .27, open / 3.36), x0: W * .5, y0: open / 2 + 8, r1: 25, x1: 45, y1: H * .44 } : { r0: Math.min(W * .155, H * .262, (W - wordsEnd() - 40) / 3.6), x0: 0, y0: H * .5, r1: Math.min(W * .118, H * .27), x1: W * .5 + Math.min(W * .118, H * .27) * .12, y1: H * .5 };
    if (!narrow) G.x0 = Math.max(W * .66, wordsEnd() + G.r0 * 1.75);      // the opening wheel stays clear of the title and its sentence
    N1 = narrow ? 20 : 36; if (teeth !== N1) { teeth = N1; build(); }
    ride.style.setProperty("--r", G.r1 + "px"); ride.style.setProperty("--hub", G.r1 * .8 + "px");
    const base = ride.getBoundingClientRect().top; mids = stops.map((s, i) => { const r = s.getBoundingClientRect(); return i ? r.top - base + r.height / 2 - G.y1 : 0; });
    wheel.forEach(w => { const a = +w.dataset.a, h = Math.min(G.r0 * .68, G.r0 * .95 / a); w.style.width = h * a + "px"; w.style.height = h + "px"; w.style.margin = `${-h}px 0 0 ${-h * a / 2}px`; });
    last = ""; ask();
  }
  // how far down the ride we are, in pixels, and which stop that is (2.5 = halfway from stop 2 to stop 3)
  const depth = () => clamp(topBar() - ride.getBoundingClientRect().top, 0, 1e6);
  function place(s) { let i = 0; while (i < n - 2 && s > mids[i + 1]) i++; return clamp(i + (s - mids[i]) / Math.max(1, mids[i + 1] - mids[i]), 0, n - 1); }
  function date(p) { const k = Math.min(n - 2, Math.floor(p)); return mix(T[k], T[k + 1], ease((p - k - .2) / .6)); }
  function frame(now) {
    raf = 0; if (!on) return; const dt = Math.min(.05, Math.max(0, (now - prev) / 1000)); prev = now;
    const s = depth(), z = ease(s / (H * .82)), open = z < .02, p = place(s), t = date(p); if (open) idle += dt * .16;
    const R = G.r0 * Math.pow(G.r1 / G.r0, z), cx = mix(G.x0, G.x1, z), cy = mix(G.y0, G.y1, z), roll = s / G.r1 + idle * (1 - z), key = s.toFixed(1) + "|" + (open ? idle.toFixed(3) : "") + "|" + W + "x" + H;
    if (key !== last) {
      last = key; paint(cx, cy, R, roll, s / G.r1, z); bigYear(t); smallYear(t); const m = MON[((Math.floor(t + .001) % 12) + 12) % 12]; if (hubMon.textContent !== m) hubMon.textContent = m;
      hub.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%) scale(${(R / G.r1).toFixed(3)})`; hub.style.opacity = G.narrow ? 0 : 1; year.style.opacity = clamp(z * 1.6 - .6).toFixed(3); pin.style.setProperty("--z", z.toFixed(3)); ride.style.setProperty("--z", z.toFixed(3));
      wheel.forEach((w, k) => { const a = k / wheel.length * 360 + (idle + s / G.r1 * .5) * 180 / Math.PI + 18, r = R * (1.06 + z * 1.6), o = clamp(1 - z * 2.1); w.style.visibility = o > 0 ? "visible" : "hidden"; if (o > 0) { w.style.opacity = o; w.style.transform = `translate(${(cx + r * Math.sin(a * Math.PI / 180)).toFixed(1)}px, ${(cy - r * Math.cos(a * Math.PI / 180)).toFixed(1)}px) rotate(${a.toFixed(2)}deg)`; } });
      stops.forEach((x, i) => { if (!i) return; const d = clamp(Math.abs(p - i) / .75); x.style.setProperty("--d", d.toFixed(3)); x.classList.toggle("past", s >= mids[i] - 4); });
      fill.style.width = at(clamp(t, A, B)) + "%"; const c = Math.round(p); if (c !== cur) { cur = c; stops.forEach((x, i) => x.classList.toggle("at", i === c)); dots.forEach((b, i) => b && b.setAttribute("aria-current", i === c)); }
    }
    if (seen && open && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function ask() { if (!raf && on) { prev = performance.now() - 16; raf = requestAnimationFrame(frame); } }
  const yOf = i => ride.getBoundingClientRect().top + scrollY - topBar() + mids[i];
  function go(i, how = "smooth") { if (!on) { stops[i].scrollIntoView({ behavior: how }); return; } document.documentElement.style.scrollBehavior = "auto"; scrollTo({ top: yOf(i), behavior: how }); setTimeout(() => { document.documentElement.style.scrollBehavior = ""; }, 60); }

  /* ---- run the gear: rolls through every stop by itself. Any scroll, touch or key takes over ---- */
  let trip = 0; const label = $("span", run);
  function halt() { if (!trip) return; cancelAnimationFrame(trip); trip = 0; document.documentElement.style.scrollBehavior = ""; run.setAttribute("aria-pressed", "false"); label.textContent = "Run the gear"; }
  function begin() {
    if (trip) return halt(); document.documentElement.style.scrollBehavior = "auto"; run.setAttribute("aria-pressed", "true"); label.textContent = "Stop";
    let p = place(depth()), k = p > n - 1.05 ? 0 : Math.floor(p + .02), from = scrollY, t0 = performance.now(); const MOVE = 2000, REST = 1700; if (k === 0) { from = yOf(0); scrollTo(0, from); }
    (function step(now) { const t = now - t0, e = clamp(t / MOVE); scrollTo(0, mix(from, yOf(k + 1), e * e * (3 - 2 * e))); if (t > MOVE + REST) { k++; from = yOf(k); t0 = now; if (k >= n - 1) return halt(); } trip = requestAnimationFrame(step); })(t0);
  }
  $$("[data-run]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); begin(); }));
  ["wheel", "touchstart", "keydown"].forEach(k => addEventListener(k, e => { if (!(k !== "wheel" && e.target.closest?.("[data-run]"))) halt(); }, { passive: true }));

  // links from the schedule chart, and links into the page like timeline.html#claw
  const find = h => stops.findIndex(s => "#" + s.id === h);
  document.addEventListener("click", e => { const a = e.target.closest?.('a[href^="#"]'), i = a ? find(a.hash) : -1; if (i < 0 || !on) return; e.preventDefault(); halt(); history.replaceState(null, "", a.hash); go(i); });
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", size); tall.addEventListener("change", size); new ResizeObserver(size).observe($(".ride-list")); document.fonts && document.fonts.ready.then(size); addEventListener("load", size);
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) ask(); }).observe(pin); document.addEventListener("visibilitychange", ask);
  const under = () => document.documentElement.classList.toggle("riding", on && ride.getBoundingClientRect().bottom > innerHeight + 2); addEventListener("scroll", under, { passive: true }); under();
  size(); if (location.hash && find(location.hash) > 0) { const jump = () => go(find(location.hash), "auto"); requestAnimationFrame(jump); addEventListener("load", () => setTimeout(jump, 60), { once: true }); }
  ride.rideState = { go, size, at: () => place(depth()) };
})();

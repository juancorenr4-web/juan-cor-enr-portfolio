/* Homepage: project list with a live preview, and the launch clip in the two first places */
(() => {
  const list = document.querySelector(".pidx"), wide = matchMedia("(min-width: 1000px)");
  if (list) {
    const cards = [...list.querySelectorAll(".project-card")];
    cards.forEach(c => { const b = c.querySelector(".project-body"), m = document.createElement("div"); m.className = "pi-more"; m.append(...b.querySelectorAll(":scope > p:not(.project-meta), :scope > .metrics, :scope > .read-more")); b.append(m); });
    let timer = 0, gone = 0;
    // the new picture fades in over the old one, so the frame never flashes empty
    const pick = c => { clearTimeout(timer); const old = cards.find(x => x.classList.contains("on")); if (old === c) return; clearTimeout(gone); cards.forEach(x => { x.classList.toggle("on", x === c); x.classList.toggle("was", x === old); }); gone = setTimeout(() => old && old.classList.remove("was"), 560); if (old) list.classList.add("live"); };
    // the caption box is as tall as the longest caption, so text always fits and nothing jumps between projects
    const size = () => { if (!wide.matches) return; list.style.setProperty("--cap", "0px"); list.style.setProperty("--cap", Math.ceil(Math.max(130, ...cards.map(c => c.querySelector(".pi-more").offsetHeight))) + "px"); };
    new ResizeObserver(size).observe(list.parentElement); document.fonts && document.fonts.ready.then(size); wide.addEventListener("change", size); size();
    // a short pause, so crossing the list on the way to the picture doesn't flip through every project
    cards.forEach(c => { c.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && wide.matches) { clearTimeout(timer); timer = setTimeout(pick, 90, c); } }); c.addEventListener("pointerleave", () => clearTimeout(timer)); c.addEventListener("focus", () => pick(c)); });
    const shown = () => [...list.querySelectorAll(".project-card")].filter(c => !c.hidden);
    pick(cards[0]);
    // a filter or a new order shows its result: matches only, first one open, and a way back
    const tools = document.querySelector(".proj-tools"), note = document.createElement("p"); note.className = "pi-note"; note.hidden = true; note.innerHTML = '<span></span><button type="button">Show all</button>'; list.append(note);
    const sift = () => { const s = shown(); note.hidden = s.length === cards.length; note.firstChild.textContent = `Showing ${s.length} of ${cards.length} projects.`; if (s[0]) pick(s[0]); list.classList.remove("sift"); void list.offsetWidth; list.classList.add("sift"); };
    if (tools) { tools.addEventListener("click", e => { if (e.target.closest("[data-f]")) sift(); }); tools.addEventListener("change", sift); note.querySelector("button").addEventListener("click", () => tools.querySelector('[data-f=""]').click()); }
  }
  const clip = document.querySelector(".win video");
  if (clip && !document.documentElement.classList.contains("calm") && !matchMedia("(prefers-reduced-motion: reduce)").matches) new IntersectionObserver(es => es[es.length - 1].isIntersecting ? clip.play().catch(() => {}) : clip.pause(), { threshold: .35 }).observe(clip);
})();

/* The three gears around the portrait, in 3D. Real involute teeth (20 degree pressure angle), so they mesh without overlapping.
   If 3D isn't available, the drawn gears from site.js stay. */
(() => {
  const box = document.querySelector(".gear-box"); if (!box) return;
  const cv = document.createElement("canvas"); cv.className = "gear-gl"; cv.setAttribute("aria-hidden", "true");
  const gl = cv.getContext("webgl", { antialias: true, alpha: true }); if (!gl) return;
  const M = 7, TAU = Math.PI * 2, calm = document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inv = a => Math.tan(a) - a, P20 = Math.PI / 9;
  function outline(N) {
    const rp = M * N / 2, rb = rp * Math.cos(P20), ra = rp + M, rr = rp - 1.25 * M, half = r => Math.PI / (2 * N) + inv(P20) - inv(Math.acos(Math.min(1, rb / r))) - .0016, out = [], K = 6;
    for (let i = 0; i < N; i++) { const c = i / N * TAU, L = [], r0 = Math.max(rb, rr); L.push([rr, Math.min(half(r0) * 1.12, Math.PI / N * .94)]); for (let k = 0; k <= K; k++) { const r = r0 + (ra - .8 - r0) * k / K; L.push([r, half(r)]); } L.push([ra, half(ra) * .82]); L.forEach(([r, h]) => out.push([r, c - h])); L.slice().reverse().forEach(([r, h]) => out.push([r, c + h])); }
    return out.map(([r, a]) => [r * Math.cos(a), r * Math.sin(a), a]);
  }
  function gear(N, ring) {
    const v = [], ix = [], rp = M * N / 2, T = 9, B = 1.3, p = (x, y, z, nx, ny, nz, k = 0) => { v.push(x, y, z, nx, ny, nz, k); return v.length / 7 - 1; }, q = (a, b, c, d) => ix.push(a, b, c, a, c, d);
    const O = outline(N), n = O.length, nor = O.map((o, i) => { const a = O[(i + n - 1) % n], b = O[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
    const rim = ring ? ring + 3.2 : rp * .8, F = O.map((o, i) => [o[0] - nor[i][0] * B, o[1] - nor[i][1] * B]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = O[i][2], b = O[j][2], A = F[i], C = F[j];
      q(p(A[0], A[1], T, 0, 0, 1), p(C[0], C[1], T, 0, 0, 1), p(rim * Math.cos(b), rim * Math.sin(b), T, 0, 0, 1), p(rim * Math.cos(a), rim * Math.sin(a), T, 0, 0, 1));
      const g = (P, m, z, nz) => p(P[0], P[1], z, m[0] * (1 - nz * .3), m[1] * (1 - nz * .3), nz, 1); q(g(A, nor[i], T, .7), g(C, nor[j], T, .7), g(O[j], nor[j], T - B, .7), g(O[i], nor[i], T - B, .7)); q(g(O[i], nor[i], T - B, 0), g(O[j], nor[j], T - B, 0), g(O[j], nor[j], -T, 0), g(O[i], nor[i], -T, 0)); }
    const turn = (pts, cx = 0, cy = 0, s = 72, k = 0) => { for (let e = 0; e + 1 < pts.length; e++) { const [r0, z0] = pts[e], [r1, z1] = pts[e + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l, S = nz < 0 || (Math.abs(nz) < .01 && 0) ? -1 : 1; let a0, b0; for (let i = 0; i <= s; i++) { const a = i / s * TAU, c = Math.cos(a), d = Math.sin(a), A = p(cx + r0 * c, cy + r0 * d, z0, nr * S * c, nr * S * d, nz * S, k), C = p(cx + r1 * c, cy + r1 * d, z1, nr * S * c, nr * S * d, nz * S, k); if (i) q(a0, A, C, b0); a0 = A; b0 = C; } } };
    if (ring) turn([[rim, T], [rim - 1.2, T - 1.6], [ring - 1, T - 1.6], [ring - 1, -T]], 0, 0, 120);
    else { const hub = rp * .29, bore = hub * .5, at = rp * .55, h = rp * .165; turn([[rim, T], [rim - 1.4, T - 5], [hub + 1.4, T - 5], [hub, T + 2], [bore + 1, T + 2], [bore, T + 1]]); turn([[bore, T + 1.2], [0, T + 1.2]], 0, 0, 40, 2);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, x = at * Math.cos(a), y = at * Math.sin(a); turn([[h + 2, T - 4.9], [h + 1, T - 4.2], [h, T - 4.6]], x, y, 36); turn([[h, T - 4.5], [0, T - 4.5]], x, y, 36, 2); } }
    const m = { v: gl.createBuffer(), i: gl.createBuffer(), n: ix.length }; gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); return m;
  }
  const VS = `attribute vec3 p, n; attribute float k; uniform vec2 uAt; uniform vec4 uRot; uniform vec2 uShift; uniform float uAsp; varying vec3 vN, vP, vT; varying float vK;
    vec3 tilt(vec3 a){ a = vec3(a.x, a.y * uRot.y - a.z * sqrt(1.0 - uRot.y * uRot.y) * sign(uRot.x + 1e-5), a.y * uRot.x + a.z * uRot.y); float s = uRot.z, c = uRot.w; return vec3(a.x * c + a.z * s, a.y, a.z * c - a.x * s); }
    uniform vec2 uSpin;
    void main(){ mat2 R = mat2(uSpin.y, uSpin.x, -uSpin.x, uSpin.y); vec3 q = vec3(R * p.xy, p.z); vK = k; vec3 t = vec3(normalize(vec2(-q.y, q.x) + 1e-4), 0.0); q.xy += uAt; q = tilt(q); vN = tilt(vec3(R * n.xy, n.z)); vT = tilt(t); vP = q; q.xy += uShift; float w = 1.0 - q.z / 1500.0; gl_Position = vec4(q.xy / 281.0, -q.z / 1500.0, w); }`;
  const FS = `precision highp float; varying vec3 vN, vP, vT; varying float vK; uniform float uShade;
    void main(){ if (uShade > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.34); return; }
      if (vK > 1.5) { gl_FragColor = vec4(0.055, 0.042, 0.022, 1.0); return; }
      vec3 N = normalize(vN), V = normalize(vec3(0.0, 0.0, 1500.0) - vP), T = normalize(vT), L1 = normalize(vec3(-0.55, 0.75, 0.75)), L2 = normalize(vec3(0.9, -0.15, 0.55)); if (dot(N, V) < 0.0) N = -N;
      vec3 c = vec3(0.60, 0.42, 0.155); float face = smoothstep(0.75, 0.95, N.z) * (1.0 - vK * 0.8); vec3 col = c * (0.13 + 0.10 * N.y);
      for (int i = 0; i < 2; i++) { vec3 L = i == 0 ? L1 : L2, H = normalize(L + V); float I = i == 0 ? 1.0 : 0.5, d = max(dot(N, L), 0.0), th = dot(T, H), an = pow(max(0.0, 1.0 - th * th), 26.0), bl = pow(max(dot(N, H), 0.0), 46.0);
        col += I * (c * d * 0.42 + vec3(1.0, 0.80, 0.46) * mix(bl * 0.75, an * 0.62, face)); }
      vec3 R = reflect(-V, N); col += vec3(1.0, 0.82, 0.5) * smoothstep(0.2, 0.9, R.y) * 0.10 * (1.0 - face);
      col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.4545)), 1.0); }`;
  const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(h)); return; } gl.attachShader(pr, h); }
  ["p", "n", "k"].forEach((a, i) => gl.bindAttribLocation(pr, i, a)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr); const U = {}; ["uAt", "uRot", "uShift", "uSpin", "uShade"].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
  // same layout and phase as the drawn gears: the ring has 44 teeth, its two mates 16 and 22
  const r1 = M * 22, G = [{ m: gear(44, 138), x: 0, y: 0, k: 1, c: 0 }, ...[[16, 140], [22, -40]].map(([N, d]) => { const a = d * Math.PI / 180, D = r1 + M * N / 2; return { m: gear(N), x: D * Math.cos(a), y: -D * Math.sin(a), k: -44 / N, c: a + Math.PI - TAU / N * (.5 - a * 44 / TAU) }; })];
  box.append(cv); box.classList.add("gl"); let mx = 0, my = 0, tx = 0, ty = 0, raf = 0, seen = true; const t0 = performance.now();
  if (!calm) addEventListener("pointermove", e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  function draw(now) {
    raf = 0; const s = cv.clientWidth, d = Math.min(devicePixelRatio || 1, 2, 1300 / Math.max(1, s)), W = Math.round(s * d); if (!W) return; if (cv.width !== W) cv.width = cv.height = W;
    mx += (tx - mx) * .06; my += (ty - my) * .06; const t = calm ? 0 : (now - t0) / 1000, th = (t * 5 + 70 * (1 - Math.exp(-t * 1.1)) + scrollY * .18) * Math.PI / 180, rx = -.1 + my * .14, ry = -.12 + mx * .2;
    gl.viewport(0, 0, W, W); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4f(U.uRot, Math.sin(rx), Math.cos(rx), Math.sin(ry), Math.cos(ry));
    for (const pass of [1, 0]) { gl.uniform1f(U.uShade, pass); gl.uniform2f(U.uShift, pass ? 5 : 0, pass ? -10 : 0); pass ? (gl.disable(gl.DEPTH_TEST), gl.enable(gl.BLEND), gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)) : (gl.enable(gl.DEPTH_TEST), gl.disable(gl.BLEND));
      for (const g of G) { const a = -(g.k * th + g.c); gl.uniform2f(U.uAt, g.x, g.y); gl.uniform2f(U.uSpin, Math.sin(a), Math.cos(a)); gl.bindBuffer(gl.ARRAY_BUFFER, g.m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.m.i); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); } gl.drawElements(gl.TRIANGLES, g.m.n, gl.UNSIGNED_SHORT, 0); } }
    if (seen && !calm) raf = requestAnimationFrame(draw);
  }
  draw(t0); if (calm) addEventListener("scroll", () => { if (seen) draw(t0); }, { passive: true });
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(draw); }).observe(box);
  cv.addEventListener("webglcontextlost", () => { seen = false; box.classList.remove("gl"); cv.remove(); });
})();

/* Phones: keep the current model's name in view under the lineup */
(() => {
  const nav = document.querySelector(".lu-nav"); if (!nav) return;
  new MutationObserver(() => { const b = nav.querySelector('[aria-pressed="true"]'); if (b && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }).observe(nav, { subtree: true, attributeFilter: ["aria-pressed"] });
})();

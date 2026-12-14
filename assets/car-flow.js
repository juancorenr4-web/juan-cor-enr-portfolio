/* Mustang airflow view (plain WebGL)
   - Cars: side views rendered from the team's SolidWorks part files.
   - Airflow: time-averaged 2D lattice-Boltzmann simulation around each car's centreline profile,
     in free air at a low Reynolds number. It illustrates the flow; it is not the team's CFD result.
   - Morph: the solid car dissolves into points sampled from its mesh and rebuilds as the other car. */
(() => {
  const L = 0.165, R = 0.17, YMID = 0.024;
  const FX0 = -0.7 * L, FW = 2.6 * L, FY0 = YMID - 0.65 * L, FH = 1.3 * L;       // area covered by the flow data
  const CAR = [-0.003, -0.0015, 0.171, 0.054];                                      // area covered by the car images
  const CARS = [
    { year: 1965, name: "Mustang", cd: "0.54", cfd: "0.48" },
    { year: 2022, name: "Mustang GT", cd: "0.51", cfd: "0.44" }
  ];
  const GLSL_VIEW = "uniform vec4 uView; vec4 clip(vec2 p){ return vec4((p - uView.xy) / uView.zw * 2.0 - 1.0, 0.0, 1.0); }";
  const SHADERS = {
    flow: [`attribute vec2 a; varying vec2 vP; uniform vec4 uView; void main(){ vP = uView.xy + (a * 0.5 + 0.5) * uView.zw; gl_Position = vec4(a, 0.0, 1.0); }`,
      `precision mediump float; varying vec2 vP; uniform sampler2D uA, uB, uCA, uCB; uniform vec4 uField, uCar; uniform float uMix, uSA, uSB, uPass, uDim;
       vec3 heat(float t){ vec3 c = mix(vec3(0.016,0.035,0.085), vec3(0.03,0.16,0.42), smoothstep(0.0,0.16,t)); c = mix(c, vec3(0.0,0.60,0.80), smoothstep(0.13,0.30,t)); c = mix(c, vec3(0.16,0.75,0.56), smoothstep(0.28,0.42,t)); c = mix(c, vec3(0.97,0.79,0.12), smoothstep(0.40,0.58,t)); return mix(c, vec3(0.95,0.25,0.08), smoothstep(0.56,0.85,t)); }
       void main(){
         vec4 f = mix(texture2D(uA, (vP - uField.xy) / uField.zw), texture2D(uB, (vP - uField.xy) / uField.zw), uMix);
         if (uPass < 0.5) { gl_FragColor = vec4(heat(f.b) * uDim, 1.0); return; }
         vec2 q = (vP - uCar.xy) / uCar.zw; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard; q.y = 1.0 - q.y;
         vec4 a = texture2D(uCA, q) * uSA, b = texture2D(uCB, q) * uSB; float al = max(a.a, b.a); if (al < 0.01) discard;
         float lum = (a.a >= b.a ? a.r : b.r) / al;
         float cp = f.a * 3.0 - 1.5;
         vec3 tint = cp > 0.0 ? mix(vec3(0.93), vec3(1.0,0.47,0.16), min(1.0, cp / 1.0)) : mix(vec3(0.93), vec3(0.24,0.52,0.88), min(1.0, -cp / 1.1));
         gl_FragColor = vec4(tint * lum * 1.12, al);
       }`],
    dash: [`attribute vec3 a; varying float vA; ${GLSL_VIEW} void main(){ vA = a.z; gl_Position = clip(a.xy); }`,
      `precision mediump float; varying float vA; void main(){ gl_FragColor = vec4(0.90, 0.95, 1.0, vA); }`],
    dots: [`attribute vec3 aA, aB; uniform float uT, uSize; ${GLSL_VIEW}
       void main(){ float d = aA.x * ${(R / L).toFixed(4)} * 0.38; float m = clamp((uT * 1.38 - d) , 0.0, 1.0); m = m * m * (3.0 - 2.0 * m);
         vec3 p = mix(aA, aB, m) * ${R}; float l = sin(m * 3.14159); p.y += l * (0.004 + 0.010 * fract(aA.z * 91.7)); p.x += l * 0.012 * fract(aB.y * 57.3);
         gl_Position = clip(p.xy); gl_PointSize = uSize; }`,
      `precision mediump float; uniform float uAlpha; void main(){ gl_FragColor = vec4(1.0, 0.76, 0.36, uAlpha); }`]
  };

  const smooth = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const bytes = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };

  async function mount(root) {
    const base = root.dataset.base, canvas = root.querySelector("canvas");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
    if (!gl) return;
    const [fA, fB, cA, cB, pA, pB] = await Promise.all([
      bytes(base + "models/flow-1965.bin"), bytes(base + "models/flow-2022.bin"), image(base + "img/mustang-1965-side.webp"), image(base + "img/mustang-2022-side.webp"),
      bytes(base + "models/mustang-1965.bin"), bytes(base + "models/mustang-2022.bin")]);
    const flow = [new Uint8Array(fA), new Uint8Array(fB)], GW = Math.round(Math.sqrt(flow[0].length / 4 * 2)), GH = flow[0].length / 4 / GW;

    const progs = {};
    for (const k in SHADERS) {
      const p = gl.createProgram();
      SHADERS[k].forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(k + ": " + gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
      gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; at[n] = gl.getAttribLocation(p, n); }
      progs[k] = { p, u, at };
    }
    const tex = (unit, set) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); set(); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); };
    flow.forEach((d, i) => tex(i, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, d)));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    [cA, cB].forEach((im, i) => tex(2 + i, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)));
    const buf = (d, mode = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, mode); return b; };
    const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), ptA = buf(new Uint16Array(pA)), ptB = buf(new Uint16Array(pB)), nPts = Math.min(pA.byteLength, pB.byteLength) / 6;

    // ---- moving air: short dashes carried by the simulated velocity ----
    const N = root.hasAttribute("data-compact") ? 170 : 300, P = [], verts = new Float32Array(N * 18), dashBuf = buf(verts, gl.DYNAMIC_DRAW);
    let view = [0, 0, 1, 1], mixF = 0;
    const vel = (x, y, o) => {
      const i = Math.min(GW - 1, Math.max(0, Math.round((x - FX0) / FW * GW - .5))), j = Math.min(GH - 1, Math.max(0, Math.round((y - FY0) / FH * GH - .5))), k = (j * GW + i) * 4;
      o[0] = (flow[0][k] * (1 - mixF) + flow[1][k] * mixF) / 255 * 2.6 - .8; o[1] = (flow[0][k + 1] * (1 - mixF) + flow[1][k + 1] * mixF) / 255 * 2 - 1;
    };
    const seed = (p, anywhere) => {
      p.x = anywhere ? view[0] + Math.random() * view[2] : view[0] - Math.random() * .03;
      p.y = Math.random() < .62 ? YMID + (Math.random() - .5) * .34 * L * (1 + Math.random()) : view[1] + Math.random() * view[3];
      p.age = anywhere ? Math.random() * 3 : 0; p.a = .35 + Math.random() * .5; return p;
    };
    const V = [0, 0];
    function stepAir(dt) {
      for (let i = 0; i < N; i++) {
        const p = P[i]; vel(p.x, p.y, V);
        p.x += V[0] * dt * .085; p.y += V[1] * dt * .085; p.age += dt;
        const sp = Math.hypot(V[0], V[1]);
        if (p.x > view[0] + view[2] + .02 || p.y < view[1] - .01 || p.y > view[1] + view[3] + .01 || p.age > 9 || sp < .02) { seed(p, sp < .02 && Math.random() < .5); vel(p.x, p.y, V); }
        const s = Math.hypot(V[0], V[1]) || 1, len = .0078 * Math.min(1.25, s) * view[2] / (2.1 * L), w = view[2] / canvas.width * Math.max(.6, (devicePixelRatio || 1) * .55);
        const dx = V[0] / s, dy = V[1] / s, x1 = p.x - dx * len, y1 = p.y - dy * len, nx = -dy * w, ny = dx * w, a = p.a * Math.min(1, p.age * 2), b = a * .15;
        verts.set([x1 + nx, y1 + ny, b, x1 - nx, y1 - ny, b, p.x + nx, p.y + ny, a, p.x + nx, p.y + ny, a, x1 - nx, y1 - ny, b, p.x - nx, p.y - ny, a], i * 18);
      }
    }

    function size() {
      const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
      if (w < 2 || h < 2) return false;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const a = w / h, vw = Math.min(2.5, 1.28 * a, .95 + .5 * a) * L, vh = vw / a;
      view = [.5 * L - vw * .43, YMID - vh * .5, vw, vh]; return true;
    }

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, label = root.querySelector("[data-car-label]"), btns = root.querySelectorAll("[data-car]");
    let t = 0, target = 0, auto = !reduce, hold = performance.now() + 3600, settled = null, on = true, last = 0;
    const setLabel = v => { const i = Math.round(v); if (label) label.innerHTML = `<b>${CARS[i].year}</b> ${CARS[i].name}<span>Our results: C<sub>D</sub> ${CARS[i].cd} wind tunnel · ${CARS[i].cfd} simulation</span>`; };

    function draw() {
      if (!size()) return;
      mixF = smooth(.2, .8, t);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const full = pass => {
        const { p, u, at } = progs.flow; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(at.a); gl.vertexAttribPointer(at.a, 2, gl.FLOAT, false, 0, 0);
        gl.uniform4fv(u.uView, view); gl.uniform4f(u.uField, FX0, FY0, FW, FH); gl.uniform4fv(u.uCar, CAR); gl.uniform1f(u.uMix, mixF); gl.uniform1f(u.uPass, pass); gl.uniform1f(u.uDim, 1 - .68 * smooth(0, .2, t) * (1 - smooth(.8, 1, t)));
        gl.uniform1f(u.uSA, 1 - smooth(.02, .22, t)); gl.uniform1f(u.uSB, smooth(.78, .98, t)); ["uA", "uB", "uCA", "uCB"].forEach((n, i) => gl.uniform1i(u[n], i)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      full(0);
      { const { p, u, at } = progs.dash; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, dashBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts); gl.enableVertexAttribArray(at.a); gl.vertexAttribPointer(at.a, 3, gl.FLOAT, false, 0, 0); gl.uniform4fv(u.uView, view); gl.drawArrays(gl.TRIANGLES, 0, N * 6); }
      full(1);
      const dots = smooth(0, .14, t) * (1 - smooth(.86, 1, t));
      if (dots > .01) {
        const { p, u, at } = progs.dots; gl.useProgram(p); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.bindBuffer(gl.ARRAY_BUFFER, ptA); gl.enableVertexAttribArray(at.aA); gl.vertexAttribPointer(at.aA, 3, gl.UNSIGNED_SHORT, true, 6, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, ptB); gl.enableVertexAttribArray(at.aB); gl.vertexAttribPointer(at.aB, 3, gl.UNSIGNED_SHORT, true, 6, 0);
        gl.uniform4fv(u.uView, view); gl.uniform1f(u.uT, t); gl.uniform1f(u.uSize, Math.max(1, canvas.width / 1100)); gl.uniform1f(u.uAlpha, .3 * dots); gl.drawArrays(gl.POINTS, 0, nPts); gl.disableVertexAttribArray(at.aB);
      }
    }
    function tick(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (auto && t === target && now > hold) target = 1 - target;
      if (t !== target) { const s = reduce ? 1 : dt / 2.8; t = target > t ? Math.min(1, t + s) : Math.max(0, t - s); }
      if (t === target && settled !== t) { settled = t; hold = now + 4400; setLabel(t); root.classList.remove("morphing"); } else if (t !== target && settled !== null) { settled = null; root.classList.add("morphing"); }
      stepAir(reduce ? 0 : dt); draw();
    }
    let running = false;
    const loop = now => { if (!on) { running = false; return; } tick(now); if (reduce && t === target) { running = false; return; } requestAnimationFrame(loop); };
    const start = () => { if (!running && on) { running = true; last = performance.now(); requestAnimationFrame(loop); } };

    btns.forEach(b => b.addEventListener("click", e => {
      e.preventDefault(); btns.forEach(x => x.setAttribute("aria-pressed", x === b));
      auto = b.dataset.car === "auto"; if (auto) hold = 0; else target = b.dataset.car === "2022" ? 1 : 0; start();
    }));
    size(); for (let i = 0; i < N; i++) P.push(seed({}, true));
    for (let i = 0; i < 40; i++) stepAir(.05);
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { on = es[0].isIntersecting; start(); }).observe(root);
    addEventListener("resize", () => { if (!running) { stepAir(0); draw(); } });
    root.classList.add("ready"); const fb = root.querySelector("[data-fallback]"); if (fb) fb.hidden = true;
    start();
    root._flow = { show(v) { auto = false; t = target = v; settled = null; tick(performance.now()); }, frame(v) { auto = false; t = v; target = v; stepAir(.016); draw(); }, info: () => ({ t, target, grid: [GW, GH], nPts }) };
  }
  // about 270 KB of flow data per view: fetch it when the view is close, not on page load
  const go = el => mount(el).catch(err => { console.warn("Airflow view unavailable:", err); });
  const near = "IntersectionObserver" in window && new IntersectionObserver((es, io) => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } }), { rootMargin: "900px 0px" });
  document.querySelectorAll("[data-car-flow]").forEach(el => near ? near.observe(el) : go(el));

  // Airflow / 3D switch on the case study
  document.querySelectorAll("[data-views]").forEach(stage => {
    const tabs = stage.querySelectorAll("[data-view-btn]");
    tabs.forEach(b => b.addEventListener("click", () => {
      tabs.forEach(x => x.setAttribute("aria-pressed", x === b));
      stage.querySelectorAll("[data-view]").forEach(v => { v.hidden = v.dataset.view !== b.dataset.viewBtn; });
      dispatchEvent(new Event("resize"));
    }));
  });
})();

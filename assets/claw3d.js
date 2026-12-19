/* Playable 3D claw machine (WebGL2, no dependencies). Units: 1 = 100 mm.
   From the team's files: claw parts (arms, rods, plates, shaft) are the meshes in Claw Assembly.SLDASM and move on
   their measured pivots; 600 mm frame of 20 mm extrusion; CoreXY string routing and equations; 50 mm crank pulleys;
   4.1 s down / 4.3 s up; a LEGO air cylinder pushes out to close the claw (4-6 pumps) and a rubber
   band opens it. Cylinder mounting, hose route, pump and valve follow the manual's photos (steps 3.6 and 3.8).
   Simplified: prizes collide as spheres, and grip strength per pump is an estimate, not a measurement. */
(() => {
  const clawMesh = base => window.loadModel(base + "models/claw.bin");

  /* No 3D on this computer, or the graphics card gave up: say so, show the machine, and offer a way back in */
  function no3d(root, why = "gl") {
    root.classList.add("no-3d"); document.querySelector("[data-claw-pin]")?.classList.remove("pinned");
    window.modelHelp(root.querySelector(".claw-stage"), why, (root.dataset.base || "../assets/") + "img/lineup-claw.webp", "3D model of the claw machine", root.matches("[data-claw-parts]") ? "" : "#play");
  }

  // the take-apart view at the top of the page: same machine, same parts, pulled apart into labelled sections
  document.querySelectorAll("[data-claw-parts]").forEach(box => { const w = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { w.disconnect(); try { boot(box, true); } catch (e) { no3d(box); } } }, { rootMargin: "200px 0px" }); w.observe(box); });

  const el = document.querySelector("[data-claw]");
  if (!el) return;
  // start only when the visitor gets near it
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); try { boot(el); } catch (e) { console.warn("Claw game unavailable:", e); no3d(el); } } }, { rootMargin: "900px 0px" });
  io.observe(el);

  // on desktop the game sits in a taller track: it grows to fill the window as you reach it, holds, then shrinks as you leave
  const pin = document.querySelector("[data-claw-pin]"), big = matchMedia("(min-width: 900px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let asked = false;
  function place() {
    asked = false; if (!pin) return;
    const on = big.matches && !calm.matches && !el.classList.contains("no-3d"); pin.classList.toggle("pinned", on);
    const r = pin.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight, nav = parseFloat(getComputedStyle(pin).getPropertyValue("--nav")) || 64, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    document.documentElement.classList.toggle("claw-on", r.top < vh * .45 && r.bottom > vh * .55);
    if (!on) return;
    pin.style.setProperty("--full", vw + "px"); pin.style.setProperty("--off", -r.left + "px");
    const into = ease(1 - (r.top - nav) / (vh * .75)), away = ease((r.bottom - vh * .2) / (vh * .8)); pin.style.setProperty("--s", (.62 + .38 * Math.min(into, away)).toFixed(4));
  }
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(place); } };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); big.addEventListener("change", ask); calm.addEventListener("change", ask); place();

  function boot(root, parts) {
  const $ = q => root.querySelector(q), $$ = q => [...root.querySelectorAll(q)];
  const canvas = $("canvas"), stage = $(".claw-stage");
  // ask for the fast graphics card first, then settle for anything that can draw it
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" }) || canvas.getContext("webgl2", { alpha: true }) || canvas.getContext("webgl2");
  if (!gl) { no3d(root); return; }
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- small maths ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, rad = d => d * Math.PI / 180;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lerp3 = (a, b, t) => add(a, mul(sub(b, a), t)), len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const M4 = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    t: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    s: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    persp(f, a, n, r) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; },
    ortho: (s, n, f) => [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1],
    look(e, c, u) { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; },
    quat([x, y, z, w]) { return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]; },
    chain: (...m) => m.reduce((a, b) => M4.mul(a, b))
  };
  const tp = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const tv = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
  const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM;
  uniform mat4 uVP, uM, uL; uniform vec3 uTint; out vec3 vW, vN, vC, vO; out vec2 vM; out vec4 vS;
  void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vO = aP; vN = mat3(uM) * aN; vC = aC * uTint; vM = aM; vS = uL * vec4(w.xyz + normalize(vN) * 0.035, 1.0); gl_Position = uVP * w; }`;
  const FS = kind => `#version 300 es
  #define KIND ${kind}
  precision highp float; precision highp sampler2DShadow;
  in vec3 vW, vN, vC, vO; in vec2 vM; in vec4 vS; out vec4 o;
  uniform vec3 uEye, uSun; uniform sampler2DShadow uSh; uniform float uPhase; uniform sampler2D uBall;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
  float shadow(){ vec3 p = vS.xyz / vS.w * 0.5 + 0.5; if (p.z > 1.0 || any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p.xy, vec2(1.0)))) return 1.0;
    float s = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(uSh, vec3(p.xy + vec2(x, y) * 1.3 / 2048.0, p.z - 0.0012)); return s / 9.0; }
  void main(){
    #if KIND == 2
    float sh = shadow(); { float d = length(vW.xz); float core = smoothstep(4.6, 2.6, max(abs(vW.x), abs(vW.z))) * 0.28; o = vec4(0.06, 0.045, 0.02, 1.0) * ((1.0 - sh) * 0.42 + core) * smoothstep(13.0, 6.0, d); }
    #else
    vec3 N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0.0) N = -N;
    
    #if KIND == 1
    { float f = pow(1.0 - abs(dot(N, V)), 3.0); vec3 r = reflect(-V, N); float soft = smoothstep(0.55, 0.95, r.y * 0.5 + r.x * 0.35 + 0.45) * 0.10; float a = 0.045 + 0.34 * f + soft; if (vM.y > 0.5) a = 0.36; o = vec4(vec3(0.93, 0.97, 0.99) * a, a); }
    #else
    float sh = shadow();
    vec3 c = vC; float g = vM.x; float t = vM.y, spec = g; float metal = 0.0;
    if (t > 0.5 && t < 2.5) { // wood: 1 = pine, 2 = plywood floor with the 100 mm test grid
      vec2 q = abs(N.y) > 0.6 ? vW.xz : (abs(N.x) > 0.6 ? vW.zy : vW.xy); float gr = vn(vec2(q.x * 1.3, q.y * 17.0)) * 0.6 + vn(vec2(q.x * 4.0, q.y * 60.0)) * 0.4; c *= 0.80 + 0.32 * gr; c = mix(c, c * vec3(0.72, 0.55, 0.40), smoothstep(0.82, 0.95, vn(q * vec2(0.9, 5.0))) * 0.35);
      if (t > 1.5 && N.y > 0.6 && max(abs(vW.x), abs(vW.z)) < 2.03) { vec2 d = abs(fract(vW.xz + 0.5) - 0.5); float l = min(d.x, d.y), w = 0.0011 * length(uEye - vW) + 0.002; c = mix(c, vec3(0.10, 0.08, 0.06), (1.0 - smoothstep(0.006, 0.006 + w, l)) * 0.55); }
    } else if (t > 2.5 && t < 3.5) { float k = step(0.5, fract((g + uPhase) / 0.30)); c = mix(c, vec3(0.95), k * 0.72); spec = 0.15; }
    else if (t > 3.5 && t < 4.5) { vec3 d = normalize(vO); c = vec3(textureLod(uBall, vec2(atan(d.z, d.x) * 0.1591549 + 0.5, acos(d.y) * 0.3183099), 0.0).r); }
    else if (t > 4.5 && t < 5.5) { vec3 d = normalize(vO); float s = abs(d.y - 0.42 * sin(2.0 * atan(d.z, d.x))) ; c *= 0.82 + 0.3 * vn(vO.xy * 90.0 + vO.zx * 70.0); c = mix(vec3(0.85), c, smoothstep(0.045, 0.085, s)); }
    else if (t > 5.5 && t < 6.5) { c *= 0.75 + 0.45 * vn(vO.xy * 70.0 + vO.z * 50.0); }
    else if (t > 6.5 && t < 7.5) metal = 1.0;
    else if (t > 7.5 && t < 8.5) c *= 0.93 + 0.14 * step(0.5, fract(vO.y * 90.0)); // print layer lines
    float nl = max(dot(N, uSun), 0.0) * sh; vec3 H = normalize(uSun + V);
    float up = N.y * 0.5 + 0.5, pit = mix(0.55, 1.0, smoothstep(-0.85, 0.35, vW.y) ); if (max(abs(vW.x), abs(vW.z)) > 2.64) pit = 1.0;
    vec3 amb = mix(vec3(0.20, 0.17, 0.13), vec3(0.62, 0.62, 0.64), up) * pit + max(dot(N, normalize(vec3(-0.6, 0.25, 0.8))), 0.0) * vec3(0.26, 0.25, 0.23);
    vec3 r = reflect(-V, N); float env = smoothstep(-0.1, 0.9, r.y) * 0.5 + smoothstep(0.75, 0.97, dot(r, normalize(vec3(-0.5, 0.45, 0.75)))) * 1.2;
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0); float sp = pow(max(dot(N, H), 0.0), mix(12.0, 160.0, spec)) * spec * 2.2 * sh;
    vec3 f0 = mix(vec3(1.0), c, metal); vec3 col = c * (amb + nl * vec3(1.9, 1.78, 1.58)) * (1.0 - metal * 0.45) + f0 * (sp + env * mix(fr * spec * 1.6, 0.75, metal));
    col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14); o = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    #endif
    #endif
  }`;
  const build = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const main = build(VS, FS(0)), glass = build(VS, FS(1)), ground = build(VS, FS(2));
  const dep = build(`#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uL, uM; void main(){ gl_Position = uL * uM * vec4(aP, 1.0); }`, `#version 300 es
  precision mediump float; void main(){}`);

  /* ---------- mesh building: position, normal, colour, (gloss, material) ---------- */
  class Mesh {
    constructor() { this.v = []; this.i = []; this.m = M4.id(); this.c = [1, 1, 1]; this.g = .3; this.t = 0; }
    mat(c, g = .3, t = 0) { this.c = hex(c); this.g = g; this.t = t; return this; }
    at(m) { this.m = m || M4.id(); return this; }
    vert(p, n, g) { p = tp(this.m, p); n = norm(tv(this.m, n)); this.v.push(...p, ...n, ...this.c, g === undefined ? this.g : g, this.t); return this.v.length / 11 - 1; }
    tri(a, b, c) { this.i.push(a, b, c); }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    // box with rounded-looking edges: face corners keep the face normal, edge strips blend between them
    box(x, y, z, sx, sy, sz, r = .012) {
      const h = [sx / 2, sy / 2, sz / 2]; r = Math.min(r, h[0] * .9, h[1] * .9, h[2] * .9); const id = {};
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) for (let f = 0; f < 3; f++) { const s = [a, b, c], p = s.map((q, k) => q * (k === f ? h[k] : h[k] - r)), n = [0, 0, 0]; n[f] = s[f]; id[[a, b, c, f]] = this.vert([p[0] + x, p[1] + y, p[2] + z], n); }
      const K = (o, f) => id[[o[0], o[1], o[2], f]];
      for (let f = 0; f < 3; f++) { const u = (f + 1) % 3, w = (f + 2) % 3; for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const o = [0, 0, 0]; o[f] = s; o[u] = a * s; o[w] = b; return K(o, f); }); this.quad(...q); }
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const e = [], lo = [0, 0, 0], hi = [0, 0, 0]; lo[f] = -1; hi[f] = 1; lo[u] = hi[u] = a; lo[w] = hi[w] = b; e.push(K(lo, u), K(hi, u), K(hi, w), K(lo, w)); this.quad(...e); } }
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) this.tri(K([a, b, c], 0), K([a, b, c], 1), K([a, b, c], 2));
      return this;
    }
    // surface of revolution about y from [radius, height] points
    lathe(pts, n = 28) {
      for (let k = 0; k + 1 < pts.length; k++) { const [r0, y0] = pts[k], [r1, y1] = pts[k + 1], nx = y1 - y0, ny = r0 - r1; if (Math.hypot(nx, ny) < 1e-7) continue; let b = -1; for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = this.vert([r0 * c, y0, r0 * s], [nx * c, ny, nx * s]); this.vert([r1 * c, y1, r1 * s], [nx * c, ny, nx * s]); if (j) this.quad(b, b + 1, q + 1, q); b = q; } }
      return this;
    }
    cyl(r, h, n = 24, b = .012) { return this.lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], n); }
    torus(R, r, n = 40, k = 12) { for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const a = i / n * 2 * Math.PI, b = j / k * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = this.vert([(R + r * Math.cos(b)) * c, r * Math.sin(b), (R + r * Math.cos(b)) * s], [Math.cos(b) * c, Math.sin(b), Math.cos(b) * s]); if (i && j) this.quad(q - k - 2, q - k - 1, q, q - 1); } return this; }
    ball(r, s = [1, 1, 1], n = 28) { for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 1.5; j++) { const a = i / n * Math.PI, b = j / (n * 1.5) * 2 * Math.PI, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], w = n * 1.5 + 1, q = this.vert([d[0] * r * s[0], d[1] * r * s[1], d[2] * r * s[2]], [d[0] / s[0], d[1] / s[1], d[2] / s[2]]); if (i && j) this.quad(q - w - 1, q - w, q, q - 1); } return this; }
    // 20x20 mm T-slot extrusion along y
    rail(L) {
      const q = [[-1, -1], [-.3, -1], [-.3, -.82], [-.56, -.82], [-.56, -.68], [-.3, -.42], [.3, -.42], [.56, -.68], [.56, -.82], [.3, -.82], [.3, -1]], o = [];
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); q.forEach(([x, z]) => o.push([(x * c - z * s) * .1, (x * s + z * c) * .1])); }
      o.forEach((p, k) => { const e = o[(k + 1) % o.length], n = [e[1] - p[1], 0, p[0] - e[0]], a = this.vert([p[0], -L / 2, p[1]], n), b = this.vert([e[0], -L / 2, e[1]], n), c = this.vert([e[0], L / 2, e[1]], n), d = this.vert([p[0], L / 2, p[1]], n); this.quad(a, b, c, d); });
      return this;
    }
    done(dyn) { const m = { n: this.i.length, vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; upload(m, new Float32Array(this.v), new Uint32Array(this.i), dyn); return m; }
  }
  function upload(m, v, i, dyn) {
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, v, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 44, o); }); gl.bindVertexArray(null); m.n = i.length;
  }

  // M5 button-head socket bolt sitting on a surface at p, facing out along n (an axis direction); keeps the mesh's current colour afterwards
  function bolt(m, p, n, r = .048) {
    const keep = [m.c, m.g, m.t, m.m], R = n[1] ? (n[1] > 0 ? M4.id() : M4.rx(Math.PI)) : n[0] ? M4.rz(n[0] > 0 ? -Math.PI / 2 : Math.PI / 2) : M4.rx(n[2] > 0 ? Math.PI / 2 : -Math.PI / 2), B = M4.mul(M4.t(...p), R);
    m.mat("#1c1c20", .8, 0).at(B).lathe([[0, 0], [r, 0], [r * .96, .012], [r * .72, .026], [r * .4, .031], [0, .031]], 14);
    m.mat("#060607", .2, 0).at(M4.mul(B, M4.ry(Math.PI / 6))).lathe([[0, .0312], [r * .42, .0312], [r * .42, .0318], [0, .0318]], 6);
    [m.c, m.g, m.t] = keep; m.m = keep[3]; return m;
  }

  /* ---------- the machine ---------- */
  const COL = { black: "#26262a", print: "#232327", red: "#8e3622", pine: "#dcb37c", ply: "#e3c293", steel: "#b9bcc2", a: "#ff4f55", b: "#2f9bff" };
  const YR = 5.9, YS = 5.62, FLOOR = -.8, PIT = 2.62, CH = { x: -1.5, z: 1.5 }, CZ = 1.15, CY = .52, RP = .25;       // rail height, string height, pit floor, half pit, chute corner, crank z / y, crank pulley radius
  const ramp = z => lerp(-.22, -.66, clamp((z - CH.z) / (3.05 - CH.z), 0, 1)), CUP = { x: -2.06, z: 3.0, r: .62, y: -.72 };
  let world = new Mesh();
  world.mat(COL.black, .55, 0);
  for (const x of [-2.9, 2.9]) for (const z of [-2.9, 2.9]) world.at(M4.t(x, 2.95, z)).rail(5.9);
  for (const s of [-2.9, 2.9]) { world.at(M4.chain(M4.t(0, YR, s), M4.rz(Math.PI / 2))).rail(5.7); world.at(M4.chain(M4.t(s, YR, 0), M4.rx(Math.PI / 2))).rail(5.7); }
  world.at().mat(COL.red, .28, 8);
  // corner brackets, from the build photos: a small printed block where the three rails meet, with arms that sit down inside the
  // rails' T-slot grooves (flush with the rail faces), forming an L on each outside face. Groove: 6 mm wide, 1.8 mm deep here.
  const GV = .091, SL = .45, S0 = 2.8 - SL / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    world.box(x * 2.9, YR, z * 2.9, .22, .22, .22, .02);
    world.box(x * S0, YR + GV, z * 2.9, SL, .018, .056, .004).box(x * S0, YR, z * (2.9 + GV), SL, .056, .018, .004);                       // rail along x: top and outside grooves
    world.box(x * 2.9, YR + GV, z * S0, .056, .018, SL, .004).box(x * (2.9 + GV), YR, z * S0, .018, .056, SL, .004);                       // rail along z
    world.box(x * (2.9 + GV), YR - .1 - SL / 2, z * 2.9, .018, SL, .056, .004).box(x * 2.9, YR - .1 - SL / 2, z * (2.9 + GV), .056, SL, .018, .004);   // post
  }
  world.mat(COL.print, .3, 8); for (const x of [-1, 1]) for (const z of [-1, 1]) world.box(x * 2.86, .16, z * 2.86, .34, .32, .34);
  // M5 button-head bolts, as in the build photos: each corner bracket arm is bolted into the rail through a T-nut, and so is each foot
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    // one M5 screw through each bracket arm into a T-nut in the groove
    bolt(world, [x * 2.5, YR + .1, z * 2.9], [0, 1, 0], .04); bolt(world, [x * 2.9, YR + .1, z * 2.5], [0, 1, 0], .04);
    bolt(world, [x * 2.5, YR, z * 3.0], [0, 0, z], .04); bolt(world, [x * 3.0, YR, z * 2.5], [x, 0, 0], .04);
    bolt(world, [x * 3.0, YR - .4, z * 2.9], [x, 0, 0], .04); bolt(world, [x * 2.9, YR - .4, z * 3.0], [0, 0, z], .04);
    bolt(world, [x * 3.031, .22, z * 2.86], [x, 0, 0]); bolt(world, [x * 2.86, .22, z * 3.031], [0, 0, z]);
  }
  // string guides, from the build photo: on each back post, just below the corner bracket, two small printed blocks are bolted
  // into the groove and the string runs up through them on its way to the top corner pulley
  world.mat(COL.red, .28, 8);
  for (const x of [-1, 1]) for (const y of [YR - .66, YR - .84]) { world.box(x * 2.665, y, -2.61, .27, .1, .12, .015); bolt(world, [x * 2.53, y, -2.61], [-x, 0, 0], .04); }
  const gFrame = world.done(); world = new Mesh();
  // base: 2x4 sides, plywood floor, chute in the front-left corner
  world.mat(COL.pine, .12, 1); const W = PIT + .19, BH = .95;
  world.box(0, -BH / 2, -W, 6, BH, .38).box(-W, -BH / 2, 0, .38, BH, 2 * PIT).box(W, -BH / 2, 0, .38, BH, 2 * PIT);
  world.box((CH.x + 3) / 2, -BH / 2, W, 3 - CH.x, BH, .38).box(-2.81, -BH / 2, W, .38, BH, .38).box((CH.x - PIT) / 2, -.87, W, CH.x + PIT, .16, .38);
  world.box((CH.x - PIT) / 2, -.34, CH.z - .05, PIT + CH.x, .88, .1).box(CH.x + .05, -.34, (CH.z + PIT) / 2 - .05, .1, .88, PIT - CH.z + .1);
  world.mat(COL.ply, .12, 2).box(0, FLOOR - .06, 0, 2 * PIT, .12, 2 * PIT);
  world.mat(COL.print, .35, 8);
  { const z0 = CH.z, z1 = 3.12, a = Math.atan2(ramp(3.05) - ramp(z0), 3.05 - z0), L = (z1 - z0) / Math.cos(a); world.at(M4.chain(M4.t((CH.x - PIT) / 2, (ramp(z0) + ramp(z1)) / 2 - .035, (z0 + z1) / 2), M4.rx(-a))).box(0, 0, 0, PIT + CH.x, .06, L).at(); }
  // prize cup
  { const n = 26, R = CUP.r, o = .05, y0 = CUP.y - .06, y1 = -.36; for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI, a1 = (k + 1) / n * Math.PI, P = (r, a, y) => [CUP.x + Math.cos(a) * r, y, 3.0 + Math.sin(a) * r]; const N = (a, s) => [Math.cos(a) * s, 0, Math.sin(a) * s];
      for (const [r, s] of [[R + o, 1], [R, -1]]) { const a = world.vert(P(r, a0, y0), N(a0, s)), b = world.vert(P(r, a1, y0), N(a1, s)), c = world.vert(P(r, a1, y1), N(a1, s)), d = world.vert(P(r, a0, y1), N(a0, s)); world.quad(a, b, c, d); }
      const u = [0, 1, 0], a = world.vert(P(R, a0, y1), u), b = world.vert(P(R, a1, y1), u), c = world.vert(P(R + o, a1, y1), u), d = world.vert(P(R + o, a0, y1), u); world.quad(a, b, c, d);
      const e = world.vert([CUP.x, CUP.y, 3], u), f = world.vert(P(R + o, a0, CUP.y), u), g = world.vert(P(R + o, a1, CUP.y), u); world.tri(e, f, g); } }
  // crank mounts and axles, front panel
  for (const s of [-1, 1]) { world.mat(COL.print, .35, 8).box(s * 2.81, .2, CZ, .3, .4, .62).box(s * 2.81, CY, CZ, .28, .36, .36, .08); world.mat(COL.steel, .8, 0).at(M4.chain(M4.t(s * 2.95, CY, CZ), M4.rz(Math.PI / 2))).cyl(.07, 1.0).at(); }
  world.mat("#2f6fd0", .35, 8).box(.15, -.47, 3.03, .2, .4, .05, .02).mat("#ffffff", .2, 0).box(.15, -.36, 3.056, .03, .08, .004, .001).box(.15, -.31, 3.056, .08, .02, .004, .001).mat(COL.print, .4, 8).box(1.85, -.47, 3.035, 1, .15, .07, .03).box(1.85, -.58, 3.14, .64, .26, .24, .03);
  world.mat("#3a7fd0", .35, 8).box(1.85, -.2, 3.025, 1, .3, .05, .02).mat("#ffffff", .2, 0).box(1.44, -.2, 3.052, .016, .17, .006, .002);
  const gWorld = world.done();

  // screws that hold each plexiglass panel to the frame: six per wall, four on the lid
  // top skirt, from the build photos: plywood boards stand on the top edge so the lid sits above the gantry and it can move freely.
  // Red brackets join the boards at the corners, the lid overhangs the boards a little, and a black handle sits in the middle of it.
  const LID = 6.83, SK = { lo: 6.0, hi: 6.8, t: .12 };
  const gSkirt = (() => { const m = new Mesh().mat(COL.ply, .12, 2), h = SK.hi - SK.lo, y = (SK.lo + SK.hi) / 2, e = 3.07 - SK.t / 2;
    for (const s of [-1, 1]) { m.box(s * e, y, 0, SK.t, h, 6.14, .01); m.box(0, y, s * e, 6.14 - 2 * SK.t, h, SK.t, .01); }
    m.mat(COL.red, .28, 8); for (const x of [-1, 1]) for (const z of [-1, 1]) { m.box(x * 2.82, SK.hi - .1, z * (e - .1), .38, .2, .1, .015).box(x * (e - .1), SK.hi - .1, z * 2.82, .1, .2, .38, .015); bolt(m, [x * 2.72, SK.hi - .1, z * (e - .155)], [0, 0, -z], .036); bolt(m, [x * (e - .155), SK.hi - .1, z * 2.72], [-x, 0, 0], .036); }
    return m.done(); })();
  const gHandle = new Mesh().mat("#141416", .55, 0).box(0, LID + .17, 0, .95, .045, .09, .02).box(-.43, LID + .1, 0, .08, .14, .09, .02).box(.43, LID + .1, 0, .08, .14, .09, .02).done();
  const paneBolts = [[0, 3.07, 2], [0, -3.07, 2], [3.07, 0, 0], [-3.07, 0, 0], [0, 6.07, 1]].map(([x, z, k], i) => { const m = new Mesh(); if (i === 4) { for (const a of [-2.88, 2.88]) for (const b of [-2.88, 2.88]) bolt(m, [a, LID + .03, b], [0, 1, 0], .042); } else for (const y of [.3, 3, 5.7]) for (const s of [-2.85, 2.85]) i < 2 ? bolt(m, [s, y, z], [0, 0, Math.sign(z)], .042) : bolt(m, [x, y, s], [Math.sign(x), 0, 0], .042); return m.done(); });

  // plexiglass: side panels and lid (lid is hidden in the string view)
  const pane = (x, y, z, sx, sy, sz, m) => { m.t = 0; m.box(x, y, z, sx, sy, sz, .004); m.t = 1; const e = .03; if (sy < .1) { for (const s of [-1, 1]) m.box(x + s * sx / 2, y, z, e, sy * 1.2, sz, .002).box(x, y, z + s * sz / 2, sx, sy * 1.2, e, .002); } else { const wide = sx > sz; m.box(x, y + sy / 2, z, wide ? sx : sx * 1.2, e, wide ? sz * 1.2 : sz, .002); for (const s of [-1, 1]) wide ? m.box(x + s * sx / 2, y, z, e, sy, sz * 1.2, .002) : m.box(x, y, z + s * sz / 2, sx * 1.2, sy, e, .002); } };
  const panes = [[0, 3, 3.04, 6.1, 6, .06], [0, 3, -3.04, 6.1, 6, .06], [3.04, 3, 0, .06, 6, 6.0], [-3.04, 3, 0, .06, 6, 6.0], [0, LID, 0, 6.34, .06, 6.34]].map(p => { const m = new Mesh(); pane(...p, m); return { m: m.done(), c: [p[0], p[1], p[2]] }; });

  // moving pieces
  // the 9V battery in its printed holster, inside the play area on the front wall, right behind the motor switch
  const BZ = 2.62;                                           // inner face of the front 2x4
  const gBattery = (() => { const m = new Mesh().mat(COL.print, .4, 8).box(.15, -.5, BZ - .02, .3, .36, .04, .01).box(.15, -.66, BZ - .08, .3, .04, .14, .01); for (const s of [-1, 1]) m.box(.15 + s * .13, -.5, BZ - .07, .04, .3, .1, .008); m.mat("#2b2b30", .45, 0).box(.15, -.45, BZ - .08, .2, .3, .1, .015).mat("#b87333", .75, 7).box(.15, -.32, BZ - .08, .2, .05, .1, .01); m.mat(COL.steel, .85, 0); for (const x of [.11, .19]) m.at(M4.t(x, -.28, BZ - .08)).cyl(.022, .04, 12).at(); m.mat("#111114", .5, 0).box(.15, -.25, BZ - .08, .16, .04, .07, .01); bolt(m, [.04, -.36, BZ - .04], [0, 0, -1], .036); bolt(m, [.26, -.36, BZ - .04], [0, 0, -1], .036); return m.done(); })();
  const gBridge = (() => { const m = new Mesh().mat(COL.black, .55, 0); m.at(M4.rz(Math.PI / 2)).rail(5.5).at(); for (const s of [-1, 1]) { m.mat(COL.print, .4, 8).box(s * 2.74, -.02, 0, .07, .36, .62, .03); m.mat(COL.steel, .8, 0); for (const z of [-.2, .2]) m.at(M4.chain(M4.t(s * 2.72, .0, z), M4.rz(Math.PI / 2))).cyl(.028, .18, 10).at(); for (const z of [-.2, .2]) m.at(M4.chain(M4.t(s * 2.79, .0, z), M4.rz(Math.PI / 2))).cyl(.045, .03, 6, .004).at(); bolt(m, [s * 2.62, -.155, -.15], [0, 1, 0]); bolt(m, [s * 2.62, -.155, .15], [0, 1, 0]); m.mat("#111114", .5, 0); for (const z of [-.2, .2]) m.at(M4.t(s * 2.9, .145, z)).cyl(.075, .06, 18).at(); m.mat(COL.red, .28, 8).box(s * 2.62, -.2, 0, .24, .09, .5, .02); } return m.done(); })();
  const gTrolley = (() => { const m = new Mesh().mat(COL.red, .28, 8).box(0, -.02, .16, .56, .5, .07, .03).box(0, -.34, 0, .56, .16, .42, .03); m.mat(COL.print, .4, 8).box(0, -.02, -.16, .56, .36, .05, .02); m.mat("#111114", .5, 0); for (const x of [-.18, .18]) for (const y of [-.145, .145]) m.at(M4.chain(M4.t(x, y, 0), M4.rx(Math.PI / 2))).cyl(.05, .2, 16).at(); m.mat("#c9a23f", .75, 7).at(M4.chain(M4.t(.18, -.5, 0), M4.rz(Math.PI / 2))).cyl(.1, .24, 22).at(); m.mat(COL.print, .4, 8).box(.18, -.45, 0, .1, .18, .24, .02).box(-.12, -.45, 0, .05, .18, .24, .02);
    // 300 RPM DC gear motor behind the drum: steel can, black end cap, solder tabs where the red and black wires start
    m.mat("#c3c7cd", .85, 0).at(M4.chain(M4.t(.24, -.5, 0), M4.rz(Math.PI / 2))).cyl(.09, .12, 22).at(); m.mat("#111114", .5, 0).at(M4.chain(M4.t(.32, -.5, 0), M4.rz(Math.PI / 2))).cyl(.075, .04, 20).at(); m.mat("#d9b45a", .8, 7).box(.345, -.45, .03, .012, .04, .02, .003).box(.345, -.55, -.03, .012, .04, .02, .003);
    // white wire connector on top of the motor plate, and the three M5 x 8 bolts holding the plate to the centre roller plate
    m.mat("#f2f2f2", .3, 0).box(.06, .25, .16, .14, .06, .08, .01); bolt(m, [-.18, .12, .196], [0, 0, 1]); bolt(m, [.18, .12, .196], [0, 0, 1]); bolt(m, [0, -.13, .196], [0, 0, 1]);
    return m.done(); })();
  const gDrum = new Mesh().mat(COL.red, .3, 8).lathe([[0, -.08], [.12, -.08], [.12, -.055], [.06, -.05], [.06, .05], [.12, .055], [.12, .08], [0, .08]], 26).mat("#ffffff", .2).box(.085, .083, 0, .04, .008, .02, .002).done();
  const gPulley = new Mesh().mat(COL.red, .3, 8).lathe([[0, -.045], [.125, -.045], [.125, -.03], [.09, -.008], [.09, .008], [.125, .03], [.125, .045], [0, .045]], 22).mat(COL.steel, .8).cyl(.035, .13, 12).mat("#f5e6d0", .2).box(.08, .048, 0, .05, .006, .022, .002).done();
  const gCrank = (() => { const m = new Mesh().mat(COL.print, .42, 8).torus(.56, .085, 52, 14); m.cyl(.15, .2, 26); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; m.at(M4.chain(M4.ry(a), M4.t(.33, 0, 0))).box(0, 0, 0, .42, .085, .09, .03); } m.at(M4.t(.5, -.34, 0)).mat(COL.steel, .8).cyl(.035, .6, 12); m.at(M4.t(.5, -.42, 0)).mat("#ffffff", .4).lathe([[0, -.28], [.07, -.28], [.095, -.22], [.085, 0], [.095, .2], [.07, .24], [0, .24]], 22); return m.at().done(); })();
  // crank pulley, as in the photo: a wide rounded waist the string wraps around, between two flanges
  const gSpool = (() => { const p = [[0, -.2], [.36, -.2], [.375, -.185], [.36, -.165], [.3, -.13], [RP + .01, -.09], [RP, -.06], [RP, .06], [RP + .01, .09], [.3, .13], [.36, .165], [.375, .185], [.36, .2], [0, .2]], m = new Mesh().mat(COL.print, .4, 8).lathe(p, 40); for (let k = 0; k < 20; k++) for (const s of [-1, 1]) m.at(M4.chain(M4.ry(k * Math.PI / 10), M4.t(.355, s * .192, 0))).box(0, 0, 0, .03, .018, .03, .006); return m.at().done(); })();
  // string tensioner, from the photos and the manual: a printed bracket on the inside of the base holding a short slotted track, with a clamp that slides in it
  const TZ = -.65, TX = 2.62, gTens = new Mesh().mat(COL.red, .28, 8).box(-.07, -.39, 0, .14, .78, .98, .04).box(-.17, -.39, 0, .22, .78, .44, .05).box(.13, .03, 0, .42, .07, .98, .03).mat("#111114", .6, 0).box(-.285, -.42, -.075, .04, .7, .07, .005).box(-.285, -.42, .075, .04, .7, .07, .005).mat("#d6b565", .8, 7).at(M4.t(-.145, -.36, -.37)).ball(.035, [.4, 1, 1], 10).at(M4.t(-.145, -.36, .37)).ball(.035, [.4, 1, 1], 10).at().done();
  const gClamp = new Mesh().mat(COL.red, .28, 8).box(0, 0, 0, .09, .13, .13, .02).mat("#111114", .7, 0).at(M4.chain(M4.t(-.06, 0, 0), M4.rz(Math.PI / 2))).cyl(.05, .05, 18).at().done();
  const gEye = new Mesh().mat(COL.steel, .85, 0).at(M4.rx(Math.PI / 2)).torus(.115, .025, 26, 10).mat("#2f7fd0", .3, 8).at(M4.rx(Math.PI / 2)).cyl(.1, .05, 22).at().done();
  const gSwitch = new Mesh().mat(COL.steel, .85).at(M4.t(0, 0, .12)).cyl(.03, .02).at(M4.chain(M4.rx(Math.PI / 2), M4.t(0, .12, 0))).cyl(.028, .24, 14).at().done();
  // air system: the LEGO hand pump and valve in their holster on the base, and the cylinder pinned between the shaft's collar and the claw's upper block
  const YEL = "#f2c318", PX = 1.65, PZ = 3.17, VX = 2.04, CYL = { y: .94, z: -.3, collar: 1.13 };
  const turnZ = (m, x, y, z, r, h, n = 18) => m.at(M4.chain(M4.t(x, y, z), M4.rx(Math.PI / 2))).cyl(r, h, n, .006).at(), turnX = (m, x, y, z, r, h, n = 14) => m.at(M4.chain(M4.t(x, y, z), M4.rz(Math.PI / 2))).cyl(r, h, n, .004).at();
  const gPumpBody = (() => { const m = new Mesh().mat(COL.print, .4, 8).at(M4.t(PX, -.42, PZ)).cyl(.1, .12).mat(YEL, .6, 0).at(M4.t(PX, -.34, PZ)).cyl(.078, .1).mat("#111114", .6, 0).at(M4.t(PX, -.24, PZ)).cyl(.082, .12).at(); m.mat(YEL, .6, 0); turnZ(m, PX, -.24, PZ + .08, .018, .02); turnZ(m, PX, -.62, PZ + .1, .035, .06); m.mat("#8e9299", .5, 0).box(VX, -.42, PZ, .24, .13, .15, .015); turnZ(m, VX - .06, -.52, PZ + .1, .028, .07); turnZ(m, VX + .06, -.52, PZ + .1, .028, .07); return m.done(); })();
  const gPumpRod = new Mesh().mat("#111114", .6, 0).at(M4.t(PX, -.03, PZ)).cyl(.04, .36).at(M4.t(PX, .16, PZ)).cyl(.088, .12).at().done();
  const gLever = new Mesh().mat("#111114", .5, 0).box(0, .09, 0, .045, .2, .05, .01).box(0, .22, 0, .075, .2, .12, .02).done();
  // cylinder body: origin at its top pin, hanging down; the two air ports point sideways
  const gCyl = (() => { const m = new Mesh().mat(YEL, .65, 0).box(0, 0, 0, .15, .085, .165, .015).at(M4.t(0, -.165, 0)).cyl(.08, .33, 30).mat("#111114", .65, 0).at(M4.t(0, -.375, 0)).cyl(.083, .09, 30).at(); m.mat(YEL, .6, 0); turnX(m, -.105, 0, 0, .026, .08); turnX(m, -.105, -.375, 0, .026, .08); m.mat("#2767c4", .5, 0); turnZ(m, 0, 0, .1, .032, .1); turnZ(m, 0, 0, -.085, .03, .012); return m.done(); })();
  // rod, its eye and the axle with grey bushes that pins it to the block: origin at the axle
  const gCylRod = (() => { const m = new Mesh().mat(COL.steel, .85, 0).at(M4.t(0, .2, 0)).cyl(.026, .38, 16).at(); m.mat("#111114", .6, 0).box(0, .03, 0, .06, .07, .07, .012); turnZ(m, 0, 0, 0, .044, .075); turnZ(m, 0, 0, .04, .022, .26); m.mat("#a3a7ad", .5, 0); turnZ(m, 0, 0, .066, .046, .05); turnZ(m, 0, 0, -.064, .046, .05); return m.done(); })();
  const gTie = new Mesh().mat(COL.steel, .85, 0).at(M4.rx(Math.PI / 2)).torus(.1, .02, 26, 10).at().done();
  const gPin = new Mesh().mat("#3b3b41", .6).at(M4.rx(Math.PI / 2)).cyl(.029, .2, 14).at().done();
  const gBand = new Mesh().mat("#f0c419", .25).at(M4.rz(Math.PI / 2)).cyl(.014, 1, 8, .001).at().done();

  // prizes
  const PH = (1 + Math.sqrt(5)) / 2, ico = []; for (const a of [-1, 1]) for (const b of [-PH, PH]) ico.push([0, a, b], [a, b, 0], [b, 0, a]); const icoN = ico.map(norm), faces = [];
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) if ([[a, b], [b, c], [a, c]].every(([p, q]) => Math.abs(len(sub(ico[p], ico[q])) - 2) < .01)) faces.push([a, b, c]);
  const hexa = faces.map(f => norm(add(add(icoN[f[0]], icoN[f[1]]), icoN[f[2]])));
  // soccer ball panels (12 black, 20 white) baked into one small picture
  const ballTex = gl.createTexture(); { const w = 512, h = 256, px = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const th = (y + .5) / h * Math.PI, ph = ((x + .5) / w - .5) * 2 * Math.PI, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; let a = -1, b = -1, pent = false; icoN.forEach(q => { const k = dot(d, q) - .012; if (k > a) { b = a; a = k; pent = true; } else if (k > b) b = k; }); hexa.forEach(q => { const k = dot(d, q); if (k > a) { b = a; a = k; pent = false; } else if (k > b) b = k; }); px[y * w + x] = lerp(40, pent ? 6 : 212, clamp((a - b - .004) / .008, 0, 1)); } gl.bindTexture(gl.TEXTURE_2D, ballTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, px); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([p, v]) => gl.texParameteri(gl.TEXTURE_2D, p, v)); }
  const gSoccer = new Mesh().mat("#ffffff", .35, 4).ball(1).done(), gTennis = new Mesh().mat("#c9dd2c", .05, 5).ball(1).done();
  const gDie = (() => { const m = new Mesh().mat("#e2ac45", .7, 7); faces.forEach((f, k) => { let [a, b, c] = f.map(q => mul(icoN[q], 1.1)), n = hexa[k]; if (dot(cross(sub(b, a), sub(c, a)), n) < 0) [b, c] = [c, b]; const q = p => add(mul(sub(p, mul(n, dot(p, n))), .93), mul(n, dot(p, n))); m.tri(m.vert(q(a), n), m.vert(q(b), n), m.vert(q(c), n)); m.tri(m.vert(a, mul(a, 1)), m.vert(b, b), m.vert(c, c)); }); return m.done(); })();
  const bear = (body, muz) => { const m = new Mesh().mat(body, .03, 6).ball(.97, [1, .95, .95], 24); for (const s of [-1, 1]) { m.mat(body, .03, 6).at(M4.t(s * .62, .72, 0)).ball(.33, [1, 1, .6], 14).mat(muz, .03, 6).at(M4.t(s * .62, .72, .13)).ball(.2, [1, 1, .6], 12); m.mat("#0b0b0d", .9).at(M4.t(s * .33, .2, .85)).ball(.1, [1, 1, .7], 12); } m.mat(muz, .03, 6).at(M4.t(0, -.2, .74)).ball(.38, [1, .78, .72], 16).mat("#0b0b0d", .8).at(M4.t(0, -.07, 1.02)).ball(.11, [1.3, .9, .7], 12); return m.at().done(); };
  const gBears = [bear("#a8693a", "#e9cfa4"), bear("#e9dcc3", "#c9a77b"), bear("#5f86b8", "#dfe8f2")];
  // the 25-point test from the report: a 5 by 5 grid, 10 cm apart, drawn on the base
  const GRID = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) GRID.push([(j % 2 ? 4 - i : i) - 2, 2 - j]);
  const gLines = (() => { const m = new Mesh().mat("#4a3413", .2, 0); for (let k = -2; k <= 2; k++) m.box(k, .012, 0, .022, .012, 4.02, .002).box(0, .012, k, 4.02, .012, .022, .002); return m.done(); })();
  const gDot = new Mesh().mat("#5b4420", .2, 0).at(M4.t(0, .02, 0)).cyl(.085, .022, 24, .004).at().done(), gDotOn = new Mesh().mat("#e07f00", .9, 0).at(M4.t(0, .035, 0)).cyl(.17, .05, 30, .012).at().done();
  let test = null;
  const KIND = { soccer: [gSoccer, .25], tennis: [gTennis, .235], die: [gDie, .235], bear0: [gBears[0], .245], bear1: [gBears[1], .24], bear2: [gBears[2], .245] };

  /* ---------- the team's claw parts ---------- */
  let claw = null;
  const PART = { tube: 0, plate: 1, block: 2, rod: 3, arm: 4, collar: 5 };
  clawMesh(root.dataset.base || "../assets/").then(b => {
    const d = new DataView(b); let o = 4; const out = [], C = [["#2b2b30", .5], ["#232327", .35], ["#232327", .35], ["#2a2a2f", .35], ["#202024", .32], ["#33333a", .4]];
    for (let k = 0; k < d.getUint32(0, true); k++) {
      const nv = d.getUint32(o, true), ni = d.getUint32(o + 4, true); o += 8; const p = new Int16Array(b, o, nv * 4); o += nv * 8; const n = new Int8Array(b, o, nv * 4); o += nv * 4; const ix = new Uint16Array(b, o, ni); o += ni * 2 + (ni % 2 ? 2 : 0);
      const c = hex(C[k][0]), v = new Float32Array(nv * 11); for (let q = 0; q < nv; q++) v.set([p[q * 4] / 16000, p[q * 4 + 1] / 16000, p[q * 4 + 2] / 16000, n[q * 4] / 127, n[q * 4 + 1] / 127, n[q * 4 + 2] / 127, ...c, C[k][1], 8], q * 11);
      const m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; upload(m, v, new Uint32Array(ix)); out.push(m);
    }
    claw = out; root.classList.add("claw-in");
  }).catch(() => { if (!parts) no3d(root, "file"); });

  // linkage, measured from the parts: pivots on the block, plate and rod, and the arm's two holes
  const LK = { ux: .2664, px: .1543, rod: .3662, arm: .5379, a0: Math.atan2(.1172, .525), open: rad(15.4), shut: rad(-1.2), top: 1.40 };
  function linkage(phi) { const a = LK.a0 + phi, hx = LK.ux + LK.arm * Math.sin(a), dx = Math.min(hx - LK.px, LK.rod - 1e-4), dy = -Math.sqrt(LK.rod ** 2 - dx ** 2), h = LK.arm * Math.cos(a) + dy; return { h, hx, hy: dy }; }       // h: block pivots above the plate pins. The elbows sit below the plate, so pushing the block down closes the claw
  const armPt = (phi, h, inn, down) => [-LK.ux + inn * Math.cos(phi) - down * Math.sin(phi), h - down * Math.cos(phi) - inn * Math.sin(phi)];

  /* ---------- state ---------- */
  const LIM = { x: 2.0, y: 2.1 }, S = { A: 0, B: 0, vA: 0, vB: 0, x: 0, z: 0, px: 0, pz: 0, pvx: 0, pvz: 0, ax: 0, az: 0, wx: 0, wz: 0, rope: .25, slack: 0, P: 0, valve: 0, phi: LK.open, winch: 0, drum: 0, pump: 0, sw: 0, won: 0, O: [0, 0, 0], prev: [0, 0, 0], R: M4.id(), L: linkage(LK.open) };
  const WY = YR - .5, ROPE0 = .25;
  const pos = (A, B) => [(A + B) / 2, (A - B) / 2];        // the report's equations of motion
  const fits = (A, B) => { const [x, y] = pos(A, B); if (Math.abs(x) > LIM.x + 1e-6 || Math.abs(y) > LIM.y + 1e-6) return false; return !(tipY() < .16 && x < -.8 && -y > 1.1 && !(S.x < -.8 && S.z > 1.1)); };
  const tipY = () => S.O[1] + armPt(S.phi, S.L.h, .24, 1.074)[1];
  function turn(dA, dB) { const t = (a, b) => { if (fits(S.A + a, S.B + b)) { S.A += a; S.B += b; return true; } return false; }; return t(dA, dB) || (dA && t(dA, 0)) || (dB && t(0, dB)) || false; }

  /* ---------- prizes: small position-based solver ---------- */
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const prizes = [];
  function spawn(p) { do { p.p = [lerp(-2.2, 2.2, rnd()), 0, lerp(-2.2, 2.2, rnd())]; } while (p.p[0] < CH.x + .5 && p.p[2] > CH.z - .5); p.p[1] = .2 + rnd() * 1.2; p.v = [0, 0, 0]; p.q = norm4([rnd() - .5, rnd() - .5, rnd() - .5, rnd()]); p.w = [0, 0, 0]; p.won = 0; p.held = 0; }
  const norm4 = q => { const l = Math.hypot(...q); return q.map(v => v / l); };
  (parts ? [] : ["soccer", "bear0", "tennis", "die", "bear1", "soccer", "bear2", "tennis", "die", "bear0", "soccer", "bear1", "tennis", "bear2", "die"]).forEach(k => { const p = { k, r: KIND[k][1], g: KIND[k][0], m: .08 + rnd() * .07 }; prizes.push(p); spawn(p); });      // 80-150 g, as tested
  const boxes = [[TX - .3, -.8, TZ - .5, TX, .06, TZ + .5], [-TX, -.8, TZ - .5, .3 - TX, .06, TZ + .5], [-3.2, -1, -3.2, 3.2, 6, -PIT], [-3.2, -1, -3.2, -PIT, 6, 3], [PIT, -1, -3.2, 3.2, 6, 3.2], [CH.x, -1, PIT, 3.2, 6, 3.2], [-PIT, -1, CH.z - .1, CH.x + .1, .1, CH.z], [CH.x, -1, CH.z - .1, CH.x + .1, .1, PIT], [-3.2, -.02, 2.96, CH.x, 6, 3.1], [-.02, -.8, PIT - .16, .32, -.2, PIT]];   // last: the battery holster
  const SUB = 4, H = 1 / 240, G = 98.1;
  function contact(p, n, d, mu, rel) {                       // push out along n by d, then friction against a surface that moved by rel
    p.p[0] += n[0] * d; p.p[1] += n[1] * d; p.p[2] += n[2] * d; const m = [p.p[0] - p.o[0] - rel[0], p.p[1] - p.o[1] - rel[1], p.p[2] - p.o[2] - rel[2]], k = dot(m, n), t = [m[0] - n[0] * k, m[1] - n[1] * k, m[2] - n[2] * k], l = len(t);
    if (l > 1e-9) { const f = Math.min(1, mu / l); p.p[0] -= t[0] * f; p.p[1] -= t[1] * f; p.p[2] -= t[2] * f; } p.n = n;
  }
  const Z3 = [0, 0, 0];
  function solve() {
    // carriage follows the strings; the claw hangs as a pendulum
    const [tx, ty] = pos(S.A, S.B), nx = S.x + (tx - S.x) * .16, nz = S.z + (-ty - S.z) * .16, vx = (nx - S.x) / H, vz = (nz - S.z) / H, acx = (vx - S.pvx) / H, acz = (vz - S.pvz) / H; S.x = nx; S.z = nz; S.pvx = vx; S.pvz = vz;
    const Lp = S.rope + LK.top; S.wx += (-G / Lp * S.ax - acx / Lp - 1.5 * S.wx) * H; S.wz += (-G / Lp * S.az - acz / Lp - 1.5 * S.wz) * H; S.ax = clamp(S.ax + S.wx * H, -.4, .4); S.az = clamp(S.az + S.wz * H, -.4, .4);
    if (S.slack > .02) { S.wx *= .97; S.wz *= .97; S.ax *= .995; S.az *= .995; }
    // winch: 4.1 s down, 4.3 s up over the full drop
    const full = 3.65; if (S.winch) { const r = S.rope + S.winch * (S.winch > 0 ? full / 4.1 : full / 4.3) * H; if (!(S.winch > 0 && S.slack > .12)) { S.drum += (r - S.rope) / .06; S.rope = clamp(r, ROPE0, ROPE0 + full + .35); } }
    // air closes the claw, the rubber band opens it
    if (!S.valve) S.P = Math.max(0, S.P - 14 * H); const want = lerp(LK.open, LK.shut, clamp(S.P / 3, 0, 1)); S.phi += clamp(want - S.phi, S.jam ? 0 : -rad(34) * H, rad(110) * H); S.jam = 0; S.L = linkage(S.phi);
    S.prev = S.O; S.R = M4.chain(M4.rx(-S.az), M4.rz(S.ax)); const dir = tv(S.R, [0, -1, 0]), O = [S.x + dir[0] * Lp, WY + dir[1] * Lp, S.z + dir[2] * Lp];
    // resting on the floor, the chute wall or a prize leaves the string slack
    let sup = FLOOR - armPt(S.phi, S.L.h, .24, 1.074)[1] + .03; if (O[0] < -.8 && O[2] > 1.1) sup = Math.max(sup, .16 - armPt(S.phi, S.L.h, .24, 1.074)[1]);
    for (const p of prizes) { const d = Math.hypot(p.p[0] - O[0], p.p[2] - O[2]); if (d < p.r + .1 && p.p[1] < (p.in || p.held ? FLOOR + p.r + .05 : .4)) sup = Math.max(sup, p.p[1] + Math.sqrt(Math.max(0, p.r ** 2 - Math.max(0, d - .12) ** 2)) + .1); }
    S.slack = clamp(sup - O[1], 0, .9); if (S.slack) O[1] = Math.min(sup, S.prev[1] + .03); S.O = O; const rel = sub(O, S.prev);

    for (const p of prizes) { p.o = p.p.slice(); p.v[1] -= G * H; for (let k = 0; k < 3; k++) { p.v[k] *= .9992; p.p[k] += p.v[k] * H; } p.n = null; p.l = p.rr = 0; p.in = 0; }
    const pts = [armPt(S.phi, S.L.h, -.1172, .525), armPt(S.phi, S.L.h, .10, .86), armPt(S.phi, S.L.h, .235, 1.06)];
    const RT = S.R;
    for (let it = 0; it < 3; it++) {
      for (let a = 0; a < prizes.length; a++) for (let b = a + 1; b < prizes.length; b++) { const p = prizes[a], q = prizes[b], d = sub(p.p, q.p), s = p.r + q.r; if (Math.abs(d[0]) > s || Math.abs(d[1]) > s || Math.abs(d[2]) > s) continue; const l = len(d); if (l < s && l > 1e-6) { const n = mul(d, 1 / l), e = s - l, wp = q.m / (p.m + q.m); contact(p, n, e * wp, e * .25, sub(q.p, q.o)); contact(q, mul(n, -1), e * (1 - wp), e * .25, sub(p.p, p.o)); } }
      for (const p of prizes) {
        // the claw's fingers (both arms, as rounded plates)
        const r0 = sub(p.p, O), c = [RT[0] * r0[0] + RT[1] * r0[1] + RT[2] * r0[2], RT[4] * r0[0] + RT[5] * r0[1] + RT[6] * r0[2], RT[8] * r0[0] + RT[9] * r0[1] + RT[10] * r0[2]];
        if (Math.abs(c[0]) < 1.3 && Math.abs(c[2]) < .8 && c[1] > -1.2 && c[1] < 1.2) for (const s of [1, -1]) for (let k = 0; k < 2; k++) {
          const A0 = pts[k], B0 = pts[k + 1], ax = A0[0] * s, bx = B0[0] * s, ex = bx - ax, ey = B0[1] - A0[1], t = clamp(((c[0] - ax) * ex + (c[1] - A0[1]) * ey) / (ex * ex + ey * ey), 0, 1), hw = k ? .2 : .08, zc = clamp(c[2], -hw, hw), d = [c[0] - ax - ex * t, c[1] - A0[1] - ey * t, c[2] - zc], l = len(d), e = p.r + .042 - l;
          if (e > 0 && l > 1e-6) { s > 0 ? p.l = 1 : p.rr = 1; const grip = p.l && p.rr ? 62 * S.P * (.1 / p.m) * H * H : 0; contact(p, norm(tv(RT, d)), e * .8, e * .6 + grip, rel); if (p.l && p.rr && S.valve) { S.jam = 1; if (it === 2 && e > .006) S.phi = Math.min(LK.open, S.phi + Math.min(e * .2, .006)); } }
        }
        // the curved tines cup whatever they touch, so it can't roll out sideways easily
        if (S.valve && (p.l || p.rr) && it === 2 && Math.abs(c[2]) < .34) { const zx = [RT[8], RT[9], RT[10]], mv = dot(sub(sub(p.p, p.o), rel), zx), k = clamp(-c[2] * .03 - mv * .85, -.012, .012); p.p = add(p.p, mul(zx, k)); }
        // the lower plate and shaft end sit above whatever is between the arms
        if (Math.abs(c[0]) < .5 && Math.abs(c[2]) < .4 && c[1] < .05 && c[1] > -.7) { p.in = 1; const qx = clamp(c[0], -.17, .17), qz = clamp(c[2], -.06, .06), d = [c[0] - qx, c[1] + .02, c[2] - qz], l = len(d), e = p.r + .07 - l; if (e > 0 && l > 1e-6) contact(p, norm(tv(RT, d)), e * .8, e * .4, rel); }
        // floor, ramp, cup, walls
        const chute = p.p[0] < CH.x && p.p[2] > CH.z, cup = p.p[2] > 3.02 && p.p[0] < CH.x + .3, fl = cup ? CUP.y : chute ? ramp(p.p[2]) : FLOOR;
        if (p.p[1] < fl + p.r) { const nn = chute && !cup ? norm([0, 1, (.44 / 1.55)]) : [0, 1, 0]; contact(p, nn, (fl + p.r - p.p[1]) * nn[1], (fl + p.r - p.p[1]) * (chute ? .05 : .5), Z3); }
        if (cup) { const d = [p.p[0] - CUP.x, 0, p.p[2] - 3], l = len(d), e = l - (CUP.r - p.r); if (e > 0 && p.p[1] < .2) contact(p, mul(d, -1 / l), e, e * .3, Z3); }
        for (let k = 0; k < boxes.length; k++) { const b = boxes[k]; if (k === 1 && cup) continue; const q = [clamp(p.p[0], b[0], b[3]), clamp(p.p[1], b[1], b[4]), clamp(p.p[2], b[2], b[5])], d = sub(p.p, q), l = len(d); if (l < p.r && l > 1e-6) contact(p, mul(d, 1 / l), p.r - l, (p.r - l) * .3, Z3); }
        if (p.p[0] < -PIT + p.r && !cup) p.p[0] = -PIT + p.r; if (p.p[0] > PIT - p.r) p.p[0] = PIT - p.r; if (p.p[2] < -PIT + p.r) p.p[2] = -PIT + p.r;
      }
    }
    for (const p of prizes) {
      p.v = mul(sub(p.p, p.o), 1 / H); const sp = len(p.v); if (sp > 60) p.v = mul(p.v, 60 / sp); p.held = p.l && p.rr && S.P > 1;
      // too little air: the prize's weight pushes the arms back open (light ones need 3 pumps, heavy ones 4)
      if (p.l && p.rr && p.p[1] > FLOOR + p.r + .12 && S.P < 2 + p.m * 10) S.phi = Math.min(LK.open, S.phi + rad(60) * H);
      if (p.n && !p.held) { const w = mul(cross(p.n, p.v), 1 / p.r); p.w = p.w.map((q, k) => lerp(q, w[k], .12)); } else if (p.held) p.w = mul(p.w, .9);
      const q = p.q, w = p.w, h2 = H / 2; if (len(w) > .02) p.q = norm4([q[0] + h2 * (w[0] * q[3] + w[1] * q[2] - w[2] * q[1]), q[1] + h2 * (w[1] * q[3] + w[2] * q[0] - w[0] * q[2]), q[2] + h2 * (w[2] * q[3] + w[0] * q[1] - w[1] * q[0]), q[3] - h2 * (w[0] * q[0] + w[1] * q[1] + w[2] * q[2])]);
      if (!p.won && p.p[2] > 3.05 && p.p[1] < .1) { p.won = performance.now(); S.won++; celebrate(); } else if (p.won && performance.now() - p.won > 3500) spawn(p);
      if (p.p[1] < -3 || !isFinite(p.p[0])) spawn(p);
    }
  }

  /* ---------- strings ---------- */
  function fillet(P, rs) {                                   // round the corners of a path; returns points and pulley centres
    const out = [P[0]], cen = [];
    for (let k = 1; k < P.length - 1; k++) {
      const a = norm(sub(P[k - 1], P[k])), b = norm(sub(P[k + 1], P[k])), th = Math.acos(clamp(dot(a, b), -1, 1)), r = rs[k], d = Math.min(r / Math.tan(th / 2), len(sub(P[k - 1], P[k])) * .5, len(sub(P[k + 1], P[k])) * .5), rr = d * Math.tan(th / 2), bis = norm(add(a, b)), c = add(P[k], mul(bis, rr / Math.sin(th / 2))), s = sub(add(P[k], mul(a, d)), c), e = sub(add(P[k], mul(b, d)), c), om = Math.acos(clamp(dot(s, e) / (rr * rr), -1, 1)), n = Math.max(3, Math.ceil(om / .26)); cen.push(c);
      for (let j = 0; j <= n; j++) { const t = j / n, u = Math.sin((1 - t) * om) / Math.sin(om), w = Math.sin(t * om) / Math.sin(om); out.push(add(c, add(mul(s, u), mul(e, w)))); }
    }
    out.push(P[P.length - 1]); return { out, cen };
  }
  function tube(m, P, r, col, s0, type, gloss) {
    const n = 7, v = new Float32Array(P.length * n * 11), ix = new Uint32Array((P.length - 1) * n * 6); let N = null, s = s0, q = 0, w = 0;
    for (let k = 0; k < P.length; k++) {
      const T = norm(sub(P[Math.min(k + 1, P.length - 1)], P[Math.max(k - 1, 0)])); if (!N) N = norm(cross(T, Math.abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); N = norm(sub(N, mul(T, dot(N, T)))); const Bn = cross(T, N); if (k) s += len(sub(P[k], P[k - 1]));
      for (let j = 0; j < n; j++) { const a = j / n * 2 * Math.PI, d = add(mul(N, Math.cos(a)), mul(Bn, Math.sin(a))); v[q++] = P[k][0] + d[0] * r; v[q++] = P[k][1] + d[1] * r; v[q++] = P[k][2] + d[2] * r; v[q++] = d[0]; v[q++] = d[1]; v[q++] = d[2]; v[q++] = col[0]; v[q++] = col[1]; v[q++] = col[2]; v[q++] = type === 3 ? s : gloss; v[q++] = type; if (k) { const a0 = (k - 1) * n + j, a1 = (k - 1) * n + (j + 1) % n; ix[w++] = a0; ix[w++] = a1; ix[w++] = a1 + n; ix[w++] = a0; ix[w++] = a1 + n; ix[w++] = a0 + n; } }
    }
    upload(m, v, ix, true);
  }
  let clampY = -.24;                                         // height of the tensioner clamps
  const EX = { f: 0, g: 0, l: 0, w: 0, c: 0, t: 0 };                // how far each section is pulled out (all 0 in the game)
  const dynMesh = () => ({ vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0 });
  const gStr = { A: dynMesh(), B: dynMesh(), rope: dynMesh(), air: dynMesh(), link: dynMesh(), spring: dynMesh(), red: dynMesh(), blk: dynMesh(), bR: dynMesh(), bB: dynMesh() };
  const curve = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t; return add(add(mul(a, u * u * u), mul(b, 3 * u * u * t)), add(mul(c, 3 * u * t * t), mul(d, t * t * t))); });
  const HOSE = hex("#d8e6ea"), PRESS = hex("#f0b429");
  tube(gStr.link, curve([PX, -.62, PZ + .12], [PX, -.95, PZ + .34], [VX - .06, -.95, PZ + .34], [VX - .06, -.52, PZ + .12], 20), .03, HOSE, 0, 0, .8);
  tube(gStr.spring, Array.from({ length: 97 }, (_, k) => [.062 * Math.cos(k * .46), k / 96, .062 * Math.sin(k * .46)]), .009, hex(COL.steel), 0, 0, .8);
  // short leads from the battery clip to the motor switch
  // short leads from the battery clip up and through the wall to the back of the switch
  for (const [m, c, o] of [[gStr.bR, "#d23a2a", -.02], [gStr.bB, "#1b1b1e", .02]]) tube(m, curve([.15 + o, -.23, BZ - .08], [.15 + o, -.12, BZ - .1], [.15 + o, -.18, BZ - .01], [.15 + o, -.3, BZ + .02], 14), .011, hex(c), 0, 0, .4);
  const gTies = (() => { const m = new Mesh().mat("#f4f1ea", .3, 0); for (const y of [1.2, 2.6, 4.0]) m.at(M4.t(-2.86, y, 2.86)).torus(.14, .012, 24, 6); return m.at().done(); })();
  const AIR = new Set([gPumpBody, gPumpRod, gLever, gStr.link, gStr.spring, gTie]);          // light up with the claw when it is picked
  // one closed run per crank: carriage, gantry pulley, front corner, crank, tensioner clamp, eyelet at the foot of the back post, back corner, far back corner, gantry pulley, carriage
  // The string doesn't just touch the crank pulley: it comes down the front, wraps a full turn and a bit more around the groove
  // (friction on those wraps is what lets the crank drive it), then leaves toward the tensioner. The wraps step sideways across the groove.
  const WRAP = { in: 0, out: -1.08 - 2 * Math.PI };
  function route(side, x, z) {
    const s = side, y = YS + EX.g - (s > 0 ? .07 : 0), cx = s * EX.c * .5, xi = 2.62, xc = s * (2.68 + EX.c * .5), rw = RP + .017, on = f => [xc + s * (.09 * (WRAP.in - f) / (WRAP.in - WRAP.out) - .045), CY + rw * Math.sin(f), CZ + rw * Math.cos(f)];
    const A = fillet([[x + s * .28, y, z + .15], [s * xi, y, z + .15], [s * xi, y, 2.5], on(WRAP.in)], [0, .09, .09, 0]);
    const H = []; for (let k = 1; k < 48; k++) H.push(on(WRAP.in + (WRAP.out - WRAP.in) * k / 48));
    const B = fillet([on(WRAP.out), [s * (TX - .35 - EX.t), clampY + .1, TZ + .56], [s * (TX - .35 - EX.t), clampY, TZ], [s * (TX - .35 - EX.t), clampY + .1, TZ - .56], [s * 2.6, .2 + EX.f, -2.6], [s * 2.6, y, -2.62], [-s * xi, y, -2.5], [-s * xi, y, z - .15], [x - s * .28, y, z - .15]], [0, .04, .04, .04, .05, .09, .09, .09, 0]);
    return { out: [...A.out, ...H, ...B.out], cen: [...A.cen, [xc, CY, CZ], ...B.cen] };   // same pulley order as before: 2 top, crank, 3 tensioner, eyelet, 3 more
  }

  /* ---------- drawing ---------- */
  const sh = { t: gl.createTexture(), f: gl.createFramebuffer(), n: 2048 };
  gl.bindTexture(gl.TEXTURE_2D, sh.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, sh.n, sh.n);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
  gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sh.t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const SUN = norm([.42, 1, .5]), LM = M4.mul(M4.ortho(7.2, 1, 26), M4.look(add(mul(SUN, 13), [0, 2, 0]), [0, 2, 0], [0, 0, -1]));
  const gGround = (() => { const m = new Mesh().mat("#ffffff"); const a = m.vert([-14, -.96, -14], [0, 1, 0]), b = m.vert([14, -.96, -14], [0, 1, 0]), c = m.vert([14, -.96, 14], [0, 1, 0]), d = m.vert([-14, -.96, 14], [0, 1, 0]); m.quad(a, d, c, b); return m.done(); })();
  const VIEW = { machine: { yaw: -.46, pitch: .3, d: 1.1, t: [0, 2.05, 0] }, strings: { yaw: 0, pitch: 1.3, d: .96, t: [0, 4.2, .25] }, claw: { yaw: -.2, pitch: .2, d: .56, t: null } };
  const cam = { yaw: -.75, pitch: .36, d: 1.12, t: [0, 2.35, 0], goal: { ...VIEW.machine }, view: "machine", eye: [0, 0, 0] };
  let vp = M4.id(), list = [], quality = 1, grp = "", sel = "";
  const put = (m, M, tint, phase) => list.push([m, M || M4.id(), tint, phase || 0, grp]);
  const tints = { a: hex("#ff6a4a"), b: hex("#4aa5ff") };
  function scene() {
    list = []; const { x, z, O, R, phi } = S, L = S.L, I = M4.id(); grp = "base"; put(gWorld, I); grp = "frame"; put(gFrame, M4.t(0, EX.f, 0)); grp = "gantry";
    put(gBridge, M4.t(0, YR + EX.g, z)); put(gTrolley, M4.t(x, YR + EX.g, z)); put(gDrum, M4.chain(M4.t(x + .02, WY + .02 + EX.g, z), M4.rz(Math.PI / 2), M4.ry(S.drum)));
    // cranks turn with their string: one turn pulls 157 mm
    grp = "cranks"; for (const [s, v, k] of [[-1, S.A, "a"], [1, S.B, "b"]]) { const th = v / RP * -1; const ax = M4.chain(M4.t(s * (3.42 + EX.c), CY, CZ), M4.rz(s > 0 ? Math.PI / 2 : -Math.PI / 2)); put(gCrank, M4.chain(ax, M4.ry(th)), k); put(gSpool, M4.chain(M4.t(s * (2.68 + EX.c * .5), CY, CZ), M4.rz(s > 0 ? Math.PI / 2 : -Math.PI / 2), M4.ry(th))); }
    grp = "base"; put(gSwitch, M4.chain(M4.t(.15, -.47, 3.06), M4.rx(S.sw * .45))); put(gPumpBody, I); put(gPumpRod, M4.t(0, -S.pump * .15, 0)); put(gStr.spring, M4.chain(M4.t(PX, -.18, PZ), M4.s(1, .28 - S.pump * .15, 1))); put(gStr.link, I); put(gLever, M4.chain(M4.t(VX, -.38, PZ), M4.rz(lerp(.42, -.42, S.valveA || 0))));
    // strings
    grp = "cranks";
    for (const [s, v, k] of [[-1, S.A, "A"], [1, S.B, "B"]]) { const { out, cen } = route(s, x, z); let c = 0, best = 1e9, acc = 0; for (let j = 0; j < out.length; j++) { if (j) acc += len(sub(out[j], out[j - 1])); const d = len(sub(out[j], [s * (2.62 + EX.c * .5), CY, CZ])); if (d < best) { best = d; c = acc; } } const go = s < 0 ? v : -v; tube(gStr[k], out, .016, hex(COL[k.toLowerCase()]), -c + 200, 3, 0); put(gStr[k], I, null, go);
      cen.forEach((p, j) => { if (j > 1 && j < 6) return; if (j === 6) { put(gEye, M4.t(s * 2.6, .2 + EX.f, -2.6)); return; } put(gPulley, M4.chain(M4.t(...p), j === 7 ? M4.rx(Math.PI / 2) : j === 1 ? M4.rz(Math.PI / 2) : I, M4.ry((v / .09) * (j % 2 ? 1 : -1)))); }); }
    grp = "tension"; for (const s of [-1, 1]) { const F = s > 0 ? I : M4.ry(Math.PI); put(gTens, M4.mul(M4.t(s * (TX - EX.t), 0, TZ), F)); put(gClamp, M4.mul(M4.t(s * (TX - .33 - EX.t), clampY, TZ), F)); }
    // winch string, claw, air line
    grp = "claw"; const top = add(O, tv(R, [0, LK.top, 0])), W0 = [x, WY - .04 + EX.g, z], sag = Math.min(.25, S.slack), mid = add(mul(add(top, W0), .5), [sag * .7, 0, sag * .4]); const rp = []; for (let k = 0; k <= 10; k++) { const t = k / 10; rp.push(add(add(mul(W0, (1 - t) * (1 - t)), mul(mid, 2 * t * (1 - t))), mul(top, t * t))); } tube(gStr.rope, rp, .02, hex("#f3efe6"), 0, 0, .1); put(gStr.rope, I);
    // air hose: cylinder, tied to the motor mount, eyelet on the front right post, down through the base and out to the valve
    const C = M4.mul(M4.t(...O), R), K = M4.mul(C, M4.ry(Math.PI)), pA = tp(K, [-.14, CYL.y, CYL.z]), dA = tv(K, [-1, 0, 0]), pT = [x + .36, YR - .34 + EX.g, z + .16], loose = clamp(1 - (pT[1] - pA[1]) / 4.2, 0, 1), pE = [2.62, 5.05 + EX.f, 2.62], gap = len(sub(pE, pT)), dip = clamp(.25 + .24 * (6.4 - gap), .25, 1.3);
    const ap = curve(pA, add(pA, add(mul(dA, .35 + loose * .45), [0, -loose * .9, 0])), add(pT, [.2 + loose * .3, -.5 - loose * .5, .1]), pT, 26); ap.push(...curve(pT, add(pT, [.12, .22, .04]), add(lerp3(pT, pE, .6), [0, -dip, 0]), pE, 24).slice(1)); ap.push(...fillet([pE, [2.62, .2, 2.6], [2.5, -.7, 2.6], [2.42, -.78, 3.1], [2.3, -.86, PZ + .22], [VX + .06, -.8, PZ + .2], [VX + .06, -.52, PZ + .12]], [0, .2, .12, .08, .08, .1, 0]).out.slice(1));
    const psi = clamp(S.P / 6, 0, 1) * .75; tube(gStr.air, ap, .028, HOSE.map((v, k) => lerp(v, PRESS[k], psi)), 0, 0, .8); put(gStr.air, I); put(gTie, M4.t(...pE));
    // motor wires: from the motor along the underside of the gantry, a loose loop to the front left post, zip-tied down it and into the base
    grp = "gantry"; { const g = EX.g, m0 = [x + .35, YR - .5 + g, z], e0 = [-2.62, YR - .1 + g, z + .06], c0 = [-2.8, YR - .25 + EX.f, 2.8], span = len(sub(c0, e0)), sag = clamp(.25 + .22 * (5.6 - span), .25, 1.3), mid = add(mul(add(e0, c0), .5), [0, -sag, 0]);
      const P = [m0, [x + .38, YR - .3 + g, z + .1], [x + .2, YR - .14 + g, z + .08], [-2.45, YR - .14 + g, z + .08], e0]; for (let k = 1; k <= 16; k++) { const t = k / 16; P.push(add(add(mul(e0, (1 - t) * (1 - t)), mul(mid, 2 * t * (1 - t))), mul(c0, t * t))); } P.push([-2.8, .2 + EX.f, 2.8], [-2.72, .02, 2.72]);
      for (const [m, c, o] of [[gStr.red, "#d23a2a", [.016, .01, .016]], [gStr.blk, "#1b1b1e", [-.016, -.01, -.016]]]) { tube(m, P.map(p => add(p, o)), .012, hex(c), 0, 0, .4); put(m, I); } }
    grp = "frame"; put(gTies, M4.t(0, EX.f, 0)); grp = "base"; put(gBattery, I); put(gStr.bR, I); put(gStr.bB, I);
    grp = "panels"; put(gSkirt, M4.t(0, EX.l * .8, 0)); if (cam.view !== "strings") put(gHandle, M4.t(0, EX.l, 0)); paneBolts.forEach((m, k) => { if (k === 4 && cam.view === "strings") return; const c = panes[k].c; put(m, M4.t(...(k === 4 ? [0, EX.l, 0] : [Math.sign(c[0]) * EX.w, EX.f, Math.sign(c[2]) * EX.w]))); });
    grp = "claw";
    if (claw) { const F = M4.ry(Math.PI); put(claw[PART.tube], C); put(claw[PART.plate], C); put(claw[PART.block], M4.mul(K, M4.t(0, L.h, 0))); put(claw[PART.collar], M4.mul(K, M4.t(0, CYL.collar, 0))); put(gCyl, M4.mul(K, M4.t(0, CYL.y, CYL.z))); put(gCylRod, M4.mul(K, M4.t(0, L.h, CYL.z)));
      for (const side of [I, F]) { const D = M4.mul(C, side); put(claw[PART.arm], M4.chain(D, M4.t(-LK.ux, L.h, 0), M4.rz(-phi))); const th = Math.atan2(L.hx - LK.px, L.hy); put(claw[PART.rod], M4.chain(D, M4.t(-(LK.px + L.hx) / 2, L.hy / 2, 0), M4.rz(th))); put(gPin, M4.mul(D, M4.t(-LK.ux, L.h, 0))); put(gPin, M4.mul(D, M4.t(-LK.px, 0, 0))); put(gPin, M4.mul(D, M4.t(-L.hx, L.hy, 0))); }
      const bt = armPt(phi, L.h, .03, -.43); for (const zz of [-.07, .07]) put(gBand, M4.chain(C, M4.t(0, bt[1], zz), M4.s(Math.abs(bt[0]) * 2, 1, 1))); }
    if (test) { grp = "base"; put(gLines, M4.t(0, FLOOR, 0)); GRID.forEach(([x, y], k) => put(k < test.n ? gDotOn : gDot, M4.t(x, x < CH.x && -y > CH.z ? FLOOR + .62 : FLOOR, -y))); }   // the corner point sits over the prize chute
    else for (const p of prizes) put(p.g, M4.chain(M4.t(...p.p), M4.quat(p.q), M4.s(p.r, p.r, p.r)));
  }
  const solid = (g, m) => g === sel || (sel === "claw" && AIR.has(m)) || (sel === "tension" && (m === gStr.A || m === gStr.B));     // the strings stay coloured with their tensioners
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2) * quality; if (!w || !h) return; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    scene();
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, sh.n, sh.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(dep.p); gl.uniformMatrix4fv(dep.u.uL, false, LM); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (const [m, M] of list) { gl.uniformMatrix4fv(dep.u.uM, false, M); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const asp = w / h, fov = rad(30), fit = Math.max(16.6, 17.6 / Math.min(asp, 1.25) * .98) * cam.d, cp = Math.cos(cam.pitch), eye = add(cam.t, mul([Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], fit)); cam.eye = eye; vp = M4.mul(M4.persp(fov, asp, 1, 60), M4.look(eye, cam.t, [0, 1, 0]));
    const u = main.u; gl.useProgram(main.p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uL, false, LM); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uSun, SUN); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ballTex); gl.uniform1i(u.uBall, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sh.t); gl.uniform1i(u.uSh, 0);
    for (const [m, M, t, ph, g] of list) { if (sel && sel !== "panels" && !solid(g, m)) continue; gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3fv(u.uTint, t ? tints[t] : [1, 1, 1]); gl.uniform1f(u.uPhase, ph); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    const other = q => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.uniformMatrix4fv(q.u.uM, false, M4.id()); if (q.u.uL) gl.uniformMatrix4fv(q.u.uL, false, LM); if (q.u.uEye) gl.uniform3fv(q.u.uEye, eye); if (q.u.uTint) gl.uniform3fv(q.u.uTint, [1, 1, 1]); if (q.u.uSh) gl.uniform1i(q.u.uSh, 0); };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    other(ground); gl.bindVertexArray(gGround.vao); gl.drawElements(gl.TRIANGLES, gGround.n, gl.UNSIGNED_INT, 0); other(glass);
    if (sel && sel !== "panels") for (const [m, M, , , g] of list) { if (solid(g, m)) continue; gl.uniformMatrix4fv(glass.u.uM, false, M); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    panes.map((p, k) => [len(sub(p.c, eye)), p, k]).sort((a, b) => b[0] - a[0]).forEach(([, p, k]) => { if ((k === 4 && cam.view === "strings") || (sel && sel !== "panels")) return; if (parts) gl.uniformMatrix4fv(glass.u.uM, false, M4.t(...(k === 4 ? [0, EX.l, 0] : [Math.sign(p.c[0]) * EX.w, EX.f, Math.sign(p.c[2]) * EX.w]))); gl.bindVertexArray(p.m.vao); for (let q = sel ? 4 : 1; q--;) gl.drawElements(gl.TRIANGLES, p.m.n, gl.UNSIGNED_INT, 0); }); gl.depthMask(true); gl.bindVertexArray(null);
  }

  /* ---------- take-apart view ---------- */
  if (parts) return takeApart();
  function takeApart() {
    const bar = $("input[type=range]"), act = $("[data-act=apart]"), lines = $(".parts-lines"), tags = $$("[data-part]"), cards = $$("[data-card]");
    // where each label points, and the camera target and distance when that section is picked
    const P = { panels: { a: () => [-1.4, LID + EX.l, 1.6], side: 0, t: () => [0, 4.4, 0], d: 1.75 }, gantry: { a: () => [S.x + .3, YR + EX.g, S.z + .2], side: 1, t: () => [0, YR + EX.g - .5, 0], d: .95 }, claw: { a: () => [S.O[0] - .45, S.O[1] + .6, S.O[2]], side: 0, t: () => [0, S.O[1] + .42, 0], d: .42, yaw: .34, pitch: .16 }, frame: { a: () => [2.9, 3.3 + EX.f, 2.9], side: 1, t: () => [0, 3 + EX.f, 0], d: 1.2 }, cranks: { a: () => [-3.42 - EX.c, CY + .5, CZ], side: 0, t: () => [0, 2.4, .4], d: 1.62 }, tension: { a: () => [TX - .4 - EX.t, clampY, TZ], side: 1, t: () => [1.75, .1, -.75], d: .42, yaw: -.95, pitch: .42 }, base: { a: () => [1.75, -.42, 3.1], side: 1, t: () => [.9, .5, 0], d: 1.3, yaw: -.3 } };
    let e = 0, goal = 0, drag = null, raf = 0, last = 0, t = 0, seen = false, used = false, free = 0; const smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, part = (from, to) => smooth((e - from) / (to - from));
    cam.yaw = cam.goal.yaw = -.62; cam.pitch = cam.goal.pitch = .26; S.rope = .9;
    function pose(dt) {
      EX.l = 4.7 * part(0, .75); EX.w = 2.1 * part(.1, .8); EX.g = 2.5 * part(.2, .9); EX.f = .95 * part(.35, 1); EX.c = 1.15 * part(.3, 1); EX.t = .38 * part(.4, 1);
      // picked sections move the way the real ones do: cranks drive the carriage, air closes the claw
      const run = sel === "gantry" || sel === "cranks", k = 1 - Math.exp(-dt * 3), A = run ? 1.5 * Math.sin(t * .9) : 0, B = run ? 1.2 * Math.sin(t * .63 + .4) : 0; S.A = lerp(S.A, A, k); S.B = lerp(S.B, B, k); const [X, Y] = pos(S.A, S.B); S.x = X; S.z = -Y;
      clampY = sel === "tension" ? -.36 + .2 * Math.cos(t * 1.5) : lerp(clampY, -.24, k); const pumping = sel === "claw" && Math.sin(t * .9) > 0, shut = sel === "claw" ? .5 - .5 * Math.cos(t * .9) : 0; S.P = shut * 6; S.valveA = lerp(S.valveA || 0, pumping ? 1 : 0, 1 - Math.exp(-dt * 12)); S.pump = pumping ? .5 - .5 * Math.cos(t * 10.8) : lerp(S.pump, 0, k); S.phi = lerp(LK.open, LK.shut, shut); S.L = linkage(S.phi); S.O = [X, WY - S.rope - LK.top + EX.g * .52, -Y];
    }
    function view(dt) {
      if (still && sel && !drag && performance.now() > free) { cam.goal.yaw = P[sel].yaw ?? -.62; cam.goal.pitch = P[sel].pitch ?? .26; } const g = sel ? P[sel] : { t: () => [0, lerp(2.35, 4.5, smooth(e)), 0], d: lerp(1.5, 1.82, smooth(e)) }, k = dt ? 1 - Math.exp(-dt * 4) : 1, to = g.t(), narrow = canvas.clientWidth < 620;
      if (!drag && !still && performance.now() > free) { cam.goal.yaw = (g.yaw ?? -.62) + (g.yaw === undefined ? .22 : .08) * Math.sin(t * .28); cam.goal.pitch = g.pitch ?? .26; }
      cam.t = cam.t.map((v, i) => lerp(v, to[i], k)); cam.d = lerp(cam.d, g.d * (narrow ? 1.02 : 1), k); cam.yaw = lerp(cam.yaw, cam.goal.yaw, k); cam.pitch = lerp(cam.pitch, cam.goal.pitch, k);
    }
    function labels() {
      const w = stage.clientWidth, h = stage.clientHeight; if (w < 620) { if (lines.childElementCount) lines.replaceChildren(); tags.forEach(b => { b.style.transform = ""; }); return; }
      const at = { 0: [], 1: [] }; tags.forEach(b => { const p = P[b.dataset.part], q = p.a(), c = M4.mul(vp, M4.t(...q)), W = c[15]; at[p.side].push({ b, px: (c[12] / W * .5 + .5) * w, py: (.5 - c[13] / W * .5) * h, y: 0 }); });
      let d = ""; for (const s of [0, 1]) { const L = at[s].sort((a, b) => a.py - b.py), gap = 58; L.forEach((o, i) => { o.y = Math.max(o.py, i ? L[i - 1].y + gap : 40); }); for (let i = L.length - 1, lim = h - 40; i >= 0; i--) { L[i].y = Math.min(L[i].y, lim); lim = L[i].y - gap; }
        for (const o of L) { const bw = o.b.offsetWidth, x = s ? w - bw - 18 : 18; o.b.style.transform = `translate(${x.toFixed(1)}px,${(o.y - 22).toFixed(1)}px)`; const x0 = s ? x : x + bw, on = !sel || sel === o.b.dataset.part; if (on) d += `<path d="M${x0.toFixed(1)} ${o.y.toFixed(1)}H${(x0 + (s ? -22 : 22)).toFixed(1)}L${o.px.toFixed(1)} ${o.py.toFixed(1)}"/><circle cx="${o.px.toFixed(1)}" cy="${o.py.toFixed(1)}" r="5"/>`; } }
      lines.innerHTML = d;
    }
    const sync = () => { bar.value = Math.round(e * 100); bar.style.setProperty("--p", e * 100 + "%"); const s = goal > .5 ? "Put it together" : "Take it apart"; if (act.textContent !== s) act.textContent = s; };
    function tick(now) {
      raf = requestAnimationFrame(tick); const dt = Math.min(.05, Math.max(0, (now - last) / 1000 || 0)); last = now; t += dt;
      const step = dt / 2.1; e = Math.abs(goal - e) <= step ? goal : e + Math.sign(goal - e) * step; pose(dt); view(dt); draw(); labels(); sync();
    }
    const once = () => { if (still) { e = goal; pose(1); view(0); draw(); labels(); sync(); } };
    function pick(k) { used = true; sel = sel === k ? "" : k; if (sel) goal = 1; tags.forEach(b => b.setAttribute("aria-pressed", b.dataset.part === sel)); cards.forEach(c => { c.hidden = c.dataset.card !== (sel || "all"); }); once(); }
    tags.forEach(b => b.addEventListener("click", () => pick(b.dataset.part)));
    act.addEventListener("click", () => { used = true; goal = goal > .5 ? 0 : 1; if (!goal && sel) pick(sel); once(); });
    bar.addEventListener("input", () => { used = true; e = goal = bar.value / 100; if (sel && e < .6) pick(sel), goal = e; once(); });
    canvas.addEventListener("pointerdown", ev => { drag = [ev.clientX, ev.clientY]; try { canvas.setPointerCapture(ev.pointerId); } catch (x) { /* optional */ } });
    canvas.addEventListener("pointermove", ev => { if (!drag) return; cam.goal.yaw -= (ev.clientX - drag[0]) * .008; cam.goal.pitch = clamp(cam.goal.pitch + (ev.clientY - drag[1]) * .006, -.05, 1.3); drag = [ev.clientX, ev.clientY]; free = performance.now() + 1e9; once(); });
    ["pointerup", "pointercancel"].forEach(q => canvas.addEventListener(q, () => { drag = null; }));
    new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(tick); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }, { threshold: .02 }).observe(stage);
    new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting && !seen) { seen = true; if (!used) setTimeout(() => { if (!used) { goal = 1; once(); } }, 900); } }, { threshold: .45 }).observe(stage);
    if (still) { new ResizeObserver(once).observe(stage); let n = 0; const w = setInterval(() => { if (claw || n++ > 40) { clearInterval(w); once(); } }, 150); }
    canvas.addEventListener("webglcontextlost", ev => { ev.preventDefault(); cancelAnimationFrame(raf); no3d(root, "lost"); });
    pose(0); view(0); draw(); labels(); sync(); root.classList.add("ready"); root.partsState = { pick, set: v => { used = true; e = goal = v; }, get e() { return e; }, get sel() { return sel; }, cam };
  }

  /* ---------- controls ---------- */
  const wheels = {}, out = $(".claw-eq"), tipEl = $(".claw-tip"), hold = new Set(); let link = 0, auto = null, touched = false, inView = false, lastTip = "";
  const stopAuto = () => { if (test) endTest(); if (auto) { auto.stop = true; auto = null; S.winch = 0; root.classList.remove("playing"); $("[data-act=play]").setAttribute("aria-pressed", "false"); } };
  root.addEventListener("pointerdown", e => { touched = true; if (!e.target.closest("[data-act=play],[data-act=grid],[data-view]")) stopAuto(); }, { capture: true });
  $$("[data-wheel]").forEach(el => {
    const k = el.dataset.wheel, w = wheels[k] = { el, g: el.querySelector(".spin"), v: el.querySelector("output"), id: null, a: 0 }, ang = e => { const r = el.querySelector("svg").getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
    el.addEventListener("pointerdown", e => { if (w.id !== null) return; w.id = e.pointerId; w.a = ang(e); try { el.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } el.classList.add("on"); e.preventDefault(); el.focus({ preventScroll: true }); });
    el.addEventListener("pointermove", e => { if (e.pointerId !== w.id) return; const a = ang(e); let d = a - w.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; w.a = a; const s = -d * RP; k === "a" ? turn(s, s * link) : turn(s * link, s); });
    const end = e => { if (e.pointerId === w.id) { w.id = null; el.classList.remove("on"); } }; el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  });
  $$("[data-link]").forEach(b => b.addEventListener("click", () => { link = +b.dataset.link; $$("[data-link]").forEach(o => o.setAttribute("aria-pressed", o === b)); }));
  const pumpIt = () => { if (S.P >= 7.5) { say("That’s enough air. The manual says to stop at 8 pumps."); return; } S.valve = 1; S.P += 1; S.pump = 1; };
  const vent = () => { S.valve = 0; };
  $$("[data-hold]").forEach(b => { const d = +b.dataset.hold, on = e => { S.winch = d; b.classList.add("on"); if (e.pointerId !== undefined) try { b.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } }, off = () => { S.winch = 0; b.classList.remove("on"); }; b.addEventListener("pointerdown", on); ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => b.addEventListener(n, off)); b.addEventListener("contextmenu", e => e.preventDefault());
    b.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) on(e); } }); b.addEventListener("keyup", off); b.addEventListener("blur", off); });
  $("[data-act=pump]").addEventListener("click", pumpIt); $("[data-act=vent]").addEventListener("click", vent);
  $("[data-act=reset]").addEventListener("click", reset);
  function reset() {
    stopAuto(); if (driving) { driving.job.stop = true; driving.done(); } hold.clear();
    Object.assign(S, { A: 0, B: 0, x: 0, z: 0, pvx: 0, pvz: 0, ax: 0, az: 0, wx: 0, wz: 0, rope: ROPE0, slack: 0, P: 0, valve: 0, phi: LK.open, winch: 0, drum: 0, pump: 0, jam: 0, won: 0 });
    S.L = linkage(S.phi); S.O = S.prev = [0, WY - ROPE0 - LK.top, 0]; prizes.forEach(spawn);
    link = 0; $$("[data-link]").forEach(o => o.setAttribute("aria-pressed", o.dataset.link === "0")); $$("[data-hold]").forEach(o => o.classList.remove("on"));
    $(".claw-score b").textContent = 0; stage.classList.remove("win"); setView("machine"); say("Reset. Everything is back at the start.", 2200);
  }
  $$("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  function setView(v) { cam.view = v; cam.goal = { ...VIEW[v] }; cam.goal.yaw += Math.round((cam.yaw - cam.goal.yaw) / (2 * Math.PI)) * 2 * Math.PI; $$("[data-view]").forEach(o => o.setAttribute("aria-pressed", o.dataset.view === v)); }
  // keys work while the machine has focus
  const KEYS = { a: 1, d: 1, arrowleft: 1, arrowright: 1, arrowup: 1, arrowdown: 1 };
  root.addEventListener("keydown", e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), btn = e.target.closest("button"); if (KEYS[k]) { e.preventDefault(); touched = true; stopAuto(); hold.add(k); } else if (k === " " && !btn) { e.preventDefault(); touched = true; stopAuto(); if (!e.repeat) pumpIt(); } else if (k === "o") vent(); });
  root.addEventListener("keyup", e => { const k = e.key.toLowerCase(); hold.delete(k); if (k === "arrowup" || k === "arrowdown") S.winch = 0; }); root.addEventListener("focusout", e => { if (!root.contains(e.relatedTarget)) { if (hold.size) S.winch = 0; hold.clear(); } });
  // drag to look around; tap a prize and the cranks work out how to get there
  let drag = null;
  canvas.addEventListener("pointerdown", e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.m > 5) { cam.goal.yaw -= dx * .008; cam.goal.pitch = clamp(cam.goal.pitch + dy * .006, .04, 1.45); } });
  const drop = e => { if (!drag || e.pointerId !== drag.id) return; const tap = drag.m <= 5 && e.type === "pointerup"; drag = null; if (!tap) return; const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 2 - 1, py = 1 - (e.clientY - r.top) / r.height * 2; let hit = null, bd = 1e9; for (const p of prizes) { if (p.won) continue; const c = M4.mul(vp, M4.t(...p.p)), w = c[15], sx = c[12] / w, sy = c[13] / w, d = Math.hypot((sx - px) * r.width / 2, (sy - py) * r.height / 2), R = p.r / w / Math.tan(rad(15)) * r.height / 2 * 1.25; if (d < R && w < bd) { bd = w; hit = p; } } if (hit) { const job = { stop: false }; go(hit.p[0], -hit.p[2], job).then(() => { if (!job.stop) say("Lined up. Now lower the claw.", 2500); }); } };
  canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);

  /* ---------- automatic play ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let driving = null;
  function go(x, y, job) { x = clamp(x, -LIM.x, LIM.x); y = clamp(y, -LIM.y, LIM.y); if (driving) driving.done(); return new Promise(done => { driving = { A: x + y, B: x - y, job, done: () => { driving = null; done(); } }; if (!job.keep) auto = auto || job; }).then(() => { if (!job.keep && auto === job) auto = null; }); }
  async function play() {
    const job = { stop: false, keep: true }; stopAuto(); auto = job; root.classList.add("playing"); $("[data-act=play]").setAttribute("aria-pressed", "true"); const ok = () => !job.stop && inView;
    const until = async (f, ms) => { const t = performance.now(); while (ok() && !f() && performance.now() - t < ms) await wait(60); };
    while (ok()) {
      vent(); S.winch = -1; await until(() => S.rope <= ROPE0 + .05, 6000); S.winch = 0; if (!ok()) break;
      const free = prizes.filter(p => !p.won && Math.abs(p.p[0]) < 1.95 && Math.abs(p.p[2]) < 2.0 && !(p.p[0] < -.8 && p.p[2] > 1.0)).map(p => [p, prizes.reduce((s, q) => q === p ? s : s + Math.max(0, .95 - Math.hypot((q.p[0] - p.p[0]) * .9, (q.p[2] - p.p[2]) * 1.3)) * 3, 0) - p.p[1] + Math.random() * .5]).sort((a, b) => a[1] - b[1]); if (!free.length) break; const p = free[0][0];
      say("Both cranks turn to line the claw up."); await go(p.p[0], -p.p[2], job); await wait(650); await go(p.p[0], -p.p[2], job); if (!ok()) break;
      say("The 9 V motor lowers it."); S.winch = 1; await until(() => S.slack > .06, 6500); S.winch = 0; await wait(350);
      say("Pumping air closes the claw."); for (let k = 0; k < 6 && ok(); k++) { pumpIt(); await wait(330); } await wait(300);
      say("Up it comes."); S.winch = -1; await until(() => S.rope <= ROPE0 + .05, 6500); S.winch = 0; if (!ok()) break;
      if (prizes.some(q => q.held && q.p[1] > .3)) { say("Over to the chute."); await go(CUP.x, -2.06, job); await wait(900); say("Let the air out and the rubber band opens it."); vent(); await wait(2600); } else { say("Missed. It happens."); await wait(900); }
    }
    if (auto === job) { auto = null; S.winch = 0; } if (!auto) { root.classList.remove("playing"); $("[data-act=play]").setAttribute("aria-pressed", "false"); }
  }
  $("[data-act=play]").addEventListener("click", () => { if (root.classList.contains("playing") && !test) stopAuto(); else play(); });

  /* ---------- the 25-point test ---------- */
  const gridBtn = $("[data-act=grid]"), count = $(".claw-count b");
  function endTest() { test = null; root.classList.remove("testing"); gridBtn.setAttribute("aria-pressed", "false"); setView("machine"); }
  async function grid() {
    if (!gridBtn) return; touched = true; for (let k = 0; !inView && k < 100; k++) await wait(60);      // the link in the results table can get here first
    stopAuto(); if (driving) { driving.job.stop = true; driving.done(); }
    const job = { stop: false, keep: true, quick: true }; auto = job; touched = true; root.classList.add("playing", "testing"); gridBtn.setAttribute("aria-pressed", "true"); count.textContent = 0; test = { n: 0 };
    setView("machine"); cam.goal.yaw += .22; cam.goal.pitch = .72; cam.goal.d = 1; const ok = () => !job.stop && inView;
    say("Our real test: steer to 25 points, 10 cm apart, using only the two cranks.", 4000); vent(); S.winch = -1; const t = performance.now(); while (ok() && S.rope > ROPE0 + .05 && performance.now() - t < 6000) await wait(60); S.winch = 0;
    for (const [x, y] of GRID) { if (!ok()) break; await go(x, y, job); if (!ok() || Math.hypot(S.A - x - y, S.B - x + y) > .05) break; test.n++; count.textContent = test.n; if (test.n === 8) say("Straight along a row: both cranks turn the same way.", 3500); if (test.n === 16) say("To change rows they turn opposite ways.", 3500); await wait(90); }
    if (ok() && test.n === GRID.length) { say("All 25 reached. On the real machine, backlash stayed under 2 mm.", 6000); await wait(6000); }
    if (auto === job) stopAuto();
  }
  if (gridBtn) gridBtn.addEventListener("click", () => { if (test) stopAuto(); else grid(); });

  let sayUntil = 0;
  function say(t, ms = 1800) { sayUntil = performance.now() + ms; if (t !== lastTip) { lastTip = t; tipEl.textContent = t; } }
  function coach() {
    if (performance.now() < sayUntil || root.classList.contains("playing")) return; const held = prizes.find(p => p.held && p.p[1] > FLOOR + p.r + .25), low = S.rope > ROPE0 + 2.2; let t;
    if (held && S.x < -1.6 && S.z > 1.7) t = "You’re over the chute. Open the claw."; else if (held && low) t = "Got one. Raise it."; else if (held) t = "Take it to the chute at the front left."; else if (low && S.slack > .02) t = S.P < 4 ? "Pump 4 to 6 times to grip." : "Raise it and see if you got one."; else if (low) t = "Keep lowering until it touches down."; else if (S.P > 2) t = "Open the claw before you try again."; else t = "Line up with a prize, or tap one, then lower the claw.";
    if (t !== lastTip) { lastTip = t; tipEl.textContent = t; }
  }
  function celebrate() { $(".claw-score b").textContent = S.won; stage.classList.remove("win"); void stage.offsetWidth; stage.classList.add("win"); say("Prize delivered!", 3000); }

  /* ---------- loop ---------- */
  const fmt = v => (Math.round(v * 100) > 0 ? "+" : "") + (Math.round(v * 100) || 0); let last = 0, acc = 0, raf = 0, hud = 0, slow = .0167, checked = 0, began = performance.now(), base = .0167;
  // the device's own frame time before we draw anything (power saving often caps it at 30 fps)
  { let a = 0, n = 0; const f = t => { if (n++) a = Math.max(a, 0) + (t - f.l); f.l = t; if (n < 14) requestAnimationFrame(f); else { base = clamp(a / 13 / 1000, .008, .04); slow = base; } }; requestAnimationFrame(f); }
  const pips = $(".claw-air i");
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - last) / 1000 || 0)); last = now;
    // keyboard cranks, about one turn a second
    const rate = 1.6 * dt; let da = ((hold.has("d") ? 1 : 0) - (hold.has("a") ? 1 : 0)) * rate, db = ((hold.has("arrowright") ? 1 : 0) - (hold.has("arrowleft") ? 1 : 0)) * rate; if (link) { if (da && !db) db = da * link; else if (db && !da) da = db * link; } if (da || db) turn(da, db); if (hold.has("arrowdown")) S.winch = 1; else if (hold.has("arrowup")) S.winch = -1;
    if (driving) { const d = driving, ea = d.A - S.A, eb = d.B - S.B, m = Math.max(Math.abs(ea), Math.abs(eb)); d.v = d.job.quick ? Math.min((d.v || 0) + 14 * dt, 3, Math.max(.5, m * 5)) : Math.min((d.v || 0) + 6 * dt, 2.3, Math.max(.25, m * 2.4)); if (d.job.stop || m < .012) d.done(); else { const k = Math.min(1, d.v * dt / m); if (!turn(ea * k, eb * k)) d.done(); } }
    acc += dt; let n = 0; while (acc >= H && n++ < 14) { solve(); acc -= H; } if (n >= 14) acc = 0;
    slow = lerp(slow, dt, .04); if (now - checked > 1500) { checked = now; if (now - began > 4000 && slow > base * 1.45 && slow > .02 && quality > .6) quality = Math.max(.6, quality - .15); }
    S.pump = Math.max(0, S.pump - dt * 5); S.sw = lerp(S.sw, S.winch, 1 - Math.exp(-dt * 16)); S.valveA = lerp(S.valveA || 0, S.valve, 1 - Math.exp(-dt * 14));
    const k = 1 - Math.exp(-dt * 5), gT = cam.view === "claw" ? [S.O[0] * .9, S.O[1] + .2, S.O[2] * .9] : cam.goal.t; cam.yaw = lerp(cam.yaw, cam.goal.yaw, k); cam.pitch = lerp(cam.pitch, cam.goal.pitch, k); cam.d = lerp(cam.d, cam.goal.d, k); cam.t = cam.t.map((v, i) => lerp(v, gT[i], k));
    draw();
    for (const [q, v] of [["a", S.A], ["b", S.B]]) wheels[q].g.setAttribute("transform", `rotate(${(-v / RP * 180 / Math.PI).toFixed(1)} 60 60)`);
    if (now - hud > 80) { hud = now; const [X, Y] = pos(S.A, S.B); for (const [q, v] of [["a", S.A], ["b", S.B]]) { wheels[q].v.textContent = fmt(v) + " mm"; wheels[q].el.setAttribute("aria-valuenow", Math.round(v * 100)); } out.innerHTML = `<span>ΔX = ½(ΔA + ΔB) = <b>${fmt(X)} mm</b></span><span>ΔY = ½(ΔA − ΔB) = <b>${fmt(Y)} mm</b></span>`; pips.style.width = clamp(S.P / 8, 0, 1) * 100 + "%"; coach(); }
  }
  for (let k = 0; k < 500; k++) solve();                     // let the prizes settle before anyone looks
  new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; if (inView && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); if (!still && !touched) setTimeout(() => clawMesh(root.dataset.base || "../assets/").then(() => { if (!touched && inView && !auto) play(); }, () => {}), 1200); } else if (!inView && raf) { cancelAnimationFrame(raf); raf = 0; stopAuto(); } }, { threshold: .15 }).observe(stage);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); no3d(root, "lost"); });
  root.classList.add("ready"); root.clawState = { grid, scene, quality: () => quality, draw, S, prizes, cam, go, play, turn, pumpIt, vent, solve, setView };
  }
})();

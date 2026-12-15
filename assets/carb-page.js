/* Carburizing page: two steel specimens you can heat and quench, and the hardness marks drawn to scale from the lab data */
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- opening: furnace and quench ---------- */
  const hero = $(".ch-hero");
  if (hero) {
    const canvas = $("canvas", hero), face = $(".ch-temp b", hero), state = $(".ch-temp span", hero), heat = $("[data-ch=heat]", hero), quench = $("[data-ch=quench]", hero);
    const bits = $(".ch-bits", hero);
    let detail = 1, slow = 0; let T = calm() ? 1 : 0, goal = 1, boil = 0, raf = 0, last = 0, on = true, time = 0, draw = () => {};
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (gl) try {
      const VS = "attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a, 0.0, 1.0); }";
      const FS = `precision highp float; varying vec2 v; uniform vec2 uR; uniform float uT, uS;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        // upright capped cylinder: distance along the ray, or -1
        vec4 cyl(vec3 o, vec3 d, vec2 c, float r, float H){ vec2 q = o.xz - c; float A = dot(d.xz, d.xz), B = dot(q, d.xz), C = dot(q, q) - r * r, D = B * B - A * C; if (D < 0.0) return vec4(-1.0);
          float t = (-B - sqrt(D)) / A, y = o.y + t * d.y; if (t > 0.0 && y > 0.0 && y < H) return vec4(t, (q.x + t * d.x) / r, 0.0, (q.y + t * d.z) / r);
          t = (H - o.y) / d.y; vec2 p = q + t * d.xz; if (t > 0.0 && dot(p, p) < r * r) return vec4(t, 0.0, 1.0, 0.0); return vec4(-1.0); }
        vec3 hot(float t){ return vec3(0.98, 0.26, 0.035) * smoothstep(0.30, 0.85, t) * 0.92 + vec3(0.30, 0.26, 0.06) * smoothstep(0.82, 1.0, t) + vec3(0.35, 0.02, 0.0) * smoothstep(0.18, 0.45, t) * (1.0 - smoothstep(0.5, 0.9, t)); }
        void main(){
          float asp = uR.x / uR.y, z = min(1.0, asp / 1.55); vec3 o = vec3(0.0, 1.55, 5.2), f = normalize(vec3(0.0, 0.52, 0.0) - o), r = normalize(cross(f, vec3(0,1,0))), u = cross(r, f);
          vec3 d = normalize(f * 2.55 * z + r * v.x * asp + u * v.y); vec4 a = vec4(-1.0); vec2 c = vec2(0.0); const float Rr = 0.52, Hh = 1.18;
          for (int i = 0; i < 2; i++) { vec2 k = vec2(i == 0 ? -0.82 : 0.82, 0.0); vec4 b = cyl(o, d, k, Rr, Hh); if (b.x > 0.0 && (a.x < 0.0 || b.x < a.x)) { a = b; c = k; } }
          vec3 col = vec3(0.0); float al = 0.0;
          if (a.x > 0.0) {
            vec3 p = o + d * a.x, N = a.yzw, L = normalize(vec3(-0.5, 0.9, 0.75)), V = -d, H = normalize(L + V); vec2 q = p.xz - c; float ang = atan(q.y, q.x), rad = length(q);
            float tool = N.y > 0.5 ? n(vec2(rad * 120.0, 1.0)) : n(vec2(p.y * 130.0, ang * 1.5)), scale = n(vec2(ang * 5.0, p.y * 6.0) + c * 7.0);
            vec3 R = reflect(-V, N); float env = smoothstep(-0.2, 0.9, R.y) * 0.5 + smoothstep(0.80, 0.98, dot(R, normalize(vec3(-0.75, 0.35, 0.6)))) * 1.1 + smoothstep(0.86, 0.99, dot(R, normalize(vec3(0.9, 0.2, 0.45)))) * 0.6;
            vec3 steel = vec3(0.36, 0.365, 0.38) * (0.72 + 0.4 * tool) * (0.30 + 0.75 * max(dot(N, L), 0.0) + env) + pow(max(dot(N, H), 0.0), 40.0) * 0.5; steel *= mix(vec3(1.0), vec3(0.62, 0.60, 0.62), scale * 0.55);
            float core = max(dot(N, V), 0.0), edge = N.y > 0.5 ? smoothstep(Rr, Rr * 0.35, rad) : 1.0, t = uT * (0.90 + 0.08 * scale + 0.05 * edge) - (N.y > 0.5 ? 0.0 : 0.10 * smoothstep(0.25, 0.0, p.y)); t += uT * 0.03 * sin(uS * 2.0 + p.y * 4.0 + c.x);
            col = steel * mix(1.0, 0.22, smoothstep(0.3, 0.9, uT)) + hot(t) * (N.y > 0.5 ? 1.16 + 0.12 * scale : 0.42 + 0.62 * core + 0.10 * (tool - 0.5) + 0.10 * scale); al = 1.0;
          } else {
            float t = -o.y / d.y; if (t > 0.0) { vec2 p = (o + d * t).xz; for (int i = 0; i < 2; i++) { float m = length(p - vec2(i == 0 ? -0.82 : 0.82, 0.0)); al = max(al, smoothstep(1.15, 0.45, m) * 0.75); col += vec3(1.0, 0.36, 0.08) * uT * uT * 0.42 / (0.6 + m * m * 3.2) * smoothstep(2.6, 0.4, m); } }
          }
          // halo of hot air
          vec2 s = vec2(v.x * asp, v.y); for (int i = 0; i < 2; i++) { vec2 k = vec2((i == 0 ? -0.82 : 0.82) * 0.50 * z, -0.05); float m = length((s - k) * vec2(1.0, 0.8)); float g = uT * uT * 0.34 * exp(-m * m * 5.5); col += vec3(1.0, 0.38, 0.09) * g * (a.x > 0.0 ? 0.15 : 1.0); if (a.x < 0.0) al = max(al, g * 0.6); }
          col = clamp(col, 0.0, 1.0); gl_FragColor = vec4(col, clamp(max(al, max(col.r, col.g) * 0.9), 0.0, 1.0));
        }`;
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
      gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      const U = n => gl.getUniformLocation(p, n), uR = U("uR"), uT = U("uT"), uS = U("uS");
      draw = () => { const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 1.5, 1300 / Math.max(1, w)) * detail; if (!w || !h) return; const W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H); gl.uniform2f(uR, W, H); gl.uniform1f(uT, T); gl.uniform1f(uS, time); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); draw = () => {}; hero.classList.add("no-3d"); });
    } catch (e) { console.warn("Furnace view unavailable:", e); hero.classList.add("no-3d"); } else hero.classList.add("no-3d");
    // sparks while it's hot, bubbles while the oil boils
    const rnd = (k, s) => { const x = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const particles = () => {
      const w = bits.clientWidth, h = bits.clientHeight; if (!w || !h) return; if (bits.width !== w || bits.height !== h) { bits.width = w; bits.height = h; }
      const c = bits.getContext("2d"), z = Math.min(1, w / h / 1.55), half = h / 2; c.clearRect(0, 0, w, h); if (calm()) return;
      if (T > .3) for (let k = 0; k < 26; k++) { const q = (rnd(k, 3) + time * (.05 + .07 * rnd(k, 9))) % 1, x = w / 2 + ((rnd(k, 1) - .5) * 2.6 * z + .05 * Math.sin(time + k)) * half, y = half - (-.7 + q * 1.9) * half; c.fillStyle = `rgba(255,${150 + 60 * rnd(k, 7) | 0},60,${T * T * (1 - q) * .9})`; c.beginPath(); c.arc(x, y, 1.2 + rnd(k, 6) * 2, 0, 7); c.fill(); }
      if (boil > .02) for (let k = 0; k < 60; k++) { const q = (rnd(k, 5) + time * (.35 + .4 * rnd(k, 2))) % 1, x = w / 2 + ((k % 2 ? .82 : -.82) * .5 * z + (rnd(k, 4) - .5) * .66 * z + .02 * Math.sin(time * 5 + k)) * half, y = half - (-.42 + q * 1.35) * half, r = (.008 + .018 * rnd(k, 8)) * half; c.strokeStyle = `rgba(250,226,170,${boil * (1 - q * .85)})`; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.fillStyle = `rgba(250,226,170,${boil * .14 * (1 - q)})`; c.fill(); }
    };
    const label = () => {
      const f = Math.round(75 + 1425 * T); face.textContent = f.toLocaleString("en-US") + " °F"; hero.style.setProperty("--t", T.toFixed(3));
      state.textContent = T > .985 ? "Carbon soaks into the surface" : goal ? "Heating up" : T > .04 ? "Cooling fast in oil" : "Quenched"; heat.disabled = goal === 1; quench.disabled = goal === 0 || T < .5;
    };
    const frame = now => {
      raf = 0; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (!calm()) time += dt;
      if (goal) T = Math.min(1, T + dt / 3.2); else T = Math.max(0, T - dt * (.16 + T * .62)); boil += ((goal ? 0 : clamp(T * 2.2)) - boil) * (1 - Math.exp(-dt * 6));
      label(); draw(); particles();
      // a slow computer gets a smaller picture instead of a stutter
      slow = dt > .045 ? slow + 1 : 0; if (slow > 12 && detail > .35) { detail *= .7; slow = 0; }
      if (on && (!calm() || T !== goal || boil > .01)) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    heat.addEventListener("click", () => { goal = 1; wake(); }); quench.addEventListener("click", () => { goal = 0; wake(); });
    new IntersectionObserver(es => { on = es[0].isIntersecting; wake(); }).observe(canvas); addEventListener("resize", () => { draw(); }); label(); wake();
    hero._furnace = { set(t, g) { T = t; goal = g; label(); draw(); particles(); }, get T() { return T; } };
  }

  /* ---------- every hardness mark, at its real size and distance from the edge ---------- */
  const trav = $("[data-marks]");
  if (trav) {
    // distance from edge (in), HV, HRC, from the lab report
    const D = [[.005, 333, 33.7], [.010, 240, 20.4], [.015, 274, 26.3], [.020, 281, 27.3], [.025, 311, 31.1], [.030, 304, 30.5], [.035, 328, 33.1]].map(r => [0, ...r]).concat([[.004, 811, 64.3], [.009, 894, 66.8], [.014, 851, 65.6], [.019, 731, 61.4]].map(r => [1, ...r]));
    const diag = hv => Math.sqrt(1.8544 * .5 / hv);      // mm across the corners for a 500 g Vickers test
    const canvas = $("canvas", trav), read = $(".mv-read", trav), say = $(".mv-say", trav), slider = $("input", trav), go = $(".mv-go", trav);
    const cell = [0, 1, 2, 3].map(() => { const d = document.createElement("div"); d.innerHTML = "<b></b><span></span>"; read.append(d); return d; });
    let k = calm() ? D.length - 1 : 0, press = 1, raf = 0, last = 0, timer = 0, met = false, grain = null;
    const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    // polished steel as it looks through the microscope: warm light, fine scratches, a few specks
    const texture = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), r = rnd(77); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#d8b98c"); g.addColorStop(.5, "#e6cda2"); g.addColorStop(1, "#cfae80"); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const a = r() * 3.14, l = 20 + r() * 130, X = r() * w, Y = r() * h; x.strokeStyle = `rgba(${r() > .5 ? "110,78,44" : "255,240,212"},${.05 + r() * .12})`; x.lineWidth = .5 + r(); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l * .5); x.stroke(); } for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(92,64,38,${.08 + r() * .16})`; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 5, 1 + r() * 4, r() * 3, 0, 7); x.fill(); } return c; };
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); grain = null; }
      grain ||= texture(Math.round(w), Math.round(h)); const c = canvas.getContext("2d"), S = clamp(w / 900, .78, 1.4), font = (px, t = 700) => { c.font = `${t} ${px * S}px "Chakra Petch", Archivo, sans-serif`; }; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
      const x0 = Math.max(26, w * .05), mm = (w - x0) / 1.0, gap = h * .05, H = (h - gap * 2 - 46) / 2, X = inch => x0 + inch * 25.4 * mm;
      for (let s = 0; s < 2; s++) {
        const top = gap * .5 + s * (H + gap), cy = top + H * .6; c.save(); c.beginPath(); c.rect(x0, top, w - x0, H); c.clip(); c.drawImage(grain, 0, 0); c.fillStyle = "#1a120860"; c.fillRect(x0, top, w, 3); c.restore();
        c.fillStyle = "#4a4d3f"; c.fillRect(0, top, x0, H); c.fillStyle = "#f7e8c8"; c.fillRect(x0 - 2, top, 4, H);           // epoxy, then the steel's edge
        font(22); c.textAlign = "left"; c.textBaseline = "top"; c.fillStyle = "#1b1207"; c.fillText(s ? "6 hours" : "2 hours", x0 + 16, top + 12);
        D.forEach(([q, inch, hv, hrc], i) => {
          if (q !== s || i > k) return; const here = i === k, a = here ? press : 1, side = diag(hv) / Math.SQRT2 * mm * clamp(a * 1.6 - .6), x = X(inch), b = side / 2;
          if (b > .5) { [["#5b4227", -1, -1, 1, -1], ["#7d5d39", 1, -1, 1, 1], ["#3c2a17", 1, 1, -1, 1], ["#6a4d2d", -1, 1, -1, -1]].forEach(([f, x1, y1, x2, y2]) => { c.fillStyle = f; c.beginPath(); c.moveTo(x, cy); c.lineTo(x + x1 * b, cy + y1 * b); c.lineTo(x + x2 * b, cy + y2 * b); c.closePath(); c.fill(); }); c.strokeStyle = "#e9d2a6"; c.lineWidth = 1; c.beginPath(); c.moveTo(x - b, cy - b); c.lineTo(x + b, cy + b); c.moveTo(x + b, cy - b); c.lineTo(x - b, cy + b); c.stroke(); }
          if (here && a < 1) { const y = cy - (1 - clamp(a * 2)) * H * .4 - 2, t = 24 * S; c.fillStyle = "#dfeaf2d9"; c.strokeStyle = "#5c6a75"; c.lineWidth = 1.5; c.globalAlpha = a > .7 ? (1 - a) / .3 : 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - t * .75, y - t); c.lineTo(x - t * .75, y - t * 1.9); c.lineTo(x + t * .75, y - t * 1.9); c.lineTo(x + t * .75, y - t); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = 1; }
          else { font(here ? 21 : 17); c.textAlign = "center"; c.textBaseline = "top"; c.fillStyle = here ? "#8a2d06" : "#2a1c0c"; c.fillText(hrc.toFixed(w < 520 ? 0 : 1), x, cy + Math.max(b, 12) + (here ? 9 * S + 6 : 8)); }
          if (here && a >= 1) { const m = b + 9 * S; c.strokeStyle = "#b23c08"; c.lineWidth = 3; c.strokeRect(x - m, cy - m, m * 2, m * 2); }
        });
      }
      // scale bar and direction
      const y = h - 24; c.strokeStyle = c.fillStyle = "#f4efe4"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + .1 * mm, y); c.moveTo(x0, y - 6); c.lineTo(x0, y + 6); c.moveTo(x0 + .1 * mm, y - 6); c.lineTo(x0 + .1 * mm, y + 6); c.stroke(); font(15, 600); c.textAlign = "left"; c.textBaseline = "middle"; c.fillText("0.1 mm", x0 + .1 * mm + 10, y); c.textAlign = "right"; c.fillText(w < 520 ? "Deeper →" : "Deeper into the steel →", w - 12, y);
    }
    function words() {
      const [s, inch, hv, hrc] = D[k]; [[hrc.toFixed(1) + " HRC", s ? "6-hour specimen" : "2-hour specimen"], [hv + " HV", "Vickers hardness"], [Math.round(diag(hv) * 1000) + " µm", "across the mark"], ["." + String(Math.round(inch * 1000)).padStart(3, "0") + " in", "from the edge"]].forEach(([a, b], i) => { cell[i].firstChild.textContent = a; cell[i].lastChild.textContent = b; });
      say.textContent = k === D.length - 1 ? "A proper case would be hardest at the edge and fade smoothly toward the center. Neither one does." : s ? "After 6 hours the marks are much smaller, so this steel is far harder." : k < 2 ? "Softer steel lets the diamond sink in deeper and leaves a bigger mark." : "The 2-hour readings jump around with no clear pattern."; slider.value = k;
    }
    const frame = now => { raf = 0; press = Math.min(1, press + Math.max(0, now - last) / 620); last = now; draw(); if (press < 1) raf = requestAnimationFrame(frame); };
    const show = i => { k = clamp(i, 0, D.length - 1); words(); press = calm() ? 1 : 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { clearInterval(timer); timer = 0; go.textContent = k >= D.length - 1 ? "Test again" : "Run the test"; };
    const run = () => { met = true; show(0); go.textContent = "Stop"; timer = setInterval(() => { show(k + 1); if (k >= D.length - 1) stop(); }, 1050); };
    go.addEventListener("click", () => { if (timer) stop(); else run(); }); slider.max = D.length - 1; slider.addEventListener("input", () => { met = true; if (timer) stop(); show(+slider.value); stop(); });
    new IntersectionObserver(es => { const v = es[es.length - 1].isIntersecting; if (v && !met && !calm()) run(); else if (!v && timer) stop(); }, { threshold: .4 }).observe(canvas);
    addEventListener("resize", draw); words(); draw(); (document.fonts ? document.fonts.load('700 16px "Chakra Petch"') : Promise.resolve()).then(draw); trav._marks = { show(i) { met = true; if (timer) stop(); k = i; press = 1; words(); draw(); stop(); }, diag };
  }
})();

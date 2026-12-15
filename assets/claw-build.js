/* The claw building itself, in 3D. Same part files and pivots as the playable machine (claw3d.js):
   rod, plate, sliding block, two links, two arms and the collar come from the team's SolidWorks file.
   The cylinder, pins, rubber band and ball are modeled here. */
(() => {
  const root = document.querySelector("[data-claw-build]");
  if (!root) return;
  const $ = q => root.querySelector(q), $$ = q => [...root.querySelectorAll(q)];
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const stage = $(".cb-stage"), canvas = $("canvas");
  const fail = why => { root.classList.add("no-3d"); window.modelHelp(stage, why, "../assets/img/claw/claw-3.webp", "The finished claw with its yellow air cylinder", "#prototyping"); };

  const near = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    near.disconnect();
    boot().catch(e => { console.warn("Claw assembly unavailable:", e); fail(e.why || "gl"); });
  }, { rootMargin: "700px 0px" });
  near.observe(root);

  async function boot() {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true }) || canvas.getContext("webgl", { alpha: true });
    if (!gl) throw Object.assign(new Error("no webgl"), { why: "gl" });
    let data;
    try { data = await window.loadModel("../assets/models/claw.bin"); } catch (e) { throw Object.assign(e, { why: "file" }); }

    /* ---- maths ---- */
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, rad = d => d * Math.PI / 180;
    const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
    const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
    const chain = (...m) => m.reduce(mul);
    const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], Sc = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
    const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
    const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
    const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };

    /* ---- shader: soft studio light, printed layer lines, tennis-ball seam ---- */
    const VS = `attribute vec3 aP, aN; uniform mat4 uVP, uM; varying vec3 vN, vW, vO;
      void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vO = aP; vN = mat3(uM) * aN; gl_Position = uVP * w; }`;
    const FS = `precision highp float; varying vec3 vN, vW, vO; uniform vec3 uC, uEye; uniform float uG, uKind, uA;
      void main(){
        if (uKind > 2.5) { float d = length(vO.xz); gl_FragColor = vec4(0.05, 0.035, 0.015, 1.0) * smoothstep(1.0, 0.1, d) * uA; return; }
        vec3 N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0.0) N = -N;
        vec3 c = uC;
        if (uKind > 1.5) { vec3 d = normalize(vO); float s = abs(d.y - 0.42 * sin(2.0 * atan(d.z, d.x))); c = mix(vec3(0.85), c, smoothstep(0.045, 0.085, s)); }
        else if (uKind > 0.5) c *= 0.95 + 0.1 * step(0.5, fract(vO.y * 60.0));
        vec3 L = normalize(vec3(-0.45, 0.8, 0.65)), H = normalize(L + V), R = reflect(-V, N);
        vec3 amb = mix(vec3(0.24, 0.20, 0.15), vec3(0.72, 0.71, 0.69), N.y * 0.5 + 0.5) + max(dot(N, normalize(vec3(0.8, 0.1, 0.5))), 0.0) * vec3(0.34, 0.31, 0.25);
        float spec = pow(max(dot(N, H), 0.0), mix(10.0, 150.0, uG)) * uG * uG * 1.3, fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        float soft = smoothstep(0.35, 0.95, R.y) * 0.10 * uG + fr * 0.16;
        vec3 col = c * (amb + max(dot(N, L), 0.0) * vec3(1.75, 1.66, 1.5)) + spec + soft;
        col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
      }`;
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Object.assign(new Error(gl.getShaderInfoLog(h)), { why: "gl" });
      gl.attachShader(prog, h);
    }
    gl.bindAttribLocation(prog, 0, "aP"); gl.bindAttribLocation(prog, 1, "aN"); gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; ["uVP", "uM", "uC", "uEye", "uG", "uKind", "uA"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);

    /* ---- meshes ---- */
    const rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
    const mesh = (v, ix, color, gloss, kind = 0) => {
      const m = { v: gl.createBuffer(), i: gl.createBuffer(), n: ix.length, c: rgb(color), g: gloss, k: kind };
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); return m;
    };
    const part = {};
    { const d = new DataView(data); let o = 4;
      const NAME = [["tube", "#3a3a41", .55], ["plate", "#303036", .4], ["block", "#303036", .4], ["link", "#3c3c43", .4], ["arm", "#2c2c32", .38], ["collar", "#45454d", .45]];
      for (const [name, color, gloss] of NAME) {
        const nv = d.getUint32(o, true), ni = d.getUint32(o + 4, true); o += 8;
        const p = new Int16Array(data, o, nv * 4); o += nv * 8; const n = new Int8Array(data, o, nv * 4); o += nv * 4;
        const ix = new Uint16Array(data, o, ni); o += ni * 2 + (ni % 2 ? 2 : 0);
        const v = new Float32Array(nv * 6); for (let q = 0; q < nv; q++) v.set([p[q * 4] / 16000, p[q * 4 + 1] / 16000, p[q * 4 + 2] / 16000, n[q * 4] / 127, n[q * 4 + 1] / 127, n[q * 4 + 2] / 127], q * 6);
        part[name] = mesh(v, ix, color, gloss, 1);
      } }
    // round parts, from [radius, height] points
    const lathe = (pts, color, gloss, n = 32) => {
      const v = [], ix = [];
      for (let k = 0; k + 1 < pts.length; k++) {
        const [r0, y0] = pts[k], [r1, y1] = pts[k + 1], l = Math.hypot(y1 - y0, r0 - r1) || 1, nx = (y1 - y0) / l, ny = (r0 - r1) / l;
        for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = v.length / 6; v.push(r0 * c, y0, r0 * s, nx * c, ny, nx * s, r1 * c, y1, r1 * s, nx * c, ny, nx * s); if (j) ix.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); }
      }
      return mesh(v, ix, color, gloss);
    };
    const rod = (r, h, color, gloss, b = .012) => lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], color, gloss);
    const YEL = "#f2c318";
    const g = {
      barrel: rod(.08, .36, YEL, .7), cap: rod(.084, .1, "#17171a", .7), head: rod(.086, .07, YEL, .7), port: rod(.026, .11, YEL, .6, .006), eye: rod(.052, .11, YEL, .6),
      push: rod(.026, .38, "#b9bdc4", .9), clip: rod(.048, .16, "#a3a7ad", .6), knuckle: rod(.044, .09, "#17171a", .6), pin: rod(.03, .21, "#6a6a73", .7), band: rod(.015, 1, "#d9b98a", .3, .002)
    };
    { const v = [], ix = [], n = 30, w = 46; for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) { const a = i / n * Math.PI, b = j / (w - 1) * 2 * Math.PI, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], q = v.length / 6; v.push(...d, ...d); if (i && j) ix.push(q - w - 1, q - w, q, q - w - 1, q, q - 1); } g.ball = mesh(v, ix, "#c9dd2c", .08, 2); }
    g.shade = mesh([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], [0, 1, 2, 0, 2, 3], "#000000", 0, 3);

    /* ---- linkage: pivots measured from the parts ---- */
    const LK = { ux: .2664, px: .1543, rod: .3662, arm: .5379, a0: Math.atan2(.1172, .525) }, OPEN = rad(15.4), GRIP = .085, CYL = { y: .94, z: .3, collar: 1.13 };
    const link = phi => { const a = LK.a0 + phi, hx = LK.ux + LK.arm * Math.sin(a), dy = -Math.sqrt(LK.rod ** 2 - Math.min(hx - LK.px, LK.rod - 1e-4) ** 2); return { h: LK.arm * Math.cos(a) + dy, hx, hy: dy }; };
    const tip = phi => link(phi).h - 1.074 * Math.cos(phi) - .24 * Math.sin(phi);
    const R = .27, BALL = tip(GRIP) + .25, FLOOR = BALL - R;

    /* ---- the build: where each part starts, and when it moves ---- */
    const STEPS = [
      ["Center rod", "Everything hangs from this rod. A plate locks onto the bottom of it.", .02, .16],
      ["Sliding block", "It slides on the rod. Push it down and the claw closes.", .14, .30],
      ["Links and arms", "Each arm pivots on the block, and a short link ties it to the plate.", .28, .58],
      ["Pins", "Small pins let every joint turn.", .54, .68],
      ["Air cylinder", "Air pushes its rod out, which drives the block down.", .66, .88],
      ["Rubber band", "It pulls the claw open again when the air lets go.", .88, 1]
    ];
    const S = { t: calm() ? 1 : 0, goal: null, speed: 0, air: 0, want: 0, phi: OPEN, lift: 0, ball: BALL, vb: 0, held: false, yaw: .5, pitch: .1, spin: 0, squeeze: 0 };
    const go = (a, b) => 1 - ease((S.t - a) / (b - a));            // 1 = far away, 0 = in place
    let list = [];
    const put = (m, M, a = 1) => list.push([m, M, a]);
    function scene() {
      list = [];
      const L = link(S.phi), C = T(0, S.lift, 0), F = RY(Math.PI);
      const plate = go(.02, .16), block = go(.14, .30), links = go(.28, .46), arms = go(.40, .58), pins = go(.54, .68), collar = go(.66, .76), cyl = go(.72, .88), band = go(.88, 1);
      put(part.tube, C);
      put(part.plate, chain(C, T(0, -.62 * plate, 0), RY(plate * 1.6)));
      put(part.block, chain(C, T(0, L.h + 1.35 * block, 0), RY(Math.PI + block * 1.6)));
      for (const side of [T(0, 0, 0), F]) {
        const D = mul(C, side);
        put(part.link, chain(D, T(-(LK.px + L.hx) / 2 - .62 * links, L.hy / 2 - .55 * links, .25 * links), RZ(Math.atan2(L.hx - LK.px, L.hy) + links * 1.1)));
        put(part.arm, chain(D, T(-LK.ux - 1.0 * arms, L.h + .12 * arms, 0), RY(arms * .9), RZ(-S.phi + arms * .3)));
        [[LK.ux, L.h, 0], [LK.px, 0, .12], [L.hx, L.hy, .24]].forEach(([x, y, late]) => { const p = ease(clamp(pins * 1.35 - late, 0, 1)); if (S.t > .42) put(g.pin, chain(D, T(-x, y, (side === F ? -1 : 1) * 1.5 * p), RX(Math.PI / 2), Sc(1 - p * .35, 1, 1 - p * .35)), 1); });
      }
      put(part.collar, chain(C, T(0, CYL.collar + .8 * collar, 0), RY(Math.PI + collar * 2)));
      { const D = chain(C, T(1.15 * cyl, CYL.y + .42 * cyl, CYL.z + .15 * cyl), RZ(-.5 * cyl));
        put(g.barrel, mul(D, T(0, -.15, 0))); put(g.cap, mul(D, T(0, -.375, 0))); put(g.head, mul(D, T(0, .02, 0)));
        put(g.eye, chain(D, T(0, .06, 0), RX(Math.PI / 2)));
        for (const y of [-.01, -.375]) put(g.port, chain(D, T(-.12, y, 0), RZ(Math.PI / 2)));
        const E = cyl > .001 ? chain(D, T(0, L.h - CYL.y - .18 * cyl, 0)) : chain(C, T(0, L.h, CYL.z));
        put(g.push, mul(E, T(0, .2, 0))); put(g.knuckle, chain(E, RX(Math.PI / 2))); put(g.clip, chain(E, T(0, 0, -.04), RX(Math.PI / 2), Sc(.6, 1, .6))); }
      if (S.t > .8) { const x = LK.ux - .03 * Math.cos(S.phi) - .43 * Math.sin(S.phi), y = L.h + .43 * Math.cos(S.phi), w = Math.max(.1, Math.abs(x) * 2 + .05) * (1 + band * .7);
        for (const z of [-.07, .07]) put(g.band, chain(C, T(0, y, z * (1 + band * 6) + band * .9), RZ(Math.PI / 2), Sc(1, w, 1))); }
      const show = ease((S.t - .8) / .2);
      if (show > .01) put(g.ball, chain(T(0, S.ball, 0), RY(.7), RZ(.5), Sc(R * show, R * show, R * show)));
      put(g.shade, chain(T(0, FLOOR - .01, 0), Sc(1.5, 1, .95)), .3 + .12 * show);
      if (show > .01) { const k = clamp(1 - (S.ball - BALL) * 1.1, .25, 1); put(g.shade, chain(T(0, FLOOR, 0), Sc(R * 1.6 * k, 1, R * 1.3 * k)), .6 * k * show); }
    }
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      scene();
      const out = 1 - ease((S.t - .52) / .4), asp = w / h, tall = Math.max(mix(2.7, 3.65, out), mix(2.1, 3.4, out) / asp), fov = rad(24), dist = tall / 2 / Math.tan(fov / 2), cy = mix(.36, .72, out), cp = Math.cos(S.pitch);
      const eye = [Math.sin(S.yaw) * cp * dist, cy + Math.sin(S.pitch) * dist, Math.cos(S.yaw) * cp * dist];
      const f = 1 / Math.tan(fov / 2), n = .5, r = 40, P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0];
      const VP = chain(P, T(0, 0, -dist), RX(S.pitch), RY(-S.yaw), T(0, -cy, 0));
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, eye); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const pass of [0, 1]) {
        if (pass) { gl.enable(gl.BLEND); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
        for (const [m, M, a] of list) {
          if ((m.k === 3) !== !!pass) continue;
          gl.uniformMatrix4fv(U.uM, false, M); gl.uniform3fv(U.uC, m.c); gl.uniform1f(U.uG, m.g); gl.uniform1f(U.uKind, m.k); gl.uniform1f(U.uA, a);
          gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
        }
      }
      gl.depthMask(true);
    }

    /* ---- controls ---- */
    const slider = $("input[type=range]"), name = $(".cb-now b"), say = $(".cb-now span"), steps = $(".cb-steps"), build = $("[data-cb=build]"), pump = $("[data-cb=pump]"), vent = $("[data-cb=vent]"), gauge = $(".cb-air i");
    STEPS.forEach(([n, , , b], i) => { const x = document.createElement("button"); x.type = "button"; x.textContent = n; x.addEventListener("click", () => { hush(); move(i === STEPS.length - 1 ? 1 : b - .005, 1.1); }); steps.append(x); });
    const tabs = [...steps.children];
    let shown = "", raf = 0, last = 0, inView = false, demo = 0, met = false;
    const hush = () => { met = true; clearTimeout(demo); demo = 0; };
    const move = (to, secs) => { S.goal = to; S.speed = Math.abs(to - S.t) / Math.max(.2, secs); if (to < .98) letGo(); wake(); };
    const letGo = () => { S.want = 0; };
    const squeeze = () => { if (S.t < .99) return; S.want = Math.min(5, S.want + 1); S.squeeze = 1; wake(); };
    function labels() {
      const k = STEPS.findLastIndex ? Math.max(0, STEPS.findLastIndex(s => S.t >= s[2] + .03)) : 0, done = S.t > .995;
      const key = !done ? "s" + k : S.held && S.lift > .1 ? "held" : S.want >= 5 ? "shut" : S.want ? "air" + S.want : "done";
      if (key === shown) return;
      shown = key;
      const [a, b] = !done ? STEPS[k] : key === "held" ? ["Got it", "In testing it grabbed 93% of the time."] : S.want ? ["Closing", `Pump ${S.want} of 5. The cylinder pushes the block down and the arms swing in.`] : ["Ready", "Now pump some air and grab the ball."];
      name.textContent = a; say.textContent = b;
      tabs.forEach((t, i) => { t.classList.toggle("past", done || i < k); t.classList.toggle("on", !done && i === k); if (!done && i === k) t.setAttribute("aria-current", "step"); else t.removeAttribute("aria-current"); });
      build.textContent = done ? "Take it apart" : "Put it together"; pump.disabled = !done || S.want >= 5; vent.disabled = !done || !S.want;
      slider.setAttribute("aria-valuetext", a);
    }

    /* ---- one frame ---- */
    function step(dt) {
      let busy = false;
      if (S.goal !== null) { const d = S.goal - S.t, m = S.speed * dt; if (Math.abs(d) <= m) { S.t = S.goal; S.goal = null; } else { S.t += Math.sign(d) * m; } slider.value = Math.round(S.t * 1000); busy = true; }
      // air: each pump pushes the block down a little more, letting go drops it all
      S.air += clamp(S.want - S.air, -9 * dt, 5 * dt);
      const phi = mix(OPEN, GRIP, ease(S.air / 5)); S.phi = phi;
      S.held = S.held ? S.want > 0 : S.air > 4.95;
      const up = S.held && S.want >= 5 ? .34 : 0; S.lift += clamp((up - S.lift) * 4, -1.6, .55) * dt;
      if (S.held) { S.ball = BALL + S.lift; S.vb = 0; } else if (S.ball > BALL || S.vb) { S.vb -= 9.8 * dt; S.ball += S.vb * dt; if (S.ball < BALL) { S.ball = BALL; S.vb = S.vb < -.5 ? -S.vb * .5 : 0; } }
      gauge.style.width = S.air / 5 * 100 + "%";
      busy ||= Math.abs(S.want - S.air) > .001 || Math.abs(up - S.lift) > .002 || S.ball > BALL + .001;
      if (!drag) { S.yaw += S.spin * dt; S.spin *= Math.exp(-3 * dt); if (Math.abs(S.spin) > .01) busy = true; if (!calm()) { S.yaw += Math.cos(performance.now() / 2600) * .0016 * dt * 60; busy = true; } }
      labels(); return busy;
    }
    function frame(now) { raf = 0; const dt = Math.min(.05, Math.max(0, (now - last) / 1000 || 0)); last = now; const busy = step(dt); draw(); if (inView && (busy || drag)) raf = requestAnimationFrame(frame); }
    const wake = () => { if (!raf && inView) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    slider.addEventListener("input", () => { hush(); S.goal = null; S.t = slider.value / 1000; if (S.t < .98) letGo(); wake(); });
    build.addEventListener("click", () => { hush(); if (S.t > .995) move(0, 2.6); else move(1, 5 * (1 - S.t) + .4); });
    pump.addEventListener("click", () => { hush(); squeeze(); }); vent.addEventListener("click", () => { hush(); letGo(); wake(); });
    let drag = null;
    canvas.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* optional */ } wake(); });
    canvas.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; S.yaw -= dx * .009; S.spin = -dx * .25; S.pitch = clamp(S.pitch + dy * .006, -.25, .9); });
    const drop = () => { drag = null; }; canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
    addEventListener("resize", () => { if (inView) wake(); });
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); inView = false; cancelAnimationFrame(raf); fail("lost"); });

    // the first time you reach it: build, pump five times, pick up the ball
    const later = (ms, fn) => { demo = setTimeout(() => { if (!met) fn(); }, ms); };
    const tour = () => { move(1, 6); later(6900, function again() { squeeze(); if (S.want < 5) later(380, again); }); };
    let began = false;
    new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; if (inView) { wake(); if (!began && !calm() && !met) { began = true; later(500, tour); } } else { cancelAnimationFrame(raf); raf = 0; } }, { threshold: .35 }).observe(stage);
    slider.value = Math.round(S.t * 1000); labels(); draw();
    root.classList.add("ready"); root.clawBuild = { S, move, squeeze, letGo, draw };
  }
})();

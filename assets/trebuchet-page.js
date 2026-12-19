/* Trebuchet page: the opening, the frame-by-frame comparison and the launch panel.
   The machine is modeled from the launch videos. treb-sim.js works out how it moves. */
(() => {
  const SIM = window.trebSim; if (!SIM) return;
  const { H, long: L1, short: L2, link: LC, plate: PR, ball: BR } = SIM.SIZE, DEG = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  /* ---- maths ---- */
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const chain = (...m) => m.reduce(mul), T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));

  /* ---- geometry: one list of corners per moving piece, with color, gloss and wood grain baked in ---- */
  class Shape {
    constructor() { this.v = []; this.i = []; this.mat("#ffffff"); }
    mat(c, gloss = .2, kind = 0) { this.c = rgb(c); this.g = gloss; this.k = kind; return this; }
    p(x, y, z, n, t) { this.v.push(x, y, z, ...n, t[0], t[1], t[2], this.k, ...this.c, this.g); return this.v.length / 14 - 1; }
    q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    // box with small beveled edges; grain runs along axis g
    box(x, y, z, sx, sy, sz, g = 0, b = .0035) {
      const h = [sx / 2, sy / 2, sz / 2], id = {}, o = [x, y, z], off = (x * 7.3 + z * 3.1 + y) % 5;
      for (let m = 0; m < 8; m++) { const s = [m & 1 ? 1 : -1, m & 2 ? 1 : -1, m & 4 ? 1 : -1]; for (let a = 0; a < 3; a++) { const w = s.map((v, k) => v * (h[k] - (k === a ? 0 : b))), n = [0, 0, 0]; n[a] = s[a]; id[m * 3 + a] = this.p(o[0] + w[0], o[1] + w[1], o[2] + w[2], n, [w[g] + off, w[(g + 1) % 3], w[(g + 2) % 3]]); } }
      for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, w = 1 << (a + 2) % 3; for (const s of [0, 1 << a]) this.q(id[s * 3 + a], id[(s | u) * 3 + a], id[(s | u | w) * 3 + a], id[(s | w) * 3 + a]); const A = (a + 1) % 3, B = (a + 2) % 3; for (const m of [0, 1 << A, 1 << B, 1 << A | 1 << B]) this.q(id[m * 3 + A], id[(m | 1 << a) * 3 + A], id[(m | 1 << a) * 3 + B], id[m * 3 + B]); }
      for (let m = 0; m < 8; m++) this.i.push(id[m * 3], id[m * 3 + 1], id[m * 3 + 2]);
      return this;
    }
    // flat outline in x,y pushed out in z; "edge" colors the cut sides
    slab(P, z, t, edge) {
      const keep = [this.c, this.g, this.k];
      for (const s of [-1, 1]) { const f = P.map(([x, y]) => this.p(x, y, z + s * t / 2, [0, 0, s], [x, y, s])); for (let k = 1; k + 1 < P.length; k++) this.i.push(f[0], f[k], f[k + 1]); }
      if (edge) this.mat(...edge);
      P.forEach(([x, y], k) => { const [X, Y] = P[(k + 1) % P.length], n = unit([Y - y, x - X, 0]), l = Math.hypot(X - x, Y - y); this.q(this.p(x, y, z - t / 2, n, [0, 0, 0]), this.p(X, Y, z - t / 2, n, [l, 0, 0]), this.p(X, Y, z + t / 2, n, [l, t, 0]), this.p(x, y, z + t / 2, n, [0, t, 0])); });
      [this.c, this.g, this.k] = keep; return this;
    }
    // turned part on a z axis from [radius, z] points
    turn(x, y, z, P, n = 28) {
      for (let k = 0; k + 1 < P.length; k++) { const [r0, a0] = P[k], [r1, a1] = P[k + 1], l = Math.hypot(a1 - a0, r0 - r1) || 1, nr = (a1 - a0) / l, na = (r0 - r1) / l; let pa, pb; for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), A = this.p(x + r0 * c, y + r0 * s, z + a0, [nr * c, nr * s, na], [0, 0, 0]), B = this.p(x + r1 * c, y + r1 * s, z + a1, [nr * c, nr * s, na], [0, 0, 0]); if (j) this.q(pa, A, B, pb); pa = A; pb = B; } }
      return this;
    }
    rod(x, y, z, r, h, n = 16) { return this.turn(x, y, z, [[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], n); }
  }
  const PINE = ["#cda173", .16, 1], FIR = ["#c99676", .16, 1], AMBER = ["#b87f45", .2, 1], OSB = ["#a98257", .1, 2], STEEL = ["#b9bdc4", .85, 0], IRON = ["#1b1c1f", .42, 0];
  function machine() {
    const frame = new Shape(), arm = new Shape(), fork = new Shape(), ball = new Shape(), cord = new Shape(), pouch = new Shape(), flat = new Shape(), post = new Shape();
    frame.mat("#4b4d50", .12).box(0, .008, 0, .82, .016, .38, 0);
    for (const s of [-1, 1]) {
      frame.mat(...PINE).box(0, H / 2 + .02, s * .132, .089, H + .02, .038, 1);
      for (const x of [-1, 1]) frame.box(x * .235, .05, s * .132, .14, .068, .038, 0);
      // side panel: strand board, painted black on the outside
      const P = [[-.345, .016], [.345, .016], [.05, .565], [-.05, .565]];
      frame.mat(...OSB).slab(P, s * .1045, .008, OSB).mat("#15171a", .22).slab(P, s * .1095, .002, OSB);
      frame.mat("#c9d23a", .2).box(-.1, .15, s * .1112, .007, .2, .0012, 1, .0004).box(.12, .19, s * .1112, .1, .007, .0012, 0, .0004).box(.165, .13, s * .1112, .007, .12, .0012, 1, .0004);
      frame.mat(...STEEL).rod(0, H, s * .157, .014, .008, 6);
    }
    frame.mat(...STEEL).rod(0, H, 0, .0058, .33);
    frame.mat(...OSB).box(0, .022, 0, .16, .012, .2, 2);
    arm.mat(...FIR).box((L1 - L2) / 2, 0, 0, L1 + L2 + .05, .089, .038, 0).mat(...STEEL).rod(0, 0, 0, .013, .05, 18).rod(L1 - .01, .02, 0, .004, .075).rod(L1 + .012, .046, 0, .0035, .05);
    // the fork: two bent sides the arm can pass between, a tongue, and a plate on each face
    const C = [[-.04, -.006], [.125, .031], [.335, .008]], W = .037, side = [[C[0][0], C[0][1] - W], [C[1][0] + .008, C[1][1] - W], [C[2][0], C[2][1] - W], [C[2][0], C[2][1] + W], [C[1][0] - .008, C[1][1] + W], [C[0][0], C[0][1] + W]];
    fork.mat(...AMBER); for (const s of [-1, 1]) fork.slab(side, s * .034, .022, AMBER);
    fork.slab([[.245, -.018], [.46, -.034], [.46, .026], [.245, .048]], 0, .046, AMBER);
    fork.mat(...STEEL).rod(0, 0, 0, .0055, .11).rod(0, 0, .05, .012, .008, 6).rod(0, 0, -.05, .012, .008, 6);
    for (const s of [-1, 1]) { const f = a => a.map(([r, z]) => [r, s * z]); fork.mat(...IRON).turn(LC, 0, s * .034, f([[0, 0], [PR * .96, 0], [PR, .004], [PR, .02], [PR * .95, .024], [PR * .86, .024], [PR * .8, .016], [PR * .44, .015], [PR * .4, .023], [0, .023]]), 40); }
    fork.mat(...STEEL).rod(LC, 0, 0, .0075, .17).rod(LC, 0, .07, .016, .012, 6).rod(LC, 0, -.07, .016, .012, 6);
    const orb = (m, n = 22) => { let last; for (let i = 0; i <= n; i++) { const row = []; for (let j = 0; j <= n * 2; j++) { const a = i / n * Math.PI, b = j / n * Math.PI, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; row.push(m.p(...d, d, d)); if (i && j) m.q(last[j - 1], last[j], row[j], row[j - 1]); } last = row; } return m; };
    orb(ball.mat("#c4dc22", .06, 4)); orb(pouch.mat("#1a1a1d", .25), 12);
    cord.mat("#26262a", .2); for (let j = 0; j <= 8; j++) { const a = j / 4 * Math.PI, c = Math.cos(a), s = Math.sin(a), A = cord.p(c, 0, s, [c, 0, s], [0, 0, 0]), B = cord.p(c, 1, s, [c, 0, s], [0, 1, 0]); if (j) cord.q(A - 2, A, B, B - 2); }
    flat.mat("#17130c", 0, 3); const a = flat.p(-1, 0, -1, [0, 1, 0], [0, 0, 0]); flat.p(-1, 0, 1, [0, 1, 0], [0, 0, 0]); flat.p(1, 0, 1, [0, 1, 0], [0, 0, 0]); flat.p(1, 0, -1, [0, 1, 0], [0, 0, 0]); flat.q(a, a + 1, a + 2, a + 3);
    post.mat("#dfb45d", .7).box(0, .5, 0, 1, 1, 1, 1, .02);
    return { frame, arm, fork, ball, cord, pouch, flat, post };
  }

  const VS = `attribute vec3 aP, aN; attribute vec4 aT, aC; uniform mat4 uVP, uM; varying vec3 vN, vW, vO; varying vec4 vT, vC;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vO = aP; vT = aT; vC = aC; vN = mat3(uM) * aN; gl_Position = uVP * w; }`;
  const FS = `precision highp float; varying vec3 vN, vW, vO; varying vec4 vT, vC; uniform vec3 uEye; uniform vec4 uTint; uniform float uFlat, uLines, uSpot;
    float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      if (uFlat > 0.5) { gl_FragColor = vec4(uTint.rgb * uTint.a, uTint.a); return; }
      vec3 c = mix(vC.rgb, uTint.rgb, uTint.a); float g = vC.a, k = vT.w;
      if (k > 2.5 && k < 3.5) {
        float d = length(vec2(vW.x * 0.8, vW.z)), lit = exp(-d * d * uSpot);
        vec3 f = c * (0.85 + 0.3 * n(vW.xz * 60.0)) * (0.35 + 3.4 * lit);
        if (uLines > 0.5) { float w = fwid(vW.x), big = abs(fract(vW.x / 5.0 + 0.5) - 0.5) * 5.0, sm = abs(fract(vW.x + 0.5) - 0.5), on = step(-0.3, vW.x);
          f += on * vec3(0.55, 0.36, 0.11) * (smoothstep(w * 1.6 + 0.012, 0.0, big) * 0.8 + smoothstep(w * 1.4 + 0.006, 0.0, sm) * 0.16 * smoothstep(0.12, 0.0, w)); }
        float fade = uLines > 0.5 ? smoothstep(9.0, 1.5, abs(vW.z)) * smoothstep(-9.0, -1.0, vW.x) : smoothstep(2.6, 0.4, d);
        gl_FragColor = vec4(pow(f, vec3(1.0 / 2.2)) * fade, fade); return; }
      vec3 N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0.0) N = -N;
      if (k > 3.5) { vec3 d = normalize(vO); float s = abs(d.y - 0.42 * sin(2.0 * atan(d.z, d.x))); c = mix(vec3(0.86), c * (0.85 + 0.3 * n(vO.xy * 30.0)), smoothstep(0.045, 0.085, s)); }
      else if (k > 1.5) { vec2 p = vT.xy * 22.0; float a = n(p * vec2(1.0, 2.4)), b = n(p.yx * vec2(1.0, 2.6) + 9.0); c *= 0.55 + 0.75 * max(smoothstep(0.35, 0.75, a), smoothstep(0.4, 0.8, b) * 0.85) + 0.12 * n(p * 5.0); }
      else if (k > 0.5) { float w = n(vec2(vT.x * 4.0, vT.y * 26.0 + vT.z * 14.0)) * 2.2; float r = 0.5 + 0.5 * sin((vT.y * 170.0 + vT.z * 90.0 + w * 5.0)); c *= 0.80 + 0.26 * r * r + 0.10 * n(vec2(vT.x * 12.0, vT.y * 260.0)); }
      vec3 L = normalize(vec3(-0.45, 0.85, 0.55)), Hh = normalize(L + V), R = reflect(-V, N);
      vec3 amb = mix(vec3(0.20, 0.16, 0.11), vec3(0.62, 0.60, 0.57), N.y * 0.5 + 0.5) + max(dot(N, normalize(vec3(0.85, 0.15, -0.5))), 0.0) * vec3(0.85, 0.58, 0.24);
      float sp = pow(max(dot(N, Hh), 0.0), mix(10.0, 150.0, g)) * g * g * 1.4, fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 col = c * (amb + max(dot(N, L), 0.0) * vec3(1.85, 1.72, 1.5)) + sp + smoothstep(0.35, 0.95, R.y) * 0.12 * g + fr * 0.10;
      col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }`;

  // one 3D view. draw(state, camera): state = { pose, ball, trail, marks }
  function view(canvas, opt = {}) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true, stencil: true }) || canvas.getContext("webgl", { alpha: true, stencil: true }); if (!gl) throw Object.assign(new Error("no webgl"), { why: "gl" });
    const der = gl.getExtension("OES_standard_derivatives"), prog = gl.createProgram(), fs = der ? "#extension GL_OES_standard_derivatives : enable\n" + FS.replace("void main", "float fwid(float x){ return fwidth(x); }\nvoid main") : FS.replace("void main", "float fwid(float x){ return 0.02; }\nvoid main");
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Object.assign(new Error(gl.getShaderInfoLog(q)), { why: "gl" }); gl.attachShader(prog, q); }
    ["aP", "aN", "aT", "aC"].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); gl.useProgram(prog); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    const U = {}; ["uVP", "uM", "uEye", "uTint", "uFlat", "uLines", "uSpot"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    const g = {}; for (const [n, s] of Object.entries(machine())) { const m = g[n] = { v: gl.createBuffer(), i: gl.createBuffer(), n: s.i.length }; gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.i), gl.STATIC_DRAW); }
    const LIT = unit([-.45, .85, .55]), SHADOW = [1, 0, 0, 0, -LIT[0] / LIT[1], 0, -LIT[2] / LIT[1], 0, 0, 0, 1, 0, 0, .003, 0, 1];
    const put = (m, M, tint) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.v); [[3, 0], [3, 12], [4, 24], [4, 40]].forEach(([n, o], i) => gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, o)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.uniformMatrix4fv(U.uM, false, M); gl.uniform4fv(U.uTint, tint || [0, 0, 0, 0]); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
    const bar = (a, b, r) => { const d = sub(b, a), l = len(d) || 1e-5, y = d.map(v => v / l), x = unit(cross(y, Math.abs(y[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), z = cross(x, y); return [x[0] * r, x[1] * r, x[2] * r, 0, d[0], d[1], d[2], 0, z[0] * r, z[1] * r, z[2] * r, 0, ...a, 1]; };
    let vp = null; const me = { gl, vp: () => vp };
    me.draw = (st, cam) => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const k = Math.min(devicePixelRatio || 1, 2, (opt.cap || 1700) / w), W = Math.round(w * k), Hh = Math.round(h * k); if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; }
      const asp = w / h, fov = (cam.fov || 24) * DEG, dist = cam.h / 2 / Math.tan(fov / 2), cp = Math.cos(cam.pitch), eye = [cam.t[0] + Math.sin(cam.yaw) * cp * dist, Math.max(.04, cam.t[1] + Math.sin(cam.pitch) * dist), cam.t[2] + Math.cos(cam.yaw) * cp * dist];
      const z = unit(sub(eye, cam.t)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(fov / 2), near = Math.max(.05, dist * .05), far = dist * 6 + 60, P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0], V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
      vp = chain(T(cam.sx || 0, cam.sy || 0, 0), P, V);
      const [th, cx, cy, bx, by] = st.pose, c = Math.cos(th), s = Math.sin(th), hx = -L2 * c, hy = H - L2 * s, list = [];
      list.push([g.frame, S(1, 1, 1)], [g.arm, mul(T(0, H, 0), RZ(th))], [g.fork, mul(T(hx, hy, 0), RZ(Math.atan2(cy - hy, cx - hx)))]);
      // sling: two cords from the tip to the pouch. slack cord lies on the arm, then hangs
      const tip = [(L1 - .005) * c - .02 * s, H + (L1 - .005) * s + .02 * c], gap = Math.hypot(bx - tip[0], by - tip[1]), loose = Math.sqrt(Math.max(0, SLING(st) - gap) * gap * .375), lay = ease((th / DEG + 60) / 70);
      for (const q of [-1, 1]) { let a = null; for (let j = 0; j <= 10; j++) { const u = j / 10, e = 4 * u * (1 - u) * loose, b = [mix(tip[0], bx, u) + (-s * e * .42) * lay, mix(tip[1], by, u) + (c * e * .42 + .012 * 4 * u * (1 - u)) * lay - e * (1 - lay), q * mix(.032, .02, u)]; if (a) list.push([g.cord, bar(a, b, .0022)]); a = b; } }
      list.push([g.pouch, chain(T(bx, by - BR * .25, 0), S(.03, .017, .03))]);
      const B = st.ball === undefined ? [bx, by] : st.ball; if (B) list.push([g.ball, chain(T(B[0], B[1], 0), RZ(B[0] * 3 + .5), S(BR, BR, BR))]);
      for (const [mx, hot] of st.marks || []) list.push([g.post, chain(T(mx, 0, 0), S(.035 * cam.h / 3, .16 * cam.h / 3, .035 * cam.h / 3)), hot ? null : [.32, .28, .2, 1]]);
      gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uLines, opt.lines ? 1 : 0); gl.uniform1f(U.uSpot, opt.lines ? .16 : .75); gl.uniform1f(U.uFlat, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); if (!opt.bare) put(g.flat, opt.lines ? chain(T(60, 0, 0), S(80, 1, 10)) : S(4, 1, 4));
      gl.uniform1f(U.uFlat, 1); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); if (!opt.bare) for (const [m, M] of list) put(m, mul(SHADOW, M), [0, 0, 0, .5]); gl.disable(gl.STENCIL_TEST);
      gl.uniform1f(U.uFlat, 0); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); for (const [m, M, t] of list) put(m, M, t);
      if (st.trail && st.trail.length > 1) { gl.uniform1f(U.uFlat, 1); gl.enable(gl.BLEND); gl.depthMask(false); const n = st.trail.length, r = .005 * Math.max(1, cam.h / 2.2); for (let j = 1; j < n; j++) put(g.cord, bar([...st.trail[j - 1], 0], [...st.trail[j], 0], r), [.94, .72, .32, (st.dim ?? 1) * (opt.lines ? .85 : .15 + .75 * j / n)]); gl.depthMask(true); gl.disable(gl.BLEND); }
    };
    const SLING = st => st.sling || SIM.SIZE.sling;
    // where a point of the scene lands on the page, in CSS pixels
    me.at = (x, y, z = 0) => { const q = i => vp[i] * x + vp[4 + i] * y + vp[8 + i] * z + vp[12 + i], w = q(3); return [(q(0) / w + 1) / 2 * canvas.clientWidth, (1 - q(1) / w) / 2 * canvas.clientHeight]; };
    return me;
  }

  if (/still/.test(location.search)) window.trebView = view;      // used once to make the homepage picture
  // run fn(dt) each frame while the box is on screen
  const live = (box, fn, start) => { let on = false, raf = 0, last = 0; const tick = now => { raf = requestAnimationFrame(tick); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; fn(dt); }; new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting; if (on && !raf) { start && start(); last = performance.now(); raf = requestAnimationFrame(tick); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }, { threshold: .05 }).observe(box); };
  const soon = (box, fn) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin: "500px 0px" }); o.observe(box); };
  const base = SIM.run(), REL = base.rel.t, trail = (sim, t, n, span) => { const o = []; for (let k = 0; k <= n; k++) { const s = t - span * (1 - k / n); if (s < .12) continue; const b = sim.ball(s) || (s <= sim.rel.t ? sim.pose(s).slice(3, 5) : null); if (b) o.push(b); } return o; };
  const turned = th => Math.round((20 * DEG - th) / DEG);

  /* ---- opening ---- */
  const hero = document.querySelector(".tb-hero");
  if (hero) {
    const $ = q => hero.querySelector(q), box = $(".tb-view"), num = $(".tb-turn b"), fire = $("[data-tb=fire]"), slow = $("[data-tb=slow]"); let v;
    try { v = view($("canvas"), { cap: 1600 }); hero.classList.add("ready"); } catch (e) { hero.classList.add("no-3d"); console.warn(e); }
    if (v) {
      const still = calm(); let t = still ? REL - .06 : 0, mode = still ? "held" : "wait", hold = 1.1, crawl = true, drag = null, yaw = 0, pit = 0, tyaw = 0, tpit = 0, shown = -1;
      const cam = () => { const tall = box.clientWidth < 860, yawn = Math.PI + .5 + yaw; return tall ? { t: [0, .62, 0], yaw: yawn, pitch: .13 + pit, h: 2.45, sx: .0, sy: .14 } : { t: [0, .66, 0], yaw: yawn, pitch: .11 + pit, h: 1.92, sx: .3, sy: .0 }; };
      const go = () => { t = 0; mode = "swing"; };
      live(box, dt => {
        yaw += (tyaw - yaw) * Math.min(1, dt * 8); pit += (tpit - pit) * Math.min(1, dt * 8);
        if (mode === "wait") { hold -= dt; if (hold <= 0) go(); }
        else if (mode === "swing") { const near = clamp((t - .1) / .2, 0, 1) * clamp((REL + .12 - t) / .1, 0, 1); t += dt * (crawl ? mix(.75, .22, near) : 1); if (t > 2.4) { mode = "back"; hold = 0; } }
        else if (mode === "back") { hold += dt / 1.5; t = 2.4 * (1 - ease(hold)); if (hold >= 1) { t = 0; mode = "wait"; hold = 1.6; } }
        const back = mode === "back", pose = base.pose(t), rel = t >= REL && !back;
        v.draw({ pose, ball: back ? null : rel ? base.ball(t) : undefined, trail: back ? null : trail(base, t, 34, .34), dim: 1 - clamp((t - REL - .5) / .4, 0, 1) }, cam());
        const n = turned(base.pose(Math.min(t, REL))[0]); if (n !== shown) { shown = n; num.textContent = n + "°"; }
      });
      fire.addEventListener("click", go); slow.addEventListener("click", () => { crawl = !crawl; slow.setAttribute("aria-pressed", crawl); });
      const c = $("canvas"); c.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY, tyaw, tpit]; c.setPointerCapture(e.pointerId); }); c.addEventListener("pointermove", e => { if (drag) { tyaw = clamp(drag[2] - (e.clientX - drag[0]) * .006, -1.1, 1.1); tpit = clamp(drag[3] + (e.clientY - drag[1]) * .004, -.1, .6); } }); ["pointerup", "pointercancel"].forEach(n => c.addEventListener(n, () => { drag = null; }));
      hero.trebState = { v, seek: s => { t = s; mode = "held"; }, go };
    }
  }

  /* ---- our throw, frame by frame ---- */
  const cmp = document.querySelector("[data-tb-compare]");
  if (cmp) soon(cmp, () => {
    const $ = q => cmp.querySelector(q), N = 24, T0 = .2, T1 = 1.12, OFF = .14, photo = $(".tb-photo"), range = $("input"), play = $(".mv-go"), say = $(".mv-say"), steps = [...cmp.querySelectorAll("[data-at]")]; let v, t = 0, on = false, done = false, dir = 1;
    try { v = view($("canvas"), { cap: 1100 }); } catch (e) { cmp.classList.add("no-3d"); }
    const paint = () => { const i = Math.round(t * (N - 1)), s = Math.max(0, T0 + (T1 - T0) * i / (N - 1) - OFF); photo.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 100 / 3}%`; if (v) v.draw({ pose: base.pose(s), ball: s >= REL ? base.ball(s) : undefined }, { t: [.11, .61, 0], yaw: .02, pitch: .05, h: 1.26, fov: 30 }); const k = steps.reduce((a, b, j) => t >= +b.dataset.at - .02 ? j : a, 0); steps.forEach((b, j) => b.setAttribute("aria-pressed", j === k)); say.textContent = steps[k].dataset.say; range.value = Math.round(t * 1000); play.textContent = on ? "Pause" : "Play"; };
    live(cmp, dt => { if (on) { t += dt / 5.5; if (t >= 1) { t = 1; on = false; } } paint(); }, () => { if (!done && !calm()) { done = true; t = 0; on = true; } });
    range.addEventListener("input", () => { on = false; t = range.value / 1000; }); play.addEventListener("click", () => { if (on) on = false; else { if (t >= 1) t = 0; on = true; } }); steps.forEach(b => b.addEventListener("click", () => { on = false; t = +b.dataset.at; }));
    cmp.trebState = { seek: x => { on = false; t = x; } };
  });

  /* ---- fire it yourself ---- */
  const lab = document.querySelector("[data-tb-lab]");
  if (lab) soon(lab, () => {
    const $ = q => lab.querySelector(q), $$ = q => [...lab.querySelectorAll(q)], field = $(".tb-field"), tags = $(".tb-tags"), out = n => $(`[data-out=${n}]`), ins = $$("input[data-in]"), say = $(".mv-say"); let v;
    try { v = view($("canvas"), { lines: true, cap: 1500 }); } catch (e) { window.modelHelp && window.modelHelp(field, e.why || "gl", "../assets/video/trebuchet-outdoor-poster.webp", "Our trebuchet outdoors", "#fire"); return; }
    const read = () => Object.fromEntries(ins.map(i => [i.dataset.in, +i.value])), unitOf = { cw: x => x.toFixed(1) + " kg", sling: x => Math.round(x * 100) + " cm", aim: x => x + "°" };
    let sim = SIM.run(read()), t = 0, go = false, landed = false, best = 0, shots = [], cam = { t: [.15, .62, 0], h: 1.75 };
    const label = () => ins.forEach(i => { i.closest("label").querySelector("b").textContent = unitOf[i.dataset.in](+i.value); });
    const ready = () => { sim = SIM.run(read()); t = 0; go = landed = false; ["range", "speed", "top", "eff"].forEach(n => { out(n).textContent = "–"; }); };
    const fire = () => { ready(); go = true; say.textContent = "The weight drops and the arm whips around the back."; };
    const land = () => { landed = true; const r = sim.range; out("range").textContent = r.toFixed(1) + " m"; out("top").textContent = sim.top.toFixed(1) + " m"; const first = !shots.length, won = r > best + .05; shots = [...shots.slice(-4), r]; if (won) best = r; out("best").textContent = best.toFixed(1) + " m"; say.textContent = first ? "Now change one thing and fire again. Can you beat it?" : won ? "New best. What else can you change?" : `${(best - r).toFixed(1)} m short of your best.`; };
    live(lab, dt => {
      if (go) { const flying = sim.rel && t > sim.rel.t; t += dt * (flying ? 1 : .4); if (sim.rel && t >= sim.rel.t) { out("speed").textContent = sim.rel.speed.toFixed(1) + " m/s"; out("eff").textContent = Math.round(sim.eff * 100) + "%"; if (t >= sim.rel.t + sim.air && !landed) land(); } else if (!sim.rel && t > 2 && !landed) { landed = true; say.textContent = "It never let go. The sling needs a different length or angle."; } if (t > 12) go = false; }
      const b = sim.ball(t), w = field.clientWidth / field.clientHeight, far = b ? Math.max(b[0] + 1.5, 1.2) : 0, want = b ? { x: (far - 1.2) / 2, h: Math.max(1.75, (far + 1.2) * 1.12 / w, sim.top * 1.6 * clamp(b[0] / Math.max(2, sim.range) * 2, 0, 1)) } : { x: .15, h: 1.75 }, k = calm() ? 1 : 1 - Math.exp(-dt * (b ? 5 : 3));
      cam.h = mix(cam.h, want.h, k); cam.t = [mix(cam.t[0], want.x, k), mix(cam.t[1], b ? want.h * .36 : .62, k), 0];
      const path = b ? trail(sim, t, 60, t - sim.rel.t + .12) : t > .1 && sim.rel ? trail(sim, t, 24, .25) : null;
      v.draw({ pose: sim.pose(t), ball: b || undefined, sling: sim.sling, trail: path, marks: shots.map((r, i) => [r, i === shots.length - 1 && landed]) }, { ...cam, yaw: .2, pitch: .13, fov: 26 });
      const px = [...Array(13)].map((_, i) => [i * 5, i * 5 + " m", "m"]), all = px.concat(landed && sim.rel ? [[sim.range, sim.range.toFixed(1) + " m", "hit"]] : []); while (tags.children.length < all.length) tags.append(document.createElement("i")); [...tags.children].forEach((e, i) => { const a = all[i]; if (!a) { e.hidden = true; return; } const hit = a[2] === "hit", [x, y] = v.at(a[0], hit ? .17 * cam.h / 3 : 0, hit ? 0 : 1.1 * cam.h / 4), ok = x > 8 && x < field.clientWidth - 10 && y < field.clientHeight - 8 && (hit || cam.h > 2.6 || a[0] < 1); e.hidden = !ok; if (ok) { if (e.textContent !== a[1]) e.textContent = a[1]; e.className = a[2]; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${hit ? "-130%" : "10%"})`; } });
    });
    ins.forEach(i => i.addEventListener("input", () => { label(); ready(); })); $(".mv-go").addEventListener("click", fire); label(); ready(); out("best").textContent = "–";
    lab.trebState = { fire, seek: s => { go = false; t = s; }, get sim() { return sim; } };
  });
})();

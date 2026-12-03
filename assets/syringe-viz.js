/* Syringe 3D viewer (plain WebGL, no libraries)
   Geometry comes from the original SolidWorks part files.
   Parts sit on a shared axis (Y, tip up, inches in the drawings / metres here). */
(() => {
  const IN = 0.0254;
  // Positions read from the model: scale marks 0 and 20, stopper sealing edge, stopper seated on the plunger
  const MARK0 = 3.5712, PER_ML = 2.72 / 20, SEAL_EDGE = -0.104, SEAT = 4.408;
  const BARREL = [-0.083, 4.14], STOPPER = [-0.307, 0.06], PLUNGER = [-0.003, 4.283];

  const VS = `
    attribute vec3 aPos; attribute vec3 aNor;
    uniform mat3 uRot; uniform vec2 uScale; uniform float uShift, uCenter;
    varying vec3 vN; varying vec3 vL;
    void main() {
      vec3 p = aPos * 0.2 - 0.06; vL = p;
      p.y += uShift - uCenter;
      vec3 q = uRot * p; vN = uRot * aNor;
      gl_Position = vec4(q.xy * uScale, -q.z * 3.0, 1.0);
    }`;
  const FS = `
    precision mediump float;
    varying vec3 vN; varying vec3 vL;
    uniform vec3 uColor; uniform float uGlass, uCut, uLine;
    void main() {
      if (uCut > 0.5 && vL.z > 0.0) discard;
      if (uLine > 0.5) { gl_FragColor = vec4(uColor, uGlass); return; }
      if (uCut > 0.5 && !gl_FrontFacing) {            // cut face: section hatching
        float h = step(0.72, fract((gl_FragCoord.x + gl_FragCoord.y) / 11.0));
        gl_FragColor = vec4(mix(uColor * 0.42, vec3(0.94, 0.81, 0.54), h * 0.8), 1.0); return;
      }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      float d = max(dot(n, normalize(vec3(-0.4, 0.75, 0.6))), 0.0) * 0.7 + max(dot(n, normalize(vec3(0.7, -0.2, 0.5))), 0.0) * 0.25;
      float rim = pow(1.0 - abs(n.z), 2.0);
      float spec = pow(max(dot(reflect(-normalize(vec3(-0.4, 0.75, 0.6)), n), vec3(0.0, 0.0, 1.0)), 0.0), 40.0);
      vec3 c = uColor * (0.28 + d) + spec * 0.35 + vec3(0.87, 0.70, 0.36) * rim * 0.22;
      float a = uGlass < 1.0 ? uGlass + rim * 0.45 + spec * 0.6 : 1.0;
      gl_FragColor = vec4(c, a);
    }`;

  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };

  async function mount(root) {
    const canvas = root.querySelector("canvas");
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) return;
    const res = await fetch(root.dataset.model);
    if (!res.ok) return;
    const buf = await res.arrayBuffer();

    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, "aPos"); gl.bindAttribLocation(prog, 1, "aNor");
    gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; ["uRot", "uScale", "uShift", "uCenter", "uColor", "uGlass", "uCut", "uLine"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

    // file: three parts (barrel, stopper, plunger), each = counts, positions, normals, triangles, edges
    const parts = []; let o = 0;
    const glBuf = (target, data) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    const pad = n => n + (n % 2);
    for (let i = 0; i < 3; i++) {
      const [nv, nt, ne] = new Uint32Array(buf, o, 3); o += 16;
      const pos = glBuf(gl.ARRAY_BUFFER, new Uint16Array(buf, o, nv * 3)); o += pad(nv) * 6 - (nv % 2) * 4;
      const nor = glBuf(gl.ARRAY_BUFFER, new Int8Array(buf, o, nv * 4)); o += nv * 4;
      const tri = glBuf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf, o, nt)); o += pad(nt) * 2;
      const edge = glBuf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf, o, ne)); o += pad(ne) * 2;
      parts.push({ pos, nor, tri, edge, nt, ne });
    }

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = { ml: 10, explode: 0, cut: false, yaw: -0.38, pitch: 0.42 };
    const q = s => root.querySelector(s);
    const ui = { ml: q("[data-syr=ml]"), ex: q("[data-syr=explode]"), cut: q("[data-syr=cut]"), reset: q("[data-syr=reset]"), mlOut: q("[data-out=ml]"), exOut: q("[data-out=explode]"), read: q(".syr-readout") };
    let queued = false, userTouched = false;

    function size() {
      const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }

    function draw() {
      queued = false; size();
      const W = canvas.width, H = canvas.height;
      if (W < 2 || H < 2) return;
      // assembled positions from the plunger reading, then spread along the axis
      let stop = MARK0 - st.ml * PER_ML - SEAL_EDGE, plung = stop - SEAT;
      const e = st.explode;
      const stopOut = BARREL[0] - 0.55 - STOPPER[1], plungOut = stopOut + STOPPER[0] - 0.55 - PLUNGER[1];
      stop += (stopOut - stop) * e; plung += (plungOut - plung) * e;
      // frame: ease between a fixed assembled view (full 0-20 mL travel) and the exploded length
      const lo0 = MARK0 - 20 * PER_ML - SEAL_EDGE - SEAT, lo = lo0 + (plungOut - lo0) * e, hi = BARREL[1];
      const c1 = Math.cos(st.yaw), s1 = Math.sin(st.yaw), c2 = Math.cos(st.pitch), s2 = Math.sin(st.pitch);
      const rot = mul(mul([1, 0, 0, 0, c2, -s2, 0, s2, c2], [c1, 0, s1, 0, 1, 0, -s1, 0, c1]), [0, -1, 0, 1, 0, 0, 0, 0, 1]);
      const s = Math.min(1.84 / ((hi - lo) * IN), 1.7 / (1.9 * IN) * (H / W)) * 1;   // clip units per metre, horizontally
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix3fv(U.uRot, false, [rot[0], rot[3], rot[6], rot[1], rot[4], rot[7], rot[2], rot[5], rot[8]]);
      gl.uniform2f(U.uScale, s, s * W / H);
      gl.uniform1f(U.uCenter, (hi + lo) / 2 * IN); gl.uniform1f(U.uCut, st.cut ? 1 : 0);

      const bind = (p, shift) => {
        gl.uniform1f(U.uShift, shift * IN);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
      };
      const fill = (p, col, glass) => { gl.uniform1f(U.uLine, 0); gl.uniform3fv(U.uColor, col); gl.uniform1f(U.uGlass, glass); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.tri); gl.drawElements(gl.TRIANGLES, p.nt, gl.UNSIGNED_SHORT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); };
      const lines = (p, col, a) => { gl.uniform1f(U.uLine, 1); gl.uniform3fv(U.uColor, col); gl.uniform1f(U.uGlass, a); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.edge); gl.drawElements(gl.LINES, p.ne, gl.UNSIGNED_SHORT, 0); };
      const [barrel, stopper, plunger] = parts, gold = [0.87, 0.71, 0.36];
      gl.disable(gl.CULL_FACE); gl.depthMask(true);
      bind(plunger, plung); fill(plunger, [0.86, 0.84, 0.78], 1); lines(plunger, [0.35, 0.29, 0.16], 0.8);
      bind(stopper, stop); fill(stopper, [0.55, 0.54, 0.55], 1); lines(stopper, gold, 0.7);
      bind(barrel, 0);
      if (st.cut) { fill(barrel, [0.62, 0.7, 0.76], 1); lines(barrel, gold, 0.7); }
      else {
        gl.depthMask(false); gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT); fill(barrel, [0.75, 0.82, 0.88], 0.08);
        gl.cullFace(gl.BACK); fill(barrel, [0.75, 0.82, 0.88], 0.12);
        gl.disable(gl.CULL_FACE); lines(barrel, gold, 0.85); gl.depthMask(true);
      }
    }
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

    function sync() {
      if (ui.ml) ui.ml.value = st.ml;
      if (ui.ex) ui.ex.value = Math.round(st.explode * 100);
      if (ui.mlOut) ui.mlOut.textContent = st.ml.toFixed(1) + " mL";
      if (ui.exOut) ui.exOut.textContent = Math.round(st.explode * 100) + "%";
      if (ui.cut) ui.cut.setAttribute("aria-pressed", st.cut);
      if (ui.read) {
        const travel = st.ml * PER_ML, vol = Math.PI / 4 * 0.753 * 0.753 * travel * 16.387064;
        ui.read.innerHTML = `Scale reading <b>${st.ml.toFixed(1)} mL</b> · Travel <b>${travel.toFixed(3)} in</b> · Bore area × travel <b>${vol.toFixed(2)} mL</b>`;
      }
      ask();
    }
    ui.ml?.addEventListener("input", () => { userTouched = true; st.ml = +ui.ml.value; sync(); });
    ui.ex?.addEventListener("input", () => { userTouched = true; st.explode = +ui.ex.value / 100; sync(); });
    ui.cut?.addEventListener("click", () => { userTouched = true; st.cut = !st.cut; sync(); });
    ui.reset?.addEventListener("click", () => { userTouched = true; Object.assign(st, { ml: 10, explode: 0, cut: false, yaw: -0.38, pitch: 0.42 }); sync(); });

    let drag = null;
    canvas.addEventListener("pointerdown", e => { userTouched = true; drag = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* optional */ } });
    canvas.addEventListener("pointermove", e => {
      if (!drag) return;
      st.yaw += (e.clientX - drag[0]) * 0.008; st.pitch = Math.max(-1.5, Math.min(1.5, st.pitch + (e.clientY - drag[1]) * 0.008));
      drag = [e.clientX, e.clientY]; ask();
    });
    ["pointerup", "pointercancel"].forEach(t => canvas.addEventListener(t, () => { drag = null; }));
    if ("ResizeObserver" in window) new ResizeObserver(ask).observe(canvas); else addEventListener("resize", ask);

    root.classList.add("ready");
    const fb = q("[data-fallback]"); if (fb) fb.hidden = true;
    sync();

    // first view: show the parts apart, then slide them together
    if (!reduce && "IntersectionObserver" in window) {
      st.explode = 1; sync();
      const io = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setTimeout(() => {
          const t0 = performance.now();
          (function step(now) {
            if (userTouched) return;
            const p = Math.min(1, Math.max(0, (now - t0) / 1800));
            st.explode = 1 - (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2); sync();
            if (p < 1) requestAnimationFrame(step);
          })(t0);
        }, 900);
      }, { threshold: 0.35 });
      io.observe(canvas);
    }
    root._syr = { set(v) { userTouched = true; Object.assign(st, v); sync(); draw(); }, state: st };
  }

  document.querySelectorAll("[data-syringe]").forEach(el => mount(el).catch(() => { /* the still image stays visible */ }));
})();

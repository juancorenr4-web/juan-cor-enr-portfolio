/* Syringe 3D viewer (plain WebGL, no libraries)
   Geometry comes from the original SolidWorks part files.
   Parts sit on a shared axis (Y, tip up, inches in the drawings / metres here). */
(() => {
  const IN = 0.0254;
  // Positions read from the model: scale marks 0 and 20, stopper sealing edge, stopper seated on the plunger
  const MARK0 = 3.5712, PER_ML = 2.72 / 20, SEAL_EDGE = -0.104, SEAT = 4.408;
  const CONE = [3.6, 3.728];                 // inside of the barrel: where the bore starts to narrow, and where the tip channel begins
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
    uniform vec3 uColor; uniform float uGlass, uCut, uLine, uFluid, uTime;
    void main() {
      if (uCut > 0.5 && vL.z > 0.0) discard;
      if (uFluid > 1.5) { gl_FragColor = vec4(uColor, smoothstep(0.70, 0.80, 1.0 - abs(normalize(vN).z))); return; }   // drawing style: only the outline of round parts
      if (uFluid > 0.5) {                              // liquid: soft light, fresnel edge, slow shimmer
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float d = max(dot(n, normalize(vec3(-0.4, 0.75, 0.6))), 0.0);
        float round = min(1.0, length(vN));            // sloped faces are sent with short normals: no edge glow there, so the cone matches the barrel
        float rim = pow(1.0 - abs(n.z), 2.5) * round * round;
        d = mix(0.42, d, round);
        float sh = 0.05 * sin(vL.y * 900.0 - uTime * 2.2) + 0.04 * sin(vL.x * 1400.0 + uTime * 1.3);
        vec3 c = uColor * (0.55 + d * 0.55 + sh) + rim * 0.25;
        gl_FragColor = vec4(c, min(1.0, uGlass + rim * 0.3 + (1.0 - round) * 0.1)); return;
      }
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
      float w = length(vL.xz);
      if (uFluid > 0.2 && vL.y > 0.0914 && vL.y < 0.0947 && (vL.y < 0.0937 || w < 0.0033)) a *= 0.5;     // glass over the liquid in the shoulder cone: keep it clear, so the color shows
      gl_FragColor = vec4(c, a);
    }`;

  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };

  async function mount(root) {
    const canvas = root.querySelector("canvas");
    const help = why => { root.classList.remove("ready"); root.classList.add("no-3d"); window.modelHelp(root.querySelector(".syr-view"), why, root.querySelector("[data-fallback]").getAttribute("src"), "The syringe: barrel, rubber stopper and plunger", "#fill"); };
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false }) || canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false }) || canvas.getContext("experimental-webgl");
    if (!gl) { help("gl"); return; }
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (root.classList.contains("syr-full")) document.querySelector("[data-syr=full]")?.click(); help("lost"); });
    let buf; try { buf = await window.loadModel(root.dataset.model); } catch (e) { help("file"); return; }

    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, "aPos"); gl.bindAttribLocation(prog, 1, "aNor");
    gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; ["uRot", "uScale", "uShift", "uCenter", "uColor", "uGlass", "uCut", "uLine", "uFluid", "uTime"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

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

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
    // fluids you can load; colour is linear RGB, a = opacity
    const FLUIDS = {
      none: { name: "Empty", c: [0, 0, 0], a: 0 },
      water: { name: "Water", c: [0.25, 0.6, 1.0], a: 0.6 },
      saline: { name: "Saline 0.9%", c: [0.7, 0.86, 0.98], a: 0.45 },
      lipid: { name: "IV lipid emulsion", c: [0.97, 0.93, 0.8], a: 0.9 },
      dye: { name: "Gold dye", c: [0.95, 0.68, 0.2], a: 0.62 }
    };
    // data-solo: show one part by itself (0 barrel, 1 stopper, 2 plunger), slowly rolling
    const solo = "solo" in root.dataset, RANGE = [[BARREL[0], BARREL[1], 0.8], [STOPPER[0], STOPPER[1], 0.42], [PLUNGER[0], PLUNGER[1], 0.5]];
    const st = { ml: 10, explode: 0, cut: false, yaw: -0.38, pitch: 0.42, fluid: "water", zoom: 1, stream: 0, part: solo ? +root.dataset.solo : -1, roll: 0.35 };
    if ("wipe" in root.dataset) Object.assign(st, { wipe: +root.dataset.wipe, explode: 0.85, fluid: "none", yaw: -0.5, pitch: 0.36 });   // homepage: a drawing on the left of the line, the solid model on the right
    const q = s => root.querySelector(s);
    const ui = { ml: q("[data-syr=ml]"), ex: q("[data-syr=explode]"), cut: q("[data-syr=cut]"), reset: q("[data-syr=reset]"), mlOut: q("[data-out=ml]"), exOut: q("[data-out=explode]"), read: q(".syr-readout"),
      draw: q("[data-syr=draw]"), push: q("[data-syr=push]"), full: q("[data-syr=full]"), fluids: [...root.querySelectorAll("[data-fluid]")], hud: q(".syr-hud") };

    // liquid: outlines of [height, radius] turned around the barrel axis and capped at both ends, rebuilt each frame
    const fl = { pos: gl.createBuffer(), nor: gl.createBuffer(), n: 0 };
    // section view: the flat face of the liquid where it is sliced, fitted around the stopper's cone nose
    const NOSE = 0.164;
    function face(shape, seal) {
      const P = [], N = [], pk = v => (v * IN + 0.06) / 0.2, at = y => { for (let k = 1; k < shape.length; k++) { const [a, p] = shape[k - 1], [b, q] = shape[k]; if (y <= b) return p + (q - p) * (y - a) / (b - a); } return 0; }, nose = y => Math.max(0, 0.3875 * (1 - (y - seal) / NOSE)), top = shape[shape.length - 1][0];
      const ys = [...shape.map(([y]) => y), seal + NOSE].filter(y => y <= top).sort((a, b) => a - b);
      for (let k = 1; k < ys.length; k++) { const a = ys[k - 1], b = ys[k]; if (b - a < 1e-4) continue; const oa = at(a), ob = at(b), ia = Math.min(oa, nose(a)), ib = Math.min(ob, nose(b));
        for (const s of [-1, 1]) for (const [r, y] of [[ia, a], [oa, a], [ob, b], [ia, a], [ob, b], [ib, b]]) { P.push(pk(s * r), pk(y), pk(-0.0005)); N.push(0, 0, 1); } }
      gl.bindBuffer(gl.ARRAY_BUFFER, fl.pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, fl.nor); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(N), gl.DYNAMIC_DRAW); fl.n = P.length / 3;
    }
    function liquid(shapes) {
      const P = [], N = [], SEG = 48, pk = v => (v + 0.06) / 0.2, v = (x, y, z, nx, ny, nz) => { P.push(pk(x), pk(y), pk(z)); N.push(nx, ny, nz); };
      shapes.forEach(shape => {
        const S = shape.filter(([y], k) => !k || y > shape[k - 1][0] + 1e-4).map(([y, r]) => [y * IN, r * IN]), last = S.length - 1; if (last < 1) return;
        for (let i = 0; i < SEG; i++) {
          const a0 = i / SEG * Math.PI * 2, a1 = (i + 1) / SEG * Math.PI * 2, x0 = Math.cos(a0), z0 = Math.sin(a0), x1 = Math.cos(a1), z1 = Math.sin(a1);
          for (let k = 0; k < last; k++) {
            const [A, R] = S[k], [B, Q] = S[k + 1], l = Math.hypot(B - A, R - Q) * (Math.abs(R - Q) > 1e-6 ? 5 : 1), c = (B - A) / l, u = (R - Q) / l;
            v(R * x0, A, R * z0, x0 * c, u, z0 * c); v(R * x1, A, R * z1, x1 * c, u, z1 * c); v(Q * x1, B, Q * z1, x1 * c, u, z1 * c);
            v(R * x0, A, R * z0, x0 * c, u, z0 * c); v(Q * x1, B, Q * z1, x1 * c, u, z1 * c); v(Q * x0, B, Q * z0, x0 * c, u, z0 * c);
          }
          const [A, R] = S[0], [B, Q] = S[last];
          v(0, A, 0, 0, -1, 0); v(R * x1, A, R * z1, 0, -1, 0); v(R * x0, A, R * z0, 0, -1, 0);
          v(0, B, 0, 0, 1, 0); v(Q * x0, B, Q * z0, 0, 1, 0); v(Q * x1, B, Q * z1, 0, 1, 0);
        }
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, fl.pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, fl.nor); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(N), gl.DYNAMIC_DRAW);
      fl.n = P.length / 3;
    }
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
      const lo0 = MARK0 - 20 * PER_ML - SEAL_EDGE - SEAT, [pl, ph, pr] = solo ? RANGE[st.part] : [0, 0, 0], lo = solo ? pl : lo0 + (plungOut - lo0) * e, hi = solo ? ph : BARREL[1];
      const c1 = Math.cos(st.yaw), s1 = Math.sin(st.yaw), c2 = Math.cos(st.pitch), s2 = Math.sin(st.pitch);
      let rot = mul(mul([1, 0, 0, 0, c2, -s2, 0, s2, c2], [c1, 0, s1, 0, 1, 0, -s1, 0, c1]), [0, -1, 0, 1, 0, 0, 0, 0, 1]);
      if (solo) { const cr = Math.cos(st.roll), sr = Math.sin(st.roll); rot = mul(rot, [cr, 0, sr, 0, 1, 0, -sr, 0, cr]); }
      const s = solo ? Math.min(1.5 / ((hi - lo) * IN), 1.15 / (2 * pr * IN) * (H / W)) : Math.min(1.84 / ((hi - lo) * IN), 1.7 / (1.9 * IN) * (H / W)) * st.zoom;   // clip units per metre, horizontally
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
      if (solo) {
        const p = parts[st.part]; bind(p, 0);
        if (st.part) { fill(p, st.part === 1 ? [0.5, 0.49, 0.5] : [0.86, 0.84, 0.78], 1); lines(p, st.part === 1 ? gold : [0.35, 0.29, 0.16], 0.8); }
        else { gl.depthMask(false); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); fill(p, [0.75, 0.82, 0.88], 0.1); gl.cullFace(gl.BACK); fill(p, [0.75, 0.82, 0.88], 0.16); gl.disable(gl.CULL_FACE); lines(p, gold, 0.9); gl.depthMask(true); }
        // where the two ends of the part land on screen, so the page can draw its dimension lines
        const d = W / canvas.clientWidth, k = s * IN * W / 2 / d, half = (hi - lo) / 2, at = y => [W / d / 2 + rot[1] * y * k, H / d / 2 - rot[4] * y * k];
        root.dispatchEvent(new CustomEvent("syr-draw", { detail: { a: at(-half), b: at(half), inch: k } }));
        return;
      }
      if (st.wipe != null) {
        const x = Math.round(W * st.wipe), all = [[plunger, plung], [stopper, stop], [barrel, 0]]; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, x, H);
        gl.colorMask(false, false, false, false); all.forEach(([p, s]) => { bind(p, s); fill(p, gold, 1); }); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.uniform1f(U.uFluid, 2); all.forEach(([p, s]) => { bind(p, s); fill(p, [0.97, 0.93, 0.84], 1); }); gl.uniform1f(U.uFluid, 0); gl.depthFunc(gl.LESS);
        all.forEach(([p, s]) => { bind(p, s); lines(p, [0.97, 0.93, 0.84], 0.95); }); gl.scissor(x, 0, Math.max(1, W - x), H);
        const d = W / canvas.clientWidth, k = s * IN * W / 2 / d, mid = (hi + lo) / 2, at = y => [W / d / 2 + rot[1] * (y - mid) * k, H / d / 2 - rot[4] * (y - mid) * k];
        root.dispatchEvent(new CustomEvent("syr-draw", { detail: { a: at(BARREL[0]), b: at(BARREL[1]), inch: k } }));
      }
      bind(plunger, plung); fill(plunger, [0.86, 0.84, 0.78], 1); lines(plunger, [0.35, 0.29, 0.16], 0.8);
      bind(stopper, stop); fill(stopper, [0.55, 0.54, 0.55], 1); lines(stopper, gold, 0.7);
      // liquid between the stopper's sealing edge and the tip, plus the nozzle channel and any stream
      // (in section view the barrel is solid, so it goes first and the liquid sits in front of it)
      if (st.cut) { bind(barrel, 0); fill(barrel, [0.62, 0.7, 0.76], 1); lines(barrel, gold, 0.7); }
      const F = FLUIDS[st.fluid], show = F.a * Math.max(0, 1 - e * 5);
      if (show > 0.01) {
        const seal = MARK0 - st.ml * PER_ML, shapes = [];
        // one body of liquid: straight bore, the cone at the shoulder, then the channel out through the tip
        if (st.ml > 0.05) shapes.push([[seal, 0.373], [CONE[0], 0.373], [CONE[1], 0.046], [BARREL[1] - 0.004, 0.046]]);
        if (st.stream > 0.01) shapes.push([[BARREL[1], 0.04], [BARREL[1] + 0.3, 0.026], [BARREL[1] + 0.3 + 2.1 * st.stream, 0.024]]);
        if (st.cut && shapes[0] && st.ml > 0.05) face(shapes[0], seal); else liquid(shapes);
        gl.uniform1f(U.uShift, 0); gl.uniform1f(U.uFluid, 1); gl.uniform1f(U.uLine, 0); gl.uniform1f(U.uTime, performance.now() / 1000);
        gl.uniform3fv(U.uColor, F.c); gl.uniform1f(U.uGlass, show);
        gl.bindBuffer(gl.ARRAY_BUFFER, fl.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, fl.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.depthMask(show > 0.8); gl.drawArrays(gl.TRIANGLES, 0, fl.n); gl.depthMask(true);
        gl.uniform1f(U.uFluid, 0);
      }
      if (!st.cut) {
        bind(barrel, 0); gl.uniform1f(U.uFluid, show > 0.01 && st.ml > 0.05 ? 0.3 : 0);
        gl.depthMask(false); gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT); fill(barrel, [0.75, 0.82, 0.88], 0.08);
        gl.cullFace(gl.BACK); fill(barrel, [0.75, 0.82, 0.88], 0.12);
        gl.disable(gl.CULL_FACE); gl.uniform1f(U.uFluid, 0); lines(barrel, gold, 0.85); gl.depthMask(true);
      }
      gl.disable(gl.SCISSOR_TEST);
    }
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

    function sync() {
      if (ui.ml) ui.ml.value = st.ml;
      if (ui.ex) ui.ex.value = Math.round(st.explode * 100);
      if (ui.mlOut) ui.mlOut.textContent = st.ml.toFixed(1) + " mL";
      if (ui.exOut) ui.exOut.textContent = Math.round(st.explode * 100) + "%";
      if (ui.cut) ui.cut.setAttribute("aria-pressed", st.cut);
      ui.fluids.forEach(b => b.setAttribute("aria-pressed", b.dataset.fluid === st.fluid));
      const travel = st.ml * PER_ML, vol = Math.PI / 4 * 0.753 * 0.753 * travel * 16.387064;
      if (ui.read) ui.read.innerHTML = `Scale reading <b>${st.ml.toFixed(1)} mL</b> · Travel <b>${travel.toFixed(3)} in</b> · Bore area × travel <b>${vol.toFixed(2)} mL</b>`;
      root.style.setProperty("--ml", (st.ml / 20).toFixed(4)); root.dataset.now = st.fluid;
      if (ui.hud) ui.hud.innerHTML = `<b>${st.ml.toFixed(1)}<small> mL</small></b><span>${st.fluid === "none" ? "Air" : FLUIDS[st.fluid].name}</span><i style="--f:${(st.ml / 20 * 100).toFixed(1)}%"></i>`;
      ask();
    }

    // animated draw / push; the shimmer keeps redrawing while liquid is on screen
    let anim = 0;
    function run(to, ms) {
      cancelAnimationFrame(anim); userTouched = true; st.explode = 0;
      const from = st.ml, t0 = performance.now(), pushing = to < from;
      (function step(now) {
        const p = Math.min(1, (now - t0) / ms), k = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        st.ml = from + (to - from) * k;
        if (pushing && st.fluid !== "none") st.stream = Math.min(1, p * 4) * (p < 0.92 ? 1 : (1 - p) / 0.08);
        sync();
        if (p < 1) anim = requestAnimationFrame(step); else { st.stream = 0; sync(); }
      })(t0);
    }
    ui.draw?.addEventListener("click", () => run(20, reduce ? 1 : 2200 * (20 - st.ml) / 20 + 300));
    ui.push?.addEventListener("click", () => run(0, reduce ? 1 : 2000 * st.ml / 20 + 300));
    ui.fluids.forEach(b => b.addEventListener("click", () => { st.fluid = b.dataset.fluid; userTouched = true; sync(); }));
    let shimmer = false, drag = null;
    function tick() { if (!shimmer) return; if (solo) { if (!drag) st.roll += 0.006; ask(); } else if (st.fluid !== "none" && st.ml > 0 && st.explode < 0.2) ask(); requestAnimationFrame(tick); }
    if (!reduce && "IntersectionObserver" in window) new IntersectionObserver(es => { const was = shimmer; shimmer = es[0].isIntersecting; if (shimmer && !was) tick(); }).observe(canvas);

    // full screen: real fullscreen where allowed, otherwise a fixed overlay
    function setFull(on) {
      root.classList.toggle("syr-full", on); document.documentElement.classList.toggle("syr-lock", on);
      ui.full?.setAttribute("aria-pressed", on); if (ui.full) ui.full.lastChild.textContent = on ? "Exit full screen" : "Full screen";
      st.zoom = 1; ask();
    }
    ui.full?.addEventListener("click", () => {
      const on = !root.classList.contains("syr-full");
      if (on && root.requestFullscreen) root.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setFull(on);
    });
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && root.classList.contains("syr-full")) setFull(false); });
    addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("syr-full") && !document.fullscreenElement) setFull(false); });
    canvas.addEventListener("wheel", e => { if (!root.classList.contains("syr-full")) return; e.preventDefault(); st.zoom = Math.max(0.6, Math.min(3, st.zoom * Math.exp(-e.deltaY * 0.0015))); ask(); }, { passive: false });
    ui.ml?.addEventListener("input", () => { userTouched = true; st.ml = +ui.ml.value; sync(); });
    ui.ex?.addEventListener("input", () => { userTouched = true; st.explode = +ui.ex.value / 100; sync(); });
    ui.cut?.addEventListener("click", () => { userTouched = true; st.cut = !st.cut; sync(); });
    ui.reset?.addEventListener("click", () => { userTouched = true; cancelAnimationFrame(anim); Object.assign(st, { ml: 10, explode: 0, cut: false, yaw: -0.38, pitch: 0.42, zoom: 1, stream: 0 }); sync(); });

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
    if (!solo && st.wipe == null && !reduce && "IntersectionObserver" in window) {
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

  document.querySelectorAll("[data-syringe]").forEach(el => mount(el).catch(e => { console.warn("Syringe view unavailable:", e); el.classList.remove("ready"); el.classList.add("no-3d"); window.modelHelp(el.querySelector(".syr-view"), "gl", el.querySelector("[data-fallback]").getAttribute("src"), "The syringe: barrel, rubber stopper and plunger", "#fill"); }));
})();

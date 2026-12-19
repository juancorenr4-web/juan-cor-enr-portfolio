/* Physics of the trebuchet on case-studies/trebuchet.html.
   It is a whipper: the counterweight starts on top, hinged to the short end of the arm, and the arm starts out front.
   Sizes were measured off the outdoor launch video, using the 3.5 in face of a 2x4 as the ruler. The weights are the ones that best match the arm, frame by frame (about 10 degrees off on average).
   Three moving bodies (arm, counterweight, ball) joined by a hinge and a string that can only pull, stepped 6000 times a second.
   x points at the target, y is up, metres, kilograms, seconds. Angles are measured up from the target side. */
window.trebSim = (() => {
  const SIZE = { H: .62, long: .54, short: .12, link: .39, sling: .62, plate: .066, ball: .033 };
  const G = 9.81, FORK = .3, POUCH = .02, AIR = 1.05, CD = .55, FOLD = 46 * Math.PI / 180;
  const rad = d => d * Math.PI / 180;

  // p: cw = counterweight kg, m = ball kg, sling = metres, aim = launch angle in degrees
  function run(p = {}) {
    const ARM = p.arm ?? .7, cw = p.cw ?? 1.1, m = p.m ?? .058, Ls = p.sling ?? SIZE.sling, aim = rad(p.aim ?? 42), { H, long: L1, short: L2, link: Lc } = SIZE;
    const span = L1 + L2, com = span / 2 - L2, I = ARM * (span * span / 12 + com * com) + FORK / 2 * L2 * L2, Mc = cw + FORK / 2;
    const dt = 1 / 6000, KEEP = 10, out = [];
    let th = rad(20), w = 0, cx, cy, cu = 0, cv = 0, bx = .03, by = H + .06, bu = 0, bv = 0, mb = m + POUCH, held = true, freed = false, rel = null, t = 0;
    { const hx = -L2 * Math.cos(th), hy = H - L2 * Math.sin(th), a = rad(66); cx = hx + Lc * Math.cos(a); cy = hy + Lc * Math.sin(a); }
    const energy = () => { const s = Math.sin(th); return .5 * I * w * w + ARM * G * com * s - FORK / 2 * G * L2 * s + .5 * Mc * (cu * cu + cv * cv) + Mc * G * cy + (held ? mb * G * by : .5 * mb * (bu * bu + bv * bv) + mb * G * by); };
    const e0 = energy(); let drift = 0;
    for (let n = 0; t < 2.6; n++) {
      if (n % KEEP === 0) out.push([th, cx, cy, bx, by]);
      let c = Math.cos(th), s = Math.sin(th);
      w += (-ARM * G * com * c + FORK / 2 * G * L2 * c) / I * dt; cv -= G * dt;
      if (rel) { w *= 1 - .9 * dt; cu *= 1 - .5 * dt; cv *= 1 - .5 * dt; bu *= 1 - 1.5 * dt; bv *= 1 - 1.5 * dt; }
      if (!held) bv -= G * dt;
      // hinge: counterweight stays Lc from the short end. string: ball stays within Ls of the tip
      const rhx = -L2 * c, rhy = -L2 * s, rtx = L1 * c, rty = L1 * s;
      let nx = cx - rhx, ny = cy - H - rhy, d1 = Math.hypot(nx, ny); nx /= d1; ny /= d1;
      let sx = bx - rtx, sy = by - H - rty, d2 = Math.hypot(sx, sy); sx /= d2; sy /= d2;
      const j1 = -(nx * -rhy + ny * rhx), j2 = -(sx * -rty + sy * rtx);            // how each constraint feels the arm turning
      const taut = d2 >= Ls - 1e-5; if (taut) held = false;
      const tx = -ny, ty = nx, fold = Math.atan2(Math.sin(Math.atan2(ny, nx) - th - FOLD), Math.cos(Math.atan2(ny, nx) - th - FOLD)), shut = fold <= 0 && !freed;
      if (th < rad(-100)) freed = true;                                            // past here the arm has passed through the fork
      const wb = held ? 0 : 1 / mb, j3 = (-(tx * -rhy + ty * rhx)) / Lc - 1;
      const k1 = 1 / Mc + j1 * j1 / I, k2 = wb + j2 * j2 / I, k3 = 1 / (Mc * Lc * Lc) + j3 * j3 / I, b1 = .15 / dt * (d1 - Lc), b2 = .15 / dt * (d2 - Ls), b3 = .1 / dt * fold; let l2 = 0, l3 = 0;
      for (let q = 0; q < 16; q++) {
        let l = -(cu * nx + cv * ny + j1 * w + b1) / k1; cu += l * nx / Mc; cv += l * ny / Mc; w += j1 * l / I;
        if (taut) { l = Math.min(0, l2 - (bu * sx + bv * sy + j2 * w + b2) / k2) - l2; l2 += l; bu += l * sx * wb; bv += l * sy * wb; w += j2 * l / I; }
        if (shut) { l = Math.max(0, l3 - ((cu * tx + cv * ty) / Lc + j3 * w + b3) / k3) - l3; l3 += l; cu += l * tx / Lc / Mc; cv += l * ty / Lc / Mc; w += j3 * l / I; }
      }
      th += w * dt; cx += cu * dt; cy += cv * dt; if (!held) { bx += bu * dt; by += bv * dt; } t += dt;
      if (held && th < rad(-45)) held = false;
      if (!rel) drift = Math.max(drift, Math.abs(energy() - e0));
      // the ball leaves when it is heading for the target at the chosen angle, past the top of the swing
      if (!rel && !held && bu > 0 && by > H + L1 * .8 && Math.atan2(bv, bu) <= aim && th < rad(-180)) { rel = { t, x: bx, y: by, u: bu, v: bv, th, speed: Math.hypot(bu, bv), angle: Math.atan2(bv, bu) / rad(1) }; mb = POUCH; }
    }
    // flight with air drag on a tennis ball
    const fly = []; let range = 0, top = 0, air = 0;
    if (rel) {
      let { x, y, u, v } = rel; const k = .5 * AIR * CD * Math.PI * SIZE.ball ** 2 / m, h = 1 / 600;
      for (let n = 0; n < 6000 && y > SIZE.ball; n++) { fly.push([x, y]); const q = k * Math.hypot(u, v); u -= q * u * h; v -= (G + q * v) * h; x += u * h; y += v * h; top = Math.max(top, y); }
      fly.push([x, SIZE.ball]); range = x; air = fly.length / 600;
    }
    const pick = (list, s) => { const f = Math.max(0, Math.min(list.length - 1.001, s * 600)), i = Math.floor(f), k = f - i, a = list[i], b = list[i + 1] || a; return a.map((q, j) => q + (b[j] - q) * k); };
    const y0 = out[0][2]; const eff = rel ? .5 * m * rel.speed ** 2 / (cw * G * (y0 - pick(out, rel.t)[2])) : 0;
    return { rel, eff, range, top, air, drift: drift / Math.abs(e0), sling: Ls, cw, pose: s => pick(out, s), ball: s => (!rel || s < rel.t ? null : pick(fly, s - rel.t)), length: out.length / 600 };
  }
  return { run, SIZE };
})();

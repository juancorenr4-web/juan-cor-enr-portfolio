/* Project schedule chart + rack-and-pinion timeline (no dependencies). To change a date, edit ROWS here
   and the matching data-from / date text in timeline.html. */
(() => {
  // [id, label, kind, start, end, tags, note]; end null = still going. Months are 1-12.
  const ROWS = [
    ["pharmacy", "Pharmacy technician", "work", [2022, 6], null, "", "Hospital pharmacy, Grand Junction"],
    ["degree", "Engineering degree", "school", [2024, 8], [2028, 5], "", "CU Boulder, through the CMU partnership"],
    ["syringe", "Syringe CAD", "", [2024, 11], [2024, 12.4], "cad", "SolidWorks parts and drawings"],
    ["trebuchet", "Trebuchet", "", [2025, 2], [2025, 3], "build testing analysis", "1st of 25 teams"],
    ["claw", "Claw machine", "", [2025, 3], [2025, 6], "cad build testing", "1st place, team of 5"],
    ["steel", "Carburized steel", "", [2025, 11], [2025, 12], "testing analysis", "31 → 60 HRC"],
    ["mustang", "Mustang drag study", "", [2026, 8], [2026, 12], "cad testing analysis", "Wind tunnel and CFD"],
    ["shpe", "SHPE convention", "", [2026, 10], [2026, 11], "", "Indianapolis"],
    ["jump", "MATLAB problems", "", [2026, 11], [2026, 12], "analysis", "5 problems, 1 jump model"],
    ["next", "Internship: open", "open", [2027, 5], [2027, 9], "", "Summer 2027, 10 to 12 weeks"]
  ];
  const T = (y, m) => y * 12 + m - 1, d = new Date(), NOW = T(d.getFullYear(), d.getMonth() + 1) + d.getDate() / 31;
  const MS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mo = t => MS[Math.floor(t) % 12] + " " + Math.floor(Math.floor(t) / 12);
  const span = (a, b) => { const n = Math.max(1, Math.round(b - a)), y = Math.floor(n / 12), m = n % 12; return (y ? y + " yr" : "") + (y && m ? " " : "") + (m ? m + " mo" : ""); };
  const RANGES = { all: [T(2022, 4), T(2028, 8)], zoom: [T(2024, 7), T(2027, 11)] };
  const GROUPS = { work: "Work", school: "School", "": "Projects", open: "Next" };

  document.querySelectorAll("[data-gantt]").forEach(g => {
    const base = g.dataset.gantt;
    let groupSeen = "";
    const rows = ROWS.map(([id, label, kind, s, e, , note], i) => {
      const a = T(...s), b = e ? T(...e) : NOW, grp = GROUPS[kind];
      const head = grp !== groupSeen ? `<p class="gantt-group">${(groupSeen = grp)}</p>` : "";
      const when = kind === "work" ? `${mo(a)} – now` : kind === "open" ? `${mo(a)} – ${mo(b - .01)}` : Math.round(b - a) <= 1 ? mo(a) : `${mo(a)} – ${mo(b - .01)}`;
      let inner = "";
      if (kind === "work") inner = `${span(a, NOW)} and counting`;
      if (kind === "school") inner = `${Math.round((NOW - a) / (b - a) * 100)}% done`;
      return `${head}<a href="${base}#${id}" data-row="${id}" data-a="${a}" data-b="${b}" data-kind="${kind}" style="--i:${i}">
        <span class="gantt-label"><b>${label}</b><small>${note}</small></span>
        <span class="gantt-track"><span class="gantt-bar ${kind}">${inner ? `<em>${inner}</em>` : ""}</span>${kind === "school" ? `<span class="gantt-bar ahead"></span>` : ""}<span class="gantt-when">${when}</span></span></a>`;
    }).join("");
    const dur = span(T(2022, 6), NOW), deg = Math.round((NOW - T(2024, 8)) / (T(2028, 5) - T(2024, 8)) * 100), days = Math.max(0, Math.ceil((new Date(2027, 4, 17) - d) / 864e5));
    g.innerHTML = `<div class="gantt-top">
        <dl class="gantt-kpis"><div><dt>Working since Jun 2022</dt><dd>${dur}</dd></div><div><dt>Degree</dt><dd>${deg}%</dd></div><div><dt>Projects and events</dt><dd>7</dd></div><div><dt>Internship starts in</dt><dd>${days} days</dd></div></dl>
        <div class="gantt-zoom" role="group" aria-label="Chart range"><button type="button" data-range="zoom" aria-pressed="true">College years</button><button type="button" data-range="all" aria-pressed="false">Since 2022</button></div>
      </div>
      <div class="gantt-rows"><div class="gantt-lines"></div>${rows}</div>
      <div class="gantt-axis" aria-hidden="true"><div></div></div>
      <ul class="gantt-key" aria-hidden="true"><li><i class="k-work"></i>Work</li><li><i class="k-school"></i>School</li><li><i class="k-proj"></i>Project or event</li><li><i class="k-open"></i>Open</li></ul>`;
    const lines = g.querySelector(".gantt-lines"), axis = g.querySelector(".gantt-axis div");
    function draw(r) {
      const [A, B] = RANGES[r], pct = t => (t - A) / (B - A) * 100, clip = t => Math.min(100, Math.max(0, pct(t)));
      g.dataset.range = r;
      g.querySelectorAll("a[data-row]").forEach(row => {
        const a = +row.dataset.a, b = +row.dataset.b, k = row.dataset.kind, bars = row.querySelectorAll(".gantt-bar"), when = row.querySelector(".gantt-when");
        const set = (el, x, y) => { el.style.left = clip(x) + "%"; el.style.width = Math.max(0, clip(y) - clip(x)) + "%"; el.classList.toggle("cut-l", pct(x) < 0); };
        if (k === "school") { set(bars[0], a, Math.min(b, NOW)); set(bars[1], NOW, b); }
        else if (k === "open") set(bars[0], Math.max(a, NOW), b);
        else set(bars[0], a, b);
        const end = clip(b), tw = row.querySelector(".gantt-track").clientWidth || 600, flip = end > 100 - (when.offsetWidth + 24) / tw * 100;
        when.classList.toggle("left", flip); when.style.left = (flip ? clip(Math.max(a, k === "open" ? NOW : a)) : end) + "%";
        when.hidden = k === "work" || k === "school";
      });
      const ticks = []; for (let t = Math.ceil(A / 3) * 3; t <= B; t += 3) ticks.push(t);
      lines.innerHTML = ticks.map(t => `<i class="${t % 12 === 0 ? "yr" : "q"}" style="left:${pct(t)}%"></i>`).join("") + `<i class="now" style="left:${pct(NOW)}%"><b>Today · ${mo(NOW)}</b></i>`;
      axis.innerHTML = ticks.filter(t => t % 12 === 0).map(t => `<i style="left:${pct(t)}%">${t / 12}</i>`).join("");
      g.querySelectorAll("[data-range]").forEach(b => b.setAttribute("aria-pressed", b.dataset.range === r));
    }
    g.querySelectorAll("[data-range]").forEach(b => b.addEventListener("click", () => draw(b.dataset.range)));
    draw("zoom");
    addEventListener("resize", () => draw(g.dataset.range));
  });

  const tl = document.querySelector(".tl");
  if (!tl) return;
  const list = tl.querySelector(".tl-list"), rail = tl.querySelector(".tl-rail"), items = () => [...list.children];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, small = matchMedia("(max-width: 900px)");

  /* ---------- Gear and rack share one module, so the teeth really mesh ---------- */
  const N = 24, NI = 12, PHI = -1.02, f = n => n.toFixed(2);
  function gear(M, N = 24) {
    const rp = M * N / 2, p = 2 * Math.PI / N, pts = [];
    for (let i = 0; i < N; i++) for (const [k, r] of [[-.5, rp - 1.25 * M], [-.26, rp - 1.25 * M], [-.15, rp + M], [.15, rp + M], [.26, rp - 1.25 * M]]) pts.push(f(r * Math.cos((i + k) * p)) + "," + f(r * Math.sin((i + k) * p)));
    let holes = ""; for (let i = 0; N > 12 && i < 8; i++) { const x = rp * .73 * Math.cos(i * Math.PI / 4), y = rp * .73 * Math.sin(i * Math.PI / 4), r = rp * .075; holes += `M${f(x + r)},${f(y)}a${f(r)},${f(r)} 0 1 0 ${f(-2 * r)},0a${f(r)},${f(r)} 0 1 0 ${f(2 * r)},0Z`; }
    return `M${pts.join("L")}Z${holes}`;
  }
  let M, rp, NT;
  const racks = rail.querySelectorAll(".rack"), pin = rail.querySelector(".pinion"), gsvg = pin.querySelector(".drive"), isvg = pin.querySelector(".idler"), gold = rail.querySelector(".rack-gold");
  function draw() {
    // phones use the same gear at a smaller module
    M = small.matches ? 56 / 26 : 8; rp = M * N / 2;
    const p = Math.PI * M, x = 14 + (small.matches ? -7 : 0) + M;                         // pitch line = gear centre - rp
    const root = x - 1.25 * M, tip = x + M, pt = [[0, 0], [root, 0], [root, .24 * p], [tip, .35 * p], [tip, .65 * p], [root, .76 * p], [root, p], [0, p]];
    racks.forEach((r, i) => { r.innerHTML = `<defs><pattern id="rk${i}" width="40" height="${p}" patternUnits="userSpaceOnUse"><path class="${i ? "g" : "b"}" style="stroke:none" d="M${pt.map(q => q.map(f).join()).join("L")}Z"/><path class="${i ? "g" : "b"}" style="fill:none" d="M${pt.slice(1, 7).map(q => q.map(f).join()).join("L")}M.5,0V${p}"/></pattern></defs><rect width="40" height="100%" fill="url(#rk${i})"/>`; });
    const R = rp + M; gsvg.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`);
    const metal = id => `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${-R}" y1="${-R}" x2="${R}" y2="${R}"><stop offset="0" stop-color="#6e5a2c"/><stop offset=".35" stop-color="#2d2616"/><stop offset=".55" stop-color="#8a6f36"/><stop offset="1" stop-color="#1c170d"/></linearGradient></defs>`;
    gsvg.innerHTML = metal("gm") + `<path fill-rule="evenodd" style="fill:url(#gm);stroke-width:${M / 5}" d="${gear(M)}"/><circle r="${rp * .9 - M}"/>`;
    // a 12-tooth idler meshes with the main gear, so it turns the other way at twice the speed
    const r2 = M * NI / 2, R2 = r2 + M, d = rp + r2, cx = rp + M + d * Math.cos(PHI), cy = rp + M + d * Math.sin(PHI);
    isvg.setAttribute("viewBox", `${-R2} ${-R2} ${2 * R2} ${2 * R2}`); isvg.style.cssText = `left:${cx - R2}px;top:${cy - R2}px;width:${2 * R2}px;height:${2 * R2}px`;
    isvg.innerHTML = metal("gi") + `<path fill-rule="evenodd" style="fill:url(#gi);stroke-width:${M / 5}" d="${gear(M, NI)}"/><circle r="${r2 * .42}" style="fill:#080808"/>`;
  }
  draw(); small.addEventListener("change", () => { draw(); layout(); });

  /* ---------- Counter in the hub ---------- */
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const mon = pin.querySelector(".mon"), yr = pin.querySelector(".yr");
  yr.innerHTML = Array(4).fill(`<span>${[...Array(10).keys()].map(n => `<i>${n}</i>`).join("")}</span>`).join("");
  const digits = [...yr.children], pos = pin.querySelector(".pos"); let shown = "";
  // big date in the empty half across from each project card
  items().forEach(el => { if (el.classList.contains("slim")) return; const w = el.querySelector(".tl-when").textContent, y = w.match(/\d{4}/)[0], g = document.createElement("span"); g.className = "tl-ghost"; g.setAttribute("aria-hidden", "true"); g.innerHTML = `<small>${w.replace(y, "").trim()}</small>${y}`; el.append(g); });
  function date(t) {
    t = Math.floor(t + .001); const y = Math.floor(t / 12), key = t + "";
    if (key === shown) return; shown = key;
    mon.textContent = MON[t - y * 12];
    String(y).split("").forEach((n, i) => { digits[i].style.transform = `translateY(${-30 * n}px)`; });
  }

  /* ---------- Roll the gear ---------- */
  let stops = [];
  const layout = () => {
    const top = tl.getBoundingClientRect().top;
    stops = items().map(el => ({ el, y: el.offsetTop + list.offsetTop + 47, t: T(...el.dataset.date.split("-").map(Number)) })).sort((a, b) => a.y - b.y);
    tick();
  };
  function tick() {
    const r = rail.getBoundingClientRect(), g = pin.getBoundingClientRect(), y = g.top + g.height / 2 - r.top;
    if (!still) gsvg.style.transform = `rotate(${y / rp}rad)`;                              // rolls without slipping
    isvg.style.transform = `rotate(${PHI + Math.PI - Math.PI / NI + (PHI - (still ? 0 : y / rp)) * N / NI}rad)`;   // a gap meets each tooth
    gold.style.clipPath = `inset(0 0 ${Math.max(0, r.height - y)}px 0)`;
    let near = stops[0], t = near.t;
    for (let i = 0; i < stops.length; i++) {
      if (Math.abs(stops[i].y - y) < Math.abs(near.y - y)) near = stops[i];
      const a = stops[i], b = stops[i + 1];
      if (y >= a.y) t = b && y < b.y ? a.t + (b.t - a.t) * (y - a.y) / (b.y - a.y) : a.t;
    }
    date(Math.abs(near.y - y) < 46 ? near.t : t);
    stops.forEach(s => s.el.classList.toggle("on", s === near && Math.abs(s.y - y) < 260));
    pos.textContent = String(stops.indexOf(near) + 1).padStart(2, "0") + " / " + stops.length;
  }
  let queued = false;
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; tick(); }); } };
  addEventListener("scroll", ask, { passive: true });
  new ResizeObserver(layout).observe(list);
  layout();

  /* ---------- Run the gear: a hands-free ride through the whole timeline; any touch, wheel or key stops it ---------- */
  const runBtn = document.querySelector("[data-run]"); let ride = 0;
  function stop() { if (!ride) return; cancelAnimationFrame(ride); ride = 0; document.documentElement.style.scrollBehavior = ""; runBtn.setAttribute("aria-pressed", "false"); runBtn.querySelector("span").textContent = "Run the gear"; }
  runBtn?.addEventListener("click", e => {
    e.stopPropagation(); if (ride) return stop();
    document.documentElement.style.scrollBehavior = "auto"; runBtn.setAttribute("aria-pressed", "true"); runBtn.querySelector("span").textContent = "Stop";
    const end = () => rail.getBoundingClientRect().bottom + scrollY - innerHeight * .6, start = stops[0].y + rail.getBoundingClientRect().top + scrollY - innerHeight / 2;
    let y = scrollY < start - 40 || scrollY > end() - 40 ? start : scrollY, last = performance.now();
    (function go(now) {
      const dt = Math.min(50, now - last); last = now;
      // ease off near each card so there's time to read it
      const g = pin.getBoundingClientRect(), at = g.top + g.height / 2 - rail.getBoundingClientRect().top, gap = Math.min(...stops.map(s => Math.abs(s.y - at)));
      y += dt * (.07 + .42 * Math.min(1, gap / 170)); scrollTo(0, y);
      if (y >= end()) stop(); else ride = requestAnimationFrame(go);
    })(last);
  });
  ["wheel", "touchstart", "keydown"].forEach(t => addEventListener(t, e => { if (!(t === "keydown" && e.target === runBtn)) stop(); }, { passive: true }));
  addEventListener("pointerdown", e => { if (!e.target.closest?.("[data-run]")) stop(); });
  if (still && runBtn) runBtn.hidden = true;

  /* ---------- Order and filter ---------- */
  const swap = fn => (document.startViewTransition && !still ? document.startViewTransition(fn) : fn());
  document.querySelectorAll("[data-order]").forEach(b => b.addEventListener("click", () => {
    if (b.getAttribute("aria-pressed") === "true") return;
    document.querySelectorAll("[data-order]").forEach(o => o.setAttribute("aria-pressed", o === b));
    swap(() => { list.append(...items().reverse()); list.querySelectorAll(".reveal").forEach(c => c.classList.add("in")); layout(); });
  }));
  document.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => {
    const want = b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(o => o.setAttribute("aria-pressed", o === b));
    const hit = id => !want || (ROWS.find(r => r[0] === id)?.[5] || "").split(" ").includes(want);
    items().forEach(el => el.classList.toggle("dim", !hit(el.id)));
    document.querySelectorAll("[data-row]").forEach(r => { r.style.opacity = hit(r.dataset.row) ? "" : ".3"; });
  }));

  /* ---------- Clips play only while visible ---------- */
  document.querySelectorAll(".tl-media video").forEach(v => {
    if (still) { v.controls = true; return; }
    new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }), { threshold: .3 }).observe(v);
  });
})();

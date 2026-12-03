/* Project schedule chart + rack-and-pinion timeline (no dependencies). To change a date, edit ROWS here
   and the matching data-from / date text in timeline.html. */
(() => {
  // [id, label, kind, start, end, tags]; end null = still going. Months are 1-12.
  const ROWS = [
    ["next", "Internship: open", "open", [2027, 5], [2027, 9], ""],
    ["jump", "MATLAB problems", "", [2026, 11], [2026, 12], "analysis"],
    ["mustang", "Mustang drag study", "", [2026, 8], [2026, 12], "cad testing analysis"],
    ["shpe", "SHPE convention", "", [2026, 10], [2026, 11], ""],
    ["steel", "Carburized steel", "", [2025, 11], [2025, 12], "testing analysis"],
    ["claw", "Claw machine", "", [2025, 3], [2025, 6], "cad build testing"],
    ["trebuchet", "Trebuchet", "", [2025, 2], [2025, 3], "build testing analysis"],
    ["syringe", "Syringe CAD", "", [2024, 11], [2024, 12.4], "cad"],
    ["degree", "Engineering degree", "school", [2024, 8], [2028, 5], ""],
    ["pharmacy", "Pharmacy technician", "work", [2022, 6], null, ""]
  ];
  const T = (y, m) => y * 12 + m - 1, d = new Date(), NOW = T(d.getFullYear(), d.getMonth() + 1) + d.getDate() / 31;
  const A = T(2022, 4), B = T(2028, 8), pct = t => (t - A) / (B - A) * 100;

  document.querySelectorAll("[data-gantt]").forEach(g => {
    const base = g.dataset.gantt, bar = (k, a, b) => `<span class="gantt-bar ${k}" style="left:${pct(a).toFixed(2)}%;width:${(pct(b) - pct(a)).toFixed(2)}%"></span>`;
    const years = [2023, 2024, 2025, 2026, 2027, 2028];
    const rows = ROWS.map(([id, label, kind, s, e], i) => {
      const a = T(...s), b = e ? T(...e) : NOW;
      const bars = kind === "school" && b > NOW ? bar("school", a, NOW) + bar("ahead", NOW, b) : kind === "open" ? bar("open", Math.max(a, NOW), b) : bar(kind, a, b);
      return `<a href="${base}#${id}" data-row="${id}" style="--i:${i}"><span>${label}</span><span class="gantt-track">${bars}</span></a>`;
    }).join("");
    g.innerHTML = `<div class="gantt-rows"><div class="gantt-lines">${years.map(y => `<i style="left:${pct(T(y, 1))}%"></i>`).join("")}<i class="now" style="left:${pct(NOW)}%"></i></div>${rows}</div>
      <div class="gantt-axis" aria-hidden="true"><div>${years.filter(y => Math.abs(pct(T(y, 1)) - pct(NOW)) > 7).map(y => `<i style="left:${pct(T(y, 1))}%">${y}</i>`).join("")}<i class="now" style="left:${pct(NOW)}%">Today</i></div></div>`;
  });

  const tl = document.querySelector(".tl");
  if (!tl) return;
  const list = tl.querySelector(".tl-list"), rail = tl.querySelector(".tl-rail"), items = () => [...list.children];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, small = matchMedia("(max-width: 900px)");

  /* ---------- Gear and rack share one module, so the teeth really mesh ---------- */
  const N = 24, f = n => n.toFixed(2);
  function gear(M) {
    const rp = M * N / 2, p = 2 * Math.PI / N, pts = [];
    for (let i = 0; i < N; i++) for (const [k, r] of [[-.5, rp - 1.25 * M], [-.26, rp - 1.25 * M], [-.15, rp + M], [.15, rp + M], [.26, rp - 1.25 * M]]) pts.push(f(r * Math.cos((i + k) * p)) + "," + f(r * Math.sin((i + k) * p)));
    let holes = ""; for (let i = 0; i < 8; i++) { const x = rp * .73 * Math.cos(i * Math.PI / 4), y = rp * .73 * Math.sin(i * Math.PI / 4), r = rp * .075; holes += `M${f(x + r)},${f(y)}a${f(r)},${f(r)} 0 1 0 ${f(-2 * r)},0a${f(r)},${f(r)} 0 1 0 ${f(2 * r)},0Z`; }
    return `M${pts.join("L")}Z${holes}`;
  }
  let M, rp, NT;
  const racks = rail.querySelectorAll(".rack"), pin = rail.querySelector(".pinion"), gsvg = pin.querySelector("svg"), gold = rail.querySelector(".rack-gold");
  function draw() {
    // phones use the same gear at a smaller module
    M = small.matches ? 56 / 26 : 8; rp = M * N / 2;
    const p = Math.PI * M, x = 14 + (small.matches ? -7 : 0) + M;                         // pitch line = gear centre - rp
    const root = x - 1.25 * M, tip = x + M, pt = [[0, 0], [root, 0], [root, .24 * p], [tip, .35 * p], [tip, .65 * p], [root, .76 * p], [root, p], [0, p]];
    racks.forEach((r, i) => { r.innerHTML = `<defs><pattern id="rk${i}" width="40" height="${p}" patternUnits="userSpaceOnUse"><path class="${i ? "g" : "b"}" style="stroke:none" d="M${pt.map(q => q.map(f).join()).join("L")}Z"/><path class="${i ? "g" : "b"}" style="fill:none" d="M${pt.slice(1, 7).map(q => q.map(f).join()).join("L")}M.5,0V${p}"/></pattern></defs><rect width="40" height="100%" fill="url(#rk${i})"/>`; });
    const R = rp + M; gsvg.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`);
    gsvg.innerHTML = `<path fill-rule="evenodd" style="stroke-width:${M / 5}" d="${gear(M)}"/><circle r="${rp * .9 - M}"/>`;
  }
  draw(); small.addEventListener("change", () => { draw(); layout(); });

  /* ---------- Counter in the hub ---------- */
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const mon = pin.querySelector(".mon"), yr = pin.querySelector(".yr");
  yr.innerHTML = Array(4).fill(`<span>${[...Array(10).keys()].map(n => `<i>${n}</i>`).join("")}</span>`).join("");
  const digits = [...yr.children]; let shown = "";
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
    gold.style.clipPath = `inset(0 0 ${Math.max(0, r.height - y)}px 0)`;
    let near = stops[0], t = near.t;
    for (let i = 0; i < stops.length; i++) {
      if (Math.abs(stops[i].y - y) < Math.abs(near.y - y)) near = stops[i];
      const a = stops[i], b = stops[i + 1];
      if (y >= a.y) t = b && y < b.y ? a.t + (b.t - a.t) * (y - a.y) / (b.y - a.y) : a.t;
    }
    date(Math.abs(near.y - y) < 46 ? near.t : t);
    stops.forEach(s => s.el.classList.toggle("on", s === near && Math.abs(s.y - y) < 260));
  }
  let queued = false;
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; tick(); }); } };
  addEventListener("scroll", ask, { passive: true });
  new ResizeObserver(layout).observe(list);
  layout();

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

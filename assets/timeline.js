/* Project schedule chart (no dependencies). To change a date, edit ROWS here and the matching stop in timeline.html. */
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

})();

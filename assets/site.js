// Juan Corona Enriquez — portfolio scripts (no dependencies)
document.documentElement.classList.remove("no-js");

/* ---------- Mobile menu ---------- */
(() => {
  const btn = document.querySelector(".menu-btn");
  const links = document.querySelector(".nav-links");
  if (!btn || !links) return;
  btn.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  });
  links.querySelectorAll("a").forEach(a =>
    a.addEventListener("click", () => {
      links.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
    })
  );
})();

/* ---------- Reveal on scroll ---------- */
(() => {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach(el => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach(el => io.observe(el));
})();

/* ---------- Table of contents highlight ---------- */
(() => {
  const links = [...document.querySelectorAll(".toc a")];
  if (!links.length || !("IntersectionObserver" in window)) return;
  const map = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        links.forEach(a => a.classList.remove("active"));
        map.get(e.target.id)?.classList.add("active");
      }
    });
  }, { rootMargin: "-30% 0px -60% 0px" });
  map.forEach((_, id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
})();

/* ---------- Lightbox ---------- */
(() => {
  const triggers = document.querySelectorAll("[data-zoom]");
  if (!triggers.length) return;
  const box = document.createElement("div");
  box.className = "lightbox";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.innerHTML = '<button type="button" aria-label="Close">&times;</button><img alt=""><p></p>';
  document.body.appendChild(box);
  const img = box.querySelector("img");
  const cap = box.querySelector("p");
  const close = box.querySelector("button");
  let last;
  const hide = () => { box.classList.remove("open"); last?.focus(); };
  triggers.forEach(t => t.addEventListener("click", () => {
    last = t;
    const src = t.querySelector("img");
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    cap.textContent = t.closest("figure")?.querySelector("figcaption")?.textContent || src.alt;
    box.classList.add("open");
    close.focus();
  }));
  close.addEventListener("click", hide);
  box.addEventListener("click", e => { if (e.target === box) hide(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("open")) hide(); });
})();

/* ---------- Line / dot chart ----------
   config = {
     x: { label, min, max, ticks:[...], fmt },
     y: { label, min, max, ticks:[...], fmt },
     series: [{ id, name, color, kind: "line"|"dots"|"both", points:[{x,y,extra}] , label }],
     tooltipTitle: x => string,
     directLabels: true
   } */
function lineChart(el, cfg) {
  const W = 640, H = 360, m = { t: 14, r: 86, b: 50, l: 62 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const sx = v => m.l + (v - cfg.x.min) / (cfg.x.max - cfg.x.min) * iw;
  const sy = v => m.t + ih - (v - cfg.y.min) / (cfg.y.max - cfg.y.min) * ih;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", cfg.aria || "");
  const add = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(ns, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.appendChild(n);
    return n;
  };

  // grid + axes
  const gAxis = add("g", { class: "axis" });
  cfg.y.ticks.forEach(t => {
    add("line", { class: "gridline", x1: m.l, x2: m.l + iw, y1: sy(t), y2: sy(t) }, gAxis);
    const tx = add("text", { x: m.l - 10, y: sy(t) + 4, "text-anchor": "end" }, gAxis);
    tx.textContent = cfg.y.fmt ? cfg.y.fmt(t) : t;
  });
  cfg.x.ticks.forEach(t => {
    const tx = add("text", { x: sx(t), y: m.t + ih + 20, "text-anchor": "middle" }, gAxis);
    tx.textContent = cfg.x.fmt ? cfg.x.fmt(t) : t;
  });
  add("line", { class: "baseline", x1: m.l, x2: m.l + iw, y1: m.t + ih, y2: m.t + ih });
  const xt = add("text", { class: "axis-title", x: m.l + iw / 2, y: H - 6, "text-anchor": "middle" });
  xt.textContent = cfg.x.label;
  const yt = add("text", { class: "axis-title", x: -(m.t + ih / 2), y: 14, transform: "rotate(-90)", "text-anchor": "middle" });
  yt.textContent = cfg.y.label;

  // series
  const groups = {};
  cfg.series.forEach(s => {
    const g = add("g", { "data-series": s.id });
    groups[s.id] = g;
    if (s.kind !== "dots") {
      const d = s.points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
      add("path", { class: "ln", d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
    }
    if (s.kind !== "line") {
      s.points.forEach((p, i) => add("circle", { class: "pt", cx: sx(p.x), cy: sy(p.y), r: 4.5, fill: s.color, stroke: "var(--surface-1)", "stroke-width": 2, style: `--d:${i}` }, g));
    }
    if (cfg.directLabels && s.label !== false) {
      const p = s.points[s.points.length - 1];
      const t = add("text", { class: "direct lbl", x: sx(p.x) + 10, y: sy(p.y) + (s.labelDy || 0) + 4 }, g);
      t.textContent = s.label || s.name;
    }
  });

  // hover layer
  const cross = add("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, stroke: "#8a816c", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0 });
  const hl = add("g", {});
  const hit = add("rect", { x: m.l, y: m.t, width: iw, height: ih, fill: "transparent" });
  el.appendChild(svg);

  // draw-in: lines trace left to right, then points pop in, when the chart scrolls into view
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    svg.querySelectorAll(".ln").forEach(p => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
    });
    svg.classList.add("pre-draw");
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      svg.classList.remove("pre-draw");
      svg.classList.add("drawing");
      svg.querySelectorAll(".ln").forEach(p => { p.style.strokeDashoffset = 0; });
      setTimeout(() => svg.querySelectorAll(".ln").forEach(p => { p.style.strokeDasharray = ""; p.style.strokeDashoffset = ""; }), 1700);
    }, { threshold: 0.4 });
    io.observe(svg);
  }

  const tip = document.createElement("div");
  tip.className = "tooltip";
  tip.setAttribute("role", "status");
  el.appendChild(tip);

  const xs = [...new Set(cfg.series.flatMap(s => s.points.map(p => p.key ?? p.x)))];

  function show(clientX) {
    const r = svg.getBoundingClientRect();
    const vx = (clientX - r.left) / r.width * W;
    // nearest key across visible series
    let best = null, bd = Infinity;
    cfg.series.forEach(s => {
      if (groups[s.id].style.display === "none") return;
      s.points.forEach(p => {
        const d = Math.abs(sx(p.x) - vx);
        if (d < bd) { bd = d; best = p.key ?? p.x; }
      });
    });
    if (best === null) return;
    hl.innerHTML = "";
    let rows = "", anchorX = null;
    cfg.series.forEach(s => {
      if (groups[s.id].style.display === "none") return;
      const p = s.points.find(q => (q.key ?? q.x) === best);
      if (!p) return;
      anchorX = anchorX ?? sx(p.x);
      add("circle", { cx: sx(p.x), cy: sy(p.y), r: 6.5, fill: s.color, stroke: "var(--surface-1)", "stroke-width": 2.5 }, hl);
      rows += `<div class="tt-row"><span><i class="tt-key" style="background:${s.color}"></i>${s.name}</span><b>${cfg.y.tipFmt ? cfg.y.tipFmt(p.y) : p.y}</b></div>`;
      if (p.extra) rows += `<div class="tt-row" style="opacity:.7;font-size:11.5px"><span style="padding-left:14px">${p.extra}</span></div>`;
    });
    cross.setAttribute("x1", anchorX); cross.setAttribute("x2", anchorX); cross.setAttribute("opacity", 1);
    tip.innerHTML = `<div class="tt-title">${cfg.tooltipTitle(best)}</div>${rows}`;
    tip.classList.add("show");
    const px = anchorX / W * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = (px + 14 + tw > r.width ? px - tw - 14 : px + 14) + "px";
    tip.style.top = "10px";
  }
  function hide() { tip.classList.remove("show"); cross.setAttribute("opacity", 0); hl.innerHTML = ""; }
  hit.addEventListener("pointermove", e => show(e.clientX));
  hit.addEventListener("pointerdown", e => show(e.clientX));
  hit.addEventListener("pointerleave", hide);

  return {
    setVisible(ids) {
      Object.entries(groups).forEach(([id, g]) => { g.style.display = ids.includes(id) ? "" : "none"; });
      hide();
    }
  };
}
window.lineChart = lineChart;

/* ---------- Looping clips: play only on screen, with a pause button ---------- */
(() => {
  document.querySelectorAll(".clip-pair").forEach(pair => {
    const vids = [...pair.querySelectorAll("video")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let wantPlay = !reduce;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "clip-toggle";
    const icon = () => {
      btn.setAttribute("aria-label", wantPlay ? "Pause videos" : "Play videos");
      btn.innerHTML = wantPlay
        ? '<svg viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg>'
        : '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9-5.5z"/></svg>';
    };
    icon();
    pair.appendChild(btn);
    let onScreen = false;
    const sync = () => vids.forEach(v => (wantPlay && onScreen ? v.play().catch(() => {}) : v.pause()));
    btn.addEventListener("click", e => { e.preventDefault(); wantPlay = !wantPlay; icon(); sync(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(es => { onScreen = es[0].isIntersecting; sync(); }, { threshold: 0.25 }).observe(pair);
    } else { onScreen = true; sync(); }
  });
})();

/* =====================================================================
   Motion & interaction layer
   ===================================================================== */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Scroll progress bar under the nav ---------- */
  const nav = document.querySelector(".nav");
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  nav?.appendChild(bar);

  /* ---------- Back to top ---------- */
  const top = document.createElement("button");
  top.type = "button";
  top.className = "to-top";
  top.setAttribute("aria-label", "Back to top");
  top.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));
  document.body.appendChild(top);

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      top.classList.toggle("show", scrollY > 700);
      ticking = false;
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Hero spotlight follows the cursor ---------- */
  if (finePointer && !reduce) {
    document.querySelectorAll(".band").forEach(band => {
      band.addEventListener("pointermove", e => {
        const r = band.getBoundingClientRect();
        band.style.setProperty("--hx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
        band.style.setProperty("--hy", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      });
    });
  }

  /* ---------- Project cards: cursor glow + gentle tilt ---------- */
  document.querySelectorAll(".project-card").forEach(card => {
    card.addEventListener("pointermove", e => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      if (!finePointer || reduce || card.classList.contains("static")) return;
      const max = card.classList.contains("featured") ? 2.2 : 4;
      card.classList.add("tilting");
      card.style.transform = `perspective(1000px) rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.classList.remove("tilting");
      card.style.transform = "";
    });
  });

  /* ---------- Staggered reveals inside groups ---------- */
  document.querySelectorAll(".projects, .skills, .timeline, .kpis, .figure-row, .stats").forEach(group => {
    const items = [...group.children].filter(el => el.classList.contains("reveal") || group.classList.contains("kpis") || group.classList.contains("figure-row"));
    items.forEach((el, i) => {
      if (!el.classList.contains("reveal")) el.classList.add("reveal");
      const d = Math.min(i, 6) * 90;
      el.style.transitionDelay = d + "ms";
      // drop the delay once revealed so hover effects stay snappy
      const clear = () => { el.style.transitionDelay = ""; };
      el.addEventListener("transitionend", clear, { once: true });
      setTimeout(clear, d + 1400);
    });
  });
  // the reveal observer in this file ran before the step above, so watch the new ones too
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal:not(.in)").forEach(el => io.observe(el));
  } else {
    document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
  }

  /* ---------- Numbers count up when they come into view ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const runCount = el => {
    const end = parseFloat(el.dataset.count);
    const dec = (el.dataset.count.split(".")[1] || "").length;
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    const fmt = v => pre + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (reduce) { el.textContent = fmt(end); return; }
    const t0 = performance.now(), dur = 1300;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(end * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ("IntersectionObserver" in window) {
    if (!reduce) counters.forEach(el => {
      const dec = (el.dataset.count.split(".")[1] || "").length;
      el.textContent = (el.dataset.prefix || "") + (0).toFixed(dec) + (el.dataset.suffix || "");
    });
    const co = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { runCount(e.target); co.unobserve(e.target); }
    }), { threshold: 0.6 });
    counters.forEach(el => co.observe(el));
  }

  /* ---------- Home page: highlight the section you're reading ---------- */
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  if (navLinks.length && "IntersectionObserver" in window) {
    const byId = new Map(navLinks.map(a => [a.getAttribute("href").slice(1), a]));
    const so = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) {
        navLinks.forEach(a => a.classList.remove("active"));
        byId.get(e.target.id)?.classList.add("active");
      }
    }), { rootMargin: "-45% 0px -50% 0px" });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
  }

  /* ---------- Menu icon morphs into an X ---------- */
  const menuBtn = document.querySelector(".menu-btn");
  const menuPath = menuBtn?.querySelector("path");
  if (menuBtn && menuPath) {
    const open = "M6 6l12 12M18 6 6 18", closed = "M4 7h16M4 12h16M4 17h16";
    new MutationObserver(() => {
      menuPath.setAttribute("d", menuBtn.getAttribute("aria-expanded") === "true" ? open : closed);
    }).observe(menuBtn, { attributes: true, attributeFilter: ["aria-expanded"] });
  }
})();

/* ---------- Timeline line draws when the section comes into view ---------- */
(() => {
  const tl = document.querySelector(".timeline");
  if (!tl) return;
  if (!("IntersectionObserver" in window)) { tl.classList.add("in"); return; }
  const io = new IntersectionObserver(es => {
    if (es[0].isIntersecting) { tl.classList.add("in"); io.disconnect(); }
  }, { threshold: 0.15 });
  io.observe(tl);
})();

/* ---------- Meshing gears around the portrait (scroll drives the machine) ---------- */
(() => {
  const svg = document.querySelector(".gears");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const M = 7;                                    // module (tooth size)
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // simple trapezoid-tooth gear outline; holes are added as extra sub-paths (even-odd fill)
  function teeth(N) {
    const rp = M * N / 2, ra = rp + M, rr = rp - 1.25 * M, p = 2 * Math.PI / N;
    const pt = (a, r) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
    let d = "";
    for (let i = 0; i < N; i++) {
      const a = i * p;
      d += (i ? "L" : "M") + pt(a - 0.5 * p, rr) + "L" + pt(a - 0.26 * p, rr) + "L" + pt(a - 0.15 * p, ra)
         + "L" + pt(a + 0.15 * p, ra) + "L" + pt(a + 0.26 * p, rr);
    }
    return d + "Z";
  }
  const circle = (r, cx = 0, cy = 0) =>
    `M${cx + r},${cy}A${r},${r} 0 1 0 ${cx - r},${cy}A${r},${r} 0 1 0 ${cx + r},${cy}Z`;

  function makeGear({ N, x, y, ring, holes = 5 }) {
    const rp = M * N / 2;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("transform", `translate(${x},${y})`);
    const rot = document.createElementNS(NS, "g");
    let d = teeth(N);
    if (ring) {
      d += circle(ring);                        // open center for the portrait
    } else {
      const hub = rp * 0.28, holeR = rp * 0.17, holeAt = rp * 0.56;
      d += circle(hub * 0.55);                  // bore
      for (let i = 0; i < holes; i++) {
        const a = i * 2 * Math.PI / holes;
        d += circle(holeR, holeAt * Math.cos(a), holeAt * Math.sin(a));
      }
    }
    const body = document.createElementNS(NS, "path");
    body.setAttribute("d", d);
    body.setAttribute("class", "gear-body");
    body.setAttribute("fill-rule", "evenodd");
    rot.appendChild(body);
    if (!ring) {                                 // keyway notch in the bore
      const key = document.createElementNS(NS, "rect");
      const b = rp * 0.28 * 0.55;
      key.setAttribute("x", -2.5); key.setAttribute("y", -b - 4);
      key.setAttribute("width", 5); key.setAttribute("height", 5);
      key.setAttribute("class", "gear-key");
      rot.appendChild(key);
    }
    g.appendChild(rot);
    // fixed (non-rotating) drawing details: dashed pitch circle and centre mark
    const pitch = document.createElementNS(NS, "circle");
    pitch.setAttribute("r", rp);
    pitch.setAttribute("class", "gear-pitch");
    g.appendChild(pitch);
    if (!ring) {
      const c = document.createElementNS(NS, "path");
      c.setAttribute("d", `M-${rp * 0.4},0H${rp * 0.4}M0,-${rp * 0.4}V${rp * 0.4}`);
      c.setAttribute("class", "gear-center");
      g.appendChild(c);
    }
    svg.appendChild(g);
    return rot;
  }

  // gear 1 is the ring around the portrait; 2 and 3 mesh with it
  const N1 = 44, N2 = 16, N3 = 22;
  const r1 = M * N1 / 2;
  const mates = [
    { N: N2, alpha: 140 * Math.PI / 180 },
    { N: N3, alpha: -40 * Math.PI / 180 }
  ];
  const g1 = makeGear({ N: N1, x: 0, y: 0, ring: 138 });
  const others = mates.map(o => {
    const dist = r1 + M * o.N / 2;
    const rot = makeGear({ N: o.N, x: dist * Math.cos(o.alpha), y: dist * Math.sin(o.alpha) });
    // phase so a tooth on the mate sits in a gap of gear 1 at the contact point
    const c = (o.alpha + Math.PI) - (2 * Math.PI / o.N) * (0.5 - (o.alpha * N1) / (2 * Math.PI));
    return { rot, ratio: N1 / o.N, c };
  });

  let t0 = performance.now();
  function frame(now) {
    const deg = (reduce ? 0 : (now - t0) / 1000 * 5) + scrollY * 0.18;   // slow idle + scroll drive
    const th = deg * Math.PI / 180;
    g1.setAttribute("transform", `rotate(${deg.toFixed(3)})`);
    others.forEach(o => {
      const t2 = -o.ratio * th + o.c;
      o.rot.setAttribute("transform", `rotate(${(t2 * 180 / Math.PI).toFixed(3)})`);
    });
    if (!reduce) requestAnimationFrame(frame);
  }
  if (reduce) { frame(performance.now()); addEventListener("scroll", () => frame(performance.now()), { passive: true }); }
  else requestAnimationFrame(frame);
})();

/* ---------- CAD crosshair with live X/Y readout (mm) over the dark headers ---------- */
(() => {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const PX_TO_MM = 25.4 / 96;
  document.querySelectorAll(".band").forEach(band => {
    const h = document.createElement("div"); h.className = "xhair xhair-h";
    const v = document.createElement("div"); v.className = "xhair xhair-v";
    const label = document.createElement("div"); label.className = "xhair-label";
    [h, v, label].forEach(el => { el.setAttribute("aria-hidden", "true"); band.appendChild(el); });
    band.addEventListener("pointermove", e => {
      const r = band.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      h.style.transform = `translateY(${y}px)`;
      v.style.transform = `translateX(${x}px)`;
      // CAD convention: origin at bottom-left, Y up
      label.textContent = `X ${(x * PX_TO_MM).toFixed(1)}  Y ${((r.height - y) * PX_TO_MM).toFixed(1)}  mm`;
      const flip = x > r.width - 190;
      label.style.transform = `translate(${flip ? x - 180 : x + 14}px, ${y + 14}px)`;
      band.classList.add("xhair-on");
    });
    band.addEventListener("pointerleave", () => band.classList.remove("xhair-on"));
  });
})();

/* ---------- Drawing-sheet frame: zone rails + title block ---------- */
(() => {
  // zone rails down both page edges (wide screens only, via CSS)
  ["left", "right"].forEach(side => {
    const rail = document.createElement("div");
    rail.className = `zone-rail zone-${side}`;
    rail.setAttribute("aria-hidden", "true");
    rail.innerHTML = "ABCDEF".split("").map(l => `<span>${l}</span>`).join("");
    document.body.appendChild(rail);
  });

  // title block in the footer; every page is one sheet of the set
  const footer = document.querySelector(".footer");
  if (!footer) return;
  const sheets = [
    ["index", "Portfolio overview"],
    ["claw-machine", "MST claw machine"],
    ["mustang-aerodynamics", "Mustang drag study"],
    ["carburizing", "Carburizing study"],
    ["trebuchet", "Trebuchet challenge"],
    ["syringe", "Luer-lock syringe"],
    ["timeline", "Engineering timeline"],
    ["jump-simulation", "MATLAB problems"]
  ];
  const file = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  const idx = Math.max(0, sheets.findIndex(s => s[0] === file));
  const tb = document.createElement("div");
  tb.className = "title-sheet";
  tb.innerHTML = `
    <div class="ts-cell ts-title"><small>Title</small><b>${sheets[idx][1]}</b></div>
    <div class="ts-cell"><small>Drawn by</small><b>J. Corona Enriquez</b></div>
    <div class="ts-cell"><small>Dwg no.</small><b>JCE-00${idx + 1}</b></div>
    <div class="ts-cell"><small>Rev</small><b>2026</b></div>
    <div class="ts-cell"><small>Scale</small><b>1 : 1</b></div>
    <div class="ts-cell"><small>Units</small><b>mm</b></div>
    <div class="ts-cell ts-sheet"><small>Sheet</small><b>${idx + 1} of ${sheets.length}</b></div>`;
  footer.prepend(tb);
})();

/* Internship section: pick a field, see the proof. Without JS every field is listed. */
document.querySelectorAll("[data-picker]").forEach(root => {
  const tabs = [...root.querySelectorAll("[role=tab]")], panels = tabs.map(t => document.getElementById(t.getAttribute("aria-controls")));
  const pick = i => {
    root.classList.add("moved");
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); t.tabIndex = k === i ? 0 : -1; panels[k].classList.toggle("on", k === i); });
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(i));
    t.addEventListener("keydown", e => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); const k = (n + tabs.length) % tabs.length; pick(k); tabs[k].focus();
    });
  });
  root.classList.add("ready");
});

/* Caliper page guide (home page, wide screens): the jaw slides along the beam to the section you're reading. */
(() => {
  const stops = [["internship", "Internship"], ["projects", "Projects"], ["skills", "Skills"], ["experience", "Experience"], ["shpe", "SHPE"], ["about", "About"], ["contact", "Contact"]].map(([id, t]) => ({ el: document.getElementById(id), id, t }));
  if (stops.some(s => !s.el)) return;
  const nav = document.createElement("nav"), n = stops.length - 1;
  nav.className = "caliper"; nav.setAttribute("aria-label", "Sections on this page");
  nav.innerHTML = `<div class="caliper-beam"></div>${stops.map((s, i) => `<a href="#${s.id}" style="top:${i / n * 100}%"><span>${s.t}</span></a>`).join("")}<div class="caliper-jaw" aria-hidden="true"></div>`;
  document.body.append(nav); document.documentElement.classList.add("has-caliper");
  const jaw = nav.querySelector(".caliper-jaw"), links = [...nav.querySelectorAll("a")]; let tops = [], queued = false;
  const measure = () => { tops = stops.map(s => s.el.getBoundingClientRect().top + scrollY); move(); };
  const move = () => {
    queued = false;
    const end = document.documentElement.scrollHeight - innerHeight, y = scrollY + innerHeight * .35;
    let i = tops.findLastIndex ? tops.findLastIndex(t => t <= y) : tops.filter(t => t <= y).length - 1;
    i = Math.max(0, i); if (scrollY >= end - 4) i = n;
    const f = i < n ? Math.min(1, Math.max(0, (y - tops[i]) / (tops[i + 1] - tops[i]))) : 0;
    jaw.style.transform = `translateY(${(i + f) / n * nav.clientHeight}px)`; if (jaw.textContent !== stops[i].t) jaw.textContent = stops[i].t;
    links.forEach((a, k) => k === i ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"));
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true });
  new ResizeObserver(measure).observe(document.body); addEventListener("load", measure); measure();
})();

/* Document and drawing viewer. PDFs use the browser's own reader, drawings zoom and pan, CSV files become a table.
   Phones can't show a PDF inside a page, so there the link opens it in its own tab as usual. */
(() => {
  if (!window.HTMLDialogElement) return;
  const kind = u => (u.split(/[?#]/)[0].match(/\.(pdf|png|csv)$/i) || [])[1]?.toLowerCase();
  const dlg = document.createElement("dialog"); dlg.className = "viewer"; dlg.setAttribute("aria-labelledby", "viewer-title");
  dlg.innerHTML = `<header><h2 id="viewer-title"></h2><button type="button" data-x="out" aria-label="Zoom out">−</button><button type="button" data-x="in" aria-label="Zoom in">+</button><button type="button" data-x="fit">Fit</button><button type="button" data-x="prev">Previous</button><button type="button" data-x="next">Next</button><a data-x="tab" target="_blank" rel="noopener">New tab</a><a data-x="save" download>Download</a><button type="button" data-x="close">Close</button></header><div class="viewer-body"></div>`;
  document.body.append(dlg);
  const $ = k => dlg.querySelector(`[data-x=${k}]`), body = dlg.querySelector(".viewer-body"); let group = [], at = 0, zoom = null, turn = 0;

  function sheet(src, alt) {
    const box = document.createElement("div"), img = new Image(); box.className = "viewer-sheet"; img.alt = alt; img.draggable = false; box.append(img); body.append(box);
    let s = 1, x = 0, y = 0, min = 1; const pts = new Map();
    const put = () => {
      const w = img.naturalWidth * s, h = img.naturalHeight * s, W = box.clientWidth, H = box.clientHeight;
      x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x)); y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y));
      img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    };
    const fit = () => { if (!img.naturalWidth) return; min = s = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight); put(); };
    const by = (f, cx = box.clientWidth / 2, cy = box.clientHeight / 2) => { const n = Math.min(min * 6, Math.max(min, s * f)); x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n; put(); };
    const pos = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    box.addEventListener("wheel", e => { e.preventDefault(); by(Math.exp(-e.deltaY * .0016), ...pos(e)); }, { passive: false });
    box.addEventListener("dblclick", e => s > min * 1.05 ? fit() : by(2.5, ...pos(e)));
    box.addEventListener("pointerdown", e => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); });
    box.addEventListener("pointermove", e => {
      const a = pts.get(e.pointerId); if (!a) return; const b = pos(e), o = [...pts].find(([id]) => id !== e.pointerId)?.[1];
      if (o) { const d = p => Math.hypot(p[0] - o[0], p[1] - o[1]); by(d(b) / Math.max(1, d(a)), (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); } else { x += b[0] - a[0]; y += b[1] - a[1]; put(); }
      pts.set(e.pointerId, b);
    });
    ["pointerup", "pointercancel"].forEach(n => box.addEventListener(n, e => pts.delete(e.pointerId)));
    img.onload = fit; img.src = src; new ResizeObserver(fit).observe(box);
    zoom = { in: () => by(1.5), out: () => by(1 / 1.5), fit };
  }
  async function csv(src, mine) {
    const box = document.createElement("div"); box.className = "viewer-table"; box.tabIndex = 0; body.append(box);
    try {
      const r = await fetch(src); if (!r.ok) throw 0; const t = (await r.text()).replace(/^\ufeff/, ""); if (mine !== turn) return;
      const rows = [[""]]; let q = false;
      for (let i = 0; i < t.length; i++) { const c = t[i], row = rows[rows.length - 1]; if (q) { if (c === '"' && t[i + 1] === '"') { row[row.length - 1] += c; i++; } else if (c === '"') q = false; else row[row.length - 1] += c; } else if (c === '"') q = true; else if (c === ",") row.push(""); else if (c === "\n") rows.push([""]); else if (c !== "\r") row[row.length - 1] += c; }
      const tb = document.createElement("table"); rows.filter(r => r.some(Boolean)).forEach((r, i) => { const tr = tb.insertRow(); r.forEach(v => { const d = document.createElement(i ? "td" : "th"); d.textContent = v; tr.append(d); }); }); box.append(tb);
    } catch { box.textContent = "The table didn’t load. Use Download instead."; }
  }
  function show(i) {
    at = (i + group.length) % group.length; const g = group[at], k = kind(g.url); turn++; zoom = null; body.replaceChildren();
    dlg.querySelector("h2").textContent = g.title; $("tab").href = $("save").href = g.url; ["in", "out", "fit"].forEach(b => { $(b).hidden = k !== "png"; }); ["prev", "next"].forEach(b => { $(b).hidden = group.length < 2; });
    if (k === "png") sheet(g.url, g.title); else if (k === "csv") csv(g.url, turn); else { const f = document.createElement("iframe"); f.title = g.title; f.src = g.url + (/report|manual|resume/i.test(g.url) ? "#zoom=100" : "#view=FitH"); body.append(f); }
  }
  const inline = navigator.pdfViewerEnabled && matchMedia("(hover: hover) and (pointer: fine)").matches, can = u => kind(u) !== "pdf" || inline;
  function open(list, i) { group = list; dlg.showModal(); document.documentElement.style.overflow = "hidden"; show(i); $("close").focus(); }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-sheet]");
    if (b) { const all = [...document.querySelectorAll("[data-sheet]")]; return open(all.map(x => ({ url: x.querySelector("img").src, title: x.closest("figure")?.querySelector("figcaption")?.textContent || "Drawing" })), all.indexOf(b)); }
    const a = e.target.closest("a[href]");
    if (!a || dlg.contains(a) || a.hasAttribute("download") || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !kind(a.href) || !can(a.href) || a.origin !== location.origin) return;
    e.preventDefault(); const list = a.closest(".files"), all = list ? [...list.querySelectorAll("a[data-preview]")].filter(x => can(x.href)) : [a];
    const name = x => x.querySelector("b")?.textContent || (/resume/i.test(x.href) ? "Résumé" : /Portfolio\.pdf/.test(x.href) ? "Portfolio summary" : document.querySelector(`.files a[href="${x.getAttribute("href")}"] b`)?.textContent || x.textContent.trim());
    open(all.map(x => ({ url: x.href, title: name(x) })), all.indexOf(a));
  });
  ["in", "out", "fit"].forEach(k => $(k).addEventListener("click", () => zoom?.[k]())); $("prev").addEventListener("click", () => show(at - 1)); $("next").addEventListener("click", () => show(at + 1)); $("close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", e => { if (group.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); show(at + (e.key === "ArrowRight" ? 1 : -1)); } });
  dlg.addEventListener("close", () => { turn++; body.replaceChildren(); document.documentElement.style.overflow = ""; });
})();

// Skills tool board: pick a project and only the tools it used stay on their hooks.
// The project list comes from the links on the tags, so the two can't disagree.
document.querySelectorAll("[data-board]").forEach(root => {
  const tools = [...root.querySelectorAll(".pegs li:not(.peg-open)")], open = root.querySelector(".peg-open"), projects = new Map();
  const links = li => [...li.querySelectorAll(".slot-used a")].map(a => a.getAttribute("href"));
  tools.forEach(li => li.querySelectorAll(".slot-used a").forEach(a => projects.set(a.getAttribute("href"), a.textContent)));
  const bar = document.createElement("div"), say = document.createElement("p");
  bar.className = "board-pick"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Show the tools used on");
  say.className = "board-say"; say.setAttribute("role", "status");
  function pick(href) {
    let n = 0;
    tools.forEach(li => { const used = !!href && links(li).includes(href); n += used; li.classList.toggle("on", used); li.classList.toggle("off", !!href && !used); });
    open.classList.toggle("off", !!href);
    bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.value === href)));
    if (!href) { say.textContent = `All ${tools.length} tools are on the board.`; return; }
    const a = document.createElement("a"); a.href = href; a.textContent = "Open the project";
    say.replaceChildren(`${projects.get(href)}: ${n} ${n === 1 ? "tool" : "tools"}. `, a);
  }
  [["", "All tools"], ...projects].forEach(([href, name]) => { const b = document.createElement("button"); b.type = "button"; b.value = href; b.textContent = name; b.addEventListener("click", () => pick(href)); bar.append(b); });
  root.classList.add("ready"); root.prepend(bar, say); pick("");
});

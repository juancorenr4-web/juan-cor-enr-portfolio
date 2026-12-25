// Juan Corona Enriquez — portfolio scripts (no dependencies)
document.documentElement.classList.remove("no-js");

/* ---------- 3D files: try twice, then a backup copy in another format, so a blocked file never leaves a model broken ---------- */
(() => {
  const seen = new Map();
  // a filter's "blocked" page can arrive looking like a success, so check it's really a model
  const real = b => { if (b.byteLength < 20000 || new Uint8Array(b, 0, 1)[0] === 60) throw new Error("not a model"); return b; };
  const grab = (url, opt) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); return fetch(url, { ...opt, signal: c.signal }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(real).finally(() => clearTimeout(t)); };
  const spare = url => new Promise((ok, no) => {
    const name = url.match(/([\w-]+)\.bin/)[1], s = document.createElement("script"); s.src = url.replace(/models\/[\w-]+\.bin.*/, "backup/" + name + ".js"); s.onerror = () => no(new Error("backup blocked"));
    s.onload = () => { try { ok(real(Uint8Array.from(atob(window.MODEL_BACKUP[name]), c => c.charCodeAt(0)).buffer)); delete window.MODEL_BACKUP[name]; } catch (e) { no(e); } }; document.head.append(s);
  });
  window.loadModel = url => { if (!seen.has(url)) seen.set(url, grab(url).catch(() => grab(url, { cache: "reload" })).catch(() => spare(url)).catch(e => { seen.delete(url); throw e; })); return seen.get(url); };

  const WHY = {
    file: ["The 3D model didn’t load", "Its file was blocked or the connection dropped. Try again, or switch to another network."],
    lost: ["The 3D view stopped", "The graphics card dropped it, which can happen when many tabs are open."],
    gl: ["This browser can’t start the 3D view", "Turn on “Use graphics acceleration when available” in your browser’s System settings and restart it, or open this page in Chrome, Edge or on your phone."]
  };
  window.modelHelp = (box, why, img, alt, hash) => {
    if (!box || box.querySelector(".claw-help")) return; const [t, p] = WHY[why], d = document.createElement("div"); d.className = "claw-help";
    d.innerHTML = `<img src="${img}" alt="${alt}"><div><b>${t}</b><p>${p}</p><button type="button" class="btn gold">Try again</button></div>`;
    d.querySelector("button").addEventListener("click", () => { if (hash) history.replaceState(null, "", hash); location.reload(); }); box.append(d);
  };
})();

/* ---------- Mobile menu ---------- */
(() => {
  const btn = document.querySelector(".menu-btn");
  const links = document.querySelector(".nav-links");
  if (!btn || !links) return;
  btn.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  });
  const shut = () => { links.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
  links.querySelectorAll("a").forEach(a => a.addEventListener("click", shut));
  document.addEventListener("click", e => { if (links.classList.contains("open") && !e.target.closest(".nav")) shut(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && links.classList.contains("open")) { shut(); btn.focus(); } });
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
  box.innerHTML = '<button type="button" aria-label="Close">&times;</button><img alt=""><p></p><button type="button" class="lb-go lb-prev" aria-label="Previous photo">←</button><button type="button" class="lb-go lb-next" aria-label="Next photo">→</button><span class="lb-n"></span>';
  document.body.appendChild(box);
  const img = box.querySelector("img");
  const cap = box.querySelector("p");
  const close = box.querySelector("button");
  let last;
  const hide = () => { box.classList.remove("open"); last?.focus(); };
  // photos inside [data-gallery] can be flipped through with the arrows, the keyboard or a swipe
  let set = [];
  const show = t => {
    last = t;
    const src = t.querySelector("img");
    img.src = t.dataset.full || src.currentSrc || src.src;
    img.alt = src.alt;
    cap.textContent = t.closest("figure")?.querySelector("figcaption")?.textContent || src.alt;
    const i = set.indexOf(t), near = set[(i + 1) % set.length];
    box.querySelector(".lb-n").textContent = `${i + 1} of ${set.length}`;
    if (set.length > 1 && near.dataset.full) new Image().src = near.dataset.full;
  };
  const turn = d => { if (set.length > 1) show(set[(set.indexOf(last) + d + set.length) % set.length]); };
  triggers.forEach(t => t.addEventListener("click", () => {
    const g = t.closest("[data-gallery]");
    set = g ? [...g.querySelectorAll("figure:not([hidden]) [data-zoom]")] : [t];
    box.classList.toggle("many", set.length > 1);
    show(t);
    box.classList.add("open");
    close.focus();
  }));
  box.querySelector(".lb-prev").addEventListener("click", () => turn(-1));
  box.querySelector(".lb-next").addEventListener("click", () => turn(1));
  let x0 = null;
  box.addEventListener("pointerdown", e => { x0 = e.clientX; });
  box.addEventListener("pointerup", e => { const d = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 45) turn(d < 0 ? 1 : -1); });
  document.addEventListener("keydown", e => { if (!box.classList.contains("open")) return; if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1); });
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

  const box = document.createElement("div"); box.className = "gears gear-box"; box.setAttribute("aria-hidden", "true"); svg.before(box);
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
    // the turning part sits on its own layer, so rotating it never redraws the page
    const R = rp + M + 2, layer = document.createElementNS(NS, "svg"), shade = document.createElement("i");
    const at = `left:${((x - R + 260) / 5.2).toFixed(3)}%;top:${((y - R + 260) / 5.2).toFixed(3)}%;width:${(2 * R / 5.2).toFixed(3)}%;height:${(2 * R / 5.2).toFixed(3)}%`;
    layer.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`); layer.setAttribute("class", "gear-layer"); layer.setAttribute("aria-hidden", "true"); layer.style.cssText = at;
    if (!ring) { shade.className = "gear-shade"; shade.style.cssText = at; box.append(shade); }
    layer.append(rot); box.append(layer);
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
    return layer;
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
    g1.style.transform = `rotate(${deg.toFixed(3)}deg)`;
    others.forEach(o => {
      const t2 = -o.ratio * th + o.c;
      o.rot.style.transform = `rotate(${(t2 * 180 / Math.PI).toFixed(3)}deg)`;
    });
    raf = !reduce && seen ? requestAnimationFrame(frame) : 0;
  }
  let raf = 0, seen = true;
  frame(performance.now());
  if (reduce) addEventListener("scroll", () => { if (seen) frame(performance.now()); }, { passive: true });
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && !raf && !reduce) raf = requestAnimationFrame(frame); }).observe(svg);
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
    ["jump-simulation", "MATLAB problems"],
    ["outside", "Outside engineering"]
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
  stops.sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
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

/* ---------- Projects: focus filters and sorting on the home page ---------- */
(() => {
  const grid = document.querySelector("#projects .projects"); if (!grid) return;
  const cards = [...grid.querySelectorAll(".project-card[data-focus]")], start = cards.slice();
  const FOCUS = [["", "All"], ["design", "Design & CAD"], ["build", "Building"], ["test", "Testing"], ["analysis", "Analysis & code"], ["medical", "Medical devices"]];
  const bar = document.createElement("div"); bar.className = "proj-tools reveal in";
  bar.innerHTML = `<div class="proj-focus" role="group" aria-label="Focus">${FOCUS.map(([v, t]) => `<button type="button" data-f="${v}" aria-pressed="${!v}">${t}<i>${v ? cards.filter(c => c.dataset.focus.split(" ").includes(v)).length : cards.length}</i></button>`).join("")}</div>
    <label class="proj-sort"><span>Order</span><select><option value="pick">Recommended</option><option value="new">Newest first</option><option value="old">Oldest first</option></select></label>
    <p class="proj-count" role="status"></p>`;
  const empty = document.createElement("p"); empty.className = "proj-empty"; empty.hidden = true; empty.innerHTML = 'No project matches that. <button type="button">Show all projects</button>';
  grid.before(bar); grid.after(empty);
  const sel = bar.querySelector("select"), count = bar.querySelector(".proj-count"); let focus = "";
  function run() {
    const order = sel.value;
    const list = order === "pick" ? start : start.slice().sort((a, b) => order === "new" ? b.dataset.date.localeCompare(a.dataset.date) : a.dataset.date.localeCompare(b.dataset.date));
    let n = 0;
    list.forEach(c => { const ok = (!focus || c.dataset.focus.split(" ").includes(focus)); c.hidden = !ok; n += ok; grid.append(c); if (ok) c.classList.add("in"); });
    grid.classList.toggle("sorted", order !== "pick" || !!focus);
    count.textContent = n === cards.length ? `${n} projects` : `${n} of ${cards.length} projects`; empty.hidden = n > 0;
  }
  sel.addEventListener("change", run);
  bar.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { focus = b.dataset.f; bar.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); run(); }));
  empty.querySelector("button").addEventListener("click", () => { focus = ""; sel.value = "pick"; bar.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", String(!x.dataset.f))); run(); });
  run();
})();

/* ---------- Shadow board: pick a tool off its hook to see where I used it ---------- */
// The tags keep their full text for search engines and no-JS visitors; with JS the board shows tools and name tapes only,
// and the picked tool's details open in a tray under the board. Project photos come from the project cards on this page.
document.querySelectorAll("[data-board]").forEach(root => {
  const pegs = root.querySelector(".pegs"), items = [...pegs.children]; if (!items.length) return;
  const tray = document.createElement("div"); tray.className = "tray-out"; tray.setAttribute("aria-live", "polite");
  pegs.after(tray); root.classList.add("shadow");
  const photo = href => { const a = document.querySelector(`.project-card[href="${href}"] img, [data-proj="${href}"] img`); return a ? a.getAttribute("src") : ""; };
  function show(li) {
    items.forEach(x => { const on = x === li; x.classList.toggle("picked", on); x.setAttribute("aria-pressed", String(on)); });
    const tag = li.querySelector(".peg-tag"), name = tag.querySelector("h3").textContent, desc = tag.querySelector("p:not(.slot-used)")?.textContent || "", links = [...tag.querySelectorAll(".slot-used a")];
    const icon = li.querySelector(".hang svg").cloneNode(true);
    tray.innerHTML = ""; const art = document.createElement("div"); art.className = "tray-tool"; art.append(icon);
    const body = document.createElement("div"); body.className = "tray-body";
    body.innerHTML = `<p class="tray-kicker">${li.classList.contains("peg-open") ? "Empty hook" : "Off the board"}</p><h3></h3><p class="tray-desc"></p>`;
    body.querySelector("h3").textContent = name; body.querySelector(".tray-desc").textContent = desc;
    const used = document.createElement("div"); used.className = "tray-used";
    links.forEach((a, i) => { const c = document.createElement("a"); c.href = a.getAttribute("href"); c.style.setProperty("--i", i); const src = a.getAttribute("href").startsWith("#") ? "" : photo(a.getAttribute("href")); c.innerHTML = (src ? `<img src="${src}" alt="" loading="lazy">` : `<i aria-hidden="true">→</i>`) + "<span></span>"; c.querySelector("span").textContent = a.textContent; used.append(c); });
    if (links.length) body.append(Object.assign(document.createElement("p"), { className: "tray-label", textContent: li.classList.contains("peg-open") ? "" : `Used on ${links.length} ${links.length === 1 ? "project" : "projects"}` }), used);
    tray.append(art, body); tray.classList.remove("swap"); void tray.offsetWidth; tray.classList.add("swap");
  }
  items.forEach((li, i) => {
    li.tabIndex = 0; li.setAttribute("role", "button"); li.style.setProperty("--i", i);
    li.setAttribute("aria-label", li.querySelector("h3").textContent + ": show where I used it");
    li.addEventListener("click", e => { if (e.target.closest("a")) return; show(li); });
    li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(li); } });
  });
  // picking a project in the bar above opens its first tool, so the tray always matches what's lit
  root.addEventListener("click", e => { const b = e.target.closest(".board-pick button"); if (!b) return; setTimeout(() => { const lit = items.find(x => x.classList.contains("on")); show(lit || items[0]); }, 0); });
  show(items[0]);
});

/* ---------- About: the gold line fills with scrolling and lights each stage as you reach it ---------- */
(() => {
  const arc = document.querySelector(".arc"); if (!arc || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const steps = [...arc.children]; arc.classList.add("live"); let ask = false;
  const run = () => { ask = false; const r = arc.getBoundingClientRect(), side = steps[0].offsetTop === steps[1].offsetTop, line = innerHeight * (side ? .85 : .62), p = Math.min(1, Math.max(0, (line - r.top) / (side ? innerHeight * .4 : r.height))); arc.style.setProperty("--rail", p.toFixed(3)); steps.forEach((li, i) => li.classList.toggle("lit", side ? p > i / 3 + .04 : li.getBoundingClientRect().top + 14 < line)); };
  addEventListener("scroll", () => { if (!ask) { ask = true; requestAnimationFrame(run); } }, { passive: true }); addEventListener("resize", run); run();
})();

/* ---------- Hobby drawings play once, one after another, when the strip scrolls in ---------- */
(() => {
  const strip = document.querySelector(".off-clock"); if (!strip || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  new IntersectionObserver((es, io) => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); [...strip.children].forEach((li, i) => { setTimeout(() => li.classList.add("play"), 250 + i * 300); setTimeout(() => li.classList.remove("play"), 1900 + i * 300); }); }, { threshold: .5 }).observe(strip);
})();

/* ---------- Drawing-sheet numbers: each home section is labeled like a sheet in a drawing set ---------- */
(() => {
  const NAMES = { internship: "Internship", medical: "Why medical", projects: "Projects", skills: "Skills", experience: "Experience", shpe: "SHPE", about: "About", contact: "Contact" };
  const order = [...document.querySelectorAll("main section[id]")].filter(s => NAMES[s.id]).map(s => [s.id, NAMES[s.id]]);
  order.forEach(([id, name], i) => { const h = document.getElementById(id).querySelector("h2"); if (!h) return; const p = document.createElement("span"); p.className = "sheet-no"; p.setAttribute("aria-hidden", "true"); p.innerHTML = `Sheet <b>${String(i + 1).padStart(2, "0")}</b> / ${String(order.length).padStart(2, "0")} · ${name}`; h.prepend(p); });
})();

/* ---------- Tool chest under the board: each drawer is a project ---------- */
document.querySelectorAll("[data-board].shadow").forEach(root => {
  const bar = root.querySelector(".board-pick"), tray = root.querySelector(".tray-out"); if (!bar || !tray) return;
  const chest = document.createElement("div"); chest.className = "chest2"; chest.setAttribute("role", "group"); chest.setAttribute("aria-label", "Pull a project drawer to light up the tools it used");
  [...bar.querySelectorAll("button")].forEach(b => {
    const d = document.createElement("button"); d.type = "button"; d.className = "drawer2"; d.setAttribute("aria-pressed", b.getAttribute("aria-pressed"));
    const n = b.value ? root.querySelectorAll(`.slot-used a[href="${b.value}"]`).length : root.querySelectorAll(".pegs li:not(.peg-open)").length;
    d.innerHTML = `<span></span><small>${b.value ? n + (n === 1 ? " tool" : " tools") : "Every tool"}</small>`; d.querySelector("span").textContent = b.value ? b.textContent : "All projects";
    d.addEventListener("click", () => { b.click(); chest.querySelectorAll(".drawer2").forEach(x => x.setAttribute("aria-pressed", String(x === d))); });
    chest.append(d);
  });
  tray.after(chest);
});

/* ---------- Work order countdown: days until mid-May 2027, counting up when it scrolls in ---------- */
document.querySelectorAll("[data-countdown]").forEach(el => {
  const days = Math.max(0, Math.ceil((new Date(el.dataset.countdown + "T08:00:00") - Date.now()) / 864e5)); el.textContent = days;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !days) return;
  new IntersectionObserver((es, io) => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); const t0 = performance.now(); const step = t => { const k = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(days * e); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }, { threshold: .6 }).observe(el);
});

/* ---------- Sheet index under the opening numbers: what's on the page, in order, like page 1 of a drawing set ---------- */
(() => {
  const stats = document.querySelector("main .stats"); if (!stats) return;
  const INFO = { internship: ["Internship", "Summer 2027 and what I bring"], projects: ["Projects", "Six builds, tests and studies"], skills: ["Skills", "SolidWorks, MATLAB, bilingual and more"], experience: ["Experience", "School and the hospital job"], medical: ["Why medical", "How the pharmacy led me here"], shpe: ["SHPE", "The national convention"], about: ["About", "Where I come from"], contact: ["Contact", "Email, phone, references"] };
  const secs = [...document.querySelectorAll("main section[id]")].filter(s => INFO[s.id]); if (secs.length < 4) return;
  const nav = document.createElement("nav"); nav.className = "sheet-index reveal"; nav.setAttribute("aria-label", "On this page");
  nav.innerHTML = `<p class="si-title">Sheet index<span>${secs.length} sheets · tap one to jump</span></p><ol>${secs.map((s, i) => `<li><a href="#${s.id}"><b>${String(i + 1).padStart(2, "0")}</b><span>${INFO[s.id][0]}</span><small>${INFO[s.id][1]}</small></a></li>`).join("")}</ol>`;
  stats.after(nav);
  const links = [...nav.querySelectorAll("a")];
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle("here", a.hash === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
  secs.forEach(s => io.observe(s));
})();

/* ---------- OnePlus-style: scroll-lit statement ---------- */
(() => {
  const sec = document.querySelector(".statement"); if (!sec) return;
  const t = sec.querySelector(".st-text"), GOLD = t.dataset.gold ? new RegExp(t.dataset.gold, "i") : /SolidWorks|working|tested|build/i;
  // glow: a wide, faint copy of each laser line (far cheaper than a blur filter that redraws on every scroll)
  const beams = sec.querySelector(".st-lasers"); [...beams.children].forEach(b => { const g = b.cloneNode(); g.setAttribute("class", "glow"); beams.prepend(g); });
  t.innerHTML = t.textContent.trim().split(/\s+/).map(w => `<span${GOLD.test(w) ? ' class="gold"' : ""}>${w}</span>`).join(" ");
  const words = [...t.children];
  if (document.documentElement.classList.contains("calm")) { words.forEach(w => w.classList.add("on")); return; }
  let raf = 0;
  const run = () => { raf = 0; const r = sec.getBoundingClientRect(), span = r.height - innerHeight; const p = Math.min(1, Math.max(0, -r.top / span));
    sec.style.setProperty("--p", p.toFixed(3)); const lit = Math.round(p * 1.35 * words.length); words.forEach((w, i) => w.classList.toggle("on", i < lit)); };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(run); }, { passive: true }); addEventListener("resize", run); run();
})();

/* ---------- OnePlus-style: floating chapter pill ---------- */
(() => {
  const NAMES = { internship: "Internship", projects: "Projects", skills: "Skills", experience: "Experience", medical: "Why medical", shpe: "SHPE", about: "About", contact: "Contact" };
  const secs = [...document.querySelectorAll("main section[id]")].filter(s => NAMES[s.id]); if (!secs.length) return;
  const pill = document.createElement("button"); pill.type = "button"; pill.className = "chapter-pill"; pill.setAttribute("aria-label", "Next section");
  pill.innerHTML = `<b></b><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`; document.body.append(pill);
  const num = pill.querySelector("b"), name = pill.querySelector("span"); let cur = -1, raf = 0, idle = 0, moved = false;
  function set(k) { if (k === cur) return; cur = k; pill.classList.add("swap"); setTimeout(() => { num.textContent = String(k + 1).padStart(2, "0"); name.textContent = NAMES[secs[k].id]; pill.classList.remove("swap"); }, 160);
    const nx = secs[k + 1]; pill.setAttribute("aria-label", nx ? `Now: ${NAMES[secs[k].id]}. Go to ${NAMES[nx.id]}` : `Now: ${NAMES[secs[k].id]}. Back to top`); }
  function run() { raf = 0; const mid = innerHeight * .4; let k = -1; secs.forEach((s, n) => { if (s.getBoundingClientRect().top < mid) k = n; });
    const last = secs[secs.length - 1].getBoundingClientRect(); const end = last.bottom < innerHeight * .6;
    // shows while you scroll, then steps out of the way so it never sits on a button
    pill.classList.toggle("show", k >= 0 && !end && moved); clearTimeout(idle); idle = setTimeout(() => { if (!pill.matches(":hover, :focus-visible")) pill.classList.remove("show"); }, 1400); if (k >= 0) set(k);
    const d = document.documentElement; pill.style.setProperty("--read", (scrollY / Math.max(1, d.scrollHeight - innerHeight)).toFixed(3)); }
  pill.addEventListener("click", () => { const nx = secs[cur + 1]; if (nx) nx.scrollIntoView({ behavior: "smooth" }); else scrollTo({ top: 0, behavior: "smooth" }); });
  addEventListener("scroll", () => { moved = true; if (!raf) raf = requestAnimationFrame(run); }, { passive: true }); run();
})();

/* ---------- Bento: play the trebuchet clip while the tile is on screen ---------- */
(() => {
  const v = document.querySelector(".bento video"); if (!v || document.documentElement.classList.contains("calm") || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(es => es[0].isIntersecting ? v.play().catch(() => {}) : v.pause(), { threshold: .4 }).observe(v);
})();

/* ---------- Case-study section bar: keep the active pill in view on phones ---------- */
(() => {
  const toc = document.querySelector(".prose aside .toc"); if (!toc) return;
  new MutationObserver(() => { const a = toc.querySelector("a.active"); if (a && toc.scrollWidth > toc.clientWidth) toc.scrollTo({ left: a.offsetLeft - toc.clientWidth / 2 + a.offsetWidth / 2 }); })
    .observe(toc, { subtree: true, attributeFilter: ["class"] });
})();

/* ---------- Lineup: scroll slides four models past their giant names; phones swipe instead ---------- */
(() => {
  const root = document.querySelector("[data-lineup]"); if (!root) return;
  const track = root.querySelector(".lu-track"), cars = [...track.children], nav = root.querySelector(".lu-nav"), pin = root.querySelector(".lu-pin");
  const names = cars.map(c => c.querySelector(".lu-big")), pics = cars.map(c => c.querySelector(".lu-pic")), caps = cars.map(c => c.querySelector(".lu-cap"));
  const still = matchMedia("(prefers-reduced-motion: reduce)"), roomy = matchMedia("(min-width: 901px) and (min-height: 640px)");
  const btns = cars.map((c, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = c.dataset.name; b.addEventListener("click", () => go(i)); nav.append(b); return b; });
  let raf = 0, on = -1;
  const swipe = () => root.classList.contains("swipe");
  const travel = () => root.offsetHeight - pin.offsetHeight, navH = () => parseFloat(getComputedStyle(pin).top) || 64;
  function mark(i) { if (i === on) return; on = i; btns.forEach((b, n) => b.setAttribute("aria-pressed", n === i)); }
  function draw() {
    raf = 0;
    if (swipe()) { mark(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))); return; }
    // each model rests in the middle for a moment before the next one slides in
    const p = Math.min(1, Math.max(0, (navH() - root.getBoundingClientRect().top) / Math.max(1, travel()))) * (cars.length - 1);
    const k = Math.floor(p), f = p - k, e = Math.min(1, Math.max(0, (f - .25) / .5)), x = k + e * e * (3 - 2 * e), w = cars[0].offsetWidth;
    track.style.transform = `translate3d(${-x * w}px,0,0)`;
    pics.forEach((p, i) => { const d = Math.min(1, Math.abs(x - i)); p.style.transform = `scale(${(1 - .16 * d).toFixed(4)})`; caps[i].style.opacity = Math.max(0, 1 - d * 2.4).toFixed(3); });   // models shrink back as they leave, and the next one comes forward
    names.forEach((n, i) => { n.style.transform = `translateX(calc(-50% + ${((x - i) * w * .35).toFixed(1)}px))`; n.style.opacity = Math.max(0, 1 - Math.abs(x - i) * 2.2).toFixed(3); });   // the name drifts slower than the model, and fades so two never overlap
    mark(Math.round(x));
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function go(i) {
    if (swipe()) track.scrollTo({ left: i * track.clientWidth, behavior: still.matches ? "auto" : "smooth" });
    else scrollTo({ top: root.getBoundingClientRect().top + scrollY - navH() + travel() * i / (cars.length - 1), behavior: "smooth" });
  }
  function mode() { root.classList.toggle("swipe", still.matches || !roomy.matches); pics.forEach((p, i) => { p.style.transform = caps[i].style.opacity = ""; }); track.style.transform = ""; names.forEach(n => { n.style.transform = n.style.opacity = ""; }); track.scrollLeft = 0; draw(); }
  track.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && e.target === track) { e.preventDefault(); go(Math.min(cars.length - 1, Math.max(0, on + d))); } });
  // tabbing to a link brings its model into view
  track.addEventListener("focusin", e => { const i = cars.indexOf(e.target.closest(".lu-car")); if (i >= 0 && i !== on && e.target.matches(":focus-visible")) { pin.scrollLeft = 0; go(i); } });
  pin.addEventListener("scroll", () => { pin.scrollLeft = 0; });
  track.addEventListener("scroll", ask, { passive: true }); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", mode); roomy.addEventListener("change", mode); still.addEventListener?.("change", mode);
  mode();
})();

/* ---------- Coursework: pick a subject and the matching classes light up in every term ---------- */
(() => {
  const root = document.querySelector("[data-courses]"); if (!root) return;
  const SUBJECTS = [["", "All"], ["make", "Design and making"], ["mech", "Mechanics and materials"], ["heat", "Heat and fluids"], ["math", "Math and code"], ["sci", "Science and circuits"], ["pro", "Communication"]];
  const bar = root.querySelector(".co-filter"), all = [...root.querySelectorAll("[data-c]")];
  bar.innerHTML = SUBJECTS.map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${!k}">${t}<i>${k ? all.filter(c => c.dataset.c === k).length : all.length}</i></button>`).join("");
  bar.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.s; [...bar.children].forEach(o => o.setAttribute("aria-pressed", o === b)); root.classList.toggle("picking", !!k); all.forEach(c => c.classList.toggle("hit", c.dataset.c === k)); });
})();

/* ---------- Degree bar: August 2024 to May 2028, filled to today ---------- */
document.querySelectorAll("[data-degree]").forEach(el => { const a = new Date(2024, 7, 1), b = new Date(2028, 4, 1), p = Math.round(Math.min(1, Math.max(0, (Date.now() - a) / (b - a))) * 100); el.style.setProperty("--done", p + "%"); const s = document.createElement("small"); s.textContent = p + "% of the way there"; el.after(s); });

/* ---------- The side ruler waits until you leave the first screen ---------- */
if (document.querySelector(".hero-band")) { const top = () => document.documentElement.classList.toggle("at-top", scrollY < innerHeight * .45); addEventListener("scroll", top, { passive: true }); top(); }

/* ---------- Anything off-screen rests: CSS animations pause until their section comes back ---------- */
(() => {
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("asleep", !e.isIntersecting)), { rootMargin: "120px 0px" });
  document.querySelectorAll("header.band, main > .wrap > *, .prose article > section, .tl-item, .projects > *, .footer").forEach(el => io.observe(el));
})();

/* ---------- Opening a project: the picture you clicked grows into that page's opening ---------- */
(() => {
  const PAGE = { "claw-machine": "claw", "mustang-aerodynamics": "mustang", "carburizing": "carb", "jump-simulation": "jump", "syringe": "syringe", "trebuchet": "treb" };
  addEventListener("click", e => {
    const a = e.target.closest?.("a[href]"); if (!a || a.target || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const key = PAGE[(a.pathname.match(/case-studies\/([\w-]+)\.html$/) || [])[1]]; if (!key) return;
    const box = a.closest(".lu-car, .np, .jb-win, .stop, .project-card, .pick, .med2, .co-terms a, .jb-item, .jb-banner, .jb-me") || a;
    const pic = [...box.querySelectorAll(".lu-pic, .project-media, .stop-pic, .pick-pic, img, video, .curve")].find(p => { const r = p.getBoundingClientRect(); return r.width > 60 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(p).visibility !== "hidden"; });
    // one picture per name: anything else on this page gives its name up
    document.querySelectorAll('[style*="view-transition-name"], [data-vt]').forEach(p => { p.style.viewTransitionName = "none"; });
    if (pic) { pic.dataset.vt = ""; pic.style.viewTransitionName = "media-" + key; }
  });
  // fetch a page when a link is pressed or hovered, so it's ready by the time it opens
  if (HTMLScriptElement.supports?.("speculationrules")) { const s = document.createElement("script"); s.type = "speculationrules"; s.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/assets/*" } }, { not: { href_matches: "/*.pdf" } }] }, eagerness: "moderate" }] }); document.head.append(s); }
})();

/* ---------- Quick finder: Ctrl+K, / or the search button jumps to any project, skill, page or action ---------- */
(() => {
  const me = document.currentScript;
  if (!me || !window.HTMLDialogElement || !("showModal" in HTMLDialogElement.prototype)) return;
  const root = new URL("../", me.src).href, here = location.href.split("#")[0], mail = "juancorenr4@gmail.com";
  const P = (t, sub, url, pic, kw) => ({ g: "Projects", t, sub, url: root + url, pic: root + "assets/img/" + pic, kw });
  const T = (t, sub, url, kw) => ({ g: "Try it", t, sub, url: root + url, kw });
  const G = (t, sub, url, kw) => ({ g: "Pages", t, sub, url: /^https?:/.test(url) ? url : root + url, kw });
  const items = [
    P("MST Claw Machine", "1st place · 93% grab success", "case-studies/claw-machine.html", "lineup-claw.webp", "claw machine cad solidworks 3d printing petg pneumatics corexy gantry string assembly team budget prototyping fabrication"),
    P("Trebuchet challenge", "1st of 25 teams", "case-studies/trebuchet.html", "lineup-trebuchet.webp", "trebuchet design build physics energy competition testing prototyping fabrication"),
    P("Mustang drag study", "5.6% lower drag coefficient", "case-studies/mustang-aerodynamics.html", "mustang-2022-side.webp", "mustang car wind tunnel cfd flow simulation solidworks fluids aerodynamics drag 3d printing automotive testing team"),
    P("20 mL syringe", "3 parts, 4 drawings in SolidWorks", "case-studies/syringe.html", "lineup-syringe.webp", "syringe cad solidworks drawings medical devices luer lock assembly"),
    P("Carburized steel", "31 → 60 HRC after 6 hours", "case-studies/carburizing.html", "lineup-steel.webp", "steel carburizing materials hardness vickers rockwell heat treatment astm e384 lab report microscope manufacturing testing"),
    P("Problems in MATLAB", "A 39 km jump model, and four more", "case-studies/jump-simulation.html", "matlab-code.jpg", "matlab code programming numerical methods simulation tensile stress truss heat transfer newton analysis"),
    T("Play the claw machine in 3D", "Claw machine", "case-studies/claw-machine.html#play", "game interactive"),
    T("Fire the trebuchet yourself", "Trebuchet", "case-studies/trebuchet.html#fire", "game interactive physics launch"),
    T("Run the wind tunnel", "Mustang drag study", "case-studies/mustang-aerodynamics.html#tunnel", "interactive cfd airflow"),
    T("Fill the syringe", "20 mL syringe", "case-studies/syringe.html#fill", "interactive 3d volume liquid"),
    T("Test the steel", "Carburized steel", "case-studies/carburizing.html#marks", "interactive hardness vickers indent"),
    T("Jump from 39 km", "Problems in MATLAB", "case-studies/jump-simulation.html#model", "stratosphere simulation freefall"),
    G("Home", "", "index.html", "start main portfolio"),
    G("Timeline", "2022 to 2028, one gear turn at a time", "timeline.html", "history years schedule"),
    G("What I bring to an internship", "Summer 2027", "index.html#internship", "hire intern summer 2027"),
    G("Experience", "Hospital pharmacy technician since June 2022", "index.html#experience", "work job pharmacy technician"),
    G("How the pharmacy got me into medical devices", "", "index.html#medical", "medical devices pharmacy"),
    G("Skills and coursework", "", "index.html#skills", "classes tools software courses solidworks simulation matlab excel c++ fusion 360 3d printing bilingual spanish english technical writing"),
    G("SHPE National Convention", "Indianapolis, October 2026", "index.html#shpe", "shpe hispanic engineers"),
    G("About me", "", "index.html#about", "bio story family"),
    G("Outside engineering", "F1, fútbol, golf and the outdoors", "outside.html", "hobbies formula 1 soccer golf fishing hiking rafting red bull"),
    G("Contact and references", "", "index.html#contact", "reach references"),
    { g: "Do it", t: "Email me", sub: mail, url: `mailto:${mail}?subject=Summer%202027%20engineering%20internship`, kw: "contact mail hire" },
    { g: "Do it", t: "Copy my email", sub: mail, act: "copy", kw: "clipboard contact" },
    { g: "Do it", t: "Open my résumé", sub: "PDF", url: root + "Resumejce.pdf", kw: "resume cv" },
    { g: "Do it", t: "Download the portfolio PDF", sub: "10 pages", url: root + "assets/docs/Juan-Corona-Enriquez-Portfolio.pdf", kw: "print summary" },
    { g: "Do it", t: "LinkedIn", sub: "", url: "https://www.linkedin.com/in/mecengineering-juancorenr", kw: "profile connect" },
    { g: "Do it", t: "GitHub", sub: "The code behind this site", url: "https://github.com/juancorenr4-web", kw: "code source" },
    { g: "Do it", t: "Switch light or dark", sub: "", act: "theme", kw: "theme mode color" }
  ];
  const icon = { "Try it": '<path d="M8 5.5v13l10.5-6.5z"/>', Pages: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/>', "Do it": '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>' };
  const pretty = { solidworks: "SolidWorks", matlab: "MATLAB", cad: "CAD", cfd: "CFD", petg: "PETG", "3d": "3D", astm: "ASTM", e384: "E384", corexy: "CoreXY", vickers: "Vickers", rockwell: "Rockwell", newton: "Newton", luer: "Luer", shpe: "SHPE" };
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  items.forEach(it => { it.n = norm(it.t); it.s = norm(it.sub || ""); it.k = norm(it.kw || ""); });

  const dlg = document.createElement("dialog");
  dlg.className = "finder"; dlg.setAttribute("aria-label", "Jump to");
  dlg.innerHTML = `<div class="fx-in"><div class="fx-head"><span class="fx-prompt" aria-hidden="true">&gt;_</span><input type="text" role="combobox" aria-expanded="true" aria-controls="fx-list" aria-autocomplete="list" aria-label="Jump to a project, a skill, a page or an action" placeholder="Jump to a project, a skill or an action" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><ul id="fx-list" role="listbox" aria-label="Results"></ul><div class="fx-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span>Try “SolidWorks”, “wind tunnel” or “résumé”</span></div></div>`;
  document.body.appendChild(dlg);
  const input = dlg.querySelector("input"), list = dlg.querySelector("ul");
  let shown = [], at = 0, opener = null;

  const render = () => {
    const q = norm(input.value.trim()), words = q.split(/\s+/).filter(Boolean);
    if (!words.length) shown = items.filter(it => it.g !== "Pages" || /^(Timeline|What I bring)/.test(it.t)).map(it => ({ it }));
    else shown = items.map((it, i) => {
      let score = 0; const hits = [];
      for (const w of words) {
        if (it.n.startsWith(w)) score += 4; else if (it.n.split(/[\s-]+/).some(x => x.startsWith(w))) score += 3; else if (it.n.includes(w)) score += 2;
        else if (it.s.includes(w)) score += 1.5; else if (it.k.includes(w)) { score += 1; hits.push(it.k.split(" ").find(x => x.startsWith(w)) || w); } else return null;
      }
      return { it, score: score - i / 1000, hit: hits.map(h => pretty[h] || h).join(" ") };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    at = 0;
    let last = "";
    list.innerHTML = shown.length ? shown.map(({ it, hit }, i) => {
      const head = !words.length && it.g !== last ? `<li class="fx-h" role="presentation">${it.g}</li>` : ""; last = it.g;
      const pic = it.pic ? `<img src="${it.pic}" alt="" loading="lazy">` : `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[it.g]}</svg>`;
      const sub = hit ? `${esc(it.sub || "")}${it.sub ? " · " : ""}uses <mark>${esc(hit)}</mark>` : esc(it.sub || "");
      return `${head}<li class="fx" role="option" id="fx-${i}" data-i="${i}" aria-selected="${i === 0}"><span class="fx-pic${it.pic ? "" : " ic"}">${pic}</span><span class="fx-t"><b>${esc(it.t)}</b>${sub ? `<small>${sub}</small>` : ""}</span><span class="fx-g">${it.g}</span></li>`;
    }).join("") : `<li class="fx-empty" role="presentation">Nothing for “${esc(input.value.trim())}”. Try “CAD”, “wind tunnel” or “résumé”.</li>`;
    input.setAttribute("aria-activedescendant", shown.length ? "fx-0" : "");
  };
  const move = d => {
    if (!shown.length) return;
    list.querySelector(`#fx-${at}`)?.setAttribute("aria-selected", "false");
    at = (at + d + shown.length) % shown.length;
    const li = list.querySelector(`#fx-${at}`); li.setAttribute("aria-selected", "true"); li.scrollIntoView({ block: "nearest" });
    input.setAttribute("aria-activedescendant", li.id);
  };
  const go = i => {
    const it = shown[i]?.it; if (!it) return;
    if (it.act === "copy") {
      const done = () => { const s = list.querySelector(`#fx-${i} small`); if (s) s.textContent = "Copied. Talk soon!"; setTimeout(() => dlg.close(), 900); };
      navigator.clipboard?.writeText(mail).then(done, () => { location.href = `mailto:${mail}`; });
      return;
    }
    dlg.close();
    if (it.act === "theme") { document.querySelector(".nav .theme-btn:not(.gear-btn):not(.find-btn), .theme-btn.floating")?.click(); return; }
    if (/^https?:/.test(it.url) && !it.url.startsWith(root)) { open(it.url, "_blank", "noopener"); return; }
    const [page, hash] = it.url.split("#");
    if (hash && page === here) { const el = document.getElementById(hash); if (el) { el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); history.replaceState(null, "", "#" + hash); return; } }
    location.href = it.url;
  };
  const show = () => { if (dlg.open) return; opener = document.activeElement; input.value = ""; render(); dlg.showModal(); input.focus(); };

  input.addEventListener("input", render);
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); go(at); }
  });
  list.addEventListener("click", e => { const li = e.target.closest(".fx"); if (li) go(+li.dataset.i); });
  list.addEventListener("pointermove", e => { const li = e.target.closest(".fx"); if (li && +li.dataset.i !== at) move(+li.dataset.i - at); });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); });
  document.addEventListener("keydown", e => {
    const typing = e.target.closest?.("input, textarea, select, [contenteditable='true']");
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); dlg.open ? dlg.close() : show(); }
    else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); show(); }
  });

  // a search button in the nav, next to the settings and theme buttons
  const menu = document.querySelector(".nav .menu-btn");
  if (menu) {
    const b = document.createElement("button");
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    b.type = "button"; b.className = "theme-btn find-btn"; b.title = `Jump to anything (${mac ? "⌘" : "Ctrl+"}K)`; b.setAttribute("aria-label", "Jump to anything"); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-keyshortcuts", "Control+K /");
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>';
    b.addEventListener("click", show);
    menu.before(b);
    // on small screens the settings button moves into the menu, so the bar stays tidy
    const ul = document.getElementById("nav-links");
    if (ul) {
      const li = document.createElement("li"); li.className = "nav-find";
      li.innerHTML = '<button type="button">Site settings</button>';
      li.firstChild.addEventListener("click", () => { if (ul.classList.contains("open")) menu.click(); setTimeout(() => document.querySelector(".gear-btn")?.click()); });
      ul.append(li);
    }
  }
})();

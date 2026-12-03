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

/* ---------- CoreXY interactive ----------
   Two crank wheels drive one string loop. Each wheel follows its own pointer,
   so on touch screens both can be turned at once. Keyboard: A/D = crank A,
   Left/Right arrows = crank B (hold both). Equations from the design report:
   dX = 1/2 (dA + dB), dY = 1/2 (dA - dB). */
(() => {
  const root = document.querySelector("[data-corexy]");
  if (!root) return;
  const out = root.querySelector(".readout");
  const carriage = root.querySelector("#carriage");
  const gantry = root.querySelector("#gantry");
  const trail = root.querySelector("#trail");
  const MM_PER_DEG = 0.25;      // string pulled per degree of crank (90 mm per turn)
  const LIMIT = 100;            // play area half-width in mm
  const SCALE = 1.4;            // svg units per mm
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const st = { a: 0, b: 0 };    // string travel in mm
  const ang = { a: 0, b: 0 };   // wheel angle for drawing
  const cranks = {};
  let pts = [];
  let tween = null;

  // try to apply a change in string travel; reject the part that would leave the play area
  function apply(da, db) {
    const na = st.a + da, nb = st.b + db;
    const x = 0.5 * (na + nb), y = 0.5 * (na - nb);
    if (Math.abs(x) <= LIMIT && Math.abs(y) <= LIMIT) {
      st.a = na; st.b = nb;
      ang.a += da / MM_PER_DEG; ang.b += db / MM_PER_DEG;
      return true;
    }
    return false;
  }

  function draw() {
    const dX = 0.5 * (st.a + st.b), dY = 0.5 * (st.a - st.b);
    const cx = 200 + dX * SCALE, cy = 200 - dY * SCALE;
    carriage.setAttribute("transform", `translate(${cx.toFixed(1)},${cy.toFixed(1)})`);
    gantry.setAttribute("transform", `translate(0,${(cy - 200).toFixed(1)})`);
    for (const k of ["a", "b"]) {
      const c = cranks[k];
      c.wheel.setAttribute("transform", `rotate(${ang[k].toFixed(1)} 60 60)`);
      const v = Math.round(st[k]);
      c.val.textContent = (v > 0 ? "+" : "") + v + " mm";
      c.el.setAttribute("aria-valuenow", v);
    }
    out.innerHTML = `ΔX = ½(ΔA + ΔB) = <b>${dX.toFixed(0)} mm</b><br>ΔY = ½(ΔA − ΔB) = <b>${dY.toFixed(0)} mm</b>`;
    const p = `${cx.toFixed(1)},${cy.toFixed(1)}`;
    if (pts[pts.length - 1] !== p) { pts.push(p); if (pts.length > 120) pts.shift(); }
    trail.setAttribute("points", pts.join(" "));
  }

  // wheel dragging (one pointer per wheel, so two thumbs work together)
  root.querySelectorAll("[data-crank]").forEach(el => {
    const k = el.dataset.crank;
    const c = cranks[k] = { el, wheel: el.querySelector(".wheel"), val: el.querySelector(".crank-val"), id: null, last: 0 };
    const angleOf = e => {
      const r = el.querySelector("svg").getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    };
    el.addEventListener("pointerdown", e => {
      if (c.id !== null) return;
      tween = null;
      c.id = e.pointerId; c.last = angleOf(e);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
      el.classList.add("turning");
      e.preventDefault();
    });
    el.addEventListener("pointermove", e => {
      if (e.pointerId !== c.id) return;
      const a = angleOf(e);
      let d = a - c.last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      c.last = a;
      const mm = d * MM_PER_DEG;
      // "Turn together": the other wheel follows, same way (+1) or opposite (-1)
      if (k === "a") apply(mm, mm * link);
      else apply(mm * link, mm);
      draw();
    });
    const end = e => {
      if (e.pointerId !== c.id) return;
      c.id = null;
      root.querySelectorAll("[data-crank]").forEach(w => w.classList.remove("turning"));
    };
    el.addEventListener("pointerdown", () => {
      if (link) root.querySelectorAll("[data-crank]").forEach(w => w.classList.add("turning"));
    });
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  });

  // keyboard: hold keys for both cranks at the same time
  const held = new Set();
  const KEYS = { a: ["a", "d"], b: ["arrowleft", "arrowright"] };
  root.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();
    if ([...KEYS.a, ...KEYS.b].includes(key)) {
      e.preventDefault();
      if (!held.size) { last = performance.now(); requestAnimationFrame(keyLoop); }
      held.add(key);
      tween = null;
    }
  });
  root.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
  root.addEventListener("blur", () => held.clear(), true);
  let last = 0;
  function keyLoop(now) {
    if (!held.size) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const rate = 60 * dt;   // mm per second of string
    let da = (held.has("d") ? rate : 0) - (held.has("a") ? rate : 0);
    let db = (held.has("arrowright") ? rate : 0) - (held.has("arrowleft") ? rate : 0);
    if (link && da && !db) db = da * link;
    else if (link && db && !da) da = db * link;
    // if the combined move hits a wall, try each crank on its own so you can slide along it
    if (!apply(da, db)) { apply(da, 0); apply(0, db); }
    draw();
    requestAnimationFrame(keyLoop);
  }

  // "Turn together" switch
  let link = 0;
  const cranksBox = root.querySelector(".cranks");
  root.querySelectorAll("[data-link]").forEach(btn => btn.addEventListener("click", () => {
    link = Number(btn.dataset.link);
    root.querySelectorAll("[data-link]").forEach(b => b.setAttribute("aria-checked", b === btn));
    cranksBox.classList.toggle("linked", link !== 0);
  }));

  // presets: both cranks turn together, animated
  root.querySelectorAll("[data-preset]").forEach(btn => btn.addEventListener("click", () => {
    const [ta, tb] = btn.dataset.preset.split(",").map(Number);
    if (ta === 0 && tb === 0) pts = [];
    if (reduce) { apply(ta - st.a, tb - st.b) || (st.a = ta, st.b = tb); draw(); return; }
    tween = { fa: st.a, fb: st.b, ta, tb, t0: performance.now(), dur: 1400 };
    requestAnimationFrame(function step(now) {
      if (!tween) return;
      const p = Math.min(1, (now - tween.t0) / tween.dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const na = tween.fa + (tween.ta - tween.fa) * e, nb = tween.fb + (tween.tb - tween.fb) * e;
      apply(na - st.a, nb - st.b);
      root.querySelectorAll("[data-crank]").forEach(el => el.classList.toggle("turning", p < 1));
      draw();
      if (p < 1) requestAnimationFrame(step); else tween = null;
    });
  }));

  // First time the demo scrolls into view, play a short tour so visitors see it moves.
  // Any touch, click or key press by the visitor cancels it.
  let touched = false;
  ["pointerdown", "keydown"].forEach(ev => root.addEventListener(ev, () => { touched = true; }, { capture: true }));
  const preset = v => root.querySelector(`[data-preset="${v}"]`);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function tour() {
    for (const step of ["80,80", "80,-80", "0,0"]) {
      if (touched) return;
      root.classList.add("touring");
      preset(step)?.classList.add("flash");
      preset(step)?.click();
      await wait(1700);
      preset(step)?.classList.remove("flash");
      if (touched) break;
      await wait(500);
    }
    root.classList.remove("touring");
    pts = [];
    draw();
  }
  if (!reduce && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      setTimeout(() => { if (!touched) tour(); }, 700);
    }, { threshold: 0.6 });
    io.observe(root);
  }

  draw();
})();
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
    ["timeline", "Engineering timeline"]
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

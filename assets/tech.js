/* High-tech layer: HUD corners with scan sweeps, decoding headings,
   section load meters and a hero crosshair. Black and gold only. */
(() => {
  const calm = document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const IO = "IntersectionObserver" in window;

  /* ---- HUD corners on the main panels and pictures ---- */
  const TARGETS = [
    [".project-media", "IMG"], [".stats.bento", "DATA"], [".picks", "FIELD"],
    [".board", "TOOLS"], [".shpe2-hero", "SHPE"], [".film", "FILM"], [".ab-stage", "ID"], [".role-main", "JOB"],
    [".h2-specs", "SPEC"], [".med .why, .med article", "MED"],
    [".prose figure", "FIG"], [".hero-figure", "VIEW"], [".viz-root", "PLOT"], [".ox-art", "VIEW"], [".ox-map .map", "MAP"],
    [".contact-band, .contact-card", "LINK"]
  ];
  const hosts = new Set();
  TARGETS.forEach(([sel, tag]) => document.querySelectorAll(sel).forEach((el, i) => {
    if (hosts.has(el) || el.closest(".hud-host") || el.querySelector(".hud-host")) return;
    if (getComputedStyle(el).position === "static") el.classList.add("hud-host"); else el.classList.add("hud-host");
    const c = document.createElement("span"); c.className = "hud-c"; c.setAttribute("aria-hidden", "true");
    c.innerHTML = `<b>${tag}-${String(i + 1).padStart(2, "0")}</b>`;
    el.append(c); hosts.add(el);
  }));
  if (IO) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("hud-on"); io.unobserve(e.target); } }), { threshold: .2 });
    hosts.forEach(h => io.observe(h));
  } else hosts.forEach(h => h.classList.add("hud-on"));

  /* ---- Decoding headings: letters scramble, then lock in left to right ---- */
  const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&/<>";
  function decode(h) {
    const nodes = []; const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".sheet-no") || !n.nodeValue.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    while (walk.nextNode()) nodes.push([walk.currentNode, walk.currentNode.nodeValue]);
    if (!nodes.length) return;
    const total = nodes.reduce((n, [, t]) => n + t.length, 0), dur = Math.min(900, 300 + total * 18), t0 = performance.now();
    h.setAttribute("aria-label", nodes.map(([, t]) => t).join("").trim()); h.classList.add("decoding"); h.style.height = h.offsetHeight + "px"; h.style.overflow = "hidden";
    (function frame(now) {
      const p = Math.min(1, (now - t0) / dur), locked = Math.floor(p * total); let k = 0;
      nodes.forEach(([n, t]) => { n.nodeValue = [...t].map(ch => { const i = k++; return i < locked || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]; }).join(""); });
      if (p < 1) requestAnimationFrame(frame); else { nodes.forEach(([n, t]) => n.nodeValue = t); h.classList.remove("decoding"); h.removeAttribute("aria-label"); h.style.height = h.style.overflow = ""; }
    })(t0);
  }
  if (!calm && IO && !document.body.classList.contains("home")) {
    const heads = document.querySelectorAll("main section h2, .prose h2, .hire2 h2, .shpe2 h2");
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); decode(e.target); } }), { threshold: .6 });
    heads.forEach(h => io.observe(h));
  }

  /* ---- Load meter on each home section label ---- */
  setTimeout(() => {
    document.querySelectorAll("h2 > .sheet-no").forEach(lab => {
      const m = document.createElement("span"); m.className = "load"; m.innerHTML = "<i></i>".repeat(8);
      const pct = document.createElement("span"); pct.className = "load-pct"; pct.textContent = "0%";
      const caret = document.createElement("span"); caret.className = "caret";
      lab.append(m, pct, caret);
      const bars = [...m.children];
      const fill = () => { if (calm) { bars.forEach(b => b.classList.add("on")); pct.textContent = "100%"; return; }
        let v = 0; const t = setInterval(() => { v = Math.min(100, v + 4 + Math.random() * 9); pct.textContent = Math.round(v) + "%"; bars.forEach((b, i) => b.classList.toggle("on", i < Math.round(v / 12.5))); if (v >= 100) clearInterval(t); }, 45); };
      if (IO) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fill(); } }, { threshold: 1 }); io.observe(lab); } else fill();
    });
  }, 0);

})();

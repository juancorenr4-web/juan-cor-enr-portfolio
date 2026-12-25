/* Tags the page for motion.css: splits headings into words, staggers table rows and footer cells. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("motion");

  // headings: wrap each word, leaving spaces and any nested elements (like section numbers) alone
  document.querySelectorAll(".section-head h2, .prose h2, .prose section > h3, .contact h2").forEach(h => {
    let i = 0;
    [...h.childNodes].forEach(n => {
      if (n.nodeType !== 3 || !n.textContent.trim()) return;
      const f = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return;
        if (/^\s+$/.test(t)) { f.append(" "); return; }
        const w = document.createElement("span");
        w.className = "w"; w.style.setProperty("--w", Math.min(i++, 9)); w.textContent = t;
        f.append(w);
      });
      n.replaceWith(f);
    });
    h.classList.add("split");
  });

  // project cards: alternate sides
  document.querySelectorAll(".projects > .project-card").forEach((c, i) => c.style.setProperty("--from", (i % 2 ? 1 : -1) * 46 + "px"));

  const once = (els, opt, done) => {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in"); io.unobserve(e.target); done?.(e.target);
    }), opt);
    els.forEach(el => io.observe(el));
  };
  // h3s and callouts deep inside long sections animate when they are reached, not when the section starts
  once(document.querySelectorAll(".prose h3.split"), { rootMargin: "0px 0px -10% 0px" });

  // table rows (skip tables folded away inside "Show data table")
  const bodies = [...document.querySelectorAll("table.data tbody")].filter(b => !b.closest("details"));
  bodies.forEach(b => { b.classList.add("rows"); [...b.rows].forEach((r, i) => r.style.setProperty("--r", Math.min(i, 14))); });
  once(bodies, { rootMargin: "0px 0px -12% 0px" }, b => setTimeout(() => b.classList.add("done"), 1500));

  // footer title block
  const tb = document.querySelector(".title-sheet");
  if (tb) { [...tb.children].forEach((c, i) => c.style.setProperty("--c", i)); once([tb], { threshold: .3 }); }

  // safety net: a fast scroll can jump past something before the observers see it, so show anything already reached
  const pending = () => document.querySelectorAll(".reveal:not(.in), .prose h3.split:not(.in), tbody.rows:not(.in), .title-sheet:not(.in)");
  let timer;
  const sweep = () => pending().forEach(el => { if (el.getBoundingClientRect().top < innerHeight * .85) el.classList.add("in"); });
  addEventListener("scroll", () => { clearTimeout(timer); timer = setTimeout(sweep, 160); }, { passive: true });
})();

/* The gear that rolls along the gold rack as you scroll. Same tooth size (module) as the rack, so it turns exactly as far as it travels. */
(() => {
  const box = document.querySelector("[data-roll]"); if (!box) return;
  const N = 24, P20 = Math.PI / 9, TAU = Math.PI * 2, inv = a => Math.tan(a) - a, rp = N / 2, rb = rp * Math.cos(P20), ra = rp + 1, rr = rp - 1.25, half = r => Math.PI / (2 * N) + inv(P20) - inv(Math.acos(Math.min(1, rb / r))) - .004;
  const at = (r, a) => (r * Math.cos(a)).toFixed(3) + " " + (r * Math.sin(a)).toFixed(3), hole = (r, x = 0, y = 0) => `M${(x + r).toFixed(3)} ${y.toFixed(3)}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z`;
  const side = [[rr, half(rb) * 1.1], ...[0, 1, 2, 3, 4, 5].map(k => { const r = rb + (ra - rb) * k / 5; return [r, half(r)]; })]; let d = "";
  for (let i = 0; i < N; i++) { const c = i / N * TAU; side.forEach(([r, h], j) => { d += (i || j ? "L" : "M") + at(r, c - h); }); side.slice().reverse().forEach(([r, h]) => { d += "L" + at(r, c + h); }); }
  let web = ""; for (let i = 0; i < 6; i++) web += hole(2.1, 6.1 * Math.cos(i * TAU / 6), 6.1 * Math.sin(i * TAU / 6));
  box.innerHTML = `<svg viewBox="-14 -14 28 28"><defs><linearGradient id="roll-g" gradientUnits="userSpaceOnUse" x1="-9" y1="-11" x2="9" y2="11"><stop offset="0" stop-color="#f3dfae"/><stop offset=".34" stop-color="#b98f45"/><stop offset=".55" stop-color="#e6c988"/><stop offset="1" stop-color="#6f5222"/></linearGradient></defs><g><path fill="url(#roll-g)" fill-rule="evenodd" d="${d}Z${web}${hole(1.5)}"/><g fill="none" stroke="#3b2b0f" stroke-width=".12" opacity=".7"><path d="${hole(9.7)}${hole(2.9)}"/></g></g></svg>`;
  const svg = box.firstChild, turn = svg.querySelector("g"), light = svg.querySelector("linearGradient"), root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)"); let raf = 0;
  const paint = () => { raf = 0; const r = box.getBoundingClientRect(), W = r.width, m = svg.clientWidth / 28, calm = root.classList.contains("calm") || still.matches; if (!m || (r.bottom < -200 && !calm)) return;
    const p = calm ? .8 : Math.min(1.15, Math.max(-.1, 1 - r.bottom / innerHeight)), x = W * (.04 + .92 * p), a = x / (rp * m) * 180 / Math.PI;   // no slipping: angle = distance / pitch radius
    svg.style.transform = `translateX(${x.toFixed(2)}px)`; turn.setAttribute("transform", `rotate(${a.toFixed(3)})`); light.setAttribute("gradientTransform", `rotate(${(-a).toFixed(3)})`); };
  const ask = () => { if (!raf) raf = requestAnimationFrame(paint); }; addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); new MutationObserver(ask).observe(root, { attributeFilter: ["class"] }); paint();
})();

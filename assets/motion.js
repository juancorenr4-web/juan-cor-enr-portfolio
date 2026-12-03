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

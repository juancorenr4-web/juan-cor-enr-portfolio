/* Section load meters. */
(() => {
  const calm = document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const IO = "IntersectionObserver" in window;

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

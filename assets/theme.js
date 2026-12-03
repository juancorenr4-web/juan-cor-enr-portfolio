/* Light / dark mode. Loaded in <head> so the page never flashes the wrong theme.
   First visit follows the device setting; after that the visitor's choice is remembered. */
(() => {
  const html = document.documentElement;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("theme"); } catch (e) { return null; } };
  const current = () => html.dataset.theme;
  const apply = t => { html.dataset.theme = t; };
  const asked = new URLSearchParams(location.search).get("theme");   // ?theme=dark or ?theme=light opens in that mode
  apply(/^(dark|light)$/.test(asked) ? asked : saved() || (mq.matches ? "dark" : "light"));

  const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/></svg>';

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-btn";
    const paint = () => {
      const dark = current() === "dark";
      btn.innerHTML = dark ? SUN : MOON;
      btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
      btn.setAttribute("aria-label", btn.title);
    };
    btn.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (e) { /* private mode: lasts for this page */ }
      const swap = () => { apply(next); paint(); };
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        html.classList.add("theme-fade"); swap();
        setTimeout(() => html.classList.remove("theme-fade"), 400);
        return;
      }
      // the new mode opens as a circle from the button
      const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      html.style.setProperty("--tx", x + "px"); html.style.setProperty("--ty", y + "px");
      html.style.setProperty("--tr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
      html.classList.add("theme-wipe");
      document.startViewTransition(swap).finished.finally(() => html.classList.remove("theme-wipe"));
    });
    paint();
    const menu = document.querySelector(".nav .menu-btn");
    if (menu) menu.before(btn);
    else { btn.classList.add("floating"); document.body.appendChild(btn); }
    mq.addEventListener("change", e => { if (!saved()) { apply(e.matches ? "dark" : "light"); paint(); } });
    window.addEventListener("storage", e => { if (e.key === "theme" && e.newValue) { apply(e.newValue); paint(); } });
  });
})();

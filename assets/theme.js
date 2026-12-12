/* Light / dark mode. Loaded in <head> so the page never flashes the wrong theme.
   The site opens in black and gold; light or "match my device" can be picked in Settings and is remembered. */
(() => {
  const html = document.documentElement;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("theme"); } catch (e) { return null; } };
  const current = () => html.dataset.theme;
  const apply = t => { html.dataset.theme = t; };
  const asked = new URLSearchParams(location.search).get("theme");   // ?theme=dark or ?theme=light opens in that mode
  const resolve = v => v === "device" ? (mq.matches ? "dark" : "light") : v === "light" ? "light" : "dark";
  apply(/^(dark|light)$/.test(asked) ? asked : resolve(saved()));

  // Motion setting: "reduce" calms the whole site, even when the device doesn't ask for it. CSS uses the .calm class;
  // scripts already check prefers-reduced-motion, so that query answers "reduce" while the setting is on.
  const calm = (() => { try { return localStorage.getItem("motion") === "reduce"; } catch (e) { return false; } })();
  if (calm) {
    html.classList.add("calm");
    const real = window.matchMedia.bind(window);
    window.matchMedia = q => /prefers-reduced-motion/.test(q) ? { matches: /reduce/.test(q), media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } } : real(q);
  }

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

    // settings panel: theme (device, light, dark) and motion (device, reduce), remembered on this browser
    if (menu) {
      const gear = document.createElement("button"), panel = document.createElement("div");
      gear.type = "button"; gear.className = "theme-btn gear-btn"; gear.title = "Site settings"; gear.setAttribute("aria-label", "Site settings"); gear.setAttribute("aria-expanded", "false"); gear.setAttribute("aria-controls", "site-settings");
      gear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/><circle cx="12" cy="12" r="6.6"/></svg>';
      panel.id = "site-settings"; panel.className = "settings-pop"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Site settings");
      const group = (name, label, opts) => `<fieldset><legend>${label}</legend>${opts.map(([v, t, d]) => `<label><input type="radio" name="${name}" value="${v}"><span><b>${t}</b><small>${d}</small></span></label>`).join("")}</fieldset>`;
      panel.innerHTML = '<p class="settings-title">Settings</p>' + group("set-theme", "Appearance", [["dark", "Dark", "Black and gold"], ["light", "Light", "Paper and ink"], ["device", "Device", "Match your system"]]) + group("set-motion", "Motion", [["device", "Device", "Follow your system"], ["reduce", "Reduce", "No animations or autoplay"]]) + '<p class="settings-note">Saved on this browser only. No cookies or tracking.</p>';
      const sync = () => { panel.querySelector(`[name=set-theme][value=${/^(light|device)$/.test(saved()) ? saved() : "dark"}]`).checked = true; panel.querySelector(`[name=set-motion][value=${calm ? "reduce" : "device"}]`).checked = true; };
      const place = () => { const r = gear.getBoundingClientRect(), w = panel.offsetWidth || 320; panel.style.top = r.bottom + 10 + "px"; panel.style.left = Math.max(10, Math.min(r.right - w, innerWidth - w - 10)) + "px"; };
      const open = o => { panel.hidden = !o; gear.setAttribute("aria-expanded", String(o)); if (o) { sync(); place(); panel.querySelector("input:checked").focus({ preventScroll: true }); } };
      gear.addEventListener("click", e => { e.stopPropagation(); open(panel.hidden); });
      document.addEventListener("click", e => { if (!panel.hidden && !panel.contains(e.target)) open(false); });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { open(false); gear.focus(); } });
      addEventListener("resize", () => { if (!panel.hidden) place(); });
      panel.addEventListener("change", e => {
        const v = e.target.value;
        if (e.target.name === "set-theme") { try { localStorage.setItem("theme", v); } catch (x) { /* private mode */ } html.classList.add("theme-fade"); apply(resolve(v)); paint(); setTimeout(() => html.classList.remove("theme-fade"), 400); }
        else { try { v === "reduce" ? localStorage.setItem("motion", "reduce") : localStorage.removeItem("motion"); } catch (x) { /* private mode */ } location.reload(); }   // scripts read the motion setting when the page loads
      });
      btn.before(gear); document.body.appendChild(panel);
    }
    mq.addEventListener("change", () => { if (saved() === "device") { apply(resolve("device")); paint(); } });
    window.addEventListener("storage", e => { if (e.key === "theme" && e.newValue) { apply(resolve(e.newValue)); paint(); } });
  });
})();

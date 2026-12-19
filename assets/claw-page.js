/* Claw machine page: section bar, parts table, build-day player, photo filter */
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  const IMG = "../assets/img/claw/";

  /* ---- section bar: mark where you are, and keep that link in view on phones ---- */
  const bar = $(".cm-sub .wrap"), links = $$(".cm-sub a"), spots = links.map(a => document.getElementById(a.hash.slice(1)));
  let here = null, asked = false;
  const mark = () => {
    asked = false;
    let k = -1;
    spots.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) k = i; });
    const a = links[k] || null;
    if (a === here) return;
    here?.classList.remove("on"); here?.removeAttribute("aria-current");
    here = a;
    if (!a) return;
    a.classList.add("on"); a.setAttribute("aria-current", "true");
    bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.offsetWidth / 2, behavior: calm() ? "auto" : "smooth" });
  };
  addEventListener("scroll", () => { if (!asked) { asked = true; requestAnimationFrame(mark); } }, { passive: true });
  mark();

  /* ---- hero: the machine leans slightly with the pointer ---- */
  const hero = $(".cm-hero"), machine = $(".cm-show");
  if (hero && matchMedia("(hover: hover)").matches) hero.addEventListener("pointermove", e => {
    if (calm()) return;
    machine.style.setProperty("--px", (e.clientX / innerWidth - .5) * -16 + "px");
    machine.style.setProperty("--py", (e.clientY / innerHeight - .5) * -10 + "px");
  }, { passive: true });

  /* ---- parts on the table ---- */
  const table = $("[data-spots]");
  if (table) {
    const dots = $$("button", table), out = $(".cm-spot", table);
    const pick = b => {
      dots.forEach(d => { d.classList.toggle("on", d === b); d.setAttribute("aria-pressed", d === b); });
      $("b", out).textContent = b.dataset.n; $("span", out).textContent = b.dataset.d;
    };
    dots.forEach(b => {
      b.addEventListener("click", () => pick(b));
      b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") pick(b); });
    });
    pick(dots[0]);
  }

  /* ---- build day ---- */
  const day = $("[data-day]");
  if (day) {
    const steps = $$("li", day).map(li => {
      const [h, m] = li.dataset.t.split(":").map(Number);
      return { min: h * 60 + m, img: li.dataset.i, alt: li.dataset.a, name: $("b", li).textContent, say: $("span", li).textContent };
    });
    const A = 12 * 60 + 50, B = 17 * 60 + 5, GAP = 2.2;
    const at = m => (m - A) / (B - A) * 100;
    const clock = m => `${(m / 60 | 0) % 12 || 12}:${String(m % 60).padStart(2, "0")}`;
    // photos taken minutes apart are nudged so every tick can be clicked
    let last = -9, cap = 100;
    steps.forEach(s => { s.x = last = Math.max(at(s.min), last + GAP); });
    [...steps].reverse().forEach(s => { s.x = Math.min(s.x, cap); cap = s.x - GAP; });
    const box = document.createElement("div");
    box.innerHTML = `<div class="bd"><div class="bd-pic"><div></div><div></div></div>
      <div class="bd-text"><p class="bd-clock"><span></span><small>PM</small></p><div aria-live="polite"><h3></h3><p></p></div>
      <div class="bd-btns"><button type="button" aria-label="Previous step">←</button><button type="button" class="go">Play</button><button type="button" aria-label="Next step">→</button></div></div></div>
      <div class="bd-line"><i></i>${steps.map(s => `<button type="button" style="--x:${s.x}%" aria-label="${clock(s.min)} PM, ${s.name}"></button>`).join("")}${[13, 14, 15, 16, 17].map(h => `<span style="--x:${at(h * 60)}%">${h - 12} PM</span>`).join("")}</div>`;
    day.append(...box.children);
    day.classList.add("ready");
    const panes = $$(".bd-pic > div", day), [prev, go, next] = $$(".bd-btns button", day), ticks = $$(".bd-line button", day);
    const face = $(".bd-clock span", day), head = $(".bd-text h3", day), text = $(".bd-text div p", day), line = $(".bd-line i", day);
    let k = -1, front = 0, timer = 0, playing = false, spin = 0, started = false;
    const load = i => {
      const s = steps[i];
      if (s && !s.pic) { s.pic = new Image(); s.pic.src = IMG + s.img + ".webp"; }
      return s?.pic;
    };
    function show(i) {
      i = Math.max(0, Math.min(steps.length - 1, i));
      if (i === k) return;
      const s = steps[i], from = k < 0 ? s.min : steps[k].min;
      k = i;
      load(i).decode().catch(() => {}).then(() => {
        if (k !== i) return;                                   // moved on while it was loading
        const pane = panes[front = 1 - front];
        pane.innerHTML = `<img class="blur" src="${IMG + s.img}-s.webp" alt=""><img src="${IMG + s.img}.webp" alt="">`;
        pane.lastChild.alt = s.alt;
        panes.forEach(p => { p.classList.toggle("on", p === pane); p.setAttribute("aria-hidden", p !== pane); });
      });
      load(i + 1);
      head.textContent = s.name; text.textContent = s.say;
      ticks.forEach((t, j) => { t.classList.toggle("past", j < i); t.classList.toggle("on", j === i); });
      line.style.setProperty("--p", s.x + "%");
      prev.disabled = i === 0; next.disabled = i === steps.length - 1;
      cancelAnimationFrame(spin);
      if (calm() || from === s.min) { face.textContent = clock(s.min); return; }
      const t0 = performance.now(), run = t => {
        const p = Math.min(1, Math.max(0, (t - t0) / 650)), e = 1 - (1 - p) ** 3;
        face.textContent = clock(Math.round(from + (s.min - from) * e));
        if (p < 1) spin = requestAnimationFrame(run);
      };
      spin = requestAnimationFrame(run);
    }
    const end = () => k === steps.length - 1;
    function play(yes) {
      playing = yes; clearInterval(timer);
      if (yes) {
        if (end()) show(0);
        timer = setInterval(() => { show(k + 1); if (end()) play(false); }, 3200);
      }
      go.textContent = yes ? "Pause" : end() ? "Replay" : "Play";
    }
    const step = i => { started = true; show(i); play(false); };
    prev.addEventListener("click", () => step(k - 1));
    next.addEventListener("click", () => step(k + 1));
    go.addEventListener("click", () => { started = true; play(!playing); });
    ticks.forEach((t, i) => t.addEventListener("click", () => step(i)));
    day.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") step(k + 1); else if (e.key === "ArrowLeft") step(k - 1); else return;
      e.preventDefault();
    });
    const pic = $(".bd-pic", day);
    let sx = null;
    pic.addEventListener("pointerdown", e => { sx = e.clientX; });
    pic.addEventListener("pointercancel", () => { sx = null; });
    pic.addEventListener("pointerup", e => {
      const d = sx === null ? 0 : e.clientX - sx; sx = null;
      if (Math.abs(d) > 40) step(k + (d < 0 ? 1 : -1));
    });
    show(0);
    // plays by itself the first time you reach it, and stops when you leave
    new IntersectionObserver(es => {
      const inView = es[es.length - 1].isIntersecting;
      if (inView && !started && !calm()) { started = true; play(true); } else if (!inView && playing) play(false);
    }, { threshold: .55 }).observe($(".bd", day));
  }

  /* ---- gallery filter ---- */
  const gal = $(".cm-gal");
  if (gal) {
    const figs = $$("figure", gal), more = $(".cm-more"), btns = $$(".cm-filter button"), FEW = matchMedia("(max-width: 620px)").matches ? 12 : 20;
    let f = "all", open = false;
    const paint = () => {
      const hit = figs.filter(x => f === "all" || x.dataset.cat === f), cut = f === "all" && !open;
      figs.forEach(x => { const i = hit.indexOf(x); x.hidden = i < 0 || (cut && i >= FEW); });
      gal.classList.toggle("short", cut);
    };
    btns.forEach(b => b.addEventListener("click", () => { f = b.dataset.f; btns.forEach(x => x.setAttribute("aria-pressed", x === b)); paint(); }));
    more.addEventListener("click", () => { open = true; paint(); $("button", figs[FEW]).focus({ preventScroll: true }); });
    paint();
  }
})();

// "Watch it in 3D" in the test table: go to the machine and run the 25-point test there
(() => {
  const a = document.querySelector("[data-run-grid]"), root = document.querySelector("[data-claw]"); if (!a || !root) return;
  a.addEventListener("click", e => {
    e.preventDefault(); document.querySelector("#play").scrollIntoView(); let n = 0;
    const id = setInterval(() => { const r = root.getBoundingClientRect(); if (root.clawState && Math.abs(r.top) < innerHeight * .4) { clearInterval(id); setTimeout(() => root.clawState.grid(), 500); } else if (n++ > 250) clearInterval(id); }, 100);
  });
})();

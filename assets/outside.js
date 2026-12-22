/* Outside engineering page: live scores (ESPN), F1 results (Jolpica) and weather (Open-Meteo).
   All three are free, need no key and allow requests from any site. If one fails, its card says so. */
(() => {
  const $ = (q, r = document) => r.querySelector(q);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const getJSON = async url => { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const when = (iso, opts) => new Date(iso).toLocaleString(undefined, opts || { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const stamp = () => "Updated " + new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  // ticker under the page title: each live panel adds a line
  const ticks = new Map(), track = $(".ox-track"), ORDER = ["f1", "f1n", "barca", "golf", "mesa", "river"];
  // dashboard tiles at the top of the page: big live number, one line under it
  function dash(key, big, small) { const a = $(`[data-dash=${key}]`); if (!a) return; a.querySelector("b").textContent = big; if (small) a.querySelector("small").textContent = small; a.classList.add("live"); }
  function tick(key, text) {
    if (!track) return; ticks.set(key, text);
    const items = ORDER.filter(k => ticks.has(k)).map(k => ticks.get(k)), make = () => items.map(s => el("span", "", s));
    track.replaceChildren(...make(), ...make());                        // twice, so the loop is seamless
    track.style.setProperty("--dur", Math.max(20, items.join("").length * .3) + "s");
  }

  /* ---------- fútbol ---------- */
  const box = $("[data-scores]");
  if (box) {
    const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer/all";
    const out = $(".score-body", box), note = $(".score-note", box);
    let team = box.querySelector("[data-team][aria-pressed=true]").dataset.team, timer = 0;
    const side = c => { const s = el("div", "side"); const img = el("img"); img.src = c.team.logos?.[0]?.href || c.team.logo || ""; img.alt = ""; img.width = img.height = 44; img.loading = "lazy"; img.onerror = () => img.remove(); s.append(img, el("b", "", c.team.shortDisplayName || c.team.displayName)); return s; };
    const score = c => c.score?.displayValue ?? c.score ?? "";
    function match(label, ev, comp, live) {
      const card = el("div", "match" + (live ? " live" : "")); card.style.setProperty("--i", label === "Next match" ? 1 : 0); const cs = [...comp.competitors].sort(a => a.homeAway === "home" ? -1 : 1);
      const head = el("p", "match-head"); if (live) head.append(el("i", "dot")); head.append(label + " · " + (ev.league?.abbreviation || ev.season?.displayName || "")); card.append(head);
      const row = el("div", "match-row"); row.append(side(cs[0]));
      const mid = el("div", "mid"); const st = comp.status?.type || {};
      if (st.state === "pre") mid.append(el("b", "vs", "vs"), el("small", "", when(ev.date)));
      else mid.append(el("b", "sc", `${score(cs[0])}–${score(cs[1])}`), el("small", "", live ? (comp.status.displayClock && comp.status.displayClock !== "0'" ? comp.status.displayClock : st.shortDetail) : st.shortDetail + " · " + when(ev.date, { month: "short", day: "numeric" })));
      row.append(mid, side(cs[1])); card.append(row); return card;
    }
    async function load() {
      clearTimeout(timer); out.setAttribute("aria-busy", "true");
      try {
        const [past, next] = await Promise.all([getJSON(`${ESPN}/teams/${team}/schedule`), getJSON(`${ESPN}/teams/${team}/schedule?fixture=true`)]);
        const done = (past.events || []).filter(e => e.competitions?.[0]?.status?.type?.state === "post").sort((a, b) => new Date(b.date) - new Date(a.date));
        const ahead = (next.events || []).filter(e => e.competitions?.[0]?.status?.type?.state !== "post").sort((a, b) => new Date(a.date) - new Date(b.date));
        const cards = []; let live = false;
        const now = ahead.find(e => e.competitions[0].status.type.state === "in");
        if (now) { live = true; let comp = now.competitions[0]; try { const s = await getJSON(`${ESPN}/summary?event=${now.id}`); comp = s.header.competitions[0]; } catch (e) { /* keep the schedule copy */ } cards.push(match("Live now", now, comp, true)); }
        if (done[0]) cards.push(match("Last result", done[0], done[0].competitions[0]));
        const up = ahead.find(e => e !== now); if (up) cards.push(match("Next match", up, up.competitions[0]));
        out.replaceChildren(...(cards.length ? cards : [el("p", "score-msg", "No matches listed right now.")]));
        if (team === "83") { const e = done[0]; if (now) { tick("barca", "Barça playing now: " + cards[0].querySelector(".sc").textContent); dash("futbol", cards[0].querySelector(".sc").textContent, "Playing right now"); } else if (e) { const c = e.competitions[0].competitors, h = c.find(x => x.homeAway === "home"), a = c.find(x => x.homeAway === "away"), nm = x => x.team.shortDisplayName || x.team.displayName; dash("futbol", `${score(h)}–${score(a)}`, `${nm(h)} vs ${nm(a)}`); tick("barca", `${nm(h)} ${score(h)}–${score(a)} ${nm(a)}`); } }
        note.textContent = stamp() + (live ? " · refreshing every 30 seconds" : "");
        // refresh fast during a match, and around kickoff so the live score appears on its own
        const soon = up && new Date(up.date) - Date.now() < 15 * 60e3;
        if (live || soon) timer = setTimeout(load, live ? 30e3 : 60e3);
      } catch (e) {

        out.replaceChildren(el("p", "score-msg", "Scores aren’t loading right now. Try again in a minute."));
        note.textContent = "";
      }
      out.removeAttribute("aria-busy");
    }
    box.querySelectorAll("[data-team]").forEach(b => b.addEventListener("click", () => { team = b.dataset.team; box.querySelectorAll("[data-team]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); load(); }));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
    load();
  }

  /* ---------- Formula 1 ---------- */
  const f1 = $("[data-f1]");
  if (f1) {
    const API = "https://api.jolpi.ca/ergast/f1/current";
    const put = (k, big, small) => { const d = f1.querySelector(`[data-k=${k}]`); d.querySelector("b").textContent = big; d.querySelector("small").textContent = small; };
    Promise.allSettled([getJSON(`${API}/last/results.json`), getJSON(`${API}/driverStandings.json`), getJSON(`${API}/next.json`)]).then(([last, table, next]) => {
      if (last.status === "fulfilled") { const r = last.value.MRData.RaceTable.Races[0]; if (r) { const max = r.Results.find(x => x.Driver.driverId === "max_verstappen"), win = r.Results[0]; put("last", max ? "P" + max.positionText : "—", `${r.raceName}. Won by ${win.Driver.givenName} ${win.Driver.familyName}.`); } }
      else put("last", "—", "Results aren’t loading right now.");
      if (table.status === "fulfilled") { const L = table.value.MRData.StandingsTable.StandingsLists[0], me = L?.DriverStandings.find(x => x.Driver.driverId === "max_verstappen"); if (me) { dash("f1", "P" + me.position, `Verstappen · ${me.points} points`); put("champ", "P" + me.position, `${me.points} points after round ${L.round}`); tick("f1", `Verstappen P${me.position} in the championship, ${me.points} points`); } }
      else put("champ", "—", "Standings aren’t loading right now.");
      if (next.status === "fulfilled") { const r = next.value.MRData.RaceTable.Races[0]; if (r) { const at = `${r.date}T${r.time || "12:00:00Z"}`; put("next", r.raceName.replace(" Grand Prix", " GP"), when(at) + " your time"); tick("f1n", `Next F1 race: ${r.raceName}, ${when(at, { weekday: "short", month: "short", day: "numeric" })}`); } else put("next", "Season over", "The next season’s calendar isn’t out yet."); }
      else put("next", "—", "The calendar isn’t loading right now.");
      f1.querySelector(".live-note").textContent = stamp();
    });
  }

  /* ---------- Verstappen, race by race: finishing place at every Grand Prix this season ---------- */
  const run = $("[data-f1-run]");
  if (run) {
    const API = "https://api.jolpi.ca/ergast/f1";
    const races = async y => (await getJSON(`${API}/${y}/drivers/max_verstappen/results.json?limit=40`)).MRData.RaceTable;
    (async () => {
      let T = await races("current");
      if (!T.Races.length && T.season) T = await races(Number(T.season) - 1);       // before the first race of a new season, show the last one
      if (!T.Races.length) return;
      const rows = T.Races.map(r => { const x = r.Results[0], fin = /^(Finished|\+)/.test(x.status), pos = parseInt(x.positionText, 10); return { round: +r.round, name: r.raceName, pos: fin && pos ? pos : 0, shown: fin && pos ? "P" + pos : "DNF", pts: +x.points, why: x.status }; });
      const wins = rows.filter(r => r.pos === 1).length, pods = rows.filter(r => r.pos && r.pos <= 3).length, dnf = rows.filter(r => !r.pos).length;
      $("[data-run-title]", run).textContent = `Verstappen’s ${T.season}, race by race`;
      $("[data-run-sum]", run).innerHTML = [[wins, wins === 1 ? "win" : "wins"], [pods, "podiums"], [dnf, dnf === 1 ? "race not finished" : "races not finished"], [rows.length, "Grands Prix"]].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join("");
      const bars = $(".run-bars", run), read = $(".run-read", run);
      const say = r => `Round ${r.round} · ${r.name} · ` + (r.pos ? `${r.shown}, ${r.pts} point${r.pts === 1 ? "" : "s"}` : `did not finish (${r.why.toLowerCase()})`);
      rows.forEach((r, i) => {
        const b = el("button", "run-b" + (r.pos === 1 ? " win" : r.pos && r.pos <= 3 ? " pod" : !r.pos ? " dnf" : ""));
        b.type = "button"; b.style.setProperty("--h", r.pos ? ((21 - Math.min(r.pos, 20)) / 20).toFixed(3) : 0); b.style.setProperty("--i", i);
        b.setAttribute("aria-label", say(r)); b.innerHTML = `<i></i><span>${r.round}</span>`;
        const on = () => { bars.querySelectorAll(".run-b.on").forEach(x => x.classList.remove("on")); b.classList.add("on"); read.textContent = say(r); };
        b.addEventListener("pointerenter", on); b.addEventListener("focus", on); b.addEventListener("click", on);
        bars.append(b);
      });
      const last = bars.lastElementChild; last.classList.add("on"); read.textContent = say(rows[rows.length - 1]);
      bars.addEventListener("pointerleave", () => { if (!bars.contains(document.activeElement)) { bars.querySelectorAll(".run-b.on").forEach(x => x.classList.remove("on")); last.classList.add("on"); read.textContent = say(rows[rows.length - 1]); } });
      run.hidden = false;
      if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { run.classList.add("grow"); io.disconnect(); } }, { threshold: .3 }); io.observe(run); } else run.classList.add("grow");
    })().catch(() => { /* the card stays hidden if the results don't load */ });
  }

  /* ---------- F1 photo drifts sideways as you scroll ---------- */
  const shot = $(".f1-shot img");
  if (shot && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let ask = false; const move = () => { ask = false; const r = shot.parentElement.getBoundingClientRect(), p = (innerHeight - r.top) / (innerHeight + r.height); if (p > -0.2 && p < 1.2) shot.style.translate = `${((p - .5) * -5).toFixed(2)}% 0`; };
    addEventListener("scroll", () => { if (!ask) { ask = true; requestAnimationFrame(move); } }, { passive: true }); move();
  }

  /* ---------- weather at the three spots ---------- */
  const map = $("[data-map]");
  if (map) {
    const SPOTS = { river: [39.0639, -108.5506], monument: [39.0420, -108.6860], mesa: [39.0480, -108.0600] };
    const keys = Object.keys(SPOTS);
    const WMO = c => c === 0 ? ["Clear", "sun"] : c <= 2 ? ["Partly cloudy", "part"] : c === 3 ? ["Cloudy", "cloud"] : c <= 48 ? ["Fog", "fog"] : c <= 57 ? ["Drizzle", "rain"] : c <= 67 ? ["Rain", "rain"] : c <= 77 ? ["Snow", "snow"] : c <= 82 ? ["Showers", "rain"] : c <= 86 ? ["Snow showers", "snow"] : ["Thunderstorms", "storm"];
    const ICON = { sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>', part: '<path d="M8 3.5v1.5M3.5 8H5M4.8 4.8l1 1M12.5 6.5a4.5 4.5 0 0 0-8 3.5"/><path d="M7 19h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.5A3.3 3.3 0 0 0 7 19z"/>', cloud: '<path d="M6.5 19h11a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 6.5 19z"/>', fog: '<path d="M4 9h16M2 13h20M4 17h16"/>', rain: '<path d="M6.5 15h11a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 6.5 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3"/>', snow: '<path d="M6.5 15h11a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 6.5 15z"/><path d="M8 19h.01M12 21h.01M16 19h.01" stroke-width="3"/>', storm: '<path d="M6.5 15h11a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 6.5 15zM12.5 15l-2 4h3l-2 4"/>' };
    const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + keys.map(k => SPOTS[k][0]).join(",") + "&longitude=" + keys.map(k => SPOTS[k][1]).join(",") +
      "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FDenver&forecast_days=1";
    const panel = $("[data-weather]"), data = {};
    function show() {
      const k = map.dataset.map, w = data[k], b = $(`[data-spot=${k}] b`); if (!w) return;
      panel.innerHTML = ""; const [txt, ic] = WMO(w.current.weather_code);
      const top = el("div", "wx-top"); top.innerHTML = icon(ic); top.append(el("b", "wx-temp", Math.round(w.current.temperature_2m) + "°F"));
      const d = el("div", "wx-detail"); d.append(el("strong", "", b.textContent + " right now"), el("span", "", `${txt} · feels like ${Math.round(w.current.apparent_temperature)}°`), el("span", "", `High ${Math.round(w.daily.temperature_2m_max[0])}° · Low ${Math.round(w.daily.temperature_2m_min[0])}° · Wind ${Math.round(w.current.wind_speed_10m)} mph`), el("span", "", `Elevation ${Math.round(w.elevation * 3.281).toLocaleString()} ft`));
      top.append(d); panel.append(top);
    }
    getJSON(url).then(list => {
      (Array.isArray(list) ? list : [list]).forEach((w, i) => { data[keys[i]] = w; const [txt, ic] = WMO(w.current.weather_code), b = $(`[data-spot=${keys[i]}]`), t = el("em", "wx-chip"); t.innerHTML = icon(ic); t.append(Math.round(w.current.temperature_2m) + "°F"); t.title = txt; b.append(t); });
      show(); $(".wx-note").textContent = stamp();
      if (data.mesa) dash("outdoors", Math.round(data.mesa.current.temperature_2m) + "°F", WMO(data.mesa.current.weather_code)[0] + " at 10,700 ft");
      if (data.mesa) tick("mesa", `Grand Mesa ${Math.round(data.mesa.current.temperature_2m)}°F right now`); if (data.river) tick("river", `Grand Junction ${Math.round(data.river.current.temperature_2m)}°F`);
    }).catch(() => { panel.textContent = "The weather isn’t loading right now."; });
    document.querySelectorAll("[data-spot]").forEach(b => b.addEventListener("click", () => {
      map.dataset.map = b.dataset.spot;
      document.querySelectorAll("[data-spot]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      // move the Google map to the picked place
      const q = encodeURIComponent(b.dataset.q), f = map.querySelector("iframe"), name = b.querySelector("b").textContent;
      f.src = `https://www.google.com/maps?q=${q}&z=${b.dataset.z || 11}&output=embed`; f.title = "Google map of " + name;
      show();
    }));
  }

  /* ---------- golf leaderboard ---------- */
  const golf = $("[data-golf]");
  if (golf) {
    const body = $(".golf-body", golf), note = $(".golf-note", golf);
    let tour = "pga", timer = 0, all = false;
    const par = s => (s === "E" || s === "0" || s === 0 || s == null || s === "") ? "E" : String(s);
    const num = s => par(s) === "E" ? 0 : parseInt(s, 10);
    async function load() {
      clearTimeout(timer);
      try {
        const j = await getJSON(`https://site.api.espn.com/apis/site/v2/sports/golf/${tour}/scoreboard`), evs = j.events || [];
        const ev = evs.find(e => e.status?.type?.state === "in") || evs.find(e => e.status?.type?.state === "post") || evs[0];
        if (!ev) { body.replaceChildren(el("p", "score-msg", "No tournament this week.")); note.textContent = stamp(); return; }
        const comp = ev.competitions[0], st = ev.status.type, live = st.state === "in", round = comp.status?.period || 1;
        const players = [...comp.competitors].sort((a, b) => (a.order || 999) - (b.order || 999));
        const head = el("div", "golf-head"); const h = el("p", "match-head"); if (live) h.append(el("i", "dot")); h.append(live ? (comp.status?.type?.state === "post" ? "This week · between rounds" : "Live now") : st.state === "pre" ? "Starts " + when(ev.date, { month: "short", day: "numeric" }) : "Final");
        const det = comp.status?.type?.detail || st.detail || "";
        head.append(h, el("b", "golf-name", ev.name)); if (det && det !== h.textContent) head.append(el("small", "", det));         // no second "Final" under the title
        const table = el("table", "golf-table"), tr = table.createTHead().insertRow(); ["Pos", "Player", "To par", "Round", "Thru"].forEach(c => { const th = el("th", "", c); tr.append(th); });
        const tb = table.createTBody(), show = all ? players : players.slice(0, 10);
        show.forEach((p, i) => {
          const s = num(p.score), tied = players.filter(q => num(q.score) === s).length > 1, pos = players.findIndex(q => num(q.score) === s) + 1;
          const rd = (p.linescores || []).find(l => l.period === round) || (p.linescores || []).slice(-1)[0], holes = rd?.linescores?.length || 0;
          const r = tb.insertRow(); if (i < 1) r.className = "lead"; r.style.setProperty("--i", i);
          r.insertCell().textContent = (tied ? "T" : "") + pos;
          const nm = r.insertCell(); const fl = p.athlete?.flag?.href; if (fl) { const im = el("img"); im.src = fl; im.alt = p.athlete.flag.alt || ""; im.width = 18; im.height = 12; im.loading = "lazy"; nm.append(im); } nm.append(p.athlete?.displayName || "");
          const tp = r.insertCell(); tp.textContent = par(p.score); if (s < 0) tp.className = "under";
          r.insertCell().textContent = holes ? par(rd.displayValue) : "–";
          r.insertCell().textContent = holes >= 18 ? "F" : holes ? String(holes) : "–";
        });
        const more = el("button", "golf-more", all ? "Show the top 10" : `Show all ${players.length}`); more.type = "button"; more.onclick = () => { all = !all; load(); };
        body.replaceChildren(head, table, ...(players.length > 10 ? [more] : []));
        if (tour === "pga" && players[0] && !golf.dataset.dashed) { golf.dataset.dashed = 1; dash("golf", par(players[0].score), `${players[0].athlete?.displayName} · ${st.state === "post" ? "won" : "leads"}`); }
        if (tour === "pga" && players[0]) tick("golf", `${players[0].athlete?.displayName} ${st.state === "post" ? "won" : "leads"} the ${ev.name} at ${par(players[0].score)}`);
        note.textContent = stamp() + (live ? " · refreshing every minute" : "");
        if (live) timer = setTimeout(load, 60e3);
      } catch (e) {
        body.replaceChildren(el("p", "score-msg", "The leaderboard isn’t loading right now. Try again in a minute."));
      }
    }
    golf.querySelectorAll("[data-tour]").forEach(b => b.addEventListener("click", () => { tour = b.dataset.tour; all = false; golf.querySelectorAll("[data-tour]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); load(); }));
    load();
  }
})();

/* ---------- Penalty shootout: aim anywhere, hold, and let go when the ring is tightest. The keeper learns your habits. ---------- */
document.querySelectorAll("[data-pk]").forEach(pk => {
  const cv = pk.querySelector("canvas"), msg = pk.querySelector(".pk-msg"), dotsEl = pk.querySelector("[data-pk-dots]");
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm");
  // the scene in its own units: goal mouth 180 wide and 60 tall (a real goal is 3 times wider than tall), ball on the spot below
  const W = 320, H = 200, GL = 70, GR = 250, GT = 70, GB = 130, SPOT = { x: 160, y: 184 }, KICKS = 5, POST = 3.2;
  let k = 1, ox = 0, oy = 0, aim = { x: 160, y: 98 }, hold = 0, phase = "aim", kicks = [], shot = null, keeper = { x: 160, y: 130, ang: 0, reach: 0 }, raf = 0, hist = [], best = 0, burst = [];
  try { best = +localStorage.getItem("pkBest") || 0; } catch (e) { /* private mode */ }
  const clampAim = () => { aim.x = Math.max(36, Math.min(284, aim.x)); aim.y = Math.max(34, Math.min(128, aim.y)); };
  const toScene = e => { const r = cv.getBoundingClientRect(), z = r.width / cv.clientWidth || 1; return { x: ((e.clientX - r.left) / z - ox) / k, y: ((e.clientY - r.top) / z - oy) / k }; };
  const ring = () => hold ? Math.abs(Math.cos(Math.PI * ((performance.now() - hold) / 900))) : 1;      // 1 wide open, 0 tightest, every 0.9 s
  const dots = () => { dotsEl.innerHTML = [...Array(KICKS)].map((_, i) => `<i class="${kicks[i] === true ? "y" : kicks[i] === false ? "n" : ""}"></i>`).join(""); dotsEl.setAttribute("aria-label", `${kicks.filter(Boolean).length} goals from ${kicks.length} of ${KICKS} kicks`); };
  const ease = t => 1 - Math.pow(1 - t, 3);

  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const z = cv.getBoundingClientRect().width / w || 1, d = Math.min(devicePixelRatio || 1, 2) * z;   // z: the page is scaled up on big screens
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    k = Math.min(w / W, h / H); ox = (w - W * k) / 2; oy = (h - H * k) / 2; c.translate(ox, oy); c.scale(k, k);
    // night stadium: floodlight glow and the crowd
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0b140c"); g.addColorStop(.36, "#122416"); g.addColorStop(.37, "#2b6230"); g.addColorStop(1, "#1d4a22"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(160, -10, 5, 160, -10, 170); g.addColorStop(0, "#dfb45d40"); g.addColorStop(1, "#dfb45d00"); c.fillStyle = g; c.fillRect(0, 0, W, 74);
    for (let i = 0; i < 90; i++) { const x = (i * 37.3) % W, y = 10 + ((i * 17) % 40); c.fillStyle = i % 7 ? "#ffffff14" : "#dfb45d55"; c.fillRect(x, y, 2.2, 2.2); }
    // mowing stripes, narrower toward the goal
    for (let i = 0; i < 7; i++) { const y0 = 74 + i * i * 2.6, y1 = 74 + (i + 1) * (i + 1) * 2.6; if (i % 2) { c.fillStyle = "#ffffff0b"; c.fillRect(0, y0, W, y1 - y0); } }
    // six-yard box, goal line and the spot
    c.strokeStyle = "#ffffffb5"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, GB); c.lineTo(W, GB); c.moveTo(42, GB); c.lineTo(26, 152); c.lineTo(294, 152); c.lineTo(278, GB); c.stroke();
    c.fillStyle = "#ffffffcc"; c.beginPath(); c.ellipse(SPOT.x, SPOT.y + 4, 2.6, 1.2, 0, 0, 7); c.fill();
    // net, bulging where a goal went in
    const bulge = shot && shot.res === "goal" && shot.t > 1 ? Math.max(0, 1 - (shot.t - 1) * 1.6) : 0;
    const NB = (x, y) => { if (!bulge) return [x, y]; const dx = x - shot.p.x, dy = y - shot.p.y, f = Math.exp(-(dx * dx + dy * dy) / 500) * bulge * 7; return [x + dx * f / 40, y + dy * f / 40 - f * .3]; };
    c.fillStyle = "#ffffff0a"; c.fillRect(GL, GT, GR - GL, GB - GT); c.strokeStyle = "#ffffff38"; c.lineWidth = .6; c.beginPath();
    for (let x = GL + 6; x < GR; x += 6) for (let y = GT; y < GB; y += 2) { const [a, b] = NB(x, y), [a2, b2] = NB(x, y + 2); c.moveTo(a, b); c.lineTo(a2, b2); }
    for (let y = GT + 6; y < GB; y += 6) for (let x = GL; x < GR; x += 3) { const [a, b] = NB(x, y), [a2, b2] = NB(x + 3, y); c.moveTo(a, b); c.lineTo(a2, b2); }
    c.stroke();
    // keeper: hips at (x, y), turned by ang as he dives
    c.save(); c.translate(keeper.x, keeper.y - 17); c.rotate(keeper.ang);
    c.strokeStyle = "#c99a45"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(-3, 0); c.lineTo(-5, 17); c.moveTo(3, 0); c.lineTo(5, 17); c.stroke();                 // legs
    c.fillStyle = "#dfb45d"; c.beginPath(); c.roundRect(-7, -22, 14, 23, 4); c.fill();                              // shirt
    c.strokeStyle = "#dfb45d"; c.lineWidth = 3.6; const arm = 14 + keeper.reach * 8;
    c.beginPath(); c.moveTo(-6, -19); c.lineTo(-6 - arm * .7, -19 - arm * .7); c.moveTo(6, -19); c.lineTo(6 + arm * .7, -19 - arm * .7); c.stroke();   // arms up
    c.fillStyle = "#f7e3b0"; c.beginPath(); c.arc(-6 - arm * .7, -19 - arm * .7, 2.6, 0, 7); c.arc(6 + arm * .7, -19 - arm * .7, 2.6, 0, 7); c.fill(); // gloves
    c.fillStyle = "#e8c47a"; c.beginPath(); c.arc(0, -28, 5.2, 0, 7); c.fill();                                       // head
    c.restore();
    // posts and crossbar, drawn over the net and keeper
    c.strokeStyle = "#fff"; c.lineWidth = POST; c.lineJoin = "round"; c.beginPath(); c.moveTo(GL, GB); c.lineTo(GL, GT); c.lineTo(GR, GT); c.lineTo(GR, GB); c.stroke();
    // the ball: on the spot, or in flight toward its point in the goal
    let bx = SPOT.x, by = SPOT.y, br = 6.4;
    if (shot) { const t = Math.min(shot.t, 1), e = ease(t); bx = SPOT.x + (shot.p.x - SPOT.x) * e; by = SPOT.y + (shot.p.y - SPOT.y) * e - Math.sin(Math.PI * t) * 10; br = 6.4 - 3.4 * e;
      if (shot.t > 1) { const u = Math.min(1, shot.t - 1); bx = shot.p.x + shot.out.x * u; by = shot.p.y + shot.out.y * u + 40 * u * u * (shot.res === "goal" ? 0 : 1); br = 3 + (shot.res === "goal" ? -.6 * u : 1.2 * u); } }
    c.fillStyle = "#00000055"; c.beginPath(); c.ellipse(bx + 1, (shot ? Math.max(by, GB) : SPOT.y) + br * .55, br * .9, br * .35, 0, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); c.fillStyle = "#111"; c.beginPath(); c.arc(bx, by, br * .36, 0, 7); c.fill();
    // aim: crosshair plus the accuracy ring that tightens and opens while you hold
    if (phase === "aim") { const r = 4 + 24 * ring(); c.strokeStyle = hold ? (r < 9 ? "#9be38f" : "#f0cf89") : "#f0cf89aa"; c.lineWidth = 1.4; c.beginPath(); c.arc(aim.x, aim.y, r, 0, 7); c.stroke();
      c.lineWidth = 1; c.beginPath(); c.moveTo(aim.x - 4, aim.y); c.lineTo(aim.x + 4, aim.y); c.moveTo(aim.x, aim.y - 4); c.lineTo(aim.x, aim.y + 4); c.stroke(); }
    // gold confetti on a goal
    burst.forEach(p => { c.fillStyle = p.c; c.fillRect(p.x, p.y, 2, 3); });
    if (shot && shot.t > 1 && shot.big) { c.globalAlpha = Math.max(0, 1 - (shot.t - 1.4) * 1.5); c.fillStyle = shot.res === "goal" ? "#f0cf89" : "#ffb3a7"; c.font = "700 26px 'Chakra Petch', sans-serif"; c.textAlign = "center"; c.fillText(shot.big, 160, 56); c.globalAlpha = 1; }
  }

  function decide(p) {
    // which side the keeper dives: a coin flip at first, then weighted toward where you keep shooting
    const side = x => x < 130 ? "L" : x > 190 ? "R" : "C", w = { L: .4, C: .2, R: .4 }, recent = hist.slice(-4);
    recent.forEach(s => w[s] += .22);
    let r = Math.random() * (w.L + w.C + w.R), dive = r < w.L ? "L" : r < w.L + w.C ? "C" : "R";
    const tx = dive === "L" ? 102 + Math.random() * 22 : dive === "R" ? 218 - Math.random() * 22 : 160, ty = dive === "C" ? 96 : 86 + Math.random() * 34;
    const read = recent.length >= 3 && recent.filter(s => s === side(p.x)).length >= 3 && dive === side(p.x);
    return { dive, tx, ty, read };
  }
  function outcome(p, kp) {
    const inX = p.x > GL + POST / 2 && p.x < GR - POST / 2, inY = p.y > GT + POST / 2 && p.y < GB;
    if ((Math.abs(p.x - GL) < POST || Math.abs(p.x - GR) < POST) && p.y > GT - 1 && p.y < GB) return "post";
    if (Math.abs(p.y - GT) < POST && p.x > GL - 1 && p.x < GR + 1) return "bar";
    if (!inX) return "wide"; if (!inY) return "over";
    // the keeper covers a circle around his hands and his body along the dive
    const hx = kp.tx, hy = kp.ty, reachHands = kp.dive === "C" ? 22 : 17, d1 = Math.hypot(p.x - hx, p.y - hy);
    const ax = 160, ay = 122, vx = hx - ax, vy = hy - ay, u = Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / (vx * vx + vy * vy || 1))), d2 = Math.hypot(p.x - ax - vx * u, p.y - ay - vy * u);
    return d1 < reachHands || d2 < 10 ? "saved" : "goal";                                               // hands, or anywhere along the body in the dive
  }
  const SAY = {
    goal: ["Goal! The keeper went the wrong way.", "Goal. Right where you aimed it.", "Back of the net."], top: ["Top corner. Unstoppable."],
    saved: ["Saved. The keeper guessed right.", "Saved! Try the other side.", "Stopped. Too close to the keeper."], post: ["Off the post!"], bar: ["Off the crossbar!"], wide: ["Wide. Just past the post."], over: ["Over the bar."]
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function shoot(q) {
    if (phase !== "aim") return; hold = 0; phase = "fly";
    const err = 4 + 24 * q, a = Math.random() * 2 * Math.PI, rr = err * Math.sqrt(Math.random()) * .8, p = { x: aim.x + Math.cos(a) * rr, y: aim.y + Math.sin(a) * rr * .8 };
    const kp = decide(p), res = outcome(p, kp), top = res === "goal" && p.y < GT + 16 && (p.x < GL + 26 || p.x > GR - 26);
    hist.push(p.x < 130 ? "L" : p.x > 190 ? "R" : "C");
    const out = res === "goal" ? { x: (p.x - 160) * .05, y: 4 } : res === "saved" ? { x: (p.x - kp.tx) * 1.6 + (p.x < 160 ? -30 : 30), y: -20 } : res === "post" ? { x: p.x < 160 ? 30 : -30, y: 26 } : res === "bar" ? { x: (p.x - 160) * .2, y: -30 } : { x: (p.x - 160) * .3, y: -10 };
    shot = { p, kp, res, out, t: 0, big: res === "goal" ? "GOAL!" : res === "saved" ? "SAVED" : res === "post" || res === "bar" ? "WOODWORK" : "MISSED" };
    const good = res === "goal"; kicks.push(good); dots();
    let line = pick(top ? SAY.top : SAY[res]); if (res === "saved" && kp.read) line = "Saved. The keeper read you: you went that way 3 times in a row.";
    const finish = () => {
      msg.textContent = line; pk.classList.toggle("scored", good); pk.classList.toggle("saved", !good);
      if (good && !calm()) for (let i = 0; i < 26; i++) burst.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 120, vy: -40 - Math.random() * 90, c: i % 3 ? "#dfb45d" : "#fff", life: 1.2 });   // confetti when it hits the net
      if (kicks.length === KICKS) {
        const n = kicks.filter(Boolean).length, rec = n > best; if (rec) { best = n; try { localStorage.setItem("pkBest", n); } catch (e) { /* private mode */ } }
        msg.textContent = `${line} That’s ${n} of ${KICKS}${rec ? ", your best yet" : best ? `. Your best is ${best}` : ""}. Tap the goal to go again.`; phase = "done";
      } else phase = "wait";
    };
    if (calm()) { shot.t = 1.2; keeper = { x: 160 + (kp.tx - 160) * .7, y: 130, ang: (kp.tx - 160) / 70, reach: 1 }; draw(); finish(); setTimeout(next, 1400); return; }
    let t0 = performance.now(), told = false;
    const step = now => {
      const s = (now - t0) / 1000; shot.t = s / .44;                                                  // ball reaches the goal in 0.44 s
      const kt = Math.max(0, Math.min(1, (s - .1) / .34)), ke = ease(kt), dx = kp.tx - 160;            // the keeper reacts after 0.1 s
      keeper = { x: 160 + dx * .62 * ke, y: 130 - (kp.dive === "C" ? 6 * Math.sin(Math.PI * kt) : 0) - Math.max(0, (118 - kp.ty) * .5 * ke), ang: dx / 66 * ke, reach: ke };
      burst.forEach(b => { b.x += b.vx * .016; b.y += b.vy * .016; b.vy += 140 * .016; b.life -= .016; }); burst = burst.filter(b => b.life > 0);
      if (!told && shot.t >= 1) { told = true; finish(); }
      draw();
      if (s < 1.6 || burst.length) raf = requestAnimationFrame(step); else next();
    };
    cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
  }
  function next() {
    if (phase === "fly") return;
    shot = null; keeper = { x: 160, y: 130, ang: 0, reach: 0 }; pk.classList.remove("scored", "saved");
    if (phase === "done") { draw(); return; }
    phase = "aim"; draw();
  }
  function again() { kicks = []; hist = []; dots(); phase = "aim"; shot = null; msg.textContent = "New shootout. Aim, hold, and let go when the ring is tightest."; draw(); }
  // the ring keeps moving while you hold
  const spin = () => { if (!hold) return; draw(); requestAnimationFrame(spin); };
  const press = () => { if (phase === "done") { again(); return; } if (phase !== "aim" || hold) return; hold = performance.now(); spin(); };
  cv.addEventListener("pointermove", e => { if (phase !== "aim") return; aim = toScene(e); clampAim(); if (!hold) draw(); });
  cv.addEventListener("pointerdown", e => { e.preventDefault(); if (phase === "aim") { aim = toScene(e); clampAim(); } try { cv.setPointerCapture(e.pointerId); } catch (x) { /* no capture for this pointer */ } press(); });
  cv.addEventListener("pointerup", () => { if (hold) shoot(ring()); });
  cv.addEventListener("pointercancel", () => { hold = 0; draw(); });
  cv.addEventListener("keydown", e => {
    const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (m && phase === "aim") { aim.x += m[0]; aim.y += m[1]; clampAim(); draw(); e.preventDefault(); }
    else if ((e.key === " " || e.key === "Enter") && !e.repeat) { press(); e.preventDefault(); }
  });
  cv.addEventListener("keyup", e => { if ((e.key === " " || e.key === "Enter") && hold) { shoot(ring()); e.preventDefault(); } });
  if (matchMedia("(hover: none)").matches) msg.textContent = "Touch and hold where you want it to go. Let go when the ring is tightest.";
  addEventListener("resize", draw); dots(); draw();
  pk._pk = { aim: (x, y) => { aim = { x, y }; draw(); }, sim: (n, x, y, q) => { const r = {}; for (let i = 0; i < n; i++) { const err = 4 + 24 * q, a = Math.random() * 6.283, rr = err * Math.sqrt(Math.random()) * .8, p = { x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * .8 }, o = outcome(p, decide(p)); r[o] = (r[o] || 0) + 1; } return r; }, shoot: q => { hold = 1; shoot(q); }, state: () => ({ phase, kicks: [...kicks], last: shot && shot.res, aim: { x: Math.round(aim.x), y: Math.round(aim.y) } }) };
});

/* Sticky section bar: highlight the section in view */
(() => {
  const links = [...document.querySelectorAll(".ox-sub a")]; if (!links.length || !("IntersectionObserver" in window)) return;
  const by = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove("on")); const a = by.get(e.target.id); if (a) { a.classList.add("on"); const w = a.parentElement; if (w.scrollWidth > w.clientWidth) w.scrollTo({ left: a.offsetLeft - w.clientWidth / 2 + a.offsetWidth / 2 }); } } }), { rootMargin: "-40% 0px -55% 0px" });
  by.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  // fade the right edge of the bar while some tabs are out of view
  const bar = document.querySelector(".ox-sub"), w = bar.querySelector(".wrap"), edge = () => bar.classList.toggle("more", w.scrollWidth - w.clientWidth - w.scrollLeft > 4);
  w.addEventListener("scroll", edge, { passive: true }); addEventListener("resize", edge); edge(); document.fonts?.ready.then(edge); addEventListener("load", edge);
})();

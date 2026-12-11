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
        head.append(h, el("b", "golf-name", ev.name), el("small", "", comp.status?.type?.detail || st.detail || ""));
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

/* ---------- Penalty kick: pick a corner, the keeper guesses ---------- */
document.querySelectorAll("[data-pk]").forEach(pk => {
  const ball = pk.querySelector(".pk-ball"), gk = pk.querySelector(".pk-gk"), msg = pk.querySelector(".pk-msg"), you = pk.querySelector("[data-pk-you]"), keep = pk.querySelector("[data-pk-gk]"), btns = [...pk.querySelectorAll("[data-aim]")];
  const SHOT = { l: "translate(-78px,-86px) scale(.62)", c: "translate(0,-92px) scale(.6)", r: "translate(78px,-86px) scale(.62)" }, DIVE = { l: "translate(-62px,8px) rotate(-72deg)", c: "translate(0,-12px)", r: "translate(62px,8px) rotate(72deg)" };
  const SAY = { goal: ["Goal! Top corner.", "Goal. The keeper went the wrong way.", "Back of the net."], save: ["Saved. The keeper guessed right.", "Denied! Try another corner.", "Stopped on the line."] };
  let score = [0, 0], busy = false;
  btns.forEach(b => b.addEventListener("click", () => {
    if (busy) return; busy = true; btns.forEach(x => x.disabled = true);
    const aim = b.dataset.aim, guess = "lcr"[Math.floor(Math.random() * 3)], goal = aim !== guess;
    ball.style.transform = SHOT[aim]; gk.style.transform = DIVE[guess];
    setTimeout(() => {
      goal ? score[0]++ : score[1]++; you.textContent = score[0]; keep.textContent = score[1];
      const list = SAY[goal ? "goal" : "save"]; msg.textContent = list[Math.floor(Math.random() * list.length)]; pk.classList.toggle("scored", goal); pk.classList.toggle("saved", !goal);
    }, 520);
    setTimeout(() => { ball.style.transform = ""; gk.style.transform = ""; pk.classList.remove("scored", "saved"); busy = false; btns.forEach(x => x.disabled = false); }, 1800);
  }));
});

/* Sticky section bar: highlight the section in view */
(() => {
  const links = [...document.querySelectorAll(".ox-sub a")]; if (!links.length || !("IntersectionObserver" in window)) return;
  const by = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove("on")); const a = by.get(e.target.id); if (a) { a.classList.add("on"); const w = a.parentElement; if (w.scrollWidth > w.clientWidth) w.scrollTo({ left: a.offsetLeft - w.clientWidth / 2 + a.offsetWidth / 2 }); } } }), { rootMargin: "-40% 0px -55% 0px" });
  by.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();

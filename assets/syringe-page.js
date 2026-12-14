/* Syringe page: one-part viewer with dimension lines and the 20 mL check.
   Every size comes from the drawings (inches). */
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const inch = (v, d = 3) => v.toFixed(d).replace(/^0/, "") + " in";

  /* ---------- the parts ---------- */
  const box = $(".sp");
  if (box) {
    const PARTS = [
      { name: "Barrel", len: "4.223 in", dims: [["4.223 in", "long"], ["Ø.838 in", "body"], ["Ø.753 in", "bore"]], how: "A revolved body with a filleted finger flange and cut scale marks. The Luer-lock thread is swept along a helix, with a .118 in pitch." },
      { name: "Rubber stopper", len: ".367 in", dims: [[".367 in", "tall"], ["Ø.775 in", "across"], ["4", "patterned feet"]], how: "One revolved profile with a conical tip and sealing ribs, plus four patterned feet." },
      { name: "Plunger", len: "4.286 in", dims: [["4.286 in", "long"], ["Ø.940 in", "thumb pad"], ["Ø.721 in", "discs"]], how: "Cross-shaped extruded ribs, discs that hold the stopper, and lofts for the curved base." }
    ];
    const view = $("[data-solo]", box), tabs = $$(".sp-tabs button", box), line = $(".sp-dim path", box), tag = $(".sp-dim text", box), OFF = [.86, .5, .6];
    let k = 0;
    const pick = i => {
      k = i; const p = PARTS[i]; tabs.forEach((t, j) => t.setAttribute("aria-pressed", j === i));
      $("h3", box).textContent = p.name; $(".sp-how", box).textContent = p.how; $(".mv-read", box).innerHTML = p.dims.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("");
      view._syr?.set({ part: i, roll: .35, yaw: i === 1 ? .7 : -.38, pitch: .42 });
    };
    tabs.forEach((t, i) => t.addEventListener("click", () => pick(i)));
    // a drawing-style length dimension that follows the part as it turns
    view.addEventListener("syr-draw", e => {
      const { a, b, inch: s } = e.detail, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 60) { box.classList.add("end-on"); return; } box.classList.remove("end-on");
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-u[1], u[0]]; if (n[1] < 0) n = [-n[0], -n[1]];
      const o = OFF[k] * s + 14, P = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d], A = P(a, o), B = P(b, o), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], f = p => p.map(v => v.toFixed(1)).join(" ");
      const head = (p, d) => `M${f([p[0] + d * u[0] * 11 + n[0] * 4, p[1] + d * u[1] * 11 + n[1] * 4])}L${f(p)}L${f([p[0] + d * u[0] * 11 - n[0] * 4, p[1] + d * u[1] * 11 - n[1] * 4])}`;
      line.setAttribute("d", `M${f(P(a, o * .45))}L${f(P(a, o + 9))}M${f(P(b, o * .45))}L${f(P(b, o + 9))}M${f(A)}L${f(B)}${head(A, 1)}${head(B, -1)}`);
      tag.textContent = PARTS[k].len; tag.setAttribute("x", m[0] + n[0] * 24); tag.setAttribute("y", m[1] + n[1] * 24);
    });
    pick(0);
  }

  /* ---------- is it really 20 mL? ---------- */
  const vol = $("[data-syv=vol]");
  if (vol) {
    const LEN = 2.720, MINE = .753, s = $("input", vol), K = 232, X = 130, CY = 225, svg = $("svg", vol), read = $(".mv-read", vol), say = $(".mv-say", vol);
    const ml = d => Math.PI / 4 * d * d * LEN * 16.387064;
    const el = (id) => $("#" + id, svg);
    const marks = Array.from({ length: 21 }, (_, i) => { const x = X + i / 20 * LEN * K, big = i % 5 === 0; return `<path d="M${x} ${CY - 96}v${big ? 40 : 22}"/>${big ? `<text x="${x}" y="${CY - 118}">${i}</text>` : ""}`; }).join("");
    el("sv-marks").innerHTML = marks;
    const show = () => {
      const d = +s.value, h = d * K, v = ml(d), off = (v / 20 - 1) * 100, mine = Math.abs(d - MINE) < .0004;
      el("sv-fluid").setAttribute("y", CY - h / 2); el("sv-fluid").setAttribute("height", h);
      el("sv-top").setAttribute("y", CY - h / 2 - 10); el("sv-bot").setAttribute("y", CY + h / 2);
      el("sv-bore").setAttribute("d", `M92 ${CY - h / 2}V${CY + h / 2}M85 ${CY - h / 2 + 11}L92 ${CY - h / 2}L99 ${CY - h / 2 + 11}M85 ${CY + h / 2 - 11}L92 ${CY + h / 2}L99 ${CY + h / 2 - 11}`);
      el("sv-d").textContent = "Ø" + inch(d).replace(" in", "");
      read.innerHTML = `<div><b>${v.toFixed(2)} mL</b><span>between the 0 and 20 marks</span></div><div><b>${Math.abs(off).toFixed(1)}%</b><span>${off < 0 ? "under" : "over"} the label</span></div>`;
      say.textContent = mine ? "This is my bore. The syringe says 20 mL and really holds 19.85." : Math.abs(v - 20) < .03 ? "Right about here it would hold 20 mL exactly." : `A bore ${Math.abs(Math.round((d - MINE) * 1000))} thousandths of an inch ${d > MINE ? "wider" : "narrower"} than mine changes the volume by ${Math.abs(v - ml(MINE)).toFixed(2)} mL.`;
      vol.querySelector("label b").textContent = inch(d); $(".mv-go", vol).disabled = mine;
    };
    s.addEventListener("input", show); $(".mv-go", vol).addEventListener("click", () => { s.value = MINE; show(); }); show();
  }
})();

/* MATLAB code listings: line numbers, colours, and notes that light up the lines they describe. Without JS the plain code still shows. */
(() => {
  const KEY = /^(for|while|if|elseif|else|end|break|function)$/, esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const paint = line => {
    let out = "", m; const re = /(%.*$)|(\b\d+\.?\d*(?:e[-+]?\d+)?\b)|([A-Za-z]\w*)|([\s\S])/g;
    while ((m = re.exec(line))) out += m[1] ? `<i class="c">${esc(m[1])}</i>` : m[2] ? `<i class="d">${m[2]}</i>` : m[3] ? (KEY.test(m[3]) ? `<i class="k">${m[3]}</i>` : m[3]) : esc(m[4]);
    return out;
  };
  document.querySelectorAll(".mcode").forEach(fig => {
    const code = fig.querySelector("code"), pre = fig.querySelector("pre"), btns = [...fig.querySelectorAll("ol button")];
    code.innerHTML = code.textContent.split("\n").map(l => `<span class="l">${paint(l) || " "}</span>`).join("");
    const lines = [...code.children];
    const pick = b => {
      const on = new Set(); b.dataset.l.split(",").forEach(p => { const [a, z = a] = p.split("-").map(Number); for (let i = a; i <= z; i++) on.add(i); });
      lines.forEach((l, i) => l.classList.toggle("on", on.has(i + 1)));
      btns.forEach(x => x.setAttribute("aria-pressed", x === b));
    };
    btns.forEach(b => { b.addEventListener("click", () => pick(b)); b.addEventListener("focus", () => pick(b)); b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") pick(b); }); });
    fig.classList.add("ready"); pick(btns[0]);
  });
})();

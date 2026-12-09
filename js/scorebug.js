// scorebug.js — the TV score graphic: "MU 0 – 0 LEI" with a match clock.
// Pure DOM, redrawn from time: update(t, { score: [home, away], since, clock, show }).

const fmtClock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function createScorebug(parent) {
  const el = document.createElement("div");
  el.className = "scorebug";
  el.innerHTML = `
    <div class="sb-team sb-home"><span class="sb-dot"></span>MU</div>
    <div class="sb-score"><span class="sb-h">0</span><span class="sb-sep">–</span><span class="sb-a">0</span></div>
    <div class="sb-team sb-away">LEI<span class="sb-dot"></span></div>
    <div class="sb-clock">00:00</div>`;
  parent.appendChild(el);
  const h = el.querySelector(".sb-h");
  const a = el.querySelector(".sb-a");
  const clock = el.querySelector(".sb-clock");
  let last = "";
  return {
    el,
    /**
     * score: [home, away]; since: seconds since the last goal (drives the pop, null = none);
     * scorer: 'home' | 'away'; clock: match seconds; show: 0..1 slide-in.
     */
    update(t, s = {}) {
      const [sh, sa] = s.score ?? [0, 0];
      const key = `${sh}-${sa}`;
      if (key !== last) {
        h.textContent = sh;
        a.textContent = sa;
        last = key;
      }
      clock.textContent = fmtClock(s.clock ?? 0);
      const show = s.show ?? 1;
      el.style.opacity = String(Math.min(1, show * 1.4));
      el.style.transform = `translate(-50%, ${(1 - show) * -40}px)`;
      const since = s.since;
      const pop = since == null || since < 0 ? 0 : Math.max(0, 1 - since / 0.9);
      const k = 1 + 0.45 * Math.sin(Math.PI * Math.min(1, (since ?? 9) / 0.45)) * (since != null && since < 0.45 ? 1 : 0);
      const target = s.scorer === "away" ? a : h;
      const other = s.scorer === "away" ? h : a;
      target.style.transform = `scale(${k.toFixed(3)})`;
      other.style.transform = "scale(1)";
      el.classList.toggle("sb-flash", pop > 0);
      el.style.setProperty("--flash", pop.toFixed(3));
    },
  };
}

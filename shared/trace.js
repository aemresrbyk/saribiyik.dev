// One line, drawn like a scope trace. Each project has its own signal; pointing at a project switches to it.
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const wrap = v => v - Math.floor(v);
const SIGNALS = {
  // clicks of a damaged bearing
  "bearing-pulse": (x, t) => { const p = wrap(x * 7 - t * .25); return Math.exp(-p * 7) * Math.sin(p * 75) + (hash(Math.floor(x * 600)) - .5) * .07; },
  // burnt cells, more of them each day
  "wildfire": (x, t) => { const c = Math.floor(x * 70); return -.9 + .2 * Math.round(9 * x * x * (.65 + .35 * hash(c + Math.floor(t * 1.5 + hash(c) * 9)))); },
  // switch of a 12 V to 5 V converter
  "watt-bench": (x, t) => wrap(x * 11 - t * .3) < 5 / 12 ? .75 : -.75,
  // a curve in 48 pixels
  "emotion": (x, t) => .8 * Math.sin((Math.floor(x * 48) / 48 * 3 - t * .12) * 2 * Math.PI),
  // a population that booms and crashes
  "teraryum": (x, t) => Math.exp(1.5 * Math.sin((x * 4 - t * .1) * 2 * Math.PI)) / 2.3 - .95,
};
const N = 700, path = document.querySelector("#trace path"), label = document.getElementById("label");
const links = [...document.querySelectorAll("[data-signal]")], calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
let now = links[0], before = now, mix = 1;  // mix: 0 the old signal, 1 the new one
function draw(ms) {
  const f = SIGNALS[now.dataset.signal], g = SIGNALS[before.dataset.signal], s = ms / 1000;
  mix = calm ? 1 : Math.min(1, mix + .04);
  let d = "";
  for (let i = 0; i <= N; i++) {
    const x = i / N, y = mix < 1 ? g(x, s) * (1 - mix) + f(x, s) * mix : f(x, s);
    d += (i ? "L" : "M") + (i / N * 1000).toFixed(1) + " " + (50 - y * 46).toFixed(1);
  }
  path.setAttribute("d", d);
  if (!calm) requestAnimationFrame(draw);
}
function show(a) { if (a !== now) { before = now; now = a; mix = 0; } label.textContent = a.querySelector("h3").textContent; if (calm) draw(0); }
for (const a of links) { a.addEventListener("pointerenter", () => show(a)); a.addEventListener("focus", () => show(a)); }
show(now);
if (!calm) requestAnimationFrame(draw);
// Without a mouse the line goes through the projects by itself
if (!calm && matchMedia("(hover:none)").matches) setInterval(() => show(links[(links.indexOf(now) + 1) % links.length]), 6000);

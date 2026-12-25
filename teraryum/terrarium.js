// The simulation of https://github.com/aemresrbyk/teraryum with controls and a chart added for this page
const W = 240, H = 150, N = W * H;
const EMPTY = 0, MOSS = 1, BUG = 2, HUNTER = 3;
// Each animal: what it eats, energy gained per meal, energy needed to breed
const ANIMAL = {
  [BUG]:    { prey: MOSS, gain: 3,  breed: 36 },
  [HUNTER]: { prey: BUG,  gain: 12, breed: 80 },
};
const type = new Uint8Array(N), energy = new Uint8Array(N);
const from = new Uint16Array(N); // cell where the animal began this step, so drawing can slide it
const rnd = n => Math.random() * n | 0;

function put(i, t, e = 10, origin = i) { type[i] = t; energy[i] = e; from[i] = origin; }

// Edges wrap around (torus)
function neighbour(i, d) {
  const x = (i % W + [-1, 0, 1, -1, 1, -1, 0, 1][d] + W) % W;
  const y = ((i / W | 0) + [-1, -1, -1, 0, 0, 1, 1, 1][d] + H) % H;
  return y * W + x;
}

function find(i, t) {
  const start = rnd(8);
  for (let k = 0; k < 8; k++) {
    const j = neighbour(i, (start + k) % 8);
    if (type[j] === t) return j;
  }
  return -1;
}

function update(i) {
  const t = type[i];
  if (t === EMPTY) return;
  if (t === MOSS) {
    const j = neighbour(i, rnd(8));
    if (type[j] === EMPTY) put(j, MOSS);
    return;
  }
  const a = ANIMAL[t];
  let e = energy[i] - 1;
  if (e <= 0) return put(i, EMPTY, 0);
  let j = find(i, a.prey);
  if (j >= 0) e += a.gain;
  else {
    j = neighbour(i, rnd(8));
    // Hunters trample moss as they walk
    if (type[j] !== EMPTY && !(t === HUNTER && type[j] === MOSS)) { energy[i] = e; return; }
  }
  const origin = from[i];
  if (e >= a.breed) { e >>= 1; put(i, t, e); } else put(i, EMPTY, 0);
  put(j, t, e, origin);
}

function step() {
  for (let i = 0; i < N; i++) from[i] = i;
  // Random update order avoids scan-direction artifacts
  for (let k = 0; k < N; k++) update(rnd(N));
  // Occasional newcomers give an extinct species a chance to return
  if (Math.random() < 0.05) put(rnd(N), 1 + rnd(3), 20);
}

function seedWorld() {
  for (let i = 0; i < N; i++) {
    const r = Math.random();
    put(i, r < 0.3 ? MOSS : r < 0.33 ? BUG : r < 0.335 ? HUNTER : EMPTY);
  }
}
seedWorld();

if (typeof document !== 'undefined') {
  let STEP_MS = 200;
  const S = 6;         // pixels per cell
  const c = document.getElementById('c');
  c.width = W * S; c.height = H * S;
  const ctx = c.getContext('2d');

  // Ground is drawn at one pixel per cell and smoothed when scaled up
  const ground = new OffscreenCanvas(W, H), gctx = ground.getContext('2d');
  const img = gctx.createImageData(W, H);
  const lush = new Float32Array(N), angle = new Float32Array(N);
  const grain = Float32Array.from({ length: N }, (_, i) => {
    const x = i % W, y = i / W | 0;
    return 0.95 + 0.12 * Math.sin(x / 13 + 2 * Math.sin(y / 17)) * Math.sin(y / 11) + (Math.random() - 0.5) * 0.3;
  });
  const SOIL = [44, 32, 24], YOUNG = [142, 172, 70], OLD = [34, 84, 50];

  function drawGround() {
    for (let i = 0; i < N; i++) {
      const target = type[i] === MOSS ? 1 : 0;
      lush[i] += (target - lush[i]) * (target ? 0.012 : 0.06);
      const l = lush[i], [a, b, f] = l < 0.35 ? [SOIL, YOUNG, l / 0.35] : [YOUNG, OLD, (l - 0.35) / 0.65];
      for (let k = 0; k < 3; k++) img.data[i * 4 + k] = (a[k] + (b[k] - a[k]) * f) * grain[i];
      img.data[i * 4 + 3] = 255;
    }
    gctx.putImageData(img, 0, 0);
    ctx.drawImage(ground, 0, 0, c.width, c.height);
  }

  // Insect facing right: shadow, legs, head, body, back line
  function sprite(size, body, dark) {
    const o = new OffscreenCanvas(size * 2, size * 2), g = o.getContext('2d');
    g.scale(size / 10, size / 10); g.translate(10, 10);
    const oval = (x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    oval(-0.5, 1.5, 7, 5, '#0006');
    g.strokeStyle = dark; g.lineWidth = 1.2; g.beginPath();
    for (const x of [-3, 0, 3]) { g.moveTo(x, -6.5); g.lineTo(x, 6.5); }
    g.stroke();
    oval(5, 0, 2.6, 2.6, dark);
    oval(-1, 0, 5.5, 4, body);
    g.beginPath(); g.moveTo(-6, 0); g.lineTo(4, 0); g.stroke();
    return o;
  }
  const SPRITE = { [BUG]: sprite(6, '#f2bd4b', '#4a2c10'), [HUNTER]: sprite(9, '#e2483d', '#3a0d12') };

  // Shortest difference on the torus
  const wrap = (d, n) => d > n / 2 ? d - n : d < -n / 2 ? d + n : d;

  function drawAnimals(p) {
    for (let i = 0; i < N; i++) {
      const pic = SPRITE[type[i]];
      if (!pic) continue;
      const x = i % W, y = i / W | 0;
      const dx = wrap(x - from[i] % W, W), dy = wrap(y - (from[i] / W | 0), H);
      if (dx || dy) angle[i] = Math.atan2(dy, dx);
      const cos = Math.cos(angle[i]), sin = Math.sin(angle[i]);
      ctx.setTransform(cos, sin, -sin, cos, (x + 0.5 - dx * (1 - p)) * S, (y + 0.5 - dy * (1 - p)) * S);
      ctx.drawImage(pic, -pic.width / 2, -pic.height / 2);
    }
    ctx.resetTransform();
  }

  // Light that darkens toward the edges
  const light = ctx.createRadialGradient(c.width * 0.45, c.height * 0.35, 100, c.width / 2, c.height / 2, c.width * 0.62);
  light.addColorStop(0, '#fff3c018'); light.addColorStop(1, '#02060ac0');

  // 1 step = 1 day; the calendar starts on January 1, Year 1
  let day = 0;
  const $ = id => document.getElementById(id), history = [];
  function showInfo() {
    const n = [0, 0, 0, 0];
    for (const t of type) n[t]++;
    history.push(n); if (history.length > 731) history.shift();
    const date = new Date(Date.UTC(2001, 0, 1 + day)), year = date.getUTCFullYear() - 2000;
    const text = date.toLocaleDateString(LANG.now === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    $("date").textContent = L(`Year ${year}, ${text}`, `${year}. yıl, ${text}`);
    $("nMoss").textContent = pct(n[MOSS] / N); $("nBug").textContent = num(n[BUG]); $("nHunter").textContent = num(n[HUNTER]);
    if (day % 5 === 0) plot();
  }
  function plot() {
    const first = Math.max(0, day - history.length + 1), end = Math.max(100, day), top = Math.max(500, ...history.map(n => Math.max(n[BUG], n[HUNTER]))) * 1.12;
    const line = k => history.map((n, i) => [first + i, n[k]]), now = history.at(-1), step = 10 ** Math.floor(Math.log10(top / 2)), tick = Math.ceil(top / 3 / step) * step;
    lineChart($("plot"), { title: L("Animals alive", "Yaşayan hayvanlar"), height: 260, x: [first, first + Math.max(100, end - first)], y: [0, top], yticks: [0, tick, 2 * tick].filter(v => v < top), left: 58,
      xticks: [first, first + Math.round(Math.max(100, end - first) / 2)], xfmt: v => num(v), yfmt: v => num(v), xlabel: L("day", "gün"),
      lines: [{ color: "#b07800", pts: line(BUG) }, { color: "#c8392c", pts: line(HUNTER) }] });
  }
  document.addEventListener("lang", () => { history.pop(); showInfo(); plot(); });

  // Dropping animals and moss into the world with the pointer
  let tool = BUG, down = false;
  function drop(e) {
    const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W | 0, y = (e.clientY - b.top) / b.height * H | 0;
    const radius = tool === MOSS || tool === EMPTY ? 7 : 4;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++)
      if (dx * dx + dy * dy <= radius * radius && (tool === MOSS || tool === EMPTY || Math.random() < .3)) put((y + dy + H) % H * W + (x + dx + W) % W, tool, 20);
  }
  c.onpointerdown = e => { down = true; c.setPointerCapture(e.pointerId); drop(e); };
  c.onpointermove = e => down && drop(e);
  c.onpointerup = c.onpointercancel = () => down = false;
  const press = (box, b) => { for (const o of box.children) o.setAttribute("aria-pressed", o === b); };
  $("tools").onclick = e => { const b = e.target.closest("button"); if (b) { tool = +b.dataset.v; press($("tools"), b); } };
  $("speed").onclick = e => { const b = e.target.closest("button"); if (b) { paused = b.dataset.v === "0"; if (!paused) STEP_MS = +b.dataset.v; press($("speed"), b); } };
  $("fresh").onclick = () => { seedWorld(); lush.fill(0); day = 0; history.length = 0; showInfo(); };

  let paused = false, prev = 0, elapsed = 0;
  addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); $('speed').children[paused ? 1 : 0].click(); } });
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(now - prev, 100);
    prev = now;
    if (paused) return;
    elapsed += dt;
    if (elapsed >= STEP_MS) { elapsed -= STEP_MS; step(); day++; showInfo(); }
    drawGround();
    drawAnimals(elapsed / STEP_MS);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, c.width, c.height);
  });
}

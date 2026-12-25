// The picture at the top: many scope lines, one above the other, that rise where a shape is.
// On the home page they write the name and turn into a project when its row is pointed at.
(() => {
  const c = document.getElementById("relief"), g = c.getContext("2d");
  const TAU = Math.PI * 2, still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const bump = (d, w) => Math.exp(-d * d / (w * w)), soft = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  let W, H, gap, rows, cols, name, life, lifeAt = 0;

  // Height of each shape, 0 to 1. x runs from -aspect to +aspect, y from -1 (top) to 1, t is in seconds.
  const SHAPES = {
    name: (x, y, t, i) => name[i] * (0.94 + 0.06 * Math.sin(x * 5 - t * 1.6)),
    // Outer ring, inner ring and nine balls; the outer ring is damaged at the top right and rings when a ball passes
    "bearing-pulse": (x, y, t) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x), turn = t * 0.5, step = TAU / 9;
      const near = ((a - turn) % step + step * 1.5) % step - step / 2;
      const ball = r > 0.4 && r < 0.86 ? Math.sqrt(Math.max(0, 1 - (Math.hypot(near * 0.63, r - 0.63) / 0.13) ** 2)) : 0;
      const hit = ((-0.75 - turn) % step + step) % step / step, ring = Math.exp(-hit * 5) * Math.cos(hit * 60);
      return Math.max(0.75 * bump(r - 0.88, 0.055), 0.75 * bump(r - 0.37, 0.055), ball * 0.95, 0) + 0.9 * ring * bump(Math.hypot(x - 0.72, y + 0.67) - hit * 0.9, 0.12) * (1 - hit);
    },
    // A fire front that grows over the land, faster downwind
    wildfire: (x, y, t) => {
      const p = (t % 11) / 11, dx = x + 0.75, dy = y - 0.15, a = Math.atan2(dy, dx), r = Math.hypot(dx / 1.5, dy);
      const edge = p * 1.45 * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 7 + t * 0.4) + 0.05 * Math.sin(a * 17 - t));
      const land = 0.065 * (1 + Math.sin(x * 3.1 + Math.sin(y * 2.3) * 1.5) * Math.cos(y * 3.7 + x));
      const fade = soft(0, 0.06, p) * (1 - soft(0.88, 1, p));
      return land * (r < edge ? 1 - 0.8 * fade : 1) + fade * bump(r - edge, 0.075) * (0.75 + 0.25 * Math.sin(a * 23 + t * 9));
    },
    // A switched voltage and, in front, what the coil makes of it
    "watt-bench": (x, y, t) => {
      const phase = ((x * 1.1 + t * 0.35) % 1 + 1) % 1, on = soft(0, 0.04, phase) * (1 - soft(0.42, 0.46, phase));
      const ripple = 0.42 + 0.13 * (phase < 0.44 ? phase / 0.44 * 2 - 1 : 1 - (phase - 0.44) / 0.56 * 2);
      const k = soft(-0.35, 0.45, y);
      return (on * (1 - k) + ripple * k) * soft(-1, -0.8, y) * (1 - soft(0.75, 0.95, y));
    },
    // A face that changes its mind
    emotion: (x, y, t) => {
      const m = Math.sin(t * 0.7 + 3.6), r = Math.hypot(x / 0.78, y), head = 0.34 * (1 - soft(0.86, 1, r));
      const eye = bump(Math.abs(x) - 0.3, 0.1) * bump(y + 0.22, 0.085), brow = bump(Math.abs(x) - 0.3, 0.17) * bump(y + 0.46 + 0.1 * m - (Math.abs(x) - 0.3) * 0.5 * (m + 0.3), 0.05);
      const mouth = Math.abs(x) < 0.42 ? bump(y - 0.42 - m * (0.13 - x * x * 1.4), 0.06) * (1 - soft(0.34, 0.42, Math.abs(x))) : 0;
      return head + 0.66 * Math.max(eye, brow * 0.8, mouth, 0.45 * bump(x, 0.06) * bump(y - 0.05, 0.17));
    },
    // Conway's Game of Life
    teraryum: (x, y, t, i) => life.now[i],
    // Windows side by side, one of them asking for attention
    pilothouse: (x, y, t) => {
      let h = 0;
      for (let k = 0; k < 6; k++) {
        const cx = (k % 3 - 1) * 0.95, cy = k < 3 ? -0.46 : 0.46, d = Math.max(Math.abs(x - cx) / 0.43, Math.abs(y - cy) / 0.38), live = Math.floor(t / 1.6) * 5 % 6 === k;
        h = Math.max(h, (1 - soft(0.93, 1, d)) * (live ? 0.45 + 0.4 * Math.sin((t % 1.6) / 1.6 * Math.PI) : 0.32));
      }
      return h;
    },
    // Steps, each a little higher than the last
    selfward: (x, y, t) => {
      const u = (x + 1.75) / 0.5, k = Math.floor(u), top = 0.55 - k * 0.22, now = Math.floor(t / 0.8) % 9 === k;
      return k < 0 || k > 6 || y > 0.85 ? 0 : soft(top - 0.04, top, y) * soft(0, 0.05, u - k) * (1 - soft(0.86, 0.91, u - k)) * (now ? 0.8 : 0.45);
    },
    // A kite on its line
    kitefold: (x, y, t) => {
      const s = 0.12 * Math.sin(t * 0.9), u = x - 0.2 - s, v = y + 0.2 + 0.06 * Math.sin(t * 1.4), d = Math.abs(u) / 0.5 + Math.abs(v) / (v < 0 ? 0.5 : 0.75);
      const tail = v > 0.7 ? bump(u + (v - 0.75) * 1.8 - 0.1 * Math.sin(v * 9 - t * 3), 0.05) * 0.5 : 0;
      return Math.max(d < 1 ? 0.35 + 0.5 * (1 - Math.min(1, Math.min(Math.abs(u), Math.abs(v)) / 0.16)) * (1 - d * 0.4) : 0, tail);
    },
  };

  function writeName() {
    // Read the letters off a hidden picture; on narrow screens one word per line
    const o = document.createElement("canvas"), q = o.getContext("2d", { willReadFrequently: true }), k = 2;
    o.width = cols * k; o.height = rows * k;
    const words = W < 720 ? ["Ali", "Emre", "Saribiyik"] : ["Ali Emre Saribiyik"], sx = o.width / W, sy = o.height / H;
    q.scale(sx, sy); q.textBaseline = "alphabetic"; q.textAlign = W < 720 ? "left" : "center"; q.fillStyle = "#fff";
    const font = s => `500 ${s}px Geist, sans-serif`, side = Math.max(18, (W - 1180) / 2);
    q.font = font(100);
    const size = Math.min((W - side * 2) / Math.max(...words.map(w => q.measureText(w).width)) * 100, H * 0.78 / (words.length * 0.92));
    q.font = font(size);
    const top = (H - size * 0.92 * (words.length - 1) + size * 0.7) / 2;
    q.filter = `blur(${Math.max(1, size * 0.012)}px)`;
    words.forEach((w, n) => q.fillText(w, q.textAlign === "left" ? side : W / 2, top + n * size * 0.92 + gap));
    const d = q.getImageData(0, 0, o.width, o.height).data;
    name = new Float32Array(rows * cols);
    for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) { let s = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) s += d[((r * k + a) * o.width + x * k + b) * 4 + 3]; name[r * cols + x] = s / (k * k * 255); }
  }

  function sowLife() {
    const w = Math.ceil(W / (gap * 3.4)), h = Math.ceil(rows / 3.4);
    life = { w, h, cells: Uint8Array.from({ length: w * h }, () => Math.random() < 0.3), now: new Float32Array(rows * cols) };
  }
  function growLife(t) {
    const { w, h } = life;
    if (t - lifeAt > 0.28) {
      lifeAt = t;
      const old = life.cells; let alive = 0;
      life.cells = old.map((v, i) => { const x = i % w, y = i / w | 0; let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) n += old[(y + a + h) % h * w + (x + b + w) % w]; const l = n === 3 || v && n === 2; alive += l; return l; });
      for (let k = 0; k < (alive < w * h * 0.07 ? 40 : 3); k++) life.cells[Math.random() * w * h | 0] = 1;
    }
    for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) {
      const u = x / cols * w, v = r / rows * h, i = r * cols + x, on = life.cells[(v | 0) * w + (u | 0)];
      life.now[i] += ((on ? 0.8 * Math.sin((u % 1) * Math.PI) ** 0.6 : 0) - life.now[i]) * 0.14;
    }
  }

  const first = c.dataset.shape || "name", ink = getComputedStyle(c).color;
  let from = first, to = first, changed = -9, mouse = null, press = 0, seen = true, clock = 6;

  function size() {
    const box = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height; c.width = W * k; c.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
    gap = W < 720 ? 5.5 : Math.min(7.6, Math.max(6, H / 62)); rows = Math.floor(H / gap); cols = Math.round(Math.min(620, W / (W < 720 ? 1.6 : 2.6)));
    writeName(); sowLife(); draw(clock);
  }
  function draw(t) {
    if (from === "teraryum" || to === "teraryum") growLife(t);
    const mix = still ? 1 : soft(0, 0.9, t - changed), A = SHAPES[from], B = SHAPES[to], aspect = W / H, lift = gap * (W < 720 ? 2.6 : 3.1);
    g.clearRect(0, 0, W, H);
    const ys = new Float32Array(cols), hs = new Float32Array(cols);
    for (let r = 0; r < rows; r++) {
      const base = (r + 1) * gap, y = (r + 0.5) / rows * 2.3 - 1.15;
      for (let i = 0; i < cols; i++) {
        const x = (i / (cols - 1) * 2 - 1) * aspect * 1.15, n = r * cols + i;
        // The change runs across the lines from left to right
        const m = mix >= 1 ? 1 : soft(0, 1, mix * 2 - i / cols);
        let h = m < 1 ? A(x, y, t, n) * (1 - m) : 0;
        if (m > 0) h += B(x, y, t, n) * m;
        if (m > 0 && m < 1) h += Math.sin(m * Math.PI) * 0.25 * (hash(n) - 0.3);
        if (mouse && press > 0.01) { const d = Math.hypot(i / cols * W - mouse[0], base - mouse[1]); h += press * 0.55 * Math.exp(-d / 70) * Math.cos(d / 11 - t * 9); }
        hs[i] = h; ys[i] = base - h * lift + (hash(n + 0.5) - 0.5) * 0.35;
      }
      const path = () => { g.moveTo(0, ys[0]); for (let i = 1; i < cols; i++) g.lineTo(i / (cols - 1) * W, ys[i]); };
      // Hide what is behind this line, then draw it: thin and pale when flat, full ink when raised
      g.beginPath(); path(); g.lineTo(W, base + 1); g.lineTo(0, base + 1); g.closePath(); g.fillStyle = paper; g.fill();
      g.beginPath(); path(); g.globalAlpha = 0.2; g.lineWidth = 1; g.strokeStyle = ink; g.stroke();
      g.globalAlpha = 1; g.lineWidth = W < 720 ? 1.15 : 1.5; g.beginPath();
      let pen = false;
      for (let i = 0; i < cols; i++) { const up = hs[i] > 0.14; if (up) { const px = i / (cols - 1) * W; pen ? g.lineTo(px, ys[i]) : g.moveTo(px, ys[i]); } pen = up; }
      g.stroke();
    }
  }
  const paper = getComputedStyle(document.body).backgroundColor;

  window.relief = shape => { if (shape === to || !SHAPES[shape]) return; from = to; to = shape; changed = clock; if (still) draw(clock); };
  addEventListener("resize", size);
  c.addEventListener("pointermove", e => { const b = c.getBoundingClientRect(); mouse = [e.clientX - b.left, e.clientY - b.top]; press = Math.min(1, press + 0.12); });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(c);
  let last = 0;
  (document.fonts?.load ? document.fonts.load("500 100px Geist") : Promise.resolve()).finally(() => {
    size();
    if (!still) requestAnimationFrame(function frame(now) {
      requestAnimationFrame(frame);
      if (!seen || now - last < 24) return;
      clock += Math.min(0.1, (now - last) / 1000); last = now; press *= 0.965; draw(clock);
    });
  });

  // Home page: the row under the pointer (or, on touch, in the middle of the screen) picks the shape
  const links = [...document.querySelectorAll("[data-shape]")].filter(a => a !== c);
  if (!links.length) return;
  const mark = a => { for (const l of links) l.classList.toggle("on", l === a); relief(a ? a.dataset.shape : first); };
  if (matchMedia("(hover:hover)").matches) for (const a of links) { a.onmouseenter = () => mark(a); a.onmouseleave = () => mark(null); }
  else addEventListener("scroll", () => { const mid = innerHeight * 0.62; mark(scrollY < 40 ? null : links.find(a => { const b = a.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; }) || null); }, { passive: true });
  for (const a of links) { a.onfocus = () => a.matches(":focus-visible") && mark(a); a.onblur = () => mark(null); }
})();

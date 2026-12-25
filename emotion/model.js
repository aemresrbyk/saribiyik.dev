// The trained Mini-Xception network of the project, run in plain JavaScript. No library, nothing leaves the page.
// Maps are Float32Arrays in height, width, channel order. The layer order follows train_final.py.
const EMOTIONS = ["happy", "sad", "angry", "neutral"];

function reader(buffer) {
  const all = new Float32Array(buffer); let at = 0;
  return n => all.subarray(at, at += n);
}

function pointwise(x, n, cin, cout, w, stride = 1) {
  const m = Math.ceil(n / stride), y = new Float32Array(m * m * cout);
  for (let r = 0, o = 0; r < m; r++) for (let c = 0; c < m; c++, o += cout) {
    const i = (r * n + c) * stride * cin;
    for (let a = 0; a < cin; a++) { const v = x[i + a]; if (v) for (let b = 0; b < cout; b++) y[o + b] += v * w[a * cout + b]; }
  }
  return y;
}

function conv3(x, n, cin, cout, w, bias) {
  const y = new Float32Array(n * n * cout);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const o = (r * n + c) * cout;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const rr = r + i - 1, cc = c + j - 1;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const p = (rr * n + cc) * cin, q = (i * 3 + j) * cin * cout;
      for (let a = 0; a < cin; a++) for (let b = 0; b < cout; b++) y[o + b] += x[p + a] * w[q + a * cout + b];
    }
    if (bias) for (let b = 0; b < cout; b++) y[o + b] += bias[b];
  }
  return y;
}

function depthwise(x, n, ch, w) {
  const y = new Float32Array(n * n * ch);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const rr = r + i - 1, cc = c + j - 1;
    if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
    const o = (r * n + c) * ch, p = (rr * n + cc) * ch, q = (i * 3 + j) * ch;
    for (let a = 0; a < ch; a++) y[o + a] += x[p + a] * w[q + a];
  }
  return y;
}

function norm(x, ch, [gamma, beta, mean, variance]) {
  for (let i = 0; i < x.length; i++) { const c = i % ch; x[i] = (x[i] - mean[c]) / Math.sqrt(variance[c] + 1e-3) * gamma[c] + beta[c]; }
  return x;
}
const relu = x => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x; };

function pool(x, n, ch) {           // 3 x 3, stride 2, padded at the bottom and right as in Keras
  const m = Math.ceil(n / 2), y = new Float32Array(m * m * ch).fill(-Infinity), pad = Math.max((m - 1) * 2 + 3 - n, 0) >> 1;
  for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const rr = r * 2 + i - pad, cc = c * 2 + j - pad;
    if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
    for (let a = 0; a < ch; a++) y[(r * m + c) * ch + a] = Math.max(y[(r * m + c) * ch + a], x[(rr * n + cc) * ch + a]);
  }
  return y;
}

function loadModel(buffer) {
  const take = reader(buffer), bn = c => [take(c), take(c), take(c), take(c)];
  const start = [[take(72), bn(8)], [take(576), bn(8)]], blocks = [];
  for (let cin = 8, out = 16; out <= 128; cin = out, out *= 2)
    blocks.push({ cin, out, side: take(cin * out), sideNorm: bn(out), d1: take(9 * cin), p1: take(cin * out), n1: bn(out), d2: take(9 * out), p2: take(out * out), n2: bn(out) });
  const last = take(9 * 128 * 4), bias = take(4);
  return image => {
    let x = relu(norm(conv3(image, 48, 1, 8, start[0][0]), 8, start[0][1])), n = 48;
    x = relu(norm(conv3(x, 48, 8, 8, start[1][0]), 8, start[1][1]));
    for (const b of blocks) {
      const side = norm(pointwise(x, n, b.cin, b.out, b.side, 2), b.out, b.sideNorm);
      let y = relu(norm(pointwise(depthwise(x, n, b.cin, b.d1), n, b.cin, b.out, b.p1), b.out, b.n1));
      y = pool(relu(norm(pointwise(depthwise(y, n, b.out, b.d2), n, b.out, b.out, b.p2), b.out, b.n2)), n, b.out);
      n /= 2; x = y.map((v, i) => v + side[i]);
    }
    const map = conv3(x, n, 128, 4, last, bias), score = [0, 0, 0, 0];
    map.forEach((v, i) => score[i % 4] += v / (n * n));
    const top = Math.max(...score), e = score.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b);
    return e.map(v => v / sum);
  };
}

// The image processing of utils.py: histogram equalization and a 3 x 3 Gaussian blur, as OpenCV does them
function equalize(g) {
  const h = new Array(256).fill(0), map = new Uint8Array(256); g.forEach(v => h[v]++);
  let first = h.findIndex(v => v), sum = 0;
  if (h[first] === g.length) return g.slice();
  for (let i = first + 1; i < 256; i++) { sum += h[i]; map[i] = Math.round(sum * 255 / (g.length - h[first])); }
  return g.map(v => map[v]);
}
function blur(g, n = 48) {
  const at = i => i < 0 ? -i : i >= n ? 2 * n - 2 - i : i, k = [1, 2, 1];
  return g.map((_, p) => { const r = p / n | 0, c = p % n; let s = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) s += k[i + 1] * k[j + 1] * g[at(r + i) * n + at(c + j)]; return Math.round(s / 16); });
}
if (typeof module !== "undefined") module.exports = { loadModel, equalize, blur };

// A synthetic bearing signal and the rule of src/diagnose.py that looks for damage in it.
// Bearing: SKF 6205, the one in the CWRU recordings (9 balls, ball 0.3126 in, pitch circle 1.537 in).
const FS = 16384, N = 16384;                  // one second, so the bins of the spectrum are 1 Hz apart
const BAND = [2000, 5000], STRONG = 25, P_LIMIT = 1e-4, TOLERANCE = 0.015;

function faultFreqs(rpm) {
  const fr = rpm / 60, r = 0.3126 / 1.537;
  return { shaft: fr, outer: 4.5 * fr * (1 - r), inner: 4.5 * fr * (1 + r), ball: fr / r * (1 - r * r) };
}

function randomizer(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeSignal({ fault, size, noise, rpm, seed = 1 }) {
  const rnd = randomizer(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd());
  const f = faultFreqs(rpm), x = new Float64Array(N);
  for (let i = 0; i < N; i++) { const t = i / FS; x[i] = 0.05 * Math.sin(6.28318 * f.shaft * t) + 0.03 * Math.sin(12.56637 * f.shaft * t + 1) + noise * gauss(); }
  if (fault !== "healthy" && size > 0) for (let k = 0; k / f[fault] < 1; k++) {
    const t0 = (k + 0.012 * gauss() + 0.3) / f[fault];                               // balls slip a little
    const zone = fault === "inner" ? 0.65 + 0.35 * Math.cos(6.28318 * f.shaft * t0) : fault === "ball" ? 0.7 + 0.3 * Math.cos(6.28318 * 0.4 * f.shaft * t0) : 1;
    const a = size * zone * (0.85 + 0.3 * rnd());
    for (let i = Math.max(0, Math.ceil(t0 * FS)), end = Math.min(N, i + 160); i < end; i++) {   // the housing rings at 3.3 kHz and dies out
      const t = i / FS - t0; x[i] += a * Math.exp(-t * 900) * Math.sin(6.28318 * 3300 * t);
    }
  }
  return x;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let k = 0, h = len / 2; k < h; k++) {
    const c = Math.cos(-6.283185307 * k / len), s = Math.sin(-6.283185307 * k / len);
    for (let i = k; i < n; i += len) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; }
  }
}

// Give every frequency the same strength, so that steady tones of shaft and gears cannot hide the clicks.
// Keep 2-5 kHz, where the housing rings, take the envelope, and return its power spectrum
function envelopePower(x) {
  const re = Float64Array.from(x), im = new Float64Array(N);
  fft(re, im);
  for (let k = 0; k < N; k++) {
    const f = k * FS / N, edge = Math.min((f - BAND[0]) / 200, (BAND[1] - f) / 200) + 0.5, g = k < N / 2 ? 2 * Math.max(0, Math.min(1, edge)) : 0;
    const size = Math.hypot(re[k], im[k]) || 1;
    re[k] *= g / size; im[k] *= -g / size;                                                          // conjugate: the next FFT acts as the inverse
  }
  fft(re, im);
  const env = re.map((v, i) => Math.hypot(v, im[i]) / N), mean = env.reduce((a, b) => a + b) / N;
  const a = env.map((v, i) => (v - mean) * (0.5 - 0.5 * Math.cos(6.283185307 * i / (N - 1)))), b = new Float64Array(N);
  fft(a, b);
  return a.subarray(0, 1200).map((v, i) => v * v + b[i] * b[i]);
}

// The strongest bin near the computed frequency, against the median of its surroundings
function look(P, f0, shaft) {
  const near = [], around = [];
  for (let f = 3; f < P.length; f++) {
    const d = Math.abs(f - f0);
    if (d <= Math.max(TOLERANCE * f0, 1)) near.push(f);
    else if (d <= Math.max(0.2 * f0, 20) && Math.abs(f - shaft * Math.round(f / shaft)) > 1.5) around.push(P[f]);
  }
  around.sort((a, b) => a - b);
  const floor = around[around.length >> 1] / Math.LN2, found = near.reduce((a, b) => P[b] > P[a] ? b : a), ratio = P[found] / floor;
  return { found, ratio, p: -Math.expm1(near.length * Math.log1p(-Math.exp(-ratio))) };
}

function diagnose(x, rpm) {
  const f = faultFreqs(rpm), P = envelopePower(x);
  const evidence = ["outer", "inner", "ball"].map(name => ({ name, expected: f[name], ...look(P, f[name], f.shaft) })).sort((a, b) => b.ratio - a.ratio);
  const top = evidence[0];
  return { P, evidence, verdict: top.p >= P_LIMIT ? "none" : top.ratio < STRONG ? "unclear" : top.name };
}
if (typeof module !== "undefined") module.exports = { makeSignal, diagnose };

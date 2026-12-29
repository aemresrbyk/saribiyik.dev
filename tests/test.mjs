// node tests/test.mjs: do the calculations on the pages give the right answers, and does every link inside the site work?
import assert from "node:assert";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFileSync(join(ROOT, file), "utf8");
const between = (text, a, b) => { const i = text.indexOf(a), j = text.indexOf(b, i); assert(i >= 0 && j > i, `not found: ${a}`); return text.slice(i, j); };

// Watt Bench: the same efficiency as src/models.py of the watt-bench repository
{
  const code = between(read("watt-bench/index.html"), "const VOUT", "const COLOR").replace(/, \$ = [^;]+;/, ";");
  const { linear, buck, eff } = new Function(code + "; return { linear, buck, eff };")();
  for (const [vin, i, lm317, mc34063] of [[12, .2, .408822, .807717], [12, .45, .413143, .820069], [10, .05, .464357, .738147], [15, .3, .329123, .814905]]) {
    assert(Math.abs(eff(linear(vin, i)) - lm317) < 1e-6, `LM317 at ${vin} V, ${i} A`);
    assert(Math.abs(eff(buck(vin, i)) - mc34063) < 1e-6, `MC34063 at ${vin} V, ${i} A`);
  }
}

// Bearing Pulse: finds clear damage, never invents or confuses any, whatever the sliders say
{
  const { makeSignal, diagnose } = createRequire(import.meta.url)("../bearing-pulse/signal.js");
  for (const fault of ["healthy", "outer", "inner", "ball"]) for (const size of [.3, .7, 1.6]) for (const noise of [.02, .16, .45]) for (const rpm of [900, 1800, 3000]) {
    const { verdict } = diagnose(makeSignal({ fault, size, noise, rpm, seed: 3 }), rpm), name = `${fault} ${size} ${noise} ${rpm}: ${verdict}`;
    if (fault === "healthy") assert(verdict === "none", name);
    else assert([fault, "unclear", "none"].includes(verdict), name);
    if (fault !== "healthy" && (noise === .02 || (size === 1.6 && noise === .16))) assert(verdict === fault, name);
  }
}

// Power test demo: every fault gets its own diagnosis
{
  const code = read("guc-test/index.html").split("<script>")[1];
  const f = new Function(between(code, "const DEV", "let d=") + "const tr=(x,n=1)=>x.toFixed(n).replace('.',',');" + between(code, "function sim(", "// Ekranın") + "; return { DEV, sim, diagnose };")();
  const expected = { ok: "Uçuşa hazır", pan: "Panel eksik üretiyor", bat: "Pil yaşlanmış", heat: "Bir şey fazla güç çekiyor", cab: "Bağlantı gevşek", drag: "Bir şey fazla güç çekiyor" };
  for (const d in f.DEV) for (const x in f.DEV[d].f) assert.equal(f.diagnose(d, f.sim(d, x)).v, expected[x], `${d} ${x}`);
}

// Links and files inside the site
for (const file of readdirSync(ROOT, { recursive: true }).filter(f => f.endsWith("index.html"))) {
  for (const [, url] of read(file).matchAll(/(?:href|src)="([^"#]+)"/g)) {
    if (/^(https?|mailto|data|tel):/.test(url)) continue;
    const target = join(ROOT, url.startsWith("/") ? "" : dirname(file), url.split("?")[0]);
    assert(existsSync(target), `${file}: ${url}`);
  }
}
console.log("ok");

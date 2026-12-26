// Numbers and the line chart used by the project pages
const num = (v, digits = 0) => v.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (v, digits = 0) => num(v * 100, digits) + "%";

// A small line chart in SVG, with a crosshair that reads out every line at the pointer.
function lineChart(el, o) {
  const W = Math.max(300, el.clientWidth), H = o.height || 300, m = { l:o.left || 46, r:o.right || 16, t:16, b:44 };
  const X = v => m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - m.l - m.r), Y = v => H - m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - m.t - m.b);
  const path = pts => pts.map(([a, b], i) => (i ? "L" : "M") + X(a).toFixed(1) + " " + Y(Math.max(o.y[0], Math.min(o.y[1], b))).toFixed(1)).join("");
  let s = "";
  for (const t of o.yticks || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${o.yfmt(t)}</text>`;
  for (const t of o.xticks) s += `<text x="${X(t)}" y="${H - m.b + 19}" text-anchor="middle">${o.xfmt(t)}</text>`;
  s += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="var(--soft)"/><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${o.xlabel}</text>`;
  for (const k of o.marks || []) s += `<line x1="${X(k.x)}" x2="${X(k.x)}" y1="${m.t + (k.drop || 0)}" y2="${H - m.b}" stroke="${k.color}" stroke-width="1.5" stroke-dasharray="${k.dash || ""}"/>` +
    (k.label ? `<text class="strong" x="${X(k.x) + (k.left ? -6 : 6)}" y="${m.t + (k.drop || 0) + 10}" text-anchor="${k.left ? "end" : "start"}">${k.label}</text>` : "");
  for (const l of o.lines) s += `<path d="${path(l.pts)}" fill="none" stroke="${l.color}" stroke-width="${l.width || 2}" stroke-linejoin="round" stroke-dasharray="${l.dash || ""}"/>` +
    (l.label ? `<text class="strong" x="${X(l.at[0])}" y="${Y(l.at[1])}" text-anchor="${l.anchor || "start"}">${l.label}</text>` : "");
  for (const d of o.dots || []) s += `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="6" fill="${d.color}" stroke="var(--panel)" stroke-width="2"/>`;
  el.innerHTML = `<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.title}">${s}<g class="tip" pointer-events="none"></g></svg>`;
  const svg = el.firstChild, tip = svg.querySelector(".tip");
  if (!o.read) return;
  const at = e => { const b = svg.getBoundingClientRect(); return Math.max(o.x[0], Math.min(o.x[1], o.x[0] + ((e.clientX - b.left) * W / b.width - m.l) / (W - m.l - m.r) * (o.x[1] - o.x[0]))); };
  svg.onpointermove = e => {
    const v = at(e), rows = o.read(v), w = 14 + 7.4 * Math.max(...rows.map(r => r.length)), left = X(v) + w + 12 > W;
    tip.innerHTML = `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink)" opacity=".5"/><g transform="translate(${left ? X(v) - w - 8 : X(v) + 8} ${m.t + 24})">
      <rect width="${w}" height="${rows.length * 18 + 10}" rx="4" fill="var(--ink)"/>${rows.map((r, i) => `<text x="8" y="${20 + i * 18}" style="fill:var(--panel)">${r}</text>`).join("")}</g>`;
  };
  svg.onpointerleave = () => tip.innerHTML = "";
  if (o.click) { svg.style.cursor = "pointer"; svg.onclick = e => o.click(at(e)); }
}
const redraw = fn => { document.addEventListener("DOMContentLoaded", fn); let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(fn, 120); }); };

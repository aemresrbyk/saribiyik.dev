// Two languages, each with its own address: / is English, /tr/ is Turkish (made by build.py from data-tr).
const LANG = { now: document.documentElement.lang };
const L = (en, tr) => LANG.now === "tr" ? tr : en;
const num = (v, digits = 0) => v.toLocaleString(LANG.now === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (v, digits = 0) => L(num(v * 100, digits) + "%", "%" + num(v * 100, digits));

// Remember the choice, so the English address does not send the visitor back to Turkish
for (const a of document.querySelectorAll(".lang a")) a.addEventListener("click", () => { try { localStorage.setItem("lang", a.lang); } catch {} });
// The pages draw their text and pictures on this event
addEventListener("DOMContentLoaded", () => document.dispatchEvent(new Event("lang")));

// Two languages, one at a time. The page is written in English; data-tr holds the Turkish text of an element.
// Order of choice: ?lang= in the address, the visitor's last choice, the language of the browser.
const LANG = { now: "en" };
const L = (en, tr) => LANG.now === "tr" ? tr : en;
const num = (v, digits = 0) => v.toLocaleString(LANG.now === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (v, digits = 0) => L(num(v * 100, digits) + "%", "%" + num(v * 100, digits));

function setLang(next, remember) {
  LANG.now = next;
  document.documentElement.lang = next;
  if (remember) try { localStorage.setItem("lang", next); } catch {}
  for (const el of document.querySelectorAll("[data-tr]")) {
    el.dataset.en ??= el.innerHTML;
    el.innerHTML = el.dataset[next];
  }
  for (const el of document.querySelectorAll("[data-aria-tr]")) {
    el.dataset.ariaEn ??= el.getAttribute("aria-label");
    el.setAttribute("aria-label", next === "tr" ? el.dataset.ariaTr : el.dataset.ariaEn);
  }
  for (const b of document.querySelectorAll(".lang button")) b.setAttribute("aria-pressed", b.lang === next);
  // Links between the pages carry the language with them
  for (const a of document.querySelectorAll("a[data-page]")) a.href = a.dataset.page + "?lang=" + next;
  document.dispatchEvent(new Event("lang"));
}

document.querySelector(".lang").innerHTML = '<button lang="tr" aria-label="Türkçe">TR</button><button lang="en" aria-label="English">EN</button>';
for (const b of document.querySelectorAll(".lang button")) b.onclick = () => setLang(b.lang, true);
addEventListener("DOMContentLoaded", () => {
  let saved = null;
  try { saved = localStorage.getItem("lang"); } catch {}
  const asked = new URLSearchParams(location.search).get("lang") || saved;
  setLang(["tr", "en"].includes(asked) ? asked : (navigator.language || "").startsWith("tr") ? "tr" : "en", false);
});

/* Shared locale selection; English is the default, independent of browser locale. */
(() => {
  "use strict";
  const dict = window.TRAPFAN_TRANSLATIONS;
  const url = new URL(location.href);
  const key = "trapfan-language";
  let saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  const requested = url.searchParams.get("lang");
  const lang = ["en", "lt"].includes(requested) ? requested : ["en", "lt"].includes(saved) ? saved : "en";
  try { localStorage.setItem(key, lang); } catch (_) {}
  document.documentElement.lang = lang;
  window.tfLang = lang;
  const basename = url.pathname.split("/").pop() || "index.html";
  const page = dict.pages[basename] || dict.pages[basename + ".html"] || {};
  const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  function translate(s) {
    if (lang !== "lt" || typeof s !== "string") return s;
    const k = s.trim();
    const exact = has(page,k) ? page[k] : has(dict.common,k) ? dict.common[k] : has(dict.extra,k) ? dict.extra[k] : null;
    if (exact !== null) return s.replace(k, exact);
    // Only generated Challenge Forest labels reach these patterns. Never change IDs, scores or country keys.
    let v = k;
    v = v.replace(/^(.+)'s challenge tree$/, "$1 – iššūkių medis")
         .replace(/^(.+)'s [Tt]ree$/, "$1 – medis")
         .replace(/^(.+)'s story$/, "$1 – istorija")
         .replace(/^(\d+) connected shooters in this example$/, "Dalyvių šiame pavyzdyje: $1")
         .replace(/ · (\d+) shooters$/, " · dalyvių: $1")
         .replace(/^Score:? (\d+\/\d+)$/, "Rezultatas: $1")
         .replace(/^GENERATION (\d+)$/, "$1 KARTA")
         .replace(/^Generation (\d+) of (.+?)'s tree\. /, "$2 – $1 karta. ")
         .replace(/Previously owned device passed on by (.+?)\. /, "Nuosavą įrenginį perdavė $1. ")
         .replace(/New device gifted by (.+?)\. /, "Naują įrenginį padovanojo $1. ")
         .replace(/No device transfer reported\. /, "Apie perdavimą nepranešta. ")
         .replace(/Direct descendants: (\d+)\./, "Dalyvių šakoje: $1.")
         .replace(/^reported cross-border links? shown$/, "rodomi pranešti tarptautiniai ryšiai")
         .replace(/^(\d+) demo shooters in (.+)\.$/, "$2 · demonstracinių dalyvių: $1")
         .replace(/^(\d+) countries in the demo dataset\. Links can include both an invitation and a device gift\.$/, "Šalių demonstracijoje: $1. Ryšiai gali apimti kvietimą ir įrenginio dovaną.")
         .replace(/(\d+) demo shooters?/g, "dalyvių: $1")
         .replace(/\. Select participant\.$/, ". Pasirinkti dalyvį.")
         .replace(/\. Focus country\.$/, ". Pasirinkti šalį.");
    if (v.includes(" · ") || v.includes(" → ") || v.includes("dalyvių:") || v.includes("Pasirinkti")) {
      for (const [en,lt] of Object.entries(dict.countries)) v = v.replace(new RegExp("\\b"+en+"\\b","g"),lt);
    }
    v=v.replace(/: (\d+) challenge invitations?$/, ": kvietimų: $1").replace(/: (\d+) new device gifteds?$/, ": dovanų: $1").replace(/: (\d+) own device passed ons?$/, ": perdavimų: $1");
    return v === k ? s : s.replace(k,v);
  }
  window.tfT = translate;
  window.tfCountry = name => lang === "lt" ? dict.countries[name] || name : name;
  document.querySelectorAll("[data-lang]").forEach(el => { el.hidden = el.dataset.lang !== lang; });
  const skip = "script,style,noscript,textarea,[data-lang],.cp-device,.site-language";
  if (lang === "lt") {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement && !node.parentElement.closest(skip) && node.nodeValue.trim()) node.nodeValue = translate(node.nodeValue);
    }
    document.title = translate(document.title);
    for (const el of document.querySelectorAll("[alt],[title],[aria-label],[placeholder],meta[name=description]")) {
      if (el.closest(".cp-device")) continue;
      for (const attr of ["alt","title","aria-label","placeholder", ...(el.matches("meta[name=description]") ? ["content"] : [])]) {
        if (el.hasAttribute(attr)) el.setAttribute(attr,translate(el.getAttribute(attr)));
      }
    }
  }
  document.querySelectorAll("[data-site-lang]").forEach(a => {
    const target = new URL(location.href);
    target.searchParams.set("lang", a.dataset.siteLang);
    a.href = target.href;
    if (a.dataset.siteLang === lang) a.setAttribute("aria-current","true");
    else a.removeAttribute("aria-current");
  });
  // Carry the selection across site pages without changing hashes or unrelated query parameters.
  document.querySelectorAll("a[href]").forEach(a => {
    const raw = a.getAttribute("href");
    if (a.hasAttribute("data-site-lang") || !raw || raw.startsWith("#")) return;
    const target = new URL(raw,location.href);
    if (target.origin === location.origin && (target.pathname === "/me" || /(?:\/|\.html)$/.test(target.pathname))) {
      target.searchParams.set("lang",lang);
      a.href = target.href;
    }
  });
})();

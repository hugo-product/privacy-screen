// In-page part of the privacy screen. The relay fills in the page state and the config below.
// "on": swaps words for vegetables (the CSS injected in <head> already swaps media), and keeps the
// page masked until that is done. Both states watch the relay and reload when the state changes.
(() => {
  if (window.__privacyScreen) return;
  const PAGE_STATE = __PAGE_STATE__;
  window.__privacyScreen = PAGE_STATE;

  // Reload when the relay's state differs from the one this page was served with.
  const watch = (delay) => {
    let ws;
    try {
      ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/__privacy/ws`);
    } catch {
      return void setTimeout(() => watch(Math.min(delay * 2, 10000)), delay);
    }
    ws.onmessage = (e) => {
      if (e.data !== PAGE_STATE) location.reload();
    };
    ws.onclose = () => setTimeout(() => watch(Math.min(delay * 2, 10000)), delay);
  };
  watch(500);

  if (PAGE_STATE !== "on") return;

  const CFG = __CONFIG__;
  const style = document.getElementById("__privacy-style");
  const sheet = style && style.sheet;
  if (!sheet) return; // stays masked: the gate rule is in the injected CSS

  // ---- Media: one rule per media, so the same media always gets the same image ----
  const hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  const cssString = (s) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\a ") + '"';
  const pick = (key, el) => {
    let w = Number(el.getAttribute("width")) || 0;
    let h = Number(el.getAttribute("height")) || 0;
    if (!w || !h) {
      const r = el.getBoundingClientRect();
      w = r.width;
      h = r.height;
    }
    const shape = !w || !h ? "s" : w / h > 1.2 ? "l" : w / h < 0.85 ? "p" : "s";
    return `/__privacy/img/${shape}${hash(key) % CFG.perShape}.svg`;
  };
  const seen = new Set();
  const addRule = (rule) => {
    if (seen.has(rule)) return;
    seen.add(rule);
    try {
      sheet.insertRule(rule, sheet.cssRules.length);
    } catch {}
  };
  const coverMedia = (el) => {
    if (el.tagName === "IMG") {
      const src = el.getAttribute("src");
      if (src && !src.includes(".svg")) addRule(`img[src=${cssString(src)}]{content:url(${pick(src, el)})!important}`);
    } else if (el.tagName === "VIDEO") {
      const src = el.getAttribute("src") || el.getAttribute("poster");
      if (src) {
        const attr = el.getAttribute("src") ? "src" : "poster";
        addRule(`video[${attr}=${cssString(src)}]{background-image:url(${pick(src, el)})!important}`);
      }
    }
    const inline = el.getAttribute && el.getAttribute("style");
    if (inline && inline.includes("url(")) {
      const m = /url\((['"]?)(.*?)\1\)/.exec(inline);
      if (m && !m[2].startsWith("data:")) {
        addRule(`[style*=${cssString(m[2])}]{background-image:url(${pick(m[2], el)})!important}`);
      }
    }
  };

  // ---- Words ----
  // Longest first, so "reverse cowgirl" wins over "cowgirl" and "doggy style" over "doggy*".
  const stems = [...CFG.words].sort((x, y) => y.replace("*", "").length - x.replace("*", "").length).map((w) =>
    w.endsWith("*") ? w.slice(0, -1) + "\\p{L}*" : w,
  );
  const WORD_RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${stems.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  // The vegetable closest in length to the word, so the layout barely moves; a hash of the word
  // breaks ties, so the same word always gets the same vegetable.
  const byLength = new Map();
  for (const v of CFG.vegetables) {
    const n = [...v].length;
    if (!byLength.has(n)) byLength.set(n, []);
    byLength.get(n).push(v);
  }
  const lengths = [...byLength.keys()];
  const veg = (word) => {
    const n = [...word].length;
    const best = Math.min(...lengths.map((l) => Math.abs(l - n)));
    const pool = lengths.filter((l) => Math.abs(l - n) === best).flatMap((l) => byLength.get(l));
    const v = pool[hash(word.toLowerCase()) % pool.length];
    if (word.length > 1 && word === word.toUpperCase()) return v.toUpperCase();
    if (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()) return v[0].toUpperCase() + v.slice(1);
    return v;
  };
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION"]);
  const hasFiber = (n) => !!n && Object.keys(n).some((k) => k.startsWith("__reactFiber$"));
  const pending = new Set();
  let forceAll = false;

  // A text is changed only once React owns it (hydrated), so React never sees a mismatch.
  const fixText = (node) => {
    const parent = node.parentNode;
    if (!parent || SKIP.has(parent.nodeName) || parent.isContentEditable) return;
    const text = node.nodeValue;
    WORD_RE.lastIndex = 0;
    if (!text || !WORD_RE.test(text)) return void pending.delete(node);
    if (!forceAll && !hasFiber(node) && !hasFiber(parent)) return void pending.add(node);
    pending.delete(node);
    WORD_RE.lastIndex = 0;
    const next = text.replace(WORD_RE, veg);
    if (next !== text) node.nodeValue = next;
  };

  const scan = (root) => {
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1) return;
    coverMedia(root);
    if (SKIP.has(root.nodeName)) return;
    for (const el of root.querySelectorAll("img,video,[style*='url(']")) coverMedia(el);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) fixText(n);
  };

  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") fixText(r.target);
      else if (r.type === "attributes") coverMedia(r.target);
      else for (const n of r.addedNodes) scan(n);
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["src", "poster", "style"],
  });

  // ---- Gate: the page stays masked until the first full pass leaves nothing pending ----
  let loaded = false;
  let open = false;
  const openGate = () => {
    open = true;
    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
      if (sheet.cssRules[i].cssText.includes("--privacy-gate")) sheet.deleteRule(i);
    }
  };
  // A timer, not requestAnimationFrame: rAF stops in a hidden tab, which would leave it masked.
  const tick = () => {
    if (pending.size) for (const n of [...pending]) fixText(n);
    if (loaded && !open && pending.size === 0) openGate();
  };
  document.addEventListener("DOMContentLoaded", () => {
    scan(document.documentElement);
    loaded = true;
    // Text React never takes over (raw HTML) would keep the page masked: change it after 5 s.
    setTimeout(() => {
      forceAll = true;
    }, 5000);
  });
  setInterval(tick, 50);

  // ---- Option (⌥) + hover shows the real media under the pointer ----
  // Rules are found by their :not(#__privacy-reveal) marker, since indexes move as rules are added.
  const REVEAL = [
    "img:hover:not(#__privacy-reveal){content:normal!important}",
    "video:hover:not(#__privacy-reveal){object-position:50% 50%!important;background-image:none!important}",
  ];
  let revealed = false;
  const reveal = (on) => {
    if (on === revealed) return;
    revealed = on;
    if (on) for (const r of REVEAL) sheet.insertRule(r, sheet.cssRules.length);
    else
      for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
        if (sheet.cssRules[i].cssText.includes("__privacy-reveal")) sheet.deleteRule(i);
      }
  };
  addEventListener("keydown", (e) => e.key === "Alt" && reveal(true), true);
  addEventListener("keyup", (e) => e.key === "Alt" && reveal(false), true);
  addEventListener("blur", () => reveal(false));
})();

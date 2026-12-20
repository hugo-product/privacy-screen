// Draws the replacement images of the privacy screen, once: 30 SVG files in ./img
// (10 portrait 2:3, 10 square, 10 landscape 16:9; half landscapes, half soft patterns).
// The relay runs this on its first start. Run it again to redraw: node make-images.mjs
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "img");
fs.mkdirSync(OUT, { recursive: true });

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const PALETTES = [
  ["#1e3a5f", "#f2a65a", "#f7d08a", "#3b6e8f", "#22476b"],
  ["#2d1b4e", "#e86f68", "#ffcf87", "#5b3a7a", "#3d2862"],
  ["#0f3d3e", "#8fd3c1", "#f1f7ed", "#2c6e63", "#1b5450"],
  ["#283c63", "#929aab", "#f2e3d5", "#5d6c8c", "#3e4f75"],
  ["#3a2e39", "#f4a259", "#f9e0ae", "#7a5c61", "#5a4450"],
  ["#14213d", "#fca311", "#e5e5e5", "#3d5a80", "#293f5e"],
  ["#264653", "#e9c46a", "#f4f1de", "#2a9d8f", "#21867a"],
  ["#432818", "#bb9457", "#ffe6a7", "#99582a", "#6f1d1b"],
];

function landscape(w, h, r, p) {
  const [deep, glow, light, hill1, hill2] = p;
  const sunX = w * (0.2 + r() * 0.6);
  const sunY = h * (0.25 + r() * 0.2);
  const ridge = (base, amp, color) => {
    let d = `M0 ${h} L0 ${base}`;
    const steps = 8;
    for (let i = 1; i <= steps; i++) d += ` L${(w * i) / steps} ${base - amp * r()}`;
    return `<path d="${d} L${w} ${h} Z" fill="${color}"/>`;
  };
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${glow}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#sky)"/>
<circle cx="${sunX}" cy="${sunY}" r="${Math.min(w, h) * 0.09}" fill="${light}" opacity="0.9"/>
${ridge(h * 0.62, h * 0.18, hill1)}
${ridge(h * 0.75, h * 0.14, hill2)}
${ridge(h * 0.88, h * 0.08, deep)}`;
}

function pattern(w, h, r, p) {
  let shapes = "";
  for (let i = 0; i < 14; i++) {
    const c = p[Math.floor(r() * p.length)];
    shapes += `<circle cx="${r() * w}" cy="${r() * h}" r="${Math.min(w, h) * (0.08 + r() * 0.3)}" fill="${c}" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
  }
  return `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[3]}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#bg)"/>${shapes}`;
}

const SIZES = { p: [800, 1200], s: [1000, 1000], l: [1600, 900] };
let n = 0;
for (const [key, [w, h]] of Object.entries(SIZES)) {
  for (let i = 0; i < 10; i++) {
    const r = rng(n * 7919 + 17);
    const p = PALETTES[(n * 3) % PALETTES.length];
    const body = i % 2 === 0 ? landscape(w, h, r, p) : pattern(w, h, r, p);
    fs.writeFileSync(
      path.join(OUT, `${key}${i}.svg`),
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>\n`,
    );
    n++;
  }
}
process.stdout.write(`${n} images in ${OUT}\n`);

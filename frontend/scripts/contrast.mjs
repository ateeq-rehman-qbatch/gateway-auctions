// WCAG AA check for every text/background token pair, read from src/app/globals.css.
import fs from "node:fs";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const block = (sel) => css.slice(css.indexOf(sel + " {"), css.indexOf("\n}", css.indexOf(sel + " {")));
function vars(sel) {
  const out = {};
  for (const m of block(sel).matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const light = vars(":root");
const dark = { ...light, ...vars(".dark") };

function resolve(v, set, depth = 0) {
  const ref = /^var\(--([\w-]+)\)$/.exec(v);
  return ref && depth < 5 ? resolve(set[ref[1]], set, depth + 1) : v;
}
function rgb(name, set) {
  const m = /^(\d+) (\d+)% (\d+)%$/.exec(resolve(set[name], set));
  if (!m) throw new Error(`cannot parse ${name}: ${set[name]}`);
  const [h, s, l] = [Number(m[1]), m[2] / 100, m[3] / 100];
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
const lum = ([r, g, b]) => [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [foreground token, background token, min ratio]
const PAIRS = [
  ["foreground", "background"], ["foreground", "card"], ["card-foreground", "card"], ["popover-foreground", "popover"],
  ["muted-foreground", "background"], ["muted-foreground", "card"], ["muted-foreground", "muted"],
  ["primary-foreground", "primary"], ["primary-strong", "background"], ["primary-strong", "card"], ["primary-strong", "primary-soft"],
  ["bid-foreground", "bid"], ["bid-foreground", "bid-hover"], ["bid-foreground", "bid-active"],
  ["success-strong", "success-soft"], ["danger-strong", "danger-soft"], ["info-strong", "info-soft"], ["warning-strong", "warning-soft"],
  ["success-foreground", "success-deep"], ["danger-foreground", "danger"],
  ["footer-foreground", "footer"],
  ["accent-foreground", "accent"], ["danger-strong", "background"], ["danger-strong", "card"],
];
let fail = 0;
for (const [name, set] of [["light", light], ["dark", dark]]) {
  for (const [fg, bg] of PAIRS) {
    if (!(fg in set) || !(bg in set)) continue;
    const r = ratio(rgb(fg, set), rgb(bg, set));
    const ok = r >= 4.5;
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(5)} ${fg} on ${bg}: ${r.toFixed(2)}`);
  }
}
console.log(fail ? `\n${fail} failing pair(s)` : "\nAll pairs meet WCAG AA (4.5:1).");
process.exit(fail ? 1 : 0);

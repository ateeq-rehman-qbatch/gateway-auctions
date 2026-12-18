// Captures the review screenshots (docs/screenshots). Needs the stack running on :3000/:8000.
// Usage: PW_CHANNEL=chrome node scripts/screenshots.mjs [filter]
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:8000";
const OUT = path.resolve(process.cwd(), "../docs/screenshots");
const PASSWORD = "Str0ng-pass-phrase!";
const filter = process.argv[2];

async function login(email) {
  const r = await fetch(`${API}/api/auth/login/`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }) });
  return r.json();
}
const seller = { email: "seller@example.com" };
const carl = { email: "carl@example.com" };
const bea = { email: "buyer@example.com" };
const sellerAuth = await login(seller.email);

const lots = await (await fetch(`${API}/api/lots/?mine=true`, { headers: { Authorization: `Bearer ${sellerAuth.access}` } })).json();
const setupLot = lots.results.find((l) => l.auction_status === null || l.auction_status === "draft");
if (!setupLot) console.warn("No lot without a live auction found: skipping auction-setup");

const PAGES = [
  { name: "home", url: "/" },
  { name: "auctions", url: "/auctions" },
  { name: "auction-live", url: "/auctions/14", as: bea },
  { name: "auction-ended", url: "/auctions/8" },
  { name: "auction-won", url: "/auctions/4", as: carl },
  { name: "login", url: "/login" },
  { name: "register", url: "/register" },
  { name: "sell-new", url: "/sell/new", as: seller },
  ...(setupLot ? [{ name: "auction-setup", url: `/sell/lots/${setupLot.id}/auction`, as: seller }] : []),
  { name: "seller-dashboard", url: "/sell", as: seller },
  { name: "my-bids", url: "/my/bids", as: carl },
  { name: "my-invoices", url: "/my/invoices", as: carl },
  { name: "404", url: "/this-page-does-not-exist" },
];
const VIEWPORTS = [{ w: 375, h: 812, tag: "375" }, { w: 1440, h: 900, tag: "1440" }];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
for (const vp of VIEWPORTS) {
  for (const theme of ["light", "dark"]) {
    for (const p of PAGES) {
      if (filter && !`${p.name}-${vp.tag}-${theme}`.includes(filter)) continue;
      // Refresh tokens rotate, so each context gets a fresh login.
      const refresh = p.as ? (await login(p.as.email)).refresh : null;
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, colorScheme: theme, reducedMotion: "reduce", deviceScaleFactor: 1 });
      await ctx.addInitScript(([t, refresh]) => {
        localStorage.setItem("ga-theme", t);
        if (refresh) localStorage.setItem("ga_refresh_token", refresh);
      }, [theme, refresh]);
      const page = await ctx.newPage();
      await page.goto(BASE + p.url, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(900);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) console.warn(`HORIZONTAL OVERFLOW ${overflow}px: ${p.name} ${vp.tag} ${theme}`);
      await page.screenshot({ path: path.join(OUT, `${p.name}-${vp.tag}-${theme}.png`), fullPage: true });
      await ctx.close();
    }
  }
}
await browser.close();
console.log("done");

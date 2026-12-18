import { expect, test, type Browser, type Page } from "@playwright/test";
import fs from "node:fs";
import zlib from "node:zlib";

const PASSWORD = "Str0ng-pass-phrase!";
const run = Date.now();

/** A valid solid-colour PNG, built in memory (no fixtures on disk). */
function png(rgb: [number, number, number], size = 400): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: size }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function register(page: Page, role: "seller" | "buyer", name: string, email: string, company?: string) {
  await page.goto("/register");
  await page.getByRole("radio", { name: role === "seller" ? /I want to sell/ : /I want to bid/ }).click();
  await page.getByLabel("Full name").fill(name);
  if (company) await page.getByLabel("Company name").fill(company);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(role === "seller" ? /\/sell\/lots/ : /\/auctions/);
}

/** datetime-local value (local time, minute precision) `minutes` from now, rounded down. */
const localInput = (page: Page, minutes: number) =>
  page.evaluate((m) => {
    const d = new Date(Date.now() + m * 60_000);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }, minutes);

/** Drives the DateTimePicker popover: open it, click the day, type the time. `value` is "YYYY-MM-DDTHH:mm". */
async function pickDateTime(page: Page, label: string, value: string) {
  const [day, time] = value.split("T");
  await page.getByLabel(label).click();
  await page.locator(`[data-day="${day}"] button`).click();
  await page.getByLabel("Time", { exact: true }).fill(time);
  await page.getByRole("button", { name: "Done" }).click();
}

async function newPage(browser: Browser) {
  const ctx = await browser.newContext();
  return { ctx, page: await ctx.newPage() };
}

test("seller lists a lot, buyer bids live, wins and downloads the invoice", async ({ browser }) => {
  const title = `E2E Turbocharger ${run}`;

  // ---- seller (browser context 1): register, create lot with 2 photos, publish a short auction ----
  const seller = await newPage(browser);
  await register(seller.page, "seller", "Sally Seller", `e2e-seller-${run}@example.com`, "E2E Parts Ltd");

  await seller.page.goto("/sell/new");
  await seller.page.getByLabel("Title").fill(title);
  await seller.page.getByLabel("Description").fill("End-to-end test lot, reconditioned.");
  await seller.page.getByLabel("Choose photos").setInputFiles([
    { name: "front.png", mimeType: "image/png", buffer: png([200, 60, 60]) },
    { name: "back.png", mimeType: "image/png", buffer: png([60, 60, 200]) },
  ]);
  await seller.page.getByRole("button", { name: "Create lot" }).click();
  await expect(seller.page).toHaveURL(/\/sell\/lots\/\d+\/auction/);

  await seller.page.getByLabel("Starting price").fill("100");
  await seller.page.getByLabel("Bid increment").fill("5");
  await seller.page.getByLabel("Start now").check();
  await seller.page.getByLabel("Custom").check();
  await pickDateTime(seller.page, "End date and time", await localInput(seller.page, 3));
  await seller.page.getByRole("button", { name: "Publish auction" }).click();
  await expect(seller.page).toHaveURL(/\/sell\/lots$/);

  // ---- buyer (browser context 2): register, find the auction ----
  const buyer = await newPage(browser);
  await register(buyer.page, "buyer", "Bob Buyer", `e2e-buyer-${run}@example.com`);
  await buyer.page.getByRole("searchbox", { name: "Search auctions" }).fill(title);
  await buyer.page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(buyer.page).toHaveURL(/\/auctions\/\d+$/);
  const auctionUrl = buyer.page.url();

  // the seller watches the same auction page in their own context
  await seller.page.goto(auctionUrl);
  await expect(seller.page.getByText("This is your lot")).toBeVisible();

  // ---- buyer bids; the seller's open page updates live (WebSocket) without a reload ----
  await buyer.page.getByLabel("Your bid").fill("120");
  await buyer.page.getByRole("button", { name: "Place bid" }).click();
  await buyer.page.getByRole("button", { name: "Confirm bid" }).click();
  await expect(buyer.page.getByText("You are the highest bidder")).toBeVisible();
  await expect(seller.page.getByRole("list", { name: "Bid history" }).getByText("£120.00")).toBeVisible({ timeout: 10_000 });
  await expect(seller.page.getByLabel("Auction summary").or(seller.page.getByLabel("Bidding")).getByText("£120.00").first()).toBeVisible();

  // ---- wait for the auction to end (a late bid extends it by 2 minutes) ----
  const banner = buyer.page.getByRole("status").filter({ hasText: "You won!" });
  await expect(banner).toBeVisible({ timeout: 7 * 60_000 });

  // 120 hammer + 10% premium = 132 net + 20% VAT = 158.40
  const download = buyer.page.waitForEvent("download", { timeout: 60_000 });
  await banner.getByRole("button", { name: /Download invoice/ }).click(); // appears once "Preparing your invoice..." finishes
  await expect(banner).toContainText("£158.40");
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^GA-\d{4}-\d{6}\.pdf$/);
  const path = await file.path();
  expect(fs.readFileSync(path!).subarray(0, 4).toString()).toBe("%PDF");

  // the same invoice is in the buyer's list and the seller's sales
  await buyer.page.goto("/my/invoices");
  await expect(buyer.page.getByRole("row", { name: new RegExp(title) })).toContainText("£158.40");
  await seller.page.goto("/sell/sales");
  await expect(seller.page.getByRole("row", { name: new RegExp(title) })).toContainText("£120.00");

  await seller.ctx.close();
  await buyer.ctx.close();
});

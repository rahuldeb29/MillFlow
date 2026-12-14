import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.ERP_URL || "http://localhost:3100";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 930 } });
page.setDefaultTimeout(60000);
const errors = [];
page.on("pageerror", (e) => {
  console.log("Error", e.message);
  errors.push(e.message);
});
page.on("response", async (r) => {
  if (r.status() >= 400 && r.url().includes("/api"))
    console.log(r.status(), (await r.text()).slice(0, 250));
});
const shot = async (name) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: "output/" + name + ".png" });
};
const click = (name, scope = page) =>
  scope.getByRole("button", { name, exact: true }).first().click();
try {
  await mkdir("output", { recursive: true });
  await page.goto(base, { timeout: 180000 });
  await page.locator(".frame").waitFor();
  await shot("landing");
  await click("Launch Interactive ERP Demo");
  await page.locator("main .flags").waitFor();
  await page.mouse.move(1, 1);
  await shot("dashboard");
  console.log("ERP loaded");
  await click("Explore Interactive Demo");
  await click("Save procurement");
  await click("Review deductions");
  await click("Approve lot");
  await click("Complete batch");
  await click("Movement ledger");
  await click("Next");
  const phone = page.frameLocator("iframe");
  await click("Sign in to demo", phone);
  await click("Add", phone);
  await click("Cart (1)", phone);
  await phone.getByRole("button", { name: /Confirm order/ }).click();
  await phone.getByText(/Order SO-.* confirmed/).waitFor();
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("mobile");
  await page.waitForTimeout(900);
  await click("Next");
  await page.getByText("Mobile", { exact: true }).first().waitFor();
  await click("Next");
  await click("Generate invoice", page.getByRole("dialog"));
  await page.getByText("Download XML").waitFor();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    click("Download XML"),
  ]);
  assert.match(file.suggestedFilename(), /^Sales-INV/);
  await click("Next");
  await click("Confirm dispatch");
  await page.getByText("Delivery log").waitFor();
  await click("Next");
  await click("Run Concurrent Order Test");
  await page.getByText(/No overselling/).waitFor();
  await page.locator(".toast").waitFor({state:"hidden"});
  await shot("race");
  console.log("Tour completed");
  await click("Finish");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("narrow");
  await page.goto(base + "/mobile");
  await click("Sign in to demo");
  await shot("portal");
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("issue");
  console.error((await page.locator("body").innerText()).slice(-900));
  throw e;
} finally {
  await browser.close();
}

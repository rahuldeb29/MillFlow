import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.ERP_URL || "http://127.0.0.1:3100";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const second = await browser.newContext();
  const snapshot = async (ctx) => (await ctx.request.get(base + "/api")).json();
  const other = await snapshot(second);
  await page.goto(base + "/parties");
  await page.getByText("Sri Balaji Foods", { exact: true }).first().click();
  await page.getByRole("button", { name: "Record Payment" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByText("Party ledger", { exact: true }).waitFor();
  await page.getByLabel("Close", { exact: true }).click();
  const current = await snapshot(page.context());
  const buyer = (d) => d.parties.find((x) => x.name === "Sri Balaji Foods");
  assert.equal(buyer(current).balance, buyer(other).balance - 1000);
  const role = page.getByLabel("Demo role");
  await role.selectOption("Buyer");
  await page.getByText("Sign in to demo", { exact: true }).waitFor();
  const own = await snapshot(page.context());
  assert.equal(own.parties.length, 1);
  assert.ok(own.docs.every((x) => x.partyId === buyer(current).id));
  const forbidden = await page.request.post(base + "/api", {
    data: {
      action: "reset",
      input: { confirm: true },
      key: crypto.randomUUID(),
    },
  });
  assert.equal(forbidden.status(), 409);
  await role.selectOption("Admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("button", { name: "Reset Demo Data", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByText("Explore Interactive Demo").waitFor();
  const after = await snapshot(page.context());
  assert.notEqual(buyer(after).id, buyer(current).id);
  assert.equal(buyer(after).balance, buyer(other).balance);
  assert.deepEqual(buyer(await snapshot(second)), buyer(other));
  assert.deepEqual(errors, []);
  console.log(
    "Payment, role switch, protected reset and second visitor isolation passed",
  );
} finally {
  await browser.close();
}

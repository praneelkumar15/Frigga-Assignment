import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { MongoClient, ObjectId } from "mongodb";
import { once } from "node:events";
import { createApp } from "../server/app.js";

const client = new MongoClient(
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
  { serverSelectionTimeoutMS: 4000 },
);
const collection = client
  .db("applyline_tests")
  .collection("browser_" + new ObjectId());
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
});
const server = createApp(collection).listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage({
    viewport: { width: 1360, height: 1000 },
    timezoneId: "UTC",
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => console.error(e));
  await page.goto(url);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Add application");
  await page.locator("[name=company]").fill("Demo");
  await page.locator("[name=role]").fill("Engineer");
  await page.locator("dialog .primary").click();
  await click("Edit Demo Engineer");
  await page.locator("[name=stage]").selectOption("Interview");
  await click("Save changes");
  await page
    .getByText("Interview", { exact: true })
    .and(page.locator(".badge"))
    .waitFor();
  await page.reload();
  await page.locator(".badge").waitFor();
  assert.equal(await page.locator(".badge").innerText(), "Interview");
  await page.getByRole("searchbox").fill("missing");
  await click("Clear filters");
  await click("Edit Demo Engineer");
  await click("Delete");
  await click("Confirm delete");
  await page.getByText(/Add your first/).waitFor();
  assert.equal(await collection.countDocuments(), 0);
  const samples = [
    ["Linear", "Frontend Engineer", "Remote", "Interview", 0],
    ["Razorpay", "Software Developer Intern", "Bengaluru", "Applied", 2],
    ["Notion", "Product Engineer", "Remote", "Saved", 4],
    ["Figma", "Design Engineer", "Mumbai", "Offer", null],
    ["Stripe", "Backend Engineer", "Hyderabad", "Applied", -1],
    ["Canva", "Full Stack Developer", "Remote", "Closed", null],
  ];
  for (const [company, role, location, stage, days] of samples.reverse()) {
    const followUp =
      days === null
        ? ""
        : new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const result = await page.request.post(url + "/api/applications", {
      data: { company, role, location, stage, followUp },
    });
    assert.equal(result.status(), 201);
  }
  await page.reload();
  await page.locator("tbody").waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const [name, width] of [
    ["desktop", 1360],
    ["mobile", 390],
  ]) {
    await page.setViewportSize({ width, height: 960 });
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    if (process.argv.includes("--screenshots"))
      await page.screenshot({ path: "docs/" + name + ".png", fullPage: true });
  }
  await page.getByLabel("Filter stage").selectOption("Due");
  assert.equal(await page.locator("tbody tr").count(), 2);
  await page.getByLabel("Sort applications").selectOption("Follow-up date");
  assert.equal(await page.locator("td b").first().innerText(), "Stripe");
  console.log("Browser workflows passed");
} finally {
  server.close();
  await browser.close();
  await collection.drop();
  await client.close();
}

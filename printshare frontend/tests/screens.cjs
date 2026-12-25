const path = require("node:path");
const fs = require("node:fs");
const output = process.env.PRINTSHARE_DISPOSABLE === "1" && process.env.PRINTSHARE_SCREENSHOTS;
async function shot(page, name, mask = []) {
  if (!output) return;
  fs.mkdirSync(output, { recursive: true });
  await page.locator("h1").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const [size, width, height] of [
    ["desktop", 1440, 980],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) throw Error(name + " overflow " + overflow);
    await page.screenshot({
      fullPage: true,
      path: path.join(output, name + "-" + size + ".png"),
      animations: "disabled",
      mask: mask.map((s) => page.locator(s)),
      maskColor: "#cbd9dc",
    });
  }
  await page.setViewportSize({ width: 1440, height: 980 });
  console.log("Captured " + name);
}
async function visit(page, url, name) {
  if (!output) return;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator("h1").first().waitFor();
  await page.getByText("Loading…", { exact: true }).first().waitFor({ state: "hidden" });
  if (await page.locator("main [role=alert]").count()) throw Error("Unexpected alert on " + name);
  await shot(page, name);
}
module.exports = { visit, shot };

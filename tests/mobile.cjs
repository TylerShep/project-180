let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = require("/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
}
const { chromium, webkit, devices } = playwright;
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const base = process.env.TEST_URL || "http://127.0.0.1:4173/project-180/";
  let launch = { headless: true };
  if (process.env.CHROMIUM_PATH)
    launch.executablePath = process.env.CHROMIUM_PATH;
  if (process.env.SPARTICUZ) {
    const c = (await import(process.env.SPARTICUZ + "/build/index.js")).default;
    launch = {
      ...launch,
      executablePath: await c.executablePath(),
      args: c.args,
    };
  }
  const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
  const browser = await engine.launch(launch);
  fs.mkdirSync("test-results", { recursive: true });
  const errors = [];
  try {
    for (const width of [320, 375, 390, 430, 844, 1280]) {
      const context = await browser.newContext({
        ...devices["iPhone 13"],
        viewport: { width, height: 844 },
        deviceScaleFactor: 1,
        timezoneId: "America/Denver",
        colorScheme: "dark",
      });
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base);
      await page.locator("h1").waitFor();
      for (const route of ["overview", "daily", "review", "settings"]) {
        await page.locator(`nav a[href="#${route}"]`).click();
        await page.waitForFunction(
          (route) =>
            document
              .querySelector("nav [aria-current]")
              ?.getAttribute("href") ===
            "#" + route,
          route,
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.equal(overflow, false, `Overflow: ${width} ${route}`);
        assert.equal(
          await page.locator('nav [aria-current="page"]').count(),
          1,
        );
      }
      if (width === 390) {
        await page.locator('nav a[href="#overview"]').click();
        await page.waitForFunction(() =>
          document
            .querySelector("h1")
            ?.textContent.includes("A little progress"),
        );
        await page.screenshot({
          path: "test-results/overview-mobile.png",
          fullPage: true,
        });
        assert.ok(await page.locator(".backup-reminder").count());
        await page.locator('nav a[href="#daily"]').click();
        await page
          .getByRole("button", { name: "+ Add food", exact: true })
          .click();
        await page.getByLabel("Meal or snack").fill("Greek yogurt");
        await page.getByLabel("Calories eaten").fill("180");
        await page.getByLabel("Save as a favorite").check();
        await page
          .getByRole("button", { name: "Add food", exact: true })
          .click();
        await page.locator("#logdate").evaluate((el) => {
          el.value = "2026-12-09";
          el.dispatchEvent(new Event("change", { bubbles: true }));
        });
        await page
          .getByRole("button", { name: "+ Add food", exact: true })
          .click();
        await page.getByLabel("Meal or snack").fill("Yesterday oatmeal");
        await page.getByLabel("Calories eaten").fill("250");
        await page.getByRole("button", { name: "Add food", exact: true }).click();
        await page.locator("#logdate").evaluate((el) => {
          el.value = "2026-12-10";
          el.dispatchEvent(new Event("change", { bubbles: true }));
        });
        assert.equal(await page.getByRole("button", { name: "Copy yesterday" }).count(), 1);
        page.once("dialog", (d) => d.accept());
        await page.getByRole("button", { name: "Copy yesterday" }).click();
        await page.locator('[data-action="usemeal"]').click();
        assert.equal(await page.locator(".entry").count(), 4);
        await page
          .getByRole("button", { name: "+ Workout", exact: true })
          .click();
        await page.getByLabel("Workout name").fill("Evening walk");
        await page.getByLabel("Estimated calories burned").fill("300");
        await page
          .getByRole("button", { name: "Add workout", exact: true })
          .click();
        assert.equal(await page.locator(".entry").count(), 5);
        await page.locator('[data-action="editentry"]').first().click();
        await page.getByLabel("Calories eaten").fill("200");
        await page
          .getByRole("button", { name: "Save changes", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Mark food log complete", exact: true })
          .click();
        assert.ok(
          (await page.locator(".callout").innerText()).includes(
            "Estimated daily deficit",
          ),
        );
        await page.locator('[data-action="usemeal"]').click();
        assert.ok(
          (await page.locator(".complete").innerText()).includes(
            "Mark food log complete",
          ),
        );
        await page.locator('[data-action="editentry"]').last().click();
        page.once("dialog", (d) => d.accept());
        await page
          .getByRole("button", { name: "Delete entry", exact: true })
          .click();
        assert.equal(await page.locator(".entry").count(), 4);
        await page.reload();
        assert.equal(await page.locator(".entry").count(), 4);
        await page.locator('nav a[href="#review"]').click();
        await page.getByRole("button", { name: "+ Weekly weigh-in" }).click();
        await page.getByLabel("Weight · lb", { exact: true }).fill("219");
        await page.getByLabel("Your reflection").fill("Feeling good.");
        await page.getByRole("button", { name: "Save weigh-in" }).click();
        assert.ok(
          (await page.locator("main").innerText()).includes("Feeling good."),
        );
        await page.locator('nav a[href="#settings"]').click();
        await page.getByLabel("Color theme").selectOption("dark");
        await page.getByRole("button", { name: "Save preferences" }).click();
        assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
        assert.notEqual(
          await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor),
          "rgb(244, 245, 239)",
        );
        await page.getByLabel("Everyday activity").selectOption("1.375");
        await page.getByRole("button", { name: "Save preferences" }).click();
        await page.reload();
        assert.equal(
          await page.getByLabel("Everyday activity").inputValue(),
          "1.375",
        );
        assert.equal(await page.getByLabel("Color theme").inputValue(), "dark");
        const downloaded = page.waitForEvent("download");
        await page.getByRole("button", { name: "Export backup" }).click();
        const download = await downloaded;
        await download.saveAs("test-results/backup.json");
        const backup = JSON.parse(
          fs.readFileSync("test-results/backup.json", "utf8"),
        );
        assert.equal(backup.entries.length, 4);
        assert.equal(await page.locator(".backup-reminder").count(), 0);
        await page
          .locator("#importfile")
          .setInputFiles({
            name: "bad.json",
            mimeType: "application/json",
            buffer: Buffer.from('{"version":0}'),
          });
        await page.waitForFunction(() =>
          document
            .querySelector("#toast")
            .textContent.includes("Could not restore"),
        );
        assert.ok(
          (await page.locator("#toast").innerText()).includes(
            "Could not restore",
          ),
        );
        await page
          .locator("#importfile")
          .setInputFiles("test-results/backup.json");
        await page.getByRole("heading", { name: "Review backup" }).waitFor();
        assert.match(await page.locator(".import-summary").innerText(), /4 food entries/);
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
        assert.equal(await page.locator(".entry").count(), 4);
        await page.locator("#importfile").setInputFiles("test-results/backup.json");
        const preRestore = page.waitForEvent("download");
        page.once("dialog", (d) => d.accept());
        await page.getByRole("button", { name: "Continue with restore" }).click();
        const preRestoreFile = await preRestore;
        assert.match(preRestoreFile.suggestedFilename(), /before-restore/);
        await page.waitForFunction(
          () =>
            document.querySelector("#toast").textContent === "Backup restored",
        );
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload();
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        if (process.env.ENGINE !== "webkit") {
          await context.setOffline(true);
          await page.reload();
          await page.locator('nav a[href="#daily"]').click();
          await page.locator(".entry").first().waitFor();
          assert.equal(await page.locator(".entry").count(), 4);
          await page
            .getByRole("button", { name: "+ Add food", exact: true })
            .click();
          await page.getByLabel("Meal or snack").fill("Offline snack");
          await page.getByLabel("Calories eaten").fill("100");
          await page
            .getByRole("button", { name: "Add food", exact: true })
            .click();
          await page.reload();
          assert.equal(await page.locator(".entry").count(), 5);
          await page.screenshot({
            path: "test-results/daily-mobile.png",
            fullPage: true,
          });
          await context.setOffline(false);
        } else {
          console.log(
            "NOT VERIFIED: WebKit offline reload; Linux automation returns internal navigation error. Chromium offline reload and logging covered separately.",
          );
        }
        // Corrupt saved state is retained, with recovery UI instead of silent reset.
        await page.evaluate(() =>
          localStorage.setItem("project180.v1", '{"broken":true}'),
        );
        await page.reload();
        assert.ok(
          (await page.locator("h1").innerText()).includes("needs attention"),
        );
        assert.equal(
          await page.evaluate(() => localStorage.getItem("project180.v1")),
          '{"broken":true}',
        );
      }
      await context.close();
      console.log(
        `PASS ${width}px: navigation, layout${width === 390 ? ", logging, edit/delete, favorites, completion, weigh-in, settings, backup/restore, corrupt-data recovery" : ""}`,
      );
    }
    assert.deepEqual(errors, []);
    console.log("PASS zero uncaught browser errors");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

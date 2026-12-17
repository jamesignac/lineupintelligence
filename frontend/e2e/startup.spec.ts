import { expect, test } from "@playwright/test";

const running = {
  state: "running",
  season: "2026-27",
  season_type: "Regular Season",
  through: "2026-12-07",
  done: 19,
  total: 52,
};

test("startup shows real progress and opens the requested view after import", async ({
  page,
}) => {
  let finished = false;
  await page.route("**/api/startup", (route) =>
    route.fulfill({ json: finished ? { state: "ready" } : running }),
  );
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto("/?view=team&season=2024-25");
  await expect(page.getByRole("status")).toContainText(
    "19 of 52 games checked",
  );
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "19");
  await expect(page.locator(".workspace")).toHaveCount(0);
  await page.screenshot({
    path: "../artifacts/startup.png",
    animations: "disabled",
  });
  finished = true;
  await expect(
    page.getByRole("heading", { name: "Team games", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Season", exact: true }),
  ).toHaveText("2024-25");
});

test("saved data stays usable and automatically refreshes in place", async ({
  page,
}) => {
  let finished = false;
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/meta")) requests++;
  });
  await page.route("**/api/startup", (route) =>
    route.fulfill({
      json: finished ? { state: "ready" } : { ...running, total: 0, done: 0 },
    }),
  );
  await page.setViewportSize({ width: 375, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?season=2024-25&period=2");
  await expect(page.locator(".startup-ball")).toHaveCSS(
    "animation-name",
    "none",
  );
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.screenshot({ path: "../artifacts/startup-mobile.png" });
  await page.getByRole("button", { name: "Open saved data" }).click();
  await expect(page.locator(".startup-note")).toContainText("Checking");
  await page.getByRole("combobox", { name: "Game period" }).click();
  await page.getByRole("option", { name: "Quarter 4" }).click();
  await expect.poll(() => requests).toBe(1);
  finished = true;
  await expect(page.locator(".startup-note")).toHaveCount(0);
  await expect.poll(() => requests).toBe(2);
  await expect(page.getByLabel("Game period")).toHaveText("Quarter 4");
});

test("a failed check leaves the workspace accessible", async ({ page }) => {
  await page.route("**/api/startup", (route) => route.abort());
  await page.goto("/?season=2024-25");
  await expect(page.locator(".startup-note")).toContainText(
    "may be out of date",
  );
  await expect(
    page.getByRole("combobox", { name: "Season", exact: true }),
  ).toHaveText("2024-25");
});

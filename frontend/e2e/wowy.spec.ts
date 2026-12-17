import { expect, test } from "@playwright/test";

const pair = "1628973,1626157";
const knicks = `season=2026-27&team=1610612752&players=${pair}`;

test("the player and With/Without switch lift as a single card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?" + knicks);
  const card = page.locator(".selected-chip").first();
  const profile = card.locator(".wowy-player button").first();
  const toggle = card.getByRole("radiogroup");
  for (const target of [profile, toggle]) {
    await page.mouse.move(0, 0);
    await expect(card).toHaveCSS("transform", "none");
    await target.hover();
    await expect(card).not.toHaveCSS("transform", "none");
    await expect(profile).toHaveCSS("transform", "none");
    await expect(toggle).toHaveCSS("transform", "none");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(card).toHaveCSS("transform", "none");
});

test("WOWY covers all four Knicks combinations and remembers individual settings", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/?" + knicks);
  const brunson = page.getByRole("radiogroup", { name: "Jalen Brunson" });
  const towns = page.getByRole("radiogroup", { name: "Karl-Anthony Towns" });
  const shooters = page.locator(".shot-panel .shooter-card");
  const stats = page.locator(".unit-sample");
  const total = await (
    await request.get("/api/team-analysis?season=2026-27&team_id=1610612752")
  ).json();
  const samples: number[] = [];
  async function sample() {
    await expect(page.locator(".metrics-strip")).toBeVisible({
      timeout: 15000,
    });
    await expect(stats).toContainText("MIN");
    samples.push(parseFloat((await stats.innerText()).replaceAll(",", "")));
  }
  await sample();
  await expect(shooters).toHaveCount(2);
  await towns.getByRole("radio", { name: "Without" }).check();
  await expect(page).toHaveURL(/without=1626157/);
  await expect(page.locator(".scope-bar")).not.toContainText("WOWY");
  await sample();
  await expect(shooters).toHaveCount(1);
  await expect(shooters).toHaveText("Jalen Brunson");
  await expect(page.locator(".related")).not.toContainText("Towns");
  await page.screenshot({ path: "../artifacts/wowy.png" });
  await page.reload();
  await expect(towns.getByRole("radio", { name: "Without" })).toBeChecked();
  await expect(
    brunson.getByRole("radio", { name: "With", exact: true }),
  ).toBeChecked();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(stats).toBeVisible();
  await page
    .locator(".analysis-heading")
    .screenshot({ path: "../artifacts/wowy-mobile.png" });
  await brunson.getByRole("radio", { name: "Without" }).check();
  await sample();
  await expect(shooters.filter({ hasText: /Brunson|Towns/ })).toHaveCount(0);
  await expect(shooters.first()).toBeVisible();
  await expect(towns.getByRole("radio", { name: "Without" })).toBeChecked();
  await towns.getByRole("radio", { name: "With", exact: true }).check();
  await sample();
  await expect(shooters).toHaveText("Karl-Anthony Towns");
  expect(
    Math.abs(samples.reduce((a, b) => a + b, 0) - total.metrics.minutes),
  ).toBeLessThan(0.25);
  await brunson.getByRole("radio", { name: "With", exact: true }).check();
  await expect(page).not.toHaveURL(/without=/);
  await expect(shooters).toHaveCount(2);
  for (const width of [360, 640, 700, 951, 1101, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await brunson.getByRole("radio", { name: "Without" }).check();
  await towns.getByRole("radio", { name: "Without" }).check();
  await expect(
    page.locator(".selected-chip input[value=without]:checked"),
  ).toHaveCount(2);
  await page.getByRole("button", { name: "Remove Jalen Brunson" }).click();
  await expect(page).toHaveURL(/without=1626157(&|$)/);
  await page.getByRole("checkbox", { name: "Select Jalen Brunson" }).check();
  await expect(
    brunson.getByRole("radio", { name: "With", exact: true }),
  ).toBeChecked();
});

test("comparison cards can use opposite settings for the same two players", async ({
  page,
}) => {
  await page.goto(
    `/?view=compare&${knicks}&right_team=1610612752&right_players=${pair}`,
  );
  const sides = page.locator(".compare-builder");
  await sides
    .first()
    .getByRole("radiogroup", { name: "Karl-Anthony Towns" })
    .getByRole("radio", { name: "Without" })
    .check();
  await sides
    .last()
    .getByRole("radiogroup", { name: "Jalen Brunson" })
    .getByRole("radio", { name: "Without" })
    .check();
  await expect(page.locator(".scope-bar")).not.toContainText("WOWY");
  await expect(page).toHaveURL(/right_without=1628973/);
  await page.reload();
  const charts = page.locator(".compare-charts .shot-panel");
  await expect(charts.first().locator(".shooter-card")).toHaveText(
    "Jalen Brunson",
  );
  await expect(charts.last().locator(".shooter-card")).toHaveText(
    "Karl-Anthony Towns",
  );
  await expect(page.locator(".compare-table tbody tr")).toHaveCount(13);
});

import { test, expect } from "@playwright/test";

test("default view selects the latest imported season and a valid unit", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/meta");
  const meta = await response.json();
  const latest = meta.seasons
    .map((s: { season: string }) => s.season)
    .sort()
    .reverse()[0];
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(
    page.getByRole("combobox", { name: "Season", exact: true }),
  ).toHaveValue(latest);
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".selected-chip")).toHaveCount(3);
  await page.screenshot({ path: "../artifacts/current.png", fullPage: true });
});

test("available seasons, coverage details and all-observed viewer are exposed", async ({
  page,
}) => {
  await page.goto("/?season=2025-26&view=viewer");
  await expect(
    page.getByRole("combobox", { name: "Season", exact: true }),
  ).toHaveValue("2025-26");
  await expect(
    page.getByRole("combobox", { name: "Minimum possessions", exact: true }),
  ).toHaveValue("0");
  await expect(page.locator(".lineup-table tbody tr").first()).toBeVisible();
  await expect(page.locator(".table-context")).toContainText("observed units");
  await page
    .getByRole("button", { name: "Data & methodology", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Game and shot coverage", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".coverage-table")).toContainText("2025-26");
  await expect(page.locator(".coverage-table")).toContainText("1,230");
});

test("shot chart discloses clipped attempts and can display long-range shots", async ({
  page,
}) => {
  await page.route("**/api/analyze?**", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const common = {
      game_id: "chart-fixture",
      player_id: 1628369,
      period: 1,
      made: false,
      value: 3,
      description: "Chart coverage test fixture",
    };
    data.shooting = {
      shots: [
        { ...common, id: "near", x: 10, y: 50 },
        { ...common, id: "far", x: 0, y: 650 },
        { ...common, id: "unknown", x: null, y: null },
      ],
      attempts: 3,
      made: 0,
      located_attempts: 2,
      missing_locations: 1,
      beyond_half_court: 1,
      zones: [],
    };
    await route.fulfill({ response, json: data });
  });
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759,1628401",
  );
  const chart = page.locator(".analysis-panel .shot-panel");
  await expect(chart.locator(".shot-points circle")).toHaveCount(1);
  await expect(chart).toContainText("1 of 2 located attempts in view");
  await expect(chart).toContainText("1 attempts have no location");
  await chart.getByRole("button", { name: /Show full court/ }).click();
  await expect(chart.locator(".shot-points circle")).toHaveCount(2);
  await expect(chart).toContainText("2 of 2 located attempts in view");
  await expect(chart.getByRole("img")).toHaveAttribute(
    "aria-label",
    /NBA full court/,
  );
});

test("experimenter, player card, period filters and shareable selection", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759,1628401",
  );
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".metrics-strip")).toContainText("+");
  await expect(page.locator(".selected-chip")).toHaveCount(3);
  await page.screenshot({ path: "../artifacts/desktop.png", fullPage: true });
  await page
    .getByRole("button", {
      name: "Open player card for Jayson Tatum",
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Jayson Tatum", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Player shot chart", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close player card" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Game period").selectOption("4");
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/period=4/);
  await page.reload();
  await expect(page.getByLabel("Game period")).toHaveValue("4");
  await expect(page.locator(".selected-chip")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("viewer sorts, filters, paginates and opens a lineup", async ({
  page,
}) => {
  await page.goto("/?season=2024-25&view=viewer");
  await expect(page.locator(".lineup-table tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: "Net rating", exact: true }).click();
  await expect(page.locator(".lineup-table tbody tr").first()).toBeVisible();
  const first = await page
    .locator(".lineup-table tbody tr")
    .first()
    .locator("td")
    .nth(5)
    .innerText();
  expect(Number(first)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.locator(".pagination")).toContainText("21\u201340");
  await page.getByLabel("Search lineup players").fill("Tatum");
  await expect(page.locator(".lineup-table tbody tr").first()).toContainText(
    "Tatum",
  );
  await page.reload();
  await expect(page.getByLabel("Search lineup players")).toHaveValue("Tatum");
  await expect(page.locator(".lineup-table tbody tr").first()).toContainText(
    "Tatum",
  );
  await page
    .getByRole("button", { name: "Explore unit", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Lineup experimenter", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".selected-chip")).toHaveCount(5);
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible();
});

test("compare actual units and inspect mobile layout", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "/?season=2024-25&view=compare&team=1610612738&players=1628369,1627759,1628401&right_team=1610612752&right_players=1628973,1626157,1628969",
  );
  await expect(
    page.getByRole("heading", { name: "Head to head", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".compare-table tbody tr")).toHaveCount(10);
  await page.screenshot({ path: "../artifacts/compare.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759,1628401",
  );
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "../artifacts/mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page
    .getByRole("button", { name: "Lineup viewer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "The lineup index", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

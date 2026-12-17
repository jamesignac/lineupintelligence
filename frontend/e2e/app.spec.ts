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
  ).toHaveText(latest);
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
  ).toHaveText("2025-26");
  await expect(
    page.getByRole("combobox", { name: "Minimum possessions", exact: true }),
  ).toHaveText("All observed");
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
  await expect(chart.locator(".shot-points path")).toHaveCount(1);
  await expect(chart).toContainText("1 of 2 located attempts in view");
  await expect(chart).toContainText("1 attempts have no location");
  await chart.getByRole("button", { name: /Show full court/ }).click();
  await expect(chart.locator(".shot-points path")).toHaveCount(2);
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
  await page.getByRole("combobox", { name: "Game period" }).click();
  await page.getByRole("option", { name: "Quarter 4" }).click();
  await expect(
    page.getByRole("heading", { name: "Shot distribution", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/period=4/);
  await page.reload();
  await expect(page.getByLabel("Game period")).toHaveText("Quarter 4");
  await expect(page.locator(".selected-chip")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("roster cards open profiles and only the right checkbox changes the lineup", async ({
  page,
}) => {
  await page.goto(
    "/?season=2024-25&team=1610612738&players=1628369,1627759,1628401",
  );
  const roster = page.locator(".roster-list");
  const selected = roster.getByRole("checkbox", { checked: true });
  await expect(selected).toHaveCount(3);
  const tatum = roster.getByRole("checkbox", { name: "Select Jayson Tatum" });
  await tatum.uncheck();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".selected-chip")).toHaveCount(2);
  await tatum.press("Space");
  await expect(tatum).toBeChecked();
  const available = roster.getByRole("checkbox", { checked: false });
  await available.first().check();
  await available.first().check();
  await expect(selected).toHaveCount(5);
  await expect(available.first()).toBeDisabled();

  const next = roster
    .locator(".roster-row")
    .filter({ has: page.locator(":disabled") })
    .first();
  await next.locator(".player-avatar").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close player card" }).click();
  await expect(selected).toHaveCount(5);
  await expect(page.locator(".selected-chip")).toHaveCount(5);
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
    .nth(2)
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
  await expect(page.locator(".compare-table tbody tr")).toHaveCount(13);
  await expect(page.locator(".compare-table tbody tr").first()).toContainText(
    "Net rating",
  );
  await expect(page.locator(".compare-table")).toContainText("DRB%");
  await expect(page.locator(".compare-table")).toContainText("Pace");
  await page
    .locator(".compare-profile-links")
    .last()
    .getByRole("button")
    .first()
    .click();
  await expect(page.locator(".avatar-profile img")).toHaveAttribute(
    "src",
    "/api/players/1628973/photo/2024-25/1610612752?v=archive-1",
  );
  await page
    .getByRole("button", { name: "Close player card", exact: true })
    .click();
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

test("six default factors and NBA photos are available in analysis and profiles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759,1628401",
  );
  const factors = page.getByLabel("Six lineup factors");
  await expect(factors.locator(":scope > .metric")).toHaveCount(6);
  for (const label of [
    "Net rating",
    "eFG%",
    "TOV%",
    "Rebounding",
    "ORB%",
    "DRB%",
    "Free throw rate",
    "Pace & possession volume",
  ]) {
    await expect(factors).toContainText(label);
  }
  await expect(factors).toContainText("off. /");
  await page
    .getByText("Offensive & defensive ratings", { exact: true })
    .click();
  await expect(page.locator(".additional-metrics")).toContainText(
    "Off. rating",
  );
  const photo = page.locator(
    '.roster-row img[src$="/1628369/photo/2024-25/1610612738?v=archive-1"]',
  );
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1040);
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalHeight))
    .toBe(760);
  await page
    .getByRole("button", {
      name: "Open player card for Jayson Tatum",
      exact: true,
    })
    .click();
  await expect(page.locator(".avatar-profile img")).toBeVisible();
  await page.screenshot({ path: "../artifacts/profile-photos.png" });
});

test("unavailable player photos fall back to initials without breaking selection", async ({
  page,
}) => {
  await page.route("**/api/players/*/photo**", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759,1628401",
  );
  const row = page.locator(".roster-row").filter({
    has: page.getByRole("button", {
      name: "Open player card for Jayson Tatum",
      exact: true,
    }),
  });
  await expect(row.locator(".player-avatar")).toHaveText("JT");
  await expect(row.locator("img")).toHaveCount(0);
  await row
    .getByRole("button", {
      name: "Open player card for Jayson Tatum",
      exact: true,
    })
    .click();
  await expect(page.locator(".avatar-profile")).toHaveText("JT");
  await expect(
    page.getByRole("heading", { name: "Player shot chart", exact: true }),
  ).toBeVisible();
});

test("five completed seasons expose real lineups, rebound rates and shot charts", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/meta");
  const meta = await response.json();
  const currentYear = Number(
    meta.seasons
      .map((row: { season: string }) => row.season)
      .sort()
      .at(-1)
      .slice(0, 4),
  );
  for (let year = currentYear - 5; year < currentYear; year++) {
    const season = `${year}-${String(year + 1).slice(-2)}`;
    const coverage = meta.seasons.find(
      (row: { season: string; season_type: string }) =>
        row.season === season && row.season_type === "Regular Season",
    );
    expect(coverage.games).toBeGreaterThan(1200);
    expect(coverage.located_shots).toBeGreaterThan(200000);
    await page.goto(`/?season=${season}&view=viewer`);
    await expect(page.locator(".lineup-table tbody tr").first()).toBeVisible();
    await page
      .getByRole("button", { name: "Explore unit", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Shot distribution", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".metric-rebounds")).not.toContainText("—");
    await expect(page.locator(".metric-pace strong")).not.toContainText("—");
    expect(await page.locator(".shot-points path").count()).toBeGreaterThan(0);
  }
});

test("Austin Reaves profile renders the current high-resolution photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 810, height: 900 });
  await page.goto(
    "/?ui=photos-2&season=2025-26&team=1610612747&view=experiment",
  );
  await page
    .getByRole("button", {
      name: "Open player card for Austin Reaves",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Austin Reaves", exact: true }),
  ).toBeVisible();
  const image = page.locator(".profile-header .avatar-profile img");
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute(
    "src",
    "/api/players/1630559/photo/2025-26/1610612747?v=archive-1",
  );
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ]),
    )
    .toEqual([1040, 760]);
  await expect(page.locator(".profile-monogram")).toHaveCount(0);
  const fullSize = page.getByRole("link", {
    name: "View full-size photo of Austin Reaves",
  });
  await expect(fullSize).toBeVisible();
  const opened = page.waitForEvent("popup");
  await fullSize.click();
  const photoPage = await opened;
  await expect
    .poll(() =>
      photoPage
        .locator("img")
        .evaluate((img: HTMLImageElement) => [
          img.naturalWidth,
          img.naturalHeight,
        ]),
    )
    .toEqual([1040, 760]);
  await photoPage.close();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.screenshot({ path: "../artifacts/austin-photo-fixed.png" });
});

test("season changes retry an unavailable archived photo for the same player", async ({
  page,
}) => {
  await page.route("**/api/players/2544/photo/2024-25/1610612747**", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto("/?season=2024-25&team=1610612747&view=experiment");
  const row = page.locator(".roster-row").filter({
    has: page.getByRole("button", {
      name: "Open player card for LeBron James",
      exact: true,
    }),
  });
  await expect(row.locator(".player-avatar")).toHaveText("LJ");
  await page.getByRole("combobox", { name: "Season", exact: true }).click();
  await page.getByRole("option", { name: "2025-26" }).click();
  const image = row.locator("img");
  await expect(image).toHaveAttribute(
    "src",
    "/api/players/2544/photo/2025-26/1610612747?v=archive-1",
  );
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1040);
  await row
    .getByRole("button", {
      name: "Open player card for LeBron James",
      exact: true,
    })
    .click();
  await expect(page.locator(".avatar-profile img")).toHaveAttribute(
    "src",
    "/api/players/2544/photo/2025-26/1610612747?v=archive-1",
  );
  await page.screenshot({ path: "../artifacts/lebron-season-photo.png" });
});

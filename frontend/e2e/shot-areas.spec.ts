import { expect, test } from "@playwright/test";

test("shot area filters use the paint boundaries and the focused shooters' attempts", async ({
  page,
}) => {
  const tatum = 1628369;
  const brown = 1627759;
  await page.route("**/api/analyze?**", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const shots = [
      { player_id: tatum, value: 2, x: 0, y: 0, made: true },
      { player_id: brown, value: 2, x: -80, y: 137.5, made: false },
      { player_id: tatum, value: 2, x: 81, y: 20, made: true },
      { player_id: tatum, value: 2, x: 0, y: 138, made: true },
      { player_id: tatum, value: 2, x: null, y: null, made: false },
      { player_id: tatum, value: 3, x: 225, y: 5, made: true },
      { player_id: brown, value: 3, x: 0, y: 600, made: false },
      { player_id: brown, value: 3, x: null, y: null, made: false },
    ].map((shot, i) => ({ ...shot, id: String(i), description: "Test shot" }));
    data.shooting = {
      shots,
      shooters: { [tatum]: "Jayson Tatum", [brown]: "Jaylen Brown" },
    };
    await route.fulfill({ response, json: data });
  });
  await page.goto(
    "/?season=2024-25&view=experiment&team=1610612738&players=1628369,1627759",
  );
  const chart = page.locator(".analysis-panel .shot-panel");
  const areas = chart.getByRole("group", { name: "Shot areas" });
  const result = chart.getByRole("group", { name: "Shot result" });
  const toggle = (name: string) =>
    areas.getByRole("button", { name, exact: true }).click();
  const points = chart.locator(".shot-points > :is(path, circle)");
  const rates = chart.locator(".shot-rates > div");
  const area = rates.last();
  await expect(rates.first()).toHaveText("FG%50.0%4 / 8");
  await expect(area).toHaveText("3PT FG%33.3%1 / 3");
  await expect(points).toHaveCount(5);
  const makes = chart.locator(".shot-points path.made");
  const misses = chart.locator(".shot-points path.missed");
  await expect(makes).toHaveCount(4);
  await expect(misses).toHaveCount(1);
  const ring = await makes.first().getAttribute("d");
  const cross = await misses.first().getAttribute("d");
  expect(ring).not.toBe(cross);
  await expect(chart.locator(".chart-legend .made path")).toHaveAttribute(
    "d",
    ring!,
  );
  await expect(chart.locator(".chart-legend .missed path")).toHaveAttribute(
    "d",
    cross!,
  );
  await toggle("Paint");
  await expect(points).toHaveCount(2);
  await expect(points.last()).toHaveAttribute(
    "transform",
    /^translate\(-80 137\.5\)/,
  );
  await expect(area).toHaveText("Paint FG%50.0%1 / 2");
  await expect(
    page.locator(".split-row").filter({ hasText: "Paint" }),
  ).toContainText("1/2");
  await toggle("Midrange");
  await expect(points).toHaveCount(4);
  await expect(rates).toHaveText([
    "Overall FG%50.0%4 / 8",
    "Paint FG%50.0%1 / 2",
    "Midrange FG%100.0%2 / 2",
  ]);
  await result.getByRole("button", { name: "Missed" }).click();
  await expect(points).toHaveCount(1);
  await expect(points.first()).toHaveAttribute(
    "transform",
    /^translate\(-80 137\.5\)/,
  );
  await expect(area).toHaveText("Midrange FG%100.0%2 / 2");
  await toggle("Paint");
  await expect(points).toHaveCount(0);
  await expect(chart).toContainText("No missed shots in this selection.");
  await result.getByRole("button", { name: "All" }).click();
  await expect(points).toHaveCount(2);
  await expect(area).toHaveText("Midrange FG%100.0%2 / 2");
  await chart.getByRole("button", { name: "Density" }).click();
  await expect(chart.locator(".shot-points circle")).toHaveCount(2);
  await expect(chart.locator(".chart-legend circle")).toHaveCount(2);
  await expect(points).toHaveCount(2);
  await toggle("Threes");
  await expect(points).toHaveCount(3);
  await toggle("Midrange");
  await expect(points).toHaveCount(1);
  await expect(area).toHaveText("3PT FG%33.3%1 / 3");
  await chart.getByRole("button", { name: /Show full court/ }).click();
  await expect(points).toHaveCount(2);
  await expect(area).toHaveText("3PT FG%33.3%1 / 3");
  await chart.getByRole("button", { name: "Shots by Jaylen Brown" }).click();
  await expect(points).toHaveCount(1);
  await expect(area).toHaveText("3PT FG%0.0%0 / 2");
  await toggle("Threes");
  await toggle("Midrange");
  await expect(points).toHaveCount(0);
  await expect(area).toHaveText("Midrange FG%—0 / 0");
  await expect(chart).toContainText("No attempts in this area");
  await chart.getByRole("button", { name: "Reset shooters" }).click();
  await chart.getByRole("button", { name: "Shots", exact: true }).click();
  await toggle("All");
  for (const [label, count] of [
    ["Made", 4],
    ["Missed", 2],
    ["All", 6],
  ] as const) {
    await result.getByRole("button", { name: label, exact: true }).click();
    await expect(points).toHaveCount(count);
    await expect(rates.first()).toHaveText("FG%50.0%4 / 8");
    await expect(area).toHaveText("3PT FG%33.3%1 / 3");
  }
});

test("shot summaries and area controls fit a narrow player card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/?season=2024-25&team=1610612738&players=1628369,1627759,1628401",
  );
  await page
    .locator(".selected-players")
    .getByRole("button", {
      name: "Jayson Tatum",
      exact: true,
    })
    .click();
  const chart = page.getByRole("dialog").locator(".shot-panel");
  await expect(chart.locator(".shot-rates")).toContainText("3PT FG%");
  for (const name of ["Midrange", "Threes", "Paint"]) {
    await chart.getByRole("button", { name, exact: true }).click();
    expect(
      await chart.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBeTruthy();
  }
  await expect(chart.locator(".shot-rates > div")).toHaveCount(4);
  await expect(chart.locator(".shot-rates")).toContainText("Midrange FG%");
  expect(
    await chart.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
  await chart.screenshot({ path: "../artifacts/midrange-mobile.png" });
});

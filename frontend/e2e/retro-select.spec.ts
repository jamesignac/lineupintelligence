import { test, expect } from "@playwright/test";

test("scope and percentile controls share the team picker style and keep keyboard selections", async ({
  page,
}) => {
  await page.goto("/?season=2024-25&team=1610612759");
  const period = page.getByRole("combobox", { name: "Game period" });
  await period.click();
  await expect(page.locator(".retro-menu-heading")).toHaveText("Game period");
  await expect(page.getByRole("option", { selected: true })).toHaveText(
    "Full game",
  );
  await page.keyboard.press("End");
  await page.keyboard.press("Escape");
  await expect(period).toHaveText("Full game");
  await expect(period).toBeFocused();
  await period.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(period).toHaveText("Quarter 1");
  await expect(page).toHaveURL(/period=1/);
  const percentile = page.getByRole("combobox", {
    name: "Percentile minimum possessions",
  });
  await percentile.click();
  await page
    .getByRole("option", { name: "100 possessions", exact: true })
    .click();
  await expect(page).toHaveURL(/min_poss=100/);
  await page.getByRole("combobox", { name: "Season type" }).click();
  await page.getByRole("option", { name: "Playoffs" }).click();
  await expect(page).toHaveURL(/season_type=Playoffs/);
});

test("viewer dropdowns fit a phone and retain filter choices on reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?season=2026-27&view=viewer");
  const selections = [
    ["Unit size", "2 players"],
    ["Minimum possessions", "20"],
    ["Sort lineups by", "Def. possessions"],
    ["Lineup sort order", "Lowest first"],
    ["Filter metric", "FTA per 100 FGA"],
  ] as const;
  for (const [label, choice] of selections) {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    const popup = page.locator(".retro-menu");
    await expect(popup).toBeVisible();
    const bounds = await popup.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(740);
    await page.getByRole("option", { name: choice, exact: true }).click();
    await expect(popup).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator("select")).toHaveCount(0);
  for (const [label, choice] of selections) {
    await expect(
      page.getByRole("combobox", { name: label, exact: true }),
    ).toHaveText(choice);
  }
  await expect(page.locator(".lineup-table tbody tr").first()).toBeVisible();
});

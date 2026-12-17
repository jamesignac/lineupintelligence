import { expect, test } from "@playwright/test";

const knicks = "season=2026-27&team=1610612752";

test("team list supports mouse, keyboard, and dismissal without changing the team", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto("/?" + knicks);
  const trigger = page.getByRole("combobox", { name: "Team", exact: true });
  const list = page.getByRole("listbox", { name: "Team" });
  await trigger.click();
  await expect(list.getByRole("option", { selected: true })).toContainText(
    "New York Knicks",
  );
  await page
    .locator(".team-menu")
    .screenshot({ path: "../artifacts/team-menu.png" });
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(trigger).toContainText("New York Knicks");
  await trigger.press("Enter");
  await page.keyboard.type("bos");
  await page.keyboard.press("Enter");
  await expect(trigger).toContainText("Boston Celtics");
  await expect(page).toHaveURL(/team=1610612738/);
  await trigger.click();
  await list.getByRole("option", { name: "New York Knicks" }).click();
  await expect(trigger).toContainText("New York Knicks");
  await expect(list).toBeHidden();
  await trigger.click();
  await page.locator("h1").click();
  await expect(list).toBeHidden();
});

test("team menus stay on-screen in compact views", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const view of ["compare", "viewer", "team"]) {
    await page.goto(`/?view=${view}&${knicks}`);
    const trigger = page.getByRole("combobox", {
      name: view === "compare" ? "Lineup B team" : "Team",
      exact: true,
    });
    await trigger.click();
    const list = page.getByRole("listbox");
    await expect(list).toBeVisible();
    const bounds = await page.locator(".team-menu").boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(740);
    if (view === "viewer")
      await expect(
        list.getByRole("option", { name: "All teams" }),
      ).toBeVisible();
    if (view === "team")
      await page.screenshot({ path: "../artifacts/team-menu-mobile.png" });
    await list.getByRole("option", { name: "Denver Nuggets" }).click();
    await expect(trigger).toContainText(
      view === "compare" ? "DEN" : "Denver Nuggets",
    );
  }
});

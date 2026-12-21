/** Things a keyboard or a screen reader needs: page titles, focus, dialogs, radio buttons. */
import { expect, test } from "@playwright/test";

test("a page change names the tab and moves the focus to the heading", async ({ page }) => {
  await page.goto("guide");
  const app = (await page.title()).split(" | ")[1]!;
  expect(await page.title()).toBe(`Guide | ${app}`);
  await page.goto("learn");
  await expect(page).toHaveTitle(`Learn | ${app}`);
  await page.getByRole("link", { name: "Drills" }).first().click();
  await expect(page).toHaveTitle(/^(?!Learn).+ \| /);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("the arrow keys pick the next choice", async ({ page }) => {
  await page.goto("patterns");
  const group = page.getByRole("radiogroup").first();
  const choices = group.getByRole("radio");
  await choices.first().click();
  await page.keyboard.press("ArrowRight");
  await expect(choices.nth(1)).toBeFocused();
  await expect(choices.nth(1)).toBeChecked();
  await expect(choices.first()).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("ArrowLeft");
  await expect(choices.first()).toBeChecked();
});

test("a solve's window keeps the keyboard inside, and gives the focus back", async ({ page }) => {
  await page.goto("timer");
  await expect(page.getByTestId("timer-scramble-text")).toContainText(/[RUFLDB]/);
  await page.keyboard.down(" ");
  await expect(page.getByTestId("timer-time")).toHaveAttribute("data-state", "armed");
  await page.keyboard.up(" ");
  await page.waitForTimeout(100);
  await page.keyboard.press("a");
  const solve = page.getByTestId("timer-list").getByRole("button").first();
  await solve.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // The browser's own bar may take a turn: then nothing on the page has the focus.
    const outside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest("dialog"),
    );
    expect(outside).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(solve).toBeFocused();
});

test("marking with the arrow keys doesn't step through the plan", async ({ page }) => {
  await page.goto("solve");
  await page.getByLabel("Type some moves").fill("R U R' F2 D L'");
  await page.getByRole("button", { name: "Do them" }).click();
  await page.getByRole("button", { name: "Solve it" }).click();
  const progress = page.getByTestId("solve-progress");
  await expect(progress).toContainText("Move 1 of");
  await page.getByRole("button", { name: "Mark pieces" }).click();
  await page.getByTestId("cube-view").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(progress).toContainText("Move 1 of");
});

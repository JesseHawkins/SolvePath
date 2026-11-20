import { expect, test, type Page } from "@playwright/test";

/** Waits for a scramble to be ready. */
async function ready(page: Page) {
  await page.goto("timer");
  await expect(page.getByTestId("timer-scramble-text")).not.toContainText("Making", {
    timeout: 30_000,
  });
}

/** One solve with the space bar: hold, let go, wait, stop. */
async function solve(page: Page, ms = 300) {
  const time = page.getByTestId("timer-time");
  await page.keyboard.down(" ");
  await expect(time).toHaveAttribute("data-state", "armed");
  await page.keyboard.up(" ");
  await expect(time).toHaveAttribute("data-state", "running");
  await page.waitForTimeout(ms);
  await page.keyboard.down("a");
  await expect(time).toHaveAttribute("data-state", "stopped");
  await page.keyboard.up("a");
}

test("time a few solves with the space bar: stats, chart, penalties, delete and undo", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  const scramble = await page.getByTestId("timer-scramble-text").textContent();

  // Letting go too soon doesn't start the timer.
  await page.keyboard.down(" ");
  await page.keyboard.up(" ");
  await expect(page.getByTestId("timer-time")).toHaveAttribute("data-state", "idle");

  await solve(page);
  await expect(page.getByTestId("stat-count")).toHaveText("1");
  // A new scramble for the next solve.
  await expect(page.getByTestId("timer-scramble-text")).not.toHaveText(scramble!);

  for (let i = 0; i < 4; i++) await solve(page, 200 + i * 50);
  await expect(page.getByTestId("stat-count")).toHaveText("5");
  await expect(page.getByTestId("stat-ao5")).toBeVisible();
  await expect(page.getByTestId("timer-chart").locator("canvas")).toHaveCount(1);

  // +2 on the last solve shows in the list.
  const last = page.getByTestId("timer-last");
  await last.getByRole("button", { name: "+2" }).click();
  await expect(page.getByTestId("timer-list").locator("li").first()).toContainText("+");

  // Delete, then undo.
  await last.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("stat-count")).toHaveText("4");
  await page.getByTestId("timer-undo").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("stat-count")).toHaveText("5");

  // Open a solve: change its penalty to DNF.
  await page.getByTestId("timer-list").locator("button").first().click();
  const dialog = page.getByTestId("solve-dialog");
  await expect(dialog).toContainText("Solve 5");
  await dialog.getByRole("button", { name: "DNF" }).click();
  await expect(dialog).toContainText("DNF(");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // Remembered after a reload.
  await page.reload();
  await expect(page.getByTestId("stat-count")).toHaveText("5");
  expect(errors).toEqual([]);
});

test("inspection counts down, and focus mode shows only the time", async ({ page }) => {
  await ready(page);
  await page.getByTestId("timer-settings").locator("summary").click();
  await page.getByLabel("15 seconds to look first (like competitions)").check();
  await page.locator("h1").click();

  const time = page.getByTestId("timer-time").first();
  await page.keyboard.down(" ");
  await page.keyboard.up(" ");
  await expect(page.getByTestId("timer-focus")).toBeVisible();
  await expect(page.getByTestId("timer-focus").getByTestId("timer-time")).toHaveText(/^1[45]$/);
  await page.keyboard.down(" ");
  await page.waitForTimeout(400);
  await page.keyboard.up(" ");
  await expect(page.getByTestId("timer-focus").getByTestId("timer-time")).toHaveAttribute(
    "data-state",
    "running",
  );
  await page.keyboard.press("a");
  await expect(page.getByTestId("timer-focus")).toHaveCount(0);
  await expect(time).toHaveAttribute("data-state", "stopped");
  await expect(page.getByTestId("stat-count")).toHaveText("1");
});

test("split times: two parts, shown on the solve", async ({ page }) => {
  await ready(page);
  await page.getByTestId("timer-settings").locator("summary").click();
  await page.getByLabel("Split times").selectOption("2");
  await page.getByLabel("Focus mode: only the time while you solve").uncheck();
  await page.locator("h1").click();
  const time = page.getByTestId("timer-time");
  await page.keyboard.down(" ");
  await expect(time).toHaveAttribute("data-state", "armed");
  await page.keyboard.up(" ");
  await expect(page.getByTestId("timer-hint")).toContainText("the first two layers");
  await page.waitForTimeout(200);
  await page.keyboard.press("a");
  await expect(time).toHaveAttribute("data-state", "running");
  await page.waitForTimeout(200);
  await page.keyboard.press("a");
  await expect(time).toHaveAttribute("data-state", "stopped");
  await page.getByTestId("timer-list").locator("button").first().click();
  await expect(page.getByTestId("solve-dialog")).toContainText("First two layers:");
  await expect(page.getByTestId("solve-dialog")).toContainText("Last layer:");
});

test("sessions, and loading a csTimer file, and saving to a file", async ({ page }) => {
  await ready(page);
  await solve(page);
  const sessions = page.getByTestId("timer-sessions");
  await sessions.getByRole("button", { name: "New session" }).click();
  await sessions.getByLabel("Name for the new session").selectOption("weekend");
  await sessions.getByRole("button", { name: "Add it" }).click();
  await expect(sessions.getByLabel("Session")).toHaveText(/Weekend 1/);
  await expect(page.getByTestId("timer-stats")).toContainText("No solves in this session yet.");

  const csTimer = {
    session1: [
      [[0, 15_230], "R U R' U'", "", 1_700_000_000],
      [[2000, 14_000], "F2 D", "", 1_700_000_100],
    ],
    properties: { sessionData: JSON.stringify({ "1": { name: "x", opt: {} } }) },
  };
  await page.getByTestId("timer-import").setInputFiles({
    name: "cstimer.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(JSON.stringify(csTimer)),
  });
  await expect(page.getByTestId("timer-data-message")).toHaveText("Loaded 2 solves.");
  await expect(sessions.getByLabel("Session").locator("option")).toHaveCount(3);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save my times to a file" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^solvepath-times-.*\.json$/);

  // Deleting a session asks first.
  await sessions.getByRole("button", { name: "Delete this session" }).click();
  await sessions.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(sessions.getByLabel("Session").locator("option")).toHaveCount(2);
});

test("touch: hold the timer, let go, tap to stop", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await ready(page);
  await page.getByTestId("timer-settings").locator("summary").click();
  await page.getByLabel("Focus mode: only the time while you solve").uncheck();
  const surface = page.getByTestId("timer-surface");
  await surface.scrollIntoViewIfNeeded();
  const box = (await surface.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(page.getByTestId("timer-time")).toHaveAttribute("data-state", "armed");
  await page.mouse.up();
  await expect(page.getByTestId("timer-time")).toHaveAttribute("data-state", "running");
  await page.mouse.down();
  await expect(page.getByTestId("timer-time")).toHaveAttribute("data-state", "stopped");
  await page.mouse.up();
  await expect(page.getByTestId("stat-count")).toHaveText("1");
});

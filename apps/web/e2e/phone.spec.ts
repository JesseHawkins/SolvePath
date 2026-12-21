import { expect, test, type Page } from "@playwright/test";
import { expectOnScreen, scrollToBottom } from "./support/onScreen";

// On a phone, the cube and the buttons for what you're doing must be on screen together.
// Sizes: the Pixel 7, and the iPhone 14 Pro (the slowest phone we support) with Safari's
// bars showing, which leaves the least room.
const PHONES = [
  ["Pixel 7", 412, 839],
  ["iPhone 14 Pro in Safari", 393, 660],
] as const;

// Only in the phone browser (it acts like a phone: touch, and zooming out to fit).
test.skip(({ isMobile }) => !isMobile, "Phone layouts only.");

for (const [phone, width, height] of PHONES) {
  test(`${phone}: the cube page keeps the cube on screen with its buttons`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("cube");
    const cube = page.getByTestId("cube-view");
    await expect(cube).toHaveAttribute("data-ready", "true");
    await expectOnScreen(page, cube, page.getByRole("button", { name: "Scramble" }));

    // The turn buttons are lower down; the cube stays while you use them.
    const turnR = page.getByRole("button", { name: "Turn R", exact: true });
    await turnR.scrollIntoViewIfNeeded();
    await expectOnScreen(page, cube, turnR);
    await turnR.click();
    await expect(page.getByTestId("cube-history")).toHaveText("R");
    await scrollToBottom(page);
    await expectOnScreen(page, cube);
  });

  test(`${phone}: following a solve keeps the cube and Next on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("solve");
    const cube = page.getByTestId("cube-view");
    await expect(cube).toHaveAttribute("data-ready", "true");
    await page.getByLabel("Type some moves").fill("R U F' L2 D");
    await page.getByRole("button", { name: "Do them" }).click();
    const solveIt = page.getByRole("button", { name: "Solve it" });
    await expectOnScreen(page, cube, solveIt);
    await solveIt.click();

    const next = page.getByRole("button", { name: /^Next|^Turn the whole cube/ });
    const back = page.getByRole("button", { name: "Back" });
    await expect(page.getByTestId("solve-progress")).toContainText("Move 1 of");
    await expectOnScreen(page, cube, next, back, page.getByTestId("solve-stage").locator("h2"));
    await next.click();
    await expect(page.getByTestId("solve-progress")).toContainText("Move 2 of");
    await scrollToBottom(page);
    await expectOnScreen(page, cube, next, back);
  });
}

test("the phone menu opens, and closes when you go somewhere", async ({ page }) => {
  await page.goto("./");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeHidden();
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await nav.getByRole("link", { name: "Solve" }).click();
  await expect(page).toHaveURL(/solve$/);
  await expect(nav).toBeHidden();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

// A page wider than the phone makes the phone zoom out.
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

for (const path of [
  "./",
  "cube",
  "solve",
  "patterns",
  "scan",
  "scan/type",
  "scan-lab",
  "timer",
  "learn",
  "learn/beginner/cross",
  "learn/drills",
  "learn/algs",
  "learn/algs/oll.27",
  "learn/quiz",
  "learn/trainers",
  "practice",
  "colors",
  "diagnostics",
  "benchmark",
  "guide",
  "guide/settings",
  "no-such-page",
]) {
  test(`"${path}" is no wider than a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 660 });
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    // Let the fonts and late parts settle. (Not "networkidle": cubing.js first tries a worker file
    // that a bundled app doesn't have, and the browser never reports that try as over.)
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(500);
    expect(await pageWidth(page)).toBeLessThanOrEqual(393);
  });
}

test("following a solve is no wider than a phone (its panel has long lines of moves)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 660 });
  await page.goto("solve");
  await page.getByRole("button", { name: "Solve it" }).click();
  await expect(page.getByTestId("solve-follow")).toBeVisible();
  expect(await pageWidth(page)).toBeLessThanOrEqual(393);
});

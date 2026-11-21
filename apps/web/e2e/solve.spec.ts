import { expect, test, type Page } from "@playwright/test";
import { openMenu } from "./support/menu";

/** Every face one color (held any way). */
const looksSolved = (facelets: string) =>
  [0, 1, 2, 3, 4, 5].every((f) => new Set(facelets.slice(f * 9, f * 9 + 9)).size === 1);

async function openSolve(page: Page, path = "solve") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    // Testing a deploy by its plain-HTTP address makes Chrome ignore the COOP header and
    // say so. That's about the test address, not the app (real visits use HTTPS).
    if (m.type() === "error" && !m.text().includes("Cross-Origin-Opener-Policy")) {
      errors.push(m.text());
    }
  });
  await page.goto(path);
  const cube = page.getByTestId("cube-view");
  await expect(cube.locator("canvas")).toBeVisible();
  await expect(cube).toHaveAttribute("data-ready", "true");
  return { cube, errors };
}

/** Plays every step with "Do this step" until the plan is done. */
async function playAll(page: Page) {
  const follow = page.getByTestId("solve-follow");
  await expect(follow).toBeVisible();
  for (let i = 0; i < 40; i++) {
    if (await page.getByTestId("solve-done").isVisible()) return;
    const play = page.getByRole("button", { name: "Do this step" });
    if (await play.isVisible()) await play.click();
    else await page.getByRole("button", { name: /^Next|^Turn the whole cube/ }).click();
  }
  await expect(page.getByTestId("solve-done")).toBeVisible();
}

for (const method of ["Beginner", "2-Look CFOP", "Full CFOP", "Roux", "ZZ", "Shortest found"]) {
  test(`solves a mixed-up cube with ${method} and follows along to solved`, async ({ page }) => {
    test.setTimeout(60_000);
    const { cube, errors } = await openSolve(page);
    await page.getByLabel("Type some moves").fill("R U F' L2 D B' R2 U' F2 L D' B2 R' U2 F L' x y");
    await page.getByRole("button", { name: "Do them" }).click();
    await page.getByLabel(method, { exact: true }).check();
    await page.getByRole("button", { name: "Solve it" }).click();
    await playAll(page);
    expect(looksSolved((await cube.getAttribute("data-facelets"))!)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("steps forward and back with buttons and arrow keys, and jumps between steps", async ({
  page,
}) => {
  const { cube, errors } = await openSolve(page);
  await page.getByLabel("Type some moves").fill("R U R' F2 D L'");
  await page.getByRole("button", { name: "Do them" }).click();
  const start = await cube.getAttribute("data-facelets");
  await page.getByLabel("Full CFOP", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();

  const progress = page.getByTestId("solve-progress");
  await expect(progress).toContainText("Move 1 of");
  await expect(page.getByTestId("solve-follow")).toContainText(/on top and .* facing you/);
  await page.getByRole("button", { name: /^Next|^Turn the whole cube/ }).click();
  await expect(progress).toContainText("Move 2 of");
  await page.keyboard.press("ArrowRight");
  await expect(progress).toContainText("Move 3 of");
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(progress).toContainText("Move 1 of");
  await expect(cube).toHaveAttribute("data-facelets", start!);

  // Jump to the last step, then back to the first.
  const steps = page.getByRole("navigation", { name: "Steps" }).getByRole("button");
  await steps.last().click();
  await expect(steps.last()).toHaveAttribute("aria-current", "step");
  await steps.first().click();
  await expect(cube).toHaveAttribute("data-facelets", start!);
  expect(errors).toEqual([]);
});

test("a moves link loads that cube, and it survives a reload", async ({ page }) => {
  const { cube, errors } = await openSolve(page, "solve?setup=" + encodeURIComponent("R U F'"));
  const want = await cube.getAttribute("data-facelets");
  expect(looksSolved(want!)).toBe(false);
  await expect(page.getByTestId("solve-loaded")).toContainText("R U F'");
  await page.reload();
  await expect(cube).toHaveAttribute("data-facelets", want!);
  expect(errors).toEqual([]);
});

test("remembers the cube across pages and reloads until you change it", async ({ page }) => {
  // The owner's path: a scanned cube, then Patterns, pick one, back on Solve.
  const { cube, errors } = await openSolve(
    page,
    "solve?setup=" + encodeURIComponent("R U F' D2 L"),
  );
  const scanned = (await cube.getAttribute("data-facelets"))!;
  await expect(page).not.toHaveURL(/setup=/);
  await openMenu(page);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Patterns" })
    .click();
  await page.getByRole("button", { name: "Checkerboard", exact: true }).click();
  await page.getByRole("link", { name: "Make it: Checkerboard" }).click();
  await expect(page.getByTestId("solve-goal")).toHaveText("Pattern: Checkerboard");
  await expect(cube).toHaveAttribute("data-facelets", scanned);
  await expect(page.getByTestId("solve-loaded")).toBeVisible();

  // Follow a few moves, reload: the cube and the place in the plan are kept.
  await page.getByLabel("Full CFOP", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  await expect(page.getByTestId("solve-progress")).toContainText("Move 1 of");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("solve-progress")).toContainText("Move 3 of");
  const partway = (await cube.getAttribute("data-facelets"))!;
  await page.reload();
  await expect(cube).toHaveAttribute("data-facelets", partway);
  await expect(page.getByTestId("solve-progress")).toContainText("Move 3 of");

  // Only a change made on purpose replaces it.
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.reload();
  expect(looksSolved((await cube.getAttribute("data-facelets"))!)).toBe(true);
  expect(errors).toEqual([]);
});

test("patterns page lists every pattern and makes one", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("patterns");
  await expect(page.getByTestId("pattern-card")).toHaveCount(91);
  await page.getByRole("radio", { name: "Hard", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Hard", exact: true })).toBeChecked();
  await expect.poll(() => page.getByTestId("pattern-card").count()).toBeLessThan(91);
  expect(await page.getByTestId("pattern-card").count()).toBeGreaterThan(10);
  await page.getByRole("radio", { name: "Easy", exact: true }).click();
  await page.getByRole("button", { name: "Checkerboard", exact: true }).click();
  await expect(page.getByTestId("pattern-detail")).toContainText("3 moves");
  await page.getByRole("link", { name: "Make it: Checkerboard" }).click();
  await expect(page.getByTestId("solve-goal")).toHaveText("Pattern: Checkerboard");
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Shortest found", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  await playAll(page);
  await expect(page.getByText("Pattern made! Nice.")).toBeVisible();
  const f = (await cube.getAttribute("data-facelets"))!;
  // A checkerboard: every face alternates two colors.
  for (let face = 0; face < 6; face++) {
    const s = f.slice(face * 9, face * 9 + 9);
    expect(new Set(s).size).toBe(2);
    expect(s[0]).toBe(s[4]);
    expect(s[1]).not.toBe(s[4]);
  }
  expect(errors).toEqual([]);
});

test("a picture made of 4 cubes: pick a cube and make it", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("patterns");
  await page.getByRole("radio", { name: "2 to 4 cubes" }).click();
  await expect(page.getByTestId("mosaic-card")).toHaveCount(6);
  await page.getByRole("button", { name: /^Heart/ }).click();
  await page.getByTestId("mosaic-detail").getByText("Cube 3", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Cube 3" })).toBeChecked();
  await expect(page.getByTestId("mosaic-detail")).toContainText(
    "Then hold it with white facing you and blue on top.",
  );
  await page.getByRole("link", { name: "Make it: Heart, cube 3 of 4" }).click();
  await expect(page.getByTestId("solve-goal")).toHaveText("Pattern: Heart, cube 3 of 4");
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Shortest found", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  await playAll(page);
  await expect(page.getByText("Pattern made! Nice.")).toBeVisible();
  await expect(page.getByTestId("solve-hold-note")).toContainText("white facing you");
  // The bottom left of the heart, on the white face: 3 red stickers and 6 white.
  const f = (await cube.getAttribute("data-facelets"))!;
  const white = f.slice(0, 9);
  expect([...white].filter((x) => x === "R")).toHaveLength(3);
  expect([...white].filter((x) => x === "U")).toHaveLength(6);
  expect(errors).toEqual([]);
});

test("benchmark runs and shows times for every method", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One browser is enough for the benchmark.");
  test.setTimeout(120_000);
  await page.goto("benchmark");
  await page.getByRole("button", { name: "Run the test" }).click();
  const result = page.getByTestId("benchmark-result");
  await expect(result).toBeVisible({ timeout: 100_000 });
  for (const name of ["Beginner", "2-Look CFOP", "Full CFOP", "Roux", "ZZ"]) {
    await expect(result.getByRole("rowheader", { name, exact: true })).toBeVisible();
  }
});

import { expect, test } from "@playwright/test";
import {
  applyMoves,
  facelets,
  faceletString,
  normalizeOrientation,
  parseAlg,
  solvedState,
} from "@solvepath/cube-core";

test("types in a real cube, checks it, and solves it", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan/type");
  await expect(page.getByTestId("net-ok")).toBeVisible();
  const net = page.getByTestId("net-editor");

  // One wrong square: a color with 10 squares and one with 8.
  await page.locator('[data-face="R"]').click();
  await net.locator('[data-pos="0"]').click();
  await expect(page.getByTestId("net-problems")).toContainText("10 squares");
  await expect(page.getByRole("button", { name: "Yes, solve it" })).toHaveCount(0);

  // Paint a real cube, made from solved by moves.
  const state = applyMoves(solvedState(), parseAlg("R U F' L2"));
  const want = facelets(state);
  const now = facelets(solvedState());
  now[0] = "R";
  for (const face of ["U", "R", "F", "D", "L", "B"] as const) {
    const spots = want.flatMap((w, i) => (w === face && now[i] !== face ? [i] : []));
    if (spots.length === 0) continue;
    await page.locator(`[data-face="${face}"]`).click();
    for (const i of spots) await net.locator(`[data-pos="${i}"]`).click();
  }
  await expect(page.getByTestId("net-ok")).toBeVisible();
  await page.getByRole("button", { name: "Yes, solve it" }).click();
  await expect(page.getByTestId("solve-loaded")).toBeVisible();
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute(
    "data-facelets",
    faceletString(normalizeOrientation(state).state),
  );
  expect(errors).toEqual([]);
});

test("a twisted corner typed in: says which corner to twist back, and outlines it", async ({
  page,
}) => {
  await page.goto("scan/type");
  const net = page.getByTestId("net-editor");
  // Turn the U-R-F corner's three colors around one step (what popping can do).
  for (const [pos, face] of [
    [8, "F"],
    [9, "U"],
    [20, "R"],
  ] as const) {
    await page.locator(`[data-face="${face}"]`).click();
    await net.locator(`[data-pos="${pos}"]`).click();
  }
  await expect(page.getByTestId("net-problems")).toContainText("twisted");
  const fix = page.getByTestId("net-popped-fix");
  await expect(fix).toContainText(/Twist the \w+, \w+, and \w+ corner/);
  await expect(net.locator("[data-pointed]")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Yes, solve it" })).toHaveCount(0);
});

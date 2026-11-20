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

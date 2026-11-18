import { expect, test } from "@playwright/test";
import { applyMoves, faceletString, parseAlg, solvedState } from "@solvepath/cube-core";
import { FAKE_CAMERA_SCRAMBLE } from "./support/fake-camera";

test("scans a cube from the camera, in a worker, and gets it right", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  // The fake camera's picture is not flipped.
  await page.getByLabel("Normal").check();
  // This clip shows the six sides one at a time.
  await page.getByLabel(/^Six sides/).check();
  await page.getByRole("button", { name: "Start scan" }).click();

  const result = page.getByTestId("scan-result");
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).toHaveAttribute("data-ok", "true");
  await expect(page.getByTestId("scan-progress").getByRole("img")).toHaveCount(6);
  expect(await page.getByTestId("scan-view").getAttribute("data-step")).toBe("done");
  // The clip starts with the cube held the standard way, so the scan is exactly the scramble.
  const want = faceletString(applyMoves(solvedState(), parseAlg(FAKE_CAMERA_SCRAMBLE)));
  await expect(result).toHaveAttribute("data-facelets", want);

  // Confirm the cube, then go straight to Solve with it loaded, and follow it to solved.
  const confirm = page.getByTestId("scan-confirm");
  await expect(confirm).toContainText("Is this your cube?");
  const setup = await page.getByTestId("scan-setup").inputValue();
  expect(faceletString(applyMoves(solvedState(), parseAlg(setup)))).toBe(want);
  await confirm.getByRole("button", { name: "Yes, solve it" }).click();
  await expect(page.getByTestId("solve-loaded")).toBeVisible();
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute("data-facelets", want);
  await page.getByLabel("Full CFOP", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  for (let i = 0; i < 30 && !(await page.getByTestId("solve-done").isVisible()); i++) {
    await page.getByRole("button", { name: "Do this step" }).click();
  }
  await expect(page.getByTestId("solve-done")).toBeVisible();
  expect(errors).toEqual([]);
});

test("starts a two-corner scan in the worker and asks for a corner", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  await page.getByLabel(/^Two corners/).check();
  await page.getByRole("button", { name: "Start scan" }).click();
  // The fake camera shows one side at a time, never a corner, so we stay on the first corner.
  await expect(page.getByTestId("scan-view")).toHaveAttribute("data-step", "first");
  await expect(page.getByTestId("scan-hint")).toContainText(/corner|hexagon|Hold still/);
  await expect(page.getByTestId("scan-progress")).toContainText("Corner 1 of 2");
  expect(errors).toEqual([]);
});

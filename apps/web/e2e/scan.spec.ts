import { expect, test } from "@playwright/test";
import { expectOnScreen, scrollToBottom } from "./support/onScreen";
import {
  applyMoves,
  asSeen,
  faceletString,
  normalizeOrientation,
  ORIENTATIONS,
  parseAlg,
  solvedState,
} from "@solvepath/cube-core";
import { FAKE_CAMERA_CUBE } from "./support/fake-camera";

test("scans a cube from the camera, in a worker, and gets it right", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan-lab");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  // The fake camera's picture is not flipped.
  await page.getByLabel("Normal").check();
  // This clip shows the six sides one at a time.
  await page.getByLabel(/^Six sides/).check();
  // A check target too (the clip's cube isn't it, so it won't match).
  await page.getByRole("button", { name: "Give me moves" }).click();
  const firstTarget = await page.getByTestId("scan-target").textContent();
  await page.getByRole("button", { name: "Start scan" }).click();

  const result = page.getByTestId("scan-result");
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).toHaveAttribute("data-ok", "true");
  await expect(page.getByTestId("scan-progress").getByRole("img")).toHaveCount(6);
  expect(await page.getByTestId("scan-view").getAttribute("data-step")).toBe("done");
  // Checks in a row: the tally counts it, and the next moves start from this cube.
  await expect(page.getByTestId("scan-verdict")).toContainText("doesn't match");
  await expect(page.getByTestId("scan-tally")).toContainText("0 right of 1");
  await page.getByRole("button", { name: "Next check: more moves from here" }).click();
  await expect(page.getByText("Don't solve it")).toBeVisible();
  await expect(page.getByTestId("scan-target")).not.toHaveText(firstTarget!);
  // "Six sides" asks for each side by color, so the cube ends in whatever hold that makes.
  // The scan must be the real cube in one of those holds...
  const real = applyMoves(solvedState(), parseAlg(FAKE_CAMERA_CUBE));
  const realCube = (await page.getByTestId("scan-confirm").getAttribute("data-real-cube"))!;
  const held = ORIENTATIONS.map((o) => applyMoves(real, o.rotation)).find(
    (s) => faceletString(s) === realCube,
  );
  expect(held).toBeDefined();
  // ...and the raw scan names stickers by where their centers were held ("the top is U").
  await expect(result).toHaveAttribute("data-facelets", faceletString(asSeen(held!)));

  // Confirm the cube, then go straight to Solve with it loaded, and follow it to solved.
  const confirm = page.getByTestId("scan-confirm");
  await expect(confirm).toContainText("Is this your cube?");
  await page.screenshot({ path: testInfo.outputPath("1-scan-result.png"), fullPage: true });
  // The Solve page shows the same real cube, real colors, turned to white on top, green in front.
  const shown = faceletString(normalizeOrientation(real).state);
  const setup = await page.getByTestId("scan-setup").inputValue();
  expect(faceletString(applyMoves(solvedState(), parseAlg(setup)))).toBe(shown);
  await confirm.getByRole("button", { name: "Yes, solve it" }).click();
  await expect(page.getByTestId("solve-loaded")).toContainText("white on top and green facing you");
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute("data-facelets", shown);
  await expect(cube).toHaveAttribute("data-ready", "true");
  await page.screenshot({ path: testInfo.outputPath("2-solve-loaded.png"), fullPage: true });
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

  await page.goto("scan-lab");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  await page.getByLabel(/^Two corners/).check();
  await page.getByRole("button", { name: "Start scan" }).click();
  // The fake camera shows one side at a time, never a corner, so we stay on the first corner.
  await expect(page.getByTestId("scan-view")).toHaveAttribute("data-step", "first");
  await expect(page.getByTestId("scan-hint")).toContainText(/corner|hexagon|Hold still/);
  await expect(page.getByTestId("scan-progress")).toContainText("Corner 1 of 2");
  expect(errors).toEqual([]);
});

test("picks the back camera, remembers it, and switches while the camera is on", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan-lab");
  const camera = page.getByTestId("scan-camera");
  await expect(camera).toHaveValue("front");
  await camera.selectOption("back");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  await expect(page.getByRole("button", { name: "Start scan" })).toBeEnabled();
  // The back camera's picture isn't shown like a mirror (the front one's is).
  const mirror = page.getByLabel("Show the picture like a mirror");
  await expect(mirror).not.toBeChecked();
  await camera.selectOption("front");
  await expect(mirror).toBeChecked();
  await expect(page.getByRole("button", { name: "Start scan" })).toBeEnabled();
  await camera.selectOption("back");
  await page.getByLabel(/^Two corners/).check();
  await page.getByRole("button", { name: "Start scan" }).click();
  await expect(page.getByTestId("scan-view")).toHaveAttribute("data-step", "first");

  await page.reload();
  await expect(page.getByTestId("scan-camera")).toHaveValue("back");
  expect(errors).toEqual([]);
});

test("on a phone, the camera, what to do, and Start scan are on screen together", async ({
  page,
}) => {
  // The iPhone 14 Pro in Safari, with its bars showing: the least room we plan for.
  await page.setViewportSize({ width: 393, height: 660 });
  await page.goto("scan-lab");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  await page.getByLabel(/^Six sides/).check();
  const start = page.getByRole("button", { name: "Start scan" });
  await start.click();
  const view = page.getByTestId("scan-view");
  await expect(view).toHaveAttribute("data-step", "faces");
  const hint = page.getByTestId("scan-hint");
  const again = page.getByRole("button", { name: /^Start scan$|^Scan again$/ });
  await expectOnScreen(page, view, hint, again);
  await scrollToBottom(page);
  await expectOnScreen(page, view, hint, again);
});

test("the Scan page: the holding lesson first, then the camera, coaching, and the ring", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("scan");
  const lesson = page.getByTestId("grip-lesson");
  await expect(lesson).toHaveAttribute("data-step", "corner");
  // A lesson is a picture: no Inspect button.
  await expect(lesson.getByTestId("cube-view")).toBeVisible();
  await expect(lesson.getByRole("button", { name: "Inspect" })).toHaveCount(0);
  for (const step of ["grip", "over", "done"]) {
    await lesson.getByRole("button", { name: "Next" }).click();
    await expect(lesson).toHaveAttribute("data-step", step);
    // Turning it over: the hand lets go, the cube turns, the hand holds it again.
    if (step === "over") await expect(lesson).toHaveAttribute("data-holding", "true");
  }
  await lesson.getByRole("button", { name: "Got it, let's scan" }).click();
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  // The scan starts by itself. The fake camera shows one side at a time, never a
  // corner, so we stay on the first corner.
  await expect(page.getByTestId("scan-view")).toHaveAttribute("data-step", "first");
  await expect(page.getByTestId("scan-hint")).toContainText(/corner|hexagon|closer|back|Hold/);
  await expect(page.getByTestId("scan-ring")).toHaveAttribute("data-done", "0");
  await expect(page.getByRole("img", { name: "Sides read: 0 of 6" })).toBeVisible();

  // The lesson shows only the first time, and can be watched again.
  await page.reload();
  await expect(page.getByTestId("grip-lesson")).toHaveCount(0);
  await page.getByRole("button", { name: "How to hold it" }).click();
  await expect(page.getByTestId("grip-lesson")).toBeVisible();
  expect(errors).toEqual([]);
});

test("on a phone, the Scan page keeps the camera, what to do, and its buttons on screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 660 });
  await page.addInitScript(() => localStorage.setItem("solvepath.scan.lessonSeen", "true"));
  await page.goto("scan");
  await page.getByRole("button", { name: "Turn on the camera" }).click();
  const view = page.getByTestId("scan-view");
  await expect(view).toHaveAttribute("data-step", "first");
  const hint = page.getByTestId("scan-hint");
  const replay = page.getByRole("button", { name: "How to hold it" });
  await expectOnScreen(page, view, hint, replay);
  await scrollToBottom(page);
  await expectOnScreen(page, view, hint, replay);
});

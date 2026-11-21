import { expect, test, type Page } from "@playwright/test";
import {
  applyMoves,
  facelets,
  formatAlg,
  type Move,
  normalizeOrientation,
  parseAlg,
  solvedState,
} from "@solvepath/cube-core";

interface SavedFollow {
  cursor: number;
  steps: Move[];
}

/** The follow-along the Solve page saved: how far along, and every step. */
async function savedFollow(page: Page): Promise<SavedFollow> {
  return page.evaluate(() => {
    const raw = localStorage.getItem("solvepath.solve.cube") ?? "{}";
    const saved = JSON.parse(raw) as {
      state: { follow: { cursor: number; plan: { stages: { moves: Move[] }[] } } };
    };
    const { follow } = saved.state;
    return { cursor: follow.cursor, steps: follow.plan.stages.flatMap((s) => s.moves) };
  });
}

/** The moves from solved to the cube the rescan expects (set by the Solve page). */
async function expectedMoves(page: Page): Promise<string> {
  return page.evaluate(() => {
    const raw = sessionStorage.getItem("solvepath.solve.rescan") ?? "{}";
    return (JSON.parse(raw) as { state: { expected: string } }).state.expected;
  });
}

/** Starts following a Beginner solve of a fixed cube, a few moves in. */
async function following(page: Page) {
  await page.goto("solve");
  await expect(page.getByTestId("cube-view")).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Type some moves").fill("R U F' L2 D B'");
  await page.getByRole("button", { name: "Do them" }).click();
  await page.getByLabel("Beginner", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  const progress = page.getByTestId("solve-progress");
  await expect(progress).toContainText("Move 1 of");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(progress).toContainText("Move 5 of");
}

/** Types the cube in (in the rescan's net editor): the expected cube plus `extra` turns. */
async function typeIn(page: Page, extra: string) {
  await page.getByTestId("solve-check").getByRole("button", { name: "Type it in" }).click();
  await expect(page.getByTestId("net-rescan")).toBeVisible();
  const expected = await expectedMoves(page);
  const want = facelets(
    normalizeOrientation(applyMoves(solvedState(), parseAlg(`${expected} ${extra}`))).state,
  );
  const now = facelets(normalizeOrientation(applyMoves(solvedState(), parseAlg(expected))).state);
  const net = page.getByTestId("net-editor");
  for (const face of ["U", "R", "F", "D", "L", "B"] as const) {
    const spots = want.flatMap((w, i) => (w === face && now[i] !== face ? [i] : []));
    if (spots.length === 0) continue;
    await page.locator(`[data-face="${face}"]`).click();
    for (const i of spots) await net.locator(`[data-pos="${i}"]`).click();
  }
  await expect(page.getByTestId("net-ok")).toBeVisible();
  await page.getByRole("button", { name: "Check it against my solve" }).click();
  await expect(page.getByTestId("solve-rescan")).toBeVisible();
}

test("rescan by typing it in: on track, then a mistake found and fixed", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await following(page);
  // Plain words for the next move, with its letter.
  await expect(page.getByTestId("solve-move-words")).toContainText(/^Turn the .+\(.+\)$/);

  // The same cube as expected: on track, same step.
  await typeIn(page, "");
  await expect(page.getByTestId("solve-rescan")).toHaveAttribute("data-kind", "on-track");
  await expect(page.getByTestId("solve-rescan")).toContainText(/on top and .* facing you/);
  await expect(page.getByTestId("solve-progress")).toContainText("Move 5 of");
  await page.getByRole("button", { name: "OK" }).click();

  // One extra half turn (of a side the plan doesn't turn next): a mistake, fixed by a
  // first step that undoes it.
  const { cursor, steps } = await savedFollow(page);
  const nextFamily = steps[cursor]!.family;
  await typeIn(page, nextFamily === "F" ? "R2" : "F2");
  await expect(page.getByTestId("solve-rescan")).toHaveAttribute("data-kind", "mistake");
  await expect(page.getByTestId("solve-stage")).toHaveAttribute("data-kind", "fix");
  await expect(page.getByTestId("solve-move-words")).toContainText("halfway around");
  await expect(page.getByTestId("solve-progress")).toContainText("Move 1 of");
  expect(errors).toEqual([]);
});

test("rescan: ahead of the plan jumps forward; a very different cube asks for a new plan", async ({
  page,
}) => {
  await following(page);
  // The real cube is two steps further on than the page knows.
  const now = await savedFollow(page);
  await typeIn(page, formatAlg(now.steps.slice(now.cursor, now.cursor + 2)));
  await expect(page.getByTestId("solve-rescan")).toHaveAttribute("data-kind", "ahead");
  await expect(page.getByTestId("solve-progress")).toContainText("Move 7 of");
  await page.getByRole("button", { name: "OK" }).click();

  // A cube nothing like the plan: load it, ready for a new plan.
  await typeIn(page, "F2 L' B U2 R D' F L2 U' B2");
  await expect(page.getByTestId("solve-rescan")).toHaveAttribute("data-kind", "different");
  await expect(page.getByTestId("solve-follow")).toHaveCount(0);
  await page.getByRole("button", { name: "Solve it" }).click();
  await expect(page.getByTestId("solve-progress")).toContainText("Move 1 of");
});

test("the R key opens a rescan with the camera, and Back to Solve returns", async ({ page }) => {
  await following(page);
  await page.keyboard.press("r");
  await expect(page).toHaveURL(/scan\?for=rescan/);
  await expect(page.getByTestId("scan-rescan")).toBeVisible();
  // No lesson in the way on a rescan.
  await expect(page.getByTestId("grip-lesson")).toHaveCount(0);
  await page.getByTestId("scan-rescan").getByRole("link", { name: "Back to Solve" }).click();
  await expect(page.getByTestId("solve-progress")).toContainText("Move 5 of");
});

test("Quick check opens over the solve and closes again", async ({ page }) => {
  await following(page);
  await page.keyboard.press("q");
  const dialog = page.getByTestId("quick-check");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/side faces the camera/);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
});

test("practice: pick Sune, follow its setup from solved, then solve it", async ({ page }) => {
  await page.goto("practice");
  await page.getByRole("button", { name: "Sune (OLL 27)" }).click();
  await page.getByRole("button", { name: "Practice it: Sune (OLL 27)" }).click();
  const note = page.getByTestId("solve-practice");
  await expect(note).toContainText("Practice: Sune (OLL 27)");
  await page.getByRole("button", { name: "Show me the moves one at a time" }).click();
  await expect(page.getByTestId("solve-stage")).toHaveAttribute("data-kind", "setup");
  // No rescan while setting up: it's not a solve yet.
  await expect(page.getByTestId("solve-check")).toHaveCount(0);
  await page.getByRole("button", { name: "Do this step" }).click();
  await expect(page.getByTestId("solve-done")).toContainText("All set up!");
  await page.getByRole("button", { name: "Choose how to solve it" }).click();
  // Still the practice position, ready to solve.
  await expect(page.getByTestId("solve-practice")).toBeVisible();
  await page.getByLabel("2-Look CFOP", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  await expect(page.getByTestId("solve-progress")).toContainText("Move 1 of");
});

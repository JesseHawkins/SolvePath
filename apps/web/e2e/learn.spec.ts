import { expect, test } from "@playwright/test";

test("Learn: courses in order, a lesson with an example cube, and finishing it", async ({
  page,
}) => {
  await page.goto("learn");
  await expect(page.getByRole("heading", { name: "Learn", level: 1 })).toBeVisible();
  await expect(page.getByTestId("course")).toHaveCount(6);
  await expect(page.getByTestId("course-progress").nth(1)).toHaveText("0 of 7 done");

  await page.getByRole("link", { name: "White corners (Not started)" }).click();
  await expect(page.getByRole("heading", { name: "White corners", level: 1 })).toBeVisible();
  // The example cube arrives from the solver, then steps one move at a time.
  await expect(page.getByTestId("lesson-step")).toContainText("Move 1 of");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByTestId("lesson-step")).toContainText("Move 2 of");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByTestId("lesson-step")).toContainText("Move 1 of");
  await expect(page.getByText("R U R' U'").first()).toBeVisible();

  await page.getByTestId("lesson-finish").click();
  await expect(page.getByTestId("lesson-done")).toBeVisible();
  await page.getByRole("link", { name: "Learn" }).first().click();
  await expect(page.getByTestId("course-progress").nth(1)).toHaveText("1 of 7 done");
  await expect(page.getByRole("link", { name: "White corners (Done)" })).toBeVisible();
});

test("Notation: pick each turn yourself", async ({ page }) => {
  await page.goto("learn/notation/turns");
  await expect(page.getByTestId("notation-move")).toHaveText("R");
  await page.getByRole("button", { name: "Turn R'" }).click();
  await expect(page.getByTestId("notation-result")).toContainText("Not quite: that was R'.");
  await page.getByRole("button", { name: "Turn R", exact: true }).click();
  await expect(page.getByTestId("notation-result")).toHaveText("That's it!");
  await page.getByRole("button", { name: "Next turn" }).click();
  await expect(page.getByTestId("notation-move")).toHaveText("R'");
});

test("a drill opens on Solve, ready to set up", async ({ page }) => {
  await page.goto("learn/drills");
  await page.getByRole("button", { name: "Drill it: The last pair" }).click();
  await expect(page.getByTestId("solve-practice")).toContainText("Practice: The last pair");
  await page.getByRole("button", { name: "Show me the moves one at a time" }).click();
  await expect(page.getByTestId("solve-stage")).toHaveAttribute("data-kind", "setup");
});

test("a lesson's practice button sets up a cube for that step", async ({ page }) => {
  await page.goto("learn/beginner/yellow-cross");
  await page.getByRole("button", { name: "Set it up on my cube" }).click();
  await expect(page.getByTestId("solve-practice")).toContainText("Practice: Yellow cross");
});

test("algorithms: pick your own for a case, and it's listed under My algorithms", async ({
  page,
}) => {
  await page.goto("learn/algs");
  await expect(page.getByTestId("alg-case")).toHaveCount(7 + 4 + 21 + 57 + 41 + 42);
  await expect(page.getByTestId("my-algs")).toContainText("You haven't picked any yet.");
  await page
    .getByTestId("alg-case")
    .filter({ hasText: /^T perm$/ })
    .click();
  await expect(page.getByRole("heading", { name: "T perm", level: 1 })).toBeVisible();
  await expect(page.getByTestId("case-runs")).toHaveText(
    "You haven't done this one in a guided solve yet.",
  );
  const choices = page.getByTestId("case-alg");
  await expect(choices.first()).toHaveAttribute("data-chosen", "true");
  const second = choices.nth(1);
  const moves = (await second.locator("p").first().textContent())!;
  await second.getByRole("button", { name: "Use this one" }).click();
  await expect(second).toHaveAttribute("data-chosen", "true");
  await page.getByRole("link", { name: "Algorithms" }).first().click();
  await expect(page.getByTestId("my-algs")).toContainText(`T perm: ${moves}`);
});

test("trainers: name a case, then solve one with the clock", async ({ page }) => {
  await page.goto("learn/trainers?set=epll");
  await expect(page.getByRole("radio", { name: /2-Look: edges in place/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByTestId("trainer-known").nth(1)).toHaveText("You know 0 of 4");

  await page.getByRole("button", { name: /Name it/ }).click();
  const panel = page.getByTestId("recognize");
  const caseId = (await panel.getAttribute("data-case"))!;
  const name = { "pll.ua": "Ua perm", "pll.ub": "Ub perm", "pll.h": "H perm", "pll.z": "Z perm" }[
    caseId
  ]!;
  await panel.getByRole("button", { name, exact: true }).click();
  await expect(page.getByTestId("recognize-result")).toHaveText(`Right! It's ${name}.`);
  await page.getByRole("button", { name: "Stop" }).click();

  await page.getByRole("button", { name: /Solve it/ }).click();
  await expect(page.getByTestId("execute-setup")).not.toBeEmpty();
  const clock = page.getByRole("button", { name: "Trainer clock" });
  await clock.click();
  await expect(clock).toContainText("Tap to stop");
  await clock.click();
  await page.getByRole("button", { name: "It's solved" }).click();
  await expect(page.getByTestId("execute-result")).toContainText("Fast enough!");
  await expect(page.getByRole("button", { name: "Next case" })).toBeVisible();
});

test("Next move?: pick the move, and the cube does it", async ({ page }) => {
  await page.goto("learn/quiz");
  await expect(page.getByText("Start a lesson first")).toBeVisible();
  const right = page.locator("[data-answer]");
  await expect(right).toHaveCount(1, { timeout: 20_000 });
  const cube = page.getByTestId("cube-view");
  const before = await cube.getAttribute("data-facelets");
  await right.click();
  await expect(page.getByTestId("quiz-result")).toContainText("Yes!");
  await expect(cube).not.toHaveAttribute("data-facelets", before!);
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.locator("[data-answer]")).toHaveCount(1, { timeout: 20_000 });
});

test("the Coach suggests the Notation lesson first, and Why? shows its rule", async ({ page }) => {
  await page.goto("learn");
  const tip = page.getByTestId("coach-tip").first();
  await expect(tip).toHaveAttribute("data-rule", "start.notation");
  await tip.getByRole("button", { name: "Why?" }).click();
  await expect(tip.getByTestId("coach-why")).toHaveText(
    "Shown until you finish the Notation lesson.",
  );
  await tip.getByRole("link", { name: "Let's go" }).click();
  await expect(page.getByRole("heading", { name: "Turning the cube", level: 1 })).toBeVisible();
});

test("a drill is timed on Solve, and the try is saved", async ({ page }) => {
  await page.goto("learn/drills");
  await page.getByRole("button", { name: "Drill it: Yellow cross" }).first().click();
  const timer = page.getByTestId("drill-timer");
  await expect(timer).toContainText("No times yet.");
  const clock = timer.getByRole("button", { name: "Trainer clock" });
  await clock.click();
  await clock.click();
  await timer.getByRole("button", { name: "I did it" }).click();
  await expect(page.getByTestId("drill-saved")).toContainText("Saved:");
  await expect(page.getByTestId("drill-record")).toContainText("1 done, best");
  const setup = await page.getByTestId("solve-practice").textContent();
  await timer.getByRole("button", { name: "A new cube for this drill" }).click();
  await expect(page.getByTestId("solve-practice")).not.toHaveText(setup!);
  await expect(page.getByTestId("drill-record")).toContainText("1 done, best");
});

test("a lesson's example marks the pieces to watch", async ({ page }) => {
  await page.goto("learn/beginner/corners");
  await expect(page.getByTestId("lesson-watch")).toContainText(/^Watch the pink corner/);
  await expect(page.getByTestId("cube-view")).not.toHaveAttribute("data-marked", "");
});

test("a Roux drill is solved with Roux, whatever the Solve page is set to", async ({ page }) => {
  await page.goto("solve");
  await page.getByLabel("Beginner", { exact: true }).check();
  await page.goto("learn/drills");
  await page.getByRole("button", { name: "Drill it: CMLL" }).click();
  await expect(page.getByTestId("solve-practice")).toContainText("Practice: CMLL");
  await page.getByRole("button", { name: "Solve it" }).click();
  await expect(page.getByText(/^Roux · \d+ moves in all$/)).toBeVisible();
});

test("CMLL trainer: a case shown by its corners, and four names to pick from", async ({ page }) => {
  await page.goto("learn/trainers?set=cmll");
  await expect(page.getByTestId("trainer-known").nth(4)).toHaveText("You know 0 of 42");
  await page.getByRole("button", { name: /Name it/ }).click();
  const panel = page.getByTestId("recognize");
  await expect(panel).toHaveAttribute("data-case", /^cmll\./);
  await expect(panel.getByRole("img", { name: "Which case is this?" })).toBeVisible();
  await expect(panel.getByRole("button", { name: /^CMLL / })).toHaveCount(4);
});

test("the last Roux lesson doesn't lead into ZZ", async ({ page }) => {
  await page.goto("learn/roux/lse");
  await expect(page.getByRole("heading", { name: "Last six edges", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /Next lesson/ })).toHaveCount(0);
});

import { expect, test } from "@playwright/test";

test("Learn: courses in order, a lesson with an example cube, and finishing it", async ({
  page,
}) => {
  await page.goto("learn");
  await expect(page.getByRole("heading", { name: "Learn", level: 1 })).toBeVisible();
  await expect(page.getByTestId("course")).toHaveCount(4);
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
  await expect(page.getByTestId("alg-case")).toHaveCount(7 + 4 + 21 + 57 + 41);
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

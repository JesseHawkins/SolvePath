import AxeBuilder from "@axe-core/playwright";
import { chromium, expect, test, type Page } from "@playwright/test";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";

async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Cross-Origin-Opener-Policy")) {
      errors.push(m.text());
    }
  });
  await page.goto(path);
  const cube = page.getByTestId("cube-view");
  await expect(cube).toHaveAttribute("data-ready", "true");
  return { cube, errors };
}

const places = async (cube: ReturnType<Page["getByTestId"]>) =>
  ((await cube.getAttribute("data-marked")) ?? "")
    .split(" ")
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);

test("a tapped piece gets a mark that moves with it and is still there after a reload", async ({
  page,
}, testInfo) => {
  const { cube, errors } = await open(page, "cube");
  await page.getByRole("button", { name: "Mark pieces" }).click();
  await expect(cube).toHaveAttribute("data-marking", "true");
  await page.getByRole("button", { name: "Teal" }).click();
  // Tap the middle of the cube: that's always some piece.
  // In the middle of the screen, clear of the page header.
  await cube.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await cube.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.42);
  await expect(cube).not.toHaveAttribute("data-marked", "");
  const marked = await places(cube);
  // A whole piece: an edge or a corner (the cube starts solved, so a sticker's number is its place).
  expect([2, 3]).toContain(marked.length);
  // A slip of the finger while marking doesn't turn anything.
  const facelets = await cube.getAttribute("data-facelets");
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.42);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.42, { steps: 5 });
  await page.mouse.up();
  await expect(cube).toHaveAttribute("data-facelets", facelets!);

  // Turn the whole cube: the mark goes where the piece goes.
  await page.getByRole("button", { name: "Turn x", exact: true }).click();
  const turned = applyMoves(solvedState(), parseAlg("x"));
  const expected = Array.from(turned)
    .flatMap((id, place) => (marked.includes(id) ? [place] : []))
    .sort((a, b) => a - b);
  await expect.poll(() => places(cube)).toEqual(expected);
  await page.screenshot({ path: testInfo.outputPath("marked.png"), fullPage: true });

  // Reload: this page's cube starts solved again, and the mark is on the same piece.
  await page.reload();
  await expect(cube).toHaveAttribute("data-ready", "true");
  await expect.poll(() => places(cube)).toEqual(marked);

  // Take them all off.
  await page.getByRole("button", { name: "Mark pieces" }).click();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.getByRole("button", { name: "Take off all marks" }).click();
  await expect(cube).toHaveAttribute("data-marked", "");
  expect(errors).toEqual([]);
});

/** Every picture is different from every other (so each choice really changes what's drawn). */
function expectAllDifferent(shots: Map<string, Buffer>) {
  const names = [...shots.keys()];
  names.forEach((a, i) =>
    names.slice(i + 1).forEach((b) => {
      expect(shots.get(a)!.equals(shots.get(b)!), `${a} looks the same as ${b}`).toBe(false);
    }),
  );
}

test("every look draws differently, and the choice is kept", async ({ page }, testInfo) => {
  const { cube, errors } = await open(page, "cube");
  await page.getByRole("button", { name: "Scramble" }).click();
  const look = page.getByLabel("Look:");
  const looks = new Map<string, Buffer>();
  for (const value of ["white-core", "no-core", "glass", "wireframe", "uv", "standard"]) {
    await look.selectOption(value);
    await expect(cube).toHaveAttribute("data-look", value);
    await page.waitForTimeout(150);
    const path = testInfo.outputPath(`look-${value}.png`);
    looks.set(value, await cube.locator("canvas").screenshot({ path }));
  }
  expectAllDifferent(looks);
  // The UV look offers the sound, and nothing listens until you press a button.
  await look.selectOption("uv");
  await expect(page.getByTestId("sound-bar")).toContainText("Not listening");
  await expect(page.getByRole("button", { name: "Use the microphone" })).toBeVisible();
  // The site's security headers must allow the microphone and sharing (deploy, Caddyfile).
  const allowed = await page.evaluate(() => {
    const policy = (
      document as Document & { featurePolicy?: { allowsFeature: (f: string) => boolean } }
    ).featurePolicy;
    return policy ? ["microphone", "display-capture"].every((f) => policy.allowsFeature(f)) : true;
  });
  expect(allowed).toBe(true);
  await page.reload();
  await expect(page.getByLabel("Look:")).toHaveValue("uv");
  await expect(cube).toHaveAttribute("data-look", "uv");
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("following a solve marks the pieces each step works on", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const { cube, errors } = await open(
    page,
    "solve?setup=" + encodeURIComponent("R U R' F2 D L' B U2 R2 F' L D' B2 U F'"),
  );
  await page.getByLabel("Full CFOP", { exact: true }).check();
  await page.getByRole("button", { name: "Solve it" }).click();
  await page
    .getByRole("navigation", { name: "Steps" })
    .getByRole("button", { name: /^Pair 1/ })
    .click();
  await expect(page.getByTestId("solve-marked")).toBeVisible();
  // A pair: its corner and its edge (or just one, if the other is already in place).
  expect([2, 3, 5]).toContain((await places(cube)).length);
  await page.screenshot({ path: testInfo.outputPath("pair-marked.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("the UV look listens to a microphone and the pieces wiggle", async ({ baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One browser is enough.");
  // Chrome's fake microphone plays a beeping tone. (Its own browser, for the fake devices.)
  const browser = await chromium.launch({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      ...(testInfo.project.use.launchOptions?.args ?? []),
    ],
    ...(testInfo.project.use.channel ? { channel: testInfo.project.use.channel } : {}),
  });
  try {
    const context = await browser.newContext({
      baseURL: baseURL!,
      permissions: ["microphone"],
    });
    const page = await context.newPage();
    const { cube, errors } = await open(page, "cube");
    await page.getByLabel("Look:").selectOption("uv");
    await page.getByRole("button", { name: "Use the microphone" }).click();
    await expect(page.getByTestId("sound-bar")).toContainText("Listening with the microphone");
    // The pieces move with the beeps (and rest between them): over two seconds, the
    // pictures aren't all the same.
    const shots: Buffer[] = [];
    for (let i = 0; i < 10; i++) {
      shots.push(await cube.locator("canvas").screenshot());
      await page.waitForTimeout(200);
    }
    expect(shots.some((shot) => !shot.equals(shots[0]!))).toBe(true);
    await cube.screenshot({ path: testInfo.outputPath("uv-listening.png") });
    // Picking another look stops listening.
    await page.getByLabel("Look:").selectOption("standard");
    await page.getByLabel("Look:").selectOption("uv");
    await expect(page.getByTestId("sound-bar")).toContainText("Not listening");
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test("the sound check moves the corners, then the edges, then the centers", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One browser is enough.");
  test.setTimeout(60_000);
  const { cube, errors } = await open(page, "cube");
  await page.getByLabel("Look:").selectOption("uv");
  await page.getByRole("button", { name: "Play a sound check" }).click();
  const bar = page.getByTestId("sound-bar");
  const level = async (group: string) =>
    Number(await page.locator(`[role=meter][data-group=${group}]`).getAttribute("aria-valuenow"));
  for (const [part, loud] of [
    ["low", "corners"],
    ["mid", "edges"],
    ["high", "centers"],
  ] as const) {
    await expect(bar).toHaveAttribute("data-part", part, { timeout: 10_000 });
    // While this part plays, its group is clearly the loudest.
    await expect
      .poll(
        async () => {
          const levels = {
            corners: await level("corners"),
            edges: await level("edges"),
            centers: await level("centers"),
          };
          const others = Object.entries(levels).filter(([g]) => g !== loud);
          return others.every(([, v]) => levels[loud] > v + 15);
        },
        { timeout: 4_000 },
      )
      .toBe(true);
    await cube.screenshot({ path: testInfo.outputPath(`check-${part}.png`) });
  }
  // It ends by itself.
  await expect(bar).toHaveAttribute("data-source", "off", { timeout: 10_000 });
  await expect(bar).toContainText("Not listening");
  expect(errors).toEqual([]);
});

test("the demo song starts with the high notes and plays out loud", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One browser is enough.");
  const { errors } = await open(page, "cube");
  await page.getByLabel("Look:").selectOption("uv");
  await page.getByRole("button", { name: "Play a demo song" }).click();
  const bar = page.getByTestId("sound-bar");
  await expect(bar).toHaveAttribute("data-part", "high");
  await expect(bar).toContainText("Watch the centers");
  await expect
    .poll(async () =>
      Number(await page.locator("[role=meter][data-group=centers]").getAttribute("aria-valuenow")),
    )
    .toBeGreaterThan(20);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(bar).toHaveAttribute("data-source", "off");
  expect(errors).toEqual([]);
});

test("every arrow look draws differently, on the classic and the UV cube", async ({
  page,
}, testInfo) => {
  // Ten WebGL screenshots and a reload. CI draws in software, so allow more than the default 30 s.
  test.setTimeout(120_000);
  const { cube, errors } = await open(page, "cube");
  await page.getByLabel("Type some moves").fill("R U");
  await page.getByRole("button", { name: "One at a time" }).click();
  const arrows = page.getByLabel("Arrows:");
  for (const look of ["standard", "uv"]) {
    await page.getByLabel("Look:").selectOption(look);
    const shots = new Map<string, Buffer>();
    for (const value of ["solid", "see-through", "inverted", "frosted", "rainbow"]) {
      await arrows.selectOption(value);
      await page.waitForTimeout(150);
      const path = testInfo.outputPath(`arrow-${look}-${value}.png`);
      shots.set(value, await cube.locator("canvas").screenshot({ path }));
    }
    expectAllDifferent(shots);
  }
  // The see-through amount has a slider, and both choices are kept.
  await arrows.selectOption("see-through");
  await page.getByLabel("How see-through:").fill("0.8");
  await page.reload();
  await expect(page.getByLabel("Arrows:")).toHaveValue("see-through");
  await expect(page.getByLabel("How see-through:")).toHaveValue("0.8");
  expect(errors).toEqual([]);
});

test("the inverted arrow shows what's under it with its colors flipped", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One browser is enough.");
  const { cube, errors } = await open(page, "cube");
  const canvas = cube.locator("canvas");
  // The cube with no arrow, then the solid arrow (to find its top), then the inverted one.
  const plain = await canvas.screenshot();
  await page.getByLabel("Arrows:").selectOption("solid");
  await page.getByLabel("Type some moves").fill("R");
  await page.getByRole("button", { name: "One at a time" }).click();
  await page.waitForTimeout(200);
  const solid = await canvas.screenshot();
  await page.getByLabel("Arrows:").selectOption("inverted");
  await page.waitForTimeout(200);
  const inverted = await canvas.screenshot();

  const result = await page.evaluate(
    async ([plainB64, solidB64, invertedB64]: [string, string, string]) => {
      const read = async (b64: string) => {
        // (Not fetch: the deploy's security policy blocks loading data: links.)
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const c = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = c.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [p, s, v] = await Promise.all([read(plainB64), read(solidB64), read(invertedB64)]);
      // The solid arrow's top: light blue where the plain cube wasn't, and different again
      // with the inverted arrow (the glow frame around the turning layer is the same in both).
      let top = 0;
      let flipped = 0;
      const near = (a: Uint8ClampedArray, b: Uint8ClampedArray, i: number, d: number) =>
        [0, 1, 2].every((k) => Math.abs(a[i + k]! - b[i + k]!) <= d);
      for (let i = 0; i < p.length; i += 4) {
        const blue = s[i + 2]! > 200 && s[i + 2]! - s[i]! > 50;
        if (!blue || near(s, p, i, 30) || near(s, v, i, 30)) continue;
        top++;
        if ([0, 1, 2].every((k) => Math.abs(v[i + k]! - (255 - p[i + k]!)) <= 24)) flipped++;
      }
      return { top, flipped };
    },
    [plain.toString("base64"), solid.toString("base64"), inverted.toString("base64")] as [
      string,
      string,
      string,
    ],
  );
  expect(result.top).toBeGreaterThan(300);
  expect(result.flipped / result.top).toBeGreaterThan(0.9);
  expect(errors).toEqual([]);
});

test("marks by keyboard: arrow keys move a cursor, Enter marks the piece under it", async ({
  page,
}) => {
  const { cube, errors } = await open(page, "cube");
  await page.getByRole("button", { name: "Mark pieces" }).click();
  await cube.focus();
  await page.keyboard.press("ArrowUp"); // shows the cursor on the front's middle
  await expect(cube).toHaveAttribute("data-key-cursor", "22");
  await expect(page.getByTestId("key-cursor")).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await expect(cube).toHaveAttribute("data-key-cursor", "19");
  await page.keyboard.press("ArrowRight");
  await expect(cube).toHaveAttribute("data-key-cursor", "20");
  await page.keyboard.press("Enter");
  // The front top right corner: front, top, and right stickers (the cube is solved).
  expect(await places(cube)).toEqual([8, 9, 20]);
  await page.keyboard.press("Enter");
  await expect(cube).toHaveAttribute("data-marked", "");
  // No layer turned along the way.
  await expect(cube).toHaveAttribute("data-facelets", /^U{9}R{9}F{9}D{9}L{9}B{9}$/);
  expect(errors).toEqual([]);
});

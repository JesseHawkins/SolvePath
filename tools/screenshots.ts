/**
 * Takes the README screenshots from the production build.
 *
 *   npm run build && npm run preview &      # serves http://127.0.0.1:4173/
 *   node tools/screenshots.ts [baseUrl]
 *
 * Output: docs/images/*.png. Fresh browser profile, so the shots show a new visitor's view.
 */
import { chromium } from "@playwright/test";

const base = (process.argv[2] ?? "http://127.0.0.1:4173/").replace(/\/?$/, "/");
const out = new URL("../docs/images/", import.meta.url).pathname;

type Shot = {
  file: string;
  path: string;
  wait?: number;
  width?: number;
  height?: number;
  /** Button names to click, in order, before the picture. */
  clicks?: string[];
};

const shots: Shot[] = [
  { file: "home.png", path: "" },
  { file: "cube.png", path: "cube", wait: 2500, clicks: ["Scramble"] },
  { file: "solve.png", path: "solve", wait: 3000, clicks: ["Scramble", "Solve it"] },
  { file: "learn.png", path: "learn" },
  { file: "timer.png", path: "timer" },
  { file: "colors.png", path: "colors", wait: 1000 },
  {
    file: "phone-cube.png",
    path: "cube",
    wait: 2500,
    width: 393,
    height: 760,
    clicks: ["Scramble"],
  },
];

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
for (const s of shots) {
  const ctx = await browser.newContext({
    viewport: { width: s.width ?? 1440, height: s.height ?? 900 },
    deviceScaleFactor: s.width ? 2 : 1,
    isMobile: s.width !== undefined,
    hasTouch: s.width !== undefined,
  });
  const page = await ctx.newPage();
  await page.goto(base + s.path, { waitUntil: "load" });
  await page.waitForTimeout(s.wait ?? 1500);
  for (const name of s.clicks ?? []) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(2500);
  }
  await page.screenshot({ path: out + s.file });
  console.log("wrote", s.file);
  await ctx.close();
}
await browser.close();

/**
 * Writes docs/vision-accuracy.md from the scans that packages/vision/report just ran, and
 * fails if any group reads fewer cubes than the baseline (packages/vision/accuracy-baseline.json).
 * Run both with `npm run vision:report`.
 */
import fs from "node:fs";
import path from "node:path";

export interface VisionRow {
  name: string;
  /** Pictures the scan took. */
  pictures: number;
  /** The light was too low for corners, so the app asked for each side by itself. */
  oneByOne: boolean;
  finished: boolean;
  /** The whole cube read exactly right. */
  cube: boolean;
  /** The app is sure of its answer. */
  sure: boolean;
  ms: number;
}

const root = path.resolve(import.meta.dirname, "..");
const GROUPS = {
  corners: "Two corners, in a bright, even room",
  sixsides: "Six sides, with the light from one side",
  onesided: "Two corners, with the light from one side",
  real: "Real clips",
} as const;
type Group = keyof typeof GROUPS;
type Totals = Record<Group, { clips: number; cubes: number }>;

const yes = (b: boolean) => (b ? "yes" : "**no**");

function main(): void {
  const baselineFile = path.join(root, "packages/vision/accuracy-baseline.json");
  const totals = {} as Totals;
  const lines = [
    "# Vision accuracy",
    "",
    "Made by `npm run vision:report` (CI runs it too). Do not edit by hand.",
    "",
    "A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.",
  ];
  for (const [group, title] of Object.entries(GROUPS) as [Group, string][]) {
    const files = group === "real" ? ["real"] : [0, 1, 2, 3].map((n) => `${group}-${n}`);
    const parts = files.map(
      (f) =>
        JSON.parse(
          fs.readFileSync(path.join(root, "test-results/vision", `${f}.json`), "utf8"),
        ) as { rows: VisionRow[]; note: string },
    );
    const rows = parts.flatMap((p) => p.rows);
    const note = parts[0]!.note;
    const cubes = rows.filter((r) => r.cube).length;
    totals[group] = { clips: rows.length, cubes };
    lines.push("", `## ${title}`, "");
    lines.push(note || `${cubes} of ${rows.length} cubes read exactly right.`);
    if (rows.length === 0) continue;
    lines.push(
      "",
      "| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |",
      "| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |",
      ...rows.map(
        (r) =>
          `| ${r.name} | ${yes(r.finished)} | ${r.pictures}${r.oneByOne ? " (low light: one side at a time)" : ""} | ${yes(r.cube)} | ${yes(r.sure)} | ${r.ms.toFixed(1)} |`,
      ),
    );
  }
  fs.writeFileSync(path.join(root, "docs/vision-accuracy.md"), lines.join("\n") + "\n");
  for (const [group, t] of Object.entries(totals)) {
    console.log(`${group}: ${t.cubes} of ${t.clips} cubes right`);
  }
  if (process.env.UPDATE_BASELINE === "1") {
    fs.writeFileSync(baselineFile, `${JSON.stringify(totals, null, 2)}\n`);
    return;
  }
  const baseline = JSON.parse(fs.readFileSync(baselineFile, "utf8")) as Totals;
  for (const [group, was] of Object.entries(baseline) as [Group, Totals[Group]][]) {
    const now = totals[group];
    // Real clips are skipped without ffmpeg.
    if (group === "real" && now.clips < was.clips) continue;
    if (now.cubes < was.cubes) {
      console.error(
        `${GROUPS[group]}: ${now.cubes} cubes right, but the baseline is ${was.cubes}.`,
      );
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) main();

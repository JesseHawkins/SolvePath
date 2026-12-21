/** One quarter of a group of synthetic scans. VISION_PART says which (see vitest.config.ts). */
import { expect, test } from "vitest";
import { saveRows, syntheticRows } from "./rows";

const GROUPS = {
  /** What corner pictures are for: every side well lit. */
  corners: [{}, { lightFrom: "front", stickerColors: true }],
  /** The conditions of the first accuracy report (M2). */
  sixsides: [{ start: "faces" }, { lightFrom: "side" }],
  /** Hard: one side of the corner is dim, so the app asks for each side by itself. */
  onesided: [{}, { lightFrom: "side", stickerColors: true }],
} as const;

test("synthetic scans", { timeout: 600_000 }, () => {
  const part = process.env.VISION_PART!;
  const [group, quarter] = part.split("-") as [keyof typeof GROUPS, string];
  const [options, scene] = GROUPS[group];
  const rows = syntheticRows(options, scene, Number(quarter));
  saveRows(part, rows);
  expect(rows).toHaveLength(4);
});

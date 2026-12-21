import { defineConfig } from "vitest/config";

// The synthetic scans take minutes one after the other. So each quarter of each group is its
// own project, and they run side by side.
const PARTS = ["corners", "sixsides", "onesided"].flatMap((g) =>
  [0, 1, 2, 3].map((n) => `${g}-${n}`),
);

// The photo tests go first, alone: next to the synthetic scans, a small CI machine is too busy to
// finish them within their time limit.
// The accuracy report runs on its own (npm run vision:report), not with the unit tests.
export default defineConfig({
  test: {
    root: import.meta.dirname,
    projects: [
      {
        test: {
          name: "photos",
          include: ["corner-photos.report.ts", "real.report.ts"],
          sequence: { groupOrder: 0 },
        },
      },
      ...PARTS.map((part) => ({
        test: {
          name: part,
          include: ["synthetic.report.ts"],
          env: { VISION_PART: part },
          sequence: { groupOrder: 1 },
        },
      })),
    ],
  },
});

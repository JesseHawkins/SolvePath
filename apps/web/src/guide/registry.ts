/**
 * Every feature and every setting in the app has an entry in the Guide.
 *
 * Add the id here when you add a feature or setting, then add a heading
 * with the same `{#id}` to a file in docs/guide/. CI runs
 * `npm run check:guide`, which fails if any id here has no Guide heading,
 * or if the app links to a Guide anchor that doesn't exist.
 *
 * This file must stay import-free: the check script loads it directly.
 */

export const FEATURE_IDS = [
  "feature.home",
  "feature.guide",
  "feature.phone-layout",
  "feature.virtual-cube",
  "feature.inspect",
  "feature.marks",
  "cube.sound",
  "feature.scan",
  "scan.grip-lesson",
  "scan.light",
  "scan.review",
  "scan.net-editor",
  "scan.marking",
  "settings.cube-profiles",
  "help.popped-cube",
  "feature.scan-lab",
  "feature.scan-six-sides",
  "feature.diagnostics",
  "feature.solve",
  "solve.follow",
  "solve.from-scan",
  "solve.marks",
  "solve.remembered",
  "feature.patterns",
  "feature.practice",
  "feature.learn",
  "learn.lessons",
  "learn.drills",
  "learn.algs",
  "learn.my-algs",
  "learn.trainers",
  "feature.timer",
  "timer.start-stop",
  "timer.scrambles",
  "timer.penalties",
  "timer.stats",
  "timer.chart",
  "timer.sessions",
  "timer.phases",
  "timer.import-export",
  "solve.rescan",
  "solve.quick-check",
  "feature.benchmark",
] as const;

export const SETTINGS_KEYS = [
  "settings.appearance.theme",
  "settings.cube.arrows",
  "settings.cube.arrow-look",
  "settings.cube.look",
  "settings.scan.capture-mode",
  "settings.scan.method",
  "settings.scan.always-extra",
  "scan.data",
  "scan.corners",
  "scan.low-light",
  "settings.scan.camera",
  "settings.scan.flip",
  "settings.scan.mirror-preview",
  "settings.solve.method",
  "settings.solve.cross",
  "settings.timer.hold",
  "settings.timer.inspection",
  "settings.timer.sounds",
  "settings.timer.phases",
  "settings.timer.method",
  "settings.timer.scramble",
  "settings.timer.focus",
] as const;

export type FeatureId = (typeof FEATURE_IDS)[number];
export type SettingsKey = (typeof SETTINGS_KEYS)[number];

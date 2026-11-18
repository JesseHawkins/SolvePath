import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_PROFILE, FACES, facelets, type Face } from "@solvepath/cube-core";
import { hexToOklab, type Lab } from "../src/color";
import { expect, test } from "vitest";
import { cornerTemplate, fitCorner, sampleCorner, upsideDown, type Point } from "../src/corner";
import { CornerScanSession } from "../src/cornersession";
import { toLab } from "../src/image";
import { assembleTwoCorners, type CornerReading, type ExtraReading } from "../src/twocorner";

const KNOWN = Object.fromEntries(
  FACES.map((f) => [f, hexToOklab(DEFAULT_PROFILE.displayColors[DEFAULT_PROFILE.scheme[f]])]),
) as Record<Face, Lab>;

const DIR = path.resolve(import.meta.dirname, "../../test-fixtures/vision/photos");
const SCALE = 0.25;

function load(name: string, scale = SCALE) {
  const file = path.join(DIR, name);
  const [w, h] = execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    file,
  ])
    .toString()
    .trim()
    .split(",")
    .map(Number);
  const width = Math.round(w! * scale);
  const height = Math.round(h! * scale);
  const data = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      file,
      "-vf",
      `scale=${width}:${height}`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-",
    ],
    { maxBuffer: 1 << 28 },
  );
  return { width, height, data: new Uint8Array(data) };
}

/** Rough corner points (photo pixels, inside the crop) to start the finder from. */
const START: Record<string, { pts: Point[]; inverted: boolean }> = {
  "corner-1.jpg": {
    inverted: true,
    pts: [
      [431, 533],
      [391, 51],
      [666, 223],
      [856, 713],
      [446, 888],
      [41, 758],
      [71, 273],
    ].map(([x, y]) => ({ x: x!, y: y! })),
  },
  "corner-2.jpg": {
    inverted: false,
    pts: [
      [430, 390],
      [445, 50],
      [840, 190],
      [775, 660],
      [435, 860],
      [100, 670],
      [45, 175],
    ].map(([x, y]) => ({ x: x!, y: y! })),
  },
};

/** The owner's own reading of each face (by eye), each row left to right. */
const FACES_BY_EYE = ["OBWGWWYRB", "BWWBROYYR", "OBGYYRGYW", "YOYGOWBRG", "GOOOBYRGB", "RWORGBWGR"];
const turn = (f: string) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => f[i]).join("");
const turns = (f: string) => [f, turn(f), turn(turn(f)), turn(turn(turn(f)))];

function read(name: string): CornerReading {
  const s = START[name]!;
  const lab = toLab(load(name));
  let pts = s.pts.map((p) => ({ x: p.x * SCALE, y: p.y * SCALE }));
  // The finder starts from a Y-shaped guide; an upside-down photo's guide is the half-turned shape.
  if (s.inverted) pts = upsideDown(pts);
  const fit = fitCorner(lab, { template: pts });
  expect(fit?.inverted).toBe(s.inverted);
  const take = (m: boolean) => sampleCorner(lab, fit!, m).map((x) => x.color);
  return { normal: take(false), flipped: take(true) };
}

/** Named faces of a result, or undefined if no naming of its colors matches the owner's reading. */
function matchOwner(state: Uint8Array) {
  const letters = facelets(state);
  const faces = [0, 1, 2, 3, 4, 5].map((f) => letters.slice(f * 9, f * 9 + 9));
  const perms = (a: string[]): string[][] =>
    a.length <= 1
      ? [a]
      : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  const groups = ["U", "R", "F", "D", "L", "B"];
  return perms([..."WRYOBG"]).find((p) => {
    const named = faces.map((f) => f.map((l) => p[groups.indexOf(l)]).join(""));
    return named.every((f) => FACES_BY_EYE.some((eye) => turns(eye).includes(f)));
  });
}

/**
 * A camera-sized frame (480x270) with the photo's cube placed on the guide,
 * grey all round, like a user lining the cube up.
 */
function onGuide(name: string) {
  const W = 480;
  const H = 270;
  const guide = cornerTemplate(W, H);
  const edge = Math.hypot(guide[2]!.x - guide[0]!.x, guide[2]!.y - guide[0]!.y);
  const pts = START[name]!.pts;
  const reach =
    pts.slice(1).reduce((s, p) => s + Math.hypot(p.x - pts[0]!.x, p.y - pts[0]!.y), 0) / 6;
  const scale = (edge * 0.95) / reach;
  const photo = load(name, scale);
  const dx = Math.round(guide[0]!.x - pts[0]!.x * scale);
  const dy = Math.round(guide[0]!.y - pts[0]!.y * scale);
  const data = new Uint8Array(W * H * 4).fill(128);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x - dx;
      const sy = y - dy;
      if (sx < 0 || sy < 0 || sx >= photo.width || sy >= photo.height) continue;
      const from = (sy * photo.width + sx) * 4;
      data.set(photo.data.subarray(from, from + 4), (y * W + x) * 4);
    }
  }
  return { width: W, height: H, data };
}

test("a two-corner scan of real photos, frame by frame", { timeout: 300000 }, () => {
  const session = new CornerScanSession({ mirrored: false, knownColors: KNOWN });
  const grey = { width: 480, height: 270, data: new Uint8Array(480 * 270 * 4).fill(128) };
  const c1 = onGuide("corner-1.jpg");
  const c2 = onGuide("corner-2.jpg");
  const frames = [
    ...Array<typeof c1>(20).fill(c1),
    ...Array<typeof c1>(4).fill(grey),
    // Showing the first corner again doesn't count.
    ...Array<typeof c1>(20).fill(c1),
    ...Array<typeof c1>(4).fill(grey),
    ...Array<typeof c1>(20).fill(c2),
  ];
  const captures: number[] = [];
  const hints: string[] = [];
  let letters: string[] | null = null;
  frames.forEach((frame, i) => {
    const report = session.frame(toLab(frame), i * 100);
    if (report.captured) captures.push(i);
    letters ??= report.wantColors;
    if (hints.at(-1) !== report.hint) hints.push(report.hint);
  });
  console.log(JSON.stringify({ captures, hints }));
  // The guide for the second picture describes the owner's own second photo:
  // white on top, blue at the lower right, red at the lower left.
  expect(letters).toEqual(["white", "blue", "red"]);
  // Showing the first corner again is named as that, even as the brightening settles.
  expect(hints).toContain("same-corner");
  expect(hints).not.toContain("wrong-corner");
  expect(captures).toHaveLength(2);
  expect(captures[0]).toBeLessThan(20);
  expect(captures[1]).toBeGreaterThan(48);
  expect(session.step).toBe("done");
  const result = session.result();
  expect(result?.ok).toBe(true);
  if (result?.ok) expect(matchOwner(result.state)).toBeDefined();
});

test("two real corner photos give the cube the owner sees", { timeout: 120000 }, () => {
  const corners: [CornerReading, CornerReading] = [read("corner-1.jpg"), read("corner-2.jpg")];
  const result = assembleTwoCorners({ corners, mirrored: false });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  // Sure, with nothing in doubt: these are good pictures.
  expect(result.unsure).toBe(false);
  expect(result.doubtful).toEqual([]);
  const letters = facelets(result.state);
  const faces = [0, 1, 2, 3, 4, 5].map((f) => letters.slice(f * 9, f * 9 + 9));
  // Some naming of the 6 color groups must make every face match one of the owner's, up to a turn.
  const colors = "WRYOBG";
  const perms = (a: string[]): string[][] =>
    a.length <= 1
      ? [a]
      : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  const groups = ["U", "R", "F", "D", "L", "B"];
  const match = perms([...colors]).find((p) => {
    const named = faces.map((f) => f.map((l) => p[groups.indexOf(l)]).join(""));
    return named.every((f) => FACES_BY_EYE.some((eye) => turns(eye).includes(f)));
  });
  console.log(
    JSON.stringify({
      cost: result.cost,
      runnerUp: result.runnerUp,
      unsure: result.unsure,
      askFace: result.askFace,
      faces: faces.map((f) => f.join("")),
    }),
  );
  expect(match).toBeDefined();
});

test("a scan with fingers and washed-out light is not called sure", () => {
  const file = path.resolve(DIR, "../scans/fingers-and-glare.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { normal: string[][] };
  const [first, second] = data.normal.map((r) => r.map(hexToOklab)) as [Lab[], Lab[]];
  const result = assembleTwoCorners({
    corners: [
      { normal: first, flipped: first },
      { normal: second, flipped: second },
    ],
    mirrored: false,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.unsure).toBe(true);
  expect(result.doubtful.length).toBeGreaterThan(4);
  expect(result.askFace).not.toBeNull();
});

test("side light: unsure from the corners, sure and right after the extra sides", () => {
  const file = path.resolve(DIR, "../scans/side-light-extras.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
    confirmed: string;
    mirrored: boolean | "unknown";
    corners: [CornerReading, CornerReading];
    extras: ExtraReading[];
  };
  const corners = data.corners;
  const before = assembleTwoCorners({ corners, mirrored: data.mirrored, knownColors: KNOWN });
  expect(before.ok && before.unsure).toBe(true);
  const after = assembleTwoCorners({
    corners,
    extras: data.extras,
    mirrored: data.mirrored,
    knownColors: KNOWN,
  });
  expect(after.ok).toBe(true);
  if (!after.ok) return;
  expect(after.unsure).toBe(false);
  expect(facelets(after.state).join("")).toBe(data.confirmed);
});

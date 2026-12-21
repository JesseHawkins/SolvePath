import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  applyMoves,
  CENTER_STICKERS,
  DEFAULT_PROFILE,
  FACES,
  facelets,
  ORIENTATIONS,
  solvedState,
  type Face,
} from "@solvepath/cube-core";
import { hexToOklab, type Lab } from "../src/color";
import { bestProfile } from "../src/profile";
import { expect, test } from "vitest";
import { cornerTemplate, fitCorner, sampleCorner, upsideDown, type Point } from "../src/corner";
import { nameScannedColors } from "../src/check";
import { CornerScanSession, EXTRA_SHARE, tooDark } from "../src/cornersession";
import { toLab, type LabImage, type RgbaImage } from "../src/image";
import {
  assembleSixFaces,
  assembleTwoCorners,
  TOP_NEIGHBOR,
  type CornerReading,
  type ExtraReading,
} from "../src/twocorner";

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
  // A real cube in one piece is never called popped (M4).
  expect(result.ok && result.popped).toBeNull();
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
  // A real cube in one piece is never called popped (M4).
  expect(result.ok && result.popped).toBeNull();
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

test("too little light is noticed only in the scans with a dim side", () => {
  const scans = path.resolve(DIR, "../scans");
  const facesOf = (r: readonly (Lab | null)[]) => [r.slice(0, 9), r.slice(9, 18), r.slice(18, 27)];
  const dark = (file: string) => {
    const data = JSON.parse(fs.readFileSync(path.join(scans, file), "utf8")) as {
      corners?: CornerReading[];
      normal?: string[][];
    };
    const readings = data.corners
      ? data.corners.map((c) => c.normal)
      : data.normal!.map((r) => r.map(hexToOklab));
    return readings.some((r) => facesOf(r).some((f) => tooDark(f)));
  };
  expect(dark("screen-light-dim.json")).toBe(true);
  expect(dark("room-light-dim-top.json")).toBe(true);
  expect(dark("side-light-extras.json")).toBe(false);
  expect(dark("fingers-and-glare.json")).toBe(false);
});

test("the owner's good photos are not too dark", () => {
  for (const name of ["corner-1.jpg", "corner-2.jpg"]) {
    const reading = read(name).normal;
    for (let f = 0; f < 3; f++) expect(tooDark(reading.slice(f * 9, f * 9 + 9))).toBe(false);
  }
});

/** True if p is inside the polygon. */
function inside(p: Point, poly: readonly Point[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      hit = !hit;
    }
  }
  return hit;
}

/** A camera frame showing one face straight on in the square guide (cube body black). */
function flatFace(colors: readonly string[]) {
  const W = 480;
  const H = 270;
  const data = new Uint8Array(W * H * 4).fill(128);
  const side = H * EXTRA_SHARE;
  const x0 = (W - side) / 2;
  const y0 = (H - side) / 2;
  const cell = side / 3;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x - x0) / cell;
      const v = (y - y0) / cell;
      if (u < 0 || v < 0 || u >= 3 || v >= 3) continue;
      const at = (y * W + x) * 4;
      const inner = u % 1 > 0.08 && u % 1 < 0.92 && v % 1 > 0.08 && v % 1 < 0.92;
      const hex = inner ? colors[Math.floor(v) * 3 + Math.floor(u)]! : "#111111";
      data[at] = parseInt(hex.slice(1, 3), 16);
      data[at + 1] = parseInt(hex.slice(3, 5), 16);
      data[at + 2] = parseInt(hex.slice(5, 7), 16);
      data[at + 3] = 255;
    }
  }
  return { width: W, height: H, data };
}

/** Gives the same still picture for every frame. A fresh copy each time: the scan brightens it in place. */
function still(picture: RgbaImage): () => LabImage {
  const lab = toLab(picture);
  return () => ({ ...lab, L: lab.L.slice(), a: lab.a.slice(), b: lab.b.slice() });
}

test("too dark: switches to six sides, asks for each by its colors, and gets the cube", () => {
  // The owner's first corner photo with one side lit only a little, as with just a screen.
  const frame = onGuide("corner-1.jpg");
  const guide = cornerTemplate(frame.width, frame.height);
  const dim = [0, 3, 4, 5].map((i) => guide[i]!);
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (!inside({ x, y }, dim)) continue;
      const at = (y * frame.width + x) * 4;
      for (let k = 0; k < 3; k++) frame.data[at + k] = Math.round(frame.data[at + k]! * 0.55);
    }
  }
  const session = new CornerScanSession({ mirrored: false, knownColors: KNOWN });
  const dark = still(frame);
  for (let i = 0; i < 25 && session.step === "first"; i++) session.frame(dark(), i * 100);
  expect(session.step).toBe("faces");
  expect(session.lowLight).toBe(true);

  // A cube with the centers the session expects: find the hold from the first two it asks for.
  const scheme = DEFAULT_PROFILE.scheme;
  const hold = ORIENTATIONS.find((o) => {
    const held = applyMoves(solvedState(), o.rotation);
    const color = (f: Face) => scheme[FACES[Math.floor(held[CENTER_STICKERS[f]]! / 9)]!];
    return color(session.askFace!) === session.askColor && color("U") === session.askTopColor;
  })!;
  const cube = applyMoves(applyMoves(solvedState(), hold.rotation), [
    { family: "R", amount: 1 },
    { family: "U", amount: 3 },
    { family: "F", amount: 2 },
    { family: "L", amount: 1 },
    { family: "D", amount: 3 },
  ]);
  const truth = facelets(cube).map((l) => scheme[l]);
  const grey = still({ width: 480, height: 270, data: new Uint8Array(480 * 270 * 4).fill(128) });
  const asked: Face[] = [];
  let t = 10000;
  while (session.step === "faces" && asked.length < 6) {
    const face = session.askFace!;
    asked.push(face);
    // The asked colors are the real cube's: this face's center, and the side at its top.
    const base = FACES.indexOf(face) * 9;
    expect(session.askColor).toBe(truth[base + 4]);
    expect(session.askTopColor).toBe(truth[FACES.indexOf(TOP_NEIGHBOR[face]) * 9 + 4]);
    const hexes = truth.slice(base, base + 9).map((c) => DEFAULT_PROFILE.displayColors[c]);
    const image = still(flatFace(hexes));
    for (let i = 0; i < 25 && session.askFace === face; i++) session.frame(image(), (t += 100));
    for (let i = 0; i < 4; i++) session.frame(grey(), (t += 100));
  }
  expect([...asked].sort()).toEqual([...FACES].sort());
  expect(session.step).toBe("done");
  const result = session.result();
  expect(result?.ok).toBe(true);
  if (!result?.ok) return;
  const names = nameScannedColors(result.faceColors);
  expect(facelets(result.state).map((l) => names[l])).toEqual(truth);
});

test("the owner's six-sides scan after a dark corner: sure and right", () => {
  const file = path.resolve(DIR, "../scans/six-sides-after-dark.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
    confirmed: string;
    mirrored: boolean | "unknown";
    corners: CornerReading[];
    faces: Record<Face, (Lab | null)[]>;
  };
  const first = data.corners[0]!.normal;
  expect([0, 1, 2].some((f) => tooDark(first.slice(f * 9, f * 9 + 9)))).toBe(true);
  const result = assembleSixFaces({
    faces: data.faces,
    mirrored: data.mirrored,
    knownColors: KNOWN,
  });
  expect(result.ok && !result.unsure && result.doubtful.length === 0).toBe(true);
  if (result.ok) expect(facelets(result.state).join("")).toBe(data.confirmed);
});

test("the owner's top-light scan: right and sure from the corners alone", () => {
  const file = path.resolve(DIR, "../scans/top-light.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
    confirmed: string;
    mirrored: boolean | "unknown";
    corners: [CornerReading, CornerReading];
    extras: ExtraReading[];
  };
  expect(
    data.corners.some((c) => [0, 1, 2].some((f) => tooDark(c.normal.slice(f * 9, f * 9 + 9)))),
  ).toBe(false);
  for (const extras of [[], data.extras]) {
    const result = assembleTwoCorners({
      corners: data.corners,
      extras,
      mirrored: data.mirrored,
      knownColors: KNOWN,
    });
    expect(result.ok).toBe(true);
    // A real cube in one piece is never called popped (M4).
    expect(result.ok && result.popped).toBeNull();
    if (result.ok) expect(facelets(result.state).join("")).toBe(data.confirmed);
    // Sure either way: one doubtful square alone no longer asks for an extra side (M4).
    expect(result.ok && result.unsure).toBe(false);
  }
});

test("a moving phone light (bad on purpose): not sure, with many doubtful stickers", () => {
  const file = path.resolve(DIR, "../scans/moving-phone-light.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
    mirrored: boolean | "unknown";
    faces: Record<Face, (Lab | null)[]>;
  };
  const result = assembleSixFaces({
    faces: data.faces,
    mirrored: data.mirrored,
    knownColors: KNOWN,
  });
  expect(result.ok && result.unsure).toBe(true);
  expect(result.ok && result.doubtful.length).toBeGreaterThan(4);
});

test("the owner's cube (usual colors) is the usual cube in every right scan, not a new one", () => {
  const dir = path.resolve(DIR, "../scans");
  let checked = 0;
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as {
      confirmed?: string;
      mirrored: boolean | "unknown";
      corners: CornerReading[];
      extras?: ExtraReading[];
    };
    if (!data.confirmed || data.corners.length !== 2) continue;
    const corners = data.corners as [CornerReading, CornerReading];
    for (const knownColors of [undefined, KNOWN]) {
      const result = assembleTwoCorners({
        corners,
        extras: data.extras ?? [],
        mirrored: data.mirrored,
        ...(knownColors ? { knownColors } : {}),
      });
      if (!result.ok || facelets(result.state).join("") !== data.confirmed) continue;
      const fit = bestProfile(result.state, result.faceColors, [DEFAULT_PROFILE]);
      expect(fit?.profile.id, name).toBe("default");
      checked++;
    }
  }
  console.log(JSON.stringify({ usualCubeChecks: checked }));
  expect(checked).toBeGreaterThanOrEqual(4);
});

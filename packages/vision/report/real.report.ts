/** Real clips in packages/test-fixtures/vision, read by the live scan (needs ffmpeg). */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import type { VisionRow } from "../../../tools/vision-report";
import { CornerScanSession } from "../src/cornersession";
import { toLab } from "../src/image";
import { KNOWN, readRight, ROOT, saveRows } from "./rows";

const FIXTURES = path.join(ROOT, "packages/test-fixtures/vision");

interface FixtureMeta {
  scramble: string;
  cube: string;
  lighting: string;
  flipped: boolean;
  marked?: boolean;
}

const hasFfmpeg = () => spawnSync("ffmpeg", ["-version"]).status === 0;

/** Decodes a clip to 15 frames per second, short side 270 pixels, RGBA. */
function decode(clip: string): { width: number; height: number; frames: Uint8Array[] } {
  const probe = execFileSync("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height:stream_side_data=rotation",
    "-of",
    "json",
    clip,
  ]).toString();
  const info = JSON.parse(probe) as {
    streams: { width: number; height: number; side_data_list?: { rotation?: number }[] }[];
  };
  const s = info.streams[0]!;
  const rotated = Math.abs(s.side_data_list?.[0]?.rotation ?? 0) % 180 === 90;
  const [w0, h0] = rotated ? [s.height, s.width] : [s.width, s.height];
  const scale = 270 / Math.min(w0, h0);
  const width = Math.round((w0 * scale) / 2) * 2;
  const height = Math.round((h0 * scale) / 2) * 2;
  const raw = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      clip,
      "-vf",
      `fps=15,scale=${width}:${height}`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-",
    ],
    { maxBuffer: 1 << 30 },
  );
  const size = width * height * 4;
  const frames: Uint8Array[] = [];
  for (let o = 0; o + size <= raw.length; o += size) frames.push(raw.subarray(o, o + size));
  return { width, height, frames };
}

/** Reads a clip of a "Six sides" scan, as the recorder asks for it. */
function readClip(metaFile: string): VisionRow | null {
  const meta = JSON.parse(fs.readFileSync(path.join(FIXTURES, metaFile), "utf8")) as FixtureMeta;
  const base = metaFile.replace(/\.json$/, "");
  const clip = fs.readdirSync(FIXTURES).find((f) => f.startsWith(`${base}.`) && f !== metaFile);
  if (!clip) return null;
  const { width, height, frames } = decode(path.join(FIXTURES, clip));
  const scan = new CornerScanSession({
    mirrored: meta.flipped,
    knownColors: KNOWN,
    start: "faces",
  });
  let pictures = 0;
  let ms = 0;
  frames.forEach((data, i) => {
    if (scan.step === "done") return;
    const start = performance.now();
    if (scan.frame(toLab({ width, height, data }), (i * 1000) / 15).captured) pictures++;
    ms += performance.now() - start;
  });
  const result = scan.result();
  return {
    name: `${base} (${meta.cube}, ${meta.lighting}${meta.flipped ? ", flipped feed" : ""})`,
    pictures,
    oneByOne: false,
    finished: scan.step === "done",
    cube: readRight(result, meta.scramble),
    sure: result?.ok === true && !result.unsure && result.doubtful.length === 0,
    ms: ms / Math.max(1, frames.length),
  };
}

test("real clips", { timeout: 600_000 }, () => {
  const metas = fs.readdirSync(FIXTURES).filter((f) => f.endsWith(".json"));
  if (metas.length === 0) return saveRows("real", [], "No real clips yet.");
  if (!hasFfmpeg()) {
    const note = `ffmpeg isn't installed, so ${metas.length} real clips were skipped.`;
    return saveRows("real", [], note);
  }
  const rows = metas.map(readClip).filter((r) => r !== null);
  saveRows("real", rows);
  expect(rows.length).toBe(metas.length);
});

/**
 * Copies a video clip without the facts a phone hides in it.
 *
 * Phone clips can hold the place, the time, the phone's model, and sound. Test
 * clips go in a public repo, so only the picture is copied, and the copy is
 * checked before it's used.
 */
import { execFileSync } from "node:child_process";

/** Tags that only describe the file format, so they say nothing about a person. */
const HARMLESS = new Set([
  "major_brand",
  "minor_version",
  "compatible_brands",
  "handler_name",
  "vendor_id",
  "language",
  "encoder",
  "duration",
]);

interface Tagged {
  codec_type?: string;
  tags?: Record<string, string>;
}
export interface Probe {
  format?: Tagged;
  streams?: Tagged[];
}

/** What is left in a clip that shouldn't be: hidden facts, sound, or data tracks. */
export function leftovers(probe: Probe): string[] {
  const streams = probe.streams ?? [];
  const tags = [probe.format, ...streams].flatMap((part) => Object.keys(part?.tags ?? {}));
  return [
    ...tags.filter((tag) => !HARMLESS.has(tag.toLowerCase())).map((tag) => `tag "${tag}"`),
    ...streams
      .filter((s) => s.codec_type !== "video")
      .map((s) => `track "${s.codec_type ?? "unknown"}"`),
  ];
}

/** Copies only the picture from one file to another. Needs ffmpeg. */
export function copyPictureOnly(from: string, to: string): void {
  const flags = "-map 0:v:0 -map_metadata -1 -map_metadata:s -1 -map_chapters -1 -c copy";
  execFileSync("ffmpeg", ["-v", "error", "-n", "-i", from, ...flags.split(" "), to]);
}

export function probeClip(file: string): Probe {
  const args = ["-v", "error", "-show_format", "-show_streams", "-of", "json", file];
  return JSON.parse(execFileSync("ffprobe", args, { encoding: "utf8" })) as Probe;
}

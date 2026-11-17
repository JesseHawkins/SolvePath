/** Runs a scripted scan through a scan session, for tests and the accuracy report. */
import type { CubeState } from "@solvepath/cube-core";
import { guideTarget, searchArea } from "../guide";
import { toLab } from "../image";
import { ScanSession, type FrameReport, type SessionOptions } from "../session";
import { DEFAULT_SCENE, renderScene } from "./render";
import { gripAndSpin, type ScriptOptions } from "./script";

export function runSyntheticScan(state: CubeState, script: ScriptOptions, session: SessionOptions) {
  const fps = script.fps ?? 15;
  const frames = gripAndSpin(state, { ...script, fps }).frames;
  const scan = new ScanSession(session);
  const width = script.scene?.width ?? DEFAULT_SCENE.width;
  const height = script.scene?.height ?? DEFAULT_SCENE.height;
  const target = guideTarget(width, height);
  const area = searchArea(target);
  const region = { x: area.x - 4, y: area.y - 4, width: area.width + 8, height: area.height + 8 };
  const captures: string[] = [];
  const reports: (FrameReport & { phase: string })[] = [];
  let ms = 0;
  frames.forEach((frame, i) => {
    const image = renderScene(frame.scene);
    const t = Date.now();
    const report = scan.frame(toLab(image, region), target, (i * 1000) / fps);
    ms += Date.now() - t;
    reports.push({ ...report, phase: frame.phase });
    if (report.captured) captures.push(`${report.captured}@${frame.phase}`);
    // Manual mode: press Space as soon as it says it's ready.
    if (report.state === "ready") scan.requestCapture();
  });
  return { scan, captures, reports, result: scan.result(), msPerFrame: ms / frames.length };
}

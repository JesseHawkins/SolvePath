/**
 * The controls around the cube: marks, look, arrows and sound (`CubeTools`, which pages place
 * themselves), and the buttons that sit on the cube (whole-cube turns, Inspect).
 */
import { Fragment, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatMove, parseAlg, type Move } from "@solvepath/cube-core";
import { GuideLink } from "../guide/GuideLink";
import {
  ARROW_CLEAR_RANGE,
  ARROW_LOOKS,
  CUBE_LOOKS,
  useCubeSettings,
  type ArrowLook,
  type CubeLook,
} from "../settings/cubeSettings";
import { MARK_COLORS, MARK_PATTERNS, MARK_TARGETS, markColorHex, useMarks } from "./marks";
import {
  canShareSound,
  canUseMic,
  groupLevels,
  holdSound,
  PIECE_GROUPS,
  useSound,
  type PieceGroup,
} from "./sound";
import { RotationIcon } from "./RotationIcon";
import { hasWebGL } from "./device";

const toolButton = "min-h-11 rounded-xl px-3 font-semibold";
const toolOff = "border-2 border-line bg-raised text-text hover:bg-border";
const toolOn = "border-2 border-accent-line bg-accent text-on-accent";

/**
 * Mark pieces, the look, the arrows, and (for the UV look) the sound. Pages put it under
 * the cube on a computer, and lower down on a phone so the cube and its buttons fit.
 */
export function CubeTools() {
  const { t } = useTranslation();
  const [webgl] = useState(hasWebGL);
  const look = useCubeSettings((s) => s.look);
  const setLook = useCubeSettings((s) => s.setLook);
  const marking = useMarks((s) => s.marking);
  const onMarking = useMarks((s) => s.setMarking);
  if (!webgl) return null;
  return (
    <div className="sp-card flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={marking}
          onClick={() => onMarking(!marking)}
          className={`${toolButton} ${marking ? toolOn : toolOff}`}
        >
          {t("cube.marks.button")}
        </button>
        <label className="flex items-center gap-2 text-sm">
          <span className="font-semibold">
            <GuideLink anchor="settings.cube.look">{t("cube.look.label")}</GuideLink>
          </span>
          <select
            value={look}
            onChange={(e) => setLook(e.target.value as CubeLook)}
            className="sp-field px-2"
          >
            {CUBE_LOOKS.map((l) => (
              <option key={l} value={l}>
                {t(`cube.look.${l}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ArrowLookPicker />
      {marking && <MarkBar />}
      {look === "uv" && <SoundBar />}
    </div>
  );
}

/** What the turn arrows are made of, and how see-through. */
function ArrowLookPicker() {
  const { t } = useTranslation();
  const arrowLook = useCubeSettings((s) => s.arrowLook);
  const setArrowLook = useCubeSettings((s) => s.setArrowLook);
  const clear = useCubeSettings((s) => s.arrowClear);
  const setClear = useCubeSettings((s) => s.setArrowClear);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <span className="font-semibold">
          <GuideLink anchor="settings.cube.arrow-look">{t("cube.arrowLook.label")}</GuideLink>
        </span>
        <select
          value={arrowLook}
          onChange={(e) => setArrowLook(e.target.value as ArrowLook)}
          className="sp-field px-2"
        >
          {ARROW_LOOKS.map((l) => (
            <option key={l} value={l}>
              {t(`cube.arrowLook.${l}`)}
            </option>
          ))}
        </select>
      </label>
      {arrowLook === "see-through" && (
        <label className="flex items-center gap-2">
          <span>{t("cube.arrowLook.clear")}</span>
          <input
            type="range"
            min={ARROW_CLEAR_RANGE[0]}
            max={ARROW_CLEAR_RANGE[1]}
            step={0.05}
            value={clear}
            onChange={(e) => setClear(Number(e.target.value))}
            className="min-h-11 accent-accent"
          />
        </label>
      )}
    </div>
  );
}

function MarkBar() {
  const { t } = useTranslation();
  const { color, pattern, target, setColor, setPattern, setTarget, clear } = useMarks();
  const count = useMarks((s) => Object.keys(s.marks).length);
  const group = "flex flex-wrap items-center gap-1.5";
  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border border-border bg-bg p-3 text-sm"
      data-testid="mark-bar"
    >
      <p>
        {t("cube.marks.hint")} <GuideLink anchor="feature.marks">{t("nav.guide")}</GuideLink>
      </p>
      <div role="group" aria-label={t("cube.marks.what")} className={group}>
        <span className="font-semibold">{t("cube.marks.what")}</span>
        {MARK_TARGETS.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={target === x}
            onClick={() => setTarget(x)}
            className={`${toolButton} ${target === x ? toolOn : toolOff}`}
          >
            {t(`cube.marks.target.${x}`)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("cube.marks.color")} className={group}>
        <span className="font-semibold">{t("cube.marks.color")}</span>
        {MARK_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={color === c}
            aria-label={t(`cube.marks.colors.${c}`)}
            title={t(`cube.marks.colors.${c}`)}
            onClick={() => setColor(c)}
            className={`size-11 rounded-full border-4 ${color === c ? "border-focus" : "border-border"}`}
            style={{ background: markColorHex(c) }}
          />
        ))}
      </div>
      <div role="group" aria-label={t("cube.marks.pattern")} className={group}>
        <span className="font-semibold">{t("cube.marks.pattern")}</span>
        {MARK_PATTERNS.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={pattern === x}
            onClick={() => setPattern(x)}
            className={`${toolButton} ${pattern === x ? toolOn : toolOff}`}
          >
            {t(`cube.marks.patterns.${x}`)}
          </button>
        ))}
      </div>
      <div>
        <button
          type="button"
          onClick={clear}
          disabled={count === 0}
          className={`${toolButton} ${toolOff} disabled:opacity-60`}
        >
          {t("cube.marks.clear")}
        </button>
      </div>
    </div>
  );
}

function SoundBar() {
  const { t } = useTranslation();
  const { source, problem, part, listen, play, stop } = useSound();
  // Stop listening when no cube is on screen any more.
  useEffect(() => holdSound(), []);
  const playing = source === "check" || source === "song";
  let status: string;
  if (problem) status = t(`cube.sound.problem.${problem}`);
  else if (playing && part) status = t(`cube.sound.part.${part}`);
  else if (source === "mic" || source === "shared") status = t(`cube.sound.on.${source}`);
  else status = t("cube.sound.off");
  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border border-border bg-bg p-3 text-sm"
      data-testid="sound-bar"
      data-source={source}
      data-part={part ?? ""}
    >
      <p className="font-semibold">
        <GuideLink anchor="cube.sound">{t("cube.sound.title")}</GuideLink>
      </p>
      <div className="flex flex-wrap gap-2">
        {canUseMic() && (
          <button
            type="button"
            aria-pressed={source === "mic"}
            onClick={() => void listen("mic")}
            className={`${toolButton} ${source === "mic" ? toolOn : toolOff}`}
          >
            {t("cube.sound.mic")}
          </button>
        )}
        {canShareSound() && (
          <button
            type="button"
            aria-pressed={source === "shared"}
            onClick={() => void listen("shared")}
            className={`${toolButton} ${source === "shared" ? toolOn : toolOff}`}
          >
            {t("cube.sound.shared")}
          </button>
        )}
      </div>
      <p className="font-semibold">{t("cube.sound.tests")}</p>
      <div className="flex flex-wrap gap-2">
        {(["check", "song"] as const).map((sound) => (
          <button
            key={sound}
            type="button"
            aria-pressed={source === sound}
            onClick={() => void play(sound)}
            className={`${toolButton} ${source === sound ? toolOn : toolOff}`}
          >
            {t(`cube.sound.play.${sound}`)}
          </button>
        ))}
        {source !== "off" && (
          <button type="button" onClick={stop} className={`${toolButton} ${toolOff}`}>
            {t("cube.sound.stop")}
          </button>
        )}
      </div>
      <p aria-live="polite" className="text-muted">
        {status}
      </p>
      {source !== "off" && <SoundMeter />}
    </div>
  );
}

/** Three bars: how loud the low, middle, and high notes are, and what each moves. */
function SoundMeter() {
  const { t } = useTranslation();
  const [levels, setLevels] = useState<Record<PieceGroup, number>>({
    corners: 0,
    edges: 0,
    centers: 0,
  });
  useEffect(() => {
    const timer = setInterval(() => setLevels({ ...groupLevels() }), 100);
    return () => clearInterval(timer);
  }, []);
  return (
    <div
      className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1"
      data-testid="sound-meter"
    >
      {(Object.keys(PIECE_GROUPS) as PieceGroup[]).map((g) => (
        <Fragment key={g}>
          <span>{t(`cube.sound.group.${g}`)}</span>
          <div
            className="h-3 overflow-hidden rounded-full bg-raised"
            role="meter"
            aria-label={t(`cube.sound.group.${g}`)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(levels[g] * 100)}
            data-group={g}
          >
            <div
              className="h-full bg-accent"
              style={{ width: `${Math.round(levels[g] * 100)}%` }}
            />
          </div>
        </Fragment>
      ))}
    </div>
  );
}

const WHOLE_CUBE_MOVES = parseAlg("x x' y y' z z'");

/**
 * Whole-cube turn buttons along the bottom of the view. These are the only
 * way to turn the whole cube by touch or mouse; swipes only turn layers.
 */
export function WholeCubeBar({ onMove }: { onMove: (move: Move) => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t("cube.buttons.rotation.title")}
      // Keep presses from starting a swipe on the cube underneath.
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-x-2 bottom-2 flex justify-center gap-1.5"
    >
      {WHOLE_CUBE_MOVES.map((move) => {
        const name = formatMove(move);
        return (
          <button
            key={name}
            type="button"
            aria-label={t("cube.turn", { move: name })}
            onClick={() => onMove(move)}
            className="flex min-h-11 w-12 flex-col items-center justify-center rounded-xl border-2 border-accent bg-surface/90 py-0.5 font-mono text-xs font-semibold text-accent hover:bg-raised"
          >
            <RotationIcon move={move} />
            {name}
          </button>
        );
      })}
    </div>
  );
}

export function InspectControls({
  inspecting,
  onToggle,
}: {
  inspecting: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <button
        type="button"
        aria-pressed={inspecting}
        onClick={onToggle}
        // Keep the press from starting a swipe on the cube underneath.
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute right-3 top-3 min-h-11 rounded-xl px-4 font-semibold ${
          inspecting
            ? "border-2 border-accent-line bg-accent text-on-accent"
            : "border-2 border-line bg-raised text-text hover:bg-border"
        }`}
      >
        {t("cube.inspect")}
      </button>
      {inspecting && (
        <p
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 max-w-[50%] rounded-xl bg-bg/85 px-3 py-2 text-sm"
        >
          {t("cube.inspectHint")}
        </p>
      )}
    </>
  );
}

/**
 * The 3D cube.
 *
 * Draws a cube from a store (store.ts), plays each turn as a short
 * animation, and can highlight a face and show a "turn this way" arrow.
 * Marks (marks.ts) ride on the pieces, and the cube can be drawn in a few
 * looks (cubeSettings.ts), one of which moves to music (sound.ts).
 * When `interactive`, you can turn it by swiping (swipe.ts) or with the
 * keyboard (keys.ts).
 *
 * Drawing is done straight on three.js objects inside one react-three-fiber
 * canvas, so a turn never makes React redraw the page. The canvas only
 * draws when something changes, to save battery.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import * as THREE from "three";
import {
  applyMove,
  CUBE_BODY_COLOR,
  colorAt,
  faceletString,
  formatMove,
  parseAlg,
  moveTurn,
  STICKERS,
  stickerIndexAt,
  type CubeProfile,
  type CubeState,
  type Move,
  type Vec3,
} from "@solvepath/cube-core";
import { GuideLink } from "../guide/GuideLink";
import {
  ARROW_CLEAR_RANGE,
  ARROW_LOOKS,
  CUBE_LOOKS,
  useCubeSettings,
  type ArrowLook,
  type CubeLook,
} from "../settings/cubeSettings";
import { CUBE_DRAWING } from "../theme/tokens";
import { useActiveProfile } from "../settings/profiles";
import { useThemeTokens } from "../theme/useThemeTokens";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  arcDirection,
  arcPoint,
  arrowFor,
  CAMERA_POSITION,
  type ArcArrow,
  type ArrowStyle,
  type FaceArrow,
} from "./arrow";
import { loadKeyMoves } from "./keys";
import { LessonStage, type LessonCamera } from "./lesson";
import {
  MARK_COLORS,
  MARK_PATTERNS,
  MARK_TARGETS,
  markColorHex,
  markedPlaces,
  useMarks,
  type Mark,
  type Marks,
} from "./marks";
import {
  BAND_COUNT,
  canShareSound,
  canUseMic,
  groupLevel,
  groupLevels,
  holdSound,
  PIECE_GROUPS,
  readBands,
  useSound,
  type PieceGroup,
} from "./sound";
import { RotationIcon } from "./RotationIcon";
import type { CubeStore } from "./store";
import { isArrowKey, KEY_CURSOR_START, nextPlace, stickerPoint } from "./keyCursor";
import { moveForSwipe } from "./swipe";

const QUARTER_TURN_MS = 280;
const HALF_TURN_MS = 420;
/**
 * The canvas only draws when something changes, so the first frame of a
 * turn can come after a long idle gap. Capping each frame's time step keeps
 * that gap from finishing the turn in one frame.
 */
const MAX_FRAME_MS = 50;
const SWIPE_PX = 14;
const DIM = 0.4;

export interface CubeViewProps {
  store: CubeStore;
  /** Text for screen readers, like "Virtual cube". */
  label: string;
  /** Id of an element that explains how to use the cube. */
  describedBy?: string;
  profile?: CubeProfile;
  /**
   * Makes the layers this move turns stand out by dimming the rest. A face
   * move highlights that face; whole-cube rotations dim nothing.
   */
  highlightMove?: Move | null;
  /** Shows an arrow for this move. */
  arrow?: Move | null;
  /** Straight arrows on the moving section, or circles on the turning face. */
  arrowStyle?: ArrowStyle;
  /** Lets the user turn the cube by swiping or with the keyboard. */
  interactive?: boolean;
  /** Marks shown on top of the user's own, like the pieces a solve step works on. */
  autoMarks?: Marks;
  /**
   * A lesson scene (lesson.tsx): its own camera and things around the cube (a hand, a
   * phone), with a soft room behind. Lessons have no Inspect button: they're pictures.
   */
  lesson?: { camera: LessonCamera; props: ReactNode };
}

interface Bridge {
  pick: (clientX: number, clientY: number) => number | null;
  project: (point: Vec3) => { x: number; y: number };
  /** Spins the view (not the cube) by a drag of dx, dy pixels. */
  rotateView: (dx: number, dy: number) => void;
  /** The cube as drawn right now (it can be a turn behind the store). */
  shown: () => CubeState;
}

/** The keyboard marking cursor: a ring on the sticker, and words for screen readers. */
function KeyCursorRing({ place, at }: { place: number; at: { x: number; y: number } }) {
  const { t } = useTranslation();
  const info = STICKERS[place]!;
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-lg ring-4 ring-focus"
        style={{ left: at.x, top: at.y }}
        data-testid="key-cursor"
      />
      <span role="status" className="sr-only">
        {t("cube.marks.cursor", {
          side: t(`cube.marks.sides.${info.face as "U" | "F" | "R"}`),
          row: info.row + 1,
          col: info.col + 1,
        })}
      </span>
    </>
  );
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CubeView({
  store,
  label,
  describedBy,
  profile: profileProp,
  highlightMove = null,
  arrow = null,
  arrowStyle = "section",
  interactive = false,
  autoMarks,
  lesson,
}: CubeViewProps) {
  const [webgl] = useState(hasWebGL);
  // Drawn in the colors of the cube in use, unless a page asks for others.
  const active = useActiveProfile();
  const profile = profileProp ?? active;
  const bridge = useRef<Bridge | null>(null);
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    sticker: number | null;
    done: boolean;
    moved: boolean;
  }>(null);
  // Mark mode: a tap marks a piece instead of a swipe turning a layer (see CubeTools).
  const marking = useMarks((s) => s.marking);
  // Leaving the page ends mark mode.
  useEffect(() => () => useMarks.getState().setMarking(false), []);
  const look = useCubeSettings((s) => s.look);
  const userMarks = useMarks((s) => s.marks);
  const marks = useMemo(() => ({ ...userMarks, ...autoMarks }), [userMarks, autoMarks]);
  const marked = useStore(store, (s) => markedPlaces(s.state, marks).join(" "));
  // Every finger (or mouse) touching the cube, by pointer id.
  const fingers = useRef(new Set<number>());
  // Inspect mode: dragging spins the view freely. Moves still use the normal view.
  const [inspecting, setInspecting] = useState(false);
  // False while the view is turned away from normal (inspecting, or gliding back).
  const [viewHome, setViewHome] = useState(true);
  const [keyMoves, setKeyMoves] = useState<ReadonlyMap<string, Move> | null>(null);
  // True once the 3D scene is up and swipes can find stickers.
  const [ready, setReady] = useState(false);
  const facelets = useStore(store, (s) => faceletString(s.state));

  useEffect(() => {
    if (!interactive) return;
    let live = true;
    void loadKeyMoves().then((moves) => live && setKeyMoves(moves));
    return () => {
      live = false;
    };
  }, [interactive]);

  // Marking by keyboard: a cursor the arrow keys move, and Enter or Space to mark.
  const [keyCursorAt, setKeyCursorAt] = useState<{
    place: number;
    at: { x: number; y: number };
  } | null>(null);
  const keyCursor = marking && viewHome ? (keyCursorAt?.place ?? null) : null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && inspecting) {
      setInspecting(false);
      return;
    }
    if (marking && viewHome && bridge.current && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const { project } = bridge.current;
      const at = keyCursor ?? KEY_CURSOR_START;
      const show = (place: number) => setKeyCursorAt({ place, at: project(stickerPoint(place)) });
      if (isArrowKey(e.key)) {
        e.preventDefault();
        show(keyCursor === null ? at : nextPlace(at, e.key, project));
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        show(at);
        useMarks.getState().tap(bridge.current.shown(), at);
        return;
      }
    }
    if (!interactive || !keyMoves || e.ctrlKey || e.metaKey || e.altKey) return;
    const move = keyMoves.get(e.code);
    if (!move) return;
    e.preventDefault();
    store.getState().doMoves([move]);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!bridge.current) return;
    if (!marking && !inspecting && (!interactive || !viewHome)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.add(e.pointerId);
    if (fingers.current.size > 1) {
      // A second finger: do nothing until every finger is up, so a stray touch can't turn a layer.
      swipe.current = null;
      return;
    }
    // Only layers turn by swiping. Whole-cube turns are the buttons at the bottom.
    // While marking, a tap can mark any sticker you can see, even while inspecting.
    const sticker = inspecting && !marking ? null : bridge.current.pick(e.clientX, e.clientY);
    if (!inspecting && sticker === null) return;
    swipe.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      sticker,
      done: false,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const s = swipe.current;
    if (!s || s.done || s.id !== e.pointerId || !bridge.current) return;
    if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) >= SWIPE_PX) s.moved = true;
    if (inspecting) {
      bridge.current.rotateView(e.clientX - s.x, e.clientY - s.y);
      s.x = e.clientX;
      s.y = e.clientY;
      return;
    }
    const drag = { x: e.clientX - s.x, y: e.clientY - s.y };
    if (s.sticker === null || Math.hypot(drag.x, drag.y) < SWIPE_PX) return;
    s.done = true;
    // While marking, a drag does nothing (so a slip never turns the cube).
    if (marking) return;
    store.getState().doMoves([moveForSwipe(s.sticker, drag, bridge.current.project)]);
  };

  const endSwipe = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    const s = swipe.current;
    if (s?.id !== e.pointerId) return;
    swipe.current = null;
    if (e.type === "pointerup" && marking && !s.moved && s.sticker !== null && bridge.current) {
      useMarks.getState().tap(bridge.current.shown(), s.sticker);
    }
  };

  return (
    <>
      {/* role="application" is the ARIA role for a custom widget that handles its own keys
        and pointer gestures. jsx-a11y doesn't count it as interactive, so we tell it. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        role="application"
        aria-label={label}
        aria-describedby={describedBy}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={interactive || marking ? 0 : -1}
        data-testid="cube-view"
        data-facelets={facelets}
        data-ready={ready}
        data-inspecting={inspecting}
        data-view-home={viewHome}
        data-look={look}
        data-marking={marking}
        data-marked={marked}
        data-key-cursor={keyCursor ?? undefined}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        // On a phone the cube is shorter than it is wide, so the buttons fit on screen with it.
        className={`relative aspect-square w-full touch-none select-none rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-focus max-md:aspect-auto max-md:h-[min(calc(100vw-2rem),40dvh)] ${
          inspecting ? "cursor-grab active:cursor-grabbing" : marking ? "cursor-crosshair" : ""
        }`}
      >
        {webgl ? (
          <Canvas
            frameloop="demand"
            dpr={[1, 2]}
            camera={{ position: [...(lesson?.camera.position ?? CAMERA_POSITION)], fov: 32 }}
            gl={{ antialias: true, powerPreference: "high-performance", stencil: true }}
          >
            <CubeScene
              store={store}
              profile={profile}
              highlightMove={highlightMove}
              arrow={arrow}
              arrowStyle={arrowStyle}
              bridgeRef={bridge}
              onReady={setReady}
              inspecting={inspecting}
              onViewHome={setViewHome}
              marks={marks}
              look={look}
              aimed={Boolean(lesson)}
            />
            {lesson && (
              <>
                <LessonStage camera={lesson.camera} />
                {lesson.props}
              </>
            )}
          </Canvas>
        ) : (
          <NoWebGL />
        )}
        {webgl && ready && !lesson && (
          <InspectControls inspecting={inspecting} onToggle={() => setInspecting((v) => !v)} />
        )}
        {webgl && ready && interactive && (
          <WholeCubeBar onMove={(move) => store.getState().doMoves([move])} />
        )}
        {keyCursor !== null && keyCursorAt && (
          <KeyCursorRing place={keyCursorAt.place} at={keyCursorAt.at} />
        )}
      </div>
    </>
  );
}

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
function WholeCubeBar({ onMove }: { onMove: (move: Move) => void }) {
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

function InspectControls({ inspecting, onToggle }: { inspecting: boolean; onToggle: () => void }) {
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

function NoWebGL() {
  const { t } = useTranslation();
  return (
    <p data-testid="cube-no-webgl" className="grid h-full place-items-center p-6 text-center">
      {t("cube.noWebgl")}
    </p>
  );
}

interface SceneProps {
  store: CubeStore;
  profile: CubeProfile;
  highlightMove: Move | null;
  arrow: Move | null;
  arrowStyle: ArrowStyle;
  bridgeRef: RefObject<Bridge | null>;
  onReady: (ready: boolean) => void;
  inspecting: boolean;
  onViewHome: (home: boolean) => void;
  marks: Marks;
  look: CubeLook;
  /** True if something else points the camera (a lesson). */
  aimed: boolean;
}

/** Draws one mark (a ring, stripes, or a dot) as a picture to lay on a sticker. */
function markTexture(mark: Mark): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const color = markColorHex(mark.color);
  const edge = mark.color === "black" ? CUBE_DRAWING.markEdgeLight : CUBE_DRAWING.markEdge;
  const box = (inset: number) => {
    ctx.beginPath();
    ctx.roundRect(inset, inset, size - 2 * inset, size - 2 * inset, 22);
  };
  const ringWidth = mark.pattern === "ring" ? 18 : 11;
  box(4 + ringWidth / 2);
  ctx.lineWidth = ringWidth + 8;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.lineWidth = ringWidth;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (mark.pattern === "stripes") {
    ctx.save();
    box(14);
    ctx.clip();
    for (let k = -size; k < size * 2; k += 30) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k - size, size);
      ctx.lineWidth = 14;
      ctx.strokeStyle = edge;
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.restore();
  } else if (mark.pattern === "dot") {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 26, 0, Math.PI * 2);
    ctx.fillStyle = edge;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 21, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A rounded outline the size of a sticker, for the wireframe look. */
function roundedOutline(size: number, radius: number, width: number): THREE.ShapeGeometry {
  const path = (h: number, r: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-h + r, -h);
    shape.lineTo(h - r, -h);
    shape.quadraticCurveTo(h, -h, h, -h + r);
    shape.lineTo(h, h - r);
    shape.quadraticCurveTo(h, h, h - r, h);
    shape.lineTo(-h + r, h);
    shape.quadraticCurveTo(-h, h, -h, h - r);
    shape.lineTo(-h, -h + r);
    shape.quadraticCurveTo(-h, -h, -h + r, -h);
    return shape;
  };
  const outer = path(size / 2, radius);
  outer.holes.push(path(size / 2 - width, Math.max(0.01, radius - width)));
  return new THREE.ShapeGeometry(outer, 4);
}

/** The UV look: which sound band lights each side (low notes on U, high on B). */
const SIDE_BANDS = [2, 7, 13, 20, 28, 37];
const RING_BARS = BAND_COUNT * 2;
const BAR_RADIUS = 2.3;
const BAR_LONGEST = 0.65;

/** The cube's three.js objects: 26 plastic bodies and 54 stickers, each with a home transform. */
function buildCube() {
  const group = new THREE.Group();
  const bodyGeometry = new THREE.BoxGeometry(0.97, 0.97, 0.97);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: CUBE_BODY_COLOR, roughness: 0.7 });
  const bodies: THREE.Mesh[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        mesh.position.set(x, y, z);
        mesh.userData = {
          cubie: [x, y, z],
          home: mesh.position.clone(),
          homeQ: new THREE.Quaternion(),
        };
        bodies.push(mesh);
        group.add(mesh);
      }
    }
  }
  // Edges of each piece, for the glass, wireframe, and UV looks. They ride with the piece.
  const edgeGeometry = new THREE.EdgesGeometry(bodyGeometry);
  const edgeMaterial = new THREE.LineBasicMaterial({ transparent: true });
  for (const body of bodies) {
    const lines = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    lines.visible = false;
    body.add(lines);
  }
  const stickerGeometry = roundedSquare(0.86, 0.13);
  const outlineGeometry = roundedOutline(0.86, 0.13, 0.09);
  const markGeometry = new THREE.PlaneGeometry(0.98, 0.98);
  const stickers = STICKERS.map((s) => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.45 });
    const mesh = new THREE.Mesh(stickerGeometry, material);
    // The mark on this sticker (if any), just above it.
    const mark = new THREE.Mesh(
      markGeometry,
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    mark.position.z = 0.006;
    mark.visible = false;
    mark.renderOrder = 2;
    mesh.add(mark);
    const n = new THREE.Vector3(...s.normal);
    mesh.position.set(...s.cubie).addScaledVector(n, 0.488);
    mesh.quaternion.setFromUnitVectors(Z, n);
    mesh.userData = {
      sticker: s.index,
      cubie: s.cubie,
      home: mesh.position.clone(),
      homeQ: mesh.quaternion.clone(),
    };
    group.add(mesh);
    return mesh;
  });
  // The UV look's ring of sound bars, around the cube and facing the camera.
  const bars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 0.02),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    RING_BARS,
  );
  const barColor = new THREE.Color();
  for (let i = 0; i < RING_BARS; i++) {
    bars.setColorAt(i, barColor.setHSL((i / RING_BARS + 0.75) % 1, 1, 0.55));
  }
  bars.visible = false;
  return {
    group,
    bodies,
    stickers,
    bars,
    bodyGeometry,
    bodyMaterial,
    edgeGeometry,
    edgeMaterial,
    stickerGeometry,
    outlineGeometry,
    markGeometry,
  };
}
type CubeParts = ReturnType<typeof buildCube>;

/** One picture per kind of mark, made when first needed. */
function markTextureFrom(textures: Map<string, THREE.CanvasTexture>, mark: Mark) {
  const key = `${mark.color}/${mark.pattern}`;
  const known = textures.get(key);
  if (known) return known;
  const made = markTexture(mark);
  textures.set(key, made);
  return made;
}

/** Sets what the plastic, the stickers, and the edges are made of. */
function applyLook(cube: CubeParts, look: CubeLook) {
  const body = cube.bodyMaterial;
  const showBodies =
    look === "standard" || look === "white-core" || look === "glass" || look === "uv";
  body.color.set(
    look === "white-core"
      ? CUBE_DRAWING.whiteCore
      : look === "glass"
        ? CUBE_DRAWING.glass
        : look === "uv"
          ? CUBE_DRAWING.uvBody
          : CUBE_BODY_COLOR,
  );
  body.transparent = look === "glass";
  body.opacity = look === "glass" ? 0.14 : 1;
  body.depthWrite = look !== "glass";
  body.roughness = look === "glass" ? 0.05 : look === "white-core" ? 0.5 : 0.7;
  body.needsUpdate = true;
  const edges = look === "glass" || look === "wireframe" || look === "uv";
  cube.edgeMaterial.color.set(
    look === "glass"
      ? CUBE_DRAWING.glassEdge
      : look === "uv"
        ? CUBE_DRAWING.uvEdge
        : CUBE_DRAWING.wire,
  );
  cube.edgeMaterial.opacity = look === "glass" ? 0.35 : 0.85;
  for (const b of cube.bodies) {
    b.visible = showBodies || edges;
    // Without a core, only the edge lines of a piece are drawn.
    b.material = showBodies ? body : [];
    (b.children[0] as THREE.LineSegments).visible = edges;
  }
  for (const sticker of cube.stickers) {
    const m = sticker.material;
    sticker.geometry = look === "wireframe" ? cube.outlineGeometry : cube.stickerGeometry;
    // Through glass and wire you see the far stickers from behind, so draw both sides.
    // With no plastic, only their fronts: the far side stays clear.
    m.side = look === "glass" || look === "wireframe" ? THREE.DoubleSide : THREE.FrontSide;
    m.transparent = look === "glass";
    m.opacity = look === "glass" ? 0.85 : 1;
    m.roughness = look === "glass" ? 0.1 : 0.45;
    m.needsUpdate = true;
  }
  cube.bars.visible = look === "uv";
  if (look !== "uv") {
    wigglePieces(cube, new Float32Array(BAND_COUNT), 0, 0);
    useSound.getState().stop();
  }
}

/** Colors every sticker for this state, and puts each mark on its sticker. */
function paint(
  cube: CubeParts,
  shown: CubeState,
  profile: CubeProfile,
  highlighted: ((cubie: Vec3) => boolean) | null,
  marks: Marks,
  look: CubeLook,
  textureFor: (mark: Mark) => THREE.CanvasTexture,
) {
  const color = new THREE.Color();
  for (const mesh of cube.stickers) {
    const { sticker, cubie } = mesh.userData as { sticker: number; cubie: Vec3 };
    const face = colorAt(shown, sticker);
    color.set(profile.displayColors[profile.scheme[face]]);
    if (highlighted && !highlighted(cubie)) color.multiplyScalar(DIM);
    // The UV look: dark stickers that glow in their own color.
    mesh.material.color.copy(color).multiplyScalar(look === "uv" ? 0.15 : 1);
    mesh.material.emissive.copy(look === "uv" ? color : new THREE.Color(0, 0, 0));
    // The mark belongs to the sticker now here (its number), so it moves with the piece.
    const mark = marks[shown[sticker]!];
    const overlay = mesh.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    overlay.visible = mark !== undefined;
    if (mark) {
      const tx = textureFor(mark);
      if (overlay.material.map !== tx) {
        overlay.material.map = tx;
        overlay.material.needsUpdate = true;
      }
    }
  }
}

const BAR_MATRIX = new THREE.Matrix4();
/** How far a piece pushes out, and how far it tips, at full sound (cubie widths, radians). */
const WIGGLE_PUSH = 0.16;
const WIGGLE_TILT = 0.16;
const WIGGLE_Q = new THREE.Quaternion();
const WIGGLE_AXIS = new THREE.Vector3();
const WIGGLE_CENTER = new THREE.Vector3();
const WIGGLE_LEVELS = new Map<number, number>();

/**
 * The UV look: each piece (its plastic and its stickers together) pushes out
 * from the middle and tips a little, each in its own way, with the music.
 * `amount` 0 puts every piece back home. A turn that's playing sets its own
 * pieces again right after this (that frame runs later), so turns stay clear.
 */
function wigglePieces(cube: CubeParts, bands: Float32Array, amount: number, time: number) {
  // Corners have 3 stickers, edges 2, centers 1.
  WIGGLE_LEVELS.set(3, amount * groupLevel(bands, "corners"));
  WIGGLE_LEVELS.set(2, amount * groupLevel(bands, "edges"));
  WIGGLE_LEVELS.set(1, amount * groupLevel(bands, "centers"));
  for (const m of [...cube.bodies, ...cube.stickers]) {
    const { cubie, home, homeQ } = m.userData as {
      cubie: Vec3;
      home: THREE.Vector3;
      homeQ: THREE.Quaternion;
    };
    const kind = cubie.filter((v) => v !== 0).length;
    const level = WIGGLE_LEVELS.get(kind) ?? 0;
    // Each piece gets its own tipping direction and rhythm, from where it sits.
    const seed = cubie[0] * 7 + cubie[1] * 13 + cubie[2] * 29;
    WIGGLE_AXIS.set(Math.sin(seed), Math.cos(seed * 1.7), Math.sin(seed * 2.3)).normalize();
    WIGGLE_Q.setFromAxisAngle(WIGGLE_AXIS, WIGGLE_TILT * level * Math.sin(time * 9 + seed));
    WIGGLE_CENTER.set(...cubie);
    // Turn about the piece's own middle, then push it out from the cube's middle.
    m.position
      .copy(home)
      .sub(WIGGLE_CENTER)
      .applyQuaternion(WIGGLE_Q)
      .add(WIGGLE_CENTER)
      .addScaledVector(WIGGLE_CENTER.normalize(), WIGGLE_PUSH * level);
    m.quaternion.copy(WIGGLE_Q).multiply(homeQ);
  }
}

/** One frame of the UV look. True if it should keep moving. */
function animateUv(cube: CubeParts, bands: Float32Array, facing: THREE.Quaternion, time: number) {
  const listening = readBands(bands);
  const still = prefersReducedMotion();
  if (!listening) {
    // No sound: a slow, gentle wave (or none, for reduced motion).
    for (let b = 0; b < BAND_COUNT; b++) {
      bands[b] = still ? 0.25 : 0.25 + 0.2 * Math.sin(time * 1.3 + b * 0.35);
    }
  }
  wigglePieces(cube, bands, still ? 0 : 1, time);
  for (const mesh of cube.stickers) {
    const { sticker } = mesh.userData as { sticker: number };
    mesh.material.emissiveIntensity = 0.3 + 1.4 * bands[SIDE_BANDS[Math.floor(sticker / 9)]!]!;
  }
  // Bars all the way round: low notes at the bottom, going up both sides.
  cube.bars.quaternion.copy(facing);
  for (let i = 0; i < RING_BARS; i++) {
    const side = i < BAND_COUNT ? 1 : -1;
    const band = i < BAND_COUNT ? i : i - BAND_COUNT;
    const length = 0.04 + BAR_LONGEST * bands[band]!;
    const angle = -Math.PI / 2 + side * (band + 0.5) * (Math.PI / BAND_COUNT);
    const r = BAR_RADIUS + length / 2;
    BAR_MATRIX.compose(
      new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0),
      new THREE.Quaternion().setFromAxisAngle(Z, angle - Math.PI / 2),
      new THREE.Vector3(0.07, length, 1),
    );
    cube.bars.setMatrixAt(i, BAR_MATRIX);
  }
  cube.bars.instanceMatrix.needsUpdate = true;
  return listening || !still;
}

/** Radians of view spin per pixel dragged in Inspect mode. */
const INSPECT_SPEED = 0.01;

interface Turn {
  move: Move;
  axis: THREE.Vector3;
  members: THREE.Object3D[];
  angle: number;
  elapsed: number;
  duration: number;
}

function roundedSquare(size: number, radius: number): THREE.ShapeGeometry {
  const h = size / 2;
  const r = radius;
  const shape = new THREE.Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(shape, 4);
}

const Z = new THREE.Vector3(0, 0, 1);
const HOME = new THREE.Quaternion();
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

function CubeScene({
  store,
  profile,
  highlightMove,
  arrow,
  arrowStyle,
  bridgeRef,
  onReady,
  inspecting,
  onViewHome,
  marks,
  look,
  aimed,
}: SceneProps) {
  const { camera, gl, invalidate } = useThree();
  const tokens = useThemeTokens();

  // Build the cube once: 26 plastic bodies and 54 stickers, each with a home transform.
  const cube = useMemo(() => buildCube(), []);

  useEffect(
    () => () => {
      cube.bodyGeometry.dispose();
      cube.bodyMaterial.dispose();
      cube.edgeGeometry.dispose();
      cube.edgeMaterial.dispose();
      cube.stickerGeometry.dispose();
      cube.outlineGeometry.dispose();
      cube.markGeometry.dispose();
      cube.bars.geometry.dispose();
      (cube.bars.material as THREE.Material).dispose();
      for (const s of cube.stickers) {
        (s.material as THREE.Material).dispose();
        ((s.children[0] as THREE.Mesh).material as THREE.Material).dispose();
      }
    },
    [cube],
  );

  // One picture per kind of mark, made when first needed.
  const markTextures = useMemo(() => new Map<string, THREE.CanvasTexture>(), []);
  useEffect(() => () => markTextures.forEach((tx) => tx.dispose()), [markTextures]);
  const textureFor = useMemo(
    () => (mark: Mark) => markTextureFrom(markTextures, mark),
    [markTextures],
  );

  // The look: what the plastic, the stickers, and the edges are made of.
  useEffect(() => {
    applyLook(cube, look);
    invalidate();
  }, [cube, look, invalidate]);

  const displayed = useRef<CubeState>(store.getState().state);
  /** Holds the cube and its arrows, so Inspect mode can spin them together. */
  const view = useRef<THREE.Group>(null);
  const turn = useRef<Turn | null>(null);
  // Anything already queued is already part of the starting state.
  useEffect(() => {
    store.setState({ queue: [] });
  }, [store]);

  /** The glow around the layers that will move. Hidden while a turn plays. */
  const glow = useRef<THREE.Group>(null);
  const highlighted = useMemo(() => {
    if (!highlightMove) return null;
    const t = moveTurn(highlightMove);
    if (t.kind === "rotation") return null;
    return (cubie: Vec3) => t.layers.includes(cubie[t.axis]);
  }, [highlightMove]);

  const recolor = useMemo(
    () => () => {
      paint(cube, displayed.current, profile, highlighted, marks, look, textureFor);
      invalidate();
    },
    [cube, profile, highlighted, invalidate, marks, textureFor, look],
  );
  useEffect(recolor, [recolor]);

  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);

  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const targets = [...cube.stickers, ...cube.bodies];
    bridgeRef.current = {
      pick: (clientX, clientY) => {
        const rect = gl.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObjects(targets, false)[0];
        if (!hit) return null;
        const data = hit.object.userData as { sticker?: number; cubie: Vec3 };
        if (data.sticker !== undefined) return data.sticker;
        // Hit the plastic between stickers: use the sticker on that side of the cubie.
        const p = hit.point;
        const abs = [Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)];
        const axis = abs.indexOf(Math.max(...abs));
        const normal: [number, number, number] = [0, 0, 0];
        normal[axis] = Math.sign([p.x, p.y, p.z][axis]!);
        try {
          return stickerIndexAt(data.cubie, normal);
        } catch {
          return null;
        }
      },
      project: (point) => {
        const rect = gl.domElement.getBoundingClientRect();
        const v = new THREE.Vector3(...point).project(camera);
        return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height };
      },
      shown: () => displayed.current,
      rotateView: (dx, dy) => {
        const length = Math.hypot(dx, dy);
        if (length === 0 || !view.current) return;
        // Drag right spins the cube about the screen's up axis; drag down, about its right axis.
        const axis = new THREE.Vector3(dy, dx, 0).normalize().applyQuaternion(camera.quaternion);
        const spin = new THREE.Quaternion().setFromAxisAngle(axis, length * INSPECT_SPEED);
        view.current.quaternion.premultiply(spin);
        invalidate();
      },
    };
    onReady(true);
    return () => {
      bridgeRef.current = null;
      onReady(false);
    };
  }, [bridgeRef, camera, gl, cube, onReady, invalidate]);

  // Leaving Inspect mode: the frame loop glides the view back home.
  useEffect(() => {
    if (inspecting) onViewHome(false);
    invalidate();
  }, [inspecting, onViewHome, invalidate]);

  useEffect(() => {
    if (aimed) return;
    // Aim a little below the middle, so the cube sits higher and clears the buttons at the bottom.
    camera.lookAt(0, -0.45, 0);
    invalidate();
  }, [camera, invalidate, aimed]);

  const bands = useMemo(() => new Float32Array(BAND_COUNT), []);
  useFrame(({ clock }) => {
    if (look !== "uv") return;
    if (animateUv(cube, bands, camera.quaternion, clock.getElapsedTime())) invalidate();
  });

  useFrame((_, delta) => {
    if (glow.current)
      glow.current.visible = turn.current === null && store.getState().queue.length === 0;
    const v = view.current;
    if (v && !inspecting && 1 - Math.abs(v.quaternion.w) > 1e-7) {
      const step = prefersReducedMotion() ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      v.quaternion.slerp(HOME, step);
      if (1 - Math.abs(v.quaternion.w) < 1e-5) {
        v.quaternion.identity();
        onViewHome(true);
      }
      invalidate();
    }

    let t = turn.current;
    if (!t) {
      const next = store.getState().takeNext();
      if (!next) return;
      if (next.kind === "set") {
        displayed.current = next.state;
        recolor();
        return;
      }
      const info = moveTurn(next.move);
      const waiting = store.getState().queue.length;
      const speedUp = Math.min(4, 1 + waiting * 0.75);
      const base = Math.abs(info.signedQuarterTurns) === 2 ? HALF_TURN_MS : QUARTER_TURN_MS;
      t = {
        move: next.move,
        axis: AXES[info.axis]!,
        members: [...cube.stickers, ...cube.bodies].filter((m) =>
          info.layers.includes((m.userData as { cubie: Vec3 }).cubie[info.axis]),
        ),
        // Half turns go the same way as their single turn (R2 like R), matching the arrows.
        angle: info.signedQuarterTurns * (Math.PI / 2),
        elapsed: 0,
        duration: prefersReducedMotion() ? 0 : base / speedUp,
      };
      turn.current = t;
    } else {
      // A new turn starts from 0 on its first frame; only later frames add time.
      t.elapsed += Math.min(delta * 1000, MAX_FRAME_MS);
    }

    const progress = t.duration === 0 ? 1 : Math.min(1, t.elapsed / t.duration);
    if (progress < 1) {
      // Ease in and out, so the start of the turn is easy to see.
      const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      const q = new THREE.Quaternion().setFromAxisAngle(t.axis, t.angle * eased);
      for (const m of t.members) {
        const { home, homeQ } = m.userData as { home: THREE.Vector3; homeQ: THREE.Quaternion };
        m.position.copy(home).applyQuaternion(q);
        m.quaternion.copy(q).multiply(homeQ);
      }
    } else {
      // Done: put every piece back home and repaint, in the same frame, so nothing flickers.
      for (const m of t.members) {
        const { home, homeQ } = m.userData as { home: THREE.Vector3; homeQ: THREE.Quaternion };
        m.position.copy(home);
        m.quaternion.copy(homeQ);
      }
      displayed.current = applyMove(displayed.current, t.move);
      turn.current = null;
      recolor();
    }
    if (glow.current) glow.current.visible = false;
    invalidate();
  });

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[3, 6, 5]} intensity={1.6} />
      <directionalLight position={[-4, -2, -3]} intensity={0.5} />
      <primitive object={cube.bars} />
      <group ref={view}>
        <primitive object={cube.group} />
        {highlightMove && <LayerGlow ref={glow} move={highlightMove} color={tokens.accent} />}
        {arrow && (
          <TurnArrow move={arrow} style={arrowStyle} color={tokens.accent} outline={tokens.bg} />
        )}
      </group>
    </>
  );
}

/** How far each glow shell reaches past the moving layers, and how strong it is. */
const GLOW_SHELLS = [
  { pad: 0.05, opacity: 0.6 },
  { pad: 0.12, opacity: 0.3 },
  { pad: 0.2, opacity: 0.14 },
] as const;

/** Width of the frame drawn around the moving band, in cubie widths. It fits in the gaps. */
const FRAME_WIDTH = 0.07;

/**
 * A thin frame on the cube's surface around the band of layers [low, high]
 * along `axis`: a rectangle on each face the band touches. It sits just above
 * the stickers and runs along the gaps between them.
 */
function bandFrameGeometry(axis: number, low: number, high: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const lift = 1.5 + 0.012;
  const half = FRAME_WIDTH / 2;
  const point = (n: number, sign: number, a: number, va: number, b: number, vb: number) => {
    const p = [0, 0, 0];
    p[n] = sign * lift;
    p[a] = va;
    p[b] = vb;
    return p;
  };
  // One strip (a thin rectangle) on face (n, sign), from (a0, b0) to (a1, b1) in the face's own axes.
  const strip = (
    n: number,
    sign: number,
    a: number,
    b: number,
    [a0, a1]: [number, number],
    [b0, b1]: [number, number],
  ) => {
    const c = [
      point(n, sign, a, a0, b, b0),
      point(n, sign, a, a1, b, b0),
      point(n, sign, a, a1, b, b1),
      point(n, sign, a, a0, b, b1),
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) positions.push(...c[i]!);
  };
  // A rectangle outline [a0, a1] x [b0, b1] made of four strips centered on its edges.
  const rectangle = (
    n: number,
    sign: number,
    a: number,
    b: number,
    [a0, a1]: number[],
    [b0, b1]: number[],
  ) => {
    strip(n, sign, a, b, [a0! - half, a1! + half], [b0! - half, b0! + half]);
    strip(n, sign, a, b, [a0! - half, a1! + half], [b1! - half, b1! + half]);
    strip(n, sign, a, b, [a0! - half, a0! + half], [b0! + half, b1! - half]);
    strip(n, sign, a, b, [a1! - half, a1! + half], [b0! + half, b1! - half]);
  };
  for (const n of [0, 1, 2]) {
    const [a, b] = [0, 1, 2].filter((i) => i !== n) as [number, number];
    for (const sign of [1, -1]) {
      if (n === axis) {
        // The band's outer face, if it has one: frame the whole face.
        if (sign * 1.5 === (sign > 0 ? high : low))
          rectangle(n, sign, a, b, [-1.5, 1.5], [-1.5, 1.5]);
        continue;
      }
      const range = (i: number) => (i === axis ? [low, high] : [-1.5, 1.5]);
      rectangle(n, sign, a, b, range(a), range(b));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * A steady halo around the layers a move will turn, so it's easy to see what
 * moves. Each shell is drawn from the inside (back faces), so it only shows as
 * a rim around the layers and never covers their stickers. The sides where the
 * moving layers meet the rest of the cube are left open, so the glow doesn't
 * spill onto parts that stay still. Whole-cube turns get no glow (their arrow
 * already goes around the whole cube).
 */
function LayerGlow({
  move,
  color,
  ref,
}: {
  move: Move;
  color: string;
  ref: React.Ref<THREE.Group>;
}) {
  const shells = useMemo(() => {
    const t = moveTurn(move);
    if (t.kind === "rotation") return null;
    const low = Math.min(...t.layers) - 0.5;
    const high = Math.max(...t.layers) + 0.5;
    return GLOW_SHELLS.map(({ pad, opacity }) => {
      const min = [-1.5 - pad, -1.5 - pad, -1.5 - pad];
      const max = [1.5 + pad, 1.5 + pad, 1.5 + pad];
      // Along the turn axis, only an outer face of the cube gets padding.
      min[t.axis] = low === -1.5 ? low - pad : low;
      max[t.axis] = high === 1.5 ? high + pad : high;
      const size = [0, 1, 2].map((i) => max[i]! - min[i]!) as [number, number, number];
      const geometry = new THREE.BoxGeometry(...size);
      geometry.translate(
        ...([0, 1, 2].map((i) => (max[i]! + min[i]!) / 2) as [number, number, number]),
      );
      // BoxGeometry's six sides, in order: +x, -x, +y, -y, +z, -z.
      const materials = [0, 1, 2, 3, 4, 5].map((side) => {
        const axis = Math.floor(side / 2);
        const end = side % 2 === 0 ? high : low;
        const inside = axis === t.axis && Math.abs(end) !== 1.5;
        return new THREE.MeshBasicMaterial({
          color,
          side: THREE.BackSide,
          transparent: true,
          opacity,
          depthWrite: false,
          visible: !inside,
        });
      });
      return { geometry, materials };
    });
  }, [move, color]);
  const frame = useMemo(() => {
    const t = moveTurn(move);
    if (t.kind === "rotation") return null;
    return {
      geometry: bandFrameGeometry(t.axis, Math.min(...t.layers) - 0.5, Math.max(...t.layers) + 0.5),
      material: new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    };
  }, [move, color]);
  useEffect(
    () => () => {
      frame?.geometry.dispose();
      frame?.material.dispose();
    },
    [frame],
  );
  useEffect(
    () => () => {
      for (const shell of shells ?? []) {
        shell.geometry.dispose();
        for (const m of shell.materials) m.dispose();
      }
    },
    [shells],
  );
  if (!shells) return null;
  return (
    <group ref={ref}>
      {shells.map((shell, i) => (
        <mesh key={i} geometry={shell.geometry} material={shell.materials} renderOrder={-1} />
      ))}
      {frame && <mesh geometry={frame.geometry} material={frame.material} />}
    </group>
  );
}

/** Arrows have a body: from just under where they sit to well above it, so pieces (even
 * dancing in the UV look) stay inside them instead of poking through. */
const ARROW_DEPTH = 0.22;
const ARROW_SINK = 0.03;
/** How much wider the solid arrow's dark rim is, on every side. */
const RIM = 0.055;

/** How the rainbow flows over an arrow: along a straight arrow, or around a curved one. */
type RainbowFlow =
  | { kind: "line" }
  | { kind: "ring"; turn: 1 | -1 }
  | { kind: "arc"; turn: 1 | -1; u: Vec3; v: Vec3; axis: Vec3; radius: number };

interface ArrowMaterials {
  look: ArrowLook;
  /** Writes depth only, so a see-through arrow colors just its nearest surface. */
  depth: THREE.Material | null;
  /** The arrow itself (for the rainbow, each arrow makes its own; see RainbowMaterial). */
  main: THREE.Material;
  /** Solid arrows get a dark rim, to stand out on any sticker. */
  outlined: boolean;
  /** See-through arrows: a thin dark line along every edge, as see-through as the fill. */
  skeleton: THREE.LineBasicMaterial | null;
}

/** Each pixel is drawn once, even where parts of the arrow overlap (so nothing doubles up). */
function oncePerPixel(m: THREE.Material) {
  m.stencilWrite = true;
  m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc;
  m.stencilZPass = THREE.ReplaceStencilOp;
  return m;
}

/** Shiny reflections for the glass arrows: a soft room, made once per drawing surface. */
const glassRooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
function glassRoom(gl: THREE.WebGLRenderer): THREE.Texture {
  let room = glassRooms.get(gl);
  if (!room) {
    const pmrem = new THREE.PMREMGenerator(gl);
    room = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    glassRooms.set(gl, room);
  }
  return room;
}

function makeArrowMaterials(
  look: ArrowLook,
  clear: number,
  color: string,
  gl: THREE.WebGLRenderer,
): ArrowMaterials {
  const depthOnly = () =>
    new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true });
  const base = { look, depth: null, outlined: false, skeleton: null };
  switch (look) {
    case "solid":
      return { ...base, main: new THREE.MeshBasicMaterial({ color }), outlined: true };
    case "see-through":
      return {
        ...base,
        depth: depthOnly(),
        main: oncePerPixel(
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 1 - clear,
            depthWrite: false,
          }),
        ),
        skeleton: new THREE.LineBasicMaterial({
          color: CUBE_DRAWING.markEdge,
          transparent: true,
          opacity: 1 - clear,
          depthWrite: false,
        }),
      };
    case "inverted":
      // Like an inverted mouse pointer: a flat shape that shows whatever is under it with
      // its colors flipped (1 minus the color behind). The picture's see-through value is kept.
      return {
        ...base,
        main: oncePerPixel(
          new THREE.MeshBasicMaterial({
            color: "#ffffff",
            // Pure white, untouched by the scene's lighting curve, so the flip is exact.
            toneMapped: false,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending,
            blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneMinusDstColorFactor,
            blendDst: THREE.ZeroFactor,
            blendEquationAlpha: THREE.AddEquation,
            blendSrcAlpha: THREE.ZeroFactor,
            blendDstAlpha: THREE.OneFactor,
          }),
        ),
      };
    case "frosted":
      // Thick frosted glass: blurs and bends what's behind, splits light into colors at
      // the edges, with a glossy, rainbow-tinted coat that catches the light.
      return {
        ...base,
        main: new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(CUBE_DRAWING.glassEdge),
          transmission: 1,
          roughness: 0.3,
          thickness: 0.6,
          ior: 1.5,
          dispersion: 8,
          attenuationColor: new THREE.Color(color),
          attenuationDistance: 2.5,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
          iridescence: 1,
          iridescenceIOR: 1.35,
          iridescenceThicknessRange: [200, 600],
          specularIntensity: 1,
          envMap: glassRoom(gl),
          envMapIntensity: 1,
          metalness: 0,
        }),
      };
    case "rainbow":
      return { ...base, main: new THREE.MeshBasicMaterial() };
  }
}

const RING_RADIUS = 0.95;
const RING_WIDTH = 0.2;
const RING_HEAD_LENGTH = 0.5;
const RING_HEAD_HALF_WIDTH = 0.3;
const RING_SPAN = 1.5 * Math.PI; // three quarters of a circle

/** Shared by every rainbow arrow, so they all flow together. */
const RAINBOW_TIME = { value: 0 };
const RAINBOW_LEVEL = { value: 0 };

const RAINBOW_VERTEX = /* glsl */ `
  uniform int uWorld;
  varying vec3 vPos;
  void main() {
    vPos = uWorld == 1 ? (modelMatrix * vec4(position, 1.0)).xyz : position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/**
 * A smooth red-green-blue rainbow that flows toward the arrow's tip, its stripes
 * tilted 30 degrees from the way the arrow points.
 */
const RAINBOW_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform int uKind;
  uniform float uTurn;
  uniform vec3 uU;
  uniform vec3 uV;
  uniform vec3 uAxis;
  uniform float uRadius;
  varying vec3 vPos;
  const float COS30 = 0.8660254;
  const float SIN30 = 0.5;
  // Rainbow cycles per unit of length (an arrow shows two or three colors at once).
  const float STRIPES = 0.2;
  void main() {
    float along;
    float across;
    if (uKind == 0) {
      along = vPos.x;
      across = vPos.y;
    } else if (uKind == 1) {
      along = uTurn * atan(vPos.y, vPos.x) * ${RING_RADIUS.toFixed(3)};
      across = length(vPos.xy) - ${RING_RADIUS.toFixed(3)};
    } else {
      along = uTurn * atan(dot(vPos, uV), dot(vPos, uU)) * uRadius;
      across = dot(vPos, uAxis);
    }
    float phase = (along * COS30 + across * SIN30) * STRIPES - uTime;
    vec3 color = 0.5 + 0.5 * cos(6.2831853 * (phase + vec3(0.0, 0.3333, 0.6667)));
    gl_FragColor = vec4(color * (0.9 + 0.35 * uLevel), 1.0);
  }
`;

function makeRainbow(flow: RainbowFlow): THREE.ShaderMaterial {
  const arc = flow.kind === "arc" ? flow : null;
  return new THREE.ShaderMaterial({
    vertexShader: RAINBOW_VERTEX,
    fragmentShader: RAINBOW_FRAGMENT,
    uniforms: {
      uTime: RAINBOW_TIME,
      uLevel: RAINBOW_LEVEL,
      uWorld: { value: arc ? 1 : 0 },
      uKind: { value: flow.kind === "line" ? 0 : flow.kind === "ring" ? 1 : 2 },
      uTurn: { value: flow.kind === "line" ? 1 : flow.turn },
      uU: { value: new THREE.Vector3(...(arc?.u ?? [1, 0, 0])) },
      uV: { value: new THREE.Vector3(...(arc?.v ?? [0, 1, 0])) },
      uAxis: { value: new THREE.Vector3(...(arc?.axis ?? [0, 0, 1])) },
      uRadius: { value: arc?.radius ?? 1 },
    },
  });
}

/** The arrow look's materials. The rainbow flows (and brightens with music). */
function useArrowMaterials(color: string): ArrowMaterials {
  const look = useCubeSettings((s) => s.arrowLook);
  const clear = useCubeSettings((s) => s.arrowClear);
  const { gl, invalidate } = useThree();
  const mats = useMemo(() => makeArrowMaterials(look, clear, color, gl), [look, clear, color, gl]);
  useEffect(
    () => () => {
      mats.depth?.dispose();
      mats.main.dispose();
      mats.skeleton?.dispose();
    },
    [mats],
  );
  useFrame((_, delta) => {
    if (look !== "rainbow" || prefersReducedMotion()) return;
    const levels = groupLevels();
    flowRainbow(Math.min(delta, 0.1), Math.max(levels.corners, levels.edges, levels.centers));
    invalidate();
  });
  return mats;
}

function flowRainbow(seconds: number, level: number) {
  // One full trip through the rainbow every five seconds.
  RAINBOW_TIME.value = (RAINBOW_TIME.value + seconds / 5) % 1000;
  RAINBOW_LEVEL.value = level;
}

/** Moves points out by `d` on every side (a polygon's outline, `d` wider all round). */
function grow(points: THREE.Vector2[], d: number): THREE.Vector2[] {
  if (d === 0) return points;
  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    area += p.x * q.y - q.x * p.y;
  });
  const out = area > 0 ? 1 : -1;
  const normal = (a: THREE.Vector2, b: THREE.Vector2) =>
    new THREE.Vector2(b.y - a.y, a.x - b.x).normalize().multiplyScalar(out);
  return points.map((p, i) => {
    const prev = points[(i + points.length - 1) % points.length]!;
    const next = points[(i + 1) % points.length]!;
    const n1 = normal(prev, p);
    const n2 = normal(p, next);
    // The corner moves along the middle of its two sides' normals, far enough to keep both
    // sides `d` away (capped at sharp tips).
    const miter = n1.clone().add(n2);
    const scale = Math.min(3, 2 / Math.max(miter.lengthSq(), 1e-6));
    return p.clone().add(miter.multiplyScalar(d * scale));
  });
}

/** A flat outline made thick, sitting where the flat arrow was. */
function extrude(
  shapes: THREE.Shape[],
  depth: number,
  sink: number,
  bevel = false,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: bevel ? depth - 0.05 : depth,
    bevelEnabled: bevel,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geometry.translate(0, 0, bevel ? -sink + 0.025 : -sink);
  return geometry;
}

/**
 * One flat-shaped arrow (a circle arrow or a straight one), in its look: a thick body,
 * its dark rim (solid), its edges (see-through), or a flat top that flips colors (inverted).
 */
function ArrowBody({
  shapes,
  flow,
  mats,
  outline,
}: {
  shapes: (grow: number) => THREE.Shape[];
  flow: RainbowFlow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const look = mats.look;
  const geometries = useMemo(() => {
    const fill =
      look === "inverted"
        ? new THREE.ShapeGeometry(shapes(0), 12).translate(0, 0, ARROW_DEPTH - ARROW_SINK)
        : extrude(shapes(0), ARROW_DEPTH, ARROW_SINK, look === "frosted");
    return {
      fill,
      // The rim: wider all round, and just under the top, so the top shows the arrow's color.
      edge: look === "solid" ? extrude(shapes(RIM), ARROW_DEPTH - 0.015, ARROW_SINK + 0.005) : null,
      lines: look === "see-through" ? new THREE.EdgesGeometry(fill, 25) : null,
    };
  }, [shapes, look]);
  useEffect(
    () => () => {
      geometries.fill.dispose();
      geometries.edge?.dispose();
      geometries.lines?.dispose();
    },
    [geometries],
  );
  const rainbow = useMemo(() => (look === "rainbow" ? makeRainbow(flow) : null), [look, flow]);
  useEffect(() => () => rainbow?.dispose(), [rainbow]);
  return (
    <>
      {geometries.edge && (
        <mesh geometry={geometries.edge}>
          <meshBasicMaterial color={outline} />
        </mesh>
      )}
      {geometries.lines && mats.skeleton && (
        <lineSegments geometry={geometries.lines} material={mats.skeleton} renderOrder={2} />
      )}
      {mats.depth && <mesh geometry={geometries.fill} material={mats.depth} renderOrder={3} />}
      <mesh geometry={geometries.fill} material={rainbow ?? mats.main} renderOrder={4} />
    </>
  );
}

function TurnArrow({
  move,
  style,
  color,
  outline,
}: {
  move: Move;
  style: ArrowStyle;
  color: string;
  outline: string;
}) {
  const placement = useMemo(() => arrowFor(move, style), [move, style]);
  const mats = useArrowMaterials(color);
  switch (placement.kind) {
    case "arc":
      return <ArcTurnArrow arc={placement} mats={mats} outline={outline} />;
    case "face":
      return (
        <>
          <FaceTurnArrow arrow={placement} mats={mats} outline={outline} />
          {placement.alsoStrip && (
            <StripTurnArrow placement={placement.alsoStrip} mats={mats} outline={outline} />
          )}
        </>
      );
    case "strip":
      return <StripTurnArrow placement={placement} mats={mats} outline={outline} />;
  }
}

/**
 * Flat shapes for a circular arrow lying in the XY plane, seen from +Z.
 * `turn` 1 goes counterclockwise, -1 clockwise. `rim` makes the outline, that much
 * wider on every side (including behind each head).
 */
function ringArrowShapes(turn: 1 | -1, double: boolean, rim: number): THREE.Shape[] {
  const headAngle = RING_HEAD_LENGTH / RING_RADIUS;
  const start = -Math.PI / 2 - turn * (Math.PI / 4);
  const end = start + turn * RING_SPAN;
  const tips = double ? [end, end - turn * headAngle * 0.8] : [end];
  const ringEnd = tips.at(-1)! - turn * headAngle;
  const at = (angle: number, radius: number) =>
    new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);

  const outer = RING_RADIUS + RING_WIDTH / 2 + rim;
  const inner = RING_RADIUS - RING_WIDTH / 2 - rim;
  const steps = 48;
  const first = start - turn * (rim / RING_RADIUS);
  const ring: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) ring.push(at(first + ((ringEnd - first) * i) / steps, outer));
  for (let i = steps; i >= 0; i--) ring.push(at(first + ((ringEnd - first) * i) / steps, inner));

  const heads = tips.map((tip) => {
    const base = tip - turn * headAngle;
    return new THREE.Shape(
      grow(
        [
          at(base, RING_RADIUS - RING_HEAD_HALF_WIDTH),
          at(tip, RING_RADIUS),
          at(base, RING_RADIUS + RING_HEAD_HALF_WIDTH),
        ],
        rim,
      ),
    );
  });
  return [new THREE.Shape(ring), ...heads];
}

/** A circular arrow on the face that turns. */
function FaceTurnArrow({
  arrow,
  mats,
  outline,
}: {
  arrow: FaceArrow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const { turn, double } = arrow;
  const shapes = useMemo(() => (rim: number) => ringArrowShapes(turn, double, rim), [turn, double]);
  const flow = useMemo<RainbowFlow>(() => ({ kind: "ring", turn }), [turn]);
  const quaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(...arrow.normal)),
    [arrow.normal],
  );
  return (
    <group position={arrow.center} quaternion={quaternion}>
      <ArrowBody shapes={shapes} flow={flow} mats={mats} outline={outline} />
    </group>
  );
}

const LINE_FLOW: RainbowFlow = { kind: "line" };

/** An arrow lying on the strip of stickers that moves. */
function StripTurnArrow({
  placement,
  mats,
  outline,
}: {
  placement: Extract<ReturnType<typeof arrowFor>, { kind: "strip" }>;
  mats: ArrowMaterials;
  outline: string;
}) {
  const { layers, double } = placement;
  const shapes = useMemo(() => {
    const width = layers === 2 ? 0.5 : 0.2;
    const head = layers === 2 ? 0.62 : 0.4;
    const v = (x: number, y: number) => new THREE.Vector2(x, y);
    const w = width / 2;
    return (rim: number) => {
      const body = new THREE.Shape(
        grow(
          [
            v(-1.05, -w),
            v(0.55, -w),
            v(0.55, -head),
            v(1.2, 0),
            v(0.55, head),
            v(0.55, w),
            v(-1.05, w),
          ],
          rim,
        ),
      );
      if (!double) return [body];
      return [body, new THREE.Shape(grow([v(0, -head), v(0.65, 0), v(0, head)], rim))];
    };
  }, [layers, double]);

  const quaternion = useMemo(() => {
    const x = new THREE.Vector3(...placement.direction);
    const z = new THREE.Vector3(...placement.normal);
    const y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }, [placement.direction, placement.normal]);

  return (
    <group position={placement.center} quaternion={quaternion}>
      <ArrowBody shapes={shapes} flow={LINE_FLOW} mats={mats} outline={outline} />
    </group>
  );
}

const ARC_TUBE = 0.1;
const ARC_HEAD_LENGTH = 0.6;
const ARC_HEAD_RADIUS = 0.28;
const ARC_OUTLINE = 0.035;
const UP = new THREE.Vector3(0, 1, 0);

/** A big curved arrow around the cube, for turning the whole cube. */
function ArcTurnArrow({
  arc,
  mats,
  outline,
}: {
  arc: ArcArrow;
  mats: ArrowMaterials;
  outline: string;
}) {
  const parts = useMemo(() => {
    const sign = arc.to > arc.from ? 1 : -1;
    const headAngle = ARC_HEAD_LENGTH / arc.radius;
    // The tube stops where the (last) head starts.
    const heads = arc.double ? [arc.to, arc.to - sign * headAngle * 0.9] : [arc.to];
    const tubeEnd = heads.at(-1)! - sign * headAngle * 0.5;
    const points: THREE.Vector3[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const angle = arc.from + ((tubeEnd - arc.from) * i) / steps;
      points.push(new THREE.Vector3(...arcPoint(arc, angle)));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geometries = [
      new THREE.TubeGeometry(curve, 64, ARC_TUBE, 10),
      new THREE.TubeGeometry(curve, 64, ARC_TUBE + ARC_OUTLINE, 10),
      new THREE.ConeGeometry(ARC_HEAD_RADIUS, ARC_HEAD_LENGTH, 20),
      new THREE.ConeGeometry(
        ARC_HEAD_RADIUS + ARC_OUTLINE * 1.6,
        ARC_HEAD_LENGTH + ARC_OUTLINE * 3,
        20,
      ),
    ] as const;
    const cones = heads.map((tip) => {
      // A cone's tip points along +y and its middle is at the origin.
      const middleAngle = tip - sign * headAngle * 0.5;
      const direction = new THREE.Vector3(...arcDirection(arc, middleAngle));
      return {
        position: new THREE.Vector3(...arcPoint(arc, middleAngle)),
        quaternion: new THREE.Quaternion().setFromUnitVectors(UP, direction),
      };
    });
    return { geometries, cones };
  }, [arc]);
  useEffect(() => () => parts.geometries.forEach((g) => g.dispose()), [parts]);
  const rainbow = useMemo(
    () =>
      mats.look === "rainbow"
        ? makeRainbow({
            kind: "arc",
            turn: arc.to > arc.from ? 1 : -1,
            u: arc.u,
            v: arc.v,
            axis: arc.axis,
            radius: arc.radius,
          })
        : null,
    [mats.look, arc],
  );
  useEffect(() => () => rainbow?.dispose(), [rainbow]);
  const main = rainbow ?? mats.main;

  const [tube, tubeEdge, cone, coneEdge] = parts.geometries;
  return (
    <group>
      {mats.outlined && (
        <mesh geometry={tubeEdge}>
          <meshBasicMaterial color={outline} side={THREE.BackSide} />
        </mesh>
      )}
      {mats.depth && <mesh geometry={tube} material={mats.depth} renderOrder={3} />}
      <mesh geometry={tube} material={main} renderOrder={4} />
      {parts.cones.map((c, i) => (
        <group key={i} position={c.position} quaternion={c.quaternion}>
          {mats.outlined && (
            <mesh geometry={coneEdge}>
              <meshBasicMaterial color={outline} side={THREE.BackSide} />
            </mesh>
          )}
          {mats.depth && <mesh geometry={cone} material={mats.depth} renderOrder={3} />}
          <mesh geometry={cone} material={main} renderOrder={4} />
        </group>
      ))}
    </group>
  );
}

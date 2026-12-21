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
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import * as THREE from "three";
import {
  applyMove,
  faceletString,
  moveTurn,
  STICKERS,
  stickerIndexAt,
  type CubeProfile,
  type CubeState,
  type Move,
  type Vec3,
} from "@solvepath/cube-core";
import { useCubeSettings, type CubeLook } from "../settings/cubeSettings";
import { useActiveProfile } from "../settings/profiles";
import { useThemeTokens } from "../theme/useThemeTokens";
import { CAMERA_POSITION, type ArrowStyle } from "./arrow";
import { loadKeyMoves } from "./keys";
import { LessonStage, type LessonCamera } from "./lesson";
import { markedPlaces, useMarks, type Mark, type Marks } from "./marks";
import { BAND_COUNT } from "./sound";
import type { CubeStore } from "./store";
import { isArrowKey, KEY_CURSOR_START, nextPlace, stickerPoint } from "./keyCursor";
import { moveForSwipe } from "./swipe";
import { WholeCubeBar, InspectControls } from "./CubeTools";
import { buildCube, markTextureFrom, applyLook, paint, animateUv } from "./cubeModel";
import { hasWebGL, prefersReducedMotion } from "./device";
import { LayerGlow } from "./LayerGlow";
import { TurnArrow } from "./TurnArrows";

const QUARTER_TURN_MS = 280;
const HALF_TURN_MS = 420;
/**
 * The canvas only draws when something changes, so the first frame of a
 * turn can come after a long idle gap. Capping each frame's time step keeps
 * that gap from finishing the turn in one frame.
 */
const MAX_FRAME_MS = 50;
const SWIPE_PX = 14;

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

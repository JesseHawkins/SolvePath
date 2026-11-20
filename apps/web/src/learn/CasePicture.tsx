/**
 * A last-layer case seen from above (the way cubing websites draw them): the top face and
 * the top row of each side. Drawn from a real cube state, so it always shows what the
 * moves make. An OLL picture greys out everything but the top color; a CMLL picture greys
 * out everything but the corners (the edges don't matter yet in Roux).
 */
import { caseById, defaultAlg } from "@solvepath/algs";
import { CUBE_BODY_COLOR, facelets, type CubeProfile, type CubeState } from "@solvepath/cube-core";
import { CubeThumb } from "../components/CubeThumb";
import { useActiveProfile } from "../settings/profiles";
import { pictureState, turnedOver } from "./cases";
import { CUBE_DRAWING } from "../theme/tokens";

/** Kociemba positions: U is 0-8 (rows back to front), R 9-17, F 18-26, L 36-44, B 45-53. */
const TOP = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** Each side's top row, in the order drawn (left to right, or back to front). */
const BACK = [47, 46, 45];
const FRONT = [18, 19, 20];
const LEFT = [36, 37, 38];
const RIGHT = [11, 10, 9];
/** The corner stickers of the top layer, as drawn (the rest are edges and the center). */
const CORNER_SPOTS = new Set([0, 2, 6, 8, 47, 45, 18, 20, 36, 38, 11, 9]);

const S = 10; // a top square
const T = 3.4; // a side strip's depth
const G = 0.8; // the gap
const SIZE = 3 * S + 2 * (T + G);

type Rect = { pos: number; x: number; y: number; w: number; h: number };

const RECTS: Rect[] = [
  ...TOP.map((pos, i) => ({
    pos,
    x: T + G + (i % 3) * S,
    y: T + G + Math.floor(i / 3) * S,
    w: S,
    h: S,
  })),
  ...BACK.map((pos, i) => ({ pos, x: T + G + i * S, y: 0, w: S, h: T })),
  ...FRONT.map((pos, i) => ({ pos, x: T + G + i * S, y: T + 2 * G + 3 * S, w: S, h: T })),
  ...LEFT.map((pos, i) => ({ pos, x: 0, y: T + G + i * S, w: T, h: S })),
  ...RIGHT.map((pos, i) => ({ pos, x: T + 2 * G + 3 * S, y: T + G + i * S, w: T, h: S })),
];

export function CasePicture({
  state,
  label,
  topOnly = false,
  cornersOnly = false,
  profile: profileProp,
  className = "",
}: {
  /** The cube, with the last layer on top (U). */
  state: CubeState;
  label: string;
  /** Show only which stickers are the top color (for OLL). */
  topOnly?: boolean;
  /** Show only the corners (for CMLL). */
  cornersOnly?: boolean;
  /** Colors to draw with (the cube in use, unless given). */
  profile?: CubeProfile;
  className?: string;
}) {
  const active = useActiveProfile();
  const profile = profileProp ?? active;
  const colors = facelets(state);
  const top = colors[4]!;
  const fill = (pos: number) => {
    const face = colors[pos]!;
    if (topOnly && face !== top) return CUBE_DRAWING.ignored;
    if (cornersOnly && !CORNER_SPOTS.has(pos)) return CUBE_DRAWING.ignored;
    return profile.displayColors[profile.scheme[face]];
  };
  return (
    <svg
      viewBox={`-0.6 -0.6 ${SIZE + 1.2} ${SIZE + 1.2}`}
      role="img"
      aria-label={label}
      className={className}
    >
      <rect
        x={T + G / 2}
        y={T + G / 2}
        width={3 * S + G}
        height={3 * S + G}
        rx={1}
        fill={CUBE_BODY_COLOR}
      />
      {RECTS.map((r) => (
        <rect
          key={r.pos}
          x={r.x + 0.4}
          y={r.y + 0.4}
          width={r.w - 0.8}
          height={r.h - 0.8}
          rx={0.9}
          fill={fill(r.pos)}
          stroke={CUBE_BODY_COLOR}
          strokeWidth={0.4}
        />
      ))}
    </svg>
  );
}

/** The picture for a case: from above for the last layer, from the front right for F2L. */
export function CaseImage({
  entryId,
  label,
  className = "",
}: {
  entryId: string;
  label: string;
  className?: string;
}) {
  const profile = turnedOver(useActiveProfile());
  const entry = caseById(entryId);
  if (!entry) return null;
  const state = pictureState(defaultAlg(entry), entry.set);
  if (entry.set === "f2l") {
    return <CubeThumb state={state} label={label} profile={profile} className={className} />;
  }
  return (
    <CasePicture
      state={state}
      topOnly={entry.set === "oll"}
      cornersOnly={entry.set === "cmll"}
      profile={profile}
      label={label}
      className={className}
    />
  );
}

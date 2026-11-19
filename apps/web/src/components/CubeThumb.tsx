/**
 * A small flat picture of a cube: the top, front, and right faces, drawn
 * as seen from above the front right corner. Drawn from the cube's state,
 * so it always shows what the moves really make.
 */
import { useActiveProfile } from "../settings/profiles";
import { CUBE_BODY_COLOR, facelets, type CubeProfile, type CubeState } from "@solvepath/cube-core";

const COS = Math.cos(Math.PI / 6);

/** 3D (x right, y up, z toward you; the cube fills 0 to 3) to the picture. */
const project = (x: number, y: number, z: number): [number, number] => [
  (x - z) * COS,
  (x + z) * 0.5 - y,
];

/** The four corners of each sticker, in Kociemba order for U (0-8), R (9-17), and F (18-26). */
const STICKERS: [number, number][][] = [
  // U: rows go back to front, columns left to right.
  ...Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    return [project(c, 3, r), project(c + 1, 3, r), project(c + 1, 3, r + 1), project(c, 3, r + 1)];
  }),
  // R: rows go top to bottom, columns front to back.
  ...Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    return [
      project(3, 3 - r, 3 - c),
      project(3, 3 - r, 2 - c),
      project(3, 2 - r, 2 - c),
      project(3, 2 - r, 3 - c),
    ];
  }),
  // F: rows go top to bottom, columns left to right.
  ...Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3);
    const c = i % 3;
    return [
      project(c, 3 - r, 3),
      project(c + 1, 3 - r, 3),
      project(c + 1, 2 - r, 3),
      project(c, 2 - r, 3),
    ];
  }),
];

const VIEW = (() => {
  const points = STICKERS.flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = 0.15;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return `${minX} ${minY} ${Math.max(...xs) - minX + pad} ${Math.max(...ys) - minY + pad}`;
})();

export function CubeThumb({
  state,
  label,
  profile: profileProp,
  className = "",
}: {
  state: CubeState;
  label: string;
  profile?: CubeProfile;
  className?: string;
}) {
  // In the colors of the cube in use, unless asked for others.
  const active = useActiveProfile();
  const profile = profileProp ?? active;
  const colors = facelets(state);
  return (
    <svg viewBox={VIEW} role="img" aria-label={label} className={className}>
      {STICKERS.map((corners, i) => (
        <polygon
          key={i}
          points={corners.map((p) => p.join(",")).join(" ")}
          fill={profile.displayColors[profile.scheme[colors[i]!]]}
          stroke={CUBE_BODY_COLOR}
          strokeWidth={0.08}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

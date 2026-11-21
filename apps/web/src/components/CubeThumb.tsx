/**
 * A small flat picture of a cube: the top, front, and right faces, drawn
 * as seen from above the front right corner. Drawn from the cube's state,
 * so it always shows what the moves really make.
 */
import { useActiveProfile } from "../settings/profiles";
import { CUBE_BODY_COLOR, facelets, type CubeProfile, type CubeState } from "@solvepath/cube-core";
import { ISO_STICKERS, ISO_VIEW } from "./isoCube";

export function CubeThumb({
  state,
  label,
  profile: profileProp,
  className = "",
}: {
  state: CubeState;
  /** What it shows, for screen readers. Leave it out when words next to it say so. */
  label?: string;
  profile?: CubeProfile;
  className?: string;
}) {
  // In the colors of the cube in use, unless asked for others.
  const active = useActiveProfile();
  const profile = profileProp ?? active;
  const colors = facelets(state);
  return (
    <svg
      viewBox={ISO_VIEW}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {ISO_STICKERS.map((corners, i) => (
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

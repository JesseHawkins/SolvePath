/**
 * A picture made of several cubes, drawn flat: each cube's face as a 3 by 3 grid, with a
 * gap between cubes. One cube can be picked out (the others fade).
 */
import type { Mosaic } from "@solvepath/algs";
import type { Face } from "@solvepath/cube-core";
import { useActiveProfile } from "../settings/profiles";

export function MosaicPicture({
  mosaic,
  label,
  picked,
  className = "",
}: {
  mosaic: Mosaic;
  /** What it shows, for screen readers. Leave it out when words next to it say so. */
  label?: string;
  /** Cube number (from 1) to pick out. */
  picked?: number;
  className?: string;
}) {
  const profile = useActiveProfile();
  const columns = mosaic.columns;
  const rows = mosaic.picture.length / 3;
  const cell = 10;
  const gap = 4;
  const size = (n: number) => n * 3 * cell + (n - 1) * gap;
  return (
    <svg
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      viewBox={`-2 -2 ${size(columns) + 4} ${size(rows) + 4}`}
      className={className}
    >
      {mosaic.picture.flatMap((line, y) =>
        [...line].map((face, x) => {
          const cube = Math.floor(y / 3) * columns + Math.floor(x / 3) + 1;
          return (
            <rect
              key={`${x}-${y}`}
              x={x * cell + Math.floor(x / 3) * gap + 0.6}
              y={y * cell + Math.floor(y / 3) * gap + 0.6}
              width={cell - 1.2}
              height={cell - 1.2}
              rx={1.6}
              fill={profile.displayColors[profile.scheme[face as Face]]}
              opacity={picked === undefined || picked === cube ? 1 : 0.25}
            />
          );
        }),
      )}
    </svg>
  );
}

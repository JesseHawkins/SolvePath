/**
 * The whole cube laid flat (U on top, then L F R B, then D), with every square a
 * button you can tap: for fixing a scan (tap-to-fix) and for typing a cube in.
 * The middle squares never move, so they aren't buttons.
 */
import { CENTER_STICKERS, FACES, type Face } from "@solvepath/cube-core";

const SPOTS: Record<Face, [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
};
const CENTERS = new Set<number>(Object.values(CENTER_STICKERS));

export function StickerNet({
  colors,
  label,
  squareLabel,
  onTap,
  doubtful = [],
  pointed = [],
  selected = null,
  small = false,
  testId,
}: {
  /** Each of the 54 squares' color, as #rrggbb, in facelet order. */
  colors: readonly string[];
  label: string;
  /** Words for a square, for screen readers (position 0 to 53). */
  squareLabel: (position: number) => string;
  /** Called with a square's position when it's tapped. No taps without it. */
  onTap?: (position: number) => void;
  /** Squares we're not sure about: drawn with a dashed outline. */
  doubtful?: readonly number[];
  /** Squares we're pointing at (a piece to fix): drawn with a thick solid outline. */
  pointed?: readonly number[];
  selected?: number | null;
  /** Small squares, for a picture that isn't for tapping (the timer's scramble). */
  small?: boolean;
  testId?: string;
}) {
  return (
    <div
      className={`grid w-fit grid-cols-4 ${small ? "gap-0.5" : "gap-1.5"}`}
      role="group"
      aria-label={label}
      data-testid={testId}
    >
      {FACES.map((face) => {
        const base = FACES.indexOf(face) * 9;
        return (
          <div
            key={face}
            className={`grid grid-cols-3 ${small ? "gap-px" : "gap-0.5"}`}
            style={{ gridColumn: SPOTS[face][0] + 1, gridRow: SPOTS[face][1] + 1 }}
          >
            {Array.from({ length: 9 }, (_, i) => {
              const pos = base + i;
              const style = { backgroundColor: colors[pos] };
              const doubt = doubtful.includes(pos);
              const point = pointed.includes(pos);
              const ring = point
                ? "outline-4 outline-offset-1 outline-danger outline-solid"
                : doubt
                  ? "outline-2 outline-offset-1 outline-text outline-dashed"
                  : "";
              const picked = selected === pos ? "ring-4 ring-focus" : "";
              const size = small ? "size-3 rounded-[2px]" : "size-7 rounded-sm max-md:size-6";
              if (!onTap || CENTERS.has(pos)) {
                return (
                  <span
                    key={i}
                    className={`${size} ${ring}`}
                    style={style}
                    data-pos={pos}
                    data-doubtful={doubt || undefined}
                    data-pointed={point || undefined}
                  />
                );
              }
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={squareLabel(pos)}
                  onClick={() => onTap(pos)}
                  className={`${size} ${ring} ${picked}`}
                  style={style}
                  data-pos={pos}
                  data-doubtful={doubt || undefined}
                  data-pointed={point || undefined}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

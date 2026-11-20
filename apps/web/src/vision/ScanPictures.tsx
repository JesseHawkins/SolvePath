/** Pictures of what a scan read: one face's squares, or the whole cube laid flat. */
import { FACES, facelets, type CubeState, type Face } from "@solvepath/cube-core";
import { oklabToHex, type Lab } from "@solvepath/vision";
import { useTranslation } from "react-i18next";

/** A captured face: 9 squares in the colors we read, as the camera saw them. */
export function FaceSwatch({ colors, label }: { colors: Lab[]; label: string }) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <div
        className="grid grid-cols-3 gap-0.5 rounded-md bg-bg p-0.5"
        role="img"
        aria-label={label}
      >
        {colors.map((c, i) => (
          <span key={i} className="size-4 rounded-sm" style={{ backgroundColor: oklabToHex(c) }} />
        ))}
      </div>
      <figcaption className="text-xs text-muted">{label}</figcaption>
    </figure>
  );
}

/** The whole cube laid flat: U on top, then L F R B, then D. */
export function CubeNet({
  state,
  colors,
  doubtful = [],
}: {
  state: CubeState;
  colors: Record<Face, Lab>;
  /** Sticker positions we're not sure about: drawn with an outline. */
  doubtful?: readonly number[];
}) {
  const { t } = useTranslation();
  const labels = facelets(state);
  const spots: Record<Face, [number, number]> = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2],
  };
  return (
    <div className="my-2 grid w-fit grid-cols-4 gap-1" role="img" aria-label={t("scan.netLabel")}>
      {FACES.map((face) => (
        <div
          key={face}
          className="grid grid-cols-3 gap-0.5"
          style={{ gridColumn: spots[face][0] + 1, gridRow: spots[face][1] + 1 }}
        >
          {labels.slice(FACES.indexOf(face) * 9, FACES.indexOf(face) * 9 + 9).map((l, i) => (
            <span
              key={i}
              className={`size-4 rounded-sm ${
                doubtful.includes(FACES.indexOf(face) * 9 + i)
                  ? "outline-2 outline-offset-1 outline-text outline-dashed"
                  : ""
              }`}
              data-doubtful={doubtful.includes(FACES.indexOf(face) * 9 + i) || undefined}
              style={{ backgroundColor: oklabToHex(colors[l]) }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

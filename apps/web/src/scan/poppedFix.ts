/**
 * The words for fixing a popped cube (M4): which piece to fix and how, by its colors.
 * Any one piece fixed the right way makes the cube solvable (see `Popped` in vision),
 * so these name the one the scan picked. Returns a text key and its values.
 */
import type { Face } from "@solvepath/cube-core";
import type { Popped } from "@solvepath/vision";

export type PoppedFixText =
  | { key: "scanPage.popped.twist"; values: Record<"a" | "b" | "c" | "from" | "to", string> }
  | { key: "scanPage.popped.flip"; values: Record<"a" | "b", string> }
  | { key: "scanPage.popped.swap"; values: Record<"a" | "b" | "c" | "d" | "from" | "to", string> };

export function poppedFixText(popped: Popped, word: (face: Face) => string): PoppedFixText {
  const [first, second] = popped.pieces;
  const w = (f: Face | null | undefined) => (f ? word(f) : "");
  if (popped.kind === "twisted-corner") {
    return {
      key: "scanPage.popped.twist",
      values: {
        a: w(first?.[0]),
        b: w(first?.[1]),
        c: w(first?.[2]),
        from: w(popped.from),
        to: w(popped.to),
      },
    };
  }
  if (popped.kind === "flipped-edge") {
    return { key: "scanPage.popped.flip", values: { a: w(first?.[0]), b: w(first?.[1]) } };
  }
  return {
    key: "scanPage.popped.swap",
    values: {
      a: w(first?.[0]),
      b: w(first?.[1]),
      c: w(second?.[0]),
      d: w(second?.[1]),
      from: w(popped.from),
      to: w(popped.to),
    },
  };
}

/** Types for the vendored min2phase.js (only what we use). */
declare const min2phase: {
  Search: new () => {
    /** A solution of at most maxDepth moves (like "R U2 F' "), or "Error N". */
    solution(
      facelets: string,
      maxDepth: number,
      probeMax: number,
      probeMin: number,
      verbose: number,
    ): string;
    /** Keeps searching for a solution shorter than the last one found. */
    next(probeMax: number, probeMin: number, verbose: number): string;
  };
  initFull(): void;
};
export default min2phase;

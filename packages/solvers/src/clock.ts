/** Milliseconds from a high-resolution clock (Web Workers and Node both have one). */
export const now = (): number =>
  (globalThis as unknown as { performance: { now(): number } }).performance.now();

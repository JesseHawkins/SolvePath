/**
 * The flat picture of a cube used by CubeThumb and the "Your cube" wallpaper: the top,
 * front, and right faces, seen from above the front right corner.
 */
const COS = Math.cos(Math.PI / 6);

/** 3D (x right, y up, z toward you; the cube fills 0 to 3) to the picture. */
export const project = (x: number, y: number, z: number): [number, number] => [
  (x - z) * COS,
  (x + z) * 0.5 - y,
];

/** The four corners of each sticker, in Kociemba order for U (0-8), R (9-17), and F (18-26). */
export const ISO_STICKERS: [number, number][][] = [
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

export const ISO_VIEW = (() => {
  const points = ISO_STICKERS.flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = 0.15;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return `${minX} ${minY} ${Math.max(...xs) - minX + pad} ${Math.max(...ys) - minY + pad}`;
})();

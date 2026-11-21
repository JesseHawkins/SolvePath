/**
 * Wallpapers: quiet geometric patterns behind the page, drawn in code so they work with any
 * theme (owner's picks, M8.5 rounds 1 and 2). Each one is an SVG made here: most are a small
 * tile that repeats, so lines stay sharp at any screen size. Random draws one big picture
 * from a seed (Shuffle picks a new seed). Your cube tiles little copies of the Solve cube.
 *
 * Wallpapers carry no text, so they don't change any contrast: text is always on a card or
 * on the page color, and the lines are faint.
 */
import { ISO_STICKERS, ISO_VIEW } from "../components/isoCube";

export const WALLPAPER_IDS = [
  "none",
  "cube-grid",
  "stacked-cubes",
  "facets",
  "dots",
  "sticker-tiles",
  "honeycomb",
  "pinstripe",
  "triangles",
  "random",
  "your-cube",
] as const;
export type WallpaperId = (typeof WALLPAPER_IDS)[number];
export const DEFAULT_WALLPAPER: WallpaperId = "cube-grid";

export function isWallpaperId(value: unknown): value is WallpaperId {
  return typeof value === "string" && (WALLPAPER_IDS as readonly string[]).includes(value);
}

export interface WallpaperInput {
  /** Line color (white on dark themes, black on light ones). */
  ink: string;
  /** How strong the lines are (1 is normal). */
  strength: number;
  accent: string;
  /** For Random. */
  seed: number;
  /** For Your cube: the 27 sticker colors seen (top, right, front), as CSS colors. */
  cube?: readonly string[];
}

/** An SVG to paint behind the page. `repeat`: a tile to repeat; otherwise it covers the page. */
export interface Wallpaper {
  svg: string;
  repeat: boolean;
  /** The tile's size in CSS pixels (for repeating tiles). */
  width: number;
  height: number;
}

const f = (n: number) => (Math.round(n * 100) / 100).toString();
const pts = (p: readonly (readonly [number, number])[]) =>
  p.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");

/** A small seeded random number maker (mulberry32): the same seed, the same picture. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws shapes in a w by h tile, with copies shifted a tile over, so the edges join up. */
function tile(w: number, h: number, draw: (dx: number, dy: number) => string): Wallpaper {
  let body = "";
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) body += draw(dx, dy);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}">${body}</svg>`,
    repeat: true,
    width: w,
    height: h,
  };
}

/** The three faces of a little cube standing on its corner, centered at (cx, cy). */
function isoFaces(cx: number, cy: number, a: number) {
  const k = 0.866 * a;
  return {
    top: [
      [cx, cy - a],
      [cx + k, cy - a / 2],
      [cx, cy],
      [cx - k, cy - a / 2],
    ] as [number, number][],
    left: [
      [cx - k, cy - a / 2],
      [cx, cy],
      [cx, cy + a],
      [cx - k, cy + a / 2],
    ] as [number, number][],
    right: [
      [cx + k, cy - a / 2],
      [cx, cy],
      [cx, cy + a],
      [cx + k, cy + a / 2],
    ] as [number, number][],
  };
}

export function wallpaper(id: WallpaperId, input: WallpaperInput): Wallpaper | null {
  const { ink, accent } = input;
  const o = (opacity: number) => f(opacity * input.strength);
  const line = (x1: number, y1: number, x2: number, y2: number, op: number, width = 1) =>
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${ink}" stroke-opacity="${o(op)}" stroke-width="${width}"/>`;
  const poly = (p: [number, number][], fill: string, op: number) =>
    `<polygon points="${pts(p)}" fill="${fill}" fill-opacity="${o(op)}"/>`;
  const outline = (p: [number, number][], op: number) =>
    `<polygon points="${pts(p)}" fill="none" stroke="${ink}" stroke-opacity="${o(op)}" stroke-width="1"/>`;

  switch (id) {
    case "none":
      return null;

    case "cube-grid": {
      // Lines up and down, and both ways at 30 degrees: a grid of cubes.
      const p = 30;
      const h = (2 * p) / Math.sqrt(3);
      return tile(2 * p, h, (dx, dy) => {
        let s = line(dx, dy, dx, dy + h, 0.07) + line(dx + p, dy, dx + p, dy + h, 0.07);
        s += line(dx, dy, dx + 2 * p, dy + h, 0.07) + line(dx, dy + h, dx + 2 * p, dy, 0.07);
        return s;
      });
    }

    case "stacked-cubes": {
      const a = 22;
      const w = Math.sqrt(3) * a;
      const h = 3 * a;
      return tile(w, h, (dx, dy) =>
        [
          [0, 0],
          [w / 2, 1.5 * a],
        ]
          .map(([x, y]) => {
            const q = isoFaces(dx + x!, dy + y!, a);
            return poly(q.top, ink, 0.07) + poly(q.left, ink, 0.035) + poly(q.right, ink, 0.012);
          })
          .join(""),
      );
    }

    case "facets": {
      // Low-poly triangles. The jitter repeats with the tile, so the edges join up.
      const cols = 6;
      const rows = 4;
      const w = 600;
      const h = 400;
      const at = (r: number, c: number): [number, number] => {
        const rr = ((r % rows) + rows) % rows;
        const cc = ((c % cols) + cols) % cols;
        return [
          (c * w) / cols + (((cc * 37 + rr * 53) % 29) - 14) * 2.2,
          (r * h) / rows + (((cc * 61 + rr * 17) % 23) - 11) * 2.2,
        ];
      };
      return tile(w, h, (dx, dy) => {
        let s = "";
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const shift = (p: [number, number]): [number, number] => [p[0] + dx, p[1] + dy];
            const A = shift(at(r, c));
            const B = shift(at(r, c + 1));
            const D = shift(at(r + 1, c));
            const E = shift(at(r + 1, c + 1));
            const m = (r * 7 + c * 3) % 5;
            s += m === 0 ? poly([A, B, E], accent, 0.09) : poly([A, B, E], ink, 0.012 + m * 0.009);
            s += poly([A, E, D], ink, 0.006 + ((m + 2) % 5) * 0.008);
          }
        }
        return s;
      });
    }

    case "dots":
      return tile(
        20,
        20,
        (dx, dy) =>
          `<circle cx="${f(dx + 10)}" cy="${f(dy + 10)}" r="1.5" fill="${ink}" fill-opacity="${o(0.14)}"/>`,
      );

    case "sticker-tiles": {
      // 3 by 3 groups of little stickers; a few are a touch brighter.
      const g = 60;
      return tile(3 * g, 3 * g, (dx, dy) => {
        let s = "";
        for (let gy = 0; gy < 3; gy++) {
          for (let gx = 0; gx < 3; gx++) {
            for (let i = 0; i < 9; i++) {
              const bright = (i * 5 + gx * 7 + gy * 3) % 7 === 0;
              s += `<rect x="${f(dx + gx * g + 6 + (i % 3) * 16)}" y="${f(dy + gy * g + 6 + Math.floor(i / 3) * 16)}" width="13" height="13" rx="3" fill="${ink}" fill-opacity="${o(bright ? 0.1 : 0.04)}"/>`;
            }
          }
        }
        return s;
      });
    }

    case "honeycomb": {
      const r = 22;
      const w = 3 * r;
      const h = Math.sqrt(3) * r;
      const hex = (cx: number, cy: number) =>
        outline(
          Array.from({ length: 6 }, (_, t): [number, number] => [
            cx + r * Math.cos((t * Math.PI) / 3),
            cy + r * Math.sin((t * Math.PI) / 3),
          ]),
          0.08,
        );
      return tile(w, h, (dx, dy) => hex(dx, dy) + hex(dx + 1.5 * r, dy + h / 2));
    }

    case "pinstripe":
      return tile(14, 14, (dx, dy) => line(dx, dy + 14, dx + 14, dy, 0.055));

    case "triangles": {
      const s3 = 46;
      const th = s3 * 0.866;
      return tile(3 * s3, 6 * th, (dx, dy) => {
        let s = "";
        for (let row = 0; row < 6; row++) {
          const y = dy + row * th;
          for (let col = 0; col < 3; col++) {
            const x = dx + col * s3 + (row % 2 ? -s3 / 2 : 0);
            const strong = (col + row) % 3 === 0;
            s += poly(
              [
                [x, y + th],
                [x + s3 / 2, y],
                [x + s3, y + th],
              ],
              ink,
              strong ? 0.045 : 0.018,
            );
          }
        }
        return s;
      });
    }

    case "random": {
      // Shapes scattered at random from the seed: cubes, circles, triangles, and squares.
      const W = 1600;
      const H = 1000;
      const rand = seeded(input.seed);
      let s = "";
      for (let j = 0; j < 70; j++) {
        const cx = rand() * W;
        const cy = rand() * H;
        const size = 12 + rand() * 70;
        const hot = rand() < 0.12;
        const color = hot ? accent : ink;
        const op = hot ? 0.3 : 0.08 + rand() * 0.06;
        const filled = rand() < 0.45;
        const kind = Math.floor(rand() * 4);
        const paint = filled
          ? `fill="${color}" fill-opacity="${o(op * 0.45)}"`
          : `fill="none" stroke="${color}" stroke-opacity="${o(op)}" stroke-width="1.5"`;
        if (kind === 0) {
          const q = isoFaces(cx, cy, size * 0.8);
          s += `<polygon points="${pts([q.top[0]!, q.top[1]!, q.right[3]!, q.right[2]!, q.left[3]!, q.top[3]!])}" ${paint}/>`;
          s += `<polyline points="${pts([q.top[3]!, [cx, cy], q.top[1]!])}" fill="none" stroke="${color}" stroke-opacity="${o(op * 0.8)}" stroke-width="1.2"/>`;
          s += `<line x1="${f(cx)}" y1="${f(cy)}" x2="${f(cx)}" y2="${f(cy + size * 0.8)}" stroke="${color}" stroke-opacity="${o(op * 0.8)}" stroke-width="1.2"/>`;
        } else if (kind === 1) {
          s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(size * 0.55)}" ${paint}/>`;
        } else {
          const n = kind === 2 ? 3 : 4;
          const turn = rand() * Math.PI * 2;
          const corners = Array.from({ length: n }, (_, u): [number, number] => [
            cx + size * 0.7 * Math.cos(turn + (u * 2 * Math.PI) / n),
            cy + size * 0.7 * Math.sin(turn + (u * 2 * Math.PI) / n),
          ]);
          s += `<polygon points="${pts(corners)}" ${paint}/>`;
        }
      }
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${s}</svg>`,
        repeat: false,
        width: W,
        height: H,
      };
    }

    case "your-cube": {
      // Little copies of the Solve cube, in rows that shift half a cube each row.
      const colors = input.cube ?? [];
      const [vx, vy, vw, vh] = ISO_VIEW.split(" ").map(Number) as [number, number, number, number];
      const size = 34;
      const scale = size / vw;
      const w = 2 * (size + 10);
      const h = 2 * (vh * scale + 8);
      const one = (x: number, y: number) =>
        ISO_STICKERS.map(
          (corners, i) =>
            `<polygon points="${pts(corners.map(([px, py]): [number, number] => [x + (px - vx) * scale, y + (py - vy) * scale]))}" fill="${colors[i] ?? ink}" fill-opacity="${o(0.16)}"/>`,
        ).join("");
      return tile(w, h, (dx, dy) => one(dx + 5, dy + 4) + one(dx + w / 2 + 5, dy + h / 2 + 4));
    }
  }
}

/** The wallpaper as a CSS background (image, repeat, and size). */
export function wallpaperCss(paper: Wallpaper | null): {
  backgroundImage: string;
  backgroundRepeat: string;
  backgroundSize: string;
} {
  if (!paper)
    return { backgroundImage: "none", backgroundRepeat: "no-repeat", backgroundSize: "auto" };
  return {
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(paper.svg)}")`,
    backgroundRepeat: paper.repeat ? "repeat" : "no-repeat",
    backgroundSize: paper.repeat ? `${f(paper.width)}px ${f(paper.height)}px` : "cover",
  };
}

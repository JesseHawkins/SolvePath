/**
 * Fills in the moves in packages/algs/data/mosaics.json: npm run mosaics:make. Slow (a few
 * seconds a cube). Then npm test checks every cube (packages/algs/src/mosaics.test.ts).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatAlg } from "@solvepath/cube-core";
import { it } from "vitest";
import { mosaicTile } from "../src/mosaic";

const FILE = fileURLToPath(new URL("../../algs/data/mosaics.json", import.meta.url));

it("makes the mosaic moves", () => {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as {
    mosaics: { columns: number; picture: string[]; tiles: unknown[] }[];
  };
  for (const m of data.mosaics) {
    const rows = m.picture.length / 3;
    m.tiles = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < m.columns; c++) {
        const tile = [0, 1, 2].map((i) => m.picture[r * 3 + i]!.slice(c * 3, c * 3 + 3)).join("");
        const found = mosaicTile(tile, { tries: 10 });
        m.tiles.push({ front: found.front, top: found.top, moves: formatAlg(found.moves) });
      }
    }
  }
  writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
});

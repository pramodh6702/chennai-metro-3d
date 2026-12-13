import { describe, expect, it } from "vitest";
import {
  TILE_MAGIC,
  TILE_SIZE_M,
  decodeTile,
  encodeTile,
  generateTile,
  loadTile,
  tileWorldOrigin,
  tilesAround,
  worldToTile,
} from "@/sim/tiles";

describe("city tiles", () => {
  it("is deterministic for a given tile coordinate", () => {
    const a = generateTile(12, -7);
    const b = generateTile(12, -7);
    expect(a).toEqual(b);
    expect(generateTile(12, -6)).not.toEqual(a);
  });

  it("round-trips through the binary encoding", () => {
    const tile = generateTile(3, 4);
    const bytes = encodeTile(tile);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe(TILE_MAGIC);
    expect(decodeTile(bytes)).toEqual(tile);
  });

  it("encodes the full render pipeline without loss", () => {
    expect(loadTile(-2, 9)).toEqual(generateTile(-2, 9));
  });

  it("rejects corrupt payloads", () => {
    const bytes = encodeTile(generateTile(0, 0));
    expect(() => decodeTile(bytes.slice(0, 4))).toThrow(/truncated/i);

    const corrupt = new Uint8Array(bytes);
    corrupt[0] = 0;
    expect(() => decodeTile(corrupt)).toThrow(/magic/i);
  });

  it("maps world positions to tiles and back", () => {
    expect(worldToTile(0, 0)).toEqual({ tx: 0, ty: 0 });
    expect(worldToTile(-1, -1)).toEqual({ tx: -1, ty: -1 });
    expect(worldToTile(TILE_SIZE_M - 1, TILE_SIZE_M + 1)).toEqual({ tx: 0, ty: 1 });
    expect(tileWorldOrigin(2, -3)).toEqual({ x: 2 * TILE_SIZE_M, z: -3 * TILE_SIZE_M });
  });

  it("returns only tiles inside the requested radius", () => {
    const tiles = tilesAround(0, 0, 1000);
    expect(tiles).toContainEqual({ tx: 0, ty: 0 });
    expect(tiles).toContainEqual({ tx: -1, ty: 0 });
    expect(tiles).not.toContainEqual({ tx: 3, ty: 3 });
    expect(tiles.length).toBeLessThanOrEqual(16);

    const close = tilesAround(0, 0, 500);
    expect(close).toHaveLength(4);
  });

  it("keeps buildings on their blocks and inside the tile", () => {
    for (const [tx, ty] of [
      [0, 0],
      [4, -3],
      [-8, 12],
      [21, 5],
    ]) {
      const tile = generateTile(tx as number, ty as number);
      for (const building of tile.buildings) {
        expect(building.xDm).toBeGreaterThanOrEqual(0);
        expect(building.zDm).toBeLessThanOrEqual(TILE_SIZE_M * 10);
        expect(building.heightM).toBeGreaterThan(5);
        expect(building.heightM).toBeLessThan(255);
        expect(building.colorIndex).toBeGreaterThanOrEqual(0);
        expect(building.rotationDeg).toBeLessThan(256);
      }
    }
  });
});

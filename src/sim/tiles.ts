/**
 * Deterministic city tiles.
 *
 * Chennai's city fabric is generated from the tile coordinate alone, so the
 * same 900 m tile always produces the same buildings on every client and after
 * a reload. Tiles are encoded to a compact binary payload before rendering;
 * the renderer decodes the payload, which keeps generation, encoding, decoding
 * and rendering in lock-step (and is covered by round-trip tests).
 */

export const TILE_SIZE_M = 900;
export const TILE_MAGIC = "CMT1";
const HEADER_BYTES = 12;
const BUILDING_BYTES = 10;
const TREE_BYTES = 6;

export const BUILDING_COLORS = [
  0xd9d4c7, 0xc9c2b2, 0xb9b3a6, 0xe4dfd4, 0xa9b0b5, 0x8fa3ad, 0xc7b299, 0xb08f6a,
] as const;

export const ROOF_COLORS = [0x6b6b6b, 0x7a7a7a, 0x5c5c5c] as const;

export interface TileBuilding {
  /** Offset from the tile origin, decimetres. */
  xDm: number;
  zDm: number;
  widthM: number;
  depthM: number;
  heightM: number;
  /** Rotation in whole degrees, 0-359. */
  rotationDeg: number;
  colorIndex: number;
}

export interface TileTree {
  xDm: number;
  zDm: number;
  radiusDm: number;
}

export interface TileData {
  tx: number;
  ty: number;
  size: number;
  buildings: TileBuilding[];
  trees: TileTree[];
}

export function tileKey(tx: number, ty: number): string {
  return `${tx}:${ty}`;
}

export function tileWorldOrigin(tx: number, ty: number): { x: number; z: number } {
  return { x: tx * TILE_SIZE_M, z: ty * TILE_SIZE_M };
}

export function worldToTile(x: number, z: number): { tx: number; ty: number } {
  return { tx: Math.floor(x / TILE_SIZE_M), ty: Math.floor(z / TILE_SIZE_M) };
}

export function tilesAround(x: number, z: number, radiusMeters = 1800): { tx: number; ty: number }[] {
  const centre = worldToTile(x, z);
  const reach = Math.ceil(radiusMeters / TILE_SIZE_M);
  const tiles: { tx: number; ty: number }[] = [];
  for (let ty = centre.ty - reach; ty <= centre.ty + reach; ty += 1) {
    for (let tx = centre.tx - reach; tx <= centre.tx + reach; tx += 1) {
      const origin = tileWorldOrigin(tx, ty);
      const dx = Math.max(origin.x - x, 0, x - (origin.x + TILE_SIZE_M));
      const dz = Math.max(origin.z - z, 0, z - (origin.z + TILE_SIZE_M));
      if (Math.hypot(dx, dz) <= radiusMeters) tiles.push({ tx, ty });
    }
  }
  return tiles;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileSeed(tx: number, ty: number): number {
  return (Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663) ^ 0x9e3779b9) >>> 0;
}

const GRID = 4;
const BLOCK_M = TILE_SIZE_M / GRID;
const ROAD_M = 18;

/** Generate the buildings and trees for a tile deterministically. */
export function generateTile(tx: number, ty: number): TileData {
  const random = mulberry32(tileSeed(tx, ty));
  const buildings: TileBuilding[] = [];
  const trees: TileTree[] = [];
  const isPark = random() < 0.12;

  if (isPark) {
    const count = 26 + Math.floor(random() * 18);
    for (let i = 0; i < count; i += 1) {
      trees.push({
        xDm: Math.round((random() * (TILE_SIZE_M - 80) + 40) * 10),
        zDm: Math.round((random() * (TILE_SIZE_M - 80) + 40) * 10),
        radiusDm: Math.round((18 + random() * 26) * 10),
      });
    }
    return { tx, ty, size: TILE_SIZE_M, buildings, trees };
  }

  // Each 225 m block is split into a 3×3 lot grid, giving a dense,
  // walkable-looking city fabric with lanes between the buildings.
  const LOTS_PER_BLOCK = 3;
  const SETBACK_M = ROAD_M / 2 + 6;
  const usable = BLOCK_M - SETBACK_M * 2;
  const lotM = usable / LOTS_PER_BLOCK;

  for (let bx = 0; bx < GRID; bx += 1) {
    for (let bz = 0; bz < GRID; bz += 1) {
      for (let lx = 0; lx < LOTS_PER_BLOCK; lx += 1) {
        for (let lz = 0; lz < LOTS_PER_BLOCK; lz += 1) {
          // Leave occasional courtyards and open plots.
          if (random() < 0.12) {
            trees.push({
              xDm: Math.round((bx * BLOCK_M + SETBACK_M + (lx + 0.5) * lotM) * 10),
              zDm: Math.round((bz * BLOCK_M + SETBACK_M + (lz + 0.5) * lotM) * 10),
              radiusDm: Math.round((16 + random() * 18) * 10),
            });
            continue;
          }

          const tower = random() < 0.09;
          const width = tower
            ? 17 + Math.round(random() * 10)
            : 15 + Math.round(random() * Math.max(1, lotM - 19));
          const depth = tower
            ? 17 + Math.round(random() * 10)
            : 15 + Math.round(random() * Math.max(1, lotM - 19));
          const jitterX = (random() - 0.5) * Math.max(0, lotM - width - 4);
          const jitterZ = (random() - 0.5) * Math.max(0, lotM - depth - 4);
          const cx = bx * BLOCK_M + SETBACK_M + (lx + 0.5) * lotM + jitterX;
          const cz = bz * BLOCK_M + SETBACK_M + (lz + 0.5) * lotM + jitterZ;

          const distanceFromCentre = Math.hypot(cx - TILE_SIZE_M / 2, cz - TILE_SIZE_M / 2);
          const heightBias = Math.max(0.4, 1.2 - distanceFromCentre / TILE_SIZE_M);
          const height = tower
            ? 56 + Math.round(random() * 46)
            : Math.max(6, Math.round((8 + random() * 46) * heightBias));

          buildings.push({
            xDm: Math.round(cx * 10),
            zDm: Math.round(cz * 10),
            widthM: width,
            depthM: depth,
            heightM: height,
            rotationDeg: Math.floor(random() * 6) * 15,
            colorIndex: Math.floor(random() * BUILDING_COLORS.length),
          });

          if (random() < 0.3) {
            trees.push({
              xDm: Math.round((cx + width / 2 + 4) * 10),
              zDm: Math.round((cz + depth / 2 + 4) * 10),
              radiusDm: Math.round((11 + random() * 12) * 10),
            });
          }
        }
      }
    }
  }

  return { tx, ty, size: TILE_SIZE_M, buildings, trees };
}

/** Encode a tile to the compact binary payload used by the renderer. */
export function encodeTile(tile: TileData): Uint8Array {
  const bytes = new Uint8Array(
    HEADER_BYTES + tile.buildings.length * BUILDING_BYTES + tile.trees.length * TREE_BYTES,
  );
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < 4; i += 1) bytes[i] = TILE_MAGIC.charCodeAt(i);
  view.setInt16(4, tile.tx, true);
  view.setInt16(6, tile.ty, true);
  view.setUint16(8, tile.buildings.length, true);
  view.setUint16(10, tile.trees.length, true);

  let offset = HEADER_BYTES;
  for (const building of tile.buildings) {
    view.setUint16(offset, building.xDm, true);
    view.setUint16(offset + 2, building.zDm, true);
    bytes[offset + 4] = building.widthM;
    bytes[offset + 5] = building.depthM;
    bytes[offset + 6] = building.heightM;
    bytes[offset + 7] = building.rotationDeg;
    bytes[offset + 8] = building.colorIndex;
    bytes[offset + 9] = 0;
    offset += BUILDING_BYTES;
  }
  for (const tree of tile.trees) {
    view.setUint16(offset, tree.xDm, true);
    view.setUint16(offset + 2, tree.zDm, true);
    view.setUint16(offset + 4, tree.radiusDm, true);
    offset += TREE_BYTES;
  }

  return bytes;
}

/** Decode the binary payload back into renderable tile data. */
export function decodeTile(bytes: Uint8Array): TileData {
  if (bytes.length < HEADER_BYTES) throw new Error("Tile payload is truncated");
  for (let i = 0; i < 4; i += 1) {
    if (bytes[i] !== TILE_MAGIC.charCodeAt(i)) throw new Error("Tile payload has a bad magic header");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tx = view.getInt16(4, true);
  const ty = view.getInt16(6, true);
  const buildingCount = view.getUint16(8, true);
  const treeCount = view.getUint16(10, true);

  const expected = HEADER_BYTES + buildingCount * BUILDING_BYTES + treeCount * TREE_BYTES;
  if (bytes.length < expected) throw new Error("Tile payload is truncated");

  const buildings: TileBuilding[] = [];
  const trees: TileTree[] = [];
  let offset = HEADER_BYTES;
  for (let i = 0; i < buildingCount; i += 1) {
    buildings.push({
      xDm: view.getUint16(offset, true),
      zDm: view.getUint16(offset + 2, true),
      widthM: bytes[offset + 4] as number,
      depthM: bytes[offset + 5] as number,
      heightM: bytes[offset + 6] as number,
      rotationDeg: bytes[offset + 7] as number,
      colorIndex: bytes[offset + 8] as number,
    });
    offset += BUILDING_BYTES;
  }
  for (let i = 0; i < treeCount; i += 1) {
    trees.push({
      xDm: view.getUint16(offset, true),
      zDm: view.getUint16(offset + 2, true),
      radiusDm: view.getUint16(offset + 4, true),
    });
    offset += TREE_BYTES;
  }

  return { tx, ty, size: TILE_SIZE_M, buildings, trees };
}

/** Full pipeline used by the renderer: generate → encode → decode. */
export function loadTile(tx: number, ty: number): TileData {
  return decodeTile(encodeTile(generateTile(tx, ty)));
}

/** Roads of a tile, expressed as a grid of centre lines in tile-local metres. */
export function tileRoads(): { horizontal: number[]; vertical: number[]; width: number } {
  const lines: number[] = [];
  for (let i = 0; i <= GRID; i += 1) lines.push(i * BLOCK_M);
  return { horizontal: lines, vertical: lines, width: ROAD_M };
}

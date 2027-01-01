// Where a visitor may stand, and how to walk from one point to another.
import { DIVIDERS, DOOR_HALF, HALL } from './layout.js';
import { lerp } from './math.js';

const BODY = 0.38; // clearance to walls
const BENCH_CLEARANCE = 0.3;
const CELL = 0.25; // path-finding grid
const COLS = (HALL.east - HALL.west) / CELL + 1;
const ROWS = (2 * HALL.halfDepth) / CELL + 1;
const cellX = (col) => HALL.west + col * CELL;
const cellZ = (row) => -HALL.halfDepth + row * CELL;
const colOf = (cell) => cell % COLS;
const rowOf = (cell) => Math.floor(cell / COLS);

/** @param benches list of [x, z, sizeX, sizeZ] */
export function createNavigation(benches) {
  function isFree(x, z) {
    const az = Math.abs(z);
    const inHall = x > HALL.west + BODY && x < HALL.east - BODY && az < HALL.halfDepth - BODY;
    if (!inHall) return false;
    const inDivider = DIVIDERS.some(([from, to]) => x > from - BODY && x < to + BODY);
    if (inDivider && az > DOOR_HALF - BODY) return false;
    return !benches.some(
      ([bx, bz, sx, sz]) =>
        Math.abs(x - bx) < sx / 2 + BENCH_CLEARANCE && Math.abs(z - bz) < sz / 2 + BENCH_CLEARANCE,
    );
  }

  const walkable = new Uint8Array(COLS * ROWS);
  for (let cell = 0; cell < walkable.length; cell++) {
    walkable[cell] = isFree(cellX(colOf(cell)), cellZ(rowOf(cell)));
  }

  /** The point itself if one can stand there, otherwise the closest walkable cell. */
  function nearestFree(x, z) {
    if (isFree(x, z)) return [x, z];
    let best = null;
    let bestDistance = Infinity;
    for (let cell = 0; cell < walkable.length; cell++) {
      if (!walkable[cell]) continue;
      const cx = cellX(colOf(cell));
      const cz = cellZ(rowOf(cell));
      const distance = (cx - x) ** 2 + (cz - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = [cx, cz];
      }
    }
    return best;
  }

  function isLineFree(a, b) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      if (!isFree(lerp(a[0], b[0], t), lerp(a[1], b[1], t))) return false;
    }
    return true;
  }

  function closestCell([x, z]) {
    const col = Math.round((x - HALL.west) / CELL);
    const row = Math.round((z + HALL.halfDepth) / CELL);
    let best = -1;
    let bestDistance = Infinity;
    for (let r = row - 2; r <= row + 2; r++) {
      for (let c = col - 2; c <= col + 2; c++) {
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !walkable[r * COLS + c]) continue;
        const distance = (cellX(c) - x) ** 2 + (cellZ(r) - z) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = r * COLS + c;
        }
      }
    }
    return best;
  }

  /** A* over the grid. Returns the visited-from table, to be read backwards from goal. */
  function search(start, goal) {
    const cost = new Float32Array(COLS * ROWS).fill(1e9);
    const from = new Int32Array(COLS * ROWS).fill(-1);
    const open = new Set([start]);
    cost[start] = 0;
    const estimate = (cell) => Math.hypot(colOf(cell) - colOf(goal), rowOf(cell) - rowOf(goal));
    while (open.size) {
      let current = -1;
      let lowest = Infinity;
      for (const cell of open) {
        const total = cost[cell] + estimate(cell);
        if (total < lowest) {
          lowest = total;
          current = cell;
        }
      }
      if (current === goal) break;
      open.delete(current);
      const col = colOf(current);
      const row = rowOf(current);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const c = col + dc;
          const r = row + dr;
          const next = r * COLS + c;
          if ((!dc && !dr) || c < 0 || r < 0 || c >= COLS || r >= ROWS || !walkable[next]) continue;
          // no cutting across the corner of an obstacle
          const diagonal = dc && dr;
          if (diagonal && !(walkable[row * COLS + c] && walkable[r * COLS + col])) continue;
          const nextCost = cost[current] + Math.hypot(dc, dr);
          if (nextCost < cost[next] - 1e-6) {
            cost[next] = nextCost;
            from[next] = current;
            open.add(next);
          }
        }
      }
    }
    return from;
  }

  /** Shortest list of [x, z] corner points from a to b; both are moved to free floor first. */
  function route(a, b) {
    a = nearestFree(...a);
    b = nearestFree(...b);
    if (isLineFree(a, b)) return [a, b];

    const goal = closestCell(b);
    const from = search(closestCell(a), goal);
    const path = [b];
    for (let cell = goal; cell >= 0; cell = from[cell]) {
      path.push([cellX(colOf(cell)), cellZ(rowOf(cell))]);
    }
    path.push(a);
    path.reverse();

    // skip every corner that can be walked past in a straight line
    const corners = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
      let j = path.length - 1;
      while (j > i + 1 && !isLineFree(path[i], path[j])) j--;
      corners.push(path[j]);
      i = j;
    }
    return corners;
  }

  return { isFree, nearestFree, route };
}

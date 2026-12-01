/**
 * Grid helpers shared by all planners.
 *
 * A grid is { rows, cols, cells } where cells is a flat Uint8Array:
 *   0 = free, 1 = wall, 2 = mud (costs MUD_COST to enter)
 * A cell is addressed by its index i = r * cols + c.
 */

export const FREE = 0;
export const WALL = 1;
export const MUD = 2;
export const MUD_COST = 5;

export function createGrid(rows, cols) {
  return { rows, cols, cells: new Uint8Array(rows * cols) };
}

export const idx = (grid, r, c) => r * grid.cols + c;
export const rowOf = (grid, i) => Math.floor(i / grid.cols);
export const colOf = (grid, i) => i % grid.cols;

/** Cost of stepping INTO cell i (diagonal steps cost √2 times more). */
export function stepCost(grid, i, diagonal = false) {
  const base = grid.cells[i] === MUD ? MUD_COST : 1;
  return diagonal ? base * Math.SQRT2 : base;
}

const STRAIGHT = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
const DIAGONAL = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
];

/**
 * Walkable neighbours of cell i as [index, isDiagonal] pairs.
 * Diagonal moves are not allowed to cut corners between two walls.
 */
export function neighbors(grid, i, allowDiagonal = false) {
  const r = rowOf(grid, i);
  const c = colOf(grid, i);
  const out = [];
  const free = (rr, cc) =>
    rr >= 0 &&
    rr < grid.rows &&
    cc >= 0 &&
    cc < grid.cols &&
    grid.cells[rr * grid.cols + cc] !== WALL;

  for (const [dr, dc] of STRAIGHT) {
    if (free(r + dr, c + dc)) out.push([(r + dr) * grid.cols + c + dc, false]);
  }
  if (allowDiagonal) {
    for (const [dr, dc] of DIAGONAL) {
      if (free(r + dr, c + dc) && free(r + dr, c) && free(r, c + dc)) {
        out.push([(r + dr) * grid.cols + c + dc, true]);
      }
    }
  }
  return out;
}

/** Admissible heuristic: Manhattan for 4-way moves, octile for 8-way moves. */
export function heuristic(grid, a, b, allowDiagonal = false) {
  const dr = Math.abs(rowOf(grid, a) - rowOf(grid, b));
  const dc = Math.abs(colOf(grid, a) - colOf(grid, b));
  if (!allowDiagonal) return dr + dc;
  return Math.max(dr, dc) + (Math.SQRT2 - 1) * Math.min(dr, dc);
}

/** Follows parent links back from the goal. Returns [] if the goal was never reached. */
export function reconstructPath(parent, start, goal) {
  if (start !== goal && parent[goal] === -1) return [];
  const path = [goal];
  let cur = goal;
  while (cur !== start) {
    cur = parent[cur];
    path.push(cur);
  }
  return path.reverse();
}

/** Total cost of a path (cost of entering every cell after the start). */
export function pathCost(grid, path) {
  let cost = 0;
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1];
    const b = path[k];
    const diagonal = rowOf(grid, a) !== rowOf(grid, b) && colOf(grid, a) !== colOf(grid, b);
    cost += stepCost(grid, b, diagonal);
  }
  return cost;
}

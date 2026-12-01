import { MinHeap } from "./MinHeap";
import { neighbors, heuristic, reconstructPath, stepCost } from "./grid";

/**
 * Every planner returns the same shape so the UI can replay any of them:
 *   visited: cells in the order they were expanded (for the animation)
 *   path:    cells from start to goal, or [] when there is no path
 */

/** Breadth-first search: shortest in number of steps, ignores mud cost. */
export function bfs(grid, start, goal, { allowDiagonal = false } = {}) {
  const n = grid.cells.length;
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const visited = [];
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const cur = queue[head++];
    visited.push(cur);
    if (cur === goal) break;
    for (const [next] of neighbors(grid, cur, allowDiagonal)) {
      if (seen[next]) continue;
      seen[next] = 1;
      parent[next] = cur;
      queue[tail++] = next;
    }
  }
  return { visited, path: reconstructPath(parent, start, goal) };
}

/**
 * Shared best-first search. The priority decides the algorithm:
 *   Dijkstra: g          (cost so far)            -> cheapest path, explores a lot
 *   A*:       g + h      (cost so far + estimate)  -> cheapest path, explores less
 *   Greedy:   h          (estimate only)           -> fast, path not always cheapest
 */
function bestFirst(grid, start, goal, allowDiagonal, priorityOf) {
  const n = grid.cells.length;
  const parent = new Int32Array(n).fill(-1);
  const g = new Float64Array(n).fill(Infinity);
  const closed = new Uint8Array(n);
  const visited = [];
  const open = new MinHeap();

  g[start] = 0;
  open.push(start, priorityOf(0, start));
  while (open.size > 0) {
    const cur = open.pop();
    if (closed[cur]) continue; // stale heap entry
    closed[cur] = 1;
    visited.push(cur);
    if (cur === goal) break;
    for (const [next, diagonal] of neighbors(grid, cur, allowDiagonal)) {
      if (closed[next]) continue;
      const cost = g[cur] + stepCost(grid, next, diagonal);
      if (cost < g[next]) {
        g[next] = cost;
        parent[next] = cur;
        open.push(next, priorityOf(cost, next));
      }
    }
  }
  return { visited, path: reconstructPath(parent, start, goal) };
}

export function dijkstra(grid, start, goal, { allowDiagonal = false } = {}) {
  return bestFirst(grid, start, goal, allowDiagonal, (cost) => cost);
}

export function astar(grid, start, goal, { allowDiagonal = false } = {}) {
  return bestFirst(
    grid,
    start,
    goal,
    allowDiagonal,
    (cost, cell) => cost + heuristic(grid, cell, goal, allowDiagonal)
  );
}

export function greedy(grid, start, goal, { allowDiagonal = false } = {}) {
  return bestFirst(grid, start, goal, allowDiagonal, (_cost, cell) =>
    heuristic(grid, cell, goal, allowDiagonal)
  );
}

export const PLANNERS = [
  {
    id: "astar",
    name: "A*",
    run: astar,
    optimal: true,
    note: "Cost so far + distance estimate. Finds the cheapest path while exploring far less than Dijkstra.",
  },
  {
    id: "dijkstra",
    name: "Dijkstra",
    run: dijkstra,
    optimal: true,
    note: "Expands cells in order of cost. Always finds the cheapest path, but searches in every direction.",
  },
  {
    id: "bfs",
    name: "Breadth-first search",
    run: bfs,
    optimal: false,
    note: "Fewest steps, but ignores mud: the path can be expensive when the terrain costs differ.",
  },
  {
    id: "greedy",
    name: "Greedy best-first",
    run: greedy,
    optimal: false,
    note: "Only follows the distance estimate. Very fast, but the path is often not the cheapest.",
  },
];

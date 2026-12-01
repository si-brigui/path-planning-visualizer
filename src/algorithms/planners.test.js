import { describe, it, expect } from "vitest";
import { createGrid, idx, WALL, MUD, pathCost, neighbors } from "./grid";
import { bfs, dijkstra, astar, greedy, PLANNERS } from "./planners";
import { generateMaze, scatter } from "./maze";
import { MinHeap } from "./MinHeap";

/** Checks that a path is connected, avoids walls and goes from start to goal. */
function expectValidPath(grid, path, start, goal, allowDiagonal = false) {
  expect(path[0]).toBe(start);
  expect(path[path.length - 1]).toBe(goal);
  for (let k = 1; k < path.length; k++) {
    expect(grid.cells[path[k]]).not.toBe(WALL);
    const next = neighbors(grid, path[k - 1], allowDiagonal).map(([i]) => i);
    expect(next).toContain(path[k]);
  }
}

describe("MinHeap", () => {
  it("pops in priority order and keeps insertion order on ties", () => {
    const h = new MinHeap();
    [["a", 3], ["b", 1], ["c", 2], ["d", 1]].forEach(([v, p]) => h.push(v, p));
    expect([h.pop(), h.pop(), h.pop(), h.pop()]).toEqual(["b", "d", "c", "a"]);
    expect(h.size).toBe(0);
  });
});

describe("planners on an empty grid", () => {
  const grid = createGrid(10, 10);
  const start = idx(grid, 0, 0);
  const goal = idx(grid, 9, 9);

  it.each(PLANNERS.map((p) => [p.name, p.run]))("%s finds a valid path", (_name, run) => {
    const { path } = run(grid, start, goal);
    expectValidPath(grid, path, start, goal);
    expect(path.length - 1).toBe(18); // Manhattan distance
  });

  it("uses diagonal moves when allowed", () => {
    const { path } = astar(grid, start, goal, { allowDiagonal: true });
    expectValidPath(grid, path, start, goal, true);
    expect(path.length - 1).toBe(9);
  });
});

describe("walls and mud", () => {
  it("returns an empty path when the goal is walled off", () => {
    const grid = createGrid(5, 5);
    for (let r = 0; r < 5; r++) grid.cells[idx(grid, r, 2)] = WALL;
    for (const run of [bfs, dijkstra, astar, greedy]) {
      expect(run(grid, idx(grid, 2, 0), idx(grid, 2, 4)).path).toEqual([]);
    }
  });

  it("Dijkstra and A* go around mud, BFS walks straight through it", () => {
    // The straight route crosses 3 mud columns (cost 3*5 + 3 = 18);
    // the detour through the free top row costs 4 + 6 + 4 = 14.
    const grid = createGrid(5, 7);
    for (let r = 1; r < 5; r++) {
      for (let c = 2; c <= 4; c++) grid.cells[idx(grid, r, c)] = MUD;
    }
    const start = idx(grid, 4, 0);
    const goal = idx(grid, 4, 6);

    const viaBfs = pathCost(grid, bfs(grid, start, goal).path);
    const viaDijkstra = pathCost(grid, dijkstra(grid, start, goal).path);
    const viaAstar = pathCost(grid, astar(grid, start, goal).path);

    expect(viaDijkstra).toBe(14);
    expect(viaAstar).toBe(14);
    expect(viaBfs).toBe(18);
  });

  it("does not cut corners between two walls diagonally", () => {
    const grid = createGrid(3, 3);
    grid.cells[idx(grid, 0, 1)] = WALL;
    grid.cells[idx(grid, 1, 0)] = WALL;
    const diag = neighbors(grid, idx(grid, 0, 0), true).map(([i]) => i);
    expect(diag).not.toContain(idx(grid, 1, 1));
  });
});

describe("random worlds", () => {
  it("A* always matches Dijkstra's cost and expands no more cells", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const grid = scatter(createGrid(25, 40), seed);
      const start = idx(grid, 0, 0);
      const goal = idx(grid, 24, 39);
      grid.cells[start] = 0;
      grid.cells[goal] = 0;
      for (const allowDiagonal of [false, true]) {
        const d = dijkstra(grid, start, goal, { allowDiagonal });
        const a = astar(grid, start, goal, { allowDiagonal });
        expect(a.path.length === 0).toBe(d.path.length === 0);
        if (d.path.length) {
          expectValidPath(grid, a.path, start, goal, allowDiagonal);
          expect(pathCost(grid, a.path)).toBeCloseTo(pathCost(grid, d.path), 6);
          expect(a.visited.length).toBeLessThanOrEqual(d.visited.length);
        }
      }
    }
  });

  it("maze generation is reproducible and keeps the corners connected", () => {
    const a = generateMaze(createGrid(21, 31), 42);
    const b = generateMaze(createGrid(21, 31), 42);
    expect(Array.from(a.cells)).toEqual(Array.from(b.cells));
    const { path } = bfs(a, idx(a, 1, 1), idx(a, 19, 29));
    expect(path.length).toBeGreaterThan(0);
  });
});

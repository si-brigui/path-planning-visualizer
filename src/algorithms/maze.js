import { WALL, FREE, MUD } from "./grid";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze(grid, seed = Date.now(), { openings = 0.08 } = {}) {
  const rand = mulberry32(seed);
  const { rows, cols, cells } = grid;
  cells.fill(WALL);

  const stack = [[1, 1]];
  cells[1 * cols + 1] = FREE;
  const dirs = [
    [-2, 0],
    [0, 2],
    [2, 0],
    [0, -2],
  ];

  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options = dirs.filter(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && cells[nr * cols + nc] === WALL;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dr, dc] = options[Math.floor(rand() * options.length)];
    cells[(r + dr / 2) * cols + (c + dc / 2)] = FREE;
    cells[(r + dr) * cols + (c + dc)] = FREE;
    stack.push([r + dr, c + dc]);
  }

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const i = r * cols + c;
      if (cells[i] === WALL && rand() < openings) cells[i] = FREE;
    }
  }
  return grid;
}

export function scatter(grid, seed = Date.now(), { walls = 0.25, mud = 0.12 } = {}) {
  const rand = mulberry32(seed);
  for (let i = 0; i < grid.cells.length; i++) {
    const x = rand();
    grid.cells[i] = x < walls ? WALL : x < walls + mud ? MUD : FREE;
  }
  return grid;
}

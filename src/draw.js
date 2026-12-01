import { WALL, MUD } from "./algorithms/grid";

export const COLORS = {
  bg: "#0d0d16",
  line: "#1c1c2b",
  wall: "#cfd0dd",
  mud: "#7c5a2e",
  visited: "#2f2a78",
  visitedMud: "#4b3b4f",
  frontier: "#7c6cff",
  path: "#fbbf24",
  start: "#34d399",
  goal: "#f472b6",
};

/**
 * Draws the whole grid. `visitedCount` lets the animation reveal the search
 * one step at a time; `pathCount` does the same for the final path.
 */
export function drawGrid(ctx, grid, size, state) {
  const { start, goal, visited = [], visitedCount = 0, path = [], pathCount = 0 } = state;
  const { rows, cols, cells } = grid;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, cols * size, rows * size);

  // Terrain
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === 0) continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    ctx.fillStyle = cells[i] === WALL ? COLORS.wall : COLORS.mud;
    ctx.fillRect(c * size, r * size, size, size);
  }

  // Explored cells, newest ones brighter (the search frontier)
  const n = Math.min(visitedCount, visited.length);
  const frontierFrom = Math.max(0, n - 12);
  for (let k = 0; k < n; k++) {
    const i = visited[k];
    if (i === start || i === goal) continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    ctx.fillStyle =
      k >= frontierFrom && n < visited.length
        ? COLORS.frontier
        : cells[i] === MUD
        ? COLORS.visitedMud
        : COLORS.visited;
    ctx.fillRect(c * size + 1, r * size + 1, size - 1, size - 1);
  }

  // Grid lines
  if (size >= 8) {
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(c * size + 0.5, 0);
      ctx.lineTo(c * size + 0.5, rows * size);
    }
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(0, r * size + 0.5);
      ctx.lineTo(cols * size, r * size + 0.5);
    }
    ctx.stroke();
  }

  // Path as a line through cell centers
  const m = Math.min(pathCount, path.length);
  if (m > 1) {
    ctx.strokeStyle = COLORS.path;
    ctx.lineWidth = Math.max(2, size * 0.32);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k < m; k++) {
      const i = path[k];
      const x = (i % cols) * size + size / 2;
      const y = Math.floor(i / cols) * size + size / 2;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Start and goal markers
  drawMarker(ctx, grid, size, start, COLORS.start, "S");
  drawMarker(ctx, grid, size, goal, COLORS.goal, "G");
}

function drawMarker(ctx, grid, size, i, color, label) {
  const x = (i % grid.cols) * size + size / 2;
  const y = Math.floor(i / grid.cols) * size + size / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.46, 0, Math.PI * 2);
  ctx.fill();
  if (size >= 14) {
    ctx.fillStyle = "#0d0d16";
    ctx.font = `800 ${Math.round(size * 0.55)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 1);
  }
}

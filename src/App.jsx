import { useCallback, useEffect, useRef, useState } from "react";
import { createGrid, idx, pathCost, FREE, WALL, MUD, MUD_COST } from "./algorithms/grid";
import { PLANNERS } from "./algorithms/planners";
import { generateMaze, scatter } from "./algorithms/maze";
import { drawGrid, COLORS } from "./draw";
import "./App.css";

const ROWS = 25;
const COLS = 45;
const DEFAULT_START = idx({ cols: COLS }, 12, 6);
const DEFAULT_GOAL = idx({ cols: COLS }, 12, 38);

const BRUSHES = [
  { id: WALL, label: "Wall", hint: "Blocks the robot" },
  { id: MUD, label: "Mud", hint: `Costs ${MUD_COST}× to cross` },
  { id: FREE, label: "Eraser", hint: "Free floor" },
];

const SPEEDS = [
  { id: 1, label: "Slow" },
  { id: 4, label: "Normal" },
  { id: 16, label: "Fast" },
  { id: Infinity, label: "Instant" },
];

function runPlanner(planner, grid, start, goal, allowDiagonal) {
  const t0 = performance.now();
  const result = planner.run(grid, start, goal, { allowDiagonal });
  const ms = performance.now() - t0;
  return {
    ...result,
    ms,
    planner: planner.id,
    cost: result.path.length ? pathCost(grid, result.path) : null,
  };
}

export default function App() {
  const gridRef = useRef(createGrid(ROWS, COLS));
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const animRef = useRef(0);

  const [start, setStart] = useState(DEFAULT_START);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [plannerId, setPlannerId] = useState("astar");
  const [brush, setBrush] = useState(WALL);
  const [speed, setSpeed] = useState(4);
  const [allowDiagonal, setAllowDiagonal] = useState(false);
  const [cellSize, setCellSize] = useState(20);
  const [version, setVersion] = useState(0); // bumps when the terrain changes
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState({ visited: 0, path: 0 });
  const [running, setRunning] = useState(false);
  const [comparison, setComparison] = useState(null);

  const planner = PLANNERS.find((p) => p.id === plannerId);

  /* ---------- sizing ---------- */
  useEffect(() => {
    const fit = () => {
      const w = wrapRef.current?.clientWidth ?? 900;
      setCellSize(Math.max(8, Math.floor(w / COLS)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  /* ---------- drawing ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = COLS * cellSize * dpr;
    canvas.height = ROWS * cellSize * dpr;
    canvas.style.width = `${COLS * cellSize}px`;
    canvas.style.height = `${ROWS * cellSize}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGrid(ctx, gridRef.current, cellSize, {
      start,
      goal,
      visited: result?.visited,
      visitedCount: progress.visited,
      path: result?.path,
      pathCount: progress.path,
    });
  }, [cellSize, start, goal, result, progress, version]);

  /* ---------- animation ---------- */
  const stopAnimation = () => cancelAnimationFrame(animRef.current);

  const animate = useCallback(
    (res) => {
      stopAnimation();
      if (speed === Infinity) {
        setProgress({ visited: res.visited.length, path: res.path.length });
        setRunning(false);
        return;
      }
      setRunning(true);
      let v = 0;
      let p = 0;
      const tick = () => {
        if (v < res.visited.length) {
          v = Math.min(res.visited.length, v + speed);
        } else if (p < res.path.length) {
          p = Math.min(res.path.length, p + Math.max(1, Math.ceil(speed / 2)));
        } else {
          setRunning(false);
          return;
        }
        setProgress({ visited: v, path: p });
        animRef.current = requestAnimationFrame(tick);
      };
      animRef.current = requestAnimationFrame(tick);
    },
    [speed]
  );

  useEffect(() => stopAnimation, []);

  const run = () => {
    const res = runPlanner(planner, gridRef.current, start, goal, allowDiagonal);
    setResult(res);
    setComparison(null);
    animate(res);
  };

  /** After the first run, edits re-plan instantly so you can see the path react. */
  const replanInstantly = useCallback(
    (s = start, g = goal, diag = allowDiagonal, id = plannerId) => {
      if (!result || running) return;
      const p = PLANNERS.find((x) => x.id === id);
      const res = runPlanner(p, gridRef.current, s, g, diag);
      setResult(res);
      setProgress({ visited: res.visited.length, path: res.path.length });
    },
    [result, running, start, goal, allowDiagonal, plannerId]
  );

  const clearSearch = () => {
    stopAnimation();
    setRunning(false);
    setResult(null);
    setComparison(null);
    setProgress({ visited: 0, path: 0 });
  };

  const compareAll = () => {
    stopAnimation();
    const rows = PLANNERS.map((p) =>
      runPlanner(p, gridRef.current, start, goal, allowDiagonal)
    );
    setComparison(rows);
    const current = rows.find((r) => r.planner === plannerId);
    setResult(current);
    setProgress({ visited: current.visited.length, path: current.path.length });
    setRunning(false);
  };

  /* ---------- terrain tools ---------- */
  const keepEndpointsFree = (g = gridRef.current) => {
    g.cells[start] = FREE;
    g.cells[goal] = FREE;
  };

  const resetTerrain = () => {
    gridRef.current.cells.fill(FREE);
    clearSearch();
    setVersion((v) => v + 1);
  };

  const makeMaze = () => {
    generateMaze(gridRef.current, Math.floor(Math.random() * 1e9));
    // Snap start and goal onto open maze cells.
    const s = idx(gridRef.current, 1, 1);
    const g = idx(gridRef.current, ROWS - 2, COLS - 2);
    setStart(s);
    setGoal(g);
    gridRef.current.cells[s] = FREE;
    gridRef.current.cells[g] = FREE;
    clearSearch();
    setVersion((v) => v + 1);
  };

  const makeTerrain = () => {
    scatter(gridRef.current, Math.floor(Math.random() * 1e9));
    keepEndpointsFree();
    clearSearch();
    setVersion((v) => v + 1);
  };

  /* ---------- pointer editing ---------- */
  const dragRef = useRef(null); // "start" | "goal" | "paint" | null

  const cellFromEvent = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / cellSize);
    const r = Math.floor((e.clientY - rect.top) / cellSize);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return -1;
    return idx(gridRef.current, r, c);
  };

  const paint = (i) => {
    if (i < 0 || i === start || i === goal) return;
    const cells = gridRef.current.cells;
    if (cells[i] === brush) return;
    cells[i] = brush;
    setVersion((v) => v + 1);
    replanInstantly();
  };

  const onPointerDown = (e) => {
    if (running) return;
    const i = cellFromEvent(e);
    if (i < 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (i === start) dragRef.current = "start";
    else if (i === goal) dragRef.current = "goal";
    else {
      dragRef.current = "paint";
      paint(i);
    }
  };

  const onPointerMove = (e) => {
    const mode = dragRef.current;
    if (!mode) return;
    const i = cellFromEvent(e);
    if (i < 0 || gridRef.current.cells[i] === WALL) {
      if (mode === "paint") paint(i);
      return;
    }
    if (mode === "start" && i !== goal && i !== start) {
      setStart(i);
      replanInstantly(i, goal);
    } else if (mode === "goal" && i !== start && i !== goal) {
      setGoal(i);
      replanInstantly(start, i);
    } else if (mode === "paint") {
      paint(i);
    }
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  /* ---------- keyboard-free toggles ---------- */
  const toggleDiagonal = () => {
    const next = !allowDiagonal;
    setAllowDiagonal(next);
    replanInstantly(start, goal, next);
  };

  const choosePlanner = (id) => {
    setPlannerId(id);
    replanInstantly(start, goal, allowDiagonal, id);
  };

  const fmt = (x, d = 1) => (x == null ? "–" : Number(x).toFixed(d).replace(/\.0+$/, ""));
  const best = comparison
    ? Math.min(...comparison.filter((r) => r.cost != null).map((r) => r.cost))
    : null;

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Path Planning Visualizer</h1>
          <p>
            How does a robot find its way? Draw walls and mud, move the start
            and goal, and watch A*, Dijkstra, BFS and Greedy search plan a route.
          </p>
        </div>
        <a className="top__link" href="https://mohamed-radhi-brigui-portfolio.netlify.app" target="_blank" rel="noreferrer">
          by Mohamed Radhi Brigui ↗
        </a>
      </header>

      <section className="toolbar" aria-label="Controls">
        <div className="group">
          <span className="group__label">Algorithm</span>
          <div className="seg" role="radiogroup" aria-label="Algorithm">
            {PLANNERS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={plannerId === p.id}
                className={plannerId === p.id ? "is-on" : ""}
                onClick={() => choosePlanner(p.id)}
                disabled={running}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="group">
          <span className="group__label">Draw</span>
          <div className="seg" role="radiogroup" aria-label="Brush">
            {BRUSHES.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={brush === b.id}
                title={b.hint}
                className={brush === b.id ? "is-on" : ""}
                onClick={() => setBrush(b.id)}
              >
                <span className={`swatch swatch--${b.id}`} aria-hidden="true" />
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="group">
          <span className="group__label">Speed</span>
          <div className="seg" role="radiogroup" aria-label="Speed">
            {SPEEDS.map((s) => (
              <button
                key={s.label}
                type="button"
                role="radio"
                aria-checked={speed === s.id}
                className={speed === s.id ? "is-on" : ""}
                onClick={() => setSpeed(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle">
          <input type="checkbox" checked={allowDiagonal} onChange={toggleDiagonal} disabled={running} />
          Diagonal moves
        </label>
      </section>

      <section className="actions">
        <button type="button" className="btn btn--primary" onClick={run} disabled={running}>
          {running ? "Searching…" : `Run ${planner.name}`}
        </button>
        <button type="button" className="btn" onClick={compareAll} disabled={running}>
          Compare all
        </button>
        <span className="actions__sep" aria-hidden="true" />
        <button type="button" className="btn" onClick={makeMaze} disabled={running}>
          Maze
        </button>
        <button type="button" className="btn" onClick={makeTerrain} disabled={running}>
          Random terrain
        </button>
        <button type="button" className="btn" onClick={clearSearch}>
          Clear path
        </button>
        <button type="button" className="btn" onClick={resetTerrain} disabled={running}>
          Clear all
        </button>
      </section>

      <main className="layout">
        <div className="board" ref={wrapRef}>
          <canvas
            ref={canvasRef}
            className="board__canvas"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            role="img"
            aria-label="Grid world. Drag on it to draw, drag the S and G markers to move start and goal."
          />
          <ul className="legend">
            <li><span style={{ background: COLORS.start }} /> Start (drag)</li>
            <li><span style={{ background: COLORS.goal }} /> Goal (drag)</li>
            <li><span style={{ background: COLORS.wall }} /> Wall</li>
            <li><span style={{ background: COLORS.mud }} /> Mud ({MUD_COST}× cost)</li>
            <li><span style={{ background: COLORS.visited }} /> Explored</li>
            <li><span style={{ background: COLORS.path }} /> Path</li>
          </ul>
        </div>

        <aside className="panel">
          <h2>{planner.name}</h2>
          <p className="panel__note">{planner.note}</p>
          <p className={`panel__badge ${planner.optimal ? "is-good" : "is-warn"}`}>
            {planner.optimal ? "Always finds the cheapest path" : "Path is not guaranteed to be the cheapest"}
          </p>

          <dl className="stats">
            <div>
              <dt>Cells explored</dt>
              <dd>{result ? progress.visited : "–"}</dd>
            </div>
            <div>
              <dt>Path length</dt>
              <dd>{result ? (result.path.length ? `${result.path.length - 1} steps` : "no path") : "–"}</dd>
            </div>
            <div>
              <dt>Path cost</dt>
              <dd>{result ? fmt(result.cost) : "–"}</dd>
            </div>
            <div>
              <dt>Planning time</dt>
              <dd>{result ? `${fmt(result.ms, 2)} ms` : "–"}</dd>
            </div>
          </dl>

          {comparison ? (
            <div className="compare">
              <h3>Comparison on this map</h3>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Algorithm</th>
                    <th scope="col" className="num">Explored</th>
                    <th scope="col" className="num">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((r) => {
                    const p = PLANNERS.find((x) => x.id === r.planner);
                    return (
                      <tr key={r.planner} className={r.planner === plannerId ? "is-current" : ""}>
                        <td>{p.name}</td>
                        <td className="num">{r.visited.length}</td>
                        <td className={`num ${r.cost != null && r.cost === best ? "is-best" : ""}`}>
                          {r.cost == null ? "no path" : fmt(r.cost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="compare__hint">
                Green = cheapest path. Fewer explored cells = less work for the robot.
              </p>
            </div>
          ) : (
            <p className="panel__tip">
              Tip: run once, then keep drawing or drag S and G. The path is
              re-planned live.
            </p>
          )}
        </aside>
      </main>

      <footer className="foot">
        Built with React and the Canvas API. Planners are written from scratch and unit-tested.{" "}
        <a href="https://github.com/si-brigui/path-planning-visualizer" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}

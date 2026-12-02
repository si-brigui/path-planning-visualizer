# Path Planning Visualizer

**Live demo:** [visualizer-4.netlify.app](https://visualizer-4.netlify.app/)

**How does a robot find its way?** Draw walls and mud on a grid, drag the start and goal, and watch four classic planners search for a route: **A\***, **Dijkstra**, **breadth-first search** and **greedy best-first search**.

![A* solving a maze, with the comparison of all four planners](docs/maze.jpg)

## Try it

- **Draw** walls (blocked) or mud (5× more expensive to cross) by dragging on the grid.
- **Drag** the green `S` and pink `G` markers to move start and goal.
- **Run** one planner and watch it explore, or **Compare all** to run every planner on the same map.
- After the first run, every edit **re-plans live**, so you can see the path react.
- Toggle **diagonal moves**, generate a **maze** or **random terrain**.

## What it shows

| Planner | Priority | Cheapest path? | Explores |
| --- | --- | --- | --- |
| A\* | cost so far + distance estimate | yes | little |
| Dijkstra | cost so far | yes | a lot (in every direction) |
| Breadth-first search | number of steps | only without mud | a lot |
| Greedy best-first | distance estimate only | no | very little |

On the maze above, A\* finds the same cheapest path as Dijkstra while expanding **169 instead of 295 cells**. Greedy search expands only 91 cells, but its path costs 84 instead of 72.

## How it works

- The world is a grid stored in a flat `Uint8Array` (free, wall, mud).
- Dijkstra, A\* and greedy search share one best-first search with a binary min-heap; only the priority differs (`g`, `g + h`, `h`).
- The heuristic is Manhattan distance for 4-way moves and octile distance for 8-way moves, so A\* stays optimal in both modes.
- Diagonal moves cost √2 and are not allowed to cut corners between two walls.
- Each planner returns the order in which it expanded cells, so the canvas can replay the search step by step.
- Mazes come from a seeded randomized depth-first search, with a few walls removed so several routes exist.

```
src/
  algorithms/
    grid.js            grid model, neighbours, heuristics, path cost
    MinHeap.js         binary heap with stable tie-breaking
    planners.js        BFS, Dijkstra, A*, greedy best-first
    maze.js            seeded maze and terrain generators
    planners.test.js   unit tests
  draw.js              canvas rendering
  App.jsx              UI, editing, animation, comparison
```

## Tests

```bash
npm test
```

11 tests cover the heap, valid paths, unreachable goals, mud costs, corner cutting, reproducible mazes, and a property test: on 40 random worlds (4-way and 8-way), A\* always finds a path as cheap as Dijkstra's and never expands more cells.

## Run locally

```bash
npm install
npm run dev
```

Build with `npm run build`; the `dist/` folder can be deployed to any static host (a Netlify `_redirects` file is included).

## Ideas for next steps

- Continuous-space planners such as RRT and RRT\*
- Moving obstacles and re-planning with D\* Lite
- Natural-language goals (“go to the kitchen, avoid the mud”) parsed by an LLM

---

Built by [Mohamed Radhi Brigui](https://mohamed-radhi-brigui-portfolio.netlify.app), M.Sc. Computer Science student at TU Braunschweig (AI and robotics).

## License

[MIT](LICENSE)

// Maze generation for Lentera Labirin: a seeded recursive-backtracker maze,
// a breadth-first solver that proves every maze solvable, and key/door
// placement that forces real detours (each key sits in a dead end you can
// reach before its door, each door blocks the true route to the exit).

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Wall bits per cell: 1 north, 2 east, 4 south, 8 west. A set bit is a wall.
export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opposite: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opposite: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opposite: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opposite: 2, name: 'west' },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [0];
  visited[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const cx = cur % cols;
    const cy = Math.floor(cur / cols);
    const options = [];
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push(d);
    }
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nxt = (cy + d.dy) * cols + (cx + d.dx);
    walls[cur] &= ~d.bit;
    walls[nxt] &= ~d.opposite;
    visited[nxt] = 1;
    stack.push(nxt);
  }
  // Knock a few extra loops open so a wrong turn is a choice, not a trap
  // with a single answer: loops reward route planning on later levels.
  const loops = Math.floor((cols * rows) / 28);
  for (let i = 0; i < loops; i++) {
    const cx = 1 + Math.floor(rng() * (cols - 2));
    const cy = 1 + Math.floor(rng() * (rows - 2));
    const d = DIRS[Math.floor(rng() * 4)];
    const nx = cx + d.dx;
    const ny = cy + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[cy * cols + cx] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
  }
  return { cols, rows, walls, rng };
}

export function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function neighbours(maze, cell, blockedEdges) {
  const { cols, rows, walls } = maze;
  const cx = cell % cols;
  const cy = Math.floor(cell / cols);
  const out = [];
  for (const d of DIRS) {
    if (walls[cell] & d.bit) continue;
    const nx = cx + d.dx;
    const ny = cy + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    const nxt = ny * cols + nx;
    if (blockedEdges && blockedEdges.has(edgeKey(cell, nxt))) continue;
    out.push({ cell: nxt, dir: d });
  }
  return out;
}

// Breadth-first shortest path; returns the cell list or null.
export function solveMaze(maze, start, goal, blockedEdges) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [start];
  prev[start] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === goal) break;
    for (const n of neighbours(maze, cur, blockedEdges)) {
      if (prev[n.cell] === -2) { prev[n.cell] = cur; queue.push(n.cell); }
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  for (let c = goal; c !== -1; c = prev[c]) path.push(c);
  return path.reverse();
}

function reachableCells(maze, start, blockedEdges) {
  const seen = new Set([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    for (const n of neighbours(maze, queue[head], blockedEdges)) {
      if (!seen.has(n.cell)) { seen.add(n.cell); queue.push(n.cell); }
    }
  }
  return seen;
}

function deadEnds(maze) {
  const out = [];
  for (let c = 0; c < maze.cols * maze.rows; c++) {
    if (neighbours(maze, c, null).length === 1) out.push(c);
  }
  return out;
}

// Place `doorCount` locked doors on the true route and one key per door in
// a dead end reachable before that door. Par counts the honest route:
// start -> key 1 -> door 1 -> key 2 -> door 2 ... -> exit.
export function placeKeysAndDoors(maze, start, goal, doorCount) {
  const route = solveMaze(maze, start, goal, null);
  const doors = [];
  const keys = [];
  const ends = deadEnds(maze).filter((c) => c !== start && c !== goal);
  // Choose every door edge on the true route first, so each key can be
  // placed against the full locked set it will actually face in play.
  const seenEdges = new Set();
  for (let i = 0; i < doorCount; i++) {
    const at = Math.floor(((i + 1) * route.length) / (doorCount + 1));
    const a = route[Math.max(1, at - 1)];
    const b = route[Math.max(2, at)];
    if (a === b) continue;
    const edge = edgeKey(a, b);
    if (seenEdges.has(edge)) continue;
    seenEdges.add(edge);
    doors.push({ id: doors.length, a, b, edge, open: false });
  }
  const blocked = new Set(doors.map((d) => d.edge));
  let par = 0;
  let cursor = start;
  for (const door of doors) {
    const region = reachableCells(maze, cursor, blocked);
    const candidates = ends.filter((c) => region.has(c) && !keys.some((k) => k.cell === c));
    const pool = candidates.length > 0 ? candidates : [...region].filter((c) => c !== cursor && c !== goal);
    // Pick a far reachable dead end (upper quartile by distance): the key
    // is a real detour that changes the route, never a freebie on the way,
    // and never the single farthest corner that would bloat par.
    const ranked = pool
      .map((c) => {
        const p = solveMaze(maze, cursor, c, blocked);
        return { c, dist: p ? p.length : 0 };
      })
      .sort((x, y) => x.dist - y.dist);
    const keyCell = ranked[Math.min(ranked.length - 1, Math.floor(ranked.length * 0.75))].c;
    keys.push({ id: door.id, cell: keyCell, taken: false });
    const toKey = solveMaze(maze, cursor, keyCell, blocked);
    par += (toKey ? toKey.length - 1 : 0);
    blocked.delete(door.edge);
    const toDoor = solveMaze(maze, keyCell, door.b, blocked);
    par += (toDoor ? toDoor.length - 1 : 0);
    cursor = door.b;
  }
  const tail = solveMaze(maze, cursor, goal, null);
  par += (tail ? tail.length - 1 : route.length - 1);
  return { doors, keys, parSteps: Math.max(par, route.length - 1), routeLength: route.length - 1 };
}

export function buildLevel(config) {
  const maze = generateMaze(config.cols, config.rows, config.seed);
  const start = 0;
  const goal = config.cols * config.rows - 1;
  const placed = placeKeysAndDoors(maze, start, goal, config.doors);
  return {
    config,
    maze,
    start,
    goal,
    doors: placed.doors,
    keys: placed.keys,
    parSteps: placed.parSteps,
    parSeconds: Math.round(placed.parSteps * 0.55 + 12),
  };
}

// Self-test: every level must be solvable end to end when its doors are
// opened in key order. Returns one line per level for the test hook.
export function verifyLevelSolvable(level) {
  const blocked = new Set(level.doors.map((d) => d.edge));
  let cursor = level.start;
  for (const door of level.doors) {
    const key = level.keys.find((k) => k.id === door.id);
    if (!key) return { ok: false, why: `door ${door.id} has no key` };
    const toKey = solveMaze(level.maze, cursor, key.cell, blocked);
    if (!toKey) return { ok: false, why: `key ${door.id} unreachable` };
    blocked.delete(door.edge);
    const through = solveMaze(level.maze, key.cell, door.b, blocked);
    if (!through) return { ok: false, why: `door ${door.id} impassable` };
    cursor = door.b;
  }
  const tail = solveMaze(level.maze, cursor, level.goal, blocked);
  return tail ? { ok: true, why: `solvable, par ${level.parSteps} steps` } : { ok: false, why: 'exit unreachable' };
}

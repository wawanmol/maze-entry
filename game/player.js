// Player state for Lentera Labirin: smooth cell-to-cell movement that
// answers at once (a held key keeps walking), an explored set that fills
// the map, breadcrumb trail marks, and the cost of a wrong turn — stepping
// into a dead end adds penalty seconds and is counted, so detours matter.
import { DIRS, neighbours, edgeKey } from './maze-gen.js';

export function createPlayer(level) {
  return {
    cell: level.start,
    x: level.start % level.maze.cols,
    y: Math.floor(level.start / level.maze.cols),
    px: level.start % level.maze.cols,
    py: Math.floor(level.start / level.maze.cols),
    fromX: level.start % level.maze.cols,
    fromY: Math.floor(level.start / level.maze.cols),
    moveT: 1,
    facing: 'east',
    heldDir: null,
    queuedDir: null,
    steps: 0,
    deadEnds: 0,
    penaltySeconds: 0,
    keysHeld: 0,
    explored: new Set(),
    trail: [],
    started: false,
    finished: false,
  };
}

export function markExplored(player, level) {
  player.explored.add(player.cell);
  for (const n of neighbours(level.maze, player.cell, null)) player.explored.add(n.cell);
}

export function dirByName(name) {
  return DIRS.find((d) => d.name === name);
}

export function canStep(level, player, dirName) {
  const dir = dirByName(dirName);
  const { cols, rows, walls } = level.maze;
  const cx = player.cell % cols;
  const cy = Math.floor(player.cell / cols);
  if (walls[player.cell] & dir.bit) return { ok: false, why: 'wall' };
  const nx = cx + dir.dx;
  const ny = cy + dir.dy;
  if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return { ok: false, why: 'wall' };
  const next = ny * cols + nx;
  const door = level.doors.find((d) => d.edge === edgeKey(player.cell, next));
  if (door && !door.open) {
    if (player.keysHeld > 0) return { ok: true, next, door, unlock: true };
    return { ok: false, why: 'locked', door, next };
  }
  return { ok: true, next, door: door ?? null, unlock: false };
}

const STEP_SECONDS = 0.13;

// Advance one fixed tick. Returns events the main loop turns into sound,
// toasts and score changes: step, key, unlock, deadend, bump, locked, win.
export function tickPlayer(player, level, dt, events) {
  if (player.finished) return;
  if (player.moveT < 1) {
    player.moveT = Math.min(1, player.moveT + dt / STEP_SECONDS);
    const e = easeOut(player.moveT);
    player.px = player.fromX + (player.x - player.fromX) * e;
    player.py = player.fromY + (player.y - player.fromY) * e;
    if (player.moveT >= 1) arrive(player, level, events);
    return;
  }
  const want = player.queuedDir ?? player.heldDir;
  if (!want) return;
  player.facing = want;
  const attempt = canStep(level, player, want);
  if (!attempt.ok) {
    events.push({ type: attempt.why === 'locked' ? 'locked' : 'bump', door: attempt.door ?? null });
    player.queuedDir = null;
    return;
  }
  if (attempt.unlock) {
    attempt.door.open = true;
    player.keysHeld -= 1;
    events.push({ type: 'unlock', door: attempt.door });
  }
  player.started = true;
  player.fromX = player.x;
  player.fromY = player.y;
  player.cell = attempt.next;
  player.x = attempt.next % level.maze.cols;
  player.y = Math.floor(attempt.next / level.maze.cols);
  player.moveT = 0;
  player.steps += 1;
  player.queuedDir = null;
  events.push({ type: 'step' });
}

function arrive(player, level, events) {
  player.px = player.x;
  player.py = player.y;
  player.trail.push(player.cell);
  if (player.trail.length > 90) player.trail.shift();
  const fresh = !player.explored.has(player.cell);
  markExplored(player, level);
  const key = level.keys.find((k) => !k.taken && k.cell === player.cell);
  if (key) {
    key.taken = true;
    player.keysHeld += 1;
    events.push({ type: 'key', key });
  }
  const exits = neighbours(level.maze, player.cell, null).length;
  if (fresh && exits === 1 && player.cell !== level.start && player.cell !== level.goal) {
    player.deadEnds += 1;
    player.penaltySeconds += 3;
    events.push({ type: 'deadend' });
  }
  if (player.cell === level.goal) {
    player.finished = true;
    events.push({ type: 'win' });
  }
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

export function scoreRun(level, player, elapsedSeconds) {
  const totalTime = elapsedSeconds + player.penaltySeconds;
  const stepPart = Math.min(1, level.parSteps / Math.max(player.steps, 1));
  const timePart = Math.min(1, level.parSeconds / Math.max(totalTime, 1));
  const score = Math.round(600 * stepPart + 400 * timePart);
  const stars = score >= 850 ? 3 : score >= 600 ? 2 : 1;
  return { score, stars, totalTime };
}

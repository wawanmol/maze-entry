// Lentera Labirin main loop: wires the HUD (timer, step counter, par,
// score), keyboard / mouse / on-screen input, the win overlay, and the
// screenshot poses (?shot=cover|play|map|win) plus a self-test hook
// (?test=1) that proves every level solvable with the BFS solver.
import { buildLevel, solveMaze, verifyLevelSolvable, DIRS } from './maze-gen.js';
import { levelConfig, LEVELS } from './levels.js';
import { createPlayer, tickPlayer, markExplored, scoreRun } from './player.js';
import { drawMaze, drawWinBurst } from './render.js';
import { drawMinimap } from './minimap.js';
import { ensureAudio, toggleMute, isMuted, playStep, playBump, playLocked, playKey, playUnlock, playDeadEnd, playWin } from './audio.js';

const mazeCanvas = document.getElementById('maze');
const mapCanvas = document.getElementById('minimap');
const mctx = mazeCanvas.getContext('2d');
const mapCtx = mapCanvas.getContext('2d');
const el = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let levelIndex = 0;
let level = null;
let player = null;
let elapsed = 0;
let lastTs = null;
let winAtMs = 0;
let totalScore = 0;
let toastTimer = 0;
let lastGeometry = null;

function startLevel(index) {
  levelIndex = index;
  level = buildLevel(levelConfig(index));
  player = createPlayer(level);
  markExplored(player, level);
  elapsed = 0;
  winAtMs = 0;
  el('overlay').hidden = true;
  el('level-name').textContent = `Level ${index + 1}: ${level.config.name} — ${level.config.cols}×${level.config.rows}, ${level.doors.length} pintu terkunci`;
  el('hud-par').textContent = `${level.parSteps} langkah`;
  setStatus(`Level ${index + 1} dimulai. Temukan kunci, buka pintu, capai EXIT hijau.`);
  updateHud();
}

function setStatus(text) {
  el('status').textContent = text;
}

function showToast(text, sticky) {
  const toast = el('toast');
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => toast.classList.remove('show'), 1600);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateHud() {
  const shown = elapsed + player.penaltySeconds;
  el('hud-level').textContent = String(levelIndex + 1);
  el('hud-time').textContent = formatTime(shown);
  el('hud-steps').textContent = String(player.steps);
  el('hud-keys').textContent = String(player.keysHeld);
  const live = player.started && !player.finished ? scoreRun(level, player, elapsed).score : 0;
  el('hud-score').textContent = String(totalScore + live);
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'step') playStep();
    if (ev.type === 'bump') playBump();
    if (ev.type === 'locked') { playLocked(); showToast('Pintu terkunci — cari kunci emas dulu!'); }
    if (ev.type === 'key') { playKey(); showToast('Kunci didapat! Pintu merah kini bisa dibuka.'); }
    if (ev.type === 'unlock') { playUnlock(); showToast('Pintu terbuka — rute baru!'); }
    if (ev.type === 'deadend') { playDeadEnd(); showToast('Jalan buntu! +3 detik'); }
    if (ev.type === 'win') onWin();
  }
}

function onWin() {
  playWin();
  winAtMs = performance.now();
  const result = scoreRun(level, player, elapsed);
  totalScore += result.score;
  el('overlay-title').textContent = 'Kamu Keluar! 🎉';
  el('overlay-text').textContent = `Level ${levelIndex + 1} “${level.config.name}” selesai. ${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)} — ${result.score >= 850 ? 'rute nyaris sempurna!' : result.score >= 600 ? 'rute bagus, masih bisa lebih ramping.' : 'keluar juga! Coba potong jalan buntunya.'}`;
  el('overlay-stats').innerHTML = [
    ['Waktu', formatTime(result.totalTime)],
    ['Langkah', `${player.steps} / par ${level.parSteps}`],
    ['Jalan buntu', String(player.deadEnds)],
    ['Skor level', String(result.score)],
  ].map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
  el('overlay-button').textContent = `Level ${levelIndex + 2} Berikutnya →`;
  el('overlay').hidden = false;
  setStatus(`Level ${levelIndex + 1} selesai: ${player.steps} langkah, skor ${result.score}.`);
}

function frame(ts) {
  if (lastTs === null) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!shotMode) {
    if (player.started && !player.finished) elapsed += dt;
    const events = [];
    tickPlayer(player, level, dt, events);
    if (events.length > 0) handleEvents(events);
  }
  lastGeometry = drawMaze(mctx, level, player, { w: mazeCanvas.width, h: mazeCanvas.height }, ts);
  if (player.finished && winAtMs > 0) drawWinBurst(mctx, { w: mazeCanvas.width, h: mazeCanvas.height }, ts, winAtMs);
  drawMinimap(mapCtx, level, player, mapCanvas.width, mapCanvas.height);
  updateHud();
  requestAnimationFrame(frame);
}

// --- Input: keyboard (held keys keep walking), D-pad, and clicking a
// neighbouring cell on the maze itself. ---
const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

window.addEventListener('keydown', (e) => {
  ensureAudio();
  if (e.code === 'KeyM') { el('btn-sound').textContent = toggleMute() ? 'Suara: Mati (M)' : 'Suara: Nyala (M)'; return; }
  if (e.code === 'KeyR') { startLevel(levelIndex); return; }
  if (e.code === 'Enter' && player.finished) { startLevel(levelIndex + 1); return; }
  const dir = KEY_DIRS[e.code];
  if (dir) {
    e.preventDefault();
    player.heldDir = dir;
    player.queuedDir = dir;
  }
});
window.addEventListener('keyup', (e) => {
  const dir = KEY_DIRS[e.code];
  if (dir && player.heldDir === dir) player.heldDir = null;
});

document.querySelectorAll('#dpad button').forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', () => { ensureAudio(); player.heldDir = dir; player.queuedDir = dir; });
  btn.addEventListener('pointerup', () => { if (player.heldDir === dir) player.heldDir = null; });
  btn.addEventListener('pointerleave', () => { if (player.heldDir === dir) player.heldDir = null; });
});

mazeCanvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (!lastGeometry) return;
  const rect = mazeCanvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * mazeCanvas.width;
  const y = ((e.clientY - rect.top) / rect.height) * mazeCanvas.height;
  const cx = Math.floor((x - lastGeometry.ox) / lastGeometry.cell);
  const cy = Math.floor((y - lastGeometry.oy) / lastGeometry.cell);
  const dx = cx - player.x;
  const dy = cy - player.y;
  const dir = DIRS.find((d) => d.dx === Math.sign(dx) && d.dy === Math.sign(dy) && (Math.abs(dx) + Math.abs(dy)) > 0 && (dx === 0 || dy === 0));
  if (dir) player.queuedDir = dir.name;
});

el('btn-restart').addEventListener('click', () => startLevel(levelIndex));
el('btn-sound').addEventListener('click', () => {
  ensureAudio();
  el('btn-sound').textContent = toggleMute() ? 'Suara: Mati (M)' : 'Suara: Nyala (M)';
});
el('overlay-button').addEventListener('click', () => startLevel(levelIndex + 1));

// --- Screenshot poses: walk the honest solution partway (keys and doors
// in order) so every screenshot is a real mid-run render. ---
function honestRoute(level) {
  const blocked = new Set(level.doors.map((d) => d.edge));
  const route = [level.start];
  let cursor = level.start;
  const pushPath = (path) => { if (path) route.push(...path.slice(1)); };
  for (const door of level.doors) {
    const key = level.keys.find((k) => k.id === door.id);
    pushPath(solveMaze(level.maze, cursor, key.cell, blocked));
    cursor = key.cell;
    blocked.delete(door.edge);
    pushPath(solveMaze(level.maze, cursor, door.b, blocked));
    cursor = door.b;
  }
  pushPath(solveMaze(level.maze, cursor, level.goal, blocked));
  return route;
}

function poseAt(route, fraction) {
  const upto = Math.max(1, Math.floor(route.length * fraction));
  player.trail = [];
  for (let i = 0; i < upto; i++) {
    player.cell = route[i];
    player.x = route[i] % level.maze.cols;
    player.y = Math.floor(route[i] / level.maze.cols);
    player.trail.push(route[i]);
    markExplored(player, level);
    const key = level.keys.find((k) => !k.taken && k.cell === route[i]);
    if (key) { key.taken = true; player.keysHeld += 1; }
    const door = level.doors.find((d) => !d.open && i > 0 && d.edge === `${Math.min(route[i - 1], route[i])}-${Math.max(route[i - 1], route[i])}`);
    if (door && player.keysHeld > 0) { door.open = true; player.keysHeld -= 1; }
  }
  player.px = player.x;
  player.py = player.y;
  player.fromX = player.x;
  player.fromY = player.y;
  player.moveT = 1;
  player.steps = upto - 1;
  player.started = true;
  elapsed = Math.max(4, (upto - 1) * 0.42);
}

function applyShotPose() {
  if (shotMode === 'cover') {
    startLevel(0);
    poseAt(honestRoute(level), 0.52);
  } else if (shotMode === 'play') {
    startLevel(2);
    poseAt(honestRoute(level), 0.38);
    showToast('Pintu terkunci — cari kunci emas dulu!', true);
  } else if (shotMode === 'map') {
    startLevel(1);
    poseAt(honestRoute(level), 0.74);
    player.deadEnds = 2;
    player.penaltySeconds = 6;
  } else if (shotMode === 'win') {
    startLevel(0);
    const route = honestRoute(level);
    poseAt(route, 1);
    player.finished = true;
    winAtMs = performance.now() - 350;
    onWin();
  } else {
    startLevel(0);
  }
}

// --- Self-test hook: ?test=1 proves all table levels solvable and
// writes the verdict into the DOM for headless verification. ---
function runSelfTest() {
  const lines = LEVELS.map((_, i) => {
    const lv = buildLevel(levelConfig(i));
    const v = verifyLevelSolvable(lv);
    return `level ${i + 1} ${lv.config.name}: ${v.ok ? 'SOLVABLE' : 'BROKEN'} (${v.why})`;
  });
  const allOk = lines.every((l) => l.includes('SOLVABLE'));
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = `${allOk ? 'SELFTEST PASS' : 'SELFTEST FAIL'}\n${lines.join('\n')}`;
  document.body.appendChild(pre);
  document.title = allOk ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  return allOk;
}
window.__mazeTest = runSelfTest;

applyShotPose();
if (params.get('test') === '1') runSelfTest();
requestAnimationFrame(frame);

// The filling map: cells the lantern has reached are drawn in warm ink,
// unexplored corridors stay as faint stone, so the map visibly fills as
// you walk. Keys, doors, the exit and the player stay readable at a glance.
import { DIRS } from './maze-gen.js';

export function drawMinimap(ctx, level, player, w, h) {
  const { cols, rows, walls } = level.maze;
  const cell = Math.min(w / cols, h / rows);
  const ox = (w - cell * cols) / 2;
  const oy = (h - cell * rows) / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#171a26';
  ctx.fillRect(0, 0, w, h);

  for (let c = 0; c < cols * rows; c++) {
    const x = ox + (c % cols) * cell;
    const y = oy + Math.floor(c / cols) * cell;
    const seen = player.explored.has(c);
    ctx.fillStyle = seen ? '#3d4a6b' : '#222637';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = seen ? '#aebadd' : '#3a405a';
    ctx.lineWidth = Math.max(1, cell * 0.14);
    ctx.beginPath();
    for (const d of DIRS) {
      if (!(walls[c] & d.bit)) continue;
      if (d.name === 'north') { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
      if (d.name === 'south') { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
      if (d.name === 'west') { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
      if (d.name === 'east') { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    }
    ctx.stroke();
  }

  // Breadcrumb trail: where you have actually walked.
  ctx.fillStyle = '#ffd166';
  for (const c of player.trail) {
    const x = ox + (c % cols) * cell + cell / 2;
    const y = oy + Math.floor(c / cols) * cell + cell / 2;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.2, cell * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const key of level.keys) {
    if (key.taken || !player.explored.has(key.cell)) continue;
    const x = ox + (key.cell % cols) * cell + cell / 2;
    const y = oy + Math.floor(key.cell / cols) * cell + cell / 2;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, cell * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const door of level.doors) {
    if (door.open) continue;
    const ax = ox + (door.a % cols) * cell + cell / 2;
    const ay = oy + Math.floor(door.a / cols) * cell + cell / 2;
    const bx = ox + (door.b % cols) * cell + cell / 2;
    const by = oy + Math.floor(door.b / cols) * cell + cell / 2;
    ctx.strokeStyle = '#ff7b6b';
    ctx.lineWidth = Math.max(2, cell * 0.3);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // Exit: always marked, a bright green gate worth finding.
  const ex = ox + (level.goal % cols) * cell;
  const ey = oy + Math.floor(level.goal / cols) * cell;
  ctx.fillStyle = '#3ddc84';
  ctx.fillRect(ex + 1, ey + 1, cell - 2, cell - 2);
  ctx.fillStyle = '#0b2e1c';
  ctx.font = `bold ${Math.max(7, cell * 0.62)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', ex + cell / 2, ey + cell / 2 + 0.5);

  const px = ox + player.px * cell + cell / 2;
  const py = oy + player.py * cell + cell / 2;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(2.4, cell * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

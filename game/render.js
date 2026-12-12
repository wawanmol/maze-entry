// Maze rendering for Lentera Labirin: stone walls that read instantly,
// warm lantern light around the keeper, a pulsing green exit gate that
// stays findable from anywhere, keys and locked doors drawn as objects
// you can plan around, and a finish burst when the run lands.
import { DIRS } from './maze-gen.js';

const PALETTE = {
  floorSeen: '#2e3a5c',
  floorDark: '#232a42',
  wall: '#8fa3d9',
  wallEdge: '#c9d6ff',
  exit: '#3ddc84',
  exitDark: '#0b2e1c',
  key: '#ffd166',
  door: '#ff7b6b',
  doorOpen: '#7bd88f',
  trail: 'rgba(255,209,102,0.55)',
};

export function drawMaze(ctx, level, player, view, nowMs) {
  const { cols, rows, walls } = level.maze;
  const cell = Math.min(view.w / cols, view.h / rows);
  const ox = (view.w - cell * cols) / 2;
  const oy = (view.h - cell * rows) / 2;
  ctx.fillStyle = '#141828';
  ctx.fillRect(0, 0, view.w, view.h);

  const lantern = level.config.lantern;
  for (let c = 0; c < cols * rows; c++) {
    const cx = c % cols;
    const cy = Math.floor(c / cols);
    const x = ox + cx * cell;
    const y = oy + cy * cell;
    const dist = Math.hypot(cx - player.px, cy - player.py);
    const lit = Math.max(0, 1 - dist / (lantern + 2.2));
    ctx.fillStyle = player.explored.has(c) ? PALETTE.floorSeen : PALETTE.floorDark;
    ctx.fillRect(x, y, cell, cell);
    if (lit > 0) {
      ctx.fillStyle = `rgba(255,190,90,${(lit * 0.28).toFixed(3)})`;
      ctx.fillRect(x, y, cell, cell);
    }
  }

  // Breadcrumbs: fading dots on cells already walked.
  player.trail.forEach((c, i) => {
    const x = ox + (c % cols) * cell + cell / 2;
    const y = oy + Math.floor(c / cols) * cell + cell / 2;
    ctx.fillStyle = PALETTE.trail;
    ctx.globalAlpha = 0.25 + 0.6 * (i / Math.max(player.trail.length, 1));
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.6, cell * 0.1), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  drawKeys(ctx, level, ox, oy, cell, nowMs);

  // Walls last so corridors read cleanly over every floor tint.
  ctx.lineCap = 'round';
  for (let c = 0; c < cols * rows; c++) {
    const x = ox + (c % cols) * cell;
    const y = oy + Math.floor(c / cols) * cell;
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = Math.max(2, cell * 0.18);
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

  // Exit and doors after the walls so their labels and bars stay readable.
  drawExit(ctx, level, ox, oy, cell, nowMs);
  drawDoors(ctx, level, ox, oy, cell);
  drawKeeper(ctx, player, ox, oy, cell, nowMs);
  return { cell, ox, oy };
}

function drawExit(ctx, level, ox, oy, cell, nowMs) {
  const { cols } = level.maze;
  const x = ox + (level.goal % cols) * cell;
  const y = oy + Math.floor(level.goal / cols) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 320);
  ctx.fillStyle = `rgba(61,220,132,${0.22 + pulse * 0.2})`;
  ctx.beginPath();
  ctx.arc(x + cell / 2, y + cell / 2, cell * (0.85 + pulse * 0.25), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  ctx.fillRect(x + cell * 0.12, y + cell * 0.12, cell * 0.76, cell * 0.76);
  ctx.fillStyle = PALETTE.exitDark;
  ctx.font = `bold ${Math.max(9, cell * 0.34)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', x + cell / 2, y + cell / 2);
  ctx.fillStyle = '#d8ffe9';
  ctx.font = `bold ${Math.max(8, cell * 0.24)}px sans-serif`;
  // Keep the label inside the canvas when the exit sits in a corner.
  const atRight = (level.goal % cols) === cols - 1;
  ctx.textAlign = atRight ? 'right' : 'center';
  ctx.fillText('KELUAR', atRight ? x + cell * 0.98 : x + cell / 2, y - cell * 0.18);
  ctx.textAlign = 'center';
}

function drawKeys(ctx, level, ox, oy, cell, nowMs) {
  const { cols } = level.maze;
  for (const key of level.keys) {
    if (key.taken) continue;
    const x = ox + (key.cell % cols) * cell + cell / 2;
    const y = oy + Math.floor(key.cell / cols) * cell + cell / 2 + Math.sin(nowMs / 400 + key.id) * cell * 0.05;
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = Math.max(2, cell * 0.11);
    ctx.beginPath();
    ctx.arc(x - cell * 0.12, y, cell * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + cell * 0.03, y);
    ctx.lineTo(x + cell * 0.3, y);
    ctx.moveTo(x + cell * 0.22, y);
    ctx.lineTo(x + cell * 0.22, y + cell * 0.14);
    ctx.stroke();
  }
}

function drawDoors(ctx, level, ox, oy, cell) {
  const { cols } = level.maze;
  for (const door of level.doors) {
    const ax = ox + (door.a % cols) * cell;
    const ay = oy + Math.floor(door.a / cols) * cell;
    const bx = ox + (door.b % cols) * cell;
    const by = oy + Math.floor(door.b / cols) * cell;
    // The door is a bar across the shared edge between its two cells.
    const mx = (ax + bx) / 2 + cell / 2;
    const my = (ay + by) / 2 + cell / 2;
    const horizontalEdge = ay === by;
    ctx.strokeStyle = door.open ? PALETTE.doorOpen : PALETTE.door;
    ctx.lineWidth = Math.max(3, cell * 0.2);
    ctx.beginPath();
    if (horizontalEdge) {
      ctx.moveTo(mx, my - cell * 0.42);
      ctx.lineTo(mx, my + cell * 0.42);
    } else {
      ctx.moveTo(mx - cell * 0.42, my);
      ctx.lineTo(mx + cell * 0.42, my);
    }
    ctx.stroke();
    if (!door.open) {
      ctx.fillStyle = '#2b1220';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(3, cell * 0.17), 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.max(8, cell * 0.24)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒', mx, my);
    }
  }
}

function drawKeeper(ctx, player, ox, oy, cell, nowMs) {
  const x = ox + player.px * cell + cell / 2;
  const y = oy + player.py * cell + cell / 2;
  const bob = player.moveT < 1 ? Math.sin(nowMs / 55) * cell * 0.05 : 0;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, cell * 1.7);
  glow.addColorStop(0, 'rgba(255,200,100,0.5)');
  glow.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, cell * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(x, y + bob, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b3a12';
  ctx.beginPath();
  ctx.arc(x, y - cell * 0.06 + bob, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, toward facing
  const fx = player.facing === 'east' ? 1 : player.facing === 'west' ? -1 : 0;
  const fy = player.facing === 'south' ? 1 : player.facing === 'north' ? -1 : 0;
  const lx = x + fx * cell * 0.34;
  const ly = y + fy * cell * 0.34 + bob;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(lx - cell * 0.09, ly - cell * 0.12, cell * 0.18, cell * 0.24);
  ctx.strokeStyle = '#5b3a12';
  ctx.lineWidth = Math.max(1, cell * 0.05);
  ctx.strokeRect(lx - cell * 0.09, ly - cell * 0.12, cell * 0.18, cell * 0.24);
}

export function drawWinBurst(ctx, view, nowMs, startedMs) {
  const t = Math.min(1, (nowMs - startedMs) / 900);
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    const dist = t * (90 + (i % 7) * 26);
    const x = view.w / 2 + Math.cos(angle) * dist;
    const y = view.h / 2 + Math.sin(angle) * dist * 0.62;
    ctx.globalAlpha = 1 - t * 0.7;
    ctx.fillStyle = ['#ffd166', '#3ddc84', '#8fa3d9', '#ffffff'][i % 4];
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* Battlefield painter: dusk backdrop, layered tiles, paths, water, cliffs, forests, and lantern glow. */
import { COLORS, GRID_H, GRID_W, TAU, TILE, clamp, lerp } from './config.js';
import { drawEffect, drawParticles } from './effects.js';

export function layout(canvas) {
  const scale = Math.min(canvas.width / 1280, canvas.height / 800);
  const offsetX = (canvas.width - 1280 * scale) / 2;
  const offsetY = (canvas.height - 800 * scale) / 2;
  return { scale, offsetX, offsetY, boardX: 54, boardY: 136, tile: TILE, panelX: 772, panelW: 454 };
}

export function project(layoutData, x, y) {
  return { x: layoutData.boardX + x * layoutData.tile + layoutData.tile / 2, y: layoutData.boardY + y * layoutData.tile + layoutData.tile / 2 };
}

function tileRect(layoutData, x, y) { return { x: layoutData.boardX + x * layoutData.tile, y: layoutData.boardY + y * layoutData.tile, w: layoutData.tile, h: layoutData.tile }; }

export function drawBackdrop(ctx, state, layoutData, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 800);
  gradient.addColorStop(0, state.map.sky[0]);
  gradient.addColorStop(0.58, state.map.sky[1]);
  gradient.addColorStop(1, '#0b1327');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(8,13,29,0.42)'; ctx.fillRect(0, 0, 1280, 112);
  ctx.fillStyle = 'rgba(255,188,112,0.08)';
  ctx.beginPath(); ctx.arc(1060, 100, 135 + Math.sin(time * 0.0005) * 4, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,143,0.13)'; ctx.beginPath(); ctx.arc(1060, 100, 66, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffdca1'; ctx.beginPath(); ctx.arc(1060, 100, 31, 0, TAU); ctx.fill();
  for (let i = 0; i < 16; i++) {
    const x = (i * 91 + 34) % 1280;
    const y = 24 + ((i * 47) % 74);
    ctx.fillStyle = i % 3 ? 'rgba(202,222,255,0.35)' : 'rgba(255,221,174,0.72)';
    ctx.fillRect(x, y, i % 2 ? 2 : 3, i % 2 ? 2 : 3);
  }
  ctx.fillStyle = '#10192f';
  ctx.beginPath(); ctx.moveTo(0, 148); ctx.lineTo(0, 120); ctx.lineTo(80, 101); ctx.lineTo(152, 132); ctx.lineTo(240, 91); ctx.lineTo(328, 124); ctx.lineTo(430, 86); ctx.lineTo(520, 128); ctx.lineTo(615, 95); ctx.lineTo(744, 143); ctx.lineTo(844, 110); ctx.lineTo(950, 144); ctx.lineTo(1080, 98); ctx.lineTo(1280, 125); ctx.lineTo(1280, 190); ctx.closePath(); ctx.fill();
}

export function drawMap(ctx, state, layoutData, time) {
  const mapX = layoutData.boardX, mapY = layoutData.boardY, size = layoutData.tile * GRID_W;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 13;
  ctx.fillStyle = '#111a2d'; ctx.fillRect(mapX - 8, mapY - 8, size + 16, layoutData.tile * GRID_H + 16);
  ctx.restore();
  for (const row of state.map.tiles) for (const tile of row) drawTile(ctx, state, layoutData, tile, time);
  ctx.strokeStyle = 'rgba(204,225,255,0.16)'; ctx.lineWidth = 1;
  ctx.strokeRect(mapX, mapY, size, layoutData.tile * GRID_H);
}

function drawTile(ctx, state, layoutData, tile, time) {
  const rect = tileRect(layoutData, tile.x, tile.y);
  const base = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  const colors = { plain: ['#2a4b52', '#1e3742'], path: ['#907054', '#614a3d'], forest: ['#285d54', '#173f42'], hill: ['#6c5b56', '#473c46'], shrine: ['#814e60', '#4a354e'], water: ['#215371', '#112f54'], cliff: ['#2a3447', '#172337'] }[tile.type];
  base.addColorStop(0, colors[0]); base.addColorStop(1, colors[1]);
  ctx.fillStyle = base; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(147,184,184,0.11)'; ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
  const seed = (tile.x * 17 + tile.y * 31 + state.seed % 97) % 19;
  if (tile.type === 'plain' || tile.type === 'path') drawGrass(ctx, rect, seed);
  if (tile.type === 'water') drawWater(ctx, rect, time, seed);
  if (tile.type === 'forest') drawForest(ctx, rect, seed);
  if (tile.type === 'hill') drawHill(ctx, rect, seed);
  if (tile.type === 'cliff') drawCliff(ctx, rect, seed);
  if (tile.type === 'shrine') drawShrine(ctx, rect, time);
}

function drawGrass(ctx, rect, seed) {
  ctx.strokeStyle = 'rgba(171,210,165,0.18)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const x = rect.x + 8 + ((i * 11 + seed * 3) % 40); const y = rect.y + 37 + ((i * 7 + seed) % 13); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 7); ctx.stroke(); }
  if (seed % 4 === 0) { ctx.fillStyle = 'rgba(255,190,112,0.28)'; ctx.beginPath(); ctx.arc(rect.x + 18, rect.y + 18, 2, 0, TAU); ctx.fill(); }
}
function drawWater(ctx, rect, time, seed) {
  ctx.strokeStyle = 'rgba(115,205,224,0.4)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) { const y = rect.y + 14 + i * 15; const offset = (time * 0.02 + seed * 5 + i * 13) % 22; ctx.beginPath(); ctx.moveTo(rect.x - 3 + offset, y); ctx.quadraticCurveTo(rect.x + 11 + offset, y - 3, rect.x + 25 + offset, y); ctx.quadraticCurveTo(rect.x + 39 + offset, y + 3, rect.x + 61 + offset, y - 1); ctx.stroke(); }
  ctx.fillStyle = 'rgba(172,236,245,0.42)'; ctx.fillRect(rect.x + 12 + ((time * 0.03 + seed * 8) % 32), rect.y + 9, 11, 2);
}
function drawForest(ctx, rect, seed) {
  for (let i = 0; i < 3; i++) { const x = rect.x + 14 + i * 16 + (seed % 4); const y = rect.y + 35 - (i % 2) * 6; ctx.fillStyle = '#12363a'; ctx.fillRect(x - 2, y, 4, 13); ctx.fillStyle = i === 1 ? '#2b7361' : '#1e594f'; ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x - 13, y + 3); ctx.lineTo(x + 13, y + 3); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(116,193,138,0.25)'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.closePath(); ctx.fill(); }
}
function drawHill(ctx, rect, seed) {
  ctx.fillStyle = 'rgba(226,186,129,0.15)'; ctx.beginPath(); ctx.moveTo(rect.x + 1, rect.y + 46); ctx.quadraticCurveTo(rect.x + 23, rect.y + 10 - seed % 5, rect.x + 55, rect.y + 43); ctx.lineTo(rect.x + 55, rect.y + 55); ctx.lineTo(rect.x + 1, rect.y + 55); ctx.fill();
  ctx.strokeStyle = 'rgba(240,210,163,0.2)'; ctx.beginPath(); ctx.moveTo(rect.x + 7, rect.y + 44); ctx.quadraticCurveTo(rect.x + 25, rect.y + 24, rect.x + 48, rect.y + 40); ctx.stroke();
}
function drawCliff(ctx, rect, seed) {
  ctx.fillStyle = 'rgba(7,13,28,0.35)'; ctx.beginPath(); ctx.moveTo(rect.x, rect.y + 12); ctx.lineTo(rect.x + 16, rect.y + 18); ctx.lineTo(rect.x + 25, rect.y + 8); ctx.lineTo(rect.x + 42, rect.y + 22); ctx.lineTo(rect.x + 56, rect.y + 13); ctx.lineTo(rect.x + 56, rect.y + 56); ctx.lineTo(rect.x, rect.y + 56); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(136,153,177,0.25)'; ctx.beginPath(); ctx.moveTo(rect.x + 10, rect.y + 8); ctx.lineTo(rect.x + 20, rect.y + 45); ctx.moveTo(rect.x + 36, rect.y + 15); ctx.lineTo(rect.x + 30, rect.y + 51); ctx.stroke();
}
function drawShrine(ctx, rect, time) {
  const glow = 0.18 + Math.sin(time * 0.004) * 0.04;
  ctx.fillStyle = `rgba(255,164,94,${glow})`; ctx.beginPath(); ctx.arc(rect.x + 28, rect.y + 29, 25, 0, TAU); ctx.fill();
  ctx.fillStyle = '#442e43'; ctx.fillRect(rect.x + 12, rect.y + 37, 32, 10); ctx.fillStyle = '#9a6d65'; ctx.fillRect(rect.x + 18, rect.y + 23, 20, 18); ctx.fillStyle = '#d29a64'; ctx.beginPath(); ctx.moveTo(rect.x + 16, rect.y + 24); ctx.lineTo(rect.x + 28, rect.y + 10); ctx.lineTo(rect.x + 40, rect.y + 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd47e'; ctx.beginPath(); ctx.arc(rect.x + 28, rect.y + 24, 5 + Math.sin(time * 0.006) * 1.5, 0, TAU); ctx.fill();
}

export function drawRange(ctx, state, layoutData) {
  if (state.phase !== 'player') return;
  for (const point of state.reachable) {
    const rect = tileRect(layoutData, point.x, point.y);
    ctx.fillStyle = point.x === state.cursor.x && point.y === state.cursor.y ? 'rgba(103,187,255,0.31)' : 'rgba(79,157,255,0.18)';
    ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
    ctx.strokeStyle = 'rgba(113,192,255,0.45)'; ctx.strokeRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
  }
  for (const point of state.attackTiles) {
    const rect = tileRect(layoutData, point.x, point.y);
    ctx.fillStyle = 'rgba(255,91,109,0.21)'; ctx.fillRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
    ctx.strokeStyle = 'rgba(255,120,133,0.64)'; ctx.lineWidth = 2; ctx.strokeRect(rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 10);
  }
  if (state.path.length) {
    ctx.save(); ctx.strokeStyle = '#bce6ff'; ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); ctx.beginPath();
    const unit = state.players.find(item => item.id === state.selectedId);
    const start = project(layoutData, unit.x, unit.y); ctx.moveTo(start.x, start.y);
    for (const point of state.path) { const next = project(layoutData, point.x, point.y); ctx.lineTo(next.x, next.y); }
    ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    for (const point of state.path) { const p = project(layoutData, point.x, point.y); ctx.fillStyle = '#d6f3ff'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, TAU); ctx.fill(); }
  }
}

export function tileFromScreen(layoutData, x, y) {
  const gx = Math.floor((x - layoutData.boardX) / layoutData.tile);
  const gy = Math.floor((y - layoutData.boardY) / layoutData.tile);
  return gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H ? { x: gx, y: gy } : null;
}

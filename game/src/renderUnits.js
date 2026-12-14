/* Unit painter: tiny readable silhouettes with team palettes, class-specific weapons, bars, and facing. */
import { COLORS, TAU, clamp } from './config.js';
import { drawEffect, drawParticles } from './effects.js';
import { project } from './renderTerrain.js';

function shade(color, amount) {
  const value = color.replace('#', '');
  const num = parseInt(value, 16);
  const r = clamp((num >> 16) + amount, 0, 255);
  const g = clamp(((num >> 8) & 255) + amount, 0, 255);
  const b = clamp((num & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function drawUnits(ctx, state, layoutData, time) {
  const units = [...state.players, ...state.enemies].filter(unit => unit.alive || unit.hitFlash > 0);
  units.sort((a, b) => (a.animY || a.y) - (b.animY || b.y));
  for (const unit of units) drawUnit(ctx, state, layoutData, unit, time);
  drawParticles(ctx, state, point => project(layoutData, point.x, point.y));
  for (const effect of state.effects) drawEffect(ctx, effect, layoutData, (x, y) => project(layoutData, x, y));
  drawFloats(ctx, state, layoutData);
}

function drawUnit(ctx, state, layoutData, unit, time) {
  const x = unit.animX ?? unit.x;
  const y = unit.animY ?? unit.y;
  const point = project(layoutData, x, y);
  const bob = unit.alive ? Math.sin(time * 0.003 + unit.bobSeed) * 1.8 : 0;
  const selected = state.selectedId === unit.id;
  const target = state.targetId === unit.id;
  const teamColor = unit.team === 'player' ? unit.color : '#d05d72';
  ctx.save();
  ctx.translate(point.x, point.y + bob);
  if (selected) {
    const pulse = 1 + Math.sin(time * 0.006) * 0.1;
    ctx.strokeStyle = '#c8f2ff'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.ellipse(0, 17, 21 * pulse, 8 * pulse, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(103,203,255,0.5)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 25 * pulse, 0, TAU); ctx.stroke();
  }
  if (target) { ctx.strokeStyle = '#ff8d8d'; ctx.lineWidth = 3; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  ctx.fillStyle = 'rgba(4,8,18,0.62)'; ctx.beginPath(); ctx.ellipse(0, 18, 18, 7, 0, 0, TAU); ctx.fill();
  if (unit.team === 'enemy') drawEnemy(ctx, unit, teamColor); else drawHero(ctx, unit, teamColor);
  if (unit.hitFlash > 0) { ctx.globalAlpha = unit.hitFlash * 2; ctx.fillStyle = '#fff4d2'; ctx.beginPath(); ctx.arc(0, -4, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  drawUnitLabel(ctx, unit, teamColor);
  ctx.restore();
}

function drawHero(ctx, unit, color) {
  const facing = unit.facing || 1;
  ctx.save(); ctx.scale(facing, 1);
  ctx.fillStyle = shade(color, -32); ctx.beginPath(); ctx.moveTo(-12, 16); ctx.lineTo(-10, -2); ctx.quadraticCurveTo(0, -13, 11, -2); ctx.lineTo(13, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(-8, -3); ctx.quadraticCurveTo(0, -9, 8, -3); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e8c1a1'; ctx.beginPath(); ctx.arc(0, -11, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#26324f'; ctx.beginPath(); ctx.arc(0, -14, 8, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#f6e2be'; ctx.fillRect(3, -11, 2, 2);
  ctx.strokeStyle = '#f3cf91'; ctx.lineWidth = 2;
  if (unit.role === 'blade') { ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(19, -9); ctx.stroke(); ctx.fillStyle = '#9ad5e5'; ctx.fillRect(16, -13, 3, 8); }
  if (unit.role === 'archer') { ctx.beginPath(); ctx.arc(14, 1, 9, -1.2, 1.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(20, 0); ctx.stroke(); ctx.strokeStyle = '#dcb774'; ctx.beginPath(); ctx.moveTo(12, 14); ctx.lineTo(18, -7); ctx.stroke(); }
  if (unit.role === 'lancer') { ctx.strokeStyle = '#e4c37c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, 10); ctx.lineTo(22, -16); ctx.stroke(); ctx.fillStyle = '#c6e4ed'; ctx.beginPath(); ctx.moveTo(22, -16); ctx.lineTo(16, -14); ctx.lineTo(20, -9); ctx.closePath(); ctx.fill(); }
  if (unit.role === 'acolyte') { ctx.fillStyle = '#ffd37c'; ctx.beginPath(); ctx.arc(13, 4, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffefbd'; ctx.beginPath(); ctx.moveTo(13, 7); ctx.lineTo(13, 17); ctx.stroke(); }
  if (unit.role === 'warden') { ctx.fillStyle = '#a8d9da'; ctx.fillRect(10, -4, 8, 16); ctx.strokeStyle = '#e7f5e9'; ctx.strokeRect(10, -4, 8, 16); }
  ctx.restore();
}

function drawEnemy(ctx, unit, color) {
  const facing = unit.facing || -1;
  ctx.save(); ctx.scale(facing, 1);
  ctx.fillStyle = '#2a1b32'; ctx.beginPath(); ctx.moveTo(-13, 16); ctx.lineTo(-11, -5); ctx.lineTo(0, -13); ctx.lineTo(12, -5); ctx.lineTo(13, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(color, -20); ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(-7, -2); ctx.lineTo(0, -8); ctx.lineTo(8, -2); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#48263c'; ctx.beginPath(); ctx.arc(0, -10, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb46e'; ctx.fillRect(4, -11, 3, 2);
  ctx.strokeStyle = '#d78e76'; ctx.lineWidth = 2;
  if (unit.role === 'spitter') { ctx.fillStyle = '#87c2a2'; ctx.beginPath(); ctx.arc(14, 4, 5, 0, TAU); ctx.fill(); }
  if (unit.role === 'skirmisher') { ctx.beginPath(); ctx.moveTo(9, 9); ctx.lineTo(20, -7); ctx.stroke(); }
  if (unit.role === 'dread') { ctx.strokeStyle = '#edb475'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(9, 13); ctx.lineTo(19, -16); ctx.stroke(); ctx.fillStyle = '#5b2845'; ctx.fillRect(-10, -17, 20, 4); }
  if (unit.role === 'raider') { ctx.beginPath(); ctx.moveTo(10, 11); ctx.lineTo(18, -5); ctx.stroke(); }
  ctx.restore();
}

function drawUnitLabel(ctx, unit, color) {
  const width = unit.role === 'dread' ? 38 : 30;
  ctx.fillStyle = 'rgba(6,11,24,0.78)'; ctx.fillRect(-width / 2, -34, width, 5);
  ctx.fillStyle = unit.team === 'player' ? '#69d8c0' : '#ee667b'; ctx.fillRect(-width / 2, -34, width * (unit.hp / unit.maxHp), 5);
  ctx.fillStyle = 'rgba(5,9,20,0.86)'; ctx.beginPath(); ctx.roundRect(-13, 23, 26, 15, 5); ctx.fill();
  ctx.fillStyle = color; ctx.font = '700 10px ui-sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(unit.glyph, 0, 30);
  if (unit.acted && unit.team === 'player') { ctx.fillStyle = 'rgba(220,238,255,0.7)'; ctx.font = '700 10px ui-sans-serif'; ctx.fillText('✓', 18, -28); }
  if (unit.role === 'dread') { ctx.fillStyle = '#ffd477'; ctx.font = '700 8px ui-sans-serif'; ctx.fillText('ELITE', 0, -42); }
}

function drawFloats(ctx, state, layoutData) {
  for (const item of state.floating) {
    const point = project(layoutData, item.x, item.y);
    const alpha = 1 - item.time / item.max;
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = item.color; ctx.font = `800 ${item.size}px ui-sans-serif`; ctx.textAlign = 'center'; ctx.shadowColor = '#081022'; ctx.shadowBlur = 4; ctx.fillText(item.text, point.x, point.y - 21 - item.time * 28); ctx.restore();
  }
}

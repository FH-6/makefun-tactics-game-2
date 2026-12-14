/* Renderer composition: keeps the fixed tactical canvas crisp at any viewport size. */
import { COLORS, TAU } from './config.js';
import { drawBackdrop, drawMap, drawRange, layout, project, tileFromScreen } from './renderTerrain.js';
import { drawUnits } from './renderUnits.js';
import { drawBanner, drawHelp, drawLog, drawPanel, drawResult, drawTitle, drawTopBar, drawToast } from './ui.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let frame = { scale: 1, offsetX: 0, offsetY: 0, width: 1280, height: 800 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(420, window.innerHeight);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    frame = { ...layout({ width: 1280, height: 800 }), scale: Math.min(width / 1280, height / 800), offsetX: (width - 1280 * Math.min(width / 1280, height / 800)) / 2, offsetY: (height - 800 * Math.min(width / 1280, height / 800)) / 2, width, height, dpr };
    return frame;
  }

  function begin() {
    ctx.setTransform(frame.dpr * frame.scale, 0, 0, frame.dpr * frame.scale, frame.dpr * frame.offsetX, frame.dpr * frame.offsetY);
    ctx.clearRect(-frame.offsetX / frame.scale, -frame.offsetY / frame.scale, frame.width / frame.scale, frame.height / frame.scale);
  }

  function draw(state, mode, time) {
    begin();
    drawBackdrop(ctx, state, frame, time);
    if (mode === 'title') { drawTitle(ctx, state); return; }
    drawMap(ctx, state, frame, time);
    drawRange(ctx, state, frame);
    drawCursor(ctx, state, frame);
    drawUnits(ctx, state, frame, time);
    drawTopBar(ctx, state);
    drawPanel(ctx, state);
    drawLog(ctx, state);
    drawBanner(ctx, state);
    drawToast(ctx, state);
    if (state.help) drawHelp(ctx);
    if (state.winner) drawResult(ctx, state);
  }

  function drawCursor(state, frameData) {
    const point = state.hover || state.cursor;
    if (!point) return;
    const rect = { x: frameData.boardX + point.x * frameData.tile, y: frameData.boardY + point.y * frameData.tile, w: frameData.tile, h: frameData.tile };
    ctx.save(); ctx.strokeStyle = state.hover ? 'rgba(242,248,255,0.8)' : 'rgba(242,248,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8); ctx.setLineDash([]); ctx.restore();
  }

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - frame.offsetX) / frame.scale, y: (clientY - rect.top - frame.offsetY) / frame.scale };
  }

  return { ctx, resize, draw, frame: () => frame, screenToLogical, tileAt: (x, y) => tileFromScreen(frame, x, y), project: (x, y) => project(frame, x, y) };
}

/* Input routing: pointer/touch, keyboard cursor, selection, targeting, cancel, and accessible status updates. */
import { announced } from './config.js';
import { getUiAction } from './ui.js';
import { canMoveTo, endPlayerTurn, selectByIndex, selectUnit, selectedUnit, setHover, targetUnit, toast } from './state.js';
import { canAttack } from './combat.js';
import { unitAt } from './units.js';

export function createInput({ canvas, renderer, getModel, getMode, actions, audio }) {
  let lastPointer = null;
  let touchPointer = false;

  function model() { return getModel(); }
  function mode() { return getMode(); }
  function activateAudio() { audio?.ensure(); }

  function handlePointerMove(event) {
    if (mode() !== 'battle') return;
    const point = renderer.screenToLogical(event.clientX, event.clientY); const tile = renderer.tileAt(point.x, point.y);
    if (!tile) { setHover(model(), null); return; }
    lastPointer = tile; setHover(model(), tile); announced(`${tile.x + 1},${tile.y + 1}: ${model().map.byKey.get(`${tile.x},${tile.y}`)?.name || 'tile'}`);
  }

  function handlePointerDown(event) { if (event.pointerType === 'touch') touchPointer = true; activateAudio(); }
  function handlePointerUp(event) {
    if (event.button !== 0) return;
    activateAudio(); const point = renderer.screenToLogical(event.clientX, event.clientY); handleClick(point.x, point.y);
  }

  function handleClick(x, y) {
    const state = model(); const action = getUiAction(state, x, y);
    if (mode() === 'title') {
      if (action === 'start') actions.start();
      else if (action === 'help') state.help = true;
      else if (action?.startsWith('difficulty:')) actions.difficulty(action.split(':')[1]);
      return;
    }
    if (state.help) { if (action === 'close-help' || action === 'help') state.help = false; return; }
    if (state.winner) { if (action === 'result') actions.result(); return; }
    if (action === 'help') { state.help = true; return; }
    if (action === 'mute') { actions.mute(); return; }
    if (action === 'end-turn') { actions.endTurn(); return; }
    if (action === 'ability') { actions.armAbility(); return; }
    const tile = renderer.tileAt(x, y); if (!tile || state.phase !== 'player' || state.animation) return;
    const occupant = unitAt(state, tile.x, tile.y); const selected = selectedUnit(state);
    if (state.abilityMode) { if (occupant) actions.ability(occupant); else toast(state, 'Choose a target for the ability.', 'info'); return; }
    if (occupant?.team === 'player') { selectUnit(state, occupant); audio?.play('select'); return; }
    if (occupant?.team === 'enemy' && selected && canAttack(state, selected, occupant)) { actions.attack(occupant); return; }
    if (selected && canMoveTo(state, tile)) { actions.move(tile); return; }
    if (occupant?.team === 'enemy') toast(state, 'That shadow is outside this unit’s range.', 'danger');
  }

  function moveCursor(dx, dy) {
    const state = model(); const current = state.cursor || { x: 0, y: 0 }; const x = Math.max(0, Math.min(state.map.width - 1, current.x + dx)); const y = Math.max(0, Math.min(state.map.height - 1, current.y + dy)); setHover(state, { x, y }); announced(`Cursor ${x + 1},${y + 1}`);
  }

  function confirmCursor() { const state = model(); const tile = state.cursor; handleClick(renderer.frame().boardX + tile.x * renderer.frame().tile + 2, renderer.frame().boardY + tile.y * renderer.frame().tile + 2); }
  function requestEnd() { const state = model(); if (state.phase !== 'player' || state.animation) return; const pending = state.players.some(unit => unit.alive && !unit.acted); if (pending && !state.endConfirm) { state.endConfirm = 1.7; toast(state, 'End turn again to confirm.', 'info'); return; } actions.endTurn(); }

  function handleKeyDown(event) {
    const state = model(); const key = event.key.toLowerCase(); activateAudio();
    if (key === 'm') { event.preventDefault(); actions.mute(); return; }
    if (key === 'h' || key === '?') { event.preventDefault(); state.help = !state.help; return; }
    if (key === 'escape') { event.preventDefault(); state.help = false; state.abilityMode = false; state.targetId = null; state.path = []; return; }
    if (mode() === 'title') {
      if (key === 'enter') { event.preventDefault(); actions.start(); }
      return;
    }
    if (state.help || state.winner) { if (key === 'enter' && state.winner) actions.result(); return; }
    if (key === 'tab') { event.preventDefault(); selectByIndex(state, event.shiftKey ? -1 : 1); audio?.play('select'); return; }
    if (key === ' ') { event.preventDefault(); requestEnd(); return; }
    if (['arrowup', 'w'].includes(key)) { event.preventDefault(); moveCursor(0, -1); return; }
    if (['arrowdown', 's'].includes(key)) { event.preventDefault(); moveCursor(0, 1); return; }
    if (['arrowleft', 'a'].includes(key)) { event.preventDefault(); moveCursor(-1, 0); return; }
    if (['arrowright', 'd'].includes(key)) { event.preventDefault(); moveCursor(1, 0); return; }
    if (key === 'enter') { event.preventDefault(); confirmCursor(); }
  }

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('contextmenu', event => { event.preventDefault(); const state = model(); state.abilityMode = false; state.targetId = null; state.path = []; });
  window.addEventListener('keydown', handleKeyDown);
  return { destroy() { canvas.removeEventListener('pointermove', handlePointerMove); canvas.removeEventListener('pointerdown', handlePointerDown); canvas.removeEventListener('pointerup', handlePointerUp); window.removeEventListener('keydown', handleKeyDown); } };
}

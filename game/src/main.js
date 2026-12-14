/* Application coordinator: boots the model, connects input/audio/rendering, animates turns, and exposes debug state. */
import { DIFFICULTIES, clamp, dist, hashString, lerp, qs, announced } from './config.js';
import { createGame, beginPlayerTurn, checkOutcome, endPlayerTurn, markAbility, markAttack, moveUnitData, refreshSelection, selectUnit, selectedUnit, setBanner, setHover, toast } from './state.js';
import { canAttack, resolveAttack, resolveCounter, useAbility } from './combat.js';
import { chooseAutoPlayerAction, enemyTurnOrder, planEnemyAction } from './ai.js';
import { findPath, reachableTiles } from './pathfinding.js';
import { unitAt } from './units.js';
import { addHealSparks, addImpact, addMoveTrail, addFloat, addEmber, updateEffects } from './effects.js';
import { AudioEngine } from './audio.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';

const canvas = document.querySelector('#game');
const renderer = createRenderer(canvas);
const audio = new AudioEngine();
const requestedShot = qs('shot');
const seed = hashString(qs('seed') || 'emberfall-20261213');
let difficulty = DIFFICULTIES[qs('difficulty')] ? qs('difficulty') : 'normal';
let scenarioId = 1;
let mode = requestedShot ? 'battle' : 'title';
let state = createGame({ difficulty, scenarioId, seed });
let lastTime = performance.now();
let emberClock = 0;
let autoClock = 0;
let aiClock = 0;

if (mode === 'title' && qs('auto') !== '1') state.phase = 'title';
if (requestedShot) stageShot(requestedShot);
else if (qs('auto') === '1') { mode = 'battle'; state.autoBattle = true; state.phase = 'player'; }

function startBattle(nextScenario = 1) {
  scenarioId = nextScenario;
  state = createGame({ difficulty, scenarioId, seed: seed + nextScenario * 991 });
  mode = 'battle';
  state.autoBattle = qs('auto') === '1';
  audio.ensure(); audio.play('select');
  announced('Emberfall Tactics battlefield ready.');
}

function chooseDifficulty(value) {
  if (!DIFFICULTIES[value]) return;
  difficulty = value;
  state.difficulty = value;
  toast(state, `${DIFFICULTIES[value].label} difficulty selected.`, 'good');
}

function restartOrContinue() {
  if (state.winner === 'victory' && state.scenarioId === 1) startBattle(2); else startBattle(1);
}

function toggleMute() { state.muted = !state.muted; audio.setMuted(state.muted); toast(state, state.muted ? 'Sound muted.' : 'Sound restored.', 'info'); }
function armAbility() {
  const unit = selectedUnit(state); if (!unit || unit.acted || unit.cooldown > 0) { toast(state, 'That ability is not ready.', 'danger'); return; }
  state.abilityMode = true;
  if (unit.role === 'warden') performAbility(unit, unit);
  else toast(state, `Choose a target for ${unit.ability}.`, 'good');
}

function performMove(unit, destination, after = null) {
  if (!unit || state.animation || !unit.alive) return;
  const path = findPath(state, unit, destination, unit.move);
  if (!path.length) { toast(state, 'No clear path to that tile.', 'danger'); return; }
  addMoveTrail(state, path, unit.team === 'player' ? '#8bd6ff' : '#ff9a9f');
  state.animation = { type: 'move', unit, path, elapsed: 0, duration: Math.max(0.3, path.length * 0.13), after };
  unit.animX = unit.x; unit.animY = unit.y;
  audio.play('move');
}

function performAttack(attacker, defender, ability = false, after = null) {
  if (!attacker || !defender || state.animation || !attacker.alive || !defender.alive) return;
  if (!ability && !canAttack(state, attacker, defender)) { toast(state, 'Target is outside attack range.', 'danger'); return; }
  const result = resolveAttack(state, attacker, defender, state.rng, ability);
  state.targetId = defender.id;
  state.animation = { type: 'attack', attacker, defender, result, elapsed: 0, duration: result.crit ? 0.78 : 0.56, primary: true, ability, after };
  audio.play('swing');
}

function performAbility(unit, target) {
  state.abilityMode = false;
  const result = useAbility(state, unit, target, state.rng);
  if (!result.ok) { toast(state, result.reason, 'danger'); return; }
  if (result.heal) { markAbility(state, unit, result); addHealSparks(state, target.x, target.y); addFloat(state, target.x, target.y, `+${result.heal}`, '#8df0bd', 18); audio.play('heal'); return; }
  if (result.guard) { markAbility(state, unit, result); addHealSparks(state, unit.x, unit.y); audio.play('heal'); return; }
  state.targetId = target.id;
  state.animation = { type: 'attack', attacker: unit, defender: target, result: result.attack, elapsed: 0, duration: result.attack.crit ? 0.78 : 0.56, primary: true, ability: true, after: null };
  audio.play('swing');
}

function finishAttack(animation) {
  const { result, attacker, defender, ability, primary, after } = animation;
  const point = { x: defender.x, y: defender.y };
  addImpact(state, point.x, point.y, result.crit);
  if (result.hit) addFloat(state, point.x, point.y, result.crit ? `CRIT ${result.damage}` : `-${result.damage}`, result.crit ? '#ffd477' : '#ff9a8e', result.crit ? 20 : 17);
  else addFloat(state, point.x, point.y, 'MISS', '#b8c6df', 14);
  if (result.crit) state.shake = 0.35;
  if (!defender.alive) audio.play('death'); else if (result.crit) audio.play('crit'); else if (result.hit) audio.play('hit');
  markAttack(state, attacker, defender, result);
  if (ability) toast(state, `${attacker.ability} resolves.`, result.hit ? 'good' : 'danger');
  if (checkOutcome(state)) { state.animation = null; return; }
  if (defender.alive && canAttack(state, defender, attacker)) {
    const counter = resolveCounter(state, defender, attacker, state.rng);
    if (counter) { state.animation = { type: 'attack', attacker: defender, defender: attacker, result: counter, elapsed: 0, duration: 0.48, primary: false, ability: false, after }; audio.play('swing'); return; }
  }
  state.animation = null;
  state.targetId = null;
  if (after) after();
}

function updateAnimation(dt) {
  const animation = state.animation; if (!animation) return;
  animation.elapsed += dt;
  if (animation.type === 'move') {
    const { unit, path, duration } = animation; const progress = clamp(animation.elapsed / duration, 0, 0.999); const index = Math.min(path.length - 1, Math.floor(progress * path.length)); const segmentStart = index === 0 ? { x: unit.x, y: unit.y } : path[index - 1]; const segmentEnd = path[index]; const local = progress * path.length - index; unit.animX = lerp(segmentStart.x, segmentEnd.x, local); unit.animY = lerp(segmentStart.y, segmentEnd.y, local);
    if (animation.elapsed >= duration) { const destination = path[path.length - 1]; unit.animX = destination.x; unit.animY = destination.y; moveUnitData(state, unit, destination); state.animation = null; if (animation.after) animation.after(); }
    return;
  }
  const { attacker, defender } = animation; const progress = clamp(animation.elapsed / animation.duration, 0, 1); if (attacker.alive) { const direction = attacker.team === 'player' ? 1 : -1; attacker.animX = attacker.x + Math.sin(progress * Math.PI) * 0.23 * direction; attacker.animY = attacker.y; } if (progress > 0.45 && !animation.impactPlayed) { animation.impactPlayed = true; addImpact(state, defender.x, defender.y, animation.result.crit); }
  if (animation.elapsed >= animation.duration) { attacker.animX = attacker.x; attacker.animY = attacker.y; finishAttack(animation); }
}

function processEnemyTurn() {
  if (state.phase !== 'enemy' || state.animation || state.winner || state.shotFreeze) return;
  const order = enemyTurnOrder(state);
  while (state.turnIndex < order.length && !order[state.turnIndex].alive) state.turnIndex += 1;
  if (state.turnIndex >= order.length) { beginPlayerTurn(state); autoClock = 0.5; return; }
  const enemy = order[state.turnIndex]; const plan = planEnemyAction(state, enemy); const next = () => { state.turnIndex += 1; aiClock = 0.35; };
  if (plan.path.length) performMove(enemy, plan.destination, () => { const target = plan.target && plan.target.alive ? plan.target : null; if (target && canAttack(state, enemy, target)) performAttack(enemy, target, false, next); else next(); });
  else if (plan.target && canAttack(state, enemy, plan.target)) performAttack(enemy, plan.target, false, next);
  else next();
}

function autoPlayerStep() {
  if (!state.autoBattle || state.phase !== 'player' || state.animation || state.winner || state.shotFreeze) return;
  const action = chooseAutoPlayerAction(state);
  if (!action) { endPlayerTurn(state); return; }
  selectUnit(state, action.unit, false);
  if (action.target && canAttack(state, action.unit, action.target)) { performAttack(action.unit, action.target); return; }
  const candidates = reachableTiles(state, action.unit).filter(point => !unitAt(state, point.x, point.y)); candidates.sort((a, b) => dist(a, action.target || { x: 6, y: 4 }) - dist(b, action.target || { x: 6, y: 4 })); const destination = candidates[0];
  if (destination && (destination.x !== action.unit.x || destination.y !== action.unit.y)) performMove(action.unit, destination); else action.unit.acted = true;
}

function stageShot(shot) {
  state = createGame({ difficulty, scenarioId: 1, seed }); state.autoBattle = false; mode = 'battle'; state.shotFreeze = shot === 'enemy';
  if (shot === 'move') { const unit = state.players.find(item => item.role === 'lancer'); selectUnit(state, unit, false); setHover(state, { x: 2, y: 6 }); }
  if (shot === 'combat') { const unit = state.players.find(item => item.role === 'blade'); const enemy = state.enemies.find(item => item.role === 'raider'); enemy.x = 3; enemy.y = 4; enemy.animX = 3; enemy.animY = 4; selectUnit(state, unit, false); state.targetId = enemy.id; setHover(state, { x: 3, y: 4 }); refreshSelection(state); }
  if (shot === 'enemy') { state.phase = 'enemy'; setBanner(state, 'ENEMY PHASE', 'Captain Vark signals the advance.', 999); state.selectedId = state.players[1].id; refreshSelection(state); }
  if (shot === 'cover') { const unit = state.players.find(item => item.role === 'archer'); selectUnit(state, unit, false); setHover(state, { x: 7, y: 3 }); }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  if (mode === 'battle') {
    updateAnimation(dt); updateEffects(state, dt); state.endConfirm = Math.max(0, (state.endConfirm || 0) - dt); emberClock += dt; if (emberClock > 0.18) { addEmber(state, 1280, 800); emberClock = 0; }
    if (!state.animation && state.phase === 'enemy') { aiClock -= dt; if (aiClock <= 0) processEnemyTurn(); }
    if (!state.animation && state.phase === 'player' && state.autoBattle) { autoClock -= dt; if (autoClock <= 0) { autoPlayerStep(); autoClock = 0.42; } }
  }
  renderer.draw(state, mode, now);
  requestAnimationFrame(tick);
}

renderer.resize(); window.addEventListener('resize', () => renderer.resize());
createInput({ canvas, renderer, getModel: () => state, getMode: () => mode, audio, actions: { start: () => startBattle(1), difficulty: chooseDifficulty, result: restartOrContinue, mute: toggleMute, armAbility, move: destination => { const unit = selectedUnit(state); if (unit) performMove(unit, destination); }, attack: target => { const unit = selectedUnit(state); if (unit) performAttack(unit, target); }, ability: target => { const unit = selectedUnit(state); if (unit) performAbility(unit, target); }, endTurn: () => { if (state.phase === 'player') { endPlayerTurn(state); audio.play('select'); } } } });
window.__game = { get state() { return state; }, get mode() { return mode; }, snapshot: () => ({ phase: state.phase, round: state.round, players: state.players.map(unit => ({ name: unit.name, hp: unit.hp, alive: unit.alive })), enemies: state.enemies.map(unit => ({ name: unit.name, hp: unit.hp, alive: unit.alive })), winner: state.winner }), start: () => startBattle(1), auto: () => { state.autoBattle = true; mode = 'battle'; state.phase = 'player'; } };
requestAnimationFrame(tick);

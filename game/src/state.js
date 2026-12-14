/* Game state and turn lifecycle. This module owns the mutable model; rendering never changes rules. */
import { DIFFICULTIES, GRID_H, GRID_W, clamp, dist, formatSeed, hashString, key, mulberry32 } from './config.js';
import { createMap, tileAt } from './maps.js';
import { makeRoster, resetForRound, livingCount, livingUnits, unitAt } from './units.js';
import { canAttack, forecast, useAbility } from './combat.js';
import { findPath, movementMap, reachableTiles } from './pathfinding.js';

export function createGame({ difficulty = 'normal', scenarioId = 1, seed = 20261213 } = {}) {
  const safeDifficulty = DIFFICULTIES[difficulty] ? difficulty : 'normal';
  const map = createMap(scenarioId);
  const roster = makeRoster(map, safeDifficulty);
  const state = {
    seed: seed >>> 0,
    seedLabel: formatSeed(seed),
    rng: mulberry32(seed >>> 0),
    difficulty: safeDifficulty,
    scenarioId,
    map,
    players: roster.players,
    enemies: roster.enemies,
    phase: 'player',
    round: 1,
    selectedId: roster.players[0]?.id || null,
    targetId: null,
    hover: null,
    cursor: { x: roster.players[0]?.x || 0, y: roster.players[0]?.y || 0 },
    path: [],
    reachable: [],
    attackTiles: [],
    preview: null,
    messageLog: [],
    effects: [],
    particles: [],
    floating: [],
    banner: { title: 'PLAYER PHASE', subtitle: 'Choose a unit and keep the lantern lit.', time: 2.8 },
    bannerClock: 2.8,
    toast: { text: '', time: 0, tone: 'info' },
    shake: 0,
    muted: false,
    help: false,
    musicStarted: false,
    winner: null,
    stats: { rounds: 1, lost: 0, damage: 0, defeated: 0, heals: 0 },
    animation: null,
    autoBattle: false,
    turnIndex: 0,
    startedAt: performance.now()
  };
  logEvent(state, `The ${map.name.toLowerCase()} wakes beneath an ember sky.`);
  logEvent(state, `${roster.enemies.length} shadows approach from the eastern ridge.`);
  refreshSelection(state);
  return state;
}

export function allUnits(state) { return [...state.players, ...state.enemies]; }
export function livingTeam(state, team) { return livingUnits(team === 'player' ? state.players : state.enemies); }
export function selectedUnit(state) { return allUnits(state).find(unit => unit.id === state.selectedId && unit.alive) || null; }
export function targetUnit(state) { return allUnits(state).find(unit => unit.id === state.targetId && unit.alive) || null; }
export function isPlayerTurn(state) { return state.phase === 'player' && !state.animation && !state.winner; }
export function isEnemyTurn(state) { return state.phase === 'enemy' && !state.animation && !state.winner; }

export function logEvent(state, message, tone = 'normal') {
  state.messageLog.unshift({ message, tone, time: Date.now() });
  state.messageLog = state.messageLog.slice(0, 8);
}

export function toast(state, text, tone = 'info', duration = 2.4) {
  state.toast = { text, tone, time: duration };
}

export function setBanner(state, title, subtitle, duration = 2.8) {
  state.banner = { title, subtitle, time: duration };
  state.bannerClock = duration;
}

export function selectUnit(state, unit, announce = true) {
  if (!unit || !unit.alive || unit.team !== 'player') return false;
  state.selectedId = unit.id;
  state.targetId = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshSelection(state);
  if (announce) logEvent(state, `${unit.name} — ${unit.title} ready.`);
  return true;
}

export function selectByIndex(state, delta = 1) {
  const candidates = livingTeam(state, 'player');
  if (!candidates.length) return null;
  const current = Math.max(0, candidates.findIndex(unit => unit.id === state.selectedId));
  const unit = candidates[(current + delta + candidates.length) % candidates.length];
  selectUnit(state, unit);
  return unit;
}

export function setHover(state, point) {
  state.hover = point ? { x: point.x, y: point.y } : null;
  state.cursor = point ? { x: point.x, y: point.y } : state.cursor;
  if (point && selectedUnit(state)) {
    const selected = selectedUnit(state);
    const occupant = unitAt(state, point.x, point.y);
    state.preview = occupant && occupant.team === 'enemy' && canAttack(state, selected, occupant) ? forecast(state, selected, occupant) : null;
  } else state.preview = null;
  const unit = selectedUnit(state);
  state.path = point && unit && canMoveTo(state, point) ? findPath(state, unit, point) : [];
}

export function refreshSelection(state) {
  const unit = selectedUnit(state);
  if (!unit) { state.reachable = []; state.attackTiles = []; state.path = []; return; }
  if (unit.team === 'player' && state.phase === 'player' && !unit.moved && !unit.acted) {
    state.reachable = reachableTiles(state, unit).filter(point => !unitAt(state, point.x, point.y) || (point.x === unit.x && point.y === unit.y));
  } else state.reachable = [{ x: unit.x, y: unit.y, cost: 0 }];
  state.attackTiles = [];
  for (const enemy of livingTeam(state, 'enemy')) {
    if (canAttack(state, unit, enemy)) state.attackTiles.push({ x: enemy.x, y: enemy.y });
  }
  if (state.hover) {
    state.path = canMoveTo(state, state.hover) ? findPath(state, unit, state.hover) : [];
  }
}

export function canMoveTo(state, point) {
  const unit = selectedUnit(state);
  if (!unit || unit.team !== 'player' || unit.acted || unit.moved || state.phase !== 'player') return false;
  return state.reachable.some(tile => tile.x === point.x && tile.y === point.y) && !unitAt(state, point.x, point.y);
}

export function moveUnitData(state, unit, destination) {
  const tile = tileAt(state.map, destination.x, destination.y);
  if (!tile) return false;
  unit.x = destination.x;
  unit.y = destination.y;
  unit.animX = destination.x;
  unit.animY = destination.y;
  unit.moved = true;
  state.cursor = { x: destination.x, y: destination.y };
  logEvent(state, `${unit.name} moves through ${tile.name.toLowerCase()}.`);
  refreshSelection(state);
  return true;
}

export function markAttack(state, attacker, defender, result) {
  if (!result) return;
  state.stats.damage += result.damage;
  if (!result.defender.alive) {
    state.stats.defeated += 1;
    logEvent(state, `${result.defender.name} falls to ${attacker.name}.`, 'danger');
  } else if (!result.hit) logEvent(state, `${attacker.name} misses ${defender.name}.`, 'muted');
  else if (result.crit) logEvent(state, `${attacker.name} lands a critical strike!`, 'good');
  else logEvent(state, `${attacker.name} hits ${defender.name} for ${result.damage}.`);
  attacker.acted = true;
  state.targetId = null;
  refreshSelection(state);
  checkOutcome(state);
}

export function markAbility(state, unit, result) {
  if (!result?.ok) return result;
  unit.acted = true;
  if (result.heal) {
    state.stats.heals += result.heal;
    logEvent(state, `${unit.name} mends ${result.target.name} for ${result.heal}.`, 'good');
  } else if (result.guard) logEvent(state, `${unit.name} raises the Bulwark.`, 'good');
  refreshSelection(state);
  checkOutcome(state);
  return result;
}

export function endPlayerTurn(state) {
  if (state.phase !== 'player' || state.animation || state.winner) return false;
  state.phase = 'enemy';
  state.turnIndex = 0;
  state.targetId = null;
  state.path = [];
  state.attackTiles = [];
  setBanner(state, 'ENEMY PHASE', 'Shadow raiders advance through the pass.', 2.1);
  logEvent(state, 'The lantern gutters. Enemy movement begins.', 'danger');
  for (const enemy of livingTeam(state, 'enemy')) resetForRound(enemy);
  return true;
}

export function beginPlayerTurn(state) {
  state.phase = 'player';
  state.round += 1;
  state.stats.rounds = state.round;
  state.turnIndex = 0;
  for (const player of livingTeam(state, 'player')) resetForRound(player);
  const shrine = state.map.tiles.flat().find(tile => tile.type === 'shrine');
  if (shrine) {
    for (const player of livingTeam(state, 'player')) {
      if (player.x === shrine.x && player.y === shrine.y) {
        const amount = Math.min(3, player.maxHp - player.hp);
        player.hp += amount;
        if (amount) logEvent(state, `${player.name} draws warmth from the shrine (+${amount}).`, 'good');
      }
    }
  }
  setBanner(state, 'PLAYER PHASE', `Round ${state.round} · the shrine still burns.`, 2.1);
  logEvent(state, `Round ${state.round}: make your stand.`);
  selectByIndex(state, 1);
  refreshSelection(state);
}

export function checkOutcome(state) {
  if (state.winner) return state.winner;
  if (!livingTeam(state, 'enemy').length) {
    state.winner = 'victory';
    state.phase = 'victory';
    state.targetId = null;
    setBanner(state, 'PASS SECURED', 'The Cinder Shrine answers your call.', 999);
    logEvent(state, 'Victory — the valley keeps its last light.', 'good');
    return state.winner;
  }
  if (!livingTeam(state, 'player').length) {
    state.winner = 'defeat';
    state.phase = 'defeat';
    state.targetId = null;
    setBanner(state, 'THE LIGHT FADES', 'The raiders claim the mountain pass.', 999);
    logEvent(state, 'Defeat — restart and try a different formation.', 'danger');
    return state.winner;
  }
  return null;
}

export function chooseAbilityTarget(state, unit, target) {
  if (unit.role === 'acolyte') return target?.team === 'player' && dist(unit, target) <= 3;
  return target && target.team === 'enemy' && unit.alive;
}

export function combatPreview(state, attacker, defender) {
  return attacker && defender ? forecast(state, attacker, defender) : null;
}

export function debugSnapshot(state) {
  return {
    phase: state.phase,
    round: state.round,
    selected: selectedUnit(state)?.name || null,
    players: state.players.map(unit => ({ id: unit.id, name: unit.name, hp: unit.hp, x: unit.x, y: unit.y, alive: unit.alive, acted: unit.acted })),
    enemies: state.enemies.map(unit => ({ id: unit.id, name: unit.name, hp: unit.hp, x: unit.x, y: unit.y, alive: unit.alive })),
    objective: state.map.objective,
    seed: state.seed
  };
}

export function resetFrom(state) {
  return createGame({ difficulty: state.difficulty, scenarioId: state.scenarioId, seed: state.seed });
}

export function winConditionText(state) {
  return state.scenarioId === 1 ? 'Defeat the raiders and Captain Vark.' : 'Defeat the final dusk tide.';
}

export const BOARD_BOUNDS = { x: 0, y: 0, width: GRID_W, height: GRID_H };

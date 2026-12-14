/* Unit factory and roster helpers. Units are data-only so rules and rendering stay decoupled. */
import { ENEMY_ROLE, ROLE, clamp } from './config.js';

let nextUnitId = 1;

export function resetUnitIds() { nextUnitId = 1; }

export function makeUnit(definition, team, difficulty = 'normal') {
  const source = team === 'player' ? ROLE[definition.role] : ENEMY_ROLE[definition.role];
  const enemyScale = team === 'enemy' ? (difficulty === 'story' ? 0.86 : difficulty === 'hard' ? 1.16 : 1) : 1;
  const damageScale = team === 'enemy' ? (difficulty === 'story' ? 0.86 : difficulty === 'hard' ? 1.14 : 1) : 1;
  const maxHp = Math.round(source.hp * enemyScale);
  return {
    id: `${team[0]}${nextUnitId++}`,
    team,
    role: definition.role,
    name: definition.name,
    x: definition.x,
    y: definition.y,
    homeX: definition.x,
    homeY: definition.y,
    maxHp,
    hp: maxHp,
    move: source.move,
    range: source.range,
    damage: Math.round(source.damage * damageScale),
    hit: source.hit + (team === 'enemy' && difficulty === 'hard' ? 5 : 0),
    crit: source.crit,
    color: source.color,
    glyph: source.glyph,
    title: source.name,
    subtitle: source.subtitle || (definition.role === 'dread' ? 'Elite command unit' : 'Shadow hostile'),
    ability: source.ability || 'Brutal Strike',
    abilityText: source.abilityText || 'A heavy strike that cannot be ignored.',
    acted: false,
    moved: false,
    abilityUsed: false,
    cooldown: 0,
    guard: false,
    riposte: false,
    alive: true,
    facing: team === 'player' ? 1 : -1,
    animX: definition.x,
    animY: definition.y,
    hitFlash: 0,
    bobSeed: nextUnitId * 1.91,
    kills: 0,
    dealt: 0,
    lost: false
  };
}

export function makeRoster(map, difficulty) {
  resetUnitIds();
  const players = map.playerStart.map(def => makeUnit(def, 'player', difficulty));
  const enemies = map.enemyStart
    .slice(0, difficulty === 'story' ? 7 : difficulty === 'hard' ? 9 : 8)
    .map(def => makeUnit(def, 'enemy', difficulty));
  return { players, enemies };
}

export function livingUnits(units) { return units.filter(unit => unit.alive && unit.hp > 0); }
export function findUnit(units, id) { return units.find(unit => unit.id === id); }
export function allLiving(state) { return [...livingUnits(state.players), ...livingUnits(state.enemies)]; }
export function resetForRound(unit) {
  if (!unit.alive) return;
  unit.acted = false;
  unit.moved = false;
  unit.guard = false;
  unit.riposte = false;
  if (unit.cooldown > 0) unit.cooldown -= 1;
}
export function damageUnit(unit, amount) {
  const applied = Math.max(0, Math.round(amount));
  unit.hp = clamp(unit.hp - applied, 0, unit.maxHp);
  unit.hitFlash = 0.35;
  if (unit.hp <= 0) { unit.hp = 0; unit.alive = false; unit.lost = true; }
  return applied;
}
export function healUnit(unit, amount) {
  const before = unit.hp;
  unit.hp = clamp(unit.hp + Math.round(amount), 0, unit.maxHp);
  return unit.hp - before;
}
export function unitAt(state, x, y, includeDead = false) {
  return [...state.players, ...state.enemies].find(unit => (includeDead || unit.alive) && unit.x === x && unit.y === y);
}
export function teamFor(state, team) { return team === 'player' ? state.players : state.enemies; }
export function livingCount(state, team) { return livingUnits(teamFor(state, team)).length; }
export function roleData(unit) { return unit.team === 'player' ? ROLE[unit.role] : ENEMY_ROLE[unit.role]; }

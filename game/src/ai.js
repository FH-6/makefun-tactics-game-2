/* Enemy decision making: favors vulnerable targets, uses range, and routes around terrain. */
import { dist, key } from './config.js';
import { canAttack } from './combat.js';
import { livingTeam, selectedUnit } from './state.js';
import { tileAt } from './maps.js';
import { unitAt } from './units.js';
import { findPath, reachableTiles } from './pathfinding.js';

function rolePriority(unit) {
  return { acolyte: 0, archer: 1, lancer: 2, blade: 3, warden: 4 }[unit.role] ?? 5;
}

export function chooseEnemyTarget(state, enemy) {
  const players = livingTeam(state, 'player');
  if (!players.length) return null;
  return players.slice().sort((a, b) => {
    const aRange = canAttack(state, enemy, a) ? -25 : 0;
    const bRange = canAttack(state, enemy, b) ? -25 : 0;
    const aHealth = (a.hp / a.maxHp) * 36;
    const bHealth = (b.hp / b.maxHp) * 36;
    const aDistance = dist(enemy, a) * 2.1;
    const bDistance = dist(enemy, b) * 2.1;
    const aRole = rolePriority(a);
    const bRole = rolePriority(b);
    return (aRange + aHealth + aDistance + aRole) - (bRange + bHealth + bDistance + bRole);
  })[0];
}

function canAttackFrom(enemy, player, point) {
  return Math.abs(enemy.range >= 0 ? point.x - player.x : 0) + Math.abs(point.y - player.y) <= enemy.range;
}

export function bestDestination(state, enemy, target) {
  const choices = reachableTiles(state, enemy).filter(point => {
    const occupant = unitAt(state, point.x, point.y);
    return !occupant || occupant.id === enemy.id;
  });
  return choices.sort((a, b) => {
    const aCan = canAttackFrom(enemy, target, a) ? 1 : 0;
    const bCan = canAttackFrom(enemy, target, b) ? 1 : 0;
    const aDistance = dist(a, target);
    const bDistance = dist(b, target);
    const aCover = tileAt(state.map, a.x, a.y)?.defense || 0;
    const bCover = tileAt(state.map, b.x, b.y)?.defense || 0;
    return (bCan - aCan) || (aDistance - bDistance) || (bCover - aCover) || (a.cost - b.cost);
  })[0] || { x: enemy.x, y: enemy.y, cost: 0 };
}

export function planEnemyAction(state, enemy) {
  const target = chooseEnemyTarget(state, enemy);
  if (!target) return { enemy, target: null, destination: { x: enemy.x, y: enemy.y }, path: [] };
  const destination = canAttack(state, enemy, target) ? { x: enemy.x, y: enemy.y } : bestDestination(state, enemy, target);
  const path = findPath(state, enemy, destination, enemy.move);
  return { enemy, target, destination, path, canAttackAfterMove: canAttackFrom(enemy, target, destination) };
}

export function enemyTurnOrder(state) {
  return livingTeam(state, 'enemy').slice().sort((a, b) => {
    const aTarget = chooseEnemyTarget(state, a);
    const bTarget = chooseEnemyTarget(state, b);
    return (aTarget ? dist(a, aTarget) : 99) - (bTarget ? dist(b, bTarget) : 99);
  });
}

export function shouldUseDreadAbility(state, enemy, target) {
  if (enemy.role !== 'dread' || enemy.abilityUsed || enemy.cooldown > 0) return false;
  return target && dist(enemy, target) <= 2 && livingTeam(state, 'player').some(player => player.hp / player.maxHp < 0.6);
}

export function chooseAutoPlayerAction(state) {
  const available = livingTeam(state, 'player').filter(unit => !unit.acted);
  const unit = available[0] || null;
  if (!unit) return null;
  const enemies = livingTeam(state, 'enemy');
  const target = enemies.slice().sort((a, b) => (a.hp - b.hp) || dist(unit, a) - dist(unit, b))[0];
  return { unit, target };
}

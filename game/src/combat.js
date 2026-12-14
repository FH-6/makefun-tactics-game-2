/* Combat math and resolution: forecasts, cover/range modifiers, crits, counters, and abilities. */
import { clamp, dist, key } from './config.js';
import { tileAt } from './maps.js';
import { damageUnit, healUnit, livingUnits } from './units.js';

export function attackDistance(attacker, defender) { return Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y); }
export function canAttack(state, attacker, defender) { return attacker.alive && defender.alive && attackDistance(attacker, defender) <= attacker.range; }
export function hitChance(state, attacker, defender, ability = false) {
  const tile = tileAt(state.map, defender.x, defender.y);
  const cover = ability && attacker.role === 'archer' ? 0 : (tile?.defense || 0) * 4;
  const high = tile?.range ? 3 : 0;
  return clamp(attacker.hit + high - cover, 25, 98);
}
export function forecast(state, attacker, defender, ability = false) {
  const chance = hitChance(state, attacker, defender, ability);
  const base = attacker.damage + (ability && attacker.role === 'lancer' ? 7 : 0) + (ability && attacker.role === 'archer' ? 4 : 0);
  const expected = Math.round(base * chance / 100);
  const counter = canAttack(state, defender, attacker) ? Math.max(0, defender.damage - (attacker.guard ? 3 : 0)) : 0;
  return { chance, crit: attacker.crit, damage: base, expected, counter, counterChance: counter ? hitChance(state, defender, attacker) : 0 };
}

export function resolveAttack(state, attacker, defender, rng, ability = false) {
  const forecastData = forecast(state, attacker, defender, ability);
  const roll = rng() * 100;
  const hit = roll < forecastData.chance;
  const crit = hit && rng() * 100 < forecastData.crit;
  let damage = hit ? forecastData.damage * (crit ? 2 : 1) : 0;
  if (defender.guard) damage = Math.max(1, damage - 3);
  const applied = damageUnit(defender, damage);
  attacker.dealt += applied;
  if (!defender.alive) attacker.kills += 1;
  return { attacker, defender, hit, crit, damage: applied, forecast: forecastData };
}

export function resolveCounter(state, defender, attacker, rng) {
  if (!defender.alive || !attacker.alive || !canAttack(state, defender, attacker)) return null;
  const counter = resolveAttack(state, defender, attacker, rng, false);
  counter.counter = true;
  return counter;
}

export function useAbility(state, unit, target, rng) {
  if (unit.cooldown > 0 || !unit.alive) return { ok: false, reason: 'Ability recharging' };
  if (unit.role === 'acolyte') {
    if (!target || target.team !== 'player' || dist(unit, target) > 3) return { ok: false, reason: 'Choose an ally within 3 tiles' };
    const amount = healUnit(target, 10);
    unit.cooldown = 2;
    unit.abilityUsed = true;
    return { ok: true, heal: amount, target };
  }
  if (unit.role === 'warden') {
    unit.guard = true;
    unit.cooldown = 2;
    unit.abilityUsed = true;
    return { ok: true, guard: true, target: unit };
  }
  if (!target || target.team === unit.team || !target.alive) return { ok: false, reason: 'Choose an enemy in range' };
  if (unit.role === 'lancer' && dist(unit, target) > 3) return { ok: false, reason: 'Vault reaches 3 tiles' };
  if (unit.role !== 'lancer' && !canAttack(state, unit, target)) return { ok: false, reason: 'Target is out of range' };
  const result = resolveAttack(state, unit, target, rng, true);
  unit.cooldown = unit.role === 'lancer' ? 2 : 3;
  unit.abilityUsed = true;
  if (unit.role === 'blade') unit.riposte = true;
  return { ok: true, attack: result };
}

export function availableTargets(state, attacker) {
  return livingUnits(attacker.team === 'player' ? state.enemies : state.players).filter(target => canAttack(state, attacker, target));
}

export function occupiedKeys(state) { return new Set(livingUnits([...state.players, ...state.enemies]).map(unit => key(unit.x, unit.y))); }

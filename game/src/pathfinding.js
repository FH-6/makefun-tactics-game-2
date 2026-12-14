/* Grid pathfinding: terrain-weighted Dijkstra movement maps and deterministic shortest paths. */
import { key, sameTile } from './config.js';
import { neighbors, tileAt } from './maps.js';
import { unitAt } from './units.js';

function occupied(state, point, ignoreId) {
  const unit = unitAt(state, point.x, point.y);
  return unit && unit.id !== ignoreId;
}

export function movementMap(state, unit) {
  const costs = new Map([[key(unit.x, unit.y), 0]]);
  const previous = new Map();
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    if (current.cost !== costs.get(key(current.x, current.y))) continue;
    for (const next of neighbors(state.map, current)) {
      if (occupied(state, next, unit.id) && !sameTile(next, unit)) continue;
      const tile = tileAt(state.map, next.x, next.y);
      const nextCost = current.cost + tile.cost;
      if (nextCost <= unit.move && (!costs.has(key(next.x, next.y)) || nextCost < costs.get(key(next.x, next.y)))) {
        costs.set(key(next.x, next.y), nextCost);
        previous.set(key(next.x, next.y), { x: current.x, y: current.y });
        frontier.push({ ...next, cost: nextCost });
      }
    }
  }
  return { costs, previous };
}

export function reconstructPath(pathMap, destination, origin) {
  const path = [];
  let cursor = { ...destination };
  while (!sameTile(cursor, origin)) {
    path.unshift({ ...cursor });
    cursor = pathMap.previous.get(key(cursor.x, cursor.y));
    if (!cursor) return [];
  }
  return path;
}

export function findPath(state, unit, destination, maxCost = unit.move) {
  const map = movementMap(state, unit);
  const cost = map.costs.get(key(destination.x, destination.y));
  if (cost === undefined || cost > maxCost || occupied(state, destination, unit.id)) return [];
  return reconstructPath(map, destination, { x: unit.x, y: unit.y });
}

export function reachableTiles(state, unit) {
  const map = movementMap(state, unit);
  return [...map.costs.entries()].map(([tileKey, cost]) => {
    const [x, y] = tileKey.split(',').map(Number);
    return { x, y, cost };
  });
}

export function nearestReachable(state, unit, target) {
  const candidates = reachableTiles(state, unit)
    .filter(point => !occupied(state, point, unit.id))
    .sort((a, b) => (Math.abs(a.x - target.x) + Math.abs(a.y - target.y) - (Math.abs(b.x - target.x) + Math.abs(b.y - target.y))) || a.cost - b.cost);
  return candidates[0] || { x: unit.x, y: unit.y, cost: 0 };
}

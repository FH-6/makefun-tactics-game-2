/* Configuration, palette, deterministic randomness, and small shared helpers. */
export const TAU = Math.PI * 2;
export const GRID_W = 12;
export const GRID_H = 9;
export const TILE = 56;
export const DIFFICULTIES = {
  story: { label: 'STORY', enemyHp: 0.86, enemyDamage: 0.86, enemyCount: 7, enemyHit: -4 },
  normal: { label: 'NORMAL', enemyHp: 1, enemyDamage: 1, enemyCount: 8, enemyHit: 0 },
  hard: { label: 'HARD', enemyHp: 1.16, enemyDamage: 1.14, enemyCount: 9, enemyHit: 5 }
};
export const COLORS = {
  ink: '#091022',
  night: '#101a35',
  sky: '#1d2c57',
  panel: '#101a31',
  panel2: '#162343',
  line: '#32436d',
  text: '#eef4ff',
  muted: '#9aabd0',
  ember: '#ffb35a',
  gold: '#ffd477',
  teal: '#66dfcd',
  blue: '#5da7ff',
  red: '#ff6d77',
  green: '#71d99a',
  purple: '#b89aff',
  white: '#ffffff'
};
export const TERRAIN = {
  plain: { name: 'Moongrass', cost: 1, defense: 0, range: 0, color: '#334b55' },
  path: { name: 'Old path', cost: 1, defense: 0, range: 0, color: '#806447' },
  forest: { name: 'Pine thicket', cost: 2, defense: 2, range: 0, color: '#214e4e' },
  hill: { name: 'Lantern ridge', cost: 2, defense: 1, range: 1, color: '#61534d' },
  shrine: { name: 'Cinder shrine', cost: 1, defense: 3, range: 0, color: '#704d5a' },
  water: { name: 'Blackwater', cost: 99, defense: 0, range: 0, color: '#173d5c' },
  cliff: { name: 'Sheer cliff', cost: 99, defense: 0, range: 0, color: '#1a263a' }
};
export const ROLE = {
  blade: { name: 'BLADE', subtitle: 'Close-range duelist', hp: 32, move: 4, range: 1, damage: 9, hit: 88, crit: 12, ability: 'Riposte', abilityText: 'Next counterattack deals +6 damage.', color: '#ef7180', glyph: 'B' },
  archer: { name: 'ARCHER', subtitle: 'High-ground marksman', hp: 24, move: 4, range: 3, damage: 7, hit: 82, crit: 18, ability: 'Piercing Shot', abilityText: 'Ignores forest cover and pierces for +4.', color: '#69b5ff', glyph: 'A' },
  lancer: { name: 'LANCER', subtitle: 'Mobile shock troop', hp: 28, move: 6, range: 1, damage: 8, hit: 84, crit: 14, ability: 'Vault', abilityText: 'Leap up to 3 tiles, then strike for +7.', color: '#d9a85d', glyph: 'L' },
  acolyte: { name: 'ACOLYTE', subtitle: 'Lantern bearer', hp: 22, move: 4, range: 2, damage: 5, hit: 78, crit: 8, ability: 'Mend', abilityText: 'Restore 10 HP to an ally in 3 tiles.', color: '#d09aff', glyph: 'C' },
  warden: { name: 'WARDEN', subtitle: 'Shrine guardian', hp: 40, move: 3, range: 1, damage: 7, hit: 86, crit: 8, ability: 'Bulwark', abilityText: 'Gain guard; nearby allies take 3 less damage.', color: '#65d6b2', glyph: 'W' }
};
export const ENEMY_ROLE = {
  raider: { name: 'RAIDER', hp: 22, move: 4, range: 1, damage: 7, hit: 78, crit: 7, color: '#e15c75', glyph: 'R' },
  spitter: { name: 'SPITTER', hp: 18, move: 3, range: 3, damage: 6, hit: 75, crit: 8, color: '#d98a62', glyph: 'S' },
  skirmisher: { name: 'SKIRMISHER', hp: 19, move: 6, range: 1, damage: 6, hit: 82, crit: 10, color: '#c66cae', glyph: 'K' },
  dread: { name: 'DREAD CAPTAIN', hp: 54, move: 4, range: 2, damage: 11, hit: 84, crit: 15, color: '#c14d78', glyph: 'D' }
};
export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
export function key(x, y) { return `${x},${y}`; }
export function sameTile(a, b) { return a && b && a.x === b.x && a.y === b.y; }
export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function formatSeed(seed) { return String(seed >>> 0).padStart(8, '0'); }
export function hashString(value) { let h = 2166136261; for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619); return h >>> 0; }
export function mulberry32(seed) { return function rng() { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function pick(rng, items) { return items[Math.floor(rng() * items.length)]; }
export function qs(name) { return new URLSearchParams(location.search).get(name); }
export function announced(text) { const node = document.querySelector('#status'); if (node) node.textContent = text; }

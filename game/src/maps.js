/* Scenario data: hand-authored tile masks, deployment points, and small landmarks. */
import { GRID_H, GRID_W, TERRAIN, key } from './config.js';

const SYMBOLS = { '.': 'plain', p: 'path', f: 'forest', h: 'hill', s: 'shrine', w: 'water', c: 'cliff' };

function decode(rows) {
  if (rows.length !== GRID_H || rows.some(row => row.length !== GRID_W)) throw new Error('Invalid map dimensions');
  return rows.map((row, y) => [...row].map((symbol, x) => ({ x, y, type: SYMBOLS[symbol] || 'plain', ...TERRAIN[SYMBOLS[symbol] || 'plain'] })));
}

const SCENARIOS = [
  {
    id: 1,
    name: 'THE CINDER PASS',
    subtitle: 'Lanterns in the fog',
    objective: 'Hold the Cinder Shrine and break the raider vanguard.',
    sky: ['#233a68', '#7f5361', '#e19b69'],
    rows: [
      'ccphhhppffcc',
      'c..p..p..f.c',
      'cfpp..pff..c',
      'w.ff...p..fc',
      'w...spp..f.c',
      'w..f...p..cc',
      'ww.f...p...c',
      'www...pp..cc',
      'wwcc..pp..cc'
    ],
    playerStart: [
      { x: 2, y: 4, role: 'blade', name: 'Iria' },
      { x: 3, y: 5, role: 'archer', name: 'Sol' },
      { x: 1, y: 5, role: 'lancer', name: 'Venn' },
      { x: 3, y: 3, role: 'acolyte', name: 'Mira' },
      { x: 2, y: 3, role: 'warden', name: 'Orin' }
    ],
    enemyStart: [
      { x: 9, y: 1, role: 'spitter', name: 'Ashbelch' },
      { x: 10, y: 2, role: 'skirmisher', name: 'Rift-runner' },
      { x: 8, y: 3, role: 'raider', name: 'Graveljaw' },
      { x: 10, y: 4, role: 'raider', name: 'Mournblade' },
      { x: 8, y: 5, role: 'skirmisher', name: 'Vesper' },
      { x: 9, y: 6, role: 'spitter', name: 'Cinder-spit' },
      { x: 10, y: 7, role: 'raider', name: 'Hollowhand' },
      { x: 8, y: 7, role: 'dread', name: 'Captain Vark' }
    ],
    notes: [
      { x: 1, y: 1, text: 'A weathered watchpost' },
      { x: 4, y: 4, text: 'The Cinder Shrine' },
      { x: 10, y: 0, text: 'Blackglass cliffs' }
    ]
  },
  {
    id: 2,
    name: 'THE HOLLOW CROWN',
    subtitle: 'A second spark',
    objective: 'Reach the crown lantern before the dusk tide closes in.',
    sky: ['#172f55', '#61436e', '#d47d67'],
    rows: [
      'cc..hhppffcc',
      'c..f..p..f.c',
      'c.ffp.ppf..c',
      'w..f...p..fc',
      'w..ppshp..fc',
      'w.f...pp..cc',
      'ww.f..p...cc',
      'www..pp...cc',
      'wwcc..pp..cc'
    ],
    playerStart: [
      { x: 2, y: 4, role: 'blade', name: 'Iria' },
      { x: 3, y: 5, role: 'archer', name: 'Sol' },
      { x: 1, y: 5, role: 'lancer', name: 'Venn' },
      { x: 3, y: 3, role: 'acolyte', name: 'Mira' },
      { x: 2, y: 3, role: 'warden', name: 'Orin' }
    ],
    enemyStart: [
      { x: 9, y: 1, role: 'spitter', name: 'Ashbelch' },
      { x: 10, y: 2, role: 'skirmisher', name: 'Rift-runner' },
      { x: 8, y: 3, role: 'raider', name: 'Graveljaw' },
      { x: 10, y: 4, role: 'raider', name: 'Mournblade' },
      { x: 8, y: 5, role: 'skirmisher', name: 'Vesper' },
      { x: 9, y: 6, role: 'spitter', name: 'Cinder-spit' },
      { x: 10, y: 7, role: 'raider', name: 'Hollowhand' },
      { x: 8, y: 7, role: 'dread', name: 'Captain Vark' },
      { x: 6, y: 1, role: 'raider', name: 'Late ember' }
    ],
    notes: [
      { x: 4, y: 4, text: 'The Hollow Crown' },
      { x: 8, y: 0, text: 'Pines whisper above the pass' },
      { x: 1, y: 7, text: 'Flooded switchback' }
    ]
  }
];

export function getScenario(id = 1) {
  return SCENARIOS.find(scenario => scenario.id === id) || SCENARIOS[0];
}

export function createMap(scenarioId = 1) {
  const scenario = getScenario(scenarioId);
  const tiles = decode(scenario.rows);
  const byKey = new Map(tiles.flat().map(tile => [key(tile.x, tile.y), tile]));
  return { ...scenario, tiles, byKey, width: GRID_W, height: GRID_H };
}

export function tileAt(map, x, y) { return map.byKey.get(key(x, y)); }
export function isPassable(map, x, y) { const tile = tileAt(map, x, y); return Boolean(tile && tile.cost < 90); }
export function neighbors(map, point) {
  const candidates = [
    { x: point.x + 1, y: point.y }, { x: point.x - 1, y: point.y },
    { x: point.x, y: point.y + 1 }, { x: point.x, y: point.y - 1 }
  ];
  return candidates.filter(candidate => isPassable(map, candidate.x, candidate.y));
}

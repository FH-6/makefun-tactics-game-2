/* Canvas UI: title screen, top status strip, unit cards, forecast, log, controls, and result overlays. */
import { COLORS, DIFFICULTIES, ROLE, TERRAIN, clamp } from './config.js';
import { livingTeam, selectedUnit, targetUnit } from './state.js';
import { roleData } from './units.js';
import { forecast } from './combat.js';

export const UI = {
  top: { x: 24, y: 18, w: 1232, h: 82 },
  panel: { x: 772, y: 136, w: 454, h: 628 },
  end: { x: 980, y: 701, w: 246, h: 47 },
  ability: { x: 794, y: 320, w: 414, h: 61 },
  help: { x: 794, y: 701, w: 82, h: 47 },
  mute: { x: 886, y: 701, w: 82, h: 47 }
};

export function roundedRect(ctx, x, y, w, h, radius = 10) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(13,23,46,0.94)', stroke = COLORS.line, radius = 13) {
  roundedRect(ctx, x, y, w, h, radius); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke();
}
function text(ctx, value, x, y, size = 14, color = COLORS.text, weight = 500, align = 'left') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ui-sans-serif, system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(value, x, y);
}
function label(ctx, value, x, y, color = COLORS.muted, size = 10, align = 'left') { text(ctx, value.toUpperCase(), x, y, size, color, 800, align); }
function wrap(ctx, value, x, y, width, lineHeight = 17, maxLines = 3) {
  const words = value.split(' '); let line = ''; let lines = 0;
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (ctx.measureText(next).width > width && line) { text(ctx, line, x, y + lines * lineHeight, 12, COLORS.muted, 500); lines++; line = word; if (lines >= maxLines - 1) break; } else line = next; }
  if (lines < maxLines) text(ctx, line, x, y + lines * lineHeight, 12, COLORS.muted, 500);
}

export function drawTopBar(ctx, state) {
  panel(ctx, UI.top.x, UI.top.y, UI.top.w, UI.top.h, 'rgba(9,16,35,0.82)', 'rgba(144,180,230,0.22)', 16);
  text(ctx, 'EMBERFALL', 44, 48, 24, COLORS.text, 850); text(ctx, 'TACTICS', 44, 75, 16, COLORS.ember, 800);
  ctx.fillStyle = COLORS.ember; ctx.beginPath(); ctx.arc(187, 53, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(187, 53, 3, 0, Math.PI * 2); ctx.fill();
  label(ctx, state.map.name, 226, 43, COLORS.gold, 10); text(ctx, state.map.subtitle, 226, 66, 12, COLORS.muted, 500);
  const players = livingTeam(state, 'player'), enemies = livingTeam(state, 'enemy');
  label(ctx, `ROUND ${state.round}`, 514, 41, COLORS.muted, 10); text(ctx, `${players.length} / 5`, 514, 69, 17, COLORS.teal, 800);
  label(ctx, 'LIGHT', 578, 41, COLORS.muted, 10); drawMiniBar(ctx, 578, 57, 74, 10, players.length / 5, COLORS.teal);
  label(ctx, 'SHADOWS', 678, 41, COLORS.muted, 10); text(ctx, `${enemies.length}`, 678, 69, 17, COLORS.red, 800);
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE' : state.phase === 'enemy' ? 'ENEMY PHASE' : state.phase === 'victory' ? 'PASS SECURED' : state.phase === 'defeat' ? 'LIGHT LOST' : 'CINDER PASS';
  const phaseColor = state.phase === 'player' ? COLORS.teal : state.phase === 'enemy' ? COLORS.red : COLORS.gold;
  roundedRect(ctx, 1053, 34, 176, 36, 18); ctx.fillStyle = `${phaseColor}22`; ctx.fill(); ctx.strokeStyle = `${phaseColor}88`; ctx.stroke();
  ctx.fillStyle = phaseColor; ctx.beginPath(); ctx.arc(1075, 52, 5, 0, Math.PI * 2); ctx.fill(); text(ctx, phaseLabel, 1088, 58, 11, phaseColor, 850);
  drawTurnOrder(ctx, state, 760, 51);
}

function drawMiniBar(ctx, x, y, w, h, ratio, color) {
  roundedRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill(); roundedRect(ctx, x, y, w * clamp(ratio, 0, 1), h, h / 2); ctx.fillStyle = color; ctx.fill();
}
function drawTurnOrder(ctx, state, x, y) {
  const order = [...state.players, ...state.enemies].filter(unit => unit.alive).slice(0, 11);
  label(ctx, 'TURN ORDER', x, y - 19, COLORS.muted, 9);
  order.forEach((unit, index) => { const cx = x + index * 28; const color = unit.team === 'player' ? unit.color : COLORS.red; ctx.globalAlpha = unit.acted && unit.team === 'player' ? 0.35 : 1; ctx.fillStyle = 'rgba(5,11,25,0.9)'; ctx.beginPath(); ctx.arc(cx, y + 2, 11, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); text(ctx, unit.glyph, cx, y + 6, 9, color, 850, 'center'); ctx.globalAlpha = 1; });
}

export function drawPanel(ctx, state) {
  panel(ctx, UI.panel.x, UI.panel.y, UI.panel.w, UI.panel.h, 'rgba(12,23,45,0.95)', 'rgba(142,180,222,0.25)', 16);
  const unit = selectedUnit(state); const target = targetUnit(state);
  label(ctx, 'ACTIVE UNIT', UI.panel.x + 22, UI.panel.y + 27, COLORS.muted, 10);
  if (unit) drawUnitCard(ctx, unit, UI.panel.x + 20, UI.panel.y + 42, UI.panel.w - 40);
  drawAbility(ctx, state, unit);
  if (target) drawTargetCard(ctx, state, target, UI.panel.x + 20, UI.panel.y + 264, UI.panel.w - 40);
  else drawTerrainCard(ctx, state, UI.panel.x + 20, UI.panel.y + 264, UI.panel.w - 40);
  drawBottomControls(ctx, state);
}

function drawUnitCard(ctx, unit, x, y, w) {
  panel(ctx, x, y, w, 116, 'rgba(23,37,69,0.85)', `${unit.color}66`, 12);
  ctx.fillStyle = unit.color; ctx.beginPath(); ctx.arc(x + 36, y + 53, 24, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0b162b'; ctx.beginPath(); ctx.arc(x + 36, y + 53, 18, 0, Math.PI * 2); ctx.fill(); text(ctx, unit.glyph, x + 36, y + 59, 20, unit.color, 850, 'center');
  label(ctx, unit.name, x + 72, y + 27, COLORS.gold, 12); text(ctx, unit.title, x + 72, y + 48, 12, COLORS.muted, 500); text(ctx, unit.subtitle, x + 72, y + 68, 10, COLORS.muted, 500);
  drawMiniBar(ctx, x + 72, y + 80, w - 92, 9, unit.hp / unit.maxHp, unit.hp / unit.maxHp > 0.35 ? COLORS.teal : COLORS.red);
  text(ctx, `${unit.hp} / ${unit.maxHp}`, x + w - 20, y + 99, 11, COLORS.text, 700, 'right');
  const data = roleData(unit); const stats = [`${data.move} MOVE`, `${data.range} RANGE`, `${data.damage} DMG`, `${data.hit}% HIT`]; stats.forEach((stat, index) => text(ctx, stat, x + 14 + index * (w - 28) / 4, y + 108, 9, COLORS.muted, 750));
}

function drawAbility(ctx, state, unit) {
  const box = UI.ability; const ready = unit && unit.cooldown <= 0 && !unit.acted && state.phase === 'player'; const color = unit?.color || COLORS.purple;
  panel(ctx, box.x, box.y, box.w, box.h, ready ? `${color}1c` : 'rgba(16,28,52,0.9)', ready ? `${color}88` : COLORS.line, 11);
  label(ctx, unit ? `ABILITY · ${unit.ability}` : 'ABILITY', box.x + 16, box.y + 21, ready ? color : COLORS.muted, 10); text(ctx, unit ? (unit.cooldown > 0 ? `Recharging · ${unit.cooldown} round${unit.cooldown > 1 ? 's' : ''}` : unit.abilityText) : 'Select a lantern bearer.', box.x + 16, box.y + 43, 11, COLORS.muted, 500);
  if (ready) { roundedRect(ctx, box.x + box.w - 76, box.y + 15, 58, 30, 8); ctx.fillStyle = color; ctx.fill(); text(ctx, 'READY', box.x + box.w - 47, box.y + 35, 10, '#091022', 900, 'center'); }
}

function drawTargetCard(ctx, state, target, x, y, w) {
  panel(ctx, x, y, w, 145, 'rgba(45,24,49,0.8)', 'rgba(232,103,123,0.48)', 11);
  label(ctx, 'HOSTILE SIGNAL', x + 16, y + 22, COLORS.red, 10); text(ctx, target.name, x + 16, y + 45, 16, COLORS.text, 800); text(ctx, target.title, x + 16, y + 64, 11, COLORS.muted, 500);
  drawMiniBar(ctx, x + 16, y + 78, w - 32, 9, target.hp / target.maxHp, COLORS.red); text(ctx, `${target.hp} / ${target.maxHp} HP`, x + w - 16, y + 101, 10, COLORS.muted, 700, 'right');
  const attacker = selectedUnit(state); const data = attacker ? forecast(state, attacker, target) : null;
  if (data) { label(ctx, 'COMBAT FORECAST', x + 16, y + 118, COLORS.gold, 9); text(ctx, `${data.damage} DMG`, x + 16, y + 137, 11, COLORS.text, 800); text(ctx, `${data.chance}% HIT`, x + 101, y + 137, 11, COLORS.teal, 800); text(ctx, `${data.crit}% CRIT`, x + 201, y + 137, 11, COLORS.ember, 800); text(ctx, data.counter ? `COUNTER ${data.counter}` : 'NO COUNTER', x + w - 16, y + 137, 10, data.counter ? COLORS.red : COLORS.green, 800, 'right'); }
}
function drawTerrainCard(ctx, state, x, y, w) {
  const point = state.hover || state.cursor; const tile = point ? state.map.byKey.get(`${point.x},${point.y}`) : null;
  panel(ctx, x, y, w, 114, 'rgba(18,33,55,0.84)', 'rgba(104,180,199,0.3)', 11); label(ctx, 'TERRAIN READOUT', x + 16, y + 22, COLORS.teal, 10); text(ctx, tile ? tile.name : 'No tile selected', x + 16, y + 46, 15, COLORS.text, 800);
  if (tile) { text(ctx, `MOVE COST  ${tile.cost > 10 ? 'IMPASSABLE' : tile.cost}`, x + 16, y + 68, 10, COLORS.muted, 700); text(ctx, `COVER +${tile.defense}  ·  RANGE +${tile.range}`, x + 16, y + 88, 10, COLORS.muted, 700); wrap(ctx, tile.type === 'shrine' ? 'Restore 3 HP here at the start of each round.' : 'Terrain affects approach, cover, and the shape of the fight.', x + 16, y + 104, w - 30, 14, 2); }
}

function drawBottomControls(ctx, state) {
  const endColor = state.phase === 'player' ? COLORS.ember : COLORS.line;
  panel(ctx, UI.help.x, UI.help.y, UI.help.w, UI.help.h, 'rgba(20,33,58,0.92)', COLORS.line, 9); text(ctx, '?  HELP', UI.help.x + UI.help.w / 2, UI.help.y + 29, 10, COLORS.text, 800, 'center');
  panel(ctx, UI.mute.x, UI.mute.y, UI.mute.w, UI.mute.h, 'rgba(20,33,58,0.92)', COLORS.line, 9); text(ctx, state.muted ? '◌  MUTE' : '◉  SOUND', UI.mute.x + UI.mute.w / 2, UI.mute.y + 29, 10, COLORS.text, 800, 'center');
  panel(ctx, UI.end.x, UI.end.y, UI.end.w, UI.end.h, state.phase === 'player' ? 'rgba(255,179,90,0.94)' : 'rgba(33,50,82,0.92)', endColor, 9); text(ctx, state.phase === 'player' ? 'END TURN   [SPACE]' : 'ENEMY MOVES…', UI.end.x + UI.end.w / 2, UI.end.y + 30, 11, state.phase === 'player' ? '#151122' : COLORS.muted, 900, 'center');
  label(ctx, 'CLICK SELECT · CLICK MOVE / ATTACK · RIGHT CLICK CANCEL · TAB CYCLE', 794, 685, COLORS.muted, 8);
}

export function drawLog(ctx, state) {
  const x = 772, y = 550, w = 454, h = 126; panel(ctx, x, y, w, h, 'rgba(8,17,34,0.76)', 'rgba(125,163,203,0.19)', 12); label(ctx, 'FIELD LOG', x + 18, y + 22, COLORS.muted, 10); state.messageLog.slice(0, 5).reverse().forEach((entry, index) => { const color = entry.tone === 'danger' ? COLORS.red : entry.tone === 'good' ? COLORS.green : entry.tone === 'muted' ? '#7888a9' : COLORS.text; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + 19, y + 43 + index * 20, 2, 0, Math.PI * 2); ctx.fill(); text(ctx, entry.message, x + 29, y + 47 + index * 20, 10, color, 500); });
}

export function drawBanner(ctx, state) {
  if (state.bannerClock <= 0 || state.phase === 'title' || state.phase === 'victory' || state.phase === 'defeat') return;
  const alpha = Math.min(1, state.bannerClock * 2, (2.8 - state.banner.time) * 5 + 0.15); ctx.globalAlpha = clamp(alpha, 0, 1); panel(ctx, 372, 111, 536, 55, 'rgba(9,16,34,0.91)', 'rgba(255,206,137,0.36)', 12); label(ctx, state.banner.title, 398, 134, state.phase === 'enemy' ? COLORS.red : COLORS.teal, 10); text(ctx, state.banner.subtitle, 398, 153, 12, COLORS.text, 600); ctx.globalAlpha = 1;
}

export function drawToast(ctx, state) {
  if (state.toast.time <= 0 || !state.toast.text) return;
  const color = state.toast.tone === 'danger' ? COLORS.red : state.toast.tone === 'good' ? COLORS.green : COLORS.gold; panel(ctx, 390, 742, 500, 38, 'rgba(7,13,27,0.9)', `${color}88`, 10); text(ctx, state.toast.text, 640, 767, 11, color, 800, 'center');
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,11,25,0.34)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(255,171,92,0.12)'; ctx.beginPath(); ctx.arc(1004, 194, 184, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EMBERFALL', 78, 216, 70, COLORS.text, 900); text(ctx, 'TACTICS', 82, 274, 41, COLORS.ember, 900); text(ctx, 'A tactical stand beneath a dying sky.', 84, 309, 17, COLORS.muted, 500);
  panel(ctx, 82, 365, 490, 163, 'rgba(11,20,41,0.82)', 'rgba(155,188,225,0.28)', 15); label(ctx, 'THE CINDER PASS', 110, 400, COLORS.gold, 11); wrap(ctx, 'Five lantern-bearers hold a mountain shrine against a disciplined shadow vanguard. Every tile is a choice.', 110, 429, 400, 21, 3); text(ctx, 'A SHORT, ORIGINAL TURN-BASED TACTICS GAME', 110, 501, 10, COLORS.teal, 850);
  const start = { x: 82, y: 570, w: 250, h: 62 }; panel(ctx, start.x, start.y, start.w, start.h, 'rgba(255,179,90,0.96)', COLORS.ember, 13); text(ctx, 'BEGIN THE STAND', start.x + start.w / 2, start.y + 38, 15, '#151122', 900, 'center');
  label(ctx, 'DIFFICULTY', 372, 585, COLORS.muted, 10); Object.keys(DIFFICULTIES).forEach((difficulty, index) => { const x = 372 + index * 94; const active = state.difficulty === difficulty; panel(ctx, x, 598, 82, 36, active ? 'rgba(102,223,205,0.9)' : 'rgba(26,42,73,0.85)', active ? COLORS.teal : COLORS.line, 9); text(ctx, DIFFICULTIES[difficulty].label, x + 41, 621, 9, active ? '#0b1925' : COLORS.text, 850, 'center'); });
  panel(ctx, 82, 654, 126, 36, 'rgba(19,34,60,0.85)', COLORS.line, 9); text(ctx, 'HOW TO PLAY  [H]', 145, 677, 9, COLORS.text, 800, 'center'); text(ctx, `SEED ${state.seedLabel}`, 84, 731, 10, COLORS.muted, 700);
  drawTitleArt(ctx, 835, 430);
}
function drawTitleArt(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(5,10,23,0.76)'; ctx.beginPath(); ctx.moveTo(-270, 150); ctx.lineTo(-188, 50); ctx.lineTo(-120, 102); ctx.lineTo(-30, -10); ctx.lineTo(52, 60); ctx.lineTo(132, -45); ctx.lineTo(260, 150); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2e4a55'; ctx.beginPath(); ctx.moveTo(-260, 145); ctx.lineTo(-155, 70); ctx.lineTo(-93, 108); ctx.lineTo(-10, 17); ctx.lineTo(65, 75); ctx.lineTo(146, -13); ctx.lineTo(257, 145); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#d6885e'; ctx.fillRect(26, 61, 8, 84); ctx.fillStyle = '#ffd17b'; ctx.beginPath(); ctx.arc(30, 52, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff1c2'; ctx.beginPath(); ctx.arc(30, 52, 5, 0, Math.PI * 2); ctx.fill(); for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#6ab8bf' : '#dd7180'; ctx.beginPath(); ctx.arc(-112 + i * 55, 120 - (i % 2) * 10, 7, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,7,17,0.78)'; ctx.fillRect(0, 0, 1280, 800); panel(ctx, 215, 116, 850, 568, 'rgba(11,22,43,0.98)', 'rgba(186,216,255,0.33)', 18); text(ctx, 'FIELD MANUAL', 255, 166, 26, COLORS.text, 900); text(ctx, 'The shrine survives one deliberate decision at a time.', 255, 193, 13, COLORS.muted, 500);
  const sections = [['BATTLEFIELD', 'Blue tiles show movement. Red tiles show targets. Forest hides; ridges extend range; water and cliffs cannot be crossed.'], ['SQUAD', 'Blade duels. Archer pierces. Lancer vaults. Acolyte mends. Warden guards nearby allies.'], ['TURN FLOW', 'Select a unit, move, then attack or use its ability. End Turn sends the raiders forward.'], ['CONTROLS', 'Click / tap · WASD or arrows move the cursor · Enter confirms · Tab cycles · Space ends turn · Esc cancels · M toggles sound · H opens this manual.']];
  sections.forEach((section, index) => { const y = 252 + index * 80; label(ctx, section[0], 255, y, index === 1 ? COLORS.ember : COLORS.teal, 10); wrap(ctx, section[1], 255, y + 26, 720, 18, 3); });
  panel(ctx, 255, 609, 172, 38, 'rgba(102,223,205,0.15)', COLORS.teal, 9); text(ctx, 'CLOSE  [H / ESC]', 341, 633, 10, COLORS.teal, 850, 'center');
}

export function drawResult(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,22,0.78)'; ctx.fillRect(0, 0, 1280, 800); const victory = state.winner === 'victory'; const color = victory ? COLORS.gold : COLORS.red; panel(ctx, 280, 116, 720, 570, 'rgba(10,18,37,0.98)', `${color}88`, 20); label(ctx, victory ? 'THE SHRINE ENDURES' : 'THE PASS IS LOST', 640, 190, color, 12, 'center'); text(ctx, victory ? (state.scenarioId === 1 ? 'A LIGHT IN THE FOG' : 'THE HOLLOW CROWN') : 'THE LAST EMBER', 640, 246, 36, COLORS.text, 900, 'center'); wrap(ctx, victory ? 'The raider line breaks against your formation. Beyond this pass, another lantern waits.' : 'The shadow tide has reached the shrine. Study the field, then stand again.', 390, 294, 500, 19, 3); const stats = [['ROUNDS', state.stats.rounds], ['DAMAGE DEALT', state.stats.damage], ['ENEMIES DEFEATED', state.stats.defeated], ['SQUAD LOST', state.stats.lost]]; stats.forEach((stat, index) => { const x = 390 + (index % 2) * 260; const y = 390 + Math.floor(index / 2) * 85; label(ctx, stat[0], x, y, COLORS.muted, 10); text(ctx, String(stat[1]), x, y + 32, 28, color, 900); }); const action = victory && state.scenarioId === 1 ? 'CONTINUE TO MAP 2' : 'RESTART THE PASS'; panel(ctx, 446, 578, 388, 54, `rgba(${victory ? '255,179,90' : '255,109,119'},0.95)`, color, 12); text(ctx, action, 640, 612, 13, '#151122', 900, 'center');
}

export function getUiAction(state, x, y) {
  if (state.phase === 'title') {
    if (x >= 82 && x <= 332 && y >= 570 && y <= 632) return 'start';
    if (x >= 372 && x < 654 && y >= 590 && y <= 644) return `difficulty:${Object.keys(DIFFICULTIES)[Math.floor((x - 372) / 94)]}`;
    if (x >= 82 && x <= 220 && y >= 650 && y <= 700) return 'help';
    return null;
  }
  if (state.winner) return x >= 446 && x <= 834 && y >= 570 && y <= 650 ? 'result' : null;
  if (state.help) return x >= 220 && x <= 450 && y >= 600 && y <= 680 ? 'close-help' : null;
  if (x >= UI.end.x && x <= UI.end.x + UI.end.w && y >= UI.end.y && y <= UI.end.y + UI.end.h) return 'end-turn';
  if (x >= UI.ability.x && x <= UI.ability.x + UI.ability.w && y >= UI.ability.y && y <= UI.ability.y + UI.ability.h) return 'ability';
  if (x >= UI.help.x && x <= UI.help.x + UI.help.w && y >= UI.help.y && y <= UI.help.y + UI.help.h) return 'help';
  if (x >= UI.mute.x && x <= UI.mute.x + UI.mute.w && y >= UI.mute.y && y <= UI.mute.y + UI.mute.h) return 'mute';
  return null;
}

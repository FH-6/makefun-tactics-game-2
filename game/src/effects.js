/* Lightweight animation/effect queue: movement trails, hits, sparks, embers, and floating combat text. */
import { COLORS, TAU, lerp, ease } from './config.js';

export function addFloat(state, x, y, text, color = COLORS.white, size = 18) {
  state.floating.push({ x, y, text: String(text), color, size, time: 0, max: 1.05 });
}

export function burst(state, x, y, color, count = 10, spread = 0.7) {
  for (let i = 0; i < count; i++) {
    const angle = state.rng() * TAU;
    const speed = (0.35 + state.rng() * 0.8) * spread;
    state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 1.5 + state.rng() * 3, color, time: 0, max: 0.45 + state.rng() * 0.45, gravity: 0.25 });
  }
}

export function addEmber(state, width, height) {
  if (state.particles.length > 130) return;
  state.particles.push({ x: state.rng() * width, y: height + 8, vx: (state.rng() - 0.5) * 0.25, vy: -(0.12 + state.rng() * 0.35), size: 1 + state.rng() * 2.5, color: state.rng() > 0.5 ? '#ffba67' : '#dc6b5c', time: 0, max: 3 + state.rng() * 4, ambient: true });
}

export function addHealSparks(state, x, y) {
  for (let i = 0; i < 12; i++) {
    state.particles.push({ x: x + (state.rng() - 0.5) * 0.45, y: y + (state.rng() - 0.5) * 0.35, vx: (state.rng() - 0.5) * 0.3, vy: -(0.25 + state.rng() * 0.4), size: 2 + state.rng() * 2, color: state.rng() > 0.3 ? '#8df0bd' : '#fff0a8', time: 0, max: 0.8 + state.rng() * 0.4 });
  }
}

export function addMoveTrail(state, path, color = '#7fc6ff') {
  path.forEach((point, index) => {
    state.effects.push({ type: 'trail', x: point.x, y: point.y, time: index * 0.06, max: 0.65, color });
  });
}

export function addImpact(state, x, y, crit = false) {
  state.effects.push({ type: crit ? 'crit' : 'impact', x, y, time: 0, max: crit ? 0.7 : 0.42, radius: 0 });
  burst(state, x, y, crit ? '#ffd477' : '#ff8c6b', crit ? 18 : 10, crit ? 1 : 0.7);
}

export function updateEffects(state, dt) {
  for (const effect of state.effects) effect.time += dt;
  state.effects = state.effects.filter(effect => effect.time < effect.max);
  for (const item of state.floating) { item.time += dt; item.y -= dt * 0.55; }
  state.floating = state.floating.filter(item => item.time < item.max);
  for (const particle of state.particles) {
    particle.time += dt;
    if (!particle.ambient) particle.vy += (particle.gravity || 0) * dt;
    particle.x += particle.vx * dt * 8;
    particle.y += particle.vy * dt * 8;
  }
  state.particles = state.particles.filter(particle => particle.time < particle.max);
  for (const unit of [...state.players, ...state.enemies]) unit.hitFlash = Math.max(0, unit.hitFlash - dt);
  state.shake = Math.max(0, state.shake - dt * 2.5);
  if (state.bannerClock > 0) state.bannerClock -= dt;
  if (state.toast.time > 0) state.toast.time -= dt;
}

export function drawEffect(ctx, effect, camera, project) {
  const point = project(effect.x, effect.y);
  if (effect.type === 'trail') {
    const alpha = Math.max(0, 1 - effect.time / effect.max);
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = effect.color;
    ctx.beginPath(); ctx.arc(point.x, point.y, 5 + effect.time * 8, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (effect.type === 'impact' || effect.type === 'crit') {
    const progress = ease(Math.min(1, effect.time / effect.max));
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = effect.type === 'crit' ? '#ffd477' : '#ff876b';
    ctx.lineWidth = effect.type === 'crit' ? 4 : 3;
    ctx.beginPath(); ctx.arc(point.x, point.y, 8 + progress * (effect.type === 'crit' ? 32 : 20), 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function drawParticles(ctx, state, project) {
  for (const particle of state.particles) {
    const point = project(particle.x, particle.y);
    const alpha = Math.max(0, 1 - particle.time / particle.max);
    ctx.globalAlpha = alpha * (particle.ambient ? 0.7 : 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(point.x, point.y, particle.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

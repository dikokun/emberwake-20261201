// Emberwake — weather: drifting spore-snow by day and the thick dawn fog
// that hides the ground, floods paths and quietly eats the player's hunger
// unless a spore mask is worn. Fog is also the game's soft clock: when the
// fog rolls in, the night is over and the bog has rearranged itself.

import { WORLD_W, WORLD_H, INK } from './config.js';
import { mulberry32, range } from './random.js';
import { phaseName } from './daynight.js';

export function createWeather(seed) {
  const rng = mulberry32(seed * 31337 + 5);
  const motes = [];
  for (let i = 0; i < 110; i += 1) {
    motes.push({
      x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H),
      drift: range(rng, 4, 14), phase: range(rng, 0, Math.PI * 2), size: range(rng, 1, 2.6),
    });
  }
  const bands = [];
  for (let i = 0; i < 9; i += 1) {
    bands.push({
      x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H),
      rx: range(rng, 260, 460), ry: range(rng, 90, 160),
      speed: range(rng, 6, 15),
    });
  }
  return { motes, bands, fogLevel: 0 };
}

/** Fog is thick at dawn, thin at day, and gathers again as dusk deepens. */
export function targetFog(game) {
  const phase = phaseName(game);
  if (phase === 'dawn') return 1;
  if (phase === 'day') return 0.22;
  if (phase === 'dusk') return 0.4;
  return 0.3;
}

export function updateWeather(game, dt) {
  const weather = game.weather;
  const target = targetFog(game);
  weather.fogLevel += (target - weather.fogLevel) * Math.min(1, dt * 0.25);
  for (const band of weather.bands) {
    band.x += band.speed * dt;
    if (band.x - band.rx > WORLD_W) band.x = -band.rx;
  }
  for (const mote of weather.motes) {
    mote.x += mote.drift * dt;
    mote.y += Math.sin(game.time * 0.7 + mote.phase) * 3.5 * dt;
    if (mote.x > WORLD_W + 6) mote.x = -6;
  }
}

/** Is a point breathing fog right now? Drives the hunger drain and the mask. */
export function inFog(game, x, y) {
  if (game.weather.fogLevel < 0.45) return false;
  for (const band of game.weather.bands) {
    const dx = (x - band.x) / band.rx;
    const dy = (y - band.y) / band.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return game.weather.fogLevel > 0.85;
}

export function drawWeather(ctx, game) {
  const { weather } = game;
  // Spore motes: pale dust on the wind, visible in any light.
  ctx.fillStyle = 'rgba(236, 225, 200, 0.5)';
  for (const mote of weather.motes) {
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fog banks: soft bone-white ellipses that swallow the ground detail.
  const alpha = 0.10 + weather.fogLevel * 0.30;
  for (const band of weather.bands) {
    const gradient = ctx.createRadialGradient(band.x, band.y, 10, band.x, band.y, band.rx);
    gradient.addColorStop(0, `rgba(226, 230, 222, ${alpha})`);
    gradient.addColorStop(1, 'rgba(226, 230, 222, 0)');
    ctx.fillStyle = gradient;
    ctx.save();
    ctx.translate(band.x, band.y);
    ctx.scale(1, band.ry / band.rx);
    ctx.translate(-band.x, -band.y);
    ctx.beginPath();
    ctx.arc(band.x, band.y, band.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

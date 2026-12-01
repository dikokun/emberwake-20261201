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
  return { motes, bands, fogLevel: 0, squall: 0, squallTarget: 0, squallTimer: 40, drops: [] };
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
  // Squalls: rain that rolls in on its own clock, likelier on the third
  // night, and while it lasts the bog is colder and every light smaller.
  weather.squallTimer -= dt;
  if (weather.squallTimer <= 0) {
    const chance = game.nights >= 2 ? 0.65 : 0.3;
    weather.squallTarget = game.rng() < chance ? 0.6 + game.rng() * 0.4 : 0;
    weather.squallTimer = weather.squallTarget > 0 ? 26 + game.rng() * 20 : 30 + game.rng() * 35;
    if (weather.squallTarget > 0 && weather.squall < 0.2 && game.screen === 'play') {
      game.floaters.push({ x: game.player.x, y: game.player.y - 58, text: 'A squall rolls in off the water', t: 0, colour: '#9fc6e8' });
    }
  }
  weather.squall += (weather.squallTarget - weather.squall) * Math.min(1, dt * 0.3);
  if (weather.squall > 0.25 && weather.drops.length < 130) {
    for (let i = 0; i < 3; i += 1) {
      weather.drops.push({
        x: game.cam.x + game.rng() * 1320, y: game.cam.y - 12,
        vx: -130 - game.rng() * 60, vy: 640 + game.rng() * 160, len: 13 + game.rng() * 9,
      });
    }
  }
  for (let i = weather.drops.length - 1; i >= 0; i -= 1) {
    const drop = weather.drops[i];
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    if (drop.y > game.cam.y + 740) weather.drops.splice(i, 1);
  }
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
  // Squall rain: slanted streaks wherever the storm has reached.
  if (weather.squall > 0.25 && weather.drops.length > 0) {
    ctx.strokeStyle = `rgba(180, 205, 235, ${0.16 + weather.squall * 0.3})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const drop of weather.drops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + drop.len * 0.22, drop.y + drop.len);
    }
    ctx.stroke();
  }
}

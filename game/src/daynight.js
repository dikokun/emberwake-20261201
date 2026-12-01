// Emberwake — the day-night cycle and the darkness itself. The bog's whole
// rhythm lives here: daylight is safety, dusk is a warning, night shrinks
// the world to whatever light the player can carry or build.

import { DAY_LENGTH, INK, VIEW_W, VIEW_H } from './config.js';

// Darkness at points through the cycle (fraction -> 0..1), smoothly joined.
const DARK_KEYS = [
  [0.0, 0.0], [0.48, 0.02], [0.57, 0.30], [0.64, 0.75],
  [0.78, 0.92], [0.90, 0.85], [0.96, 0.28], [1.0, 0.0],
];

export function cycleFraction(game) {
  return (game.cycleT % DAY_LENGTH) / DAY_LENGTH;
}

export function phaseName(game) {
  const f = cycleFraction(game);
  if (f < 0.50) return 'day';
  if (f < 0.64) return 'dusk';
  if (f < 0.90) return 'night';
  return 'dawn';
}

export function darkness(game) {
  const f = cycleFraction(game);
  for (let i = 1; i < DARK_KEYS.length; i += 1) {
    const [f1, d1] = DARK_KEYS[i];
    const [f0, d0] = DARK_KEYS[i - 1];
    if (f <= f1) {
      const t = (f - f0) / (f1 - f0);
      return d0 + (d1 - d0) * t;
    }
  }
  return 0;
}

export function isNight(game) {
  return phaseName(game) === 'night';
}

let lightCanvas = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  return lightCanvas;
}

function punchLight(lctx, sx, sy, radius, strength) {
  const gradient = lctx.createRadialGradient(sx, sy, radius * 0.12, sx, sy, radius);
  gradient.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lctx.fillStyle = gradient;
  lctx.beginPath();
  lctx.arc(sx, sy, radius, 0, Math.PI * 2);
  lctx.fill();
}

/**
 * Draw the dark over the world, then cut holes in it where light lives:
 * the player's lantern, built braziers and beacons, and the faint shine of
 * glowcap clusters. Called in screen space, after the world is drawn.
 */
export function drawLighting(ctx, game) {
  const dark = darkness(game);
  const phase = phaseName(game);
  if (phase === 'day') {
    // Daylight gets its own wash, so noon reads as noon even in a bog whose
    // ground colours stay peat and teal: a thin warm light over everything.
    ctx.fillStyle = 'rgba(255, 205, 120, 0.06)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (phase === 'dusk' || phase === 'dawn') {
    ctx.fillStyle = 'rgba(255, 138, 61, 0.07)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (dark <= 0.02) return;

  const canvas = getLightCanvas();
  const lctx = canvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(16, 22, 46, ${dark * 0.88})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);

  lctx.globalCompositeOperation = 'destination-out';
  const toScreenX = (x) => x - game.cam.x;
  const toScreenY = (y) => y - game.cam.y;
  const flicker = 1 + Math.sin(game.time * 9.3) * 0.05 + Math.sin(game.time * 23.7) * 0.03;
  // A squall presses every light down toward the mud.
  const storm = 1 - 0.22 * (game.weather.squall || 0);

  if (game.player.lanternLit && game.inv.gear.lantern) {
    punchLight(lctx, toScreenX(game.player.x), toScreenY(game.player.y), 215 * flicker * storm, 0.96);
  } else {
    // Even lanternless, the player is never fully blind: a body's-width of gloom.
    punchLight(lctx, toScreenX(game.player.x), toScreenY(game.player.y), 74, 0.75);
  }
  for (const placed of game.placed) {
    if (!placed.lit) continue;
    const radius = placed.kind === 'brazier' ? 168 : 118;
    punchLight(lctx, toScreenX(placed.x), toScreenY(placed.y), radius * flicker * storm, 0.95);
  }
  for (const node of game.world.nodes) {
    if (node.kind !== 'glowcap' || node.amount <= 0) continue;
    punchLight(lctx, toScreenX(node.x), toScreenY(node.y), 44, 0.5);
  }
  ctx.drawImage(canvas, 0, 0);

  // Amber warmth pooled inside each light, so lit ground reads warm, not just visible.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (sx, sy, radius, alpha) => {
    const gradient = ctx.createRadialGradient(sx, sy, 4, sx, sy, radius);
    gradient.addColorStop(0, `rgba(255, 179, 64, ${alpha})`);
    gradient.addColorStop(1, 'rgba(255, 179, 64, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  if (game.player.lanternLit && game.inv.gear.lantern) {
    glow(toScreenX(game.player.x), toScreenY(game.player.y), 150, 0.16);
  }
  for (const placed of game.placed) {
    if (placed.lit) glow(toScreenX(placed.x), toScreenY(placed.y), 120, 0.15);
  }
  ctx.restore();

  // Dawn fog hangs over everything, light included: a milk the sun has not
  // yet burned through.
  if (game.weather.fogLevel > 0.5) {
    ctx.fillStyle = `rgba(226, 230, 222, ${(game.weather.fogLevel - 0.5) * 0.24})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

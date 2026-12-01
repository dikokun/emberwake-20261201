// Emberwake — lantern moths. They sleep in the canopy by day and wake at
// dusk toward any light: the lantern is both shield and lure. A moth
// telegraphs before it dives — it brightens and tightens its spiral for a
// full second — and a dive that lands drinks the survivor's warmth.

import { INK, PLAYER } from '../config.js';
import { phaseName } from '../daynight.js';
import { range } from '../random.js';

export function createMoths() {
  return [];
}

function lightTargets(game) {
  const targets = [];
  if (game.inv.gear.lantern && game.player.lanternLit) {
    targets.push({ x: game.player.x, y: game.player.y, player: true });
  }
  for (const placed of game.placed) {
    if (placed.lit) targets.push({ x: placed.x, y: placed.y, player: false });
  }
  return targets;
}

function wantedCount(game) {
  const phase = phaseName(game);
  if (phase === 'dusk') return 4;
  if (phase === 'night') return 7;
  if (phase === 'dawn') return 2;
  return 0;
}

function spawnMoth(game, target) {
  const angle = range(game.rng, 0, Math.PI * 2);
  const radius = range(game.rng, 190, 260);
  return {
    x: target.x + Math.cos(angle) * radius,
    y: target.y + Math.sin(angle) * radius,
    angle, radius: range(game.rng, 84, 128),
    state: 'spiral', t: range(game.rng, 1.5, 5),
    diveX: 0, diveY: 0, hp: 1, flutter: range(game.rng, 0, 9),
  };
}

function spearHit(game, moth) {
  const swing = game.spearSwing;
  if (!swing || swing.t <= 0) return false;
  const dist = Math.hypot(moth.x - swing.x, moth.y - swing.y);
  if (dist > PLAYER.spearRange + 16) return false;
  const angle = Math.atan2(moth.y - swing.y, moth.x - swing.x);
  let diff = Math.abs(angle - swing.face);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff < PLAYER.spearArc;
}

export function updateMoths(game, dt) {
  const targets = lightTargets(game);
  const wanted = targets.length > 0 ? wantedCount(game) : 0;
  const moths = game.moths;

  if (moths.length < wanted) {
    moths.push(spawnMoth(game, targets[Math.floor(game.rng() * targets.length)]));
  }
  for (let i = moths.length - 1; i >= 0; i -= 1) {
    const moth = moths[i];
    moth.flutter += dt * 14;
    if (spearHit(game, moth)) {
      game.particles.push(...burst(moth.x, moth.y, INK.mothGlow));
      game.floaters.push({ x: moth.x, y: moth.y - 26, text: '-1', t: 0, colour: '#ffb0a0' });
      game.floaters.push({ x: moth.x, y: moth.y - 14, text: 'Moth speared', t: 0, colour: INK.mothGlow });
      moths.splice(i, 1);
      continue;
    }
    // Chase the nearest light; with no light lit, drift up and away.
    let target = null;
    let best = Infinity;
    for (const candidate of targets) {
      const dist = Math.hypot(candidate.x - moth.x, candidate.y - moth.y);
      if (dist < best) { best = dist; target = candidate; }
    }
    if (!target) {
      moth.y -= 60 * dt;
      moth.x += Math.sin(moth.flutter * 0.3) * 20 * dt;
      if (best === Infinity && moth.y < game.cam.y - 80) moths.splice(i, 1);
      continue;
    }

    if (moth.state === 'spiral') {
      moth.angle += dt * 1.15;
      const wobble = Math.sin(game.time * 2.1 + moth.flutter) * 9;
      moth.x += (target.x + Math.cos(moth.angle) * (moth.radius + wobble) - moth.x) * Math.min(1, dt * 3.2);
      moth.y += (target.y + Math.sin(moth.angle) * (moth.radius + wobble) * 0.8 - moth.y) * Math.min(1, dt * 3.2);
      moth.t -= dt;
      // Only the player's own light is worth diving at; braziers burn too hot.
      if (moth.t <= 0 && target.player) {
        moth.state = 'telegraph';
        moth.t = 1.0;
      }
    } else if (moth.state === 'telegraph') {
      moth.t -= dt;
      moth.radius = Math.max(44, moth.radius - 60 * dt);
      moth.angle += dt * 2.6;
      moth.x += (target.x + Math.cos(moth.angle) * moth.radius - moth.x) * Math.min(1, dt * 5);
      moth.y += (target.y + Math.sin(moth.angle) * moth.radius * 0.8 - moth.y) * Math.min(1, dt * 5);
      if (moth.t <= 0) {
        moth.state = 'dive';
        moth.diveX = game.player.x;
        moth.diveY = game.player.y;
        moth.t = 0.55;
      }
    } else if (moth.state === 'dive') {
      moth.t -= dt;
      const dx = moth.diveX - moth.x;
      const dy = moth.diveY - moth.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 430;
      moth.x += (dx / dist) * speed * dt;
      moth.y += (dy / dist) * speed * dt;
      if (dist < 22) {
        game.player.warmth = Math.max(0, game.player.warmth - 14);
        game.player.health = Math.max(0, game.player.health - 4);
        game.player.hurtT = 0.5;
        game.floaters.push({ x: game.player.x, y: game.player.y - 44, text: 'A moth drank your warmth', t: 0, colour: INK.mothGlow });
        moth.state = 'flee';
        moth.t = 1.2;
      } else if (moth.t <= 0) {
        moth.state = 'flee';
        moth.t = 1.2;
      }
    } else if (moth.state === 'flee') {
      moth.t -= dt;
      moth.y -= 130 * dt;
      moth.x += Math.cos(moth.angle) * 60 * dt;
      if (moth.t <= 0) {
        moth.state = 'spiral';
        moth.radius = range(game.rng, 84, 128);
        moth.t = range(game.rng, 2, 5.5);
      }
    }
  }
  if (moths.length > wanted + 2) moths.splice(0, moths.length - wanted - 2);
}

function burst(x, y, colour) {
  const parts = [];
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2;
    parts.push({
      x, y, vx: Math.cos(angle) * 60, vy: Math.sin(angle) * 60 - 16,
      t: 0, life: 0.45, colour, size: 2.4,
    });
  }
  return parts;
}

export function drawMoths(ctx, game) {
  for (const moth of game.moths) {
    const { x, y } = moth;
    const telegraphing = moth.state === 'telegraph';
    const glow = telegraphing ? 17 + Math.sin(game.time * 26) * 4 : 10;
    ctx.fillStyle = telegraphing ? 'rgba(207, 232, 255, 0.5)' : 'rgba(207, 232, 255, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, glow, 0, Math.PI * 2);
    ctx.fill();
    // Wings: two pale fans beating around a bone-white body.
    const beat = Math.sin(moth.flutter * 6) * 0.55;
    ctx.fillStyle = '#e9f3ff';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(side * (0.7 + beat * 0.4));
      ctx.beginPath();
      ctx.ellipse(side * 6, -2, 7.5, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = telegraphing ? '#ffffff' : INK.mothGlow;
    ctx.beginPath();
    ctx.ellipse(x, y, 3.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (telegraphing) {
      // The tightening ring: the dive is readable a full second early.
      ctx.strokeStyle = 'rgba(207, 232, 255, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x, y, 15 + moth.t * 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

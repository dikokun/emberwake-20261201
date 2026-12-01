// Emberwake — mirebacks: moss-armoured grazers the size of a cart. By day
// they wander the open flats and guard their ground; at night they hunker
// down and sleep. A charge is always announced — a bellow, a pawed-up
// cloud of peat dust, a lowered head — and the belly is soft only while
// the beast is winded after the charge.

import { INK, PLAYER } from '../config.js';
import { isNight } from '../daynight.js';
import { sfx } from '../audio.js';

const WARN_SECONDS = 1.1;
const CHARGE_SPEED = 335;
const CHARGE_DISTANCE = 300;

export function createMirebacks(game) {
  return game.world.grazeSpots.map((spot, index) => ({
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    face: index * 2.1, state: 'graze', t: 2 + index * 1.7,
    hp: 3, chargeX: 0, chargeY: 0, charged: 0, seed: index * 17.3,
  }));
}

function spearHit(game, beast) {
  const swing = game.spearSwing;
  if (!swing || swing.t <= 0) return false;
  const dist = Math.hypot(beast.x - swing.x, beast.y - swing.y);
  if (dist > PLAYER.spearRange + 34) return false;
  const angle = Math.atan2(beast.y - swing.y, beast.x - swing.x);
  let diff = Math.abs(angle - swing.face);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff < PLAYER.spearArc + 0.25;
}

export function updateMirebacks(game, dt) {
  const player = game.player;
  for (const beast of game.mirebacks) {
    if (beast.state === 'dead') continue;
    beast.t -= dt;
    const distToPlayer = Math.hypot(player.x - beast.x, player.y - beast.y);

    // Spike traps: a heavy body crossing flint shards pays for it.
    beast.trapCd = Math.max(0, (beast.trapCd || 0) - dt);
    if (beast.trapCd <= 0) {
      for (const placed of game.placed) {
        if (placed.kind !== 'spikes' || placed.uses <= 0) continue;
        if (Math.hypot(placed.x - beast.x, placed.y - beast.y) < 36) {
          placed.uses -= 1;
          beast.trapCd = 1;
          beast.hp -= 1;
          game.floaters.push({ x: beast.x, y: beast.y - 72, text: '-1', t: 0, colour: '#ffb0a0' });
          game.floaters.push({ x: placed.x, y: placed.y - 30, text: 'The spikes bite', t: 0, colour: INK.bone });
          game.particles.push(...dust(beast.x, beast.y + 8, '#d95f43'));
          if (beast.hp <= 0) {
            beast.state = 'dead';
            game.inv.pouch.meat += 2;
            game.floaters.push({ x: beast.x, y: beast.y - 56, text: 'Mireback down — +2 Mire Meat (R to eat)', t: 0, colour: '#d97557' });
          }
          break;
        }
      }
      if (beast.state === 'dead') continue;
    }

    if (spearHit(game, beast)) {
      const bellyOpen = beast.state === 'recover';
      const dmg = bellyOpen ? 2 : 1;
      beast.hp -= dmg;
      player.spearCooldown = Math.max(player.spearCooldown, 0.1);
      game.spearSwing.t = 0; // one swing, one beast
      game.particles.push(...dust(beast.x, beast.y - 10, bellyOpen ? '#e8dcc0' : '#8a7a5f'));
      game.floaters.push({ x: beast.x, y: beast.y - 72, text: `-${dmg}`, t: 0, colour: '#ffb0a0' });
      if (beast.hp <= 0) {
        beast.state = 'dead';
        game.inv.pouch.meat += 2;
        game.floaters.push({ x: beast.x, y: beast.y - 56, text: 'Mireback down — +2 Mire Meat (R to eat)', t: 0, colour: '#d97557' });
        continue;
      }
      game.floaters.push({ x: beast.x, y: beast.y - 56, text: bellyOpen ? 'Belly strike!' : 'The spear skitters on moss armour', t: 0, colour: INK.bone });
      if (beast.state === 'graze' || beast.state === 'sleep') {
        beast.state = 'warn';
        beast.t = WARN_SECONDS;
      }
      continue;
    }

    if (beast.state === 'graze') {
      // Amble around home, head down in the reeds.
      if (beast.t <= 0) {
        beast.face = game.rng() * Math.PI * 2;
        beast.t = 2.5 + game.rng() * 3;
      }
      const nx = beast.x + Math.cos(beast.face) * 22 * dt;
      const ny = beast.y + Math.sin(beast.face) * 22 * dt;
      const walled = game.placed.some((p) => p.kind === 'palisade' && Math.hypot(p.x - nx, p.y - ny) < 42);
      if (!walled && Math.hypot(nx - beast.homeX, ny - beast.homeY) < 120) {
        beast.x = nx;
        beast.y = ny;
      } else {
        beast.face += Math.PI;
      }
      if (isNight(game)) beast.state = 'sleep';
      else if (distToPlayer < 96) {
        beast.state = 'warn';
        beast.t = WARN_SECONDS;
      }
    } else if (beast.state === 'sleep') {
      if (!isNight(game)) beast.state = 'graze';
    } else if (beast.state === 'warn') {
      beast.face = Math.atan2(player.y - beast.y, player.x - beast.x);
      if (Math.floor(beast.t * 6) % 2 === 0) {
        game.particles.push(...dust(beast.x + Math.cos(beast.face) * 30, beast.y + 12, '#8a7a5f'));
      }
      if (beast.t <= 0) {
        beast.state = 'charge';
        beast.chargeX = Math.cos(beast.face);
        beast.chargeY = Math.sin(beast.face);
        beast.charged = 0;
      }
    } else if (beast.state === 'charge') {
      const speed = beast.alpha ? 380 : CHARGE_SPEED;
      const nx = beast.x + beast.chargeX * speed * dt;
      const ny = beast.y + beast.chargeY * speed * dt;
      // A palisade stops the charge cold; the beast claws it apart.
      const wall = game.placed.find((p) => p.kind === 'palisade' && Math.hypot(p.x - nx, p.y - ny) < 46);
      if (wall) {
        beast.clawT = (beast.clawT || 0) - dt;
        if (beast.clawT <= 0) {
          beast.clawT = 0.55;
          const claw = beast.alpha ? 30 : 12;
          wall.hp -= claw;
          game.floaters.push({ x: wall.x, y: wall.y - 58, text: `-${claw}`, t: 0, colour: '#ffb0a0' });
          game.particles.push(...dust(wall.x, wall.y - 16, '#a8c686'));
          sfx.hit();
          if (wall.hp <= 0) {
            game.placed.splice(game.placed.indexOf(wall), 1);
            game.floaters.push({ x: wall.x, y: wall.y - 40, text: 'The palisade breaks!', t: 0, colour: INK.blood });
            sfx.crack();
            beast.state = 'recover';
            beast.t = 1.2;
          }
        }
        continue;
      }
      beast.x = nx;
      beast.y = ny;
      beast.charged += speed * dt;
      if (distToPlayer < 34) {
        player.health = Math.max(0, player.health - (beast.alpha ? 24 : 16));
        player.hurtT = 0.6;
        const push = Math.atan2(player.y - beast.y, player.x - beast.x);
        player.x += Math.cos(push) * 30;
        player.y += Math.sin(push) * 30;
        game.floaters.push({ x: player.x, y: player.y - 44, text: 'The mireback caught you', t: 0, colour: INK.blood });
        beast.state = 'recover';
        beast.t = 1.7;
      } else if (beast.charged > CHARGE_DISTANCE) {
        beast.state = 'recover';
        beast.t = 1.7;
      }
    } else if (beast.state === 'recover') {
      if (beast.t <= 0) {
        beast.state = isNight(game) ? 'sleep' : 'graze';
        beast.t = 2;
      }
    }
  }
}

function dust(x, y, colour) {
  const parts = [];
  for (let i = 0; i < 6; i += 1) {
    parts.push({
      x: x + (i - 3) * 5, y, vx: (i - 3) * 14, vy: -18 - i * 3,
      t: 0, life: 0.55, colour, size: 3,
    });
  }
  return parts;
}

export function drawMirebacks(ctx, game) {
  for (const beast of game.mirebacks) {
    const { x, y } = beast;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20, 16, 12, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 20, 44, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    if (beast.state === 'dead') {
      ctx.rotate(0.5);
      ctx.fillStyle = '#7d6a4f';
      ctx.beginPath();
      ctx.ellipse(0, 6, 46, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.ellipse(0, 12, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    const flip = Math.cos(beast.face) < 0 ? -1 : 1;
    const S = beast.alpha ? 1.45 : 1;
    ctx.scale(flip * S, S);
    const charging = beast.state === 'charge';
    const warning = beast.state === 'warn';
    if (charging) ctx.translate(Math.sin(game.time * 40 + beast.seed) * 1.4, 0);
    // Legs.
    ctx.strokeStyle = INK.peatDark;
    ctx.lineWidth = 6;
    for (const lx of [-26, -10, 14, 28]) {
      const lift = charging ? Math.sin(game.time * 18 + lx) * 5 : 0;
      ctx.beginPath();
      ctx.moveTo(lx, 8);
      ctx.lineTo(lx, 22 - Math.max(0, lift));
      ctx.stroke();
    }
    // Body: a low mossy hull with armour plates along the back.
    ctx.fillStyle = '#5c4a33';
    ctx.beginPath();
    ctx.ellipse(0, 0, 47, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f7d4a';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(-30 + i * 19, -13 - Math.sin(i * 1.4) * 3, 12, 8, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // The soft belly, visible when winded.
    if (beast.state === 'recover') {
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.ellipse(2, 12, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Head, lowered when warning or charging.
    const headDrop = warning || charging ? 9 : 0;
    ctx.fillStyle = '#4c3b28';
    ctx.beginPath();
    ctx.ellipse(46, 2 + headDrop, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK.bone;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, -6 + headDrop);
    ctx.quadraticCurveTo(48, -16 + headDrop, 56, -12 + headDrop);
    ctx.moveTo(52, -4 + headDrop);
    ctx.quadraticCurveTo(60, -12 + headDrop, 66, -8 + headDrop);
    ctx.stroke();
    // Eye: shut asleep, wide and pale when warning.
    if (beast.state === 'sleep') {
      ctx.strokeStyle = INK.boneDim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(48, 0);
      ctx.lineTo(54, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = warning ? INK.amber : INK.bone;
      ctx.beginPath();
      ctx.arc(50, -1 + headDrop, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (warning) {
      // The bellow, drawn: a bone-white mark the player cannot miss.
      const bounce = Math.abs(Math.sin(game.time * 7)) * 4;
      ctx.fillStyle = INK.blood;
      ctx.font = 'bold 30px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', x, y - 44 - bounce);
    }
    if (beast.state === 'sleep') {
      ctx.fillStyle = 'rgba(236, 225, 200, 0.75)';
      ctx.font = '15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('z', x + 26 + Math.sin(game.time * 1.4 + beast.seed) * 3, y - 34 - (game.time * 4 % 12));
    }
  }
}

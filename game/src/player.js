// Emberwake — the survivor: movement, the three draining stats, gathering,
// eating, the spear and the lantern. Everything the player can do to the
// bog is decided here; what the bog does back lives in the entity files.

import { PLAYER, DRAIN, WORLD_W, WORLD_H, INK } from './config.js';
import { isDown, wasPressed, input } from './input.js';
import { nearestNode } from './world.js';
import { addItem } from './inventory.js';
import { sfx } from './audio.js';
import { inWarmth } from './crafting.js';
import { isNight } from './daynight.js';
import { inFog } from './weather.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    face: -Math.PI / 2,
    health: 100, hunger: 100, warmth: 100,
    lanternLit: false,
    gatherNode: null, gatherT: 0,
    spearCooldown: 0, thrustT: 0,
    hurtT: 0, stepT: 0,
    dead: false,
  };
}

function collide(game, player, nx, ny) {
  // World edge.
  nx = Math.max(24, Math.min(WORLD_W - 24, nx));
  ny = Math.max(24, Math.min(WORLD_H - 24, ny));
  // Water pools push the survivor back to the bank.
  for (const pool of game.world.pools) {
    const dx = (nx - pool.x) / pool.rx;
    const dy = (ny - pool.y) / pool.ry;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) {
      const d = Math.sqrt(d2) || 0.001;
      nx = pool.x + (dx / d) * pool.rx;
      ny = pool.y + (dy / d) * pool.ry;
    }
  }
  const solids = [...game.world.colliders, ...game.placed.map((p) => ({ x: p.x, y: p.y, r: 20 }))];
  for (const solid of solids) {
    const dx = nx - solid.x;
    const dy = ny - solid.y;
    const dist = Math.hypot(dx, dy);
    const min = solid.r + PLAYER.radius * 0.7;
    if (dist > 0.001 && dist < min) {
      nx = solid.x + (dx / dist) * min;
      ny = solid.y + (dy / dist) * min;
    }
  }
  player.x = nx;
  player.y = ny;
}

export function mouseWorld(game) {
  return { x: input.mouseX + game.cam.x, y: input.mouseY + game.cam.y };
}

function updateStats(game, dt) {
  const player = game.player;
  const inv = game.inv;
  const sprinting = (isDown('ShiftLeft') || isDown('ShiftRight')) && (player.vx !== 0 || player.vy !== 0);

  player.hunger = Math.max(0, player.hunger - (sprinting ? DRAIN.hungerSprint : DRAIN.hunger) * dt);
  if (inFog(game, player.x, player.y) && !inv.gear.mask) {
    player.hunger = Math.max(0, player.hunger - (100 / 200) * dt); // spore fog eats for you
  }

  const warm = inWarmth(game, player.x, player.y);
  const squall = game.weather.squall || 0;
  if (warm) {
    player.warmth = Math.min(100, player.warmth + (100 / 14) * dt);
  } else if (isNight(game)) {
    let drain = DRAIN.warmthNight * (1 + squall * 0.7);
    if (inv.gear.wrap) drain *= 0.5;
    if (player.lanternLit && inv.gear.lantern) drain *= 0.65;
    player.warmth = Math.max(0, player.warmth - drain * dt);
  } else if (squall > 0.3) {
    player.warmth = Math.max(0, player.warmth - DRAIN.warmthFog * squall * dt);
  } else if (inFog(game, player.x, player.y)) {
    player.warmth = Math.max(0, player.warmth - DRAIN.warmthFog * dt);
  } else {
    player.warmth = Math.min(100, player.warmth - DRAIN.warmthDay * dt);
  }

  if (player.hunger <= 0) player.health -= DRAIN.healthWhenStarving * dt;
  if (player.warmth <= 0) player.health -= DRAIN.healthWhenFrozen * dt;
  if (player.hunger > 35 && player.warmth > 25 && player.health > 0) {
    player.health = Math.min(100, player.health + (100 / 150) * dt);
  }
  player.health = Math.max(0, player.health);
  if (player.health <= 0) player.dead = true;
}

function updateGather(game, dt) {
  const player = game.player;
  const node = nearestNode(game, player.x, player.y, PLAYER.gatherRange);
  game.nearNode = node;
  if (node && isDown('KeyE')) {
    if (player.gatherNode !== node) {
      player.gatherNode = node;
      player.gatherT = 0;
    }
    player.gatherT += dt;
    if (player.gatherT >= PLAYER.gatherSeconds) {
      player.gatherT = 0;
      node.amount -= 1;
      addItem(game.inv, node.kind, 1);
      sfx.gather();
      game.floaters.push({
        x: node.x, y: node.y - 34, text: `+1 ${node.kind}`, t: 0, colour: '#ece1c8',
      });
      if (node.amount <= 0) player.gatherNode = null;
    }
  } else {
    player.gatherNode = null;
    player.gatherT = 0;
  }
}

function updateSpear(game, dt) {
  const player = game.player;
  player.spearCooldown = Math.max(0, player.spearCooldown - dt);
  player.thrustT = Math.max(0, player.thrustT - dt);
  if (!input.clicked || !game.inv.gear.spear || game.wheelOpen) return;
  if (player.spearCooldown > 0) return;
  const target = mouseWorld(game);
  player.face = Math.atan2(target.y - player.y, target.x - player.x);
  player.spearCooldown = PLAYER.spearCooldown;
  player.thrustT = 0.16;
  // The thrust lands in an arc ahead of the survivor; the entity files own
  // what a hit means, so here we only mark the swing for them to read.
  game.spearSwing = { x: player.x, y: player.y, face: player.face, t: 0.16 };
  sfx.swing();
}

function updateActions(game) {
  const player = game.player;
  if (wasPressed('KeyF') && game.inv.gear.lantern) {
    player.lanternLit = !player.lanternLit;
    sfx.lantern();
    game.floaters.push({
      x: player.x, y: player.y - 40, t: 0,
      text: player.lanternLit ? 'Lantern lit' : 'Lantern doused — the moths lose the scent',
      colour: INK.bone,
    });
  }
  if (wasPressed('KeyR')) {
    if (game.inv.pouch.meat > 0) {
      game.inv.pouch.meat -= 1;
      player.hunger = Math.min(100, player.hunger + 48);
      sfx.eat();
      game.floaters.push({ x: player.x, y: player.y - 40, text: 'Ate mire meat (+48 hunger)', t: 0, colour: '#d97557' });
    } else if (game.inv.pouch.glowcap > 0) {
      game.inv.pouch.glowcap -= 1;
      player.hunger = Math.min(100, player.hunger + 24);
      sfx.eat();
      game.floaters.push({ x: player.x, y: player.y - 40, text: 'Ate a glowcap (+24 hunger)', t: 0, colour: '#9fe8d8' });
    } else {
      game.floaters.push({ x: player.x, y: player.y - 40, text: 'Nothing to eat in the pouches', t: 0, colour: INK.boneDim });
    }
  }
}

export function updatePlayer(game, dt) {
  const player = game.player;
  let mx = 0;
  let my = 0;
  if (isDown('KeyW') || isDown('ArrowUp')) my -= 1;
  if (isDown('KeyS') || isDown('ArrowDown')) my += 1;
  if (isDown('KeyA') || isDown('ArrowLeft')) mx -= 1;
  if (isDown('KeyD') || isDown('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  const sprinting = isDown('ShiftLeft') || isDown('ShiftRight');
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  player.vx = (mx / len) * (mx !== 0 || my !== 0 ? speed : 0);
  player.vy = (my / len) * (mx !== 0 || my !== 0 ? speed : 0);
  if (mx !== 0 || my !== 0) {
    player.face = Math.atan2(my, mx);
    player.stepT += dt;
  }
  if (input.mouseDown || player.thrustT > 0) {
    const target = mouseWorld(game);
    player.face = Math.atan2(target.y - player.y, target.x - player.x);
  }
  collide(game, player, player.x + player.vx * dt, player.y + player.vy * dt);
  player.hurtT = Math.max(0, player.hurtT - dt);
  updateGather(game, dt);
  updateSpear(game, dt);
  updateActions(game);
  updateStats(game, dt);
}

// ---------- drawing ----------

export function drawPlayer(ctx, game) {
  const player = game.player;
  const inv = game.inv;
  const { x, y } = player;
  const bob = (player.vx !== 0 || player.vy !== 0) ? Math.sin(player.stepT * 11) * 2 : 0;

  ctx.save();
  ctx.translate(x, y + bob * 0.3);
  // Ground shadow.
  ctx.fillStyle = 'rgba(20, 16, 12, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a peat-brown bell with a bone face under the hood.
  ctx.fillStyle = INK.peat;
  ctx.beginPath();
  ctx.moveTo(-11, 14);
  ctx.quadraticCurveTo(-13, -6, -6, -14);
  ctx.quadraticCurveTo(0, -19, 6, -14);
  ctx.quadraticCurveTo(13, -6, 11, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK.peatDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = INK.bone;
  ctx.beginPath();
  ctx.ellipse(0, -10, 5.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Warmth wrap: a teal band across the cloak.
  if (inv.gear.wrap) {
    ctx.strokeStyle = INK.tealPale;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(9, 5);
    ctx.stroke();
  }
  // Spore mask: a pale plate over the lower face.
  if (inv.gear.mask) {
    ctx.fillStyle = '#d8cfb2';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 4.6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spear, angled toward the facing, lunging on a thrust.
  if (inv.gear.spear) {
    const lunge = player.thrustT > 0 ? (player.thrustT / 0.16) * 13 : 0;
    ctx.save();
    ctx.rotate(player.face);
    ctx.translate(10 + lunge, 4);
    ctx.strokeStyle = '#77593a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfd4d8';
    ctx.beginPath();
    ctx.moveTo(26, -4.5);
    ctx.lineTo(38, 0);
    ctx.lineTo(26, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Lantern on its pole, in the off hand.
  if (inv.gear.lantern) {
    const lx = -13;
    const ly = -2 + bob * 0.4;
    ctx.strokeStyle = INK.peatDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(lx, ly - 8);
    ctx.stroke();
    ctx.fillStyle = INK.peatDark;
    ctx.fillRect(lx - 5, ly - 8, 10, 13);
    if (player.lanternLit) {
      ctx.fillStyle = INK.amber;
      ctx.fillRect(lx - 3, ly - 5, 6, 7);
      ctx.fillStyle = 'rgba(255, 179, 64, 0.30)';
      ctx.beginPath();
      ctx.arc(lx, ly - 1, 13 + Math.sin(game.time * 12) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#4c4438';
      ctx.fillRect(lx - 3, ly - 5, 6, 7);
    }
  }
  if (player.hurtT > 0) {
    ctx.fillStyle = `rgba(217, 95, 67, ${player.hurtT * 0.8})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Gathering channel: a bone arc filling over the survivor's head.
  if (player.gatherNode) {
    const progress = player.gatherT / PLAYER.gatherSeconds;
    ctx.strokeStyle = INK.bone;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 30, 9, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
  }
}

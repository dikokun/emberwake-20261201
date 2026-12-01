// Emberwake — the loop: game state, the fixed-step update, the camera and
// the order everything is drawn in. One game object carries the whole bog;
// every other module reads and writes it, and this file is the only place
// that decides what happens next.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH } from './config.js';
import { mulberry32 } from './random.js';
import { createWorld, updateWorld, drawWorld, drawPlaced } from './world.js';
import { createWeather, updateWeather, drawWeather } from './weather.js';
import { createPlayer, updatePlayer, drawPlayer } from './player.js';
import { createInventory, pouchTotal } from './inventory.js';
import { createMoths, updateMoths, drawMoths } from './entities/moths.js';
import { createMirebacks, updateMirebacks, drawMirebacks } from './entities/mireback.js';
import { phaseName, drawLighting } from './daynight.js';
import { tryCraft, placePending, recipeById } from './crafting.js';
import { initAudio, toggleMute, sfx } from './audio.js';
import { drawHUD, drawFloaters, drawWheel, drawTitle, drawOver, drawWon, wheelWedgeAt } from './hud.js';
import { input, wasPressed } from './input.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const game = {
    seed,
    rng: mulberry32(seed * 104729 + 3),
    time: 0,
    cycleT: DAY_LENGTH * 0.05, // first morning, a little after dawn
    world,
    weather: createWeather(seed),
    player: createPlayer(world.camp.x - 46, world.camp.y + 78),
    inv: createInventory(),
    moths: createMoths(),
    mirebacks: [],
    placed: [],
    particles: [],
    floaters: [],
    spearSwing: null,
    pendingPlace: null,
    wheelOpen: false,
    screen: 'title',
    nights: 0,
    alphaSpawned: false,
    banner: null,
    prevPhase: 'day',
    cam: { x: 0, y: 0 },
    nearNode: null,
    nearStump: false,
    objective: '',
    gatheredTotal: 0,
    frozen: false,
  };
  game.mirebacks = createMirebacks(game);
  updateObjective(game);
  updateCamera(game);
  return game;
}

export function resetGame(game) {
  const fresh = createGame(game.seed);
  for (const key of Object.keys(game)) delete game[key];
  Object.assign(game, fresh);
  game.screen = 'play';
}

function updateObjective(game) {
  const phase = phaseName(game);
  const inv = game.inv;
  if (phase === 'night') {
    game.objective = game.placed.some((p) => p.kind === 'brazier')
      ? 'Night — hold the brazier\u2019s circle until dawn'
      : 'Night — stay in the lantern light, spear ready, until dawn';
  } else if (!inv.gear.lantern) {
    game.objective = 'Gather fiber + resin — stitch a lantern before dusk';
  } else if (!inv.gear.spear) {
    game.objective = 'Flint + fiber — bind a spear before the moths wake';
  } else if (phase === 'dusk') {
    game.objective = 'Dusk — the moths are waking. Light the lantern, or douse it and hide';
  } else if (phase === 'dawn') {
    game.objective = 'Dawn fog — glowcaps are blooming. Gather, eat, push farther';
  } else if (!game.placed.some((p) => p.kind === 'brazier')) {
    game.objective = 'Peat + flint — raise a brazier: the only safe ground at night';
  } else if (!inv.gear.mask) {
    game.objective = 'Glowcap + resin — weave a Spore Mask before the fog deepens';
  } else if (!inv.gear.wrap) {
    game.objective = 'Fiber + glowcap — stitch a Warmth Wrap against the deepening cold';
  } else if (game.inv.braziersBuilt < 2) {
    game.objective = 'Raise a second brazier — one circle will not hold the bog';
  } else if (game.inv.palisadesBuilt < 1) {
    game.objective = 'Raise a palisade — a wall the mirebacks must claw through';
  } else if (game.inv.spikesBuilt < 1) {
    game.objective = 'Lay a spike trap — let the mud bite back';
  } else if (game.inv.beaconsBuilt < 1) {
    game.objective = 'Resin + flint — set a Spore Beacon: a signal the fog cannot swallow';
  } else if (game.nights >= 2) {
    game.objective = 'The signal is lit — hold until the third dawn';
  } else {
    game.objective = 'Gather while the light lasts — the bog rearranges itself in the fog';
  }
}

function updateCamera(game) {
  game.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, game.player.x - VIEW_W / 2));
  game.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, game.player.y - VIEW_H / 2));
}

function updateParticles(game, dt) {
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const part = game.particles[i];
    part.t += dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 60 * dt;
    if (part.t > part.life) game.particles.splice(i, 1);
  }
  for (let i = game.floaters.length - 1; i >= 0; i -= 1) {
    const floater = game.floaters[i];
    floater.t += dt;
    if (floater.t > 1.7) game.floaters.splice(i, 1);
  }
}

function handleWheelAndPlacement(game) {
  const stump = game.world.stump;
  game.nearStump = Math.hypot(game.player.x - stump.x, game.player.y - stump.y) < 105;
  if (wasPressed('KeyC')) {
    if (game.wheelOpen) game.wheelOpen = false;
    else if (game.nearStump) game.wheelOpen = true;
    else {
      game.floaters.push({ x: game.player.x, y: game.player.y - 42, text: 'The work stump is back at camp', t: 0, colour: '#b8ab8d' });
    }
  }
  if (wasPressed('Escape')) {
    game.wheelOpen = false;
    game.pendingPlace = null;
  }
  if (game.wheelOpen && input.clicked) {
    const wedge = wheelWedgeAt(input.mouseX, input.mouseY);
    if (wedge >= 0) {
      const recipe = recipeById(['lantern', 'spear', 'mask', 'wrap', 'brazier', 'beacon', 'palisade', 'spikes'][wedge]);
      const before = game.pendingPlace;
      const result = tryCraft(game, recipe);
      if (result.endsWith('crafted')) sfx.craft();
      game.floaters.push({ x: game.player.x, y: game.player.y - 42, text: result, t: 0, colour: '#ece1c8' });
      if (game.pendingPlace !== before) game.wheelOpen = false;
    }
  } else if (game.pendingPlace && input.clicked) {
    const kind = game.pendingPlace;
    placePending(game);
    sfx.place();
    const text = kind === 'brazier' || kind === 'beacon'
      ? 'Set down. It burns on its own from here'
      : 'Set down. The bog will test it soon enough';
    game.floaters.push({ x: game.player.x, y: game.player.y - 42, text, t: 0, colour: '#ffb340' });
  }
}

export function stepGame(game, dt) {
  game.time += dt;
  if (game.screen === 'title') {
    updateWeather(game, dt);
    updateParticles(game, dt);
    if (input.clicked || wasPressed('Enter')) {
      game.screen = 'play';
      initAudio();
      game.banner = { text: 'The sea gave you back. The bog is deciding whether to keep you.', t: 6 };
    }
    return;
  }
  if (game.screen === 'over' || game.screen === 'won') {
    updateParticles(game, dt);
    if (wasPressed('Enter')) resetGame(game);
    return;
  }
  if (game.banner && game.banner.t > 0) game.banner.t -= dt;
  if (game.wheelOpen) {
    handleWheelAndPlacement(game);
    return; // the bog holds its breath while the survivor stitches
  }

  game.cycleT += dt;
  const phase = phaseName(game);
  if (phase !== game.prevPhase) {
    if (phase === 'night' && game.prevPhase === 'dusk') sfx.nightfall();
    if (phase === 'dawn' && game.prevPhase === 'night') {
      game.nights += 1;
      game.floaters.push({ x: game.player.x, y: game.player.y - 52, text: `Dawn — night ${game.nights} survived`, t: 0, colour: '#ffd27a' });
      if (game.nights >= 3 && game.inv.beaconsBuilt >= 1) {
        game.screen = 'won';
        sfx.won();
      } else if (game.nights === 1) {
        sfx.dawn();
        game.banner = { text: 'Night two — the fog returns thicker, and something in it remembers your light.', t: 6 };
      } else if (game.nights === 2) {
        sfx.dawn();
        game.banner = { text: 'Night three — burn a signal the fog cannot swallow. Then hold until dawn.', t: 6 };
      } else {
        sfx.dawn();
      }
    }
    game.prevPhase = phase;
  }

  if (wasPressed('KeyM')) {
    const nowMuted = toggleMute();
    game.floaters.push({ x: game.player.x, y: game.player.y - 42, text: nowMuted ? 'Sound off' : 'Sound on', t: 0, colour: '#b8ab8d' });
  }

  const pouchBefore = pouchTotal(game.inv);
  updatePlayer(game, dt);
  game.gatheredTotal += Math.max(0, pouchTotal(game.inv) - pouchBefore);
  updateWorld(game, dt);
  updateWeather(game, dt);
  updateMoths(game, dt);
  updateMirebacks(game, dt);
  // The third night sends the old bull: bigger than any mireback, faster,
  // and a palisade is only a delay to it, never an answer.
  if (game.nights >= 2 && phase === 'night' && !game.alphaSpawned) {
    game.alphaSpawned = true;
    const spots = game.world.grazeSpots;
    const spot = spots[Math.floor(game.rng() * spots.length)] || { x: 1700, y: 1100 };
    game.mirebacks.push({
      x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
      face: 0, state: 'warn', t: 1.6, hp: 8, chargeX: 0, chargeY: 0,
      charged: 0, seed: 99.7, alpha: true, trapCd: 0, clawT: 0,
    });
    game.banner = { text: 'Night three — something big is moving in the reeds. The old bull has woken.', t: 6 };
    sfx.nightfall();
  }
  if (game.spearSwing) {
    game.spearSwing.t -= dt;
    if (game.spearSwing.t <= 0) game.spearSwing = null;
  }
  handleWheelAndPlacement(game);
  updateParticles(game, dt);
  updateObjective(game);
  updateCamera(game);
  if (game._prevHealth !== undefined && game.player.health < game._prevHealth
    && game.time - (game._lastHurtSfx || -9) > 0.3) {
    sfx.hurt();
    game._lastHurtSfx = game.time;
  }
  game._prevHealth = game.player.health;
  if (game.player.dead && game.screen !== 'over') {
    game.screen = 'over';
    sfx.over();
  }
}

function drawParticles(ctx, game) {
  for (const part of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - part.t / part.life);
    ctx.fillStyle = part.colour;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-game.cam.x, -game.cam.y);
  drawWorld(ctx, game);
  drawPlaced(ctx, game);
  drawWeather(ctx, game);
  drawMirebacks(ctx, game);
  if (game.screen !== 'title') drawPlayer(ctx, game);
  drawMoths(ctx, game);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  ctx.restore();
  drawLighting(ctx, game);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawHUD(ctx, game);
  if (game.wheelOpen) drawWheel(ctx, game);
  if (game.screen === 'over') drawOver(ctx, game);
  if (game.screen === 'won') drawWon(ctx, game);
}

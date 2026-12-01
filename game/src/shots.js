// Emberwake — the four staged screenshot scenes behind ?shot=cover|craft|
// night|dawn. Each one deals a real game state onto the table — real
// pouches, real moths, the real clock — and plays the true rules forward
// for a moment, so the frame is a moment of the game, not a painting of one.

import { DAY_LENGTH, VIEW_W, VIEW_H } from './config.js';
import { stepGame } from './loop.js';
import { input } from './input.js';

function setCycle(game, fraction) {
  game.cycleT = DAY_LENGTH * fraction;
  game.prevPhase = fraction < 0.50 ? 'day' : fraction < 0.64 ? 'dusk' : fraction < 0.90 ? 'night' : 'dawn';
}

function moth(x, y, state, t) {
  return { x, y, angle: 0.6, radius: 96, state, t, diveX: 0, diveY: 0, hp: 1, flutter: x * 0.01 };
}

function runSteps(game, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) stepGame(game, 1 / 60);
}

function stageCover(game) {
  setCycle(game, 0.52); // dusk, the light going teal to indigo
  const { player } = game;
  player.x = game.world.camp.x + 300;
  player.y = game.world.camp.y - 170;
  player.face = 0.5;
  player.health = 82;
  player.hunger = 64;
  player.warmth = 71;
  player.lanternLit = true;
  game.inv.gear.lantern = true;
  game.inv.gear.spear = true;
  game.inv.pouch = { fiber: 3, resin: 2, flint: 1, peat: 2, glowcap: 1, meat: 0 };
  game.placed.push({ kind: 'brazier', x: player.x - 165, y: player.y + 46, lit: true, born: 0 });
  game.inv.braziersBuilt = 1;
  game.placed.push({ kind: 'palisade', x: player.x - 96, y: player.y + 128, lit: false, born: 0, hp: 60, maxHp: 60 });
  game.placed.push({ kind: 'spikes', x: player.x + 118, y: player.y + 118, lit: false, born: 0, uses: 3 });
  game.inv.palisadesBuilt = 1;
  game.inv.spikesBuilt = 1;
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    const m = moth(player.x + Math.cos(angle) * 105, player.y + Math.sin(angle) * 82, 'spiral', 3 + i);
    m.angle = angle;
    game.moths.push(m);
  }
}

function stageCraft(game) {
  setCycle(game, 0.40); // late day, an hour of light left
  const stump = game.world.stump;
  const { player } = game;
  player.x = stump.x + 34;
  player.y = stump.y + 30;
  player.face = -2.2;
  player.health = 94;
  player.hunger = 78;
  player.warmth = 88;
  game.inv.gear.spear = true;
  game.inv.pouch = { fiber: 4, resin: 3, flint: 2, peat: 1, glowcap: 2, meat: 0 };
  const beast = game.mirebacks[1] ?? game.mirebacks[0];
  beast.x = stump.x + 330;
  beast.y = stump.y - 30;
  beast.state = 'graze';
  beast.face = Math.PI;
  game.wheelOpen = true;
  input.mouseX = VIEW_W / 2 + 128;
  input.mouseY = VIEW_H / 2 - 66;
}

function stageNight(game) {
  setCycle(game, 0.70); // deep night
  const camp = game.world.camp;
  const { player } = game;
  const brazier = { kind: 'brazier', x: camp.x + 74, y: camp.y + 30, lit: true, born: 0 };
  game.placed.push(brazier);
  game.inv.braziersBuilt = 1;
  player.x = brazier.x - 44;
  player.y = brazier.y + 38;
  player.face = -0.6;
  player.health = 34;
  player.hunger = 41;
  player.warmth = 23;
  player.lanternLit = true;
  game.inv.gear = { lantern: true, spear: true, mask: false, wrap: true };
  game.inv.pouch = { fiber: 1, resin: 1, flint: 0, peat: 1, glowcap: 2, meat: 1 };
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.9;
    const m = moth(player.x + Math.cos(angle) * 112, player.y + Math.sin(angle) * 88, 'spiral', 4 + i);
    m.angle = angle;
    game.moths.push(m);
  }
  const telegraph = moth(player.x + 58, player.y - 46, 'telegraph', 0.7);
  telegraph.radius = 58;
  game.moths.push(telegraph);
  const diver = moth(player.x - 130, player.y - 96, 'dive', 0.5);
  diver.diveX = player.x;
  diver.diveY = player.y;
  game.moths.push(diver);
  // The storm night: a squall pressing the light down, a clawed palisade
  // between the camp and the old bull working up its warning in the dark.
  game.weather.squall = 0.85;
  game.weather.squallTarget = 0.85;
  game.weather.squallTimer = 999;
  game.placed.push({ kind: 'palisade', x: brazier.x + 168, y: brazier.y - 6, lit: false, born: 0, hp: 36, maxHp: 60 });
  game.inv.palisadesBuilt = 1;
  const bull = game.mirebacks[2] ?? game.mirebacks[0];
  bull.alpha = true;
  bull.hp = 8;
  bull.x = brazier.x + 300;
  bull.y = brazier.y - 66;
  bull.homeX = bull.x;
  bull.homeY = bull.y;
  bull.state = 'warn';
  bull.t = 1.5;
}

function stageDawn(game) {
  setCycle(game, 0.93); // dawn, fog at its thickest
  const nest = game.world.nest;
  let cluster = null;
  let best = Infinity;
  for (const node of game.world.nodes) {
    if (node.kind !== 'glowcap') continue;
    const dist = Math.hypot(node.x - nest.x, node.y - nest.y);
    if (dist < best) { best = dist; cluster = node; }
  }
  const { player } = game;
  player.x = cluster.x + 30;
  player.y = cluster.y + 24;
  player.face = Math.atan2(cluster.y - player.y, cluster.x - player.x);
  player.health = 88;
  player.hunger = 57;
  player.warmth = 66;
  player.gatherNode = cluster;
  player.gatherT = 0.38;
  game.inv.gear = { lantern: true, spear: true, mask: true, wrap: false };
  game.inv.pouch = { fiber: 5, resin: 3, flint: 2, peat: 3, glowcap: 4, meat: 2 };
  game.nights = 1;
  game.weather.fogLevel = 0.95;
  game._shotCluster = cluster;
  const beast = game.mirebacks[0];
  beast.x = nest.x + 120;
  beast.y = nest.y + 66;
  beast.state = 'graze';
}

/** Poses that live simulation would wander out of, re-dealt after the steps. */
function postPose(name, game) {
  const { player } = game;
  if (name === 'night') {
    game.floaters.length = 0;
    player.health = 33;
    player.warmth = 24;
    game.moths = game.moths.filter((m) => m.state === 'spiral');
    const telegraph = moth(player.x + 58, player.y - 46, 'telegraph', 0.55);
    telegraph.radius = 58;
    game.moths.push(telegraph);
    const diver = moth(player.x - 118, player.y - 84, 'dive', 0.4);
    diver.diveX = player.x;
    diver.diveY = player.y;
    game.moths.push(diver);
  } else if (name === 'dawn' && game._shotCluster) {
    player.gatherNode = game._shotCluster;
    player.gatherT = 0.38;
    player.face = Math.atan2(game._shotCluster.y - player.y, game._shotCluster.x - player.x);
  }
}

export function stageShot(name, game) {
  game.screen = 'play';
  if (name === 'craft') stageCraft(game);
  else if (name === 'night') stageNight(game);
  else if (name === 'dawn') stageDawn(game);
  else stageCover(game);
  runSteps(game, 1.1);
  postPose(name, game);
  // The staged instant, held: later frames redraw this same moment.
  game.frozen = true;
}

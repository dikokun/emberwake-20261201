// Emberwake — bootstrap: the canvas, the clock and the query string.
// ?seed=<n> grows a different bog; ?shot=cover|craft|night|dawn stages the
// screenshot scenes. Everything else is the game itself, stepped at a fixed
// 60 Hz so it plays the same on any machine.

import { VIEW_W, VIEW_H } from './config.js';
import { bindInput, endFrame, consumeOneShots } from './input.js';
import { createGame, stepGame, drawGame } from './loop.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
bindInput(canvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const game = createGame(seed);

const status = document.getElementById('status');
if (status) status.textContent = 'Emberwake: survive the spore-dusk. Gather by day, hold the light by night.';

const shot = params.get('shot');
if (shot) {
  stageShot(shot, game);
  window.__emberReady = true;
}
// A handle for the maker's own smoke tests; the game itself never reads it.
window.__emberGame = game;

const STEP = 1 / 60;
let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed;
  let steps = 0;
  while (accumulator >= STEP && steps < 4) {
    if (!game.frozen) stepGame(game, STEP);
    consumeOneShots();
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 4) accumulator = 0;
  drawGame(ctx, game);
  endFrame();
}
requestAnimationFrame(frame);

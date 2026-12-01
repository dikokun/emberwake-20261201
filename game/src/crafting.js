// Emberwake — recipes and the work stump. Gathering only matters because it
// feeds this list: every recipe answers a named danger, and every answer
// spends a resource the next danger also wants. Braziers and beacons are
// crafted at the stump, then placed where the player stands.

import { canAfford, spend } from './inventory.js';

export const RECIPES = [
  {
    id: 'lantern', kind: 'gear', name: 'Resin Lantern',
    cost: { fiber: 2, resin: 1 },
    answers: 'Light to see by — and a lure the moths cannot resist.',
  },
  {
    id: 'spear', kind: 'gear', name: 'Flint Spear',
    cost: { flint: 1, fiber: 1 },
    answers: 'Spears a diving moth; opens a mireback\u2019s soft belly.',
  },
  {
    id: 'mask', kind: 'gear', name: 'Spore Mask',
    cost: { glowcap: 1, resin: 1 },
    answers: 'Breathes through spore fog without feeding it your hunger.',
  },
  {
    id: 'wrap', kind: 'gear', name: 'Warmth Wrap',
    cost: { fiber: 2, glowcap: 1 },
    answers: 'Slows the night cold to half its bite.',
  },
  {
    id: 'brazier', kind: 'placed', name: 'Brazier',
    cost: { peat: 2, flint: 1 },
    answers: 'A permanent circle of heat and light. The only safe night ground.',
  },
  {
    id: 'beacon', kind: 'placed', name: 'Spore Beacon',
    cost: { resin: 1, flint: 1 },
    answers: 'Burns bright through fog and pulls moths off your back.',
  },
  {
    id: 'palisade', kind: 'placed', name: 'Palisade',
    cost: { fiber: 3, peat: 1 },
    answers: 'A wall of reed stakes. Mirebacks cannot charge through it — they claw it apart instead.',
  },
  {
    id: 'spikes', kind: 'placed', name: 'Spike Trap',
    cost: { flint: 2, fiber: 1 },
    answers: 'Flint shards in the mud. Anything heavy that crosses bleeds for it, three times over.',
  },
];

export function recipeById(id) {
  return RECIPES.find((recipe) => recipe.id === id);
}

/**
 * Craft at the stump. Gear goes to the inventory; a placed recipe is only
 * paid for here and becomes real when the player sets it down (loop calls
 * placePending). Returns a short result line for the HUD floater.
 */
export function tryCraft(game, recipe) {
  const inv = game.inv;
  if (recipe.kind === 'gear' && inv.gear[recipe.id]) return 'Already carried';
  if (!canAfford(inv, recipe.cost)) return 'Not enough in the pouches';
  spend(inv, recipe.cost);
  if (recipe.kind === 'gear') {
    inv.gear[recipe.id] = true;
    if (recipe.id === 'lantern') game.player.lanternLit = true;
    return `${recipe.name} crafted`;
  }
  game.pendingPlace = recipe.id;
  return `${recipe.name} ready — click to set it down`;
}

/** Set down a paid-for build at the player's feet. */
export function placePending(game) {
  const kind = game.pendingPlace;
  if (!kind) return;
  const { x, y } = game.player;
  const placed = { kind, x, y, lit: kind === 'brazier' || kind === 'beacon', born: game.time };
  if (kind === 'palisade') { placed.hp = 60; placed.maxHp = 60; }
  if (kind === 'spikes') { placed.uses = 3; }
  game.placed.push(placed);
  if (kind === 'brazier') game.inv.braziersBuilt += 1;
  if (kind === 'beacon') game.inv.beaconsBuilt += 1;
  if (kind === 'palisade') game.inv.palisadesBuilt += 1;
  if (kind === 'spikes') game.inv.spikesBuilt += 1;
  game.pendingPlace = null;
}

/** Is the player standing inside any lit brazier's heat circle? */
export function inWarmth(game, x, y) {
  return game.placed.some(
    (placed) => placed.kind === 'brazier' && placed.lit
      && Math.hypot(placed.x - x, placed.y - y) < 120,
  );
}

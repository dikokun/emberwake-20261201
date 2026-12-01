// Emberwake — item definitions and the pouch inventory. Raw goods are counted
// in pouches; crafted gear is owned or not. Every recipe and HUD icon reads
// these definitions, so an item exists in exactly one place.

export const ITEMS = {
  fiber: { name: 'Reed Fiber', glyph: 'fiber', colour: '#a8c686' },
  resin: { name: 'Bog Resin', glyph: 'resin', colour: '#e08a3c' },
  flint: { name: 'Flint Shard', glyph: 'flint', colour: '#cfd4d8' },
  peat: { name: 'Peat Brick', glyph: 'peat', colour: '#6d5138' },
  glowcap: { name: 'Glowcap', glyph: 'glowcap', colour: '#9fe8d8' },
  meat: { name: 'Mire Meat', glyph: 'meat', colour: '#d97557' },
};

export const RAW_ITEMS = Object.keys(ITEMS);

export const GEAR = {
  lantern: { name: 'Resin Lantern' },
  spear: { name: 'Flint Spear' },
  mask: { name: 'Spore Mask' },
  wrap: { name: 'Warmth Wrap' },
};

export function createInventory() {
  return {
    pouch: { fiber: 0, resin: 0, flint: 0, peat: 0, glowcap: 0, meat: 0 },
    gear: { lantern: false, spear: false, mask: false, wrap: false },
    braziersBuilt: 0,
    beaconsBuilt: 0,
    palisadesBuilt: 0,
    spikesBuilt: 0,
  };
}

export function addItem(inv, item, count) {
  inv.pouch[item] += count;
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, count]) => inv.pouch[item] >= count);
}

export function spend(inv, cost) {
  for (const [item, count] of Object.entries(cost)) inv.pouch[item] -= count;
}

export function pouchTotal(inv) {
  return RAW_ITEMS.reduce((sum, item) => sum + inv.pouch[item], 0);
}

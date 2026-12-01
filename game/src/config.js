// Emberwake — shared constants: canvas, world, palette, timing.
// Every other module reads its numbers from here so the game tunes in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 3400;
export const WORLD_H = 2200;

// One full day in seconds, split into phases by fraction of the cycle.
// Tuned up from 240 after the playtest: a first-time player needs one more
// gather trip before the first dusk, or the lantern never gets built.
export const DAY_LENGTH = 270;
export const PHASES = [
  { name: 'day', until: 0.42 },
  { name: 'dusk', until: 0.58 },
  { name: 'night', until: 0.88 },
  { name: 'dawn', until: 1.0 },
];

// The ink palette: three ground colours, one amber reserved for light itself.
export const INK = {
  peat: '#3a2c20',
  peatDark: '#2a1f16',
  peatPanel: 'rgba(46, 34, 24, 0.88)',
  teal: '#25655a',
  tealDeep: '#173f3a',
  tealPale: '#7fb5a6',
  bone: '#ece1c8',
  boneDim: '#b8ab8d',
  amber: '#ffb340',
  amberHot: '#ffd27a',
  blood: '#d95f43',
  mothGlow: '#cfe8ff',
  night: '#131a33',
};

// Player tuning.
export const PLAYER = {
  radius: 16,
  speed: 175,
  sprintSpeed: 255,
  gatherRange: 62,
  gatherSeconds: 0.65,
  spearRange: 74,
  spearArc: 1.15,
  spearCooldown: 0.42,
};

// Stat drains, per second.
export const DRAIN = {
  hunger: 100 / 300, // empty in five minutes if never fed
  hungerSprint: 100 / 170,
  warmthNight: 100 / 95,
  warmthFog: 100 / 240,
  warmthDay: -100 / 60, // daylight restores warmth
  healthWhenStarving: 100 / 90,
  healthWhenFrozen: 100 / 75,
};

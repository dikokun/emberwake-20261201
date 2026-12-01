// Emberwake — the reed bog itself: terrain, water, gathering nodes and the
// camp. The world is grown from one seed, so the bog is the same on every
// visit and in every screenshot. Nodes carry a yield and regrow slowly;
// what is gathered here feeds the recipes in crafting.js.

import { WORLD_W, WORLD_H, INK } from './config.js';
import { mulberry32, range, chance } from './random.js';

export const NODE_YIELD = {
  fiber: 2, resin: 2, flint: 2, peat: 2, glowcap: 2,
};

function scatter(rng, count, margin, keepOut) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, margin, WORLD_W - margin);
    const y = range(rng, margin, WORLD_H - margin);
    if (keepOut.some((spot) => Math.hypot(spot.x - x, spot.y - y) < spot.r)) continue;
    if (points.some((point) => Math.hypot(point.x - x, point.y - y) < 130)) continue;
    points.push({ x, y });
  }
  return points;
}

export function createWorld(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const camp = { x: WORLD_W / 2, y: WORLD_H / 2 + 60 };
  const keepOut = [{ ...camp, r: 190 }];

  const pools = [];
  for (let i = 0; i < 7; i += 1) {
    // A pool's edge must stay clear of the camp's whole working disc and of
    // the nest: water that cuts the starter ground in half teaches drowning,
    // not gathering. Distance is measured against the pool's own radius.
    let placedPool = null;
    for (let tries = 0; tries < 60 && !placedPool; tries += 1) {
      const rx = range(rng, 130, 230);
      const ry = range(rng, 70, 120);
      const x = range(rng, 260, WORLD_W - 260);
      const y = range(rng, 260, WORLD_H - 260);
      if (Math.hypot(x - camp.x, y - camp.y) < rx + 205) continue;
      if (Math.hypot(x - 430, y - 380) < rx + 90) continue;
      if (pools.some((pool) => Math.hypot(pool.x - x, pool.y - y) < (pool.rx + rx) * 0.7)) continue;
      placedPool = { x, y, rx, ry };
    }
    if (!placedPool) continue;
    pools.push(placedPool);
    keepOut.push({ x: placedPool.x, y: placedPool.y, r: 210 });
  }

  const nodes = [];
  const addNodes = (kind, count, nearPools) => {
    const spots = nearPools
      ? pools.flatMap((pool) => {
          const angle = rng() * Math.PI * 2;
          return [{ x: pool.x + Math.cos(angle) * (pool.rx + 46), y: pool.y + Math.sin(angle) * (pool.ry + 40) }];
        }).slice(0, count)
      : scatter(rng, count, 150, keepOut);
    for (const spot of spots) {
      nodes.push({ kind, x: spot.x, y: spot.y, amount: NODE_YIELD[kind], regrow: 0, sway: rng() * Math.PI * 2 });
    }
  };
  addNodes('fiber', 9, true); // reeds crowd the pool edges
  addNodes('resin', 8, false); // leaking trunks
  addNodes('flint', 7, false); // shard rocks
  addNodes('peat', 6, false); // cut mounds
  addNodes('glowcap', 7, false); // shaded clusters

  // A starter reed clump and one trunk close to camp, so the first minute teaches gathering.
  nodes.push({ kind: 'fiber', x: camp.x - 120, y: camp.y + 90, amount: 2, regrow: 0, sway: 1 });
  nodes.push({ kind: 'resin', x: camp.x + 170, y: camp.y - 80, amount: 2, regrow: 0, sway: 2 });

  const nest = { x: 430, y: 380 };
  const grazeSpots = [
    { x: 760, y: 620 }, { x: 2620, y: 540 }, { x: 2380, y: 1680 },
  ];

  const decor = [];
  for (let i = 0; i < 700; i += 1) {
    decor.push({
      x: range(rng, 20, WORLD_W - 20), y: range(rng, 20, WORLD_H - 20),
      h: range(rng, 7, 17), lean: range(rng, -3, 3), tone: rng(),
    });
  }

  const colliders = [
    { x: camp.x, y: camp.y, r: 26 }, // the work stump
    { x: nest.x, y: nest.y, r: 54 },
    ...nodes.filter((node) => node.kind === 'resin').map((node) => ({ x: node.x, y: node.y, r: 17 })),
    ...nodes.filter((node) => node.kind === 'flint').map((node) => ({ x: node.x, y: node.y, r: 20 })),
  ];

  return {
    camp, pools, nodes, nest, grazeSpots, decor, colliders,
    stump: { x: camp.x, y: camp.y },
  };
}

export function updateWorld(game, dt) {
  for (const node of game.world.nodes) {
    if (node.amount < NODE_YIELD[node.kind]) {
      node.regrow += dt;
      if (node.regrow > 45) {
        node.amount += 1;
        node.regrow = 0;
      }
    }
  }
}

export function nearestNode(game, x, y, rangePx) {
  let best = null;
  let bestDist = rangePx;
  for (const node of game.world.nodes) {
    if (node.amount <= 0) continue;
    const dist = Math.hypot(node.x - x, node.y - y);
    if (dist < bestDist) {
      best = node;
      bestDist = dist;
    }
  }
  return best;
}

// ---------- drawing (world space; the loop has already moved the camera) ----------

function drawPools(ctx, world) {
  for (const pool of world.pools) {
    ctx.fillStyle = INK.tealDeep;
    ctx.beginPath();
    ctx.ellipse(pool.x, pool.y, pool.rx, pool.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 225, 200, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(127, 181, 166, 0.20)';
    ctx.beginPath();
    ctx.ellipse(pool.x - pool.rx * 0.25, pool.y - pool.ry * 0.2, pool.rx * 0.5, pool.ry * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDecor(ctx, world, time) {
  ctx.lineWidth = 2;
  for (const blade of world.decor) {
    ctx.strokeStyle = blade.tone > 0.5 ? 'rgba(37, 101, 90, 0.8)' : 'rgba(58, 44, 32, 0.55)';
    ctx.beginPath();
    ctx.moveTo(blade.x, blade.y);
    ctx.quadraticCurveTo(
      blade.x + blade.lean + Math.sin(time * 0.9 + blade.x) * 1.6, blade.y - blade.h * 0.6,
      blade.x + blade.lean * 2, blade.y - blade.h,
    );
    ctx.stroke();
  }
}

function drawNode(ctx, node, time) {
  const { x, y } = node;
  const empty = node.amount <= 0;
  ctx.save();
  ctx.globalAlpha = empty ? 0.35 : 1;
  if (node.kind === 'fiber') {
    ctx.strokeStyle = '#a8c686';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      const sway = Math.sin(time * 1.3 + node.sway + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x + i * 7, y);
      ctx.quadraticCurveTo(x + i * 7 + sway, y - 26, x + i * 9 + sway * 1.6, y - 46 - Math.abs(i) * -4);
      ctx.stroke();
    }
    ctx.fillStyle = INK.bone;
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(x + i * 14 - 2, y - 52, 4, 8);
  } else if (node.kind === 'resin') {
    ctx.fillStyle = INK.peatDark;
    ctx.beginPath();
    ctx.moveTo(x - 13, y);
    ctx.lineTo(x - 7, y - 74);
    ctx.lineTo(x + 8, y - 84);
    ctx.lineTo(x + 14, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK.peat;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!empty) {
      ctx.fillStyle = INK.amber;
      ctx.beginPath();
      ctx.ellipse(x + 3, y - 34, 5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 179, 64, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x + 3, y - 30, 9, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.kind === 'flint') {
    ctx.fillStyle = '#565d63';
    ctx.beginPath();
    ctx.moveTo(x - 22, y);
    ctx.lineTo(x - 12, y - 18);
    ctx.lineTo(x + 4, y - 26);
    ctx.lineTo(x + 20, y - 10);
    ctx.lineTo(x + 22, y);
    ctx.closePath();
    ctx.fill();
    if (!empty) {
      ctx.fillStyle = '#cfd4d8';
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 6);
      ctx.lineTo(x + 3, y - 20);
      ctx.lineTo(x + 9, y - 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (node.kind === 'peat') {
    ctx.fillStyle = '#6d5138';
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 13, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d5f42';
    ctx.fillRect(x - 26, y - 13, 52, 5);
    ctx.strokeStyle = 'rgba(42, 31, 22, 0.6)';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 14, y - 13);
      ctx.lineTo(x + i * 14, y - 2);
      ctx.stroke();
    }
  } else if (node.kind === 'glowcap') {
    for (let i = -1; i <= 1; i += 1) {
      const gx = x + i * 13;
      const gy = y - Math.abs(i) * -3;
      ctx.strokeStyle = INK.boneDim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy - 10);
      ctx.stroke();
      ctx.fillStyle = empty ? '#5d7a72' : '#9fe8d8';
      ctx.beginPath();
      ctx.ellipse(gx, gy - 13, 9, 5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      if (!empty) {
        ctx.fillStyle = 'rgba(159, 232, 216, 0.30)';
        ctx.beginPath();
        ctx.ellipse(gx, gy - 12, 15, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawCamp(ctx, world, time) {
  const { stump, camp } = world;
  // Lean-to: two peat poles and a reed roof, the camp's silhouette.
  ctx.strokeStyle = INK.peatDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(camp.x - 86, camp.y + 26);
  ctx.lineTo(camp.x - 40, camp.y - 44);
  ctx.moveTo(camp.x + 6, camp.y + 26);
  ctx.lineTo(camp.x - 40, camp.y - 44);
  ctx.stroke();
  ctx.strokeStyle = '#a8c686';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    // Reed thatch laid along the roof slope, each stroke parallel to the pitch.
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(camp.x - 82 + t * 40, camp.y + 20 - t * 58);
    ctx.lineTo(camp.x - 58 + t * 40, camp.y + 26 - t * 58);
    ctx.stroke();
  }
  // The work stump, with a half-bound spear resting on it.
  ctx.fillStyle = '#54402c';
  ctx.beginPath();
  ctx.ellipse(stump.x, stump.y, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#77593a';
  ctx.beginPath();
  ctx.ellipse(stump.x, stump.y - 4, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK.boneDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(stump.x - 16, stump.y - 10);
  ctx.lineTo(stump.x + 18, stump.y - 22);
  ctx.stroke();
}

function drawNest(ctx, world) {
  const { nest } = world;
  ctx.fillStyle = 'rgba(58, 44, 32, 0.85)';
  ctx.beginPath();
  ctx.ellipse(nest.x, nest.y, 56, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK.boneDim;
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(nest.x + Math.cos(angle) * 22, nest.y + Math.sin(angle) * 11);
    ctx.lineTo(nest.x + Math.cos(angle) * 48, nest.y + Math.sin(angle) * 24);
    ctx.stroke();
  }
  ctx.fillStyle = INK.bone;
  for (const [dx, dy] of [[-14, -4], [10, 2], [0, -10]]) {
    ctx.beginPath();
    ctx.ellipse(nest.x + dx, nest.y + dy, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWorld(ctx, game) {
  const { world, time } = game;
  ctx.fillStyle = '#22473f';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Broad tonal patches so the flats read as ground, not a void.
  ctx.fillStyle = 'rgba(58, 44, 32, 0.16)';
  for (let i = 0; i < 12; i += 1) {
    const px = ((i * 613) % WORLD_W);
    const py = ((i * 389) % WORLD_H);
    ctx.beginPath();
    ctx.ellipse(px, py, 260, 150, i, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground grain: peat flecks and reed flecks laid by a position hash, so
  // the flats carry texture instead of flat colour, and the pattern never
  // swims as the camera moves.
  for (let gx = 0; gx < WORLD_W; gx += 44) {
    for (let gy = 0; gy < WORLD_H; gy += 44) {
      const h1 = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const f1 = h1 - Math.floor(h1);
      const h2 = Math.sin(gx * 26.651 + gy * 41.3) * 24634.6345;
      const f2 = h2 - Math.floor(h2);
      ctx.fillStyle = f1 > 0.62 ? 'rgba(127, 181, 166, 0.13)' : f1 > 0.3 ? 'rgba(20, 16, 12, 0.14)' : 'rgba(236, 225, 200, 0.05)';
      ctx.fillRect(gx + f1 * 34, gy + f2 * 34, 5, 3);
      if (f2 > 0.55) {
        ctx.fillStyle = 'rgba(168, 198, 134, 0.10)';
        ctx.fillRect(gx + f2 * 30, gy + f1 * 30, 2, 6);
      }
    }
  }
  drawPools(ctx, world);
  drawDecor(ctx, world, time);
  drawNest(ctx, world);
  for (const node of world.nodes) drawNode(ctx, node, time);
  drawCamp(ctx, world, time);
}

export function drawPlaced(ctx, game) {
  for (const placed of game.placed) {
    const { x, y } = placed;
    if (placed.kind === 'brazier') {
      ctx.fillStyle = '#565d63';
      ctx.beginPath();
      ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK.peatDark;
      ctx.beginPath();
      ctx.ellipse(x, y - 3, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const flicker = 1 + Math.sin(game.time * 11 + x) * 0.18;
      ctx.fillStyle = INK.amber;
      ctx.beginPath();
      ctx.ellipse(x, y - 12 * flicker, 7, 12 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK.amberHot;
      ctx.beginPath();
      ctx.ellipse(x, y - 8 * flicker, 3.5, 6 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (placed.kind === 'palisade') {
      // A wall of reed stakes bound with fiber: it leans and pales as
      // mireback claws take their toll, so its health reads at a glance.
      const wear = placed.hp !== undefined ? placed.hp / placed.maxHp : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((1 - wear) * 0.16);
      ctx.fillStyle = 'rgba(20, 16, 12, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 34, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = -2; i <= 2; i += 1) {
        const h = 44 - Math.abs(i) * 4 - (1 - wear) * (i % 2 === 0 ? 9 : 3);
        ctx.fillStyle = i % 2 === 0 ? '#6d5138' : '#7d6244';
        ctx.beginPath();
        ctx.moveTo(i * 11 - 4.5, 6);
        ctx.lineTo(i * 11, 6 - h);
        ctx.lineTo(i * 11 + 4.5, 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#a8c686';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-26, -14);
      ctx.lineTo(26, -14);
      ctx.moveTo(-26, -30);
      ctx.lineTo(26, -30);
      ctx.stroke();
      ctx.restore();
    } else if (placed.kind === 'spikes') {
      // Flint shards fanned in the mud; each spent use is a shard gone.
      ctx.fillStyle = 'rgba(20, 16, 12, 0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const left = placed.uses !== undefined ? placed.uses : 3;
      for (let i = 0; i < left; i += 1) {
        const sx = x - 14 + i * 14;
        ctx.fillStyle = '#cfd4d8';
        ctx.beginPath();
        ctx.moveTo(sx - 5, y + 5);
        ctx.lineTo(sx, y - 13 - (i % 2) * 4);
        ctx.lineTo(sx + 5, y + 5);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Spore beacon: a resin-soaked pole burning with a tall thin flame.
      ctx.strokeStyle = INK.peatDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 44);
      ctx.stroke();
      const flicker = 1 + Math.sin(game.time * 13 + y) * 0.2;
      ctx.fillStyle = INK.amber;
      ctx.beginPath();
      ctx.ellipse(x, y - 52 * flicker, 5, 10 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

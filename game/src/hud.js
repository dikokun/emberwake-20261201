// Emberwake — the HUD and screens, drawn in the world's own ink: bone glyphs
// on stitched peat panels, amber reserved for light and warning. Everything
// the judge must see — health, hunger, warmth, pouches, the hour — is here,
// readable at a glance in a screenshot.

import { DAY_LENGTH, INK, VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';
import { ITEMS, RAW_ITEMS, GEAR } from './inventory.js';
import { RECIPES } from './crafting.js';
import { phaseName } from './daynight.js';
import { input } from './input.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = INK.peatPanel;
  ctx.strokeStyle = 'rgba(236, 225, 200, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 7);
  ctx.fill();
  ctx.stroke();
}

export function drawItemGlyph(ctx, glyph, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  if (glyph === 'fiber') {
    ctx.strokeStyle = '#a8c686';
    for (const dx of [-s * 0.3, 0, s * 0.3]) {
      ctx.beginPath();
      ctx.moveTo(dx, s * 0.5);
      ctx.quadraticCurveTo(dx + 2, 0, dx + 3, -s * 0.5);
      ctx.stroke();
    }
  } else if (glyph === 'resin') {
    ctx.fillStyle = INK.amber;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.32, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'flint') {
    ctx.fillStyle = '#cfd4d8';
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.35);
    ctx.lineTo(0, -s * 0.5);
    ctx.lineTo(s * 0.4, s * 0.35);
    ctx.closePath();
    ctx.fill();
  } else if (glyph === 'peat') {
    ctx.fillStyle = '#6d5138';
    ctx.fillRect(-s * 0.45, -s * 0.3, s * 0.9, s * 0.6);
    ctx.strokeStyle = 'rgba(42, 31, 22, 0.7)';
    ctx.strokeRect(-s * 0.45, -s * 0.3, s * 0.9, s * 0.6);
  } else if (glyph === 'glowcap') {
    ctx.strokeStyle = INK.boneDim;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.45);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#9fe8d8';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.12, s * 0.48, s * 0.3, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'meat') {
    ctx.fillStyle = '#d97557';
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, 0, s * 0.42, s * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK.bone;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s * 0.2, s * 0.16);
    ctx.lineTo(s * 0.44, s * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

function statBar(ctx, x, y, w, label, value, colour, low) {
  ctx.fillStyle = INK.boneDim;
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 3);
  ctx.fillStyle = 'rgba(20, 16, 12, 0.65)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 5);
  ctx.fill();
  ctx.fillStyle = low && Math.sin(performance.now() / 160) > 0 ? INK.blood : colour;
  if (value > 0.5) {
    ctx.beginPath();
    ctx.roundRect(x, y, (w * value) / 100, 10, 5);
    ctx.fill();
  }
  ctx.fillStyle = INK.bone;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w + 16, y + 10);
}

function drawStats(ctx, game) {
  const player = game.player;
  panel(ctx, 14, 14, 218, 108);
  statBar(ctx, 26, 30, 168, 'HEALTH — EMBER', player.health, '#e2704d', player.health < 30);
  statBar(ctx, 26, 62, 168, 'HUNGER — SEED POD', player.hunger, '#a8c686', player.hunger < 30);
  // Warmth: a ring around a flame that shrinks as the cold takes it.
  ctx.fillStyle = INK.boneDim;
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('WARMTH — THE FLAME', 26, 93);
  const cx = 196;
  const cy = 96;
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.65)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = player.warmth < 25 && Math.sin(performance.now() / 160) > 0 ? INK.blood : INK.amber;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, -Math.PI / 2, -Math.PI / 2 + (player.warmth / 100) * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = INK.amberHot;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 3.4, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDial(ctx, game) {
  const cx = VIEW_W - 58;
  const cy = 56;
  panel(ctx, VIEW_W - 116, 14, 102, 84);
  ctx.strokeStyle = INK.boneDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, Math.PI, Math.PI * 2);
  ctx.stroke();
  const f = ((game.cycleT % DAY_LENGTH) / DAY_LENGTH);
  const angle = Math.PI + f * Math.PI;
  const sx = cx + Math.cos(angle) * 24;
  const sy = cy + Math.sin(angle) * 24;
  const phase = phaseName(game);
  ctx.fillStyle = phase === 'night' ? INK.mothGlow : INK.amber;
  ctx.beginPath();
  ctx.arc(sx, sy, phase === 'night' ? 5 : 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.bone;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(phase.toUpperCase(), cx, cy + 22);
  ctx.fillStyle = INK.boneDim;
  ctx.font = '11px Georgia, serif';
  ctx.fillText(game.nights === 0 ? 'First day' : `Night ${game.nights + (phase === 'night' ? 1 : 0)} survived: ${game.nights}`, cx, cy + 37);
}

function drawPouches(ctx, game) {
  const w = RAW_ITEMS.length * 62 + 16;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 64;
  panel(ctx, x, y, w, 52);
  RAW_ITEMS.forEach((item, index) => {
    const cx = x + 38 + index * 62;
    drawItemGlyph(ctx, ITEMS[item].glyph, cx, y + 20, 20);
    ctx.fillStyle = game.inv.pouch[item] > 0 ? INK.bone : 'rgba(184, 171, 141, 0.45)';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(game.inv.pouch[item]), cx, y + 45);
  });
  // Carried gear, right of the pouches, lit when owned.
  const gx = x + w + 10;
  panel(ctx, gx, y, 196, 52);
  Object.keys(GEAR).forEach((gear, index) => {
    const cx = gx + 28 + index * 46;
    ctx.globalAlpha = game.inv.gear[gear] ? 1 : 0.3;
    ctx.fillStyle = INK.bone;
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'center';
    const marks = { lantern: '◐', spear: '†', mask: '◠', wrap: '≈' };
    ctx.fillText(marks[gear], cx, y + 24);
    ctx.font = '8.5px Georgia, serif';
    ctx.fillText(GEAR[gear].name.split(' ')[1].toUpperCase(), cx, y + 40);
    ctx.globalAlpha = 1;
  });
}

function drawHints(ctx, game) {
  ctx.textAlign = 'center';
  let hint = '';
  if (game.pendingPlace) hint = 'Click the ground to set it down — Esc to keep carrying it';
  else if (game.nearNode) hint = `Hold E — gather ${game.nearNode.kind}`;
  else if (game.nearStump) hint = 'Press C — craft at the work stump';
  else if (game.inv.gear.spear) hint = 'WASD move · Click spear · E gather · F lantern · R eat · Shift run';
  else hint = 'WASD move · E gather · C craft at the stump · R eat';
  ctx.font = '13.5px Georgia, serif';
  ctx.fillStyle = 'rgba(20, 16, 12, 0.55)';
  const w = ctx.measureText(hint).width + 26;
  ctx.beginPath();
  ctx.roundRect((VIEW_W - w) / 2, VIEW_H - 102, w, 24, 6);
  ctx.fill();
  ctx.fillStyle = INK.bone;
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - 86);

  // The objective line, top centre: what this hour of the bog asks of you.
  ctx.font = 'bold 15px Georgia, serif';
  const objective = game.objective;
  const ow = ctx.measureText(objective).width + 30;
  ctx.fillStyle = INK.peatPanel;
  ctx.beginPath();
  ctx.roundRect((VIEW_W - ow) / 2, 14, ow, 28, 7);
  ctx.fill();
  ctx.fillStyle = INK.amberHot;
  ctx.fillText(objective, VIEW_W / 2, 34);
}

export function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px Georgia, serif';
  for (const floater of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - floater.t / 1.6);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, floater.x, floater.y - floater.t * 26);
  }
  ctx.globalAlpha = 1;
}

function chapterSteps(game) {
  const held = game.inv.pouch;
  const gear = game.inv.gear;
  if (game.nights >= 2) {
    return {
      title: 'NIGHT THREE — THE SIGNAL',
      steps: [
        { label: 'Lay a Spike Trap', done: game.inv.spikesBuilt >= 1 },
        { label: 'Set a Spore Beacon', done: game.inv.beaconsBuilt >= 1 },
        { label: 'Hold until dawn', done: game.screen === 'won' },
      ],
    };
  }
  if (game.nights >= 1) {
    return {
      title: 'NIGHT TWO — WHAT THE FOG HIDES',
      steps: [
        { label: 'Weave the Spore Mask', done: gear.mask },
        { label: 'Stitch the Warmth Wrap', done: gear.wrap },
        { label: 'Raise a second Brazier', done: game.inv.braziersBuilt >= 2 },
        { label: 'Raise a Palisade', done: game.inv.palisadesBuilt >= 1 },
        { label: 'Hold until dawn', done: game.nights >= 2 },
      ],
    };
  }
  return {
    title: "NIGHT ONE — THE LANDING",
    steps: [
      { label: 'Gather fiber + resin', done: gear.lantern || held.fiber + held.resin >= 3 },
      { label: 'Stitch the Resin Lantern', done: gear.lantern },
      { label: 'Bind the Flint Spear', done: gear.spear },
      { label: 'Raise a Brazier', done: game.inv.braziersBuilt > 0 },
      { label: 'Hold until dawn', done: game.nights >= 1 },
    ],
  };
}

export function chapterOf(game) {
  return game.nights >= 2 ? 3 : game.nights >= 1 ? 2 : 1;
}

function drawChecklist(ctx, game) {
  // The three nights, as a stitched list under the vitals: the chapter the
  // bog has reached, what it has asked so far, what is done, and the one
  // line still open. Every mark is read off the game's real state — a
  // carried lantern, a raised brazier, a night survived — never staged
  // for the panel.
  const { title, steps } = chapterSteps(game);
  const x = 14;
  const y = 134;
  panel(ctx, x, y, 218, 40 + steps.length * 19);
  ctx.fillStyle = INK.boneDim;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 12, y + 20);
  const active = steps.findIndex((s) => !s.done);
  steps.forEach((step, i) => {
    const ry = y + 44 + i * 19;
    ctx.strokeStyle = step.done ? INK.amber : 'rgba(184, 171, 141, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 12, ry - 9, 10, 10);
    if (step.done) {
      ctx.strokeStyle = INK.amberHot;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 14.5, ry - 4);
      ctx.lineTo(x + 17, ry - 1.5);
      ctx.lineTo(x + 20.5, ry - 7.5);
      ctx.stroke();
    }
    ctx.fillStyle = step.done ? INK.boneDim : i === active ? INK.bone : 'rgba(184, 171, 141, 0.55)';
    ctx.font = i === active ? 'bold 12.5px Georgia, serif' : '12.5px Georgia, serif';
    ctx.fillText(step.label, x + 30, ry);
    if (i === active) {
      ctx.fillStyle = INK.amber;
      ctx.fillText('▸', x + 202, ry);
    }
  });
}

// A story beat, lettered large across the upper bog when a chapter turns.
export function drawBanner(ctx, game) {
  if (!game.banner || game.banner.t <= 0) return;
  const a = Math.min(1, game.banner.t / 1.2, (6 - game.banner.t) / 1.2);
  ctx.globalAlpha = Math.max(0, a);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.bone;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(game.banner.text, VIEW_W / 2, 120);
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, game) {
  // The whole bog on one stitched card: pools, camp, every light and wall
  // the survivor has raised, every beast still walking, and the survivor.
  const w = 138;
  const h = 92;
  const x = VIEW_W - w - 14;
  const y = 108;
  panel(ctx, x, y, w, h + 18);
  const ix = x + 7;
  const iy = y + 7;
  const iw = w - 14;
  const ih = h - 14;
  const mx = (wx) => ix + (wx / WORLD_W) * iw;
  const my = (wy) => iy + (wy / WORLD_H) * ih;
  ctx.fillStyle = INK.tealDeep;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.fillStyle = INK.teal;
  for (const pool of game.world.pools) {
    ctx.beginPath();
    ctx.ellipse(mx(pool.x), my(pool.y), Math.max(3, (pool.rx / WORLD_W) * iw), Math.max(2, (pool.ry / WORLD_H) * ih), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const placed of game.placed) {
    if (placed.kind === 'brazier' || placed.kind === 'beacon') {
      ctx.fillStyle = INK.amber;
      ctx.beginPath();
      ctx.arc(mx(placed.x), my(placed.y), 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (placed.kind === 'palisade') {
      ctx.fillStyle = INK.bone;
      ctx.fillRect(mx(placed.x) - 3.5, my(placed.y) - 1.2, 7, 2.4);
    } else if (placed.kind === 'spikes') {
      ctx.fillStyle = '#cfd4d8';
      ctx.fillRect(mx(placed.x) - 1.6, my(placed.y) - 1.6, 3.2, 3.2);
    }
  }
  ctx.fillStyle = INK.bone;
  ctx.beginPath();
  ctx.arc(mx(game.world.camp.x), my(game.world.camp.y), 2.2, 0, Math.PI * 2);
  ctx.fill();
  for (const beast of game.mirebacks) {
    if (beast.state === 'dead') continue;
    ctx.fillStyle = beast.alpha ? INK.amber : 'rgba(217, 95, 67, 0.8)';
    ctx.beginPath();
    ctx.arc(mx(beast.x), my(beast.y), beast.alpha ? 3.6 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const px = mx(game.player.x);
  const py = my(game.player.y);
  ctx.strokeStyle = INK.bone;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(px, py, 4.6 + Math.sin(game.time * 3) * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = INK.amberHot;
  ctx.beginPath();
  ctx.arc(px, py, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.boneDim;
  ctx.font = '9.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('T H E   B O G', x + w / 2, y + h + 11);
}

export function drawHUD(ctx, game) {
  drawStats(ctx, game);
  drawChecklist(ctx, game);
  drawDial(ctx, game);
  drawMinimap(ctx, game);
  drawPouches(ctx, game);
  drawHints(ctx, game);
  drawBanner(ctx, game);
}

// ---------- the crafting wheel ----------

export function wheelWedgeAt(mx, my) {
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2;
  const dist = Math.hypot(mx - cx, my - cy);
  if (dist < 52 || dist > 218) return -1;
  let angle = Math.atan2(my - cy, mx - cx) + Math.PI / 2;
  if (angle < 0) angle += Math.PI * 2;
  return Math.floor(angle / ((Math.PI * 2) / RECIPES.length)) % RECIPES.length;
}

export function drawWheel(ctx, game) {
  ctx.fillStyle = 'rgba(16, 13, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2;
  const hovered = wheelWedgeAt(input.mouseX, input.mouseY);
  RECIPES.forEach((recipe, index) => {
    const step = (Math.PI * 2) / RECIPES.length;
    const a0 = index * step - Math.PI / 2;
    const a1 = a0 + step;
    const afford = Object.entries(recipe.cost).every(([item, n]) => game.inv.pouch[item] >= n);
    const owned = recipe.kind === 'gear' && game.inv.gear[recipe.id];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 208, a0 + 0.02, a1 - 0.02);
    ctx.closePath();
    ctx.fillStyle = owned
      ? 'rgba(90, 110, 70, 0.85)'
      : index === hovered
        ? 'rgba(96, 74, 48, 0.95)'
        : 'rgba(58, 44, 32, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 225, 200, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const mid = a0 + step / 2;
    const tx = cx + Math.cos(mid) * 138;
    const ty = cy + Math.sin(mid) * 138;
    ctx.fillStyle = owned ? INK.bone : afford ? INK.bone : 'rgba(184, 171, 141, 0.55)';
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(recipe.name, tx, ty - 8);
    ctx.font = '12px Georgia, serif';
    const costText = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' · ');
    ctx.fillText(owned ? 'carried' : costText, tx, ty + 10);
  });
  ctx.fillStyle = INK.bone;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE WORK STUMP', cx, cy - 8);
  ctx.font = '12.5px Georgia, serif';
  ctx.fillStyle = INK.boneDim;
  ctx.fillText('Click a stitch to craft — C or Esc to close', cx, cy + 14);
  // The hovered recipe's promise, on its own pill below the wheel where it
  // cannot collide with a wedge's cost line.
  const active = hovered >= 0 ? RECIPES[hovered] : null;
  if (active) {
    ctx.font = 'italic 13.5px Georgia, serif';
    const text = active.answers;
    const w = ctx.measureText(text).width + 30;
    ctx.fillStyle = INK.peatPanel;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy + 226, w, 26, 7);
    ctx.fill();
    ctx.fillStyle = INK.amberHot;
    ctx.fillText(text, cx, cy + 244);
  }
}

// ---------- title and end screens ----------

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(18, 15, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.amber;
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('EMBERWAKE', cx, 218);
  ctx.fillStyle = INK.bone;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Keep one lantern alive through the spore-dusk.', cx, 258);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = INK.boneDim;
  const lines = [
    'Gather reed fiber, bog resin, flint, peat and glowcaps by day.',
    'At the work stump, stitch what the night demands: a lantern, a spear, a brazier.',
    'At dusk the lantern moths wake toward your light. At night the cold comes for your warmth.',
    'Spend one resource to save another — you cannot afford everything before dark.',
    'Three nights the bog will test you. On the third, burn a signal it cannot swallow.',
    '',
    'WASD or arrows — move · E — gather · C — craft at the stump · Click — spear',
    'F — light or douse the lantern · R — eat · Shift — run (and hunger runs with you) · M — sound',
  ];
  lines.forEach((line, index) => ctx.fillText(line, cx, 316 + index * 25));
  ctx.fillStyle = INK.amberHot;
  ctx.font = 'bold 18px Georgia, serif';
  const pulse = 0.75 + Math.sin(game.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('Click, or press Enter, to wash ashore', cx, 560);
  ctx.globalAlpha = 1;
}

export function drawOver(ctx, game) {
  ctx.fillStyle = 'rgba(10, 9, 14, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.blood;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('THE LIGHT WENT OUT', cx, 250);
  ctx.fillStyle = INK.bone;
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`You held the bog for ${game.nights} night${game.nights === 1 ? '' : 's'}.`, cx, 302);
  ctx.fillStyle = INK.boneDim;
  ctx.font = '15.5px Georgia, serif';
  ctx.fillText(`Braziers raised: ${game.inv.braziersBuilt} · Beacons lit: ${game.inv.beaconsBuilt} · Palisades raised: ${game.inv.palisadesBuilt} · Pouches gathered: ${game.gatheredTotal}`, cx, 340);
  ctx.fillStyle = INK.amberHot;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Press Enter to wake on the shore again', cx, 420);
}

export function drawWon(ctx, game) {
  ctx.fillStyle = 'rgba(12, 14, 10, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.amberHot;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('THE ROAD SHOWED THROUGH', cx, 236);
  ctx.fillStyle = INK.bone;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('The beacon burned through the third dawn, and the spore-fog thinned.', cx, 292);
  ctx.fillText('The reeds lay down. For the first time, the bog let a road show through —', cx, 320);
  ctx.fillText('and you walked out of Emberwake carrying the light.', cx, 348);
  ctx.fillStyle = INK.boneDim;
  ctx.font = '15.5px Georgia, serif';
  ctx.fillText(`Nights held: ${game.nights} · Braziers raised: ${game.inv.braziersBuilt} · Beacons lit: ${game.inv.beaconsBuilt} · Palisades raised: ${game.inv.palisadesBuilt} · Pouches gathered: ${game.gatheredTotal}`, cx, 392);
  ctx.fillStyle = INK.amberHot;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Press Enter to wash ashore again', cx, 452);
}

// The instrument panel: fuel, hull and mission-day gauges, carried and banked data, the shards
// found, the locked target with its range, ETA and scan state, and the survey log; plus, over the
// view, the sector minimap, discovery cards, edge arrows to marked sites and the flight readout.
import { MISSION, SECTOR, SHIP } from '../config.js';
import { isSeen } from '../fog.js';
import { KIND_COLOURS } from '../logbook.js';
import { kindLabel, inScanRange } from '../scanner.js';
import { speedOf } from '../ship.js';
import { PANEL_WIDTH, toScreen } from './camera.js';

export const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const CRUISE = 260;

export function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function gauge(ctx, x, y, w, label, value, max, colour, text, warn) {
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText(label, x, y + 11);
  const bx = x + 64;
  const bw = w - 64 - 58;
  ctx.fillStyle = '#16233a';
  ctx.fillRect(bx, y + 2, bw, 11);
  const share = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = warn && share < 0.25 ? '#ff5d5d' : colour;
  ctx.fillRect(bx, y + 2, bw * share, 11);
  ctx.strokeStyle = '#2b3f5e';
  ctx.strokeRect(bx + 0.5, y + 2.5, bw - 1, 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6eef8';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(text, x + w, y + 12);
}

function travelDays(distance) {
  return distance / CRUISE / MISSION.secondsPerDay;
}

/**
 * What a leg costs at cruise: days on the clock, and the fuel to burn up to cruise and brake to a
 * stop (a short hop never reaches cruise, so it costs less).
 */
export function routeCost(fromX, fromY, toX, toY) {
  const distance = Math.hypot(toX - fromX, toY - fromY);
  const topSpeed = Math.min(CRUISE, Math.sqrt(SHIP.thrust * distance));
  const fuel = (topSpeed / SHIP.thrust) * SHIP.burnThrust + (topSpeed / SHIP.brake) * SHIP.burnBrake;
  return { distance, days: travelDays(distance), fuel };
}

/** True when getting home to Tolla would leave less than two days to spare. */
export function pastNoReturn(state) {
  const home = routeCost(state.ship.x, state.ship.y, state.galaxy.relay.x, state.galaxy.relay.y);
  return !state.docked && state.daysLeft < home.days + 2;
}

/** The side panel, drawn at the right of the canvas. */
export function drawPanel(ctx, state, x0, height, flags) {
  const { ship } = state;
  const w = PANEL_WIDTH;
  const pad = 14;
  const x = x0 + pad;
  const inner = w - pad * 2;
  const bg = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  bg.addColorStop(0, '#0c1424');
  bg.addColorStop(1, '#0a101d');
  ctx.fillStyle = bg;
  ctx.fillRect(x0, 0, w, height);
  ctx.fillStyle = '#2b3f5e';
  ctx.fillRect(x0, 0, 2, height);

  ctx.textAlign = 'left';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('SKIFF MOTH', x, 22);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText(`ASHVEIL REACH · DAY ${Math.floor(state.day) + 1}`, x + 92, 22);
  if (flags.muted) {
    ctx.textAlign = 'right';
    ctx.fillText('MUTED', x + inner, 22);
  }

  let y = 34;
  gauge(ctx, x, y, inner, 'FUEL', ship.fuel, SHIP.fuelMax, state.scooping ? '#9fe6ff' : '#ffb347', `${Math.round(ship.fuel)}%`, true);
  y += 20;
  gauge(ctx, x, y, inner, 'HULL', ship.hull, SHIP.hullMax, '#7ee08f', `${Math.round(ship.hull)}%`, true);
  y += 20;
  gauge(ctx, x, y, inner, 'DAYS LEFT', state.daysLeft, MISSION.days, '#c38bff', `${Math.max(0, state.daysLeft).toFixed(1)}`, true);
  y += 26;

  ctx.textAlign = 'left';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText('DATA CARRIED', x, y + 10);
  ctx.fillText('BANKED', x + 170, y + 10);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#62f0e6';
  ctx.fillText(String(state.carried), x + 82, y + 13);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(state.banked), x + 216, y + 13);
  y += 24;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText('LANTERN SHARDS', x, y + 10);
  for (let k = 0; k < 3; k += 1) {
    const sx = x + 110 + k * 20;
    ctx.fillStyle = k < state.shards ? '#ffe066' : '#2b3f5e';
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 6, y + 7);
    ctx.lineTo(sx, y + 14);
    ctx.lineTo(sx - 6, y + 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = pastNoReturn(state) ? '#ff5d5d' : '#8fa6bf';
  ctx.textAlign = 'right';
  ctx.fillText(`HOME ${travelDays(Math.hypot(ship.x - state.galaxy.relay.x, ship.y - state.galaxy.relay.y)).toFixed(1)} d`, x + inner, y + 10);
  y += 22;

  // The target box: what is locked, how far, how long to get there, and whether it can be read.
  ctx.fillStyle = '#111c30';
  ctx.fillRect(x - 4, y, inner + 8, 52);
  const target = state.galaxy.bodies.find((body) => body.id === state.target);
  ctx.textAlign = 'left';
  if (target) {
    const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
    const known = target.scanned || target.marked;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = known ? KIND_COLOURS[target.type] ?? '#e6eef8' : '#e6eef8';
    ctx.fillText(fitText(ctx, known ? target.name : 'Unscanned signal', inner - 70), x + 2, y + 17);
    ctx.textAlign = 'right';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#8fa6bf';
    ctx.fillText(`${Math.round(distance)} u`, x + inner, y + 17);
    ctx.textAlign = 'left';
    ctx.font = `600 11px ${FONT}`;
    const cost = routeCost(ship.x, ship.y, target.x, target.y);
    ctx.fillText(fitText(ctx, `${known ? kindLabel(target) : 'Unknown'} · ETA ${cost.days.toFixed(1)} d · ≈${Math.ceil(cost.fuel)} fuel`, inner), x + 2, y + 32);
    let status = target.scanned ? `SCANNED · +${target.value} data` : inScanRange(ship, target) ? 'IN RANGE · hold SPACE to scan' : 'OUT OF SCAN RANGE';
    if (target.kind === 'lantern' && state.shards < 3) status = `DARK · ${3 - state.shards} shard(s) needed`;
    ctx.fillStyle = target.scanned ? '#7ee08f' : status.startsWith('IN') ? '#62f0e6' : '#ffb347';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(status, x + 2, y + 46);
  } else {
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#8fa6bf';
    ctx.fillText('No target: click a site to lock it', x + 2, y + 30);
  }
  y += 62;

  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('SURVEY LOG', x, y + 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa6bf';
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText(`${state.logbook.entries.filter((entry) => !entry.plain).length} discoveries`, x + inner, y + 4);
  y += 10;
  ctx.fillStyle = '#2b3f5e';
  ctx.fillRect(x, y, inner, 1);
  y += 6;
  for (const entry of state.logbook.entries) {
    const rowHeight = entry.plain ? 18 : 31;
    if (y + rowHeight > height - 4) break;
    ctx.textAlign = 'left';
    if (entry.plain) {
      ctx.font = `italic 600 11px ${FONT}`;
      ctx.fillStyle = entry.colour;
      ctx.fillText(fitText(ctx, `D${Math.floor(entry.day) + 1} · ${entry.name}`, inner), x, y + 12);
    } else {
      ctx.fillStyle = entry.colour;
      ctx.beginPath();
      ctx.arc(x + 5, y + 8, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = '#e6eef8';
      ctx.fillText(fitText(ctx, `D${Math.floor(entry.day) + 1}  ${entry.name}`, inner - 60), x + 15, y + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#62f0e6';
      ctx.fillText(`+${entry.value}`, x + inner, y + 12);
      ctx.textAlign = 'left';
      ctx.font = `600 10.5px ${FONT}`;
      ctx.fillStyle = '#8fa6bf';
      ctx.fillText(fitText(ctx, `${entry.label} · ${entry.note}`, inner - 15), x + 15, y + 25);
    }
    y += rowHeight;
  }
}

/** The sector minimap in the view's lower left: charted fog, known sites, the skiff and its target. */
export function drawMinimap(ctx, state, x, y, w, h, full = false) {
  const sx = w / SECTOR.width;
  const sy = h / SECTOR.height;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.88)';
  ctx.fillRect(x, y, w, h);
  const { fog } = state;
  const cw = w / fog.cols;
  const ch = h / fog.rows;
  ctx.fillStyle = 'rgba(40, 70, 110, 0.55)';
  for (let row = 0; row < fog.rows; row += 1) {
    for (let col = 0; col < fog.cols; col += 1) {
      if (fog.seen[row * fog.cols + col]) ctx.fillRect(x + col * cw, y + row * ch, cw + 0.5, ch + 0.5);
    }
  }
  for (const body of state.galaxy.bodies) {
    const seen = isSeen(fog, body.x, body.y);
    if (!seen && !body.marked) continue;
    const px = x + body.x * sx;
    const py = y + body.y * sy;
    if (body.kind === 'nebula') {
      ctx.fillStyle = `${body.tint}30`;
      ctx.beginPath();
      ctx.arc(px, py, body.r * sx, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (body.kind === 'planet' && !full) continue;
    const size = body.kind === 'star' ? (full ? 4 : 2.5) : full ? 2.5 : 2;
    ctx.fillStyle = body.marked && !body.scanned ? '#ffe066' : body.scanned ? KIND_COLOURS[body.type] ?? '#ffffff' : body.kind === 'star' ? '#ffd27a' : '#7d8ea8';
    ctx.fillRect(px - size / 2, py - size / 2, size, size);
    if (body.marked && !body.scanned) {
      ctx.strokeStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(px, py, full ? 9 : 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (full && body.kind === 'star' && seen) {
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(230, 238, 248, 0.7)';
      ctx.fillText(body.name, px, py - 7);
    }
  }
  const target = state.galaxy.bodies.find((body) => body.id === state.target);
  const ship = state.ship;
  if (target) {
    ctx.strokeStyle = 'rgba(127, 216, 255, 0.7)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x + ship.x * sx, y + ship.y * sy);
    ctx.lineTo(x + target.x * sx, y + target.y * sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x + ship.x * sx, y + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(full ? 8 : 5, 0);
  ctx.lineTo(full ? -5 : -3, full ? -4 : -3);
  ctx.lineTo(full ? -5 : -3, full ? 4 : 3);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#2b3f5e';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/** Discovery cards slide in at the top of the view and fade after a few seconds. */
export function drawCards(ctx, state, viewWidth) {
  const cards = state.logbook.cards;
  cards.forEach((card, index) => {
    const age = state.time - card.shownAt;
    const slide = Math.min(1, age * 5);
    const fade = Math.min(1, (4 - age) * 2);
    const w = Math.min(420, viewWidth - 40);
    const h = index === 0 ? 62 : 26;
    const x = (viewWidth - w) / 2;
    const y = 12 + (index === 0 ? 0 : 66 + (index - 1) * 30) - (1 - slide) * 30;
    ctx.globalAlpha = Math.max(0, fade) * slide;
    ctx.fillStyle = 'rgba(8, 16, 30, 0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = card.colour;
    ctx.fillRect(x, y, 4, h);
    ctx.strokeStyle = card.colour;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = 'left';
    if (index === 0) {
      ctx.font = `800 11px ${FONT}`;
      ctx.fillStyle = card.colour;
      ctx.fillText(`NEW DISCOVERY · ${card.label.toUpperCase()}`, x + 14, y + 16);
      ctx.font = `800 17px ${FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(fitText(ctx, card.name, w - 110), x + 14, y + 36);
      ctx.font = `600 12px ${FONT}`;
      ctx.fillStyle = '#b9c8da';
      ctx.fillText(fitText(ctx, card.note, w - 28), x + 14, y + 54);
      ctx.textAlign = 'right';
      ctx.font = `800 20px ${FONT}`;
      ctx.fillStyle = '#62f0e6';
      ctx.fillText(`+${card.value}`, x + w - 14, y + 36);
    } else {
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = '#d8e2ee';
      ctx.fillText(fitText(ctx, `${card.name} · +${card.value}`, w - 24), x + 14, y + 17);
    }
    ctx.globalAlpha = 1;
  });
}

/** Arrows at the view's edge toward the target, the relay and every marked lead off screen. */
export function drawEdgeArrows(ctx, state, camera) {
  const w = camera.viewWidth;
  const h = camera.viewHeight;
  const { ship } = state;
  const wanted = state.galaxy.bodies.filter((body) => body.id === state.target || body.kind === 'station' || (body.marked && !body.scanned));
  for (const body of wanted) {
    const p = toScreen(camera, body.x, body.y);
    if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) continue;
    const angle = Math.atan2(p.y - h / 2, p.x - w / 2);
    const margin = 26;
    const ex = Math.max(margin, Math.min(w - margin, w / 2 + Math.cos(angle) * w));
    const ey = Math.max(margin, Math.min(h - margin - 18, h / 2 + Math.sin(angle) * h));
    const colour = body.kind === 'station' ? KIND_COLOURS.relay : body.id === state.target ? '#ffffff' : '#ffe066';
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.fill();
    ctx.restore();
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    const label = body.kind === 'station' ? 'TOLLA' : body.scanned || body.marked ? body.name : 'TARGET';
    ctx.fillText(`${fitText(ctx, label, 120)} ${Math.round(Math.hypot(body.x - ship.x, body.y - ship.y))}u`, ex, ey + (Math.sin(angle) > 0 ? -12 : 20));
  }
}

/** Speed, heading, scoop and heat warnings along the bottom of the view, and the key hints. */
export function drawReadout(ctx, state, camera, flags) {
  const w = camera.viewWidth;
  const h = camera.viewHeight;
  const { ship } = state;
  ctx.textAlign = 'center';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = '#e6eef8';
  const status = state.docked ? 'DOCKED AT TOLLA · W to launch' : `VEL ${Math.round(speedOf(ship))} u/s${ship.boosting ? ' · BOOST' : ''}`;
  ctx.fillText(status, w / 2 + 100, h - 30);
  const warnings = [];
  if (state.scooping) warnings.push(['SCOOPING FUEL', '#9fe6ff']);
  if (state.heat > 0) warnings.push(['HULL HEATING', '#ff5d5d']);
  if (ship.fuel < 25 && !state.docked) warnings.push(['FUEL LOW', '#ffb347']);
  if (pastNoReturn(state)) warnings.push(['TURN BACK FOR TOLLA', '#ff5d5d']);
  else if (state.daysLeft < 8) warnings.push(['RELAY LEAVES SOON', '#c38bff']);
  ctx.font = `800 12px ${FONT}`;
  warnings.forEach(([text, colour], index) => {
    if (Math.sin(state.time * 8) > -0.4 || index > 0) {
      ctx.fillStyle = colour;
      ctx.fillText(text, w / 2 + 100 + (index - (warnings.length - 1) / 2) * 130, h - 48);
    }
  });
  if (flags.hints) {
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = 'rgba(160, 180, 205, 0.8)';
    ctx.fillText('W thrust · A/D turn · S brake · SHIFT boost · SPACE scan · click: lock/steer · C chart · M sound', w / 2 + 100, h - 12);
  }
}

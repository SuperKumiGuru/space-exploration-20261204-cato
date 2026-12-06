// The full screens laid over the view: the title, the pause card, the sector chart (where a click
// locks a site) and the end-of-survey summary with its score, best and the way back in.
import { SECTOR } from '../config.js';
import { chartedShare } from '../fog.js';
import { discoveryCount, KIND_COLOURS } from '../logbook.js';
import { drawMinimap, FONT, pastNoReturn, routeCost } from './hud.js';

function dim(ctx, w, h, alpha) {
  ctx.fillStyle = `rgba(4, 7, 16, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

function title(ctx, text, x, y, size) {
  ctx.textAlign = 'center';
  ctx.font = `900 ${size}px ${FONT}`;
  const sheen = ctx.createLinearGradient(x - 200, y - size, x + 200, y);
  sheen.addColorStop(0, '#ffd27a');
  sheen.addColorStop(0.5, '#fff3b0');
  sheen.addColorStop(1, '#ff9a3c');
  ctx.shadowColor = 'rgba(255, 179, 71, 0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = sheen;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

export function drawTitle(ctx, w, h, best, time) {
  const grad = ctx.createLinearGradient(0, 0, w * 0.7, 0);
  grad.addColorStop(0, 'rgba(4, 7, 16, 0.85)');
  grad.addColorStop(1, 'rgba(4, 7, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const cx = Math.min(w * 0.33, 330);
  title(ctx, 'LANTERN DRIFT', cx, h * 0.22, 50);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#b9c8da';
  ctx.fillText('A survey of the Ashveil Reach', cx, h * 0.22 + 28);
  const lines = [
    ['◆', '#62f0e6', 'Fly the skiff Moth out from Relay Tolla'],
    ['◆', '#7ee08f', 'Scan worlds, wrecks, veils and gates for data'],
    ['◆', '#ffb347', 'Fuel is for burns · days run out · heat and rocks bite'],
    ['◆', '#7fd8ff', 'Dock at Tolla to bank data before the relay leaves'],
    ['◆', '#ffe066', 'Follow three shards east to wake the Lantern'],
  ];
  ctx.textAlign = 'left';
  lines.forEach(([mark, colour, text], index) => {
    const y = h * 0.22 + 62 + index * 23;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.fillText(mark, cx - 175, y);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = '#e6eef8';
    ctx.fillText(text, cx - 156, y);
  });
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER or click to launch', cx, h * 0.22 + 200);
  ctx.globalAlpha = 1;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText(best > 0 ? `Best survey: ${best} data banked` : 'WASD or arrows to fly · mouse to lock and steer', cx, h * 0.22 + 222);
}

export function drawPaused(ctx, w, h) {
  dim(ctx, w, h, 0.55);
  title(ctx, 'PAUSED', w / 2, h / 2, 40);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = '#b9c8da';
  ctx.fillText('Press ESC or ENTER to fly on', w / 2, h / 2 + 30);
}

/** The chart's box inside the view, kept to the sector's shape. */
export function chartBox(w, h) {
  const scale = Math.min((w - 40) / SECTOR.width, (h - 70) / SECTOR.height);
  const cw = SECTOR.width * scale;
  const ch = SECTOR.height * scale;
  return { x: (w - cw) / 2, y: 40, w: cw, h: ch };
}

/** A labelled leg on the chart, from the skiff to a site, with what it costs in days and fuel. */
function chartLeg(ctx, from, to, colour, label, dashed) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  ctx.setLineDash(dashed ? [5, 4] : []);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 - 6;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.8)';
  const width = ctx.measureText(label).width + 10;
  ctx.fillRect(mx - width / 2, my - 11, width, 15);
  ctx.fillStyle = colour;
  ctx.fillText(label, mx, my);
}

/** Wormhole links, the leg to the locked target and the way home, so a route can be weighed. */
function drawRoutes(ctx, state, box) {
  const at = (body) => ({ x: box.x + (body.x / SECTOR.width) * box.w, y: box.y + (body.y / SECTOR.height) * box.h });
  const { ship, galaxy } = state;
  for (const body of galaxy.bodies) {
    if (body.kind !== 'wormhole' || !body.scanned || body.twin < body.id) continue;
    const twin = galaxy.bodies.find((other) => other.id === body.twin);
    ctx.strokeStyle = 'rgba(98, 240, 230, 0.6)';
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(at(body).x, at(body).y);
    ctx.lineTo(at(twin).x, at(twin).y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const home = routeCost(ship.x, ship.y, galaxy.relay.x, galaxy.relay.y);
  if (!state.docked) {
    chartLeg(ctx, at(ship), at(galaxy.relay), pastNoReturn(state) ? '#ff5d5d' : KIND_COLOURS.relay, `HOME ${home.days.toFixed(1)} d`, true);
  }
  const target = galaxy.bodies.find((body) => body.id === state.target);
  if (target) {
    const leg = routeCost(ship.x, ship.y, target.x, target.y);
    const after = routeCost(target.x, target.y, galaxy.relay.x, galaxy.relay.y);
    const spare = state.daysLeft - leg.days - after.days;
    const colour = spare < 2 ? '#ff5d5d' : '#ffffff';
    chartLeg(ctx, at(ship), at(target), colour, `${leg.days.toFixed(1)} d · ≈${Math.ceil(leg.fuel)} fuel · ${spare.toFixed(0)} d spare after home`, false);
  }
}

export function drawChart(ctx, state, w, h) {
  dim(ctx, w, h, 0.8);
  const box = chartBox(w, h);
  ctx.textAlign = 'left';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('SECTOR CHART · ASHVEIL REACH', box.x, 26);
  ctx.textAlign = 'right';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = '#8fa6bf';
  ctx.fillText(`${Math.round(chartedShare(state.fog) * 100)}% charted · click a site to lock it · C to close`, box.x + box.w, 26);
  drawMinimap(ctx, state, box.x, box.y, box.w, box.h, true);
  drawRoutes(ctx, state, box);
  const legend = [['Star', '#ffd27a'], ['Scanned', '#7ee08f'], ['Marked lead', KIND_COLOURS.shard], ['Unscanned', '#7d8ea8']];
  ctx.textAlign = 'left';
  legend.forEach(([label, colour], index) => {
    const x = box.x + index * 110;
    ctx.fillStyle = colour;
    ctx.fillRect(x, box.y + box.h + 10, 8, 8);
    ctx.fillStyle = '#b9c8da';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(label, x + 13, box.y + box.h + 18);
  });
}

export function drawGameOver(ctx, state, w, h, best) {
  dim(ctx, w, h, 0.62);
  const over = state.over;
  const cx = w / 2;
  const won = over.reason === 'lantern' || over.reason === 'complete';
  title(ctx, over.title, cx, 70, 40);
  ctx.textAlign = 'center';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = won ? '#b9e8c4' : '#ffb3a8';
  ctx.fillText(over.text, cx, 98);
  const stats = [
    ['DATA BANKED', String(over.score), '#62f0e6'],
    ['DISCOVERIES', String(discoveryCount(state.logbook)), '#7ee08f'],
    ['FARTHEST', `${Math.round(state.farthest)} u`, '#ffb347'],
    ['CHARTED', `${Math.round(chartedShare(state.fog) * 100)}%`, '#c38bff'],
    ['SHARDS', `${state.shards} / 3`, '#ffe066'],
    ['DATA LOST', String(state.lost ?? 0), '#ff7b7b'],
  ];
  const colW = Math.min(150, (w - 60) / 3);
  stats.forEach(([label, value, colour], index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = cx + (col - 1) * colW;
    const y = 140 + row * 64;
    ctx.fillStyle = 'rgba(12, 20, 36, 0.9)';
    ctx.fillRect(x - colW / 2 + 6, y - 6, colW - 12, 56);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = '#8fa6bf';
    ctx.fillText(label, x, y + 12);
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y + 40);
  });
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = over.score >= best && over.score > 0 ? '#ffe066' : '#b9c8da';
  ctx.fillText(over.score >= best && over.score > 0 ? 'A new best survey!' : `Best survey: ${best}`, cx, 290);
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(state.time * 3);
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER or click to fly a new Reach', cx, 322);
  ctx.globalAlpha = 1;
}

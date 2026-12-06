// The skiff Moth and everything it trails: a drift trail that shows where momentum is carrying
// it, exhaust and impact sparks, a velocity marker, the scan beam with its progress ring, the
// scoop glow over a gas giant and the red wash of a star's heat.
import { inView, toScreen } from './camera.js';
import { speedOf } from '../ship.js';

/** The Moth's silhouette, nose along +x: a slim hull between two broad swept wing-sails. */
function mothPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(18 * s, 0);
  ctx.lineTo(4 * s, -4 * s);
  ctx.quadraticCurveTo(-2 * s, -17 * s, -13 * s, -15 * s);
  ctx.lineTo(-8 * s, -5 * s);
  ctx.lineTo(-12 * s, 0);
  ctx.lineTo(-8 * s, 5 * s);
  ctx.lineTo(-13 * s, 15 * s);
  ctx.quadraticCurveTo(-2 * s, 17 * s, 4 * s, 4 * s);
  ctx.closePath();
}

export function drawShip(ctx, ship, p, zoom, time, flare = 0) {
  const s = Math.max(0.85, zoom) * 1.05;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const length = (ship.boosting ? 34 : 20) * s * (0.85 + Math.sin(time * 40) * 0.15);
    const flame = ctx.createLinearGradient(-10 * s, 0, -10 * s - length, 0);
    flame.addColorStop(0, ship.boosting ? '#e8fbff' : '#fff1c0');
    flame.addColorStop(0.4, ship.boosting ? '#5fd0ff' : '#ff9a3c');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9 * s, -4 * s);
    ctx.lineTo(-10 * s - length, 0);
    ctx.lineTo(-9 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(160, 220, 255, 0.8)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(10 * s, side * 6 * s, 3 * s + Math.sin(time * 50) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  mothPath(ctx, s);
  const hull = ctx.createLinearGradient(0, -16 * s, 0, 16 * s);
  hull.addColorStop(0, '#2f8f9d');
  hull.addColorStop(0.5, '#d9e6ea');
  hull.addColorStop(1, '#2f8f9d');
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = '#0d2a33';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Wing veins and the amber sensor eye that gives the Moth its look.
  ctx.strokeStyle = 'rgba(13, 42, 51, 0.6)';
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-2 * s, side * 3 * s);
    ctx.lineTo(-10 * s, side * 13 * s);
    ctx.stroke();
  }
  ctx.fillStyle = flare > 0 ? '#ffffff' : '#ffb347';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(7 * s, 0, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawTrail(ctx, ship, camera) {
  const n = ship.trail.length;
  for (let k = 0; k < n; k += 1) {
    const point = ship.trail[k];
    const p = toScreen(camera, point.x, point.y);
    const age = k / n;
    ctx.fillStyle = point.hot ? `rgba(255, 179, 71, ${0.12 + age * 0.55})` : `rgba(127, 216, 255, ${0.08 + age * 0.4})`;
    const size = 1 + age * 2;
    ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
  }
}

export function drawSparks(ctx, sparks, camera) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const spark of sparks) {
    if (!inView(camera, spark.x, spark.y, 4)) continue;
    const p = toScreen(camera, spark.x, spark.y);
    ctx.globalAlpha = Math.max(0, spark.life / spark.max);
    ctx.fillStyle = spark.colour;
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  }
  ctx.restore();
}

/** Where the skiff will be in two seconds if nothing changes: the drift you are committed to. */
export function drawDriftMarker(ctx, ship, camera) {
  if (speedOf(ship) < 15) return;
  const from = toScreen(camera, ship.x, ship.y);
  const to = toScreen(camera, ship.x + ship.vx * 2, ship.y + ship.vy * 2);
  ctx.strokeStyle = 'rgba(127, 216, 255, 0.45)';
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(127, 216, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(to.x, to.y, 4, 0, Math.PI * 2);
  ctx.stroke();
}

/** The scan: a beam from the skiff, ripples over the site and a ring that fills as it reads. */
export function drawScan(ctx, ship, body, progress, camera, time) {
  const from = toScreen(camera, ship.x, ship.y);
  const at = toScreen(camera, body.x, body.y);
  const r = body.kind === 'nebula' ? 40 : body.r * camera.zoom + 8;
  const beam = ctx.createLinearGradient(from.x, from.y, at.x, at.y);
  beam.addColorStop(0, 'rgba(98, 240, 230, 0.75)');
  beam.addColorStop(1, 'rgba(98, 240, 230, 0.12)');
  ctx.strokeStyle = beam;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(at.x, at.y);
  ctx.stroke();
  for (let k = 0; k < 3; k += 1) {
    const phase = (time * 1.6 + k / 3) % 1;
    ctx.strokeStyle = `rgba(98, 240, 230, ${0.6 * (1 - phase)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r + phase * 50, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(10, 30, 40, 0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#62f0e6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
  ctx.stroke();
  ctx.fillStyle = '#62f0e6';
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.floor(progress * 100)}%`, at.x, at.y - r - 14);
}

export function drawHeatWash(ctx, heat, camera) {
  if (heat <= 0) return;
  const w = camera.viewWidth;
  const h = camera.viewHeight;
  const wash = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
  wash.addColorStop(0, 'rgba(255,60,20,0)');
  wash.addColorStop(1, `rgba(255,60,20,${Math.min(0.55, heat * 0.7)})`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
}

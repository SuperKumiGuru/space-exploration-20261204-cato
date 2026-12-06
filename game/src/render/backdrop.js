// The deep backdrop behind the Reach: a blue-black wash, three layers of parallax stars hashed from
// their tile (so they never need storing) and a few far dust clouds that drift slowest of all.
import { hash2 } from '../random.js';

const LAYERS = [
  { parallax: 0.08, tile: 180, count: 7, size: 0.8, alpha: 0.45 },
  { parallax: 0.2, tile: 220, count: 5, size: 1.2, alpha: 0.65 },
  { parallax: 0.45, tile: 300, count: 3, size: 1.7, alpha: 0.9 },
];
const STAR_TINTS = ['#ffffff', '#cfe0ff', '#ffe9c4', '#ffd0d0', '#d8fff4'];
const DUST = [
  { x: 0.2, y: 0.3, r: 520, colour: 'rgba(84, 52, 160, 0.16)' },
  { x: 0.75, y: 0.65, r: 640, colour: 'rgba(24, 120, 140, 0.13)' },
  { x: 0.5, y: 0.1, r: 420, colour: 'rgba(160, 60, 90, 0.10)' },
];

export function drawBackdrop(ctx, camera, time) {
  const w = camera.viewWidth;
  const h = camera.viewHeight;
  const wash = ctx.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, '#070a16');
  wash.addColorStop(1, '#0b0f22');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  for (const dust of DUST) {
    const span = 2400;
    const x = ((dust.x * span - camera.x * 0.05) % span + span) % span - span / 4;
    const y = ((dust.y * span - camera.y * 0.05) % span + span) % span - span / 4;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, dust.r);
    glow.addColorStop(0, dust.colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - dust.r, y - dust.r, dust.r * 2, dust.r * 2);
  }

  for (let l = 0; l < LAYERS.length; l += 1) {
    const layer = LAYERS[l];
    const ox = camera.x * layer.parallax;
    const oy = camera.y * layer.parallax;
    const c0 = Math.floor((ox - w / 2) / layer.tile) - 1;
    const c1 = Math.floor((ox + w / 2) / layer.tile) + 1;
    const r0 = Math.floor((oy - h / 2) / layer.tile) - 1;
    const r1 = Math.floor((oy + h / 2) / layer.tile) + 1;
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        for (let k = 0; k < layer.count; k += 1) {
          const seed = k * 7919 + l * 104729;
          const sx = (col + hash2(col * 3 + seed, row)) * layer.tile - ox + w / 2;
          const sy = (row + hash2(col, row * 5 + seed)) * layer.tile - oy + h / 2;
          const pick = hash2(col + seed, row - seed);
          const twinkle = 0.75 + 0.25 * Math.sin(time * (1 + pick * 3) + pick * 40);
          ctx.globalAlpha = layer.alpha * twinkle;
          ctx.fillStyle = STAR_TINTS[Math.floor(pick * STAR_TINTS.length)];
          const size = layer.size * (0.6 + pick);
          ctx.fillRect(sx, sy, size, size);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

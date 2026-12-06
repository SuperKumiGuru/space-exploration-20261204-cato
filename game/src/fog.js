// The sector chart's fog: a grid of cells that lift as the skiff's sensors sweep past, or all at
// once in a circle when a survey chart is recovered from a living world or a wreck.
import { FOG_CELL, SECTOR } from './config.js';

export function createFog() {
  const cols = Math.ceil(SECTOR.width / FOG_CELL);
  const rows = Math.ceil(SECTOR.height / FOG_CELL);
  return { cols, rows, seen: new Uint8Array(cols * rows), count: 0 };
}

export function revealAround(fog, x, y, radius) {
  const c0 = Math.max(0, Math.floor((x - radius) / FOG_CELL));
  const c1 = Math.min(fog.cols - 1, Math.floor((x + radius) / FOG_CELL));
  const r0 = Math.max(0, Math.floor((y - radius) / FOG_CELL));
  const r1 = Math.min(fog.rows - 1, Math.floor((y + radius) / FOG_CELL));
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      const cx = (col + 0.5) * FOG_CELL;
      const cy = (row + 0.5) * FOG_CELL;
      const index = row * fog.cols + col;
      if (!fog.seen[index] && Math.hypot(cx - x, cy - y) <= radius) {
        fog.seen[index] = 1;
        fog.count += 1;
      }
    }
  }
}

export function isSeen(fog, x, y) {
  const col = Math.floor(x / FOG_CELL);
  const row = Math.floor(y / FOG_CELL);
  if (col < 0 || row < 0 || col >= fog.cols || row >= fog.rows) return false;
  return fog.seen[row * fog.cols + col] === 1;
}

/** The share of the Reach charted so far, 0..1. */
export function chartedShare(fog) {
  return fog.count / fog.seen.length;
}

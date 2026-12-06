// A simple autopilot that flies the real flight model: it wants a velocity pointing at the target,
// fast when far and slowing to a stop as it nears, swings the nose toward the difference between
// that and the drift it has, burns when lined up, and brakes when it is coming in too hot. It holds
// the scanner on, so anything that drifts into range on the way is read too. The screenshot scenes
// use it to play the game forward; it is never used while a person flies.
import { SHIP } from './config.js';
import { inScanRange } from './scanner.js';
import { speedOf } from './ship.js';

const CRUISE = 330;

export function autopilot(state, body) {
  const { ship } = state;
  const dx = body.x - ship.x;
  const dy = body.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const standoff = body.kind === 'nebula' ? 0 : body.r + 120;
  const room = Math.max(0, distance - standoff);
  const wanted = Math.min(CRUISE, Math.sqrt(2 * SHIP.brake * 0.7 * room));
  const ex = (dx / (distance || 1)) * wanted - ship.vx;
  const ey = (dy / (distance || 1)) * wanted - ship.vy;
  const error = Math.hypot(ex, ey);
  const aim = Math.atan2(ey, ex);
  const off = Math.abs(Math.atan2(Math.sin(aim - ship.angle), Math.cos(aim - ship.angle)));
  const speed = speedOf(ship);
  return {
    turn: 0,
    aim: error > 8 ? aim : null,
    thrust: error > 25 && off < 0.35,
    boost: false,
    brake: speed > wanted + 40 || (inScanRange(ship, body) && speed > 30),
    scan: true,
  };
}

export function arrived(state, body) {
  return inScanRange(state.ship, body) && speedOf(state.ship) < 60;
}

// The survey skiff Moth: its flight model (turn, thrust, boost, retro brake and a slow drag),
// its fuel tank and hull, and the drift trail it leaves so a player can read momentum at a glance.
import { RELAY, SECTOR, SHIP } from './config.js';

export const TRAIL_LENGTH = 90;
const TRAIL_EVERY = 0.08;

export function createShip() {
  return {
    x: RELAY.x + 70,
    y: RELAY.y - 10,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    boosting: false,
    braking: false,
    trail: [],
    trailClock: 0,
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Swing the nose by the turn input, or toward the mouse's aim angle when there is one. */
export function turnShip(ship, controls, dt) {
  let turn = controls.turn;
  if (controls.aim !== null && controls.aim !== undefined) {
    const delta = wrapAngle(controls.aim - ship.angle);
    turn = Math.max(-1, Math.min(1, delta * 4));
  }
  ship.angle = wrapAngle(ship.angle + turn * SHIP.turnRate * dt);
}

/**
 * One step of flight. `controls` holds turn (-1..1), thrust, boost and brake flags, and an
 * optional `aim` angle that the nose swings toward (mouse steering). Returns the fuel burned.
 */
export function flyShip(ship, controls, dt) {
  turnShip(ship, controls, dt);

  const hasFuel = ship.fuel > 0;
  ship.thrusting = hasFuel && controls.thrust;
  ship.boosting = ship.thrusting && controls.boost;
  ship.braking = hasFuel && controls.brake && speedOf(ship) > 1;
  let burned = 0;

  if (ship.thrusting) {
    const force = SHIP.thrust * (ship.boosting ? SHIP.boostFactor : 1);
    ship.vx += Math.cos(ship.angle) * force * dt;
    ship.vy += Math.sin(ship.angle) * force * dt;
    burned += (ship.boosting ? SHIP.burnBoost : SHIP.burnThrust) * dt;
  }
  if (ship.braking) {
    const speed = speedOf(ship);
    const shed = Math.min(speed, SHIP.brake * dt);
    ship.vx -= (ship.vx / speed) * shed;
    ship.vy -= (ship.vy / speed) * shed;
    burned += SHIP.burnBrake * dt;
  }

  const drag = 1 - SHIP.drag * dt;
  ship.vx *= drag;
  ship.vy *= drag;
  const cap = ship.boosting ? SHIP.maxBoostSpeed : SHIP.maxSpeed;
  const speed = speedOf(ship);
  if (speed > cap) {
    // Over the cap the excess bleeds off gently rather than hitting a wall.
    const target = Math.max(cap, speed - 260 * dt);
    ship.vx *= target / speed;
    ship.vy *= target / speed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach's edge is a soft wall: the skiff bounces back in, slowed.
  if (ship.x < 40 || ship.x > SECTOR.width - 40) {
    ship.x = Math.max(40, Math.min(SECTOR.width - 40, ship.x));
    ship.vx *= -0.4;
  }
  if (ship.y < 40 || ship.y > SECTOR.height - 40) {
    ship.y = Math.max(40, Math.min(SECTOR.height - 40, ship.y));
    ship.vy *= -0.4;
  }

  ship.fuel = Math.max(0, ship.fuel - burned);
  ship.trailClock += dt;
  if (ship.trailClock >= TRAIL_EVERY) {
    ship.trailClock = 0;
    ship.trail.push({ x: ship.x, y: ship.y, hot: ship.thrusting });
    if (ship.trail.length > TRAIL_LENGTH) ship.trail.shift();
  }
  return burned;
}

/** Hull damage, clamped at zero; returns true when this blow breached the hull. */
export function damageShip(ship, amount) {
  const before = ship.hull;
  ship.hull = Math.max(0, ship.hull - amount);
  return before > 0 && ship.hull === 0;
}

export function refuel(ship, amount) {
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + amount);
}

export function repair(ship, amount) {
  ship.hull = Math.min(SHIP.hullMax, ship.hull + amount);
}

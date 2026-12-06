// The game's state and its rules, one fixed step at a time: flight, the mission clock, the chart's
// fog, star heat and belt rocks, gas-giant scooping, wormhole crossings, docking at the relay to
// bank data, scanning, and the four ways a survey ends (home in time, recalled, breached, stranded)
// plus the fifth, best one: waking the Lantern.
import { HAZARD, MISSION, RELAY, SCAN, SCOOP, SHIP } from './config.js';
import { createGalaxy, moveRocks, placeBody } from './galaxy.js';
import { createFog, revealAround } from './fog.js';
import { addNote, createLogbook, expireCards, KIND_COLOURS } from './logbook.js';
import { completeScan, scanCandidate, scanSeconds } from './scanner.js';
import { createShip, damageShip, flyShip, refuel, repair, speedOf, turnShip } from './ship.js';
import { createRandom } from './random.js';

export const EV_SCANNING = 1;
export const EV_DISCOVERY = 2;
export const EV_DOCK = 4;
export const EV_HIT = 8;
export const EV_HEAT = 16;
export const EV_WARP = 32;
export const EV_OVER = 64;
export const EV_SCOOP = 128;
export const EV_DENIED = 256;
export const EV_LOW_FUEL = 512;

export const ENDINGS = {
  lantern: { title: 'THE LANTERN IS LIT', text: 'Its beam carried every byte of your survey home to Tolla.', keepsCarried: true },
  complete: { title: 'SURVEY COMPLETE', text: 'Tolla jumped home with the Moth safe in her cradle.', keepsCarried: true },
  recalled: { title: 'LEFT BEHIND', text: 'The relay jumped without you. Unbanked data was lost.', keepsCarried: false },
  breach: { title: 'HULL BREACH', text: 'The Moth broke apart. Unbanked data was lost.', keepsCarried: false },
  stranded: { title: 'STRANDED', text: 'Dry tanks, nothing to scoop. A distress buoy is all that flies.', keepsCarried: false },
};

/** A world for one seed: `state` is everything drawn, `reset()` starts over, `step()` advances. */
export function createWorld(seed) {
  const world = { state: null, reset, step };

  function reset() {
    const random = createRandom(seed);
    const galaxy = createGalaxy(random);
    const fog = createFog();
    const ship = createShip();
    const state = {
      seed, random, galaxy, fog, ship,
      time: 0,
      day: 0,
      daysLeft: MISSION.days,
      logbook: createLogbook(),
      carried: 0,
      banked: 0,
      shards: 0,
      target: galaxy.firstShard.id,
      scan: { id: null, progress: 0, blocked: null },
      docked: true,
      dockLatch: true,
      warpCooldown: 0,
      strandedClock: 0,
      scooping: false,
      heat: 0,
      farthest: 0,
      sparks: [],
      fogClock: 0,
      over: null,
    };
    galaxy.firstShard.marked = true;
    revealAround(fog, RELAY.x, RELAY.y, SCAN.sensorRadius + 300);
    revealAround(fog, galaxy.firstShard.x, galaxy.firstShard.y, 350);
    addNote(state.logbook, 0, 'Tolla briefing: a Lantern shard was sighted east', KIND_COLOURS.shard);
    world.state = state;
    return state;
  }

  function spark(state, x, y, vx, vy, life, colour) {
    state.sparks.push({ x, y, vx, vy, life, max: life, colour });
  }

  function exhaust(state) {
    const { ship, random } = state;
    const back = ship.angle + Math.PI;
    const count = ship.boosting ? 3 : 1;
    for (let k = 0; k < count; k += 1) {
      const spread = random.range(-0.35, 0.35);
      const speed = random.range(90, 170) * (ship.boosting ? 1.5 : 1);
      spark(state, ship.x + Math.cos(back) * 14, ship.y + Math.sin(back) * 14,
        ship.vx + Math.cos(back + spread) * speed, ship.vy + Math.sin(back + spread) * speed,
        random.range(0.25, 0.5), ship.boosting ? '#9fe6ff' : '#ffb347');
    }
  }

  function burst(state, x, y, colour, count) {
    for (let k = 0; k < count; k += 1) {
      const angle = state.random.range(0, Math.PI * 2);
      const speed = state.random.range(40, 220);
      spark(state, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, state.random.range(0.3, 0.8), colour);
    }
  }

  function moveSparks(state, dt) {
    for (const s of state.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    state.sparks = state.sparks.filter((s) => s.life > 0);
  }

  function dock(state) {
    const { ship } = state;
    state.docked = true;
    state.dockLatch = true;
    ship.vx = 0;
    ship.vy = 0;
    const banked = state.carried;
    state.banked += banked;
    state.carried = 0;
    refuel(ship, SHIP.fuelMax);
    repair(ship, SHIP.hullMax);
    addNote(state.logbook, state.day, banked > 0 ? `Docked at Tolla: ${banked} data banked, tanks full` : 'Docked at Tolla: tanks full, hull patched', KIND_COLOURS.relay);
  }

  function hazards(state, dt) {
    const { ship, galaxy } = state;
    let events = 0;
    state.heat = 0;
    for (const body of galaxy.bodies) {
      if (body.kind !== 'star') continue;
      const distance = Math.hypot(body.x - ship.x, body.y - ship.y);
      const edge = body.r * HAZARD.coronaFactor;
      if (distance < edge) {
        const depth = 1 - distance / edge;
        state.heat = Math.max(state.heat, depth);
        if (damageShip(ship, HAZARD.coronaDamage * (0.4 + depth * 3) * dt)) events |= EV_HIT;
        events |= EV_HEAT;
      }
    }
    for (const rock of galaxy.rocks) {
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const distance = Math.hypot(dx, dy);
      const reach = rock.r + 10;
      if (distance >= reach || distance === 0) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      const into = -(ship.vx * nx + ship.vy * ny);
      ship.x = rock.x + nx * reach;
      ship.y = rock.y + ny * reach;
      if (into > 0) {
        ship.vx += nx * into * (1 + HAZARD.rockBounce);
        ship.vy += ny * into * (1 + HAZARD.rockBounce);
        rock.vx -= nx * into * 0.3;
        rock.vy -= ny * into * 0.3;
        damageShip(ship, Math.max(2, into * HAZARD.rockDamage));
        burst(state, ship.x - nx * 10, ship.y - ny * 10, '#ffd0a0', 10);
        events |= EV_HIT;
      }
    }
    return events;
  }

  function scoop(state, dt) {
    const { ship, galaxy } = state;
    state.scooping = false;
    if (speedOf(ship) > SCOOP.maxSpeed || ship.fuel >= SHIP.fuelMax) return 0;
    for (const body of galaxy.bodies) {
      if (body.type !== 'gas' || !body.scanned) continue;
      const distance = Math.hypot(body.x - ship.x, body.y - ship.y);
      if (distance > body.r * SCOOP.minFactor && distance < body.r * SCOOP.maxFactor) {
        refuel(ship, SCOOP.rate * dt);
        state.scooping = true;
        return EV_SCOOP;
      }
    }
    return 0;
  }

  function wormholes(state) {
    const { ship, galaxy } = state;
    if (state.warpCooldown > 0) return 0;
    for (const body of galaxy.bodies) {
      if (body.kind !== 'wormhole' || !body.scanned) continue;
      if (Math.hypot(body.x - ship.x, body.y - ship.y) > body.r * 0.8) continue;
      const twin = galaxy.bodies.find((other) => other.id === body.twin);
      const speed = Math.max(60, speedOf(ship));
      const heading = Math.atan2(ship.vy, ship.vx);
      ship.x = twin.x + Math.cos(heading) * (twin.r + 30);
      ship.y = twin.y + Math.sin(heading) * (twin.r + 30);
      ship.vx = Math.cos(heading) * speed;
      ship.vy = Math.sin(heading) * speed;
      ship.trail.length = 0;
      state.warpCooldown = 2;
      revealAround(state.fog, twin.x, twin.y, SCAN.sensorRadius);
      burst(state, ship.x, ship.y, '#62f0e6', 24);
      addNote(state.logbook, state.day, `Crossed the ${body.name.split(' (')[0]}`, KIND_COLOURS.wormhole);
      return EV_WARP;
    }
    return 0;
  }

  function scanning(state, controls, dt) {
    const scan = state.scan;
    if (!controls.scan) {
      scan.blocked = null;
      scan.progress = Math.max(0, scan.progress - dt * 2);
      if (scan.progress === 0) scan.id = null;
      return 0;
    }
    const body = scanCandidate(state);
    if (!body || body.id === scan.blocked) {
      scan.progress = Math.max(0, scan.progress - dt * 2);
      return 0;
    }
    if (scan.id !== body.id) {
      scan.id = body.id;
      scan.progress = 0;
    }
    scan.progress += dt / scanSeconds(body);
    if (scan.progress < 1) return EV_SCANNING;
    scan.progress = 0;
    scan.id = null;
    if (!completeScan(state, body)) {
      scan.blocked = body.id;
      return EV_DENIED;
    }
    burst(state, body.x, body.y, KIND_COLOURS[body.type] ?? '#ffffff', 18);
    if (body.kind === 'lantern') finish(state, 'lantern');
    return EV_DISCOVERY;
  }

  function finish(state, reason) {
    const ending = ENDINGS[reason];
    if (ending.keepsCarried) state.banked += state.carried;
    state.lost = ending.keepsCarried ? 0 : state.carried;
    state.carried = 0;
    state.over = { reason, ...ending, score: state.banked };
  }

  /** Advance `dt` seconds under `controls`; returns the EV_* flags of what happened. */
  function step(dt, controls) {
    const state = world.state;
    if (state.over) return 0;
    const { ship, galaxy } = state;
    let events = 0;
    state.time += dt;
    state.day = state.time / MISSION.secondsPerDay;
    state.daysLeft -= dt / MISSION.secondsPerDay;
    state.warpCooldown = Math.max(0, state.warpCooldown - dt);
    for (const body of galaxy.bodies) placeBody(body, state.time);
    moveRocks(galaxy.rocks, state.time, dt);

    if (state.docked) {
      ship.x = RELAY.x + 70;
      ship.y = RELAY.y - 10;
      turnShip(ship, controls, dt);
      if (controls.thrust) state.docked = false;
    }
    if (!state.docked) {
      const fuelBefore = ship.fuel;
      flyShip(ship, controls, dt);
      if (ship.thrusting) exhaust(state);
      if (fuelBefore >= 25 && ship.fuel < 25) events |= EV_LOW_FUEL;
    }

    const toRelay = Math.hypot(ship.x - RELAY.x, ship.y - RELAY.y);
    if (state.dockLatch && toRelay > RELAY.dockRange * 1.6) state.dockLatch = false;
    if (!state.docked && !state.dockLatch && toRelay < RELAY.dockRange && speedOf(ship) < RELAY.dockSpeed) {
      dock(state);
      events |= EV_DOCK;
    }

    state.fogClock += dt;
    if (state.fogClock > 0.15) {
      state.fogClock = 0;
      revealAround(state.fog, ship.x, ship.y, SCAN.sensorRadius);
    }

    events |= hazards(state, dt);
    events |= scoop(state, dt);
    events |= wormholes(state);
    events |= scanning(state, controls, dt);
    state.farthest = Math.max(state.farthest, toRelay);
    moveSparks(state, dt);
    expireCards(state.logbook, state.time);

    const stuck = ship.fuel <= 0 && !state.docked && !state.scooping && speedOf(ship) < 25;
    state.strandedClock = stuck ? state.strandedClock + dt : 0;

    if (!state.over) {
      if (ship.hull <= 0) finish(state, 'breach');
      else if (state.daysLeft <= 0) finish(state, state.docked ? 'complete' : 'recalled');
      else if (state.strandedClock > MISSION.strandedSeconds) finish(state, 'stranded');
    }
    if (state.over) events |= EV_OVER;
    return events;
  }

  reset();
  return world;
}

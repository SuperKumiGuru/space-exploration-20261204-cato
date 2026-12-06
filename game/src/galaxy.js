// Builds the Ashveil Reach from a seed: star systems with orbiting worlds, asteroid belts full of
// drifting rocks, wrecks, nebula veils, paired wormholes, the three Lantern shards and the Lantern
// itself, deep in the east. Sites further from the relay are richer, rarer and more dangerous.
import { RELAY, SECTOR, VALUE, DISTANCE_BONUS } from './config.js';
import { createNamers, planetName, starName } from './names.js';

export const STAR_TYPES = {
  amber: { label: 'Amber dwarf', core: '#ffd48a', glow: '#ff9a3c', radius: [34, 46] },
  white: { label: 'White star', core: '#f4f7ff', glow: '#9fc4ff', radius: [38, 52] },
  blue: { label: 'Blue giant', core: '#d8ecff', glow: '#4b8dff', radius: [54, 70] },
  red: { label: 'Red giant', core: '#ffb39a', glow: '#e0452f', radius: [58, 76] },
};

export const PLANET_TYPES = {
  rocky: { label: 'Rocky world', base: '#9b8b7a', dark: '#4a3f36', accent: '#c9b8a3', radius: [20, 30] },
  lava: { label: 'Molten world', base: '#7a2a1c', dark: '#2b0d08', accent: '#ff7b2e', radius: [20, 30] },
  ice: { label: 'Ice world', base: '#bfe6f2', dark: '#4f7d93', accent: '#ffffff', radius: [22, 34] },
  ocean: { label: 'Ocean world', base: '#2f6fc0', dark: '#0d2650', accent: '#e9f6ff', radius: [28, 38] },
  verdant: { label: 'Living world', base: '#3c9a5a', dark: '#10331f', accent: '#cfe9a8', radius: [28, 38] },
  gas: { label: 'Gas giant', base: '#d39b5c', dark: '#5a3418', accent: '#f6dcb0', radius: [48, 66] },
};

/** How far from the relay a point is, as a value multiplier: 1 at home, more out east. */
export function distanceMultiplier(x, y) {
  return 1 + Math.hypot(x - RELAY.x, y - RELAY.y) / DISTANCE_BONUS;
}

/** Where an orbiting body is at `time` seconds; a fixed one stays put. */
export function placeBody(body, time) {
  if (!body.orbit) return;
  const o = body.orbit;
  const angle = o.angle + o.speed * time;
  body.x = o.cx + Math.cos(angle) * o.radius;
  body.y = o.cy + Math.sin(angle) * o.radius;
}

function farEnough(points, x, y, gap) {
  for (const p of points) if (Math.hypot(p.x - x, p.y - y) < gap) return false;
  return true;
}

/** A free point in the box, `gap` from every point already taken; the last try wins if none fits. */
function freePoint(random, taken, box, gap) {
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    x = random.range(box.x0, box.x1);
    y = random.range(box.y0, box.y1);
    if (farEnough(taken, x, y, gap)) break;
  }
  return { x, y };
}

function planetTypeFor(random, index, depth) {
  const roll = random.next();
  if (index === 0) return roll < 0.55 ? 'lava' : 'rocky';
  if (roll < 0.22) return 'gas';
  if (roll < 0.38) return 'ice';
  if (roll < 0.55) return 'rocky';
  if (roll < 0.75) return 'ocean';
  // Living worlds grow likelier with depth: the far Reach is where the life is.
  return random.chance(0.35 + depth * 0.5) ? 'verdant' : 'ocean';
}

/**
 * The whole sector for one seed: { bodies, rocks, relay, lantern }. Every body carries its kind,
 * type, name, position, radius, value and a `scanned` flag; rocks are the belts' hazards.
 */
export function createGalaxy(random) {
  const names = createNamers();
  const bodies = [];
  const rocks = [];
  const taken = [{ x: RELAY.x, y: RELAY.y }];
  let nextId = 1;
  const add = (body) => {
    const full = { id: nextId++, scanned: false, orbit: null, reveals: null, ...body };
    // The Lantern's prize is the same wherever it lies; everything else pays more the further out it is.
    const multiplier = full.kind === 'lantern' ? 1 : distanceMultiplier(full.x, full.y);
    full.value = Math.round((VALUE[full.type] ?? VALUE[full.kind] ?? 30) * multiplier);
    bodies.push(full);
    return full;
  };

  const relay = add({ kind: 'station', type: 'relay', name: 'Relay Tolla', x: RELAY.x, y: RELAY.y, r: 34, scanned: true });
  relay.value = 0;

  // Star systems: the first two sit close to home so the opening minute has somewhere to go.
  const systemCount = 24;
  for (let s = 0; s < systemCount; s += 1) {
    const box = s < 2
      ? { x0: RELAY.x + 700, x1: RELAY.x + 1500, y0: RELAY.y - 1200, y1: RELAY.y + 1200 }
      : { x0: 500, x1: SECTOR.width - 900, y0: 400, y1: SECTOR.height - 400 };
    const at = freePoint(random, taken, box, s < 2 ? 900 : 860);
    taken.push(at);
    const depth = Math.min(1, at.x / SECTOR.width);
    const typeKey = depth > 0.6 && random.chance(0.45) ? random.pick(['blue', 'red']) : random.pick(['amber', 'amber', 'white', 'red', 'blue']);
    const kind = STAR_TYPES[typeKey];
    const name = starName(random);
    const star = add({ kind: 'star', type: 'star', starType: typeKey, name, x: at.x, y: at.y, r: random.range(kind.radius[0], kind.radius[1]) });
    const planets = random.int(1, depth > 0.5 ? 4 : 3);
    let orbitRadius = star.r + random.range(110, 150);
    for (let p = 0; p < planets; p += 1) {
      const type = planetTypeFor(random, p, depth);
      const look = PLANET_TYPES[type];
      const r = random.range(look.radius[0], look.radius[1]);
      const planet = add({
        kind: 'planet', type, name: planetName(name, p), star: star.id, r,
        x: at.x + orbitRadius, y: at.y,
        ringed: type === 'gas' && random.chance(0.55),
        hue: random.range(-14, 14),
        detail: Math.floor(random.next() * 1e9),
        orbit: { cx: at.x, cy: at.y, radius: orbitRadius, angle: random.range(0, Math.PI * 2), speed: random.range(0.035, 0.085) * (random.chance(0.5) ? 1 : -1) * (300 / (orbitRadius + 200)) },
      });
      placeBody(planet, 0);
      orbitRadius += r * 2 + random.range(95, 150);
    }
  }

  // Asteroid belts: a scannable heart and a swarm of rocks that circle it slowly.
  for (let f = 0; f < 7; f += 1) {
    const at = freePoint(random, taken, { x0: 1500, x1: SECTOR.width - 600, y0: 350, y1: SECTOR.height - 350 }, 520);
    taken.push(at);
    const field = add({ kind: 'field', type: 'field', name: `The ${names.belt(random)}`, x: at.x, y: at.y, r: 26 });
    const count = random.int(16, 26);
    for (let k = 0; k < count; k += 1) {
      const radius = random.range(60, 300);
      rocks.push({
        field: field.id, r: random.range(7, 20), x: 0, y: 0, vx: 0, vy: 0,
        spin: random.range(-1, 1), shape: Math.floor(random.next() * 1e9),
        orbit: { cx: at.x, cy: at.y, radius, angle: random.range(0, Math.PI * 2), speed: random.range(0.05, 0.12) * (40 / Math.sqrt(radius)) },
      });
    }
  }

  for (let w = 0; w < 6; w += 1) {
    const at = freePoint(random, taken, { x0: 1400, x1: SECTOR.width - 500, y0: 300, y1: SECTOR.height - 300 }, 480);
    taken.push(at);
    add({ kind: 'derelict', type: 'derelict', name: `Wreck of the ${names.wreck(random)}`, x: at.x, y: at.y, r: 18, angle: random.range(0, Math.PI * 2) });
  }

  for (let n = 0; n < 4; n += 1) {
    const at = freePoint(random, taken, { x0: 1800, x1: SECTOR.width - 800, y0: 600, y1: SECTOR.height - 600 }, 400);
    add({ kind: 'nebula', type: 'nebula', name: `The ${names.veil(random)} Veil`, x: at.x, y: at.y, r: random.range(420, 640), tint: random.pick(['#7a4dff', '#1fb7a6', '#d0457a', '#4f86ff']) });
  }

  // Wormholes come in pairs: one mouth in the near Reach, its twin far out east.
  for (let g = 0; g < 2; g += 1) {
    const gate = names.gate(random);
    const near = freePoint(random, taken, { x0: 1500, x1: 3000, y0: 500, y1: SECTOR.height - 500 }, 420);
    taken.push(near);
    const far = freePoint(random, taken, { x0: 4600, x1: SECTOR.width - 700, y0: 500, y1: SECTOR.height - 500 }, 420);
    taken.push(far);
    const a = add({ kind: 'wormhole', type: 'wormhole', name: `${gate} Gate (west mouth)`, x: near.x, y: near.y, r: 30 });
    const b = add({ kind: 'wormhole', type: 'wormhole', name: `${gate} Gate (east mouth)`, x: far.x, y: far.y, r: 30 });
    a.twin = b.id;
    b.twin = a.id;
  }

  // The Lantern's three shards lead, each to the next, from the middle Reach to its far edge.
  const bands = [[2300, 3300], [3900, 4900], [5300, 6200]];
  const shards = bands.map(([x0, x1], index) => {
    const at = freePoint(random, taken, { x0, x1, y0: 500, y1: SECTOR.height - 500 }, 500);
    taken.push(at);
    return add({ kind: 'anomaly', type: 'shard', name: `Lantern shard ${['I', 'II', 'III'][index]}`, x: at.x, y: at.y, r: 20, order: index });
  });
  const lanternAt = freePoint(random, taken, { x0: 6500, x1: SECTOR.width - 260, y0: 700, y1: SECTOR.height - 700 }, 500);
  const lantern = add({ kind: 'lantern', type: 'lantern', name: 'The Lantern', x: lanternAt.x, y: lanternAt.y, r: 46 });
  shards.forEach((shard, index) => { shard.reveals = index < 2 ? shards[index + 1].id : lantern.id; });

  return { bodies, rocks, relay, lantern, shards, firstShard: shards[0] };
}

/** Rocks circle their belt's heart; a knocked rock carries its own drift on top of that. */
export function moveRocks(rocks, time, dt) {
  for (const rock of rocks) {
    const o = rock.orbit;
    rock.vx *= 1 - 0.6 * dt;
    rock.vy *= 1 - 0.6 * dt;
    o.cx += rock.vx * dt;
    o.cy += rock.vy * dt;
    const angle = o.angle + o.speed * time;
    rock.x = o.cx + Math.cos(angle) * o.radius;
    rock.y = o.cy + Math.sin(angle) * o.radius;
  }
}

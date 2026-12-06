// Scanning: which site the skiff can scan from where it is, how long the scan takes, and what a
// finished scan pays and changes. Most discoveries change the next move: a living world lifts the
// chart's fog, ice stretches life support, a gas giant opens its scoop lanes, a wreck's nav log
// marks a far site, a wormhole's twin is charted, and each Lantern shard points to the next.
import { SCAN } from './config.js';
import { PLANET_TYPES, STAR_TYPES } from './galaxy.js';
import { addEntry, addNote, KIND_COLOURS } from './logbook.js';
import { revealAround } from './fog.js';
import { refuel, repair } from './ship.js';

export function inScanRange(ship, body) {
  const distance = Math.hypot(body.x - ship.x, body.y - ship.y);
  return body.kind === 'nebula' ? distance <= body.r : distance <= body.r + SCAN.reach;
}

export function scanSeconds(body) {
  return body.kind === 'anomaly' || body.kind === 'lantern' ? SCAN.anomalySeconds : SCAN.seconds;
}

/** The locked target when it is in range and unscanned, else the nearest unscanned site in range. */
export function scanCandidate(state) {
  const { ship, galaxy } = state;
  const locked = galaxy.bodies.find((body) => body.id === state.target);
  if (locked && !locked.scanned && inScanRange(ship, locked)) return locked;
  let best = null;
  let bestDistance = Infinity;
  for (const body of galaxy.bodies) {
    if (body.scanned || !inScanRange(ship, body)) continue;
    // A nebula is scanned from inside it, so a solid body in the same spot is preferred.
    const distance = Math.hypot(body.x - ship.x, body.y - ship.y) + (body.kind === 'nebula' ? 10000 : 0);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = body;
    }
  }
  return best;
}

/** The label a site shows in the log and on its tag once known. */
export function kindLabel(body) {
  if (body.kind === 'star') return STAR_TYPES[body.starType].label;
  if (body.kind === 'planet') return PLANET_TYPES[body.type].label;
  return {
    derelict: 'Derelict', field: 'Asteroid belt', nebula: 'Nebula', wormhole: 'Wormhole',
    anomaly: 'Lantern shard', lantern: 'Ancient beacon', station: 'Survey relay',
  }[body.kind] ?? body.kind;
}

function byId(state, id) {
  return state.galaxy.bodies.find((body) => body.id === id);
}

/** The richest unscanned site a wreck's nav log can point at: living worlds and gates first. */
function wreckLead(state, from) {
  const wanted = state.galaxy.bodies.filter((body) => !body.scanned && !body.marked && (body.type === 'verdant' || body.kind === 'wormhole' || body.type === 'ocean'));
  wanted.sort((a, b) => b.value - a.value + (Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)) * 0.01);
  return wanted[0] ?? null;
}

/**
 * Finish the scan of `body`: pay its data, apply what it reveals, add the log entry and its card.
 * Returns false (and logs why) when the site cannot be read yet: the Lantern before its shards.
 */
export function completeScan(state, body) {
  const day = state.day;
  if (body.kind === 'lantern' && state.shards < 3) {
    addNote(state.logbook, day, 'The Lantern is dark: three shards are needed to wake it', KIND_COLOURS.lantern);
    return false;
  }
  body.scanned = true;
  body.marked = false;
  state.carried += body.value;
  let note = '';
  switch (body.type) {
    case 'star':
      revealAround(state.fog, body.x, body.y, 1000);
      note = 'Spectrum logged: the system is charted';
      break;
    case 'rocky':
      note = 'Ore cores sampled';
      break;
    case 'lava':
      note = 'Mantle vents mapped';
      break;
    case 'ice':
      state.daysLeft += 1.5;
      note = 'Meltwater drawn: +1.5 days of life support';
      break;
    case 'ocean':
      revealAround(state.fog, body.x, body.y, SCAN.chartRadius);
      note = 'Buoy charts recovered: fog lifted nearby';
      break;
    case 'verdant':
      revealAround(state.fog, body.x, body.y, SCAN.chartRadius);
      state.daysLeft += 2;
      note = 'Biosphere logged! +2 days, charts recovered';
      break;
    case 'gas':
      note = 'Scoop lanes charted: drift slowly here to refuel';
      break;
    case 'derelict': {
      refuel(state.ship, 35);
      repair(state.ship, 25);
      const lead = wreckLead(state, body);
      if (lead) lead.marked = true;
      note = lead ? `Salvage +35 fuel, +25 hull. Nav log marks ${lead.name}` : 'Salvage +35 fuel, +25 hull';
      break;
    }
    case 'field':
      note = 'Rock drift charted';
      break;
    case 'nebula':
      note = 'Veil gases sampled';
      break;
    case 'wormhole': {
      const twin = byId(state, body.twin);
      twin.marked = !twin.scanned;
      revealAround(state.fog, twin.x, twin.y, 500);
      note = 'Throat stable: fly in to cross. Twin charted';
      break;
    }
    case 'shard': {
      state.shards += 1;
      const next = byId(state, body.reveals);
      next.marked = true;
      revealAround(state.fog, next.x, next.y, 450);
      note = next.kind === 'lantern' ? 'Three shards sing: the Lantern is found!' : `Its light points east to ${next.name}`;
      break;
    }
    case 'lantern':
      note = 'The Lantern wakes and carries your data home';
      break;
    default:
      break;
  }
  addEntry(state.logbook, { day, name: body.name, label: kindLabel(body), value: body.value, note, colour: KIND_COLOURS[body.type] ?? '#ffffff', kind: body.type }, state.time);
  return true;
}

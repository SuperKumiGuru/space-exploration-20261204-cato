// The screenshot scenes behind ?shot=survey|chart|title|end. Each one plays the real rules forward
// from a fresh sector, flown by the autopilot from target to target with the scanner held on, so
// every frame is what a survey of that seed really looks like, and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { autopilot, arrived } from './autopilot.js';
import { EV_DISCOVERY, EV_OVER } from './world.js';
import { SCREEN_CHART, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render/renderer.js';

const LEG_LIMIT = 40;

/** Fly to `body` and scan it; returns true if it was read. Stops early if the survey ends. */
function visit(world, body, stopAt = 1) {
  const state = world.state;
  state.target = body.id;
  for (let t = 0; t < LEG_LIMIT; t += STEP) {
    const events = world.step(STEP, autopilot(state, body));
    if (events & EV_OVER) return false;
    if (body.scanned) return true;
    if (stopAt < 1 && state.scan.id === body.id && state.scan.progress >= stopAt) return true;
    if (events & EV_DISCOVERY && body.scanned) return true;
    if (!arrived(state, body) && t > LEG_LIMIT - STEP) return false;
  }
  return false;
}

/** The nearest unscanned site of the wanted kinds, at most `within` units away. */
function nearest(state, kinds, within = Infinity) {
  let best = null;
  let bestDistance = within;
  for (const body of state.galaxy.bodies) {
    if (body.scanned || !kinds.includes(body.kind)) continue;
    const distance = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (distance < bestDistance) {
      best = body;
      bestDistance = distance;
    }
  }
  return best;
}

const SURVEY_KINDS = ['planet', 'star', 'derelict', 'wormhole', 'field'];
const SHOWPIECES = ['verdant', 'gas', 'ocean'];

/** The nearest unscanned living world, gas giant or ocean: the kind of place a surveyor flies for. */
function showpiece(state) {
  let best = null;
  let bestDistance = 2000;
  for (const body of state.galaxy.bodies) {
    if (body.scanned || !SHOWPIECES.includes(body.type)) continue;
    const distance = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (distance < bestDistance) {
      best = body;
      bestDistance = distance;
    }
  }
  return best;
}

/** Scan `count` sites, always the nearest one next, as a careful surveyor would. */
function survey(world, count) {
  for (let k = 0; k < count && !world.state.over; k += 1) {
    const next = nearest(world.state, SURVEY_KINDS);
    if (!next || !visit(world, next)) break;
  }
}

/** Stage the named scene in `world`; returns the screen to draw. */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'title') {
    for (let t = 0; t < 3; t += STEP) world.step(STEP, { turn: 0, thrust: false, brake: false, boost: false, scan: false });
    return SCREEN_TITLE;
  }
  if (name === 'chart') {
    survey(world, 6);
    visit(world, state.galaxy.shards[0]);
    survey(world, 5);
    // Plan the next leg: the shard the first one pointed to.
    state.target = state.galaxy.shards[1].id;
    return SCREEN_CHART;
  }
  if (name === 'end') {
    survey(world, 3);
    for (const shard of state.galaxy.shards) {
      if (!visit(world, shard)) break;
      survey(world, 1);
    }
    if (!state.over) visit(world, state.galaxy.lantern);
    for (let t = 0; t < 1.5; t += STEP) world.step(STEP, { turn: 0, thrust: false, brake: true, boost: false, scan: false });
    return state.over ? SCREEN_OVER : SCREEN_PLAY;
  }
  // survey: a run of scans, then the frame mid-scan of the next site while the last card shows.
  survey(world, 9);
  const next = showpiece(state) ?? nearest(state, SURVEY_KINDS);
  if (next) visit(world, next, 0.6);
  return SCREEN_PLAY;
}

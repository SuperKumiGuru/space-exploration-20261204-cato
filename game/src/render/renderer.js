// Puts a frame together: the view (backdrop, sites, skiff, effects, overlays) on the left, the
// instrument panel on the right, at the device's pixel ratio. It also answers what the mouse is
// pointing at, in the view or on the chart.
import { isSeen } from '../fog.js';
import { drawBackdrop } from './backdrop.js';
import { clearSprites, drawBodies } from './bodies.js';
import { createCamera, followShip, sizeCamera, toScreen, toWorld } from './camera.js';
import { drawCards, drawEdgeArrows, drawMinimap, drawPanel, drawReadout } from './hud.js';
import { chartBox, drawChart, drawGameOver, drawPaused, drawTitle } from './screens.js';
import { drawDriftMarker, drawHeatWash, drawScan, drawShip, drawSparks, drawTrail } from './ship-sprite.js';
import { SECTOR } from '../config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CHART = 'chart';
export const SCREEN_OVER = 'over';

const MINIMAP = { w: 210, h: 122 };
const TITLE_ZOOM = 0.6;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = createCamera();
  let width = 0;
  let height = 0;
  let snapNext = true;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sizeCamera(camera, width, height);
  }

  /**
   * The title's shot: Tolla with the Moth in her cradle and the nearest star system beyond, both
   * pulled back into the right of the view so the words on the left stay clear.
   */
  function frameTitle(state) {
    const { ship } = state;
    let star = null;
    for (const body of state.galaxy.bodies) {
      if (body.kind !== 'star') continue;
      if (!star || Math.hypot(body.x - ship.x, body.y - ship.y) < Math.hypot(star.x - ship.x, star.y - ship.y)) star = body;
    }
    const w = camera.viewWidth;
    const span = star ? Math.hypot(star.x - ship.x, star.y - ship.y) + 500 : 800;
    camera.zoom = Math.min(TITLE_ZOOM, (w * 0.5) / span, (camera.viewHeight * 0.9) / span);
    const fx = star ? (ship.x + star.x) / 2 : ship.x;
    const fy = star ? (ship.y + star.y) / 2 : ship.y;
    camera.x = fx - (w * 0.22) / camera.zoom;
    camera.y = fy;
  }

  /** Draw one frame of `state` under `screen`; `ui` holds best, muted, hints and the frame's dt. */
  function draw(state, screen, ui) {
    resize();
    const flightZoom = camera.zoom;
    if (screen === SCREEN_TITLE) {
      frameTitle(state);
      snapNext = true;
    } else {
      followShip(camera, state.ship, ui.dt, snapNext);
      snapNext = false;
    }
    const time = state.time + (ui.idle ?? 0);
    const w = camera.viewWidth;
    const h = camera.viewHeight;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    drawBackdrop(ctx, camera, time);
    drawBodies(ctx, state, camera, time, screen !== SCREEN_TITLE);
    drawTrail(ctx, state.ship, camera);
    drawSparks(ctx, state.sparks, camera);
    if (!state.docked) drawDriftMarker(ctx, state.ship, camera);
    const scanning = state.scan.id !== null && state.scan.progress > 0 ? state.galaxy.bodies.find((body) => body.id === state.scan.id) : null;
    if (scanning) drawScan(ctx, state.ship, scanning, state.scan.progress, camera, time);
    if (!state.over || state.over.reason !== 'breach') drawShip(ctx, state.ship, toScreen(camera, state.ship.x, state.ship.y), camera.zoom, time);
    drawHeatWash(ctx, state.heat, camera);

    if (screen !== SCREEN_TITLE) {
      drawEdgeArrows(ctx, state, camera);
      drawMinimap(ctx, state, 12, h - MINIMAP.h - 12, MINIMAP.w, MINIMAP.h);
      drawReadout(ctx, state, camera, ui);
      drawCards(ctx, state, w);
    }
    if (screen === SCREEN_TITLE) drawTitle(ctx, w, h, ui.best, time);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx, w, h);
    else if (screen === SCREEN_CHART) drawChart(ctx, state, w, h);
    else if (screen === SCREEN_OVER) drawGameOver(ctx, state, w, h, ui.best);
    ctx.restore();
    camera.zoom = flightZoom;

    drawPanel(ctx, state, w, h, ui);
  }

  /** The nearest site under a view point (within a forgiving radius), or null. */
  function pickInView(state, sx, sy) {
    if (sx > camera.viewWidth) return null;
    const at = toWorld(camera, sx, sy);
    let best = null;
    let bestScore = Infinity;
    for (const body of state.galaxy.bodies) {
      const distance = Math.hypot(body.x - at.x, body.y - at.y);
      const reach = body.kind === 'nebula' ? body.r : body.r + 24 / camera.zoom;
      const score = distance - (body.kind === 'nebula' ? 400 : 0);
      if (distance < reach && score < bestScore) {
        best = body;
        bestScore = score;
      }
    }
    return best;
  }

  /** The nearest charted (or marked) site to a point on the chart, or null. */
  function pickOnChart(state, sx, sy) {
    const box = chartBox(camera.viewWidth, camera.viewHeight);
    if (sx < box.x || sy < box.y || sx > box.x + box.w || sy > box.y + box.h) return null;
    const wx = ((sx - box.x) / box.w) * SECTOR.width;
    const wy = ((sy - box.y) / box.h) * SECTOR.height;
    let best = null;
    let bestDistance = 260;
    for (const body of state.galaxy.bodies) {
      if (body.kind === 'station' || (!isSeen(state.fog, body.x, body.y) && !body.marked)) continue;
      const distance = Math.hypot(body.x - wx, body.y - wy);
      if (distance < bestDistance) {
        best = body;
        bestDistance = distance;
      }
    }
    return best;
  }

  return {
    camera,
    draw,
    pickInView,
    pickOnChart,
    toWorld: (sx, sy) => toWorld(camera, sx, sy),
    snap() {
      snapNext = true;
    },
    reset() {
      clearSprites();
      snapNext = true;
    },
  };
}

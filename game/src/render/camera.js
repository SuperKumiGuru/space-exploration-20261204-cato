// The flight camera: it trails the skiff with a little lead in the direction of drift, zooms with
// the wheel, and converts between world units and the pixels of the view area (left of the panel).

export const PANEL_WIDTH = 330;
export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 1.5;

export function createCamera() {
  return { x: 0, y: 0, zoom: 0.85, viewWidth: 800, viewHeight: 480 };
}

/** Fit the view area to the canvas: everything left of the side panel. */
export function sizeCamera(camera, width, height) {
  camera.viewWidth = Math.max(200, width - PANEL_WIDTH);
  camera.viewHeight = height;
}

/** Ease toward the skiff and a point ahead of it along its drift; `snap` jumps straight there. */
export function followShip(camera, ship, dt, snap = false) {
  const tx = ship.x + ship.vx * 0.45;
  const ty = ship.y + ship.vy * 0.45;
  const ease = snap ? 1 : Math.min(1, dt * 3.2);
  camera.x += (tx - camera.x) * ease;
  camera.y += (ty - camera.y) * ease;
}

export function zoomBy(camera, steps) {
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * Math.pow(0.88, steps)));
}

export function toScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + camera.viewWidth / 2,
    y: (y - camera.y) * camera.zoom + camera.viewHeight / 2,
  };
}

export function toWorld(camera, sx, sy) {
  return {
    x: (sx - camera.viewWidth / 2) / camera.zoom + camera.x,
    y: (sy - camera.viewHeight / 2) / camera.zoom + camera.y,
  };
}

/** True when a circle of world radius `r` at (x, y) touches the view, with `pad` pixels to spare. */
export function inView(camera, x, y, r, pad = 40) {
  const p = toScreen(camera, x, y);
  const s = r * camera.zoom + pad;
  return p.x > -s && p.x < camera.viewWidth + s && p.y > -s && p.y < camera.viewHeight + s;
}

// Draws the places of the Reach: glowing stars with their orbits, planets painted once into a
// cached sprite per world (craters, lava cracks, seas and clouds, gas bands and rings) and lit
// from their star, the relay, wrecks, belts, veils, wormholes, the shards and the Lantern, and
// the tags that name what has been scanned.
import { PLANET_TYPES, STAR_TYPES } from '../galaxy.js';
import { KIND_COLOURS } from '../logbook.js';
import { createRandom } from '../random.js';
import { inView, toScreen } from './camera.js';

const SPRITE_SCALE = 2;
const sprites = new Map();

function blob(ctx, random, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  const points = 9;
  for (let k = 0; k <= points; k += 1) {
    const angle = (k / points) * Math.PI * 2;
    const rr = r * random.range(0.6, 1.15);
    const px = x + Math.cos(angle) * rr;
    const py = y + Math.sin(angle) * rr * 0.8;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.fill();
}

/** Paint one planet's surface into its own canvas, once: the same world always looks the same. */
function planetSprite(body) {
  const cached = sprites.get(body.id);
  if (cached) return cached;
  const look = PLANET_TYPES[body.type];
  const size = Math.ceil(body.r * 2 * SPRITE_SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const r = size / 2;
  const random = createRandom(body.detail);
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.filter = `hue-rotate(${body.hue}deg)`;
  ctx.fillStyle = look.base;
  ctx.fillRect(0, 0, size, size);
  if (body.type === 'gas') {
    let y = 0;
    while (y < size) {
      const band = random.range(size * 0.04, size * 0.12);
      ctx.fillStyle = random.chance(0.5) ? look.accent : look.dark;
      ctx.globalAlpha = random.range(0.18, 0.5);
      ctx.fillRect(0, y, size, band);
      y += band + random.range(0, size * 0.05);
    }
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#b0532b';
    ctx.beginPath();
    ctx.ellipse(r + random.range(-r, r) * 0.4, r + random.range(-r, r) * 0.4, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.type === 'rocky' || body.type === 'ice') {
    for (let k = 0; k < 14; k += 1) {
      const cx = random.range(0, size);
      const cy = random.range(0, size);
      const cr = random.range(size * 0.03, size * 0.12);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = look.dark;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = look.accent;
      ctx.lineWidth = Math.max(1, cr * 0.2);
      ctx.beginPath();
      ctx.arc(cx, cy, cr, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
    }
  } else if (body.type === 'lava') {
    ctx.strokeStyle = look.accent;
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 6;
    for (let k = 0; k < 9; k += 1) {
      ctx.globalAlpha = random.range(0.5, 0.95);
      ctx.lineWidth = random.range(1, 2.6);
      ctx.beginPath();
      let x = random.range(0, size);
      let y = random.range(0, size);
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s += 1) {
        x += random.range(-size * 0.18, size * 0.18);
        y += random.range(-size * 0.18, size * 0.18);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else {
    const land = body.type === 'verdant' ? '#2e7d3c' : '#b59a62';
    const sea = body.type === 'verdant' ? '#2a6fa8' : look.dark;
    for (let k = 0; k < 6; k += 1) {
      ctx.globalAlpha = 0.85;
      blob(ctx, random, random.range(0, size), random.range(0, size), random.range(size * 0.1, size * 0.24), body.type === 'verdant' ? (k % 2 ? sea : '#6ab04c') : (k % 3 ? land : sea));
    }
    ctx.globalAlpha = 0.55;
    for (let k = 0; k < 5; k += 1) {
      ctx.fillStyle = look.accent;
      ctx.beginPath();
      ctx.ellipse(random.range(0, size), random.range(0, size), random.range(size * 0.12, size * 0.3), random.range(size * 0.03, size * 0.06), random.range(-0.4, 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  sprites.set(body.id, canvas);
  return canvas;
}

/** Forget the cached sprites (a new seed builds new worlds). */
export function clearSprites() {
  sprites.clear();
}

function drawStar(ctx, body, p, zoom, time) {
  const look = STAR_TYPES[body.starType];
  const r = body.r * zoom;
  const pulse = 1 + Math.sin(time * 1.7 + body.id) * 0.04;
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 4.2 * pulse);
  glow.addColorStop(0, look.glow);
  glow.addColorStop(0.25, `${look.glow}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 4.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `${look.glow}30`;
  ctx.lineWidth = Math.max(1, r * 0.025);
  for (let k = 0; k < 14; k += 1) {
    const angle = (k / 14) * Math.PI * 2 + time * 0.05;
    const length = r * (1.35 + 0.3 * Math.sin(time * 2 + k * 2.1));
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(angle) * r * 0.9, p.y + Math.sin(angle) * r * 0.9);
    ctx.lineTo(p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length);
    ctx.stroke();
  }
  ctx.restore();
  const core = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.5, look.core);
  core.addColorStop(1, look.glow);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanet(ctx, body, p, zoom, star) {
  const r = body.r * zoom;
  if (body.ringed) {
    ctx.strokeStyle = 'rgba(240, 214, 170, 0.55)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.85, r * 0.55, -0.35, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.drawImage(planetSprite(body), p.x - r, p.y - r, r * 2, r * 2);
  // The night side faces away from the planet's star.
  const angle = star ? Math.atan2(star.y - body.y, star.x - body.x) : -Math.PI / 4;
  const lx = p.x + Math.cos(angle) * r * 0.6;
  const ly = p.y + Math.sin(angle) * r * 0.6;
  const shade = ctx.createRadialGradient(lx, ly, r * 0.2, lx, ly, r * 2);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.55, 'rgba(2,4,12,0.55)');
  shade.addColorStop(1, 'rgba(2,4,12,0.95)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  if (body.type === 'ocean' || body.type === 'verdant') {
    ctx.strokeStyle = body.type === 'verdant' ? 'rgba(150,255,170,0.35)' : 'rgba(140,200,255,0.4)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.04, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (body.ringed) {
    ctx.strokeStyle = 'rgba(240, 214, 170, 0.7)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.85, r * 0.55, -0.35, 0, Math.PI);
    ctx.stroke();
  }
}

function drawRelay(ctx, p, zoom, time) {
  const r = 34 * zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.06);
  for (let k = 0; k < 6; k += 1) {
    const angle = (k / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.3, Math.sin(angle) * r * 0.3);
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    ctx.stroke();
    ctx.fillStyle = Math.sin(time * 3 + k) > 0.3 ? '#fff6a0' : '#2a4a5a';
    ctx.fillRect(Math.cos(angle) * r - 2, Math.sin(angle) * r - 2, 4, 4);
  }
  ctx.fillStyle = '#1c3444';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDerelict(ctx, body, p, zoom, time) {
  const r = body.r * zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(body.angle + time * 0.12);
  ctx.fillStyle = '#56606b';
  ctx.strokeStyle = '#a7b3bf';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(r * 1.4, 0);
  ctx.lineTo(r * 0.2, -r * 0.6);
  ctx.lineTo(-r * 0.4, -r * 0.3);
  ctx.lineTo(-r * 0.7, -r * 0.8);
  ctx.lineTo(-r * 1.2, -r * 0.2);
  ctx.lineTo(-r * 0.5, r * 0.2);
  ctx.lineTo(-r * 0.9, r * 0.7);
  ctx.lineTo(r * 0.3, r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = Math.sin(time * 5 + body.id) > 0.6 ? '#ff5d5d' : '#5a2020';
  ctx.fillRect(r * 0.6, -2, 4, 4);
  ctx.restore();
}

function drawWormhole(ctx, body, p, zoom, time) {
  const r = body.r * zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  const well = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
  well.addColorStop(0, '#000000');
  well.addColorStop(0.35, 'rgba(10, 40, 60, 0.9)');
  well.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = well;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 5; k += 1) {
    ctx.strokeStyle = k % 2 ? 'rgba(98, 240, 230, 0.75)' : 'rgba(180, 120, 255, 0.6)';
    ctx.lineWidth = Math.max(1, 2.2 * zoom);
    const spin = time * (0.8 + k * 0.25) * (k % 2 ? -1 : 1);
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.5 + k * 0.28), spin, spin + Math.PI * 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNebula(ctx, body, p, zoom, time) {
  const r = body.r * zoom;
  const random = createRandom(body.id * 977);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k += 1) {
    const ox = random.range(-0.45, 0.45) * r + Math.sin(time * 0.1 + k) * 6 * zoom;
    const oy = random.range(-0.35, 0.35) * r;
    const rr = r * random.range(0.45, 0.8);
    const cloud = ctx.createRadialGradient(p.x + ox, p.y + oy, 0, p.x + ox, p.y + oy, rr);
    cloud.addColorStop(0, `${body.tint}38`);
    cloud.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(p.x + ox, p.y + oy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function rockPath(ctx, rock, p, zoom, time) {
  const random = createRandom(rock.shape);
  const r = rock.r * zoom;
  const turn = time * rock.spin;
  ctx.beginPath();
  for (let k = 0; k < 8; k += 1) {
    const angle = (k / 8) * Math.PI * 2 + turn;
    const rr = r * random.range(0.7, 1.15);
    const x = p.x + Math.cos(angle) * rr;
    const y = p.y + Math.sin(angle) * rr;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawShard(ctx, body, p, zoom, time) {
  const r = body.r * zoom * (1 + Math.sin(time * 3) * 0.08);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.5);
  glow.addColorStop(0, body.scanned ? 'rgba(255,224,102,0.25)' : 'rgba(255,224,102,0.6)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.6);
  ctx.fillStyle = body.scanned ? '#8a7a3a' : '#ffe066';
  ctx.strokeStyle = '#fff8d0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.45, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.45, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawLantern(ctx, body, p, zoom, time, lit) {
  const r = body.r * zoom;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * (lit ? 9 : 3));
  glow.addColorStop(0, lit ? 'rgba(255,243,176,0.9)' : 'rgba(120,110,80,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * (lit ? 9 : 3), 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  for (let k = 0; k < 3; k += 1) {
    ctx.rotate(time * 0.15 * (k + 1));
    ctx.strokeStyle = lit ? '#fff3b0' : '#7a7258';
    ctx.lineWidth = Math.max(1, 3 * zoom);
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.55 + k * 0.3), 0.2, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.fillStyle = lit ? '#ffffff' : '#2a2618';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The name tag under a site: its name once scanned, else a hint that it is still unknown. */
function drawTag(ctx, body, p, zoom, locked) {
  if (body.kind === 'nebula' && !locked) return;
  const y = p.y + body.r * zoom + 15;
  ctx.textAlign = 'center';
  ctx.font = '600 12px "Trebuchet MS", sans-serif';
  if (body.scanned) {
    ctx.fillStyle = KIND_COLOURS[body.type] ?? '#d0d8e0';
    ctx.fillText(body.name, p.x, y);
  } else {
    ctx.fillStyle = body.marked ? '#ffe066' : 'rgba(200, 215, 235, 0.75)';
    ctx.fillText(body.marked ? `◆ ${body.name}` : 'UNSCANNED ?', p.x, y);
  }
}

function drawBrackets(ctx, p, r, time) {
  const s = r + 10 + Math.sin(time * 4) * 2;
  const l = 9;
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = 2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(p.x + sx * s, p.y + sy * (s - l));
    ctx.lineTo(p.x + sx * s, p.y + sy * s);
    ctx.lineTo(p.x + sx * (s - l), p.y + sy * s);
    ctx.stroke();
  }
}

/** Every site, rock and orbit the camera can see, with tags and the target's brackets. */
export function drawBodies(ctx, state, camera, time, tags = true) {
  const { bodies, rocks } = state.galaxy;
  const zoom = camera.zoom;
  const starsById = new Map();
  for (const body of bodies) if (body.kind === 'star') starsById.set(body.id, body);

  for (const body of bodies) {
    if (body.kind === 'nebula' && inView(camera, body.x, body.y, body.r)) drawNebula(ctx, body, toScreen(camera, body.x, body.y), zoom, time);
  }
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  for (const body of bodies) {
    if (!body.orbit || body.kind !== 'planet' || !inView(camera, body.orbit.cx, body.orbit.cy, body.orbit.radius)) continue;
    const c = toScreen(camera, body.orbit.cx, body.orbit.cy);
    ctx.strokeStyle = body.scanned ? 'rgba(127, 216, 255, 0.22)' : 'rgba(160, 175, 200, 0.14)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, body.orbit.radius * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const rock of rocks) {
    if (!inView(camera, rock.x, rock.y, rock.r)) continue;
    const p = toScreen(camera, rock.x, rock.y);
    rockPath(ctx, rock, p, zoom, time);
    ctx.fillStyle = '#5b524a';
    ctx.fill();
    ctx.strokeStyle = '#8f8276';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (const body of bodies) {
    if (body.kind === 'nebula') continue;
    const reach = body.kind === 'star' ? body.r * 4.5 : body.kind === 'lantern' ? body.r * 9 : body.r * 2.5;
    if (!inView(camera, body.x, body.y, reach)) continue;
    const p = toScreen(camera, body.x, body.y);
    if (body.kind === 'star') drawStar(ctx, body, p, zoom, time);
    else if (body.kind === 'planet') drawPlanet(ctx, body, p, zoom, starsById.get(body.star));
    else if (body.kind === 'station') drawRelay(ctx, p, zoom, time);
    else if (body.kind === 'derelict') drawDerelict(ctx, body, p, zoom, time);
    else if (body.kind === 'wormhole') drawWormhole(ctx, body, p, zoom, time);
    else if (body.kind === 'anomaly') drawShard(ctx, body, p, zoom, time);
    else if (body.kind === 'lantern') drawLantern(ctx, body, p, zoom, time, body.scanned);
    else if (body.kind === 'field') {
      ctx.strokeStyle = 'rgba(168, 154, 140, 0.25)';
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 300 * zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  for (const body of bodies) {
    if (!tags || body.kind === 'station' || !inView(camera, body.x, body.y, body.r)) continue;
    // A site mid-scan wears the scan's own readout instead of its tag.
    if (body.id === state.scan.id && state.scan.progress > 0) continue;
    const p = toScreen(camera, body.x, body.y);
    const locked = body.id === state.target;
    if (locked) drawBrackets(ctx, p, body.kind === 'nebula' ? 26 : body.r * zoom, time);
    drawTag(ctx, body, p, zoom, locked);
  }
}

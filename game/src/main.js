// Boot and the one loop of Lantern Drift. Input is read every frame, the world advances in fixed
// steps, sounds answer what happened, and the renderer paints it. Five screens: title, play,
// paused, the sector chart (time stops while you plan) and the end of the survey.
//
// ?seed=N fixes the sector. ?shot=survey|chart|title|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CHART, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRenderer, SCREEN_CHART, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render/renderer.js';
import { zoomBy } from './render/camera.js';
import { stageShot } from './shots.js';
import {
  createWorld, EV_DENIED, EV_DISCOVERY, EV_DOCK, EV_HEAT, EV_HIT, EV_LOW_FUEL, EV_OVER, EV_SCANNING, EV_WARP,
} from './world.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const fixedSeed = Number.isInteger(seedParam) ? seedParam : null;
const freshSeed = () => fixedSeed ?? Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be off; the best then lasts this visit only.
  }
}

function runShot(name) {
  const world = createWorld(fixedSeed ?? 7);
  const screen = stageShot(name, world);
  // A staged scene has no earlier surveys: its only best is the one it just flew.
  const best = name === 'end' ? world.state.banked : 0;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, { best, muted: false, hints: true, dt: 1 / 60 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let world = createWorld(freshSeed());
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let idle = 0;

  const announce = (message) => { status.textContent = message; };

  function newSurvey() {
    world = createWorld(freshSeed());
    renderer.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey begun. Press W to launch from Tolla.');
  }

  function endSurvey() {
    screen = SCREEN_OVER;
    const over = world.state.over;
    if (over.score > best) {
      best = over.score;
      saveBest(best);
    }
    audio.over(over.reason === 'lantern' || over.reason === 'complete');
    announce(`${over.title}. ${over.score} data banked.`);
  }

  function lockAt(press) {
    const state = world.state;
    const body = screen === SCREEN_CHART ? renderer.pickOnChart(state, press.x, press.y) : renderer.pickInView(state, press.x, press.y);
    if (body && body.kind !== 'station') {
      state.target = body.id;
      announce(`Target locked: ${body.scanned || body.marked ? body.name : 'unscanned signal'}.`);
      return true;
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    const presses = input.takePresses();
    if (actions || presses.length) audio.wake();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART) || presses.length) newSurvey();
      return;
    }
    if (actions & ACTION_RESTART) {
      newSurvey();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_CHART) {
      screen = screen === SCREEN_CHART ? SCREEN_PLAY : SCREEN_CHART;
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = screen === SCREEN_CHART ? SCREEN_PLAY : SCREEN_PAUSED;
      return;
    }
    for (const press of presses) {
      // A press on a site locks it; a press on empty space starts mouse steering.
      if (!lockAt(press) && screen === SCREEN_PLAY) input.mouse.steering = true;
    }
    const wheel = input.takeWheel();
    if (wheel) zoomBy(renderer.camera, wheel);
  }

  function controls() {
    const keys = input.keys();
    const mouse = input.mouse;
    const state = world.state;
    let aim = null;
    if (mouse.left && mouse.steering) {
      const at = renderer.toWorld(mouse.x, mouse.y);
      aim = Math.atan2(at.y - state.ship.y, at.x - state.ship.x);
      keys.thrust = true;
    }
    return { ...keys, aim, scan: keys.scan || mouse.right };
  }

  function playSounds(events) {
    const state = world.state;
    if (events & EV_SCANNING) audio.scanTick(state.scan.progress);
    if (events & EV_DISCOVERY) {
      audio.discovery();
      const entry = state.logbook.entries[0];
      announce(`Discovered ${entry.name}, ${entry.label}: plus ${entry.value} data. ${entry.note}.`);
    }
    if (events & EV_DENIED) audio.denied();
    if (events & EV_HIT) audio.hit();
    if (events & EV_HEAT) audio.heat();
    if (events & EV_LOW_FUEL) {
      audio.lowFuel();
      announce('Fuel low.');
    }
    if (events & EV_DOCK) {
      audio.dock();
      announce('Docked at Tolla. Data banked.');
    }
    if (events & EV_WARP) audio.warp();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      const input = controls();
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, input);
        playSounds(events);
        if (events & EV_OVER) endSurvey();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      idle += dt;
    }
    audio.update(world.state.ship, dt, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, { best, muted: audio.muted, hints: true, dt, idle });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  announce('Lantern Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

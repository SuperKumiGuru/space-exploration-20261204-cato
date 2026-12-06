// Keyboard and mouse. Keys held fly the skiff; one-shot actions (start, pause, chart, mute) are
// queued until the loop takes them. The mouse aims: a press on a site locks it as the target,
// a press on empty space steers the nose toward the pointer and burns while held, the right
// button scans, and the wheel zooms.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CHART = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  KeyP: ACTION_PAUSE,
  KeyC: ACTION_CHART,
  Tab: ACTION_CHART,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};
const FLIGHT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyE', 'Tab']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  const presses = [];
  const mouse = { x: 0, y: 0, left: false, right: false, steering: false, wheel: 0 };

  window.addEventListener('keydown', (event) => {
    if (FLIGHT_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat && KEY_ACTIONS[event.code]) actions |= KEY_ACTIONS[event.code];
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.left = false;
    mouse.right = false;
  });

  function locate(event) {
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
  }
  canvas.addEventListener('pointermove', locate);
  canvas.addEventListener('pointerdown', (event) => {
    locate(event);
    if (event.button === 2) mouse.right = true;
    else {
      mouse.left = true;
      presses.push({ x: mouse.x, y: mouse.y });
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 2) mouse.right = false;
    else {
      mouse.left = false;
      mouse.steering = false;
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += Math.sign(event.deltaY);
  }, { passive: false });

  const any = (...codes) => codes.some((code) => held.has(code));

  return {
    mouse,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takePresses() {
      return presses.splice(0, presses.length);
    },
    takeWheel() {
      const wheel = mouse.wheel;
      mouse.wheel = 0;
      return wheel;
    },
    /** The keyboard's half of the flight controls; main.js adds the mouse's aim. */
    keys() {
      return {
        turn: (any('KeyD', 'ArrowRight') ? 1 : 0) - (any('KeyA', 'ArrowLeft') ? 1 : 0),
        thrust: any('KeyW', 'ArrowUp'),
        brake: any('KeyS', 'ArrowDown'),
        boost: any('ShiftLeft', 'ShiftRight'),
        scan: any('Space', 'KeyE'),
      };
    },
  };
}

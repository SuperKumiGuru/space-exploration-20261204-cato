// Every sound is synthesised here with Web Audio, no files: a low drone with slow bell notes for
// music, filtered noise for the drive, a rising ping while scanning, a chord for each discovery,
// thuds, alarms, the dock chime and the wormhole's sweep. It wakes on the first key or click.

const BELL_NOTES = [220, 247.5, 277.2, 330, 370, 440, 495];

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let muted = false;
  let bellClock = 0;

  function wake() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startDrone();
    startEngine();
  }

  function startDrone() {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.07;
    for (const frequency of [55, 82.4, 110.6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.07;
    depth.gain.value = 180;
    lfo.connect(depth);
    depth.connect(filter.frequency);
    lfo.start();
    filter.connect(gain);
    gain.connect(master);
  }

  function startEngine() {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let k = 0; k < length; k += 1) data[k] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    noise.start();
    engine = { gain, filter };
  }

  function tone(type, from, to, seconds, volume, delay = 0) {
    if (!ctx || muted) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + seconds + 0.05);
  }

  return {
    wake,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    /** Called each frame: the drive's roar follows thrust, and the music rings a bell now and then. */
    update(ship, dt, playing) {
      if (!ctx) return;
      const level = playing && ship.thrusting ? (ship.boosting ? 0.32 : 0.18) : 0;
      engine.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
      engine.filter.frequency.setTargetAtTime(ship.boosting ? 1400 : 600, ctx.currentTime, 0.1);
      bellClock -= dt;
      if (bellClock <= 0) {
        bellClock = 2.5 + Math.random() * 4;
        const note = BELL_NOTES[Math.floor(Math.random() * BELL_NOTES.length)];
        tone('sine', note * 2, note * 2, 2.6, 0.05);
        tone('sine', note * 3, note * 3, 1.6, 0.015);
      }
    },
    scanTick(progress) {
      if (Math.random() < 0.12) tone('sine', 600 + progress * 900, 640 + progress * 900, 0.08, 0.06);
    },
    discovery() {
      [523, 659, 784, 1046].forEach((f, k) => tone('triangle', f, f, 0.5, 0.12, k * 0.08));
    },
    denied() {
      tone('square', 220, 160, 0.25, 0.06);
    },
    hit() {
      tone('sawtooth', 140, 40, 0.3, 0.2);
    },
    heat() {
      if (Math.random() < 0.05) tone('square', 880, 860, 0.06, 0.04);
    },
    lowFuel() {
      tone('square', 660, 660, 0.12, 0.08);
      tone('square', 520, 520, 0.12, 0.08, 0.16);
    },
    dock() {
      [392, 494, 587].forEach((f) => tone('sine', f, f, 0.9, 0.09));
    },
    warp() {
      tone('sine', 120, 1600, 0.8, 0.15);
    },
    over(won) {
      const notes = won ? [392, 523, 659, 784] : [392, 330, 262, 196];
      notes.forEach((f, k) => tone('triangle', f, f, 0.6, 0.12, k * 0.18));
    },
  };
}

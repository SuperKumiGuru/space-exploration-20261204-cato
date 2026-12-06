// Every tuning number of Lantern Drift in one place: the sector's size, the skiff's flight
// model and tanks, the mission clock, scanning, hazards and what each kind of discovery is worth.

/** One fixed simulation step, in seconds. */
export const STEP = 1 / 60;

/** The Ashveil Reach, in world units (one unit is drawn as one pixel at zoom 1). */
export const SECTOR = { width: 7200, height: 4200 };

/** Where the survey relay Tolla holds station: the home port at the Reach's western edge. */
export const RELAY = { x: 640, y: 2100, dockRange: 130, dockSpeed: 90 };

export const SHIP = {
  thrust: 150, // units/s² with the main drive
  boostFactor: 2.1, // Shift multiplies thrust...
  turnRate: 3.6, // radians/s
  brake: 120, // units/s² the retro jets shed
  drag: 0.025, // a little, so a coasting skiff settles eventually
  maxSpeed: 380,
  maxBoostSpeed: 560,
  fuelMax: 100,
  burnThrust: 2.4, // fuel/s with the main drive
  burnBoost: 8.5, // fuel/s with boost held
  burnBrake: 2.2, // fuel/s with the retros
  hullMax: 100,
};

/** The mission clock: the relay leaves the Reach when it runs out. */
export const MISSION = { days: 45, secondsPerDay: 6, strandedSeconds: 5 };

export const SCAN = {
  reach: 230, // added to a body's radius: how close the skiff must be to scan it
  seconds: 1.1, // to scan an ordinary body
  anomalySeconds: 2.2, // shards and the Lantern take longer
  sensorRadius: 680, // the fog of the chart lifts this far around the skiff
  chartRadius: 1500, // a survey chart from a living world lifts this much more
};

/** The fog of the sector chart is kept on a grid of square cells this wide. */
export const FOG_CELL = 150;

export const HAZARD = {
  coronaFactor: 2.0, // within this many star radii the hull heats
  coronaDamage: 9, // hull/s at the corona's edge, more nearer in
  rockDamage: 0.055, // hull per unit/s of impact speed
  rockBounce: 0.55,
};

export const SCOOP = { rate: 13, minFactor: 1.15, maxFactor: 2.1, maxSpeed: 160 };

/**
 * What a first scan of each kind of site pays in data, before the distance bonus: data is worth
 * DISTANCE_BONUS more for each such number of units the site lies from the relay.
 */
export const VALUE = {
  star: 40,
  rocky: 28,
  lava: 48,
  ice: 38,
  ocean: 70,
  verdant: 130,
  gas: 46,
  derelict: 75,
  field: 42,
  nebula: 60,
  wormhole: 90,
  shard: 220,
  lantern: 1600,
};
export const DISTANCE_BONUS = 2200;

/** How many cards stay on screen, and for how long each one shows. */
export const CARD_SECONDS = 4;

export const BEST_KEY = 'lantern-drift-best';

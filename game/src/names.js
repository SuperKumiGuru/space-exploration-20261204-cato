// The Reach's own names: stars from soft syllables, planets numbered after their star, and the
// wrecks, belts and veils from short word lists written for this game.

const FIRST = ['Ossa', 'Vel', 'Tiru', 'Mar', 'Esk', 'Anda', 'Dul', 'Yrr', 'Cael', 'Thil', 'Rho', 'Nev', 'Quel', 'Ash', 'Ibri', 'Oun', 'Zeph', 'Lor', 'Sab', 'Kett'];
const SECOND = ['ane', 'ith', 'oro', 'ess', 'ul', 'ara', 'en', 'ivo', 'eth', 'is', 'an', 'yx', 'ova', 'ir'];
const SUFFIX = ['', '', '', ' Minor', ' Prime', ' Reach', ' Deep'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const WRECKS = ['Patient Heron', 'Saltglass', 'Ninth Lamp', 'Orrery Gull', 'Quiet Anvil', 'Brass Wren', 'Long Supper', 'Tallow Kite', 'Second Chance'];
const BELTS = ['Gravel Choir', 'Tumbling Mile', 'Cinder Shoal', 'Broken Abacus', 'Slow Hail', 'Grey Orchard', 'Knuckle Run'];
const VEILS = ['Hollow', 'Teal', 'Moth', 'Ember', 'Widow', 'Lilac', 'Drowned'];
const GATES = ['Keyhole', 'Needle', 'Sleeve', 'Throat'];

/** A two-syllable star name, sometimes with a suffix: "Tiruoro", "Esk Ara Minor". */
export function starName(random) {
  const first = random.pick(FIRST);
  const second = random.pick(SECOND);
  const joined = random.chance(0.4) ? `${first} ${second[0].toUpperCase()}${second.slice(1)}` : `${first}${second}`;
  return joined + random.pick(SUFFIX);
}

export function planetName(star, index) {
  return `${star.replace(/ (Minor|Prime|Reach|Deep)$/, '')} ${NUMERALS[index] ?? index + 1}`;
}

/** Names taken from a list are dealt without repeats until the list runs out. */
function dealer(list) {
  const left = [...list];
  return (random) => (left.length > 0 ? left.splice(Math.floor(random.next() * left.length), 1)[0] : random.pick(list));
}

export function createNamers() {
  return {
    wreck: dealer(WRECKS),
    belt: dealer(BELTS),
    veil: dealer(VEILS),
    gate: dealer(GATES),
  };
}

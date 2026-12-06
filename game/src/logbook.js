// The survey log: every first scan becomes one entry (day, name, kind, data earned and a note),
// newest first, and the most recent discoveries also pop up as cards over the view.
import { CARD_SECONDS } from './config.js';

/** The accent colour each kind of discovery wears in the log, on cards and on the chart. */
export const KIND_COLOURS = {
  star: '#ffd27a',
  rocky: '#c9b8a3',
  lava: '#ff7b2e',
  ice: '#bfe9ff',
  ocean: '#5aa8ff',
  verdant: '#7ee08f',
  gas: '#f0b46c',
  derelict: '#b8c2cc',
  field: '#a89a8c',
  nebula: '#c38bff',
  wormhole: '#62f0e6',
  shard: '#ffe066',
  lantern: '#fff3b0',
  relay: '#7fd8ff',
};

export function createLogbook() {
  return { entries: [], cards: [] };
}

export function addEntry(logbook, entry, time) {
  logbook.entries.unshift(entry);
  logbook.cards.unshift({ ...entry, shownAt: time });
  if (logbook.cards.length > 3) logbook.cards.length = 3;
}

/** A plain line in the log that is not a discovery: docking, warnings, the shards' clues. */
export function addNote(logbook, day, text, colour = '#9fb3c8') {
  logbook.entries.unshift({ day, name: text, label: '', value: 0, note: '', colour, plain: true });
}

export function expireCards(logbook, time) {
  logbook.cards = logbook.cards.filter((card) => time - card.shownAt < CARD_SECONDS);
}

export function discoveryCount(logbook) {
  return logbook.entries.filter((entry) => !entry.plain).length;
}

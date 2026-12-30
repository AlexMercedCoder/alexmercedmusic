// Groovebox engine: genre drum beats, key-locked 4-bar chord/bass/lead randomizer,
// offline stereo Web Audio renderer, MP3/WAV export and Format-1 multi-track MIDI.
// Pure ES module so both browser and scripts/validate-site.mjs can import and test it.
import {
  ROOTS,
  MODES,
  CHORD_TYPES,
  normalizeRoot,
  normalizeChordType,
  getChordType,
  chordSymbol,
  chordNoteNames,
  buildVoicedProgression,
  analyzeChordInKey,
  generateRandomProgression,
  encodeWavFromChannels,
  encodeMp3FromChannels,
  downloadBytes,
  SAMPLE_RATE,
  PPQ,
} from './chord-audio.js';
import { connectMasterFx, encodeMultiTrackMidi } from './fx-audio.js';

export {
  ROOTS,
  MODES,
  CHORD_TYPES,
  normalizeRoot,
  normalizeChordType,
  getChordType,
  chordSymbol,
  chordNoteNames,
  buildVoicedProgression,
  analyzeChordInKey,
  generateRandomProgression,
  encodeWavFromChannels,
  encodeMp3FromChannels,
  downloadBytes,
  SAMPLE_RATE,
  PPQ,
};

export const DRUM_ROWS = ['kick', 'snare', 'clap', 'hat', 'openhat', 'perc'];
export const GM_DRUMS = { kick: 36, snare: 38, clap: 39, hat: 42, openhat: 46, perc: 45 };
export const TOTAL_STEPS = 64; // 4 bars x 16 sixteenth notes
export const STEP_TICKS = PPQ / 4; // 120 ticks per 16th note

export const DRUM_KITS = {
  '808': { label: 'TR-808 Sub', kickStart: 135, kickEnd: 36, kickDur: 0.38, snareFreq: 1100, snareTone: 175, hatFreq: 7800, clapFreq: 1300, percStart: 210, percEnd: 95 },
  '909': { label: 'TR-909 Punch', kickStart: 165, kickEnd: 46, kickDur: 0.25, snareFreq: 1550, snareTone: 205, hatFreq: 8600, clapFreq: 1650, percStart: 270, percEnd: 120 },
  lofi: { label: 'Dusty Lo-Fi', kickStart: 125, kickEnd: 44, kickDur: 0.22, snareFreq: 950, snareTone: 160, hatFreq: 5400, clapFreq: 1100, percStart: 190, percEnd: 105 },
  acoustic: { label: 'Acoustic Studio', kickStart: 140, kickEnd: 52, kickDur: 0.2, snareFreq: 1800, snareTone: 215, hatFreq: 7200, clapFreq: 1500, percStart: 260, percEnd: 135 },
  chip8: { label: '8-Bit Chiptune', kickStart: 190, kickEnd: 40, kickDur: 0.16, snareFreq: 2100, snareTone: 260, hatFreq: 9200, clapFreq: 1950, percStart: 360, percEnd: 140 },
  industrial: { label: 'Industrial Crunch', kickStart: 175, kickEnd: 34, kickDur: 0.3, snareFreq: 1300, snareTone: 150, hatFreq: 6800, clapFreq: 1200, percStart: 310, percEnd: 85 },
};

const GENRE_DEFAULT_KIT = {
  house: '909',
  hiphop: '808',
  synthwave: '909',
  dnb: '909',
  funk: 'acoustic',
  lofi: 'lofi',
  rock: 'acoustic',
  chiptune: 'chip8',
};

const MODE_MAP = new Map(MODES.map((m) => [m.id, m]));
const pick = (items, rng) => items[Math.floor(rng() * items.length)];
const randInt = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));

export const GENRES = {
  house: {
    label: 'House',
    bpm: 124,
    bpmRange: [118, 128],
    swing: 8,
    swingRange: [4, 22],
    chordSound: 'keys',
    chordSounds: ['keys', 'organ', 'pad', 'synth', 'pluck'],
    chordRhythm: 'syncopated',
    chordRhythms: ['syncopated', 'pulse', 'block', 'strum'],
    bassSound: 'analog-saw',
    bassSounds: ['analog-saw', 'sub', 'acid', 'fm-pluck'],
    leadSound: 'saw-lead',
    leadSounds: ['saw-lead', 'bell-keys', 'warm-pluck', 'square-chip'],
    flavor: 'sevenths',
    bassStyles: ['octave-disco', 'syncopated-funk', 'acid-16ths', 'driving-8ths', 'arp-bass'],
    leadStyles: ['syncopated-pluck', 'call-and-response', 'arpeggio-sparkle', 'ostinato-counter', 'pentatonic-hook'],
    bars: [
      { kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], openhat: [14], perc: [7, 15] },
      { kick: [0, 4, 8, 12], snare: [15], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [2, 10], perc: [3, 11] },
      { kick: [0, 3, 8, 10], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], openhat: [6, 14], perc: [1, 9, 13] }, // UK garage / 2-step
      { kick: [0, 4, 8, 12, 14], snare: [4, 12], clap: [4, 12], hat: [2, 6, 10, 14], openhat: [6, 14], perc: [7, 11] },
    ],
  },
  hiphop: {
    label: 'Hip-Hop / Boom-Bap',
    bpm: 90,
    bpmRange: [82, 98],
    swing: 28,
    swingRange: [16, 40],
    chordSound: 'keys',
    chordSounds: ['keys', 'piano', 'pad', 'organ'],
    chordRhythm: 'block',
    chordRhythms: ['block', 'strum', 'syncopated'],
    bassSound: 'sub',
    bassSounds: ['sub', 'fm-pluck', 'analog-saw'],
    leadSound: 'bell-keys',
    leadSounds: ['bell-keys', 'warm-pluck', 'saw-lead'],
    flavor: 'sevenths',
    bassStyles: ['sub-808', 'syncopated-funk', 'walking-bass', 'melodic-hook'],
    leadStyles: ['lyrical-long', 'call-and-response', 'pentatonic-hook', 'ostinato-counter'],
    bars: [
      { kick: [0, 7, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [15] },
      { kick: [0, 3, 8, 10], snare: [4, 12], clap: [12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6], perc: [7, 15] },
      { kick: [0, 6, 10, 14], snare: [8], clap: [8], hat: [0, 1, 2, 4, 6, 7, 8, 10, 12, 13, 14, 15], openhat: [14], perc: [3, 11] }, // half-time trap-ish
      { kick: [0, 2, 9, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [5, 13] },
    ],
  },
  synthwave: {
    label: 'Synthwave',
    bpm: 112,
    bpmRange: [102, 122],
    swing: 0,
    swingRange: [0, 8],
    chordSound: 'pad',
    chordSounds: ['pad', 'synth', 'keys', 'pluck'],
    chordRhythm: 'block',
    chordRhythms: ['block', 'pulse', 'syncopated'],
    bassSound: 'analog-saw',
    bassSounds: ['analog-saw', 'acid', 'sub'],
    leadSound: 'saw-lead',
    leadSounds: ['saw-lead', 'bell-keys', 'square-chip', 'warm-pluck'],
    flavor: 'mixed',
    bassStyles: ['driving-8ths', 'octave-disco', 'gallop', 'arp-bass', 'acid-16ths'],
    leadStyles: ['octave-riff', 'arpeggio-sparkle', 'call-and-response', 'sequence-climb', 'lyrical-long'],
    bars: [
      { kick: [0, 8], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [] },
      { kick: [0, 4, 8, 12], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [10, 14] },
      { kick: [0, 6, 8, 14], snare: [4, 12], clap: [], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openhat: [14], perc: [15] },
      { kick: [0, 10], snare: [4, 12], clap: [12], hat: [2, 6, 10, 14], openhat: [6, 14], perc: [7, 15] },
    ],
  },
  dnb: {
    label: 'Drum & Bass',
    bpm: 170,
    bpmRange: [164, 176],
    swing: 4,
    swingRange: [0, 10],
    chordSound: 'pad',
    chordSounds: ['pad', 'keys', 'synth', 'pluck'],
    chordRhythm: 'block',
    chordRhythms: ['block', 'syncopated', 'strum'],
    bassSound: 'sub',
    bassSounds: ['sub', 'analog-saw', 'acid'],
    leadSound: 'warm-pluck',
    leadSounds: ['warm-pluck', 'bell-keys', 'saw-lead'],
    flavor: 'sevenths',
    bassStyles: ['sub-808', 'syncopated-funk', 'acid-16ths', 'reggae-dub'],
    leadStyles: ['arpeggio-sparkle', 'lyrical-long', 'ostinato-counter', 'call-and-response'],
    bars: [
      { kick: [0, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6], perc: [7, 9, 15] },
      { kick: [0, 6, 10], snare: [4, 12], clap: [12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [7, 11, 15] },
      { kick: [0, 10, 14], snare: [4, 12], clap: [], hat: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], openhat: [2, 10], perc: [7, 15] },
      { kick: [0, 8, 10], snare: [4, 12], clap: [4], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [9, 13] },
    ],
  },
  funk: {
    label: 'Funk / Disco',
    bpm: 108,
    bpmRange: [100, 118],
    swing: 16,
    swingRange: [8, 28],
    chordSound: 'keys',
    chordSounds: ['keys', 'organ', 'pluck', 'piano'],
    chordRhythm: 'syncopated',
    chordRhythms: ['syncopated', 'strum', 'pulse'],
    bassSound: 'fm-pluck',
    bassSounds: ['fm-pluck', 'analog-saw', 'acid'],
    leadSound: 'bell-keys',
    leadSounds: ['bell-keys', 'saw-lead', 'warm-pluck'],
    flavor: 'sevenths',
    bassStyles: ['syncopated-funk', 'octave-disco', 'walking-bass', 'melodic-hook'],
    leadStyles: ['syncopated-pluck', 'pentatonic-hook', 'call-and-response', 'sequence-climb'],
    bars: [
      { kick: [0, 6, 8, 14], snare: [4, 12], clap: [4, 12], hat: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], openhat: [14], perc: [3, 11] },
      { kick: [0, 4, 8, 12], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [2, 6, 10, 14], perc: [7, 15] }, // disco
      { kick: [0, 3, 10], snare: [4, 12], clap: [12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [7, 9, 15] }, // James Brown pocket
      { kick: [0, 2, 8, 11, 14], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [5, 13] },
    ],
  },
  lofi: {
    label: 'Lo-Fi Chill',
    bpm: 82,
    bpmRange: [72, 90],
    swing: 34,
    swingRange: [20, 46],
    chordSound: 'piano',
    chordSounds: ['piano', 'keys', 'pad'],
    chordRhythm: 'strum',
    chordRhythms: ['strum', 'block', 'syncopated'],
    bassSound: 'sub',
    bassSounds: ['sub', 'fm-pluck'],
    leadSound: 'bell-keys',
    leadSounds: ['bell-keys', 'warm-pluck'],
    flavor: 'sevenths',
    bassStyles: ['sub-808', 'walking-bass', 'reggae-dub', 'melodic-hook'],
    leadStyles: ['lyrical-long', 'pentatonic-hook', 'call-and-response', 'arpeggio-sparkle'],
    bars: [
      { kick: [0, 9, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [], perc: [7, 15] },
      { kick: [0, 6, 10], snare: [4, 12], clap: [12], hat: [0, 2, 6, 8, 10, 14], openhat: [14], perc: [3, 11] },
      { kick: [0, 7, 14], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6], perc: [9, 15] },
      { kick: [0, 3, 10], snare: [4, 12], clap: [], hat: [2, 6, 10, 14], openhat: [], perc: [7, 13] },
    ],
  },
  rock: {
    label: 'Indie / Pop Rock',
    bpm: 122,
    bpmRange: [110, 136],
    swing: 4,
    swingRange: [0, 12],
    chordSound: 'piano',
    chordSounds: ['piano', 'keys', 'organ', 'pluck', 'synth'],
    chordRhythm: 'pulse',
    chordRhythms: ['pulse', 'strum', 'block', 'syncopated'],
    bassSound: 'fm-pluck',
    bassSounds: ['fm-pluck', 'analog-saw', 'sub'],
    leadSound: 'saw-lead',
    leadSounds: ['saw-lead', 'warm-pluck', 'bell-keys'],
    flavor: 'triads',
    bassStyles: ['driving-8ths', 'gallop', 'melodic-hook', 'syncopated-funk'],
    leadStyles: ['pentatonic-hook', 'call-and-response', 'octave-riff', 'sequence-climb', 'lyrical-long'],
    bars: [
      { kick: [0, 6, 8], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [] },
      { kick: [0, 2, 8, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [15] },
      { kick: [0, 4, 8, 12], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [] },
      { kick: [0, 6, 10, 14], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [7, 15] },
    ],
  },
  chiptune: {
    label: 'Chiptune 8-Bit',
    bpm: 138,
    bpmRange: [126, 156],
    swing: 0,
    swingRange: [0, 6],
    chordSound: 'synth',
    chordSounds: ['synth', 'pluck', 'organ', 'keys'],
    chordRhythm: 'pulse',
    chordRhythms: ['pulse', 'syncopated', 'block'],
    bassSound: 'acid',
    bassSounds: ['acid', 'analog-saw', 'fm-pluck'],
    leadSound: 'square-chip',
    leadSounds: ['square-chip', 'saw-lead', 'bell-keys'],
    flavor: 'mixed',
    bassStyles: ['arp-bass', 'gallop', 'driving-8ths', 'octave-disco', 'acid-16ths'],
    leadStyles: ['arpeggio-sparkle', 'octave-riff', 'sequence-climb', 'pentatonic-hook', 'ostinato-counter'],
    bars: [
      { kick: [0, 4, 8, 12], snare: [4, 12], clap: [], hat: [2, 6, 10, 14], openhat: [14], perc: [11, 15] },
      { kick: [0, 3, 6, 8, 11], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [7, 15] },
      { kick: [0, 2, 8, 10, 14], snare: [4, 12], clap: [12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [13, 15] },
      { kick: [0, 6, 8, 12], snare: [4, 12], clap: [], hat: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], openhat: [14], perc: [3, 11] },
    ],
  },
};

export const buildGenreDrums = (genreId = 'house', rng = Math.random) => {
  const spec = GENRES[genreId] ?? GENRES.house;
  const barTpl = pick(spec.bars, rng);
  const pattern = Object.fromEntries(DRUM_ROWS.map((r) => [r, new Array(TOTAL_STEPS).fill(0)]));
  const use16thHats = rng() < 0.3;
  const addGhostSnare = rng() < 0.55;
  const ghostStep = pick([7, 9, 11, 15], rng);
  const bar2ExtraKick = pick([6, 10, 14, 15], rng);

  for (let bar = 0; bar < 4; bar += 1) {
    const base = bar * 16;
    for (const row of DRUM_ROWS) {
      for (const s of barTpl[row] || []) {
        pattern[row][base + s] = (row === 'kick' && s === 0) || (row === 'snare' && (s === 4 || s === 12)) ? 2 : 1;
      }
    }
    if (use16thHats) {
      for (let s = 0; s < 16; s += 1) {
        if (!pattern.openhat[base + s] && rng() < 0.82) pattern.hat[base + s] = s % 4 === 0 ? 2 : 1;
      }
    }
    if (addGhostSnare && !pattern.snare[base + ghostStep] && rng() < 0.7) {
      pattern.snare[base + ghostStep] = 1;
    }
    // Bar 2 & 4 rhythmic momentum variations
    if (bar === 1 || bar === 3) {
      if (rng() < 0.7) pattern.kick[base + bar2ExtraKick] = 1;
      if (rng() < 0.45) pattern.openhat[base + 14] = 1;
    }
  }

  // Choose one of 6 distinct Bar-4 fills
  const fillBase = 48;
  const fillStyle = Math.floor(rng() * 6);
  if (fillStyle === 0) {
    // Classic tom + snare cascade
    pattern.perc[fillBase + 12] = 1;
    pattern.perc[fillBase + 13] = 1;
    pattern.perc[fillBase + 14] = 2;
    pattern.snare[fillBase + 15] = 2;
  } else if (fillStyle === 1) {
    // 16th-note snare build
    pattern.snare[fillBase + 12] = 1;
    pattern.snare[fillBase + 13] = 1;
    pattern.snare[fillBase + 14] = 2;
    pattern.snare[fillBase + 15] = 2;
  } else if (fillStyle === 2) {
    // Syncopated break (drop hats, punch kick + clap)
    for (let s = 12; s < 16; s += 1) { pattern.hat[fillBase + s] = 0; pattern.openhat[fillBase + s] = 0; }
    pattern.kick[fillBase + 12] = 2;
    pattern.clap[fillBase + 14] = 2;
    pattern.snare[fillBase + 15] = 2;
  } else if (fillStyle === 3) {
    // Double-kick + open hat crash
    pattern.kick[fillBase + 12] = 2;
    pattern.kick[fillBase + 13] = 1;
    pattern.kick[fillBase + 14] = 2;
    pattern.openhat[fillBase + 14] = 2;
    pattern.clap[fillBase + 15] = 2;
  } else if (fillStyle === 4) {
    // Perc + snare call-response
    pattern.perc[fillBase + 10] = 2;
    pattern.snare[fillBase + 12] = 2;
    pattern.perc[fillBase + 14] = 2;
    pattern.perc[fillBase + 15] = 1;
  } else {
    // Minimalist ghost turnaround
    pattern.hat[fillBase + 13] = 2;
    pattern.openhat[fillBase + 14] = 2;
    pattern.snare[fillBase + 15] = 1;
  }
  return pattern;
};

export const scalePitchesInRange = (key, mode, minMidi, maxMidi) => {
  const rootIdx = ROOTS.indexOf(normalizeRoot(key));
  const steps = (MODE_MAP.get(mode) ?? MODES[0]).steps;
  const out = [];
  for (let midi = minMidi; midi <= maxMidi; midi += 1) {
    if (steps.includes(((midi % 12) - rootIdx + 12) % 12)) out.push(midi);
  }
  return out;
};

const clampMidi = (m, min, max) => {
  let v = m;
  while (v < min) v += 12;
  while (v > max) v -= 12;
  return v;
};

export const generateBassLine = ({ chords, key = 'C', mode = 'major', genre = 'house', rng = Math.random }) => {
  const scale = scalePitchesInRange(key, mode, 36, 59);
  const spec = GENRES[genre] ?? GENRES.house;
  const allStyles = ['driving-8ths', 'octave-disco', 'acid-16ths', 'syncopated-funk', 'sub-808', 'walking-bass', 'reggae-dub', 'arp-bass', 'gallop', 'melodic-hook'];
  const style = rng() < 0.78 && spec.bassStyles?.length ? pick(spec.bassStyles, rng) : pick(allStyles, rng);
  const notes = [];
  const barChords = chords.slice(0, 4);

  // Shared rhythmic template for melodic-hook so bars feel cohesive
  const hookRhythm = pick([
    [[0, 3], [3, 3], [6, 2], [10, 2], [12, 2], [14, 2]],
    [[0, 4], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]],
    [[0, 2], [3, 2], [6, 4], [10, 2], [14, 2]],
  ], rng);

  barChords.forEach((ch, barIdx) => {
    const rIdx = ROOTS.indexOf(normalizeRoot(ch.root));
    const nextCh = barChords[(barIdx + 1) % barChords.length];
    const nextRoot = clampMidi(36 + ROOTS.indexOf(normalizeRoot(nextCh.root)), 36, 47);
    const type = getChordType(ch.type);
    const rootMidi = clampMidi(36 + rIdx, 36, 47);
    const thirdMidi = clampMidi(rootMidi + (type.intervals[1] ?? 4), 36, 57);
    const fifthMidi = clampMidi(rootMidi + (type.intervals[2] ?? 7), 36, 58);
    const seventhMidi = clampMidi(rootMidi + (type.intervals[3] ?? 10), 36, 59);
    const octMidi = Math.min(59, rootMidi + 12);
    const approach = scale.filter((p) => Math.abs(p - nextRoot) >= 1 && Math.abs(p - nextRoot) <= 2)[0] ?? fifthMidi;
    const barStep = barIdx * 16;

    if (style === 'driving-8ths') {
      for (let s = 0; s < 16; s += 2) {
        let pitch = rootMidi;
        if (s === 6 || s === 12) pitch = rng() < 0.55 ? fifthMidi : octMidi;
        else if (s === 14) pitch = rng() < 0.65 ? approach : octMidi;
        else if (s === 10 && rng() < 0.4) pitch = thirdMidi;
        notes.push({ pitch, step: barStep + s, length: 2, velocity: s % 4 === 0 ? 0.92 : 0.74 });
      }
    } else if (style === 'octave-disco') {
      for (let s = 0; s < 16; s += 2) {
        const pitch = s === 14 && rng() < 0.5 ? approach : (s % 4 === 2 ? octMidi : rootMidi);
        notes.push({ pitch, step: barStep + s, length: 2, velocity: s % 4 === 0 ? 0.92 : 0.78 });
      }
    } else if (style === 'acid-16ths') {
      const pool = [rootMidi, rootMidi, octMidi, fifthMidi, thirdMidi, seventhMidi];
      for (let s = 0; s < 16; s += 1) {
        if (s === 0 || rng() < 0.62) {
          const pitch = s === 0 ? rootMidi : (s === 15 ? approach : pick(pool, rng));
          notes.push({ pitch, step: barStep + s, length: 1, velocity: s % 4 === 0 ? 0.95 : 0.72 });
        }
      }
    } else if (style === 'syncopated-funk') {
      const pattern = pick([
        [[0, 2, rootMidi], [3, 2, rootMidi], [6, 2, octMidi], [8, 2, fifthMidi], [10, 2, rootMidi], [12, 2, thirdMidi], [14, 2, approach]],
        [[0, 2, rootMidi], [2, 1, octMidi], [5, 2, fifthMidi], [8, 2, rootMidi], [11, 2, thirdMidi], [14, 2, approach]],
        [[0, 3, rootMidi], [4, 1, octMidi], [6, 2, seventhMidi], [9, 2, fifthMidi], [12, 2, rootMidi], [14, 2, approach]],
      ], rng);
      pattern.forEach(([s, len, pitch]) => notes.push({ pitch, step: barStep + s, length: len, velocity: s === 0 || s === 8 ? 0.92 : 0.78 }));
    } else if (style === 'sub-808') {
      const subPat = pick([
        [[0, 6, rootMidi], [7, 3, rng() < 0.5 ? fifthMidi : rootMidi], [10, 4, rootMidi], [14, 2, approach]],
        [[0, 8, rootMidi], [8, 4, fifthMidi], [12, 2, rootMidi], [14, 2, approach]],
        [[0, 6, rootMidi], [6, 4, octMidi], [10, 6, rootMidi]],
      ], rng);
      subPat.forEach(([s, len, pitch]) => notes.push({ pitch, step: barStep + s, length: len, velocity: s === 0 ? 0.94 : 0.8 }));
    } else if (style === 'walking-bass') {
      const stepNotes = [rootMidi, rng() < 0.5 ? thirdMidi : fifthMidi, rng() < 0.5 ? fifthMidi : seventhMidi, approach];
      stepNotes.forEach((pitch, q) => notes.push({ pitch, step: barStep + q * 4, length: 4, velocity: q === 0 ? 0.9 : 0.78 }));
    } else if (style === 'reggae-dub') {
      const dubPat = [[2, 3, rootMidi], [6, 2, fifthMidi], [10, 3, rootMidi], [14, 2, rng() < 0.6 ? approach : octMidi]];
      dubPat.forEach(([s, len, pitch]) => notes.push({ pitch, step: barStep + s, length: len, velocity: 0.84 }));
    } else if (style === 'arp-bass') {
      const arpSeq = rng() < 0.5
        ? [rootMidi, thirdMidi, fifthMidi, octMidi, fifthMidi, thirdMidi, rootMidi, approach]
        : [rootMidi, fifthMidi, octMidi, fifthMidi, rootMidi, thirdMidi, fifthMidi, approach];
      arpSeq.forEach((pitch, i) => notes.push({ pitch, step: barStep + i * 2, length: 2, velocity: i % 2 === 0 ? 0.88 : 0.74 }));
    } else if (style === 'gallop') {
      for (let beat = 0; beat < 4; beat += 1) {
        const b = barStep + beat * 4;
        const p = beat === 3 ? fifthMidi : rootMidi;
        notes.push({ pitch: p, step: b, length: 2, velocity: 0.92 });
        notes.push({ pitch: p, step: b + 2, length: 1, velocity: 0.72 });
        notes.push({ pitch: beat === 3 ? approach : (beat === 1 ? octMidi : p), step: b + 3, length: 1, velocity: 0.8 });
      }
    } else {
      // melodic-hook
      const tones = [rootMidi, fifthMidi, thirdMidi, octMidi, seventhMidi, approach];
      hookRhythm.forEach(([s, len], i) => {
        const pitch = i === 0 ? rootMidi : i === hookRhythm.length - 1 ? approach : tones[(i + barIdx) % tones.length];
        notes.push({ pitch, step: barStep + s, length: len, velocity: s === 0 ? 0.92 : 0.78 });
      });
    }
  });
  return notes;
};

export const generateLeadLine = ({ chords, key = 'C', mode = 'major', genre = 'house', rng = Math.random }) => {
  const scale = scalePitchesInRange(key, mode, 60, 83);
  if (!scale.length) return [];
  const spec = GENRES[genre] ?? GENRES.house;
  const allStyles = ['call-and-response', 'arpeggio-sparkle', 'pentatonic-hook', 'syncopated-pluck', 'lyrical-long', 'octave-riff', 'sequence-climb', 'ostinato-counter'];
  const style = rng() < 0.78 && spec.leadStyles?.length ? pick(spec.leadStyles, rng) : pick(allStyles, rng);
  const notes = [];
  const barChords = chords.slice(0, 4);

  const chordPitchesInScale = (ch) => {
    const rIdx = ROOTS.indexOf(normalizeRoot(ch.root));
    const pcs = new Set(getChordType(ch.type).intervals.map((iv) => (rIdx + iv) % 12));
    const matched = scale.filter((p) => pcs.has(p % 12));
    return matched.length ? matched : scale;
  };

  // Pentatonic subset of active scale (degrees 0, 1, 2, 4, 5 for major-ish or 0, 2, 3, 4, 6 for minor-ish)
  const pentatonic = scale.filter((_, idx) => [0, 2, 3, 4, 6].includes(idx % 7));
  const contour = pick(['arch', 'ascending', 'descending', 'wave'], rng);

  if (style === 'arpeggio-sparkle') {
    const stepSize = rng() < 0.45 ? 1 : 2;
    const dir = pick(['up', 'down', 'pendulum'], rng);
    barChords.forEach((ch, barIdx) => {
      const cNotes = chordPitchesInScale(ch);
      const midStart = Math.max(0, Math.floor(cNotes.length / 2) - 2);
      const slice = cNotes.slice(midStart, midStart + 4);
      const seq = dir === 'down' ? [...slice].reverse() : dir === 'pendulum' ? [...slice, ...[...slice].slice(1, -1).reverse()] : slice;
      const barStep = barIdx * 16;
      for (let s = 0; s < 16; s += stepSize) {
        if (barIdx === 3 && s >= 12 && rng() < 0.6) continue;
        const pitch = seq[Math.floor(s / stepSize) % seq.length];
        notes.push({ pitch, step: barStep + s, length: stepSize, velocity: s % 4 === 0 ? 0.88 : 0.7 });
      }
    });
    return notes;
  }

  if (style === 'ostinato-counter') {
    const motifOffsets = pick([[0, 2, 4, 2], [0, 3, 2, 1], [0, 4, 3, 5], [2, 0, 3, 1]], rng);
    const cellSteps = pick([[0, 2, 4, 6], [0, 3, 6, 8], [0, 2, 6, 10]], rng);
    barChords.forEach((ch, barIdx) => {
      const cNotes = chordPitchesInScale(ch);
      const anchor = scale.indexOf(cNotes[Math.floor(cNotes.length * 0.55)] ?? scale[Math.floor(scale.length / 2)]);
      const barStep = barIdx * 16;
      for (let rep = 0; rep < 2; rep += 1) {
        const off = rep * 8;
        cellSteps.forEach((cs, i) => {
          const step = off + (cs % 8);
          if (barIdx === 3 && step >= 12) return;
          const idx = Math.max(0, Math.min(scale.length - 1, anchor + motifOffsets[i % motifOffsets.length]));
          notes.push({ pitch: scale[idx], step: barStep + step, length: 2, velocity: step % 4 === 0 ? 0.86 : 0.7 });
        });
      }
    });
    return notes;
  }

  if (style === 'lyrical-long') {
    let cursor = Math.floor(scale.length * 0.5);
    barChords.forEach((ch, barIdx) => {
      const cNotes = chordPitchesInScale(ch);
      const barStep = barIdx * 16;
      const rhythm = pick([[[0, 6], [6, 4], [10, 6]], [[0, 8], [8, 4], [12, 4]], [[2, 6], [8, 6]], [[0, 4], [4, 4], [8, 8]]], rng);
      rhythm.forEach(([s, len], i) => {
        if (i === 0) {
          const target = cNotes.reduce((best, p) => (Math.abs(p - scale[cursor]) < Math.abs(best - scale[cursor]) ? p : best), cNotes[0]);
          cursor = Math.max(0, scale.indexOf(target));
        } else {
          cursor = Math.max(0, Math.min(scale.length - 1, cursor + pick([-2, -1, 1, 2], rng)));
        }
        notes.push({ pitch: scale[cursor], step: barStep + s, length: len, velocity: i === 0 ? 0.88 : 0.76 });
      });
    });
    return notes;
  }

  if (style === 'sequence-climb') {
    const motif = pick([[0, 1, 2, 1], [0, 2, 1, 3], [2, 1, 0, 2], [0, 1, 3, 2]], rng);
    const baseStart = randInt(2, Math.max(2, Math.floor(scale.length * 0.45)), rng);
    const barShift = contour === 'descending' ? [3, 2, 1, 0] : contour === 'arch' ? [0, 2, 3, 1] : [0, 1, 2, 3];
    barChords.forEach((_, barIdx) => {
      const barStep = barIdx * 16;
      const shift = barShift[barIdx];
      for (let half = 0; half < 2; half += 1) {
        if (barIdx === 3 && half === 1) {
          const idx = Math.max(0, Math.min(scale.length - 1, baseStart + shift));
          notes.push({ pitch: scale[idx], step: barStep + 8, length: 6, velocity: 0.9 });
          continue;
        }
        motif.forEach((m, i) => {
          const idx = Math.max(0, Math.min(scale.length - 1, baseStart + shift + m));
          notes.push({ pitch: scale[idx], step: barStep + half * 8 + i * 2, length: 2, velocity: i === 0 ? 0.88 : 0.74 });
        });
      }
    });
    return notes;
  }

  // call-and-response, pentatonic-hook, syncopated-pluck, octave-riff
  const pool = style === 'pentatonic-hook' && pentatonic.length >= 5 ? pentatonic : scale;
  const motifSteps = style === 'syncopated-pluck'
    ? pick([[0, 3, 6, 10, 14], [2, 5, 8, 11, 14], [0, 3, 6, 8, 11, 14]], rng)
    : style === 'octave-riff'
      ? pick([[0, 2, 4, 6, 8, 10, 12, 14], [0, 1, 2, 4, 6, 8, 10, 12], [0, 2, 3, 6, 8, 10, 11, 14]], rng)
      : (() => {
          const out = [0];
          for (let s = 2; s < 16; s += (rng() < 0.25 ? 1 : 2)) {
            if (rng() < 0.56) out.push(s);
          }
          return [...new Set(out)].sort((a, b) => a - b);
        })();

  let cursorIdx = Math.floor(pool.length * 0.45);
  barChords.forEach((ch, barIdx) => {
    const cNotes = chordPitchesInScale(ch);
    const barStep = barIdx * 16;
    const activeSteps = style === 'call-and-response' && (barIdx === 1 || barIdx === 3)
      ? motifSteps.filter((s) => s <= 10)
      : (barIdx === 3 ? motifSteps.filter((s) => s <= 12) : motifSteps);

    activeSteps.forEach((s, idx) => {
      const nextStep = activeSteps[idx + 1] ?? 16;
      const maxLen = Math.max(1, Math.min(4, nextStep - s));
      const len = idx === activeSteps.length - 1 ? Math.min(4, 16 - s) : (style === 'syncopated-pluck' ? Math.min(2, maxLen) : (rng() < 0.5 ? Math.min(2, maxLen) : maxLen));
      const bias = contour === 'ascending' ? 0.6 : contour === 'descending' ? -0.6 : (contour === 'arch' ? (barIdx < 2 ? 0.5 : -0.5) : 0);
      const delta = Math.round((rng() * 4 - 2) + bias);
      cursorIdx = Math.max(0, Math.min(pool.length - 1, cursorIdx + delta));
      let pitch = pool[cursorIdx];
      if (style === 'octave-riff' && idx % 3 === 2) {
        pitch = clampMidi(pitch + 12, 60, 83);
      } else if (s === 0 || s === 8) {
        const nearby = cNotes.filter((p) => Math.abs(p - pitch) <= 5);
        if (nearby.length) {
          pitch = pick(nearby, rng);
          const found = pool.indexOf(pitch);
          if (found >= 0) cursorIdx = found;
        }
      }
      notes.push({ pitch, step: barStep + s, length: len, velocity: s % 4 === 0 ? 0.88 : 0.74 });
    });
  });
  return notes;
};

export const applyBar4Fill = (drums, rng = Math.random) => {
  const next = Object.fromEntries(DRUM_ROWS.map((r) => [r, [...(drums?.[r] || new Array(TOTAL_STEPS).fill(0))]]));
  const fillBase = 48;
  for (let s = 10; s < 16; s += 1) {
    next.perc[fillBase + s] = 0;
    if (s >= 12) {
      next.snare[fillBase + s] = 0;
      next.clap[fillBase + s] = 0;
    }
  }
  const fillStyle = Math.floor(rng() * 6);
  if (fillStyle === 0) {
    next.perc[fillBase + 12] = 1; next.perc[fillBase + 13] = 1; next.perc[fillBase + 14] = 2; next.snare[fillBase + 15] = 2;
  } else if (fillStyle === 1) {
    next.snare[fillBase + 12] = 1; next.snare[fillBase + 13] = 1; next.snare[fillBase + 14] = 2; next.snare[fillBase + 15] = 2;
  } else if (fillStyle === 2) {
    for (let s = 12; s < 16; s += 1) { next.hat[fillBase + s] = 0; next.openhat[fillBase + s] = 0; }
    next.kick[fillBase + 12] = 2; next.clap[fillBase + 14] = 2; next.snare[fillBase + 15] = 2;
  } else if (fillStyle === 3) {
    next.kick[fillBase + 12] = 2; next.kick[fillBase + 13] = 1; next.kick[fillBase + 14] = 2; next.openhat[fillBase + 14] = 2; next.clap[fillBase + 15] = 2;
  } else if (fillStyle === 4) {
    next.perc[fillBase + 10] = 2; next.snare[fillBase + 12] = 2; next.perc[fillBase + 14] = 2; next.perc[fillBase + 15] = 1;
  } else {
    next.hat[fillBase + 13] = 2; next.openhat[fillBase + 14] = 2; next.snare[fillBase + 15] = 1;
  }
  return next;
};

export const transformNotes = (notes = [], action, { minMidi = 36, maxMidi = 83, rng = Math.random } = {}) => {
  if (action === 'copy-bar1') {
    const bar1 = notes.filter((n) => n.step >= 0 && n.step < 16);
    const out = [];
    for (let b = 0; b < 4; b += 1) {
      for (const n of bar1) out.push({ ...n, step: b * 16 + n.step });
    }
    return out;
  }
  return notes.map((n) => {
    if (action === 'oct-up') return { ...n, pitch: n.pitch + 12 <= maxMidi ? n.pitch + 12 : n.pitch };
    if (action === 'oct-down') return { ...n, pitch: n.pitch - 12 >= minMidi ? n.pitch - 12 : n.pitch };
    if (action === 'shift-left') return { ...n, step: (n.step - 2 + TOTAL_STEPS) % TOTAL_STEPS };
    if (action === 'shift-right') return { ...n, step: (n.step + 2) % TOTAL_STEPS };
    if (action === 'humanize') {
      const jitter = (rng() * 0.28) - 0.14;
      const vel = Math.max(0.35, Math.min(1, Number(((n.velocity ?? 0.8) + jitter).toFixed(2))));
      return { ...n, velocity: vel };
    }
    return { ...n };
  });
};

export const sunoSeedRepeats = (bpm = 120) => {
  const cleanBpm = Math.max(40, Math.min(240, Number(bpm) || 120));
  const loopSec = 16 * (60 / cleanBpm); // 4 bars = 16 beats
  const ideal = Math.round(30 / loopSec);
  return Math.max(1, Math.min(8, ideal));
};

export const encodeGrooveHash = (groove) => {
  const json = JSON.stringify(groove);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const decodeGrooveHash = (encoded) => {
  try {
    const clean = String(encoded || '').replace(/^#?gb=/, '').trim();
    if (!clean) return null;
    const b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || !Array.isArray(parsed.chords) || parsed.chords.length !== 4) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const generateRandomGroove = ({ key = 'C', mode = 'minor', genre = 'house', rng = Math.random, existingGroove = null, locks = {} } = {}) => {
  const cleanKey = normalizeRoot(key);
  const gSpec = GENRES[genre] ?? GENRES.house;
  const flavor = rng() < 0.7 ? gSpec.flavor : pick(['mixed', 'sevenths', 'triads'], rng);
  const chords = locks.chords && existingGroove?.chords?.length === 4
    ? existingGroove.chords.map((c) => ({ ...c }))
    : generateRandomProgression({ key: cleanKey, mode, length: 4, flavor, rng }).map((c) => ({ root: c.root, type: c.type }));
  const drums = locks.drums && existingGroove?.drums
    ? Object.fromEntries(DRUM_ROWS.map((r) => [r, [...(existingGroove.drums[r] || new Array(TOTAL_STEPS).fill(0))]]))
    : buildGenreDrums(genre, rng);
  const bass = locks.bass && existingGroove?.bass
    ? existingGroove.bass.map((n) => ({ ...n }))
    : generateBassLine({ chords, key: cleanKey, mode, genre, rng });
  const lead = locks.lead && existingGroove?.lead
    ? existingGroove.lead.map((n) => ({ ...n }))
    : generateLeadLine({ chords, key: cleanKey, mode, genre, rng });
  const bpm = existingGroove && (locks.chords || locks.drums || locks.bass || locks.lead)
    ? existingGroove.bpm
    : (gSpec.bpmRange ? randInt(gSpec.bpmRange[0], gSpec.bpmRange[1], rng) : gSpec.bpm);
  const swing = gSpec.swingRange ? randInt(gSpec.swingRange[0], gSpec.swingRange[1], rng) : gSpec.swing;
  return {
    key: cleanKey,
    mode,
    genre,
    bpm,
    swing,
    drumKit: locks.drums && existingGroove?.drumKit ? existingGroove.drumKit : (GENRE_DEFAULT_KIT[genre] ?? '909'),
    chordSound: locks.chords && existingGroove?.chordSound ? existingGroove.chordSound : (gSpec.chordSounds ? pick(gSpec.chordSounds, rng) : gSpec.chordSound),
    chordRhythm: locks.chords && existingGroove?.chordRhythm ? existingGroove.chordRhythm : (gSpec.chordRhythms ? pick(gSpec.chordRhythms, rng) : gSpec.chordRhythm),
    bassSound: locks.bass && existingGroove?.bassSound ? existingGroove.bassSound : (gSpec.bassSounds ? pick(gSpec.bassSounds, rng) : gSpec.bassSound),
    leadSound: locks.lead && existingGroove?.leadSound ? existingGroove.leadSound : (gSpec.leadSounds ? pick(gSpec.leadSounds, rng) : gSpec.leadSound),
    chords,
    drums,
    bass,
    lead,
  };
};

export const mutateGroove = (groove, mutation = {}, rng = Math.random) => {
  const next = {
    ...groove,
    chords: groove.chords.map((c) => ({ ...c })),
    drums: Object.fromEntries(DRUM_ROWS.map((r) => [r, [...(groove.drums?.[r] || new Array(TOTAL_STEPS).fill(0))]])),
    bass: (groove.bass || []).map((n) => ({ ...n })),
    lead: (groove.lead || []).map((n) => ({ ...n })),
  };
  if (mutation.drumKit && DRUM_KITS[mutation.drumKit]) next.drumKit = mutation.drumKit;
  if (mutation.drumsDensity === 'busier') {
    for (let s = 0; s < TOTAL_STEPS; s += 1) {
      if (!next.drums.hat[s] && rng() < 0.35) next.drums.hat[s] = 1;
      if (!next.drums.perc[s] && s % 2 === 1 && rng() < 0.14) next.drums.perc[s] = 1;
    }
  } else if (mutation.drumsDensity === 'sparser') {
    for (let s = 0; s < TOTAL_STEPS; s += 1) {
      if (s % 4 !== 0 && next.drums.hat[s] && rng() < 0.45) next.drums.hat[s] = 0;
      if (next.drums.perc[s] && rng() < 0.55) next.drums.perc[s] = 0;
    }
  } else if (mutation.drumsDensity === 'new_fill') {
    next.drums = applyBar4Fill(next.drums, rng);
  }
  if (mutation.transposeBass === 12) next.bass = transformNotes(next.bass, 'oct-up', { minMidi: 36, maxMidi: 59, rng });
  if (mutation.transposeBass === -12) next.bass = transformNotes(next.bass, 'oct-down', { minMidi: 36, maxMidi: 59, rng });
  if (mutation.transposeLead === 12) next.lead = transformNotes(next.lead, 'oct-up', { minMidi: 60, maxMidi: 83, rng });
  if (mutation.transposeLead === -12) next.lead = transformNotes(next.lead, 'oct-down', { minMidi: 60, maxMidi: 83, rng });
  if (mutation.humanize) {
    next.bass = transformNotes(next.bass, 'humanize', { minMidi: 36, maxMidi: 59, rng });
    next.lead = transformNotes(next.lead, 'humanize', { minMidi: 60, maxMidi: 83, rng });
  }
  if (mutation.variation === 'b_section') {
    next.chords = [next.chords[2], next.chords[3], next.chords[0], next.chords[1]];
    next.drums = applyBar4Fill(next.drums, rng);
    next.lead = generateLeadLine({ chords: next.chords, key: next.key, mode: next.mode, genre: next.genre, rng });
  }
  return next;
};

// ---- Synth & Drum Profiles + Live Audition ----
const CHORD_PROFILES = {
  keys: { wave: 'triangle', cutoff: 3400, attack: 0.008, release: 0.35 },
  piano: { wave: 'triangle', cutoff: 2900, attack: 0.004, release: 0.4 },
  pad: { wave: 'sawtooth', cutoff: 1350, attack: 0.28, release: 0.7 },
  synth: { wave: 'sawtooth', cutoff: 1900, attack: 0.012, release: 0.24 },
  organ: { wave: 'sine', cutoff: 4200, attack: 0.02, release: 0.18 },
  pluck: { wave: 'triangle', cutoff: 2600, attack: 0.004, release: 0.2 },
};
const BASS_PROFILES = {
  sub: { wave: 'sine', cutoff: 420, attack: 0.006, release: 0.14 },
  acid: { wave: 'sawtooth', cutoff: 1100, attack: 0.004, release: 0.12 },
  'fm-pluck': { wave: 'triangle', cutoff: 1400, attack: 0.004, release: 0.15 },
  'analog-saw': { wave: 'sawtooth', cutoff: 820, attack: 0.008, release: 0.14 },
};
const LEAD_PROFILES = {
  'saw-lead': { wave: 'sawtooth', cutoff: 2400, attack: 0.01, release: 0.22 },
  'square-chip': { wave: 'square', cutoff: 3600, attack: 0.003, release: 0.1 },
  'bell-keys': { wave: 'sine', cutoff: 4200, attack: 0.006, release: 0.35 },
  'warm-pluck': { wave: 'triangle', cutoff: 2200, attack: 0.005, release: 0.2 },
};

const applyTone = (base, toneSpec) => {
  if (!toneSpec) return base;
  const cutMult = toneSpec.cutoff != null ? Math.max(0.2, Math.min(2.5, Number(toneSpec.cutoff))) : 1;
  const relMult = toneSpec.release != null ? Math.max(0.25, Math.min(2.5, Number(toneSpec.release))) : 1;
  return {
    ...base,
    cutoff: Math.max(180, Math.min(9000, base.cutoff * cutMult)),
    release: Math.max(0.04, Math.min(1.8, base.release * relMult)),
  };
};

// ---- Offline Audio Renderer (Drums + Chords + Bass + Lead + Sidechain + Master FX) ----
const scheduleSynthNote = (ctx, dest, { midi, start, duration, velocity = 0.8, wave = 'triangle', cutoff = 2400, attack = 0.008, release = 0.16, pan = 0, gainScale = 0.25 }) => {
  const osc = ctx.createOscillator();
  const flt = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(440 * (2 ** ((midi - 69) / 12)), start);
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(cutoff, start);
  const peak = Math.max(0.001, gainScale * velocity);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.45), start + Math.min(duration, attack + 0.22));
  gain.gain.setValueAtTime(Math.max(0.0001, peak * 0.45), start + duration);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + release);
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, start);
    osc.connect(flt).connect(gain).connect(panner).connect(dest);
  } else {
    osc.connect(flt).connect(gain).connect(dest);
  }
  osc.start(start);
  osc.stop(start + duration + release + 0.03);
};

const scheduleDrumHit = (ctx, dest, row, time, vel, sr, kitId = '909') => {
  const kit = DRUM_KITS[kitId] ?? DRUM_KITS['909'];
  if (row === 'kick') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kitId === 'chip8' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kit.kickStart, time);
    osc.frequency.exponentialRampToValueAtTime(kit.kickEnd, time + 0.085);
    g.gain.setValueAtTime(0.55 * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + kit.kickDur);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + kit.kickDur + 0.02);
    return;
  }
  if (row === 'perc') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kitId === 'chip8' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(kit.percStart, time);
    osc.frequency.exponentialRampToValueAtTime(kit.percEnd, time + 0.09);
    g.gain.setValueAtTime(0.3 * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.16);
    return;
  }
  const dur = row === 'openhat' ? 0.26 : row === 'snare' ? 0.16 : row === 'clap' ? 0.14 : 0.05;
  const buf = ctx.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const flt = ctx.createBiquadFilter();
  flt.type = row === 'clap' ? 'bandpass' : 'highpass';
  flt.frequency.value = row === 'snare' ? kit.snareFreq : row === 'clap' ? kit.clapFreq : row === 'openhat' ? kit.hatFreq * 0.8 : kit.hatFreq;
  const g = ctx.createGain();
  const amp = row === 'hat' ? 0.16 : row === 'openhat' ? 0.18 : 0.34;
  g.gain.setValueAtTime(amp * vel, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(flt).connect(g).connect(dest);
  src.start(time);
  if (row === 'snare') {
    const tone = ctx.createOscillator();
    const tg = ctx.createGain();
    tone.type = kitId === 'chip8' ? 'square' : 'sine';
    tone.frequency.setValueAtTime(kit.snareTone, time);
    tg.gain.setValueAtTime(0.24 * vel, time);
    tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    tone.connect(tg).connect(dest);
    tone.start(time);
    tone.stop(time + 0.11);
  }
};

export const auditionNote = (ctx, { midi = 60, role = 'lead', sound, tone } = {}) => {
  if (!ctx) return;
  const base = role === 'bass'
    ? (BASS_PROFILES[sound] ?? BASS_PROFILES.sub)
    : role === 'chords'
      ? (CHORD_PROFILES[sound] ?? CHORD_PROFILES.keys)
      : (LEAD_PROFILES[sound] ?? LEAD_PROFILES['saw-lead']);
  const prof = applyTone(base, tone);
  scheduleSynthNote(ctx, ctx.destination, { ...prof, midi, start: ctx.currentTime + 0.005, duration: 0.24, velocity: 0.82, gainScale: role === 'bass' ? 0.34 : 0.24 });
};

export const auditionChord = (ctx, { chord, sound = 'keys', tone } = {}) => {
  if (!ctx || !chord) return;
  const [notes] = buildVoicedProgression({ chords: [chord], voicing: 'voice-led', register: 0, includeBass: true });
  const prof = applyTone(CHORD_PROFILES[sound] ?? CHORD_PROFILES.keys, tone);
  const scale = 0.24 / Math.sqrt(Math.max(1, notes.length));
  notes.forEach((m, i) => scheduleSynthNote(ctx, ctx.destination, { ...prof, midi: m, start: ctx.currentTime + 0.005 + i * 0.018, duration: 0.72, velocity: 0.85, gainScale: scale }));
};

export const auditionDrum = (ctx, row, kitId = '909') => {
  if (!ctx) return;
  scheduleDrumHit(ctx, ctx.destination, row, ctx.currentTime + 0.005, 0.9, ctx.sampleRate, kitId);
};

export const reharmonizeToChords = (groove) => {
  const scaleBass = scalePitchesInRange(groove.key, groove.mode, 36, 59);
  const scaleLead = scalePitchesInRange(groove.key, groove.mode, 60, 83);
  const nearest = (val, pool) => pool.reduce((best, p) => (Math.abs(p - val) < Math.abs(best - val) ? p : best), pool[0] ?? val);
  const chordPitchesFor = (ch, minM, maxM) => {
    const rIdx = ROOTS.indexOf(normalizeRoot(ch.root));
    const pcs = new Set(getChordType(ch.type).intervals.map((iv) => (rIdx + iv) % 12));
    const out = [];
    for (let m = minM; m <= maxM; m += 1) if (pcs.has(m % 12)) out.push(m);
    return out;
  };
  const nextBass = (groove.bass || []).map((n) => {
    const barIdx = Math.min(3, Math.floor(n.step / 16));
    const ch = groove.chords[barIdx] || groove.chords[0];
    const cNotes = chordPitchesFor(ch, 36, 59);
    const strong = (n.step % 4 === 0);
    if (n.step % 16 === 0) {
      const rootMidi = clampMidi(36 + ROOTS.indexOf(normalizeRoot(ch.root)), 36, 47);
      return { ...n, pitch: rootMidi };
    }
    return { ...n, pitch: nearest(n.pitch, strong && cNotes.length ? cNotes : (scaleBass.length ? scaleBass : cNotes)) };
  });
  const nextLead = (groove.lead || []).map((n) => {
    const barIdx = Math.min(3, Math.floor(n.step / 16));
    const ch = groove.chords[barIdx] || groove.chords[0];
    const cNotes = chordPitchesFor(ch, 60, 83);
    const strong = (n.step % 4 === 0);
    return { ...n, pitch: nearest(n.pitch, strong && cNotes.length ? cNotes : (scaleLead.length ? scaleLead : cNotes)) };
  });
  return { ...groove, bass: nextBass, lead: nextLead };
};

export const buildPatternBVariation = (patternA, rng = Math.random) => {
  const base = mutateGroove(patternA, { variation: 'b_section', drumsDensity: 'busier', humanize: true }, rng);
  // Add a subtle 2x ratchet accent on Bar 4 hat or snare for B-section lift
  base.drums.hat[48 + 14] = 3;
  base.bass = generateBassLine({ chords: base.chords, key: base.key, mode: base.mode, genre: base.genre, rng });
  return base;
};

export const buildSunoPromptFromGroove = (groove, fx = {}) => {
  const gSpec = GENRES[groove.genre] ?? GENRES.house;
  const kit = DRUM_KITS[groove.drumKit || '909'] ?? DRUM_KITS['909'];
  const chordSeq = (groove.chords || []).map((c) => chordSymbol(c.root, c.type)).join(' - ');
  const parts = [
    `${gSpec.label} groove`,
    `${groove.bpm} BPM`,
    `${groove.key} ${groove.mode}`,
    `${kit.label} drums`,
    `${groove.chordSound} chords (${groove.chordRhythm})`,
    `${groove.bassSound} bass`,
    `${groove.leadSound} lead`,
  ];
  if ((groove.swing || 0) >= 18) parts.push('swung pocket');
  if ((fx.sidechain || 0) >= 0.35) parts.push('sidechain pump');
  if ((fx.grit || 0) >= 0.25) parts.push('lo-fi vinyl warmth and subtle grit');
  if ((fx.reverb || 0) >= 0.35 || (fx.delay || 0) >= 0.3) parts.push('spacious reverb and dotted-eighth delay');
  parts.push(`4-bar progression ${chordSeq}`);
  return `${parts.join(', ')}.`;
};

// Lightweight Standard MIDI File (Format 0 / Format 1) parser for importing .mid into Bass, Lead, or Drums
export const parseMidiToGrooveTrack = (bytes, target = 'lead') => {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length < 14 || String.fromCharCode(data[0], data[1], data[2], data[3]) !== 'MThd') {
    throw new Error('Not a valid Standard MIDI File (.mid).');
  }
  const readU16 = (o) => (data[o] << 8) | data[o + 1];
  const readU32 = (o) => ((data[o] << 24) | (data[o + 1] << 16) | (data[o + 2] << 8) | data[o + 3]) >>> 0;
  const numTracks = readU16(10);
  const ppq = readU16(12) || 480;
  const ticksPerStep = ppq / 4;

  let pos = 8 + readU32(4);
  const rawNotes = [];
  for (let t = 0; t < numTracks && pos + 8 <= data.length; t += 1) {
    const id = String.fromCharCode(data[pos], data[pos + 1], data[pos + 2], data[pos + 3]);
    const len = readU32(pos + 4);
    pos += 8;
    const end = Math.min(data.length, pos + len);
    if (id !== 'MTrk') { pos = end; continue; }
    let tick = 0;
    let runningStatus = 0;
    const active = new Map();
    while (pos < end) {
      let delta = 0;
      while (pos < end) {
        const b = data[pos++];
        delta = (delta << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      tick += delta;
      if (pos >= end) break;
      let status = data[pos];
      if (status >= 0x80) {
        pos += 1;
        if (status < 0xf0) runningStatus = status;
      } else {
        status = runningStatus;
      }
      if (status === 0xff) {
        pos += 1; // meta type
        let mlen = 0;
        while (pos < end) { const b = data[pos++]; mlen = (mlen << 7) | (b & 0x7f); if ((b & 0x80) === 0) break; }
        pos += mlen;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        let slen = 0;
        while (pos < end) { const b = data[pos++]; slen = (slen << 7) | (b & 0x7f); if ((b & 0x80) === 0) break; }
        pos += slen;
        continue;
      }
      const cmd = status & 0xf0;
      const ch = status & 0x0f;
      if (cmd === 0xc0 || cmd === 0xd0) { pos += 1; continue; }
      const d1 = data[pos++] ?? 0;
      const d2 = data[pos++] ?? 0;
      const key = `${ch}:${d1}`;
      if (cmd === 0x90 && d2 > 0) {
        active.set(key, { pitch: d1, startTick: tick, velocity: d2 / 127, channel: ch });
      } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
        const open = active.get(key);
        if (open) {
          rawNotes.push({ ...open, endTick: Math.max(open.startTick + 1, tick) });
          active.delete(key);
        }
      }
    }
    for (const open of active.values()) rawNotes.push({ ...open, endTick: open.startTick + ticksPerStep });
    pos = end;
  }

  if (target === 'drums') {
    const drumNotes = rawNotes.filter((n) => n.channel === 9);
    const src = drumNotes.length ? drumNotes : rawNotes;
    const drums = Object.fromEntries(DRUM_ROWS.map((r) => [r, new Array(TOTAL_STEPS).fill(0)]));
    const mapPitch = (p) => {
      if (p === 35 || p === 36) return 'kick';
      if (p === 38 || p === 40) return 'snare';
      if (p === 39) return 'clap';
      if (p === 42 || p === 44) return 'hat';
      if (p === 46) return 'openhat';
      return 'perc';
    };
    for (const n of src) {
      const step = Math.round(n.startTick / ticksPerStep);
      if (step < 0 || step >= TOTAL_STEPS) continue;
      const row = mapPitch(n.pitch);
      drums[row][step] = n.velocity >= 0.85 ? 2 : 1;
    }
    return { drums, importedCount: src.length };
  }

  const melodic = rawNotes.filter((n) => n.channel !== 9);
  const minM = target === 'bass' ? 36 : 60;
  const maxM = target === 'bass' ? 59 : 83;
  const notes = [];
  for (const n of melodic) {
    const step = Math.round(n.startTick / ticksPerStep);
    if (step < 0 || step >= TOTAL_STEPS) continue;
    const len = Math.max(1, Math.min(TOTAL_STEPS - step, Math.round((n.endTick - n.startTick) / ticksPerStep) || 1));
    notes.push({ pitch: clampMidi(n.pitch, minM, maxM), step, length: len, velocity: Number(Math.max(0.25, Math.min(1, n.velocity)).toFixed(2)) });
  }
  return { notes, importedCount: notes.length };
};

const makeGritCurve = (amount = 0) => {
  const steps = Math.max(4, Math.round(32 - amount * 24));
  const samples = 256;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    const crushed = Math.round(x * steps) / steps;
    curve[i] = x * (1 - amount * 0.65) + crushed * (amount * 0.65);
  }
  return curve;
};

const renderSections = async ({ sections = [], tracks = ['drums', 'chords', 'bass', 'lead'], mixer = {}, fx = {}, tone = {}, sampleRate = SAMPLE_RATE, applyMasterFx = true }) => {
  const OfflineContext = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error('Offline audio rendering is not supported in this browser.');
  if (!sections.length) throw new Error('At least one pattern section is required.');
  const baseGroove = sections[0];
  const bpm = Math.max(40, Math.min(240, Number(baseGroove.bpm) || 120));
  const beatSec = 60 / bpm;
  const stepSec = beatSec / 4;
  const loopSec = TOTAL_STEPS * stepSec;
  const tailSec = applyMasterFx ? (0.8 + ((fx?.reverb || 0) > 0.05 || (fx?.delay || 0) > 0.05 ? 0.9 : 0)) : 0.45;
  const totalSec = loopSec * sections.length + tailSec;

  const ctx = new OfflineContext(2, Math.ceil(totalSec * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.8;
  let busOut = master;

  const gritAmt = Math.max(0, Math.min(1, Number(fx?.grit) || 0));
  if (applyMasterFx && gritAmt > 0.02) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeGritCurve(gritAmt);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(1800, 9500 - gritAmt * 6200);
    busOut.connect(shaper).connect(lp);
    busOut = lp;

    // Subtle vinyl crackle / warmth noise floor
    const noiseLen = Math.ceil(totalSec * sampleRate);
    const noiseBuf = ctx.createBuffer(2, noiseLen, sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = noiseBuf.getChannelData(ch);
      for (let i = 0; i < noiseLen; i += 1) {
        const pop = Math.random() < 0.00022 * gritAmt ? (Math.random() * 2 - 1) * 0.45 : 0;
        d[i] = ((Math.random() * 2 - 1) * 0.012 * gritAmt) + pop;
      }
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuf;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.45;
    nSrc.connect(nGain).connect(busOut);
    nSrc.start(0);
  }

  if (applyMasterFx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    busOut.connect(comp);
    connectMasterFx(ctx, comp, ctx.destination, { ...fx, bpm });
  } else {
    busOut.connect(ctx.destination);
  }

  const sidechainAmt = Math.max(0, Math.min(1, Number(fx?.sidechain) || 0));
  const widthAmt = fx?.width != null ? Math.max(0, Math.min(1, Number(fx.width))) : 0.5;
  const duckBus = ctx.createGain();
  duckBus.gain.setValueAtTime(1, 0);
  duckBus.connect(master);

  const trackSet = new Set(tracks);
  const soloAny = Boolean(mixer.soloDrums || mixer.soloChords || mixer.soloBass || mixer.soloLead);
  const effVol = (mute, solo, vol) => (mute || (soloAny && !solo) ? 0 : vol);
  const volD = trackSet.has('drums') ? effVol(mixer.muteDrums, mixer.soloDrums, mixer.volDrums ?? 0.85) : 0;
  const volC = trackSet.has('chords') ? effVol(mixer.muteChords, mixer.soloChords, mixer.volChords ?? 0.7) : 0;
  const volB = trackSet.has('bass') ? effVol(mixer.muteBass, mixer.soloBass, mixer.volBass ?? 0.8) : 0;
  const volL = trackSet.has('lead') ? effVol(mixer.muteLead, mixer.soloLead, mixer.volLead ?? 0.75) : 0;

  sections.forEach((groove, secIdx) => {
    const secOff = secIdx * loopSec;
    const swing = Math.max(0, Math.min(60, Number(groove.swing) || 0));
    const swingFor = (s) => (s % 2 === 1 && swing > 0 ? (swing / 100) * stepSec * 0.62 : 0);
    const chordPlan = buildVoicedProgression({ chords: groove.chords.slice(0, 4), voicing: 'voice-led', register: 0, includeBass: false });
    const cProf = applyTone(CHORD_PROFILES[groove.chordSound] ?? CHORD_PROFILES.keys, tone.chords);
    const bProf = applyTone(BASS_PROFILES[groove.bassSound] ?? BASS_PROFILES.sub, tone.bass);
    const lProf = applyTone(LEAD_PROFILES[groove.leadSound] ?? LEAD_PROFILES['saw-lead'], tone.lead);
    const kitId = groove.drumKit || GENRE_DEFAULT_KIT[groove.genre] || '909';

    if (sidechainAmt > 0.02 && (volC > 0 || volB > 0)) {
      const duckMin = Math.max(0.12, 1 - sidechainAmt * 0.82);
      const duckRel = Math.min(beatSec * 0.55, 0.24);
      for (let s = 0; s < TOTAL_STEPS; s += 1) {
        if (groove.drums?.kick?.[s]) {
          const kt = secOff + s * stepSec + swingFor(s);
          duckBus.gain.setValueAtTime(1, Math.max(0, kt - 0.004));
          duckBus.gain.linearRampToValueAtTime(duckMin, kt + 0.012);
          duckBus.gain.exponentialRampToValueAtTime(1, kt + duckRel);
        }
      }
    }

    if (volD > 0) {
      for (let s = 0; s < TOTAL_STEPS; s += 1) {
        const t = secOff + s * stepSec + swingFor(s);
        for (const row of DRUM_ROWS) {
          const lvl = groove.drums?.[row]?.[s] || 0;
          if (lvl === 3) {
            scheduleDrumHit(ctx, master, row, t, 0.95 * volD, sampleRate, kitId);
            scheduleDrumHit(ctx, master, row, t + stepSec * 0.5, 0.78 * volD, sampleRate, kitId);
          } else if (lvl) {
            scheduleDrumHit(ctx, master, row, t, (lvl === 2 ? 1.0 : 0.72) * volD, sampleRate, kitId);
          }
        }
      }
    }

    if (volC > 0) {
      const barSec = 16 * stepSec;
      const panSpread = widthAmt * 0.75;
      chordPlan.forEach((notes, barIdx) => {
        const barStart = secOff + barIdx * barSec;
        const scale = (0.22 * volC) / Math.sqrt(Math.max(1, notes.length));
        const rhythm = groove.chordRhythm || 'block';
        const notePan = (i) => ((i / Math.max(1, notes.length - 1)) * 2 - 1) * panSpread;
        if (rhythm === 'pulse') {
          for (let b = 0; b < 4; b += 1) {
            notes.forEach((m, i) => scheduleSynthNote(ctx, duckBus, { ...cProf, midi: m, start: barStart + b * beatSec, duration: beatSec * 0.78, velocity: b === 0 ? 0.9 : 0.7, pan: notePan(i), gainScale: scale }));
          }
        } else if (rhythm === 'syncopated') {
          [0, 1.5, 2.5].forEach((bOff) => {
            notes.forEach((m, i) => scheduleSynthNote(ctx, duckBus, { ...cProf, midi: m, start: barStart + bOff * beatSec, duration: beatSec * 0.9, velocity: 0.82, pan: notePan(i), gainScale: scale }));
          });
        } else if (rhythm === 'strum') {
          notes.forEach((m, i) => scheduleSynthNote(ctx, duckBus, { ...cProf, midi: m, start: barStart + i * 0.032, duration: barSec * 0.92, velocity: 0.85, pan: notePan(i), gainScale: scale }));
        } else {
          notes.forEach((m, i) => scheduleSynthNote(ctx, duckBus, { ...cProf, midi: m, start: barStart, duration: barSec * 0.95, velocity: 0.84, pan: notePan(i), gainScale: scale }));
        }
      });
    }

    if (volB > 0) {
      for (const n of groove.bass || []) {
        const start = secOff + n.step * stepSec + swingFor(n.step);
        const dur = Math.max(0.05, n.length * stepSec * 0.9);
        scheduleSynthNote(ctx, duckBus, { ...bProf, midi: n.pitch, start, duration: dur, velocity: n.velocity ?? 0.85, pan: 0, gainScale: 0.36 * volB });
      }
    }

    if (volL > 0) {
      const leadPan = widthAmt * 0.32;
      for (const n of groove.lead || []) {
        const start = secOff + n.step * stepSec + swingFor(n.step);
        const dur = Math.max(0.05, n.length * stepSec * 0.92);
        scheduleSynthNote(ctx, master, { ...lProf, midi: n.pitch, start, duration: dur, velocity: n.velocity ?? 0.8, pan: (n.step % 8 < 4 ? leadPan : -leadPan * 0.5), gainScale: 0.24 * volL });
      }
    }
  });

  const buffer = await ctx.startRendering();
  return { channels: [buffer.getChannelData(0), buffer.getChannelData(1)], sampleRate: buffer.sampleRate, duration: buffer.duration, buffer };
};

export const renderGrooveOffline = async ({ groove, mixer = {}, fx = {}, tone = {}, repeats = 2, sampleRate = SAMPLE_RATE }) => (
  renderSections({ sections: Array.from({ length: repeats }, () => groove), tracks: ['drums', 'chords', 'bass', 'lead'], mixer, fx, tone, sampleRate, applyMasterFx: true })
);

export const renderArrangementOffline = async ({ patternA, patternB, chain = ['A'], mixer = {}, fx = {}, tone = {}, repeats = 1, sampleRate = SAMPLE_RATE }) => {
  const sections = [];
  for (let r = 0; r < repeats; r += 1) {
    for (const slot of chain) sections.push(slot === 'B' && patternB ? patternB : patternA);
  }
  return renderSections({ sections, tracks: ['drums', 'chords', 'bass', 'lead'], mixer, fx, tone, sampleRate, applyMasterFx: true });
};

export const renderGrooveStemOffline = async ({ groove, patternB = null, chain = ['A'], track, fx = {}, tone = {}, repeats = 2, sampleRate = SAMPLE_RATE }) => {
  const sections = [];
  for (let r = 0; r < repeats; r += 1) {
    for (const slot of chain) sections.push(slot === 'B' && patternB ? patternB : groove);
  }
  return renderSections({ sections, tracks: [track], mixer: { volDrums: 1, volChords: 1, volBass: 1, volLead: 1 }, fx, tone, sampleRate, applyMasterFx: true });
};

export const renderGrooveSingleLiveStem = async ({ groove, track, fx = {}, tone = {}, sampleRate = SAMPLE_RATE }) => (
  renderSections({ sections: [groove], tracks: [track], mixer: { volDrums: 1, volChords: 1, volBass: 1, volLead: 1 }, fx: { sidechain: fx.sidechain || 0, width: fx.width ?? 0.5 }, tone, sampleRate, applyMasterFx: false })
);

export const renderGrooveLiveStems = async ({ groove, fx = {}, tone = {}, sampleRate = SAMPLE_RATE }) => {
  const names = ['drums', 'chords', 'bass', 'lead'];
  const rendered = await Promise.all(names.map((track) => (
    renderGrooveSingleLiveStem({ groove, track, fx, tone, sampleRate })
  )));
  return Object.fromEntries(names.map((n, i) => [n, rendered[i]]));
};

export const encodeArrangementMidi = ({ patternA, patternB = null, chain = ['A'], repeats = 1 }) => {
  const bpm = Math.max(40, Math.min(240, Number(patternA.bpm) || 120));
  const loopTicks = TOTAL_STEPS * STEP_TICKS;
  const drumNotes = [];
  const chordNotes = [];
  const bassNotes = [];
  const leadNotes = [];
  const sections = [];
  for (let r = 0; r < repeats; r += 1) {
    for (const slot of chain) sections.push(slot === 'B' && patternB ? patternB : patternA);
  }

  sections.forEach((groove, secIdx) => {
    const off = secIdx * loopTicks;
    const chordPlan = buildVoicedProgression({ chords: groove.chords.slice(0, 4), voicing: 'voice-led', register: 0, includeBass: false });
    for (let s = 0; s < TOTAL_STEPS; s += 1) {
      for (const row of DRUM_ROWS) {
        const lvl = groove.drums?.[row]?.[s] || 0;
        if (lvl === 3) {
          drumNotes.push({ pitch: GM_DRUMS[row], start: off + s * STEP_TICKS, duration: 50, velocity: 0.95 });
          drumNotes.push({ pitch: GM_DRUMS[row], start: off + s * STEP_TICKS + Math.floor(STEP_TICKS / 2), duration: 50, velocity: 0.78 });
        } else if (lvl) {
          drumNotes.push({ pitch: GM_DRUMS[row], start: off + s * STEP_TICKS, duration: 90, velocity: lvl === 2 ? 1.0 : 0.72 });
        }
      }
    }
    chordPlan.forEach((notes, barIdx) => {
      const start = off + barIdx * 16 * STEP_TICKS;
      notes.forEach((pitch) => chordNotes.push({ pitch, start, duration: 16 * STEP_TICKS, velocity: 0.72 }));
    });
    for (const n of groove.bass || []) {
      bassNotes.push({ pitch: n.pitch, start: off + n.step * STEP_TICKS, duration: n.length * STEP_TICKS, velocity: n.velocity ?? 0.85 });
    }
    for (const n of groove.lead || []) {
      leadNotes.push({ pitch: n.pitch, start: off + n.step * STEP_TICKS, duration: n.length * STEP_TICKS, velocity: n.velocity ?? 0.8 });
    }
  });

  return encodeMultiTrackMidi({
    bpm,
    beatsPerBar: 4,
    ppq: PPQ,
    tracks: [
      { name: 'Drums', channel: 9, notes: drumNotes },
      { name: 'Chords', channel: 0, program: 4, notes: chordNotes },
      { name: 'Bass', channel: 1, program: 38, notes: bassNotes },
      { name: 'Lead', channel: 2, program: 81, notes: leadNotes },
    ].filter((t) => t.notes.length),
  });
};

export const encodeGrooveMidi = ({ groove, repeats = 1 }) => (
  encodeArrangementMidi({ patternA: groove, chain: ['A'], repeats })
);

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

export const generateRandomGroove = ({ key = 'C', mode = 'minor', genre = 'house', rng = Math.random } = {}) => {
  const cleanKey = normalizeRoot(key);
  const gSpec = GENRES[genre] ?? GENRES.house;
  const flavor = rng() < 0.7 ? gSpec.flavor : pick(['mixed', 'sevenths', 'triads'], rng);
  const chords = generateRandomProgression({ key: cleanKey, mode, length: 4, flavor, rng }).map((c) => ({
    root: c.root,
    type: c.type,
  }));
  const drums = buildGenreDrums(genre, rng);
  const bass = generateBassLine({ chords, key: cleanKey, mode, genre, rng });
  const lead = generateLeadLine({ chords, key: cleanKey, mode, genre, rng });
  const bpm = gSpec.bpmRange ? randInt(gSpec.bpmRange[0], gSpec.bpmRange[1], rng) : gSpec.bpm;
  const swing = gSpec.swingRange ? randInt(gSpec.swingRange[0], gSpec.swingRange[1], rng) : gSpec.swing;
  return {
    key: cleanKey,
    mode,
    genre,
    bpm,
    swing,
    chordSound: gSpec.chordSounds ? pick(gSpec.chordSounds, rng) : gSpec.chordSound,
    chordRhythm: gSpec.chordRhythms ? pick(gSpec.chordRhythms, rng) : gSpec.chordRhythm,
    bassSound: gSpec.bassSounds ? pick(gSpec.bassSounds, rng) : gSpec.bassSound,
    leadSound: gSpec.leadSounds ? pick(gSpec.leadSounds, rng) : gSpec.leadSound,
    chords,
    drums,
    bass,
    lead,
  };
};

// ---- Offline Audio Renderer (Drums + Chords + Bass + Lead + Master FX) ----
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

const scheduleDrumHit = (ctx, dest, row, time, vel, sr) => {
  if (row === 'kick') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
    g.gain.setValueAtTime(0.55 * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.3);
    return;
  }
  if (row === 'perc') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, time);
    osc.frequency.exponentialRampToValueAtTime(110, time + 0.09);
    g.gain.setValueAtTime(0.32 * vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.16);
    return;
  }
  // Noise-based snare, clap, closed hat, open hat
  const dur = row === 'openhat' ? 0.26 : row === 'snare' ? 0.16 : row === 'clap' ? 0.14 : 0.05;
  const buf = ctx.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const flt = ctx.createBiquadFilter();
  flt.type = row === 'clap' ? 'bandpass' : 'highpass';
  flt.frequency.value = row === 'snare' ? 1200 : row === 'clap' ? 1400 : row === 'openhat' ? 6200 : 7600;
  const g = ctx.createGain();
  const amp = row === 'hat' ? 0.16 : row === 'openhat' ? 0.18 : 0.34;
  g.gain.setValueAtTime(amp * vel, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(flt).connect(g).connect(dest);
  src.start(time);
  if (row === 'snare') {
    const tone = ctx.createOscillator();
    const tg = ctx.createGain();
    tone.frequency.setValueAtTime(185, time);
    tg.gain.setValueAtTime(0.24 * vel, time);
    tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    tone.connect(tg).connect(dest);
    tone.start(time);
    tone.stop(time + 0.11);
  }
};

export const renderGrooveOffline = async ({ groove, mixer = {}, fx = {}, repeats = 2, sampleRate = SAMPLE_RATE }) => {
  const OfflineContext = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error('Offline audio rendering is not supported in this browser.');
  const bpm = Math.max(40, Math.min(240, Number(groove.bpm) || 120));
  const swing = Math.max(0, Math.min(60, Number(groove.swing) || 0));
  const beatSec = 60 / bpm;
  const stepSec = beatSec / 4;
  const loopSec = TOTAL_STEPS * stepSec;
  const tailSec = 0.8 + ((fx?.reverb || 0) > 0.05 ? 0.8 : 0);
  const totalSec = loopSec * repeats + tailSec;

  const ctx = new OfflineContext(2, Math.ceil(totalSec * sampleRate), sampleRate);
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  master.gain.value = 0.78;
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  master.connect(comp);
  connectMasterFx(ctx, comp, ctx.destination, { ...fx, bpm });

  const volD = mixer.muteDrums ? 0 : (mixer.volDrums ?? 0.85);
  const volC = mixer.muteChords ? 0 : (mixer.volChords ?? 0.7);
  const volB = mixer.muteBass ? 0 : (mixer.volBass ?? 0.8);
  const volL = mixer.muteLead ? 0 : (mixer.volLead ?? 0.75);

  const chordPlan = buildVoicedProgression({ chords: groove.chords.slice(0, 4), voicing: 'voice-led', register: 0, includeBass: false });
  const chordProfiles = {
    keys: { wave: 'triangle', cutoff: 3400, attack: 0.008, release: 0.35 },
    piano: { wave: 'triangle', cutoff: 2900, attack: 0.004, release: 0.4 },
    pad: { wave: 'sawtooth', cutoff: 1350, attack: 0.28, release: 0.7 },
    synth: { wave: 'sawtooth', cutoff: 1900, attack: 0.012, release: 0.24 },
    organ: { wave: 'sine', cutoff: 4200, attack: 0.02, release: 0.18 },
    pluck: { wave: 'triangle', cutoff: 2600, attack: 0.004, release: 0.2 },
  };
  const bassProfiles = {
    sub: { wave: 'sine', cutoff: 420, attack: 0.006, release: 0.14 },
    acid: { wave: 'sawtooth', cutoff: 1100, attack: 0.004, release: 0.12 },
    'fm-pluck': { wave: 'triangle', cutoff: 1400, attack: 0.004, release: 0.15 },
    'analog-saw': { wave: 'sawtooth', cutoff: 820, attack: 0.008, release: 0.14 },
  };
  const leadProfiles = {
    'saw-lead': { wave: 'sawtooth', cutoff: 2400, attack: 0.01, release: 0.22 },
    'square-chip': { wave: 'square', cutoff: 3600, attack: 0.003, release: 0.1 },
    'bell-keys': { wave: 'sine', cutoff: 4200, attack: 0.006, release: 0.35 },
    'warm-pluck': { wave: 'triangle', cutoff: 2200, attack: 0.005, release: 0.2 },
  };

  const cProf = chordProfiles[groove.chordSound] ?? chordProfiles.keys;
  const bProf = bassProfiles[groove.bassSound] ?? bassProfiles.sub;
  const lProf = leadProfiles[groove.leadSound] ?? leadProfiles['saw-lead'];
  const swingFor = (s) => (s % 2 === 1 && swing > 0 ? (swing / 100) * stepSec * 0.62 : 0);

  for (let rep = 0; rep < repeats; rep += 1) {
    const repOff = rep * loopSec;

    if (volD > 0) {
      for (let s = 0; s < TOTAL_STEPS; s += 1) {
        const t = repOff + s * stepSec + swingFor(s);
        for (const row of DRUM_ROWS) {
          const lvl = groove.drums?.[row]?.[s] || 0;
          if (lvl) scheduleDrumHit(ctx, master, row, t, (lvl === 2 ? 1.0 : 0.72) * volD, sampleRate);
        }
      }
    }

    if (volC > 0) {
      const barSec = 16 * stepSec;
      chordPlan.forEach((notes, barIdx) => {
        const barStart = repOff + barIdx * barSec;
        const scale = (0.22 * volC) / Math.sqrt(Math.max(1, notes.length));
        const rhythm = groove.chordRhythm || 'block';
        if (rhythm === 'pulse') {
          for (let b = 0; b < 4; b += 1) {
            notes.forEach((m, i) => scheduleSynthNote(ctx, master, { ...cProf, midi: m, start: barStart + b * beatSec, duration: beatSec * 0.78, velocity: b === 0 ? 0.9 : 0.7, pan: ((i / Math.max(1, notes.length - 1)) * 0.4) - 0.2, gainScale: scale }));
          }
        } else if (rhythm === 'syncopated') {
          [0, 1.5, 2.5].forEach((bOff) => {
            notes.forEach((m, i) => scheduleSynthNote(ctx, master, { ...cProf, midi: m, start: barStart + bOff * beatSec, duration: beatSec * 0.9, velocity: 0.82, pan: ((i / Math.max(1, notes.length - 1)) * 0.4) - 0.2, gainScale: scale }));
          });
        } else if (rhythm === 'strum') {
          notes.forEach((m, i) => scheduleSynthNote(ctx, master, { ...cProf, midi: m, start: barStart + i * 0.032, duration: barSec * 0.92, velocity: 0.85, pan: ((i / Math.max(1, notes.length - 1)) * 0.4) - 0.2, gainScale: scale }));
        } else {
          notes.forEach((m, i) => scheduleSynthNote(ctx, master, { ...cProf, midi: m, start: barStart, duration: barSec * 0.95, velocity: 0.84, pan: ((i / Math.max(1, notes.length - 1)) * 0.4) - 0.2, gainScale: scale }));
        }
      });
    }

    if (volB > 0) {
      for (const n of groove.bass || []) {
        const start = repOff + n.step * stepSec + swingFor(n.step);
        const dur = Math.max(0.05, n.length * stepSec * 0.9);
        scheduleSynthNote(ctx, master, { ...bProf, midi: n.pitch, start, duration: dur, velocity: n.velocity ?? 0.85, pan: 0, gainScale: 0.36 * volB });
      }
    }

    if (volL > 0) {
      for (const n of groove.lead || []) {
        const start = repOff + n.step * stepSec + swingFor(n.step);
        const dur = Math.max(0.05, n.length * stepSec * 0.92);
        scheduleSynthNote(ctx, master, { ...lProf, midi: n.pitch, start, duration: dur, velocity: n.velocity ?? 0.8, pan: 0.12, gainScale: 0.24 * volL });
      }
    }
  }

  const buffer = await ctx.startRendering();
  return { channels: [buffer.getChannelData(0), buffer.getChannelData(1)], sampleRate: buffer.sampleRate, duration: buffer.duration, buffer };
};

export const encodeGrooveMidi = ({ groove, repeats = 1 }) => {
  const bpm = Math.max(40, Math.min(240, Number(groove.bpm) || 120));
  const loopTicks = TOTAL_STEPS * STEP_TICKS;
  const drumNotes = [];
  const chordNotes = [];
  const bassNotes = [];
  const leadNotes = [];
  const chordPlan = buildVoicedProgression({ chords: groove.chords.slice(0, 4), voicing: 'voice-led', register: 0, includeBass: false });

  for (let rep = 0; rep < repeats; rep += 1) {
    const off = rep * loopTicks;
    for (let s = 0; s < TOTAL_STEPS; s += 1) {
      for (const row of DRUM_ROWS) {
        const lvl = groove.drums?.[row]?.[s] || 0;
        if (lvl) drumNotes.push({ pitch: GM_DRUMS[row], start: off + s * STEP_TICKS, duration: 90, velocity: lvl === 2 ? 1.0 : 0.72 });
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
  }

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

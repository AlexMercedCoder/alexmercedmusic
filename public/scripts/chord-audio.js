// Chord Progression Maker audio, theory, random generation, WAV, MP3 and MIDI engine.
// Plain ES module so both the browser page and scripts/validate-site.mjs can import it.
import { encodeWavFromChannels } from './theory-audio.js';
import { encodeMidi, downloadBytes, SAMPLE_RATE, PPQ } from './sample-audio.js';
import { connectMasterFx } from './fx-audio.js';

export { encodeWavFromChannels, downloadBytes, SAMPLE_RATE, PPQ };

export const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SHARP_ROOTS = new Set(['D', 'E', 'F#', 'G', 'A', 'B']);

const ROOT_ALIASES = {
  c: 'C',
  'c#': 'Db', 'c-sharp': 'Db', 'c sharp': 'Db', db: 'Db', 'd-flat': 'Db', 'd flat': 'Db',
  d: 'D',
  'd#': 'Eb', 'd-sharp': 'Eb', 'd sharp': 'Eb', eb: 'Eb', 'e-flat': 'Eb', 'e flat': 'Eb',
  e: 'E',
  f: 'F',
  'f#': 'F#', 'f-sharp': 'F#', 'f sharp': 'F#', gb: 'F#', 'g-flat': 'F#', 'g flat': 'F#',
  g: 'G',
  'g#': 'Ab', 'g-sharp': 'Ab', 'g sharp': 'Ab', ab: 'Ab', 'a-flat': 'Ab', 'a flat': 'Ab',
  a: 'A',
  'a#': 'Bb', 'a-sharp': 'Bb', 'a sharp': 'Bb', bb: 'Bb', 'b-flat': 'Bb', 'b flat': 'Bb',
  b: 'B',
};

export const CHORD_TYPES = [
  { id: 'maj', label: 'Major', suffix: '', intervals: [0, 4, 7] },
  { id: 'min', label: 'Minor', suffix: 'm', intervals: [0, 3, 7] },
  { id: 'dim', label: 'Diminished', suffix: 'dim', intervals: [0, 3, 6] },
  { id: 'aug', label: 'Augmented', suffix: 'aug', intervals: [0, 4, 8] },
  { id: 'sus2', label: 'Sus2', suffix: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'Sus4', suffix: 'sus4', intervals: [0, 5, 7] },
  { id: '5', label: 'Power (5)', suffix: '5', intervals: [0, 7] },
  { id: '6', label: 'Major 6', suffix: '6', intervals: [0, 4, 7, 9] },
  { id: 'm6', label: 'Minor 6', suffix: 'm6', intervals: [0, 3, 7, 9] },
  { id: '7', label: 'Dominant 7', suffix: '7', intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'Major 7', suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'min7', label: 'Minor 7', suffix: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'm7b5', label: 'Half-dim 7 (m7b5)', suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  { id: 'dim7', label: 'Diminished 7', suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { id: 'add9', label: 'Add9', suffix: 'add9', intervals: [0, 4, 7, 14] },
  { id: 'madd9', label: 'Minor add9', suffix: 'madd9', intervals: [0, 3, 7, 14] },
  { id: '9', label: 'Dominant 9', suffix: '9', intervals: [0, 4, 7, 10, 14] },
  { id: 'maj9', label: 'Major 9', suffix: 'maj9', intervals: [0, 4, 7, 11, 14] },
  { id: 'min9', label: 'Minor 9', suffix: 'm9', intervals: [0, 3, 7, 10, 14] },
];

const CHORD_TYPE_MAP = new Map(CHORD_TYPES.map((item) => [item.id, item]));

export const MODES = [
  {
    id: 'major',
    label: 'Major (Ionian)',
    steps: [0, 2, 4, 5, 7, 9, 11],
    triads: ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'],
    sevenths: ['maj7', 'min7', 'min7', 'maj7', '7', 'min7', 'm7b5'],
    numerals: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii dim'],
    cadenceDegrees: [4, 3, 1],
  },
  {
    id: 'minor',
    label: 'Natural Minor (Aeolian)',
    steps: [0, 2, 3, 5, 7, 8, 10],
    triads: ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'],
    sevenths: ['min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7', '7'],
    numerals: ['i', 'ii dim', 'III', 'iv', 'v', 'VI', 'VII'],
    cadenceDegrees: [6, 4, 3, 5],
  },
  {
    id: 'dorian',
    label: 'Dorian',
    steps: [0, 2, 3, 5, 7, 9, 10],
    triads: ['min', 'min', 'maj', 'maj', 'min', 'dim', 'maj'],
    sevenths: ['min7', 'min7', 'maj7', '7', 'min7', 'm7b5', 'maj7'],
    numerals: ['i', 'ii', 'III', 'IV', 'v', 'vi dim', 'VII'],
    cadenceDegrees: [3, 6, 4],
  },
  {
    id: 'phrygian',
    label: 'Phrygian',
    steps: [0, 1, 3, 5, 7, 8, 10],
    triads: ['min', 'maj', 'maj', 'min', 'dim', 'maj', 'min'],
    sevenths: ['min7', 'maj7', '7', 'min7', 'm7b5', 'maj7', 'min7'],
    numerals: ['i', 'bII', 'III', 'iv', 'v dim', 'VI', 'vii'],
    cadenceDegrees: [1, 6, 3],
  },
  {
    id: 'lydian',
    label: 'Lydian',
    steps: [0, 2, 4, 6, 7, 9, 11],
    triads: ['maj', 'maj', 'min', 'dim', 'maj', 'min', 'min'],
    sevenths: ['maj7', '7', 'min7', 'm7b5', 'maj7', 'min7', 'min7'],
    numerals: ['I', 'II', 'iii', '#iv dim', 'V', 'vi', 'vii'],
    cadenceDegrees: [1, 4, 5],
  },
  {
    id: 'mixolydian',
    label: 'Mixolydian',
    steps: [0, 2, 4, 5, 7, 9, 10],
    triads: ['maj', 'min', 'dim', 'maj', 'min', 'min', 'maj'],
    sevenths: ['7', 'min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7'],
    numerals: ['I', 'ii', 'iii dim', 'IV', 'v', 'vi', 'bVII'],
    cadenceDegrees: [6, 3, 4],
  },
  {
    id: 'harmonic-minor',
    label: 'Harmonic Minor',
    steps: [0, 2, 3, 5, 7, 8, 11],
    triads: ['min', 'dim', 'aug', 'min', 'maj', 'maj', 'dim'],
    sevenths: ['min7', 'm7b5', 'maj7', 'min7', '7', 'maj7', 'dim7'],
    numerals: ['i', 'ii dim', 'III+', 'iv', 'V', 'VI', 'vii dim'],
    cadenceDegrees: [4, 3, 5],
  },
];

const MODE_MAP = new Map(MODES.map((item) => [item.id, item]));

export const CHORD_INSTRUMENTS = {
  keys: { label: 'Electric keys', program: 4, waves: [['sine', 0, 1], ['triangle', 1200, 0.22]], attack: 0.008, decay: 0.55, sustain: 0.28, release: 0.65, cutoff: 4200 },
  piano: { label: 'Warm piano', program: 0, waves: [['triangle', 0, 0.9], ['sine', 1200, 0.3], ['sine', 2400, 0.08]], attack: 0.004, decay: 0.85, sustain: 0.16, release: 0.55, cutoff: 3400 },
  synth: { label: 'Analog synth', program: 80, waves: [['sawtooth', -5, 0.55], ['sawtooth', 5, 0.55]], attack: 0.015, decay: 0.22, sustain: 0.52, release: 0.35, cutoff: 1850 },
  pad: { label: 'Slow pad', program: 89, waves: [['sawtooth', -9, 0.5], ['sawtooth', 9, 0.5], ['triangle', -1200, 0.22]], attack: 0.42, decay: 0.4, sustain: 0.65, release: 1.1, cutoff: 1300 },
  organ: { label: 'Organ', program: 16, waves: [['sine', 0, 1], ['sine', 1200, 0.34], ['sine', 1902, 0.16]], attack: 0.025, decay: 0.08, sustain: 0.84, release: 0.25, cutoff: 5200 },
  pluck: { label: 'Plucked strings', program: 24, waves: [['triangle', 0, 1], ['sine', 1200, 0.18]], attack: 0.004, decay: 0.45, sustain: 0.07, release: 0.3, cutoff: 3000 },
};

export const normalizeRoot = (value) => {
  const key = String(value ?? '').trim().toLowerCase();
  return ROOT_ALIASES[key] ?? 'C';
};

export const normalizeChordType = (value) => {
  const key = String(value ?? '').trim().toLowerCase();
  if (CHORD_TYPE_MAP.has(key)) return key;
  const aliases = {
    major: 'maj', '': 'maj', m: 'min', minor: 'min',
    diminished: 'dim', augmented: 'aug', power: '5',
    dom7: '7', 'dominant 7': '7', 'major 7': 'maj7', 'minor 7': 'min7', m7: 'min7',
    'half-dim': 'm7b5', 'half-diminished': 'm7b5', 'm7 flat 5': 'm7b5',
    'diminished 7': 'dim7', 'major 9': 'maj9', 'minor 9': 'min9', m9: 'min9', 'dominant 9': '9',
  };
  return aliases[key] ?? 'maj';
};

export const getChordType = (id) => CHORD_TYPE_MAP.get(normalizeChordType(id)) ?? CHORD_TYPES[0];

export const chordSymbol = (root, typeId) => {
  const cleanRoot = normalizeRoot(root);
  const type = getChordType(typeId);
  return `${cleanRoot}${type.suffix}`;
};

export const chordNoteNames = (root, typeId) => {
  const cleanRoot = normalizeRoot(root);
  const rootIndex = ROOTS.indexOf(cleanRoot);
  const table = SHARP_ROOTS.has(cleanRoot) ? SHARP_NOTES : FLAT_NOTES;
  const type = getChordType(typeId);
  return type.intervals.map((interval) => table[(rootIndex + interval) % 12]);
};

const invert = (notes, count) => {
  const result = [...notes];
  for (let index = 0; index < count; index += 1) result.push(result.shift() + 12);
  return result;
};

const voiceDistance = (notes, previous) => {
  if (!previous?.length) return notes.reduce((sum, note) => sum + Math.abs(note - 64), 0);
  return notes.reduce((sum, note) => sum + Math.min(...previous.map((prior) => Math.abs(note - prior))), 0);
};

const voiceChord = (baseNotes, voicing, previous) => {
  if (voicing === 'first') return invert(baseNotes, 1);
  if (voicing === 'second') return invert(baseNotes, Math.min(2, baseNotes.length - 1));
  if (voicing !== 'voice-led') return baseNotes;
  const candidates = [];
  for (let inversion = 0; inversion < baseNotes.length; inversion += 1) {
    for (const shift of [-12, 0, 12]) {
      candidates.push(invert(baseNotes, inversion).map((note) => note + shift));
    }
  }
  return candidates.sort((a, b) => {
    const rangePenalty = (notes) => notes.reduce((score, note) => score + (note < 48 || note > 81 ? 18 : 0), 0);
    return (voiceDistance(a, previous) + rangePenalty(a)) - (voiceDistance(b, previous) + rangePenalty(b));
  })[0];
};

export const buildVoicedProgression = ({ chords, voicing = 'voice-led', register = 0, includeBass = true }) => {
  let previous;
  return chords.map((item) => {
    const root = normalizeRoot(item.root);
    const type = getChordType(item.type);
    const rootIndex = ROOTS.indexOf(root);
    const baseMidi = 60 + register + rootIndex;
    const rawNotes = type.intervals.map((interval) => baseMidi + interval);
    const upper = voiceChord(rawNotes, voicing, previous);
    previous = upper;
    const hasSlash = item.bass && item.bass !== 'auto';
    if (!includeBass && !hasSlash) return upper;
    const bassIndex = hasSlash ? ROOTS.indexOf(normalizeRoot(item.bass)) : rootIndex;
    let bass = 48 + register + bassIndex;
    while (bass >= upper[0]) bass -= 12;
    while (bass < 33) bass += 12;
    return [bass, ...upper];
  });
};

export const analyzeChordInKey = (root, typeId, key = 'C', mode = 'major') => {
  const modeSpec = MODE_MAP.get(mode) ?? MODES[0];
  const keyIndex = ROOTS.indexOf(normalizeRoot(key));
  const chordIndex = ROOTS.indexOf(normalizeRoot(root));
  const diff = (chordIndex - keyIndex + 12) % 12;
  const deg = modeSpec.steps.indexOf(diff);
  if (deg < 0) return { diatonic: false, roman: 'Borrowed' };
  const expectedTriad = modeSpec.triads[deg];
  const expectedSeventh = modeSpec.sevenths[deg];
  const cleanType = normalizeChordType(typeId);
  const diatonic = cleanType === expectedTriad || cleanType === expectedSeventh || (expectedTriad === 'maj' && ['add9', 'sus2', 'sus4', '6', '5'].includes(cleanType)) || (expectedTriad === 'min' && ['madd9', 'm6', '5'].includes(cleanType));
  return { diatonic, roman: modeSpec.numerals[deg] };
};

const pick = (items, rng) => items[Math.floor(rng() * items.length)];

// 24+ musical 4-bar harmonic templates (0-based scale degrees) across pop, jazz, minor, modal & neo-soul idioms.
const PROGRESSION_TEMPLATES_4 = [
  [0, 4, 5, 3], // I-V-vi-IV
  [5, 3, 0, 4], // vi-IV-I-V
  [0, 5, 3, 4], // I-vi-IV-V
  [0, 3, 4, 0], // I-IV-V-I
  [1, 4, 0, 5], // ii-V-I-vi
  [2, 5, 1, 4], // iii-vi-ii-V
  [3, 4, 2, 5], // IV-V-iii-vi
  [0, 2, 3, 4], // I-iii-IV-V
  [0, 5, 1, 4], // I-vi-ii-V
  [3, 0, 4, 5], // IV-I-V-vi
  [0, 6, 3, 4], // I-VII-IV-V (modal / rock)
  [0, 6, 5, 4], // Andalusian / descending
  [0, 5, 2, 6], // i-VI-III-VII
  [0, 3, 6, 2], // i-iv-VII-III
  [0, 2, 6, 5], // i-III-VII-VI
  [0, 3, 5, 4], // i-iv-VI-V
  [0, 6, 3, 0], // i-VII-IV-i (Dorian / Mixolydian vamp)
  [0, 1, 0, 6], // i-II-i-VII (Phrygian / Lydian vamp)
  [3, 2, 1, 0], // IV-iii-ii-I descending
  [1, 3, 0, 4], // ii-IV-I-V
  [5, 1, 4, 0], // vi-ii-V-I circle of fifths
  [0, 4, 1, 3], // I-V-ii-IV
  [0, 3, 1, 4], // I-IV-ii-V
  [3, 5, 0, 4], // IV-vi-I-V
  [0, 4, 2, 5], // I-V-iii-vi
  [1, 4, 2, 5], // ii-V-iii-vi turnaround
];

// Functional harmony transition graph (0-based degrees) for open-ended Markov walks.
const MARKOV_NEXT = {
  0: [3, 4, 5, 1, 2, 6],
  1: [4, 3, 6, 0, 5],
  2: [5, 3, 1, 4, 0],
  3: [4, 0, 1, 5, 2, 6],
  4: [0, 5, 3, 2, 1],
  5: [3, 1, 4, 2, 0, 6],
  6: [0, 2, 5, 3, 4],
};

const pickChordColor = ({ triad, seventh, flavor, deg, slotIndex, total, rng }) => {
  const roll = rng();
  const isLast = slotIndex === total - 1;
  if (flavor === 'sevenths') {
    if (triad === 'maj') {
      if (roll < 0.5) return seventh;
      if (roll < 0.72) return deg === 4 || isLast ? '9' : 'maj9';
      if (roll < 0.88) return 'add9';
      return '6';
    }
    if (triad === 'min') {
      if (roll < 0.58) return seventh;
      if (roll < 0.82) return 'min9';
      return 'm6';
    }
    return seventh;
  }
  if (flavor === 'triads') {
    if (triad === 'maj' && roll > 0.76) return pick(['sus2', 'sus4', 'add9'], rng);
    if (triad === 'min' && roll > 0.84) return 'min7';
    return triad;
  }
  // 'mixed' (default): rich blend of triads, 7ths, 9ths, sus & add9 colors
  if (triad === 'maj') {
    if (roll < 0.34) return triad;
    if (roll < 0.62) return seventh;
    if (roll < 0.74) return 'add9';
    if (roll < 0.84) return 'sus2';
    if (roll < 0.91) return 'sus4';
    return deg === 4 || isLast ? '9' : 'maj9';
  }
  if (triad === 'min') {
    if (roll < 0.38) return triad;
    if (roll < 0.76) return seventh;
    if (roll < 0.9) return 'min9';
    return 'm6';
  }
  return roll < 0.55 ? seventh : triad;
};

export const generateRandomProgression = ({
  key = 'C',
  mode = 'major',
  length = 4,
  flavor = 'mixed',
  spice = '',
  rng = Math.random,
} = {}) => {
  const cleanKey = normalizeRoot(key);
  const modeSpec = MODE_MAP.get(mode) ?? MODES[0];
  const count = Number(length) === 8 ? 8 : 4;
  const keyIndex = ROOTS.indexOf(cleanKey);
  const table = SHARP_ROOTS.has(cleanKey) ? SHARP_NOTES : FLAT_NOTES;
  const effSpice = spice || (flavor === 'triads' ? 'diatonic' : flavor === 'sevenths' ? 'lush' : 'lush');
  const effFlavor = effSpice === 'diatonic' ? 'triads' : effSpice === 'spicy' ? 'sevenths' : flavor;

  const usable = [0, 1, 2, 3, 4, 5, 6].filter((deg) => modeSpec.triads[deg] !== 'dim');
  const usableSet = new Set(usable);

  const buildFour = (isSecondHalf = false, prevDeg = -1) => {
    if (rng() < 0.45) {
      const validTemplates = PROGRESSION_TEMPLATES_4.filter((tpl) => tpl.every((d) => usableSet.has(d)));
      if (validTemplates.length) {
        const chosen = [...pick(validTemplates, rng)];
        if (rng() < 0.35) {
          const mutIdx = 1 + Math.floor(rng() * 3);
          const avoid = new Set([chosen[mutIdx], chosen[mutIdx - 1], chosen[mutIdx + 1]]);
          const alts = usable.filter((d) => !avoid.has(d));
          if (alts.length) chosen[mutIdx] = pick(alts, rng);
        }
        return chosen;
      }
    }
    const openings = (isSecondHalf ? [0, 3, 5, 1, 2] : [0, 0, 5, 3, 1, 2]).filter((d) => usableSet.has(d) && d !== prevDeg);
    const seq = [pick(openings.length ? openings : usable, rng)];
    for (let slot = 1; slot < 4; slot += 1) {
      const prev = seq[slot - 1];
      if (slot === 3 && rng() < 0.72) {
        const cadences = modeSpec.cadenceDegrees.filter((d) => usableSet.has(d) && d !== prev);
        if (cadences.length) {
          seq.push(pick(cadences, rng));
          continue;
        }
      }
      const neighbors = (MARKOV_NEXT[prev] || usable).filter((d) => usableSet.has(d) && d !== prev);
      seq.push(pick(neighbors.length ? neighbors : usable.filter((d) => d !== prev), rng));
    }
    return seq;
  };

  const degrees = count === 8
    ? (() => {
        const first = buildFour(false);
        if (rng() < 0.5) {
          const second = [...first];
          const cadences = modeSpec.cadenceDegrees.filter((d) => usableSet.has(d) && d !== second[2]);
          if (cadences.length) second[3] = pick(cadences, rng);
          if (rng() < 0.55) {
            const alts = usable.filter((d) => d !== second[1] && d !== second[0] && d !== second[2]);
            if (alts.length) second[2] = pick(alts, rng);
          }
          return [...first, ...second];
        }
        return [...first, ...buildFour(true, first[3])];
      })()
    : buildFour(false);

  const built = degrees.map((deg, slotIndex) => {
    const isLast = slotIndex === count - 1;
    // Spicy harmonic substitutions: secondary dominants, tritone subs, modal interchange
    if (effSpice === 'spicy' && slotIndex > 0) {
      const roll = rng();
      if (isLast && roll < 0.28) {
        // Tritone sub (bII7) or V7/I turnaround
        const semitone = rng() < 0.5 ? 1 : 7;
        const root = normalizeRoot(table[(keyIndex + semitone) % 12]);
        const type = rng() < 0.65 ? '7' : '9';
        return { root, type, degree: semitone === 1 ? 2 : 5, roman: semitone === 1 ? 'bII7' : 'V7', symbol: chordSymbol(root, type), notes: chordNoteNames(root, type) };
      }
      if (!isLast && roll < 0.22) {
        // Modal interchange: bVI, bVII, or borrowed iv
        const choice = pick([[8, 'maj7', 'bVImaj7'], [10, 'maj', 'bVII'], [5, 'min7', 'iv7']], rng);
        const root = normalizeRoot(table[(keyIndex + choice[0]) % 12]);
        return { root, type: choice[1], degree: deg + 1, roman: choice[2], symbol: chordSymbol(root, choice[1]), notes: chordNoteNames(root, choice[1]) };
      }
      if (!isLast && roll < 0.34) {
        // Secondary dominant targeting the next chord (V7/next)
        const nextDeg = degrees[(slotIndex + 1) % degrees.length];
        const nextPc = (keyIndex + modeSpec.steps[nextDeg]) % 12;
        const secDomPc = (nextPc + 7) % 12;
        const root = normalizeRoot(table[secDomPc]);
        return { root, type: '7', degree: deg + 1, roman: 'V7/x', symbol: chordSymbol(root, '7'), notes: chordNoteNames(root, '7') };
      }
    }
    if (effFlavor !== 'triads' && isLast && deg === 4 && mode === 'minor' && rng() < 0.35) {
      const root = normalizeRoot(table[(keyIndex + 7) % 12]);
      const type = rng() < 0.6 ? '7' : 'maj';
      return { root, type, degree: 5, roman: 'V7', symbol: chordSymbol(root, type), notes: chordNoteNames(root, type) };
    }
    const pitchClass = (keyIndex + modeSpec.steps[deg]) % 12;
    const root = normalizeRoot(table[pitchClass]);
    const triad = modeSpec.triads[deg];
    const seventh = modeSpec.sevenths[deg];
    const type = pickChordColor({ triad, seventh, flavor: effFlavor, deg, slotIndex, total: count, rng });
    return {
      root,
      type,
      degree: deg + 1,
      roman: modeSpec.numerals[deg],
      symbol: chordSymbol(root, type),
      notes: chordNoteNames(root, type),
    };
  });

  // Occasional slash-chord passing bass when adjacent roots create a smooth stepwise line
  if (effSpice !== 'diatonic' && rng() < 0.35) {
    for (let i = 1; i < built.length - 1; i += 1) {
      const prevPc = ROOTS.indexOf(built[i - 1].root);
      const nextPc = ROOTS.indexOf(built[i + 1].root);
      const curPc = ROOTS.indexOf(built[i].root);
      const chordPcs = getChordType(built[i].type).intervals.map((iv) => (curPc + iv) % 12);
      // Look for a 3rd or 5th of built[i] that sits 1-2 semitones between prevPc and nextPc
      const passing = chordPcs.slice(1).find((pc) => {
        const dPrev = (prevPc - pc + 12) % 12;
        const dNext = (pc - nextPc + 12) % 12;
        return (dPrev === 1 || dPrev === 2) && (dNext === 1 || dNext === 2);
      });
      if (passing !== undefined) {
        built[i].bass = normalizeRoot(table[passing]);
        break;
      }
    }
  }
  return built;
};

const scheduleVoice = (context, destination, midi, start, duration, instrument, chordSize, pan) => {
  const profile = CHORD_INSTRUMENTS[instrument] ?? CHORD_INSTRUMENTS.keys;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(profile.cutoff, start);
  if (typeof context.createStereoPanner === 'function') {
    const panner = context.createStereoPanner();
    panner.pan.setValueAtTime(pan, start);
    filter.connect(panner).connect(destination);
  } else {
    filter.connect(destination);
  }
  const frequency = 440 * (2 ** ((midi - 69) / 12));
  const releaseStart = start + Math.max(profile.attack + profile.decay, duration - profile.release);
  profile.waves.forEach(([type, cents, relativeLevel]) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const peak = (0.34 * relativeLevel) / Math.sqrt(chordSize * profile.waves.length);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.detune.setValueAtTime(cents, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + profile.attack);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * profile.sustain), start + profile.attack + profile.decay);
    gain.gain.setValueAtTime(Math.max(0.0001, peak * profile.sustain), releaseStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(filter);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  });
};

export const auditionChordNotes = (audioContext, notes, { instrument = 'keys', duration = 1.2 } = {}) => {
  const master = audioContext.createGain();
  master.gain.value = 0.7;
  master.connect(audioContext.destination);
  const start = audioContext.currentTime + 0.02;
  notes.forEach((midi, index) => {
    const pan = notes.length === 1 ? 0 : ((index / (notes.length - 1)) * 0.44) - 0.22;
    scheduleVoice(audioContext, master, midi, start, duration, instrument, notes.length, pan);
  });
};

export const progressionSeconds = ({ chordCount, bpm = 100, beatsPerChord = 4, repeats = 3 }) =>
  (chordCount * repeats * beatsPerChord * 60) / bpm;

export const renderChordProgression = async ({
  plan,
  bpm = 100,
  beatsPerChord = 4,
  repeats = 3,
  instrument = 'keys',
  rhythm = 'block',
  fx = {},
  sampleRate = SAMPLE_RATE,
}) => {
  const OfflineContext = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error('Offline audio rendering is not supported in this browser.');
  const beatSec = 60 / bpm;
  const chordSeconds = beatSec * beatsPerChord;
  const releaseTail = (instrument === 'pad' ? 1.4 : 0.8) + ((fx?.reverb || 0) > 0.05 ? 0.9 : 0);
  const totalSeconds = (plan.length * repeats * chordSeconds) + releaseTail;
  if (totalSeconds > 240) throw new Error('This render is longer than four minutes. Raise the tempo or reduce beats per chord.');
  const context = new OfflineContext(2, Math.ceil(totalSeconds * sampleRate), sampleRate);
  const master = context.createGain();
  const compressor = context.createDynamicsCompressor();
  master.gain.value = 0.72;
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 5;
  master.connect(compressor);
  connectMasterFx(context, compressor, context.destination, { ...fx, bpm });
  for (let repeat = 0; repeat < repeats; repeat += 1) {
    plan.forEach((notes, chordIndex) => {
      const start = ((repeat * plan.length) + chordIndex) * chordSeconds;
      if (rhythm === 'strum') {
        notes.forEach((midi, noteIndex) => {
          const pan = notes.length === 1 ? 0 : ((noteIndex / (notes.length - 1)) * 0.44) - 0.22;
          const off = noteIndex * 0.035;
          scheduleVoice(context, master, midi, start + off, Math.max(0.2, chordSeconds + releaseTail - off), instrument, notes.length, pan);
        });
      } else if (rhythm === 'pulse-8th') {
        const hits = Math.max(2, beatsPerChord * 2);
        const step = chordSeconds / hits;
        for (let h = 0; h < hits; h += 1) {
          notes.forEach((midi, noteIndex) => {
            const pan = notes.length === 1 ? 0 : ((noteIndex / (notes.length - 1)) * 0.44) - 0.22;
            scheduleVoice(context, master, midi, start + h * step, step * 0.85, instrument, notes.length, pan);
          });
        }
      } else if (rhythm === 'syncopated') {
        const offsets = beatsPerChord >= 4 ? [0, 1.5, 2.5] : [0, beatsPerChord * 0.5];
        offsets.forEach((bOff, idx) => {
          const dur = ((offsets[idx + 1] ?? beatsPerChord) - bOff) * beatSec;
          notes.forEach((midi, noteIndex) => {
            const pan = notes.length === 1 ? 0 : ((noteIndex / (notes.length - 1)) * 0.44) - 0.22;
            scheduleVoice(context, master, midi, start + bOff * beatSec, dur + 0.15, instrument, notes.length, pan);
          });
        });
      } else if (rhythm === 'arp-up' || rhythm === 'arp-down') {
        const seq = rhythm === 'arp-down' ? [...notes].reverse() : notes;
        const steps = Math.max(4, beatsPerChord * 2);
        const step = chordSeconds / steps;
        for (let s = 0; s < steps; s += 1) {
          const midi = seq[s % seq.length];
          const pan = s % 2 === 0 ? -0.22 : 0.22;
          scheduleVoice(context, master, midi, start + s * step, step * 1.2, instrument, 2, pan);
        }
      } else {
        notes.forEach((midi, noteIndex) => {
          const pan = notes.length === 1 ? 0 : ((noteIndex / (notes.length - 1)) * 0.44) - 0.22;
          scheduleVoice(context, master, midi, start, chordSeconds + releaseTail, instrument, notes.length, pan);
        });
      }
    });
  }
  const buffer = await context.startRendering();
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return { channels, sampleRate: buffer.sampleRate, duration: buffer.duration };
};

let lamePromise;
const loadLame = () => {
  lamePromise ??= import('./vendor/lamejs-1.2.7.js');
  return lamePromise;
};

const floatToInt16 = (channel) => {
  const out = new Int16Array(channel.length);
  for (let index = 0; index < channel.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, channel[index]));
    out[index] = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
  }
  return out;
};

export const encodeMp3FromChannels = async (channels, sampleRate = SAMPLE_RATE, kbps = 192) => {
  const { Mp3Encoder } = await loadLame();
  const channelCount = Math.min(2, Math.max(1, channels.length));
  const encoder = new Mp3Encoder(channelCount, sampleRate, kbps);
  const left = floatToInt16(channels[0]);
  const right = channelCount === 2 ? floatToInt16(channels[1]) : undefined;
  const blockSize = 1152;
  const chunks = [];
  for (let offset = 0; offset < left.length; offset += blockSize) {
    const leftChunk = left.subarray(offset, offset + blockSize);
    const encoded = channelCount === 2
      ? encoder.encodeBuffer(leftChunk, right.subarray(offset, offset + blockSize))
      : encoder.encodeBuffer(leftChunk);
    if (encoded.length) chunks.push(new Uint8Array(encoded));
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(new Uint8Array(tail));
  const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const mp3 = new Uint8Array(totalBytes);
  let position = 0;
  for (const chunk of chunks) {
    mp3.set(chunk, position);
    position += chunk.length;
  }
  return mp3;
};

export const encodeChordMidi = ({ plan, bpm = 100, beatsPerChord = 4, repeats = 1, instrument = 'keys', name = 'Chord Progression' }) => {
  const chordTicks = Math.round(PPQ * beatsPerChord);
  const notes = [];
  for (let repeat = 0; repeat < repeats; repeat += 1) {
    plan.forEach((chordNotes, chordIndex) => {
      const start = ((repeat * plan.length) + chordIndex) * chordTicks;
      chordNotes.forEach((pitch) => {
        notes.push({ pitch, start, duration: chordTicks, velocity: 0.72 });
      });
    });
  }
  const program = (CHORD_INSTRUMENTS[instrument] ?? CHORD_INSTRUMENTS.keys).program;
  return encodeMidi({ notes, bpm, beatsPerBar: 4, ppq: PPQ, name, program });
};

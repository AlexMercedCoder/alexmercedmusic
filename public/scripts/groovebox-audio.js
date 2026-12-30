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

export const GENRES = {
  house: {
    label: 'House',
    bpm: 124,
    swing: 8,
    chordSound: 'keys',
    chordRhythm: 'syncopated',
    bassSound: 'analog-saw',
    leadSound: 'saw-lead',
    flavor: 'sevenths',
    bar: { kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], openhat: [14], perc: [7, 15] },
  },
  hiphop: {
    label: 'Hip-Hop / Boom-Bap',
    bpm: 90,
    swing: 28,
    chordSound: 'keys',
    chordRhythm: 'block',
    bassSound: 'sub',
    leadSound: 'bell-keys',
    flavor: 'sevenths',
    bar: { kick: [0, 7, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [15] },
  },
  synthwave: {
    label: 'Synthwave',
    bpm: 112,
    swing: 0,
    chordSound: 'pad',
    chordRhythm: 'block',
    bassSound: 'analog-saw',
    leadSound: 'saw-lead',
    flavor: 'mixed',
    bar: { kick: [0, 8], snare: [4, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6, 14], perc: [] },
  },
  dnb: {
    label: 'Drum & Bass',
    bpm: 170,
    swing: 4,
    chordSound: 'pad',
    chordRhythm: 'block',
    bassSound: 'sub',
    leadSound: 'warm-pluck',
    flavor: 'sevenths',
    bar: { kick: [0, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [6], perc: [7, 9, 15] },
  },
  funk: {
    label: 'Funk / Disco',
    bpm: 108,
    swing: 16,
    chordSound: 'keys',
    chordRhythm: 'syncopated',
    bassSound: 'fm-pluck',
    leadSound: 'bell-keys',
    flavor: 'sevenths',
    bar: { kick: [0, 6, 8, 14], snare: [4, 12], clap: [4, 12], hat: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], openhat: [14], perc: [3, 11] },
  },
  lofi: {
    label: 'Lo-Fi Chill',
    bpm: 82,
    swing: 34,
    chordSound: 'piano',
    chordRhythm: 'strum',
    bassSound: 'sub',
    leadSound: 'bell-keys',
    flavor: 'sevenths',
    bar: { kick: [0, 9, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [], perc: [7, 15] },
  },
  rock: {
    label: 'Indie / Pop Rock',
    bpm: 122,
    swing: 4,
    chordSound: 'piano',
    chordRhythm: 'pulse',
    bassSound: 'fm-pluck',
    leadSound: 'saw-lead',
    flavor: 'triads',
    bar: { kick: [0, 6, 8], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [14], perc: [] },
  },
  chiptune: {
    label: 'Chiptune 8-Bit',
    bpm: 138,
    swing: 0,
    chordSound: 'synth',
    chordRhythm: 'pulse',
    bassSound: 'acid',
    leadSound: 'square-chip',
    flavor: 'mixed',
    bar: { kick: [0, 4, 8, 12], snare: [4, 12], clap: [], hat: [2, 6, 10, 14], openhat: [14], perc: [11, 15] },
  },
};

export const buildGenreDrums = (genreId = 'house', rng = Math.random) => {
  const spec = GENRES[genreId] ?? GENRES.house;
  const pattern = Object.fromEntries(DRUM_ROWS.map((r) => [r, new Array(TOTAL_STEPS).fill(0)]));
  for (let bar = 0; bar < 4; bar += 1) {
    for (const row of DRUM_ROWS) {
      for (const s of spec.bar[row] || []) {
        const idx = bar * 16 + s;
        pattern[row][idx] = (row === 'kick' && s === 0) || (row === 'snare' && (s === 4 || s === 12)) ? 2 : 1;
      }
    }
    // Slight rhythmic variation on bars 2 & 4
    if (bar === 1 || bar === 3) {
      if (rng() < 0.6) pattern.kick[bar * 16 + 14] = 1;
    }
  }
  // Bar 4 fill
  const fillBase = 48;
  pattern.perc[fillBase + 12] = 1;
  pattern.perc[fillBase + 13] = 1;
  pattern.perc[fillBase + 14] = 2;
  pattern.snare[fillBase + 15] = 2;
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

export const generateBassLine = ({ chords, key = 'C', mode = 'major', genre = 'house', rng = Math.random }) => {
  const scale = scalePitchesInRange(key, mode, 33, 55);
  const notes = [];
  chords.slice(0, 4).forEach((ch, barIdx) => {
    const rIdx = ROOTS.indexOf(normalizeRoot(ch.root));
    const type = getChordType(ch.type);
    const rootMidi = 36 + rIdx;
    const fifthMidi = rootMidi + 7;
    const octMidi = rootMidi + 12;
    const thirdMidi = rootMidi + (type.intervals[1] ?? 4);
    const barStep = barIdx * 16;

    if (genre === 'synthwave' || genre === 'chiptune') {
      for (let s = 0; s < 16; s += 2) {
        const pitch = (s === 6 || s === 14) ? octMidi : (s === 10 && rng() < 0.5 ? fifthMidi : rootMidi);
        notes.push({ pitch, step: barStep + s, length: 2, velocity: s % 4 === 0 ? 0.92 : 0.72 });
      }
    } else if (genre === 'house' || genre === 'funk') {
      const groove = [[0, 2, rootMidi], [3, 2, rootMidi], [6, 2, octMidi], [8, 2, fifthMidi], [10, 2, rootMidi], [12, 2, thirdMidi], [14, 2, rng() < 0.5 ? octMidi : fifthMidi]];
      groove.forEach(([s, len, pitch]) => notes.push({ pitch, step: barStep + s, length: len, velocity: s === 0 || s === 8 ? 0.92 : 0.76 }));
    } else if (genre === 'hiphop' || genre === 'lofi' || genre === 'dnb') {
      const pass = scale[Math.floor(rng() * Math.min(scale.length, 8))] ?? fifthMidi;
      notes.push({ pitch: rootMidi, step: barStep + 0, length: 6, velocity: 0.92 });
      notes.push({ pitch: rng() < 0.5 ? fifthMidi : rootMidi, step: barStep + 7, length: 3, velocity: 0.78 });
      notes.push({ pitch: rootMidi, step: barStep + 10, length: 4, velocity: 0.86 });
      if (rng() < 0.7) notes.push({ pitch: pass, step: barStep + 14, length: 2, velocity: 0.7 });
    } else {
      // rock / general 8th-note pulse
      [0, 2, 4, 6, 8, 10, 12, 14].forEach((s) => {
        const pitch = s === 12 ? fifthMidi : s === 14 ? thirdMidi : rootMidi;
        notes.push({ pitch, step: barStep + s, length: 2, velocity: s % 4 === 0 ? 0.9 : 0.74 });
      });
    }
  });
  return notes;
};

export const generateLeadLine = ({ chords, key = 'C', mode = 'major', genre = 'house', rng = Math.random }) => {
  const scale = scalePitchesInRange(key, mode, 60, 81);
  if (!scale.length) return [];
  const notes = [];
  // Build a 1-bar rhythmic motif and vary it across bars 1-4 for musical coherence
  const density = genre === 'lofi' || genre === 'hiphop' ? 0.42 : genre === 'chiptune' || genre === 'funk' ? 0.65 : 0.52;
  const motifSteps = [];
  for (let s = 0; s < 16; s += 2) {
    if (s === 0 || rng() < density) motifSteps.push(s);
  }
  let cursorIdx = Math.floor(scale.length * 0.45);

  chords.slice(0, 4).forEach((ch, barIdx) => {
    const rIdx = ROOTS.indexOf(normalizeRoot(ch.root));
    const chordPcs = new Set(getChordType(ch.type).intervals.map((iv) => (rIdx + iv) % 12));
    const barStep = barIdx * 16;
    const steps = barIdx === 3 ? motifSteps.filter((s) => s <= 12) : motifSteps;

    steps.forEach((s, idx) => {
      const nextStep = steps[idx + 1] ?? 16;
      const maxLen = Math.max(1, Math.min(4, nextStep - s));
      const len = idx === steps.length - 1 ? Math.min(4, 16 - s) : (rng() < 0.5 ? Math.min(2, maxLen) : maxLen);
      // Stepwise melodic motion, preferring chord tones on strong beats
      const delta = Math.floor(rng() * 5) - 2;
      cursorIdx = Math.max(0, Math.min(scale.length - 1, cursorIdx + delta));
      let pitch = scale[cursorIdx];
      if (s === 0 || s === 8) {
        const nearbyChord = scale.filter((p) => chordPcs.has(p % 12) && Math.abs(p - pitch) <= 5);
        if (nearbyChord.length) {
          pitch = nearbyChord[Math.floor(rng() * nearbyChord.length)];
          cursorIdx = scale.indexOf(pitch);
        }
      }
      notes.push({ pitch, step: barStep + s, length: len, velocity: s % 4 === 0 ? 0.86 : 0.72 });
    });
  });
  return notes;
};

export const generateRandomGroove = ({ key = 'C', mode = 'minor', genre = 'house', rng = Math.random } = {}) => {
  const cleanKey = normalizeRoot(key);
  const gSpec = GENRES[genre] ?? GENRES.house;
  const chords = generateRandomProgression({ key: cleanKey, mode, length: 4, flavor: gSpec.flavor, rng }).map((c) => ({
    root: c.root,
    type: c.type,
  }));
  const drums = buildGenreDrums(genre, rng);
  const bass = generateBassLine({ chords, key: cleanKey, mode, genre, rng });
  const lead = generateLeadLine({ chords, key: cleanKey, mode, genre, rng });
  return {
    key: cleanKey,
    mode,
    genre,
    bpm: gSpec.bpm,
    swing: gSpec.swing,
    chordSound: gSpec.chordSound,
    chordRhythm: gSpec.chordRhythm,
    bassSound: gSpec.bassSound,
    leadSound: gSpec.leadSound,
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

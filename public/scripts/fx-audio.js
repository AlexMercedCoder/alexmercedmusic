// Shared Master FX strip (reverb, chorus, tape saturation, tempo-synced delay)
// and SMF Format 1 multi-track MIDI encoder. Pure ES module (browser + Node safe).

const makeSaturationCurve = (amount = 0) => {
  const samples = 256;
  const curve = new Float32Array(samples);
  const k = Math.max(0.01, amount * 28);
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * (1 + k)) / Math.tanh(1 + k);
  }
  return curve;
};

const makeReverbImpulse = (ctx, seconds = 1.6, decay = 2.4) => {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sr * seconds));
  const buffer = ctx.createBuffer(2, length, sr);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.65 + white * 0.35;
      data[i] = lp * env;
    }
  }
  return buffer;
};

// Connects inputNode -> [tape] -> [chorus] -> [delay] -> [reverb] -> destNode.
// fx = { reverb: 0..1, chorus: 0..1, tape: 0..1, delay: 0..1, bpm: 100 }
export const connectMasterFx = (ctx, inputNode, destNode, fx = {}) => {
  const reverbMix = Math.max(0, Math.min(1, Number(fx.reverb) || 0));
  const chorusMix = Math.max(0, Math.min(1, Number(fx.chorus) || 0));
  const tapeAmt = Math.max(0, Math.min(1, Number(fx.tape) || 0));
  const delayMix = Math.max(0, Math.min(1, Number(fx.delay) || 0));
  const bpm = Math.max(40, Math.min(240, Number(fx.bpm) || 100));

  let current = inputNode;

  if (tapeAmt > 0.01) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeSaturationCurve(tapeAmt);
    shaper.oversample = '2x';
    current.connect(shaper);
    current = shaper;
  }

  if (chorusMix > 0.01) {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const sum = ctx.createGain();
    const delay = ctx.createDelay(0.1);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    delay.delayTime.value = 0.018;
    lfo.frequency.value = 0.9;
    depth.gain.value = 0.004 * chorusMix;
    lfo.connect(depth).connect(delay.delayTime);
    lfo.start(0);
    dry.gain.value = 1 - chorusMix * 0.3;
    wet.gain.value = chorusMix * 0.55;
    current.connect(dry).connect(sum);
    current.connect(delay).connect(wet).connect(sum);
    current = sum;
  }

  if (delayMix > 0.01) {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const sum = ctx.createGain();
    const delay = ctx.createDelay(2.0);
    const fb = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    delay.delayTime.value = Math.min(1.5, (60 / bpm) * 0.75); // dotted 8th
    fb.gain.value = 0.34;
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    dry.gain.value = 1;
    wet.gain.value = delayMix * 0.48;
    current.connect(dry).connect(sum);
    current.connect(delay).connect(lp);
    lp.connect(fb).connect(delay);
    lp.connect(wet).connect(sum);
    current = sum;
  }

  if (reverbMix > 0.01 && typeof ctx.createConvolver === 'function') {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const sum = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = makeReverbImpulse(ctx, 1.5, 2.5);
    dry.gain.value = 1 - reverbMix * 0.25;
    wet.gain.value = reverbMix * 0.55;
    current.connect(dry).connect(sum);
    current.connect(conv).connect(wet).connect(sum);
    current = sum;
  }

  current.connect(destNode);
  return current;
};

const vlq = (value) => {
  const bytes = [value & 0x7f];
  for (let rem = value >>> 7; rem; rem >>>= 7) bytes.unshift((rem & 0x7f) | 0x80);
  return bytes;
};
const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const u16 = (v) => [(v >>> 8) & 255, v & 255];
const ascii = (s) => [...String(s)].map((c) => c.charCodeAt(0) & 0x7f);

// Standard MIDI File Format 1 (multi-track).
// tracks: [{ name, channel (0-15, use 9 for GM drums), program (0-127), notes: [{ pitch, start, duration, velocity }] }]
export const encodeMultiTrackMidi = ({ tracks = [], bpm = 120, beatsPerBar = 4, ppq = 480 }) => {
  const microseconds = Math.round(60000000 / bpm);
  const tempoTrack = [
    0, 0xff, 0x51, 3, (microseconds >>> 16) & 255, (microseconds >>> 8) & 255, microseconds & 255,
    0, 0xff, 0x58, 4, beatsPerBar, 2, 24, 8,
    0, 0xff, 0x2f, 0,
  ];
  const encodedTracks = [tempoTrack];

  for (const t of tracks) {
    const ch = Math.max(0, Math.min(15, Number(t.channel) || 0));
    const title = ascii(t.name || 'Track').slice(0, 64);
    const data = [0, 0xff, 0x03, title.length, ...title];
    if (ch !== 9 && Number.isFinite(t.program)) {
      data.push(0, 0xc0 | ch, Math.max(0, Math.min(127, Math.round(t.program))));
    }
    const events = [];
    for (const note of t.notes || []) {
      const pitch = Math.max(0, Math.min(127, Math.round(note.pitch)));
      const vel = Math.max(1, Math.min(127, Math.round((note.velocity ?? 0.8) * 127)));
      const start = Math.max(0, Math.round(note.start));
      const end = start + Math.max(1, Math.round(note.duration));
      events.push({ tick: start, order: 1, bytes: [0x90 | ch, pitch, vel] });
      events.push({ tick: end, order: 0, bytes: [0x80 | ch, pitch, 0] });
    }
    events.sort((a, b) => a.tick - b.tick || a.order - b.order);
    let prev = 0;
    for (const ev of events) {
      data.push(...vlq(ev.tick - prev), ...ev.bytes);
      prev = ev.tick;
    }
    data.push(0, 0xff, 0x2f, 0);
    encodedTracks.push(data);
  }

  const header = [...ascii('MThd'), ...u32(6), ...u16(1), ...u16(encodedTracks.length), ...u16(ppq)];
  const chunks = [header];
  for (const tr of encodedTracks) {
    chunks.push([...ascii('MTrk'), ...u32(tr.length), ...tr]);
  }
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
};

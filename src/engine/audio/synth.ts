export type InstrumentType =
  | 'grand_piano'
  | 'celesta'
  | 'harp'
  | 'flute'
  | 'strings'
  | 'pad'
  | 'french_horn'
  | 'marimba'
  | 'pizzicato'
  | 'cello';

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

let noiseBufferCache: AudioBuffer | null = null;

export function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const len = Math.floor(ctx.sampleRate * 0.7);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buf;
  return buf;
}

/**
 * Generates a lush, velvety stereo Concert-Hall Convolution Reverb impulse response
 * with warm early reflections and silky high-frequency air absorption.
 */
export function createConcertHallImpulse(ctx: AudioContext, durationSec = 2.6, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp1 = 0;
    let lp2 = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const preDelay = Math.floor(rate * (0.018 + ch * 0.004));
      if (i < preDelay) {
        channelData[i] = 0;
        continue;
      }
      const env = Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Two-pole gentle lowpass simulates warm wooden hall acoustic reflections
      const damp = 0.16 + (1 - t) * 0.22;
      lp1 = lp1 + damp * (white - lp1);
      lp2 = lp2 + damp * (lp1 - lp2);
      channelData[i] = lp2 * env * 0.85;
    }
  }
  return impulse;
}

function connectWithPan(ctx: AudioContext, node: AudioNode, dest: AudioNode, pan: number): void {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    node.connect(p);
    p.connect(dest);
  } else {
    node.connect(dest);
  }
}

export function playInstrumentNote(
  ctx: AudioContext,
  dest: AudioNode,
  instrument: InstrumentType,
  midi: number,
  startTime: number,
  duration: number,
  velocity = 0.2,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const g = ctx.createGain();
  connectWithPan(ctx, g, dest, pan);

  switch (instrument) {
    case 'grand_piano': {
      // Warm acoustic felt-hammer concert grand piano (unison detuned strings + soft mallet + warm soundboard!)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(3400, freq * 5.2), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.35), startTime + duration + 0.55);
      filter.Q.value = 0.6;

      // Real pianos have 2-3 slightly detuned unison strings per key for natural warmth
      const o1 = ctx.createOscillator();
      const o1b = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'triangle';
      o1b.type = 'sine';
      o2.type = 'sine';
      o3.type = 'sine';

      o1.frequency.setValueAtTime(freq, startTime);
      o1b.frequency.setValueAtTime(freq, startTime);
      o1b.detune.setValueAtTime(1.8, startTime);
      // Slight acoustic piano harmonic stretch
      o2.frequency.setValueAtTime(freq * 2.001, startTime);
      o3.frequency.setValueAtTime(freq * 3.003, startTime);

      const g1b = ctx.createGain();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      g1b.gain.value = 0.55;
      g2.gain.setValueAtTime(0.24, startTime);
      g2.gain.exponentialRampToValueAtTime(0.05, startTime + duration + 0.35);
      g3.gain.setValueAtTime(0.06, startTime);
      g3.gain.exponentialRampToValueAtTime(0.005, startTime + 0.25);

      // Soft wooden felt hammer transient
      const hammer = ctx.createBufferSource();
      hammer.buffer = getNoiseBuffer(ctx);
      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.value = Math.min(2000, freq * 2.2);
      hFilter.Q.value = 1.5;
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(velocity * 0.11, startTime);
      hGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032);
      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(g);

      const sustain = duration + 0.72;
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.9, startTime + 0.014);
      g.gain.exponentialRampToValueAtTime(velocity * 0.36, startTime + Math.max(0.22, duration * 0.65));
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + sustain);

      o1.connect(filter);
      o1b.connect(g1b);
      o2.connect(g2);
      o3.connect(g3);
      g1b.connect(filter);
      g2.connect(filter);
      g3.connect(filter);
      filter.connect(g);

      const end = startTime + sustain + 0.06;
      o1.start(startTime);
      o1b.start(startTime);
      o2.start(startTime);
      o3.start(startTime);
      hammer.start(startTime);
      o1.stop(end);
      o1b.stop(end);
      o2.stop(end);
      o3.stop(end);
      hammer.stop(startTime + 0.045);
      break;
    }

    case 'celesta': {
      // Silky crystalline orchestral celesta / holiday music-box chimes
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o3.type = 'sine';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 2, startTime);
      o3.frequency.setValueAtTime(freq * 3.0, startTime);

      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      g2.gain.setValueAtTime(0.2, startTime);
      g2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.55);
      g3.gain.setValueAtTime(0.065, startTime);
      g3.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);

      const rel = Math.max(0.75, duration * 1.85);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.78, startTime + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + rel);

      o1.connect(g);
      o2.connect(g2);
      o3.connect(g3);
      g2.connect(g);
      g3.connect(g);

      o1.start(startTime);
      o2.start(startTime);
      o3.start(startTime);
      o1.stop(startTime + rel + 0.06);
      o2.stop(startTime + rel + 0.06);
      o3.stop(startTime + rel + 0.06);
      break;
    }

    case 'harp': {
      // Warm acoustic concert harp pluck with natural finger warmth
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(3800, freq * 5.5), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.3), startTime + 0.85);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 2, startTime);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.24, startTime);
      g2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

      const rel = Math.max(0.85, duration * 1.7);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.85, startTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + rel);

      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      filter.connect(g);

      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + rel + 0.06);
      o2.stop(startTime + rel + 0.06);
      break;
    }

    case 'flute': {
      // Warm lyrical concert woodwind flute with natural breath onset & expressive slow vibrato
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 2, startTime);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 4.9;
      lfoGain.gain.setValueAtTime(0, startTime);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, startTime + 0.28);
      lfo.connect(lfoGain);
      lfoGain.connect(o1.frequency);

      // Gentle airy woodwind breath
      const breath = ctx.createBufferSource();
      breath.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.9;
      bp.Q.value = 5.5;
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, startTime);
      bGain.gain.linearRampToValueAtTime(velocity * 0.065, startTime + 0.045);
      bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);
      breath.connect(bp);
      bp.connect(bGain);
      bGain.connect(g);

      const g2 = ctx.createGain();
      g2.gain.value = 0.11;

      const atk = Math.min(0.11, duration * 0.34);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.72, startTime + atk);
      g.gain.setValueAtTime(velocity * 0.66, startTime + Math.max(atk, duration * 0.82));
      g.gain.exponentialRampToValueAtTime(0.0006, startTime + duration + 0.24);

      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);

      const end = startTime + duration + 0.28;
      o1.start(startTime);
      o2.start(startTime);
      lfo.start(startTime);
      breath.start(startTime);
      o1.stop(end);
      o2.stop(end);
      lfo.stop(end);
      breath.stop(startTime + 0.2);
      break;
    }

    case 'strings':
    case 'pad': {
      // Velvety warm bowed orchestral string ensemble (ZERO harsh synth buzz!)
      // Uses pure sine body + rounded triangles + deeply lowpassed warm harmonics + gentle vibrato
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(instrument === 'pad' ? 920 : 1220, startTime);
      lp.Q.value = 0.55;

      // Wooden violin/cello body resonance peak around 440Hz
      const body = ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = 460;
      body.Q.value = 1.2;
      body.gain.value = 2.8;
      lp.connect(body);
      body.connect(g);

      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 4.6;
      lfoG.gain.value = freq * 0.003;
      lfo.connect(lfoG);

      const specs: Array<{ type: OscillatorType; detune: number; gain: number }> =
        instrument === 'pad'
          ? [
              { type: 'sine', detune: -6, gain: 0.45 },
              { type: 'triangle', detune: 0, gain: 0.32 },
              { type: 'sine', detune: 6, gain: 0.45 },
            ]
          : [
              { type: 'triangle', detune: -5, gain: 0.42 },
              { type: 'sine', detune: 0, gain: 0.48 },
              { type: 'triangle', detune: 5, gain: 0.42 },
              { type: 'sawtooth', detune: 2, gain: 0.14 }, // whisper of real bow sheen, heavily filtered!
            ];

      const oscs: OscillatorNode[] = [];
      for (const s of specs) {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = s.type;
        o.frequency.setValueAtTime(freq, startTime);
        o.detune.setValueAtTime(s.detune, startTime);
        lfoG.connect(o.frequency);
        og.gain.value = s.gain;
        o.connect(og);
        og.connect(lp);
        oscs.push(o);
      }

      const atk = instrument === 'pad' ? Math.min(0.55, duration * 0.45) : Math.min(0.26, duration * 0.36);
      const rel = instrument === 'pad' ? 0.85 : 0.52;
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.44, startTime + atk);
      g.gain.setValueAtTime(velocity * 0.4, startTime + Math.max(atk, duration * 0.84));
      g.gain.exponentialRampToValueAtTime(0.0005, startTime + duration + rel);

      const end = startTime + duration + rel + 0.06;
      lfo.start(startTime);
      lfo.stop(end);
      for (const o of oscs) {
        o.start(startTime);
        o.stop(end);
      }
      break;
    }

    case 'french_horn': {
      // Mellow golden orchestral French horn swell
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360, startTime);
      lp.frequency.exponentialRampToValueAtTime(Math.min(1350, freq * 3.1), startTime + 0.16);
      lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.6), startTime + duration + 0.25);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sawtooth';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 1.002, startTime);

      const g2 = ctx.createGain();
      g2.gain.value = 0.26;

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.65, startTime + 0.095);
      g.gain.setValueAtTime(velocity * 0.58, startTime + Math.max(0.12, duration * 0.85));
      g.gain.exponentialRampToValueAtTime(0.0006, startTime + duration + 0.3);

      o1.connect(lp);
      o2.connect(g2);
      g2.connect(lp);
      lp.connect(g);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + duration + 0.34);
      o2.stop(startTime + duration + 0.34);
      break;
    }

    case 'marimba': {
      // Warm rosewood marimba
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 4, startTime);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.18, startTime);
      g2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.88, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, startTime + Math.min(0.42, duration + 0.2));

      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + 0.45);
      o2.stop(startTime + 0.45);
      break;
    }

    case 'pizzicato': {
      // Acoustic plucked violin/cello pizzicato
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2000, freq * 3.8), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.15), startTime + 0.26);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 2, startTime);
      const g2 = ctx.createGain();
      g2.gain.value = 0.2;

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.82, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, startTime + 0.3);

      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      filter.connect(g);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + 0.34);
      o2.stop(startTime + 0.34);
      break;
    }

    case 'cello': {
      // Warm resonant acoustic orchestral cello
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 540;

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, startTime);
      o2.frequency.setValueAtTime(freq * 1.0018, startTime);

      const g2 = ctx.createGain();
      g2.gain.value = 0.42;

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(velocity * 0.86, startTime + 0.065);
      g.gain.setValueAtTime(velocity * 0.72, startTime + Math.max(0.08, duration * 0.82));
      g.gain.exponentialRampToValueAtTime(0.0006, startTime + duration + 0.35);

      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      filter.connect(g);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + duration + 0.4);
      o2.stop(startTime + duration + 0.4);
      break;
    }
  }
}

export function playSleighBell(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  velocity = 0.055,
  pan = 0.32
): void {
  const gMaster = ctx.createGain();
  connectWithPan(ctx, gMaster, dest, pan);
  const freqs = [5180, 6240, 7680, 9120];
  for (let i = 0; i < freqs.length; i++) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqs[i] + (Math.random() * 60 - 30), startTime);
    const t0 = startTime + i * 0.007;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(velocity * 0.24, t0 + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.16);
    osc.connect(g);
    g.connect(gMaster);
    osc.start(t0);
    osc.stop(t0 + 0.18);
  }
}

export function playSoftPercussion(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  kind: 'timpani' | 'brush' | 'train' | 'triangle',
  velocity = 0.1
): void {
  if (kind === 'timpani') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, startTime);
    osc.frequency.exponentialRampToValueAtTime(58, startTime + 0.18);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(velocity * 0.88, startTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0006, startTime + 0.32);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.35);
  } else if (kind === 'triangle') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(4186, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(velocity * 0.36, startTime + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0004, startTime + 0.55);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.58);
  } else {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'train' ? 1480 : 3200;
    filter.Q.value = kind === 'train' ? 1.8 : 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(velocity * 0.42, startTime);
    g.gain.exponentialRampToValueAtTime(0.0006, startTime + (kind === 'train' ? 0.08 : 0.065));
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(startTime);
    src.stop(startTime + 0.1);
  }
}

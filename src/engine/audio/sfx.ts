import { getNoiseBuffer, playInstrumentNote, playSleighBell } from './synth';

export type SfxId =
  | 'jump'
  | 'land'
  | 'step_snow'
  | 'ice_slide'
  | 'collect_gift'
  | 'collect_large'
  | 'collect_star'
  | 'collect_snowflake'
  | 'checkpoint'
  | 'level_complete'
  | 'death'
  | 'achievement'
  | 'npc_talk'
  | 'door'
  | 'ornament'
  | 'wrap'
  | 'snowball_throw'
  | 'snowball_hit'
  | 'reindeer_happy'
  | 'bounce'
  | 'ui_click';

export function playSfx(
  ctx: AudioContext,
  dest: AudioNode,
  id: SfxId,
  comboPitch = 0
): void {
  const now = ctx.currentTime;

  switch (id) {
    case 'jump': {
      // Soft velvety whoosh + gentle musical upward puff (no harsh 8-bit beep!)
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.11);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.15);

      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.045, now);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      src.start(now);
      src.stop(now + 0.1);
      break;
    }

    case 'bounce': {
      // Soft plush pillowy boing + celesta sparkle
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.24);
      playInstrumentNote(ctx, dest, 'celesta', 84, now + 0.02, 0.22, 0.16);
      break;
    }

    case 'land':
    case 'step_snow': {
      // Crisp organic fresh-snow boot crunch!
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = id === 'land' ? 1150 : 1850 + Math.random() * 400;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(id === 'land' ? 0.13 : 0.042, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (id === 'land' ? 0.095 : 0.055));
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.11);
      break;
    }

    case 'ice_slide': {
      // Crystalline skate-on-ice whisper
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(4600, now);
      hp.Q.value = 5.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
      src.connect(hp);
      hp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.15);
      break;
    }

    case 'collect_gift': {
      // Sparkling celesta + harp harmonic duet!
      const base = 76 + Math.min(10, comboPitch);
      playInstrumentNote(ctx, dest, 'celesta', base, now, 0.22, 0.2);
      playInstrumentNote(ctx, dest, 'harp', base + 7, now + 0.045, 0.3, 0.18);
      break;
    }

    case 'collect_large': {
      // Lush harp arpeggio + silver sleigh bell shimmer
      [72, 76, 79, 84].forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'harp', n, now + i * 0.045, 0.35, 0.2);
      });
      playInstrumentNote(ctx, dest, 'celesta', 88, now + 0.15, 0.45, 0.22);
      playSleighBell(ctx, dest, now + 0.08, 0.09);
      break;
    }

    case 'collect_star': {
      // Magical celestial glissando!
      [72, 76, 79, 83, 88, 91, 96].forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'celesta', n, now + i * 0.052, 0.55, 0.22);
      });
      playSleighBell(ctx, dest, now + 0.12, 0.11);
      break;
    }

    case 'collect_snowflake': {
      [84, 88, 91].forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'celesta', n, now + i * 0.045, 0.36, 0.16);
      });
      break;
    }

    case 'checkpoint': {
      // Warm glowing lantern bell chord + harp bloom
      [67, 72, 76, 79, 84].forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'harp', n, now + i * 0.06, 0.55, 0.2);
      });
      playInstrumentNote(ctx, dest, 'celesta', 84, now + 0.22, 0.7, 0.24);
      playSleighBell(ctx, dest, now + 0.14, 0.11);
      break;
    }

    case 'level_complete': {
      const notes = [72, 76, 79, 84, 83, 84, 88];
      const times = [0, 0.08, 0.16, 0.26, 0.4, 0.5, 0.62];
      notes.forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'celesta', n, now + times[i], 0.52, 0.22);
        playInstrumentNote(ctx, dest, 'harp', n - 12, now + times[i], 0.55, 0.15);
      });
      playSleighBell(ctx, dest, now + 0.26, 0.12);
      playSleighBell(ctx, dest, now + 0.62, 0.14);
      break;
    }

    case 'death': {
      // Soft descending wooden flute sigh + snow thump (warm & non-harsh)
      playInstrumentNote(ctx, dest, 'flute', 67, now, 0.16, 0.18);
      playInstrumentNote(ctx, dest, 'flute', 62, now + 0.1, 0.22, 0.16);
      playInstrumentNote(ctx, dest, 'cello', 50, now + 0.16, 0.28, 0.18);
      break;
    }

    case 'achievement': {
      [69, 73, 76, 81, 85, 88].forEach((n, i) => {
        playInstrumentNote(ctx, dest, 'celesta', n, now + i * 0.058, 0.58, 0.22);
      });
      playSleighBell(ctx, dest, now + 0.18, 0.12);
      break;
    }

    case 'npc_talk': {
      // Gentle warm wooden marimba/harp voice blip
      playInstrumentNote(ctx, dest, 'marimba', 74 + Math.floor(Math.random() * 5), now, 0.09, 0.14);
      break;
    }

    case 'door': {
      // Cozy shop/lodge door sleigh-bell chime!
      playInstrumentNote(ctx, dest, 'grand_piano', 65, now, 0.25, 0.14);
      playInstrumentNote(ctx, dest, 'celesta', 77, now + 0.06, 0.38, 0.16);
      playSleighBell(ctx, dest, now + 0.03, 0.11);
      break;
    }

    case 'ornament': {
      playInstrumentNote(ctx, dest, 'celesta', 81 + (comboPitch % 7), now, 0.3, 0.18);
      break;
    }

    case 'wrap': {
      playInstrumentNote(ctx, dest, 'harp', 74, now, 0.18, 0.18);
      playInstrumentNote(ctx, dest, 'celesta', 81, now + 0.055, 0.28, 0.18);
      break;
    }

    case 'snowball_throw': {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, now);
      bp.frequency.exponentialRampToValueAtTime(560, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.13);
      break;
    }

    case 'snowball_hit': {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      src.connect(lp);
      lp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.13);
      playInstrumentNote(ctx, dest, 'celesta', 79 + Math.min(8, comboPitch), now + 0.02, 0.24, 0.2);
      break;
    }

    case 'reindeer_happy': {
      playSleighBell(ctx, dest, now, 0.13);
      playInstrumentNote(ctx, dest, 'harp', 76, now + 0.04, 0.35, 0.18);
      playInstrumentNote(ctx, dest, 'celesta', 81, now + 0.11, 0.42, 0.2);
      break;
    }

    case 'ui_click': {
      playInstrumentNote(ctx, dest, 'harp', 79, now, 0.14, 0.12);
      break;
    }
  }
}

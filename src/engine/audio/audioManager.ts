import { TrackId } from '../types';
import { playSfx, SfxId } from './sfx';
import {
  createConcertHallImpulse,
  InstrumentType,
  playInstrumentNote,
  playSleighBell,
  playSoftPercussion,
} from './synth';
import { TRACKS } from './tracks';

function instrumentPan(inst: InstrumentType): number {
  switch (inst) {
    case 'grand_piano':
      return -0.2;
    case 'harp':
      return 0.34;
    case 'celesta':
      return -0.14;
    case 'flute':
      return 0.04;
    case 'french_horn':
      return -0.26;
    case 'marimba':
      return 0.18;
    case 'cello':
      return 0.16;
    case 'pizzicato':
      return -0.22;
    default:
      return 0;
  }
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicMaster: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private activeTrackGain: GainNode | null = null;

  private musicVolume = 0.65;
  private sfxVolume = 0.8;

  private currentTrack: TrackId | null = null;
  private stepIndex = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;
  private unlocked = false;

  // Proximity-based live Christmas Caroler Band audio (plays ./xmas.mp3 and crossfades with game music!)
  private bandAudio: HTMLAudioElement | null = null;
  private bandProximity = 0;
  private bandSmoothProx = 0;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Master studio bus: gentle soft-knee compressor + warm acoustic EQ + lush concert hall reverb + subtle stereo shimmer delay
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 20;
    this.compressor.ratio.value = 3.5;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.25;
    this.compressor.connect(this.ctx.destination);

    // Warm acoustic mastering EQ (lush low-mid warmth + silky top air rolloff)
    const warmLow = this.ctx.createBiquadFilter();
    warmLow.type = 'lowshelf';
    warmLow.frequency.value = 240;
    warmLow.gain.value = 2.8;

    const silkyHigh = this.ctx.createBiquadFilter();
    silkyHigh.type = 'lowpass';
    silkyHigh.frequency.value = 6800;
    silkyHigh.Q.value = 0.5;

    warmLow.connect(silkyHigh);
    silkyHigh.connect(this.compressor);

    // Velvety Concert Hall Stereo Convolution Reverb
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = createConcertHallImpulse(this.ctx, 2.7, 2.5);
    const reverbReturn = this.ctx.createGain();
    reverbReturn.gain.value = 0.5;
    this.reverbNode.connect(reverbReturn);
    reverbReturn.connect(warmLow);

    // Subtle acoustic echo shimmer feeding reverb
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;
    const delayReturn = this.ctx.createGain();
    delayReturn.gain.value = 0.14;
    delay.connect(delayFilter);
    delayFilter.connect(delayReturn);
    delayReturn.connect(this.reverbNode);

    this.musicMaster = this.ctx.createGain();
    this.musicMaster.gain.value = this.musicVolume * 0.72;
    this.musicMaster.connect(warmLow);
    this.musicMaster.connect(this.reverbNode);
    this.musicMaster.connect(delay);

    this.sfxMaster = this.ctx.createGain();
    this.sfxMaster.gain.value = this.sfxVolume * 0.72;
    this.sfxMaster.connect(this.compressor);
    const sfxRevSend = this.ctx.createGain();
    sfxRevSend.gain.value = 0.24;
    this.sfxMaster.connect(sfxRevSend);
    sfxRevSend.connect(this.reverbNode);

    this.unlocked = true;

    // Prepare the live Christmas Band MP3 track (./xmas.mp3 -> dist/xmas.mp3 or public/xmas.mp3!)
    if (!this.bandAudio && typeof Audio !== 'undefined') {
      try {
        const el = new Audio('./xmas.mp3');
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
        this.bandAudio = el;
      } catch {
        this.bandAudio = null;
      }
    }
    this.applyAudioMix();

    if (this.currentTrack) {
      const t = this.currentTrack;
      this.currentTrack = null;
      this.playTrack(t);
    }
  }

  /**
   * Smoothly crossfades between the background village soundtrack and the live
   * Christmas Caroler Band playing ./xmas.mp3 based on player proximity (0 = far, 1 = right beside band).
   */
  public setBandProximity(proximity: number, dt = 1 / 60): void {
    const target = Math.max(0, Math.min(1, proximity));
    this.bandProximity = target;
    // Gentle smooth envelope so walking toward/away from the singers feels super natural!
    const rate = Math.min(1, dt * 4.5);
    this.bandSmoothProx += (target - this.bandSmoothProx) * rate;
    if (Math.abs(this.bandSmoothProx - target) < 0.002) {
      this.bandSmoothProx = target;
    }
    this.applyAudioMix();
  }

  private applyAudioMix(): void {
    const p = this.bandSmoothProx;
    // Duck game soundtrack cleanly as you approach the live carolers!
    const bgScale = Math.max(0.04, 1 - p * 0.96);
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(this.musicVolume * 0.72 * bgScale, this.ctx.currentTime, 0.08);
    }

    if (this.bandAudio && this.unlocked) {
      const targetVol = Math.max(0, Math.min(1, p * this.musicVolume * 0.92));
      this.bandAudio.volume = targetVol;
      if (targetVol > 0.008) {
        if (this.bandAudio.paused) {
          void this.bandAudio.play().catch(() => {});
        }
      } else if (!this.bandAudio.paused && this.bandProximity <= 0.001) {
        this.bandAudio.pause();
      }
    }
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.applyAudioMix();
    if (this.sfxMaster && this.ctx) {
      this.sfxMaster.gain.setTargetAtTime(this.sfxVolume * 0.72, this.ctx.currentTime, 0.06);
    }
  }

  public playTrack(trackId: TrackId): void {
    if (this.currentTrack === trackId) return;
    this.currentTrack = trackId;

    if (!this.ctx || !this.musicMaster) return;

    const now = this.ctx.currentTime;
    // Ultra-smooth 1.1s orchestral crossfade between biomes!
    if (this.activeTrackGain) {
      const old = this.activeTrackGain;
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(Math.max(0.0001, old.gain.value), now);
      old.gain.linearRampToValueAtTime(0.0001, now + 1.05);
      window.setTimeout(() => {
        try {
          old.disconnect();
        } catch {
          // ignore
        }
      }, 1200);
    }

    const newGain = this.ctx.createGain();
    newGain.gain.setValueAtTime(0.0001, now);
    newGain.gain.linearRampToValueAtTime(1.0, now + 1.15);
    newGain.connect(this.musicMaster);
    this.activeTrackGain = newGain;

    this.stepIndex = 0;
    this.nextStepTime = now + 0.08;

    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.schedule(), 40);
    }
  }

  private schedule(): void {
    if (!this.ctx || !this.activeTrackGain || !this.currentTrack) return;
    if (this.ctx.state === 'suspended') return;

    const track = TRACKS[this.currentTrack];
    if (!track) return;

    const stepDur = 60 / track.bpm / 2;
    const lookAhead = 0.2;

    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      const idx = this.stepIndex % track.lead.length;
      const barStep = idx % track.stepsPerBar;
      // Expressive organic phrase-arc crescendo/decrescendo across every 4 bars!
      const phrasePos = (idx % (track.stepsPerBar * 4)) / (track.stepsPerBar * 4);
      const phraseArc = 0.86 + 0.22 * Math.sin(phrasePos * Math.PI);
      const metricAccent = barStep === 0 ? 1.06 : barStep === track.stepsPerBar / 2 ? 1.0 : 0.9;
      // Subtle human micro-timing (±5ms) eliminates robotic MIDI feel!
      const humanJitter = (Math.random() - 0.5) * 0.01;
      const t = Math.max(this.ctx.currentTime + 0.01, this.nextStepTime + humanJitter);

      // 1. Expressive Lead Melody
      const leadNote = track.lead[idx];
      if (leadNote > 0) {
        let sustainSteps = 1;
        for (let k = 1; k <= 5; k++) {
          if (track.lead[(idx + k) % track.lead.length] === 0) sustainSteps++;
          else break;
        }
        playInstrumentNote(
          this.ctx,
          this.activeTrackGain,
          track.leadInst,
          leadNote,
          t,
          stepDur * Math.min(4.2, sustainSteps),
          0.19 * metricAccent * phraseArc,
          instrumentPan(track.leadInst)
        );
      }

      // 2. Flowing Counter-Melody / Harp / Piano Accompaniment
      const counterNote = track.counter[idx];
      if (counterNote > 0) {
        playInstrumentNote(
          this.ctx,
          this.activeTrackGain,
          track.counterInst,
          counterNote,
          t + 0.006,
          stepDur * 1.9,
          0.105 * metricAccent * phraseArc,
          instrumentPan(track.counterInst)
        );
      }

      // 3. Lush Rolled Stereo Orchestral Chords (wide pan spread!)
      const chord = track.chords[idx];
      if (chord && chord.length > 0) {
        let chordSteps = 1;
        for (let k = 1; k < track.stepsPerBar; k++) {
          const nextC = track.chords[(idx + k) % track.chords.length];
          if (!nextC || nextC.length === 0) chordSteps++;
          else break;
        }
        const chordDur = stepDur * Math.min(track.stepsPerBar, chordSteps);
        for (let n = 0; n < chord.length; n++) {
          const spreadPan = chord.length > 1 ? -0.38 + (n / (chord.length - 1)) * 0.76 : 0;
          const rollDelay = track.chordInst === 'pizzicato' ? n * 0.008 : n * 0.024;
          playInstrumentNote(
            this.ctx,
            this.activeTrackGain,
            track.chordInst,
            chord[n],
            t + rollDelay,
            chordDur,
            0.092 * phraseArc,
            spreadPan
          );
        }
      }

      // 4. Warm Cello / Acoustic Piano Bass
      const bassNote = track.bass[idx];
      if (bassNote > 0) {
        playInstrumentNote(
          this.ctx,
          this.activeTrackGain,
          track.bassInst,
          bassNote,
          t,
          stepDur * 2.8,
          0.165 * metricAccent * phraseArc,
          instrumentPan(track.bassInst)
        );
      }

      // 5. Delicate Stereo Silver Sleigh Bells
      if (track.sleighBells.includes(barStep)) {
        playSleighBell(
          this.ctx,
          this.activeTrackGain,
          t,
          (barStep === 0 ? 0.056 : 0.038) * phraseArc,
          barStep % 4 === 0 ? 0.36 : -0.36
        );
      }

      // 6. Tasteful Orchestral Percussion
      if (track.percMode === 'gentle') {
        if (barStep === 0) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'timpani', 0.068 * phraseArc);
        else if (barStep === 4) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'brush', 0.038);
      } else if (track.percMode === 'nutcracker') {
        if (barStep === 0) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'timpani', 0.072);
        if (barStep === 4) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'triangle', 0.062);
      } else if (track.percMode === 'march') {
        if (barStep === 0 || barStep === 4) {
          playSoftPercussion(this.ctx, this.activeTrackGain, t, 'timpani', 0.11 * phraseArc);
        }
        if (barStep % 2 === 1) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'brush', 0.048);
      } else if (track.percMode === 'train') {
        if (barStep % 4 === 0) playSoftPercussion(this.ctx, this.activeTrackGain, t, 'timpani', 0.09);
        playSoftPercussion(this.ctx, this.activeTrackGain, t, 'train', barStep % 2 === 0 ? 0.075 : 0.04);
      }

      this.nextStepTime += stepDur;
      this.stepIndex++;
    }
  }

  public playSfx(id: SfxId, comboPitch = 0): void {
    if (!this.ctx || !this.sfxMaster || this.sfxVolume <= 0.001) return;
    if (this.ctx.state === 'suspended') return;
    playSfx(this.ctx, this.sfxMaster, id, comboPitch);
  }

  public destroy(): void {
    if (this.bandAudio) {
      this.bandAudio.pause();
      this.bandAudio = null;
    }
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

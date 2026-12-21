import { DeckThemeId } from '../engine/types';
import { soundEngine } from './soundEngine';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Adaptive Multi-Universe Soundtrack Engine (Web Audio API lookahead scheduler).
 * Produces 4 distinct musical worlds matching each card deck and smoothly scales
 * arrangement density, tempo, filter cutoff, and percussion with pot/match intensity:
 *
 * 1. crimson_biome  — Woodland/night pixel synth arpeggio -> boss battle pulse
 * 2. hellbreach     — Low-tuned distorted industrial rock/metal riff -> double-kick thrash
 * 3. blight_citadel — Desolate slums plucked lute/harpsichord & chain clanks -> frantic drive
 * 4. void_nest      — Melancholic cavern piano/chimes & cello drone -> urgent ritual ostinato
 */
class MusicEngine {
  private musicGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayFilter: BiquadFilterNode | null = null;
  private distortionCurve: Float32Array<ArrayBuffer> | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private running = false;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private deckTheme: DeckThemeId = 'crimson_biome';
  private targetIntensity = 0.12;
  private smoothIntensity = 0.12;
  private muted = false;
  private volume = 0.48;

  private ensureGraph(): AudioContext | null {
    const ctx = soundEngine.getContext();
    if (!ctx) return null;

    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.muted ? 0 : this.volume * 0.55;

      // Stereo/cavern echo bus for atmospheric depth
      this.delayNode = ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      this.delayFeedback = ctx.createGain();
      this.delayFeedback.gain.value = 0.32;
      this.delayFilter = ctx.createBiquadFilter();
      this.delayFilter.type = 'lowpass';
      this.delayFilter.frequency.value = 1400;

      this.delayNode.connect(this.delayFilter);
      this.delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayFilter.connect(this.musicGain);

      this.musicGain.connect(ctx.destination);

      this.distortionCurve = this.makeGuitarDistortionCurve(14);
      this.noiseBuf = this.makePercNoiseBuffer(ctx);
    }
    return ctx;
  }

  private makeGuitarDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const n = 512;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      // Asymmetric tube-style hard clipping for heavy metal palm-mute riffs
      curve[i] = Math.tanh(x * amount + 0.12 * x * x);
    }
    return curve;
  }

  private makePercNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public start(): void {
    const ctx = this.ensureGraph();
    if (!ctx || this.running) return;
    this.running = true;
    this.nextStepTime = ctx.currentTime + 0.06;
    this.schedulerId = window.setInterval(() => this.tickScheduler(), 40);
  }

  public stop(): void {
    this.running = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public setDeckTheme(theme: DeckThemeId): void {
    if (this.deckTheme !== theme) {
      this.deckTheme = theme;
      // Align phrase boundary cleanly on theme switch
      this.stepIndex = this.stepIndex % 16;
    }
  }

  public setIntensity(intensity: number): void {
    this.targetIntensity = Math.max(0, Math.min(1, intensity));
  }

  public setSettings(muted: boolean, musicVolume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, musicVolume));
    const ctx = soundEngine.getContext();
    if (this.musicGain && ctx) {
      const target = this.muted ? 0 : this.volume * 0.55;
      this.musicGain.gain.setTargetAtTime(target, ctx.currentTime, 0.04);
    }
  }

  private getCurrentBpm(): number {
    const k = this.smoothIntensity;
    switch (this.deckTheme) {
      case 'crimson_biome':
        return 98 + k * 24; // 98 -> 122 BPM
      case 'hellbreach':
        return 112 + k * 28; // 112 -> 140 BPM
      case 'blight_citadel':
        return 106 + k * 26; // 106 -> 132 BPM
      case 'void_nest':
        return 80 + k * 26; // 80 -> 106 BPM
    }
  }

  private tickScheduler(): void {
    if (!this.running) return;
    const ctx = this.ensureGraph();
    if (!ctx || ctx.state !== 'running') return;

    const lookaheadSec = 0.14;
    while (this.nextStepTime < ctx.currentTime + lookaheadSec) {
      // Smooth intensity transitions step-by-step so music ramps up organically
      this.smoothIntensity += (this.targetIntensity - this.smoothIntensity) * 0.12;

      if (!this.muted && this.volume > 0.01) {
        this.scheduleStep(ctx, this.stepIndex, this.nextStepTime, this.smoothIntensity);
      }

      const sixteenthSec = 60 / this.getCurrentBpm() / 4;
      this.nextStepTime += sixteenthSec;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    step: number,
    t: number,
    intensity: number
  ): void {
    switch (this.deckTheme) {
      case 'crimson_biome':
        this.playCrimsonBiomeStep(ctx, step, t, intensity);
        break;
      case 'hellbreach':
        this.playHellbreachMetalStep(ctx, step, t, intensity);
        break;
      case 'blight_citadel':
        this.playBlightCitadelStep(ctx, step, t, intensity);
        break;
      case 'void_nest':
        this.playVoidNestStep(ctx, step, t, intensity);
        break;
    }
  }

  /* ==========================================================================
   * 1. CRIMSON BIOME — Woodland Night Pixel Synth -> Boss Escalation
   * ========================================================================*/
  private playCrimsonBiomeStep(
    ctx: AudioContext,
    step: number,
    t: number,
    k: number
  ): void {
    // 4-bar chord progression: Em9 -> Cmaj7 -> G6 -> Dadd9
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;
    const arpeggios = [
      [52, 59, 64, 66, 67, 66, 64, 59], // Em9
      [48, 55, 60, 64, 67, 64, 60, 55], // Cmaj7
      [43, 50, 55, 59, 64, 59, 55, 50], // G6
      [50, 57, 62, 64, 66, 64, 62, 57], // Dadd9
    ];
    const roots = [40, 36, 31, 38];

    // Gentle woodland pixel arpeggio on 8th notes (and 16th notes when intense!)
    if (stepInBar % 2 === 0 || (k > 0.58 && stepInBar % 2 === 1)) {
      const arpNotes = arpeggios[bar];
      const note = arpNotes[Math.floor(stepInBar / 2) % arpNotes.length];
      const midi = k > 0.58 && stepInBar % 2 === 1 ? note + 12 : note;
      this.triggerSynthVoice(ctx, t, {
        freq: midiToHz(midi),
        type: k > 0.55 ? 'square' : 'triangle',
        cutoff: 750 + k * 1650,
        amp: 0.09 + k * 0.04,
        dur: 0.19,
        echo: 0.35,
      });
    }

    // Warm pixel bass
    if (stepInBar === 0 || stepInBar === 8 || (k > 0.45 && (stepInBar === 4 || stepInBar === 12))) {
      this.triggerSynthVoice(ctx, t, {
        freq: midiToHz(roots[bar]),
        type: 'triangle',
        cutoff: 320 + k * 420,
        amp: 0.2,
        dur: 0.28,
        echo: 0,
      });
    }

    // Boss pulse percussion & heroic lead enter as intensity ramps up
    if (k > 0.42) {
      const drumGain = (k - 0.35) * 0.85;
      if (stepInBar % 4 === 0) {
        this.triggerKick(ctx, t, 0.26 * drumGain, 130);
      }
      if (stepInBar % 8 === 4) {
        this.triggerSnare(ctx, t, 0.16 * drumGain, 1400);
      }
    }

    if (k > 0.62 && (stepInBar === 0 || stepInBar === 6 || stepInBar === 10)) {
      const leadMel = [
        [76, 79, 78],
        [76, 74, 72],
        [71, 74, 76],
        [74, 78, 76],
      ];
      const idx = stepInBar === 0 ? 0 : stepInBar === 6 ? 1 : 2;
      this.triggerSynthVoice(ctx, t, {
        freq: midiToHz(leadMel[bar][idx]),
        type: 'sawtooth',
        cutoff: 1900,
        amp: (k - 0.55) * 0.22,
        dur: 0.26,
        echo: 0.4,
      });
    }
  }

  /* ==========================================================================
   * 2. HELLBREACH — Heavy Industrial Rock / Metal (Drop-E Phrygian Tritone Riff)
   * ========================================================================*/
  private playHellbreachMetalStep(
    ctx: AudioContext,
    step: number,
    t: number,
    k: number
  ): void {
    const stepInBar = step % 16;
    const bar = Math.floor(step / 16);

    // Low E1 (midi 28 / 41.2 Hz) Phrygian / Tritone chug pattern: E1, F1, G1, A#1 (tritone)
    const calmRiff: (number | null)[] = [
      28, null, null, 28, null, null, 29, null,
      28, null, null, 31, null, 34, null, null,
    ];
    const intenseRiff: (number | null)[] = [
      28, 28, 40, 28, 29, 28, 41, 28,
      28, 28, 43, 28, 34, 33, 31, 29,
    ];

    const pattern = k >= 0.48 ? intenseRiff : calmRiff;
    let midi = pattern[stepInBar];
    if (bar === 3 && stepInBar >= 12 && midi !== null) {
      midi += 1; // menacing half-step turnaround at bar 4
    }

    if (midi !== null) {
      this.triggerDistortedGuitarChug(
        ctx,
        t,
        midiToHz(midi),
        0.16 + k * 0.1,
        k >= 0.48 ? 0.13 : 0.22,
        k
      );
    }

    // Industrial metal drum kit
    if (k < 0.48) {
      // Heavy stalking stomp beat when calm
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8) {
        this.triggerKick(ctx, t, 0.34, 145);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.triggerSnare(ctx, t, 0.18, 1100);
      }
    } else {
      // Double-kick metal assault when pot/all-in ramps up!
      const isDoubleKick =
        stepInBar % 2 === 0 || (k > 0.78 && (stepInBar === 3 || stepInBar === 11 || stepInBar === 15));
      if (isDoubleKick) {
        this.triggerKick(ctx, t, 0.42, 165);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.triggerSnare(ctx, t, 0.32, 1850);
      }
      if (stepInBar % 2 === 0) {
        this.triggerMetallicHat(ctx, t, 0.08 * k);
      }
    }
  }

  /* ==========================================================================
   * 3. BLIGHT CITADEL — Ruined Slums Plucked Lute, Chains & Broken Dungeon Beat
   * ========================================================================*/
  private playBlightCitadelStep(
    ctx: AudioContext,
    step: number,
    t: number,
    k: number
  ): void {
    // D Harmonic Minor (D, E, F, G, A, Bb, C#) — gritty medieval/slums atmosphere
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;
    const lutePhrases: (number | null)[][] = [
      [62, null, 65, 69, null, 67, 65, null, 64, null, 62, null, 61, null, 64, null],
      [58, null, 62, 67, null, 65, 64, null, 62, null, 58, null, 57, null, 61, null],
      [55, null, 58, 62, null, 65, 64, null, 62, null, 61, null, 57, null, 55, null],
      [57, null, 61, 64, null, 67, 65, null, 64, null, 61, null, 62, null, null, null],
    ];
    const bassRoots = [38, 34, 31, 33];

    const note = lutePhrases[bar][stepInBar];
    if (note !== null && (k >= 0.45 || stepInBar % 2 === 0)) {
      // Dry plucked lute/harpsichord string
      this.triggerPluckedLute(ctx, t, midiToHz(note), 0.12 + k * 0.05);
    }

    // Deep dungeon drone / syncopated bass
    if (stepInBar === 0 || stepInBar === 6 || (k > 0.45 && (stepInBar === 10 || stepInBar === 14))) {
      this.triggerSynthVoice(ctx, t, {
        freq: midiToHz(bassRoots[bar]),
        type: 'sawtooth',
        cutoff: 260 + k * 420,
        amp: 0.19,
        dur: 0.24,
        echo: 0.1,
      });
    }

    // Slums broken percussion: muffled frame drum + rusty chain clank
    if (stepInBar === 0 || (k > 0.4 && stepInBar === 10) || (k > 0.7 && stepInBar === 6)) {
      this.triggerKick(ctx, t, 0.28, 112);
    }
    if (stepInBar === 4 || (k > 0.48 && stepInBar === 12)) {
      this.triggerChainClank(ctx, t, 0.11 + k * 0.12);
    }
    if (k > 0.65 && stepInBar % 2 === 1) {
      this.triggerMetallicHat(ctx, t, 0.055);
    }
  }

  /* ==========================================================================
   * 4. VOID NEST — Gloom, Longing, Mystery (Cavern Piano & Sorrowful Strings)
   * ========================================================================*/
  private playVoidNestStep(
    ctx: AudioContext,
    step: number,
    t: number,
    k: number
  ): void {
    // C Minor melancholic progression: Cm -> Abmaj7 -> Fm -> G7
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    const celloRoots = [36, 44, 41, 43];
    // Long mournful cello/choir pad at start of each bar
    if (stepInBar === 0) {
      const barDur = (60 / this.getCurrentBpm() / 4) * 16;
      this.triggerCelloDrone(ctx, t, midiToHz(celloRoots[bar]), barDur, 0.16 + k * 0.06);
    }

    // Lonely echoing cavern piano / glass chimes
    const sparsePiano: (number | null)[][] = [
      [72, null, null, null, 67, null, null, null, 63, null, null, null, 62, null, null, null],
      [72, null, null, null, 68, null, null, null, 67, null, null, null, 63, null, null, null],
      [68, null, null, null, 65, null, null, null, 60, null, null, null, 63, null, null, null],
      [67, null, null, null, 65, null, null, null, 62, null, null, null, 59, null, null, null],
    ];

    const pNote = sparsePiano[bar][stepInBar];
    if (pNote !== null) {
      this.triggerCavernPiano(ctx, t, midiToHz(pNote), 0.13);
    }

    // When tension rises: urgent 16th-note string ostinato & deep ritual timpani!
    if (k >= 0.45) {
      const ostinato = [
        [60, 63, 67, 63],
        [56, 60, 63, 60],
        [53, 56, 60, 56],
        [55, 59, 62, 59],
      ];
      const oMidi = ostinato[bar][stepInBar % 4];
      this.triggerSynthVoice(ctx, t, {
        freq: midiToHz(oMidi),
        type: 'sawtooth',
        cutoff: 520 + k * 950,
        amp: (k - 0.38) * 0.16,
        dur: 0.13,
        echo: 0.45,
      });

      if (stepInBar === 0 || stepInBar === 8 || (k > 0.78 && stepInBar === 12)) {
        this.triggerKick(ctx, t, (k - 0.35) * 0.42, 92);
      }
    }
  }

  /* ==========================================================================
   * INSTRUMENT PRIMITIVES
   * ========================================================================*/
  private triggerSynthVoice(
    ctx: AudioContext,
    t: number,
    opts: {
      freq: number;
      type: OscillatorType;
      cutoff: number;
      amp: number;
      dur: number;
      echo: number;
    }
  ): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, t);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(opts.cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(
      Math.max(120, opts.cutoff * 0.35),
      t + opts.dur
    );

    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(opts.amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + opts.dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);

    if (opts.echo > 0 && this.delayNode) {
      const send = ctx.createGain();
      send.gain.value = opts.echo;
      g.connect(send);
      send.connect(this.delayNode);
    }

    osc.start(t);
    osc.stop(t + opts.dur + 0.02);
  }

  private triggerDistortedGuitarChug(
    ctx: AudioContext,
    t: number,
    freq: number,
    amp: number,
    dur: number,
    intensity: number
  ): void {
    if (!this.musicGain) return;
    // Dual oscillator power-fifth chug through guitar tube distortion & 4x12 cab filter
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const sub = ctx.createOscillator();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    sub.type = 'triangle';

    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.4983, t); // power fifth!
    sub.frequency.setValueAtTime(freq, t);

    const preGain = ctx.createGain();
    preGain.gain.value = 1.4;

    const shaper = ctx.createWaveShaper();
    if (this.distortionCurve) shaper.curve = this.distortionCurve;

    const cabLowpass = ctx.createBiquadFilter();
    cabLowpass.type = 'lowpass';
    cabLowpass.frequency.setValueAtTime(1150 + intensity * 1250, t);
    cabLowpass.Q.value = 1.4;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(amp, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.001, t);
    subEnv.gain.linearRampToValueAtTime(amp * 0.9, t + 0.006);
    subEnv.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(preGain);
    osc2.connect(preGain);
    preGain.connect(shaper);
    shaper.connect(cabLowpass);
    cabLowpass.connect(env);
    env.connect(this.musicGain);

    sub.connect(subEnv);
    subEnv.connect(this.musicGain);

    osc1.start(t);
    osc2.start(t);
    sub.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  private triggerPluckedLute(
    ctx: AudioContext,
    t: number,
    freq: number,
    amp: number
  ): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    bp.type = 'lowpass';
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(360, t + 0.22);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    if (this.delayNode) {
      const send = ctx.createGain();
      send.gain.value = 0.25;
      g.connect(send);
      send.connect(this.delayNode);
    }

    osc.start(t);
    osc.stop(t + 0.28);
  }

  private triggerCavernPiano(
    ctx: AudioContext,
    t: number,
    freq: number,
    amp: number
  ): void {
    if (!this.musicGain) return;
    const fund = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    fund.type = 'triangle';
    overtone.type = 'sine';
    fund.frequency.setValueAtTime(freq, t);
    overtone.frequency.setValueAtTime(freq * 2, t);

    const overG = ctx.createGain();
    overG.gain.setValueAtTime(0.3, t);
    overG.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.75);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);

    fund.connect(lp);
    overtone.connect(overG);
    overG.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);

    if (this.delayNode) {
      const send = ctx.createGain();
      send.gain.value = 0.55;
      g.connect(send);
      send.connect(this.delayNode);
    }

    fund.start(t);
    overtone.start(t);
    fund.stop(t + 0.88);
    overtone.stop(t + 0.88);
  }

  private triggerCelloDrone(
    ctx: AudioContext,
    t: number,
    freq: number,
    dur: number,
    amp: number
  ): void {
    if (!this.musicGain) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.004, t); // rich bowed chorus detune

    lp.type = 'lowpass';
    lp.frequency.value = 290;

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + Math.min(0.45, dur * 0.25));
    g.gain.setValueAtTime(amp * 0.85, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  private triggerKick(
    ctx: AudioContext,
    t: number,
    amp: number,
    startHz: number
  ): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.11);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  private triggerSnare(
    ctx: AudioContext,
    t: number,
    amp: number,
    cutoff: number
  ): void {
    if (!this.musicGain || !this.noiseBuf) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = cutoff;
    bp.Q.value = 1.1;

    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    noise.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    noise.start(t, 0, 0.15);

    // Snare body punch
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, t);
    body.frequency.exponentialRampToValueAtTime(95, t + 0.05);
    bg.gain.setValueAtTime(amp * 0.7, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    body.connect(bg);
    bg.connect(this.musicGain);
    body.start(t);
    body.stop(t + 0.07);
  }

  private triggerChainClank(ctx: AudioContext, t: number, amp: number): void {
    if (!this.musicGain || !this.noiseBuf) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2650;
    bp.Q.value = 5.5;

    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    noise.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    if (this.delayNode) {
      const send = ctx.createGain();
      send.gain.value = 0.22;
      g.connect(send);
      send.connect(this.delayNode);
    }
    noise.start(t, 0.05, 0.11);
  }

  private triggerMetallicHat(ctx: AudioContext, t: number, amp: number): void {
    if (!this.musicGain || !this.noiseBuf) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;

    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);

    noise.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    noise.start(t, 0.1, 0.06);
  }
}

export const musicEngine = new MusicEngine();

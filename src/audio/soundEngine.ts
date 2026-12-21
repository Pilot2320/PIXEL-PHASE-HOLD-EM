/**
 * Physical & Dark-Fantasy Procedural SFX Synthesizer (Web Audio API).
 * Zero cartoon "beep-boop" tones: built from filtered pink/brown noise transients,
 * wooden body resonances, clay-chip modal frequencies, and sub-bass saturation.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private softClipCurve: Float32Array<ArrayBuffer> | null = null;

  private muted = false;
  private volume = 0.78;
  private lastPhaseSoundAt = 0;

  public getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.updateGainNode();

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.buildDarkRoomImpulse(this.ctx);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.24;

      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.pinkNoiseBuffer = this.buildPinkNoiseBuffer(this.ctx);
      this.softClipCurve = this.buildSaturationCurve(2.6);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public setSettings(muted: boolean, sfxVolume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, sfxVolume));
    this.updateGainNode();
  }

  private updateGainNode(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  private buildPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private buildDarkRoomImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 0.65;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 3.1);
        const raw = (Math.random() * 2 - 1) * env;
        // Simple one-pole lowpass so room tail sounds warm & wooden, not metallic hiss
        lp = lp * 0.72 + raw * 0.28;
        data[i] = lp;
      }
    }
    return impulse;
  }

  private buildSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }

  private canPlay(): boolean {
    if (this.muted || this.volume <= 0.005) return false;
    const ctx = this.getContext();
    return Boolean(ctx && this.masterGain);
  }

  /**
   * Heavy, tactile card slide & snap onto felt.
   */
  public playCardDeal(delaySec = 0): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime + delaySec;

    // 1. Card stock weight thump against felt
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(165, t0);
    bodyOsc.frequency.exponentialRampToValueAtTime(58, t0 + 0.052);

    bodyGain.gain.setValueAtTime(0.001, t0);
    bodyGain.gain.linearRampToValueAtTime(0.32, t0 + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(t0);
    bodyOsc.stop(t0 + 0.06);

    // 2. Dense card friction snap (filtered pink noise)
    if (this.pinkNoiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.pinkNoiseBuffer;
      const offset = Math.random() * 0.4;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250, t0);
      bp.frequency.exponentialRampToValueAtTime(620, t0 + 0.075);
      bp.Q.value = 1.6;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t0);
      nGain.gain.linearRampToValueAtTime(0.45, t0 + 0.006);
      nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(t0, offset, 0.09);
    }
  }

  /**
   * Muffled sliding friction of cards mucked across wool felt (Fold).
   */
  public playCardFold(): void {
    if (!this.canPlay() || !this.pinkNoiseBuffer) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1350, t0);
    lp.frequency.exponentialRampToValueAtTime(310, t0 + 0.19);
    lp.Q.value = 0.9;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 140;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(0.38, t0 + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);

    noise.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    noise.start(t0, Math.random() * 0.3, 0.22);
  }

  /**
   * Realistic double knuckle-knock on a heavy oak poker table (Check).
   */
  public playTableCheck(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;

    const triggerKnuckleKnock = (offsetSec: number, strength: number) => {
      const t = ctx.currentTime + offsetSec;

      // Oak tabletop low resonance
      const woodLow = ctx.createOscillator();
      const woodGain = ctx.createGain();
      woodLow.type = 'sine';
      woodLow.frequency.setValueAtTime(132, t);
      woodLow.frequency.exponentialRampToValueAtTime(54, t + 0.068);

      woodGain.gain.setValueAtTime(0.001, t);
      woodGain.gain.linearRampToValueAtTime(0.55 * strength, t + 0.003);
      woodGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

      woodLow.connect(woodGain);
      woodGain.connect(out);
      if (this.reverbNode) woodGain.connect(this.reverbNode);
      woodLow.start(t);
      woodLow.stop(t + 0.08);

      // Knuckle bone-on-wood mid transient
      const knockMid = ctx.createOscillator();
      const midGain = ctx.createGain();
      knockMid.type = 'triangle';
      knockMid.frequency.setValueAtTime(340, t);
      knockMid.frequency.exponentialRampToValueAtTime(125, t + 0.024);

      midGain.gain.setValueAtTime(0.32 * strength, t);
      midGain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);

      knockMid.connect(midGain);
      midGain.connect(out);
      knockMid.start(t);
      knockMid.stop(t + 0.03);

      // Dry skin/wood contact click
      if (this.pinkNoiseBuffer) {
        const click = ctx.createBufferSource();
        click.buffer = this.pinkNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 780;
        bp.Q.value = 2.8;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.28 * strength, t);
        cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
        click.connect(bp);
        bp.connect(cGain);
        cGain.connect(out);
        click.start(t, 0.1, 0.02);
      }
    };

    triggerKnuckleKnock(0, 1.0);
    triggerKnuckleKnock(0.118, 0.82);
  }

  /**
   * Single heavy 14-gram clay/ceramic poker chip impact helper.
   */
  private triggerSingleClayChip(t: number, gainScale: number, pitchJitter: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    // Heavy stack base thud on felt
    const thud = ctx.createOscillator();
    const thudG = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(155 * pitchJitter, t);
    thud.frequency.exponentialRampToValueAtTime(68, t + 0.038);
    thudG.gain.setValueAtTime(0.22 * gainScale, t);
    thudG.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
    thud.connect(thudG);
    thudG.connect(out);
    thud.start(t);
    thud.stop(t + 0.045);

    // Inharmonic clay-composite modal clack (damped rapidly — NOT metallic bell/coin!)
    const modes = [1820, 2690, 3940];
    modes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * pitchJitter, t);
      const amp = (idx === 0 ? 0.15 : idx === 1 ? 0.12 : 0.07) * gainScale;
      const decay = idx === 2 ? 0.018 : 0.028;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + decay + 0.005);
    });

    // Crisp ceramic edge transient
    if (this.pinkNoiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.pinkNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2450 * pitchJitter;
      bp.Q.value = 3.5;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.26 * gainScale, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      n.start(t, Math.random() * 0.5, 0.02);
    }
  }

  /**
   * Weighted clay chip bet / call / raise stack drop.
   */
  public playChipsBet(isRaise = false): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const count = isRaise ? 4 : 2;
    const baseT = ctx.currentTime;

    for (let i = 0; i < count; i++) {
      const dt = i * (0.018 + Math.random() * 0.012);
      const jitter = 0.95 + Math.random() * 0.11;
      const scale = i === 0 ? 1.0 : 0.78 - i * 0.1;
      this.triggerSingleClayChip(baseT + dt, Math.max(0.35, scale), jitter);
    }
  }

  /**
   * Sweeping a heavy mountain of poker chips to the winner + dark low resonance.
   */
  public playPotWin(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const baseT = ctx.currentTime;

    for (let i = 0; i < 8; i++) {
      const dt = i * 0.036 + Math.random() * 0.012;
      const jitter = 0.93 + Math.random() * 0.15;
      const scale = 0.55 + Math.sin((i / 7) * Math.PI) * 0.45;
      this.triggerSingleClayChip(baseT + dt, scale, jitter);
    }

    // Subtle deep dark fifth swell underneath the chip rake
    [73.42, 110.0].forEach((freq) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      g.gain.setValueAtTime(0.001, baseT);
      g.gain.linearRampToValueAtTime(0.14, baseT + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, baseT + 0.52);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(baseT);
      osc.stop(baseT + 0.55);
    });
  }

  /**
   * High-stakes ominous cinematic impact when a player shoves All-In.
   */
  public playAllIn(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime;

    // 1. Sub-bass risk drop (105 Hz -> 34 Hz) through warm saturation
    const sub = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    if (this.softClipCurve) shaper.curve = this.softClipCurve;
    const subG = ctx.createGain();

    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, t0);
    sub.frequency.exponentialRampToValueAtTime(34, t0 + 0.58);

    subG.gain.setValueAtTime(0.001, t0);
    subG.gain.linearRampToValueAtTime(0.62, t0 + 0.012);
    subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);

    sub.connect(shaper);
    shaper.connect(subG);
    subG.connect(out);
    sub.start(t0);
    sub.stop(t0 + 0.68);

    // 2. Dark tritone anvil/bell tension strike (D2 + G#2)
    [73.42, 103.83, 146.83].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, t0);
      lp.frequency.exponentialRampToValueAtTime(220, t0 + 0.55);

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);

      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t0);
      osc.stop(t0 + 0.62);
    });

    // Heavy stack shove clack on top
    this.playChipsBet(true);
  }

  /**
   * Boss card awakening sound when player's hand/board morphs into Phase 2 or Phase 3.
   * Phase 3 is markedly heavier and more epic than Phase 2.
   */
  public playPhaseAwaken(phase: 2 | 3): void {
    if (!this.canPlay()) return;
    const nowMs = performance.now();
    // Coalesce simultaneous card awakenings on the same street into one powerful hit
    if (nowMs - this.lastPhaseSoundAt < 130) return;
    this.lastPhaseSoundAt = nowMs;

    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime;

    if (phase === 2) {
      // Phase II: Dark surging power-up growl (D2 + A2) with resonant filter sweep
      const freqs = [73.42, 110.0, 146.83];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'sawtooth';
        osc.detune.value = (idx - 1) * 11;
        osc.frequency.setValueAtTime(f * 0.94, t0);
        osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.14);

        lp.type = 'lowpass';
        lp.Q.value = 3.2;
        lp.frequency.setValueAtTime(190, t0);
        lp.frequency.exponentialRampToValueAtTime(1450, t0 + 0.24);
        lp.frequency.exponentialRampToValueAtTime(380, t0 + 0.44);

        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.16, t0 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.46);

        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        if (this.reverbNode) g.connect(this.reverbNode);
        osc.start(t0);
        osc.stop(t0 + 0.48);
      });
    } else {
      // Phase III: Titanic Berserk Awakening — sub impact + saturated minor-epic brass chord
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, t0);
      sub.frequency.exponentialRampToValueAtTime(36, t0 + 0.45);
      subG.gain.setValueAtTime(0.5, t0);
      subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
      sub.connect(subG);
      subG.connect(out);
      sub.start(t0);
      sub.stop(t0 + 0.52);

      // Epic D-minor power chord (D2, A2, D3, F3, A3)
      const epicChord = [73.42, 110.0, 146.83, 174.61, 220.0];
      epicChord.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const shaper = ctx.createWaveShaper();
        if (this.softClipCurve) shaper.curve = this.softClipCurve;
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.detune.value = (idx - 2) * 9;
        osc.frequency.setValueAtTime(f, t0);

        lp.type = 'lowpass';
        lp.Q.value = 2.4;
        lp.frequency.setValueAtTime(260, t0);
        lp.frequency.exponentialRampToValueAtTime(2400, t0 + 0.22);
        lp.frequency.exponentialRampToValueAtTime(520, t0 + 0.78);

        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.14, t0 + 0.035);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.82);

        osc.connect(shaper);
        shaper.connect(lp);
        lp.connect(g);
        g.connect(out);
        if (this.reverbNode) g.connect(this.reverbNode);
        osc.start(t0);
        osc.stop(t0 + 0.85);
      });
    }
  }

  /**
   * Dark-heroic match victory motif.
   */
  public playVictoryJingle(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime;

    const steps = [
      { t: 0.0, freqs: [73.42, 146.83, 220.0], dur: 0.28 },
      { t: 0.26, freqs: [116.54, 174.61, 233.08], dur: 0.28 },
      { t: 0.52, freqs: [130.81, 196.0, 261.63], dur: 0.3 },
      { t: 0.82, freqs: [73.42, 146.83, 220.0, 293.66], dur: 0.95 },
    ];

    for (const step of steps) {
      const st = t0 + step.t;
      for (const f of step.freqs) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, st);
        lp.frequency.exponentialRampToValueAtTime(480, st + step.dur);

        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.13, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, st + step.dur);

        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        if (this.reverbNode) g.connect(this.reverbNode);
        osc.start(st);
        osc.stop(st + step.dur + 0.04);
      }
    }
  }

  /**
   * Somber, heavy descending motif on match defeat.
   */
  public playDefeatJingle(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const t0 = ctx.currentTime;

    const steps = [
      { t: 0.0, freqs: [146.83, 220.0], dur: 0.34 },
      { t: 0.32, freqs: [138.59, 207.65], dur: 0.34 },
      { t: 0.64, freqs: [116.54, 174.61], dur: 0.38 },
      { t: 1.0, freqs: [55.0, 73.42, 110.0], dur: 1.1 },
    ];

    for (const step of steps) {
      const st = t0 + step.t;
      for (const f of step.freqs) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        lp.type = 'lowpass';
        lp.frequency.value = 620;

        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.16, st + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, st + step.dur);

        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        if (this.reverbNode) g.connect(this.reverbNode);
        osc.start(st);
        osc.stop(st + step.dur + 0.05);
      }
    }
  }
}

export const soundEngine = new SoundEngine();

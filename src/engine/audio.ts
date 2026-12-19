import { getPokemonCry } from '../data/pokemon';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  private bgmTimer: number | null = null;
  private bgmMode: 'off' | 'map' | 'battle' = 'off';
  private bgmStep = 0;

  setMuted(m: boolean) {
    this.muted = m;
    if (!m) this.ensureCtx();
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // Cheerful Nintendo-style looping WebAudio BGM (map & upbeat battle!)
  setBgm(mode: 'off' | 'map' | 'battle') {
    if (this.bgmMode === mode && this.bgmTimer !== null) return;
    this.bgmMode = mode;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (mode === 'off') return;
    this.bgmStep = 0;

    // Sunny Kanto adventure melody (C major pentatonic + cheerful bounce)
    const mapLead = [
      523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 659.25, 0, 587.33, 0,
      659.25, 783.99, 1046.5, 880, 783.99, 659.25, 587.33, 659.25,
      523.25, 0, 392.0, 523.25, 659.25, 587.33, 523.25, 0,
    ];
    const mapBass = [
      261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0,
      174.61, 0, 261.63, 0, 196.0, 0, 196.0, 0,
      261.63, 0, 196.0, 0, 220.0, 0, 174.61, 0,
      196.0, 0, 196.0, 0, 261.63, 0, 196.0, 0,
    ];

    // Energetic Pokémon Battle loop (A minor driving bass + hero lead)
    const batLead = [
      440, 523.25, 587.33, 659.25, 587.33, 523.25, 440, 392,
      440, 523.25, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 587.33,
      659.25, 523.25, 440, 392, 440, 0, 659.25, 0,
    ];
    const batBass = [
      110, 220, 110, 220, 130.81, 261.63, 130.81, 261.63,
      146.83, 293.66, 146.83, 293.66, 164.81, 329.63, 146.83, 164.81,
    ];

    const tempoMs = mode === 'battle' ? 165 : 235;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const i = this.bgmStep;
      this.bgmStep = (this.bgmStep + 1) % 32;

      if (mode === 'map') {
        const l = mapLead[i];
        const b = mapBass[i];
        if (l > 0) this.tone(l, 0.19, 'triangle', 0.042);
        if (b > 0) this.tone(b, 0.22, 'sine', 0.036);
      } else {
        const l = batLead[i];
        const b = batBass[i % batBass.length];
        if (l > 0) this.tone(l, 0.14, 'square', 0.028);
        if (b > 0) this.tone(b, 0.12, 'triangle', 0.042);
      }
    }, tempoMs);
  }

  unlockAudio() {
    this.ensureCtx();
  }

  playClick() {
    this.tone(720, 0.055, 'sine', 0.12);
  }

  playDiceRoll() {
    for (let i = 0; i < 6; i++) {
      this.tone(250 + Math.random() * 280, 0.055, 'triangle', 0.13, i * 0.09);
    }
    this.tone(170, 0.16, 'sine', 0.24, 0.62);
    this.tone(540, 0.16, 'triangle', 0.16, 0.65);
  }

  playStep() {
    this.tone(440 + Math.random() * 90, 0.07, 'sine', 0.13);
  }

  // Crisp Cash Register "Ka-Ching!" for money gain & shopping!
  playRegister() {
    this.tone(920, 0.055, 'square', 0.09, 0);
    this.tone(1396, 0.12, 'sine', 0.17, 0.055);
    this.tone(1760, 0.24, 'triangle', 0.18, 0.11);
    this.tone(2093, 0.28, 'sine', 0.13, 0.16);
  }

  playCoin() {
    this.playRegister();
  }

  // Comic coin-spill sound when paying toll or losing money!
  playMoneyLose() {
    this.tone(620, 0.09, 'triangle', 0.15, 0);
    this.tone(490, 0.11, 'triangle', 0.15, 0.09);
    this.tone(360, 0.14, 'sawtooth', 0.12, 0.18);
    this.tone(250, 0.24, 'sawtooth', 0.11, 0.28);
  }

  // Richman-4 rhythmic 5-beat construction crew hammering + grand unveiling chime at 1.15s!
  playConstruction() {
    const hammerTimes = [0, 0.22, 0.44, 0.66, 0.88];
    hammerTimes.forEach((t, idx) => {
      // Woody thud + bright metallic clink
      this.tone(150 + idx * 10, 0.08, 'square', 0.17, t);
      this.tone(540 + idx * 45, 0.06, 'triangle', 0.13, t + 0.02);
    });
    // Grand unveiling arpeggio synced with 1.15s building pop-up!
    this.tone(523.25, 0.12, 'triangle', 0.17, 1.12);
    this.tone(659.25, 0.12, 'triangle', 0.17, 1.2);
    this.tone(783.99, 0.14, 'triangle', 0.18, 1.28);
    this.tone(1046.5, 0.36, 'triangle', 0.22, 1.36);
  }

  playHit(superEffective = false) {
    this.tone(superEffective ? 210 : 145, 0.15, 'sawtooth', superEffective ? 0.21 : 0.15);
    if (superEffective) {
      this.tone(660, 0.11, 'square', 0.11, 0.05);
      this.tone(988, 0.2, 'triangle', 0.14, 0.11);
    }
  }

  playUltimate() {
    this.tone(330, 0.12, 'sawtooth', 0.17, 0);
    this.tone(440, 0.12, 'sawtooth', 0.17, 0.08);
    this.tone(660, 0.22, 'square', 0.19, 0.16);
    this.tone(988, 0.32, 'triangle', 0.2, 0.26);
  }

  playCheer() {
    this.tone(640, 0.07, 'sine', 0.13, 0);
    this.tone(880, 0.11, 'triangle', 0.14, 0.05);
  }

  playBallThrow() {
    this.tone(330, 0.08, 'sine', 0.13, 0);
    this.tone(560, 0.14, 'sine', 0.13, 0.06);
  }

  playBallShake() {
    this.tone(290, 0.09, 'triangle', 0.13, 0);
    this.tone(360, 0.08, 'triangle', 0.1, 0.09);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, i === 3 ? 0.44 : 0.12, 'triangle', 0.18, i * 0.1));
  }

  playDefeat() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => this.tone(n, i === 3 ? 0.42 : 0.14, 'sawtooth', 0.12, i * 0.13));
  }

  playAlarm() {
    this.tone(620, 0.14, 'sawtooth', 0.15, 0);
    this.tone(420, 0.16, 'sawtooth', 0.15, 0.16);
    this.tone(620, 0.16, 'sawtooth', 0.15, 0.34);
  }

  playMinigameHit() {
    this.tone(820, 0.07, 'triangle', 0.16, 0);
    this.tone(1180, 0.1, 'sine', 0.15, 0.05);
  }

  playCry(speciesId: number) {
    if (this.muted || typeof Audio === 'undefined') return;
    try {
      const a = new Audio(getPokemonCry(speciesId));
      a.volume = 0.28;
      a.play().catch(() => {});
    } catch {
      // ignore autoplay blocks
    }
  }
}

export const sfx = new SoundEngine();

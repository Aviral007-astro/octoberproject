export type SoundscapeId = 'off' | 'rain' | 'hearth' | 'library';

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private activeSource: AudioNode | null = null;
  private gainNode: GainNode | null = null;
  private currentMode: SoundscapeId = 'off';

  public getMode(): SoundscapeId {
    return this.currentMode;
  }

  public stop(): void {
    if (this.activeSource) {
      try {
        if ('stop' in this.activeSource && typeof (this.activeSource as AudioBufferSourceNode).stop === 'function') {
          (this.activeSource as AudioBufferSourceNode).stop();
        }
        this.activeSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.activeSource = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    this.currentMode = 'off';
  }

  public start(mode: SoundscapeId): void {
    this.stop();
    if (mode === 'off') return;
    if (typeof window === 'undefined') return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const sampleRate = this.ctx.sampleRate;
    const bufferSize = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    // Pink/Brown noise generator for warm offline ambient texture
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (mode === 'rain') {
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.2 + white * 0.03;
      } else if (mode === 'hearth') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        const crackle = Math.random() > 0.9985 ? (Math.random() * 0.4 - 0.2) : 0;
        data[i] = lastOut * 2.8 + crackle;
      } else {
        // library soft room tone
        lastOut = (lastOut + 0.015 * white) / 1.015;
        data[i] = lastOut * 1.4;
      }
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mode === 'rain' ? 1400 : mode === 'hearth' ? 750 : 420;

    const gain = this.ctx.createGain();
    gain.gain.value = mode === 'library' ? 0.14 : 0.18;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(0);
    this.activeSource = noise;
    this.gainNode = gain;
    this.currentMode = mode;
  }
}

export const ambientAudio = new AmbientAudioEngine();

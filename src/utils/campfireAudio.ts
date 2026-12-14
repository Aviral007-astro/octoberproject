/**
 * Synthesizes a subtle, warm campfire crackle and soft bronze sprint bell
 * using the Web Audio API (zero external audio assets or network dependencies).
 */
export interface CampfireSoundscape {
  start: () => void;
  stop: () => void;
  isPlaying: () => boolean;
}

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

export function createCampfireSoundscape(): CampfireSoundscape {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let rumbleSource: AudioBufferSourceNode | null = null;
  let crackleTimer: number | null = null;
  let playing = false;

  const scheduleCrackle = () => {
    if (!playing || !ctx || !masterGain) return;
    const delayMs = 240 + Math.random() * 1450;
    crackleTimer = window.setTimeout(() => {
      if (!playing || !ctx || !masterGain) return;
      try {
        const now = ctx.currentTime;
        const burstLength = Math.floor(ctx.sampleRate * (0.012 + Math.random() * 0.025));
        const buf = ctx.createBuffer(1, burstLength, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < burstLength; i++) {
          const env = Math.pow(1 - i / burstLength, 2.2);
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1350 + Math.random() * 2400;
        filter.Q.value = 1.6;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.03 + Math.random() * 0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start(now);
      } catch {
        // Ignore transient audio scheduling issues
      }
      scheduleCrackle();
    }, delayMs);
  };

  const start = () => {
    if (playing) return;
    const AudioCtx = getAudioContextClass();
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.45, ctx.currentTime + 0.8);
      masterGain.connect(ctx.destination);

      // Soft warm brown-noise hearth rumble
      const bufferSeconds = 3;
      const sampleCount = ctx.sampleRate * bufferSeconds;
      const rumbleBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const output = rumbleBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < sampleCount; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = output[i];
        output[i] *= 1.6;
      }

      rumbleSource = ctx.createBufferSource();
      rumbleSource.buffer = rumbleBuffer;
      rumbleSource.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 195;

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.22;

      rumbleSource.connect(lowpass);
      lowpass.connect(rumbleGain);
      rumbleGain.connect(masterGain);
      rumbleSource.start();

      playing = true;
      scheduleCrackle();
    } catch {
      playing = false;
    }
  };

  const stop = () => {
    playing = false;
    if (crackleTimer !== null) {
      window.clearTimeout(crackleTimer);
      crackleTimer = null;
    }
    try {
      rumbleSource?.stop();
    } catch {
      // ignore
    }
    rumbleSource = null;
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
    masterGain = null;
  };

  return {
    start,
    stop,
    isPlaying: () => playing,
  };
}

/**
 * Plays a single warm bronze bell chime when a 25-minute Bonfire sprint finishes.
 */
export function playBonfireSprintBell(): void {
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const partials = [
      { freq: 432, amp: 0.14, decay: 2.4 },
      { freq: 864, amp: 0.06, decay: 1.5 },
      { freq: 1296, amp: 0.025, decay: 0.9 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2800);
  } catch {
    // Ignore audio context errors when browser restricts audio
  }
}

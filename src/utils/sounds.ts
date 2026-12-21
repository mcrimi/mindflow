export type MicroSoundKind = 'check' | 'celebrate' | 'spawn' | 'fold';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playMicroSound(kind: MicroSoundKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    const tone = (freqStart: number, freqEnd: number, duration: number, delay = 0, vol = 0.032) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + duration);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.01);
    };

    if (kind === 'check') {
      tone(580, 880, 0.065, 0, 0.03);
    } else if (kind === 'celebrate') {
      tone(587.33, 659.25, 0.08, 0, 0.03);
      tone(880, 1174.66, 0.11, 0.055, 0.028);
    } else if (kind === 'spawn') {
      tone(340, 520, 0.045, 0, 0.022);
    } else if (kind === 'fold') {
      tone(420, 260, 0.05, 0, 0.02);
    }
  } catch {
    // Never fail app logic on audio sandbox limits
  }
}

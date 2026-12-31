let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType, gainVal: number, delay = 0) {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playChessSound(kind: 'move' | 'capture' | 'check' | 'success' | 'error', enabled: boolean) {
  if (!enabled) return;
  try {
    if (kind === 'move') {
      playTone(210, 0.07, 'triangle', 0.14);
      playTone(135, 0.06, 'sine', 0.08, 0.015);
    } else if (kind === 'capture') {
      playTone(300, 0.08, 'triangle', 0.18);
      playTone(165, 0.09, 'sawtooth', 0.06, 0.01);
    } else if (kind === 'check') {
      playTone(520, 0.12, 'triangle', 0.14);
      playTone(660, 0.14, 'sine', 0.1, 0.06);
    } else if (kind === 'success') {
      playTone(523.25, 0.14, 'sine', 0.12, 0);
      playTone(659.25, 0.16, 'sine', 0.12, 0.09);
      playTone(783.99, 0.24, 'sine', 0.13, 0.18);
    } else if (kind === 'error') {
      playTone(195, 0.14, 'sawtooth', 0.08, 0);
      playTone(155, 0.18, 'triangle', 0.1, 0.08);
    }
  } catch {
    // Ignore audio context errors on restricted browsers
  }
}

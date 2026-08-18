// Synthesized audio via the Web Audio API — no audio files. The game stays
// fully playable when muted or when audio cannot start (autoplay policy).

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  try {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Create (or resume) the audio context on first user interaction. */
export function unlock(): void {
  const c = ensureCtx();
  if (c && c.state === "suspended") c.resume().catch(() => {});
}

function blip(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number): void {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  }
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playPaddleHit(): void {
  blip(420, 0.06, "square", 0.16, 620);
}

export function playBounce(): void {
  blip(220, 0.05, "triangle", 0.12);
}

export function playScore(): void {
  blip(660, 0.09, "sawtooth", 0.18);
  blip(440, 0.14, "sawtooth", 0.16, 220);
}

export function playServe(): void {
  blip(330, 0.05, "square", 0.08, 500);
}

export function playWin(): void {
  blip(523, 0.12, "square", 0.15);
  setTimeout(() => blip(659, 0.12, "square", 0.15), 90);
  setTimeout(() => blip(784, 0.2, "square", 0.16), 180);
}

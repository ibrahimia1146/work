export type ScanTone = "success" | "duplicate" | "error";

let audioContext: AudioContext | null = null;

/** Plays a short non-blocking tone. Failure is intentionally swallowed because audio is an enhancement. */
export function playScanTone(kind: ScanTone) {
  try {
    if (typeof window === "undefined") return;
    audioContext ??= new AudioContext();
    const context = audioContext;
    if (context.state === "suspended") void context.resume();
    const notes = kind === "success" ? [660, 880] : kind === "duplicate" ? [520, 520] : [220, 165];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = kind === "error" ? "sawtooth" : "sine";
      oscillator.frequency.value = frequency;
      const start = context.currentTime + index * (kind === "duplicate" ? 0.1 : 0.13);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.12);
    });
  } catch { /* Do not block scanning if the browser denies audio. */ }
}

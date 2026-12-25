export type Cue = "move" | "capture" | "check" | "error";
let context: AudioContext | undefined;

export function unlock() {
  if (typeof window === "undefined" || !window.AudioContext) return;
  try {
    context ??= new window.AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* Play remains available without Web Audio. */
  }
}

export function sound(cue: Cue) {
  const ctx = context;
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  function tone(start: number, end: number, length: number, volume: number, wave: OscillatorType = "sine") {
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + length);
  }
  switch (cue) {
    case "move":
      tone(530, 180, 0.11, 0.17);
      tone(1100, 460, 0.047, 0.065, "triangle");
      break;
    case "capture":
      tone(240, 70, 0.19, 0.32, "triangle");
      tone(1450, 270, 0.072, 0.15, "triangle");
      break;
    case "check":
      tone(880, 880, 0.38, 0.12);
      tone(1320, 1320, 0.28, 0.07);
      break;
    case "error":
      tone(127, 79, 0.23, 0.085, "sawtooth");
      tone(122, 75, 0.23, 0.07, "triangle");
  }
}

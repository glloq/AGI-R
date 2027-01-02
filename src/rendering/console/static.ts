import type { ZiaNetwork } from '../../content/zia';

/**
 * Interference on the face of an AI (GRAPHISME-14, docs/257): where her network is weak the picture
 * jumps now and then, where there is none it is mostly snow. Painted over the small canvas of the
 * screen, {@link PACE} times a second during a burst only: between two bursts it costs nothing.
 */
const PACE = 8;
/** A burst lasts `on` seconds out of `every`, by level: 0 none, 1 weak. The others are clean. */
const BURSTS = [{ every: 2.4, on: 1.5 }, { every: 3.6, on: 0.7 }] as const;

/** The step of the burst at `seconds`, part of the key of the picture; '' while it is clean. `at` sets two screens apart. */
export function staticStep(level: ZiaNetwork | undefined, seconds: number, at = 0) {
  const burst = level === undefined ? undefined : BURSTS[level as 0 | 1];
  return burst && (seconds + at) % burst.every < burst.on ? String(Math.floor(seconds * PACE)) : '';
}

const noise = (n: number) => { const value = Math.sin(n * 12.9898) * 43758.5453; return value - Math.floor(value); };

export function paintStatic(canvas: HTMLCanvasElement, level: ZiaNetwork, step: number, ink: string) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const { width: w, height: h } = canvas, rough = level === 0 ? 1 : 0.5;
  g.save();
  // Bands of the picture slide aside.
  for (let k = 0; k < 4; k++) {
    const y = Math.floor(noise(step + k * 7.1) * h * 0.85), tall = Math.ceil(h * (0.05 + 0.1 * noise(step + k * 3.3)));
    g.drawImage(canvas, 0, y, w, tall, (noise(step * 1.7 + k) - 0.5) * w * 0.28 * rough, y, w, tall);
  }
  // Snow, then a clear bar that rolls down.
  g.fillStyle = ink;
  g.globalAlpha = 0.25 + 0.3 * rough;
  for (let k = 0; k < 90 * rough; k++) g.fillRect(noise(step * 2.3 + k * 1.3) * w, noise(step * 3.1 + k * 2.9) * h, 2 + noise(k + step) * w * 0.05, 2);
  g.globalAlpha = 0.1 + 0.08 * rough;
  g.fillRect(0, (step * 0.17 % 1) * h, w, h * 0.12);
  g.restore();
}

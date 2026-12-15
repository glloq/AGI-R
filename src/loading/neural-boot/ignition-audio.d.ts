export const sampleRate: number;
export const flashTime: number;
export const duration: number;
export function ignitionPulse(t: number): number;
export function ignitionOffset(elapsed: number): number | undefined;
export function fillIgnition(data: Float32Array): Generator<void, void, unknown>;
export function renderIgnition(): Float32Array;
export function cachedIgnition(context: AudioContext): AudioBuffer | undefined;
export function rememberIgnition(context: AudioContext, buffer: AudioBuffer): void;

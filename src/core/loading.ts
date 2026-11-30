export type LoadingMode = 'auto' | 'eco' | 'fast';

export interface LoadingHints {
  cores?: number;
  memory?: number;
  saveData?: boolean;
  firstRenderMs: number;
}

export function economyLoading(mode: LoadingMode, hints: LoadingHints) {
  if (mode !== 'auto') return mode === 'eco';
  return hints.saveData === true || (hints.cores ?? 0) <= 4 ||
    (hints.memory ?? Infinity) <= 4 || hints.firstRenderMs >= 32;
}

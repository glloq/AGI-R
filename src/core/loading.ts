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

export class LoadingGovernor {
  private stable = 0;
  private lastChange = 0;
  changes = 0;

  constructor(private readonly mode: LoadingMode, public economy: boolean) {}

  resetWindow() { this.stable = 0; }

  observe(now: number, renderMs: number, frameMs: number, budgetMs: number, hidden: boolean, constrained: boolean) {
    if (hidden || this.mode !== 'auto') return;
    const loaded = constrained || renderMs > budgetMs * 0.7 || frameMs > budgetMs + 25;
    if (loaded) {
      this.stable = 0;
      if (!this.economy) this.change(now, true);
      return;
    }
    if (renderMs > budgetMs * 0.4 || frameMs > budgetMs + 15) {
      this.stable = 0;
      return;
    }
    if (this.economy && ++this.stable >= 3 && now - this.lastChange >= 3000) this.change(now, false);
  }

  private change(now: number, economy: boolean) {
    this.economy = economy;
    this.stable = 0;
    this.lastChange = now;
    this.changes++;
  }
}

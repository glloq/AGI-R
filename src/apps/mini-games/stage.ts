/*
 * Lot MJ-1 (docs/86): what a mini-game receives from the common window, and the helpers every
 * game shares (canvas drawn « contain » in the stage, pointer in canvas units).
 */
import type { MiniGameSettings } from '../../runtime/affordance';
import { inkOn, windowOf } from '../../content/mini-games';

export interface Palette {
  readonly generation?: MiniGameSettings['generation'];
  /** Behind the game. */
  readonly background: string;
  /** What the player acts on. */
  readonly accent: string;
  /** Text and lines. */
  readonly ink: string;
  /** Cells, cards, walls: the ink at low strength. */
  readonly dim: string;
  /** Success. */
  readonly good: string;
  /** Loss, hits. */
  readonly bad: string;
}

export interface MiniGameContext {
  /** The screen's entity: the game keeps its state by it while the level runs. */
  readonly id: string;
  /** Only a player's level owns progress and may write records. */
  readonly session?: object;
  readonly settings: MiniGameSettings;
  readonly palette: Palette;
  /** Already solved before opening: the game can be played again, winning changes nothing. */
  readonly solved: boolean;
  /** Called once when won: gives the screen's answer to the world; true when accepted. */
  win(): boolean;
  /** The line at the bottom left of the window (moves, score, lives…). */
  status(text: string): void;
  /** MJ-6: shows (or hides) « Plus facile » in the window; a click calls `easier`. */
  easier?(easier: (() => void) | undefined): void;
}

export interface MiniGame {
  readonly element: HTMLElement;
  focus(): void;
  /** The « Recommencer » button. */
  restart(): void;
  dispose(): void;
}

export type MountMiniGame = (context: MiniGameContext) => MiniGame;

/** A canvas of a fixed drawing size that the stage scales to fit (CSS object-fit: contain). */
export function stageCanvas(width: number, height: number, game: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.tabIndex = 0;
  canvas.className = 'mini-game-canvas';
  canvas.dataset.miniGame = game;
  canvas.setAttribute('role', 'img');
  return canvas;
}

/** The pointer in the canvas's own units, the letterbox of object-fit: contain taken away. */
export function canvasPoint(canvas: HTMLCanvasElement, event: { clientX: number; clientY: number }) {
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / canvas.width, box.height / canvas.height) || 1;
  const left = box.left + (box.width - canvas.width * scale) / 2, top = box.top + (box.height - canvas.height * scale) / 2;
  return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale };
}

/** `hex` mixed with `other` (0 … 1 of `other`). */
export function mix(hex: string, other: string, amount: number) {
  const a = Number.parseInt(hex.slice(1), 16), b = Number.parseInt(other.slice(1), 16);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount);
  return `#${((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')}`;
}

/** The colours of a game from the window the author chose. */
export function paletteOf(window: MiniGameSettings['window'], generation?: MiniGameSettings['generation']): Palette {
  const { background, accent } = windowOf(window);
  const ink = inkOn(background);
  return { generation, background, accent, ink, dim: mix(background, ink, 0.14), good: '#6fdc8c', bad: '#e5604f' };
}

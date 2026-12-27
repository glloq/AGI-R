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

/** JEUX-4 (docs/188): what the window shows over the board while the game is not being played. */
export interface MiniCard {
  readonly kind: 'ready' | 'pause' | 'won' | 'lost';
  /** « Facile », « 4 × 4 ». */
  readonly level: string;
  /** The result, once won or lost. */
  readonly text?: string;
  readonly record?: string;
  /** « Jouer », « Reprendre » or « Rejouer »; absent: a solved grid is not played again. */
  readonly go?: () => void;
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
  /** JEUX-4: the card over the board, none while playing. Absent (the Lab's sheet): the game draws its own. */
  card?(card: MiniCard | undefined): void;
}

export interface MiniGame {
  readonly element: HTMLElement;
  focus(): void;
  /** The « Recommencer » button. */
  restart(): void;
  /** JEUX-4: the window's « Pause et aide » button. */
  pause?(): void;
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

/** Pixels per drawing unit of the boards drawn finer than their drawing size (JEUX-4). */
const density = new WeakMap<HTMLCanvasElement, number>();

/**
 * JEUX-4: draws the board with two pixels per unit when it is shown larger than its drawing size, so
 * that lines and texts stay sharp. Whole numbers only: the cells of a board keep clean edges.
 * Returns what stops watching.
 */
export function sharpen(canvas: HTMLCanvasElement, redraw: () => void) {
  if (typeof ResizeObserver === 'undefined') return () => undefined;
  const width = canvas.width, height = canvas.height;
  const observer = new ResizeObserver(() => {
    const shown = Math.min(canvas.clientWidth / width, canvas.clientHeight / height) * (window.devicePixelRatio || 1);
    if (!shown) return;
    const wanted = shown > 1.15 ? 2 : 1;
    if (wanted === (density.get(canvas) ?? 1)) return;
    density.set(canvas, wanted);
    canvas.width = width * wanted;
    canvas.height = height * wanted;
    canvas.getContext('2d')?.scale(wanted, wanted);
    redraw();
  });
  observer.observe(canvas);
  return () => observer.disconnect();
}

/** The pointer in the canvas's own units, the letterbox of object-fit: contain taken away. */
export function canvasPoint(canvas: HTMLCanvasElement, event: { clientX: number; clientY: number }) {
  const box = canvas.getBoundingClientRect();
  const pixels = density.get(canvas) ?? 1, width = canvas.width / pixels, height = canvas.height / pixels;
  const scale = Math.min(box.width / width, box.height / height) || 1;
  const left = box.left + (box.width - width * scale) / 2, top = box.top + (box.height - height * scale) / 2;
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

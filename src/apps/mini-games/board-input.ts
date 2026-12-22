import type { ArcadeInput } from './arcade';

// Six columns and five rows of 64 px, centred on the 480 × 360 stage.
export function boardInput(cursor: number, { pressed, taps }: ArcadeInput) {
  const tap = taps[0];
  if (tap) {
    const col = Math.floor((tap.x - 48) / 64), row = Math.floor((tap.y - 20) / 64);
    if (col < 0 || col >= 6 || row < 0 || row >= 5) return;
    return { cell: row * 6 + col, act: true };
  }
  if (pressed.has('enter') || pressed.has(' ')) return { cell: cursor, act: true };
  const x = Number(pressed.has('arrowright')) - Number(pressed.has('arrowleft'));
  const y = Number(pressed.has('arrowdown')) - Number(pressed.has('arrowup'));
  if (!x && !y) return;
  return { cell: (cursor % 6 + x + 6) % 6 + 6 * ((Math.floor(cursor / 6) + y + 5) % 5), act: false };
}

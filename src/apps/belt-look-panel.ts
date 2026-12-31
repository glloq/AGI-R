import './belt-look.css';
import { BELT_TINTS, type BeltDesign, type BeltStyle } from '../content/conveyor-look';
import { BELT_LOOKS } from '../content/conveyor-look-names';
import { BELT_PIXELS, beltPixels } from '../rendering/animation/belt-patterns';
import { choiceFold } from './choice-fold';
import { el } from './dom';

/** A strip of the design, drawn from the pixels the belt itself wears. */
function sample(design: BeltDesign, tint: string | undefined) {
  const canvas = el('canvas', { width: BELT_PIXELS * 1.5, height: BELT_PIXELS * 0.75 });
  canvas.className = 'belt-look-sample';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const tile = el('canvas', { width: BELT_PIXELS, height: BELT_PIXELS });
  const image = new ImageData(BELT_PIXELS, BELT_PIXELS);
  image.data.set(beltPixels(design, tint));
  tile.getContext('2d')!.putImageData(image, 0, 0);
  const side = canvas.height;
  if (design === 'rollers') {
    // Side by side, each shaded round like the cylinder it is.
    const width = side / 3;
    for (let x = 0; x < canvas.width; x += width) {
      context.drawImage(tile, 0, 0, BELT_PIXELS, BELT_PIXELS, x, 0, width, side);
      const round = context.createLinearGradient(x, 0, x + width, 0);
      for (const [at, dark] of [[0, 0.85], [0.35, 0.05], [0.6, 0.1], [1, 0.9]] as const) round.addColorStop(at, `rgba(12,16,20,${dark})`);
      context.fillStyle = round;
      context.fillRect(x, 0, width, side);
    }
  } else for (let x = 0; x < canvas.width; x += side) context.drawImage(tile, x, 0, side, side);
  return canvas;
}

/**
 * « Aspect de la bande » (lot TAPIS-2): the designs in pictures, then the colour of the marks and
 * the way back to the design's own. The same row for a conveyor, a drawn line and a floor belt.
 */
export function beltLookRow(now: BeltStyle, change: (style: BeltStyle) => void): HTMLElement {
  const design = now.look ?? 'chevron';
  const row = el('div', { className: 'platform-choices belt-looks', role: 'group' });
  row.setAttribute('aria-label', 'Aspect de la bande');
  for (const [value, label, help] of BELT_LOOKS) {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, sample(value, now.tint), el('span', {}, label));
    b.dataset.beltLook = value;
    b.setAttribute('aria-pressed', String(value === design));
    b.onclick = () => change({ look: value === 'chevron' ? undefined : value, tint: now.tint });
    row.append(b);
  }
  const tint = el('input', { type: 'color', value: now.tint ?? BELT_TINTS[design] });
  tint.setAttribute('aria-label', 'Couleur des motifs');
  tint.dataset.beltTint = '';
  tint.onchange = () => change({ look: now.look, tint: tint.value });
  const line = el('div', { className: 'belt-tint' }, el('label', {}, 'Couleur des motifs ', tint));
  if (now.tint) {
    const reset = el('button', { type: 'button' }, 'D’origine');
    reset.title = 'Revenir à la couleur propre à cet aspect';
    reset.dataset.beltTintReset = '';
    reset.onclick = () => change({ look: now.look, tint: undefined });
    line.append(reset);
  }
  return choiceFold('belt-look', 'Aspect de la bande', BELT_LOOKS.find(([value]) => value === design)![1], row, line);
}

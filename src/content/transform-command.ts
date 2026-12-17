/**
 * Typed transforms of the selection, as in Blender (lot CONSTRUIRE-1, greg's notes 7 and 8, q. 841):
 * G (move), R (turn), S (stretch), then an axis and a value — « g x 10 », « s y 2 », « r 20 »,
 * « rz20 ». Pure: the editor shows the command as it is typed and applies it on Entrée.
 * - G: centimetres along the axis (no axis: refused, it would be a guess).
 * - R: degrees about the axis (no axis: the vertical, Y).
 * - S: a factor of the size along the axis (no axis: all three).
 */

export type TransformOp = 'move' | 'turn' | 'scale';
export interface TransformCommand { readonly op: TransformOp; readonly axis?: 0 | 1 | 2; readonly value: number }

const OPS: Record<string, TransformOp> = { g: 'move', r: 'turn', s: 'scale' };
export const OP_WORDS: Record<TransformOp, string> = { move: 'Déplacer', turn: 'Tourner', scale: 'Étirer' };
const AXES = 'xyz';

/** The command typed so far (« g x 1 »), or a reason it cannot be read yet. */
export function parseTransform(text: string): { command?: TransformCommand; problem?: string } {
  const compact = text.toLowerCase().replace(/\s+/g, '').replace(',', '.');
  const match = /^([grs])([xyz])?(-?\d*\.?\d*)$/.exec(compact);
  if (!match) return { problem: 'Tapez une lettre d’axe (x, y, z) puis une valeur, par exemple « g x 10 ».' };
  const op = OPS[match[1]!]!;
  const axis = match[2] ? AXES.indexOf(match[2]) as 0 | 1 | 2 : undefined;
  const value = Number(match[3]);
  if (!match[3] || match[3] === '-' || match[3] === '.' || !Number.isFinite(value)) return { problem: 'Tapez la valeur.' };
  if (op === 'move' && axis === undefined) return { problem: 'Déplacer : choisissez l’axe (x, y ou z) avant la valeur.' };
  if (op === 'scale' && value <= 0) return { problem: 'Étirer : un facteur plus grand que 0 (2 double, 0.5 divise par deux).' };
  return { command: { op, ...(axis !== undefined ? { axis } : {}), value } };
}

/** The command in words, for the message under the view. */
export function describeTransform(command: TransformCommand): string {
  const axis = command.axis === undefined ? '' : ` sur ${'XYZ'[command.axis]}`;
  const value = String(command.value).replace('.', ',');
  if (command.op === 'move') return `Déplacer de ${value} cm${axis}`;
  if (command.op === 'turn') return `Tourner de ${value}°${command.axis === undefined ? ' autour de Y' : ` autour de ${'XYZ'[command.axis]}`}`;
  return `Étirer ×${value}${axis || ' (les trois axes)'}`;
}

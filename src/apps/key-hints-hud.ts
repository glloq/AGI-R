import { keyCap } from '../core/keyboard';
import type { RobotModeId } from '../content/robot-modes';

/**
 * Keyboard hints of the robot view (docs/69, redrawn as a keyboard in HJ-3, greg 2026-12-11): the
 * PC keys in the two lower corners, each cap at its place on the keyboard (1 2 3 above A Z E,
 * Q S D under them; the letters of the player's own keyboard are drawn there), its use written under it. Left: modes, view, driving, photo; right: lamp,
 * gripper, head, projector. Only what the level allows now is drawn: no lamp in the
 * level, no lamp key. Shown in the robot view only, and only when the player keeps « Touches à
 * l'écran » on (`body[data-key-hints]`). Written only when the list changes, never per frame; the
 * hints let the pointer through to the view. Loaded on demand, at the first robot view.
 */
export interface KeyHint {
  /** The command's AZERTY letter; `keyCap` gives the one drawn. */
  readonly key: string;
  readonly label: string;
  /** Keyboard row (0: digits, 1: A Z E…, 2: Q S D…, 3: W X C…) and column, in key widths (staggered as on a keyboard). */
  readonly row: number;
  readonly col: number;
}

export interface KeyHintSource {
  /** The robot modes the level allows (1, 2, 3 when there are several). */
  readonly modes: readonly RobotModeId[];
  /** The neck can rise and lower (H / B), the head can turn (V / N). */
  readonly neck: boolean;
  readonly turn: boolean;
  /** The head can lean (the dial's buttons only, answer 340). */
  readonly lean: boolean;
  readonly can: (capability: 'camera' | 'zoom' | 'projector' | 'lamp' | 'gripper' | 'boost' | 'laser') => boolean;
  /** The arms are out (R, RIG-12); something is in the gripper. */
  readonly arms?: boolean;
  readonly holding?: boolean;
  /** R-01 jumps from this view (Space): folded up only. */
  readonly jump?: boolean;
  /** A photo to project (P). */
  readonly photo: boolean;
  /** The level uses ZIA: C opens her phone (lot Z-6). */
  readonly zia?: boolean;
}

/** Column of a key on an AZERTY keyboard, in key widths from A (each row shifted as on the keyboard). */
const ROWS = ['1234567890', 'AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
const SHIFT = [-0.5, 0, 0.25, 0.75];
const cap = (key: string, label: string): KeyHint => {
  const row = ROWS.findIndex(keys => keys.includes(key));
  return { key, label, row, col: ROWS[row]!.indexOf(key) + SHIFT[row]! };
};
const MODE_LABELS: Readonly<Record<RobotModeId, string>> = { compact: 'Compact', tall: 'Tank', humanoid: 'Humanoïde' };
const MODE_ORDER: readonly RobotModeId[] = ['compact', 'tall', 'humanoid'];

/** The caps of each corner, and the notes under them, from what the level and the robot allow now. */
export function keyHints(source: KeyHintSource): { left: KeyHint[]; right: KeyHint[]; notes: string[] } {
  const left: KeyHint[] = [];
  if (source.modes.length > 1) for (const [index, mode] of MODE_ORDER.entries()) if (source.modes.includes(mode)) left.push(cap(String(index + 1), MODE_LABELS[mode]));
  left.push(cap('A', 'Vue'), cap('Z', 'Avancer'));
  // In the robot view E takes the photo (the controls are reached from the view outside).
  if (source.can('camera')) left.push(cap('E', 'Photo'));
  left.push(cap('Q', 'Gauche'), cap('S', 'Reculer'), cap('D', 'Droite'));
  if (source.can('laser')) left.push(cap('X', 'Laser'));
  const right: KeyHint[] = [];
  // R brings the arms out or in (RIG-12); while a thing is held, R and T turn it.
  if (source.can('gripper')) {
    if (source.holding) right.push(cap('R', '↺ objet'), cap('T', '↻ objet'));
    else right.push(cap('R', source.arms ? 'Ranger' : 'Bras'));
    if (source.arms || source.holding) right.push(cap('G', source.holding ? 'Poser, maintenu : lancer' : 'Saisir'));
  }
  if (source.can('lamp')) right.push(cap('F', 'Lampe'));
  if (source.neck) right.push(cap('H', 'Tête ↑'), cap('B', 'Tête ↓'));
  if (source.turn) right.push(cap('V', 'Tête ←'), cap('N', 'Tête →'));
  // P and M are far on the right of the keyboard: written as notes, the block stays narrow.
  const notes: string[] = [];
  if (source.jump) notes.push('Espace : sauter');
  if (source.can('projector') && source.photo) notes.push(`${keyCap('P')} : projeter`);
  if (source.zia) notes.push(`${keyCap('C')} : téléphone`);
  if (source.can('lamp')) notes.push(`${keyCap('F')} maintenu : boost 8 m`);
  if (source.can('laser')) notes.push(`${keyCap('X')} maintenu : viser, lâché : tirer (ou clic)`);
  if (source.can('boost')) notes.push('Maj maintenue : boost moteur');
  if (source.can('zoom')) notes.push('+ − ou molette : zoom (curseur à droite)');
  return { left, right, notes };
}

export function mountKeyHints(host: HTMLElement) {
  const corner = (side: 'left' | 'right', label: string) => {
    const block = Object.assign(document.createElement('div'), { className: `key-hints key-hints-${side}`, hidden: true });
    block.dataset.keyCorner = side;
    block.setAttribute('role', 'list');
    block.setAttribute('aria-label', label);
    host.append(block);
    return block;
  };
  const blocks = { left: corner('left', 'Touches : forme, vue et conduite'), right: corner('right', 'Touches : actions et tête') };
  const write = (block: HTMLElement, hints: readonly KeyHint[], notes: readonly string[] = []) => {
    // Columns from the leftmost cap of the block; rows only those used.
    const start = Math.min(...hints.map(hint => hint.col));
    const rows = [...new Set(hints.map(hint => hint.row))].sort();
    const width = Math.max(...hints.map(hint => hint.col)) - start + 1;
    const board = Object.assign(document.createElement('div'), { className: 'key-board' });
    board.style.setProperty('--cols', String(width));
    board.style.setProperty('--rows', String(rows.length));
    board.append(...hints.map(hint => {
      const item = Object.assign(document.createElement('span'), { className: 'key-cap' });
      item.setAttribute('role', 'listitem');
      item.dataset.key = hint.key;
      item.style.setProperty('--x', String(hint.col - start));
      item.style.setProperty('--y', String(rows.indexOf(hint.row)));
      item.append(Object.assign(document.createElement('kbd'), { textContent: keyCap(hint.key) }), Object.assign(document.createElement('small'), { textContent: hint.label }));
      return item;
    }));
    block.replaceChildren(board, ...notes.map(note => Object.assign(document.createElement('p'), { textContent: note })));
  };
  return {
    /** Called by the session only when what the corners list changed (it keeps a key of it). */
    update(firstPerson: boolean, source: KeyHintSource) {
      const hints = keyHints(source);
      blocks.left.hidden = !firstPerson;
      blocks.right.hidden = !firstPerson || hints.right.length + hints.notes.length === 0;
      if (!firstPerson) return;
      write(blocks.left, hints.left);
      if (hints.right.length) write(blocks.right, hints.right, hints.notes);
      else blocks.right.replaceChildren(...hints.notes.map(note => Object.assign(document.createElement('p'), { textContent: note })));
    },
    dispose() {
      blocks.left.remove();
      blocks.right.remove();
    },
  };
}

/**
 * Keyboard hints of the robot view (docs/69): the PC keys in the two lower corners, where the
 * left and right thumbs will hold the touch controls on a phone (left: drive and view; right:
 * actions). Only the keys the level allows are listed. Shown in the robot view only, and only when
 * the player keeps « Touches à l'écran » on in « Réglages » (`body[data-key-hints]`). Written only
 * when the list changes, never per frame; the hints let the pointer through to the view. Loaded
 * on demand, at the first robot view (the game's initial weight has a ceiling: docs/61).
 */
export interface KeyHint {
  readonly keys: readonly string[];
  readonly label: string;
}

export interface KeyHintSource {
  /** More than one robot mode in the level (M). */
  readonly modes: boolean;
  /** The neck can rise and lower (1 / 2), the head can turn (3 / 4). */
  readonly neck: boolean;
  readonly turn: boolean;
  /** The head can lean (C / V). */
  readonly lean: boolean;
  readonly can: (capability: 'camera' | 'zoom' | 'projector' | 'lamp' | 'gripper' | 'notebook') => boolean;
  /** A photo to project (P). */
  readonly photo: boolean;
}

/** The hints of each corner, from what the level and the robot allow now. */
export function keyHints(source: KeyHintSource): { left: KeyHint[]; right: KeyHint[] } {
  const left: KeyHint[] = [{ keys: ['Z', 'Q', 'S', 'D'], label: 'Rouler' }, { keys: ['A'], label: 'Vue extérieure' }];
  if (source.modes) left.push({ keys: ['M'], label: 'Mode du robot · clic molette : compact' });
  if (source.neck) left.push({ keys: ['1', '2'], label: 'Monter, baisser la tête' });
  if (source.turn) left.push({ keys: ['3', '4'], label: 'Tourner la tête' });
  if (source.lean) left.push({ keys: ['C', 'V'], label: 'Pencher la tête' });
  // In the robot view E takes the photo (the controls are reached from the view outside).
  const right: KeyHint[] = source.can('camera') ? [{ keys: ['E'], label: 'Photo' }] : [];
  if (source.can('gripper')) right.push({ keys: ['G'], label: 'Saisir' }, { keys: ['R', 'T'], label: 'Tourner l’objet' });
  if (source.can('lamp')) right.push({ keys: ['F'], label: 'Lampe' }, { keys: ['L'], label: 'Puissance de la lampe' });
  if (source.can('zoom')) right.push({ keys: ['+', '−'], label: 'Zoom · molette' });
  if (source.can('projector') && source.photo) right.push({ keys: ['P'], label: 'Projecteur' });
  if (source.can('notebook')) right.push({ keys: ['N'], label: 'Carnet' });
  return { left, right };
}

export function mountKeyHints(host: HTMLElement) {
  const corner = (side: 'left' | 'right', label: string) => {
    const list = Object.assign(document.createElement('ul'), { className: `key-hints key-hints-${side}`, hidden: true });
    list.dataset.keyCorner = side;
    list.setAttribute('aria-label', label);
    host.append(list);
    return list;
  };
  const lists = { left: corner('left', 'Touches : se déplacer et regarder'), right: corner('right', 'Touches : actions') };
  const write = (list: HTMLElement, hints: readonly KeyHint[]) => {
    list.replaceChildren(...hints.map(hint => {
      const item = document.createElement('li');
      for (const key of hint.keys) item.append(Object.assign(document.createElement('kbd'), { textContent: key }));
      item.append(Object.assign(document.createElement('span'), { textContent: hint.label }));
      return item;
    }));
  };
  return {
    /** Called by the session only when what the corners list changed (it keeps a key of it). */
    update(firstPerson: boolean, source: KeyHintSource) {
      const hints = keyHints(source);
      lists.left.hidden = !firstPerson;
      lists.right.hidden = !firstPerson || hints.right.length === 0;
      if (!firstPerson) return;
      write(lists.left, hints.left);
      write(lists.right, hints.right);
    },
    dispose() {
      lists.left.remove();
      lists.right.remove();
    },
  };
}

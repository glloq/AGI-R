import type { Entity, Room } from '../content/room';
import { el } from './dom';
import type { mountSandboxEditor } from './sandbox-editor';

type Editor = ReturnType<typeof mountSandboxEditor>;

/**
 * What the sheets of the inspector that change the whole selection share (« Physique et
 * collisions », « Porter, traîner, pousser »): the objects chosen, one change applied to all of
 * them, and the fields that show mixed values. `refused`: nothing changed, the sheet is drawn again.
 */
export function selectionFields(editor: Editor, refused: () => void) {
  /** The selected entities, the active one first. */
  const selection = (): Entity[] => {
    const room = editor.document;
    if (!room) return [];
    return editor.selectedIds.flatMap(id => room.entities.find(entity => entity.id === id) ?? []);
  };

  /**
   * Applies `change` to every selected entity it suits (`undefined`: left as it is), as one change
   * of the room, `then` finishing it. Reports how many were left out (locked or of another kind).
   */
  function apply(change: (entity: Entity, room: Room) => Entity | undefined, what: string, then: (room: Room, changed: readonly string[]) => Room = room => room) {
    const room = editor.document;
    if (!room) return;
    const ids = new Set(editor.selectedIds);
    const changed: string[] = [];
    let skipped = 0;
    let failure = '';
    const entities = room.entities.map(entity => {
      if (!ids.has(entity.id)) return entity;
      try {
        const next = change(entity, room);
        if (!next || next === entity) {
          skipped++;
          return entity;
        }
        changed.push(entity.id);
        return next;
      } catch (error) {
        skipped++;
        failure = error instanceof Error ? error.message : String(error);
        return entity;
      }
    });
    if (!changed.length) {
      editor.report(failure || `${what} : aucun objet de la sélection ne l’accepte.`);
      refused();
      return;
    }
    if (editor.commit(then({ ...room, entities }, changed)) && (skipped || failure)) {
      editor.report(`${what} : ${changed.length} objet(s) modifié(s), ${skipped} laissé(s) tel(s) quel(s)${failure ? ` (${failure})` : ''}.`);
    }
  }

  const select = (label: string, options: readonly [string, string][], value: string, change: (value: string) => void, mixed = false) => {
    const control = el('select', {});
    if (mixed) control.add(new Option('— valeurs mixtes —', ''));
    for (const [id, text] of options) control.add(new Option(text, id));
    control.value = mixed ? '' : value;
    control.onchange = () => { if (control.value) change(control.value); };
    return el('label', {}, label, control);
  };

  /** A checkbox over the selection: ticked when all are, mixed when some are. */
  const check = (label: string, title: string, entities: readonly Entity[], read: (entity: Entity) => boolean, change: (on: boolean) => void, key: string) => {
    const box = el('input', { type: 'checkbox' });
    const values = entities.map(read);
    box.checked = values.every(Boolean);
    box.indeterminate = !box.checked && values.some(Boolean);
    box.dataset.meshSetting = key;
    box.onchange = () => change(box.checked);
    return el('label', { className: 'inline', title }, box, ` ${label}`);
  };

  return { selection, apply, select, check };
}

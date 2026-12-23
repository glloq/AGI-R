import type { Room } from '../content/room';

interface TitledEditor {
  readonly document: Room | undefined;
  readonly documentSession: number;
  commit(candidate: unknown): boolean;
  onChange(listener: () => void): () => void;
}

/**
 * LIENS-39 (docs/140): the level's name, in the Lab's bar, is changed where it is read: a click on
 * it while editing. It also follows « Titre du niveau » of the settings, and « Annuler ».
 */
export function mountLevelTitle(title: HTMLElement, editor: TitledEditor): () => void {
  const field = document.createElement('input');
  field.maxLength = 80;
  field.hidden = true;
  field.dataset.levelTitle = '';
  field.setAttribute('aria-label', 'Titre du niveau');
  title.after(field);
  let known: { session: number; title: string } | undefined;
  const follow = () => {
    const room = editor.document;
    title.classList.toggle('can-rename', room !== undefined);
    title.title = room ? 'Renommer le niveau : cliquez ici' : '';
    if (!room) return;
    if (known && known.session === editor.documentSession && known.title !== room.title) title.textContent = room.title;
    known = { session: editor.documentSession, title: room.title };
  };
  const close = (keep: boolean) => {
    if (field.hidden) return;
    field.hidden = true;
    title.hidden = false;
    const value = field.value.trim();
    const room = editor.document;
    if (keep && room && value && value !== room.title) editor.commit({ ...room, title: value });
  };
  title.addEventListener('click', () => {
    const room = editor.document;
    if (!room) return;
    field.value = room.title;
    title.hidden = true;
    field.hidden = false;
    field.focus();
    field.select();
  });
  field.addEventListener('blur', () => close(true));
  field.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter') close(true);
    else if (event.key === 'Escape') close(false);
  });
  const stop = editor.onChange(follow);
  follow();
  return () => { stop(); field.remove(); };
}

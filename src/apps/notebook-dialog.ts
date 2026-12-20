import type { Note, Notebook } from '../runtime/notebook';

const KIND_LABELS: Record<Note['kind'], string> = { question: 'Question', hint: 'Indice', answer: 'Validé', disk: 'Disquette', photo: 'Photo', reading: 'Lecture', heard: 'Annonce' };

/**
 * The robot's notebook (M, HJ-3): notes grouped by room, newest room first. A modal dialog: the game
 * waits while it is open, and Escape or N closes it and gives the keyboard back to the view.
 */
export function mountNotebookDialog(host: HTMLElement, canvas: HTMLCanvasElement, notebook: Notebook, roomTitle: (id: string) => string,
  /** Opened or closed, whichever way (capability HUD). */
  onToggle?: (open: boolean) => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'notebook';
  dialog.setAttribute('aria-label', 'Carnet du robot');
  dialog.innerHTML = `
    <h2>Carnet du robot</h2>
    <p class="hint" data-notebook-empty>Rien de noté pour l’instant. Le carnet garde les questions des terminaux, les indices dépliés, les disquettes lues et le texte des indices photographiés (vue robot, E).</p>
    <div data-notebook-list></div>
    <form method="dialog"><button data-close>Fermer</button></form>`;
  const list = dialog.querySelector<HTMLElement>('[data-notebook-list]')!;
  const empty = dialog.querySelector<HTMLElement>('[data-notebook-empty]')!;

  function render() {
    const rooms = new Map<string, Note[]>();
    for (const note of notebook.entries) rooms.set(note.room, [...rooms.get(note.room) ?? [], note]);
    empty.hidden = rooms.size > 0;
    list.replaceChildren(...[...rooms].reverse().map(([room, notes]) => {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = roomTitle(room);
      const items = document.createElement('ul');
      for (const note of [...notes].reverse()) {
        const item = document.createElement('li');
        item.dataset.noteKind = note.kind;
        const title = document.createElement('strong');
        title.textContent = `${KIND_LABELS[note.kind]} · ${note.title}`;
        const text = document.createElement('p');
        text.textContent = note.text;
        item.append(title, text);
        items.append(item);
      }
      section.append(heading, items);
      return section;
    }));
  }

  const stop = notebook.onChange(() => { if (dialog.open) render(); });
  dialog.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'm') dialog.close();
  });
  dialog.addEventListener('close', () => { onToggle?.(false); if (canvas.isConnected) canvas.focus(); });
  host.append(dialog);
  return {
    get open() { return dialog.open; },
    toggle() {
      if (dialog.open) dialog.close();
      else {
        render();
        dialog.showModal();
        onToggle?.(true);
      }
    },
    dispose() {
      stop();
      dialog.remove();
    },
  };
}

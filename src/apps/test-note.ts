/**
 * A note written while testing (docs/234, greg 2026-12-29): J, or « Noter » in the header. The test
 * waits, the author writes what they just saw, and plays on; the note stays where R-01 stands and is
 * found again in Construire. Loaded at the first note.
 */
import './note-tool.css';
import { newNoteId, NOTE_LIMITS, noteDate, notePlace, type AuthorNote } from '../content/author-notes';
import { keepAuthorName, readAuthorName } from './author-name';
import type { startSession } from './session';

export interface TestNoteHost {
  /** The test running; undefined outside a test. */
  session(): ReturnType<typeof startSession> | undefined;
  /** Puts the note in the level being tested. */
  keep(note: AuthorNote): void;
}

export function mountTestNote(stage: HTMLElement, host: TestNoteHost) {
  const card = document.createElement('form');
  card.className = 'test-note';
  card.dataset.testNote = '';
  card.hidden = true;
  card.innerHTML = `
    <label>Note d’auteur, ici <textarea data-test-note-text maxlength="${NOTE_LIMITS.text}" rows="3" placeholder="À finir, à changer, une question…"></textarea></label>
    <label data-test-note-sign>Signer <input data-test-note-author maxlength="${NOTE_LIMITS.author}" placeholder="votre nom, facultatif" title="Écrit sur vos prochaines notes ; retenu par ce navigateur"></label>
    <div class="room-free"><button type="submit" class="primary" data-test-note-keep title="Entrée ; Maj+Entrée va à la ligne">Garder</button><button type="button" data-test-note-drop title="Échap">Annuler</button></div>`;
  stage.append(card);
  const text = card.querySelector<HTMLTextAreaElement>('[data-test-note-text]')!;
  const author = card.querySelector<HTMLInputElement>('[data-test-note-author]')!;
  let on: ReturnType<typeof startSession> | undefined;
  /** The test the note stopped, to be played on; undefined when it was already stopped. */
  let stopped: ReturnType<typeof startSession> | undefined;

  function close() {
    if (card.hidden) return;
    card.hidden = true;
    if (stopped && stopped === host.session()) stopped.setPaused(false);
    stopped = undefined;
    stage.querySelector('canvas')?.focus({ preventScroll: true });
  }
  function keep() {
    const words = text.value.trim();
    const session = host.session();
    if (words && session) {
      const name = author.value.trim();
      if (name !== readAuthorName()) keepAuthorName(name);
      const [x, y, z] = session.world.player;
      host.keep({ id: newNoteId(), text: words, at: notePlace([x, y + 0.3, z]), ...(name ? { author: name } : {}), date: noteDate() });
    }
    close();
  }
  // « Éditer » with words in the card: they are kept first.
  const leaving = (event: Event) => { if (!card.hidden && (event.target as Element).closest('[data-edit-mode]')) keep(); };
  const shell = stage.closest('[data-studio]');
  shell?.addEventListener('click', leaving, { capture: true });
  card.onsubmit = event => {
    event.preventDefault();
    keep();
  };
  card.querySelector<HTMLButtonElement>('[data-test-note-drop]')!.onclick = close;
  card.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Escape') close();
    else if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.target === text) keep();
    else return;
    event.preventDefault();
  };

  return {
    open() {
      const session = host.session();
      if (!session) return;
      if (!card.hidden && on === session) return text.focus();
      on = session;
      stopped = session.paused ? undefined : session;
      session.setPaused(true);
      text.value = '';
      author.value = readAuthorName();
      card.querySelector<HTMLElement>('[data-test-note-sign]')!.hidden = author.value !== '';
      card.hidden = false;
      text.focus();
    },
    dispose() {
      shell?.removeEventListener('click', leaving, { capture: true });
      card.remove();
    },
  };
}

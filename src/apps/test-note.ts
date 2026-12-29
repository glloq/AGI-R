/**
 * A note written while testing (docs/234, greg 2026-12-29): J, or « Noter » in the header. The test
 * waits, the author writes what they just saw, and plays on; the note is on the spot of the decor the
 * mouse points at (greg, 2026-12-29) and is found again in Construire. Without a mouse over the view
 * (« Noter », a touch screen, the void) the next click says where. Loaded at the first note.
 */
import './note-tool.css';
import { carriesNote, newNoteId, NOTE_LIMITS, noteDate, notePlace, type AuthorNote } from '../content/author-notes';
import { unseenVolume } from '../content/unseen-volumes';
import { pickHit } from '../runtime/editor-pick';
import type { World } from '../runtime/world';
import { keepAuthorName, readAuthorName } from './author-name';
import type { startSession } from './session';

type Vec3 = readonly [number, number, number];
type Spot = Pick<AuthorNote, 'at' | 'on'>;

/**
 * What a ray of the view meets in the level as it plays: `seen` is that very place; `spot` is where
 * the note goes in the level edited, on the object as it stands before the test when it has moved since.
 */
export function pointedAt(world: Pick<World, 'room' | 'visible' | 'position'>, origin: Vec3, direction: Vec3): { readonly seen: Vec3; readonly spot: Spot } | undefined {
  const there = world.room.entities.filter(entity => world.visible(entity) && !unseenVolume(entity));
  const hit = pickHit({ entities: there.map(entity => ({ ...entity, position: [...world.position(entity)] as [number, number, number] })) }, origin, direction);
  if (!hit) return undefined;
  const start = there.find(entity => entity.id === hit.entity.id)!;
  if (!carriesNote(start)) return { seen: hit.point, spot: { at: notePlace(hit.point) } };
  return { seen: hit.point, spot: { at: notePlace(hit.point.map((value, axis) => value - hit.entity.position[axis]! + start.position[axis]!)), on: start.id } };
}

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
  // Where the note goes, over the view; the question when no mouse says it.
  const mark = document.createElement('div');
  mark.className = 'test-note-mark';
  mark.dataset.testNoteMark = '';
  const ask = document.createElement('p');
  ask.className = 'test-note-ask';
  ask.dataset.testNoteAsk = '';
  ask.setAttribute('role', 'status');
  mark.hidden = ask.hidden = true;
  stage.append(card, mark, ask);
  const text = card.querySelector<HTMLTextAreaElement>('[data-test-note-text]')!;
  const author = card.querySelector<HTMLInputElement>('[data-test-note-author]')!;
  let on: ReturnType<typeof startSession> | undefined;
  /** The test the note stopped, to be played on; undefined when it was already stopped. */
  let stopped: ReturnType<typeof startSession> | undefined;

  let aimed: NonNullable<ReturnType<typeof pointedAt>> | undefined;
  let frame = 0;

  /** The mark stays on its place when the view turns; the card leaves it in sight. */
  function follow() {
    const session = host.session();
    if (mark.hidden || !aimed || session !== on) return;
    const box = stage.getBoundingClientRect();
    const [x, y] = session!.edit.project(aimed.seen);
    mark.style.transform = `translate(${(x! - box.left).toFixed(1)}px, ${(y! - box.top).toFixed(1)}px)`;
    card.toggleAttribute('data-above', y! - box.top > box.height / 2);
    frame = requestAnimationFrame(follow);
  }
  function close() {
    if (card.hidden && ask.hidden) return;
    card.hidden = mark.hidden = ask.hidden = true;
    cancelAnimationFrame(frame);
    aimed = undefined;
    if (stopped && stopped === host.session()) stopped.setPaused(false);
    stopped = undefined;
    stage.querySelector('canvas')?.focus({ preventScroll: true });
  }
  function keep() {
    const words = text.value.trim();
    const session = host.session();
    if (words && session && aimed) {
      const name = author.value.trim();
      if (name !== readAuthorName()) keepAuthorName(name);
      host.keep({ id: newNoteId(), text: words, ...aimed.spot, ...(name ? { author: name } : {}), date: noteDate() });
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

  /** The place at this point of the page, and the card to write in; nothing there: asks for a click. */
  function aim(at: readonly [number, number] | undefined) {
    const session = host.session()!;
    const ray = at && session.edit.ray(...at) as { origin: Vec3; direction: Vec3 } | undefined;
    aimed = ray && pointedAt(session.world, ray.origin, ray.direction);
    if (!aimed) {
      ask.textContent = at ? 'Rien à cet endroit : cliquez un objet, un mur ou le sol. Échap : annuler.' : 'Cliquez l’endroit à noter dans la vue. Échap : annuler.';
      ask.hidden = false;
      return;
    }
    ask.hidden = true;
    text.value = '';
    author.value = readAuthorName();
    card.querySelector<HTMLElement>('[data-test-note-sign]')!.hidden = author.value !== '';
    card.hidden = mark.hidden = false;
    follow();
    // After the press: the view takes the focus with it.
    text.focus();
    setTimeout(() => { if (!card.hidden) text.focus(); });
  }
  const pressed = (event: PointerEvent) => {
    if (ask.hidden || event.button !== 0 || event.target !== stage.querySelector('canvas') || host.session() !== on) return;
    event.preventDefault();
    event.stopPropagation();
    aim([event.clientX, event.clientY]);
  };
  stage.addEventListener('pointerdown', pressed, { capture: true });
  const cancelled = (event: KeyboardEvent) => {
    if (ask.hidden || event.key !== 'Escape' || host.session() !== on) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  window.addEventListener('keydown', cancelled, { capture: true });

  return {
    /** `at`: the mouse over the view, on the page; without it the next click in the view says where. */
    open(at?: readonly [number, number]) {
      const session = host.session();
      if (!session) return;
      if (!card.hidden && on === session) return text.focus();
      if (ask.hidden || on !== session) {
        card.hidden = mark.hidden = ask.hidden = true;
        stopped = session.paused ? undefined : session;
        session.setPaused(true);
      }
      on = session;
      aim(at);
    },
    dispose() {
      shell?.removeEventListener('click', leaving, { capture: true });
      stage.removeEventListener('pointerdown', pressed, { capture: true });
      window.removeEventListener('keydown', cancelled, { capture: true });
      cancelAnimationFrame(frame);
      for (const part of [card, mark, ask]) part.remove();
    },
  };
}

/**
 * « Notes d'auteur », a tool of « Outils › Affichage et médias » (docs/234, greg 2026-12-29): what is
 * left to do, written on the spot. One click in the view puts a note on a wall, the floor or an
 * object (it then goes along with it); its text is written in the inspector. The notes not done yet
 * are pinned over the view of Construire. Never in play: the test shows none, the game file has none.
 */
import './note-tool.css';
import { newNoteId, NOTE_LIMITS, noteColour, noteDate, notePlace, noteSignature, notesOf, noteTitle, sortedNotes, withNote, withoutNote, type AuthorNote } from '../content/author-notes';
import type { Entity, Room } from '../content/room';
import { pickHit } from '../runtime/editor-pick';
import { keepAuthorName, readAuthorName } from './author-name';
import { setViewAids, viewAids } from './view-aids-pref';

type Vec3 = readonly [number, number, number];

export interface NoteHost {
  /** The level being edited; undefined while it is tested. */
  room(): Room | undefined;
  /** Records the room changed (one step of undo); false when refused (the editor says why). */
  commit(room: Room): boolean;
  refused?(text: string): void;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  /** Where a place of the level is on the page. */
  project(point: Vec3): readonly [number, number];
  /** What the view shows and a click can reach. */
  surfaces(): readonly Entity[];
  /** The note chosen, set in the inspector; nothing: the inspector is given back. */
  inspect?(settings: HTMLElement | undefined): void;
  /** Back from the plan to the 3D view, where a note is laid. */
  show3d?(): void;
  /** Turns the camera round a place. */
  look?(point: Vec3): void;
  /** False when that height is on a storey the view hides. */
  inSight?(y: number): boolean;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

/** What a note put on it goes along with: an object, not a wall, a floor or a large bare block. */
const carries = (entity: Entity) => !entity.structure && Boolean(entity.model || entity.importedModel || entity.mechanism || Math.max(...entity.size) < 2.4);

export function mountNoteTool(stage: HTMLElement, host: NoteHost) {
  let open = false;
  let author = readAuthorName();
  /** The next click in the view puts a new note, or moves the chosen one. */
  let placing: 'new' | 'move' | undefined;
  let chosen: string | undefined;
  /** A note put in the view and not written yet: it joins the level with its first words. */
  let draft: AuthorNote | undefined;

  const element = document.createElement('div');
  element.className = 'room-side note-side';
  element.dataset.noteSide = '';
  element.hidden = true;
  element.innerHTML = `
    <p class="route-equipment-help" title="La note reste dans le fichier du niveau, pour vous et les autres auteurs. Le test et le jeu exporté n’en montrent rien.">Pour les auteurs seulement : jamais dans le jeu.</p>
    <div class="room-free"><button type="button" data-note-new aria-pressed="false" title="Puis cliquez un objet, un mur ou le sol dans la vue. Posée sur un objet, la note le suit.">+ Poser une note</button></div>
    <label>Signer <input data-note-author maxlength="${NOTE_LIMITS.author}" placeholder="votre nom" title="Écrit sur vos prochaines notes ; retenu par ce navigateur"></label>
    <label class="inline"><input type="checkbox" data-note-show> Montrer les notes dans la vue</label>
    <p class="route-message" role="status" data-note-message data-kind="info" hidden></p>
    <section class="route-list"><h4 data-note-count></h4><ul data-note-list></ul></section>`;
  const q = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector)!;
  const newButton = q<HTMLButtonElement>('[data-note-new]');
  const authorField = q<HTMLInputElement>('[data-note-author]');
  const showField = q<HTMLInputElement>('[data-note-show]');
  const message = q<HTMLElement>('[data-note-message]');
  authorField.value = author;
  authorField.onchange = () => {
    author = authorField.value.trim();
    keepAuthorName(author);
    // The note being written is signed too.
    if (draft) {
      draft = signed(draft);
      renderCard();
    }
  };
  showField.onchange = () => {
    setViewAids({ notes: showField.checked });
    renderPins();
  };
  newButton.onclick = () => place(placing === 'new' ? undefined : 'new');

  // The note in the inspector.
  const card = document.createElement('div');
  card.className = 'note-card';
  card.dataset.noteCard = '';
  card.innerHTML = `
    <label>Note d’auteur <textarea data-note-text maxlength="${NOTE_LIMITS.text}" placeholder="À finir, à changer, une question…"></textarea></label>
    <p class="hint" data-note-signature></p>
    <label class="inline" title="La note quitte la vue et reste dans la liste de l’outil"><input type="checkbox" data-note-check> C’est fait</label>
    <p class="hint" data-note-on></p>
    <div class="room-free">
      <button type="button" data-note-move title="Puis cliquez sa nouvelle place dans la vue">Déplacer</button>
      <button type="button" data-note-remove title="Retire cette note (Ctrl+Z pour revenir)">Supprimer</button>
    </div>`;
  const text = card.querySelector<HTMLTextAreaElement>('[data-note-text]')!;
  const doneField = card.querySelector<HTMLInputElement>('[data-note-check]')!;
  text.onchange = () => write();
  text.onkeydown = event => {
    event.stopPropagation();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    text.blur();
  };
  // Échap from the box to tick or a button of the note: it is let go, as from the view.
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    if (placing === 'move') place(undefined);
    else choose(undefined);
  });
  doneField.onchange = () => {
    write();
    change(note => {
      const { done: _done, ...rest } = note;
      void _done;
      return doneField.checked ? { ...rest, done: true } : rest;
    });
  };
  const moveButton = card.querySelector<HTMLButtonElement>('[data-note-move]')!;
  moveButton.onclick = () => {
    write();
    host.show3d?.();
    place(placing === 'move' ? undefined : 'move');
  };
  card.querySelector<HTMLButtonElement>('[data-note-remove]')!.onclick = () => remove();

  const pins = document.createElement('div');
  pins.className = 'note-pins';
  pins.dataset.notePins = '';
  pins.hidden = true;
  stage.append(pins);
  // A pin is over the view, not in its way: only the left click is for the note. The right and middle
  // buttons and the wheel go to the view under it, so that a drag begun on a pin still moves the camera.
  const under = () => stage.querySelector<HTMLCanvasElement>('canvas[data-robot-model]');
  pins.addEventListener('pointerdown', event => {
    if (event.button === 0) return;
    event.preventDefault();
    under()?.dispatchEvent(new PointerEvent('pointerdown', event));
  });
  pins.addEventListener('mousedown', event => { if (event.button !== 0) event.preventDefault(); });
  pins.addEventListener('contextmenu', event => event.preventDefault());
  pins.addEventListener('wheel', event => {
    event.preventDefault();
    under()?.dispatchEvent(new WheelEvent('wheel', event));
  }, { passive: false });
  let anchors: { node: HTMLElement; at: Vec3; put?: string }[] = [];
  let frame: number | undefined;

  const signed = (note: AuthorNote): AuthorNote => {
    const { author: _author, ...rest } = note;
    void _author;
    return author ? { ...rest, author } : rest;
  };
  const current = () => (draft && draft.id === chosen ? draft : notesOf(host.room()).find(note => note.id === chosen));

  function change(next: (note: AuthorNote) => AuthorNote) {
    const room = host.room();
    const note = current();
    if (!room || !note) return;
    const changed = next(note);
    if (note === draft) {
      draft = changed;
      render();
    } else host.commit(withNote(room, changed));
  }

  /** Keeps the words typed; a new note joins the level with them. */
  function write() {
    const room = host.room();
    const note = current();
    const words = text.value.trim();
    if (!room || !note || words === note.text) return;
    if (!words) {
      // Emptied: the words come back, « Supprimer » is the way to take a note out.
      text.value = note.text;
      return;
    }
    if (note === draft) draft = undefined;
    if (!host.commit(withNote(room, { ...note, text: words }))) {
      if (notesOf(room).every(item => item.id !== note.id)) draft = note;
    }
  }

  function remove() {
    const room = host.room();
    const note = current();
    if (!room || !note) return;
    const written = note !== draft;
    choose(undefined);
    if (written) host.commit(withoutNote(room, note.id));
  }

  function choose(id: string | undefined, look = false) {
    if (id === chosen) {
      if (id && look) host.look?.(current()!.at);
      return;
    }
    if (chosen) write();
    if (draft && draft.id !== id) draft = undefined;
    const had = chosen !== undefined;
    chosen = id;
    if (placing === 'move' || id) {
      placing = undefined;
      message.hidden = true;
    }
    const note = current();
    if (!note) chosen = undefined;
    if (note) {
      renderCard(true);
      host.inspect?.(card);
      if (look) host.look?.(note.at);
    } else if (had) host.inspect?.(undefined);
    render();
  }

  function place(next: typeof placing) {
    placing = next;
    message.hidden = !placing;
    message.textContent = placing === 'move' ? 'Cliquez la nouvelle place de la note dans la vue.' : 'Cliquez dans la vue : un objet, un mur ou le sol. Échap : arrêter.';
    render();
  }

  function put(x: number, y: number) {
    const room = host.room();
    if (!room) return;
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const hit = pickHit({ entities: [...host.surfaces()] }, origin, direction);
    if (!hit) return host.refused?.('Cliquez un objet, un mur ou le sol.');
    const spot = { at: notePlace(hit.point), ...(carries(hit.entity) ? { on: hit.entity.id } : {}) };
    if (placing === 'move') {
      place(undefined);
      change(({ on: _on, ...note }) => { void _on; return { ...note, ...spot }; });
      return;
    }
    if (notesOf(room).length >= NOTE_LIMITS.notes) return host.refused?.(`Au plus ${NOTE_LIMITS.notes} notes dans un niveau : supprimez celles qui sont faites.`);
    place(undefined);
    choose(undefined);
    draft = signed({ id: newNoteId(), text: '', date: noteDate(), ...spot });
    choose(draft.id);
    // After the press: the view takes the focus with it.
    setTimeout(() => text.focus());
  }

  function renderCard(fresh = false) {
    const note = current();
    if (!note) return;
    moveButton.setAttribute('aria-pressed', String(placing === 'move'));
    moveButton.textContent = placing === 'move' ? 'Cliquez sa place' : 'Déplacer';
    if (fresh || document.activeElement !== text) text.value = note.text;
    doneField.checked = note.done === true;
    card.querySelector('[data-note-signature]')!.textContent = noteSignature(note);
    const object = note.on ? host.room()?.entities.find(entity => entity.id === note.on) : undefined;
    card.querySelector('[data-note-on]')!.textContent = object ? `Suit « ${object.label} ».` : 'Reste à cette place.';
  }

  function renderList() {
    if (!open) return;
    newButton.setAttribute('aria-pressed', String(placing === 'new'));
    showField.checked = viewAids().notes;
    const notes = sortedNotes(notesOf(host.room()));
    const left = notes.filter(note => !note.done).length;
    q('[data-note-count]').textContent = `Notes du niveau (${notes.length}${notes.length > left ? `, dont ${notes.length - left} faite${notes.length - left > 1 ? 's' : ''}` : ''})`;
    q('[data-note-list]').innerHTML = notes.map(note => `<li${note.done ? ' data-note-done' : ''}><button type="button" class="route-item" data-note-item="${escape(note.id)}" aria-pressed="${note.id === chosen}" style="--note: ${noteColour(note.author)}" title="${escape(note.text)}"><span class="route-item-name">${escape(noteTitle(note, 60))}<small>${escape(noteSignature(note))}</small></span></button></li>`).join('')
      || '<li class="route-empty">Aucune encore.</li>';
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-note-item]')) button.onclick = () => choose(button.dataset.noteItem, true);
  }

  /** The pins of the notes still to do, and of the chosen one. */
  function renderPins() {
    const all = host.room() ? [...notesOf(host.room()), ...(draft ? [draft] : [])] : [];
    const shown = viewAids().notes ? all.filter(note => !note.done || note.id === chosen) : all.filter(note => note.id === chosen);
    pins.hidden = !shown.length;
    anchors = shown.map(note => {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'note-pin';
      node.dataset.notePin = note.id;
      node.style.setProperty('--note', noteColour(note.author));
      node.setAttribute('aria-pressed', String(note.id === chosen));
      node.textContent = noteTitle(note) || 'Nouvelle note';
      node.title = [note.text, noteSignature(note)].filter(Boolean).join('\n');
      node.onclick = () => choose(note.id);
      return { node, at: note.at };
    });
    pins.replaceChildren(...anchors.map(anchor => anchor.node));
    if (!shown.length) {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
    } else if (frame === undefined) follow();
  }

  /** The pins follow the camera, whatever moves it: places only, nothing is drawn again in 3D. */
  function follow() {
    frame = requestAnimationFrame(follow);
    if (!pins.getClientRects().length) return;
    const box = stage.getBoundingClientRect();
    for (const anchor of anchors) {
      const [x, y] = host.project(anchor.at);
      const seen = Number.isFinite(x) && x > box.left && x < box.right && y > box.top && y < box.bottom && host.inSight?.(anchor.at[1]) !== false;
      const put = seen ? `translate(${(x - box.left).toFixed(1)}px, ${(y - box.top).toFixed(1)}px) translateY(-100%)` : '';
      if (put === anchor.put) continue;
      anchor.put = put;
      anchor.node.style.visibility = seen ? '' : 'hidden';
      anchor.node.style.transform = put;
    }
  }

  function render() {
    renderList();
    renderPins();
    renderCard();
  }

  // A press anywhere else keeps the words first: the view lets the note go before its field loses the focus.
  const keepWords = (event: PointerEvent) => {
    if (chosen && document.activeElement === text && !card.contains(event.target as Node)) write();
  };
  window.addEventListener('pointerdown', keepWords, { capture: true });

  return {
    element,
    get chosen() { return chosen; },
    choose,
    /** Something else was chosen: the note leaves the inspector. */
    unchoose() { choose(undefined); },
    setOpen(value: boolean) {
      if (open === value) return;
      open = value;
      element.hidden = !value;
      place(value ? 'new' : undefined);
    },
    roomChanged() {
      // Undone, or another level: the note may be gone.
      if (chosen && !current()) choose(undefined);
      else render();
    },
    pointerDown(event: PointerEvent): boolean {
      if (!placing || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey || event.shiftKey || event.ctrlKey) return false;
      put(event.clientX, event.clientY);
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (event.key === 'Escape' && placing) place(undefined);
      else if (event.key === 'Escape' && chosen) choose(undefined);
      else if (event.key === 'Delete' && chosen) remove();
      else return false;
      return true;
    },
    /** The editor closes (a test starts, another level): no note over the view. */
    hide() {
      draft = undefined;
      choose(undefined);
      open = false;
      element.hidden = true;
      placing = undefined;
      message.hidden = true;
      renderPins();
    },
  };
}

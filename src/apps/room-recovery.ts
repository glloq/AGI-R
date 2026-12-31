import { type Room } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { describeError } from '../content/validation-messages';
import { DraftKeeper } from './draft-keeper';
import { clearRoomDraft, listRoomDrafts, moveRoomDraft, storeRoomDraft, type KeptRoomDraft } from './studio-draft';

/** What the Lab gives the room recovery. */
export interface RoomRecoveryHost {
  /** The list of the « Charger » window where the rooms kept by the browser are offered (`[data-room-drafts]`). */
  readonly region: HTMLElement;
  /** The « Charger » button (folder) of the header: its badge counts the rooms kept. */
  readonly opener: HTMLElement;
  /** The file status of the header, where the outcome is said. */
  readonly status: Element;
  /** The room being edited, or undefined outside the editor. */
  document(): Room | undefined;
  /** Opens a room in the editor (as a room file does). */
  edit(room: Room): Promise<void>;
  /** Downloads a room as « Exporter le niveau » does (working file of the Lab, resources inside): the room written, with its sheet. */
  export(room: Room): Promise<Room>;
}

/**
 * Recovery drafts of the rooms edited in the Lab (docs/39 § 10.6): a room changed in the editor
 * (Construire, Animer, Orchestrer, Terminaux, Plan…) and not exported yet is written once the
 * changes pause, so a reload, a closed tab or a crash does not lose it. Nothing pops up over the
 * view: a badge on the « Charger » button counts them, and the « Charger » window lists them
 * (Ouvrir / Exporter / Supprimer). A room back to what it was when the editor first opened it, or
 * exported, has no draft.
 *
 * A draft found in the browser belongs to the author, not to the level that is open: a level opened
 * from its source again (« Pièce vide » is where the Lab opens) neither erases it nor writes over
 * it. The first change sets it aside, and « Charger » then lists both.
 */
export function mountRoomRecovery(lab: RoomRecoveryHost) {
  const { region, opener, status } = lab;
  const list = region.querySelector<HTMLElement>('[data-room-drafts-list]') ?? region;
  const badge = document.createElement('span');
  badge.className = 'studio-badge';
  badge.dataset.roomDraftsCount = '0';
  badge.hidden = true;
  badge.setAttribute('aria-hidden', 'true');
  opener.append(badge);
  const openerTitle = opener.title;
  /** Each room as the editor first had it since it was loaded (JSON): « unchanged » means equal to it. */
  const sources = new Map<string, string>();
  /**
   * The rooms whose draft is the work under way: written since the level was opened, or taken back
   * from « Charger ». Only these are written over or cleared.
   */
  const owned = new Set<string>();
  /** Sets aside the draft of a room that is not the work under way: it keeps its own line in « Charger ». */
  async function setAside(id: string) {
    const older = (await listRoomDrafts()).find(draft => draft.key === id);
    if (!older) return;
    await moveRoomDraft(id, `${id} ${older.at}`);
    read.delete(id);
  }
  /**
   * The drafts already checked, by key: one written here comes from the editor, which validated it,
   * and a draft of the same date is the same. Each pause of the author checked every room kept again.
   */
  const read = new Map<string, { readonly at: string; readonly room: Room | undefined }>();
  const keeper = new DraftKeeper<Room>({
    write: async draft => {
      if (!owned.has(draft.doc.id)) await setAside(draft.doc.id);
      owned.add(draft.doc.id);
      await storeRoomDraft(draft.doc.id, draft.doc, draft.at);
      read.set(draft.doc.id, { at: draft.at, room: draft.doc });
      void refresh();
    },
    clear: async id => { if (!owned.has(id)) return; await clearRoomDraft(id); read.delete(id); void refresh(); },
  }, {
    unchanged: room => JSON.stringify(room) === sources.get(room.id),
    failed: error => { status.textContent = `Brouillon de secours du niveau non écrit : ${describeError(error)}. Exportez le niveau pour ne rien perdre.`; },
  });

  /** After every change of the editor (selection included: an unchanged document costs nothing). */
  function changed() {
    const room = lab.document();
    if (!room) {
      // Out of the editor (« Tester », another scene): what is pending is written now.
      void keeper.flush();
      return;
    }
    if (!sources.has(room.id)) sources.set(room.id, JSON.stringify(room));
    keeper.note(room, true);
  }

  /** A scene or a room file was loaded: the next time the editor opens it is the new reference. */
  function loaded(id: string) {
    void keeper.flush().then(() => owned.delete(id));
    sources.delete(id);
  }

  /** A room whose changes were made elsewhere and never exported (back from the 2D plan): never « unchanged ». */
  function unsaved(id: string) {
    sources.set(id, '');
  }

  /** A room changed outside the editor (a note written during a test): kept like the others. */
  function noted(room: Room) {
    if (!sources.has(room.id)) sources.set(room.id, '');
    keeper.note(room, true);
  }

  /** The room went to a file (« Exporter »): it is saved there, its draft goes. */
  function exported(room: Room) {
    sources.set(room.id, JSON.stringify(room));
    void keeper.discard(room.id);
  }

  /** Lists the rooms kept by the browser in « Charger » and counts them on its button. Returns how many. */
  let refreshing = 0;
  async function refresh() {
    const token = ++refreshing;
    const drafts = await listRoomDrafts();
    if (token !== refreshing) return list.childElementCount;
    const valid: Kept[] = [];
    for (const draft of drafts) {
      let known = read.get(draft.key);
      if (known?.at !== draft.at) read.set(draft.key, known = { at: draft.at, room: roomSchema.safeParse(draft.room).data });
      if (known.room) valid.push({ room: known.room, at: draft.at, key: draft.key });
    }
    list.replaceChildren(...valid.map(row));
    region.hidden = !valid.length;
    region.dataset.roomDrafts = String(valid.length);
    badge.textContent = !valid.length ? '' : valid.length > 9 ? '9+' : String(valid.length);
    badge.dataset.roomDraftsCount = String(valid.length);
    badge.hidden = !valid.length;
    opener.title = valid.length ? `${openerTitle} · ${valid.length} carte(s) modifiée(s) gardée(s) dans ce navigateur, non exportée(s)` : openerTitle;
    return valid.length;
  }

  type Kept = Pick<KeptRoomDraft, 'at' | 'key'> & { room: Room };
  /** A line of « Charger » is taken out of the browser: exported or erased. */
  async function drop({ room, key }: Kept, shown: boolean) {
    if (shown) {
      owned.add(room.id);
      await keeper.discard(room.id);
      return;
    }
    await clearRoomDraft(key);
    if (key === room.id) owned.delete(room.id);
    read.delete(key);
    await refresh();
  }

  function row(draft: Kept) {
    const { room, at, key } = draft;
    const when = new Date(at);
    const time = when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const moment = when.toDateString() === new Date().toDateString() ? `à ${time}` : `le ${when.toLocaleDateString('fr-FR')} à ${time}`;
    // Already in the editor exactly as kept: « Ouvrir » would change nothing.
    const open = lab.document();
    const shown = key === room.id && open?.id === room.id && JSON.stringify(open) === JSON.stringify(room);
    const name = document.createElement('strong');
    name.textContent = room.title;
    const detail = document.createElement('small');
    detail.textContent = `${room.entities.length} élément(s) · modifiée ${moment}${shown ? ' · ouverte' : ''}`;
    const text = document.createElement('span');
    text.append(name, detail);
    const make = (label: string, title: string, name: string) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = label;
      control.title = title;
      control.dataset[name] = key;
      return control;
    };
    const resume = make('Ouvrir', shown ? `« ${room.title} » est déjà ouverte : ses changements sont ceux-ci` : `Ouvrir « ${room.title} » dans l’éditeur telle qu’elle était ${moment}`, 'roomDraftResume');
    resume.disabled = shown;
    const save = make('Exporter', `Télécharger « ${room.title} » au format de travail du Lab (comme « Exporter le niveau ») ; elle quitte alors le navigateur`, 'roomDraftExport');
    const discard = make('Supprimer', 'Effacer cette carte du navigateur (deux clics : ses changements non exportés sont perdus)', 'roomDraftDiscard');
    const line = document.createElement('li');
    line.className = 'stage-draft';
    line.dataset.roomDraft = key;
    line.append(text, resume, save, discard);
    const controls = [resume, save, discard];
    const busy = (on: boolean) => { for (const control of controls) control.disabled = on || (control === resume && shown); };
    resume.onclick = async () => {
      busy(true);
      try {
        // What is being edited is written first. An older draft then takes the place of the last one, set aside.
        await keeper.flush();
        const last = (await listRoomDrafts()).find(item => item.key === room.id);
        if (key !== room.id || last?.at !== at) {
          await setAside(room.id);
          if (key !== room.id) await moveRoomDraft(key, room.id);
          read.delete(key);
        }
        owned.add(room.id);
        // Its changes are still not exported: never « unchanged » against itself.
        sources.set(room.id, '');
        await lab.edit(room);
        region.closest('dialog')?.close();
        status.textContent = `Niveau « ${room.title} » repris tel qu’il était ${moment} : « Exporter » le garde dans un fichier.`;
        void refresh();
      } catch (error) {
        status.textContent = describeError(error);
        busy(false);
      }
    };
    save.onclick = async () => {
      busy(true);
      try {
        const written = await lab.export(room);
        // In a file now: it leaves the browser (as « Exporter le niveau » does for the room open).
        if (shown) sources.set(room.id, JSON.stringify(written));
        await drop(draft, shown);
      } catch (error) {
        status.textContent = describeError(error);
        busy(false);
      }
    };
    let armed: ReturnType<typeof setTimeout> | undefined;
    discard.onclick = () => {
      if (!armed) {
        discard.textContent = 'Confirmer ?';
        discard.classList.add('is-danger');
        armed = setTimeout(() => { armed = undefined; discard.textContent = 'Supprimer'; discard.classList.remove('is-danger'); }, 4000);
        return;
      }
      clearTimeout(armed);
      busy(true);
      // The room open keeps its changes on screen: it is simply no longer kept until it changes again.
      if (shown) sources.set(room.id, JSON.stringify(lab.document() ?? room));
      void drop(draft, shown);
      status.textContent = `Carte « ${room.title} » supprimée du navigateur.`;
    };
    return line;
  }

  const hidden = () => { if (document.visibilityState === 'hidden') void keeper.flush(); };
  const leaving = () => void keeper.flush();
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', leaving);

  return {
    changed,
    loaded,
    unsaved,
    noted,
    exported,
    /** Lists the rooms kept again (after a scene is loaded, when « Charger » opens). */
    refresh,
    /** Writes what is pending (tests, page leaving). */
    flush: () => keeper.flush(),
    dispose() {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leaving);
      void keeper.flush();
      keeper.dispose();
      badge.remove();
      opener.title = openerTitle;
    },
  };
}

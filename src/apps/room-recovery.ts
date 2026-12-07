import { type Room } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { describeError } from '../content/validation-messages';
import { DraftKeeper } from './draft-keeper';
import { clearRoomDraft, listRoomDrafts, storeRoomDraft } from './studio-draft';

/** What the Lab gives the room recovery. */
export interface RoomRecoveryHost {
  /** The region over the view where drafts are offered (`[data-room-drafts]`). */
  readonly region: HTMLElement;
  /** The file status of the header, where the outcome is said. */
  readonly status: Element;
  /** The room being edited, or undefined outside the editor. */
  document(): Room | undefined;
  /** Opens a room in the editor (as a room file does). */
  edit(room: Room): Promise<void>;
}

/**
 * Recovery drafts of the rooms edited in the Lab (docs/39 § 10.6): a room changed in the editor
 * (Construire, Animer, Automatiser, Terminaux, Plan…) and not exported yet is written once the
 * changes pause, so a reload, a closed tab or a crash does not lose it. The drafts are offered
 * when the Lab opens (Reprendre / Écarter). A room back to what it was when the editor first
 * opened it, or exported, has no draft.
 */
export function mountRoomRecovery(lab: RoomRecoveryHost) {
  const { region, status } = lab;
  /** Each room as the editor first had it since it was loaded (JSON): « unchanged » means equal to it. */
  const sources = new Map<string, string>();
  const keeper = new DraftKeeper<Room>({
    write: draft => storeRoomDraft(draft.doc.id, draft.doc, draft.at),
    clear: clearRoomDraft,
  }, {
    unchanged: room => JSON.stringify(room) === sources.get(room.id),
    failed: error => { status.textContent = `Brouillon de secours de la salle non écrit : ${describeError(error)}. Exportez la salle pour ne rien perdre.`; },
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
    sources.delete(id);
  }

  /** A room whose changes were made elsewhere and never exported (back from the 2D plan): never « unchanged ». */
  function unsaved(id: string) {
    sources.set(id, '');
  }

  /** The room went to a file (« Exporter »): it is saved there, its draft goes. */
  function exported(room: Room) {
    sources.set(room.id, JSON.stringify(room));
    void keeper.discard(room.id);
  }

  /** Offers the drafts kept (all of them, or only those of one room). Returns how many. */
  async function offer(only?: string) {
    const drafts = await listRoomDrafts();
    const valid: { room: Room; at: string }[] = [];
    for (const draft of drafts) {
      const parsed = roomSchema.safeParse(draft.room);
      if (parsed.success && (!only || parsed.data.id === only)) valid.push({ room: parsed.data, at: draft.at });
    }
    const shown = new Set([...region.querySelectorAll<HTMLElement>('[data-room-draft]')].map(row => row.dataset.roomDraft));
    keeper.adopt(valid.map(draft => draft.room.id));
    region.append(...valid.filter(draft => !shown.has(draft.room.id)).map(row));
    region.hidden = !region.childElementCount;
    return valid.length;
  }

  function row({ room, at }: { room: Room; at: string }) {
    const when = new Date(at);
    const time = when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const moment = when.toDateString() === new Date().toDateString() ? `à ${time}` : `le ${when.toLocaleDateString('fr-FR')} à ${time}`;
    const text = document.createElement('span');
    text.textContent = `Salle « ${room.title} » · ${room.entities.length} élément(s) · modifiée ${moment}, non exportée`;
    const resume = document.createElement('button');
    resume.type = 'button';
    resume.textContent = 'Reprendre';
    resume.title = `Rouvrir « ${room.title} » dans l’éditeur telle qu’elle était ; « Exporter » la garde dans un fichier`;
    resume.dataset.roomDraftResume = room.id;
    const discard = document.createElement('button');
    discard.type = 'button';
    discard.textContent = 'Écarter';
    discard.title = 'Effacer ce brouillon de secours';
    discard.dataset.roomDraftDiscard = room.id;
    const line = document.createElement('div');
    line.className = 'stage-draft';
    line.dataset.roomDraft = room.id;
    line.append(text, resume, discard);
    const drop = () => {
      line.remove();
      region.hidden = !region.childElementCount;
    };
    resume.onclick = async () => {
      resume.disabled = discard.disabled = true;
      try {
        // Its changes are still not exported: never « unchanged » against itself.
        if (!sources.has(room.id)) sources.set(room.id, '');
        await lab.edit(room);
        drop();
        status.textContent = `Salle « ${room.title} » reprise telle qu’elle était ${moment} : « Exporter » la garde dans un fichier.`;
      } catch (error) {
        status.textContent = describeError(error);
        resume.disabled = discard.disabled = false;
      }
    };
    discard.onclick = () => {
      void keeper.discard(room.id);
      drop();
      status.textContent = `Travail non exporté de « ${room.title} » écarté.`;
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
    exported,
    offer,
    /** Writes what is pending (tests, page leaving). */
    flush: () => keeper.flush(),
    dispose() {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leaving);
      void keeper.flush();
      keeper.dispose();
    },
  };
}

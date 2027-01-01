import type { Room } from '../content/room';
import type { ImportedModels } from '../rendering/imported-model';
import { visualIdsOf } from '../content/model-pieces';
import type { ModelManifest } from '../content/model-manifest';

/**
 * Imported models of the visit: loaded from the browser store when a room first needs them,
 * validated again, and shared by every session (each view leases its own GPU copies). A model
 * that is missing or refused is remembered as such: its entities keep the kit visual.
 */
/** Reads one imported model by id (the author's browser store, in the Studio). */
export type ModelReader = (id: string) => Promise<{ bytes: Blob; manifest: ModelManifest; label: string } | undefined>;

export function modelCache(signal: AbortSignal, readAuthorModel?: ModelReader) {
  let library: ImportedModels | undefined;
  const failed = new Set<string>();
  let queue: Promise<unknown> = Promise.resolve();
  let dressed = new WeakMap<object, Set<string>>();
  signal.addEventListener('abort', () => library?.dispose(), { once: true });

  /** Loads what is not loaded yet, in order (one load at a time), and returns the library. */
  function ensure(ids: readonly string[]) {
    const run = queue.then(async () => {
      const [{ ImportedModels, loadImportedModels }, { readBundledModel }] = await Promise.all([
        import('../rendering/imported-model'), import('../loading/bundled-models'),
      ]);
      // Models shipped with the game first (ADR 0065), then the author's own (Studio only).
      // One that the network refused is left out of this load, the others are not; the next session asks again.
      const unreached = new Set<string>();
      const readModel = async (id: string) => {
        try {
          return await readBundledModel(id) ?? await readAuthorModel?.(id);
        } catch (error) {
          console.warn(`Modèle ${id} non téléchargé`, error);
          unreached.add(id);
          return undefined;
        }
      };
      library ??= new ImportedModels();
      // Parametric forms (lot FP-1) are built by the loader from their key: no store, no file.
      const wanted = ids.filter(id => !library!.has(id) && !failed.has(id));
      if (wanted.length) {
        const { library: loaded, missing } = await loadImportedModels(wanted, readModel);
        for (const id of missing) if (!unreached.has(id)) failed.add(id);
        library.adopt(loaded);
      }
      if (signal.aborted) return undefined;
      return { library, missing: ids.filter(id => failed.has(id) || unreached.has(id)) };
    });
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    ensure,
    /**
     * Forgets the models (after an import, a replacement or a removal). Returns the previous
     * library: the caller disposes it once no session draws with it any more.
     */
    reset() {
      const previous = library;
      library = undefined;
      failed.clear();
      dressed = new WeakMap();
      return previous;
    },
    /**
     * Dresses a running session with the models its room names; `current` guards a later
     * session. Called again after an edit, it only redraws when the room names a model the
     * session was not dressed with yet.
     */
    dress(session: { applyModels(models: ImportedModels): number; awaitArrival?(arrival: Promise<unknown>): void }, room: Pick<Room, 'entities'>, current: () => boolean) {
      const ids = visualIdsOf(room);
      const known = dressed.get(session);
      if (!ids.length || (known !== undefined && ids.every(id => known.has(id)))) return;
      // Played, its first image waits for them (no stand-in on screen, no scene without its props).
      const arrival = ensure(ids).then(result => {
        if (!result || !current()) return;
        dressed.set(session, new Set(ids));
        session.applyModels(result.library);
      }).catch(() => undefined);
      session.awaitArrival?.(arrival);
    },
    /** Starts loading what a room names, before its view exists: never waited for. */
    prepare(room: Pick<Room, 'entities'>) {
      const ids = visualIdsOf(room);
      if (ids.length) void ensure(ids).catch(() => undefined);
    },
    /** The library of the visit, if loaded (room GLB export). */
    get current() {
      return library;
    },
  };
}

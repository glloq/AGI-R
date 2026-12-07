import { describe, expect, test } from 'vitest';
import { DraftKeeper } from '../src/apps/draft-keeper';

/** Le gardien de brouillons générique (salles du Lab, docs/39 § 10.6). */
interface Doc { readonly id: string; readonly n: number }

function rig() {
  const store = new Map<string, Doc>();
  const log: string[] = [];
  const timers = new Map<number, () => void>();
  let next = 0;
  const sources = new Map<string, string>();
  const keeper = new DraftKeeper<Doc>({
    write: async draft => { log.push(`write ${draft.doc.id}:${draft.doc.n}`); store.set(draft.doc.id, draft.doc); },
    clear: async id => { log.push(`clear ${id}`); store.delete(id); },
  }, {
    setTimer: run => { timers.set(++next, run); return next; },
    clearTimer: id => timers.delete(id as number),
    unchanged: doc => JSON.stringify(doc) === sources.get(doc.id),
  });
  const tick = async () => {
    for (const [id, run] of [...timers]) { timers.delete(id); run(); }
    await keeper.settled();
  };
  return { store, log, timers, keeper, tick, sources };
}

describe('DraftKeeper', () => {
  test('« inchangé » lu à l’échéance : rien d’écrit, et le brouillon écrit avant est effacé', async () => {
    const { log, keeper, tick, sources } = rig();
    const start: Doc = { id: 'salle', n: 0 };
    sources.set('salle', JSON.stringify(start));
    keeper.note(start, true);
    await tick();
    expect(log).toEqual([]);
    keeper.note({ id: 'salle', n: 1 }, true);
    await tick();
    expect(log).toEqual(['write salle:1']);
    // Back to the source (an undo, a new copy equal to it): cleared, not written.
    keeper.note({ id: 'salle', n: 0 }, true);
    await tick();
    expect(log).toEqual(['write salle:1', 'clear salle']);
  });

  test('le document déjà écrit n’est pas réécrit (une sélection qui change)', async () => {
    const { log, keeper, tick, timers } = rig();
    const doc: Doc = { id: 'salle', n: 1 };
    keeper.note(doc, true);
    await tick();
    for (let i = 0; i < 5; i++) keeper.note(doc, true);
    expect(timers.size).toBe(0);
    await tick();
    expect(log).toEqual(['write salle:1']);
    // Changed, then back to the written one before the pause: still nothing new to write.
    keeper.note({ id: 'salle', n: 2 }, true);
    keeper.note(doc, true);
    await tick();
    expect(log).toEqual(['write salle:1']);
  });

  test('écarter puis rechanger réécrit ; adopt efface un brouillon trouvé quand il redevient propre', async () => {
    const { log, keeper, tick } = rig();
    const doc: Doc = { id: 'salle', n: 1 };
    keeper.note(doc, true);
    await tick();
    await keeper.discard('salle');
    keeper.note(doc, true);
    await tick();
    expect(log).toEqual(['write salle:1', 'clear salle', 'write salle:1']);
    keeper.adopt(['autre']);
    keeper.note({ id: 'autre', n: 0 }, false);
    await keeper.settled();
    expect(log.at(-1)).toBe('clear autre');
    // Clean and never known: nothing to clear.
    keeper.note({ id: 'inconnue', n: 0 }, false);
    await keeper.settled();
    expect(log.at(-1)).toBe('clear autre');
  });
});

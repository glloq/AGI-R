import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { DraftKeeper, type DraftStore } from '../src/apps/draft-keeper';
import type { MeshAsset } from '../src/content/mesh-asset';
import { migrateMeshAsset } from '../src/content/mesh-asset';

/** Brouillon de secours de l'atelier Meshs (docs/49 § 15 bis). */
function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}

/** A fake store and hand-driven timers. */
function rig(failing = false) {
  const store = new Map<string, { asset: MeshAsset; at: string }>();
  const log: string[] = [];
  const timers = new Map<number, () => void>();
  let next = 0;
  const errors: unknown[] = [];
  const backend: DraftStore<MeshAsset> = {
    write: async draft => {
      if (failing) throw new Error('quota');
      log.push(`write ${draft.doc.id}`);
      store.set(draft.doc.id, { asset: structuredClone(draft.doc), at: draft.at });
    },
    clear: async id => {
      log.push(`clear ${id}`);
      store.delete(id);
    },
  };
  let minute = 0;
  const keeper = new DraftKeeper(backend, {
    delay: 1500,
    worth: asset => asset.nodes.length > 0,
    now: () => `2026-12-06T10:${String(minute++).padStart(2, '0')}:00.000Z`,
    setTimer: run => { timers.set(++next, run); return next; },
    clearTimer: id => timers.delete(id as number),
    failed: error => errors.push(error),
  });
  const tick = async () => {
    for (const [id, run] of [...timers]) { timers.delete(id); run(); }
    await keeper.settled();
  };
  const model = editor();
  model.on(reason => {
    if (reason === 'change' || reason === 'document' || reason === 'saved') keeper.note(model.asset, model.dirty);
  });
  return { store, log, timers, keeper, tick, model, errors };
}

describe('Brouillon de secours (Meshs)', () => {
  test('un document vide n’écrit rien ; une suite de changements écrit une seule fois, à la pause', async () => {
    const { store, log, timers, tick, model, keeper } = rig();
    model.create();
    await tick();
    expect(store.size).toBe(0);
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    for (let i = 0; i < 30; i++) model.moveNodes([0.01, 0, 0], 'arrows');
    expect(timers.size).toBe(1);
    expect(log).toEqual([]);
    await tick();
    expect(log).toEqual([`write ${model.asset.id}`]);
    expect(keeper.writes).toBe(1);
    // The draft is the document as it was at the pause, read back valid.
    const draft = store.get(model.asset.id)!;
    expect(migrateMeshAsset(draft.asset)).toEqual(model.asset);
    expect(draft.asset.nodes[0]!.position[0]).toBeCloseTo(0.3, 6);
  });

  test('enregistrer efface le brouillon ; annuler jusqu’à la révision enregistrée aussi', async () => {
    const { store, tick, model } = rig();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    await tick();
    expect(store.size).toBe(1);
    model.markSaved({ ...model.asset, revision: 2 });
    await tick();
    expect(store.size).toBe(0);
    model.moveNodes([0.1, 0, 0], 'arrows');
    await tick();
    expect(store.size).toBe(1);
    model.undo();
    await tick();
    expect(model.dirty).toBe(false);
    expect(store.size).toBe(0);
  });

  test('un changement suivi d’un enregistrement avant la pause n’écrit rien', async () => {
    const { log, tick, model } = rig();
    model.open(editorAsset(), true);
    model.moveNodes([0.1, 0, 0], 'arrows');
    model.markSaved(model.asset);
    await tick();
    expect(log.filter(line => line.startsWith('write'))).toEqual([]);
  });

  test('passer à un autre asset écrit d’abord le brouillon du premier ; écarter efface le sien', async () => {
    const { store, log, tick, model, keeper } = rig();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    const first = model.asset.id;
    model.create();
    model.addPrimitive('cylinder', {});
    const second = model.asset.id;
    expect(log).toEqual([]);
    await keeper.settled();
    expect(log).toEqual([`write ${first}`]);
    await tick();
    expect([...store.keys()].sort()).toEqual([first, second].sort());
    await keeper.discard(first);
    expect([...store.keys()]).toEqual([second]);
  });

  test('vider le document garde le brouillon d’avant ; un brouillon trouvé à l’ouverture est effacé une fois enregistré', async () => {
    const { store, tick, model, keeper } = rig();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    await tick();
    const kept = store.get(model.asset.id)!.asset;
    model.selectAll();
    model.remove();
    expect(model.asset.nodes.length).toBe(0);
    await tick();
    expect(store.get(model.asset.id)!.asset).toEqual(kept);

    // A later visit: the draft is in the store, the keeper did not write it.
    const later = rig();
    later.store.set(kept.id, { asset: kept, at: '2026-12-06T09:00:00.000Z' });
    later.keeper.adopt([kept.id]);
    later.model.open(kept, false);
    await later.tick();
    later.model.markSaved({ ...later.model.asset, revision: 2 });
    await later.tick();
    expect(later.store.size).toBe(0);
    void keeper;
  });

  test('une écriture refusée est dite une seule fois', async () => {
    const { tick, model, errors } = rig(true);
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    await tick();
    model.moveNodes([0.1, 0, 0], 'arrows');
    await tick();
    expect(errors.length).toBe(1);
    expect(String(errors[0])).toContain('quota');
  });

  test('flush écrit tout de suite (page cachée ou fermée)', async () => {
    const { store, timers, model, keeper } = rig();
    model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
    expect(timers.size).toBe(1);
    await keeper.flush();
    expect(timers.size).toBe(0);
    expect(store.size).toBe(1);
  });
});

function editorAsset() {
  const model = editor();
  model.addPrimitive('box', { w: 0.4, h: 0.4, d: 0.4 });
  return model.asset;
}

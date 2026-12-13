import { afterEach, describe, expect, it } from 'vitest';
import { isolateStorage } from '../src/loading/preview-storage';

/** A branch preview keeps its keys and databases apart from the published game (docs/90). */
describe('stockage d’un aperçu de branche', () => {
  const saved = { Storage: (globalThis as { Storage?: unknown }).Storage, indexedDB: (globalThis as { indexedDB?: unknown }).indexedDB };
  afterEach(() => Object.assign(globalThis, saved));

  it('préfixe les clés de localStorage et les bases IndexedDB', () => {
    class FakeStorage {
      data = new Map<string, string>();
      getItem(key: string) { return this.data.get(key) ?? null; }
      setItem(key: string, value: string) { this.data.set(key, value); }
      removeItem(key: string) { this.data.delete(key); }
    }
    const opened: unknown[][] = [];
    const deleted: string[] = [];
    Object.assign(globalThis, {
      Storage: FakeStorage,
      indexedDB: { open: (...args: unknown[]) => { opened.push(args); return {}; }, deleteDatabase: (name: string) => { deleted.push(name); return {}; } },
    });
    isolateStorage('apercu-x:');
    const store = new FakeStorage() as unknown as Storage;
    store.setItem('agi-r-draft', '1');
    expect((store as unknown as FakeStorage).data.get('apercu-x:agi-r-draft')).toBe('1');
    expect(store.getItem('agi-r-draft')).toBe('1');
    store.removeItem('agi-r-draft');
    expect(store.getItem('agi-r-draft')).toBeNull();
    indexedDB.open('agi-r-studio', 2);
    indexedDB.open('agi-r');
    indexedDB.deleteDatabase('agi-r');
    expect(opened).toEqual([['apercu-x:agi-r-studio', 2], ['apercu-x:agi-r']]);
    expect(deleted).toEqual(['apercu-x:agi-r']);
  });
});

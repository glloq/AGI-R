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

describe('numéro de version dans le coin', async () => {
  const { stampText, labStampText } = await import('../src/loading/build-stamp');
  it('montre le numéro et le commit de main, et la branche d’un aperçu', () => {
    expect(stampText({ number: 1790, commit: 'efec6f8', branch: 'main', date: '' })).toBe('AGI-R v1790 · efec6f8');
    expect(stampText({ number: 1791, commit: 'a1b2c3d', branch: 'claude/x', date: '' })).toBe('Aperçu claude/x · v1791 · a1b2c3d');
    expect(stampText({ number: null, commit: 'a1b2c3d', branch: '', date: '' })).toBe('AGI-R a1b2c3d');
    expect(labStampText({ number: 1790, commit: 'efec6f8', branch: 'main', date: '22/12/2026 20:09' })).toBe('AGI-R v1790 · efec6f8 · 22/12/2026 20:09');
  });
});

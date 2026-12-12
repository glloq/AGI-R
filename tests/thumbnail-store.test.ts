// Lot OP-11 (docs/61 § 16) : sans IndexedDB (navigation privée, Node), rien n'est gardé et rien ne casse.
import { describe, expect, it } from 'vitest';
import { readThumbnails, writeThumbnails } from '../src/loading/thumbnail-store';

describe('vignettes gardées entre deux visites', () => {
  it('sans IndexedDB : aucune vignette lue, l’écriture ne lève rien', async () => {
    expect(typeof indexedDB).toBe('undefined');
    await expect(writeThumbnails('abc1234', new Map([['kit:crate', 'data:image/png;base64,AA']]))).resolves.toBeUndefined();
    expect((await readThumbnails('abc1234')).size).toBe(0);
  });
});

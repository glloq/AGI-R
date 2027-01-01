import { afterEach, describe, expect, it, vi } from 'vitest';
import { openSceneAhead, takeSceneAhead } from '../src/apps/lab-ahead';

const address = (search: string) => vi.stubGlobal('location', { search, hash: '' });

describe('Le niveau de l’adresse, demandé avec la page (docs/162)', () => {
  afterEach(() => {
    takeSceneAhead('');
    vi.unstubAllGlobals();
  });

  it('se donne une seule fois', async () => {
    address('?page=studio&scene=Camisole');
    openSceneAhead();
    expect(await takeSceneAhead('camisole')).toMatchObject({ id: 'retrait-camisole' });
    expect(takeSceneAhead('camisole')).toBeUndefined();
  });

  it('ne se donne pas pour un autre niveau', () => {
    address('?page=studio&scene=camisole');
    openSceneAhead();
    expect(takeSceneAhead('vide')).toBeUndefined();
  });

  it('ne demande rien sans niveau connu, ni au retour du plan 2D', () => {
    for (const search of ['?page=studio', '?page=studio&scene=inconnue', '?page=studio&scene=camisole&draft=1']) {
      address(search);
      openSceneAhead();
      expect(takeSceneAhead('camisole')).toBeUndefined();
    }
  });
});

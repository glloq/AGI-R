import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { atlasPoster, fixedPosters } from '../src/content/static-entity';

const poster = (id: string, extra: Record<string, unknown> = {}): Entity => ({
  id, label: 'Affiche', position: [0, 1.4, 0], size: [0.6, 0.85, 0.01], color: '#ffffff', solid: false,
  mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'landscape', frame: 'thin', clue: false, reveal: 'always', ...extra },
} as Entity);

describe('Affiches fixes (atlas commun, un seul lot)', () => {
  it('ne prend que les œuvres toujours visibles, sans éclat d’indice ni écran de superposition', () => {
    expect(atlasPoster(poster('a'))).toBe(true);
    expect(atlasPoster(poster('b', { clue: true }))).toBe(false);
    expect(atlasPoster(poster('c', { reveal: 'robot-lamp' }))).toBe(false);
    expect(atlasPoster(poster('d', { match: { image: 'img-test', snap: true } }))).toBe(false);
    // AF-2 (docs/77) : un papier, un texte ou un symbole simple aussi ; un grand tableau de commande non.
    expect(atlasPoster(poster('e', { content: 'document', artwork: undefined, document: { title: 'Note', lines: [] } }))).toBe(true);
    expect(atlasPoster(poster('e2', { content: 'document', artwork: undefined, document: { title: 'Commandes', lines: [], style: 'panel' } }))).toBe(false);
    expect(atlasPoster(poster('e3', { content: 'text', artwork: undefined, text: 'SORTIE' }))).toBe(true);
    expect(atlasPoster(poster('e4', { content: 'symbol', artwork: undefined, symbol: 'arrow' }))).toBe(true);
    expect(atlasPoster(poster('e5', { content: 'text', artwork: undefined, text: 'mdp : 0451', clue: true }))).toBe(false);
    // Une image de la bibliothèque ou importée aussi : l'atlas la réduit à sa taille dans le monde.
    expect(atlasPoster(poster('f', { content: 'texture', artwork: undefined, texture: 'img-poster-agir-cap' }))).toBe(true);
    expect(atlasPoster(poster('g', { content: 'texture', artwork: undefined }))).toBe(false);
  });

  it('laisse à part une affiche nommée ailleurs (liaison, autre objet) ou tournée', () => {
    const room = {
      entities: [poster('libre'), poster('liee'), poster('tournee'), { ...poster('imprimee'), id: 'imprimee' }, {
        id: 'imprimante', label: 'Imprimante', position: [0, 0, 0], size: [1, 1, 1], color: '#888888',
        mechanism: { type: 'printer', sheet: 'imprimee' },
      } as unknown as Entity],
      links: [{ from: 'liee', to: 'imprimante' }],
    };
    (room.entities[2] as { angle?: number }).angle = 30;
    expect([...fixedPosters(room)]).toEqual(['libre']);
  });
});

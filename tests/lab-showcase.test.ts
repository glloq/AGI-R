import { describe, expect, it } from 'vitest';
import { LAB_SHOWCASE, LAB_START, findLabScene, groupedLabEntries, inShowcase, labCatalog, labEntries, labShowcase } from '../src/content/lab-catalog';
import { createClosedRoom } from '../src/content/room-builder';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { isLevelContainer, levelFile, unpackLevelContainer } from '../src/content/level-container';

describe('« Charger » : les cartes d’exemple (docs/63)', () => {
  it('liste les trois niveaux et les cartes d’exemple dans l’ordre du Lab', () => {
    const groups = labShowcase();
    expect(groups.map(group => group.label)).toEqual(['Cartes d’exemple']);
    expect(groups[0]!.scenes.map(scene => scene.key)).toEqual(['niveau-1', 'niveau-2', 'niveau-3', 'complexe', 'usine', 'cubes', 'camisole', 'conduits', 'personnages', 'sons-r01']);
    for (const key of LAB_SHOWCASE.levels.keys) expect(findLabScene(key)!.stations, key).toBeUndefined();
    // The empty room the Lab opens on is no map to load (greg, 2027-01-01).
    expect(labCatalog.filter(scene => !inShowcase(scene.key)).map(scene => scene.key)).toEqual([LAB_START]);
  });

  it('la liste « Exemple » donne les mêmes entrées, sans la pièce vide ni groupe de développement vide', () => {
    const listed = groupedLabEntries().flatMap(group => group.scenes.map(entry => entry.key));
    expect([...listed].sort()).toEqual(labEntries.map(entry => entry.key).filter(key => key !== LAB_START).sort());
    expect(groupedLabEntries().map(group => group.label)).toEqual(['Cartes d’exemple']);
  });
});

describe('un seul fichier par niveau (ADR 0096)', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3]);
  const TEXTURE = 'tex-0123456789abcdef';
  const plain = roomSchema.parse(createClosedRoom('simple', 'Salle simple', { width: 4, depth: 4, height: 2.6 }));

  it('une salle sans ressource importée s’exporte telle quelle', () => {
    const file = levelFile(plain, [{ id: TEXTURE, label: 'Inutile', bytes: PNG }]);
    expect(file.content).toBe(plain);
    expect(file.images).toBe(0);
  });

  it('une salle à textures importées emporte ses images dans le même fichier', () => {
    const [floor, ...rest] = plain.entities;
    const room = roomSchema.parse({ ...plain, entities: [{ ...floor!, surface: { material: TEXTURE } }, ...rest] });
    const file = levelFile(room, [{ id: TEXTURE, label: 'Sol', bytes: PNG }]);
    expect(file.content instanceof Uint8Array && isLevelContainer(file.content)).toBe(true);
    expect(unpackLevelContainer(file.content as Uint8Array, readRoom).images[0]!.bytes).toEqual(PNG);
    expect(file.images).toBe(1);
    expect(file.missing).toEqual([]);
  });

  it('un modèle fourni avec le jeu n’est jamais copié ni compté absent', () => {
    const room = { ...plain, entities: [...plain.entities, { ...plain.entities[0]!, id: 'bras', importedModel: 'agi-r-bras' }] };
    const file = levelFile(room, [], [], (id: string) => id === 'agi-r-bras');
    expect(file.content).toBe(room);
    expect(file.missingModels).toEqual([]);
  });
});

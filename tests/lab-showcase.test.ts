import { describe, expect, it } from 'vitest';
import { LAB_SHOWCASE, findLabScene, groupedLabEntries, inShowcase, labCatalog, labEntries, labShowcase } from '../src/content/lab-catalog';
import { createClosedRoom } from '../src/content/room-builder';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { isLevelContainer, levelFile, unpackLevelContainer } from '../src/content/level-container';

describe('« Charger » : un choix court et trié (ADR 0096)', () => {
  it('offre 5 à 10 niveaux complets et 5 à 10 démos techniques, toutes connues et sans doublon', () => {
    const groups = labShowcase();
    expect(groups.map(group => group.label)).toEqual(['Niveaux de démonstration', 'Démos techniques']);
    for (const group of groups) {
      expect(group.scenes.length, group.label).toBeGreaterThanOrEqual(5);
      expect(group.scenes.length, group.label).toBeLessThanOrEqual(10);
      for (const scene of group.scenes) expect(scene, group.label).toBeDefined();
    }
    const keys = Object.values(LAB_SHOWCASE).flatMap(group => group.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('les niveaux de démonstration sont des salles entières, les démos techniques regroupent un mécanisme', () => {
    for (const key of LAB_SHOWCASE.levels.keys) expect(findLabScene(key)!.stations, key).toBeUndefined();
    expect(LAB_SHOWCASE.techniques.keys.filter(key => findLabScene(key)!.stations).length).toBeGreaterThanOrEqual(5);
  });

  it('les autres scènes restent ouvrables par leur lien et dans la liste de développement', () => {
    expect(labCatalog.some(scene => !inShowcase(scene.key))).toBe(true);
    const listed = groupedLabEntries().flatMap(group => group.scenes.map(entry => entry.key));
    expect([...listed].sort()).toEqual(labEntries.map(entry => entry.key).sort());
    expect(groupedLabEntries().at(-1)!.label).toBe('Autres scènes (développement)');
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

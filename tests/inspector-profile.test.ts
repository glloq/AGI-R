import { describe, expect, it } from 'vitest';
import { inspectorProfile, materialRefusal } from '../src/content/inspector-profile';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';

const room = createClosedRoom('profile', 'Profil', { width: 4, depth: 4, height: 3 });
const piece = (choice: string) => createPiece(room, choice, 0, 0);
const wall = room.entities.find(entity => entity.id === 'north')!;

describe('inspecteur adapté à l’objet sélectionné', () => {
  it('murs, sols, plafonds et blocs prennent un matériau texturé', () => {
    for (const entity of [wall, room.entities.find(item => item.id === 'floor')!, piece('block')]) {
      expect(materialRefusal(entity)).toBeUndefined();
      expect(inspectorProfile(entity).material).toBe(true);
    }
  });

  it('un meuble du kit et un mécanisme gardent leur modèle : couleur seulement', () => {
    for (const entity of [piece('kit:table'), piece('switch'), piece('door')]) {
      const profile = inspectorProfile(entity);
      expect(profile.material, entity.id).toBe(false);
      expect(profile.color).toBe(true);
      expect(materialRefusal(entity)).toMatch(/couleur/);
    }
  });

  it('rampe et escalier gardent leurs marches ; un marquage se règle par son contenu', () => {
    expect(inspectorProfile(piece('ramp')).material).toBe(false);
    expect(inspectorProfile(piece('stairs')).material).toBe(false);
    const decal = inspectorProfile(piece('decal'));
    expect(decal).toMatchObject({ material: false, color: false, marking: true });
  });

  it('une lumière se règle dans sa section ; un objet déjà texturé reste modifiable', () => {
    expect(inspectorProfile(piece('ceiling-light'))).toMatchObject({ material: false, color: false });
    const textured: Entity = { ...piece('switch'), surface: { material: 'brick' } };
    expect(inspectorProfile(textured)).toMatchObject({ material: true, color: false });
  });

  it('les signaux ne s’affichent que pour ce qui a une entrée ou une sortie', () => {
    expect(inspectorProfile(piece('switch')).signals).toBe(true);
    expect(inspectorProfile(piece('door')).signals).toBe(true);
    expect(inspectorProfile(wall).signals).toBe(false);
    expect(inspectorProfile(piece('kit:table')).signals).toBe(false);
  });
});

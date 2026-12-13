import { describe, expect, it } from 'vitest';
import { entityKind, grabEligible, inspectorProfile, isConstruction, materialRefusal, mechanismNames } from '../src/content/inspector-profile';
import { entityConnections } from '../src/content/connections';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';

const room = createClosedRoom('profile', 'Profil', { width: 4, depth: 4, height: 3 });
const piece = (choice: string) => createPiece(room, choice, 0, 0);
const wall = room.entities.find(entity => entity.id === 'north')!;

describe('inspecteur adapté à l’objet sélectionné', () => {
  it('lot C1 : murs, sols et volumes gardent leur aspect ; meubles, mécanismes et affichages passent par Meshs', () => {
    for (const entity of [wall, room.entities.find(item => item.id === 'floor')!, piece('block'), piece('ramp')]) expect(isConstruction(entity), entity.id).toBe(true);
    for (const entity of [piece('kit:table'), piece('switch'), piece('door'), piece('decal')]) expect(isConstruction(entity), entity.id).toBe(false);
    expect(isConstruction({ ...piece('block'), importedModel: 'mdl-0123456789abcdef' })).toBe(false);
  });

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

  it('rampe et escalier gardent leurs marches ; un affichage se règle par son contenu', () => {
    expect(inspectorProfile(piece('ramp')).material).toBe(false);
    expect(inspectorProfile(piece('stairs')).material).toBe(false);
    // A painted symbol or text takes the entity colour: it is set in « Apparence ».
    const decal = piece('decal');
    expect(inspectorProfile(decal)).toMatchObject({ material: false, color: true, marking: true });
    const text = { ...decal, mechanism: { ...decal.mechanism!, content: 'text', text: 'A' } } as Entity;
    expect(inspectorProfile(text).color).toBe(true);
    // A picture, an artwork or a document carries its own colours.
    for (const content of ['texture', 'artwork', 'document'] as const) {
      const other = { ...decal, mechanism: { ...decal.mechanism!, content } } as Entity;
      expect(inspectorProfile(other).color, content).toBe(false);
    }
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

  it('la fiche de lecture existe pour tout sauf la structure du plan et les lumières', () => {
    expect(inspectorProfile(piece('switch')).reading).toBe(true);
    expect(inspectorProfile(piece('kit:table')).reading).toBe(true);
    expect(inspectorProfile(piece('ceiling-light')).reading).toBe(false);
    expect(inspectorProfile({ ...wall, structure: 'wall' }).reading).toBe(false);
  });

  it('chaque objet a un type en clair sous son nom', () => {
    // French words starting with a capital, never the raw schema type.
    for (const [type, name] of Object.entries(mechanismNames)) expect(name, type).toMatch(/^[A-ZÉ][^_]+$/);
    expect(entityKind(piece('switch'))).toBe('Interrupteur');
    expect(entityKind(piece('door'))).toBe('Porte');
    expect(entityKind(piece('decal'))).toBe('Affichage · symbole');
    expect(entityKind(piece('floppy'))).toBe('Disquette');
    expect(entityKind(piece('kit:table'))).toMatch(/^Décor du kit · /);
    expect(entityKind({ ...wall, structure: 'wall' })).toBe('Mur du plan');
  });

  it('« Saisissable par la pince » ne se propose qu’aux petits objets non solides sans mécanisme', () => {
    expect(grabEligible(wall)).toBe(false);
    expect(grabEligible(piece('kit:table'))).toBe(false);
    expect(grabEligible(piece('switch'))).toBe(false);
    expect(grabEligible({ ...piece('block'), solid: false, size: [0.1, 0.1, 0.1] })).toBe(true);
  });
});

describe('connexions de l’objet choisi, par leur nom', () => {
  const lab = { ...room, entities: [...room.entities] };
  const add = (choice: string) => {
    const entity = createPiece(lab, choice, 0, 0);
    lab.entities.push(entity);
    return entity;
  };
  const toggle = add('switch');
  const door = add('door');
  const lamp = add('lamp');
  const wired = { ...lab, links: [{ from: toggle.id, to: door.id, input: 'in' }] };

  it('une sortie liste ses destinations et les entrées libres compatibles', () => {
    const wiring = entityConnections(wired, toggle.id)!;
    expect(wiring.inputs).toEqual([]);
    expect(wiring.output?.targets).toEqual([{ index: 0, id: door.id, label: door.label, input: 'in', factor: undefined }]);
    expect(wiring.output?.candidates.map(item => item.value)).toEqual([`${lamp.id}/in`]);
  });

  it('une entrée montre sa source ; une entrée libre propose les sorties du même type', () => {
    expect(entityConnections(wired, door.id)!.inputs[0]!.source?.label).toBe(toggle.label);
    const free = entityConnections(wired, lamp.id)!.inputs[0]!;
    expect(free.source).toBeUndefined();
    // AC-1 (docs/93): a door gives its state too (open or shut).
    expect(free.candidates.map(item => item.id)).toEqual([toggle.id, door.id]);
  });

  it('un objet sans mécanisme n’a pas de connexions', () => {
    expect(entityConnections(wired, 'north')).toBeUndefined();
  });
});

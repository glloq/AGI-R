import { describe, expect, it } from 'vitest';
import { Group, Mesh } from 'three';
import { createFormPiece, formAxis, formShapes, formSize, paramChoices, paramToggle, withFormChange, withNaturalSize, FORM_FAMILIES } from '../src/content/forms';
import { createPiece } from '../src/content/pieces';
import { formKey, modelIdsOf, visualIdsOf } from '../src/content/model-pieces';
import { buildTemplate } from '../src/content/room-templates';
import { roomSchema } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION, type Entity } from '../src/content/room';
import { entityKind } from '../src/content/inspector-profile';
import { buildFormTemplate, parseFormKey } from '../src/rendering/form-models';
import { ImportedModels, loadImportedModels } from '../src/rendering/imported-model';
import { primitives } from '../src/geometry/primitives';

const empty = buildTemplate('empty', { width: 5, depth: 5, height: 2.5 });

describe('formes paramétriques (FP-1, v76)', () => {
  it('chaque forme de la bibliothèque se pose dans une salle valide, debout sur le sol', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(76);
    // The platform (lot P-0) is offered in « Plateformes » of the rail, the shelving (MEUBLES-1) in
    // « Déco › Garniture », not in the catalogue's forms.
    const shapes = [...FORM_FAMILIES.flatMap(family => formShapes(family.id)), 'platform', 'shelving', 'worktable', 'cabinet', 'console', 'counter'];
    expect(shapes.length).toBe(Object.keys(primitives).length);
    for (const shape of shapes) {
      const piece = createPiece(empty, `form:${shape}`, 1, -1);
      expect(piece.form?.shape, shape).toBe(shape);
      expect(piece.position[1], shape).toBeCloseTo(piece.size[1] / 2, 2);
      expect(piece.size, shape).toEqual(formSize(piece.form!));
      const parsed = roomSchema.safeParse({ ...empty, entities: [...empty.entities, piece] });
      expect(parsed.success, `${shape} ${parsed.error?.issues[0]?.message}`).toBe(true);
    }
    expect(entityKind(createFormPiece(empty, 'gear'))).toBe('Forme paramétrique · Engrenage');
  });

  it('le schéma refuse une forme mal écrite', () => {
    const piece = createFormPiece(empty, 'box');
    const bad = (form: unknown) => roomSchema.safeParse({ ...empty, entities: [...empty.entities, { ...piece, form }] }).success;
    expect(bad({ shape: 'Box!', params: {} })).toBe(false);
    expect(bad({ shape: 'box', params: { w: -1 } })).toBe(false);
    expect(bad({ shape: 'box', params: { w: 1 }, axis: 'w' })).toBe(false);
    expect(bad({ shape: 'box', params: { w: 1 } })).toBe(true);
  });

  it('un paramètre change la boîte, garde le bas et l’étirement de l’auteur', () => {
    const tube = createFormPiece(empty, 'cylinder');
    expect(tube.size).toEqual([0.4, 0.4, 0.4]);
    const taller = withFormChange(tube, { param: ['h', 1.2] });
    expect(taller.size).toEqual([0.4, 1.2, 0.4]);
    expect(taller.position[1]).toBeCloseTo(0.6, 3);
    // The author stretched the width twice: a new radius keeps that stretch.
    const wide = withFormChange({ ...tube, size: [0.8, 0.4, 0.4] }, { param: ['r', 0.1] });
    expect(wide.size).toEqual([0.4, 0.4, 0.2]);
    expect(withNaturalSize({ ...tube, size: [0.8, 0.4, 0.4] }).size).toEqual([0.4, 0.4, 0.4]);
    // Ranges and whole counts are kept.
    expect(withFormChange(tube, { param: ['n', 7.6] }).form!.params.n).toBe(8);
    expect(withFormChange(tube, { param: ['h', 99] }).form!.params.h).toBe(4);
  });

  it('un quart de tour échange largeur et profondeur ; l’axe recouche la forme', () => {
    const beam = { ...createFormPiece(empty, 'profile-i'), yaw: 1 } as Entity;
    expect(formAxis(beam.form!)).toBe('z');
    const turned = withNaturalSize(beam);
    const natural = formSize(beam.form!);
    expect(turned.size).toEqual([natural[2], natural[1], natural[0]]);
    const standing = withFormChange(createFormPiece(empty, 'profile-i'), { axis: 'y' });
    expect(standing.form!.axis).toBe('y');
    expect(standing.size[1]).toBeCloseTo(1, 3);
  });

  it('la clé de forme réunit les objets pareils et se relit', () => {
    const a = createFormPiece(empty, 'gear');
    const b = { ...createFormPiece({ entities: [a] }, 'gear') };
    const c = { ...b, color: '#ff0000' };
    expect(formKey(a)).toBe(formKey(b));
    expect(formKey(c)).not.toBe(formKey(a));
    const room = { entities: [a, b, c, { ...a, id: 'm', importedModel: 'mdl-0123456789abcdef' }] };
    expect(modelIdsOf(room)).toEqual(['mdl-0123456789abcdef']);
    expect([...visualIdsOf(room)].sort()).toEqual([formKey(a), formKey(c), 'mdl-0123456789abcdef'].sort());
    expect(parseFormKey(formKey(c)!)).toMatchObject({ shape: 'gear', color: 0xff0000 });
    expect(parseFormKey('form:[{"shape":"nope","params":{}},"#ffffff"]')).toBeUndefined();
    expect(parseFormKey('form:{oops')).toBeUndefined();
  });

  it('la forme construite se pose dans la boîte de l’objet, en un seul mesh', () => {
    const gear = createFormPiece(empty, 'gear');
    const built = buildFormTemplate(formKey(gear)!)!;
    expect(built.box.size.map(value => Math.round(value * 1000) / 1000)).toEqual(gear.size);
    expect(built.scene.children.length).toBe(1);
    expect(built.triangles).toBeGreaterThan(20);
    const library = new ImportedModels();
    library.addForm(formKey(gear)!, built.scene, built.box);
    const stretched = library.instantiate({ ...gear, size: [gear.size[0] * 2, gear.size[1], gear.size[2]] })!;
    const copy = (stretched.object as Group).children[0]!;
    expect(copy.scale.x).toBeCloseTo(2, 2);
    expect(copy.scale.y).toBeCloseTo(1, 2);
    expect((copy as Group).children[0]).toBeInstanceOf(Mesh);
    // Another colour is another key: not loaded, the kit block stays.
    expect(library.instantiate({ ...gear, color: '#000000' })).toBeUndefined();
    library.dispose();
  });

  it('les formes d’un niveau partagent un seul matériau (OP-10)', async () => {
    // Couleurs de sommet : huit marches et plateformes d’une salle comptaient huit matériaux.
    const keys = [createFormPiece(empty, 'gear'), { ...createFormPiece(empty, 'gear'), color: '#ff0000' }].map(piece => formKey(piece)!);
    const { library, missing } = await loadImportedModels(keys, async () => undefined);
    expect(missing).toEqual([]);
    const materials = new Set<unknown>();
    for (const key of keys) {
      const piece = keys.indexOf(key) === 0 ? createFormPiece(empty, 'gear') : { ...createFormPiece(empty, 'gear'), color: '#ff0000' };
      library.instantiate(piece)!.object.traverse(node => { if (node instanceof Mesh) materials.add(node.material); });
    }
    expect(materials.size).toBe(1);
    library.dispose();
  });
});

describe('paramètres nommés d’une forme (INSPECTEUR-11)', () => {
  it('une liste de mots quand il y en a un par valeur, un nombre sinon', () => {
    const of = (shape: keyof typeof primitives, key: string) => paramChoices(primitives[shape].params.find(param => param.key === key)!);
    expect(of('shelving', 'style')).toEqual({ label: 'Style', words: ['Gris', 'Lourd', 'Bois', 'Noir'] });
    expect(of('stair-rail', 'kind')?.words).toHaveLength(3);
    // A sink's place, a return in units: numbers with a note, not a list.
    expect(of('counter', 'sink')).toBeUndefined();
    expect(of('counter', 'ret')).toBeUndefined();
    expect(of('shelving', 'w')).toBeUndefined();
  });
  it('une case pour oui ou non, seulement sur un meuble', () => {
    const of = (shape: keyof typeof primitives, key: string) => paramToggle(shape, primitives[shape].params.find(param => param.key === key)!);
    expect(of('shelving', 'back')).toBe(true);
    expect(of('shelving', 'n')).toBe(false);
    // The size class of a platform is one of two sizes, not a yes / no.
    expect(of('platform', 'scale')).toBe(false);
  });
});

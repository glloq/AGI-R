// Lot LAMPES-1 (greg 2026-12-18) : toutes les lampes dans l'outil « Lampes », posées allumées,
// réglées dans l'éditeur sans nouvelle vue, et un modèle changé qui prend sa propre taille.
import * as T from 'three';
import { expect, test } from 'vitest';
import { World } from '../src/runtime/world';
import { RoomLights } from '../src/rendering/room-lights';
import { EQUIPMENT } from '../src/content/equipment';
import { kitAssetRules, type KitAssetId } from '../src/content/asset-kit';
import { functionalDefault } from '../src/content/catalog-sections';
import { createPiece, pieceMount } from '../src/content/pieces';
import { buildTemplate } from '../src/content/room-templates';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { animatedRoom, light } from './animation-helpers';

const models = EQUIPMENT.light.models;

test('« Lampes » montre toutes les lampes du kit, rangées par endroit', () => {
  const kitLights = (Object.keys(kitAssetRules) as KitAssetId[]).filter(asset => (kitAssetRules[asset].mechanisms as readonly string[]).includes('light'));
  // Les doublons des pièces (plafonnier, projecteur) sont montrés par la pièce elle-même.
  const shown = new Set(models.map(model => model.value));
  expect(kitLights.filter(asset => !shown.has(`kit:${asset}`) && !['lamp-ceiling', 'lamp-spot'].includes(asset))).toEqual([]);
  expect(models.length).toBeGreaterThanOrEqual(25);
  expect(new Set(models.map(model => model.value)).size).toBe(models.length);
  expect([...new Set(models.map(model => model.group))]).toEqual(['Au plafond', 'Suspendues', 'Aux murs', 'Au sol et sur les meubles', 'Spots et signaux']);
  for (const model of models) expect(model.label, model.value).not.toMatch(/^kit:/);
});

test('chaque lampe du kit posée depuis l’outil éclaire, à sa place (plafond, mur, sol)', () => {
  const empty = buildTemplate('empty', { width: 5, depth: 5, height: 2.5 });
  for (const { value } of models.filter(model => model.value.startsWith('kit:'))) {
    const piece = createPiece(empty, value);
    expect(piece.mechanism?.type, value).toBe('light');
    expect(roomSchema.safeParse({ ...empty, entities: [...empty.entities, piece] }).success, value).toBe(true);
    // Une lampe éclaire d'une lumière blanche ou de sa couleur, jamais de la couleur de son boîtier.
    if (value !== 'kit:uv-lamp') expect(piece.color, value).toMatch(/^#(f|e|7f)/i);
  }
  expect(pieceMount('kit:pendant-cone')).toBe('ceiling');
  expect(pieceMount('kit:led-panel')).toBe('ceiling');
  expect(pieceMount('kit:lamp-wall')).toBe('wall');
  expect(pieceMount('kit:lamp-floor')).toBe('floor');
  expect(functionalDefault('desk-lamp')).toMatchObject({ type: 'light', on: true, shadows: false });
});

test('l’éditeur change les lumières en place : ajoutée, réglée, retirée, sans recréer les autres', () => {
  const world = new World(animatedRoom({ entities: [light('a', [0, 2.6, 0], true), light('b', [2, 2.6, 0], true)] }));
  const scene = new T.Scene();
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const three = () => scene.children.filter(child => (child as T.Light).isLight) as T.PointLight[];
  expect(three()).toHaveLength(2);
  const kept = three()[0]!;
  const entities = world.room.entities;
  const a = entities.find(item => item.id === 'a')!;
  const b = entities.find(item => item.id === 'b')!;
  // Une lampe ajoutée, allumée au départ (le monde ne la connaît pas encore).
  const added = { ...a, id: 'c', position: [-2, 2.6, 0] } as Entity;
  expect(lights.sync([...entities, added])).toBe(true);
  lights.setBudget('normal', false);
  lights.update(world);
  expect(three()).toHaveLength(3);
  expect(three()[0]).toBe(kept);
  expect(three().find(light => light.position.x === -2)!.intensity).toBeGreaterThan(0);
  // Une couleur changée : seule cette lumière est refaite, à la nouvelle couleur.
  const red = { ...b, color: '#ff0000' } as Entity;
  expect(lights.sync([a, red, added])).toBe(true);
  expect(three()).toHaveLength(3);
  expect(three()[0]).toBe(kept);
  expect(three().find(light => light.position.x === 2)!.color.getHexString()).toBe('ff0000');
  // Éteinte au départ dans l'inspecteur : elle s'éteint.
  lights.sync([a, red, { ...added, mechanism: { ...added.mechanism!, on: false } } as Entity]);
  lights.setBudget('normal', false);
  lights.update(world);
  expect(three().find(light => light.position.x === -2)!.intensity).toBe(0);
  // Retirée : sa lumière quitte la scène.
  lights.sync([a, red]);
  expect(three()).toHaveLength(2);
  expect(lights.count).toBe(2);
});

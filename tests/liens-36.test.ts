// LIENS-36 (docs/140) : une cible laser se trouve, se vérifie et parle dans ZIA ; une table à composants dit « jeu gagné ».
import { expect, test } from 'vitest';
import { withLaser } from '../src/apps/robot-settings';
import { launchCues } from '../src/content/dialogue-object';
import { EQUIPMENT } from '../src/content/equipment';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { levelReview } from '../src/content/level-review';
import { createPiece } from '../src/content/pieces';
import { objectTriggers } from '../src/content/reaction-words';
import type { Entity, Room } from '../src/content/room';

const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
const withPieces = (...entities: Entity[]): Room => ({ ...base, entities: [...base.entities, ...entities] });
const laserLines = (room: Room) => levelReview(room).filter(item => item.fix === 'laser');

test('la cible laser est dans les Actionneurs ; sans laser ni rayon, « À vérifier » propose de le donner', () => {
  expect(EQUIPMENT.actuator.models.map(model => model.value)).toContain('laser-target');
  const target = createPiece(base, 'laser-target', 1, 1);
  const room = withPieces(target);
  expect(laserLines(room)).toEqual([expect.objectContaining({ severity: 'warning', entity: target.id })]);
  expect(laserLines(withLaser(room))).toEqual([]);
  expect(laserLines(withPieces(target, createPiece(base, 'projector', -1, 1)))).toEqual([]);
  expect(laserLines(base)).toEqual([]);
});

test('une réaction à un tir laser sans laser est signalée et s’ouvre dans Orchestrer', () => {
  const lever = createPiece(base, 'lever', 1, 1);
  const room = { ...withPieces(lever), reactions: [{ id: 'tir', label: 'Tir reçu', when: [{ on: 'shot', entity: lever.id }], do: [{ do: 'wait', seconds: 1 }], rerun: 'ignore' }] } as Room;
  expect(laserLines(room)).toEqual([expect.objectContaining({ open: { at: 'reaction', id: 'tir' } })]);
});

test('ZIA propose « reçoit un tir laser » comme Orchestrer', () => {
  const lever = { ...createPiece(base, 'lever', 1, 1), solid: true };
  const values = (room: Room) => launchCues(room).flatMap(group => group.cues.map(cue => cue.value));
  expect(values(withPieces(lever))).not.toContain(`${lever.id}/shot`);
  expect(values(withLaser(withPieces(lever)))).toContain(`${lever.id}/shot`);
});

test('une table à composants gagnée se dit comme un jeu', () => {
  const table = { ...createPiece(base, 'terminal', 1, 1), mechanism: { type: 'terminal', prompt: 'Câbler', answers: ['ok'], circuit: { level: 0, seed: 1 } } } as Entity;
  expect(objectTriggers(table).map(cue => cue.label)).toContain('voit son jeu gagné');
});

test('la cible laser se dit avec les mots du joueur, partout où l’on choisit un déclencheur', () => {
  const target = createPiece(base, 'laser-target', 1, 1);
  expect(objectTriggers(target).map(item => item.label)).toEqual(['reçoit un rayon', 'ne reçoit plus de rayon', 'reçoit un rayon depuis…']);
});

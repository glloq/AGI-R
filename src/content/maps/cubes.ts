import { withSupply } from '../fitting-supply';
import { plug, type Fitting } from '../fittings';
import { withLineStop } from '../line-stop';
import { insertPrefab } from '../prefabs';
import type { Entity, FloorPlanInput, Room } from '../room';
import { board, content, demoRoom } from '../demos/demo-kit';

/*
 * « Atelier des cubes » (lot USINE-3, docs/172): the machines of a production line, small enough to
 * see each at work and to copy. Along the north wall, the ready line of sorting and packing; to the
 * middle, a second one with a gate that spaces the pieces, a welding post, a scale and a lift; to the
 * south, two belts and the arm that hands the pieces from one to the other.
 */

const HEIGHT = 3.6;
/** Edges of the room (m), and the row of each line (z). */
const [WEST, EAST, NORTH, SOUTH] = [-7, 7, -5.4, 7.2] as const;
const SORTING = -2.6;
const WELDING = 1.4;
const HANDING = 4.8;

function plan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: 0.15,
    ambience: { level: 1.7, shadows: false },
    rooms: [{
      id: 'atelier', label: 'Atelier des cubes', x: WEST, z: NORTH, width: EAST - WEST, depth: SOUTH - NORTH, theme: 'technical', fixtures: { kind: 'pendant', look: 'batten', density: 20, drop: 0.4 },
      floor: { material: 'concrete', tint: '#c3c4bf' }, ceiling: { material: 'ceiling-tiles', tint: '#e8eef0' }, walls: { material: 'panels', tint: '#dcdcd2' },
    }],
    doors: [],
  };
}

export function cubesRoom(): Room {
  const laid = demoRoom(plan(), 'atelier-cubes', 'Atelier des cubes', {
    spawn: [-5.6, 0, -0.6],
    entities: structure => {
      const { entities, add, put } = content(structure);
      const belt = (id: string, label: string, from: number, to: number, top: number) => add({ id, label, position: [(from + to) / 2, top - 0.1, WELDING], size: [to - from, 0.2, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } } as Entity);
      // Turned towards the alley between the two lines; the lift looks where its pieces go.
      const station = (model: string, id: string, label: string, x: number, seconds: number, fittings: Fitting[] = [], more: object = {}) => put(`kit:${model}`, id, label, [x, WELDING], { mechanism: { type: 'part-station', seconds, ...more }, ...(fittings.length ? { fittings } : {}) }, 'passage' in more ? 0 : 2);
      belt('tapis-bas', 'Tapis de soudure', -6, 1.1, 0.5);
      belt('tapis-haut', 'Tapis du haut', 1.32, 5.6, 1.9);
      for (const x of [2.6, 4.9]) add({ id: `pied-${x === 2.6 ? 1 : 2}`, label: 'Pied du tapis du haut', position: [x, 0.89, WELDING], size: [0.1, 1.78, 0.44], color: '#2c343a', solid: true } as Entity);
      put('kit:part-chute', 'arrivee-tubes', 'Arrivée des cylindres', [-5.5, WELDING], { position: [-5.5, 2.1, WELDING], mechanism: { type: 'part-source', shape: 'cylinder', colors: ['#5be36b', '#c58cff'], count: 8, every: 2.5, size: 0.24 } });
      station('part-gate', 'butee', 'Butée de retenue', -4.3, 1);
      station('part-welder', 'soudure', 'Poste de soudure', -2.7, 3, [{ kind: 'power' }, { kind: 'extract' }, { kind: 'gas' }, { kind: 'beacon' }], { mark: 'weld' });
      station('part-scale', 'balance', 'Balance de contrôle', -1, 1.5);
      station('part-lift', 'elevateur', 'Élévateur de pièces', 0.8, 3, [{ kind: 'cabinet', side: 'front' }], { passage: 'lift' });
      add({ id: 'enlevement-haut', label: 'Enlèvement des pièces soudées', position: [5.3, 2.2, WELDING], size: [0.6, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } } as Entity);
      // One piece at a time under the torches: the gate opens when nobody is on the way there, nor there.
      add({ id: 'zone-soudure', label: 'Pièce avant la soudure', position: [-3.3, 0.65, WELDING], size: [1, 0.3, 0.6], color: '#4cd9ff', solid: false, mechanism: { type: 'zone', part: 'any' } } as Entity);
      put('or', 'soudure-occupee', 'Soudure occupée', [-4, SOUTH - 0.4], { backstage: true });
      put('not', 'soudure-libre', 'Soudure libre', [-3.6, SOUTH - 0.4], { backstage: true });
      put('kit:utility-post', 'borne-soudure', 'Borne de branchement', [-2.7, SOUTH - 0.3], {}, 2);
      put('kit:utility-post', 'borne-tri', 'Borne de branchement', [1.6, NORTH + 0.3]);
      add(board('panneau-atelier', 'Atelier des cubes', ['Au fond : percer, marquer, trier, emballer, cercler.', 'Au milieu : une pièce à la fois à la soudure.', 'Puis la balance, et l’élévateur vers le tapis du haut.', 'Borne du mur sud : la soudure ; bouton rouge : la ligne.', 'À droite : un bras passe les cubes d’un tapis à l’autre.'], [WEST + 0.085, 1.5, -0.6], '+x', 1.7));
      return entities;
    },
    links: [
      { from: 'zone-soudure', to: 'soudure-occupee', input: 'a' }, { from: 'soudure', to: 'soudure-occupee', input: 'b' },
      { from: 'soudure-occupee', to: 'soudure-libre' }, { from: 'soudure-libre', to: 'butee' },
    ],
  });
  let room = insertPrefab(insertPrefab(laid, 'pack-line', [0, 0, SORTING]), 'transfer-line', [0, 0, HANDING]);
  const packer = room.entities.find(entity => entity.model === 'carton-packer')!.id;
  room = { ...room, entities: room.entities.map(entity => entity.id === packer ? { ...entity, fittings: [{ kind: 'power', side: 'back' }, { kind: 'air', side: 'back' }, { kind: 'beacon' }] } as Entity : entity) };
  for (const [machine, kind, post] of [['soudure', 'power', 'borne-soudure'], ['soudure', 'extract', 'borne-soudure'], ['soudure', 'gas', 'borne-soudure'], [packer, 'power', 'borne-tri'], [packer, 'air', 'borne-tri']] as const) {
    const plugged = plug(room, machine, kind, post);
    if (typeof plugged === 'string') throw new Error(`${machine} ${kind} : ${plugged}`);
    room = plugged;
  }
  // R-01 can cut the welding at its post.
  const cut = withSupply(room, 'soudure', 'borne-soudure');
  if (typeof cut === 'string') throw new Error(`soudure : ${cut}`);
  // The red button on the scale stops the line in the middle, whatever else commands its machines.
  const stopped = withLineStop(cut, 'balance');
  if (typeof stopped === 'string') throw new Error(`balance : ${stopped}`);
  return stopped.room;
}

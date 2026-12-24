import { withCabinet, withInside, withSlot } from '../cabinet-inside';
import { withSupply } from '../fitting-supply';
import { usualFittings } from '../fitting-usual';
import { plug, type Fitting } from '../fittings';
import { withFault } from '../line-fault';
import { withGuard } from '../line-guard';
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
const [WEST, EAST, NORTH, SOUTH] = [-7, 10.4, -5.4, 7.2] as const;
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
      // What feeds the post of the south wall, that serves the machines before it.
      put('kit:dust-collector', 'depoussiereur', 'Dépoussiéreur', [-4.5, SOUTH - 0.7], {}, 2);
      put('kit:hydraulic-unit', 'centrale-huile', 'Centrale hydraulique', [-1.1, SOUTH - 0.6], {}, 2);
      put('kit:vacuum-unit', 'centrale-vide', 'Centrale de vide', [0.3, SOUTH - 0.6], {}, 2);
      // The vehicle of the cartons is unloaded at its charging station, plugged in like a machine.
      put('kit:utility-post', 'borne-agv', 'Borne de branchement', [9.4, SOUTH - 0.3], {}, 2);
      put('kit:agv-dock', 'charge-agv', 'Station de charge de l’AGV', [8.05, 5.7], {}, 2);
      add(board('panneau-atelier', 'Atelier des cubes', ['Au fond : percer, emballer, cercler, charger, filmer.', 'Au milieu : une pièce à la fois à la soudure.', 'Puis la balance, et l’élévateur vers le tapis du haut.', 'Borne du mur sud : la soudure ; bouton rouge : la ligne.', 'À droite : un bras change de tapis ; relancez le lavage.'], [WEST + 0.085, 1.5, -0.6], '+x', 1.7));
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
  // The cartons do not vanish at the end of their belt: an arm stacks them on a vehicle, that goes when it is full.
  const packed = room.entities.find(entity => entity.label === 'Enlèvement des cartons')!.id;
  const thing = (entity: object) => entity as unknown as Entity;
  room = { ...room, entities: [
    ...room.entities.filter(entity => entity.id !== packed).map(entity => (entity.mechanism?.type === 'part-source' && entity.assembly === room.entities.find(item => item.id === packer)!.assembly ? { ...entity, mechanism: { ...entity.mechanism, count: 24, every: 3 } } : entity)),
    thing({ id: 'bras-cartons', label: 'Bras de palettisation', position: [6.75, 0.65, SORTING], size: [0.6, 1.3, 0.6], color: '#e8792b', solid: true, model: 'stacker-arm', fittings: [{ kind: 'cabinet', side: 'back' }],
      mechanism: { type: 'part-arm', onto: ['agv-cartons'], seconds: 2.6, reach: 1.6, columns: 2, rows: 2, layers: 1 } }),
    thing({ id: 'agv-cartons', label: 'AGV des cartons', position: [8.05, 0.15, 0], size: [0.9, 0.3, 0.9], color: '#e8792b', solid: true, model: 'pallet-agv',
      route: { points: [[0, 0, SORTING], [0, 0, 1.4], [0, 0, 5]], mode: 'cycle', closed: true, speed: 1, dwell: 0, legs: [{ wait: 1, on: 'agv-plein' }, { wait: 0.5, on: 'filmeuse' }, { wait: 3 }] } }),
    thing({ id: 'filmeuse', label: 'Filmeuse', position: [8.05, 0.95, 1.4], size: [1.7, 1.9, 1.4], yaw: 1, color: '#6b7fb0', solid: true, model: 'pallet-wrapper', fittings: [{ kind: 'beacon' }],
      mechanism: { type: 'part-station', seconds: 5, passage: 'wrap', mark: 'film' } }),
    thing({ id: 'agv-plein', label: 'AGV plein sous le bras', position: [8.05, 0.8, SORTING], size: [1.2, 1.4, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'zone', vehicle: 'full' } }),
    thing({ id: 'dechargement', label: 'Déchargement des cartons', position: [8.05, 0.8, 5], size: [1.2, 1.4, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }),
  ] };
  // A guard before what cuts, a desk where the lots are made.
  const BEFORE: Record<string, Fitting[]> = { 'part-drill': [{ kind: 'guard' }], 'part-rounder': [{ kind: 'guard' }], 'laser-marker': [{ kind: 'desk' }] };
  room = { ...room, entities: room.entities.map(entity => (BEFORE[entity.model ?? ''] ? { ...entity, fittings: [...entity.fittings ?? [], ...BEFORE[entity.model!]!] } as Entity : entity)) };
  // Every machine has all the points it needs one day; only some are plugged.
  room = { ...room, entities: room.entities.map(entity => ({ ...entity, ...usualFittings(entity, entity.fittings) }) as Entity) };
  const rounder = room.entities.find(entity => entity.model === 'part-rounder')!.id;
  for (const [machine, kind, post] of [['depoussiereur', 'extract', 'borne-soudure'], ['centrale-huile', 'oil', 'borne-soudure'], ['centrale-huile', 'power', 'borne-soudure'], ['centrale-vide', 'vacuum', 'borne-soudure'], [rounder, 'oil', 'borne-soudure'], [rounder, 'power', 'borne-soudure'],['soudure', 'power', 'borne-soudure'], ['soudure', 'extract', 'borne-soudure'], ['soudure', 'gas', 'borne-soudure'], ['tapis-bas', 'power', 'borne-soudure'], ['balance', 'power', 'borne-soudure'], ['balance', 'data', 'borne-soudure'], ['charge-agv', 'power', 'borne-agv'], ['charge-agv', 'data', 'borne-agv'], [packer, 'power', 'borne-tri'], [packer, 'air', 'borne-tri']] as const) {
    const plugged = plug(room, machine, kind, post, post === 'borne-agv' ? 'floor' : 'high');
    if (typeof plugged === 'string') throw new Error(`${machine} ${kind} : ${plugged}`);
    room = plugged;
  }
  // The lane of the vehicle, and the bay where it is loaded.
  const lane = (id: string, points: [number, number][], look: object) => ({ id, profile: 'floor-line', points, ...look }) as unknown as NonNullable<Room['routes']>[number];
  room = { ...room, routes: [...room.routes ?? [],
    // Broken where the wrapping portal stands.
    ...([['ouest', 7.4], ['est', 8.7]] as const).flatMap(([side, x]) => [
      lane(`voie-agv-${side}`, [[x, SORTING + 0.75], [x, 0.4]], { color: 'blue', width: 0.06 }), lane(`voie-agv-${side}-2`, [[x, 2.4], [x, 5.7]], { color: 'blue', width: 0.06 }),
    ]),
  ] };
  // R-01 can cut the welding at its post.
  const cut = withSupply(room, 'soudure', 'borne-soudure');
  if (typeof cut === 'string') throw new Error(`soudure : ${cut}`);
  // The red button on the scale stops the line in the middle, whatever else commands its machines.
  const stopped = withLineStop(cut, 'balance');
  if (typeof stopped === 'string') throw new Error(`balance : ${stopped}`);
  // The washing breaks down now and then: R-01 starts it again.
  const washer = stopped.room.entities.find(entity => entity.model === 'wash-tunnel')!.id;
  const fault = withFault(stopped.room, washer, 30);
  if (typeof fault === 'string') throw new Error(`lavage : ${fault}`);
  // Its green button is in its cabinet, beside the breaker that cuts it: R-01 opens the door first.
  let opened: Room = fault.room;
  for (const step of [(now: Room) => withCabinet(now, washer, true, 'front'), (now: Room) => withInside(now, washer), (now: Room) => withSlot(now, washer, 'reset')]) {
    const next = step(opened);
    if (typeof next === 'string') throw new Error(`armoire du lavage : ${next}`);
    opened = next;
  }
  // Nobody goes near the torches while they burn.
  const guard = withGuard(opened, 'soudure');
  if (typeof guard === 'string') throw new Error(`soudure : ${guard}`);
  return guard.room;
}

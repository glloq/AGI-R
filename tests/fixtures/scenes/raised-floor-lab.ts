import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : sols surélevés » (PL-10b-3, docs/57 § 2.3b): a hall on the ground, a stage raised by
 * 30 cm (a ramp at its opening) and a control room raised by 75 cm (stairs at its door). The
 * switch of the control room lights the hall's lamp. A duct runs from the hall under the control
 * room's floor and comes out through a floor hatch that a switch of the hall opens (PL-10b-3b).
 */
export function raisedFloorPlan(): FloorPlanInput {
  const hall = ROOM_THEMES.corridor;
  const stage = ROOM_THEMES.meeting;
  const control = ROOM_THEMES.technical;
  return {
    version: 1, height: 2.8, wall: 0.15,
    rooms: [
      { id: 'hall', label: 'Hall', x: -4, z: -3, width: 5, depth: 6, theme: 'corridor', floor: hall.floor, ceiling: hall.ceiling, walls: hall.walls, lights: true },
      { id: 'estrade', label: 'Estrade', x: 1, z: -3, width: 4, depth: 3, theme: 'meeting', floor: stage.floor, ceiling: stage.ceiling, walls: stage.walls, lights: true, raise: 0.3 },
      { id: 'controle', label: 'Contrôle', x: 1, z: 0, width: 4, depth: 3, theme: 'technical', floor: control.floor, ceiling: control.ceiling, walls: control.walls, lights: true, raise: 0.75 },
    ],
    doors: [
      { id: 'passage-estrade', x: 1, z: -1.5, kind: 'passage', width: 1.2, height: 2.1 },
      { id: 'porte-controle', x: 1, z: 1.5, kind: 'door', width: 0.9, height: 1.9 },
      { id: 'passage-conduit', x: 1, z: 2.4, kind: 'crawl', width: 0.6, height: 0.34 },
    ],
    // Under the control room's floor (PL-10b-3b): out through a floor hatch, up its stairs.
    ducts: [{ id: 'conduit-sous-sol', points: [[-1.5, 2.4], [4.6, 2.4]], hatch: [false, true] }],
  };
}

export function raisedFloorLabRoom(): Room {
  return demoRoom(raisedFloorPlan(), 'raised-floor-lab', 'Plan : sols surélevés', {
    spawn: [-2.5, 0, 0],
    entities: room => {
      const { entities, put, add } = content(room);
      // On the control room's floor, 75 cm up (a palette piece is made on the ground).
      const lever = put('switch', 'interrupteur-controle', 'Interrupteur du contrôle', [4.4, 0.6]);
      lever.position = [lever.position[0], lever.position[1] + 0.75, lever.position[2]];
      put('lamp', 'voyant-hall', 'Voyant du hall', [-3.5, -2.4]);
      put('switch', 'interrupteur-trappe', 'Trappe du conduit', [-2.4, 2.4]);
      add(board('panneau-sols', 'Sols surélevés', ['Estrade : 30 cm, une rampe.', 'Contrôle : 75 cm, des marches,', 'ou le conduit sous son sol.'], [-1.5, 1.3, 2.92], '-z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-controle', to: 'voyant-hall' }, { from: 'interrupteur-trappe', to: 'plan-duct-conduit-sous-sol-hatch-2' }],
  });
}

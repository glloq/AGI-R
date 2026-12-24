// Complexe, the platforms of ZIA's storey (greg 2026-12-24: « retirer plateforme au premier », docs/178):
// the three jump blocks, the moving platform, the trap tiles over their hole, the springboard and the AGV
// that carries R-01. They left the map greg tests on; this part puts them back for their tests.
import { piece } from '../../../../src/content/demos/demo-kit';
import { platform, up, type ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { robot } from '../../../../src/content/maps/complexe/parties/99-robots-mobiles';
import type { Entity } from '../../../../src/content/room';

export const AGV = 'robot-agv';

export default {
  entities: ({ structure, add }) => {
    // Jumps (P-1, P-0): a step (small hop), a crate (charged jump), a landing (at the limit).
    for (const [id, label, x, h, style, edge] of [['saut-marche', 'Marche (12 cm)', 4.4, 0.12, 0, 0], ['saut-caisse', 'Caisse (30 cm)', 5.3, 0.3, 3, 0], ['saut-palier', 'Palier (48 cm)', 6.3, 0.48, 4, 2]] as const) {
      // PF-1 (docs/92): the landing on steel legs, blue; R-01 (38 cm) drives under its deck (42 cm).
      add(platform(id, label, [x, 2.9], { w: 0.6, d: 0.6, h, style, edge, ...(id === 'saut-palier' ? { mount: 2, tint: 2 } : {}) }));
    }
    // A moving platform (P-2, P-2b): R-01 drives on, it leaves to the east, then rises 30 cm northwards.
    add(platform('zia-plateforme-mobile', 'Plateforme mobile', [0.9, 3], { w: 0.8, d: 0.8, h: 0.07, style: 4, edge: 2 },
      { route: { points: [[2.6, 0, 0], [2.6, 0.3, -0.6]], mode: 'auto', speed: 0.5, dwell: 2, legs: [{ wait: 1 }, { speed: 0.3 }] } } as Partial<Entity>));
    // (Its cone, an object carried along, left with lot SORTIE-1: the storey at its « PC modeste »
    // budget once R-01 wears the trainee's straitjacket; the carrying stays checked on tests/fixtures/maps/complexe-v1.ts.)
    // Traps (P-3, P-3b): a hole into the dark in the south-west corner, three tiles over it, a
    // checkpoint north of it, the switch of two of the tiles.
    add(up(piece(structure, 'pit', 'zia-trou-noir', 'Trou noir', [1.4, 5.6], { size: [1.4, 0.1, 2.3] })));
    add(up(piece(structure, 'checkpoint', 'zia-reprise', 'Point de reprise', [1.4, 3.9])));
    for (const [id, label, z, trap] of [
      ['zia-piege-effondre', 'Dalle qui s’effondre', 4.8, { kind: 'collapse', after: 1, back: 4 }],
      ['zia-piege-signal', 'Dalle sur interrupteur', 5.6, { kind: 'signal', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
      ['zia-piege-apparait', 'Dalle qui apparaît', 6.4, { kind: 'appear', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
    ] as const) add(platform(id, label, [1.4, z], { w: 0.6, d: 0.6, h: 0.07, style: 1, edge: 2 }, { trap } as Partial<Entity>));
    add(up(piece(structure, 'switch', 'zia-interrupteur-piege', 'Interrupteur de la dalle', [2.7, 4])));
    // A springboard (P-4): R-01 driving on is thrown 1 m up.
    add(platform('zia-tremplin', 'Tremplin', [4.4, 5.6], { w: 0.7, d: 0.7, h: 0.07, style: 4, edge: 2 }, { spring: { height: 1 } } as Partial<Entity>));
    // The AGV waits at the south wall: get on it (a small charged jump) and it carries R-01 to the duct.
    add(up(robot('agv', AGV, 'AGV (monter dessus pour partir)', [2.9, 6.5], 1,
      { points: [[1.6, 0, 0]], mode: 'auto', speed: 0.6, dwell: 1.5 })));
  },
} satisfies ComplexePart;

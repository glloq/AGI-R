import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Lot ARMOIRE-1 (greg's note 71): an electrical cabinet whose door opens on three rotary switches of
 * three positions (0, I, II). Set as the diagram beside it says, its green light comes on and its
 * « Armoire réglée » signal is what the author links in « Orchestrer » (a door, a lift, a light).
 * Against a wall along x at local z = 0, front +z, like the door prefabs. Nothing hidden from the
 * author: the checks are logic blocks shown in the editor (backstage), listed in « Orchestrer ».
 */

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;

/** The positions of each switch, in order: the selector sends 1 for the first. */
export const CABINET_POSITIONS = ['0', 'I', 'II'] as const;
/** The setting that turns the light on: one position per switch, Q1 to Q3 (indices in CABINET_POSITIONS),
 * none on 0 where every switch starts. */
export const CABINET_CODE = [2, 1, 2] as const;

const SWITCH_X = [-0.24, 0, 0.24] as const;
const logic = (id: string, label: string, mechanism: Record<string, unknown>, x: number) =>
  part({ id, label, position: [x, 0.01, 0.55], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });
const text = (id: string, label: string, position: readonly number[], size: readonly number[], value: string, clue = false) =>
  part({ id, label, position, size, color: '#f2efe6', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: value, clue, reveal: 'always', frame: 'none' } });

export const electricCabinetPrefab: Prefab = {
  label: 'Armoire électrique à commutateurs',
  entities: [
    // The box: back, sides, roof and floor as walls, so the robot reaches into it once open.
    part({ id: 'body', label: 'Caisson de l’armoire', position: [0, 0.55, 0.16], size: [0.9, 1.1, 0.3], color: '#8f989d', solid: true,
      colliders: [
        { min: [0, 0, 0], max: [1, 1, 0.12] }, { min: [0, 0, 0], max: [0.04, 1, 1] }, { min: [0.96, 0, 0], max: [1, 1, 1] },
        { min: [0, 0.94, 0], max: [1, 1, 1] }, { min: [0, 0, 0], max: [1, 0.06, 1] },
      ] }),
    part({ id: 'door', label: 'Porte de l’armoire', position: [0, 0.53, 0.325], size: [0.86, 0.96, 0.03], color: '#a7b0b5', solid: true,
      mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '+y', toward: '+z' } } }),
    // The handle, low on the door (R-01 is 38 cm tall): a switch it presses (open, then closed).
    // The door tilts up on its top hinge, over the robot's head: it never blocks a switch.
    part({ id: 'handle', label: 'Poignée de l’armoire', position: [0, 0.16, 0.36], size: [0.2, 0.05, 0.05], color: '#2b3034', solid: false,
      mechanism: { type: 'switch', initial: false } }),
    // The warning plate and the light above the door, seen with it closed.
    text('plate', 'Plaque de l’armoire', [-0.22, 1.04, 0.313], [0.34, 0.07, 0.004], '⚡ 400 V'),
    part({ id: 'light', label: 'Voyant « armoire réglée »', position: [0.3, 1.04, 0.32], size: [0.06, 0.06, 0.03], color: '#3ad46a', solid: false,
      mechanism: { type: 'lamp' } }),
    // Inside, on the back plate: three rotary switches, their names painted above.
    ...SWITCH_X.flatMap((x, k) => [
      part({ id: `q${k + 1}`, label: `Commutateur Q${k + 1}`, position: [x, 0.5, 0.06], size: [0.14, 0.14, 0.06], color: '#d9a632', solid: false,
        mechanism: { type: 'selector', axis: 'z', labels: [...CABINET_POSITIONS] } }),
      text(`q${k + 1}-name`, `Nom de Q${k + 1}`, [x, 0.65, 0.033], [0.1, 0.05, 0.004], `Q${k + 1}`),
    ]),
    // The diagram, on the wall beside the cabinet: what to set.
    text('diagram', 'Schéma de l’armoire', [0.68, 0.7, 0.004], [0.3, 0.2, 0.004],
      CABINET_CODE.map((position, k) => `Q${k + 1} : ${CABINET_POSITIONS[position]}`).join('\n'), true),
    // The checks: each switch on its position, all three together.
    ...CABINET_CODE.map((position, k) => logic(`q${k + 1}-ok`, `Q${k + 1} sur ${CABINET_POSITIONS[position]}`, { type: 'compare', mode: 'equal', value: position + 1 }, -0.2 + k * 0.1)),
    logic('set', 'Armoire réglée', { type: 'and' }, 0.2),
  ],
  links: [
    { from: 'handle', to: 'door' },
    ...CABINET_CODE.map((_, k) => ({ from: `q${k + 1}`, to: `q${k + 1}-ok` })),
    ...(['a', 'b', 'c'] as const).map((input, k) => ({ from: `q${k + 1}-ok`, to: 'set', input })),
    { from: 'set', to: 'light' },
  ],
};

// Level 2, the store beside test 05: SIMONE, an old sequence machine at the size of R-01, for those
// who want it (greg, 2026-12-27: a real one, that R-01 presses with its head, in place of the mini-game,
// and nothing that holds the player back). Four big pads round a bay open to the door: two in front,
// one on each side. R-01 rolls in, SIMONE lights a sequence, R-01 pushes the pads in the same order.
// The Z-PET (docs/199) keeps her company on the north side: silent while she shows and listens, it dances when she is satisfied.
import { turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity, Room } from '../../room';
import { add as addTo, call, first, painted, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from '../niveau-1/commun';
import { form } from '../niveau-1/surfaces';
import { box, INK, NAVY, PAPER } from './commun';

/** Length of the first and of the last sequence. */
export const SIMONE = { from: 2, to: 5 } as const;
/** The bay, open to the east: x of the front pads' face, z of the side pads' faces, its middle, its mouth. */
const BAY = { x: 3.5, north: 11.7, south: 13.3, middle: 12.5, mouth: 4.35 } as const;
/** Depth of a pad out of its frame (m): how far the head pushes it in. */
const TRAVEL = 0.06;
/** How near the middle of R-01 comes to a pad's frame when its head pushes it (m): its radius and a little. */
const TOUCH = 0.3;
/** Height of the middle of her dial (m). */
const DIAL = 1.37;

interface Pad { readonly id: string; readonly label: string; readonly tint: string; readonly hertz: number; readonly at: readonly [number, number]; readonly size: readonly [number, number]; readonly way: readonly [number, number]; readonly zone: readonly [number, number, number, number]; readonly lamp: readonly [number, number] }
/** Seen from the door: left, front left, front right, right. `way`: where the pad sinks; `zone`: x and z it is pushed from; `lamp`: its quarter of the disc on the wall. */
export const PADS: readonly Pad[] = [
  { id: 'vert', label: 'verte', tint: '#0f5c28', hertz: 392, at: [3.98, BAY.south - TRAVEL / 2], size: [0.7, TRAVEL], way: [0, 1], zone: [3.72, 4.34, BAY.south - TOUCH, BAY.south], lamp: [0.2, DIAL + 0.2] },
  { id: 'rouge', label: 'rouge', tint: '#7c1712', hertz: 330, at: [BAY.x + TRAVEL / 2, 12.87], size: [TRAVEL, 0.7], way: [-1, 0], zone: [BAY.x, BAY.x + TOUCH, BAY.middle, BAY.south - TOUCH], lamp: [0.2, DIAL - 0.2] },
  { id: 'jaune', label: 'jaune', tint: '#8a6a00', hertz: 262, at: [BAY.x + TRAVEL / 2, 12.13], size: [TRAVEL, 0.7], way: [-1, 0], zone: [BAY.x, BAY.x + TOUCH, BAY.north + TOUCH, BAY.middle], lamp: [-0.2, DIAL - 0.2] },
  { id: 'bleu', label: 'bleue', tint: '#123a80', hertz: 196, at: [3.98, BAY.north + TRAVEL / 2], size: [0.7, TRAVEL], way: [0, -1], zone: [3.72, 4.34, BAY.north, BAY.north + TOUCH], lamp: [-0.2, DIAL + 0.2] },
];

/** The toy greg wanted here (2026-12-27), on a low stand that whoever comes in sees on the right. */
export const PET = { id: 'z-pet-reserve', x: 5, z: 9.4, stand: 0.24 } as const;
/** One clear note a pad, as the machine had. */
export const SIMONE_SOUNDS = Object.fromEntries(PADS.map(({ id, label, hertz }) => [`son-simone-${id}`, {
  label: `SIMONE · touche ${label}`, base: 'lamp', recipe: { pitch: 1, gain: 1, layers: [{ wave: 'triangle', from: hertz, to: hertz, seconds: 0.42, gain: 0.22, decay: 'hold' }, { wave: 'square', from: hertz * 2, to: hertz * 2, seconds: 0.3, gain: 0.025 }] },
}])) as NonNullable<NonNullable<Room['settings']>['soundLibrary']>;

/** State: 0 waits for someone, 1 shows, 2 listens, 3 is satisfied. */
const STATE = 'simone-etat', LENGTH = 'simone-longueur', RANK = 'simone-rang';
const note = (rank: number) => `simone-note-${rank + 1}`;
const RANKS = Array.from({ length: SIMONE.to }, (_, rank) => rank);
const is = (memory: string, value: number) => ({ memory, compare: 'equal', value }) as const;
const GROUP = '22 Simone';
const lit = (id: string): Step => ({ do: 'animate', entity: `simone-${id}`, tracks: [{ property: 'material.emission', keys: [{ t: 0, v: 3 }, { t: 0.42, v: 3 }, { t: 0.5, v: 0 }] }] }) as unknown as Step;
const moved = ({ id, way: [x, z] }: Pad, from: number, to: number): Step => ({ do: 'animate', entity: `simone-${id}`, tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [x * from, 0, z * from] }, { t: 0.1, v: [x * to, 0, z * to] }] }] }) as unknown as Step;

/** BLOCS-1 (docs/216): one block for the four pads, written with the green one; each call gives its lamp and its pad. */
const SHINE = { id: 'simone-eclat', lamp: 'voyant', pad: 'touche' } as const;
const lampOf = (id: string) => `simone-voyant-${id}`;
const shine = (id: string): Step => ({ do: 'call', reaction: SHINE.id, ...(id === PADS[0]!.id ? {} : { with: [{ param: SHINE.lamp, entity: lampOf(id) }, { param: SHINE.pad, entity: `simone-${id}` }] }) }) as Step;

export default {
  memories: [
    { id: STATE, label: 'SIMONE : ce qu’elle fait', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: LENGTH, label: 'SIMONE : longueur de la séquence', kind: 'counter', min: SIMONE.from, max: SIMONE.to, initial: SIMONE.from },
    { id: RANK, label: 'SIMONE : touches justes à la suite', kind: 'counter', min: 0, max: SIMONE.to, initial: 0 },
    ...RANKS.map(rank => ({ id: note(rank), label: `SIMONE : touche ${rank + 1} de la séquence`, kind: 'counter' as const, min: 0, max: PADS.length - 1, initial: 0 })),
  ],
  entities: ({ put, add }) => {
    const shell = '#23272c';
    // ---- Her body, open to the door, and her dial: the frames behind the pads stop R-01 where its head has pushed them in.
    put('kit:simon-cabinet', 'simone', 'SIMONE', [3.72, BAY.middle], { position: [3.72, 0.96, BAY.middle], size: [1.24, 1.92, 2.2], color: shell }, 1);
    add(
      ...PADS.map(({ id, label, tint, at, size }) => box(`simone-${id}`, `Touche ${label}`, [at[0], 0.27, at[1]], [size[0], 0.44, size[1]], tint, { solid: false })),
      // ---- Her face on the wall: the same four colours, seen from the door.
      ...PADS.map(({ id, label, tint, lamp: [dz, y] }) => ({ ...box(`simone-voyant-${id}`, `Voyant ${label}`, [3.165, y, BAY.middle + dz], [0.03, 0.34, 0.34], tint, { solid: false }), mechanism: { type: 'lamp' }, soundCues: { lamp: `son-simone-${id}` } }) as unknown as Entity),
      sign('simone-nom', 'SIMONE', [3.19, DIAL, BAY.middle], 'east', [0.5, 0.13], { background: shell, color: '#ffffff' }),
      sign('simone-plaque', 'SIMONE A FORMÉ 17 STAGIAIRES.\nELLE N’EN RECONNAÎT AUCUN.', [3.115, 2.14, BAY.middle], 'east', [1.9, 0.3], { background: PAPER, color: INK }),
      sign('simone-regle', 'REGARDEZ. PUIS POUSSEZ AVEC LA TÊTE.', [3.14, 0.7, BAY.middle], 'east', [2, 0.18], { background: NAVY }),
      { ...painted('sol-simone', 'ICI', [5.1, BAY.middle], [0.6, 0.3], '#ffffff'), yaw: 1 } as Entity,
      // ---- The Z-PET on its stand.
      form('z-pet-socle', 'Socle du Z-PET', 'plinth', { w: 0.62, h: PET.stand, d: 0.5 }, [PET.x, PET.stand / 2, PET.z], '#5a3d66', { solid: true, surface: undefined } as Partial<Entity>),
      sign('z-pet-nom', 'Z-PET · NE PAS NOURRIR', [PET.x, PET.stand / 2, PET.z + 0.236], 'south', [0.52, 0.12], { background: PAPER, color: INK }),
      zone('zone-simone', 'Zone · devant SIMONE', [4.9, 0.5, BAY.middle], [1.2, 1, 1.5]),
      zone('zone-simone-loin', 'Zone · la réserve', [5, 0.5, 11.25], [3.8, 1, 5.3]),
      ...PADS.map(({ id, label, zone: [x0, x1, z0, z1] }) => zone(`zone-simone-${id}`, `Zone · touche ${label}`, [(x0 + x1) / 2, 0.5, (z0 + z1) / 2], [x1 - x0, 1, z1 - z0])),
    );
    put('z-pet', PET.id, 'Z-PET', [PET.x, PET.z], { position: [PET.x, PET.stand + 0.155, PET.z], mechanism: { type: 'z-pet', range: 2.5 } } as Partial<Entity>);
  },
  reactions: [
    { id: 'simone-bonjour', label: 'SIMONE : ZIA la présente', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-simone' }],
      do: [zia('Voici SIMONE, retraitée. Elle répète. Vous aussi, si vous y tenez : rien ne vous y oblige.', 'neutral'),
        { do: 'say', text: 'Regardez la séquence, puis poussez les touches avec la tête, dans le même ordre.', seconds: 7 }] },
    { id: 'z-pet-silence', label: 'Z-PET : se tait pendant que SIMONE montre et écoute', group: GROUP, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ memory: STATE, compare: 'at-least', value: 1 }, { memory: STATE, compare: 'at-most', value: 2 }] } }],
      do: [{ do: 'z-pet', entity: PET.id, order: 'sleep' }] },
    { id: 'z-pet-reveil', label: 'Z-PET : SIMONE s’est rendormie', group: GROUP, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [is(STATE, 0)] } }], do: [{ do: 'z-pet', entity: PET.id, order: 'wake' }] },
    { id: 'simone-debut', label: 'SIMONE : une nouvelle séquence', group: GROUP, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-simone', is: true }, is(STATE, 0)] } }],
      do: [set(STATE, 1), set(LENGTH, SIMONE.from), ...RANKS.map(rank => ({ do: 'choose', by: 'random', cases: PADS.map((_, k) => ({ steps: [set(note(rank), k)] })) }) as unknown as Step), wait(2), call('simone-montre')] },
    { id: 'simone-montre', label: 'SIMONE : montre sa séquence', group: GROUP, when: [], rerun: 'restart',
      do: [set(STATE, 1), set(RANK, 0), wait(0.7),
        ...RANKS.map(rank => when([{ memory: LENGTH, compare: 'at-least', value: rank + 1 }], [...PADS.map(({ id }, k) => when([is(note(rank), k)], [shine(id)])), wait(0.68)])),
        set(STATE, 2)] },
    { id: SHINE.id, label: 'Bloc SIMONE : une touche s’allume et chante', group: GROUP, when: [], rerun: 'restart',
      params: [{ id: SHINE.lamp, label: 'Voyant', entity: lampOf(PADS[0]!.id) }, { id: SHINE.pad, label: 'Touche', entity: `simone-${PADS[0]!.id}` }],
      do: [turnOn(lampOf(PADS[0]!.id)), lit(PADS[0]!.id), wait(0.42), turnOff(lampOf(PADS[0]!.id))] },
    ...PADS.flatMap((pad, k): NonNullable<NiveauPart['reactions']>[number][] => [
      { id: `simone-appui-${pad.id}`, label: `SIMONE : la tête pousse la touche ${pad.label}`, group: GROUP, when: [{ on: 'turns-on', entity: `zone-simone-${pad.id}` }], rerun: 'restart',
        do: [moved(pad, 0, TRAVEL), when([{ memory: STATE, compare: 'at-least', value: 2 }], [shine(pad.id)], [{ do: 'sound', cue: 'click' }]),
          when([is(STATE, 2)], [first(RANKS.map(rank => [[is(RANK, rank), is(note(rank), k)], [addTo(RANK), call('simone-juste')]] as const), [call('simone-faux')])])] },
      { id: `simone-relache-${pad.id}`, label: `SIMONE : la touche ${pad.label} remonte`, group: GROUP, when: [{ on: 'turns-off', entity: `zone-simone-${pad.id}` }], rerun: 'restart', do: [moved(pad, TRAVEL, 0)] },
    ]),
    { id: 'simone-juste', label: 'SIMONE : la séquence est complète ?', group: GROUP, when: [],
      do: [when([{ a: { memory: RANK }, compare: 'at-least', b: { memory: LENGTH } }], [
        when([{ memory: LENGTH, compare: 'at-least', value: SIMONE.to }], [set(STATE, 3), wait(0.6), call('simone-gagne')], [set(STATE, 1), wait(0.6), addTo(LENGTH), call('simone-montre')])])] },
    { id: 'simone-faux', label: 'SIMONE : mauvaise touche, elle recommence', group: GROUP, when: [],
      do: [set(STATE, 1), wait(0.5), { do: 'sound', cue: 'error' }, wait(0.8), call('simone-montre')] },
    { id: 'simone-gagne', label: 'SIMONE : satisfaite', group: GROUP, when: [],
      do: [...[0, 1, 2, 3, 0, 1, 2, 3].flatMap(k => [shine(PADS[k]!.id), wait(0.16)]), wait(0.4), { do: 'sound', cue: 'success' }, { do: 'say', text: 'SIMONE EST FIÈRE DE VOUS', seconds: 5, style: 'party' }, { do: 'z-pet', entity: PET.id, order: 'wake', gesture: 'dance' }, wait(1.5),
        zia('Dix-huit stagiaires. Elle vous aura oublié dans une minute. Profitez-en.', 'neutral')] },
    { id: 'simone-depart', label: 'SIMONE : R-01 s’en va, elle se rendort', group: GROUP, when: [{ on: 'turns-off', entity: 'zone-simone-loin' }],
      do: [{ do: 'stop-reaction', reaction: 'simone-montre' }, { do: 'stop-reaction', reaction: 'simone-debut' }, { do: 'stop-reaction', reaction: 'simone-faux' }, { do: 'stop-reaction', reaction: 'simone-juste' }, set(STATE, 0)] },
  ],
} satisfies NiveauPart;

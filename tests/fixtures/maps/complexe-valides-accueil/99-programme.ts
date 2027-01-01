// Complexe, the modular logic of Orchestrer (lot ORCH-M, docs/173): on the hall's west wall, the foot
// pedal before the test controls starts a small programme. It draws a number, adds the notch of the lever
// and lights no lamp, one or both by cases; for both, a block makes them blink until it has counted enough.
// To try it: drive onto the pedal, set the lever higher (E), drive onto the pedal again. The sign and the messages
// show the numbers (VALEURS-1). The lamps flash in turn while it draws: one block with parameters (BLOCS-1). In Orchestrer: the puzzle « Programme ».
import type { Entity } from '../../../../src/content/room';
import { turnGroup, turnOff, turnOn } from '../../../../src/content/demos/demo-kit';
import { onWestWall, ACTUATOR_WALL } from './99-actionneurs';
import { WALL, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const PROGRAMME = { sign: 'programme-affiche', lamps: ['programme-voyant-1', 'programme-voyant-2'], draw: 'programme-tirage', total: 'programme-total', blinks: 'programme-eclats' } as const;
const [one, two] = PROGRAMME.lamps;
/** BLOCS-1 (docs/216): one block, called once for each lamp while the number is drawn, longer for the second. */
export const FLASH = { id: 'programme-eclair', lamp: 'eclair-voyant', time: 'eclair-duree' } as const;
/** GROUPES-1 (docs/215): the two lamps under one name, commanded together four times. */
const LAMPS = { id: 'programme-voyants', label: 'Voyants du programme', members: [...PROGRAMME.lamps] };
const atLeast = (value: number) => ({ mode: 'all', terms: [{ memory: PROGRAMME.total, compare: 'at-least', value }] }) as const;

export default {
  entities: ({ add }) => {
    PROGRAMME.lamps.forEach((id, index) => {
      const lamp: Entity = onWestWall('lamp', id, `Voyant ${index + 1} du programme`, 2.5 + index * 0.4, 0.78);
      add(lamp);
    });
    // VALEURS-1 (docs/214): the sign above the lamps shows two memories, painted again at each draw.
    add({
      id: PROGRAMME.sign, label: 'Affiche du programme', position: [WALL / 2 + 0.011, 1.05, 2.7], size: [0.02, 0.2, 0.7], color: '#1d2b33', solid: false, shape: 'box',
      mechanism: { type: 'decal', facing: '+x', content: 'text', text: `TIRAGE : {${PROGRAMME.draw}}\nTOTAL : {${PROGRAMME.total}}`,
        textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' },
    } as Entity);
  },
  objectGroups: [LAMPS],
  memories: [
    { id: PROGRAMME.draw, label: 'Tirage du programme', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: PROGRAMME.total, label: 'Total du programme', kind: 'counter', min: 0, max: 99, initial: 0 },
    { id: PROGRAMME.blinks, label: 'Éclats du programme', kind: 'counter', min: 0, max: 9, initial: 0 },
  ],
  reactions: [
    { id: 'programme-lancer', label: 'Programme : tirer, ajouter le levier, choisir', group: 'Programme', when: [{ on: 'turns-on', entity: ACTUATOR_WALL.pedal }], rerun: 'restart', do: [
      turnGroup(LAMPS, false),
      { do: 'calc', memory: PROGRAMME.draw, a: { random: [1, 3] } },
      { do: 'calc', memory: PROGRAMME.total, a: { memory: PROGRAMME.draw }, op: 'add', b: { entity: ACTUATOR_WALL.lever } },
      { do: 'call', reaction: FLASH.id, wait: true },
      { do: 'call', reaction: FLASH.id, wait: true, with: [{ param: FLASH.lamp, entity: two }, { param: FLASH.time, value: 0.5 }] },
      { do: 'choose', by: 'first', cases: [
        { if: atLeast(4), steps: [{ do: 'call', reaction: 'programme-gagne', wait: true }] },
        { if: atLeast(3), steps: [turnOn(one), { do: 'say', text: `Total {${PROGRAMME.total}} : un voyant. Montez le levier.`, seconds: 3 }] },
      ], else: [{ do: 'say', text: `Total {${PROGRAMME.total}} : aucun voyant. Montez le levier.`, seconds: 3 }] },
    ] },
    { id: FLASH.id, label: 'Bloc : un voyant s’allume un instant', group: 'Programme', when: [], rerun: 'restart',
      params: [{ id: FLASH.lamp, label: 'Voyant', entity: one }, { id: FLASH.time, label: 'Durée (s)', value: 0.2 }],
      do: [turnOn(one), { do: 'wait', seconds: 0.2, from: { param: FLASH.time } }, turnOff(one)] },
    { id: 'programme-gagne', label: 'Bloc : les deux voyants clignotent', group: 'Programme', when: [], rerun: 'restart', do: [
      { do: 'set-memory', memory: PROGRAMME.blinks, value: 0 },
      { do: 'repeat', times: 'forever', until: { mode: 'all', terms: [{ memory: PROGRAMME.blinks, compare: 'at-least', value: 4 }] }, steps: [
        turnGroup(LAMPS, true), { do: 'wait', seconds: 0.3 }, turnGroup(LAMPS, false), { do: 'wait', seconds: 0.2 },
        { do: 'add-memory', memory: PROGRAMME.blinks, value: 1 },
      ] },
      turnGroup(LAMPS, true),
      { do: 'sound', cue: 'success' },
      { do: 'choose', by: 'turn', cases: ['Deux voyants : programme réussi.', 'Encore les deux voyants !'].map(text => ({ steps: [{ do: 'say', text, seconds: 3 }] })) },
    ] },
    { id: 'programme-secret', label: 'Combinaison : levier et sélecteur, R-01 replié', group: 'Programme', once: true,
      when: [{ on: 'becomes-true', if: { mode: 'all', terms: [
        { is: true, group: { mode: 'all', terms: [{ entity: ACTUATOR_WALL.lever, compare: 'at-least', value: 2 }, { entity: ACTUATOR_WALL.selector, compare: 'at-least', value: 2 }] } },
        { robot: 'compact', is: true },
      ] } }],
      do: [{ do: 'say', text: 'Combinaison trouvée.', seconds: 3 }] },
  ],
} satisfies ComplexePart;

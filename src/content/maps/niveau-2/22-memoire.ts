// Level 2, room 22, test 05: the memory of R-01. It is given its camera (one picture, a new one
// replaces it), then: a row of signs to give back at the desk, a display where one piece changes
// behind a shutter, and the memory console (three, four, then five signals). In any order for the
// console; a mistake costs nothing.
import { turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { add as addTo, call, first, painted, poster, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from '../niveau-1/commun';
import { cladding, symbol } from '../niveau-1/surfaces';
import { box, INK, INSPECTION, NAVY, PAPER, ROOMS, YELLOW } from './commun';

/** The buttons of the desk, from left to right for R-01 who faces them looking south (so east to west). */
export const SIGNS = ['circle', 'triangle', 'star', 'square', 'bolt', 'cross'] as const;
type Sign = (typeof SIGNS)[number];
const TINT: Readonly<Record<Sign, string>> = { circle: '#d8452e', triangle: '#3f9a4a', star: '#c9992e', square: '#2f7fd0', bolt: '#7d5ba6', cross: '#1d2730' };
/** What the board shows, in the order it is read (R-01 faces east: north to south). */
export const MOTIF: readonly Sign[] = ['star', 'cross', 'circle', 'bolt', 'triangle'];

/** The desk: its middle, its height. */
const DESK = { x: 13.9, z: 13.5, top: 0.72 } as const;
export const buttonX = (k: number) => DESK.x + 1 - k * 0.4;

/** The display: six places, 1 to 6 from left to right for R-01 who faces them looking west (so south to north); the piece of the fourth one is replaced behind the shutter. */
const DISPLAY = { x: 7.36, z: 9.9, top: 0.3 } as const;
export const CHANGED = 4;
const placeZ = (rank: number) => DISPLAY.z + 1.05 - (rank - 1) * 0.42;
const PIECES = [
  ['sphere', { r: 0.13 }, '#d8452e'], ['cylinder', { r: 0.11, h: 0.26, n: 16 }, '#2f7fd0'], ['prism', { r: 0.15, h: 0.24, n: 3 }, '#3f9a4a'],
  ['cone', { r: 0.13, h: 0.26 }, '#e98a3c'], ['cylinder', { r: 0.13, h: 0.18, n: 6 }, '#7d5ba6'], ['cylinder', { r: 0.15, h: 0.22, n: 4 }, '#c9992e'],
] as const;

/** The memory console: lengths of the first and last sequences. At the level « Facile » a signal lasts 0.8 s, its dark included. */
export const SIMON = { from: 3, to: 5, seed: 4107 } as const;

/** A sign pressed at the desk: the next one of the row, or everything again. */
const press = (name: Sign): Step[] => {
  const ranks = MOTIF.flatMap((item, k) => (item === name ? [k] : []));
  const wrong: Step[] = [set('motif-rang', 0), ...MOTIF.map((_, k) => turnOff(`motif-voyant-${k + 1}`)), addTo('motif-erreurs'), { do: 'sound', cue: 'error' }, call('motif-erreur')];
  const right = (rank: number): Step[] => [addTo('motif-rang'), turnOn(`motif-voyant-${rank + 1}`), { do: 'sound', cue: 'click' }];
  return [when([{ memory: 'motif-pass', is: false }], ranks.length ? [first(ranks.map(rank => [[{ memory: 'motif-rang', compare: 'equal', value: rank }], right(rank)] as const), wrong)] : wrong)];
};
const TESTS = ['motif-pass', ...(INSPECTION ? ['inspection-pass'] : []), 'simon-pass'];

export default {
  memories: [
    { id: 'photo-donnee', label: 'Test 05 : l’appareil photo est installé', kind: 'flag', initial: false },
    { id: 'photo-capture', label: 'Test 05 : une photo a été prise', kind: 'flag', initial: false },
    { id: 'motif-rang', label: 'Test 05 : symboles justes à la suite', kind: 'counter', min: 0, max: MOTIF.length, initial: 0 },
    { id: 'motif-erreurs', label: 'Test 05 : erreurs au pupitre', kind: 'counter', min: 0, max: 999, initial: 0 },
    { id: 'motif-pass', label: 'Test 05 A : la combinaison est restituée', kind: 'flag', initial: false },
    { id: 'presentoir-vu', label: 'Test 05 B : le présentoir a été observé', kind: 'flag', initial: false },
    { id: 'inspection-lancee', label: 'Test 05 B : une pièce a changé', kind: 'flag', initial: false },
    { id: 'inspection-pass', label: 'Test 05 B : le changement est trouvé', kind: 'flag', initial: false },
    { id: 'simon-pass', label: 'Test 05 : la borne est qualifiée', kind: 'flag', initial: false },
    { id: 'test05-pass', label: 'Test 05 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ put, add }) => {
    // ---- The partition: what is behind it is out of sight from the desk and from the console.
    add(
      box('cloison-memoire', 'Cloison centrale', [10, 0.9, 9.8], [0.12, 1.8, 3.6], '#cfc8bb'),
      sign('planche-a', 'A · À RETENIR, DE GAUCHE À DROITE', [9.93, 1.2, 9.8], 'west', [2.9, 0.24], { background: NAVY }),
      box('motif-fond', 'Panneau des symboles', [9.935, 0.7, 9.8], [0.01, 0.5, 2.3], '#fdfdf8', { solid: false }),
      ...MOTIF.map((name, k) => symbol(`motif-${k + 1}`, `Symbole ${k + 1}`, name, [9.925, 0.7, 9.8 - 0.84 + k * 0.42], 'west', 0.34, TINT[name])),
      sign('cloison-dos', 'CONCENTREZ-VOUS', [10.07, 1.25, 9.8], 'east', [2.6, 0.3], { background: '#6e6483' }),
    );
    // ---- The desk, south-east: six buttons in front of R-01, one lamp a sign.
    add(
      box('pupitre-memoire', 'Pupitre de restitution', [DESK.x, DESK.top / 2, DESK.z], [2.7, DESK.top, 0.5], '#8e8a80'),
      sign('pupitre-titre', 'RESTITUEZ LA COMBINAISON A', [DESK.x, 1.42, 13.915], 'north', [2.7, 0.24], { background: NAVY }),
      ...SIGNS.map((name, k) => symbol(`touche-symbole-${name}`, 'Symbole du bouton', name, [buttonX(k), 0.56, DESK.z - 0.258], 'north', 0.24, TINT[name])),
      ...SIGNS.map((name, k) => box(`touche-fond-${name}`, 'Fond du symbole', [buttonX(k), 0.56, DESK.z - 0.252], [0.28, 0.28, 0.006], '#fdfdf8', { solid: false })),
      { ...painted('sol-pupitre', 'RESTITUTION', [DESK.x, 12.35], [1.7, 0.26], '#ffffff'), yaw: 2 },
      zone('zone-pupitre', 'Zone · pupitre de restitution', [DESK.x, 0.5, 12.6], [3, 1, 1.6]),
      zone('zone-coin', 'Zone · derrière la cloison', [8.5, 0.5, 9.8], [2.7, 1, 3.4]),
    );
    SIGNS.forEach((name, k) => put('kit:wall-button', `touche-${name}`, `Bouton « ${{ circle: 'rond', triangle: 'triangle', star: 'étoile', square: 'carré', bolt: 'éclair', cross: 'croix' }[name]} »`, [buttonX(k), DESK.z - 0.275],
      { position: [buttonX(k), 0.32, DESK.z - 0.275], size: [0.13, 0.13, 0.05], color: TINT[name], mechanism: { type: 'timed-button', seconds: 0.4 } }, 2));
    MOTIF.forEach((_, k) => put('kit:signal-lamp', `motif-voyant-${k + 1}`, `Voyant ${k + 1} de la combinaison`, [DESK.x + 0.6 - k * 0.3, DESK.z], { position: [DESK.x + 0.6 - k * 0.3, DESK.top + 0.08, DESK.z], mechanism: { type: 'lamp' } }));
    // ---- The display and its shutter.
    if (INSPECTION) {
      add(
        box('presentoir', 'Présentoir', [DISPLAY.x, DISPLAY.top / 2, DISPLAY.z], [0.56, DISPLAY.top, 3.1], '#b9b2a4'),
        sign('planche-b', 'B · SIX PIÈCES CONFORMES', [7.085, 1.25, DISPLAY.z], 'east', [2.9, 0.24], { background: NAVY }),
        ...PIECES.map((_, k) => sign(`place-${k + 1}`, String(k + 1), [DISPLAY.x + 0.286, 0.18, placeZ(k + 1)], 'east', [0.18, 0.18], { background: PAPER, color: INK })),
        // Shut, the shutter hides the six places; it waits above them.
        { id: 'rideau', label: 'Rideau du présentoir', position: [DISPLAY.x + 0.25, 1.62, DISPLAY.z], size: [0.04, 0.62, 3.1], color: '#6e6483', solid: true, surface: { material: 'corrugated', tint: '#6e6483' }, mechanism: { type: 'door', travel: [0, -1.01, 0], seconds: 0.7 } } as unknown as Entity,
        box('rideau-coffre', 'Coffre du rideau', [DISPLAY.x + 0.25, 1.98, DISPLAY.z], [0.2, 0.14, 3.2], '#4f4860', { solid: false }),
      );
      PIECES.forEach(([shape, params, tint], k) => {
        const height = 'h' in params ? params.h : params.r * 2, wide = params.r * 2;
        const thing = (id: string, y: number, extra: object = {}) => ({ id, label: `Pièce ${k + 1}`, position: [DISPLAY.x, y, placeZ(k + 1)], size: [wide, height, wide], color: tint, solid: false, model: 'block', form: { shape, params: { ...params } }, surface: { material: 'plaster', tint }, ...extra }) as unknown as Entity;
        if (k + 1 !== CHANGED) { add(thing(`piece-${k + 1}`, DISPLAY.top + height / 2)); return; }
        // This one sinks into the display while another rises: two doors, so a saved game keeps them.
        add(thing(`piece-${k + 1}`, DISPLAY.top + height / 2, { mechanism: { type: 'door', travel: [0, -height - 0.02, 0], seconds: 0.3 } }));
        add({ ...thing(`piece-${k + 1}-bis`, DISPLAY.top - 0.14, { mechanism: { type: 'door', travel: [0, 0.26, 0], seconds: 0.3 } }), size: [0.24, 0.24, 0.24], color: '#3aa7a0', form: { shape: 'box', params: { w: 0.24, h: 0.24, d: 0.24 } }, surface: { material: 'plaster', tint: '#3aa7a0' } } as unknown as Entity);
      });
    }
    // ---- The memory console, north-east: a compact G0 terminal on its stand.
    add(box('borne-socle', 'Socle de la borne', [15.3, 0.2, 8.6], [0.6, 0.4, 0.6], '#2c6b55'),
      { id: 'borne-memoire', label: 'Borne de mémoire séquentielle', position: [15.3, 0.6055, 8.6], size: [0.36144, 0.411, 0.445405], color: '#e8508e', solid: true, yaw: 3, model: 'arcade-cabinet',
        mechanism: { type: 'terminal', prompt: 'Reproduire la séquence', answers: ['séquence'], hint: 'Trois signaux, puis quatre, puis cinq. Une erreur montre la séquence à nouveau.',
          grid: { generation: 'g0', game: 'sequence', size: 3, seed: SIMON.seed, from: SIMON.from, goal: SIMON.to, lives: 9 } } } as unknown as Entity,
      sign('borne-titre', 'MÉMOIRE SÉQUENTIELLE', [15.915, 1.26, 8.6], 'west', [2.2, 0.24], { background: '#143727', color: '#8dffc0' }),
      sign('borne-agrement', 'Dispositif de qualification agréé.\nToute ressemblance avec un jeu\nest fortuite.', [15.915, 1.57, 8.6], 'west', [2.2, 0.34], { background: PAPER, color: INK }));
    put('kit:signal-lamp', 'voyant-borne', 'Voyant de la borne', [15.3, 9.15], { position: [15.62, 0.08, 9.15], mechanism: { type: 'lamp' } });
    // ---- The room.
    put('kit:tambour-cabinet', 'armoire-memoire-1', 'Armoire : souvenirs classés', [7.7, 13.6], {}, 2);
    put('kit:tambour-cabinet', 'armoire-memoire-2', 'Armoire : souvenirs égarés', [8.8, 13.6], {}, 2);
    put('kit:plant-snake', 'plante-memoire', 'Plante (se souvient de l’eau)', [15.68, 13.65]);
    put('kit:office-chair', 'fauteuil-memoire', 'Fauteuil', [15.55, 12.4], {}, 3);
    const violet = ['plaster', '#9c93ae'] as const;
    add(
      cladding('bande-est', 'Bandeau', ROOMS.memoire, 'east', [7.08, 13.92], [0.95, 1.12], violet),
      cladding('bande-nord-1', 'Bandeau', ROOMS.memoire, 'north', [7.08, 10.33], [0.95, 1.12], violet),
      cladding('bande-nord-2', 'Bandeau', ROOMS.memoire, 'north', [11.97, 15.92], [0.95, 1.12], violet),
      cladding('bande-sud-1', 'Bandeau', ROOMS.memoire, 'south', [7.08, 10.43], [0.95, 1.12], violet),
      cladding('bande-sud-2', 'Bandeau', ROOMS.memoire, 'south', [12.07, 15.92], [0.95, 1.12], violet),
      sign('test-05', 'TEST 05 · MÉMOIRE', [13.9, 2.7, 7.085], 'south', [3, 0.42], { background: NAVY }),
      sign('test-05-regle', 'A : symboles. B : pièces.\nBorne : séquence.', [13.9, 2.28, 7.085], 'south', [3, 0.32], { background: PAPER, color: INK }),
      sign('fleche-coin', '← A et B, derrière la cloison', [10.07, 1.62, 9.8], 'east', [2.6, 0.2], { background: YELLOW, color: INK }),
      poster('affiche-memoire-1', 'agir-donees', [8.6, 1.85, 7.085], 'south'),
      poster('affiche-memoire-2', 'agir-logique', [8.2, 1.95, 13.915], 'north'),
      poster('affiche-memoire-3', 'agir-idee', [15.915, 1.85, 11.4], 'west'),
    );
  },
  dialogues: INSPECTION ? [{
    id: 'inspection', label: 'Test 05 B : quelle place a changé',
    nodes: [
      { kind: 'start', id: 'debut', next: 'question' },
      { kind: 'choice', id: 'question', text: 'Une pièce du présentoir B a été remplacée. À quelle place ?', choices: [2, 3, 4, 5].map(rank => ({ label: `Place ${rank}`, ...(rank === CHANGED ? { next: 'juste', send: 'inspection-juste' } : { next: 'faux' }) })) },
      { kind: 'say', id: 'faux', channel: 'phone', mood: 'neutral', text: 'Cette pièce est conforme. Comparez avec votre photographie : elle a été prise pour cela.', next: 'pause' },
      { kind: 'wait', id: 'pause', seconds: 2, look: 'scanning', next: 'question' },
      { kind: 'say', id: 'juste', channel: 'phone', mood: 'neutral', text: 'Exact. La pièce d’origine donnait satisfaction. Elle a été remplacée pour cette raison.', next: 'fin' },
      { kind: 'end', id: 'fin' },
    ],
  }] : [],
  links: [{ from: 'borne-memoire', to: 'voyant-borne' }],
  reactions: [
    { id: 'memoire-debut', label: 'Test 05 : l’appareil photo', group: '22 Test 05', once: true, when: [{ on: 'turns-on', entity: 'zone-memoire' }],
      do: [wait(0.6), { do: 'capability', capability: 'camera', op: 'grant' }, { do: 'sound', cue: 'insert' }, set('photo-donnee', true),
        zia('Votre mémoire a été étendue à une photographie. Merci de ne pas photographier n’importe quoi.', 'neutral'),
        { do: 'say', text: 'Vue du robot, puis bouton photo. La nouvelle photo remplace l’ancienne ; un clic sur la vignette l’agrandit.', seconds: 9 }, wait(7),
        zia('Exercice A : retenez les symboles derrière la cloison, puis restituez-les au pupitre. La borne, elle, vous attend quand vous voulez.', 'neutral')] },
    { id: 'photo-capture', label: 'Une photo est prise', group: '22 Test 05', once: true, when: [{ on: 'stat-reaches', stat: 'photos', compare: 'at-least', value: 1 }], do: [set('photo-capture', true)] },
    ...SIGNS.map(name => ({ id: `touche-${name}`, label: `Pupitre : ${name}`, group: '22 Test 05', rerun: 'queue' as const, when: [{ on: 'activated' as const, entity: `touche-${name}` }], do: press(name) })),
    { id: 'motif-erreur', label: 'Bloc : erreur au pupitre', group: '22 Test 05', when: [], rerun: 'ignore',
      do: [first([
        [[{ memory: 'motif-erreurs', compare: 'at-most', value: 1 }], [zia('Non conforme. La combinaison est à reprendre depuis le premier symbole.', 'neutral')]],
        [[{ memory: 'motif-erreurs', compare: 'at-most', value: 3 }], [zia('Non conforme. Vous disposez d’un appareil photo. C’est un indice.', 'neutral')]],
      ], [zia('Non conforme. Les symboles n’ont pas bougé. Vous, si.', 'neutral')]), wait(4)] },
    { id: 'motif-pass', label: 'Test 05 A réussi', group: '22 Test 05', once: true, when: [{ on: 'memory-reaches', memory: 'motif-rang', compare: 'at-least', value: MOTIF.length }],
      do: [set('motif-pass', true), { do: 'sound', cue: 'success' }, wait(0.5), zia(INSPECTION ? 'Exercice A validé. Exercice B : photographiez les six pièces du présentoir, puis revenez au pupitre.' : 'Exercice A validé.', 'neutral')] },
    ...(INSPECTION ? [
      { id: 'presentoir-vu', label: 'Test 05 B : devant le présentoir', group: '22 Test 05', once: true as const, when: [{ on: 'becomes-true' as const, if: { mode: 'all' as const, terms: [{ memory: 'motif-pass', is: true }, { entity: 'zone-coin', is: true }] } }], do: [wait(1.5), set('presentoir-vu', true)] },
      { id: 'inspection-debut', label: 'Test 05 B : une pièce change derrière le rideau', group: '22 Test 05', once: true as const,
        when: [{ on: 'becomes-true' as const, if: { mode: 'all' as const, terms: [{ memory: 'presentoir-vu', is: true }, { memory: 'photo-capture', is: true }, { entity: 'zone-pupitre', is: true }] } }],
        do: [turnOn('rideau'), { do: 'sound' as const, cue: 'shutter' as const }, zia('Le présentoir est fermé pour contrôle. Ne regardez pas.', 'neutral'), wait(1.2), turnOn(`piece-${CHANGED}`), turnOn(`piece-${CHANGED}-bis`), wait(1.5),
          turnOff('rideau'), set('inspection-lancee', true), { do: 'sound' as const, cue: 'shutter' as const }, zia('Contrôle terminé. Retournez voir, puis dites-moi ce qui a changé.', 'neutral'), wait(2), { do: 'dialogue' as const, dialogue: 'inspection' }] },
      { id: 'inspection-sans-photo', label: 'Test 05 B : revenu sans photo', group: '22 Test 05', once: true as const,
        when: [{ on: 'becomes-true' as const, if: { mode: 'all' as const, terms: [{ memory: 'presentoir-vu', is: true }, { memory: 'photo-capture', is: false }, { entity: 'zone-pupitre', is: true }] } }],
        do: [zia('Vous revenez sans photographie. L’exercice consiste précisément à en prendre une.', 'neutral')] },
      { id: 'inspection-pass', label: 'Test 05 B réussi', group: '22 Test 05', once: true as const, when: [{ on: 'message' as const, message: 'inspection-juste' }], do: [set('inspection-pass', true), { do: 'sound' as const, cue: 'success' as const }] },
    ] : []),
    { id: 'simon-pass', label: 'Borne qualifiée', group: '22 Test 05', once: true, when: [{ on: 'turns-on', entity: 'borne-memoire' }],
      do: [set('simon-pass', true), { do: 'sound', cue: 'success' }, zia('Séquence conforme. Ce dispositif de qualification n’est pas un jeu. Vous l’avez très bien employé.', 'neutral')] },
    { id: 'test05-pass', label: 'Test 05 réussi : le sport s’ouvre', group: '22 Test 05', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: TESTS.map(memory => ({ memory, is: true })) } }],
      do: [set('test05-pass', true), wait(3), zia('Test 05 validé. Votre mémoire est enregistrée. La nôtre aussi.', 'neutral'), turnOn('plan-door-test-06'), { do: 'sound', cue: 'door-open' }] },
  ],
  routes: [
    { id: 'zone-memoire-sol', profile: 'floor-line', color: 'white', width: 0.06, points: [[7.75, 8.1], [9.7, 8.1], [9.7, 11.5], [7.75, 11.5]] },
    { id: 'circulation-memoire', profile: 'floor-line', color: 'yellow', width: 0.1, arrows: 'forward', points: [[11.15, 7.3], [11.2, 13.7]] },
  ],
} satisfies NiveauPart;

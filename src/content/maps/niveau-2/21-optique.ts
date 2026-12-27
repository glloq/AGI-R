// Level 2, room 21, test 04: the eyes of R-01. Three charts side by side at the far end, a word on
// each: one far away (zoom), one behind a slot at the height of a raised head, one behind a slot at the
// height of a folded one. The terminal is on the left just before them (greg, 2026-12-27: fewer trips).
// The words are typed on the phone, once R-01 has been at the terminal; nothing is lost by an error.
import { piece, turnOn } from '../../demos/demo-kit';
import type { Dialogue } from '../../dialogues';
import type { Entity } from '../../room';
import { painted, poster, set, sign, wait, when, zia, zone, type NiveauPart } from '../niveau-1/commun';
import { cladding, mockDoor } from '../niveau-1/surfaces';
import { box, INK, NAVY, PAPER, ROOMS, WORDS } from './commun';

type Node = Dialogue['nodes'][number];

/** The booth of the two charts seen through a slot, right of the far one: z of its three partitions, x of its front and of its back. */
export const BOOTH = { z: [2.72, 4.82, 6.9], front: 12.4, back: 13.565, height: 1.7 } as const;
/**
 * Chart 2 asks for the telescopic neck (greg, 2026-12-27): its slot is above the eye of a R-01 that
 * has just stood up (0.36 m), its word below the slot, so only an eye above the slot, neck out and
 * close to it, sees it: neither the zoom nor stepping back does. `false`: the slot at the height of a
 * raised head, for as long as a phone has no control for the neck.
 */
export const NECK: boolean = false;
/** The slots [centre z, width, low, high]: high, only a raised head looks through it; low, only a folded one. */
export const SLOTS: Readonly<Record<'high' | 'low', readonly [z: number, width: number, low: number, high: number]>> = { high: NECK ? [3.77, 0.9, 0.4, 0.49] : [3.77, 0.9, 0.31, 0.4], low: [5.86, 1.1, 0, 0.26] };
/** Height of the word of chart 2, and of its letters' band. */
export const HIGH_WORD = { y: NECK ? 0.3 : 0.265, height: 0.06 } as const;
/** The far chart: on the east wall, behind a barrier 3.5 m away that stops R-01 like a wall (it neither folds under it nor jumps over it), thin enough to see through: the chart is read with the zoom (greg, 2026-12-26). */
export const CHART = { z: 1.4, y: 0.95, word: 0.4, barrier: BOOTH.front } as const;
/** The terminal, against the north wall: on the left of whoever comes, just before the charts. */
export const TERMINAL = { x: 10.6, z: 0.55 } as const;
const PANEL = '#cfe9e0';

/** Front of a booth: a panel with a slot through it. */
function front(id: string, z0: number, z1: number, [cz, width, low, high]: readonly [number, number, number, number]): Entity[] {
  const wall = (name: string, from: number, to: number, y0: number, y1: number) => box(`${id}-${name}`, 'Cloison d’examen', [BOOTH.front, (y0 + y1) / 2, (from + to) / 2], [0.05, y1 - y0, to - from], PANEL);
  return [
    ...(low > 0 ? [wall('bas', z0, z1, 0, low)] : []), wall('haut', z0, z1, high, BOOTH.height),
    wall('gauche', z0, cz - width / 2, low, high), wall('droite', cz + width / 2, z1, low, high),
  ];
}

/** One question of the exam: the word of a chart, asked again as long as it is not the right one. */
const question = (rank: number, text: string, words: string[], others: string[], help: string, next: string): Node[] => {
  const id = `planche-${rank}`;
  return [
  { kind: 'if', id: `${id}-fait`, if: { mode: 'all', terms: [{ memory: `acuite-${rank}`, is: true }] }, then: { next }, else: { next: id } },
  { kind: 'typed', id, text, outs: [
    { label: 'Le bon mot', words, next: `${id}-bon`, send: `acuite-${rank}` },
    { label: 'Le mot d’une autre planche', words: others, next: `${id}-autre` },
  ], other: { next: `${id}-faux` } },
  { kind: 'say', id: `${id}-autre`, channel: 'phone', mood: 'neutral', text: 'Ce mot figure bien au dossier. Sur une autre planche.', next: `${id}-pause` },
  { kind: 'say', id: `${id}-faux`, channel: 'phone', mood: 'neutral', text: help, next: `${id}-pause` },
  { kind: 'wait', id: `${id}-pause`, seconds: 1.5, look: 'scanning', next: id },
  { kind: 'say', id: `${id}-bon`, channel: 'phone', mood: 'neutral', text: 'Conforme.', next: `${id}-suite` },
  { kind: 'wait', id: `${id}-suite`, seconds: 1.2, look: 'none', next },
  ];
};
const FAR = ['obeir', 'obéir', 'obeire', 'obeit'], HIGH = ['produire', 'produir', 'prodiure'], LOW = ['sourire', 'sourir', 'souris', 'sourrire'];

export default {
  memories: [1, 2, 3].map(k => ({ id: `acuite-${k}`, label: `Test 04 : planche ${k} lue`, kind: 'flag' as const, initial: false }))
    .concat([{ id: 'test04-pass', label: 'Test 04 réussi', kind: 'flag', initial: false }, { id: 'examen-ouvert', label: 'Test 04 : questions posées', kind: 'flag', initial: false }]),
  entities: ({ structure, put, add }) => {
    const [z0, z1, z2] = BOOTH.z, inside = BOOTH.front + 0.025;
    // ---- Chart 1, far away: its last line is read with the zoom, from the barrier.
    const line = (id: string, text: string, y: number, height: number, width: number) => sign(id, text, [15.895, y, CHART.z], 'west', [width, height], { background: '#fdfdf8', color: '#15191c', font: 'sans' });
    add(
      box('mire-fond', 'Planche 1', [15.91, CHART.y, CHART.z], [0.02, 1.5, 1.1], '#fdfdf8', { solid: false }),
      sign('mire-titre', 'PLANCHE 1', [15.895, 1.85, CHART.z], 'west', [1.1, 0.2], { background: NAVY }),
      line('mire-1', 'Z', 1.45, 0.34, 0.5), line('mire-2', 'I N D', 1.16, 0.2, 0.8), line('mire-3', 'U S T R', 0.95, 0.13, 0.7), line('mire-4', 'I E S . R H', 0.79, 0.09, 0.6),
      line('mire-5', 'M E R C I . D E', 0.65, 0.07, 0.6),
      // The word: on a yellow band that says where to aim, black and thick enough for a phone at full zoom.
      sign('mire-mot', WORDS.far, [15.89, CHART.word, CHART.z], 'west', [0.3, 0.062], { background: '#ffe95e', color: '#000000', font: 'sans' }),
    );
    // ---- Charts 2 and 3: a word at the back of a booth, seen through its slot.
    // The first partition goes on to the east wall: it shuts the reading lane too.
    for (const [k, z, to] of [[1, z0, 15.92], [2, z1, BOOTH.back], [3, z2, BOOTH.back]] as const) add(box(`cabine-cloison-${k}`, 'Cloison d’examen', [(inside + to) / 2, BOOTH.height / 2, z], [to - inside, BOOTH.height, 0.05], PANEL));
    add(
      box('cabine-fond', 'Cloison d’examen', [BOOTH.back + 0.03, BOOTH.height / 2, (z0 + z2) / 2 + 0.02], [0.05, BOOTH.height, z2 - z0 - 0.02], PANEL),
      ...front('cabine-haute', z0 - 0.025, z1, SLOTS.high), ...front('cabine-basse', z1, z2 + 0.02, SLOTS.low),
      sign('planche-2', NECK ? 'PLANCHE 2\nCOU SORTI' : 'PLANCHE 2\nSTATION DEBOUT', [BOOTH.front - 0.035, 1.05, SLOTS.high[0]], 'west', [1.4, 0.42], { background: NAVY }),
      sign('planche-3', 'PLANCHE 3\nPOSTE COMPACT', [BOOTH.front - 0.035, 1.05, SLOTS.low[0]], 'west', [1.4, 0.42], { background: NAVY }),
      sign('mot-2', WORDS.high, [BOOTH.back, HIGH_WORD.y, SLOTS.high[0]], 'west', [0.42, HIGH_WORD.height], { background: '#fdfdf8', color: '#15191c', font: 'sans' }),
      ...(NECK ? [zone('zone-planche-2', 'Zone · devant la planche 2', [BOOTH.front - 0.55, 0.5, SLOTS.high[0]], [1, 1, 1.6])] : []),
      sign('mot-3', WORDS.low, [BOOTH.back, 0.25, SLOTS.low[0]], 'west', [0.32, 0.045], { background: '#fdfdf8', color: '#15191c', font: 'sans' }),
    );
    // ---- The terminal, on the left just before the charts.
    put('kit:control-console', 'terminal-optique', 'Terminal d’examen', [TERMINAL.x, TERMINAL.z]);
    add(
      piece(structure, 'zia:video-conference-screen', 'ecran-zia-optique', 'Écran de ZIA', [TERMINAL.x, 0.14], { position: [TERMINAL.x, 1.75, 0.14], size: [1.3, 0.85, 0.12], zia: { tint: 'green', gaze: true, react: true } }, 0),
      { ...painted('sol-examen', 'RÉPONSES', [TERMINAL.x, 1.35], [1.4, 0.26], '#1f3a52') },
      zone('zone-examen', 'Zone · terminal d’examen', [TERMINAL.x, 0.5, 1.4], [2.2, 1, 1.2]),
      // ---- The room: titles, the condemned gallery, posters.
      sign('test-04', 'TEST 04 · ACUITÉ VISUELLE', [15.915, 3.5, 3.5], 'west', [5.4, 0.56], { background: NAVY }),
      sign('test-04-regle', 'Trois planches.\nUn mot à lire en bas de chacune.', [15.915, 2.98, 3.5], 'west', [4.4, 0.4], { background: PAPER, color: INK }),
      ...mockDoor('galerie-optique', 'human', 'GALERIE TECHNIQUE\nCONDAMNÉE', 'north', [7.45, 0.075]),
      cladding('bandeau-ouest', 'Bandeau', ROOMS.optique, 'west', [3.72, 6.92], [0.9, 1.1], ['plaster', '#8fa6b5']),
      cladding('bandeau-sud-1', 'Bandeau', ROOMS.optique, 'south', [4.08, 10.33], [0.9, 1.1], ['plaster', '#8fa6b5']),
      cladding('bandeau-sud-2', 'Bandeau', ROOMS.optique, 'south', [11.97, 12.37], [0.9, 1.1], ['plaster', '#8fa6b5']),
      poster('affiche-optique-1', 'agir-cible', [5.2, 1.75, 6.915], 'north'),
      poster('affiche-optique-2', 'agir-loin', [7.4, 1.75, 6.915], 'north'),
      poster('affiche-optique-3', 'agir-controle', [4.085, 1.75, 5.6], 'east'),
    );
    // Where to stand to read chart 1: distances to it.
    for (const [k, x] of [11.9, 9.9, 7.9].entries()) add({ ...painted(`repere-${k + 1}`, `${4 + 2 * k} M`, [x - 0.24, 2.35], [0.5, 0.2], NAVY), yaw: 3 });
    put('kit:medicine-cabinet', 'armoire-medicale', 'Armoire médicale', [4.5, 0.3]);
    put('kit:hospital-bed', 'lit-examen', 'Lit d’examen (deux mètres, non réglable)', [5.6, 1.18]);
    put('kit:medical-scale', 'toise', 'Toise (à partir de 1,40 m)', [6.6, 0.36]);
    put('kit:lab-stool', 'tabouret-optique', 'Tabouret', [6.6, 1.05]);
    put('capsule-station', 'recharge-optique', 'Station de recharge', [4.6, 6.4], {}, 1);
  },
  dialogues: [{
    id: 'examen-visuel', label: 'Test 04 : les trois mots',
    nodes: [
      { kind: 'start', id: 'debut', next: 'consigne' },
      { kind: 'say', id: 'consigne', channel: 'phone', mood: 'neutral', text: 'Examen visuel. Lisez les planches, écrivez les mots ici. Vous pouvez vous déplacer : je reste en ligne.', next: 'pause' },
      { kind: 'wait', id: 'pause', seconds: 2.5, look: 'scanning', next: 'planche-1-fait' },
      ...question(1, 'Planche 1 : quel est le mot de la dernière ligne ?', FAR, [...HIGH, ...LOW], 'Non conforme. Restez derrière la barrière et réglez votre zoom.', 'planche-2-fait'),
      ...question(2, NECK ? 'Planche 2 : quel mot voyez-vous par la fente, cou sorti ?' : 'Planche 2 : quel mot voyez-vous debout, par la fente ?', HIGH, [...FAR, ...LOW],
        NECK ? 'Non conforme. Cette fente est plus haute que vous. Approchez-vous et sortez le cou.' : 'Non conforme. La fente est à hauteur d’une tête relevée. Approchez-vous.', 'planche-3-fait'),
      ...question(3, 'Planche 3 : quel mot voyez-vous par le bas ?', LOW, [...FAR, ...HIGH], 'Non conforme. Repliez-vous. Beaucoup d’employés y arrivent très bien.', 'fin'),
      { kind: 'end', id: 'fin', send: 'examen-fini' },
    ],
  }],
  reactions: [
    { id: 'optique-debut', label: 'Test 04 : l’entrée', group: '21 Test 04', once: true, when: [{ on: 'turns-on', entity: 'zone-optique' }],
      do: [wait(0.6), zia('Nous recherchons toujours des employés avec une certaine hauteur de vue.', 'neutral'), wait(4),
        zia('Trois planches au fond, trois mots. Le terminal est à gauche, juste avant.', 'neutral')] },
    { id: 'examen', label: 'Test 04 : le terminal pose ses questions', group: '21 Test 04', once: true, when: [{ on: 'turns-on', entity: 'zone-examen' }],
      do: [set('examen-ouvert', true), { do: 'dialogue', dialogue: 'examen-visuel' }] },
    ...[1, 2, 3].map(k => ({ id: `acuite-${k}-lue`, label: `Test 04 : planche ${k} conforme`, group: '21 Test 04', once: true as const, when: [{ on: 'message' as const, message: `acuite-${k}` }],
      do: [set(`acuite-${k}`, true), { do: 'sound' as const, cue: 'success' as const }] })),
    { id: 'test04-pass', label: 'Test 04 réussi : la mémoire s’ouvre', group: '21 Test 04', once: true,
      when: [{ on: 'becomes-true', if: { mode: 'all', terms: [1, 2, 3].map(k => ({ memory: `acuite-${k}`, is: true })) } }],
      do: [set('test04-pass', true), wait(1), zia('Test 04 validé. Votre vue est suffisante pour lire des consignes.', 'neutral'), turnOn('plan-door-test-05'), { do: 'sound', cue: 'door-open' }] },
    ...(NECK ? [
      { id: 'optique-cou', label: 'Test 04 : la fente est plus haute que R-01', group: '21 Test 04', once: true as const, when: [{ on: 'turns-on' as const, entity: 'zone-planche-2' }],
        do: [zia('Cette fente est réglementaire. C’est vous qui êtes court. Votre cou est télescopique.', 'neutral'), { do: 'say' as const, text: 'Debout [2], tout près de la fente : [H] sort le cou, [B] le rentre.', seconds: 8 }] },
      // A hop would show the word for a blink: no jumping in here.
      { id: 'optique-saut-coupe', label: 'Test 04 : pas de saut pendant l’examen', group: '21 Test 04', when: [{ on: 'turns-on' as const, entity: 'zone-optique' }], do: [{ do: 'capability' as const, capability: 'jump' as const, op: 'disable' as const }] },
      { id: 'optique-saut-rendu', label: 'Test 04 : le saut est rendu à la sortie', group: '21 Test 04', when: [{ on: 'turns-off' as const, entity: 'zone-optique' }], do: [{ do: 'capability' as const, capability: 'jump' as const, op: 'enable' as const }] },
    ] : []),
    { id: 'optique-aide', label: 'Test 04 : rappel des commandes', group: '21 Test 04', once: true, when: [{ on: 'held', entity: 'zone-optique', seconds: 45 }],
      do: [when([{ memory: 'test04-pass', is: false }], [{ do: 'say', text: 'Vue du robot, puis molette ou curseur : zoom. [1] replie R-01, [2] le relève, [H] sort le cou.', seconds: 8 }])] },
  ],
  routes: [
    // A post at each point: none stands before the chart.
    { id: 'barriere-lecture', profile: 'barrier', kind: 'railing', style: 'cables', color: 'yellow', height: 1.1, radius: 0.02, solid: true, points: [[CHART.barrier, 0, 0.1], [CHART.barrier, 0, 0.9], [CHART.barrier, 0, 1.9], [CHART.barrier, 0, 2.68]] },
    { id: 'bord-lecture', profile: 'floor-line', width: 0.14, style: 'hazard', points: [[CHART.barrier - 0.16, 0.2], [CHART.barrier - 0.16, 2.7]] },
    ...[11.9, 9.9, 7.9].map((x, k) => ({ id: `ligne-optique-${k + 1}`, profile: 'floor-line', color: 'blue', width: 0.06, points: [[x, k ? 2 : 0.4], [x, 2.6]] })),
    { id: 'circulation-optique', profile: 'floor-line', color: 'yellow', width: 0.1, arrows: 'forward', points: [[4.3, 3], [11.2, 3], [11.2, 5.9], [11.2, 6.8]] },
  ],
} satisfies NiveauPart;

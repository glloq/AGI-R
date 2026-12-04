import { bay, control, leaf, onFace, opener, part, WALL } from './door-prefabs';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Surveillance and printing prefabs (lot 25 of docs/38, docs/engine/29): the same 2 m bays as the
 * door prefabs (wall along x at local z = 0, front +z, `turnedPrefab` for the other side).
 * A camera that sees R-01 raises an alarm: the siren flashes and the door stays shut for five
 * seconds, renewed as long as it still sees it. A printer prints the code of a digicode door.
 */

type Position = Entity['position'];
type Link = { from: string; to: string; input?: string };

/** Hidden logic block at `x` along the floor of the front strip (shown in the editor only). */
const logic = (id: string, label: string, mechanism: Record<string, unknown>, x: number) =>
  part({ id, label, position: [x, 0.01, 0.3], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });

const BRACKET: Position = [0.1, 0.2, 0.26];
const HEAD: Position = [0.14, 0.12, 0.3];

/**
 * A camera on its wall bracket, on the front face at (x, y): the head's centre sits on the top of
 * the bracket's post (front of the bracket box), where it turns.
 */
function camera(x: number, y: number, mechanism: Record<string, unknown>): Entity[] {
  const z = onFace(BRACKET[2]);
  return [
    part({ id: 'bracket', label: 'Support de la caméra', position: [x, y, z], size: BRACKET, color: '#8d979e', solid: false, model: 'camera-bracket' }),
    part({
      id: 'camera', label: 'Caméra de surveillance', position: [x, y + BRACKET[1] / 2 + HEAD[1] / 2, Number((z + 0.35 * BRACKET[2]).toFixed(4))], size: HEAD,
      color: '#e8eef0', solid: false, model: 'security-camera',
      mechanism: { type: 'security-camera', track: true, cone: true, ...mechanism },
    }),
  ];
}

/**
 * The alarm: seen by the camera, the latch holds at least five seconds and until the camera no
 * longer sees R-01 (the timer and `unseen` reset it together); the siren flashes, `calm` is false
 * meanwhile. Releasing only out of sight leaves no tick where the door opens under the camera.
 */
function alarm(sirenX: number): { entities: Entity[]; links: Link[] } {
  return {
    entities: [
      control('siren', 'Sirène d’alarme', [sirenX, 1.25, onFace(0.15)], [0.2, 0.25, 0.15], '#c0392b', 'strobe-siren', { type: 'lamp' }),
      logic('alarm', 'Alarme (R-01 vu)', { type: 'latch', initial: false }, -0.95),
      logic('cooldown', 'Fin d’alerte après 5 s', { type: 'signal-timer', seconds: 5 }, -0.88),
      logic('calm', 'Pas d’alerte', { type: 'not' }, -0.81),
      logic('unseen', 'R-01 hors de vue', { type: 'not' }, -0.74),
      logic('release', 'Fin d’alerte, hors de vue', { type: 'and' }, -0.67),
    ],
    links: [
      { from: 'camera', to: 'alarm', input: 'set' }, { from: 'camera', to: 'unseen' },
      { from: 'cooldown', to: 'release', input: 'a' }, { from: 'unseen', to: 'release', input: 'b' }, { from: 'release', to: 'alarm', input: 'reset' },
      { from: 'alarm', to: 'cooldown' }, { from: 'alarm', to: 'siren' }, { from: 'alarm', to: 'calm' },
    ],
  };
}

const swingLeaf = () => leaf('door', 'Porte battante', [0, 1.04, 0], [0.98, 2.08, 0.05], '#6f8aa3', 'swing-door', { swing: { hinge: '-x', toward: '-z' } });
const corridorAlarm = alarm(0.75);
const breakerAlarm = alarm(-0.75);


export const surveillancePrefabs: Readonly<Record<string, Prefab>> = {
  'camera-corridor': {
    label: 'Porte sous une caméra qui balaie (alarme si R-01 est vu)',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      ...camera(-0.75, 1.5, { range: 4, halfAngle: 0.4, yaw: 0.35, pitch: 0.7, sweep: 0.75, period: 10 }),
      opener('front', 0.75, false, { type: 'timed-button', seconds: 8 }),
      opener('back', 0.75, true, { type: 'timed-button', seconds: 8 }),
      logic('either', 'Un des deux boutons', { type: 'or' }, 0.81),
      logic('open', 'Bouton et pas d’alerte', { type: 'and' }, 0.88),
      ...corridorAlarm.entities,
    ],
    links: [
      { from: 'front', to: 'either', input: 'a' }, { from: 'back', to: 'either', input: 'b' },
      { from: 'either', to: 'open', input: 'a' }, { from: 'calm', to: 'open', input: 'b' }, { from: 'open', to: 'door' },
      ...corridorAlarm.links,
    ],
  },
  'camera-breaker': {
    label: 'Porte sous une caméra fixe, coupée au disjoncteur',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      // Fixed, looking along the wall at the doorway; the breaker, behind it on the right, is out of its sight.
      ...camera(0.75, 1.5, { range: 3, halfAngle: 0.45, yaw: -1.3, pitch: 0.85, sweep: 0, track: false }),
      part({ id: 'presence', label: 'Détecteur de présence', position: [0, 0.25, 0], size: [1, 0.5, 2], color: '#75d9af', solid: false, mechanism: { type: 'zone' } }),
      control('breaker', 'Disjoncteur de la caméra', [0.9, 0.35, onFace(0.035)], [0.1, 0.14, 0.035], '#e1a555', 'wall-switch', { type: 'switch', initial: false }),
      logic('power', 'Caméra alimentée', { type: 'not' }, 0.74),
      logic('open', 'Présence et pas d’alerte', { type: 'and' }, 0.88),
      ...breakerAlarm.entities,
    ],
    links: [
      { from: 'breaker', to: 'power' }, { from: 'power', to: 'camera' },
      { from: 'presence', to: 'open', input: 'a' }, { from: 'calm', to: 'open', input: 'b' }, { from: 'open', to: 'door' },
      ...breakerAlarm.links,
    ],
  },
  'printer-code': {
    label: 'Porte à digicode, le code sort de l’imprimante',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      part({ id: 'printer', label: 'Imprimante', position: [-0.75, 0.15, onFace(0.4)], size: [0.44, 0.3, 0.4], color: '#d9dde0', solid: true, model: 'laser-printer',
        mechanism: { type: 'printer', sheet: 'sheet', seconds: 3 } }),
      control('print', 'Bouton « Imprimer »', [-0.75, 0.5, onFace(0.05)], [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds: 1 }),
      part({ id: 'sheet', label: 'Feuille imprimée', position: [-0.75, 0.003, 1.1], size: [0.3, 0.006, 0.42], color: '#1b1f23', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: 'CODE\n2718', textStyle: { font: 'mono', bold: true, align: 'center', background: '#f4f1e8' }, clue: true, reveal: 'always', frame: 'none' } }),
      control('keypad', 'Digicode', [0.75, 0.4, onFace(0.05)], [0.16, 0.24, 0.05], '#58d8a0', 'digicode', { type: 'terminal', prompt: 'Code ?', answers: ['2718'] }),
      opener('back', 0.75, true, { type: 'timed-button', seconds: 8 }),
      logic('open', 'Code ou bouton arrière', { type: 'or' }, 0.88),
      part({ id: 'hint', label: 'Mot sur l’imprimante', position: [-0.75, 0.75, WALL / 2 + 0.006], size: [0.3, 0.1, 0.01], color: '#efe6c8', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'CODE DU JOUR', clue: false, reveal: 'always', frame: 'none' } }),
    ],
    links: [
      { from: 'print', to: 'printer' }, { from: 'keypad', to: 'open', input: 'a' }, { from: 'back', to: 'open', input: 'b' }, { from: 'open', to: 'door' },
    ],
  },
};

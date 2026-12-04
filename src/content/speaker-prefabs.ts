import { bay, control, leaf, onFace, opener, part } from './door-prefabs';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/*
 * Speaker prefabs (lot 26 of docs/38, docs/engine/30): the same 2 m bays as the door prefabs (wall
 * along x at local z = 0, front +z, `turnedPrefab` for the other side). A speaker or an intercom
 * says what opens the door: the subtitle shows it, the notebook keeps it, its tune is written out.
 */

type Link = { from: string; to: string; input?: string };

/** Hidden logic block at `x` along the floor of the front strip (shown in the editor only). */
const logic = (id: string, label: string, mechanism: Record<string, unknown>, x: number) =>
  part({ id, label, position: [x, 0.01, 0.3], size: [0.05, 0.02, 0.05], color: '#444444', solid: false, mechanism, backstage: true });
const swingLeaf = () => leaf('door', 'Porte battante', [0, 1.04, 0], [0.98, 2.08, 0.05], '#6f8aa3', 'swing-door', { swing: { hinge: '-x', toward: '-z' } });
/** The way back: a button behind the door, or'ed with what opens it from the front. */
const back = (from: string): { entities: Entity[]; links: Link[] } => ({
  entities: [opener('back', 0.75, true, { type: 'timed-button', seconds: 8 }), logic('open', 'Ouverture ou bouton arrière', { type: 'or' }, 0.88)],
  links: [{ from, to: 'open', input: 'a' }, { from: 'back', to: 'open', input: 'b' }, { from: 'open', to: 'door' }],
});
/** A small painted number on the wall (front face). */
const number = (id: string, x: number, y: number, text: string) =>
  part({ id, label: `Numéro ${text}`, position: [x, y, onFace(0.004)], size: [0.07, 0.07, 0.004], color: '#1b1f23', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text, clue: false, reveal: 'always', frame: 'none' } });

const intercomBack = back('keypad');
const tuneBack = back('match');
const orderBack = back('order');

export const speakerPrefabs: Readonly<Record<string, Prefab>> = {
  'intercom-code': {
    label: 'Porte à digicode, le code donné à l’interphone',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      control('intercom', 'Interphone', [-0.75, 0.45, onFace(0.04)], [0.12, 0.25, 0.04], '#b9c2c7', 'intercom',
        { type: 'speaker', message: 'Accueil, j’écoute… Ah, c’est vous. Le code de la porte est 4 0 9 1.', seconds: 5 }),
      control('keypad', 'Digicode', [0.75, 0.4, onFace(0.05)], [0.16, 0.24, 0.05], '#58d8a0', 'digicode', { type: 'terminal', prompt: 'Code ?', answers: ['4091'] }),
      ...intercomBack.entities,
    ],
    links: intercomBack.links,
  },
  'pa-tune': {
    label: 'Porte à clavier, la mélodie annoncée par le pavillon',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      control('horn', 'Pavillon de sonorisation', [-0.6, 1.85, onFace(0.34)], [0.24, 0.26, 0.34], '#d9dde0', 'pa-horn',
        { type: 'speaker', message: 'Pour ouvrir, tapez la mélodie au clavier : un chiffre par note.', tones: '3142', seconds: 4 }),
      // Entering the strip in front of the door starts the announcement (again each time).
      part({ id: 'listen', label: 'Zone d’annonce', position: [0, 0.25, 1.2], size: [2, 0.5, 1.2], color: '#75d9af', solid: false, mechanism: { type: 'zone' } }),
      control('keypad', 'Clavier', [0.75, 0.4, onFace(0.05)], [0.16, 0.24, 0.05], '#58d8a0', 'digicode', { type: 'keypad', digits: 4 }),
      logic('match', 'Mélodie tapée', { type: 'compare', mode: 'equal', value: 3142 }, 0.81),
      ...tuneBack.entities,
    ],
    links: [{ from: 'listen', to: 'horn' }, { from: 'keypad', to: 'match' }, ...tuneBack.links],
  },
  'speaker-order': {
    label: 'Porte à trois boutons, l’ordre annoncé par l’enceinte',
    entities: [
      ...bay(-0.5, 0.5, 2.1),
      swingLeaf(),
      control('speaker', 'Enceinte murale', [-0.75, 1.6, onFace(0.14)], [0.2, 0.3, 0.14], '#2c343a', 'wall-speaker',
        { type: 'speaker', message: 'Ordre d’ouverture : bouton 2, puis bouton 3, puis bouton 1.', seconds: 5 }),
      control('call', 'Bouton d’appel', [-0.75, 0.35, onFace(0.05)], [0.1, 0.1, 0.05], '#e1a555', 'wall-button', { type: 'timed-button', seconds: 1 }),
      ...[1, 2, 3].map(n => control(`b${n}`, `Bouton ${n}`, [0.45 + 0.15 * n, 0.3, onFace(0.05)], [0.1, 0.1, 0.05], '#3a8fd8', 'wall-button', { type: 'timed-button', seconds: 0.5 })),
      ...[1, 2, 3].map(n => number(`n${n}`, 0.45 + 0.15 * n, 0.42, String(n))),
      logic('order', 'Ordre des boutons', { type: 'sequence', steps: ['b', 'c', 'a'] }, 0.95),
      ...orderBack.entities,
    ],
    links: [
      { from: 'call', to: 'speaker' },
      { from: 'b1', to: 'order', input: 'a' }, { from: 'b2', to: 'order', input: 'b' }, { from: 'b3', to: 'order', input: 'c' },
      ...orderBack.links,
    ],
  },
};

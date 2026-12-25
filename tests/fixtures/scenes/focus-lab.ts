import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Focus panels (docs/22): a crank and a lever side by side (Tab switches between them), a
 * terminal, an AGI-R console with two floppies, a plaque and a painted note to read. Each control
 * lights its own lamp when set right; nothing here depends on the order of E presses.
 */
export function focusRoom(): Room {
  const shell = createClosedRoom('focus-lab', 'Interactions focalisées', { width: 5, depth: 5, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.45],
    lighting: { ambient: 1.2, sun: false },
    entities: [
      ...shell.entities,
      { id: 'crank', label: 'Manivelle à huit crans', position: [-0.25, 0.3, 1.05], size: [0.16, 0.16, 0.16], color: '#e08a2e', solid: false,
        mechanism: { type: 'crank', axis: 'z', stops: 8 } },
      { id: 'crank-window', label: 'Manivelle au cran 4', position: [-0.25, 0.02, 0.6], size: [0.05, 0.02, 0.05], color: '#444444', solid: false,
        mechanism: { type: 'compare', mode: 'equal', value: 4 } },
      { id: 'crank-lamp', label: 'Voyant de la manivelle', position: [-0.25, 0.6, 0.95], size: [0.1, 0.1, 0.1], color: '#7ee0a1', solid: false,
        mechanism: { type: 'lamp' } },
      { id: 'lever', label: 'Levier à trois crans', position: [0.3, 0.3, 1.05], size: [0.16, 0.24, 0.12], color: '#3a8fd8', solid: false,
        mechanism: { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] } },
      { id: 'lever-threshold', label: 'Levier au cran 3', position: [0.3, 0.02, 0.6], size: [0.05, 0.02, 0.05], color: '#444444', solid: false,
        mechanism: { type: 'compare', mode: 'equal', value: 3 } },
      { id: 'lever-lamp', label: 'Voyant du levier', position: [0.3, 0.6, 0.95], size: [0.1, 0.1, 0.1], color: '#7ee0a1', solid: false,
        mechanism: { type: 'lamp' } },
      { id: 'terminal', label: 'Terminal de la salle', position: [-1.4, 0.3, -0.6], size: [0.4, 0.6, 0.3], color: '#56636b', solid: true,
        mechanism: { type: 'terminal', prompt: 'Combien de crans compte la manivelle ?', answers: ['8', 'huit'], hint: 'Comptez les graduations du cadran.' } },
      { id: 'console', label: 'Console AGI-R', position: [1.4, 0.25, -0.8], size: [0.5, 0.5, 0.32], color: '#9aa63a', solid: true,
        mechanism: { type: 'ai-console', faces: ['friendly', 'blink', 'loading', 'happy', 'complete', 'error', 'confused'], idle: 'friendly', accepts: ['disk-access'] } },
      { id: 'disk-access', label: 'Disquette « Accès »', position: [1.0, 0.01, 0.2], size: [0.12, 0.02, 0.12], color: '#3a6fd8', solid: false,
        mechanism: { type: 'item', disk: { kind: 'access', label: 'Accès', text: 'Accès accordé.', face: 'happy' } } },
      { id: 'disk-note', label: 'Disquette « Note »', position: [1.4, 0.01, 0.2], size: [0.12, 0.02, 0.12], color: '#2a9d8f', solid: false,
        mechanism: { type: 'item', disk: { kind: 'memory', label: 'Note', text: 'Le code du terminal est sur la manivelle.' } } },
      { id: 'plaque', label: 'Plaque gravée', position: [-1.9, 0.35, 1.3], size: [0.3, 0.2, 0.04], color: '#b9b2a3', solid: true,
        inspect: { title: 'Plaque gravée', text: 'Levier : cran haut. Manivelle : trois crans.' } },
      { id: 'note', label: 'Consigne murale', position: [0, 0.9, -2.495], size: [0.6, 0.4, 0.01], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'document', clue: true,
          document: { title: 'Consigne', lines: ['E ouvre le panneau de la commande.', 'Tab passe à la cible suivante.', 'Échap rend la conduite.'] } } },
    ],
    links: [
      { from: 'crank', to: 'crank-window', input: 'in' },
      { from: 'crank-window', to: 'crank-lamp', input: 'in' },
      { from: 'lever', to: 'lever-threshold', input: 'in' },
      { from: 'lever-threshold', to: 'lever-lamp', input: 'in' },
    ],
  });
}

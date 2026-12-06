import { createClosedRoom } from './room-builder';
import { type Entity, type Room } from './room';
import { roomSchema } from './room-migrations';

type Spec = Omit<Entity, 'position' | 'label'> & { label?: string; at: [number, number]; y?: number };

/**
 * Reproducible showcase of every low-poly kit asset in a 6 × 6 m room. Static props are merged
 * by the renderer; the mechanisms are wired so indicators can be checked in game.
 */
export function kitGalleryRoom(): Room {
  const shell = createClosedRoom('kit-gallery', 'Galerie du kit low poly', { width: 6, depth: 6, height: 2.4 });
  const specs: Spec[] = [
    { id: 'rack', model: 'server-rack', at: [-2.55, -2.55], size: [0.6, 2, 0.7], color: '#3c4f5c', solid: true },
    { id: 'locker', model: 'locker', at: [-1.85, -2.7], size: [0.6, 1.8, 0.45], color: '#5d7f8f', solid: true },
    { id: 'shelf', model: 'shelf', at: [-0.95, -2.7], size: [1, 1.8, 0.4], color: '#7c8a6c', solid: true },
    { id: 'bench', model: 'workbench', at: [0.35, -2.6], size: [1.2, 0.9, 0.6], color: '#55636b', solid: true },
    { id: 'toolbox', model: 'toolbox', at: [0.35, -2.6], y: 1.025, size: [0.4, 0.25, 0.2], color: '#c4473a', solid: false },
    { id: 'pipe-up', model: 'pipe-vertical', at: [1.3, -2.8], size: [0.3, 2.4, 0.3], color: '#8a9aa3', solid: true },
    { id: 'vent', model: 'vent', at: [2.1, -2.96], y: 1.6, size: [0.8, 0.5, 0.08], color: '#6b7b84', solid: false },
    { id: 'girder', model: 'girder', at: [0, -2.4], y: 2.25, size: [5.6, 0.25, 0.2], color: '#a7583a', solid: false },
    { id: 'pillar', model: 'pillar', at: [2.6, -2.6], size: [0.5, 2.4, 0.5], color: '#6f8794', solid: true },
    { id: 'barrel', model: 'barrel', at: [-2.5, -1.3], size: [0.5, 0.8, 0.5], color: '#2f7f74', solid: true },
    { id: 'crate', model: 'cargo-crate', at: [-1.8, -1.3], size: [0.5, 0.5, 0.5], color: '#a0703c', solid: true },
    { id: 'reel', model: 'cable-reel', at: [-1.1, -1.3], size: [0.36, 0.6, 0.6], color: '#d06a2e', solid: true },
    { id: 'cone', model: 'traffic-cone', at: [-0.5, -1.3], size: [0.3, 0.5, 0.3], color: '#f07a2a', solid: false },
    { id: 'pipe-run', model: 'pipe-horizontal', at: [1.2, -1.3], y: 0.15, size: [1.8, 0.3, 0.3], color: '#7b8f99', solid: true },
    { id: 'block', label: 'Bloc brut', at: [2.55, -1.3], size: [0.4, 0.4, 0.4], color: '#7a8a93', solid: true },
    // Turned by a free angle: its contact shadow turns with it (docs/engine/32).
    { id: 'crate-turned', model: 'cargo-crate', label: 'Caisse tournée', at: [1.95, -0.62], size: [0.45, 0.45, 0.45], color: '#8f7a4a', solid: true, angle: 30 },
    { id: 'table', model: 'table', at: [-2.3, 2.3], size: [1.2, 0.75, 0.7], color: '#8a6440', solid: true },
    { id: 'chair', model: 'chair', at: [-2.3, 1.68], size: [0.45, 0.85, 0.45], color: '#3f6f8a', solid: true },
    { id: 'monitor', model: 'monitor', at: [-2.55, 2.35], y: 0.95, size: [0.5, 0.4, 0.2], color: '#3fa7c4', solid: false },
    { id: 'desk-lamp', model: 'desk-lamp', at: [-1.9, 2.45], y: 0.95, size: [0.2, 0.4, 0.2], color: '#e48a3c', solid: false },
    { id: 'ladder', model: 'ladder', at: [-2.92, 0.75], y: 1.1, size: [0.08, 2.2, 0.5], color: '#e2b13c', solid: false },
    { id: 'keypad', model: 'keypad', at: [1, -2.97], y: 1.2, size: [0.2, 0.3, 0.05], color: '#3fa7c4', solid: false },
    { id: 'fan', model: 'fan', at: [2.95, -1.5], y: 1.6, size: [0.08, 0.6, 0.6], color: '#6b7b84', solid: false },
    { id: 'generator', model: 'generator', at: [-1, 2.55], size: [1, 0.8, 0.6], color: '#c2a23a', solid: true },
    { id: 'tank', model: 'tank', at: [1.2, 2.5], size: [0.8, 1.6, 0.8], color: '#2f7f74', solid: true },
    { id: 'valve', model: 'valve', at: [-2.92, -0.6], y: 0.6, size: [0.15, 0.4, 0.4], color: '#c4473a', solid: false },
    { id: 'sign', model: 'sign', at: [1.95, 2.85], size: [0.6, 1.2, 0.08], color: '#e2b13c', solid: true },
    { id: 'tray', model: 'cable-tray', at: [0, 1.2], y: 2.2, size: [5, 0.15, 0.3], color: '#6b7b84', solid: false },
    { id: 'pallet', model: 'pallet', at: [-1.2, -2.1], size: [1, 0.15, 0.8], color: '#8a6440', solid: true },
    { id: 'switch', label: 'Interrupteur', at: [-2.5, 0], size: [0.22, 0.12, 0.22], color: '#e48a3c', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'lamp', label: 'Voyant', at: [-2, 0], size: [0.2, 0.16, 0.2], color: '#ffd166', solid: false, mechanism: { type: 'lamp' } },
    { id: 'button', label: 'Bouton temporisé', at: [-1.5, 0], size: [0.18, 0.14, 0.18], color: '#e0524c', solid: false, mechanism: { type: 'timed-button', seconds: 3 } },
    { id: 'logic', label: 'Inverseur', at: [-1.05, 0], size: [0.16, 0.13, 0.16], color: '#6fb4d8', solid: false, mechanism: { type: 'not' } },
    { id: 'crank', label: 'Manivelle', at: [-0.55, 0], y: 0.21, size: [0.3, 0.1, 0.1], color: '#c48a4a', solid: false, mechanism: { type: 'crank', axis: 'z', stops: 8 } },
    { id: 'gear', label: 'Engrenage', at: [-0.05, 0], y: 0.21, size: [0.4, 0.4, 0.08], color: '#9aa7ad', solid: false, mechanism: { type: 'gear', axis: 'z', ratio: -2, offset: 0 } },
    { id: 'lever', label: 'Levier', at: [0.5, 0], y: 0.2, size: [0.1, 0.4, 0.1], color: '#d9b44a', solid: false, mechanism: { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] } },
    { id: 'terminal', label: 'Terminal', at: [1.15, 0], size: [0.4, 0.38, 0.22], color: '#3fa7c4', solid: false,
      mechanism: { type: 'terminal', prompt: 'Nom de cette salle ?', answers: ['kit', 'galerie'], hint: 'Trois lettres.' } },
    { id: 'terminal-lamp', label: 'Voyant du terminal', at: [1.65, 0], size: [0.16, 0.14, 0.16], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
    { id: 'beacon', label: 'Balise', at: [2.45, 0], size: [0.25, 0.2, 0.12], color: '#f0a04b', solid: true, mechanism: { type: 'facing-sensor', range: 3, halfAngle: 0.25 } },
    { id: 'module', label: 'Module', at: [-2.4, 1.2], size: [0.22, 0.16, 0.18], color: '#e3a33c', solid: false, mechanism: { type: 'item' } },
    { id: 'socket', label: 'Socle', at: [-1.8, 1.2], size: [0.33, 0.17, 0.33], color: '#e3a33c', solid: false, mechanism: { type: 'socket', item: 'module' } },
    { id: 'plate', label: 'Plaque', at: [-1, 1.2], y: 0.015, size: [0.6, 0.03, 0.6], color: '#59c3a6', solid: false, mechanism: { type: 'plate' } },
    { id: 'hatch', label: 'Trappe', at: [-0.2, 1.3], y: 0.04, size: [0.65, 0.08, 0.3], color: '#6ed1ff', solid: false, mechanism: { type: 'exit', locked: true } },
    { id: 'door', label: 'Porte', at: [0.85, 1.5], size: [0.15, 1, 0.9], color: '#c26b3f', solid: true, mechanism: { type: 'door', travel: [0, 0.9, 0] } },
    { id: 'shutter', label: 'Obturateur', at: [1.45, 1.4], y: 0.3, size: [0.3, 0.34, 0.12], color: '#8d9da6', solid: true,
      mechanism: { type: 'slider', travel: [0, 0.3, 0], blocksLight: false } },
    { id: 'projector', label: 'Projecteur', at: [2.7, 2.4], y: 0.11, size: [0.15, 0.18, 0.15], color: '#b87944', solid: false,
      mechanism: { type: 'projector', radians: 0, range: 3, controlled: false } },
    { id: 'filter', label: 'Filtre rouge', at: [2.7, 1.7], y: 0.11, size: [0.22, 0.22, 0.04], color: '#e0453a', solid: false,
      mechanism: { type: 'optical-filter', spectrum: 'red', controlled: false } },
    { id: 'mirror', label: 'Miroir', at: [2.05, -0.75], y: 0.35, size: [0.5, 0.5, 0.05], color: '#75aea9', solid: false, mechanism: { type: 'mirror', axis: 'y' } },
    { id: 'receiver', label: 'Détecteur rouge', at: [2.7, 1], y: 0.11, size: [0.17, 0.21, 0.18], color: '#76da9b', solid: false,
      mechanism: { type: 'receiver', spectrum: 'red' } },
    { id: 'receiver-lamp', label: 'Voyant du détecteur', at: [2.25, 1], size: [0.16, 0.16, 0.16], color: '#a6f0c4', solid: false, mechanism: { type: 'lamp' } },
    { id: 'weight', label: 'Plaque de poids', at: [0.2, -0.75], y: 0.015, size: [0.34, 0.03, 0.34], color: '#59c3a6', solid: false,
      mechanism: { type: 'weight-plate', threshold: 2 } },
    { id: 'push', label: 'Bloc poussable', at: [-0.4, -0.75], size: [0.24, 0.28, 0.24], color: '#7b6be0', solid: true,
      mechanism: { type: 'push-block', weight: 3 } },
  ];
  const entities: Entity[] = specs.map(({ at: [x, z], y, label, ...entity }) => ({
    ...entity, label: label ?? entity.id, position: [x, y ?? entity.size[1] / 2, z],
  }));
  return roomSchema.parse({
    ...shell,
    title: 'Galerie du kit low poly',
    spawn: [0, 0, 2.3],
    entities: [...shell.entities, ...entities],
    links: [
      { from: 'switch', to: 'lamp', input: 'in' },
      { from: 'button', to: 'logic', input: 'in' },
      { from: 'crank', to: 'gear', input: 'in' },
      { from: 'terminal', to: 'terminal-lamp', input: 'in' },
      { from: 'receiver', to: 'receiver-lamp', input: 'in' },
    ],
  });
}

import { kitColliders } from './asset-kit';
import { createClosedRoom } from './room-builder';
import { roomSchema, type Entity, type Room } from './room';

/**
 * Demo room at human scale: R-01 (38 cm) in a 2.5 m high office. The door, its switch and the
 * desk are built for humans; the robot drives under the table, climbs a plank onto the desk to
 * reach the switch, and carries a module to the socket by the door. Everything is data: no
 * room-specific code in the runtime.
 */
export function demoRoom(): Room {
  const shell = createClosedRoom('demo-office', 'Bureau à taille humaine', { width: 6, depth: 5, height: 2.5 });
  const wall = '#d9d2c1';
  const painted = { material: 'concrete', tint: '#f4ead6', scale: 1.6 };
  const kept = shell.entities.filter(entity => entity.id !== 'north').map(entity => {
    const { finish: _finish, ...rest } = entity;
    void _finish;
    if (entity.id === 'floor') return { ...rest, color: '#8b6b4e', surface: { material: 'wood', scale: 1.2, faces: { top: { material: 'wood', scale: 1.2 } } } };
    if (entity.id === 'ceiling') return { ...rest, color: '#d8d8d2', surface: { material: 'panels', tint: '#e4e4de', scale: 1.2 } };
    return { ...rest, color: wall, surface: painted };
  });
  // North wall with a human doorway (1 m × 2.1 m) at x = -1.6, opening on a small alcove.
  const north: Entity[] = [
    { id: 'north-west', label: 'Mur nord', position: [-2.625, 1.25, -2.575], size: [1.05, 2.5, 0.15], color: wall, solid: true, surface: painted },
    { id: 'north-east', label: 'Mur nord', position: [1.025, 1.25, -2.575], size: [4.25, 2.5, 0.15], color: wall, solid: true, surface: painted },
    { id: 'lintel', label: 'Linteau', position: [-1.6, 2.3, -2.575], size: [1, 0.4, 0.15], color: wall, solid: true, surface: painted },
  ];
  const alcove: Entity[] = [
    { id: 'alcove-floor', label: 'Sol du réduit', position: [-1.6, -0.075, -3.25], size: [1.3, 0.15, 1.2], color: '#6f7a80', solid: true, surface: { material: 'concrete' } },
    { id: 'alcove-west', label: 'Réduit', position: [-2.175, 1.25, -3.25], size: [0.15, 2.5, 1.2], color: '#6f7a80', solid: true, surface: { material: 'concrete' } },
    { id: 'alcove-east', label: 'Réduit', position: [-1.025, 1.25, -3.25], size: [0.15, 2.5, 1.2], color: '#6f7a80', solid: true, surface: { material: 'concrete' } },
    { id: 'alcove-back', label: 'Réduit', position: [-1.6, 1.25, -3.925], size: [1.3, 2.5, 0.15], color: '#6f7a80', solid: true, surface: { material: 'concrete' } },
    { id: 'alcove-ceiling', label: 'Réduit', position: [-1.6, 2.575, -3.25], size: [1.3, 0.15, 1.2], color: '#6f7a80', solid: true, castShadow: false, surface: { material: 'concrete' } },
  ];
  const furniture = (id: string, label: string, model: 'table' | 'chair', position: Entity['position'], size: Entity['size'], color: string, yaw?: number): Entity => {
    const entity: Entity = { id, label, position, size, color, solid: true, model, colliders: kitColliders(model, size) };
    return yaw ? { ...entity, yaw } : entity;
  };
  const decor = (id: string, label: string, model: Entity['model'], position: Entity['position'], size: Entity['size'], color: string, yaw = 0): Entity =>
    ({ id, label, position, size, color, solid: true, model, ...(yaw ? { yaw } : {}) });
  return roomSchema.parse({
    ...shell,
    spawn: [0.2, 0, 1.3],
    lighting: { ambient: 0.8, ambientColor: '#fff4e0', sun: false },
    entities: [
      ...kept, ...north, ...alcove,
      // The human door slides into the wall. It obeys the AND of the socket and the wall switch.
      { id: 'door', label: 'Porte', position: [-1.6, 1.05, -2.575], size: [1, 2.1, 0.08], color: '#8a5a3a', solid: true,
        surface: { material: 'wood', tint: '#c49a74', scale: 0.8 }, mechanism: { type: 'door', travel: [1.05, 0, 0] } },
      { id: 'power', label: 'Autorisation de la porte', position: [-0.4, 2.42, -2.47], size: [0.1, 0.06, 0.04], color: '#7ee0a1', solid: false, mechanism: { type: 'and' } },
      { id: 'door-lamp', label: 'Voyant de porte', position: [-0.85, 2.15, -2.46], size: [0.16, 0.12, 0.08], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } },
      // Desk against the north wall; the switch is at human height, out of reach from the floor.
      furniture('desk', 'Bureau', 'table', [1.2, 0.375, -2.08], [1.6, 0.75, 0.84], '#7a5c43'),
      { id: 'wall-switch', label: 'Interrupteur de la porte', position: [1.2, 1.3, -2.465], size: [0.14, 0.2, 0.07], color: '#ffd166', solid: false,
        mechanism: { type: 'switch', initial: false } },
      { id: 'switch-mark', label: 'Inscription', position: [1.2, 1.55, -2.495], size: [0.5, 0.14, 0.01], color: '#3a3a3a', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'PORTE', clue: true } },
      // A plank leaning on the desk: 0.75 m over 2.5 m, the steepest slope R-01 climbs.
      { id: 'plank', label: 'Planche', position: [1.2, 0.375, -0.41], size: [0.6, 0.75, 2.5], color: '#b48a5a', solid: false,
        shape: 'ramp', slope: '-z', surface: { material: 'wood', tint: '#d9b88f', scale: 0.6 } },
      decor('monitor', 'Écran', 'monitor', [0.65, 0.95, -2.3], [0.5, 0.4, 0.2], '#30383c'),
      decor('desk-lamp', 'Lampe de bureau', 'desk-lamp', [1.8, 0.95, -2.3], [0.2, 0.4, 0.2], '#c9b37a'),
      furniture('desk-chair', 'Chaise de bureau', 'chair', [0.3, 0.425, -1.3], [0.45, 0.85, 0.45], '#3f4a52'),
      // Work table: the module lies under it, in its shadow; a mark only the robot lamp reveals.
      furniture('work-table', 'Table de travail', 'table', [-1.4, 0.375, 0.6], [1.6, 0.75, 0.9], '#6d665c'),
      furniture('chair-a', 'Chaise', 'chair', [-1.4, 0.425, 1.45], [0.45, 0.85, 0.45], '#5a4a3a'),
      { id: 'module', label: 'Module d’ouverture', position: [-1.75, 0.09, 0.55], size: [0.2, 0.16, 0.18], color: '#f0ad73', solid: false, mechanism: { type: 'item' } },
      { id: 'module-mark', label: 'Flèche cachée', position: [-1.2, 0.006, 0.55], size: [0.36, 0.01, 0.24], color: '#7ef0ff', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow', clue: true, reveal: 'robot-lamp' } },
      { id: 'socket', label: 'Socle du module', position: [-0.6, 0.085, -2.2], size: [0.33, 0.17, 0.33], color: '#528c84', solid: false,
        mechanism: { type: 'socket', item: 'module' } },
      { id: 'socket-mark', label: 'Repère du socle', position: [-0.6, 0.006, -1.8], size: [0.3, 0.01, 0.3], color: '#f0ad73', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'square', clue: true } },
      { id: 'alcove-plate', label: 'Sortie du bureau', position: [-1.6, 0.015, -3.25], size: [0.9, 0.03, 1], color: '#7ee0a1', solid: false,
        mechanism: { type: 'plate' } },
      // Human-scale decor: storage, a bin, cables. Big and solid, so the robot feels small.
      // Turned to face the room (front +Z of the kit model): the shelf by a quarter, the locker by three.
      decor('shelf', 'Étagère', 'shelf', [-2.78, 0.9, -0.9], [0.4, 1.8, 1], '#6f6a60', 1),
      decor('locker', 'Casier', 'locker', [2.75, 0.9, -0.6], [0.45, 1.8, 0.6], '#5d7380', 3),
      decor('crate', 'Carton', 'cargo-crate', [2.6, 0.25, 0.4], [0.5, 0.5, 0.5], '#b08d5f'),
      decor('cable-reel', 'Touret', 'cable-reel', [-2.6, 0.3, 2.0], [0.36, 0.6, 0.6], '#8a5a3a'),
      // Office life: displays and furniture at human scale, all off the robot's route.
      { id: 'robot-poster', label: 'Affiche R-01', position: [-2.995, 1.5, -0.2], size: [0.01, 0.85, 0.6], color: '#0f2d3a', solid: false,
        mechanism: { type: 'decal', facing: '+x', content: 'artwork', artwork: 'robot-poster', frame: 'none', clue: false, reveal: 'always' } },
      { id: 'whiteboard', label: 'Tableau blanc', position: [-1.0, 1.4, 2.47], size: [1.2, 0.8, 0.05], color: '#9aa4ab', solid: false, model: 'whiteboard', yaw: 2 },
      { id: 'board-note', label: 'Schéma au tableau', position: [-1.0, 1.42, 2.44], size: [0.9, 0.55, 0.01], color: '#2b2d42', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'artwork', artwork: 'diagram', frame: 'none', clue: false, reveal: 'always' } },
      { id: 'clock', label: 'Horloge', position: [2.4, 1.95, -2.475], size: [0.35, 0.35, 0.05], color: '#2c343a', solid: false, model: 'clock' },
      { id: 'desk-note', label: 'Note sur le bureau', position: [1.75, 0.756, -1.95], size: [0.21, 0.01, 0.297], color: '#fbf8ef', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'document', frame: 'none', clue: true, reveal: 'always',
          document: { title: 'Rappel', lines: ['La porte demande :', '1. le module sur le socle', '2. l’interrupteur PORTE', '', 'Planche contre le bureau.'] } } },
      decor('bookcase', 'Bibliothèque', 'bookcase', [-2.8, 0.95, 0.9], [0.35, 1.9, 0.9], '#6b4f3a', 1),
      decor('plant', 'Plante', 'plant', [2.7, 0.45, 2.2], [0.45, 0.9, 0.45], '#3f8f4a'),
      decor('bin', 'Corbeille', 'trash-bin', [2.3, 0.225, -1.4], [0.32, 0.45, 0.32], '#4f5b62'),
      { id: 'ceiling-light', label: 'Plafonnier', position: [0.4, 2.45, 0], size: [1.2, 0.08, 0.4], color: '#fff6e0', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 6, range: 6 } },
      { id: 'alcove-light', label: 'Applique du réduit', position: [-1.6, 1.9, -3.75], size: [0.25, 0.3, 0.2], color: '#ffe0a8', solid: false,
        mechanism: { type: 'light', kind: 'point', style: 'wall', intensity: 2, range: 2.5 } },
    ],
    links: [
      { from: 'socket', to: 'power', input: 'a' },
      { from: 'wall-switch', to: 'power', input: 'b' },
      { from: 'power', to: 'door', input: 'in' },
      { from: 'power', to: 'door-lamp', input: 'in' },
    ],
  });
}

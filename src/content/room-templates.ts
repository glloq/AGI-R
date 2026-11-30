import { kitColliders } from './asset-kit';
import { createClosedRoom } from './room-builder';
import { roomSchema, type Entity, type Room } from './room';

/**
 * Room models of AGI-R Studio: closed, windowless rooms that stay fully editable (size,
 * materials, partitions, obstacles, doors, robot start, lights). Furniture is placed relative to
 * the walls, so every size the builder accepts (2–12 m wide or deep, 2–4 m high) stays valid.
 */
export interface TemplateSize {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

export const roomTemplates = {
  empty: { label: 'Salle vide', description: 'Base neutre pour une nouvelle énigme.' },
  'tech-lab': { label: 'Laboratoire technique', description: 'Paillasses, panneaux et instruments.' },
  workshop: { label: 'Atelier industriel', description: 'Machines, obstacles et mécanismes.' },
  'optics-lab': { label: 'Laboratoire optique', description: 'Projection, miroirs, lumière et ombres.' },
} as const;

export type TemplateId = keyof typeof roomTemplates;

type Surface = NonNullable<Entity['surface']>;

function shell(id: string, title: string, size: TemplateSize, surfaces: { floor: Surface; walls: Surface; ceiling: Surface }) {
  const room = createClosedRoom(id, title, size);
  return {
    ...room,
    entities: room.entities.map(entity => {
      const { finish: _finish, ...rest } = entity;
      void _finish;
      const surface = entity.id === 'floor' ? surfaces.floor : entity.id === 'ceiling' ? surfaces.ceiling : surfaces.walls;
      return { ...rest, surface };
    }),
  };
}

const ceilingLight = (height: number, x = 0, z = 0, id = 'ceiling-light'): Entity => ({
  id, label: 'Plafonnier', position: [x, height - 0.05, z], size: [1, 0.08, 0.4], color: '#fff6e0', solid: false,
  mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 5, range: 6, on: true, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false },
});

const prop = (id: string, label: string, model: Entity['model'], position: Entity['position'], size: Entity['size'], color: string, extra: Partial<Entity> = {}): Entity =>
  ({ id, label, position, size, color, solid: true, model, ...extra });

/** Builds a room from a model at the requested size, validated like any document. */
export function buildTemplate(template: TemplateId, size: TemplateSize, id = 'studio-room'): Room {
  const { width: w, depth: d, height: h } = size;
  const label = roomTemplates[template].label;
  const spawn: Entity['position'] = [0, 0, d / 2 - 0.6];
  // Inner faces of the walls: x = ±w/2, z = ±d/2.
  const north = -d / 2;
  const east = w / 2;
  const west = -w / 2;
  let room;
  let entities: Entity[] = [];
  switch (template) {
    case 'empty':
      room = shell(id, label, size, { floor: { material: 'concrete', tint: '#c9ccc8' }, walls: { material: 'painted', tint: '#e7e2d6' }, ceiling: { material: 'panels', tint: '#dcdcd6' } });
      entities = [ceilingLight(h)];
      break;
    case 'tech-lab': {
      room = shell(id, label, size, { floor: { material: 'tiles', tint: '#e8ecee' }, walls: { material: 'panels', tint: '#dfe6ea' }, ceiling: { material: 'panels', tint: '#eef0f2' } });
      const bench = Math.min(1.6, w - 1.2);
      entities = [
        ceilingLight(h, 0, 0),
        prop('bench-north', 'Paillasse', 'table', [0, 0.45, north + 0.4], [bench, 0.9, 0.7], '#c9d3d8', { colliders: kitColliders('table', [bench, 0.9, 0.7]) }),
        prop('locker', 'Armoire', 'locker', [east - 0.25, 0.9, north + 0.6], [0.45, 1.8, 0.6], '#6f8796', { yaw: 3 }),
        { id: 'monitor', label: 'Instrument', position: [-bench / 4, 1.1, north + 0.3], size: [0.5, 0.4, 0.2], color: '#2c3a42', solid: true, model: 'monitor' },
        { id: 'keypad', label: 'Panneau de commande', position: [west + 0.03, 1.2, 0], size: [0.05, 0.3, 0.2], color: '#3a4a52', solid: false, model: 'keypad', yaw: 1 },
        { id: 'lab-sign', label: 'Signalétique', position: [0, 1.7, north + 0.005], size: [0.8, 0.2, 0.01], color: '#2a6f9a', solid: false,
          mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'LABO TECHNIQUE', clue: false, reveal: 'always', frame: 'none' } },
        { id: 'microscope', label: 'Microscope', position: [bench / 4, 1.07, north + 0.4], size: [0.22, 0.34, 0.28], color: '#e9eef0', solid: true, model: 'microscope' },
        { id: 'whiteboard', label: 'Tableau blanc', position: [east - 0.03, 1.4, 0.2], size: [0.05, 0.8, Math.min(1.2, size.depth - 1.6)], color: '#9aa4ab', solid: false, model: 'whiteboard', yaw: 3 },
        { id: 'filing', label: 'Classeur', position: [west + 0.33, 0.65, north + 0.3], size: [0.6, 1.3, 0.45], color: '#7d8a92', solid: true, model: 'filing-cabinet', yaw: 1 },
        { id: 'plant', label: 'Plante', position: [east - 0.3, 0.45, d / 2 - 0.3], size: [0.45, 0.9, 0.45], color: '#3f8f4a', solid: true, model: 'plant' },
        { id: 'lab-plan', label: 'Plan affiché', position: [west + 0.005, 1.4, 0.6], size: [0.01, 0.5, 0.75], color: '#1f4e8c', solid: false,
          mechanism: { type: 'decal', facing: '+x', content: 'artwork', artwork: 'blueprint', frame: 'metal', clue: false, reveal: 'always' } },
      ];
      break;
    }
    case 'workshop':
      room = shell(id, label, size, { floor: { material: 'tread-plate' }, walls: { material: 'brick', tint: '#d9cfc4' }, ceiling: { material: 'grating', tint: '#bfc5c8' } });
      entities = [
        ceilingLight(h, 0, 0),
        prop('generator', 'Machine', 'generator', [west + 0.6, 0.4, north + 0.4], [1, 0.8, 0.6], '#5e6f3a'),
        prop('crate-a', 'Caisse', 'cargo-crate', [east - 0.4, 0.25, north + 0.4], [0.5, 0.5, 0.5], '#9c7a4f'),
        prop('crate-b', 'Caisse', 'cargo-crate', [east - 0.4, 0.75, north + 0.4], [0.5, 0.5, 0.5], '#9c7a4f'),
        prop('tank', 'Citerne', 'tank', [east - 0.45, 0.8, 0], [0.8, 1.6, 0.8], '#7d8a8f'),
        { id: 'hazard-step', label: 'Marche', position: [0, 0.06, 0.2], size: [1.2, 0.12, 0.6], color: '#3d4a52', solid: true,
          surface: { material: 'grating', faces: { south: { material: 'hazard' } } } },
        prop('drill', 'Perceuse à colonne', 'drill-press', [west + 0.35, 0.8, d / 2 - 0.5], [0.6, 1.6, 0.5], '#5e6f3a', { yaw: 1 }),
        { id: 'safety', label: 'Affiche de sécurité', position: [0, 1.5, north + 0.005], size: [0.5, 0.7, 0.01], color: '#f2c232', solid: false,
          mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'safety-poster', frame: 'none', clue: false, reveal: 'always' } },
      ];
      break;
    case 'optics-lab':
      room = shell(id, label, size, { floor: { material: 'concrete', tint: '#5c6266' }, walls: { material: 'painted', tint: '#4a5156' }, ceiling: { material: 'panels', tint: '#5a6064' } });
      entities = [
        { id: 'projector', label: 'Projecteur', position: [0, 0.5, 0.6], size: [0.15, 0.18, 0.15], color: '#b87944', solid: false,
          mechanism: { type: 'projector', radians: 0, range: 5, controlled: false } },
        { id: 'mirror', label: 'Miroir', position: [0, 0.5, -0.6], size: [0.5, 0.5, 0.05], color: '#75aea9', solid: false, mechanism: { type: 'mirror', axis: 'y' } },
        { id: 'receiver', label: 'Détecteur', position: [Math.min(1.2, east - 0.4), 0.5, -0.6], size: [0.17, 0.21, 0.18], color: '#76da9b', solid: false,
          mechanism: { type: 'receiver' } },
        { id: 'indicator', label: 'Voyant', position: [Math.min(1.2, east - 0.4), 0.73, -0.6], size: [0.2, 0.16, 0.2], color: '#a6f0c4', solid: false, mechanism: { type: 'lamp' } },
        prop('optical-table', 'Table optique', 'optical-table', [west + 0.6, 0.4, d / 2 - 0.9], [1, 0.8, 0.8], '#2c343a',
          { colliders: kitColliders('optical-table', [1, 0.8, 0.8]) }),
        { id: 'lens', label: 'Support de lentille', position: [west + 0.4, 0.95, d / 2 - 0.9], size: [0.14, 0.3, 0.12], color: '#9aa4ab', solid: true, model: 'lens-mount' },
                { id: 'spot', label: 'Spot à ombre', position: [west + 0.3, 1.2, 0], size: [0.2, 0.2, 0.3], color: '#f4efe0', solid: false,
          mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 6, range: 6, angle: 0.5, yaw: Math.PI / 2, pitch: -0.15, shadows: true, on: true } },
      ];
      break;
  }
  return roomSchema.parse({
    ...room, spawn,
    lighting: template === 'optics-lab' ? { ambient: 0.5, sun: false } : { ambient: 0.9, sun: false },
    entities: [...room.entities, ...entities],
    links: template === 'optics-lab' ? [{ from: 'receiver', to: 'indicator', input: 'in' }] : [],
  });
}

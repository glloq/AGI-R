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
  office: { label: 'Bureau', description: 'Poste de travail, classeurs, tableau de liège.' },
  'break-room': { label: 'Salle de pause', description: 'Cuisine, distributeur, table et chaises.' },
  'living-room': { label: 'Salon', description: 'Canapé, tapis, table basse, bibliothèque.' },
  storage: { label: 'Réserve', description: 'Rayonnages, cartons et palettes.' },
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
    case 'office': {
      room = shell(id, label, size, { floor: { material: 'carpet', tint: '#9aa0b8' }, walls: { material: 'plaster', tint: '#efe9dc' }, ceiling: { material: 'ceiling-tiles' } });
      const deskX = west + 0.8;
      entities = [
        ceilingLight(h, 0, 0),
        prop('desk', 'Bureau', 'desk', [deskX, 0.375, north + 0.35], [1.4, 0.75, 0.7], '#c8b08a', { colliders: kitColliders('desk', [1.4, 0.75, 0.7]) }),
        prop('office-chair', 'Fauteuil de bureau', 'office-chair', [deskX - 0.2, 0.5, north + 1.02], [0.6, 1, 0.6], '#2f4858', { yaw: 2 }),
        prop('monitor', 'Écran', 'monitor', [deskX - 0.25, 0.95, north + 0.2], [0.5, 0.4, 0.2], '#2c3a42'),
        prop('printer', 'Imprimante', 'printer', [deskX + 0.4, 0.925, north + 0.3], [0.5, 0.35, 0.45], '#d9dde0'),
        prop('filing', 'Classeur', 'filing-cabinet', [east - 0.3, 0.65, north + 0.31], [0.45, 1.3, 0.6], '#7d8a92'),
        prop('water-cooler', 'Fontaine à eau', 'water-cooler', [east - 0.25, 0.65, 0.05], [0.32, 1.3, 0.32], '#e8eef0'),
        prop('coat-rack', 'Portemanteau', 'coat-rack', [west + 0.3, 0.875, d / 2 - 0.35], [0.5, 1.75, 0.5], '#8a6440'),
        { id: 'corkboard', label: 'Tableau de liège', position: [west + 0.015, 1.4, 0.15], size: [0.03, 0.7, 1], color: '#b88a5a', solid: false, model: 'corkboard', yaw: 1 },
        { id: 'office-poster', label: 'Affiche', position: [east - 0.6, 1.55, north + 0.005], size: [0.45, 0.6, 0.01], color: '#2a6f9a', solid: false,
          mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'robot-poster', frame: 'thin', clue: false, reveal: 'always' } },
        prop('bin', 'Corbeille', 'trash-bin', [deskX + 0.95, 0.225, north + 0.3], [0.32, 0.45, 0.32], '#3d4a52'),
      ];
      break;
    }
    case 'break-room':
      room = shell(id, label, size, { floor: { material: 'checker' }, walls: { material: 'tiles', tint: '#eef3f2' }, ceiling: { material: 'ceiling-tiles' } });
      entities = [
        ceilingLight(h, 0, 0),
        prop('counter', 'Plan de travail', 'kitchen-counter', [west + 0.65, 0.45, north + 0.3], [1.2, 0.9, 0.6], '#7d8f99'),
        prop('fridge', 'Réfrigérateur', 'fridge', [west + 1.65, 0.9, north + 0.35], [0.7, 1.8, 0.7], '#e4e8ea'),
        prop('coffee', 'Machine à café', 'coffee-machine', [west + 0.35, 1.075, north + 0.25], [0.25, 0.35, 0.3], '#2c343a'),
        prop('microwave', 'Micro-ondes', 'microwave', [west + 0.85, 1.05, north + 0.25], [0.5, 0.3, 0.38], '#d4d8db'),
        prop('vending', 'Distributeur', 'vending-machine', [east - 0.4, 0.925, -0.2], [0.8, 1.85, 0.9], '#8c2f39', { yaw: 3 }),
        prop('table', 'Table', 'table', [west + 0.75, 0.375, 0.1], [0.9, 0.75, 0.9], '#c8b08a', { colliders: kitColliders('table', [0.9, 0.75, 0.9]) }),
        prop('chair', 'Chaise', 'chair', [west + 0.75, 0.5, -0.6], [0.5, 1, 0.5], '#2f4858', { yaw: 2, colliders: kitColliders('chair', [0.5, 1, 0.5]) }),
        prop('bin', 'Corbeille', 'trash-bin', [east - 0.25, 0.225, d / 2 - 0.25], [0.32, 0.45, 0.32], '#3d4a52'),
        { id: 'menu', label: 'Note de service', position: [west + 0.005, 1.4, 0.1], size: [0.01, 0.3, 0.21], color: '#f4f1e8', solid: false,
          mechanism: { type: 'decal', facing: '+x', content: 'document', document: { title: 'Pause', lines: ['Café : 2 crédits', 'Lavez vos tasses', 'Merci !'] }, frame: 'none', clue: false, reveal: 'always' } },
      ];
      break;
    case 'living-room': {
      room = shell(id, label, size, { floor: { material: 'wood', tint: '#d9b88f' }, walls: { material: 'wallpaper' }, ceiling: { material: 'plaster' } });
      const rugW = Math.min(2, w - 1.4);
      const rugD = Math.min(1.4, d - 1.8);
      // The rug starts just in front of the sofa; the low table, TV and bookcase face it.
      const rugZ = north + 0.85 + rugD / 2;
      entities = [
        ceilingLight(h, 0, 0),
        { id: 'rug', label: 'Tapis', position: [0, 0.006, rugZ], size: [rugW, 0.012, rugD], color: '#8c2f39', solid: false, model: 'rug' },
        prop('coffee-table', 'Table basse', 'coffee-table', [0, 0.012 + 0.21, rugZ], [Math.min(1, rugW - 0.4), 0.42, Math.min(0.55, rugD - 0.3)], '#6e5033'),
        prop('sofa', 'Canapé', 'sofa', [0, 0.4, north + 0.4], [Math.min(1.6, w - 1.4), 0.8, 0.8], '#3d5a80'),
        prop('tv', 'Meuble télé', 'tv-stand', [east - 0.2, 0.5, rugZ], [0.4, 1, Math.min(1.2, d - 1.6)], '#6e5033', { yaw: 3 }),
        prop('bookcase', 'Bibliothèque', 'bookcase', [west + 0.175, 0.95, rugZ], [0.35, 1.9, Math.min(0.9, d - 1.8)], '#6e5033', { yaw: 1 }),
        prop('plant', 'Plante', 'plant', [east - 0.3, 0.45, d / 2 - 0.3], [0.45, 0.9, 0.45], '#3f8f4a'),
        { id: 'painting', label: 'Tableau', position: [0, 1.55, north + 0.005], size: [0.8, 0.55, 0.01], color: '#3d5a80', solid: false,
          mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'landscape', frame: 'wood', clue: false, reveal: 'always' } },
        { id: 'floor-lamp', label: 'Lampadaire', position: [west + 0.3, 0.75, d / 2 - 0.3], size: [0.4, 1.5, 0.4], color: '#fff2d8', solid: false,
          mechanism: { type: 'light', kind: 'point', style: 'floor', intensity: 3, range: 4, on: true, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false } },
      ];
      break;
    }
    case 'storage': {
      room = shell(id, label, size, { floor: { material: 'concrete', tint: '#a9adaa' }, walls: { material: 'brick', tint: '#c9c2b4' }, ceiling: { material: 'grating', tint: '#bfc5c8' } });
      const rack = Math.min(1.8, w - 1.2);
      entities = [
        ceilingLight(h, 0, 0),
        prop('rack-north', 'Rayonnage', 'storage-rack', [0, 1, north + 0.3], [rack, 2, 0.6], '#2f6db3'),
        prop('rack-west', 'Rayonnage', 'storage-rack', [west + 0.3, 1, 0.1], [0.6, 2, Math.min(1.8, d - 2)], '#2f6db3', { yaw: 1 }),
        prop('boxes', 'Pile de cartons', 'stacked-boxes', [east - 0.45, 0.45, north + 1.0], [0.8, 0.9, 0.6], '#b78a55'),
        prop('pallet', 'Palette', 'pallet', [east - 0.5, 0.06, 0.35], [0.8, 0.12, 0.6], '#a07a4a'),
        prop('carton', 'Carton', 'cardboard-box', [east - 0.5, 0.27, 0.35], [0.4, 0.3, 0.3], '#b78a55'),
        prop('barrel', 'Fût', 'barrel', [east - 0.3, 0.45, d / 2 - 0.3], [0.45, 0.9, 0.45], '#2a6f97'),
        { id: 'storage-sign', label: 'Signalétique', position: [0, Math.min(1.9, h - 0.35), d / 2 - 0.005], size: [0.8, 0.2, 0.01], color: '#e2b13c', solid: false,
          mechanism: { type: 'decal', facing: '-z', content: 'text', text: 'RÉSERVE', clue: false, reveal: 'always', frame: 'none' } },
      ];
      break;
    }
  }
  return roomSchema.parse({
    ...room, spawn,
    // Closed rooms: a soft overhead key light casts the room's cached shadows, three faint fill
    // suns give every face its own shade (ADR 0018); optics stays dark.
    lighting: template === 'optics-lab' ? { ambient: 0.5, sun: false }
      : { ambient: 0.7, sun: true, key: { intensity: 1.5, color: '#fff4e0', azimuth: -30, elevation: 72 }, fill: { intensity: 0.3, color: '#dfe8ff', azimuth: 15, elevation: 35 } },
    entities: [...room.entities, ...entities],
    links: template === 'optics-lab' ? [{ from: 'receiver', to: 'indicator', input: 'in' }] : [],
  });
}

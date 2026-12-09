import { createClosedRoom } from '../../../src/content/room-builder';
import { insertPrefab } from '../../../src/content/prefabs';

/** Sandbox scenes assembled from prefabs; loaded on demand by the scene catalogue. */
export const filterRoom = () => insertPrefab(
  { ...createClosedRoom('filter-lab', 'Filtre rouge et détecteur', { width: 4, depth: 4, height: 2.4 }), spawn: [-0.4, 0, 1] },
  'filter', [0, 0, 0],
);

export const photoRoom = () => insertPrefab(
  { ...createClosedRoom('photo-lab', 'Indice photographique', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
  'photo-lock', [0, 0, 0],
);

/** Dim room: projected light reveals the secret better when the ambient light stays low. */
const dim = { ambient: 0.5, ambientColor: '#e8f8ff', sun: false, fill: { intensity: 0.36, color: '#fff1db', azimuth: 15, elevation: 35 } };

export const moireRoom = () => insertPrefab(
  { ...createClosedRoom('moire-lab', 'Moiré en deux trames', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8], lighting: dim },
  'moire', [0, 0, 0],
);

export const cipherRoom = () => {
  const room = insertPrefab(
    { ...createClosedRoom('cipher-lab', 'Secret visuel en deux images', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8], lighting: dim },
    'cipher', [0, 0, 0],
  );
  // The red photo memory, behind the robot: carried, it keeps a second photo (image A, say).
  return { ...room, entities: [...room.entities, {
    id: 'photo-memory', label: 'Disquette mémoire photo', position: [0.7, 0.01, 1.5], size: [0.12, 0.02, 0.12], color: '#d83a3a', solid: false,
    mechanism: { type: 'item', disk: { kind: 'photo', label: 'PHOTO' } },
  } as (typeof room.entities)[number]] };
};

export const transmissionRoom = () => insertPrefab(
  { ...createClosedRoom('transmission-lab', 'Levier et transmission', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.75] },
  'transmission', [0, 0, 0],
);

const gripLab = createClosedRoom('grip-lab', 'Pince et miroir mobile', { width: 4, depth: 4, height: 2.4 });
export const gripRoom = {
  ...gripLab,
  spawn: [0, 0, 0.5],
  entities: [...gripLab.entities,
    { id: 'mobile-mirror', label: 'Miroir mobile', position: [0.16, 0.11, 0.1], size: [0.18, 0.22, 0.035],
      color: '#75aea9', solid: false, grippable: true, mechanism: { type: 'mirror', axis: 'y' } },
    { id: 'sample', label: 'Échantillon à déplacer', position: [-0.7, 0.04, 0.1], size: [0.08, 0.08, 0.08],
      color: '#d8a45f', solid: false, grippable: true },
    { id: 'beam-source', label: 'Projecteur', position: [0, 0.11, 1.2], size: [0.15, 0.18, 0.15],
      color: '#b87944', solid: false, mechanism: { type: 'projector', radians: 0, range: 4 } },
    { id: 'grip-receiver', label: 'Détecteur', position: [0.8, 0.11, 0.1], size: [0.15, 0.18, 0.16],
      color: '#76da9b', solid: false, mechanism: { type: 'receiver' } },
    { id: 'grip-indicator', label: 'Voyant', position: [0.8, 0.29, 0.1], size: [0.16, 0.16, 0.16],
      color: '#a6f0c4', solid: false, mechanism: { type: 'lamp' } },
  ],
  links: [{ from: 'grip-receiver', to: 'grip-indicator', input: 'in' }],
};

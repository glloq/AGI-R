import type { Mechanism } from './room';

type MechanismType = Mechanism['type'];

/**
 * Stable identifiers of the low-poly asset kit. The catalogue is pure data: geometry builders
 * live in src/rendering/kit and must cover every identifier listed here.
 *
 * - `mechanisms`: mechanism types the visual may represent. `decor` assets also fit entities
 *   without mechanism and the listed movable props.
 * - Every visual stays inside the entity box: collisions and interaction never depend on it.
 */
export interface KitAssetInfo {
  readonly label: string;
  /** Reference size in metres (pack export, Studio defaults); visuals adapt to the entity box. */
  readonly size: readonly [number, number, number];
  readonly category: 'mécanisme' | 'optique' | 'structure' | 'décor' | 'éclairage';
  readonly mechanisms: readonly MechanismType[];
  readonly decor?: true;
}

/**
 * Natural colour of each kit asset when it is added from the catalogue (the body shades derive
 * from it); the author can change it in the inspector. Unlisted assets use a neutral steel.
 */
export const kitColors: Readonly<Record<string, string>> = {
  'cargo-crate': '#9c7a4f', barrel: '#2a6f97', toolbox: '#c0392b', table: '#b08d63', chair: '#2f4858', locker: '#6f8796',
  'server-rack': '#2c343a', workbench: '#8a6440', 'cable-reel': '#8a6440', 'desk-lamp': '#2f4858', monitor: '#2c3a42',
  keypad: '#3a4a52', generator: '#5e6f3a', tank: '#7d8a8f', valve: '#c0392b', sign: '#e2b13c', pallet: '#a07a4a',
  'filing-cabinet': '#7d8a92', sofa: '#3d5a80', bookcase: '#6e5033', 'trash-bin': '#3d4a52', 'computer-tower': '#d9dde0',
  'drill-press': '#5e6f3a', conveyor: '#3d4a52', 'optical-table': '#2c343a', desk: '#c8b08a', 'office-chair': '#2f4858',
  'vending-machine': '#8c2f39', armchair: '#9c4a3a', 'coffee-table': '#6e5033', rug: '#8c2f39', 'storage-rack': '#3d4a52',
  'kitchen-counter': '#9fb0b8', shelf: '#6c7a83', 'coat-rack': '#8a6440', plant: '#3f8f4a', 'plant-snake': '#3f8f4a', 'plant-cactus': '#3f8f4a', mug: '#e8eef0', fan: '#5b666d',
  'platform-block': '#7d8f99', 'platform-plate': '#7d8f99', girder: '#c98b12', 'cable-tray': '#5b666d', pillar: '#8b9399',
  'time-clock': '#8f8a7a', 'timecard-rack': '#6e5033', 'shortwave-radio': '#3a3f44', 'cassette-recorder': '#2c343a', dictaphone: '#9aa3a9',
  'key-cabinet': '#6c7a83', 'pressure-gauge': '#2c343a', 'cast-iron-radiator': '#c8bfae', 'wall-ac': '#e8eef0', 'floor-tape': '#e2b13c',
  'emergency-stop': '#c0392b',
  'letter-tray': '#3a3f44', 'architect-lamp': '#3d6b4f', 'breaker-panel': '#b9bfc4', 'electric-meter': '#3a3f44',
  'junction-box': '#9aa3a9', 'pedestal-fan': '#d9dde0', 'extractor-fan': '#d9dde0', 'manhole-cover': '#3a3f44', 'drain-grate': '#5b666d',
  'bench-vise': '#2f5d8a', 'tool-pegboard': '#b08d63', hammer: '#2b2b2b', 'adjustable-wrench': '#8b9399', screwdriver: '#c0392b',
  'hand-truck': '#c0392b', 'welding-cart': '#3d4a52', 'hanging-cables': '#1b1f23', 'fallen-ceiling-tile': '#d9d6cc', 'rubble-pile': '#8b8478',
  'alarm-clock': '#c0392b', thermos: '#2a6f97', boombox: '#2a8f8a', 'playing-cards': '#2a6f97', 'desk-globe': '#2a6f97',
  'fire-extinguisher': '#c0392b', jerrycan: '#4b5d3a', 'gas-bottle': '#2a6f97', 'chain-posts': '#3a3f44',
  'site-barrier': '#c0392b', 'exit-sign': '#2e9e5b', 'rotating-beacon': '#f08a24', 'floor-nightlight': '#7fd3e6', 'instant-photo': '#f2efe6',
  'sticky-note': '#f4e285', 'wall-calendar': '#c0392b', 'planning-board': '#d9dde0', chessboard: '#8a6440',
  dartboard: '#1b1f23', umbrella: '#2f4858', backpack: '#c0392b', 'camp-bed': '#556b2f',
  'mop-bucket': '#e2b13c', 'cleaning-cart': '#2a6f97', stepladder: '#9aa3a9',
  'old-robot': '#8a7f6a', 'charging-dock': '#2e9e5b', 'robot-arm': '#e07b24', 'parts-bin': '#2a6f97', 'evacuation-plan': '#2e9e5b',
  'room-plate': '#2a4f6f', 'floor-arrow': '#e2b13c', typewriter: '#3f5e4a', 'rubber-stamp': '#2a4f6f', 'file-stack': '#2a6f97',
  'investigation-board': '#b08d63', 'drafting-table': '#d9dde0', 'photo-enlarger': '#2c343a', 'developing-trays': '#e8eef0',
  'drying-line': '#3a3f44', safelight: '#c0392b', 'overhead-projector': '#f2efe6', 'cable-protector': '#2b2f33', 'book-stack': '#6e5033',
  'wall-hatch': '#b9c2c7',
  transformer: '#6f7f6a', 'patch-panel': '#1b1f23', 'industrial-socket': '#b9c2c7',
  'disconnect-switch': '#b9c2c7', 'danger-sign': '#e2b13c', 'battery-rack': '#5e6f78', 'cable-coil': '#e07b24', 'card-rack': '#3a4148',
  'circuit-card': '#2f6b3a', 'soldering-station': '#2a5f9e', 'magnifier-lamp': '#e8eef0', multimeter: '#e2b13c', oscilloscope: '#8a949a',
  'power-strip': '#e8eef0', 'tape-drive': '#c9c5b8', compressor: '#c0392b', pump: '#6c7a83', boiler: '#f08a24',
  'hospital-bed': '#5a8fb0', 'iv-stand': '#e8eef0', stretcher: '#3a7d8c', 'first-aid-cabinet': '#e8eef0',
  'medicine-cabinet': '#e8eef0', 'folding-screen': '#a9c9d8', wheelchair: '#2a3f5f', 'medical-scale': '#e8eef0',
  'eye-chart': '#f4f4f0', stethoscope: '#2a5f9e', 'pill-bottles': '#a0581e', 'patient-monitor': '#d9dde0',
  defibrillator: '#2e9e5b', 'medical-waste-bin': '#f2c230', 'exam-lamp': '#e8eef0', 'hand-basin': '#bfe0e6',
  'treatment-cart': '#5a8fb0', 'xray-viewer': '#d9dde0', crutches: '#9aa3a9', 'oxygen-cylinder': '#3f8f6a',
  'lab-bench': '#d9dde0', 'fume-hood': '#e8eef0', centrifuge: '#e8eef0', incubator: '#d9dde0', 'specimen-jars': '#d9c77a',
  'nitrogen-dewar': '#b9c2c7', glovebox: '#b9c2c7', 'safety-shower': '#e2c23c', 'chemical-cabinet': '#f2c230',
  'petri-dishes': '#e9d27a', 'test-tube-rack': '#e8eef0', 'pipette-stand': '#8fb3d9', 'bunsen-burner': '#6c7a83',
  'precision-balance': '#e8eef0', 'lab-stool': '#2a3f5f', 'stirrer-hotplate': '#e8eef0', 'periodic-table': '#f4f4f0',
  'lab-coat': '#f2f4f5', 'distillation-setup': '#b4e3ee', autoclave: '#b9c2c7',
  'mobile-shelving': '#c9ced2', shredder: '#3a4148', photocopier: '#e3dfd3', 'office-safe': '#3d5a4a', switchboard: '#6b4a2e',
  'ticket-dispenser': '#c0392b', 'queue-display': '#ff6a3d', 'archive-boxes': '#c8a46e', 'card-catalog': '#8a6440',
  'pigeonhole-rack': '#a67c52', 'fax-machine': '#d9d4c7',
  'binder-shelf': '#7d8790', 'microfiche-reader': '#d9d4c7', 'pneumatic-station': '#8a949a',
  'reception-counter': '#7a5c3e', 'archive-cart': '#5f6b75', 'tambour-cabinet': '#b9c0c6',
  'safety-fence': '#3a4148', agv: '#e8742b', 'robot-head': '#b9c2c7', 'servo-motor': '#2a5f9e',
  drone: '#d9dde0', quadruped: '#e2b13c', 'lidar-scanner': '#3a4148', 'teach-pendant': '#c9ced2', 'ai-compute-rack': '#2c343a',
  'vision-camera': '#3a4148',
  'robot-vacuum': '#e8eef0', 'robot-controller': '#d9d4c7', 'printer-3d': '#3a4148', 'battery-pack': '#2a3f5f',
  'calibration-target': '#f4f4f0',
  toilet: '#f2f4f5', urinal: '#f2f4f5', 'sink-counter': '#5f6b75', 'toilet-cubicle': '#4f7f9a', 'hand-dryer': '#e8eef0',
  'towel-dispenser': '#e8eef0', 'soap-dispenser': '#e8eef0', 'shower-stall': '#4f8fb0', 'changing-bench': '#c9ced2',
  'restroom-sign': '#2a5f9e', 'steel-column': '#5f7a8c', 'truss-beam': '#c0582b', 'duct-straight': '#b9c2c7',
  'duct-elbow': '#b9c2c7', 'fire-door': '#b8322a', 'guard-rail': '#e2b13c', 'cage-ladder': '#e2b13c',
  'floor-grating': '#7d8790', 'dry-riser': '#c0392b', 'industrial-window': '#3a4148',
  'wooden-door': '#8a5a3a', 'glass-door': '#b9c2c7', 'vault-door': '#7d8790', 'bulkhead-door': '#5f7a6c',
  'airlock-door': '#c9ced2', 'rollup-door': '#9aa3a9', 'cell-bars': '#3a4148', 'floor-hatch': '#7d8790',
  'elevator-doors': '#b9c2c7', 'door-frame': '#d9d4c7', 'airlock-frame': '#5f6b75', 'airlock-panel': '#d9dde0',
  'badge-reader': '#3a4148', intercom: '#b9c2c7', 'door-threshold': '#b9c2c7',
  'door-wedge': '#e8742b', 'bricked-doorway': '#c9c3b8', 'pass-through-hatch': '#d9d4c7', 'elevator-landing': '#b9c2c7',
  'ivy-wall': '#3f7a3a', cobweb: '#d9dde0',
  'broken-glass': '#cfe3ea', puddle: '#7d95a3', 'scattered-papers': '#f4f4f0',
  'weeds-tuft': '#5f8f3a',
  'hanging-neon': '#d9dde0', 'leaking-barrel': '#2a5f9e',
  'smashed-crate': '#a67c52',
  'wake-pod': '#e8eef0',
  'diagnostic-station': '#d9dde0', 'robot-lockers': '#7d8f99', 'test-track': '#4a5258', 'track-marks': '#3a342c',
  'researcher-notebook': '#5a3a22', 'robot-parts-bin': '#2a5f9e', 'spare-track': '#3a3f44', 'eye-tray': '#3a4148',
  'robot-crate': '#a67c52',
  'canteen-table': '#e8d9a8', 'stacked-chairs': '#d9682b', 'serving-counter': '#c3ccd1', 'tray-stack': '#7b5a3c', 'tray-return': '#c3ccd1',
  'industrial-stove': '#c3ccd1', 'range-hood': '#c3ccd1', stockpot: '#c3ccd1', 'dishwasher-hood': '#c3ccd1', 'prep-table': '#c3ccd1',
  'cold-room-door': '#e8eef0', 'dry-store-shelf': '#9aa3a8', 'menu-board': '#8a6440', 'cutlery-station': '#c3ccd1', 'meal-tray': '#a0522d',
  'bread-crates': '#2e7d4f', 'pan-rack': '#2c343a', 'gastronorm-trolley': '#c3ccd1', 'waste-sorting': '#5f6b75', 'drink-dispenser': '#c3ccd1',
  'conference-table': '#8a6a4a', 'meeting-chair': '#3c4f6b', 'ceiling-projector': '#e4e6e8', flipchart: '#c9ced2', 'video-conference-screen': '#2c343a',
  lectern: '#6e5038', 'room-booking-panel': '#2c343a', 'carafe-tray': '#2c343a', 'brochure-rack': '#c9ced2', 'waiting-bench': '#5f6b75',
  turnstile: '#c3ccd1', 'visitor-register': '#6e5038', 'logo-wall': '#c3ccd1', 'site-model': '#3a3f44', 'directory-totem': '#2c343a',
  'staff-mailboxes': '#8f989f', 'umbrella-stand': '#8f989f', 'desk-phone': '#2c343a', 'trophy-cabinet': '#6e5038', 'entrance-mat': '#3a3f44',
  'grow-shelf': '#c9ced2', 'seedling-tray': '#1b1f23', 'watering-can': '#a9b3b8', 'hose-reel': '#c0392b', 'potting-bench': '#8a6440',
  'soil-bags': '#3d6b35', 'terracotta-pots': '#c0643a', 'raised-bed': '#9a7650', 'hydroponic-rack': '#2a6fb8', 'grow-lamp': '#2c343a',
  'climate-controller': '#e4e6e8', wheelbarrow: '#2e7d4f', 'garden-tools-rack': '#8a6440', 'tomato-plant': '#3f8f4a', 'compost-bin': '#8a6440',
  'rain-barrel': '#2e6b3f', 'seed-cabinet': '#9a7650', 'greenhouse-fan': '#c9ced2', 'plant-trolley': '#a9b3b8', 'nutrient-tank': '#5f6b75',
  'nft-table': '#5f6b75', 'dwc-raft-bed': '#2c343a', 'aeroponic-tower': '#2c343a', 'ebb-flow-table': '#2c343a', 'germination-cabinet': '#c9ced2',
  'rockwool-pallet': '#cfd8c8', 'ph-meter': '#e4e6e8', 'ibc-tank': '#5f6b75', 'water-chiller': '#d6dade', 'uv-filter-skid': '#2a5f9e',
  'harvest-cart': '#2a6fb8', 'harvest-crates': '#2e7d4f', 'microgreens-trays': '#1b1f23', 'mushroom-rack': '#a9b3b8',
  'strawberry-gutter': '#2c343a', 'tray-seeder': '#5f6b75', 'irrigation-manifold': '#8f989f',
  'bunk-bed': '#5f6b75', wardrobe: '#9a7650', nightstand: '#9a7650', dresser: '#b08a5c', footlocker: '#4f5b3a',
  'shoe-rack': '#8a6440', 'laundry-hamper': '#c9b26a', 'washing-machine': '#e8eef0', 'tumble-dryer': '#e8eef0', 'ironing-board': '#5f8fb8',
  'laundry-cart': '#8f989f', 'drying-rack': '#c9ced2', 'folded-linen': '#e8eef0', 'detergent-shelf': '#a9b3b8', 'laundry-sink': '#a9b3b8',
  'clothes-rail': '#a9b3b8', 'vacuum-cleaner': '#c0392b', 'laundry-chute': '#8f989f', 'lost-and-found': '#2a6fb8', suitcases: '#2c343a',
};

const logic: MechanismType[] = [
  'and', 'or', 'xor', 'not', 'latch', 'tick-delay', 'sequence', 'signal-timer', 'sum',
  'number-select', 'boolean-select', 'compare', 'to-number',
  'animation', 'animation-state', 'animation-value',
];

export const kitAssets = {
  block: { label: 'Bloc brut', size: [0.4, 0.4, 0.4], category: 'structure', mechanisms: ['photo-clue', 'photo-reader', 'door', 'slider', 'push-block'], decor: true },
  'switch-panel': { label: 'Boîtier interrupteur', size: [0.22, 0.12, 0.22], category: 'mécanisme', mechanisms: ['switch', 'counter', 'timed-button', 'step-button'] },
  'push-button': { label: 'Bouton champignon', size: [0.18, 0.14, 0.18], category: 'mécanisme', mechanisms: ['switch', 'counter', 'timed-button', 'step-button'] },
  'logic-unit': { label: 'Module logique', size: [0.15, 0.13, 0.15], category: 'mécanisme', mechanisms: logic },
  'signal-lamp': { label: 'Voyant à dôme', size: [0.2, 0.16, 0.2], category: 'mécanisme', mechanisms: ['lamp'] },
  'blast-door': { label: 'Porte industrielle', size: [1.4, 1, 0.15], category: 'structure', mechanisms: ['door', 'slider'] },
  shutter: { label: 'Obturateur à lames', size: [0.3, 0.34, 0.12], category: 'optique', mechanisms: ['slider', 'door'] },
  crank: { label: 'Manivelle', size: [0.3, 0.1, 0.1], category: 'mécanisme', mechanisms: ['crank'] },
  lever: { label: 'Levier', size: [0.1, 0.4, 0.1], category: 'mécanisme', mechanisms: ['lever'] },
  gear: { label: 'Engrenage', size: [0.4, 0.4, 0.08], category: 'mécanisme', mechanisms: ['gear'] },
  mirror: { label: 'Miroir cerclé', size: [0.5, 0.5, 0.05], category: 'optique', mechanisms: ['mirror'] },
  'mirror-concave': { label: 'Miroir concave', size: [0.5, 0.5, 0.06], category: 'optique', mechanisms: ['mirror'] },
  'mirror-convex': { label: 'Miroir convexe', size: [0.5, 0.5, 0.06], category: 'optique', mechanisms: ['mirror'] },
  lens: { label: 'Lentille sur monture', size: [0.3, 0.3, 0.05], category: 'optique', mechanisms: ['lens'] },
  'optical-rail': { label: 'Rail optique gradué', size: [1.2, 0.04, 0.1], category: 'optique', mechanisms: [], decor: true },
  'optical-carriage': { label: 'Chariot de rail', size: [0.14, 0.08, 0.14], category: 'optique', mechanisms: ['slider'] },
  'beam-splitter': { label: 'Séparateur de faisceau', size: [0.3, 0.3, 0.04], category: 'optique', mechanisms: ['splitter'] },
  prism: { label: 'Prisme', size: [0.2, 0.25, 0.2], category: 'optique', mechanisms: ['prism'] },
  'optical-diaphragm': { label: 'Diaphragme ou masque', size: [0.4, 0.4, 0.04], category: 'optique', mechanisms: ['aperture'] },
  'photodiode-array': { label: 'Matrice photosensible', size: [0.5, 0.5, 0.06], category: 'optique', mechanisms: ['photo-matrix'] },
  projector: { label: 'Émetteur de rayon à lentille', size: [0.15, 0.18, 0.15], category: 'optique', mechanisms: ['projector'] },
  'slide-projector': { label: 'Projecteur à disquette', size: [0.3, 0.24, 0.34], category: 'optique', mechanisms: ['photo-projector'] },
  receiver: { label: 'Détecteur optique', size: [0.17, 0.21, 0.18], category: 'optique', mechanisms: ['receiver'] },
  'filter-frame': { label: 'Cadre de filtre', size: [0.22, 0.22, 0.04], category: 'optique', mechanisms: ['optical-filter'] },
  module: { label: 'Module transportable', size: [0.22, 0.16, 0.18], category: 'mécanisme', mechanisms: ['item'] },
  socket: { label: 'Socle de module', size: [0.33, 0.17, 0.33], category: 'mécanisme', mechanisms: ['socket'] },
  'floor-plate': { label: 'Plaque au sol', size: [0.6, 0.03, 0.6], category: 'mécanisme', mechanisms: ['plate', 'weight-plate'] },
  'cargo-crate': { label: 'Caisse renforcée', size: [0.5, 0.5, 0.5], category: 'décor', mechanisms: ['push-block'], decor: true },
  terminal: { label: 'Console terminal', size: [0.4, 0.38, 0.22], category: 'mécanisme', mechanisms: ['terminal'] },
  'ai-console': { label: 'Console AGI-R', size: [0.5, 0.5, 0.32], category: 'mécanisme', mechanisms: ['ai-console'] },
  floppy: { label: 'Disquette', size: [0.12, 0.02, 0.12], category: 'mécanisme', mechanisms: ['item'] },
  'exit-hatch': { label: 'Trappe de sortie', size: [0.65, 0.08, 0.3], category: 'structure', mechanisms: ['exit'] },
  beacon: { label: 'Balise de visée', size: [0.25, 0.2, 0.12], category: 'optique', mechanisms: ['facing-sensor'] },
  barrel: { label: 'Fût', size: [0.5, 0.8, 0.5], category: 'décor', mechanisms: ['push-block'], decor: true },
  pillar: { label: 'Pilier', size: [0.5, 2.4, 0.5], category: 'décor', mechanisms: [], decor: true },
  'pipe-vertical': { label: 'Conduite verticale', size: [0.3, 2.4, 0.3], category: 'décor', mechanisms: [], decor: true },
  'pipe-horizontal': { label: 'Conduite horizontale', size: [1.8, 0.3, 0.3], category: 'décor', mechanisms: [], decor: true },
  shelf: { label: 'Étagère', size: [1, 1.8, 0.4], category: 'décor', mechanisms: [], decor: true },
  workbench: { label: 'Établi', size: [1.2, 0.9, 0.6], category: 'décor', mechanisms: [], decor: true },
  locker: { label: 'Casier', size: [0.6, 1.8, 0.45], category: 'décor', mechanisms: [], decor: true },
  'server-rack': { label: 'Baie serveur', size: [0.6, 2, 0.7], category: 'décor', mechanisms: [], decor: true },
  vent: { label: 'Grille de ventilation', size: [0.8, 0.5, 0.08], category: 'décor', mechanisms: [], decor: true },
  'cable-reel': { label: 'Touret de câble', size: [0.36, 0.6, 0.6], category: 'décor', mechanisms: ['push-block'], decor: true },
  'traffic-cone': { label: 'Cône de balisage', size: [0.3, 0.5, 0.3], category: 'décor', mechanisms: [], decor: true },
  toolbox: { label: 'Caisse à outils', size: [0.4, 0.25, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  girder: { label: 'Poutrelle', size: [3, 0.25, 0.2], category: 'décor', mechanisms: [], decor: true },
  table: { label: 'Table', size: [1.2, 0.75, 0.7], category: 'décor', mechanisms: [], decor: true },
  chair: { label: 'Chaise', size: [0.45, 0.85, 0.45], category: 'décor', mechanisms: [], decor: true },
  ladder: { label: 'Échelle murale', size: [0.5, 2.2, 0.08], category: 'décor', mechanisms: [], decor: true },
  'desk-lamp': { label: 'Lampe de bureau', size: [0.2, 0.4, 0.2], category: 'décor', mechanisms: [], decor: true },
  monitor: { label: 'Écran', size: [0.5, 0.4, 0.2], category: 'décor', mechanisms: [], decor: true },
  keypad: { label: 'Clavier mural', size: [0.2, 0.3, 0.05], category: 'décor', mechanisms: ['keypad'], decor: true },
  fan: { label: 'Ventilateur', size: [0.6, 0.6, 0.12], category: 'décor', mechanisms: [], decor: true },
  generator: { label: 'Générateur', size: [1, 0.8, 0.6], category: 'décor', mechanisms: [], decor: true },
  tank: { label: 'Citerne', size: [0.8, 1.6, 0.8], category: 'décor', mechanisms: [], decor: true },
  valve: { label: 'Vanne', size: [0.4, 0.4, 0.15], category: 'décor', mechanisms: ['selector'], decor: true },
  sign: { label: 'Panneau de signalisation', size: [0.6, 1.2, 0.08], category: 'décor', mechanisms: [], decor: true },
  'cable-tray': { label: 'Chemin de câbles', size: [2, 0.15, 0.3], category: 'décor', mechanisms: [], decor: true },
  pallet: { label: 'Palette', size: [1.2, 0.15, 0.8], category: 'décor', mechanisms: [], decor: true },
  ramp: { label: 'Rampe antidérapante', size: [0.8, 0.3, 1.4], category: 'structure', mechanisms: [], decor: true },
  stairs: { label: 'Escalier', size: [0.8, 0.6, 1.2], category: 'structure', mechanisms: [], decor: true },
  'platform-plate': { label: 'Plaque de plateforme', size: [1, 0.06, 1], category: 'structure', mechanisms: [], decor: true },
  'platform-block': { label: 'Bloc de plateforme', size: [1, 0.4, 1], category: 'structure', mechanisms: ['elevator'], decor: true },
  'lift-platform': { label: 'Plateforme d’ascenseur', size: [0.8, 0.06, 0.8], category: 'mécanisme', mechanisms: ['elevator'] },
  'lamp-bulb': { label: 'Ampoule suspendue', size: [0.2, 0.4, 0.2], category: 'éclairage', mechanisms: ['light'] },
  'lamp-ceiling': { label: 'Plafonnier', size: [0.8, 0.08, 0.4], category: 'éclairage', mechanisms: ['light'] },
  'lamp-wall': { label: 'Applique murale', size: [0.25, 0.3, 0.2], category: 'éclairage', mechanisms: ['light'] },
  'lamp-floor': { label: 'Lampadaire', size: [0.4, 1.5, 0.4], category: 'éclairage', mechanisms: ['light'] },
  'lamp-spot': { label: 'Projecteur orientable', size: [0.2, 0.2, 0.3], category: 'éclairage', mechanisms: ['light'] },
  'lamp-strip': { label: 'Réglette lumineuse', size: [1.2, 0.06, 0.1], category: 'éclairage', mechanisms: ['light'] },
  'light-sensor': { label: 'Capteur de lumière', size: [0.18, 0.12, 0.18], category: 'éclairage', mechanisms: ['light-sensor'] },
  whiteboard: { label: 'Tableau blanc', size: [1.2, 0.8, 0.05], category: 'décor', mechanisms: [], decor: true },
  'filing-cabinet': { label: 'Classeur à tiroirs', size: [0.45, 1.3, 0.6], category: 'décor', mechanisms: [], decor: true },
  plant: { label: 'Plante en pot', size: [0.45, 0.9, 0.45], category: 'décor', mechanisms: ['push-block'], decor: true },
  'plant-snake': { label: 'Sansevière en pot', size: [0.35, 0.8, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  'plant-cactus': { label: 'Cactus en pot', size: [0.35, 0.75, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  sofa: { label: 'Canapé', size: [1.6, 0.8, 0.8], category: 'décor', mechanisms: [], decor: true },
  bookcase: { label: 'Bibliothèque', size: [0.9, 1.9, 0.35], category: 'décor', mechanisms: [], decor: true },
  clock: { label: 'Horloge murale', size: [0.35, 0.35, 0.05], category: 'décor', mechanisms: [], decor: true },
  'trash-bin': { label: 'Corbeille', size: [0.32, 0.45, 0.32], category: 'décor', mechanisms: ['push-block', 'item'], decor: true },
  microscope: { label: 'Microscope', size: [0.22, 0.34, 0.28], category: 'décor', mechanisms: ['item'], decor: true },
  'beaker-rack': { label: 'Portoir à béchers', size: [0.4, 0.24, 0.12], category: 'décor', mechanisms: ['item'], decor: true },
  'computer-tower': { label: 'Unité centrale', size: [0.2, 0.45, 0.45], category: 'décor', mechanisms: [], decor: true },
  'drill-press': { label: 'Perceuse à colonne', size: [0.5, 1.6, 0.6], category: 'décor', mechanisms: [], decor: true },
  conveyor: { label: 'Convoyeur', size: [2, 0.8, 0.6], category: 'décor', mechanisms: ['conveyor'], decor: true },
  'optical-table': { label: 'Table optique', size: [1.4, 0.8, 0.9], category: 'décor', mechanisms: [], decor: true },
  'laser-emitter': { label: 'Émetteur laser', size: [0.18, 0.16, 0.3], category: 'optique', mechanisms: ['projector'] },
  key: { label: 'Clé', size: [0.16, 0.04, 0.08], category: 'mécanisme', mechanisms: ['item'] },
  keyhole: { label: 'Serrure', size: [0.2, 0.3, 0.12], category: 'mécanisme', mechanisms: ['socket'] },
  'lens-mount': { label: 'Support de lentille', size: [0.14, 0.3, 0.12], category: 'optique', mechanisms: ['optical-filter'], decor: true },
  desk: { label: 'Bureau à caisson', size: [1.4, 0.75, 0.7], category: 'décor', mechanisms: [], decor: true },
  'office-chair': { label: 'Fauteuil de bureau', size: [0.6, 1, 0.6], category: 'décor', mechanisms: ['push-block'], decor: true },
  printer: { label: 'Imprimante', size: [0.5, 0.35, 0.45], category: 'décor', mechanisms: [], decor: true },
  'water-cooler': { label: 'Fontaine à eau', size: [0.32, 1.3, 0.32], category: 'décor', mechanisms: [], decor: true },
  'coat-rack': { label: 'Portemanteau', size: [0.5, 1.75, 0.5], category: 'décor', mechanisms: [], decor: true },
  corkboard: { label: 'Tableau de liège', size: [1, 0.7, 0.03], category: 'décor', mechanisms: [], decor: true },
  'cardboard-box': { label: 'Carton', size: [0.4, 0.3, 0.3], category: 'décor', mechanisms: ['push-block', 'item'], decor: true },
  fridge: { label: 'Réfrigérateur', size: [0.7, 1.8, 0.7], category: 'décor', mechanisms: [], decor: true },
  'kitchen-counter': { label: 'Plan de travail avec évier', size: [1.2, 0.9, 0.6], category: 'décor', mechanisms: [], decor: true },
  'coffee-machine': { label: 'Machine à café', size: [0.25, 0.35, 0.3], category: 'décor', mechanisms: ['item'], decor: true },
  mug: { label: 'Tasse', size: [0.11, 0.1, 0.09], category: 'décor', mechanisms: ['item'], decor: true },
  microwave: { label: 'Micro-ondes', size: [0.5, 0.3, 0.38], category: 'décor', mechanisms: [], decor: true },
  'vending-machine': { label: 'Distributeur', size: [0.9, 1.85, 0.8], category: 'décor', mechanisms: [], decor: true },
  armchair: { label: 'Fauteuil', size: [0.8, 0.85, 0.8], category: 'décor', mechanisms: ['push-block'], decor: true },
  'coffee-table': { label: 'Table basse', size: [1, 0.42, 0.55], category: 'décor', mechanisms: ['push-block'], decor: true },
  rug: { label: 'Tapis', size: [2, 0.012, 1.4], category: 'décor', mechanisms: [], decor: true },
  'tv-stand': { label: 'Meuble télé', size: [1.2, 1, 0.4], category: 'décor', mechanisms: [], decor: true },
  'storage-rack': { label: 'Rayonnage lourd', size: [1.8, 2, 0.6], category: 'décor', mechanisms: [], decor: true },
  'stacked-boxes': { label: 'Pile de cartons', size: [0.8, 0.9, 0.6], category: 'décor', mechanisms: ['push-block'], decor: true },
  // Bureau, technique et signalétique (docs/38).
  'time-clock': { label: 'Pointeuse', size: [0.3, 0.4, 0.18], category: 'décor', mechanisms: [], decor: true },
  'timecard-rack': { label: 'Casier de cartes de pointage', size: [0.36, 0.6, 0.06], category: 'décor', mechanisms: [], decor: true },
  'shortwave-radio': { label: 'Poste radio à ondes courtes', size: [0.42, 0.26, 0.2], category: 'décor', mechanisms: [], decor: true },
  'cassette-recorder': { label: 'Magnétophone à cassette', size: [0.3, 0.09, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  dictaphone: { label: 'Dictaphone', size: [0.06, 0.022, 0.12], category: 'décor', mechanisms: ['item'], decor: true },
  'key-cabinet': { label: 'Boîte à clés murale', size: [0.4, 0.45, 0.08], category: 'décor', mechanisms: [], decor: true },
  'pressure-gauge': { label: 'Manomètre à aiguille', size: [0.16, 0.22, 0.08], category: 'décor', mechanisms: [], decor: true },
  'cast-iron-radiator': { label: 'Radiateur en fonte', size: [0.8, 0.6, 0.16], category: 'décor', mechanisms: [], decor: true },
  'wall-ac': { label: 'Climatiseur mural', size: [0.8, 0.28, 0.22], category: 'décor', mechanisms: [], decor: true },
  'floor-tape': { label: 'Bande de marquage au sol', size: [1.2, 0.004, 0.08], category: 'décor', mechanisms: [], decor: true },
  'emergency-stop': { label: 'Arrêt d’urgence sous capot', size: [0.16, 0.24, 0.2], category: 'mécanisme', mechanisms: ['switch', 'counter', 'timed-button', 'step-button'], decor: true },
  // Lot 2 : bureau, atelier, technique, abandon (docs/38).
  'letter-tray': { label: 'Corbeille à courrier', size: [0.34, 0.24, 0.26], category: 'décor', mechanisms: [], decor: true },
  'architect-lamp': { label: 'Lampe d’architecte à pince', size: [0.35, 0.75, 0.25], category: 'décor', mechanisms: [], decor: true },
  'breaker-panel': { label: 'Tableau de disjoncteurs', size: [0.4, 0.5, 0.1], category: 'décor', mechanisms: [], decor: true },
  'electric-meter': { label: 'Compteur électrique', size: [0.2, 0.32, 0.12], category: 'décor', mechanisms: [], decor: true },
  'junction-box': { label: 'Boîte de dérivation', size: [0.2, 0.3, 0.08], category: 'décor', mechanisms: [], decor: true },
  'pedestal-fan': { label: 'Ventilateur sur pied', size: [0.45, 1.3, 0.35], category: 'décor', mechanisms: [], decor: true },
  'extractor-fan': { label: 'Extracteur d’air', size: [0.3, 0.3, 0.1], category: 'décor', mechanisms: [], decor: true },
  'manhole-cover': { label: 'Plaque d’égout', size: [0.7, 0.03, 0.7], category: 'décor', mechanisms: [], decor: true },
  'drain-grate': { label: 'Grille de caniveau', size: [0.6, 0.02, 0.25], category: 'décor', mechanisms: [], decor: true },
  'bench-vise': { label: 'Étau', size: [0.22, 0.18, 0.3], category: 'décor', mechanisms: [], decor: true },
  'tool-pegboard': { label: 'Panneau à outils', size: [1, 0.6, 0.05], category: 'décor', mechanisms: [], decor: true },
  hammer: { label: 'Marteau', size: [0.3, 0.035, 0.11], category: 'décor', mechanisms: ['item'], decor: true },
  'adjustable-wrench': { label: 'Clé à molette', size: [0.25, 0.02, 0.07], category: 'décor', mechanisms: ['item'], decor: true },
  screwdriver: { label: 'Tournevis', size: [0.2, 0.025, 0.025], category: 'décor', mechanisms: ['item'], decor: true },
  'hand-truck': { label: 'Diable', size: [0.5, 1.2, 0.45], category: 'décor', mechanisms: [], decor: true },
  'welding-cart': { label: 'Chariot de soudure', size: [0.5, 1.1, 0.6], category: 'décor', mechanisms: [], decor: true },
  'hanging-cables': { label: 'Câbles pendants', size: [0.6, 0.8, 0.3], category: 'décor', mechanisms: [], decor: true },
  'fallen-ceiling-tile': { label: 'Dalle de plafond tombée', size: [0.6, 0.03, 0.6], category: 'décor', mechanisms: [], decor: true },
  'rubble-pile': { label: 'Tas de gravats', size: [0.6, 0.3, 0.5], category: 'décor', mechanisms: [], decor: true },
  'alarm-clock': { label: 'Réveil mécanique', size: [0.12, 0.14, 0.06], category: 'décor', mechanisms: ['item'], decor: true },
  thermos: { label: 'Thermos', size: [0.09, 0.3, 0.09], category: 'décor', mechanisms: ['item'], decor: true },
  boombox: { label: 'Radio-cassette portable', size: [0.5, 0.25, 0.14], category: 'décor', mechanisms: [], decor: true },
  'playing-cards': { label: 'Jeu de cartes étalé', size: [0.4, 0.012, 0.18], category: 'décor', mechanisms: [], decor: true },
  'desk-globe': { label: 'Globe terrestre', size: [0.3, 0.45, 0.3], category: 'décor', mechanisms: [], decor: true },
  // Lot 3 : conduites, sécurité, chantier, petits objets, loisirs, effets oubliés, ménage (docs/38).
  'pipe-elbow': { label: 'Coude de conduite', size: [0.6, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'pipe-tee': { label: 'Té de conduite', size: [0.9, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'pipe-flange': { label: 'Bride de conduite', size: [0.2, 0.36, 0.36], category: 'décor', mechanisms: [], decor: true },
  'fire-extinguisher': { label: 'Extincteur', size: [0.18, 0.55, 0.16], category: 'décor', mechanisms: ['item'], decor: true },
  jerrycan: { label: 'Jerrican', size: [0.36, 0.46, 0.17], category: 'décor', mechanisms: ['push-block', 'item'], decor: true },
  'gas-bottle': { label: 'Bouteille de gaz', size: [0.3, 0.6, 0.3], category: 'décor', mechanisms: ['push-block'], decor: true },
  'chain-posts': { label: 'Poteaux et chaîne', size: [1.2, 0.9, 0.3], category: 'décor', mechanisms: [], decor: true },
  'site-barrier': { label: 'Barrière de chantier', size: [1.5, 1, 0.45], category: 'décor', mechanisms: [], decor: true },
  'exit-sign': { label: 'Bloc de secours « sortie »', size: [0.36, 0.14, 0.08], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'rotating-beacon': { label: 'Gyrophare', size: [0.16, 0.2, 0.16], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'floor-nightlight': { label: 'Veilleuse au sol', size: [0.18, 0.02, 0.18], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'instant-photo': { label: 'Photo instantanée', size: [0.088, 0.006, 0.107], category: 'décor', mechanisms: ['item'], decor: true },
  'sticky-note': { label: 'Post-it', size: [0.076, 0.004, 0.076], category: 'décor', mechanisms: ['item'], decor: true },
  'wall-calendar': { label: 'Calendrier mural', size: [0.3, 0.45, 0.02], category: 'décor', mechanisms: [], decor: true },
  'planning-board': { label: 'Planning à fiches', size: [0.9, 0.6, 0.04], category: 'décor', mechanisms: [], decor: true },
  chessboard: { label: 'Échiquier', size: [0.4, 0.1, 0.4], category: 'décor', mechanisms: [], decor: true },
  dartboard: { label: 'Cible de fléchettes', size: [0.45, 0.45, 0.18], category: 'décor', mechanisms: [], decor: true },
  umbrella: { label: 'Parapluie', size: [0.1, 0.85, 0.1], category: 'décor', mechanisms: ['item'], decor: true },
  backpack: { label: 'Sac à dos', size: [0.32, 0.45, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  'camp-bed': { label: 'Lit de camp', size: [1.9, 0.42, 0.75], category: 'décor', mechanisms: [], decor: true },
  'mop-bucket': { label: 'Seau et serpillière', size: [0.4, 1.2, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  'cleaning-cart': { label: 'Chariot de ménage', size: [0.9, 1, 0.5], category: 'décor', mechanisms: ['push-block'], decor: true },
  stepladder: { label: 'Escabeau', size: [0.5, 1.2, 0.7], category: 'décor', mechanisms: [], decor: true },
  // Lot 4 : ceux d’avant, supports d’indices, labo photo, échelle du robot (docs/38).
  'old-robot': { label: 'Carcasse de robot', size: [0.5, 0.42, 0.45], category: 'décor', mechanisms: ['push-block'], decor: true },
  'charging-dock': { label: 'Station de recharge', size: [0.5, 0.24, 0.35], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'robot-arm': { label: 'Bras robotisé d’atelier', size: [0.6, 1.2, 0.5], category: 'décor', mechanisms: [], decor: true },
  'parts-bin': { label: 'Bac de pièces détachées', size: [0.5, 0.25, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  'evacuation-plan': { label: 'Plan d’évacuation', size: [0.6, 0.42, 0.02], category: 'décor', mechanisms: [], decor: true },
  'room-plate': { label: 'Plaque de salle', size: [0.3, 0.12, 0.02], category: 'décor', mechanisms: [], decor: true },
  'floor-arrow': { label: 'Flèche au sol', size: [0.6, 0.004, 0.3], category: 'décor', mechanisms: [], decor: true },
  typewriter: { label: 'Machine à écrire', size: [0.45, 0.2, 0.38], category: 'décor', mechanisms: [], decor: true },
  'rubber-stamp': { label: 'Tampon et encreur', size: [0.12, 0.1, 0.08], category: 'décor', mechanisms: ['item'], decor: true },
  'file-stack': { label: 'Pile de dossiers', size: [0.32, 0.18, 0.25], category: 'décor', mechanisms: [], decor: true },
  'investigation-board': { label: 'Tableau d’enquête', size: [1, 0.7, 0.04], category: 'décor', mechanisms: [], decor: true },
  'drafting-table': { label: 'Table à dessin', size: [1.2, 1, 0.8], category: 'décor', mechanisms: [], decor: true },
  'photo-enlarger': { label: 'Agrandisseur photo', size: [0.4, 0.9, 0.5], category: 'décor', mechanisms: [], decor: true },
  'developing-trays': { label: 'Bacs de développement', size: [0.9, 0.06, 0.35], category: 'décor', mechanisms: [], decor: true },
  'drying-line': { label: 'Fil de séchage et tirages', size: [1.2, 0.35, 0.06], category: 'décor', mechanisms: [], decor: true },
  safelight: { label: 'Lampe inactinique', size: [0.18, 0.18, 0.12], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'overhead-projector': { label: 'Rétroprojecteur', size: [0.4, 0.6, 0.4], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'cable-protector': { label: 'Passe-câbles au sol', size: [0.9, 0.06, 0.3], category: 'décor', mechanisms: [], decor: true },
  'book-stack': { label: 'Pile de livres', size: [0.3, 0.26, 0.22], category: 'décor', mechanisms: ['push-block'], decor: true },
  'wall-hatch': { label: 'Trappe de visite', size: [0.4, 0.4, 0.04], category: 'décor', mechanisms: [], decor: true },
  // Lot 5 : électrique et technique (docs/38).
  transformer: { label: 'Transformateur', size: [0.8, 1, 0.6], category: 'décor', mechanisms: [], decor: true },
  'patch-panel': { label: 'Panneau de brassage', size: [0.5, 0.2, 0.1], category: 'décor', mechanisms: [], decor: true },
  'industrial-socket': { label: 'Prises industrielles', size: [0.22, 0.3, 0.14], category: 'décor', mechanisms: [], decor: true },
  'disconnect-switch': { label: 'Sectionneur rotatif', size: [0.25, 0.4, 0.18], category: 'décor', mechanisms: [], decor: true },
  'danger-sign': { label: 'Panneau danger électrique', size: [0.3, 0.27, 0.01], category: 'décor', mechanisms: [], decor: true },
  'battery-rack': { label: 'Rack de batteries', size: [0.8, 0.45, 0.4], category: 'décor', mechanisms: [], decor: true },
  'cable-coil': { label: 'Rallonge enroulée', size: [0.5, 0.05, 0.5], category: 'décor', mechanisms: [], decor: true },
  'card-rack': { label: 'Rack de cartes électroniques', size: [0.5, 0.4, 0.35], category: 'décor', mechanisms: [], decor: true },
  'circuit-card': { label: 'Carte électronique', size: [0.16, 0.012, 0.1], category: 'décor', mechanisms: ['item'], decor: true },
  'soldering-station': { label: 'Station de soudage', size: [0.25, 0.12, 0.18], category: 'décor', mechanisms: [], decor: true },
  'magnifier-lamp': { label: 'Loupe lumineuse à bras', size: [0.4, 0.6, 0.3], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  multimeter: { label: 'Multimètre', size: [0.13, 0.04, 0.17], category: 'décor', mechanisms: ['item'], decor: true },
  oscilloscope: { label: 'Oscilloscope', size: [0.4, 0.22, 0.35], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'power-strip': { label: 'Multiprise', size: [0.35, 0.04, 0.07], category: 'décor', mechanisms: [], decor: true },
  'tape-drive': { label: 'Lecteur à bandes', size: [0.6, 1.7, 0.6], category: 'décor', mechanisms: [], decor: true },
  compressor: { label: 'Compresseur', size: [0.7, 0.6, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  pump: { label: 'Pompe', size: [0.6, 0.4, 0.3], category: 'décor', mechanisms: [], decor: true },
  boiler: { label: 'Chaudière murale', size: [0.6, 1.2, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  // Lot 6 : infirmerie (docs/38).
  'hospital-bed': { label: 'Lit médicalisé', size: [0.95, 0.95, 2.1], category: 'décor', mechanisms: [], decor: true },
  'iv-stand': { label: 'Pied à perfusion', size: [0.55, 1.9, 0.55], category: 'décor', mechanisms: [], decor: true },
  stretcher: { label: 'Brancard', size: [0.62, 0.9, 1.95], category: 'décor', mechanisms: ['push-block'], decor: true },
  'first-aid-cabinet': { label: 'Trousse de secours murale', size: [0.36, 0.42, 0.14], category: 'décor', mechanisms: [], decor: true },
  'medicine-cabinet': { label: 'Armoire à pharmacie', size: [0.7, 1.8, 0.4], category: 'décor', mechanisms: [], decor: true },
  'folding-screen': { label: 'Paravent', size: [1.5, 1.7, 0.42], category: 'décor', mechanisms: [], decor: true },
  wheelchair: { label: 'Fauteuil roulant', size: [0.65, 0.92, 0.95], category: 'décor', mechanisms: ['push-block'], decor: true },
  'medical-scale': { label: 'Balance à toise', size: [0.42, 1.95, 0.5], category: 'décor', mechanisms: [], decor: true },
  'eye-chart': { label: 'Échelle d’acuité visuelle', size: [0.32, 0.56, 0.012], category: 'décor', mechanisms: [], decor: true },
  stethoscope: { label: 'Stéthoscope', size: [0.28, 0.03, 0.24], category: 'décor', mechanisms: ['item'], decor: true },
  'pill-bottles': { label: 'Flacons de médicaments', size: [0.16, 0.11, 0.07], category: 'décor', mechanisms: ['item'], decor: true },
  'patient-monitor': { label: 'Moniteur de surveillance', size: [0.36, 0.3, 0.24], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  defibrillator: { label: 'Défibrillateur mural', size: [0.36, 0.44, 0.16], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'medical-waste-bin': { label: 'Poubelle à déchets de soins', size: [0.36, 0.5, 0.34], category: 'décor', mechanisms: [], decor: true },
  'exam-lamp': { label: 'Lampe d’examen sur pied', size: [0.5, 1.7, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'hand-basin': { label: 'Lave-mains sur colonne', size: [0.55, 1.35, 0.45], category: 'décor', mechanisms: [], decor: true },
  'treatment-cart': { label: 'Chariot de soins', size: [0.65, 1, 0.48], category: 'décor', mechanisms: ['push-block'], decor: true },
  'xray-viewer': { label: 'Négatoscope', size: [0.8, 0.55, 0.1], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  crutches: { label: 'Béquilles', size: [0.32, 1.25, 0.25], category: 'décor', mechanisms: [], decor: true },
  'oxygen-cylinder': { label: 'Bouteille d’oxygène sur chariot', size: [0.35, 1.2, 0.35], category: 'décor', mechanisms: ['push-block'], decor: true },
  // Lot 7 : labo scientifique (docs/38).
  'lab-bench': { label: 'Paillasse de laboratoire', size: [1.8, 1.5, 0.75], category: 'décor', mechanisms: [], decor: true },
  'fume-hood': { label: 'Sorbonne', size: [1.2, 2.2, 0.8], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  centrifuge: { label: 'Centrifugeuse', size: [0.45, 0.35, 0.5], category: 'décor', mechanisms: [], decor: true },
  incubator: { label: 'Incubateur', size: [0.7, 0.9, 0.65], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'specimen-jars': { label: 'Bocaux d’échantillons', size: [0.4, 0.25, 0.15], category: 'décor', mechanisms: ['item'], decor: true },
  'nitrogen-dewar': { label: 'Bonbonne d’azote liquide', size: [0.45, 0.9, 0.45], category: 'décor', mechanisms: ['push-block'], decor: true },
  glovebox: { label: 'Boîte à gants', size: [1.2, 1.1, 0.7], category: 'décor', mechanisms: [], decor: true },
  'safety-shower': { label: 'Douche de sécurité et rince-œil', size: [0.7, 2.3, 0.6], category: 'décor', mechanisms: [], decor: true },
  'chemical-cabinet': { label: 'Armoire à produits inflammables', size: [0.6, 1, 0.5], category: 'décor', mechanisms: [], decor: true },
  'petri-dishes': { label: 'Boîtes de Petri', size: [0.12, 0.06, 0.12], category: 'décor', mechanisms: ['item'], decor: true },
  'test-tube-rack': { label: 'Portoir à tubes à essai', size: [0.25, 0.14, 0.08], category: 'décor', mechanisms: ['item'], decor: true },
  'pipette-stand': { label: 'Support de micropipettes', size: [0.2, 0.3, 0.12], category: 'décor', mechanisms: [], decor: true },
  'bunsen-burner': { label: 'Bec Bunsen', size: [0.12, 0.18, 0.24], category: 'décor', mechanisms: [], decor: true },
  'precision-balance': { label: 'Balance de précision', size: [0.2, 0.06, 0.26], category: 'décor', mechanisms: [], decor: true },
  'lab-stool': { label: 'Tabouret de laboratoire', size: [0.4, 0.65, 0.4], category: 'décor', mechanisms: [], decor: true },
  'stirrer-hotplate': { label: 'Agitateur chauffant', size: [0.2, 0.2, 0.28], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'periodic-table': { label: 'Tableau périodique', size: [1, 0.6, 0.01], category: 'décor', mechanisms: [], decor: true },
  'lab-coat': { label: 'Blouse sur sa patère', size: [0.55, 1.1, 0.18], category: 'décor', mechanisms: [], decor: true },
  'distillation-setup': { label: 'Montage de distillation', size: [0.7, 0.7, 0.3], category: 'décor', mechanisms: [], decor: true },
  autoclave: { label: 'Autoclave', size: [0.6, 0.5, 0.6], category: 'décor', mechanisms: [], decor: true },
  // Lot 8 : bureau et archives (docs/38).
  'mobile-shelving': { label: 'Rayonnages mobiles d’archives', size: [1.8, 2, 1.2], category: 'décor', mechanisms: [], decor: true },
  shredder: { label: 'Destructeur de documents', size: [0.4, 0.65, 0.3], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  photocopier: { label: 'Photocopieur', size: [0.7, 1.15, 0.65], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'office-safe': { label: 'Coffre-fort', size: [0.55, 0.75, 0.55], category: 'décor', mechanisms: [], decor: true },
  switchboard: { label: 'Standard téléphonique à fiches', size: [0.9, 1.3, 0.7], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'ticket-dispenser': { label: 'Distributeur de tickets d’attente', size: [0.35, 1.3, 0.35], category: 'décor', mechanisms: [], decor: true },
  'queue-display': { label: 'Afficheur de file d’attente', size: [0.5, 0.25, 0.08], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'archive-boxes': { label: 'Boîtes d’archives', size: [0.4, 0.4, 0.35], category: 'décor', mechanisms: [], decor: true },
  'card-catalog': { label: 'Meuble à fiches', size: [0.8, 1.1, 0.5], category: 'décor', mechanisms: [], decor: true },
  'pigeonhole-rack': { label: 'Casier de tri du courrier', size: [0.8, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'fax-machine': { label: 'Télécopieur', size: [0.36, 0.14, 0.32], category: 'décor', mechanisms: [], decor: true },
  'binder-shelf': { label: 'Étagère de classeurs', size: [1, 1.2, 0.35], category: 'décor', mechanisms: [], decor: true },
  'microfiche-reader': { label: 'Lecteur de microfiches', size: [0.45, 0.55, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'pneumatic-station': { label: 'Poste pneumatique', size: [0.4, 0.9, 0.3], category: 'décor', mechanisms: [], decor: true },
  'reception-counter': { label: 'Comptoir d’accueil', size: [1.6, 1.1, 0.7], category: 'décor', mechanisms: [], decor: true },
  'archive-cart': { label: 'Chariot d’archives', size: [0.9, 1, 0.45], category: 'décor', mechanisms: ['push-block'], decor: true },
  'tambour-cabinet': { label: 'Armoire à rideau', size: [1, 1, 0.45], category: 'décor', mechanisms: [], decor: true },
  // Lot 9 : robotique et IA (docs/38).
  'safety-fence': { label: 'Barrière de cellule robotisée', size: [1.2, 1.8, 0.06], category: 'décor', mechanisms: [], decor: true },
  agv: { label: 'Robot mobile autonome', size: [0.8, 0.45, 0.6], category: 'décor', mechanisms: ['push-block'], decor: true },
  'robot-head': { label: 'Tête de robot démontée', size: [0.3, 0.28, 0.3], category: 'décor', mechanisms: ['item'], decor: true },
  'servo-motor': { label: 'Servomoteur', size: [0.07, 0.055, 0.04], category: 'décor', mechanisms: ['item'], decor: true },
  drone: { label: 'Drone quadrirotor', size: [0.5, 0.15, 0.5], category: 'décor', mechanisms: [], decor: true },
  quadruped: { label: 'Robot quadrupède', size: [0.8, 0.6, 0.35], category: 'décor', mechanisms: [], decor: true },
  'lidar-scanner': { label: 'Scanner lidar sur trépied', size: [0.5, 1.6, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'teach-pendant': { label: 'Pupitre d’apprentissage', size: [0.3, 0.06, 0.22], category: 'décor', mechanisms: ['item'], decor: true },
  'ai-compute-rack': { label: 'Baie de calcul IA refroidie', size: [0.7, 2, 1], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'vision-camera': { label: 'Caméra de vision sur pied', size: [0.3, 1.5, 0.3], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'robot-vacuum': { label: 'Robot aspirateur', size: [0.34, 0.09, 0.34], category: 'décor', mechanisms: ['item'], decor: true },
  'robot-controller': { label: 'Armoire de commande robot', size: [0.6, 1.2, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'printer-3d': { label: 'Imprimante 3D', size: [0.5, 0.6, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'battery-pack': { label: 'Pack batterie de robot', size: [0.3, 0.15, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  'calibration-target': { label: 'Mire de calibration sur pied', size: [0.6, 1.4, 0.3], category: 'décor', mechanisms: [], decor: true },
  // Lot 10 : sanitaires et structure (docs/38).
  toilet: { label: 'WC au sol', size: [0.4, 0.8, 0.7], category: 'décor', mechanisms: [], decor: true },
  urinal: { label: 'Urinoir mural', size: [0.4, 0.8, 0.35], category: 'décor', mechanisms: [], decor: true },
  'sink-counter': { label: 'Meuble vasque double', size: [1.4, 0.95, 0.55], category: 'décor', mechanisms: [], decor: true },
  'toilet-cubicle': { label: 'Cabine de WC', size: [0.9, 2, 1.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'hand-dryer': { label: 'Sèche-mains mural', size: [0.3, 0.3, 0.2], category: 'décor', mechanisms: [], decor: true },
  'towel-dispenser': { label: 'Distributeur d’essuie-mains', size: [0.3, 0.4, 0.12], category: 'décor', mechanisms: [], decor: true },
  'soap-dispenser': { label: 'Distributeur de savon', size: [0.12, 0.2, 0.1], category: 'décor', mechanisms: [], decor: true },
  'shower-stall': { label: 'Cabine de douche', size: [0.9, 2.1, 0.9], category: 'décor', mechanisms: [], decor: true },
  'changing-bench': { label: 'Banc de vestiaire à patères', size: [1.2, 1.8, 0.45], category: 'décor', mechanisms: [], decor: true },
  'restroom-sign': { label: 'Plaque sanitaires', size: [0.3, 0.2, 0.02], category: 'décor', mechanisms: [], decor: true },
  'steel-column': { label: 'Poteau métallique en H', size: [0.3, 3, 0.3], category: 'structure', mechanisms: [], decor: true },
  'truss-beam': { label: 'Poutre treillis', size: [3, 0.5, 0.1], category: 'structure', mechanisms: [], decor: true },
  'duct-straight': { label: 'Gaine de ventilation droite', size: [1.5, 0.4, 0.5], category: 'structure', mechanisms: [], decor: true },
  'duct-elbow': { label: 'Coude de gaine de ventilation', size: [0.6, 0.4, 0.6], category: 'structure', mechanisms: [], decor: true },
  'fire-door': { label: 'Porte coupe-feu coulissante', size: [1, 2.1, 0.08], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'guard-rail': { label: 'Garde-corps', size: [1.5, 1.1, 0.08], category: 'structure', mechanisms: [], decor: true },
  'cage-ladder': { label: 'Échelle à crinoline', size: [0.8, 3, 0.8], category: 'structure', mechanisms: [], decor: true },
  'floor-grating': { label: 'Caillebotis', size: [1, 0.04, 1], category: 'structure', mechanisms: [], decor: true },
  'dry-riser': { label: 'Colonne sèche', size: [0.5, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'industrial-window': { label: 'Fenêtre d’atelier', size: [1.5, 1.2, 0.12], category: 'structure', mechanisms: [], decor: true },
  // Lot 11 : portes, sas et trappes (docs/38). Les vantaux suivent le signal de leur porte ; les cadres restent en place.
  'wooden-door': { label: 'Porte en bois à panneaux', size: [1, 2.2, 0.05], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'glass-door': { label: 'Porte vitrée coulissante', size: [1, 2.2, 0.05], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'vault-door': { label: 'Porte de coffre-fort ronde', size: [1.4, 1.4, 0.35], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'bulkhead-door': { label: 'Porte étanche à volant', size: [0.8, 1.8, 0.12], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'airlock-door': { label: 'Porte de sas pressurisé', size: [1.4, 2.4, 0.15], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'rollup-door': { label: 'Rideau métallique à lames', size: [2, 2.2, 0.08], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'cell-bars': { label: 'Grille de cellule', size: [1, 2.1, 0.06], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'floor-hatch': { label: 'Trappe de sol', size: [0.8, 0.06, 0.8], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'elevator-doors': { label: 'Portes palières d’ascenseur', size: [1, 2.1, 0.06], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'door-frame': { label: 'Huisserie de porte', size: [1.2, 2.3, 0.2], category: 'structure', mechanisms: [], decor: true },
  'airlock-frame': { label: 'Encadrement de sas', size: [2, 2.8, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'airlock-panel': { label: 'Pupitre de cycle de sas', size: [0.3, 0.4, 0.08], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'badge-reader': { label: 'Lecteur de badge', size: [0.08, 0.14, 0.04], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  intercom: { label: 'Interphone de porte', size: [0.12, 0.25, 0.04], category: 'décor', mechanisms: [], decor: true },
  'door-threshold': { label: 'Seuil de porte en rampe', size: [1, 0.04, 0.3], category: 'structure', mechanisms: [], decor: true },
  'door-wedge': { label: 'Cale de porte', size: [0.06, 0.04, 0.14], category: 'décor', mechanisms: ['item'], decor: true },
  'bricked-doorway': { label: 'Porte murée', size: [1.2, 2.3, 0.25], category: 'structure', mechanisms: [], decor: true },
  'pass-through-hatch': { label: 'Guichet passe-plat', size: [0.6, 0.5, 0.3], category: 'décor', mechanisms: [], decor: true },
  'elevator-landing': { label: 'Encadrement palier d’ascenseur', size: [1.6, 2.5, 0.2], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  // Lot 12 : abandon et ruine (docs/38). Jamais devant un indice.
  'ivy-wall': { label: 'Lierre grimpant', size: [1.2, 1.6, 0.08], category: 'décor', mechanisms: [], decor: true },
  cobweb: { label: 'Toile d’araignée', size: [0.6, 0.6, 0.04], category: 'décor', mechanisms: [], decor: true },
  'broken-glass': { label: 'Éclats de verre', size: [0.6, 0.03, 0.5], category: 'décor', mechanisms: [], decor: true },
  puddle: { label: 'Flaque d’eau', size: [1, 0.01, 0.7], category: 'décor', mechanisms: [], decor: true },
  'scattered-papers': { label: 'Papiers éparpillés', size: [0.8, 0.04, 0.6], category: 'décor', mechanisms: [], decor: true },
  'weeds-tuft': { label: 'Herbes dans une fissure', size: [0.5, 0.25, 0.4], category: 'décor', mechanisms: [], decor: true },
  'hanging-neon': { label: 'Néon décroché', size: [1.2, 0.8, 0.12], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'leaking-barrel': { label: 'Fût renversé qui fuit', size: [0.9, 0.6, 0.6], category: 'décor', mechanisms: [], decor: true },
  'smashed-crate': { label: 'Caisse éventrée', size: [0.6, 0.45, 0.6], category: 'décor', mechanisms: [], decor: true },
  // Lot 13 : les robots d’avant (docs/38). Numéros peints = lore, pas un indice imposé.
  'wake-pod': { label: 'Capsule de réveil', size: [0.7, 1, 0.9], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'diagnostic-station': { label: 'Poste de diagnostic', size: [0.8, 1.4, 0.6], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'robot-lockers': { label: 'Casiers de robots', size: [1.2, 1, 0.5], category: 'décor', mechanisms: [], decor: true },
  'test-track': { label: 'Piste d’essai', size: [2, 0.04, 1], category: 'décor', mechanisms: [], decor: true },
  'track-marks': { label: 'Traces de chenilles', size: [1.5, 0.01, 0.6], category: 'décor', mechanisms: [], decor: true },
  'researcher-notebook': { label: 'Carnet de chercheur', size: [0.22, 0.02, 0.16], category: 'décor', mechanisms: ['item'], decor: true },
  'robot-parts-bin': { label: 'Bac de pièces de robot', size: [0.5, 0.3, 0.35], category: 'décor', mechanisms: [], decor: true },
  'spare-track': { label: 'Chenille de rechange', size: [0.12, 0.08, 0.4], category: 'décor', mechanisms: ['item'], decor: true },
  'eye-tray': { label: 'Plateau d’yeux-caméras', size: [0.3, 0.05, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  'robot-crate': { label: 'Caisse d’expédition de robot', size: [0.6, 0.5, 0.6], category: 'décor', mechanisms: [], decor: true },
  // Lot 14 : cantine et cuisine collective (docs/38).
  'canteen-table': { label: 'Table de cantine à bancs', size: [1.8, 0.75, 1.4], category: 'décor', mechanisms: [], decor: true },
  'stacked-chairs': { label: 'Pile de chaises empilables', size: [0.5, 1.3, 0.55], category: 'décor', mechanisms: [], decor: true },
  'serving-counter': { label: 'Comptoir de self', size: [1.8, 1.3, 0.8], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'tray-stack': { label: 'Pile de plateaux', size: [0.45, 0.35, 0.35], category: 'décor', mechanisms: [], decor: true },
  'tray-return': { label: 'Chariot de débarrassage', size: [0.7, 1.6, 0.6], category: 'décor', mechanisms: ['push-block'], decor: true },
  'industrial-stove': { label: 'Fourneau à six feux', size: [1.2, 0.9, 0.8], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'range-hood': { label: 'Hotte de cuisine', size: [1.4, 0.6, 0.9], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  stockpot: { label: 'Marmite de soupe', size: [0.45, 0.45, 0.45], category: 'décor', mechanisms: [], decor: true },
  'dishwasher-hood': { label: 'Lave-vaisselle à capot', size: [0.7, 1.5, 0.75], category: 'décor', mechanisms: [], decor: true },
  'prep-table': { label: 'Table de préparation', size: [1.4, 1, 0.7], category: 'décor', mechanisms: [], decor: true },
  'cold-room-door': { label: 'Porte de chambre froide', size: [1, 2, 0.12], category: 'structure', mechanisms: ['door', 'slider'], decor: true },
  'dry-store-shelf': { label: 'Étagère de réserve', size: [1.2, 1.8, 0.5], category: 'décor', mechanisms: [], decor: true },
  'menu-board': { label: 'Ardoise du menu', size: [0.8, 0.6, 0.03], category: 'décor', mechanisms: [], decor: true },
  'cutlery-station': { label: 'Desserte à couverts', size: [0.5, 0.9, 0.4], category: 'décor', mechanisms: [], decor: true },
  'meal-tray': { label: 'Plateau-repas abandonné', size: [0.45, 0.08, 0.35], category: 'décor', mechanisms: [], decor: true },
  'bread-crates': { label: 'Caisses de pain', size: [0.6, 0.5, 0.4], category: 'décor', mechanisms: [], decor: true },
  'pan-rack': { label: 'Barre à casseroles', size: [1, 0.6, 0.25], category: 'décor', mechanisms: [], decor: true },
  'gastronorm-trolley': { label: 'Échelle à bacs gastro', size: [0.5, 1.7, 0.65], category: 'décor', mechanisms: [], decor: true },
  'waste-sorting': { label: 'Poubelles de tri', size: [1, 1, 0.45], category: 'décor', mechanisms: [], decor: true },
  'drink-dispenser': { label: 'Fontaine à jus', size: [0.4, 0.6, 0.4], category: 'décor', mechanisms: [], decor: true },
  // Lot 15 : salle de réunion et accueil (docs/38).
  'conference-table': { label: 'Table de conférence', size: [2.4, 0.75, 1.1], category: 'décor', mechanisms: [], decor: true },
  'meeting-chair': { label: 'Chaise de réunion', size: [0.55, 0.85, 0.55], category: 'décor', mechanisms: [], decor: true },
  'ceiling-projector': { label: 'Vidéoprojecteur au plafond', size: [0.4, 0.5, 0.35], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  flipchart: { label: 'Paperboard', size: [0.7, 1.8, 0.6], category: 'décor', mechanisms: [], decor: true },
  'video-conference-screen': { label: 'Écran de visioconférence', size: [1.4, 0.95, 0.12], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  lectern: { label: 'Pupitre d’orateur', size: [0.6, 1.2, 0.5], category: 'décor', mechanisms: [], decor: true },
  'room-booking-panel': { label: 'Écran de réservation de salle', size: [0.3, 0.22, 0.04], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'carafe-tray': { label: 'Plateau carafe et verres', size: [0.4, 0.3, 0.4], category: 'décor', mechanisms: [], decor: true },
  'brochure-rack': { label: 'Présentoir à brochures', size: [0.5, 1.4, 0.4], category: 'décor', mechanisms: [], decor: true },
  'waiting-bench': { label: 'Banquette d’attente', size: [1.8, 0.85, 0.65], category: 'décor', mechanisms: [], decor: true },
  turnstile: { label: 'Tourniquet d’accès', size: [0.9, 1, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'visitor-register': { label: 'Registre des visiteurs', size: [0.5, 1.1, 0.4], category: 'décor', mechanisms: [], decor: true },
  'logo-wall': { label: 'Logo AGI-R mural', size: [1.6, 0.6, 0.08], category: 'décor', mechanisms: [], decor: true },
  'site-model': { label: 'Maquette du site', size: [1.2, 1.2, 0.9], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'directory-totem': { label: 'Totem d’orientation', size: [0.6, 1.8, 0.2], category: 'décor', mechanisms: [], decor: true },
  'staff-mailboxes': { label: 'Casiers à courrier', size: [0.9, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'umbrella-stand': { label: 'Porte-parapluies', size: [0.3, 0.75, 0.3], category: 'décor', mechanisms: [], decor: true },
  'desk-phone': { label: 'Téléphone de bureau', size: [0.22, 0.1, 0.2], category: 'décor', mechanisms: ['item'], decor: true },
  'trophy-cabinet': { label: 'Vitrine à trophées', size: [1, 1.8, 0.4], category: 'décor', mechanisms: [], decor: true },
  'entrance-mat': { label: 'Tapis d’entrée', size: [1.5, 0.015, 0.9], category: 'décor', mechanisms: [], decor: true },
  // Lot 16 : serre et jardin intérieur (docs/38).
  'grow-shelf': { label: 'Étagère de culture à LED', size: [1.2, 1.8, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'seedling-tray': { label: 'Plaque de semis', size: [0.5, 0.12, 0.3], category: 'décor', mechanisms: [], decor: true },
  'watering-can': { label: 'Arrosoir', size: [0.45, 0.3, 0.18], category: 'décor', mechanisms: ['item'], decor: true },
  'hose-reel': { label: 'Dévidoir de tuyau', size: [0.5, 0.7, 0.4], category: 'décor', mechanisms: [], decor: true },
  'potting-bench': { label: 'Établi de rempotage', size: [1.4, 1.3, 0.6], category: 'décor', mechanisms: [], decor: true },
  'soil-bags': { label: 'Sacs de terreau', size: [0.8, 0.45, 0.6], category: 'décor', mechanisms: [], decor: true },
  'terracotta-pots': { label: 'Pots en terre cuite', size: [0.45, 0.4, 0.45], category: 'décor', mechanisms: [], decor: true },
  'raised-bed': { label: 'Bac potager surélevé', size: [1.4, 0.7, 0.7], category: 'décor', mechanisms: [], decor: true },
  'hydroponic-rack': { label: 'Tour hydroponique', size: [1.2, 1.6, 0.5], category: 'décor', mechanisms: [], decor: true },
  'grow-lamp': { label: 'Lampe horticole suspendue', size: [1.2, 0.6, 0.3], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'climate-controller': { label: 'Régulateur climatique', size: [0.35, 0.3, 0.06], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  wheelbarrow: { label: 'Brouette', size: [0.6, 0.6, 1.3], category: 'décor', mechanisms: ['push-block'], decor: true },
  'garden-tools-rack': { label: 'Râtelier d’outils de jardin', size: [1, 1.2, 0.12], category: 'décor', mechanisms: [], decor: true },
  'tomato-plant': { label: 'Pied de tomates tuteuré', size: [0.5, 1.4, 0.5], category: 'décor', mechanisms: [], decor: true },
  'compost-bin': { label: 'Composteur à lattes', size: [0.8, 0.8, 0.8], category: 'décor', mechanisms: [], decor: true },
  'rain-barrel': { label: 'Récupérateur d’eau de pluie', size: [0.55, 0.95, 0.55], category: 'décor', mechanisms: [], decor: true },
  'seed-cabinet': { label: 'Meuble à graines', size: [0.8, 1, 0.4], category: 'décor', mechanisms: [], decor: true },
  'greenhouse-fan': { label: 'Ventilateur de serre', size: [0.6, 0.6, 0.3], category: 'décor', mechanisms: [], decor: true },
  'plant-trolley': { label: 'Chariot à plantes', size: [0.56, 1.8, 1.3], category: 'décor', mechanisms: ['push-block'], decor: true },
  'nutrient-tank': { label: 'Station de solution nutritive', size: [0.6, 1, 0.5], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  // Lot 17 : agriculture hydroponique (docs/38).
  'nft-table': { label: 'Table NFT à gouttières', size: [2.4, 1, 1.2], category: 'décor', mechanisms: [], decor: true },
  'dwc-raft-bed': { label: 'Bassin à radeaux flottants', size: [2, 0.5, 1], category: 'décor', mechanisms: [], decor: true },
  'aeroponic-tower': { label: 'Tour aéroponique', size: [0.6, 1.8, 0.6], category: 'décor', mechanisms: [], decor: true },
  'ebb-flow-table': { label: 'Table à marée', size: [1.6, 0.9, 1], category: 'décor', mechanisms: [], decor: true },
  'germination-cabinet': { label: 'Armoire de germination', size: [0.8, 1.8, 0.6], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'rockwool-pallet': { label: 'Palette de laine de roche', size: [1.2, 1, 0.8], category: 'décor', mechanisms: [], decor: true },
  'ph-meter': { label: 'Testeur de pH de poche', size: [0.05, 0.2, 0.03], category: 'décor', mechanisms: ['item'], decor: true },
  'ibc-tank': { label: 'Cuve IBC de 1 000 L', size: [1.2, 1.15, 1], category: 'décor', mechanisms: [], decor: true },
  'water-chiller': { label: 'Refroidisseur d’eau', size: [0.7, 0.8, 0.5], category: 'décor', mechanisms: [], decor: true },
  'uv-filter-skid': { label: 'Station de filtration UV', size: [1.2, 1.2, 0.6], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'harvest-cart': { label: 'Chariot de récolte', size: [0.6, 1, 1.2], category: 'décor', mechanisms: ['push-block'], decor: true },
  'harvest-crates': { label: 'Caisses de récolte', size: [0.6, 0.5, 0.4], category: 'décor', mechanisms: [], decor: true },
  'microgreens-trays': { label: 'Plateaux de micro-pousses', size: [0.55, 0.3, 0.3], category: 'décor', mechanisms: [], decor: true },
  'mushroom-rack': { label: 'Étagère de culture de champignons', size: [1, 1.8, 0.5], category: 'décor', mechanisms: [], decor: true },
  'strawberry-gutter': { label: 'Gouttière de fraisiers', size: [1.6, 1.2, 0.4], category: 'décor', mechanisms: [], decor: true },
  'tray-seeder': { label: 'Semoir de plaques', size: [1.4, 1.3, 0.6], category: 'décor', mechanisms: [], decor: true },
  'irrigation-manifold': { label: 'Collecteur d’irrigation', size: [1.2, 0.9, 0.2], category: 'décor', mechanisms: [], decor: true },
  // Lot 18 : quartiers du personnel, dortoir et buanderie (docs/38).
  'bunk-bed': { label: 'Lit superposé', size: [2, 1.75, 1], category: 'décor', mechanisms: [], decor: true },
  wardrobe: { label: 'Armoire penderie', size: [1, 2, 0.6], category: 'décor', mechanisms: [], decor: true },
  nightstand: { label: 'Table de chevet', size: [0.45, 0.6, 0.4], category: 'décor', mechanisms: [], decor: true },
  dresser: { label: 'Commode', size: [1, 0.85, 0.5], category: 'décor', mechanisms: [], decor: true },
  footlocker: { label: 'Cantine de pied de lit', size: [0.8, 0.42, 0.45], category: 'décor', mechanisms: [], decor: true },
  'shoe-rack': { label: 'Meuble à chaussures', size: [0.8, 0.55, 0.3], category: 'décor', mechanisms: [], decor: true },
  'laundry-hamper': { label: 'Panier à linge', size: [0.45, 0.6, 0.35], category: 'décor', mechanisms: [], decor: true },
  'washing-machine': { label: 'Lave-linge', size: [0.6, 0.85, 0.6], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'tumble-dryer': { label: 'Sèche-linge', size: [0.6, 0.85, 0.6], category: 'mécanisme', mechanisms: ['lamp'], decor: true },
  'ironing-board': { label: 'Planche à repasser', size: [1.3, 0.95, 0.4], category: 'décor', mechanisms: [], decor: true },
  'laundry-cart': { label: 'Chariot à linge', size: [0.9, 0.9, 0.55], category: 'décor', mechanisms: ['push-block'], decor: true },
  'drying-rack': { label: 'Étendoir à linge', size: [1.4, 1, 0.6], category: 'décor', mechanisms: [], decor: true },
  'folded-linen': { label: 'Piles de linge plié', size: [0.5, 0.4, 0.4], category: 'décor', mechanisms: [], decor: true },
  'detergent-shelf': { label: 'Étagère à produits de lessive', size: [0.9, 1.6, 0.4], category: 'décor', mechanisms: [], decor: true },
  'laundry-sink': { label: 'Bac à laver', size: [0.7, 0.9, 0.6], category: 'décor', mechanisms: [], decor: true },
  'clothes-rail': { label: 'Portant à vêtements', size: [1.4, 1.7, 0.5], category: 'décor', mechanisms: [], decor: true },
  'vacuum-cleaner': { label: 'Aspirateur traîneau', size: [0.5, 0.9, 0.35], category: 'décor', mechanisms: [], decor: true },
  'laundry-chute': { label: 'Vide-linge mural', size: [0.5, 0.7, 0.2], category: 'décor', mechanisms: [], decor: true },
  'lost-and-found': { label: 'Bac des objets trouvés', size: [0.6, 0.5, 0.4], category: 'décor', mechanisms: [], decor: true },
  suitcases: { label: 'Valises', size: [0.7, 0.75, 0.35], category: 'décor', mechanisms: [], decor: true },
} as const satisfies Record<string, KitAssetInfo>;

export type KitAssetId = keyof typeof kitAssets;
export const kitAssetIds = Object.keys(kitAssets) as [KitAssetId, ...KitAssetId[]];

/**
 * Assets removed from the kit and the asset that stands for each of them: rooms saved before the
 * removal are migrated (content/room.ts), older kit packs lose the node on import.
 */
export const retiredKitAssets: Readonly<Record<string, KitAssetId>> = { 'shadow-glyph': 'gear' };

const lightAssets: Record<Extract<Mechanism, { type: 'light' }>['style'], KitAssetId> = {
  bulb: 'lamp-bulb', ceiling: 'lamp-ceiling', wall: 'lamp-wall', floor: 'lamp-floor', spot: 'lamp-spot', strip: 'lamp-strip',
};

const defaults: Partial<Record<MechanismType, KitAssetId>> = {
  switch: 'switch-panel', counter: 'push-button', 'timed-button': 'push-button', 'step-button': 'push-button', selector: 'valve', keypad: 'keypad',
  lamp: 'signal-lamp', door: 'blast-door', crank: 'crank', lever: 'lever', gear: 'gear',
  mirror: 'mirror', lens: 'lens', aperture: 'optical-diaphragm', splitter: 'beam-splitter', prism: 'prism', 'photo-matrix': 'photodiode-array', projector: 'projector', 'photo-projector': 'slide-projector', receiver: 'receiver', 'optical-filter': 'filter-frame',
  item: 'module', 'ai-console': 'ai-console', socket: 'socket', plate: 'floor-plate', 'weight-plate': 'floor-plate',
  'push-block': 'cargo-crate', terminal: 'terminal', exit: 'exit-hatch', 'facing-sensor': 'beacon', elevator: 'lift-platform', 'light-sensor': 'light-sensor',
};
for (const type of logic) defaults[type] = 'logic-unit';

interface VisualEntity {
  readonly size: readonly [number, number, number];
  readonly model?: KitAssetId;
  readonly mechanism?: Mechanism;
  readonly shape?: 'box' | 'ramp' | 'stairs';
}

/** The visual used by an entity: explicit model, mechanism default, or a plain block. */
export function kitAssetFor(entity: VisualEntity): KitAssetId {
  if (entity.model) return entity.model;
  if (entity.shape === 'ramp') return 'ramp';
  if (entity.shape === 'stairs') return 'stairs';
  if (entity.mechanism?.type === 'light') return lightAssets[entity.mechanism.style];
  const type = entity.mechanism?.type;
  if (entity.mechanism?.type === 'item' && entity.mechanism.disk) return 'floppy';
  // A curved mirror shows its curvature (the optics stay analytic, docs/27 § 6).
  if (entity.mechanism?.type === 'mirror' && Math.abs(entity.mechanism.curvature ?? 0) >= 0.05) return entity.mechanism.curvature! > 0 ? 'mirror-concave' : 'mirror-convex';
  if (type === 'slider') return Math.min(entity.size[0], entity.size[1]) < 0.5 ? 'shutter' : 'blast-door';
  return (type && defaults[type]) ?? 'block';
}

/** Whether `asset` may represent an entity with this mechanism (undefined = static prop). */
export function kitAssetFits(asset: KitAssetId, mechanism?: MechanismType) {
  const info: KitAssetInfo = kitAssets[asset];
  return mechanism === undefined ? info.decor === true : info.mechanisms.includes(mechanism);
}

type Collider = { min: [number, number, number]; max: [number, number, number] };

/**
 * Collision layout of furniture R-01 can drive under, matching the procedural visuals (tabletop
 * and frame, four legs; chair legs, seat and back). Fractions of the entity box, so they follow
 * resizing. Undefined: the asset collides as its whole box.
 */
export function kitColliders(asset: KitAssetId, size: readonly [number, number, number]): Collider[] | undefined {
  const [w, , d] = size;
  const round = (value: number) => Math.round(value * 1e4) / 1e4;
  const box = (min: number[], max: number[]): Collider => ({ min: min.map(round) as Collider['min'], max: max.map(round) as Collider['max'] });
  const legs = (inset: number, thickness: number, top: number) => {
    const fx = thickness / w;
    const fz = thickness / d;
    const ix = inset / w;
    const iz = inset / d;
    return [[ix, iz], [1 - ix - fx, iz], [ix, 1 - iz - fz], [1 - ix - fx, 1 - iz - fz]].map(([x, z]) => box([x!, 0, z!], [x! + fx, top, z! + fz]));
  };
  if (asset === 'optical-table') {
    const leg = 0.12 * Math.min(w, d);
    return [box([0, 0.88, 0], [1, 1, 1]), ...legs(leg / 2, leg, 0.88)];
  }
  if (asset === 'table') {
    const leg = 0.06 * Math.min(w, d);
    return [box([0, 0.88, 0], [1, 1, 1]), ...legs(leg, leg, 0.88)];
  }
  if (asset === 'desk') {
    // Top, drawer block (right) and panel leg (left): the robot passes under the free middle.
    return [box([0, 0.94, 0], [1, 1, 1]), box([0.67, 0, 0.04], [0.97, 0.94, 0.96]), box([0, 0, 0.04], [0.05, 0.94, 0.96]), box([0.06, 0.52, 0.04], [0.64, 0.94, 0.09])];
  }
  // Frames (lot 11): jambs and head only, the opening stays free for the robot.
  const frames: Partial<Record<KitAssetId, [jamb: number, head: number]>> = {
    'door-frame': [0.1, 0.93], 'airlock-frame': [0.15, 0.86], 'elevator-landing': [0.1875, 0.84],
  };
  const frame = frames[asset];
  if (frame) {
    const [jamb, head] = frame;
    return [box([0, 0, 0], [jamb, 1, 1]), box([1 - jamb, 0, 0], [1, 1, 1]), box([jamb, head, 0], [1 - jamb, 1, 1])];
  }
  if (asset === 'chair') {
    const leg = 0.08 * Math.min(w, d);
    return [box([0, 0.47, 0], [1, 0.53, 1]), box([0, 0.53, 0.88], [1, 1, 1]), ...legs(leg / 2, leg, 0.47)];
  }
  return undefined;
}

/**
 * Surface finish of a kit asset (whole asset): how light plays on it. Metal and glossy parts
 * catch highlights and the soft environment reflections; matte ones (wood, fabric, cardboard)
 * stay diffuse. Painted metal (most of the kit) sits in between.
 */
export type KitFinish = 'paint' | 'metal' | 'gloss' | 'matte';

const finishes: Partial<Record<KitAssetId, KitFinish>> = {
  'blast-door': 'metal', shutter: 'metal', barrel: 'metal', pillar: 'metal', 'pipe-vertical': 'metal', 'pipe-horizontal': 'metal',
  locker: 'metal', 'server-rack': 'metal', toolbox: 'metal', girder: 'metal', generator: 'metal', tank: 'metal', valve: 'metal',
  'cable-tray': 'metal', 'platform-block': 'metal', 'lift-platform': 'metal', 'filing-cabinet': 'metal', 'drill-press': 'metal',
  conveyor: 'metal', 'storage-rack': 'metal', fridge: 'metal', vent: 'metal', 'exit-hatch': 'metal', key: 'metal', 'optical-table': 'metal',
  terminal: 'gloss', 'ai-console': 'gloss', monitor: 'gloss', mirror: 'gloss', 'mirror-concave': 'gloss', 'mirror-convex': 'gloss', lens: 'gloss', 'optical-diaphragm': 'metal', 'optical-rail': 'metal', 'optical-carriage': 'metal', 'beam-splitter': 'gloss', prism: 'gloss', 'photodiode-array': 'gloss', projector: 'gloss', receiver: 'gloss', floppy: 'gloss',
  'computer-tower': 'gloss', microscope: 'gloss', 'beaker-rack': 'gloss', 'coffee-machine': 'gloss', microwave: 'gloss',
  'vending-machine': 'gloss', 'water-cooler': 'gloss', printer: 'gloss', 'tv-stand': 'gloss', 'laser-emitter': 'gloss', 'slide-projector': 'gloss', 'lens-mount': 'gloss',
  'cargo-crate': 'matte', pallet: 'matte', sofa: 'matte', armchair: 'matte', rug: 'matte', plant: 'matte', 'plant-snake': 'matte', 'plant-cactus': 'matte', bookcase: 'matte',
  'cardboard-box': 'matte', 'stacked-boxes': 'matte', corkboard: 'matte', 'coat-rack': 'matte', table: 'matte', desk: 'matte',
  'coffee-table': 'matte', workbench: 'matte', shelf: 'matte', 'traffic-cone': 'matte',
  'key-cabinet': 'metal', 'pressure-gauge': 'metal', 'cast-iron-radiator': 'paint', 'timecard-rack': 'matte', 'floor-tape': 'matte',
  'shortwave-radio': 'gloss', 'cassette-recorder': 'gloss', dictaphone: 'gloss', 'wall-ac': 'gloss', 'time-clock': 'paint',
  'manhole-cover': 'metal', 'drain-grate': 'metal', 'bench-vise': 'metal', 'adjustable-wrench': 'metal', 'hand-truck': 'metal', 'welding-cart': 'metal',
  'junction-box': 'gloss', 'electric-meter': 'gloss', 'alarm-clock': 'gloss', thermos: 'gloss', boombox: 'gloss', 'desk-globe': 'gloss',
  'tool-pegboard': 'matte', 'fallen-ceiling-tile': 'matte', 'rubble-pile': 'matte', 'playing-cards': 'matte', 'hanging-cables': 'matte',
  'pipe-elbow': 'metal', 'pipe-tee': 'metal', 'pipe-flange': 'metal', 'chain-posts': 'metal', 'floor-nightlight': 'metal', stepladder: 'metal',
  'fire-extinguisher': 'gloss', 'exit-sign': 'gloss', 'rotating-beacon': 'gloss', chessboard: 'gloss',
  'mop-bucket': 'gloss', 'instant-photo': 'matte', 'sticky-note': 'matte', 'wall-calendar': 'matte', 'planning-board': 'matte',
  dartboard: 'matte', umbrella: 'matte', backpack: 'matte', 'camp-bed': 'matte',
  'robot-arm': 'gloss', 'charging-dock': 'gloss', typewriter: 'gloss', safelight: 'gloss', 'overhead-projector': 'gloss',
  'evacuation-plan': 'matte', 'room-plate': 'matte', 'floor-arrow': 'matte', 'file-stack': 'matte', 'investigation-board': 'matte',
  'drafting-table': 'matte', 'developing-trays': 'gloss', 'drying-line': 'matte', 'book-stack': 'matte', 'cable-protector': 'matte',
  'old-robot': 'metal', 'photo-enlarger': 'metal',
  transformer: 'paint', 'battery-rack': 'metal', 'card-rack': 'metal', 'circuit-card': 'matte', 'cable-coil': 'gloss',
  oscilloscope: 'gloss', multimeter: 'gloss', 'tape-drive': 'gloss', compressor: 'gloss', pump: 'metal', boiler: 'gloss',
  'iv-stand': 'metal', crutches: 'metal', 'medical-scale': 'gloss', 'patient-monitor': 'gloss', defibrillator: 'gloss',
  'medical-waste-bin': 'gloss', 'hand-basin': 'gloss', 'treatment-cart': 'gloss', 'oxygen-cylinder': 'gloss', stethoscope: 'gloss',
  'pill-bottles': 'gloss', 'eye-chart': 'matte', 'folding-screen': 'matte',
  'fume-hood': 'gloss', centrifuge: 'gloss', incubator: 'gloss', 'nitrogen-dewar': 'metal', glovebox: 'metal', autoclave: 'metal',
  'chemical-cabinet': 'gloss', 'specimen-jars': 'gloss', 'petri-dishes': 'gloss', 'test-tube-rack': 'gloss', 'bunsen-burner': 'metal',
  'precision-balance': 'gloss', 'stirrer-hotplate': 'gloss', 'distillation-setup': 'gloss', 'periodic-table': 'matte', 'lab-coat': 'matte',
  'mobile-shelving': 'metal', shredder: 'gloss', photocopier: 'gloss', 'office-safe': 'paint', switchboard: 'matte',
  'ticket-dispenser': 'gloss', 'queue-display': 'gloss', 'archive-boxes': 'matte', 'card-catalog': 'matte', 'pigeonhole-rack': 'matte',
  'fax-machine': 'gloss', 'binder-shelf': 'metal',
  'microfiche-reader': 'gloss', 'pneumatic-station': 'metal', 'reception-counter': 'matte', 'archive-cart': 'metal', 'tambour-cabinet': 'metal',
  'safety-fence': 'metal', agv: 'gloss', 'robot-head': 'metal', 'servo-motor': 'gloss', drone: 'gloss',
  quadruped: 'gloss', 'lidar-scanner': 'gloss', 'teach-pendant': 'gloss', 'ai-compute-rack': 'gloss',
  'vision-camera': 'gloss', 'robot-vacuum': 'gloss', 'robot-controller': 'paint',
  'printer-3d': 'gloss', 'battery-pack': 'gloss', 'calibration-target': 'matte',
  toilet: 'gloss', urinal: 'gloss', 'sink-counter': 'gloss', 'toilet-cubicle': 'matte', 'hand-dryer': 'gloss',
  'towel-dispenser': 'gloss', 'soap-dispenser': 'gloss', 'shower-stall': 'gloss', 'changing-bench': 'matte',
  'restroom-sign': 'gloss', 'steel-column': 'metal', 'truss-beam': 'metal', 'duct-straight': 'metal', 'duct-elbow': 'metal',
  'fire-door': 'paint', 'guard-rail': 'metal', 'cage-ladder': 'metal', 'floor-grating': 'metal', 'dry-riser': 'paint',
  'industrial-window': 'metal',
  'wooden-door': 'matte', 'glass-door': 'metal', 'vault-door': 'metal', 'bulkhead-door': 'paint', 'airlock-door': 'paint',
  'rollup-door': 'metal', 'cell-bars': 'metal', 'floor-hatch': 'metal', 'elevator-doors': 'metal', 'door-frame': 'matte',
  'airlock-frame': 'paint', 'airlock-panel': 'gloss', 'badge-reader': 'gloss', intercom: 'metal',
  'door-threshold': 'metal', 'door-wedge': 'matte', 'bricked-doorway': 'matte', 'pass-through-hatch': 'matte',
  'elevator-landing': 'metal',
  'ivy-wall': 'matte', cobweb: 'matte',
  'broken-glass': 'gloss', puddle: 'gloss', 'scattered-papers': 'matte',
  'weeds-tuft': 'matte', 'hanging-neon': 'metal',
  'leaking-barrel': 'paint', 'smashed-crate': 'matte',
  'wake-pod': 'gloss',
  'diagnostic-station': 'gloss', 'robot-lockers': 'metal', 'test-track': 'matte', 'track-marks': 'matte',
  'researcher-notebook': 'matte', 'robot-parts-bin': 'gloss', 'spare-track': 'matte', 'eye-tray': 'metal',
  'robot-crate': 'matte',
  'canteen-table': 'matte', 'stacked-chairs': 'gloss', 'serving-counter': 'metal', 'tray-stack': 'gloss', 'tray-return': 'metal',
  'industrial-stove': 'metal', 'range-hood': 'metal', stockpot: 'metal', 'dishwasher-hood': 'metal', 'prep-table': 'metal',
  'cold-room-door': 'gloss', 'dry-store-shelf': 'metal', 'menu-board': 'matte', 'cutlery-station': 'metal', 'meal-tray': 'gloss',
  'bread-crates': 'gloss', 'pan-rack': 'metal', 'gastronorm-trolley': 'metal', 'waste-sorting': 'gloss', 'drink-dispenser': 'metal',
  'conference-table': 'gloss', 'meeting-chair': 'matte', 'ceiling-projector': 'gloss', flipchart: 'metal', 'video-conference-screen': 'gloss',
  lectern: 'gloss', 'room-booking-panel': 'gloss', 'carafe-tray': 'metal', 'brochure-rack': 'metal', 'waiting-bench': 'metal',
  turnstile: 'metal', 'visitor-register': 'gloss', 'logo-wall': 'metal', 'site-model': 'matte', 'directory-totem': 'gloss',
  'staff-mailboxes': 'metal', 'umbrella-stand': 'metal', 'desk-phone': 'gloss', 'trophy-cabinet': 'gloss', 'entrance-mat': 'matte',
  'grow-shelf': 'metal', 'seedling-tray': 'gloss', 'watering-can': 'metal', 'hose-reel': 'gloss', 'potting-bench': 'matte',
  'soil-bags': 'gloss', 'terracotta-pots': 'matte', 'raised-bed': 'matte', 'hydroponic-rack': 'gloss', 'grow-lamp': 'metal',
  'climate-controller': 'gloss', wheelbarrow: 'gloss', 'garden-tools-rack': 'matte', 'tomato-plant': 'matte', 'compost-bin': 'matte',
  'rain-barrel': 'gloss', 'seed-cabinet': 'matte', 'greenhouse-fan': 'metal', 'plant-trolley': 'metal', 'nutrient-tank': 'gloss',
  'nft-table': 'metal', 'dwc-raft-bed': 'gloss', 'aeroponic-tower': 'gloss', 'ebb-flow-table': 'gloss', 'germination-cabinet': 'metal',
  'rockwool-pallet': 'matte', 'ph-meter': 'gloss', 'ibc-tank': 'gloss', 'water-chiller': 'gloss', 'uv-filter-skid': 'gloss',
  'harvest-cart': 'gloss', 'harvest-crates': 'gloss', 'microgreens-trays': 'gloss', 'mushroom-rack': 'metal',
  'strawberry-gutter': 'gloss', 'tray-seeder': 'metal', 'irrigation-manifold': 'gloss',
  'bunk-bed': 'metal', wardrobe: 'matte', nightstand: 'matte', dresser: 'matte', footlocker: 'matte',
  'shoe-rack': 'matte', 'laundry-hamper': 'matte', 'washing-machine': 'gloss', 'tumble-dryer': 'gloss', 'ironing-board': 'matte',
  'laundry-cart': 'matte', 'drying-rack': 'metal', 'folded-linen': 'matte', 'detergent-shelf': 'metal', 'laundry-sink': 'metal',
  'clothes-rail': 'matte', 'vacuum-cleaner': 'gloss', 'laundry-chute': 'metal', 'lost-and-found': 'gloss', suitcases: 'gloss',
};

export function kitFinish(asset: KitAssetId): KitFinish {
  return finishes[asset] ?? 'paint';
}

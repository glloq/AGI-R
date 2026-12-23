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
/** What the engine needs of a kit object (game and Studio). */
export interface KitAssetRule {
  readonly mechanisms: readonly MechanismType[];
  readonly decor?: true;
  /**
   * Printers: where the printed sheet comes out (docs/engine/29), in box fractions: `y` the slot's
   * height from the bottom (0 to 1), `z` its front face from the centre (−0.5 to 0.5). Default: the
   * centre of the front face.
   */
  readonly slot?: { readonly y: number; readonly z: number };
}

/** A kit object as the Studio's catalogue shows it: its rule, label, reference size and category. */
export interface KitAssetInfo extends KitAssetRule {
  readonly label: string;
  /** Reference size in metres (pack export, Studio defaults); visuals adapt to the entity box. */
  readonly size: readonly [number, number, number];
  readonly category: 'mécanisme' | 'optique' | 'structure' | 'décor' | 'éclairage';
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
  transformer: '#6f7f6a', 'patch-panel': '#1b1f23', 'industrial-socket': '#b9c2c7', 'wall-outlet': '#eef0ec',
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
  lectern: '#6e5038', 'room-booking-panel': '#2c343a', 'screen-plane': '#1c2329', 'carafe-tray': '#2c343a', 'brochure-rack': '#c9ced2', 'waiting-bench': '#5f6b75',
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
  'monitor-wall': '#2c343a', 'supervision-desk': '#5f6b75', 'mimic-board': '#d6dade',
  'control-console': '#8f989f', 'radio-rack': '#2c343a', headset: '#2c343a', 'patrol-clipboard': '#8a6440',
  'cctv-camera': '#e8eef0', 'dome-camera': '#e8eef0', 'hotline-phone': '#c0392b', 'fire-alarm-panel': '#c0392b',
  'strobe-siren': '#c0392b', 'ups-unit': '#2c343a', 'boom-barrier': '#e2b13c', 'metal-detector': '#c9ced2',
  'xray-scanner': '#d6dade', 'guard-booth': '#e8eef0', 'radio-charger': '#2c343a', 'site-map-table': '#5f6b75',
  'relay-antenna': '#a9b3b8', 'satellite-dish': '#e8eef0', 'lightning-rod': '#a9b3b8', 'weather-station': '#a9b3b8',
  'solar-panel': '#c4ccd1', 'solar-inverter': '#d6dade', 'rooftop-ac-unit': '#c9cdc4', 'mushroom-vent': '#a9b3b8',
  'skylight-dome': '#8f989f', 'water-tower': '#5d7f98', 'roof-walkway': '#a9b3b8', 'brick-chimney': '#9c4a32',
  'smoke-vent': '#8f989f', lifeline: '#a9b3b8', 'cooling-tower': '#8fa3ad', downpipe: '#6c7a83',
  'outdoor-cabinet': '#9aa86e',
  'belt-drive': '#2a6fb8', 'electric-winch': '#e2b13c',
  'chain-hoist': '#e2b13c', 'motorized-valve': '#2a6fb8',
  'centrifugal-fan': '#7d8a8f', 'cam-timer': '#5f6b75',
  'mechanical-counter': '#2c343a',
  'uv-lamp': '#8a4dff', 'wall-switch': '#e1a555', 'wall-button': '#3a8fd8',
  'padlock-body': '#c9a227', 'padlock-dial': '#2c343a',
  digicode: '#58d8a0', 'safe-body': '#3d5a4a', 'safe-door': '#3d5a4a', 'access-card': '#2f7fd0',
  'robot-flap': '#d8822e', 'vent-cover': '#b9c2c7', 'screw-socket': '#e2b13c',
  'swing-door': '#6f8aa3', 'porthole-door': '#d9d4c7', 'low-gate': '#2f6b4a',
  'barn-door': '#8a5a3a', 'door-rail': '#3a4148', 'door-opener': '#2f6fd0',
  portcullis: '#3d4247', 'elevator-leaf': '#a9b3b9', 'barrier-arm': '#c0392b', 'barrier-post': '#e0b030', drawbridge: '#8a5a3a',
  'tilt-hatch': '#7d8790', fuse: '#e9e1cf', 'fuse-box': '#8d979e', handwheel: '#c0392b',
  'security-camera': '#e8eef0', 'camera-bracket': '#8d979e', 'ball-camera': '#e8eef0', 'ptz-dome': '#e8eef0',
  'desk-projector': '#e4e6e8', 'pocket-projector': '#3f7fae', 'carousel-projector': '#5d6a72', 'film-projector': '#4f6b5a', 'wall-projector': '#5d6a72', 'projection-screen': '#d9dde0', 'tripod-canvas': '#5d6a72',
  'pa-horn': '#d9dde0', 'wall-speaker': '#2c343a', 'ceiling-speaker': '#e8eef0',
  'round-column': '#c9c4b8', 'plinth-column': '#d8d2c4', 'octagonal-column': '#b9b4aa', 'capsule-crate': '#d8d2bf',
  'pendant-cone': '#2f4f5f', 'pendant-globe': '#e8eef0', 'led-panel': '#e3e6e2', 'twin-tube': '#e3e6e2', 'cage-lamp': '#3a4148',
  'neon-tube': '#e3e6e2', downlight: '#d9dde0', 'pendant-dish': '#2f5a4a', 'pendant-batten': '#3a4148',
  'button-square': '#3a8fd8', 'button-triangle': '#e2b13c', 'button-round': '#d84a3a', 'toggle-switch': '#c0392b', 'flat-switch': '#58d8a0',
  'switch-box': '#e1a555', 'timer-button': '#3a8fd8', 'step-button-panel': '#58d8a0', 'wall-lever': '#d84a3a', 'wall-crank': '#e2b13c',
  'selector-knob': '#e1a555', 'scale-plate': '#59c3a6', 'photo-sensor': '#f2d24b', 'aim-target': '#d84a3a', 'power-cell': '#58d8a0',
  'module-dock': '#58d8a0', 'card-reader': '#58d8a0',
  'counter-button': '#e1a555', 'foot-pedal': '#e2b13c', 'pull-handle': '#d84a3a', thumbwheel: '#3a8fd8',
  keyboard: '#3a3f44', 'computer-mouse': '#3a3f44',
  // Lot USINE-1 (docs/161): the machines of a production line.
  'part-sensor': '#f2c230', 'utility-post': '#5b7f95',
  'part-chute': '#5b8bb0', 'wash-tunnel': '#7cc4d8', 'heat-tunnel': '#c4622d', 'cool-tunnel': '#4f8fc0', 'line-console': '#dfe5e6', 'panel-lamp': '#35c46a', 'polish-tunnel': '#8a7fb5', 'part-grinder': '#6f7a55', 'cube-press': '#d0492f', 'paint-booth': '#e8eef0', 'check-gantry': '#5b8bb0', 'stacker-arm': '#f08a24', 'pallet-stand': '#e2b13c', 'pallet-place': '#e2b13c', 'pallet-agv': '#2f6fd0', 'fork-arm': '#f2c230', 'pallet-truck': '#e8eef0',
  // Lot LOGIQUE-1 (docs/164): the components table.
  'logic-table': '#4a6472',
};

/**
 * Pure logic: mechanisms with signals only, nothing the robot touches. They are the ones that may
 * be put backstage (`entity.backstage`, v26): computed, never drawn in play.
 */
export const logicMechanisms: readonly MechanismType[] = [
  'and', 'or', 'xor', 'not', 'latch', 'tick-delay', 'sequence', 'signal-timer', 'sum',
  'number-select', 'boolean-select', 'compare', 'to-number', 'count', 'game-state',
  'animation', 'animation-state', 'animation-value',
];

/** The common rule of a decor object: drawn by the kit, operated by no mechanism. */
const DECOR = { mechanisms: [], decor: true } as const;
/** A small floor prop R-01 may push (lot POUSSE-1): decor, or a pushed block with its look. */
const PUSHED = { mechanisms: ['push-block'], decor: true } as const;

/**
 * What the engine needs of each kit object: the mechanisms it may show, whether it is decor, where
 * a printer's sheet comes out. Labels, reference sizes and catalogue categories are the Studio's
 * (`kit-catalog.ts`, ADR 0106): the game never downloads them.
 */
export const kitAssetRules = {
  block: { mechanisms: ['photo-clue', 'photo-reader', 'door', 'slider', 'push-block'], decor: true },
  'switch-panel': { mechanisms: ['switch', 'counter', 'timed-button', 'step-button'] },
  'push-button': { mechanisms: ['switch', 'counter', 'timed-button', 'step-button'] },
  'logic-unit': { mechanisms: logicMechanisms },
  'signal-lamp': { mechanisms: ['lamp'] },
  'blast-door': { mechanisms: ['door', 'slider'] },
  shutter: { mechanisms: ['slider', 'door'] },
  crank: { mechanisms: ['crank'] },
  lever: { mechanisms: ['lever'] },
  gear: { mechanisms: ['gear'] },
  mirror: { mechanisms: ['mirror'] },
  'mirror-concave': { mechanisms: ['mirror'] },
  'mirror-convex': { mechanisms: ['mirror'] },
  lens: { mechanisms: ['lens'] },
  'optical-rail': DECOR,
  'optical-carriage': { mechanisms: ['slider'] },
  'beam-splitter': { mechanisms: ['splitter'] },
  prism: { mechanisms: ['prism'] },
  'optical-diaphragm': { mechanisms: ['aperture'] },
  'photodiode-array': { mechanisms: ['photo-matrix'] },
  projector: { mechanisms: ['projector'] },
  'slide-projector': { mechanisms: ['photo-projector'] },
  receiver: { mechanisms: ['receiver'] },
  'filter-frame': { mechanisms: ['optical-filter'] },
  module: { mechanisms: ['item'] },
  socket: { mechanisms: ['socket'] },
  'floor-plate': { mechanisms: ['plate', 'weight-plate'] },
  'cargo-crate': PUSHED,
  terminal: { mechanisms: ['terminal'] },
  'arcade-cabinet': { mechanisms: ['terminal'] },
  'logic-table': { mechanisms: ['terminal'] },
  'ai-console': { mechanisms: ['ai-console'] },
  floppy: { mechanisms: ['item'] },
  'exit-hatch': { mechanisms: ['exit'] },
  beacon: { mechanisms: ['facing-sensor'] },
  barrel: PUSHED,
  pillar: DECOR,
  'pipe-vertical': DECOR,
  'pipe-horizontal': DECOR,
  shelf: DECOR,
  workbench: DECOR,
  locker: DECOR,
  'server-rack': DECOR,
  vent: DECOR,
  'cable-reel': PUSHED,
  'traffic-cone': PUSHED,
  toolbox: { mechanisms: ['item'], decor: true },
  girder: DECOR,
  table: DECOR,
  chair: PUSHED,
  ladder: DECOR,
  // Lot LAMPES-1 (greg 2026-12-18): every lamp of the kit lights when posed from « Lampes ».
  'desk-lamp': { mechanisms: ['light'], decor: true },
  monitor: DECOR,
  keypad: { mechanisms: ['keypad'], decor: true },
  // A fan in a duct (PL-14b): a leaf that swings aside when stopped.
  fan: { mechanisms: ['door'], decor: true },
  generator: DECOR,
  tank: DECOR,
  valve: { mechanisms: ['selector'], decor: true },
  sign: DECOR,
  'cable-tray': DECOR,
  pallet: DECOR,
  // A moving belt up a slope (ES-5): the stairs or the ramp carry the conveyor.
  ramp: { mechanisms: ['conveyor'], decor: true },
  stairs: { mechanisms: ['conveyor'], decor: true },
  'platform-plate': DECOR,
  'platform-block': { mechanisms: ['elevator'], decor: true },
  'lift-platform': { mechanisms: ['elevator'] },
  'lamp-bulb': { mechanisms: ['light'], decor: true },
  'lamp-ceiling': { mechanisms: ['light'] },
  'lamp-wall': { mechanisms: ['light'], decor: true },
  'lamp-floor': { mechanisms: ['light'], decor: true },
  'lamp-spot': { mechanisms: ['light'] },
  'lamp-strip': { mechanisms: ['light'], decor: true },
  'light-sensor': { mechanisms: ['light-sensor'] },
  whiteboard: DECOR,
  'filing-cabinet': DECOR,
  plant: PUSHED,
  'plant-snake': PUSHED,
  'plant-cactus': PUSHED,
  sofa: DECOR,
  bookcase: DECOR,
  clock: DECOR,
  'trash-bin': { mechanisms: ['push-block', 'item'], decor: true },
  microscope: { mechanisms: ['item'], decor: true },
  'beaker-rack': { mechanisms: ['item'], decor: true },
  'computer-tower': PUSHED,
  'drill-press': DECOR,
  conveyor: { mechanisms: ['conveyor'], decor: true },
  'optical-table': DECOR,
  'laser-emitter': { mechanisms: ['projector'] },
  key: { mechanisms: ['item'] },
  keyhole: { mechanisms: ['socket'] },
  'lens-mount': { mechanisms: ['optical-filter'], decor: true },
  desk: DECOR,
  'office-chair': PUSHED,
  printer: { mechanisms: ['printer'], decor: true, slot: { y: 0.3, z: 0.26 } },
  'water-cooler': PUSHED,
  'coat-rack': DECOR,
  corkboard: DECOR,
  'cardboard-box': { mechanisms: ['push-block', 'item'], decor: true },
  fridge: DECOR,
  'kitchen-counter': DECOR,
  'coffee-machine': { mechanisms: ['item'], decor: true },
  mug: { mechanisms: ['item'], decor: true },
  microwave: DECOR,
  'vending-machine': DECOR,
  armchair: PUSHED,
  'coffee-table': PUSHED,
  rug: DECOR,
  'tv-stand': DECOR,
  'storage-rack': DECOR,
  'stacked-boxes': PUSHED,
  // Bureau, technique et signalétique (docs/38).
  'time-clock': DECOR,
  'timecard-rack': DECOR,
  'shortwave-radio': DECOR,
  'cassette-recorder': { mechanisms: ['item'], decor: true },
  dictaphone: { mechanisms: ['item'], decor: true },
  'key-cabinet': DECOR,
  'pressure-gauge': DECOR,
  'cast-iron-radiator': DECOR,
  'wall-ac': DECOR,
  'floor-tape': DECOR,
  'emergency-stop': { mechanisms: ['switch', 'counter', 'timed-button', 'step-button'], decor: true },
  // Lot 2 : bureau, atelier, technique, abandon (docs/38).
  'letter-tray': DECOR,
  'architect-lamp': { mechanisms: ['light'], decor: true },
  'breaker-panel': DECOR,
  'electric-meter': DECOR,
  'junction-box': DECOR,
  'pedestal-fan': PUSHED,
  'extractor-fan': DECOR,
  'manhole-cover': DECOR,
  'drain-grate': DECOR,
  'bench-vise': DECOR,
  'tool-pegboard': DECOR,
  hammer: { mechanisms: ['item'], decor: true },
  'adjustable-wrench': { mechanisms: ['item'], decor: true },
  screwdriver: { mechanisms: ['item'], decor: true },
  'hand-truck': PUSHED,
  'welding-cart': PUSHED,
  'hanging-cables': DECOR,
  'fallen-ceiling-tile': DECOR,
  'rubble-pile': DECOR,
  'alarm-clock': { mechanisms: ['item'], decor: true },
  thermos: { mechanisms: ['item'], decor: true },
  boombox: DECOR,
  'playing-cards': DECOR,
  'desk-globe': DECOR,
  // Lot 3 : conduites, sécurité, chantier, petits objets, loisirs, effets oubliés, ménage (docs/38).
  'pipe-elbow': DECOR,
  'pipe-tee': DECOR,
  'pipe-flange': DECOR,
  'fire-extinguisher': { mechanisms: ['item', 'push-block'], decor: true },
  jerrycan: { mechanisms: ['push-block', 'item'], decor: true },
  'gas-bottle': PUSHED,
  'chain-posts': DECOR,
  'site-barrier': DECOR,
  'exit-sign': { mechanisms: ['lamp'], decor: true },
  'rotating-beacon': { mechanisms: ['lamp', 'light'], decor: true },
  'floor-nightlight': { mechanisms: ['lamp', 'light'], decor: true },
  'instant-photo': { mechanisms: ['item'], decor: true },
  'sticky-note': { mechanisms: ['item'], decor: true },
  'wall-calendar': DECOR,
  'planning-board': DECOR,
  chessboard: DECOR,
  dartboard: DECOR,
  umbrella: { mechanisms: ['item'], decor: true },
  backpack: { mechanisms: ['item'], decor: true },
  'camp-bed': DECOR,
  'mop-bucket': PUSHED,
  'cleaning-cart': PUSHED,
  stepladder: PUSHED,
  // Lot 4 : ceux d’avant, supports d’indices, labo photo, échelle du robot (docs/38).
  'old-robot': PUSHED,
  'charging-dock': { mechanisms: ['lamp'], decor: true },
  'robot-arm': DECOR,
  'parts-bin': PUSHED,
  'evacuation-plan': DECOR,
  'room-plate': DECOR,
  'floor-arrow': DECOR,
  typewriter: DECOR,
  'rubber-stamp': { mechanisms: ['item'], decor: true },
  'file-stack': DECOR,
  'investigation-board': DECOR,
  'drafting-table': DECOR,
  'photo-enlarger': DECOR,
  'developing-trays': DECOR,
  'drying-line': DECOR,
  safelight: { mechanisms: ['lamp', 'light'], decor: true },
  'overhead-projector': { mechanisms: ['lamp'], decor: true },
  'cable-protector': DECOR,
  'book-stack': PUSHED,
  'wall-hatch': DECOR,
  // Lot 5 : électrique et technique (docs/38).
  transformer: DECOR,
  'patch-panel': DECOR,
  'industrial-socket': DECOR,
  'wall-outlet': DECOR,
  'disconnect-switch': DECOR,
  'danger-sign': DECOR,
  'battery-rack': DECOR,
  'cable-coil': DECOR,
  'card-rack': DECOR,
  'circuit-card': { mechanisms: ['item'], decor: true },
  'soldering-station': DECOR,
  'magnifier-lamp': { mechanisms: ['lamp', 'light'], decor: true },
  multimeter: { mechanisms: ['item'], decor: true },
  oscilloscope: { mechanisms: ['lamp'], decor: true },
  'power-strip': DECOR,
  'tape-drive': DECOR,
  compressor: PUSHED,
  pump: PUSHED,
  boiler: { mechanisms: ['lamp'], decor: true },
  // Lot 6 : infirmerie (docs/38).
  'hospital-bed': DECOR,
  'iv-stand': DECOR,
  stretcher: PUSHED,
  'first-aid-cabinet': DECOR,
  'medicine-cabinet': DECOR,
  'folding-screen': DECOR,
  wheelchair: PUSHED,
  'medical-scale': DECOR,
  'eye-chart': DECOR,
  stethoscope: { mechanisms: ['item'], decor: true },
  'pill-bottles': { mechanisms: ['item'], decor: true },
  'patient-monitor': { mechanisms: ['lamp'], decor: true },
  defibrillator: { mechanisms: ['lamp'], decor: true },
  'medical-waste-bin': PUSHED,
  'exam-lamp': { mechanisms: ['lamp', 'light'], decor: true },
  'hand-basin': DECOR,
  'treatment-cart': PUSHED,
  'xray-viewer': { mechanisms: ['lamp'], decor: true },
  crutches: DECOR,
  'oxygen-cylinder': PUSHED,
  // Lot 7 : labo scientifique (docs/38).
  'lab-bench': DECOR,
  'fume-hood': { mechanisms: ['lamp'], decor: true },
  centrifuge: DECOR,
  incubator: { mechanisms: ['lamp'], decor: true },
  'specimen-jars': { mechanisms: ['item'], decor: true },
  'nitrogen-dewar': PUSHED,
  glovebox: DECOR,
  'safety-shower': DECOR,
  'chemical-cabinet': DECOR,
  'petri-dishes': { mechanisms: ['item'], decor: true },
  'test-tube-rack': { mechanisms: ['item'], decor: true },
  'pipette-stand': DECOR,
  'bunsen-burner': DECOR,
  'precision-balance': DECOR,
  'lab-stool': PUSHED,
  'stirrer-hotplate': { mechanisms: ['lamp'], decor: true },
  'periodic-table': DECOR,
  'lab-coat': DECOR,
  'distillation-setup': DECOR,
  autoclave: DECOR,
  // Lot 8 : bureau et archives (docs/38).
  'mobile-shelving': DECOR,
  shredder: { mechanisms: ['lamp'], decor: true },
  photocopier: { mechanisms: ['lamp'], decor: true },
  'office-safe': PUSHED,
  switchboard: { mechanisms: ['lamp'], decor: true },
  'ticket-dispenser': DECOR,
  'queue-display': { mechanisms: ['lamp'], decor: true },
  'archive-boxes': PUSHED,
  'card-catalog': DECOR,
  'pigeonhole-rack': DECOR,
  'fax-machine': DECOR,
  'binder-shelf': DECOR,
  'microfiche-reader': { mechanisms: ['lamp'], decor: true },
  'pneumatic-station': DECOR,
  'reception-counter': DECOR,
  'archive-cart': PUSHED,
  'tambour-cabinet': DECOR,
  // Lot 9 : robotique et IA (docs/38).
  'safety-fence': DECOR,
  agv: PUSHED,
  'robot-head': { mechanisms: ['item'], decor: true },
  'servo-motor': { mechanisms: ['item'], decor: true },
  drone: DECOR,
  quadruped: PUSHED,
  'lidar-scanner': { mechanisms: ['lamp'], decor: true },
  'teach-pendant': { mechanisms: ['item'], decor: true },
  'ai-compute-rack': { mechanisms: ['lamp'], decor: true },
  'vision-camera': { mechanisms: ['lamp'], decor: true },
  'robot-vacuum': { mechanisms: ['item'], decor: true },
  'robot-controller': { mechanisms: ['lamp'], decor: true },
  'printer-3d': { mechanisms: ['lamp'], decor: true },
  'battery-pack': { mechanisms: ['item'], decor: true },
  'calibration-target': DECOR,
  // Lot 10 : sanitaires et structure (docs/38).
  toilet: DECOR,
  urinal: DECOR,
  'sink-counter': DECOR,
  'toilet-cubicle': { mechanisms: ['lamp'], decor: true },
  'hand-dryer': DECOR,
  'towel-dispenser': DECOR,
  'soap-dispenser': DECOR,
  'shower-stall': DECOR,
  'changing-bench': DECOR,
  'restroom-sign': DECOR,
  'steel-column': DECOR,
  'truss-beam': DECOR,
  'duct-straight': DECOR,
  'duct-elbow': DECOR,
  'fire-door': { mechanisms: ['door', 'slider'], decor: true },
  'guard-rail': DECOR,
  'cage-ladder': DECOR,
  'floor-grating': DECOR,
  'dry-riser': DECOR,
  'industrial-window': DECOR,
  // Lot 11 : portes, sas et trappes (docs/38). Les vantaux suivent le signal de leur porte ; les cadres restent en place.
  'wooden-door': { mechanisms: ['door', 'slider'], decor: true },
  'glass-door': { mechanisms: ['door', 'slider'], decor: true },
  'vault-door': { mechanisms: ['door', 'slider'], decor: true },
  'bulkhead-door': { mechanisms: ['door', 'slider'], decor: true },
  'airlock-door': { mechanisms: ['door', 'slider'], decor: true },
  'rollup-door': { mechanisms: ['door', 'slider'], decor: true },
  'cell-bars': { mechanisms: ['door', 'slider'], decor: true },
  'floor-hatch': { mechanisms: ['door', 'slider'], decor: true },
  'elevator-doors': { mechanisms: ['door', 'slider'], decor: true },
  'door-frame': DECOR,
  'airlock-frame': { mechanisms: ['lamp'], decor: true },
  'airlock-panel': { mechanisms: ['lamp'], decor: true },
  'badge-reader': { mechanisms: ['lamp', 'socket'], decor: true },
  intercom: { mechanisms: ['speaker'], decor: true },
  'door-threshold': DECOR,
  'door-wedge': { mechanisms: ['item'], decor: true },
  'bricked-doorway': DECOR,
  'pass-through-hatch': DECOR,
  'elevator-landing': { mechanisms: ['lamp'], decor: true },
  // Lot 12 : abandon et ruine (docs/38). Jamais devant un indice.
  'ivy-wall': DECOR,
  cobweb: DECOR,
  'broken-glass': DECOR,
  puddle: DECOR,
  'scattered-papers': DECOR,
  'weeds-tuft': DECOR,
  'hanging-neon': { mechanisms: ['lamp', 'light'], decor: true },
  'leaking-barrel': DECOR,
  'smashed-crate': PUSHED,
  // Lot 13 : les robots d’avant (docs/38). Numéros peints = lore, pas un indice imposé.
  'wake-pod': { mechanisms: ['lamp'], decor: true },
  'diagnostic-station': { mechanisms: ['lamp'], decor: true },
  'robot-lockers': DECOR,
  'test-track': DECOR,
  'track-marks': DECOR,
  'researcher-notebook': { mechanisms: ['item'], decor: true },
  'robot-parts-bin': PUSHED,
  'spare-track': { mechanisms: ['item'], decor: true },
  'eye-tray': { mechanisms: ['item'], decor: true },
  'robot-crate': PUSHED,
  // Lot 14 : cantine et cuisine collective (docs/38).
  'canteen-table': DECOR,
  'stacked-chairs': DECOR,
  'serving-counter': { mechanisms: ['lamp'], decor: true },
  'tray-stack': PUSHED,
  'tray-return': PUSHED,
  'industrial-stove': { mechanisms: ['lamp'], decor: true },
  'range-hood': { mechanisms: ['lamp'], decor: true },
  stockpot: PUSHED,
  'dishwasher-hood': DECOR,
  'prep-table': DECOR,
  'cold-room-door': { mechanisms: ['door', 'slider'], decor: true },
  'dry-store-shelf': DECOR,
  'menu-board': DECOR,
  'cutlery-station': DECOR,
  'meal-tray': DECOR,
  'bread-crates': PUSHED,
  'pan-rack': DECOR,
  'gastronorm-trolley': DECOR,
  'waste-sorting': DECOR,
  'drink-dispenser': DECOR,
  // Lot 15 : salle de réunion et accueil (docs/38).
  'conference-table': DECOR,
  'meeting-chair': PUSHED,
  'ceiling-projector': { mechanisms: ['lamp'], decor: true },
  flipchart: DECOR,
  'video-conference-screen': { mechanisms: ['lamp'], decor: true },
  lectern: DECOR,
  'room-booking-panel': { mechanisms: ['lamp'], decor: true },
  'screen-plane': { mechanisms: ['lamp'], decor: true },
  'carafe-tray': DECOR,
  'brochure-rack': DECOR,
  'waiting-bench': DECOR,
  turnstile: { mechanisms: ['lamp'], decor: true },
  'visitor-register': DECOR,
  'logo-wall': DECOR,
  'site-model': { mechanisms: ['lamp'], decor: true },
  'directory-totem': DECOR,
  'staff-mailboxes': DECOR,
  'umbrella-stand': PUSHED,
  'desk-phone': { mechanisms: ['item'], decor: true },
  'trophy-cabinet': DECOR,
  'entrance-mat': DECOR,
  // Lot 16 : serre et jardin intérieur (docs/38).
  'grow-shelf': { mechanisms: ['lamp'], decor: true },
  'seedling-tray': DECOR,
  'watering-can': { mechanisms: ['item'], decor: true },
  'hose-reel': PUSHED,
  'potting-bench': DECOR,
  'soil-bags': PUSHED,
  'terracotta-pots': PUSHED,
  'raised-bed': DECOR,
  'hydroponic-rack': DECOR,
  'grow-lamp': { mechanisms: ['lamp', 'light'], decor: true },
  'climate-controller': { mechanisms: ['lamp'], decor: true },
  wheelbarrow: PUSHED,
  'garden-tools-rack': DECOR,
  'tomato-plant': DECOR,
  'compost-bin': PUSHED,
  'rain-barrel': PUSHED,
  'seed-cabinet': DECOR,
  'greenhouse-fan': DECOR,
  'plant-trolley': PUSHED,
  'nutrient-tank': { mechanisms: ['lamp'], decor: true },
  // Lot 17 : agriculture hydroponique (docs/38).
  'nft-table': DECOR,
  'dwc-raft-bed': DECOR,
  'aeroponic-tower': DECOR,
  'ebb-flow-table': DECOR,
  'germination-cabinet': { mechanisms: ['lamp'], decor: true },
  'rockwool-pallet': DECOR,
  'ph-meter': { mechanisms: ['item'], decor: true },
  'ibc-tank': DECOR,
  'water-chiller': DECOR,
  'uv-filter-skid': { mechanisms: ['lamp'], decor: true },
  'harvest-cart': PUSHED,
  'harvest-crates': PUSHED,
  'microgreens-trays': DECOR,
  'mushroom-rack': DECOR,
  'strawberry-gutter': DECOR,
  'tray-seeder': DECOR,
  'irrigation-manifold': DECOR,
  // Lot 18 : quartiers du personnel, dortoir et buanderie (docs/38).
  'bunk-bed': DECOR,
  wardrobe: DECOR,
  nightstand: DECOR,
  dresser: DECOR,
  footlocker: PUSHED,
  'shoe-rack': DECOR,
  'laundry-hamper': PUSHED,
  'washing-machine': { mechanisms: ['lamp'], decor: true },
  'tumble-dryer': { mechanisms: ['lamp'], decor: true },
  'ironing-board': DECOR,
  'laundry-cart': PUSHED,
  'drying-rack': DECOR,
  'folded-linen': DECOR,
  'detergent-shelf': DECOR,
  'laundry-sink': DECOR,
  'clothes-rail': DECOR,
  'vacuum-cleaner': PUSHED,
  'laundry-chute': DECOR,
  'lost-and-found': PUSHED,
  suitcases: PUSHED,
  // Lot 19 : salle de contrôle et poste de sécurité (docs/38).
  'monitor-wall': { mechanisms: ['lamp'], decor: true },
  'supervision-desk': { mechanisms: ['lamp'], decor: true },
  'mimic-board': { mechanisms: ['lamp'], decor: true },
  'control-console': { mechanisms: ['lamp'], decor: true },
  'radio-rack': { mechanisms: ['lamp'], decor: true },
  headset: { mechanisms: ['item'], decor: true },
  'patrol-clipboard': DECOR,
  'cctv-camera': { mechanisms: ['lamp', 'facing-sensor'], decor: true },
  'dome-camera': { mechanisms: ['lamp'], decor: true },
  'hotline-phone': { mechanisms: ['lamp'], decor: true },
  'fire-alarm-panel': { mechanisms: ['lamp'], decor: true },
  'strobe-siren': { mechanisms: ['lamp'], decor: true },
  'ups-unit': { mechanisms: ['lamp'], decor: true },
  'boom-barrier': { mechanisms: ['lamp'], decor: true },
  'metal-detector': { mechanisms: ['lamp'], decor: true },
  'xray-scanner': { mechanisms: ['lamp'], decor: true },
  'guard-booth': DECOR,
  'radio-charger': { mechanisms: ['lamp'], decor: true },
  'site-map-table': DECOR,
  // Lot 20 : toit et extérieur technique (docs/38).
  'relay-antenna': { mechanisms: ['lamp'], decor: true },
  'satellite-dish': DECOR,
  'lightning-rod': DECOR,
  'weather-station': { mechanisms: ['lamp'], decor: true },
  'solar-panel': DECOR,
  'solar-inverter': { mechanisms: ['lamp'], decor: true },
  'rooftop-ac-unit': DECOR,
  'mushroom-vent': DECOR,
  'skylight-dome': DECOR,
  'water-tower': DECOR,
  'roof-walkway': DECOR,
  'brick-chimney': DECOR,
  'smoke-vent': DECOR,
  lifeline: DECOR,
  'cooling-tower': DECOR,
  downpipe: DECOR,
  'outdoor-cabinet': { mechanisms: ['lamp'], decor: true },
  // Lot 21 : électromécanique (docs/38).
  'belt-drive': DECOR,
  'electric-winch': DECOR,
  'chain-hoist': DECOR,
  'motorized-valve': { mechanisms: ['lamp'], decor: true },
  'centrifugal-fan': DECOR,
  'cam-timer': DECOR,
  'mechanical-counter': DECOR,
  // Lot 22 : objets d’énigme de base, chacun pour une mécanique existante (docs/38).
  'uv-lamp': { mechanisms: ['light', 'lamp'], decor: true },
  'wall-switch': { mechanisms: ['switch'], decor: true },
  'wall-button': { mechanisms: ['counter', 'timed-button', 'step-button', 'switch'], decor: true },
  'padlock-body': DECOR,
  'padlock-dial': { mechanisms: ['crank'], decor: true },
  digicode: { mechanisms: ['terminal', 'keypad'], decor: true },
  'safe-body': DECOR,
  'safe-door': { mechanisms: ['door', 'slider'], decor: true },
  'access-card': { mechanisms: ['item'], decor: true },
  'robot-flap': { mechanisms: ['door', 'slider'], decor: true },
  'vent-cover': { mechanisms: ['door', 'slider'], decor: true },
  'screw-socket': { mechanisms: ['socket'], decor: true },
  // Lot 23 : portes animées, battantes ou coulissantes (docs/38, docs/engine/28).
  'swing-door': { mechanisms: ['door', 'slider'], decor: true },
  'porthole-door': { mechanisms: ['door', 'slider'], decor: true },
  'low-gate': { mechanisms: ['door', 'slider'], decor: true },
  'barn-door': { mechanisms: ['door', 'slider'], decor: true },
  'door-rail': DECOR,
  'door-opener': { mechanisms: ['switch', 'timed-button', 'lamp'], decor: true },
  // Lot 24 : portes et commandes, deuxième série ; charnières horizontales (docs/38, ADR 0066).
  portcullis: { mechanisms: ['door', 'slider'], decor: true },
  'elevator-leaf': { mechanisms: ['door', 'slider'], decor: true },
  'barrier-arm': { mechanisms: ['door', 'slider'], decor: true },
  'barrier-post': { mechanisms: ['lamp'], decor: true },
  drawbridge: { mechanisms: ['door', 'slider'], decor: true },
  'tilt-hatch': { mechanisms: ['door', 'slider'], decor: true },
  fuse: { mechanisms: ['item'], decor: true },
  'fuse-box': { mechanisms: ['socket', 'lamp'], decor: true },
  handwheel: { mechanisms: ['crank'] },
  // Lot 25 : caméra de surveillance (docs/38, docs/engine/29) ; l’imprimante du kit sort la feuille.
  'security-camera': { mechanisms: ['security-camera', 'facing-sensor'], decor: true },
  'camera-bracket': DECOR,
  // CAMERAS-2 : caméra boule (murale) et dôme tournant (plafond).
  'ball-camera': { mechanisms: ['security-camera', 'facing-sensor'], decor: true },
  'ptz-dome': { mechanisms: ['security-camera', 'facing-sensor'], decor: true },
  // Lot 26 : haut-parleurs d’annonce (docs/38, docs/engine/30) ; l’interphone du lot 11 parle aussi.
  'pa-horn': { mechanisms: ['speaker', 'lamp'], decor: true },
  'wall-speaker': { mechanisms: ['speaker', 'lamp'], decor: true },
  'ceiling-speaker': { mechanisms: ['speaker', 'lamp'], decor: true },
  // Lot 27 : colonnes des piliers du plan d’étage (ADR 0083).
  // Lot 28 (ADR 0085): ceiling lamps of the floor plan; their light glows like the other lamps.
  'pendant-cone': { mechanisms: ['light'], decor: true },
  'pendant-globe': { mechanisms: ['light'], decor: true },
  'led-panel': { mechanisms: ['light'], decor: true },
  'twin-tube': { mechanisms: ['light'], decor: true },
  'cage-lamp': { mechanisms: ['light'], decor: true },
  // Lot MS-3 (docs/78): four more ceiling lamps of the plan's presets.
  'neon-tube': { mechanisms: ['light'], decor: true },
  downlight: { mechanisms: ['light'], decor: true },
  'pendant-dish': { mechanisms: ['light'], decor: true },
  'pendant-batten': { mechanisms: ['light'], decor: true },
  'round-column': DECOR,
  'plinth-column': DECOR,
  'octagonal-column': DECOR,
  /** The workshop capsule closed, decor only (ADR 0148): stacks, no inside, no behaviour. */
  'capsule-crate': DECOR,
  // Lot AC-8 (docs/93): buttons in three shapes (same mechanisms as the wall button), a toggle and a flat switch.
  'button-square': { mechanisms: ['timed-button', 'counter', 'step-button', 'switch'], decor: true },
  'button-triangle': { mechanisms: ['timed-button', 'counter', 'step-button', 'switch'], decor: true },
  'button-round': { mechanisms: ['timed-button', 'counter', 'step-button', 'switch'], decor: true },
  'toggle-switch': { mechanisms: ['switch'], decor: true },
  'flat-switch': { mechanisms: ['switch', 'timed-button'], decor: true },
  // Lot 32 (lot ACT-2, greg 2026-12-21): the actuators of the « Actionneurs » tool drawn again.
  'switch-box': { mechanisms: ['switch', 'counter'], decor: true },
  'timer-button': { mechanisms: ['timed-button', 'counter', 'switch'], decor: true },
  'step-button-panel': { mechanisms: ['step-button', 'counter'], decor: true },
  'wall-lever': { mechanisms: ['lever'], decor: true },
  'wall-crank': { mechanisms: ['crank'], decor: true },
  'selector-knob': { mechanisms: ['selector'], decor: true },
  'scale-plate': { mechanisms: ['weight-plate', 'plate'], decor: true },
  'photo-sensor': { mechanisms: ['light-sensor'], decor: true },
  'aim-target': { mechanisms: ['facing-sensor', 'receiver'], decor: true },
  'power-cell': { mechanisms: ['item'], decor: true },
  'module-dock': { mechanisms: ['socket'], decor: true },
  'card-reader': { mechanisms: ['socket', 'lamp'], decor: true },
  // Lot 33 (lot ACT-4): new actuators on the mechanisms the engine plays.
  'counter-button': { mechanisms: ['counter', 'timed-button', 'switch'], decor: true },
  'foot-pedal': { mechanisms: ['plate', 'weight-plate'], decor: true },
  'pull-handle': { mechanisms: ['timed-button', 'switch', 'counter'], decor: true },
  thumbwheel: { mechanisms: ['crank'], decor: true },
  // Lot 35 (lot MEUBLES-2): keyboard and mouse in front of the screens of the furnished furniture.
  keyboard: DECOR,
  'computer-mouse': DECOR,
  // Lot 36 (lot PROJ-1, docs/135): picture projectors, and the canvases that catch what they throw.
  'desk-projector': { mechanisms: ['lamp'], decor: true },
  'pocket-projector': { mechanisms: ['lamp'], decor: true },
  'carousel-projector': { mechanisms: ['lamp'], decor: true },
  'film-projector': { mechanisms: ['lamp'], decor: true },
  'wall-projector': { mechanisms: ['lamp'], decor: true },
  'projection-screen': DECOR,
  'tripod-canvas': DECOR,
  'part-chute': { mechanisms: ['part-source'], decor: true },
  'wash-tunnel': { mechanisms: ['part-station'], decor: true },
  'heat-tunnel': { mechanisms: ['part-station'], decor: true },
  'cool-tunnel': { mechanisms: ['part-station'], decor: true },
  'line-console': DECOR,
  'part-sensor': { mechanisms: ['zone'], decor: true },
  'utility-post': DECOR,
  'panel-lamp': { mechanisms: ['lamp'], decor: true },
  'polish-tunnel': { mechanisms: ['part-station'], decor: true },
  'part-grinder': { mechanisms: ['part-station'], decor: true },
  'cube-press': { mechanisms: ['part-station'], decor: true },
  'paint-booth': { mechanisms: ['part-station'], decor: true },
  'check-gantry': { mechanisms: ['part-station'], decor: true },
  'stacker-arm': { mechanisms: ['part-arm'], decor: true },
  'pallet-stand': { mechanisms: ['part-stock'], decor: true },
  'pallet-place': DECOR,
  'pallet-agv': DECOR,
  'fork-arm': { mechanisms: ['part-arm'], decor: true },
  'pallet-truck': DECOR,
} as const satisfies Record<string, KitAssetRule>;

export type KitAssetId = keyof typeof kitAssetRules;
export const kitAssetIds = Object.keys(kitAssetRules) as [KitAssetId, ...KitAssetId[]];

/**
 * Assets removed from the kit and the asset that stands for each of them: rooms saved before the
 * removal are migrated (content/room.ts), older kit packs lose the node on import.
 */
export const retiredKitAssets: Readonly<Record<string, KitAssetId>> = { 'shadow-glyph': 'gear' };

const lightAssets: Record<Extract<Mechanism, { type: 'light' }>['style'], KitAssetId> = {
  bulb: 'lamp-bulb', ceiling: 'lamp-ceiling', wall: 'lamp-wall', floor: 'lamp-floor', spot: 'lamp-spot', strip: 'lamp-strip',
};

const defaults: Partial<Record<MechanismType, KitAssetId>> = {
  // Lot ACT-2 (greg 2026-12-21): the controls of the « Actionneurs » tool in their new look.
  switch: 'switch-box', counter: 'counter-button', 'timed-button': 'timer-button', 'step-button': 'step-button-panel', selector: 'selector-knob', keypad: 'keypad',
  lamp: 'signal-lamp', door: 'blast-door', crank: 'wall-crank', lever: 'wall-lever', gear: 'gear',
  mirror: 'mirror', lens: 'lens', aperture: 'optical-diaphragm', splitter: 'beam-splitter', prism: 'prism', 'photo-matrix': 'photodiode-array', projector: 'projector', 'photo-projector': 'slide-projector', receiver: 'receiver', 'optical-filter': 'filter-frame',
  item: 'power-cell', 'ai-console': 'ai-console', socket: 'module-dock', plate: 'floor-plate', 'weight-plate': 'scale-plate',
  'push-block': 'cargo-crate', terminal: 'terminal', exit: 'exit-hatch', 'facing-sensor': 'aim-target', elevator: 'lift-platform', 'light-sensor': 'photo-sensor',
};
for (const type of logicMechanisms) defaults[type] = 'logic-unit';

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
  const info: KitAssetRule = kitAssetRules[asset];
  return mechanism === undefined ? info.decor === true : info.mechanisms.includes(mechanism);
}

type Collider = { min: [number, number, number]; max: [number, number, number] };

/**
 * Collision layout of furniture R-01 can drive under, matching the procedural visuals (tabletop
 * and frame, four legs; chair legs, seat and back). Fractions of the entity box, so they follow
 * resizing. Undefined: the asset collides as its whole box. The Studio also offers the boxes
 * measured on the builders (`kitCollidersFor`, kit-colliders.ts), which the game never loads.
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
  // Lot ROBOTS-1: its trunk and legs, square so that it is the same whichever way it walks.
  if (asset === 'quadruped') return [box([0.14, 0, 0.14], [0.86, 0.96, 0.86])];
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
  terminal: 'gloss', 'arcade-cabinet': 'gloss', 'ai-console': 'gloss', monitor: 'gloss', mirror: 'gloss', 'mirror-concave': 'gloss', 'mirror-convex': 'gloss', lens: 'gloss', 'optical-diaphragm': 'metal', 'optical-rail': 'metal', 'optical-carriage': 'metal', 'beam-splitter': 'gloss', prism: 'gloss', 'photodiode-array': 'gloss', projector: 'gloss', receiver: 'gloss', floppy: 'gloss',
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
  lectern: 'gloss', 'room-booking-panel': 'gloss', 'screen-plane': 'gloss', 'carafe-tray': 'metal', 'brochure-rack': 'metal', 'waiting-bench': 'metal',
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
  'monitor-wall': 'gloss', 'supervision-desk': 'matte', 'mimic-board': 'gloss',
  'control-console': 'metal', 'radio-rack': 'metal', headset: 'gloss', 'patrol-clipboard': 'matte', 'cctv-camera': 'gloss',
  'dome-camera': 'gloss', 'hotline-phone': 'gloss', 'fire-alarm-panel': 'gloss', 'strobe-siren': 'gloss', 'ups-unit': 'gloss',
  'boom-barrier': 'gloss', 'metal-detector': 'gloss', 'xray-scanner': 'gloss', 'radio-charger': 'gloss', 'site-map-table': 'metal',
  'relay-antenna': 'metal', 'satellite-dish': 'paint', 'lightning-rod': 'metal', 'weather-station': 'metal', 'solar-panel': 'gloss',
  'solar-inverter': 'paint', 'rooftop-ac-unit': 'paint', 'mushroom-vent': 'metal', 'skylight-dome': 'paint', 'water-tower': 'paint',
  'roof-walkway': 'metal', 'brick-chimney': 'matte', 'smoke-vent': 'paint', lifeline: 'metal', 'cooling-tower': 'paint',
  downpipe: 'paint', 'outdoor-cabinet': 'paint',
  'belt-drive': 'paint', 'electric-winch': 'paint', 'chain-hoist': 'paint',
  'motorized-valve': 'paint', 'centrifugal-fan': 'paint',
  'cam-timer': 'metal', 'mechanical-counter': 'gloss',
  'uv-lamp': 'metal', 'wall-switch': 'gloss', 'wall-button': 'gloss', 'padlock-body': 'metal', 'padlock-dial': 'metal',
  digicode: 'gloss', 'safe-body': 'paint', 'safe-door': 'paint', 'access-card': 'gloss',
  'robot-flap': 'paint', 'vent-cover': 'metal', 'screw-socket': 'paint',
  'swing-door': 'paint', 'porthole-door': 'paint', 'low-gate': 'paint', 'barn-door': 'matte', 'door-rail': 'metal', 'door-opener': 'gloss',
  portcullis: 'metal', 'elevator-leaf': 'metal', 'barrier-arm': 'gloss', 'barrier-post': 'paint', drawbridge: 'matte',
  'tilt-hatch': 'paint', fuse: 'gloss', 'fuse-box': 'paint', handwheel: 'paint',
  'security-camera': 'gloss', 'camera-bracket': 'paint', 'ball-camera': 'gloss', 'ptz-dome': 'gloss', 'pa-horn': 'paint', 'wall-speaker': 'matte', 'ceiling-speaker': 'paint',
  'round-column': 'matte', 'plinth-column': 'matte', 'octagonal-column': 'matte', 'capsule-crate': 'paint',
  'pendant-cone': 'paint', 'pendant-globe': 'gloss', 'led-panel': 'matte', 'twin-tube': 'matte', 'cage-lamp': 'paint',
  'neon-tube': 'matte', downlight: 'matte', 'pendant-dish': 'gloss', 'pendant-batten': 'paint',
  'button-square': 'gloss', 'button-triangle': 'gloss', 'button-round': 'gloss', 'toggle-switch': 'metal', 'flat-switch': 'gloss',
  'switch-box': 'gloss', 'timer-button': 'gloss', 'step-button-panel': 'gloss', 'wall-lever': 'metal', 'wall-crank': 'metal',
  'selector-knob': 'gloss', 'scale-plate': 'metal', 'photo-sensor': 'gloss', 'aim-target': 'gloss', 'power-cell': 'metal',
  'module-dock': 'metal', 'card-reader': 'gloss',
  'counter-button': 'gloss', 'foot-pedal': 'metal', 'pull-handle': 'gloss', thumbwheel: 'gloss',
  keyboard: 'gloss', 'computer-mouse': 'gloss', 'logic-table': 'gloss',
  'desk-projector': 'gloss', 'pocket-projector': 'gloss', 'carousel-projector': 'gloss', 'film-projector': 'paint', 'wall-projector': 'paint', 'projection-screen': 'matte', 'tripod-canvas': 'matte',
  'part-sensor': 'gloss', 'utility-post': 'paint',
  'part-chute': 'gloss', 'wash-tunnel': 'gloss', 'heat-tunnel': 'gloss', 'cool-tunnel': 'gloss', 'line-console': 'gloss', 'panel-lamp': 'gloss', 'polish-tunnel': 'gloss', 'part-grinder': 'gloss', 'cube-press': 'gloss', 'paint-booth': 'gloss', 'check-gantry': 'gloss', 'stacker-arm': 'gloss', 'pallet-stand': 'gloss', 'pallet-place': 'gloss', 'pallet-agv': 'gloss', 'fork-arm': 'gloss', 'pallet-truck': 'gloss',
};

export function kitFinish(asset: KitAssetId): KitFinish {
  return finishes[asset] ?? 'paint';
}

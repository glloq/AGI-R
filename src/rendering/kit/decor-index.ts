/**
 * Which decor lot (`assets-decor-N.ts`) builds which kit object (lot P2, ADR 0106). Data only: the
 * lots themselves load on demand (`decor-lots.ts`), so the game downloads none a room does not use.
 * Kept exact by `tests/kit-decor-lots.test.ts`.
 */
export const DECOR_LOTS: Readonly<Record<number, readonly string[]>> = {
  1: ['desk', 'office-chair', 'printer', 'water-cooler', 'coat-rack', 'corkboard', 'cardboard-box', 'fridge', 'kitchen-counter', 'mug', 'coffee-machine', 'microwave', 'vending-machine', 'armchair', 'coffee-table', 'rug', 'tv-stand', 'storage-rack', 'stacked-boxes', 'whiteboard', 'filing-cabinet', 'plant-snake', 'plant-cactus', 'plant', 'sofa', 'bookcase', 'clock', 'trash-bin'],
  2: ['microscope', 'beaker-rack', 'computer-tower', 'drill-press', 'conveyor', 'optical-table', 'laser-emitter', 'lens-mount', 'key', 'keyhole', 'time-clock', 'timecard-rack', 'shortwave-radio', 'cassette-recorder', 'dictaphone', 'key-cabinet', 'pressure-gauge', 'cast-iron-radiator', 'wall-ac', 'floor-tape', 'emergency-stop'],
  3: ['pipe-elbow', 'pipe-tee', 'pipe-flange', 'fire-extinguisher', 'jerrycan', 'gas-bottle', 'chain-posts', 'site-barrier', 'exit-sign', 'rotating-beacon', 'floor-nightlight', 'instant-photo', 'sticky-note', 'wall-calendar', 'planning-board', 'chessboard', 'dartboard', 'umbrella', 'backpack', 'camp-bed', 'mop-bucket', 'cleaning-cart', 'stepladder'],
  4: ['charging-dock', 'parts-bin', 'evacuation-plan', 'room-plate', 'floor-arrow', 'typewriter', 'rubber-stamp', 'file-stack', 'investigation-board', 'drafting-table', 'photo-enlarger', 'developing-trays', 'drying-line', 'safelight', 'overhead-projector', 'cable-protector', 'book-stack', 'wall-hatch'],
  5: ['transformer', 'patch-panel', 'industrial-socket', 'wall-outlet', 'disconnect-switch', 'danger-sign', 'battery-rack', 'cable-coil', 'card-rack', 'circuit-card', 'soldering-station', 'magnifier-lamp', 'multimeter', 'oscilloscope', 'power-strip', 'tape-drive', 'compressor', 'pump', 'boiler'],
  6: ['hospital-bed', 'iv-stand', 'stretcher', 'first-aid-cabinet', 'medicine-cabinet', 'folding-screen', 'wheelchair', 'medical-scale', 'eye-chart', 'stethoscope', 'pill-bottles', 'patient-monitor', 'defibrillator', 'medical-waste-bin', 'exam-lamp', 'hand-basin', 'treatment-cart', 'xray-viewer', 'crutches', 'oxygen-cylinder'],
  7: ['lab-bench', 'fume-hood', 'centrifuge', 'incubator', 'specimen-jars', 'nitrogen-dewar', 'glovebox', 'safety-shower', 'chemical-cabinet', 'petri-dishes', 'test-tube-rack', 'pipette-stand', 'bunsen-burner', 'precision-balance', 'lab-stool', 'stirrer-hotplate', 'periodic-table', 'lab-coat', 'distillation-setup', 'autoclave'],
  8: ['mobile-shelving', 'shredder', 'photocopier', 'office-safe', 'switchboard', 'ticket-dispenser', 'queue-display', 'archive-boxes', 'card-catalog', 'pigeonhole-rack', 'fax-machine', 'binder-shelf', 'microfiche-reader', 'pneumatic-station', 'reception-counter', 'archive-cart', 'tambour-cabinet'],
  9: ['safety-fence', 'servo-motor', 'lidar-scanner', 'teach-pendant', 'ai-compute-rack', 'vision-camera', 'robot-controller', 'printer-3d', 'battery-pack', 'calibration-target'],
  10: ['toilet', 'urinal', 'sink-counter', 'toilet-cubicle', 'hand-dryer', 'towel-dispenser', 'soap-dispenser', 'shower-stall', 'changing-bench', 'restroom-sign', 'steel-column', 'truss-beam', 'duct-straight', 'duct-elbow', 'fire-door', 'guard-rail', 'cage-ladder', 'floor-grating', 'dry-riser', 'industrial-window'],
  11: ['wooden-door', 'glass-door', 'vault-door', 'bulkhead-door', 'airlock-door', 'rollup-door', 'cell-bars', 'floor-hatch', 'elevator-doors', 'door-frame', 'airlock-frame', 'airlock-panel', 'badge-reader', 'intercom', 'door-threshold', 'door-wedge', 'bricked-doorway', 'pass-through-hatch', 'elevator-landing'],
  12: ['ivy-wall', 'cobweb', 'broken-glass', 'puddle', 'scattered-papers', 'weeds-tuft', 'hanging-neon', 'leaking-barrel', 'smashed-crate'],
  13: ['wake-pod', 'diagnostic-station', 'robot-lockers', 'test-track', 'track-marks', 'researcher-notebook', 'robot-parts-bin', 'eye-tray', 'robot-crate'],
  14: ['canteen-table', 'stacked-chairs', 'serving-counter', 'tray-stack', 'tray-return', 'industrial-stove', 'range-hood', 'stockpot', 'dishwasher-hood', 'prep-table', 'cold-room-door', 'dry-store-shelf', 'menu-board', 'cutlery-station', 'meal-tray', 'bread-crates', 'pan-rack', 'gastronorm-trolley', 'waste-sorting', 'drink-dispenser'],
  15: ['conference-table', 'meeting-chair', 'ceiling-projector', 'flipchart', 'video-conference-screen', 'lectern', 'room-booking-panel', 'screen-plane', 'carafe-tray', 'brochure-rack', 'waiting-bench', 'turnstile', 'visitor-register', 'logo-wall', 'site-model', 'directory-totem', 'staff-mailboxes', 'umbrella-stand', 'desk-phone', 'trophy-cabinet', 'entrance-mat'],
  16: ['grow-shelf', 'seedling-tray', 'watering-can', 'hose-reel', 'potting-bench', 'soil-bags', 'terracotta-pots', 'raised-bed', 'hydroponic-rack', 'grow-lamp', 'climate-controller', 'wheelbarrow', 'garden-tools-rack', 'tomato-plant', 'compost-bin', 'rain-barrel', 'seed-cabinet', 'greenhouse-fan', 'plant-trolley', 'nutrient-tank'],
  17: ['nft-table', 'dwc-raft-bed', 'aeroponic-tower', 'ebb-flow-table', 'germination-cabinet', 'rockwool-pallet', 'ph-meter', 'ibc-tank', 'water-chiller', 'uv-filter-skid', 'harvest-cart', 'harvest-crates', 'microgreens-trays', 'mushroom-rack', 'strawberry-gutter', 'tray-seeder', 'irrigation-manifold'],
  18: ['bunk-bed', 'wardrobe', 'nightstand', 'dresser', 'footlocker', 'shoe-rack', 'laundry-hamper', 'washing-machine', 'tumble-dryer', 'ironing-board', 'laundry-cart', 'drying-rack', 'folded-linen', 'detergent-shelf', 'laundry-sink', 'clothes-rail', 'vacuum-cleaner', 'laundry-chute', 'lost-and-found', 'suitcases'],
  19: ['monitor-wall', 'supervision-desk', 'mimic-board', 'control-console', 'radio-rack', 'headset', 'patrol-clipboard', 'cctv-camera', 'dome-camera', 'hotline-phone', 'fire-alarm-panel', 'strobe-siren', 'ups-unit', 'boom-barrier', 'metal-detector', 'xray-scanner', 'guard-booth', 'radio-charger', 'site-map-table'],
  20: ['relay-antenna', 'satellite-dish', 'lightning-rod', 'weather-station', 'solar-panel', 'solar-inverter', 'rooftop-ac-unit', 'mushroom-vent', 'skylight-dome', 'water-tower', 'roof-walkway', 'brick-chimney', 'smoke-vent', 'lifeline', 'cooling-tower', 'downpipe', 'outdoor-cabinet'],
  21: ['belt-drive', 'electric-winch', 'chain-hoist', 'motorized-valve', 'centrifugal-fan', 'cam-timer', 'mechanical-counter'],
  22: ['uv-lamp', 'wall-switch', 'wall-button', 'padlock-body', 'padlock-dial', 'digicode', 'safe-body', 'safe-door', 'access-card', 'robot-flap', 'vent-cover', 'screw-socket'],
  23: ['swing-door', 'porthole-door', 'low-gate', 'barn-door', 'door-rail', 'door-opener'],
  24: ['portcullis', 'elevator-leaf', 'barrier-arm', 'barrier-post', 'drawbridge', 'tilt-hatch', 'fuse', 'fuse-box', 'handwheel'],
  25: ['security-camera', 'camera-bracket', 'ball-camera', 'ptz-dome'],
  26: ['pa-horn', 'wall-speaker', 'ceiling-speaker'],
  29: ['letter-tray', 'architect-lamp', 'breaker-panel', 'electric-meter', 'junction-box', 'pedestal-fan', 'extractor-fan', 'manhole-cover', 'drain-grate', 'bench-vise', 'tool-pegboard', 'hammer', 'adjustable-wrench', 'screwdriver', 'hand-truck', 'welding-cart', 'hanging-cables', 'fallen-ceiling-tile', 'rubble-pile', 'alarm-clock', 'thermos', 'boombox', 'playing-cards', 'desk-globe'],
  27: ['round-column', 'plinth-column', 'octagonal-column', 'capsule-crate', 'capsule-crate-open', 'stocked-rack', 'carton-heap', 'junk-heap'],
  30: ['button-square', 'button-triangle', 'button-round', 'toggle-switch', 'flat-switch'],
  31: ['arcade-cabinet'],
  32: ['switch-box', 'timer-button', 'step-button-panel', 'wall-lever', 'wall-crank', 'selector-knob', 'scale-plate', 'photo-sensor', 'aim-target', 'power-cell', 'module-dock', 'card-reader'],
  33: ['counter-button', 'foot-pedal', 'pull-handle', 'thumbwheel'],
  34: ['agv', 'robot-vacuum', 'quadruped', 'drone'],
  35: ['keyboard', 'computer-mouse'],
  // Lot PROJ-1 (docs/135): picture projectors and canvases.
  // Lot USINE-1 (docs/161): machines of a production line, with what moves them.
  37: ['part-chute', 'wash-tunnel', 'heat-tunnel', 'cool-tunnel', 'polish-tunnel', 'part-grinder', 'cube-press', 'paint-booth', 'check-gantry', 'stacker-arm', 'pallet-stand', 'pallet-place', 'pallet-agv', 'fork-arm', 'pallet-truck', 'line-console', 'panel-lamp'],
  36: ['desk-projector', 'pocket-projector', 'carousel-projector', 'film-projector', 'wall-projector', 'projection-screen', 'tripod-canvas'],
  // Lot USINE-3 (docs/172): what goes with the machines of a production line.
  39: ['cabinet-door', 'cabinet-latch', 'din-breaker', 'part-sensor', 'safety-mat', 'utility-post', 'agv-dock', 'hydraulic-unit', 'vacuum-unit', 'dust-collector', 'count-display', 'part-drill', 'dice-stamper', 'cube-saw', 'cube-molder', 'laser-marker', 'part-labeller', 'carton-packer', 'carton-strapper', 'part-rounder', 'part-assembler', 'carton-opener', 'pallet-wrapper', 'part-pusher', 'part-gate', 'part-welder', 'part-scale', 'part-lift'],
  // Lot LOGIQUE-1 (docs/164): the components table.
  38: ['logic-table'],
  // Lot CLERK-1 (docs/197): the clerk of transit at its counter.
  40: ['clerk-station'],
  // Lot Z-PET-1 (docs/199): the toy that talks to R-01.
  41: ['z-pet'],
  // Lot JOINTS-1 (docs/201 § 7): the orange arm, with what an animation moves in it.
  42: ['robot-arm'],
  // Lot OBJETS-1 (docs/206): what levels 1 and 2 had made from plain boxes.
  // Lot EPAVES-1 (docs/258): the wrecks and loose parts of R-01.
  44: ['old-robot', 'wreck-headless', 'wreck-tipped', 'wreck-crushed', 'wreck-scattered', 'wreck-overturned', 'wreck-trackless', 'wreck-burnt', 'wreck-rusted', 'wreck-halved', 'wreck-raised', 'wreck-opened', 'wreck-side-hit', 'wreck-front-hit', 'wreck-heap', 'wreck-chassis', 'robot-head', 'spare-track', 'wreck-arm', 'wreck-battery'],
  43: ['gym-bench', 'wall-bars', 'balloon-bunch', 'party-cake', 'gift-box', 'mirror-ball', 'letter-block', 'winners-podium', 'start-gantry', 'symbol-desk', 'showcase', 'simon-cabinet', 'eye-board', 'race-clock'],
};

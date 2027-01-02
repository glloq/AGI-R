import { kitAssetFits, kitAssetRules, type KitAssetId, type KitAssetRule } from './asset-kit';
import { kitAssets, offeredKitIds } from './kit-catalog';
import type { Mechanism } from './room';
import { dressings } from './dressed-prefabs';
import { cabinetKey, GENERATIONS } from './mini-game-generations';
import { tableKey } from './puzzles';
import { TABLE_KINDS } from './tables/kinds';

type MechanismType = Mechanism['type'];

/*
 * The catalogue of AGI-R Studio as data (docs/engine/31): every element the author can add, in
 * families (chips), sections (folding headings) and variant groups (one picture, the variants
 * behind a « +N » badge). RANGEMENT-1 (docs/182): what works or moves once added is sorted by what
 * it does, under the same words as the tools of « Outils »; only decor is sorted by room, and a
 * function filter cuts across rooms. The order
 * of the lists is the order on screen. `tests/catalog-sections.test.ts` checks that every palette
 * entry appears exactly once (or is listed as hidden, a duplicate of another entry).
 */

/** An entry is a palette value (`switch`, `kit:table`, …) or a group of variants, the first shown. */
export type CatalogItem = string | readonly [string, ...string[]];

export interface CatalogSection {
  readonly id: string;
  readonly label: string;
  readonly items: readonly CatalogItem[];
}

export interface CatalogFamily {
  readonly id: string;
  readonly label: string;
  readonly sections: readonly CatalogSection[];
}

const kit = (...ids: KitAssetId[]) => ids.map(id => `kit:${id}`);
const group = (...values: [string, ...string[]]) => values as readonly [string, ...string[]];
const prefab = (...keys: string[]) => keys.map(key => `prefab:${key}`);
const kits = (...ids: [KitAssetId, ...KitAssetId[]]) => group(...(kit(...ids) as [string, ...string[]]));

export const catalogFamilies: readonly CatalogFamily[] = [
  {
    id: 'construction', label: 'Construction', sections: [
      { id: 'volumes', label: 'Volumes et sols', items: ['block', 'surfaced-block', 'partition', group('ramp', 'kit:ramp'), group('stairs', 'kit:stairs'), 'bank', 'bump'] },
      { id: 'structure', label: 'Structure', items: [kits('pillar', 'steel-column', 'round-column', 'plinth-column', 'octagonal-column'), kits('girder', 'truss-beam'), ...kit('guard-rail', 'safety-fence'), kits('ladder', 'cage-ladder'), ...kit('floor-grating', 'roof-walkway', 'industrial-window', 'skylight-dome')] },
      { id: 'reseaux', label: 'Tuyaux, gaines et câbles', items: [kits('pipe-vertical', 'pipe-horizontal', 'pipe-elbow', 'pipe-tee', 'pipe-flange'), kits('duct-straight', 'duct-elbow'), ...kit('cable-tray', 'hanging-cables', 'cable-protector', 'vent', 'extractor-fan', 'dry-riser', 'downpipe')] },
    ],
  },
  {
    id: 'doors', label: 'Portes', sections: [
      { id: 'battantes', label: 'Portes battantes', items: [kits('swing-door', 'porthole-door', 'wooden-door', 'low-gate'), kits('bulkhead-door', 'cold-room-door', 'vault-door')] },
      { id: 'coulissantes', label: 'Portes coulissantes', items: [kits('glass-door', 'fire-door', 'barn-door', 'cell-bars'), kits('elevator-leaf', 'elevator-doors'), 'kit:safe-door', 'slider'] },
      { id: 'levantes', label: 'Portes qui montent', items: [group('door', 'kit:airlock-door', 'kit:rollup-door', 'kit:portcullis'), kits('robot-flap', 'vent-cover')] },
      { id: 'basculantes', label: 'Trappes, barrières et pont-levis', items: [kits('tilt-hatch', 'floor-hatch'), 'kit:drawbridge', kits('barrier-arm', 'barrier-post'), 'kit:boom-barrier', 'kit:turnstile'] },
      { id: 'passages', label: 'Encadrements et passages', items: [kits('door-frame', 'airlock-frame'), ...kit('door-rail', 'airlock-panel', 'door-threshold', 'door-wedge', 'bricked-doorway', 'pass-through-hatch', 'elevator-landing', 'wall-hatch', 'safe-body')] },
    ],
  },
  {
    id: 'controls', label: 'Commandes', sections: [
      { id: 'boutons', label: 'Boutons et interrupteurs', items: [group('switch', 'kit:wall-switch', 'kit:toggle-switch', 'kit:flat-switch', 'kit:emergency-stop'), group('timed-button', 'kit:wall-button', 'kit:button-square', 'kit:button-triangle', 'kit:button-round', 'kit:door-opener', 'kit:pull-handle'), 'counter', 'step-button', 'selector'] },
      { id: 'leviers', label: 'Leviers et manivelles', items: ['lever', group('crank', 'kit:handwheel', 'kit:padlock-dial', 'kit:thumbwheel'), group('valve-turns', 'two-hands'), 'gear', 'kit:padlock-body'] },
      { id: 'claviers', label: 'Claviers, terminaux et consoles', items: [group('terminal', 'kit:digicode'), group('keypad', 'kit:keypad'), 'ai-console'] },
      { id: 'sol', label: 'Plaques, zones et blocs', items: [group('plate', 'kit:foot-pedal'), 'weight-plate', 'zone', 'push-block'] },
      { id: 'capteurs', label: 'Caméras et capteurs', items: [group('security-camera', 'kit:ball-camera', 'kit:ptz-dome'), 'kit:camera-bracket', 'light-sensor', 'facing-sensor', 'laser-target', 'kit:badge-reader'] },
      { id: 'objets', label: 'Objets à prendre et socles', items: ['module', 'kit:module-dock', 'portable', group('floppy', 'photo-floppy'), ...kit('fuse', 'fuse-box', 'screw-socket', 'access-card', 'card-reader', 'key', 'keyhole')] },
    ],
  },
  {
    // What R-01 meets on its way: where it starts and ends, what carries it, what goes after it.
    id: 'course', label: 'Parcours, robots', sections: [
      { id: 'depart', label: 'Départ, reprise et sortie', items: ['capsule', 'capsule-station', 'kit:capsule-crate', 'kit:capsule-crate-open', 'kit:stocked-rack', 'kit:carton-heap', 'kit:junk-heap', 'checkpoint', 'exit'] },
      { id: 'plateformes', label: 'Plateformes et trous', items: ['lift', 'jump-step', kits('platform-block', 'platform-plate'), 'pit'] },
      { id: 'tapis', label: 'Tapis roulants', items: ['floor-belt', 'conveyor'] },
      { id: 'robots', label: 'Robots mobiles', items: kit('quadruped', 'drone', 'robot-vacuum', 'agv', 'pallet-agv', 'pallet-truck') },
      { id: 'personnages', label: 'Personnages', items: ['z-pet', 'clerk', 'slime'] },
    ],
  },
  {
    id: 'logic', label: 'Logique', sections: [
      { id: 'portes-logiques', label: 'Portes logiques', items: ['and', 'or', 'xor', 'not', 'boolean-select'] },
      { id: 'memoire', label: 'Mémoire et temps', items: ['latch', 'signal-timer', 'tick-delay', 'sequence', 'count'] },
      { id: 'nombres', label: 'Nombres', items: ['compare', 'sum', 'number-select', 'to-number'] },
      { id: 'jeu', label: 'État du jeu', items: ['game-state'] },
    ],
  },
  {
    id: 'light', label: 'Lumière, optique', sections: [
      { id: 'plafond', label: 'Lampes au plafond', items: [group('ceiling-light', 'kit:led-panel', 'kit:downlight', 'kit:cage-lamp'), kits('neon-tube', 'twin-tube', 'lamp-strip')] },
      { id: 'suspendues', label: 'Lampes suspendues', items: [kits('lamp-bulb', 'pendant-cone', 'pendant-globe', 'pendant-dish', 'pendant-batten'), ...kit('grow-lamp', 'hanging-neon')] },
      { id: 'murs', label: 'Lampes aux murs', items: kit('lamp-wall', 'uv-lamp', 'safelight') },
      { id: 'posees', label: 'Lampes au sol et sur les meubles', items: ['kit:lamp-floor', 'kit:exam-lamp', kits('desk-lamp', 'architect-lamp'), 'kit:magnifier-lamp', 'kit:floor-nightlight'] },
      { id: 'signaux', label: 'Spots, voyants et signaux', items: ['spot-light', 'lamp', 'kit:panel-lamp', 'kit:rotating-beacon', 'kit:race-clock'] },
      { id: 'miroirs', label: 'Miroirs', items: [group('mirror', 'mirror-concave', 'mirror-convex'), 'gimbal-mirror', 'portable-mirror'] },
      { id: 'lentilles', label: 'Lentilles, filtres et prismes', items: [group('lens-convex', 'lens-concave', 'lens-cylinder'), 'portable-lens', 'optical-filter', 'diaphragm', 'beam-splitter', 'prism'] },
      { id: 'banc', label: 'Banc optique', items: ['optical-carriage', ...kit('optical-rail', 'optical-table', 'lens-mount')] },
      { id: 'rayons', label: 'Rayons, projecteurs et détecteurs', items: [group('laser', 'projector'), 'photo-projector', 'receiver', 'photo-matrix'] },
    ],
  },
  {
    id: 'displays', label: 'Affichage et médias', sections: [
      { id: 'indices', label: 'Affiches, papiers et indices', items: ['decal', 'text-plain', 'document', 'photo', 'plan', group('poster', 'painting'), group('board-white', 'board-slate', 'board-cork', 'board-picture'), group('sign-exit', 'sign-first-aid', 'sign-info', 'sign-wc', 'sign-fire', 'sign-warning', 'sign-forbidden'), group('poster-title', 'poster-notice', 'poster-sign'), group('poster-banner', 'poster-boxed', 'poster-alert', 'poster-info'), 'sheet-a4', group('plate-wall', 'plate-door'), group('desk-tent', 'desk-tilted'), group('stand-a4', 'rollup'), 'hanging-poster', 'post-it', ...kit('instant-photo', 'sticky-note', 'researcher-notebook', 'investigation-board')] },
      { id: 'signaletique', label: 'Signalétique', items: [...kit('sign', 'exit-sign', 'danger-sign', 'evacuation-plan', 'room-plate', 'restroom-sign', 'directory-totem'), kits('floor-arrow', 'floor-tape')] },
      { id: 'tableaux', label: 'Tableaux et calendriers', items: [kits('whiteboard', 'corkboard'), kits('wall-calendar', 'planning-board'), 'kit:periodic-table', 'kit:eye-chart', 'kit:menu-board', 'kit:flipchart'] },
      { id: 'ecrans', label: 'Écrans', items: ['kit:screen-plane', 'screen-text', kits('video-conference-screen', 'tv-stand'), 'kit:room-booking-panel', 'kit:queue-display'] },
      { id: 'projecteurs', label: 'Projecteurs et toiles', items: [kits('ceiling-projector', 'desk-projector', 'pocket-projector', 'carousel-projector', 'film-projector', 'wall-projector', 'overhead-projector'), kits('projection-screen', 'tripod-canvas')] },
      { id: 'annonces', label: 'Haut-parleurs', items: [group('speaker', 'kit:pa-horn', 'kit:ceiling-speaker', 'kit:intercom')] },
    ],
  },
  {
    // Lot USINE-1 (docs/161): what makes, sorts, packs and stacks the pieces, as in Outils › Industrie.
    id: 'industry', label: 'Industrie', sections: [
      { id: 'bras', label: 'Bras d’atelier', items: kit('robot-arm', 'stacker-arm', 'fork-arm') },
      { id: 'transformer', label: 'Fabriquer et transformer', items: kit('part-chute', 'cube-molder', 'wash-tunnel', 'part-grinder', 'cube-press', 'paint-booth', 'heat-tunnel', 'cool-tunnel', 'polish-tunnel', 'part-drill', 'part-rounder', 'cube-saw', 'part-welder', 'part-assembler', 'laser-marker', 'dice-stamper', 'part-labeller') },
      { id: 'controler', label: 'Contrôler et trier', items: [...kit('check-gantry', 'part-scale', 'part-sensor', 'count-display', 'part-pusher', 'part-gate', 'part-lift'), 'part-merge', 'part-exit'] },
      { id: 'emballer', label: 'Emballer et palettiser', items: kit('carton-opener', 'carton-packer', 'carton-strapper', 'pallet-wrapper', 'pallet-place', 'pallet-stand', 'agv-dock') },
      { id: 'energie', label: 'Commande, énergie et sécurité', items: [...kit('line-console', 'safety-mat'), kits('din-breaker', 'cabinet-door', 'cabinet-latch'), 'kit:utility-post', kits('hydraulic-unit', 'vacuum-unit', 'dust-collector')] },
    ],
  },
  {
    id: 'decor', label: 'Décor', sections: [
      { id: 'partout', label: 'Partout', items: [
        kits('cargo-crate', 'smashed-crate'), kits('cardboard-box', 'stacked-boxes'), kits('barrel', 'leaking-barrel'), 'kit:pallet', kits('plant', 'plant-snake', 'plant-cactus'),
        'kit:trash-bin', kits('clock', 'alarm-clock'), 'kit:traffic-cone', kits('chain-posts', 'site-barrier'), 'kit:fire-extinguisher',
        ...kit('umbrella', 'backpack', 'suitcases', 'mop-bucket', 'cleaning-cart', 'cast-iron-radiator', 'wall-ac', 'pedestal-fan', 'fan', 'manhole-cover', 'drain-grate', 'entrance-mat', 'rug'),
      ] },
      { id: 'bureau', label: 'Bureau', items: [
        kits('desk', 'table', 'drafting-table'), kits('office-chair', 'chair'), kits('monitor', 'computer-tower', 'keyboard', 'computer-mouse'), 'kit:printer', 'kit:photocopier', 'kit:fax-machine', 'kit:shredder',
        kits('filing-cabinet', 'tambour-cabinet'), kits('bookcase', 'binder-shelf'), 'kit:shelf', 'kit:locker', 'kit:office-safe', 'kit:coat-rack', 'kit:letter-tray', 'kit:typewriter', 'kit:rubber-stamp',
        kits('file-stack', 'book-stack'), 'kit:desk-phone', 'kit:desk-globe', 'kit:mug', kits('dictaphone', 'cassette-recorder'), 'kit:shortwave-radio', 'kit:time-clock', 'kit:timecard-rack', 'kit:key-cabinet',
      ] },
      { id: 'archives', label: 'Archives et courrier', items: ['kit:mobile-shelving', 'kit:archive-boxes', 'kit:card-catalog', 'kit:pigeonhole-rack', 'kit:microfiche-reader', 'kit:archive-cart', 'kit:pneumatic-station', 'kit:staff-mailboxes'] },
      { id: 'accueil', label: 'Accueil et réunion', items: [
        'kit:reception-counter', 'kit:visitor-register', 'kit:ticket-dispenser', 'kit:switchboard', kits('waiting-bench', 'sofa', 'armchair'), 'kit:coffee-table',
        'kit:brochure-rack', 'kit:umbrella-stand', 'kit:logo-wall', 'kit:site-model', 'kit:trophy-cabinet', kits('conference-table', 'meeting-chair'), 'kit:lectern', 'kit:carafe-tray',
      ] },
      { id: 'pause', label: 'Cuisine, cantine et pause', items: [
        'kit:kitchen-counter', 'kit:fridge', 'kit:microwave', 'kit:coffee-machine', 'kit:vending-machine', 'kit:water-cooler', 'kit:drink-dispenser', kits('canteen-table', 'stacked-chairs'),
        'kit:serving-counter', kits('tray-stack', 'meal-tray'), 'kit:tray-return', 'kit:cutlery-station', 'kit:industrial-stove', 'kit:range-hood', 'kit:stockpot', 'kit:dishwasher-hood', 'kit:prep-table',
        'kit:dry-store-shelf', 'kit:bread-crates', 'kit:pan-rack', 'kit:gastronorm-trolley', 'kit:waste-sorting', 'kit:thermos', kits('chessboard', 'playing-cards'), 'kit:dartboard', 'kit:boombox',
      ] },
      { id: 'labo', label: 'Laboratoire', items: [
        'kit:lab-bench', 'kit:lab-stool', 'kit:fume-hood', 'kit:glovebox', 'kit:centrifuge', 'kit:incubator', 'kit:autoclave', 'kit:microscope', 'kit:precision-balance', 'kit:stirrer-hotplate',
        'kit:distillation-setup', 'kit:bunsen-burner', kits('beaker-rack', 'test-tube-rack', 'pipette-stand'), kits('specimen-jars', 'petri-dishes'), 'kit:nitrogen-dewar', 'kit:chemical-cabinet',
        'kit:safety-shower', 'kit:lab-coat', 'kit:photo-enlarger', 'kit:developing-trays', 'kit:drying-line',
      ] },
      { id: 'infirmerie', label: 'Infirmerie', items: [
        'kit:hospital-bed', 'kit:stretcher', 'kit:wheelchair', 'kit:iv-stand', 'kit:patient-monitor', 'kit:defibrillator', 'kit:treatment-cart', kits('first-aid-cabinet', 'medicine-cabinet'),
        'kit:folding-screen', 'kit:medical-scale', 'kit:xray-viewer', 'kit:hand-basin', 'kit:medical-waste-bin', 'kit:oxygen-cylinder', kits('stethoscope', 'pill-bottles'), 'kit:crutches',
      ] },
      { id: 'sanitaires', label: 'Sanitaires', items: [kits('toilet', 'toilet-cubicle'), 'kit:urinal', 'kit:sink-counter', 'kit:shower-stall', 'kit:changing-bench', 'kit:hand-dryer', kits('towel-dispenser', 'soap-dispenser')] },
      { id: 'dortoir', label: 'Dortoir et buanderie', items: [
        kits('bunk-bed', 'camp-bed'), 'kit:wardrobe', 'kit:nightstand', 'kit:dresser', 'kit:footlocker', 'kit:shoe-rack', kits('washing-machine', 'tumble-dryer'), 'kit:laundry-sink', 'kit:ironing-board',
        kits('laundry-hamper', 'laundry-cart'), 'kit:drying-rack', 'kit:clothes-rail', 'kit:folded-linen', 'kit:detergent-shelf', 'kit:vacuum-cleaner', 'kit:laundry-chute', 'kit:lost-and-found',
      ] },
      { id: 'atelier', label: 'Atelier et outillage', items: [
        'kit:workbench', 'kit:bench-vise', 'kit:tool-pegboard', 'kit:toolbox', kits('hammer', 'adjustable-wrench', 'screwdriver'), 'kit:drill-press', 'kit:welding-cart', 'kit:hand-truck', 'kit:stepladder',
        'kit:storage-rack', 'kit:cable-reel', kits('jerrycan', 'gas-bottle'), 'kit:soldering-station', kits('multimeter', 'oscilloscope'), kits('card-rack', 'circuit-card'), 'kit:power-strip', 'kit:cable-coil',
      ] },
      { id: 'technique', label: 'Électricité et machines', items: [
        'kit:generator', 'kit:transformer', 'kit:battery-rack', 'kit:ups-unit', kits('breaker-panel', 'junction-box'), 'kit:electric-meter', 'kit:disconnect-switch', 'kit:industrial-socket', 'kit:wall-outlet', 'kit:patch-panel',
        kits('server-rack', 'tape-drive'), 'kit:tank', 'kit:compressor', 'kit:pump', 'kit:boiler', 'kit:valve', 'kit:pressure-gauge', 'kit:belt-drive', 'kit:electric-winch', 'kit:chain-hoist',
        'kit:motorized-valve', 'kit:centrifugal-fan', 'kit:cam-timer', 'kit:mechanical-counter',
      ] },
      { id: 'robotique', label: 'Robotique', items: [
        kits('wreck-headless', 'old-robot', 'wreck-tipped', 'wreck-crushed', 'wreck-overturned', 'wreck-trackless', 'wreck-burnt', 'wreck-rusted', 'wreck-halved', 'wreck-raised', 'wreck-opened', 'wreck-side-hit', 'wreck-front-hit', 'wreck-scattered', 'wreck-heap'), kits('robot-head', 'wreck-arm', 'spare-track', 'wreck-chassis', 'wreck-battery'), 'kit:wake-pod', 'kit:charging-dock', 'kit:diagnostic-station', 'kit:robot-lockers',
        kits('servo-motor', 'battery-pack'), kits('lidar-scanner', 'vision-camera'), 'kit:teach-pendant', 'kit:robot-controller', 'kit:ai-compute-rack', 'kit:printer-3d', 'kit:calibration-target',
        kits('parts-bin', 'robot-parts-bin'), 'kit:eye-tray', 'kit:robot-crate', kits('test-track', 'track-marks'),
      ] },
      { id: 'serre', label: 'Serre et hydroponie', items: [
        'kit:grow-shelf', 'kit:hydroponic-rack', 'kit:nft-table', 'kit:dwc-raft-bed', 'kit:aeroponic-tower', 'kit:ebb-flow-table', 'kit:germination-cabinet', kits('seedling-tray', 'microgreens-trays'),
        'kit:tray-seeder', 'kit:rockwool-pallet', kits('tomato-plant', 'strawberry-gutter'), 'kit:mushroom-rack', kits('terracotta-pots', 'soil-bags'), 'kit:raised-bed', 'kit:potting-bench', 'kit:watering-can',
        'kit:hose-reel', 'kit:garden-tools-rack', 'kit:wheelbarrow', 'kit:compost-bin', 'kit:rain-barrel', 'kit:seed-cabinet', kits('nutrient-tank', 'ibc-tank'), 'kit:water-chiller', 'kit:uv-filter-skid',
        'kit:ph-meter', 'kit:climate-controller', 'kit:greenhouse-fan', 'kit:irrigation-manifold', kits('harvest-cart', 'plant-trolley'), 'kit:harvest-crates',
      ] },
      { id: 'securite', label: 'Sécurité et contrôle', items: [
        'kit:monitor-wall', 'kit:supervision-desk', 'kit:control-console', 'kit:mimic-board', 'kit:radio-rack', kits('radio-charger', 'headset'), kits('cctv-camera', 'dome-camera'), 'kit:strobe-siren',
        'kit:fire-alarm-panel', 'kit:hotline-phone', 'kit:patrol-clipboard', 'kit:metal-detector', 'kit:xray-scanner', 'kit:guard-booth', 'kit:site-map-table',
      ] },
      // Lot 43 (docs/206).
      { id: 'fete', label: 'Fête, sport et jeux', items: kit('balloon-bunch', 'party-cake', 'gift-box', 'mirror-ball', 'letter-block', 'gym-bench', 'wall-bars', 'winners-podium', 'start-gantry', 'symbol-desk', 'showcase', 'simon-cabinet', 'eye-board') },
      { id: 'exterieur', label: 'Toit et extérieur', items: [
        kits('relay-antenna', 'satellite-dish'), 'kit:lightning-rod', 'kit:weather-station', kits('solar-panel', 'solar-inverter'), 'kit:rooftop-ac-unit', kits('mushroom-vent', 'smoke-vent'),
        'kit:water-tower', 'kit:brick-chimney', 'kit:lifeline', 'kit:cooling-tower', 'kit:outdoor-cabinet',
      ] },
      { id: 'abandon', label: 'Abandon', items: [kits('rubble-pile', 'fallen-ceiling-tile'), kits('broken-glass', 'puddle'), 'kit:scattered-papers', kits('ivy-wall', 'weeds-tuft'), 'kit:cobweb'] },
    ],
  },
  {
    id: 'assemblies', label: 'Assemblages', sections: [
      { id: 'portes', label: 'Portes prêtes', items: [...prefab('door-office', 'door-double', 'door-auto-glass', 'door-barn', 'door-cell', 'door-vault', 'door-bulkhead', 'door-rollup', 'door-fire', 'door-gate', 'door-cold-room', 'door-airlock', 'door-elevator', 'door-portcullis', 'barrier-gate', 'door-drawbridge', 'hatch-tilt', 'gate', 'robot-flap', 'vent-passage', 'low-passage')] },
      { id: 'enigmes', label: 'Énigmes de porte', items: [...prefab('door-key', 'key-lock', 'code-safe', 'model-safe', 'combination-padlock', 'electric-cabinet', 'diesel-cabinet', 'server-row', 'door-fuse', 'door-pattern', 'door-crate', 'weighted-gate', 'transmission', 'door-photocell', 'door-scanner', 'camera-corridor', 'camera-breaker', 'printer-code', 'intercom-code', 'pa-tune', 'speaker-order', 'console')] },
      // Lot MJ-2 (docs/86): the arcade mini-games, easiest first.
      { id: 'mini-jeux', label: 'Bornes d’arcade', items: prefab(...GENERATIONS.map(cabinetKey)) },
      { id: 'tables', label: 'Tables d’énigme', items: prefab('logic-table', ...TABLE_KINDS.map(tableKey)) },
      { id: 'optique', label: 'Optique et indices visuels', items: [...prefab('filter', 'photo-lock', 'moire', 'cipher', 'uv-clue')] },
      // Lot HABILLAGE-1: bare furniture of the kit with its objects, as one assembly (dressed-prefabs.ts).
      { id: 'mobilier', label: 'Mobilier garni', items: prefab(...Object.keys(dressings)) },
      { id: 'scene', label: 'Scène, course et examens', items: prefab('letter-cube', 'plinth-plate', 'turning-stage', 'start-gantry', 'simon-game', 'symbol-desk', 'showcase-curtain', 'eye-test') },
      { id: 'lignes', label: 'Bras et lignes de production', items: prefab('robot-arm', 'robot-arm-cell', 'part-line', 'transfer-line', 'check-line', 'dice-line', 'recycle-line', 'saw-line', 'mold-line', 'unpack-line', 'pallet-line', 'pack-line', 'bench') },
      { id: 'parcours', label: 'Plateformes et parcours', items: prefab('ramp', 'springboard', 'platform-jacks-3', 'platform-jacks-6', 'slide', 'course-steps', 'course-bridge', 'course-jumps', 'platform-path') },
    ],
  },
];

/** Palette entries that duplicate another one (the piece already shows that model, working). */
export const hiddenEntries: readonly string[] = ['kit:clerk-station', 'kit:z-pet', 'kit:wall-speaker', 'kit:security-camera', 'kit:conveyor',
  // The industrial door is a door of the catalogue; alone, only a door of the plan that leads nowhere wears it (docs/200).
  'kit:blast-door',
  // Lot ACT-2: the new look of the controls the catalogue already offers (`switch`, `lever`…).
  'kit:switch-box', 'kit:timer-button', 'kit:step-button-panel', 'kit:wall-lever', 'kit:wall-crank', 'kit:selector-knob',
  'kit:scale-plate', 'kit:photo-sensor', 'kit:aim-target', 'kit:power-cell', 'kit:counter-button',
  // BORNES-3: mini-games are only offered on the arcade cabinets; levels made with these screens still open.
  'prefab:puzzle-pipes', 'prefab:puzzle-sliding', 'prefab:puzzle-lights',
  // TABLES-3: the only card of the puzzle tables until each had its own.
  'prefab:table-puzzle'];

/** Decor functions: a filter across rooms. Wall, ceiling and floor covers come from the placement. */
export const decorFunctions = [
  { id: 'meuble', label: 'Meubles' },
  { id: 'rangement', label: 'Rangement' },
  { id: 'appareil', label: 'Appareils' },
  { id: 'objet', label: 'Petits objets' },
  { id: 'plante', label: 'Plantes' },
  { id: 'mur', label: 'Au mur' },
  { id: 'plafond', label: 'Au plafond' },
  { id: 'sol', label: 'Au sol (plat)' },
] as const;

export type DecorFunction = (typeof decorFunctions)[number]['id'];

/**
 * Functions given explicitly (furniture, storage, appliances, small objects, plants); every other
 * decor entry counts as an appliance. Placement adds wall, ceiling and flat floor covers.
 */
const functionOf: Readonly<Record<'meuble' | 'rangement' | 'objet' | 'plante', readonly KitAssetId[]>> = {
  meuble: [
    'gym-bench', 'wall-bars', 'party-cake', 'symbol-desk', 'showcase', 'winners-podium',
    'table', 'chair', 'desk', 'office-chair', 'sofa', 'armchair', 'coffee-table', 'tv-stand', 'drafting-table', 'workbench', 'reception-counter', 'waiting-bench', 'conference-table',
    'meeting-chair', 'lectern', 'canteen-table', 'stacked-chairs', 'serving-counter', 'prep-table', 'kitchen-counter', 'lab-bench', 'lab-stool', 'hospital-bed', 'stretcher', 'wheelchair',
    'folding-screen', 'changing-bench', 'bunk-bed', 'camp-bed', 'nightstand', 'dresser', 'ironing-board', 'potting-bench', 'raised-bed', 'supervision-desk', 'site-map-table', 'guard-booth',
    'coat-rack', 'umbrella-stand', 'clothes-rail', 'drying-rack', 'sink-counter', 'toilet', 'toilet-cubicle', 'urinal', 'shower-stall', 'hand-basin', 'laundry-sink', 'rug', 'entrance-mat',
  ],
  rangement: [
    'shelf', 'locker', 'filing-cabinet', 'tambour-cabinet', 'bookcase', 'binder-shelf', 'storage-rack', 'office-safe', 'key-cabinet', 'timecard-rack', 'letter-tray', 'mobile-shelving',
    'archive-boxes', 'card-catalog', 'pigeonhole-rack', 'archive-cart', 'staff-mailboxes', 'brochure-rack', 'trophy-cabinet', 'dry-store-shelf', 'bread-crates', 'pan-rack', 'gastronorm-trolley',
    'tray-stack', 'chemical-cabinet', 'first-aid-cabinet', 'medicine-cabinet', 'treatment-cart', 'wardrobe', 'footlocker', 'shoe-rack', 'laundry-hamper', 'laundry-cart', 'detergent-shelf',
    'lost-and-found', 'tool-pegboard', 'toolbox', 'parts-bin', 'robot-parts-bin', 'robot-lockers', 'robot-crate', 'seed-cabinet', 'garden-tools-rack', 'harvest-crates', 'harvest-cart',
    'plant-trolley', 'cargo-crate', 'smashed-crate', 'cardboard-box', 'stacked-boxes', 'pallet', 'cleaning-cart', 'suitcases', 'card-rack', 'grow-shelf', 'mushroom-rack', 'radio-charger',
  ],
  objet: [
    'balloon-bunch', 'gift-box', 'letter-block',
    'mug', 'thermos', 'keyboard', 'computer-mouse', 'typewriter', 'rubber-stamp', 'file-stack', 'book-stack', 'desk-phone', 'desk-globe', 'dictaphone', 'cassette-recorder', 'shortwave-radio', 'alarm-clock', 'boombox',
    'playing-cards', 'chessboard', 'umbrella', 'backpack', 'carafe-tray', 'meal-tray', 'stockpot', 'specimen-jars', 'petri-dishes', 'beaker-rack', 'test-tube-rack', 'pipette-stand',
    'bunsen-burner', 'stethoscope', 'pill-bottles', 'crutches', 'folded-linen', 'hammer', 'adjustable-wrench', 'screwdriver', 'jerrycan', 'gas-bottle', 'multimeter', 'circuit-card',
    'power-strip', 'cable-coil', 'cable-reel', 'servo-motor', 'battery-pack', 'teach-pendant', 'spare-track', 'robot-head', 'wreck-arm', 'wreck-battery', 'eye-tray', 'headset', 'patrol-clipboard', 'watering-can', 'ph-meter',
    'terracotta-pots', 'soil-bags', 'seedling-tray', 'microgreens-trays', 'fire-extinguisher', 'mop-bucket', 'traffic-cone', 'trash-bin', 'lab-coat', 'scattered-papers', 'broken-glass',
  ],
  plante: ['plant', 'plant-snake', 'plant-cactus', 'tomato-plant', 'strawberry-gutter', 'ivy-wall', 'weeds-tuft', 'compost-bin'],
};

/** The decor function of a kit asset (furniture, storage, small object, plant, else appliance). */
export function decorFunction(asset: KitAssetId): Exclude<DecorFunction, 'mur' | 'plafond' | 'sol'> | 'appareil' {
  for (const [name, ids] of Object.entries(functionOf) as [keyof typeof functionOf, readonly KitAssetId[]][]) if (ids.includes(asset)) return name;
  return 'appareil';
}

/**
 * Kit models that work as soon as they are added (« fonctionnels à l'ajout »): doors, controls,
 * keyboards, speakers, the UV lamp. Their default mechanism, from the prefabs that use them;
 * door travels follow the model's reference size. Decor that may become a push block, an item or
 * an indicator stays decor: the author gives it that role in the inspector.
 */
type Default = (size: readonly [number, number, number]) => Mechanism;
type LightStyle = 'bulb' | 'ceiling' | 'wall' | 'floor' | 'spot' | 'strip';
/**
 * The kit's lamps (lot LAMPES-1): how each one lights once posed: style (where its light leaves
 * the fitting), power, reach in metres, and its own colour when it is not warm white.
 */
const KIT_LIGHTS: Readonly<Partial<Record<KitAssetId, readonly [LightStyle, number, number, string?]>>> = {
  'led-panel': ['ceiling', 4, 4], downlight: ['ceiling', 3, 3.5], 'cage-lamp': ['ceiling', 3, 3.5],
  'neon-tube': ['strip', 4, 4, '#eef4ff'], 'twin-tube': ['strip', 4.5, 4.5, '#eef4ff'], 'lamp-strip': ['strip', 4, 4],
  'lamp-bulb': ['bulb', 3, 3.5], 'pendant-cone': ['bulb', 4, 4], 'pendant-globe': ['bulb', 3.5, 4], 'pendant-dish': ['bulb', 4, 4],
  'pendant-batten': ['strip', 4, 4.5], 'grow-lamp': ['strip', 3, 3, '#ff8ad8'], 'hanging-neon': ['strip', 1.5, 2.5, '#eef4ff'],
  'lamp-wall': ['wall', 3, 3.5], safelight: ['wall', 1.5, 2.5, '#ff4a3a'],
  'lamp-floor': ['floor', 4, 4], 'exam-lamp': ['floor', 4, 3.5, '#f4f8ff'], 'desk-lamp': ['floor', 2, 2.5], 'architect-lamp': ['floor', 2, 2.5],
  'magnifier-lamp': ['floor', 2, 2, '#f4f8ff'], 'floor-nightlight': ['floor', 1, 1.5, '#7fd3e6'], 'rotating-beacon': ['bulb', 2, 3, '#ff9a3c'],
};
const swing = (hinge: string, toward: string): Default => () => ({ type: 'door', travel: [0, 0, 0], swing: { hinge, toward } } as unknown as Mechanism);
const slide = (sign: 1 | -1): Default => size => ({ type: 'door', travel: [sign * size[0], 0, 0] } as unknown as Mechanism);
const rise: Default = size => ({ type: 'door', travel: [0, size[1], 0] } as unknown as Mechanism);
const fixed = (mechanism: Record<string, unknown>): Default => () => structuredClone(mechanism) as unknown as Mechanism;
const announcement = fixed({ type: 'speaker', message: 'Annonce : à écrire.', tones: '', seconds: 4 });

export const functionalKit: Readonly<Partial<Record<KitAssetId, Default>>> = {
  'swing-door': swing('-x', '-z'), 'porthole-door': swing('-x', '-z'), 'wooden-door': swing('-x', '-z'), 'low-gate': swing('-x', '-z'),
  'bulkhead-door': swing('+x', '+z'), 'cold-room-door': swing('+x', '+z'), 'vault-door': swing('-x', '+z'),
  'glass-door': slide(-1), 'fire-door': slide(-1), 'barn-door': slide(-1), 'cell-bars': slide(-1), 'elevator-leaf': slide(-1), 'elevator-doors': slide(-1), 'safe-door': slide(1),
  'airlock-door': rise, 'rollup-door': rise, portcullis: rise, 'robot-flap': rise, 'vent-cover': rise,
  'tilt-hatch': swing('+y', '-z'), 'floor-hatch': swing('-z', '+y'), drawbridge: swing('-y', '+z'), 'barrier-arm': swing('-x', '+y'),
  // Lot USINE-1 (docs/161): the machines of a production line work as soon as a belt passes under them.
  'part-chute': fixed({ type: 'part-source', shape: 'cube', colors: ['#ff3424', '#f2c230', '#4cd9ff'], count: 8, every: 6, size: 0.24 }),
  'part-drill': fixed({ type: 'part-station', seconds: 2, mark: 'hole' }), 'laser-marker': fixed({ type: 'part-station', seconds: 2.5, mark: 'engraving' }), 'part-labeller': fixed({ type: 'part-station', seconds: 2, passage: 'through', mark: 'label' }), 'carton-packer': fixed({ type: 'part-station', seconds: 3, shape: 'cube', color: '#c79a5e', gather: 3 }), 'part-pusher': fixed({ type: 'part-station', seconds: 1, passage: 'push' }),
  'carton-strapper': fixed({ type: 'part-station', seconds: 2.5, mark: 'strap' }), 'part-rounder': fixed({ type: 'part-station', seconds: 3, shape: 'cylinder' }),
  'carton-opener': fixed({ type: 'part-station', seconds: 3, shape: 'cube', color: '#4cd9ff', spread: 4 }),
  'cube-molder': fixed({ type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230', '#5be36b'], count: 8, every: 6, size: 0.24 }),
  'cube-saw': fixed({ type: 'part-station', seconds: 3, shape: 'prism', spread: 2 }),
  'dice-stamper': fixed({ type: 'part-station', seconds: 2.4, mark: 'pips' }),
  'part-assembler': fixed({ type: 'part-station', seconds: 3, mark: 'cap' }),
  'pallet-wrapper': fixed({ type: 'part-station', seconds: 5, passage: 'wrap', mark: 'film' }),
  'part-gate': fixed({ type: 'part-station', seconds: 1 }), 'part-welder': fixed({ type: 'part-station', seconds: 3, mark: 'weld' }), 'part-scale': fixed({ type: 'part-station', seconds: 1.5 }), 'part-lift': fixed({ type: 'part-station', seconds: 3, passage: 'lift' }),
  'cabinet-door': swing('-x', '+z'), 'cabinet-latch': fixed({ type: 'switch', initial: false }), 'din-breaker': fixed({ type: 'switch', initial: true }), 'part-sensor': fixed({ type: 'zone', part: 'any' }), 'safety-mat': fixed({ type: 'zone' }), 'count-display': fixed({ type: 'count', min: 0, max: 999, wrap: true }), 'panel-lamp': fixed({ type: 'lamp' }), 'wash-tunnel': fixed({ type: 'part-station', seconds: 2.5, passage: 'through' }), 'heat-tunnel': fixed({ type: 'part-station', seconds: 6, passage: 'through' }), 'cool-tunnel': fixed({ type: 'part-station', seconds: 4, passage: 'through' }), 'polish-tunnel': fixed({ type: 'part-station', seconds: 2.5, passage: 'through' }), 'check-gantry': fixed({ type: 'part-station', seconds: 1, passage: 'through' }),
  'race-clock': fixed({ type: 'count', min: 0, max: 999, wrap: false }),
  'part-grinder': fixed({ type: 'part-station', seconds: 2, shape: 'granules' }), 'cube-press': fixed({ type: 'part-station', seconds: 2, shape: 'cube' }), 'paint-booth': fixed({ type: 'part-station', seconds: 2, color: '#f4f5f3' }),
  'stacker-arm': fixed({ type: 'part-arm', onto: [], seconds: 3, reach: 1.6, columns: 3, rows: 3, layers: 2 }), 'pallet-stand': fixed({ type: 'part-stock', count: 4, low: 0 }),
  'fork-arm': fixed({ type: 'part-arm', onto: [], seconds: 5.5, reach: 2.8, columns: 2, rows: 3, layers: 1 }),
  'wall-switch': fixed({ type: 'switch', initial: false }), 'emergency-stop': fixed({ type: 'switch', initial: false }),
  'wall-button': fixed({ type: 'timed-button', seconds: 3 }),
  // AC-8: the shaped buttons press like the wall button; the toggle and the flat switch stay on.
  'button-square': fixed({ type: 'timed-button', seconds: 3 }), 'button-triangle': fixed({ type: 'timed-button', seconds: 3 }), 'button-round': fixed({ type: 'timed-button', seconds: 3 }),
  'toggle-switch': fixed({ type: 'switch', initial: false }), 'flat-switch': fixed({ type: 'switch', initial: false }),
  'door-opener': fixed({ type: 'timed-button', seconds: 6 }),
  // Lot ACT-1/ACT-2 (greg 2026-12-21): the objects and sockets of « Actionneurs » work alone. A
  // socket's object is chosen when it is posed (`socketItemFor`, pieces.ts), and posed with it.
  'access-card': fixed({ type: 'item' }), fuse: fixed({ type: 'item' }), key: fixed({ type: 'item' }), 'power-cell': fixed({ type: 'item' }),
  'card-reader': fixed({ type: 'socket', item: 'access-card' }), 'fuse-box': fixed({ type: 'socket', item: 'fuse' }), keyhole: fixed({ type: 'socket', item: 'key' }),
  'module-dock': fixed({ type: 'socket', item: 'power-cell' }),
  'switch-box': fixed({ type: 'switch', initial: false }), 'timer-button': fixed({ type: 'timed-button', seconds: 4 }),
  'step-button-panel': fixed({ type: 'step-button', count: 3 }), 'wall-lever': fixed({ type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] }),
  'wall-crank': fixed({ type: 'crank', axis: 'z', stops: 8 }), 'selector-knob': fixed({ type: 'selector', axis: 'z', labels: ['Arrêt', 'Lent', 'Rapide'] }),
  'scale-plate': fixed({ type: 'weight-plate', threshold: 10 }), 'photo-sensor': fixed({ type: 'light-sensor', robotLamp: true }),
  'aim-target': fixed({ type: 'facing-sensor', range: 3, halfAngle: 0.3 }),
  // Lot ACT-4: new actuators.
  'counter-button': fixed({ type: 'counter', presses: 3 }), 'foot-pedal': fixed({ type: 'plate' }),
  'pull-handle': fixed({ type: 'timed-button', seconds: 3 }), thumbwheel: fixed({ type: 'crank', axis: 'x', stops: 10 }),
  handwheel: fixed({ type: 'crank', axis: 'z', stops: 4 }), 'padlock-dial': fixed({ type: 'crank', axis: 'x', stops: 10 }),
  digicode: fixed({ type: 'terminal', prompt: 'Code ?', answers: ['1234'] }), keypad: fixed({ type: 'keypad', digits: 3 }),
  // CAMERAS-2: the other camera styles see R-01 like the orientable one (pieces 'security-camera');
  // the dome under the ceiling looks further down.
  'ball-camera': fixed({ type: 'security-camera', range: 4, halfAngle: 0.35, yaw: 0, pitch: 0.5, sweep: 0.8, period: 8, track: true, cone: false }),
  'ptz-dome': fixed({ type: 'security-camera', range: 5, halfAngle: 0.4, yaw: 0, pitch: 0.7, sweep: 1.4, period: 12, track: true, cone: false }),
  intercom: announcement, 'pa-horn': announcement, 'wall-speaker': announcement, 'ceiling-speaker': announcement,
  'uv-lamp': fixed({ type: 'light', kind: 'point', style: 'wall', intensity: 2, range: 1.6, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, on: false, shadows: false }),
  // Lot LAMPES-1 (greg 2026-12-18): every lamp of the kit lights as soon as it is posed (tool « Lampes »).
  ...Object.fromEntries(Object.entries(KIT_LIGHTS).map(([asset, [style, intensity, range]]) => [asset, fixed({ type: 'light', kind: 'point', style, intensity, range, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, on: true, shadows: false })])),
};

/** Colour of the light of a kit lamp (its entity colour): warm white unless the lamp says otherwise. */
export function kitLightColor(asset: KitAssetId): string {
  return KIT_LIGHTS[asset]?.[3] ?? '#fff1db';
}

/** Default mechanism of a kit model that works as soon as it is added, or undefined (decor). */
export function functionalDefault(asset: KitAssetId): Mechanism | undefined {
  return functionalKit[asset]?.(kitAssets[asset].size);
}

/** Every palette value of a catalogue item, the shown one first. */
export const itemValues = (item: CatalogItem): readonly string[] => (typeof item === 'string' ? [item] : item);

const itemOf = new Map<string, CatalogItem>(catalogFamilies.flatMap(family => family.sections.flatMap(section => section.items.flatMap(item => itemValues(item).map(value => [value, item] as const)))));

/**
 * Models the inspector offers for an entity drawn with kit model `model` (« Apparence »): its
 * catalogue variants first, then, for a working object, every other model that fits its
 * mechanism. Decor only swaps within its variants (any decor fits a prop: the list would be 400 long).
 */
export function appearanceChoices(model: KitAssetId, mechanism?: MechanismType): { readonly family: readonly KitAssetId[]; readonly others: readonly KitAssetId[] } {
  const item = itemOf.get(`kit:${model}`);
  const siblings = (item ? itemValues(item) : []).filter(value => value.startsWith('kit:')).map(value => value.slice(4) as KitAssetId);
  const family = [...new Set([model, ...siblings])].filter(asset => asset === model || kitAssetFits(asset, mechanism));
  const others = mechanism === undefined ? [] : offeredKitIds
    .filter(asset => !family.includes(asset) && kitAssetFits(asset, mechanism) && (mechanism !== 'push-block' || (kitAssetRules[asset] as KitAssetRule).mechanisms.includes('push-block')))
    .sort((a, b) => kitAssets[a].label.localeCompare(kitAssets[b].label, 'fr'));
  return { family, others };
}

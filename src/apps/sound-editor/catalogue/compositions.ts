import type { Cue } from '../../../audio/cues';
import type { SoundPart } from '../../../content/sound-bank';
import type { Category } from './taxonomy';

/**
 * Ready compositions (lot SONS-8, docs/148), Lab only: several sounds of the ZzFX bank placed in
 * time, as the « Atelier ZzFX » saves them. A level that uses one keeps it with the simple sounds
 * it plays, and nothing else of the bank. `ref` is the id of a bank recipe, without its `z-`.
 */
export interface CompositionPart extends Omit<SoundPart, 'ref' | 'lane'> { readonly ref: string }
export interface Composition {
  readonly id: string;
  readonly label: string;
  readonly category: Category;
  readonly base: Cue;
  readonly parts: readonly CompositionPart[];
}

const at = (ref: string, delay = 0, more: Omit<CompositionPart, 'ref' | 'delay'> = {}): CompositionPart => ({ ref, ...(delay ? { delay } : {}), ...more });

export const COMPOSITIONS: readonly Composition[] = [
  { id: 'porte-sas', label: 'Sas : déverrouille, souffle, s’ouvre', category: 'ACC', base: 'door-open', parts: [at('bolt-unlock'), at('airlock-release', 0.12, { gain: 0.8 }), at('door-slide-open', 0.5)] },
  { id: 'porte-sas-fermee', label: 'Sas : se ferme, joint, verrou', category: 'ACC', base: 'door-close', parts: [at('door-slide-close'), at('airlock-seal', 0.6, { gain: 0.7 }), at('bolt-lock', 1.15)] },
  { id: 'rideau', label: 'Rideau : descend et touche le sol', category: 'ACC', base: 'door-close', parts: [at('shutter-lower'), at('shutter-ground', 1.1)] },
  { id: 'clavier-ouvre', label: 'Clavier : trois touches, accepté, verrou', category: 'ACC', base: 'unlock', parts: [at('terminal-key-down', 0, { repeat: 3, every: 0.14 }), at('keypad-lock-accepted', 0.5), at('bolt-unlock', 0.75)] },
  { id: 'clavier-refuse', label: 'Clavier : trois touches, refusé', category: 'ACC', base: 'error', parts: [at('terminal-key-down', 0, { repeat: 3, every: 0.14 }), at('keypad-lock-refused', 0.5)] },
  { id: 'moteur-cycle', label: 'Moteur : démarre, tourne, s’arrête', category: 'MAC', base: 'lift', parts: [at('motor-start'), at('motor-running', 0.55), at('motor-stop', 1.6)] },
  { id: 'pompe-amorce', label: 'Pompe : amorçage puis pulsations', category: 'MAC', base: 'lift', parts: [at('pump-prime'), at('pump-pulse', 0.8)] },
  { id: 'presse', label: 'Presse : descend, frappe, remonte', category: 'MAC', base: 'thud', parts: [at('press-approach'), at('press-stamp', 0.5), at('press-return', 0.9)] },
  { id: 'verin-cycle', label: 'Vérin : sort, butée, rentre', category: 'PNE', base: 'lift', parts: [at('cyl-extend'), at('cyl-end', 0.42), at('cyl-retract', 0.75)] },
  { id: 'relais-moteur', label: 'Relais puis moteur', category: 'ELE', base: 'lift', parts: [at('relay-pick'), at('contactor-pull', 0.08, { gain: 0.7 }), at('motor-start', 0.2)] },
  { id: 'panne', label: 'Panne de courant : arc, disjoncteur, extinction', category: 'ELE', base: 'error', parts: [at('arc-intermittent'), at('breaker-trip', 0.55), at('power-off', 0.75)] },
  { id: 'retour-courant', label: 'Retour du courant : disjoncteur, néons, ronflement', category: 'ELE', base: 'lamp', parts: [at('breaker-on'), at('lamp-flicker', 0.15), at('trafo-hum', 0.6, { gain: 0.6 })] },
  { id: 'bras-saisit', label: 'Bras : tend, saisit, replie', category: 'ROB', base: 'lift', parts: [at('arm-reach'), at('jaw-hard', 0.9), at('arm-fold', 1.15)] },
  { id: 'robot-content', label: 'Robot content : bip et petit geste', category: 'ROB', base: 'chime', parts: [at('robot-hello'), at('servo-index', 0.3, { gain: 0.6 }), at('zia-emotion-happy', 0.5)] },
  { id: 'robot-bloque', label: 'Robot bloqué : patine, force, renonce', category: 'ROB', base: 'error', parts: [at('tracks-slip'), at('servo-stall', 0.5, { gain: 0.7 }), at('robot-voice-sad', 1.1)] },
  { id: 'choc-boulons', label: 'Choc métal et boulons qui tombent', category: 'IMP', base: 'thud', parts: [at('metal-heavy'), at('metal-thin-pin', 0.22, { gain: 0.7 }), at('metal-thin-pin', 0.38, { gain: 0.5, pitch: 1.3 }), at('metal-thin-rattle', 0.5, { gain: 0.4 })] },
  { id: 'choc-tole', label: 'Choc de tôle qui résonne', category: 'IMP', base: 'thud', parts: [at('hard-tap'), at('metal-thin-panel', 0.02, { gain: 0.8 }), at('metal-ring', 0.06, { gain: 0.4, pitch: 0.7 })] },
  { id: 'choc-bois', label: 'Choc de bois : coup et éclats', category: 'IMP', base: 'thud', parts: [at('wood-impact-thump'), at('wood-impact-splinter', 0.1, { gain: 0.6 })] },
  { id: 'choc-beton', label: 'Choc de béton : coup et gravats', category: 'IMP', base: 'thud', parts: [at('concrete-hit-heavy'), at('concrete-hit-debris', 0.18, { gain: 0.6 })] },
  { id: 'verre-brise', label: 'Verre : heurté puis brisé', category: 'IMP', base: 'thud', parts: [at('glass-tap'), at('glass-break', 0.12), at('glass-impact-tiny', 0.45, { gain: 0.5, repeat: 3, every: 0.11 })] },
  { id: 'caisse-rebonds', label: 'Caisse qui tombe et rebondit', category: 'IMP', base: 'thud', parts: [at('drop-cube'), at('wood-impact-knock', 0.34, { gain: 0.6 }), at('wood-impact-knock', 0.52, { gain: 0.35 })] },
  { id: 'disquette', label: 'Disquette : insérée, lue, prête', category: 'DIG', base: 'insert', parts: [at('disk-insert'), at('disk-seek', 0.22, { repeat: 2, every: 0.3 }), at('bios-ready', 0.85)] },
  { id: 'connexion', label: 'Connexion : appel, données, établie', category: 'DIG', base: 'success', parts: [at('link-request'), at('data-transfer', 0.25), at('link-ack', 0.85)] },
  { id: 'alarme-double', label: 'Alarme : deux appels et une cloche', category: 'SIG', base: 'error', parts: [at('siren-short', 0, { repeat: 2, every: 0.65 }), at('bell-large', 1.3, { gain: 0.6 })] },
  { id: 'enigme-reussie', label: 'Énigme réussie : verrou et fanfare', category: 'SIG', base: 'success', parts: [at('puzzle-ok-part'), at('bolt-unlock', 0.3), at('puzzle-ok-full', 0.45)] },
  { id: 'laser-tir', label: 'Laser : charge, tir, retombe', category: 'OPT', base: 'lamp', parts: [at('laser-charge'), at('laser-pulse', 0.42), at('energy-discharge', 0.55, { gain: 0.6 })] },
  { id: 'photo', label: 'Photo : mise au point, déclic, objectif rentré', category: 'OPT', base: 'shutter', parts: [at('camera-focus'), at('camera-shot', 0.28), at('camera-retract', 0.42)] },
  { id: 'radio-message', label: 'Radio : ouverture, trame, fermeture', category: 'COM', base: 'chime', parts: [at('radio-open'), at('radio-data', 0.2), at('radio-close', 0.62)] },
];

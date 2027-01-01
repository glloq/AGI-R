import { COMPANION_MODEL, NEW_COMPANION } from './companion';
import { LEVEL_END_SIZE } from './level-end';
import { defaultProjection, isProjector } from './projectors';
import { kitAssetFor, kitColors, type KitAssetId } from './asset-kit';
import { kitCollidersFor } from './kit-colliders';
import { kitPhysics } from './physics-authoring';
import { kitAssets } from './kit-catalog';
import { usualFittings } from './fitting-usual';
import { functionalDefault, kitLightColor } from './catalog-sections';
import type { Entity, Room } from './room';
import { createModelPiece, knownModel } from './model-pieces';
import { createFormPiece, withFormChange } from './forms';
import { SOUND_LOOPS, type SoundLoopKind } from './sound-loops';
import { modelRoles, type ModelRole } from './model-manifest';

/** Names of the continuous sounds (the atelier Sons gives them the same). */
export const AMBIENCE_LABELS: Record<SoundLoopKind, string> = {
  ventilation: 'Ventilation', machine: 'Machine', eau: 'Eau qui coule', vent: 'Vent', bourdon: 'Bourdon grave', serveurs: 'Salle de serveurs', tapis: 'Tapis roulant',
};
/** An ambience point (lot AMBIANCES-1, or one placed in the atelier Sons): a continuous sound, nothing to see. */
export const isAmbiencePoint = (entity: Pick<Entity, 'soundPurpose' | 'soundLoop'>) => entity.soundPurpose === 'ambience' && entity.soundLoop !== undefined;
/** Reach of a new ambience point (m): about a room. */
const AMBIENCE_REACH = 6;

/**
 * Element palette shared by the Studio plan and the Sandbox 3D editor: same defaults, same ids,
 * so a room built in either editor is the same document.
 */
const pieces = {
  block: { label: 'Bloc', solid: true },
  portable: { label: 'Objet à saisir', solid: false, grippable: true },
  'portable-mirror': { label: 'Miroir à saisir', solid: false, grippable: true, mechanism: { type: 'mirror', axis: 'y' } },
  // Lot ACT-2 (greg 2026-12-21): the controls take the size of their new models (kit lot 32).
  switch: { label: 'Interrupteur', solid: false, size: [0.12, 0.18, 0.06], y: 0.4, mechanism: { type: 'switch', initial: false } },
  lamp: { label: 'Voyant', solid: false, mechanism: { type: 'lamp' } },
  door: { label: 'Porte verticale', solid: true, mechanism: { type: 'door', travel: [0, 0.9, 0] } },
  ramp: { label: 'Rampe', solid: false, shape: 'ramp', slope: '-z', size: [0.8, 0.3, 1.4], y: 0.15 },
  // 0.6 m up over 1.2 m: ten 6 cm risers, twice as steep as a ramp.
  stairs: { label: 'Escalier', solid: false, shape: 'stairs', slope: '-z', size: [0.8, 0.6, 1.2], y: 0.3 },
  // A ramp rising sideways: driven along, one track runs lower than the other.
  bank: { label: 'Dévers', solid: false, shape: 'ramp', slope: '+x', size: [1.4, 0.3, 2], y: 0.15 },
  // 5 cm board, narrower than the robot: under one track at a time (suspension).
  bump: { label: 'Latte (bosse de 5 cm)', solid: true, size: [0.3, 0.05, 0.24], y: 0.025 },
  // 12 cm: above a step (7 cm), reached with a hop (Space).
  'jump-step': { label: 'Marche haute (saut)', solid: true, size: [1, 0.12, 0.6], y: 0.06 },
  // Workshop capsule of R-01 (ADR 0148): where it starts, and a recharge station (facade only).
  capsule: { label: 'Capsule de départ de R-01', solid: true, size: [0.57, 0.48, 0.6], y: 0.24,
    mechanism: { type: 'capsule', start: true, opening: 'full', openSeconds: 1.6, reserve: 100000, rechargeSeconds: 8, light: true } },
  'capsule-station': { label: 'Station de recharge (capsule)', solid: true, size: [0.57, 0.48, 0.6], y: 0.24,
    mechanism: { type: 'capsule', start: false, opening: 'facade', openSeconds: 1.6, reserve: 100000, rechargeSeconds: 8, light: true } },
  // Lot CLERK-1 (docs/197): a robot fixed to its counter; the doors it opens are wired to it.
  clerk: { label: 'CLERK, guichet de transit', solid: true, size: [2.66, 2.23, 1.82], y: 1.115, color: '#e9ad20', model: 'clerk-station',
    mechanism: { type: 'clerk', range: 1.6 } },
  // Lot Z-PET-1 (docs/199): greg's toy, 30 cm high.
  'z-pet': { label: 'Z-PET', solid: true, size: [0.36, 0.31, 0.23], y: 0.155, color: '#465267', model: 'z-pet',
    mechanism: { type: 'z-pet', range: 2.5 } },
  lift: { label: 'Ascenseur', solid: true, size: [0.8, 0.06, 0.8], y: 0.03,
    mechanism: { type: 'elevator', mode: 'auto', travel: 0.8, speed: 0.4, dwell: 2 } },
  'ceiling-light': { label: 'Plafonnier', solid: false, size: [0.8, 0.08, 0.4], y: 2.3,
    mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 4 } },
  'spot-light': { label: 'Spot à ombre', solid: false, size: [0.2, 0.2, 0.3], y: 1.1,
    mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 6, range: 6, angle: 0.5, pitch: -0.1, shadows: true } },
  'light-sensor': { label: 'Capteur de lumière', solid: false, size: [0.14, 0.14, 0.12], y: 0.07,
    mechanism: { type: 'light-sensor', robotLamp: true } },
  decal: { label: 'Marquage', solid: false, size: [0.4, 0.4, 0.01], y: 0.6,
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'arrow', clue: false, reveal: 'always' } },
  'ai-console': { label: 'Terminal de ZIA', solid: true, size: [0.5, 0.5, 0.32], y: 0.25,
    mechanism: { type: 'ai-console', power: false, faces: ['neutral', 'friendly', 'blink', 'loading', 'complete', 'error', 'confused'], idle: 'neutral', accepts: [] } },
  floppy: { label: 'Disquette', solid: false, size: [0.12, 0.02, 0.12], y: 0.01,
    mechanism: { type: 'item', disk: { kind: 'memory', label: 'MÉMOIRE' } } },
  'photo-floppy': { label: 'Disquette mémoire photo', solid: false, size: [0.12, 0.02, 0.12], y: 0.01,
    mechanism: { type: 'item', disk: { kind: 'photo', label: 'PHOTO' } } },
  partition: { label: 'Cloison', solid: true, size: [1.2, 2.2, 0.12], y: 1.1, surface: { material: 'painted', tint: '#e7e2d6' } },
  poster: { label: 'Affiche', solid: false, size: [0.6, 0.85, 0.01], y: 1.3,
    mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'robot-poster', frame: 'none', clue: false, reveal: 'always' } },
  painting: { label: 'Tableau', solid: false, size: [0.8, 0.6, 0.01], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'landscape', frame: 'wood', clue: false, reveal: 'always' } },
  photo: { label: 'Photo encadrée', solid: false, size: [0.3, 0.22, 0.01], y: 1.2,
    mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'team-photo', frame: 'thin', clue: false, reveal: 'always' } },
  plan: { label: 'Plan technique', solid: false, size: [0.9, 0.6, 0.01], y: 1.3,
    mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'blueprint', frame: 'metal', clue: false, reveal: 'always' } },
  document: { label: 'Document', solid: false, size: [0.21, 0.297, 0.01], y: 1.1,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'Note', lines: ['Code du casier : 4 1 7', 'Ne pas oublier.'] }, frame: 'none', clue: true, reveal: 'always' } },
  // Posters and papers with text, ready to fill in (lot CO-1, docs/67): three layouts and a post-it.
  // Greg 2026-12-13 (docs/93): a plain text without background, laid on any surface (a crate, a
  // machine, a wall) by dragging it there; its ink is `color`.
  'text-plain': { label: 'Texte simple (sans fond)', solid: false, size: [0.5, 0.12, 0.004], y: 1.4, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'TEXTE', textStyle: { font: 'sans', bold: true, align: 'center' }, frame: 'none', clue: false, reveal: 'always' } },
  'poster-title': { label: 'Affiche à titre', solid: false, size: [0.6, 0.85, 0.01], y: 1.3, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'ZONE B\nACCÈS\nRÉSERVÉ', textStyle: { font: 'sans', bold: true, align: 'center', background: '#f2c230' }, frame: 'thin', clue: false, reveal: 'always' } },
  'poster-notice': { label: 'Consigne', solid: false, size: [0.42, 0.3, 0.01], y: 1.3, color: '#22313a',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'CONSIGNE\n1. Couper le courant\n2. Attendre 10 s\n3. Réarmer', textStyle: { font: 'serif', bold: false, align: 'left', background: '#f4f1e8' }, frame: 'paper', clue: false, reveal: 'always' } },
  'poster-sign': { label: 'Panneau', solid: false, size: [0.5, 0.18, 0.01], y: 1.9, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'SALLE DES MACHINES', textStyle: { font: 'sans', bold: true, align: 'center', background: '#2f74d0' }, frame: 'none', clue: false, reveal: 'always' } },
  'post-it': { label: 'Post-it', solid: false, size: [0.08, 0.08, 0.005], y: 1.1, color: '#2a2a2a',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'mdp :\n0451', textStyle: { font: 'mono', bold: false, align: 'left', background: '#f4e285' }, frame: 'none', clue: true, reveal: 'always' } },
  // An A4 sheet and posters laid out from a title and lines (lot AF-3, docs/77): drawn in the
  // posters' shared atlas, so they cost no draw call once fixed.
  'sheet-a4': { label: 'Feuille A4', solid: false, size: [0.21, 0.297, 0.005], y: 1.2,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'Note de service', lines: ['Merci de laisser', 'cette porte fermée.', '', 'La direction'], style: 'title' }, frame: 'none', clue: false, reveal: 'always' } },
  'poster-banner': { label: 'Affiche à bandeau', solid: false, size: [0.42, 0.594, 0.005], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'ATELIER', lines: ['Horaires : 8 h – 18 h', 'Port des lunettes', 'obligatoire.'], style: 'banner' }, frame: 'none', clue: false, reveal: 'always' } },
  'poster-boxed': { label: 'Affiche encadrée', solid: false, size: [0.42, 0.594, 0.005], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'RÉUNION', lines: ['Jeudi 10 h', 'Salle de ZIA', '', 'Ordre du jour', 'affiché en salle.'], style: 'boxed' }, frame: 'none', clue: false, reveal: 'always' } },
  'poster-alert': { label: 'Affiche d’alerte', solid: false, size: [0.42, 0.3, 0.005], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'ATTENTION', lines: ['Zone sous tension', 'Accès réservé'], style: 'alert' }, frame: 'none', clue: false, reveal: 'always' } },
  'poster-info': { label: 'Affiche d’information', solid: false, size: [0.42, 0.3, 0.005], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'Information', lines: ['Le badge ouvre', 'la porte du sas.'], style: 'info' }, frame: 'none', clue: false, reveal: 'always' } },
  // Plates on a holder (lot AF-4, docs/77), in the posters' atlas and batch: a room plate and a
  // door plate with a thickness, a desk tent read from both sides, a plate leaning on a base.
  'plate-wall': { label: 'Plaque murale', solid: false, size: [0.36, 0.12, 0.012], y: 1.6, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'ACCUEIL', textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' } },
  'plate-door': { label: 'Plaque de porte', solid: false, size: [0.2, 0.07, 0.006], y: 1.55, color: '#f4f1e8',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'BUREAU 12', textStyle: { font: 'sans', bold: true, align: 'center', background: '#3a4652' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' } },
  'desk-tent': { label: 'Chevalet de bureau', solid: false, size: [0.24, 0.08, 0.07], y: 0.04, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'ACCUEIL', textStyle: { font: 'serif', bold: true, align: 'center', background: '#f4f1e8' }, support: 'tent', frame: 'none', clue: false, reveal: 'always' } },
  'desk-tilted': { label: 'Plaque inclinée', solid: false, size: [0.24, 0.08, 0.05], y: 0.04, color: '#f2c230',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'DIRECTION', textStyle: { font: 'serif', bold: true, align: 'center', background: '#22313a' }, support: 'tilted', frame: 'none', clue: false, reveal: 'always' } },
  // Holders standing on the floor or hung from the ceiling (lot AF-5, docs/77), in the posters' atlas
  // and batch: an A4 lectern on a thin leg (answer 245), a roll-up banner with a picture, a poster
  // hung by two cables and read from both sides (answer 244: the back repeats the front or has its own).
  'stand-a4': { label: 'Pupitre A4', solid: true, size: [0.32, 1.2, 0.28], y: 0.6, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: 'Bienvenue', lines: ['Signez le registre', 'puis attendez', 'qu’on vous appelle.'], style: 'title' }, support: 'stand', frame: 'none', clue: false, reveal: 'always' } },
  rollup: { label: 'Kakemono', solid: true, size: [0.8, 2, 0.3], y: 1, color: '#1d2b33',
    mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'robot-poster', support: 'rollup', frame: 'none', clue: false, reveal: 'always' } },
  'hanging-poster': { label: 'Affiche suspendue', solid: false, size: [0.9, 1, 0.02], y: 2.3, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'ACCUEIL', textStyle: { font: 'sans', bold: true, align: 'center', background: '#2f74d0' }, support: 'hanging', cable: 0.5, frame: 'none', clue: false, reveal: 'always' } },
  // Boards (lot AF-6, docs/77, answer 242): a whiteboard, a slate, a cork board written on, and a
  // canvas showing an image whole on its board; framed, in the posters' atlas and batch.
  'board-white': { label: 'Tableau blanc', solid: false, size: [1.2, 0.8, 0.02], y: 1.4, color: '#1f4e8c',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'Réunion jeudi 10 h\n- point sécurité\n- planning', textStyle: { font: 'hand', bold: false, align: 'left', size: 0.7 }, board: 'white', frame: 'metal', clue: false, reveal: 'always' } },
  'board-slate': { label: 'Ardoise', solid: false, size: [0.9, 0.6, 0.02], y: 1.4, color: '#f4f1e8',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'Menu du jour\nSoupe · Café', textStyle: { font: 'hand', bold: false, align: 'center', size: 0.8 }, board: 'slate', frame: 'wood', clue: false, reveal: 'always' } },
  'board-cork': { label: 'Tableau en liège', solid: false, size: [0.9, 0.6, 0.02], y: 1.4, color: '#c0392b',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'star', board: 'cork', frame: 'wood', clue: false, reveal: 'always' } },
  'board-picture': { label: 'Toile avec image', solid: false, size: [0.8, 0.6, 0.02], y: 1.4,
    mechanism: { type: 'decal', facing: '+z', content: 'texture', texture: 'img-poster-agir-cables', fit: 'fit', board: 'canvas', frame: 'wood', clue: false, reveal: 'always' } },
  // Signs from the symbol library (lot AF-7, docs/77): the symbol on a plate of its usual colour.
  'sign-exit': { label: 'Panneau Sortie', solid: false, size: [0.4, 0.2, 0.005], y: 1.8, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'exit', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1e8a4c' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-first-aid': { label: 'Panneau Premiers secours', solid: false, size: [0.25, 0.25, 0.005], y: 1.8, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'first-aid', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1e8a4c' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-info': { label: 'Panneau Information', solid: false, size: [0.25, 0.25, 0.005], y: 1.8, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'info', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1f5fae' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-wc': { label: 'Panneau Toilettes', solid: false, size: [0.25, 0.25, 0.005], y: 1.8, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'wc', textStyle: { font: 'sans', bold: true, align: 'center', background: '#1f5fae' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-fire': { label: 'Panneau Incendie', solid: false, size: [0.25, 0.25, 0.005], y: 1.8, color: '#ffffff',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'fire', textStyle: { font: 'sans', bold: true, align: 'center', background: '#c62828' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-warning': { label: 'Panneau Danger', solid: false, size: [0.3, 0.27, 0.005], y: 1.8, color: '#1d1d1d',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'warning', textStyle: { font: 'sans', bold: true, align: 'center', background: '#f2c230' }, frame: 'none', clue: false, reveal: 'always' } },
  'sign-forbidden': { label: 'Panneau Interdit', solid: false, size: [0.25, 0.25, 0.005], y: 1.8, color: '#c62828',
    mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'forbidden', textStyle: { font: 'sans', bold: true, align: 'center', background: '#f4f6f6' }, frame: 'none', clue: false, reveal: 'always' } },
  // A screen that shows text (lot CO-2, docs/67): mono green on a dark screen, as the « Écran » style.
  'screen-text': { label: 'Écran à texte', solid: false, size: [0.5, 0.32, 0.01], y: 1.2, color: '#a6ff3a',
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'SYSTÈME PRÊT\n> attente du badge_', textStyle: { font: 'mono', bold: false, align: 'left', size: 0.75, background: '#06140a' }, frame: 'metal', clue: false, reveal: 'always' } },
  laser: { label: 'Émetteur laser', solid: false, size: [0.18, 0.16, 0.3], y: 0.08, model: 'laser-emitter',
    mechanism: { type: 'projector', radians: 0, range: 6, controlled: false } },
  // Mechanisms and logic with sensible defaults: every engine contract is reachable from the palette.
  lever: { label: 'Levier', solid: false, size: [0.16, 0.36, 0.16], y: 0.2, mechanism: { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] } },
  crank: { label: 'Manivelle', solid: false, size: [0.26, 0.26, 0.14], y: 0.4, mechanism: { type: 'crank', axis: 'z', stops: 8 } },
  // MAINS-7: E held turns the valve, T the other way, three turns from end to end; both hands on the wheel of the other.
  'valve-turns': { label: 'Vanne ronde à plusieurs tours', solid: false, size: [0.3, 0.3, 0.1], y: 0.36, color: '#c0392b', model: 'handwheel', mechanism: { type: 'crank', axis: 'z', stops: 24, perTurn: 8, ends: true } },
  'two-hands': { label: 'Commande à deux mains', solid: false, size: [0.36, 0.36, 0.12], y: 0.36, color: '#e2b13c', model: 'handwheel', mechanism: { type: 'crank', axis: 'z', stops: 16, perTurn: 8, ends: true }, hold: { hands: 2 } },
  gear: { label: 'Engrenage', solid: false, size: [0.4, 0.4, 0.08], y: 0.5, mechanism: { type: 'gear', axis: 'z', ratio: 2, offset: 0 } },
  slider: { label: 'Coulisse', solid: true, size: [0.3, 0.34, 0.12], y: 0.3, mechanism: { type: 'slider', travel: [0, 0.6, 0], positions: { start: 0, step: 50 }, blocksLight: true } },
  'timed-button': { label: 'Bouton temporisé', solid: false, size: [0.16, 0.16, 0.08], y: 0.4, mechanism: { type: 'timed-button', seconds: 4 } },
  // Multi-step controls (v18, docs/35): they send a number.
  selector: { label: 'Sélecteur rotatif', solid: false, size: [0.3, 0.3, 0.08], y: 0.42, mechanism: { type: 'selector', axis: 'z', labels: ['Arrêt', 'Lent', 'Rapide'], face: {} } },
  'step-button': { label: 'Bouton à crans', solid: false, size: [0.14, 0.2, 0.07], y: 0.4, mechanism: { type: 'step-button', count: 3 } },
  keypad: { label: 'Clavier à chiffres', solid: false, size: [0.2, 0.3, 0.05], y: 0.42, mechanism: { type: 'keypad', digits: 3 } },
  counter: { label: 'Compteur', solid: false, size: [0.14, 0.2, 0.07], y: 0.4, mechanism: { type: 'counter', presses: 3 } },
  'push-block': { label: 'Bloc poussable', solid: true, size: [0.5, 0.5, 0.5], y: 0.25, model: 'cargo-crate', mechanism: { type: 'push-block', weight: 10 } },
  plate: { label: 'Plaque au sol', solid: false, size: [0.6, 0.03, 0.6], y: 0.015, mechanism: { type: 'plate' } },
  'weight-plate': { label: 'Plaque de poids', solid: false, size: [0.6, 0.04, 0.6], y: 0.02, mechanism: { type: 'weight-plate', threshold: 10 } },
  // FIN-1 (greg, 2026-12-26): a point the game never draws; driving onto it ends the level.
  exit: { label: 'Fin du niveau', solid: false, size: LEVEL_END_SIZE, y: LEVEL_END_SIZE[1] / 2, color: '#4be08a', mechanism: { type: 'exit', locked: false, walk: true } },
  and: { label: 'Porte ET', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'and' } },
  or: { label: 'Porte OU', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'or' } },
  xor: { label: 'Porte OU exclusif', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'xor' } },
  not: { label: 'Inverseur', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'not' } },
  latch: { label: 'Mémoire', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'latch', initial: false } },
  'signal-timer': { label: 'Minuterie', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'signal-timer', seconds: 3, mode: 'hold' } },
  sequence: { label: 'Séquence', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'sequence', steps: ['a', 'b', 'c'] } },
  'tick-delay': { label: 'Délai d’un pas', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'tick-delay', initial: false } },
  // Numbers between objects (v16, docs/35): compare a step, add two, choose one, turn a yes/no into 0 or 1.
  compare: { label: 'Comparateur', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'compare', mode: 'equal', value: 1 } },
  sum: { label: 'Calcul', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'sum', operation: 'add' } },
  'number-select': { label: 'Sélecteur de nombre', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'number-select' } },
  'boolean-select': { label: 'Sélecteur de signal', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'boolean-select' } },
  'to-number': { label: 'Valeur', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'to-number', low: 0, high: 1 } },
  count: { label: 'Compteur de signaux', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'count', min: 0, max: 9, wrap: false } },
  'game-state': { label: 'État du jeu', solid: false, size: [0.15, 0.13, 0.15], y: 0.065, mechanism: { type: 'game-state', read: 'started' } },
  // Animation workshop (v25, docs/39): a functional belt, and what links a clip to the signal graph.
  conveyor: { label: 'Convoyeur fonctionnel', solid: true, size: [2, 0.4, 0.6], y: 0.2, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 2, on: true } },
  // Lot P-4: a belt laid on the floor, low enough to drive onto (6 cm, a stair step).
  'floor-belt': { label: 'Tapis roulant au sol', solid: true, size: [2, 0.06, 0.8], y: 0.03, mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 2, on: true } },
  mirror: { label: 'Miroir fixe', solid: false, size: [0.5, 0.5, 0.05], y: 0.5, mechanism: { type: 'mirror', axis: 'y' } },
  'mirror-concave': { label: 'Miroir concave', solid: false, size: [0.5, 0.5, 0.06], y: 0.5, mechanism: { type: 'mirror', axis: 'y', curvature: 1.6 } },
  'mirror-convex': { label: 'Miroir convexe', solid: false, size: [0.5, 0.5, 0.06], y: 0.5, mechanism: { type: 'mirror', axis: 'y', curvature: -1.6 } },
  'lens-convex': { label: 'Lentille convergente', solid: false, size: [0.3, 0.3, 0.05], y: 0.4, mechanism: { type: 'lens', axis: 'y', focal: 0.5, form: 'spherical', power: 'horizontal', transmission: 0.95 } },
  'lens-concave': { label: 'Lentille divergente', solid: false, size: [0.3, 0.3, 0.05], y: 0.4, mechanism: { type: 'lens', axis: 'y', focal: -0.5, form: 'spherical', power: 'horizontal', transmission: 0.95 } },
  'beam-splitter': { label: 'Séparateur de faisceau', solid: false, size: [0.3, 0.3, 0.03], y: 0.4, mechanism: { type: 'splitter', axis: 'y', reflect: 0.5 } },
  prism: { label: 'Prisme', solid: false, size: [0.2, 0.25, 0.2], y: 0.4, mechanism: { type: 'prism', axis: 'x', deviation: 0.35, dispersion: 0.1 } },
  'optical-carriage': { label: 'Chariot de rail (coulisse)', solid: false, size: [0.14, 0.08, 0.14], y: 0.84, mechanism: { type: 'slider', travel: [0.6, 0, 0], positions: { start: 0, step: 100 / 3 }, blocksLight: false } },
  'gimbal-mirror': { label: 'Miroir à cardan (deux axes)', solid: false, size: [0.22, 0.22, 0.03], y: 0.5, mechanism: { type: 'mirror', axis: 'y', gimbal: true } },
  'portable-lens': { label: 'Lentille à saisir', solid: false, grippable: true, size: [0.18, 0.18, 0.03], mechanism: { type: 'lens', axis: 'y', focal: 0.5, form: 'spherical', power: 'horizontal', transmission: 0.95 } },
  diaphragm: { label: 'Diaphragme', solid: false, size: [0.4, 0.4, 0.03], y: 0.4, mechanism: { type: 'aperture', axis: 'y', diameter: 0.25, shape: 'circle' } },
  'photo-matrix': { label: 'Matrice photosensible', solid: false, size: [0.6, 0.6, 0.04], y: 0.5, mechanism: { type: 'photo-matrix', facing: '+z', columns: 3, rows: 3, pattern: '010111010' } },
  'lens-cylinder': { label: 'Lentille cylindrique', solid: false, size: [0.3, 0.3, 0.05], y: 0.4, mechanism: { type: 'lens', axis: 'y', focal: 0.6, form: 'cylindrical', power: 'horizontal', transmission: 0.95 } },
  projector: { label: 'Émetteur de rayon (laser)', solid: false, size: [0.15, 0.18, 0.15], y: 0.4, mechanism: { type: 'projector', radians: 0, range: 5, controlled: false } },
  'photo-projector': { label: 'Projecteur à disquette', solid: true, size: [0.3, 0.24, 0.34], y: 0.34, mechanism: { type: 'photo-projector', radians: 0, throwRatio: 1.5, controlled: false } },
  receiver: { label: 'Détecteur optique', solid: false, size: [0.17, 0.21, 0.18], y: 0.4, mechanism: { type: 'receiver' } },
  // LIENS-36 (docs/140): the same detector as a target to shoot, on a wall at the height of the robot's eye.
  'laser-target': { label: 'Cible laser', solid: false, size: [0.24, 0.24, 0.06], y: 0.8, color: '#2fb8e6', model: 'aim-target', mechanism: { type: 'receiver', keep: true } },
  'optical-filter': { label: 'Filtre coloré', solid: false, size: [0.22, 0.22, 0.04], y: 0.4, mechanism: { type: 'optical-filter', spectrum: 'red', controlled: false } },
  'security-camera': { label: 'Caméra de surveillance', solid: false, size: [0.14, 0.12, 0.3], y: 1.6, model: 'security-camera',
    mechanism: { type: 'security-camera', range: 4, halfAngle: 0.35, yaw: 0, pitch: 0.5, sweep: 0.8, period: 8, track: true, cone: false } },
  speaker: { label: 'Haut-parleur (annonce)', solid: false, size: [0.2, 0.3, 0.14], y: 1.6, model: 'wall-speaker',
    mechanism: { type: 'speaker', message: 'Annonce : à écrire.', tones: '', seconds: 4 } },
  'facing-sensor': { label: 'Capteur d’orientation', solid: false, size: [0.24, 0.24, 0.06], y: 0.3, mechanism: { type: 'facing-sensor', range: 3, halfAngle: 0.3 } },
  terminal: { label: 'Terminal à questions', solid: false, size: [0.4, 0.38, 0.22], y: 0.19,
    mechanism: { type: 'terminal', prompt: 'Quel est le code ?', answers: ['42'], hint: 'Cherchez un document.' } },
  zone: { label: 'Zone de déclenchement', solid: false, size: [1, 1, 1], y: 0.5, mechanism: { type: 'zone' } },
  // Lot P-3: a hole into the dark, drawn black on the floor; R-01 landing in it has fallen.
  // Lot USINE-1 (docs/161): the two volumes of a production line.
  'part-merge': { label: 'Priorité de croisement', solid: false, size: [0.6, 0.5, 0.6], y: 0.75, mechanism: { type: 'part-merge', mode: 'alternate' } },
  'part-exit': { label: 'Enlèvement des pièces', solid: false, size: [0.8, 0.8, 0.8], y: 0.7, mechanism: { type: 'part-exit' } },
  pit: { label: 'Trou noir', solid: false, size: [1.2, 0.1, 1.2], y: 0.05, mechanism: { type: 'zone', pit: true } },
  // Lot P-3b: where R-01 goes on after a fall, once it went through it.
  // SLIME-1 (docs/147): it follows R-01; temper, sight and speed in its sheet.
  // The size of a basketball (greg 2026-12-22); « Place et taille » makes it bigger.
  slime: { label: 'Slime', shape: 'box', solid: true, size: [0.24, 0.24, 0.24], y: 0.12, color: '#ef1b17', slime: { temper: 'curious', jump: 'random' } },
  checkpoint: { label: 'Point de reprise', solid: false, size: [0.8, 0.5, 0.8], y: 0.25, mechanism: { type: 'zone', checkpoint: true } },
  // Lot ACT-2: a power cell R-01 carries in one hand (PR 371).
  module: { label: 'Module d’énergie', solid: false, size: [0.11, 0.15, 0.11], y: 0.075, mechanism: { type: 'item' } },
  'surfaced-block': { label: 'Bloc à matériau', solid: true, size: [0.6, 0.6, 0.6], y: 0.3,
    surface: { material: 'brick' } },
} as const;

export type PieceKind = keyof typeof pieces;
export const pieceKinds = Object.keys(pieces) as PieceKind[];

/** Raised decor sits at a fixed height instead of on the floor. */
const raised: Partial<Record<KitAssetId, number>> = {
  vent: 1.4, girder: 2.1, 'wall-ac': 2, 'hanging-cables': 2, 'truss-beam': 2.3, 'duct-straight': 2.2, 'duct-elbow': 2.2, 'hanging-neon': 2, 'ceiling-projector': 2.2, 'wall-projector': 1.9, 'grow-lamp': 2.1, 'dome-camera': 2.34,
  'chain-hoist': 1.8, cobweb: 2.1, 'part-chute': 2, 'mirror-ball': 2,
};
/** Flat floor covers: the robot drives over them. */
const flat: readonly KitAssetId[] = ['rug', 'floor-tape', 'manhole-cover', 'drain-grate', 'fallen-ceiling-tile', 'playing-cards',
  'floor-nightlight', 'instant-photo', 'sticky-note', 'floor-arrow', 'cable-protector',
  'cable-coil', 'circuit-card', 'multimeter', 'power-strip',
  'stethoscope', 'pill-bottles', 'petri-dishes', 'servo-motor', 'teach-pendant', 'floor-grating',
  'door-threshold', 'door-wedge', 'broken-glass', 'puddle', 'scattered-papers', 'weeds-tuft',
  'test-track', 'track-marks', 'researcher-notebook', 'spare-track', 'eye-tray', 'meal-tray', 'entrance-mat'];

function freeId(room: Pick<Room, 'entities'>, prefix: string) {
  let serial = 1;
  while (room.entities.some(entity => entity.id === `${prefix}-${serial}`)) serial++;
  return `${prefix}-${serial}`;
}

/**
 * A new entity for a palette entry (`kind` or `kit:<asset>`), centred at (x, z) on the floor or
 * at its usual height. The caller validates the room it is added to.
 */
/** Card of the platform for a person (lot PF-1, greg answer 724): 3 × 2 m at 0,9 m, on legs, railing at 1 m. */
export const HUMAN_PLATFORM = 'form:platform:human';
export const HUMAN_PLATFORM_PARAMS = { scale: 1, w: 3, d: 2, h: 0.9, mount: 2, edge: 1, style: 4 } as const;

function humanPlatform(entity: Entity, room: Pick<Room, 'entities'>): Entity {
  let made = entity;
  for (const [key, value] of Object.entries(HUMAN_PLATFORM_PARAMS)) made = withFormChange(made, { param: [key, value] });
  return { ...made, id: freeId(room, 'plateforme-humaine'), label: 'Plateforme humaine' };
}

export function createPiece(room: Pick<Room, 'entities' | 'robotScale'>, choice: string, x = 0.6, z = -0.6): Entity {
  if (choice.startsWith('model:')) {
    // An imported model (« Mes modèles », docs/37), known once the Studio has listed it.
    const model = knownModel(choice.slice(6));
    if (!model) throw new Error('Modèle importé inconnu : importez-le d’abord (Catalogue, « Textures et modèles importés… »).');
    return createModelPiece(room, choice.slice(6), model.manifest, x, z);
  }
  // A poster of the game's library (greg 2026-12-10: some sixty already in the repository), as
  // `poster:<name>:<width>x<height>` so that it keeps the picture's shape, 60 cm wide.
  const poster = /^poster:([a-z0-9-]+):(\d+)x(\d+)$/.exec(choice);
  if (poster) {
    const height = Math.round(0.6 * Number(poster[3]) / Math.max(1, Number(poster[2])) * 100) / 100;
    return {
      id: freeId(room, 'affiche'), label: 'Affiche', position: [x, 1.45, z], size: [0.6, height, 0.01], color: '#ffffff', solid: false,
      mechanism: { type: 'decal', facing: '+z', content: 'texture', texture: `img-poster-${poster[1]}`, frame: 'none', clue: false, reveal: 'always' },
    } as Entity;
  }
  // Lot AMBIANCES-1 (note 25): a sound point of the room's ambience, nothing to see, a continuous
  // sound heard within its reach (SO-U6), set in the atelier Sons like the ones placed there.
  const ambience = /^ambience:([a-z]+)$/.exec(choice);
  if (ambience && (SOUND_LOOPS as readonly string[]).includes(ambience[1]!)) {
    const kind = ambience[1] as SoundLoopKind;
    return {
      id: freeId(room, `ambiance-${kind}`), label: `Ambiance : ${AMBIENCE_LABELS[kind]}`, position: [x, 1.2, z], size: [0.2, 0.2, 0.2], color: '#556677',
      solid: false, backstage: true, soundPurpose: 'ambience', soundDecor: true, soundReach: AMBIENCE_REACH, soundLoop: { kind, gain: 0.6 },
      mechanism: { type: 'speaker', message: AMBIENCE_LABELS[kind], tones: '', seconds: 2 },
    } as Entity;
  }
  // A screen of the kit where ZIA shows her face (lot Z-2, docs/72).
  if (choice.startsWith('zia:')) return { ...createPiece(room, `kit:${choice.slice(4)}`, x, z), zia: { tint: 'green', gaze: true, react: true } } as Entity;
  // Lot PROJ-1 (docs/135): a projector that throws a picture as soon as it is posed.
  if (choice.startsWith('projector:')) {
    const model = choice.slice(10);
    if (!isProjector(model)) throw new Error(`Élément inconnu : ${choice}`);
    const piece = createPiece(room, `kit:${model}`, x, z);
    return { ...piece, screen: { show: 'image', images: ['landscape'] }, projection: defaultProjection(model) } as Entity;
  }
  // Lot Z-13: a flat screen set as the score board (dark until R-01 comes near).
  if (choice.startsWith('scores:')) {
    const piece = createPiece(room, `kit:${choice.slice(7)}`, x, z);
    return { ...piece, id: freeId(room, 'tableau-scores'), label: 'Tableau des scores', screen: { show: 'scores' } } as Entity;
  }
  // A parametric form (lot FP-1): its parameters stay editable in the inspector.
  // Lot PF-1 (docs/92): a platform for a person (a mezzanine on legs, railing at 1 m), its own card.
  if (choice === HUMAN_PLATFORM) return humanPlatform(createFormPiece(room, 'platform', x, z), room);
  if (choice.startsWith('form:')) return createFormPiece(room, choice.slice(5), x, z);
  if (choice.startsWith('kit:')) {
    const asset = choice.slice(4) as KitAssetId;
    const info = kitAssets[asset];
    if (!info) throw new Error(`Élément inconnu : ${choice}`);
    // Doors, controls and speakers work as soon as they are added (docs/engine/31); the inspector
    // then tunes the mechanism and may swap the model for another one that fits it.
    const mechanism = functionalDefault(asset);
    // A socket waits for an object of its kind (lot ACT-1): a free one of the room, or the one posed with it.
    if (mechanism?.type === 'socket') mechanism.item = socketItemFor(room, asset);
    const machine = mechanism?.type.startsWith('part-');
    if (mechanism && !machine) {
      return {
        id: freeId(room, asset), label: info.label, position: [x, raised[asset] ?? info.size[1] / 2, z], size: [...info.size],
        // A lamp's colour is its light's (lot LAMPES-1); the UV lamp keeps its violet.
        color: mechanism.type === 'light' && asset !== 'uv-lamp' ? kitLightColor(asset) : kitColors[asset] ?? '#7d8f99', solid: mechanism.type === 'door', model: asset, mechanism,
      } as Entity;
    }
    // Raised decor (vents, girders) and flat floor covers (rugs) never block the robot.
    const solid = raised[asset] === undefined && !flat.includes(asset);
    const colliders = solid ? kitCollidersFor(asset, info.size) : undefined;
    return {
      id: freeId(room, asset), label: info.label, position: [x, raised[asset] ?? info.size[1] / 2, z], size: [...info.size],
      color: kitColors[asset] ?? '#7d8f99', solid, model: asset, ...(asset === COMPANION_MODEL ? { companion: { ...NEW_COMPANION } } : {}), ...(colliders ? { colliders } : {}), ...(machine ? { mechanism, ...usualFittings({ model: asset, mechanism }) } : {}),
      // Its physical material comes with it (v60): a metal platform, a wooden crate.
      ...(solid && kitPhysics[asset] ? { physics: { material: kitPhysics[asset] } } : {}),
    } as Entity;
  }
  if (!Object.hasOwn(pieces, choice)) throw new Error(`Élément inconnu : ${choice}`);
  const kind = choice as PieceKind;
  const chosen = pieces[kind] as (typeof pieces)[PieceKind] & { size?: readonly number[]; y?: number };
  // A capsule is made for R-01 at its size in the level.
  const fit = kind === 'capsule' || kind === 'capsule-station' ? room.robotScale ?? 1 : 1;
  const size = chosen.size ? chosen.size.map(value => value * fit) : kind === 'portable-mirror' ? [0.18, 0.22, 0.035]
    : kind === 'portable' ? [0.08, 0.08, 0.08]
      : kind === 'door' ? [0.65, 0.8, 0.15] : [0.22, 0.22, 0.22];
  const y = chosen.y !== undefined ? chosen.y * fit : (kind === 'portable' || kind === 'portable-mirror' ? size[1]! / 2 : 0.4);
  const { size: _size, y: _y, ...definition } = chosen;
  void _size;
  void _y;
  return structuredClone({
    ...definition, id: freeId(room, kind), position: [x, y, z],
    // A piece may carry its colour (the text colour of a poster, lot CO-1).
    size, color: 'color' in definition ? definition.color : kind === 'portable-mirror' ? '#75aea9' : kind === 'floppy' ? '#3a6fd8' : kind === 'photo-floppy' ? '#d83a3a' : kind === 'ai-console' ? '#9aa63a' : '#d8a45f',
  }) as unknown as Entity;
}

/**
 * The object each socket of the kit waits for (lot ACT-1, greg 2026-12-21): the card for the card
 * reader, the fuse for the fuse box, the key for the lock, the power cell for the other sockets.
 */
const SOCKET_ITEMS: Partial<Record<KitAssetId, KitAssetId>> = {
  'card-reader': 'access-card', 'badge-reader': 'access-card', 'fuse-box': 'fuse', keyhole: 'key',
};
const socketItemModel = (socket: KitAssetId): KitAssetId => SOCKET_ITEMS[socket] ?? 'power-cell';

/**
 * The id of the object a new socket of model `socket` waits for: an object of the right model the
 * room holds and no socket waits for yet, or else the id the object posed with it will take.
 */
export function socketItemFor(room: Pick<Room, 'entities'>, socket: KitAssetId): string {
  const wanted = socketItemModel(socket);
  const taken = new Set(room.entities.flatMap(entity => entity.mechanism?.type === 'socket' ? [entity.mechanism.item] : []));
  const free = room.entities.find(entity => entity.mechanism?.type === 'item' && !entity.mechanism.disk && !taken.has(entity.id) && kitAssetFor(entity) === wanted);
  return free?.id ?? freeId(room, wanted);
}

/**
 * The object to pose with a socket whose object is not in the room yet (lot ACT-1: « le socle ne
 * fonctionne pas » : a socket alone was refused), at (x, z); undefined when it is already there.
 */
export function socketCompanion(room: Pick<Room, 'entities'>, socket: Entity, x: number, z: number): Entity | undefined {
  if (socket.mechanism?.type !== 'socket') return undefined;
  const item = socket.mechanism.item;
  if (room.entities.some(entity => entity.id === item)) return undefined;
  const piece = createPiece(room, `kit:${socketItemModel(kitAssetFor(socket))}`, x, z);
  return { ...piece, id: item };
}

/** Whether a kit decor asset is a flat floor cover R-01 drives over (catalogue filter). */
export const isFlatDecor = (asset: KitAssetId) => flat.includes(asset);

/**
 * What a kit object is in play, as the catalogue adds it (ASSETS-1, docs/116): solid or not (flat
 * covers and raised decor are not), its collision boxes (`kitCollidersFor`) and the model role its
 * first mechanism matches. Meshs › En jeu starts from it when a kit object is opened alone, so a
 * table published from Meshs keeps room for R-01 under it.
 */
export function kitGameSetup(asset: KitAssetId): { solid: boolean; role: ModelRole; size: readonly number[]; colliders?: { min: number[]; max: number[] }[] } {
  const info = kitAssets[asset];
  const mechanism = functionalDefault(asset);
  const solid = mechanism && !mechanism.type.startsWith('part-') ? mechanism.type === 'door' : raised[asset] === undefined && !flat.includes(asset);
  const role = (info.mechanisms as readonly string[]).find(type => type !== 'decor' && (modelRoles as readonly string[]).includes(type)) as ModelRole | undefined;
  const colliders = solid && mechanism?.type !== 'door' ? kitCollidersFor(asset, info.size) : undefined;
  return { solid, role: role ?? 'decor', size: info.size, ...(colliders ? { colliders } : {}) };
}

/** Palette entries for a select: built-in pieces, then low-poly decor (`kit:<asset>`). */
export function pieceOptions(): [value: string, label: string][] {
  const options: [string, string][] = pieceKinds.map(kind => [kind, pieces[kind].label]);
  for (const [asset, info] of Object.entries(kitAssets)) {
    // A model that works as soon as it is added is offered too (key, lock, handwheel: docs/182).
    if (asset !== 'block' && (('decor' in info && info.decor) || functionalDefault(asset as KitAssetId))) options.push([`kit:${asset}`, `Décor · ${info.label}`]);
  }
  return options;
}

/** Where a palette entry is placed by drag and drop (see runtime/placement). */
export function pieceMount(choice: string): 'floor' | 'wall' | 'ceiling' | 'any' {
  if (choice.startsWith('ambience:')) return 'any';
  if (choice === 'ceiling-light') return 'ceiling';
  if (['switch', 'lamp', 'decal', 'text-plain', 'spot-light', 'light-sensor', 'document', 'photo', 'lever', 'crank', 'valve-turns', 'two-hands', 'gear', 'timed-button', 'counter', 'selector', 'step-button', 'keypad',
    'receiver', 'laser-target', 'facing-sensor', 'security-camera', 'speaker', 'kit:photo-sensor', 'and', 'or', 'xor', 'not', 'latch', 'signal-timer', 'sequence', 'compare', 'sum', 'number-select', 'to-number', 'count', 'game-state'].includes(choice)) return 'any';
  if (['poster', 'painting', 'plan', 'poster-banner', 'poster-boxed', 'poster-alert', 'poster-info'].includes(choice) || choice.startsWith('poster:')) return 'wall';
  // OUTILS-CTRL: these texts could only lie on the floor, never on a wall.
  if (['sheet-a4', 'poster-title', 'poster-notice', 'poster-sign', 'post-it', 'screen-text', 'kit:pa-horn', 'kit:handwheel', 'kit:din-breaker', 'kit:panel-lamp', 'kit:count-display'].includes(choice)) return 'any';
  if (choice.startsWith('board-') || choice.startsWith('sign-')) return 'wall';
  if (choice === 'plate-wall' || choice === 'plate-door') return 'wall';
  if (choice === 'desk-tent' || choice === 'desk-tilted' || choice === 'stand-a4' || choice === 'rollup') return 'floor';
  if (choice === 'hanging-poster') return 'ceiling';
  if (choice.startsWith('zia:')) return pieceMount(`kit:${choice.slice(4)}`);
  if (choice.startsWith('projector:')) return pieceMount(`kit:${choice.slice(10)}`);
  if (choice.startsWith('scores:')) return pieceMount(`kit:${choice.slice(7)}`);
  if (['kit:vent', 'kit:keypad', 'kit:sign', 'kit:fan', 'kit:ladder', 'kit:valve', 'kit:whiteboard', 'kit:clock', 'kit:corkboard',
    'kit:time-clock', 'kit:timecard-rack', 'kit:key-cabinet', 'kit:pressure-gauge', 'kit:wall-ac', 'kit:emergency-stop',
    'kit:breaker-panel', 'kit:electric-meter', 'kit:junction-box', 'kit:extractor-fan', 'kit:tool-pegboard',
    'kit:exit-sign', 'kit:wall-calendar', 'kit:planning-board', 'kit:dartboard',
    'kit:evacuation-plan', 'kit:room-plate', 'kit:investigation-board', 'kit:drying-line', 'kit:safelight', 'kit:wall-hatch',
    'kit:patch-panel', 'kit:industrial-socket', 'kit:wall-outlet', 'kit:disconnect-switch', 'kit:danger-sign', 'kit:boiler',
    'kit:first-aid-cabinet', 'kit:eye-chart', 'kit:defibrillator', 'kit:xray-viewer',
    'kit:periodic-table', 'kit:lab-coat', 'kit:queue-display', 'kit:pneumatic-station',
    'kit:urinal', 'kit:hand-dryer', 'kit:towel-dispenser', 'kit:soap-dispenser', 'kit:restroom-sign', 'kit:dry-riser',
    'kit:industrial-window', 'kit:airlock-panel', 'kit:badge-reader', 'kit:intercom', 'kit:pass-through-hatch',
    'kit:cobweb', 'kit:menu-board', 'kit:pan-rack', 'kit:range-hood',
    'kit:video-conference-screen', 'kit:projection-screen', 'kit:wall-projector', 'kit:room-booking-panel', 'kit:screen-plane', 'kit:logo-wall', 'kit:staff-mailboxes',
    'kit:climate-controller', 'kit:garden-tools-rack', 'kit:greenhouse-fan', 'kit:irrigation-manifold', 'kit:laundry-chute',
    'kit:mimic-board', 'kit:patrol-clipboard', 'kit:cctv-camera', 'kit:ball-camera', 'kit:hotline-phone', 'kit:fire-alarm-panel', 'kit:strobe-siren',
    'kit:solar-inverter', 'kit:downpipe',
    'kit:mechanical-counter', 'kit:uv-lamp', 'kit:wall-switch', 'kit:wall-button', 'kit:digicode',
    'kit:button-square', 'kit:button-triangle', 'kit:button-round', 'kit:toggle-switch', 'kit:flat-switch', 'kit:screw-socket',
    'kit:vent-cover', 'kit:lamp-wall',
    // Lot ACT-1/ACT-2: the wall actuators of the « Actionneurs » tool.
    'kit:switch-box', 'kit:timer-button', 'kit:step-button-panel', 'kit:wall-lever', 'kit:wall-crank', 'kit:selector-knob', 'kit:aim-target',
    'kit:card-reader', 'kit:fuse-box', 'kit:keyhole', 'kit:counter-button', 'kit:pull-handle', 'kit:thumbwheel',
    'kit:eye-board', 'kit:race-clock'].includes(choice)) return 'wall';
  if (['kit:mirror-ball', 'kit:cable-tray', 'kit:girder', 'kit:hanging-cables', 'kit:truss-beam', 'kit:duct-straight', 'kit:duct-elbow', 'kit:hanging-neon', 'kit:ceiling-projector', 'kit:grow-lamp', 'kit:dome-camera', 'kit:ptz-dome', 'kit:ceiling-speaker',
    'kit:chain-hoist', 'kit:led-panel', 'kit:downlight', 'kit:cage-lamp', 'kit:neon-tube', 'kit:twin-tube', 'kit:lamp-strip', 'kit:lamp-bulb',
    'kit:pendant-cone', 'kit:pendant-globe', 'kit:pendant-dish', 'kit:pendant-batten'].includes(choice)) return 'ceiling';
  return 'floor';
}

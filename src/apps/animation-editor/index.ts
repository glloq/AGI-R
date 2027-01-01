import type { LogicOpen } from '../../content/level-logic';
import type { ZPetGesture } from '../../content/z-pet';
import type { AnimationCue } from '../../content/animation/cues';
import { modelOf, stepPictures, type Model } from './step-pictures';
import { gestureBar, stepsBar } from './steps';
import { stepsRefusal, stepTarget } from './step-edit';
import { mountStepsPane, type StepsPanel } from './steps-pane';
import { roomObstacles, type SolidLike } from '../../content/animation/robot-route-check';
import { robotStartOf } from '../../content/animation/robot-start';
import { MAX_SAMPLES, recordInto, type DriveSample, type HandSample } from '../../content/animation/robot-recording';
import { levelPaletteFields } from '../palette-fields';
import { robotBody } from './robot-body';
import { audioProfileOf } from '../../content/audio-profiles';
import { designProfileOf } from '../../content/resources/profile';
import { soundEnabled } from '../layout';
import { SoundPlayer } from '../../audio/sound-player';
import './animation-editor.css';
import type { RobotModeId } from '../../content/robot-modes';
import { gestureDuration, type RobotGesture } from '../../content/animation/gesture';
import { updateGesture } from '../../content/animation/gesture-edit';
import type { MoodId } from '../../runtime/robot-mood';
import { animationAdvice } from '../../content/animation/advice';
import { behaviour as findBehaviour, behaviours } from '../../content/animation/behaviours';
import {
  addCamera, addClip, addItem, addTrack, copyItems, deleteItems, duplicateItems, findClip, findTrack, freshId, itemAt, keyModelParts, keyPose, layParts, setKey, moveItems, neighbourTime, newClip, partTrack, pasteItems,
  poseTrack, reverseItems, timedItems, trackId, trackTitle, updateClip, updateTrack, type ItemClipboard, type ItemSelection,
} from '../../content/animation/edit';
import { properties, propertyIds, type AnimationValue, type PropertyId } from '../../content/animation/properties';
import { ANIMATION_LIMITS, type AnimationClip, type AnimationEvent, type Animations, type AnimationTrack, type CameraView, type RobotAction, type TrackOf } from '../../content/animation/schema';
import { newClipFor, type ClipUsage } from '../../content/animation/usage';
import type { Entity, Room } from '../../content/room';
import { puppetOf } from '../../content/puppets';
import { puppetGestureKeys } from '../puppet-keys';
import { gestureClip } from '../../content/clerk-moments';
import { entityMotions, gestureKeysFor } from '../../content/clerk-copy';
import type { ModelManifest } from '../../content/model-manifest';
import { TICK_SECONDS } from '../../core/clock';
import { trackValueAt } from '../../runtime/animation/compile';
import { mountCameraTool } from './camera-tool';
import { keyCamera, shotAt, viewAt } from '../../content/animation/camera-edit';
import { unseenVolume } from '../../content/unseen-volumes';
import { frontYaw } from '../../runtime/facing';
import { EDITOR_LIMITS } from '../../runtime/orbit-camera';
import type { CameraPose } from '../../runtime/animation/engine';
import type { EditLight } from '../../rendering/view';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import type { PoseHooks } from '../sandbox-editor';
import { cameraPreset } from '../editor-camera-bar';
import { spoken, tidy } from './fields';
import { boundsOf, clipBounds, frame, previewViewLabels, previewViews, type PreviewView } from './framing';
import { buildGuides, type RouteDraft } from './guides';
import { mountInspector } from './inspector';
import { mountLibrary } from './library';
import { mountDiagnostics } from './diagnostics';
import { mountBehaviours, mountLogic } from './panes';
import { LiveRun } from './live-run';
import { LiveSounds } from './live-sounds';
import { AnimationPreview, type PreviewMode } from './preview';
import { mountCycles } from './cycle-pane';
import { motionCycles } from '../../content/motion-cycle';
import { mountRobot } from './robot-pane';
import { ROW, RULER, Timeline, type TimelineRow } from './timeline';
import type { Aid, Editor, Session, Workbench } from './workbench';
import { trackConflicts } from './conflicts';
import { mountBudget } from './budget';
import { itemText } from './item-text';
import { movesCharacter } from '../../content/characters';
import { robotObject, robotObjectId } from '../robot-object';
import { mountViewPlace, type ViewPlace } from './view-place';

/** The character « Personnages » animates (undefined: R-01). */
export interface AnimationVisit { readonly subject: string | undefined }

/** What the Lab gives the animation mode: its editor, its running session and a way to replay the room. */
export interface AnimationEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
  /** Plays the room again from its start (test tools), or with R-01 at `start` (heading in radians). */
  restart(start?: { readonly x: number; readonly z: number; readonly heading: number }): void;
  /** How the edit view is lit (the same setting as « Réglages niveau » › « Ambiance »). */
  readonly editLight: { get(): EditLight; set(mode: EditLight): void };
  /** Leaves for the atelier « Orchestrer », with this entity selected there (the controller of an animation). */
  automate(select?: string): void;
  /** Goes to the very line of another atelier: a reaction, a character, an object. */
  openLogic(target: LogicOpen): void;
  /** The manifest of an imported model, once loaded: the parts and clips « Pièce articulée » can drive. */
  modelManifest?(id: string): ModelManifest | undefined;
}

const tabs = [['behaviours', 'Comportements', 'Mode simple : des comportements prêts à l’emploi pour les objets sélectionnés.'], ['cycle', 'Cycles', 'Ce que le moteur anime seul : bras, machines, arrivées de pièces, véhicules et plateformes sur leur trajet, étape par étape.'],
  ['timeline', 'Timeline', 'Mode avancé : pistes, clés, événements et séquences.'],
  ['robot', 'Robot', 'Ce que fait R-01 dans l’animation ouverte : ses actions, dans l’ordre, avec leurs réglages.'],
  ['logic', 'Logique', 'Ce qui déclenche l’animation et ce qu’elle envoie aux autres objets : ses règles en phrases, comme dans « Orchestrer », et ses blocs.'], ['diagnostic', 'Diagnostic', 'État des animations, conflits, signaux forcés et journal.']] as const;
/** `steps`: the pane by steps (docs/248), in place of the bars and of the others. */
type Tab = typeof tabs[number][0] | 'steps';
const SNAPS = [['0', 'Libre'], [String(TICK_SECONDS), '1 tick (1/30 s)'], ['0.05', '0,05 s'], ['0.1', '0,1 s'], ['0.25', '0,25 s'], ['0.5', '0,5 s'], ['1', '1 s']] as const;
const SPEEDS = ['0.1', '0.25', '0.5', '1', '2', '4'] as const;

/** `share`: part of the height below the Studio's top bar that the dock takes when the view is over it; `place`: where the view stands. */
interface Prefs { share: number; place: ViewPlace; wide: boolean; tab: Tab; snap: number; mode: PreviewMode; view: PreviewView; aids: Record<Aid, boolean>; /** « Voir tourner » is heard. */ sounds: boolean; /** The author works in the detailed timeline: the mode opens on it, not on the steps. */ detail: boolean }
// v2: the dock's height became a share of the window (v1 stored pixels, for a view that came first).
const PREFS_KEY = 'agi-r.animation-editor.v2';
/** Narrower than this, the dock takes the width under the settings whatever the choice (q. 580). */
const WIDE_BELOW = 1280;
const SHARE = { min: 0.3, max: 0.78, initial: 0.6 } as const;
/** The view never gets less than this, the dock never less than that (pixels). */
const VIEW_MIN = 200;
const DOCK_MIN = 180;
/** Up to this width the Studio stacks its panels in one column (style.css). */
const ONE_COLUMN = 900;
const defaults = (): Prefs => ({ share: SHARE.initial, place: 'side', wide: false, tab: 'timeline', snap: 0.05, mode: 'isolated', view: 'selection', aids: { paths: true, pivots: true, ghosts: false, cameras: true }, sounds: true, detail: false });
function loadPrefs(): Prefs {
  const base = defaults();
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    return {
      share: typeof stored.share === 'number' ? Math.max(SHARE.min, Math.min(SHARE.max, stored.share)) : base.share, place: stored.place === 'centre' ? 'centre' : 'side', wide: stored.wide === true,
      tab: tabs.some(([id]) => id === stored.tab) ? stored.tab! : base.tab, snap: typeof stored.snap === 'number' ? stored.snap : base.snap,
      mode: stored.mode === 'synchronised' ? 'synchronised' : 'isolated',
      // Looking through a camera is a moment, not a habit: the mode never opens on it.
      // Layouts saved before the view went to the inspector follow the chosen object, like a first visit.
      view: stored.view === 'top' || stored.view === 'free' || stored.view === 'robot' || (stored.view === 'subject' && stored.place) ? stored.view : base.view,
      aids: { ...base.aids, ...(typeof stored.aids === 'object' ? stored.aids : {}) }, sounds: stored.sounds !== false, detail: stored.detail === true,
    };
  } catch {
    return base;
  }
}

const markup = `
  <div class="anim-resize" data-anim-resize role="separator" aria-orientation="horizontal" aria-label="Hauteur du panneau d’animation" tabindex="0" title="Glisser pour changer la hauteur du panneau ; double-clic : l’ajuster à son contenu"></div>
  <div class="anim-under" data-anim-under hidden></div>
  <header class="anim-bar">
    <select data-anim-clip aria-label="Animation ouverte" title="Animation ouverte"></select>
    <button type="button" class="has-icon" data-anim-new aria-label="Nouvelle animation" title="Nouvelle animation">${icon('plus')}</button>
    <button type="button" class="has-icon" data-anim-clip-edit aria-label="Réglages de l’animation" title="Réglages de l’animation ouverte (nom, durée, lecture…), dans la colonne de droite">${icon('sliders')}</button>
    <span class="anim-transport" role="group" aria-label="Lecture">
      <button type="button" class="has-icon" data-anim-go="start" aria-label="Début" title="Aller au début (Début)">${icon('toStart')}</button>
      <button type="button" class="has-icon" data-anim-go="prev" aria-label="Clé précédente" title="Clé, événement ou repère précédent">${icon('prevKey')}</button>
      <button type="button" class="has-icon" data-anim-go="back" aria-label="Tick précédent" title="Un tick en arrière (1/30 s)">${icon('stepBack')}</button>
      <button type="button" class="has-icon primary" data-anim-go="play" aria-label="Lire" title="Lire ou mettre en pause (Espace)">${icon('play')}</button>
      <button type="button" class="has-icon" data-anim-go="stop" aria-label="Arrêter" title="Arrêter : tout revient à l’état du niveau">${icon('stop')}</button>
      <button type="button" class="has-icon" data-anim-go="forward" aria-label="Tick suivant" title="Un tick de simulation en avant (1/30 s)">${icon('stepForward')}</button>
      <button type="button" class="has-icon" data-anim-go="next" aria-label="Clé suivante" title="Clé, événement ou repère suivant">${icon('nextKey')}</button>
      <button type="button" class="has-icon" data-anim-go="end" aria-label="Fin" title="Aller à la fin (Fin)">${icon('toEnd')}</button>
      <button type="button" class="has-icon" data-anim-loop aria-pressed="false" aria-label="Boucle" title="Lecture en boucle (réglage de l’animation)">${icon('loop')}</button>
    </span>
    <label class="anim-time" title="Tête de lecture, en secondes de l’animation"><input type="number" data-anim-time min="0" step="0.05" value="0" aria-label="Tête de lecture (s)"><span data-anim-duration>/ 0 s</span></label>
    <label class="anim-speed" title="Vitesse de l’aperçu (la vitesse de l’animation en jeu se règle dans l’inspecteur)"><select data-anim-speed aria-label="Vitesse de l’aperçu">${SPEEDS.map(value => `<option value="${value}"${value === '1' ? ' selected' : ''}>× ${value.replace('.', ',')}</option>`).join('')}</select></label>
    <span class="anim-gap"></span>
    <button type="button" class="has-icon" data-anim-wide aria-pressed="false" aria-label="Élargir le panneau" title="Élargir : la timeline passe aussi sous les réglages (les réglages raccourcissent). Sinon, trois colonnes : liste, travail, réglages sur toute la hauteur">${icon('panelRight')}</button>
    <button type="button" class="has-icon" data-anim-place aria-pressed="false">${icon('mesh')}<span>Vue 3D</span></button>
    <button type="button" class="has-icon" data-anim-collapse hidden aria-pressed="false" aria-label="Replier le panneau" title="Replier ou déplier les outils de test">${icon('down')}</button>
  </header>
  <div class="anim-bar anim-bar-pose">
    <button type="button" data-anim-to-steps title="Retour aux étapes : les poses en images, sans les pistes">‹ Étapes</button>
    <span class="anim-tabs" role="tablist" aria-label="Volets du panneau d’animation">${tabs.map(([id, label, title]) => `<button type="button" role="tab" data-anim-tab="${id}" aria-selected="false" title="${title}">${label}</button>`).join('')}</span>
    <span class="anim-gap"></span>
    <span class="anim-record" role="group" aria-label="Capture de pose">
      <label class="anim-check" title="Clé automatique : chaque manipulation dans la vue pose aussitôt sa clé. Désactivée par défaut : la pose attend « Poser une clé »."><input type="checkbox" data-anim-autokey><span>Auto</span></label>
      <button type="button" class="has-icon" data-anim-key title="Pose une clé à la tête de lecture : ce que vous venez de déplacer, tourner ou redimensionner dans la vue (Entrée) ; sans changement, la pose actuelle de l’objet choisi">${icon('key')}<span>Poser une clé</span></button>
      <button type="button" class="has-icon" data-anim-cancel-pose aria-label="Annuler la pose" title="Abandonne la pose en attente (Échap)" hidden>${icon('close')}</button>
    </span>
    <button type="button" class="has-icon" data-anim-preview-mode aria-pressed="false" aria-label="Aperçu synchronisé" title="Aperçu synchronisé : les animations qui démarrent avec le niveau jouent avec l’animation ouverte. Relâché : elle joue seule.">${icon('chain')}</button>
  </div>
  <div class="anim-body" data-anim-body>
    <div class="anim-pane" data-anim-pane="steps" hidden></div>
    <div class="anim-pane" data-anim-pane="behaviours" role="tabpanel" hidden></div>
    <div class="anim-pane" data-anim-pane="cycle" role="tabpanel" hidden></div>
    <div class="anim-pane" data-anim-pane="timeline" role="tabpanel" hidden>
      <div class="anim-tools">
        <select data-anim-add aria-label="Ajouter une piste" title="Ajouter une piste à l’animation ouverte"></select>
        <button type="button" class="has-icon" data-anim-do="copy" aria-label="Copier" title="Copier les éléments choisis (Ctrl+C)">${icon('copy')}</button>
        <button type="button" class="has-icon" data-anim-do="paste" aria-label="Coller" title="Coller à la tête de lecture, sur les mêmes pistes (Ctrl+V)">${icon('paste')}</button>
        <button type="button" data-anim-do="duplicate" title="Dupliquer les éléments choisis à la tête de lecture (Ctrl+D)">Dupliquer</button>
        <button type="button" data-anim-do="reverse" title="Inverser les éléments choisis dans leur intervalle">Inverser</button>
        <button type="button" class="has-icon" data-anim-do="delete" aria-label="Supprimer" title="Supprimer les éléments choisis (Suppr)">${icon('trash')}</button>
        <span class="anim-gap"></span>
        <label title="Pas d’aimantation des clés et de la tête de lecture"><span class="anim-label">Aimant </span><select data-anim-snap aria-label="Aimantation">${SNAPS.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
        <button type="button" class="has-icon" data-anim-do="zoom-out" aria-label="Dézoomer" title="Dézoomer (Ctrl+molette)">${icon('zoomOut')}</button>
        <button type="button" class="has-icon" data-anim-do="zoom-in" aria-label="Zoomer" title="Zoomer (Ctrl+molette)">${icon('zoomIn')}</button>
        <button type="button" class="has-icon" data-anim-do="fit" aria-label="Tout voir" title="Ajuster : toute l’animation dans la largeur">${icon('fit')}</button>
      </div>
      <div class="anim-tracks">
        <div class="anim-heads" data-anim-heads></div>
        <div class="anim-canvas"><canvas data-anim-timeline tabindex="0" aria-label="Timeline : cliquer pour placer la tête de lecture, glisser une clé pour la déplacer, double-cliquer pour en ajouter une"></canvas></div>
      </div>
    </div>
    <div class="anim-pane" data-anim-pane="robot" role="tabpanel" hidden></div>
    <div class="anim-pane" data-anim-pane="logic" role="tabpanel" hidden></div>
    <div class="anim-pane" data-anim-pane="diagnostic" role="tabpanel" hidden></div>
  </div>
  <div class="anim-status">
    <p class="anim-message" data-anim-message role="status"></p>
    <button type="button" class="anim-budget" data-anim-budget hidden></button>
  </div>`;

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Mode « Animer » of the Studio (docs/39): a dock under the edit view (transport, behaviours,
 * timeline, logic, diagnostics), the animation library on the left and its inspector on the
 * right. It adds no editor and no scene: the 3D editor still edits the room and commits every
 * change; the game engine plays the preview. Loaded when the mode is first asked for.
 */
export function mountAnimationEditor(lab: AnimationEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const dock = host.querySelector<HTMLElement>('[data-anim-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-animate-mode]')!;
  const libraryRoot = host.querySelector<HTMLElement>('[data-anim-library]')!;
  const inspectorRoot = host.querySelector<HTMLElement>('[data-anim-inspector]')!;
  const status = host.querySelector<HTMLElement>('[data-edit-message]');
  dock.innerHTML = markup;
  const q = <T extends HTMLElement>(selector: string) => dock.querySelector<T>(selector)!;
  const message = q('[data-anim-message]');
  const clipSelect = q<HTMLSelectElement>('[data-anim-clip]');
  const timeInput = q<HTMLInputElement>('[data-anim-time]');
  /** The same instant, typed right beside the ruler (greg, 2026-12-22): one node, kept when the heads are drawn again. */
  const goTo = el('input', { type: 'number', min: '0', step: '0.05', value: '0' }) as HTMLInputElement;
  goTo.dataset.animGoto = '';
  goTo.setAttribute('aria-label', 'Aller à (s)');
  const goToField = el('label', { className: 'anim-head-ruler', title: 'Instant visé : tapez-le puis Entrée. Ou cliquez et glissez sur la règle, ou tirez le trait rouge.' }, 'Aller à ', goTo, ' s');
  const heads = q('[data-anim-heads]');
  /** « Personnages »: the steps of the movement, over its tracks. */
  const steps = stepsBar({ clip: () => clip(), time: () => time, seek: at => { if (preview?.running) preview.pause(); seek(at); }, play: () => q<HTMLButtonElement>('[data-anim-go="play"]').click(), change: (change, text) => changeClip(change, text), picture: (current, at) => { const who = visit?.subject === undefined ? undefined : entityOf(visit.subject); return pictures(who && modelOf(who), [current.tracks, at], () => preview?.seek(current.id, at, prefs.mode)); },
    sound: (cue, voice) => { if (voice) bench.voice(cue as ZPetGesture); else bench.sound(cue as AnimationCue); }, speaks: () => { const who = visit?.subject === undefined ? undefined : entityOf(visit.subject); return who?.mechanism?.type === 'z-pet'; },
    fine: () => detail, setFine: open => { detail = open; applyLayout(); render(); } });
  q('[data-anim-body]').before(steps.root);
  /** The same for a gesture of R-01, over its pane. */
  const gestureSteps = gestureBar({
    seek: key => { robotPane.gestures.open(robotPane.gestures.at.id, key); render(); },
    play: () => gesturePlay(),
    change: (next, text, key) => {
      if (typeof next === 'string') return report(next);
      const id = robotPane.gestures.at.id, made = updateGesture(animations().gestures, id ?? '', () => next);
      if (typeof made === 'string') return report(made);
      robotPane.gestures.open(id, key);
      changeAnimations({ ...animations(), gestures: made }, text);
    },
    fine: () => fine, sound: cue => bench.sound(cue),
    picture: (gesture, at) => {
      const { player, heading, size } = lab.session().world;
      const shape = robotPane.gestures.shapeOf(gesture), tall = shape === 'humanoid' ? 1.15 : 0.5;
      return pictures({ key: `@robot ${shape}`, at: [player[0], player[1] + tall * 0.48, player[2]], size: [0.4, tall * size.scale, 0.4], yaw: heading + Math.PI }, [gesture.keys, at], () => robotPane.gestures.picture(gesture, at));
    },
    setFine: open => { fine = open; applyLayout(); render(); },
  });
  q('[data-anim-body]').before(gestureSteps.root);
  const addSelect = q<HTMLSelectElement>('[data-anim-add]');
  const lifetime = new AbortController();
  const ownPrefs = loadPrefs();
  let prefs = ownPrefs;
  /**
   * « Personnages », (docs/238 § 6): the same editor, opened on one character
   * shown alone, inside that atelier: its header button stays off, its layout is its own.
   */
  let visit: AnimationVisit | undefined;
  // While the level plays the game comes first: the dock starts folded (its bar stays, to unfold
  // the test tools on demand). While editing, it is never folded: the 3D view gives way instead.
  let testOpen = false;
  const dockFolded = () => !editor.editing && !testOpen;
  const savePrefs = () => { if (visit) return; try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* Private browsing: the panel still works, with its default layout next time. */ } };

  // Over the view, bottom left: where the preview looks (docs/39 § 10.2). Its own element of the stage, shown with the mode.
  const stage = host.querySelector<HTMLElement>('.stage')!;
  const body = host.querySelector<HTMLElement>('[data-studio-body]')!;
  const viewBar = el('div', { className: 'anim-view', hidden: true });
  viewBar.innerHTML = `<label title="Ce que montre la vue pendant que vous animez"><span>Vue</span> <select data-anim-view aria-label="Vue de l’aperçu"></select></label>
    <button type="button" class="has-icon" data-anim-reframe aria-label="Recadrer" title="Replacer la vue sur ce qu’elle suit">${icon('fit')}</button>`;
  stage.append(viewBar);
  const viewPlace = mountViewPlace(stage, viewBar, inspectorRoot, () => applyView());
  /** The last press was in the view: what it chooses is already in sight, the camera stays. */
  let pressedView = false;
  document.addEventListener('pointerdown', event => { pressedView = stage.contains(event.target as Node); }, { capture: true, signal: lifetime.signal });
  const viewSelect = viewBar.querySelector<HTMLSelectElement>('[data-anim-view]')!;

  // ---- State ------------------------------------------------------------------------------------
  let on = false;
  let clipId: string | undefined;
  let activeTrack: string | undefined;
  let selection = new Map<string, Set<number>>();
  let time = 0;
  let autoKey = false;
  /** Pose set in the 3D view and not keyed yet: entity, then property. */
  const pending = new Map<string, Map<PropertyId, AnimationValue>>();
  /** Joints being dragged in « Articulations » (lot AR-3): shown in the view, keyed on release. */
  const pendingParts = new Map<string, Map<string, number>>();
  let partsFrame = 0;
  /** The cinematic camera moved in the view and not keyed yet (docs/144): it waits as a pose does. */
  let cameraDraft: CameraView | undefined;
  /** Something moved in the view waits for « Poser une clé »: objects, or the camera. */
  const waiting = () => pending.size > 0 || cameraDraft !== undefined;
  let clipboard: ItemClipboard | undefined;
  const folded = new Set<string>();
  let preview: AnimationPreview | undefined;
  let attached: Session | undefined;
  let shownRoom: Room | undefined;
  let wasEditing: boolean | undefined;
  /** A commit of this module is going through the editor: the pose recorder lets it pass. */
  let own = false;
  let looking: string | undefined;
  let cameraView = false;
  let speed = 1;
  /** A gesture tried on the character: the animation open comes back after it. */
  let demoing = false;
  /** Where the play head was before it: it goes back there. */
  let demoFrom = 0;
  let testSpeed = 1;
  let ticks = 0;
  let wasRunning = false;
  let poll = 0;
  const forced = new Map<string, boolean | number>();
  const cameraPose: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 };
  /** What the view was last placed on, and what the timeline was last fitted to (see `subjectKey`, `fitTimeline`). */
  let framedKey: string | undefined;
  let fittedKey: string | undefined;
  /** The editor's camera as the author left it before the mode took the view (given back when the mode closes). */
  let cameraBefore: { focus: [number, number, number] | undefined; orbit: Session['orbit'] } | undefined;

  const room = () => (editor.editing ? editor.document : undefined);
  // The level's palette under the surface colours of keys and behaviours (docs/53 § 7.5 quater).
  const paletteFields = [dock, inspectorRoot].map(root => levelPaletteFields(root, () => room() ?? lab.session().world.room));
  const animations = (): Animations => room()?.animations ?? { clips: [], cameras: [] };
  const clip = () => findClip(room()?.animations, clipId);
  const track = () => findTrack(clip(), activeTrack);
  /** Where R-01 is supposed to be when the open clip starts (docs/39 § 10.3). */
  const robotStart = () => {
    const { spawn, spawnHeading } = room() ?? lab.session().world.room;
    return robotStartOf(clip(), spawn, spawnHeading);
  };
  const entityOf = (id: string) => (room() ?? lab.session().world.room).entities.find(entity => entity.id === id);
  const selected = () => editor.selectedIds.map(entityOf).filter((entity): entity is Entity => entity !== undefined);

  /** What this atelier says in its own bar only: how to start is not a message of the level, and must not stay once in another tab. */
  function tell(text: string) {
    message.textContent = text;
    message.removeAttribute('data-said');
    message.title = text;
  }
  function report(text: string) {
    tell(text);
    if (text && editor.editing) editor.report(text);
  }

  // ---- « Enregistrer le trajet » (docs/39 § 10.3) -------------------------------------------------
  /**
   * While the level is tested: R-01 driven by hand is read from the simulation ten times a second
   * (its time, place and heading; nothing drawn), for the animation and the instant open when the
   * test began. « Arrêter et écrire » goes back to editing and writes the way as « Aller à » at that
   * instant, in one step (`recordInto`).
   */
  let take: { samples: DriveSample[]; hands: HandSample[]; timer: number; stop: () => void; session: Session; clip: string; at: number } | undefined;
  /**
   * The hands as the world took them (refused actions are not written): Actionner, la pince, la
   * lampe, un saut, la tête. A restart makes a new session: the recording listens to the new one.
   */
  function listen(session: Session, hands: HandSample[]) {
    return session.onAction((action, result) => {
      const t = session.world.seconds;
      if (action.type === 'interact' && result === true) hands.push({ t, action: { do: 'interact', entity: action.entity } });
      else if (action.type === 'grip' && (result === 'picked' || result === 'placed')) hands.push({ t, action: { do: 'grip' } });
      else if (action.type === 'lamp' && result === true) hands.push({ t, action: { do: 'lamp', on: session.world.body.lamp } });
      else if (action.type === 'jump' && result === true) hands.push({ t, action: { do: 'jump', power: action.power ?? 0 } });
      else if (action.type === 'head' && result === true) hands.push({ t, action: { do: 'head', direction: action.direction > 0 ? 'up' : 'down', steps: 1 } });
    });
  }
  function readDrive() {
    if (!take) return;
    const session = lab.session();
    if (session !== take.session) {
      // The level was restarted: what the hands did before belongs to a run that is not written.
      take.stop();
      take.hands.length = 0;
      take.session = session;
      take.stop = listen(session, take.hands);
    }
    const world = session.world;
    take.samples.push({ t: world.seconds, x: world.player[0], z: world.player[2], heading: world.heading });
    if (take.samples.length >= MAX_SAMPLES) void stopRecording(true);
  }
  function startRecording(): string {
    if (editor.editing) return 'Lancez d’abord le test du niveau.';
    if (!clipId) return 'Ouvrez d’abord une animation (en édition), puis testez le niveau.';
    cancelRecording();
    const session = lab.session();
    const hands: HandSample[] = [];
    take = { samples: [], hands, timer: window.setInterval(readDrive, 100), stop: listen(session, hands), session, clip: clipId, at: time };
    readDrive();
    // The keys drive R-01 only from the view: it takes the focus from the button.
    host.querySelector<HTMLCanvasElement>('canvas[data-robot-model]')?.focus();
    return `Enregistrement : pilotez R-01 (ZQSD ou flèches), puis « Arrêter et écrire ». Il sera écrit à ${tidy(time)} s.`;
  }
  function cancelRecording() {
    if (!take) return;
    clearInterval(take.timer);
    take.stop();
    take = undefined;
  }
  async function stopRecording(write: boolean) {
    const done = take;
    cancelRecording();
    if (!done || !write) return;
    readDrive();
    if (!editor.editing) await editor.edit();
    sync();
    const current = room();
    clipId = done.clip;
    const open = clip();
    if (!current || !open) return report('L’animation de l’enregistrement n’existe plus : rien n’est écrit.');
    const made = recordInto(open, done.samples, Math.min(done.at, open.duration), robotStartOf(open, current.spawn).position, roomObstacles(current, robotBody(current)), robotBody(current), done.hands);
    if (typeof made === 'string') return report(made);
    const { recorded } = made;
    const text = `Trajet enregistré : ${made.added} action(s) à ${tidy(done.at)} s (${tidy(recorded.metres)} m en ${tidy(recorded.seconds)} s${recorded.hands ? ` ; ${recorded.hands} action(s) sur place : Actionner, pince, lampe, saut ou tête` : ''}${made.shifted ? `, les actions d’après décalées de ${tidy(made.shifted)} s` : ''})${made.assumed ? `. L’animation n’étant pas lancée au départ du niveau, son départ supposé est là où l’enregistrement a commencé (X ${tidy(made.assumed.at[0])} · Z ${tidy(made.assumed.at[1])}, cap ${made.assumed.heading}°)` : ''}. Ctrl+Z pour revenir.`;
    if (changeClip(() => made.clip, text)) {
      activeTrack = made.track;
      showTab('robot');
    }
  }

  // ---- Document changes -------------------------------------------------------------------------
  function changeRoom(next: Room, text?: string) {
    own = true;
    let done = false;
    try {
      done = editor.commit(next);
    } finally {
      own = false;
    }
    if (done) report(text ?? '');
    else report(status?.textContent ?? 'Modification refusée.');
    sync();
    return done;
  }
  function changeAnimations(next: Animations, text?: string) {
    const current = room();
    if (!current) return false;
    if (next.clips.length || next.cameras.length || next.gestures?.length) return changeRoom({ ...current, animations: next }, text);
    const bare = { ...current };
    delete bare.animations;
    return changeRoom(bare, text);
  }
  function changeClip(change: (clip: AnimationClip) => AnimationClip, text?: string) {
    const current = clip();
    if (!current) return false;
    const next = change(current);
    return next === current ? true : changeAnimations(updateClip(animations(), current.id, () => next), text);
  }

  /** The joints of an object of the kit: the name of their track, where they are when nothing moves them (lot CLERK-2). */
  const manifestOf = (entity: Pick<Entity, 'importedModel'>) => (entity.importedModel ? lab.modelManifest?.(entity.importedModel) : undefined);
  const jointsOf = (id: string) => { const entity = entityOf(id), motions = entity && entityMotions(entity, manifestOf(entity)); return motions && new Map(motions.map(motion => [motion.id, { rest: motion.rest ?? 0, title: motion.title ?? motion.id }])); };

  // ---- Preview ----------------------------------------------------------------------------------
  /** The clip with the waiting place of its camera written at `t`. */
  function withCamera(open: AnimationClip, t: number): AnimationClip {
    const view = cameraDraft;
    const filmed = open.tracks.find(item => item.type === 'camera');
    return view && filmed ? updateTrack(open, filmed.id, item => (item.type === 'camera' ? keyCamera(item, t, view) : item)) : open;
  }
  /** The document with the waiting pose written into the open clip: what the preview plays. */
  function workingRoom(current: Room): Room {
    const open = findClip(current.animations, clipId);
    if (!open || (!pending.size && !pendingParts.size && !cameraDraft) || !current.animations) return current;
    let posed: AnimationClip | undefined = pending.size ? keyPose(open, pending, time) : open;
    for (const [entity, shares] of pendingParts) posed = posed && keyModelParts(posed, entity, shares, time, entityOf(entity)?.label, jointsOf(entity));
    if (posed) posed = withCamera(posed, time);
    return posed ? { ...current, animations: updateClip(current.animations, open.id, () => posed) } : current;
  }

  function rebuildPreview() {
    const current = room();
    if (!current) return;
    preview = new AnimationPreview(workingRoom(current), robotStart());
    preview.speed = speed;
    if (demoing) { time = demoFrom; demoing = false; renderTime(); }
    for (const [key, value] of forced) preview.forced.set(key, value);
    if (clip()) preview.seek(clipId!, time, prefs.mode);
    const session = lab.session();
    if (live) {
      // The level runs in the view: it goes on with the change, in this view or the one that replaced it.
      const run = live;
      try { run.follow(current); } catch { endLive(); }
      if (live) liveSounds?.attach(live.world);
      if (live && session !== attached) session.edit.live(() => run.world, liveTick);
    }
    if (!live) session.edit.animation(preview.engine, onTick);
    attached = session;
    wasRunning = false;
    showCamera();
    editor.refreshSelection();
  }

  // ---- The level running in the view (« Voir tourner » of « Cycles », FINITION-5) ------------------
  let live: LiveRun | undefined;
  let liveShown = 0;
  /** What is heard of it, from where the view looks (docs/227). */
  let liveSounds: LiveSounds | undefined;
  let livePlayer: SoundPlayer | undefined;
  function listenLive(run: LiveRun) {
    const { settings } = run.world.room;
    const player = livePlayer = new SoundPlayer(soundEnabled, settings?.audio, settings?.soundLibrary, Math.random, { profile: audioProfileOf(designProfileOf(settings)), files: settings?.soundFiles });
    void player.prepare();
    const heard = liveSounds = new LiveSounds(player, () => lab.session().edit.cameraPose.target, () => { dock.dataset.animLiveSounds = `${player.played}:${player.lastCue}`; });
    heard.on = prefs.sounds;
    heard.attach(run.world);
    run.stepped = () => heard.cues();
  }
  /** The run is over, or left behind: nothing of it is heard any more. */
  function forgetLive() {
    live = undefined;
    liveSounds?.end();
    liveSounds = undefined;
    livePlayer?.dispose();
    livePlayer = undefined;
  }
  // A hidden page draws nothing: its belts would go on humming.
  document.addEventListener('visibilitychange', () => { if (document.hidden) liveSounds?.hush(); }, { signal: lifetime.signal });
  function liveTick() {
    if (!live) return;
    live.tick();
    liveSounds?.tick();
    if (livePlayer) dock.dataset.animLiveLoops = String(Object.keys(livePlayer.loopGains).length);
    const seconds = Math.floor(live.seconds);
    if (seconds !== liveShown) { liveShown = seconds; cyclePane.tick(); }
  }
  function endLive() {
    forgetLive();
    lab.session().edit.live();
  }
  /** « Personnages », « Essayer » (docs/238 § 2): a trial of the character in place of the preview. */
  let staged: { readonly run: LiveRun; readonly ended: () => void } | undefined;
  function endStage() {
    const was = staged;
    if (!was) return;
    staged = undefined;
    if (live === was.run) setLive(false);
    was.ended();
  }
  /** The view goes to what is about to run: the chosen object, else the machines and their belts, else the rounds. */
  function viewRunning(current: Room) {
    const cycles = motionCycles(current);
    const chosen = bench.selected()[0];
    const alone = chosen && cycles.some(cycle => cycle.entity === chosen.id) ? chosen : undefined;
    const machines = new Set(cycles.filter(cycle => cycle.kind !== 'Trajet').map(cycle => cycle.entity));
    const line = alone ? [alone] : machines.size ? current.entities.filter(entity => machines.has(entity.id) || entity.mechanism?.type === 'conveyor') : cycles.flatMap(cycle => entityOf(cycle.entity) ?? []);
    const bounds = boundsOf(line);
    if (!bounds) return;
    const session = lab.session();
    const placed = frame(bounds, prefs.view === 'top', stage.clientWidth / Math.max(1, stage.clientHeight));
    session.edit.focus(placed.focus);
    // Around one object: what comes to it and leaves it.
    session.orbit = { yaw: session.orbit.yaw, pitch: placed.pitch, distance: alone ? Math.max(5, placed.distance) : placed.distance, tilt: 0 };
  }
  function setLive(value: boolean, made?: LiveRun) {
    const current = room();
    if (!value && staged && live === staged.run) return endStage();
    if (!current || value === (live !== undefined)) return;
    if (value) {
      if (waiting()) return report('Une pose attend sa clé : « Poser une clé » (Entrée) ou « Annuler la pose » (Échap) avant de faire tourner le niveau.');
      if (preview?.running) preview.pause();
      try {
        live = made ?? new LiveRun(current);
      } catch (error) {
        return report(`Le niveau ne peut pas tourner : ${error instanceof Error ? error.message : String(error)}`);
      }
      const run = live;
      run.speed = speed;
      liveShown = 0;
      listenLive(run);
      lab.session().edit.live(() => run.world, liveTick);
      if (!made && prefs.view !== 'free' && !looking && !cameraView) viewRunning(current);
    } else {
      endLive();
      rebuildPreview();
    }
    render();
  }

  /** The picture through a virtual camera or the clip's camera track, or the editor's own view. */
  function showCamera() {
    if (!preview || !editor.editing) return;
    const session = lab.session();
    const camera = looking ? animations().cameras.find(item => item.id === looking) : undefined;
    if (camera) {
      preview.engine.cameraAt(camera, preview.seconds, cameraPose);
      session.edit.camera(cameraPose);
      return;
    }
    looking = undefined;
    const shots = cameraView && clipId ? preview.engine.compiled.byId.get(clipId)?.shots : undefined;
    if (shots && preview.engine.shotPose(shots, time, preview.seconds, cameraPose)) session.edit.camera(cameraPose);
    else session.edit.camera(undefined);
  }

  /** Where the preview shows a thing now. */
  function locate(id: string): readonly number[] | undefined {
    if (id === 'robot') return preview?.robot.position;
    const entity = entityOf(id);
    const offset = preview?.value(id, 'motion.offset');
    return entity ? (Array.isArray(offset) ? entity.position.map((value, axis) => value + (offset[axis] as number)) : entity.position) : undefined;
  }
  /** A robot destination being dragged in the view (drawn, not written). */
  let routeDraft: RouteDraft | undefined;
  let cameraFrame = 0;
  function drawGuides() {
    if (!editor.editing) return;
    // A character alone goes nowhere: no way, no zone to draw.
    if (visit) return lab.session().edit.guides([]);
    const current = clip();
    lab.session().edit.guides(buildGuides({
      clip: current, activeTrack, cameras: animations().cameras, looking,
      entity: entityOf,
      locate, film: cameraTool.film(),
      robot: preview?.robot,
      aid: name => prefs.aids[name],
      eye: lab.session().edit.cameraPose.position,
      robotStart: robotStart().position,
      robotHeading: robotStart().heading,
      robotScale: (room() ?? lab.session().world.room).robotScale,
      routeDraft,
      routeObstacles: obstaclesOf(room() ?? lab.session().world.room),
    }));
  }
  /** The fixed solids a route may cross, computed again only when the room changes. */
  let obstacles: { room: Room; solids: SolidLike[] } | undefined;
  function obstaclesOf(of: Room) {
    if (obstacles?.room !== of) obstacles = { room: of, solids: roomObstacles(of, robotBody(of)) };
    return obstacles.solids;
  }

  /**
   * Places the editor camera for the chosen view: on what the open animation animates (from the
   * side or from above), or on the robot. Done once, when the view or the open animation changes:
   * the author may turn and zoom afterwards. « Libre » and the camera views leave the orbit alone.
   */
  /** What the open animation animates: the view is placed again when this changes, not at every edit. */
  function subjectKey() {
    const open = clip();
    const chosen = prefs.view === 'selection' ? editor.selectedIds.join(',') : '';
    if (!open) return `||${chosen}`;
    return `${open.id}|${open.tracks.flatMap(item => (item.type === 'keys' || item.type === 'behaviour' ? item.targets : item.type === 'robot' ? ['robot'] : [])).sort().join(',')}|${chosen}`;
  }
  /** The objects chosen and, when the open animation moves them, where it takes them; undefined with none. */
  function chosenBounds() {
    const chosen = selected();
    if (!chosen.length) return undefined;
    const ids = new Set(chosen.map(entity => entity.id));
    const open = clip();
    return (open && clipBounds(open, id => (ids.has(id) ? entityOf(id) : undefined))) ?? boundsOf(chosen);
  }
  function applyView() {
    if (!on || !editor.editing) return;
    framedKey = subjectKey();
    if (looking || cameraView || prefs.view === 'free') return;
    const current = room();
    if (!current) return;
    const session = lab.session();
    const open = clip();
    const robot = preview?.robot.position;
    const top = prefs.view === 'top';
    const start = visit && visit.subject === undefined ? robotObject(current) ?? entityOf(robotObjectId(current)) : undefined;
    if (start && prefs.view === 'robot') {
      // « Personnages »: R-01 where the view draws it, seen from its front.
      // Standing, there is room over its head for its arms (docs/245).
      const stands = session.world.body.mode === 'humanoid', [x, y, z] = start.position;
      const placed = frame(boundsOf([{ position: [x, y + (stands ? 0.2 : 0), z], size: [0.45, stands ? 0.95 : 0.5, 0.45] }])!, false, stage.clientWidth / Math.max(1, stage.clientHeight));
      session.edit.focus(placed.focus);
      session.orbit = { yaw: session.orbit.yaw, pitch: 0.35, distance: placed.distance * 0.75, tilt: 0 };
      return;
    }
    if (prefs.view === 'robot' && robot) {
      session.edit.focus([robot[0], robot[1] + 0.3, robot[2]]);
      session.orbit = { yaw: session.orbit.yaw, pitch: 0.55, distance: 2.4, tilt: 0 };
      return;
    }
    const bounds = (prefs.view === 'selection' ? chosenBounds() : undefined) ?? (open ? clipBounds(open, entityOf, robot) : undefined);
    if (!bounds) {
      // Nothing with a place (a sequence of sounds, no animation yet): the whole room.
      const whole = cameraPreset(current, top ? 'plan' : 'three-quarter');
      session.edit.focus(whole.focus);
      session.orbit = top ? whole.orbit : { ...whole.orbit, yaw: session.orbit.yaw };
      return;
    }
    const placed = frame(bounds, top, stage.clientWidth / Math.max(1, stage.clientHeight));
    session.edit.focus(placed.focus);
    // Alone, it fills the view.
    session.orbit = { yaw: top ? 0 : session.orbit.yaw, pitch: visit ? 0.35 : placed.pitch, distance: visit ? Math.max(EDITOR_LIMITS.minDistance, (placed.distance - 0.9) * 1.15 + 0.35) : placed.distance, tilt: 0 };
  }
  /** The view asked for in the list over the preview: a framing, the animation's camera, or a virtual camera. */
  function setView(choice: string) {
    if (choice.startsWith('cam:')) {
      looking = choice.slice(4);
      cameraView = false;
    } else if (choice === 'camera') {
      looking = undefined;
      cameraView = true;
    } else {
      looking = undefined;
      cameraView = false;
      prefs.view = previewViews.find(view => view === choice) ?? 'subject';
      savePrefs();
    }
    showCamera();
    applyView();
    render();
  }
  function renderView() {
    const current = clip();
    const filmed = current?.tracks.some(item => item.type === 'camera') === true;
    if (cameraView && !filmed) cameraView = false;
    const options = previewViews.filter(view => view !== 'camera' || filmed).map(view => {
      const option = new Option(previewViewLabels[view][0], view);
      option.title = previewViewLabels[view][1];
      return option;
    });
    for (const camera of animations().cameras) options.push(new Option(`Caméra : ${camera.label}`, `cam:${camera.id}`));
    viewSelect.replaceChildren(...options);
    viewSelect.value = looking ? `cam:${looking}` : cameraView ? 'camera' : prefs.view;
    viewBar.dataset.view = viewSelect.value.startsWith('cam:') ? 'camera' : viewSelect.value;
    viewBar.querySelector<HTMLButtonElement>('[data-anim-reframe]')!.disabled = looking !== undefined || cameraView || prefs.view === 'free';
  }

  /** Called by the session at each simulation step while the mode is on (the preview's only clock). */
  function onTick(seconds: number) {
    if (!preview) return;
    preview.tick(seconds);
    // Gestures of R-01 asked by the previewed clip: shown on the robot of the view; its sounds heard.
    for (const cue of preview.engine.cues) {
      if (cue.type === 'gesture') robotPane.perform(cue.gesture);
      else if (cue.type === 'react') robotPane.react(cue.mood);
      else if (cue.type === 'sound') bench.sound(cue.cue);
      else if (cue.type === 'voice') bench.voice(cue.says);
    }
    const running = preview.running;
    if (!running && !wasRunning) return;
    const state = clipId ? preview.state(clipId) : undefined;
    if (state && (state.status === 'playing' || state.status === 'done')) time = round3(Math.min(clip()?.duration ?? state.time, state.time));
    if (looking || cameraView) showCamera();
    // The panels follow at half the simulation rate: the 3D view already shows every step.
    if (!running || ++ticks % 2 === 0) {
      renderTime();
      timeline.reveal(time);
      timeline.invalidate();
      editor.refreshSelection();
      if (clip()?.tracks.some(item => item.type === 'camera')) { drawGuides(); cameraTool.refresh(); }
      if (clip()?.tracks.some(item => item.type === 'robot')) {
        drawGuides();
        // « Robot » : the view goes with it (the preview is drawing these pictures anyway).
        if (prefs.view === 'robot' && !looking && !cameraView && preview) { const at = preview.robot.position; lab.session().edit.focus([at[0], at[1] + 0.3, at[2]]); }
      }
      if (prefs.tab === 'diagnostic') diagnostics.tick();
    }
    if (!running) renderBar();
    // Played to its end: the step reached is the one chosen.
    if (!running && stepping()) stepsPane.settle(time);
    wasRunning = running;
    if (!running && demoing) { rebuildPreview(); renderBar(); }
  }

  /** The camera is set at the play head: its chosen key leaves with it, the one under the head is taken. */
  function followCameraKey(current: AnimationClip) {
    const [chosen] = selection;
    const track = current.tracks.find(item => item.type === 'camera');
    if (!track || selection.size > 1 || (chosen ? chosen[0] !== track.id || chosen[1].size > 1 : !cameraTool.held)) return;
    const at = shotAt(track, time);
    selection = at >= 0 ? new Map([[track.id, new Set([at])]]) : new Map();
  }

  function seek(next: number, light = false) {
    setLive(false);
    if (demoing) rebuildPreview();
    const current = clip();
    if (!current) return;
    time = round3(Math.max(0, Math.min(current.duration, next)));
    followCameraKey(current);
    if (preview) {
      if (waiting()) rebuildPreview();
      else preview.seek(current.id, time, prefs.mode);
    }
    showCamera();
    renderTime();
    timeline.reveal(time);
    timeline.invalidate();
    editor.refreshSelection();
    if (current.tracks.some(item => item.type === 'camera')) { drawGuides(); cameraTool.refresh(); }
    if (light) laterInspector();
    else inspector.render();
    renderBar();
  }
  let inspectorTimer = 0;
  /** While scrubbing, the inspector follows a little late rather than at every pointer move. */
  function laterInspector() {
    clearTimeout(inspectorTimer);
    inspectorTimer = window.setTimeout(() => { if (on) inspector.render(); }, 90);
  }

  function play() {
    if (robotVisit() && !clip()) return gesturePlay();
    if (inSteps()) {
      // Its button and the space bar: the whole animation, then the step where it stops.
      if (!preview?.running) seek(0);
      else { preview.pause(); renderBar(); return stepping() ? stepsPane.settle(time) : seek(0); }
    }
    setLive(false);
    if (demoing) rebuildPreview();
    const current = clip();
    if (!current || !preview) return;
    if (preview.running) {
      preview.pause();
      renderBar();
      return;
    }
    if (waiting()) return report('Une pose attend sa clé : « Poser une clé » (Entrée) ou « Annuler la pose » (Échap) avant de lire.');
    const state = preview.state(current.id);
    if (state?.status === 'done' || (current.loop === 'none' && time >= current.duration - 1e-3)) preview.seek(current.id, 0, prefs.mode);
    preview.play(current.id, prefs.mode);
    wasRunning = true;
    renderBar();
  }
  function stop() {
    setLive(false);
    if (demoing) rebuildPreview();
    if (!preview) return;
    preview.stop();
    time = 0;
    if (clip()) preview.seek(clipId!, 0, prefs.mode);
    wasRunning = false;
    showCamera();
    render();
  }

  // ---- Pose capture -----------------------------------------------------------------------------
  function valueOf(entity: string, property: PropertyId): AnimationValue {
    const held = pending.get(entity)?.get(property);
    if (held !== undefined) return held;
    const current = clip();
    const source = current ? poseTrack(current, entity, property) : undefined;
    return source ? trackValueAt(source, time) : properties[property].neutral;
  }
  /** « Animer » by steps: what is set goes to the step chosen, its pause included; else to a key at the play head. */
  const stepText = () => `Pose de l’étape ${stepsPane.index + 1} changée. Ctrl+Z pour revenir.`;
  const atStep = (open: AnimationClip, write: (clip: AnimationClip, t: number) => AnimationClip | undefined) => (stepping() ? stepsPane.posed(open, write) : write(open, time));
  const written = (open: AnimationClip, pose: ReadonlyMap<string, ReadonlyMap<PropertyId, AnimationValue>>) => atStep(open, (one, t) => keyPose(one, pose, t));
  function hold(entity: string, property: PropertyId, value: AnimationValue) {
    const values = pending.get(entity) ?? new Map<PropertyId, AnimationValue>();
    values.set(property, value);
    pending.set(entity, values);
  }
  function keyPending(): boolean {
    const current = clip();
    if (!current) { report('Ouvrez ou créez une animation avant de poser une clé.'); return false; }
    if (!waiting()) return keyCurrent();
    const filmed = cameraDraft !== undefined;
    if (filmed && cameraTool.refusal) { report(cameraTool.refusal); return false; }
    const base = pending.size ? keyPose(current, pending, time) : current;
    const posed = base && withCamera(base, time);
    if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
    const count = [...pending.values()].reduce((sum, values) => sum + values.size, 0) + (filmed ? 1 : 0);
    pending.clear();
    cameraDraft = undefined;
    if (!changeClip(() => posed, `${count} clé(s) posée(s) à ${tidy(time)} s.`)) return false;
    if (filmed) cameraTool.selectKey();
    return true;
  }
  /** « Poser une clé » with nothing moved: the pose shown now, held at the play head (a first key, a pause). */
  function keyCurrent(): boolean {
    const current = clip();
    const document = room();
    if (!current || !document) return false;
    const picked = selected();
    const active = track();
    const filmed = current.tracks.find(item => item.type === 'camera');
    if (filmed && !picked.length && (cameraTool.held || cameraView || active === filmed)) { addItemAt(filmed.id, time); return true; }
    if (active?.type === 'keys' && (!picked.length || picked.some(entity => active.targets.includes(entity.id)))) {
      addItemAt(active.id, time);
      return true;
    }
    if (!picked.length) { report('Choisissez un objet dans la vue, ou une piste de clés, avant de poser une clé.'); return false; }
    const linked = new Set(document.links.map(link => link.to));
    const pose = new Map<string, Map<PropertyId, AnimationValue>>();
    let refused: string | undefined;
    for (const entity of picked) {
      const values = new Map<PropertyId, AnimationValue>();
      for (const item of current.tracks) {
        if (item.type === 'keys' && !item.locked && item.part === undefined && item.targets.includes(entity.id)) values.set(item.property, valueOf(entity.id, item.property));
      }
      if (!values.size) {
        const reason = properties['motion.offset'].unavailable(entity, linked.has(entity.id));
        if (reason) { refused ??= `« ${entity.label} » : ${reason}`; continue; }
        values.set('motion.offset', valueOf(entity.id, 'motion.offset'));
      }
      pose.set(entity.id, values);
    }
    if (!pose.size) { report(refused ?? 'Rien à poser.'); return false; }
    const posed = keyPose(current, pose, time);
    if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
    return changeClip(() => posed, `Clé posée à ${tidy(time)} s (pose actuelle).`);
  }
  function cancelPose() {
    if (!waiting()) return;
    pending.clear();
    cameraDraft = undefined;
    rebuildPreview();
    report('Pose abandonnée.');
    render();
  }

  const hooks: PoseHooks = {
    ownsGizmo: () => cameraTool.ownsGizmo,
    offset: id => {
      const value = preview?.value(id, 'motion.offset');
      return Array.isArray(value) ? value as number[] : undefined;
    },
    record(candidate, current) {
      const open = clip();
      // By steps with no animation open for the object: nothing to pose, and « Construire » alone moves the level.
      const idle = inSteps() && !stepping();
      if (own || (!open && !idle)) return candidate;
      const before = new Map(current.entities.map(entity => [entity.id, entity]));
      const picked = new Set(editor.selectedIds);
      const linked = new Set(current.links.map(link => link.to));
      const refused: string[] = [];
      let captured = 0;
      const capture = (entity: Entity, property: PropertyId, value: AnimationValue) => {
        if (idle || (stepping() && open && stepTarget(open) !== entity.id)) { captured++; return; }
        const reason = properties[property].unavailable(entity, linked.has(entity.id));
        if (reason) { refused.push(`« ${entity.label} » : ${reason}`); return; }
        hold(entity.id, property, value);
        captured++;
      };
      const entities = candidate.entities.map(entity => {
        const old = before.get(entity.id);
        if (!old) return entity;
        const moved = !same(entity.position, old.position);
        const turn = ((entity.yaw ?? 0) - (old.yaw ?? 0)) * 90 + (entity.angle ?? 0) - (old.angle ?? 0);
        // A quarter turn swaps width and depth: that is a rotation, not a change of size.
        const resized = (entity.yaw ?? 0) === (old.yaw ?? 0) && !same(entity.size, old.size);
        if (!moved && !turn && !resized) return entity;
        // Only what the author handles is recorded; what follows it (linked children) keeps its place.
        if (picked.has(entity.id)) {
          if (moved) {
            const from = valueOf(entity.id, 'motion.offset') as readonly number[];
            capture(old, 'motion.offset', from.map((value, axis) => round3(value + entity.position[axis]! - old.position[axis]!)));
          }
          if (turn) {
            const from = valueOf(entity.id, 'transform.rotation') as readonly number[];
            capture(old, 'transform.rotation', [from[0]!, round3(from[1]! + turn), from[2]!]);
          }
          if (resized) {
            const from = valueOf(entity.id, 'transform.scale') as readonly number[];
            capture(old, 'transform.scale', from.map((value, axis) => round3(Math.max(0.01, Math.min(20, value * entity.size[axis]! / old.size[axis]!)))));
          }
        }
        const restored = { ...entity, position: old.position, size: old.size };
        if (old.yaw === undefined) delete restored.yaw; else restored.yaw = old.yaw;
        if (old.angle === undefined) delete restored.angle; else restored.angle = old.angle;
        return restored;
      });
      const kept: Room = { ...candidate, entities };
      const nothingElse = JSON.stringify(kept) === JSON.stringify(current);
      if (refused.length) queueMicrotask(() => report(refused[0]!));
      if (!captured) return nothingElse ? 'held' : kept;
      if (idle || !open) {
        queueMicrotask(() => report('Ouvrez une de ses animations, ou créez-en une, pour le bouger par étapes. Pour le déplacer dans le niveau : atelier « Construire ».'));
        return nothingElse ? 'held' : kept;
      }
      if (autoKey || stepping()) {
        const posed = written(open, pending);
        const text = stepping() ? stepText() : `Clé posée à ${tidy(time)} s (clé auto).`;
        pending.clear();
        if (posed && kept.animations) {
          queueMicrotask(() => { report(text); sync(); });
          return { ...kept, animations: updateClip(kept.animations, open.id, () => posed) };
        }
      }
      if (!nothingElse) return kept;
      // The pose shows at once: the outline the editor draws next reads it from the preview.
      rebuildPreview();
      queueMicrotask(() => { report('Pose en attente : « Poser une clé » (Entrée) l’enregistre à la tête de lecture, Échap l’abandonne. Pour déplacer l’objet dans le niveau lui-même : atelier « Construire ».'); render(); });
      return 'held';
    },
    turn(axis, degrees, ids) {
      const open = clip();
      const current = room();
      if (inSteps() && !stepping()) { report('Ouvrez une de ses animations, ou créez-en une, pour le tourner par étapes.'); return true; }
      if (!open || !current) return false;
      const linked = new Set(current.links.map(link => link.to));
      const index = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
      let refused: string | undefined;
      let captured = 0;
      for (const id of ids) {
        const entity = bench.entity(id);
        if (!entity) continue;
        const reason = properties['transform.rotation'].unavailable(entity, linked.has(id));
        if (reason) { refused ??= `« ${entity.label} » : ${reason}`; continue; }
        const next = [...valueOf(id, 'transform.rotation') as readonly number[]];
        next[index] = round3(next[index]! + degrees);
        hold(id, 'transform.rotation', next);
        captured++;
      }
      // The room is left as it is either way: with an animation open, a ring never turns the document.
      if (!captured) { report(refused ?? 'Rien à tourner.'); return true; }
      if (autoKey || stepping()) {
        const posed = written(open, pending);
        pending.clear();
        if (posed) changeClip(() => posed, stepping() ? stepText() : `Clé posée à ${tidy(time)} s (clé auto).`);
        return true;
      }
      rebuildPreview();
      report(`Pose en attente (rotation ${axis.toUpperCase()} de ${degrees > 0 ? '+' : ''}${spoken(degrees)}°) : « Poser une clé » (Entrée) l’enregistre, « Annuler la pose » (Échap) l’abandonne.`);
      render();
      return true;
    },
    key(event) {
      const key = event.key;
      const ctrl = event.ctrlKey || event.metaKey;
      const inTimeline = event.target === timelineCanvas;
      if (key === ' ' && !ctrl) { play(); return true; }
      if (key === 'Enter' && waiting()) { keyPending(); return true; }
      if (key === 'Escape' && waiting()) { cancelPose(); return true; }
      // The last thing done is the waiting pose: Ctrl+Z takes it back before anything of the document.
      if (ctrl && !event.shiftKey && key.toLowerCase() === 'z' && waiting()) { cancelPose(); return true; }
      if (!inTimeline) return false;
      const current = clip();
      if (!current) return false;
      const picked = [...selection.values()].some(items => items.size);
      if ((key === 'Delete' || key === 'Backspace') && picked) { act('delete'); return true; }
      if (ctrl && key.toLowerCase() === 'c' && picked) { act('copy'); return true; }
      if (ctrl && key.toLowerCase() === 'v') { act('paste'); return true; }
      if (ctrl && key.toLowerCase() === 'd' && picked) { act('duplicate'); return true; }
      if (ctrl && key.toLowerCase() === 'a') {
        select(new Map(current.tracks.filter(item => !item.locked).map(item => [item.id, new Set(timedItems(item).map((_, index) => index))])));
        return true;
      }
      if (key === 'Home') { seek(0); return true; }
      if (key === 'End') { seek(current.duration); return true; }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const step = (prefs.snap || TICK_SECONDS) * (key === 'ArrowLeft' ? -1 : 1);
        if (picked && !event.shiftKey) {
          const moved = moveItems(current, selection, step);
          if (changeClip(() => moved.clip)) select(moved.selection);
        } else seek(time + step);
        return true;
      }
      // The timeline has the focus: the room editor's own shortcuts (delete, copy an object) stay out.
      return key === 'Delete' || key === 'Backspace' || (ctrl && ['c', 'v', 'd', 'a'].includes(key.toLowerCase()));
    },
  };

  // ---- Timeline ---------------------------------------------------------------------------------
  function rows(): TimelineRow[] {
    const current = clip();
    if (!current) return [];
    const out: TimelineRow[] = [];
    const done = new Set<string>();
    for (const item of current.tracks) {
      if (!item.group) { out.push({ kind: 'track', track: item }); continue; }
      if (done.has(item.group)) continue;
      done.add(item.group);
      const collapsed = folded.has(item.group);
      out.push({ kind: 'group', name: item.group, collapsed });
      if (!collapsed) for (const other of current.tracks) if (other.group === item.group) out.push({ kind: 'track', track: other });
    }
    return out;
  }

  function select(next: Map<string, Set<number>>, onTrack?: string) {
    selection = next;
    if (onTrack !== undefined) activeTrack = onTrack;
    else if (next.size === 1) activeTrack = [...next.keys()][0];
    renderHeads();
    timeline.invalidate();
    inspector.render();
    renderTools();
    drawGuides();
  }

  /** Double click on a track, or « ◆ » of a track: one more item at `at`. */
  function addItemAt(id: string, at: number) {
    const current = clip();
    const target = findTrack(current, id);
    if (!current || !target) return;
    if (target.locked) return report('Cette piste est verrouillée.');
    const t = round3(at);
    if (target.type === 'keys' && pending.size) {
      // A pose set in the view waits: this track's « ◆ » writes it, exactly as « Poser une clé » does.
      const mine = target.part === undefined ? target.targets.find(entity => pending.get(entity)?.has(target.property)) : undefined;
      const value = mine !== undefined ? pending.get(mine)!.get(target.property)! : trackValueAt(target, t);
      const rest = new Map([...pending].map(([entity, values]) => [entity, new Map([...values].filter(([property]) => entity !== mine || property !== target.property))] as const));
      const posed = keyPose(updateTrack(current, id, item => (item.type === 'keys' ? setKey(item, t, value) : item)), rest, t);
      if (!posed) return report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`);
      pending.clear();
      time = t;
      if (changeClip(() => posed, `Clé posée à ${tidy(t)} s.`)) select(new Map([[id, new Set([itemAt(findTrack(posed, id)!, t)])]]), id);
      return;
    }
    let next: AnimationTrack | undefined;
    let said: string | undefined;
    switch (target.type) {
      case 'keys': {
        const value = trackValueAt(target, t);
        const key: TrackOf<'keys'>['keys'][number] = { t, v: (typeof value === 'object' ? [...value] : value) as TrackOf<'keys'>['keys'][number]['v'] };
        next = addItem(target, key);
        break;
      }
      case 'signal': {
        const previous = [...target.keys].reverse().find(key => key.t <= t)?.v ?? target.keys[0]!.v;
        const key: TrackOf<'signal'>['keys'][number] = { t, v: typeof previous === 'boolean' ? !previous : previous };
        next = addItem(target, key);
        break;
      }
      case 'events': { const event: AnimationEvent = { t, do: 'sound', cue: 'click' }; next = addItem(target, event); break; }
      case 'robot': { const action: RobotAction = { t, do: 'react', mood: 'yes' }; next = addItem(target, action); break; }
      case 'camera': {
        // The place set in the view, else the picture of that instant kept as a key.
        if (shotAt(target, t) < 0 && target.shots.length >= 32) return report('La piste « Caméra » a déjà 32 clés.');
        const shots = preview?.engine.compiled.byId.get(current.id)?.shots;
        const view = cameraDraft ?? (shots && preview!.engine.shotPose(shots, t, preview!.seconds, cameraPose) ? viewAt(animations(), target, t, cameraPose, locate) : undefined);
        if (!view) return report('Cette piste « Caméra » ne montre rien : rendez-la active, ou choisissez une caméra.');
        cameraDraft = undefined;
        next = keyCamera(target, t, view);
        said = `Clé de la caméra posée à ${tidy(t)} s.`;
        break;
      }
      default: return report('Glissez ce bloc pour le déplacer ; ses bornes se règlent dans l’inspecteur.');
    }
    const result = next;
    if (changeClip(item => updateTrack(item, id, () => result), said)) select(new Map([[id, new Set([itemAt(result, t)])]]), id);
  }

  const timelineCanvas = q<HTMLCanvasElement>('[data-anim-timeline]');
  const timeline = new Timeline(timelineCanvas, {
    clip, rows,
    empty: () => (visit?.subject === undefined ? undefined : 'Mouvement d’origine. « Modifier ce mouvement », à droite, ouvre ses étapes ici.'),
    time: () => time,
    selection: () => selection,
    activeTrack: () => activeTrack,
    snap: () => prefs.snap,
    clipDuration: id => findClip(room()?.animations, id)?.duration,
    label: (kind, id) => (kind === 'camera' ? animations().cameras.find(item => item.id === id)?.label : kind === 'behaviour' ? findBehaviour(id)?.label : kind === 'gesture' ? animations().gestures?.find(item => item.id === id)?.label : findClip(room()?.animations, id)?.label) ?? id,
    itemText: item => itemText(item, { entity: id => entityOf(id)?.label ?? id, clip: id => findClip(room()?.animations, id)?.label ?? id }),
    gestureLength: id => {
      const gesture = animations().gestures?.find(item => item.id === id);
      return gesture ? gestureDuration(gesture) : undefined;
    },
    scrub: at => { if (preview?.running) preview.pause(); seek(at, true); },
    select,
    move: delta => {
      const current = clip();
      if (!current) return;
      const moved = moveItems(current, selection, delta);
      if (changeClip(() => moved.clip)) select(moved.selection);
    },
    add: addItemAt,
  });

  /** Toolbar actions on the selected items. */
  function act(what: string) {
    const current = clip();
    if (what === 'zoom-in') return timeline.zoomBy(1.4);
    if (what === 'zoom-out') return timeline.zoomBy(1 / 1.4);
    if (what === 'fit') return timeline.fit();
    if (!current) return;
    const picked: ItemSelection = selection;
    switch (what) {
      case 'copy':
        clipboard = copyItems(current, picked);
        report(clipboard ? `${clipboard.tracks.reduce((sum, entry) => sum + entry.items.length, 0)} élément(s) copié(s) : Ctrl+V les colle à la tête de lecture.` : 'Rien à copier : choisissez des clés ou des événements.');
        renderTools();
        break;
      case 'paste': {
        if (!clipboard) return report('Rien à coller.');
        const pasted = pasteItems(current, clipboard, time);
        if (!pasted.selection.size) return report('Les éléments copiés viennent d’autres pistes : ouvrez l’animation d’où ils viennent, ou copiez depuis celle-ci.');
        if (changeClip(() => pasted.clip)) select(pasted.selection);
        break;
      }
      case 'duplicate': {
        let first = Infinity;
        for (const item of current.tracks) timedItems(item).forEach((entry, index) => { if (picked.get(item.id)?.has(index)) first = Math.min(first, entry.t); });
        if (first === Infinity) return;
        const delta = time > first + 1e-3 ? time - first : prefs.snap || 0.1;
        const copy = duplicateItems(current, picked, delta);
        if (changeClip(() => copy.clip)) select(copy.selection);
        break;
      }
      case 'reverse': changeClip(item => reverseItems(item, picked)); break;
      case 'delete': if (changeClip(item => deleteItems(item, picked))) select(new Map()); break;
    }
  }

  /** « + Piste » : a new track of the chosen kind for the selected objects. */
  function addTrackOf(choice: string) {
    const current = clip();
    const document = room();
    if (!current || !document) return report('Ouvrez ou créez d’abord une animation.');
    if (current.tracks.length >= ANIMATION_LIMITS.tracks) return report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`);
    const linked = new Set(document.links.map(link => link.to));
    const objects = selected();
    const accepted = (property: PropertyId) => objects.filter(entity => properties[property].unavailable(entity, linked.has(entity.id)) === undefined);
    const why = (property: PropertyId) => (objects.length ? properties[property].unavailable(objects[0]!, linked.has(objects[0]!.id)) ?? '' : 'Sélectionnez d’abord un objet dans la vue.');
    const [kind, name] = choice.split(':') as [string, string | undefined];
    let made: AnimationTrack | undefined;
    let nextAnimations: Animations | undefined;
    if (kind === 'keys' && name) {
      const property = name as PropertyId;
      const targets = accepted(property);
      if (!targets.length) return report(`« ${properties[property].label} » : ${why(property)}`);
      let part: string | undefined;
      if (property === 'model.part') {
        // The model's own parts and clips when it is loaded: the first one not driven yet by this
        // clip, changed in the inspector; otherwise, its name typed.
        const motions = bench.modelMotions(targets[0]!);
        if (motions?.length) {
          const driven = new Set(current.tracks.flatMap(item => (item.type === 'keys' && item.property === 'model.part' && item.targets.includes(targets[0]!.id) && item.part ? [item.part] : [])));
          part = (motions.find(motion => !driven.has(motion.id)) ?? motions[0]!).id;
        } else if (motions) return report('Ce modèle n’a ni pièce mobile ni clip : publiez-le avec des pièces mobiles (atelier Meshs › Mouvement) ou importez un modèle articulé.');
        else {
          part = prompt('Nom de la pièce ou du clip du modèle importé :')?.trim() || undefined;
          if (!part) return;
        }
      }
      const value = valueOf(targets[0]!.id, property);
      made = {
        id: trackId(current, `${targets[0]!.id}-${property.split('.').pop()!}`), type: 'keys', enabled: true, targets: targets.map(entity => entity.id), property,
        keys: [{ t: time, v: (typeof value === 'object' ? [...value] : value) as number | boolean | string | number[] }], ...(part ? { part } : {}),
      };
    } else if (kind === 'behaviour' && name) {
      const definition = findBehaviour(name);
      if (!definition) return;
      const candidates = propertyIds.filter(id => properties[id].procedural && properties[id].type === definition.type && id !== 'model.part');
      const property = candidates.find(id => accepted(id).length);
      if (!property) return report(`« ${definition.label} » : ${candidates[0] ? why(candidates[0]) : 'aucune propriété ne convient.'}`);
      made = { id: trackId(current, `${accepted(property)[0]!.id}-${definition.id}`), type: 'behaviour', enabled: true, targets: accepted(property).map(entity => entity.id), property, behaviour: definition.id, params: {}, start: 0 };
    } else if (kind === 'signal') {
      const channel = freshId(name === 'number' ? 'valeur' : 'signal', current.tracks.flatMap(item => (item.type === 'signal' ? [item.channel] : [])), 'signal');
      made = { id: trackId(current, `signal-${channel}`), type: 'signal', enabled: true, channel, kind: name === 'number' ? 'number' : 'boolean', keys: [{ t: 0, v: name === 'number' ? 0 : false }] };
    } else if (kind === 'events') made = { id: trackId(current, 'evenements'), type: 'events', enabled: true, events: [{ t: time, do: 'sound', cue: 'click' }] };
    else if (kind === 'robot') {
      const existing = current.tracks.find(item => item.type === 'robot');
      if (existing) { setTrack(existing.id); return report('Une animation a une seule piste « Robot » : elle est sélectionnée.'); }
      made = { id: trackId(current, 'robot'), type: 'robot', enabled: true, actions: [{ t: time, do: 'react', mood: 'yes' }] };
    } else if (kind === 'camera') {
      const existing = current.tracks.find(item => item.type === 'camera');
      if (existing) { setTrack(existing.id); return report('Une animation a une seule piste « Caméra » : elle est sélectionnée.'); }
      const placedCamera = ownCamera(document.animations);
      nextAnimations = placedCamera.animations;
      const camera = placedCamera.id;
      made = { id: trackId(current, 'camera'), type: 'camera', enabled: true, shots: [{ t: 0, camera }], path: 'flow' };
    } else if (kind === 'sub') {
      const other = animations().clips.find(item => item.id !== current.id && !item.tracks.some(inner => inner.type === 'sub' && inner.clip === current.id));
      if (!other) return report('Il faut une autre animation à jouer en sous-séquence.');
      made = { id: trackId(current, `sous-${other.id}`.slice(0, 50)), type: 'sub', enabled: true, clip: other.id, at: time, speed: 1, repeat: 1 };
    }
    if (!made) return;
    const added = made;
    const base = nextAnimations ?? animations();
    if (changeAnimations(updateClip(base, current.id, item => addTrack(item, added)), `Piste « ${trackTitle(added)} » ajoutée${added.type === 'behaviour' || added.type === 'sub' ? '.' : ` : son bouton ◆, ou un double-clic dans la piste, y pose ${added.type === 'camera' ? 'un plan' : added.type === 'robot' ? 'une action' : added.type === 'events' ? 'un événement' : 'une clé'} à la tête de lecture.`}`)) {
      setTrack(added.id);
      if (added.type === 'camera') cameraTool.hold('camera');
    }
  }

  function setTrack(id: string | undefined) {
    activeTrack = id;
    selection = new Map();
    render();
  }

  /** The platform whose route is open in the library (lot PF-5). */
  let routeOpen: string | undefined;

  // « Personnages », R-01: a gesture of its body in place of an animation (docs/238 § 4).
  const robotVisit = () => visit !== undefined && visit.subject === undefined;
  let watched: (() => void) | undefined;
  /** The whole pane of the gesture (curves, sounds, « Viser », « Poser ») under its steps. */
  let fine = false;
  /** The timeline of the movement of a character, under its steps: folded until it is asked for. */
  let detail = false;
  const npcVisit = () => visit?.subject !== undefined;
  /** The character at each step, drawn one after the other once the view has nothing else to do. */
  const pictures = stepPictures({
    session: () => lab.session(),
    ready: () => on && preview !== undefined && !preview.running && !live && !demoing && !waiting(),
    back: () => { if (clip()) preview?.seek(clipId!, time, prefs.mode); },
    around: ({ id }) => (room() ?? lab.session().world.room).entities.filter(entity => entity.id !== id && !unseenVolume(entity)),
  });
  /** The view of R-01 follows its height, when what is shown puts it in another shape. */
  function reframed(show: () => void) {
    const before = lab.session().world.body.mode;
    show();
    if (robotVisit() && lab.session().world.body.mode !== before) applyView();
  }
  const gestureOpen = () => (robotVisit() && !clip() ? animations().gestures?.find(item => item.id === robotPane.gestures.at.id) : undefined);
  function gesturePlay() { const open = gestureOpen(); if (open) robotPane.gestures.demo(open); }

  /** « Animer » by steps (docs/248): its pane is shown; a step of the open animation is being set. */
  const inSteps = () => visit === undefined && editor.editing && prefs.tab === 'steps';
  const stepping = () => inSteps() && stepsPane.mode === 'edit' && clip() !== undefined;
  const later = (text: string) => queueMicrotask(() => { if (on) report(text); });
  /** The mode opened on the behaviours for an object to choose (CHOIX-30): an animation chosen instead shows its timeline. */
  let awaiting = false;
  function openClip(id: string | undefined, stay = false) {
    if (awaiting && !stay && id !== undefined) { awaiting = false; prefs.tab = 'timeline'; }
    const wanted = findClip(room()?.animations, id);
    if (!visit && !stay && wanted && !prefs.detail) {
      // Its steps; what they cannot show, on the timeline (docs/248).
      const refusal = stepsRefusal(wanted);
      if (!refusal) { prefs.tab = 'steps'; stepsPane.show('edit'); } else if (prefs.tab === 'steps') { prefs.tab = 'timeline'; later(`« ${wanted.label} » s’ouvre sur la timeline : ${refusal}.`); }
    }
    if (findClip(room()?.animations, id)) robotPane.gestures.open(undefined);
    setLive(false);
    if (preview?.running) preview.pause();
    if (pending.size) pending.clear();
    cameraDraft = undefined;
    pendingParts.clear();
    clipId = findClip(room()?.animations, id)?.id;
    activeTrack = undefined;
    selection = new Map();
    time = 0;
    cameraView = false;
    if (editor.editing) rebuildPreview();
    if (visit) { applyLayout(); tell(''); }
    applyView();
    render();
  }

  /**
   * The camera of a new camera track, placed where the author looks: the editor's view, brought
   * inside the room when it stands behind a wall or over the ceiling. A room with all its
   * cameras lends its first one (each key then has its own place anyway).
   */
  function ownCamera(from: Animations | undefined): { animations?: Animations; id: string } {
    const list = from?.cameras ?? [];
    if (list.length >= ANIMATION_LIMITS.cameras) return { id: list[0]!.id };
    const session = lab.session();
    const { position, target } = session.edit.cameraPose;
    const clear = session.world.obstruction(target, position, 0.1, undefined, 'camera');
    const keep = clear < 1 ? Math.max(0.2, clear - 0.05) : 1;
    const bound = (values: readonly number[]) => values.map(value => round3(Math.max(-100, Math.min(100, value)))) as [number, number, number];
    return addCamera(from, { label: `Caméra ${list.length + 1}`, position: bound(target.map((value, axis) => value + (position[axis]! - value) * keep)), target: bound(target), fov: 55, roll: 0, orbit: 0 });
  }

  /** A new animation ready for a usage (library, pane « Robot »), opened on the pane where it is filled. */
  function createClip(usage: ClipUsage) {
    const current = room();
    if (!current) return;
    if (animations().clips.length >= ANIMATION_LIMITS.clips) return report(`Un niveau a au plus ${ANIMATION_LIMITS.clips} animations.`);
    let base = current.animations;
    let camera: string | undefined;
    if (usage === 'cinematic') {
      const placedCamera = ownCamera(base);
      base = placedCamera.animations ?? base;
      camera = placedCamera.id;
    }
    const made = newClipFor(base, usage, camera);
    const next: Record<ClipUsage, readonly [Tab, string]> = {
      ambience: ['behaviours', 'elle démarre avec le niveau et tourne en boucle. Sélectionnez un objet, puis un comportement.'],
      mechanism: ['behaviours', 'elle attend un signal. Donnez-lui un comportement ou des poses, puis reliez son démarrage dans « Logique ».'],
      sequence: ['timeline', 'sa piste d’événements est prête : le bouton ◆, ou un double-clic dans la piste, ajoute un son, un lancement ou une attente.'],
      cinematic: ['timeline', 'sa caméra est dans la vue. Placez la tête de lecture, déplacez la caméra, puis « Poser une clé ». « Viser » lui fait garder un objet au centre.'],
      robot: ['robot', 'choisissez ce que fait le robot : chaque action se place à la tête de lecture.'],
    };
    if (!changeAnimations(addClip(base, made), `« ${made.label} » créée : ${next[usage][1]}`)) return;
    const text = message.textContent ?? '';
    openClip(made.id);
    // An ambience or a mechanism is filled from the steps; the others have their own pane.
    if (prefs.detail || next[usage][0] !== 'behaviours') showTab(next[usage][0]);
    if (usage === 'cinematic') cameraTool.hold('camera');
    report(text);
  }

  // ---- Panels -----------------------------------------------------------------------------------
  /** Sounds of the previews (the session's own stay silent while editing): the player's sound setting decides. */
  const sounds = new SoundPlayer(() => soundEnabled());
  const bench: Workbench = {
    editor,
    get characterVisit() { return visit?.subject !== undefined; },
    get robotVisit() { return robotVisit(); },
    session: lab.session,
    room, animations, clip, track,
    selection: () => selection,
    time: () => time,
    preview: () => preview,
    engine: () => (editor.editing ? preview?.engine : lab.session().world.animation),
    entity: entityOf,
    entityLabel: id => entityOf(id)?.label ?? id,
    modelMotions: entity => {
      return entityMotions(entity, manifestOf(entity));
    },
    selected,
    valueOf,
    held: (entity, property) => pending.get(entity)?.has(property) === true,
    live: () => live,
    setLive,
    liveSound: () => prefs.sounds,
    setLiveSound(on) {
      prefs.sounds = on;
      savePrefs();
      if (!liveSounds) return;
      liveSounds.on = on;
      if (!on) liveSounds.hush();
    },
    openClip, setTrack, createClip,
    select,
    seek,
    changeClip, changeAnimations, changeRoom,
    routeOpen: () => routeOpen,
    setRouteOpen: id => { routeOpen = id; render(); },
    openCycle: id => openCycle(id),
    hideInView: ids => editor.setHidden(ids, true),
    keyValue(entities, property, value) {
      const current = clip();
      if (!current) { report('Ouvrez ou créez une animation avant de poser une clé.'); return false; }
      const posed = written(current, new Map(entities.map(id => [id, new Map([[property, value]])])));
      if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
      for (const id of entities) pending.get(id)?.delete(property);
      for (const [id, values] of pending) if (!values.size) pending.delete(id);
      return changeClip(() => posed, stepping() ? stepText() : `Clé « ${properties[property].label} » posée à ${tidy(time)} s.`);
    },
    partShare(entity, part) {
      const held = pendingParts.get(entity)?.get(part);
      if (held !== undefined) return held;
      const current = clip();
      const track = current ? partTrack(current, entity, part) : undefined;
      const value = track ? trackValueAt(track, time) : jointsOf(entity)?.get(part)?.rest;
      return typeof value === 'number' ? value : 0;
    },
    keyParts(entity, shares) {
      const current = clip();
      if (!current) { report('Ouvrez ou créez une animation avant de poser une clé.'); return false; }
      const posed = atStep(current, (one, t) => keyModelParts(one, entity, shares, t, entityOf(entity)?.label, jointsOf(entity)));
      if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
      for (const part of shares.keys()) pendingParts.get(entity)?.delete(part);
      if (!pendingParts.get(entity)?.size) pendingParts.delete(entity);
      return changeClip(() => posed, stepping() ? stepText() : `${shares.size === 1 ? `Clé « ${[...shares.keys()][0]} »` : `${shares.size} clés d’articulations`} posée(s) à ${tidy(time)} s.`);
    },
    async layGesture(entity, gesture) {
      const puppet = puppetOf(entity);
      if (!puppet) return;
      const keys = gestureKeysFor(await puppetGestureKeys(puppet, gesture), manifestOf(entity));
      const current = clip(), { label, seconds } = puppet.gestures[gesture]!;
      if (current) {
        const laid = layParts(current, entity.id, keys, seconds, time, entity.label);
        if (!laid) return report('Ce geste n’a plus de place dans l’animation : ouvrez-en une autre.');
        pendingParts.delete(entity.id);
        if (changeClip(() => laid, `« ${label} » posé à ${tidy(time)} s : chaque clé se déplace et se change.`)) seek(Math.min(laid.duration, time + seconds));
        return;
      }
      const base = room();
      if (!base) return;
      if (animations().clips.length >= ANIMATION_LIMITS.clips) return report(`Un niveau a au plus ${ANIMATION_LIMITS.clips} animations.`);
      const made = gestureClip(base, entity, gesture, keys, puppet);
      if (made && changeAnimations(made.room.animations!, `« ${label} » créée : lancez-la depuis Orchestrer ou la fiche de ${puppet.id === 'clerk' ? 'CLERK' : 'l’objet'}, « Gestes ».`)) {
        const text = message.textContent ?? '';
        openClip(made.clip);
        if (!inSteps()) showTab('timeline');
        report(text);
      }
    },
    previewPart(entity, part, share) {
      if (!clip()) return;
      const held = pendingParts.get(entity) ?? new Map<string, number>();
      held.set(part, share);
      pendingParts.set(entity, held);
      // At most one rebuild of the preview per frame while the slider moves.
      if (!partsFrame) partsFrame = requestAnimationFrame(() => { partsFrame = 0; rebuildPreview(); });
    },
    report,
    refresh: () => render(),
    robotStart,
    aid: name => prefs.aids[name],
    setAid(name, value) {
      prefs.aids[name] = value;
      savePrefs();
      drawGuides();
    },
    draftRoute(draft) {
      routeDraft = draft;
      drawGuides();
    },
    editLight: () => lab.editLight.get(),
    setEditLight(mode) {
      lab.editLight.set(mode);
      render();
    },
    lightsFor(targets) {
      if (lab.editLight.get() !== 'work' || !targets.some(target => target.mechanism?.type === 'light')) return false;
      lab.editLight.set('lit');
      return true;
    },
    lookThrough(camera) {
      looking = camera;
      if (camera) cameraView = false;
      showCamera();
      // Back from a camera: the framing of the chosen view again.
      if (!camera) applyView();
      render();
    },
    looking: () => looking,
    get step() { return inSteps() ? stepsPane : undefined; },
    get listed() { return shownTab() === 'behaviours'; },
    filming: {
      get held() { return cameraTool.held; },
      current: () => cameraTool.current(),
      change: (apply, text) => cameraTool.change(apply, text),
      pick: () => cameraTool.pick(),
      locate,
    },
    viewRobot: () => setView('robot'),
    sound(cue, volume = 1) {
      if (!sounds.play(cue, performance.now(), volume)) return;
      dock.dataset.animSounds = `${sounds.played}:${sounds.lastCue}`;
      dock.dataset.animSoundVolume = String(Math.round(sounds.lastVolume * 100));
    },
    voice(says) {
      if (!prefs.sounds) return;
      void import('../../audio/z-pet-voice').then(({ zPetSamples, Z_PET_RATE }) => sounds.clip('z-pet', zPetSamples(says, {}, { voice: true, motors: false }), Z_PET_RATE), () => undefined);
    },
    previewMood: mood => robotPane.react(mood),
    automate: select => lab.automate(select),
    openLogic: target => lab.openLogic(target),
    forced: () => (editor.editing ? forced : lab.session().world.forcedSignals),
    force(key, value) {
      if (!editor.editing) {
        lab.session().world.force(key, value);
        return;
      }
      if (value === undefined) { forced.delete(key); preview?.forced.delete(key); } else { forced.set(key, value); preview?.forced.set(key, value); }
      // The engine runs so the controllers see the new signal at the next step.
      preview?.wake();
      wasRunning = true;
      render();
    },
  };
  const cameraTool = mountCameraTool({
    bench, stage, bar: viewBar, locate,
    through: () => cameraView,
    setThrough: value => setView(value ? 'camera' : prefs.view),
    waiting: () => cameraDraft,
    auto: () => autoKey,
    draft(view) {
      if (view === cameraDraft) return;
      cameraDraft = view;
      // At most one rebuild of the preview per frame while the camera moves.
      if (!view) { rebuildPreview(); drawGuides(); cameraTool.refresh(); return; }
      if (!cameraFrame) cameraFrame = requestAnimationFrame(() => { cameraFrame = 0; if (cameraDraft) { rebuildPreview(); drawGuides(); cameraTool.refresh(); } });
    },
    drawGuides,
  });
  const inspector = mountInspector(inspectorRoot, bench);
  const library = mountLibrary(libraryRoot, bench);
  /** The object with the way it goes, and with room for an arm that unfolds past its own size (its foot stays in the picture). */
  const framed = (entity: Entity, shown: AnimationClip): Model => {
    const model = modelOf(entity), bounds = clipBounds(shown, entityOf), reach = jointsOf(entity.id) ? 1.6 : 1;
    if (!bounds) return model;
    const size = bounds.max.map((value, axis) => (value - bounds.min[axis]!) * (axis === 1 ? reach : 1)) as [number, number, number];
    return { ...model, key: `${model.key}|${size.join()}`, size, at: [(bounds.min[0] + bounds.max[0]) / 2, bounds.min[1] + size[1] * (reach > 1 ? 0.43 : 0.5), (bounds.min[2] + bounds.max[2]) / 2] };
  };
  const stepsPane: StepsPanel = mountStepsPane(q('[data-anim-pane="steps"]'), bench, {
    picture: (entity, shown, at) => pictures(framed(entity, shown), [shown.id, shown.tracks, at], () => preview?.seek(shown.id, at, prefs.mode)),
    running: () => preview?.running === true,
    play: () => play(),
    undo: () => host.querySelector<HTMLButtonElement>('[data-edit-undo]')?.click(),
    detail(tab) {
      prefs.detail = true;
      if (!clip()) openClip(animations().clips[0]?.id, true);
      if (window.innerWidth <= ONE_COLUMN && !shell.hasAttribute('data-hide-left')) { foldedLibrary = true; foldLibrary(true); }
      showTab(tab ?? 'timeline');
    },
    place: () => (window.innerWidth <= ONE_COLUMN ? undefined : { centre: prefs.place === 'centre', toggle: () => { q<HTMLButtonElement>('[data-anim-place]').click(); render(); } }),
    rests: id => { const entity = entityOf(id), motions = entity && entityMotions(entity, manifestOf(entity))?.filter(motion => motion.kind === 'part' && motion.range); return motions?.length ? new Map(motions.map(motion => [motion.id, { rest: motion.rest ?? 0, title: motion.title ?? motion.id }])) : undefined; },
  });
  q<HTMLButtonElement>('[data-anim-to-steps]').onclick = () => {
    if (preview?.running) preview.pause();
    prefs.detail = false;
    prefs.tab = 'steps';
    savePrefs();
    const open = clip();
    stepsPane.show(open && !stepsRefusal(open) ? 'edit' : 'choose');
    const id = open && stepTarget(open);
    if (stepsPane.mode === 'edit' && id !== undefined && !editor.selectedIds.includes(id)) editor.select(id);
    seek(0);
    render();
  };
  const behavioursPane = mountBehaviours(q('[data-anim-pane="behaviours"]'), bench, () => { if (!preview?.running) play(); });
  const cyclePane = mountCycles(q('[data-anim-pane="cycle"]'), bench);
  const robotPane = mountRobot(q('[data-anim-pane="robot"]'), bench);
  const logicPane = mountLogic(q('[data-anim-pane="logic"]'), bench);
  const diagnostics = mountDiagnostics(q('[data-anim-pane="diagnostic"]'), bench, {
    playing: () => !editor.editing,
    paused: () => lab.session().paused,
    setPaused: value => lab.session().setPaused(value),
    step: () => lab.session().step(),
    setSpeed: factor => { testSpeed = factor; lab.session().setSpeed(factor); },
    speed: () => testSpeed,
    restart: () => { lab.restart(); sync(); },
    restartFrom: () => {
      // While the level plays, the open animation is read from the room being tested.
      const open = findClip(lab.session().world.room.animations, clipId);
      if (!open?.robotFrom) return 'Cette animation n’a pas de départ supposé : réglez-le dans le volet Robot.';
      const { position, heading } = robotStartOf(open, lab.session().world.room.spawn);
      lab.restart({ x: position[0], z: position[2], heading: heading * Math.PI / 180 });
      sync();
      return `Niveau relancé avec R-01 au départ supposé de « ${open.label} » (X ${tidy(position[0])} · Z ${tidy(position[2])}, cap ${tidy(heading)}°) : lancez l’animation comme en jeu, ou forcez son signal.`;
    },
    assumedStart: () => findClip((room() ?? lab.session().world.room).animations, clipId)?.robotFrom !== undefined,
    recording: () => take !== undefined,
    recorded: () => {
      if (!take?.samples.length) return undefined;
      const { samples } = take;
      // From the last restart of the level (its time went back): what will be written.
      let metres = 0;
      let first = 0;
      for (let index = 1; index < samples.length; index++) {
        if (samples[index]!.t < samples[index - 1]!.t) { metres = 0; first = index; continue; }
        metres += Math.hypot(samples[index]!.x - samples[index - 1]!.x, samples[index]!.z - samples[index - 1]!.z);
      }
      return { seconds: Math.max(0, samples.at(-1)!.t - samples[first]!.t), metres };
    },
    record: on => (on ? startRecording() : (void stopRecording(true), '')),
  }, tab => showTab(tab));

  const shownTab = (): Tab => (editor.editing ? prefs.tab : 'diagnostic');

  /** The whole animation in the width of the timeline, once per animation and per duration (the zoom is the author's otherwise). */
  function fitTimeline() {
    const open = clip();
    const key = open ? `${open.id}:${open.duration}` : '';
    if (key === fittedKey || prefs.tab !== 'timeline' || dockFolded() || !timelineCanvas.parentElement?.clientWidth) return;
    fittedKey = key;
    timeline.fit();
  }

  function renderTime() {
    for (const field of [timeInput, goTo]) if (document.activeElement !== field) field.value = tidy(time);
    if (!steps.root.hidden) steps.mark();
    if (inSteps()) stepsPane.mark();
  }
  /** An instant typed by the author: past the end, the play head stops there and says why. */
  function goToTime(seconds: number) {
    const current = clip();
    if (!current) return;
    if (preview?.running) preview.pause();
    seek(seconds);
    for (const field of [timeInput, goTo]) field.value = tidy(time);
    if (seconds > current.duration) report(`L’animation dure ${tidy(current.duration)} s : tête de lecture placée à la fin. Pour aller plus loin, allongez sa « Durée » (réglages de l’animation).`);
  }

  function renderTools() {
    const current = clip();
    const picked = [...selection.values()].some(items => items.size);
    for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-do]')) {
      const what = control.dataset.animDo!;
      control.disabled = !current || (what === 'paste' ? !clipboard : ['copy', 'duplicate', 'reverse', 'delete'].includes(what) ? !picked : false);
    }
  }

  /** Remarks of the diagnostic on a room, counted once per version of the document (the bar is drawn far more often). */
  let counted: { readonly room: Room; readonly count: number } | undefined;
  function remarkCount(of: Room) {
    if (counted?.room !== of) counted = { room: of, count: animationAdvice(of, robotBody(of)).length };
    return counted.count;
  }

  /** The animations of the character visited; the one just made, still empty, among them. */
  const visitClips = () => animations().clips.filter(item => item.id === clipId || (visit && movesCharacter(item, visit.subject)));

  function renderBar() {
    const editing = editor.editing;
    const current = clip();
    const clips = visit ? visitClips() : animations().clips;
    clipSelect.replaceChildren(...(clips.length ? clips.map(item => new Option(item.label, item.id, false, item.id === clipId)) : [new Option(editing ? 'Aucune animation' : 'Test du niveau', '')]));
    // Its name is cut in a narrow bar: the whole name on hover (ANIMER-6).
    clipSelect.title = `Animation ouverte : ${clips.find(item => item.id === clipId)?.label ?? 'aucune'}`;
    clipSelect.disabled = !editing || !clips.length;
    const running = preview?.running === true;
    for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-go]')) control.disabled = !editing || !current;
    const playButton = q<HTMLButtonElement>('[data-anim-go="play"]');
    playButton.innerHTML = icon(running ? 'pause' : 'play');
    playButton.setAttribute('aria-label', running ? 'Pause' : 'Lire');
    playButton.dataset.playing = String(running);
    const loop = q<HTMLButtonElement>('[data-anim-loop]');
    loop.disabled = !editing || !current;
    loop.setAttribute('aria-pressed', String(current !== undefined && current.loop !== 'none'));
    timeInput.disabled = !editing || !current;
    goTo.disabled = timeInput.disabled;
    q('[data-anim-duration]').textContent = `/ ${tidy(current?.duration ?? 0)} s`;
    renderTime();
    q<HTMLButtonElement>('[data-anim-new]').disabled = !editing;
    q<HTMLButtonElement>('[data-anim-clip-edit]').disabled = !editing || !current;
    q<HTMLInputElement>('[data-anim-autokey]').disabled = !editing || !current;
    const keyButton = q<HTMLButtonElement>('[data-anim-key]');
    keyButton.disabled = !editing || !current;
    keyButton.classList.toggle('is-waiting', waiting());
    q('[data-anim-cancel-pose]').hidden = !waiting();
    renderView();
    q<HTMLButtonElement>('[data-anim-preview-mode]').disabled = !editing;
    q<HTMLSelectElement>('[data-anim-speed]').disabled = !editing;
    shell.toggleAttribute('data-anim-posing', editing && waiting());
    const tab = shownTab();
    // How many remarks wait in the diagnostic: said on its tab, whatever pane is shown.
    const remarks = remarkCount(room() ?? lab.session().world.room);
    for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-tab]')) {
      if (control.dataset.animTab === 'diagnostic') {
        if (remarks) control.dataset.count = String(remarks); else delete control.dataset.count;
        control.setAttribute('aria-label', remarks ? `Diagnostic, ${remarks} remarque${remarks > 1 ? 's' : ''}` : 'Diagnostic');
      }
      const chosen = control.dataset.animTab === tab;
      control.setAttribute('aria-selected', String(chosen));
      control.tabIndex = chosen ? 0 : -1;
      control.disabled = !editing && control.dataset.animTab !== 'diagnostic';
    }
    for (const pane of dock.querySelectorAll<HTMLElement>('[data-anim-pane]')) pane.hidden = pane.dataset.animPane !== tab;
    // « + Piste » lists what the registry and the behaviour library offer: nothing is written per property here.
    const group = (label: string, options: (readonly [string, string])[]) => {
      const node = el('optgroup', { label });
      node.append(...options.map(([value, text]) => new Option(text, value)));
      return node;
    };
    addSelect.replaceChildren(new Option('+ Piste…', ''),
      group('Clés sur les objets sélectionnés', propertyIds.filter(id => properties[id].keyframes).map(id => [`keys:${id}`, properties[id].label] as const)),
      group('Comportement sur les objets sélectionnés', behaviours.map(item => [`behaviour:${item.id}`, `${item.category} · ${item.label}`] as const)),
      group('Séquence', [['events', 'Événements (sons, lancements, attentes)'], ['signal:boolean', 'Signal oui/non vers les objets'], ['signal:number', 'Signal nombre vers les objets'], ['sub', 'Sous-séquence (une autre animation)']]),
      group('Cinématique', [['camera', 'Caméra (plans)'], ['robot', 'Robot R-01 (actions)']]));
    addSelect.disabled = !editing || !current;
    renderTools();
  }

  function renderHeads() {
    heads.replaceChildren(goToField);
    steps.render(visit?.subject !== undefined);
    gestureSteps.render(gestureOpen(), robotPane.gestures.at.key);
    const current = room();
    const conflicts = current && clipId ? trackConflicts(current, clipId, bench.entityLabel) : undefined;
    for (const item of rows()) {
      if (item.kind === 'group') {
        const fold = button(`${item.collapsed ? '▸' : '▾'} ${item.name}`, () => { if (item.collapsed) folded.delete(item.name); else folded.add(item.name); renderHeads(); timeline.invalidate(); }, 'Replier ou déplier ce groupe de pistes');
        fold.className = 'anim-head anim-head-group';
        fold.setAttribute('aria-expanded', String(!item.collapsed));
        heads.append(fold);
        continue;
      }
      const current = item.track;
      const line = el('div', { className: `anim-head${current.id === activeTrack ? ' is-active' : ''}${current.enabled ? '' : ' is-muted'}` });
      line.dataset.animTrack = current.id;
      line.dataset.type = current.type;
      const flag = (label: string, glyph: Parameters<typeof icon>[0], pressed: boolean, title: string, change: (track: AnimationTrack) => AnimationTrack) => {
        const node = button('', () => changeClip(open => updateTrack(open, current.id, change)), title);
        node.innerHTML = icon(glyph);
        node.className = 'anim-flag has-icon';
        node.setAttribute('aria-label', label);
        node.setAttribute('aria-pressed', String(pressed));
        return node;
      };
      const without = (source: AnimationTrack, key: 'solo' | 'locked') => { const rest = { ...source }; delete rest[key]; return rest; };
      // Two tracks may write the same property: the name says whose, and what kind of track it is.
      const targeted = current.type === 'keys' || current.type === 'behaviour';
      // A named track of keys says what it moves (ANIMER-3: « AGV de l’atelier · Déplacement »).
      const whose = !targeted ? '' : current.label ? (current.type === 'keys' ? (current.property === 'model.part' ? 'Articulation' : properties[current.property].label) : '') : current.targets.length === 1 ? bench.entityLabel(current.targets[0]!) : `${current.targets.length} objets`;
      const name = button(trackTitle(current), () => {
        setTrack(current.id);
        // Its object is chosen in the view too (ANIMER-3): the view and the inspector act on it at once.
        const targets = current.type === 'keys' || current.type === 'behaviour' ? current.targets : [];
        if (targets[0] && entityOf(targets[0]) && !bench.selected().some(entity => targets.includes(entity.id))) editor.select(targets[0]);
      },
        targeted ? `${current.type === 'behaviour' ? `Comportement « ${findBehaviour(current.behaviour)?.label ?? current.behaviour} »` : 'Clés'} · ${current.targets.map(bench.entityLabel).join(', ')}` : trackTitle(current));
      name.className = 'anim-head-name';
      // Under a group named after its object, the object is not said again.
      if (whose && whose !== current.group) name.append(el('small', {}, ` · ${whose}`));
      line.append(
        // Icons, not letters (ANIMER-2b): an open eye plays, a crossed one is muted.
        flag('Muette', current.enabled ? 'eye' : 'eyeOff', !current.enabled, current.enabled ? 'La piste joue. Clic : la rendre muette (gardée, mais ne joue pas)' : 'Muette : la piste est gardée mais ne joue pas. Clic : la refaire jouer', source => ({ ...source, enabled: !source.enabled })),
        flag('Solo', 'solo', current.solo === true, 'Solo : seules les pistes solo jouent', source => (source.solo ? without(source, 'solo') : { ...source, solo: true })),
        flag('Verrou', 'lock', current.locked === true, 'Verrouillée : la piste ne se modifie plus', source => (source.locked ? without(source, 'locked') : { ...source, locked: true })),
        name,
      );
      const clash = conflicts?.get(current.id);
      if (clash) {
        // Another track writes the same property: said where the author looks, not only in Diagnostic.
        const mark = button('!', () => showTab('diagnostic'), `${clash.join('\n')}\nClic : ouvrir le diagnostic.`);
        mark.className = 'anim-flag anim-conflict';
        mark.dataset.animConflict = String(clash.length);
        mark.setAttribute('aria-label', `Conflit d’écriture : ${clash.join(' ')}`);
        line.append(mark);
      }
      if (current.type !== 'behaviour' && current.type !== 'sub') {
        const add = button('◆', () => addItemAt(current.id, time), 'Ajouter une clé ou un élément à la tête de lecture');
        add.className = 'anim-flag';
        add.dataset.animAddItem = '';
        add.disabled = current.locked === true;
        line.append(add);
      }
      heads.append(line);
    }
    // No track yet (ANIMER-7): the ways to make one, where the tracks will be.
    if (clip() && !clip()!.tracks.length) {
      const empty = hint(visit?.subject !== undefined ? 'Une ligne par pièce de son corps, dès qu’elle bouge.' : 'Aucune piste. Déplacez un objet dans la vue puis « Poser une clé », ou choisissez-le puis ◆ à côté d’une propriété (colonne de droite) ou un comportement. « + Piste… » ajoute une piste vide.');
      empty.classList.add('anim-heads-empty');
      empty.dataset.animNoTrack = '';
      heads.append(empty);
    }
    heads.style.minHeight = `${RULER + Math.max(1, rows().length) * ROW + 4}px`;
  }

  let lastTab: string | undefined;
  function render() {
    if (!on) return;
    budget.refresh();
    renderBar();
    renderHeads();
    timeline.invalidate();
    inspector.render();
    library.render();
    const tab = shownTab();
    fitTimeline();
    // A first target, another object, a robot track: what the animation shows changed, the view follows.
    if (editor.editing && subjectKey() !== framedKey) {
      const animated = (key = '') => key.slice(0, key.lastIndexOf('|'));
      if (pressedView && animated(subjectKey()) === animated(framedKey)) framedKey = subjectKey();
      else applyView();
    }
    // A gesture being made is shown on R-01 by the pane « Robot »: leaving the pane puts the robot
    // at rest (once: a gesture the previewed clip plays meanwhile is not cut).
    if (tab !== 'robot' && lastTab === 'robot') robotPane.rest();
    lastTab = tab;
    dock.toggleAttribute('data-anim-simple', tab === 'steps');
    if (tab === 'steps') stepsPane.render();
    if (tab === 'steps') shell.dataset.animSimple = stepsPane.mode; else delete shell.dataset.animSimple;
    if (tab === 'behaviours') behavioursPane.render();
    else if (tab === 'cycle') cyclePane.render();
    else if (tab === 'robot') robotPane.render();
    else if (tab === 'logic') logicPane.render();
    else if (tab === 'diagnostic') diagnostics.render();
    cameraTool.refresh();
    drawGuides();
    dock.dataset.animGesture = gestureOpen() ? fine ? 'fine' : 'steps' : npcVisit() ? clip() ? detail ? 'fine' : 'steps' : 'none' : robotVisit() && !clip() ? 'none' : '';
    watched?.();
  }

  /** Follows the editor: document, selection, mode (edit or test) and session may have changed. */
  function sync() {
    if (!on) return;
    const editing = editor.editing;
    const current = room();
    const session = lab.session();
    // Back to editing some other way than « Arrêter et écrire »: the recording is dropped, and said.
    if (editing && take) {
      cancelRecording();
      report('Enregistrement du trajet abandonné : rien n’est écrit.');
    }
    if (shell.dataset.animate !== (editing ? 'edit' : 'test')) {
      shell.dataset.animate = editing ? 'edit' : 'test';
      testOpen = false;
      applyLayout();
      editor.refreshAids();
    }
    viewBar.hidden = !editing;
    if (current !== shownRoom || session !== attached || editing !== wasEditing) {
      shownRoom = current;
      wasEditing = editing;
      if (editing && current) {
        if (!findClip(current.animations, clipId)) { clipId = visit?.subject !== undefined || inSteps() ? undefined : (visit ? visitClips() : current.animations?.clips ?? [])[0]?.id; time = 0; pending.clear(); cameraDraft = undefined; }
        const open = clip();
        if (!findTrack(open, activeTrack)) activeTrack = undefined;
        time = Math.min(time, open?.duration ?? 0);
        for (const [id, items] of selection) {
          const count = timedItems(findTrack(open, id) ?? { id: '', type: 'events', enabled: true, events: [] } as unknown as AnimationTrack).length;
          for (const index of items) if (index >= count) items.delete(index);
          if (!items.size) selection.delete(id);
        }
        if (cameraDraft && [cameraDraft.follow, cameraDraft.ride].some(id => id !== undefined && id !== 'robot' && !current.entities.some(entity => entity.id === id))) cameraDraft = undefined;
        for (const id of [...pending.keys()]) if (!current.entities.some(entity => entity.id === id)) pending.delete(id);
        editor.setPose(hooks);
        // A setting changed while the preview played: it goes on from the same instant, with the new value.
        const resume = preview?.running === true && !waiting();
        // The step chosen may have moved, or come back with Ctrl+Z: the view shows it where it is now.
        if (stepping() && !resume) time = stepsPane.time() ?? time;
        rebuildPreview();
        if (resume && preview && clip()) {
          preview.play(clipId!, prefs.mode);
          wasRunning = true;
        }
        clearInterval(poll);
        poll = 0;
      } else {
        forgetLive();
        // The level plays: the same panel reads the game's engine, and the test tools act on the real simulation.
        preview = undefined;
        attached = session;
        pending.clear();
        cameraDraft = undefined;
        const engine = session.world.animation;
        if (engine) engine.tracing = true;
        message.textContent = 'Le niveau joue : pause, tick par tick, signaux forcés et état des animations ci-dessous. « Éditer » revient à l’atelier.';
        message.title = message.textContent;
        session.setSpeed(testSpeed);
        // A test panel has no simulation step of its own to follow: it reads the state a few times a second.
        if (!poll) poll = window.setInterval(() => { if (lab.session() !== attached) sync(); else if (!dock.hidden && !dockFolded()) diagnostics.tick(); }, 250);
      }
    }
    render();
  }

  // ---- Controls ---------------------------------------------------------------------------------
  const { signal } = lifetime;
  clipSelect.onchange = () => openClip(clipSelect.value || undefined);
  // The animation's own settings live at the bottom of the right column: this button, next to the
  // open animation, unfolds them and brings them into view (ANIMER-1).
  q<HTMLButtonElement>('[data-anim-clip-edit]').onclick = () => {
    const settings = inspectorRoot.querySelector<HTMLDetailsElement>('[data-anim-clip-settings]');
    if (!settings) return;
    settings.open = true;
    settings.scrollIntoView({ block: 'nearest' });
    settings.querySelector<HTMLInputElement>('[data-key="clip.label"]')?.focus();
  };
  q<HTMLButtonElement>('[data-anim-new]').onclick = () => {
    const current = room();
    if (!current) return;
    if (animations().clips.length >= ANIMATION_LIMITS.clips) return report(`Un niveau a au plus ${ANIMATION_LIMITS.clips} animations.`);
    const made = newClip(current.animations, visit ? `Mouvement ${visitClips().length + 1} · ${visit.subject === undefined ? 'R-01' : entityOf(visit.subject)?.label ?? visit.subject}`.slice(0, 60) : `Animation ${animations().clips.length + 1}`);
    // What to do next, said for what is chosen now (ANIMER-7): no « Sélectionnez un objet » with one chosen.
    const picked = bench.selected();
    const next = picked.length
      ? `${picked.length === 1 ? `« ${picked[0]!.label} » est choisi` : `${picked.length} objets sont choisis`} : à déplacer dans la vue, puis « Poser une clé », ou ◆ à côté d’une propriété (à droite).`
      : 'Déplacez un objet dans la vue puis « Poser une clé », ou ouvrez l’onglet « Comportements ».';
    if (changeAnimations(addClip(current.animations, made), `« ${made.label} » créée. ${next}`)) openClip(made.id);
  };
  for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-go]')) {
    control.onclick = () => {
      const current = clip();
      if (!current) return;
      const go = control.dataset.animGo;
      if (go === 'play') return play();
      if (go === 'stop') return stop();
      if (preview?.running) preview.pause();
      if (go === 'forward' && preview && !waiting()) {
        // A real simulation step: events fire and waits hold, exactly as in play.
        preview.stepOnce(current.id, prefs.mode);
        const state = preview.state(current.id);
        time = round3(Math.min(current.duration, state?.time ?? time));
        showCamera();
        render();
        return;
      }
      seek(go === 'start' ? 0 : go === 'end' ? current.duration : go === 'prev' ? neighbourTime(current, time, -1) : go === 'next' ? neighbourTime(current, time, 1) : time + (go === 'back' ? -TICK_SECONDS : TICK_SECONDS));
    };
  }
  q<HTMLButtonElement>('[data-anim-loop]').onclick = () => changeClip(current => ({ ...current, loop: current.loop === 'none' ? 'loop' : 'none' }));
  for (const field of [timeInput, goTo]) field.onchange = () => { if (Number.isFinite(field.valueAsNumber)) goToTime(field.valueAsNumber); };
  q<HTMLSelectElement>('[data-anim-speed]').onchange = event => {
    speed = Number((event.target as HTMLSelectElement).value) || 1;
    if (preview) preview.speed = speed;
    if (live) live.speed = speed;
  };
  const modeToggle = q<HTMLButtonElement>('[data-anim-preview-mode]');
  modeToggle.setAttribute('aria-pressed', String(prefs.mode === 'synchronised'));
  modeToggle.onclick = () => {
    prefs.mode = prefs.mode === 'synchronised' ? 'isolated' : 'synchronised';
    modeToggle.setAttribute('aria-pressed', String(prefs.mode === 'synchronised'));
    report(prefs.mode === 'synchronised' ? 'Aperçu synchronisé : les animations qui démarrent avec le niveau jouent aussi.' : 'Aperçu isolé : seule l’animation ouverte joue.');
    savePrefs();
    if (editor.editing) rebuildPreview();
    render();
  };
  q<HTMLInputElement>('[data-anim-autokey]').onchange = event => { autoKey = (event.target as HTMLInputElement).checked; };
  q<HTMLButtonElement>('[data-anim-key]').onclick = () => { keyPending(); };
  q<HTMLButtonElement>('[data-anim-cancel-pose]').onclick = cancelPose;
  viewSelect.onchange = () => setView(viewSelect.value);
  viewBar.querySelector<HTMLButtonElement>('[data-anim-reframe]')!.onclick = () => { applyView(); report(prefs.view === 'selection' && editor.selectedIds.length ? 'Vue replacée sur l’objet choisi.' : 'Vue replacée sur l’animation ouverte.'); };
  const tabButtons = [...dock.querySelectorAll<HTMLButtonElement>('[data-anim-tab]')];
  const budget = mountBudget(q<HTMLButtonElement>('[data-anim-budget]'), room, () => showTab('diagnostic'));
  function showTab(tab: Tab) {
    // Its stop button leaves with the pane: so does the run.
    if (tab !== 'cycle') setLive(false);
    awaiting = false;
    prefs.tab = tab;
    if (dockFolded()) setCollapsed(false);
    savePrefs();
    render();
    if (tab === 'timeline') timeline.invalidate();
  }
  function openCycle(id: string) {
    editor.select(id);
    showTab('cycle');
    dock.querySelector(`[data-cycle-row="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  for (const control of tabButtons) {
    control.onclick = () => { prefs.detail = true; showTab(control.dataset.animTab as Tab); };
    control.addEventListener('keydown', event => {
      const index = tabButtons.indexOf(control);
      const next = event.key === 'ArrowRight' ? (index + 1) % tabButtons.length : event.key === 'ArrowLeft' ? (index + tabButtons.length - 1) % tabButtons.length : -1;
      if (next < 0 || tabButtons[next]!.disabled) return;
      event.preventDefault();
      tabButtons[next]!.focus();
      tabButtons[next]!.click();
    }, { signal });
  }
  addSelect.onchange = () => {
    const choice = addSelect.value;
    addSelect.value = '';
    if (choice) addTrackOf(choice);
  };
  for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-do]')) control.onclick = () => act(control.dataset.animDo!);
  const snapSelect = q<HTMLSelectElement>('[data-anim-snap]');
  snapSelect.value = SNAPS.find(([value]) => Math.abs(Number(value) - prefs.snap) < 1e-6)?.[0] ?? '0.05';
  snapSelect.onchange = () => { prefs.snap = Number(snapSelect.value) || 0; savePrefs(); };

  // Place of the view, heights of the view and of the dock, remembered on this machine.
  const grip = q('[data-anim-resize]');
  /** « Personnages » puts a bar of its own right under the view: the dock grows by as much. */
  const underBar = q('[data-anim-under]');
  let underHeight = 0;
  const underWatch = new ResizeObserver(() => { const height = underBar.offsetHeight; if (height !== underHeight) { underHeight = height; if (on) applyLayout(); } });
  underWatch.observe(underBar);
  const applyLayout = () => {
    // What stands above is measured, not assumed: the Studio's top bar wraps on a narrow window,
    // and the whole mode must still end inside it (12 px: the page's foot).
    const top = Math.round(body.getBoundingClientRect().top + window.scrollY);
    // 22: the page’s foot and the Lab’s own bar, which covered the last line (LIENS-13).
    const available = Math.max(VIEW_MIN + DOCK_MIN, window.innerHeight - top - 22);
    // While the level plays the view comes first: the dock only carries the test tools.
    // « Personnages », no movement open: the character has nearly all the room.
    const share = visit?.subject !== undefined && !clip() ? SHARE.min : editor.editing ? prefs.share : Math.min(prefs.share, 0.34);
    // While editing, the view stands in the inspector unless the author wants it over the timeline.
    // A window of one column has no inspector beside the timeline: the view keeps its place there.
    const stacked = window.innerWidth <= ONE_COLUMN;
    const side = editor.editing && prefs.place === 'side' && !stacked;
    viewPlace.set(side ? 'side' : 'centre');
    shell.toggleAttribute('data-anim-side', side);
    const dockHeight = side ? available : dockFolded() ? 46 : npcVisit() && !(clip() && detail) ? (clip() ? 196 : 44) + underHeight : robotVisit() && !clip() && !(fine && gestureOpen()) ? gestureOpen() ? 196 : 44 : Math.max(DOCK_MIN, Math.min(available - VIEW_MIN - 6, Math.round(available * share)));
    shell.style.setProperty('--anim-dock', `${dockHeight}px`);
    shell.style.setProperty('--anim-view', `${available - dockHeight - 6}px`);
    shell.style.setProperty('--anim-all', `${available}px`);
    dock.dataset.collapsed = String(dockFolded());
    // Three columns (NL-4, q. 580): the settings keep the whole height, unless the author widens the panel.
    // Under 1280 px the middle column is too narrow for the timeline: the panel keeps the width.
    const forced = window.innerWidth < WIDE_BELOW;
    shell.toggleAttribute('data-anim-wide', !side && (prefs.wide || forced));
    const wide = q<HTMLButtonElement>('[data-anim-wide]');
    wide.setAttribute('aria-pressed', String(prefs.wide || forced));
    wide.disabled = forced;
    wide.hidden = side;
    grip.hidden = side;
    const placeButton = q<HTMLButtonElement>('[data-anim-place]');
    placeButton.hidden = !editor.editing || stacked || visit !== undefined;
    placeButton.setAttribute('aria-pressed', String(!side));
    placeButton.setAttribute('aria-label', 'Vue 3D au centre');
    placeButton.title = side ? 'Montrer la vue 3D au centre, au-dessus des animations' : 'Remettre la vue 3D dans l’inspecteur : les animations prennent tout le centre';
    wide.setAttribute('aria-label', prefs.wide ? 'Rétrécir le panneau' : 'Élargir le panneau');
    const collapse = q<HTMLButtonElement>('[data-anim-collapse]');
    collapse.hidden = editor.editing;
    collapse.innerHTML = icon(dockFolded() ? 'up' : 'down');
    collapse.setAttribute('aria-pressed', String(dockFolded()));
    collapse.setAttribute('aria-label', dockFolded() ? 'Déplier le panneau' : 'Replier le panneau');
    timeline.invalidate();
    return available;
  };
  function setCollapsed(value: boolean) {
    if (!editor.editing) testOpen = !value;
    applyLayout();
  }
  q<HTMLButtonElement>('[data-anim-collapse]').onclick = () => setCollapsed(!dockFolded());
  q<HTMLButtonElement>('[data-anim-wide]').onclick = () => { prefs.wide = !prefs.wide; savePrefs(); applyLayout(); };
  q<HTMLButtonElement>('[data-anim-place]').onclick = () => {
    prefs.place = prefs.place === 'side' ? 'centre' : 'side';
    savePrefs();
    applyLayout();
    applyView();
  };
  const clampShare = (value: number) => Math.max(SHARE.min, Math.min(SHARE.max, value));
  grip.addEventListener('pointerdown', event => {
    if (dockFolded()) return;
    grip.setPointerCapture(event.pointerId);
    const startY = event.clientY;
    const startShare = prefs.share;
    const available = applyLayout();
    const move = (moveEvent: PointerEvent) => { prefs.share = clampShare(startShare + (startY - moveEvent.clientY) / available); applyLayout(); };
    grip.addEventListener('pointermove', move, { signal });
    grip.addEventListener('pointerup', () => { grip.removeEventListener('pointermove', move); savePrefs(); }, { once: true, signal });
  }, { signal });
  // Double click on the edge (ANIMER-4): the panel takes the height its content needs (the tracks
  // of the open animation, or the open tab), the view gets the rest.
  grip.addEventListener('dblclick', () => {
    if (dockFolded()) return;
    const available = applyLayout();
    const now = dock.getBoundingClientRect().height;
    const tracks = q('.anim-tracks');
    const pane = dock.querySelector<HTMLElement>('.anim-pane:not([hidden])');
    const extra = prefs.tab === 'timeline'
      ? RULER + Math.max(1, rows().length) * ROW + 8 - tracks.clientHeight
      : pane ? pane.scrollHeight - pane.clientHeight : 0;
    prefs.share = clampShare((now + extra) / available);
    savePrefs();
    applyLayout();
    report(`Panneau ajusté à son contenu (${Math.round(prefs.share * 100)} % de la hauteur). Glisser le bord pour le régler à la main.`);
  }, { signal });
  grip.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    prefs.share = clampShare(prefs.share + (event.key === 'ArrowUp' ? 0.04 : -0.04));
    savePrefs();
    applyLayout();
  }, { signal });
  window.addEventListener('resize', () => { if (on) applyLayout(); }, { signal });
  // The Studio's top bar changes height by itself (fewer buttons while the level plays, a wrap on
  // a narrow window): the heights below follow it.
  const topWatch = new ResizeObserver(() => { if (on) applyLayout(); });
  const topBar = host.querySelector<HTMLElement>('.studio-top');
  if (topBar) topWatch.observe(topBar);

  // A virtual camera where the editor's camera stands is not drawn: the guides follow the view once it has moved.
  let guideTimer = 0;
  const laterGuides = () => {
    if (!on || !animations().cameras.length || !prefs.aids.cameras) return;
    clearTimeout(guideTimer);
    guideTimer = window.setTimeout(() => { if (on) drawGuides(); }, 150);
  };
  stage.addEventListener('pointerup', laterGuides, { signal });
  stage.addEventListener('wheel', laterGuides, { signal, passive: true });
  const stopWatching = editor.onChange(() => sync());
  const modeWatch = new MutationObserver(() => sync());
  modeWatch.observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });
  const leftTab = host.querySelector<HTMLButtonElement>('[data-left-tab="animations"]')!;

  let foldedLibrary = false;
  /** Height of the panel in « Personnages »: the character comes first. */
  let visitShare = 0.5;
  const foldLibrary = (hidden: boolean) => {
    shell.toggleAttribute('data-hide-left', hidden);
    host.querySelector<HTMLButtonElement>('[data-toggle-panel="left"]')?.setAttribute('aria-pressed', String(!hidden));
  };

  async function setOn(value: boolean, as?: AnimationVisit) {
    if (value === on) return;
    if (value) {
      visit = as;
      prefs = as ? { ...defaults(), place: 'centre', share: visitShare, snap: ownPrefs.snap, sounds: ownPrefs.sounds, tab: as.subject === undefined ? 'robot' : 'timeline', view: as.subject === undefined ? 'robot' : 'selection', aids: { paths: true, pivots: false, ghosts: false, cameras: false } } : ownPrefs;
      if (as) clipId = undefined;
      // The mode edits the room: it opens the editor when the level was playing.
      if (!editor.editing) await editor.edit();
      on = true;
      if (as) dock.dataset.animVisit = as.subject === undefined ? 'robot' : 'npc';
      else toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      inspectorRoot.hidden = false;
      const session = lab.session();
      cameraBefore = { focus: session.edit.focusPoint ? [...session.edit.focusPoint] : undefined, orbit: { ...session.orbit } };
      // A room without any animation opens on the ready-made behaviours: the shortest way to a first one.
      const opening = room();
      if (as && opening) {
        // A character shows its face, three-quarter.
        const front = as.subject === undefined ? robotObject(opening) ?? entityOf(robotObjectId(opening)) : entityOf(as.subject);
        if (front) session.orbit = { ...session.orbit, yaw: frontYaw(front) + 0.6 };
      }
      // … or on the cycles, when machines or vehicles already move by themselves (LOGIQUE-1).
      const chosen = selected().length > 0;
      if (!as && !prefs.detail) { prefs.tab = 'steps'; stepsPane.show('choose'); }
      else if (!as && !opening?.animations?.clips.length) prefs.tab = opening && motionCycles(opening).length ? 'cycle' : 'behaviours';
      // CHOIX-30: opened for the first time with no object chosen: what is offered is for the object to choose.
      else if (!as && !chosen && clipId === undefined) { prefs.tab = 'behaviours'; awaiting = true; }
      shownRoom = undefined;
      wasEditing = undefined;
      // CHOIX-30: an animation starts from an object: the list of objects first, the animations beside it.
      if (!as) (chosen ? leftTab : host.querySelector<HTMLButtonElement>('[data-left-tab="tree"]') ?? leftTab).click();
      // Very narrow window: the library folds so the view keeps some width. Its edge button
      // brings it back; the user's own choice of panels is not rewritten.
      // By steps on a phone, the list of objects stands over the animations instead (docs/248).
      foldedLibrary = !as && window.innerWidth < 1100 && !(prefs.tab === 'steps' && window.innerWidth <= ONE_COLUMN) && !shell.hasAttribute('data-hide-left');
      if (foldedLibrary) foldLibrary(true);
      sync();
      applyLayout();
      applyView();
      fitTimeline();
      if (as) return tell(clip() || as.subject === undefined ? '' : 'Créez un mouvement (+), ou partez d’un geste tout fait, à gauche.');
      if (prefs.tab === 'steps') return tell('');
      tell(clip() ? '' : foldedLibrary ? 'Mode « Animer » : la bibliothèque est repliée (bouton du bord gauche). Créez une animation (+) ou choisissez un comportement.'
        : chosen ? 'Mode « Animer » : choisissez un comportement pour cet objet, ou créez une animation à gauche (+).'
          : 'Mode « Animer » : choisissez l’objet à animer, à gauche ou dans la vue. « Comportements » montre ce qu’il peut faire. R-01, une caméra : onglet « Animations ».');
      return;
    }
    if (foldedLibrary && shell.hasAttribute('data-hide-left')) foldLibrary(false);
    foldedLibrary = false;
    robotPane.rest();
    cancelRecording();
    on = awaiting = false;
    forgetLive();
    clearInterval(poll);
    poll = 0;
    if (preview?.running) preview.pause();
    pending.clear();
    forced.clear();
    looking = undefined;
    cameraView = false;
    preview = undefined;
    cameraDraft = undefined;
    cameraTool.leave();
    const session = lab.session();
    if (editor.editing) {
      session.edit.guides([]);
      session.edit.camera(undefined);
      session.edit.animation();
      editor.setPose(undefined);
      // The editor gets its camera back where the author had left it.
      if (cameraBefore) {
        if (cameraBefore.focus) session.edit.focus(cameraBefore.focus);
        session.orbit = cameraBefore.orbit;
      }
    } else {
      // Signals forced by the test tools never outlive the mode.
      for (const key of [...session.world.forcedSignals.keys()]) session.world.force(key, undefined);
      session.setSpeed(1);
    }
    cameraBefore = undefined;
    attached = undefined;
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    inspectorRoot.hidden = true;
    viewBar.hidden = true;
    viewPlace.set('centre');
    delete shell.dataset.animate;
    delete shell.dataset.animSimple;
    delete dock.dataset.animVisit;
    if (visit) visitShare = prefs.share;
    visit = undefined;
    prefs = ownPrefs;
    editor.refreshAids();
    shell.removeAttribute('data-anim-posing');
    shell.removeAttribute('data-anim-wide');
    shell.removeAttribute('data-anim-side');
    for (const name of ['--anim-dock', '--anim-view', '--anim-all']) shell.style.removeProperty(name);
    if (leftTab.getAttribute('aria-selected') === 'true') host.querySelector<HTMLButtonElement>('[data-left-tab="catalog"]')!.click();
    message.textContent = '';
  }

  return {
    get on() { return on; },
    /** Turns the mode on or off (the header button « Animer »). */
    toggle: () => setOn(!on),
    setOn: (value: boolean) => setOn(value),
    /** « Personnages »: opens on one character (undefined: R-01) and its first animation; again for another one. */
    async visit(as: AnimationVisit, clipOf?: string) {
      if (on && (!visit || visit.subject !== as.subject)) await setOn(false);
      if (!on) await setOn(true, as);
      // Of another character, the atelier chooses the movement shown.
      openClip(clipOf);
    },
    /** A new empty animation, opened. */
    create: () => q<HTMLButtonElement>('[data-anim-new]').click(),
    /** Lire ou mettre en pause. */
    play,
    /** Plays a clip of `shown`, once, over what is open: nothing is written (« Personnages », a gesture tried). */
    demo(shown: Room, id: string) {
      if (!on || !editor.editing) return;
      setLive(false);
      if (!demoing) demoFrom = time;
      preview?.pause();
      preview = new AnimationPreview(shown, robotStart());
      preview.speed = speed;
      lab.session().edit.animation(preview.engine, onTick);
      preview.play(id, 'isolated');
      wasRunning = demoing = true;
    },
    /** The gestures of R-01, shown and tried on it alone. */
    gestures: {
      open(id: string | undefined, key?: number) {
        if (!on) return;
        reframed(() => { robotPane.gestures.open(id, key); if (clip()) openClip(undefined); else { applyLayout(); render(); } });
      },
      get at() { return robotPane.gestures.at; },
      partAt: (x: number, y: number) => robotPane.gestures.partAt(x, y),
      demo: (gesture: RobotGesture) => { if (on) robotPane.gestures.demo(gesture); },
      react: (mood: MoodId) => { if (on) reframed(() => robotPane.gestures.react(mood)); },
      stand: (shape: RobotModeId | undefined) => { if (on) reframed(() => robotPane.gestures.stand(shape)); },
      pose: (gesture: RobotGesture, key: number) => { if (on) robotPane.gestures.pose(gesture, key); },
      /** Told after each drawing of the panel: the key shown may have changed. */
      watch: (told: (() => void) | undefined) => { watched = told; },
    },
    /** The character tried in the level that runs (`run`), seen from where both it and R-01 are in sight; none: it is over. */
    stage(run: LiveRun | undefined, ended: () => void = () => undefined, seen?: { readonly at: readonly [number, number, number]; readonly wide: number }) {
      if (!on || !editor.editing) return;
      setLive(false);
      if (!run) return;
      if (demoing) rebuildPreview();
      setLive(true, run);
      if (live !== run) return;
      staged = { run, ended };
      const session = lab.session();
      if (seen) { session.edit.focus([...seen.at]); session.orbit = { ...session.orbit, distance: seen.wide, pitch: 0.42 }; }
    },
    /** The view goes with a character that travels. */
    look: (at: readonly [number, number, number]) => { if (on) lab.session().edit.focus([...at]); },
    /** The view on the character again. */
    reframe: () => { if (on) applyView(); },
    /** The picking ray under a point of the page, and the sliders of a part of the body opened. */
    ray: (x: number, y: number) => lab.session().edit.ray(x, y),
    body: (group: string) => on && inspector.body(group),
    /** One line under the steps, in place of the advice there. */
    say(text: string) { tell(text); message.toggleAttribute('data-said', true); },
    /** What « Personnages » shows right under the view; undefined: nothing. */
    under(content: HTMLElement | undefined) { underBar.replaceChildren(...(content ? [content] : [])); underBar.hidden = !content; },
    /** No animation open: the character as it stands. */
    close: () => { if (on) openClip(undefined); },
    get visiting() { return visit !== undefined; },
    /** The animation open. */
    get clip() { return clipId; },
    /** Opens a clip of the room (deep links from the inspector of a controller, tests). */
    open(id: string) {
      if (!on) return;
      // A platform's route (lot PF-5): its points in the library, the sheet's own editor.
      // The cycle of a machine or of a vehicle (LOGIQUE-1): its steps in the pane « Cycles ».
      if (id.startsWith('~c')) { openCycle(id.slice(2)); return; }
      if (id.startsWith('~p')) {
        routeOpen = id.slice(2);
        leftTab.click();
        render();
        return;
      }
      openClip(id);
    },
    dispose() {
      void setOn(false);
      stopWatching();
      modeWatch.disconnect();
      topWatch.disconnect();
      underWatch.disconnect();
      lifetime.abort();
      clearTimeout(inspectorTimer);
      clearTimeout(guideTimer);
      timeline.dispose();
      cameraTool.dispose();
      budget.dispose();
      for (const fields of paletteFields) fields.dispose();
      dock.replaceChildren();
      viewPlace.dispose();
      viewBar.remove();
      libraryRoot.replaceChildren();
      inspectorRoot.replaceChildren();
    },
  };
}

export type AnimationEditor = ReturnType<typeof mountAnimationEditor>;

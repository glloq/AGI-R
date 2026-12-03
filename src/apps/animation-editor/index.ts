import './animation-editor.css';
import { behaviour as findBehaviour, behaviours } from '../../content/animation/behaviours';
import {
  addCamera, addClip, addItem, addTrack, copyItems, deleteItems, duplicateItems, findClip, findTrack, freshId, itemAt, keyPose, moveItems, neighbourTime, newClip, pasteItems,
  poseTrack, reverseItems, timedItems, trackId, trackTitle, updateClip, updateTrack, type ItemClipboard, type ItemSelection,
} from '../../content/animation/edit';
import { properties, propertyIds, type AnimationValue, type PropertyId } from '../../content/animation/properties';
import { ANIMATION_LIMITS, type AnimationClip, type AnimationEvent, type Animations, type AnimationTrack, type RobotAction, type TrackOf } from '../../content/animation/schema';
import type { Entity, Room } from '../../content/room';
import { TICK_SECONDS } from '../../core/clock';
import { trackValueAt } from '../../runtime/animation/compile';
import type { CameraPose } from '../../runtime/animation/engine';
import type { EditLight } from '../../rendering/view';
import { button, el } from '../dom';
import { icon } from '../icons';
import type { PoseHooks } from '../sandbox-editor';
import { spoken, tidy } from './fields';
import { buildGuides } from './guides';
import { mountInspector } from './inspector';
import { mountLibrary } from './library';
import { mountBehaviours, mountDiagnostics, mountLogic } from './panes';
import { AnimationPreview, type PreviewMode } from './preview';
import { ROW, RULER, Timeline, type TimelineRow } from './timeline';
import type { Aid, Editor, Session, Workbench } from './workbench';
import { trackConflicts } from './conflicts';
import { mountBudget } from './budget';

/** What the Lab gives the animation mode: its editor, its running session and a way to replay the room. */
export interface AnimationEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
  /** Plays the room again from its start (test tools). */
  restart(): void;
  /** How the edit view is lit (the same setting as « Réglages niveau » › « Ambiance »). */
  readonly editLight: { get(): EditLight; set(mode: EditLight): void };
}

const tabs = [['behaviours', 'Comportements', 'Mode simple : des comportements prêts à l’emploi pour les objets sélectionnés.'], ['timeline', 'Timeline', 'Mode avancé : pistes, clés, événements et séquences.'],
  ['logic', 'Logique', 'Ce qui déclenche l’animation et ce qu’elle envoie au graphe de signaux.'], ['diagnostic', 'Diagnostic', 'État des animations, conflits, signaux forcés et journal.']] as const;
type Tab = typeof tabs[number][0];
const SNAPS = [['0', 'Libre'], [String(TICK_SECONDS), '1 tick (1/30 s)'], ['0.05', '0,05 s'], ['0.1', '0,1 s'], ['0.25', '0,25 s'], ['0.5', '0,5 s'], ['1', '1 s']] as const;
const SPEEDS = ['0.1', '0.25', '0.5', '1', '2', '4'] as const;

interface Prefs { height: number; collapsed: boolean; tab: Tab; snap: number; mode: PreviewMode; aids: Record<Aid, boolean> }
const PREFS_KEY = 'agi-r.animation-editor.v1';
const defaults = (): Prefs => ({ height: 300, collapsed: false, tab: 'timeline', snap: 0.05, mode: 'isolated', aids: { paths: true, pivots: true, ghosts: false, cameras: true } });
function loadPrefs(): Prefs {
  const base = defaults();
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    return {
      height: typeof stored.height === 'number' ? stored.height : base.height, collapsed: stored.collapsed === true,
      tab: tabs.some(([id]) => id === stored.tab) ? stored.tab! : base.tab, snap: typeof stored.snap === 'number' ? stored.snap : base.snap,
      mode: stored.mode === 'synchronised' ? 'synchronised' : 'isolated', aids: { ...base.aids, ...(typeof stored.aids === 'object' ? stored.aids : {}) },
    };
  } catch {
    return base;
  }
}

const markup = `
  <div class="anim-resize" data-anim-resize role="separator" aria-orientation="horizontal" aria-label="Hauteur du panneau d’animation" tabindex="0" title="Glisser pour changer la hauteur du panneau"></div>
  <header class="anim-bar">
    <select data-anim-clip aria-label="Animation ouverte" title="Animation ouverte"></select>
    <button type="button" class="has-icon" data-anim-new aria-label="Nouvelle animation" title="Nouvelle animation">${icon('plus')}</button>
    <span class="anim-transport" role="group" aria-label="Lecture">
      <button type="button" class="has-icon" data-anim-go="start" aria-label="Début" title="Aller au début (Début)">${icon('toStart')}</button>
      <button type="button" class="has-icon" data-anim-go="prev" aria-label="Clé précédente" title="Clé, événement ou repère précédent">${icon('prevKey')}</button>
      <button type="button" class="has-icon" data-anim-go="back" aria-label="Tick précédent" title="Un tick en arrière (1/30 s)">${icon('stepBack')}</button>
      <button type="button" class="has-icon primary" data-anim-go="play" aria-label="Lire" title="Lire ou mettre en pause (Espace)">${icon('play')}</button>
      <button type="button" class="has-icon" data-anim-go="stop" aria-label="Arrêter" title="Arrêter : tout revient à l’état de la salle">${icon('stop')}</button>
      <button type="button" class="has-icon" data-anim-go="forward" aria-label="Tick suivant" title="Un tick de simulation en avant (1/30 s)">${icon('stepForward')}</button>
      <button type="button" class="has-icon" data-anim-go="next" aria-label="Clé suivante" title="Clé, événement ou repère suivant">${icon('nextKey')}</button>
      <button type="button" class="has-icon" data-anim-go="end" aria-label="Fin" title="Aller à la fin (Fin)">${icon('toEnd')}</button>
      <button type="button" class="has-icon" data-anim-loop aria-pressed="false" aria-label="Boucle" title="Lecture en boucle (réglage de l’animation)">${icon('loop')}</button>
    </span>
    <label class="anim-time" title="Tête de lecture, en secondes de l’animation"><input type="number" data-anim-time min="0" step="0.05" value="0" aria-label="Tête de lecture (s)"><span data-anim-duration>/ 0 s</span></label>
    <label class="anim-speed" title="Vitesse de l’aperçu (la vitesse de l’animation en jeu se règle dans l’inspecteur)"><select data-anim-speed aria-label="Vitesse de l’aperçu">${SPEEDS.map(value => `<option value="${value}"${value === '1' ? ' selected' : ''}>× ${value.replace('.', ',')}</option>`).join('')}</select></label>
    <span class="anim-gap"></span>
    <button type="button" class="has-icon" data-anim-collapse aria-pressed="false" aria-label="Replier le panneau" title="Replier ou déplier le panneau">${icon('down')}</button>
  </header>
  <div class="anim-bar anim-bar-pose">
    <span class="anim-tabs" role="tablist" aria-label="Volets du panneau d’animation">${tabs.map(([id, label, title]) => `<button type="button" role="tab" data-anim-tab="${id}" aria-selected="false" title="${title}">${label}</button>`).join('')}</span>
    <span class="anim-gap"></span>
    <span class="anim-record" role="group" aria-label="Capture de pose">
      <button type="button" class="has-icon" data-anim-record aria-pressed="false" title="Enregistrer : déplacer, tourner ou redimensionner un objet dans la vue règle sa pose à la tête de lecture, sans changer la salle">${icon('record')}<span>Enregistrer</span></button>
      <label class="anim-check" title="Clé automatique : chaque manipulation pose aussitôt sa clé. Désactivée par défaut : une pose attend « Poser une clé »."><input type="checkbox" data-anim-autokey><span>Auto</span></label>
      <button type="button" class="has-icon" data-anim-key title="Écrit la pose en attente comme clés à la tête de lecture (Entrée)">${icon('key')}<span>Poser une clé</span></button>
      <button type="button" class="has-icon" data-anim-cancel-pose aria-label="Annuler la pose" title="Abandonne la pose en attente (Échap)" hidden>${icon('close')}</button>
    </span>
    <button type="button" class="has-icon" data-anim-camera-view aria-pressed="false" title="Regarder l’aperçu par la piste « Caméra » de l’animation" hidden>${icon('camera')}<span>Vue caméra</span></button>
    <button type="button" class="has-icon" data-anim-preview-mode aria-pressed="false" aria-label="Aperçu synchronisé" title="Aperçu synchronisé : les animations qui démarrent avec le niveau jouent avec l’animation ouverte. Relâché : elle joue seule.">${icon('chain')}</button>
  </div>
  <div class="anim-body" data-anim-body>
    <div class="anim-pane" data-anim-pane="behaviours" role="tabpanel" hidden></div>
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
  const heads = q('[data-anim-heads]');
  const addSelect = q<HTMLSelectElement>('[data-anim-add]');
  const lifetime = new AbortController();
  const prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* Private browsing: the panel still works, with its default layout next time. */ } };

  // ---- State ------------------------------------------------------------------------------------
  let on = false;
  let clipId: string | undefined;
  let activeTrack: string | undefined;
  let selection = new Map<string, Set<number>>();
  let time = 0;
  let recording = false;
  let autoKey = false;
  /** Pose set in the 3D view and not keyed yet: entity, then property. */
  const pending = new Map<string, Map<PropertyId, AnimationValue>>();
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
  let testSpeed = 1;
  let ticks = 0;
  let wasRunning = false;
  let poll = 0;
  const forced = new Map<string, boolean | number>();
  const cameraPose: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 };

  const room = () => (editor.editing ? editor.document : undefined);
  const animations = (): Animations => room()?.animations ?? { clips: [], cameras: [] };
  const clip = () => findClip(room()?.animations, clipId);
  const track = () => findTrack(clip(), activeTrack);
  const entityOf = (id: string) => (room() ?? lab.session().world.room).entities.find(entity => entity.id === id);
  const selected = () => editor.selectedIds.map(entityOf).filter((entity): entity is Entity => entity !== undefined);

  function report(text: string) {
    message.textContent = text;
    message.title = text;
    if (text && editor.editing) editor.report(text);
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
    if (next.clips.length || next.cameras.length) return changeRoom({ ...current, animations: next }, text);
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

  // ---- Preview ----------------------------------------------------------------------------------
  /** The document with the pose being recorded written into the open clip: what the preview plays. */
  function workingRoom(current: Room): Room {
    const open = findClip(current.animations, clipId);
    if (!open || !pending.size || !current.animations) return current;
    const posed = keyPose(open, pending, time);
    return posed ? { ...current, animations: updateClip(current.animations, open.id, () => posed) } : current;
  }

  function rebuildPreview() {
    const current = room();
    if (!current) return;
    preview = new AnimationPreview(workingRoom(current));
    preview.speed = speed;
    for (const [key, value] of forced) preview.forced.set(key, value);
    if (clip()) preview.seek(clipId!, time, prefs.mode);
    const session = lab.session();
    session.edit.animation(preview.engine, onTick);
    attached = session;
    wasRunning = false;
    showCamera();
    editor.refreshSelection();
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

  function drawGuides() {
    if (!editor.editing) return;
    const current = clip();
    lab.session().edit.guides(buildGuides({
      clip: current, activeTrack, cameras: animations().cameras, looking,
      entity: entityOf,
      locate: id => {
        if (id === 'robot') return preview?.robot.position;
        const entity = entityOf(id);
        const offset = preview?.value(id, 'motion.offset');
        return entity ? (Array.isArray(offset) ? entity.position.map((value, axis) => value + (offset[axis] as number)) : entity.position) : undefined;
      },
      robot: preview?.robot,
      aid: name => prefs.aids[name],
      eye: lab.session().edit.cameraPose.position,
    }));
  }

  /** Called by the session at each simulation step while the mode is on (the preview's only clock). */
  function onTick(seconds: number) {
    if (!preview) return;
    preview.tick(seconds);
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
      if (clip()?.tracks.some(item => item.type === 'robot')) drawGuides();
      if (prefs.tab === 'diagnostic') diagnostics.tick();
    }
    if (!running) renderBar();
    wasRunning = running;
  }

  function seek(next: number, light = false) {
    const current = clip();
    if (!current) return;
    time = round3(Math.max(0, Math.min(current.duration, next)));
    if (preview) {
      if (pending.size) rebuildPreview();
      else preview.seek(current.id, time, prefs.mode);
    }
    showCamera();
    renderTime();
    timeline.reveal(time);
    timeline.invalidate();
    editor.refreshSelection();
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
    const current = clip();
    if (!current || !preview) return;
    if (preview.running) {
      preview.pause();
      renderBar();
      return;
    }
    if (pending.size) return report('Une pose attend sa clé : « Poser une clé » (Entrée) ou « Annuler la pose » (Échap) avant de lire.');
    const state = preview.state(current.id);
    if (state?.status === 'done' || (current.loop === 'none' && time >= current.duration - 1e-3)) preview.seek(current.id, 0, prefs.mode);
    preview.play(current.id, prefs.mode);
    wasRunning = true;
    renderBar();
  }
  function stop() {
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
  function hold(entity: string, property: PropertyId, value: AnimationValue) {
    const values = pending.get(entity) ?? new Map<PropertyId, AnimationValue>();
    values.set(property, value);
    pending.set(entity, values);
  }
  function keyPending(): boolean {
    const current = clip();
    if (!current) { report('Ouvrez ou créez une animation avant de poser une clé.'); return false; }
    if (!pending.size) { report('Aucune pose en attente : activez « Enregistrer », puis déplacez ou tournez un objet dans la vue (ou réglez une valeur dans l’inspecteur).'); return false; }
    const posed = keyPose(current, pending, time);
    if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
    const count = [...pending.values()].reduce((sum, values) => sum + values.size, 0);
    pending.clear();
    return changeClip(() => posed, `${count} clé(s) posée(s) à ${tidy(time)} s.`);
  }
  function cancelPose() {
    if (!pending.size) return;
    pending.clear();
    rebuildPreview();
    report('Pose abandonnée.');
    render();
  }

  const hooks: PoseHooks = {
    offset: id => {
      const value = preview?.value(id, 'motion.offset');
      return Array.isArray(value) ? value as number[] : undefined;
    },
    record(candidate, current) {
      const open = clip();
      if (own || !recording || !open) return candidate;
      const before = new Map(current.entities.map(entity => [entity.id, entity]));
      const picked = new Set(editor.selectedIds);
      const linked = new Set(current.links.map(link => link.to));
      const refused: string[] = [];
      let captured = 0;
      const capture = (entity: Entity, property: PropertyId, value: AnimationValue) => {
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
      if (autoKey) {
        const posed = keyPose(open, pending, time);
        pending.clear();
        if (posed && kept.animations) {
          queueMicrotask(() => { report(`Clé posée à ${tidy(time)} s (clé auto).`); sync(); });
          return { ...kept, animations: updateClip(kept.animations, open.id, () => posed) };
        }
      }
      if (!nothingElse) return kept;
      // The pose shows at once: the outline the editor draws next reads it from the preview.
      rebuildPreview();
      queueMicrotask(() => { report('Pose en attente : « Poser une clé » (Entrée) l’enregistre à la tête de lecture, « Annuler la pose » (Échap) l’abandonne.'); render(); });
      return 'held';
    },
    turn(axis, degrees, ids) {
      const open = clip();
      const current = room();
      if (!recording || !open || !current) return false;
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
      // The room is left as it is either way: while recording, a ring never turns the document.
      if (!captured) { report(refused ?? 'Rien à tourner.'); return true; }
      if (autoKey) {
        const posed = keyPose(open, pending, time);
        pending.clear();
        if (posed) changeClip(() => posed, `Clé posée à ${tidy(time)} s (clé auto).`);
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
      if (key === 'Enter' && pending.size) { keyPending(); return true; }
      if (key === 'Escape' && pending.size) { cancelPose(); return true; }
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
    let next: AnimationTrack | undefined;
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
        const camera = [...target.shots].reverse().find(shot => shot.t <= t)?.camera ?? target.shots[0]!.camera;
        const shot: TrackOf<'camera'>['shots'][number] = { t, camera: animations().cameras.find(item => item.id !== camera)?.id ?? camera };
        next = addItem(target, shot);
        break;
      }
      default: return report('Glissez ce bloc pour le déplacer ; ses bornes se règlent dans l’inspecteur.');
    }
    const result = next;
    if (changeClip(item => updateTrack(item, id, () => result))) select(new Map([[id, new Set([itemAt(result, t)])]]), id);
  }

  const timelineCanvas = q<HTMLCanvasElement>('[data-anim-timeline]');
  const timeline = new Timeline(timelineCanvas, {
    clip, rows,
    time: () => time,
    selection: () => selection,
    activeTrack: () => activeTrack,
    snap: () => prefs.snap,
    clipDuration: id => findClip(room()?.animations, id)?.duration,
    label: (kind, id) => (kind === 'camera' ? animations().cameras.find(item => item.id === id)?.label : kind === 'behaviour' ? findBehaviour(id)?.label : findClip(room()?.animations, id)?.label) ?? id,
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
        part = prompt('Nom de la pièce ou du clip du modèle importé :')?.trim() || undefined;
        if (!part) return;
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
      let camera = animations().cameras[0]?.id;
      if (!camera) {
        // No camera yet: one is made where the editor's view stands.
        const pose = lab.session().edit.cameraPose;
        const clamp = (values: readonly number[]) => values.map(value => round3(Math.max(-100, Math.min(100, value)))) as [number, number, number];
        const created = addCamera(document.animations, { label: 'Caméra 1', position: clamp(pose.position), target: clamp(pose.target), fov: 55, roll: 0, orbit: 0 });
        nextAnimations = created.animations;
        camera = created.id;
      }
      made = { id: trackId(current, 'camera'), type: 'camera', enabled: true, shots: [{ t: 0, camera }], path: 'linear' };
    } else if (kind === 'sub') {
      const other = animations().clips.find(item => item.id !== current.id && !item.tracks.some(inner => inner.type === 'sub' && inner.clip === current.id));
      if (!other) return report('Il faut une autre animation à jouer en sous-séquence.');
      made = { id: trackId(current, `sous-${other.id}`.slice(0, 50)), type: 'sub', enabled: true, clip: other.id, at: time, speed: 1, repeat: 1 };
    }
    if (!made) return;
    const added = made;
    const base = nextAnimations ?? animations();
    if (changeAnimations(updateClip(base, current.id, item => addTrack(item, added)), `Piste « ${trackTitle(added)} » ajoutée${added.type === 'behaviour' || added.type === 'sub' ? '.' : ` : son bouton ◆, ou un double-clic dans la piste, y pose ${added.type === 'camera' ? 'un plan' : added.type === 'robot' ? 'une action' : added.type === 'events' ? 'un événement' : 'une clé'} à la tête de lecture.`}`)) setTrack(added.id);
  }

  function setTrack(id: string | undefined) {
    activeTrack = id;
    selection = new Map();
    render();
  }

  function openClip(id: string | undefined) {
    if (preview?.running) preview.pause();
    if (pending.size) pending.clear();
    clipId = findClip(room()?.animations, id)?.id;
    activeTrack = undefined;
    selection = new Map();
    time = 0;
    cameraView = false;
    if (editor.editing) rebuildPreview();
    render();
    timeline.fit();
  }

  // ---- Panels -----------------------------------------------------------------------------------
  const bench: Workbench = {
    editor,
    session: lab.session,
    room, animations, clip, track,
    selection: () => selection,
    time: () => time,
    preview: () => preview,
    engine: () => (editor.editing ? preview?.engine : lab.session().world.animation),
    entity: entityOf,
    entityLabel: id => entityOf(id)?.label ?? id,
    selected,
    valueOf,
    held: (entity, property) => pending.get(entity)?.has(property) === true,
    openClip, setTrack,
    select,
    seek,
    changeClip, changeAnimations, changeRoom,
    hideInView: ids => editor.setHidden(ids, true),
    keyValue(entities, property, value) {
      const current = clip();
      if (!current) { report('Ouvrez ou créez une animation avant de poser une clé.'); return false; }
      const posed = keyPose(current, new Map(entities.map(id => [id, new Map([[property, value]])])), time);
      if (!posed) { report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`); return false; }
      for (const id of entities) pending.get(id)?.delete(property);
      for (const [id, values] of pending) if (!values.size) pending.delete(id);
      return changeClip(() => posed, `Clé « ${properties[property].label} » posée à ${tidy(time)} s.`);
    },
    report,
    refresh: () => render(),
    aid: name => prefs.aids[name],
    setAid(name, value) {
      prefs.aids[name] = value;
      savePrefs();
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
      render();
    },
    looking: () => looking,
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
  const inspector = mountInspector(inspectorRoot, bench);
  const library = mountLibrary(libraryRoot, bench);
  const behavioursPane = mountBehaviours(q('[data-anim-pane="behaviours"]'), bench, () => { if (!preview?.running) play(); });
  const logicPane = mountLogic(q('[data-anim-pane="logic"]'), bench);
  const diagnostics = mountDiagnostics(q('[data-anim-pane="diagnostic"]'), bench, {
    playing: () => !editor.editing,
    paused: () => lab.session().paused,
    setPaused: value => lab.session().setPaused(value),
    step: () => lab.session().step(),
    setSpeed: factor => { testSpeed = factor; lab.session().setSpeed(factor); },
    speed: () => testSpeed,
    restart: () => { lab.restart(); sync(); },
  });

  const shownTab = (): Tab => (editor.editing ? prefs.tab : 'diagnostic');

  function renderTime() {
    if (document.activeElement !== timeInput) timeInput.value = tidy(time);
  }

  function renderTools() {
    const current = clip();
    const picked = [...selection.values()].some(items => items.size);
    for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-do]')) {
      const what = control.dataset.animDo!;
      control.disabled = !current || (what === 'paste' ? !clipboard : ['copy', 'duplicate', 'reverse', 'delete'].includes(what) ? !picked : false);
    }
  }

  function renderBar() {
    const editing = editor.editing;
    const current = clip();
    const clips = animations().clips;
    clipSelect.replaceChildren(...(clips.length ? clips.map(item => new Option(item.label, item.id, false, item.id === clipId)) : [new Option(editing ? 'Aucune animation' : 'Test du niveau', '')]));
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
    timeInput.max = String(current?.duration ?? 0);
    q('[data-anim-duration]').textContent = `/ ${tidy(current?.duration ?? 0)} s`;
    renderTime();
    q<HTMLButtonElement>('[data-anim-new]').disabled = !editing;
    const record = q<HTMLButtonElement>('[data-anim-record]');
    record.disabled = !editing || !current;
    record.setAttribute('aria-pressed', String(recording));
    q<HTMLInputElement>('[data-anim-autokey]').disabled = !editing || !current;
    const keyButton = q<HTMLButtonElement>('[data-anim-key]');
    keyButton.disabled = !editing || !current || !pending.size;
    keyButton.classList.toggle('is-waiting', pending.size > 0);
    q('[data-anim-cancel-pose]').hidden = !pending.size;
    const cameraButton = q<HTMLButtonElement>('[data-anim-camera-view]');
    cameraButton.hidden = !editing || !current?.tracks.some(item => item.type === 'camera');
    cameraButton.setAttribute('aria-pressed', String(cameraView));
    q<HTMLButtonElement>('[data-anim-preview-mode]').disabled = !editing;
    q<HTMLSelectElement>('[data-anim-speed]').disabled = !editing;
    shell.dataset.animRecording = String(recording && editing);
    const tab = shownTab();
    for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-tab]')) {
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
      group('Séquence', [['events', 'Événements (sons, lancements, attentes)'], ['signal:boolean', 'Signal oui/non vers le graphe'], ['signal:number', 'Signal nombre vers le graphe'], ['sub', 'Sous-séquence (une autre animation)']]),
      group('Cinématique', [['camera', 'Caméra (plans)'], ['robot', 'Robot R-01 (actions)']]));
    addSelect.disabled = !editing || !current;
    renderTools();
  }

  function renderHeads() {
    heads.replaceChildren(el('div', { className: 'anim-head-ruler' }, clip() ? `${clip()!.tracks.length}/${ANIMATION_LIMITS.tracks} pistes` : ''));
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
      const flag = (label: string, text: string, pressed: boolean, title: string, change: (track: AnimationTrack) => AnimationTrack) => {
        const node = button(text, () => changeClip(open => updateTrack(open, current.id, change)), title);
        node.className = 'anim-flag';
        node.setAttribute('aria-label', label);
        node.setAttribute('aria-pressed', String(pressed));
        return node;
      };
      const without = (source: AnimationTrack, key: 'solo' | 'locked') => { const rest = { ...source }; delete rest[key]; return rest; };
      // Two tracks may write the same property: the name says whose, and what kind of track it is.
      const targeted = current.type === 'keys' || current.type === 'behaviour';
      const whose = !targeted || current.label ? '' : current.targets.length === 1 ? bench.entityLabel(current.targets[0]!) : `${current.targets.length} objets`;
      const name = button(trackTitle(current), () => setTrack(current.id),
        targeted ? `${current.type === 'behaviour' ? `Comportement « ${findBehaviour(current.behaviour)?.label ?? current.behaviour} »` : 'Clés'} · ${current.targets.map(bench.entityLabel).join(', ')}` : trackTitle(current));
      name.className = 'anim-head-name';
      if (whose) name.append(el('small', {}, ` · ${whose}`));
      line.append(
        flag('Muette', 'M', !current.enabled, 'Muette : la piste est gardée mais ne joue pas', source => ({ ...source, enabled: !source.enabled })),
        flag('Solo', 'S', current.solo === true, 'Solo : seules les pistes solo jouent', source => (source.solo ? without(source, 'solo') : { ...source, solo: true })),
        flag('Verrou', 'V', current.locked === true, 'Verrouillée : la piste ne se modifie plus', source => (source.locked ? without(source, 'locked') : { ...source, locked: true })),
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
    heads.style.minHeight = `${RULER + Math.max(1, rows().length) * ROW + 4}px`;
  }

  function render() {
    if (!on) return;
    budget.refresh();
    renderBar();
    renderHeads();
    timeline.invalidate();
    inspector.render();
    library.render();
    const tab = shownTab();
    if (tab === 'behaviours') behavioursPane.render();
    else if (tab === 'logic') logicPane.render();
    else if (tab === 'diagnostic') diagnostics.render();
    drawGuides();
  }

  /** Follows the editor: document, selection, mode (edit or test) and session may have changed. */
  function sync() {
    if (!on) return;
    const editing = editor.editing;
    const current = room();
    const session = lab.session();
    shell.dataset.animate = editing ? 'edit' : 'test';
    if (current !== shownRoom || session !== attached || editing !== wasEditing) {
      shownRoom = current;
      wasEditing = editing;
      if (editing && current) {
        if (!findClip(current.animations, clipId)) { clipId = current.animations?.clips[0]?.id; time = 0; pending.clear(); }
        const open = clip();
        if (!findTrack(open, activeTrack)) activeTrack = undefined;
        time = Math.min(time, open?.duration ?? 0);
        for (const [id, items] of selection) {
          const count = timedItems(findTrack(open, id) ?? { id: '', type: 'events', enabled: true, events: [] } as unknown as AnimationTrack).length;
          for (const index of items) if (index >= count) items.delete(index);
          if (!items.size) selection.delete(id);
        }
        for (const id of [...pending.keys()]) if (!current.entities.some(entity => entity.id === id)) pending.delete(id);
        editor.setPose(hooks);
        // A setting changed while the preview played: it goes on from the same instant, with the new value.
        const resume = preview?.running === true && !pending.size;
        rebuildPreview();
        if (resume && preview && clip()) {
          preview.play(clipId!, prefs.mode);
          wasRunning = true;
        }
        clearInterval(poll);
        poll = 0;
      } else {
        // The level plays: the same panel reads the game's engine, and the test tools act on the real simulation.
        preview = undefined;
        attached = session;
        pending.clear();
        recording = false;
        const engine = session.world.animation;
        if (engine) engine.tracing = true;
        session.setSpeed(testSpeed);
        // A test panel has no simulation step of its own to follow: it reads the state a few times a second.
        if (!poll) poll = window.setInterval(() => { if (lab.session() !== attached) sync(); else if (!dock.hidden && !prefs.collapsed) diagnostics.tick(); }, 250);
      }
    }
    render();
  }

  // ---- Controls ---------------------------------------------------------------------------------
  const { signal } = lifetime;
  clipSelect.onchange = () => openClip(clipSelect.value || undefined);
  q<HTMLButtonElement>('[data-anim-new]').onclick = () => {
    const current = room();
    if (!current) return;
    if (animations().clips.length >= ANIMATION_LIMITS.clips) return report(`Une salle a au plus ${ANIMATION_LIMITS.clips} animations.`);
    const made = newClip(current.animations, `Animation ${animations().clips.length + 1}`);
    if (changeAnimations(addClip(current.animations, made), `« ${made.label} » créée. Sélectionnez un objet, puis « Enregistrer » pour poser ses clés, ou l’onglet « Comportements ».`)) openClip(made.id);
  };
  for (const control of dock.querySelectorAll<HTMLButtonElement>('[data-anim-go]')) {
    control.onclick = () => {
      const current = clip();
      if (!current) return;
      const go = control.dataset.animGo;
      if (go === 'play') return play();
      if (go === 'stop') return stop();
      if (preview?.running) preview.pause();
      if (go === 'forward' && preview && !pending.size) {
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
  timeInput.onchange = () => { if (Number.isFinite(timeInput.valueAsNumber)) seek(timeInput.valueAsNumber); };
  q<HTMLSelectElement>('[data-anim-speed]').onchange = event => {
    speed = Number((event.target as HTMLSelectElement).value) || 1;
    if (preview) preview.speed = speed;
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
  q<HTMLButtonElement>('[data-anim-record]').onclick = () => {
    recording = !recording;
    if (!recording && pending.size) cancelPose();
    report(recording ? 'Enregistrement : déplacez, tournez ou redimensionnez un objet dans la vue, puis « Poser une clé ». La salle elle-même ne change pas.' : 'Enregistrement arrêté : les manipulations modifient de nouveau la salle.');
    renderBar();
  };
  q<HTMLInputElement>('[data-anim-autokey]').onchange = event => { autoKey = (event.target as HTMLInputElement).checked; };
  q<HTMLButtonElement>('[data-anim-key]').onclick = () => { keyPending(); };
  q<HTMLButtonElement>('[data-anim-cancel-pose]').onclick = cancelPose;
  q<HTMLButtonElement>('[data-anim-camera-view]').onclick = () => {
    cameraView = !cameraView;
    if (cameraView) looking = undefined;
    showCamera();
    render();
  };
  const tabButtons = [...dock.querySelectorAll<HTMLButtonElement>('[data-anim-tab]')];
  const budget = mountBudget(q<HTMLButtonElement>('[data-anim-budget]'), room, () => showTab('diagnostic'));
  function showTab(tab: Tab) {
    prefs.tab = tab;
    if (prefs.collapsed) setCollapsed(false);
    savePrefs();
    render();
    if (tab === 'timeline') timeline.invalidate();
  }
  for (const control of tabButtons) {
    control.onclick = () => showTab(control.dataset.animTab as Tab);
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

  // Height and folding of the dock, remembered on this machine.
  const applyLayout = () => {
    const height = prefs.collapsed ? 46 : Math.max(160, Math.min(Math.round(window.innerHeight * 0.7), prefs.height));
    shell.style.setProperty('--anim-height', `${height}px`);
    // What stands above the view is measured, not assumed: the Studio's top bar wraps on a narrow
    // window, and the dock must still end inside it (19 px: the gap above the dock and the page's foot).
    const stage = shell.querySelector<HTMLElement>('.studio-center .stage');
    if (stage) shell.style.setProperty('--anim-top', `${Math.round(stage.getBoundingClientRect().top + window.scrollY) + 19}px`);
    dock.dataset.collapsed = String(prefs.collapsed);
    const collapse = q<HTMLButtonElement>('[data-anim-collapse]');
    collapse.innerHTML = icon(prefs.collapsed ? 'up' : 'down');
    collapse.setAttribute('aria-pressed', String(prefs.collapsed));
    collapse.setAttribute('aria-label', prefs.collapsed ? 'Déplier le panneau' : 'Replier le panneau');
    timeline.invalidate();
  };
  function setCollapsed(value: boolean) {
    prefs.collapsed = value;
    savePrefs();
    applyLayout();
  }
  q<HTMLButtonElement>('[data-anim-collapse]').onclick = () => setCollapsed(!prefs.collapsed);
  const grip = q('[data-anim-resize]');
  grip.addEventListener('pointerdown', event => {
    if (prefs.collapsed) return;
    grip.setPointerCapture(event.pointerId);
    const startY = event.clientY;
    const startHeight = prefs.height;
    const move = (moveEvent: PointerEvent) => { prefs.height = Math.max(160, startHeight + startY - moveEvent.clientY); applyLayout(); };
    grip.addEventListener('pointermove', move, { signal });
    grip.addEventListener('pointerup', () => { grip.removeEventListener('pointermove', move); savePrefs(); }, { once: true, signal });
  }, { signal });
  grip.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    prefs.height = Math.max(160, prefs.height + (event.key === 'ArrowUp' ? 24 : -24));
    savePrefs();
    applyLayout();
  }, { signal });
  window.addEventListener('resize', () => { if (on) applyLayout(); }, { signal });

  // A virtual camera where the editor's camera stands is not drawn: the guides follow the view once it has moved.
  const stage = host.querySelector<HTMLElement>('.stage')!;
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
  const foldLibrary = (hidden: boolean) => {
    shell.toggleAttribute('data-hide-left', hidden);
    host.querySelector<HTMLButtonElement>('[data-toggle-panel="left"]')?.setAttribute('aria-pressed', String(!hidden));
  };

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      // The mode edits the room: it opens the editor when the level was playing.
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      inspectorRoot.hidden = false;
      applyLayout();
      // A room without any animation opens on the ready-made behaviours: the shortest way to a first one.
      if (!room()?.animations?.clips.length) prefs.tab = 'behaviours';
      shownRoom = undefined;
      wasEditing = undefined;
      leftTab.click();
      // Narrow window (old laptops): the library folds so the view and the timeline keep their
      // width. Its edge button brings it back; the user's own choice of panels is not rewritten.
      foldedLibrary = window.innerWidth < 1300 && !shell.hasAttribute('data-hide-left');
      if (foldedLibrary) foldLibrary(true);
      sync();
      timeline.fit();
      report(clip() ? '' : foldedLibrary ? 'Mode « Animer » : la bibliothèque est repliée (bouton du bord gauche). Créez une animation (+) ou choisissez un comportement.'
        : 'Mode « Animer » : créez une animation (+), ou sélectionnez un objet et choisissez un comportement.');
      return;
    }
    if (foldedLibrary && shell.hasAttribute('data-hide-left')) foldLibrary(false);
    foldedLibrary = false;
    on = false;
    clearInterval(poll);
    poll = 0;
    if (preview?.running) preview.pause();
    pending.clear();
    recording = false;
    forced.clear();
    looking = undefined;
    cameraView = false;
    preview = undefined;
    const session = lab.session();
    if (editor.editing) {
      session.edit.guides([]);
      session.edit.camera(undefined);
      session.edit.animation();
      editor.setPose(undefined);
    } else {
      // Signals forced by the test tools never outlive the mode.
      for (const key of [...session.world.forcedSignals.keys()]) session.world.force(key, undefined);
      session.setSpeed(1);
    }
    attached = undefined;
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    inspectorRoot.hidden = true;
    delete shell.dataset.animate;
    delete shell.dataset.animRecording;
    shell.style.removeProperty('--anim-height');
    shell.style.removeProperty('--anim-top');
    if (leftTab.getAttribute('aria-selected') === 'true') host.querySelector<HTMLButtonElement>('[data-left-tab="catalog"]')!.click();
    message.textContent = '';
  }

  return {
    get on() { return on; },
    /** Turns the mode on or off (the header button « Animer »). */
    toggle: () => setOn(!on),
    setOn,
    /** Opens a clip of the room (deep links from the inspector of a controller, tests). */
    open(id: string) { if (on) openClip(id); },
    dispose() {
      void setOn(false);
      stopWatching();
      modeWatch.disconnect();
      lifetime.abort();
      clearTimeout(inspectorTimer);
      clearTimeout(guideTimer);
      timeline.dispose();
      budget.dispose();
      dock.replaceChildren();
      libraryRoot.replaceChildren();
      inspectorRoot.replaceChildren();
    },
  };
}

export type AnimationEditor = ReturnType<typeof mountAnimationEditor>;

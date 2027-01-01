import type { ZPetGesture } from '../../content/z-pet';
import type { RobotStart } from '../../content/animation/robot-start';
import type { RouteDraft } from './guides';
import type { ItemSelection } from '../../content/animation/edit';
import type { MoodId } from '../../runtime/robot-mood';
import type { AnimationValue, PropertyId } from '../../content/animation/properties';
import type { AnimationCue } from '../../content/animation/cues';
import type { Locate } from '../../content/animation/camera-view';
import type { CameraChange } from './camera-tool';
import type { AnimationClip, Animations, AnimationTrack, CameraView } from '../../content/animation/schema';
import type { ClipUsage } from '../../content/animation/usage';
import type { ModelMotion } from '../../content/model-manifest';
import type { LogicOpen } from '../../content/level-logic';
import type { Entity, Room } from '../../content/room';
import type { EditLight } from '../../rendering/view';
import type { AnimationEngine } from '../../runtime/animation/engine';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import type { LiveRun } from './live-run';
import type { AnimationPreview } from './preview';
import type { StepsPanel } from './steps-pane';

export type Editor = ReturnType<typeof mountSandboxEditor>;
export type Session = ReturnType<typeof startSession>;

export const aidNames = ['paths', 'pivots', 'ghosts', 'cameras'] as const;
export type Aid = typeof aidNames[number];
export const aidLabels: Record<Aid, readonly [string, string]> = {
  paths: ['Trajectoires', 'Chemin des déplacements de l’animation ouverte, avec ses clés, et trajet de R-01 vers ses destinations « Aller à ».'],
  pivots: ['Pivots et axes', 'Pivot des rotations et des échelles (X rouge, Y vert, Z bleu).'],
  ghosts: ['Poses fantômes', 'Silhouette de l’objet à chaque clé de la piste active.'],
  cameras: ['Caméras', 'Caméras virtuelles du niveau et ce qu’elles regardent.'],
};

/**
 * What the panels of the mode « Animer » share: the edited document, what is open and selected,
 * the preview, and the few ways of changing something. Every change of the document goes through
 * the 3D editor's `commit` (validation by the room schema, one undo step).
 */
export interface Workbench {
  readonly editor: Editor;
  /** « Personnages » shows R-01 (docs/238). */
  readonly robotVisit: boolean;
  /** « Personnages » shows another character: its joints alone, never its place in the level. */
  readonly characterVisit: boolean;
  session(): Session;
  /** The edited room (undefined while the level plays). */
  room(): Room | undefined;
  animations(): Animations;
  /** The open clip, as the document has it. */
  clip(): AnimationClip | undefined;
  /** The active track of the open clip. */
  track(): AnimationTrack | undefined;
  selection(): ItemSelection;
  /** Play head, in seconds of the open clip. */
  time(): number;
  preview(): AnimationPreview | undefined;
  /** The engine whose state the diagnostics show: the preview's, or the game's while the level plays. */
  engine(): AnimationEngine | undefined;
  entity(id: string): Entity | undefined;
  entityLabel(id: string): string;
  /** The parts and clips of an entity's imported model (undefined: no model, or not loaded yet). */
  modelMotions(entity: Entity): readonly ModelMotion[] | undefined;
  /** Entities selected in the 3D view, the active one first. */
  selected(): Entity[];
  /** Value shown at the play head for a property of an entity (pose not keyed yet, else the track, else at rest). */
  valueOf(entity: string, property: PropertyId): AnimationValue;
  /** Whether a pose is waiting for its key on this property. */
  held(entity: string, property: PropertyId): boolean;

  /** `stay`: made in the pane shown, that goes on with its settings. */
  openClip(id: string | undefined, stay?: boolean): void;
  setTrack(id: string | undefined): void;
  /** Makes a new animation ready for a usage and opens it on the pane where it is filled. */
  createClip(usage: ClipUsage): void;
  select(selection: Map<string, Set<number>>, track?: string): void;
  seek(time: number): void;
  /** Applies a change to the open clip (one undo step). */
  changeClip(change: (clip: AnimationClip) => AnimationClip, message?: string): boolean;
  changeAnimations(next: Animations, message?: string): boolean;
  changeRoom(next: Room, message?: string): boolean;
  /** The platform whose route is open in the library (lots PF-5, answers 705, 729), if any. */
  routeOpen(): string | undefined;
  setRouteOpen(id: string | undefined): void;
  /** Chooses an object that moves by itself and shows its steps in the pane « Cycles » (LOGIQUE-1). */
  openCycle(id: string): void;
  /** The level running in the view (« Voir tourner » of « Cycles », FINITION-5), if any. */
  live(): LiveRun | undefined;
  setLive(on: boolean): void;
  /** Whether « Voir tourner » is heard (docs/227); the author's choice, kept. */
  liveSound(): boolean;
  setLiveSound(on: boolean): void;
  /** Hides entities in the edit view only (backstage blocks: they are not part of the picture). */
  hideInView(ids: readonly string[]): void;
  /** Writes a value as a key at the play head (the inspector's « clé »). */
  keyValue(entities: readonly string[], property: PropertyId, value: AnimationValue): boolean;
  /** Share (0..1) of a part of an entity's model at the play head: its track, else 0 (at rest, its min). */
  partShare(entity: string, part: string): number;
  /** Curseurs d'articulations (lot AR-3): keys these parts of the entity's model at the play head. */
  keyParts(entity: string, shares: ReadonlyMap<string, number>): boolean;
  /** Shows a joint at a share in the view while its slider moves (nothing written until `keyParts`). */
  previewPart(entity: string, part: string, share: number): void;
  /** Lays a ready-made gesture of a character of the kit (`content/puppets.ts`) at the play head, as keys of its joints; makes an animation when none is open. */
  layGesture(entity: Entity, gesture: string): Promise<void>;
  report(text: string): void;
  /** Draws the panels again (after a change of what is open or selected). */
  refresh(): void;

  /** Where R-01 is supposed to be when the open clip starts (its `robotFrom`, else the room's start). */
  robotStart(): RobotStart;
  aid(name: Aid): boolean;
  setAid(name: Aid, value: boolean): void;
  /** A robot destination or heading being dragged in the view: the route is drawn with it, nothing written (undefined: none). */
  draftRoute(draft: RouteDraft | undefined): void;
  /**
   * Shows the lamps of the room lit in the edit view when one of these entities is a light and the
   * view is on the work light, where an animated lamp would show nothing. True when the view changed.
   */
  lightsFor(targets: readonly Entity[]): boolean;
  editLight(): EditLight;
  setEditLight(mode: EditLight): void;
  /** Looks through a virtual camera of the room (undefined: back to the editor's camera). */
  lookThrough(camera: string | undefined): void;
  looking(): string | undefined;
  /** The camera of the open animation, as an object of the view (docs/144). */
  /** « Comportements » is open: the chosen behaviour is set beside its list. */
  readonly listed: boolean;
  /** « Animer » by steps (docs/248) is shown: what it shows, and the step chosen. */
  readonly step: StepsPanel | undefined;
  readonly filming: { readonly held: boolean; current(): CameraView | undefined; change(apply: CameraChange, text: string): boolean; pick(): void; readonly locate: Locate };
  /** Places the view on R-01 (the « Robot » view of the preview), as when composing a gesture. */
  viewRobot(): void;
  /** Plays a sound cue of a preview (the clip's sounds, a gesture's keys) when sounds are on. */
  /** Plays a cue at a loudness from 0 to 1 (full when absent). */
  sound(cue: AnimationCue, volume?: number): void;
  /** Has the voice of a Z-PET heard. */
  voice(says: ZPetGesture): void;
  /** Plays one of R-01's moods once on the robot of the view (a « Réagir » just chosen). */
  previewMood(mood: MoodId): void;
  /** Leaves for the atelier « Orchestrer », with this entity selected in its graph. */
  automate(select?: string): void;
  /** Goes to the very line of another atelier (docs/140). */
  openLogic(target: LogicOpen): void;
  /** Signals forced by the test tools (`entity` or `entity:port`). */
  forced(): ReadonlyMap<string, boolean | number>;
  force(key: string, value: boolean | number | undefined): void;
}

/** A panel of the mode: drawn again by `render`, emptied by `dispose`. */
export interface Panel {
  render(): void;
  dispose?(): void;
}

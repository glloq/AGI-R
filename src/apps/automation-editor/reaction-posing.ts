import { properties, type AnimationValue, type PropertyId } from '../../content/animation/properties';
import type { TrackOf } from '../../content/animation/schema';
import { poseKeys, removeKeysAt, type AnimateStep } from '../../content/motion-edit';
import { motionTracks, reactionClips } from '../../content/reaction-clips';
import { itemAt, reactionTimeline, replaceAtPath, stepAtPath, timingAt, type TimelineItem } from '../../content/reaction-timeline';
import type { Reaction } from '../../content/reactions';
import type { Room } from '../../content/room';
import { trackValueAt } from '../../runtime/animation/compile';
import type { AnimationEngine, CameraPose } from '../../runtime/animation/engine';
import { AnimationPreview } from '../animation-editor/preview';

/**
 * Keys posed on the selected object in the 3D view, for a mouvement of a reaction (docs/46 § 6.5,
 * ADR 0081). The play head of the card's timeline says when; the view says where. In the explicit
 * mode « Enregistrer », a moved, turned or resized object keeps its place in the room and the
 * change is held as a pose (the orange ghost of « Animer »), until « ◆ Clé » (K, Entrée) writes it
 * as keys of the action at the play head, or Échap gives it up. « Auto » writes each change at
 * once. Outside that mode, moving an object moves it in the room, as always.
 *
 * The preview plays the clips the reactions make (the game's own engine), each placed at the play
 * head as the timeline lays it out: the edit view shows mouvements, behaviours and the camera of a
 * shot exactly as the game computes them. Nothing of this is written to the room.
 */

type Path = TimelineItem['path'];
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const same = (a: readonly number[], b: readonly number[]) => a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
const tidy = (seconds: number) => `${round3(seconds)}`.replace('.', ',');

export interface PosingHost {
  room(): Room | undefined;
  /** The reaction as shown in the card (a draft not yet valid is never posed on). */
  reaction(): Reaction | undefined;
  /** Commits a room through the editor (one undo step); false when refused. */
  commit(room: Room, what: string): boolean;
  report(text: string): void;
  /** Shows a preview engine in the edit view (undefined: the room again). */
  preview(engine: AnimationEngine | undefined): void;
  /** Looks through a camera in the edit view (undefined: the editor's own view). */
  camera(pose: CameraPose | undefined): void;
  /** The card and the timeline drawn again. */
  changed(): void;
}

export class ReactionPosing {
  /** Seconds from the start of the reaction. */
  playhead = 0;
  /** Writes a key at each change instead of holding a pose. */
  auto = false;
  /** The edit view looks through the camera of the shot under the play head. */
  cameraView = false;
  /** The mouvement keys are posed on (the mode « Enregistrer »), by its place in the reaction. */
  target: Path | undefined;
  private readonly pending = new Map<PropertyId, AnimationValue>();
  private preview: AnimationPreview | undefined;
  private previewing = false;
  private readonly pose: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 50, roll: 0 };

  constructor(private readonly host: PosingHost) {}

  get active() { return this.target !== undefined; }
  get targetEntity() { return this.step()?.entity; }
  get held() { return this.pending.size > 0; }
  isTarget(path: Path) { return this.target?.join('.') === path.join('.'); }

  private step(reaction = this.host.reaction()): AnimateStep | undefined {
    if (!reaction || !this.target) return undefined;
    const step = stepAtPath(reaction.do, this.target);
    return step?.do === 'animate' ? step : undefined;
  }
  /** When the action starts, as the timeline lays it out (s from the start of the reaction). */
  private startOf(reaction: Reaction, path: Path) {
    return itemAt(reactionTimeline(reaction.do, this.host.room()?.motions ?? []), path)?.start ?? 0;
  }
  /** The play head as a time of the action's keys (never before its start). */
  local(reaction = this.host.reaction()) {
    if (!reaction || !this.target) return 0;
    return round3(Math.max(0, this.playhead - this.startOf(reaction, this.target)));
  }

  // ---- Mode ---------------------------------------------------------------------------------------

  start(path: Path, before = '') {
    this.pending.clear();
    this.target = path;
    const reaction = this.host.reaction();
    const step = this.step(reaction);
    if (!reaction || !step) { this.target = undefined; return; }
    // The play head goes to the start of the action when it stood before it.
    this.playhead = Math.max(this.playhead, this.startOf(reaction, path));
    this.host.report(`${before}Enregistrer : déplacez, tournez ou redimensionnez « ${this.label(step.entity)} » dans la vue ; ◆ Clé (K) l’enregistre à ${tidy(this.local(reaction))} s de l’action. Échap pour sortir.`);
    this.refresh();
  }
  stop(quiet = false) {
    if (!this.target) return;
    this.target = undefined;
    this.pending.clear();
    if (!quiet) this.host.report('Fin de l’enregistrement des clés.');
    this.refresh();
  }
  /** Moves the play head (s from the start of the reaction): the preview follows. */
  seek(seconds: number) {
    this.playhead = Math.max(0, Math.min(600, round3(seconds)));
    this.refresh(false);
  }

  /**
   * « ◆ Clé » on an object of the room that has no mouvement in this reaction yet: a new action
   * « Animer » placed at the play head (with the group there, or after), its first key the pose
   * the object has now. Recording starts on it.
   */
  keyNew(entity: string) {
    const room = this.host.room();
    const reaction = this.host.reaction();
    const target = room?.entities.find(item => item.id === entity);
    if (!room || !reaction || !target) return false;
    const property: PropertyId = !properties['motion.offset'].unavailable(target, room.links.some(link => link.to === entity)) ? 'motion.offset' : 'transform.rotation';
    if (properties[property].unavailable(target, false)) { this.host.report(`« ${target.label} » : ${properties[property].unavailable(target, false)}`); return false; }
    const step: AnimateStep = { do: 'animate', entity, tracks: [{ property, keys: [{ t: 0, v: [...properties[property].neutral as number[]] }] }], ...timingAt(reaction.do, this.playhead, room.motions ?? []) };
    const path: Path = [reaction.do.length];
    const what = `Clé de départ de « ${target.label} » posée à ${tidy(this.playhead)} s. `;
    if (!this.commitReaction(room, { ...reaction, do: [...reaction.do, step] }, what)) return false;
    this.start(path, what);
    return true;
  }

  // ---- Keys ---------------------------------------------------------------------------------------

  private label(id: string) { return this.host.room()?.entities.find(item => item.id === id)?.label ?? id; }
  /** Value of a property of the mouvement at the play head: the pose held, else its keys, else neutral. */
  private valueOf(step: AnimateStep, property: PropertyId, local: number): AnimationValue {
    const held = this.pending.get(property);
    if (held !== undefined) return held;
    const track = motionTracks(step.entity, { tracks: step.tracks.filter(item => item.property === property) })[0];
    return track ? trackValueAt(track as TrackOf<'keys'>, local) : properties[property].neutral;
  }
  private commitReaction(room: Room, reaction: Reaction, what: string) {
    return this.host.commit({ ...room, reactions: (room.reactions ?? []).map(item => (item.id === reaction.id ? reaction : item)) }, what);
  }
  /** The reaction with the pose held written at the play head (undefined: a limit is reached). */
  private posed(reaction: Reaction, step: AnimateStep): Reaction | undefined {
    const local = this.local(reaction);
    let pose = new Map(this.pending);
    // Nothing held: the pose the object has now at the play head becomes a key of every property it moves by.
    if (!pose.size) pose = new Map(step.tracks.map(track => [track.property, this.valueOf(step, track.property, local)]));
    const next = poseKeys(step, pose, local, 'ease-in-out');
    return next ? { ...reaction, do: replaceAtPath(reaction.do, this.target!, next) } : undefined;
  }
  /** « ◆ Clé » (K, Entrée): the pose held, or the pose shown, becomes keys at the play head. */
  key() {
    const room = this.host.room();
    const reaction = this.host.reaction();
    const step = this.step(reaction);
    if (!room || !reaction || !step) return false;
    const next = this.posed(reaction, step);
    if (!next) { this.host.report('Une action « Animer » a au plus 32 clés par propriété et 6 propriétés : ouvrez-la dans « Animer » pour aller plus loin.'); return true; }
    const count = this.pending.size || step.tracks.length;
    this.pending.clear();
    this.commitReaction(room, next, `${count} clé${count > 1 ? 's' : ''} posée${count > 1 ? 's' : ''} à ${tidy(this.local(reaction))} s de « ${this.label(step.entity)} » (Ctrl+Z pour revenir).`);
    this.refresh();
    return true;
  }
  /** Removes the keys of the mouvement at the play head. */
  removeKey() {
    const room = this.host.room();
    const reaction = this.host.reaction();
    const step = this.step(reaction);
    if (!room || !reaction || !step) return;
    const next = removeKeysAt(step, this.local(reaction));
    if (!next) return this.host.report('C’est la dernière clé : retirez plutôt l’action.');
    if (next.tracks.length === step.tracks.length && next.tracks.every((track, index) => track.keys.length === step.tracks[index]!.keys.length)) return this.host.report('Aucune clé à la tête de lecture.');
    this.commitReaction(room, { ...reaction, do: replaceAtPath(reaction.do, this.target!, next) }, 'Clé retirée (Ctrl+Z pour revenir).');
    this.refresh();
  }
  cancelPose() {
    if (!this.pending.size) return false;
    this.pending.clear();
    this.host.report('Pose abandonnée.');
    this.refresh();
    return true;
  }

  // ---- Hooks of the 3D editor ---------------------------------------------------------------------

  /** Where the preview shows an entity: its offset at the play head. */
  offset(id: string): readonly number[] | undefined {
    if (!this.previewing) return undefined;
    const value = this.preview?.value(id, 'motion.offset');
    return Array.isArray(value) ? value as number[] : undefined;
  }

  /** A document change while recording: the object stays in place, the change becomes a pose. */
  record(candidate: Room, current: Room): Room | 'held' {
    const reaction = this.host.reaction();
    const step = this.step(reaction);
    if (!reaction || !step) return candidate;
    const before = current.entities.find(item => item.id === step.entity);
    const after = candidate.entities.find(item => item.id === step.entity);
    if (!before || !after) return candidate;
    const moved = !same(after.position, before.position);
    const turn = ((after.yaw ?? 0) - (before.yaw ?? 0)) * 90 + (after.angle ?? 0) - (before.angle ?? 0);
    // A quarter turn swaps width and depth: that is a rotation, not a change of size.
    const resized = (after.yaw ?? 0) === (before.yaw ?? 0) && !same(after.size, before.size);
    if (!moved && !turn && !resized) return candidate;
    const linked = current.links.some(link => link.to === step.entity);
    const local = this.local(reaction);
    const refused: string[] = [];
    const capture = (property: PropertyId, value: AnimationValue) => {
      const reason = properties[property].unavailable(before, linked);
      if (reason) refused.push(reason); else this.pending.set(property, value);
    };
    if (moved) {
      const from = this.valueOf(step, 'motion.offset', local) as readonly number[];
      capture('motion.offset', from.map((value, axis) => round3(value + after.position[axis]! - before.position[axis]!)));
    }
    if (turn) {
      const from = this.valueOf(step, 'transform.rotation', local) as readonly number[];
      capture('transform.rotation', [from[0]!, round3(from[1]! + turn), from[2]!]);
    }
    if (resized) {
      const from = this.valueOf(step, 'transform.scale', local) as readonly number[];
      capture('transform.scale', from.map((value, axis) => round3(Math.max(0.01, Math.min(20, value * after.size[axis]! / before.size[axis]!)))));
    }
    // The object keeps its place in the room.
    const restored = { ...after, position: before.position, size: before.size };
    if (before.yaw === undefined) delete restored.yaw; else restored.yaw = before.yaw;
    if (before.angle === undefined) delete restored.angle; else restored.angle = before.angle;
    const kept: Room = { ...candidate, entities: candidate.entities.map(item => (item.id === step.entity ? restored : item)) };
    if (refused.length) queueMicrotask(() => this.host.report(`« ${before.label} » : ${refused[0]}`));
    const nothingElse = JSON.stringify(kept) === JSON.stringify(current);
    if (this.auto && this.pending.size) {
      const next = this.posed(reaction, step);
      this.pending.clear();
      if (next) {
        queueMicrotask(() => { this.host.report(`Clé posée à ${tidy(local)} s (Auto).`); this.refresh(); });
        return { ...kept, reactions: (kept.reactions ?? []).map(item => (item.id === next.id ? next : item)) };
      }
    }
    if (!nothingElse) return kept;
    queueMicrotask(() => { this.host.report('Pose en attente : ◆ Clé (K ou Entrée) l’enregistre à la tête de lecture, Échap l’abandonne.'); this.refresh(); });
    return 'held';
  }

  /** A ring of the turn tool while recording: the turn is held as a pose. */
  turn(axis: 'x' | 'y' | 'z', degrees: number, ids: readonly string[]): boolean {
    const reaction = this.host.reaction();
    const step = this.step(reaction);
    if (!reaction || !step || !ids.includes(step.entity)) return false;
    const entity = this.host.room()?.entities.find(item => item.id === step.entity);
    const reason = entity ? properties['transform.rotation'].unavailable(entity, false) : 'objet absent';
    if (reason) { this.host.report(reason); return true; }
    const next = [...this.valueOf(step, 'transform.rotation', this.local(reaction)) as readonly number[]];
    next[axis === 'x' ? 0 : axis === 'y' ? 1 : 2]! += degrees;
    this.pending.set('transform.rotation', next.map(round3));
    if (this.auto) return this.key();
    this.host.report(`Pose en attente (rotation ${axis.toUpperCase()} ${degrees > 0 ? '+' : ''}${degrees}°) : ◆ Clé (K) l’enregistre, Échap l’abandonne.`);
    this.refresh();
    return true;
  }

  /** K, Entrée and Échap while recording. */
  keyDown(event: KeyboardEvent): boolean {
    if (!this.target) return false;
    const field = event.target instanceof HTMLElement && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT' || event.target.tagName === 'TEXTAREA');
    if (field) return false;
    if ((event.key === 'k' || event.key === 'K') && !event.ctrlKey && !event.metaKey && !event.altKey) return this.key();
    if (event.key === 'Enter' && this.pending.size) return this.key();
    if (event.key === 'Escape') { if (!this.cancelPose()) this.stop(); return true; }
    return false;
  }

  // ---- Preview ------------------------------------------------------------------------------------

  /** Shows the reaction at the play head in the edit view (or stops showing it). */
  show(on: boolean) {
    this.previewing = on;
    this.refresh(false);
  }

  /** The preview again: the reaction's clips at the play head, with the pose held. */
  private refresh(redraw = true) {
    const room = this.host.room();
    let reaction = this.host.reaction();
    if (!this.previewing || !room || !reaction) {
      if (this.preview) { this.preview = undefined; this.host.preview(undefined); this.host.camera(undefined); }
      if (redraw) this.host.changed();
      return;
    }
    const step = this.step(reaction);
    if (step && this.pending.size) reaction = this.posed(reaction, step) ?? reaction;
    const index = (room.reactions ?? []).findIndex(item => item.id === reaction!.id);
    if (index < 0) return;
    const shown: Room = { ...room, reactions: (room.reactions ?? []).map((item, at) => (at === index ? reaction! : item)) };
    const made = reactionClips(shown);
    const mine = made.clips.filter(clip => clip.id.startsWith(`~r${index}-`));
    const animations = { ...room.animations, clips: [...(room.animations?.clips ?? []), ...mine], cameras: [...(room.animations?.cameras ?? []), ...made.cameras] };
    this.preview = new AnimationPreview({ ...shown, animations });
    const timeline = reactionTimeline(reaction.do, room.motions ?? []);
    let shot: { clip: string; local: number } | undefined;
    for (const item of timeline.items) {
      const clip = made.clipOf.get(item.step);
      if (!clip || this.playhead < item.start) continue;
      const local = this.playhead - item.start;
      if (item.step.do === 'shot') { if (local <= item.step.seconds) shot = { clip, local }; continue; }
      this.preview.engine.seek(clip, local);
    }
    this.preview.engine.step(0);
    this.host.preview(this.preview.engine);
    const shots = shot && this.cameraView ? this.preview.engine.compiled.byId.get(shot.clip)?.shots : undefined;
    this.host.camera(shots && this.preview.engine.shotPose(shots, shot!.local, 0, this.pose) ? this.pose : undefined);
    if (redraw) this.host.changed();
  }
}

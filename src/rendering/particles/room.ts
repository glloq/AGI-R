import { Matrix4, Quaternion, Vector3, type Camera, type Object3D, type Scene } from 'three';
import { particlesOf, particleWhen } from '../../content/particle-looks';
import type { ParticleJet } from '../../content/particles';
import type { Entity } from '../../content/room';
import { localSize, orientationMatrix } from '../../content/room-edit';
import { unseenVolume } from '../../content/unseen-volumes';
import type { World } from '../../runtime/world';
import type { RigWork } from '../kit/rigs';
import { ParticleLot, type Emitter } from './lot';

/** What the view draws of an entity by itself (merged with the decor, it has none). */
export interface ParticleItem { readonly entity: Entity; readonly object: Object3D; readonly shown?: boolean | undefined; readonly flow?: number | undefined }

/** What the particles read of the view that draws them. */
export interface ParticleView {
  readonly items: readonly ParticleItem[];
  readonly camera: Camera;
  /** Less of them: the Éco profile, or fewer animations asked by the player. */
  readonly calm: boolean;
  /** The Lab: the one chosen shows its particles whatever makes them come, and those an animation opens. */
  readonly editor?: { readonly chosen: { readonly id: string; readonly jets: readonly ParticleJet[] } | undefined; readonly animated: boolean } | undefined;
  work(entity: Entity, world: World): RigWork | undefined;
  /** Whether where it stands is in sight. */
  seen(entity: Entity): boolean;
}

interface Source extends Emitter { readonly entity: Entity; readonly item: ParticleItem | undefined; readonly rest: Quaternion; frame: Matrix4 }

const ONE = new Vector3(1, 1, 1);
/** Seconds between two pictures: thirty a second are enough, a fast screen is not asked for more. */
const STEP = 0.03;

/** The particles of a room that runs, or of the object being set in the Lab (docs/175). */
export class RoomParticles {
  private lot?: ParticleLot;
  private last = NaN;
  private sources: Source[] = [];
  private from?: readonly Entity[];
  private view!: ParticleView;
  private world!: World;
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();

  /** `made`: called when something new is in the scene, with the first object that lets particles out. */
  constructor(private readonly scene: Scene, private readonly made: () => void) {}

  /** In the air in the last picture. */
  get drawn() {
    return this.lot?.drawn ?? 0;
  }

  update(world: World, view: ParticleView): boolean {
    this.world = world;
    this.view = view;
    const { editor } = view;
    if (editor) {
      const { chosen } = editor;
      // The one chosen, as it is being set.
      const wanted = view.items.flatMap(item => {
        const jets = item.entity.id === chosen?.id ? chosen.jets : editor.animated && item.flow !== undefined ? particlesOf(item.entity) : [];
        return jets.length ? [{ item, jets }] : [];
      });
      if (wanted.length !== this.sources.length || wanted.some(({ item, jets }, k) => item !== this.sources[k]!.item || jets !== this.sources[k]!.jets)) this.sources = wanted.map(({ item, jets }) => this.source(item.entity, item, jets));
    } else if (this.from !== world.room.entities) {
      this.from = world.room.entities;
      const items = new Map(view.items.map(item => [item.entity.id, item]));
      this.sources = this.from.filter(entity => particlesOf(entity).length > 0).map(entity => this.source(entity, items.get(entity.id)));
    }
    if (!this.sources.length && !this.drawn) return false;
    // The clock of the Lab: nothing runs there.
    const seconds = editor ? performance.now() / 1000 : world.seconds;
    if (Math.abs(seconds - this.last) < STEP) return false;
    this.last = seconds;
    if (!this.lot) {
      this.lot = new ParticleLot(this.scene);
      this.made();
    }
    const shown = this.sources.filter(source => this.place(source));
    return this.lot.update(seconds, shown, view.camera, view.calm && !editor ? 0.5 : 1, Boolean(editor));
  }

  private source(entity: Entity, item: ParticleItem | undefined, jets = particlesOf(entity)): Source {
    const m = orientationMatrix(entity);
    const base = new Matrix4().makeRotationY((entity.angle ?? 0) * Math.PI / 180).multiply(new Matrix4().set(m[0]!, m[1]!, m[2]!, 0, m[3]!, m[4]!, m[5]!, 0, m[6]!, m[7]!, m[8]!, 0, 0, 0, 0, 1));
    // What its object turns by from now on is added to the way it was placed: a model keeps a turn of its own.
    const rest = new Quaternion().setFromRotationMatrix(base);
    if (item) rest.premultiply(new Quaternion().copy(item.object.quaternion).invert());
    const source: Source = { id: entity.id, entity, item, jets, size: localSize(entity), rest, frame: new Matrix4(), flow: jet => this.flow(source, jet) };
    return source;
  }

  /** Puts it where it is drawn; false when it is not. */
  private place({ entity, item, rest, frame }: Source) {
    const { view, world } = this;
    // The Lab cuts away the walls near its camera: what is being set there is shown all the same.
    // A volume the game never draws lets particles out all the same: a way to put some in thin air.
    if (!view.editor && (item && !unseenVolume(entity) ? !item.object.visible : !world.visible(entity) || !view.seen(entity))) return false;
    if (item) frame.compose(item.object.position, this.turn.copy(item.object.quaternion).multiply(rest), ONE);
    else frame.compose(this.at.set(...entity.position), rest, ONE);
    return true;
  }

  private flow({ entity, item }: Source, jet: ParticleJet) {
    const { view, world } = this;
    const when = particleWhen(jet);
    const asked = item?.flow;
    if (view.editor) return asked ?? (view.editor.animated && when === 'clip' ? 0 : 1);
    if (when === 'clip') return asked ?? 0;
    const share = asked ?? 1;
    if (when === 'signal') return world.active(jet.on!) ? share : 0;
    if (when === 'work') {
      const work = view.work(entity, world);
      if (!work) return (entity.mechanism?.type === 'conveyor' ? Math.abs(world.beltSpeed(entity.id)) > 0.05 : world.active(entity.id)) ? share : 0;
      if (!work.on) return 0;
      const during = jet.during;
      return !during || (work.share !== undefined && work.share >= during[0] && work.share <= during[1]) ? share : 0;
    }
    return share;
  }

  dispose() {
    this.lot?.dispose();
  }
}

import { analyzeLevel, applyOptimization, assetImpact, playRatios, viewTriangles, type AnalysisInput, type ExportDependency, type ExportInfo, type OptimizationAction, type ResourceReport } from '../../content/resources/analysis';
import { compileLevel } from '../../content/level-manifest';
import type { SceneCensus } from '../../content/resources/census';
import type { DesignProfile } from '../../content/resources/budgets';
import { textureIdsOf, modelIdsOf } from '../../content/room-bundle';
import { bundledModel } from '../../content/bundled-models';
import { gameTerminals } from '../../content/terminals';
import { sceneCensus, type CensusRoots } from '../../rendering/resource-census';
import type { Entity, Room } from '../../content/room';
import type { startSession } from '../session';

type Diagnostics = NonNullable<ReturnType<typeof startSession>['diagnostics']>;

/** What the Lab gives the monitor: read on demand, never per frame. */
export interface MonitorSources {
  /** The edited document, else the running room. */
  room(): Room | undefined;
  /**
   * Roots of the running view (a new session object after each rebuild). `content` moves when the
   * view's objects may have changed without a new document: textures, models and surfaces that
   * arrive after the build (a slow machine still adds them seconds after an undo).
   */
  view(): { readonly key: object; readonly content?: string; roots(): CensusRoots } | undefined;
  diagnostics(): Diagnostics | undefined;
  /** The Lab is testing the level (play), not editing it. */
  playing(): boolean;
  /** Room of the floor plan where the robot stands, while playing. */
  robotRoom(): string | undefined;
  /**
   * Diagnostics of the movement (ADR 0132): a debug layer of the view (track contacts, support
   * polygon, centre of gravity, speeds, blocks awake) and its read-out, written by the view only
   * while the layer is shown.
   */
  readonly physics?: { shown(): boolean; show(on: boolean): void; reading(): string };
}

/** One reading of the running engine (diagnostics, 2 Hz while it draws). */
export interface RuntimeSample {
  readonly at: number;
  readonly room: string | undefined;
  readonly fps: number | null;
  readonly targetFps: number;
  readonly intervalP50: number | null;
  readonly intervalP95: number | null;
  readonly intervalP99: number | null;
  readonly cpuP95: number | null;
  readonly calls: number;
  readonly triangles: number;
  readonly textureBytes: number;
  readonly geometries: number;
  readonly textures: number;
  readonly firstPlayableMs: number | undefined;
  readonly loadMs: number | undefined;
  readonly software: boolean | null;
}

/** A view of a level, as it was recensed. */
interface Seen { readonly room: Room; readonly census: SceneCensus }

const HISTORY = 120;
/** Edits in a row are analysed once, this long after the last one. */
const DEBOUNCE_MS = 250;
/**
 * At least this long between two analyses of the same level whose picture alone changed: while it
 * starts, its textures and meshes reach the GPU for seconds, and each analysis stops the game a moment.
 * Doubled after each of them, up to the longest: a level that is played keeps moving its picture.
 */
const PICTURE_MS = 1500;
const PICTURE_LONGEST_MS = 60_000;

/**
 * The Resource Monitor's controller (docs/51 § 11): the one place that analyses the level and
 * publishes snapshots to the bar, the popover and the modal. Event-driven: an analysis is
 * scheduled when the document, the session or the profile changes, never per frame. Its own
 * cost is measured (`cost`), so that it can be shown and kept negligible.
 */
export class ResourceMonitor {
  private current: ResourceReport | undefined;
  private analysed: { room: Room; view: object | undefined; content: string | undefined; profile: DesignProfile | undefined; exportInfo: ExportInfo | undefined; playing: boolean } | undefined;
  private census: { room: Room; view: object; content: string | undefined; value: SceneCensus } | undefined;
  /** The last edit view and the last game, and the content they show (docs/180). */
  private seen: { readonly edit?: Seen; readonly play?: Seen } = {};
  /** The two views the ratios below come from. */
  private compared: { readonly edit: Seen; readonly play: Seen } | undefined;
  private playRatio: { readonly level: string; readonly rooms: ReadonlyMap<string, number> } | undefined;
  private exportInfo: { room: Room; value: ExportInfo } | undefined;
  /** Bytes of stored dependencies, by id (they never change under an id). */
  private readonly dependencySizes = new Map<string, number | null>();
  /** Last measured gzip ratio of the room JSON, to estimate between measures. */
  private gzipRatio: number | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private analysedAt = 0;
  private pictureWait = PICTURE_MS;
  private readonly listeners = new Set<() => void>();
  private disposed = false;
  /** Profile tried in the modal without a document to store it in (playing a scene). */
  preview: DesignProfile | undefined;
  readonly samples: RuntimeSample[] = [];
  /** Sample with the longest p95 interval since the last « Tester les performances ». */
  worst: RuntimeSample | undefined;
  readonly cost = { analyses: 0, lastMs: 0, totalMs: 0, censusMs: 0 };
  /**
   * The last change of the global percentage caused by the author (an edit of the same level or a
   * new profile), for the bar's « 78 % → 81 % »; not a change of view (edit ↔ play) or of level.
   */
  change: { readonly before: number | null; readonly after: number | null; readonly at: number } | undefined;
  /** Inputs of the last analysis, to try a change without making it (gain, catalogue). */
  private inputs: AnalysisInput | undefined;

  constructor(private readonly sources: MonitorSources) {}

  get report() { return this.current; }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** Something may have changed: analysed again shortly if it did (several calls, one analysis). */
  invalidate() {
    if (this.disposed) return;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      const rest = this.pictureOnly() ? this.analysedAt + this.pictureWait - performance.now() : 0;
      // Asked again on its own: at rest, nothing else would.
      if (rest > 0) this.timer = setTimeout(() => { this.timer = undefined; this.analyse(); }, rest);
      else this.analyse();
    }, DEBOUNCE_MS);
  }

  /** The level, its view and the choices are those of the last analysis; only its picture moved. */
  private pictureOnly() {
    const known = this.analysed;
    const room = this.sources.room();
    return known !== undefined && room !== undefined && known.room === room && known.view === this.sources.view()?.key
      && known.profile === this.preview;
  }

  /** Analyses now if the document, the view or the profile changed (or `force`). */
  analyse(force = false) {
    if (this.disposed) return this.current;
    const room = this.sources.room();
    if (!room) {
      this.current = undefined;
      this.analysed = undefined;
      this.emit();
      return undefined;
    }
    const view = this.sources.view();
    const exportInfo = this.exportFor(room);
    const known = this.analysed;
    if (!force && known && known.room === room && known.view === view?.key && known.content === view?.content && known.profile === this.preview && known.exportInfo === exportInfo) return this.current;
    const started = performance.now();
    const census = this.censusFor(room, view, force);
    const previous = this.current;
    this.inputs = { room, ...(this.preview ? { profile: this.preview } : {}), ...(census ? { census } : {}), ...(exportInfo ? { exportInfo } : {}),
      ...(this.playRatio?.level === room.id ? { drawnInPlay: this.playRatio.rooms } : {}) };
    this.current = analyzeLevel(this.inputs);
    if (this.learnRatio(room, this.current.source)) {
      this.inputs = { ...this.inputs, drawnInPlay: this.playRatio!.rooms };
      this.current = analyzeLevel(this.inputs);
    }
    // An edit of the same level, or another profile: the bar shows the move for a moment.
    const playing = this.sources.playing();
    const authored = known && known.room.id === room.id && !playing && !known.playing && (known.room !== room || known.profile !== this.preview);
    if (authored && previous) {
      const before = previous.level.summary.percent;
      const after = this.current.level.summary.percent;
      if (Math.round(before ?? -1) !== Math.round(after ?? -1)) this.change = { before, after, at: performance.now() };
    } else if (!known || known.room.id !== room.id) this.change = undefined;
    const spent = performance.now() - started;
    this.pictureWait = !force && this.pictureOnly() ? Math.min(PICTURE_LONGEST_MS, this.pictureWait * 2) : PICTURE_MS;
    this.analysedAt = performance.now();
    this.cost.analyses++;
    this.cost.lastMs = spent;
    this.cost.totalMs += spent;
    this.analysed = { room, view: view?.key, content: view?.content, profile: this.preview, exportInfo, playing };
    this.emit();
    return this.current;
  }

  private censusFor(room: Room, view: ReturnType<MonitorSources['view']>, force: boolean) {
    if (!view) return undefined;
    if (!force && this.census && this.census.room === room && this.census.view === view.key && this.census.content === view.content) return this.census.value;
    const started = performance.now();
    try {
      const value = sceneCensus(view.roots());
      this.seen = { ...this.seen, [value.perEntity ? 'edit' : 'play']: { room, census: value } };
      // The play view merges the static decor: the census of the edit view of the same document,
      // object by object, stays the better source (docs/51 § 7).
      if (!value.perEntity && this.census?.room === room && this.census.value.perEntity) {
        this.census = { ...this.census, view: view.key, content: view.content };
        this.cost.censusMs = performance.now() - started;
        return this.census.value;
      }
      this.census = { room, view: view.key, content: view.content, value };
    } catch {
      // A view being rebuilt: no census this time, the analysis says so (partial).
      this.census = undefined;
    }
    this.cost.censusMs = performance.now() - started;
    return this.census?.value;
  }

  /**
   * Keeps what the game draws more than the edit view, once the same content was seen in both.
   * Returns whether that is new. Two analyses, at the change from one view to the other only.
   */
  private learnRatio(room: Room, source: string) {
    const { edit, play } = this.seen;
    if (!edit || !play || (this.compared?.edit === edit && this.compared.play === play)) return false;
    const other = edit.room === room ? play : edit;
    if (other.room !== room && compileLevel(other.room).source !== source) return false;
    this.compared = { edit, play };
    this.playRatio = { level: room.id, rooms: playRatios(viewTriangles(edit), viewTriangles(play)) };
    return true;
  }

  /**
   * The export as last measured for this document, else an incremental estimate: the JSON size of
   * the room with the last measured compression ratio and the sizes of dependencies already read.
   */
  private exportFor(room: Room): ExportInfo | undefined {
    if (this.exportInfo?.room === room) return this.exportInfo.value;
    if (this.gzipRatio === undefined) return undefined;
    const ids = [...textureIdsOf(room).map(id => ['texture', id] as const), ...modelIdsOf(room).filter(id => !bundledModel(id)).map(id => ['model', id] as const)];
    const jsonBytes = new TextEncoder().encode(JSON.stringify(gameTerminals(room))).length;
    return {
      jsonBytes, gzipBytes: Math.round(jsonBytes * this.gzipRatio), provenance: 'estimated',
      dependencies: ids.map(([kind, id]) => ({ id, label: id, kind, bytes: this.dependencySizes.has(id) ? this.dependencySizes.get(id)! : null })),
    };
  }

  /**
   * Measures the player export of the current document: the room « pour le jeu » compressed
   * (CompressionStream when the browser has it, else its raw size) and the stored bytes of its
   * imported textures and models. Bundled models ship with the game: listed apart, not counted.
   */
  async measureExport() {
    const room = this.sources.room();
    if (!room) return undefined;
    const json = JSON.stringify(gameTerminals(room));
    const bytes = new TextEncoder().encode(json);
    let gzipBytes: number | undefined;
    if (typeof CompressionStream === 'function') {
      try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
        gzipBytes = (await new Response(stream).arrayBuffer()).byteLength;
      } catch {
        gzipBytes = undefined;
      }
    }
    const dependencies: ExportDependency[] = [];
    const textures = textureIdsOf(room);
    const models = modelIdsOf(room).filter(id => !bundledModel(id));
    if (textures.length) {
      const { readTexture } = await import('../../loading/texture-store');
      for (const id of textures) {
        const stored = await readTexture(id).catch(() => undefined);
        const size = stored ? stored.bytes.size : null;
        this.dependencySizes.set(id, size);
        dependencies.push({ id, label: stored?.label ?? id, kind: 'texture', bytes: size });
      }
    }
    if (models.length) {
      const { readModel } = await import('../../loading/model-store');
      for (const id of models) {
        const stored = await readModel(id).catch(() => undefined);
        const size = stored ? stored.bytes.size : null;
        this.dependencySizes.set(id, size);
        dependencies.push({ id, label: stored?.label ?? id, kind: 'model', bytes: size });
      }
    }
    if (gzipBytes !== undefined && bytes.length) this.gzipRatio = gzipBytes / bytes.length;
    const value: ExportInfo = { jsonBytes: bytes.length, ...(gzipBytes !== undefined ? { gzipBytes } : {}), dependencies, provenance: 'measured' };
    if (this.disposed || this.sources.room() !== room) return value;
    this.exportInfo = { room, value };
    this.analyse();
    return value;
  }

  /** The level as it would be with an optimisation applied (nothing is changed); undefined if refused. */
  tryOptimization(action: OptimizationAction) {
    if (!this.inputs) return undefined;
    const room = applyOptimization(this.inputs.room, action);
    return room ? analyzeLevel({ ...this.inputs, room }) : undefined;
  }

  /**
   * What adding entities would cost (catalogue): `added` is the census of their objects, built
   * for this and never drawn. Undefined before the first analysis.
   */
  impact(entities: readonly Entity[], added?: SceneCensus) {
    if (!this.inputs || !entities.length) return undefined;
    const started = performance.now();
    const value = assetImpact(this.inputs, entities, added);
    this.cost.lastMs = performance.now() - started;
    return value;
  }

  /** A diagnostic of the running engine (2 Hz while it draws): kept while the level is tested. */
  record() {
    if (this.disposed || !this.sources.playing()) return;
    const data = this.sources.diagnostics();
    if (!data || data.firstPlayableMs === undefined) return;
    const sample: RuntimeSample = {
      at: performance.now(), room: this.sources.robotRoom(), fps: data.fps, targetFps: data.targetFps,
      intervalP50: data.intervalP50, intervalP95: data.intervalP95, intervalP99: data.intervalP99, cpuP95: data.cpuP95,
      calls: data.calls, triangles: data.triangles, textureBytes: data.textureMemory.total, geometries: data.geometries, textures: data.textures,
      firstPlayableMs: data.firstPlayableMs, loadMs: data.loadMs, software: data.software,
    };
    this.samples.push(sample);
    if (this.samples.length > HISTORY) this.samples.shift();
    if (sample.intervalP95 !== null && (!this.worst || (this.worst.intervalP95 ?? 0) < sample.intervalP95)) this.worst = sample;
    this.emit();
  }

  /** Diagnostics of the movement, if the Lab offers them. */
  get physics() { return this.sources.physics; }

  /** Shows or hides the movement's debug layer; the modal and the read-out follow. */
  showPhysics(on: boolean) {
    this.sources.physics?.show(on);
    this.emit();
  }

  /** Starts a new measuring window (« Tester les performances »). */
  resetMeasures() {
    this.samples.length = 0;
    this.worst = undefined;
    this.emit();
  }

  private emit() {
    for (const listener of [...this.listeners]) listener();
  }

  dispose() {
    this.disposed = true;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.listeners.clear();
    this.census = undefined;
    this.seen = {};
    this.compared = undefined;
    this.exportInfo = undefined;
    this.current = undefined;
    this.inputs = undefined;
    this.samples.length = 0;
  }
}

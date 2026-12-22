import { compactModel } from '../content/arcade-variants';
import { bootPacing, breathe, nextPaint, reportBoot, sliceGap } from '../loading/browser';
import { prepaintRoom } from '../rendering/surfaces/prepaint';
import { RobotPhoto, type DiskRecord } from '../rendering/robot-photo';
import { openCheckpointStore, readCheckpoint, readPhotoBlob, writeCheckpoint } from './checkpoint-store';
import { photoBlobKey, type Checkpoint } from '../runtime/checkpoint';
import { Journey, type ResumeResult } from '../runtime/journey';
import type { Room } from '../content/room';
import { kitAssetFor } from '../content/asset-kit';
import { loadKitAssets } from '../rendering/kit/decor-lots';
import { graphicsProfile, layout } from './layout';
import { initialProfile, ProfileAdvisor, type GraphicsProfile, type ProfileSource } from '../core/profile-advisor';
import { hasFloorLines, loadFloorLines, startSession } from './session';
import { hasCapsule, loadCapsuleVisual } from '../rendering/capsule-loader';
import { hasSlime, loadSlimeLot } from '../rendering/slime/loader';

/** The families of mechanisms a visit uses (lot OP-1, docs/61), loaded by the game before `mountPlayer`. */
export { loadFamilies, preloadFamily } from '../runtime/families';
import { modelCache, type ModelReader } from './active-models';
import { chooseStart, gameMenuMarkup, wirePauseMenu } from './game-menu';
import type { KitPack } from '../rendering/kit/pack';
/** OPTIM-2 (docs/119): the game asks for the sound player as it starts, beside the level. */
export { loadSoundPlayer } from '../audio/sound-loader';

/**
 * Sources of the author's browser a player may follow: the kit pack activated in the Studio and
 * the models imported there. The game passes none (ADR 0101 DP6: it depends on its package only);
 * the Lab's « Player » route passes both, so an author plays what they just built.
 */
export interface AuthorSources {
  readonly followKit?: (stage: HTMLElement, signal: AbortSignal, apply: (pack: KitPack) => void) => () => KitPack | undefined;
  readonly readModel?: ModelReader;
}

/** The rooms and the manifest of a campaign: from the game package, or from the Lab's sources. */
export interface CampaignSource {
  readonly rooms: readonly unknown[];
  readonly manifest: unknown;
}

/** The game's own screens (home and pause, lot G7): the game turns them on, the Lab's Player does not. */
export interface PlayerOptions {
  readonly menus?: boolean;
  /** The Neural Boot the game starts behind (lot NB); the Lab's Player has none. */
  readonly boot?: PlayerBoot;
}

/**
 * What the player tells the Neural Boot (lot NB, docs/neural-boot-v77-integration.md § 2): its real
 * steps, the home screen shown over the mini-world while a save is chosen, and the hand-over. The
 * first room is built and drawn behind the boot but held (no simulation, no input) until `handOver`.
 */
export interface PlayerBoot {
  step(line: string): void;
  /** The home screen goes over the mini-world while the player chooses; undefined puts it back. */
  choosing(home: HTMLElement | undefined): void;
  /** Resolves when the player entered the cube: the room starts. */
  readonly handOver: Promise<void>;
  /**
   * A room entered (`new`) or restarted (`over`) opens a Neural Boot of its own (greg, q. 391):
   * undefined when it cannot be shown (the room then opens directly, as in the Lab).
   */
  next?(kind: 'new' | 'over', room: Room): { readonly handOver: Promise<void>; fail(): void } | undefined;
}

/** The player of a campaign: game view, save, notebook, graphics profile (game and Lab). */
export function mountPlayer(host: HTMLElement, campaign: CampaignSource, author: AuthorSources = {}, options: PlayerOptions = {}) {
  const journey = new Journey([...campaign.rooms], campaign.manifest);
  const campaignTitle = journey.campaignTitle ?? 'AGI-R';
  const stage = layout(host, journey.active.room.title, `AGI-R · ${campaignTitle}`, `
    <p class="game-completion" data-completion role="status" hidden></p>${options.menus ? gameMenuMarkup(campaignTitle) : ''}`, `${options.menus ? '\n    <button type="button" data-open-menu title="Pause, aide, réglages, accueil">Menu</button>' : ''}
    <span class="game-info"><span data-progress></span><span data-checkpoint role="status">Lecture de la sauvegarde…</span><span data-profile-note role="status" hidden></span></span>
    <button type="button" data-open-notebook title="Questions, indices, disquettes et photos notés (touche M)">Carnet (M)</button>
    <button type="button" data-restart hidden>Recommencer la salle</button>`);
  const restart = host.querySelector<HTMLButtonElement>('[data-restart]')!;
  // The home screen covers the view (the stage is the positioned box).
  const homeScreen = host.querySelector<HTMLElement>('[data-game-home]');
  if (homeScreen) stage.append(homeScreen);
  const notebookOptions = {
    notebook: journey.notebook, roomTitle: (id: string) => journey.roomTitle(id),
    // A photo recorded on a floppy goes into the save: its picture as a PNG beside the checkpoint.
    onPhotoDisk: (record: DiskRecord) => keepDiskPhoto(record),
  };
  /**
   * Graphics profile of the visit (docs/engine/21): the player's choice if the browser kept one;
   * else « Économique » on software rendering; else « Normal », watched while the first images
   * are drawn and replaced once by « Économique » if the machine does not hold the rate.
   */
  const profileNote = host.querySelector<HTMLElement>('[data-profile-note]')!;
  const advisor = new ProfileAdvisor();
  let profileSource: ProfileSource | undefined;
  /** Pixels of the view at full resolution: a measured choice belongs to a view of that size. */
  const viewPixels = () => {
    const view = stage.querySelector('canvas') ?? stage;
    return view.clientWidth * view.clientHeight * devicePixelRatio ** 2;
  };
  function showProfile(source: ProfileSource) {
    profileSource = source;
    host.dataset.profileSource = source;
    const auto = source === 'auto-software' || source === 'auto-measured';
    profileNote.hidden = !auto;
    profileNote.textContent = auto ? ' · Profil Économique choisi pour cette machine (Réglages pour le changer)' : '';
  }
  const sessionOptions = {
    ...notebookOptions,
    // Every level of the game starts with R-01's boot (RB-2).
    robotBoot: true,
    // Game over (greg, 2026-12-12): « GO TO NEURAL BOOT » restarts the room from zero (the Neural
    // Boot branch routes this same restart through its mini-world).
    onRestart: () => restart.click(),
    onInterval: (interval: number | undefined, rate: number, floor: boolean) => {
      // Only a first launch left in « Normal » is judged, never against the player's settings, and
      // only once the adaptive resolution has nothing left to give (ADR 0135).
      if (profileSource !== 'default' || profile.value !== 'normal' || interval === undefined || !floor) return;
      if (!advisor.sample(interval, rate)) return;
      profile.value = 'eco';
      graphicsProfile({ profile: 'eco', source: 'auto-measured' }, viewPixels());
      showProfile('auto-measured');
      // After the frame that is being drawn.
      queueMicrotask(() => session?.setProfile(profile.value));
    },
  };
  host.querySelector<HTMLButtonElement>('[data-open-notebook]')!.onclick = () => session?.toggleNotebook();
  if (options.menus) {
    // Pause menu (lot G7): the session waits while it is open; « Retour à l'accueil » saves, then
    // opens the page again on its home screen.
    const openMenu = wirePauseMenu(host, paused => session?.setPaused(paused), () => {
      void save(true).catch(() => undefined).finally(() => location.reload());
    });
    host.querySelector<HTMLButtonElement>('[data-open-menu]')!.onclick = openMenu;
  }
  // A new note is saved like any other progress.
  journey.notebook.onChange(() => save());
  const progress = host.querySelector<HTMLElement>('[data-progress]')!;
  const completion = host.querySelector<HTMLElement>('[data-completion]')!;
  const visited = new Set<string>();
  function describe() {
    const rooms = journey.roomIds;
    visited.add(journey.active.room.id);
    const attempt = journey.attempt > 1 ? ` · essai ${journey.attempt}` : '';
    restart.hidden = !session?.world.body.empty;
    const carried = journey.carryingLabels;
    const cargo = carried.length ? ` · Transporte : ${carried.join(', ')}` : '';
    progress.textContent = `Salle ${rooms.indexOf(journey.active.room.id) + 1}/${rooms.length}${attempt} · ${visited.size} salle${visited.size > 1 ? 's' : ''} visitée${visited.size > 1 ? 's' : ''} pendant cette session${cargo}`;
    const message = journey.completion;
    completion.hidden = !message;
    if (message && completion.textContent !== message) completion.textContent = message;
  }
  const notice = host.querySelector<HTMLElement>('[data-checkpoint]')!;
  const photo = new RobotPhoto();
  const lifecycle = new AbortController();
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const title = host.querySelector('h1')!;
  let session: ReturnType<typeof startSession> | undefined;
  let database: IDBDatabase | undefined;
  let queued = '';
  let revision = 0;
  /** Floppy pictures not yet written (PNG Blobs by `photoBlobKey`). */
  const pictures = new Map<string, Blob>();
  /**
   * Floppy photos still being encoded: « Progression sauvegardée » waits for them, so a reload
   * right after « Garder » never loses the picture the notice promised.
   */
  let encoding = 0;
  /** Saves a floppy photo once its PNG is ready (the checkpoint never names a missing picture). */
  function keepDiskPhoto(record: DiskRecord) {
    encoding++;
    // The former « Progression sauvegardée » no longer holds until the photo is written.
    notice.textContent = 'Sauvegarde de la photo…';
    record.canvas.toBlob(blob => {
      encoding--;
      if (!blob) {
        save();
        return;
      }
      const saved = { disk: record.key, revision: record.revision, width: record.canvas.width, height: record.canvas.height, content: record.content };
      if (!journey.keepDiskPhoto(saved)) return;
      pictures.set(photoBlobKey(saved), blob);
      save();
    }, 'image/png');
  }
  /**
   * Saves the visit. The clock of each room (`time`) advances at every step: a routine save (a
   * diagnostic, a note) writes only when something else changed, so IndexedDB is not written
   * twice a second and « Progression restaurée » stays readable. `force` (leaving the page, going
   * home, entering or restarting a room) writes the clock as well.
   */
  function save(force = false) {
    if (!database || !session) return Promise.resolve();
    const checkpoint = journey.checkpoint();
    const signature = progressSignature(checkpoint);
    if (signature === queued && !pictures.size && !force) return Promise.resolve();
    queued = signature;
    const current = ++revision;
    const sent = new Map(pictures);
    return writeCheckpoint(database, checkpoint, sent).then(() => {
      for (const [key, blob] of sent) if (pictures.get(key) === blob) pictures.delete(key);
      if (current === revision && !encoding && !pictures.size) notice.textContent = 'Progression sauvegardée.';
    }).catch(() => {
      if (current === revision) {
        queued = '';
        notice.textContent = 'Sauvegarde locale indisponible.';
      }
    });
  }

  /** The home screen over the Neural Boot while the player chooses (lot NB). */
  async function choosing<T>(choice: Promise<T>) {
    if (options.boot && homeScreen) {
      homeScreen.classList.add('game-home--boot');
      options.boot.choosing(homeScreen);
      // Moved over the mini-world, the screen lost the focus `chooseStart` gave it.
      homeScreen.querySelector<HTMLButtonElement>('[data-home-continue]:not([hidden]), [data-home-new]')?.focus();
    }
    try {
      return await choice;
    } finally {
      homeScreen?.classList.remove('game-home--boot');
      options.boot?.choosing(undefined);
    }
  }

  async function start() {
    try {
      options.boot?.step('Lecture de la sauvegarde');
      const opened = await openCheckpointStore();
      if (lifecycle.signal.aborted) {
        opened.close();
        return;
      }
      database = opened;
      const saved = await readCheckpoint(opened);
      if (lifecycle.signal.aborted) return;
      // The game asks first (home screen): continue the saved visit, or start a new one over it.
      // What the save would give is known first (DP9): « Continuer » only for one that resumes.
      const found = saved === undefined ? undefined : await journey.resume(saved, false);
      if (lifecycle.signal.aborted) return;
      const resumes = found?.state === 'restored' || found?.state === 'migrated';
      // Behind the Neural Boot, a first visit starts at once: the home screen only offers a choice
      // when a save exists, over the mini-world (lot NB).
      const choice = !options.menus ? 'continue' : options.boot && found === undefined ? 'new'
        : await choosing(chooseStart(host, campaignTitle, found === undefined ? 'none' : resumes ? 'resumes' : 'other', lifecycle.signal));
      if (lifecycle.signal.aborted) return;
      if (choice === 'new') notice.textContent = 'Nouvelle partie.';
      else if (saved === undefined) notice.textContent = 'Nouvelle visite.';
      else notice.textContent = resumeNotice(await journey.resume(saved), id => journey.roomTitle(id));
      // A new game over a save writes its first checkpoint at once (the old one is replaced).
      queued = choice === 'new' && saved !== undefined ? '' : progressSignature(journey.checkpoint());
      // The photos of the floppies come back (a picture missing from the store is forgotten).
      for (const saved of [...journey.photos.values()]) {
        const blob = await readPhotoBlob(opened, photoBlobKey(saved)).catch(() => undefined);
        const picture = blob ? await createImageBitmap(blob).catch(() => undefined) : undefined;
        if (picture) photo.setDisk(saved.disk, picture, saved.content, saved.revision);
        else journey.photos.delete(saved.disk);
      }
      // A v2 save: its red photo memory goes on the first photo floppy, saved again as a PNG.
      const legacy = journey.legacyPhoto;
      journey.legacyPhoto = undefined;
      if (legacy) {
        const picture = new Image();
        picture.src = legacy.data.image;
        await picture.decode().then(() => {
          const content = { ...(legacy.data.code ? { code: legacy.data.code } : {}), images: legacy.data.images, throwRatio: legacy.data.throwRatio, aspect: Math.min(4, Math.max(0.25, picture.naturalWidth / Math.max(1, picture.naturalHeight))) };
          photo.setDisk(legacy.disk, picture, content, 1);
          const stored = photo.disk(legacy.disk);
          if (stored) keepDiskPhoto({ key: legacy.disk, ...stored });
        }).catch(() => undefined);
      }
      if (lifecycle.signal.aborted) return;
    } catch {
      notice.textContent = 'Sauvegarde locale indisponible.';
      // Without a save the home screen still opens the game (nothing to continue).
      if (options.menus && !database && !options.boot) await chooseStart(host, campaignTitle, 'none', lifecycle.signal);
    }
    if (lifecycle.signal.aborted) return;
    options.boot?.step('Décor et modèles du niveau');
    // The decor lots the visit uses (ADR 0106), before its first room: entering a room never waits.
    // Should one fail to download, its objects stay boxes of their size; the visit goes on.
    await loadKitAssets(journey.roomDocuments.flatMap(room => room.entities.filter(item => !compactModel(item)).map(kitAssetFor))).catch(() => undefined);
    // The floor lines' module (docs/54), only for a visit that has some: without it, no line is drawn.
    if (journey.roomDocuments.some(hasFloorLines)) await loadFloorLines().catch(() => undefined);
    // The workshop capsule's drawing (ADR 0148), only for a visit that has one.
    if (journey.roomDocuments.some(hasCapsule)) await loadCapsuleVisual().catch(() => undefined);
    if (journey.roomDocuments.some(hasSlime)) await loadSlimeLot().catch(() => undefined);
    if (lifecycle.signal.aborted) return;
    // Behind the Neural Boot: the room's surface pictures painted one by one (BOOT-1), then the
    // mini-world moves a moment before the room's construction freezes it.
    if (bootPacing()) await prepaintRoom(journey.active.room, sliceGap);
    await breathe();
    if (lifecycle.signal.aborted) return;
    try {
      // A kept choice builds the first room in its profile (OP-5); a first visit learns it below.
      const kept = graphicsProfile(undefined, viewPixels());
      session = startSession(stage, journey.active, undefined, transition, photo, { ...sessionOptions, ...(kept ? { profile: kept.profile } : {}), ...(options.boot ? { held: true } : {}) });
      if (options.boot) {
        const first = session;
        // The player entered the cube: this room starts, the view takes the keyboard.
        void options.boot.handOver.then(() => {
          if (lifecycle.signal.aborted || session !== first) return;
          first.release();
          stage.querySelector('canvas')?.focus();
        }, () => undefined);
      }
      const chosen = initialProfile(kept, session.environment.software ?? undefined);
      profile.value = chosen.profile;
      showProfile(chosen.source);
      session.setProfile(profile.value);
      dressModels();
      title.textContent = journey.active.room.title;
      describe();
      if (!queued) void save();
    } catch (error) {
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  }


  /** A room is being opened behind a Neural Boot: the robot cannot leave twice meanwhile. */
  let opening = false;

  /**
   * Opens a room behind a new Neural Boot (lot NB, q. 391): the boot is drawn first, the room is
   * built behind it, held (drawn, not simulated) until the player enters the cube. The room left
   * is paused at once and freed once the new one exists. `undo` puts the journey back on failure.
   */
  async function throughBoot(kind: 'new' | 'over', world: NonNullable<ReturnType<Journey['enter']>>, undo: () => void, failure: string) {
    if (!session) return false;
    const gate = options.boot?.next?.(kind, world.room);
    if (!gate) return false;
    const left = session;
    opening = true;
    left.setPaused(true);
    await nextPaint();
    if (bootPacing()) await prepaintRoom(world.room, sliceGap);
    await breathe();
    let replacement: ReturnType<typeof startSession>;
    try {
      replacement = startSession(stage, world, undefined, transition, photo, { ...sessionOptions, profile: profile.value, held: true });
    } catch {
      undo();
      gate.fail();
      left.setPaused(false);
      opening = false;
      stage.querySelector<HTMLElement>('[data-status]')!.textContent = failure;
      return true;
    }
    left.dispose();
    session = replacement;
    opening = false;
    const pack = activeKit();
    if (pack) session.applyKitPack(pack);
    dressModels();
    session.setProfile(profile.value);
    title.textContent = world.room.title;
    describe();
    save(true);
    void gate.handOver.then(() => {
      if (lifecycle.signal.aborted || session !== replacement) return;
      replacement.release();
      stage.querySelector('canvas')?.focus();
    }, () => undefined);
    return true;
  }

  function transition(id: string) {
    if (!session || opening) return;
    const previous = journey.active;
    const next = journey.enter(id);
    if (!next) return;
    if (options.boot?.next) {
      void throughBoot('new', next, () => { journey.active = previous; }, 'Impossible d’ouvrir la salle.').then(shown => {
        if (!shown) openDirectly(next, previous);
      });
      return;
    }
    openDirectly(next, previous);
  }

  function openDirectly(next: NonNullable<ReturnType<Journey['enter']>>, previous: Journey['active']) {
    if (!session) return;
    try {
      const replacement = startSession(stage, next, undefined, transition, photo, { ...sessionOptions, profile: profile.value });
      session.dispose();
      session = replacement;
      const pack = activeKit();
      if (pack) session.applyKitPack(pack);
      dressModels();
      session.setProfile(profile.value);
      title.textContent = next.room.title;
      stage.querySelector('canvas')?.focus();
      describe();
      save(true);
    } catch {
      journey.active = previous;
      stage.querySelector<HTMLElement>('[data-status]')!.textContent = 'Impossible d’ouvrir la salle.';
    }
  }

  const activeKit = author.followKit?.(stage, lifecycle.signal, pack => session?.applyKitPack(pack)) ?? (() => undefined);
  // Imported models of a room (docs/37): the kit draws them until they are loaded.
  const models = modelCache(lifecycle.signal, author.readModel);
  const dressModels = () => {
    const dressed = session;
    if (dressed) models.dress(dressed, dressed.world.room, () => session === dressed);
  };
  restart.onclick = async () => {
    if (!session || opening) return;
    session.endPlay('restart');
    const before = journey.checkpoint();
    // Behind the game's Neural Boot, in its recovery mode (q. 391); directly in the Lab.
    if (options.boot?.next) {
      const room = journey.restartActive();
      if (await throughBoot('over', room, () => journey.restore(before), 'Impossible de recommencer la salle.')) return;
      journey.restore(before);
    }
    if (!session) return;
    let replacement: ReturnType<typeof startSession>;
    try {
      replacement = startSession(stage, journey.restartActive(), undefined, transition, photo, { ...sessionOptions, profile: profile.value });
    } catch {
      // Keep the room as it was: the visit must never lose state on a failed restart.
      journey.restore(before);
      stage.querySelector<HTMLElement>('[data-status]')!.textContent = 'Impossible de recommencer la salle.';
      return;
    }
    session.dispose();
    session = replacement;
    session.setProfile(profile.value);
    const pack = activeKit();
    if (pack) session.applyKitPack(pack);
    dressModels();
    stage.querySelector('canvas')?.focus();
    describe();
    save(true);
  };
  profile.onchange = () => {
    graphicsProfile({ profile: profile.value as GraphicsProfile, source: 'manual' });
    showProfile('manual');
    session?.setProfile(profile.value);
  };
  stage.addEventListener('diagnostic', () => {
    save();
    describe();
  }, { signal: lifecycle.signal });
  window.addEventListener('pagehide', () => save(true), { signal: lifecycle.signal });
  void start();
  return () => {
    save(true);
    lifecycle.abort();
    session?.dispose();
    database?.close();
  };
}

/** What the player is told about the save (DP9): resumed, resumed from an earlier version, or a new visit and why. */
export function resumeNotice(result: ResumeResult, title: (room: string) => string) {
  switch (result.state) {
    case 'restored': return 'Progression restaurée.';
    case 'migrated': return result.reset.length
      ? `Progression reprise d’une version précédente du jeu ; recommencée(s) depuis le début : ${result.reset.map(title).join(', ')}.`
      : 'Progression reprise d’une version précédente du jeu.';
    case 'other-game': return 'Sauvegarde d’un autre jeu : nouvelle visite.';
    case 'changed': return 'Sauvegarde d’une version du jeu qui ne correspond plus : nouvelle visite.';
    case 'unreadable': return 'Sauvegarde illisible : nouvelle visite.';
  }
}

/** The progress a checkpoint records, without the clocks of the rooms (they advance at every step). */
export function progressSignature(checkpoint: Checkpoint) {
  // The clock and the play's statistics (Z-12) move every tick: they are not progress (they are
  // saved with the next checkpoint that has some).
  return JSON.stringify({ ...checkpoint, worlds: checkpoint.worlds.map(({ room, snapshot }) => ({ room, snapshot: { ...snapshot, time: 0, stats: undefined } })) });
}

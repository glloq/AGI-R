import { reportBoot } from '../loading/browser';
import { resolveLabScene } from '../content/lab-catalog';
import { initialProfile, type GraphicsProfile } from '../core/profile-advisor';
import { graphicsProfile, layout } from './layout';
import { startSession } from './session';
import { followActiveKit } from './active-kit';
import { modelCache } from './active-models';
import { readAuthorModel } from './author-sources';

/**
 * Player version of a demo room (`?page=jouer&scene=<clé>`, a scene or a station of the Lab
 * catalogue; the first demo when the key is missing): the same room and runtime as the Lab, with
 * the game's controls only — notebook, restart, help and settings. No file, editing or diagnostic
 * tool.
 */
export function mount(host: HTMLElement) {
  const requested = resolveLabScene(new URLSearchParams(location.search).get('scene')) ?? resolveLabScene('complexe')!;
  const station = requested.station ? requested.scene.stations?.find(item => item.key === requested.station) : undefined;
  const stage = layout(host, station?.label ?? requested.scene.label, 'AGI-R · Démo', '', `
    <button type="button" data-open-notebook title="Questions, indices, disquettes et photos notés (touche M)">Carnet (M)</button>
    <button type="button" data-restart>Recommencer</button>`);
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const lifecycle = new AbortController();
  let session: ReturnType<typeof startSession> | undefined;
  let room: unknown;
  const activeKit = followActiveKit(stage, lifecycle.signal, pack => session?.applyKitPack(pack));
  const models = modelCache(lifecycle.signal, readAuthorModel);
  const viewPixels = () => {
    const view = stage.querySelector('canvas') ?? stage;
    return view.clientWidth * view.clientHeight * devicePixelRatio ** 2;
  };

  /** Starts (or restarts) the room from the beginning; the previous run is freed once replaced. */
  function play() {
    let next: ReturnType<typeof startSession>;
    try {
      next = startSession(stage, room, undefined, undefined, undefined, { robotBoot: true, onRestart: () => play(), ...(session ? { profile: profile.value } : {}) });
    } catch (error) {
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      return;
    }
    const first = !session;
    session?.dispose();
    session = next;
    if (first) profile.value = initialProfile(graphicsProfile(undefined, viewPixels()), next.environment.software ?? undefined).profile;
    next.setProfile(profile.value);
    const pack = activeKit();
    if (pack) next.applyKitPack(pack);
    models.dress(next, next.world.room, () => session === next);
    stage.querySelector('canvas')?.focus();
  }

  host.querySelector<HTMLButtonElement>('[data-open-notebook]')!.onclick = () => session?.toggleNotebook();
  host.querySelector<HTMLButtonElement>('[data-restart]')!.onclick = () => { if (session) play(); };
  profile.onchange = () => {
    graphicsProfile({ profile: profile.value as GraphicsProfile, source: 'manual' });
    session?.setProfile(profile.value);
  };

  reportBoot(stage, { state: 'loading', text: 'Chargement de la salle…' });
  requested.scene.load(requested.station).then(loaded => {
    if (lifecycle.signal.aborted) return;
    room = loaded;
    play();
  }, (error: unknown) => {
    if (!lifecycle.signal.aborted) reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
  });
  return () => {
    lifecycle.abort();
    session?.dispose();
  };
}

import { reportBoot } from '../loading/browser';
import { roomSchema } from '../content/room-migrations';
import { importRoomModel, type RoomModel } from '../rendering/glb';
import type { KitPack } from '../rendering/kit/pack';
import { layout } from './layout';
import { startSession } from './session';
import { readStudioDraft } from './studio-draft';
import { modelCache } from './active-models';
import { readAuthorModel } from './author-sources';

export function mount(host: HTMLElement) {
  const stage = layout(host, 'Essai de salle', 'Test Studio', `
    <section class="panel">
      <a href="./?page=atelier&amp;resume=1">Retour au plan 2D</a>
      <h2>Trace des signaux</h2><pre data-trace aria-label="Trace de propagation"></pre>
    </section>`);
  const title = host.querySelector('h1')!;
  const hud = host.querySelector<HTMLElement>('[data-hud]')!;
  const trace = host.querySelector<HTMLElement>('[data-trace]')!;
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  let session: ReturnType<typeof startSession> | undefined;
  let model: RoomModel | undefined;
  let kit: KitPack | undefined;
  let disposed = false;
  const lifetime = new AbortController();
  const models = modelCache(lifetime.signal, readAuthorModel);
  profile.onchange = () => session?.setProfile(profile.value);
  stage.addEventListener('diagnostic', () => { trace.textContent = session?.trace.join('\n') ?? ''; });

  void (async () => {
    try {
      const draft = await readStudioDraft();
      if (!draft) throw new Error('Ouvrez une salle dans le Studio et choisissez « Jouer ici ».');
      const room = roomSchema.parse(JSON.parse(draft.json));
      const imported = draft.model && await importRoomModel(await draft.model.arrayBuffer(), room);
      const pack = draft.kit && await (await import('../rendering/kit/pack')).parseKitPack(await draft.kit.arrayBuffer());
      if (disposed) {
        imported?.dispose();
        pack?.dispose();
        return;
      }
      model = imported;
      kit = pack || undefined;
      const started = session = startSession(stage, room, model, undefined, undefined, { kit, profile: profile.value });
      models.dress(started, room, () => session === started);
      title.textContent = room.title;
      session.setProfile(profile.value);
    } catch (error) {
      model?.dispose();
      model = undefined;
      kit?.dispose();
      kit = undefined;
      if (disposed) return;
      hud.textContent = '';
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  })();

  return () => {
    disposed = true;
    session?.dispose();
    lifetime.abort();
    session = undefined;
    model?.dispose();
    model = undefined;
    kit?.dispose();
    kit = undefined;
  };
}

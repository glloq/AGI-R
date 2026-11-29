import annex from '../content/connection.json';
import overlay from '../content/connection-overlay.json';
import manifest from '../content/connection-campaign.json';
import room from '../content/reference.json';
import { Journey } from '../runtime/journey';
import { layout } from './layout';
import { startSession } from './session';

export function mount(host: HTMLElement) {
  const landing = {
    ...room,
    entities: [...room.entities, ...overlay.entities],
    links: [...room.links, ...overlay.links],
  };
  const journey = new Journey([landing, annex], manifest);
  const stage = layout(host, room.title, 'Player');
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const title = host.querySelector('h1')!;
  let session = startSession(stage, journey.active, undefined, transition);

  function transition(id: string) {
    const previous = journey.active;
    const next = journey.enter(id);
    if (!next) return;
    try {
      const replacement = startSession(stage, next, undefined, transition);
      session.dispose();
      session = replacement;
      session.setProfile(profile.value);
      title.textContent = next.room.title;
      stage.querySelector('canvas')?.focus();
    } catch {
      journey.active = previous;
      stage.querySelector<HTMLElement>('[data-status]')!.textContent = 'Impossible d’ouvrir la salle.';
    }
  }

  profile.onchange = () => session.setProfile(profile.value);
  return () => session.dispose();
}

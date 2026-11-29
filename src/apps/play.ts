import room from '../content/reference.json';
import { layout } from './layout';
import { startSession } from './session';

export function mount(host: HTMLElement) {
  const session = startSession(layout(host, room.title, 'Player'), room);
  host.querySelector('select')!.onchange = event => session.setProfile((event.target as HTMLSelectElement).value);
  return () => session.dispose();
}

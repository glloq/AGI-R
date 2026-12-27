import type { Countdown } from '../runtime/announcements';

/** Below this many seconds the countdown turns red and beats. */
export const URGENT_SECONDS = 3;

/** The time as shown: whole seconds rounded up (zero only when it is over), or tenths. */
export const countdownText = ({ seconds, tenths }: Pick<Countdown, 'seconds' | 'tenths'>) =>
  (tenths ? seconds.toFixed(1).replace('.', ',') : String(Math.ceil(seconds)));

/** The time left, large at the top of the screen: the shortest countdown of the level, or nothing. */
export function mountCountdownHud(host: HTMLElement) {
  const box = document.createElement('div');
  box.className = 'countdown';
  box.dataset.countdownHud = '';
  box.setAttribute('role', 'timer');
  box.hidden = true;
  const label = document.createElement('span'), time = document.createElement('strong');
  box.append(label, time);
  host.append(box);
  return {
    update(countdowns: readonly Countdown[]) {
      const first = countdowns.length > 1 ? [...countdowns].sort((a, b) => a.seconds - b.seconds)[0] : countdowns[0];
      if (box.hidden === !!first) box.hidden = !first;
      if (!first) return;
      const text = countdownText(first);
      if (time.textContent !== text) time.textContent = text;
      if (label.textContent !== first.label) label.textContent = first.label;
      box.toggleAttribute('data-urgent', first.seconds <= URGENT_SECONDS);
    },
    dispose() { box.remove(); },
  };
}

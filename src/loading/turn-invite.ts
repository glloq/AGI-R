/**
 * « Lying down, full screen » (TACTILE-2, docs/142), asked over the whole page. At the opening of
 * the game (`welcome`), before the boot screen: a browser only gives the full screen and the lock
 * of the orientation to a tap. An iPhone gives neither, so it is asked to turn, and nothing is
 * asked of one already lying down. Within a room, only a phone standing up is asked. Refusing
 * always works, and is kept for the visit.
 */
const uprightKey = 'agi-r-upright';
const TURN = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="10" rx="2"/><path d="M8 4a6 6 0 0 1 8 0M16 4V1.5M16 4h-2.5"/></svg>';

/** Resolves once answered (or the phone turned, where that is all there is to do); at once when there is nothing to ask. */
export function inviteToTurn({ welcome = false } = {}): Promise<void> {
  try { if (sessionStorage.getItem(uprightKey) === 'on') return Promise.resolve(); } catch { /* storage refused: ask */ }
  const lying = matchMedia('(orientation: landscape)');
  const full = document.fullscreenEnabled === true;
  if (document.querySelector('[data-touch-invite]') || document.fullscreenElement || (welcome && !full && lying.matches)) return Promise.resolve();
  const orientation = screen.orientation as (ScreenOrientation & { lock?(way: 'landscape'): Promise<void> }) | undefined;
  const always = welcome && full;
  const invite = Object.assign(document.createElement('div'), { className: 'touch-invite' });
  invite.dataset.touchInvite = always ? 'always' : 'upright';
  invite.setAttribute('role', 'dialog');
  const title = always ? 'Joue couché, en plein écran' : 'Tourne ton téléphone';
  invite.setAttribute('aria-label', title);
  invite.innerHTML = `${TURN}<strong>${title}</strong><span>Le jeu est plus grand couché.</span>`;
  return new Promise(resolve => {
    const answer = (text: string, name: string, run: () => void) => {
      const element = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
      element.dataset[name] = '';
      element.addEventListener('click', () => {
        run();
        invite.remove();
        resolve();
      });
      invite.append(element);
    };
    if (full) {
      answer(typeof orientation?.lock === 'function' ? 'Plein écran couché' : 'Plein écran', 'touchFullscreen', () => {
        void document.documentElement.requestFullscreen().then(() => orientation?.lock?.('landscape')).catch(() => undefined);
      });
    }
    answer(always ? 'Continuer sans' : 'Continuer debout', 'touchUpright', () => {
      try { sessionStorage.setItem(uprightKey, 'on'); } catch { /* asked again on the next page */ }
    });
    // Without the full screen, turning the phone is the answer (the style sheet hides the invite lying down).
    if (!always) lying.addEventListener('change', () => resolve(), { once: true });
    document.body.append(invite);
  });
}

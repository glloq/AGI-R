/**
 * The pause menu of the game (lot G7, ADR 0101 DP7). Only the game shows it (`src/game.ts`). There is
 * no home screen (greg, 2026-12-27): the game resumes its save by itself, or starts anew without one.
 * Help and settings are the dialogs of the page (`layout`), opened from here as well.
 */

/** Markup of the pause menu (with the state of the visit, `info`), placed in the page by `mountPlayer`. */
export const gameMenuMarkup = (title: string, info: string) => `
  <dialog class="studio-modal game-menu" data-game-menu aria-label="Pause">
    <h2>Pause</h2>
    <p class="hint">${title} : la partie attend, la progression est gardée.</p>
    ${info}
    <div class="game-menu-actions">
      <button type="button" data-menu-resume>Reprendre</button>
      <button type="button" data-menu-help>Aide</button>
      <button type="button" data-menu-settings>Réglages</button>
      <button type="button" data-menu-new></button>
    </div>
    <p class="hint" data-menu-note role="status"></p>
  </dialog>`;

/**
 * Wires the pause menu: opening it pauses the session, closing it resumes. « Nouvelle partie » asks
 * a second click, since the saved visit is erased (`restart`); closing the menu forgets the first one.
 */
export function wirePauseMenu(host: HTMLElement, pause: (paused: boolean) => void, restart: () => void) {
  const menu = host.querySelector<HTMLDialogElement>('[data-game-menu]')!;
  const fresh = host.querySelector<HTMLButtonElement>('[data-menu-new]')!;
  const note = host.querySelector<HTMLElement>('[data-menu-note]')!;
  let confirming = false;
  const ask = (asked: boolean) => {
    confirming = asked;
    fresh.textContent = asked ? 'Confirmer : effacer la partie sauvegardée' : 'Nouvelle partie';
    note.textContent = asked ? 'Tout recommencera depuis le début du jeu.' : '';
  };
  ask(false);
  const open = () => {
    if (menu.open) return;
    pause(true);
    menu.showModal();
    host.querySelector<HTMLButtonElement>('[data-menu-resume]')!.focus();
  };
  menu.addEventListener('close', () => {
    ask(false);
    pause(false);
    host.querySelector<HTMLElement>('canvas')?.focus();
  });
  host.querySelector<HTMLButtonElement>('[data-menu-resume]')!.onclick = () => menu.close();
  host.querySelector<HTMLButtonElement>('[data-menu-help]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-help]')!.showModal();
  host.querySelector<HTMLButtonElement>('[data-menu-settings]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-settings]')!.showModal();
  fresh.onclick = () => {
    if (!confirming) return ask(true);
    fresh.disabled = true;
    restart();
  };
  return open;
}

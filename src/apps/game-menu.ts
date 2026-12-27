/**
 * The game's own screens (lot G7, ADR 0101 DP7): a home screen before the first room, and a pause
 * menu during play. Only the game shows them (`src/game.ts`); the Lab's Player starts at once.
 * Help and settings are the dialogs of the page (`layout`), opened from here as well.
 */

export type StartChoice = 'continue' | 'new';

/** Markup of the home screen and of the pause menu (with the state of the visit, `info`), placed in the page by `mountPlayer`. */
export const gameMenuMarkup = (title: string, info: string) => `
  <section class="game-home" data-game-home aria-label="Accueil" hidden>
    <p class="mode">AGI-R</p>
    <h2></h2>
    <p class="game-home-note" data-home-note role="status"></p>
    <div class="game-home-actions">
      <button type="button" data-home-continue hidden>Continuer</button>
      <button type="button" data-home-new>Nouvelle partie</button>
      <button type="button" data-home-help>Aide</button>
      <button type="button" data-home-settings>Réglages</button>
    </div>
  </section>
  <dialog class="studio-modal game-menu" data-game-menu aria-label="Pause">
    <h2>Pause</h2>
    <p class="hint">${title} : la partie attend, la progression est gardée.</p>
    ${info}
    <div class="game-home-actions">
      <button type="button" data-menu-resume>Reprendre</button>
      <button type="button" data-menu-help>Aide</button>
      <button type="button" data-menu-settings>Réglages</button>
      <button type="button" data-menu-home>Retour à l’accueil</button>
    </div>
  </dialog>`;

/** The save found in this browser: none, one that resumes, or one of another game or version. */
export type SaveFound = 'none' | 'resumes' | 'other';

/**
 * Shows the home screen and waits for the player's choice. « Continuer » appears only with a
 * save that resumes (DP9); « Nouvelle partie » over any save asks a second click, since the save
 * will be replaced.
 */
export function chooseStart(host: HTMLElement, title: string, save: SaveFound, signal: AbortSignal): Promise<StartChoice> {
  const hasSave = save !== 'none';
  const home = host.querySelector<HTMLElement>('[data-game-home]')!;
  const proceed = host.querySelector<HTMLButtonElement>('[data-home-continue]')!;
  const fresh = host.querySelector<HTMLButtonElement>('[data-home-new]')!;
  const note = host.querySelector<HTMLElement>('[data-home-note]')!;
  home.querySelector('h2')!.textContent = title;
  proceed.hidden = save !== 'resumes';
  note.textContent = save === 'resumes' ? 'Une partie est sauvegardée dans ce navigateur.'
    : save === 'other' ? 'La sauvegarde de ce navigateur vient d’un autre jeu ou d’une version qui ne correspond plus : une nouvelle partie la remplacera.' : '';
  host.querySelector<HTMLButtonElement>('[data-home-help]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-help]')!.showModal();
  host.querySelector<HTMLButtonElement>('[data-home-settings]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-settings]')!.showModal();
  home.hidden = false;
  (save === 'resumes' ? proceed : fresh).focus();
  return new Promise(resolve => {
    let confirming = false;
    const done = (choice: StartChoice) => {
      home.hidden = true;
      resolve(choice);
    };
    proceed.onclick = () => done('continue');
    fresh.onclick = () => {
      if (!hasSave || confirming) return done('new');
      confirming = true;
      fresh.textContent = 'Confirmer : effacer la partie sauvegardée';
      note.textContent = 'La partie sauvegardée sera remplacée par la nouvelle.';
    };
    signal.addEventListener('abort', () => { home.hidden = true; }, { once: true });
  });
}

/**
 * Wires the pause menu: opening it pauses the session, closing it resumes; « Retour à l'accueil »
 * saves first, then shows the home screen again (`home`).
 */
export function wirePauseMenu(host: HTMLElement, pause: (paused: boolean) => void, home: () => void) {
  const menu = host.querySelector<HTMLDialogElement>('[data-game-menu]')!;
  const open = () => {
    if (menu.open) return;
    pause(true);
    menu.showModal();
    host.querySelector<HTMLButtonElement>('[data-menu-resume]')!.focus();
  };
  menu.addEventListener('close', () => {
    pause(false);
    host.querySelector<HTMLElement>('canvas')?.focus();
  });
  host.querySelector<HTMLButtonElement>('[data-menu-resume]')!.onclick = () => menu.close();
  host.querySelector<HTMLButtonElement>('[data-menu-help]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-help]')!.showModal();
  host.querySelector<HTMLButtonElement>('[data-menu-settings]')!.onclick = () => host.querySelector<HTMLDialogElement>('[data-settings]')!.showModal();
  host.querySelector<HTMLButtonElement>('[data-menu-home]')!.onclick = () => {
    menu.close();
    home();
  };
  return open;
}

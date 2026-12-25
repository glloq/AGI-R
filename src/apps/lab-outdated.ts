/**
 * The Lab left open while a new version of the site is published (bug of 2026-12-17, docs/status):
 * the ateliers load on first use from files named by their content, and a publication removes the
 * files of the former version. The page then cannot load an atelier it has not opened yet, while
 * the ones already open keep working (« seuls Construire et Orchestrer s'ouvrent »). The loads
 * forget such a failure (a later click tries again) and the Lab says why, with a button that
 * reloads the page once the draft of the room is written.
 */
import { labPart } from '../loading/lab-loader';
import './lab-outdated.css';

const EVENT = 'agi-lab-outdated';

/** A module of the build that the server no longer has (Chrome, Firefox, Safari wordings; Vite's CSS preload). */
export function isMissingChunk(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(text);
}

/** A missing module of the build: the Lab's notice is shown; true when it was one. */
export function tellMissingChunk(error: unknown) {
  if (!isMissingChunk(error)) return false;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: error }));
  return true;
}

/**
 * A lazy part of the Lab: loaded once, but a failed load is not kept, so the next request tries
 * again; a missing module of the build tells the Lab (its notice), any other error is thrown.
 * `label` names it in the loading window when it is slow to come (docs/154).
 */
export function lazyPart<T>(label: string, load: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return async (): Promise<T | undefined> => {
    pending ??= labPart(label, load());
    try {
      return await pending;
    } catch (error) {
      pending = undefined;
      if (!tellMissingChunk(error)) throw error;
      return undefined;
    }
  };
}

/** The notice of the Lab: shown once over the header, its button reloads after `beforeReload`. */
export function mountOutdatedNotice(host: HTMLElement, beforeReload: () => Promise<unknown>) {
  let notice: HTMLElement | undefined;
  const show = () => {
    if (notice?.isConnected) return;
    notice = document.createElement('div');
    notice.className = 'lab-outdated';
    notice.setAttribute('role', 'alert');
    notice.dataset.labOutdated = '';
    notice.innerHTML = '<span>Une nouvelle version du Lab a été publiée pendant que cette page était ouverte : cet atelier ne peut plus se charger. Rechargez la page (le niveau en cours est gardé dans « Charger »).</span> <button type="button" data-lab-reload>Recharger</button> <button type="button" data-lab-outdated-close aria-label="Fermer">×</button>';
    const reload = notice.querySelector<HTMLButtonElement>('[data-lab-reload]')!;
    reload.onclick = async () => {
      reload.disabled = true;
      try { await beforeReload(); } catch { /* The reload goes on: the last draft written stays. */ }
      location.reload();
    };
    notice.querySelector<HTMLButtonElement>('[data-lab-outdated-close]')!.onclick = () => notice?.remove();
    host.append(notice);
  };
  window.addEventListener(EVENT, show);
  return () => {
    window.removeEventListener(EVENT, show);
    notice?.remove();
  };
}

import { mountBootScreen } from './boot-screen';
import { loadingMode, saveLoadingMode, type BootUpdate, type LoadingMode } from './browser';

/**
 * Wires the boot screen of a page (game or Studio, same markup in `index.html` and `studio/index.html`):
 * loading mode, retry, and the `agi-boot` events a running page sends. Returns the app host and
 * the function that shows a boot state.
 */
export function wireBootPage() {
  const app = document.querySelector<HTMLElement>('#app')!;
  const boot = document.querySelector<HTMLElement>('#boot')!;
  const bootMessage = boot.querySelector<HTMLElement>('[data-boot-message]')!;
  const loadingSelect = boot.querySelector<HTMLSelectElement>('[data-loading-mode]')!;
  const retry = boot.querySelector<HTMLButtonElement>('[data-boot-retry]')!;
  const bootScreen = mountBootScreen(boot);
  if (loadingSelect.value === 'auto') loadingSelect.value = loadingMode();
  else saveLoadingMode(loadingSelect.value as LoadingMode);
  loadingSelect.onchange = () => saveLoadingMode(loadingSelect.value as LoadingMode);
  retry.onclick = () => location.reload();

  function showBoot(update: BootUpdate) {
    boot.hidden = update.state === 'ready';
    retry.hidden = update.state !== 'error';
    bootMessage.setAttribute('role', update.state === 'error' ? 'alert' : 'status');
    if (update.state !== 'ready') {
      bootMessage.textContent = update.text;
      loadingSelect.value = loadingMode();
    }
    bootScreen.update(update.state, update.state === 'loading' ? update.level : undefined);
  }
  app.addEventListener('agi-boot', event => showBoot((event as CustomEvent<BootUpdate>).detail));
  return { app, showBoot };
}

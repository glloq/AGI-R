import './style.css';
import { mountBootScreen } from './loading/boot-screen';
import { loadingMode, saveLoadingMode, type BootUpdate, type LoadingMode } from './loading/browser';

const routes = {
  '/play': () => import('./apps/play'),
  // AGI-R Studio (build, configure and test in one view) and its 2D plan and files tool.
  '/atelier': () => import('./apps/studio'),
  '/studio-test': () => import('./apps/studio-test'),
  '/lab': () => import('./apps/lab'),
  // A demo room for players: the game's controls only (?page=jouer&scene=<clé>).
  '/jouer': () => import('./apps/demo'),
  '/benchmark': () => import('./apps/benchmark'),
};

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

let cleanup: (() => void) | undefined;
let revision = 0;
async function navigate() {
  cleanup?.();
  cleanup = undefined;
  const current = ++revision;
  const hash = location.hash.slice(1).split('?')[0] ?? '';
  const page = new URLSearchParams(location.search).get('page');
  if (!page && hash === '/studio') {
    location.replace('./?page=studio');
    return;
  }
  const path: keyof typeof routes = page === 'atelier' || page === 'studio-test' || page === 'jouer' ? `/${page}`
    : page === 'studio' || page === 'sandbox' || !Object.hasOwn(routes, hash) || hash === '/studio-test' || hash === '/atelier' || hash === '/jouer' ? '/lab' : hash as keyof typeof routes;
  showBoot({ state: 'loading', text: path === '/atelier' ? 'Ouverture du plan 2D…' : 'Chargement du moteur…' });
  try {
    const { mount } = await routes[path]();
    if (current !== revision) return;
    cleanup = mount(app);
    if (path === '/atelier') showBoot({ state: 'ready' });
  } catch (error) {
    if (current !== revision) return;
    showBoot({ state: 'error', text: error instanceof Error ? error.message : String(error) });
  }
}

// Release the preview renderer even when the browser keeps the document in its back/forward cache.
if (new URLSearchParams(location.search).get('page') === 'studio-test') {
  window.addEventListener('pagehide', () => {
    revision++;
    cleanup?.();
    cleanup = undefined;
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) void navigate();
  });
}

window.addEventListener('hashchange', () => void navigate());
void navigate();

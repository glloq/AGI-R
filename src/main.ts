import './style.css';
import { wireBootPage } from './loading/boot-page';
import { useAuthorTextures } from './loading/author-textures';
import { useLabColorPicker } from './apps/color-picker/use-lab-color-picker';

// The Studio and the Lab show the textures imported in this browser; the game does not (src/game.ts).
useAuthorTextures(async id => (await import('./loading/texture-store')).textureImage(id));

// Every colour field of the Studio and the Lab opens the Lab's colour picker, not the browser's.
useLabColorPicker();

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

// Every decor lot of the kit (ADR 0106), with the first page: the Studio's catalogue offers them all.
// Every family of mechanisms too (lot OP-1, docs/61): a room of the Lab can use them all.
const loadDecor = () => import('./apps/studio-decor').then(module => Promise.all([module.loadStudioDecor(), module.loadStudioFamilies()]));

const { app, showBoot } = wireBootPage();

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
    const [{ mount }] = await Promise.all([routes[path](), loadDecor()]);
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

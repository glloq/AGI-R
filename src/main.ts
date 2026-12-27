import './loading/preview-storage';
import './loading/build-stamp';
import './style.css';
import { nextPaint } from './loading/browser';
import { mountLabLoader } from './loading/lab-loader';
import { useAuthorTextures } from './loading/author-textures';
import { useLabColorPicker } from './apps/color-picker/use-lab-color-picker';
import { GAME_ADDRESSES } from './loading/game-addresses';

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
const studioDecor = () => import('./apps/studio-decor');

const app = document.querySelector<HTMLElement>('#app')!;
/** The one loading window of these pages (docs/154); the Neural Boot belongs to the published game. */
const loader = mountLabLoader(app);

let cleanup: (() => void) | undefined;
let revision = 0;
async function navigate() {
  cleanup?.();
  cleanup = undefined;
  const current = ++revision;
  const hash = location.hash.slice(1).split('?')[0] ?? '';
  const params = new URLSearchParams(location.search);
  const page = params.get('page');
  // A real level is played as the exported game, Neural Boot first (greg, 2026-12-27): this page keeps the
  // test maps. The dev server builds no level page.
  const game = page === 'jouer' && import.meta.env.PROD ? GAME_ADDRESSES[params.get('scene') ?? ''] : undefined;
  if (game !== undefined) {
    location.replace(`${import.meta.env.BASE_URL}${game}`);
    return;
  }
  if (!page && hash === '/studio') {
    location.replace('./?page=studio');
    return;
  }
  const path: keyof typeof routes = page === 'atelier' || page === 'studio-test' || page === 'jouer' ? `/${page}`
    : page === 'studio' || page === 'sandbox' || !Object.hasOwn(routes, hash) || hash === '/studio-test' || hash === '/atelier' || hash === '/jouer' ? '/lab' : hash as keyof typeof routes;
  // The first load counts from the click on the link (`performance` starts there).
  loader.begin(current === 1 ? `page${location.search}${location.hash}` : undefined, 'Page du Lab', 0.05, current === 1 ? 0 : undefined);
  // The scene of the address downloads beside the Lab, not after it (docs/162).
  if (path === '/lab') void import('./apps/lab-ahead').then(module => module.openSceneAhead()).catch(() => undefined);
  try {
    const [{ mount }] = await loader.tasks<[Awaited<ReturnType<(typeof routes)[typeof path]>>, void, void]>([
      [path === '/atelier' ? 'Plan 2D' : 'Moteur et interface', routes[path]()],
      ['Objets du catalogue', studioDecor().then(module => module.loadStudioDecor())],
      ['Mécanismes et sons', studioDecor().then(module => module.loadStudioFamilies())],
    ], 0.4);
    if (current !== revision) return;
    // The page is built in one go: what was loaded is on screen first.
    await nextPaint();
    if (current !== revision) return;
    cleanup = mount(app);
    if (path === '/atelier') loader.update({ state: 'ready' });
  } catch (error) {
    if (current !== revision) return;
    loader.update({ state: 'error', text: error instanceof Error ? error.message : String(error) });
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

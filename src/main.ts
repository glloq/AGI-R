import './loading/preview-storage';
import './loading/build-stamp';
import './style.css';
import { wireBootPage } from './loading/boot-page';
import { breathe } from './loading/browser';
import { LAB_BOOT, mountNeuralBoot, type NeuralBoot } from './loading/neural-boot';
import { rotateLore } from './loading/neural-boot-lore';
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

/**
 * The Neural Boot of the Lab (greg, 2026-12-13) during the first load of the page; `?boot=classique`
 * or a browser without a 2D canvas keep the classic screen. Later loads use the compact card.
 * As in the game, the cube opens once the Lab is ready and the player enters it (Échap: straight
 * in), the load leaving the mini-world room to move. Under automation (`navigator.webdriver`, the
 * browser tests) the boot leaves as soon as the Lab is ready, as before.
 */
const automated = navigator.webdriver === true;
const host = document.querySelector<HTMLElement>('#neural-boot');
const neural: NeuralBoot | undefined = host && new URLSearchParams(location.search).get('boot') !== 'classique'
  ? mountNeuralBoot(host, LAB_BOOT, () => freeLab(), { pace: !automated }) : undefined;
/** The Lab under the boot takes neither focus nor keys (Z Q S D fly the ball) until the boot leaves. */
const labPage = document.querySelector<HTMLElement>('#app')!;
function freeLab() {
  labPage.inert = false;
  window.removeEventListener('keydown', skip, true);
}
function skip(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !neural) return;
  neural.close();
  freeLab();
}
if (neural && !automated) {
  labPage.inert = true;
  window.addEventListener('keydown', skip, true);
}
// Decorative in the Lab (nothing to do there, it leaves by itself): out of the accessibility tree, so
// the Lab's own heading and controls stay the only ones while it covers them.
if (neural) {
  host!.setAttribute('aria-hidden', 'true');
  document.querySelector<HTMLElement>('#boot')!.hidden = true;
}
else host?.remove();
// The internal transmissions in its Zindustries panel, as in the game.
const lore = neural ? rotateLore(text => neural.setText(text), () => live()) : undefined;
/** The page's words for a step, shortened to the boot's log (lines of 36 signs). */
const SHORT: Record<string, string> = {
  'Validation de la salle et préparation WebGL…': 'Salle et contexte WebGL',
  'Préparation des shaders…': 'Compilation des shaders',
};
let steps = 0;
const live = () => neural !== undefined && (neural.phase === 'boot-visible' || neural.phase === 'loading');
const { app, showBoot } = wireBootPage({
  compact: neural !== undefined,
  route: update => {
    if (!neural || !live()) return false;
    if (update.state === 'loading') {
      // No weights known for the Lab's loads: each real step moves the bar a little, never to the end.
      neural.step(SHORT[update.text] ?? update.text.replace(/…/g, ''), Math.min(0.9, 0.15 * ++steps));
      if (update.level) lore?.level(update.level);
      return true;
    }
    if (update.state === 'ready') {
      if (automated) neural.close();
      else if (neural.ready()) neural.setText('Lab prêt : entre dans le cube (Échap : tout de suite).');
      return true;
    }
    // An error: the boot gives way, the classic screen shows the message and « Réessayer ».
    neural.fail();
    freeLab();
    return false;
  },
});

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
    // Behind the Neural Boot: the mini-world moves a moment before the Lab's construction freezes it.
    await breathe();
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

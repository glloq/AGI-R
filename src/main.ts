import './style.css';

const routes = {
  '/play': () => import('./apps/play'),
  '/studio': () => import('./apps/studio'),
  '/studio-test': () => import('./apps/studio-test'),
  '/lab': () => import('./apps/lab'),
  '/benchmark': () => import('./apps/benchmark'),
};

const app = document.querySelector<HTMLElement>('#app')!;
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
  const path: keyof typeof routes = page === 'studio' || page === 'studio-test' ? `/${page}`
    : page === 'sandbox' || !Object.hasOwn(routes, hash) || hash === '/studio-test' ? '/lab' : hash as keyof typeof routes;
  for (const link of document.querySelectorAll('nav a')) {
    const href = link.getAttribute('href');
    if ((href === './?page=sandbox' && path === '/lab') || (href === './?page=studio' && path === '/studio')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  try {
    const { mount } = await routes[path]();
    if (current === revision) cleanup = mount(app);
  } catch (error) {
    if (current !== revision) return;
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = error instanceof Error ? error.message : String(error);
    app.replaceChildren(message);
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

import './style.css';

const routes = {
  '/play': () => import('./apps/play'),
  '/studio': () => import('./apps/studio'),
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
  const path = Object.hasOwn(routes, hash) ? hash as keyof typeof routes : '/play';
  for (const link of document.querySelectorAll('nav a')) {
    if (link.getAttribute('href') === `#${path}`) link.setAttribute('aria-current', 'page');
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

window.addEventListener('hashchange', () => void navigate());
void navigate();

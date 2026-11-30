import { roomTemplates } from '../content/room-templates';
import { catalogMarkup } from './studio-catalog';

/**
 * AGI-R Studio layout: one 3D view in the middle, the catalogue on the left, the inspector on
 * the right and the test tools below. Side panels resize with their splitters and hide from the
 * toolbar; the view keeps the remaining space, also while testing. Widths are remembered per
 * browser (a convenience: nothing breaks without storage).
 */
export function studioLayout(host: HTMLElement, title: string, inspector: string, tests: string) {
  const templates = Object.entries(roomTemplates).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
  host.innerHTML = `
    <section class="workspace studio-shell" data-studio>
      <div class="toolbar studio-top">
        <div><p class="mode">AGI-R Studio</p><h1></h1></div>
        <div class="studio-actions">
          <button type="button" data-edit-mode aria-pressed="false">Éditer</button>
          <details class="studio-new" data-new-room>
            <summary>Nouvelle salle</summary>
            <form data-new-room-form>
              <label>Modèle de salle <select name="template">${templates}</select></label>
              <label>Largeur (m) <input name="width" type="number" min="2" max="12" step="0.1" value="6" required></label>
              <label>Profondeur (m) <input name="depth" type="number" min="2" max="12" step="0.1" value="6" required></label>
              <label>Hauteur (m) <input name="height" type="number" min="2" max="4" step="0.1" value="2.5" required></label>
              <button type="submit">Créer et éditer</button>
            </form>
          </details>
          <label>Profil <select data-profile>
            <option value="normal">Normal · 20 FPS</option>
            <option value="eco">Économique · 20 FPS</option>
            <option value="fluid">Fluidité · 30 FPS</option>
          </select></label>
          <span class="studio-toggles" role="group" aria-label="Panneaux">
            <button type="button" data-toggle-panel="left" aria-pressed="true">Catalogue</button>
            <button type="button" data-toggle-panel="right" aria-pressed="true">Inspecteur</button>
            <button type="button" data-toggle-panel="tests" aria-pressed="true">Tests</button>
          </span>
        </div>
      </div>
      <div class="studio-body" data-studio-body>
        <aside class="panel studio-left" data-panel="left" aria-label="Catalogue">${catalogMarkup}</aside>
        <div class="studio-splitter" data-splitter="left" role="separator" aria-orientation="vertical" aria-label="Largeur du catalogue" tabindex="0"></div>
        <div class="studio-center">
          <div class="stage">
            <span class="robot-aim" aria-hidden="true">+</span>
            <output data-hud>Initialisation WebGL 2…</output>
            <output data-status role="status"></output>
          </div>
          <p class="controls"><kbd>ZQSD</kbd> ou flèches · <kbd>A</kbd> Vue du robot · Glisser pour tourner la vue (vers le haut : regarder le plafond) · Molette pour l’éloigner · <kbd>E</kbd> Interagir · <kbd>P</kbd> Projeter · <kbd>G</kbd> Saisir · <kbd>F</kbd> Lampe · <kbd>&amp;</kbd>/<kbd>é</kbd> Tête. En édition : clic pour choisir, glisser pour déplacer, <kbd>R</kbd> quart de tour, <kbd>Page↑</kbd>/<kbd>Page↓</kbd> hauteur.</p>
        </div>
        <div class="studio-splitter" data-splitter="right" role="separator" aria-orientation="vertical" aria-label="Largeur de l’inspecteur" tabindex="0"></div>
        <aside class="panel studio-right" data-panel="right" aria-label="Inspecteur">
          <p class="hint" data-play-hint>Mode Jeu. Passez en « Éditer » pour construire la salle : la simulation se met en pause.</p>
          <div class="actions studio-scene-tools" data-scene-tools hidden>
            <button type="button" data-tool-aim>Viser une cible</button>
            <button type="button" data-tool-link title="Relier le signal de la sélection à l’objet cliqué dans la vue">Relier dans la vue</button>
            <button type="button" data-tool-spawn>Placer le départ du robot</button>
            <button type="button" data-open-settings>Réglages de l’objet…</button>
            <button type="button" data-open-room>Réglages de la salle…</button>
          </div>
          ${inspector}
        </aside>
      </div>
      <section class="studio-tests" data-panel="tests" aria-label="Outils de test">${tests}</section>
    </section>`;
  host.querySelector('h1')!.textContent = title;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const body = host.querySelector<HTMLElement>('[data-studio-body]')!;
  const remember = (key: string, value?: string) => {
    try {
      if (value === undefined) return localStorage.getItem(`agi-r-studio-${key}`) ?? undefined;
      localStorage.setItem(`agi-r-studio-${key}`, value);
    } catch {
      // Private mode or blocked storage: the layout simply is not remembered.
    }
    return undefined;
  };
  for (const side of ['left', 'right'] as const) {
    const saved = Number(remember(`${side}-width`));
    if (saved >= 180 && saved <= 560) body.style.setProperty(`--${side}`, `${saved}px`);
    const splitter = host.querySelector<HTMLElement>(`[data-splitter="${side}"]`)!;
    const resize = (width: number) => {
      const clamped = Math.round(Math.max(180, Math.min(560, width)));
      body.style.setProperty(`--${side}`, `${clamped}px`);
      remember(`${side}-width`, String(clamped));
    };
    splitter.onpointerdown = event => {
      splitter.setPointerCapture(event.pointerId);
      const rect = body.getBoundingClientRect();
      splitter.onpointermove = move => resize(side === 'left' ? move.clientX - rect.left : rect.right - move.clientX);
      splitter.onpointerup = () => { splitter.onpointermove = null; };
    };
    splitter.onkeydown = event => {
      const current = parseFloat(getComputedStyle(body).getPropertyValue(`--${side}`)) || 280;
      const delta = (event.key === 'ArrowRight' ? 20 : event.key === 'ArrowLeft' ? -20 : 0) * (side === 'left' ? 1 : -1);
      if (delta) resize(current + delta);
    };
  }
  for (const toggle of host.querySelectorAll<HTMLButtonElement>('[data-toggle-panel]')) {
    const name = toggle.dataset.togglePanel!;
    const apply = (visible: boolean) => {
      shell.toggleAttribute(`data-hide-${name}`, !visible);
      toggle.setAttribute('aria-pressed', String(visible));
    };
    apply(remember(`${name}-hidden`) !== 'true');
    toggle.onclick = () => {
      const visible = toggle.getAttribute('aria-pressed') !== 'true';
      apply(visible);
      remember(`${name}-hidden`, String(!visible));
    };
  }
  return host.querySelector<HTMLElement>('.stage')!;
}

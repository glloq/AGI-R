import { roomTemplates } from '../content/room-templates';
import { sceneTreeMarkup } from './scene-tree';
import { catalogMarkup } from './studio-catalog';
import { visualSecretMarkup } from './visual-secret-dialog';
import { lightingPanelMarkup } from './lighting-panel';
import { floorPlanMarkup } from './floor-plan-dialog';
import { controlsHelp, showMetrics, soundEnabled } from './layout';

/**
 * AGI-R Studio layout: one 3D view in the middle, the test tools below. Left: choosing (the
 * selection, the scene tree) and adding (the catalogue). Right: the inspector, which only sets
 * the selection or the room (docs/20-agir-studio.md, « Responsabilités des panneaux »). Side panels resize with their splitters and hide from the
 * toolbar; the view keeps the remaining space, also while testing. Widths are remembered per
 * browser (a convenience: nothing breaks without storage).
 */
export function studioLayout(host: HTMLElement, title: string, inspector: string, tests: string) {
  const templates = Object.entries(roomTemplates).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
  host.innerHTML = `
    <section class="workspace studio-shell" data-studio>
      <div class="toolbar studio-top">
        <div class="studio-title"><p class="mode">AGI-R Studio</p><h1></h1></div>
        <div class="studio-actions">
          <span class="studio-scene"><label for="lab-scene">Scène</label> <select id="lab-scene" data-scene></select></span>
          <span class="studio-scene" data-station-wrap hidden><label for="lab-station">Station</label> <select id="lab-station" data-station></select></span>
          <button type="button" data-reset title="Recommencer la salle depuis le début">Réinitialiser la scène</button>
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
          <button type="button" data-open-floor-plan title="Pièces, murs et portes sur un plan 2D, textures par pièce ; crée une salle ou reconstruit celle en cours">Plan d’étage…</button>
          <span class="studio-toggles" role="group" aria-label="Panneaux">
            <button type="button" data-toggle-panel="left" data-edit-only aria-pressed="true">Catalogue</button>
            <button type="button" data-toggle-panel="right" data-edit-only aria-pressed="true">Inspecteur</button>
            <button type="button" data-toggle-panel="tests" aria-pressed="false">Tests</button>
          </span>
          <button type="button" data-open-lighting title="Ambiance et toutes les lumières de la salle, avec leurs ombres">Éclairage</button>
          <button type="button" data-open-help>Aide</button>
          <button type="button" data-open-settings>Réglages</button>
        </div>
      </div>
${lightingPanelMarkup}
${floorPlanMarkup}
      <dialog class="studio-modal" data-help aria-label="Aide">
        <h2>Aide</h2>
        <p data-guide></p>
        ${controlsHelp}
        <h3>En édition</h3>
        <p>Clic : choisir un objet ou une face (<kbd>Maj</kbd>+clic : plusieurs) · glisser l’objet : le déplacer · <kbd>R</kbd> : quart de tour · <kbd>Suppr</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd>. Vue : glisser dans le vide pour tourner, clic droit ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour déplacer, molette pour zoomer, barre Dessus / ¾ / Face / Robot.</p>
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-settings aria-label="Réglages">
        <h2>Réglages</h2>
        <label>Profil <select data-profile>
          <option value="normal">Normal · 20 FPS</option>
          <option value="eco">Économique · 20 FPS</option>
          <option value="fluid">Fluidité · 30 FPS</option>
        </select></label>
        <label>Chargement de la prochaine scène <select data-next-loading>
          <option value="auto">Automatique</option>
          <option value="eco">Économique</option>
          <option value="fast">Rapide</option>
        </select></label>
        <label>Modèle du robot à la prochaine scène <select data-robot-detail>
          <option value="light">Low poly (par défaut, moins de 600 triangles)</option>
          <option value="detailed">Détaillé (GLB, 4 777 triangles)</option>
        </select></label>
        <label class="inline"><input type="checkbox" data-show-metrics> Afficher les mesures (images par seconde, appels de rendu)</label>
        <label class="inline"><input type="checkbox" data-sound> Sons (commandes, portes, plaques, réponses)</label>
        <output data-load-details></output>
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      ${visualSecretMarkup}
      <div class="studio-body" data-studio-body>
        <aside class="panel studio-left" data-panel="left" aria-label="Catalogue">
          <label class="studio-pick" title="Choisir l’objet à régler dans l’inspecteur (aussi : clic dans la vue ou dans l’arborescence)">Entité <select data-edit-entity></select></label>
          <div class="studio-left-tabs" role="tablist" aria-label="Panneau de gauche">
            <button type="button" role="tab" data-left-tab="catalog" aria-selected="true">Catalogue</button>
            <button type="button" role="tab" data-left-tab="tree" aria-selected="false">Arborescence</button>
          </div>
          <div data-left-catalog>${catalogMarkup}</div>
          ${sceneTreeMarkup}
        </aside>
        <div class="studio-splitter" data-splitter="left" role="separator" aria-orientation="vertical" aria-label="Largeur du catalogue" tabindex="0"></div>
        <div class="studio-center">
          <div class="stage">
            <span class="robot-aim" aria-hidden="true">+</span>
            <output data-hud>Initialisation WebGL 2…</output>
            <output data-status role="status"></output>
            <p class="stage-toast" data-toast hidden></p>
          </div>
          <p class="controls" hidden><kbd>ZQSD</kbd> ou flèches · <kbd>A</kbd> Vue du robot · Glisser pour tourner la vue (vers le haut : regarder le plafond) · Molette pour l’éloigner · <kbd>E</kbd> Interagir · <kbd>P</kbd> Projeter · <kbd>G</kbd> Saisir · <kbd>F</kbd> Lampe · <kbd>&amp;</kbd>/<kbd>é</kbd> Tête. En édition : clic pour choisir, glisser l’objet pour le déplacer, <kbd>R</kbd> quart de tour ; vue : glisser dans le vide, clic droit ou <kbd>ZQSD</kbd> pour déplacer, barre Dessus / ¾ / Face / Robot.</p>
        </div>
        <div class="studio-splitter" data-splitter="right" role="separator" aria-orientation="vertical" aria-label="Largeur de l’inspecteur" tabindex="0"></div>
        <aside class="panel studio-right" data-panel="right" aria-label="Inspecteur">
          <div class="actions studio-scene-tools" data-scene-tools hidden>
            <button type="button" data-tool-aim>Viser une cible</button>
            <button type="button" data-tool-link title="Relier le signal de la sélection à l’objet cliqué dans la vue">Relier dans la vue</button>
            <button type="button" data-tool-spawn>Placer le départ du robot</button>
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
    // Catalogue and inspector open by default (edit mode only); the tests panel stays closed.
    apply(name === 'tests' ? remember('tests-hidden') === 'false' : remember(`${name}-hidden`) !== 'true');
    toggle.onclick = () => {
      const visible = toggle.getAttribute('aria-pressed') !== 'true';
      apply(visible);
      remember(`${name}-hidden`, String(!visible));
    };
  }
  // Left panel: catalogue or scene tree.
  for (const tab of host.querySelectorAll<HTMLButtonElement>('[data-left-tab]')) {
    tab.onclick = () => {
      const tree = tab.dataset.leftTab === 'tree';
      for (const other of host.querySelectorAll<HTMLButtonElement>('[data-left-tab]')) other.setAttribute('aria-selected', String(other === tab));
      host.querySelector<HTMLElement>('[data-left-catalog]')!.hidden = tree;
      host.querySelector<HTMLElement>('[data-scene-tree]')!.hidden = !tree;
    };
  }
  for (const [button, dialog] of [['[data-open-help]', '[data-help]'], ['[data-open-settings]', '[data-settings]']] as const) {
    host.querySelector<HTMLButtonElement>(button)!.onclick = () => host.querySelector<HTMLDialogElement>(dialog)!.showModal();
  }
  const metrics = host.querySelector<HTMLInputElement>('[data-show-metrics]')!;
  metrics.checked = showMetrics();
  metrics.onchange = () => showMetrics(metrics.checked);
  const sound = host.querySelector<HTMLInputElement>('[data-sound]')!;
  sound.checked = soundEnabled();
  sound.onchange = () => soundEnabled(sound.checked);
  shell.dataset.mode = 'play';
  return host.querySelector<HTMLElement>('.stage')!;
}

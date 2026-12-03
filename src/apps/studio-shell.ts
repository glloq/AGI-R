import { roomTemplates } from '../content/room-template-list';
import { catalogMarkup, lightingPanelMarkup, sceneTreeMarkup } from './studio-markup';
import { floorPlanMarkup } from './floor-plan-markup';
import { adaptiveResolution, controlsHelp, reducedAnimations, showMetrics, soundEnabled } from './layout';
import { icon } from './icons';

/**
 * AGI-R Studio layout: one 3D view in the middle, the test tools below. Left: choosing (the
 * selection, the scene tree) and adding (the catalogue). Right: the inspector, which only sets
 * the selection or the room (docs/20-agir-studio.md, « Responsabilités des panneaux »). Side panels resize with their splitters and hide from the
 * toolbar; the view keeps the remaining space, also while testing. Widths are remembered per
 * browser (a convenience: nothing breaks without storage).
 */
export function studioLayout(host: HTMLElement, title: string, inspector: string, files: { load: string; export: string }) {
  const templates = Object.entries(roomTemplates).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
  // The Lab takes the whole width of the page (a class, not `:has()`: older Firefox has none).
  host.closest('main')?.classList.add('is-studio');
  host.innerHTML = `
    <section class="workspace studio-shell" data-studio>
      <div class="toolbar studio-top">
        <p class="studio-brand">AGI-R Lab</p>
        <div class="studio-file" role="group" aria-label="Fichier de la salle">
          <div class="studio-title"><h1></h1>
            <span class="studio-history">
              <button type="button" class="icon-button has-icon" data-edit-undo data-edit-only aria-label="Annuler" title="Annuler (Ctrl+Z)" disabled>${icon('undo')}</button>
              <button type="button" class="icon-button has-icon" data-edit-redo data-edit-only aria-label="Rétablir" title="Rétablir (Ctrl+Y)" disabled>${icon('redo')}</button>
            </span></div>
          <button class="has-icon" type="button" data-open-load title="Choisir une scène ou une station, ouvrir un fichier de salle, textures importées">${icon('folder')}<span>Charger</span></button>
          <button class="has-icon" type="button" data-open-export title="Télécharger la salle en cours, échanges avec Blender">${icon('download')}<span>Exporter</span></button>
          <button class="has-icon" type="button" data-open-new title="Nouvelle salle depuis un modèle ou un plan d’étage">${icon('plus')}<span>Nouvelle scène</span></button>
          <output class="studio-file-status" data-edit-status role="status"></output>
        </div>
        <div class="studio-actions">
          <button class="has-icon" type="button" data-open-plan data-edit-only title="Plan d’étage : créer ou modifier les pièces, les murs et les portes de la salle">${icon('plan')}<span>Plan</span></button>
          <button class="has-icon" type="button" data-edit-mode aria-pressed="false">${icon('edit')}<span>Éditer</span></button>
          <button class="has-icon" type="button" data-open-level data-edit-only title="Réglages du niveau : général, ambiance, robot, Ghost Protocol, Browser Protocol, chargement, vérification">${icon('settings')}<span>Réglages niveau</span></button>
          <button type="button" data-open-why data-play-only title="Pourquoi une porte reste fermée : ce que reçoit un objet, et ce qui bloque">Pourquoi ?</button>
          <button type="button" class="icon-button has-icon" data-open-help aria-label="Aide" title="Aide">${icon('help')}</button>
          <button type="button" class="icon-button has-icon" data-open-settings aria-label="Réglages" title="Réglages">${icon('settings')}</button>
        </div>
      </div>
      <dialog class="studio-modal" data-load aria-label="Charger une scène">
        <h2>Charger une scène</h2>
        <label for="lab-scene">Scène</label> <select id="lab-scene" data-scene></select>
        <span class="studio-scene" data-station-wrap hidden><label for="lab-station">Station</label> <select id="lab-station" data-station></select></span>
        <label for="studio-room-file">Ouvrir une salle JSON (seule ou avec ses images)</label>
        <input id="studio-room-file" type="file" accept=".json,application/json" data-room-file>
        <p><button type="button" data-edit-scene title="La salle en cours s’ouvre dans le plan 2D ; « Revenir au Studio 3D » la rapporte ici">Plan 2D et fichiers</button></p>
        ${files.load}
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-export aria-label="Exporter la scène">
        <h2>Exporter la scène</h2>
        <p class="hint">La salle telle qu’elle est (éditée ou non), validée par le schéma.</p>
        <p class="actions"><button type="button" data-room-export>Exporter la salle JSON</button>
          <button type="button" data-room-bundle title="Un seul fichier : la salle et les textures importées qu’elle utilise">Exporter la salle avec ses images</button></p>
        ${files.export}
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-new-room aria-label="Nouvelle scène">
        <h2>Nouvelle scène</h2>
        <form data-new-room-form>
          <label>Modèle de salle <select name="template">${templates}</select></label>
          <div class="studio-dimensions">
            <label>Largeur (m) <input name="width" type="number" min="2" max="12" step="0.1" value="6" required></label>
            <label>Profondeur (m) <input name="depth" type="number" min="2" max="12" step="0.1" value="6" required></label>
            <label>Hauteur (m) <input name="height" type="number" min="2" max="4" step="0.1" value="2.5" required></label>
          </div>
          <p class="actions"><button type="submit">Créer et éditer</button>
            <button type="button" data-open-floor-plan title="Pièces, murs et portes sur un plan 2D, textures par pièce, toutes dimensions">Plan d’étage…</button>
            <button type="button" data-new-room-close>Fermer</button></p>
        </form>
      </dialog>
${lightingPanelMarkup}
${floorPlanMarkup}
      <dialog class="studio-modal" data-why-dialog aria-label="Pourquoi ?">
        <h2>Pourquoi ?</h2>
        <p class="hint">État du niveau à l’ouverture de cette fenêtre. Ce qui bloque est marqué « à faire ».</p>
        <div data-why-objectives hidden></div>
        <label>Objet <select data-why-target></select></label>
        <div data-why-live></div>
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-help aria-label="Aide">
        <h2>Aide</h2>
        <p data-guide></p>
        ${controlsHelp}
        <h3>En édition</h3>
        <p>Outils à droite de la vue : main (déplacer la vue, par défaut), sélection, déplacement (flèches), rotation (anneaux), échelle (poignées, « Garder les proportions » juste dessous). Clic : choisir un objet ou une face (<kbd>Maj</kbd>+clic : plusieurs) · <kbd>R</kbd> : tourner du pas de rotation · <kbd>Suppr</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> (ou les flèches de l’en-tête). La barre au-dessus de la vue règle le pas de la grille (5 cm par défaut) et de la rotation (10° par défaut) et porte les actions sur la sélection : copier (<kbd>Ctrl</kbd>+<kbd>C</kbd>), coller (<kbd>Ctrl</kbd>+<kbd>V</kbd>), supprimer (<kbd>Suppr</kbd>), lier (<kbd>K</kbd>), libérer (<kbd>Maj</kbd>+<kbd>K</kbd>), cacher (<kbd>Ctrl</kbd>+<kbd>H</kbd>), tout montrer (<kbd>Alt</kbd>+<kbd>H</kbd>), bloquer le déplacement. <kbd>F</kbd> cadre la sélection, <kbd>I</kbd> l’isole. Vue : glisser dans le vide pour tourner, clic droit ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour déplacer, molette pour zoomer ; cube : clic sur une face, glisser pour tourner ; curseurs du zoom (à gauche) et de la hauteur de la caméra (à droite).</p>
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-settings aria-label="Réglages">
        <h2>Réglages</h2>
        <label>Profil <select data-profile>
          <option value="normal">Normal · 20 FPS</option>
          <option value="eco">Économique · 20 FPS</option>
          <option value="fluid">Qualité · 30 FPS</option>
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
        <label class="inline"><input type="checkbox" data-reduced-motion> Animations réduites (le robot ne s’ennuie pas, ne dort pas, n’a pas le vertige)</label>
        <label class="inline"><input type="checkbox" data-adaptive-resolution> Résolution adaptative (sur une machine lente : moins de netteté plutôt que moins d’images)</label>
        <output data-load-details></output>
        <form method="dialog"><button>Fermer</button></form>
      </dialog>
      <div class="studio-body" data-studio-body>
        <aside class="panel studio-left" data-panel="left" aria-label="Catalogue">
          <div class="studio-left-tabs" role="tablist" aria-label="Panneau de gauche">
            <button type="button" role="tab" data-left-tab="catalog" aria-selected="true">Catalogue</button>
            <button type="button" role="tab" data-left-tab="tree" aria-selected="false">Arborescence</button>
          </div>
          <div data-left-catalog>${catalogMarkup}</div>
          ${sceneTreeMarkup}
        </aside>
        <div class="studio-splitter" data-splitter="left" role="separator" aria-orientation="vertical" aria-label="Largeur du catalogue" tabindex="0"></div>
        <div class="studio-center">
          <button type="button" class="studio-edge studio-edge-left has-icon" data-toggle-panel="left" data-edit-only aria-pressed="true" aria-label="Catalogue" title="Catalogue et arborescence">${icon('panelLeft')}</button>
          <button type="button" class="studio-edge studio-edge-right has-icon" data-toggle-panel="right" data-edit-only aria-pressed="true" aria-label="Inspecteur" title="Inspecteur">${icon('panelRight')}</button>
          <div class="stage">
            <span class="robot-aim" aria-hidden="true">+</span>
            <output data-hud>Initialisation WebGL 2…</output>
            <output data-status role="status"></output>
            <p class="stage-toast" data-toast hidden></p>
            <output data-trace hidden></output>
          </div>
          <p class="controls" hidden><kbd>ZQSD</kbd> ou flèches · <kbd>A</kbd> Vue du robot · Glisser pour tourner la vue (vers le haut : regarder le plafond) · Molette pour l’éloigner · <kbd>E</kbd> Interagir ou ouvrir le panneau · <kbd>Tab</kbd> Cible suivante · <kbd>P</kbd> Projeter · <kbd>G</kbd> Saisir · <kbd>F</kbd> Lampe · <kbd>&amp;</kbd>/<kbd>é</kbd> Tête. En édition : outils à droite de la vue, réglages et actions au-dessus, <kbd>R</kbd> tourner ; vue : glisser dans le vide, clic droit ou <kbd>ZQSD</kbd> pour déplacer, cube de vue en bas à droite.</p>
        </div>
        <div class="studio-splitter" data-splitter="right" role="separator" aria-orientation="vertical" aria-label="Largeur de l’inspecteur" tabindex="0"></div>
        <aside class="panel studio-right" data-panel="right" aria-label="Inspecteur">
          ${inspector}
        </aside>
      </div>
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
    // Catalogue and inspector open by default (edit mode only).
    apply(remember(`${name}-hidden`) !== 'true');
    toggle.onclick = () => {
      const visible = toggle.getAttribute('aria-pressed') !== 'true';
      apply(visible);
      remember(`${name}-hidden`, String(!visible));
    };
  }
  // Left panel: catalogue or scene tree. Only the chosen tab is in the Tab order; the arrows,
  // Home and End move between tabs (WAI-ARIA tabs pattern, as in the level dialog).
  const leftTabs = [...host.querySelectorAll<HTMLButtonElement>('[data-left-tab]')];
  const chooseLeft = (tab: HTMLButtonElement) => {
    const tree = tab.dataset.leftTab === 'tree';
    for (const other of leftTabs) {
      other.setAttribute('aria-selected', String(other === tab));
      other.tabIndex = other === tab ? 0 : -1;
    }
    host.querySelector<HTMLElement>('[data-left-catalog]')!.hidden = tree;
    host.querySelector<HTMLElement>('[data-scene-tree]')!.hidden = !tree;
  };
  for (const [index, tab] of leftTabs.entries()) {
    tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    tab.onclick = () => chooseLeft(tab);
    tab.onkeydown = event => {
      const next = event.key === 'ArrowRight' ? leftTabs[(index + 1) % leftTabs.length]
        : event.key === 'ArrowLeft' ? leftTabs[(index + leftTabs.length - 1) % leftTabs.length]
          : event.key === 'Home' ? leftTabs[0] : event.key === 'End' ? leftTabs[leftTabs.length - 1] : undefined;
      if (!next) return;
      event.preventDefault();
      // The view's own arrow keys (camera) must not also answer.
      event.stopPropagation();
      chooseLeft(next);
      next.focus();
    };
  }
  for (const [button, dialog] of [['[data-open-help]', '[data-help]'], ['[data-open-settings]', '[data-settings]'], ['[data-open-load]', '[data-load]'], ['[data-open-export]', '[data-export]'], ['[data-open-new]', '[data-new-room]']] as const) {
    host.querySelector<HTMLButtonElement>(button)!.onclick = () => host.querySelector<HTMLDialogElement>(dialog)!.showModal();
  }
  const metrics = host.querySelector<HTMLInputElement>('[data-show-metrics]')!;
  metrics.checked = showMetrics();
  metrics.onchange = () => showMetrics(metrics.checked);
  const sound = host.querySelector<HTMLInputElement>('[data-sound]')!;
  sound.checked = soundEnabled();
  sound.onchange = () => soundEnabled(sound.checked);
  const motion = host.querySelector<HTMLInputElement>('[data-reduced-motion]')!;
  motion.checked = reducedAnimations();
  motion.onchange = () => reducedAnimations(motion.checked);
  const resolution = host.querySelector<HTMLInputElement>('[data-adaptive-resolution]')!;
  resolution.checked = adaptiveResolution();
  resolution.onchange = () => adaptiveResolution(resolution.checked);
  shell.dataset.mode = 'play';
  return host.querySelector<HTMLElement>('.stage')!;
}

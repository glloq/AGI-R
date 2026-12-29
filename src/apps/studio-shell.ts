import { roomTemplates } from '../content/room-template-list';
import { catalogMarkup, lightingPanelMarkup, sceneTreeMarkup } from './studio-markup';
import { floorPlanMarkup } from './floor-plan-markup';
import { controlsHelp, labRobotBoot, preferenceFields, profileField, readPreferences, wirePreferences } from './layout';
import { closeOutside } from './color-picker/field-palette';
import { icon } from './icons';
import { tabStep } from './dom';
import { brightness } from './player-corner';
import { bindPanelToggle, bindSplitter, rememberLayout } from './panel-columns';

/**
 * AGI-R Studio layout: one 3D view in the middle, the test tools below. Header (docs/41 § 4.1): the
 * file box with « Tester », the ateliers, then the tools of the open atelier. The mode « Animer »
 * rearranges the same panels around a smaller view and a wide dock (docs/39 § 10). Left: choosing (the
 * selection, the scene tree) and adding (the catalogue). Right: the inspector, which only sets
 * the selection or the room (docs/20-agir-studio.md, « Responsabilités des panneaux »). Side panels resize with their splitters and hide from the
 * toolbar; the view keeps the remaining space, also while testing. Widths are remembered per
 * browser (a convenience: nothing breaks without storage).
 */
export function studioLayout(host: HTMLElement, title: string, inspector: string, files: { assets: string; export: string }) {
  const templates = Object.entries(roomTemplates).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
  // The Lab takes the whole width of the page (a class, not `:has()`: older Firefox has none).
  host.closest('main')?.classList.add('is-studio');
  host.innerHTML = `
    <section class="workspace studio-shell" data-studio>
      <div class="toolbar studio-top">
        <p class="studio-brand">AGI-R Lab</p>
        <div class="studio-file" role="group" aria-label="Fichier du niveau">
          <div class="studio-title"><h1></h1>
            <span class="studio-history">
              <button type="button" class="icon-button has-icon" data-edit-undo data-edit-only aria-label="Annuler" title="Annuler (Ctrl+Z)" disabled>${icon('undo')}</button>
              <button type="button" class="icon-button has-icon" data-edit-redo data-edit-only aria-label="Rétablir" title="Rétablir (Ctrl+Y)" disabled>${icon('redo')}</button>
            </span></div>
          <button class="icon-button has-icon" type="button" data-open-load aria-label="Charger" title="Charger : un niveau ou une démo, ou un fichier de niveau AGI-R">${icon('folder')}</button>
          <button class="icon-button has-icon" type="button" data-open-export aria-label="Exporter" title="Exporter : télécharger le niveau en cours, échanges avec Blender">${icon('download')}</button>
          <button class="icon-button has-icon" type="button" data-open-new aria-label="Nouveau niveau" title="Nouveau niveau : un plan de départ, à créer tel quel ou à modifier">${icon('plus')}</button>
          <span class="studio-rule" aria-hidden="true"></span>
          <button class="has-icon studio-run" type="button" data-edit-mode aria-pressed="false">${icon('edit')}<span>Éditer</span></button>
          <output class="studio-file-status" data-edit-status role="status"></output>
        </div>
        <div class="studio-ateliers" role="group" aria-label="Ateliers" data-ateliers data-edit-only>
          <button class="has-icon" type="button" data-atelier-build aria-pressed="true" title="Construire : pièces, objets, matières, lumières et réglages des mécanismes">${icon('walls')}<span>Construire</span></button>
          <button class="has-icon" type="button" data-animate-mode aria-pressed="false" title="Animer : l’atelier d’animation du niveau (comportements, timeline, robot, séquences et cinématiques)">${icon('film')}<span>Animer</span></button>
          <button class="has-icon" type="button" data-characters-mode aria-pressed="false" title="Personnages : R-01, les robots, les personnages animés et les slimes du niveau ; leurs déplacements, leurs gestes et leurs réactions">${icon('robot')}<span>Personnages</span></button>
          <button class="has-icon" type="button" data-automate-mode aria-pressed="false" title="Orchestrer : toute la logique du niveau en un graphe, ce qui déclenche quoi, de gauche à droite">${icon('chain')}<span>Orchestrer</span></button>
          <button class="has-icon" type="button" data-terminals-mode aria-pressed="false" title="ZIA : programmer l’IA du niveau et son terminal — dialogues, commandes, indices, réactions, test sans la vue 3D">${icon('terminal')}<span>ZIA</span></button>
          <button class="has-icon" type="button" data-meshes-mode aria-pressed="false" title="Meshs : créer et modifier des objets 3D low-poly (primitives, kit, modèles importés), les peindre, les vérifier et les publier dans le catalogue">${icon('mesh')}<span>Meshs</span></button>
          <button class="has-icon" type="button" data-sounds-mode aria-pressed="false" title="Sons : les sons des objets, des actions du robot, des haut-parleurs et des ambiances sur un plan sonore ; portée, murs, variantes">${icon('sound')}<span>Sons</span></button>
        </div>
        <div class="studio-actions">
          <button class="icon-button has-icon" type="button" data-open-plan data-edit-only data-animate-hide aria-label="Plan" title="Plan d’étage : le niveau vu de dessus, étage par étage ; il se modifie dans la vue 3D, Outils › Architecture › Pièces">${icon('plan')}</button>
          <button class="icon-button has-icon" type="button" data-open-level data-edit-only aria-label="Réglages du niveau" title="Réglages du niveau : général, ambiance, objectifs, textes, chargement, Ghost Protocol, Browser Protocol, performances, statistiques, vérification">${icon('flag')}</button>
          <button type="button" class="has-icon" data-note-here data-play-only title="Noter : cliquez l’endroit dans la vue, puis écrivez, sans quitter le test. Touche J : la note va tout de suite sous le pointeur de la souris. Elle vous attend dans Construire">${icon('edit')}<span>Noter</span></button>
          <button type="button" class="has-icon" data-open-test data-play-only aria-pressed="false" title="Contrôles du test : passer une étape, volumes, luminosité, vitesse, repère, portes, batterie">${icon('sliders')}<span>Contrôles du test</span></button>
          <button type="button" class="icon-button has-icon" data-open-help aria-label="Aide" title="Aide">${icon('help')}</button>
          <button type="button" class="icon-button has-icon" data-open-settings data-edit-only aria-label="Réglages du Lab" title="Réglages du Lab (profil, chargement, mesures, sons, mode BD…) ; ceux du jeu sont sur l’engrenage de la vue">${icon('settings')}</button>
        </div>
      </div>
      <div class="resource-bar" data-resource-bar data-state="unknown" aria-label="Budget de ressources du niveau"></div>
      <dialog class="studio-modal" data-load aria-label="Charger un niveau">
        <h2>Charger</h2>
        <section class="browser-maps" data-room-drafts aria-label="Cartes gardées dans ce navigateur" hidden>
          <h3>Mes sauvegardes</h3>
          <p class="hint">Cartes modifiées pas encore exportées, gardées dans ce navigateur (les 8 dernières).</p>
          <ul data-room-drafts-list></ul>
        </section>
        <p class="hint">Niveaux du dépôt : un clic l’ouvre.</p>
        <p class="load-scene-row" data-load-scene-row hidden><label for="lab-scene">Scène</label> <select id="lab-scene" data-scene></select></p>
        <span class="studio-scene" data-station-wrap hidden><label for="lab-station">Station</label> <select id="lab-station" data-station></select></span>
        <details class="load-file" data-load-more><summary>Ouvrir un fichier…</summary>
          <label for="studio-room-file">Ouvrir un fichier de niveau</label>
          <input id="studio-room-file" type="file" accept=".agir,.json,application/json" data-room-file>
          <p class="hint">Un seul fichier : il contient le niveau et ses textures et modèles importés.</p>
        </details>
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-assets aria-label="Ressources">
        <h2>Ressources</h2>
        <p class="hint">Textures et modèles 3D de ce navigateur, pour construire. Ceux qu’un niveau utilise partent dans son fichier à l’export.</p>
        ${files.assets}
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-export aria-label="Exporter">
        <h2>Exporter</h2>
        <p class="hint">Le niveau tel qu’il est maintenant, en un seul fichier avec les images et modèles qu’il utilise.</p>
        <div class="resource-export" data-resource-export></div>
        <div class="export-reach" data-export-review></div>
        <div class="export-reach" data-export-reach></div>
        <div class="export-reach" data-export-sheet></div>
        <ul class="export-choices">
          <li><button type="button" data-room-export>Exporter le niveau</button> <span>Pour le garder ou le continuer plus tard, dans le Lab.</span></li>
          <li><button type="button" data-room-game-export title="Le niveau sans ce qui ne sert qu’à l’édition : scénarios de test des terminaux, positions des nœuds de leurs graphes">Exporter pour le jeu</button> <span>Plus léger, sans ce qui ne sert qu’à l’édition.</span></li>
          <li><button type="button" data-open-campaign title="Les niveaux du jeu, le niveau de départ et où mène chaque sortie : le jeu complet à publier (.zip)">Assembler le jeu…</button> <span>Un ou plusieurs niveaux, prêts à publier sur un site (.zip).</span></li>
        </ul>
        <p class="export-done" data-export-done role="status" hidden></p>
        <p class="hint">Pour jouer un fichier exporté : « Charger », « Ouvrir un fichier… », puis « Tester ».</p>
        <details data-export-blender><summary>Échanges avec Blender…</summary>
        ${files.export}
        </details>
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal new-scene" data-new-room aria-label="Nouveau niveau">
        <h2>Nouveau niveau</h2>
        <div class="new-styles" role="group" aria-label="Style de départ" data-new-styles></div>
        <figure class="new-preview" data-new-preview></figure>
        <p class="hint" data-new-summary></p>
        <p class="actions"><button type="button" data-new-create>Créer ce niveau</button>
          <button type="button" data-new-rooms title="Crée ce niveau, puis ouvre Outils › Architecture › Pièces : pièces, murs, portes et étages se modifient dans la vue 3D">Créer et modifier les pièces</button>
          <button type="button" data-new-room-close data-close>Fermer</button></p>
        <details class="new-template" data-new-template>
          <summary>Une pièce toute faite, à vos dimensions…</summary>
          <form data-new-room-form>
            <label>Modèle de niveau <select name="template">${templates}</select></label>
            <div class="studio-dimensions">
              <label>Largeur (m) <input name="width" type="number" min="2" max="12" step="0.1" value="6" required></label>
              <label>Profondeur (m) <input name="depth" type="number" min="2" max="12" step="0.1" value="6" required></label>
              <label>Hauteur (m) <input name="height" type="number" min="2" max="4" step="0.1" value="2.5" required></label>
            </div>
            <p class="actions"><button type="submit">Créer et éditer</button></p>
          </form>
        </details>
      </dialog>
${lightingPanelMarkup}
${floorPlanMarkup}
      <dialog class="studio-modal" data-why-dialog aria-label="Pourquoi ?">
        <h2>Pourquoi ?</h2>
        <p class="hint">État du niveau à l’ouverture de cette fenêtre. Ce qui bloque est marqué « à faire ».</p>
        <div data-why-objectives hidden></div>
        <label>Objet <select data-why-target></select></label>
        <div data-why-live></div>
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-help aria-label="Aide">
        <h2>Aide</h2>
        <p data-guide></p>
        ${controlsHelp}
        <h3>En test</h3>
        <p><kbd>J</kbd> : écrire une note d’auteur sur l’endroit visé par la souris (« Noter » : sur le prochain clic) ; le test attend, puis reprend.</p>
        <h3>En édition</h3>
        <p>Outils à droite de la vue : sélection (par défaut : un clic choisit, glisser tourne la vue), déplacement (flèches), rotation (anneaux), échelle (poignées, « Garder les proportions » juste dessous). Clic : choisir un objet ou une face (<kbd>Maj</kbd>+clic, ou <kbd>Maj</kbd>+glisser un cadre : plusieurs, qui se rangent ou se remplacent avec la barre au bas de la vue) · <kbd>R</kbd> : tourner du pas de rotation · <kbd>Suppr</kbd> · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> (ou les flèches de l’en-tête). La barre au-dessus de la vue règle le pas de la grille (5 cm par défaut) et de la rotation (10° par défaut) et porte les actions sur la sélection : copier (<kbd>Ctrl</kbd>+<kbd>C</kbd>), coller (<kbd>Ctrl</kbd>+<kbd>V</kbd>), supprimer (<kbd>Suppr</kbd>), lier (<kbd>K</kbd>), libérer (<kbd>Maj</kbd>+<kbd>K</kbd>), cacher (<kbd>Ctrl</kbd>+<kbd>H</kbd>), tout montrer (<kbd>Alt</kbd>+<kbd>H</kbd>), bloquer le déplacement. <kbd>F</kbd> cadre la sélection, <kbd>I</kbd> l’isole. Vue : glisser dans le vide ou clic molette maintenu pour tourner autour du pivot, clic droit ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour glisser la vue à la même hauteur, <kbd>Ctrl</kbd> + clic droit pour la glisser aussi en hauteur, molette pour zoomer ; cube : clic sur une face, glisser pour tourner ; curseurs du zoom (à gauche) et de la hauteur de la caméra (à droite).</p>
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-settings aria-label="Réglages du Lab">
        <h2>Réglages du Lab</h2>
        ${profileField}
        <label>Chargement de la prochaine scène <select data-next-loading>
          <option value="auto">Automatique</option>
          <option value="eco">Économique</option>
          <option value="fast">Rapide</option>
        </select></label>
        <label>Luminosité de la vue (jeu testé dans le Lab) <input type="range" min="0.6" max="1.8" step="0.05" data-brightness-pref></label>
        ${preferenceFields}
        <label class="inline" title="Écran noir, lignes Z OIS, icônes une à une (moins de 4 s) : comme dans le jeu"><input type="checkbox" data-lab-robot-boot> Démarrage de R-01 quand le Lab teste un niveau</label>
        <label class="inline" title="Sinon, seule la croix (ou Entrée, Échap) la ferme : pratique pour regarder la vue 3D en choisissant"><input type="checkbox" data-color-close-outside> Fermer la fenêtre des couleurs au clic en dehors</label>
        <output data-load-details></output>
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <div class="studio-body" data-studio-body>
        <aside class="panel studio-left" data-panel="left" aria-label="Catalogue">
          <div class="studio-left-tabs" role="tablist" aria-label="Panneau de gauche">
            <button type="button" role="tab" data-left-tab="tree" aria-selected="false">Arborescence</button>
            <button type="button" role="tab" data-left-tab="catalog" aria-selected="true" data-animate-hide>Catalogue</button>
            <button type="button" role="tab" data-left-tab="tools" aria-selected="false" data-animate-hide title="Outils guidés : tracés, affiches, écrans, haut-parleurs, caméras, plateformes, objets et socles">Outils</button>
            <button type="button" role="tab" data-left-tab="animations" aria-selected="false" data-animate-only>Animations</button>
            <button type="button" role="tab" data-left-tab="abilities" aria-selected="false" data-automate-only title="Capacités de l’objet choisi : ce qu’il signale, ce qu’il sait faire, ce qu’il fait seul">Capacités</button>
            <button type="button" role="tab" data-left-tab="logic" aria-selected="false" data-automate-only title="Sommaire de la logique : tout le niveau, chaque pièce, chaque énigme, vos feuilles ; puis toutes les lignes (réactions, câblage, animations, mémoires, messages, objectifs)">Sommaire</button>
          </div>
          <div data-left-catalog>
            <button type="button" class="has-icon catalog-assets" data-open-assets data-edit-only title="Ressources : textures et modèles 3D importés pour construire (ils partent dans le fichier du niveau)">${icon('palette')}<span>Textures et modèles importés…</span></button>
            ${catalogMarkup}</div>
          <div class="tools-tab" data-left-tools hidden></div>
          ${sceneTreeMarkup}
          <div class="anim-library" data-anim-library hidden></div>
          <div data-logic-sommaire hidden></div>
          <div data-logic-index hidden></div>
          <div data-auto-abilities hidden></div>
        </aside>
        <div class="studio-splitter" data-splitter="left" role="separator" aria-orientation="vertical" aria-label="Largeur du catalogue" tabindex="0"></div>
        <div class="studio-center">
          <button type="button" class="studio-edge studio-edge-left" data-toggle-panel="left" data-edit-only aria-pressed="true" aria-label="Catalogue"></button>
          <button type="button" class="studio-edge studio-edge-right" data-toggle-panel="right" data-edit-only aria-pressed="true" aria-label="Inspecteur"></button>
          <div class="stage">
            <span class="robot-aim" aria-hidden="true">+</span>
            <output data-hud>Initialisation WebGL 2…</output>
            <output data-status role="status"></output>
            <p class="stage-toast" data-toast hidden></p>
            <output data-trace hidden></output>
          </div>
          <p class="controls" hidden><kbd>ZQSD</kbd> ou flèches · <kbd>A</kbd> Vue du robot · Glisser pour tourner la vue (vers le haut : regarder le plafond) · Molette pour l’éloigner · <kbd>E</kbd> Interagir ou ouvrir le panneau · <kbd>Tab</kbd> Cible suivante · <kbd>P</kbd> Projeter · <kbd>G</kbd> Saisir · <kbd>F</kbd> ou clic droit : Lampe (maintenu : boost) · <kbd>H</kbd>/<kbd>B</kbd> Tête. En édition : outils à droite de la vue, réglages et actions au-dessus, <kbd>R</kbd> tourner ; vue : glisser dans le vide ou clic molette pour tourner, clic droit ou <kbd>ZQSD</kbd> pour déplacer (<kbd>Maj</kbd> + clic droit : l’autre mode, hauteur bloquée ou non), cube de vue en bas à droite.</p>
        </div>
        <div class="studio-splitter" data-splitter="right" role="separator" aria-orientation="vertical" aria-label="Largeur de l’inspecteur" tabindex="0"></div>
        <aside class="panel studio-right" data-panel="right" aria-label="Inspecteur">
          <section class="anim-inspector" data-anim-inspector aria-label="Animation" hidden></section>
          ${inspector}
        </aside>
        <section class="anim-dock" data-anim-dock aria-label="Animation" hidden></section>
        <section class="auto-dock" data-auto-dock aria-label="Orchestrer" hidden></section>
        <section class="term-dock" data-term-dock aria-label="ZIA" hidden></section>
        <section class="sound-dock" data-sound-dock data-atelier-keys aria-label="Sons" hidden></section>
        <section class="mesh-dock" data-mesh-dock data-atelier-keys aria-label="Meshs" hidden></section>
      </div>
    </section>`;
  host.querySelector('h1')!.textContent = title;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const body = host.querySelector<HTMLElement>('[data-studio-body]')!;
  const remember = rememberLayout;
  // The same splitters and fold buttons as the ateliers' own columns (panel-columns.ts, q. 800).
  const widths = {
    left: bindSplitter(host.querySelector<HTMLElement>('[data-splitter="left"]')!, body, 'left', { key: 'left', variable: '--left', min: 180, max: 560 }),
    right: bindSplitter(host.querySelector<HTMLElement>('[data-splitter="right"]')!, body, 'right', { key: 'right', variable: '--right', min: 180, max: 560 }),
  };
  // Catalogue and inspector open by default (edit mode only); their fold buttons resize them when slid.
  for (const toggle of host.querySelectorAll<HTMLButtonElement>('[data-toggle-panel]')) {
    const side = toggle.dataset.togglePanel === 'left' ? 'left' : 'right';
    bindPanelToggle(toggle, side, shell, `data-hide-${toggle.dataset.togglePanel!}`, toggle.dataset.togglePanel!, rememberLayout, widths[side]);
  }
  // Left panel: catalogue or scene tree. Only the chosen tab is in the Tab order; the arrows,
  // Home and End move between tabs (WAI-ARIA tabs pattern, as in the level dialog).
  const leftTabs = [...host.querySelectorAll<HTMLButtonElement>('[data-left-tab]')];
  const chooseLeft = (tab: HTMLButtonElement) => {
    const chosen = tab.dataset.leftTab;
    for (const other of leftTabs) {
      other.setAttribute('aria-selected', String(other === tab));
      other.tabIndex = other === tab ? 0 : -1;
    }
    host.querySelector<HTMLElement>('[data-left-catalog]')!.hidden = chosen !== 'catalog';
    host.querySelector<HTMLElement>('[data-left-tools]')!.hidden = chosen !== 'tools';
    host.querySelector<HTMLElement>('[data-scene-tree]')!.hidden = chosen !== 'tree';
    host.querySelector<HTMLElement>('[data-anim-library]')!.hidden = chosen !== 'animations';
    host.querySelector<HTMLElement>('[data-logic-index]')!.hidden = chosen !== 'logic';
    host.querySelector<HTMLElement>('[data-logic-sommaire]')!.hidden = chosen !== 'logic';
    host.querySelector<HTMLElement>('[data-auto-abilities]')!.hidden = chosen !== 'abilities';
  };
  // « Outils » on the first launch, then the tab the author last chose (lot OU-1, question 306):
  // only an author's own click is remembered, not an atelier that shows its tab.
  const remembered = ['tools', 'catalog', 'tree'];
  const first = leftTabs.find(tab => tab.dataset.leftTab === (remember('left-tab') ?? 'tools'));
  if (first && remembered.includes(first.dataset.leftTab!)) chooseLeft(first);
  for (const tab of leftTabs) {
    tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    tab.onclick = event => {
      chooseLeft(tab);
      if (event.isTrusted && remembered.includes(tab.dataset.leftTab!)) remember('left-tab', tab.dataset.leftTab);
    };
    tab.onkeydown = event => {
      // Only the tabs on screen: the catalogue leaves in the mode « Animer », « Animations » outside it, « Logique » outside « Orchestrer ».
      const shown = leftTabs.filter(other => other.offsetParent !== null);
      const step = tabStep(event.key, shown.indexOf(tab), shown.length);
      const next = step === undefined ? undefined : shown[step];
      if (!next) return;
      event.preventDefault();
      // The view's own arrow keys (camera) must not also answer.
      event.stopPropagation();
      chooseLeft(next);
      if (remembered.includes(next.dataset.leftTab!)) remember('left-tab', next.dataset.leftTab);
      next.focus();
    };
  }
  for (const [button, dialog] of [['[data-open-help]', '[data-help]'], ['[data-open-settings]', '[data-settings]'], ['[data-open-load]', '[data-load]'], ['[data-open-export]', '[data-export]'], ['[data-open-assets]', '[data-assets]'], ['[data-open-new]', '[data-new-room]']] as const) {
    // One click opens the window, the next closes it (« Charger », lot OUTILS-2, note 4).
    host.querySelector<HTMLButtonElement>(button)!.onclick = () => {
      const window = host.querySelector<HTMLDialogElement>(dialog)!;
      if (window.open) window.close();
      else window.showModal();
    };
  }
  // Ateliers (docs/41): « Construire » is the editor itself, so it only has to close the atelier
  // that is open. Its pressed state mirrors the other segments'.
  const build = host.querySelector<HTMLButtonElement>('[data-atelier-build]')!;
  const others = [...host.querySelectorAll<HTMLButtonElement>('[data-animate-mode], [data-characters-mode], [data-automate-mode], [data-terminals-mode], [data-meshes-mode], [data-sounds-mode]')];
  const pressed = () => others.find(other => other.getAttribute('aria-pressed') === 'true');
  build.onclick = () => pressed()?.click();
  const ateliers = new MutationObserver(() => build.setAttribute('aria-pressed', String(!pressed())));
  for (const other of others) ateliers.observe(other, { attributes: true, attributeFilter: ['aria-pressed'] });
  // Read again at each opening: « Contrôles du test » changes the same volumes and brightness.
  const settings = host.querySelector<HTMLDialogElement>('[data-settings]')!;
  const light = host.querySelector<HTMLInputElement>('[data-brightness-pref]')!;
  const readAgain = () => {
    readPreferences(settings);
    light.value = String(brightness());
  };
  wirePreferences(host);
  readAgain();
  host.querySelector('[data-open-settings]')!.addEventListener('click', readAgain);
  const robotBoot = host.querySelector<HTMLInputElement>('[data-lab-robot-boot]')!;
  robotBoot.checked = labRobotBoot();
  robotBoot.onchange = () => labRobotBoot(robotBoot.checked);
  const colorClose = host.querySelector<HTMLInputElement>('[data-color-close-outside]')!;
  colorClose.checked = closeOutside();
  colorClose.onchange = () => closeOutside(colorClose.checked);
  light.oninput = () => {
    brightness(Number(light.value));
    window.dispatchEvent(new Event('agi-brightness'));
  };
  shell.dataset.mode = 'play';
  return host.querySelector<HTMLElement>('.stage')!;
}

/**
 * Markup of the Studio's editing panels (scene tree, catalogue, lighting, editor, object fields),
 * apart from their behaviour: the page carries it from the start, identical, and the editing code
 * loads when the editor is first needed (docs/32 § 9, N2).
 */
export const sceneTreeMarkup = `
  <div class="scene-tree" data-scene-tree hidden>
    <p class="hint" data-tree-hint>Passez en « Éditer » pour voir l’arborescence du niveau.</p>
    <div class="scene-tree-actions" data-tree-actions hidden>
      <label class="scene-tree-filter" data-tree-filter-label hidden><input type="search" data-tree-filter placeholder="Rechercher…" aria-label="Rechercher dans le niveau" title="Un nom ou un identifiant"></label>
      <button type="button" data-tree-expand aria-label="Tout déplier" title="Tout déplier">▾</button>
      <button type="button" data-tree-collapse aria-label="Tout replier" title="Tout replier">▸</button>
      <button type="button" data-tree-infer aria-label="Lier par contact" title="Lier par contact : relie chaque objet libre à ce qui le porte (sol, table, mur, plafond)"></button>
    </div>
    <p class="hint" data-tree-help hidden title="K lie la sélection à l’objet actif (le dernier choisi) : elle le suit. Maj + K la délie. Clic droit : renommer.">Maj+clic : ajouter · <kbd>K</kbd> : lier</p>
    <ul role="tree" aria-label="Arborescence du niveau" data-tree-root></ul>
  </div>`;

export const catalogMarkup = `
  <label class="catalog-search">Rechercher <input type="search" data-catalog-search placeholder="table, porte, lampe…"></label>
  <div class="catalog-families" role="group" aria-label="Familles du catalogue" data-catalog-families></div>
  <p class="catalog-impact" data-catalog-impact aria-live="polite" hidden></p>
  <div class="catalog-groups" data-catalog-groups></div>`;

export const lightingPanelMarkup = `
      <dialog class="studio-floating" data-lighting aria-label="Sources lumineuses">
        <header><h2>Sources lumineuses</h2><button type="button" data-lighting-close data-close aria-label="Fermer les sources lumineuses">Fermer</button></header>
        <div data-lighting-body></div>
      </dialog>`;

/**
 * Surface and display fields shared by the Studio inspector and the Sandbox edit panel: same
 * markup, same rules, so both editors produce identical documents. Appearance only: the game
 * settings of a display (reveal, clue) are in `displayBehaviourMarkup`, the kit colliders in
 * `collidersMarkup` (docs/34).
 */
export const entityFieldsMarkup = `
  <label class="entity-model" data-model-choice-label hidden title="Le même objet, dessiné par un autre modèle du kit : ses réglages, sa taille et ses connexions sont gardés">Modèle <select data-model-choice></select></label>
  <fieldset data-model-grain-box hidden><legend>Grain de cet objet</legend>
    <label>Cible <select data-model-grain-zone></select></label>
    <label>Intensité <select data-model-grain></select></label>
    <p class="hint">Réglage de cette copie seulement. Pour créer de nouvelles zones, ouvrir dans Meshs.</p>
  </fieldset>
  <fieldset class="entity-surface" data-surface-fields>
    <legend>Matériau</legend>
    <label title="Un clic sur une face de l’objet dans la vue la choisit ici">Face réglée <select data-surface-face></select></label>
    <label>Matériau <select data-surface-material></select></label>
    <label data-surface-tint-label title="Teinte appliquée au matériau (blanc : ses couleurs d’origine)">Couleur du matériau <input data-surface-tint type="color" value="#ffffff"></label>
    <div class="placement-mode" role="radiogroup" aria-label="Placement de la texture" data-placement-modes>
      <label class="inline"><input type="radio" name="surface-placement" value="tile" data-placement-mode> Motif répété</label>
      <label class="inline"><input type="radio" name="surface-placement" value="fit" data-placement-mode> Image ajustée à la face</label>
    </div>
    <div class="studio-dimensions" data-tile-fields>
      <label>Motif (m) <input data-surface-scale type="number" min="0.05" max="20" step="0.05"></label>
      <label>Rotation du motif <select data-surface-rotation>
        <option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option>
      </select></label>
    </div>
    <p class="uv-summary"><button type="button" data-uv-open title="Placer la texture sur la face : décalage, échelle, angle, miroir">Placer la texture…</button>
      <span class="hint" data-uv-summary></span></p>
    <details class="finish-group" data-finish-group data-remember="finish"><summary>Finition (rugosité, émission, reflectivity)</summary>
    <div class="finish-sliders">
      <label data-surface-grain-label hidden>Grain <select data-surface-grain></select></label>
      <label title="0 : brillant, reflets nets · 1 : mat, lumière diffuse.">Rugosité <input data-surface-roughness type="range" min="0" max="1" step="0.05"><output data-finish-out="roughness"></output></label>
      <label title="La face brille de sa propre texture (écran, néon, voyant), même dans le noir ; elle n’éclaire pas ses voisins.">Émission <input data-surface-emission type="range" min="0" max="2" step="0.1"><output data-finish-out="emission"></output></label>
      <label title="Reflectivity : combien la face renvoie la lumière des lampes en reflet. 0 : peinture, bois, plastique mat · 1 : surface polie, presque un miroir. La face garde sa couleur ; en Qualité, elle reflète aussi la pièce.">Reflectivity <input data-surface-metalness type="range" min="0" max="1" step="0.05"><output data-finish-out="metalness"></output></label>
      <button type="button" data-finish-reset title="Rugosité et reflectivity du matériau choisi, sans émission">Valeurs du matériau</button>
    </div>
    </details>
  </fieldset>
  <fieldset class="entity-decal" data-decal-fields hidden>
    <legend>Affichage</legend>
    <!-- Lot AF-8 (docs/77): one section in three steps, what is shown, its board and frame, what holds it. -->
    <div class="decal-group" data-decal-group="content">
    <p class="decal-group-title">Ce qui est affiché</p>
    <label>Contenu <select data-decal-content>
      <option value="text">Texte</option><option value="symbol">Symbole</option><option value="texture">Image (livrée ou importée)</option>
      <option value="artwork">Œuvre (affiche, tableau, photo, plan)</option><option value="document">Document</option>
    </select></label>
    <label data-decal-text-label>Texte (4 lignes de 40 caractères au plus) <textarea data-decal-text rows="2" maxlength="300"></textarea></label>
    <div class="text-style" data-decal-text-style>
      <div class="text-presets" role="group" aria-label="Styles prêts du texte">
        <button type="button" data-text-preset="painted" title="Lettres peintes sur la surface, sans fond">Peint</button>
        <button type="button" data-text-preset="sign" title="Panneau bleu, lettres blanches">Panneau</button>
        <button type="button" data-text-preset="warning" title="Fond jaune, lettres noires">Danger</button>
        <button type="button" data-text-preset="label" title="Étiquette claire, écriture machine">Étiquette</button>
        <button type="button" data-text-preset="plaque" title="Plaque de laiton, lettres gravées">Plaque gravée</button>
        <button type="button" data-text-preset="screen" title="Écran sombre, texte vert">Écran</button>
      </div>
      <div class="studio-dimensions">
        <label>Police <select data-text-font><option value="sans">Sans empattement</option><option value="serif">Avec empattement</option><option value="mono">Machine à écrire</option><option value="condensed">Étroite (panneaux)</option><option value="hand">Manuscrite</option></select></label>
        <label>Alignement <select data-text-align><option value="left">À gauche</option><option value="center">Centré</option><option value="right">À droite</option></select></label>
      </div>
      <label class="inline"><input data-text-bold type="checkbox"> Gras</label>
      <label class="text-size" title="100 % : le plus grand texte qui tient sur la face">Taille <input data-text-size type="range" min="20" max="100" step="5"><output data-text-size-out></output></label>
      <label class="inline" title="Comme sur une planche de vue : chaque ligne plus petite que celle du dessus"><input data-text-taper type="checkbox"> Lignes de plus en plus petites</label>
      <div class="text-plate"><label class="inline"><input data-text-plate type="checkbox"> Plaque de fond</label> <input data-text-background type="color" aria-label="Couleur de la plaque" value="#1f3b57"></div>
    </div>
    <label data-decal-symbol-label>Symbole <select data-decal-symbol></select></label>
    <label data-decal-sign-plate-label title="Une plaque de couleur derrière le symbole, ou transparent">Plaque du symbole <select data-decal-sign-plate><option value="">Aucune (transparent)</option><option value="#1e8a4c">Verte (évacuation, secours)</option><option value="#1f5fae">Bleue (obligation, information)</option><option value="#c62828">Rouge (incendie)</option><option value="#f2c230">Jaune (danger)</option><option value="#f4f6f6">Blanche</option></select></label>
    <label data-decal-texture-label>Image <select data-decal-texture></select></label>
    <label data-decal-fit-label>Remplissage de l’image <select data-decal-fit><option value="stretch">Étirée sur la surface</option><option value="fit">Entière (marges)</option><option value="fill">Recadrée pour remplir</option></select></label>
    <label data-decal-focus-x-label>Partie montrée, gauche → droite <input data-decal-focus-x type="range" min="0" max="100" step="5"></label>
    <label data-decal-focus-y-label>Partie montrée, haut → bas <input data-decal-focus-y type="range" min="0" max="100" step="5"></label>
    <button type="button" data-decal-fit-object title="Garde la largeur et règle la hauteur aux proportions de l'image">Adapter l’objet à l’image</button>
    <label data-decal-artwork-label>Œuvre <select data-decal-artwork></select></label>
    <label data-decal-title-label>Titre du document <input data-decal-title maxlength="40"></label>
    <label data-decal-lines-label>Lignes du document (12 au plus) <textarea data-decal-lines rows="4" maxlength="740"></textarea></label>
    <label data-decal-style-label>Style du document <select data-decal-style>
      <option value="note">Note sur papier</option><option value="title">Feuille à titre centré</option><option value="list">Liste à puces</option><option value="banner">Affiche à bandeau</option><option value="boxed">Affiche encadrée</option><option value="alert">Affiche d’alerte (jaune et noir)</option><option value="info">Affiche d’information (bleue)</option><option value="panel">Panneau sombre, touches dessinées ([Z], [Page↑]…)</option>
    </select></label>
    </div>
    <div class="decal-group" data-decal-group="board">
    <p class="decal-group-title">Fond et cadre</p>
    <label data-decal-board-label title="Tableau blanc, ardoise, liège ou toile derrière le texte, le symbole ou autour de l'image">Fond du tableau <select data-decal-board><option value="">Aucun</option><option value="white">Blanc (feutre)</option><option value="slate">Ardoise (craie)</option><option value="cork">Liège</option><option value="canvas">Toile</option></select></label>
    <label data-decal-frame-label>Cadre <select data-decal-frame>
      <option value="none">Sans</option><option value="thin">Fin</option><option value="wood">Bois</option><option value="metal">Métal</option><option value="paper">Papier</option><option value="gold">Doré</option>
    </select></label>
    </div>
    <details class="decal-group" data-decal-group="support">
    <summary class="decal-group-title">Support et pose</summary>
    <label data-decal-support-label title="Plaque épaisse au mur ou sur une porte ; chevalet ou plaque inclinée posés sur un bureau ; pupitre ou kakemono posés au sol ; affiche suspendue au plafond">Support <select data-decal-support><option value="">Aucun (collé à la surface)</option><option value="plate">Plaque épaisse</option><option value="tent">Chevalet de bureau (deux faces)</option><option value="tilted">Plaque inclinée sur socle</option><option value="stand">Pupitre sur pied fin</option><option value="rollup">Kakemono (enrouleur)</option><option value="hanging">Suspendue au plafond (deux faces)</option></select></label>
    <label data-decal-cable-label>Longueur des câbles (m) <input data-decal-cable type="number" min="0" max="3" step="0.05"></label>
    <label data-decal-verso-label title="Le dos d'un chevalet ou d'une affiche suspendue">Dos <select data-decal-verso><option value="">Identique à la face avant</option><option value="own">Différent de l’avant</option></select></label>
    <label data-decal-verso-text-label>Écrit au dos (1re ligne d’une feuille : son titre) <textarea data-decal-verso-text rows="2" maxlength="740"></textarea></label>
    <label data-decal-verso-artwork-label>Œuvre du dos <select data-decal-verso-artwork></select></label>
    <label>Côté affiché <select data-decal-facing></select></label>
    </details>
  </fieldset>
`;

/** Game settings of a display: when the player sees it, and whether it is a needed clue. */
export const displayBehaviourMarkup = `
  <details class="settings-advanced choice-fold" data-decal-behaviour data-remember="decal-behaviour" hidden>
    <summary>Visibilité et indice <span class="summary-detail" data-decal-behaviour-summary></span></summary>
    <label>Visibilité <select data-decal-reveal>
      <option value="always">Toujours visible</option>
      <option value="robot-lamp">Sous la lampe du robot</option>
      <option value="light">Sous une lampe du niveau</option>
    </select></label>
    <label data-decal-light-label>Lampe <select data-decal-light></select></label>
    <label class="inline"><input data-decal-clue type="checkbox"> Indice nécessaire (jamais réduit ni masqué par la qualité graphique)</label>
  </details>
`;

/** Collisions of a kit prop with a top and legs: a physical setting, not an appearance. */
export const collidersMarkup = `
  <label class="inline" data-colliders-label hidden><input data-colliders type="checkbox"> Plateau et pieds : le robot passe dessous</label>
`;

export const sandboxEditorMarkup = `
    <section class="panel sandbox-editor" data-sandbox-editor hidden>
      <form data-edit-form>
        <label class="inspector-name" data-name-field>Nom <input data-edit-label maxlength="80"></label>
        <div class="inspector-head" data-inspector-head>
          <p class="inspector-kind" data-entity-kind hidden></p>
          <button type="button" class="inspector-open-meshes" data-open-meshes hidden><span class="open-meshes-kind" data-open-meshes-kind></span><span class="open-meshes-action">Meshs ›</span></button>
        </div>
        <div class="inspector-plan" data-plan-element-slot></div>
        <div data-room-settings></div>
        <details class="edit-group" data-room-wiring data-remember="room-wiring" hidden><summary>Liens du niveau</summary>
          <ul class="connection-list" data-room-links></ul>
        </details>
        <details class="edit-group" open data-interactions data-remember="interactions"><summary>Fonctionnement</summary>
        <div class="object-settings" data-object-settings></div>
        ${displayBehaviourMarkup}
        </details>
        <details class="edit-group" open data-handling-group data-remember="handling" hidden><summary>Porter, traîner, pousser <span class="summary-detail" data-handling-summary></span></summary>
        <div data-handling-body></div>
        <div class="object-settings" data-handling-more></div>
        </details>
        <details class="edit-group" open data-links data-remember="links" hidden><summary>Liens <span class="summary-detail" data-links-summary></span></summary>
        <div class="sandbox-links" data-signal-fields>
          <div data-connections></div>
          <div class="object-reactions" data-object-reactions hidden></div>
          <details class="why-start" data-why hidden><summary>Pourquoi ? (au départ du niveau)</summary><div data-why-body></div></details>
          <button type="button" data-tool-link title="Puis cliquez dans la vue l’objet à commander">Montrer</button>
        </div>
        </details>
        <details class="edit-group" open data-appearance data-remember="appearance"><summary>Apparence</summary>
        <label data-color-label>Couleur <input data-edit-color type="color"></label>
        ${entityFieldsMarkup}
        </details>
        <label data-breeze-label hidden title="Il fait bouger un peu les plantes et les affiches à moins de 3 m, devant lui. Pour l’œil seulement.">Air soufflé <select data-breeze>
          <option value="">Fait bouger plantes et affiches</option><option value="ribbons">Avec des rubans accrochés</option><option value="off">Aucun</option>
        </select></label>
        <label data-liquid-label hidden>Liquide <select data-liquid><option value="">Eau</option><option value="oil">Huile</option></select></label>
        <label data-drips-label hidden title="Des gouttes tombent du plafond et font des ronds dans l’eau. Pour l’œil seulement, pas en Éco.">Gouttes du plafond <select data-drips><option value="">Oui</option><option value="off">Non</option></select></label>
        <details class="edit-group object-particles" data-object-particles hidden><summary>Particules <small data-particles-summary></small></summary>
          <div data-particles-body></div>
        </details>
        <details class="edit-group object-sounds" data-object-sounds data-remember="sounds" hidden><summary>Son <small data-sounds-summary></small></summary>
          <div data-sounds-body></div>
        </details>
        <details class="edit-group object-ambiance" data-object-ambiance hidden><summary>Mouvement en boucle <small data-ambiance-summary></small></summary>
          <div data-ambiance-body></div>
        </details>
        <details class="edit-group" data-reading-group><summary>Lecture (E)</summary>
        <div data-reading-slot></div>
        </details>
        <div class="inspector-extras" data-extras hidden><span>Ajouter</span></div>
        <details class="edit-group mesh-config" data-mesh-config data-remember="mesh-config" hidden><summary>Physique et collisions <span class="summary-detail" data-mesh-summary></span></summary>
        <div data-mesh-body></div>
        </details>
        <p class="hint" data-structure-hint hidden>Élément du plan d’étage : murs, sols et plafonds se déplacent et se redimensionnent avec l’outil « Pièces » (Outils › Architecture).</p>
        <details class="edit-group" data-transform data-remember="transform"><summary>Place et taille <span class="summary-detail" data-transform-summary></span></summary>
        <div class="studio-dimensions">
          <label>X (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Y (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Z (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Largeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Hauteur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Profondeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
        </div>
        <div class="keep-proportions" role="group" aria-label="Garder les proportions" data-keep-proportions>
          <span>Garder les proportions</span>
          <button type="button" data-keep-axis="0" aria-pressed="false" title="Largeur suit les autres axes cochés">Largeur</button>
          <button type="button" data-keep-axis="1" aria-pressed="false" title="Hauteur suit les autres axes cochés">Hauteur</button>
          <button type="button" data-keep-axis="2" aria-pressed="false" title="Profondeur suit les autres axes cochés">Profondeur</button>
        </div>
        </details>
        <p class="resource-cost" data-resource-cost aria-live="polite" hidden></p>
      </form>
      <p class="visually-hidden" data-edit-message role="status"></p>
    </section>`;

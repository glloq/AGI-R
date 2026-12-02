/**
 * Markup of the Studio's editing panels (scene tree, catalogue, lighting, editor, object fields),
 * apart from their behaviour: the page carries it from the start, identical, and the editing code
 * loads when the editor is first needed (docs/32 § 9, N2).
 */
export const sceneTreeMarkup = `
  <div class="scene-tree" data-scene-tree hidden>
    <p class="hint" data-tree-hint>Passez en « Éditer » pour voir l’arborescence de la salle.</p>
    <div class="scene-tree-actions" data-tree-actions hidden>
      <button type="button" data-tree-infer title="Relie chaque objet libre à ce qui le porte : sol, table, mur, plafond">Lier par contact</button>
      <button type="button" data-tree-expand>Tout déplier</button>
      <button type="button" data-tree-collapse>Tout replier</button>
      <button type="button" data-tree-ceilings title="Masque ou réaffiche tous les plafonds dans l’éditeur (le jeu les garde)">Masquer les plafonds</button>
    </div>
    <label class="scene-tree-filter" data-tree-filter-label hidden>Rechercher dans la salle <input type="search" data-tree-filter placeholder="nom ou identifiant"></label>
    <p class="hint" data-tree-help hidden>Clic : choisir · Maj+clic : ajouter · <kbd>K</kbd> lie la sélection à l’objet actif (le dernier choisi), <kbd>Maj</kbd>+<kbd>K</kbd> la délie.</p>
    <ul role="tree" aria-label="Arborescence de la salle" data-tree-root></ul>
  </div>`;

export const catalogMarkup = `
  <label class="catalog-search">Rechercher <input type="search" data-catalog-search placeholder="table, porte, lampe…"></label>
  <div class="catalog-families" role="group" aria-label="Familles du catalogue" data-catalog-families></div>
  <div class="catalog-groups" data-catalog-groups></div>`;

export const lightingPanelMarkup = `
      <dialog class="studio-floating" data-lighting aria-label="Sources lumineuses">
        <header><h2>Sources lumineuses</h2><button type="button" data-lighting-close aria-label="Fermer les sources lumineuses">Fermer</button></header>
        <div data-lighting-body></div>
      </dialog>`;

/**
 * Surface and marking fields shared by the Studio inspector and the Sandbox edit panel: same
 * markup, same rules, so both editors produce identical documents.
 */
export const entityFieldsMarkup = `
  <label class="inline" data-colliders-label hidden><input data-colliders type="checkbox"> Plateau et pieds : le robot passe dessous</label>
  <fieldset class="entity-surface" data-surface-fields>
    <legend>Matériau (texture, teinte, rugosité, émission, métal)</legend>
    <label>Faces <select data-surface-face></select></label>
    <label>Matériau <select data-surface-material></select></label>
    <div class="studio-dimensions">
      <label>Teinte <input data-surface-tint type="color" value="#ffffff"></label>
      <label>Motif (m) <input data-surface-scale type="number" min="0.05" max="20" step="0.05"></label>
    </div>
    <label>Rotation du motif <select data-surface-rotation>
      <option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option>
    </select></label>
    <p class="uv-summary"><button type="button" data-uv-open title="Placer la texture sur la face : une image qui remplit la face, décalage, échelle, angle, miroir">Placer la texture…</button>
      <span class="hint" data-uv-summary></span></p>
    <div class="finish-sliders">
      <label>Rugosité <input data-surface-roughness type="range" min="0" max="1" step="0.05"><output data-finish-out="roughness"></output></label>
      <p class="hint">0 : brillant, reflets nets · 1 : mat, lumière diffuse.</p>
      <label>Émission <input data-surface-emission type="range" min="0" max="2" step="0.1"><output data-finish-out="emission"></output></label>
      <p class="hint">La face brille de sa propre texture (écran, néon, voyant), même dans le noir ; elle n’éclaire pas ses voisins.</p>
      <label>Métal <input data-surface-metalness type="range" min="0" max="1" step="0.05"><output data-finish-out="metalness"></output></label>
      <p class="hint">Un métal renvoie son environnement au lieu de la lumière : il brille avec les reflets (profil Fluidité) et paraît plus sombre ailleurs. 0 pour la peinture, le bois, le plastique.</p>
      <button type="button" data-finish-reset title="Rugosité et métal du matériau choisi, sans émission">Valeurs du matériau</button>
    </div>
  </fieldset>
  <fieldset class="entity-decal" data-decal-fields hidden>
    <legend>Marquage peint</legend>
    <label>Orientation <select data-decal-facing></select></label>
    <label>Contenu <select data-decal-content>
      <option value="text">Texte</option><option value="symbol">Symbole</option><option value="texture">Image (livrée ou importée)</option>
      <option value="artwork">Œuvre (affiche, tableau, photo, plan)</option><option value="document">Document</option>
    </select></label>
    <label data-decal-artwork-label>Œuvre <select data-decal-artwork></select></label>
    <label data-decal-frame-label>Cadre <select data-decal-frame>
      <option value="none">Sans</option><option value="thin">Fin</option><option value="wood">Bois</option><option value="metal">Métal</option><option value="paper">Papier</option>
    </select></label>
    <label data-decal-title-label>Titre du document <input data-decal-title maxlength="40"></label>
    <label data-decal-lines-label>Lignes du document <textarea data-decal-lines rows="4" maxlength="740"></textarea></label>
    <label data-decal-text-label>Texte <input data-decal-text maxlength="24"></label>
    <label data-decal-symbol-label>Symbole <select data-decal-symbol></select></label>
    <label data-decal-texture-label>Image <select data-decal-texture></select></label>
    <label>Visibilité <select data-decal-reveal>
      <option value="always">Toujours visible</option>
      <option value="robot-lamp">Sous la lampe du robot</option>
      <option value="light">Sous une lampe de la salle</option>
    </select></label>
    <label data-decal-light-label>Lampe <select data-decal-light></select></label>
    <label class="inline"><input data-decal-clue type="checkbox"> Indice nécessaire (jamais réduit)</label>
  </fieldset>
`;

export const sandboxEditorMarkup = `
    <section class="panel sandbox-editor" data-sandbox-editor hidden>
      <form data-edit-form>
        <label class="inspector-name" data-name-field>Nom <input data-edit-label maxlength="80"></label>
        <div data-room-settings></div>
        <details class="edit-group" open data-appearance><summary>Apparence</summary>
        <p class="hint" data-face-hint>Cliquez une face dans la vue : elle est choisie ici. Chaque réglage s’applique aussitôt.</p>
        <label data-color-label>Couleur <input data-edit-color type="color"></label>
        <p class="hint" data-material-refusal hidden></p>
        ${entityFieldsMarkup}
        </details>
        <details class="edit-group" open data-interactions><summary>Interactions</summary>
        <div data-interactions-body>
        <div class="object-settings" data-object-settings></div>
        <fieldset class="sandbox-links" data-signal-fields>
          <legend>Signaux</legend>
          <button type="button" data-tool-link title="Relier le signal de la sélection à l’objet cliqué dans la vue">Relier dans la vue</button>
          <label>Source <select data-edit-from></select></label>
          <label>Destination <select data-edit-to></select></label>
          <button type="button" data-edit-link>Relier les signaux</button>
          <label>Connexion existante <select data-edit-links></select></label>
          <button type="button" data-edit-unlink>Déconnecter</button>
        </fieldset>
        </div>
        </details>
        <details class="edit-group" open data-transform><summary>Emplacement et taille</summary>
        <p class="hint" data-structure-hint hidden>Élément du plan d’étage : murs, sols et plafonds se déplacent et se redimensionnent dans « Plan d’étage… ». Son apparence se règle ici.</p>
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
      </form>
      <p data-edit-message role="status"></p>
    </section>`;

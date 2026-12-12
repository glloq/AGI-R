import { OPENING_DEFAULTS, PILLAR_LOOKS, ROOM_THEMES, THEME_LIGHTS, type OpeningKind, type PillarShape, type RoomTheme } from '../content/floor-plan-data';
import { PLAN_PRESET_LIST } from '../content/floor-plan-preset-list';
import { DUCT_ELEVATIONS, DUCT_HEIGHTS, DUCT_LOOKS, type DuctLook } from '../content/floor-plan-ducts';
import { icon } from './icons';

/**
 * Markup of the floor-plan dialog and the constants it is drawn from, apart from the dialog's
 * behaviour: the Studio's page carries it from the start, the dialog's code loads when the editor
 * is first needed (docs/32 § 9, N2).
 */
/** Tools of the plan: the hand modifies, the others create one kind of thing each. */
export type Tool = 'hand' | 'rect' | 'walls' | 'pillar' | 'door' | 'duct' | 'stairs' | 'lamp';
/** Panels of the left column: the styles of the rooms, the settings of the level (the gear). */
export type Panel = 'styles' | 'settings';

export const KINDS = Object.keys(OPENING_DEFAULTS) as OpeningKind[];
export const themeOptions = Object.entries(ROOM_THEMES).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const ductHeightOptions = DUCT_HEIGHTS.map(value => `<option value="${Math.round(value * 100)}"></option>`).join('');
const ductLookOptions = (Object.keys(DUCT_LOOKS) as DuctLook[]).map(id => `<option value="${id}">${DUCT_LOOKS[id].label}</option>`).join('');
const elevationOptions = DUCT_ELEVATIONS.map(value => `<option value="${value}">${value ? `${Math.round(value * 100)} cm` : 'au sol'}</option>`).join('');
export const pillarShapeOptions = (Object.keys(PILLAR_LOOKS) as PillarShape[]).map(id => `<option value="${id}">${PILLAR_LOOKS[id].label}</option>`).join('');
export const kindOptions = KINDS.map(id => `<option value="${id}">${OPENING_DEFAULTS[id].label}</option>`).join('');

/** What each tool does, shown on its button and in the hint line. */
export const TOOLS: Record<Tool, { label: string; key: string; icon: Parameters<typeof icon>[0]; help: string }> = {
  hand: { label: 'Main', key: 'V', icon: 'hand', help: 'Choisir, glisser une pièce, un mur, une ouverture, un pilier, un conduit ou la pointe d’une flèche de téléportation ; Suppr pour supprimer.' },
  rect: { label: 'Pièce rectangle', key: 'R', icon: 'roomRect', help: 'Glisser dans le vide : une pièce ; depuis un mur : collée à lui ; de l’intérieur vers l’extérieur : l’agrandir ; de l’extérieur vers l’intérieur : l’entailler.' },
  walls: { label: 'Murs', key: 'M', icon: 'walls', help: 'Clic dans le vide puis à chaque angle : une pièce de toute forme (le premier point ou Entrée la ferme). Clic dans une pièce puis à chaque angle : un mur intérieur (Entrée le valide). D’un mur à l’autre d’une pièce : une cloison qui la divise.' },
  pillar: { label: 'Pilier', key: 'I', icon: 'pillar', help: 'Clic dans une pièce : un pilier du sol au plafond, de la forme choisie, à distance des murs.' },
  door: { label: 'Portes et ouvertures', key: 'O', icon: 'door', help: 'Clic sur un mur : une ouverture du type choisi ; glisser le long du mur : aussi large que le geste. Sur un mur extérieur : une porte (ou une chatière pour le passage bas), fermée tant qu’aucune pièce n’est derrière.' },
  duct: { label: 'Conduits', key: 'D', icon: 'duct', help: 'Une téléportation se pose depuis la fiche du conduit. Clic dans une pièce puis à chaque angle (dehors aussi) : un conduit de ventilation de 60 cm de large ; Entrée le valide. Il perce tout seul les murs qu’il traverse ; un bout posé sur un mur s’y arrête : depuis la pièce, on ne voit que sa bouche encadrée (une trappe au bout la ferme sur un signal). Commencé ou fini sur un autre conduit : un embranchement. À 34 cm, trop bas pour R-01 debout : le joueur le replie (M) pour entrer ; dedans, la vue passe par ses yeux.' },
  stairs: { label: 'Escalier', key: 'E', icon: 'up', help: 'Clic dans une pièce d’un étage qui en a un au-dessus : un escalier jusqu’au sol de l’étage du dessus, dans le sens de la plus grande longueur de la pièce ; l’étage du dessus est ouvert au-dessus de lui, avec un garde-corps. Clic sur un escalier : un quart de tour. Main puis Suppr : le retirer.' },
  lamp: { label: 'Lumière', key: 'L', icon: 'bulb', help: 'Lampes, ombres et pièces éclairées. Clic dans une pièce : une lampe au plafond, du modèle choisi en image ; clic sur une lampe : la choisir, la glisser ; Suppr la retire. Les lampes générées d’une pièce deviennent les siennes dès qu’on en change une.' },
};
/** The tools in groups (PL-13, docs/57 § 2.5): the hand alone, then what each group makes. */
export const TOOL_GROUPS: readonly { readonly label?: string; readonly tools: readonly Tool[] }[] = [
  { tools: ['hand'] },
  { label: 'Structure', tools: ['rect', 'walls', 'pillar', 'stairs'] },
  { label: 'Passages', tools: ['door', 'duct'] },
  { label: 'Ambiance', tools: ['lamp'] },
];
/** Shorter names on the buttons, the group saying the rest (their full name stays their accessible name). */
const SHORT: Partial<Record<Tool, string>> = { rect: 'Pièce', door: 'Portes' };
/** « Styles » sits with the light in « Ambiance »: a panel, not a tool (it changes the rooms at once). */
const stylesButton = `<button class="has-icon" type="button" data-plan-panel="styles" aria-pressed="false" aria-label="Styles" title="Styles des pièces : sol, murs, plafond et leurs lumières (la pièce choisie, ou toutes)">${icon('palette')}<span>Styles</span></button>`;
const toolButton = (id: Tool) => `<button class="has-icon" type="button" data-plan-mode="${id}" aria-pressed="false" aria-label="${TOOLS[id].label}" title="${TOOLS[id].label} (${TOOLS[id].key}) : ${TOOLS[id].help}">${icon(TOOLS[id].icon)}<span>${SHORT[id] ?? TOOLS[id].label}</span></button>`;
export const PANELS: Record<Panel, { label: string; icon: Parameters<typeof icon>[0] }> = {
  styles: { label: 'Styles', icon: 'palette' },
  settings: { label: 'Niveau', icon: 'settings' },
};
/** Representative colours of the materials, for the swatches of the styles. */
const SWATCH: Record<string, string> = {
  carpet: '#8a96a6', 'ceiling-tiles': '#e6e6e0', plaster: '#ddd8cc', tiles: '#cfd4d6', wallpaper: '#cfd6d2', wood: '#a77b50', checker: '#c9c9c9',
  painted: '#c8d0c0', 'tread-plate': '#9aa3a8', panels: '#a0a8ac', concrete: '#8a9399', brick: '#a5573f',
};
export const swatch = (finish: { material: string; tint?: string }) => finish.tint ?? SWATCH[finish.material] ?? '#9aa0a4';
export const LIGHT_STYLES = { ceiling: 'plafonniers', bulb: 'ampoules', strip: 'réglettes' } as const;
export const floorPlanMarkup = `
  <dialog class="studio-modal floor-plan" data-floor-plan aria-label="Plan d’étage">
    <header class="floor-plan-head">
      <label class="floor-plan-name" title="Nom de la salle (son titre dans le Lab et le jeu)"><span class="visually-hidden">Nom</span><input data-plan-title maxlength="60" value="Plan d’étage" aria-label="Nom de la salle"></label>
      <span class="floor-plan-head-tools">
        <button type="button" class="icon-button has-icon" data-plan-undo aria-label="Annuler" title="Annuler (Ctrl+Z)">${icon('undo')}</button>
        <button type="button" class="icon-button has-icon" data-plan-redo aria-label="Rétablir" title="Rétablir (Ctrl+Y)">${icon('redo')}</button>
        <button type="button" class="has-icon floor-plan-level-button" data-plan-panel="settings" aria-pressed="false" aria-label="${PANELS.settings.label}" title="Réglages du niveau : hauteur sous plafond, murs, modèles de plan">${icon(PANELS.settings.icon)}<span>${PANELS.settings.label}</span></button>
        <button type="button" class="icon-button" data-plan-close aria-label="Fermer le plan" title="Fermer">×</button>
      </span>
    </header>
    <div class="floor-plan-tools">
      <div class="floor-plan-modes" role="toolbar" aria-label="Outils du plan">
        ${TOOL_GROUPS.map(group => `<div class="floor-plan-group" role="group" aria-label="${group.label ?? 'Choisir'}"><span class="floor-plan-group-label" aria-hidden="true">${group.label ?? 'Choisir'}</span><div class="floor-plan-group-tools">${group.tools.map(toolButton).join('')}${group.label === 'Ambiance' ? stylesButton : ''}</div></div>`).join('')}
      </div>
    </div>
    <div class="floor-plan-body">
      <aside class="floor-plan-side" data-plan-side aria-label="Réglages">
        <section data-plan-side-panel="styles" hidden aria-label="Styles">
          <h3>Styles</h3>
          <p class="hint" data-plan-style-target></p>
          <label class="floor-plan-check"><input type="checkbox" data-plan-style-lights checked> Avec les lumières du style, selon la taille de la pièce</label>
          <div class="floor-plan-styles">
            ${(Object.keys(ROOM_THEMES) as RoomTheme[]).map(id => `<button type="button" data-plan-style="${id}" title="Sol, murs et plafond « ${ROOM_THEMES[id].label} » ; ${LIGHT_STYLES[THEME_LIGHTS[id].style]}">
              <span class="floor-plan-swatches">${(['floor', 'walls', 'ceiling'] as const).map(side => `<i style="background:${swatch(ROOM_THEMES[id][side])}"></i>`).join('')}</span>
              <span>${ROOM_THEMES[id].label}</span><small>${LIGHT_STYLES[THEME_LIGHTS[id].style]}</small></button>`).join('')}
          </div>
        </section>
        <section data-plan-side-panel="settings" hidden aria-label="Réglages du niveau">
          <h3>Réglages du niveau</h3>
          <label class="floor-plan-field">Hauteur sous plafond par défaut (m) <input data-plan-height type="number" min="2" max="8" step="0.1"></label>
          <label class="floor-plan-field">Épaisseur des murs (m) <input data-plan-wall type="number" min="0.05" max="0.5" step="0.01"></label>
          <p class="hint">Chaque changement se voit tout de suite sur le plan et s’annule avec Ctrl+Z.</p>
          <h3>Repartir d’un modèle</h3>
          <div class="floor-plan-presets" role="group" aria-label="Modèles de plan">
            ${PLAN_PRESET_LIST.map(preset => `<button type="button" data-plan-preset="${preset.id}" title="${preset.summary} (remplace le plan, annulable)">${preset.label}</button>`).join('')}
          </div>
        </section>
        <section class="floor-plan-tool" data-plan-tool-panel aria-label="Réglages de l’outil">
          <h3 data-plan-tool-title></h3>
          <p class="floor-plan-hint" data-plan-hint></p>
        <div class="floor-plan-penbar" data-plan-penbar>
          <span class="floor-plan-options floor-plan-doorbar" data-plan-doorbar role="group" aria-label="Ouverture">
            <span class="floor-plan-door-picker" data-plan-door-picker></span>
            <label class="floor-plan-inline" title="Largeur de l’ouverture, en mètres">Largeur <input data-plan-opening-width type="number" min="0.4" max="8" step="0.05" value="0.9"></label>
            <label class="floor-plan-inline" title="Les portes à battant ou coulissantes s’ouvrent quand le robot s’approche ; décochez pour une porte commandée par un signal (interrupteur, code…)"><input type="checkbox" data-plan-auto checked> S’ouvre à l’approche</label>
          </span>
          <span class="floor-plan-options floor-plan-lampbar" data-plan-lampbar role="group" aria-label="Lumière">
            <span data-plan-lamp-picker></span>
            <label class="floor-plan-check"><input type="checkbox" data-plan-shadows> Ombres projetées</label>
            <span class="hint">Une lumière par pièce projette des ombres. Le profil graphique en accorde 1 à 3 à la fois, à la pièce du robot d’abord.</span>
            <span data-plan-light-count></span>
            <span class="floor-plan-row">
              <button type="button" data-plan-light-all>Éclairer toutes les pièces</button>
              <button type="button" data-plan-light-none>Retirer les lumières</button>
            </span>
            <span class="hint">Le profil allume au plus 1 à 5 lumières à la fois : celles de la pièce du robot, puis les plus proches.</span>
            <span class="floor-plan-ambient-link">Lumière ambiante de tout le niveau : dans l’arborescence, ligne « Lumière globale » (icône soleil). <button type="button" data-plan-ambient-open title="Ferme le plan et ouvre la lumière ambiante du niveau">Régler la lumière ambiante</button></span>
          </span>
          <span class="floor-plan-options" data-plan-ductbar role="group" aria-label="Conduit">
            <label class="floor-plan-inline" title="Une trappe fermée au premier point du conduit, qui s’ouvre sur un signal (à câbler dans Automatiser)"><input type="checkbox" data-plan-duct-hatch="0"> Trappe au départ</label>
            <label class="floor-plan-inline" title="Une trappe fermée au dernier point du conduit, qui s’ouvre sur un signal"><input type="checkbox" data-plan-duct-hatch="1"> Trappe à l’arrivée</label>
            <label class="floor-plan-inline" title="Hauteur intérieure, de 23 cm à 1,5 m : sous 30 cm R-01 n’entre pas ; jusqu’à 45 cm il se replie (M) ; au-delà il passe debout">Hauteur <input type="number" data-plan-duct-height min="23" max="150" step="1" value="34" list="plan-duct-heights"> cm</label>
            <datalist id="plan-duct-heights">${ductHeightOptions}</datalist>
            <label class="floor-plan-inline" title="Habillage métallique du conduit (les deux conduits d’une téléportation ont le même)">Habillage <select data-plan-duct-look>${ductLookOptions}</select></label>
            <label class="floor-plan-inline" title="Réglettes au plafond du conduit, une par tronçon"><input type="checkbox" data-plan-duct-light checked> Lumière</label>
            <label class="floor-plan-inline" title="Hauteur de pose : au sol, ou sur un socle jusqu’à 1 m, avec une rampe (jusqu’à 30 cm) ou des marches à chaque bouche">Posé à <select data-plan-duct-elevation>${elevationOptions}</select></label>
          </span>
          <span class="floor-plan-options" data-plan-pillarbar>
            <label class="floor-plan-inline">Forme <select data-plan-pillar-shape>${pillarShapeOptions}</select></label>
            <label class="floor-plan-inline">Côté du pilier (m) <input data-plan-pillar-size type="number" min="0.1" max="2" step="0.05" value="0.3"></label>
          </span>
        </div>
        </section>
        <section class="floor-plan-context" data-plan-context aria-label="Élément choisi" hidden></section>
      </aside>
      <div class="floor-plan-stage" data-plan-stage>
        <ul class="floor-plan-problems" data-plan-problems role="status"></ul>
        <canvas data-plan-canvas width="960" height="540" tabindex="0" aria-label="Plan d’étage : un outil pour créer, la main pour modifier ; molette pour zoomer, clic droit pour déplacer la vue"></canvas>
      </div>
    </div>
    <footer class="floor-plan-foot">
      <div class="floor-plan-storeys" role="group" aria-label="Étages" data-plan-storeys></div>
      <output data-plan-summary></output>
      <div class="floor-plan-view" role="group" aria-label="Vue du plan">
        <label class="floor-plan-ducts-shown" title="Montrer les conduits sur le plan ; masqués, ils se règlent dans la vue 3D (Outils › Conduits)"><input type="checkbox" data-plan-show-ducts checked> Conduits</label>
        <label title="Pas de la grille où se posent les points">Grille <select data-plan-grid><option value="0.5">50 cm</option><option value="0.25">25 cm</option><option value="1">1 m</option><option value="0.1">10 cm</option></select></label>
        <button type="button" class="icon-button has-icon" data-plan-zoom="out" aria-label="Dézoomer" title="Dézoomer (molette)">${icon('zoomOut')}</button>
        <button type="button" class="icon-button has-icon" data-plan-zoom="in" aria-label="Zoomer" title="Zoomer (molette)">${icon('zoomIn')}</button>
        <button type="button" class="icon-button has-icon" data-plan-fit aria-label="Tout voir" title="Tout voir (F)">${icon('fit')}</button>
      </div>
      <span class="floor-plan-actions">
        <button type="button" data-plan-create>Créer la salle</button>
        <button type="button" data-plan-apply title="Reconstruit murs, sols, plafonds, piliers, lumières et portes de la salle en cours ; le contenu reste">Appliquer à la salle en cours</button>
      </span>
    </footer>
  </dialog>`;

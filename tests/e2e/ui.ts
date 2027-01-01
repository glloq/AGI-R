import type { Locator, Page } from '@playwright/test';

/**
 * Stable hooks of the Lab for the e2e suite (lot TESTS-5, docs/114, ADR 0186).
 *
 * A test reaches a control by its `data-*` hook, never by the words it shows: renaming « Automatiser »
 * into « Orchestrer », or « Exporter » into « Télécharger », then changes one line of
 * tests/e2e/libelles.spec.ts instead of a dozen scenarios. The words themselves (what an author
 * reads, what a screen reader says) are checked once, in that file.
 *
 * The keys below are the tests' own names: they stay when a label changes.
 */
export const hooks = {
  /**
   * « Éditer » / « Tester »: one button switches between the two modes. `editer` is that button
   * while it offers to edit (the room is played), `tester` while it offers to test (the room is
   * edited): a test that waited for the label to change waits for the same state.
   */
  editMode: '[data-edit-mode]',
  editer: '[data-edit-mode][aria-pressed="false"]',
  tester: '[data-edit-mode][aria-pressed="true"]',
  /** Group of the workshop buttons in the header (« Ateliers »). */
  ateliers: '[data-ateliers]',
  atelier: {
    construire: '[data-atelier-build]',
    animer: '[data-animate-mode]',
    personnages: '[data-characters-mode]',
    orchestrer: '[data-automate-mode]',
    zia: '[data-terminals-mode]',
    meshs: '[data-meshes-mode]',
    sons: '[data-sounds-mode]',
  },
  /** Header buttons that open a window. */
  open: {
    charger: '[data-open-load]',
    exporter: '[data-open-export]',
    nouvelleScene: '[data-open-new]',
    plan: '[data-open-plan]',
    reglagesNiveau: '[data-open-level]',
    aide: '[data-open-help]',
    reglagesLab: '[data-open-settings]',
    controlesTest: '[data-open-test]',
    /** « Qu'est-ce qui bloque ? », in « Contrôles du test ». */
    pourquoi: '[data-open-why]',
  },
  dialog: {
    charger: 'dialog[data-load]',
    exporter: 'dialog[data-export]',
    nouvelleScene: 'dialog[data-new-room]',
    plan: 'dialog[data-floor-plan]',
    reglagesNiveau: 'dialog[data-level-dialog]',
    reglagesLab: 'dialog[data-settings]',
    aide: 'dialog[data-help]',
  },
  /** « Aide » of the open atelier: the visit's window, its card and its buttons (docs/247). */
  guide: {
    window: 'dialog[data-lab-guide]',
    suivant: '[data-guide-next]',
    precedent: '[data-guide-back]',
    raccourcis: '[data-guide-keys]',
    toutLeTuto: '[data-guide-all]',
    commandes: '[data-guide-robot]',
    fermer: '[data-guide-close]',
  },
  /**
   * « Fermer » of a window (`data-close`; the plan 2D has only its corner button), the visible one:
   * scope it to the window (`dialog.locator(hooks.fermer)`). The red cross that the Lab adds to
   * the corner of its windows is `[data-modal-cross]`.
   */
  fermer: ':is([data-close], [data-plan-close]):visible',
  /** Buttons of the « Exporter » window. */
  exportNiveau: '[data-room-export]',
  exportJeu: '[data-room-game-export]',
  /** « Créer et éditer » of the « Nouveau niveau » window (room from a 3D template). */
  creerEtEditer: '[data-new-room-form] [type="submit"]',
  /** Tabs of the Lab's left panel (Construire, Animer, Orchestrer). */
  leftTab: {
    outils: '[data-left-tab="tools"]',
    catalogue: '[data-left-tab="catalog"]',
    arborescence: '[data-left-tab="tree"]',
  },
  /** Tabs of « Réglages du niveau » (`data-level-tab`). */
  levelTab: {
    general: '[data-level-tab="general"]',
    ambiance: '[data-level-tab="ambience"]',
    objectifs: '[data-level-tab="objectives"]',
    textes: '[data-level-tab="texts"]',
    chargement: '[data-level-tab="loading"]',
    moteur: '[data-level-tab="engine"]',
    statistiques: '[data-level-tab="stats"]',
    verification: '[data-level-tab="checks"]',
  },
  /** Atelier Sons: its dock (region « Sons »), the tabs of its left panel, the ZzFX composer window. */
  sons: {
    dock: '[data-sound-dock]',
    left: '[data-panel="left"] .sound-left',
    tab: {
      sources: '[data-sound-tab="sources"]',
      bibliotheque: '[data-sound-tab="library"]',
      creation: '[data-sound-tab="create"]',
      robot: '[data-sound-tab="materials"]',
    },
    musiques: '[data-library-shelf="tunes"]',
    zzfx: 'dialog:has([data-timeline-composer])',
  },
} as const;

export type Atelier = keyof typeof hooks.atelier;

/** A workshop button of the header. */
export const atelier = (page: Page, name: Atelier): Locator => page.locator(hooks.atelier[name]);
/** The « Éditer » / « Tester » button. */
export const editMode = (page: Page): Locator => page.locator(hooks.editMode);

/** Opens a list of choices of the inspector (« Modèle · Industrielle », docs/246) unless it is open already. */
export async function openChoice(scope: Page | Locator, key: string) {
  const fold = scope.locator(`details[data-choice-fold="${key}"]`);
  if (await fold.getAttribute('open') === null) await fold.locator(':scope > summary').click();
}

/**
 * What the Lab explains about itself (docs/247): one list of short steps, played chapter by chapter
 * by « Aide » in each atelier, and from end to end by « Tout le tuto ». A step names the part of the
 * Lab it lights by a stable hook, never a place on the screen; tests/e2e/aide-du-lab.spec.ts plays
 * every step in the empty room and in Complexe and names the one whose part is gone.
 */
export type GuideAtelier = 'construire' | 'animer' | 'personnages' | 'orchestrer' | 'zia' | 'meshs' | 'sons';

export interface GuideStep {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** A tab to press first, so that the part explained is on screen. */
  readonly open?: string;
  /** A tool of « Outils » to open first (its key), closed again when the visit leaves it. */
  readonly tool?: string;
  /** The parts to light; none: the card alone, in the middle. */
  readonly show: readonly string[];
}

export interface GuideChapter {
  readonly id: string;
  readonly atelier: GuideAtelier;
  readonly title: string;
  /** What the atelier is for, in one line: the chapters that have one are the ateliers' own. */
  readonly role?: string;
  readonly steps: readonly GuideStep[];
  /** Keys and gestures; letters in brackets are read by their place (`keyText`), the others as printed. */
  readonly keys?: readonly (readonly [keys: string, does: string])[];
}

/** The step that lists the ateliers with their roles, read from their chapters. */
export const ROLES_STEP = 'onglets';

export const LAB_GUIDE: readonly GuideChapter[] = [
  {
    id: 'lab', atelier: 'construire', title: 'Le Lab',
    steps: [
      { id: 'accueil', title: 'Bienvenue dans le Lab', text: 'Ici on construit un niveau complet : les pièces, les objets, ce qui bouge, ce qui se déclenche, ce que disent les IA et ce qu’on entend. Cette visite montre où se trouve chaque chose. Vous pouvez la passer et la revoir avec le bouton Aide.', show: [] },
      { id: 'onglets', title: 'Sept onglets, un par métier', text: '', show: ['[data-ateliers]'] },
      { id: 'zones', title: 'La même disposition presque partout', text: 'À gauche, ce qu’on ajoute ou cherche. Au centre, le travail. À droite, les réglages de ce qui est choisi.', show: ['[data-panel="left"]', '.studio-center', '[data-panel="right"]'] },
      { id: 'fichier', title: 'Le fichier du niveau', text: 'Annuler, rétablir, charger, exporter, nouveau niveau. Un brouillon reste dans ce navigateur, mais seul « Exporter » donne un fichier à garder.', show: ['.studio-file'] },
      { id: 'tester', title: 'Tester à tout moment', text: '« Tester » joue le niveau tel qu’il est, avec le moteur du jeu. Le même bouton ramène ensuite à l’édition.', show: ['[data-edit-mode]'] },
      { id: 'logique', title: 'L’ordre qui marche', text: 'D’abord le lieu et les objets dans Construire, puis un essai. Ensuite ce qui se déclenche dans Orchestrer, puis un essai. Les animations, les dialogues et les sons viennent après. L’objet choisi reste choisi quand on change d’onglet.', show: ['[data-ateliers]', '[data-edit-mode]'] },
    ],
  },
  {
    id: 'construire', atelier: 'construire', title: 'Construire', role: 'Le lieu et tout ce qui s’y trouve.',
    steps: [
      { id: 'outils', title: 'Outils : ce qui se trace ou se pose déjà réglé', text: 'Quatre familles : architecture, médias, interactions, déco. Une fois un outil ouvert, l’inspecteur dit comment poser, choisir et régler. Pour commencer un niveau : Archi., puis Pièces.', open: '[data-left-tab="tools"]', show: ['[data-left-tools]'] },
      { id: 'pieces', title: 'Tracer les pièces', text: 'Choisissez « Pièce », puis glissez sur le sol. En partant d’une pièce vers l’extérieur, vous l’agrandissez. Les murs sont pleins, les passages s’ouvrent ensuite. Avec « Choisir et modifier », un clic sur une pièce montre à droite son nom, sa taille et son style.', tool: 'rooms', show: ['[data-room-mode="pick"]', '[data-room-group="draw"]'] },
      { id: 'murs', title: 'Ouvrir et déplacer un mur', text: 'Toujours dans « Pièces », cliquez un mur : sa fiche le laisse plein, ou y ouvre un passage ou une porte. Le « + » sur le mur l’ouvre là où vous avez cliqué. Glissez le mur pour l’avancer : seul ce pan bouge, et toute la ligne avec Maj. Les fenêtres ont leur outil à côté.', tool: 'rooms', show: ['.studio-center'] },
      { id: 'etages', title: 'Étages et hauteurs', text: '« + Étage » en ajoute un, que vous voyez tout de suite. La hauteur d’une pièce se règle dans sa fiche, à « Étages, hauteur, taille ». Celle de tout l’étage est au bas de l’outil. Les escaliers et les cages suivent.', tool: 'rooms', show: ['[data-room-storeys]'] },
      { id: 'escaliers', title: 'Relier les étages', text: 'Choisissez une cage ou un ascenseur, puis approchez la souris d’un mur : il se colle dehors, son entrée vers la pièce. Un clic le pose, et l’étage du dessus s’ajoute s’il manque. Une cage choisie garde « Monte jusqu’à ». Sous un escalier simple, « Dessous » peut faire un placard.', tool: 'stairs', show: ['[data-room-group="climb"]'] },
      { id: 'catalogue', title: 'Catalogue : les objets à poser', text: 'Cliquez un objet : il suit la souris dans la vue. La molette le tourne, un clic le pose, autant de fois que voulu, et Échap arrête. On peut aussi le glisser dans la vue.', open: '[data-left-tab="catalog"]', show: ['[data-panel="left"]'] },
      { id: 'arborescence', title: 'Arborescence : tout ce qui est posé', text: 'Pièce par pièce, avec R-01, la lumière et les réglages du niveau. Les lampes sont dans la partie « Lumière » de leur pièce. Pratique pour choisir un objet caché.', open: '[data-left-tab="tree"]', show: ['[data-panel="left"]'] },
      { id: 'vue', title: 'La vue 3D', text: 'Un clic choisit un objet. Clic molette tenu : tourner. Clic droit : glisser la vue. Molette : zoomer. Le cube remet la vue droite.', show: ['.studio-center'] },
      { id: 'gestes', title: 'Déplacer, tourner, agrandir', text: 'Ces outils agissent sur l’objet choisi. La barre au-dessus de la vue règle le pas de la grille et de l’angle, et porte copier, lier, cacher et bloquer.', show: ['.editor-tools', '.editor-topbar'] },
      { id: 'inspecteur', title: 'L’inspecteur', text: 'Les réglages de l’objet choisi, l’essentiel en haut. Sans rien de choisi : le résumé du niveau et la liste « À vérifier », avec un bouton pour aller corriger.', show: ['[data-panel="right"]'] },
    ],
    keys: [
      ['Clic', 'choisir ; Maj + clic : ajouter ; Maj + glisser : au cadre'],
      ['[Z] [Q] [S] [D]', 'glisser la vue, quand rien n’est choisi'],
      ['Ctrl + clic droit', 'monter ou descendre la vue'],
      ['G, R, S', 'déplacer, tourner, agrandir au clavier (« G X 10 »)'],
      ['Molette, un objet à poser en main', 'le tourner ; Maj : quart de tour ; Ctrl : zoomer'],
      ['Maj + R', 'quart de tour'],
      ['Double-clic, Ctrl + D', 'outil Pièces : cadrer la pièce, la dupliquer'],
      ['Maj, un mur glissé', 'outil Pièces : toute la ligne avance'],
      ['Flèches, Page↑ ↓', 'pousser l’objet d’un pas de grille'],
      ['Ctrl + C, Ctrl + V, Suppr', 'copier, coller, supprimer'],
      ['Ctrl + Z, Ctrl + Y', 'annuler, rétablir'],
      ['K, Maj + K', 'lier, délier'],
      ['F, I', 'cadrer, isoler'],
      ['H, Alt + H, L', 'cacher, tout montrer, bloquer'],
      ['T', 'tracer une ligne'],
      ['Échap', 'lâcher l’objet à poser, ne plus rien choisir'],
    ],
  },
  {
    id: 'animer', atelier: 'animer', title: 'Animer', role: 'Comment ça bouge. Orchestrer dit quand.',
    steps: [
      { id: 'liste', title: 'Choisir ce qui bouge', text: 'Choisissez un objet, dans la vue ou dans « Objets ». Ses animations s’affichent au centre. Ici, toutes celles du niveau sont rangées par usage.', open: '[data-left-tab="animations"]', show: ['[data-panel="left"]'] },
      // Chaque zone a deux repères : Animer s'ouvre par étapes ou sur sa timeline, selon le dernier choix de l'auteur.
      { id: 'etapes', title: 'Une animation, des étapes en images', text: '« + Nouvelle animation » part de la pose actuelle de l’objet, ou d’un mouvement tout prêt. Ajoutez une étape, bougez l’objet dans la vue, recommencez. Chaque étape a son temps, sa pause, son allure et son son.', show: ['[data-anim-pane="steps"], [data-anim-body]'] },
      { id: 'lecture', title: 'Voir, puis dire quand', text: '« Voir » joue l’animation dans la vue. La phrase « Quand… jouer… », au-dessus des étapes, dit ce qui la lance dans le jeu.', show: ['[data-anim-pane="steps"], header.anim-bar'] },
      { id: 'vue', title: 'La vue suit l’objet', text: 'La vue 3D cadre ce que vous animez, au-dessus des réglages de l’étape. Dans la timeline, le bouton « Vue 3D » la met au centre.', show: ['.anim-preview, [data-anim-place]'] },
      { id: 'timeline', title: 'Pour aller plus loin : la timeline', text: '« Timeline détaillée » ouvre toutes les pistes, les clés et les courbes : plusieurs objets, une caméra, R-01. « Étapes » en revient. Le Lab garde votre dernier choix.', show: ['[data-steps-detail], [data-anim-to-steps]'] },
    ],
    keys: [
      ['Espace', 'lire ou mettre en pause'],
      ['Entrée, Échap', 'poser la clé en attente, l’abandonner'],
      ['Dans la Timeline', ''],
      ['Début, Fin', 'aller au début, à la fin'],
      ['← →', 'déplacer les clés choisies, ou le temps'],
      ['Ctrl + C, V, D, A', 'copier, coller, dupliquer, tout choisir'],
      ['Suppr', 'retirer les clés choisies'],
    ],
  },
  {
    id: 'personnages', atelier: 'personnages', title: 'Personnages', role: 'Le corps et les humeurs de R-01, des robots et des ennemis.',
    steps: [
      { id: 'liste', title: 'Qui est dans le niveau', text: '« + Ajouter… » pose un personnage de plus. « Dupliquer » refait celui qui est choisi, avec ses humeurs et ses réactions.', show: ['[data-character-list]'] },
      { id: 'mouvements', title: 'Humeurs et mouvements', text: '▶ joue un mouvement, son nom l’ouvre. Une longue liste se replie par groupe et se cherche par nom.', show: ['[data-character-moves]'] },
      { id: 'fiche', title: 'Ses fiches', text: 'Mouvement : rythme, ampleur, étapes. Caractère, Réactions et Combat : ce qu’il fait de lui-même. Pour R-01 : ses formes, sa conduite et ses capacités.', show: ['[data-panel="right"]'] },
      { id: 'essayer', title: 'Essayer tout de suite', text: '« R-01 approche », « Touché par un tir » : les boutons sous la vue jouent la scène ici, sans lancer le niveau.', show: ['.studio-center'] },
      { id: 'corps', title: 'Toucher son corps', text: 'Une étape ouverte, cliquez sa tête ou une patte : ses curseurs s’ouvrent. Ses trajets, eux, se règlent dans Construire.', show: ['.studio-center'] },
    ],
    keys: [
      ['▶', 'jouer un mouvement'],
      ['Clic molette, clic droit, molette', 'tourner, glisser, zoomer'],
      ['Ctrl + Z, Ctrl + Y', 'annuler, rétablir'],
    ],
  },
  {
    id: 'orchestrer', atelier: 'orchestrer', title: 'Orchestrer', role: 'Toute la logique du niveau, en phrases « Quand… faire… ».',
    steps: [
      { id: 'cartes', title: 'Rien n’est caché', text: 'Chaque carte montre une énigme, un personnage ou un objet : à gauche ce qui la lance, à droite ce qui se passe. Un clic ouvre ses phrases.', show: ['[data-auto-dock]'] },
      { id: 'creer', title: '« + Quand… faire… »', text: 'Le bouton le plus utile du Lab. Choisissez ce qui déclenche, puis ce qui arrive. Exemple : quand le bouton est appuyé, faire ouvrir la porte.', show: ['[data-mode-new]'] },
      { id: 'enigme', title: 'Une énigme toute prête', text: '« + Énigme, autre… » pose une énigme déjà reliée, une mémoire ou un bloc à compléter.', show: ['[data-mixed-new]'] },
      { id: 'sommaire', title: 'Se repérer', text: 'Une pièce à la fois, ou d’un coup d’œil. « Parcours du joueur » montre l’ordre des pièces et celles que R-01 n’atteint jamais.', open: '[data-left-tab="logic"]', show: ['[data-panel="left"]'] },
      { id: 'objet', title: 'Partir d’un objet', text: 'Choisissez-le dans la vue : ses liens s’affichent ici, avec un bouton pour créer une réaction à partir de lui.', show: ['[data-panel="right"]'] },
    ],
    keys: [
      ['Ctrl + F', 'chercher un objet ou une action'],
      ['Survol d’une phrase', 'éclaire ses objets dans la vue 3D'],
      ['Échap', 'fermer le menu ou la recherche'],
      ['Ctrl + Z, Ctrl + Y', 'annuler, rétablir'],
    ],
  },
  {
    id: 'zia', atelier: 'zia', title: 'ZIA', role: 'Ce que disent les cinq IA. Orchestrer les lance.',
    steps: [
      { id: 'ia', title: 'Choisir l’IA', text: 'ZIA, Rouge, Bleu, Gris ou Roux. Tout le reste de l’onglet concerne celle qui est choisie.', show: ['[data-cast-bar]'] },
      { id: 'sections', title: 'Ce qu’on règle pour elle', text: 'Ses dialogues, ce qu’elle répond quand le joueur écrit, ses humeurs, le réseau et les haut-parleurs d’où elle parle.', show: ['[data-zia-sections]'] },
      { id: 'graphe', title: 'La conversation en nœuds', text: 'Elle se lit de gauche à droite, à partir de « Départ ». Tirez un trait d’un nœud à l’autre pour les relier.', show: ['[data-term-panel]'] },
      { id: 'palette', title: 'Ajouter un nœud', text: 'Téléphone, notification ou haut-parleur pour parler. Choix, mots et conditions pour réagir au joueur.', show: ['[data-dlg-palette]'] },
      { id: 'apercu', title: 'Essayer sans lancer le niveau', text: 'À droite : les réglages du nœud choisi et ce que verra le joueur. L’essai ne change rien au niveau.', show: ['[data-term-inspector]'] },
    ],
    keys: [
      ['Ctrl + F', 'chercher un mot'],
      ['Ctrl + D', 'dupliquer le nœud'],
      ['Ctrl + A, Maj + clic', 'choisir tous les nœuds, en ajouter un'],
      ['Suppr', 'retirer les nœuds choisis'],
      ['F, +, −, 0', 'tout voir, zoomer, dézoomer, taille réelle'],
    ],
  },
  {
    id: 'meshs', atelier: 'meshs', title: 'Meshs', role: 'Fabriquer ou modifier les objets 3D.',
    steps: [
      { id: 'accueil', title: 'Par où commencer', text: 'Une pièce, un assemblage ou un mécanisme. Ou modifier un objet déjà dans le niveau : lui seul, ou tous ceux du même modèle.', show: ['[data-mesh-welcome]'] },
      { id: 'modes', title: 'Six modes, dans l’ordre du travail', text: 'Assembler, modeler, peindre, alléger, faire bouger, puis dire ce que le robot heurte.', show: ['.mesh-modes'] },
      { id: 'bibliotheque', title: 'Bibliothèque, Éléments, Outils', text: 'Les formes et le kit AGI-R, puis les morceaux de l’objet ouvert, puis les outils du mode en cours.', show: ['[data-mesh-left-view]'] },
      { id: 'cout', title: 'Garder l’objet léger', text: 'Cette jauge dit si l’objet reste dans sa famille de taille. Moins de triangles, c’est un jeu fluide sur un vieux PC.', show: ['[data-mesh-cost]'] },
      { id: 'publier', title: 'Enregistrer, puis publier', text: '« Enregistrer » garde votre travail. « Publier » met l’objet au catalogue de Construire, prêt à poser.', show: ['.mesh-header'] },
    ],
    keys: [
      ['1 à 6', 'changer de mode'],
      ['V, G, R, S', 'choisir, déplacer, tourner, agrandir'],
      ['Tab', 'point, arête, face'],
      ['E, I, K', 'extruder, rentrer une face, couteau'],
      ['Ctrl + R, Ctrl + B', 'coupe en boucle, biseau'],
      ['A, L, F', 'tout choisir, choisir ce qui est relié, cadrer'],
      ['Ctrl + D, Ctrl + G', 'dupliquer, grouper'],
      ['Ctrl + S', 'enregistrer'],
    ],
  },
  {
    id: 'sons', atelier: 'sons', title: 'Sons', role: 'Tout ce qu’on entend.',
    steps: [
      { id: 'plan', title: 'Le niveau vu de dessus', text: 'Chaque rond est un son. Un clic le choisit, glisser déplace le plan, la molette zoome.', show: ['[data-sound-dock]'] },
      { id: 'filtres', title: 'Quatre sortes de sons', text: 'Interaction, continu, ZIA et ambiance. Les boutons les montrent ou les cachent sur le plan.', show: ['.sound-workflows'] },
      { id: 'volet', title: 'Sources, Bibliothèque, Création, Robot', text: 'Ce qui sonne déjà, les sons et musiques prêts, votre propre son, puis ce que fait entendre R-01 sur chaque sol.', show: ['[data-panel="left"]'] },
      { id: 'reglages', title: 'Écouter et changer', text: 'Le son de ce qui est choisi : ▶ l’écoute, « Changer » en prend un autre.', show: ['[data-panel="right"]'] },
    ],
    keys: [
      ['Clic, glisser, molette', 'choisir, déplacer le plan, zoomer'],
      ['Flèches', 'déplacer le plan'],
      ['Entrée, Échap', 'poser ou abandonner un haut-parleur'],
    ],
  },
  {
    id: 'fin', atelier: 'construire', title: 'À vous',
    steps: [
      { id: 'premier', title: 'Un premier niveau en cinq gestes', text: '1. Outils › Architecture › Pièces : tracer deux pièces. 2. Poser une porte et un bouton. 3. Orchestrer : « Quand le bouton est appuyé, faire ouvrir la porte ». 4. Poser une fin du niveau. 5. Tester, puis Exporter.', open: '[data-left-tab="tools"]', show: ['[data-left-tools]'] },
      { id: 'aide', title: 'L’aide reste ici', text: 'Dans chaque onglet, ce bouton rouvre la visite de cet onglet, avec ses raccourcis.', show: ['[data-open-help]'] },
    ],
  },
];

/** The chapter « Aide » plays in an atelier. */
export const chapterOf = (atelier: GuideAtelier) => LAB_GUIDE.find(chapter => chapter.role && chapter.atelier === atelier)!;

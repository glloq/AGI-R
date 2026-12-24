import type { ExpectedSignal } from '../../../src/core/sandbox-check';
import type { Room } from '../../../src/content/room';

/** The objectives of the engine's test scenes (tests/fixtures/scenes/catalog.ts), moved out of the Lab with them (docs/63, EX-4). */
export interface SandboxObjective {
  readonly steps: readonly ExpectedSignal[];
  /** `any`: the steps in any order (a demo whose objectives say so); in sequence otherwise. */
  readonly order?: 'sequence' | 'any';
  readonly manual?: string;
}

/**
 * The objectives of a Lab entry in the form a room document carries them (`room.objectives`,
 * docs/engine/19): the scenes of the Lab are given theirs when they are loaded, so that the Lab
 * follows them and an export keeps them.
 */
export function labObjectives(key: string): NonNullable<Room['objectives']> | undefined {
  const objective = sandboxObjectives[key];
  return objective && {
    order: objective.order ?? 'sequence',
    steps: objective.steps.map(([signal, expected], index) => ({ id: `etape-${index + 1}`, signal, expected })),
    ...(objective.manual ? { note: objective.manual } : {}),
  };
}

/** `room` with the objectives of the Lab entry `key`, when it has some and the room none of its own. */
export function withLabObjectives(key: string, room: unknown): unknown {
  const objectives = labObjectives(key);
  if (!objectives || !room || typeof room !== 'object' || 'objectives' in room) return room;
  return { ...room, objectives };
}

export const sandboxObjectives: Readonly<Record<string, SandboxObjective>> = {
  switch: { steps: [['gate', true], ['indicator', true], ['gate', false]], manual: 'Franchir la porte ouverte et vérifier qu’elle bloque le passage une fois fermée.' },
  socket: { steps: [['socket', true], ['gate', true], ['socket', false], ['gate', false]], manual: 'Vérifier que le retrait rend exactement un module au robot.' },
  optics: { steps: [['receiver', true], ['indicator', true], ['receiver', false]], manual: 'Voir le rayon réfléchi puis détourné, notamment en profil économique.' },
  grip: { steps: [['grip-receiver', true], ['grip-indicator', true]], manual: 'Vérifier que la pince tient le miroir et conserve son angle à la pose.' },
  angle: { steps: [['mirror', Math.PI / 3], ['mirror', 0]], manual: 'Vérifier que le miroir suit visuellement la transmission.' },
  timed: { steps: [['enable', true], ['gate', true], ['gate', false]] },
  plate: { steps: [['enable', true], ['gate', true], ['gate', false]], manual: 'Franchir la porte commandée par la plaque.' },
  memory: { steps: [['gate', true], ['set', false], ['gate', true], ['reset', true], ['gate', false]] },
  sequence: { steps: [['code', true], ['gate', true]] },
  alignment: { steps: [['sum', Math.PI / 4], ['sum', Math.PI / 2], ['indicator', true]] },
  terminal: { steps: [['terminal', true], ['gate', true]], manual: 'Rejeter une réponse incorrecte et afficher l’indice avant de valider la bonne réponse.' },
  slider: { steps: [['routing', Math.PI / 2], ['routing', 0]], manual: 'Vérifier la butée et le retour de la coulisse.' },
  shutter: { steps: [['power', true], ['receiver', false], ['receiver', true]], manual: 'Voir le faisceau bloqué avant d’ouvrir l’obturateur.' },
  relay: { steps: [['timer', true], ['gate', true], ['timer', false], ['gate', true], ['reset', true], ['gate', false]] },
  inventory: { steps: [['both', true], ['gate', true]], manual: 'Vérifier que les deux modules sont transportés sans duplication et que le premier socle seul laisse la porte fermée.' },
  facing: { steps: [['target', true], ['hold', true], ['gate', true], ['target', false], ['gate', true]] },
  weight: { steps: [['weigh', true], ['gate', true]], manual: 'Contourner le bloc appuyé sur la plaque et franchir la porte.' },
  filter: { steps: [['filter-1-indicator', true], ['filter-1-indicator', false]], manual: 'Vérifier les couleurs successives du faisceau.' },
  'vertical-light': { steps: [['receiver', true], ['lamp', true], ['receiver', false]], manual: 'Voir le faisceau atteindre le détecteur en hauteur.' },
  'photo-lock': { steps: [['photo-lock-1-reader', true], ['photo-lock-1-door', true]], manual: 'Vérifier la photo et la lisibilité de la projection.' },
  moire: { steps: [['moire-1-terminal', true], ['moire-1-door', true]], manual: 'Lire le chiffre révélé par la superposition des deux trames avant de le saisir.' },
  cipher: { steps: [['cipher-1-terminal', true], ['cipher-1-door', true]], manual: 'Lire le chiffre révélé par la superposition des deux images avant de le saisir.' },
  'photo-floppy': { steps: [['photo-lock-1-reader', true], ['photo-lock-1-door', true]], manual: 'Vérifier que la disquette posée ne se projette plus, que VIERGE garde une seule photo et que « ↶ Disquette » rend la précédente.' },
  'photo-projector': { steps: [['slide', true], ['reader', true], ['door', true]], manual: 'Vérifier que la photo de la disquette se lit sur le lecteur dans tous les profils, que VIERGE ne projette rien et que la disquette rendue revient dans l’inventaire.' },
  'photo-mirror': { steps: [['reader', true], ['door', true]], manual: 'Vérifier que l’image réfléchie est retournée, limitée au contour du miroir, et que rien n’est éclairé derrière le miroir.' },
  'photo-double-mirror': { steps: [['sensor', true], ['door', true]], manual: 'Vérifier que l’image revient à l’endroit après deux miroirs et reste lisible en profil économique.' },
  'lens-convergent': { steps: [['receiver', true], ['door', true]], manual: 'Voir le faisceau se resserrer après la lentille ; le détecteur reste éteint lentille de profil.' },
  'lens-divergent': { steps: [['receiver', true], ['door', true]], manual: 'Voir le rayon décentré s’écarter de l’axe une fois la lentille face au faisceau.' },
  'lens-cylinder': { steps: [['left', true], ['right', true], ['indicator', true]], manual: 'Vérifier que l’image projetée s’étire en largeur seulement, et que le capteur du haut reste sombre.' },
  'mirror-concave': { steps: [['receiver', true], ['door', true]], manual: 'Vérifier que le détecteur s’éteint aux deux autres crans du levier.' },
  'mirror-convex': { steps: [['receiver', true], ['door', true]], manual: 'Comparer avec un miroir plan au même cran : le rayon n’irait pas aussi loin.' },
  'lens-combination': { steps: [['receiver', true], ['door', true]], manual: 'Voir le faisceau parallèle après la seconde lentille.' },
  'photo-filter': { steps: [['red', true], ['white', true], ['door', true]], manual: 'Voir la moitié gauche de l’image rouge, la droite intacte.' },
  'photo-mask': { steps: [['outer', false], ['centre', true], ['door', true]], manual: 'Voir l’image se réduire à une tache quand le diaphragme se ferme.' },
  'photo-matrix': { steps: [['matrix', true], ['door', true]], manual: 'Vérifier que la matrice s’éteint dès que le diaphragme s’ouvre.' },
  'beam-splitter': { steps: [['receiver-a', true], ['receiver-b', true], ['door', true]], manual: 'Voir les deux faisceaux à la fois, chacun moins lumineux.' },
  'optical-prism': { steps: [['red', true], ['blue', true], ['door', true]], manual: 'Voir l’éventail rouge, vert, bleu après le prisme.' },
  'optical-bench': { steps: [['receiver', true], ['door', true]], manual: 'Voir la lentille glisser avec le chariot et le miroir à cardan suivre ses deux leviers.' },
  'optical-combination': { steps: [['sensor', true], ['door', true]], manual: 'Voir l’image réfléchie devenir rouge après le filtre ; le capteur reste éteint miroir au premier cran.' },
  'photo-recursive': { steps: [['cipher-1-terminal', true], ['cipher-1-door', true]], manual: 'Photographier la projection de A sur B, projeter cette photo sur l’écran C : elle doit s’y caler (data-projection-snap) et le chiffre rester lisible en exposition fixe.' },
  focus: { steps: [['crank-window', true], ['lever-threshold', true], ['terminal', true], ['console', true]], manual: 'Régler chaque commande depuis son panneau (clavier, souris, tactile), vérifier la lisibilité du cadran, de la console et de la consigne en profil économique.' },
  'objets-base': { steps: [['uv-clue-1-lamp', true], ['uv-clue-1-clue', true], ['combination-padlock-1-gate', true], ['vent-passage-1-cover', true], ['model-safe-1-door', true], ['reader', true], ['exit', true], ['robot-flap-1-flap', true]],
    manual: 'Vérifier que chaque modèle se lit à hauteur de robot : chiffres des molettes face au robot au bon cran, écran du digicode allumé une fois le code accepté, voyant du lecteur et de la vis, pictogramme de la chatière.' },
  'galerie-portes': { steps: [['door-office-1-door', true], ['door-double-1-leaf-left', true], ['door-auto-glass-1-door', true], ['door-barn-1-door', true], ['door-cell-1-door', true], ['door-vault-1-door', true],
    ['door-bulkhead-1-door', true], ['door-rollup-1-door', true], ['door-fire-1-door', false], ['door-gate-1-door', true], ['door-cold-room-1-door', true], ['robot-flap-1-flap', true]],
    manual: 'Vérifier que chaque porte s’ouvre et se referme en mouvement (aucun saut), que les vantaux battants tournent autour de leurs gonds du côté prévu, que le rideau monte au plafond, et que la porte coupe-feu glisse fermée sur alarme. Inverser une porte en cours de mouvement : elle repart d’où elle est.' },
  'bras-robotique': { steps: [['robot-arm-cell-1-pressed', true], ['robot-arm-cell-1-button', true], ['door-office-1-door', true], ['goal', true]],
    manual: 'Vérifier que le bras passe d’une pose à l’autre en mouvement (environ une seconde, sans saut), que la pince se ferme sur « Bouton » et touche le bouton bleu, qu’il reste dans sa grille dans toutes les poses, et qu’il revient au repos à la réinitialisation. Profil économique : le bras reste lisible.' },
  surveillance: { steps: [['camera-corridor-1-door', true], ['camera-breaker-1-breaker', true], ['camera-breaker-1-door', true], ['printer-code-1-printer', true], ['printer-code-1-door', true]],
    manual: 'Vérifier que la tête de la caméra ouest balaie de part et d’autre avec son cône rouge, qu’elle suit R-01 quand elle le voit et que le cône fonce ; que la sirène clignote pendant l’alarme ; que la caméra du milieu s’éteint (cône caché) au disjoncteur ; que la feuille sort de la fente de l’imprimante puis se pose au sol, code lisible depuis R-01.' },
  'haut-parleurs': { steps: [['welcome', true], ['intercom-code-1-intercom', true], ['intercom-code-1-door', true], ['pa-tune-1-horn', true], ['pa-tune-1-door', true],
    ['speaker-order-1-speaker', true], ['speaker-order-1-door', true]],
    manual: 'Vérifier que chaque annonce s’ouvre sur un « ding-dong », que son sous-titre (qui parle, message, notes en chiffres) reste lisible en bas de l’écran sans couvrir le viseur, que le voyant ambre du haut-parleur s’allume pendant l’annonce, que la mélodie du pavillon joue les notes 3 1 4 2. Son coupé : rien ne manque au sous-titre.' },
  'galerie-portes-2': { steps: [['door-airlock-1-outer', true], ['door-airlock-1-inner', true], ['door-elevator-1-leaf-left', true], ['door-portcullis-1-gate', true],
    ['barrier-gate-1-arm', true], ['door-drawbridge-1-bridge', true], ['door-photocell-1-door', true], ['hatch-tilt-1-door', true], ['door-fuse-1-door', true],
    ['door-key-1-lid', true], ['door-key-1-door', true], ['door-pattern-1-door', true], ['door-crate-1-door', true], ['door-scanner-1-door', true]],
    manual: 'Vérifier que la lisse se lève autour de son moyeu, que le pont-levis se couche dans le hall sans traverser le sol, que la trappe basculante se relève au-dessus du robot et que le couvercle de la trappe de sol se dresse contre le mur ; que la herse et les portes du sas montent au plafond ; que les vantaux d’ascenseur rentrent dans le mur. Le volant tourne d’un cran par appui.' },
  kit: { steps: [['switch', true], ['lamp', true]], manual: 'Vérifier que chaque asset reste lisible, sans trou ni face inversée, en profils économique et normal.' },
  terrain: { steps: [['deck-switch', true], ['socket', true]], manual: 'Vérifier l’inclinaison du robot sur la rampe et la chute depuis le bord de la plateforme.' },
  elevators: { steps: [['lift-cycle', true], ['top-switch', true]], manual: 'Monter avec chacun des trois ascenseurs et vérifier qu’aucun ne descend sur le robot.' },
  lighting: { steps: [['ceiling-switch', true], ['spot-switch', true], ['glyph-aligned', true], ['dark-sensor', true]], manual: 'Vérifier que l’ombre de la flèche est lisible de face en profil économique et qu’elle s’amincit de profil.' },
  combinaisons: { steps: [['single-lamp', true], ['two-lamp', true], ['all-door', true], ['enough-lamp', true]], manual: 'Vérifier que le voyant « une seule » s’éteint dès qu’un second interrupteur est levé, et que lever l’interrupteur « seuil haut » éteint le voyant de droite tant que le bouton est au cran 2.' },
  suites: { steps: [['hall-door', true], ['hall-door', false], ['turns-lamp', true]], manual: 'Vérifier que la porte du sas s’ouvre une seconde après le voyant et se referme seule, et que la balise clignote trois fois avant que le voyant vert s’allume.' },
  modes: { steps: [['beam-plate', true]], order: 'any', manual: 'Vérifier le sélecteur de mode : trois icônes, le mode actuel en orange, M et le clic changent de mode, refus expliqué sous la poutre, caméra bridée (haut/bas) en tank compact, repère de la table visible en humanoïde.' },
  capacites: { steps: [['repair-switch', true], ['terminal', true], ['cut-plate', true]], order: 'any', manual: 'Vérifier la barre des capacités : couleurs (vert, orange, gris, rouge), cadenas de l’appareil photo, zoom absent puis affiché après le terminal, infobulle au survol (nom, état, touche), et rien de redessiné entre deux changements (compteur d’images au repos).' },
  reactions: { steps: [['hall-door', true], ['hall-door', false], ['three-lamp', true], ['alarm-raised', true]], manual: 'Vérifier que le message d’introduction s’affiche à l’arrivée, que la balise clignote trois fois une seule fois par partie et que le message « Alarme ! » s’affiche avec son son ; dans « Orchestrer », que la réaction en cours et son action s’allument dans la liste et que le journal les note.' },
  terminals: { steps: [['access', true], ['maint-door', true]], manual: 'Vérifier que E fait avancer le robot devant la console et partage l’écran (texte à gauche, console à droite), que le texte défile lettre par lettre et qu’un clic le complète, que la bouche de la console bouge pendant qu’elle parle, que « open » affiche « En attente de confirmation… » avant la confirmation, et qu’Échap rend la conduite et la caméra.' },
  poussee: { steps: [['plaque', true], ['plaque-fine', true]], order: 'any', manual: 'Rouler contre la caisse : elle avance devant R-01, plus lentement. E la pousse d’un pas (5 cm, 2 cm pour la caisse de l’est). La boîte posée sur la caisse de l’ouest part avec elle ; la butée les arrête toutes deux. Lâcher l’accélérateur : la caisse s’arrête net, son ombre se pose où elle est.' },
  physique: { steps: [['plaque-masse', true], ['interrupteur-pont', true]], order: 'any', manual: 'Béton : conduite inchangée. Huile, glace : départ patiné, dérapage, arrêt long ; caoutchouc : arrêt net. Bord du pont : R-01 tient à moitié dans le vide, vacille, se rattrape en reculant ou bascule (plus tôt en humanoïde). 55 kg : tank compact seulement ; 30 kg : pas en humanoïde. Diagnostic physique (onglet Mesures) : appuis verts ou rouges, centre de gravité, vitesses, blocs éveillés.' },
  mouvements: { steps: [['gate-switch', true], ['wave-switch', true]], manual: 'Levier rouge : la grille monte en 2 s, le voyant clignote, le verrou claque, la caméra montre la grille puis rend la main. Au début, la caméra montre R-01 sous le titre, le joueur immobile. Dans « Orchestrer », « Chronologie » : deux clés sur la caisse libre à 5 s d’écart, aperçu dans la vue.' },
  'cables-et-tuyaux': { steps: [['interrupteur-baie', true]], manual: 'Vérifier que les câbles et tuyaux plaqués ne s’enfoncent pas dans leur surface et ne laissent pas voir de vide dessous ; que les trois câbles pendent sans pointe ; que les coudes restent ronds ; que les bouts qui entrent dans un mur ou une baie n’ont pas de trou visible.' },
  'lignes-au-sol': { steps: [['interrupteur-quai', true]], manual: 'Vérifier que la ligne jaune suit la rampe, reste à plat sur le palier, couvre marches et contremarches sans flotter ni s’enfoncer et passe la porte ; qu’aucune ligne ne scintille avec le sol ; que les tirets blancs passent sous la chaise ; que les hachures restent nettes aux angles.' },
  conduit: { steps: [['interrupteur-trappe', true], ['interrupteur-local', true]], order: 'sequence', manual: 'Vérifier que la trappe monte sans traverser le toit du conduit de façon gênante, que R-01 debout bute sur la bouche, qu’il entre une fois replié (M) et passe en vue robot dès la bouche, que Q et M sont sans effet dans le conduit, que les parois et le toit ne scintillent pas contre le mur traversé, et qu’en sortant la vue d’avant revient, R-01 restant replié.' },
  'sols-sureleves': { steps: [['interrupteur-controle', true]], manual: 'Vérifier que la rampe de l’estrade et les marches du contrôle se montent en mode normal, que la porte du contrôle s’ouvre à l’approche depuis les marches, que les seuils remplissent les ouvertures et qu’aucun objet n’est enfoui dans un sol surélevé.' },
  'conduits-sureleves': { steps: [['interrupteur-reserve', true]], manual: 'Vérifier que R-01 replié monte les marches et entre dans le conduit à 50 cm, que R-01 debout monte la rampe et traverse le conduit à 25 cm, que le dessous des conduits est plein (socle, seuil dans le mur) et qu’on redescend de l’autre côté.' },
  'conduits-dehors': { steps: [['interrupteur-reserve', true]], manual: 'Vérifier que R-01 replié traverse le conduit droit et le conduit qui passe par le nord, que les murs n’ont qu’un trou à la taille du conduit, sans clapet, et que le fond du conduit est continu dehors.' },
  'conduit-pente': { steps: [['interrupteur-reserve', true]], manual: 'Vérifier que R-01 replié monte les marches à l’intérieur du conduit, que le toit ne le bloque pas en haut ni en bas de la pente, et qu’il redescend dans la réserve.' },
  'conduits-jumeaux': { steps: [['interrupteur-coffre', true]], manual: 'Vérifier que rien ne se voit au passage (même coudes, même longueur, mêmes parois), que R-01 garde sa vitesse et son sens, qu’on revient dans le hall par le même chemin, et que la flèche violette du plan relie bien les deux milieux.' },
  'plan-interieur': { steps: [['switch-l', true]], manual: 'Vérifier que le mur en L va du sol au plafond sans faces qui scintillent à ses angles ni contre le mur nord, que le mur droit va lui aussi au plafond, que les six piliers se distinguent (carré, rond, avec base, octogonal, H, industriel), que la chatière condamnée montre sa face peinte côté hall et que R-01 ne passe ni par elle ni par la porte condamnée.' },
  automates: { steps: [['pulse-door', true], ['flip-lamp', true], ['three-lamp', true], ['product-lamp', true]], manual: 'Vérifier que la porte se referme seule après 4 s, que la balise clignote et que le voyant « tout est fait » s’allume à la fin.' },
  crans: { steps: [['fast-lamp', true], ['door', true], ['safe', true]], manual: 'Choisir une position du sélecteur par son nom (clic, flèches), compter les crans du bouton, taper le code au clavier (boutons et clavier physique, Valider, Effacer) et vérifier les refus (code trop long).' },
  archives: { steps: [['terminal', true], ['indicator', true]], manual: 'Vérifier qu’un ancien code affiche le message du niveau sans rien allumer, et qu’aucune requête vers les archives statiques ne part.' },
  humeurs: { steps: [['switch', true], ['door', true], ['terminal', true], ['exit', true]], manual: 'Sans rien toucher pendant 10 s : vertige au bord de la caisse (le robot ne bouge pas). Descendre de la caisse : étourdi. Mauvaise réponse au terminal : tête basse ; « oui » : hochements ; sortie déverrouillée : petite danse. Interrupteur puis attente : sursaut à l’ouverture de la porte. Vérifier « Animations réduites ».' },
  'browser-logs': { steps: [['terminal', true], ['indicator', true]], manual: 'Vérifier les messages du niveau pendant le chargement, le journal fictif dans la console (F12) à l’entrée et à l’ouverture, et le cookie « agi-r-maintenance » ; le jeu ne les relit jamais.' },
  complexe: { steps: [['bouton-rouge', true], ['plaque-rouge', true], ['bouton-sombre', true], ['terminal', true]], order: 'any', manual: 'Vérifier le départ dans la capsule ouverte devant (démarrage de R-01 : écran noir, point lumineux, lignes d’amorçage, coins verts, icônes une à une, robot bloqué moins de 4 s ; puis sortie, tête relevée), les trois éclairages du rez-de-chaussée (chaud, secours rouge clignotant, noir complet), les deux portes ouvertes à la main (E sur leur bouton), le câble rouge qui s’allume avec le bouton, la caisse sur la plaque, le code au sol sous la lampe, la cage à tapis vers l’étage de ZIA, ses sauts, pièges et tremplin, puis le terminal et la sortie.' },
  'complexe-valides': { steps: [['bouton-rouge', true], ['plaque-rouge', true], ['bouton-sombre', true], ['terminal', true]], order: 'any', manual: 'Complexe, plus ce que greg a validé (docs/178) : ascenseur, film du drone, bornes d’arcade, usure au sol, réserve condamnée.' },
  noir: { steps: [['interrupteur-quai', true], ['capteur', true], ['terminal', true]], order: 'sequence', manual: 'Vérifier que rien n’est éclairé sans la lampe du robot, que les commandes gardent leur lueur, que le câble jaune s’allume et guide jusqu’à la salle des pompes, et que le code au mur n’apparaît que sous la lampe.' },
  reveil: { steps: [['interrupteur', true], ['plaque', true], ['sas-ouvert', true], ['terminal', true]], manual: 'Vérifier que le code au sol n’apparaît que sous la lampe du robot et que la porte ouest de l’atelier reste fermée.' },
  bureaux: { steps: [['serrure', true], ['interrupteur', true], ['terminal', true]], order: 'any', manual: 'Monter par la planche sur le bureau 1 pour l’interrupteur hors de portée du sol, passer sous le bureau 2 pour la clé, lire le post-it sous le bout de la table de réunion ; la jauge de batterie suffit sans détour.' },
  laboratoire: { steps: [['detecteur', true], ['lecteur', true]], manual: 'Photographier la plaque cyan depuis le laboratoire et projeter la photo sur le lecteur du local technique.' },
  hangar: { steps: [['console', true], ['capteur', true], ['sortie-ouverte', true]], order: 'any', manual: 'Vérifier que F et Espace sont refusés avec leur motif avant leur disquette, acceptés après, que l’appareil photo reste désactivé ; monter par l’escalier ou l’ascenseur, passer le passage bas, sauter sur le seuil du bureau.' },
  'config-mesh': { steps: [['zone', true], ['lamp', true]], manual: 'Passer sous la table (collision du mesh précis), pousser la caisse, traverser le rideau violet, buter sur la vitre et sur le mur rouge invisible en jeu ; dans l’éditeur, vérifier les marques de type de l’arborescence et « Voir les collisions » (vert simplifiée, bleu géométrique, jaune déclencheur).' },
  console: { steps: [['console', true], ['niche-plate', true]], manual: 'Vérifier le logo au démarrage, le clignement, le visage d’erreur de la disquette corrompue et l’éjection.' },
  lampe: { steps: [['lamp-switch', true], ['centre-lamp', true], ['floor-mark', true]], manual: 'Vérifier que la salle est noire au départ, que les ombres de la lampe centrale tombent sur le sol et les murs dans les trois profils, et que la lampe du robot porte ses ombres quand elle a un créneau.' },
  hauteurs: { steps: [['mezzanine-switch', true], ['under-light', true], ['summit-socket', true], ['summit-light', true]], manual: 'Vérifier la lisibilité des marches, des garde-corps et des niveaux, la caméra entre les étages et la chute depuis le coin sans garde-corps.' },
  materials: { steps: [['lamp-switch', true], ['lamp-mark', true], ['uv-mark', true], ['terminal', true]], manual: 'Vérifier les matériaux à taille réelle (motifs continus d’un mur à l’autre), la face intérieure du mur nord en briques et la caisse tournée sans collision fausse.' },
  transmission: { steps: [['transmission-1-door', true], ['transmission-1-door', false], ['transmission-1-door', true]] },
  'anim-eclairage': { steps: [['power-switch', true], ['work-light', true], ['consigne', true], ['alarm', true], ['emergency-light', true]], manual: 'Comparer les néons (lumière réelle) et les tubes (lueur seule) dans les trois profils ; vérifier « Animations réduites » sur le néon défectueux et le gyrophare.' },
  'anim-convoyeur': { steps: [['running', true], ['end-plate', true], ['running', false]], manual: 'Monter sur le convoyeur en marche, essayer les trois vitesses et le sens inverse, baisser la barrière devant la caisse.' },
  'anim-cellule': { steps: [['belt-run', true], ['pick-plate', true], ['arm', true], ['cycle-done', true]], manual: 'Vérifier que l’avant-bras et la pince suivent le bras et la tourelle, et que la pause fige le cycle.' },
  'anim-sequence': { steps: [['sequence', true], ['waiting', true], ['belt-run', true], ['press-down', true], ['sequence-done', true]], manual: 'Mettre en pause pendant le tapis puis pendant la presse, reprendre, puis remettre à zéro en cours de cycle.' },
  'anim-cinematique': { steps: [['survol', true], ['visite', true], ['gate-switch', true]], manual: 'Passer le survol [Entrée], vérifier que la caméra et les commandes reviennent au joueur, et que R-01 atteint l’interrupteur par ses propres chenilles.' },
  'anim-charge': { steps: [['palier-1', true], ['palier-5', true]], manual: 'Lire le coût à chaque palier dans les statistiques, objets à l’écran puis hors champ.' },
  'anim-enigme': { steps: [['crate-plate', true], ['work-light', true], ['locked', true], ['reader', true]], manual: 'Vérifier que la consigne n’apparaît qu’avec la lampe de travail, que le projecteur reste éteint si le cadran est arrêté ailleurs, et que l’énigme se résout dans les trois profils.' },
};

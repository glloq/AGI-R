import { OBJECT_GALLERY, VOICE_GALLERY } from './asset-gallery-specs';

/**
 * Lightweight Sandbox catalogue: metadata is bundled, each room is a separate chunk loaded when
 * the scene is opened (SB-01). Keys and room ids are stable: links and exports depend on them.
 */
export interface LabScene {
  readonly key: string;
  readonly label: string;
  readonly roomId: string;
  readonly guide: string;
  /** Stations of a presentation room (former scene keys): the robot can start at each one. */
  readonly stations?: readonly { readonly key: string; readonly label: string; readonly guide: string }[];
  readonly load: (station?: string) => Promise<unknown>;
}

/** Stations of a merged gallery: its wings. */
const stationsOf = (spec: typeof OBJECT_GALLERY) => spec.wings.map(({ key, label, guide }) => ({ key, label, guide }));

const scenes: readonly LabScene[] = [
  // First entries: the player demos (ADR 0080), small levels built with the Lab's own tools — 2D
  // plan, palette pieces, reactions, level settings and objectives. The README links them in this
  // order, and the public link opens the first one.
  { key: 'reveil', label: 'Démo 1 · Réveil', roomId: 'demo-reveil', guide: 'R-01 se réveille dans l’atelier. L’interrupteur ouvre la réserve ; poussez la caisse sur la plaque : le sas s’ouvre. La réserve est sombre : la lampe (F ou clic droit) montre le code peint au sol, à taper au terminal du sas pour sortir. La porte ouest de l’atelier ne mène nulle part : elle reste fermée.',
    load: () => import('./demos/reveil').then(module => module.reveilRoom()) },
  { key: 'bureaux', label: 'Démo 2 · Bureaux', roomId: 'demo-bureaux', guide: 'Un étage de bureaux à taille humaine pour un robot de 38 cm, sur batterie limitée. L’interrupteur de la salle de réunion est hors de portée du sol : montez par la planche sur le bureau 1. La clé de la réserve est sous un bureau, le code de sortie sur un post-it tombé sous la table de réunion.',
    load: () => import('./demos/bureaux').then(module => module.bureauxRoom()) },
  { key: 'laboratoire', label: 'Démo 3 · Laboratoire', roomId: 'demo-optique', guide: 'Un cran de manivelle tourne le miroir : le faisceau atteint le détecteur et le local technique s’ouvre. Photographiez la plaque cyan (vue du robot, E), puis projetez la photo (P) sur le lecteur du local : la sortie se déverrouille.',
    load: () => import('./demos/optique').then(module => module.optiqueRoom()) },
  { key: 'hangar', label: 'Démo 4 · Hangar', roomId: 'demo-hangar', guide: 'La lampe et le saut attendent leur disquette, l’appareil photo est désactivé. « Module lampe » est au sol du hall, « Module saut » sur la mezzanine (escalier ou ascenseur). Allumez la console et insérez chaque disquette : le module reste installé. Derrière le passage bas, éclairez le capteur de la réserve sombre (F) pour déverrouiller la sortie, puis sautez (Espace) sur le seuil haut du bureau.',
    load: () => import('./demos/hangar').then(module => module.hangarRoom()) },
  // Presentation rooms: closed rooms that gather the examples of one family (stations).
  { key: 'portes', label: 'Portes et commandes', roomId: 'presentation-doors', guide: 'Cinq cellules fermées : chaque commande ouvre la porte de sa cellule. Choisissez une station dans « Station » pour y placer le robot ; chaque panneau donne la marche à suivre.',
    stations: [{ key: 'switch', label: 'Interrupteur et porte', guide: 'Actionnez l’interrupteur, puis traversez la porte. Le voyant suit le même signal.' }, { key: 'timed', label: 'Double commande temporisée', guide: 'Activez l’armement puis le bouton temporisé. La porte doit s’ouvrir pendant quatre secondes de simulation.' }, { key: 'plate', label: 'Plaque et compteur', guide: 'Appuyez trois fois sur le compteur, puis marchez sur la plaque et traversez la porte.' }, { key: 'terminal', label: 'Terminal et indice', guide: 'Approchez le terminal, puis ouvrez-le avec E. Utilisez l’indice et vérifiez que la réponse ouvre la porte.' }, { key: 'slider', label: 'Coulisse et sélecteur', guide: 'Tournez la manivelle deux fois pour lever la coulisse. Actionnez la commande de retour pour sélectionner l’angle zéro.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('doors', station)) },
  { key: 'logique', label: 'Mémoire, séquences et capteurs', roomId: 'presentation-logic', guide: 'Mémoires, séquences, minuterie, capteur d’alignement et transmission : chaque montage ouvre la porte de sa cellule. Les panneaux donnent la marche à suivre.',
    stations: [{ key: 'memory', label: 'Mémoire et réinitialisation', guide: 'Donnez une impulsion de mémorisation et attendez qu’elle se termine. La porte reste ouverte jusqu’à l’impulsion de réinitialisation.' }, { key: 'sequence', label: 'Séquence de commandes', guide: 'Activez les commandes A, C puis B. La porte reste ouverte une fois la suite reconnue.' }, { key: 'relay', label: 'Minuterie et bascule', guide: 'Activez la minuterie et attendez deux secondes. Coupez la commande : la porte reste ouverte. Réinitialisez la bascule pour la refermer.' }, { key: 'facing', label: 'Alignement du robot', guide: 'Avancez droit vers la balise orange, puis arrêtez-vous face à elle. Après une seconde d’alignement, la porte reste ouverte.' }, { key: 'transmission', label: 'Levier et transmission', guide: 'Actionnez le levier avec E. Le cran central aligne la transmission et ouvre la porte. Passez au cran suivant puis revenez vers le cran central.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('logic', station)) },
  { key: 'objets', label: 'Objets, modules et console', roomId: 'presentation-objects', guide: 'Modules à transporter, socles, bloc à pousser et console AGI-R avec ses disquettes : chaque cellule s’ouvre quand l’objet est à sa place.',
    stations: [{ key: 'socket', label: 'Module et socle', guide: 'Ramassez le module, déposez-le dans le socle et vérifiez que la porte s’ouvre. Retirez-le pour refermer la porte.' }, { key: 'inventory', label: 'Deux modules et deux socles', guide: 'Ramassez les deux modules avant de les poser sur les socles de même couleur. La porte exige les deux modules.' }, { key: 'weight', label: 'Bloc et plaque de poids', guide: 'Poussez le bloc en roulant contre lui (ou avec E, 5 cm par appui). Une fois le bloc sur la plaque, contournez-le et franchissez la porte.' }, { key: 'console', label: 'Console AGI-R et disquettes', guide: 'Ramassez une disquette (E), puis ouvrez le panneau de la console (E) : « Allumer » (logo, puis son visage), puis « Insérer » la disquette de votre choix. « Accès porte » ouvre la niche ; « Archive 7 » est corrompue. « Éjecter » la rend ; « Éteindre » garde la disquette dans le lecteur.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('objects', station)) },
  { key: 'optique', label: 'Rayons, miroirs et filtres', roomId: 'presentation-optics', guide: 'Sept baies séparées par des murs pleine hauteur : réflexion, transmission d’angle, somme de manivelles, obturateur, miroir vers le plafond, pince et filtre rouge.',
    stations: [{ key: 'optics', label: 'Réflexion et détecteur', guide: 'Tournez la manivelle d’un cran. Le rayon réfléchi doit atteindre le détecteur. Tournez encore pour couper le signal.' }, { key: 'angle', label: 'Manivelle et miroir', guide: 'Tournez la manivelle. Vérifiez que le miroir tourne de 60° par cran et que la manivelle revient au cran 1 après un tour.' }, { key: 'alignment', label: 'Somme de deux manivelles', guide: 'Tournez chaque manivelle d’un cran. La somme de leurs crans doit valoir 4 et allumer le voyant.' }, { key: 'shutter', label: 'Projecteur et obturateur', guide: 'Allumez le projecteur, puis levez l’obturateur d’un cran. Le rayon doit atteindre le détecteur.' }, { key: 'vertical-light', label: 'Miroir vers le plafond', guide: 'Inclinez le miroir d’un cran. Le faisceau doit monter vers le détecteur. Un cran de plus détourne le rayon.' }, { key: 'grip', label: 'Pince et miroir mobile', guide: 'Sans bouger, saisissez le miroir avec G, tournez-le trois fois avec T, puis posez-le avec G. Le rayon doit atteindre le détecteur. Essayez ensuite de déplacer l’échantillon orange.' }, { key: 'filter', label: 'Filtre rouge', guide: 'Ramassez le filtre rouge, puis posez-le dans le support. Le rayon rouge doit activer le détecteur. Retirez le filtre pour revenir au faisceau blanc.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('optics', station)) },
  { key: 'photo', label: 'Photo et secrets visuels', roomId: 'presentation-photo', guide: 'Vue robot (A), photo (E), projection (P) : un lecteur à code, un moiré et un secret en deux images, chacun derrière sa porte.',
    stations: [{ key: 'photo-lock', label: 'Indice photographique', guide: 'En vue robot (A), visez la plaque cyan et prenez-la en photo (E). Orientez-vous vers le lecteur orange sur la droite, puis projetez la photo (P).' }, { key: 'moire', label: 'Moiré en deux trames', guide: 'En vue robot (A), photographiez la trame A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux trames se superposent et un chiffre apparaît. Saisissez-le au terminal.' }, { key: 'cipher', label: 'Secret visuel en deux images', guide: 'En vue robot (A), photographiez l’image A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux images se superposent et un chiffre apparaît. Saisissez-le au terminal.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photo', station)) },
  { key: 'photo-optique', label: 'Photo : supports et projections', roomId: 'presentation-photo-optics', guide: 'Optique photographique (docs/27) : disquettes photo (une photo par disquette, protection, annulation), photo d’une projection, projecteur fixe à disquette. Chaque panneau donne la marche à suivre.',
    stations: [{ key: 'photo-floppy', label: 'Disquettes photo', guide: 'Ramassez la disquette ARCHIVE (protégée) : sa photo, projetée [P] sur le lecteur orange, ouvre la porte ; « Garder » y est refusé. Ramassez VIERGE, choisissez-la (« Disquette ▸ »), prenez une photo [E en vue robot] et « Garder » : une seule photo par disquette, « ↶ Disquette » rend la précédente.' }, { key: 'photo-recursive', label: 'Photo d’une projection', guide: 'Photographiez l’image A, projetez-la sur l’écran B : le chiffre apparaît. Photographiez la projection (la photo garde l’image A), puis projetez cette photo sur l’écran C : elle s’y cale. « Expo fixe » garde les niveaux d’une photo à l’autre.' }, { key: 'photo-projector', label: 'Projecteur à disquette', guide: 'Ramassez la disquette ARCHIVE [E], approchez du projecteur jaune et insérez-la [E] : il projette sa photo sur le lecteur, la porte s’ouvre et le voyant s’allume. [E] à nouveau rend la disquette. La disquette VIERGE ne projette rien. Le projecteur du robot ne sert pas ici.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photoOptics', station)) },
  { key: 'photo-miroirs', label: 'Photo : miroirs', roomId: 'presentation-photo-mirrors', guide: 'La photo projetée passe par des miroirs plans (docs/27, lot O2) : image retournée, limitée au contour du miroir, rien n’est éclairé derrière. Chaque panneau donne la marche à suivre.',
    stations: [{ key: 'photo-mirror', label: 'Photo et miroir', guide: 'Photographiez la plaque cyan à l’est. Le lecteur est derrière la cloison : réglez le levier du miroir (cran du milieu), regardez le miroir au nord et projetez [P]. La photo réfléchie, retournée et limitée au contour du miroir, atteint le lecteur.' }, { key: 'photo-double-mirror', label: 'Deux miroirs', guide: 'Prenez une photo, réglez le levier du miroir B (cran du milieu), regardez le miroir A au nord et projetez [P]. Après deux réflexions, l’image est de nouveau à l’endroit ; le capteur jaune la voit et ouvre la porte.' }, { key: 'optical-combination', label: 'Combinaison optique', guide: 'Prenez une photo, tournez le miroir avec son levier (second cran) et projetez au nord : la photo part à l’est à travers le filtre rouge. Le capteur n’accepte que la lumière rouge du projecteur : il ouvre la porte.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photoMirrors', station)) },
  { key: 'photo-masques', label: 'Photo : filtres, diaphragme et matrice', roomId: 'presentation-photo-masks', guide: 'Ce que traverse la photo projetée (lot O4) : un filtre sur une partie de l’image, un diaphragme, une matrice photosensible qui lit le motif de lumière (géométrie et contenu d’auteur, jamais les pixels).',
    stations: [{ key: 'photo-filter', label: 'Filtre sur une partie de la photo', guide: 'Prenez une photo, regardez le mur au nord et projetez [P]. Le filtre rouge couvre la moitié gauche de l’image : le capteur de gauche veut du rouge, celui de droite du blanc. Les deux s’allument et la porte s’ouvre.' }, { key: 'photo-mask', label: 'Diaphragme', guide: 'Prenez une photo et projetez-la au nord : l’image ouverte éclaire les deux capteurs. Fermez le diaphragme avec le levier : seul le capteur central reste éclairé, la porte s’ouvre.' }, { key: 'photo-matrix', label: 'Matrice photosensible', guide: 'La matrice 3 × 3 attend la cellule centrale éclairée et les autres sombres. Projetez une photo au nord et fermez le diaphragme avec le levier : seule une tache de lumière atteint le centre.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photoMasks', station)) },
  { key: 'lentilles', label: 'Optique : lentilles', roomId: 'presentation-lenses', guide: 'Lentilles minces (docs/27, lot O3) : un laser concentré au foyer, un rayon décentré dévié, une photo étirée sur un seul axe. Les calculs sont analytiques, les détecteurs ont un seuil de concentration.',
    stations: [{ key: 'lens-convergent', label: 'Lentille convergente', guide: 'Allumez le laser (interrupteur jaune). Le détecteur demande un faisceau 8 fois plus concentré : tournez la lentille face au faisceau avec son levier, son foyer tombe sur le détecteur.' }, { key: 'lens-divergent', label: 'Lentille divergente', guide: 'Allumez le laser : il passe 8 cm à côté de l’axe de la lentille. Tournez la lentille face au faisceau : une lentille divergente écarte le rayon de son axe, vers le détecteur latéral.' }, { key: 'lens-cylinder', label: 'Lentille cylindrique', guide: 'Prenez une photo, tournez la lentille cylindrique face au mur, projetez [P] : l’image s’étire en largeur seulement et allume les capteurs gauche et droit, pas celui du haut. Élargir toute l’image (Page↑) allumerait le haut.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('lenses', station)) },
  { key: 'miroirs-courbes', label: 'Optique : miroirs courbes et combinaisons', roomId: 'presentation-curved', guide: 'Miroirs sphériques (foyer à R/2) et paire de lentilles (lot O3). Chaque panneau donne la marche à suivre.',
    stations: [{ key: 'mirror-concave', label: 'Miroir concave', guide: 'Allumez le laser, puis réglez le levier du miroir : au cran du milieu, le miroir concave renvoie le faisceau concentré sur le détecteur, à la moitié de son rayon de courbure.' }, { key: 'mirror-convex', label: 'Miroir convexe', guide: 'Allumez le laser : il touche le miroir à 10 cm de son centre. Réglez le levier : le miroir bombé renvoie le rayon plus loin sur le côté qu’un miroir plan, jusqu’au détecteur.' }, { key: 'lens-combination', label: 'Deux lentilles', guide: 'Allumez le laser : après la première lentille, le faisceau s’élargit au-delà du foyer. Amenez la seconde lentille avec son levier : le faisceau redevient parallèle et le détecteur lointain s’allume.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('curved', station)) },
  { key: 'separateur-prisme', label: 'Optique : séparateur, prisme et banc', roomId: 'presentation-branches', guide: 'Branches d’un faisceau (lot O5), bornées à 8 par source dans tous les profils : séparateur semi-réfléchissant, prisme qui dévie et disperse les couleurs d’un laser.',
    stations: [{ key: 'beam-splitter', label: 'Séparateur de faisceau', guide: 'Allumez le laser. Tournez le séparateur à 45° avec son levier : la moitié du faisceau continue tout droit vers A, l’autre moitié part à l’est vers B. Les deux ensemble ouvrent la porte.' }, { key: 'optical-prism', label: 'Prisme', guide: 'Allumez le laser, puis redressez le prisme avec son levier : il dévie le faisceau et sépare ses couleurs (le rouge moins, le bleu plus). Les détecteurs rouge et bleu s’allument ensemble.' }, { key: 'optical-bench', label: 'Banc optique', guide: 'Allumez le laser. Le miroir à cardan se règle sur deux axes : levier « tourner » au cran du milieu, levier « incliner » au second cran ; le faisceau monte vers l’étagère. Avancez le chariot de la lentille avec la manivelle : à partir du troisième cran, le foyer tombe sur le détecteur.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('branches', station)) },
  { key: 'lumieres', label: 'Lumières et marquages', roomId: 'presentation-lights', guide: 'Pièce sombre : plafonniers, projecteur et ombre-indice, capteur de lumière, marquages révélés par une lampe ou par la lampe du robot (F).',
    stations: [{ key: 'lighting', label: 'Lampes, ombres et capteurs', guide: 'Pièce fermée sans soleil. Allumez le plafonnier (interrupteur jaune) et le projecteur (orange). Tournez la manivelle jusqu’à ce que l’ombre de la flèche apparaisse de face sur le mur : le voyant vert s’allume. Éclairez le capteur du coin sombre avec la lampe du robot (F).' }, { key: 'materials', label: 'Matériaux et marquages', guide: 'Chaque mur, le sol et le plafond portent un matériau généré à taille réelle ; la face intérieure du mur nord diffère de sa face extérieure. La caisse est tournée d’un quart de tour : sa boîte de collision suit. Allumez le plafonnier (interrupteur jaune) : une flèche apparaît au sol. Approchez le mur nord lampe allumée (F) pour révéler l’œil ; la consigne peinte à l’ouest renvoie au code du plafond, à saisir au terminal (E).' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('lights', station)) },
  { key: 'plateformes', label: 'Plateformes, ascenseurs et mezzanine', roomId: 'presentation-vertical', guide: 'Rampes, plateforme, passage bas, et trois ascenseurs (appel, cyclique, automatique) vers une mezzanine.',
    stations: [{ key: 'terrain', label: 'Rampes, plateformes et passage bas', guide: 'Montez la rampe jusqu’à la plateforme et actionnez l’interrupteur. Redescendez par le bord, baissez la tête (é) pour passer sous le linteau jaune, rapportez le module sur le socle.' }, { key: 'elevators', label: 'Ascenseurs et mezzanine', guide: 'Trois ascenseurs mènent à la mezzanine : appelez le premier avec le bouton orange puis montez dessus, attendez le passage du cyclique, ou roulez sur l’automatique. Actionnez l’interrupteur de la mezzanine.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('vertical', station)) },
  { key: 'hauteurs', label: 'Hauteurs et passerelles', roomId: 'heights', guide: 'Salle de 4 m sous plafond sur trois niveaux. Montez l’escalier (marches de 6 cm) jusqu’à la mezzanine, actionnez l’interrupteur : la lampe sous la mezzanine s’allume. Récupérez le module dans l’ombre (lampe F), puis montez au sommet par l’ascenseur cyclique ou par l’escalier et la passerelle, et posez-le sur le socle. Poussez la caisse sur l’ascenseur cyclique : elle monte avec lui jusqu’à la plaque du sommet.',
    load: () => import('./heights-room').then(module => module.heightsRoom()) },
  { key: 'lampe', label: 'Une seule lampe : ombres', roomId: 'single-lamp', guide: 'Salle noire, sans soleil. Actionnez l’interrupteur jaune près de l’entrée (E) : la lampe suspendue au centre s’allume et les caisses, le pilier, l’armoire et la table projettent leurs ombres tout autour. Le marquage au sol n’apparaît que sous la lampe. Allumez la lampe du robot (F) : elle porte aussi des ombres quand le profil lui en laisse.',
    load: () => import('./single-lamp-room').then(module => module.singleLampRoom()) },
  { key: 'config-mesh', label: 'Config Mesh : collisions par sous-système', roomId: 'mesh-config-lab', guide: 'Un objet par type de mesh (ADR 0079). Passez sous la table (collision suivant son maillage précis), poussez la caisse dynamique, entrez dans la zone jaune : le voyant s’allume. Le rideau violet se traverse, la vitre arrête le robot mais laisse passer la lumière, le mur rouge est invisible en jeu et bloque quand même. En édition, l’arborescence montre le type de chaque objet et « Config Mesh » → « Voir les collisions » montre les boîtes testées.',
    load: () => import('./mesh-config-lab').then(module => module.meshConfigRoom()) },
  { key: 'archives', label: 'Archives fictives : anciens codes', roomId: 'archives-lab', guide: 'Ghost Protocol : le terminal du relais connaît le vrai code (indice dans la salle) et, ce niveau l’activant, des codes d’une ancienne installation. Essayez « R01-B2-ALPHA » : le terminal répond sans rien allumer. Le vrai code allume le voyant.',
    load: () => import('./archives-lab').then(module => module.archivesRoom()) },
  { key: 'humeurs', label: 'Humeurs de R-01', roomId: 'mood-lab', guide: 'Petites animations du robot (docs/36). Ne touchez à rien pendant 10 s : au bord de la caisse, le robot a le vertige ; ailleurs il regarde autour, soupire, puis s’endort. Descendez de la caisse : la chute l’étourdit. Au terminal, une mauvaise réponse lui fait baisser la tête, « oui » le fait hocher et la sortie déverrouillée le fait danser. L’interrupteur ouvre la porte 5 s plus tard : attendez sans bouger pour qu’il sursaute. « Animations réduites » (Réglages) ne garde que réussite et échec.',
    load: () => import('./mood-lab').then(module => module.moodRoom()) },
  { key: 'browser-logs', label: 'Archives fictives : journaux du navigateur', roomId: 'browser-lab', guide: 'Réglages niveau (docs/33) : écran de chargement propre au niveau et Browser Protocol. Ouvrez la console du navigateur (F12) : un journal fictif s’y écrit à l’entrée, un autre quand le relais s’ouvre, et un cookie « agi-r-maintenance » garde un ancien code. Rien de tout cela n’est nécessaire : le vrai code est la couleur du voyant.',
    load: () => import('./archives-lab').then(module => module.browserLogsRoom()) },
  { key: 'crans', label: 'Crans et codes', roomId: 'number-controls-lab', guide: 'Commandes qui envoient un nombre (docs/35). À gauche, mettez le sélecteur sur « Rapide » : le voyant s’allume. Au milieu, le bouton à crans et le levier s’additionnent : une somme de 5 ouvre la porte. À droite, tapez au clavier le code de la plaque, puis validez : le coffre s’ouvre.',
    load: () => import('./number-controls-lab').then(module => module.numberControlsRoom()) },
  { key: 'automates', label: 'Temps, mémoire et nombres', roomId: 'automation-blocks-lab', guide: 'Blocs d’automatisme (docs/43). À l’ouest, montez sur la plaque : la porte s’ouvre 4 s, même si vous restez. Ensuite, chaque passage sur la plaque allume puis éteint le voyant. Au milieu, trois appuis sur le bouton rouge allument le voyant ; le gris remet à zéro. À l’est, l’interrupteur vaut 1 ou 3, le bouton 1 à 3 crans : un produit de 6 ou plus allume le voyant. Au mur : une balise clignote, un voyant s’allume au début du niveau, un autre quand tout est fait. Ouvrez « Automatiser » pour voir le câblage.',
    load: () => import('./automation-blocks-lab').then(module => module.automationBlocksRoom()) },
  { key: 'combinaisons', label: 'Combiner et comparer', roomId: 'combination-lab', guide: 'Portes à plus de deux entrées et comparaison de deux nombres (docs/43, AT-12). À l’ouest, trois interrupteurs : un seul allume le voyant jaune, deux sur trois le voyant vert, les trois ouvrent la porte. À l’est, le bouton à crans contre un seuil de 2 — ou de 3 quand l’interrupteur jaune est levé : le voyant s’allume quand le bouton vaut au moins autant que le seuil. Ouvrez « Automatiser » pour voir le câblage.',
    load: () => import('./combination-lab').then(module => module.combinationsRoom()) },
  { key: 'suites', label: 'Suites d’actions', roomId: 'stack-lab', guide: 'Plusieurs actions à la suite, avec des attentes (docs/44, A13). À l’ouest, levez l’interrupteur rouge : le voyant s’allume, la porte s’ouvre une seconde plus tard, se referme après trois secondes, puis le voyant s’éteint. Au centre, l’interrupteur jaune fait clignoter la balise trois fois ; chaque tour compte, et le voyant vert s’allume au troisième. À l’est, un interrupteur, un voyant et une porte ne sont reliés à rien : ouvrez « Automatiser », écrivez « Quand… alors une suite d’actions… ».',
    load: () => import('./stack-lab').then(module => module.stackLabRoom()) },
  { key: 'reactions', label: 'Réactions', roomId: 'reactions-lab', guide: 'Réactions « Quand… faire… » (docs/45). À l’ouest, actionnez l’interrupteur rouge : le voyant s’allume, la porte s’ouvre une seconde plus tard, se referme après trois secondes, puis le voyant s’éteint. Au centre, trois appuis sur l’interrupteur jaune allument le voyant vert. Montez sur la plaque : l’alarme, une seule fois, fait clignoter la balise. À l’est, rien n’est encore commandé : ouvrez « Automatiser », « + Réaction ».',
    load: () => import('./reactions-lab').then(module => module.reactionsLabRoom()) },
  { key: 'terminals', label: 'Terminaux programmables', roomId: 'terminals-lab', guide: 'Terminaux (docs/47). Au nord-ouest, la console de maintenance : E, le robot s’en approche et l’écran se partage. Tapez help, puis parler, status, indice… Le mot de passe est sur l’affiche ouest ; « open » envoie une demande qu’Automatiser vérifie avant d’ouvrir la porte et de confirmer. À l’est, le terminal des archives transmet son rapport à la console. La disquette bleue active « diag ».',
    load: () => import('./terminals-lab').then(module => module.terminalsLabRoom()) },
  { key: 'mouvements', label: 'Mouvements des réactions', roomId: 'motions-lab', guide: 'Mouvements, caméra et R-01 dans les réactions (docs/46). À l’ouest, levez le levier rouge : la grille monte en deux secondes pendant que le voyant clignote et que le verrou claque, puis la caméra montre la grille et une note s’affiche. Au début, la caméra montre R-01 sous un titre. À l’est, l’interrupteur bleu fait saluer la caisse (mouvement enregistré « Salut »). Ouvrez « Automatiser », fiche « Ouvrir la grille », vue « Chronologie » : sélectionnez la caisse libre, « ◆ Clé », déplacez-la, posez une clé plus loin.',
    load: () => import('./motions-lab').then(module => module.motionsLabRoom()) },
  { key: 'poussee', label: 'Poussée au contact', roomId: 'push-lab', guide: 'R-01 pousse une caisse en roulant contre elle (plus lentement), ou d’un pas avec E (ADR 0086). Au milieu, roulez la caisse jusqu’à la grande plaque : son voyant s’allume. À l’est, la caisse au pas de 2 cm se place sur la plaque étroite (14 cm) : approchez en roulant, finissez avec E. À l’ouest, la caisse emporte la boîte posée dessus jusqu’à la butée, qui les arrête.',
    load: () => import('./push-lab').then(module => module.pushLabRoom()) },
  { key: 'physique', label: 'Physique du déplacement', roomId: 'physics-lab', guide: 'Vingt stations pour le déplacement de R-01 (ADR 0132). Au centre, béton nu : accélérez, freinez, tournez (repères tous les mètres). À l’ouest, quatre sols : métal huileux (R-01 dérape, un bloc glisse loin), caoutchouc (il s’arrête net), glace, gravier et ses bosses. Au nord, le pont métallique (30 cm) par la rampe sèche ou la rampe verglacée, sa passerelle étroite, ses bords et ses coins : arrêtez-vous à moitié dans le vide, R-01 tient, puis bascule s’il avance trop. L’escalier ou l’ascenseur mènent à la mezzanine (60 cm) : sautez sur le tapis ou sur le béton. À l’est, le convoyeur emporte son colis ; un bloc descend seul la rampe verglacée, l’autre reste sur la rampe sèche. Au sud, trois masses (8, 30, 55 kg : changez de mode avec M), deux piles, des plots serrés et un champ de blocs endormis. « Analyser et optimiser », onglet Mesures : « Afficher le diagnostic physique ».',
    load: () => import('./physics-lab').then(module => module.physicsLabRoom()) },
  { key: 'plan-interieur', label: 'Plan : murs intérieurs, piliers, portes', roomId: 'interior-plan-lab', guide: 'Ce que le plan d’étage construit dans une pièce sans la diviser (ADR 0083). Un mur en L tracé dans le hall cache l’interrupteur : faites-en le tour. Un mur droit traverse le hall : on en fait le tour. Au sud, les six formes de pilier : carré, rond, avec base, octogonal, métal en H, industriel. Vers l’atelier, une porte vitrée coulissante s’ouvre à l’approche ; ses lampes sont posées une à une (doubles tubes, suspension, hublot). Sur les murs extérieurs, rien derrière : une porte murée, une chatière et une grille d’aération, fermées. Dans « Construire », « Plan » : outil Murs, un clic dans une pièce puis un clic par angle, Entrée valide le mur intérieur ; outil Portes, le type et l’aspect en images ; outil Lampes, le modèle en images (portes et lampes aussi dans l’inspecteur).',
    load: () => import('./interior-plan-lab').then(module => module.interiorPlanLabRoom()) },
  { key: 'conduit', label: 'Plan : conduit de ventilation', roomId: 'duct-plan-lab', guide: 'Un conduit de ventilation tracé dans le plan (PL-10) relie le hall au local technique, qui n’a pas d’autre entrée. L’interrupteur à droite ouvre la trappe du conduit. Le conduit est trop bas pour R-01 debout : M le replie (tank compact). Dedans, la vue passe par ses yeux et on ne peut pas la quitter ni se redresser. Dans le local, la vue d’avant revient ; R-01 reste replié jusqu’à ce que vous le redressiez (M). Allumez le voyant. Dans « Construire », « Plan » : outil Conduits (D), un clic dans une pièce puis un clic par angle, Entrée valide ; le passage bas dans le mur est posé tout seul.',
    load: () => import('./duct-plan-lab').then(module => module.ductPlanLabRoom()) },
  { key: 'conduits-jumeaux', label: 'Plan : conduits jumeaux', roomId: 'portal-plan-lab', guide: 'Une téléportation cachée (PL-11). Le coffre n’a pas de porte ; dans le hall et dans le coffre, deux conduits de même forme. Repliez R-01 (M) et entrez dans le conduit du hall : au milieu du côté entre ses deux coudes, il passe sans le voir dans celui du coffre. Allumez le voyant, puis revenez par le même chemin (la téléportation marche dans les deux sens). Dans « Construire », « Plan » : outil Téléportation (T), glissez d’un conduit à l’autre ; le plan choisit l’endroit et le montre par une flèche violette. Choisissez la flèche : son arrivée, « Dans les deux sens », Suppr.',
    load: () => import('./portal-plan-lab').then(module => module.portalPlanLabRoom()) },
  { key: 'conduits-sureleves', label: 'Plan : conduits surélevés', roomId: 'raised-duct-lab', guide: 'Des conduits posés en hauteur (PL-10b-2). La réserve n’a pas de porte ; deux conduits y mènent depuis l’atelier. Celui du bas est à 50 cm, avec des marches à chaque bouche : repliez R-01 (M), montez, traversez. Celui du haut est à 25 cm, avec une rampe, et assez haut (45 cm) pour R-01 debout. Allumez le voyant de la réserve. Dans « Construire », « Plan » : outil Conduits (D), « Posé à » ; ou choisissez un conduit dans la vue et réglez « Posé à » dans l’inspecteur.',
    load: () => import('./raised-duct-lab').then(module => module.raisedDuctLabRoom()) },
  { key: 'sols-sureleves', label: 'Plan : sols surélevés', roomId: 'raised-floor-lab', guide: 'Des pièces au sol surélevé (PL-10b-3). Depuis le hall, une rampe monte à l’estrade (30 cm) ; des marches montent à la salle de contrôle (75 cm), derrière sa porte. Allumez le voyant du hall depuis le contrôle. Dans « Construire », « Plan » : choisissez une pièce, puis « Sol à … » dans sa barre ; ou choisissez un sol dans la vue et réglez « Sol » dans l’inspecteur. Le seuil, la rampe ou les marches suivent, et ce qui est posé au sol monte avec lui. Un conduit part du hall, passe sous le sol du contrôle et sort par une trappe de sol : actionnez l’interrupteur « Trappe du conduit », repliez R-01 (M) et entrez (PL-10b-3b).',
    load: () => import('./raised-floor-lab').then(module => module.raisedFloorLabRoom()) },
  { key: 'lignes-au-sol', label: 'Lignes au sol', roomId: 'floor-lines-lab', guide: 'Lignes peintes au sol (docs/54). Suivez la ligne jaune jusqu’à l’interrupteur du quai : le voyant s’allume. Les six couleurs, les styles plein, tirets, double et hachuré, des flèches. La ligne jaune passe sur une trappe que la plaque du départ ouvre : son morceau s’ouvre avec elle. Elle monte la rampe, traverse le palier, descend l’escalier puis passe la porte du quai. La blanche passe sous la chaise : les petits meubles ne sont pas contournés. Dans « Construire », l’outil « Ligne au sol » (T) trace des lignes qui contournent les gros meubles.',
    load: () => import('./floor-lines-lab').then(module => module.floorLinesLabRoom()) },
  { key: 'cables-et-tuyaux', label: 'Câbles et tuyaux', roomId: 'tubes-lab', guide: 'Câbles et tuyaux (docs/55) : la salle chargée de l’étude, 17 câbles et 7 tuyaux en un seul appel de dessin. Les câbles des baies montent au plafond et redescendent au panneau de brassage ; trois pendent d’un mur à l’autre ; quatre courent au sol ; une canalisation longe le haut du mur nord, une gaine en descend. Les tuyaux longent les murs avec leurs colliers, un traverse la salle en l’air avec trois coudes, un gros suit le plafond. Le tuyau jaune posé au sol à l’ouest est solide : le robot bute dessus. Contre une surface, seule la moitié visible d’un tube est dessinée. Suivez le câble rouge jusqu’à l’interrupteur sous le panneau : le voyant s’allume, et le câble aussi (câble de signal).',
    load: () => import('./tubes-lab').then(module => module.tubesLabRoom()) },
  { key: 'modes', label: 'Modes du robot', roomId: 'robot-modes-lab', guide: 'Sélecteur de mode en haut à gauche (survol : nom, touche ; clic ou M : mode suivant). Tank debout au départ. La poutre basse arrête le tank debout et l’humanoïde : passez dessous en tank compact jusqu’à la plaque. Sous la poutre, impossible de se redresser. En tank compact, la vue robot (A) ne fait que monter et descendre. À l’est, le repère rouge sur la table ne se voit qu’en humanoïde (yeux à 76 cm).',
    load: () => import('./robot-modes-lab').then(module => module.robotModesLabRoom()) },
  { key: 'capacites', label: 'Capacités du robot', roomId: 'capabilities-lab', guide: 'Barre des capacités en haut à gauche, limitée à ce que le niveau propose (survol : nom, état, touche). Au départ : pince, lampe en panne (rouge), appareil photo à installer (cadenas) ; zoom inconnu et saut interdit (absents). À l’ouest, l’interrupteur rouge répare la lampe (F l’allume : orange). Devant le robot, le terminal (« zoom ») fait connaître le zoom et installe l’appareil photo. À l’est, la plaque coupe la pince (gris) ; la quitter la rétablit.',
    load: () => import('./capabilities-lab').then(module => module.capabilitiesLabRoom()) },
  { key: 'focus', label: 'Interactions focalisées', roomId: 'focus-lab', guide: 'E ouvre le panneau de la commande visée : cadran de la manivelle, crans du levier (flèches, glisser ou clic), terminal, console AGI-R avec le choix de la disquette, plaque et consigne à lire. Tab passe à la cible suivante, Échap ou E referme le panneau. Mettez la manivelle à 135° et le levier en haut pour allumer les voyants.',
    load: () => import('./focus-lab').then(module => module.focusRoom()) },
  // Asset galleries (ADR 0080): the former galleries are the wings of two floor plans, each one a
  // station (its former key) that places the robot in its wing with its objectives.
  { key: 'galerie-kit', label: 'Galerie du kit : décor et objets d’énigme', roomId: 'kit-gallery', guide: 'Deux ailes reliées par un passage : chaque asset du kit, puis les objets d’énigme de base. Choisissez une aile dans « Station ».',
    stations: stationsOf(OBJECT_GALLERY),
    load: station => import('./asset-galleries').then(module => module.galleryRoom(module.OBJECT_GALLERY, station)) },
  { key: 'galerie-voix', label: 'Galerie du kit : surveillance et voix', roomId: 'surveillance-gallery', guide: 'Deux ailes reliées par un passage : caméras de surveillance et imprimante, puis haut-parleurs et interphone. Choisissez une aile dans « Station ».',
    stations: stationsOf(VOICE_GALLERY),
    load: station => import('./asset-galleries').then(module => module.galleryRoom(module.VOICE_GALLERY, station)) },
  { key: 'galerie-portes', label: 'Galerie des portes', roomId: 'door-gallery-lab', guide: 'Lot 23 : douze portes animées, battantes ou coulissantes, chacune avec sa commande. Rangée nord : bouton bleu d’ouverture (8 s), double porte et porte vitrée à détecteur de présence, interrupteurs de la porte de grange, carte d’accès au sol pour la grille de cellule, code noté au mur pour le coffre rond. Rangée sud : boutons temporisés de la porte étanche, rideau qui monte au plafond, porte coupe-feu ouverte que l’alarme ferme, portillon, chambre froide et chatière.',
    load: () => import('./door-gallery-lab').then(module => module.doorGalleryRoom()) },
  { key: 'bras-robotique', label: 'Cellule robotisée', roomId: 'robot-arm-lab', guide: 'Le bras robotique fourni avec le jeu (modèle importé, articulé) est enfermé derrière sa grille. Le sélecteur devant la cellule choisit sa pose : Repos, Inspection, Bouton, Haut. Sur « Bouton », le bras appuie sur le bouton bleu du mur, hors de portée du robot : il s’allume et la porte du réduit s’ouvre tant que le bras y reste. Entrez, montez sur la plaque ; le bouton intérieur ouvre pour ressortir.',
    load: () => import('./robot-arm-lab').then(module => module.robotArmRoom()) },
  { key: 'galerie-portes-2', label: 'Galerie des portes 2', roomId: 'door-gallery-2-lab', guide: 'Lot 24 : douze portes et autant de façons de les ouvrir. Rangée nord : sas dont les deux portes ne s’ouvrent jamais ensemble, portes d’ascenseur, herse au volant (quatrième cran), barrière levante, pont-levis abaissé au levier, cellule photoélectrique sous sa visière (lampe F). Rangée sud : trappe basculante, fusible à ramasser, clé dans la trappe de sol, trois boutons dans l’ordre noté, caisse à pousser sur la plaque (E), scanner à regarder en face.',
    load: () => import('./door-gallery-2-lab').then(module => module.doorGallery2Room()) },
  // Reference scenes of the animation workshop (docs/39): open them in the Studio, mode « Animer », to read how they are made.
  { key: 'anim-eclairage', label: 'ANIM-01 · Éclairage industriel', roomId: 'anim-01-lighting', guide: 'Le chenillard et le néon défectueux tournent seuls : ce sont des effets décoratifs. Actionnez « Mise sous tension » : les néons s’allument en séquence, puis la lampe de travail, une vraie lumière qui révèle la consigne et allume la cellule. Les tubes du mur ne font que luire : ils n’éclairent rien. « Alarme » lance le gyrophare et l’éclairage de secours ; coupez-la pour les arrêter.',
    load: () => import('./animation-scenes').then(module => module.animationLightingRoom()) },
  { key: 'anim-convoyeur', label: 'ANIM-02 · Convoyeur', roomId: 'anim-02-conveyor', guide: 'Au fond, le tapis décoratif défile sans rien transporter. Au milieu, « Marche » lance le convoyeur fonctionnel : il accélère, emporte la caisse (et le robot s’il monte dessus), puis s’arrête seul quand la caisse tombe sur la plaque. Essayez les trois vitesses, le sens inverse, et baissez la barrière : la caisse reste bloquée contre elle.',
    load: () => import('./animation-scenes').then(module => module.animationConveyorRoom()) },
  { key: 'anim-cellule', label: 'ANIM-03 · Cellule robotique', roomId: 'anim-03-cell', guide: 'Lancez le convoyeur : le bac arrive sur la plaque, le tapis s’arrête et le bras fait son cycle de prise et dépose. « Pause du bras » le fige, la cadence change sa vitesse, « Cycle manuel » le relance. Dans le Studio, mode « Animer » : chaque segment du bras est une piste de rotation autour de son pivot, et les poses se capturent en tournant les pièces.',
    load: () => import('./animation-scenes').then(module => module.animationCellRoom()) },
  { key: 'anim-sequence', label: 'ANIM-04 · Séquence industrielle', roomId: 'anim-04-sequence', guide: '« Départ cycle » allume la ligne, puis la séquence attend « Carter fermé ». Le tapis tourne alors cinq secondes pendant que la balise clignote, la presse descend, la porte s’ouvre. « Arrêt » met tout en pause et le relâcher reprend ; « Remise à zéro » interrompt et remet la ligne au départ.',
    load: () => import('./animation-scenes').then(module => module.animationSequenceRoom()) },
  { key: 'anim-cinematique', label: 'ANIM-05 · Cinématique', roomId: 'anim-05-cinematic', guide: 'L’interrupteur vert lance un survol de la salle par la caméra : il peut être passé [Entrée]. Le bleu lance une cinématique où R-01 tourne la tête, roule jusqu’à la commande de la porte et l’actionne lui-même, suivi puis zoomé par la caméra ; les commandes vous sont rendues à la fin.',
    load: () => import('./animation-scenes').then(module => module.animationCinematicRoom()) },
  { key: 'anim-charge', label: 'ANIM-06 · Banc de charge', roomId: 'anim-06-stress', guide: 'Le bouton à crans choisit le nombre d’animations en même temps : 0, 10, 50, 100, 250 ou 500 (une animation = une propriété d’un objet). Affichez les statistiques pour lire le coût. 500 animations ne sont pas un besoin de jeu : le banc sert à mesurer les limites.',
    load: () => import('./animation-stress').then(module => module.animationStressRoom()) },
  { key: 'anim-enigme', label: 'ANIM-07 · Énigme temporelle', roomId: 'anim-07-puzzle', guide: 'La salle est hors tension. Faites amener la caisse de fusibles par le convoyeur. Lisez la consigne que la lampe de travail révèle, arrêtez le cadran au bon moment, photographiez le plan [E en vue robot], gardez la photo sur la disquette vierge, puis donnez-la au projecteur.',
    load: () => import('./animation-scenes').then(module => module.animationPuzzleRoom()) },
];

/**
 * A scene without stations carries its objectives in its document (docs/engine/19), added when
 * it is loaded, with the table in its own chunk. A room of stations has none: each station keeps
 * its own suite, checked on its standalone setup (tests/sandbox-check.test.ts).
 */
export const labCatalog: readonly LabScene[] = scenes.map(scene => scene.stations ? scene : {
  ...scene,
  load: async () => {
    const [room, { withLabObjectives }] = await Promise.all([scene.load(), import('./sandbox-objectives')]);
    return withLabObjectives(scene.key, room);
  },
});

export function findLabScene(key: string | null | undefined) {
  return labCatalog.find(scene => scene.key === key);
}

/**
 * A scene key or a station key (the former scene keys, kept for links): the room to open and,
 * for a station, where the robot starts.
 */
/**
 * Rooms withdrawn when the player demos took over what they showed (ADR 0080): an old link opens
 * the demo that covers it now.
 */
const RETIRED_SCENES: Readonly<Record<string, string>> = {
  showcase: 'reveil', demo: 'bureaux', battery: 'bureaux', modules: 'hangar', accidente: 'hangar',
};

export function resolveLabScene(key: string | null | undefined): { scene: LabScene; station?: string } | undefined {
  const scene = findLabScene(key && key in RETIRED_SCENES ? RETIRED_SCENES[key] : key);
  if (scene) return { scene };
  const room = labCatalog.find(entry => entry.stations?.some(station => station.key === key));
  return room ? { scene: room, station: key! } : undefined;
}

/** Every entry to try and check: scenes without stations, and each station of the rooms. */
export const labEntries: readonly { readonly key: string; readonly label: string }[] = labCatalog.flatMap(scene =>
  scene.stations ? scene.stations.map(station => ({ key: station.key, label: `${station.label} (${scene.label})` })) : [{ key: scene.key, label: scene.label }]);

/**
 * What « Charger » offers (ADR 0096): a short, sorted choice instead of every scene. Complete
 * demonstration levels on one side, one room per family of mechanisms and controls on the other,
 * 5 to 10 each. Every other scene stays reachable by its link (`?scene=<clé>`): tests, benchmarks
 * and documentation open them directly.
 */
export const LAB_SHOWCASE = {
  levels: { label: 'Niveaux de démonstration', keys: ['reveil', 'bureaux', 'laboratoire', 'hangar', 'hauteurs', 'anim-enigme'] },
  techniques: { label: 'Démos techniques', keys: ['portes', 'logique', 'objets', 'plateformes', 'lumieres', 'optique', 'photo', 'terminals', 'galerie-portes'] },
} as const;

export type ShowcaseGroup = keyof typeof LAB_SHOWCASE;

/** The showcase groups with their scenes, in the order shown. */
export function labShowcase(): { group: ShowcaseGroup; label: string; scenes: LabScene[] }[] {
  return (Object.keys(LAB_SHOWCASE) as ShowcaseGroup[]).map(group => ({
    group,
    label: LAB_SHOWCASE[group].label,
    scenes: LAB_SHOWCASE[group].keys.map(key => findLabScene(key)!),
  }));
}

/** Whether a scene is offered in « Charger » (the others open by their link only). */
export function inShowcase(key: string) {
  return Object.values(LAB_SHOWCASE).some(group => (group.keys as readonly string[]).includes(key));
}

/**
 * Every entry (`labEntries`) sorted for an « Exemple » list: the showcase first (a room of
 * stations gives its stations), then the other scenes, kept for development.
 */
export function groupedLabEntries() {
  const entriesOf = (scene: LabScene) => scene.stations
    ? scene.stations.map(station => ({ key: station.key, label: `${station.label} (${scene.label})` }))
    : [{ key: scene.key, label: scene.label }];
  const others = labCatalog.filter(scene => !inShowcase(scene.key));
  return [
    ...labShowcase().map(group => ({ label: group.label, scenes: group.scenes.flatMap(entriesOf) })),
    { label: 'Autres scènes (développement)', scenes: others.flatMap(entriesOf) },
  ];
}

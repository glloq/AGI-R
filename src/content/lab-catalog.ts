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

export const labCatalog: readonly LabScene[] = [
  // First entry: the public link opens the project showcase.
  { key: 'showcase', label: 'Vitrine AGI-R', roomId: 'showcase', guide: 'Bienvenue ! Le grand panneau en face donne les commandes. Chaque station présente une mécanique, expliquée sur son panneau : poids, clé, coffre à code, photo, levier, rampe, lumière, passage bas, rayon et console AGI-R.',
    load: () => import('./showcase-room').then(module => module.showcaseRoom()) },
  // Presentation rooms: closed rooms that gather the examples of one family (stations).
  { key: 'portes', label: 'Portes et commandes', roomId: 'presentation-doors', guide: 'Cinq cellules fermées : chaque commande ouvre la porte de sa cellule. Choisissez une station dans « Station » pour y placer le robot ; chaque panneau donne la marche à suivre.',
    stations: [{ key: 'switch', label: 'Interrupteur et porte', guide: 'Actionnez l’interrupteur, puis traversez la porte. Le voyant suit le même signal.' }, { key: 'timed', label: 'Double commande temporisée', guide: 'Activez l’armement puis le bouton temporisé. La porte doit s’ouvrir pendant quatre secondes de simulation.' }, { key: 'plate', label: 'Plaque et compteur', guide: 'Appuyez trois fois sur le compteur, puis marchez sur la plaque et traversez la porte.' }, { key: 'terminal', label: 'Terminal et indice', guide: 'Approchez le terminal, puis ouvrez-le avec E. Utilisez l’indice et vérifiez que la réponse ouvre la porte.' }, { key: 'slider', label: 'Coulisse et sélecteur', guide: 'Tournez la manivelle deux fois pour lever la coulisse. Actionnez la commande de retour pour sélectionner l’angle zéro.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('doors', station)) },
  { key: 'logique', label: 'Mémoire, séquences et capteurs', roomId: 'presentation-logic', guide: 'Mémoires, séquences, minuterie, capteur d’alignement et transmission : chaque montage ouvre la porte de sa cellule. Les panneaux donnent la marche à suivre.',
    stations: [{ key: 'memory', label: 'Mémoire et réinitialisation', guide: 'Donnez une impulsion de mémorisation et attendez qu’elle se termine. La porte reste ouverte jusqu’à l’impulsion de réinitialisation.' }, { key: 'sequence', label: 'Séquence de commandes', guide: 'Activez les commandes A, C puis B. La porte reste ouverte une fois la suite reconnue.' }, { key: 'relay', label: 'Minuterie et bascule', guide: 'Activez la minuterie et attendez deux secondes. Coupez la commande : la porte reste ouverte. Réinitialisez la bascule pour la refermer.' }, { key: 'facing', label: 'Alignement du robot', guide: 'Avancez droit vers la balise orange, puis arrêtez-vous face à elle. Après une seconde d’alignement, la porte reste ouverte.' }, { key: 'transmission', label: 'Levier et transmission', guide: 'Actionnez le levier avec E. Le cran central aligne la transmission et ouvre la porte. Passez au cran suivant puis revenez vers le cran central.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('logic', station)) },
  { key: 'objets', label: 'Objets, modules et console', roomId: 'presentation-objects', guide: 'Modules à transporter, socles, bloc à pousser et console AGI-R avec ses disquettes : chaque cellule s’ouvre quand l’objet est à sa place.',
    stations: [{ key: 'socket', label: 'Module et socle', guide: 'Ramassez le module, déposez-le dans le socle et vérifiez que la porte s’ouvre. Retirez-le pour refermer la porte.' }, { key: 'inventory', label: 'Deux modules et deux socles', guide: 'Ramassez les deux modules avant de les poser sur les socles de même couleur. La porte exige les deux modules.' }, { key: 'weight', label: 'Bloc et plaque de poids', guide: 'Poussez le bloc avec E, en vous rapprochant entre les deux poussées. Une fois le bloc sur la plaque, contournez-le et franchissez la porte.' }, { key: 'console', label: 'Console AGI-R et disquettes', guide: 'Ramassez une disquette (E), puis ouvrez le panneau de la console (E) : « Allumer » (logo, puis son visage), puis « Insérer » la disquette de votre choix. « Accès porte » ouvre la niche ; « Archive 7 » est corrompue. « Éjecter » la rend ; « Éteindre » garde la disquette dans le lecteur.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('objects', station)) },
  { key: 'optique', label: 'Rayons, miroirs et filtres', roomId: 'presentation-optics', guide: 'Sept baies séparées par des murs pleine hauteur : réflexion, transmission d’angle, somme de manivelles, obturateur, miroir vers le plafond, pince et filtre rouge.',
    stations: [{ key: 'optics', label: 'Réflexion et détecteur', guide: 'Tournez la manivelle d’un cran. Le rayon réfléchi doit atteindre le détecteur. Tournez encore pour couper le signal.' }, { key: 'angle', label: 'Manivelle et miroir', guide: 'Tournez la manivelle. Vérifiez que le miroir tourne deux fois plus et que la manivelle revient à zéro après un tour.' }, { key: 'alignment', label: 'Somme de deux manivelles', guide: 'Tournez chaque manivelle d’un cran. Leur somme doit atteindre 1,57 rad et allumer le voyant.' }, { key: 'shutter', label: 'Projecteur et obturateur', guide: 'Allumez le projecteur, puis levez l’obturateur d’un cran. Le rayon doit atteindre le détecteur.' }, { key: 'vertical-light', label: 'Miroir vers le plafond', guide: 'Inclinez le miroir d’un cran. Le faisceau doit monter vers le détecteur. Un cran de plus détourne le rayon.' }, { key: 'grip', label: 'Pince et miroir mobile', guide: 'Sans bouger, saisissez le miroir avec G, tournez-le trois fois avec T, puis posez-le avec G. Le rayon doit atteindre le détecteur. Essayez ensuite de déplacer l’échantillon orange.' }, { key: 'filter', label: 'Filtre rouge', guide: 'Ramassez le filtre rouge, puis posez-le dans le support. Le rayon rouge doit activer le détecteur. Retirez le filtre pour revenir au faisceau blanc.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('optics', station)) },
  { key: 'photo', label: 'Photo et secrets visuels', roomId: 'presentation-photo', guide: 'Vue robot (A), photo (E), projection (P) : un lecteur à code, un moiré et un secret en deux images, chacun derrière sa porte.',
    stations: [{ key: 'photo-lock', label: 'Indice photographique', guide: 'En vue robot (A), visez la plaque cyan et prenez-la en photo (E). Orientez-vous vers le lecteur orange sur la droite, puis projetez la photo (P).' }, { key: 'moire', label: 'Moiré en deux trames', guide: 'En vue robot (A), photographiez la trame A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux trames se superposent et un chiffre apparaît. Saisissez-le au terminal.' }, { key: 'cipher', label: 'Secret visuel en deux images', guide: 'En vue robot (A), photographiez l’image A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux images se superposent et un chiffre apparaît. Saisissez-le au terminal.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photo', station)) },
  { key: 'photo-optique', label: 'Photo : supports et projections', roomId: 'presentation-photo-optics', guide: 'Optique photographique (docs/27) : disquettes photo (une photo par disquette, protection, annulation), photo d’une projection. Chaque panneau donne la marche à suivre.',
    stations: [{ key: 'photo-floppy', label: 'Disquettes photo', guide: 'Ramassez la disquette ARCHIVE (protégée) : sa photo, projetée [P] sur le lecteur orange, ouvre la porte ; « Garder » y est refusé. Ramassez VIERGE, choisissez-la (« Disquette ▸ »), prenez une photo [E en vue robot] et « Garder » : une seule photo par disquette, « ↶ Disquette » rend la précédente.' }, { key: 'photo-recursive', label: 'Photo d’une projection', guide: 'Photographiez l’image A, projetez-la sur l’écran B : le chiffre apparaît. Photographiez la projection (la photo garde l’image A), puis projetez cette photo sur l’écran C : elle s’y cale. « Expo fixe » garde les niveaux d’une photo à l’autre.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('photoOptics', station)) },
  { key: 'lumieres', label: 'Lumières et marquages', roomId: 'presentation-lights', guide: 'Pièce sombre : plafonniers, projecteur et ombre-indice, capteur de lumière, marquages révélés par une lampe ou par la lampe du robot (F).',
    stations: [{ key: 'lighting', label: 'Lampes, ombres et capteurs', guide: 'Pièce fermée sans soleil. Allumez le plafonnier (interrupteur jaune) et le projecteur (orange). Tournez la manivelle jusqu’à ce que l’ombre de la flèche apparaisse de face sur le mur : le voyant vert s’allume. Éclairez le capteur du coin sombre avec la lampe du robot (F).' }, { key: 'materials', label: 'Matériaux et marquages', guide: 'Chaque mur, le sol et le plafond portent un matériau généré à taille réelle ; la face intérieure du mur nord diffère de sa face extérieure. La caisse est tournée d’un quart de tour : sa boîte de collision suit. Allumez le plafonnier (interrupteur jaune) : une flèche apparaît au sol. Approchez le mur nord lampe allumée (F) pour révéler l’œil ; la consigne peinte à l’ouest renvoie au code du plafond, à saisir au terminal (E).' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('lights', station)) },
  { key: 'plateformes', label: 'Plateformes, ascenseurs et mezzanine', roomId: 'presentation-vertical', guide: 'Rampes, plateforme, passage bas, et trois ascenseurs (appel, cyclique, automatique) vers une mezzanine.',
    stations: [{ key: 'terrain', label: 'Rampes, plateformes et passage bas', guide: 'Montez la rampe jusqu’à la plateforme et actionnez l’interrupteur. Redescendez par le bord, baissez la tête (é) pour passer sous le linteau jaune, rapportez le module sur le socle.' }, { key: 'elevators', label: 'Ascenseurs et mezzanine', guide: 'Trois ascenseurs mènent à la mezzanine : appelez le premier avec le bouton orange puis montez dessus, attendez le passage du cyclique, ou roulez sur l’automatique. Actionnez l’interrupteur de la mezzanine.' }],
    load: station => import('./presentation-maps').then(module => module.presentationRoom('vertical', station)) },
  { key: 'hauteurs', label: 'Hauteurs et passerelles', roomId: 'heights', guide: 'Salle de 4 m sous plafond sur trois niveaux. Montez l’escalier (marches de 6 cm) jusqu’à la mezzanine, actionnez l’interrupteur : la lampe sous la mezzanine s’allume. Récupérez le module dans l’ombre (lampe F), puis montez au sommet par l’ascenseur cyclique ou par l’escalier et la passerelle, et posez-le sur le socle. Poussez la caisse sur l’ascenseur cyclique : elle monte avec lui jusqu’à la plaque du sommet.',
    load: () => import('./heights-room').then(module => module.heightsRoom()) },
  { key: 'accidente', label: 'Terrain accidenté : suspension', roomId: 'rough-terrain', guide: 'Chaque chenille suit son propre sol et le châssis reste presque droit. Roulez le long du dévers (à l’ouest) : la chenille côté bas descend. Passez la bosse, puis les lattes où une seule chenille monte à la fois. Montez l’escalier jusqu’à la plateforme et redescendez par la rampe. La marche jaune fait 12 cm : sautez dessus avec Espace.',
    load: () => import('./rough-terrain-room').then(module => module.roughTerrainRoom()) },
  { key: 'lampe', label: 'Une seule lampe : ombres', roomId: 'single-lamp', guide: 'Salle noire, sans soleil. Actionnez l’interrupteur jaune près de l’entrée (E) : la lampe suspendue au centre s’allume et les caisses, le pilier, l’armoire et la table projettent leurs ombres tout autour. Le marquage au sol n’apparaît que sous la lampe. Allumez la lampe du robot (F) : elle porte aussi des ombres quand le profil lui en laisse.',
    load: () => import('./single-lamp-room').then(module => module.singleLampRoom()) },
  { key: 'battery', label: 'Exploration à batterie limitée', roomId: 'battery-lab', guide: 'La jauge au dos du robot baisse en roulant, en tournant, avec la lampe et à chaque action. Atteignez l’interrupteur du coin opposé avant qu’elle ne soit vide ; « Réinitialiser la scène » lance un nouvel essai.',
    load: () => import('./battery-lab').then(module => module.batteryRoom()) },
  { key: 'demo', label: 'Démo : bureau à taille humaine', roomId: 'demo-office', guide: 'R-01 mesure 38 cm dans un bureau de 2,50 m sous plafond. Cherchez le module sous la table de travail (lampe F), posez-le sur le socle près de la porte, puis montez sur le bureau par la planche pour atteindre l’interrupteur « PORTE ». La porte s’ouvre quand les deux sont actifs ; entrez dans le réduit.',
    load: () => import('./demo-room').then(module => module.demoRoom()) },
  { key: 'focus', label: 'Interactions focalisées', roomId: 'focus-lab', guide: 'E ouvre le panneau de la commande visée : cadran de la manivelle, crans du levier (flèches, glisser ou clic), terminal, console AGI-R avec le choix de la disquette, plaque et consigne à lire. Tab passe à la cible suivante, Échap ou E referme le panneau. Mettez la manivelle à 135° et le levier en haut pour allumer les voyants.',
    load: () => import('./focus-lab').then(module => module.focusRoom()) },
  { key: 'kit', label: 'Galerie du kit low poly', roomId: 'kit-gallery', guide: 'Parcourez la galerie : décor fusionné au fond, mécanismes au centre. Actionnez l’interrupteur orange : le dôme du voyant doit s’allumer. Le terminal accepte « kit ».',
    load: () => import('./kit-gallery').then(module => module.kitGalleryRoom()) },
];

export function findLabScene(key: string | null | undefined) {
  return labCatalog.find(scene => scene.key === key);
}

/**
 * A scene key or a station key (the former scene keys, kept for links): the room to open and,
 * for a station, where the robot starts.
 */
export function resolveLabScene(key: string | null | undefined): { scene: LabScene; station?: string } | undefined {
  const scene = findLabScene(key);
  if (scene) return { scene };
  const room = labCatalog.find(entry => entry.stations?.some(station => station.key === key));
  return room ? { scene: room, station: key! } : undefined;
}

/** Every entry to try and check: scenes without stations, and each station of the rooms. */
export const labEntries: readonly { readonly key: string; readonly label: string }[] = labCatalog.flatMap(scene =>
  scene.stations ? scene.stations.map(station => ({ key: station.key, label: `${station.label} (${scene.label})` })) : [{ key: scene.key, label: scene.label }]);

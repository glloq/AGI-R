/**
 * Lightweight Sandbox catalogue: metadata is bundled, each room is a separate chunk loaded when
 * the scene is opened (SB-01). Keys and room ids are stable: links and exports depend on them.
 */
export interface LabScene {
  readonly key: string;
  readonly label: string;
  readonly roomId: string;
  readonly guide: string;
  readonly load: () => Promise<unknown>;
}

export const labCatalog: readonly LabScene[] = [
  // First entry: the public link opens the project showcase.
  { key: 'showcase', label: 'Vitrine AGI-R', roomId: 'showcase', guide: 'Bienvenue ! Le grand panneau en face donne les commandes. Chaque station présente une mécanique, expliquée sur son panneau : poids, clé, coffre à code, photo, levier, rampe, lumière, passage bas, rayon et console AGI-R.',
    load: () => import('./showcase-room').then(module => module.showcaseRoom()) },
  { key: 'switch', label: 'Interrupteur et porte', roomId: 'reference', guide: 'Actionnez l’interrupteur, puis traversez la porte. Le voyant suit le même signal.',
    load: () => import('./reference.json').then(module => module.default) },
  { key: 'socket', label: 'Module et socle', roomId: 'socket-lab', guide: 'Ramassez le module, déposez-le dans le socle et vérifiez que la porte s’ouvre. Retirez-le pour refermer la porte.',
    load: () => import('./socket-lab.json').then(module => module.default) },
  { key: 'optics', label: 'Réflexion et détecteur', roomId: 'optics-lab', guide: 'Tournez la manivelle d’un cran. Le rayon réfléchi doit atteindre le détecteur. Tournez encore pour couper le signal.',
    load: () => import('./optics-lab.json').then(module => module.default) },
  { key: 'grip', label: 'Pince et miroir mobile', roomId: 'grip-lab', guide: 'Sans bouger, saisissez le miroir avec G, tournez-le trois fois avec T, puis posez-le avec G. Le rayon doit atteindre le détecteur. Essayez ensuite de déplacer l’échantillon orange.',
    load: () => import('./lab-prefab-scenes').then(module => module.gripRoom) },
  { key: 'angle', label: 'Manivelle et miroir', roomId: 'angle-lab', guide: 'Tournez la manivelle. Vérifiez que le miroir tourne deux fois plus et que la manivelle revient à zéro après un tour.',
    load: () => import('./angle-lab.json').then(module => module.default) },
  { key: 'timed', label: 'Double commande temporisée', roomId: 'timed-lab', guide: 'Activez l’armement puis le bouton temporisé. La porte doit s’ouvrir pendant quatre secondes de simulation.',
    load: () => import('./timed-lab.json').then(module => module.default) },
  { key: 'plate', label: 'Plaque et compteur', roomId: 'plate-lab', guide: 'Appuyez trois fois sur le compteur, puis marchez sur la plaque et traversez la porte.',
    load: () => import('./plate-lab.json').then(module => module.default) },
  { key: 'memory', label: 'Mémoire et réinitialisation', roomId: 'memory-lab', guide: 'Donnez une impulsion de mémorisation et attendez qu’elle se termine. La porte reste ouverte jusqu’à l’impulsion de réinitialisation.',
    load: () => import('./memory-lab.json').then(module => module.default) },
  { key: 'sequence', label: 'Séquence de commandes', roomId: 'sequence-lab', guide: 'Activez les commandes A, C puis B. La porte reste ouverte une fois la suite reconnue.',
    load: () => import('./sequence-lab.json').then(module => module.default) },
  { key: 'alignment', label: 'Somme de deux manivelles', roomId: 'alignment-lab', guide: 'Tournez chaque manivelle d’un cran. Leur somme doit atteindre 1,57 rad et allumer le voyant.',
    load: () => import('./alignment-lab.json').then(module => module.default) },
  { key: 'terminal', label: 'Terminal et indice', roomId: 'terminal-lab', guide: 'Approchez le terminal, puis ouvrez-le avec E. Utilisez l’indice et vérifiez que la réponse ouvre la porte.',
    load: () => import('./terminal-lab.json').then(module => module.default) },
  { key: 'slider', label: 'Coulisse et sélecteur', roomId: 'slider-lab', guide: 'Tournez la manivelle deux fois pour lever la coulisse. Actionnez la commande de retour pour sélectionner l’angle zéro.',
    load: () => import('./slider-lab.json').then(module => module.default) },
  { key: 'shutter', label: 'Projecteur et obturateur', roomId: 'shutter-lab', guide: 'Allumez le projecteur, puis levez l’obturateur d’un cran. Le rayon doit atteindre le détecteur.',
    load: () => import('./shutter-lab.json').then(module => module.default) },
  { key: 'relay', label: 'Minuterie et bascule', roomId: 'relay-lab', guide: 'Activez la minuterie et attendez deux secondes. Coupez la commande : la porte reste ouverte. Réinitialisez la bascule pour la refermer.',
    load: () => import('./relay-lab.json').then(module => module.default) },
  { key: 'inventory', label: 'Deux modules et deux socles', roomId: 'inventory-lab', guide: 'Ramassez les deux modules avant de les poser sur les socles de même couleur. La porte exige les deux modules.',
    load: () => import('./inventory-lab.json').then(module => module.default) },
  { key: 'facing', label: 'Alignement du robot', roomId: 'facing-lab', guide: 'Avancez droit vers la balise orange, puis arrêtez-vous face à elle. Après une seconde d’alignement, la porte reste ouverte.',
    load: () => import('./facing-lab.json').then(module => module.default) },
  { key: 'weight', label: 'Bloc poussable et plaque de poids', roomId: 'weight-lab', guide: 'Poussez le bloc avec E, en vous rapprochant entre les deux poussées. Une fois le bloc sur la plaque, contournez-le et franchissez la porte.',
    load: () => import('./weight-lab.json').then(module => module.default) },
  { key: 'filter', label: 'Filtre rouge et détecteur', roomId: 'filter-lab', guide: 'Ramassez le filtre rouge, puis posez-le dans le support. Le rayon rouge doit activer le détecteur. Retirez le filtre pour revenir au faisceau blanc.',
    load: () => import('./lab-prefab-scenes').then(module => module.filterRoom()) },
  { key: 'vertical-light', label: 'Miroir vers le plafond', roomId: 'vertical-light-lab', guide: 'Inclinez le miroir d’un cran. Le faisceau doit monter vers le détecteur. Un cran de plus détourne le rayon.',
    load: () => import('./vertical-light-lab.json').then(module => module.default) },
  { key: 'photo-lock', label: 'Indice photographique', roomId: 'photo-lab', guide: 'En vue robot (A), visez la plaque cyan et prenez-la en photo (E). Orientez-vous vers le lecteur orange sur la droite, puis projetez la photo (P).',
    load: () => import('./lab-prefab-scenes').then(module => module.photoRoom()) },
  { key: 'moire', label: 'Moiré en deux trames', roomId: 'moire-lab', guide: 'En vue robot (A), photographiez la trame A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux trames se superposent et un chiffre apparaît. Saisissez-le au terminal.',
    load: () => import('./lab-prefab-scenes').then(module => module.moireRoom()) },
  { key: 'cipher', label: 'Secret visuel en deux images', roomId: 'cipher-lab', guide: 'En vue robot (A), photographiez l’image A en face (E). Tournez-vous vers l’écran B à droite, à la même distance, et projetez (P) : les deux images se superposent et un chiffre apparaît. Saisissez-le au terminal.',
    load: () => import('./lab-prefab-scenes').then(module => module.cipherRoom()) },
  { key: 'kit', label: 'Galerie du kit low poly', roomId: 'kit-gallery', guide: 'Parcourez la galerie : décor fusionné au fond, mécanismes au centre. Actionnez l’interrupteur orange : le dôme du voyant doit s’allumer. Le terminal accepte « kit ».',
    load: () => import('./kit-gallery').then(module => module.kitGalleryRoom()) },
  { key: 'terrain', label: 'Rampes, plateformes et passage bas', roomId: 'terrain-lab', guide: 'Montez la rampe jusqu’à la plateforme et actionnez l’interrupteur. Redescendez par le bord, baissez la tête (é) pour passer sous le linteau jaune, rapportez le module sur le socle.',
    load: () => import('./terrain-lab').then(module => module.terrainRoom()) },
  { key: 'elevators', label: 'Ascenseurs et mezzanine', roomId: 'elevator-lab', guide: 'Trois ascenseurs mènent à la mezzanine : appelez le premier avec le bouton orange puis montez dessus, attendez le passage du cyclique, ou roulez sur l’automatique. Actionnez l’interrupteur de la mezzanine.',
    load: () => import('./elevator-lab').then(module => module.elevatorRoom()) },
  { key: 'lighting', label: 'Lampes, ombres et capteurs', roomId: 'lighting-lab', guide: 'Pièce fermée sans soleil. Allumez le plafonnier (interrupteur jaune) et le projecteur (orange). Tournez la manivelle jusqu’à ce que l’ombre de la flèche apparaisse de face sur le mur : le voyant vert s’allume. Éclairez le capteur du coin sombre avec la lampe du robot (F).',
    load: () => import('./lighting-lab').then(module => module.lightingRoom()) },
  { key: 'battery', label: 'Exploration à batterie limitée', roomId: 'battery-lab', guide: 'La jauge au dos du robot baisse en roulant, en tournant, avec la lampe et à chaque action. Atteignez l’interrupteur du coin opposé avant qu’elle ne soit vide ; « Réinitialiser la scène » lance un nouvel essai.',
    load: () => import('./battery-lab').then(module => module.batteryRoom()) },
  { key: 'demo', label: 'Démo : bureau à taille humaine', roomId: 'demo-office', guide: 'R-01 mesure 38 cm dans un bureau de 2,50 m sous plafond. Cherchez le module sous la table de travail (lampe F), posez-le sur le socle près de la porte, puis montez sur le bureau par la planche pour atteindre l’interrupteur « PORTE ». La porte s’ouvre quand les deux sont actifs ; entrez dans le réduit.',
    load: () => import('./demo-room').then(module => module.demoRoom()) },
  { key: 'console', label: 'Console AGI-R et disquettes', roomId: 'console-lab', guide: 'Allumez la console (E) : logo, puis son visage. Ramassez une disquette (E) et insérez-la dans la console (E). « Accès porte » ouvre la niche ; « Archive 7 » est corrompue. E sur une console occupée éjecte la disquette ; mains et lecteur vides, E l’éteint.',
    load: () => import('./console-lab').then(module => module.consoleRoom()) },
  { key: 'materials', label: 'Matériaux et marquages', roomId: 'materials-lab', guide: 'Chaque mur, le sol et le plafond portent un matériau généré à taille réelle ; la face intérieure du mur nord diffère de sa face extérieure. La caisse est tournée d’un quart de tour : sa boîte de collision suit. Allumez le plafonnier (interrupteur jaune) : une flèche apparaît au sol. Approchez le mur nord lampe allumée (F) pour révéler l’œil ; la consigne peinte à l’ouest renvoie au code du plafond, à saisir au terminal (E).',
    load: () => import('./materials-lab').then(module => module.materialsRoom()) },
  { key: 'transmission', label: 'Levier et transmission', roomId: 'transmission-lab', guide: 'Actionnez le levier avec E. Le cran central aligne la transmission et ouvre la porte. Passez au cran suivant puis revenez vers le cran central.',
    load: () => import('./lab-prefab-scenes').then(module => module.transmissionRoom()) },
];

export function findLabScene(key: string | null | undefined) {
  return labCatalog.find(scene => scene.key === key);
}

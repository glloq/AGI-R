import type { ExpectedSignal } from '../core/sandbox-check';

export interface SandboxObjective {
  readonly steps: readonly ExpectedSignal[];
  readonly manual?: string;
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
  'photo-mirror': { steps: [['reader', true], ['door', true]], manual: 'Vérifier que l’image réfléchie est retournée, limitée au contour du miroir, et que rien n’est éclairé derrière le miroir.' },
  'photo-double-mirror': { steps: [['sensor', true], ['door', true]], manual: 'Vérifier que l’image revient à l’endroit après deux miroirs et reste lisible en profil économique.' },
  'photo-recursive': { steps: [['cipher-1-terminal', true], ['cipher-1-door', true]], manual: 'Photographier la projection de A sur B, projeter cette photo sur l’écran C : elle doit s’y caler (data-projection-snap) et le chiffre rester lisible en exposition fixe.' },
  focus: { steps: [['crank-window', true], ['lever-threshold', true], ['terminal', true], ['console', true]], manual: 'Régler chaque commande depuis son panneau (clavier, souris, tactile), vérifier la lisibilité du cadran, de la console et de la consigne en profil économique.' },
  kit: { steps: [['switch', true], ['lamp', true]], manual: 'Vérifier que chaque asset reste lisible, sans trou ni face inversée, en profils économique et normal.' },
  terrain: { steps: [['deck-switch', true], ['socket', true]], manual: 'Vérifier l’inclinaison du robot sur la rampe et la chute depuis le bord de la plateforme.' },
  elevators: { steps: [['lift-cycle', true], ['top-switch', true]], manual: 'Monter avec chacun des trois ascenseurs et vérifier qu’aucun ne descend sur le robot.' },
  lighting: { steps: [['ceiling-switch', true], ['spot-switch', true], ['glyph-aligned', true], ['dark-sensor', true]], manual: 'Vérifier que l’ombre de la flèche est lisible de face en profil économique et qu’elle s’amincit de profil.' },
  battery: { steps: [['far-switch', true]], manual: 'Vérifier que la jauge dorsale et le statut suivent la charge et qu’à zéro le robot s’arrête.' },
  console: { steps: [['console', true], ['niche-plate', true]], manual: 'Vérifier le logo au démarrage, le clignement, le visage d’erreur de la disquette corrompue et l’éjection.' },
  accidente: { steps: [['on-platform', true], ['on-high-step', true]], manual: 'Vérifier que chaque chenille reste au contact du sol (dévers, bosse, lattes, escalier), que le châssis reste presque droit, que la suspension rebondit au saut et à l’atterrissage, et que la marche de 12 cm n’est franchie qu’en sautant.' },
  lampe: { steps: [['lamp-switch', true], ['centre-lamp', true], ['floor-mark', true]], manual: 'Vérifier que la salle est noire au départ, que les ombres de la lampe centrale tombent sur le sol et les murs dans les trois profils, et que la lampe du robot porte ses ombres quand elle a un créneau.' },
  hauteurs: { steps: [['mezzanine-switch', true], ['under-light', true], ['summit-socket', true], ['summit-light', true]], manual: 'Vérifier la lisibilité des marches, des garde-corps et des niveaux, la caméra entre les étages et la chute depuis le coin sans garde-corps.' },
  showcase: { steps: [['beam-lamp', true], ['ramp-lamp', true], ['light-lamp', true], ['weighted-gate-1-door', true]], manual: 'Vérifier la lisibilité des panneaux (touches dessinées) de près et de loin, chaque station et la fluidité de la grande salle sur matériel ancien.' },
  demo: { steps: [['socket', true], ['wall-switch', true], ['power', true], ['alcove-plate', true]], manual: 'Vérifier l’échelle (porte humaine, robot de 38 cm), la caméra proche qui monte puis pivote près des murs, le passage sous la table et la montée par la planche.' },
  materials: { steps: [['lamp-switch', true], ['lamp-mark', true], ['uv-mark', true], ['terminal', true]], manual: 'Vérifier les matériaux à taille réelle (motifs continus d’un mur à l’autre), la face intérieure du mur nord en briques et la caisse tournée sans collision fausse.' },
  transmission: { steps: [['transmission-1-door', true], ['transmission-1-door', false], ['transmission-1-door', true]] },
};

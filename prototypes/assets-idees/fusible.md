# Fusible — proposition d'ennemi mobile

Le prototype reprend le lapin mis de côté pour exploration, sur deux chenilles continues inspirées de R-01 et un châssis central. Aucun bras. Taille nominale 0,70 m du sol aux antennes. Le GLB de prévisualisation a 552 triangles et 7 maillages. Nœuds statiques : body, track_L, track_R. Trois pivots avec extras agirRole/agirAxis/agirTravel selon docs/37 : PIVOT_head (cou, Y), PIVOT_ear_L et PIVOT_ear_R (angles supérieurs, Z). V8 : grosse tête cubique, environ deux fois la largeur du châssis central. Grands yeux jaunes, cou court, oreilles plus longues et montées sur des axes apparents aux angles supérieurs de la face. Rotation gauche/droite dans XY autour de Z (repère GLB Y haut/Z avant), course 360°. Les deux oreilles sont très légèrement décalées en profondeur afin de permettre leurs rotations indépendantes sans interférence. Le nez carré (nose, indicateur rouge isolé) et les deux oreilles sont des enfants du pivot de tête : ils suivent sa rotation, puis les oreilles pivotent indépendamment sur leur embase. Indices de détection visibles même hors mode audio.

## États proposés, valeurs initiales à régler

| État | Mouvement | Oreilles | Nez / audio |
|---|---|---|---|
| Veille | immobile ou route | balayage alterné | éteint |
| Détecté | suivi du joueur, évitement local | s'écartent sur les côtés à mesure de l'approche | éteint |
| Perdu | recherche bornée dernière position | balayage | éteint |
| Armé | arrêt | figées dans leur dernière pose | rouge intermittent et bip de plus en plus rapide |
| Détoné | désactivation | immobiles | effet bref de jeu, disparition via orchestration |

Réglages de départ (non mesurés) : acquisition 6 m, perte 8 m, mémoire 60 ticks/2 s, portée d'armement 1,4 m (centre à centre), vitesse 1,15 m/s, délai 90 ticks/3 s, fréquence des flashes de 1,54 à 8,33 Hz, rotation des oreilles jusqu'à ~210°/s. Pour accessibilité : option de signal continu sans clignotement rapide, cadence maximum configurable et nez rouge fixe avec compte à rebours visible si photosensibilité. Chaque bip est synchronisé avec un flash, un son synthétique court de type ZZFX. Pour le jeu, portée d'effet proposée 1,8 m et réglable ; dommage ou conséquence à définir via Orchestrer. L'armement est irréversible à défaut d'action explicite de désactivation, même si le joueur recule, afin de rendre l'évitement possible. Le compte à rebours est visible/audible en permanence pendant la proximité. L'explosion ne peut se déclencher qu'une fois ; une réinitialisation de niveau réarme le système proprement.

La galerie simule veille, suivi, armé, détoné avec distance et direction contrôlables et bip opt-in. Une commande manuelle permet également de tourner séparément tête, oreille gauche et oreille droite. Le bouton Tester 360° entraîne les deux oreilles en sens opposés, pour démonstration ; en jeu les poses d'alerte restent orientées vers l'extérieur afin de préserver la visibilité du nez. Elle ne simule ni résolution de collision ni déplacement dans une salle.

## Intégration future au moteur

- Réutiliser `src/runtime/slime-steering.ts` (décisions à 5 Hz, perte de vue, mémoire, orientation, bornage de distance) et l'ordonnanceur de `src/runtime/slime-scheduler.ts`. Profiter des conventions de `src/runtime/slimes.ts` pour que World reste le seul propriétaire des positions résolues. Pas de détection au travers d'une paroi ou d'un étage. Distance² et appartenance à la zone avant la visibilité.
- Un gestionnaire de famille chargé à la demande, données et horloge de simulation à 30 Hz, pas de setTimeout par ennemi. Calculer échéance d'armement en ticks, émettre un seul événement sur franchissement. Vérifier la distance et la ligne de vue à la détonation côté World ; appliquer une conséquence uniquement aux cibles autorisées. Aucun saut automatique.
- Exposer dans Orchestrer les réglages (actif, poursuite, vitesse, détection, délai, portée, conséquence), événements (détecté, perdu, armement, détonation, neutralisé) et actions (activer/désactiver, désarmer, reset). Un reset invalide la cible et l'échéance.
- Transformer la tête autour de Y vers la cible, puis les deux oreilles autour de leur propre Z local ; en veille balayage différencié, à l'armement figer l'orientation. Utiliser la phase de simulation, réutiliser géométries/materials entre instances, ne pas recréer le GLB à chaque image. Nez : basculer une couleur/émission, aucune point light, conserver le contraste quelle que soit la distance et le profil. Cadence de rendu 20/30 FPS. Pour limiter les appels de rendu, grouper corps/chenilles et partager les géométries des deux antennes ; tester un LOD plus simple si nombreux ennemis. Pas de perte d'indice critique par LOD.
- Tests à prévoir avant activation : écart de niveau, obstacles, plusieurs ennemis, désactivation pendant armement, sauvegarde/reset, collision, explosion unique, sons/visuel en mode économique et performance réelle. Pas de modification runtime dans ce lot.


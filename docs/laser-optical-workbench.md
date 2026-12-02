# Évolution laser — stations interactives et banc optique modulaire

Date : 2026-12-01 — révision du 2026-12-02  
Statut : orientation de conception retenue ; spécification à implémenter, pas une fonctionnalité livrée.  
Périmètre : ergonomie et montage d'abord, enrichissement des circuits ensuite.

## 1. Décision de game design

Le laser doit devenir un outil de construction et de commande de mécanismes, pas uniquement un exercice de visée. La difficulté doit venir du raisonnement (choix des pièces, trajectoires, ordre, synchronisation), non de la caméra, de la précision de la souris ou de la manipulation du robot.

Introduire une **station de travail interactive planaire** dans la salle réelle, avec deux variantes : banc horizontal sur une table (vue de dessus) et panneau vertical sur un mur (vue de face). E ouvre une caméra orthographique perpendiculaire à la surface. Les commandes et les composants sont identiques dans les deux orientations. **Décision du 2026-12-02 : aucun réglage de hauteur par rapport au plan, aucune inclinaison hors plan et aucune vue latérale nécessaire.** Échap/E rend la conduite du robot sans annuler les réglages et restaure la caméra précédente. La physique optique générale reste 3D ; cette restriction concerne uniquement les nouvelles stations.

Ce n'est ni un jeu séparé ni une seconde simulation. Le faisceau peut entrer dans la station depuis la salle, en sortir, atteindre un capteur distant, agir sur une porte, une plateforme, une mémoire ou une autre station. Le joueur doit pouvoir quitter le banc et observer les conséquences. Aucune solution automatique en mode joueur.

Le socle d'interaction doit être générique pour d'éventuelles stations mécaniques, électriques ou cryptographiques ; ne pas développer ces familles dans ce lot.

## 2. État de départ et réemploi

Sources de référence : [état du moteur](STATUS.md), [guide optique](28-guide-enigmes-optiques.md), [faisabilité](27-moteur-optique-faisabilite.md), [ADR 0032](adr/0032-banc-optique-montage-et-cardan.md), [Studio](20-agir-studio.md), [interactions focalisées](22-interactions-focalisees.md).

Les lots O0–O7 documentent déjà la couche commune runtime/optics, l'émission laser, les réflexions planes et courbes, les filtres RGB, la concentration et le seuil de réception, les lentilles, diaphragmes, séparateurs et prismes, les chariots, la pince et le miroir à cardan. Le champ mount associe une optique à une coulisse ; le sélecteur visuel de support et le socket optiquement actif manquent. La rotation libre des mécanismes est limitée dans le Studio ; la pince utilise des pas de 15°. L'alignement actuel se fait sur les boîtes de collision, non sur les axes optiques. L'orientation peut dépendre d'un signal angulaire. Le référentiel local et les pivots restent des chantiers.

Ne pas réimplémenter les fonctions optiques existantes. Vérifier leurs contrats, tests et limites sur la branche cible avant tout changement ; les documents historiques peuvent comporter des descriptions obsolètes. Les mesures de performances matérielles ne sont pas qualifiées.

## 3. Interaction joueur — station de travail

- Approche dans la portée autorisée, cible accessible et visible, E ouvre la station. Réutiliser les interactions focalisées ; un seul focus actif.
- Vue unique de manipulation : caméra orthographique face au plan de travail (dessus pour table, face pour mur), cadrée selon ses dimensions. Sélection par raycast sur les composants manipulables. Zoom et panoramique bornés ; ne pas sélectionner par erreur les objets hors station. Aucun sélecteur de vues.
- Clic : sélectionner ; glisser : déplacer sur les axes autorisés ; anneau : tourner ; molette sur anneau : avancer/reculer d'un cran ; molette ailleurs : zoom. Prévoir équivalents clavier et boutons accessibles. En cas de chevauchement visuel, proposer une sélection stable.
- Deux translations locales U/V et une seule rotation autour de la normale du plan. Sur un mur, V correspond à un déplacement vertical dans la surface, pas à un réglage de hauteur/profondeur hors du panneau. Les pièces ne peuvent être ni soulevées du plan ni inclinées. Le retrait autorisé reste une action distincte de montage/démontage.
- Encliquetage visuel/magnétique sur point de montage compatible libre, aperçu fantôme et retour immédiat. Le centrage est automatique, l'orientation reste la responsabilité du joueur. En cas de pose invalide, afficher la cause et conserver la dernière pose valide.
- Les poignées n'apparaissent que pour la sélection et les degrés de liberté accessibles. Valeurs et graduations visibles, sans formulaire obligatoire. Réglage grossier/fin configurable ; déplacement continu ou crans. Aucun réglage au dixième imposé par défaut.
- Retrait d'un composant uniquement si autorisé, vers un emplacement de stockage réel ou via la pince ; pas de création d'objet gratuite. Pas de téléportation depuis une autre partie de la salle. Annulation d'un glisser en cours ; pas d'undo global joueur effaçant les conséquences déjà produites.
- Pendant le focus : conduite suspendue, simulation et mécanismes de la salle actifs. Les changements validés sont appliqués au tick ; glisser affiche un aperçu et publie des actions bornées/coalescées. Fermeture, perte de focus, sortie de portée ou changement de salle libèrent la caméra et les entrées proprement.

### Retours visuels

Faisceau central contrasté, halo facultatif, point d'impact y compris obstacle, sélection et support compatible en surbrillance, graduations physiques sur rails et cadrans. Voyant de réception et éventuellement jauge/son proportionnel à une mesure effectivement disponible. L'assistance de proximité est une option d'auteur, pas un oracle de résolution. Toutes les informations indispensables restent visibles en mode économique et ne reposent pas exclusivement sur la couleur.

## 4. Montage modulaire

Un seul système de supports réutilisables, combinables et pilotables :

| Support | Liberté principale |
|---|---|
| Socle fixe / point de grille | Montage, retrait, orientation éventuelle |
| Rail + chariot | Translation longitudinale |
| Glissière UV | Deux translations dans le plan |
| Plateau rotatif gradué | Rotation autour de la normale au plan |
| Support motorisé | Mouvement piloté par signal existant |

Trois configurations de station, disponibles sur table comme sur mur : grille de points, rails, hybride. Les composants muraux sont retenus par leurs fixations ; ils ne tombent pas sous l'effet de la gravité. Rails, points de montage et obstacles sont exprimés dans le même repère local UV. Les supports télescopiques et cardans ne font pas partie de cette interface planaire ; les mécanismes 3D existants restent compatibles dans les anciennes salles. Les supports assurent la pose mécanique ; le composant installé reste visible et actif optiquement, contrairement aux sockets actuels qui cachent l'objet. Ne pas changer le comportement des anciens sockets : introduire un mode de montage ou composant distinct.

### Référentiel et ancrages

Chaque station définit un repère orthonormé direct U,V,N, avec U × V = N, N orientée vers le côté accessible au joueur. Pour une table horizontale en Y-up, U=+X, V=-Z, N=+Y ; pour un mur de normale +Z, U=+X, V=+Y, N=+Z. Les autres orientations murales utilisent leur transform propre. Position monde = origine + u·U + v·V + h·N, où h est une constante de montage définie par l'auteur, jamais réglable par le joueur. Les centres optiques partagent un plan de propagation parallèle à la surface à distance fixe ; les offsets de mesh/ancrage assurent cette coplanarité. Les composants optiques orientés dans ce plan tournent uniquement autour de N. La caméra regarde suivant -N, avec V comme haut de l'écran ; les entrées pointeur sont projetées sur le plan, indépendamment de l'orientation de la salle. Les stations murales et horizontales utilisent le même code, les mêmes conventions angulaires et les mêmes règles. Le traceur mondial reste responsable des impacts hors station ; ne pas couper artificiellement un rayon au bord du plateau.

Chaque asset optique dispose d'un repère local (position/orientation), d'un centre et axe optiques, d'un pivot mécanique, d'un ancrage de fixation et d'un point de préhension. Séparer ces références du centre du mesh et de la boîte de collision. Les conventions de face active, normale, unités et ordre des rotations doivent être explicites. Le même transform résolu alimente rendu, raycast optique, pose et commandes ; pas de calcul concurrent dans l'UI.

Découpler orientation de la partie optique et collision du socle. Un support fixe peut garder son collider AABB tandis que son miroir pivote librement. Si une partie mobile doit être solide et que sa collision n'est pas prise en charge, utiliser un proxy conservateur validé ou limiter son mouvement ; ne pas prétendre avoir des OBB générales. Un support peut porter un composant ; commencer par un niveau de montage, ajouter les chaînes de supports uniquement après validation de la composition de transforms et des cycles.

### Libertés déclarées par l'auteur

Pour chaque liberté planaire (U, V, rotation autour de N) : activé, manuel/piloté/fixe, min/max, pas ou crans explicites, valeur initiale, unité et éventuellement port de commande. Pour un rail, remplacer U/V par une abscisse le long du rail. Pour le montage : familles compatibles, points de pose, retrait autorisé, occupation exclusive, portée. Interdire les modifications manuelles d'un axe commandé sauf mode de reprise explicitement défini. Les valeurs sont quantifiées, validées et bornées par le moteur, jamais uniquement par l'interface.

Concept de données (noms illustratifs, pas un schéma imposé) :
```json
{
  "station": {"id":"bench01","surface":"table","size":[1.2,0.8],"snapStep":0.05},
  "support": {
    "id":"carriage01","station":"bench01",
    "accepts":["mirror","lens","filter"],
    "axes":{
      "longitudinal":{"mode":"manual","min":0,"max":0.6,"step":0.05},
      "rotation":{"mode":"manual","min":-90,"max":90,"step":5}
    },
    "removable":true
  }
}
```
Positions en mètres, angles d'édition en degrés et conversion canonique en radians au runtime. Adapter au schéma existant, préserver les anciens mount/gimbal et migrations. L'état de montage (identifiants, occupation, position, angles) doit être sérialisable, réinitialisable, rejouable et restaurable sans duplication.

## 5. Studio : construction rapide sans JSON

Ajouter ces outils à l'inspecteur optique et aux outils de placement existants, pas un deuxième éditeur.

| Outil | Comportement |
|---|---|
| Fixer / détacher | Sélection ou glisser vers un support compatible, sélecteur du chariot |
| Aligner les centres optiques | Alignement des centres sur un axe U/V ou une droite du plan |
| Aligner sur un rayon | Centre optique projeté sur un segment choisi, aperçu et vérification de pose |
| Orienter vers une cible | Angle dans le plan depuis l'origine optique ; refuser une cible hors plan incompatible |
| Calculer une réflexion | Source/segment incident, miroir, cible ; normale calculée par la loi de réflexion |
| Espacer | Distance le long d'un axe local, en unités réelles |
| Dupliquer/répartir sur rail | Points et espacements valides, identifiants/liens préservés |
| Axes, foyers, distances | Guides visibles à la demande ; réutiliser le debug optique O7 |
| Verrouillage | Bloquer un axe de manipulation ou de placement |

Chaque opération est validée, propose un aperçu, respecte limites/collisions et devient une seule étape undo/redo. Un miroir plan orienté automatiquement utilise la normale parallèle à d_incident - d_sortant (vecteurs unitaires) avec le signe adapté à la face active ; rejeter les configurations dégénérées ou hors course. Une visée calculée ne garantit pas la réception si le trajet est occulté. Outils de résolution automatique strictement réservés à l'édition.

L'inspecteur expose le type de surface (table/mur), la face de rattachement, la taille et la grille de la station, les règles de montage et degrés de liberté, l'état initial et les signaux. Aperçu du panneau joueur et test direct sans export/import intermédiaire. Aucune saisie JSON obligatoire pour un banc courant.

## 6. Architecture et performances

- Une station générique (focus, caméra, sélection, manipulation contrainte) + adaptateur de composants optiques ; partager les contrôles avec le Studio quand pertinent, mais séparer permissions auteur/joueur.
- Réutiliser une seule scène Three.js, un seul renderer/contexte WebGL ; basculer vers la caméra orthographique orientée selon le plan, puis restaurer la caméra de jeu. Aucun second moteur 2D ni copie d'état. L'interface DOM/SVG reste légère ; pas de rendu hors écran permanent ni de dépendance lourde supplémentaire.
- Actions runtime validées pour pose/retrait/translation/rotation ; aucune mutation directe du monde par le widget. Réutiliser le système de signaux, collisions, sauvegarde et rejeu. Les changements d'occupation et de pose sont atomiques. Préserver la protection contre cycles combinatoires.
- Simulation 30 Hz, rendu 20 FPS cible / 30 FPS max selon le contrat existant. Ne pas augmenter les limites de rebonds, branches ou projections pour cette évolution. Recalcul optique dirty si possible, y compris déplacement d'un obstacle, variation d'un signal, restauration ou mouvement de la source. Une animation optique purement visuelle ne doit pas changer la validation.
- Pas de décision par lecture des pixels GPU. Réception, seuils et conditions sont déterministes et indépendants du profil graphique. Réutiliser le tracé existant pour l'affichage.

## 7. Suite laser — après ergonomie validée

Transformer le laser en canal de transmission modulaire. Ne pas réintroduire lentilles, prismes, filtres et séparateurs déjà livrés ; compléter leur usage et leur intégration aux signaux.

| Axe | Évolution envisagée |
|---|---|
| Puissance | Budget d'énergie conservé dans les branches, pertes, mesure analogique, seuil, convertisseur énergétique simulé |
| Modulation | Impulsions, obturateurs/disques tournants, fréquence, séquences, décodeur, temporisation et synchronisation |
| Relais | Récepteur commandant un nouvel émetteur ; mémoire ou délai explicite si boucle |
| Guides/fibres | Connexions par ports et modules à reconstruire, sans traçage physique de la fibre |
| Laser du R-01 | Pointeur orientable, télémètre, balayage et modes supplémentaires éventuellement liés aux disquettes ; vérifier matériel/lore/contrôles existants avant de décider |
| Analyse | Révélation d'inscriptions, codes et complément à la caméra/projecteur ; polarisation simulée seulement si justifiée par une énigme |

La puissance et la concentration sont distinctes : focaliser augmente l'irradiance, pas l'énergie totale. Ne pas supposer que le modèle RGB flottant ou le seuil actuel est déjà un port analogique utilisable. Définir unités virtuelles et conservation avant d'exposer une jauge de puissance. À 30 Hz, une modulation temporelle rapide doit être calculée analytiquement ou limitée à une fréquence fiable, pas déduite des images. Ne pas complexifier les commandes du robot sans besoin.

## 8. Plan de livraison

| Lot | Priorité | Livrable |
|---|---|---|
| W0 | P0 | Audit runtime/optics, mount, gimbal, pince, transforms, Studio/focus, schéma et sauvegarde ; régressions de référence |
| W1 | P0 | Ancrages locaux, supports optiquement actifs, contraintes d'axes, pose atomique et compatibilité anciennes salles |
| W2 | P0 | Focus station planaire, caméra dessus ou face selon surface, glisser UV, rotation autour de N, zoom, snap, sauvegarde et retour au jeu |
| W3 | P1 | Inspecteur, montage visuel, alignements optiques et orientations automatiques auteur, undo/redo |
| W4 | P1 | Rails, panneaux muraux, retours visuels, assets bas coût, qualification ergonomique sans réglage hors plan |
| W5 | P1 | Stations hybrides, mécanismes externes, mini-campagne de qualification, mesures sur anciens PC |
| W6 | P2 | Puissance, modulation, transmission et nouveaux outils selon les besoins des énigmes |

Ne pas entamer W6 avant qualification fonctionnelle et playtest de W1–W4. Livrer par petits lots ; pas de réécriture du moteur.

## 9. Scènes de validation et premier prototype

Paramètres de départ proposés, ajustables après essai : table 1,20 × 0,80 m, grille de 5 cm, 1 émetteur, jusqu'à 3 miroirs, 2 lentilles, 2 récepteurs, 2 rails. Angles proposés : 5°, 15°, 45°, 90°, réglage fin optionnel. Choisir la taille effective pour les assets et la portée du R-01 (38 cm). Éviter les objets impossibles à saisir ou les zones de support inaccessibles.

Créer en premier une salle Lab « Optical Workshop » avec **deux bancs de test immédiatement accessibles** :

1. Table horizontale : vue de dessus, grille de 5 cm, laser fixe, deux miroirs mobiles/rotatifs, récepteur fixe. Réflexion en direct, points d'impact, aimantation, sélection, rotation par anneau et molette, reset de test. Ajouter ensuite une variante à rail avec lentille.
2. Panneau mural : vue de face, même surface utile proposée (1,20 × 0,80 m), mêmes pièces et même puzzle local, repère vertical. Le R-01 accède au focus depuis le sol ; prévoir une zone d'interaction adaptée à sa taille. Le montage mural doit donner exactement le même résultat optique local que celui de la table, à orientation initiale équivalente, y compris les déplacements sur rail. Pas de chute des pièces ni de réglage de profondeur.

Puis enrichir avec reconstruction (pièce récupérée par la pince, fixation/retrait) et station hybride (chariot piloté, faisceau vers récepteur hors surface déclenchant un mécanisme réel de la salle). Le changement de station conserve son état ; les deux stations peuvent coexister dans une même salle. Le reset est un outil de qualification du Lab, pas une obligation pour les énigmes finales.

## 10. Tests et critères d'acceptation

- Unitaires : transforms locaux/mondiaux et normales, pose et pivot, snapping, compatibilité/occupation, refus de collision, axes verrouillés, limites et quantification, alignement source-cible, réflexion, changements de signaux, migration ancienne salle, sérialisation/rejeu et reset.
- E2E : ouvrir table puis panneau mural, sélectionner, glisser, tourner dans les deux sens, zoomer, installer/retirer, sortir/revenir, vérifier faisceau et mécanisme externe, jouer en économique, éditer sans JSON, undo/redo, export/import, sauvegarde/reprise. Vérifier la parité des deux stations après transformation du repère (trajets, réception, positions UV, angles, snapping) et l'absence de poignée/commande hors plan. Tester deux orientations de mur opposées pour détecter les inversions de coordonnées.
- Régression : scènes optiques O0–O7 et campagne existante ; aucune modification du résultat des anciennes énigmes ; rendu et logique cohérents sur chaque vue.
- Performance : scénario station inactive, manipulation continue, plusieurs composants et mécanismes externes ; mesurer FPS, temps de tick, allocations, appels de rendu, mémoire et comparaison avant/après selon docs/03. Ne pas déclarer la qualification matérielle sur SwiftShader seul.
- Playtest humain : montage de base réalisable sans tutoriel long ni saisie numérique ; première réflexion et placement sans lutte avec la caméra ; absence de frustration de précision. Mesurer temps, erreurs de pose, changements de vue, incompréhensions et abandons. Objectif initial à vérifier : montage simple en moins d'une minute après découverte des contrôles, construction d'un circuit simple dans le Studio en quelques opérations visuelles. Les seuils de playtest sont proposés, pas déjà validés.

Commandes de contrôle du dépôt : lint, typecheck, tests unitaires, build et tests E2E concernés selon AGENTS.md. Aucun code n'est livré par cette décision ; adapter les chemins et schémas au code réel avant implementation.

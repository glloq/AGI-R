# Slime monochenille — suivi, réactions et intégration low-resource

Complément de [slime-monochenille.md](slime-monochenille.md). Lot de spécification et noyaux de référence testables, **non raccordés au moteur**. Aucun ennemi spécifique à une salle du Complexe.

## 1. Comportement souhaité

L'asset n'est pas forcément hostile. Modes : immobile, patrouille sur le trajet existant, suivi de R-01 (éventuellement activé par signal). Les yeux regardent la cible, le corps tourne puis la chenille défile selon le déplacement réellement effectué. À proximité la boule s'arrête et observe. Si elle perd R-01, elle rejoint seulement sa dernière position vue, puis se remet en veille. Elle n'est jamais omnisciente, ne traverse pas les murs, ne se téléporte pas, ne poursuit pas à travers les étages ou portes fermées. Le contact ne retire ni vie ni énergie par défaut ; le niveau décide via Automatiser.

| Réglage initial conseillé | Valeur |
|---|---:|
| Diamètre visuel nominal | 0,7 m |
| Rayon de détection / perte | 6 / 8 m |
| Distance centre-à-centre arrêt / reprise | 0,8 / 1,1 m |
| Vitesse | 1,15 m/s (R-01 nominal 1,3 m/s) |
| Rotation | 120°/s, radians dans le moteur |
| Mémoire dernière position connue | 2 s |
| Décisions actives | 5 Hz = 6 ticks |
| Veille proche / éloignée | 2 / 1 Hz |
| Maintien du contournement choisi | 0,4 s = 12 ticks |
| Saut petit / grand | 0,175 / 0,85 m, profils déjà validés |
| Sauts autonomes | désactivés dans le premier lot jouable |

Valeurs de départ, pas des données mesurées. Borner et valider avant de les exposer (par exemple vitesse 0,1–2,5 m/s, détection 1–15 m, perte ≥ détection, arrêt ≥ rayon boule + rayon acteur + marge, reprise > arrêt). Si la taille de l'asset change, adapter la collision et la distance d'arrêt. Configuration absente = immobile ou route déjà présente.

## 2. Code préparé dans cette branche

- `src/runtime/slime-steering.ts` : `createSlimeSteering`, `slimeDecisionDue`, `updateSlimeSteering`, `resetSlimeSteering`, `turnSlimeToward`, `slimeForwardAllowed`. Noyau déterministe et sans allocations par décision ; aucun accès à Three, au DOM, à l'horloge réelle, au World ou à un moteur de physique. Un petit état mutable par acteur. Le host fournit deux callbacks bornés, `seesPlayer()` et `canAdvance(heading,distance)`.
- `src/runtime/slime-reactions.ts` : `sampleSlimeCommand` (fronts montants des actions, pas de réarmement automatique d'une entrée maintenue) et `updateSlimeStatus` (masque des cinq états réellement changés). Les fonctions ne créent pas d'allocation par appel. Aucun signal n'est réellement connecté au moteur à ce stade.
- `src/runtime/slime-scheduler.ts` : `runSlimeDecisionBudget` borne à 8 décisions par tick et parcourt la liste dans un ordre circulaire (callbacks liés une fois). Pas d’allocation à l’appel ; report des décisions sans effet physique. Le host devra gérer les intentions expirées et les capteurs.
- `tests/slime-steering.test.ts`, `tests/slime-scheduler.test.ts` et `tests/slime-reactions.test.ts` : cadence, sommeil, portée/hystérésis, mémoire, étage/téléportation/désactivation, choix des directions, budget de sondes, rotation et fronts/états.

Le calcul ne fournit **qu'une intention** (cap et vitesse) ; il n'écrit jamais la position réelle et ne peut pas garantir la collision sans implémentation du host.

### Logique de décision

1. Si désactivé, changé de zone de déplacement, téléporté ou sauvegarde restaurée avec discontinuité : invalider l'ancienne cible, annuler l'intention et la direction temporaire.
2. Hors échéance : retourner immédiatement, pas de recherche, pas de raycast. Décaler l'échéance par un hash stable de l'ID à la création/réactivation.
3. Distance au carré en XZ et condition explicite de même aire/étage (ce n'est pas la caméra). Une seule ligne de vue lorsque le joueur est dans la portée. 6 m à l'acquisition, 8 m seulement pendant la mémoire d'une cible vue.
4. Si visible, enregistrer sa position réelle ; si à portée d'arrêt, passer en observation. Reprendre uniquement au-delà de 1,1 m. Si caché, ne jamais actualiser la cible ; chercher la dernière position au maximum 60 ticks. Veille au-delà ou dès arrivée à cette position.
5. Pour suivre, cap = atan2(dx,dz), vitesse bornée par la distance restant avant la zone d'arrêt. Tester un court segment (environ 0,23 m à vitesse nominale) droit devant. Si refus, essayer ±45°, puis ±90° : un seul côté préféré et conservé 12 ticks pour limiter l'oscillation. Un contournement persistant peut ajouter une sonde : **6 maximum par décision** ; 1 pour un trajet direct libre.
6. Si tout est bloqué : vitesse 0, état blocked, délai porté à 15 ticks. Pas de saut automatique au hasard, traversée d'obstacle ou spin. Pas de recherche de chemin complet.
7. À chaque tick physique (30 Hz), limiter l'angle par la vitesse de rotation ; avancer seulement si écart ≤ 45°. Clamp du déplacement à la cible/zone d'arrêt **au tick physique**, même si la décision est ancienne. On ne touche jamais au déplacement de R-01.

## 3. Raccordement du monde — lot suivant

### Source unique des positions

Les routes d'AGI-R sont des clips générés dans `src/content/route-clips.ts`. Un clip décrit une trajectoire connue ; ne pas le régénérer à 5 Hz pour suivre une cible mobile. Dans `src/content/mobile-robots.ts`, ajouter plus tard le modèle à la liste robot mobile pour les patrouilles (sans rides). Les modes doivent avoir **un seul propriétaire** des coordonnées :

| Mode | Propriétaire de la position |
|---|---|
| Immobile / décor | Entité placée |
| Patrouille route | AnimationEngine, route-clips |
| Suivi / retour au domicile | Contrôleur runtime slime, position résolue par World |
| Saut en patrouille | Clip additif existant, après vraie validation de collision |
| Saut en suivi / retour | Contrôleur runtime, même profil que le clip, pas de clip appliqué en parallèle |

Pas de motion.offset dans deux systèmes à la fois. Ne pas commuter automatiquement entre route et suivi dans V1 ; si nécessaire en V2, transférer explicitement la dernière position résolue entre propriétaires, sans téléportation. Le signal de retour rejoint la position d'origine comme nouvelle cible fixe avec le même steering borné ; il ne fait pas position = spawn. Cette cible fixe est à implémenter dans le host / un prochain noyau partagé, pas déjà disponible dans updateSlimeSteering.

### Module `src/runtime/slimes.ts` à créer

Un seul gestionnaire de famille par World, liste d'états préparée au chargement, par ID stable. État : position effective, yaw, sol actuel, steerer, états de réaction, phase/heure de saut, ticks de cooldown, commandes précédentes. Pas d'Object3D, pas de matériaux, pas de timer JS. Statut de saut calculé sur le mouvement confirmé. Scratch et tableaux de poses réutilisés ; un état par entité, pas une classe de physique/animation par boule. Déplacement partiel bloqué compte comme déplacement réel pour la chenille.

- `src/runtime/families.ts` : ajouter type/loader/nom slime et détection de comportement actif dans familiesOf ; les familles attendent avant la première salle (pas de jeu lancé sans mécanisme). `families-all.ts` : enregistrement pour tests/benchs. Décor immobile et niveau sans slime ne doivent pas charger le contrôleur. `src/content/level-needs.ts` : permettre détection du lot visuel après validation ; deux chargements distincts possible (rendu et gameplay).
- `src/runtime/world.ts` : ajouter host et scan des acteurs avec model stable, sans coupler au rendu ; intégrer dans position(entity,values,out) la pose résolue avant de retourner la position statique et préserver le contrat out/scratch. Examiner les caches still, placed, movingBodies, animatedBodies, where(), les collisionBodies/layers, ombres, lumière, capteurs, plaques, et contacts. Une boule mobile ne doit jamais être classée statique. Comparer les ordres de priorité existants (montage, gripper, bloc, animation) ; exclure les combinaisons incompatibles dès validation. En V1 pas de gripper, pas de mount/grippable, ni déplacement via tapis/ascenseur sans test dédié.
- Dans World.step, une étape unique déterministe, après animations, élévateurs, convoyeurs et blocs, avant le déplacement du joueur (choix proposé, à valider avec les collisions de R-01). L'IA lit la position et les signaux du tick déjà résolu ; le déplacement de R-01 lit les nouvelles poses des boules. Les sorties de réaction sont traitées **après** résolution des mouvements et des contacts : un seul lot de commitOutputs si changement effectif ; suivre le garde-boucle et l'ordre du bus existants. Éviter la reevaluation optique globale pour chaque boule : regrouper les changements géométriques en un passage conforme aux mécanismes concernés ; ne pas désactiver les indices optiques.
- Les méthodes actuelles World.step(x,z,...), collides(x,z,...) et canStand sont celles de **R-01** ; ne pas les appeler pour un slime (position, taille, inclinaison et traction du joueur). Créer un host générique dédié qui réemploie les tests de boîte et de support existants.

### Collision/terrain : obligation avant activation

World.obstruction(start,end,margin,ignored?,layer) parcourt la couche de collision et renvoie la fraction claire. Utiliser uniquement pour la détection (couche opaque ou règle de visibilité de niveau ; ignorer le propre ID) : ce n'est pas un balayage de volume complet. La vue de l'œil est proche du centre, pas de dépendance au champ de la caméra.

Pour canAdvance et le mouvement effectif, s'appuyer sur `src/runtime/mesh-registry.ts` (couches robot, ground, slopes), collisionBodies / worldBox dans `src/content/collision-bodies.ts`, `src/core/segment.ts` et `src/runtime/terrain.ts` (groundContact/groundAt, rampTop). Donner la boîte réelle entière (0,7 m nominal, vérifiée selon la taille posée) ; exclure uniquement la boule elle-même, tester volumes dynamiques correctement résolus, plafond, bords, autres boules et R-01. Privilégier la même boîte non tournée que les autres robots mobiles ; la déformation visuelle ne change pas la physique. Une boîte conservatrice vaut mieux qu'un nouveau moteur de collision sphérique, sauf besoin prouvé.

**Le host animationHost.blocked actuel teste le joueur/rider et les push-blocks, pas systématiquement toutes les parois statiques.** Le compléter dans un lot qualifié ou créer un test de trajectoire slime isolé ; ne pas prétendre que le clip existant supprime la traversée de murs. Quand la boule rencontre un mur avancer au maximum sur la partie validée (axe X puis Z, ordre déterministe) ; ne jamais appliquer un saut de position parce que la vue est libre. À 1,15 m/s : ~3,8 cm/tick. À vitesse plus élevée, balayage continu ou sous-pas de déplacement ≤ 4 cm pour éviter le tunneling. Sol : vérifier le support final, la différence de hauteur et les zones de trou explicites (groundAt peut retourner BASE_FLOOR, ce n'est pas un test de fosse). Si un obstacle apparaît, collision réelle l'emporte sur une sonde périmée.

Séparation des boules : tests sur leurs boîtes dans un index local de proximité seulement si on mesure le besoin (voir budget). Ne pas faire toutes les paires N×N ; V1 recommander 1–8 slimes, stress à 32/128 différent du gameplay. Ordre stable par liste/ID pour reproductibilité ; mesure et validation des blocages dans les passages étroits. Ne pas pousser R-01, ni les caisses, ni les autres boules au départ. En contact avec R-01, s'arrêter à la limite du volume, et émettre le signal contact seulement si le host confirme le contact réel ou un seuil de proximité de contact avec hystérésis (p.ex. entrée ≤ 2 cm de la surface, sortie > 5 cm). Ne pas attendre un chevauchement physique que le rejet de mouvement empêche. Distinguer « joueur proche » (distance d'observation) de « contact ».

### Sauts commandés puis autonomes

Réutiliser `src/content/slime-jump.ts` (profils analytiques et makeSlimeJumpClip pour route). En suivi, le host avancera la phase avec le tick 30 Hz et résoudra la hauteur au lieu de cumuler le clip additionnel. Une commande de saut accepte seulement : activé, profil autorisé, support stable, saut précédent terminé, délai de récupération (proposer 6 ticks), trajectoire libre avec marge, atterrissage possible. Les petites marches doivent laisser une marge sous 17,5 cm ; pour grand saut, 85 cm est l'apex et non la hauteur de marche franchissable. Tester portée horizontale, volume complet à l'apex et zone d'atterrissage. Si bloqué pendant le saut, arrêter/refuser la composante interdite et poser sur support autorisé sans traverser (ne pas rattraper une phase de clip en téléportant). L'état de saut suit la phase réellement acceptée. V1 : commandes par signal et pas de saut autonome. V2 : tentative petit saut uniquement après blocage confirmé près d'une marche compatible ; grand saut uniquement si profil explicitement activé et prévalidation de la trajectoire ; cooldown et limite de tentatives. Pas de poursuite d'un joueur d'un étage à l'autre.

## 4. Automatiser, Lab, sauvegarde

### Interface logique sans refondre le graphe

`src/content/room.ts` contient le schéma strict et une **seule sortie par mécanisme** dans ports et room.links.from (pas de sourcePort). Ne pas inventer cinq sorties sur un seul objet, ni des IDs virtuels qui n'existent pas dans room.entities. Proposition :

- Champ optionnel entity.slime pour le robot physique (mode: follow, réglages bornés et flags de saut), absent dans les anciennes salles/versions. Ne pas utiliser un mechanism physique sur la boule de patrouille : la validation de route actuelle exige un solide sans mechanism. Définir ID d'asset et champ exacts avec l'auteur au moment du raccordement.
- Un nœud logique sans collider ni rendu slime-control (référence ID du slime) pour les entrées booléennes enable, small-jump, big-jump, return-home. Enable est un niveau ; les trois actions sont des fronts montants. Valeur maintenue pendant désactivation/restauration ne relance pas le saut, commandes simultanées : retour > grand > petit ; les perdantes sont consommées, pas de file. Refus de saut par le monde ne relance pas en boucle. Initialiser levels avec les entrées courantes lors du chargement. V1 garder un seul nœud de commande par cible ; le nœud est facultatif. Pour la patrouille, les routes et leurs clips continuent leurs propres entrées existantes.
- Nœud capteur slime-state (réf. slime + choix detected/near/blocked/jumping/contact), **une sortie booléenne** chacun. Seulement créer les capteurs demandés par l'auteur. À chaque tick, lire updateSlimeStatus après collision et comparer les bits ; mettre à jour uniquement les capteurs dépendant des bits modifiés, commitOutputs groupé. Les réactions existantes se branchent sur un changement de signal (world-events.ts) ; utiliser les réactions ou messages existants pour audio, porte, alarme, objectif, conséquence sur R-01. Pas d'événement spécial à chaque frame, ni multiplication des nœuds auxiliaires invisibles. Le signal detected peut avoir la latence de la décision (0,2–0,5 s sous charge), le contact lit le mouvement réel au tick.

Fichiers de raccordement : `room.ts` (zod, ports, vérification références), `room-migrations.ts`/`schema-version.ts` selon les règles de compatibilité, `mechanism-traits.ts`, `mechanism-fields.ts`, `mechanism-summary.ts`, catalogue logique `lab-catalog.ts` ; `runtime/signals.ts`, `runtime/reactions.ts`, `world.ts` pour lecture/écriture des entrées/sorties. UI : `src/apps/automation-editor/object-ports.ts`, `port-description.ts`, index logique et panneaux de réaction existants ; inspecteur choisir le slime cible et l'état/action, validation de référence lors de suppression, duplication et import. Les fichiers de mécanismes ont des tables exhaustives : compiler après changement, pas de cast TypeScript pour masquer une case manquante. Les nouveaux nœuds sont des propositions d'intégration, pas des types déjà enregistrés dans la branche.

### Visuel

Reprendre SlimeBatch et updateSlimePose du lot précédent. Un lot par salle/LOD, pas un Mesh par boule. L'appelant renseigne centre résolu, yaw, déplacement confirmé signé (accumuler depuis dernière pose rendue, même si plusieurs ticks), cue/horloge de saut, diamètre projeté, visibilité. Pas de second déplacement Y, pas de rotation continue de la coque : seule la chenille défile. Les yeux distants dorment, mais une énigme qui en dépend exige forceDetail. Ajouter les IDs au catalogue et lazy decor-lot, le picking avec un proxy stable ; ne jamais utiliser instanceId comme ID d'entité. Ne pas déduire « joueur détecté » de la direction affichée des pupilles.

### Persistance

`src/runtime/world-snapshot.ts` utilise une structure JSON versionnée et dérive les signaux/visuels lors du restore. Enregistrer seulement les états logiques nécessaires à la continuité (positions/yaw, propriétaire de mouvement, temps/tick de dernière vue, cible connue, mode, horloge/cooldown de saut, niveau précédent des actions pour éviter un double saut). Si l'ordre de scheduler et le détour affectent la simulation, les conserver ou les reconstruire de façon déterministe. Pas de texture, matrices, LOD, buffer ou valeurs de rendu dans les snapshots. Champ facultatif/absent sans slime, anciens snapshots lisibles. Vérifier rollback, checkpoint, entrée/sortie de salle et changement de niveau. Un slime inactif ne reçoit pas de mouvement tant que son signal enable reste faux.

## 5. Low-resource : budget et scheduling concret

- 30 Hz fixe pour collision, contacts, lecture des commandes et logique autoritaire ; 20 FPS nominal / 30 max pour l'affichage, jamais l'horloge d'IA liée à requestAnimationFrame.
- 5 Hz décision des acteurs actifs, 2 Hz veille proche/blocage, 1 Hz veille éloignée. Un offset stable hash(ID) répartit initialisation et réactivation. Liste des slimes active construite une seule fois à l'entrée de salle ; skip aucun slime, skip disabled, pas de filter/map, tri ou nouvelle closure par tick.
- Brancher lors du raccordement au gestionnaire le round-robin de décisions dues déjà préparé (runSlimeDecisionBudget), **maximum 8 décisions/tick** en profil low-spec, donc 8 LOS au plus et 48 sondes courtes théoriques au plus. Réserver la décision complète avant admission : si le budget est épuisé, ne pas renvoyer « obstacle » fictif en milieu de décision ; laisser dueTick en attente pour la prochaine tranche, vitesse conservatrice/arrêt si l'intention expire (> 0,5 s, le host définit ce TTL). Rotation de l'ordre dès le prochain tick afin que tous progressent ; une action commandée urgente via Automatiser n'est pas bloqué arbitrairement par le budget de décisions de suivi. Les validations des sauts restent synchronisées au tick ; limiter séparément les nouvelles demandes de saut par salle si nécessaire et rendre le refus explicite plutôt qu'une téléportation.
- Les collisions restent à 30 Hz même hors champ ; ne jamais désactiver une collision/pression de plaque/indice pour gagner quelques FPS. On peut suspendre le rendu et certains regards. Pour une salle réellement inactive, respecter la politique World existante (pas de simulation invisible parallèle) ; restaurer correctement les états.
- Préfiltrer distance au carré avant obstruction (déjà dans le noyau). Utiliser registre/liste conservatrice de corps construits une fois ; l'actuelle obstruction parcourt une couche entière : éviter de l'appeler à 30Hz. Tester coût avant d'ajouter structure spatiale ; si nécessaire une grille XZ de 1–2 m avec corps statiques précalculés, mise à jour des seuls corps mobiles qui changent de cellule, pas de navmesh, pas d'arbre dynamique ou de rebuild par image. Collision et LOS incluent toujours les corps dynamiques affectant la requête.
- Aucune mise à jour du graphe, du renderer ou son ZZFX à chaque tick si état inchangé. Audio sur départ/arrêt/saut/contact uniquement, mélanger ou limiter sons lointains ; pas de source audio permanente par boule par défaut, ne jamais supprimer un indice audio.
- Agréger dirty flags de positions/capteurs (status XOR), garder les buffers du rendu, éviter de recalculer la texture/UV/normales. Clignement/yeux au rythme visuel réduit, et une seule mise à jour par batch. Ressources et contrôleur chargés à la demande ; aucune dépendance nouvelle.
- Pas de logique d'attaque (dommages, stun, reset) inscrite dans le contrôleur. Les conséquences sont des réactions de niveau explicites, faciles à tester, respectent la progression et peuvent être désactivées.

## 6. Qualification et ordre des lots

**Lot A (cette branche)** : noyaux steering, ordonnanceur et commandes/statuts, tests purs, plan technique. Aucun raccordement de World, de mécanisme, de salle de jeu ou du Lab. Les tests ne prouvent pas les collisions.
**Lot B** : catalogue/rendu native, mode follow sur une instance isolée, World authoritative pose, host collision/ground, famille lazy. Valider sauvegarde/chargement et ancien catalogue.
**Lot C** : ports de contrôle et capteurs, Automatiser, petit/grand sauts commandés avec refus sûrs. Tester maintien haut, activation/désactivation, collisions, contact et détections cachées.
**Lot D** : salle d'essai du Complexe (partie dédiée selon coordination; la partie 99-robots-mobiles.ts actuelle n'est pas à modifier sans tester la progression), patrouille puis suivi, portes, obstacle contournable, petite marche, plafond, trou, switch, test multi-slimes. Vérifier que le joueur peut poursuivre la progression, et valider des scénarios de blocage en corridor.
**Lot E facultatif** : saut autonome conditionné, comportements additionnels, grille spatiale seulement si les résultats du bench le justifient.

Tests à exiger pour les lots B–D : monde sans slime identique (snapshot, rejouabilité, poids), contour/LOD sans effet sur gameplay, détection masquée et perte sans omniscience, aucun passage à travers murs/portes/plafonds/sol ou joueur, collisions et contact précis, aucun mouvement double route+follow, pas de base enfoncée pendant squash, sauts marche/plafond refusés ou correctement franchis, grande chute contrôlée, sauvegarde en recherche et en saut / signal maintenu, sorties de capteurs un changement max par transition, activation massive, 0/1/8/32/128 balles dans salle test, charge répartie, jamais d'IA liée à FPS, selection/export Studio et Lab, ouverture/fermeture de salles. Vérifier lint/typecheck/suite Vitest/build/budget/E2E sur checkout exact et application en jeu. Mesures 120 s × 3 sur le PC cible, 10 s chauffe, même caméra, même salle et mêmes profils, distinguer compteurs et durées effectives.

Voir [coût steering](couts/slime-reactions.md) pour les bornes calculées et compteurs à ajouter.

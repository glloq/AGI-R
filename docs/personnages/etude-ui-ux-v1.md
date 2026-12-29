# AGI-R Lab — Étude UI/UX de l'atelier Personnages V1

**29 décembre 2026 — révision de cadrage UX 1.1, proposition de conception à examiner avant implémentation.**
Base auditée : `main@09edf36286b168123fde6f3bfc382e6d60a6a7ab`.
Document contractuel : [cahier des charges V1](cahier-des-charges-v1.md). Trace des décisions et des travaux : [plan de travail](plan-de-travail.md).
Ce document le précise côté ergonomie ; il ne remplace ni ses limites techniques ni ses huit décisions validées. La [maquette HTML associée](maquette-ui-v1.html) illustre l'interface et contient des données de démonstration ; elle ne simule pas le moteur de jeu.

## 1. Objectif et besoin

L'auteur doit pouvoir répondre à cinq questions depuis une fiche : **qui est ce personnage ? que perçoit-il ? comment bouge-t-il ? que décide-t-il ? pourquoi a-t-il réagi ainsi ?** Et faire le lien vers la salle, le modèle, le geste, le son, le dialogue ou la réaction sans perdre son contexte.

La spécificité d'AGI-R est que les personnages ne sont pas tous humanoïdes : R-01 (joueur), guichets stationnaires, animaux robotiques, aspirateurs, AGV, AGV porte-palette, transpalettes, drones, créatures et futurs modèles mécaniques. Une interface centrée exclusivement sur le squelette humanoïde, la cinématique ou un arbre d'intelligence artificielle serait mal adaptée.

| Besoin | Parcours par défaut | Parcours expert |
|---|---|---|
| Réutiliser un personnage | Choisir un modèle / une instance, voir ce qu'il sait faire | Copier un comportement avec remappage et validation des références |
| Configurer une réaction | Choisir « Quand… » puis « Faire… » | Conditions de garde, événements, temporisations, priorités et états |
| Régler ses mouvements | Cliquer partie du corps ou groupe fonctionnel, essayer un geste | Inspecter chaque canal, priorité réelle, limites, clip exact et retour à la base |
| Déplacer un PNJ | Régler son trajet, suivre, attendre, revenir, selon capacités | Tracé existant, obstacles, objectifs, transport, modes particuliers |
| Régler R-01 | Choisir une forme, modifier la conduite, essayer | Héritage commun / forme, paramètres effectifs, suspension et diagnostic |
| Comprendre un échec | Lire « Pourquoi ? », ouvrir le champ ou la règle impliquée | État, événement, garde, obstacle, propriétaire du canal, coût |
| Créer/modifier le geste lui-même | Sélectionner un clip compatible, l'ouvrir dans Animer | Éditer clés, interpolation et séquence dans Animer |

Les réglages courants doivent être accessibles sans dessiner de nœud, sans écrire de script et sans quitter l'atelier. Un changement de nom (« hostile », « en alerte ») n'est jamais assimilé à une nouvelle action de gameplay.

## 2. Benchmark documentaire : quels principes reprendre ?

Comparaison fonctionnelle de documentations officielles, non un test utilisateur mesuré ni un classement universel des logiciels. Aucun écran propriétaire n'est reproduit à l'identique. La préférence est établie relativement à AGI-R : peu de données, édition de mécanismes low-poly, apprentissage rapide et respect du Lab.

| Référence | Point fort observé | Transposition AGI-R | À ne pas reprendre en V1 |
|---|---|---|---|
| Unity Animator [1] [2] | États d'animation, transitions inspectables, paramètres, groupes du corps | Carte de geste, inspecteur contextualisé et matrice des canaux effectivement contrôlés | Un second Animator, éditeur complet de Blend Trees ou masques de squelette nouveaux |
| Unity Behavior [3] | Actions / détection / décisions en éléments lisibles, logique réutilisable, état visible au test | Éditeur en phrases et états ; sélection de blocs existants ; modèles copiables | Arbre de comportement et sous-graphes exécutables supplémentaires ; code C# |
| Unreal StateTree [4] | États, conditions, tâches et transitions identifiables ; logique par état | Une fiche d'état, un bloc d'entrée Orchestrer, sorties listées et sélectionnables | États hiérarchiques, tâches simultanées par niveau, architecture hybride complète |
| Unreal Control Rig [5] | Hiérarchie des articulations, sélection dans la vue, détails et limites visibles | Sélection d'un groupe mécanique ou d'une articulation, valeurs/limites du rig et aperçu | Éditeur de rig, graphes de calcul IK ou contraintes universelles dans Personnages |
| Unreal AI Debugging [6] | Visualisation perception, navigation, état et valeurs lors du jeu | Superpositions à la demande et journal expliquant le dernier changement d'état | Outils complexes de planification, navmesh ou moteur de requêtes supplémentaire |
| Godot AnimationTree [7] | Graphe d'états, transitions et mélanges d'animation distincts des clips | Une projection graphe optionnelle de la FSM ; durée et condition lisibles, navigation précise | Deux graphes d'exécution ou un moteur d'animation Godot embarqué |
| Blender Pose Library [8] | Catalogue de poses compatibles et aperçu ; éléments réutilisables | Bibliothèque filtrée de gestes existants, pose d'essai, lien exact vers Animer | Duplication des données de courbes, piste NLA et modélisation |
| iClone [9] | Sélection visuelle d'une partie du corps puis de la cible 3D | Choisir la partie concernée puis une cible réelle déjà prise en charge par le rig | IK, reach targets ou suivi universel nouveaux non présents dans AGI-R |
| Unreal Blend Nodes [10] | Composition additive / par partie du corps et limites dépendantes du rendu | Lire les canaux, privilégier la coexistence déjà supportée et expliquer les prises de main | Masques / poids / blending arbitraire si le rig actuel ne les supporte pas |

### Conclusion

Combiner les idées de quatre familles : **manipulation visuelle** (rig/cible), **composition des mouvements** (canaux), **décision lisible** (états et transitions), **débogage en situation réelle** (cause, contexte et effets). Ne pas copier l'organisation d'un logiciel entier.

L'innovation pertinente est le lien entre ces quatre points : cliquer une tête, voir que le regard suit le joueur, constater qu'un geste prend momentanément la main puis comprendre la réaction qui a déclenché ce geste.

## 3. Page dédiée et structure de navigation

Une véritable page interne du Lab, **comme Meshs et Sons**, et non un onglet secondaire de l'inspecteur de Construire. Conserver la barre globale (nom du niveau, fichiers, annuler/rétablir, Tester, ateliers). Un seul atelier actif. Un seul canvas WebGL vivant, rendu par le système existant, pas de fenêtre navigateur indépendante. Le dock Personnages reprend `threeColumns`, les splitters et `data-atelier-keys`. L'historique est celui du niveau (contrairement aux brouillons d'assets de Meshs).

```text
Construire | Animer | [Personnages] | Orchestrer | ZIA | Meshs | Sons
┌──────────────────────┬──────────────────────────────────┬─────────────────────┐
│ Recherche            │ Chien 02 · Hall                  │ CHIEN 02             │
│ [Niveau] [Modèles]   │ [Fiche] [Mouvements] [Réactions] │ Inspection : Regard  │
│                      │ [Diagnostic]                     │                     │
│ JOUEUR               │                                  │ Suivre R-01         │
│  R-01                │   [3D du niveau / Plan]          │ Portée (m)          │
│ HALL                 │   Trajet et rayon de perception  │ Temporisation       │
│  Chien 02       ●    │    ⌁   ◉ cible R-01              │ Limites du rig      │
│  AGV 01              │    ──→ · · ·                    │                     │
│  Slime 01            │                                  │ Source / valeur     │
│ ACCUEIL              │ [Perception] [Déplacement]       │ Voir dans Orchestrer ›
│  CLERK               │ [Gestes et regard] [Interaction] │ Ouvrir le modèle ›  │
│                      │ Liste active / aperçu / canaux   │                     │
└──────────────────────┴──────────────────────────────────┴─────────────────────┘
```

**Gauche : chercher / ajouter.** Liste des instances par pièce, R-01 épinglé, recherche, filtres relation (non classé/allié/neutre/hostile) et capacité. Onglet Modèles : répertoire des familles compatibles, présentations et gestes disponibles ; « Poser › » utilise le placement Construire, puis ouvre la vraie instance créée. Aucun second catalogue d'assets. Une seule ligne par acteur, même s'il a plusieurs capacités. État sans sélection = panorama du niveau, problèmes et liens de correction. La catégorie Joueur n'est pas une relation.

**Centre : comprendre / sélectionner / composer.** Quatre modes principaux (quatre tuiles) sur une ligne :
- **Fiche** : identité, modèle, capacité, configuration rapide, sources et liens utiles ; les interactions (voix, dialogue, utilisation, actions de jeu) y restent accessibles et peuvent aussi être sélectionnées dans Mouvements.
- **Mouvements** : sous-vues Perception, Déplacement, Gestes et regard, Interactions ; R-01 adapte ces sous-vues en Formes, Conduite, Gestes et regard, Batterie/chute. Pas de sous-vue vide ; seules les capacités pertinentes s'affichent.
- **Réactions** : moments et automatismes actuels, états et transitions, paramètres/conditions existants, blocs d'actions et règles externes. Pour R-01, moments/réactions scénarisées uniquement, sans FSM autonome.
- **Diagnostic** : validation en édition, mesures réelles et traces en test ; un état actif, raison, canaux et liens.

Les onglets sont des regroupements de travail, pas des schémas de stockage ou des modes moteur. Les destinations fines du cahier restent adressables (`overview`, `movement`, `perception`, `states`, `gestures`, `interactions`, `physics`, `diagnostic`) ; le mode parent est dérivé. Les quatre modes principaux restent stables pour éviter de perdre l'auteur.

**Droite : régler ce qui a été choisi.** En-tête acteur / type, mini-chemin de sélection (« Chien 02 › Regard » / « Chien 02 › Transition 03 »), blocs repliables avec résumé, champs, contraintes, provenance et liens. Pour les nombres : champ exact + curseur, unité dans le libellé, limites, retour au défaut si disponible. Réglages non disponibles : masqués ; fonctionnalité possible mais désactivée : préciser la condition et l'action d'activation. Ne jamais présenter comme éditable un réglage que le moteur ne lit pas.

### Gabarit et adaptation écran

- À 1366 px, cible initiale gauche ~230 px, droite ~310 px, centre flexible ; la norme du Lab impose aucune fuite horizontale, pas un nombre fixe de pixels. Ne pas imposer des minima de colonnes dont la somme dépasse l'espace après marges.
- Deux splitters accessibles au clavier, largeur mémorisée comme préférence de Lab, repli indépendant ; à petite largeur, le centre reste prioritaire, panneaux revenant à la demande, sans masquer le bouton Tester.
- Sur grand écran : vue 3D au-dessus et contenu au-dessous ; en mode Réactions mettre les cartes/graphes en premier, réduire ou replier la vue. Ne pas maintenir deux vues 3D. Sur petit écran, bascule 3D/plan/contenu plutôt que trois sous-fenêtres illisibles.
- Recherche, filtre, sous-vue et panneau ouverts mémorisés côté UI, sans sérialisation jeu. Sélection explicite distincte de l'état actif au test. `Échap` annule seulement l'outil contextuel en cours ; conserver les raccourcis du Lab, clavier rendu au jeu en test.
- Respecter `docs/103-norme-du-lab.md` : vocabulaire français, verbes d'action, « › » pour renvoi, « … » pour fenêtre, messages brefs dans les volets, danger/état jamais uniquement coloré.

## 4. Fiche du personnage : visibilité et composition modulaire

Afficher les capacités détectées par les modèles et les systèmes **réels**. Chaque capacité porte : disponible / active / non applicable, réglage principal et lien. Une fiche configurée pour une famille stationnaire n'affiche pas d'outil de déplacement. R-01 est une fiche de joueur, non une entité supplémentaire.

| Personnage | Modes de mouvement et gestes à découvrir | Réactions configurables |
|---|---|---|
| R-01 | Formes, conduite, accélération/freinage, rotation, traction, saut, boost, inertie, batterie et chute, regard/gestes compatibles | Contrôle du joueur, ordres et moments existants ; aucune décision autonome FSM |
| Chien robot | Route, compagnon, regard/tête, pattes, suivi et détour si configurés | Proximité, perte de vue, attente, suivi/retour, geste |
| CLERK | Pièces mobiles, tête/bras et gestes existants | Moments, dossier/contrôle, portes, réponses |
| Z-PET | Regard, paupières, oreilles, micro-mouvements et gestes du rig | Réveil, proximité, interaction, moments, sons/voix |
| Aspirateur | Route, vitesse, attente, détour, suivi/retour, tourelle et brosse visuelles | Ordres Courier compatibles hors transport; pas de nettoyage de jeu |
| AGV | Route, vitesse, attente, détour, R-01 dessus, suivi et charge/livraison si activés | Signal et événements/ordres Courier compatibles |
| AGV porte-palette | Même interface, limite de charge et dimensions propres, R-01 dessus | Événements/ordres selon capacité |
| Transpalette | Même interface, transport; pas de nouveau mode R-01 dessus | Événements/ordres selon capacité |
| Drone | Route ou vol existant, étages et contraintes applicables | Signaux propres à sa famille |
| Slime | Patrouille, saut, curiosité/chasse, suivi propre au moteur | Détection/perte, état et contact déjà supportés |
| Autres | Uniquement capacités déclarées par une famille/ressource reconnue | Pas de fonction inventée depuis un nom de modèle |

Relation, modèle et limites : on peut définir une relation descriptive indépendamment des réactions. Ne jamais déclencher attaque ou suivi juste en choisissant « Hostile » ou « Amical ».

### Composer les capacités, pas des moteurs

La fiche devient un catalogue de modules **déjà implémentés**. Les sections et champs sont déterminés par le registre de capacités et leurs options actives. Exemple : activer explicitement le compagnon débloque tête et détection du chien ; activer le transport existant débloque les destinations/caisse. Une option ayant des prérequis annonce ses effets avant un seul commit, avec undo. Ne pas créer de second paramètre de rayon ou vitesse pour la FSM quand il existe déjà un champ de famille.

## 5. Mouvements : séparer locomotion, perception et pose

### 5.1 Perception et cible

- Choisir une source/capacité réelle (proximité, vision, occlusion, etc.) ; choisir la cible autorisée (R-01, objet/point si le moteur le permet).
- Montrer dans la vue l'aire/cône réellement calculé, occlusion, ligne vers cible, point vu connu si disponible, et délai configurable de perte de vue. Les aides géométriques représentent la configuration en édition, les valeurs dynamiques exclusivement en test. Pas de fausse précision sur un moteur qui ne fournit pas un cône.
- Distinguer « détecter » de « tourner les yeux/la tête » et de « suivre physiquement ». Une réaction peut faire l'un sans l'autre.
- Réglage du regard : mode et cible pris en charge, contraintes mécaniques, orientation actuelle, comportement de reprise. Si le système ne dispose que d'un axe de tête, ne pas exposer yeux indépendants, poids IK ni angles fictifs.

### 5.2 Déplacement

- Cartes de mouvements disponibles : fixe / trajet / suivi / retour / transport / autres selon famille ; n'afficher que les modes et ordres actuels.
- En centre : vue 3D ou plan, points numérotés et prochain point, sens et position dans la pièce ; réutiliser l'outil de trajectoire d'objet existant (`way-tool.ts` / `wayTracing` depuis `movementSection`, et non le traceur décor `route-tool.ts`) et ses sélecteurs, pas un nouveau format. Si l'outil doit vivre dans Construire, ouverture ciblée et retour contextuel.
- Inspecteur : vitesse, attente, sens, contournement, destination, distance de suivi, arrêt et retour selon champs réels.
- En test : vitesse réellement parcourue, objectif réel, action refusée et raison si disponible ; aucun moteur de cheminement/universel nouveau.

### 5.2.1 Vue spécialisée robots mobiles (révision 1.1)

L'aspirateur et l'AGV sont les deux premiers cas de recette UI. Lorsqu'un robot sans squelette complexe est choisi, la page **Mouvements** donne la priorité au trajet et à la tâche, plutôt qu'à un éditeur d'articulations. Le chien et R-01 suivent pour la coordination de canaux et la physique. Un modèle immobile garde sa fiche sans faux déplacement.

```text
Personnages / Aspirateur 01
┌────────────────────┬───────────────────────────────────┬─────────────────────┐
│ Recherche          │ Mouvements                        │ Inspecteur          │
│ Filtre: Mobiles    │ Déplacement | Suivre et porter    │ Trajet              │
│                    │ Mouvements du modèle | Interactions│                    │
│ Hall               │ [À l'arrêt] [Tout seul] [Signal]  │ Vitesse   0,3 m/s   │
│  Aspirateur 01     │                       P3←──P2     │ Attente / circuit   │
│  Chien 02          │                       │     ↑     │ Détour au plus 4 m  │
│  Drone 01          │                       P4  D→P1    │                     │
│ Logistique        │ Plan nominal · départ D           │ Point: X / Y / Z    │
│  AGV 01            │ [Ajouter] [Tracer un point]       │ Vitesse du segment  │
│  AGV palette 01    │ P1  X Y Z  vitesse / attente      │ Attente / signal    │
│  Transpalette 01   │ P2  X Y Z  vitesse / attente      │ Liens ateliers ›    │
└────────────────────┴───────────────────────────────────┴─────────────────────┘
```

Le plan affiche les points relatifs à la position de départ; le départ implicite D n'est pas compté dans les 12 points. Un clic sur un point ouvre ses coordonnées et paramètres du segment dans l'inspecteur. Ajouter/retirer, tracer (ou renvoi vers l'existant), hériter de la vitesse ou de l'attente commune, circuit et source du signal : aucun nouveau format et aucun moteur de trajectoire supplémentaire. Ne pas détruire une configuration lors d'un changement d'onglet. Distinguer tracé nominal et déplacement réellement mesuré. Les maquettes affichent des silhouettes illustratives, non les assets 3D ni une simulation de collision. Dans le Lab, une seule vue centrale, 3D/plan selon APIs et outils disponibles.

Les champs ci-dessous proviennent du code existant; toutes les valeurs normatives et limites sont détaillées dans [cahier des charges §5.1](cahier-des-charges-v1.md#51-robots-mobiles--profil-spécialisé-obligatoire-motricité-mutualisée).

| Bloc UI | Aspirateur | AGV et porte-palette | Transpalette |
|---|---|---|---|
| Déplacement | Arrêt, cycle, signal, points, vitesse, attentes, circuit, détour | Idem + R-01 dessus si rides | Idem aspirateur |
| Suivre et porter | Rien, suit R-01, sur demande; distance et vitesse hors trajet | Idem + porte caisse, caisse compatible, lieu de dépose | Idem AGV, sans R-01 dessus |
| Mouvements du modèle | Corps, tourelle et brosse du rig existant | Corps, roues; charge contrôlée par gameplay | Corps / locomotion selon rig; charge gameplay |
| Réactions | Automatismes de route et tâches; ordres follow/stay/return et événements Courier compatibles si activés | Idem, plus carry/drop et événements de charge si actives | Idem selon capacité réelle |
| Diagnostic | Trajet / blocage / détour, route ou Courier propriétaire | Idem + statut et refus caisse, attente ascenseur | Idem selon capacité réelle |

L'aspirateur dispose d'une brosse/tourelle animées, non d'une fonction nettoyage ou cartographie de jeu. Aucun faux capteur de détection ou réglage d'œil libre. Le panneau ne transforme pas les 120°/s du modèle en champ physique modifiable. L'AGV utilise `mobileRobot.load` et les filtres existants : 80 kg et 0,8 m pour l'AGV, 300 kg et 1,3 m pour AGV porte-palette/transpalette. Le plan ne déduit pas la navigabilité d'un trajet dessiné. Les chaînes de production et le passage dans les ascenseurs restent soumis aux contraintes déjà implémentées.

**Trois parcours à privilégier ; sans graphe obligatoire :**
1. Aspirateur décoratif mobile : sélectionner, choisir cycle → tracer points → définir vitesse/attentes → choisir arrêt ou détour → tester. Pas de FSM ni Courier requis.
2. Aspirateur companion non articulé : garder trajet ou aucun, activer explicitement Suivre R-01 / Sur demande, créer une règle existante follow/stay/return ; le diagnostic distingue Courier et trajet. Une perte de chemin Courier n'est pas un événement « obstacle vu » du trajet.
3. AGV logistique : trajet ou attente, activer Courier sur demande, choisir caisse/dépose, lier un signal, tester prise/dépose/retour; une FSM est optionnelle pour décider quand envoyer ces ordres. Aucune duplication des actions de transport dans Personnages.

Le modèle de liste à gauche filtre par famille (mobiles/articulés/joueur), relation et pièce; le groupe logistique évite de mélanger les variantes. Dans la vraie UI, les pièces proviennent du niveau (pas de groupe fixe artificiel). Le profil du modèle est toujours déterminé par le registre et non par un filtre ou un nom affiché.

**Maquette V1.1 :** les 10 acteurs exemples sont sélectionnables; plan nominal cliquable, ajout et retrait de points, surcharges de vitesse/attente, modes de trajet et de tâche illustrés, filtres famille, silhouettes distinctes, inspecteur adapté, bibliothèque et liens contextualisés. Les changements sont locaux et ne peuvent pas lancer de test réel ni écrire Room. Les modèles et parcours sont des exemples de conception et non des résultats de validation moteur.

### 5.3 Gestes, articulations et « mix » des mouvements

Le concept essentiel est la **matrice des canaux**, qui répond à la question « qui pilote cette partie du personnage ? ». Chaque ligne représente un groupe fonctionnel, choisi visuellement dans la vue ou par arborescence générée par le rig. L'inspecteur se met à jour pour cette sélection. La matrice montre les capacités compatibles et le propriétaire prévu / réellement actif (selon mode). La colonne « Prise de main » n'est pas un contrôle de poids si le moteur ne le supporte pas.

| Canal | Base (exemple chien robot) | Prise de main possible | Retour / observation |
|---|---|---|---|
| Corps / position | Trajet / suivi | Ordre ou séquence selon moteur | Respect de la physique, un seul propriétaire |
| Pattes | Marche procédurale | Geste des pattes | Suspension et reprise explicitement gérées |
| Tête / yeux | Regard vers cible | Geste local | Restitution au regard selon rig |
| Posture | Rig / appuis | Geste compatible | Limites et retour à la base |
| Bras / pinces / charge | Moteur de prise si présent | Geste compatible | Autorité gameplay sur la charge |
| Paupières / oreilles | Expression si présente | Geste local | Ne pas interrompre la marche sans raison |
| Voix / son | Moments / Sons / ZIA | Geste ou règle | Garder les sons associés |

En sélectionnant une articulation : nom, axe (R/T, local), plage mécanique fournie par le rig, position réelle si observable, propriétaires, geste en cours, bouton Recentrer, « Ouvrir dans Meshs › » pour modèle/pivots, « Modifier le geste › » dans Animer. La possibilité de déplacer manuellement un axe pour un aperçu doit utiliser une API d'aperçu existante et rester provisoire ; sans cette API, l'articulation reste inspectable et l'édition de ses clés s'effectue dans Animer. Ne pas écrire la pose de test dans les coordonnées de l'objet.

**Bibliothèque de gestes compatible :** liste / catégories / recherche ; sélectionner, écouter/prévisualiser avec les mécanismes existants ; montrer durée, parties touchées si connues, référence exacte, création/édition dans Animer. Pas de timeline complète dans Personnages. Une mini-progression temporelle de lecture peut être affichée par l'API de preview existante. Pas de capture vidéo ni de duplicata des courbes.

**Coexistence dans la V1 :** conserver le comportement procédural et les gestes actuels ; le diagnostic doit prouver marché + regarde, puis geste prenant la tête ou les pattes, puis reprise. Respecter l'arbitrage réel du rig. Si un modèle ne sait pas isoler un canal ou mélanger deux gestes, afficher la limite. Le cahier impose la coordination légère et les retours corrects sur familles testées, pas un nouveau mélangeur générique. Des masques personnalisés, des poids continus/additifs, des Blend Trees, l'IK et la sélection de cibles universelle sont des capacités futures distinctes, à étudier après V1, sans boutons inertes ni promesse non testée.

## 6. Réactions : partir du langage de l'auteur

Deux parcours complémentaires, sur les mêmes données et sans doublon :

### Niveau simple — les moments et la logique existante

Une carte par moment/capacité : « Quand R-01 s'approche → jouer un geste », « Quand le robot livre → exécuter une réaction ». Employer les sélecteurs de déclencheur et d'action déjà présents (vocabulaire Orchestrer et `momentChoice` / `setMoment`). Si le moment correspond à plusieurs règles ou à une règle complexe, afficher « N règles, ouvrir dans Orchestrer › » au lieu de les remplacer silencieusement. La FSM est facultative par instance, y compris si un PNJ possède déjà un moteur de suivi.

### Niveau avancé — états

Vue initiale **Liste**, vue complémentaire **Schéma**. La liste est un outil d'édition à part entière, et le schéma est la projection du même ensemble d'IDs, transitions et blocs, pas un deuxième automate. La V1 peut livrer le schéma en consultation cliquable, la liste restant l'éditeur complet. L'auteur n'a pas besoin de placer librement des nœuds ni d'ajuster des connecteurs.

```text
[États] [Schéma] [Règles liées]                 + État

  ● Patrouille       INITIAL
    À l'entrée : [Reprendre le trajet ›]
    Quand R-01 arrive                    → Accompagne         [Modifier]
    + Transition

  ◉ Accompagne
    À l'entrée : [Geste + demande de suivi ›]
    Quand le robot rejoint R-01         → Proche              [Modifier]

    ⊙ Proche
    À l'entrée : [Aucune action — conserve ce qui est en cours]
    [Condition de perte / délai configuré selon moteur] → Retour

  ↶ Retour
    À l'entrée : [Retour au trajet ›]
    Quand le robot revient              → Patrouille
```

La zone droite sélectionne **un état ou une transition**, un seul inspecteur, pas de formulaire modal par règle.

| Sélection | Réglages / actions |
|---|---|
| État | Nom, état initial, bloc d'entrée (associer/créer/ouvrir), transitions sortantes ; supprimer avec confirmation des références |
| Transition | De / vers, déclencheur typé (événement **de l'acteur**, condition ou durée), condition optionnelle/obligatoire selon type, délai, priorité 0–100, aperçus de phrase et validation |
| Bloc | Liste ou résumé des actions, commande compatible, lien vers réaction exacte, condition/once/relance effectivement appliqués |
| Réaction externe | Source, acteur ciblé, ordre ou condition, renvoi Orchestrer ; pas de copie |
| Conflit | Acteurs et règle/clip concernés, nature du conflit, éventuelle action de correction | 

Règles de vérité : priorité élevée d'abord, égalité dans l'ordre stocké, transition unique par tick, aucune transition vers soi, pas d'arrêt implicite des actions asynchrones en sortant d'état, pas de commande autonome de R-01. Tous les événements et les ordres choisis doivent correspondre aux capacités réelles. Un état sans action ne change pas mécaniquement la navigation, l'animation ou le regard. Les champs non applicables (par ex. mélange d'animation sur une transition FSM de décision) n'existent pas dans l'UI.

L'interface explique la différence entre les trois niveaux : **état** = contexte de décision ; **réaction** = suite de commandes ; **geste** = mouvement sur un rig. Chaque entrée d'état peut appeler un bloc Orchestrer (pas de déclencheur propre), chaque geste reste un clip Animer. Rendre visibles toutes les réactions intégrées et les états dans Orchestrer, avec filtre et liens de retour.

### Modèles de comportement copiables

Exemples proposés : compagnon qui attend, patrouilleur, transporteur, guichet interactif, sentinelle selon capacité. Ils sont des configurations à copier, pas des modes opaques. Avant application : modèle requis, paramètres activés, nombre d'états/réactions créés, références à remapper, prérequis manquants. Appliquer en un commit. Pas de bibliothèque de comportement persistante globale ni d'héritage vivant obligatoire en V1. Peut être ajouté plus tard sans modifier les contrats d'action.

## 7. Spécificité R-01 : réglage de la conduite

Même gabarit et même inspecteur, mais sections spécialisées. Ne pas introduire de profil physique global du Lab : c'est une donnée facultative par niveau, avec résolution du profil prévu par le cahier.

- Vue de sélection `Commun | Compact | Tête levée | Humanoïde` (libellés à aligner sur les modes exacts du code). Formes autorisées visuellement distinguées ; on peut consulter leur configuration sans les activer dans le gameplay ni donner une capacité inutilisable.
- Groupes : conduite (vitesse, accélération, frein relâché, rotation), adhérence/dérive/pente, boost, saut, suspension/inertie visuelle ; accès existants taille, formes/capacités, départ, batterie, chute, gestes et regard.
- Chaque champ affiche la valeur effective et l'origine (origine moteur → commun → surcharge forme), unité et remise au défaut. Distinguer réinitialiser ce champ, cette forme et tout le profil. Ne pas modifier par erreur les autres formes.
- Vue centre : profil de conduite et aides de visualisation; en test réel, vitesse/temps d'accélération, distance de freinage, rotation, charge et conditions. Les indicateurs ne sont pas des prédictions présentées comme mesures. Comparaison avant/après possible sur le même trajet de test après redémarrage si instrumenté.
- Rappel : effet potentiel sur les énigmes, performances et accessibilité des passages. La géométrie des collisions, les courses mécaniques et les paramètres globaux non prévus au cahier restent gérés par leurs propriétaires.

## 8. Diagnostic : tester et comprendre

Un outil de contrôle qualité, avec deux états sans ambiguïté :

| En édition | En test avec le vrai moteur |
|---|---|
| Contrats, valeurs configurées, schéma, références, limites, `levelReview` | Valeurs effectives, état actif, vraie cible, dernière transition et son motif |
| Voir aire théorique, tracé, pose de repos, clip en aperçu si disponible | Voir perception/navigation effectivement observées, propriétaires et refus |
| Modifier les valeurs et enregistrer avec undo | Lecture, inspection et interactions réelles uniquement |
| Ouvrir la règle ou le clip exact | Revenir en édition sur la même cible et l'élément à corriger |

Le bouton global Tester continue de piloter le Lab et rend le clavier à R-01. Les informations diagnostiques doivent rester accessibles dans le mode test selon la mécanique existante (panneau/overlay repliable), sans gêner le jeu. Afficher l'absence de signal réel plutôt que d'inférer des valeurs. Le test isolé et l'injection artificielle d'événements ne sont pas nécessaires à V1 : le scénario se joue dans le vrai niveau. Si un futur outil d'injection est retenu, il est explicitement distingué du test normal, ne touche jamais un Room sauvegardé et ne valide pas à lui seul le comportement réel.

Informations utiles : état courant/temps, dernier événement, condition vraie/fausse, priorité, action entrée exécutée/refusée, cible, point du trajet, visibilité et propriétaire par canal si instrumentés, coût séparé du rendu. Journal circulaire de 32, lecture à 2 Hz par défaut, aucun travail caché lorsque fermé conformément au cahier. « Pourquoi ? » doit utiliser les raisons instrumentées ou préciser « non observé », pas reconstituer une fausse causalité. Retour Éditer avec filtre, acteur, état/transition et sous-vue.

## 9. Intégration dans le Lab et modèle modulaire

### Réemploi des écrans et composants

| Système actuel | Réutilisation / extension ciblée |
|---|---|
| `studio-shell.ts`, `lab.ts`, `lab-editing.ts` | Dock, navigation exclusive et différée, restauration et Tester |
| `panel-columns.ts`, `dom.ts`, `studio-markup`, volets existants | Trois colonnes, sélection, champ nombre + slider, boutons et état de focus |
| `src/apps/mesh-editor/index.ts` | Conventions de page, rendu partagé, cycle de vie (pas son historique asset) |
| `src/apps/sound-editor/index.ts` | Page dédiée et plan/sélection réutilisables, liens `openLogic` et Room commun |
| `sandbox-editor.ts`, `robotSelected`, `selectRobot` | Source unique, sélection identique, transactions et undo |
| `robot-settings`, sections mobile/companion/slime, `platform-panel.ts` et `way-tool.ts` | Extraire les contrôles réellement utiles ; mêmes validateurs et écritures |
| `puppets.ts`, `momentChoice` / `setMoment`, Animer | Gestes et moments compatibles, création ou édition du fichier exact, vrais clips |
| `content/level-logic.ts`, `builtinBehaviours`, `levelReview`, `openLogic` | Même logique visible, mêmes diagnostics, navigation par IDs |
| `runtime/families.ts`, `Reactions`, moteurs spécialisés | FSM bornée qui décide et appelle des blocs existants ; familles optionnelles, aucune simulation dupliquée |

### Interface de module proposée (illustrative, pas une API déjà présente)

```ts
type ActorRef = { kind: 'player' } | { kind: 'entity'; id: string };
type CharacterMode = 'overview' | 'movement' | 'reactions' | 'diagnostic';
// Chaque module est adaptateur UI, pas moteur ou état de jeu supplémentaire.
interface CharacterSection {
  id: string;                  // stable pour liens/focus
  mode: CharacterMode;
  group: string;
  isRelevant(context: ActorContext): boolean;
  mount(host: HTMLElement, context: ActorContext): { dispose(): void };
}
// ActorContext = ID typé + façade room/editor + capacités + navigation.
// Ne pas passer de copie mutable de Room ; relire par ID et session avant commit.
```

Le registre de capacités pur identifie famille, fonctionnalités disponibles et liens aux propriétés réelles ; la table des sections UI associe les capacités aux composants à afficher. Les composants peuvent annoter les canaux réellement concernés par un programme de geste, les sources et les paramètres effectifs, sans créer de seconde configuration persistante. Extensions futures : un nouveau capteur/rig/gestuel arrive avec ses capacités, ses champs validés, commandes, événements, overlay, diagnostic et recette ; le conteneur reste inchangé.

Contrats :
1. **Room et editor.commit** restent propriétaires. Un geste utilisateur = une étape d'annulation. Le slider prévisualise par le mécanisme existant et valide en fin de geste. Aucun brouillon Personnages concurrent.
2. **Identifiants** (acteur, état, transition, réaction, geste, partie) ; pas de dépendance aux noms UI. Joueur = `{ kind: 'player' }`, jamais pseudo-entité insérée.
3. **Sélection et liens** : étendre `openLogic` ; retour sur l'acteur, la règle/geste ou champ précis. Déplacement/suppression/copier-coller, remappage de dépendances, `levelReview` et export selon cahier.
4. **Rendu / cycle de vie** : le dock emprunte la vue existante ou le renderer en exclusivité ; détacher ressources, abonnements, listeners et overlays à la fermeture/changement. Aucun moteur de décision dans l'UI. Mode Tester garde la propriété du vrai monde.
5. **État d'édition vs exécution** : lecture de la config dans Room ; télémétrie en lecture seule issue de World ; données UI/filtres ne s'exportent pas. Le diagnostic n'est pas une source de logique.
6. **Priorité et coordination** : règles du cahier §6.5, pas de boucle de mélange ajoutée arbitrairement ; les états commandent Reactions, qui commande les moteurs existants. L'UI doit montrer la propriété réelle par canal et ses limites.
7. **Budget** : pas de dépendance lourde, pas de canvas par vignette, pas de polling continu hors diagnostic. Le code atelier reste hors bundle initial du jeu, cible 20 FPS, simulation fixe 30 Hz.

## 10. Parcours de recette UX à réaliser pendant l'implémentation

Les valeurs ci-dessous sont des objectifs de conception mesurables, non des résultats de test. Utiliser souris + clavier sur résolution 1366x768 et 1280x720, puis panneaux repliés à 900 px. Mesurer après découverte guidée ; noter détours et blocages.

| Parcours | Critère d'acceptation |
|---|---|
| Sélection aspirateur/AGV/chien depuis Construire | Une action de renvoi ; même instance et caméra cadrable ; retour sans perte de sélection |
| Tracer un aspirateur simple | Dans Mouvements, sélectionner trajet, ajouter/retirer point et régler segment/attente ; même route dans Construire et Animer ; aucune FSM obligatoire |
| Suivre / porter | Aspirateur : suivre, arrêt/retour sans caisse ; AGV : signal et charge compatible, refus explicite d'une caisse invalide ; même règle Orchestrer |
| Variantes logistiques | AGV porte-palette/transpalette : différences de charge et R-01 dessus correctes ; aucun champ de transport sur aspirateur |
| Régler regard et portée | À partir de la fiche en ≤ 2 changements de sous-vue ; moteur réellement modifié, unité et valeur visible, undo global |
| Choisir / ouvrir un geste | Geste compatible depuis Mouvements, clip exact Animer en un renvoi ; revenir au chien |
| Faire réagir au joueur | Créer/associer un moment simple sans graphe ni code, même réaction visible Orchestrer |
| Construire patrouille → suivi → retour | États et transitions depuis Liste sans manœuvre de graphe ; prérequis, bloc et conditions visibles, schéma cohérent |
| Comprendre mouvement concurrent | Observer marche + regard, interruption par geste puis reprise ou raison réelle d'impossibilité ; aucune promesse fausse pour autre rig |
| Tester une transition refusée | Dernier événement/garde/raison instrumentée ou « non observé », accès exact à la règle |
| Modifier physique R-01 | Choisir forme, changer un champ, voir valeur et provenance ; test réel, réinitialisation exacte et undo |
| Exporter/recharger | Configuration et FSM intactes, clips/cibles/blocs nécessaires conservés, état de test non persisté dans Room |
| Basculer 50 fois entre ateliers | Aucun listener/renderer cumulatif ; une seule sélection, accueil Tester fiable, pas de bandeau ou champ inaccessible |

En complément : tests de focus et de libellés, erreur/règle liée accessible clavier, sélection multiple et aucun acteur, familles statiques (navigation absente), niveaux sans FSM et anciens niveaux inchangés. Tester la cohérence des champs modifiés depuis chaque atelier. Les limites/budgets techniques et scénarios du cahier V1 restent tous obligatoires.

## 11. Ordre de réalisation et arbitrages UX à valider

Respecter les lots PERS-A à PERS-F ; commencer par une tranche interactive aspirateur + AGV (trajets et tâches, simples à valider), accès R-01, puis chien et les autres variantes via le registre. Aucun déploiement moteur de cette étude seule.

1. Socle page, listes et filtres, modes adaptés, sélection aspirateur/AGV/R-01/chien et renvois.
2. Robots mobiles d'abord : route, tâche, source, points/segments, matrice des variantes ; puis perception et gestes des personnages articulés. Tests croisés de tous les composants.
3. Éditer moments puis FSM en Liste, Schéma en projection ; événements/conditions/actions Orchestrer, réutilisation et références.
4. Physique R-01 et héritage. Lots 3 et 4 sont obligatoires en V1.
5. Diagnostic réel, instrumentation et conflits ; test de coexistence par famille.
6. Recette avec les scénarios fonctionnels, profils, export, performances.

Décisions UI proposées à revoir avec l'auteur :
- quatre modes principaux permanents au lieu de huit onglets visibles ; liens fins toujours utilisables ;
- Liste par défaut pour les états, Schéma complémentaire ; pas de graphe libre complexe comme prérequis ;
- gestes/mouvements de base et propriétaires de canaux inspectables, pas de duplication timeline/rig ;
- catégorie Modèles à gauche donnant accès au catalogue et au placement existant ;
- diagnostic contextuel dans le vrai test, pas de seconde simulation.

La maquette V1.1 sert à vérifier ces choix de parcours et la lisibilité; vérification JS hors moteur uniquement. Aucun test visuel en navigateur n'a été exécuté si le navigateur de l'environnement n'est pas disponible. Les aspects non testés sur le Lab réel (dimensions définitives, réutilisation de preview/ciblage, overlays live en Tester et saisie par famille) devront être vérifiés au lot PERS-A/B/E. La maquette n'engage pas de nouveaux champs gameplay, ne mesure pas de FPS et n'implémente aucune fonctionnalité du jeu.

## Sources

1. Unity, Animation Layers (Unity 6), https://docs.unity3d.com/6000.0/Manual/AnimationLayers.html
2. Unity, AnimatorStateTransition, https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Animations.AnimatorStateTransition.html
3. Unity, Behavior package, https://docs.unity3d.com/6000.0/Documentation/Manual/com.unity.behavior.html
4. Epic Games, StateTree Overview, https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-state-tree-in-unreal-engine
5. Epic Games, Control Rig Editor, https://dev.epicgames.com/documentation/unreal-engine/control-rig-editor-in-unreal-engine
6. Epic Games, AI Debugging, https://dev.epicgames.com/documentation/en-us/unreal-engine/ai-debugging-in-unreal-engine
7. Godot Engine, Using AnimationTree (stable), https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html
8. Blender 4.4, Pose Library, https://docs.blender.org/manual/en/4.4/animation/armatures/posing/editing/pose_library.html
9. Reallusion iClone 8, Reach Target Panel, https://manual.reallusion.com/iClone-8/Content/ENU/8.0/50-Animation/Reach_Target/Using_the_Reach_Target_Panel.htm
10. Epic Games, Animation Blueprint Blend Nodes, https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-blend-nodes-in-unreal-engine

Références internes consultées : [norme du Lab](../103-norme-du-lab.md), [cohérence du Lab](../140-coherence-du-lab.md), code des ateliers Meshs/Sons et `studio-shell` au commit de base, audit Personnages et cahier des charges.

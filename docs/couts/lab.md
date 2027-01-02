# Lab / Studio (hors budget du jeu)

- **Contenu** : `src/apps` côté Studio, page `studio/`. Pas de plafond de poids, mais l'ouverture compte (vieux PC de greg).
- **Mesuré** (2026-12-11) : Complexe dans l'éditeur, 57 shaders, ~1,2 Go RSS, plus longue tâche ≈ 1,3 s (SwiftShader) ; ouverture Éco 2,6 s, Normal 2,3 s (OP-5).
- **Déjà fait (ne pas refaire)** : OP-5 ; OP-9 (72 → 56 shaders) ; PR 111 (vignettes sans atlas : envois de 1024 px 33 → 24) ; OP-11 (vignettes gardées dans IndexedDB par build : dès la 2e visite 72 → 48 shaders, tâches longues 3,9 → 2,5-3 s) ; OP-12 (structure et affiches fixes fusionnées dans l'éditeur : Complexe 458 → 227 appels par image).
- **Atelier Sons** (SO-U1, 2026-12-12) : module à la demande, 41,3 → 43,7 ko brut (15,8 ko gz), CSS 9,3 → 9,6 ko. Les panneaux, séparateurs et largeurs gardées sont ceux du Lab : aucun code de redimensionnement ajouté. Rien à l'ouverture du Lab, rien dans le jeu.
- **Atelier Sons** (SO-U2, 2026-12-12) : arbre des sources par pièce (`planRoomGroups`, calculé une fois par état du niveau, pas à chaque dessin du plan), 43,7 → 45,9 ko brut (16,6 ko gz), CSS 9,6 → 10,3 ko.
- **Atelier Sons** (SO-U4, 2026-12-12) : types de points en couleurs et filtres cumulables. Le type de chaque source est calculé une fois par état du niveau (une table par identifiant), pas à chaque dessin du plan ; les pastilles restent des boutons DOM (une icône SVG chacune). 45,9 → 46,7 ko brut (16,9 ko gz), CSS 10,3 → 11,8 ko.
- **Atelier Sons** (SO-U5, 2026-12-12) : ligne de budget « Sons ». Le budget est recalculé une fois par état du niveau (un parcours des objets et des réactions), jamais à chaque dessin du plan ; son détail n'est construit qu'à l'ouverture du survol. 46,7 → 53,1 ko brut (19,2 ko gz), dont environ 3 ko de textes d'aide ; CSS 11,8 → 12,5 ko.
- **Atelier Sons** (SO-U3, 2026-12-12) : inspecteur par usage. Aucun calcul ajouté : les mêmes champs, rangés autrement, reconstruits comme avant à chaque changement du niveau (pas à chaque dessin du plan). 53,1 → 55,0 ko brut (19,8 ko gz), CSS 12,5 → 13,5 ko.
- **Atelier Sons** (SO-U9, 2026-12-12) : zones d'écoute. Une zone = 144 directions autour de la source, 40 pas chacune plus 5 de recherche du bord, avec la règle du jeu ; chaque direction ne questionne que les murs qu'elle croise au sol. Mesuré sur Complexe (82 murs et portes) : 5 à 7 ms par zone (Node, machine de développement). Recalcul seulement quand le niveau, la sélection, l'étage ou l'état des portes change ; un déplacement ou un zoom du plan ne change qu'une transformation SVG. Pendant un tracé de portée, une zone par changement de 10 cm. 55,0 → 59,2 ko brut (21,5 ko gz), CSS 13,5 → 14,0 ko.
- **Atelier Sons** (SO-U10, 2026-12-12) : étages et objets du plan. Une zone de plus par étage voisin pour la source choisie (5 à 7 ms chacune, seulement quand le niveau, la sélection, l'étage ou les portes changent). Les objets du plan : une liste par étage, faite une fois par état du niveau, dessinée avec le plan (un rectangle par objet, 25 au rez-de-chaussée de Complexe) et non à chaque déplacement des pastilles. 59,2 → 62,6 ko brut (22,6 ko gz), CSS 14,0 → 14,8 ko.
- **Atelier Sons** (SO-U11, 2026-12-12) : passe d'optimisation, `docs/status/2026-12-12-so-u11.md`. **Déjà fait (ne pas refaire)** : zones gardées par ce qui les forme (un volume ou un son n'en recalcule aucune ; au plus 400 gardées, moins de 2 Mo, vidées quand un mur, une porte ou une dalle change) ; plan repeint seulement si le plan, les objets, la vue ou la taille changent ; arbre, pastilles, bibliothèque, étiquettes refaits seulement si leur contenu change ; un seul dessin par clic ; taille du plan lue une fois par redimensionnement. Une zone : 5,0 → 1,4 ms (Node, Complexe, 106 obstacles). Dessin de l'atelier : 34 → 10 ms par modification, 28 → 3,5 ms par sélection (Chromium SwiftShader, serveur de développement). Plan partagé (`apps/plan/render.ts`) : murs construits gardés tant que le même plan est redessiné (glisser le plan : −55 %). Lab : un changement de son ne reconstruit plus l'objet dans la vue 3D (`apps/picture-key.ts`). 62,6 → 65,1 ko brut (23,6 ko gz), CSS inchangée. **Reste, mesuré** : avec l'atelier ouvert, les panneaux cachés de « Construire » se redessinent encore à chaque sélection (arbre de scène ≈ 20 ms) et à chaque modification (inspecteur ≈ 6 ms, tracés ≈ 3 ms).
- **Export joueur, sons** (SO-U12, 2026-12-12) : `content/sound-export.ts` retire de l'export ce que seul l'atelier lit (`soundPurpose`) et ce qui ne change rien en jeu (réglages d'un objet sans mécanisme, volume 1, son affecté à lui-même, transmission habituelle, réglages d'une source muette, variantes affectées à rien d'audible, nom des variantes). Mesuré sur Complexe : sons 319 → 264 octets, fichier 43 213 → 43 149 octets (8,3 ko gz) ; 0,04 ms par appel, aussi appelé par le budget des sons de l'atelier. Module du Lab à la demande (1,9 ko brut), absent du jeu. **Ne pas refaire** : les sons font 0,7 % du niveau exporté ; le poids est dans les objets (79 %, table dans `docs/status/2026-12-12-so-u12.md`) et le réduire demande de toucher au schéma.
- **NL-1** (2026-12-13, `docs/status/2026-12-13-nl-1.md`) : outils `tools/engine-audit/lab-open.mjs` (ouverture) et `lab-edit-cost.mjs` (gestes). Mesuré sur main 648ebb9 : 1re visite 129 JS (974 ko gz), 40 programmes, 18 tâches longues (3,2 s) ; 2e visite 28 programmes, 2,6 s de tâches longues, surtout la liaison des shaders au premier dessin. Au repos : 4,1 ms/s de script, aucun dessin. Sélection 22 ms, déplacement 15 ms de script. Code mort retiré (2 modules, 19 fonctions, 16 règles CSS).
- **NL-2** (2026-12-13) : images des portes et lampes du plan rendues en un lot (un contexte WebGL, un programme) au lieu d'un contexte par image ; matières des formes libérées en fin de lot. 1re ouverture : 40 → 29 programmes, 18 → 8 tâches longues.
- **Ne pas refaire (mesuré, gain trop faible)** : charger les familles de décor à la demande dans le Lab (≈ 130 ko gz de 1re visite seulement, < 10 ms d'exécution) ; regrouper les petites fonctions utilitaires en double (53 cas, quasi rien après gzip).
- **NL-3** (2026-12-13) : recensement des 28 programmes de la 2e visite (`docs/status/2026-12-13-nl-3.md`) : 12 matières éclairées, toutes d'un rendu voulu ; 13 aides de l'éditeur, peu coûteuses. Rien d'évitable sans changer le rendu ; compilation déjà en tâche de fond.
- **OUVERTURE-1** (2026-12-30, docs/196) : vignettes relues une fois finies par la carte graphique, tuiles d'images peintes à l'écran : gel le plus long à l'ouverture de Complexe 3,5 → 0,8 s (rendu logiciel). Ne jamais relire une toile (`toDataURL`, `getImageData`) juste après un dessin.
- **OPTIM-9** (2026-12-29, docs/236) : vignettes du catalogue dessinées à l'ouverture de leur section (849 → 19 au premier affichage, 4,5 → 0,06 s de script) ; arborescence refaite seulement si son contenu change ; tracés au sol gardés si leur sol n'a pas bougé ; un plan validé une fois. Usine, arborescence dépliée : sélection 91 → 59 ms, déplacement 269 → 196 ms. **Ne pas refaire** : compresser les vignettes en tâche de fond, les garder d'une version à l'autre.
- **Pistes restantes** : aucune mesurée au-dessus du bruit.
- **À surveiller** : les ateliers ajoutés par d'autres fils (MS-3 lampes de plafond : +10 shaders à l'ouverture). Recompter les shaders de l'ouverture après chaque changement de rendu.
- **Revu le** : 2026-12-13.
- **Atelier Sons** (SO-M2, 2026-12-13) : compositeur de mélodie dans l'inspecteur du haut-parleur. Reconstruit comme le reste de l'inspecteur à chaque changement du niveau ; une note essayée au clavier ne crée que les oscillateurs de cette note. 65,4 → 69,9 ko brut (23,8 → 25,6 ko gz), CSS 15,1 → 15,7 ko. Modèles et libellés restent dans ce module à la demande.
- **Atelier Sons** (SO-U6, 2026-12-13) : bloc « Bruit de fond » (une liste, un bouton de préécoute de 3 s qui libère sa voix après).
- **Atelier Sons** (SO-U8a, 2026-12-13) : import MIDI (`midi-import.ts`, lu au choix du fichier, une recherche de 4 gammes × 25 tonalités × 9 octaves sur 32 notes au plus, moins d'une milliseconde).

### O03a1–a2 · Automatiser
Chunks Vite bruts de référence 281758 octets JS et 41017 CSS, après Focus et retour 282797 et 41544. Jeu inchangé à 447,8 ko gzip hors boot. Aucun polling ajouté.

O03a3–a4 : 283483 octets JS et 41910 CSS bruts, jeu 447,9 ko gzip hors boot. Six accès maximum par révision.

O03b : 285298 octets JS et 43016 CSS bruts, jeu 447,8 ko gzip hors boot. Index unique pour la révision actuelle. Mesurer encore les niveaux chargés de 500 objets.

O03c : 288318 octets JS et 43342 CSS bruts, jeu 448,0 ko gzip hors boot. Le schéma commun inclut la validation optionnelle. Les feuilles sont retirées avant compilation joueur.

O04 : JS 289622 octets et CSS 43520 bruts, jeu 448,0 ko gzip hors boot. Micro-mesure ponctuelle Vitest sous charge, médiane sur 21 lectures incluant portDescription pour chaque mécanisme puis levelLogic. Un interrupteur commandant des voyants, documents validés par roomSchema. 50 objets/49 fils 1,63 ms, 250/150 4,94 ms, 500/150 5,51 ms. Hors DOM et rendu, aucune extrapolation matérielle.

O05 : JS 291186 octets et CSS 43674 bruts, jeu 448,0 ko gzip hors boot. Un sélecteur par objet déplié, validation de boucle à la sélection.

O06–O07 : JS 292817 octets et CSS 43844 bruts, jeu 448,0 ko gzip hors boot. Recherche locale pendant la saisie dans le menu ouvert, sans polling.

O08a · Frontière du montage · 293931 octets JS et 43844 CSS bruts, jeu 448,0 ko gzip hors boot. Un parcours des fils à la demande.

O09 · Pièces et signaux · 295203 octets JS et 43904 CSS bruts, jeu 448,0 ko gzip hors boot. Groupes dérivés à chaque révision visible de Mixte.

O10 · Séquences compactes · 295703 octets JS et 44411 CSS bruts, jeu 448,0 ko gzip hors boot. Le résumé ne crée pas les sélecteurs de chaque ligne.

O11 · Dépendances d’objectif · 296011 octets JS et 44411 CSS bruts, jeu 448,0 ko gzip hors boot.

O12 · Instantané du test · 298541 octets JS et 44566 CSS bruts avant simplification du test de verrou. Jeu 448,0 ko gzip hors boot. Pas de nouvelle boucle.

### Automatiser O13 · 2026-12-15
Module différé gzip de 99 412 octets JS et 9 334 octets CSS. Contenu Mixte absent au départ et libéré en sortie. Jeu initial de 447,8 à 448 ko gzip hors boot (+25,7 ko de boot). Aucune dépendance ajoutée.

### Automatiser O08b · 15 décembre 2026

Module différé 99 993 octets JS gzip (+581 depuis O13), CSS 9 334 octets. Jeu initial 448 ko gzip hors boot. Le sous-graphe est construit lors d’une invalidation du graphe avec isolation active. Les tableaux de ports et les fils sont réutilisés. Aucun traitement ajouté à la boucle de dessin.

### Automatiser O08c · 15 décembre 2026

Module différé 100 355 octets JS gzip (+362 depuis O08b), CSS 9 334 octets. Jeu initial 448 ko gzip hors boot. Le dialogue retient le candidat natif pendant la revue. Seule la demande explicite construit la liste de correspondances.

### Automatiser O08b · Bloc multiport
JS différé 100 907 octets gzip (+552 depuis ee7d8ff0), CSS 9 334 octets, jeu initial 448 ko hors boot. Projection calculée à la reconstruction de la vue isolée. Aucun stockage du bloc dans Room, ni boucle de rendu ajoutée.

### Automatiser O08c · Réactions locales
JS différé 101 261 octets gzip (+354 depuis f4217e7a), CSS 9 334 octets, jeu initial 447,9 ko hors boot. Le calcul du candidat enrichi est limité à la demande d’aperçu. Aucun changement de format ni de moteur joueur.

### Mixte orienté objet · 15 décembre 2026

Module Automatiser différé sur le build de revue, 101 962 octets JS gzip et 9 542 octets CSS gzip (+701 et +208 sur le relevé précédent). Jeu initial 448 ko JS gzip hors boot. Les noms sont indexés au renouvellement de la logique. Une sélection sans filtre de rôle actualise uniquement les commandes et les rôles. La projection est libérée en sortie de session. Aucune nouvelle boucle de rendu.

### Automatiser UI-03 · Ports typés
JS différé 102 190 octets gzip (+228), CSS 9 596 octets (+54). Jeu 447,9 ko hors boot, 473,7 avec boot. La présence de ports numériques est calculée lors du changement de graphe. La légende ajoute deux symboles et deux textes par bande visible sur les graphes concernés, dans le rendu existant. Coût par image non mesuré.

### Automatiser UI-04 · Espace et navigation
Module différé du build Vite, 103 180 octets JS gzip (+990 depuis UI-03) et 9 839 octets CSS gzip (+243). Jeu initial 447,9 ko JS gzip hors boot et 473,6 ko avec boot selon budget:game. Aucune dépendance ou boucle de rendu ajoutée. Calculs de taille dans la mise en page existante, déplacement de la fiche sur demande. Cadence sur PC ancien à mesurer.

### Automatiser UI-05 · Centre et caméra
Mesure avant le dernier ajustement des familles de blocs, 103 984 octets JS et 10 140 octets CSS gzip dans le module différé. JavaScript initial du jeu 447,9 ko gzip et 473,7 avec boot. La scène est déplacée avec son canevas. Pas de nouveau renderer ni de boucle de rendu. Coût par image non mesuré.

### Automatiser UI-06 · Pièce et étage
Sur le build de revue, le module Automatiser différé atteint 104 693 octets JS gzip et 10 185 octets CSS gzip. Le jeu initial atteint 448,1 ko JS gzip, 473,8 avec Neural Boot. La projection de pièce dépend du document et de la sélection. Aucun parcours des pièces à chaque image. Un masque identique évite de relancer setHidden et l’invalidation des ombres. Aucun chronométrage sur PC ancien.

### Automatiser UI-07a · Recherche dans Logique
Module différé 105 025 octets JS gzip (+332 depuis UI-06), CSS 10 272 octets (+87). Jeu initial 448,1 ko JS gzip, 473,8 avec Neural Boot. La table de noms est créée à la demande et partagée entre Logique et Mixte par révision. La saisie actualise les résultats et le compteur, sans recréer les commandes de sélection. Aucun travail ajouté à la boucle de rendu. Temps sur ancien PC à mesurer.

### Automatiser UI-07b · Retour clavier
JS différé 105 227 octets gzip (+202), CSS inchangé à 10 272 octets. Jeu initial 448,1 ko gzip hors boot et 473,8 avec boot. La ligne est recherchée lors du retour au clavier.

### Automatiser UI-08a · Guide de création
Module différé 105 984 octets JS gzip (+757) et 10 383 octets CSS (+111). Jeu initial 448,1 ko gzip hors boot, 473,8 avec Neural Boot. La liste des cibles et les groupes du plan sont calculés à l’ouverture du guide. Seuls les verbes de la cible choisie sont générés. Aucune dépendance ni boucle de rendu ajoutée.

### Automatiser UI-08b · Déclencheur depuis la cible
JS différé 106 116 octets gzip (+132), CSS 10 383 octets gzip (stable). Jeu initial 448,1 ko gzip hors boot et 473,8 avec Neural Boot. À l’ouverture du guide inverse, filtrage des objets du niveau par événements disponibles. Aucun calcul par image ajouté. Durée sur ancien PC à mesurer.

### Automatiser UI-08c · Recherche dans le guide
Module différé 106 571 octets JS gzip (+455) et 10 400 octets CSS gzip (+17) par rapport à 7cfe05c6. Jeu initial 448,1 ko gzip hors boot et 473,8 avec Neural Boot. Index des mots construit à l’ouverture pour les listes de sept objets ou plus. La saisie parcourt les options existantes et leurs groupes, sans reconstruire le plan ni ajouter de rendu par image. Latence de saisie sur ancien PC à mesurer.

### Automatiser UI-08d · Écrans bas
Module différé 106 576 octets JS gzip (+5) et 10 462 octets CSS gzip (+62) par rapport à db884baa. Jeu initial 448,1 ko gzip hors boot et 473,8 avec Neural Boot. Un appel de défilement à l’ouverture du formulaire, aucune boucle ou écoute de redimensionnement supplémentaire. Le gain de 53 px sur le scénario Complexe concerne la mise en page, sans mesure de FPS.

### Automatiser UI-08e · Inspecteur repliable
Module différé 106 662 octets JS gzip (+86) et 10 494 octets CSS gzip (+32) par rapport à f7140ad1. Jeu initial 448,1 ko gzip hors boot et 473,8 avec Neural Boot. Un bouton et un gestionnaire de clic, sans boucle supplémentaire. Le gain mesuré concerne la hauteur disponible. Aucun gain GPU ou de fréquence de rendu revendiqué.

## Parlé expérimental (COMPOUI, 2026-12-18)

Deux builds Vite locaux contre 524615a6. Le module de recettes à la demande passe de 48 295 à 50 289 octets (+1 042 octets gzip niveau 6), l’éditeur de 181 599 à 182 266 (+320 gzip). Aucun nouveau module joueur. Jeu initial mesuré à 455,6 ko gzip hors boot. Le JSON UTF-8 d’une entrée seule, clé et accolades comprises, mesure 172 à 189 octets avant compression, dont 82 à 93 pour le couple zzfx et seed sérialisé seul. Le montage et ses références s’ajoutent. Aucune allocation de 36 buffers à l’ouverture de la banque.

## Syllabes (COMPOUI, 2026-12-18)

Comparaison locale avec c1a80d08. Le module sound-editor passe de 182 266 à 184 296 octets, de 65 281 à 65 989 en gzip niveau 6 (+708). Jeu initial toujours à 455,6 ko gzip hors boot. Pour une syllabe seule en piste 0, la sérialisation JSON du tableau parts mesure 86 à 87 octets, hors enveloppe de composition et recettes. Deux sources au maximum à ajouter si absentes, réutilisées par identifiant. Aucun modèle dans le lecteur.

## Déplacement groupé (COMPOUI, 2026-12-18)

Build Vite local comparé à 43bc3f1a. Module sound-editor de 184 296 à 187 859 octets JS (+1 185 gzip niveau 6), feuille de style de 38 835 à 39 034 octets (+42 gzip). Jeu initial hors démarrage toujours à 455,6 ko gzip. Aucun champ dans les niveaux. La projection examine au plus huit blocs et leurs répétitions lors du geste, sans traitement permanent. Les fantômes des passages sont temporaires. Coût du geste sur PC modeste non mesuré.

## Compteurs et refus de montage (COMPOUI, 2026-12-18)

Build Vite local comparé à aeeb6ec3. Le module sound-editor passe de 187 859 à 189 012 octets de JavaScript (+463 en gzip niveau 6) et de 39 034 à 39 176 octets de CSS (+24 gzip). Le jeu initial reste à 455,6 ko gzip hors démarrage. Aucun champ de niveau ajouté. Le compteur est mis à jour au rendu de la ligne de temps, sans nouvelle boucle de calcul.

## Audit cumulé du compositeur depuis 524615a6

Comparaison de deux builds Vite locaux, Node 24.24, gzip niveau 9 par fichier comme dans bundle-budget. La mesure de la passe précédente utilisait le niveau 6 et une autre base. Pour reproduire, construire séparément 524615a6 et la tête COMPOUI avec npm ci puis npm run build, puis lancer depuis COMPOUI avec le chemin du premier projet en argument.

```sh
node tools/compoui/poids.mjs ../AGI-R-524615a6 .
node tools/bundle-budget.mjs --check
```

| Périmètre | Avant (o) | Après (o) | Écart (o) | Écart normalisé (o) |
|---|---:|---:|---:|---:|
| JS initial joueur, démarrage inclus | 492 918 | 492 915 | −3 | 0 |
| JS initial Studio | 30 468 | 30 463 | −5 | 0 |
| Atelier JS | 65 009 | 67 737 | +2 728 | +2 717 |
| Atelier CSS | 8 582 | 8 656 | +74 | +74 |
| Recettes JS à la demande | 13 165 | 14 224 | +1 059 | +1 058 |

Les trois fichiers du Lab ajoutent ensemble 3 861 octets gzip. Le script mesure les fichiers bruts puis remplace les empreintes des noms générés et le cartouche de build (date, branche, commit, numéro) par des marqueurs constants. Il compare aussi le texte normalisé des modules initiaux, identique pour les deux entrées. Les écarts de quelques octets au démarrage viennent des métadonnées et de la compression. Le delta normalisé est un diagnostic, pas une mesure réseau. Les recettes utilisées dans un niveau s’ajoutent séparément.

## Plan lu une fois par changement (RESSOURCES-1, 2027-01-01)

Outil Conduits, calcul par mouvement de souris dans Complexe (rendu logiciel) : 6 → 2,9 ms. `content/parsed-plan.ts` garde une lecture par plan, libérée avec lui ([docs/236](../236-passe-optimisation-jeu-et-lab.md) § 5).

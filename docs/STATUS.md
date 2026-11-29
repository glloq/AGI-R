# État du prototype AGI-R

Date : 2026-11-29. Base : `6f7df45` (documentation initiale). Implémentation sur la branche `main`, issue du commit `726616c` publié sur `main`.

## Avancement

| Lot | État | Preuves, limites et suite |
|---|---|---|
| P0 | Socle vérifié | Node 24, npm et lockfile, TypeScript strict. Horloge fixe 30 Hz, rendu 20/30 FPS simulé aux fréquences écran 60/75/120/144 Hz pendant 120 s par paire. Tests de pause, rattrapage borné, bus, validation de salle v1 et routage du build statique. Les schémas de campagne, prefab et sauvegarde attendent leurs usages. |
| P1 | Partiel | Scène WebGL 2, message d’incompatibilité, géométrie et matériaux partagés, ombres recalculées après invalidation, diagnostic et exports JSON/CSV. À compléter avec scénarios B01/B02 dédiés, gestionnaire d’assets, budgets contrôlés et test de fuite sur transitions. |
| P2 | Partiel, jouable | R-01 V4.1 de 38 cm à chenilles instanciées, vue embarquée, tête orientable et prise de photo, marche arrière dans le référentiel du robot, avec robot provisoire en secours, salles du Lab de 6 × 6 m au maximum et murs de 2,40 m, orbite, collisions AABB, caméra avec test de segment, interaction contextuelle avec occlusion, zoom et lampe. Test de déplacement équivalent sous les deux cadences. À compléter avec la reconfiguration des commandes et le scénario B03. |
| P3 | Partiel, aller-retour Blender vérifié | Studio exporte un GLB et son JSON séparé, puis accepte le remplacement du rendu par `agirId`. Le test automatisé ouvre le GLB dans Blender, modifie l’échelle du maillage de porte, réexporte et réimporte la scène dans Studio. Les collisions et liaisons restent dans le JSON. Proxys, anchors, pivots de jeu, animation en runtime, mapping manuel et annulation restent à qualifier ou à implémenter. |
| P4 | Partiel, base de composition éprouvée | Ports nommés et typés, graphe multiétape, ET/OU/XOR/NON, seuil, somme et fenêtre angulaires, bouton temporisé, compteur et plaque. Anciennes liaisons v1 compatibles. Les commandes qui refermeraient une porte sur le robot sont différées ou refusées selon la source. Rétroaction via mémoire booléenne cadencée avec mise à jour simultanée. Séquences configurables sur fronts montants, verrouillage en sortie et reset. Sélecteurs booléen et angulaire, coulisse proportionnelle, minuterie pilotée, bascule à réinitialisation prioritaire et capteur d’orientation avec test d’occlusion, blocs poussables et plaques calculant une masse logique. Les blocs se déplacent sur un plan horizontal fixe. La gravité et la persistance de leur position restent à faire. Les règles d’actions générales restent à faire. |
| P5 | Partiel, optique jouable | Scène « Réflexion et détecteur » avec rayons 3D, projecteurs inclinables, miroirs X/Y/Z et quatre réflexions maximum, détecteur et voyant. Collisions du rayon avec les obstacles fixes et tests sans GPU. Projecteur commandable et coulisse solide occultante sur option. Les portes classiques restent transparentes au rayon. Filtres RGB combinables, détecteurs à spectre configurable et projection visuelle de la dernière photo sur une face de collider. Lecteur et plaque à code configurable pour les énigmes photographiques. La photo n’est pas enregistrée dans IndexedDB. Moiré sur photo avec grille orientable. Ombres fonctionnelles, cryptographie visuelle par combinaison d’images et qualification B04 à faire. |
| P6 | Partiel | Transport local de quatre modules uniques, réceptacles réversibles et liaison aller-retour jouable dans Player. Les sorties ont un accès conditionnel et les arrivées sont validées. Une seule salle est rendue et les états logiques des deux salles sont conservés en mémoire pendant la visite. Point de reprise IndexedDB v1 pour la salle active, la position du robot et les interrupteurs de l’atelier et de son annexe. Sauvegarde automatique, reprise et rejet atomique des données incompatibles. Terminal à réponses et indice configurable dans le Lab. Transfert de l’inventaire entre salles, carnet et persistance des autres mécanismes à faire. |
| P7 | Partiel | Vingt scènes dans le Lab et réutilisables dans Studio. Liens directs, consignes par scène et inspection des signaux en direct. Studio affiche le catalogue des ports, importe et valide les fichiers de salle et exporte le schéma structurel pour les éditeurs. Construction d’une enveloppe fermée, plan en vue du dessus, ajout et placement de primitives, liaisons de ports et annulation/rétablissement intégrés. Bibliothèque de sept prefabs, dont une porte liée à une console imbriquée et un assemblage bloc/plaque de poids. Édition directe en 3D, arborescence et mise à jour des instances à faire. |
| P8 | Partiel | Workflows CI et Pages présents. CI prévoit une archive bêta téléchargable après validation. Build statique sous `/AGI-R/` vérifié localement, avec accès par hash et rechargement direct. Série B01–B06, endurance et publication à faire. |
| P9 | À faire | Donjon et campagne reportés après le moteur et le Lab. |

## Vérification

- `npm ci --cache /tmp/agi-r-npm` a réinstallé les dépendances du lockfile.
- `npm run typecheck`, `npm run lint`, `npm test` et `npm run build` passent. Vitest exécute 55 tests.
- `AGI_R_CHROMIUM=/usr/bin/chromium AGI_R_BLENDER=/usr/bin/blender XDG_CONFIG_HOME=/tmp/agi-r-xdg npm run test:e2e` lance le build statique, Chromium avec SwiftShader et l’aller-retour optionnel dans Blender 4.3.2. Le dernier passage complet a validé 32 scénarios, dont la photo embarquée, sa projection, la réflexion verticale et les filtres en profil économique. Sans `AGI_R_BLENDER`, le test vérifie l’aller-retour GLB entre deux sessions du même outil d’import/export.
- Reproduction manuelle : dans le Lab, sélectionner « Interrupteur et porte », approcher la commande orange, appuyer sur E, vérifier la trace et traverser la porte. Dans « Manivelle et miroir », un appui sur E en position initiale produit environ 0,52 rad à la source et 1,05 rad au miroir. Dans « Module et socle », ramasser le module, marcher jusqu’au socle et appuyer sur E pour ouvrir la porte. Dans « Réflexion et détecteur », un appui sur E dirige le rayon vers le détecteur et le suivant l’en éloigne.

## Performances et limites

**Anciens PC : NON QUALIFIÉ.** Les tests navigateur emploient le rendu logiciel. Le Benchmark affiche des statistiques sur les 301 derniers rendus soumis, avec percentiles d’intervalle, travail CPU, compteurs Three.js et ticks perdus. Le temps GPU, les estimations d’octets GPU et le protocole matériel B01–B06 ne sont pas disponibles. Une cadence simulée ou un test headless ne mesure pas le débit présenté sur la machine cible.

Échantillon fonctionnel du dernier test Chromium 156 avec SwiftShader à 1238 × 452 : 10 rendus, 18,0 FPS observés pendant le démarrage, 25 appels et 300 triangles au dernier rendu, aucun tick perdu. Cette fenêtre courte ne correspond pas au protocole de qualification. Le build émet un avertissement de taille pour le chunk commun, environ 689 ko minifiés et 176 ko gzip.

Une salle chargée à la fois. Le moteur utilise des boîtes AABB et des déplacements courts par tick. Les rotations de mécanismes ne mettent pas à jour une forme de collision orientée. Le GLB local autonome remplace les représentations graphiques, avec une limite de 25 Mio et des textures jusqu’à 4096 pixels. Les matériaux procéduraux Blender nécessitent un bake. Une réimportation du visuel ne modifie pas les données de jeu.

Les décisions structurantes figurent dans [l’ADR 0001](adr/0001-runtime-et-export.md).

Consulter le [guide d’assemblage des mécanismes](10-mecanismes.md) pour ajouter une liaison ou un nouveau type.

Consulter [l’audit initial et le guide de construction](13-audit-construction.md).

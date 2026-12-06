# Resource Monitor et budgets de conception

Surveillance, budget et optimisation des ressources d'un niveau dans le Lab ([ADR 0095](adr/0095-resource-monitor-budgets-de-conception.md)). Le moniteur **mesure et conseille** ; il ne modifie jamais le niveau sans un geste de l'auteur, et chaque modification passe par l'éditeur (annuler / rétablir).

**État : implémenté et testé (unitaires, navigateur en rendu logiciel). NON QUALIFIÉ sur matériel.** Les seuils sont des budgets de conception **initiaux, non mesurés** (même statut que les budgets de [docs/03](03-performance.md)).

## 1. Objet

- Pendant la conception, l'auteur voit en permanence le budget consommé par son niveau, sur **quatre familles** : GPU, CPU, Mémoire, Export.
- Il sait **ce qui coûte** (élément, salle, scénario), **pourquoi** (métrique limitante, provenance) et **quoi faire** (recommandations classées, jamais destructives).
- Le pourcentage affiché est celui de la **ressource la plus contrainte** : jamais une moyenne.
- Une valeur **inconnue** n'est jamais affichée comme 0. L'analyse est alors **partielle** (marque `*`).

## 2. Audit : ce qui existait et ce qui est réutilisé

| Existant | Rôle dans le moniteur |
|---|---|
| `compileLevel` (`content/level-manifest.ts`, cache WeakMap) | Profils de lumière (`lighting.profiles[eco|normal|fluid]` : cartes d'ombre pire cas), éléments critiques, profondeur des dépendances, alertes du manifeste. |
| `planLights` / `LIGHT_BUDGET` (`light-budget.ts`) | Règle « lampe sans ombre = éclairage fixe » en Éco / Normal, spot à ombre = indice. |
| `planRoomGroups`, `planSegments`, `roomAt` (`content/floor-plan*`) | Pièces, murs partagés, portes (voisines), salle du robot. |
| `drawPlan` + `PlanOverlay` (`apps/plan/render.ts`) | Carte des salles en lecture seule : une couche `resources` (couleur + pourcentage, salle critique en pointillés). |
| `textureBytes` / `estimateTextureMemory` (`rendering/texture-memory.ts`) | Taille des textures recensées. |
| `animatedEntities` | Entités animées (animations, et exclues du décor fusionné). |
| `staticEntity` (`content/static-entity.ts`) | Règle de fusion du décor statique en jeu (`view.ts`). |
| Diagnostics de session (`Metrics`, `percentile`, compteurs `renderer.info`), événement `diagnostic` (2 Hz) | Mesures d'exécution sans boucle `requestAnimationFrame` supplémentaire. |
| `GpuTimer` | **Non branché** : la requête de temps GPU reste dans la page Benchmark (B01–B06) ; le moniteur l'affiche « indisponible ici ». |
| `gameTerminals`, `textureIdsOf`, `modelIdsOf`, magasins IndexedDB | Taille de l'export joueur et de ses dépendances. |
| `editor.commit` (annuler / rétablir) | Seul chemin d'écriture : profil cible, optimisation appliquée. |

Points d'intégration :
- `src/apps/lab.ts` charge le moniteur par `import()` dynamique (Lab seulement) ;
- `src/rendering/view.ts` expose `censusRoots()` ;
- `src/apps/lab-editing.ts` expose `reveal(id)` ;
- l'onglet Moteur de la fenêtre Niveau ajoute « Budget de conception » ;
- la fenêtre d'export accueille le rapport pré-export.

## 3. Modèle de métrique

`src/content/resources/metrics.ts`, pur (aucun DOM, aucun Three.js). Une métrique porte :
- un identifiant stable (`gpu.triangles`…) ;
- sa **catégorie** et son **unité** (registre `budgets.ts`) ;
- sa **valeur** (`null` = inconnue) ;
- le **budget** du profil choisi ;
- le **chiffre du contrat** docs/03 pour le profil graphique comparé ;
- sa **provenance**, sa **portée** (`scenario` ou `level`), une **note** (raison d'une valeur partielle ou estimée) ;
- ses **contributeurs** triés : id, libellé, famille, part, salles, `shared`, `estimated`.

Provenances :
- `calculated` : dérivée exactement des données du niveau ou du recensement de la scène ;
- `estimated` : un modèle (appels de rendu avant culling, rayons par pas, mémoire pilote, export entre deux mesures) ;
- `measured` : lue sur le moteur en marche (compteurs, intervalles) ou par compression réelle de l'export ;
- `unknown` : non disponible ici. La valeur est `null`, et l'analyse est partielle.

## 4. Profils de conception et budgets

Cinq profils, enregistrés **dans le niveau** : `settings.resources.target`, salle **v47**. La migration v46 → v47 ne change que la version ; un niveau sans profil est en Low Spec.

| Profil | Pour | Profil graphique comparé (docs/03) |
|---|---|---|
| Ultra Low | Très vieux PC, contenu minimal | Éco |
| **Low Spec** (défaut) | Référence du projet (Intel HD 520) | Normal |
| Balanced | Marge modérée | Normal |
| Standard | Machines récentes d'entrée de gamme | Qualité (`fluid`) |
| Libre | Prototypage : statistiques sans pourcentage | Qualité (`fluid`) |

Le profil de conception **n'est pas** le profil graphique du joueur (Éco / Normal / Qualité) : il ne change aucun contenu, aucun réglage moteur, aucun manifeste (test unitaire).

Budgets initiaux (`RESOURCE_BUDGETS_VERSION = 1`, `src/content/resources/budgets.ts`, seul registre) :

| Métrique | Portée | Ultra Low | Low Spec | Balanced | Standard | Contrat docs/03 (Éco / Normal / Qualité) |
|---|---|---:|---:|---:|---:|---|
| Triangles (passe principale) | scénario | 20k | 50k | 80k | 120k | 30k / 75k / 200k |
| Draw calls (passe principale) | scénario | 60 | 100 | 160 | 250 | 50 / 100 / 200 |
| Matériaux distincts | scénario | 20 | 40 | 60 | 80 | — |
| Textures distinctes | scénario | 20 | 40 | 60 | 100 | — |
| Lumières dynamiques | scénario | 2 | 4 | 6 | 8 | 2 / 3 / 6 |
| Lampes en éclairage fixe | scénario | info | info | info | info | 8 (hors budget dynamique) |
| Ombres décoratives | scénario | **0** | 2 | 2 | 3 | — |
| Ombres d'indice | scénario | info | info | info | info | gardées dans tous les profils |
| Cartes d'ombre (pire cas) | niveau | info | info | info | info | 5 / 5 / 6 |
| Cibles de rendu | niveau | 4 | 6 | 8 | 10 | — |
| Triangles résidents | niveau | 60k | 150k | 250k | 400k | — |
| Animations actives | scénario | 15 | 30 | 45 | 60 | — |
| Squelettes / articulés importés | scénario | 1 | 3 | 4 | 6 | — |
| Corps mobiles | scénario | 10 | 25 | 40 | 60 | 5 / 15 / 30 |
| Rayons par pas (estimés) | scénario | 15 | 30 | 50 | 80 | — |
| Mécanismes continus | scénario | 15 | 30 | 50 | 80 | — |
| Liaisons logiques, profondeur de chaîne | niveau | info | info | info | info | — |
| Mémoire GPU estimée | niveau | 48 Mio | 96 Mio | 128 Mio | 192 Mio | — |
| Textures résidentes | niveau | 24 Mio | 48 Mio | 80 Mio | 128 Mio | Normal < 128 Mio |
| Géométrie | niveau | 8 Mio | 16 Mio | 32 Mio | 48 Mio | — |
| Cartes d'ombre (mémoire) | niveau | info | info | info | info | — |
| Poids joueur compressé | niveau | 5 Mo | 10 Mo | 15 Mo | 20 Mo | Normal < 10 Mo (Player complet) |
| Dépendances | niveau | info | info | info | info | — |
| Sources audio | niveau | 4 | 8 | 12 | 16 | — |

« info » : métrique informative, sans budget, qui ne pèse jamais dans le pourcentage. Un budget **0** veut dire « interdit » : rien = 0 %, sinon 100 % par unité au-delà des premiers 100 % (1 → 200 %). Il n'y a jamais de division par zéro.

**Écarts avec docs/03, voulus et visibles :**
- les budgets sont parfois **plus serrés** que le contrat (triangles Low Spec 50k < 75k) : marge pour le robot et le moteur ;
- ils sont parfois **plus larges** :
  - Ultra Low, draw calls 60 > Éco 50 ;
  - Low Spec, corps 25 > Normal 15 ;
  - Low Spec, lumières 4 > Normal 3.

  Dans ce cas l'**alerte de contrat** s'affiche dans **tous** les profils, Libre compris : le budget de conception n'efface jamais docs/03.

Ajuster un seuil : changer `METRICS`, incrémenter `RESOURCE_BUDGETS_VERSION` et documenter la mesure dans un ADR. Jamais le contrat FPS.

## 5. Calcul, états, barre

- Utilisation = valeur / budget × 100 ; `null` si la valeur est inconnue ou s'il n'y a pas de budget.
- **Catégorie = maximum** de ses métriques budgétées, avec la métrique limitante et un marqueur partiel.
- **Global = maximum** des catégories, avec la catégorie limitante.
- États et code couleur ; la couleur n'est jamais le seul signe :

  | État | Utilisation | Couleur | Marque |
  |---|---|---|---|
  | Optimal | < 70 % | vert | ✓ |
  | Vigilance | 70–85 % | jaune | ! |
  | Proche de la limite | 85–100 % | orange | !! |
  | Budget dépassé | > 100 % | rouge, **hachuré** | ▲ |
  | Non évalué | inconnu | gris | ? |
  | Libre | sans budget | bleu | ∞ |

  Chaque état a aussi son libellé, et `*` signale une analyse partielle.
- **Barre permanente** sous l'en-tête du Lab :
  - piste de 5 px dans une ligne de 18 px, remplissage plafonné à 100 % ;
  - pourcentage et marque à droite, icône « jauge » qui ouvre la fenêtre ;
  - attributs `data-state` et `data-percent`.
- **Survol** (160 ms ; fermeture 280 ms après la sortie de la ligne). Le résumé s'ouvre aussi au **clic** et au **clavier** (Entrée / Espace) ; Échap le ferme. Il montre :
  - le profil et le pourcentage ;
  - les quatre jauges ;
  - le facteur limitant ;
  - la salle critique (lien) ;
  - les trois premiers contributeurs ;
  - la mention « Estimation statique / mesuré en test » ;
  - le bouton « Analyser et optimiser ».

## 6. Analyse statique

`analyzeLevel` (`src/content/resources/analysis.ts`), pure et testable sans navigateur. Ses entrées :
- `room` ;
- `profile` (aperçu ; sinon celui du niveau) ;
- `census` (§ 7) ;
- `exportInfo` (§ 11).

### 6.1 Portées

- **Élément** : la part de chaque entité, dans chaque métrique (onglet Éléments).
- **Salle** : les entités d'une pièce du plan (`planRoomGroups`). Un mur partagé appartient à chaque pièce qu'il borde.
- **Scénario d'une salle** : la salle, ses **voisines par une porte** (`planSegments`) et les ressources globales (robot, lampe du robot). C'est le pire contexte visible depuis cette salle, et c'est lui qui donne le pourcentage de la salle sur la carte.
- **Niveau** : le pire scénario pour chaque métrique de portée `scenario`, plus les métriques de portée `level` (résident, mémoire, export).
- **Niveau sans plan** : une seule « Salle » ; aucune carte n'est générée.

### 6.2 Lumières

Même règle que le planificateur de lumières :
- en Éco / Normal, une lampe **sans ombre** est en éclairage fixe : informative, hors budget dynamique ;
- une lampe **avec ombre** ou toute lampe en Qualité est dynamique ;
- un **spot à ombre** est l'ombre d'indice : informative, jamais à réduire ;
- une **ponctuelle à ombre** est une ombre décorative (six vues par carte).

Global : la lampe du robot (+1 lumière). Si `engine.lampShadow = 'required'` hors salle sombre, elle compte aussi +1 ombre décorative.

### 6.3 CPU

- Animations : entités animées et convoyeurs.
- Squelettes : articulés à modèle importé.
- Corps mobiles : mécanismes `door`, `slider`, `elevator`, `push-block`, `articulated`, plus les objets saisissables.
- Mécanismes continus : capteurs, zones, plaques, minuteries, convoyeurs, projecteurs…
- Liaisons et profondeur de chaîne : celles du manifeste.

### 6.4 Rayons par pas (estimés)

Projecteur 8, capteur d'orientation 1, caméra de surveillance 2, lecteur photo 1, robot 4. C'est un modèle, marqué `estimated`, à recaler par mesure.

### 6.5 Mémoire

Uniquement avec un recensement (§ 7) :
- géométrie et textures **uniques** (une géométrie partagée par vingt instances compte une fois, et ses contributeurs sont marqués « partagée par N ») ;
- cartes d'ombre (pire cas du manifeste × taille de carte) ;
- mémoire GPU estimée = somme des trois.

Les tampons du pilote ne sont pas lisibles en WebGL : la valeur reste une estimation.

### 6.6 Cibles de rendu

- Trois créneaux de projection photo si le niveau en autorise ;
- projecteur photo, console IA, caméras de surveillance.

## 7. Recensement de la scène

`sceneCensus` (`src/rendering/resource-census.ts`) parcourt les racines de la vue réelle (`view.censusRoots()`) :
- une racine par entité, plus des racines globales (robot, décor fusionné) ;
- les objets enfants qui sont la racine d'une autre entité sont sautés ;
- triangles = `min(index ou position, drawRange) / 3` × nombre d'instances ;
- géométries dédupliquées par tampon ;
- textures lues dans les matériaux et uniformes, taille par `textureBytes`.

**Édition et jeu donnent la même estimation.** La vue d'édition dessine chaque objet à part, alors que le jeu fusionne le décor statique par matériau (`view.ts`, règle `staticEntity`, hors entités animées). En édition, ce décor compte donc **un appel par matériau distinct** : contributeur estimé « Décor statique fusionné (n objets, m lots) ». En jeu, le moniteur garde le recensement objet par objet de la dernière vue d'édition du même document. Sans cette vue, il utilise celui du jeu, avec la note « objets fusionnés dans le décor », jamais un 0 silencieux.

Sans recensement (vue en reconstruction, tests) : triangles, appels, matériaux, textures et mémoire sont **inconnus**, et l'analyse est partielle.

## 8. Fenêtre « Analyser et optimiser »

Une fenêtre modale redimensionnable avec trois onglets (motif WAI-ARIA, flèches), redessinée seulement quand elle est ouverte et qu'un rapport arrive.

- **Synthèse** :
  - profil cible (enregistré par l'éditeur ; aperçu seulement s'il n'y a pas de document à éditer), avec son explication ;
  - jauges, facteur limitant, export ;
  - qualification « mesuré dans le Lab … — NON QUALIFIÉ matériel » ;
  - **carte des salles** : `drawPlan` réel en lecture seule, couche `resources`, filtre de coloration par catégorie, glisser, molette, clic pour choisir une salle, info-bulle ;
  - détail de la salle (sans plan : une liste) ;
  - alertes, recommandations, table de toutes les métriques (valeur, budget, %, provenance, contrat) ;
  - **coût du moniteur lui-même**.
- **Éléments** :
  - filtres : portée, catégorie, famille, métrique, alertes seulement ;
  - pages de 60 lignes ;
  - par ligne : part, % du budget, ressource partagée, recommandation, « Ouvrir ».
- **Mesures** :
  - « Tester les performances » ;
  - verdict qui distingue la **cadence plafonnée** (intervalle = plafond, travail CPU < 90 % de la période) du **ralentissement** ;
  - FPS, intervalles p50 / p95 / p99, CPU p95, temps GPU (indisponible ici) ;
  - appels et triangles mesurés à côté de l'estimation ;
  - textures résidentes, premier état jouable, salle du robot, rendu logiciel ;
  - historique court (SVG statique) et pire échantillon.

## 9. Recommandations et navigation

Recommandations sur les **trois premiers contributeurs** des métriques ≥ 70 %. Quatre genres :

| Genre | Sens | Action |
|---|---|---|
| Information | Piste générale de la famille (texture, modèle, convoyeur…) | Aucune |
| Sûr | Réversible et sans effet visible | Aucune optimisation n'est classée « sûre » aujourd'hui |
| À vérifier | Change le rendu ou touche un élément lié à la logique | « Appliquer » seulement pour l'ombre décorative d'une ponctuelle (−1 carte) |
| Interdit | Spot d'indice, élément critique du manifeste (optique, lecteurs, terminaux, sortie…) | Jamais d'action ; texte « aucune réduction sans test de lisibilité » |

- « Appliquer » passe par `applyOptimization`. Elle rend un **nouveau document**, ou refuse (spot, lampe sans ombre). L'éditeur le valide par `commit` : une étape d'annulation. Le résultat avant → après est affiché.
- « Ouvrir » appelle `reveal(id)` :
  - le Lab passe en édition ;
  - un terminal ouvre sa page ;
  - sinon les ateliers sont fermés, l'élément est sélectionné et cadré, l'arborescence affichée.

## 10. Mesures d'exécution

- Le moniteur écoute l'événement `diagnostic` existant (2 Hz pendant le rendu). Il n'a **aucune boucle `requestAnimationFrame`** et ne cause aucun rendu supplémentaire.
- Les échantillons ne sont gardés que pendant un test (mode jeu) et après le premier état jouable : 120 au plus.
- « Tester les performances » ouvre une nouvelle fenêtre de mesure et passe en jeu.
- Ces mesures portent sur **cette machine dans le Lab**. Elles ne qualifient aucun matériel : la qualification reste la page Benchmark (B01–B06, docs/03 « Mesure »).

## 11. Contrôleur et export

`ResourceMonitor` (`src/apps/resource-monitor/monitor.ts`) :
- **Événementiel** : un changement de document (`editor.onChange`), une reconstruction, un changement de profil ou un diagnostic demandent une analyse. Elle a lieu 250 ms après la dernière demande, et seulement si le document, la vue, le profil ou l'export ont changé (identités).
- Recensement mis en cache par document et vue.
- **Export joueur** :
  - mesuré à l'ouverture de la fenêtre d'export et de la fenêtre du moniteur : JSON « pour le jeu », compressé gzip par `CompressionStream` si le navigateur l'a ;
  - textures et modèles importés lus dans IndexedDB ; modèles fournis avec le jeu listés à part ;
  - entre deux mesures : estimation incrémentale (taille JSON × dernier ratio gzip, tailles de dépendances déjà lues) ;
  - jamais 0 pour une dépendance non lue : « taille inconnue ».
- **Rapport pré-export** dans la fenêtre d'export : budget, facteur limitant, salle critique, poids mesuré ou estimé, alertes, mesures disponibles, première recommandation.
- **Confirmation consciente** : un niveau **dépassé** (hors Libre) intercepte le premier clic sur « Exporter pour le jeu » ; le bouton devient « Exporter malgré le dépassement » et un message s'affiche. Le second clic exporte. La fermeture de la fenêtre réarme. Les refus techniques existants de l'export restent inchangés.

## 12. Séparation Lab / Player et coût

- Le code du moniteur (`src/apps/resource-monitor/`, `analysis.ts`, `budgets.ts`, `metrics.ts`, `census.ts`, `resource-census.ts`) est dans des chunks chargés **par le Lab seulement** : `resource-monitor` 48,9 kB (17,8 kB gzip), CSS 5,3 kB, `budgets` 12,8 kB (4,9 kB gzip).
- Le Player n'importe que `profile.ts` : enum et schéma du réglage `settings.resources`, utilisé par le schéma de salle.
- **Fermeture statique du Player** (chunk `play-*` et ses imports statiques, mesurée sur `dist/`) : **1 701 420 → 1 702 103 octets (+683), 507 370 → 507 680 gzip (+310)**. Aucun chunk du moniteur n'en fait partie.
- **Coût du moniteur** : il est affiché dans la Synthèse (dernière analyse, recensement, nombre d'analyses) ; voir les mesures de [STATUS](STATUS.md). Le pas d'analyse est en O(entités + segments du plan × salles). Le recensement parcourt la scène une fois par document et par vue.

## 13. Étendre

- **Nouvelle métrique** :
  1. une ligne dans `METRICS` (identifiant stable, catégorie, unité, portée, budgets, contrat éventuel, méthode) ;
  2. son calcul dans `analysis.ts` (part additive `Share` pour une métrique de scénario, sinon métrique de niveau), avec ses contributeurs ;
  3. un test.
- **Coût d'un ajout** : `assetImpact(input, entity)` rend les résumés avant / après et le delta par métrique. La géométrie d'un modèle déjà présent est reprise de son jumeau ; sinon `geometryKnown = false`. L'API est prête et testée ; son affichage au survol du catalogue n'est **pas encore branché**.
- **Nouvelle optimisation** : un type d'`OptimizationAction`, une fonction pure qui rend un document neuf ou refuse, et un test qui vérifie le refus sur un élément d'énigme.

## 14. Tests

- `tests/resource-monitor.test.ts` (16) :
  - profils et défaut, migration v46 → v47 ;
  - le profil ne change ni contenu ni manifeste ;
  - utilisation, budget nul, inconnu ≠ 0 ;
  - maximum et non moyenne ;
  - analyse partielle sans recensement, vingt instances dédupliquées ;
  - voisines par les portes, niveau sans plan ;
  - lumières fixe / décorative / indice, Ultra Low 200 % ;
  - Libre avec alertes du contrat ;
  - export estimé puis mesuré ;
  - vue de jeu annotée, décor statique fusionné par matériau ;
  - refus d'optimisation, impact d'un jumeau.
- `tests/resource-census.test.ts` (1) : géométries et textures partagées, instances, enfants d'une autre entité.
- `tests/e2e/resource-monitor.spec.ts` (2) :
  - barre Low Spec, survol, clavier, fenêtre à trois onglets, édition ≈ jeu ;
  - profil Ultra Low enregistré et exporté (`schemaVersion`), annulation ;
  - « Ouvrir » sélectionne l'élément ;
  - confirmation à l'export.

## 15. Limites

- **Aucune qualification matérielle** : les seuils sont initiaux, et les mesures du Lab ne qualifient rien (rendu logiciel en CI).
- Appels de rendu estimés **sans élimination hors champ**. Le scénario (salle + voisines) est pessimiste par rapport au compteur mesuré, qui ne voit que le champ de la caméra.
- Temps GPU : page Benchmark seulement.
- Le moniteur ne vit que dans le Lab (page studio / sandbox). Mesh Studio n'existe pas dans ce dépôt ; la page 2D `/atelier` n'a pas de barre.
- L'impact d'un asset avant insertion (`assetImpact`) n'est pas affiché dans le catalogue.
- Une seule optimisation applicable (ombre décorative d'une ponctuelle). Aucune n'est « sûre ».
- La taille des modèles fournis avec le jeu n'est pas comptée dans l'export d'un niveau : ils sont dans le Player.
